# DemoTime

DemoTime shows short notes on top of your running web app, so anyone can see what each button does and who can use it, without reading the code or asking the developer.

DemoTime does not depend on the stack of the app. It has no runtime dependencies.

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
    Note over B: The bar goes into a shadow DOM on the page.<br/>It uses the screen whose match is the URL path.
  end
```

The spec files are the source of truth. Each part of a spec file feeds one mode of the bar. The dashed boxes are planned commands: they are not in the code yet.

```mermaid
flowchart LR
  author["Engineer or agent"]
  specs["Spec files<br/>.demotime/screens/*.json<br/>in the app repo"]
  serve["demotime --target URL<br/>proxy and bar, src/cli.js"]
  bar["Bar on the app page<br/>src/bar.js"]
  inspect["Inspect<br/>annotations: does, opens, who can use it, evidence"]
  onboarding["Onboarding<br/>tours: the steps of a job"]
  states["States<br/>states: errors, empty, loading, notices, dialogs"]
  init["[planned] demotime init<br/>makes .demotime/ and a sample screen"]
  check["[planned] demotime check<br/>validates the specs, no browser"]
  test["[planned] demotime test<br/>finds each selector in headless Chrome"]

  author -->|writes| specs
  specs --> serve --> bar
  bar --> inspect
  bar --> onboarding
  bar --> states
  init -.->|creates| specs
  specs -.-> check
  specs -.-> test

  classDef planned fill:#4585884d,stroke:#076678,stroke-dasharray:8 4
  class init,check,test planned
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

## Start

DemoTime is a local proxy. It sends all requests to a web app and adds a dev bar to each HTML page.
The bar shows annotations on page elements: what the element does, what it opens, and who can use it.
The annotations come from the JSON files in `.demotime/screens/` of the app.

You need Node.js 22.1 or newer.

```sh
node src/cli.js --target http://localhost:<port of the app> --port 4400 --specs <app folder>/.demotime
```

Then open http://localhost:4400 and use the app as usual.

- `--target`: the URL of the app.
- `--port`: the port of the proxy. The default is 4400.
- `--specs`: the folder that contains `screens/`. The default is `.demotime`.
- `--demo <the --target URL>`: the app holds fictional data. A guided tour can then let you send a form (see "Tours across pages").

## Layout

| Folder | Content |
|---|---|
| `src/` | The proxy and the bar. |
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

## Use the bar

- The bar starts as a small "DemoTime" pill at the bottom left. Click the pill to expand the bar.
  The bar snaps onto the bottom edge of the window. Click the pill again to collapse the bar. Collapse also sets the mode off and puts the real page back.
- The bar stays open or collapsed in this browser tab: after a link, a sent form, a reload and a change of route. A new tab starts with the pill.
  Only open or collapsed is kept. After a page load, the mode is off and the real page shows. A running guided tour is the exception (see "Tours across pages").
  A change of route without a page load keeps the mode.
- The bar has three modes: Inspect, Onboarding and States. One is on at a time. (See "Onboarding" and "States" below.)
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
  - Green, solid, "Verified": the statement was checked in the code or in the live app.
  - Amber, dashed, "Needs confirmation" (or another value): the statement is not fully checked. Do not rely on it without a confirmation.
- Each role shows as a chip: green with a check (allowed), red with a cross (denied), gray and dashed with a question mark (not set).

## Onboarding

Onboarding shows how to do a job on the screen, step by step. A job is a tour in the screen spec (see "Spec format").
A screen without tours shows Onboarding dimmed.

- Click **Onboarding** in the open bar. The counts make room for the job name, the switch **Explore | Guided** and the steps.
- The bar shows the job of the open tab. Click another tab on the page and the bar follows.
- Click the job name to see all jobs on the screen. Each row shows its steps, its tab and one badge: "Open now", "1 step missing", "Done" or "Draft".
  Point at a row to see its tab framed. Click a row to show that job.
- **Explore**, style "In the bar" (the default): point at a step number in the bar, or move the keyboard focus to it.
  A blue frame marks its part on the page, and a small card explains it.
  - A dashed number: the part is on a tab that is closed (the frame shows that tab), or not on screen right now.
  - An amber "?": the part is not found on the page.
- **Explore**, style "Flashlight": pick it at the foot of the job list. Move the pointer over the page: the step numbers appear near the pointer,
  and the nearest one opens its title. Hold Option (⌥) to see all numbers.
- **Guided**: click "Start tour" or press →. The page dims around the current part, and a card shows the step.
  Next, Back, → and ← move between the steps. If the job's tab is closed, Next on step 1 opens it.
  "Done" on the last step marks the job "Done" in this browser. "End tour" or Escape ends the tour.
- Safety: while Onboarding is on, the annotated parts do not react to clicks, as in Inspect. In Explore, a tab and a `"go": "link"` link can be clicked too.
  During a guided tour the page does not react to clicks or to a changed field. The page sends no form, also not from a page script.
  Limit: the page scripts still get the key presses and the input events in a field. With `--demo`, at a `"go": "send"` step, the whole page
  reacts and the person (never the tour) can send the form. Scrolling works.
- Escape closes one thing at a time: the job list, then the tour, then the mode.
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

## States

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

One file for each screen: `.demotime/screens/<name>.json`. The name can have letters, digits, `_` and `-` only.

```json
{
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
        { "screen": "items-new", "key": "name", "short": "Name", "title": "Type the name of the item", "text": "The name is necessary." }
      ]
    }
  ]
}
```

- `match` must be equal to the URL path of the page. The query string is not part of it.
- `selector` is a CSS selector. It must find exactly one element.
- `selector` can also be `role=<role>[name="<accessible name>"]`, for example `role=button[name="Back"]`. The bar uses the first element with that ARIA role and that name. The role is explicit or implicit (`<select>` is `combobox`). The name is `aria-label`, `aria-labelledby`, the button `value` or the text, with spaces collapsed.
- `status` and `permission.status`: `verified` or `needs-confirmation`.
- `evidence`: a list of `file:line` references in the checkout of the app.
- `tours` is optional. Each tour is one job of the screen. The order of the list is the order of the job list.
  - `id`: letters, digits and `-`, unique in the file. "Done" is remembered by it.
  - `title`: the job name, at most 40 characters.
  - `status`: `verified`, or `needs-confirmation` (the default, shown as "Draft").
  - `steps`: at least 1. `key` is an annotation key of the same file. `short` is the label in the bar (at most 12 characters).
    `title` is the instruction on the card (at most 60 characters). `text` is optional; without it the card uses the annotation's `does`.
  - `press: true` goes on the tab step only, at most once per tour. It lets the guided tour open the tab. The tab must stay on the page
    (a link whose `href` is empty, starts with `#` or `javascript:`, or an element that is not a link and cannot send a form).
    A `<button>` counts only with `type="button"`; an `<input>`, `<select>` or `<textarea>` never counts; an element inside a
    link to another page never counts. The check cannot see the page's own scripts, so confirm every `press` tab once on the
    live page before you mark its tour `verified`.
  - A step on another page has `"screen": "<screen name>"`; its `key` is an annotation of that screen's file. Without `screen`, the step
    is on the file's own screen. The tour stays in the file of the screen where it starts.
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
- `title` is optional: the page's name in the bar, for example `"New item"`. Without it, the bar uses the screen name.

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
