// The CLI: router, serve, check, config and init. Most tests call main() in this process, with their own streams and folder.
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, chmod, constants, cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { main } from '../src/cli/main.js';
import { listen } from './fixture-server.js';

const BIN = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const SCHEMA = new URL('../schema/screen.schema.json', import.meta.url);
const PACKAGE = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const SKILL = await readFile(new URL('../skills/demotime/SKILL.md', import.meta.url), 'utf8');
const TAG = '<script type="module" src="/__demotime/bar.js"></script>';

const GOOD = {
  $schema: '../screen.schema.json',
  screen: 'items',
  match: '/items',
  annotations: { add: { selector: '#add', does: 'Adds an item.', evidence: ['src/app.js:1-2'], status: 'verified' } },
};

const folders = [];

after(() => Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true }))));

// The bin

test('the Node gate comes before each import, and the bin is executable', async () => {
  const text = await readFile(BIN, 'utf8');

  assert.match(text, /^#!\/usr\/bin\/env node\n/);
  assert.doesNotMatch(text, /^\s*import[\s{*'"]/m, 'no static import');
  assert.ok(text.indexOf('process.exit(3)') > 0);
  assert.ok(text.indexOf('process.exit(3)') < text.indexOf('import('));
  assert.ok(text.includes('demotime: Node.js 22.1 or newer is necessary. This is ${process.version} (${process.execPath}).'));
  await access(BIN, constants.X_OK);
});

test('the bin gives the exit code of the command to the process', async () => {
  const cwd = await tempFolder();

  const good = await bin(['--version'], cwd);
  assert.deepEqual([good.code, good.stdout], [0, `${PACKAGE.version}\n`]);

  const bad = await bin(['nope'], cwd);
  assert.equal(bad.code, 2);
  assert.match(bad.stderr, /unknown command "nope"/);
});

// The router

test('--help shows the commands, and each command has its own help', async () => {
  for (const flag of ['--help', '-h']) {
    const { code, stdout, stderr } = await cli([flag]);
    assert.deepEqual([code, stderr], [0, '']);
    for (const word of ['serve', 'check', 'init', 'skill', '--skill', '--target', '--port', '--specs', '--demo']) assert.ok(stdout.includes(word), word);
  }

  for (const name of ['serve', 'check', 'init', 'skill']) {
    const { code, stdout } = await cli([name, '--help']);
    assert.equal(code, 0);
    assert.ok(stdout.startsWith('usage: demotime') && stdout.includes(name), name);
  }
});

test('--version shows the version of package.json', async () => {
  assert.deepEqual(await cli(['--version']), { code: 0, stdout: `${PACKAGE.version}\n`, stderr: '' });
});

test('wrong use gives exit code 2 and a message', async () => {
  const cwd = await tempFolder();
  const cases = [
    [['nope'], /unknown command "nope"/],
    [['review'], /unknown command "review"/],
    [['constructor'], /unknown command "constructor"/],
    [['--nope'], /'--nope'/],
    [['check', '--nope'], /'--nope'.*demotime check --help/],
    [['check', '--max-warnings', '0'], /'--max-warnings'/],
    [['check', '--rule', 'x'], /'--rule'/],
    [['init', '--nope'], /'--nope'/],
    [['serve', 'extra'], /'extra'/],
    [['--target', 'http://localhost:1', '--demo'], /--demo/],
    [['--target', 'http://localhost:1', '--port', '70000'], /--port must be a number/],
    [['--target', 'http://localhost:1', '--port', '4x'], /--port must be a number/],
    [['--target', 'localhost:1'], /--target must be an http:\/\/ URL/],
    [['--target', 'http://localhost:1/app'], /--target must not have a path/],
    [['--target', 'http://localhost:1', '--demo', 'http://localhost:2'], /--demo must be the same URL as --target/],
    [['init', '--target', 'https://example.com'], /--target must be an http:\/\/ URL/],
  ];

  for (const [argv, message] of cases) {
    const { code, stdout, stderr } = await cli(argv, cwd);
    assert.deepEqual([code, stdout], [2, ''], argv.join(' '));
    assert.match(stderr, message);
  }
});

// serve

test('serve without a target shows the usage and gives exit code 2', async () => {
  const { code, stderr } = await cli([], await tempFolder());

  assert.equal(code, 2);
  assert.match(stderr, /^usage: demotime \[serve\] --target/);
});

test('"demotime --target ..." proxies the app, as before', async () => {
  const project = await makeProject({ items: GOOD });
  const upstream = appServer();
  const target = await listen(upstream);

  const child = spawn(process.execPath, [BIN, '--target', target, '--port', '0', '--demo', target], { cwd: project });

  try {
    const [line] = await once(child.stdout.setEncoding('utf8'), 'data');
    assert.ok(line.includes(`-> ${target} (specs: ${path.join(project, '.demotime')}) (demo mode`), line);

    const base = line.match(/http:\/\/localhost:\d+/)[0].replace('localhost', '127.0.0.1');
    assert.equal(await (await fetch(`${base}/`)).text(), `<body><h1>Hi</h1>${TAG}</body>`);
    assert.deepEqual(await (await fetch(`${base}/__demotime/screens.json`)).json(), ['items']);
    assert.deepEqual(await (await fetch(`${base}/__demotime/config.json`)).json(), { demo: true, iconOnly: false });
  } finally {
    child.kill();
    upstream.closeAllConnections();
    upstream.close();
  }
});

test('serve reads config.json of a folder above, and a flag wins over it', async () => {
  const upstream = appServer();
  const target = await listen(upstream);
  const project = await makeProject({ items: GOOD }, { config: { version: 1, target: 'http://localhost:1' } });
  const nested = path.join(project, 'src', 'deep');
  await mkdir(nested, { recursive: true });

  try {
    const fromConfig = await serveOnce(['--port', '0'], nested);
    assert.ok(fromConfig.line.includes(`-> http://localhost:1 (specs: ${path.join(project, '.demotime')})`), fromConfig.line);
    assert.equal(fromConfig.code, 0);

    const fromFlag = await serveOnce(['serve', '--port', '0', '--target', target], nested);
    assert.ok(fromFlag.line.includes(`-> ${target} `), fromFlag.line);
  } finally {
    upstream.close();
  }
});

test('serve gives "iconOnly" of config.json to the bar', async () => {
  const project = await makeProject({ items: GOOD }, { config: { target: 'http://localhost:1', iconOnly: true } });

  await serveOnce(['--port', '0'], project, async (line) => {
    const base = line.match(/http:\/\/localhost:\d+/)[0].replace('localhost', '127.0.0.1');
    assert.deepEqual(await (await fetch(`${base}/__demotime/config.json`)).json(), { demo: false, iconOnly: true });
  });
});

test('a port in use gives exit code 3 and tells what to do', async () => {
  const other = http.createServer();
  const { port } = new URL(await listen(other));

  try {
    const project = await makeProject({ items: GOOD }, { config: { target: 'http://localhost:1', port: Number(port) } });
    const { code, stderr } = await cli([], project);

    assert.equal(code, 3);
    assert.equal(stderr, `demotime: port ${port} is in use. Stop the other program or use --port <n>.\n`);
  } finally {
    other.close();
  }
});

// config.json

test('a bad config.json gives exit code 2 with the position', async () => {
  const cases = [
    ['{\n  "version": 1,\n  "prot": 4400\n}', /^demotime: \.demotime\/config\.json:3:3: unknown key "prot"/],
    ['{ "version": 2 }', /config\.json:1:3: "version" must be 1/],
    ['{ "target": "https://localhost:3000" }', /"target" must be an http:\/\/ URL/],
    ['{ "port": 0 }', /"port" must be a whole number/],
    ['{ "port": "4400" }', /"port" must be a whole number/],
    ['{ "target": "http://localhost:3000", "demo": "http://localhost:3001" }', /"demo" must be equal to "target"/],
    ['{ "root": 5 }', /"root" must be a path/],
    ['{ "root": "/work" }', /"root" must be a path/],
    ['{ "iconOnly": "true" }', /config\.json:1:3: "iconOnly" must be true or false/],
    ['{ "iconOnly": 1 }', /config\.json:1:3: "iconOnly" must be true or false/],
    ['{ "iconOnly": null }', /config\.json:1:3: "iconOnly" must be true or false/],
    ['[]', /config\.json:1:1: the file must hold a JSON object/],
    ['{\n  "port": 4400,\n}', /config\.json:2:15: not valid JSON: a comma before "}" is not permitted/],
  ];

  for (const [text, message] of cases) {
    const project = await makeProject({ items: GOOD });
    await writeFile(path.join(project, '.demotime', 'config.json'), text);

    for (const argv of [['check'], ['serve', '--target', 'http://localhost:1']]) {
      const { code, stderr } = await cli(argv, project);
      assert.equal(code, 2, text);
      assert.match(stderr, message);
    }
  }
});

test('config.json accepts all known keys, and check uses "root"', async () => {
  const config = { $schema: './x.json', version: 1, target: 'http://localhost:3000', port: 4400, demo: 'http://localhost:3000', root: '../app', iconOnly: true };
  const project = await makeProject({ items: { ...GOOD, annotations: { add: { ...GOOD.annotations.add, evidence: ['main.js:1'] } } } }, { config });
  await mkdir(path.join(project, 'app'));
  await writeFile(path.join(project, 'app', 'main.js'), 'one\n');

  assert.equal((await cli(['check'], project)).code, 0);

  // A flag wins over the config: src/app.js is not below app/.
  const { code, stdout } = await cli(['check', '--root', '.'], project);
  assert.equal(code, 1);
  assert.match(stdout, /evidence\/file/);
});

// check

test('check on a good project gives exit code 0, also from a nested folder', async () => {
  const project = await makeProject({ items: GOOD });
  await mkdir(path.join(project, 'src', 'deep'));

  const summary = '1 screen, 1 annotation (1 verified, 0 needs-confirmation), 0 errors, 0 warnings\n';
  assert.deepEqual(await cli(['check'], project), { code: 0, stdout: summary, stderr: '' });
  assert.deepEqual(await cli(['check'], path.join(project, 'src', 'deep')), { code: 0, stdout: summary, stderr: '' });
  assert.deepEqual(await cli(['check', '--specs', path.join(project, '.demotime')], os.tmpdir()), { code: 0, stdout: summary, stderr: '' });
});

test('check without a specs folder gives exit code 2', async () => {
  const empty = await tempFolder();

  assert.deepEqual(await cli(['check'], empty), {
    code: 2,
    stdout: '',
    stderr: 'demotime: no .demotime folder found. Run: npx @strdr4605/demotime init\n',
  });

  assert.match((await cli(['check', '--specs', 'nope'], empty)).stderr, /no screens folder found/);

  const project = await makeProject({ items: GOOD });
  assert.equal((await cli(['check', '--root', 'nope'], project)).code, 2);
});

test('--specs with the folder screens/ itself gives exit code 2 and the correct flag', async () => {
  const project = await makeProject({ items: GOOD });
  const specs = path.join(project, '.demotime');
  const spaced = path.join(project, 'my notes', 'screens');
  await mkdir(spaced, { recursive: true });

  const cases = [
    ['.demotime/screens', project, '.demotime'],
    ['.demotime/screens/', project, '.demotime'],
    [path.join(specs, 'screens'), project, '.demotime'],
    ['screens', specs, '.'],
    ['.', path.join(specs, 'screens'), '..'],
    [spaced, project, '"my notes"'],
  ];

  for (const command of ['check', 'serve']) {
    for (const [flag, cwd, hint] of cases) {
      const stderr = `demotime: --specs needs the folder that contains screens/. Use: --specs ${hint}\n`;
      assert.deepEqual(await cli([command, '--specs', flag], cwd), { code: 2, stdout: '', stderr }, `${command} ${flag}`);
    }
  }
});

test('--specs accepts a correct specs folder with the name screens', async () => {
  const project = await makeProject({ items: GOOD });
  await cp(path.join(project, '.demotime'), path.join(project, 'screens'), { recursive: true });
  assert.equal((await cli(['check', '--specs', 'screens'], project)).code, 0);

  // Only config.json: a clone of a project with 0 screens.
  await rm(path.join(project, 'screens', 'screens'), { recursive: true });
  await writeFile(path.join(project, 'screens', 'config.json'), '{ "target": "http://localhost:1" }');
  assert.match((await cli(['check', '--specs', 'screens'], project)).stdout, /screens\/empty/);
  assert.equal((await serveOnce(['--specs', 'screens', '--port', '0'], project)).code, 0);
});

test('check reports a file that is not JSON, with the position', async () => {
  const cases = [
    ['{\n  "match": "/items"\n  "title": "Items"\n}', '3:3', 'expected "," or "}"'],
    ['{\n  "match": "/items",\n}', '2:20', 'a comma before "}" is not permitted'],
    ['{\n  "match": "/items\n}', '2:12', 'the string has no closing quote'],
    ['{\n  match: "/items"\n}', '2:3', 'expected a key in double quotes'],
    ['{ "match": .5 }', '1:12', 'expected a value'],
    ['{} {}', '1:4', 'unexpected text after the end'],
    ['', '1:1', 'expected a value, but the file ends'],
  ];

  for (const [text, position, message] of cases) {
    const project = await makeProject({ items: text });
    const { code, stdout } = await cli(['check'], project);

    assert.equal(code, 1, text);
    assert.ok(stdout.startsWith(`.demotime/screens/items.json:${position}  error  json/parse  -  `), stdout);
    assert.ok(stdout.includes(message), stdout);
  }
});

test('check reports the evidence problems at the line of each entry', async () => {
  const evidence = ['src/app.js:3', 'src/app.js:3-4', 'src/app.js:3-2', 'src/none.js:1', 'src:1', '../out.js:1', 'src/../../out.js:1'];
  const permission = { rule: 'All.', evidence: ['src/none.js:2'] };
  const states = [{ id: 'bad', group: 'errors', title: 'Bad', when: 'Never.', evidence: ['src/none.js:3'], changes: [{ key: 'add', invalid: true }] }];
  const project = await makeProject({ items: { ...GOOD, annotations: { add: { ...GOOD.annotations.add, evidence, permission } }, states } });

  const { code, stdout } = await cli(['check', '--json'], project);
  const { problems } = JSON.parse(stdout);
  const lines = (await readFile(path.join(project, '.demotime/screens/items.json'), 'utf8')).split('\n');

  assert.equal(code, 1);

  const got = problems.filter((p) => p.rule.startsWith('evidence/') && !p.message.includes('must be'));
  const at = (rule, where) => got.filter((p) => p.rule === rule && p.path === where).length;

  assert.equal(at('evidence/lines', 'annotations.add.evidence[0]'), 0, 'line 3 exists');
  for (const index of [1, 2]) assert.ok(at('evidence/lines', `annotations.add.evidence[${index}]`) > 0, `entry ${index}`);
  for (const index of [3, 4, 5, 6]) assert.equal(at('evidence/file', `annotations.add.evidence[${index}]`), 1, `entry ${index}`);
  assert.equal(at('evidence/file', 'annotations.add.permission.evidence[0]'), 1);
  assert.equal(at('evidence/file', 'states[0].evidence[0]'), 1);

  const missing = got.find((p) => p.message.includes('src/none.js:1'));
  assert.ok(lines[missing.line - 1].slice(missing.column - 1).startsWith('"src/none.js:1"'));
});

test('check reports an evidence path that it cannot read, and continues', async () => {
  const evidence = ['src/a\u0000b.js:1', `src/${'x'.repeat(300)}.js:1`, 'src/none.js:1'];
  const project = await makeProject({ items: withEvidence(evidence), other: '{' });

  const { code, stdout, stderr } = await cli(['check', '--json'], project);
  const { problems } = JSON.parse(stdout);

  assert.deepEqual([code, stderr], [1, '']);
  assert.deepEqual(problems.map((p) => [p.rule, p.severity, p.path]), [
    ...evidence.map((_, index) => ['evidence/file', 'error', `annotations.add.evidence[${index}]`]),
    ['json/parse', 'error', ''],
  ]);
  assert.ok(problems.slice(0, 3).every((p) => p.line > 1 && p.column > 1));

  const text = await cli(['check'], project);
  assert.equal(text.code, 1);
  assert.ok(text.stdout.includes('src/a\\u0000b.js:1') && !text.stdout.includes('\0'), text.stdout);
});

test('check reports a screen file that is a broken link, and continues', async () => {
  const project = await makeProject({ items: withEvidence(['src/none.js:1']) });
  await symlink('nowhere.json', path.join(project, '.demotime', 'screens', 'broken.json'));

  const { code, stdout, stderr } = await cli(['check', '--json'], project);
  const { problems, summary } = JSON.parse(stdout);

  assert.deepEqual([code, stderr, summary.screens], [1, '', 2]);
  assert.deepEqual(problems.map((p) => [p.rule, p.severity, p.screen]), [['file/read', 'error', 'broken'], ['evidence/file', 'error', 'items']]);
  assert.deepEqual([problems[0].line, problems[0].column], [1, 1]);
});

test('check reports files without read permission, and continues', { skip: process.getuid?.() === 0 && 'root can read all files' }, async () => {
  const project = await makeProject({ items: withEvidence(['src/secret.js:1', 'src/none.js:1']), locked: GOOD });
  await writeFile(path.join(project, 'src', 'secret.js'), 'one\n');
  for (const file of ['src/secret.js', '.demotime/screens/locked.json']) await chmod(path.join(project, file), 0o000);

  const { code, stdout, stderr } = await cli(['check', '--json'], project);

  assert.deepEqual([code, stderr], [1, '']);
  assert.deepEqual(JSON.parse(stdout).problems.map((p) => [p.rule, p.message]), [
    ['evidence/file', 'No permission to read the file: src/secret.js:1'],
    ['evidence/file', 'File not found: src/none.js:1'],
    ['file/read', 'No permission to read the file'],
  ]);
});

test('check refuses an evidence link that goes out of the root, and accepts one that stays in it', async () => {
  const outside = await tempFolder();
  await writeFile(path.join(outside, 'out.js'), 'one\n');

  const project = await makeProject({ items: withEvidence(['src/in.js:3', 'src/out.js:1', 'src/folder/out.js:1']) });
  await symlink('app.js', path.join(project, 'src', 'in.js'));
  await symlink(path.join(outside, 'out.js'), path.join(project, 'src', 'out.js'));
  await symlink(outside, path.join(project, 'src', 'folder'));

  // The root can be a link too.
  const link = path.join(await tempFolder(), 'link');
  await symlink(project, link);

  for (const root of [project, link]) {
    const { code, stdout } = await cli(['check', '--json', '--root', root], project);
    const { problems } = JSON.parse(stdout);

    assert.equal(code, 1);
    assert.deepEqual(problems.map((p) => [p.rule, p.path]), [1, 2].map((index) => ['evidence/file', `annotations.add.evidence[${index}]`]));
    for (const { message } of problems) assert.match(message, /symbolic link that goes out of the root folder/);
  }
});

test('check reports broken JSON with very many nested levels without a stack', async () => {
  const depth = 200_000;

  for (const [text, column] of [['['.repeat(depth), depth + 1], [`${'['.repeat(depth)}1 2`, depth + 3]]) {
    const { code, stdout, stderr } = await cli(['check'], await makeProject({ items: text }));

    assert.deepEqual([code, stderr], [1, '']);
    assert.ok(stdout.startsWith(`.demotime/screens/items.json:1:${column}  error  json/parse  -  `), stdout.slice(0, 300));
    assert.ok(stdout.length < 500 && !stdout.includes('RangeError'));
  }
});

test('check reports file names and screen names', async () => {
  const project = await makeProject({ items: GOOD, 'bad name': { match: '/bad' }, copy: { ...GOOD, match: '/copy' } });
  const { code, stdout } = await cli(['check'], project);

  assert.equal(code, 1);
  assert.match(stdout, /bad name\.json:1:1 {2}error {2}file\/name/);
  assert.match(stdout, /copy\.json:3:3 {2}error {2}screen\/name {2}screen {2}"screen" is "items", but the file name is "copy"\. The file "items\.json" has this screen name already\./);
});

test('check reports the problems of src/spec/rules.js with file:line:column', async () => {
  const project = await makeProject({
    items: '{\n  "screen": "items",\n  "match": "items",\n  "annotations": {\n    "add": { "selector": "#add" }\n  }\n}\n',
  });
  const { code, stdout } = await cli(['check'], project);

  assert.equal(code, 1);
  assert.match(stdout, /^\.demotime\/screens\/items\.json:3:3 {2}error {2}match\/shape {2}match {2}/m);
  assert.match(stdout, /^\.demotime\/screens\/items\.json:5:5 {2}error {2}annotation\/shape {2}annotations\.add/m);
});

test('check accepts each JSON value as a screen file without a crash', async () => {
  for (const text of ['null', '5', '"x"', '[]', '{"annotations":[1]}', '{"match":"/","annotations":{"a":null},"states":[null],"tours":{}}']) {
    const { code, stderr } = await cli(['check'], await makeProject({ items: text }));
    assert.deepEqual([code, stderr], [1, ''], text);
  }
});

test('check of one screen, by name or by path, still knows the other screens', async () => {
  const tour = {
    id: 'go',
    title: 'Go',
    steps: [{ key: 'add', short: 'Add', title: 'Add', go: 'link' }, { screen: 'other', key: 'back', short: 'Back', title: 'Back' }],
  };
  const other = { match: '/other', annotations: { back: { selector: '#back', does: 'Goes back.' } } };
  const project = await makeProject({ items: { ...GOOD, tours: [tour] }, other, broken: '{' });

  assert.equal((await cli(['check'], project)).code, 1);

  for (const name of ['items', '.demotime/screens/items.json']) {
    const { code, stdout } = await cli(['check', name], project);
    assert.equal(code, 0, stdout);
    assert.match(stdout, /^1 screen, 1 annotation /);
  }

  const { code, stderr } = await cli(['check', 'nope'], project);
  assert.equal(code, 2);
  assert.match(stderr, /no screen "nope"\. The screens are: broken, items, other/);
});

test('check --json writes one document with the problems and the summary', async () => {
  const project = await makeProject({ items: { ...GOOD, annotations: { ...GOOD.annotations, draft: { selector: '#d', does: 'Draft.', evidence: ['none.js:1'] } } } });
  const { code, stdout, stderr } = await cli(['check', '--json'], project);
  const { problems, ...report } = JSON.parse(stdout);

  assert.deepEqual([code, stderr], [1, '']);
  assert.deepEqual(report, {
    tool: 'demotime',
    version: PACKAGE.version,
    command: 'check',
    ok: false,
    root: project,
    specs: path.join(project, '.demotime'),
    summary: { screens: 1, annotations: 2, verified: 1, needsConfirmation: 1, tours: 0, states: 0, routes: { total: 1, covered: null, uncovered: null }, errors: 1, warnings: 0 },
  });

  const [{ line, column, ...problem }] = problems;
  assert.equal(problems.length, 1);
  assert.ok(line > 1 && column > 1);
  assert.deepEqual(problem, {
    rule: 'evidence/file',
    severity: 'error',
    file: path.join('.demotime', 'screens', 'items.json'),
    screen: 'items',
    path: 'annotations.draft.evidence[0]',
    message: 'File not found: none.js:1',
  });
});

test('check compares the files of a page, also when only one of them is chosen', async () => {
  const save = { selector: '#add', does: 'Saves.' };
  const project = await makeProject({
    items: { ...GOOD, title: 'Items', roles: ['admin'] },
    'items-save': { match: '/items/', title: 'Save', roles: ['viewer'], annotations: { save } },
    other: { match: '/other' },
  });

  const all = await cli(['check', '--json'], project);
  const { problems, summary } = JSON.parse(all.stdout);
  assert.equal(all.code, 1);
  assert.deepEqual(summary.routes, { total: 2, covered: null, uncovered: null });
  assert.deepEqual([summary.errors, summary.warnings], [2, 6]);
  assert.deepEqual(problems.filter((p) => p.screen === 'items-save').map((p) => [p.rule, p.severity, p.match, p.path, p.line]), [
    ['route/match', 'error', '/items/', 'match', 2],
    ['route/title', 'warn', '/items/', 'title', 3],
    ['route/roles', 'warn', '/items/', 'roles', 4],
    ['route/selector', 'warn', '/items/', 'annotations.save.selector', 9],
  ]);

  const one = await cli(['check', 'items'], project);
  assert.equal(one.code, 1);
  assert.equal(one.stdout.trim().split('\n').length, 6, '4 problems, an empty line and the summary');
  assert.ok(!one.stdout.includes('items-save.json:'), one.stdout);
  assert.match(one.stdout, /^\.demotime\/screens\/items\.json:4:3 {2}error {2}route\/match {2}match {2}"\/items" and "\/items\/" \(items-save\.json\) match the same pages\./m);
});

test('check --strict: a warning also gives exit code 1', async () => {
  const good = await makeProject({ items: GOOD });
  assert.equal((await cli(['check', '--strict'], good)).code, 0);

  const project = await makeProject({ items: { ...GOOD, title: 'Items' }, more: { match: '/items', title: 'More' } });
  assert.equal((await cli(['check'], project)).code, 0);
  assert.equal(JSON.parse((await cli(['check', '--json'], project)).stdout).ok, true);

  const strict = await cli(['check', '--strict', '--json'], project);
  const { ok, summary, problems } = JSON.parse(strict.stdout);
  assert.deepEqual([strict.code, ok, summary.errors, summary.warnings], [1, false, 0, 2]);
  assert.ok(problems.every((p) => p.severity === 'warn'), 'the severity stays');
});

test('an old copy of the schema gives a warning only; a copy with other spaces gives none', async () => {
  const project = await makeProject({ items: GOOD });
  const copy = path.join(project, '.demotime', 'screen.schema.json');

  await writeFile(copy, JSON.stringify(JSON.parse(await readFile(SCHEMA, 'utf8'))));
  assert.match((await cli(['check'], project)).stdout, / 0 warnings\n$/);

  await writeFile(copy, '{ "title": "old" }');
  const { code, stdout } = await cli(['check'], project);
  assert.equal(code, 0);
  assert.match(stdout, /^\.demotime\/screen\.schema\.json:1:1 {2}warn {3}schema\/stale .*demotime init --force/);
  assert.match(stdout, / 0 errors, 1 warning\n$/);
});

test('check with 0 screens: a warning, and exit code 1 only with --strict', async () => {
  const project = await makeProject({});

  const { code, stdout, stderr } = await cli(['check'], project);
  assert.deepEqual([code, stderr], [0, '']);
  assert.match(stdout, /^\.demotime\/screens:1:1 {2}warn {3}screens\/empty .*nothing was checked/);
  assert.match(stdout, /\n0 screens, .* 0 errors, 1 warning\n$/);

  const json = JSON.parse((await cli(['check', '--json'], project)).stdout);
  assert.deepEqual([json.ok, json.summary.screens, json.problems.map((p) => p.rule)], [true, 0, ['screens/empty']]);

  const strict = await cli(['check', '--strict', '--json'], project);
  assert.deepEqual([strict.code, JSON.parse(strict.stdout).ok], [1, false]);
});

test('check without the folder screens/: the same warning when config.json exists, else exit code 2', async () => {
  const project = await makeProject({}, { config: { version: 1 } });
  const screens = path.join(project, '.demotime', 'screens');
  await rm(screens, { recursive: true });

  const { code, stdout, stderr } = await cli(['check'], project);
  assert.deepEqual([code, stderr], [0, '']);
  assert.match(stdout, /^\.demotime\/screens:1:1 {2}warn {3}screens\/empty .*nothing was checked/);
  assert.equal((await cli(['check', '--strict'], project)).code, 1);

  await writeFile(screens, 'a file, not a folder');
  assert.equal((await cli(['check'], project)).code, 2);

  await rm(screens);
  await rm(path.join(project, '.demotime', 'config.json'));
  const noConfig = await cli(['check'], project);
  assert.equal(noConfig.code, 2);
  assert.match(noConfig.stderr, /no screens folder found/);
});

test('check --strict: the status needs-confirmation is not a problem', async () => {
  const status = 'needs-confirmation';
  const spec = {
    ...GOOD,
    annotations: { add: { selector: '#add', does: 'Adds an item.', permission: { rule: 'Not known.', status }, status } },
    tours: [{ id: 'add-item', title: 'Add an item', status, steps: [{ key: 'add', short: 'Add', title: 'Click Add' }] }],
  };

  assert.deepEqual(await cli(['check', '--strict'], await makeProject({ items: spec })), {
    code: 0,
    stdout: '1 screen, 1 annotation (0 verified, 1 needs-confirmation), 0 errors, 0 warnings\n',
    stderr: '',
  });
});

// skill

test('skill and --skill print the file of the package, from any folder, and write no files', async () => {
  const cwd = await tempFolder();

  for (const flag of ['skill', '--skill']) assert.deepEqual(await bin([flag], cwd), { code: 0, stdout: SKILL, stderr: '' }, flag);
  assert.deepEqual(await readdir(cwd), []);
});

test('--skill is not a flag of a command, and skill takes no names', async () => {
  for (const argv of [['check', '--skill'], ['serve', '--skill'], ['skill', 'more']]) assert.equal((await cli(argv)).code, 2, argv.join(' '));
});

test('the skill file has a correct frontmatter, fewer than 200 lines, and is in the package', () => {
  const [, frontmatter] = SKILL.match(/^---\n([^]*?)\n---\n/);
  const description = frontmatter.match(/^description: (.+)$/m)[1];

  assert.match(frontmatter, /^name: demotime$/m);
  assert.ok(description.length <= 1024, 'the limit of the Agent Skills specification');
  assert.ok(!description.includes(': '), 'YAML: an unquoted value cannot have ": "');
  assert.ok(SKILL.trimEnd().split('\n').length < 200);
  assert.ok(PACKAGE.files.includes('skills/'));
});

test('the first prompt of the README is short and points to the skill file on master', async () => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const [, prompt] = readme.match(/```text\n([^]*?)\n```/);
  const url = 'https://raw.githubusercontent.com/strdr4605/demotime/master/skills/demotime/SKILL.md';

  assert.ok([3, 4].includes(prompt.split('\n').length), '3 or 4 lines');
  assert.ok(prompt.includes(url));
  await access(new URL(`../${url.split('/master/')[1]}`, import.meta.url));
  assert.doesNotMatch(prompt, /\bjj\b|\bgit\b|\d+\.\d+|@latest/i, 'no version control tool and no version');
});

test('the skill file names only commands, flags and rules that exist', async () => {
  const [help, checkHelp, initHelp] = await Promise.all([['--help'], ['check', '--help'], ['init', '--help']].map(async (argv) => (await cli(argv)).stdout));
  const known = help + checkHelp + initHelp;
  const sources = await Promise.all(['spec/rules.js', 'cli/check.js'].map((file) => readFile(new URL(`../src/${file}`, import.meta.url), 'utf8')));

  const calls = [...SKILL.matchAll(/`demotime (.+?)`/g)].map((match) => match[1]).filter((call) => !call.startsWith('<'));
  assert.ok(calls.length > 5);
  for (const call of calls) {
    for (const flag of call.match(/--[a-z]+/g) ?? []) assert.ok(known.includes(flag), call);
    if (!call.startsWith('-')) assert.ok(['serve', 'check', 'init', 'skill'].includes(call.split(' ')[0]), call);
  }

  const rules = [...SKILL.matchAll(/^\| `([a-z]+\/[a-z-]+)`/gm)].map((match) => match[1]);
  assert.ok(rules.length > 10);
  for (const rule of rules) assert.ok(sources.some((text) => text.includes(`'${rule}'`)), rule);
});

test('the sample screen of the skill file passes check --strict', async () => {
  const cwd = await tempFolder();
  const [, sample] = SKILL.match(/```json\n([^]*?)```/);
  await mkdir(path.join(cwd, '.demotime', 'screens'), { recursive: true });
  await writeFile(path.join(cwd, 'index.html'), 'line\n'.repeat(20));
  await writeFile(path.join(cwd, '.demotime', 'screens', 'home.json'), sample);

  const { code, stdout } = await cli(['check', '--strict'], cwd);
  assert.equal(code, 0, stdout);
});

test('the samples of the skill file and the README have no step title that tells the person to do a blocked click', async () => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');

  for (const text of [SKILL, readme]) {
    const samples = [...text.matchAll(/```json\n(\{[^]*?)```/g)].map((match) => JSON.parse(match[1]));
    const steps = samples.flatMap((sample) => sample.tours ?? []).flatMap((tour) => tour.steps);

    assert.ok(steps.length > 0);
    for (const step of steps) assert.ok(step.press || step.go || !/^(Click|Open|Press|Type)\b/.test(step.title), step.title);
  }
});

test('the skill file starts serve on the port of config.json first', () => {
  assert.equal(SKILL.match(/^\d\. Start `(demotime serve[^`]*)`/m)[1], 'demotime serve');
});

// init

test('init, then check: 0 problems and the 2 scripts', async () => {
  const cwd = await tempFolder();
  await writeFile(path.join(cwd, 'package.json'), '{\n\t"name": "app",\n\t"scripts": {\n\t\t"start": "node ."\n\t}\n}\n');

  const { code, stdout } = await cli(['init', '--target', 'http://localhost:8080'], cwd);
  assert.equal(code, 0);
  for (const command of ['npm i -D -E @strdr4605/demotime@latest', 'npx demotime', 'npx demotime check']) assert.ok(stdout.includes(`  ${command}\n`), command);

  assert.deepEqual(await readJson(cwd, '.demotime/config.json'), { version: 1, target: 'http://localhost:8080', port: 4400 });
  assert.equal((await readJson(cwd, '.demotime/screens/home.json')).$schema, '../screen.schema.json');
  assert.equal(await readFile(path.join(cwd, '.demotime/screen.schema.json'), 'utf8'), await readFile(SCHEMA, 'utf8'));
  assert.equal(
    await readFile(path.join(cwd, 'package.json'), 'utf8'),
    '{\n\t"name": "app",\n\t"scripts": {\n\t\t"start": "node .",\n\t\t"demotime": "demotime",\n\t\t"demotime:check": "demotime check"\n\t}\n}\n',
  );

  assert.deepEqual(await cli(['check'], cwd), {
    code: 0,
    stdout: '1 screen, 1 annotation (0 verified, 1 needs-confirmation), 0 errors, 0 warnings\n',
    stderr: '',
  });
});

test('init prints the install command for the lockfile, equal to the skill file and the README', async () => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const cases = [
    ['yarn.lock', 'yarn add -D -E'],
    ['pnpm-lock.yaml', 'pnpm add -D -E'],
    ['bun.lock', 'bun add -d -E'],
    ['bun.lockb', 'bun add -d -E'],
    ['package-lock.json', 'npm i -D -E'],
    [undefined, 'npm i -D -E'],
  ];

  for (const [lockfile, command] of cases) {
    const cwd = await tempFolder();
    await mkdir(path.join(cwd, '.git'));
    await writeFile(path.join(cwd, 'package.json'), '{}');
    if (lockfile) await writeFile(path.join(cwd, lockfile), '');

    const install = `${command} @strdr4605/demotime@latest`;
    assert.equal(nextSteps(await cli(['init'], cwd)), `  ${install}\n  npx demotime\n  npx demotime check\n`, lockfile);
    for (const text of [SKILL, readme]) assert.ok(text.includes(install), install);
  }
});

test('init uses the nearest lockfile, and does not look above the repository', async () => {
  for (const marker of ['.git', '.jj']) {
    const outside = await tempFolder();
    const root = path.join(outside, 'repo');
    const app = path.join(root, 'apps', 'web');
    await mkdir(app, { recursive: true });
    await writeFile(path.join(outside, 'yarn.lock'), '');
    await writeFile(path.join(app, 'package.json'), '{}');
    // In a git worktree, .git is a file.
    await writeFile(path.join(root, marker), '');

    assert.match(nextSteps(await cli(['init'], app)), /^ {2}npm i /, 'the lockfile above the repository does not count');

    await writeFile(path.join(root, 'pnpm-lock.yaml'), '');
    assert.match(nextSteps(await cli(['init', '--force'], app)), /^ {2}pnpm add /, 'the root of the monorepo');

    await writeFile(path.join(app, 'package-lock.json'), '');
    assert.match(nextSteps(await cli(['init', '--force'], app)), /^ {2}npm i /, 'the nearest lockfile wins');
  }
});

test('init prints no install command when package.json has the package', async () => {
  for (const list of ['dependencies', 'devDependencies']) {
    const cwd = await tempFolder();
    await writeFile(path.join(cwd, 'package.json'), JSON.stringify({ [list]: { [PACKAGE.name]: '0.2.1' } }));

    assert.equal(nextSteps(await cli(['init'], cwd)), '  npx demotime\n  npx demotime check\n', list);
  }
});

test('init works without a package.json and has a default target', async () => {
  const cwd = await tempFolder();

  assert.equal((await cli(['init'], cwd)).code, 0);
  assert.equal((await readJson(cwd, '.demotime/config.json')).target, 'http://localhost:3000');
  await assert.rejects(access(path.join(cwd, 'package.json')));
});

test('init without a package.json prints and writes commands with the exact version, and no install command', async () => {
  const cwd = await tempFolder();
  const npx = `npx -y --prefer-offline ${PACKAGE.name}@${PACKAGE.version}`;
  const commands = `${npx} serve\n${npx} check\n`;

  assert.equal(nextSteps(await cli(['init'], cwd)), commands.replace(/^(?=.)/gm, '  '));

  const file = path.join(cwd, '.demotime/README.md');
  assert.ok((await readFile(file, 'utf8')).includes(commands));
  assert.equal((await cli(['check'], cwd)).code, 0);

  await writeFile(file, 'my own');
  await rm(path.join(cwd, '.demotime/config.json'));
  await cli(['init'], cwd);
  assert.equal(await readFile(file, 'utf8'), 'my own');

  await cli(['init', '--force'], cwd);
  assert.ok((await readFile(file, 'utf8')).includes(commands));
});

test('init stops when config.json exists; --force writes it again and keeps the screens and the scripts', async () => {
  const cwd = await makeProject({ items: GOOD }, { config: { port: 5000 } });
  await writeFile(path.join(cwd, 'package.json'), JSON.stringify({ scripts: { demotime: 'my own' } }));

  const refused = await cli(['init'], cwd);
  assert.equal(refused.code, 1);
  assert.match(refused.stderr, /\.demotime\/config\.json exists\. Use --force/);
  assert.deepEqual(await readJson(cwd, '.demotime/config.json'), { port: 5000 });

  assert.equal((await cli(['init', '--force'], cwd)).code, 0);
  assert.equal((await readJson(cwd, '.demotime/config.json')).port, 4400);
  assert.deepEqual(await readJson(cwd, '.demotime/screens/items.json'), GOOD);
  await assert.rejects(access(path.join(cwd, '.demotime/screens/home.json')), 'a project with screens gets no sample');
  assert.deepEqual((await readJson(cwd, 'package.json')).scripts, { demotime: 'my own', 'demotime:check': 'demotime check' });
});

test('init with another folder puts --specs in the commands', async () => {
  const cwd = await tempFolder();
  await writeFile(path.join(cwd, 'package.json'), '{}');

  const { stdout } = await cli(['init', '--dir', 'notes'], cwd);
  assert.ok(stdout.includes('npx demotime check --specs notes\n'));
  assert.equal((await readJson(cwd, 'package.json')).scripts['demotime:check'], 'demotime check --specs notes');
  assert.equal((await cli(['check', '--specs', 'notes'], cwd)).code, 0);
});

test('init --no-sample writes no sample screen and does not name it', async () => {
  const cwd = await tempFolder();

  const { code, stdout, stderr } = await cli(['init', '--no-sample'], cwd);
  assert.deepEqual([code, stderr], [0, '']);
  assert.doesNotMatch(stdout, /home\.json/);
  assert.match(stdout, /wrote \.demotime\/config\.json\n/);
  assert.deepEqual(await readdir(path.join(cwd, '.demotime', 'screens')), []);
});

test('init without --no-sample writes the sample screen and names it', async () => {
  const cwd = await tempFolder();

  const { code, stdout } = await cli(['init'], cwd);
  assert.equal(code, 0);
  assert.match(stdout, /wrote \.demotime\/screens\/home\.json\n/);
  assert.deepEqual(await readdir(path.join(cwd, '.demotime', 'screens')), ['home.json']);
});

test('init --help names --no-sample', async () => {
  const { code, stdout } = await cli(['init', '--help']);
  assert.equal(code, 0);
  assert.match(stdout, /^usage: demotime init .*\[--no-sample\]$/m);
  assert.match(stdout, /^ {2}--no-sample +\S/m);
});

test('init with a bad package.json writes nothing', async () => {
  const cwd = await tempFolder();
  await writeFile(path.join(cwd, 'package.json'), '{ "name": }');

  const { code, stderr } = await cli(['init'], cwd);
  assert.equal(code, 2);
  assert.match(stderr, /package\.json:1:11: not valid JSON/);
  await assert.rejects(access(path.join(cwd, '.demotime')));
});

test('init finds the schema from node_modules', async () => {
  const cwd = await tempFolder();
  const installed = path.join(cwd, 'node_modules', '@strdr4605', 'demotime');
  for (const name of ['src', 'schema', 'package.json']) await cp(new URL(`../${name}`, import.meta.url), path.join(installed, name), { recursive: true });

  const { code, stderr } = await bin(['init'], cwd, path.join(installed, 'src', 'cli.js'));
  assert.deepEqual([code, stderr], [0, '']);
  await access(path.join(cwd, '.demotime', 'screen.schema.json'));
});

// Helpers

async function cli(argv, cwd = os.tmpdir()) {
  const out = { stdout: '', stderr: '' };
  const code = await main(argv, { cwd, stdout: collector(out, 'stdout'), stderr: collector(out, 'stderr') });

  return { code, ...out };
}

// The commands that `init` prints below "Next:".
function nextSteps({ stdout }) {
  return stdout.split('\nNext:\n')[1];
}

// Starts `serve`, waits for its first line, calls `visit` with it, then stops it.
async function serveOnce(argv, cwd, visit = () => {}) {
  const stop = new AbortController();
  let code;

  const line = await new Promise((resolve, reject) => {
    code = main(argv, { cwd, stdout: { write: resolve }, stderr: { write: (text) => reject(new Error(text)) }, signal: stop.signal });
  });

  try {
    await visit(line);
  } finally {
    stop.abort();
  }

  return { line, code: await code };
}

async function bin(argv, cwd, file = BIN) {
  const child = spawn(process.execPath, [file, ...argv], { cwd });
  const out = { stdout: '', stderr: '' };
  for (const name of ['stdout', 'stderr']) child[name].setEncoding('utf8').on('data', (text) => (out[name] += text));

  const [code] = await once(child, 'close');
  return { code, ...out };
}

function collector(out, name) {
  return { write: (text) => (out[name] += text) };
}

function appServer() {
  return http.createServer((req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end('<body><h1>Hi</h1></body>'));
}

function withEvidence(evidence) {
  return { ...GOOD, annotations: { add: { ...GOOD.annotations.add, evidence } } };
}

// A project with src/app.js (3 lines) and the given screens. A screen is an object or the text of its file.
async function makeProject(screens, { config } = {}) {
  const project = await tempFolder();
  await mkdir(path.join(project, '.demotime', 'screens'), { recursive: true });
  await mkdir(path.join(project, 'src'));
  await writeFile(path.join(project, 'src', 'app.js'), 'one\ntwo\nthree\n');

  for (const [name, spec] of Object.entries(screens)) {
    await writeFile(path.join(project, '.demotime', 'screens', `${name}.json`), typeof spec === 'string' ? spec : JSON.stringify(spec, null, 2));
  }

  if (config) await writeFile(path.join(project, '.demotime', 'config.json'), JSON.stringify(config));

  return project;
}

// The real path: on macOS the temp folder is a symbolic link, and a child process sees the real one.
async function tempFolder() {
  const folder = await realpath(await mkdtemp(path.join(os.tmpdir(), 'demotime-cli-')));
  folders.push(folder);

  return folder;
}

async function readJson(folder, file) {
  return JSON.parse(await readFile(path.join(folder, file), 'utf8'));
}
