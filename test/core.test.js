import test from 'node:test';
import assert from 'node:assert/strict';

import {
  extractPlainTextFromAdf,
  countValidWords,
  sha256Hex,
  formatUsd,
  formatNextCoNumber,
  parseWrittenNumber,
  buildClientEmailBrief
} from '../src/utils/textUtils.js';
import { buildDemoSowHtml, parseSowHtml } from '../src/services/sowParser.js';
import {
  computeP75,
  calculateQuoteCents,
  selectHistoricalBasis
} from '../src/services/pricingEngine.js';
import { evaluateScope } from '../src/services/scopeEngine.js';
import { detectAttachedWorkflowValidator } from '../src/services/workflowRuleParser.js';

test('sowParser extracts all demo SOW clauses with exact integer cents and quotas', () => {
  const html = buildDemoSowHtml('DEMO');
  const parsed = parseSowHtml(html, 'Demo SOW');

  assert.equal(parsed.riskBufferPct, 15);
  assert.equal(parsed.clauses.length, 8);

  const q01 = parsed.clauses.find((c) => c.clauseCode === 'Q-01');
  assert.ok(q01);
  assert.equal(q01.clauseType, 'QUOTA');
  assert.equal(q01.quotaLimit, 2);
  assert.equal(q01.rateCents, 18000);

  const ex01 = parsed.clauses.find((c) => c.clauseCode === 'EX-01');
  assert.ok(ex01);
  assert.equal(ex01.clauseType, 'EXCLUSION');
  assert.equal(ex01.rateCents, 22000);
});

test('pricingEngine computes P75 and integer cents accurately without floating point drift', () => {
  assert.equal(computeP75([12, 16, 18, 20, 22]), 20);
  assert.equal(computeP75([18, 22]), 21);

  const quote = calculateQuoteCents({ hours: 21, rateCents: 18000, riskBufferPct: 15 });
  // 21 * $180 = $3,780.00 -> +15% ($567.00) = $4,347.00 = 434700 cents
  assert.equal(quote.baseCents, 378000);
  assert.equal(quote.bufferCents, 56700);
  assert.equal(quote.totalCents, 434700);
  assert.equal(formatUsd(quote.totalCents), '$4,347');
});

test('pricingEngine 3-tier cold-start fallback selects category P75 -> project P75 -> role baseline', () => {
  const closed = [
    { key: 'DEMO-1', summary: 'Stripe webhook integration', labels: ['integration'], components: [], hours: 22 },
    { key: 'DEMO-2', summary: 'Twilio SMS integration', labels: ['integration'], components: [], hours: 18 },
    { key: 'DEMO-3', summary: 'Revenue dashboard', labels: ['reporting'], components: [], hours: 16 }
  ];

  const catBasis = selectHistoricalBasis(closed, { workCategory: 'integration', defaultBaselineHours: 14 });
  assert.equal(catBasis.basisType, 'CATEGORY_HISTORY_P75');
  assert.equal(catBasis.estimatedHours, 21);
  assert.equal(catBasis.referenceIssues.length, 2);

  const projBasis = selectHistoricalBasis(closed, { workCategory: 'auth', defaultBaselineHours: 28 });
  assert.equal(projBasis.basisType, 'PROJECT_HISTORY_P75');
  assert.equal(projBasis.estimatedHours, 20);

  const fallbackBasis = selectHistoricalBasis([], { workCategory: 'auth', defaultBaselineHours: 28 });
  assert.equal(fallbackBasis.basisType, 'ROLE_BASELINE_FALLBACK');
  assert.equal(fallbackBasis.estimatedHours, 28);
});

test('scopeEngine enforces <15 words, exclusions, quota limits, idempotent re-audit, and unmapped drift', () => {
  const parsed = parseSowHtml(buildDemoSowHtml('DEMO'), 'Demo SOW');
  const clausesWithUsage = parsed.clauses.map((c) => ({
    id: `DEMO_${c.clauseCode}`,
    clause_code: c.clauseCode,
    clause_type: c.clauseType,
    title: c.title,
    excerpt: c.excerpt,
    category: c.category,
    keywords: c.keywords,
    quota_limit: c.quotaLimit,
    role_name: c.roleName,
    rate_cents: c.rateCents,
    baseline_hours: c.baselineHours,
    used_units: c.clauseCode === 'Q-01' ? 2 : 0
  }));

  // 1. Insufficient detail (< 15 words)
  const shortRes = evaluateScope({
    summary: 'Add HubSpot sync',
    descriptionText: 'Please add HubSpot CRM sync soon.',
    clausesWithUsage
  });
  assert.equal(shortRes.verdictStatus, 'INSUFFICIENT_DETAIL');
  assert.equal(shortRes.allowed, false);

  // 2. Explicit exclusion hit (Okta SAML SSO)
  const exclRes = evaluateScope({
    summary: 'Implement Enterprise Okta SAML SSO',
    descriptionText:
      'Client security team asked to add enterprise multi-tenant Okta SAML 2.0 single sign-on login and automated SCIM user directory provisioning for 500 corporate seats before launch.',
    labels: ['auth', 'sso'],
    clausesWithUsage
  });
  assert.equal(exclRes.verdictStatus, 'EXCLUSION_HIT');
  assert.equal(exclRes.matchedClause.clause_code, 'EX-01');
  assert.equal(exclRes.allowed, false);

  // 3. Quota exceeded (Q-01 already 2/2 used)
  const quotaExceeded = evaluateScope({
    summary: 'Add HubSpot CRM Bi-Directional Webhook Integration',
    descriptionText:
      'Client requested an additional third-party CRM integration connecting portal leads, deal stages, and invoice statuses bidirectionally with their HubSpot CRM instance via REST webhooks.',
    labels: ['integration'],
    clausesWithUsage
  });
  assert.equal(quotaExceeded.verdictStatus, 'QUOTA_EXCEEDED');
  assert.equal(quotaExceeded.matchedClause.clause_code, 'Q-01');
  assert.equal(quotaExceeded.allowed, false);

  // 4. Idempotent re-audit of an existing IN_SCOPE issue holding 1 unit on Q-01 (2/2) stays IN_SCOPE!
  const reauditSelf = evaluateScope({
    summary: 'Stripe Payment Gateway Webhook Integration',
    descriptionText:
      'Implemented production Stripe Checkout and webhook signature verification for subscription invoicing, refund event reconciliation, and automated failure retries across the customer portal.',
    labels: ['integration'],
    clausesWithUsage,
    existingAudit: {
      clause_id: 'DEMO_Q-01',
      verdict_status: 'IN_SCOPE',
      allocated_units: 1
    }
  });
  assert.equal(reauditSelf.verdictStatus, 'IN_SCOPE');
  assert.equal(reauditSelf.allowed, true);
  assert.equal(reauditSelf.allocatedUnits, 1);

  // 5. Unmapped drift
  const driftRes = evaluateScope({
    summary: 'Build custom blockchain smart contract treasury vault',
    descriptionText:
      'Client executives asked our agency to invent a brand new decentralized solidity smart contract treasury vault with hardware wallet signing for quarterly dividend distributions.',
    clausesWithUsage
  });
  assert.equal(driftRes.verdictStatus, 'UNMAPPED_DRIFT');
  assert.equal(driftRes.allowed, false);
});

test('ADF extraction and SHA-256 anti-tamper hash detect subtle edits', () => {
  const adf = {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Build responsive portal profile page with email login.' }]
      }
    ]
  };
  const plain = extractPlainTextFromAdf(adf);
  assert.equal(countValidWords(plain), 8);
  const h1 = sha256Hex(`Title\n${plain}`);
  const h2 = sha256Hex(`Title\n${plain} Plus hidden Okta SSO.`);
  assert.notEqual(h1, h2);
});

test('workflowRuleParser detects attached ScopeLedger Scope Gate from Jira workflow rule config', () => {
  const jiraResponse = {
    values: [
      {
        workflowId: { name: 'Software Simplified Workflow for Project MSD' },
        validators: [
          {
            id: 'rule-123',
            key: 'ari:cloud:jira::extension/94c14d5d-7f1c-4911-9d6c-196ae7676362/dev/static/scopeledger-scope-gate',
            configuration: { disabled: false },
            transition: { id: 31, name: 'In Progress' }
          }
        ]
      }
    ]
  };
  const res = detectAttachedWorkflowValidator(jiraResponse, 'MSD');
  assert.equal(res.attached, true);
  assert.equal(res.workflowCount, 1);
  assert.equal(res.projectSpecificMatch, true);

  const emptyRes = detectAttachedWorkflowValidator({ values: [] }, 'MSD');
  assert.equal(emptyRes.attached, false);
});

test('multi-project co_number isolation prevents cross-project collisions and coexists with legacy CO-01', () => {
  assert.equal(formatNextCoNumber('MSD', 'CO', []), 'MSD-CO-01');
  assert.equal(formatNextCoNumber('ACME', 'CO', []), 'ACME-CO-01');
  assert.equal(formatNextCoNumber('MSD', 'CO', ['CO-01']), 'MSD-CO-02');
  assert.equal(formatNextCoNumber('MSD', 'WV', ['WV-01', 'MSD-WV-02']), 'MSD-WV-03');
  assert.notEqual(
    formatNextCoNumber('MSD', 'CO', []),
    formatNextCoNumber('ACME', 'CO', [])
  );
});

test('workflowRuleParser isolates project workflows so Project B does not falsely inherit Project A gate', () => {
  const jiraResponse = {
    values: [
      {
        workflowId: { name: 'Software Simplified Workflow for Project MSD' },
        validators: [
          {
            id: 'rule-123',
            key: 'ari:cloud:jira::extension/94c14d5d-7f1c-4911-9d6c-196ae7676362/dev/static/scopeledger-scope-gate',
            configuration: { disabled: false }
          }
        ]
      }
    ]
  };

  const msdRes = detectAttachedWorkflowValidator(jiraResponse, 'MSD', ['Software Simplified Workflow for Project MSD']);
  assert.equal(msdRes.attached, true);

  const proj2Res = detectAttachedWorkflowValidator(jiraResponse, 'PROJ2', ['Classic Default Workflow']);
  assert.equal(proj2Res.attached, false);
  assert.equal(proj2Res.siteWideAttached, true);
});

test('scopeEngine negation-aware matching prevents false positives on "Do NOT integrate Okta SSO"', () => {
  const parsed = parseSowHtml(buildDemoSowHtml('DEMO'), 'Demo SOW');
  const clausesWithUsage = parsed.clauses.map((c) => ({
    id: `DEMO_${c.clauseCode}`,
    clause_code: c.clauseCode,
    clause_type: c.clauseType,
    title: c.title,
    excerpt: c.excerpt,
    category: c.category,
    keywords: c.keywords,
    quota_limit: c.quotaLimit,
    unit_type: c.unitType || 'COUNT',
    role_name: c.roleName,
    rate_cents: c.rateCents,
    baseline_hours: c.baselineHours,
    used_units: 0
  }));

  const res = evaluateScope({
    summary: 'Build responsive web portal account profile settings page',
    descriptionText:
      'Implement standard email and password login for the responsive web portal user profile form. Do NOT add Okta SAML SSO or HubSpot integration in this sprint.',
    clausesWithUsage
  });
  assert.equal(res.verdictStatus, 'IN_SCOPE');
  assert.equal(res.matchedClause.clause_code, 'IN-01');
  assert.equal(res.allowed, true);
});

test('sowParser parses generic non-Q01 tables, written English numbers, and HOURS retainers', () => {
  assert.equal(parseWrittenNumber('up to two integrations'), 2);
  assert.equal(parseWrittenNumber('最多三个接口'), 3);

  const genericHtml = `
    <h2>Deliverables &amp; Retainers</h2>
    <table>
      <thead>
        <tr><th>Deliverable</th><th>Scope Description</th><th>Allowance</th><th>Rate</th></tr>
      </thead>
      <tbody>
        <tr>
          <td>Monthly DevOps Support Retainer</td>
          <td>Includes up to 40 hours of staging and CI/CD support per month.</td>
          <td>40 hours</td>
          <td>$175/hr</td>
        </tr>
        <tr>
          <td>Third-Party Webhook Integrations</td>
          <td>Up to two third-party API webhook connectors included.</td>
          <td>Up to two</td>
          <td>$190/hr</td>
        </tr>
        <tr>
          <td>Legacy Oracle ERP Migration</td>
          <td>Explicitly excluded from fixed fee scope.</td>
          <td>Excluded</td>
          <td>$220/hr</td>
        </tr>
      </tbody>
    </table>
  `;

  const parsed = parseSowHtml(genericHtml, 'Generic Agency SOW');
  assert.equal(parsed.clauses.length, 3);
  const retainer = parsed.clauses.find((c) => c.unitType === 'HOURS');
  assert.ok(retainer);
  assert.equal(retainer.quotaLimit, 40);
  assert.equal(retainer.rateCents, 17500);

  const twoQuota = parsed.clauses.find((c) => c.title.includes('Webhook'));
  assert.ok(twoQuota);
  assert.equal(twoQuota.clauseType, 'QUOTA');
  assert.equal(twoQuota.quotaLimit, 2);

  const excl = parsed.clauses.find((c) => c.clauseType === 'EXCLUSION');
  assert.ok(excl);
});

test('scopeEngine enforces HOURS retainer quotas and detects overflow accurately', () => {
  const clausesWithUsage = [
    {
      id: 'DEMO_Q-01',
      clause_code: 'Q-01',
      clause_type: 'QUOTA',
      title: 'Monthly DevOps Retainer',
      excerpt: 'Includes 40 hours per month of DevOps staging & release support.',
      category: 'devops',
      keywords: 'devops,staging,deployment,pipeline,retainer',
      quota_limit: 40,
      unit_type: 'HOURS',
      role_name: 'DevOps Engineer',
      rate_cents: 16500,
      baseline_hours: 8,
      used_units: 36
    }
  ];

  const fitRes = evaluateScope({
    summary: 'Update staging deployment pipeline container cache',
    descriptionText:
      'Optimize our staging deployment pipeline Docker layer caching and release monitoring scripts for faster CI builds across environments.',
    clausesWithUsage,
    requestedHours: 4
  });
  assert.equal(fitRes.verdictStatus, 'IN_SCOPE');
  assert.equal(fitRes.allocatedUnits, 4);

  const overflowRes = evaluateScope({
    summary: 'Rebuild staging deployment pipeline cluster',
    descriptionText:
      'Reconfigure staging deployment pipeline cluster autoscaling, blue-green release hooks, and log aggregation dashboards for production parity.',
    clausesWithUsage,
    requestedHours: 6
  });
  assert.equal(overflowRes.verdictStatus, 'QUOTA_EXCEEDED');
  assert.equal(overflowRes.allowed, false);
});

test('multilingual CJK SOW parsing, word counting, and Chinese Jira issue scope matching', () => {
  const cnSow = `
    <p>包含核心Web门户页面与基础账号登录交付物。</p>
    <p>最多包含2个第三方支付或短信接口对接，单价 $180/hr。</p>
    <p>不包含企业级单点登录SSO以及遗留SAP数据迁移。</p>
  `;
  const parsed = parseSowHtml(cnSow, '中文合同 SOW');
  assert.ok(parsed.clauses.length >= 2);

  const shortCn = '加一个登录';
  assert.ok(countValidWords(shortCn) < 15);

  const detailedCn = '客户安全团队临时要求在上线前补充企业级单点登录SSO与遗留SAP数据迁移对接方案，并覆盖全部历史订单记录同步。';
  assert.ok(countValidWords(detailedCn) >= 15);

  const clausesWithUsage = parsed.clauses.map((c) => ({
    id: `CN_${c.clauseCode}`,
    clause_code: c.clauseCode,
    clause_type: c.clauseType,
    title: c.title,
    excerpt: c.excerpt,
    category: c.category,
    keywords: c.keywords,
    quota_limit: c.quotaLimit,
    unit_type: c.unitType,
    role_name: c.roleName,
    rate_cents: c.rateCents,
    baseline_hours: c.baselineHours,
    used_units: 0
  }));

  const exclRes = evaluateScope({
    summary: '补充企业级单点登录SSO对接',
    descriptionText: detailedCn,
    clausesWithUsage
  });
  assert.equal(exclRes.verdictStatus, 'EXCLUSION_HIT');
  assert.equal(exclRes.allowed, false);
});

test('buildClientEmailBrief produces clean client-ready subject and plain-English body', () => {
  const brief = buildClientEmailBrief({
    issueKey: 'MSD-24',
    co: {
      co_number: 'MSD-CO-01',
      issue_key: 'MSD-24',
      clause_code: 'Q-01',
      role_name: 'Senior Engineer',
      estimated_hours: 21,
      rate_cents: 18000,
      risk_buffer_pct: 15,
      total_cents: 434700,
      confluence_url: 'https://example.atlassian.net/wiki/spaces/SOW/pages/12345'
    },
    contract: {
      confluence_title: 'Acme FinTech Portal — Statement of Work (SOW v1.0)'
    },
    audit: {
      audited_summary: 'Add HubSpot CRM Bi-Directional Webhook Integration',
      matched_excerpt: 'Agency shall deliver up to two (2) production third-party REST/Webhook API integrations.'
    }
  });

  assert.ok(brief);
  assert.equal(
    brief.subject,
    'Change Order #MSD-CO-01: Add HubSpot CRM Bi-Directional Webhook Integration ($4,347)'
  );
  assert.ok(brief.body.includes('$4,347'));
  assert.ok(brief.body.includes('Q-01'));
  assert.ok(brief.body.includes('https://example.atlassian.net/wiki/spaces/SOW/pages/12345'));
  assert.ok(brief.body.includes('Reply "Approved"'));
});

test('buildClientEmailBrief returns null when no Change Order is present', () => {
  assert.equal(buildClientEmailBrief({ co: null }), null);
});
