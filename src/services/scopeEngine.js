import { countValidWords, normalizeTokens } from '../utils/textUtils.js';

function isNegatedOccurrence(fullTextLower, index) {
  if (index <= 0) return false;
  const rawWindow = fullTextLower.slice(Math.max(0, index - 55), index);
  // Trim at nearest sentence/clause boundary
  const boundaryIdx = Math.max(
    rawWindow.lastIndexOf('.'),
    rawWindow.lastIndexOf(';'),
    rawWindow.lastIndexOf('!'),
    rawWindow.lastIndexOf('?'),
    rawWindow.lastIndexOf('\n'),
    rawWindow.lastIndexOf('。'),
    rawWindow.lastIndexOf('；'),
    rawWindow.lastIndexOf(', but ')
  );
  const clausePrefix = boundaryIdx >= 0 ? rawWindow.slice(boundaryIdx + 1) : rawWindow;

  if (
    /\b(?:do\s+not|don't|does\s+not|doesn't|did\s+not|didn't|no|not|without|never|avoid|excluding|exclude|excluded|outside\s+of)\b/.test(
      clausePrefix
    )
  ) {
    return true;
  }

  if (/(?:不需要|不包含|不做|无需|不要|排除|禁止|严禁)/.test(clausePrefix)) {
    return true;
  }

  return false;
}

function hasPositiveMention(fullTextLower, needle) {
  if (!needle) return false;
  let pos = fullTextLower.indexOf(needle);
  while (pos !== -1) {
    if (!isNegatedOccurrence(fullTextLower, pos)) {
      return true;
    }
    pos = fullTextLower.indexOf(needle, pos + needle.length);
  }
  return false;
}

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
      if (hasPositiveMention(fullTextLower, kw) || hasPositiveMention(fullTextLower, phrase)) {
        score += 3;
        matchedKeywords.push(kw);
      }
    } else if (issueTokenSet.has(kw) && hasPositiveMention(fullTextLower, kw)) {
      score += 2;
      matchedKeywords.push(kw);
    } else if (kw.length >= 4 && hasPositiveMention(fullTextLower, kw)) {
      score += 1;
      matchedKeywords.push(kw);
    }
  }

  const cat = String(clause.category || '').toLowerCase();
  if (cat && cat !== 'general' && hasPositiveMention(fullTextLower, cat)) {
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
  requestedHours = 0,
  existingAudit = null,
  skipMinWordCheck = false
}) {
  const safeUnits = Math.max(1, Number(requestedUnits || 1));
  const safeHours = Math.max(0, Math.round(Number(requestedHours || 0)));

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
    const isHours = String(c.unit_type || 'COUNT').toUpperCase() === 'HOURS';
    const unitsNeeded = isHours ? Math.max(1, safeHours || safeUnits) : safeUnits;
    const unitSuffix = isHours ? 'h' : '';
    const totalUsed = Number(c.used_units || 0);
    const selfHeld =
      existingAudit &&
      existingAudit.clause_id === c.id &&
      ['IN_SCOPE', 'CO_APPROVED', 'WAIVED'].includes(existingAudit.verdict_status)
        ? Number(existingAudit.allocated_units || 0)
        : 0;
    const usedExcludingSelf = Math.max(0, totalUsed - selfHeld);
    const limit = Number(c.quota_limit || 0);

    if (usedExcludingSelf + unitsNeeded > limit) {
      return {
        verdictStatus: 'QUOTA_EXCEEDED',
        reasonCode: 'QUOTA_EXCEEDED',
        allowed: false,
        allocatedUnits: 0,
        matchedClause: c,
        quotaUsed: usedExcludingSelf,
        quotaLimit: limit,
        verdictSummary: `Quota ${c.clause_code} (${c.title}) is full: ${usedExcludingSelf}${unitSuffix}/${limit}${unitSuffix} used, requesting +${unitsNeeded}${unitSuffix}. Generate a Change Order to expand quota.`,
        matchedExcerpt: c.excerpt,
        workCategory: c.category || 'general'
      };
    }

    return {
      verdictStatus: 'IN_SCOPE',
      reasonCode: 'WITHIN_QUOTA',
      allowed: true,
      allocatedUnits: unitsNeeded,
      matchedClause: c,
      quotaUsed: usedExcludingSelf + unitsNeeded,
      quotaLimit: limit,
      verdictSummary: `Within locked SOW quota ${c.clause_code} (${c.title}): ${usedExcludingSelf + unitsNeeded}${unitSuffix}/${limit}${unitSuffix} allocated.`,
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
