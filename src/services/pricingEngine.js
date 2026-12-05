export function computeP75(hoursList) {
  const valid = (hoursList || [])
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) return 0;
  if (valid.length === 1) return Math.round(valid[0] * 10) / 10;

  const pos = 0.75 * (valid.length - 1);
  const lower = Math.floor(pos);
  const upper = Math.ceil(pos);
  if (lower === upper) return Math.round(valid[lower] * 10) / 10;

  const weight = pos - lower;
  const val = valid[lower] + weight * (valid[upper] - valid[lower]);
  return Math.round(val * 10) / 10;
}

export function calculateQuoteCents({ hours, rateCents, riskBufferPct = 15 }) {
  const safeHours = Math.max(0.5, Number(hours || 0));
  const safeRateCents = Math.max(100, Math.round(Number(rateCents || 16000)));
  const safeBuffer = Math.max(0, Math.min(100, Math.round(Number(riskBufferPct ?? 15))));

  const baseCents = Math.round(safeHours * safeRateCents);
  const bufferCents = Math.round((baseCents * safeBuffer) / 100);
  const totalCents = baseCents + bufferCents;
  const minCents = Math.round(totalCents * 0.85);
  const maxCents = Math.round(totalCents * 1.15);

  return {
    hours: Math.round(safeHours * 10) / 10,
    rateCents: safeRateCents,
    riskBufferPct: safeBuffer,
    baseCents,
    bufferCents,
    totalCents,
    minCents,
    maxCents
  };
}

export function selectHistoricalBasis(closedIssues, { workCategory = 'general', defaultBaselineHours = 16 } = {}) {
  const catLower = String(workCategory || 'general').toLowerCase();
  const withHours = (closedIssues || []).filter((i) => Number(i.hours || 0) > 0);

  const categoryMatches = withHours.filter((issue) => {
    const haystack = [
      issue.summary || '',
      ...(issue.labels || []),
      ...(issue.components || [])
    ]
      .join(' ')
      .toLowerCase();
    return catLower !== 'general' && haystack.includes(catLower);
  });

  if (categoryMatches.length >= 2) {
    const p75 = computeP75(categoryMatches.map((i) => i.hours));
    return {
      basisType: 'CATEGORY_HISTORY_P75',
      estimatedHours: p75,
      referenceIssues: categoryMatches.slice(0, 6).map((i) => ({
        key: i.key,
        summary: i.summary,
        hours: i.hours
      })),
      basisSummary: `P75 of ${categoryMatches.length} closed "${workCategory}" issues (${p75}h)`
    };
  }

  if (withHours.length >= 2) {
    const p75 = computeP75(withHours.map((i) => i.hours));
    return {
      basisType: 'PROJECT_HISTORY_P75',
      estimatedHours: p75,
      referenceIssues: withHours.slice(0, 6).map((i) => ({
        key: i.key,
        summary: i.summary,
        hours: i.hours
      })),
      basisSummary: `P75 of ${withHours.length} closed project issues (${p75}h — fallback from category)`
    };
  }

  const baseline = Math.max(2, Number(defaultBaselineHours || 16));
  return {
    basisType: 'ROLE_BASELINE_FALLBACK',
    estimatedHours: baseline,
    referenceIssues: withHours.map((i) => ({
      key: i.key,
      summary: i.summary,
      hours: i.hours
    })),
    basisSummary: `Role rate-card baseline (${baseline}h — fewer than 2 closed worklogged issues)`
  };
}
