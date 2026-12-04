// Decision ledger: extract dated decisions from comments/pages/PRs, keep them append-only,
// resolve supersession deterministically by date, and find decisions relevant to a question or issue.
import { keywords, issueKeys } from './text.js';

// A line counts as a decision when it is explicitly marked. Explicit markers keep precision high:
// the agent never invents a decision that nobody wrote down.
const MARKERS = [
  /^\s*(?:decision|decided|adr)\s*(?:\(([^)]*)\))?\s*[:\-–]\s*(.+)$/i, // "Decision: ...", "Decision (supersedes D-3): ..."
  /^\s*we(?:'ve| have)?\s+decided\s+(?:to|that)\s+(.+)$/i,               // "We decided to ..."
];

/**
 * Extract decision candidates from one text.
 * @param {string} text
 * @param {{source:string, sourceType:string, author?:string, date:string, issueKey?:string}} meta
 */
export function extractDecisions(text, meta) {
  const out = [];
  for (const raw of text.split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    let statement = null;
    let qualifier = '';
    const m0 = line.match(MARKERS[0]);
    if (m0) { qualifier = m0[1] || ''; statement = m0[2]; }
    else {
      const m1 = line.match(MARKERS[1]);
      if (m1) statement = m1[1];
    }
    if (!statement) continue;
    const supersedes = (qualifier.match(/supersedes\s+([A-Z]+-\d+|D-\d+)/i) || [])[1] || null;
    const links = issueKeys(line);
    if (meta.issueKey && !links.includes(meta.issueKey)) links.unshift(meta.issueKey);
    out.push({
      statement: statement.replace(/\s+/g, ' ').trim(),
      rationale: (statement.match(/\b(?:because|since|so that)\b(.+)$/i) || [])[1]?.trim() || null,
      supersedes,
      links,
      date: meta.date,
      author: meta.author || null,
      source: meta.source,
      sourceType: meta.sourceType,
    });
  }
  return out;
}

/** Append new decisions to the ledger, assigning ids D-1, D-2 … and skipping exact duplicates. */
export function appendToLedger(ledger, candidates) {
  const next = [...ledger];
  for (const c of candidates) {
    if (next.some((d) => d.statement === c.statement && d.source === c.source)) continue;
    next.push({ id: `D-${next.length + 1}`, ...c });
  }
  return next;
}

/** Decisions still in force: a decision is retired when a later one names it in "supersedes". */
export function activeDecisions(ledger) {
  const retired = new Set(ledger.filter((d) => d.supersedes).map((d) => d.supersedes));
  return ledger.filter((d) => !retired.has(d.id));
}

function overlap(a, b) {
  const sb = new Set(b);
  return a.filter((w) => sb.has(w)).length;
}

/**
 * Rank active decisions by relevance to a question or issue text.
 * Returns [] when nothing shares at least `minOverlap` content words: the caller must then answer
 * "no recorded decision" instead of guessing.
 */
export function findRelevant(ledger, text, { minOverlap = 2, limit = 5, issueKey = null } = {}) {
  const q = keywords(text);
  return activeDecisions(ledger)
    .map((d) => {
      let score = overlap(q, keywords(d.statement));
      if (issueKey && d.links.includes(issueKey)) score += 3;
      return { d, score };
    })
    .filter((x) => x.score >= minOverlap)
    .sort((a, b) => b.score - a.score || b.d.date.localeCompare(a.d.date))
    .slice(0, limit)
    .map((x) => x.d);
}

// Simple polarity cues: an issue that says "do X" against a decision "do not X" (or the reverse),
// or that names a different option for the same topic, is flagged for a human to review.
const NEG_WORDS = new Set(['not', 'never', 'no', 'without', 'avoid', "don't", 'forbid', 'forbidden', 'instead']);

/** Content words that a text explicitly rules out: up to 3 words after a negation ("not in the cloud" → cloud). */
function negatedTerms(text) {
  const toks = text.toLowerCase().match(/[a-z0-9'][a-z0-9'\-]*/g) || [];
  const out = new Set();
  toks.forEach((t, i) => {
    if (!NEG_WORDS.has(t)) return;
    for (const w of toks.slice(i + 1, i + 4)) if (w.length >= 3 && !['the', 'and', 'any'].includes(w)) out.add(w);
  });
  return out;
}

/**
 * Flag possible contradictions between an issue (summary + description) and active decisions.
 * Deterministic and conservative: it returns candidates with a reason; the Rovo agent explains them,
 * and a human confirms. It never edits anything.
 */
export function findContradictions(ledger, issue) {
  // Only planned work can contradict a decision; risks and tests describe hazards and checks.
  if (issue.type && ['risk', 'test'].includes(issue.type.toLowerCase())) return [];
  const text = `${issue.summary || ''}\n${issue.description || ''}`;
  const qk = keywords(text);
  const flags = [];
  for (const d of activeDecisions(ledger)) {
    const dk = keywords(d.statement);
    const shared = overlap(qk, dk);
    if (shared < 2) continue;
    // The decision rules a term out ("not in the cloud") and the issue asks for it (outside its own negations).
    const decOut = negatedTerms(d.statement.split(/\b(?:because|since|so that)\b/i)[0]);
    const issOut = negatedTerms(text);
    const asked = [...decOut].filter((w) => qk.includes(w) && !issOut.has(w));
    if (asked.length) {
      flags.push({ decision: d, reason: `decision rules out "${asked[0]}", issue asks for it`, shared });
      continue;
    }
    // Different named option for the same topic, e.g. decision "store readings locally" vs issue "store readings in cloud".
    const options = [['local', 'cloud'], ['on-device', 'server'], ['sqlite', 'postgres'], ['ble', 'wifi'], ['encrypt', 'plaintext'],
      ['30-day', '90-day'], ['manual', 'automatic'], ['mg/dl', 'mmol/l']];
    for (const [a, b] of options) {
      const dHasA = dk.includes(a), dHasB = dk.includes(b), iHasA = qk.includes(a), iHasB = qk.includes(b);
      if ((dHasA && iHasB && !iHasA) || (dHasB && iHasA && !iHasB)) {
        flags.push({ decision: d, reason: `decision says "${dHasA ? a : b}", issue says "${iHasB ? b : a}"`, shared });
        break;
      }
    }
  }
  return flags;
}
