# Experiments

One JSON file per experiment. The runner reads it, builds the context for each level, fills the prompt templates, calls each model, and saves one result file per call. Scoring is a separate step.

```bash
npm run run -- experiments/e1-pilot.json                # the whole matrix
npm run run -- experiments/e1-pilot.json --dry-run      # write the filled prompts, call nothing
npm run run -- experiments/e1-pilot.json --models openai/gpt-6.3-astra,qwen/qwen4-35b-a3b --levels C2 --runs 3
```

`--models`, `--levels` and `--runs` override the file, so you can try any OpenRouter model without editing it. The `run` script sets `NODE_USE_ENV_PROXY=1` so Node's fetch uses a proxy where one is set.

## Fields

| Field | Meaning |
|-------|---------|
| `name` | Folder name under `results/`. |
| `adapter` | Model adapter. `openrouter` for now; Jev comes later with the same return shape. |
| `tier` | `single` only, for now. |
| `dictionary` | Path to the dictionary JSON in `data/`. |
| `sheets` | Input sheets: `type` picks the reader, `path` the file in `data/`. Optional `values` is a filled-values file in `data/` (`{ "lines": { "<apiId>": { "value", "unit" } } }`); without it the sheet's values are blank. Choice lines tick the chosen box (☒) and leave the others ☐. |
| `levels` | Context levels to run (`C0`, `C1`, `C2`). |
| `models` | Any OpenRouter model IDs. |
| `runs` | Calls per model and level. |
| `maxCostUsd` | The runner stops once spend reaches this. |
| `prompts` | System template per level, and the user template, from `prompts/`. |
| `params` | Passed to the adapter: `jsonMode`, `maxTokens`, `temperature`, `timeoutMs`, `transportRetries`, `extra` (raw OpenRouter body fields). |

## Output

`results/<name>/<timestamp>/` holds:

- one `<sheet>__<level>__<model>__run<n>.json` per call: the raw answer, tokens, cost, seconds, provider, prompt hashes, and the parse result (missing, invalid, extra and duplicate keys);
- `idmap-<sheet>.json`: opaque concept IDs back to HI IDs, and line IDs back to API IDs, for the scorer;
- `summary.json`: one row per call.

The adapter retries only transport failures (rate limits, 5xx, timeouts). It never retries a model's answer.
