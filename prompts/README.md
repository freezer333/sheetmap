# Prompts

This repo is public. Prompt files are templates only: they hold no dictionary content. HI-EDE names, IDs, headings and definitions enter only through slots, filled at run time from the gitignored `data/` folder.

Each file is one message template. The harness fills `{{slot}}` values and sends the result. No prompt text lives in code.

## Read harness, single tier

| File | Role | Used by |
|------|------|---------|
| `read-single-c0.system.md` | system | C0, single tier |
| `read-single.user.md` | user | every single-tier run |

The dictionary sits in the system message and the sheet in the user message. The system message stays the same across sheets, so providers can cache it.

### Slots

| Slot | Filled with |
|------|-------------|
| `{{dictionary_name}}` | Display name of the dictionary, such as `HI-EDE`. Keeps the prompt usable for a second dictionary (E7). |
| `{{dictionary}}` | One concept per line: `ID: name`. At C0 this is names only: no headings, definitions or cfiXML. |
| `{{sheet}}` | The whole input sheet, with its sections and layout. Every line to be mapped carries a tag such as `[L017]`. Section headings and blank rows carry no tag. |

The examples below are invented and use a valve, not a pump, so that no dictionary content appears in this public repo.

Example dictionary lines:

```
C0041: Body material
C0042: Seat leakage class
```

Example sheet lines:

```
CONSTRUCTION
[L017] Body | Carbon steel |
[L018] Paint colour | Grey |
```

### Output format

The model returns one flat JSON object. Keys are line IDs. Values are concept IDs or `"none"`.

```json
{"L017": "C0041", "L018": "none"}
```

Why this form: it is the smallest JSON that carries the answer, so small open-weight models handle it well. It also costs few output tokens on a 500-line sheet. Where a provider offers a JSON mode, the runner should turn it on.

### Parse rules (proposed, to fix before any run)

1. The runner removes code fences and any text outside the outermost `{ ... }`, then parses. It logs each run where it had to do this.
2. If the result still does not parse as a JSON object, the run counts as a parse failure.
3. A sheet line with no key counts as wrong. It is not read as `"none"`.
4. A value that is neither a listed concept ID nor `"none"` counts as wrong and is logged as an invalid ID.
5. Keys that are not sheet line IDs are ignored and counted.
6. If a key appears twice, the first value counts.

## Open questions for C0

1. **Dictionary order.** HI order groups concepts by heading, and headings are what C1 adds. Proposal: list C0 concepts sorted by name, so order leaks no grouping.
2. **Concept IDs.** If HI IDs encode the heading, they leak it too. Proposal: the harness assigns opaque IDs (`C0001`…) after sorting, and the scorer maps them back.
3. **Duplicate names.** Some concepts may share a name and differ only by heading. At C0 the model cannot tell them apart. Proposal: keep them as they are and report this as a C0 limit.
4. **Missing lines.** Small models may skip lines on a long sheet. Proposal: no retry; a skipped line counts as wrong.
