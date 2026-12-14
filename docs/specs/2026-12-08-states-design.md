# DemoTime States: design

- Date: 8 December 2026
- Status: built (`src/states.js`). The mockup was approved on 8 December 2026. States reuses the mode switch, frame, cards and motion of Onboarding (see [2026-12-07-onboarding-design.md](2026-12-07-onboarding-design.md)).
- Working mockup, open it in a browser: [2026-12-08-states-mockup.html](2026-12-08-states-mockup.html). A fake "New item" page with fictional data, the States mode, the state list, one state applied, All errors with the stepper.

## Goal

Show every state of a screen without using the real app: the error messages, the empty lists, the loading screens, the notices and the dialogs. A stakeholder sees them all in one place, on the real page. Nobody sends forms with wrong data to make the errors happen.

## Words

- **State**: one way the screen can look, other than normal. Example: "Name is too long".
- **Group**: the kind of state: Errors, Empty, Loading, Notices, Dialogs.
- **Change**: what a state does to the page. Example: a red message under the Name field.
- **Simulated**: DemoTime changes the page only in this browser tab. Nothing is sent to the server.

## Not in scope

- Making the real server return the state (for example with test data in the target app).
- States that need a page DemoTime cannot open. A state belongs to one page, like an annotation.
- Editing states in the bar. They are written in the screen file.

## 1. In the bar

- The mode switch gets a third segment: **Inspect | Onboarding | States** (a "layers" icon). The thumb moves and stretches as it does between two segments.
- When States is on, its controls replace the counts on the right side of the bar, as Onboarding's do:
  - **The state button**: the current state. "Normal" when no state is on, else the state's title, or "All errors · 6". A chevron. A click opens the state list.
  - **All errors**, with a count badge: shows every error state at once (section 3). Soft red while it is on.
  - **The stepper** "‹ 2 of 6 ›", only while All errors is on. The left and right arrow keys do the same, except while the focus is in a field.
  - **Reset** (a circular arrow, "Normal"), only while a state is on. The page goes back to normal.
- **The Simulated tag**: while any state is on, an amber "Simulated" tag stays in the bar, also after switching to Inspect or Onboarding. Its tooltip: "A simulated state is on. Reset to see the real page." So you can inspect an error message, or show it in a tour.
- A state stays on until Reset, until the bar is collapsed, or until the page is reloaded or left.
- A screen without states shows States dimmed, with the tooltip "No states on this screen yet".
- Escape closes one thing at a time: the state list, then the card, then the mode. Escape does not reset the state.

## 2. The state list

- It rises out of the state button, like the job list.
- Head: "States of this screen" and the count.
- Rows in groups, each group with a small heading and its count, in this order: Errors, Empty, Loading, Notices, Dialogs.
- A row: a small icon in the group's color (red Errors, gray Empty, blue Loading and Notices, dark Dialogs), the title, a smaller line "When: ..." in plain words, and a "Draft" badge when the state is not verified. The state that is on has a check mark.
- Hover a row: a dashed frame goes to the parts of the page the state changes.
- Click a row: the list closes and that state is on, alone. All errors goes off.
- A state whose parts are not on the page shows "Not on this page" instead of "Draft", and cannot be picked.

## 3. Showing states

### One state

- The page changes in place, with motion (section 6), and a card opens beside the changed part. The card has the same skin as the Inspect card:
  - the title and the status chip (Verified, or Draft);
  - "When it shows: ..." in plain words;
  - the exact message, in quotes;
  - where it comes from in the code, for example `server.js:71`, small and in monospace;
  - in green with a shield icon: "Simulated in your browser. Nothing is sent."
- A dialog state (for example "Session expired") opens as a dialog over the page. Its card sits beside the dialog.

### All errors

- Every error state is on at once. Each changed part gets a small red number on its top left corner. The numbers go from the top of the page to the bottom.
- Hover a number: its card opens.
- The stepper goes from error to error: the frame glides to the part, the card follows, and the page scrolls the part into view if needed.
- Two error states on the same part (for example "Name is required" and "Name is too long") cannot show together. The part shows the first one in the file, and its number shows both, for example "3, 4". When the stepper reaches the second one, the part switches to it.
- Dialog states are not part of All errors. They open one at a time from the list.

### Reset

- Everything DemoTime changed fades back to how it was. DemoTime keeps a copy of what it changed, so the page is exactly as before.

## 4. States in the spec file

States are a new optional `states` list in the screen spec (`.demotime/screens/<name>.json`), next to `annotations` and `tours`.

```json
"states": [
  {
    "id": "name-too-long",
    "group": "errors",
    "title": "Name is too long",
    "when": "The name has more than 40 characters.",
    "status": "needs-confirmation",
    "evidence": ["server.js:71"],
    "changes": [
      { "key": "name", "invalid": true, "message": "The name can have at most 40 characters." }
    ]
  }
]
```

| Field | Rule |
|---|---|
| `id` | Required. Letters, digits and `-`. Unique in the file. |
| `group` | Required. `errors`, `empty`, `loading`, `notices` or `dialogs`. |
| `title` | Required. At most 40 characters. |
| `when` | Required. When the real app shows this state, in plain words. At most 80 characters. |
| `status` | Optional. `verified` or `needs-confirmation` (default, shown as "Draft"). |
| `evidence` | Optional. `file:line` references in the checkout of the target app, as for annotations. |
| `changes` | Required. At least 1. Each change names its part with `key` (an annotation key of the same file). |

The kinds of change:

| Change | What DemoTime does |
|---|---|
| `"invalid": true` | Marks the field as wrong: red border, `aria-invalid="true"`. |
| `"message": "..."` | Shows the message under the part, in the page's error style. |
| `"banner": { "tone": "danger" or "info", "text": "..." }` | Puts a message box above the part. |
| `"show": true` / `"hide": true` | Shows a part the page hides, or hides a part. |
| `"text": "..."` | Replaces the part's text. |
| `"disabled": true` | Disables the part. |
| `"loading": true` | Covers the part with a gray shimmer. |
| `"empty": "..."` | Shows the text as the only content of a list or dropdown. |
| `"dialog": { "title": "...", "text": "..." }` | Opens a dialog over the page. No `key` needed. |

- A problem in a state shows in the "unresolved" list with the prefix `state <id>`, as tours do. Examples: an unknown key, an unknown change, a missing field. The state shows what it can.
- To check during the build: some pages use custom-element fields from a component library. It is possible that only the field's own validation gives their red error look. DemoTime cannot set that validation from outside. If so, DemoTime draws its own red outline and message under the field, in the page's error colors.

## 5. Safety

- States never send anything. They change the page only in this browser tab.
- While States is on, presses on annotated parts are stopped, as in Inspect, so a click on the real Next does nothing.
- A state stays shown in Inspect and Onboarding, with the Simulated tag. The guard of the other mode applies.

## 6. Motion

Same motion language as Inspect and Onboarding.

| Moment | Motion |
|---|---|
| Mode thumb with three segments | As in Onboarding: stretches over the segments it passes, then settles. GLIDE, 460 ms. |
| State list opens | As the job list: rises 8 px from 92%, POP, 320 ms. Rows follow, 35 ms apart. |
| Error message appears | Slides down 4 px and fades in, 260 ms. The field border turns red in 200 ms. |
| Banner appears | Grows from 0 height and fades in, GLIDE, 320 ms. |
| Loading shimmer | Fades in, 200 ms; the shimmer moves across in 1.2 s, again and again. |
| Dialog | Grows from 96% and fades in, POP, 320 ms; the page behind dims. |
| Numbers in All errors | Pop in one after another, 40 ms apart, POP, 320 ms. |
| Stepper | The frame moves, GLIDE, 420 ms. The card follows, as in Guided. |
| Reset | Every change fades out, 160 ms. |

**Reduce motion**: everything fades in or out in 120 ms. No slide, no growth, no moving shimmer.

## 7. Code layout

- New module `src/states.js`: the state list, applying and undoing changes, All errors and the stepper. `checkStates(spec)` is a pure function (no page access), so Node tests can import it, like `checkTours`.
- `src/bar.js` gets the third mode segment and serves `states.js` through the proxy, like `onboarding.js`.
- **Stack-agnostic:** the engine (`src/`) holds no content of a target app: no names, addresses, selectors, rules or wording. Everything that is specific to an app stays in its `.demotime/` folder. Examples and tests use fictional pages.

## 8. Tests

- Node: `checkStates`: unknown key, unknown group, unknown change, missing `when`, duplicate `id`.
- Browser: one state on and Reset gives the page back exactly; All errors numbers; the stepper; two errors on one part; the Simulated tag in Inspect; a click on an annotated part does nothing while States is on.
- Hand check in the browser pane on the fixture page and on a page of the target app.

## 9. Content

- The states of each screen are drafted from the code of the target app: the server's error messages, the page's own checks, the empty and loading cases. Every state starts as `needs-confirmation`.
- First screens: `/items` and `/items/new` of the sandbox app. The sandbox form has only the Name field. The mockup adds more fields only to show more states together.
