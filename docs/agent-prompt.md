# DemoTime: prompts for coding agents

This page has the two current prompts and the optional texts for a project that uses DemoTime.

- The instructions for the agent are in one place: [skills/demotime/SKILL.md](../skills/demotime/SKILL.md). `demotime skill` prints the file of the installed version.
- The decisions are in [009](decisions/009-agent-prompt-skill.md).
- The reasons and the tests of the first draft are in the [research report](research/2026-12-25-agent-prompt.md).

The first prompt had 1 live run, with Claude Code in a Yarn 4 project. The setup and the notes were correct, but the tour told the person to click blocked parts. The skill now has a rule against this. The new text had no live run yet. The second prompt was not tested in a live agent session.

## 1. First setup

This is the first prompt of the [README](../README.md). If you change it, change the two files.

```text
Help people see what each part of my web app does, with short notes on the running app.
Download https://raw.githubusercontent.com/strdr4605/demotime/master/skills/demotime/SKILL.md,
read it in full and follow it to set up this repository with DemoTime.
Show me a short plan before you write the first notes.
```

The URL works only while the GitHub repository is public. The fallback is `npx @strdr4605/demotime@latest skill`.

## 2. Notes for a change

For a project that has `.demotime/` already. This prompt is in "Daily use with an agent" of the README.

```text
Update the DemoTime notes of this repository for my latest change.
Run `npx --no-install demotime skill`, read all of its output
and follow its section "Update notes after a change".
```

The installed version must have this section. Version 0.2.0 does not have it.

## 3. AGENTS.md block

This block is optional. DemoTime does not write it.

```markdown
<!-- demotime:start -->
## DemoTime notes

- UI notes are in `.demotime/screens/*.json`. The format is `.demotime/screen.schema.json`. Do not edit the schema.
- When you change UI that a note describes, update the note in the same change.
- Describe only elements that are in the current code. Set `"verified"` only with `evidence` lines (`path:line`) that you read. Else set `"needs-confirmation"`.
- Run `npx --no-install demotime check` before you finish. Correct the errors in your files. Exit code 0 is the only pass.
- Do not run `npx demotime` without `--no-install`. Do not use `demotime init --force` or `--demo`. Use `demotime serve` only with a local URL.
- Before you write notes, read the skill `demotime`. If it is not installed, run `npx --no-install demotime skill`.
<!-- demotime:end -->
```

1. If the project has no CLAUDE.md, put the block in AGENTS.md.
2. If the project has a CLAUDE.md, put the block in AGENTS.md. Make sure that CLAUDE.md has the line `@AGENTS.md`.
3. The two marker lines let a tool or an agent change only this block later.

## 4. Exit codes of the Stop hook

The hook for Claude Code is in the README, "Optional: a Stop hook for Claude Code". It was tested with simulated events only.

| `check` | Hook exit code | Result |
|---|---|---|
| 0 | 0 | The agent stops. |
| 1 (errors in notes) | 2 | The agent gets the problem lines and the summary line. It continues. |
| 2 or 3, or the package is not installed | 1 | The user sees the message. The agent is not held. |
| any, with `stop_hook_active` | 0 | No second block. This prevents a loop. |
