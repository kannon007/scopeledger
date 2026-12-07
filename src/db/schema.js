import sql, { migrationRunner } from '@forge/sql';
import { formatNextCoNumber, normalizeTokens } from '../utils/textUtils';

const MIGRATIONS = [
  {
    name: 'v001_create_sow_contracts',
    query: `
      CREATE TABLE IF NOT EXISTS sow_contracts (
        project_key VARCHAR(32) NOT NULL PRIMARY KEY,
        confluence_page_id VARCHAR(64) NOT NULL,
        confluence_space_id VARCHAR(64) DEFAULT '',
        confluence_title VARCHAR(255) NOT NULL,
        confluence_url VARCHAR(512) NOT NULL,
        locked_version INT NOT NULL DEFAULT 1,
        risk_buffer_pct INT NOT NULL DEFAULT 15,
        status VARCHAR(32) NOT NULL DEFAULT 'LOCKED',
        locked_by VARCHAR(128) DEFAULT '',
        locked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `
  },
  {
    name: 'v002_create_sow_clauses',
    query: `
      CREATE TABLE IF NOT EXISTS sow_clauses (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        project_key VARCHAR(32) NOT NULL,
        clause_code VARCHAR(32) NOT NULL,
        clause_type VARCHAR(32) NOT NULL,
        title VARCHAR(255) NOT NULL,
        excerpt TEXT NOT NULL,
        category VARCHAR(64) NOT NULL DEFAULT 'general',
        keywords TEXT NOT NULL,
        quota_limit INT NOT NULL DEFAULT 0,
        unit_type VARCHAR(16) NOT NULL DEFAULT 'COUNT',
        role_name VARCHAR(64) NOT NULL DEFAULT 'Senior Engineer',
        rate_cents INT NOT NULL DEFAULT 16000,
        baseline_hours INT NOT NULL DEFAULT 16,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_project_clause (project_key, clause_code)
      )
    `
  },
  {
    name: 'v003_create_issue_audits',
    query: `
      CREATE TABLE IF NOT EXISTS issue_audits (
        issue_key VARCHAR(32) NOT NULL PRIMARY KEY,
        project_key VARCHAR(32) NOT NULL,
        clause_id VARCHAR(64) DEFAULT NULL,
        clause_code VARCHAR(32) DEFAULT NULL,
        allocated_units INT NOT NULL DEFAULT 0,
        verdict_status VARCHAR(32) NOT NULL DEFAULT 'UNAUDITED',
        reason_code VARCHAR(64) NOT NULL DEFAULT 'UNAUDITED',
        verdict_summary TEXT NOT NULL,
        matched_excerpt TEXT DEFAULT NULL,
        content_hash VARCHAR(64) DEFAULT '',
        audited_summary VARCHAR(512) DEFAULT '',
        audited_description TEXT DEFAULT NULL,
        estimated_hours DECIMAL(8,2) NOT NULL DEFAULT 0,
        estimated_cents INT NOT NULL DEFAULT 0,
        audited_by VARCHAR(128) DEFAULT '',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `
  },
  {
    name: 'v004_create_change_orders',
    query: `
      CREATE TABLE IF NOT EXISTS change_orders (
        co_number VARCHAR(32) NOT NULL PRIMARY KEY,
        project_key VARCHAR(32) NOT NULL,
        issue_key VARCHAR(32) NOT NULL,
        clause_id VARCHAR(64) DEFAULT NULL,
        clause_code VARCHAR(32) DEFAULT NULL,
        order_type VARCHAR(16) NOT NULL DEFAULT 'PAID_CO',
        status VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
        confluence_page_id VARCHAR(64) DEFAULT '',
        confluence_url VARCHAR(512) DEFAULT '',
        work_category VARCHAR(64) NOT NULL DEFAULT 'general',
        role_name VARCHAR(64) NOT NULL DEFAULT 'Senior Engineer',
        rate_cents INT NOT NULL DEFAULT 16000,
        estimated_hours DECIMAL(8,2) NOT NULL DEFAULT 0,
        risk_buffer_pct INT NOT NULL DEFAULT 15,
        total_cents INT NOT NULL DEFAULT 0,
        added_units INT NOT NULL DEFAULT 1,
        p75_basis_json TEXT DEFAULT NULL,
        waiver_reason TEXT DEFAULT NULL,
        actor_account_id VARCHAR(128) DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `
  },
  {
    name: 'v005_add_enforcement_mode',
    query: `
      ALTER TABLE sow_contracts
      ADD COLUMN enforcement_mode VARCHAR(16) NOT NULL DEFAULT 'HARD_GATE'
    `
  }
];

let schemaInitialized = false;

export async function ensureSchema() {
  if (schemaInitialized) {
    return { initialized: true, cached: true };
  }
  if (migrationRunner.getEnqueued().length === 0) {
    for (const m of MIGRATIONS) {
      migrationRunner.enqueue(m.name, m.query);
    }
  }
  await migrationRunner.run();
  schemaInitialized = true;
  return { initialized: true, cached: false };
}

export async function checkSqlHealth() {
  await ensureSchema();
  const res = await sql.prepare('SELECT COUNT(*) AS contract_count FROM sow_contracts').execute();
  const rows = res?.rows || [];
  return {
    ok: true,
    contractCount: Number(rows[0]?.contract_count ?? 0)
  };
}

export async function getContract(projectKey) {
  await ensureSchema();
  const res = await sql
    .prepare('SELECT * FROM sow_contracts WHERE UPPER(project_key) = UPPER(?) LIMIT 1')
    .bindParams(projectKey)
    .execute();
  return res?.rows?.[0] || null;
}

export async function listAllContracts() {
  await ensureSchema();
  const res = await sql
    .prepare('SELECT * FROM sow_contracts ORDER BY updated_at DESC LIMIT 25')
    .execute();
  return res?.rows || [];
}

export async function upsertContract(c) {
  await ensureSchema();
  await sql
    .prepare(`
      INSERT INTO sow_contracts (
        project_key, confluence_page_id, confluence_space_id, confluence_title,
        confluence_url, locked_version, risk_buffer_pct, status, locked_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        confluence_page_id = VALUES(confluence_page_id),
        confluence_space_id = VALUES(confluence_space_id),
        confluence_title = VALUES(confluence_title),
        confluence_url = VALUES(confluence_url),
        locked_version = VALUES(locked_version),
        risk_buffer_pct = VALUES(risk_buffer_pct),
        status = VALUES(status),
        locked_by = VALUES(locked_by)
    `)
    .bindParams(
      c.projectKey,
      c.confluencePageId,
      c.confluenceSpaceId || '',
      c.confluenceTitle,
      c.confluenceUrl || '',
      Number(c.lockedVersion || 1),
      Number(c.riskBufferPct ?? 15),
      c.status || 'LOCKED',
      c.lockedBy || ''
    )
    .execute();
  return getContract(c.projectKey);
}

export async function updateContractEnforcementMode(projectKey, mode = 'HARD_GATE') {
  await ensureSchema();
  const safeMode = String(mode || '').toUpperCase() === 'ADVISORY' ? 'ADVISORY' : 'HARD_GATE';
  await sql
    .prepare('UPDATE sow_contracts SET enforcement_mode = ? WHERE UPPER(project_key) = UPPER(?)')
    .bindParams(safeMode, projectKey)
    .execute();
  return getContract(projectKey);
}

export async function getClausesWithUsage(projectKey) {
  await ensureSchema();
  const [clausesRes, auditsRes] = await Promise.all([
    sql
      .prepare('SELECT * FROM sow_clauses WHERE UPPER(project_key) = UPPER(?) ORDER BY clause_type, clause_code')
      .bindParams(projectKey)
      .execute(),
    sql
      .prepare("SELECT issue_key, clause_id, allocated_units, verdict_status FROM issue_audits WHERE UPPER(project_key) = UPPER(?) AND verdict_status IN ('IN_SCOPE', 'CO_APPROVED', 'WAIVED')")
      .bindParams(projectKey)
      .execute()
  ]);

  const usageByClause = new Map();
  const issuesByClause = new Map();
  for (const a of auditsRes?.rows || []) {
    if (!a.clause_id) continue;
    const units = Number(a.allocated_units || 0);
    usageByClause.set(a.clause_id, (usageByClause.get(a.clause_id) || 0) + units);
    if (units > 0) {
      const list = issuesByClause.get(a.clause_id) || [];
      list.push(a.issue_key);
      issuesByClause.set(a.clause_id, list);
    }
  }

  return (clausesRes?.rows || []).map((row) => ({
    ...row,
    quota_limit: Number(row.quota_limit || 0),
    rate_cents: Number(row.rate_cents || 0),
    baseline_hours: Number(row.baseline_hours || 16),
    used_units: usageByClause.get(row.id) || 0,
    allocated_issues: issuesByClause.get(row.id) || []
  }));
}

export async function upsertClausesMerge(projectKey, clauses) {
  await ensureSchema();
  const existing = await getClausesWithUsage(projectKey);
  const existingByCode = new Map(existing.map((c) => [c.clause_code, c]));

  for (const clause of clauses) {
    const prev = existingByCode.get(clause.clauseCode);
    const id = prev?.id || `${projectKey}_${clause.clauseCode}`;
    const preservedLimit =
      prev && clause.clauseType === 'QUOTA'
        ? Math.max(Number(prev.quota_limit || 0), Number(clause.quotaLimit || 0))
        : Number(clause.quotaLimit || 0);

    await sql
      .prepare(`
        INSERT INTO sow_clauses (
          id, project_key, clause_code, clause_type, title, excerpt,
          category, keywords, quota_limit, unit_type, role_name, rate_cents, baseline_hours
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          clause_type = VALUES(clause_type),
          title = VALUES(title),
          excerpt = VALUES(excerpt),
          category = VALUES(category),
          keywords = VALUES(keywords),
          quota_limit = VALUES(quota_limit),
          unit_type = VALUES(unit_type),
          role_name = VALUES(role_name),
          rate_cents = VALUES(rate_cents),
          baseline_hours = VALUES(baseline_hours)
      `)
      .bindParams(
        id,
        projectKey,
        clause.clauseCode,
        clause.clauseType,
        clause.title,
        clause.excerpt,
        clause.category || 'general',
        clause.keywords || '',
        preservedLimit,
        clause.unitType || 'COUNT',
        clause.roleName || 'Senior Engineer',
        Number(clause.rateCents || 16000),
        Number(clause.baselineHours || 16)
      )
      .execute();
  }

  return getClausesWithUsage(projectKey);
}

export async function updateClauseConfig(
  projectKey,
  clauseId,
  {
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
  } = {}
) {
  await ensureSchema();
  const currentRes = await sql
    .prepare('SELECT * FROM sow_clauses WHERE id = ? AND UPPER(project_key) = UPPER(?) LIMIT 1')
    .bindParams(clauseId, projectKey)
    .execute();
  const prev = currentRes?.rows?.[0];
  if (!prev) {
    throw new Error(`Clause ${clauseId} not found for project ${projectKey}.`);
  }

  const nextTitle = title !== undefined && String(title).trim() ? String(title).trim() : prev.title;
  const nextExcerpt = excerpt !== undefined ? String(excerpt).trim() : prev.excerpt;
  const nextType = ['QUOTA', 'EXCLUSION', 'INCLUSION', 'CO_AMENDMENT'].includes(String(clauseType || '').toUpperCase())
    ? String(clauseType).toUpperCase()
    : prev.clause_type;
  const nextCategory = category !== undefined && String(category).trim() ? String(category).trim().toLowerCase() : prev.category;
  const nextKeywords = keywords !== undefined ? String(keywords).trim() : prev.keywords;
  const nextQuotaLimit = quotaLimit !== undefined ? Math.max(0, Math.round(Number(quotaLimit || 0))) : Number(prev.quota_limit || 0);
  const nextUnitType = String(unitType || prev.unit_type || 'COUNT').toUpperCase() === 'HOURS' ? 'HOURS' : 'COUNT';
  const nextRoleName = roleName !== undefined && String(roleName).trim() ? String(roleName).trim() : prev.role_name;
  const nextRateCents = rateCents !== undefined ? Math.max(100, Math.round(Number(rateCents || 16000))) : Number(prev.rate_cents || 16000);
  const nextBaselineHours = baselineHours !== undefined ? Math.max(1, Math.round(Number(baselineHours || 16))) : Number(prev.baseline_hours || 16);

  await sql
    .prepare(`
      UPDATE sow_clauses
      SET title = ?, excerpt = ?, clause_type = ?, category = ?, keywords = ?,
          quota_limit = ?, unit_type = ?, rate_cents = ?, role_name = ?, baseline_hours = ?
      WHERE id = ? AND UPPER(project_key) = UPPER(?)
    `)
    .bindParams(
      nextTitle,
      nextExcerpt,
      nextType,
      nextCategory,
      nextKeywords,
      nextQuotaLimit,
      nextUnitType,
      nextRateCents,
      nextRoleName,
      nextBaselineHours,
      clauseId,
      projectKey
    )
    .execute();
  return getClausesWithUsage(projectKey);
}

export async function createManualClause(projectKey, clause = {}) {
  await ensureSchema();
  const safeProject = String(projectKey || '').trim().toUpperCase();
  const existing = await getClausesWithUsage(safeProject);
  const clauseType = ['QUOTA', 'EXCLUSION', 'INCLUSION'].includes(String(clause.clauseType || '').toUpperCase())
    ? String(clause.clauseType).toUpperCase()
    : 'QUOTA';

  let clauseCode = String(clause.clauseCode || '').trim().toUpperCase();
  if (!clauseCode) {
    const prefix = clauseType === 'QUOTA' ? 'Q' : clauseType === 'EXCLUSION' ? 'EX' : 'IN';
    let maxIdx = 0;
    const re = new RegExp(`^${prefix}-(\\d+)$`, 'i');
    for (const c of existing) {
      const m = String(c.clause_code || '').match(re);
      if (m) maxIdx = Math.max(maxIdx, Number(m[1]));
    }
    clauseCode = `${prefix}-${String(maxIdx + 1).padStart(2, '0')}`;
  }

  const title = String(clause.title || '').trim();
  if (!title) {
    throw new Error('Clause title is required.');
  }
  const excerpt = String(clause.excerpt || title).trim();
  const category = String(clause.category || 'general').trim().toLowerCase() || 'general';
  const rawKeywords = String(clause.keywords || '').trim();
  const keywords = rawKeywords || normalizeTokens(`${title} ${excerpt} ${category}`).join(',');
  const unitType = String(clause.unitType || 'COUNT').toUpperCase() === 'HOURS' ? 'HOURS' : 'COUNT';
  const quotaLimit = clauseType === 'QUOTA' ? Math.max(1, Math.round(Number(clause.quotaLimit || 1))) : 0;
  const roleName = String(clause.roleName || 'Senior Engineer').trim() || 'Senior Engineer';
  const rateCents = Math.max(100, Math.round(Number(clause.rateCents || 18000)));
  const baselineHours = Math.max(1, Math.round(Number(clause.baselineHours || 16)));
  const id = `${safeProject}_${clauseCode}`;

  await sql
    .prepare(`
      INSERT INTO sow_clauses (
        id, project_key, clause_code, clause_type, title, excerpt,
        category, keywords, quota_limit, unit_type, role_name, rate_cents, baseline_hours
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        clause_type = VALUES(clause_type),
        title = VALUES(title),
        excerpt = VALUES(excerpt),
        category = VALUES(category),
        keywords = VALUES(keywords),
        quota_limit = VALUES(quota_limit),
        unit_type = VALUES(unit_type),
        role_name = VALUES(role_name),
        rate_cents = VALUES(rate_cents),
        baseline_hours = VALUES(baseline_hours)
    `)
    .bindParams(
      id,
      safeProject,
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
    )
    .execute();

  return getClausesWithUsage(safeProject);
}

export async function deleteClause(projectKey, clauseId) {
  await ensureSchema();
  await sql
    .prepare('UPDATE issue_audits SET clause_id = NULL WHERE clause_id = ? AND UPPER(project_key) = UPPER(?)')
    .bindParams(clauseId, projectKey)
    .execute();
  await sql
    .prepare('DELETE FROM sow_clauses WHERE id = ? AND UPPER(project_key) = UPPER(?)')
    .bindParams(clauseId, projectKey)
    .execute();
  return getClausesWithUsage(projectKey);
}

export async function expandClauseQuota(projectKey, clauseId, addedUnits) {
  await ensureSchema();
  await sql
    .prepare(`
      UPDATE sow_clauses
      SET quota_limit = quota_limit + ?
      WHERE id = ? AND UPPER(project_key) = UPPER(?)
    `)
    .bindParams(Number(addedUnits || 1), clauseId, projectKey)
    .execute();
}

export async function addAmendmentClause(projectKey, { coNumber, title, excerpt, category, keywords, roleName, rateCents, baselineHours }) {
  await ensureSchema();
  const clauseCode = `AMEND-${coNumber}`;
  const id = `${projectKey}_${clauseCode}`;
  await sql
    .prepare(`
      INSERT INTO sow_clauses (
        id, project_key, clause_code, clause_type, title, excerpt,
        category, keywords, quota_limit, unit_type, role_name, rate_cents, baseline_hours
      ) VALUES (?, ?, ?, 'CO_AMENDMENT', ?, ?, ?, ?, 1, 'COUNT', ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        title = VALUES(title),
        excerpt = VALUES(excerpt),
        rate_cents = VALUES(rate_cents)
    `)
    .bindParams(
      id,
      projectKey,
      clauseCode,
      title,
      excerpt,
      category || 'general',
      keywords || '',
      roleName || 'Senior Engineer',
      Number(rateCents || 18000),
      Number(baselineHours || 16)
    )
    .execute();
  return id;
}

export async function getIssueAudit(issueKey) {
  await ensureSchema();
  const res = await sql
    .prepare('SELECT * FROM issue_audits WHERE issue_key = ? LIMIT 1')
    .bindParams(issueKey)
    .execute();
  return res?.rows?.[0] || null;
}

export async function getProjectAudits(projectKey) {
  await ensureSchema();
  const res = await sql
    .prepare('SELECT * FROM issue_audits WHERE UPPER(project_key) = UPPER(?) ORDER BY updated_at DESC')
    .bindParams(projectKey)
    .execute();
  return res?.rows || [];
}

export async function upsertIssueAudit(a) {
  await ensureSchema();
  await sql
    .prepare(`
      INSERT INTO issue_audits (
        issue_key, project_key, clause_id, clause_code, allocated_units,
        verdict_status, reason_code, verdict_summary, matched_excerpt,
        content_hash, audited_summary, audited_description,
        estimated_hours, estimated_cents, audited_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        project_key = VALUES(project_key),
        clause_id = VALUES(clause_id),
        clause_code = VALUES(clause_code),
        allocated_units = VALUES(allocated_units),
        verdict_status = VALUES(verdict_status),
        reason_code = VALUES(reason_code),
        verdict_summary = VALUES(verdict_summary),
        matched_excerpt = VALUES(matched_excerpt),
        content_hash = VALUES(content_hash),
        audited_summary = VALUES(audited_summary),
        audited_description = VALUES(audited_description),
        estimated_hours = VALUES(estimated_hours),
        estimated_cents = VALUES(estimated_cents),
        audited_by = VALUES(audited_by)
    `)
    .bindParams(
      a.issueKey,
      a.projectKey,
      a.clauseId || null,
      a.clauseCode || null,
      Number(a.allocatedUnits || 0),
      a.verdictStatus,
      a.reasonCode || a.verdictStatus,
      a.verdictSummary || '',
      a.matchedExcerpt || '',
      a.contentHash || '',
      String(a.auditedSummary || '').slice(0, 500),
      String(a.auditedDescription || '').slice(0, 16000),
      Number(a.estimatedHours || 0),
      Number(a.estimatedCents || 0),
      a.auditedBy || ''
    )
    .execute();
  return getIssueAudit(a.issueKey);
}

export async function getProjectChangeOrders(projectKey) {
  await ensureSchema();
  const res = await sql
    .prepare('SELECT * FROM change_orders WHERE UPPER(project_key) = UPPER(?) ORDER BY created_at DESC')
    .bindParams(projectKey)
    .execute();
  return (res?.rows || []).map((row) => ({
    ...row,
    rate_cents: Number(row.rate_cents || 0),
    estimated_hours: Number(row.estimated_hours || 0),
    risk_buffer_pct: Number(row.risk_buffer_pct || 15),
    total_cents: Number(row.total_cents || 0),
    added_units: Number(row.added_units || 1)
  }));
}

export async function getChangeOrderByNumber(coNumber, projectKey = '') {
  await ensureSchema();
  const res = await sql
    .prepare('SELECT * FROM change_orders WHERE co_number = ? LIMIT 1')
    .bindParams(coNumber)
    .execute();
  const row = res?.rows?.[0];
  if (!row) return null;
  if (projectKey && String(row.project_key || '').toUpperCase() !== String(projectKey).toUpperCase()) {
    return null;
  }
  return {
    ...row,
    rate_cents: Number(row.rate_cents || 0),
    estimated_hours: Number(row.estimated_hours || 0),
    risk_buffer_pct: Number(row.risk_buffer_pct || 15),
    total_cents: Number(row.total_cents || 0),
    added_units: Number(row.added_units || 1)
  };
}

export async function getActiveCoForIssue(issueKey) {
  await ensureSchema();
  const res = await sql
    .prepare('SELECT * FROM change_orders WHERE issue_key = ? ORDER BY created_at DESC LIMIT 1')
    .bindParams(issueKey)
    .execute();
  const row = res?.rows?.[0];
  if (!row) return null;
  return {
    ...row,
    rate_cents: Number(row.rate_cents || 0),
    estimated_hours: Number(row.estimated_hours || 0),
    risk_buffer_pct: Number(row.risk_buffer_pct || 15),
    total_cents: Number(row.total_cents || 0),
    added_units: Number(row.added_units || 1)
  };
}

export async function getNextCoNumber(projectKey, prefix = 'CO') {
  await ensureSchema();
  const rows = await getProjectChangeOrders(projectKey);
  return formatNextCoNumber(
    projectKey,
    prefix,
    rows.map((r) => r.co_number)
  );
}

export async function upsertChangeOrder(co) {
  await ensureSchema();
  await sql
    .prepare(`
      INSERT INTO change_orders (
        co_number, project_key, issue_key, clause_id, clause_code,
        order_type, status, confluence_page_id, confluence_url,
        work_category, role_name, rate_cents, estimated_hours,
        risk_buffer_pct, total_cents, added_units, p75_basis_json,
        waiver_reason, actor_account_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        status = VALUES(status),
        confluence_page_id = VALUES(confluence_page_id),
        confluence_url = VALUES(confluence_url),
        role_name = VALUES(role_name),
        rate_cents = VALUES(rate_cents),
        estimated_hours = VALUES(estimated_hours),
        risk_buffer_pct = VALUES(risk_buffer_pct),
        total_cents = VALUES(total_cents),
        added_units = VALUES(added_units),
        p75_basis_json = VALUES(p75_basis_json),
        waiver_reason = VALUES(waiver_reason),
        actor_account_id = VALUES(actor_account_id)
    `)
    .bindParams(
      co.coNumber,
      co.projectKey,
      co.issueKey,
      co.clauseId || null,
      co.clauseCode || null,
      co.orderType || 'PAID_CO',
      co.status || 'DRAFT',
      co.confluencePageId || '',
      co.confluenceUrl || '',
      co.workCategory || 'general',
      co.roleName || 'Senior Engineer',
      Number(co.rateCents || 16000),
      Number(co.estimatedHours || 0),
      Number(co.riskBufferPct ?? 15),
      Number(co.totalCents || 0),
      Number(co.addedUnits || 1),
      typeof co.p75Basis === 'string' ? co.p75Basis : JSON.stringify(co.p75Basis || {}),
      co.waiverReason || null,
      co.actorAccountId || ''
    )
    .execute();
  return getChangeOrderByNumber(co.coNumber);
}

export async function updateChangeOrderStatus(coNumber, status, actorAccountId = '') {
  await ensureSchema();
  await sql
    .prepare('UPDATE change_orders SET status = ?, actor_account_id = ? WHERE co_number = ?')
    .bindParams(status, actorAccountId, coNumber)
    .execute();
  return getChangeOrderByNumber(coNumber);
}

export async function getDashboardMetrics(projectKey) {
  await ensureSchema();
  const [orders, audits] = await Promise.all([
    getProjectChangeOrders(projectKey),
    getProjectAudits(projectKey)
  ]);

  let recoveredRevenueCents = 0;
  let pendingCoValueCents = 0;
  let waivedValueCents = 0;
  let draftCoCount = 0;
  let approvedCoCount = 0;
  let waivedCount = 0;

  for (const o of orders) {
    if (o.order_type === 'PAID_CO' && o.status === 'APPROVED') {
      recoveredRevenueCents += o.total_cents;
      approvedCoCount += 1;
    } else if (o.order_type === 'PAID_CO' && o.status === 'DRAFT') {
      pendingCoValueCents += o.total_cents;
      draftCoCount += 1;
    } else if (o.order_type === 'WAIVER' && o.status === 'WAIVED') {
      waivedValueCents += o.total_cents;
      waivedCount += 1;
    }
  }

  const BLOCKED_STATUSES = new Set([
    'QUOTA_EXCEEDED',
    'EXCLUSION_HIT',
    'UNMAPPED_DRIFT',
    'INSUFFICIENT_DETAIL',
    'STALE_REAUDIT_REQUIRED'
  ]);
  const blockedCount = audits.filter((a) => BLOCKED_STATUSES.has(a.verdict_status)).length;

  return {
    recoveredRevenueCents,
    pendingCoValueCents,
    waivedValueCents,
    blockedCount,
    draftCoCount,
    approvedCoCount,
    waivedCount,
    totalAuditedCount: audits.length
  };
}
