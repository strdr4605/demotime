# 007: One checker `demotime check`; agents write specs, no human signature

- Date: 25 December 2026
- Status: accepted
- Research: [2026-12-25-ci-prove.md](../research/2026-12-25-ci-prove.md) (report from `sc.orch-prove`)

## Decision

1. `demotime check` is the only judge. Commands: `serve`, `check`, `init`, `test`. No `lint`/`validate`/`build`/`status`/`report`/`doctor`/`--fix`/`--watch`.
2. No human signing. Agents write and repair `.demotime` specs (small human corrections allowed). CI and hooks pass on `demotime check` (+ `demotime test` when built). Nothing is proved about prose; the CLI proves structure, references, selectors, evidence presence and freshness.
3. Dropped from the prove report: `demotime review`, human signature, `by` field (P4, P7). `lock.json` stays as unsigned content hashes (claim text + cited lines) to detect stale notes when code or spec changes.
4. `check` flags: `--json`, `--strict` (warnings also exit 1); no `--max-warnings`, no `--rule` (P3).
5. Exit codes: 0 proved, 1 not proved (or strict warnings), 2 wrong use, 3 no verdict.
6. Rules: fixed `error` core rules, no off switch; `evidence/missing` fixed error (P2). Lint rules `warn`; `--strict` makes them fail.
7. Hash of a claim covers claim text + cited lines (whitespace collapsed, P5) + `selector` (P6); line numbers not hashed, so moved lines give `evidence/moved` with the new line.
8. Hidden element in `test` is `info`; all elements hidden = error (P8; update 002 wording).
9. Remove the spec key `revision` at v1 freeze (P9); lock hash replaces it.
10. No Rust, no native helper (P11).
11. No hours estimates; WIP.
12. (26 December 2026) `--specs` with the folder `screens/` itself is wrong use, exit code 2, in `check` and `serve`. The message shows the correct flag.
