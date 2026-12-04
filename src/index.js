// Forge entry points: Rovo actions, event triggers, Bitbucket web trigger and the project page resolver.
import ResolverModule from '@forge/resolver';
// @forge/resolver is CommonJS: under ESM bundling the default import can arrive as the namespace object.
const Resolver = ResolverModule.default || ResolverModule;
import { extractDecisions, findRelevant, findContradictions, activeDecisions } from './core/decisions.js';
import { buildMatrix } from './core/trace.js';
import { auditReport } from './core/report.js';
import { adfToText, issueKeys } from './core/text.js';
import { getLedger, addDecisions, getCommits, addCommits } from './store.js';
import { getIssue, getProjectIssues, getConfluencePageText } from './jira.js';

const pub = (d) => ({ id: d.id, date: d.date, statement: d.statement, rationale: d.rationale, author: d.author, source: `${d.sourceType}: ${d.source}`, links: d.links });

async function projectState(projectKey) {
  const [issues, commits, ledger] = await Promise.all([getProjectIssues(projectKey), getCommits(projectKey), getLedger()]);
  const { rows, gaps } = buildMatrix(issues, commits, ledger);
  const contradictions = issues.flatMap((i) => findContradictions(ledger, i).map((f) => ({ issue: i.key, ...f })));
  return { issues, commits, ledger, rows, gaps, contradictions };
}

// ---------- Rovo actions ----------
export async function findDecisions(payload) {
  const ledger = await getLedger();
  const hits = findRelevant(ledger, payload.question || '', { issueKey: payload.issueKey || payload.context?.jira?.issueKey });
  return { decisions: hits.map(pub), note: hits.length ? undefined : 'No recorded decision covers this question.' };
}

export async function checkContradictions(payload) {
  const key = payload.issueKey || payload.context?.jira?.issueKey;
  if (!key) return { error: 'Issue key is required.' };
  const issue = await getIssue(key);
  const flags = findContradictions(await getLedger(), issue);
  return { issue: key, contradictions: flags.map((f) => ({ decision: pub(f.decision), reason: f.reason })) };
}

export async function traceGaps(payload) {
  const { gaps, rows } = await projectState(payload.projectKey);
  return { requirements: rows.length, gaps };
}

export async function auditPack(payload) {
  const s = await projectState(payload.projectKey);
  return { markdown: auditReport({ project: payload.projectKey, generatedAt: new Date().toISOString(), ...s }) };
}

export async function recordDecision(payload) {
  const statement = (payload.statement || '').trim();
  if (!statement) return { error: 'Decision text is required.' };
  const qualifier = payload.supersedes ? ` (supersedes ${payload.supersedes})` : '';
  const ledger = await addDecisions(extractDecisions(`Decision${qualifier}: ${statement}`, {
    source: payload.issueKey ? `${payload.issueKey} via agent` : 'agent', sourceType: 'rovo', issueKey: payload.issueKey,
    author: payload.context?.accountId || null, date: new Date().toISOString(),
  }));
  return { recorded: pub(ledger[ledger.length - 1]), inForce: activeDecisions(ledger).length };
}

// ---------- Events ----------
export async function onJiraComment(event) {
  if (event.selfGenerated) return;
  const text = adfToText(event.comment?.body);
  await addDecisions(extractDecisions(text, {
    source: `${event.issue.key} comment ${event.comment.id}`, sourceType: 'jira-comment', issueKey: event.issue.key,
    author: event.comment.author?.accountId, date: event.comment.created,
  }));
}

export async function onConfluencePage(event) {
  const id = event.content?.id || event.page?.id;
  if (!id) return;
  const page = await getConfluencePageText(id);
  await addDecisions(extractDecisions(page.text, { source: page.title, sourceType: 'confluence', author: page.authorId, date: page.updated }));
}

// Bitbucket repository push webhook → Forge web trigger URL (see README). Body: Bitbucket "repo:push" payload.
export async function onBitbucketPush(request) {
  let body;
  try { body = JSON.parse(request.body || '{}'); } catch { return { statusCode: 400, body: 'bad json' }; }
  const commits = (body.push?.changes || []).flatMap((c) => c.commits || [])
    .map((c) => ({ hash: c.hash, message: c.message || '', keys: issueKeys(c.message || '') }));
  const byProject = new Map();
  for (const c of commits) {
    const projects = new Set(c.keys.map((k) => k.split('-')[0]));
    if (!projects.size) projects.add(request.queryParameters?.project?.[0] || 'UNKNOWN');
    for (const p of projects) byProject.set(p, [...(byProject.get(p) || []), c]);
  }
  for (const [p, cs] of byProject) await addCommits(p, cs);
  for (const c of commits) {
    await addDecisions(extractDecisions(c.message, { source: `commit ${c.hash.slice(0, 7)}`, sourceType: 'bitbucket', issueKey: c.keys[0], date: new Date().toISOString() }));
  }
  return { statusCode: 200, headers: { 'Content-Type': ['application/json'] }, body: JSON.stringify({ stored: commits.length }) };
}

// ---------- Project page ----------
const resolverDef = new Resolver();
resolverDef.define('getState', async ({ context }) => {
  const projectKey = context.extension.project.key;
  const s = await projectState(projectKey);
  return {
    projectKey,
    rows: s.rows,
    gaps: s.gaps,
    decisions: s.ledger.map(pub),
    active: activeDecisions(s.ledger).map((d) => d.id),
    contradictions: s.contradictions.map((c) => ({ issue: c.issue, decision: c.decision.id, statement: c.decision.statement, reason: c.reason })),
  };
});
resolverDef.define('getAuditPack', async ({ context }) => {
  const projectKey = context.extension.project.key;
  const s = await projectState(projectKey);
  return auditReport({ project: projectKey, generatedAt: new Date().toISOString(), ...s });
});
export const resolver = resolverDef.getDefinitions();
