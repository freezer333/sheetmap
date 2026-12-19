// Parses a single-tier answer by the rules in prompts/README.md.
// Returns the mapping plus counts the scorer and the paper report.

export function extractJson(text) {
  const raw = String(text ?? '');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) return { body: null, cleaned: true };
  const body = raw.slice(start, end + 1);
  return { body, cleaned: body !== raw.trim() };
}

// JSON.parse keeps the last value of a repeated key; rule 6 wants the first.
function firstValueKeys(body) {
  const seen = {};
  const dupes = [];
  const re = /"((?:[^"\\]|\\.)*)"\s*:\s*("(?:[^"\\]|\\.)*"|null|true|false|-?\d[\d.eE+-]*)/g;
  let m;
  while ((m = re.exec(body))) {
    const key = JSON.parse(`"${m[1]}"`);
    if (key in seen) dupes.push(key);
    else seen[key] = JSON.parse(m[2]);
  }
  return { seen, dupes };
}

export function parseAnswer(text, { lineIds, conceptIds }) {
  const { body, cleaned } = extractJson(text);
  const result = { parseOk: false, cleaned, mapping: {}, missing: [], invalid: [], extraKeys: [], duplicateKeys: [] };
  if (body === null) return result;
  let obj;
  try {
    obj = JSON.parse(body);
  } catch {
    return result;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return result;
  result.parseOk = true;
  const { seen, dupes } = firstValueKeys(body);
  result.duplicateKeys = dupes;
  const lines = new Set(lineIds);
  const concepts = new Set(conceptIds);
  for (const key of Object.keys(obj)) if (!lines.has(key)) result.extraKeys.push(key);
  for (const id of lineIds) {
    if (!(id in obj)) {
      result.missing.push(id);
      continue;
    }
    const v = id in seen ? seen[id] : obj[id];
    result.mapping[id] = v;
    if (v !== 'none' && !concepts.has(v)) result.invalid.push(id);
  }
  return result;
}
