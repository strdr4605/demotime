# DemoTime: plan for the first real use and the 6 months after it

- Author: council member 1 (Fable)
- Date: 25 December 2026
- Repo: `/Users/strdr4605/P/OSS/demotime`, `master` = `07a9cc15`
- Inputs: `README.md`, `docs/specs/`, `src/`, `test/`, `sandbox/`, `package.json`, `demotime.md`, `demotime-council.md`, `/tmp/sc-demotime-rating.md`
- Method: read only. I did not run `npm install` or `npm test` (`node_modules/` is absent). All statements about tests come from the source.
- Constraint from the user: DemoTime must be usable in a real project in 1 to 2 weeks, with about 20 hours of work.

## 0. Position

The rating report is correct: the code is good, and the evidence is zero. The next 20 hours must buy evidence, not features.

Three facts decide the plan:

1. **The proxy changes the origin of the app.** The app runs on `localhost:3000`, the browser sees `localhost:4400`. HTTPS targets, `Secure` cookies, CSP, CORS allow-lists and OAuth redirect URIs are all the same problem: the origin is different. The sandbox has none of these. A real app has some of them. This is the largest technical risk for the 2 weeks, and nobody has measured it.
2. **`match` is an exact compare in 4 places** (`src/bar.js:504`, `:522`, `:537`, `src/onboarding.js:407`). A page such as `/items/123` cannot have a spec. This fix is small and certain.
3. **The audience is not decided.** The council product is private help for the presenter. The built product shows all text on the shared tab. The plan below gives a way to keep the council privacy rule with 0 hours of code.

20 hours is thin. The plan works only if no hour goes to the States mode, to a refactor, to the rename, or to the release.

---

## Part A. SHORT plan: 2 weeks, 20 hours

Window: 26 December 2026 to 8 January 2027.

### A1. Decisions to make in the first hour

These are the user's decisions. Each has a default. Use the default if there is no time to think.

| # | Decision | Default | Reason |
|---|---|---|---|
| D1 | Audience: private for the presenter, or visible to stakeholders | **Private for the lookup (Inspect). Visible only for guided tours with text that is safe for the audience.** | It keeps the council rule. It keeps the council test valid. It costs 0 hours (see A2). |
| D2 | Which app and which 4 flows | The work app. 4 comparable flows that changed recently: 2 get DemoTime specs, 2 get ordinary preparation. | The council design needs a baseline. Without the 2 ordinary flows, the result means nothing. |
| D3 | Who presents | A person who did not implement the flows. If nobody is available: the user, on flows that agents built and the user did not read. | The author answers from memory. That hides the result. |
| D4 | Who writes the unseen questions and who checks the claims | One colleague writes 3 questions for each flow (12 in total) and keeps them secret. The same or a second colleague checks the spec claims. | About 1.5 hours of another person's time. Ask for it on day 1. This is the item most likely to slip. |
| D5 | Demo date | A real demo between 5 and 8 January 2027. If no stakeholder demo exists in that week: an internal demo with the colleague as audience. | Holidays. An internal demo gives weaker evidence. Write that down in the result. |
| D6 | May the specs live in the work repo | Yes, in `.demotime/` of the app, on a branch. If the employer has not agreed: keep them in a private folder outside the repo and use `--specs`. | `--specs` already takes any folder. |

### A2. How to keep the notes private with no new code

Use two browser windows:

- **Shared window:** the app on its own port (for example `localhost:3000`). No bar. Share only this window.
- **Private window, second screen:** the same app through the proxy (`localhost:4400`). Inspect is on. The presenter hovers the element there to read the card.

Cookies for `localhost` are not bound to a port. Thus one login serves both windows in most setups. Verify this in the preflight.

Cost: the presenter must go to the same page in the private window. That is the lookup delay, and the trial measures it. If the delay is too long, that is evidence for a synchronized presenter window (Part B), not a reason to build it now.

If D1 is "visible": do not write internal limits, debt, customer names or `file:line` evidence into the specs for this trial. A second person reads every card text before the demo.

### A3. Ordered tasks

| # | Task | Hours | Done when |
|---|---|---|---|
| 1 | **Decisions D1 to D6.** Ask the colleague for time. Fix the demo date. | 0.5 | The 6 answers are in one file. |
| 2 | **Baseline check of the repo.** `npm install`, `npm test`. | 0.5 | The test result is known. If tests fail on `master`, stop and fix only what blocks task 3. |
| 3 | **Preflight on the real app.** Start the proxy on the work app. Log in. Go through the 2 flows. Write down each failure. Check: login and session, pages with route parameters, API calls (CORS), WebSocket or hot reload, CSP in a `<meta>` tag, streamed HTML, absolute URLs that leave the proxy, iframes. | 1.0 | A list of failures, each with its class: origin, match, CSP, other. |
| 4 | **Route parameters in `match`.** One pure function `matches(spec, pathname)` in a small module. Use it at the 4 compare sites. Support `/items/:id` and a final `/*`. Node tests for the function, 1 browser test. | 1.5 | A spec with `"match": "/items/:id"` loads on `/items/123`. `npm test` passes. |
| 5 | **Fix the origin blockers from task 3.** Budget cap: 3.5 hours. See A4 for the rule that chooses the fix. | 3.5 | Both flows work through DemoTime from login to the last screen. |
| 6 | **Screen-share warning in the README safety section.** One paragraph: which window to share, what the cards show. | 0.25 | The text is in `README.md`. |
| 7 | **Draft the specs with an agent.** Write the prompt once and keep it (it becomes the first skill later). 2 flows, about 2 to 3 screens each, at most 12 annotations for each screen, 1 guided tour for each flow. No `states`. Each claim has `evidence` or the status `needs-confirmation`. Write the commit hash of the app in each file (`"revision"`; the bar ignores unknown keys, verify this). | 2.5 | Specs load. The "unresolved" count is 0 on each screen. |
| 8 | **Human review of each claim** against the demo environment at that revision. A claim that the reviewer cannot confirm becomes "unknown" in the text, or the reviewer deletes it. Record the minutes. | 1.5 (plus the colleague's time) | Each annotation is `verified` by a person, or says "unknown". |
| 9 | **Minimal `check` script** (first candidate to cut). For each spec: the JSON parses, `checkTours` and `checkStates` pass, each evidence file exists and has the line range, and `git log <revision>..HEAD -- <file>` is empty for each `verified` entry. Exit code 1 on a failure. No headless browser. | 2.0 | The script runs on the work app specs and fails when an evidence file changes. |
| 10 | **Write the 2 ordinary-preparation flows** as the presenter usually does. Record the minutes. | 1.0 | The baseline preparation time is known. |
| 11 | **Rehearsal with a recording of the attendee view.** Watch the recording. Look for any card, evidence path or badge. Time 5 lookups. | 1.0 | 0 leaks in the recording. If there is a leak: fix the setup and record again. |
| 12 | **The demo.** 4 flows. Alternate the conditions: DemoTime, ordinary, DemoTime, ordinary. The colleague asks the 12 questions and grades each answer. | 1.5 | The log sheet (A5) is complete. |
| 13 | **Change one relevant behavior, then update the spec.** Record the minutes of the update and of the second review. | 1.0 | The upkeep cost for one change is known. |
| 14 | **Result and decision record.** One file, for example `docs/trials/2027-01-first-demo.md`: setup, numbers, failures, the audience decision, the gate result (A6), the next step. | 1.0 | The file exists. It names one of: continue, revise, stop. |
| — | Contingency | 1.25 | — |
| | **Total** | **20.0** | |

Order rule: tasks 1 to 3 come first and take 2 hours. They tell if the other 18 hours are spent on the right things. Do not write a spec before the preflight passes.

Cut order if time runs out: task 9, then task 13, then the guided tours in task 7. Never cut tasks 8, 11 and 12. Without them the 2 weeks give a demo and no evidence.

### A4. Rule for the origin blockers (task 5)

Choose after the preflight. Do not fix a problem that the preflight did not show.

| Preflight result | Action | Hours |
|---|---|---|
| The app runs locally on `http://` and both flows work | Nothing. Do not add HTTPS. | 0 |
| Only a `<meta>` CSP blocks the bar | Remove the `<meta http-equiv="Content-Security-Policy">` tag in `addTag` (`src/proxy.js:142`). 1 test. | 0.5 |
| The target is HTTPS only | First try to run the app locally on `http://`. If that is not possible: use `https.request` in `forward` and `tls.connect` in `tunnel`, add a flag for a self-signed certificate. Loopback and private dev hosts only. Not a staging system with real data. | 2.0 |
| CORS, OAuth redirect or `__Host-` cookies fail, or 2 or more origin failures | **Stop patching the proxy.** Build a small launcher: `demotime open <url> --specs <dir>`. It starts Chrome with `playwright-core` (already a devDependency, it must become a dependency), a persistent profile, `bypassCSP: true`, `context.route('**/__demotime/**')` to serve the 4 own files, `config.json`, `screens.json` and the specs, and `context.addInitScript` to add the module script tag. The bar code does not change: it already loads everything from `/__demotime/` on the page origin. | 3.5 |

The launcher is what the council proposed. It keeps the true origin, thus HTTPS, CSP, cookies, CORS and OAuth all work as in a usual browser. Risks of the launcher: some identity providers refuse a browser that automation controls, and the 3.5 hours are an estimate for a spike without tests. If the launcher does not work in 3.5 hours, the fallback is: the app on local `http://` with seeded data through the proxy.

With the launcher, the two-window setup of A2 becomes: the launcher window is private, a usual browser window is shared.

### A5. Measurement

One row for each question (12 held-back questions, plus the spontaneous questions in a separate table):

| Field | Values |
|---|---|
| Flow, condition | DemoTime or ordinary |
| Question type | About one element, or general |
| Result | Correct in 20 seconds / correct but late / "unknown, I will follow up" / wrong and confident |
| Seconds to the answer | Number |
| Where the answer came from | Card, tour, memory, code, none |
| For a miss | The answer was in the spec and not found / not in the spec / in the spec and wrong |

Costs, in minutes, for each flow: agent drafting (human time only), review, ordinary preparation, update after the change.

Also record: each proxy or bar failure during the demo, and each leak in the recording.

### A6. Exit criteria

"Usable in a real project" means all of these are true on 8 January 2027:

1. Both flows of the work app run through DemoTime from login to the last screen. No broken page, no lost session.
2. A spec exists for each screen of the 2 flows, with route parameters where the app has them. The "unresolved" count is 0.
3. A person checked each claim at the recorded revision.
4. One demo is done and the log sheet is complete.
5. The rehearsal recording shows 0 leaks.
6. The result file exists and names the next step.

Council gates on the result (these are spending gates, not statistics; 6 questions for each condition is noise):

| Result | Next step |
|---|---|
| A confident wrong answer that came from a card, or a leak | Pause. Find the cause. Repeat the trial on the flow after the fix. No new code before that. |
| DemoTime flows give at least 2 more timely correct answers out of 6, 0 confident errors, and total human minutes are not greater than ordinary preparation | Continue to Part B, month 1. |
| No difference in answers, or more total human time | Revise the content (shorter, fewer annotations) and run one more demo. If the second result is the same: stop building. Go to the publish path (B2). |
| Misses are mostly "in the spec and not found" | The lookup is the problem. Month 1 compares the contextual lookup with searchable notes on the same content. |
| Technical criteria 1 or 2 fail after the 20 hours | The injection approach is the problem, not the idea. Run the demo with the specs rendered as a Markdown sheet on the second screen. That still tests the content. |

### A7. What to cut or ignore for 2 weeks

| Item | Why |
|---|---|
| States mode: no content, no fixes, no new group | It is design review. It is outside the trial. It is 1,025 lines that the demo does not need. |
| The "Known problem to check" in `sandbox/APP-SPEC.md` | Fix it only if it shows on the work app. |
| Flashlight style, motion work, card design | Polish. |
| Split of `bar.js`, types, linter | No effect on the result. A refactor before the demo adds risk. |
| Rename, `LICENSE`, npm publish, README split | Release work. It has a gate (B3). |
| Synchronized presenter window (`BroadcastChannel`) | The two-window setup tests privacy for 0 hours. Build the window only if the lookup delay is the measured problem. |
| Skills as a package | Keep only the prompt text from task 7. |
| Selector check in a headless browser | It needs a login flow. The bar already shows "unresolved". |
| Firefox, Safari, iframes, streamed HTML, 200 screens | Not needed for 2 flows in Chrome. |
| Test ID shortcut, `<label for>` in the role selector | Use CSS selectors on `data-testid` now: `[data-testid="save"]` already works. |

### A8. Risks of the short plan

| Risk | Chance | What it does | Answer |
|---|---|---|---|
| The preflight shows origin failures (SSO, CORS, HTTPS) | Medium to high for a work app | Task 5 uses all its hours and the contingency | The rule in A4. The Markdown fallback in A6. |
| No colleague time in the holiday weeks | High | No held-back questions, no second review, thus no valid result | Ask on day 1. If nobody is free before 8 January: do tasks 1 to 11 now and move the demo by 1 week. Do not fill the gap with features. |
| The user presents own flows | Medium | The result is too good | Choose flows that the user did not read. Say so in the result. |
| The agent draft is wrong and the review misses it | Medium | A confident lie in front of stakeholders | Private window. The reviewer checks behavior on the running app, not only the code. "Unknown" is a correct answer. |
| A click in the proxied window changes real data | Low with seeded data | Data damage | Local app with fictional data only. Inspect does not block parts without annotation. |
| 20 hours go to code again | High, from the history of this repo | A third week with no evidence | Hard cap: 7 hours of engine code (tasks 4, 5, 9). The other 13 hours are content, review, demo and the record. |
| The estimates are wrong | Medium | Overrun | Estimates assume agent-written code with the user as reviewer. The cut order in A3 applies. |

---

## Part B. LONG plan: months 1 to 6 after the first real use

Budget suggestion: 10 to 12 hours each month. A project with one maintainer and no evidence of demand must not cost more.

### B1. Month 1 (January to February 2027): enough evidence to decide

1. **Two more demos** on new flows, the same log sheet. Target: at least 3 demos and 18 graded questions for each condition in total.
2. **A second presenter** uses the tool for one demo. The user gives the README only, and does not help.
3. **Lookup comparison, only if the first demo showed "in the spec and not found" misses.** Render the same specs to one Markdown file for each flow (a script of about 1 hour). One demo with searchable notes on the second screen, one with Inspect, fresh matched questions.
4. **Count the upkeep:** for each behavior change in the 2 flows, the minutes to bring the spec back to `verified`.
5. **Write down the answer to D1** as a permanent product decision, with the evidence.

No engine features in this month, apart from defects that stop a demo.

### B2. Gate 1 (end of month 1): build, publish the notes workflow, or stop

| Evidence | Decision |
|---|---|
| Reviewed content improves timely correct answers in at least 2 of 3 demos, 0 confident errors after review, total human time for each flow is not above ordinary preparation, upkeep is 10 minutes or less for each change, **and** Inspect is faster than searchable notes (or the second presenter prefers it and uses it again without a request) | **Build.** Continue with B3 to B5. |
| Content helps, but searchable notes are as fast as Inspect, or the second presenter does not come back | **Publish the notes workflow.** Deliver: the spec or brief template, the drafting skill, the `check` script, a write-up with the numbers, one sanitized example. Keep this repo as the prototype, with a README note that says so. Estimated 12 to 15 hours. Stop the overlay work. |
| Content does not improve answers, or review plus upkeep cost more than ordinary preparation, in 2 demos after one content revision | **Stop.** Write a short post about what failed and why. That post has value: the council named this exact risk. |
| The value came from the guided tours shown to stakeholders, not from the private lookup | **Pivot the audience.** The product is "agent-written tours on the real app". Then driver.js is direct competition. Compare honestly before more work: what does DemoTime do that a driver.js config written by an agent does not? If the answer is only "no app import", that is thin. |

### B3. Months 2 to 3: the truth pipeline (only on "Build" or "Publish")

This is the part that the user's notes call the goal and that the repo does not have. It is also the only part that prior art does not cover.

1. **`check` command, full version** (about 8 hours):
   - Schema check of each spec (one JSON Schema file; it also documents the format).
   - Evidence exists. Drift: a `verified` entry is flagged when a cited file changed after the recorded revision.
   - Selectors resolve in a headless run for a list of URLs with a login script that the app supplies.
   - Output for a person and `--json` for an agent. Exit code for CI.
   - Honest label in the docs: the check proves that anchors and references are current. It does not prove that a sentence is true.
2. **Status model change** (about 3 hours): `verified` must carry who and at which revision (`"verified": { "by": "...", "at": "<commit>" }`). The bar shows "Verified" only when the check passed for the current checkout. In all other cases it shows "Stale". This removes the green badge that nothing supports.
3. **Three skills** (about 8 hours), written from the prompts that the trials used:
   - `draft`: from a diff or a feature branch, write or update the screen spec, each claim with evidence or "unknown".
   - `update`: after `check` reports drift, propose the spec change.
   - `review`: give the human reviewer a list of claims with the code that supports each one. The human decides.
4. **Run it in the work app for 4 weeks:** `check` in CI, `draft` at the end of each feature branch. Measure: human minutes for each feature, drift flags that were real, and false flags.

Gate 2 (end of month 3): continue to the release only if upkeep stays at 10 minutes or less for each feature over the 4 weeks, and the user still uses the tool in demos without a plan that says to. If the user stops using it, that is the answer.

### B4. Architecture direction

**Injection: one path only. My recommendation is the CDP launcher as the main path.**

| | Proxy (today) | CDP launcher (`demotime open`) |
|---|---|---|
| Origin of the app | Changed | True |
| HTTPS, CSP, `Secure` cookies, CORS, OAuth | Each needs a workaround; the proxy removes protections | Work as usual; `bypassCSP` for the injected script only |
| Runtime dependencies | 0 | `playwright-core` (no browser download with `channel: 'chrome'`) |
| Works in the user's usual browser and profile | Yes | No: a dedicated profile. Some identity providers can refuse it. |
| Presenter window on a second screen | Hard | Natural: the launcher owns the browser and can open a second page |
| Bar code | Same | Same (`/__demotime/` requests are answered with `context.route`) |
| Tests | 16 proxy tests exist | New tests needed |

Decision rule: if the short plan had to build the launcher (A4), the launcher is the main path and the proxy goes away after the tests move. If the proxy worked on the work app with no patch, keep the proxy until a second real app shows an origin failure, then change. Do not maintain both for more than 1 month.

**Presenter window.** Build it only on evidence from B1 (the two-window lookup delay is the main cause of late answers). With the launcher: the shared page gets the frame only, a second page gets the card. Estimated 6 to 8 hours. With the proxy: `window.open` plus `BroadcastChannel`, same estimate, less certain.

**Types: `checkJs`, not a TypeScript build.** The browser files are served as they are, with no build step. That is a core property; keep it. Add `// @ts-check`, JSDoc types for the spec format, `tsc --noEmit` in CI, and a formatter. About 5 hours. Do it together with the split of `bar.js`, not before.

**Split of the large files.** `bar.js` into mount, spec loading, inspect, card, styles. Only after Gate 1 says "Build", and only with the existing browser tests green before and after. About 6 hours. No behavior change in the same commits.

**States mode.** Freeze it. After Gate 1, look at the logs: if no demo used it, move it out of the default bar (a flag) before the release. A third of the browser code for a feature outside the validated use is a maintenance cost with no evidence.

**Spec format.** Freeze as v1 before the release, with a `"version": 1` key. Open question to answer with evidence from B3: JSON is easy for agents and hard for human review. If reviewers complain, consider Markdown with front matter as the source. Do not change it before the complaints exist.

**Selectors.** Add `testid=<id>` as a shortcut and `<label for>` names in the role selector when the first real spec needs them. Both are under 1 hour.

### B5. Months 3 to 4: open-source release (only after Gate 2)

| Item | Notes | Hours |
|---|---|---|
| Employer clearance | Before any public artifact. It can block everything; ask in month 1. | 0.5 |
| Rename | The collision with VS Code Demo Time is verified by the council. Choose a name that says "agent to human handoff", not "demo". Check npm, GitHub and a web search before the choice. Rename the package, bin, `.demotime/`, `/__demotime/`, README in one commit. | 3 |
| `LICENSE` | MIT, unless the employer requires another. Remove `"private": true`. | 0.25 |
| Install | `npx <name> open <url>`. `engines`, a `files` list, the 4 browser files in the package. | 2 |
| README split | README (what, 60-second start, safety), `docs/spec-format.md`, `docs/safety.md`. | 2 |
| Skills | The 3 skills from B3 in the format that the target agents load. An install line. | 2 |
| `check` command | From B3. In the README as the main reason to trust a badge. | 0 |
| Sanitized example result | One unexpected question answered with evidence, one deliberate "unknown", the measured upkeep cost. The council asked for exactly this. | 3 |
| Blog post | The numbers from the trials, the failures too. | 6 |
| CI | Make the Chrome requirement explicit (install step or `playwright-core` channel check). | 0.5 |

Release criteria: Gate 2 passed, 0 known leaks, the README safety section covers screen sharing and real data, the quick start works on a clean machine in 5 minutes on the sandbox.

### B6. Months 4 to 6: adoption, measured

1. Invite 3 leads directly to try it on their own app. Count repeat use and real conversations. Do not count stars.
2. Fix only what blocks these 3 people. Their first-run failures decide the roadmap: browser support, iframes, streaming, selectors.
3. Month 6: write the review against the criteria in B7.

### B7. Kill and pivot criteria

Each row is checked at a fixed time. Write the result in `docs/trials/`.

| When | Evidence | Action |
|---|---|---|
| 8 January 2027 | No real or internal demo was run | Stop engine work. Run the demo before any other task. A second miss means the problem is not urgent enough: archive. |
| After any demo | A confident wrong answer from a reviewed card, 2 times | The review process does not work. Stop demos with the tool until the process changes. If a third occurs: kill the "Verified" concept and show sources only. |
| After any demo | A leak on the shared screen | No shared-tab cards again. Presenter window or two windows only. |
| Gate 1 | No gain in timely correct answers over ordinary preparation in 3 demos | Kill the product. Publish the negative result. |
| Gate 1 | Gain exists, but search in notes is as fast as the overlay | Pivot: publish the notes workflow (B2). Archive the overlay. |
| Gate 1 | Second presenter does not use it a second time without a request | Do not release a framework. Publish the workflow at most. |
| Gate 2 | Upkeep above 10 minutes for each feature, or above the ordinary preparation it replaces | Kill the "agents maintain it" claim. Either the skills improve in 2 more weeks, or stop. |
| Any month | The user did not open the tool for 4 weeks while demos took place | Archive. This is the strongest signal, and the 11 quiet days in December already point at it. |
| Month 6 | Fewer than 2 external people used it on their own app more than once | Stop feature work. Keep the repo and the post. The recognition goal is met by the write-up, not by more code. |
| Any time | An existing tool (Agentation, stagewise, Storybook, driver.js) ships agent-to-human explanations on the running app | Contribute the spec format and the `check` idea there. Do not compete as one person. |

### B8. Risks of the long plan

- **The honest prior:** the three council members gave about 65 percent for the narrow slice and about 25 percent for the framework. Nothing since then has moved these numbers, because no evidence exists. The most probable good outcome is the publish path of B2, not a framework release.
- **Truth is the product, and it is the unbuilt part.** The overlay is the commodity. If the months go to the overlay again, the project ends as a weaker driver.js.
- **One maintainer, five streams** (spec, overlay, injection, skills, docs). The plan removes one stream at each gate: one injection path, States frozen, one spec format.
- **Small samples.** No gate here is a proof. Each gate is a rule for when to spend the next 10 hours.
- **Employer clearance** can stop the release and the example result. Ask early.
- **Estimates** assume agents write the code and the user reviews. Human review time is the real limit, in the product and in this plan.

---

## Summary

1. Hours 1 to 2: decisions, `npm test`, preflight on the work app. This is the most valuable step in the plan.
2. Engine work is capped at 7 hours: route parameters in `match`, the origin blockers that the preflight shows (or the launcher if there are 2 or more), a minimal `check`.
3. 13 hours go to content, human review, rehearsal, one measured demo with a baseline, and the result record.
4. Privacy for 0 hours: share the plain app window, keep the DemoTime window on the second screen.
5. After the first use: 3 demos and a second presenter decide between build, publish the notes workflow, and stop.
6. If build: the truth pipeline first (`check`, status with revision, 3 skills), then one injection path (CDP launcher preferred), then `checkJs` and the split, then rename and release.
7. Stop rules are fixed in advance. The strongest one: 4 weeks without voluntary use.
