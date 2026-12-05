export function detectAttachedWorkflowValidator(data, projectKey = '', projectWorkflowNames = []) {
  const workflows = Array.isArray(data?.values)
    ? data.values
    : Array.isArray(data?.workflows)
      ? data.workflows
      : [];

  const matchedWorkflowNames = [];
  const projectKeyUpper = String(projectKey || '').trim().toUpperCase();
  const schemeWorkflowSet = new Set(
    (projectWorkflowNames || [])
      .map((n) => String(n || '').trim().toLowerCase())
      .filter(Boolean)
  );

  for (const item of workflows) {
    // Shape A: Jira Cloud REST v3 workflow rule config -> { workflowId: { name }, validators: [{ key, configuration }] }
    const validators = Array.isArray(item?.validators) ? item.validators : [];
    const hasGateValidator = validators.some(
      (v) =>
        String(v?.key || '').includes('scopeledger-scope-gate') &&
        v?.configuration?.disabled !== true
    );
    if (hasGateValidator) {
      const wfName = String(item?.workflowId?.name || item?.name || 'Workflow');
      matchedWorkflowNames.push(wfName);
      continue;
    }

    // Shape B: Rule-keyed list -> { key: '...scopeledger-scope-gate', workflows: [...] }
    if (
      String(item?.key || '').includes('scopeledger-scope-gate') &&
      Array.isArray(item?.workflows) &&
      item.workflows.length > 0
    ) {
      for (const wf of item.workflows) {
        matchedWorkflowNames.push(String(wf?.workflowId?.name || wf?.name || 'Workflow'));
      }
    }
  }

  let projectScopedMatches = matchedWorkflowNames;
  if (schemeWorkflowSet.size > 0) {
    projectScopedMatches = matchedWorkflowNames.filter(
      (n) =>
        schemeWorkflowSet.has(n.trim().toLowerCase()) ||
        (projectKeyUpper && n.toUpperCase().includes(projectKeyUpper))
    );
  } else if (projectKeyUpper) {
    projectScopedMatches = matchedWorkflowNames.filter((n) =>
      n.toUpperCase().includes(projectKeyUpper)
    );
  }

  return {
    attached: projectScopedMatches.length > 0,
    siteWideAttached: matchedWorkflowNames.length > 0,
    workflowCount: projectScopedMatches.length,
    projectSpecificMatch: projectScopedMatches.length > 0,
    matchedWorkflowNames: projectScopedMatches,
    allSiteMatchedWorkflows: matchedWorkflowNames
  };
}
