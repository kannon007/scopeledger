import {
  requestJira,
  requestConfluence,
  route,
  safeJson,
  buildConfluenceUrl,
  formatUsd,
  escapeHtml,
  postJiraAuditComment
} from '../utils/atlassianApi';
import {
  getContract,
  getClausesWithUsage,
  getIssueAudit,
  upsertIssueAudit,
  getActiveCoForIssue,
  getChangeOrderByNumber,
  getNextCoNumber,
  upsertChangeOrder,
  updateChangeOrderStatus,
  expandClauseQuota,
  addAmendmentClause
} from '../db/schema';
import { calculateQuoteCents, selectHistoricalBasis } from './pricingEngine';

export async function fetchClosedProjectIssues(projectKey, { preferUser = false } = {}) {
  try {
    const res = await requestJira(
      route`/rest/api/3/search/jql`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          jql: `project = "${projectKey}" AND statusCategory = Done ORDER BY updated DESC`,
          maxResults: 50,
          fields: ['summary', 'labels', 'components', 'timetracking', 'status']
        })
      },
      { preferUser }
    );

    if (!res.ok) {
      const errBody = await safeJson(res);
      console.warn('fetchClosedProjectIssues failed:', res.status, errBody);
      return [];
    }

    const data = await safeJson(res);
    return (data.issues || []).map((issue) => {
      const fields = issue.fields || {};
      const secs = Number(fields.timetracking?.timeSpentSeconds || 0);
      const hours = secs > 0 ? Math.round((secs / 3600) * 10) / 10 : 0;
      return {
        key: issue.key,
        summary: fields.summary || '',
        labels: fields.labels || [],
        components: (fields.components || []).map((c) => c.name).filter(Boolean),
        hours
      };
    });
  } catch (err) {
    console.warn('fetchClosedProjectIssues exception:', err?.message || err);
    return [];
  }
}

export async function estimateChangeOrder(
  projectKey,
  { workCategory = 'general', roleName = '', riskBufferPct = null, clause = null, preferUser = false } = {}
) {
  const [contract, clauses, closedIssues] = await Promise.all([
    getContract(projectKey),
    getClausesWithUsage(projectKey),
    fetchClosedProjectIssues(projectKey, { preferUser })
  ]);

  const effectiveBuffer =
    riskBufferPct !== null && riskBufferPct !== undefined
      ? Number(riskBufferPct)
      : Number(contract?.risk_buffer_pct ?? 15);

  let matchedClause = clause;
  if (!matchedClause && clauses.length > 0) {
    const catLower = String(workCategory || '').toLowerCase();
    const roleLower = String(roleName || '').toLowerCase();
    matchedClause =
      clauses.find((c) => roleLower && c.role_name.toLowerCase().includes(roleLower)) ||
      clauses.find((c) => catLower && c.category.toLowerCase() === catLower) ||
      clauses[0];
  }

  const effectiveRole = roleName || matchedClause?.role_name || 'Senior Engineer';
  const roleClause =
    clauses.find((c) => c.role_name.toLowerCase() === effectiveRole.toLowerCase()) || matchedClause;
  const rateCents = Number(roleClause?.rate_cents || 18000);
  const baselineHours = Number(roleClause?.baseline_hours || 16);

  const basis = selectHistoricalBasis(closedIssues, {
    workCategory: workCategory || matchedClause?.category || 'general',
    defaultBaselineHours: baselineHours
  });

  const quote = calculateQuoteCents({
    hours: basis.estimatedHours,
    rateCents,
    riskBufferPct: effectiveBuffer
  });

  return {
    projectKey,
    workCategory: workCategory || matchedClause?.category || 'general',
    roleName: effectiveRole,
    ...basis,
    ...quote
  };
}

function buildChangeOrderHtml({
  coNumber,
  statusLabel,
  projectKey,
  issueKey,
  issueSummary,
  clauseCode,
  clauseExcerpt,
  reasonSummary,
  workCategory,
  roleName,
  rateCents,
  estimatedHours,
  riskBufferPct,
  baseCents,
  bufferCents,
  totalCents,
  addedUnits,
  basisSummary,
  referenceIssues,
  sowTitle
}) {
  const statusColor = statusLabel === 'CLIENT APPROVED' ? '#006644' : '#FF8B00';
  const refRows =
    (referenceIssues || []).length > 0
      ? referenceIssues
          .map(
            (r) =>
              `<tr><td><strong>${escapeHtml(r.key)}</strong></td><td>${escapeHtml(r.summary)}</td><td>${Number(r.hours).toFixed(1)}h</td></tr>`
          )
          .join('')
      : `<tr><td colspan="3">No historical closed worklog matches — priced using locked SOW role baseline (${estimatedHours}h).</td></tr>`;

  return `
<h1>Commercial Change Order #${escapeHtml(coNumber)}</h1>
<p><strong>Status:</strong> <span style="color: ${statusColor};"><strong>${escapeHtml(statusLabel)}</strong></span> &nbsp;|&nbsp; <strong>Project:</strong> ${escapeHtml(projectKey)} &nbsp;|&nbsp; <strong>Jira Issue:</strong> ${escapeHtml(issueKey)} &nbsp;|&nbsp; <strong>Parent SOW:</strong> ${escapeHtml(sowTitle)}</p>

<h2>1. Out-of-Scope Finding &amp; Contract Citation</h2>
<table>
  <tbody>
    <tr><th>Requested Deliverable</th><td><strong>${escapeHtml(issueKey)}</strong> — ${escapeHtml(issueSummary)}</td></tr>
    <tr><th>Conflicting SOW Clause</th><td><strong>${escapeHtml(clauseCode || 'UNMAPPED')}</strong></td></tr>
    <tr><th>SOW Verbatim Excerpt</th><td><em>&ldquo;${escapeHtml(clauseExcerpt || 'Outside locked Statement of Work boundaries.')}&rdquo;</em></td></tr>
    <tr><th>ScopeLedger Audit Finding</th><td>${escapeHtml(reasonSummary)}</td></tr>
    <tr><th>Quota / Scope Amendment</th><td>${clauseCode?.startsWith('Q-') ? `Expands ${escapeHtml(clauseCode)} quota by +${addedUnits} unit(s)` : `Adds approved amendment scope for ${escapeHtml(issueKey)}`}</td></tr>
  </tbody>
</table>

<h2>2. Historical Effort Evidence (P75 Worklog Benchmark)</h2>
<p><strong>Calculation Basis:</strong> ${escapeHtml(basisSummary)} &nbsp;|&nbsp; <strong>Work Category:</strong> ${escapeHtml(workCategory)}</p>
<table>
  <thead>
    <tr><th>Reference Jira Issue</th><th>Completed Deliverable</th><th>Actual Logged Hours</th></tr>
  </thead>
  <tbody>
    ${refRows}
  </tbody>
</table>

<h2>3. Commercial Fee Breakdown</h2>
<table>
  <thead>
    <tr><th>Line Item</th><th>Quantity / Formula</th><th>Unit Rate</th><th>Subtotal (USD)</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>Delivery Effort (${escapeHtml(roleName)})</td>
      <td>${Number(estimatedHours).toFixed(1)} hours (P75)</td>
      <td>${escapeHtml(formatUsd(rateCents))}/hr</td>
      <td>${escapeHtml(formatUsd(baseCents))}</td>
    </tr>
    <tr>
      <td>Delivery Risk &amp; QA Buffer</td>
      <td>${riskBufferPct}%</td>
      <td>—</td>
      <td>${escapeHtml(formatUsd(bufferCents))}</td>
    </tr>
    <tr>
      <td><strong>Total Change Order Fee</strong></td>
      <td><strong>Fixed / NTE Commercial Quote</strong></td>
      <td>—</td>
      <td><strong>${escapeHtml(formatUsd(totalCents))}</strong></td>
    </tr>
  </tbody>
</table>

<h2>4. Client Sign-Off</h2>
<table>
  <tbody>
    <tr><th>Approval Status</th><td><strong>${escapeHtml(statusLabel)}</strong></td></tr>
    <tr><th>Client Authorized Representative</th><td>____________________________</td></tr>
    <tr><th>Approval Date</th><td>____________________________</td></tr>
  </tbody>
</table>
`.trim();
}

export async function syncIssueVerdictProperty(issueKey, verdictPayload, { preferUser = false } = {}) {
  const res = await requestJira(
    route`/rest/api/3/issue/${issueKey}/properties/scopeledger_verdict`,
    {
      method: 'PUT',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(verdictPayload)
    },
    { preferUser }
  );
  if (!res.ok) {
    const err = await safeJson(res);
    console.warn(`Failed syncing scopeledger_verdict on ${issueKey}:`, res.status, err);
  }
  return res.ok;
}

export async function generateChangeOrder(
  projectKey,
  issueKey,
  { roleName, rateCents, estimatedHours, riskBufferPct, addedUnits = 1, actorAccountId = '' } = {}
) {
  const [contract, clauses, audit, existingCo] = await Promise.all([
    getContract(projectKey),
    getClausesWithUsage(projectKey),
    getIssueAudit(issueKey),
    getActiveCoForIssue(issueKey)
  ]);

  if (!contract) {
    throw new Error('No locked SOW contract found for this project. Lock a SOW first.');
  }

  const matchedClause =
    audit?.clause_id ? clauses.find((c) => c.id === audit.clause_id) || null : null;

  const estimate = await estimateChangeOrder(projectKey, {
    workCategory: matchedClause?.category || 'general',
    clause: matchedClause,
    roleName: roleName || undefined,
    riskBufferPct: riskBufferPct !== undefined ? Number(riskBufferPct) : contract.risk_buffer_pct,
    preferUser: true
  });

  const finalHours = Number(estimatedHours || estimate.estimatedHours || 16);
  const finalRateCents = Number(rateCents || estimate.rateCents || 18000);
  const finalBuffer = Number(riskBufferPct ?? contract.risk_buffer_pct ?? 15);
  const finalRole = roleName || estimate.roleName || 'Senior Engineer';
  const quote = calculateQuoteCents({
    hours: finalHours,
    rateCents: finalRateCents,
    riskBufferPct: finalBuffer
  });

  const reuseDraft = existingCo && existingCo.order_type === 'PAID_CO' && existingCo.status === 'DRAFT';
  const coNumber = reuseDraft ? existingCo.co_number : await getNextCoNumber(projectKey, 'CO');
  const title = `Change Order #${coNumber} — ${issueKey}: ${String(audit?.audited_summary || issueKey).slice(0, 80)}`;

  const xhtml = buildChangeOrderHtml({
    coNumber,
    statusLabel: 'PENDING CLIENT APPROVAL',
    projectKey,
    issueKey,
    issueSummary: audit?.audited_summary || issueKey,
    clauseCode: audit?.clause_code || 'UNMAPPED',
    clauseExcerpt: audit?.matched_excerpt || '',
    reasonSummary: audit?.verdict_summary || 'Out-of-scope commercial change request.',
    workCategory: estimate.workCategory,
    roleName: finalRole,
    rateCents: quote.rateCents,
    estimatedHours: quote.hours,
    riskBufferPct: quote.riskBufferPct,
    baseCents: quote.baseCents,
    bufferCents: quote.bufferCents,
    totalCents: quote.totalCents,
    addedUnits: Number(addedUnits || 1),
    basisSummary: estimate.basisSummary,
    referenceIssues: estimate.referenceIssues,
    sowTitle: contract.confluence_title
  });

  let confluencePageId = reuseDraft ? existingCo.confluence_page_id : '';
  let confluenceUrl = reuseDraft ? existingCo.confluence_url : '';

  if (confluencePageId) {
    const getRes = await requestConfluence(route`/wiki/api/v2/pages/${confluencePageId}`, { method: 'GET' });
    if (getRes.ok) {
      const current = await safeJson(getRes);
      const nextVer = Number(current?.version?.number || 1) + 1;
      const putRes = await requestConfluence(route`/wiki/api/v2/pages/${confluencePageId}`, {
        method: 'PUT',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          id: confluencePageId,
          status: 'current',
          title,
          body: { representation: 'storage', value: xhtml },
          version: { number: nextVer, message: `Updated ${coNumber} via ScopeLedger` }
        })
      });
      if (putRes.ok) {
        const updated = await safeJson(putRes);
        confluenceUrl = buildConfluenceUrl(updated?._links?.base, updated?._links?.webui) || confluenceUrl;
      }
    } else {
      confluencePageId = '';
    }
  }

  if (!confluencePageId) {
    const createRes = await requestConfluence(route`/wiki/api/v2/pages`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        spaceId: String(contract.confluence_space_id),
        status: 'current',
        title,
        parentId: String(contract.confluence_page_id),
        body: {
          representation: 'storage',
          value: xhtml
        }
      })
    });

    const created = await safeJson(createRes);
    if (!createRes.ok) {
      throw new Error(`Confluence page creation failed (${createRes.status}): ${JSON.stringify(created)}`);
    }
    confluencePageId = String(created.id || '');
    confluenceUrl = buildConfluenceUrl(created?._links?.base, created?._links?.webui);
  }

  const saved = await upsertChangeOrder({
    coNumber,
    projectKey,
    issueKey,
    clauseId: audit?.clause_id || null,
    clauseCode: audit?.clause_code || 'UNMAPPED',
    orderType: 'PAID_CO',
    status: 'DRAFT',
    confluencePageId,
    confluenceUrl,
    workCategory: estimate.workCategory,
    roleName: finalRole,
    rateCents: quote.rateCents,
    estimatedHours: quote.hours,
    riskBufferPct: quote.riskBufferPct,
    totalCents: quote.totalCents,
    addedUnits: Number(addedUnits || 1),
    p75Basis: {
      basisType: estimate.basisType,
      basisSummary: estimate.basisSummary,
      referenceIssues: estimate.referenceIssues
    },
    actorAccountId
  });

  await postJiraAuditComment(
    issueKey,
    `ScopeLedger — Change Order #${coNumber} Drafted`,
    [
      `Estimated Quote: ${formatUsd(quote.totalCents)} (${quote.hours}h × ${formatUsd(quote.rateCents)}/hr + ${quote.riskBufferPct}% buffer, ${finalRole})`,
      `Basis: ${estimate.basisSummary}`,
      confluenceUrl ? `Confluence Document: ${confluenceUrl}` : 'Confluence Document created under bound SOW.',
      'Status: DRAFT (Pending Client Approval — Jira In Progress gate remains locked until approved).'
    ],
    { preferUser: true }
  );

  return saved;
}

export async function approveChangeOrder(projectKey, coNumber, actorAccountId = '') {
  const co = await getChangeOrderByNumber(coNumber, projectKey);
  if (!co) throw new Error(`Change Order ${coNumber} not found.`);
  if (co.status === 'APPROVED') return co;

  const [contract, audit] = await Promise.all([
    getContract(projectKey),
    getIssueAudit(co.issue_key)
  ]);

  // 1. Expand quota OR add CO_AMENDMENT clause depending on block reason
  let targetClauseId = co.clause_id;
  let targetClauseCode = co.clause_code;
  let allocatedUnits = 0;

  if (audit?.reason_code === 'QUOTA_EXCEEDED' && co.clause_id) {
    await expandClauseQuota(projectKey, co.clause_id, co.added_units || 1);
    allocatedUnits = co.added_units || 1;
  } else {
    targetClauseId = await addAmendmentClause(projectKey, {
      coNumber: co.co_number,
      title: `Approved CO #${co.co_number}: ${audit?.audited_summary || co.issue_key}`,
      excerpt: `Client-approved commercial Change Order #${co.co_number} (${formatUsd(co.total_cents)}) amending locked SOW.`,
      category: co.work_category,
      keywords: co.work_category,
      roleName: co.role_name,
      rateCents: co.rate_cents,
      baselineHours: Math.round(co.estimated_hours || 16)
    });
    targetClauseCode = `AMEND-${co.co_number}`;
    allocatedUnits = 1;
  }

  // 2. Update Change Order status in Forge SQL
  const updatedCo = await updateChangeOrderStatus(coNumber, 'APPROVED', actorAccountId);

  // 3. Best-effort update Confluence child page status banner to CLIENT APPROVED
  if (co.confluence_page_id) {
    try {
      const getRes = await requestConfluence(
        route`/wiki/api/v2/pages/${co.confluence_page_id}?body-format=storage`,
        { method: 'GET' }
      );
      if (getRes.ok) {
        const page = await safeJson(getRes);
        const bodyVal = String(page?.body?.storage?.value || '')
          .replace(/PENDING CLIENT APPROVAL/g, 'CLIENT APPROVED')
          .replace(/#FF8B00/g, '#006644');
        await requestConfluence(route`/wiki/api/v2/pages/${co.confluence_page_id}`, {
          method: 'PUT',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: co.confluence_page_id,
            status: 'current',
            title: page.title,
            body: { representation: 'storage', value: bodyVal },
            version: {
              number: Number(page?.version?.number || 1) + 1,
              message: `Marked CLIENT APPROVED via ScopeLedger`
            }
          })
        });
      }
    } catch (err) {
      console.warn('Could not update Confluence CO approval badge:', err?.message || err);
    }
  }

  // 4. Unlock Jira issue in SQL + scopeledger_verdict entity property
  const newSummary = `Change Order #${co.co_number} (${formatUsd(co.total_cents)}) approved by client. Gate unlocked for delivery.`;
  if (audit) {
    await upsertIssueAudit({
      issueKey: co.issue_key,
      projectKey,
      clauseId: targetClauseId,
      clauseCode: targetClauseCode,
      allocatedUnits,
      verdictStatus: 'CO_APPROVED',
      reasonCode: 'CO_APPROVED',
      verdictSummary: newSummary,
      matchedExcerpt: audit.matched_excerpt || contract?.confluence_title || '',
      contentHash: audit.content_hash,
      auditedSummary: audit.audited_summary,
      auditedDescription: audit.audited_description,
      estimatedHours: co.estimated_hours,
      estimatedCents: co.total_cents,
      auditedBy: actorAccountId
    });

    await syncIssueVerdictProperty(
      co.issue_key,
      {
        status: 'CO_APPROVED',
        reasonCode: 'CO_APPROVED',
        clauseCode: targetClauseCode,
        coNumber: co.co_number,
        enforcementMode: contract?.enforcement_mode || 'HARD_GATE',
        contentHash: audit.content_hash,
        auditedSummary: audit.audited_summary,
        auditedDescription: audit.audited_description,
        auditedAt: new Date().toISOString()
      },
      { preferUser: true }
    );
  }

  await postJiraAuditComment(
    co.issue_key,
    `ScopeLedger — Change Order #${co.co_number} CLIENT APPROVED (Gate Unlocked)`,
    [
      `Recovered Revenue: ${formatUsd(co.total_cents)} (${co.estimated_hours}h × ${formatUsd(co.rate_cents)}/hr + ${co.risk_buffer_pct}% buffer)`,
      `SOW Amendment: ${targetClauseCode}`,
      co.confluence_url ? `Approved Confluence Quote: ${co.confluence_url}` : 'Confluence Change Order updated to CLIENT APPROVED.'
    ],
    { preferUser: true }
  );

  return updatedCo;
}

export async function applyGoodwillWaiver(
  projectKey,
  issueKey,
  { waiverReason, roleName, rateCents, estimatedHours, riskBufferPct, actorAccountId = '' } = {}
) {
  const cleanReason = String(waiverReason || '').trim();
  if (cleanReason.length < 5) {
    throw new Error('A commercial justification (at least 5 characters) is required for a Goodwill Waiver.');
  }

  const [contract, audit] = await Promise.all([
    getContract(projectKey),
    getIssueAudit(issueKey)
  ]);

  const quote = calculateQuoteCents({
    hours: Number(estimatedHours || audit?.estimated_hours || 16),
    rateCents: Number(rateCents || 18000),
    riskBufferPct: Number(riskBufferPct ?? contract?.risk_buffer_pct ?? 15)
  });

  const waiverNumber = await getNextCoNumber(projectKey, 'WV');
  const savedWaiver = await upsertChangeOrder({
    coNumber: waiverNumber,
    projectKey,
    issueKey,
    clauseId: audit?.clause_id || null,
    clauseCode: audit?.clause_code || 'UNMAPPED',
    orderType: 'WAIVER',
    status: 'WAIVED',
    confluencePageId: '',
    confluenceUrl: '',
    workCategory: 'waiver',
    roleName: roleName || 'Senior Engineer',
    rateCents: quote.rateCents,
    estimatedHours: quote.hours,
    riskBufferPct: quote.riskBufferPct,
    totalCents: quote.totalCents,
    addedUnits: 0,
    p75Basis: { basisType: 'GOODWILL_WAIVER' },
    waiverReason: cleanReason,
    actorAccountId
  });

  const newSummary = `Commercial Goodwill Waiver #${waiverNumber} recorded (${formatUsd(quote.totalCents)} waived). Reason: ${cleanReason}`;
  if (audit) {
    await upsertIssueAudit({
      issueKey,
      projectKey,
      clauseId: audit.clause_id,
      clauseCode: audit.clause_code,
      allocatedUnits: 0,
      verdictStatus: 'WAIVED',
      reasonCode: 'WAIVED',
      verdictSummary: newSummary,
      matchedExcerpt: audit.matched_excerpt || '',
      contentHash: audit.content_hash,
      auditedSummary: audit.audited_summary,
      auditedDescription: audit.audited_description,
      estimatedHours: quote.hours,
      estimatedCents: quote.totalCents,
      auditedBy: actorAccountId
    });

    await syncIssueVerdictProperty(
      issueKey,
      {
        status: 'WAIVED',
        reasonCode: 'WAIVED',
        clauseCode: audit.clause_code || 'WAIVED',
        waiverNumber,
        enforcementMode: contract?.enforcement_mode || 'HARD_GATE',
        contentHash: audit.content_hash,
        auditedSummary: audit.audited_summary,
        auditedDescription: audit.audited_description,
        auditedAt: new Date().toISOString()
      },
      { preferUser: true }
    );
  }

  await postJiraAuditComment(
    issueKey,
    `ScopeLedger — Goodwill Waiver #${waiverNumber} Recorded (Gate Unlocked)`,
    [
      `Waived Goodwill Value: ${formatUsd(quote.totalCents)} (${quote.hours}h × ${formatUsd(quote.rateCents)}/hr + ${quote.riskBufferPct}% buffer)`,
      `Commercial Justification: ${cleanReason}`,
      'Logged in the project Waived Goodwill Value ledger for renewal leverage.'
    ],
    { preferUser: true }
  );

  return savedWaiver;
}
