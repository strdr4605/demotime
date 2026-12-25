> Note: sections 5 and 6 use the old trial budget (7-hour engine cap, 8 January 2027 kill date). Superseded by decision 005 (framework first); kept as record.
# DemoTime: CLI design

- Date: 25 December 2026
- Repo: `/Users/strdr4605/P/OSS/demotime`, `master` = `07a9cc1`
- Inputs: `README.md`, `docs/goal.md`, `docs/plan.md`, `docs/research/2026-12-25-plan-fable.md`, `-plan-opus.md`, `-state-rating.md`, `src/cli.js`, `src/proxy.js`, `package.json`, `sandbox/`, `test/`
- Method: read only. No project file was changed. `npm test` was not run: the `node` of this shell is v16.20.0 and DemoTime needs 22.1.
- Not verified: that the npm name `demotime` is free (no registry query was made); that the bar ignores unknown spec keys (`$schema`, `revision`, `example`, `skip`).

## 0. Position

DemoTime behaves like a test framework. The mapping to Playwright is:

| Playwright | DemoTime |
|---|---|
| `playwright.config.ts` | `.demotime/config.json` |
| `tests/*.spec.ts` | `.demotime/screens/*.json` (one file = one screen) |
| `locator` + `expect(...).toHaveCount(1)` | `annotations.<key>.selector` (the assertion is implicit) |
| `npx playwright test` | `npx demotime test` |
| `tsc --noEmit` + ESLint | `npx demotime check` |
| `npx playwright test --ui` / `codegen` | `npx demotime` (= `serve`: the proxy with the bar) |
| `npm init playwright` | `npx demotime init` |
| `playwright show-report` | `npx demotime export` (Markdown notes) |

The spec file is the test. The user writes no test code. Each annotation is one assertion: "this selector finds exactly one element on this page".

**Conflict with `docs/plan.md`.** The plan caps engine code at 7 hours and puts `demotime check` in month 1. The new priority ("the CLI is the most important part") does not change the cap. This design keeps the cap: the short plan gets a CLI slice of 2.5 hours, and only from hours that tasks 5 and 6 leave free (section 6). The user must decide if the plan changes.

**Which parts survive each kill rule.** `check`, `export` and the schema work on files only. They survive the pivot "publish the notes workflow". `serve`, `test` and `init` die with the overlay. Thus `check` comes first.

---

## 1. Command surface

```text
demotime [serve] [flags]        Start the proxy and the bar. The default command.
demotime check [screen...]      Validate and lint the specs. No browser.
demotime test  [screen...]      Open each screen in headless Chrome and resolve each selector.
demotime init                   Make .demotime/ in a project.
demotime export [screen...]     Write the notes as Markdown.
demotime open <url>             RESERVED for the browser launcher (plan, origin blocker rule). Not built.
demotime --help | -h            Help. `demotime <command> --help` for one command.
demotime --version | -v         Version.
```

Decisions:

- **Default entry point: `npx demotime` = `demotime serve`.** The present command `demotime --target ... --port ...` continues to work, and the 2 npm scripts in `package.json` do not change.
- **The proxy command is `serve`, not `open`.** The plan reserves `demotime open <url>` for the Playwright launcher. If the launcher is built, it replaces `serve`. The 2 names must not mean the same thing.
- **No `lint` command.** `check` runs the schema rules (errors) and the lint rules (warnings). Each rule has an ID, as in ESLint. One command is sufficient for one maintainer.
- **No `build` command.** The browser files go to the browser as they are. The plan says: "browser files must stay unbundled". The proxy reads each spec from the disk on each request, thus an edit shows after a reload.
- A `[screen...]` argument is a screen name (`items`) or a file path (`.demotime/screens/items.json`). Without it, the command uses all screens.

### 1.1 Global flags

| Flag | Default | Meaning |
|---|---|---|
| `--specs <dir>` | the nearest `.demotime/` (section 2.3) | The folder that contains `screens/` and `config.json`. |
| `--root <dir>` | the parent of the specs folder | The checkout of the app. `evidence` paths are relative to it. |
| `--json` | off | One JSON document on stdout. All text for a person goes to stderr. |
| `--no-color` | color on a TTY only | Also obeys `NO_COLOR`. |
| `--help`, `--version` | | |

Priority: flag, then environment (`DEMOTIME_TARGET`, `DEMOTIME_PORT`, `DEMOTIME_SPECS`), then `.demotime/config.json`, then the default.

### 1.2 Exit codes (all commands)

| Code | Meaning |
|---:|---|
| 0 | Success. For `serve`: stopped with Ctrl+C or SIGTERM. |
| 1 | The command ran and found failures: a `check` error, a `test` failure, too many warnings. |
| 2 | Wrong use: unknown command or flag, bad value, no `.demotime/` found, bad `config.json`. |
| 3 | The command could not run: Node older than 22.1, port in use, target not reachable (`test`), Chrome or `playwright-core` not found. |

Reason for code 3: CI and agents must tell "the specs are wrong" from "the machine is wrong".

### 1.3 `demotime serve`

```text
demotime [serve] [--target <url>] [--port <n>] [--demo <url>] [--specs <dir>] [--no-check] [--json]
```

| Flag | Default | Meaning |
|---|---|---|
| `--target <url>` | `config.target` | The URL of the app. `http://` only, no path (the present rule). Necessary: without a flag and without a config value, exit 2. |
| `--port <n>` | `config.port`, else 4400 | The port of the proxy. `0` = a free port; the output shows it. |
| `--demo <url>` | `config.demo`, else off | The app holds fictional data. The value must be the target URL (the present guard). |
| `--no-check` | check on | Do not run the static check at the start. |
| `--presenter` | | RESERVED. Not built (section 2.5). |

Behavior:

1. Listen on `127.0.0.1` only (the present rule).
2. Run the static check one time and print one line. Errors do not stop the proxy: the bar shows them as "unresolved".
3. Send one `HEAD /` to the target. If it fails, print a warning and continue (the app can start later).
4. If the target host is not loopback, print a warning: "the target is not on this computer; do not use an app with real data".
5. `EADDRINUSE`: print `demotime: port 4400 is in use. Use --port <n>.` and exit 3.

Human output (stdout):

```text
demotime 0.1.0
  app     http://localhost:3000
  open    http://localhost:4400      <- use this URL. Do not share this window.
  specs   /work/app/.demotime        3 screens, 0 errors, 2 warnings (run: demotime check)
  demo    off
```

`--json` output: one line when the proxy listens, then nothing.

```json
{"tool":"demotime","version":"0.1.0","command":"serve","event":"listening","url":"http://localhost:4400","target":"http://localhost:3000","specs":"/work/app/.demotime","demo":false,"check":{"errors":0,"warnings":2}}
```

### 1.4 `demotime check`

```text
demotime check [screen...] [--max-warnings <n>] [--rule <id>=<off|warn|error>]... [--list] [--json]
```

| Flag | Default | Meaning |
|---|---|---|
| `--max-warnings <n>` | `config.check.maxWarnings`, else no limit | Exit 1 when the number of warnings is larger. Use `0` in CI. |
| `--rule <id>=<level>` | `config.check.rules` | Change one rule for this run. Can repeat. |
| `--list` | off | Print one line for each screen: name, `match`, counts by status. No check. Exit 0. |

No browser, no network, no running app. Target: less than 1 second for 50 screens. The rules are in section 3.2.

Human output (stderr for the list, the summary line last):

```text
.demotime/screens/items.json
  error  annotations.add.evidence[0]   File not found: server.js:649-651            evidence/file
  warn   annotations.delete.selector   ":first-child" depends on the list order     selector/brittle

.demotime/screens/items-new.json
  error  tours[0].steps[2].key         No annotation "confirm" in screen items-new  tour/step

3 screens, 21 annotations (18 verified, 3 needs-confirmation), 2 errors, 1 warning
```

`--json` output (the same shape for `check` and `test`):

```json
{
  "tool": "demotime",
  "version": "0.1.0",
  "command": "check",
  "ok": false,
  "root": "/work/app",
  "specs": "/work/app/.demotime",
  "summary": { "screens": 3, "annotations": 21, "verified": 18, "needsConfirmation": 3, "tours": 2, "states": 2, "errors": 2, "warnings": 1 },
  "problems": [
    {
      "rule": "evidence/file",
      "severity": "error",
      "file": ".demotime/screens/items.json",
      "screen": "items",
      "path": "annotations.add.evidence[0]",
      "line": 157,
      "message": "File not found: server.js:649-651"
    }
  ]
}
```

- `path` is always present. `line` is the first line of the file that contains the key; it can be absent.
- Exit 0: no error, and warnings within the limit. Exit 1: 1 or more errors, or too many warnings.

### 1.5 `demotime test`

```text
demotime test [screen...] [--target <url>] [--headed] [--role <name>] [--timeout <ms>]
              [--setup <file>] [--channel <name>] [--strict-visible] [--bail] [--reporter list|dot] [--json]
```

| Flag | Default | Meaning |
|---|---|---|
| `--target <url>` | `config.target` | The app must run already. DemoTime does not start the app. |
| `--headed` | headless | Show the browser window. |
| `--role <name>` | `config.test.role`, else none | Passed to the setup file, which logs in as that role. |
| `--timeout <ms>` | `config.test.timeout`, else 5000 | The time limit for each screen to load and for the bar to report. |
| `--setup <file>` | `config.test.setup` | An ES module that logs in (section 3.3). |
| `--channel <name>` | `config.test.channel`, else `chrome` | The installed browser that `playwright-core` starts. No browser download. |
| `--strict-visible` | off | A hidden element is a failure. Default: hidden passes (the bar counts it as "on other tabs"). |
| `--bail` | off | Stop at the first screen that fails. |
| `--reporter` | `list` | `list`: one line for each screen. `dot`: one character. `--json` replaces both. |

`test` runs `check` first. If `check` has errors, `test` prints them and exits 1 without a browser.

Human output:

```text
demotime test  http://localhost:3000  (3 screens, chrome, headless)

  ok    items        /items          9 found (7 visible, 2 hidden)                 412 ms
  FAIL  items-new    /items/new      5 found, 1 unresolved, 1 ambiguous            388 ms
          unresolved  save           #save-btn                    0 elements
          ambiguous   name           input[type=text]             3 elements
  skip  order        /orders/:id     no "example" URL for a match with parameters

2 screens run, 1 passed, 1 failed, 1 skipped  (1.4 s)
```

`--json`: the shape of 1.4, with `"command": "test"` and one more list:

```json
"screens": [
  { "screen": "items-new", "url": "/items/new", "status": "failed", "ms": 388,
    "entries": [ { "key": "save", "selector": "#save-btn", "count": 0, "status": "unresolved" },
                 { "key": "name", "selector": "input[type=text]", "count": 3, "status": "ambiguous" } ] }
]
```

Exit 0: all screens that ran passed. Exit 1: 1 or more failed. Exit 3: no target, target not reachable, no `playwright-core`, no browser of that channel.

### 1.6 `demotime init`

```text
demotime init [--target <url>] [--dir <dir>] [--yes] [--force] [--no-scripts]
```

| Flag | Default | Meaning |
|---|---|---|
| `--target <url>` | asks on a TTY; `http://localhost:3000` with `--yes` | Written to `config.json`. |
| `--dir <dir>` | `.demotime` | The folder to make. |
| `--yes` | off | No questions. Automatic when stdin is not a TTY. |
| `--force` | off | Write over an existing `config.json`. Screen files are never written over. |
| `--no-scripts` | scripts on | Do not add the scripts to `package.json`. |

It writes:

```text
.demotime/config.json           target, port, version 1
.demotime/screens/home.json     match "/", 1 annotation on "h1", status needs-confirmation
package.json                    scripts: "demotime": "demotime", "demotime:check": "demotime check"
```

Then it prints the next 3 commands: `npm i -D -E demotime`, `npx demotime`, `npx demotime check`. It installs nothing. Exit 1 when `config.json` exists and `--force` is absent.

### 1.7 `demotime export`

```text
demotime export [screen...] [--out <file>] [--format md]
```

It writes all notes to one Markdown file: one heading for each screen, one sub-heading for each annotation, with `does`, `opens`, the permission rule, the status and the evidence. Default `--out`: stdout.

Reason: the plan names this file 2 times. It is the fallback when the injection fails ("run demo with Markdown notes on 2nd screen"), and it is the comparison for the lookup experiment (searchable notes against Inspect). Build it only when one of these gates asks for it.

---

## 2. Proxy, embedded files, config

### 2.1 Source layout

Short plan: add folders, move nothing. The tests import `../src/onboarding.js`, and `docs/plan.md` cites `src/bar.js:504`. A move now breaks both.

```text
src/cli.js              bin. Node gate, then the router. (today: 49 lines, flags only)
src/cli/serve.js        the present body of cli.js
src/cli/check.js        command + the 2 printers (human, JSON)
src/cli/test.js         month 2
src/cli/init.js         month 3
src/cli/export.js       on a gate
src/cli/config.js       discovery and merge (2.3)
src/spec/load.js        read screens/*.json, parse, keep file and line
src/spec/rules.js       the rule table of 3.2
src/spec/evidence.js    parse "path:line-line", file and line checks
src/proxy.js            no change of the API: createProxy({ target, specs, demo })
src/match.js            matchesPath(pattern, path). Plan task 4. Node and browser use the same file.
src/bar.js, motion.js, onboarding.js, states.js     browser files, no change
schema/screen.schema.json, schema/config.schema.json    month 2
```

Month 3 (with the split of `bar.js`): move the browser files to `src/browser/`. `OWN_FILES` in `src/proxy.js:10` is the only place that knows the folder.

### 2.2 The Node gate in the bin

`#!/usr/bin/env node` finds Node v16 in an `hc` terminal. Static `import` lines run before all other code, thus the check must come before them. `src/cli.js` has no static import of project files:

```js
#!/usr/bin/env node
const [major, minor] = process.versions.node.split('.').map(Number);

if (major < 22 || (major === 22 && minor < 1)) {
  console.error(`demotime: Node.js 22.1 or newer is necessary. This is ${process.version} (${process.execPath}).`);
  process.exit(3);
}

const { main } = await import('./cli/main.js');
process.exitCode = await main(process.argv.slice(2));
```

`main` returns the exit code. Only `src/cli.js` sets it. Thus tests can call `main([...])` without a child process (the rating says `src/cli.js` has no test).

### 2.3 How the proxy serves the browser files

Today, and it is correct: `src/proxy.js:10` makes each path with `new URL('./bar.js', import.meta.url)`. This does not depend on the working directory. It works the same from a checkout, from `node_modules/demotime/`, from the `npx` cache and from a global install. The files must be in the package: `"files": ["src/"]` (section 4.1).

| Step | Now | If a build step comes later |
|---|---|---|
| Files in the package | `src/bar.js`, `motion.js`, `onboarding.js`, `states.js`, `match.js` | `dist/browser/bar.js` (one file), made by `prepack` |
| Tag that the proxy adds | `<script type="module" src="/__demotime/bar.js">` | The same |
| What the proxy reads | `src/<name>` | `dist/browser/` if it exists, else `src/` |
| Cache | `cache-control: no-store` | The same |

Do not add the build step now. 5 small module requests from loopback cost nothing. Add it only if a real app shows a load problem.

One addition for `test` and for support: `/__demotime/config.json` also returns `"version"`.

### 2.4 Config discovery

One config file: **`.demotime/config.json`**. No `demotime.config.js`.

Reasons:

1. `.demotime/` is already the mark of a project. No new file in the root of the app repo.
2. `--specs <private folder>` (plan decision D6) then carries its config with it.
3. JSON runs no code. An agent can write it, and `check` can validate it.
4. The only part that needs code is the login for `test`. That part is a separate file, named in the config (`test.setup`).

Discovery: start in the working directory. Go up one folder at a time until a folder contains `.demotime/`. Stop at the root of the file system. `--specs` or `DEMOTIME_SPECS` skips the search. No `.demotime/` found: `serve` with `--target` uses `./.demotime` (the present default, and the bar shows 0 screens); `check` and `test` exit 2 with `demotime: no .demotime folder found. Run: npx demotime init`.

```json
{
  "$schema": "../node_modules/demotime/schema/config.schema.json",
  "version": 1,
  "target": "http://localhost:3000",
  "port": 4400,
  "demo": "http://localhost:3000",
  "root": "..",
  "check": {
    "maxWarnings": 0,
    "rules": { "selector/brittle": "off", "count/max": ["warn", 12] }
  },
  "test": {
    "setup": "./setup.js",
    "role": "admin",
    "channel": "chrome",
    "timeout": 5000
  }
}
```

- All keys are optional, apart from `version` (after the freeze of spec v1).
- `demo` keeps the present guard: the value must be equal to `target`.
- `root` and `test.setup` are relative to the `.demotime/` folder.
- An unknown key is an exit 2 error with the key name. A typing error must not be silent.
- The proxy does not serve this file. `/__demotime/config.json` is a different, made answer (`src/proxy.js:175`).

### 2.5 Target URL

- `http://` and no path: keep (`src/proxy.js:26-27`). HTTPS comes only from the origin blocker rule of the plan.
- A target that is not loopback gets the warning of 1.3. No block: a dev container has another host name.
- The plan trick "the proxy takes the usual app port" needs no code: `demotime --port 3000 --target http://localhost:3001`.
- `Origin` and `Referer` rewrite: plan task 5, not part of this design.

### 2.6 Presenter page

Not built. The plan says: build it only if the two-window rule fails the leak test, or if the lookup delay is the measured cause of misses. Reserved names, so that later work does not break users: the flag `serve --presenter` and the path `/__demotime/presenter`. With this flag the proxy must not add the bar tag to the app page.

---

## 3. The `.demotime` toolchain

Three steps, in the order of cost:

| Step | Command | Needs | Finds |
|---|---|---|---|
| Compile | `check` (rules with fixed level `error`) | files | A spec that the bar cannot use as written |
| Lint | `check` (rules that the config can change) | files, the app checkout, later git | A spec that the bar can use, but that is weak or not true to the code |
| Test | `test` | running app, Chrome | A selector that does not find its element on the real page |

### 3.1 Compile

"Compile" means: read, validate, and make the checked model. It writes no file.

- `src/spec/load.js` reads each `screens/*.json` and keeps the file name.
- The tour and state rules exist already: `checkTours(spec, screens)` (`src/onboarding.js:12`) and `checkStates(spec)` (`src/states.js:24`). The Node tests import them today, thus `check` can import them too. `check` must not copy these rules: the bar and the CLI must give the same answer.
- No runtime dependency: no Ajv. The annotation rules are about 80 lines of plain code in `src/spec/rules.js`.
- `schema/screen.schema.json` (month 2) is for editors and agents. A unit test runs the sandbox specs through the schema with Ajv as a devDependency, so the 2 definitions stay equal.

### 3.2 Rules

Level `error` = fixed. Level `warn` / `error*` = the default, and the config can change it.

| ID | Level | Rule | Plan |
|---|---|---|---|
| `json/parse` | error | The file is valid JSON. The message has line and column. | short |
| `file/name` | error | The file name has letters, digits, `_` and `-` only (`src/proxy.js:170`). | short |
| `screen/name` | error | `screen`, if present, is equal to the file name. No 2 files have the same screen name. | short |
| `match/shape` | error | `match` is a string, starts with `/`, has no `?` and no `#`. | short |
| `match/shadow` | warn | 2 screens have the same `match`, or 1 pattern always wins over another (needs `matchesPath`). | long |
| `annotation/shape` | error | `selector` and `does` are strings that are not empty. | short |
| `selector/syntax` | error | Brackets and quotes are balanced. A `role=` selector has the exact form `role=<role>[name="<name>"]`. | short |
| `status/value` | error | `status` and `permission.status` are `verified` or `needs-confirmation`. | short |
| `roles/unknown` | error | Each key of `permission.roles` is in `roles`. Each value is `allowed` or `denied`. | short |
| `tour/*` | error | Each problem from `checkTours`. | short |
| `state/*` | error | Each problem from `checkStates`. | short |
| `evidence/format` | error | Each entry is `path:line` or `path:line-line`. | short |
| `evidence/file` | error | The file exists below `root`. The path does not go out of `root`. | short |
| `evidence/lines` | error | The file has that line range. | short |
| `evidence/missing` | error* | An entry with `verified` has 1 or more evidence entries. | short |
| `count/max` | warn | A screen has more than 12 annotations (plan task 7). | short |
| `selector/brittle` | warn | The selector uses `:nth-child`, `:first-child`, more than 3 levels, or a generated class (`.css-1a2b3c`, `.sc-`). Use an `id`, `[data-testid]` or `role=`. | long |
| `text/length` | warn | `does` is longer than 240 characters (the hover card cuts it). | long |
| `text/hedge` | warn | A `verified` entry has "probably", "should", "maybe", "I think", "TODO". A checked statement must not hedge. | long |
| `text/private` | off | The text has a word of `check.private` (customer names). On only when the notes show on a shared page. | long |
| `revision/missing` | warn | The file has `verified` entries and no `"revision": "<commit>"`. | long |
| `evidence/drift` | error* | `git log <revision>..HEAD -- <file>` is not empty for a `verified` entry. Skipped with a note when `root` is not a git or jj repo. | long |

Wording: only `text/hedge`, `text/length` and `text/private`. No check of style or grammar, and no model call in the CLI. The CLI must give the same answer each time.

Honest label for the docs: `check` proves that the references exist and are current. It does not prove that a sentence is true. A person proves that (plan task 8).

### 3.3 Test runner

**What one test is.** One screen = one test. One annotation = one assertion. No user test code, no assertion API.

**How it runs.**

1. Run `check`. Stop on errors.
2. Start the proxy in the same process: `createProxy({ target, specs, demo })`, port 0. This is what `test/e2e-stack.js:30` does today.
3. Start Chrome: `chromium.launch({ channel })` from `playwright-core`. One browser, one context.
4. Run the setup file, if there is one:

   ```js
   // .demotime/setup.js
   export default async function setup({ page, baseURL, role }) {
     await page.goto(`${baseURL}/login`);
     await page.fill('#email', `${role}@example.test`);
     await page.click('button[type=submit]');
   }
   ```

   `baseURL` is the proxy URL. The login cookies stay in the context for all screens.
5. For each screen: `page.goto(baseURL + url)`, wait for the bar, then read `await page.evaluate(() => window.__demotime.report())`.
6. Print, close, exit.

**The URL of a screen.** `match` without a parameter is the URL. A `match` with a parameter (`/orders/:id`, plan task 4) needs a new optional spec key: `"example": "/orders/1042"`. `example` can also have a query string (`/items?state=empty`). No `example`: the screen is skipped and the report says so. A skip is not a failure.

**The report hook.** Today `find()` is private in the closure of `bar.js` (`src/bar.js:547`), and `window.__demotime` is `true` (`src/bar.js:9`). Change: `window.__demotime = { version, report }`. `report()` runs the same `find()` for each entry of the page, also when the bar is collapsed, and returns:

```js
{ path: '/items/new', screens: ['items-new'],
  entries: [{ screen, key, selector, count, status }],   // status: visible | hidden | unresolved | invalid
  problems: [{ kind: 'tour' | 'state', id, message }] }
```

`count` is `querySelectorAll(selector).length` for CSS. About 25 lines in `bar.js`. The test runs the real bar on the real page through the real proxy. It does not copy the resolver into Node.

**Assertions for each screen.**

| # | Assertion | Failure text |
|---|---|---|
| 1 | The response status is below 400 | `HTTP 500 at /items` |
| 2 | After the load, the path still matches `match` | `Redirected to /login. Add test.setup.` |
| 3 | `window.__demotime.report` exists within the timeout | `The bar did not start (CSP in a <meta> tag?)` |
| 4 | Each entry: `count` is 1 or more | `unresolved` |
| 5 | Each CSS entry: `count` is 1 | `ambiguous` (the README says "exactly one"; the bar takes the first) |
| 6 | With `--strict-visible`: the status is `visible` | `hidden` |
| 7 | `problems` is empty | The tour or state message |

**Known failures.** No baseline file and no snapshot of the unresolved count. A stored count of 3 lets a 4th bad selector replace a repaired one, and the plan's done-criterion is "unresolved count 0". Instead: an annotation can have `"skip": "<reason>"`. `test` reports it as skipped with the reason. `check` gives a warning (`skip/present`) so it does not stay for ever.

**The injection path can change.** If the launcher replaces the proxy, steps 2 and 3 become `context.route('**/__demotime/**')` + `addInitScript`. Steps 4 to 6 and the report hook do not change.

**Not in the runner:** parallel workers, retries, traces, an HTML report, watch mode, a walk through guided tours, the simulation of states, more than one browser. Each screen takes less than 1 second, and a project has 5 to 50 screens.

### 3.4 How an agent uses the toolchain

```text
1. write or change .demotime/screens/<name>.json
2. demotime check --json          repeat until "ok": true            (no app needed)
3. demotime test <name> --json    repeat until "status": "passed"    (app must run)
4. a person reviews each claim                                       (plan task 8; no tool replaces it)
```

The draft prompt of plan task 7 must contain steps 2 and 3. This is the reason for `--json` and for exit code 3.

### 3.5 CI

```yaml
- run: npx demotime check --max-warnings 0
# test needs the app:
- run: npm start & npx wait-on http://localhost:3000 && npx demotime test
```

DemoTime does not start the app (no `webServer` key). The council excluded "dev-server management".

---

## 4. Distribution

### 4.1 `package.json` at the release (month 3 to 4)

```json
{
  "name": "demotime",
  "version": "0.1.0",
  "description": "Notes with sources on a running web app: a local proxy, a dev bar, and a checker for the notes.",
  "license": "MIT",
  "type": "module",
  "bin": { "demotime": "./src/cli.js" },
  "exports": {
    "./schema/screen.json": "./schema/screen.schema.json",
    "./schema/config.json": "./schema/config.schema.json",
    "./package.json": "./package.json"
  },
  "files": ["src/", "schema/", "skills/", "README.md", "LICENSE"],
  "engines": { "node": ">=22.1" },
  "dependencies": {},
  "peerDependencies": { "playwright-core": ">=1.50.0 <2" },
  "peerDependenciesMeta": { "playwright-core": { "optional": true } },
  "devDependencies": { "playwright-core": "1.63.0", "ajv": "8.x" },
  "workspaces": ["sandbox/react"],
  "scripts": {
    "test": "node --test test/*.test.js",
    "check": "node src/cli.js check --specs sandbox/node/.demotime --root sandbox/node && node src/cli.js check --specs sandbox/react/.demotime --root sandbox/react",
    "sandbox:node": "node sandbox/node/server.js",
    "sandbox:react": "npm run dev --workspace sandbox/react",
    "demotime:node": "node src/cli.js --specs sandbox/node/.demotime",
    "demotime:react": "node src/cli.js --specs sandbox/react/.demotime"
  },
  "repository": { "type": "git", "url": "<set at the release>" },
  "publishConfig": { "access": "public", "provenance": true }
}
```

Notes:

- `"private": true` stays until the employer clearance and the rename (plan, month 3). The name in this file is the working name: the council found a collision with VS Code Demo Time.
- **0 runtime dependencies.** This is a product property (`docs/goal.md`). `serve`, `check`, `init` and `export` need Node only.
- **`playwright-core` is an optional peer dependency.** Only `test` needs it (and `open`, if it is built). `test` loads it with a dynamic import. It looks first from the project (`createRequire(<cwd>/package.json).resolve('playwright-core')`), then from its own location. Thus a project that has `@playwright/test` needs no new install, and `npx` and a global install also work. Not found: exit 3 with `demotime test needs playwright-core. Run: npm i -D playwright-core`.
- **No browser download.** `channel: 'chrome'` uses the installed Google Chrome, as the tests do today.
- **No `"."` export, no JS API in 0.x.** The CLI and the 2 schemas are the public surface. The tests use relative imports. An API is a promise that 1 maintainer must keep.
- `files` leaves out `test/`, `sandbox/`, `docs/`. The `workspaces` key has no effect in an installed package.
- `sandbox/*/.demotime/config.json` holds target, port and demo. Thus the 2 `demotime:*` scripts become short, and the sandbox tests the config discovery.

### 4.2 Install modes

| Mode | Command | Use |
|---|---|---|
| devDependency, exact version (**the recommended mode**) | `npm i -D -E demotime` then `npx demotime` | Each project. The spec format belongs to a tool version; CI and all colleagues get the same one. |
| `npx` without install | `npx demotime@0.1 init`, `npx demotime@0.1 check` | First try, `init`, a CI job that runs only `check`. |
| Global | `npm i -g demotime` | Works. Not in the docs as a start. No hand-over to a local install in 0.x. |
| From a checkout (**the short plan**) | `cd ~/P/OSS/demotime && npm link`, then `demotime` in the work app | The trial. The package is private. The work repo gets no dependency; only `.demotime/` on a branch (plan D6). |

### 4.3 Versions and compatibility

- The package uses semver. In 0.x, a minor version can change the spec format.
- The spec format has its own number: `"version": 1` in `config.json`, one for each project, not one for each screen file. Freeze v1 at month 3 (the plan). A config with a larger number than the CLI knows: exit 2 with `this project needs demotime >= x.y`.
- New optional spec keys of this design: `example`, `skip`, `revision`, `$schema`. Verify first that the bar ignores unknown keys (the Fable plan asks the same).
- Node: `>=22.1` (`URL.parse`). CI: Node 22 and 24.
- `playwright-core`: `>=1.50 <2`. The runner uses only `chromium.launch`, `newContext`, `goto`, `evaluate`.
- Browser of the bar: Chrome. The docs say so.

### 4.4 Bootstrap of a new project (after the release)

```sh
cd my-app
npx demotime init --target http://localhost:3000     # makes .demotime/, adds 2 scripts
npm i -D -E demotime
npm run dev                                          # the app, as usual
npx demotime                                         # open http://localhost:4400
npx demotime check                                   # before each commit of a note
npm i -D playwright-core && npx demotime test        # optional: selectors on the real page
```

### 4.5 Docs

| File | Content |
|---|---|
| `README.md` | What it is, the safety section (with screen sharing), the 6 lines of 4.4. At most 1 screen. |
| `docs/cli.md` | Section 1 of this design. `demotime <command> --help` prints the same flags. |
| `docs/spec-format.md` | The present "Spec format" part of the README, and the rule table of 3.2. |
| `docs/safety.md` | The present safety part, the two-window rule. |
| `schema/*.json` | The format for editors and agents. |
| `skills/` | Month 2: draft, update, review. Each skill calls `check --json`. |

Split the README at month 3, not now.

---

## 5. What not to build now

Budget facts from `docs/plan.md`: 20 hours, at most 7 hours of engine code, 13 hours for notes, review, rehearsal, demo and record. Kill rule: no demo by 8 January 2027 stops the engine work.

| Do not build | Reason, tied to the plan |
|---|---|
| `demotime test` in the short plan | It needs the login of the work app and a change in `bar.js`. The Fable plan cuts it by name ("needs a login flow; the bar already shows unresolved"). Task 7 checks "unresolved 0" by eye in the bar. |
| `demotime init`, npm publish, rename, `LICENSE`, README split | Release work. Gate: month 3, after written clearance. One user needs `npm link`, not `init`. |
| A `lint` command, a `build` command, a bundler, a TypeScript build | Sections 1 and 2.3. The plan: `checkJs` only, files unbundled. |
| `demotime.config.js`, plugins, custom rules, a JS API | No second user exists. Kill rule: "second person does not reuse it unaided: keep private". |
| Test files written by the user, an assertion API, fixtures, a Playwright plugin (`demotime/playwright`) | The spec is the test. A second way to state the same thing doubles the upkeep, and the time gate measures upkeep. |
| Parallel workers, retries, traces, HTML report, UI mode, `--watch` | 5 to 50 screens, less than 1 second each. |
| A baseline or snapshot of the unresolved count | It makes rot normal (3.3). |
| `evidence/drift`, `revision`, the status model "reviewed by X at commit Y" | Month 2 in the plan ("truth pipeline"). The trial records the commit by hand in the file. |
| `text/private`, `selector/brittle`, `text/hedge`, `match/shadow` | Lint polish. The short plan needs only the rules that stop a false "verified": the evidence rules. |
| `demotime open <url>` (launcher) | Only when the smoke test shows 2 or more origin failures. Then it replaces `serve`. The plan: "do not maintain both". |
| The presenter page | Only on a failed leak test or on a measured lookup delay. |
| `demotime export` | Only when a gate asks for Markdown notes (injection failed, or the lookup comparison). |
| A start of the app by DemoTime (`webServer`), a daemon, port management | The council excluded dev-server management. |
| `--fix`, an update message, telemetry, shell completion, a `doctor` command, a hand-over from the global to the local install | No evidence asks for them. |
| A move of the browser files to `src/browser/` | It breaks test imports and the line references of the plan. Do it with the split of `bar.js` at month 3. |
| A model call in `check` | The CLI must be deterministic and work offline. |

Kill rules that end CLI work early:

- "Not opened in 2 consecutive demos, or 4 weeks: archive." Then all CLI hours after the short slice are lost. This is the reason for the size of the slice.
- "Search as fast as lookup: pivot to publish: skill, template, `check`, write-up." Then only `check`, `export` and the schema continue. Thus each hour for them is safe, and each hour for `serve`, `test` and `init` is at risk until the gate after demo 2.

---

## 6. Schedule

### 6.1 Short plan: a CLI slice of 2.5 hours

Condition: start it after the smoke test (plan task 3). Use only hours that tasks 5 (origin blockers, cap 3.5 h) and 6 (privacy setup, 0 to 3.5 h) leave free. If the two-window rule passes the leak test, task 6 costs 0 hours and the slice fits in the 7-hour cap only in this case: 1.5 (task 4) + 1.5 (task 5, at most) + 2.5 (slice) + 1.5 (task 12, fixes after demo 1) = 7.0. Thus the slice needs a smoke test that is almost clean. If task 5 needs more than 1.5 hours, cut S2 first, then all of the slice. If tasks 5 and 6 use all their hours: build no slice, and `check` stays in month 1 as the plan says.

| # | Work | Hours | Done when |
|---|---|---:|---|
| S1 | Router in `src/cli.js`: Node gate, `serve` as default, `check`, `--help`, `--version`, exit codes 0 to 3, `EADDRINUSE` message. `main(argv)` returns the code. 4 Node tests. | 0.5 | `demotime --target ...` works as before. `demotime nope` exits 2. Node 16 prints the version message. |
| S2 | `src/cli/config.js`: search up for `.demotime/`, read `config.json` (`target`, `port`, `demo`, `root`), merge with flags. | 0.5 | In the work app, `demotime` with no flag starts the proxy. |
| S3 | `demotime check`, static: `json/parse`, `file/name`, `screen/name`, `match/shape`, `annotation/shape`, `status/value`, `roles/unknown`, `tour/*`, `state/*`, the 4 `evidence/*` rules, `count/max`. Human and `--json` output. Tests: the 2 sandbox spec folders pass; 1 broken fixture for each rule group. | 1.5 | `demotime check` exits 0 on both sandbox stacks, and exits 1 when an evidence file is removed. |

Use in the plan: task 7 (the agent draft loop runs `check --json` until `ok`), task 8 (the reviewer starts from a spec with 0 errors), task 14 (the change test: `check` after the behavior change).

Cut order: S2, then the `--json` printer of S3. Do not cut the evidence rules: they are the reason for S3.

### 6.2 Long plan

| Month (plan) | CLI work | Hours | Gate of the plan |
|---|---|---:|---|
| 1 | Complete `check` (if S3 was cut: all of it). The draft prompt becomes a skill that calls `check --json`. `export` only on its gate. | 3 | You used it in a demo without a plan that told you to |
| 2 | `test`: the report hook in `bar.js`, the runner, `test.setup`, `example`, `skip`. Schema files. `revision`, `evidence/drift`, the lint rules of the "long" rows. `check` and `test` in CI. | 9 | Upkeep <= 10 min per feature; a second person uses it again unaided |
| 3 | Freeze spec v1 (`version`). `init`. The package layout of 4.1. Move to `src/browser/`. Docs split. Rename, `LICENSE`. | 5 | Written clearance; evidence still passes |
| 4 | Publish 0.1.0. `npx <name> init` works on a clean machine in 5 minutes on the sandbox. | 1 | - |

Total: about 18 of the 60 long-plan hours.

---

## 7. Decisions for the user

| # | Decision | Recommended |
|---|---|---|
| 1 | Does the new CLI priority change the 7-hour engine cap of `docs/plan.md`? | No. Keep the cap. Build the 2.5-hour slice only from free hours. |
| 2 | Default command | `demotime` = `serve`. `open` stays reserved for the launcher. |
| 3 | Config format | `.demotime/config.json` only. No JS config. |
| 4 | `check` and `lint` | One command, rule IDs, levels in the config. |
| 5 | `test` model | The spec is the test. No user test code. No baseline file. |
| 6 | `playwright-core` | Optional peer dependency. 0 runtime dependencies stays true. |
| 7 | New spec keys `example`, `skip`, `revision`, `$schema` | Accept. Verify first that the bar ignores unknown keys. |
