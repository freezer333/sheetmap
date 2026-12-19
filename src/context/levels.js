// Builds the dictionary text for each context level.
// The full sheet is always given; levels set what the harness adds from the dictionary.
//   C0  names only, sorted by name
//   C1  C0 + headings (concepts grouped under their heading, by name within)
//   C2  C1 + definitions
// Opaque IDs (C0001...) are assigned once, after a name sort, so the same concept
// has the same ID at every level and the ID leaks no heading.

export const LEVELS = ['C0', 'C1', 'C2'];

const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.hiId - b.hiId;

export function assignIds(concepts) {
  const sorted = [...concepts].sort(byName);
  const idToHi = {};
  const withIds = sorted.map((c, i) => {
    const id = `C${String(i + 1).padStart(4, '0')}`;
    idToHi[id] = c.hiId;
    return { ...c, id };
  });
  return { concepts: withIds, idToHi };
}

function groupByHeading(concepts) {
  const groups = new Map();
  const ordered = [...concepts].sort((a, b) => a.headingId - b.headingId || a.heading.localeCompare(b.heading));
  for (const c of ordered) {
    if (!groups.has(c.heading)) groups.set(c.heading, []);
    groups.get(c.heading).push(c);
  }
  for (const list of groups.values()) list.sort(byName);
  return groups;
}

const oneLine = (s) => String(s).replace(/\s+/g, ' ').trim();

export function renderDictionary(concepts, level) {
  if (level === 'C0') return concepts.map((c) => `${c.id}: ${c.name}`).join('\n');
  if (level !== 'C1' && level !== 'C2') throw new Error(`Unknown context level ${level}`);
  const out = [];
  for (const [heading, list] of groupByHeading(concepts)) {
    if (out.length) out.push('');
    out.push(`### ${heading}`);
    for (const c of list) {
      out.push(`${c.id}: ${c.name}`);
      if (level === 'C2' && c.definition) out.push(`  Definition: ${oneLine(c.definition)}`);
    }
  }
  return out.join('\n');
}
