import { requestJira, route, safeJson } from '../utils/atlassianApi';
import { detectAttachedWorkflowValidator } from './workflowRuleParser';

const MANUAL_GUIDE_STEPS = [
  'Open Jira Project Settings → Workflows (or Board Settings → Manage Workflow) and click Edit on the active workflow.',
  'Select the transition into "In Progress" (e.g., Start Progress), open Validators → Add validator → choose "ScopeLedger Scope Gate", and click Publish.'
];

export async function checkWorkflowGateStatus(projectKey, { preferUser = true } = {}) {
  let projectStyle = 'unknown';
  let projectId = '';
  try {
    const projRes = await requestJira(route`/rest/api/3/project/${projectKey}`, { method: 'GET' }, { preferUser });
    if (projRes.ok) {
      const proj = await safeJson(projRes);
      projectStyle = proj.style || 'classic';
      projectId = String(proj.id || '');
    }
  } catch (err) {
    console.warn('checkWorkflowGateStatus project fetch failed:', err?.message || err);
  }

  const projectWorkflowNames = [];
  if (projectId) {
    try {
      const schemeRes = await requestJira(
        route`/rest/api/3/workflowscheme/project?projectId=${projectId}`,
        { method: 'GET' },
        { preferUser: false }
      );
      if (schemeRes.ok) {
        const schemeData = await safeJson(schemeRes);
        for (const entry of schemeData?.values || []) {
          const scheme = entry?.workflowScheme || entry;
          if (scheme?.defaultWorkflow) {
            projectWorkflowNames.push(String(scheme.defaultWorkflow));
          }
          if (scheme?.issueTypeMappings && typeof scheme.issueTypeMappings === 'object') {
            for (const wfName of Object.values(scheme.issueTypeMappings)) {
              if (wfName) projectWorkflowNames.push(String(wfName));
            }
          }
        }
      }
    } catch (err) {
      console.warn('checkWorkflowGateStatus workflowscheme fetch failed:', err?.message || err);
    }
  }

  try {
    const ruleRes = await requestJira(
      route`/rest/api/3/workflow/rule/config?types=validator&maxResults=50`,
      { method: 'GET' },
      { preferUser: false }
    );
    if (ruleRes.ok) {
      const data = await safeJson(ruleRes);
      const detected = detectAttachedWorkflowValidator(data, projectKey, projectWorkflowNames);
      if (detected.attached) {
        return {
          attached: true,
          siteWideAttached: true,
          projectStyle,
          workflowCount: detected.workflowCount,
          matchedWorkflowNames: detected.matchedWorkflowNames,
          message: `ScopeLedger Scope Gate validator is active on ${detected.workflowCount} workflow(s) for ${projectKey} (<100ms Jira Expression).`,
          guideSteps: MANUAL_GUIDE_STEPS
        };
      }
      if (detected.siteWideAttached) {
        return {
          attached: false,
          siteWideAttached: true,
          projectStyle,
          workflowCount: 0,
          matchedWorkflowNames: [],
          message: `ScopeLedger Scope Gate is attached to another project's workflow on this site, but not yet bound to project ${projectKey}.`,
          guideSteps: MANUAL_GUIDE_STEPS
        };
      }
    }
  } catch (err) {
    console.warn('checkWorkflowGateStatus rule check failed:', err?.message || err);
  }

  return {
    attached: false,
    siteWideAttached: false,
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
