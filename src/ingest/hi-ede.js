// Reads the HI-EDE dictionary from the gitignored data/ folder.
import { readFile } from 'node:fs/promises';

export async function loadDictionary(path) {
  const doc = JSON.parse(await readFile(path, 'utf8'));
  const concepts = doc.concepts.map((c) => ({
    hiId: c.id,
    name: c.hiName,
    heading: c.heading,
    headingId: c.headingId,
    definition: c.definition ?? null,
  }));
  return { name: 'HI-EDE', concepts };
}
