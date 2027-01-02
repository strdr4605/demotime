# 011: Skill copy in the project, and a hook for stale notes

- Date: 2 January 2027
- Status: proposed, needs the owner's answer
- Related: [007](007-check-ci.md) (flags of `check`, `lock.json`), [009](009-agent-prompt-skill.md) (AP9, AP13)
- Hook facts: [Claude Code hooks reference](https://code.claude.com/docs/en/hooks), read on 2 January 2027

## The question

A user asked for two things in the setup, each with the user's permission:

1. Copy the skill into `.claude/skills/`, so that later sessions find it.
2. Add a Claude Code hook. It compares the changed files with the `evidence` of each note, and tells the agent which notes to read again.

## Done now: the skill offer

1. After a first setup, the agent offers to save the skill in the project. It writes the file only after the user says yes.
2. In Claude Code, the file is `.claude/skills/demotime/SKILL.md`. Claude Code reads the descriptions of project skills and loads a skill when its description fits the task.
3. Other agents use their own folder, or one line in AGENTS.md that points to `demotime skill`.
4. The CLI writes no agent files. AP9 of 009 stays.
5. The file is a copy. After an update of the package it is old, until an agent writes it again. `check` does not find an old copy.

## Not done: a hook that finds stale notes

`demotime check` finds a cited file that does not exist, and cited lines after the end of the file. It does not find a cited line that now has other code. Thus no hook can find a stale text with the `check` of today.

Facts about the hooks of Claude Code:

- `PostToolUse` runs after a tool call. For `Edit` and `Write`, the input has the absolute path of the file in `tool_input.file_path`. With exit code 2, the agent gets the stderr text. The edit is already done.
- A `PostToolUse` hook with the matcher `Edit|Write` does not run when a `Bash` command changes a file.
- `Stop` runs when the agent has finished its answer. With exit code 2, the agent gets the stderr text and continues. The input has no list of changed files. The hook must get the list from version control, or from a list that a `PostToolUse` hook wrote.
- `FileChanged` runs for each writer, but it needs the names of the files to watch. With exit code 2, only the user sees the stderr text. Thus it does not fit here.

### Option A: only the README block of today

- The `Stop` hook in the README runs `demotime check`. The user copies it.
- Cost: none. It exists. It was tested with simulated events only.
- Risk: the user can think that it finds stale notes. It finds only errors of the structure.

### Option B: a read-only flag of `check`

- Example: `demotime check --changed <file>...`. It lists each note whose `evidence` cites a changed file, as a warning with the rule `evidence/changed`.
- Cost: small. The hook gives the file list, so the CLI needs no version control. The form `--since <rev>` is not recommended: the CLI must then know git and jj.
- Risk: false alarms. A change in a different part of a cited file also gives a warning. A note without `evidence` is never in the list.
- Conflict: point 4 of 007 permits only the flags `--json` and `--strict`. The owner must change that decision first.

### Option C: content hashes in `lock.json`

- Points 3 and 7 of 007 plan it: a hash of the note text, the selector and the cited lines. It is not built. `src/cli/check.js` does not read or write a `lock.json`.
- Result: `check` finds each note whose cited lines changed, also in CI and for each agent. It needs no version control and no hook input.
- Cost: bigger. It needs a file format, a command or a flag that writes the hashes, and rules for moved lines.
- Risk: one more file in each project, with merge conflicts. An agent can write new hashes and not read the notes again.

### Option D: a hook script in the package

- The package has the script, and the project has only the hook setting.
- Cost: small after option B. An update of the package also updates the script.
- Risk: DemoTime must follow each change of the Claude Code hooks. Other agents get nothing.
- Conflict: AP13 of 009 says that the package has no Stop hook.

## Recommendation

1. Next: option B, with a copy block in the README. A `PostToolUse` hook for `Edit|Write` writes down the changed files. A `Stop` hook gives the list to `check` one time. This gives one message for each task, not one for each edit.
2. Test the block in a live Claude Code session before it goes into the README.
3. Later: option C. It then replaces the list of changed files.
4. Do not do option D.

This release has no code for the hook.

## Questions for the owner

1. Can `check` get the flag `--changed`? This changes point 4 of 007.
2. Is the skill offer correct as a question after each first setup, or must it be only a line in the README?
