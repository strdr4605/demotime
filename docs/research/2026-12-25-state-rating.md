# DemoTime: rating of the project state

- Date: 25 December 2026
- Repo: `/Users/strdr4605/P/OSS/demotime`, jj, `master` = `07a9cc15`
- Method: read only. I read `README.md`, `docs/specs/`, `src/`, `test/`, `sandbox/`, `package.json`, `demotime.md` and `demotime-council.md`. I did not run `npm install` or `npm test`. Thus all statements about tests come from the test source, not from a test run.
- `LEARN.md` is not in the repo folder. Nothing was read from it.

## Summary

**Overall: 5 / 10.** The engineering is good. The product process is not.

The council decided on 28 November 2026: validate the presenter handoff with plain notes in two real demos, and do not build a framework yet. The repo contains the opposite: 3,847 lines of source, three modes, two design documents, 151 tests, and no record of a demo. The build also uses the two things the council excluded by name: a proxy, and an overlay on the shared page.

The code is not wasted. It is a working, careful prototype. But no evidence shows that it solves the problem, and it has never run on a real app.

## 1. Does the code match the goal in the notes?

The goal in `demotime.md`: a contextual documentation layer on a running web app, for a lead who presents features that agents built.

| Goal in `demotime.md` | State | Where |
|---|---|---|
| Hover an element to see rules, decisions, limits | Built | Inspect mode, `src/bar.js` |
| Step-by-step walkthroughs | Built | Onboarding mode, `src/onboarding.js` (also across pages) |
| Docs in the app repo, apart from production code | Built | `.demotime/screens/*.json` |
| Local-first, Git-native, framework-independent | Built | Proxy injection; sandbox proves 2 stacks (plain Node, React + Vite) |
| No production runtime dependencies | Built | 0 runtime dependencies; the app imports nothing |
| Right-click an element | Not built | Right-click is blocked, not used |
| Presenter notes (private) | Not built | All text shows on the page |
| Agent skills to generate, update and validate the docs | Not built | No skill, no generator, no validator in the repo |
| Installation and configuration tooling | Minimal | `node src/cli.js`; package is `private`, not published |
| Dogfood in the work project, validate in real demos | No evidence | See section 5 |

Extra, not in the notes: the States mode (`src/states.js`, 1,025 lines). It simulates error, empty, loading, notice and dialog states on the page. It is a design-review feature. The council said to keep design work out of the trial.

The largest gap: the notes say that agents must write and maintain the content. The repo has the renderer only. The council named content truth as the hard part. The repo has no tool for it.

## 2. Product and scope decisions against the council decision

| Council decision | What the repo does | Verdict |
|---|---|---|
| Validate with reviewed notes in 2 demos first. No framework for now. | Framework built in about 2 weeks. No validation record. | Reversed |
| If a prototype is built: Playwright-controlled browser. "No browser extension, app imports, proxy, or dev-server management." | A proxy (`src/proxy.js`). | Reversed. No document in the repo gives the reason. |
| Private explanations in a separate presenter window, not on the shared app screen. | The bar and all cards are in the shared page (shadow DOM in the app tab). No presenter window. | Reversed |
| Choose another public name (collision with VS Code Demo Time). | Name is still `demotime`: package, bin, README, `.demotime/`, `/__demotime/`. | Not done |
| Match elements by accessible role and name, or by test ID. | CSS selectors are the default. `role=<role>[name="..."]` exists as a small subset. No test ID shortcut. | Partial |
| Keep design editing out of the trial. | States mode built. No editing, but the scope moved to design review. | Partial drift |
| No annotations in production bundles. | Kept. The app imports nothing. The proxy serves only 4 allow-listed files from `src/`, and a test checks path traversal. | Kept |
| Notes show sources, limits and explicit unknowns. A second person checks the claims at the exact revision. | `status: verified / needs-confirmation` and `evidence` exist. Nothing checks them. No revision stamp. | Format only |

**The privacy rule is the most important miss.** Everything shows on the tab that the audience sees: the cards, the evidence paths (`file:line`), the "unresolved" list, the "Needs confirmation" badges. The README safety section does not mention screen sharing.

**The audience changed without a recorded decision.** The design documents say "For stakeholders who want to look around" and "A stakeholder sees them all in one place". The council product was private help for the presenter. The built product is a visible guide for the audience. This can be a valid pivot, and it makes the privacy rule less relevant. But then the notes must not contain internal limits or debt, and the council test (timely correct answers to unseen questions) no longer measures the product. No document states this choice.

## 3. Code quality, architecture, maintainability, risks

### Good

- `src/proxy.js` (198 lines) is small and clear. It reads top-down. It handles gzip, redirects, cookies, WebSocket upgrade, HEAD/204/304 and upstream errors.
- Real safety work for a prototype:
  - It listens on `127.0.0.1` only.
  - It refuses a `Host` header that is not loopback (protection from DNS rebinding).
  - Own files come from an allow-list.
  - `--demo` must repeat the `--target` URL.
  - Spec text goes through `esc()` before `innerHTML`.
  - Guided tours block presses and patch `HTMLFormElement.prototype.submit`.
- Pure check functions (`checkTours`, `checkStates`, `place`) are apart from DOM code. Node tests can import them.
- Known shortcuts are marked in the code with `shortcut:` comments. The README lists the limits honestly.
- Shadow DOM isolates the bar styles from the app.
- A bad spec does not stop the bar. It shows in the "unresolved" list.

### Weak

- Three very large browser files: `bar.js` 1,328 lines, `onboarding.js` 1,448, `states.js` 1,025 (188 KB of source in total). `bar.js` is one `start()` closure with about 25 mutable `let` variables. CSS and HTML are inline template strings. This is hard to change safely.
- No types, no linter, no formatter config.
- `README.md` is the only user document, and it mixes usage, safety and spec format.
- No `LICENSE`. `package.json` has `"private": true`. `.gitignore` names `/v0-notes/` and `/design.md`, which do not exist here: the history before the import is lost.

### Real risks and safety holes

1. **Leak on a shared screen.** See section 2. Highest risk for the stated use.
2. **The click guard is partial.** Inspect, Explore and States block only annotated parts. Parts without an annotation work as usual. Page scripts can still call `fetch`. The code names more gaps: a page capture listener that was added first, a keyboard change on a `<select>`, Enter in a field of a form that is not annotated. On an app with real data, a wrong click changes data. The README says this, but the tool does not enforce it.
3. **`--demo` is a ritual, not a proof.** It checks only that two URLs are equal. It does not know if the data is fictional.
4. **The proxy weakens the app.** It deletes the CSP header on HTML pages and removes `Secure` from cookies. Cookies for `localhost` are shared by all ports, thus other local services get the app cookies. Acceptable for a local tool, not for a staging URL.
5. **`match` must be equal to the full path.** A route with a parameter (`/items/123`) cannot have a spec. Almost every real app has such routes. This blocks the dogfood.
6. **`--target` must be `http://` without a path.** An app that is served only on HTTPS (many staging and SSO setups) does not work.
7. **Known shortcuts that a real app will hit:**
   - The proxy buffers the full HTML. Streamed pages show only at the end.
   - A CSP in a `<meta>` tag blocks the bar.
   - The role selector does not use `<label for>`.
   - Iframes get no bar.
8. **Every page load gets all screen files.** Fine for 3 screens, slow for 200.
9. **A truth signal that nothing supports.** A green "Verified" badge shows whatever the JSON says. No tool checks that an evidence line exists or still says the same thing. The council named this exact failure: "the demo surface confidently lies".
10. **Open defect in `sandbox/APP-SPEC.md`:** "Known problem to check". Frames can stay at the old position when the sidebar closes.

## 4. Test coverage

By count from the source: 151 tests in 13 files, about 2,900 lines of tests for about 3,850 lines of source.

| Area | Tests |
|---|---|
| Proxy | 16: injection, gzip, pass-through, redirect, CSP, cookies, WebSocket, bad Host, 502, own files and path traversal, `--demo` |
| Pure checks | `tours.test.js` 21, `states.test.js` 7, `motion.test.js` 9 |
| Browser (Playwright, installed Chrome) | `bar` 8, `onboarding` 15, `crosspage` 12, `states-ui` 8 |
| End to end on both sandbox stacks | `sandbox` 11, `e2e-bar` 11, `e2e-inspect` 11, `e2e-onboarding` 12, `e2e-states` 10 |
| CI | `.github/workflows/test.yml`: `npm ci`, `npm test`, Node 22 |

This is strong for a prototype. The two-stack sandbox with one shared spec is a good design.

Not tested:

- Any real app. All pages are fixtures that were written for the tool.
- `src/cli.js` (argument errors, port in use).
- Brotli and deflate responses, streamed HTML, large pages, `<meta>` CSP, non-UTF-8 pages.
- Routes with parameters, hash routers, iframes, shadow DOM in the app, virtual lists.
- Firefox and Safari. Only Chrome runs.
- Page scripts that call `fetch` while a guard is on.
- The truth of spec content. Evidence references are not checked.
- A leak check on the attendee view.
- Performance of the full-document `MutationObserver` on a heavy page.

I did not confirm that the tests pass. The CI workflow assumes that the runner image has Google Chrome.

## 5. Velocity and evidence of validation

| Date | Event |
|---|---|
| 28 November 2026 | Council decision |
| 7 to 8 December 2026 | Onboarding and States designs agreed and built |
| 14 December 2026 | Two commits: import as a standalone repo, e2e specs for both stacks |
| 14 to 25 December 2026 | No commit (11 days) |

Build velocity is high: three modes, a sandbox on two stacks and 151 tests in about 2 weeks.

Validation evidence: **none in the repo.** There is:

- no log of a demo;
- no questions, answers, lookup delays or preparation times;
- no second presenter;
- no spec for a real app (the engine rule "no content of a target app" explains the missing specs, but not the missing results);
- no rehearsal recording check.

The design documents mention a manual check on "a page of the target app through the proxy". That shows the tool probably loaded on a real app one time. It is not a result.

The 11 quiet days after the import can mean that the interest went down after the build. The council named voluntary repeat use as the key signal.

## 6. Scores

| Dimension | Score | Reason |
|---|---|---|
| Match with the goal in the notes | 6 | The overlay half is complete and stack-independent. The agent half (generate, update, validate) and the private notes are absent. |
| Agreement with the council decision | 2 | Order reversed (build before validation). Proxy and shared-screen overlay were excluded by name. No rename. Only "no bundle leak" is kept. |
| Code quality and architecture | 7 | Clean proxy, pure checks, honest comments, 0 dependencies. Minus: three files above 1,000 lines, one large closure, no types or linter. |
| Safety | 5 | Good loopback, Host and allow-list work. Minus: shared-screen leak, partial guard, CSP removal, a "Verified" badge without a check. |
| Test coverage | 7 | 151 tests, both stacks, CI. Minus: fixtures only, Chrome only, not run in this review. |
| Validation and evidence | 1 | No real demo, no measurement, no second user. |
| Open-source readiness | 3 | No license, name collision, `private` package, no skill, no example result. |
| **Overall** | **5** | A solid answer to a question that was not yet asked. The risk is not the code. The risk is 2 more weeks of features without one real demo. |

## 7. Top 5 next actions, ranked

1. **Stop new features and run one real demo.** Write specs for 2 flows of the work app. Present with the tool. Use the council measures: 3 unseen questions for each flow, count correct answers in 20 seconds, wrong answers, and minutes of preparation and review. Compare with 2 flows without the tool. This gives the first evidence and costs about 1 day.
2. **Write down the audience decision.** Choose: private for the presenter (council), or visible to stakeholders (the designs). If private: move the cards to a second window (`window.open` plus `BroadcastChannel`) and keep only the frame on the shared tab. If visible: add a rule that specs contain no internal notes, and say so in the README. In both cases add a screen-sharing warning to the README safety section now (10 minutes).
3. **Remove the blockers for a real app.** `match` with route parameters (`/items/:id`), HTTPS targets, `<meta>` CSP. Without the first one, action 1 will probably fail on the first detail page.
4. **Add a truth and drift check: `demotime check`.** For each spec: the evidence file and lines exist, the selector resolves in a headless run, and the spec carries the commit it was verified at. Flag `verified` entries whose evidence files changed since that commit. Then write the first agent skill that drafts a spec and runs this check. This is the differentiated part of the idea, and it is absent.
5. **Rename and prepare the release, only after action 1 gives a positive result.** New name, `LICENSE`, split `bar.js` into mount, inspect and styles, one sanitized example result. If action 1 gives no positive result, publish the notes workflow and the write-up, as the council said, and keep this repo as the prototype.
