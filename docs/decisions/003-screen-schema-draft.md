# 003: Screen JSON Schema accepted

- Date: 25 December 2026
- Status: accepted
- Research: [2026-12-25-screen-schema.md](../research/2026-12-25-screen-schema.md)
- Schema: [schema/screen.schema.json](../../schema/screen.schema.json)

## Decided

1. JSON Schema draft 2020-12, strict closed objects, one free-form `meta` object at screen, annotation, tour and state level.
2. Code rules (`src/spec/rules.js`) are the source of truth. The schema is a checked copy via a parity test; devDependency only, 0 runtime deps.
3. `match` is the only required top-level key.
4. Several spec files can have the same `match`; annotation keys are unique in the file (decision 006).
5. `evidence/missing` for a `verified` claim is a fixed error, no off switch (decision 007).
6. Spec key `revision` is removed at v1 freeze (decision 007).

## Answers to the open questions (recommendations adopted)

| ID | Question | Answer |
|---|---|---|
| D15 | `/*` in `match` pattern, bar has no `/*` yet | Yes; `/*` is in plan task 3 together with `:name` |
| D2 | `verified` without evidence | `check` rule, not a schema error |
| D14 | Extension keys: `meta` object or `x-` keys | `meta` |
| D16 | Parity-test validator | `@exodus/schemasafe` (0 deps) |
| D7 | `states` in schema v1 | Yes, marked Experimental |

## Not wired yet

The schema file is saved. No code reads it. `demotime check` and `demotime test` do not exist.
