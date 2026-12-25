# Seen marks and the Archive: research and design

Date: 25 December 2026. Status: research, nothing is built.

Line numbers are from the working copy of `/Users/strdr4605/P/OSS/demotime` (main, base commit `a8d7ffd4`) on this date. An integration worker changes main now. Check the numbers again before you build.

Marks in this report:

- **[T]**: tested in Chrome through the real `createProxy`, with a script that wrote no file in the repo.
- **[S]**: the orchestrator read this line again in main after the workers reported.
- **UNVERIFIED**: not tested and not read in the code.
- The test suite was not run. Statements about behavior come from the code.

Words: the UI says "job" today. Decision 006 changes it to "tour" (`docs/decisions/006-granularity.md:17`). This report uses "tour". A tour is the written steps of one flow. There is no `flow` key.

## 1. Result

1. **Half of the feature exists.** Guided saves a "Done" mark for each tour in `localStorage`. The tour list shows it as a badge only.
2. **Extend that mark. Do not build a second system.** Add a time, a content hash, a project and a profile to it. The Archive is then a filter on the same marks.
3. **Unit: the tour.** Not the file, not the note, not the state.
4. **Done is always a click.** DemoTime does not archive a tour because a person looked at it.
5. **User: one default profile for each browser.** No question at the start. Named profiles are a second step.
6. **Storage: `localStorage`, one small JSON record for each tour.** No write endpoint. The proxy adds one read-only field, `project`, to `config.json`.
7. **Archive UI: a closed folder row at the end of the tour list.** No new mode.
8. **An edited tour comes back as "Updated".**
9. **Do one check before the build:** log out and log in again in a real app through the proxy. If the app clears `localStorage`, the marks are lost [T]. Then the server file (option B) is necessary.

**Scope conflict.** `docs/plan.md:14` says "No new modes, no new browser features" [S]. The Archive is a new browser feature. The owner must accept the exception first.

## 2. What exists today

### 2.1 The Done mark

| Fact | Where |
|---|---|
| Key `demotime:done:<uid>`, value `'1'` | `src/onboarding.js:196` [S], `:959` [S], `:1197` [S] |
| `uid` is `<screen>:<tour id>`. A duplicate ID gets `#<n>` | `src/onboarding.js:78` [S] |
| Written only by "Done" on the last step of Guided: `finish(true)` | `src/onboarding.js:1026` [S], `:1187-1197` [S] |
| "End tour", Escape, mode change and a page outside the tour write no mark | `src/onboarding.js:1222` [S], `:333`, `:286`, `:270`, `:383` |
| Read by `isDone(t)`. It has one caller | `src/onboarding.js:958-960` [S], `:943` |
| Used only for a badge. Nothing is hidden, sorted or archived | `src/onboarding.js:934-956` |
| The badge "Open now" or "N steps missing" hides the badge "Done" | `src/onboarding.js:937-947` |
| The automatic choice of a tour does not look at Done | `src/onboarding.js:506-514`, `:96-108` |
| Explore, the default type, has no Done control | `src/onboarding.js:1026`, `:229` |
| The mark has no time, no user, no project and no content version | `src/onboarding.js:1197` |
| No code removes or lists a mark. There is no reset | search of `src/` |
| The schema tells authors: do not change the ID, "the browser remembers Done by it" | `schema/screen.schema.json:99-105` |

So "new" can mean only "no mark in this browser" today.

### 2.2 Other state

| Key | Store | Value | Code |
|---|---|---|---|
| `demotime:onboarding-type` | localStorage | `explore` or `guided` | `src/onboarding.js:194` |
| `demotime:explore-style` | localStorage | `bar` or `flashlight` | `src/onboarding.js:195` |
| `demotime:tour` | sessionStorage | `{ uid, i, from }`, the running tour | `src/onboarding.js:1269-1293` |
| `demotime:open` | sessionStorage | `'1'`, the open bar | `src/bar.js:16` [S], `:1136-1151` |

- `load` accepts only listed string values (`src/onboarding.js:1251-1258`). A JSON record needs a new reader.
- `load` and `save` catch all storage errors. A failed write gives no message (`src/onboarding.js:1260-1266`).
- States have no seen mark, no storage and no uid (`src/states.js:86`). States mode is frozen (`docs/plan.md:58` [S]).

### 2.3 User identity

There is none.

- The CLI has 4 options: target, port, specs and demo (`src/cli.js:10-18`). None is a user.
- `config.json` returns only `{ demo }` (`src/proxy.js:175` [S]).
- `roles` in a spec describe who can use a part of the app. They do not say who looks at the bar.
- The sandbox cookie `user` (`admin` or `viewer`) is a role switch of the sample app (`sandbox/node/server.js:115`, `:135-138`). The bar does not read it.
- `--demo` is not a user mode. It means that the app has fictional data, so a tour can send forms (`README.md:92`).
- The nearest identity today is the browser profile plus the proxy origin.

### 2.4 Proxy and files

- Own routes: 4 browser modules, `config.json`, `screens.json`, `screens/<name>.json` (`src/proxy.js:10` [S], `:168-183`).
- The proxy imports only `readdir` and `readFile` (`src/proxy.js:5` [S]). No code in `src` writes a file.
- `serveOwn` does not check the method. A POST to `config.json` gives 200 [T].
- Only loopback host names are accepted (`src/proxy.js:13` [S], `:36` [S]). The server listens on `127.0.0.1` (`src/cli.js:42` [S]).
- `.gitignore` has `node_modules/`, `/v0-notes/` and `/design.md` [S]. It does not ignore `.demotime/`, because specs are committed.

### 2.5 How the bar lists tours

1. `loadSpecs` gets `screens.json`, `config.json` and each spec (`src/bar.js:444-458`). `allSpecs` holds every spec of the app (`src/bar.js:138` [S]).
2. `pageTours` returns the tours with a step on the current path (`src/bar.js:572-579` [S]).
3. `openSheet` builds the list from `sheetHtml` at each open (`src/onboarding.js:898-956`).
4. With an empty tour list, Onboarding goes off and its button is disabled (`src/bar.js:557` [S], `:654-655` [S]).

There is no list of screens in the UI. The bar shows only the specs of the current path.

### 2.6 Browser facts [T]

- Another port has its own `localStorage`. `localhost` and `127.0.0.1` also have separate storage.
- A write sends a `storage` event to the other tabs, not to the tab that wrote.
- `localStorage.clear()` in the app clears the marks for all tabs. The app and the bar share one origin.
- A new Playwright context starts with no marks.
- A page on another loopback host can send a `text/plain` POST to the proxy. The host check does not stop it.
- The default port is 4400 for each project (`src/cli.js:13` [S]). Two projects on this port share one storage area. The key has no project name, so equal uids share a mark.

### 2.7 Existing tests

| Test | What it checks |
|---|---|
| `test/onboarding.test.js:269` "Guided: Done marks the job, also after a reload; ..." [S] | Done badge after a reload |
| `test/crosspage.test.js:155-180` "Guided in demo mode: ... Done" | The key value is `'1'` (`:179` [S]) |
| `test/onboarding.test.js:131` | Badges in the tour list |
| `test/tours.test.js:82` | uids for duplicate and bad IDs |
| `test/tours.test.js:31-44` | Compares the full object from `checkTours` |
| `test/e2e-onboarding.test.js:17`, `:118`, `:129` | Tour list, End tour, Done on the last step |
| `test/proxy.test.js:163`, `:233` | Own files and `config.json` with `deepEqual` |

- Isolation: `fresh()` clears both stores (`test/onboarding.test.js:321-333`). `eachStack` makes a new context for each test (`test/e2e-stack.js:39-44`).
- No test checks that "End tour" writes no mark. No test covers blocked storage.

## 3. Architecture options

| Option | For | Against | How it fails |
|---|---|---|---|
| **A. `localStorage`** | Exists now. No write endpoint. The history stays in the browser | One browser, one origin. The CLI cannot read it | App clears storage, port changes, private window: all tours are new again |
| **B. File in `.demotime/`, written by the proxy** | Survives an app clear, a port change and a browser change. The CLI can show and clear it | First write path in the proxy. Needs an origin check, atomic writes and an ignore file | Read-only folder, damaged file, 2 proxies on one folder |
| **C. Marks in git** | Follows the user to another machine | View history of people in the repo. Noise in each diff. Merge conflicts | A commit shows who read what, and git keeps it |
| **D. Hybrid: A plus B, or A plus export/import** | Works when the proxy cannot write | 2 sources. Needs a merge rule and delete markers | A cleared mark comes back from the other source |
| **E. Cookie or token identity** | Gives a name to a user | No login exists. The proxy copies request headers to the app (`src/proxy.js:50`), so the app gets the cookie. Loopback cookies are shared by all ports | A tour becomes "done" for the wrong person |

Verdict:

- **A: default.**
- **B: second step**, only if the logout check in section 1 fails or the owner wants one history for all browsers on a machine.
- **C: reject.** View history is personal data. It is not project knowledge.
- **D: reject for now.** It has the cost of A and of B.
- **E: reject.** DemoTime cannot know the login cookie of each app.

### "Shared across devices" is not true for B

The proxy listens on `127.0.0.1` only, and the README tells you not to open it to the network (`README.md:71`). So B shares marks between browsers on one machine. It does not share them between devices. Only C or a real server does that.

### Why A

- The user is a developer, PM or presenter on their own machine. End users and production are out of scope (`docs/goal.md:21`).
- The cost of a lost mark is low: the person sees an old tour as new again.
- A write endpoint is a security surface that the proxy does not have now. Scripts of the app run on the same origin and could call it.
- The record format in section 8 also fits B. A later move does not change the bar logic.

## 4. Who is "the user"?

There is no login, and the notes are visible to all viewers. So identity is a label that separates histories. It is not security.

| Option | Good | Bad | Verdict |
|---|---|---|---|
| **One default profile for each browser** | No question. Works today | 2 people in one browser share a history | **Default** |
| **Profile name typed in the bar** | Separates people in one browser | People can forget to switch | **Second step** |
| User list in config | Same names for the team | Personal names in the repo. Upkeep for each person | No |
| Role (presenter, PM, engineer) | Can filter content later | 2 PMs are not one person | No. A role is not an identity |
| Anonymous browser ID | No name | With local storage it adds nothing | Only with option B |
| Cookie or token | A server can read it | See option E | No |

Rules for the default:

- The visible name is "This browser".
- The key has a profile segment from the first version (`default`). Named profiles then need no second migration.
- A profile has no password. Anybody in this browser can open each profile. The UI must say so.
- Chrome profiles or a second browser also separate histories. They need no DemoTime code.
- A change of the app login does not change the history. The person is the same.

## 5. Seen or done?

Keep 2 ideas. Store one.

- **Seen** = the person opened the tour. DemoTime does not store this.
- **Done** = the person clicked a Done control. DemoTime stores this, and the tour goes to the Archive.

Why not automatic: Explore shows steps on hover or focus (`src/onboarding.js:755-779`). A pointer that crosses the bar is not proof that a person read the text. A wrong archive hides new content. A missing archive costs one click. The click is the safer error.

### Done controls

| Place | Control | Today |
|---|---|---|
| Guided, last step | Button "Done" | Exists (`src/onboarding.js:1026`) |
| Explore, both styles | Button "Mark done" after the steps | New |
| Row in the tour list | Check button, on hover and on keyboard focus | New |

- Without the 2 new controls, a person who uses only Explore never fills the Archive.
- The row is one `<button>` today (`src/onboarding.js:951`). The check button must be next to it, not in it.
- After each mark, the bar shows "Moved to Archive. Undo" for some seconds.

### Units

| Unit | Archive it? | Reason |
|---|---|---|
| **Tour** | **Yes** | It has a start, an end, a title and a stable ID |
| Spec file or page | No | One file can have many tours or none |
| Inspect note (annotation) | No | It is a lookup. A hidden note is a missing answer |
| State | No | It is a lookup. States mode is frozen |

Result to accept: a page with notes but no tour gets no "new" sign. To announce a feature, the author writes a tour, also with only one step. The schema permits one step (`schema/screen.schema.json:239-242`).

### States of a tour

| State | Record | Hash | Place |
|---|---|---|---|
| **New** | None | - | Main list |
| **Done** | Yes | Same | Archive |
| **Updated** | Yes | Different | Main list, badge "Updated" |

| Event | Result |
|---|---|
| Open, hover, step through, End tour, Escape | No change |
| Click a Done control | New or Updated becomes Done |
| Undo | The state before the click |
| "Move back to New" on an archived tour | New |
| The author changes the words | Done becomes Updated |
| Forget history | All tours are New |
| Replay from the Archive to the last step | Done, with a new time |
| The tour is deleted from the specs | Not shown. The record stays until "Forget history" |

Partial progress ("3 of 5 viewed") is not stored in the first version. The running tour already continues over page loads in the same tab (`src/onboarding.js:351-369`).

## 6. The Archive in the bar

### Folder, tab or mode

| Option | Verdict |
|---|---|
| **Closed folder row at the end of the tour list** | **Recommended.** It uses the existing list and stays out of the way |
| Tab "New / Archive" at the top of the list | Second choice. It gives old tours the same weight as new tours |
| Fourth mode in the bar | No. The plan forbids new modes |

### Rules

- The main list shows New and Updated tours of the current page. Done tours are in the Archive folder of the same page.
- List head: `Tours on this page · 2 new`. Archive row: `Archive · 3`. "New" includes Updated in all counts.
- **First run** (no record for this profile): all tours are new. Show no "New" badge, no Archive row and one help line: "Mark a tour done to move it to the Archive."
- Old `demotime:done:` marks count as history. A person who has them does not get a first run.
- **All done:** the main list says "You have done all tours on this page. A changed tour comes back here." The Archive row stays.
- Do not disable the Onboarding button when all tours are done. The person needs it to open the Archive.
- Badge order in the main list: Open now, N steps missing, Updated, New, Draft. "Updated" also goes into the small text, because "Open now" can hide the badge.
- Archive order: last done first. Records without a time come last.
- A click on an archived row shows the tour in the bar, as today. It does not move the tour. The Done control becomes "Move back to New".
- The folder is closed each time the list opens. It is a real button with `aria-expanded`.
- The Undo message uses `role="status"`.

### Which tour the bar shows by itself

1. A tour that the person selected in the list, New or archived.
2. A New or Updated tour of the open tab.
3. The New or Updated tour with the most visible steps.
4. If all tours are done: no tour. The button shows "All tours done".

### Wireframes

First run:

```text
+------------------------------------------------+
| Tours on this page                           2 |
|------------------------------------------------|
| >  Add an item                     [Open now]  |
|    5 steps · 2 pages                           |
| >  Look around                                 |
|    3 steps                                     |
|------------------------------------------------|
| Mark a tour done to move it to the Archive.    |
|------------------------------------------------|
| Explore style        [In the bar | Flashlight] |
+------------------------------------------------+
```

Some tours done:

```text
+------------------------------------------------+
| Tours on this page                       2 new |
|------------------------------------------------|
| >  Refund an order          [Updated]  (check) |
|    4 steps · you did an older version          |
| >  Export the list              [New]          |
|    2 steps                                     |
|------------------------------------------------|
| [+] Archive                                  3 |
|------------------------------------------------|
| Explore style        [In the bar | Flashlight] |
+------------------------------------------------+
        ( Look around: moved to Archive.  Undo )
```

All done:

```text
+------------------------------------------------+
| Tours on this page                       0 new |
|------------------------------------------------|
|   You have done all tours on this page.        |
|   A changed tour comes back here.              |
|------------------------------------------------|
| [+] Archive                                  5 |
+------------------------------------------------+
```

Archive open:

```text
+------------------------------------------------+
| Tours on this page                       1 new |
|------------------------------------------------|
| >  Export the list              [New]          |
|    2 steps                                     |
|------------------------------------------------|
| [-] Archive                                  2 |
|   * Look around                 (move back)    |
|     3 steps · done 25 Dec 2026                 |
|   > Add an item             [1 step missing]   |
|     5 steps · done, date not known             |
|                                                |
|     Forget history...                          |
+------------------------------------------------+
```

### Second step, not in the first version

- Named profiles and the foot line `History: This browser`.
- One line "2 new on other pages", from `allSpecs`. No links: a `match` can have parameters (`schema/screen.schema.json:33`).
- A small number on the closed pill for the new tours of this page.

## 7. Files, renames and content changes

Decision 006 makes the spec file the unit of ownership and review, and permits many files for one page (`docs/decisions/006-granularity.md:9-10` [S]). The file is not the unit of viewing.

**The identity of a tour is `<screen>:<tour id>`**, as in the code today (`src/onboarding.js:78`).

| Case | Result |
|---|---|
| 3 files with the same `match`, 2 tours each | 6 separate tours in one list |
| One tour over 2 files or 2 pages | One item. One Done archives it on all its pages |
| A new tour in an old file | Only this tour is new. A file unit cannot do this |
| Tour ID, file or `screen` renamed | New uid. The tour is New. The old record stays, unused |
| File moved to a feature folder (decision 006, month 2) | Same as a rename (`docs/research/2026-12-25-granularity.md:175`) |
| Tour deleted | Not shown. If it comes back, the mark works again |
| Duplicate ID in one file | `#<n>` depends on the order. The spec is already reported as wrong |
| Tour with a bad or missing ID | `tour-<n>` depends on the position. Not stable |

Accept the reset after a rename in the first version. The error is safe: a person sees a tour again. Do not guess a rename from an equal hash: 2 tours can have equal content, and a wrong guess hides a new tour.

### Content hash

Hash the words that the person reads. If the hash differs from the record, the tour is "Updated".

| In the hash | Not in the hash |
|---|---|
| Tour `title` | `selector` |
| Order of the steps | `evidence` and its line numbers |
| For each step: `screen`, `key`, `title`, shown text, `press`, `go` | `status` (Draft or verified) |
| The note text, when the step has no `text` of its own (`src/onboarding.js:61`) | `short`, `meta`, `description`, file name |

- Collapse spaces before the hash. A formatter run must not bring back all tours.
- Use a small synchronous hash such as FNV-1a. It only detects edits. It is not a security control.
- Do not use the planned `lock.json`. It hashes claims, cited lines and selectors (`docs/decisions/007-check-ci.md:15`). A code change with the same words would bring back tours that look the same.
- Cost: a corrected spelling error also makes a tour "Updated".
- Limit: if the app changes and the notes do not, the tour stays in the Archive. `check` must find that problem.

## 8. Data model

### Keys

| Key | Store | Value |
|---|---|---|
| `demotime:seen:<project>:<profile>:<uid>` | localStorage | One JSON record |
| `demotime:done:<uid>` | localStorage | Old mark. Read once, then moved |

Example key: `demotime:seen:3f9a1c0b72de:default:items:add-item`

```json
{ "v": 1, "at": "2026-12-25T21:40:00.000Z", "hash": "9c1e07ab" }
```

| Field | Meaning |
|---|---|
| `v` | Record version. An unknown version reads as New and is not changed |
| `at` | Time of the mark, UTC. `null` for a mark that came from the old key |
| `hash` | Hash of the tour content at that time |

- `<project>` is the first 12 hex digits of the SHA-256 of the real path of the specs folder. The proxy computes it. The bar does not get the path.
- `<profile>` is `default` in the first version. Later names use only `a-z`, `0-9` and `-`, so the key can be parsed: `uid` itself contains `:`.
- Do not store the title, the page URL, the app user or the roles.

### Why one record for each tour

- Each write touches one key. 2 tabs that finish 2 tours cannot remove the mark of each other.
- One large document needs read, merge and write, and delete markers.
- One damaged record loses one mark, not all marks.

### Project

- 2 projects on the default port no longer mix their marks.
- A second worktree is another path, so it has its own history. A moved folder also starts again.
- If `config.json` does not load, the bar has no project. Then read no marks, write no marks and show all tours without badges.

### Move of old marks

After the specs load, look at `demotime:done:<uid>` for each loaded tour. If it is `'1'` and there is no new record, write a record with `at: null` and the present hash. Delete the old key only after the write is good.

- An edit before the move is not detected.
- If 2 projects shared an origin and a uid, the first project to load takes the mark.

## 9. Behavior rules

**Tabs.** Read the marks from storage at each render. Keep no copy in memory. On a `storage` event with a `demotime:seen:` key or with `key: null`, render the list again. For the same tour in 2 tabs, the last write wins.

**Reset.** 3 actions:

| Action | Scope | Confirmation |
|---|---|---|
| Undo | The last mark | No |
| Move back to New | One tour | No |
| Forget history | The active profile, all pages of this project | Yes |

"Forget history" removes only the `demotime:seen:<project>:<profile>:` keys. It keeps the Explore or Guided setting. Never call `localStorage.clear()`: it deletes the data of the app.

**Blocked storage.** If the write fails, show "History cannot be saved in this browser". Do not show "Moved to Archive".

**No proxy.** Then there is no bar and no Archive. The proxy injects the bar script, and the bar loads its data from `/__demotime/` (`src/bar.js:445-449`). Decision 005 (framework first) adds no import into the app. If a browser launcher replaces the proxy later (`docs/plan.md:55`), it must serve the same `config.json`. Marks then stay only if the launcher keeps its browser profile and origin: UNVERIFIED.

**Write to the app repo.** The injected script cannot write files. The proxy can: it is a Node process with the specs path. Option A does not use this.

**CLI.** With option A, no CLI command can show or clear the history. The Archive has the clear action. With option B, `demotime seen` and `demotime seen --clear` are possible. Decision 007 limits the commands to `serve`, `check`, `init` and `test` (`docs/decisions/007-check-ci.md:9`), so that needs a new decision.

### Test mode and demo mode

- `demotime test` is planned, not built (`docs/decisions/002-demotime-test-stays.md`). The plan uses one new browser context for the run (`docs/research/2026-12-25-cli-design.md:425`). A new context has empty storage [T]. So marks of a person do not reach a test run, and marks of a run disappear with the context.
- Rule 1: the test runner must not use a persistent browser profile.
- Rule 2: `window.__demotime.report()` must not depend on marks. An archived tour must still be checked.
- Do not detect a browser robot with `navigator.webdriver`. The tests of this repo must click Done and check the mark.
- **`--demo` is not the off switch.** It means fictional data. The sandbox always starts with it (`README.md:112`), and a current test expects a Done mark in demo mode (`test/crosspage.test.js:155-179`).
- **Live demo:** a presenter who shows a tour must not change their own history, and the audience must see all tours. Proposal: a switch "Pause history" in the foot of the tour list. While it is on, DemoTime saves no marks and the list shows all tours without the Archive row. It applies to one tab and stays on after a reload, as `demotime:open` does. The reserved flag `serve --presenter` (`docs/research/2026-12-25-cli-design.md:361`) must turn it on if it is built.

### Privacy

A list of done tours with times is a view history of a person. This is true also without a name.

1. With option A, the history stays in this browser. DemoTime sends it to no server, to no file and to no repo.
2. No team report "who has done what" is made from it.
3. Store the minimum: tour identity, hash, time of the last Done. Do not store opens, times on a step or partial progress.
4. Keep the history per project. A history for all projects has no use here and shows more.
5. The UI calls it "history", not "data" or "preferences".
6. Limit: scripts of the app run on the same origin. They can read, change and clear the marks. The keys contain screen names and tour IDs, which the app page can already read at `/__demotime/screens.json`.

If option B is selected, rule 1 changes. The file must be ignored by version control.

## 10. Option B contract, for a later step

File: `.demotime/.seen/history.json`. Write `.demotime/.seen/.gitignore` with `*` in it when the folder is made. A file name `<user>.json` is possible only after named profiles exist.

```json
{ "version": 1, "tours": { "items:add-item": { "at": "2026-12-25T21:40:00.000Z", "hash": "9c1e07ab" } } }
```

| Request | Body | Good answer |
|---|---|---|
| `GET /__demotime/seen.json` | - | 200 and the document. No file: 200 and an empty `tours` |
| `POST /__demotime/seen.json` | `{ "op": "mark", "uid": "items:add-item", "hash": "9c1e07ab" }` | 200 and the new document. The server sets `at` |
| `POST /__demotime/seen.json` | `{ "op": "forget", "uid": "items:add-item" }` | 200 and the new document |
| `POST /__demotime/seen.json` | `{ "op": "clear" }` | 200 and an empty `tours` |

The client sends one operation, never the full document. Then an old tab cannot restore a cleared mark.

| Status | Cause |
|---|---|
| 400 | Bad JSON, unknown `op`, bad `uid` or `hash` |
| 403 | Bad host, or `Origin` is absent or is not `http://<Host>` |
| 405 | Another method |
| 413 | Body larger than 4 KB |
| 415 | Content type is not `application/json` |
| 500 | The file cannot be read or written, or it is damaged. Never replace a damaged file |

Do the writes one after the other in the process. Write a temporary file, then rename it. 2 proxies on one folder can still lose a mark.

## 11. Minimal implementation plan (option A)

Step 0. Owner accepts the scope exception. Do the logout check in a real app.

1. **New file `src/seen.js`.** Pure functions with the storage as a parameter, so Node tests can import it.
   - `createSeen({ storage, project, profile, now })` returns `stateOf(tour)`, `mark(tour)`, `forget(tour)`, `clear()` and `adopt(tours)`.
   - `hashTour(tour)` and `isSeenKey(key, project)`.
   - Each storage access catches errors. The read of `window.localStorage` itself can throw.
2. **`src/proxy.js`**
   - `OWN_FILES` (`:10`): add `seen.js`.
   - `createProxy` (`:24`): compute `project` once and give it to `serveOwn` (`:168`).
   - `serveOwn` (`:175`): return `{ demo, project }`. No new endpoint.
3. **`src/bar.js`**
   - `loadSpecs` (`:444-477`): keep `config.project`, as `demo` is kept at `:446`.
   - The `createOnboarding` call (`:105`): give it the `seen` object, as it gets `isDemo` now.
   - After `loadSpecs()` (`:136-148`): create `seen`, then call `adopt()` before the first render.
   - Add one `storage` listener that asks Onboarding to render its list again.
   - `:654-655`: keep the Onboarding button enabled when the page has tours and all are done. This is true today if `pageTours` is not filtered.
   - **Do not filter in `pageTours` (`:572`).** A tour that leaves this list ends at once (`src/onboarding.js:270`). An empty list turns Onboarding off (`:557`), and the person cannot open the Archive.
4. **`src/onboarding.js`**
   - `finish` (`:1197`): call `seen.mark(t)` in place of `save(DONE_KEY ...)`.
   - `isDone` (`:958-960`): replace with `seen.stateOf(t)`.
   - `sheetHtml` (`:934-956`): split the rows into the main list and the Archive folder. New counts at `:953`. New badge order at `:938-947`.
   - The sheet click handler (`:994-1003`): folder open and close, row check, "Move back to New", "Forget history".
   - `pickAuto` (`:506-514`) and `pickJob` (`:96-108`): prefer New and Updated tours. Return no tour when all are done.
   - Explore: add the "Mark done" button after the steps.
   - Keep `DONE_KEY` (`:196`) only for `adopt()`.
   - The returned object (`:1248`): add `refresh()`.
   - Do not add `hash` to the result of `checkTours` (`:79`). `test/tours.test.js:31-44` compares the full object.
5. **`src/cli.js`**: no change.
6. **Documents**: `README.md:166`, `:172`, `:244`, the storage table in `docs/specs/2026-12-07-onboarding-design.md:77-87`, and a new decision record for the scope and the storage choice.

"Pause history" is a small separate step after item 4, if the owner wants it in the first version.

## 12. Test matrix

The tests use `node:test`, `node:assert/strict` and installed Chrome. Names follow the present style.

### Unit: new `test/seen.test.js`, with a fake storage

| Test | Expect |
|---|---|
| `a tour with no record is new; mark makes it done` | `new`, then `done` |
| `the record has a version, a time and a hash, and nothing else` | `deepEqual` with a fixed `now` |
| `a new title, step order or step text makes the tour updated` | `updated` for each |
| `status, meta, short and spaces do not change the hash` | Same hash |
| `an edit of the note text changes a step that has no own text` | `updated` |
| `two projects with the same uid do not share a mark` | `new` in the second |
| `two profiles with the same uid do not share a mark` | `new` in the second |
| `bad JSON, a wrong type and an unknown version read as new` | No throw. Unknown version unchanged |
| `storage that throws on read or write: all tours are new, nothing breaks` | No throw |
| `without a project nothing is read or written` | Storage is empty |
| `forget removes one mark; clear removes only this project and profile and leaves the keys of the app` | App key still there |
| `adopt moves an old done mark once and deletes the old key` | Record with `at: null` |
| `adopt keeps the old key when the write fails, and does not replace a new record` | Old key still there |
| `a renamed tour is new; a deleted tour that comes back is done` | As stated |

### Proxy: `test/proxy.test.js`

| Test | Change |
|---|---|
| `own files: ...` (`:163-176`) | Add `seen.js` to the list |
| `config.json: demo is false by default ...` (`:233-244`) | The `deepEqual` fails with the new field. Update it |
| New: `config.json: the project is the same for one specs folder, differs for another, and shows no path` | 12 hex digits |

### Browser: `test/onboarding.test.js` and `test/crosspage.test.js`

| Test | Expect |
|---|---|
| Update `Guided: Done marks the job, also after a reload ...` (`onboarding.test.js:269-292`) | After the reload, the tour is in the Archive |
| Update the key check (`crosspage.test.js:179`) | Read the new key |
| New: `End tour and Escape do not archive the tour` | Still in the main list |
| New: `Mark done in Explore and the row check archive the tour; Undo brings it back` | Both controls |
| New: `first run: no New badge, no Archive row, the help line` | Empty history |
| New: `all tours done: the main list says so, the Onboarding button stays enabled, the Archive has them` | Empty state |
| New: `the Archive opens an old tour, and it runs again; Move back to New` | Guided starts |
| New: `the bar does not pick an archived tour by itself` | `pickAuto` |
| New: `Done in one tab moves the tour in the other tab` | 2 pages in one context, no reload |
| New: `two tabs finish two tours: both are in the Archive` | Both marks |
| New: `Forget history; the storage of the app and the Explore setting stay` | App key still there |
| New: `an edited spec brings the tour back as Updated` | Change the reply with `page.route` |
| New: `the app clears localStorage: the tours are new, the bar still works` | No page error |
| New: `an old demotime:done mark puts the tour in the Archive with no date` | Migration |
| New (if built): `Pause history: Done saves nothing, the list shows all tours` | No new key |

### Both stacks: new `test/e2e-archive.test.js`, with `eachStack`

| Test | Expect |
|---|---|
| `finish a tour, load the page again: only new tours in the list, the old one in the Archive` | Same on node and react |
| `a tour across pages is archived one time, under the screen where it starts` | `items:add-item` |
| `another app user in the same browser sees the same Archive` | `t.goto(path, user)` |
| `a new browser context has no marks` | Isolation |

### Only with option B

- A temporary specs folder for each test, as in `test/proxy.test.js:26`. Never the sandbox folder.
- Each error in section 10, with a check that the file did not change.
- 20 `mark` requests at the same time: 20 marks in the file.
- `demotime test` changes no file under `.demotime/.seen/`.

## 13. Open decisions for the owner

| # | Question | Default answer |
|---|---|---|
| 1 | Accept an exception to "no new browser features" (`docs/plan.md:14`)? | Yes, for the first version only |
| 2 | Storage: browser (A) or proxy file (B)? | A. B only if the logout check fails |
| 3 | Who is the user? | One default profile for each browser. Named profiles later |
| 4 | Can DemoTime archive a tour automatically? | No. Only a click on a Done control |
| 5 | What is the unit? | The tour |
| 6 | Does Explore get "Mark done", and the row a check button? | Yes |
| 7 | Folder in the list, or a tab "New / Archive"? | Folder, closed, at the end of the list |
| 8 | All tours done: what does the bar show? | No tour, with a hint to open the list |
| 9 | Does an edited tour come back as "Updated"? Spelling corrections too? | Yes |
| 10 | Does a change of the roles on the card of step 1 bring a tour back? | No in the first version |
| 11 | Rename or move: keep the mark? | No. The tour is New again |
| 12 | Do worktrees share a history? | No. Later: an optional `project` name in config |
| 13 | Does `--demo` stop the history? | No |
| 14 | "Pause history" for live demos in the first version? | Yes, for one tab |
| 15 | What happens to old "Done" marks? | They go to the Archive, without a date |
| 16 | Feature folders (decision 006, month 2) before or after this feature? | Before, if possible. A move resets the marks |
| 17 | Can a team see the history of its people? | No |
| 18 | A CLI command for the history? | No with A. Needs a new decision with B |

## 14. Risks

| Risk | Effect | Action |
|---|---|---|
| The app clears `localStorage` on logout | All tours are new again | Do the logout check first. If it fails, use option B |
| The port changes, or `127.0.0.1` in place of `localhost` | Separate history | Say it in the README. The CLI prints one URL (`src/cli.js:43`) |
| Many worktrees | Separate history for each | Accept, or add a `project` name |
| Agents edit specs often | Many "Updated" tours | Measure it. If it is too much, reduce the hash to titles and step order |
| An edit of a shared note | Several tours become "Updated" | Same action |
| Feature folders change screen names | Marks of moved files are lost | Decision 16 |
| 2 people use one browser profile | One history | Say it in the UI. Named profiles later |
| Existing tests count rows or expect the Done badge | Tests fail | Update the tests in section 12 with the change |
| A filter in the wrong place (`pageTours`) | Running tours end, the Archive cannot open | Filter only in `sheetHtml`, `pickAuto` and `pickJob` |
| Safari can delete script storage after days with no use: UNVERIFIED for `localhost` | Marks are lost | The tests use only Chrome |
| Main changes during this research | Line numbers move | Check the numbers again before the build |

## 15. Sources

- 3 worker reports of 25 December 2026: code archaeology, UX design, storage design. They are the base of sections 2 to 12.
- The orchestrator read the [S] lines again in main: `docs/plan.md:14`, `:58`; `src/onboarding.js:78`, `:196`, `:506`, `:934`, `:943-944`, `:958-960`, `:1026`, `:1187`, `:1197`, `:1222`; `src/bar.js:16`, `:138`, `:445-446`, `:557`, `:572-573`, `:654-655`; `src/proxy.js:5`, `:10`, `:13`, `:36`, `:168`, `:175`; `src/cli.js:13`, `:42`; `test/crosspage.test.js:179`; `test/onboarding.test.js:269`; `docs/decisions/006-granularity.md:9-18`; `.gitignore`.
- All other line numbers come from the worker reports and were not read again.
- Not done: a run of the test suite, and the logout check in a real app.
