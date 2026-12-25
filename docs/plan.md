# DemoTime: plan

- Date: 25 December 2026
- Goal: [goal.md](goal.md)
- Inputs: [rating](research/2026-12-25-state-rating.md), council plans [Fable](research/2026-12-25-plan-fable.md) and [Opus](research/2026-12-25-plan-opus.md) (superseded by decision 005; kept as record), [CLI design](research/2026-12-25-cli-design.md), [YAML research](research/2026-12-25-yaml-research.md), [screen schema](research/2026-12-25-screen-schema.md), [package name check](research/2026-12-25-name-check.md)
- Decisions on record: [decisions/](decisions/) (001 JSON, 002 `demotime test` stays, 003 schema accepted, 004 package name public, 005 framework first, 006 many files per page, 007 one checker `check`)
- Schema: [schema/screen.schema.json](../schema/screen.schema.json) (accepted, not wired)
- Frame: framework first. No work app, no dates, no live trial in this plan.

## Position

The code is good; the product surface is missing. A project cannot yet install DemoTime, validate specs, or find screens with route parameters. This plan builds that surface: CLI, `check`, schema parity, `matchesPath`, scoped package.

No hours estimates (user, 25 December 2026): DemoTime is WIP; build the work directly. Hour numbers below are old, not a cap. No new modes, no new browser features.

## Short plan (hours column not used)

| # | Task | Hours | Done when |
|---|---|---:|---|
| 1 | `npm install`, `npm test` with Node >= 22.1 | 0.5 | Result known. Note: `hc` terminals default to `/usr/local/bin/node` = v16. |
| 2 | Smoke test proxy on both sandbox stacks (`sandbox:node` 4500, `sandbox:react` 4501): 2 flows, route param, POST, modal, API, hot reload | 1.0 | Each line has yes or no |
| 3 | Route parameters in `match`: new `src/match.js`, added to `OWN_FILES` (`src/proxy.js:10`), imported by `bar.js`, `onboarding.js` and `rules.js`; `:name` and `/*`; fewest parameters wins; all 4 sites (`src/bar.js:504,522,537`, `src/onboarding.js:407`). Bars guards in the same pass: non-object root, `null` annotation, non-list `roles`, `match` list; bar ignores unknown top-level keys (`$schema`) | 2.5 | `/orders/:id` matches, `/orders/new` beats it, guard tests in `test/bar.test.js` pass |
| 4 | Fixture page in `test/fixture-server.js` with `<meta>` CSP and one POST that checks `Origin`; make the proxy pass both (`src/proxy.js:50`, `:142`) | 0 to 1.5 | 2 new tests in `test/proxy.test.js` pass |
| 5 | Rules module `src/spec/rules.js`: shape rules for screen, annotation, permission; tour and state rules call `checkTours` (`src/onboarding.js:12`) and `checkStates` (`src/states.js:24`), rules.js adds only `rule`, `path`, line and column via pointer scanner; new files have JSDoc types | 3.0 | Rules cover every schema constraint; unit tests pass; bar and CLI give the same answer |
| 6 | Parity test `test/schema.test.js`: corpus of good/bad specs runs through rules and through `schema/screen.schema.json` with `@exodus/schemasafe` (devDependency); fixture evidence fix (`test/fixture/screens/demo.json:14`: text to list) | 1.5 | 0 differences; sandbox specs valid |
| 7 | CLI `src/cli.js`: Node gate at top (exit 3, dynamic import after it), `--help`, `--version`, `EADDRINUSE` message, router, default `serve` (existing proxy), `check` (static: JSON, schema, name/file, references, evidence file and lines, `schema/stale` if under 15 min), config rules (known keys `version`, `target`, `port`, `demo`, `root`; unknown key exits 2), `--json`, exit codes 0/1/2/3, `.demotime/config.json` walk-up | 4.5 | `check` gives `file:line:column rule message`; exit codes tested; Node 16 prints the version message |
| 8 | `init` (no TTY question: `--target` flag or default only): copies `screen.schema.json` to `.demotime/`, writes `config.json`, sample screen with `$schema`, adds 2 package scripts | 1.5 | `init` then `check` on a temp folder: 0 problems |
| 9 | Package: `@strdr4605/demotime`, `bin: demotime`, `scripts`, `files` (`src/`, `schema/`), `exports` 1 schema + package.json, `engines` >= 22.1, public (decision 004); **done and published as 0.1.0** | done | `npx @strdr4605/demotime@0.1.0 --version` works |
| 10 | Sandbox: copy schema into both `.demotime/` folders (same command as `init`), add `"$schema": "../screen.schema.json"` to 4 specs | 0.5 | `npm test` and `check` green |
| 11 | Docs: README top sentence, install from git URL or `npm link`, `check` output, editor setup, notes visible to all viewers, screen-share warning, states marked Experimental, "Not related to Demo Time for VS Code" line, fix `README.md:176` false "exactly one element" promise, `README.md:21` `node src/cli.js` | 1.5 | Steps in README work in a temp folder |
| - | Reserve | 1.0 | - |
| | Total | 20.0 | |

Cut order under pressure: task 4, task 10, the `--json` printer of task 7, then task 11 down to the install section. Never cut 5, 6, 7, 8, 3.

### Scope limits

- No runtime dependencies. `@exodus/schemasafe` is a devDependency only.
- No `demotime test` in this plan (later; decision 002).
- No `open` launcher unless a second real app shows an origin failure (see Architecture direction).
- No private presenter notes; viewer audience = presenters, engineers, PMs, stakeholders.
- No human signatures: agents write and fix specs; CLI + CI check them (decision 007).

## Long plan: months 2 to 6, about 60 hours

| Month | Work | Gate to continue |
|---|---|---|
| 2 | `demotime test` (headless selector check, 9 h, `playwright-core` optional peer), evidence drift against `.demotime/lock.json` content hashes (content hash is the drift check; `revision` is the review stamp; 4 h), replace "Verified" badge with "reviewed at commit Y" (source: `git log` author of the `revision` commit; 3 h), 3 skills in `skills/` (draft, update, review; 6 h), `check` in CI (2 h), `check --since` (2 h), `config.schema.json` (1 h), `tsc --noEmit` with `checkJs` for `src/cli*`, `src/spec/`, `src/proxy.js`, 1 CI step (2 h) | `init` + `check` + `serve` on a fresh repo in under 30 min; `check` and `test` green on both sandbox stacks. After first adopting project: upkeep <= 10 min per feature; second person uses it again unaided |
| 3 | Decide public or private. Freeze spec v1. Remove unused modes (States if unused). Rename if needed, LICENSE, clearance | Written clearance; `check` and `test` green |
| 4 | Release 0.1 with `--access public`, blog post with the adoption time and the failures, sanitized example, 3 external leads invited | - |
| 5 to 6 | Support the 3 leads; fix only what blocks them. Do not count stars. | After first adopting project: 2 of 3 use it in a second demo |

### Architecture direction

1. Injection: one path only. Proxy until a second real app shows an origin failure or an HTTPS staging target is needed; then the CDP launcher replaces it.
2. Types: `checkJs` + JSDoc + `tsc --noEmit` in CI from month 2. No TypeScript build; browser files must stay unbundled.
3. `bar.js` split: only after `check` and `test` exist, with browser tests green before and after.
4. States mode: freeze. Move behind a flag at month 3 if unused.
5. `config.json` follows the spec format: JSON stays (decision 001).

### Kill and pivot rules

| Evidence | Action |
|---|---|
| No external project adopts it 4 weeks after 0.1 | Publish notes workflow and skills only; archive the bar |
| Confident wrong answer from a reviewed note in a live demo, twice (after first adopting project) | Stop live use. Notes stay as preparation material |
| Second person does not reuse it unaided (after first adopting project) | Keep private. Write-up only |
| Not opened for 4 weeks | Archive. Strongest signal |
| Existing tool (Agentation, driver.js, Storybook) adds sourced notes | Contribute there |

### Open risks

1. No live evidence yet: a framework-first plan delays proof of the value claim.
2. Package name crowded: `estruyf/vscode-demo-time` owns the brand and the browser pill surface.
3. Small bug list not covered by rating: `showModal` dialog covers bar; tour stuck after SPA route change; 3 frame position bugs; intermittent e2e tests; `querySelector` takes first match while README says selector must match one element (fixed in task 11).
4. `/*` in the schema ships before bar support if task 3 lands after task 6: task 3 before task 6 is a hard dependency.
