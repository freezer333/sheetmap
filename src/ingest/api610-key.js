// Reads the API 610 answer key and renders it as an input sheet.
// The sheet carries sections, labels and choice boxes. Values are blank until
// the filled API 610 sheet exists.
import { readFile } from 'node:fs/promises';

export async function loadApi610Sheet(path) {
  const doc = JSON.parse(await readFile(path, 'utf8'));
  const lines = doc.lines.map((l, i) => ({
    lineId: `L${String(i + 1).padStart(3, '0')}`,
    apiId: l.apiId,
    section: l.section,
    label: l.label,
    choices: l.choices ?? [],
    value: null,
    hiIds: l.hiIds,
  }));
  return { name: 'api610', lines };
}

export function renderSheet(sheet) {
  const out = [];
  let section = null;
  for (const l of sheet.lines) {
    if (l.section !== section) {
      if (section !== null) out.push('');
      out.push(String(l.section).toUpperCase());
      section = l.section;
    }
    const value = l.value ?? (l.choices.length ? l.choices.map((c) => `☐ ${c}`).join(' ') : '');
    out.push(`[${l.lineId}] ${l.label} | ${value} |`);
  }
  return out.join('\n');
}
