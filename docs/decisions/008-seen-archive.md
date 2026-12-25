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

Decided (VF1-VF12, answers by user 25 December 2026; design in [2026-12-25-version-filter.md](../research/2026-12-25-version-filter.md)):
- Filter model revised by the user (25 December 2026): no `releases` list; use the commit / commit date instead (VF8, VF9). Raw commit hashes stay in the spec so the user can point an engineer to the commit that changed the flow.
- Fields: `since` (ISO date) for the filter, plus optional `commit` hash (raw, no release id) tying a tour/annotation to the commit; `changed` same shape for later behavior changes (VF1, VF2). VF9: keep raw hashes, no semantic release labels.
- Levels: screen (default for its items), tour, annotation; nearest wins (VF3).
- No `config.releases` list in v1; a release/version list can be added later if needed.
- Bar filter: one "Since" control: All / date (from commit date / `since`). No "New (unseen)" in the menu v1 (VF4 no); Archive covers seen. Default All with badges for a returning user (VF5).
- Badges: "New", "Changed" with date/commit short hash; no "New since last visit" fallback (VF6 yes; "First seen here" deferred, VF7 ok to skip for initial version).
- `check`: format errors on `since`/`commit`; missing metadata OK.
- Finished tour that matches filter: stays in Archive with filtered count (VF10); old tour with one new step matches, below new tours (VF11).
- VF12: "no new browser features" limit dropped by the user (25 December 2026): browser features for Archive and filter are allowed.
- No automatic open tracking now: only Done is stored (VF7).
