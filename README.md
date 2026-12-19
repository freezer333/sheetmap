# sheetmap

Experiment harness for the ASME IDETC 2027 paper on mapping pump datasheets and data formats to the HI-EDE master dictionary.

Two harnesses share one set of modules:

- **Read harness** (core study): a datasheet or data format in, an HI-EDE mapping out.
- **Write harness** (follow-on): an HI-EDE record and a blank layout in, a filled sheet out.

Status: repository scaffold only. No harness code yet.

## Layout

```
prompts/          system prompts, one .md file per harness and model mode (no prompt text in code)
data/dictionary/  hi-ede-dictionary.json, one record per HI concept (private, not committed)
data/keys/        api610-key.json, API 610 line to HI concept answers (private, not committed)
experiments/      one config file per experiment (E1–E8, W1–W2)
src/
  ingest/         one reader per input type: layout, filled sheet, HI-EDE JSON, cfiXML instance
  context/        context levels C0–C4, the renderer, cfiXML schema access
  models/         model adapters: LLM (OpenRouter) and Jev (TypeSafe)
  harness/        read and write pipelines: ingest → context → prompt → model → parse
  score/          one deterministic scorer shared by both harnesses
results/          run output (not committed)
```

## Setup

Requires Node.js 22 or later.

```bash
npm install
cp .env.example .env   # then add your API keys
```

## Private data

HI and A.1-derived content (the dictionary, gold keys, records, rendered sheets) is not committed. `data/` and `results/` are ignored except for their placeholder files.

The data lives in the private `sheetmap-data` repository. Clone it next to this one and copy its `data/` folder in:

```bash
rsync -a ../sheetmap-data/data/ data/
```
