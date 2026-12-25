# Filter annotations and tours by release or date

- Date: 25 December 2026
- Status: proposal. The owner did not confirm the field names or the open decisions in section 6.5.
- Extends: decision 008 (`docs/decisions/008-seen-archive.md` in main) and [2026-12-25-seen-archive.md](2026-12-25-seen-archive.md)
- Scope: design only. No code changed. No test ran.
- Line numbers: `src/*.js` = main (`/Users/strdr4605/P/OSS/demotime`). `src/cli/*`, `src/spec/*` = `/Users/strdr4605/P/OSS/demotime-cli`, which is not merged into main. Check the numbers again before the build.

## Short answer

1. **Source of truth: explicit fields in the spec.** `release` or `since`, on the screen file, the tour or the annotation. The nearest one wins.
2. `config.json` gets `releases`, a list with the newest release first. **The list order is the version order.** DemoTime does not read semver.
3. The bar gets one "Since" control. It applies to the tour list and to Inspect. The default is **All**.
4. The filter and the Archive are 2 different questions. The filter asks "when did the app get this?". The Archive asks "did I finish this?".
5. In Inspect, the filter dims the other parts. It does not remove them: a removed part loses its click protection (section 3.4).
6. Git and jj are not a source at runtime.
7. **The fallback in decision 008 does not work as written.** Section 2.3 gives the reason and a replacement.

## 1. Data model

### 1.1 Keys

| Key | Type | Meaning |
|---|---|---|
| `release` | string, an `id` from `config.json` | The app got this item in this release |
| `since` | string, `YYYY-MM-DD` | The app got this item on this date. For apps without releases |
| `changed` | object with `release` or `since` | The behavior of this item last changed then. Optional |

The 3 keys describe the **app**, not the spec file. A note that somebody writes today about an old button is not a new feature.

| Level | `release` / `since` | `changed` | Reason |
|---|---|---|---|
| Screen (the file) | Yes | No | The default for all annotations and tours in the file |
| Tour | Yes | Yes | |
| Annotation | Yes | Yes | |
| Step | No | No | A step points to an annotation. It uses the version of that annotation |
| Permission | No | No | A changed permission is a change of its annotation |
| State | No | No | States mode is frozen (`docs/plan.md:58`) |

`.demotime/screens/items-export.json`, a feature file for `/items`:

```json
{
  "$schema": "../screen.schema.json",
  "screen": "items-export",
  "title": "Items: export",
  "match": "/items",
  "release": "0.4.0",
  "annotations": {
    "export": { "selector": "#export", "does": "Downloads the list as CSV." },
    "delete": {
      "selector": ".item:first-child .delete",
      "does": "Deletes the item. A confirmation opens first.",
      "release": "0.2.0",
      "changed": { "release": "0.4.0" }
    }
  },
  "tours": [
    { "id": "export-items", "title": "Export the items", "steps": [{ "key": "export", "short": "Export", "title": "Download the list" }] }
  ]
}
```

`export` and `export-items` get `0.4.0` from the file. `delete` has its own values.

### 1.2 How an item gets its version

1. The item has `release` or `since`: use it. Do not mix it with the values of the file.
2. Else, use `release` or `since` of its file.
3. Else, the item is **undated**.

`changed` is never inherited. An undated item can have `changed`: "old, date unknown, changed in 0.4.0" is correct.

An item with both `release` and `since`: `release` wins and `check` warns.

Undated does not mean old. The bar must not say "old". It says "no version".

### 1.3 `config.json`

```json
{
  "version": 1,
  "target": "http://localhost:3000",
  "releases": [
    { "id": "next" },
    { "id": "0.4.0", "date": "2026-12-25" },
    { "id": "0.3.0", "date": "2026-11-20", "title": "Roles" },
    { "id": "0.2.0", "date": "2026-10-02" }
  ]
}
```

- `id`: necessary, unique. `date`: optional. `title`: optional, shown in the menu.
- The newest release is first, as in a changelog.
- A release without a date is not shipped yet. Only the entries at the top of the list can have no date.
- When `next` ships, the owner changes its `id` and adds the date. All spec files that name `next` must change too. `check` finds each one that was forgotten (`release/unknown`).

### 1.4 Schema

In `schema/screen.schema.json`:

| Change | Detail |
|---|---|
| New `$defs.release` | `"pattern": "^[A-Za-z0-9][A-Za-z0-9._+-]*$"`, `"maxLength": 40`. `$defs.id` cannot be used: it does not permit dots |
| New `$defs.date` | `"pattern": "^[0-9]{4}-(0[1-9]\|1[0-2])-(0[1-9]\|[12][0-9]\|3[01])$"` (without the `\` before each bar, which is for this table only). The `$comment` of the schema forbids `format` |
| New `$defs.changed` | A closed object with `release` and `since`, `anyOf` one of them is required |
| Screen | Add `release`, `since` |
| `$defs.tour`, `$defs.annotation` | Add `release`, `since`, `changed` |

`releases` is not in this schema. A `config.schema.json` does not exist yet; `src/cli/config.js` is the only judge of `config.json`.

The keys cannot go in `meta`: DemoTime never reads `meta`.

### 1.5 Rules of `check`

| Rule | Severity | When | Where |
|---|---|---|---|
| `release/format` | error | `release` is not a string of the permitted form | Schema and code |
| `since/format` | error | `since` does not have the form `YYYY-MM-DD` | Schema and code |
| `changed/shape` | error | `changed` is not an object, or has neither `release` nor `since` | Schema and code |
| `key/unknown` (exists) | error | Another key in `changed`, or one of the keys on a step or a state | Schema and code |
| `since/calendar` | error | The date does not exist, for example `2026-02-30` | Code only |
| `release/unknown` | warn | The `id` is not in `releases`, or the config has no `releases` | Code only |
| `release/both` | warn | `release` and `since` on one item | Code only |
| `changed/order` | warn | `changed` is before the first version of the item | Code only |

- The 4 "code only" rules go in `CODE_ONLY_RULES` (`src/spec/rules.js:55`). Else the schema parity test fails.
- Decision 008 says "must exist in config" in one line and "warn" in another. This note uses **warn**: one branch can add the spec before another branch adds the release, and the bar can still show the item.
- No rule for a missing version. Old specs stay correct without an edit.
- No rule compares a date with today. The result of `check` must not depend on the day.
- Problems in `releases` (bad shape, two equal ids, a dateless entry below a dated one) are exit code 2 with `file:line:column`, as for each other key of `config.json` (`src/cli/config.js:57-60`). They also stop `serve`, which reads the same file.

### 1.6 Compatibility

| Case | Result |
|---|---|
| Old spec, new DemoTime | No change. All items are undated. The bar shows no "Since" control |
| New spec, old bar | The bar ignores the keys |
| New spec, old `check` | `key/unknown` errors, because each object is closed. Update DemoTime before the specs |
| New `config.json`, old CLI | Exit code 2, unknown key `releases`. The same action |
| Old copy of the schema in the project | The warning `schema/stale` tells it |
| Content hash of decision 008 | Must not include the 3 keys. Else a release label makes each finished tour "Updated" |
| `lock.json` of decision 007 | Must not include them. A release label is not a claim about the code |

### 1.7 Many files for one page (decision 006)

- The version belongs to `(file, key)`, not to the page. Two files with `match: "/items"` can have different releases.
- A new feature in its own file needs **one** line: `release` at the top. This is the main reason for the screen level.
- A new annotation in an old file needs its own `release`.
- The bar reads all files anyway. The filter adds no request.
- When a file moves to a feature folder, its version stays, because it is in the file. The seen mark does not stay (A11).

## 2. Sources of truth

### 2.1 Comparison

| | A. Explicit fields | B. Git or jj tags and commit dates | C. `lock.json` | D. Seen timestamps |
|---|---|---|---|---|
| Work for the author | One line for each feature | None | None | None |
| Untagged repo | Works | No release names. Dates only | - | Works |
| jj | Works | Needs a second code path. A rewrite makes a new commit | - | Works |
| Squash or rebase merge | Works | The date becomes the merge date. The single commits are gone | - | Works |
| Spec text edited or formatted | No effect | Blame says "today" for an old feature | - | No effect |
| Code moved to another file | No effect | Blame of the evidence lines says "today" | - | No effect |
| Spec written long after the feature | Correct | Wrong: shows the date of the note | - | Wrong |
| Specs in a private folder (`--specs`) | Works | The spec has another history than the app | - | Works |
| Same answer for all persons | Yes | Only with a full clone. A shallow CI clone fails | - | No |
| Can be wrong because of a person | Yes: forgotten or wrong | No | - | No |
| Has the data today? | No: needs the new keys | Yes, in part | No dates (decision 007) | No (section 2.3) |

Facts that support the comparison:

- This repo has no tags. `jj log -r 'tags()'` prints nothing.
- In this repo the author time and the committer time of the newest change are 3 hours apart (18:41 and 21:45 on 25 December 2026). A tool that reads commit dates must choose one, and both can be wrong.
- `docs/research/2026-12-25-ci-prove.md:178`: a jj rewrite or a squash removes a recorded commit. `:644`: git needs a process, a history and a commit that jj can rewrite.
- `ci-prove.md:312`: `/usr/bin/git` 2.39.5 failed in this workspace, and jj worked.

### 2.2 Recommendation

**Primary: A, explicit fields.** It is the only source that says when the *app* changed, gives one answer to all persons, and needs no process in the proxy.

**Not a source: B.** An agent or a person can read tags while they write a spec, and then write the result in `release`. That is an aid for the author. It is not a fallback in the bar. The draft and update skills (plan, month 2) are the place for it. No new CLI command: decision 007 fixes the 4 commands.

**Not a source: C.** Decision 007 keeps dates out of the lock file.

### 2.3 The automatic fallback

Decision 008 proposes: "New since last visit uses the seen history timestamps". This cannot work with the record of decision 008:

1. The record has `at` only for tours that are **Done**. A4 says that an open does not make a mark. Thus no "last visit" exists.
2. `at` says when the person finished a tour. It does not say when an item appeared.
3. Annotations have no record.

What works without metadata:

| Level | Fallback | Needs |
|---|---|---|
| Tours, first version | The badges New and Updated of decision 008. They come from the record and the hash | Nothing more |
| Tours and annotations, optional later | **First seen here**: the browser keeps a list of the items that it knows. An item that is not in the list gets the date of today | One new key, and an owner decision |

"First seen here", if the owner accepts it:

- Key: `demotime:known:<project>:<profile>`. Value: `{ "v": 1, "items": { "<file>:<kind>:<key>": "2026-12-25" } }`.
- First run: each item gets `null` = "was here before". Thus the first run does not say that everything is new.
- After 3 weeks away, all new items get the date of the return. This is what "new since my last visit" means.
- The filter uses this date only when an item is undated. The label is then "First seen here on 25 Dec", never "New in ...".
- A renamed item looks new. A second browser has other dates.
- It records what the spec files had, not what the person opened. But section 9 of the seen report says to store only Done. The owner must accept this exception.

## 3. The bar

### 3.1 Placement

One control for the full bar, between the mode buttons and the summary (`src/bar.js:1165-1171`). It is not in the tour sheet only, because Inspect has no sheet.

```text
[DemoTime v] [Inspect | Onboarding | States]  [Since: 0.4.0 v]   ● 3 of 14 since 0.4.0 · 1 on other tabs
```

- No `releases` and no dated item in any file: the control is not there.
- States mode: the control is hidden. The filter has no effect on states.
- A filter other than All: the control has the accent color and shows its value. A person must see at once why the list is short.
- While a tour runs, the control is disabled, as the tour name button is (`src/onboarding.js:605`).

### 3.2 Menu

```text
Show
(•) All
( ) Not done yet                      tours only
Since a release
( ) next · not released
( ) 0.4.0 · 25 Dec 2026 and later
( ) 0.3.0 · Roles · 20 Nov 2026 and later
Since a date
( ) Last 7 days
( ) Last 30 days
( ) From [ 2026-12-01 ]  to [ today ]
```

| Option | Tours | Annotations |
|---|---|---|
| **All** | Main list + Archive folder | All |
| **Not done yet** ("New (unseen)" in decision 008) | Main list only: New and Updated. No Archive folder | No effect: annotations have no history |
| **Since a release** | This release and each release above it in the list | Same |
| **Since a date** | This date and later | Same |
| **Custom range** | From and to, both included | Same |

- "Not done yet" is almost the same as All, because the Archive folder is closed already. Recommendation: leave it out of the first version (open decision 4).
- The custom range comes after the first version. "Since" answers the request of the user.
- The menu shows the newest 6 releases, then "Older releases".
- Each option shows its number of matches on this page: `0.4.0 · 25 Dec 2026 and later   2 tours, 3 parts`.
- Keyboard: a radio group, arrow keys, Escape closes the menu before it ends Inspect.

### 3.3 The tour sheet

The filter applies to the main list **and** to the Archive folder.

```text
Tours on this page · 2 of 5 since 0.4.0            [Show all]
  Export the items      3 steps · 0.4.0                  New
  Add an item           5 steps · 1 new step             New
> Archive (1)
```

- The version is **text in the small line** of the row. It is not a badge.
- The badges **New** and **Updated** stay for the history of decision 008. One word must not have 2 meanings in one list.
- Badge order does not change: Open now, N steps missing, Updated, New, Draft.
- The current tour does not match the filter: its row stays, with "Not in this filter" in the small line. The filter never changes the selected tour of the person.

### 3.4 Inspect

- A part that matches: the dashed frame of today.
- A part that does not match: no frame. Hover still opens its card.
- The card has the version in the meta line (`src/bar.js:823`): `New in 0.4.0` or `Changed in 0.4.0`. It shows with each filter, also All. An undated item shows nothing.
- `Changed in` replaces `New in` when `changed` is there. The tooltip then has both.

**Do not remove filtered parts from `visible`.** Inspect stops the click on a part only when the part is in this map (`entryFor` at `src/bar.js:435`, `onPress` at `:401`, `onSubmit` at `:416`). The guard of a tour uses the same map (`:333`). A part that is not in the map gets a real click: "Delete" would delete the item during a demo.

### 3.5 Tours whose steps have different versions

A tour matches when one of these is true:

1. The version of the tour, or its `changed`, matches.
2. The version or `changed` of the annotation of one step matches.

| Rule | Reason |
|---|---|
| Case 2 shows "1 new step" in the small line | The tour is old, and the reason for the match must be visible |
| Case 1 is above case 2 in the list | The new tours come first |
| The tour always runs **all** its steps | Step 4 can need the modal that step 3 opened |
| In a filtered list, the step row marks the matching steps with a dot | The presenter can move fast to the new part |
| A step on another page uses the annotation in the file of that page | `step.spec` has it already (`src/bar.js:470`) |
| A step that points to no annotation does not count | It has the "missing" state already |

### 3.6 Remembered for each browser

- Key: `demotime:filter:<project>:<profile>`, in `localStorage`. Without `<project>`, 2 apps on one port share a filter for releases that only one of them has.
- Value: `{ "v": 1, "kind": "release", "id": "0.4.0" }`, or `kind` `all`, `days` with `days`, `range` with `from` and `to`.
- "Last 7 days" is stored as a number of days, not as a date. It moves with the calendar.
- Bad JSON, an unknown `v`, or a release that is not in the list: use All. For the unknown release, show once "Release 0.4.0 is not in the list. All items are shown."
- "Forget history" does not delete the filter. The filter is a setting.
- `load` (`src/onboarding.js:1251`) accepts only listed strings. The filter needs its own reader.

**Default for all persons, also a returning one: All, with badges.** A default filter hides content that nobody asked to hide, and the Archive already moves finished tours away.

### 3.7 States of the control and empty states

| State | Text |
|---|---|
| Specs are loading | The control is not there |
| No version data | The control is not there |
| Undated items, filter on | "3 parts have no version" in the menu, under the options. The items do not match |
| No match on this page | "No tours since 0.4.0 on this page. [Show all]" |
| No match here, matches on other pages | "Nothing here since 0.4.0. On other pages: Items (2), Settings (1)" |
| Matches exist, all are Done | "All done since 0.4.0. 1 in the Archive." |
| Inspect, no match | Summary: "0 of 14 since 0.4.0". No frames. Hover still works |
| Matches in a closed tab of the app | "1 on other tabs", as today (`src/bar.js:638`), with only the matches counted |
| `localStorage` throws | The filter works until the page goes away |

The list "On other pages" counts over all files, because a person who looks for the newest features does not know their pages. In the first version the names are text, not links: a `match` with `:id` has no address without `example`.

The Onboarding button stays enabled when the page has tours and none match. Else the person cannot open the sheet to see "Show all".

## 4. Dates and order

### 4.1 Added and changed

- An item matches when its first version **or** its `changed` version matches.
- `changed` keeps the last change only. It is not a history. The changelog of the app has the history.
- The author writes `changed` when a person who knows the feature must learn it again. A corrected word in the note is not a change.
- `Changed in 0.4.0` (the app, set by the author) and `Updated` (the text differs from the text that I finished, from the hash) are different facts. Both can show on one tour.

### 4.2 Releases and dates together

| Filter | Item has `release` | Item has `since` |
|---|---|---|
| Since release R | Its position in the list is R or above | Its date is **after** the date of the release directly below R |
| Since date D | The date of its release is D or later. A release without a date always matches | Its date is D or later |
| Range D1 to D2 | The date of its release is in the range. A release without a date does not match | Its date is in the range |

The top right cell needs a reason. Work of 20 December ships in 0.4.0 on 25 December. A comparison with the date of 0.4.0 would hide it. The comparison is thus with 0.3.0, 20 November.

- R is the last entry of the list: each item with `since` matches.
- The release directly below R has no date (2 releases at the top are not shipped): an item with `since` does not match R. No date tells in which of the 2 releases it ships.
- The item names an unknown release: the bar uses it as undated.

### 4.3 List order, not semver

| | List order | Semver |
|---|---|---|
| `2026.12`, `Winter`, `v41`, `next` | Works | Fails |
| `0.10.0` after `0.9.0` | Correct | Correct. A text sort is wrong |
| Backport `0.3.1` shipped after `0.4.0` | The owner chooses the position | `0.3.1` is below `0.4.0` |
| Needs a parser | No | Yes. The package has no runtime dependencies |
| Mistake | A release at the wrong position | None |

The list order decides "since a release". The dates decide "since a date". They can disagree after a backport. That is not an error, thus `check` does not report it.

### 4.4 Time zone

- `since`, `date`, `from` and `to` are calendar dates. They have no time and no zone.
- Compare them as text. `YYYY-MM-DD` has the correct order as text.
- Do not use `new Date('2026-12-25')`. It is midnight UTC, and it shows 24 December in America.
- Only "Last 7 days", the default of "to", and "First seen here" need today. Use the local date of the browser: year, month and day of a local `Date`, not `toISOString()`.
- "Last 7 days" = today and the 6 days before it.
- Two persons in different zones can see a difference of one day for "Last 7 days". They see no difference for a release or a fixed date.
- `at` of the seen record is a moment in time. Never compare it with `since`.

## 5. The filter and the seen history

Two independent facts:

| | Matches the filter | Does not match |
|---|---|---|
| **New** | Main list | Hidden |
| **Updated** | Main list | Hidden |
| **Done** | Archive folder | Hidden |

Rules:

1. First divide the tours into the main list and the Archive (decision 008). Then apply the filter to each part.
2. **A Done tour that matches "Since 0.4.0" stays in the Archive folder.** It is not in the main list, and it is not lost. The folder shows its filtered count. The person asked for the latest additions, and "I know this one already" is still true.
3. If the only matches are Done, the sheet says so and names the Archive. Do not open the folder automatically.
4. A new `changed` value does not bring a Done tour back. Only the hash does. Else one fact has 2 judges. In practice the author also edits the text, and the hash changes.
5. The filter never writes to the seen history. Done, "Move back to New" and "Forget history" never change the filter.
6. "Pause history" (A14) stops Done marks. The filter still works and is still saved.
7. `--demo` has no effect on the filter.
8. Annotations have no seen state. Only the version part applies to them.
9. A person who used DemoTime before the update has no change: the filter is All.

Automatic choice of a tour (`pickAuto`):

| Order | Choice |
|---|---|
| 1 | The tour of the open tab, also when it does not match. The person is there now |
| 2 | A match that is New or Updated |
| 3 | No match that is New or Updated: no tour, and the hint "Open the list" of A8 |

A tour that goes on from the page before (`resumeSaved`, `src/onboarding.js:351`) ignores the filter.

## 6. Plan

### 6.1 Order

1. The owner answers the decisions in section 6.5. Record them in decision 008 or a new decision.
2. Merge the CLI branch. Main has no reader for `config.json`.
3. Build Archive (seen report, section 11). The filter uses its `project` value and its new sheet.
4. Data: schema, rules, config. This part is useful alone: authors can start to write `release`.
5. Labels in the card and the tour rows.
6. The filter: All, Since a release, Since a date.
7. Later, only if asked: custom range, "First seen here", links to other pages.

`docs/plan.md:14` says "No new browser features". Steps 5 and 6 need the same exception as Archive.

### 6.2 Files

**Data (step 4)**

| File | Change |
|---|---|
| `schema/screen.schema.json` | Section 1.4 |
| `src/spec/rules.js` | `CODE_ONLY_RULES` (`:55`): 4 rules. `checkScreen` (`:78`): new option `releases`. `SCREEN_KEYS` (`:109`), `ANNOTATION_KEYS` (`:110`), `TOUR_KEYS` (`:228`). One new generator `versionRules(object, at, releases)`, called from `screenRules` (`:125`), `annotationRules` (`:176`) and `tourShape` (`:298`). Add the keys to the typedefs |
| `src/cli/config.js` | `Config` typedef (`:9`), `KEYS` (`:13`): `releases: releasesProblem` |
| `src/cli/check.js` | `run` (`:61`), `checkScreens` (`:120`), `checkContent` (`:149`): pass `config.releases ?? []` |

- `checkScreen` without the option `releases` does not run `release/unknown`. An empty list means "the config has no releases", and the rule runs.
- `releasesProblem` reports the position of the key `releases`, as the other keys do. The message names the index of the bad entry.

**Browser (steps 5 and 6)**

| File | Change |
|---|---|
| New `src/since.js` | Pure functions without a page: `versionOf(item, spec)`, `matches(version, filter, releases, today)`, `matchTour(tour, filter, releases, today)` returns `null`, `'tour'` or the number of matching steps, `labelOf(version)`, `readFilter(storage, project, releases)`, `writeFilter(...)`, `localToday(now)` |
| `src/proxy.js` | `OWN_FILES` (`:10`): `since.js`. `createProxy` (`:24`): new setting `releases`. `serveOwn` (`:175`): the answer is `{ demo, project, releases }` |
| `src/cli/serve.js` | `makeProxy` call (`:46`): pass `config.releases ?? []` |
| `src/bar.js` | `mount` (`:1165-1171`): the control and its menu. `loadSpecs` (`:446`): keep `config.releases ?? []`. `render` (`:637-641`): the filtered counts. `draw` (`:749`): frames only for matches. `cardHtml` (`:823`): the label. `createOnboarding` call (`:105`): give it the filter. `controls` (`:1056`): the new control takes part in the open animation |
| `src/onboarding.js` | `sheetHtml` (`:934`): filter, counts, small line, empty states. `pickAuto` (`:506`): the order in section 5. `stepHtml` (`:640`): the dot. `renderMid` (`:605`): disable the control while a tour runs |

- **No change in `pageTours` (`src/bar.js:572`) and in `entries` (`:540`).** A tour that leaves the list ends (`src/onboarding.js:270`). An empty list turns Onboarding off (`src/bar.js:557`). Tour steps need all entries.
- **No change in the result of `checkTours` (`src/onboarding.js:79`).** `test/tours.test.js:31-44` compares the full object. It drops the raw keys. Thus `loadSpecs` must add the version next to `tour.spec` (`src/bar.js:469`). Find the raw tour by its `id` in `spec.tours`.
- The proxy gets `releases` at start. A new release needs a restart of `demotime`. A changed spec needs only a page load, as today.

**Documents**: `README.md`, the keys and the filter. The draft and update skills, when they exist: "write `release` for a new feature".

### 6.3 Test matrix

Unit, new `test/since.test.js`:

| Test | Expect |
|---|---|
| `the item wins over its file; without both it is undated` | 3 cases |
| `an item with "since" in a file with "release" uses only "since"` | No mix |
| `changed is not inherited` | Undated annotation |
| `since a release: this one and those above it` | Ids `next`, `0.10.0`, `0.9.0`, `Winter` |
| `since a release: a dated item from between 2 releases matches the later one` | 20 December matches 0.4.0 |
| `since the last release of the list: each dated item matches` | |
| `2 releases without a date: a dated item does not match the upper one` | |
| `since a date: a release without a date matches; in a range it does not` | |
| `an unknown release is undated` | No throw |
| `a changed item matches by its change` | Old item, new change |
| `a tour matches by itself, or by the number of its steps` | `'tour'`, `1`, `null` |
| `a step on another page uses the annotation of that page` | |
| `today is the local date` | `TZ=America/New_York` and `TZ=Pacific/Auckland`, near midnight |
| `last 7 days has 7 days` | Both limits |
| `a filter with bad JSON, an unknown version or an unknown release is All` | |
| `storage that throws: the filter is All, and a write does nothing` | |

Unit, files that exist:

| File | Change |
|---|---|
| `test/rules.test.js` | Each rule of section 1.5, with pointer and severity. `release/unknown` with no option, an empty list and a list |
| `test/schema.test.js` | Add the keys to `FULL` and to the corpus. The parity test must stay at 0 differences |
| `test/cli.test.js` | `releases`: good, bad shape, equal ids, dateless entry below a dated one: exit code 2 with a position. `release/unknown` alone: exit code 0 |
| `test/proxy.test.js` | `config.json` (`:233-244`): the `deepEqual` gets `releases`. The own files (`:163-176`) get `since.js` |
| `test/seen.test.js` (from Archive) | `release, since and changed do not change the hash` |
| `test/tours.test.js` | No change. If it fails, the version is in the wrong place |

Browser, new `test/e2e-since.test.js`, with `eachStack`:

| Test | Expect |
|---|---|
| `without version data the bar has no Since control` | The present sandbox specs |
| `Since 0.4.0 shows only the matching tours; Show all brings the others back` | Counts in the head |
| `an old tour with one new step is in the list, and it runs all its steps` | "1 new step" |
| `a finished tour that matches is in the Archive, not in the main list` | "Archive (1)" |
| `Inspect: only the matches have a frame` | Number of `.box` |
| **`Inspect: a click on a part outside the filter does not reach the app`** | Delete does not delete |
| `the card says New in or Changed in` | |
| `the filter stays after a reload and after a page change` | |
| `a stored release that is gone: All, with one message` | |
| `no match here: the empty state names the other pages, and Onboarding stays enabled` | |
| `a tour across pages goes on when the filter does not match it` | |
| `Forget history does not change the filter` | |
| `the open tab keeps its tour, also outside the filter` | |

Use `page.route` or a temporary specs folder for the version data. Do not add releases to the sandbox specs before the "without version data" test has its own fixture.

### 6.4 Risks

| Risk | Effect | Action |
|---|---|---|
| Authors forget `release` | New features do not match | Show "N parts have no version". The skills write the key. Use the file level |
| `release` on a file stays while new items go in | A new item looks old | The review of the spec change. No rule can find this |
| The filter removes parts from `visible` | A click reaches the app in a demo | Section 3.4 and its test |
| A forgotten filter | A presenter does not find a tour | Accent color, value in the control, "Show all" |
| "New in 0.4.0" and the badge "New" | A person mixes them | The version is text, never a badge |
| `next` is renamed when it ships | Many files change | `release/unknown` finds them. Replace all in one change |
| Old DemoTime with new specs | `check` errors | Update DemoTime first. Say it in the README |
| The bar becomes too wide | Controls overlap | Below a small width, show only the value |
| More work before the first external user | Delay of the plan | Do step 4 alone, and wait for a request before steps 5 and 6 |

### 6.5 Open decisions for the owner

| # | Question | Default answer |
|---|---|---|
| 1 | Names: `release`, `since` and `changed`? | Yes. The first 2 are the names of decision 008 |
| 2 | Is `changed` in the first version? | Yes in the data and the match. Without it, "latest" misses changed features |
| 3 | Levels: screen, tour, annotation? | All 3 |
| 4 | "Not done yet" ("New (unseen)") in the menu? | No in the first version. The Archive does it |
| 5 | Default for a returning person? | All, with badges |
| 6 | Replace the fallback of decision 008 with the badges now and "First seen here" later? | Yes. Build "First seen here" only when a project without versions asks for it |
| 7 | May the browser store "First seen here"? | Decide together with 6. It stores spec items, not opens |
| 8 | Severity of `release/unknown`? | Warn |
| 9 | Order: the list, or semver? | The list, newest first |
| 10 | A finished tour that matches: Archive, or main list? | Archive, with the filtered count |
| 11 | An old tour with a new step: does it match? | Yes, below the new tours |
| 12 | Exception to "no new browser features" for steps 5 and 6? | The same answer as for Archive |

### 6.6 Not verified

- The width of the bar with the new control, in a narrow window.
- The new schema patterns in the editors that the `$comment` of the schema names.
- The behavior in a real app. No prototype exists.

## Summary

1. Source of truth: explicit `release` or `since` in the spec. Git, jj and `lock.json` are not sources in the bar.
2. Levels: screen file (default for its items), tour, annotation. The nearest one wins. Steps use their annotation.
3. `changed: { release | since }` marks a later change of the behavior. It is not inherited.
4. `config.json` gets `releases: [{ id, date?, title? }]`, newest first. The list order is the version order.
5. `check`: format problems are errors. Unknown release, both keys, and wrong order are warnings. Missing versions are correct.
6. The bar gets one "Since" control for Inspect and Onboarding: All, a release, a date. Default All, stored for each browser and project.
7. Inspect dims the parts outside the filter and keeps their click protection.
8. A tour with one new step matches, says "1 new step", and always runs all steps.
9. New and Updated stay history badges. The version is text: "New in 0.4.0", "Changed in 0.4.0".
10. A finished tour that matches stays in the Archive folder, with the filtered count.
11. The fallback of decision 008 has no data: only Done is stored. Use the badges now, and "First seen here" later if the owner accepts it.
12. Order: owner decisions, CLI merge, Archive, data and rules, labels, filter. The data step is useful alone.
