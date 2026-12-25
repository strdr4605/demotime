import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backFrom, checkTours, isPageLink, isPressEvent, isSafeTab, isSelectedTab, pickJob, resumeAt, sendOpen, sharedKeys } from '../src/onboarding.js';

const ANN = { 'tab-a': { does: 'Shows A.' }, field: { does: 'Picks a value.' }, next: { does: 'Saves.' } };
const spec = (tours) => ({ screen: 'demo', annotations: ANN, tours });
const step = (key, extra = {}) => ({ key, short: key.slice(0, 12), title: `Use ${key}`, ...extra });
const messages = (result) => result.problems.map((p) => [p.tour, p.message].filter(Boolean).join(': '));

// For the tours across pages.
const PAGE_TWO = { screen: 'two', title: 'Step two', annotations: { shelf: { does: 'Picks the shelf.' }, review: { does: 'Opens the review.' } } };
const PAGE_THREE = { screen: 'three', annotations: { confirm: { does: 'Confirms.' } } };
const SCREENS = new Map([
  ['two', PAGE_TWO],
  ['three', PAGE_THREE],
]);
const crossing = (steps) => spec([{ id: 'send', title: 'Send', steps }]);
const WIZARD = [
  step('field'),
  step('next', { go: 'send' }),
  step('shelf', { screen: 'two' }),
  step('review', { screen: 'two', go: 'link' }),
  step('confirm', { screen: 'three' }),
];

test('a good tour: text falls back to the annotation, press marks the tab', () => {
  const { tours, problems } = checkTours(
    spec([{ id: 'job-a', title: 'Do A', status: 'verified', steps: [step('tab-a', { press: true }), step('field', { text: 'Own text.' }), step('next')] }]),
  );
  assert.deepEqual(problems, []);
  assert.deepEqual(tours[0], {
    uid: 'demo:job-a',
    screen: 'demo',
    id: 'job-a',
    title: 'Do A',
    draft: false,
    tab: 0,
    steps: [
      { key: 'tab-a', screen: 'demo', short: 'tab-a', title: 'Use tab-a', text: 'Shows A.', press: true, go: null, known: true },
      { key: 'field', screen: 'demo', short: 'field', title: 'Use field', text: 'Own text.', press: false, go: null, known: true },
      { key: 'next', screen: 'demo', short: 'next', title: 'Use next', text: 'Saves.', press: false, go: null, known: true },
    ],
    pages: [{ screen: 'demo', title: 'demo' }],
  });
});

test('no tours list: no tours and no problems; a tour without status verified is a draft', () => {
  assert.deepEqual(checkTours({ screen: 'demo', annotations: ANN }), { tours: [], problems: [] });
  const { tours } = checkTours(spec([{ id: 'x', title: 'X', steps: [step('field')] }]));
  assert.equal(tours[0].draft, true);
  assert.equal(tours[0].tab, -1);
});

test('unknown key: reported, the step stays and is marked unknown', () => {
  const result = checkTours(spec([{ id: 'job-a', title: 'Do A', steps: [step('field'), step('gone')] }]));
  assert.deepEqual(messages(result), ['job-a: step 2: "gone" is not an annotation in this file']);
  assert.equal(result.tours[0].steps[1].known, false);
  assert.equal(result.tours[0].steps[1].text, '');
});

test('press on more than 1 step is reported, the first one is the tab', () => {
  const result = checkTours(spec([{ id: 'job-a', title: 'Do A', steps: [step('tab-a', { press: true }), step('field', { press: true })] }]));
  assert.deepEqual(messages(result), ['job-a: "press" is on more than 1 step']);
  assert.equal(result.tours[0].tab, 0);
});

test('labels: short over 12, title over 60, missing title', () => {
  const result = checkTours(
    spec([
      { id: 'job-a', title: 'Do A', steps: [step('field', { short: 'Much too long label', title: 'x'.repeat(61) })] },
      { id: 'job-b', steps: [step('next')] },
    ]),
  );
  assert.deepEqual(messages(result), [
    'job-a: step 1: "short" is longer than 12 characters',
    'job-a: step 1: "title" is longer than 60 characters',
    'job-b: "title" is missing',
  ]);
  assert.equal(result.tours[1].title, 'Job b');
});

test('duplicate id and bad id are reported, each tour still gets its own uid', () => {
  const result = checkTours(
    spec([
      { id: 'job-a', title: 'One', steps: [step('field')] },
      { id: 'job-a', title: 'Two', steps: [step('next')] },
      { id: 'bad id!', title: 'Three', steps: [step('next')] },
    ]),
  );
  assert.deepEqual(messages(result), ['job-a: "id" is used twice', 'tour-3: "id" must use letters, digits and "-" only']);
  assert.deepEqual(result.tours.map((t) => t.uid), ['demo:job-a', 'demo:job-a#2', 'demo:tour-3']);
});

test('empty steps: reported and left out; a tours value that is not a list is reported', () => {
  const result = checkTours(spec([{ id: 'job-a', title: 'Do A', steps: [] }]));
  assert.deepEqual(messages(result), ['job-a: "steps" is empty']);
  assert.deepEqual(result.tours, []);
  assert.deepEqual(messages(checkTours(spec({ id: 'x' }))), ['"tours" must be a list']);
});

test('sharedKeys: the keys that several tours use', () => {
  const { tours } = checkTours(
    spec([
      { id: 'a', title: 'A', steps: [step('tab-a', { press: true }), step('next')] },
      { id: 'b', title: 'B', steps: [step('field'), step('next')] },
    ]),
  );
  assert.deepEqual([...sharedKeys(tours)], ['demo|next']);
});

test('pickJob: the open tab wins, then most own steps on screen, then the first', () => {
  assert.equal(pickJob([{ selected: false, own: 3 }, { selected: true, own: 0 }]), 1);
  assert.equal(pickJob([{ selected: false, own: 1 }, { selected: false, own: 2 }, { selected: false, own: 2 }]), 1);
  assert.equal(pickJob([{ selected: false, own: 0 }, { selected: false, own: 0 }]), 0);
});

test('isSelectedTab: aria-selected, active on the tab, or active on its li', () => {
  assert.equal(isSelectedTab(el({ attrs: { 'aria-selected': 'true' } })), true);
  assert.equal(isSelectedTab(el({ classes: ['active'] })), true);
  assert.equal(isSelectedTab(el({ li: ['active'] })), true);
  assert.equal(isSelectedTab(el()), false);
});

test('isSafeTab: only a tab that stays on the page', () => {
  assert.equal(isSafeTab(el({ attrs: { href: '#new-item' } })), true);
  assert.equal(isSafeTab(el()), true);
  assert.equal(isSafeTab(el({ attrs: { href: 'javascript:void(0)' } })), true);
  assert.equal(isSafeTab(el({ tag: 'button' })), false);
  assert.equal(isSafeTab(el({ tag: 'button', attrs: { type: 'button' } })), true);
  assert.equal(isSafeTab(el({ tag: 'input', attrs: { type: 'submit' } })), false);
  assert.equal(isSafeTab(el({ tag: 'span', inLink: 'other.html' })), false);
  assert.equal(isSafeTab(el({ tag: 'span', inLink: '#x' })), true);
  assert.equal(isSafeTab(el({ tag: 'span' })), true);
  assert.equal(isSafeTab(el({ tag: 'a', attrs: {} })), true);
  assert.equal(isSafeTab(el({ attrs: { href: '/manage-permissions' } })), false);
  assert.equal(isSafeTab(el({ attrs: { href: '#x' }, inTabs: false })), false);
  assert.equal(isSafeTab(el({ attrs: { role: 'tab', href: '#x' }, inTabs: false })), true);
});

test('isPressEvent: only an event from the pressed element passes', () => {
  const pressed = {};
  const other = {};
  assert.equal(isPressEvent(null, { composedPath: () => [pressed] }), false);
  assert.equal(isPressEvent(pressed, { composedPath: () => [other] }), false);
  assert.equal(isPressEvent(pressed, { composedPath: () => [other, pressed] }), true);
});

// --- Tours across pages

test('a tour across pages: each step knows its page; the pages and their titles in order', () => {
  const { tours, problems } = checkTours(crossing(WIZARD), SCREENS);
  assert.deepEqual(problems, []);
  const [t] = tours;
  assert.deepEqual(
    t.steps.map((s) => [s.screen, s.go]),
    [
      ['demo', null],
      ['demo', 'send'],
      ['two', null],
      ['two', 'link'],
      ['three', null],
    ],
  );
  assert.equal(t.steps[2].text, 'Picks the shelf.');
  assert.deepEqual(t.pages, [
    { screen: 'demo', title: 'demo' },
    { screen: 'two', title: 'Step two' },
    { screen: 'three', title: 'three' },
  ]);
});

test('checks across files: unknown screen, key of another screen, bad go, go with press, page changes', () => {
  const result = checkTours(
    crossing([
      step('field'),
      step('shelf', { screen: 'two' }),
      step('nope', { screen: 'two', go: 'link' }),
      step('confirm', { screen: 'four' }),
      step('next', { go: 'jump' }),
      step('field', { go: 'send', press: true }),
    ]),
    SCREENS,
  );
  assert.deepEqual(messages(result), [
    'send: step 3: "nope" is not an annotation of screen "two"',
    'send: step 4: screen "four" has no file',
    'send: step 5: "go" must be "link" or "send"',
    'send: step 6: "go" and "press" cannot be on the same step',
    'send: step 1: the next step is on another page, so this step needs "go"',
    'send: step 4: the next step is on another page, so this step needs "go"',
    'send: step 6: "go" needs the next step on another page',
  ]);
});

test('without the other files, a step on another page is reported', () => {
  assert.deepEqual(messages(checkTours(crossing([step('field', { go: 'link' }), step('shelf', { screen: 'two' })]))), [
    'send: step 2: screen "two" has no file',
  ]);
});

test('files of one page: a step to a sibling file needs no "go", and "go" to it is the problem', () => {
  const screens = new Map([
    ['demo-list', { screen: 'demo-list', match: '/demo', annotations: { shelf: { does: 'Picks the shelf.' } } }],
    ['two', { ...PAGE_TWO, match: '/two' }],
  ]);
  const tour = (steps) => ({ ...crossing(steps), match: '/demo' });
  const inSibling = step('shelf', { screen: 'demo-list' });
  assert.deepEqual(messages(checkTours(tour([step('field'), inSibling, step('next')]), screens)), []);
  assert.deepEqual(messages(checkTours(tour([step('field', { go: 'link' }), inSibling]), screens)), [
    'send: step 1: "go" needs the next step on another page',
  ]);
  assert.deepEqual(messages(checkTours(tour([step('field'), inSibling, step('review', { screen: 'two' })]), screens)), [
    'send: step 2: the next step is on another page, so this step needs "go"',
  ]);
});

test('files of one page: one page entry; its title comes from the file, else a sibling, else the name', () => {
  const pages = (title, siblingTitle) => {
    const sibling = { screen: 'demo-list', title: siblingTitle, match: '/demo', annotations: { shelf: { does: 'Picks the shelf.' } } };
    const own = { ...crossing([step('field'), step('shelf', { screen: 'demo-list' }), step('next')]), title, match: '/demo' };
    return checkTours(own, new Map([['demo', own], ['demo-list', sibling]])).tours[0].pages;
  };
  assert.deepEqual(pages('Own', 'Sibling'), [{ screen: 'demo', title: 'Own' }]);
  assert.deepEqual(pages(undefined, 'Sibling'), [{ screen: 'demo', title: 'Sibling' }]);
  assert.deepEqual(pages(undefined, undefined), [{ screen: 'demo', title: 'demo' }]);
});

test('sharedKeys: keys are counted per page', () => {
  const { tours } = checkTours(
    spec([
      { id: 'a', title: 'A', steps: [step('next', { go: 'link' }), step('review', { screen: 'two' })] },
      { id: 'b', title: 'B', steps: [step('field', { go: 'link' }), step('review', { screen: 'two' })] },
    ]),
    SCREENS,
  );
  assert.deepEqual([...sharedKeys(tours)], ['two|review']);
});

test('resumeAt: the next page goes on; the page that was left came back; any other page ends the tour', () => {
  const [t] = checkTours(crossing(WIZARD), SCREENS).tours;
  const saved = { uid: t.uid, i: 2, from: 'demo' };
  assert.deepEqual(resumeAt(saved, t, ['two']), { i: 2, again: false });
  assert.deepEqual(resumeAt(saved, t, ['demo']), { i: 1, again: true });
  assert.equal(resumeAt(saved, t, ['three']), null);
  assert.equal(resumeAt(saved, null, ['two']), null);
  assert.equal(resumeAt({ uid: t.uid, i: 9, from: 'demo' }, t, ['two']), null);
  assert.equal(resumeAt(null, t, ['two']), null);
  // A reload keeps the step: the step's page is this page.
  assert.deepEqual(resumeAt({ uid: t.uid, i: 3, from: 'two' }, t, ['two']), { i: 3, again: false });
});

test('backFrom: the step before on this page, the browser back after a link, nothing after a sent form', () => {
  const [t] = checkTours(crossing(WIZARD), SCREENS).tours;
  assert.equal(backFrom(t, 0, ['demo'], []), 'none');
  assert.equal(backFrom(t, 1, ['demo'], []), 'step');
  assert.equal(backFrom(t, 2, ['two'], ['demo']), 'none');
  assert.equal(backFrom(t, 4, ['three'], ['two']), 'history');
  assert.equal(backFrom(t, 4, ['three'], []), 'none');
});

test('isPageLink: a plain link to another page, in this tab', () => {
  assert.equal(isPageLink(el({ attrs: { href: '/wiz/three' } })), true);
  assert.equal(isPageLink(el({ attrs: { href: 'step3.html?x=1', target: '_self' } })), true);
  assert.equal(isPageLink(el({ attrs: { href: '#pane' } })), false);
  assert.equal(isPageLink(el({ attrs: { href: 'javascript:void(0)' } })), false);
  assert.equal(isPageLink(el({ attrs: { href: '/x', target: '_blank' } })), false);
  assert.equal(isPageLink(el({ tag: 'button' })), false);
  assert.equal(isPageLink(el()), false);
});

test('isPageLink: only http(s) links to this site, not hidden scripts, downloads or other targets', () => {
  const link = (attrs) => isPageLink(el({ attrs: { baseURI: 'https://app.test/a/b', ...attrs } }));
  assert.equal(link({ href: 'java\tscript:alert(1)' }), false);
  assert.equal(link({ href: '\u0001javascript:alert(1)' }), false);
  assert.equal(link({ href: ' JavaScript:alert(1)' }), false);
  assert.equal(link({ href: 'mailto:a@b.c' }), false);
  assert.equal(link({ href: 'tel:123' }), false);
  assert.equal(link({ href: 'data:text/html,hi' }), false);
  assert.equal(link({ href: 'https://other.test/x' }), false);
  assert.equal(link({ href: 'http://app.test/x' }), false);
  assert.equal(link({ href: '/x', download: '' }), false);
  assert.equal(link({ href: '/x', target: '_SELF' }), true);
  assert.equal(link({ href: '/x', target: '_Blank' }), false);
  assert.equal(link({ href: '' }), false);
  assert.equal(link({ href: '#top' }), false);
  assert.equal(link({ href: 'https://app.test/x' }), true);
  assert.equal(link({ href: 'c?x=1' }), true);
  assert.equal(link({ href: 'http://[bad' }), false);
});

test('sendOpen: the guard steps aside only for a running tour, in demo mode, at a send step on this page', () => {
  const t = { screen: 'a', steps: [{ screen: 'a', go: 'send' }, { screen: 'b', go: 'send' }, { screen: 'a', go: 'link' }, { go: 'send' }] };
  assert.equal(sendOpen(t, 0, true, ['a']), true);
  assert.equal(sendOpen(t, 0, false, ['a']), false);
  assert.equal(sendOpen(t, 1, true, ['a']), false);
  assert.equal(sendOpen(t, 1, true, ['a', 'b']), true);
  assert.equal(sendOpen(t, 2, true, ['a']), false);
  assert.equal(sendOpen(t, 3, true, ['a']), true);
  assert.equal(sendOpen(t, 3, true, ['b']), false);
  assert.equal(sendOpen(t, null, true, ['a']), false);
  assert.equal(sendOpen(null, 0, true, ['a']), false);
  assert.equal(sendOpen(t, 9, true, ['a']), false);
});

// A stand-in for a DOM element: enough for the tab checks. `inLink` is the href of an <a> around it.
function el({ tag = 'a', attrs = {}, inTabs = true, classes = [], li = [], inLink = null } = {}) {
  const self = {
    localName: tag,
    getAttribute: (name) => attrs[name] ?? null,
    hasAttribute: (name) => name in attrs,
    baseURI: attrs.baseURI,
    classList: { contains: (c) => classes.includes(c) },
    closest: (selector) => {
      if (selector === 'li') return { classList: { contains: (c) => li.includes(c) } };
      if (selector.startsWith('a[href]')) {
        if (tag === 'a' && !('href' in attrs)) return null;
        if (['a', 'button', 'input', 'select', 'textarea', 'label', 'summary'].includes(tag)) return self;
        return inLink === null ? null : { localName: 'a', getAttribute: () => inLink };
      }
      return inTabs ? {} : null;
    },
  };
  return self;
}
