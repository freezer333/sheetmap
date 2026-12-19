import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignIds, renderDictionary } from '../src/context/levels.js';
import { fill } from '../src/harness/prompts.js';

// Invented valve concepts: no dictionary content in the public repo.
const concepts = [
  { hiId: 9, name: 'Seat leakage class', heading: 'Performance', headingId: 2, definition: 'Allowed leak rate.' },
  { hiId: 3, name: 'Body material', heading: 'Materials', headingId: 3, definition: 'Metal of the body.' },
  { hiId: 5, name: 'Actuator type', heading: 'Performance', headingId: 2, definition: null },
];

test('IDs follow name order and are the same at every level', () => {
  const { concepts: c, idToHi } = assignIds(concepts);
  assert.deepEqual(c.map((x) => x.id), ['C0001', 'C0002', 'C0003']);
  assert.deepEqual(idToHi, { C0001: 5, C0002: 3, C0003: 9 });
});

test('C0 has names only; C1 adds headings; C2 adds definitions', () => {
  const { concepts: c } = assignIds(concepts);
  assert.equal(renderDictionary(c, 'C0'), 'C0001: Actuator type\nC0002: Body material\nC0003: Seat leakage class');
  const c1 = renderDictionary(c, 'C1');
  assert.match(c1, /^### Performance\nC0001: Actuator type\nC0003: Seat leakage class\n\n### Materials\nC0002: Body material$/);
  assert.doesNotMatch(c1, /Definition/);
  const c2 = renderDictionary(c, 'C2');
  assert.match(c2, /C0003: Seat leakage class\n {2}Definition: Allowed leak rate\./);
  assert.doesNotMatch(c2, /C0001: Actuator type\n {2}Definition/);
});

test('fill throws on a missing slot', () => {
  assert.equal(fill('a {{x}} b', { x: '1' }), 'a 1 b');
  assert.throws(() => fill('{{y}}', {}));
});
