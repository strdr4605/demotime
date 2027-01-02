// Browser check of bar.js through the proxy. Playwright is a devDependency. The test uses the installed Google Chrome.
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { after, before, test } from 'node:test';
import { createProxy } from '../src/proxy.js';
import { listen } from './fixture-server.js';

const FIXTURE = new URL('./fixture/', import.meta.url);

let upstream, target, proxy, browser, page;

before(async () => {
  const html = await readFile(new URL('page.html', FIXTURE));
  upstream = http.createServer((req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(html));
  target = await listen(upstream);
  proxy = createProxy({ target, specs: FIXTURE.pathname });

  // Installed Google Chrome: playwright-core downloads no browser.
  browser = await chromium.launch({ channel: 'chrome' });
  page = await browser.newPage();
  await page.goto(`${await listen(proxy)}/demo`);
  await page.locator('demotime-bar .pill').click();
  // The specs load after the page: wait for them, else the first test can see "no spec for /demo".
  await page.locator('demotime-bar .summary', { hasText: 'inspectable' }).waitFor();
});

after(async () => {
  await browser?.close();
  for (const server of [proxy, upstream]) server?.close();
});

test('one bar, specs filtered by path, statuses counted', async () => {
  assert.equal(await page.locator('demotime-bar').count(), 1);
  assert.equal(await text('.summary'), '4 inspectable · 1 on other tabs');
  assert.equal(await text('.unresolved summary'), '3 unresolved');
  assert.match(await text('.unresolved ul'), /broken-role role=button\[name=Go back\] \(invalid selector\).*missing #does-not-exist.*broken ##bad \(invalid selector\)/s);
  assert.equal(await page.locator('demotime-bar [data-mode="onboarding"]').getAttribute('aria-disabled'), 'true');
});

test('page CSS does not reach the bar, bar CSS does not reach the page', async () => {
  const bar = await page.evaluate(() => {
    const host = document.querySelector('demotime-bar');
    const pill = getComputedStyle(host.shadowRoot.querySelector('.pill'));
    return { position: getComputedStyle(host).position, font: pill.fontSize, color: pill.color };
  });
  assert.deepEqual(bar, { position: 'fixed', font: '13px', color: 'rgb(27, 31, 36)' });

  await inspect(true);
  const save = await page.evaluate(() => {
    const el = document.getElementById('save');
    return { style: el.getAttribute('style'), outline: getComputedStyle(el).outlineStyle, font: getComputedStyle(el).fontSize };
  });
  assert.deepEqual(save, { style: null, outline: 'none', font: '40px' });
  await inspect(false);
});

test('Inspect off: clicks and submit work', async () => {
  await page.click('#save');
  await page.click('[name=go]');
  assert.deepEqual(await log(), ['save', 'submit']);
});

test('Inspect on: hover shows card, click pins without action, Escape closes', async () => {
  await inspect(true);
  await page.hover('#save');
  assert.match(await text('.card'), /save.*Verified.*Saves the record.*viewer: denied.*admin: allowed.*users\.edit.*app\/perm\.py:12.*app\/views\.py:40/s);
  const overflow = await page.evaluate(() => {
    const card = document.querySelector('demotime-bar').shadowRoot.querySelector('.card');
    return card.scrollWidth - card.clientWidth;
  });
  assert.equal(overflow, 0, 'long evidence path must wrap');

  await page.click('#save');
  await page.click('[name=go]');
  await page.fill('[name=q]', 'x');
  await page.press('[name=q]', 'Enter');
  assert.deepEqual(await log(), []);
  assert.match(await text('.card'), /search.*Needs confirmation.*Pinned/s);

  await page.mouse.move(0, 0);
  assert.equal(await page.locator('demotime-bar .card').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('demotime-bar .card').isVisible(), false);
});

test('keyboard focus shows card, Enter pins, rtl card follows element', async () => {
  // The focus scroll moves another element under the resting mouse. That must not close the card.
  await page.hover('a[href="#one"]');
  await page.focus('#approve');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('demotime-bar .card').isVisible(), true);
  assert.match(await text('.card'), /approve/);

  await page.keyboard.press('Enter');
  assert.deepEqual(await log(), []);

  const pos = await page.evaluate(() => {
    const card = document.querySelector('demotime-bar').shadowRoot.querySelector('.card');
    return { dir: card.dir, card: card.getBoundingClientRect().right, el: document.getElementById('approve').getBoundingClientRect().right };
  });
  assert.equal(pos.dir, 'rtl');
  assert.ok(Math.abs(pos.card - pos.el) < 1, JSON.stringify(pos));
  await page.keyboard.press('Escape');
});

test('tab switch recounts, Inspect off restores clicks', async () => {
  await page.click('a[href="#two"]');
  // #save moves to the hidden pane, #export becomes inspectable.
  await page.hover('#export');
  assert.match(await text('.card'), /Exports a CSV file/);
  assert.equal(await text('.summary'), '4 inspectable · 1 on other tabs');

  await inspect(false);
  await page.click('#export');
  assert.deepEqual(await log(), ['export']);
});

test('route change without reload uses the spec of the new path', async () => {
  await page.click('a[href="#one"]');
  await route('/other');
  assert.equal(await text('.summary'), '1 inspectable');
  assert.equal(await page.locator('demotime-bar .unresolved').isVisible(), false);

  await route('/demo');
  assert.equal(await text('.summary'), '4 inspectable · 1 on other tabs');
});

test('role= selector finds a button without id by its accessible name', async () => {
  await inspect(true);
  await page.getByRole('button', { name: 'Go back' }).hover();
  assert.match(await text('.card'), /back.*Verified.*Goes to the previous page/s);
  await inspect(false);
});

// --- Bad spec files: the bar and the other files go on

const GOOD = { screen: 'good', match: '/x', annotations: { save: { selector: '#save', does: 'Saves the record.' } } };

test('a spec file whose root is not an object is left out, the other files show', async (t) => {
  const bad = { list: '[]', none: 'null', number: '7', text: '"x"', broken: '{' };
  const p = await openWith(t, { ...bad, good: GOOD }, '/x');
  assert.equal(await p.text('.summary'), '1 inspectable · a spec failed to load, see console');
  await p.hover('#save');
  assert.match(await p.text('.card'), /Saves the record/);
  assert.deepEqual(p.errors, []);
});

test('an annotation that is not an object is left out, the others of its file show', async (t) => {
  const annotations = { gone: null, list: [], text: 'x', save: GOOD.annotations.save };
  const p = await openWith(t, { bad: { screen: 'bad', match: '/x', annotations } }, '/x');
  assert.equal(await p.text('.summary'), '1 inspectable');
  assert.deepEqual(p.errors, []);
});

test('"roles" that is not a list: the card still opens', async (t) => {
  for (const roles of ['admin', { admin: true }, null, 3]) {
    const p = await openWith(t, { bad: { ...GOOD, roles } }, '/x');
    await p.hover('#save');
    assert.match(await p.text('.card'), /Saves the record/, JSON.stringify(roles));
    assert.deepEqual(p.errors, []);
  }
});

test('"match" that is a list or not text: the file is on no page, the other files show', async (t) => {
  const bad = (match) => ({ ...GOOD, match });
  const p = await openWith(t, { a: bad(['/x']), b: bad(7), c: bad(null), d: bad({}), good: GOOD }, '/x');
  assert.equal(await p.text('.summary'), '1 inspectable');
  assert.equal(await p.locator('.unresolved').isVisible(), false);
  assert.deepEqual(p.errors, []);
});

test('unknown top-level keys such as $schema are ignored', async (t) => {
  const p = await openWith(t, { good: { $schema: './spec.schema.json', extra: [null], ...GOOD } }, '/x');
  assert.equal(await p.text('.summary'), '1 inspectable');
  assert.deepEqual(p.errors, []);
});

test('bad values in annotations, tours and states of a file do not stop the other files', async (t) => {
  const bad = { screen: 7, match: '/x', annotations: null, tours: [null, { id: 'x', steps: [null] }], states: [null, { changes: [null] }] };
  const p = await openWith(t, { bad, good: GOOD }, '/x');
  assert.match(await p.text('.summary'), /^1 inspectable/);
  assert.deepEqual(p.errors, []);
});

test('Escape directly after the Evidence list opens: the late toggle event makes no error', async (t) => {
  const save = { selector: '#save', does: 'Saves.', evidence: ['app/views.py:40'] };
  const p = await openWith(t, { a: { screen: 'a', match: '/x', annotations: { save } } }, '/x');
  await p.hover('#save');
  await p.page.click('#save');

  // The browser sends the toggle event in a later task. Escape in the same task always comes before it.
  await p.locator('.card details').evaluate((details) => {
    const toggled = new Promise((done) => details.addEventListener('toggle', done));
    details.open = true;
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return toggled.then(() => {});
  });
  assert.equal(await p.locator('.card').isVisible(), false);
  assert.deepEqual(p.errors, []);
});

// --- Many spec files for one page

test('2 files with the same match both show; the pattern with fewer parameters wins', async (t) => {
  const files = {
    'item-a': { screen: 'item-a', match: '/items/:id', annotations: { save: { selector: '#save', does: 'Saves.' } } },
    'item-b': { screen: 'item-b', match: '/items/:id', annotations: { word: { selector: '[name=q]', does: 'Takes a word.' } } },
    'item-new': { screen: 'item-new', match: '/items/new', annotations: { go: { selector: '[name=go]', does: 'Searches.' } } },
  };
  const p = await openWith(t, files, '/items/42');
  assert.equal(await p.text('.summary'), '2 inspectable');
  await p.hover('#save');
  assert.match(await p.text('.card'), /Saves\./);
  // The card of #save covers the field. A pointer that goes there while the card still grows is on its way to
  // the card, and the card stays for 400 ms. Thus Escape closes the card first.
  await p.page.keyboard.press('Escape');
  await p.locator('.card').waitFor({ state: 'hidden' });
  await p.hover('[name=q]');
  await p.locator('.card', { hasText: 'Takes a word.' }).waitFor();
  assert.match(await p.text('.card'), /Takes a word\./);

  await route('/items/new', p.page);
  assert.equal(await p.text('.summary'), '1 inspectable');
  await route('/items/42/edit', p.page);
  assert.equal(await p.text('.summary'), 'no spec for /items/42/edit');
});

test('the same element in 2 files: Inspect shows the first file, the list names the other', async (t) => {
  const files = {
    a: { screen: 'a', match: '/x', annotations: { save: { selector: '#save', does: 'From file a.' } } },
    b: { screen: 'b', match: '/x', annotations: { store: { selector: 'button#save', does: 'From file b.' }, gone: { selector: '#gone', does: 'x' } } },
  };
  const p = await openWith(t, files, '/x');
  assert.equal(await p.text('.summary'), '1 inspectable');
  assert.deepEqual(await p.problems(), ['b.json gone #gone', 'b.json store is the same element as "save" in a.json']);
  await p.hover('#save');
  assert.match(await p.text('.card'), /From file a\./);
});

test('a tour step in the other file of the page needs no "go", and both parts are on screen', async (t) => {
  const steps = [
    { key: 'save', short: 'Save', title: 'Save it' },
    { key: 'approve', screen: 'b', short: 'Approve', title: 'Approve it' },
  ];
  const files = {
    a: { screen: 'a', match: '/x', annotations: { save: { selector: '#save', does: 'Saves.' } }, tours: [{ id: 'both', title: 'Both files', steps }] },
    b: { screen: 'b', match: '/x', annotations: { approve: { selector: '#approve', does: 'Approves.' } } },
  };
  const p = await openWith(t, files, '/x');
  assert.deepEqual(await p.problems(), []);
  await p.locator('[data-mode="onboarding"]').click();
  await p.page.waitForTimeout(700);
  assert.equal(await p.locator('.mid .pg').count(), 0);
  assert.deepEqual(await p.locator('.mid .step').evaluateAll((els) => els.map((el) => el.className)), ['step visible', 'step visible']);
});

test('All errors counts both files, also with the same key, and Normal gives the page back', async (t) => {
  const error = (id, message) => ({ id, group: 'errors', title: id, when: 'Always.', changes: [{ key: 'field', invalid: true, message }] });
  const file = (screen, selector, states) => ({ screen, match: '/x', annotations: { field: { selector, does: 'A part.' } }, states });
  const files = {
    a: file('a', '[name=q]', [error('q-empty', 'Type a word.')]),
    b: file('b', '#save', [error('save-off', 'Not now.')]),
    // The same element as in a.json: this error waits for the first one.
    c: file('c', 'input[name=q]', [error('q-long', 'Too long.')]),
  };
  const p = await openWith(t, files, '/x');
  const before = await p.page.evaluate(() => document.body.innerHTML);
  await p.locator('[data-mode="states"]').click();
  await p.page.waitForTimeout(700);
  assert.match(await p.text('.tog'), /^All errors ?3$/);

  await p.locator('.tog').click();
  await p.page.waitForTimeout(700);
  assert.deepEqual(await p.locator('.mk').allTextContents(), ['1', '2, 3']);
  for (const expected of ['2 of 3', '3 of 3']) {
    await p.locator('.fwd').click();
    await p.page.waitForTimeout(700);
    assert.equal(await p.text('.spos'), expected);
  }

  await p.locator('.sreset').click();
  await p.page.waitForTimeout(700);
  assert.equal(await p.page.evaluate(() => document.body.innerHTML), before);
});

// --- The name on the pill

test('the pill shows the icon, the name and the chevron by default', async (t) => {
  const p = await openCollapsed(t);
  await p.locator('.name').waitFor();
  assert.equal(await p.text('.name'), 'DemoTime');
  assert.equal(await p.locator('.pill').getAttribute('title'), null);
  await assertPill(p);
});

test('"iconOnly" hides the name: the accessible name stays, and a click opens and collapses the bar', async (t) => {
  const p = await openCollapsed(t, { iconOnly: true });
  await p.locator('.pill[title="DemoTime"]').waitFor();
  assert.equal(await p.locator('.name').isVisible(), false);
  await assertPill(p);

  await p.locator('.pill').click();
  await p.locator('.modes').waitFor();
  assert.equal(await p.locator('.pill').getAttribute('aria-expanded'), 'true');
  assert.equal(await p.locator('.name').isVisible(), false);

  await p.locator('.pill').click();
  await p.locator('.modes').waitFor({ state: 'hidden' });
  assert.equal(await p.locator('.pill').getAttribute('aria-expanded'), 'false');
});

test('the name does not show before the config arrives', async (t) => {
  for (const iconOnly of [false, true]) {
    let release;
    const released = new Promise((resolve) => (release = resolve));
    const p = await openCollapsed(t, { iconOnly, routes: { 'config.json': (r) => released.then(() => r.continue()) } });

    assert.equal(await p.locator('.name').count(), 1);
    assert.equal(await p.locator('.name').isVisible(), false);
    await assertPill(p);

    release();
    await p.locator(iconOnly ? '.pill[title="DemoTime"]' : '.name').waitFor();
    assert.equal(await p.locator('.name').isVisible(), !iconOnly);
  }
});

test('the name shows when config.json or screens.json fails', async (t) => {
  for (const file of ['config.json', 'screens.json']) {
    const p = await openCollapsed(t, { routes: { [file]: (r) => r.fulfill({ status: 500 }) } });
    await p.locator('.name').waitFor();
    assert.equal(await p.locator('.pill').getAttribute('title'), null, file);
  }
});

// --- Hash routes

test('2 hash screens: only the notes of the current hash route count, and a change of the hash switches them', async (t) => {
  const files = {
    budget: { screen: 'budget', match: '/#/budget', annotations: { save: { selector: '#save', does: 'Saves the budget.' }, go: { selector: '[name=go]', does: 'Searches.' } } },
    garage: { screen: 'garage', match: '/#/garage', annotations: { word: { selector: '[name=q]', does: 'Takes a car name.' }, lift: { selector: '#lift', does: 'Lifts the car.' } } },
  };
  const p = await openWith(t, files, '/#/budget');
  assert.equal(await p.text('.summary'), '2 inspectable');
  assert.equal(await p.locator('.unresolved').isVisible(), false);
  await p.hover('#save');
  assert.match(await p.text('.card'), /Saves the budget\./);
  await p.page.keyboard.press('Escape');

  // Only the hash changes: no page load, no pushState, no change of the DOM.
  await hash('#/garage', p);
  assert.equal(await p.text('.summary'), '1 inspectable');
  assert.deepEqual(await p.problems(), ['lift #lift']);

  // The query string of the hash route is not part of the route.
  await hash('#/budget?month=2', p);
  assert.equal(await p.text('.summary'), '2 inspectable');
  assert.equal(await p.locator('.unresolved').isVisible(), false);

  await hash('#/cars', p);
  assert.equal(await p.text('.summary'), 'no spec for /#/cars');
  await hash('#top', p);
  assert.equal(await p.text('.summary'), 'no spec for /');
  assert.deepEqual(p.errors, []);
});

test('a file without "#" shows on each hash route that has no file of its own', async (t) => {
  const files = {
    shell: { screen: 'shell', match: '/', annotations: { approve: { selector: '#approve', does: 'Approves.' } } },
    budget: { screen: 'budget', match: '/#/budget', annotations: { save: { selector: '#save', does: 'Saves.' }, go: { selector: '[name=go]', does: 'Searches.' } } },
  };
  const p = await openWith(t, files, '/#/cars');
  assert.equal(await p.text('.summary'), '1 inspectable');
  await hash('#/budget', p);
  assert.equal(await p.text('.summary'), '2 inspectable');
  await hash('', p);
  assert.equal(await p.text('.summary'), '1 inspectable');
  await p.page.goBack();
  await p.locator('.summary', { hasText: '2 inspectable' }).waitFor();
});

// --- Helpers

// A new page behind its own proxy, with the bar collapsed. `routes`: file name below /__demotime/ to a Playwright route handler.
async function openCollapsed(t, { iconOnly, routes = {} } = {}) {
  const own = createProxy({ target, specs: FIXTURE.pathname, iconOnly });
  const tab = await browser.newPage();
  t.after(async () => {
    await tab.close();
    own.close();
  });

  for (const [file, handler] of Object.entries(routes)) await tab.route(`**/__demotime/${file}`, handler);
  await tab.goto(`${await listen(own)}/demo`);

  const locator = (selector) => tab.locator(`demotime-bar ${selector}`);
  await locator('.pill').waitFor();
  return { page: tab, locator, text: (selector) => locator(selector).textContent() };
}

// The icon and the chevron show, and the button and the region have the accessible name "DemoTime".
async function assertPill(p) {
  assert.equal(await p.locator('.pill .mark').isVisible(), true);
  assert.equal(await p.locator('.pill .chev').isVisible(), true);
  assert.equal(await p.locator('.pill').getAttribute('aria-label'), 'DemoTime');
  for (const role of ['button', 'region']) assert.equal(await p.page.getByRole(role, { name: 'DemoTime', exact: true }).count(), 1, role);
}

// A new page behind its own proxy, with the bar open. `files`: file name (without .json) to spec, or to raw text.
async function openWith(t, files, pathname) {
  const specs = await mkdtemp(path.join(os.tmpdir(), 'demotime-bar-'));
  await mkdir(path.join(specs, 'screens'));
  for (const [name, spec] of Object.entries(files)) {
    await writeFile(path.join(specs, 'screens', `${name}.json`), typeof spec === 'string' ? spec : JSON.stringify(spec));
  }

  const own = createProxy({ target, specs });
  const tab = await browser.newPage();
  t.after(async () => {
    await tab.close();
    own.close();
    await rm(specs, { recursive: true });
  });

  const errors = [];
  tab.on('pageerror', (err) => errors.push(err.message));
  await tab.goto(`${await listen(own)}${pathname}`);
  await tab.locator('demotime-bar .pill').click();
  await tab.locator('demotime-bar .summary', { hasText: 'inspectable' }).waitFor();

  const locator = (selector) => tab.locator(`demotime-bar ${selector}`);
  const read = (l) => l.textContent().then((s) => s.replace(/\s+/g, ' ').trim());
  return {
    page: tab,
    errors,
    locator,
    text: (selector) => read(locator(selector)),
    problems: async () => Promise.all((await locator('.unresolved li').all()).map(read)),
    // With Inspect on.
    hover: async (selector) => {
      const button = locator('[data-mode="inspect"]');
      if ((await button.getAttribute('aria-checked')) !== 'true') await button.click();
      await tab.hover(selector);
    },
  };
}

// pushState plus a DOM change, as a single-page app router does.
async function route(to, tab = page) {
  await tab.evaluate((p) => {
    history.pushState(null, '', p);
    document.body.append(document.createElement('div'));
  }, to);
  await tab.evaluate(() => new Promise(requestAnimationFrame));
}

// A change of the hash only, as a click on a link of a hash router does. The bar checks the page in the next frame.
async function hash(to, p) {
  await p.page.evaluate((h) => (location.hash = h), to);
  await p.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

async function inspect(on) {
  const button = page.locator('demotime-bar [data-mode="inspect"]');
  if ((await button.getAttribute('aria-checked')) !== String(on)) await button.click();
}

function text(selector) {
  return page.locator(`demotime-bar ${selector}`).textContent().then((s) => s.replace(/\s+/g, ' ').trim());
}

function log() {
  return page.evaluate(() => log.splice(0));
}
