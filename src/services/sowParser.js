import { stripHtml, escapeHtml, normalizeTokens, parseWrittenNumber } from '../utils/textUtils.js';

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
  return parseWrittenNumber(raw, 0);
}

function inferUnitType(text) {
  const s = String(text || '');
  if (/\b\d*\s*(?:hours?|hrs?|hr)\b/i.test(s) || /(?:小时|工时|人时)/.test(s)) {
    return 'HOURS';
  }
  return 'COUNT';
}

function inferClauseType(code, text) {
  const c = String(code || '').toUpperCase();
  if (c.startsWith('Q-') || c.startsWith('QUOTA')) return 'QUOTA';
  if (c.startsWith('EX-') || c.startsWith('EXCL')) return 'EXCLUSION';
  if (c.startsWith('IN-') || c.startsWith('INC')) return 'INCLUSION';

  const lower = String(text || '').toLowerCase();
  if (
    /\b(exclud\w*|out of scope|not included|prohibited|red line)\b/.test(lower) ||
    /(不包含|除外|范围之外|排除|不涵盖|另行报价)/.test(text)
  ) {
    return 'EXCLUSION';
  }
  if (
    /\b(up to|max|maximum|limit|quota|allowance|retainer|hours?|hrs?|rounds|integrations|dashboards)\b/.test(lower) ||
    /(最多|不超过|上限|配额|额度|小时|工时)/.test(text)
  ) {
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
  let autoQ = 1;
  let autoEx = 1;
  let autoIn = 1;

  const nextAutoCode = (type) => {
    const prefix = type === 'QUOTA' ? 'Q' : type === 'EXCLUSION' ? 'EX' : 'IN';
    let code = '';
    do {
      const idx = type === 'QUOTA' ? autoQ++ : type === 'EXCLUSION' ? autoEx++ : autoIn++;
      code = `${prefix}-${String(idx).padStart(2, '0')}`;
    } while (seenCodes.has(code));
    return code;
  };

  // 1. Parse HTML <table> blocks (supports both explicit Clause ID tables and generic agency SOW tables)
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  let tableMatch;
  while ((tableMatch = tableRegex.exec(html)) !== null) {
    const tableHtml = tableMatch[1];
    const headers = [];
    const thRegex = /<th[^>]*>([\s\S]*?)<\/th>/gi;
    let thMatch;
    while ((thMatch = thRegex.exec(tableHtml)) !== null) {
      headers.push(stripHtml(thMatch[1]).toLowerCase());
    }

    const colIdx = {
      code: headers.findIndex((h) => /(clause|code|id|编号)/.test(h)),
      title: headers.findIndex((h) => /(deliverable|item|title|name|excluded|included|交付|名称|条目)/.test(h)),
      excerpt: headers.findIndex((h) => /(terms|description|scope|detail|notes|说明|描述|条款)/.test(h)),
      quota: headers.findIndex((h) => /(quota|limit|allowance|hours|qty|quantity|配额|上限|数量|工时)/.test(h)),
      role: headers.findIndex((h) => /(role|resource|角色)/.test(h)),
      rate: headers.findIndex((h) => /(rate|price|fee|单价|费率)/.test(h)),
      baseline: headers.findIndex((h) => /(baseline|est|effort|基准)/.test(h)),
      category: headers.findIndex((h) => /(category|type|domain|分类)/.test(h))
    };

    const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let trMatch;
    while ((trMatch = trRegex.exec(tableHtml)) !== null) {
      const rowHtml = trMatch[1];
      if (/<th\b/i.test(rowHtml)) continue;
      const cells = [];
      const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      let tdMatch;
      while ((tdMatch = tdRegex.exec(rowHtml)) !== null) {
        cells.push(stripHtml(tdMatch[1]));
      }
      if (cells.length < 2) continue;

      const rawFirst = cells[colIdx.code >= 0 ? colIdx.code : 0]?.trim() || '';
      const explicitCodeMatch = rawFirst.match(/^([A-Z]{1,5}-\d{1,3})/i);

      let clauseCode = '';
      let title = '';
      let excerpt = '';
      let quotaCell = '';
      let roleCell = '';
      let rateCell = '';
      let baselineCell = '';
      let categoryCell = '';

      if (explicitCodeMatch) {
        clauseCode = explicitCodeMatch[1].toUpperCase();
        title = cells[colIdx.title >= 0 ? colIdx.title : 1] || clauseCode;
        excerpt = cells[colIdx.excerpt >= 0 ? colIdx.excerpt : 2] || title;
        quotaCell = cells[colIdx.quota >= 0 ? colIdx.quota : 3] || '';
        roleCell = cells[colIdx.role >= 0 ? colIdx.role : 4] || '';
        rateCell = cells[colIdx.rate >= 0 ? colIdx.rate : 5] || '';
        baselineCell = cells[colIdx.baseline >= 0 ? colIdx.baseline : 6] || '';
        categoryCell = cells[colIdx.category >= 0 ? colIdx.category : 7] || '';
      } else {
        // Generic agency SOW table without explicit Clause ID column
        title = cells[colIdx.title >= 0 ? colIdx.title : 0] || '';
        if (!title || title.length < 3) continue;
        excerpt = cells[colIdx.excerpt >= 0 ? colIdx.excerpt : 1] || title;
        quotaCell = colIdx.quota >= 0 ? cells[colIdx.quota] || '' : cells[2] || '';
        roleCell = colIdx.role >= 0 ? cells[colIdx.role] || '' : '';
        rateCell = colIdx.rate >= 0 ? cells[colIdx.rate] || '' : cells.find((c) => /\$|\/hr|USD/i.test(c)) || '';
        baselineCell = colIdx.baseline >= 0 ? cells[colIdx.baseline] || '' : '';
        categoryCell = colIdx.category >= 0 ? cells[colIdx.category] || '' : '';
      }

      const combinedRow = `${title} ${excerpt} ${quotaCell}`;
      const clauseType = inferClauseType(clauseCode, combinedRow);
      if (!clauseCode) {
        clauseCode = nextAutoCode(clauseType);
      }
      if (seenCodes.has(clauseCode)) continue;
      seenCodes.add(clauseCode);

      const unitType = clauseType === 'QUOTA' ? inferUnitType(`${quotaCell} ${excerpt}`) : 'COUNT';
      const parsedQuota = parseQuotaInt(quotaCell || excerpt);
      const quotaLimit = clauseType === 'QUOTA' ? Math.max(1, parsedQuota || 1) : 0;
      const roleName = (roleCell || (clauseType === 'EXCLUSION' ? 'Solutions Architect' : 'Senior Engineer')).trim();
      const rateCents = parseRateCents(rateCell || '$160/hr');
      const baselineHours = parseHours(baselineCell || '16h', 16);
      const category = inferCategory(title, excerpt, categoryCell);

      const knownKws = KNOWN_KEYWORDS_BY_CODE.get(clauseCode);
      const derivedKeywords =
        explicitCodeMatch && knownKws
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
        unitType,
        roleName,
        rateCents,
        baselineHours
      });
    }
  }

  // 2. Fallback: parse unstructured bullet points / paragraphs (English & Chinese)
  if (clauses.length === 0) {
    const plainLines = stripHtml(html)
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length >= 6);

    for (const line of plainLines) {
      const lower = line.toLowerCase();
      let clauseType = null;
      if (
        /\b(exclud\w*|out of scope|not included|prohibited)\b/.test(lower) ||
        /(不包含|除外|范围之外|排除|不涵盖)/.test(line)
      ) {
        clauseType = 'EXCLUSION';
      } else if (
        /\b(up to|maximum|max|limit|quota|retainer)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(line) ||
        /(?:最多|不超过|上限|配额|额度|包含).{0,6}(?:\d+|[一二两三四五六七八九十])/.test(line)
      ) {
        clauseType = 'QUOTA';
      } else if (
        /\b(included|in scope|deliverable)\b/.test(lower) ||
        /(包含|范围内|交付物)/.test(line)
      ) {
        clauseType = 'INCLUSION';
      }
      if (!clauseType) continue;

      const clauseCode = nextAutoCode(clauseType);
      seenCodes.add(clauseCode);

      const unitType = clauseType === 'QUOTA' ? inferUnitType(line) : 'COUNT';
      const numMatch =
        line.match(/(?:up to|max|maximum|limit|quota|retainer)[^\da-z]{0,8}(\d+|one|two|three|four|five|six|seven|eight|nine|ten)/i) ||
        line.match(/(?:最多|不超过|上限|配额|额度|包含).{0,6}(\d+|[一二两三四五六七八九十])/);
      const rateMatch = line.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
      const title = line.slice(0, 80);
      const category = inferCategory(title, line, '');
      const parsedLimit = numMatch ? parseWrittenNumber(numMatch[1], 2) : parseWrittenNumber(line, 2);

      clauses.push({
        clauseCode,
        clauseType,
        title,
        excerpt: line.slice(0, 360),
        category,
        keywords: normalizeTokens(`${title} ${line} ${category}`).join(','),
        quotaLimit: clauseType === 'QUOTA' ? Math.max(1, parsedLimit) : 0,
        unitType,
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
