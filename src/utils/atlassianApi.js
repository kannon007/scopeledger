import api, { route } from '@forge/api';
import { buildAdfAuditComment } from './textUtils';

export * from './textUtils';
export { route };

export async function requestJira(routePath, options = {}, { preferUser = true } = {}) {
  if (preferUser) {
    try {
      const res = await api.asUser().requestJira(routePath, options);
      if (res.status !== 401 && res.status !== 403) {
        return res;
      }
      console.warn(`asUser Jira returned ${res.status}, falling back to asApp`);
    } catch (err) {
      console.warn('asUser Jira unavailable, falling back to asApp:', err?.message || err);
    }
  }
  return api.asApp().requestJira(routePath, options);
}

export async function requestConfluence(routePath, options = {}, { preferUser = true } = {}) {
  if (preferUser) {
    try {
      const res = await api.asUser().requestConfluence(routePath, options);
      if (res.status !== 401 && res.status !== 403) {
        return res;
      }
      console.warn(`asUser Confluence returned ${res.status}, falling back to asApp`);
    } catch (err) {
      console.warn('asUser Confluence unavailable, falling back to asApp:', err?.message || err);
    }
  }
  return api.asApp().requestConfluence(routePath, options);
}

export async function safeJson(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

export function buildConfluenceUrl(baseUrl, webui) {
  if (!webui) return '';
  if (webui.startsWith('http://') || webui.startsWith('https://')) return webui;
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const cleanWebui = String(webui).startsWith('/') ? webui : `/${webui}`;
  if (!cleanBase) return `/wiki${cleanWebui.startsWith('/wiki') ? cleanWebui.slice(5) : cleanWebui}`;
  if (cleanBase.endsWith('/wiki') && cleanWebui.startsWith('/wiki')) {
    return `${cleanBase}${cleanWebui.slice(5)}`;
  }
  if (!cleanBase.endsWith('/wiki') && !cleanWebui.startsWith('/wiki')) {
    return `${cleanBase}/wiki${cleanWebui}`;
  }
  return `${cleanBase}${cleanWebui}`;
}

export async function checkUserProjectAdmin(projectKey) {
  const safeKey = String(projectKey || '').trim().toUpperCase();
  if (!safeKey) {
    return { isAdmin: false, checked: false };
  }
  try {
    // Strictly asUser() — never fall back to asApp() for RBAC checks
    const res = await api
      .asUser()
      .requestJira(
        route`/rest/api/3/mypermissions?projectKey=${safeKey}&permissions=ADMINISTER_PROJECTS`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' }
        }
      );
    if (!res.ok) {
      console.warn(`checkUserProjectAdmin failed (${res.status}) for ${safeKey}`);
      return { isAdmin: false, checked: false };
    }
    const data = await safeJson(res);
    const hasAdmin = Boolean(data?.permissions?.ADMINISTER_PROJECTS?.havePermission);
    return { isAdmin: hasAdmin, checked: true };
  } catch (err) {
    console.warn('checkUserProjectAdmin exception:', err?.message || err);
    return { isAdmin: false, checked: false };
  }
}

export async function assertProjectAdmin(projectKey, actionLabel = 'perform this action') {
  const perm = await checkUserProjectAdmin(projectKey);
  if (!perm.isAdmin) {
    throw new Error(
      `Permission denied: Only a Jira Project Administrator can ${actionLabel}.`
    );
  }
  return perm;
}

export async function postJiraAuditComment(issueKey, heading, lines = [], { preferUser = true } = {}) {
  if (!issueKey) return false;
  try {
    const res = await requestJira(
      route`/rest/api/3/issue/${issueKey}/comment`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          body: buildAdfAuditComment(heading, lines)
        })
      },
      { preferUser }
    );
    if (!res.ok) {
      console.warn(`postJiraAuditComment failed (${res.status}) for ${issueKey}`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('postJiraAuditComment exception:', err?.message || err);
    return false;
  }
}
