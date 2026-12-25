# DemoTime: goal

- Sentence: DemoTime shows short notes on top of your running web app, so anyone can see what each button does and who can use it, without reading the code or asking the developer.
- Date: 25 December 2026
- Status: working product, not yet validated in a real project (see [research/2026-12-25-state-rating.md](research/2026-12-25-state-rating.md))
- Frame: framework first (see [decisions/005-framework-first.md](decisions/005-framework-first.md))

## Problem

A team builds features faster than other people can learn them. The knowledge sits in code, tests, specs and agent chats. A presenter or a stakeholder who wants to check a feature in a running app must read code, or ask the person who built it.

Question the product answers: **can a repo-owned notes layer let a presenter and a stakeholder understand any feature in the running app, with proof, without waiting for the author?**

## Target user

1. Feature engineer who built the feature (alpha user; the first reader and test user).
2. Presenter who did not implement the feature (primary in a live demo).
3. Product manager and stakeholder who check a new feature or flow.
4. Reviewer who checks that each claim is true at a commit.

Out of scope: end users of the app, designer collaboration, production use. DemoTime runs on a local app only.

## Product idea

DemoTime shows short notes on top of your running web app, so anyone can see what each button does and who can use it, without reading the code or asking the developer.

- Agents write and maintain the notes in the repo, next to the code, like E2E specs.
- The app is the canvas; the repo is the source of truth.
- Local-first, Git-native, framework-independent, no runtime dependencies.
- Every claim has evidence (`file:line`) and a status (`verified` or `needs-confirmation`).
- "Unknown" is a correct answer. A confident wrong answer is the failure mode.

Mental model: Figma annotations + DevTools + E2E specs + Presenter View.

## Current implementation

Local reverse proxy (Node >= 22.1, no runtime deps) injects a shadow-DOM bar into an app. Specs live in the app's `.demotime/screens/*.json`. Three modes: Inspect, Onboarding, States. Details in [README.md](../README.md).

## What counts as success

1. A project adds DemoTime in under 30 minutes: `init`, `check`, `serve`.
2. `check` fails on a broken spec before the browser opens, with `file:line:column`.
3. Any viewer (presenter, engineer, PM, stakeholder) can read what an element does and who may use it.
4. A code change that makes a note wrong is caught by `check` (evidence drift, month 2).
5. (After first adopting project) No confident wrong answer from a reviewed note in a live demo.

The 28 November 2026 council gates (see [research/demotime-council.md](research/demotime-council.md)) stay valid for a future live demo, but no demo date is set now. These gates apply after the first adopting project.

## Decisions resolved

| Decision | Answer |
|---|---|
| Audience | Visible to all viewers: presenters, engineers, PMs, stakeholders. No private presenter notes. |
| Alpha user | The engineer who built the feature. |
| Notes location | `.demotime/` in the project repo. |

No work app, no reviewer, no question writer and no demo dates for now. Repeat the trial when a real project adopts DemoTime.
