# DemoTime council: results and validation plan

**Decision (28 November 2026): Validate the presenter handoff. Do not spend several weeks building a framework yet.** The follow-up rating was **7/10** for practical usefulness, open-source contribution, and professional recognition. This was a judgment, not evidence of demand.

## Results

GPT‑6.2‑Astra, MiniMax M3.1 Flash, and Claude Opus 5.5 each gave an independent review, then responded to both peer reviews in one anonymized rebuttal round. The full reviews and rebuttals are below.

- **Agreement:** The useful idea is to help people explain software they did not implement. Tours and annotations already exist. The key risk is a plausible but incorrect explanation. A matching UI element or a working source link does not prove the explanation.
- **Disagreement:** GPT and Claude would test contextual lookup if reviewed notes help but take too long to search. MiniMax would keep the first public release to a skill, template, and write-up even if a private overlay trial succeeds.
- **Open questions:** Can independent review keep the notes accurate without canceling the time savings? Does context make answers easier to find than search does? Will another presenter use it again?
- **Prior art:** [VS Code Demo Time](https://github.com/estruyf/vscode-demo-time) overlaps in name and audience; choose a different public name. [Agentation](https://github.com/benjitaylor/agentation) sends UI feedback to agents, the reverse direction. [Driver.js](https://driverjs.com/) already offers tours and highlights. [DoGBench](https://dogbench.ai/paper) does not predict accuracy for this use case. The review was not a full market survey.

## Validation plan

1. **Run two demos across four comparable feature flows in one real web app.** Work with a product designer as a collaborator, not as a separate product audience. Include a presenter who did not implement the feature.
2. **Prepare private notes.** Have agents draft short notes with sources, known limits, and explicit unknowns. Have another person check the claims against the configured demo environment and its exact revision. Use a presenter-only screen. Check an attendee-view rehearsal recording for leaks.
3. **Compare notes with ordinary preparation.** Ask a colleague to prepare three realistic, unseen questions per flow. Alternate the two conditions across comparable flows. Reverse their order in the second demo.
4. **Record results and costs.** Count timely correct answers, unanswered questions, confident errors, and lookup delays. Track total human time for preparation, review, and updates. Change one relevant behavior and check how much work it takes to correct the notes.
5. **Decide what to build.** Pause and correct any confident error or leak. Stop or revise if notes do not improve timely answers or if they increase total human work. If notes help but answers are hard to find, compare contextual lookup with searchable notes using the same content and fresh matched questions. If search suffices, publish the workflow and evidence instead of building a framework. Two demos can justify the next experiment, not prove broad demand or safety.

## Conditional prototype: browser-first, no extension

If lookup earns a trial, use a standalone CLI to open an already-running app in a Playwright-controlled browser. Load versioned specs from the app repo or a separate location. Inject element selection and highlights only in the dedicated browser session. Match elements by accessible role and name or by test ID. Display private explanations in a separate presenter window, not on the shared app screen.

```sh
demotime open http://localhost:3000 --specs ./demos
```

This command is proposed, not implemented. No browser extension, app imports, proxy, or dev-server management. Check browser installation, login, and injection compatibility before relying on it. Keep design editing out of the trial. Later, the same notes model could attach explanations to OpenAPI operation IDs or to test IDs and scenarios. Do not build those adapters for V1.

Before broader tooling, look for voluntary repeat use by another presenter. Publish a sanitized example of an unexpected question answered with evidence, one deliberate abstention, and the observed maintenance cost.

## Council record

The following reviews and rebuttals are reproduced from the council session. They contain individual proposals and claims, not necessarily the final decision above.

---

### Initial review: GPT‑6.2‑Astra

**Recommendation (moderate confidence): fund two demos, not several weeks of framework development.** The promising question is “Can a lead who didn’t implement this change answer an unexpected question correctly, without making the audience wait?” That is different from “Can we put notes on a button?” A private, revision-matched answer with a source could earn repeat use. The delivery mechanisms are largely existing ones. Defer designer collaboration: turning feedback into changes is a different job, with a different user and success test.

**Verified overlap.** These are documented capabilities, not hands-on evaluations:

- [Driver.js](https://github.com/nilbuild/driver.js) already takes an ordered array of elements and popovers, supports action-driven steps, and works across frameworks. Its audience sees the tour; a tour doesn’t establish that its explanation is true or keep it private.
- [reveal.js Speaker View](https://revealjs.com/speaker-view/) puts Markdown-capable notes in a separate presenter window. The anchor is a slide, not the current app state. That difference matters only if the lead actually loses time finding the right note.
- [Agentation](https://github.com/benjitaylor/agentation) attaches feedback to live elements and gives agents Markdown with selectors and context. That is close prior art for the designer ambition. Its documented integration requires React; the information travels from reviewer to implementer, the reverse of the proposed presenter handoff.
- [Demo Time for VS Code](https://github.com/estruyf/vscode-demo-time) already targets developers scripting demos in their editor. That’s not stakeholder Q&A on a running app, but it is a direct naming and search collision. Rename before promotion.

**Assumptions and strongest objection.** Assume frequent demos, some genuinely surprising questions, permission to keep sanitized internal notes in the repo, and someone qualified to review claims. A correct selector on the correct commit can still display a false explanation: tests might show *that* a refund is blocked, not *why*, and the deployed tenant’s flags might differ. The same agent that misunderstood a requirement can confidently document its error. If checking its answer takes as long as preparing the demo, the system merely moves the work to every PR.

**Simpler alternative / smallest falsifiable test.** Spend at most one day setting up; use two upcoming demos and four comparable changed flows. In each demo alternate ordinary prep and a private, searchable Git Markdown cue sheet on different flows; reverse the order next time. For the sheet, have the implementing agent propose just the surprising rule, exception and evidence link at the demo revision. A reviewer checks behavior against code/tests and intent against a decision record; absent evidence, say “unknown.” No extension, package, production import or new selectors. Share only the app window; inspect a rehearsal recording from the attendee’s perspective. Never paste raw agent chats, customer data or secrets into notes or Git history.

Have a colleague hold back three realistic questions per flow and grade answers against the configured demo environment. Record correct answers within 20 seconds, wrong confident answers, prep **plus review** minutes, and time lost finding answers. Log actual stakeholder questions separately. Recheck one sheet after a behavior-changing PR. Continue if notes yield at least two additional timely correct answers out of six versus ordinary prep, no confident errors or leaks, and no greater total human time including the update. Small samples inform another trial, not a general effectiveness claim.

**What would justify several weeks?** If sheets pass but at least two misses were finding a known answer, trial a local presenter-only contextual lookup against the *same* sheet. Reuse existing [Playwright role/test-ID locators](https://playwright.dev/docs/locators); suppress ambiguous, missing or revision-mismatched matches. Check the intended role/flag state, not just DOM existence. Budget weeks only if lookup resolves those misses, survives two feature changes with under ten minutes’ human upkeep each, and a second lead chooses it for another demo unaided. If sheets suffice, publish the template instead. Don’t take on browser permissions, frame support and locator repair for a lookup nobody needs.

**Distribution and limits.** A sanitized before/after demo showing an unexpected question, the supporting evidence and one case where the presenter declined to guess is a stronger networking artifact than another overlay GIF. Invite three leads to try the workflow on their own branches; count repeat use and substantive conversations, not stars. Confirm employer clearance before publishing. Research was a targeted primary-source review, not a market census, privacy audit or adoption study; neither uniqueness nor demand is established.

---

### Initial review: MiniMax M3.1 Flash

# DemoTime — independent assessment (round 1)

## Recommendation and confidence

**Conditional GO on a sharply narrowed scope; NO-GO as written.** Build only the presenter-knowledge slice (explanations for a *human* presenter, anchored to the live app, in-repo). Cut "framework + designer collaboration" to a blog paragraph. Confidence: ~65% the narrow slice deserves the time; ~25% the broader framework is differentiated enough for a public launch.

Core framing: **overlay plumbing is commoditized; content truth is the hard part — and that is the part with bad measured reliability.**

## Assumptions (unverified)

1. Demos are locally-run web apps the author controls, so "no production runtime dependency" is achievable.
2. The knowledge gap is real and recurring (n=1 self-report; frequency unknown).
3. The employer permits publishing a tool used at work; stakeholders tolerate an overlay.
4. Value accrues mostly at demo time, so payback on weeks of work is thin unless the artifact is reused (onboarding, QA, PRD).

## Prior art (verified) and what is actually novel

- **Agentation** ([repo](https://github.com/benjitaylor/agentation), 5.5k★, 2026-01, PolyForm Shield — not OSI): click element → note → agent, local, MCP server. Feedback *to* an agent, not explanations *for* a human.
- **stagewise** ([repo](https://github.com/stagewise-io/stagewise), 6.8k★, AGPL): DOM context selector → agent context.
- **react-grab** ([repo](https://github.com/aidenybai/react-grab), 7.7k★, MIT): element → file:line → agent.
- **Playwright MCP** ([repo](https://github.com/microsoft/playwright-mcp), 40k★): aria snapshot with stable element refs — already a de-facto element addressing scheme.
- **Storybook** ([agentic setup](https://storybook.js.org/docs/ai/setup), 91k★): living documentation, agent-generated stories tagged `ai-generated`, MCP manifests. Not overlaid on the real app; no demo story.
- **LocatorJS / click-to-source**: element→source anchoring solved. **adr-tools / MADR / log4brains**: versioned decisions solved. **DeepWiki / CodeWiki**: agent-generated repo knowledge, repo- not screen-level.
- **Appcues / UserGuiding**: element-targeted tours (commercial, end-user, not engineering context).
- **Onlook** (28k★), **Figma Make**, **Google Stitch**: "canvas is the app" — occupied ground.
- **Hypothesis** (W3C Web Annotation): DOM-anchored notes (research use).

GitHub name search: 253 repos match "demotime", top 39★ (2020); no incumbent with this name or idea.

**Novelty verdict:** the novel core is narrow — explanations aimed at a human, anchored to live UI, generated by the agents that wrote the code. The rest is recombined machinery: **useful packaging, not novelty**. Acceptable for recognition goals, but position it honestly and keep it a wedge, not a framework.

## Strongest objection

A wrong explanation delivered live to a stakeholder is **worse than no overlay** — it burns presenter credibility and trust in the repo. Accuracy is not solved:

- **DoGBench** ([dogbench.ai/paper](https://dogbench.ai/paper)): best agent lane **47.3/100**; **36.6%** of patches contain technical inaccuracy, **45.5%** a task-completion gap, 13.3% cross-surface inconsistency.
- **arXiv 2610.27381** (APSEC 2026): **63.2%** of AI PRs change code without touching docs; drift compounds (24% vs 48% re-documented within 90 days).

The risk is inverted from the framing: not "docs get stale" but "the demo surface confidently lies." Cheap publishing amplifies it.

## Simpler alternative (no new code, ~2 days)

Chrome DevTools + **react-grab** or **Playwright MCP** for anchoring; one Markdown file per feature, agent-drafted and reviewed; **adr-tools/log4brains** for decisions; **Playwright trace viewer** for walkthroughs; a ~100-line injected overlay; **Hypothesis** as stopgap. Cost: hours. If this shows no value, weeks of framework will not either.

## Value, reliability, effort, privacy, distribution

- **Reliability:** poor-to-moderate for agent-written prose. Mitigate by requiring file:line/ADR citations per annotation.
- **Effort:** the deliverable is five products (spec, overlay, install tooling, agent skills, workflow integration) = five maintenance streams for one maintainer. One spec + one overlay + one skill = three.
- **Demo privacy:** keep it dev-only; if annotations enter production bundles, internal notes ("hack for contract with customer X") leak to users and auditors — needs build-time exclusion + visibility flag. Local-first/no-telemetry is a real differentiator (LogRocket/Datadog RUM are the cautionary class); make it auditable.
- **Distribution:** the bar is brutal — mattpocock/skills 334k★, caveman 120k★, Storybook 91k★, playwright-mcp 40k★, Agentation 5.5k★. A framework without a hook (skills.sh / MCP server / one beloved single file) lands in the low hundreds. Realistic path: **one small sharp tool + a good blog post**.

## Measurable go/no-go (cap at 3 weeks, narrow scope)

**GO** after 3 real stakeholder demos if: ≥60% of stakeholder questions answered from the overlay without code access; **≤2 of 20** annotations factually wrong at demo time; prep time measurably reduced. **NO-GO** if wrong-at-demo rate >15% or prep time not reduced. **Publish** only if ≥2 external users install it.

## Smallest falsifiable dogfood experiment (1 week, no framework)

Take the 3 features demoed most recently. One Markdown file each (business rules, edge cases, known limitations, linked ADRs); anchor by CSS selector + text; the existing agent drafts from diff/tests/ADRs; author reviews. ~100-line injected overlay. A **non-author colleague** presents one demo using only the overlay. Record: questions answered without code, wrong-at-demo annotations, prep minutes saved. Falsifiable: if the colleague cannot answer stakeholder questions, or ≥15% of annotations are wrong, stop.

## Evidence that would change my recommendation

- ≥20 annotations audited against code at ≥95% accuracy after agent generation + review.
- A demo where an annotation answered a question that would otherwise have exposed the presenter.
- Reuse beyond demos (onboarding, QA, PR descriptions) — that would justify a real framework.

## Limitations of research

Primary pages fetched directly (Storybook AI docs, DoGBench paper, arXiv abstract; GitHub API for stars/licenses/dates, snapshot 2026-11-28). No peer outputs read, nothing installed, author's repo not inspected. Commercial products assessed from public docs only. Stakeholders were not interviewed, so gap frequency/severity remain assumptions; several "AI demo generator" repos found looked low-quality (~0–5★) and were not weighted.

---

### Initial review: Claude Opus 5.5

# DemoTime: independent assessment (member C)

## Recommendation and confidence

**No-go for a several-week framework now. Go for a 2-week falsifiable experiment.** Confidence: medium (about 65%).

The presenter knowledge gap is real. But the overlay is not the bottleneck. The bottleneck is accurate, short, reviewed feature knowledge. A Markdown "demo brief" can deliver it without an overlay. Build the overlay only if the experiment shows that UI location adds measurable value.

Keep designer collaboration out of scope. That space is crowded and fast-moving. It dilutes the one differentiated part.

## Assumptions

- Stakeholder questions are mostly about rules, edge cases and limitations, not layout. (Unverified.)
- Agents can extract decisions from specs, tests and transcripts accurately enough. (Unverified. Transcripts may not be kept.)
- The author presents at least 2 demos in 4 weeks.
- The work project allows dev-only scripts, test IDs and Git-stored docs.

## Prior art (overlap / difference)

- [Agentation](https://raw.githubusercontent.com/benjitaylor/agentation/main/README.md): click element in running app, add notes, MCP. Direction is human → agent. React 18+ only. README says PolyForm Shield license; a SourceForge mirror says MIT (conflict unresolved).
- [stagewise toolbar](https://docs.stagewise.io/features/dom-context-selector): dev overlay sends element DOM context to agent. Human → agent, no persistent explanations.
- [React Grab](https://cdn.jsdelivr.net/gh/aidenybai/react-grab@main/README.md): dev-only overlay, element → source context, MCP. Human → agent, React only.
- [Vercel Comments](https://vercel.com/docs/comments): threads pinned to UI on previews. Human ↔ human, hosted, not Git-native.
- [driver.js](https://github.com/kamranahmedse/driver.js): step walkthroughs with popovers on selectors. No content, no agent upkeep. Ready building block.
- [Figma Dev Mode annotations](https://www.figma.com/blog/annotations-in-dev-mode/): categorized annotations, but on the design file, not the running app.
- [Swimm Auto-sync](https://docs.swimm.io/features/keep-docs-updated-with-auto-sync): CI fails when code that docs reference changes. Anchors to code, not UI. Commercial.
- [Doc Detective](https://github.com/doc-detective/doc-detective): runs documented steps against live UI, catches UI drift. Verifies docs; does not render them on the app.
- [Serenity BDD living docs](https://serenity-bdd.github.io/docs/reporting/living_documentation) and [ruledoc](https://github.com/fmekkaoui/ruledoc): requirements/business rules as generated docs. No UI overlay.

**Novelty versus packaging.** I found no tool that renders agent-maintained, Git-stored explanations on a running app for a human presenter. The agent → human direction is the real differentiator. All technical parts exist: overlay (driver.js), anchors (test IDs / Playwright locators), drift checks (Swimm / Doc Detective pattern). DemoTime is useful packaging plus a new framing, not new technology.

## Value, reliability, maintenance, privacy, distribution

- **Value:** High only if notes are correct. A wrong note said live costs more trust than "I'll check and reply".
- **Drift:** Main risk. Each claim must cite a test or file. Each UI anchor must resolve in an E2E run, else CI fails. Without these checks, notes drift silently.
- **Maintenance:** A framework-independent overlay needs injection (extension, bookmarklet or dev script), selectors, SPA routing, shadow DOM. That is the multi-week cost, and it does not help answer questions.
- **Demo privacy:** An in-page overlay shows on the shared screen, with internal limitations, debt or customer names. Use a presenter-only second window, not hover popovers on the shared tab.
- **Distribution:** The "AI dev toolbar" category is crowded and funded (stagewise is YC-backed). Recognition is more likely from a strong blog post on "agent → human handoff for demos" plus a small skill repo. A full framework has a high adoption barrier.

## Strongest objection

The presenter does not need knowledge *on the element*. They need it *before and beside* the demo. A one-page brief per feature, generated at PR time and reviewed once, solves most of the problem. The overlay adds cost and privacy risk for an unmeasured benefit.

## Simpler alternative with existing tools

1. Agent skill: on each feature PR, write `demo/<feature>.md` from a fixed template: purpose, rules, edge cases, decisions with reasons, limitations, likely questions. Each claim links to a test or file.
2. CI script: links resolve; if cited files changed, flag the brief as stale.
3. Walkthrough: reuse the Playwright E2E spec as click path. Optional driver.js tour from the same `data-testid` values.
4. During demo: brief on a second screen.

## Evidence that would change my recommendation

- Toward go: logs show many element-specific questions ("why is this disabled?") and slow look-up in Markdown. Or 3+ external teams ask for an overlay after the blog post.
- Toward full no-go: reviewed briefs still have >10% wrong claims, or the author does not open them during demos.
- Toward "contribute instead": an existing tool adds an agent → human explanation mode.

## Smallest falsifiable dogfood experiment (2 weeks, 2–3 demos)

Build skill + template + link-check script only. No overlay. Per demo, log: questions asked, questions answered from the brief, wrong or stale claims, prep time, review time per PR.

Go/no-go for building the overlay:

1. ≥70% of stakeholder questions answered from briefs.
2. ≤1 wrong claim per 20 after one human review.
3. ≤10 min human review per feature.
4. ≥30% of questions element-specific AND Markdown look-up >30 s.

Criteria 1–3 pass, 4 fails: publish skill + blog, skip the framework. All pass: build a 1-week presenter-window prototype anchored on `data-testid`. Criteria 1–2 fail: stop.

## Limitations of research

Web search and one README fetch only. Nothing installed or tested. Adoption numbers and licenses not verified. Onlook, Storybook and Pendo/WalkMe-style in-app guidance not examined in depth. Exact-match search was not exhaustive; a private or very new project may exist.

---

### Rebuttal: GPT‑6.2‑Astra

**What changed.** I would move peer 1’s non-author presenter into the first trial. The author may answer from memory and mistake that for a successful handoff. I would also audit what the notes *offer*, not just what the presenter repeats: a colleague catching a false claim mid-demo is a near miss, not a success.

**Strongest objection and remaining disagreement.** As peer 2 argues, a question about a disabled button need not be answered *on* the button. A reviewed note beside the demo may be faster and safer. Peer 1’s overlay-only trial could show the handoff works but cannot tell which part helped. Conversely, peer 2’s percentage of element-specific questions is not evidence that navigation is slow. I would build neither an overlay nor CI until a failure calls for it.

**Evidence limits.** The claim of no naming incumbent overlooks [Demo Time for VS Code](https://github.com/estruyf/vscode-demo-time), a different product aimed at demo presenters. Neither a name search nor adjacent projects’ star counts establish novelty or forecast adoption. Even if the cited benchmark figures are exact, errors in generated documentation patches do not estimate error rates in short, reviewed demo briefs; a PR not editing docs need not cause drift. A resolving locator, link or snapshot reference establishes reachability in the tested state, not durable identity or factual truth. Verify behavior against the deployed revision, role and flags; verify *why* against an approved decision or owner. Otherwise say “unknown.”

**Final call: two demos, not several weeks.** Give a non-author lead private, searchable, reviewed notes for two of four comparable flows, ordinary prep for the others; reverse condition order on demo two. Use three held-back, independently graded questions per flow and log spontaneous questions separately. Count timely correct answers (within 20 seconds), abstentions, errors, and all drafting, review and update minutes. Check the audience recording for leaks; re-audit after one relevant change. Continue only with at least two more timely correct answers out of six and no extra human time. One material falsehood in a released note, confidently wrong answer or privacy leak pauses the trial for correction and retest. Neither one nor two wrong out of twenty is a release allowance; zero observed isn’t proof of safety.

Only if two delays came from finding *existing correct text*, compare presenter-only contextual lookup against search using identical notes and fresh matched questions. Proceed beyond that prototype only if lookup removes the delays, survives two changes cheaply and a second lead reuses it voluntarily. These are pilot spending gates, not statistical estimates. Otherwise publish the sanitized notes workflow and results; skip the framework and designer tooling.

---

### Rebuttal: MiniMax M3.1 Flash

# Rebuttal (final round)

## What changed

**1. My prior-art map was incomplete, which firms up the "packaging, not novelty" verdict.** The peers added driver.js (**27.3k★, MIT** — canonical repo now under the `nilbuild` org; both cited URLs resolve), Vercel Comments, Swimm Auto-sync, Doc Detective (**140★, AGPL-3.0**; runs documented steps against live UI to catch drift). Every mechanism DemoTime needs already exists. Only the framing and the **agent → human** direction are new.

**2. Peer 1's name collision is verified:** `estruyf/vscode-demo-time` (**250★**, active) exists. Rename before promotion.

**3. Two adoptions from peer 2:** the presenter-only second window (not hover popovers on the shared tab) — it removes my privacy objection — and their gate (element-specific question rate + lookup time) as the overlay trigger.

## What disagreement remains

Peer 1 ends "if sheets suffice, publish the template"; peer 2 ends "build a 1-week prototype if criterion 4 passes." I side with publish-the-template unless the gate passes, and go further: **no overlay in the OSS v1 even then** — the overlay is an experiment on the author's own project; the public artifact is skill + template + demo narrative.

On checking: peer 2 proposes CI checks (anchors resolve, links stale); peer 1 proposes a human reviewer against code/tests + a decision record, "unknown" allowed. **Not substitutes.** Anchor resolution proves an element exists at revision R, not that the sentence is true. A stale anchor fails loudly; a false explanation fails silently in front of a stakeholder. Track anchor-resolution rate (automatable) and claim-truth rate (blind grader) apart.

## Challenges to peer claims

- **Unsupported prior art:** peer 2's `ruledoc` is a **1★** repo — too thin to count. Agentation: README says PolyForm Shield, GitHub API `NOASSERTION`; the mirror's MIT claim is not evidence.
- **Numbers:** peer 2's "≤1 wrong claim per 20" (5%) is too permissive for a live surface *and* uninformative at n=20 (1/20 spans ~0.7–26%). Peer 1's "2 of 6" is inside noise at n=6 over 4 flows. **My DoGBench citation needs the same caution:** 47.3 is a composite including abstention recall on *product docs*, not "% correct presenter notes"; 36.6% inaccuracy is a prior, not a prediction here.
- **Overlay value beyond reviewed notes:** "it felt better" is not evidence. Needs a counterfactual: same notes, order-swapped A/B, logging time-to-answer plus **prep + review** minutes. If review time exceeds minutes saved, the overlay is pure overhead.

## Strongest peer objection (peer 2's)

The presenter needs the knowledge *before and beside* the demo, not *on the element*; a one-page brief solves most of the problem, and the overlay adds cost and privacy risk for an unmeasured benefit. Peer 1's sharper variant: a correct selector can still display a false explanation.

## Final recommendation and experiment

**Notes-first, 2 weeks, overlay gated.** Build skill + template + reviewer only; run 3–4 demos with order-swapped A/B against plain Markdown notes. **Go to a 1-week presenter-window prototype only if** ≥30% of logged questions are element-specific, median lookup >30 s, ≥20 claims graded with **zero confident-wrong answers**, and total human time (prep + review) does not increase. Otherwise publish skill + template + blog post. Anchor checks are plumbing, never a truth signal.

---

### Rebuttal: Claude Opus 5.5

# DemoTime: rebuttal (member C)

## Peer claims checked (2026-11-28)

- [DoGBench](https://dogbench.ai/paper) figures are correct, but they measure user-facing documentation patches, not demo notes. Evidence by analogy only.
- [arXiv 2610.27381](https://arxiv.org/abs/2610.27381) figures are correct (63.2% of AI PRs change code without docs). They show drift without enforcement, not the accuracy of reviewed notes.
- mattpocock/skills has about 334.7k stars (verified). Caveman 120k stars and "~100-line overlay": not verified.
- [Demo Time VS Code](https://github.com/estruyf/vscode-demo-time) exists (250 stars). Rename.
- My driver.js URL now redirects to [nilbuild/driver.js](https://github.com/nilbuild/driver.js) (MIT).

## What changed

1. **Threshold.** My "≤1 wrong per 20" was too permissive. Peer 2's "≤2 of 20", with no-go only above 15%, is more permissive still. New rule: **zero confident wrong answers live**. "Unknown, I will follow up" counts as safe.
2. **Design.** I adopt peer 1's design: a colleague holds back questions, the presenter alternates normal prep and notes across flows, and answers are graded against the demo environment. My design had no baseline.
3. **Anchors versus truth.** I conflated them. A resolved selector or a cited file proves only that the anchor is correct, not that the explanation is true. A test shows *that* a refund is blocked, not *why*. Truth needs a human review against code, tests and a decision record, or the note says "unknown". My staleness check is a heuristic. It misses behavior changes in files the note does not cite.

## Remaining disagreement

- Peer 2 puts the overlay in the week-1 experiment. This confounds content value with overlay value. It also creates the shared-screen leak that peer 2 warns about.
- Peer 2's "≥60% answered" has no baseline. Its "prep time reduced" omits review and update time.

## Strongest peer objection

Peer 1: the agent that misunderstood a requirement documents its error with confidence. If review costs as much as demo prep, the work only moves to each PR. An overlay does not fix this.

## Overlay value beyond reviewed notes

Only faster look-up for element-specific questions. driver.js and Playwright specs already provide walkthrough order. That value is not shown yet.

## Final recommendation

**No-go on several weeks now. Go on a 2-demo test of reviewed notes.** Confidence: medium (about 65%).

- Use 4 flows and a private Markdown cue sheet. Share only the app window.
- A colleague holds back 3 questions per flow.
- Continue only if:
  - the notes give at least 2 more correct answers within 20 s (out of 6) than normal prep;
  - there are zero confident wrong answers and zero leaks;
  - total human time (prep, review and update) is not greater.
- Trial a presenter-only overlay on the same notes only if at least 2 misses were slow look-ups.
- If the notes alone pass, publish the template, the skill and a blog post.
