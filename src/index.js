import Resolver from '@forge/resolver';
import {
  ensureSchema,
  checkSqlHealth,
  getContract,
  upsertContract,
  getClausesWithUsage,
  upsertClausesMerge,
  updateClauseConfig,
  createManualClause,
  deleteClause,
  getIssueAudit,
  getProjectChangeOrders,
  getActiveCoForIssue,
  getDashboardMetrics
} from './db/schema';
import {
  requestConfluence,
  route,
  safeJson,
  buildConfluenceUrl,
  checkUserProjectAdmin,
  assertProjectAdmin,
  buildClientEmailBrief
} from './utils/atlassianApi';
import { parseSowHtml } from './services/sowParser';
import {
  auditJiraIssue,
  handleIssueLifecycleEvent,
  overrideIssueVerdict,
  reauditProjectIssues,
  syncEnforcementModeToOpenIssues
} from './services/scopeAuditor';
import {
  estimateChangeOrder,
  generateChangeOrder,
  approveChangeOrder,
  applyGoodwillWaiver
} from './services/changeOrderService';
import { checkWorkflowGateStatus, attemptAutoAttachValidator } from './services/workflowGate';
import { seedAgencyDemo } from './services/demoSeeder';
import {
  getProjectLedgerSummaryAction as runGetProjectLedgerSummary,
  checkSowBoundaryAction as runCheckSowBoundary,
  estimateChangeOrderAction as runEstimateChangeOrder,
  draftChangeOrderAction as runDraftChangeOrder,
  lockSowClausesAction as runLockSowClauses
} from './rovo/actions';

const resolver = new Resolver();

function resolveProjectKey(req) {
  return (
    req?.payload?.projectKey ||
    req?.context?.extension?.project?.key ||
    (req?.context?.extension?.issue?.key ? req.context.extension.issue.key.split('-')[0] : '')
  );
}

function resolveAccountId(req) {
  return req?.context?.accountId || '';
}

async function listRecentConfluencePages() {
  try {
    const res = await requestConfluence(route`/wiki/api/v2/pages?limit=25&sort=-modified-date`, {
      method: 'GET'
    });
    if (!res.ok) return [];
    const data = await safeJson(res);
    return (data.results || []).map((p) => ({
      id: String(p.id),
      title: p.title || `Page ${p.id}`,
      spaceId: String(p.spaceId || ''),
      version: Number(p.version?.number || 1)
    }));
  } catch (err) {
    console.warn('listRecentConfluencePages failed:', err?.message || err);
    return [];
  }
}

async function checkSowDrift(contract) {
  if (!contract?.confluence_page_id) {
    return { drifted: false, currentVersion: null };
  }
  try {
    const res = await requestConfluence(route`/wiki/api/v2/pages/${contract.confluence_page_id}`, {
      method: 'GET'
    });
    if (!res.ok) {
      return { drifted: false, currentVersion: contract.locked_version };
    }
    const page = await safeJson(res);
    const currentVersion = Number(page?.version?.number || contract.locked_version);
    return {
      drifted: currentVersion > Number(contract.locked_version || 1),
      currentVersion
    };
  } catch {
    return { drifted: false, currentVersion: contract.locked_version };
  }
}

resolver.define('healthCheck', async (req) => {
  const ext = req.context?.extension || {};
  const sqlStatus = await checkSqlHealth();
  return {
    app: 'ScopeLedger',
    version: '1.0.0',
    sql: sqlStatus,
    projectKey: ext.project?.key || null,
    issueKey: ext.issue?.key || null
  };
});

resolver.define('getProjectDashboard', async (req) => {
  const projectKey = resolveProjectKey(req);
  await ensureSchema();

  const [contract, clauses, changeOrders, metrics, workflowGate, confluencePages, adminPerm] =
    await Promise.all([
      getContract(projectKey),
      getClausesWithUsage(projectKey),
      getProjectChangeOrders(projectKey),
      getDashboardMetrics(projectKey),
      checkWorkflowGateStatus(projectKey),
      listRecentConfluencePages(),
      checkUserProjectAdmin(projectKey)
    ]);

  const drift = await checkSowDrift(contract);

  return {
    projectKey,
    contract,
    drift,
    clauses,
    changeOrders,
    metrics,
    workflowGate,
    confluencePages,
    permissions: {
      isProjectAdmin: adminPerm.isAdmin
    }
  };
});

resolver.define('seedAgencyDemo', async (req) => {
  const projectKey = resolveProjectKey(req);
  const actorAccountId = resolveAccountId(req);
  await assertProjectAdmin(projectKey, 'seed the Agency Demo sandbox');
  return seedAgencyDemo(projectKey, actorAccountId);
});

resolver.define('extractAndLockSow', async (req) => {
  const projectKey = resolveProjectKey(req);
  const actorAccountId = resolveAccountId(req);
  await assertProjectAdmin(projectKey, 'extract and lock the SOW baseline');
  const pageId = String(req?.payload?.pageId || '').trim();
  if (!pageId) {
    throw new Error('Please select a Confluence SOW page first.');
  }

  const res = await requestConfluence(
    route`/wiki/api/v2/pages/${pageId}?body-format=storage`,
    { method: 'GET' }
  );
  const page = await safeJson(res);
  if (!res.ok) {
    throw new Error(`Unable to read Confluence page ${pageId} (${res.status}).`);
  }

  const xhtml = page?.body?.storage?.value || '';
  const title = page?.title || `SOW Page ${pageId}`;
  const version = Number(page?.version?.number || 1);
  const spaceId = String(page?.spaceId || '');
  const url = buildConfluenceUrl(page?._links?.base, page?._links?.webui);

  const parsed = parseSowHtml(xhtml, title);
  if (parsed.clauses.length === 0) {
    throw new Error(
      'No SOW clauses detected on this page. Include a structured table with Clause IDs (Q-01, EX-01, IN-01) or bullet lines with quota/exclusion keywords.'
    );
  }

  const contract = await upsertContract({
    projectKey,
    confluencePageId: pageId,
    confluenceSpaceId: spaceId,
    confluenceTitle: title,
    confluenceUrl: url,
    lockedVersion: version,
    riskBufferPct: parsed.riskBufferPct,
    status: 'LOCKED',
    lockedBy: actorAccountId
  });
  const clauses = await upsertClausesMerge(projectKey, parsed.clauses);

  return {
    ok: true,
    contract,
    clauseCount: clauses.length
  };
});

resolver.define('addClause', async (req) => {
  const projectKey = resolveProjectKey(req);
  await assertProjectAdmin(projectKey, 'add a SOW clause');
  const p = req.payload || {};
  const rateCents = Math.max(100, Math.round(Number(p.rateUsd || 180) * 100));
  const clauses = await createManualClause(projectKey, {
    clauseCode: p.clauseCode,
    clauseType: p.clauseType,
    title: p.title,
    excerpt: p.excerpt,
    category: p.category,
    keywords: p.keywords,
    quotaLimit: p.quotaLimit,
    unitType: p.unitType,
    roleName: p.roleName,
    rateCents,
    baselineHours: p.baselineHours
  });
  return { ok: true, clauses };
});

resolver.define('updateClause', async (req) => {
  const projectKey = resolveProjectKey(req);
  await assertProjectAdmin(projectKey, 'edit a SOW clause');
  const {
    clauseId,
    title,
    excerpt,
    clauseType,
    category,
    keywords,
    quotaLimit,
    unitType,
    rateUsd,
    roleName,
    baselineHours
  } = req.payload || {};
  if (!clauseId) throw new Error('Missing clauseId');

  const rateCents = rateUsd !== undefined ? Math.max(100, Math.round(Number(rateUsd || 160) * 100)) : undefined;
  const clauses = await updateClauseConfig(projectKey, clauseId, {
    title,
    excerpt,
    clauseType,
    category,
    keywords,
    quotaLimit,
    unitType,
    rateCents,
    roleName,
    baselineHours
  });
  return { ok: true, clauses };
});

resolver.define('deleteClause', async (req) => {
  const projectKey = resolveProjectKey(req);
  await assertProjectAdmin(projectKey, 'delete a SOW clause');
  const { clauseId } = req.payload || {};
  if (!clauseId) throw new Error('Missing clauseId');
  const clauses = await deleteClause(projectKey, clauseId);
  return { ok: true, clauses };
});

resolver.define('reauditProjectIssues', async (req) => {
  const projectKey = resolveProjectKey(req);
  await assertProjectAdmin(projectKey, 'bulk re-audit open project issues');
  return reauditProjectIssues(projectKey, resolveAccountId(req));
});

resolver.define('setEnforcementMode', async (req) => {
  const projectKey = resolveProjectKey(req);
  await assertProjectAdmin(projectKey, 'switch enforcement mode');
  const mode = req?.payload?.mode || 'HARD_GATE';
  return syncEnforcementModeToOpenIssues(projectKey, mode);
});

resolver.define('checkWorkflowGate', async (req) => {
  const projectKey = resolveProjectKey(req);
  return attemptAutoAttachValidator(projectKey);
});

resolver.define('getIssuePanelData', async (req) => {
  const ext = req.context?.extension || {};
  const issueKey = req?.payload?.issueKey || ext.issue?.key;
  const projectKey = resolveProjectKey(req);
  await ensureSchema();

  const [contract, clauses, existingAudit, activeCo, adminPerm] = await Promise.all([
    getContract(projectKey),
    getClausesWithUsage(projectKey),
    getIssueAudit(issueKey),
    getActiveCoForIssue(issueKey),
    checkUserProjectAdmin(projectKey)
  ]);

  let audit = existingAudit;
  let estimate = null;

  // If no audit exists yet and SOW is locked, run initial audit automatically
  if (!audit && contract) {
    const res = await auditJiraIssue(projectKey, issueKey, {
      preferUser: true,
      actorAccountId: resolveAccountId(req)
    });
    audit = res.audit;
    estimate = res.estimate;
  }

  const matchedClause =
    audit?.clause_id ? clauses.find((c) => c.id === audit.clause_id) || null : null;

  const isBlocked =
    audit &&
    [
      'QUOTA_EXCEEDED',
      'EXCLUSION_HIT',
      'UNMAPPED_DRIFT',
      'INSUFFICIENT_DETAIL',
      'STALE_REAUDIT_REQUIRED'
    ].includes(audit.verdict_status);

  if (!estimate && isBlocked && contract) {
    estimate = await estimateChangeOrder(projectKey, {
      workCategory: matchedClause?.category || 'general',
      clause: matchedClause,
      preferUser: true
    });
  }

  // Unique role options from locked rate card
  const roleMap = new Map();
  for (const c of clauses) {
    if (!roleMap.has(c.role_name)) {
      roleMap.set(c.role_name, {
        roleName: c.role_name,
        rateCents: c.rate_cents,
        baselineHours: c.baseline_hours
      });
    }
  }

  const clientEmailBrief =
    activeCo && activeCo.order_type === 'PAID_CO'
      ? buildClientEmailBrief({ co: activeCo, contract, audit, issueKey })
      : null;

  return {
    projectKey,
    issueKey,
    contract,
    audit,
    matchedClause,
    clauses: clauses.map((c) => ({
      id: c.id,
      clause_code: c.clause_code,
      clause_type: c.clause_type,
      title: c.title,
      unit_type: c.unit_type || 'COUNT'
    })),
    activeCo,
    clientEmailBrief,
    estimate,
    roleOptions: Array.from(roleMap.values()),
    permissions: {
      isProjectAdmin: adminPerm.isAdmin
    }
  };
});

resolver.define('auditIssue', async (req) => {
  const ext = req.context?.extension || {};
  const issueKey = req?.payload?.issueKey || ext.issue?.key;
  const projectKey = resolveProjectKey(req);
  const requestedUnits = Number(req?.payload?.requestedUnits || 1);

  return auditJiraIssue(projectKey, issueKey, {
    requestedUnits,
    preferUser: true,
    actorAccountId: resolveAccountId(req)
  });
});

resolver.define('generateChangeOrder', async (req) => {
  const ext = req.context?.extension || {};
  const issueKey = req?.payload?.issueKey || ext.issue?.key;
  const projectKey = resolveProjectKey(req);
  const { roleName, rateCents, estimatedHours, riskBufferPct, addedUnits } = req.payload || {};

  return generateChangeOrder(projectKey, issueKey, {
    roleName,
    rateCents,
    estimatedHours,
    riskBufferPct,
    addedUnits,
    actorAccountId: resolveAccountId(req)
  });
});

resolver.define('approveChangeOrder', async (req) => {
  const projectKey = resolveProjectKey(req);
  await assertProjectAdmin(projectKey, 'approve a Change Order and unlock the Jira gate');
  const { coNumber } = req.payload || {};
  if (!coNumber) throw new Error('Missing coNumber');
  return approveChangeOrder(projectKey, coNumber, resolveAccountId(req));
});

resolver.define('applyGoodwillWaiver', async (req) => {
  const ext = req.context?.extension || {};
  const issueKey = req?.payload?.issueKey || ext.issue?.key;
  const projectKey = resolveProjectKey(req);
  await assertProjectAdmin(projectKey, 'issue a Goodwill Waiver and unlock the Jira gate');
  const { waiverReason, roleName, rateCents, estimatedHours, riskBufferPct } = req.payload || {};

  return applyGoodwillWaiver(projectKey, issueKey, {
    waiverReason,
    roleName,
    rateCents,
    estimatedHours,
    riskBufferPct,
    actorAccountId: resolveAccountId(req)
  });
});

resolver.define('overrideIssueVerdict', async (req) => {
  const ext = req.context?.extension || {};
  const issueKey = req?.payload?.issueKey || ext.issue?.key;
  const projectKey = resolveProjectKey(req);
  await assertProjectAdmin(projectKey, 'apply a PM Override and unlock the Jira gate');
  const { clauseId, reason } = req.payload || {};

  return overrideIssueVerdict(projectKey, issueKey, {
    clauseId: clauseId || null,
    reason,
    actorAccountId: resolveAccountId(req)
  });
});

export const resolverHandler = resolver.getDefinitions();

export const lifecycleHandler = async (event) => {
  console.log('ScopeLedger lifecycle event:', event?.eventType);
  await ensureSchema();
  return { ok: true };
};

export const issueTriggerHandler = async (event) => {
  try {
    return await handleIssueLifecycleEvent(event);
  } catch (err) {
    console.error('issueTriggerHandler error:', err?.message || err);
    return { ok: false, error: err?.message || String(err) };
  }
};

export const getProjectLedgerSummaryAction = runGetProjectLedgerSummary;
export const checkSowBoundaryAction = runCheckSowBoundary;
export const estimateChangeOrderAction = runEstimateChangeOrder;
export const draftChangeOrderAction = runDraftChangeOrder;
export const lockSowClausesAction = runLockSowClauses;
