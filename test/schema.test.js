// The parity test: src/spec/rules.js and schema/screen.schema.json must agree on each spec of the corpus.
// The rules are the source of truth. CODE_ONLY_RULES names the rules that the schema cannot express; they do not count.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { validator } from '@exodus/schemasafe';
import { CODE_ONLY_RULES, checkScreen } from '../src/spec/rules.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const schema = read('../schema/screen.schema.json');
// "lax" and allowUnusedKeywords: the schema has editor keywords, such as patternErrorMessage.
const schemaValid = validator(schema, { mode: 'lax', allowUnusedKeywords: true });

const shapeProblems = (spec) => checkScreen(spec).filter((p) => !CODE_ONLY_RULES.has(p.rule));
const PART = { selector: '#a', does: 'x' };

// It has each key that the schema permits. The tests below break it in one place at a time.
const FULL = {
  $schema: '../screen.schema.json',
  screen: 'items',
  title: 'Items',
  description: 'The list.',
  match: '/items/:id',
  example: '/items/1?a=b',
  skip: 'A reason.',
  roles: ['admin', 'viewer'],
  annotations: {
    a: {
      selector: 'role=button[name="Add"]',
      does: 'Adds.',
      opens: 'A page.',
      permission: { rule: 'Only admin.', roles: { admin: 'allowed', viewer: 'denied' }, evidence: ['a.js:1'], status: 'verified' },
      evidence: ['a.js:1', 'b.js:2-3'],
      status: 'verified',
      skip: 'A reason.',
      meta: { owner: 'team' },
    },
    b: { selector: '#b', does: 'B.', permission: { roles: { admin: 'allowed' } } },
  },
  tours: [
    {
      id: 'add-item',
      title: 'The tour',
      status: 'verified',
      steps: [
        { key: 'a', short: 'A', title: 'Press A', text: 'More.', press: true },
        { key: 'b', screen: 'items', short: 'B', title: 'Go on', press: false, go: 'link' },
      ],
      meta: {},
    },
  ],
  states: [
    {
      id: 'all',
      group: 'errors',
      title: 'All changes',
      when: 'Never.',
      status: 'needs-confirmation',
      evidence: ['a.js:1'],
      changes: [
        { key: 'a', invalid: true, message: 'M', banner: { tone: 'info', text: 'T' }, show: true, hide: true, text: 'T', disabled: true, loading: true, empty: 'E' },
        { dialog: { title: 'T', text: 'T' } },
        { key: 'b', dialog: { title: 'T', text: 'T' } },
        { key: 'b', hide: true },
      ],
      meta: {},
    },
  ],
  meta: { any: [1, { b: null }] },
};

const GOOD = {
  'only match': { match: '/' },
  'a hash route': { match: '/#/budget' },
  'a hash route with a path, parameters and an example': { match: '/app/:shop#/orders/:id/*', example: '/app/3?x=1#/orders/7/lines?tab=2' },
  'all keys': FULL,
  'empty lists': { match: '/*', roles: [], annotations: {}, tours: [], states: [] },
  'no evidence for verified (code only)': { match: '/a', annotations: { a: { ...PART, status: 'verified' } } },
  'unknown references (code only)': { ...FULL, roles: ['x'], annotations: {} },
};

const BAD = {
  'no match': {},
  'a hash part that is no route': { match: '/#budget' },
  'a hash route with a query string': { match: '/#/a?x' },
  '2 hash parts': { match: '/a#/b#/c' },
  'an example with an anchor': { match: '/a', example: '/a#top' },
  'role selector without quotes': { match: '/a', annotations: { a: { ...PART, selector: 'role=button[name=Go]' } } },
  'the removed key "revision"': { match: '/a', revision: '3f9c2ab' },
  'typing error in a key': { match: '/a', annotations: { a: { ...PART, selctor: '#a' } } },
  'go and press on one step': { match: '/a', annotations: { a: PART }, tours: [{ id: 't', title: 'T', steps: [{ key: 'a', short: 's', title: 't', press: true, go: 'link' }] }] },
  'dialog and a second kind without key': { match: '/a', states: [{ id: 's', group: 'errors', title: 'T', when: 'w', changes: [{ dialog: { title: 't', text: 'x' }, hide: true }] }] },
};

// Values that go in the place of each value of FULL.
const VALUES = [
  null, true, false, 0, 1, [], {}, [[]], [null], [''], ['x'], ['a.js:1', 'a.js:1'], { x: 1 }, { x: 'allowed' }, { rule: 'x' }, { toString: 1, valueOf: 1 },
  '', ' ', '\n', '\u00a0', 'x', 'a b', 'a_b', 'a.b', '-', 'é', ' x ', 'x\n', '__proto__', 'constructor',
  '/', '/*', '/a/', '/a//b', '/a/*/b', '/a:id', '/:id', '/:1', '/a?b', '/a#b', '/a b', '/🙂',
  '/#/', '/#/a', '/#/a/', '/#/a/:id', '/#/*', '/a/:id#/b/*', '/a/#/b', '/*#/a', '/#a', '/#', '#/a', '/##/a', '/a#/b#/c', '/a#/b#', '/#/a?b', '/a?b#/c', '/a?b#/c?d', '/#/a b', '/#/a/*/b', '/#/a:id', '/#/:1', '/#//a', '/a/*/#/b', '/#/🙂',
  '#a', '[a="b"', 'role=', 'role=button', 'role=button[name=""]', 'role=button[name="a"]b"]', 'role=a b[name="x"]', 'role=button[name="a\nb"]', ' role=button',
  'a.js', 'a.js:1', 'a.js:0', 'a.js:01', 'a.js:1-2', 'a.js:1-0', 'a:b:1', '/a.js:1', ' a.js:1', 'a b.js:1', 'a\\b.js:1', '🙂.js:1',
  'verified', 'needs-confirmation', 'Verified', 'allowed', 'denied', 'errors', 'dialogs', 'info', 'danger', 'link', 'send',
  ...[12, 13, 40, 41, 60, 61, 64, 65, 80, 81].flatMap((n) => ['x'.repeat(n), '🙂'.repeat(n), `x${' '.repeat(n - 1)}`]),
];

test('the rules and the schema agree on the corpus', () => {
  for (const [name, spec] of Object.entries(GOOD)) {
    assert.deepEqual(shapeProblems(spec), [], name);
    assert.equal(schemaValid(spec), true, name);
  }
  for (const [name, spec] of Object.entries(BAD)) {
    assert.notEqual(shapeProblems(spec).length, 0, name);
    assert.equal(schemaValid(spec), false, name);
  }
});

test('the rules and the schema agree on each change of one value, one key or one name', () => {
  const differences = [];
  let count = 0;
  let good = 0;

  for (const [what, spec] of variants(FULL)) {
    const inSchema = schemaValid(spec);
    const problems = shapeProblems(spec);
    count++;
    if (inSchema) good++;
    if (inSchema !== !problems.length) differences.push({ what, inSchema, rules: problems.map((p) => `${p.rule} ${p.path}`) });
  }

  assert.deepEqual(differences.slice(0, 20), [], `${differences.length} differences in ${count} specs`);
  assert.ok(good > 500 && count - good > 500, `the corpus has good and bad specs: ${good} of ${count} are good`);
});

test('FULL has each key of the schema', () => {
  const objects = { ...schema.$defs, screen: schema };
  const used = JSON.stringify(FULL);
  for (const [name, { properties = {} }] of Object.entries(objects)) {
    for (const key of Object.keys(properties)) assert.ok(used.includes(`"${key}":`), `${name}.${key}`);
  }
});

test('the sandbox specs and the test fixtures are valid', () => {
  const folders = ['../sandbox/node/.demotime/screens/', '../sandbox/react/.demotime/screens/', './fixture/screens/'];
  const files = folders.flatMap((folder) => readdirSync(new URL(folder, import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => folder + f));
  assert.ok(files.length >= 11, `${files.length} files`);

  for (const file of files) {
    const spec = read(file);
    const problems = shapeProblems(spec).map((p) => `${p.rule} ${p.path}`);

    // test/bar.test.js needs this bad selector. It is the only shape problem that a fixture can have.
    if (file === './fixture/screens/demo.json') {
      assert.deepEqual(problems, ['selector/syntax annotations.broken-role.selector']);
      assert.equal(schemaValid(spec), false, file);
      delete spec.annotations['broken-role'];
    } else assert.deepEqual(problems, [], file);

    assert.deepEqual(shapeProblems(spec), [], file);
    assert.equal(schemaValid(spec), true, file);
  }
});

test('the sandbox specs have no problems at all', () => {
  for (const app of ['node', 'react']) {
    const folder = `../sandbox/${app}/.demotime/screens/`;
    const names = ['items', 'items-new'];
    const screens = new Map(names.map((name) => [name, read(`${folder}${name}.json`)]));
    for (const name of names) assert.deepEqual(checkScreen(screens.get(name), { name, screens }), [], `${app} ${name}`);
  }
});

// Each spec that is different from `spec` in one place: another value, a key that is removed, added or renamed.
function* variants(spec) {
  for (const pointer of pointers(spec)) {
    for (const value of VALUES) yield [`${pointer.join('/')} = ${JSON.stringify(value)}`, edit(spec, pointer, (o, k) => (o[k] = value))];
    if (!pointer.length) continue;

    const last = pointer.at(-1);
    yield [`${pointer.join('/')} removed`, edit(spec, pointer, (o, k) => (Array.isArray(o) ? o.splice(k, 1) : delete o[k]))];
    if (typeof last !== 'string') continue;
    for (const name of ['extra', '', 'a.b', 'x'.repeat(64), 'x'.repeat(65), '__proto__', 'constructor']) {
      yield [`${pointer.join('/')} renamed to ${name}`, edit(spec, pointer, (o, k) => (define(o, name, o[k]), delete o[k]))];
      yield [`${pointer.join('/')} copied to ${name}`, edit(spec, pointer, (o, k) => define(o, name, o[k]))];
    }
  }
}

function* pointers(value, at = []) {
  yield at;
  if (typeof value !== 'object' || value === null) return;
  for (const key of Object.keys(value)) yield* pointers(value[key], [...at, Array.isArray(value) ? Number(key) : key]);
}

function edit(spec, pointer, change) {
  const box = { root: structuredClone(spec) };
  const path = ['root', ...pointer];
  const last = path.pop();
  change(path.reduce((o, k) => o[k], box), last);
  return box.root;
}

// JSON.parse makes "__proto__" a usual key. An assignment does not.
function define(object, key, value) {
  Object.defineProperty(object, key, { value, enumerable: true, configurable: true, writable: true });
}
