import api, { route } from '@forge/api';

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
