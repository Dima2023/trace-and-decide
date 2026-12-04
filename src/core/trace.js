// Traceability matrix (IEC 62304 style) with ISO 14971 risk controls:
//   Risk --(mitigated by)--> Requirement --(implemented by)--> Task --(commits)--> Code
//                                    \--(verified by)--> Test
// Input is plain data so the logic is testable without Jira.

/**
 * @typedef {{key:string, type:string, summary:string, status?:string, links:{type:string, key:string}[]}} Issue
 * @typedef {{hash:string, message:string, keys:string[]}} Commit
 */

const isType = (i, t) => i.type.toLowerCase() === t;

// Link names accepted for each relation (Jira link type names differ between sites, so a few aliases).
const REL = {
  implements: ['implements', 'is implemented by', 'implementation'],
  tests: ['tests', 'is tested by', 'verifies', 'is verified by'],
  mitigates: ['mitigates', 'is mitigated by', 'risk control', 'controls'],
};
const relOf = (name) => Object.keys(REL).find((r) => REL[r].includes(name.toLowerCase())) || null;

/** Build the matrix rows and the list of gaps. */
export function buildMatrix(issues, commits, ledger = []) {
  const byKey = new Map(issues.map((i) => [i.key, i]));
  const edges = []; // {from, to, rel}
  for (const i of issues) {
    for (const l of i.links || []) {
      const rel = relOf(l.type);
      if (rel && byKey.has(l.key)) edges.push({ from: i.key, to: l.key, rel });
    }
  }
  // Normalise direction: rel(a,b) means a <rel> b (task implements req, test tests req, req mitigates risk).
  const pairs = (rel, fromType, toType) => {
    const out = [];
    for (const e of edges.filter((x) => x.rel === rel)) {
      const a = byKey.get(e.from), b = byKey.get(e.to);
      if (isType(a, fromType) && isType(b, toType)) out.push([a.key, b.key]);
      else if (isType(b, fromType) && isType(a, toType)) out.push([b.key, a.key]);
    }
    // Each Jira link is reported by both of its issues, so drop the duplicate pairs.
    const seen = new Set();
    return out.filter(([x, y]) => { const k = x + '>' + y; if (seen.has(k)) return false; seen.add(k); return true; });
  };
  const implPairs = [...pairs('implements', 'task', 'requirement'), ...pairs('implements', 'story', 'requirement')];
  const testPairs = pairs('tests', 'test', 'requirement');
  const mitPairs = pairs('mitigates', 'requirement', 'risk');

  const commitsByKey = new Map();
  for (const c of commits) for (const k of c.keys) {
    if (!commitsByKey.has(k)) commitsByKey.set(k, []);
    commitsByKey.get(k).push(c.hash.slice(0, 7));
  }
  const decisionsByKey = new Map();
  for (const d of ledger) for (const k of d.links || []) {
    if (!decisionsByKey.has(k)) decisionsByKey.set(k, []);
    decisionsByKey.get(k).push(d.id);
  }

  const requirements = issues.filter((i) => isType(i, 'requirement'));
  const rows = requirements.map((r) => {
    const tasks = implPairs.filter(([, req]) => req === r.key).map(([t]) => t);
    return {
      requirement: r.key,
      summary: r.summary,
      risks: mitPairs.filter(([req]) => req === r.key).map(([, risk]) => risk),
      tasks,
      commits: tasks.flatMap((t) => commitsByKey.get(t) || []),
      tests: testPairs.filter(([, req]) => req === r.key).map(([t]) => t),
      decisions: [...new Set([r.key, ...tasks].flatMap((k) => decisionsByKey.get(k) || []))],
    };
  });

  const gaps = [];
  for (const row of rows) {
    if (row.tests.length === 0) gaps.push({ kind: 'requirement-without-test', key: row.requirement, text: `${row.requirement} has no verifying test` });
    if (row.tasks.length === 0) gaps.push({ kind: 'requirement-without-implementation', key: row.requirement, text: `${row.requirement} has no implementing task` });
    else if (row.commits.length === 0) gaps.push({ kind: 'implementation-without-code', key: row.requirement, text: `${row.requirement}: implementing tasks ${row.tasks.join(', ')} have no commits` });
  }
  for (const risk of issues.filter((i) => isType(i, 'risk'))) {
    if (!mitPairs.some(([, k]) => k === risk.key)) gaps.push({ kind: 'risk-without-control', key: risk.key, text: `${risk.key} has no risk-control requirement (ISO 14971)` });
  }
  for (const c of commits) {
    if (!c.keys.some((k) => byKey.has(k))) gaps.push({ kind: 'commit-without-issue', key: c.hash.slice(0, 7), text: `commit ${c.hash.slice(0, 7)} "${c.message.slice(0, 60)}" references no issue` });
  }
  for (const t of issues.filter((i) => isType(i, 'task') || isType(i, 'story'))) {
    if (!implPairs.some(([k]) => k === t.key)) gaps.push({ kind: 'task-without-requirement', key: t.key, text: `${t.key} implements no requirement` });
  }
  return { rows, gaps };
}
