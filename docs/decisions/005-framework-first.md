# 005: Framework first, no live trial now

- Date: 25 December 2026
- Status: accepted

## Decision

Build the framework surface first: CLI `serve`/`check`/`init`, rules module + schema parity, `matchesPath` for `:name` and `/*`, scoped package, README. Drop the 20-hour dogfood trial (work app, 4 flows, quiz roles, demo dates) from the short plan.

## Audience answers that drove this

| # | Question | Answer |
|---|---|---|
| D1 | Audience | Visible to all viewers: presenters, engineers, PMs, stakeholders. No private presenter notes, no leak gate. |
| D2 | Work app and 4 flows | None now. Repeat the trial when a real project adopts DemoTime. |
| D3 | Alpha user | The engineer who built the feature. |
| D4 | Reviewer and question writer | Deferred with the trial. |
| D5 | Demo dates | None. |
| D6 | Notes location | `.demotime/` in the project repo. |

## Consequence

Success is measured on the framework: adopt in under 30 min, `check` catches broken specs with `file:line:column`, drift detection in month 2. The council value gates stay valid for a future live demo.
