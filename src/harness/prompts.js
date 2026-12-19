// Loads prompts/*.md templates and fills {{slot}} values. No prompt text lives in code.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function loadTemplate(dir, file) {
  return readFile(join(dir, file), 'utf8');
}

export function fill(template, slots) {
  return template.replace(/\{\{(\w+)\}\}/g, (m, key) => {
    if (!(key in slots)) throw new Error(`Template slot {{${key}}} has no value`);
    return slots[key];
  });
}
