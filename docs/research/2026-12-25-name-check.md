# Name check: `@strdr4605/demotime` with bin `demotime`

- Date: 2026-12-25
- Method: npm registry API, npm downloads API, GitHub API (`gh`), VS Code Marketplace API, PyPI, crates.io, Homebrew, RubyGems, DNS, 3 web searches. No project file was changed.

## Verdict

- **Technical: safe.** The package name is free, the scope is yours, the bin name has no collision in any registry.
- **Brand: not safe for public promotion.** "Demo Time" by Elio Struyf has the same name, the same audience, and now plans a browser extension. The council's "rename before promotion" finding stays valid.
- **Unscoped `demotime` is not an option.** npm will most probably refuse it because `demo-time` exists.

## 1. npm registry

| Name | Result | Owner / note |
| --- | --- | --- |
| `@strdr4605/demotime` | 404, free | - |
| scope `@strdr4605` | Valid, yours | `@strdr4605/mockingcase` 1.10.7 and `@strdr4605/jump2header` 1.3.2, maintainer `strdr4605` |
| `demotime` (unscoped) | 404, but see below | - |
| `demo-time` | Exists, 1.0.1, 2014-09-28 | `robertkowalski`. No description, no bin, 10 downloads/week |
| `demotime-cli`, `demo-time-cli`, `demotimejs` | 404, free | - |
| `@demotime/mcp` 0.0.92 | Exists | `eliostruyf`. Bin `demotime-mcp`. 132 downloads/week |
| `@demotime/video` 0.0.91 | Exists | `eliostruyf`. Bin `demotime-video`. 18 downloads/week |
| `slidev-addon-demotime` 0.0.2 | Exists | `eliostruyf`. 15 downloads/week |
| `@demotime/cli`, `@demotime/demotime` | 404 | The `@demotime` scope belongs to `eliostruyf` |

Your other packages (maintainer search): `why`, `why-run`, `symlink-config`, and the 2 scoped packages above.

**The unscoped name is blocked in practice.** npm removes punctuation from a new unscoped name and compares it with existing names. `demotime` and `demo-time` are then identical. The publish fails with `403 Package name too similar to existing package`. npm tells you to use your own scope. Source: npm blog "new package moniker rules", npm package name guidelines. Not verified: no publish was tried.

A side effect that helps you: no other person can publish unscoped `demotime` either.

## 2. CLI bin name `demotime`

| Place | Result |
| --- | --- |
| npm bins | No package ships a bin named `demotime`. Struyf's bins are `demotime-mcp` and `demotime-video` |
| PyPI `demotime`, `demo-time` | 404 |
| crates.io `demotime`, `demo-time` | 404 |
| Homebrew formula and cask `demotime`, cask `demo-time` | 404 |
| RubyGems `demotime` | 404 |
| Local `PATH` | `demotime` not found |
| GitHub repos named `demotime` | 252 hits, none is a known CLI. Top: `pie6k/demotime` 39 stars, last push 2022-12-23, a web demo. `domestique/demotime` 6 stars, 2017 |
| GitHub org `demotime` | Exists, 0 public repos, created 2020-09-21. Owner not known |
| `strdr4605/demotime` | Yours, private, created 2026-12-14 |

No command-line collision. A global `demotime` command will not shadow another tool.

**The collision is the brand, not the binary:**

- `estruyf/vscode-demo-time`: 252 stars, last push 2026-12-08, Apache-2.0, site `demotime.show`.
- VS Code Marketplace: `eliostruyf.vscode-demo-time` 31,577 installs; `eliostruyf.vscode-demotime-theme` 21,200 installs.
- The author writes the name as "Demo Time" and as `demotime` (npm scope, domain, theme id).
- The repo contains `BROWSER_EXTENSION_PLAN.md`: a Chrome extension that injects a "pill" on the web page during a demo. That is close to the DemoTime bar on a running app. The overlap grows.
- The author published a post about a business model for Demo Time ("From passion project to a sustainable future").
- Their users already type `npx @demotime/mcp`. `npx @strdr4605/demotime` looks like a member of the same family.

Judgment: `npx @strdr4605/demotime` and a global `demotime` work correctly. A developer who knows Demo Time for VS Code will think that this package belongs to it. A web search for "demotime" shows Struyf's project first.

## 3. Scoped packages with `npx`

- `npx @strdr4605/demotime` works with a bin named `demotime`. Rule of `npm exec`: if the package has 1 bin, npm runs it. If it has more, npm runs the bin whose name is the unscoped part of the package name. `demotime` satisfies the 2 cases.
- Verified on this machine: `npx --yes @strdr4605/jump2header --help` ran the bin `jump2header` (npm 11.21.3).
- `npx demotime` works **only after a local or global install**. Then it runs `node_modules/.bin/demotime`. Without an install, npm asks the registry for unscoped `demotime` and gets 404. The failure is safe today.
- Changes to the CLI design doc commands (`docs/research/2026-12-25-cli-design.md`, lines 238, 544-546, 562-563):
  - `npm i -D -E demotime` becomes `npm i -D -E @strdr4605/demotime`.
  - `npx demotime@0.1 init` becomes `npx @strdr4605/demotime@0.1 init`.
  - `npx demotime`, `npx demotime check`, `npx demotime test` do not change after the install.
  - `node_modules/demotime/` becomes `node_modules/@strdr4605/demotime/`.
- Publish: a scoped package is private by default. Use `npm publish --access public` or `"publishConfig": { "access": "public" }`.
- Discoverability: npm documents no rank penalty for a scope. The search matches the name, description, and keywords. Not measured. The practical cost is different: a search for `demotime` on npm returns 5 packages and 3 are Struyf's. Your package will be in that list, between them.
- Cost of the scope: a longer first command, and the name shows a personal account, not a project.

## 4. Trademark and namespace

- Web search found no USPTO record for `DEMOTIME` or `DEMO TIME`. Near marks only: `DEMONTIME` (serial 97298022, new application), `DEMOTYME` (1981). A direct search in the USPTO database was not done. An unregistered mark can still have rights from use.
- A commercial SaaS "DemoTime" for sales demos exists (HubSpot marketplace app, listed as founded 2022).
- Domains: `demotime.show` is Struyf's site. `demotime.com` resolves and returns 404. `demotime.app` returns 200, content not examined. `demotime.dev` and `demotime.io` do not resolve.
- Namespaces held by others: npm scope `@demotime`, npm `demo-time`, GitHub org `demotime`, Marketplace ids `vscode-demo-time` and `vscode-demotime-theme`.
- Legal risk for a private trial: low. Risk after public promotion: a rename request from an active project with a commercial plan, and lost search traffic.

## 5. Recommendation

**Now, for the trial and for 0.x:**

| Item | Value |
| --- | --- |
| Package name | `@strdr4605/demotime` |
| Bin name | `demotime` |
| Display name | "DemoTime", marked as the working name |

Reasons:

1. The package name is free and the scope is yours. No squatting risk.
2. The bin has no collision. The `.demotime/` folder, `DEMOTIME_SPECS`, and all `npx demotime <command>` docs stay as they are.
3. The scope shows that the package is not from the Demo Time project.
4. Unscoped `demotime` is blocked. The scope is the only way to keep the word.
5. A later rename of a scoped package is cheap: publish the new name, then `npm deprecate` the old one.

**Before public promotion (plan month 3, "Rename, LICENSE"):** select a different public name for the package, the bin, and the display name. The proposal does not remove the council finding; it only makes the name technically usable. The browser-extension plan of Demo Time makes the overlap larger than the council saw.

**If you keep the name in public anyway:** add one line to the README, "Not related to Demo Time for VS Code". Do not use the `@demotime` scope style, their logo, or the spelling "Demo Time" with a space.

## Not verified

- A real `npm publish` of unscoped `demotime` (the 403 is from the documented rule).
- A direct USPTO or EUIPO database search.
- The owner of the GitHub org `demotime` and the content of `demotime.app`.
- The npm search rank of a scoped package.

## Sources

- https://registry.npmjs.org/ (package documents and `/-/v1/search`), https://api.npmjs.org/downloads/
- https://blog.npmjs.org/post/168978377570/new-package-moniker-rules
- https://docs.npmjs.com/package-name-guidelines
- https://github.com/estruyf/vscode-demo-time
- https://www.eliostruyf.com/demo-time-sustainable-future/
- https://ecosystem.hubspot.com/marketplace/listing/demotime-273331
- https://trademarks.justia.com/972/98/demontime-97298022.html
- https://trademark.justia.com/owners/demotyme-corporation-265123
