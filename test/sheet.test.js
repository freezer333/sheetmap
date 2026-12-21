import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadApi610Sheet, renderSheet } from '../src/ingest/api610-key.js';

// Invented valve lines: no API 610 or HI content in the public repo.
const key = {
  lines: [
    { apiId: 10, section: 'Body', label: 'BODY SIZE', choices: [], hiIds: [1] },
    { apiId: 11, section: 'Body', label: 'END TYPE', choices: ['Flanged', 'Welded'], hiIds: [2] },
    { apiId: 12, section: 'Body', label: 'BONNET', choices: ['Bolted', 'Welded'], hiIds: [] },
    { apiId: 13, section: 'Actuator', label: 'AIR SUPPLY', choices: [], hiIds: [] },
  ],
};
const values = { lines: { 10: { value: '4', unit: 'in' }, 11: { value: 'Welded', unit: null }, 12: { value: 'Pressure seal', unit: null }, 13: { value: '', unit: null } } };

async function files() {
  const dir = await mkdtemp(join(tmpdir(), 'sheet-'));
  await writeFile(join(dir, 'key.json'), JSON.stringify(key));
  await writeFile(join(dir, 'values.json'), JSON.stringify(values));
  return dir;
}

test('without values every line is blank and no box is ticked', async () => {
  const dir = await files();
  const text = renderSheet(await loadApi610Sheet(join(dir, 'key.json')));
  assert.match(text, /\[L001\] BODY SIZE \|  \|/);
  assert.match(text, /\[L002\] END TYPE \| ☐ Flanged ☐ Welded \|/);
  assert.doesNotMatch(text, /☒/);
});

test('values fill lines, tick the chosen box, and keep off-list choices as text', async () => {
  const dir = await files();
  const text = renderSheet(await loadApi610Sheet(join(dir, 'key.json'), join(dir, 'values.json')));
  assert.match(text, /\[L001\] BODY SIZE \| 4 in \|/);
  assert.match(text, /\[L002\] END TYPE \| ☐ Flanged ☒ Welded \|/);
  assert.match(text, /\[L003\] BONNET \| ☐ Bolted ☐ Welded Pressure seal \|/);
  assert.match(text, /\[L004\] AIR SUPPLY \|  \|/);
});
