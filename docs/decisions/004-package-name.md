# 004: Package name `@strdr4605/demotime`, bin `demotime`

- Date: 25 December 2026
- Status: accepted
- Research: [2026-12-25-name-check.md](../research/2026-12-25-name-check.md)

## Decision

- npm package: `@strdr4605/demotime` (scoped, free, scope owned by user).
- CLI bin: `demotime` (no collision on npm, PyPI, crates.io, Homebrew).
- Display name: DemoTime, working name.
- Publish: `--access public`, public package. No `private` flag (changed 25 December 2026 by the user: make it public now).
- Version `0.1.0` for the first publish; package fields in `../demotime-cli` workspace.

## Reason

Unscoped `demotime` is blocked by npm similarity rule (`demo-time` exists since 2014). `npx @strdr4605/demotime` works with bin `demotime`.

## Caveat

Brand overlap with `estruyf/vscode-demo-time` (252 stars, 31.5k Marketplace installs, scope `@demotime`). Name is technically safe, not unique. Before public promotion: rename, or README line "Not related to Demo Time for VS Code".
