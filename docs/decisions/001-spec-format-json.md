# 001: Spec format stays JSON

- Date: 25 December 2026
- Status: accepted

## Decision

Spec and config files stay JSON (`.demotime/screens/*.json`, `.demotime/config.json`).

## Reason

1. Agents write the specs; humans review them as cards in the bar and as `check` output, not as raw files.
2. JSON costs 0 hours and 0 dependencies. YAML costs about 2 hours (parser, `src/proxy.js:170-187`, migrate 11 sandbox files) and adds a dependency to the CLI and proxy.
3. YAML has silent parse traps: `selector: #add` becomes null, `[data-x]` becomes a list, `12` becomes a number.

## Revisit

At spec v1 freeze (month 2 to 3), if the human reviewer complains about reading raw files. The named alternative is Markdown with front matter, not YAML. See `docs/research/` YAML report (2026-12-25).
