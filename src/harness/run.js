#!/usr/bin/env node
// Read-harness runner.
//   node src/harness/run.js experiments/<file>.json [--models a,b] [--levels C0,C1] [--runs N] [--dry-run]
// Reads the experiment file, builds context per level, fills the prompt templates,
// calls each model, and saves one JSON file per call under results/. Scoring is a separate step.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve, basename } from 'node:path';
import { parseArgs } from 'node:util';
import { loadDictionary } from '../ingest/hi-ede.js';
import { loadApi610Sheet, renderSheet } from '../ingest/api610-key.js';
import { assignIds, renderDictionary } from '../context/levels.js';
import { loadTemplate, fill } from './prompts.js';
import { parseAnswer } from './parse.js';
import { getAdapter } from '../models/index.js';

const ROOT = resolve(import.meta.dirname, '../..');
const sheetLoaders = { api610: loadApi610Sheet };
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const list = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : null);

export async function main(argv = process.argv.slice(2)) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      models: { type: 'string' },
      levels: { type: 'string' },
      runs: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      out: { type: 'string' },
    },
  });
  if (!positionals[0]) throw new Error('Usage: run.js experiments/<file>.json [--models a,b] [--levels C0,C1] [--runs N] [--dry-run]');
  const expPath = resolve(positionals[0]);
  const exp = JSON.parse(await readFile(expPath, 'utf8'));
  const expName = exp.name ?? basename(expPath, '.json');

  const models = list(values.models) ?? exp.models;
  const levels = list(values.levels) ?? exp.levels;
  const runs = values.runs ? Number(values.runs) : exp.runs ?? 1;
  const tier = exp.tier ?? 'single';
  if (tier !== 'single') throw new Error(`Tier "${tier}" is not built yet`);
  const maxCostUsd = exp.maxCostUsd ?? Infinity;
  const dryRun = values['dry-run'];

  const dict = await loadDictionary(resolve(ROOT, exp.dictionary));
  const { concepts, idToHi } = assignIds(dict.concepts);
  const conceptIds = concepts.map((c) => c.id);
  const promptDir = resolve(ROOT, exp.promptDir ?? 'prompts');
  const userTpl = await loadTemplate(promptDir, exp.prompts.user);

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = resolve(ROOT, values.out ?? join('results', expName, stamp));
  await mkdir(outDir, { recursive: true });

  const adapter = dryRun ? null : getAdapter(exp.adapter ?? 'openrouter');
  let spent = 0;
  const summary = [];

  for (const sheetSpec of exp.sheets) {
    const sheet = await sheetLoaders[sheetSpec.type](resolve(ROOT, sheetSpec.path), sheetSpec.values && resolve(ROOT, sheetSpec.values));
    const sheetText = renderSheet(sheet);
    const lineIds = sheet.lines.map((l) => l.lineId);
    const lineToApi = Object.fromEntries(sheet.lines.map((l) => [l.lineId, l.apiId]));
    await writeFile(join(outDir, `idmap-${sheet.name}.json`), JSON.stringify({ idToHi, lineToApi }, null, 2));

    for (const level of levels) {
      const sysTpl = await loadTemplate(promptDir, exp.prompts.system[level]);
      const system = fill(sysTpl, { dictionary_name: dict.name, dictionary: renderDictionary(concepts, level) });
      const user = fill(userTpl, { sheet: sheetText });
      if (dryRun) {
        await writeFile(join(outDir, `prompt-${sheet.name}-${level}.system.txt`), system);
        await writeFile(join(outDir, `prompt-${sheet.name}-${level}.user.txt`), user);
        console.log(`[dry-run] ${sheet.name} ${level}: system ${system.length} chars, user ${user.length} chars`);
        continue;
      }
      for (const model of models) {
        for (let run = 1; run <= runs; run++) {
          if (spent >= maxCostUsd) {
            console.log(`Stopped: spent $${spent.toFixed(4)} of the $${maxCostUsd} cap`);
            return finish(outDir, summary);
          }
          const label = `${sheet.name} ${level} ${model} run ${run}`;
          console.log(`→ ${label}`);
          const res = await adapter.call({ model, system, user, params: exp.params ?? {} });
          spent += res.costUsd ?? 0;
          const parsed = res.text == null ? null : parseAnswer(res.text, { lineIds, conceptIds });
          const record = {
            experiment: expName, sheet: sheet.name, level, tier, model, run,
            adapter: adapter.name, startedAt: new Date(Date.now() - res.latencyMs).toISOString(),
            promptHash: { system: sha(system), user: sha(user) },
            params: exp.params ?? {},
            response: res,
            parse: parsed,
          };
          const file = `${sheet.name}__${level}__${model.replace(/[/:]/g, '_')}__run${run}.json`;
          await writeFile(join(outDir, file), JSON.stringify(record, null, 2));
          const row = {
            sheet: sheet.name, level, model, run,
            ok: !res.error && parsed?.parseOk === true,
            error: res.error, finish: res.finishReason,
            inTok: res.usage.inputTokens, outTok: res.usage.outputTokens,
            costUsd: res.costUsd, seconds: +(res.latencyMs / 1000).toFixed(1),
            answered: parsed?.parseOk ? lineIds.length - parsed.missing.length : 0,
            missing: parsed?.missing.length ?? null, invalid: parsed?.invalid.length ?? null,
            cleaned: parsed?.cleaned ?? null,
          };
          summary.push(row);
          console.log(`  ${row.ok ? 'ok' : 'FAIL'} $${(res.costUsd ?? 0).toFixed(4)} ${row.seconds}s answered ${row.answered}/${lineIds.length}${res.error ? ' ' + res.error : ''}`);
        }
      }
    }
  }
  console.log(`Total cost $${spent.toFixed(4)}`);
  return finish(outDir, summary);
}

async function finish(outDir, summary) {
  await writeFile(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(`Results in ${outDir}`);
  return { outDir, summary };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
