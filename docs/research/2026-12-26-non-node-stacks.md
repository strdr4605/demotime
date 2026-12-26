# DemoTime for apps without package.json

Date: 2026-12-26. Status: research and proposal. No product file was changed. Nothing is committed.

Base of the tests in section 2: the published version 0.2.1.
Base of the patch in section 8: the local commit 570bfd9c of a second session, which is not yet on `master`. That session prepares release 0.2.2. 0.2.2 does not contain this proposal.

Marks: **Tested** = run on this computer. **Not tested** = opinion or conclusion.

---

## 0. Answer

1. **The tool works with these apps today.** Only the texts are wrong. The proxy showed the bar on Flask, Django, FastAPI, WordPress, Go, Ruby and static HTML.
2. **Recommended: run a pinned version with npx, and install nothing.**
   `npx -y --prefer-offline @strdr4605/demotime@0.2.1 check`
   The app gets no package.json, no lockfile and no `node_modules`.
3. **Keep the version in `.demotime/README.md`.** `demotime init` writes this file when the folder has no package.json. The config format does not change.
4. **The change is small.** 4 files, 101 lines added, 10 lines removed. It is in section 8 as a patch. On a scratch copy, `test/cli.test.js` passes: 51 of 51 tests.
5. **Node.js 22.1 stays necessary.** A Python or PHP team must install Node.js. Only a standalone binary removes this need, and it is not worth its cost now.

You must decide 5 points. They are in section 5.

---

## 1. Method

- macOS, Node.js 26.15.1, npm 11.21.3, `@strdr4605/demotime` 0.2.1 from npm.
- Scratch apps in `/tmp/sc-nonnode`, each without package.json.
- The proxy was tested with `curl`, not with a browser.
- "Offline" means the correct registry URL behind a proxy address that does not answer.
- The proposed change was applied to a scratch copy of the repository, and the CLI tests were run there.

## 2. What breaks today

All rows are **Tested** in a folder without package.json.

| Step | Result | Exit code |
|---|---|---|
| `npx -y @strdr4605/demotime@latest init --target <url>` | Works. Makes `.demotime/` and no package.json. | 0 |
| The "Next" lines of `init` | Wrong. They tell the person to run `npm i -D -E ...`, `npx demotime` and `npx demotime check`. | - |
| `npx --no-install demotime check` | `npm error code E404 ... GET https://registry.npmjs.org/demotime - Not found` | 1 |
| `npx --no-install @strdr4605/demotime`, not in the cache | `npx canceled due to missing packages and no YES option` | 1 |
| `npm i -D -E @strdr4605/demotime@latest` | Makes package.json, package-lock.json and `node_modules` (376 KB). Makes no `.gitignore`. | 0 |
| The same command, with a package.json in a parent folder | Installs in the **parent** folder. | 0 |
| CI block of the README (`npm ci`) | `EUSAGE`: there is no lockfile. | 1 |
| Stop hook of the README | Gets the E404 text. It never sends the note errors to the agent. | 1 |
| `serve` and `check` with `npx -y @strdr4605/demotime@0.2.1` | Work. | 0 |

More facts:

- `init` does not detect the target. The default is always `http://localhost:3000`. The skill tells the agent to find the URL.
- The skill has a rule for apps without package.json: `npx -y @strdr4605/demotime@latest`. It works, but the version can change between two runs.
- In 0.2.2, the "Next" lines follow the lockfile. Without a lockfile they still show `npm i -D -E`. Thus the problem stays.

### 2.1 The proxy with real stacks

**Tested** with `curl`: HTTP 200 and the script of the bar in the HTML.

| Stack | Result |
|---|---|
| Flask 3.1.3, FastAPI 0.128.8, Python `http.server` | Works |
| Django 4.2.30 | Works. A form POST with a CSRF token works through the proxy. |
| WordPress 7.2 on PHP 8.3 (WordPress Playground) | Works. The login page also works. |
| Go `net/http`, Ruby httpd | Works |

Two limits:

1. **Absolute links leave DemoTime.** The proxy corrects the `Location` header of a redirect, but not URLs in the HTML. Examples: `url_for(_external=True)` in Flask, `build_absolute_uri` in Django. The WordPress home page had 46 absolute URLs to the app and 0 to the proxy. Some of them are module scripts. A browser probably blocks these scripts, because they come from a different origin (**Not tested**).
2. **Port 5000 on macOS.** This is the default port of Flask. `http://localhost:5000` answered 403 from AirPlay. `http://127.0.0.1:5000` worked.

### 2.2 Speed and network

Time of `check`, **Tested**:

| Command | Time | Without network |
|---|---|---|
| First run of a version | 1.8 to 2.0 s | Fails, exit code 1 |
| `@latest`, in the cache | 1.4 to 1.9 s | Not tested without `--prefer-offline` |
| `@0.2.1`, in the cache | 0.9 to 1.1 s | Works after 70 s of npm retries |
| **`--prefer-offline @0.2.1`, in the cache** | **0.27 s** | **Works, 0.41 s** |
| Global command `demotime` | 0.07 s | Makes no npm request |

`--prefer-offline` is the important flag. It makes a git hook quick, and it prevents the wait of 70 s.

### 2.3 Old Node.js

- Node.js 16.20.0 and 20.10.0 with their own npm: DemoTime stops with exit code 3 and the correct message.
- Node.js 16 with npm 11 first in the PATH: npm itself stops with `(0 , U.tracingChannel) is not a function`. The person does not see the message of DemoTime. The skill prevents this for agents, because it runs `node --version` first.

## 3. Options

| | a. npx, no files | b. Global install | c. Copy in the repository | d. pip or composer package | e. npx + version in `.demotime/` |
|---|---|---|---|---|---|
| Install in the app | None | None | 372 KB of files | 1 dev dependency | None |
| Time of `check` | 1.4 to 1.9 s | 0.07 s | 0.07 s | Not tested | 0.27 s |
| Offline | After the first run, with `--prefer-offline` | Yes | Yes | Not tested | After the first run |
| CI | 1 line | 1 more install step | 1 line | 1 more install step | 1 line |
| Git hook | Slow | Quick | Quick | Not tested | Quick |
| Same version for all | **No** | **No** | Yes | Yes | Yes |
| Security | A new release runs immediately | The person selects the version | Code is in the review | 2 more registries to protect | Exact version, no hash |
| Needs Node.js | Yes | Yes | Yes | Yes, or a package that contains Node.js | Yes |
| Work for DemoTime | Text only | Text only | A command to copy and update | 2 packages and a release process | Text and about 25 lines in `init` |

No option was tested on Windows. For option c, a shell script as the launcher does not run in `cmd.exe`. `npx` lines are the same on all systems.

Decision for each option:

- **a. No.** The version changes without a commit. After a release, the schema copy can be old, `check` warns `schema/stale`, and `check --strict` fails in CI.
- **b. Permitted, but not the default.** It works with all present texts: npx also finds a global `demotime` (**Tested**). It has no version for each project.
- **c. No.** It works (**Tested**: `node <folder>/src/cli.js check`), but each update adds a large diff to the repository.
- **d. Not now.** The names are free on PyPI and Packagist. But a wrapper still needs Node.js, or must contain it.
- **e. Recommended.** It has the speed of the cache, one version for all, and no new file format.

Standalone binary: a first test with `bun build --compile` made a file of 60 MB. It stopped with exit code 3, because it did not find its package.json. It needs changes to the code and one build for each system. Do this only if users without Node.js ask for it.

## 4. Proposal

| Part | Change |
|---|---|
| `init`, no package.json in the current folder | Prints the 2 pinned npx commands. Prints no install command. Writes `.demotime/README.md` with the same commands. |
| `init`, with package.json | No change. |
| Skill | 5 changes in 4 places: the meaning of `demotime`, "do not make a package.json", where to find the URL, port 5000, the new file. The file stays at 199 lines. The limit is fewer than 200. |
| README | New section "Without package.json". Variants for the daily prompt, CI, a git hook and the Stop hook. |
| Tests | 1 new test. 2 tests get a package.json, because they test the install command. |

Output of the changed `init` (**Tested**):

```text
wrote .demotime/config.json
wrote .demotime/screen.schema.json
wrote .demotime/screens/home.json
wrote .demotime/README.md

Next:
  npx -y --prefer-offline @strdr4605/demotime@0.2.1 serve
  npx -y --prefer-offline @strdr4605/demotime@0.2.1 check
```

Reasons:

- **No new key in `config.json`.** 0.2.1 rejects an unknown key with exit code 2. A new key thus breaks each older version. `check` ignores the file `.demotime/README.md` (**Tested**).
- **No `--no-install`.** This flag cannot get a pinned version at the first run.
- **The agent takes only the version number from the file.** It does not run other text from it. This agrees with rule 10 of the skill.
- **Only the package.json of the current folder counts.** `init` already uses this rule for the scripts. A Python app in a repository with a package.json at the root gets the npx commands.

### 4.1 Rules of the repository that the change keeps

- Each `demotime` command in the skill exists in the help. The install commands are equal in the skill, the README and `init`.
- The first prompt of the README has no version and no `@latest`.
- The screen schema and `config.json` do not change.
- AP6 (decision 009) says that the skill uses `@latest`. The proposal keeps `@latest` only to find the newest version. Add this to decision 009.

### 4.2 Order

1. Decide: put the change in 0.2.2, or release 0.2.2 first and put the change in 0.2.3.
2. Apply the patch and run all tests. Only `test/cli.test.js` was run with the patch.
3. Merge and release at the same time. The README describes the new `init`, which older versions do not have.

Proposed commits: (1) `init` and its test, (2) skill and README, (3) decision 009 and this report.

## 5. Decisions for you

| # | Question | Recommended | Other options |
|---|---|---|---|
| D1 | How do these apps run DemoTime? | Pinned npx | Global install, or `@latest` |
| D2 | Where is the version? | `.demotime/README.md`, written by `init` | Only in the CI file or Makefile, with no new file. Or a new config key, which breaks older versions. |
| D3 | Does the README show the global install? | No. One method is easier to support. | One sentence as an alternative |
| D4 | Must the proxy correct absolute URLs in HTML? | Yes, as a separate task after this change. WordPress needs it most. | Only document the limit, as the patch does |
| D5 | Which release? | 0.2.3, if 0.2.2 is ready now | 0.2.2, if it can wait for 1 more review |

## 6. Risks

- **No hash.** A lockfile has an integrity hash. An npx command has only the version. npm does not permit a second publish of the same version, so the risk is small, but it is not zero.
- **The version is in more than one place** (`.demotime/README.md`, CI, hooks). A person can forget one. `schema/stale` shows a difference only if the schema changed.
- **Dependabot and Renovate** probably do not update this version without extra settings (**Not tested**).
- **An agent can ignore the file** and use `@latest`. The result is a possible `schema/stale` warning, not a broken app.
- **`init --force` writes over `.demotime/README.md`.** The help and the README say this.
- **The second session can change the same lines again.** On 570bfd9c the patch applies without an error, and 51 of 51 tests in `test/cli.test.js` pass.

## 7. Not tested, and open questions

Not tested: Windows, a real CI run, a live agent session with the new texts, the bar in a browser on these stacks, Laravel, and the built-in server of PHP (PHP and Docker were not available).

Open questions:

1. Does the bar work in a browser on WordPress, with its absolute module scripts?
2. Is one live agent run on a Flask or Laravel app necessary before the release? I recommend one run.
3. `bunx` needed 376 s for its first run, one time. The cause is not known. The texts do not recommend `bunx` for these apps.

## 8. Exact changes

This patch is also in `/tmp/sc-demotime-nonnode.patch`. To apply it, run `patch -p1 < /tmp/sc-demotime-nonnode.patch` in the repository.

````diff
--- a/README.md
+++ b/README.md
@@ -13,7 +13,7 @@
 Show me a short plan before you write the first notes.
 ```
 
-The [skill file](skills/demotime/SKILL.md) tells the agent to install one dev dependency and to make the `.demotime/` folder.
+The [skill file](skills/demotime/SKILL.md) tells the agent to install one dev dependency and to make the `.demotime/` folder. In an app without `package.json`, the agent installs nothing.
 Before the first notes, the agent shows a plan of 3 lines and asks "go?" one time. It does not commit.
 If the agent cannot open the URL, tell it to run `npx @strdr4605/demotime@latest skill`. This command prints the rules of the last release and writes no files.
 The prompt had 1 live run, with Claude Code in a Yarn 4 project. The setup and the notes were correct, but the tour told the person to click blocked parts. The skill now has a rule against this. The new text had no live run yet.
@@ -120,6 +120,27 @@
 3. `check` checks the screen files.
 4. `demotime` without a command starts the proxy. Start your app first, then open http://localhost:4400 and use the app as usual.
 
+### Without package.json: Python, PHP, Go, Ruby, static HTML
+
+You need Node.js 22.1 or newer on your computer. The app needs no `package.json` and no `node_modules`.
+Do not run `npm i` here: it makes a `package.json` in your app, or changes the one of a parent folder.
+
+```sh
+npx -y @strdr4605/demotime@latest init --target http://localhost:8000
+```
+
+`init` writes the next commands, with the exact version, to `.demotime/README.md`. Commit this file. The commands are:
+
+```sh
+npx -y --prefer-offline @strdr4605/demotime@<version> serve
+npx -y --prefer-offline @strdr4605/demotime@<version> check
+```
+
+- The first run of a version needs the network. Then `--prefer-offline` uses the npm cache.
+- In the other parts of this file, use this command in place of `npx demotime` and `npx --no-install demotime`.
+- On macOS, AirPlay can answer on `localhost:5000`. For a Flask app on port 5000, use `--target http://127.0.0.1:5000`.
+- If the app writes absolute links to its own URL (WordPress, `url_for(_external=True)`), a click on them leaves DemoTime. Then open the page again on port 4400.
+
 ### Install from a checkout
 
 1. In the DemoTime checkout, run `npm pack`. This makes the file `strdr4605-demotime-0.2.0.tgz`.
@@ -136,6 +157,15 @@
 and follow its section "Update notes after a change".
 ```
 
+In an app without `package.json`, use this prompt:
+
+```text
+Update the DemoTime notes of this repository for my latest change.
+Take the DemoTime version from `.demotime/README.md`.
+Run `npx -y --prefer-offline @strdr4605/demotime@<version> skill`, read all of its output
+and follow its section "Update notes after a change".
+```
+
 This prompt needs a DemoTime version newer than 0.2.0: the skill of 0.2.0 does not have this section.
 
 ### Optional: install the skill
@@ -171,6 +201,19 @@
 Add `--strict` if a warning must also stop the build. Notes with `needs-confirmation` do not stop it.
 With a different package manager, change the 2 last lines to its install command and the script `demotime:check`, for example `yarn install --immutable` and `yarn demotime:check`.
 
+In an app without `package.json`, there is no `npm ci`. Keep `actions/setup-node` and replace the 2 last lines with this line:
+
+```yaml
+      - run: npx -y @strdr4605/demotime@<version> check
+```
+
+For a git hook, write this to `.git/hooks/pre-commit` and make the file executable:
+
+```sh
+#!/bin/sh
+exec npx -y --prefer-offline @strdr4605/demotime@<version> check
+```
+
 ### Optional: a Stop hook for Claude Code
 
 When the agent stops, this hook runs `check`. If `check` finds errors, the agent gets the problem lines and continues one time. CI is the real gate.
@@ -211,6 +254,8 @@
 process.exit(hasNoteErrors ? 2 : 1);
 ```
 
+In an app without `package.json`, change the arguments of `npx` to `['-y', '--prefer-offline', '@strdr4605/demotime@<version>', 'check']`.
+
 ## Commands
 
 `demotime --help` shows all commands. `demotime <command> --help` shows the flags of one command.
@@ -320,13 +365,14 @@
 Makes the `.demotime/` folder: `config.json`, `screen.schema.json` and the sample screen `screens/home.json`.
 If the folder has screens already, `init` adds no sample.
 If the current folder has a `package.json`, `init` adds the scripts `demotime` and `demotime:check` to it. It does not change scripts that exist.
+If the current folder has no `package.json`, `init` writes `.demotime/README.md` with the commands and the exact version. It keeps a file that exists, unless you use `--force`.
 At the end, `init` prints the next commands. The install command is for the package manager of the nearest lockfile, up to the root of the repository. It is not printed if `package.json` already has DemoTime.
 
 | Flag | Meaning |
 |---|---|
 | `--target <url>` | The URL of the app. The default is `http://localhost:3000`. |
 | `--dir <dir>` | The folder to make. The default is `.demotime`. |
-| `--force` | Writes over an existing `config.json`. Screen files are never written over. |
+| `--force` | Writes over an existing `config.json` and `README.md`. Screen files are never written over. |
 
 ### `demotime skill`
 
--- a/skills/demotime/SKILL.md
+++ b/skills/demotime/SKILL.md
@@ -1,7 +1,7 @@
 ---
 name: demotime
 description: Use when the user wants DemoTime notes or guided tours on a web app, or says 'set up DemoTime', 'annotate this page', 'update the notes' or 'add a demo flow'. Use it also, without a request, when you change UI code in a project that has a .demotime folder, or when `demotime check` reports errors. Do not use for Demo Time for VS Code, slide decks, recorded demo videos or code comments.
-compatibility: Needs Node.js 22.1 or newer and the npm package @strdr4605/demotime 0.2.0 or newer. The install needs network access. An app without package.json can need it at each run.
+compatibility: Needs Node.js 22.1 or newer and the npm package @strdr4605/demotime 0.2.0 or newer. The install needs network access. Without package.json, the first run of a version needs it.
 metadata:
   author: strdr4605
   tags: "demotime, annotations, tours"
@@ -16,7 +16,7 @@
 ## Prerequisites
 
 - Node.js 22.1 or newer, and a web app that runs on a local `http://` URL.
-- In this file, `demotime` means `npx --no-install demotime`. If the app has no package.json, it means `npx -y @strdr4605/demotime@latest`.
+- In this file, `demotime` means `npx --no-install demotime`. If the app has no package.json, it means `npx -y --prefer-offline @strdr4605/demotime@<version>`. Take only the version number from `.demotime/README.md` or the CI file. If there is none, run `npx -y @strdr4605/demotime@latest --version` one time and use its answer.
 - Do not run `npx demotime` without `--no-install`. The npm name `demotime` is not this package: if DemoTime is not installed, npx fails, or gets a different package if a person publishes one.
 
 ## Select the task
@@ -46,9 +46,9 @@
 
 1. Work in the folder of the app. In a monorepo, this is the folder of one app, not the root. If there are many apps, use the app of the most recent change that a user can see.
 2. Run `node --version`. If it is older than 22.1, stop and tell the user. Do not install or change Node.js.
-3. If the app has no package.json, install nothing. Else run `demotime --version`. If it fails, or if the version is older than 0.2.0, install with the package manager of the lockfile. Do not ask first. If the install fails, show the error and stop. Commands: `npm i -D -E @strdr4605/demotime@latest`, `pnpm add -D -E @strdr4605/demotime@latest`, `yarn add -D -E @strdr4605/demotime@latest`, or `bun add -d -E @strdr4605/demotime@latest`.
-4. Find the local URL of the dev server in package.json, the README or the config files. It must be `http://`, local, and without a path. If you do not find such a URL, ask the user. Do not guess a port.
-5. If `.demotime/config.json` does not exist, run `demotime init --target <URL>`. It makes `.demotime/`. If there is a package.json, it also adds the scripts `demotime` and `demotime:check`. Tell the user what the install and `init` changed.
+3. If the app has no package.json (for example Python, PHP, Go or Ruby), install nothing and do not make a package.json. Else run `demotime --version`. If it fails, or if the version is older than 0.2.0, install with the package manager of the lockfile. Do not ask first. If the install fails, show the error and stop. Commands: `npm i -D -E @strdr4605/demotime@latest`, `pnpm add -D -E @strdr4605/demotime@latest`, `yarn add -D -E @strdr4605/demotime@latest`, or `bun add -d -E @strdr4605/demotime@latest`.
+4. Find the local URL of the dev server in package.json, the README or the config files, for example Makefile, Procfile, compose.yaml or `.env.example`. It must be `http://`, local, and without a path. If you do not find such a URL, ask the user. Do not guess a port. On macOS, write port 5000 as `http://127.0.0.1:5000`: AirPlay can answer on `localhost:5000`.
+5. If `.demotime/config.json` does not exist, run `demotime init --target <URL>`. It makes `.demotime/`. If there is a package.json, it also adds the scripts `demotime` and `demotime:check`. Without package.json, it can write `.demotime/README.md` with the exact version. Tell the user what the install and `init` changed.
 6. Read `.demotime/screen.schema.json`. It has all keys and their limits.
 7. If init printed `wrote .demotime/screens/home.json` in this run, read that sample, then delete it.
 
--- a/src/cli/init.js
+++ b/src/cli/init.js
@@ -36,7 +36,7 @@
 
   --target <url>   The URL of the app. Default: ${DEFAULT_TARGET}
   --dir <dir>      The folder to make. Default: .demotime
-  --force          Write over an existing config.json. Screen files are never written over.
+  --force          Write over an existing config.json and README.md. Screen files are never written over.
 `;
 
 export const options = {
@@ -78,12 +78,35 @@
   if (await addSampleScreen(folder)) done.push(`wrote ${show(path.join(folder, 'screens', 'home.json'))}`);
   if (project) done.push(...(await addScripts(project, scripts)));
 
-  const next = [`npx demotime${specsFlag}`, `npx demotime check${specsFlag}`];
-  if (!hasDemotime(project)) next.unshift(`${await findInstall(io.cwd)} ${PACKAGE_NAME}@latest`);
+  // Without a package.json there is no dev dependency: the exact version is in each command.
+  const demotime = project ? 'npx demotime' : `npx -y --prefer-offline ${PACKAGE_NAME}@${io.version}`;
+  const next = [`${demotime}${project ? '' : ' serve'}${specsFlag}`, `${demotime} check${specsFlag}`];
+  if (project && !hasDemotime(project)) next.unshift(`${await findInstall(io.cwd)} ${PACKAGE_NAME}@latest`);
+  if (!project && (await addReadme(folder, next, flags.force))) done.push(`wrote ${show(path.join(folder, 'README.md'))}`);
 
   io.stdout.write(`${done.join('\n')}\n\nNext:\n${next.map((command) => `  ${command}\n`).join('')}`);
 
   return EXIT.OK;
+}
+
+// It keeps the version for colleagues, agents and CI. --force writes the version of this run.
+async function addReadme(folder, commands, force) {
+  const file = path.join(folder, 'README.md');
+  if (!force && (await exists(file))) return false;
+
+  await writeFile(file, `# DemoTime notes
+
+This folder has notes about the screens of this app. DemoTime shows them on the running app.
+You need Node.js 22.1 or newer. The commands install nothing in this project.
+Run them in the folder that contains this folder. The first command starts DemoTime, the second command checks the notes.
+
+\`\`\`sh
+${commands.join('\n')}
+\`\`\`
+
+To use a newer version, change the version in each command, here and in CI.
+`);
+  return true;
 }
 
 // A project that has screens needs no sample.
--- a/test/cli.test.js
+++ b/test/cli.test.js
@@ -697,6 +697,7 @@
   for (const [lockfile, command] of cases) {
     const cwd = await tempFolder();
     await mkdir(path.join(cwd, '.git'));
+    await writeFile(path.join(cwd, 'package.json'), '{}');
     if (lockfile) await writeFile(path.join(cwd, lockfile), '');
 
     const install = `${command} @strdr4605/demotime@latest`;
@@ -712,6 +713,7 @@
     const app = path.join(root, 'apps', 'web');
     await mkdir(app, { recursive: true });
     await writeFile(path.join(outside, 'yarn.lock'), '');
+    await writeFile(path.join(app, 'package.json'), '{}');
     // In a git worktree, .git is a file.
     await writeFile(path.join(root, marker), '');
 
@@ -740,6 +742,26 @@
   assert.equal((await cli(['init'], cwd)).code, 0);
   assert.equal((await readJson(cwd, '.demotime/config.json')).target, 'http://localhost:3000');
   await assert.rejects(access(path.join(cwd, 'package.json')));
+});
+
+test('init without a package.json prints and writes commands with the exact version, and no install command', async () => {
+  const cwd = await tempFolder();
+  const npx = `npx -y --prefer-offline ${PACKAGE.name}@${PACKAGE.version}`;
+  const commands = `${npx} serve\n${npx} check\n`;
+
+  assert.equal(nextSteps(await cli(['init'], cwd)), commands.replace(/^(?=.)/gm, '  '));
+
+  const file = path.join(cwd, '.demotime/README.md');
+  assert.ok((await readFile(file, 'utf8')).includes(commands));
+  assert.equal((await cli(['check'], cwd)).code, 0);
+
+  await writeFile(file, 'my own');
+  await rm(path.join(cwd, '.demotime/config.json'));
+  await cli(['init'], cwd);
+  assert.equal(await readFile(file, 'utf8'), 'my own');
+
+  await cli(['init', '--force'], cwd);
+  assert.ok((await readFile(file, 'utf8')).includes(commands));
 });
 
 test('init stops when config.json exists; --force writes it again and keeps the screens and the scripts', async () => {
````
