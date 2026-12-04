// Offline demo: builds the GlucoTrack audit pack from demo/glucotrack.json without Jira.
// Usage: node demo/run.mjs > glucotrack-audit.md
import { readFileSync } from 'node:fs';
import { extractDecisions, appendToLedger, findContradictions } from '../src/core/decisions.js';
import { buildMatrix } from '../src/core/trace.js';
import { auditReport } from '../src/core/report.js';
import { issueKeys } from '../src/core/text.js';

const demo = JSON.parse(readFileSync(new URL('./glucotrack.json', import.meta.url)));
let ledger = [];
for (const s of demo.decisionSources) {
  ledger = appendToLedger(ledger, extractDecisions(s.text, { ...s, issueKey: issueKeys(s.text)[0] }));
}
const commits = demo.commits.map((c) => ({ ...c, keys: issueKeys(c.message) }));
const { rows, gaps } = buildMatrix(demo.issues, commits, ledger);
const contradictions = demo.issues.flatMap((i) => findContradictions(ledger, i).map((f) => ({ issue: i.key, ...f })));
process.stdout.write(auditReport({ project: `${demo.project.key} — ${demo.project.name}`, generatedAt: new Date().toISOString(), rows, gaps, ledger, contradictions }) + '\n');
