import { requestJira, route, safeJson } from '../utils/atlassianApi';
import { detectAttachedWorkflowValidator } from './workflowRuleParser';

const MANUAL_GUIDE_STEPS = [
  'Open Jira Project Settings → Workflows (or Board Settings → Manage Workflow) and click Edit on the active workflow.',
  'Select the transition into "In Progress" (e.g., Start Progress), open Validators → Add validator → choose "ScopeLedger Scope Gate", and click Publish.'
];

export async function checkWorkflowGateStatus(projectKey, { preferUser = true } = {}) {
  let projectStyle = 'unknown';
  try {
    const projRes = await requestJira(route`/rest/api/3/project/${projectKey}`, { method: 'GET' }, { preferUser });
    if (projRes.ok) {
      const proj = await safeJson(projRes);
      projectStyle = proj.style || 'classic';
    }
  } catch (err) {
    console.warn('checkWorkflowGateStatus project fetch failed:', err?.message || err);
  }

  try {
    const ruleRes = await requestJira(
      route`/rest/api/3/workflow/rule/config?types=validator&maxResults=50`,
      { method: 'GET' },
      { preferUser: false }
    );
    if (ruleRes.ok) {
      const data = await safeJson(ruleRes);
      const detected = detectAttachedWorkflowValidator(data, projectKey);
      if (detected.attached) {
        return {
          attached: true,
          projectStyle,
          workflowCount: detected.workflowCount,
          matchedWorkflowNames: detected.matchedWorkflowNames,
          message: `ScopeLedger Scope Gate validator is active on ${detected.workflowCount} workflow(s) (<100ms Jira Expression).`,
          guideSteps: MANUAL_GUIDE_STEPS
        };
      }
    }
  } catch (err) {
    console.warn('checkWorkflowGateStatus rule check failed:', err?.message || err);
  }

  return {
    attached: false,
    projectStyle,
    workflowCount: 0,
    matchedWorkflowNames: [],
    message: 'Attach "ScopeLedger Scope Gate" to your In Progress transition to enforce 100% hard blocking.',
    guideSteps: MANUAL_GUIDE_STEPS
  };
}

export async function attemptAutoAttachValidator(projectKey) {
  const status = await checkWorkflowGateStatus(projectKey);
  if (status.attached) {
    return { ...status, autoAttached: false };
  }
  return {
    ...status,
    autoAttached: false,
    requiresManualStep: true
  };
}
