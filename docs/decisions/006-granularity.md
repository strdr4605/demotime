# 006: Many spec files per page, feature folders later

- Date: 25 December 2026
- Status: accepted
- Research: [2026-12-25-granularity.md](../research/2026-12-25-granularity.md) (report from `sc.orch-granularity`)

## Decision (B + D)

1. A spec file is the unit of ownership, review, `check` problems and staleness. One file holds the notes of one feature on one page.
2. Several spec files can have the same `match` text. Together they are one page. No merge code: the bar already unions files by `match` (`src/bar.js:540,558,573`), identity is `(file, key)` (`onboarding.js:78`, `states.js:113`).
3. Annotation keys, tour IDs and state IDs are unique **in the file** (G1). A reference to a part of another file uses `"screen": "<file>"`.
4. Month 2: feature folders `.demotime/screens/<feature>/<page>.json`; `/` allowed in screen names (G2); flat files stay valid.
5. No rename of `screen` / `screens/` before v1 (G8).
6. Nx: one `.demotime` per app; a monorepo has many `.demotime` folders; the nearest folder upward is the app (G9). Folder name = Nx project name.
7. One central `.demotime/lock.json` (G5).
8. Load speed: one HTTP request per spec file now; optimize (single `specs.json` reply) in a later version when needed (G6).
9. Vocabulary: page = `match`; spec file = screen name; tour = written steps of a flow; `job` renamed to `tour` in text (G7); no `flow` key.
10. No hours estimates (user, 25 December 2026); build the full B change, no cap arithmetic.

## Rules to change

- Remove the docs-only "no duplicate `match`" rule (`cli-design.md:394`, `screen-schema.md:163,269`).
- New cross-file `checkRoutes`: `route/match` error (same pattern text in all files), `route/title` warn, `route/roles` warn, `route/selector` warn; `file/duplicate` month 2 with folders.
- Schema: text changes only (7 lines), no key change.
- Fixes for B: false "needs go" for sibling-file tour step (`onboarding.js:68-72,77,636`; bug fix, not a new feature), All-errors Map keyed by key only (`states.js:94-109,900-904`), same element in 2 files last wins (`bar.js:550`), no file sort (`proxy.js:186-187`).
- Task 3 `src/match.js`: return the winning pattern, then all files with that pattern.
