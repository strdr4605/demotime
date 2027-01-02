# 010: Hash routes in "match"

- Date: 2 January 2027
- Status: proposed
- Source: feedback on 0.2.4 from a React app with a hash router (`/#/budget`, `/#/garage`)

## Problem

The bar and `demotime check` read only `location.pathname`. In an app with a hash router, all screens have the path `/`. Thus each spec file matched each screen, and the notes of the other screens showed as "unresolved".

## Decision

1. `match` is a path pattern. Optionally, `#` and a hash-route pattern follow it: `/#/budget`, `/#/orders/:id`, `/app#/settings/*`.
2. The hash-route pattern starts with `/` and has the same grammar as the path pattern: `:name` is one segment, a last `*` is the remaining segments, a `/` at the end is ignored.
3. `?` is not permitted in any part. One `#` at most.
4. The route of a page is `location.pathname`, plus `location.hash` when the hash starts with `#/`. The hash is cut at the first `?`. Other hashes (`#top`, empty) are not routes: the hash route is then `/`.
5. One helper gives the route: `routeOf({ pathname, hash })` in `src/match.js`. The bar and Onboarding use it where they used `location.pathname` to match.
6. A pattern without `#` ignores the hash. Spec files of 0.2.4 and earlier stay valid and match the same pages.
7. A pattern with `#` matches only when the path part and the hash part match.
8. Winner: compare the path parts first, with the rules of 0.2.4. If they are equal, a pattern with `#` wins. For 2 patterns with `#`, compare the hash parts with the same rules (fewest parameters, then segment rank, then text).
9. `canonical()` includes the hash part. Thus `/#/orders/:id` and `/#/orders/:key` are the same pages (`route/match`), and `/#/budget` and `/#/garage` are different pages.
10. `example` can have a hash route: `/#/orders/1042`.
11. The bar makes the check again on `hashchange` and `popstate`. The text "no spec for" shows the route with the hash.
12. Onboarding: a change of the hash route is a page change. A `"go": "link"` step to `#/garage` continues the tour on the subsequent screen, with no page load. A link to `#pane` stays a link in the page.
13. The proxy does not change. A browser does not send the hash to a server, and the proxy uses the path only for its own `/__demotime/` files.

## Rejected

- A separate `"hash"` key in the spec file. It needs a second key in each rule that reads `match` (`route/*`, `tour/go-order`, the winner), and 2 files of one page can then disagree in 2 places. One text is one page.
- `"match": "#/budget"` without a path. It is shorter, but it is a second form of the same page, and it does not say which path the app is on. `/#/budget` is the text that the person sees in the address bar.
- Always include the hash in the route, also `#top`. An anchor link then changes the page and removes the notes.

## Limits

- `canonical("/#/")` is not equal to `canonical("/")`. `/` matches each hash route. `/#/` matches only hash route `/`. Thus `check` does not report them as duplicates.
- A query string in the hash (`#/orders?tab=2`) is ignored, as the query string of the path is.
- `isSafeTab` in Onboarding is not changed: a tab with `href="#/x"` still counts as a part of the page.
