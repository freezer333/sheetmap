import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAnswer } from '../src/harness/parse.js';

const ctx = { lineIds: ['L001', 'L002', 'L003'], conceptIds: ['C0001', 'C0002'] };

test('clean JSON parses', () => {
  const r = parseAnswer('{"L001":"C0001","L002":"none","L003":"C0002"}', ctx);
  assert.equal(r.parseOk, true);
  assert.equal(r.cleaned, false);
  assert.deepEqual(r.missing, []);
});

test('fences are removed and logged', () => {
  const r = parseAnswer('```json\n{"L001":"C0001","L002":"none","L003":"none"}\n```', ctx);
  assert.equal(r.parseOk, true);
  assert.equal(r.cleaned, true);
});

test('missing, invalid, extra and duplicate keys are counted; first value wins', () => {
  const r = parseAnswer('{"L001":"C0001","L001":"C0002","L002":"C9999","L777":"none"}', ctx);
  assert.equal(r.mapping.L001, 'C0001');
  assert.deepEqual(r.duplicateKeys, ['L001']);
  assert.deepEqual(r.invalid, ['L002']);
  assert.deepEqual(r.missing, ['L003']);
  assert.deepEqual(r.extraKeys, ['L777']);
});

test('non-JSON is a parse failure', () => {
  assert.equal(parseAnswer('I cannot do that', ctx).parseOk, false);
  assert.equal(parseAnswer('[1,2]', ctx).parseOk, false);
});
