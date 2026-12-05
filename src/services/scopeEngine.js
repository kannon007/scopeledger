import { countValidWords, normalizeTokens } from '../utils/textUtils.js';

function scoreClauseMatch(clause, fullTextLower, issueTokenSet) {
  const kwList = String(clause.keywords || '')
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);

  let score = 0;
  const matchedKeywords = [];

  for (const kw of kwList) {
    if (kw.includes('-') || kw.includes(' ')) {
      const phrase = kw.replace(/-/g, ' ');
      if (fullTextLower.includes(kw) || fullTextLower.includes(phrase)) {
        score += 3;
        matchedKeywords.push(kw);
      }
    } else if (issueTokenSet.has(kw)) {
      score += 2;
      matchedKeywords.push(kw);
    } else if (kw.length >= 4 && fullTextLower.includes(kw)) {
      score += 1;
      matchedKeywords.push(kw);
    }
  }

  const cat = String(clause.category || '').toLowerCase();
  if (cat && cat !== 'general' && fullTextLower.includes(cat)) {
    score += 2;
  }

  return { score, matchedKeywords };
}

export function evaluateScope({
  summary = '',
  descriptionText = '',
  labels = [],
  components = [],
  clausesWithUsage = [],
  requestedUnits = 1,
  existingAudit = null,
  skipMinWordCheck = false
}) {
  const safeUnits = Math.max(1, Number(requestedUnits || 1));

  // 1. FR-03 Gate 1: Description word count check (< 15 words -> INSUFFICIENT_DETAIL)
  if (!skipMinWordCheck) {
    const wordCount = countValidWords(descriptionText);
    if (wordCount < 15) {
      return {
        verdictStatus: 'INSUFFICIENT_DETAIL',
        reasonCode: 'INSUFFICIENT_DETAIL',
        allowed: false,
        allocatedUnits: 0,
        matchedClause: null,
        verdictSummary: `Description has only ${wordCount} valid words (minimum 15 required to verify SOW scope boundaries).`,
        matchedExcerpt: '',
        workCategory: 'general'
      };
    }
  }

  const combinedText = [
    summary,
    descriptionText,
    ...(labels || []),
    ...(components || [])
  ]
    .filter(Boolean)
    .join(' ');
  const fullTextLower = combinedText.toLowerCase();
  const issueTokenSet = new Set(normalizeTokens(combinedText));

  // Score all clauses
  const scored = (clausesWithUsage || []).map((clause) => ({
    clause,
    ...scoreClauseMatch(clause, fullTextLower, issueTokenSet)
  }));

  // 2. Check CO_AMENDMENT first (if previously amended & approved, allow!)
  const bestAmendment = scored
    .filter((s) => s.clause.clause_type === 'CO_AMENDMENT' && s.score >= 3)
    .sort((a, b) => b.score - a.score)[0];

  if (bestAmendment) {
    const c = bestAmendment.clause;
    return {
      verdictStatus: 'IN_SCOPE',
      reasonCode: 'AMENDMENT_COVERED',
      allowed: true,
      allocatedUnits: 0,
      matchedClause: c,
      verdictSummary: `Covered by approved Change Order amendment ${c.clause_code} (${c.title}).`,
      matchedExcerpt: c.excerpt,
      workCategory: c.category || 'general'
    };
  }

  // 3. FR-03 Gate 2: Explicit Exclusions (Red Lines)
  const bestExclusion = scored
    .filter((s) => s.clause.clause_type === 'EXCLUSION' && s.score >= 2)
    .sort((a, b) => b.score - a.score)[0];

  if (bestExclusion) {
    const c = bestExclusion.clause;
    return {
      verdictStatus: 'EXCLUSION_HIT',
      reasonCode: 'EXCLUSION_HIT',
      allowed: false,
      allocatedUnits: 0,
      matchedClause: c,
      verdictSummary: `Matches explicit SOW exclusion ${c.clause_code} (${c.title}). Change Order required before work begins.`,
      matchedExcerpt: c.excerpt,
      workCategory: c.category || 'general'
    };
  }

  // 4. FR-03 Gate 3: Quantity Quotas (idempotent per-issue allocation)
  const bestQuota = scored
    .filter((s) => s.clause.clause_type === 'QUOTA' && s.score >= 2)
    .sort((a, b) => b.score - a.score)[0];

  if (bestQuota) {
    const c = bestQuota.clause;
    const totalUsed = Number(c.used_units || 0);
    const selfHeld =
      existingAudit &&
      existingAudit.clause_id === c.id &&
      ['IN_SCOPE', 'CO_APPROVED', 'WAIVED'].includes(existingAudit.verdict_status)
        ? Number(existingAudit.allocated_units || 0)
        : 0;
    const usedExcludingSelf = Math.max(0, totalUsed - selfHeld);
    const limit = Number(c.quota_limit || 0);

    if (usedExcludingSelf + safeUnits > limit) {
      return {
        verdictStatus: 'QUOTA_EXCEEDED',
        reasonCode: 'QUOTA_EXCEEDED',
        allowed: false,
        allocatedUnits: 0,
        matchedClause: c,
        quotaUsed: usedExcludingSelf,
        quotaLimit: limit,
        verdictSummary: `Quota ${c.clause_code} (${c.title}) is full: ${usedExcludingSelf}/${limit} used, requesting +${safeUnits}. Generate a Change Order to expand quota.`,
        matchedExcerpt: c.excerpt,
        workCategory: c.category || 'general'
      };
    }

    return {
      verdictStatus: 'IN_SCOPE',
      reasonCode: 'WITHIN_QUOTA',
      allowed: true,
      allocatedUnits: safeUnits,
      matchedClause: c,
      quotaUsed: usedExcludingSelf + safeUnits,
      quotaLimit: limit,
      verdictSummary: `Within locked SOW quota ${c.clause_code} (${c.title}): ${usedExcludingSelf + safeUnits}/${limit} allocated.`,
      matchedExcerpt: c.excerpt,
      workCategory: c.category || 'general'
    };
  }

  // 5. FR-03 Gate 4: Included Core Scope
  const bestInclusion = scored
    .filter((s) => s.clause.clause_type === 'INCLUSION' && s.score >= 2)
    .sort((a, b) => b.score - a.score)[0];

  if (bestInclusion) {
    const c = bestInclusion.clause;
    return {
      verdictStatus: 'IN_SCOPE',
      reasonCode: 'INCLUSION_MATCH',
      allowed: true,
      allocatedUnits: 0,
      matchedClause: c,
      verdictSummary: `Covered under included SOW clause ${c.clause_code} (${c.title}).`,
      matchedExcerpt: c.excerpt,
      workCategory: c.category || 'general'
    };
  }

  // 6. Unmapped Scope Drift
  return {
    verdictStatus: 'UNMAPPED_DRIFT',
    reasonCode: 'UNMAPPED_DRIFT',
    allowed: false,
    allocatedUnits: 0,
    matchedClause: null,
    verdictSummary: 'No matching clause found in the locked SOW baseline (Unmapped Scope Drift). Verify scope or issue a Change Order.',
    matchedExcerpt: 'Deliverables not explicitly listed in Sections 1 or 3 of the locked Statement of Work require a Change Order.',
    workCategory: 'general'
  };
}
