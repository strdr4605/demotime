import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkRoutes, checkScreen, locate, pagesOf } from '../src/spec/rules.js';

const PART = { selector: '#add', does: 'Adds an item.' };
const screen = (extra = {}) => ({ match: '/items', annotations: { add: PART }, ...extra });
const part = (extra) => screen({ annotations: { add: { ...PART, ...extra } } });
const step = (extra = {}) => ({ key: 'add', short: 'Add', title: 'Add the item', ...extra });
const tour = (extra = {}) => ({ id: 'add-item', title: 'Add an item', steps: [step()], ...extra });
const state = (extra = {}) => ({ id: 'bad', group: 'errors', title: 'Bad', when: 'It is bad.', changes: [{ key: 'add', invalid: true }], ...extra });
const steps = (...list) => screen({ tours: [tour({ steps: list })] });
const change = (value) => screen({ states: [state({ changes: [value] })] });

const found = (spec, options) => checkScreen(spec, options).map((p) => `${p.rule} ${p.path}`.trim());

test('a good screen has no problems', () => {
  assert.deepEqual(checkScreen({ match: '/' }), []);
  assert.deepEqual(checkScreen(screen({ tours: [tour()], states: [state()] })), []);
});

test('a problem has a rule, a severity, a pointer, a path and a message', () => {
  assert.deepEqual(checkScreen(part({ evidence: ['server.js'] })), [
    {
      rule: 'evidence/format',
      severity: 'error',
      pointer: ['annotations', 'add', 'evidence', 0],
      path: 'annotations.add.evidence[0]',
      message: 'Evidence must be "path:line" or "path:line-line", with a relative path',
    },
  ]);
});

test('any JSON value gives problems and does not throw', () => {
  for (const value of [null, true, 1, 'text', [], [{}]]) assert.deepEqual(found(value), ['screen/shape']);

  // These objects cannot become text: a template string or an object key with one of them throws.
  const odd = [null, false, 0, '', 'text', [], [null], ['errors'], {}, { toString: 1, valueOf: 1 }];
  for (const value of odd) {
    for (const key of ['screen', 'match', 'roles', 'annotations', 'tours', 'states', 'meta']) checkScreen({ ...screen({ tours: [tour()], states: [state()] }), [key]: value });
    for (const key of ['id', 'title', 'status', 'steps']) checkScreen(screen({ tours: [value, tour({ [key]: value })] }));
    for (const key of ['key', 'screen', 'short', 'title', 'text', 'press', 'go']) checkScreen(steps(value, step({ [key]: value })));
    for (const key of ['id', 'group', 'title', 'when', 'status', 'evidence', 'changes']) checkScreen(screen({ states: [value, state({ [key]: value })] }));
    for (const key of ['key', 'invalid', 'text', 'banner', 'dialog', 'other']) checkScreen(change({ [key]: value }));
    checkScreen(change(value));
    checkScreen(steps(step({ screen: 'two' })), { screens: new Map([['two', value]]) });
  }
});

test('screen rules', () => {
  assert.deepEqual(found({}), ['match/shape match']);
  for (const match of ['items', '/a?b=1', '/a#b', '/a/*/b', '/a b', '/a:id', '/:1', '', 5, null]) assert.deepEqual(found({ match }), ['match/shape match'], String(match));
  for (const match of ['/', '/*', '/a/', '/orders/:id', '/orders/:id/*']) assert.deepEqual(found({ match }), [], match);

  assert.deepEqual(found(screen({ $schema: 1, screen: 'a b', title: ' ', description: '', skip: true, example: 'items' })), [
    'screen/shape $schema',
    'screen/shape screen',
    'screen/shape title',
    'screen/shape description',
    'screen/shape skip',
    'screen/shape example',
  ]);
  assert.deepEqual(found(screen({ roles: 'admin' })), ['roles/shape roles']);
  assert.deepEqual(found(screen({ roles: ['admin', '', 'admin'] })), ['roles/shape roles[1]', 'roles/shape roles[2]']);
  assert.deepEqual(found(screen({ meta: [] })), ['meta/shape meta']);
});

test('an unknown key is a problem in each closed object, but not in "meta"', () => {
  assert.deepEqual(found(screen({ owner: 'x', meta: { owner: 'x' } })), ['key/unknown owner']);
  assert.deepEqual(found(screen({ revision: '3f9c2ab' })), ['key/unknown revision'], 'decision 007 removed it');
  assert.deepEqual(found(part({ selctor: 'x' })), ['key/unknown annotations.add.selctor']);
  assert.deepEqual(found(part({ permission: { rule: 'x', 'a.b': 1 } })), ['key/unknown annotations.add.permission["a.b"]']);
  assert.deepEqual(found(screen({ tours: [tour({ x: 1 })] })), ['key/unknown tours[0].x']);
  assert.deepEqual(found(steps(step({ x: 1 }))), ['key/unknown tours[0].steps[0].x']);
  assert.deepEqual(found(screen({ states: [state({ x: 1 })] })), ['key/unknown states[0].x']);
  assert.deepEqual(found(change({ key: 'add', banner: { tone: 'info', text: 'x', x: 1 } })), ['key/unknown states[0].changes[0].banner.x']);
  assert.deepEqual(found(change({ dialog: { title: 'x', text: 'x', x: 1 } })), ['key/unknown states[0].changes[0].dialog.x']);
});

test('annotation rules', () => {
  assert.deepEqual(found(screen({ annotations: [] })), ['annotation/shape annotations']);
  assert.deepEqual(found(screen({ annotations: { add: null } })), ['annotation/shape annotations.add']);
  assert.deepEqual(found(screen({ annotations: { add: {} } })), ['annotation/shape annotations.add.selector', 'annotation/shape annotations.add.does']);
  assert.deepEqual(found(part({ does: ' ', opens: '', skip: true })), ['annotation/shape annotations.add.does', 'annotation/shape annotations.add.opens', 'annotation/shape annotations.add.skip']);
  assert.deepEqual(found(screen({ annotations: { 'a.b': PART } })), ['annotation/name annotations["a.b"]']);
  assert.deepEqual(found(part({ status: 'done' })), ['status/value annotations.add.status']);
});

test('selector rules', () => {
  const at = 'annotations.add.selector';
  assert.deepEqual(found(part({ selector: 'role=button[name=Go]' })), [`selector/syntax ${at}`]);
  assert.deepEqual(found(part({ selector: 'role=button[name="Go (now"]' })), []);

  for (const selector of ['[data-x="a"', 'li:not(.a', '[a="b]', 'a)', '[a)']) assert.deepEqual(found(part({ selector })), [`selector/balance ${at}`], selector);
  for (const selector of ['[a="]"]', "[a='(']", '.a\\(b', 'li:not([a])', '##bad']) assert.deepEqual(found(part({ selector })), [], selector);
});

test('permission rules', () => {
  const at = 'annotations.add.permission';
  const permission = (value, extra) => found({ ...part({ permission: value }), ...extra });

  assert.deepEqual(permission(null), [`permission/shape ${at}`]);
  assert.deepEqual(permission({}), [`permission/shape ${at}`]);
  assert.deepEqual(permission({ rule: '' }), [`permission/shape ${at}.rule`]);
  assert.deepEqual(permission({ roles: {} }), [`permission/shape ${at}.roles`]);
  assert.deepEqual(permission({ roles: { admin: 'maybe' } }), [`roles/value ${at}.roles.admin`]);
  assert.deepEqual(permission({ rule: 'x', status: 'x', evidence: 'a.js:1' }), [`status/value ${at}.status`, `evidence/format ${at}.evidence`]);

  assert.deepEqual(permission({ roles: { admin: 'allowed' } }), [], 'no list of roles');
  assert.deepEqual(permission({ roles: { admin: 'allowed' } }, { roles: ['viewer'] }), [`roles/unknown ${at}.roles.admin`]);
});

test('evidence rules', () => {
  const at = 'annotations.add.evidence';
  for (const entry of ['a.js', 'a.js:0', '/a.js:1', 'C:\\a.js:1', 'a.js:1-', 'https://x.example/a:1', 5]) assert.deepEqual(found(part({ evidence: [entry] })), [`evidence/format ${at}[0]`], String(entry));
  assert.deepEqual(found(part({ evidence: ['a.js:1', 'my dir/a.js:2-3', 'a.js:1'] })), [`evidence/format ${at}[2]`]);

  assert.deepEqual(found(part({ status: 'verified' })), [`evidence/missing ${at}`]);
  assert.deepEqual(found(part({ status: 'verified', evidence: ['a.js:1'] })), []);
  assert.deepEqual(found(screen({ states: [state({ status: 'verified', evidence: [] })] })), ['evidence/missing states[0].evidence']);
});

test('more than 12 annotations is a warning', () => {
  const many = (n) => screen({ annotations: Object.fromEntries(Array.from({ length: n }, (_, i) => [`a${i}`, PART])) });
  assert.deepEqual(found(many(12)), []);
  assert.deepEqual(checkScreen(many(13)).map((p) => [p.rule, p.severity]), [['count/max', 'warn']]);
});

test('"match" and "example" can have a hash route: one "#", then a path', () => {
  const good = ['/#/', '/#/budget', '/#/budget/', '/#/orders/:id', '/#/*', '/app#/settings/*', '/app/#/a', '/*#/a', '/shops/:shop#/orders/:id/*'];
  for (const match of good) assert.deepEqual(found({ match }), [], match);

  const bad = ['/#budget', '/#', '#/budget', '/a#/b#/c', '/##/a', '/#/a?x', '/a?x#/b', '/#/a b', '/#/a/*/b', '/#/a:id', '/#/:1', '/#//a', '/a/*/#/b', '/a#/b#'];
  for (const match of bad) assert.deepEqual(found({ match }), ['match/shape match'], match);

  for (const example of ['/#/budget', '/#/orders/1042', '/app?x=1#/orders/1042?tab=2', '/app/#/']) assert.deepEqual(found(screen({ example })), [], example);
  for (const example of ['/#budget', '/#', '/a#/b#/c', '/#/a b', '#/budget']) assert.deepEqual(found(screen({ example })), ['screen/shape example'], example);
});

// The problems between files: "<name> <rule> <path>".
const between = (files) => checkRoutes(new Map(Object.entries(files))).map((p) => `${p.name} ${p.rule} ${p.path}`);
const other = (extra = {}) => screen({ annotations: { save: { selector: '#save', does: 'Saves.' } }, ...extra });

test('files with the same "match" are one page, without a problem', () => {
  assert.deepEqual(between({ a: screen(), b: other() }), []);
  assert.deepEqual(between({ a: screen(), b: screen({ annotations: { add: { ...PART, selector: '#other' } } }) }), [], 'a key is unique in its file only');
  assert.deepEqual(between({ a: screen({ match: '/orders/new' }), b: screen({ match: '/orders/:id' }) }), [], '2 different pages');
  assert.deepEqual(between({ a: screen({ tours: [tour()], states: [state()] }), b: other({ tours: [tour()], states: [state()] }) }), [], 'the same IDs');
});

test('route/match: 2 texts for the same pages are an error in both files', () => {
  assert.deepEqual(checkRoutes(new Map([['orders-item', { match: '/orders/:key' }], ['orders-list', { match: '/orders/:id' }]])), [
    {
      rule: 'route/match',
      severity: 'error',
      pointer: ['match'],
      path: 'match',
      message: '"/orders/:key" and "/orders/:id" (orders-list.json) match the same pages. Write the same text in both files.',
      name: 'orders-item',
      match: '/orders/:key',
    },
    {
      rule: 'route/match',
      severity: 'error',
      pointer: ['match'],
      path: 'match',
      message: '"/orders/:id" and "/orders/:key" (orders-item.json) match the same pages. Write the same text in both files.',
      name: 'orders-list',
      match: '/orders/:id',
    },
  ]);
  assert.deepEqual(between({ a: { match: '/orders' }, b: { match: '/orders/' } }), ['a route/match match', 'b route/match match']);
});

test('hash routes: a different hash part is a different page, a different parameter name is not', () => {
  const budget = screen({ match: '/#/budget', title: 'Budget' });
  const garage = other({ match: '/#/garage', title: 'Garage', roles: ['admin'] });
  assert.deepEqual(between({ budget, garage, shell: screen({ match: '/', title: 'Shell' }) }), [], '3 different pages');
  assert.deepEqual(between({ a: budget, b: other({ match: '/#/budget', title: 'Budget' }) }), [], 'the same page');
  assert.equal(pagesOf(new Map(Object.entries({ budget, garage, a: screen({ match: '/#/a/:x' }), b: screen({ match: '/#/a/:y/' }) }))).size, 3);

  assert.deepEqual(between({ a: { match: '/#/a/:x' }, b: { match: '/#/a/:y' } }), ['a route/match match', 'b route/match match']);
  assert.deepEqual(between({ a: { match: '/app#/a' }, b: { match: '/app/#/a/' } }), ['a route/match match', 'b route/match match']);
  assert.deepEqual(between({ a: budget, b: other({ match: '/#/budget', title: 'Money' }) }), ['a route/title title', 'b route/title title']);
});

test('tour steps on another hash route need "go", and steps on the same hash route do not', () => {
  const two = { match: '/#/garage', annotations: { shelf: PART } };
  const hash = (...list) => ({ ...steps(...list), match: '/#/budget' });

  const linked = hash(step({ go: 'link' }), step({ screen: 'two', key: 'shelf' }));
  assert.deepEqual(found(linked, { screens: new Map([['two', two]]) }), []);

  const noGo = hash(step(), step({ screen: 'two', key: 'shelf' }));
  assert.deepEqual(found(noGo, { screens: new Map([['two', two]]) }), ['tour/go-order tours[0].steps[0].go']);
  assert.deepEqual(found(noGo, { screens: new Map([['two', { ...two, match: '/#/budget' }]]) }), [], 'the same hash route');
  assert.deepEqual(found(noGo, { screens: new Map([['two', { ...two, match: '/' }]]) }), ['tour/go-order tours[0].steps[0].go'], 'the page without "#" is another page');
});

test('route/title and route/roles: different values of one page are a warning', () => {
  const titles = checkRoutes(new Map([['billing', other({ title: 'Billing' })], ['none', { match: '/items' }], ['users', screen({ title: 'Dashboard' })]]));
  assert.deepEqual(titles.map((p) => [p.name, p.rule, p.severity, p.path, p.message]), [
    ['billing', 'route/title', 'warn', 'title', 'The title is "Billing", but users.json has "Dashboard" for the same page. Keep one title.'],
    ['users', 'route/title', 'warn', 'title', 'The title is "Dashboard", but billing.json has "Billing" for the same page. Keep one title.'],
  ]);
  assert.deepEqual(between({ a: screen({ title: 'Items' }), b: other() }), [], 'a file without a title');

  const roles = checkRoutes(new Map([['a', screen({ roles: ['admin'] })], ['b', other({ roles: ['admin'] })], ['c', { match: '/items', roles: ['viewer'] }]]));
  assert.deepEqual(roles.map((p) => [p.name, p.rule, p.severity, p.path, p.message]), [
    ['a', 'route/roles', 'warn', 'roles', 'The "roles" are not the same as in c.json, for the same page.'],
    ['b', 'route/roles', 'warn', 'roles', 'The "roles" are not the same as in c.json, for the same page.'],
    ['c', 'route/roles', 'warn', 'roles', 'The "roles" are not the same as in a.json, for the same page.'],
  ]);
  assert.deepEqual(between({ a: screen({ roles: ['admin'] }), b: other() }), [], 'a file without roles');
});

test('route/selector: 2 files of a page with the same selector are a warning', () => {
  const save = (key) => ({ match: '/items', annotations: { [key]: { selector: '#save', does: 'Saves.' } } });
  const found = checkRoutes(new Map([['a', save('save')], ['b', save('store')]]));
  assert.deepEqual(found.map((p) => [p.name, p.rule, p.severity, p.path, p.message]), [
    ['a', 'route/selector', 'warn', 'annotations.save.selector', '"save" has the same selector as "store" in b.json. Inspect shows only one of them.'],
    ['b', 'route/selector', 'warn', 'annotations.store.selector', '"store" has the same selector as "save" in a.json. Inspect shows only one of them.'],
  ]);

  assert.deepEqual(between({ a: save('save'), b: { ...save('save'), match: '/other' } }), [], 'different pages');
  assert.deepEqual(between({ a: { match: '/items', annotations: { x: PART, y: PART } }, b: other() }), [], '2 parts of one file');
});

test('checkRoutes and pagesOf accept any JSON value', () => {
  const odd = [null, 5, 'text', [], {}, { toString: 1, valueOf: 1 }];
  for (const value of odd) {
    assert.deepEqual(between({ a: screen(), b: value }), []);
    assert.equal(pagesOf(new Map([['a', screen()], ['b', value], ['c', { match: value }], ['d', { match: value }]])).size, 1);
    for (const key of ['title', 'roles', 'annotations']) between({ a: screen({ [key]: value }), b: screen({ [key]: value }), c: screen({ annotations: { add: value } }) });
  }
});

test('each problem of checkTours gets a rule and a pointer', () => {
  assert.deepEqual(found(screen({ tours: {} })), ['tour/list tours']);
  assert.deepEqual(found(screen({ tours: null })), ['tour/list tours']);
  assert.deepEqual(found(screen({ tours: [null] })), ['tour/id tours[0].id', 'tour/title tours[0].title', 'tour/steps tours[0].steps']);
  assert.deepEqual(found(screen({ tours: [tour({ status: 'x', title: 'x'.repeat(41) })] })), ['tour/title tours[0].title', 'tour/status tours[0].status']);
  assert.deepEqual(found(steps({ key: 'add' })), ['tour/short tours[0].steps[0].short', 'tour/step-title tours[0].steps[0].title']);
  assert.deepEqual(found(steps(step(), step({ key: 'nope' }))), ['tour/step tours[0].steps[1].key']);
  assert.deepEqual(found(steps(step({ go: 'fly' }))), ['tour/go tours[0].steps[0].go']);
  assert.deepEqual(found(steps(step({ go: 'link', press: true }))), ['tour/go-press tours[0].steps[0].go', 'tour/go-order tours[0].steps[0].go']);
  assert.deepEqual(found(steps(step({ press: true }), step(), step({ press: true }))), ['tour/press-count tours[0].steps[2].press']);
});

test('tour problems go to the right entry when 2 tours have the same id', () => {
  const same = [tour(), tour({ steps: [step({ key: 'nope' })] }), tour({ title: '' })];
  assert.deepEqual(found(screen({ tours: same })), ['tour/duplicate tours[1].id', 'tour/step tours[1].steps[0].key', 'tour/duplicate tours[2].id', 'tour/title tours[2].title']);
});

test('a key from the file does not change the rule of a message', () => {
  assert.ok(found(steps(step({ key: 'short" is missing' }))).includes('tour/step tours[0].steps[0].key'));
  assert.ok(found(steps(step({ screen: 'x" is not an annotation in this file' }))).includes('tour/screen tours[0].steps[0].screen'));
});

test('tour steps on other pages use `name` and `screens`', () => {
  const spec = steps(step({ go: 'link' }), step({ screen: 'two', key: 'shelf' }));
  const screens = new Map([['two', { match: '/two', annotations: { shelf: PART } }]]);
  assert.deepEqual(found(spec, { screens }), []);
  assert.deepEqual(found(spec), ['tour/screen tours[0].steps[1].screen']);

  assert.deepEqual(found(steps(step({ screen: 'items' })), { name: 'items' }), []);
  assert.deepEqual(found(steps(step({ screen: 'items' }))), ['tour/screen tours[0].steps[0].screen']);
});

test('tour shapes that checkTours does not report', () => {
  assert.deepEqual(found(screen({ tours: [tour({ id: 'x'.repeat(65), title: `x${' '.repeat(40)}`, meta: 1 })] })), ['tour/id tours[0].id', 'tour/title tours[0].title', 'meta/shape tours[0].meta']);
  assert.deepEqual(found(steps(step({ screen: '', text: '', press: 'yes' }))), ['tour/step-screen tours[0].steps[0].screen', 'tour/step-text tours[0].steps[0].text', 'tour/press tours[0].steps[0].press']);
  assert.deepEqual(found(steps({ short: 'a', title: 'a' })), ['tour/step tours[0].steps[0].key', 'tour/step-key tours[0].steps[0].key']);
});

test('each problem of checkStates gets a rule and a pointer', () => {
  assert.deepEqual(found(screen({ states: 'x' })), ['state/list states']);
  assert.deepEqual(found(screen({ states: [{}] })), ['state/id states[0].id', 'state/group states[0].group', 'state/title states[0].title', 'state/when states[0].when', 'state/changes states[0].changes']);
  assert.deepEqual(found(screen({ states: [state(), state({ status: 'x' })] })), ['state/duplicate states[1].id', 'state/status states[1].status']);

  const at = 'states[0].changes[0]';
  assert.deepEqual(found(change('text')), [`state/no-change ${at}`]);
  assert.deepEqual(found(change({ key: 'add', hide: true, blink: true })), [`state/unknown-change ${at}.blink`]);
  assert.deepEqual(found(change({ hide: true })), [`state/key ${at}.key`]);
  assert.deepEqual(found(change({ key: 'nope', hide: true })), [`state/part ${at}.key`]);
  assert.deepEqual(found(change({ key: 'add', banner: { tone: 'red', text: 'x' } })), [`state/banner ${at}.banner`]);
  assert.deepEqual(found(change({ dialog: { title: 'x' } })), [`state/dialog ${at}.dialog`]);
});

test('state shapes that checkStates does not report', () => {
  const at = 'states[0].changes[0]';
  assert.deepEqual(found(screen({ states: [state({ group: ['errors'] })] })), ['state/group states[0].group']);
  assert.deepEqual(found(screen({ states: [state({ evidence: ['x'], meta: null })] })), ['evidence/format states[0].evidence[0]', 'meta/shape states[0].meta']);
  assert.deepEqual(found(change({ key: 'add', hide: false, text: '' })), [`state/flag ${at}.hide`, `state/text ${at}.text`]);
  assert.deepEqual(found(change({ key: 5, dialog: { title: 'x', text: 'x' } })), [`state/key ${at}.key`]);
});

test('a text of emojis that is too long for the bar only is a units problem', () => {
  assert.deepEqual(found(screen({ tours: [tour({ title: '🙂'.repeat(21) })], states: [state({ title: '🙂'.repeat(21) })] })), ['tour/units tours[0].title', 'state/units states[0].title']);
  assert.deepEqual(found(screen({ tours: [tour({ title: '🙂'.repeat(41) })] })), ['tour/title tours[0].title']);
});

const TEXT = `{
  "match": "/items",
  "annotations": {
    "a\\"}b": { "does": "x ] } \\\\" },
    "add": { "selector": "#add",
      "evidence": [ "a.js:1", [1, {"k": 2}],
        "b.js:2" ] }
  },
  "empty": [], "n": -1.5e3, "last": { "deep": true }
}`;

test('locate: the key of a member, the value of a list entry, the value of the root', () => {
  assert.deepEqual(locate(TEXT, []), { line: 1, column: 1 });
  assert.deepEqual(locate(' \n  [1]', []), { line: 2, column: 3 });
  assert.deepEqual(locate(TEXT, ['match']), { line: 2, column: 3 });
  assert.deepEqual(locate(TEXT, ['annotations', 'a"}b', 'does']), { line: 4, column: 16 });
  assert.deepEqual(locate(TEXT, ['annotations', 'add', 'evidence', 0]), { line: 6, column: 21 });
  assert.deepEqual(locate(TEXT, ['annotations', 'add', 'evidence', 1, 1, 'k']), { line: 6, column: 36 });
  assert.deepEqual(locate(TEXT, ['annotations', 'add', 'evidence', 2]), { line: 7, column: 9 });
  assert.deepEqual(locate(TEXT, ['last', 'deep']), { line: 9, column: 39 });
});

test('locate: a pointer that does not exist gives the deepest parent', () => {
  assert.deepEqual(locate(TEXT, ['nope']), { line: 1, column: 1 });
  assert.deepEqual(locate(TEXT, ['annotations', 'add', 'does']), { line: 5, column: 5 });
  assert.deepEqual(locate(TEXT, ['annotations', 'add', 'evidence', 9]), { line: 6, column: 7 });
  assert.deepEqual(locate(TEXT, ['empty', 0]), { line: 9, column: 3 });
  assert.deepEqual(locate(TEXT, ['match', 'x', 'y']), { line: 2, column: 3 });
});

test('locate: line ends, escapes, equal keys, deep data', () => {
  assert.deepEqual(locate('{\r\n"a": 1,\r\n "b": 2}', ['b']), { line: 3, column: 2 });
  assert.deepEqual(locate('{"\\u0061b": 1}', ['ab']), { line: 1, column: 2 });
  assert.deepEqual(locate('{"a": {"x": 1},\n"a": {"y": 1}}', ['a', 'y']), { line: 2, column: 7 }, 'JSON.parse keeps the last key');

  const deep = `{"deep": ${'['.repeat(5000)}${']'.repeat(5000)},\n"b": 1}`;
  JSON.parse(deep);
  assert.deepEqual(locate(deep, ['b']), { line: 2, column: 1 });
  for (const text of ['null', '"a"', '5', '[]', '{}', '']) locate(text, ['a', 0]);
});
