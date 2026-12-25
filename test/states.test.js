import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GROUPS, checkStates, numberErrors, onPage } from '../src/states.js';

const ANN = { amount: { does: 'The amount.' }, stock: { does: 'The stock.' }, method: { does: 'The method.' }, next: { does: 'Goes on.' } };
const spec = (states) => ({ screen: 'demo', annotations: ANN, states });
const state = (id, changes, extra = {}) => ({ id, group: 'errors', title: `Title ${id}`, when: `When ${id}.`, changes, ...extra });
const messages = (result) => result.problems.map((p) => [p.state, p.message].filter(Boolean).join(': '));

test('the groups, in list order', () => {
  assert.deepEqual(Object.keys(GROUPS), ['errors', 'empty', 'loading', 'notices', 'dialogs']);
  assert.deepEqual(Object.values(GROUPS).map((g) => g.name), ['Errors', 'Empty', 'Loading', 'Notices', 'Dialogs']);
});

test('a good state: its fields, a draft by default, evidence kept', () => {
  const { states, problems } = checkStates(spec([state('amount-over', [{ key: 'amount', invalid: true, message: 'Too much.' }], { evidence: ['a.js:3'] })]));
  assert.deepEqual(problems, []);
  assert.deepEqual(states[0], {
    id: 'amount-over',
    group: 'errors',
    title: 'Title amount-over',
    when: 'When amount-over.',
    draft: true,
    evidence: ['a.js:3'],
    changes: [{ key: 'amount', invalid: true, message: 'Too much.' }],
  });
  assert.equal(checkStates(spec([state('x', [{ key: 'stock', hide: true }], { status: 'verified' })])).states[0].draft, false);
});

test('no states list: none and no problems; a value that is not a list is reported', () => {
  assert.deepEqual(checkStates({ annotations: ANN }), { states: [], problems: [] });
  assert.deepEqual(messages(checkStates(spec({}))), ['"states" must be a list']);
});

test('unknown key, unknown group, unknown change, missing when, duplicate id', () => {
  const result = checkStates(
    spec([
      state('a', [{ key: 'nope', message: 'x' }, { key: 'amount', message: 'y' }]),
      state('b', [{ key: 'amount', glow: true }], { group: 'warnings' }),
      state('a', [{ key: 'stock', hide: true }], { when: '' }),
    ]),
  );
  assert.deepEqual(messages(result), [
    'a: change 1: "nope" is not an annotation in this file',
    'b: "group" must be errors, empty, loading, notices or dialogs',
    'b: change 1: unknown change "glow"',
    'a: "id" is used twice',
    'a: "when" is missing',
  ]);
  assert.deepEqual(
    result.states.map((s) => [s.id, s.changes.length]),
    [
      ['a', 1],
      ['a', 1],
    ],
  );
});

test('changes that need a part, banners, dialogs, long texts, no changes', () => {
  const result = checkStates(
    spec([
      state('d', [{ dialog: { title: 'Session ended', text: 'Sign in again.' } }], { group: 'dialogs' }),
      state('e', [{ message: 'No part.' }, { key: 'stock', banner: { tone: 'loud', text: 'x' } }, {}, { key: 'stock', show: true }]),
      state('f', [], { title: 'x'.repeat(41), when: 'y'.repeat(81), status: 'done' }),
      state('g', [{ dialog: { title: 'Only a title' } }], { group: 'dialogs' }),
    ]),
  );
  assert.deepEqual(messages(result), [
    'e: change 1: "key" is missing',
    'e: change 2: "banner" needs "tone" ("danger" or "info") and "text"',
    'e: change 3: no change given',
    'f: "title" is longer than 40 characters',
    'f: "when" is longer than 80 characters',
    'f: "status" must be "verified" or "needs-confirmation"',
    'f: "changes" is empty',
    'g: change 1: "dialog" needs "title" and "text"',
  ]);
  assert.deepEqual(
    result.states.map((s) => s.id),
    ['d', 'e'],
  );
  assert.deepEqual(result.states[0].changes, [{ key: null, dialog: { title: 'Session ended', text: 'Sign in again.' } }]);
  assert.deepEqual(result.states[1].changes, [{ key: 'stock', show: true }]);
});

test('numberErrors: page order by the highest part; a second state on a part waits; parts not on the page left out', () => {
  const { states } = checkStates(
    spec([
      state('required', [{ key: 'amount', invalid: true, message: 'Type an amount.' }]),
      state('over', [{ key: 'amount', message: 'Too much.' }]),
      state('stock', [{ key: 'stock', banner: { tone: 'danger', text: 'No stock.' } }]),
      state('closed', [{ key: 'method', invalid: true }, { key: 'next', disabled: true }]),
      state('tip', [{ key: 'stock', show: true }], { group: 'notices' }),
      state('off-page', [{ key: 'next', message: 'x' }]),
    ]),
  );
  const tops = new Map([
    ['stock', 40],
    ['amount', 200],
    ['method', 260],
  ]);
  assert.deepEqual(numberErrors(states, tops), [
    { id: 'stock', n: 1, anchor: 'stock', keys: ['stock'], waits: false },
    { id: 'required', n: 2, anchor: 'amount', keys: ['amount'], waits: false },
    { id: 'over', n: 3, anchor: 'amount', keys: ['amount'], waits: true },
    { id: 'closed', n: 4, anchor: 'method', keys: ['method'], waits: false },
  ]);
});

test('numberErrors with 2 files: one key can be 2 parts, and 2 keys can be one part', () => {
  const of = (file, s) => ({ ...s, file });
  const error = (id, key) => checkStates(spec([state(id, [{ key, message: 'x' }])])).states[0];
  const states = [of('a', error('one', 'amount')), of('b', error('two', 'amount')), of('b', error('three', 'stock'))];
  // The part of each file and key: "stock" of b is the same element as "amount" of a.
  const parts = { 'a|amount': 'field', 'b|amount': 'button', 'b|stock': 'field' };
  const tops = new Map([['field', 100], ['button', 20]]);
  assert.deepEqual(numberErrors(states, tops, (s, key) => parts[`${s.file}|${key}`]), [
    { id: 'two', n: 1, anchor: 'amount', keys: ['amount'], waits: false },
    { id: 'one', n: 2, anchor: 'amount', keys: ['amount'], waits: false },
    { id: 'three', n: 3, anchor: 'stock', keys: ['stock'], waits: true },
  ]);
});

test('onPage: a part the page hides is on the page only when the same state shows it', () => {
  const { states } = checkStates(
    spec([
      state('bad', [{ key: 'amount', message: 'x' }]),
      state('tip', [{ key: 'stock', show: true }, { key: 'method', message: 'y' }], { group: 'notices' }),
    ]),
  );
  const [bad, tip] = states;
  const entries = [
    { spec: undefined, key: 'amount', el: {}, status: 'hidden' },
    { spec: undefined, key: 'stock', el: {}, status: 'hidden' },
    { spec: undefined, key: 'method', el: {}, status: 'visible' },
    { spec: undefined, key: 'next', el: null, status: 'unresolved' },
  ];
  assert.equal(onPage(bad, 'amount', entries), false);
  assert.equal(onPage(tip, 'stock', entries), true);
  assert.equal(onPage(tip, 'method', entries), true);
  assert.equal(onPage(bad, 'next', entries), false);
  assert.equal(onPage(bad, 'nope', entries), false);
});
