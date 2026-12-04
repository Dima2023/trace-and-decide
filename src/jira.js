// Thin Jira / Confluence REST helpers.
import { asApp, route } from '@forge/api';
import { adfToText } from './core/text.js';

export async function getIssue(key) {
  const res = await asApp().requestJira(route`/rest/api/3/issue/${key}?fields=summary,description,issuetype,issuelinks,status`);
  if (!res.ok) throw new Error(`Jira ${res.status} for ${key}`);
  return toIssue(await res.json());
}

/** All issues of a project with their links (paged). */
export async function getProjectIssues(projectKey, max = 500) {
  const out = [];
  let nextPageToken;
  do {
    const body = { jql: `project = "${projectKey}" ORDER BY key ASC`, fields: ['summary', 'description', 'issuetype', 'issuelinks', 'status'], maxResults: 100, nextPageToken };
    const res = await asApp().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Jira search ${res.status}`);
    const data = await res.json();
    out.push(...data.issues.map(toIssue));
    nextPageToken = data.nextPageToken;
  } while (nextPageToken && out.length < max);
  return out;
}

function toIssue(j) {
  const f = j.fields || {};
  const links = (f.issuelinks || []).map((l) => (l.outwardIssue
    ? { type: l.type.outward, key: l.outwardIssue.key }
    : { type: l.type.inward, key: l.inwardIssue.key }));
  return {
    key: j.key,
    type: f.issuetype?.untranslatedName || f.issuetype?.name || 'Task',
    summary: f.summary || '',
    description: adfToText(f.description),
    status: f.status?.name,
    links,
  };
}

export async function getConfluencePageText(pageId) {
  const res = await asApp().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`);
  if (!res.ok) throw new Error(`Confluence ${res.status} for page ${pageId}`);
  const page = await res.json();
  const html = page.body?.storage?.value || '';
  const text = html.replace(/<\/(p|li|h\d|tr|div)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  return { title: page.title, text, updated: page.version?.createdAt || new Date().toISOString(), authorId: page.version?.authorId };
}
