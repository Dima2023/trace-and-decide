// Persistence in Forge KVS. The ledger is append-only; commits are kept per project.
import { kvs } from '@forge/kvs';
import { appendToLedger } from './core/decisions.js';

const LEDGER = 'ledger:v1';
const commitsKey = (project) => `commits:v1:${project}`;

export async function getLedger() {
  return (await kvs.get(LEDGER)) || [];
}

export async function addDecisions(candidates) {
  if (!candidates.length) return getLedger();
  const next = appendToLedger(await getLedger(), candidates);
  await kvs.set(LEDGER, next);
  return next;
}

export async function getCommits(project) {
  return (await kvs.get(commitsKey(project))) || [];
}

export async function addCommits(project, commits) {
  const known = await getCommits(project);
  const seen = new Set(known.map((c) => c.hash));
  const next = [...known, ...commits.filter((c) => !seen.has(c.hash))].slice(-2000);
  await kvs.set(commitsKey(project), next);
  return next;
}
