import {
  getContract,
  getClausesWithUsage,
  listAllContracts,
  getDashboardMetrics,
  getProjectAudits,
  getProjectChangeOrders,
  upsertContract,
  upsertClausesMerge
} from '../db/schema';
import { evaluateScope } from '../services/scopeEngine';
import { auditJiraIssue } from '../services/scopeAuditor';
import { estimateChangeOrder, generateChangeOrder } from '../services/changeOrderService';
import {
  formatUsd,
  normalizeTokens,
  requestConfluence,
  route,
  safeJson,
  buildConfluenceUrl
} from '../utils/atlassianApi';

async function resolveProjectContract(projectKey) {
  if (projectKey) {
    const exact = await getContract(projectKey);
    if (exact) return exact;
  }
  const all = await listAllContracts();
  if (all.length === 1) return all[0];
  return null;
}

export async function checkSowBoundaryAction(payload) {
  const rawKey = String(payload?.projectKey || '').trim().toUpperCase();
  const requestDescription = String(payload?.requestDescription || '').trim();

  const contract = await resolveProjectContract(rawKey);
  if (!contract) {
    const all = await listAllContracts();
    return {
      found: false,
      projectKey: rawKey || 'UNSPECIFIED',
      availableProjects: all.map((c) => c.project_key),
      message:
        all.length > 0
          ? `No locked SOW found for "${rawKey}". Locked projects in ScopeLedger: ${all.map((c) => c.project_key).join(', ')}.`
          : 'No locked SOW contract exists in ScopeLedger yet. Open the ScopeLedger project page in Jira and click "Seed Agency Demo" or use lock-sow-clauses.'
    };
  }

  const clauses = await getClausesWithUsage(contract.project_key);
  const evaluation = evaluateScope({
    summary: requestDescription.slice(0, 120),
    descriptionText: requestDescription,
    clausesWithUsage: clauses,
    requestedUnits: 1,
    skipMinWordCheck: true
  });

  const quotaSummary = clauses
    .filter((c) => c.clause_type === 'QUOTA')
    .map((c) => ({
      clauseCode: c.clause_code,
      title: c.title,
      unitType: c.unit_type || 'COUNT',
      used: c.used_units,
      limit: c.quota_limit,
      remaining: Math.max(0, c.quota_limit - c.used_units),
      hourlyRateUsd: formatUsd(c.rate_cents)
    }));

  return {
    found: true,
    projectKey: contract.project_key,
    sowTitle: contract.confluence_title,
    sowVersion: contract.locked_version,
    sowUrl: contract.confluence_url,
    verdict: evaluation.verdictStatus,
    allowedInScope: evaluation.allowed,
    matchedClauseCode: evaluation.matchedClause?.clause_code || null,
    matchedClauseTitle: evaluation.matchedClause?.title || null,
    clauseExcerpt: evaluation.matchedExcerpt,
    workCategory: evaluation.workCategory,
    explanation: evaluation.verdictSummary,
    quotaLedger: quotaSummary
  };
}

export async function estimateChangeOrderAction(payload) {
  const rawKey = String(payload?.projectKey || '').trim().toUpperCase();
  const workCategory = String(payload?.workCategory || 'general').trim();
  const roleName = String(payload?.roleName || '').trim();

  const contract = await resolveProjectContract(rawKey);
  if (!contract) {
    return {
      found: false,
      projectKey: rawKey || 'UNSPECIFIED',
      message: 'No locked SOW contract found. Lock a SOW in ScopeLedger before estimating a Change Order.'
    };
  }

  const est = await estimateChangeOrder(contract.project_key, {
    workCategory,
    roleName,
    preferUser: false
  });

  return {
    found: true,
    projectKey: contract.project_key,
    sowTitle: contract.confluence_title,
    workCategory: est.workCategory,
    roleName: est.roleName,
    hourlyRateUsd: formatUsd(est.rateCents),
    p75Hours: est.estimatedHours,
    riskBufferPct: est.riskBufferPct,
    estimatedTotalUsd: formatUsd(est.totalCents),
    priceRangeUsd: `${formatUsd(est.minCents)} – ${formatUsd(est.maxCents)}`,
    basisType: est.basisType,
    basisSummary: est.basisSummary,
    referenceIssues: est.referenceIssues
  };
}

export async function getProjectLedgerSummaryAction(payload) {
  const rawKey = String(payload?.projectKey || '').trim().toUpperCase();
  const contract = await resolveProjectContract(rawKey);
  if (!contract) {
    const all = await listAllContracts();
    return {
      found: false,
      projectKey: rawKey || 'UNSPECIFIED',
      availableProjects: all.map((c) => c.project_key),
      message: 'No locked SOW contract found for this project.'
    };
  }

  const projectKey = contract.project_key;
  const [clauses, metrics, audits, orders] = await Promise.all([
    getClausesWithUsage(projectKey),
    getDashboardMetrics(projectKey),
    getProjectAudits(projectKey),
    getProjectChangeOrders(projectKey)
  ]);

  const BLOCKED = new Set([
    'QUOTA_EXCEEDED',
    'EXCLUSION_HIT',
    'UNMAPPED_DRIFT',
    'INSUFFICIENT_DETAIL',
    'STALE_REAUDIT_REQUIRED'
  ]);

  const blockedIssues = audits
    .filter((a) => BLOCKED.has(a.verdict_status))
    .slice(0, 10)
    .map((a) => ({
      issueKey: a.issue_key,
      summary: a.audited_summary,
      status: a.verdict_status,
      clauseCode: a.clause_code || 'UNMAPPED',
      estimatedUsd: formatUsd(a.estimated_cents)
    }));

  return {
    found: true,
    projectKey,
    sowTitle: contract.confluence_title,
    sowVersion: contract.locked_version,
    sowUrl: contract.confluence_url,
    riskBufferPct: contract.risk_buffer_pct,
    kpis: {
      recoveredRevenueUsd: formatUsd(metrics.recoveredRevenueCents),
      approvedChangeOrders: metrics.approvedCoCount,
      pendingCoPipelineUsd: formatUsd(metrics.pendingCoValueCents),
      draftChangeOrders: metrics.draftCoCount,
      waivedGoodwillUsd: formatUsd(metrics.waivedValueCents),
      waiversCount: metrics.waivedCount,
      blockedScopeCreeps: metrics.blockedCount,
      totalAuditedIssues: metrics.totalAuditedCount
    },
    quotaLedger: clauses
      .filter((c) => c.clause_type === 'QUOTA')
      .map((c) => ({
        clauseCode: c.clause_code,
        title: c.title,
        unitType: c.unit_type || 'COUNT',
        used: c.used_units,
        limit: c.quota_limit,
        remaining: Math.max(0, c.quota_limit - c.used_units),
        hourlyRateUsd: formatUsd(c.rate_cents)
      })),
    exclusions: clauses
      .filter((c) => c.clause_type === 'EXCLUSION')
      .map((c) => ({ clauseCode: c.clause_code, title: c.title })),
    blockedIssues,
    recentChangeOrders: orders.slice(0, 8).map((o) => ({
      coNumber: o.co_number,
      issueKey: o.issue_key,
      type: o.order_type,
      status: o.status,
      totalUsd: formatUsd(o.total_cents),
      confluenceUrl: o.confluence_url
    }))
  };
}

export async function draftChangeOrderAction(payload) {
  const rawKey = String(payload?.projectKey || '').trim().toUpperCase();
  const issueKey = String(payload?.issueKey || '').trim().toUpperCase();
  if (!issueKey) {
    return { ok: false, message: 'issueKey is required (e.g. MSD-24).' };
  }

  const inferredProj = rawKey || issueKey.split('-')[0];
  const contract = await resolveProjectContract(inferredProj);
  if (!contract) {
    return {
      ok: false,
      projectKey: inferredProj,
      message: `No locked SOW contract found for project "${inferredProj}".`
    };
  }

  // Ensure the issue has a fresh ScopeLedger audit before drafting the CO
  await auditJiraIssue(contract.project_key, issueKey, {
    preferUser: true,
    actorAccountId: 'rovo-agent'
  });

  const parsedHours = payload?.estimatedHours ? Number(payload.estimatedHours) : undefined;
  const parsedBuffer = payload?.riskBufferPct !== undefined && payload?.riskBufferPct !== ''
    ? Number(payload.riskBufferPct)
    : undefined;

  const co = await generateChangeOrder(contract.project_key, issueKey, {
    roleName: payload?.roleName ? String(payload.roleName).trim() : undefined,
    estimatedHours: Number.isFinite(parsedHours) && parsedHours > 0 ? parsedHours : undefined,
    riskBufferPct: Number.isFinite(parsedBuffer) ? parsedBuffer : undefined,
    addedUnits: 1,
    actorAccountId: 'rovo-agent'
  });

  return {
    ok: true,
    projectKey: contract.project_key,
    coNumber: co.co_number,
    issueKey: co.issue_key,
    status: co.status,
    roleName: co.role_name,
    estimatedHours: co.estimated_hours,
    hourlyRateUsd: formatUsd(co.rate_cents),
    riskBufferPct: co.risk_buffer_pct,
    totalUsd: formatUsd(co.total_cents),
    confluenceUrl: co.confluence_url,
    message: `Drafted Change Order #${co.co_number} (${formatUsd(co.total_cents)}) in Confluence for ${co.issue_key} and posted an audit comment on the Jira issue. A Project Administrator can mark it Client Approved to unlock the Jira gate.`
  };
}

export async function lockSowClausesAction(payload) {
  const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
  const sowTitle = String(payload?.sowTitle || '').trim();
  const confluencePageId = String(payload?.confluencePageId || '').trim();
  const riskBufferPct = payload?.riskBufferPct !== undefined && payload?.riskBufferPct !== ''
    ? Math.max(0, Math.min(50, Math.round(Number(payload.riskBufferPct))))
    : 15;

  if (!projectKey) {
    return { ok: false, message: 'projectKey is required (e.g. MSD or ACME).' };
  }

  let parsedList = [];
  try {
    const raw = typeof payload?.clausesJson === 'string'
      ? JSON.parse(payload.clausesJson)
      : payload?.clausesJson;
    if (!Array.isArray(raw) || raw.length === 0) {
      return { ok: false, message: 'clausesJson must be a non-empty JSON array of SOW clause objects.' };
    }
    parsedList = raw.slice(0, 40);
  } catch (err) {
    return { ok: false, message: `Invalid clausesJson: ${err?.message || err}` };
  }

  let spaceId = '';
  let version = 1;
  let confluenceUrl = '';
  let resolvedTitle = sowTitle || `${projectKey} Statement of Work`;

  if (confluencePageId) {
    try {
      const res = await requestConfluence(route`/wiki/api/v2/pages/${confluencePageId}`, { method: 'GET' });
      if (res.ok) {
        const page = await safeJson(res);
        spaceId = String(page?.spaceId || '');
        version = Number(page?.version?.number || 1);
        resolvedTitle = sowTitle || page?.title || resolvedTitle;
        confluenceUrl = buildConfluenceUrl(page?._links?.base, page?._links?.webui);
      }
    } catch (err) {
      console.warn('lockSowClausesAction confluence metadata lookup failed:', err?.message || err);
    }
  } else {
    const prev = await getContract(projectKey);
    if (prev) {
      spaceId = prev.confluence_space_id || '';
      version = Number(prev.locked_version || 1);
      confluenceUrl = prev.confluence_url || '';
    }
  }

  let qIdx = 1;
  let exIdx = 1;
  let inIdx = 1;

  const normalizedClauses = parsedList.map((item) => {
    const rawType = String(item?.clauseType || item?.type || 'INCLUSION').trim().toUpperCase();
    const clauseType = ['QUOTA', 'EXCLUSION', 'INCLUSION'].includes(rawType) ? rawType : 'INCLUSION';
    const fallbackCode =
      clauseType === 'QUOTA'
        ? `Q-${String(qIdx++).padStart(2, '0')}`
        : clauseType === 'EXCLUSION'
          ? `EX-${String(exIdx++).padStart(2, '0')}`
          : `IN-${String(inIdx++).padStart(2, '0')}`;
    const clauseCode = String(item?.clauseCode || fallbackCode).trim().toUpperCase();
    const title = String(item?.title || clauseCode).trim().slice(0, 240);
    const excerpt = String(item?.excerpt || title).trim().slice(0, 1000);
    const category = String(item?.category || 'general').trim().toLowerCase() || 'general';
    const unitType = String(item?.unitType || 'COUNT').trim().toUpperCase() === 'HOURS' ? 'HOURS' : 'COUNT';
    const quotaLimit = clauseType === 'QUOTA' ? Math.max(1, Math.round(Number(item?.quotaLimit || 1))) : 0;
    const roleName = String(item?.roleName || (clauseType === 'EXCLUSION' ? 'Solutions Architect' : 'Senior Engineer')).trim();
    const rateUsd = Number(item?.rateUsd || (item?.rateCents ? Number(item.rateCents) / 100 : 180));
    const rateCents = Math.max(100, Math.round(rateUsd * 100));
    const baselineHours = Math.max(1, Math.round(Number(item?.baselineHours || 16)));
    const rawKeywords = Array.isArray(item?.keywords)
      ? item.keywords.join(',')
      : String(item?.keywords || '').trim();
    const keywords = rawKeywords || normalizeTokens(`${title} ${excerpt} ${category}`).join(',');

    return {
      clauseCode,
      clauseType,
      title,
      excerpt,
      category,
      keywords,
      quotaLimit,
      unitType,
      roleName,
      rateCents,
      baselineHours
    };
  });

  await upsertContract({
    projectKey,
    confluencePageId: confluencePageId || 'ai-locked-sow',
    confluenceSpaceId: spaceId,
    confluenceTitle: resolvedTitle,
    confluenceUrl,
    lockedVersion: version,
    riskBufferPct,
    status: 'LOCKED',
    lockedBy: 'rovo-agent'
  });

  const savedClauses = await upsertClausesMerge(projectKey, normalizedClauses);

  return {
    ok: true,
    projectKey,
    sowTitle: resolvedTitle,
    clauseCount: savedClauses.length,
    clausesSummary: savedClauses.map((c) => ({
      clauseCode: c.clause_code,
      clauseType: c.clause_type,
      title: c.title,
      quotaLimit: c.quota_limit,
      unitType: c.unit_type || 'COUNT',
      hourlyRateUsd: formatUsd(c.rate_cents)
    })),
    message: `Locked ${normalizedClauses.length} AI-extracted SOW clauses into ScopeLedger Forge SQL for project ${projectKey} (${resolvedTitle}).`
  };
}
