# DemoTime Onboarding: design

- Date: 7 December 2026
- Status: built (`src/onboarding.js`). The design was agreed on 7 December 2026. Section 11 (tours across pages) was added on 8 December 2026.
- Working mockup, open it in a browser: [2026-12-07-onboarding-mockup.html](2026-12-07-onboarding-mockup.html): a fake page with tabs, with the Onboarding bar, the job list, Explore and Guided, with the agreed motion.

## Goal

DemoTime gets a second mode next to Inspect: **Onboarding**. Onboarding explains a screen as a set of jobs, step by step, in the order a person does them.
It has two types:

- **Explore**: free roam. The order is shown without forcing anything. For stakeholders who want to look around.
- **Guided**: a step-by-step tour with a soft dim on the page. For a walk-through in a demo or a training call.

It must feel smooth, calm and consistent with the Inspect card: same frame, same card skin, same springs.

## Words

| Word | Meaning |
|---|---|
| Part | An element on the page that has an annotation in the spec. |
| Job | One task a person does on the screen, for example "Add an item". On a page with tabs, each tab is one job. |
| Tour | The spec entry for one job: a title and an ordered list of steps. |
| Step | One part of a tour: which part, a short label, a title and a text. |
| Frame | The blue frame around a part (the same frame as in Inspect). |

## Not in scope

- Recording a tour by clicking. Tours are written in the spec file.
- Doing the job for real. DemoTime never fills, picks or submits anything (see Safety).
- Tours for a tab that leaves the page.

## 1. The mode and the bar

### The mode switch

The open bar shows a segmented switch: `[Inspect | Onboarding | States]`. States is the third mode: see [2026-12-08-states-design.md](2026-12-08-states-design.md).

- A blue highlight (the thumb) marks the mode that is on. When you switch, the thumb stretches across both modes, then settles on the new one.
- Click the lit mode again, or push Escape, to turn it off. With no mode on, the bar shows the counts, as today.
- Escape closes one thing at a time, the top one first: the Inspect card or the job list, then a running tour, then the mode.
- Collapsing the bar turns off the mode that is on.
- The switch is a radio group for assistive technology. The arrow keys move between the modes.

### The right side of the bar

- Inspect on: as today, the counts ("18 inspectable · 14 on other tabs", and "unresolved").
- Onboarding on: `[job name ⌃] [Explore | Guided] [middle]`. The counts are hidden; they belong to Inspect.
  - Explore, style "In the bar": the middle shows the step row.
  - Explore, style "Flashlight": the middle shows "Point at the page. Hold ⌥ for all."
  - Guided, no tour running: the middle shows "Start tour" and "4 steps".
  - Guided, tour running: the middle shows "Step 2 of 4" and "End tour".
- `Explore | Guided` is a secondary switch: a white thumb on a gray track, so it does not compete with the blue mode switch.

### The job list

- Click the job name to open the list. It rises out of the job name.
- A row shows: an icon, the job name, "4 steps · New item tab", and one badge:
  - "Open now": the job of the tab that is open.
  - "Done": the job's guided tour was finished in this browser.
  - "Draft": the tour has `"status": "needs-confirmation"`.
  - "1 step missing": a step has no matching part (see section 6).
- Hover a row: the frame glides to that job's tab, so you see where the job lives.
- Click a row: the list closes and the bar shows that job.
- The foot of the list holds the second secondary switch: **Explore style: In the bar | Flashlight**.
- The list closes on a click outside it, on Escape, or when a job is picked.
- During a guided tour the job name is grayed and the list does not open.

### Which job the bar shows

- When Onboarding turns on, the bar shows the job of the open tab: the tour whose `press` step is the selected tab. A tab counts as selected when it, or the `li` around it, has `aria-selected="true"` or the class `active`.
- If no tab reads as selected, the bar shows the tour with the most steps on screen. Steps that several tours share (such as `next`) do not count. On a tie, or if no tour has a step on screen, the bar shows the first tour in the file.
- When the selected tab changes (for example, you click another tab), the bar switches to that job.
- A job picked in the list stays until the job on screen changes.
- Not during a guided tour: then the job stays until the tour ends.

### Remembered in the browser

Stored in `localStorage` of the proxy origin:

| Key | Values |
|---|---|
| `demotime:onboarding-type` | `explore` (default) or `guided` |
| `demotime:explore-style` | `bar` (default) or `flashlight` |
| `demotime:done:<screen>:<tour id>` | `1` when the guided tour was finished |

The mode itself is not remembered. The bar still starts as the collapsed pill on each page load.

### A screen without tours

If no spec that matches the page has a `tours` list, the Onboarding segment is dimmed and not clickable. Its tooltip is "No tours on this screen yet".

## 2. Explore

Explore adds nothing to the page until you use the bar (style "In the bar") or point at the page (style "Flashlight"). The page never dims.

### Style "In the bar"

- The middle of the bar shows the steps of the job as a numbered row: `1 Tab · 2 Type · 3 Shelf · 4 Save`, joined by short lines.
- Hover a step, or move the keyboard focus to it: the frame goes to its part and a small card opens beside the part. The card shows the step number, the title and the text.
- Move along the row: the frame and the card glide from part to part. The steps before the current one and their lines get a light blue tint.
- Leave the row: after 160 ms the frame and the card fade out. The delay lets the pointer cross the gaps between steps without a blink.
- Only the row reacts. Hovering a part on the page does nothing in this style.
- Narrow window: if the row does not fit, it shows the numbers only, and the step under the pointer opens its label.
- The small card opens to the right of the part if it fits, else below, else above. It never covers the part. Its notch points at the part. Width 250 px.

### Style "Flashlight"

- A soft round light (300 px, very light blue) follows the pointer over the page.
- The numbers of the job's steps that are on screen sit on the top left corner of their parts. Each number fades in as the pointer gets near its part: fully visible within 24 px, gone at 204 px and more, scaled from 55% to 100% with it.
- The pointer within 30 px of a part: that number lifts 10 px, opens into the step title, and the frame lights the part.
- Hold Option (⌥): all numbers are fully visible.
- The pointer on the bar or on the job list: the light and the numbers fade out.
- Steps whose part is not on screen show nothing in this style. When the job's tab is closed, only the tab's own number shows.

### A step on a closed tab (style "In the bar")

- Its number in the row has a dashed outline.
- Hover it: a dashed frame goes to the tab that holds the job, and the card says "This step is on the Edit item tab. Open the tab to see it."

## 3. Guided

### Start

- Click "Start tour" in the bar, or push the right arrow key while Guided is on. The arrow keys do nothing for the tour while the focus is in a text field or a list on the page.
- The page dims: a dark layer at 22% opacity with a hole around the current part. The hole is the frame's shadow, so it always follows the frame.
- The step card grows out of the "Start tour" button and lands beside the first part.

### The step card

Same skin as the Inspect card: white, 12 px corners, the sheet shadow, a notch that points at the part. Width 320 px. From top to bottom:

1. A small route icon, the job name, and "2 of 4" on the right.
2. The progress line: one segment per step. Done steps are light blue, the current step is solid blue.
3. The step title (15 px, semibold) and the text.
4. Only on step 1: the role chips of the tab's annotation (for example "viewer ✕ · admin ✓"), when at least one role is denied.
5. Only on the last step: "In the tour, nothing is sent", in green with a shield icon.
6. The foot: "Back", the keys "← →", and "Next" (blue). On the last step "Next" becomes "Done ✓". On step 1 "Back" is disabled.

The card opens below the part if it fits, else above. It never covers the part.

### Moving between steps

- Next, Back, and the right and left arrow keys.
- The order of the motion: the frame moves first; the card text slides out; the card glides to its new place; the new text slides in from the side you are heading to (from the right on Next, from the left on Back); the new progress segment fills.
- If the next part is outside the window, the page scrolls smoothly until the part is in the middle. The frame follows the part while the page scrolls.

### A job whose tab is closed

- Step 1 is the tab. Its text gets one more sentence: "Press Next and the tour opens the tab for you."
- On Next, DemoTime clicks the tab (only a tab with `"press": true`; see Safety). The tab gets a small press (it shrinks to 95% and back). Then DemoTime waits until the part of step 2 is on screen, at most 2 seconds, and moves on.
- Back to step 1 does not close the tab again.

### End

- "Done ✓" on the last step: the dim and the frame fade. The card flies into the Onboarding segment of the bar and disappears. The Onboarding segment pops once, and the job gets "Done" in the list.
- "End tour" in the bar, Escape, switching to Explore, turning Onboarding off, collapsing the bar, or leaving the page: the tour ends the same way, without "Done".
- The bar shows "Start tour" again.

### While the tour runs

- The job name in the bar is grayed and the job list does not open.
- All presses on the page are stopped (see Safety). The page can still scroll.

## 4. Tours in the spec file

Tours are a new optional `tours` list in the screen spec (`.demotime/screens/<name>.json`), next to `annotations`.

```json
{
  "screen": "items",
  "match": "/items",
  "roles": ["admin", "viewer"],
  "annotations": { "...": {} },
  "tours": [
    {
      "id": "add-item",
      "title": "Add an item",
      "status": "needs-confirmation",
      "steps": [
        { "key": "tab-new", "short": "Tab", "title": "Open the New item tab", "press": true },
        { "key": "new-type", "short": "Type", "title": "Pick the item type",
          "text": "Tool or Part. It filters the Shelf list." },
        { "key": "new-shelf", "short": "Shelf", "title": "Pick the shelf" },
        { "key": "next", "short": "Save", "title": "Save with Next" }
      ]
    }
  ]
}
```

| Field | Rule |
|---|---|
| `id` | Required. Letters, digits and `-`. Unique in the file. Used for "Done". |
| `title` | Required. The job name in the bar and in the list. At most 40 characters. |
| `status` | Optional. `verified` or `needs-confirmation` (default). `needs-confirmation` shows "Draft" in the job list. |
| `steps` | Required. At least 1 step. |
| `steps[].key` | Required. An annotation key of the same file. The part, its selector and its status come from that annotation. |
| `steps[].short` | Required. The label in the bar row. At most 12 characters. |
| `steps[].title` | Required. The instruction on the card. At most 60 characters. |
| `steps[].text` | Optional. If missing, the card uses the annotation's `does`. |
| `steps[].press` | Optional, `true` only on a tab step. It allows the guided tour to open the tab, and it marks the tab that holds the job. At most 1 per tour. |

- The order of `tours` is the order of the job list.
- If several specs match the page, their tours are listed in the order of the spec files.
- The bar checks the tours when it loads the specs. A broken rule does not stop the bar: the problem shows in Inspect's "unresolved" list, with the prefix `tour <id>`, and the tour shows what it can (see section 6).

## 5. Safety

The rule of the README stays: while DemoTime runs, do not submit a form in the target app. Onboarding enforces it.

- **Onboarding on (Explore and Guided):** the same guard as Inspect (`PRESS_EVENTS` in `src/bar.js`). Presses on annotated parts do not reach the page: pointer and mouse down and up, click, double click, middle click and right click. Enter or Space on a focused button arrives as a click, so it is stopped too. A form submit from an annotated button is stopped. A stakeholder cannot press the real Next or pick an item. Thus the page loads no data from the server. The known gaps of Inspect stay as they are (listed at the top of `src/bar.js`).
- **Exception:** a part that a tour marks with `"press": true` can be clicked, so switching tabs works.
- **Parts without an annotation** work as usual in Explore.
- **During a guided tour:** all presses and all form submits on the page are stopped, not only those on annotated parts. Scrolling still works.
- **What the tour can press:** only a step with `"press": true` whose element is a tab (inside `[role="tablist"]` or `.nav-tabs`, or with `role="tab"`) and stays on the page: a link whose `href` is empty, starts with `#`, or starts with `javascript:`, or an element that is not a link and cannot send a form. A `<button>` counts only with `type="button"`; an `<input>`, `<select>` or `<textarea>` never counts; an element inside a link to another page never counts. This check cannot see the page's own scripts, so every `press` tab is confirmed once on the live page before its tour is marked `verified`. While the tour presses a tab, only events from that tab pass the guard. Anything else is refused: the tour does not press it, it shows the step as usual, and it reports the problem in the "unresolved" list.

- **Tours across pages** have one exception, in demo mode only: see section 11.

## 6. Missing and hidden parts

| Case | Explore ("In the bar") | Guided | Job list |
|---|---|---|---|
| The key has no annotation, or the selector finds nothing | Amber number with "?". Card: "Not found on this page." | Card above the bar, no frame, same text. Next works. | "1 step missing" |
| The part is not on screen and the job's tab is not the selected tab (a closed tab) | Dashed number. Dashed frame on the tab; card "This step is on the X tab. Open the tab to see it." | The tour opens the tab first (section 3). | |
| The part is not on screen, but the job's tab is selected (for example, it shows only after a lookup) | Dashed number. Card: "This part is not on screen right now." | Card above the bar, no frame, same text. Next works. | |
| The tour pressed the tab, but the part does not appear within 2 s | | Card above the bar, no frame: "This part is not on screen right now." | |
| The page path changes or the page unloads | The bar reads the tours of the new page. | The tour ends without "Done". | |

## 7. Motion

Same motion language as the Inspect card. Things that appear use POP (spring, damping 0.72, about 4% overshoot). Things that move use GLIDE (spring, damping 0.9, almost no overshoot). Fades out use the ease-in curve `cubic-bezier(0.5, 0, 0.75, 0)`; fades in use `cubic-bezier(0.16, 1, 0.3, 1)`.

| Moment | Motion |
|---|---|
| Mode thumb | Stretches over both modes (at 42% of the time), then settles. GLIDE, 460 ms. From off: grows from 70%, POP, 320 ms. To off: shrinks to 86% and fades, 150 ms. |
| Secondary thumbs | Slide. GLIDE, 380 ms. |
| Bar middle changes | Old content fades and drops 4 px (100 ms). New items rise 6 px and fade in, one after another (300 ms, 28 ms apart). |
| Job list opens | Rises 8 px from 92% scale, POP, 320 ms. Rows follow, 35 ms apart. Closes in 140 ms. |
| Frame appears | From 106% scale and transparent, POP, 320 ms. |
| Frame moves | GLIDE, 420 ms. |
| Frame leaves | Fades, 200 ms. |
| Small card (Explore) | Appears from 94% and 6 px to the left, POP, 340 ms. Moves with the frame, GLIDE, 400 ms. |
| Step in the row | The number grows to 110%, POP, 350 ms. |
| Flashlight number | Follows the pointer distance with 120 ms of smoothing. The near one lifts 10 px. Its label opens with POP, 500 ms. |
| Guided start | The card grows out of the Start button from 30%, POP, 460 ms, 60 ms after the frame. |
| Guided step | Text out 110 ms (slides 10 px). Card glides, GLIDE, 440 ms. Text in 300 ms (from 12 px on the side you go to). Progress segment fills from 20%, 420 ms. |
| Tab press by the tour | 100% to 95% to 100%, 220 ms. The frame waits 160 ms. |
| Guided end | Frame and dim fade, 200 ms. The card flies into the Onboarding segment while it shrinks to 12%, 420 ms. The Onboarding segment pops to 110%, POP, 380 ms. |

**Reduce motion** (system setting): no moves, no scales and no stretch. Everything fades in 120 ms. The flashlight light is not shown; the numbers fade in and out without the lift. The page scrolls without smoothing.

## 8. Code layout

Onboarding does not go into `src/bar.js`, because that makes the file too large. The code is three ES modules, each with one job:

| File | Job |
|---|---|
| `src/bar.js` | Entry point. Mounts the bar, the mode switch, loads the specs, finds the parts, keeps Inspect. |
| `src/motion.js` | Shared motion and placement: the springs, the frame, card placement and the notch. Used by Inspect and Onboarding. No state of its own. |
| `src/onboarding.js` | The job list, Explore, Guided, and `checkTours(spec)`. `checkTours` is a pure function (no page access), so Node tests can import it. |

- `src/proxy.js` serves `/__demotime/bar.js`, `/__demotime/motion.js`, `/__demotime/onboarding.js` and `/__demotime/states.js`, and no other file from `src/`. All four as `text/javascript`. States added `states.js`. The injected tag becomes `<script type="module" src="/__demotime/bar.js"></script>`. After an update, restart the proxy.
- The content of the target app stays in the `.demotime/screens/` folder of that app.
- `README.md` gets a section "Onboarding" (how to use it) and the `tours` format under "Spec format".
- **Stack-agnostic:** the engine (`src/`) holds no content of a target app: no names, addresses, selectors, rules or wording. Everything that is specific to an app stays in its `.demotime/` folder. Examples and tests use fictional pages.
- A third mode, States, follows after Onboarding: see [2026-12-08-states-design.md](2026-12-08-states-design.md). The mode switch is built so that a third segment can be added.

## 9. Tests

**Node tests:**

- `test/tours.test.js`, for `checkTours`: unknown key, `press` on more than 1 step, `short` longer than 12 characters, duplicate `id`, missing `title`, empty `steps`.
- `test/proxy.test.js`: the proxy serves the module files and refuses other files in `src/`; the injected tag is the module tag.

**Browser tests** (`test/bar.test.js`, Playwright):

- The fixture spec gets 2 tours; the fixture page gets 2 tabs.
- Switching between Inspect and Onboarding, and off.
- Explore, "In the bar": hovering a step shows its card and the frame; hovering a part on the page shows nothing.
- Explore, a step on a closed tab: dashed number, the card names the tab.
- Guided: start, Next, Back, End tour, Escape.
- Guided on a closed tab: the tour opens the tab and goes to step 2.
- The page's own button handler never runs during Explore and Guided (the click log stays empty).
- "Done" shows in the job list after Done, and survives a reload.

**Manual check** (in the browser pane, before handing over): a page of the target app through the proxy, and the test page; once with Reduce motion off and once on.

## 10. Content: the tours of the sandbox app

The tours are drafted from the annotations and the code of the target app. All start as `needs-confirmation` until a designer or a developer checks them.

| Tour | Steps (annotation keys) |
|---|---|
| Add an item (`add-item`) | `add`, `name`, `save`, `confirm-ok`, `items` |
| Look around (`look-around`) | `nav-items`, `sidebar-toggle`, `user` |

- The step titles and texts are written in the implementation and checked against the code.
- `delete` is not part of a job tour. It stays an Inspect annotation.
- Before you write a tour with a `press` step, do 2 checks on the live page:
  - Make sure that the part is a tab that stays on the page (section 5).
  - Find how the page marks the selected tab (section 1).

## 11. Tours across pages

Added on 8 December 2026. A tour can go on over several pages, for example the 2 pages of the "Add an item" job: `/items` and `/items/new`.

### In the spec file

- A step can name another screen: `{ "screen": "items-new", "key": "name", ... }`. Its `key` is an annotation of that screen's file. A step without `screen` belongs to the file's own screen, as before.
- The tour stays in the file of the screen where it starts.
- A screen file can have an optional `"title"`, for example `"New item"`. The bar uses it to name the page. Without it, the bar uses the screen name.
- The last step on a page says how the tour gets to the next page, with `"go"`:
  - `"go": "link"`: the part is a plain link that opens the next page (no form is sent).
  - `"go": "send"`: the part sends a form, and the next page comes from that (for example the wizard's Next button).
- The checks of section 4 also apply across files: a step's key must be in the file of its screen, and a page change needs a `go` step. A problem shows in the "unresolved" list, as before.

### Moving to the next page

- **`go: "link"`**: in Guided, Next clicks the link for you, as it opens a closed tab. Opening a page is allowed everywhere. In Explore, the link stays clickable, like a tour's tab.
- **`go: "send"`**, in demo mode (the app holds fictional data): the card says "Fill in this step and press Next on the page. This sends the form with test data." The guard lets the person press that one part; the tour never presses it itself.
- **`go: "send"`**, anywhere else: the press stays blocked. The card says "The next steps need demo mode: sending this form is blocked here." The card's Next is disabled on that step.
- The proxy knows when it runs in demo mode: it gets the option `--demo <URL>` (the sandbox scripts in `package.json` add it) and tells the bar. The URL must be the `--target` URL, else the proxy does not start. Without the option, no form is ever sent.

### On the next page

- The running tour is kept in this browser tab only (the tab's own memory, `sessionStorage`). A second tab starts clean.
- When the new page is the page of the next step, the bar opens by itself with Onboarding and Guided on. The dim comes back, and the card grows out of the bar on the next step.
- When the same page comes back (for example, the server found an error in the form), the tour stays on that step. The card adds: "The page came back. Check the message on the page, fix it, and press Next again."
- When the page is not part of the tour, the tour ends without "Done", as before.
- The tour also picks up when you reach the next page another way, for example from the menu.

### Back

- After `go: "link"`, Back on the first step of a page goes back with the browser's back, and the tour resumes on the step before.
- After `go: "send"`, Back stops at the first step of the page. Its tooltip: "Earlier steps are on the previous page." If the tour goes back more, the browser offers to send the form again.

### Explore and the job list

- Explore: steps on other pages have a dashed number. Their card says "This step is on the New item page." A thin line in the step row separates the pages.
- Flashlight: only the steps of this page show.
- The job list shows the tours that start on this page and the tours that pass through it. A row says, for example, "5 steps · 2 pages". A tour that starts on another page adds "Starts on Items".
- Start tour on a page in the middle of a tour starts at the first step of this page.
- "Done" is saved when the last step on the last page is done.

### Tests and content

- Node: the checks across files (a key on another screen, a page change without `go`).
- The fixture gets a second test page, linked from the first, and a form that the demo option lets through.
- The first tour across pages: "Add an item" in the sandbox app, in demo mode.
