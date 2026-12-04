// Seeds the fictional GlucoTrack project into a Jira Cloud developer site, so the Forge app has data to show.
// Credentials are read from the environment only and never written anywhere:
//   JIRA_SITE=https://your-site.atlassian.net JIRA_EMAIL=you@example.com JIRA_TOKEN=... node demo/seed.mjs
// Prerequisites: an empty Jira project with key GT (team-managed, "Scrum" or "Kanban"), issue types
// Requirement, Risk, Task, Test, and link types "Implements", "Tests", "Mitigates" (Jira settings → Issue linking).
import { readFileSync } from 'node:fs';

const { JIRA_SITE, JIRA_EMAIL, JIRA_TOKEN } = process.env;
if (!JIRA_SITE || !JIRA_EMAIL || !JIRA_TOKEN) {
  console.error('Set JIRA_SITE, JIRA_EMAIL and JIRA_TOKEN in the environment.');
  process.exit(1);
}
const auth = 'Basic ' + Buffer.from(`${JIRA_EMAIL}:${JIRA_TOKEN}`).toString('base64');
const api = async (path, method = 'GET', body) => {
  const res = await fetch(`${JIRA_SITE.replace(/\/$/, '')}${path}`, {
    method, headers: { Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
};
const adf = (text) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

const demo = JSON.parse(readFileSync(new URL('./glucotrack.json', import.meta.url)));
const projectKey = process.env.JIRA_PROJECT || demo.project.key;

// Demo keys (GT-1 …) map to whatever keys Jira assigns.
const keyMap = new Map();
const mapText = (t) => t.replace(/\bGT-\d+\b/g, (k) => keyMap.get(k) || k);

for (const i of demo.issues) {
  const created = await api('/rest/api/3/issue', 'POST', {
    fields: { project: { key: projectKey }, issuetype: { name: i.type }, summary: i.summary },
  });
  keyMap.set(i.key, created.key);
  console.log(`${i.key} → ${created.key}`);
}

const linkName = { implements: 'Implements', tests: 'Tests', mitigates: 'Mitigates' };
for (const i of demo.issues) {
  for (const l of i.links) {
    await api('/rest/api/3/issueLink', 'POST', {
      type: { name: linkName[l.type.toLowerCase()] || l.type },
      inwardIssue: { key: keyMap.get(i.key) }, outwardIssue: { key: keyMap.get(l.key) },
    });
  }
}

// Decisions recorded in Jira comments (the app's trigger picks these up once installed).
for (const s of demo.decisionSources.filter((x) => x.sourceType === 'jira-comment')) {
  const target = keyMap.get(s.source.match(/GT-\d+/)?.[0]) || keyMap.get('GT-2');
  await api(`/rest/api/3/issue/${target}/comment`, 'POST', { body: adf(mapText(s.text)) });
}

console.log('\nDone. Next:');
console.log('1. Create the Confluence pages from demo/glucotrack.json "decisionSources" (sourceType confluence).');
console.log('2. Send the commits through the Bitbucket web trigger (see README), with keys rewritten:');
for (const c of demo.commits) console.log(`   ${c.hash.slice(0, 7)} ${mapText(c.message)}`);
