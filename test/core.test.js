import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractDecisions, appendToLedger, activeDecisions, findRelevant, findContradictions } from '../src/core/decisions.js';
import { buildMatrix } from '../src/core/trace.js';
import { auditReport } from '../src/core/report.js';
import { adfToText, issueKeys } from '../src/core/text.js';

const demo = JSON.parse(readFileSync(new URL('../demo/glucotrack.json', import.meta.url)));

function demoLedger() {
  let ledger = [];
  for (const s of demo.decisionSources) ledger = appendToLedger(ledger, extractDecisions(s.text, s));
  return ledger;
}
const commits = demo.commits.map((c) => ({ ...c, keys: issueKeys(c.message) }));

test('adfToText flattens a comment body', () => {
  const adf = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Decision: use BLE' }] }] };
  assert.equal(adfToText(adf).trim(), 'Decision: use BLE');
});

test('extracts every marked decision and nothing else', () => {
  const ledger = demoLedger();
  assert.equal(ledger.length, 5);
  assert.deepEqual(extractDecisions('Maybe we should use Postgres?\nLooks good to me', { source: 'x', sourceType: 'jira-comment', date: '2026-01-01' }), []);
  const d = ledger.find((x) => x.statement.includes('keychain'));
  assert.match(d.rationale, /lost phone/);
  assert.ok(d.links.includes('GT-3'));
});

test('supersession retires the older decision', () => {
  let ledger = demoLedger();
  ledger = appendToLedger(ledger, extractDecisions('Decision (supersedes D-5): show mmol/L by default for the EU launch (GT-5).',
    { source: 'Product / Units', sourceType: 'confluence', date: '2026-11-15T00:00:00Z' }));
  assert.ok(!activeDecisions(ledger).some((d) => d.id === 'D-5'));
  assert.ok(activeDecisions(ledger).some((d) => d.id === 'D-6'));
});

test('relevant decisions are found, unrelated questions get none (no guessing)', () => {
  const ledger = demoLedger();
  const hits = findRelevant(ledger, 'Why do we encrypt stored readings?');
  assert.equal(hits[0].id, 'D-2');
  assert.deepEqual(findRelevant(ledger, 'Why did we choose Bluetooth LE over Wi-Fi pairing?'), []);
});

test('flags the two planted contradictions and none on aligned tasks', () => {
  const ledger = demoLedger();
  const flagged = demo.issues.filter((i) => findContradictions(ledger, i).length > 0).map((i) => i.key).sort();
  assert.deepEqual(flagged, demo.expected.contradictions);
});

test('matrix finds exactly the planted gaps', () => {
  const { rows, gaps } = buildMatrix(demo.issues, commits, demoLedger());
  assert.equal(rows.length, 6);
  const got = gaps.map((g) => `${g.kind}:${g.key}`).sort();
  assert.deepEqual(got, [...demo.expected.gaps].sort());
  const gt2 = rows.find((r) => r.requirement === 'GT-2');
  assert.deepEqual(gt2.risks, ['GT-20']);
  assert.deepEqual(gt2.tests, ['GT-31']);
  assert.ok(gt2.decisions.includes('D-1'));
});

test('audit report contains matrix, gaps and decision log', () => {
  const ledger = demoLedger();
  const { rows, gaps } = buildMatrix(demo.issues, commits, ledger);
  const md = auditReport({ project: 'GT', generatedAt: '2026-11-21', rows, gaps, ledger });
  assert.match(md, /## Traceability matrix/);
  assert.match(md, /risk-without-control/);
  assert.match(md, /\| D-1 \| 2026-10-12 \|/);
});
