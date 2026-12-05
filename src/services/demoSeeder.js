import {
  requestJira,
  requestConfluence,
  route,
  safeJson,
  buildConfluenceUrl,
  makeAdfDoc
} from '../utils/atlassianApi';
import { upsertContract, upsertClausesMerge } from '../db/schema';
import { DEMO_SOW_TITLE, buildDemoSowHtml, parseSowHtml } from './sowParser';
import { auditJiraIssue } from './scopeAuditor';
import { attemptAutoAttachValidator } from './workflowGate';

const HISTORICAL_ISSUES = [
  {
    summary: 'Stripe Payment Gateway Webhook Integration',
    description:
      'Implemented production Stripe Checkout and webhook signature verification for subscription invoicing, refund event reconciliation, and automated failure retries across the Acme FinTech customer portal.',
    labels: ['integration', 'billing', 'sow-demo'],
    worklogHours: 22
  },
  {
    summary: 'Twilio SMS OTP Notification Integration',
    description:
      'Integrated Twilio Programmable Messaging API for two-factor login verification codes, delivery status callbacks, and rate-limited fallback handling in the customer account security workflow.',
    labels: ['integration', 'notifications', 'sow-demo'],
    worklogHours: 18
  },
  {
    summary: 'Executive Revenue KPI Analytics Dashboard',
    description:
      'Built executive monthly recurring revenue dashboard featuring interactive cohort charts, net retention breakdown tables, date-range filters, and scheduled CSV export for finance leadership.',
    labels: ['reporting', 'dashboard', 'sow-demo'],
    worklogHours: 16
  },
  {
    summary: 'Client SLA Compliance Analytics Dashboard',
    description:
      'Delivered client-facing SLA compliance reporting view displaying response time percentiles, uptime trend graphs, breach alert summaries, and downloadable monthly audit CSV packages.',
    labels: ['reporting', 'dashboard', 'sow-demo'],
    worklogHours: 20
  },
  {
    summary: 'Onboarding Flow Figma Wireframe Revision Round 1',
    description:
      'Completed first structured UX design revision round covering multi-step account onboarding wireframes, responsive small-screen breakpoint layouts, error state microcopy, and design token handoff in Figma.',
    labels: ['design', 'ux', 'sow-demo'],
    worklogHours: 12
  }
];

const BLOCKED_DEMO_ISSUES = [
  {
    summary: 'Add HubSpot CRM Bi-Directional Webhook Integration',
    description:
      'Client requested an additional third-party CRM integration connecting Acme FinTech portal leads, deal stages, and invoice statuses bidirectionally with their HubSpot CRM instance via REST webhooks.',
    labels: ['integration', 'crm', 'scope-creep-demo']
  },
  {
    summary: 'Implement Enterprise Okta SAML SSO & SCIM Provisioning',
    description:
      'Client security team asked to add enterprise multi-tenant Okta SAML 2.0 single sign-on login and automated SCIM user directory provisioning for 500 corporate seats before launch.',
    labels: ['auth', 'sso', 'scope-creep-demo']
  }
];

async function resolveDefaultSpace() {
  const res = await requestConfluence(route`/wiki/api/v2/spaces?limit=25`, { method: 'GET' });
  const data = await safeJson(res);
  if (!res.ok || !Array.isArray(data.results) || data.results.length === 0) {
    throw new Error(`No Confluence space found (${res.status}). Create at least one Confluence space first.`);
  }
  const preferred =
    data.results.find((s) => s.type === 'global' && s.status === 'current') || data.results[0];
  return {
    id: String(preferred.id),
    key: preferred.key,
    name: preferred.name
  };
}

async function createOrUpdateDemoSowPage(projectKey, spaceId) {
  const sowTitle = `${DEMO_SOW_TITLE} [${projectKey}]`;
  const xhtml = buildDemoSowHtml(projectKey);

  // Check if page with same title already exists in space
  const listRes = await requestConfluence(
    route`/wiki/api/v2/pages?space-id=${spaceId}&title=${sowTitle}&limit=5`,
    { method: 'GET' }
  );
  if (listRes.ok) {
    const listData = await safeJson(listRes);
    const existing = (listData.results || [])[0];
    if (existing) {
      const nextVersion = Number(existing.version?.number || 1) + 1;
      const putRes = await requestConfluence(route`/wiki/api/v2/pages/${existing.id}`, {
        method: 'PUT',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: existing.id,
          status: 'current',
          title: sowTitle,
          body: { representation: 'storage', value: xhtml },
          version: { number: nextVersion, message: 'Refreshed ScopeLedger Agency Demo SOW' }
        })
      });
      if (putRes.ok) {
        const updated = await safeJson(putRes);
        return {
          pageId: String(updated.id),
          spaceId,
          title: updated.title || sowTitle,
          version: Number(updated.version?.number || nextVersion),
          url: buildConfluenceUrl(updated?._links?.base, updated?._links?.webui),
          xhtml
        };
      }
    }
  }

  const createRes = await requestConfluence(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      spaceId,
      status: 'current',
      title: sowTitle,
      body: { representation: 'storage', value: xhtml }
    })
  });
  const created = await safeJson(createRes);
  if (!createRes.ok) {
    throw new Error(`Failed creating demo SOW page (${createRes.status}): ${JSON.stringify(created)}`);
  }

  return {
    pageId: String(created.id),
    spaceId,
    title: created.title || sowTitle,
    version: Number(created.version?.number || 1),
    url: buildConfluenceUrl(created?._links?.base, created?._links?.webui),
    xhtml
  };
}

async function resolveProjectIssueTypeId(projectKey) {
  const res = await requestJira(route`/rest/api/3/project/${projectKey}`, { method: 'GET' });
  const data = await safeJson(res);
  if (!res.ok) {
    throw new Error(`Unable to read Jira project ${projectKey} (${res.status})`);
  }
  const types = (data.issueTypes || []).filter((t) => !t.subtask);
  const preferred =
    types.find((t) => /^task$/i.test(t.name)) ||
    types.find((t) => /^story$/i.test(t.name)) ||
    types[0];
  if (!preferred) {
    throw new Error(`No non-subtask issue type found for project ${projectKey}`);
  }
  return { id: String(preferred.id), name: preferred.name };
}

async function logWorkAndCloseIssue(issueKey, hours) {
  // 1. Add realistic worklog
  await requestJira(route`/rest/api/3/issue/${issueKey}/worklog`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      timeSpentSeconds: Math.round(hours * 3600),
      comment: makeAdfDoc(`Historical delivery worklog recorded by ScopeLedger Agency Sandbox (${hours}h).`)
    })
  });

  // 2. Discover Done transition dynamically
  const transRes = await requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, { method: 'GET' });
  if (transRes.ok) {
    const transData = await safeJson(transRes);
    const doneTransition =
      (transData.transitions || []).find((t) => t.to?.statusCategory?.key === 'done') ||
      (transData.transitions || []).find((t) => /done|closed|resolved|complete/i.test(t.name || ''));

    if (doneTransition) {
      await requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ transition: { id: String(doneTransition.id) } })
      });
    }
  }
}

export async function seedAgencyDemo(projectKey, actorAccountId = '') {
  const startedAt = Date.now();

  // 1. Resolve Confluence space & Jira issue type in parallel
  const [space, issueType] = await Promise.all([
    resolveDefaultSpace(),
    resolveProjectIssueTypeId(projectKey)
  ]);

  // 2. Create/refresh SOW page in Confluence and lock clauses in Forge SQL
  const sowPage = await createOrUpdateDemoSowPage(projectKey, space.id);
  const parsed = parseSowHtml(sowPage.xhtml, sowPage.title);

  await upsertContract({
    projectKey,
    confluencePageId: sowPage.pageId,
    confluenceSpaceId: sowPage.spaceId,
    confluenceTitle: sowPage.title,
    confluenceUrl: sowPage.url,
    lockedVersion: sowPage.version,
    riskBufferPct: parsed.riskBufferPct,
    status: 'LOCKED',
    lockedBy: actorAccountId
  });
  await upsertClausesMerge(projectKey, parsed.clauses);

  // 3. Bulk-create all 7 Jira issues in 1 API call (fast!)
  const allSpecs = [...HISTORICAL_ISSUES, ...BLOCKED_DEMO_ISSUES];
  const bulkRes = await requestJira(route`/rest/api/3/issue/bulk`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      issueUpdates: allSpecs.map((spec) => ({
        fields: {
          project: { key: projectKey },
          issuetype: { id: issueType.id },
          summary: spec.summary,
          description: makeAdfDoc(spec.description),
          labels: spec.labels
        }
      }))
    })
  });
  const bulkData = await safeJson(bulkRes);
  if (!bulkRes.ok || !Array.isArray(bulkData.issues) || bulkData.issues.length < 7) {
    throw new Error(`Bulk issue creation failed (${bulkRes.status}): ${JSON.stringify(bulkData)}`);
  }

  const createdKeys = bulkData.issues.map((i) => i.key);
  const historicalKeys = createdKeys.slice(0, HISTORICAL_ISSUES.length);
  const blockedKeys = createdKeys.slice(HISTORICAL_ISSUES.length);

  // 4. Parallel log worklogs + transition 5 historical issues to Done
  await Promise.all(
    historicalKeys.map((key, idx) => logWorkAndCloseIssue(key, HISTORICAL_ISSUES[idx].worklogHours))
  );

  // 5. Audit 5 historical issues first (sequentially to guarantee deterministic quota fill 2/2 on Q-01!)
  for (let i = 0; i < historicalKeys.length; i += 1) {
    await auditJiraIssue(projectKey, historicalKeys[i], {
      requestedUnits: 1,
      preferUser: true,
      actorAccountId
    });
  }

  // 6. Audit 2 scope-creep demo issues (now Q-01 is 2/2 full -> HubSpot = QUOTA_EXCEEDED; Okta = EXCLUSION_HIT)
  const blockedAudits = await Promise.all(
    blockedKeys.map((key) =>
      auditJiraIssue(projectKey, key, {
        requestedUnits: 1,
        preferUser: true,
        actorAccountId
      })
    )
  );

  // 7. Check workflow gate status
  const gateStatus = await attemptAutoAttachValidator(projectKey);

  return {
    ok: true,
    elapsedMs: Date.now() - startedAt,
    projectKey,
    sowTitle: sowPage.title,
    sowUrl: sowPage.url,
    sowVersion: sowPage.version,
    clauseCount: parsed.clauses.length,
    historicalIssueKeys: historicalKeys,
    blockedIssues: blockedAudits.map((a) => ({
      key: a.audit.issue_key,
      summary: a.audit.audited_summary,
      status: a.audit.verdict_status,
      clauseCode: a.audit.clause_code,
      estimatedCents: a.audit.estimated_cents
    })),
    workflowGate: gateStatus
  };
}
