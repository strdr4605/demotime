# 002: `demotime test` stays in the CLI

- Date: 25 December 2026
- Status: accepted

## Decision

The CLI keeps a `demotime test` command: headless Chrome loads each screen of the running app and checks each selector against the real DOM. See [research/2026-12-25-cli-design.md](../research/2026-12-25-cli-design.md).

## Reason

`demotime check` is static only (JSON, shapes, tours, states, evidence files). Only `test` proves that a selector matches exactly one visible element on the real page.

## Schedule

Month 2 of the long plan, about 9 hours. Not in the 20-hour short plan; the trial checks the bar's unresolved count by eye.
