# DemoTime: YAML 1.2 for spec files

- Date: 25 December 2026
- Repo: `/Users/strdr4605/P/OSS/demotime` (read only; no project file was changed)
- Inputs: `docs/goal.md`, `docs/plan.md`, `README.md`, `docs/research/`, `/tmp/sc-demotime-cli-design.md`
- Tested in a scratch folder, Node v26.15.1: `yaml` 2.9.1, `js-yaml` 5.6.1, `ajv` 8.20.0, `@exodus/schemasafe` 1.3.0
- Not verified: behaviour of `jj` with Git hooks; the editor behaviour of `yaml-language-server`; the hour estimates.

## 0. Answer

1. **Job A:** No past session contains a decision to change the spec files from JSON to YAML. The first mention is the request of today (25 December 2026, 15:42 UTC). The only format decision on record says: keep JSON until reviewers complain.
2. **Job B:** Do not change the engine to YAML before demo 2 (8 January 2027). The 7-hour engine cap has no free hours for it.
3. If you want YAML for the human review (plan task 8), use a compile step that is a dev tool only: YAML source, `yaml` as a devDependency, JSON output for the proxy. Cost: 0.5 to 1 hour. The proxy and the bar do not change. The rule "no runtime dependencies" stays true.
4. The strongest technical finding: in YAML, `selector: #add` gives `null`, because `#` starts a comment. Each id selector must have quotes. A YAML spec without a schema check is less safe than the JSON spec of today.
5. The tools that keep `.demotime/` current (schema, evidence check, drift check, selector test, skills) do not depend on the file format. Build them first. They give more value per hour than the format change.

## 1. Job A: references in past sessions

### 1.1 Search

- Folders: `~/.pi/agent/sessions` (44 project folders), `~/.claude/projects` (94 project folders), `~/.claude/history.jsonl`, repo docs, `/tmp/sc-demotime-*.md`.
- Method: a script read each `.jsonl`, `.json`, `.txt` and `.md` file. It kept each `yaml` or `yml` word that is in a DemoTime session, or within 1,500 characters of `demotime`, `demo time` or `.demotime`. A second pass searched the DemoTime sessions for `front matter`, `json5`, `jsonc`, `toml`, `spec format`, `config format`, `JSON Schema`.
- The session of this report was excluded.

### 1.2 Hits

| # | File | Date (UTC) | Quote | Result |
|---|---|---|---|---|
| 1 | `~/.pi/agent/sessions/--Users-strdr4605-P-OSS-demotime--/2026-12-25T14-57-18-245Z_01a2adb4-d1a4-75d3-ae66-f5b524e93a7d.jsonl`, line 157 | 2026-12-25 15:42:52 | User: "while the cli design orch is working, let's spawn a second orch sc claude fable the will find any reference in sessions that we had about maybe switch our config files from .json to yaml v1.2. and later research how will make sure the can lint, test, compile those config files to make sure the .demotime folder stays up to date with all changes in the project" | This is the request for this report. It is the first mention. No decision. |
| 2 | `~/.pi/agent/sessions/--Users-strdr4605-P-OSS-demotime--/2026-11-28T20-46-45-444Z_01a223e9-0cc3-705e-80f4-c09512928f6c.jsonl`, line 53 | 2026-11-28 20:57:13 | Tool result about the VS Code extension Demo Time: "This action creates a `.demo` folder in your workspace containing either a `demo.json` or `demo.yaml` file, depending on your chosen format." | Mention only. It is about another product (the name collision). It shows that a similar tool accepts both formats. |
| 3 | `docs/research/2026-12-25-plan-fable.md:227` (also in the pi session of hit 1, line 124) | 2026-12-25 | "**Spec format.** Freeze as v1 before the release, with a `"version": 1` key. Open question to answer with evidence from B3: JSON is easy for agents and hard for human review. If reviewers complain, consider Markdown with front matter as the source. Do not change it before the complaints exist." | The only format decision on record: keep JSON; change only after reviewer complaints; the named alternative is Markdown with front matter, not YAML. |
| 4 | `/tmp/sc-demotime-cli-design.md`, section 7, row 3 (also pi session of hit 1, line 164) | 2026-12-25 15:43 | "Config format \| `.demotime/config.json` only. No JS config." | A proposal of the CLI design worker for the config file. It assumes JSON. Not yet accepted by the user. |
| 5 | `docs/research/2026-12-25-plan-opus.md:249` | 2026-12-25 | "**Schema.** A JSON Schema for the screen files. Editors, agents and `check` use the same file." | Long-plan item. It assumes JSON, but a JSON Schema also validates YAML (see 3.2). |
| 6 | `docs/research/demotime.md:56` | before 2026-11-28 | "The exact architecture and specification format are open for discussion." | The original idea left the format open. |

All other `yaml` and `yml` matches are noise: `.github/workflows/test.yml`, a `yaml` code fence for a CI example, and the text of an unrelated skill. `~/.claude/history.jsonl` has no match. No other project folder has a match.

### 1.3 Conclusion

There is no earlier discussion and no earlier decision about YAML. If you remember one, it was not in these 3 histories (possible places: a chat in a browser, a voice note, another computer).

## 2. Facts about the present format

| Fact | Source |
|---|---|
| The proxy reads `screens/<name>.json` and sends the bytes without a parse. | `src/proxy.js:170`, `src/proxy.js:177` |
| The screen list is each file that ends with `.json`. | `src/proxy.js:186-187` |
| The bar gets `/__demotime/screens.json` and `/__demotime/screens/<name>.json`. | `src/bar.js:440`, `src/bar.js:444` |
| The cross-reference rules are pure functions that Node can import. | `checkTours` at `src/onboarding.js:12`, `checkStates` at `src/states.js:24` |
| Spec files: 4 in the sandbox, 7 in the test fixtures. Total 20,981 bytes. | `sandbox/*/.demotime/screens/`, `test/fixture/screens/` |
| Test files that name spec JSON files: 4 (`test/proxy.test.js` has 11 lines, the other 3 have 1 line each). | `grep` |
| `package.json` has no `dependencies`. The only devDependency is `playwright-core` 1.63.0. | `package.json` |
| Node 22 to 26 have no YAML parser. `require('node:yaml')` gives `ERR_UNKNOWN_BUILTIN_MODULE`. | Test on Node v26.15.1 |
| `JSON.parse` accepts a duplicate key and keeps the last value. | Test: `{"a":1,"a":2}` gives `{"a":2}` |

## 3. Job B: research

### 3.1 YAML 1.2 strict parse in Node

| Library | Version | Dependencies | License | YAML version | Notes |
|---|---|---|---|---|---|
| `yaml` (eemeli) | 2.9.1 | none | ISC | 1.2 is the default; 1.1 is an option | 1.2 MB on disk. Errors have a code, a line and a column. `strict` and `uniqueKeys` are on by default. The `Document` API changes one value and keeps the comments (tested). |
| `js-yaml` | 5.6.1 | `argparse` | MIT | 1.2 | 1.6 MB. No API that keeps comments. |
| Own subset parser | - | none | - | A subset of 1.2 | About 250 lines (estimate). See option D in section 4. |

Test results with `yaml` 2.9.1, options `{ version: '1.2', strict: true, uniqueKeys: true }`. `js-yaml` gave the same value in each row except the last one.

| Input | Result | Risk for DemoTime |
|---|---|---|
| `selector: #add` | `null` | **High.** Almost every sandbox selector starts with `#`. No parse error. |
| `selector: [data-testid=save]` | the list `["data-testid=save"]` | High. An attribute selector becomes a list. |
| `selector: *` | error `BAD_ALIAS` | Found by the parser. |
| `selector: .item:first-child .delete` | correct string | None. |
| `selector: role=button[name="Back"]` | correct string | None. |
| `match: /items/:id` | correct string | None. |
| `evidence: [server.js:88, server.js:112]` | correct list of strings | None. |
| `does: Opens: the form` | error `BLOCK_AS_IMPLICIT_KEY` | Found by the parser. A sentence with `: ` needs quotes. |
| `text: @admin only`, `text: > 3 items`, `text: - none` | error | Found by the parser. |
| `text: !important` | `""` in `yaml`, error in `js-yaml` | Medium. The 2 parsers do not agree. |
| `short: 12`, `short: 012`, `short: 1e3`, `short: 0o17` | numbers 12, 12, 1000, 15 | Medium. A label of digits becomes a number. |
| `short: 1.10` | `1.1` | Medium. A version text loses a digit. |
| `text: null`, `text: ~` | `null` | Low. |
| `title: no`, `when: yes`, `when: 2027-01-05` | strings | None. YAML 1.2 removed the `yes`/`no` booleans and the dates of YAML 1.1. |
| duplicate key | error `DUPLICATE_KEY` | Better than JSON. |
| tab as indentation | error `TAB_AS_INDENT` | Found by the parser. |
| 2 documents in 1 file | error `MULTIPLE_DOCS` | Found by `parseDocument`. |
| anchor and alias (`&x`, `*x`), tag (`!!str`) | accepted | The parser permits them. `check` must forbid them (`YAML.visit` finds them; tested). |

Conclusions:

- Use the YAML 1.2 core schema. The `json` schema of `yaml` 2.9.1 rejected each test file that has a key without quotes, also `a: "hello"`. It is not usable.
- The `failsafe` schema makes each scalar a string. Then `press: true` and `hide: true` are strings. It is not usable without a change of the bar.
- The parser alone is not sufficient. The 2 high risks give a valid document with a wrong value. Only a type check finds them: `selector` must be a string that is not empty.
- Rule for people and agents: put double quotes around each `selector`, each `short`, and each text that has `: `, ` #`, or starts with one of ``# [ { * & ! @ > | - ` % ' "``.

### 3.2 JSON Schema and "YAML schema"

The words "YAML schema" have 2 meanings. Keep them apart.

| Meaning | What it is | Recommendation |
|---|---|---|
| Schema of the YAML specification | The rule that gives a type to a scalar without quotes: failsafe, JSON, core. | Core, YAML 1.2, set in code. Not a choice for the spec writer. |
| Schema that validates the content | There is no YAML schema language in common use. Tools validate the parsed data with JSON Schema. | One file, `schema/screen.schema.json`. It validates the JSON files and the YAML files. |

- Editors: `yaml-language-server` (the Red Hat YAML extension of VS Code, and its ports) reads a JSON Schema from the first line of the file: `# yaml-language-server: $schema=<path or URL>`. Not tested here.
- Thus the plan item "JSON Schema for the screen files" (`plan-opus.md:249`) does not change with YAML.
- JSON Schema cannot express the cross-reference rules: a tour step key must be an annotation key, a role must be in `roles`, a step can name another screen. Those rules stay in code (`checkTours`, `checkStates`).
- Runtime validation: keep the CLI design (section 3.1): about 80 lines of plain rules, no Ajv at runtime. A unit test runs the same files through the schema with a devDependency. `@exodus/schemasafe` 1.3.0 has no dependencies (164 KB). `ajv` 8.20.0 has 4.

### 3.3 Compile step

Two designs are possible.

| Design | How | For | Against |
|---|---|---|---|
| 1. Parse on request | The proxy reads `screens/<name>.yaml`, parses it, and sends JSON at the same URL `/__demotime/screens/<name>.json`. | No generated file. No stale output. The bar does not change. Parse time is 0.8 ms for the largest sandbox file (measured). | The proxy needs a parser at runtime: a dependency, or own code. |
| 2. Compile to a file | A dev command reads YAML and writes `screens/<name>.json`. The proxy does not change. | No runtime dependency. Works today. | 2 files for each screen. The JSON can be stale. |

Rules for design 2, so that the output is deterministic:

1. Output = `JSON.stringify(model, null, 2)` + one `\n`. Line ends are LF.
2. Keep the key order of the source. The order of `tours` and of `annotations` has a meaning in the bar.
3. Write no time, no host name, no absolute path.
4. Do not commit the JSON output. Add it to `.gitignore`. Run the compile step before the proxy starts (an npm `pre` script). Then a stale file cannot occur.
5. If the output must be in Git, CI runs the compile step and then `git diff --exit-code`.

Recommendation: design 2 for the short plan (if you want YAML now). Design 1 after the decision of section 4.

### 3.4 Drift detection: keep `.demotime/` current

There are 2 directions. Most designs cover only the first one.

**Direction 1: a note cites code, and that code changed.**

| Level | Command or method | Finds | Limit |
|---|---|---|---|
| File | `git log --oneline <revision>..HEAD -- <file>` (CLI design rule `evidence/drift`) | Any change of a cited file | Many false flags: a change at line 400 flags a note about line 88. |
| Lines | `git log -L<a>,<b>:<file> <revision>..HEAD`, or the hunks of `git diff -U0 <revision> HEAD -- <file>` | A change of the cited lines. A hunk above the lines gives the new line numbers. | Needs the recorded commit. Both commands ran correctly in this repo. |
| Content hash | A lock file `.demotime/lock.json`: for each evidence entry, the SHA-256 of the cited lines (space at line ends removed). `check` compares. | A change of the cited text, without Git history. If the same text is at other lines, `check --fix` writes the new line numbers. | One more file. A person must accept the new hash after a review. |

- The recorded commit can disappear. A squash merge, a rebase or a `jj` rewrite makes a new commit ID. This repo has a `.jj` folder. Test for it: `git cat-file -e <revision>^{commit}`. If it fails, report `revision/unknown`; do not report "no drift".
- Thus the content hash is the primary check. The commit is the review stamp for people: "reviewed by X at commit Y".
- Three results, not two: `evidence/changed` (cited lines changed: error, the status goes back to `needs-confirmation`), `evidence/moved` (same text, other lines: `--fix` corrects it), `evidence/file-changed` (other lines of the file changed: note only).
- Honest label, as the CLI design says: the check proves that the reference is current. It does not prove that the sentence is true.

**Direction 2: the project changed, and no note cites that code.**

| Check | How | Cost |
|---|---|---|
| Changed files that a note cites | `check --since <base>` lists each note whose evidence file is in `git diff --name-only <base>...HEAD`. This is the work list for the update skill. | Low |
| Watched paths | The config has `watch: ["src/pages/**"]`. CI fails when a pull request changes a watched path and does not change `.demotime/`. A commit trailer `DemoTime: no-change` turns the rule off for that change. | Low |
| Pages without a screen file | `demotime test` records each URL path that matches no `match`. | Medium; needs the running app |
| Elements without a note | The headless run counts buttons, links and fields that have no annotation. A number, not an error. | Medium |

- No tool can prove that the notes are complete. The council number applies: 63.2 percent of AI pull requests change code and no docs (`docs/research/demotime-council.md:101`). The watched-path rule is the cheap gate for that.

### 3.5 Selector check in a headless browser

- The plan cuts it from the short plan (`plan-fable.md:143`: it needs a login flow; the bar already shows "unresolved"). Plan task 7 says the trial notes have no selectors. Cost in the short plan: 0 hours.
- For the long plan (CLI design, `demotime test`):
  1. Use the resolver of the bar on the page, through the proxy. Do not use a Playwright locator. Two resolvers give two answers, mainly for `role=` selectors.
  2. Assert that the count is exactly 1. The README says "exactly one"; the bar takes the first match (`docs/plan.md`, open risk 5).
  3. A route with a parameter needs an `example` path in the spec.
  4. Login: a setup script or a saved storage state.
  5. An element that only shows in a state is "hidden", not "missing".
- A static check in Node can only test that brackets and quotes are balanced. A real syntax check needs `document.querySelector` in the browser.

### 3.6 CI and hooks

| Place | Step | Note |
|---|---|---|
| This repo, `.github/workflows/test.yml` | `node src/cli.js check --specs sandbox/node/.demotime` and the same for `react` | After `check` exists. |
| App repo, CI | `npx demotime check --since origin/main --max-warnings 0` | Static. No browser. |
| App repo, CI | `demotime test` | Only when CI can start the app and log in. |
| Git `pre-commit` | `demotime check` | `jj` does not run Git hooks (not verified here). Do not rely on a hook. |
| Agent hook | A `Stop` hook of Claude Code, or the same in pi: when the turn changed a watched path or `.demotime/`, run `demotime check --json` and give the result to the agent. | This is the gate that works with `jj` and before a commit. |
| Format | `check --fix` writes the canonical form. Prettier formats YAML, but it is one more devDependency. `yamllint` is a Python tool: do not add it. | - |

Lint rules that only YAML needs (add to the rule table of the CLI design, section 3.2):

| ID | Level | Rule |
|---|---|---|
| `yaml/parse` | error | The file is valid YAML 1.2, one document. Replaces `json/parse`. |
| `yaml/feature` | error | No anchor, alias, tag, merge key or directive. |
| `yaml/type` | error | A value that must be a string is not a string. The message says: "put double quotes around the value". Finds `selector: #add` and `short: 12`. |
| `yaml/quote` | warn | A `selector` or `short` scalar has no quotes. |

### 3.7 Agent skills

Three skills, as in the long plan: draft, update, review list. The format changes little; the contract is the important part.

1. The skill edits the file, runs `demotime check --json`, and repeats until exit code 0. The CLI is the judge, not the model.
2. The skill never writes `verified`. Only the human review sets it (plan task 8). The skill writes `needs-confirmation` or "unknown".
3. The update skill starts from the output of `check --since <base>`, not from a full read of the repo.
4. For YAML, the skill text has one format rule: "put double quotes around each string value". Then the output is JSON without braces and commas, and the hazards of 3.1 cannot occur.
5. A skill that changes one value in a YAML file can use a text edit. A tool that changes values (`check --fix`) must use the `Document` API so that comments stay.

### 3.8 YAML 1.2 and JSON: for and against

| Topic | JSON (today) | YAML 1.2 |
|---|---|---|
| Parser in Node | Built in. | None. A dependency or own code. |
| Comments | Not possible. | Possible. A reviewer can write "why" beside a claim. |
| Long text, text on many lines | One line with `\n`. | Block scalars `\|` and `>`. |
| Noise for a reader | Quotes, commas, braces. | Less. Measured: 1,121 lines of formatted JSON become 774 lines of YAML (31 percent fewer) for the 11 files. |
| Dense rows | Possible. The node sandbox file is 73 lines by hand, one annotation on one line. | The same file is 158 lines in block style. A dense row needs flow style, which is JSON again. |
| Wrong value without an error | Rare (duplicate key). | `#` selectors, `[...]` selectors, labels of digits. A type check is necessary. |
| Diff in a review | A comma change touches 2 lines. | One line for one change. An indentation error moves a block silently. |
| Hand-written | Slow, many syntax errors, but each error is loud. | Fast. Errors can be silent without `check`. |
| Agent-written | The safest format for a model. `JSON.parse` is the full test. | Good with the rule "quote each string". Without the rule, the `#` selector error is probable. |
| Editor help | `$schema` key. | Comment line for `yaml-language-server`. |
| Change one value by a tool | Parse and write: easy, no comments to lose. | Needs an API that keeps comments (`yaml` has one). |
| Rule "no runtime dependencies" | Kept. | At risk. See section 4. |

Other formats: Markdown with front matter (named in `plan-fable.md:227`) is good for long notes and needs a YAML parser also. JSON5 and JSONC give comments, and also need a parser that Node does not have.

### 3.9 Migration cost from the sandbox JSON files

- The conversion is mechanical. A script converted the 11 files with `YAML.stringify`. `yaml` and `js-yaml` each parsed the result back to the same data as the JSON (deep equality, 11 of 11).
- Size: 20,981 bytes of JSON become 17,661 bytes of YAML.
- The converter put double quotes around each `#` selector. No manual correction was necessary.
- Engine changes for design 1 (parse on request): `src/proxy.js:170` (URL stays `.json`), `src/proxy.js:177` (read, parse, `JSON.stringify`, and a 500 answer with line and column), `src/proxy.js:186-187` (list `.yaml`; decide what occurs when both `x.json` and `x.yaml` exist: error). `src/bar.js` does not change.
- Tests: `test/proxy.test.js` (11 lines name JSON files), `test/e2e-stack.js:53` (reads a sandbox spec with `JSON.parse`), `test/sandbox.test.js`, `test/e2e-onboarding.test.js`. Docs: the "Spec format" part of `README.md` (lines 137 to 206).

| Part | Hours (estimate) |
|---|---:|
| Convert 11 files, with a script | 0.25 |
| Proxy change and its tests | 0.75 |
| README "Spec format" | 0.5 |
| Parser: see section 4 | 0 to 4.5 |
| Total without the parser | 1.5 |

## 4. Options and the 20-hour budget

Budget facts from `docs/plan.md`: 20 hours, hard cap of 7 hours for engine code. Task 4 (1.5 h), task 5 (cap 3.5 h) and task 6 (0 to 3.5 h) use 5.0 to 8.5 of the 7 hours. The CLI design asks for a 2.5-hour slice from the same free hours. Thus a format change has free hours only if tasks 5 and 6 cost almost nothing.

| Option | What | Hours | Rule "no runtime dependencies" | When |
|---|---|---:|---|---|
| A | Stay with JSON. | 0 | Kept | Default for the short plan |
| B | YAML source for the new trial notes only. A 25-line dev script with `yaml` as a devDependency writes the JSON that the proxy reads. The sandbox and the fixtures stay JSON. | 0.5 to 1 | Kept (`playwright-core` is a devDependency in the same way) | Short plan, only if you want YAML for the review of task 8 |
| C | The proxy parses YAML with `yaml` as the one dependency. | 2 | **Broken.** One package, no transitive packages, ISC. | Month 2 or 3 |
| D | The proxy parses a documented subset of YAML 1.2 with own code: block maps, block lists, flow lists of scalars, plain and quoted scalars, `\|` and `>`, comments. All other syntax is an error. A test compares it with `yaml` (devDependency) on each spec file and on a list of bad inputs. | 5 to 6 | Kept | Month 2 or 3 |
| E | Copy the `yaml` package into the repo. | 2 | Kept in words only. 1.2 MB of code with no update path. | Not recommended |

Recommendation:

1. **Short plan: option A.** Take option B only if the reviewer of task 8 must read the notes as text. Then record the review minutes; that number is the evidence for the format decision. Use the hours of the reserve (1.0 h), not the engine cap.
2. **First build the checks that do not depend on the format:** the static `check` of the CLI design (1.5 h in the short plan if hours are free), then at month 2 the schema, the content hash, `check --since` and the watched-path rule.
3. **Month 2 or 3, before the spec v1 freeze:** decide C or D with the data of the trial. If the rule "no runtime dependencies" is absolute, take D: the subset is also the lint rule set, because it has no anchors and no tags by construction. If one dependency without transitive packages is acceptable, take C and save 3 to 4 hours.
4. Accept `.json` and `.yaml` during one minor version, then remove `.json`. Do not keep 2 formats: the plan removes maintenance streams, it does not add them.
5. A format change after the v1 freeze costs a major version. Thus the decision has a deadline: month 3.

## 5. Decisions for the user

| # | Decision | Proposed |
|---|---|---|
| 1 | Change format before demo 2? | No (option A). Option B if the review needs it. |
| 2 | Is "no runtime dependencies" absolute for the CLI, or only for the browser files? | You decide. It selects C or D. |
| 3 | Does the config file (`.demotime/config.json` in the CLI design) follow the spec format? | Yes. One format for the folder. |
| 4 | Primary drift check | Content hash in `.demotime/lock.json`; the commit is the review stamp. |
| 5 | Add the rules `yaml/*` and the watched-path rule to the CLI design | Yes, when the format changes. The watched-path rule is useful with JSON also. |
