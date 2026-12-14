# The atom app: specification

The atom app is the smallest app that lets us test each DemoTime feature.
Each stack in `sandbox/<stack>/` builds this same app.

## Rules for all stacks

- All stacks use the same element IDs and the same URL paths.
- All stacks use the stylesheet `sandbox/atom.css`.
- Each stack has its own dependencies and its own `.demotime/screens/` folder.
- The screen files of all stacks have the same selectors. Only the `file:line` evidence is different.
- A stack has about 200 lines of code.
- An element that only `admin` can use has the `hidden` attribute for `viewer`. Thus its selector always finds it.

## Parts

| Part | Content | DemoTime feature it tests |
|---|---|---|
| Header (sticky) | app name, `#sidebar-toggle`, user picker `#user` (`admin`/`viewer`, cookie `user`, no password) | View as |
| Sidebar `#sidebar` (left, can close; state in localStorage, key `sidebar`) | `#nav-items`, `#nav-new` (hidden for `viewer`) | tour step in nav, permission annotations |
| Main `#main`, page `/items` | list `#items`, `#add` (hidden for `viewer`), `.delete` in each row `.item` (admin only) | Inspect, permissions |
| States of `/items` | list, `#empty`, `#error` (`/items?state=empty` or `/items?state=error`) | State |
| Flag `compact` per user | `admin`: `#items` is a table. `viewer`: `#items` is a list of cards. | Variant |
| Page `/items/new` | form with `#name` + `#save`, then modal `#confirm` with `#confirm-ok`, then back to `/items` | tour across pages and into a modal, the submit guard |
| `viewer` opens `/items/new` | `#denied` (403); reachable only from a direct URL or a Copy-view link | denied access, Copy view |
| `?dir=rtl` | layout mirrors, sidebar moves to the right | RTL |

## Details

- `#empty` and `#error` are always on the page. They have the `hidden` attribute when the list shows.
- `#confirm` is a native `<dialog>`. `#save` opens it. `#confirm-ok` saves the item. `#confirm-cancel` closes it.
- The first user is `admin`. A change of `#user` sets the cookie and loads the page again.
- The app starts with 3 items. Stack `node`: a restart of the app puts them back. Stack `react`: a new browser tab puts them back.
- `?dir=rtl` and `?state=` apply to that page only. The links of the app do not keep them.
- An empty name, or a name of only spaces, saves no item. The page `/items/new` shows again with an empty field.

## Differences between the stacks

The DOM in `<body>` is the same in all stacks, apart from these differences:

- Stack `react` puts the app in `<div id="root">`. Stack `node` puts the app directly in `<body>`.
- Stack `node` sets the `selected` attribute on the `<option>` of the user. Stack `react` sets only the value of `#user`.
- Stack `node` sends the forms to the server. Stack `react` has the same `method` and `action`, but it stops the send.
- Stack `react` has no server of its own, thus each HTTP status is 200. Stack `node` gives 403 for `#denied`.
- An unknown path, for example `/nope` or `/items/`, shows "Page not found." Stack `node` gives the status 404.

## Cut on purpose

Login page, 3rd role, edit page, search, loading state, 2nd flag, mobile drawer, breadcrumbs, footer, styling beyond plain CSS.

## Known problem to check

When the sidebar closes, the width of `#main` changes, but the size of `body` does not.
DemoTime measures again on a ResizeObserver on `body` (`src/states.js`). Frames and cards on `#main` can stay at the old position.
