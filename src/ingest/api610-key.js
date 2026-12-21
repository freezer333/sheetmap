// Reads the API 610 answer key and renders it as an input sheet.
// The sheet carries sections, labels and choice boxes. With a values file
// ({ lines: { "<apiId>": { value, unit } } }) each line also gets its value;
// without one, values stay blank.
import { readFile } from 'node:fs/promises';

export async function loadApi610Sheet(path, valuesPath) {
  const doc = JSON.parse(await readFile(path, 'utf8'));
  const values = valuesPath ? JSON.parse(await readFile(valuesPath, 'utf8')).lines : {};
  const lines = doc.lines.map((l, i) => ({
    lineId: `L${String(i + 1).padStart(3, '0')}`,
    apiId: l.apiId,
    section: l.section,
    label: l.label,
    choices: l.choices ?? [],
    value: values[l.apiId]?.value || null,
    unit: values[l.apiId]?.unit ?? null,
    hiIds: l.hiIds,
  }));
  return { name: 'api610', lines };
}

// Choice lines tick the chosen box (☒) and leave the others (☐). A value that is
// not one of the choices is printed after the boxes, as an "other" entry would be.
function renderValue(l) {
  const text = l.value == null ? '' : l.unit ? `${l.value} ${l.unit}` : String(l.value);
  if (!l.choices.length) return text;
  const boxes = l.choices.map((c) => `${c === l.value ? '☒' : '☐'} ${c}`).join(' ');
  return l.value != null && !l.choices.includes(l.value) ? `${boxes} ${text}` : boxes;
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
    out.push(`[${l.lineId}] ${l.label} | ${renderValue(l)} |`);
  }
  return out.join('\n');
}
