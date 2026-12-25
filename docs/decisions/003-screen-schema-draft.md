# 003: Screen JSON Schema draft accepted, pending confirmation

- Date: 25 December 2026
- Status: proposed
- Research: [2026-12-25-screen-schema.md](../research/2026-12-25-screen-schema.md)
- Schema: [schema/screen.schema.json](../../schema/screen.schema.json)

## Decided

1. JSON Schema draft 2020-12, strict closed objects, one free-form `meta` object at screen, annotation, tour and state level.
2. Code rules (`src/spec/rules.js`) are the source of truth. The schema is a checked copy via a parity test; devDependency only, 0 runtime deps.
3. `match` is the only required top-level key.

## Not wired yet

The schema file is saved. No code reads it. `demotime check` and `demotime test` do not exist.

## Pending user confirmation (recommendations from research)

| ID | Question | Recommendation |
|---|---|---|
| D15 | `/*` in `match` pattern, bar has no `/*` yet | Add `/*` to plan task 4, or drop from pattern |
| D2 | `verified` without evidence | `check` rule (`error*`), not schema |
| D14 | Extension keys: `meta` object or `x-` keys | `meta` |
| D16 | Parity-test validator | `@exodus/schemasafe` (0 deps) or `ajv` (4 deps) |
| D7 | `states` in schema v1 | Yes, marked Experimental |
