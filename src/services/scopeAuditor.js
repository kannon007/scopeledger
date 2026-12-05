import {
  requestJira,
  route,
  safeJson,
  extractPlainTextFromAdf,
  normalizePlainText,
  sha256Hex
} from '../utils/atlassianApi';
import {
  getContract,
  getClausesWithUsage,
  getIssueAudit,
  upsertIssueAudit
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

  const result = evaluateScope({
    summary,
    descriptionText: plainDescription,
    labels,
    components,
    clausesWithUsage,
    requestedUnits,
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
