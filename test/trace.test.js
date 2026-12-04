import { test } from 'node:test';
import assert from 'node:assert/strict';

test('a link reported by both issues is counted once', async () => {
  const { buildMatrix } = await import('../src/core/trace.js');
  const issues = [
    { key: 'R-1', type: 'Requirement', summary: 'r', links: [{ type: 'is implemented by', key: 'T-1' }] },
    { key: 'T-1', type: 'Task', summary: 't', links: [{ type: 'implements', key: 'R-1' }] },
  ];
  const { rows } = buildMatrix(issues, [], []);
  assert.deepEqual(rows[0].tasks, ['T-1']);
});
