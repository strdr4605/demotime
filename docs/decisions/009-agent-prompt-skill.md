# 009: Agent prompt, `demotime skill`, skill in package

- Date: 25 December 2026
- Status: accepted (AP1-AP15 answers)
- Research: [2026-12-25-agent-prompt.md](../research/2026-12-25-agent-prompt.md)
- Draft texts: [agent-prompt.md](../agent-prompt.md)

## Decided

1. AP1: README starts with the self-contained copy-paste prompt now.
2. AP2: no `guide` command. Add a print-only skill command in the first release: `demotime skill` prints `skills/demotime/SKILL.md`; `--skill` is an alias. `skills/` goes into the npm tarball (`files`).
3. AP3: the prompt has ONE confirm: agent shows a 3-line plan (route/file/key list) and asks "go?" before writing the first flow; continues after yes; asks again only if a fact is missing.
4. AP4: agent may start the app dev server.
5. AP5: no ask before install; prompt states what changes.
6. AP6: prompt uses `@latest` (`npx @strdr4605/demotime@latest ...`); no hardcoded version.
7. AP7: skill name `demotime` (`skills/demotime/SKILL.md`, `name: demotime`).
8. AP8: one skill (split at 200 lines).
9. AP9: no CLI writing agent files (`skill --install` later).
10. AP10: unscoped npm name `demotime` is rejected: probe publish returned 403 "Package name too similar to existing package demo-time; try renaming your package to '@strdr4605/demotime'". Keep `@strdr4605/demotime` (confirms decision 004).
11. AP11: `check` with 0 screens = warn.
12. AP12: `check --strict` does not fail on `needs-confirmation`.
13. AP13: no Stop hook in package; README copy block after one live test.
14. AP14: optional README line for `npx skills add strdr4605/demotime` after `skills/` is public.
15. AP15: reliability test: 5+ real projects (incl. sandbox), 3 runs each, Claude Code + Codex, pnpm + yarn, after the release.
