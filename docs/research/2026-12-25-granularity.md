# DemoTime: spec file granularity for large products

- Date: 25 December 2026
- Status: research and design proposal. No project file was changed. Nothing was committed.
- Inputs: 3 worker reports with exact code lines.
  - Engine: `/tmp/sc-demotime-granularity-w1.md`
  - Adopter, agent, naming, scale: `/tmp/sc-demotime-granularity-w2.md`
  - Schema, rules, check, CLI: `/tmp/sc-demotime-granularity-w3.md`
- Labels: **V** = verified in code or text. **I** = inferred (design or estimate).
- `cli:` = the workspace `../demotime-cli/`. That code is in work. Its line numbers can move.
- Limit: no test suite and no browser was run. The workers ran only pure functions (`checkTours`, `checkStates`, `numberErrors`, `checkScreen`) in memory.

## 1. Answer

1. **Use option B: many spec files for one route.** The file is the unit of ownership, review and check. The page (all files with the same `match`) is only a display group.
2. **Do not merge files.** The bar makes a union of the files of a page. Each file keeps its own namespace for annotation keys, tour IDs and state IDs.
3. **Add feature folders in month 2:** `.demotime/screens/<feature>/<page>.json`. Flat files stay valid.
4. **Reject C, D strict and E as the base.** Each of them still needs B, because many flows touch one route.
5. The engine already does most of B. The bar filters all files by `match` (`src/bar.js:540,558,573-578`, V). No code forbids 2 files with one `match` (V). The rule "one file for each path" is only in documents.
6. Existing specs need 0 content changes: 4 sandbox files and 7 fixtures (V).
7. Cost of the minimum: about 4 h. The smallest safe part is 1.75 h. The plan reserve is 1.0 h (`docs/plan.md:31-32`, V).
8. **Urgent:** plan task 3 (`src/match.js`) must give the winning **pattern**, then the bar shows **all** files with that pattern. A function that gives one winning **file** hides the sibling files.

The 3 workers agree on B. They disagree on 2 points. Section 4 gives the choice of this report, and section 11 gives the points to the owner.

## 2. The problem and the facts today

One route can have N features that are not connected. Example: `/dashboard` has billing, users and audit log. With 1 file for each route, 5 agents edit the same `annotations`, `tours` and `states` objects.

A real example is in the repo: `sandbox/react/.demotime/screens/items.json` has the page chrome (`sidebar-toggle`, `user`, `nav-items`) and the feature parts in one file of 227 lines (V).

### 2.1 How specs load (V)

| Step | Fact | Where |
|---|---|---|
| List | Flat `readdir` of `<specs>/screens`, `.json` only, no sort | `src/proxy.js:185-188` |
| List reply | `GET /__demotime/screens.json` = list of names only | `src/proxy.js:176` |
| Name rule | `[\w-]+`. No dot, no `/`, no subfolder | `src/proxy.js:170` |
| Bar load | Gets the list, then **every** file, at every full page load | `src/bar.js:445-455` |
| Screen name | `spec.screen ??= <file name>` | `src/bar.js:458-460` |
| Name map | Map by `screen`. With 2 equal names, the last wins with no message | `src/bar.js:462` |
| Page filter | `spec.match === location.pathname`, at each recheck | `src/bar.js:540,558,573`; `src/onboarding.js:440` |
| Hot reload | None. No watcher, no cache. An edit shows after a full page load | `src/proxy.js:191`, `src/bar.js:480` |

### 2.2 Identity is already (file, key) (V)

| Reference | Lookup | Where |
|---|---|---|
| Tour step | `{screen, key}`. Default `screen` = own file | `src/onboarding.js:42-49` |
| Tour step to element | `e.spec === spec && e.key === s.key` | `src/onboarding.js:467-472` |
| Tour uid | `<screen>:<id>` | `src/onboarding.js:78` |
| "Done" storage key | `demotime:done:<screen>:<tour id>` | `src/onboarding.js:196,959` |
| State change | Keys of the **same file** only | `src/states.js:77-78` |
| State to element | `e.spec === s.spec && e.key === key` | `src/states.js:113,849` |
| Roles on a card | `roles` of the file of the annotation | `src/bar.js:812` |

Conclusion (I): the file is already the namespace. B does not need a merge function. It needs 4 corrections.

### 2.3 Defects with 2 files on one route today (V, 2 confirmed with pure functions)

| # | Defect | Where |
|---|---|---|
| 1 | A tour step to a sibling file gives the false error `the next step is on another page, so this step needs "go"`. The tour shows 2 pages. The rule compares `screen` names, not `match` | `src/onboarding.js:68-72,77,636` |
| 2 | "All errors" keys parts by key only. The key `save` in 2 files is one part, so the second error waits | `src/states.js:94-109,900-904` |
| 3 | 2 files annotate the same element: the last entry wins. The other card cannot open. The count is too low | `src/bar.js:550` |
| 4 | Problem texts name the tour or state, but not the file | `src/bar.js:643-647` |
| 5 | The order of files is the order of `readdir` | `src/proxy.js:186-187` |

## 3. Options

### 3.1 Rank

| Rank | Option | For | Against | Hours (I) |
|---:|---|---|---|---:|
| 1 | **B + D: files with the same `match`, in feature folders** | One agent = one folder. One CODEOWNERS line for each team. Short keys. 0 format change. Flat files stay valid | Names get `/`: schema, proxy, check and bar change | B 4.0 now, D +2 to 3 in month 2 |
| 2 | **B flat** (`dashboard--billing.json`) | Works almost today. 0 format change | 500 files in one folder. The name convention is not enforced. 64 characters. CODEOWNERS by glob | 4.0 |
| 3 | B + E (flow manifest on top of B) | A flow can have an owner that is not a page owner | Second schema and loader. A B file with only `match` + `tours` gives the same result | B + 6 to 8 |
| 4 | D strict: `.demotime/features/<f>/screens/*.json` | Same ownership as rank 1 | The level `screens/` has no information. Second layout, or all files move. Still needs B | 7.0 |
| 5 | C: flow or feature file with screens inside | One file shows the full feature | New root shape, against decision 003 (`match` is the only required key). A shared part is copied into each flow, with its own evidence and drift. A large feature is one big JSON again. `revision` covers too much | 14 to 20 |
| 6 | A: 1 file for each route | Simple. Good below 50 screens with 1 owner | Does not solve the problem. 5 agents, 1 file. The 12-part lint fires on each large page | 0.5 |
| - | E alone | - | Moves only tours. Annotations and states stay in one big file | 6 to 8 |

### 3.2 Why not C or E

- Tour steps already name parts in other files (`schema/screen.schema.json:263`, V). So a "flow file" exists in B: a file with `match` and `tours` and no annotations. The schema permits it today, because `match` is the only required key (`schema:7`, V).
- Inspect mode works on parts, not on flows. Notes without a flow have no natural file in C (I).
- C and E both need B for the annotations (I).

### 3.3 How other tools split files (I, general knowledge)

| Tool | File unit | Lesson |
|---|---|---|
| Playwright, Cypress | Feature or behaviour, in free subfolders. Many files open one URL | The route is data in the file, not the file name. Same as `match` in B |
| Storybook CSF | One component. Identity = path-like title. A duplicate ID is an error | A path as a name scales. Duplicates must be an error, not "last wins" |
| i18n namespaces | One file for each feature. A page loads many namespaces | The file is the namespace. Keys stay short |

None of them has one file for each route.

## 4. Recommended architecture

### 4.1 Split

| Unit | What it is | Owner | Used for |
|---|---|---|---|
| **Spec file** (key `screen`) | The notes of one feature on one page. Namespace for annotation keys, tour IDs, state IDs | One team, one agent | Review, `revision`, `check` problems, lock entries, "Done" keys, `test` report |
| **Page** | All spec files with the same `match` text. Made at load. Not a file, not a key | Nobody | Display in the bar, one page load in `test`, title |
| **Feature** (month 2) | A folder below `screens/` | One team | CODEOWNERS, `check billing/`, agent scope |
| **Tour** | Written steps for one flow, in the file where the flow starts | Owner of the file | Onboarding mode |

Layout:

```text
.demotime/
  config.json
  screen.schema.json
  screens/
    items.json                        flat file, still valid, name "items"
    shell/dashboard.json              page chrome: menu, user, search
    billing/dashboard.json            match /dashboard
    billing/seats.json                match /billing/seats
    users/dashboard.json              match /dashboard
    audit-log/dashboard.json          match /dashboard
    journeys/invite-and-pay.json      match /dashboard, tour only, crosses features
```

Example of a tour-only file that crosses features. It works with today's schema, except the `/` in `screen` (month 2):

```json
{
  "title": "Dashboard",
  "match": "/dashboard",
  "tours": [
    {
      "id": "invite-and-pay",
      "title": "Invite a user and pay for the seat",
      "steps": [
        { "screen": "users/dashboard", "key": "invite", "short": "Invite", "title": "Start the invitation", "go": "link" },
        { "screen": "billing/seats", "key": "add-seat", "short": "Seat", "title": "Add one paid seat" }
      ]
    }
  ]
}
```

Full examples for B, C, D and the hybrid are in the w2 report, section 4.

### 4.2 Choice 1: the file is the namespace for annotation keys

The workers disagree.

| | Keys unique in the file (w2) | Keys unique on the page (w1, w3) |
|---|---|---|
| Agent 5 on `/dashboard` | Reads no other file. Uses `save` | Must read 4 files before it names a part |
| 2 correct branches | Stay correct after the merge | Can fail `check` after the merge |
| Reference to a sibling part | `"screen": "<file>"` in the step. The syntax exists today | No `screen` necessary |
| State change on a sibling part | Not possible in v1. Later: optional `change.screen` | Possible |
| Engine work | Fix the `go` rule and the key-only Map in `states.js` | New module `src/pages.js` with `groupPages`, about 8 h |
| New check rule | None for keys | `route/annotation` (error) |

**This report selects "unique in the file".** Reasons (I):

1. The engine identity is already (file, key) (section 2.2).
2. The goal is independent owners. A page-wide key rule makes them depend on each other.
3. It is the smaller change, and it does not block the other choice later. The reverse direction breaks specs.

Cost of this choice: a state cannot change a part of a sibling file. The author puts the state in the file that owns the part.

### 4.3 Choice 2: with folders, the name is the path

| | Name = path, `billing/dashboard` (w2) | Folder has no meaning, file name unique in the project (w1, w3) |
|---|---|---|
| 5 features with a `dashboard.json` | OK | Not possible. Files become `billing/billing-dashboard.json` |
| Collisions at 1000 files | None | One global namespace again |
| Browser change | `/` in names: proxy route, `encodeURIComponent` per segment, schema pattern for `screen` | None |
| File moves to another folder | Name changes. "Done" marks are lost. Tour steps to it must change | No effect |
| Hours | +2 to 3 | +2 |

**This report selects "name = path".** A global file-name namespace gives the flat-folder problem back at 1000 files (I). Flat files keep their names, so the step is additive and can wait for month 2.

### 4.4 What the bar does with N files of one page

Union. No field is merged.

| Field | Rule | Conflict |
|---|---|---|
| `match` | Group key. Text-equal (`===`) | Equivalent patterns with different text: `check` error `route/match` |
| `screen` | File name. Not merged | Not equal to the file name: error (rule `screen/name` exists, `cli:src/cli/check.js:147-153`) |
| `title` | Page title = first file in name order that has a title | Different titles: `check` warning `route/title` |
| `annotations` | All show. Key is unique in its file only | Same selector text in 2 files: warning `route/selector` |
| `roles` | Not merged. A card uses the list of its own file | Different lists: warning `route/roles` |
| `tours` | All show. Order: file name, then list order. ID unique in the file. uid = `<file>:<id>` | None |
| `states` | All show, same order. ID unique in the file. A change uses keys of its own file | None |
| `revision`, `meta`, `description`, `example`, `skip`, `$schema` | For the file only | None |

Other rules:

- **Order:** sort file names by code unit, in the proxy list and in the bar. `check` sorts already (`cli:src/cli/check.js:81-84`, V).
- **Lookup precedence:** there is none to define. A step without `screen` looks in its own file. A step with `screen` looks in that file.
- **`go`:** necessary only when the next step has a different `match`. Not when only the file changes.
- **Route parameters:** first select the best pattern. Then use all files with that pattern. Tie rule proposal: compare segments from the left; a fixed segment wins (`/a/:x` wins against `/:y/b` on `/a/b`).
- **Bad file:** one file with a JSON error does not stop its siblings (as today, `src/bar.js:449-453`).
- **Hot reload:** no change. There is none today. States need stable objects (`src/states.js:194-198`, V), so make the page list one time at load.
- **Same element in 2 files:** report it in the unresolved list of the bar. Only `demotime test` can find 2 different selectors that hit one element.

### 4.5 Engine changes (B minimum)

| # | Place | Change |
|---|---|---|
| 1 | `src/onboarding.js:70` | Compare the `match` of the 2 step files, not the names |
| 2 | `src/onboarding.js:77,186,498,636` | One page entry and one page line for each `match`. Title from the file, else a sibling, else the name |
| 3 | `src/states.js:94-109,900-904` | Key error numbers by file + key |
| 4 | `src/bar.js:643-647` | File name in problem texts, only when the page has 2 or more files (keeps existing tests green) |
| 5 | `src/proxy.js:187`, `src/bar.js:461` | Sort file names |
| 6 | `src/match.js` (task 3, new) | Winning pattern, then all files with it |

Expected result for existing tests: 0 broken in this repo (I, from reading; the w1 prototype gave equal tours, states and uids for all 11 spec files).

## 5. Exact rule changes

### 5.1 What `check` enforces

New cross-file rules in one pure function, for example `checkRoutes(specs)` in `src/spec/rules.js`. JSON Schema cannot see 2 files. Use a Map by `match`. Do not compare each pair of all files.

| ID | Enforces | Message | Severity |
|---|---|---|---|
| `route/match` | Equivalent patterns have the same text. Canonical form: no last `/` (except `"/"`), each `:name` becomes `:` | `"/orders/:key" and "/orders/:id" (orders-list.json) match the same pages. Write the same text in both files.` | error |
| `route/title` | All `title` values of a page are equal. A file without a title is OK | `The title is "Billing", but dashboard-users.json has "Dashboard" for the same page. Keep one title.` | warn |
| `route/roles` | All `roles` lists of a page are equal | `The "roles" are not the same as in dashboard-users.json, for the same page.` | warn |
| `route/selector` | 2 annotations of a page do not have the same selector text | `"save" has the same selector as "store" in dashboard-users.json. Inspect shows only one of them.` | warn |
| `file/duplicate` (month 2, only if names are not paths) | A file name is unique in all folders | `The name "users" is also used by admin/users.json.` | error |

Not added: `route/annotation` (page-wide key rule), see 4.2. If the owner selects page-wide keys, add it as an error with this text: `"save" is also an annotation of dashboard-users.json, for the same page "/dashboard". Use another key.`

Removed from the design. No code is deleted, because these are not in code (V):

- The "same `match`" half of `match/shadow` (`docs/research/2026-12-25-cli-design.md:394`). Keep the "one pattern always wins" half.
- "No duplicate `match`" (`docs/research/2026-12-25-screen-schema.md:163`) and answer D4 "One file for each path" (`:269`).

Unchanged, one-file rules: `file/name`, `screen/name`, `match/shape`, `count/max` (12 parts for each file; it now guides authors to split), `tour/duplicate`, `state/duplicate`, `roles/unknown`, all `evidence/*`.

Report place: put a cross-file problem in each file of the pair. `check <name>` checks only the selected files (`cli:src/cli/check.js:58-61`, V). Cross-file rules must still read all files.

Output: keep one line for each problem, by file. Do not group by route. Add `match` to each JSON problem and `routes` to the summary (additions only).

### 5.2 What the schema says

No key change. No type change. The parity corpus stays valid.

| Line | Old text (V) | New text (I) |
|---|---|---|
| `:5` | "One file for each screen of the app: .demotime/screens/<name>.json. …" | "One part of the notes for a page: .demotime/screens/<name>.json. Several files can have the same "match". The bar shows them together. …" |
| `:16` | "The name of the screen. … Tour steps on other pages use this name." | "The name of this file. … Tour steps in other files use this name." |
| `:20` | "The name of the page in the bar. Default: the screen name. …" | Add: "One file of a page is sufficient. If more files have it, the text must be the same (check rule route/title)." |
| `:33` | "With 2 matching screens, the screen with fewest parameters wins." | "If 2 different patterns match, the pattern with fewest parameters wins. All files with that pattern show together." |
| `:67` | "Keep a screen at 12 parts or fewer (lint)." | "A key is unique in this file. Keep a file at 12 parts or fewer (lint)." |
| `:74` | "A tour stays in the file of the screen where it starts." | "A tour stays in a file with the "match" of the page where it starts." |
| `:264` | "The screen of the step, when it is on another page. Default: the screen of this file." | "The file of the step, when it is not this file. That file can be for the same page or for another page. Default: this file." |
| `:365` | `change.key` is a key "of this file" | No change |

Month 2, with folders: `screen` and `steps[].screen` permit `/` between segments. At most 3 segments, 64 characters for each segment. Annotation keys and IDs do not get `/`. Keep `.` out of the characters, so `..` stays impossible (`test/proxy.test.js:175`).

Also change `README.md:202` ("One file for each screen").

### 5.3 What the bar merges

Nothing is merged. See 4.4: union by `match`, sorted by file name, each file its own namespace.

## 6. Ownership, review and evidence

| Topic | Result with B + D |
|---|---|
| One agent = one file | Yes. One agent = one feature folder |
| 5 agents on `/dashboard` | 0 file conflicts, 0 key conflicts |
| CODEOWNERS | One line for each team: `/.demotime/screens/billing/ @acme/billing` |
| Review unit | The feature on one page. `revision` is one stamp for each file (`schema:53-58`, V), so the file must be what one person reviews at one time |
| Page chrome (menu, user) | Own file, `shell/<page>.json` |
| Flow across features | Own file with `match` + `tours`, in `journeys/` |
| `test` | Assertion unit: one annotation. Report unit: one file. Load unit: one page (group by `match` + `example` + role), so 20 files of `/dashboard` need 1 page load |
| "prove" | No `prove` code exists in `../demotime-prove/src` (V at reading time). Proposal: one entry for each spec file, same name |

### 6.1 `lock.json` drift unit

- Planned: one `.demotime/lock.json` with the SHA-256 of the cited lines, for each evidence entry (`docs/research/2026-12-25-yaml-research.md:139`, `docs/plan.md:47`, V). No lock code exists (V).
- **Drift unit = one evidence entry**, in every option. The file layout does not change drift precision (I).
- The key of a lock entry is not defined in the docs (V). Proposal (I): spec file name, then the pointer of the owner, then the reference.

```json
{
  "version": 1,
  "screens": {
    "billing/dashboard": {
      "annotations.save": { "src/billing/Form.tsx:40-52": "sha256-…" },
      "annotations.save.permission": { "src/billing/policy.ts:9": "sha256-…" },
      "states.load-failed": { "src/billing/api.ts:77": "sha256-…" }
    }
  }
}
```

- Why the file name and not the route: a URL change must not remove reviews.
- Why the state ID and not its list position: a new state must not move the others.
- **One central lock file is a merge hotspot in every option.** Mitigation: sort the keys, one entry on each line, and agents do not write it. If conflicts stay frequent: one lock file for each feature folder.

## 7. Scale: 1000 or more flows

- 1000 flows is not 1000 files. With 2 to 4 tours in a file, it is about 250 to 500 files (I).
- The present design target is 5 to 50 screens (`docs/research/2026-12-25-cli-design.md:469`, V).

| Item | 11 files today | 1000 files | |
|---|---:|---:|---|
| Requests for specs at each page load | 13 | 1002 | V, `src/bar.js:445-449` |
| Data, mean file 1.9 KB | 21 KB | about 1.9 MB, no gzip | V, scaled |
| Group and check in memory | - | 26 ms | V, w1 prototype |

**The number of requests is the problem, not the union.** Chrome opens about 6 connections to a host, so 1000 requests wait in line with the requests of the app (I).

| Stage | Change | Requests | Hours | When |
|---|---|---:|---:|---|
| 0 | Nothing | 2 + N | 0 | Below about 100 files |
| 1 | `GET /__demotime/specs.json`: all files in one reply, `[{name, spec}]` or `[{name, error}]`, gzip, `ETag`. Proxy cache by `mtime` | 2 | 1.5 | About 100 files |
| 2 | Index + only the files of the page and the files that its tours use | 2 + files of the page | 4 to 6 | Only when stage 1 is slow in a real project |

Index entry for stage 2 (made by the proxy at run time; never committed, or 2 branches conflict in it):

```json
{ "name": "billing/dashboard", "match": "/dashboard", "title": "Dashboard", "uses": ["billing/seats"] }
```

- `uses` is necessary: the bar also lists tours that start on another page and pass through this one (`src/bar.js:572-577`, V).
- Risk of stage 2: a route change in a single-page app must fetch, but `recheck` is synchronous today. This is the reason to do stage 1 first.

Other scale points:

| Topic | Fact or proposal |
|---|---|
| Flat or folders | Folders. The list is not recursive today (`src/proxy.js:185-188`, `cli:src/cli/check.js:80-81`, V) |
| Folder = feature, not route | `match` already holds the route. A route folder duplicates it (I) |
| Find all specs of a route | `demotime check --list --match /dashboard` (new filter, I) |
| Find all specs of a feature | `ls .demotime/screens/billing/`, `demotime check billing/` (I) |
| 64-character limit | `schema:97,104` and `MAX_NAME` at `cli:src/spec/rules.js:115` (V). A flat Nx-style name uses much of it: `dashboard--billing-subscription-cancel-confirmation` = 51. With paths: 64 for each segment |
| `roles` repeated in 500 files | Later: default list in `config.json` (I) |
| `check` error for an unknown name | Lists all names today (`cli:src/cli/check.js:104`, V). Show the 5 nearest names |
| Nx | One `.demotime` for each app: `findSpecs` takes the nearest folder upward (`cli:src/cli/config.js:28-41`, V). Folder name = Nx project name. Then a later move to co-located files keeps all names |
| `check` speed | Reads all files with `Promise.all` (V). Test with 2000 files before a claim about speed |

## 8. Vocabulary

### 8.1 Confusion today (V for places)

| Term | Problem |
|---|---|
| screen | 2 meanings: the file, and the page. In B they differ: 3 files, 1 page |
| page / route | Synonyms of "screen" in README and code. The checker says "another page" when it compares `screen` (`src/onboarding.js:71`) |
| job | Pure synonym of tour (`README.md:151`: "A job is a tour in the screen spec") |
| flow | In `docs/goal.md` and `docs/plan.md`. Not in README, not in the schema. Not defined |
| feature | 7 times in `docs/goal.md`. 0 times in README, schema and `src/`. The format has no place for it |
| role | The app role, and the ARIA role of the `role=` selector |
| state | A simulated look, and the visible or hidden condition of a step |

### 8.2 Glossary (proposal)

| Term | Definition | File or field |
|---|---|---|
| app | The web application behind the proxy | `target` in `config.json` |
| page | What the browser shows at one URL path pattern | `match` |
| feature | A part of the product that one team owns | Folder below `screens/` (month 2) |
| spec file | The notes of one feature on one page | `screens/<feature>/<page>.json` |
| screen | The name of a spec file: its path without `.json` | `screen`, `steps[].screen` |
| annotation | The note on one element of the page | `annotations.<key>` |
| flow | What a user does in the app to get a result. It exists without DemoTime | No field |
| tour | The written steps for one flow | `tours[]` |
| step | One action of a tour, on one annotation | `tours[].steps[]` |
| state | One look of the page that the bar can simulate | `states[]` |
| role | A user role of the app. Write "ARIA role" for the selector | `roles`, `permission.roles` |

- **Tour = flow?** Almost. A flow is in the app. A tour is in the spec. 1 flow has 0 or 1 tour. Never make `flow` a key.
- "1000 flows" means up to 1000 `tours[]` entries, not 1000 files.

### 8.3 Renames

| Rename | Cost (I) | Do it? |
|---|---|---|
| "job" to "tour" in text (README 15, schema 5, code comments) | 1 to 2 h | Yes. No format change |
| Define "spec file" and "page" in README, schema text, message at `src/onboarding.js:71` | 1 h | Yes, with B |
| Key `screen` to `spec`, folder `screens/` to `specs/` | 5 to 6 h, and "Done" keys | No. Decide before the v1 freeze (month 3) |
| `tour` to `flow` | 4 to 6 h | No. It joins 2 different things |

## 9. Fit with decisions and the plan

| Decision | Effect | Action |
|---|---|---|
| 001 JSON in `.demotime/screens/*.json` | None for B. Folders change the glob to `screens/**/*.json` | Amend with the folder step |
| 002 `demotime test` | "loads each screen" becomes "loads each page one time" | Note in 006 |
| 003 schema | Keys do not change. `match` stays the only required key. Research answer D4 is reversed | 006 replaces D4 |
| 004 package name | None | None |
| 005 framework first | Good fit | None. "No new browser features" (`docs/plan.md:14`): the tour fix is a correction; the owner must agree |

Proposed text of a new decision:

> **006: Several spec files can share one page.** Files with the same `match` text form one page. The bar shows them together and merges nothing. The spec file is the unit of ownership, review and check. Annotation keys, tour IDs and state IDs are unique in their file. `screen` names the file, not the page. Equivalent patterns with different text are an error. This replaces answer D4 of the schema research. Month 2: folders below `screens/`, and one request for all specs.

### 9.1 Hours

| Work | Plan task | Hours (I) |
|---|---|---:|
| Winning pattern, not winning file; tie rule | 3 | 0.25 |
| Tour page change by `match`, page list, title fallback, tests | 3 | 1.0 |
| Error numbers by file + key; sort; file name in problem text | 3 | 0.5 |
| `checkRoutes`: `route/match`, `route/title`, `route/roles`, `route/selector`, tests | 5 | 1.0 |
| `check`: call it, positions, `routes` in summary, tests | 7 | 0.5 |
| Schema text, code-only rule list, copies in 2 sandbox folders | 6, 10 | 0.25 |
| Decision 006, README, glossary | 11 | 0.5 |
| **B minimum** | | **4.0** |
| "job" to "tour" in text | 11 | 1 to 2 |
| Month 2: folders, names with `/`, recursive list in proxy and `check` | - | 2 to 3 |
| Month 2: `specs.json` in one request | - | 1.5 |
| Month 2: `demotime new <name> --match <path>`, `check --list --match` | - | 1.5 |
| Later: index, stage 2 | - | 4 to 6 |

Ways to fit the 20 h cap (reserve 1.0 h):

1. **Smallest safe part, 1.75 h:** pattern wins (0.25), tour fix (1.0), `route/match` and sort (0.5). Use the reserve and 0.75 h of task 4 (first in the cut order, `docs/plan.md:34`).
2. **All of B minimum, 4.0 h:** cut task 4, use the reserve, raise the cap by about 1.5 h.

### 9.2 Migration

| Item | Change for B |
|---|---|
| 4 sandbox specs | 0. Each sandbox has `/items` and `/items/new` (V) |
| 7 fixtures | 0. 7 different `match` values (V) |
| Schema | Text only, 0.25 h. Then copy to both sandbox folders, or `schema/stale` warns (`cli:src/cli/check.js:208-215`) |
| `../demotime-cli` rules and CLI | Additions only: `checkRoutes`, summary. About 1.75 h. The message pattern `in this file` (`cli:src/spec/rules.js:245,264`) does not change with file-wide keys |
| New fixtures | `test/fixture/dash.html`, `screens/dash.json`, `dash-billing.json`, `dash-users.json` |
| "Done" keys in browsers | No change. uid keeps the file name |

Steps, in order:

1. Accept decision 006 and the 2 choices of section 4.
2. Tell the task 3 worker now: `src/match.js` gives the winning pattern. `src/match.js` did not exist in `../demotime-cli` at reading time (V).
3. Merge the browser work of the 3 workspaces. Their copies of `bar.js`, `onboarding.js` and `states.js` differ (V).
4. Fix the `go` rule and the page list (`src/onboarding.js:70,77,636`).
5. Fix the error numbers and the sort.
6. Add `checkRoutes` with `route/match`, then the 3 warnings.
7. Change the schema text, README, glossary.
8. Month 2: folders, one-request load, `demotime new`, lock shape of 6.1 from its first version.

**Do steps 1 to 6 before a first user gets the schema and `check`.** After that, a new cross-file rule can break existing specs.

### 9.3 Test matrix (short form)

Full lists: w1 section 6.3 (29 cases) and w3 section 4 (23 cases).

| # | Level | Case | Expected |
|---|---|---|---|
| 1 | rules | 2 files, same `match`, different keys | 0 problems |
| 2 | rules | 2 files, same `match`, both have `save` | 0 problems (file-wide keys) |
| 3 | rules | `/orders/:id` and `/orders/:key`; `/orders` and `/orders/` | `route/match` in both files |
| 4 | rules | `/orders/new` and `/orders/:id` | 0 problems |
| 5 | rules | 2 different titles; 1 title and 1 file with none | `route/title`; 0 problems |
| 6 | rules | Same selector text in 2 files of a page | `route/selector`, warn |
| 7 | rules | Same tour ID and state ID in 2 sibling files | 0 problems, 2 different uids |
| 8 | rules | A sibling is not an object, or `annotations` is `null` | No exception |
| 9 | tours | Step to a sibling file, no `go` | 0 problems (fails today) |
| 10 | tours | Step to a sibling file, with `go` | `"go" needs the next step on another page` |
| 11 | tours | Step to a file with another `match`, no `go` | Error, as today |
| 12 | match | 2 files with the winning pattern, 1 with a weaker pattern | Both files of the winning pattern |
| 13 | match | `/a/:x` and `/:y/b` on `/a/b` | `/a/:x`, in each file order |
| 14 | states | 2 files, each with an error state on its own `save` | 2 numbers, none waits |
| 15 | bar | 2 files on one path | Inspect shows parts of both; the job list has tours of both, in file name order |
| 16 | bar | One member file is broken JSON | The other files work; the note shows |
| 17 | bar | Card of a part | Roles of its own file |
| 18 | e2e | Tour across 2 sibling files | No page line, no blocked Next; "Done" key has the file name |
| 19 | cli | `check dash-users`, conflict with a file that was not selected | Exit 1 |
| 20 | cli | `check --json` | `summary.routes` and `match` are there |
| 21 | schema parity | Present corpus | 0 differences; new rules in the code-only list (`cli:src/spec/rules.js:55-69`) |
| 22 | all | 11 existing spec files | Same tours, states, uids as before |
| 23 | proxy | `screens.json` | Sorted |
| 24 | month 2 | `screens/billing/a.json` | Listed as `billing/a`, served; `..` gives 404 |
| 25 | month 2 | 1000 generated files in memory | Group and check below 500 ms |

## 10. Risks

| Risk | Note |
|---|---|
| No browser run | The statement "the bar shows both files" is from code and pure functions only |
| Parallel work | `../demotime-cli` and `../demotime-prove` change now. Line numbers are from 25 December 2026 |
| Task 3 lands first with "winning file" | Sibling files are hidden on routes with parameters. See step 2 |
| File-wide keys | A state cannot change a sibling part. The unresolved list must show the file name, or 2 `save` lines look the same |
| Typing error in `match` | Makes a second page with no message. `route/match` finds only equivalent patterns |
| Central `lock.json` | Merge hotspot. See 6.1 |

## 11. Open decisions for the owner

| # | Question | Recommendation | Other view |
|---|---|---|---|
| 1 | Annotation keys: unique in the file, or unique on the page? | In the file | w1 and w3: on the page, with error `route/annotation`. A state can then use sibling parts |
| 2 | Folders: is `/` in a screen name OK (`billing/dashboard`)? | Yes, month 2 | w1 and w3: folder has no meaning, file names unique in the project, 0 browser change |
| 3 | Hours: 1.75 h part, or 4.0 h with a cap change of about 1.5 h? | 4.0 h, before a first user | - |
| 4 | Is the tour fix a "correction" under "no new browser features"? | Yes | - |
| 5 | Lock: key = spec file + pointer? One lock file, or one for each feature folder? | File + pointer; one file with sorted keys at first | Key by cited text: a rename changes nothing, but one acceptance counts for 2 teams |
| 6 | One-request load (`specs.json`): now or at about 100 files? | At about 100 files, month 2 | w1: with B, +1.5 h |
| 7 | "job" to "tour" in all text? | Yes | - |
| 8 | Rename key `screen` and folder `screens/` before the v1 freeze? | No | "spec" is the correct word; cost 5 to 6 h |
| 9 | Nx: one `.demotime` for each app, folder = Nx project name? | Yes | Co-located `libs/<lib>/.demotime` needs an `include` key in `config.json` |
| 10 | `test` and "prove": report for each file, load for each page? | Yes | - |
