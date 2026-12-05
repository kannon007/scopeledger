import { getContract, getClausesWithUsage, listAllContracts } from '../db/schema';
import { evaluateScope } from '../services/scopeEngine';
import { estimateChangeOrder } from '../services/changeOrderService';
import { formatUsd } from '../utils/atlassianApi';

async function resolveProjectContract(projectKey) {
  if (projectKey) {
    const exact = await getContract(projectKey);
    if (exact) return exact;
  }
  const all = await listAllContracts();
  if (all.length === 1) return all[0];
  return null;
}

export async function checkSowBoundaryAction(payload) {
  const rawKey = String(payload?.projectKey || '').trim().toUpperCase();
  const requestDescription = String(payload?.requestDescription || '').trim();

  const contract = await resolveProjectContract(rawKey);
  if (!contract) {
    const all = await listAllContracts();
    return {
      found: false,
      projectKey: rawKey || 'UNSPECIFIED',
      availableProjects: all.map((c) => c.project_key),
      message:
        all.length > 0
          ? `No locked SOW found for "${rawKey}". Locked projects in ScopeLedger: ${all.map((c) => c.project_key).join(', ')}.`
          : 'No locked SOW contract exists in ScopeLedger yet. Open the ScopeLedger project page in Jira and click "Seed Agency Demo" or "Extract & Lock SOW".'
    };
  }

  const clauses = await getClausesWithUsage(contract.project_key);
  const evaluation = evaluateScope({
    summary: requestDescription.slice(0, 120),
    descriptionText: requestDescription,
    clausesWithUsage: clauses,
    requestedUnits: 1,
    skipMinWordCheck: true
  });

  const quotaSummary = clauses
    .filter((c) => c.clause_type === 'QUOTA')
    .map((c) => ({
      clauseCode: c.clause_code,
      title: c.title,
      used: c.used_units,
      limit: c.quota_limit,
      remaining: Math.max(0, c.quota_limit - c.used_units),
      hourlyRateUsd: formatUsd(c.rate_cents)
    }));

  return {
    found: true,
    projectKey: contract.project_key,
    sowTitle: contract.confluence_title,
    sowVersion: contract.locked_version,
    sowUrl: contract.confluence_url,
    verdict: evaluation.verdictStatus,
    allowedInScope: evaluation.allowed,
    matchedClauseCode: evaluation.matchedClause?.clause_code || null,
    matchedClauseTitle: evaluation.matchedClause?.title || null,
    clauseExcerpt: evaluation.matchedExcerpt,
    workCategory: evaluation.workCategory,
    explanation: evaluation.verdictSummary,
    quotaLedger: quotaSummary
  };
}

export async function estimateChangeOrderAction(payload) {
  const rawKey = String(payload?.projectKey || '').trim().toUpperCase();
  const workCategory = String(payload?.workCategory || 'general').trim();
  const roleName = String(payload?.roleName || '').trim();

  const contract = await resolveProjectContract(rawKey);
  if (!contract) {
    return {
      found: false,
      projectKey: rawKey || 'UNSPECIFIED',
      message: 'No locked SOW contract found. Lock a SOW in ScopeLedger before estimating a Change Order.'
    };
  }

  const est = await estimateChangeOrder(contract.project_key, {
    workCategory,
    roleName,
    preferUser: false
  });

  return {
    found: true,
    projectKey: contract.project_key,
    sowTitle: contract.confluence_title,
    workCategory: est.workCategory,
    roleName: est.roleName,
    hourlyRateUsd: formatUsd(est.rateCents),
    p75Hours: est.estimatedHours,
    riskBufferPct: est.riskBufferPct,
    estimatedTotalUsd: formatUsd(est.totalCents),
    priceRangeUsd: `${formatUsd(est.minCents)} – ${formatUsd(est.maxCents)}`,
    basisType: est.basisType,
    basisSummary: est.basisSummary,
    referenceIssues: est.referenceIssues
  };
}
