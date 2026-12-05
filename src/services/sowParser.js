import { stripHtml, escapeHtml, normalizeTokens } from '../utils/textUtils.js';

export const DEMO_SOW_TITLE = 'Acme FinTech Portal — Statement of Work (SOW v1.0)';

export const DEFAULT_DEMO_CLAUSES = [
  {
    clauseCode: 'Q-01',
    clauseType: 'QUOTA',
    title: 'Third-Party API Integrations',
    excerpt: 'Agency shall deliver up to two (2) production third-party REST/Webhook API integrations (e.g., payment gateway, SMS/email provider). Any additional external connector requires an approved Change Order.',
    category: 'integration',
    keywords: 'integration,api,webhook,connector,crm,hubspot,salesforce,stripe,twilio,sync,third-party,rest',
    quotaLimit: 2,
    unitType: 'COUNT',
    roleName: 'Senior Engineer',
    rateCents: 18000,
    baselineHours: 20
  },
  {
    clauseCode: 'Q-02',
    clauseType: 'QUOTA',
    title: 'Custom Analytics Dashboards',
    excerpt: 'Scope includes up to three (3) custom executive reporting dashboards with CSV export. Additional reporting views or BI connectors are billable via Change Order.',
    category: 'reporting',
    keywords: 'dashboard,analytics,report,reporting,kpi,chart,metrics,export,bi,widget',
    quotaLimit: 3,
    unitType: 'COUNT',
    roleName: 'Frontend Engineer',
    rateCents: 15000,
    baselineHours: 18
  },
  {
    clauseCode: 'Q-03',
    clauseType: 'QUOTA',
    title: 'UX Design Revision Rounds',
    excerpt: 'Includes up to two (2) structured Figma wireframe and UI revision rounds prior to sprint lock. Further design iterations incur billable design hours.',
    category: 'design',
    keywords: 'ux,ui,design,wireframe,figma,mockup,prototype,revision,branding,redesign',
    quotaLimit: 2,
    unitType: 'COUNT',
    roleName: 'UI/UX Designer',
    rateCents: 14000,
    baselineHours: 12
  },
  {
    clauseCode: 'EX-01',
    clauseType: 'EXCLUSION',
    title: 'Enterprise Multi-Tenant SAML / Okta SSO & SCIM Provisioning',
    excerpt: 'Explicitly Excluded: Enterprise SAML 2.0, Okta/Azure AD Single Sign-On (SSO), and automated SCIM directory provisioning are out of scope for Phase 1.',
    category: 'auth',
    keywords: 'sso,saml,okta,scim,ldap,active-directory,azure-ad,multi-tenant,enterprise-auth,identity-provider',
    quotaLimit: 0,
    unitType: 'COUNT',
    roleName: 'Solutions Architect',
    rateCents: 22000,
    baselineHours: 28
  },
  {
    clauseCode: 'EX-02',
    clauseType: 'EXCLUSION',
    title: 'Native iOS & Android Mobile Applications',
    excerpt: 'Explicitly Excluded: Native mobile application development (Swift/iOS, Kotlin/Android, React Native, Flutter) and App Store / Google Play publishing are excluded.',
    category: 'mobile',
    keywords: 'ios,android,mobile-app,native-mobile,swift,kotlin,react-native,flutter,app-store,play-store,push-notification',
    quotaLimit: 0,
    unitType: 'COUNT',
    roleName: 'Mobile Engineer',
    rateCents: 17500,
    baselineHours: 40
  },
  {
    clauseCode: 'EX-03',
    clauseType: 'EXCLUSION',
    title: 'Legacy SAP / ERP Bidirectional Data Migration',
    excerpt: 'Explicitly Excluded: Historical data migration or bidirectional synchronization with legacy SAP, NetSuite, or on-premise ERP databases is excluded from fixed fee.',
    category: 'migration',
    keywords: 'sap,erp,netsuite,legacy,migration,etl,warehouse,oracle,bidirectional-migration',
    quotaLimit: 0,
    unitType: 'COUNT',
    roleName: 'Solutions Architect',
    rateCents: 22000,
    baselineHours: 36
  },
  {
    clauseCode: 'IN-01',
    clauseType: 'INCLUSION',
    title: 'Responsive Web Portal Core CRUD & User Profile',
    excerpt: 'Included: Core responsive web portal pages, standard email/password authentication, account profile management, and role-based portal navigation.',
    category: 'frontend',
    keywords: 'portal,profile,crud,account,settings,responsive,navigation,table,form,web',
    quotaLimit: 0,
    unitType: 'COUNT',
    roleName: 'Senior Engineer',
    rateCents: 18000,
    baselineHours: 14
  },
  {
    clauseCode: 'IN-02',
    clauseType: 'INCLUSION',
    title: 'Automated CI/CD & Staging Deployment Pipeline',
    excerpt: 'Included: Automated build, unit test execution, and staging environment deployment scripts for the web portal.',
    category: 'devops',
    keywords: 'cicd,pipeline,staging,deployment,docker,github-actions,build,release,monitoring',
    quotaLimit: 0,
    unitType: 'COUNT',
    roleName: 'DevOps Engineer',
    rateCents: 16500,
    baselineHours: 10
  }
];

export function buildDemoSowHtml(projectKey) {
  const quotaRows = DEFAULT_DEMO_CLAUSES.filter((c) => c.clauseType === 'QUOTA')
    .map(
      (c) => `<tr>
        <td><strong>${escapeHtml(c.clauseCode)}</strong></td>
        <td>${escapeHtml(c.title)}</td>
        <td>${escapeHtml(c.excerpt)}</td>
        <td>${c.quotaLimit}</td>
        <td>${escapeHtml(c.roleName)}</td>
        <td>$${(c.rateCents / 100).toFixed(0)}/hr</td>
        <td>${c.baselineHours}h</td>
        <td>${escapeHtml(c.category)}</td>
      </tr>`
    )
    .join('');

  const exclusionRows = DEFAULT_DEMO_CLAUSES.filter((c) => c.clauseType === 'EXCLUSION')
    .map(
      (c) => `<tr>
        <td><strong>${escapeHtml(c.clauseCode)}</strong></td>
        <td>${escapeHtml(c.title)}</td>
        <td>${escapeHtml(c.excerpt)}</td>
        <td>Excluded</td>
        <td>${escapeHtml(c.roleName)}</td>
        <td>$${(c.rateCents / 100).toFixed(0)}/hr</td>
        <td>${c.baselineHours}h</td>
        <td>${escapeHtml(c.category)}</td>
      </tr>`
    )
    .join('');

  const inclusionRows = DEFAULT_DEMO_CLAUSES.filter((c) => c.clauseType === 'INCLUSION')
    .map(
      (c) => `<tr>
        <td><strong>${escapeHtml(c.clauseCode)}</strong></td>
        <td>${escapeHtml(c.title)}</td>
        <td>${escapeHtml(c.excerpt)}</td>
        <td>Included</td>
        <td>${escapeHtml(c.roleName)}</td>
        <td>$${(c.rateCents / 100).toFixed(0)}/hr</td>
        <td>${c.baselineHours}h</td>
        <td>${escapeHtml(c.category)}</td>
      </tr>`
    )
    .join('');

  return `
<h1>${escapeHtml(DEMO_SOW_TITLE)}</h1>
<p><strong>Client:</strong> Acme FinTech Inc. &nbsp;|&nbsp; <strong>Delivery Project:</strong> ${escapeHtml(projectKey)} &nbsp;|&nbsp; <strong>Contract Model:</strong> Fixed-Scope with Change Order Governance &nbsp;|&nbsp; <strong>Risk Buffer:</strong> 15%</p>
<p>This Statement of Work defines deterministic delivery quotas, explicit exclusions, and agreed hourly Change Order rates enforced via ScopeLedger.</p>

<h2>1. Quantity Quotas (Fixed Allowances)</h2>
<table>
  <thead>
    <tr>
      <th>Clause ID</th>
      <th>Deliverable</th>
      <th>Contract Terms</th>
      <th>Quota Limit</th>
      <th>Role</th>
      <th>Hourly Rate</th>
      <th>Baseline Hours</th>
      <th>Category</th>
    </tr>
  </thead>
  <tbody>
    ${quotaRows}
  </tbody>
</table>

<h2>2. Explicit Exclusions (Out-of-Scope Red Lines)</h2>
<table>
  <thead>
    <tr>
      <th>Clause ID</th>
      <th>Excluded Item</th>
      <th>Contract Terms</th>
      <th>Allowance</th>
      <th>Change Order Role</th>
      <th>Hourly Rate</th>
      <th>Baseline Hours</th>
      <th>Category</th>
    </tr>
  </thead>
  <tbody>
    ${exclusionRows}
  </tbody>
</table>

<h2>3. Included Core Scope</h2>
<table>
  <thead>
    <tr>
      <th>Clause ID</th>
      <th>Included Item</th>
      <th>Contract Terms</th>
      <th>Allowance</th>
      <th>Role</th>
      <th>Hourly Rate</th>
      <th>Baseline Hours</th>
      <th>Category</th>
    </tr>
  </thead>
  <tbody>
    ${inclusionRows}
  </tbody>
</table>

<h2>4. Change Order Governance &amp; Pricing Formula</h2>
<p>Any work item exceeding a Quantity Quota, matching an Explicit Exclusion, or falling outside Included Core Scope requires a signed Change Order prior to entering In Progress. Change Order pricing is calculated using the 75th percentile (P75) of historical completed worklogs in this project multiplied by the locked Role Hourly Rate plus a <strong>15% risk buffer</strong>.</p>
`.trim();
}

function parseRateCents(raw) {
  const m = String(raw || '').match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
  if (!m) return 16000;
  return Math.round(parseFloat(m[1]) * 100);
}

function parseHours(raw, fallback = 16) {
  const m = String(raw || '').match(/(\d+(?:\.\d{1,2})?)/);
  if (!m) return fallback;
  return Math.max(1, Math.round(parseFloat(m[1])));
}

function parseQuotaInt(raw) {
  const m = String(raw || '').match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

function inferClauseType(code, text) {
  const c = String(code || '').toUpperCase();
  if (c.startsWith('Q-') || c.startsWith('QUOTA')) return 'QUOTA';
  if (c.startsWith('EX-') || c.startsWith('EXCL')) return 'EXCLUSION';
  if (c.startsWith('IN-') || c.startsWith('INC')) return 'INCLUSION';

  const lower = String(text || '').toLowerCase();
  if (/\b(exclud|out of scope|not included|prohibited|red line)\b/.test(lower)) {
    return 'EXCLUSION';
  }
  if (/\b(up to|max|maximum|limit|quota|allowance|rounds|integrations|dashboards)\b/.test(lower)) {
    return 'QUOTA';
  }
  return 'INCLUSION';
}

function inferCategory(title, excerpt, explicitCat) {
  if (explicitCat && explicitCat.trim()) return explicitCat.trim().toLowerCase();
  const text = `${title} ${excerpt}`.toLowerCase();
  if (/(sso|saml|okta|scim|auth|oauth|ldap)/.test(text)) return 'auth';
  if (/(ios|android|mobile|swift|kotlin|flutter|react native)/.test(text)) return 'mobile';
  if (/(sap|erp|migration|etl|legacy)/.test(text)) return 'migration';
  if (/(integration|api|webhook|connector|crm|sync|stripe|twilio|hubspot)/.test(text)) return 'integration';
  if (/(dashboard|analytics|report|kpi|chart|bi)/.test(text)) return 'reporting';
  if (/(ux|ui|design|wireframe|figma|mockup)/.test(text)) return 'design';
  if (/(ci\/cd|pipeline|staging|deploy|devops|docker)/.test(text)) return 'devops';
  return 'general';
}

const KNOWN_KEYWORDS_BY_CODE = new Map(DEFAULT_DEMO_CLAUSES.map((c) => [c.clauseCode, c.keywords]));

export function parseSowHtml(xhtml, pageTitle = '') {
  const html = String(xhtml || '');
  const bufferMatch = stripHtml(html).match(/(\d{1,2})\s*%\s*(?:risk\s*)?buffer/i);
  const riskBufferPct = bufferMatch ? parseInt(bufferMatch[1], 10) : 15;

  const clauses = [];
  const seenCodes = new Set();

  // 1. Parse HTML <table> rows first (highest fidelity)
  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch;
  while ((trMatch = trRegex.exec(html)) !== null) {
    const rowHtml = trMatch[1];
    if (/<th\b/i.test(rowHtml)) continue;
    const cells = [];
    const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    let tdMatch;
    while ((tdMatch = tdRegex.exec(rowHtml)) !== null) {
      cells.push(stripHtml(tdMatch[1]));
    }
    if (cells.length < 3) continue;

    const rawCode = cells[0].trim();
    const codeMatch = rawCode.match(/^([A-Z]{1,5}-\d{1,3})/i);
    if (!codeMatch) continue;

    const clauseCode = codeMatch[1].toUpperCase();
    if (seenCodes.has(clauseCode)) continue;
    seenCodes.add(clauseCode);

    const title = cells[1] || clauseCode;
    const excerpt = cells[2] || title;
    const clauseType = inferClauseType(clauseCode, `${title} ${excerpt} ${cells[3] || ''}`);
    const quotaLimit = clauseType === 'QUOTA' ? Math.max(1, parseQuotaInt(cells[3])) : 0;
    const roleName = (cells[4] || 'Senior Engineer').trim();
    const rateCents = parseRateCents(cells[5] || '$160/hr');
    const baselineHours = parseHours(cells[6] || '16h', 16);
    const category = inferCategory(title, excerpt, cells[7] || '');

    const knownKws = KNOWN_KEYWORDS_BY_CODE.get(clauseCode);
    const derivedKeywords = knownKws
      ? knownKws
      : Array.from(new Set(normalizeTokens(`${title} ${excerpt} ${category}`))).join(',');

    clauses.push({
      clauseCode,
      clauseType,
      title,
      excerpt,
      category,
      keywords: derivedKeywords,
      quotaLimit,
      unitType: 'COUNT',
      roleName,
      rateCents,
      baselineHours
    });
  }

  // 2. Fallback: parse unstructured bullet points / paragraphs if no structured table clauses found
  if (clauses.length === 0) {
    const plainLines = stripHtml(html)
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length >= 12);

    let qIdx = 1;
    let exIdx = 1;
    let inIdx = 1;

    for (const line of plainLines) {
      const lower = line.toLowerCase();
      let clauseType = null;
      if (/\b(exclud|out of scope|not included)\b/.test(lower)) {
        clauseType = 'EXCLUSION';
      } else if (/\b(up to|maximum|max|limit|quota)\s+\d+/i.test(line)) {
        clauseType = 'QUOTA';
      } else if (/\b(included|in scope|deliverable)\b/.test(lower)) {
        clauseType = 'INCLUSION';
      }
      if (!clauseType) continue;

      const clauseCode =
        clauseType === 'QUOTA'
          ? `Q-${String(qIdx++).padStart(2, '0')}`
          : clauseType === 'EXCLUSION'
            ? `EX-${String(exIdx++).padStart(2, '0')}`
            : `IN-${String(inIdx++).padStart(2, '0')}`;

      const numMatch = line.match(/(?:up to|max|maximum|limit|quota)[^\d]{0,12}(\d+)/i);
      const rateMatch = line.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
      const title = line.slice(0, 80);
      const category = inferCategory(title, line, '');
      clauses.push({
        clauseCode,
        clauseType,
        title,
        excerpt: line.slice(0, 360),
        category,
        keywords: normalizeTokens(`${title} ${line} ${category}`).join(','),
        quotaLimit: clauseType === 'QUOTA' ? Math.max(1, numMatch ? parseInt(numMatch[1], 10) : 2) : 0,
        unitType: 'COUNT',
        roleName: clauseType === 'EXCLUSION' ? 'Solutions Architect' : 'Senior Engineer',
        rateCents: rateMatch ? Math.round(parseFloat(rateMatch[1]) * 100) : 18000,
        baselineHours: 16
      });
    }
  }

  return {
    pageTitle,
    riskBufferPct,
    clauses
  };
}
