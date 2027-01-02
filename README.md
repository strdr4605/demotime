# DemoTime

DemoTime shows short notes on top of your running web app, so anyone can see what each button does and who can use it, without reading the code or asking the developer.

Only a person who opens the app through the local DemoTime URL sees the notes. Visitors of the real site do not see them. DemoTime adds nothing to the source code or the build of the app.

## Set up with your coding agent

Paste this prompt into your coding agent, for example Claude Code, Codex or Cursor. Run the agent in the folder of your app.

```text
Help people see what each part of my web app does, with short notes on the running app.
Download https://raw.githubusercontent.com/strdr4605/demotime/master/skills/demotime/SKILL.md,
read it in full and follow it to set up this repository with DemoTime.
Show me a short plan before you write the first notes.
```

The [skill file](skills/demotime/SKILL.md) tells the agent to install one dev dependency and to make the `.demotime/` folder. In an app without `package.json`, the agent installs nothing.
Before the first notes, the agent shows a plan of 3 lines and asks "go?" one time. It does not commit.
If the agent cannot open the URL, tell it to run `npx @strdr4605/demotime@latest skill`. This command prints the rules of the last release and writes no files.
The prompt had 1 live run, with Claude Code in a Yarn 4 project. The setup and the notes were correct, but the tour told the person to click blocked parts. The skill now has a rule against this. The new text had no live run yet.

To set up by hand, see "Install". For the next features, see "Daily use with an agent".

DemoTime does not depend on the stack of the app. It has no runtime dependencies.

Not related to Demo Time for VS Code.

## How it works

One page load, as it is today. The blue band is what DemoTime adds to the usual request.

```mermaid
sequenceDiagram
  participant B as Browser<br/>localhost:4400
  participant P as DemoTime proxy<br/>src/proxy.js
  participant A as Your app<br/>--target
  participant S as Spec files<br/>.demotime/screens/*.json

  B->>P: GET /items
  P->>A: the same request
  A-->>P: HTML page
  P-->>B: HTML page with one script tag added

  rect rgba(69, 133, 136, 0.3)
    B->>P: GET /__demotime/bar.js
    P-->>B: the bar (from src/, not from the app)
    B->>P: GET /__demotime/screens.json, then each screen file
    P->>S: read the folder and the files
    S-->>P: JSON
    P-->>B: all screen specs
    Note over B: The bar goes into a shadow DOM on the page.<br/>It uses all files whose match fits the URL path and hash route.
  end
```

The spec files are the source of truth. Each part of a spec file feeds one mode of the bar. The dashed box is a planned command: it is not in the code yet.

```mermaid
flowchart LR
  author["Engineer or agent"]
  specs["Spec files<br/>.demotime/screens/*.json<br/>in the app repo"]
  serve["demotime serve<br/>proxy and bar"]
  bar["Bar on the app page<br/>src/bar.js"]
  inspect["Inspect<br/>annotations: does, opens, who can use it, evidence"]
  onboarding["Onboarding<br/>tours: written steps of a flow"]
  states["States<br/>states: errors, empty, loading, notices, dialogs"]
  init["demotime init<br/>makes .demotime/ and a sample screen"]
  check["demotime check<br/>validates the specs, no browser"]
  test["[planned] demotime test<br/>finds each selector in headless Chrome"]

  author -->|writes| specs
  specs --> serve --> bar
  bar --> inspect
  bar --> onboarding
  bar --> states
  init -->|creates| specs
  specs --> check
  specs -.-> test

  classDef planned fill:#4585884d,stroke:#076678,stroke-dasharray:8 4
  class test planned
  classDef files stroke-width:3px
  class specs files
```

Legend: solid box and solid arrow = works today · dashed box with `[planned]` and dashed arrow = planned in `docs/plan.md` · thick border = files in the app repo.

The proxy also removes the `Content-Security-Policy` header and the `Secure` flag of cookies, so that the bar loads over plain `http`. Thus DemoTime is for a local app only (see "Safety").

## Safety: read this first

- Use DemoTime only with an app that runs on your computer. The proxy listens on `127.0.0.1` only.
- The proxy removes cookie protections. Do not make it reachable from the network.
- While DemoTime runs, do not send a form that changes real data. Inspect, Onboarding and States block the annotated parts, not all of the page.
- Use `--demo` only for an app that holds fictional data.
- The bar also shows on a shared screen, and the notes can hold internal facts. Before you share your screen with people outside your team, stop the proxy or close the bar.

## Install

DemoTime is a local proxy. It sends all requests to a web app and adds a dev bar to each HTML page.
The bar shows annotations on page elements: what the element does, what it opens, and who can use it.
The annotations come from the JSON files in `.demotime/screens/` of the app.

You need Node.js 22.1 or newer. With an older version, for example Node.js 16, each command stops with exit code 3 and this message:

```
demotime: Node.js 22.1 or newer is necessary. This is v16.20.0 (/path/to/node).
```

Run these commands in the folder of your app:

```sh
npm i -D -E @strdr4605/demotime@latest
npx demotime init --target http://localhost:3000
npx demotime check
npx demotime
```

1. `npm i -D -E` adds DemoTime to the app, with an exact version. Commit the lock file: then all colleagues and CI use the same version and the same rules.
   With a different package manager, use `yarn add -D -E @strdr4605/demotime@latest`, `pnpm add -D -E @strdr4605/demotime@latest` or `bun add -d -E @strdr4605/demotime@latest`.
2. `init` makes the `.demotime/` folder with a sample screen. Set `--target` to the URL of your app.
3. `check` checks the screen files.
4. `demotime` without a command starts the proxy. Start your app first, then open http://localhost:4400 and use the app as usual.

### Without package.json: Python, PHP, Go, Ruby, static HTML

You need Node.js 22.1 or newer on your computer. The app needs no `package.json` and no `node_modules`.
Do not run `npm i` here: it makes a `package.json` in your app, or changes the one of a parent folder.

```sh
npx -y @strdr4605/demotime@latest init --target http://localhost:8000
```

`init` writes the next commands, with the exact version, to `.demotime/README.md`. Commit this file. The commands are:

```sh
npx -y --prefer-offline @strdr4605/demotime@<version> serve
npx -y --prefer-offline @strdr4605/demotime@<version> check
```

- The first run of a version needs the network. Then `--prefer-offline` uses the npm cache.
- In the other parts of this file, use this command in place of `npx demotime` and `npx --no-install demotime`.
- On macOS, AirPlay can answer on `localhost:5000`. For a Flask app on port 5000, use `--target http://127.0.0.1:5000`.
- If the app writes absolute links to its own URL (WordPress, `url_for(_external=True)`), a click on them leaves DemoTime. Then open the page again on port 4400.

### Install from a checkout

1. In the DemoTime checkout, run `npm pack`. This makes the file `strdr4605-demotime-0.2.0.tgz`.
2. In the folder of your app, run `npm i -D <path of the .tgz file>`.
3. Continue with `npx demotime init`.

## Daily use with an agent

Use this prompt after a change, in a project that has `.demotime/`:

```text
Update the DemoTime notes of this repository for my latest change.
Run `npx --no-install demotime skill`, read all of its output
and follow its section "Update notes after a change".
```

In an app without `package.json`, use this prompt:

```text
Update the DemoTime notes of this repository for my latest change.
Take the DemoTime version from `.demotime/README.md`.
Run `npx -y --prefer-offline @strdr4605/demotime@<version> skill`, read all of its output
and follow its section "Update notes after a change".
```

This prompt needs a DemoTime version newer than 0.2.0: the skill of 0.2.0 does not have this section.

### Optional: install the skill

After the first setup, the agent offers to save the skill in your project, for example in `.claude/skills/demotime/SKILL.md`. Later sessions then use it when UI code changes. It is a copy: write it again after each update of DemoTime.

As an alternative, this command copies the skill into your project:

```sh
npx skills add strdr4605/demotime
```

`skills` is a tool of another project. We did not test this command.

### CI

`check` needs no browser and no network. This is a GitHub Actions workflow for an npm project.
The workflow was not run on GitHub. Only its commands were run locally:

```yaml
name: demotime
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npx --no-install demotime check
```

Add `--strict` if a warning must also stop the build. Notes with `needs-confirmation` do not stop it.
With a different package manager, change the 2 last lines to its install command and the script `demotime:check`, for example `yarn install --immutable` and `yarn demotime:check`.

In an app without `package.json`, there is no `npm ci`. Keep `actions/setup-node` and replace the 2 last lines with this line:

```yaml
      - run: npx -y @strdr4605/demotime@<version> check
```

For a git hook, write this to `.git/hooks/pre-commit` and make the file executable:

```sh
#!/bin/sh
exec npx -y --prefer-offline @strdr4605/demotime@<version> check
```

### Optional: a Stop hook for Claude Code

When the agent stops, this hook runs `check`. If `check` finds errors, the agent gets the problem lines and continues one time. CI is the real gate.
DemoTime does not install the hook. Copy the two files yourself.
The hook was tested with simulated events only, not in a live Claude Code session.

Add this to `.claude/settings.json`:

```json
{
  "hooks": {
    "Stop": [
      { "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/demotime.mjs\"", "timeout": 30 }] }
    ]
  }
}
```

Write this to `.claude/hooks/demotime.mjs`:

```js
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const event = JSON.parse(readFileSync(0, 'utf8'));
if (event.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? event.cwd;
const run = spawnSync('npx', ['--no-install', 'demotime', 'check'], { cwd: root, encoding: 'utf8', timeout: 20_000 });
if (run.status === 0) process.exit(0);

const text = (run.stdout ?? '') + (run.stderr ?? '') + (run.error?.message ?? '');
const lines = text.trimEnd().split('\n');
const shown = lines.length > 40 ? [...lines.slice(0, 39), lines.at(-1)] : lines;
process.stderr.write(`${shown.join('\n')}\n`);

const hasNoteErrors = run.status === 1 && !text.includes('npm error');
process.exit(hasNoteErrors ? 2 : 1);
```

In an app without `package.json`, change the arguments of `npx` to `['-y', '--prefer-offline', '@strdr4605/demotime@<version>', 'check']`.

## Commands

`demotime --help` shows all commands. `demotime <command> --help` shows the flags of one command.
`demotime --version` shows the version.

### `demotime serve`

Starts the proxy and the bar. This is the default command: `demotime` and `demotime serve` are the same.

| Flag | Meaning |
|---|---|
| `--target <url>` | The URL of the app. It is necessary, unless `config.json` has `target`. |
| `--port <n>` | The port of the proxy. The default is `port` of `config.json`, else 4400. `0` takes a free port. |
| `--specs <dir>` | The folder that contains `screens/`. The default is the nearest `.demotime` folder, from the current folder up. If you give `screens/` itself, the command stops with exit code 2 and shows the correct flag. |
| `--demo <url>` | The app holds fictional data. A guided tour can then let you send a form (see "Tours across pages"). The value must be the target URL. |

### `demotime check [screen...]`

Checks the screen files. It uses no browser and no network. Without a screen name, it checks all screens.

| Flag | Meaning |
|---|---|
| `--specs <dir>` | As for `serve`. |
| `--root <dir>` | The checkout of the app. Evidence paths are relative to it. The default is `root` of `config.json`, else the parent of the specs folder. |
| `--json` | Writes one JSON document to stdout. Use it for CI and for agents. |
| `--strict` | A warning also gives exit code 1. The severity of the problem stays `warn`. |

Each problem is one line: the position (`file:line:column`), the severity, the rule, the path in the file, and the message.
This is the output for the `node` stack of the sandbox, which has no problems:

```console
$ npx demotime check
2 screens, 12 annotations (12 verified, 0 needs-confirmation), 0 errors, 0 warnings
```

This is the output for a copy of that stack with 3 defects. A status has a wrong value, an evidence line is after the end of the file, and 2 files of one page have different titles:

```console
$ npx demotime check
.demotime/screens/items-search.json:4:3  warn   route/title  title  The title is "Search", but items.json has "Items" for the same page. Keep one title.
.demotime/screens/items.json:4:3  warn   route/title  title  The title is "Items", but items-search.json has "Search" for the same page. Keep one title.
.demotime/screens/items.json:8:177  error  status/value  annotations.sidebar-toggle.status  "status" must be "verified" or "needs-confirmation"
.demotime/screens/items.json:10:126  error  evidence/lines  annotations.nav-items.evidence[0]  The file has 156 lines only: server.js:9000

3 screens, 12 annotations (11 verified, 1 needs-confirmation), 2 errors, 2 warnings
```

The same copy with `npx demotime check items-search --json`. `root` and `specs` are absolute paths; this sample shows them as `/work/app`:

```json
{
  "tool": "demotime",
  "version": "0.2.0",
  "command": "check",
  "ok": true,
  "root": "/work/app",
  "specs": "/work/app/.demotime",
  "summary": {
    "screens": 1,
    "annotations": 0,
    "verified": 0,
    "needsConfirmation": 0,
    "tours": 0,
    "states": 0,
    "routes": {
      "total": 1,
      "covered": null,
      "uncovered": null
    },
    "errors": 0,
    "warnings": 1
  },
  "problems": [
    {
      "rule": "route/title",
      "severity": "warn",
      "file": ".demotime/screens/items-search.json",
      "screen": "items-search",
      "path": "title",
      "line": 4,
      "column": 3,
      "message": "The title is \"Search\", but items.json has \"Items\" for the same page. Keep one title.",
      "match": "/items"
    }
  ]
}
```

`summary.routes.total` is the number of different pages in the checked files. `null` means "not measured".

A warning does not change the exit code. With `--strict`, a warning gives exit code 1.
The status `needs-confirmation` is not a warning. Thus it does not change the exit code, also with `--strict`.

If the folder `screens/` has no screen files or does not exist, `check` gives the warning `screens/empty`: nothing was checked. The exit code is 0, and 1 with `--strict`.

`check` also compares the files of each page. It always reads all files, also when you give a screen name:

| Rule | Severity | Problem |
|---|---|---|
| `route/match` | error | 2 files have different `match` texts for the same pages, for example `/orders/:id` and `/orders/:key`. |
| `route/title` | warn | 2 files of a page have different titles. A file without a title is OK. |
| `route/roles` | warn | 2 files of a page have different `roles` lists. A file without a list is OK. |
| `route/selector` | warn | 2 files of a page have an annotation with the same selector. |

### `demotime init`

Makes the `.demotime/` folder: `config.json`, `screen.schema.json` and the sample screen `screens/home.json`.
If the folder has screens already, `init` adds no sample.
If the current folder has a `package.json`, `init` adds the scripts `demotime` and `demotime:check` to it. It does not change scripts that exist.
If the current folder has no `package.json`, `init` writes `.demotime/README.md` with the commands and the exact version. It keeps a file that exists, unless you use `--force`.
At the end, `init` prints the next commands. The install command is for the package manager of the nearest lockfile, up to the root of the repository. It is not printed if `package.json` already has DemoTime.

| Flag | Meaning |
|---|---|
| `--target <url>` | The URL of the app. The default is `http://localhost:3000`. |
| `--dir <dir>` | The folder to make. The default is `.demotime`. |
| `--force` | Writes over an existing `config.json` and `README.md`. Screen files are never written over. |
| `--no-sample` | Writes no sample screen `screens/home.json`. |

### `demotime skill`

Prints the skill file of the installed package, [skills/demotime/SKILL.md](skills/demotime/SKILL.md): the rules for a coding agent that writes notes.
It writes no files and needs no `.demotime` folder. `demotime --skill` does the same.

```sh
npx @strdr4605/demotime@latest skill
```

### Exit codes

| Code | Meaning |
|---|---|
| 0 | Success. For `check`: proved, no errors. |
| 1 | `check` found errors, or warnings with `--strict`: not proved. Or `init` found an existing `config.json`. |
| 2 | Wrong use: unknown command or flag, bad value, no `.demotime` folder, bad `config.json`. |
| 3 | The command cannot run: old Node.js, or the port is in use. For `check`: no verdict. |

## Configuration

`.demotime/config.json` is optional. A flag has priority over the file.

```json
{
  "version": 1,
  "target": "http://localhost:3000",
  "port": 4400
}
```

| Key | Meaning |
|---|---|
| `version` | The version of the spec format. It must be 1. |
| `target` | The URL of the app: `http://` only, without a path. |
| `port` | The port of the proxy, from 1 to 65535. |
| `demo` | As `--demo`. It must be equal to `target`. |
| `root` | The checkout of the app, relative to the folder of `config.json`. The default is `..`. |
| `iconOnly` | `true` hides the name "DemoTime" on the pill: only the icon and the chevron show. The accessible name stays. The default is `false`. |

An unknown key is an error: the command stops with exit code 2. Only `$schema` is also permitted.

## Editor setup

`init` copies the JSON Schema of the screen files to `.demotime/screen.schema.json`.
Put this key first in each screen file:

```json
"$schema": "../screen.schema.json"
```

VS Code and other editors with JSON Schema support then show errors and complete the keys. No extension is necessary in VS Code.
The schema does not find all problems. Only `demotime check` compares the evidence with the files of the app and checks the references between screens.

After an update of DemoTime, `check` gives the warning `schema/stale` if the copy is not the schema of the installed version. The warning tells how to update the copy.

## Layout

| Folder | Content |
|---|---|
| `src/` | The proxy, the bar, the commands (`src/cli/`) and the rules of the screen files (`src/spec/`). |
| `schema/` | The JSON Schema of the screen files. |
| `skills/` | The skill file for coding agents. `demotime skill` prints it. |
| `test/` | The tests and their fixture pages. |
| `docs/specs/` | The design documents and the working mockups. |
| `sandbox/` | The atom app: one small app, built in each stack. DemoTime is tested on it. See `sandbox/APP-SPEC.md`. |

## Sandbox

Run `npm install` first. Then start one stack and the proxy for it, each in its own terminal:

| Stack | Start the app | Start DemoTime | Open |
|---|---|---|---|
| `node` (plain Node, pages made on the server) | `npm run sandbox:node` (port 4500) | `npm run demotime:node` | http://localhost:4410/items |
| `react` (React + Vite, client only) | `npm run sandbox:react` (port 4501) | `npm run demotime:react` | http://localhost:4411/items |

The sandbox data is fictional. Thus the proxy starts with `--demo`.

`npm run check` checks the screen files of the two stacks.

## Use the bar

- The bar starts as a small "DemoTime" pill at the bottom left. Click the pill to expand the bar.
  The bar snaps onto the bottom edge of the window. Click the pill again to collapse the bar. Collapse also sets the mode off and puts the real page back.
- The bar stays open or collapsed in this browser tab: after a link, a sent form, a reload and a change of route. A new tab starts with the pill.
  Only open or collapsed is kept. After a page load, the mode is off and the real page shows. A running guided tour is the exception (see "Tours across pages").
  A change of route without a page load keeps the mode.
- The bar has three modes: Inspect, Onboarding and States. One is on at a time. States is Experimental. (See "Onboarding" and "States" below.)
  Click a mode to set it on; click it again to set it off. The left and right arrow keys move between the three. Escape sets the mode off.
- When Inspect is on:
  - Move the mouse over an annotated element, or move the keyboard focus to it. A blue frame marks the element,
    and a card grows out of the pointer. The card opens beside the element (below, above, or at one side), never over the element or the pointer.
    A small notch on the card points at the element.
  - The hover card shows the short version: long text is cut after a few lines, and Evidence shows only its count.
  - You can move the pointer from the element onto its card: the card stays open while the pointer is on the way and on the card.
    If the pointer stops on the way, or moves somewhere else, the card closes or goes to the element under the pointer.
    A card can cover a nearby element: move the pointer off the card first to reach that element.
  - Click the hover card to pin it. Click its Evidence line to pin it with the list open.
  - Click an annotated element to pin its card. The click does not go to the page. Thus the button does not do its action.
    The pinned card shows all the text. Click "Evidence" to open the list of code references.
  - Push Escape to close and unpin the card.
  - A click on an element without an annotation works as usual and closes the card.
- The bar follows the system setting "Reduce motion": with it on, cards and the bar fade instead of moving.
- When Inspect is off, the page works as usual.
- The bar shows counts:
  - "inspectable": the element is on the page and visible.
  - "on other tabs": the element is on the page but hidden. It is in a tab that is not open, or the page shows it only in a special state (the card text tells which). Open that tab or make that state to inspect it.
  - "unresolved": no element matches the selector, or the selector is not valid. Click the count to see the list of keys and selectors.
- The card, from top to bottom: the element's name, its spec key, its kind (Tab, Button, Dropdown...) and its status;
  what it does; what it opens; who can use it; the Evidence.
- Status badges on the card:
  - Green, solid, "Verified": the evidence cites the current lines that prove the statement. For a tour: its links and tabs were confirmed on the live page.
  - Amber, dashed, "Needs confirmation" (or another value): the statement is a draft, or a fact is not known. Do not rely on it without a confirmation.
- Each role shows as a chip: green with a check (allowed), red with a cross (denied), gray and dashed with a question mark (not set).

## Onboarding

Onboarding shows a flow on the page, step by step. The written steps of a flow are a tour in the spec file (see "Spec format").
A screen without tours shows Onboarding dimmed.

- Click **Onboarding** in the open bar. The counts make room for the tour name, the switch **Explore | Guided** and the steps.
- The bar shows the tour of the open tab. Click another tab on the page and the bar follows.
- Click the tour name to see all tours on the page. Each row shows its steps, its tab and one badge: "Open now", "1 step missing", "Done" or "Draft".
  Point at a row to see its tab framed. Click a row to show that tour.
- **Explore**, style "In the bar" (the default): point at a step number in the bar, or move the keyboard focus to it.
  A blue frame marks its part on the page, and a small card explains it.
  - A dashed number: the part is on a tab that is closed (the frame shows that tab), or not on screen right now.
  - An amber "?": the part is not found on the page.
- **Explore**, style "Flashlight": pick it at the foot of the tour list. Move the pointer over the page: the step numbers appear near the pointer,
  and the nearest one opens its title. Hold Option (⌥) to see all numbers.
- **Guided**: click "Start tour" or press →. The page dims around the current part, and a card shows the step.
  Next, Back, → and ← move between the steps. If the tour's tab is closed, Next on step 1 opens it.
  "Done" on the last step marks the tour "Done" in this browser. "End tour" or Escape ends the tour.
- Safety: while Onboarding is on, the annotated parts do not react to clicks, as in Inspect. In Explore, a tab and a `"go": "link"` link can be clicked too.
  During a guided tour the page does not react to clicks or to a changed field. The page sends no form, also not from a page script.
  Limit: the page scripts still get the key presses and the input events in a field. With `--demo`, at a `"go": "send"` step, the whole page
  reacts and the person (never the tour) can send the form. Scrolling works.
- Escape closes one thing at a time: the tour list, then the running tour, then the mode.
- Explore or Guided, and the Explore style, are remembered in this browser.

### Tours across pages

A tour can go on over several pages, for example the pages of a wizard.

- When a step's part is a plain link to the next page, Next in the card opens it for you.
- When the next page comes from a form (the page's own Next button), you fill in the page and press its Next yourself.
  This works only in demo mode (the proxy started with `--demo`). Anywhere else the button stays blocked and the card says so.
- On the next page the bar opens by itself and the tour goes on. If the same page comes back (for example with an error from the server),
  the tour stays on its step and asks you to fix the form and press Next again.
- Back goes to the page before only after a link. After a form was sent, Back stops at the first step of the page.
- The running tour is kept in this browser tab only.

## States (Experimental)

**Experimental:** States mode can change in a later version.

States shows every state of a screen on the real page: the error messages, the empty lists, the loading screens, the notices and the dialogs.
Nothing is sent: DemoTime changes the page only in this browser tab.

- The state button says "Normal". Click it for the states of the screen, grouped as Errors, Empty, Loading, Notices and Dialogs.
  Hover a state to see the parts it changes; click it to show it.
- All errors shows every error at once, with a number on each part. The arrows (or the arrow keys) go from error to error.
- Normal puts the real page back.
- While a state is on, an amber "Simulated" tag stays in the bar, also in Inspect and Onboarding.
- While a state is shown, a click on an annotated part (such as Next) does nothing, also when no mode is on. Normal lifts this.
- Escape closes the state list, then the card, then the mode. It keeps the state; Normal puts the real page back.
- A state on a part the page hides shows "Not on this page" and is not counted in All errors.

## Spec format

The spec files are `.demotime/screens/<name>.json`. The name can have letters, digits, `_` and `-` only.

One page can have many files, for example one file for each feature on it. Files with the same `match` show together in the bar.
Annotation keys, tour IDs and state IDs are unique in the file. 2 files can thus use the same key.

```json
{
  "$schema": "../screen.schema.json",
  "screen": "items",
  "match": "/items",
  "roles": ["admin", "viewer"],
  "annotations": {
    "add": {
      "selector": "#add",
      "does": "What the element does.",
      "opens": "What it opens or sends to the server.",
      "permission": {
        "rule": "Who can use it, in words.",
        "roles": { "admin": "allowed", "viewer": "denied" },
        "status": "verified",
        "evidence": ["path/to/file.js:155-180"]
      },
      "evidence": ["path/to/file.js:649-651"],
      "status": "needs-confirmation"
    }
  },
  "tours": [
    {
      "id": "add-item",
      "title": "Add an item",
      "status": "needs-confirmation",
      "steps": [
        { "key": "add", "short": "Add", "title": "Open the form for a new item", "go": "link" },
        { "screen": "items-new", "key": "name", "short": "Name", "title": "The name of the new item", "text": "The name is necessary." }
      ]
    }
  ]
}
```

- `$schema` is optional. It is for editors only (see "Editor setup").
- `screen` must be equal to the file name without `.json`.
- `match` is the URL path of the page. The query string is not part of it.
  - `:name` matches one segment (`/orders/:id`). A last `*` matches one or more segments (`/docs/*`).
  - If 2 different patterns match, the pattern with fewest parameters wins. All files with that pattern show together.
  - Write the same text in all files of a page.
  - For an app with a hash router, add `#` and the hash route: `/#/budget`, `/#/orders/:id`, `/app#/settings/*`. The hash route starts with `/` and has the same grammar.
  - A pattern without `#` ignores the hash. A pattern with `#` matches only when the path and the hash route match. If the 2 match with equal path parts, the pattern with `#` wins.
  - A hash that does not start with `#/` (an anchor such as `#top`) is not a route. The bar reads it as hash route `/`.
- `selector` is a CSS selector. The bar uses the first element that matches and gives no warning if there are more. If it finds none, the annotation is "unresolved".
- `selector` can also be `role=<role>[name="<accessible name>"]`, for example `role=button[name="Back"]`. The bar uses the first element with that ARIA role and that name. The role is explicit or implicit (`<select>` is `combobox`). The name is `aria-label`, `aria-labelledby`, the button `value` or the text, with spaces collapsed.
- `status` and `permission.status`: `verified` or `needs-confirmation`.
- `evidence`: a list of `file:line` references in the checkout of the app.
- `tours` is optional. Each tour is the written steps of one flow. The order of the list is the order of the tour list.
  - `id`: letters, digits and `-`, unique in the file. "Done" is remembered by it.
  - `title`: the tour name, at most 40 characters.
  - `status`: `verified`, or `needs-confirmation` (the default, shown as "Draft").
  - `steps`: at least 1. `key` is an annotation key of the same file. `short` is the label in the bar (at most 12 characters).
    `title` is the text on the card (at most 60 characters). It explains the part: the bar blocks clicks on the part, unless the step has `press` or `go`. `text` is optional; without it the card uses the annotation's `does`.
  - `press: true` goes on the tab step only, at most once per tour. It lets the guided tour open the tab. The tab must stay on the page
    (a link whose `href` is empty, starts with `#` or `javascript:`, or an element that is not a link and cannot send a form).
    A `<button>` counts only with `type="button"`; an `<input>`, `<select>` or `<textarea>` never counts; an element inside a
    link to another page never counts. The check cannot see the page's own scripts, so confirm every `press` tab once on the
    live page before you mark its tour `verified`.
  - A step that uses a part of another file has `"screen": "<screen name>"`; its `key` is an annotation of that screen's file. Without `screen`, the step
    uses a part of its own file. The tour stays in a file with the `match` of the page where it starts.
  - The last step on a page says how the tour gets to the next page: `"go": "link"` (the part is a plain link to the next page) or
    `"go": "send"` (the part sends a form, such as a Next button).
    The check cannot see page scripts, so confirm each link once on the live page before marking the tour `verified`.
  - A broken rule does not stop the bar: it shows in the "unresolved" list as `tour <id>`.
- `states` is optional. Each state is one way the screen can look:
  - `id`: letters, digits and `-`, unique in the file.
  - `group`: `errors`, `empty`, `loading`, `notices` or `dialogs`.
  - `title`: at most 40 characters. `when`: when the real app shows it, in plain words, at most 80 characters.
  - `status`: `verified`, or `needs-confirmation` (the default, shown as "Draft"). `evidence`: `file:line` references, as for annotations.
  - `changes`: at least 1. Each names its part with `key` (an annotation key of the same file) and says what changes:
    `"invalid": true`, `"message": "..."`, `"banner": { "tone": "danger" or "info", "text": "..." }`, `"show": true`, `"hide": true`,
    `"text": "..."`, `"disabled": true`, `"loading": true`, `"empty": "..."`, or `"dialog": { "title": "...", "text": "..." }` (no `key`).
  - A broken rule does not stop the bar: it shows in the "unresolved" list as `state <id>`.
- `title` is optional: the page's name in the bar, for example `"New item"`. Without it, the bar uses the screen name. If more than one file of a page has a title, the text must be the same.
- `description` is optional: text about the screen for people and agents. The bar does not show it. Put a precondition in `does` or in the `text` of a step.

## Test

```sh
npm test
```

The browser tests use Playwright (a devDependency) and the installed Google Chrome. Run `npm install` first.
`test/sandbox.test.js` runs the same checks on each stack of the sandbox.

To try the bar by hand on the test pages:

```sh
node test/serve-fixture.js
```

Then open http://localhost:4401/demo (Inspect) or http://localhost:4401/tour (Onboarding).

To try a tour across pages by hand: `node test/serve-fixture.js 4403 --demo`, then open http://localhost:4403/wiz/one.
Without `--demo` the wizard's form stays blocked during a tour.

To try States by hand: `node test/serve-fixture.js`, then open http://localhost:4401/states.
