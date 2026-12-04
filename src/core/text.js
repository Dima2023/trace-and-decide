// Plain-text helpers shared by the core modules.

/** Flatten an Atlassian Document Format (ADF) node, or a plain string, to text. */
export function adfToText(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(adfToText).join('');
  let out = node.type === 'text' ? node.text || '' : '';
  if (node.content) out += adfToText(node.content);
  if (['paragraph', 'heading', 'listItem', 'codeBlock', 'blockquote'].includes(node.type)) out += '\n';
  if (node.type === 'hardBreak') out += '\n';
  return out;
}

const STOP = new Set(('a an and are as at be by for from has have in is it its of on or that the this to was we will with ' +
  'not no do does did should must can our us all any per via into than then also only').split(' '));

/** Lower-case content words (length >= 3), used for topic matching. */
export function keywords(text) {
  return [...new Set((text.toLowerCase().match(/[a-z0-9][a-z0-9\-]{2,}/g) || []).filter((w) => !STOP.has(w)))];
}

/** Jira issue keys mentioned in a text, e.g. "GT-12". */
export function issueKeys(text) {
  return [...new Set(text.match(/\b[A-Z][A-Z0-9]{1,9}-\d+\b/g) || [])];
}
