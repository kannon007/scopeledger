import {
  requestJira,
  route,
  safeJson,
  extractPlainTextFromAdf,
  normalizePlainText,
  sha256Hex,
  postJiraAuditComment
} from '../utils/atlassianApi';
import {
  getContract,
  getClausesWithUsage,
  getIssueAudit,
  getProjectAudits,
  upsertIssueAudit,
  updateContractEnforcementMode
} from '../db/schema';
import { evaluateScope } from './scopeEngine';
import { estimateChangeOrder, syncIssueVerdictProperty } from './changeOrderService';

export async function fetchJiraIssue(issueKey, { preferUser = true } = {}) {
  const res = await requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels,components,status,project,timetracking`,
    { method: 'GET', headers: { Accept: 'application/json' } },
    { preferUser }
  );
  if (!res.ok) {
    const err = await safeJson(res);
    throw new Error(`Failed to fetch Jira issue ${issueKey} (${res.status}): ${JSON.stringify(err)}`);
  }
  return safeJson(res);
}

export async function auditJiraIssue(
  projectKey,
  issueKey,
  { requestedUnits = 1, preferUser = true, actorAccountId = '', issueData = null } = {}
) {
  const issue = issueData || (await fetchJiraIssue(issueKey, { preferUser }));
  const fields = issue.fields || {};
  const resolvedProjectKey = projectKey || fields.project?.key;

  const [contract, clausesWithUsage, existingAudit] = await Promise.all([
    getContract(resolvedProjectKey),
    getClausesWithUsage(resolvedProjectKey),
    getIssueAudit(issueKey)
  ]);

  const summary = String(fields.summary || '');
  const plainDescription = normalizePlainText(extractPlainTextFromAdf(fields.description));
  const contentHash = sha256Hex(`${summary}\n${plainDescription}`);
  const auditedDescription = plainDescription.slice(0, 16000);

  if (!contract || clausesWithUsage.length === 0) {
    const noSowAudit = await upsertIssueAudit({
      issueKey,
      projectKey: resolvedProjectKey,
      clauseId: null,
      clauseCode: null,
      allocatedUnits: 0,
      verdictStatus: 'UNAUDITED',
      reasonCode: 'NO_LOCKED_SOW',
      verdictSummary: 'No locked SOW baseline for this project yet. Open ScopeLedger project page to lock a SOW or run Seed Agency Demo.',
      matchedExcerpt: '',
      contentHash,
      auditedSummary: summary,
      auditedDescription,
      estimatedHours: 0,
      estimatedCents: 0,
      auditedBy: actorAccountId
    });
    return { audit: noSowAudit, estimate: null };
  }

  const labels = fields.labels || [];
  const components = (fields.components || []).map((c) => c.name).filter(Boolean);
  const timeSpentSecs = Number(fields.timetracking?.timeSpentSeconds || 0);
  const origEstSecs = Number(fields.timetracking?.originalEstimateSeconds || 0);
  const issueHours = Math.max(timeSpentSecs, origEstSecs) > 0
    ? Math.ceil(Math.max(timeSpentSecs, origEstSecs) / 3600)
    : 0;

  const result = evaluateScope({
    summary,
    descriptionText: plainDescription,
    labels,
    components,
    clausesWithUsage,
    requestedUnits,
    requestedHours: issueHours,
    existingAudit
  });

  let estimate = null;
  if (!result.allowed) {
    estimate = await estimateChangeOrder(resolvedProjectKey, {
      workCategory: result.workCategory,
      clause: result.matchedClause,
      preferUser
    });
  }

  const savedAudit = await upsertIssueAudit({
    issueKey,
    projectKey: resolvedProjectKey,
    clauseId: result.matchedClause?.id || null,
    clauseCode: result.matchedClause?.clause_code || null,
    allocatedUnits: result.allocatedUnits || 0,
    verdictStatus: result.verdictStatus,
    reasonCode: result.reasonCode,
    verdictSummary: result.verdictSummary,
    matchedExcerpt: result.matchedExcerpt || '',
    contentHash,
    auditedSummary: summary,
    auditedDescription,
    estimatedHours: estimate?.estimatedHours || 0,
    estimatedCents: estimate?.totalCents || 0,
    auditedBy: actorAccountId
  });

  await syncIssueVerdictProperty(
    issueKey,
    {
      status: result.verdictStatus,
      reasonCode: result.reasonCode,
      clauseCode: result.matchedClause?.clause_code || null,
      enforcementMode: contract.enforcement_mode || 'HARD_GATE',
      contentHash,
      auditedSummary: summary,
      auditedDescription,
      auditedAt: new Date().toISOString()
    },
    { preferUser }
  );

  return { audit: savedAudit, estimate };
}

export async function handleIssueLifecycleEvent(event) {
  const eventType = event?.eventType || '';
  const issueKey = event?.issue?.key;
  const projectKey = event?.issue?.fields?.project?.key || (issueKey ? issueKey.split('-')[0] : '');

  if (!issueKey || !projectKey) {
    return { skipped: true, reason: 'missing_keys' };
  }

  const contract = await getContract(projectKey);
  if (!contract) {
    return { skipped: true, reason: 'no_locked_sow' };
  }

  if (eventType === 'avi:jira:created:issue') {
    await auditJiraIssue(projectKey, issueKey, { preferUser: false, actorAccountId: 'system-trigger' });
    return { audited: true, issueKey };
  }

  if (eventType === 'avi:jira:updated:issue') {
    const existing = await getIssueAudit(issueKey);
    if (!existing) {
      await auditJiraIssue(projectKey, issueKey, { preferUser: false, actorAccountId: 'system-trigger' });
      return { audited: true, issueKey };
    }

    const issue = await fetchJiraIssue(issueKey, { preferUser: false });
    const summary = String(issue?.fields?.summary || '');
    const plainDescription = normalizePlainText(extractPlainTextFromAdf(issue?.fields?.description));
    const newHash = sha256Hex(`${summary}\n${plainDescription}`);

    if (
      existing.content_hash &&
      newHash !== existing.content_hash &&
      ['IN_SCOPE', 'CO_APPROVED', 'WAIVED'].includes(existing.verdict_status)
    ) {
      await upsertIssueAudit({
        issueKey,
        projectKey,
        clauseId: existing.clause_id,
        clauseCode: existing.clause_code,
        allocatedUnits: 0,
        verdictStatus: 'STALE_REAUDIT_REQUIRED',
        reasonCode: 'CONTENT_TAMPERED',
        verdictSummary: 'Issue title or description was modified after approval. Gate automatically re-locked — re-audit required.',
        matchedExcerpt: existing.matched_excerpt || '',
        contentHash: newHash,
        auditedSummary: existing.audited_summary,
        auditedDescription: existing.audited_description,
        estimatedHours: existing.estimated_hours,
        estimatedCents: existing.estimated_cents,
        auditedBy: 'anti-tamper-trigger'
      });

      await syncIssueVerdictProperty(
        issueKey,
        {
          status: 'STALE_REAUDIT_REQUIRED',
          reasonCode: 'CONTENT_TAMPERED',
          clauseCode: existing.clause_code || null,
          enforcementMode: contract.enforcement_mode || 'HARD_GATE',
          contentHash: newHash,
          auditedSummary: existing.audited_summary,
          auditedDescription: existing.audited_description,
          auditedAt: new Date().toISOString()
        },
        { preferUser: false }
      );
      return { tampered: true, issueKey };
    }
  }

  return { ok: true, issueKey };
}

export async function overrideIssueVerdict(
  projectKey,
  issueKey,
  { clauseId = null, reason = '', actorAccountId = '' } = {}
) {
  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 5) {
    throw new Error('A commercial or delivery justification (at least 5 characters) is required for PM Override.');
  }

  const [contract, issue, clauses] = await Promise.all([
    getContract(projectKey),
    fetchJiraIssue(issueKey, { preferUser: true }),
    getClausesWithUsage(projectKey)
  ]);

  const fields = issue.fields || {};
  const summary = String(fields.summary || '');
  const plainDescription = normalizePlainText(extractPlainTextFromAdf(fields.description));
  const contentHash = sha256Hex(`${summary}\n${plainDescription}`);
  const auditedDescription = plainDescription.slice(0, 16000);

  const chosenClause = clauseId ? clauses.find((c) => c.id === clauseId) || null : null;
  const timeSpentSecs = Number(fields.timetracking?.timeSpentSeconds || 0);
  const origEstSecs = Number(fields.timetracking?.originalEstimateSeconds || 0);
  const issueHours = Math.max(timeSpentSecs, origEstSecs) > 0
    ? Math.ceil(Math.max(timeSpentSecs, origEstSecs) / 3600)
    : 1;

  let allocatedUnits = 0;
  if (chosenClause && chosenClause.clause_type === 'QUOTA') {
    allocatedUnits = String(chosenClause.unit_type || 'COUNT').toUpperCase() === 'HOURS' ? issueHours : 1;
  }

  const verdictSummary = chosenClause
    ? `PM Override applied — mapped to ${chosenClause.clause_code} (${chosenClause.title}) as IN_SCOPE. Reason: ${cleanReason}`
    : `PM Override applied — manually approved as IN_SCOPE. Reason: ${cleanReason}`;

  const savedAudit = await upsertIssueAudit({
    issueKey,
    projectKey,
    clauseId: chosenClause?.id || null,
    clauseCode: chosenClause?.clause_code || 'PM-OVERRIDE',
    allocatedUnits,
    verdictStatus: 'IN_SCOPE',
    reasonCode: 'PM_OVERRIDE',
    verdictSummary,
    matchedExcerpt: chosenClause?.excerpt || 'Manually approved by Project Administrator via ScopeLedger PM Override.',
    contentHash,
    auditedSummary: summary,
    auditedDescription,
    estimatedHours: 0,
    estimatedCents: 0,
    auditedBy: actorAccountId
  });

  await syncIssueVerdictProperty(
    issueKey,
    {
      status: 'IN_SCOPE',
      reasonCode: 'PM_OVERRIDE',
      clauseCode: chosenClause?.clause_code || 'PM-OVERRIDE',
      enforcementMode: contract?.enforcement_mode || 'HARD_GATE',
      contentHash,
      auditedSummary: summary,
      auditedDescription,
      auditedAt: new Date().toISOString()
    },
    { preferUser: true }
  );

  await postJiraAuditComment(
    issueKey,
    'ScopeLedger — PM Override Applied (Gate Unlocked)',
    [
      `Verdict: IN_SCOPE (PM_OVERRIDE)`,
      `Mapped Clause: ${chosenClause ? `${chosenClause.clause_code} — ${chosenClause.title}` : 'None (Manual Approval)'}`,
      `Justification: ${cleanReason}`,
      'Anti-tamper protection remains active: editing the summary or description will automatically re-lock the gate.'
    ],
    { preferUser: true }
  );

  return savedAudit;
}

export async function reauditProjectIssues(projectKey, actorAccountId = '') {
  const res = await requestJira(
    route`/rest/api/3/search/jql`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        jql: `project = "${projectKey}" AND statusCategory != Done ORDER BY updated DESC`,
        maxResults: 25,
        fields: ['summary', 'description', 'labels', 'components', 'status', 'project', 'timetracking']
      })
    },
    { preferUser: true }
  );
  if (!res.ok) {
    const err = await safeJson(res);
    throw new Error(`Failed querying open issues for ${projectKey} (${res.status}): ${JSON.stringify(err)}`);
  }

  const data = await safeJson(res);
  const issues = data.issues || [];
  let reauditedCount = 0;
  let skippedApprovedCount = 0;
  let blockedCount = 0;

  for (const issue of issues) {
    const issueKey = issue.key;
    const existing = await getIssueAudit(issueKey);
    const summary = String(issue?.fields?.summary || '');
    const plainDescription = normalizePlainText(extractPlainTextFromAdf(issue?.fields?.description));
    const currentHash = sha256Hex(`${summary}\n${plainDescription}`);

    const preserveApproved =
      existing &&
      existing.content_hash === currentHash &&
      (['CO_APPROVED', 'WAIVED'].includes(existing.verdict_status) ||
        existing.reason_code === 'PM_OVERRIDE');

    if (preserveApproved) {
      skippedApprovedCount += 1;
      continue;
    }

    const audited = await auditJiraIssue(projectKey, issueKey, {
      preferUser: true,
      actorAccountId,
      issueData: issue
    });
    reauditedCount += 1;
    if (!['IN_SCOPE', 'CO_APPROVED', 'WAIVED'].includes(audited?.audit?.verdict_status)) {
      blockedCount += 1;
    }
  }

  return {
    totalChecked: issues.length,
    reauditedCount,
    skippedApprovedCount,
    blockedCount
  };
}

export async function syncEnforcementModeToOpenIssues(projectKey, mode = 'HARD_GATE') {
  const safeMode = String(mode || '').toUpperCase() === 'ADVISORY' ? 'ADVISORY' : 'HARD_GATE';
  const contract = await updateContractEnforcementMode(projectKey, safeMode);
  const audits = await getProjectAudits(projectKey);
  const recent = audits.slice(0, 30);

  let syncedIssues = 0;
  await Promise.all(
    recent.map(async (a) => {
      const ok = await syncIssueVerdictProperty(
        a.issue_key,
        {
          status: a.verdict_status,
          reasonCode: a.reason_code,
          clauseCode: a.clause_code || null,
          enforcementMode: safeMode,
          contentHash: a.content_hash || '',
          auditedSummary: a.audited_summary || '',
          auditedDescription: a.audited_description || '',
          auditedAt: new Date().toISOString()
        },
        { preferUser: true }
      );
      if (ok) syncedIssues += 1;
    })
  );

  return {
    ok: true,
    mode: safeMode,
    contract,
    syncedIssues
  };
}
