# 009: Agent prompt, `demotime skill`, skill in package

- Date: 25 December 2026
- Status: accepted (AP1-AP15 answers), changed on 26 December 2026 (AP1, AP6)
- Research: [2026-12-25-agent-prompt.md](../research/2026-12-25-agent-prompt.md)
- Current prompts: [agent-prompt.md](../agent-prompt.md)

## Decided

1. AP1: README starts with the self-contained copy-paste prompt now. (Replaced on 26 December 2026, see below.)
2. AP2: no `guide` command. Add a print-only skill command in the first release: `demotime skill` prints `skills/demotime/SKILL.md`; `--skill` is an alias. `skills/` goes into the npm tarball (`files`).
3. AP3: the prompt has ONE confirm: agent shows a 3-line plan (route/file/key list) and asks "go?" before writing the first flow; continues after yes; asks again only if a fact is missing.
4. AP4: agent may start the app dev server.
5. AP5: no ask before install; prompt states what changes.
6. AP6: prompt uses `@latest` (`npx @strdr4605/demotime@latest ...`); no hardcoded version. (Changed on 26 December 2026: the commands with `@latest` are in the skill, see below.)
7. AP7: skill name `demotime` (`skills/demotime/SKILL.md`, `name: demotime`).
8. AP8: one skill (split at 200 lines).
9. AP9: no CLI writing agent files (`skill --install` later).
10. AP10: unscoped npm name `demotime` is rejected: probe publish returned 403 "Package name too similar to existing package demo-time; try renaming your package to '@strdr4605/demotime'". Keep `@strdr4605/demotime` (confirms decision 004).
11. AP11: `check` with 0 screens = warn.
12. AP12: `check --strict` does not fail on `needs-confirmation`.
13. AP13: no Stop hook in package; README copy block after one live test.
14. AP14: optional README line for `npx skills add strdr4605/demotime` after `skills/` is public.
15. AP15: reliability test: 5+ real projects (incl. sandbox), 3 runs each, Claude Code + Codex, pnpm + yarn, after the release.

## Changed on 26 December 2026

1. The README prompt has 3 or 4 lines. It points to the raw URL of the skill file: `https://raw.githubusercontent.com/strdr4605/demotime/master/skills/demotime/SKILL.md`.
2. The skill file has all instructions. It is sufficient alone, for each web project and each agent.
3. The prompt does not name a version control system, a version or a repository structure. The skill tells the agent how to find them.
4. AP1 (self-contained prompt) is replaced.
5. AP3 to AP7 stay, but they are now in the skill. AP6: the prompt has no version, and the skill uses `@latest`.
6. The daily prompt is short too. It points to the section "Update notes after a change" of the skill.

### Consequences

- The raw URL works only while the GitHub repository is public. The repository was private until 26 December 2026, and the URL returned 404. It is public since that date, and the URL returns 200.
- The raw file follows `master`. A new skill text is at the URL only after a push. Thus it can be newer than the npm package.
- The fallback is `npx @strdr4605/demotime@latest skill`. It prints the skill of the last release.
- The published version 0.2.0 has the old skill text, without the section "Update notes after a change". The daily prompt and the fallback need the next release to give the new text.
- Alternative: `https://unpkg.com/@strdr4605/demotime@latest/skills/demotime/SKILL.md` returned 200 on 26 December 2026. It also works with a private repository, but it needs a publish, and `@latest` follows the releases. The decision stays: the raw GitHub URL.
