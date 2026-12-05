export function detectAttachedWorkflowValidator(data, projectKey = '') {
  const workflows = Array.isArray(data?.values)
    ? data.values
    : Array.isArray(data?.workflows)
      ? data.workflows
      : [];

  const matchedWorkflowNames = [];
  const projectKeyUpper = String(projectKey || '').trim().toUpperCase();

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

  const projectMatched = projectKeyUpper
    ? matchedWorkflowNames.filter((n) => n.toUpperCase().includes(projectKeyUpper))
    : [];

  return {
    attached: matchedWorkflowNames.length > 0,
    workflowCount: matchedWorkflowNames.length,
    projectSpecificMatch: projectMatched.length > 0,
    matchedWorkflowNames
  };
}
