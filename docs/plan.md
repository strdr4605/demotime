# DemoTime: plan

- Date: 25 December 2026
- Goal: [goal.md](goal.md)
- Inputs: [rating](research/2026-12-25-state-rating.md), council plans [Fable](research/2026-12-25-plan-fable.md) and [Opus](research/2026-12-25-plan-opus.md), [CLI design](research/2026-12-25-cli-design.md), [YAML research](research/2026-12-25-yaml-research.md), [screen schema](research/2026-12-25-screen-schema.md), [package name check](research/2026-12-25-name-check.md)
- Decisions on record: [decisions/](decisions/) (001 JSON, 002 `demotime test` stays, 003 schema draft, 004 package name, 005 framework first)
- Schema: [schema/screen.schema.json](../schema/screen.schema.json) (draft, not wired)
- Frame: framework first. No work app, no dates, no live trial in this plan.

## Position

The code is good; the product surface is missing. A project cannot yet install DemoTime, validate specs, or find screens with route parameters. This plan builds that surface: CLI, `check`, schema parity, `matchesPath`, scoped package.

Hard cap: 20 hours. No new modes, no new browser features.

## Short plan: about 20 hours

| # | Task | Hours | Done when |
|---|---|---:|---|
| 1 | `npm install`, `npm test` with Node >= 22.1 | 0.5 | Result known. Note: `hc` terminals default to `/usr/local/bin/node` = v16. |
| 2 | Smoke test proxy on the sandbox and one real app: login, 2 flows, route param, POST, modal, API, hot reload, CSP | 1.0 | Each line has yes or no |
| 3 | Route parameters in `match`: one `matchesPath(pattern, path)` for `:name` and `/*`; fewest parameters wins; all 4 sites (`src/bar.js:504,522,537`, `src/onboarding.js:407`) | 1.5 | `/orders/:id` matches, `/orders/new` beats it, tests pass |
| 4 | Origin blockers from task 2 only. `Origin`/`Referer` rewrite (`src/proxy.js:50`), `<meta>` CSP strip in `addTag` (`src/proxy.js:142`), else `demotime open` launcher. Cap 3.5 | 0 to 3.5 | Login and 1 POST work through the proxy, or launcher works |
| 5 | Bar guards: non-object root, `null` annotation, non-list `roles`, `match` list (`TESTING.md` spec load) | 0.5 | Bar does not crash on bad spec; tests pass |
| 6 | Rules module `src/spec/rules.js`: shape rules for screen, annotation, permission, tour, step, state, change; each problem has `rule`, `path`, `message`, line/column via pointer scanner | 4.0 | Rules cover every schema constraint; unit tests pass |
| 7 | Parity test `test/schema.test.js`: corpus of good/bad specs runs through rules and through `schema/screen.schema.json` with `@exodus/schemasafe` (devDependency) | 1.5 | 0 differences; sandbox specs valid; fixture evidence fixed |
| 8 | CLI `src/cli.js`: default `serve` (existing proxy), `check` (static: JSON, schema, name/file, references, evidence file and lines, tours, states, `schema/stale`), `--json`, exit codes 0/1/2/3, `.demotime/config.json` walk-up | 4.5 | `npx . check` gives `file:line:column rule message`; exit codes tested |
| 9 | `init`: copies `screen.schema.json` to `.demotime/`, writes `config.json`, sample screen with `$schema`, adds 2 package scripts | 1.0 | `init` then `check` on a temp folder: 0 problems |
| 10 | Package: `@strdr4605/demotime`, `bin: demotime`, `scripts`, `files` (`src/`, `schema/`, `skills/`), `exports` 2 schemas + package.json, `engines` >= 22.1, `private: true` until month 3, `npm link` works in sandbox and a real repo | 1.0 | `npm link` then `demotime check` and `demotime` serve work from another folder |
| 11 | Docs: README install with scoped name, `check` output, editor setup, notes visible to all viewers, screen-share warning, states marked Experimental | 1.5 | Clean machine steps in README in 5 min |
| 12 | Sandbox: add `"$schema": "../screen.schema.json"` to 4 specs; evidence list fix in `test/fixture/screens/demo.json` | 0.5 | `npm test` and `check` green |
| - | Reserve | 1.0 | - |
| | Total | 20.0 | |

Cut order under pressure: task 5, task 12, task 9. Never cut 6, 7, 8, 3.

### Scope limits

- No runtime dependencies. `@exodus/schemasafe` is a devDependency only.
- No `demotime test` in this plan (month 2, about 9 h).
- No `open` launcher unless task 4 hits its cap or shows 2+ origin failures.
- No private presenter notes; viewer audience = presenters, engineers, PMs, stakeholders.

## Long plan: months 2 to 6, about 60 hours

| Month | Work | Gate to continue |
|---|---|---|
| 2 | `demotime test` (headless selector check, 9 h), evidence drift against `.demotime/lock.json` content hashes, replace "Verified" badge with "reviewed by X at commit Y", 3 skills (draft, update, review), `check` in CI, `check --since` | Upkeep <= 10 min per feature; second person uses it again unaided |
| 3 | Decide public or private. Freeze spec v1. Remove unused modes (States if unused). Rename if needed, LICENSE, clearance | Written clearance; `check` and `test` green |
| 4 | Release 0.1 with `--access public`, blog post with numbers and failures, sanitized example, 3 external leads invited | - |
| 5 to 6 | Support the 3 leads; fix only what blocks them. Do not count stars. | 2 of 3 use it in a second demo |

### Architecture direction

1. Injection: one path only. Proxy until a second real app shows an origin failure or an HTTPS staging target is needed; then CDP launcher replaces it.
2. Types: `checkJs` + JSDoc + `tsc --noEmit` in CI. No TypeScript build; browser files must stay unbundled.
3. `bar.js` split: only after `check` and `test` exist, with browser tests green before and after.
4. States mode: freeze. Move behind a flag at month 3 if unused.
5. `config.json` follows the spec format: JSON stays (decision 001).

### Kill and pivot rules

| Evidence | Action |
|---|---|
| No external project adopts it 4 weeks after 0.1 | Publish notes workflow and skills only; archive the bar |
| Confident wrong answer from a reviewed note in a live demo, twice | Stop live use. Notes stay as preparation material |
| Second person does not reuse it unaided | Keep private. Write-up only |
| Not opened in 2 consecutive months, or 4 weeks | Archive. Strongest signal |
| Existing tool (Agentation, driver.js, Storybook) adds sourced notes | Contribute there |

### Open risks

1. No live evidence yet: a framework-first plan delays proof of the value claim.
2. Package name crowded: `estruyf/vscode-demo-time` owns the brand and the browser pill surface.
3. Small bug list not covered by rating: `showModal` dialog covers bar; tour stuck after SPA route change; 3 frame position bugs; intermittent e2e tests; `querySelector` takes first match while README says selector must match one element.
4. Schema ships with `/*` before bar support: task 3 must land before task 7.
5. `hc` shell Node v16: `engines` check or README note needed so `URL.canParse` error does not confuse users.
