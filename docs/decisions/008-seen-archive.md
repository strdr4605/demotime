# 008: Seen/Archive history per browser; filter by release or date

- Date: 25 December 2026
- Status: accepted (answers A1-A4 + new requirement)
- Research: [2026-12-25-seen-archive.md](../research/2026-12-25-seen-archive.md)

## Decided

1. **A1 localStorage history is a must**: session logging of what a user saw/done is kept in the browser (`localStorage`), no server write endpoint in v1.
2. **A2 storage = option A** (`localStorage`, key `demotime:seen:<project>:<profile>:<uid>`, record `{v, at, hash}`); option B (proxy file) only if a real app clears `localStorage` on logout.
3. **A3 identity**: one default profile per browser ("This browser"); named profiles later; key keeps the profile segment from v1.
4. **A4 no auto-archive**: a tour goes to Archive only when the user clicks Done (or the check control); opening a screen/tour does not mark it seen.
5. Unit = tour (A5). Default follow-ups from report §13: A6 Mark done in Explore + row check; A7 closed Archive folder at end of list; A8 all-done hint; A9 edited tour -> Updated; A10 roles change no return; A11 rename/move = New; A12 worktrees no share; A13 `--demo` keeps history; A14 per-tab Pause history; A15 old Done marks -> Archive without date; A17 no team history view.

## New requirement: filter by release or date

User wants to focus on latest additions: filter annotations and flows/features by release version or date.

Proposed (to confirm):
- Optional fields in spec: `since` (ISO date) or `release` (string id) on a tour and/or annotation/screen; add to schema and `check` (format + release id must exist in config).
- `config.json` adds optional `releases`: `[{ "id": "0.4.0", "date": "2026-12-25" }]` so the bar can order and label them.
- Bar filter: segmented dropdown `All | New (unseen) | Since <release> | Since <date>`; combines with Archive (archive list can still be filtered).
- `check` lint: `release` not in config = warn; missing `since`/`release` allowed (old specs unaffected).
- Deterministic fallback without metadata: "New since last visit" uses the seen history timestamps, needs no spec edit.

## Open

- Field names/level: `release` vs `since` at screen, tour, annotation.
- Source of truth: explicit spec fields (portable) vs git tags/commit dates (automatic per app, but jj and untagged repos differ).
- Default filter state for a returning user: New only or All with badges.
