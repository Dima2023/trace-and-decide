// Audit pack: one Markdown document an auditor can read (also rendered on the project page).
import { activeDecisions } from './decisions.js';

const cell = (xs) => (xs.length ? xs.join(', ') : '—');

export function auditReport({ project, generatedAt, rows, gaps, ledger, contradictions = [] }) {
  const L = [];
  L.push(`# Audit pack — ${project}`, '', `Generated ${generatedAt}. Standards: IEC 62304 (traceability), ISO 14971 (risk control).`, '');
  const covered = rows.filter((r) => r.tests.length && r.tasks.length && r.commits.length).length;
  L.push('## Summary', '', `- Requirements: ${rows.length}, fully traced (task + code + test): ${covered}`,
    `- Gaps: ${gaps.length}`, `- Decisions in force: ${activeDecisions(ledger).length} (of ${ledger.length} recorded)`,
    `- Possible contradictions to review: ${contradictions.length}`, '');
  L.push('## Traceability matrix', '', '| Requirement | Risks | Tasks | Code | Tests | Decisions |', '|---|---|---|---|---|---|');
  for (const r of rows) L.push(`| ${r.requirement} ${r.summary} | ${cell(r.risks)} | ${cell(r.tasks)} | ${cell(r.commits)} | ${cell(r.tests)} | ${cell(r.decisions)} |`);
  L.push('', '## Gaps', '');
  if (!gaps.length) L.push('None.');
  for (const g of gaps) L.push(`- **${g.kind}** — ${g.text}`);
  L.push('', '## Decision log', '', '| ID | Date | Decision | Rationale | Source | Status |', '|---|---|---|---|---|---|');
  const active = new Set(activeDecisions(ledger).map((d) => d.id));
  for (const d of ledger) L.push(`| ${d.id} | ${d.date.slice(0, 10)} | ${d.statement} | ${d.rationale || '—'} | ${d.sourceType}: ${d.source} | ${active.has(d.id) ? 'in force' : 'superseded'} |`);
  if (contradictions.length) {
    L.push('', '## Possible contradictions (human review required)', '');
    for (const c of contradictions) L.push(`- ${c.issue}: against ${c.decision.id} "${c.decision.statement}" — ${c.reason}`);
  }
  return L.join('\n');
}
