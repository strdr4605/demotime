// Browser check of the atom app (sandbox/APP-SPEC.md), through the proxy, once for each stack.
// Each stack must show the same parts and pass the same screen files.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { after, before, describe, test } from 'node:test';
import { checkTours } from '../src/onboarding.js';
import { createProxy } from '../src/proxy.js';
import { checkStates } from '../src/states.js';
import { listen } from './fixture-server.js';

const SANDBOX = new URL('../sandbox/', import.meta.url);
const SCREENS = ['items', 'items-new'];

// Each entry starts the app of one stack and gives back a server that is not listening yet.
const STACKS = {
  node: async () => (await import('../sandbox/node/server.js')).createApp(),
  react: async () => (await import('../sandbox/react/server.js')).createApp(),
};

let browser;

before(async () => {
  // Installed Google Chrome: playwright-core downloads no browser.
  browser = await chromium.launch({ channel: 'chrome' });
});

after(() => browser?.close());

test('all stacks have the same screen files, apart from the evidence', async () => {
  const [first, ...rest] = await Promise.all(Object.keys(STACKS).map(async (stack) => JSON.stringify(await specsOf(stack), withoutEvidence)));

  for (const other of rest) assert.equal(other, first);
});

for (const [stack, start] of Object.entries(STACKS)) {
  describe(`stack ${stack}`, () => {
    let app, proxy, base, page;

    before(async () => {
      app = await start();
      proxy = createProxy({ target: await listen(app), specs: new URL(`${stack}/.demotime`, SANDBOX).pathname });
      base = await listen(proxy);
      page = await browser.newPage();
    });

    after(async () => {
      await page?.close();
      for (const server of [proxy, app]) server?.close();
    });

    test('the screen files have no tour problems and no state problems', async () => {
      const specs = await specsOf(stack);
      const byName = new Map(specs.map((spec) => [spec.screen, spec]));

      for (const spec of specs) {
        assert.deepEqual(checkTours(spec, byName).problems, []);
        assert.deepEqual(checkStates(spec).problems, []);
      }
    });

    test('admin: each annotation of /items and /items/new finds its part', async () => {
      await open('/items', 'admin');
      assert.equal(await counts(), '7 inspectable · 2 on other tabs');
      assert.equal(await page.isHidden('demotime-bar .unresolved'), true);

      await open('/items/new', 'admin');
      assert.equal(await counts(), '2 inspectable · 1 on other tabs');
      assert.equal(await page.isHidden('demotime-bar .unresolved'), true);
    });

    test('admin: Save opens the modal, the modal saves, the list shows the new item', async () => {
      await open('/items/new', 'admin');
      await page.fill('#name', 'Delta');
      await page.click('#save');
      await page.click('#confirm-ok');
      await page.waitForURL(`${base}/items`);
      assert.match(await page.textContent('#items'), /Delta/);

      await page.click('[aria-label="Delete Delta"]');
      await page.locator('.item', { hasText: 'Delta' }).waitFor({ state: 'detached' });
    });

    test('the flag compact: a table for admin, cards for viewer', async () => {
      await open('/items', 'admin');
      assert.equal(await page.locator('table#items .item').count(), 3);

      await open('/items', 'viewer');
      assert.equal(await page.locator('ul#items .item').count(), 3);
    });

    test('viewer: no Add, no Delete, no New item link, and /items/new is denied', async () => {
      await open('/items', 'viewer');
      assert.equal(await page.isHidden('#add'), true);
      assert.equal(await page.isHidden('#nav-new'), true);
      assert.equal(await page.locator('.delete').count(), 0);

      await open('/items/new', 'viewer');
      assert.equal(await page.isVisible('#denied'), true);
      assert.equal(await page.locator('#name').count(), 0);
    });

    test('the states of /items: list, empty, error', async () => {
      const shown = async () => Promise.all(['#items', '#empty', '#error'].map((part) => page.isVisible(part)));

      await open('/items', 'admin');
      assert.deepEqual(await shown(), [true, false, false]);
      await open('/items?state=empty', 'admin');
      assert.deepEqual(await shown(), [false, true, false]);
      await open('/items?state=error', 'admin');
      assert.deepEqual(await shown(), [false, false, true]);
    });

    test('the sidebar closes, stays closed after a reload, and moves to the right with ?dir=rtl', async () => {
      const left = (part) => page.locator(part).evaluate((el) => el.getBoundingClientRect().left);

      await open('/items', 'admin');
      assert.ok((await left('#sidebar')) < (await left('#main')));
      await page.click('#sidebar-toggle');
      await page.reload();
      await page.locator('#main').waitFor();
      assert.equal(await page.isHidden('#sidebar'), true);
      await page.click('#sidebar-toggle');

      await open('/items?dir=rtl', 'admin');
      assert.ok((await left('#sidebar')) > (await left('#main')));
    });

    test('a link of the app drops ?state and ?dir, and Back gives them again', async () => {
      const dir = () => page.evaluate(() => document.documentElement.dir);

      await open('/items?state=error&dir=rtl', 'admin');
      assert.equal(await page.isVisible('#error'), true);
      assert.equal(await dir(), 'rtl');

      await page.click('#nav-items');
      await page.locator('#items .item').first().waitFor();
      assert.equal(page.url(), `${base}/items`);
      assert.equal(await page.isHidden('#error'), true);
      assert.equal(await dir(), 'ltr');

      await page.goBack();
      await page.locator('#error:not([hidden])').waitFor();
      assert.equal(await dir(), 'rtl');
    });

    test('an empty name: the modal closes, the field is empty, and the list gets no item', async () => {
      await open('/items/new', 'admin');
      await page.fill('#name', '   ');
      await page.click('#save');
      await page.click('#confirm-ok');
      await page.locator('#confirm:not([open])').waitFor({ state: 'attached' });
      await page.waitForFunction(() => document.querySelector('#name')?.value === '');
      assert.equal(page.url(), `${base}/items/new`);

      await open('/items', 'admin');
      assert.equal(await page.locator('.item').count(), 3);
    });

    test('the DOM of /items: a form around each Delete button, and no rows in a hidden table', async () => {
      await open('/items', 'admin');
      assert.equal(await page.getAttribute('.item form:has(.delete)', 'action'), '/items/1/delete');
      assert.equal(await page.getAttribute('.item form:has(.delete)', 'method'), 'post');

      await open('/items?state=empty', 'admin');
      assert.equal(await page.locator('#items').innerHTML(), '');

      await open('/items/new', 'admin');
      assert.equal(await page.getAttribute('#new-form', 'action'), '/items/new');
      assert.equal(await page.getAttribute('#name', 'value'), null);
    });

    // Opens a page of the app as the given user, with the bar open and its specs loaded.
    async function open(path, user) {
      await page.context().addCookies([{ name: 'user', value: user, url: base }]);
      await page.goto(base + path);
      await page.locator('#main').waitFor();
      await openBar();
    }

    // Opens the bar if it is collapsed. The bar stays open over a page load in the same tab.
    async function openBar() {
      const pill = page.locator('demotime-bar .pill');
      if ((await pill.getAttribute('aria-expanded')) === 'false') await pill.click();
    }

    // The specs load after the page: wait for the counts.
    function counts() {
      return page.locator('demotime-bar .summary', { hasText: 'inspectable' }).textContent().then((s) => s.replace(/\s+/g, ' ').trim());
    }
  });
}

function specsOf(stack) {
  return Promise.all(SCREENS.map(async (name) => JSON.parse(await readFile(new URL(`${stack}/.demotime/screens/${name}.json`, SANDBOX), 'utf8'))));
}

function withoutEvidence(key, value) {
  return key === 'evidence' ? undefined : value;
}
