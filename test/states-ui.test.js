// Browser check of the States mode on test/fixture/states.html.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { after, before, test } from 'node:test';
import { createProxy } from '../src/proxy.js';
import { fixtureUpstream, listen } from './fixture-server.js';

const FIXTURE = new URL('./fixture/', import.meta.url);

let upstream, proxy, browser, page, base;

before(async () => {
  upstream = fixtureUpstream();
  proxy = createProxy({ target: await listen(upstream), specs: FIXTURE.pathname });
  base = await listen(proxy);
  browser = await chromium.launch({ channel: 'chrome' });
  page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
});

after(async () => {
  await browser?.close();
  for (const server of [proxy, upstream]) server?.close();
});

test('States: the third mode, the list in groups, a part that is not on the page, a screen without states', async () => {
  await open();
  assert.equal(await bar('[data-mode="states"]').getAttribute('aria-checked'), 'true');
  assert.equal(await text('.sname'), 'Normal');
  assert.match(await text('.tog'), /^All errors ?5$/);
  await bar('.sbtn').click();
  await settle();
  assert.equal(await text('.slist .sh-head'), 'States of this screen 11');
  assert.deepEqual(await all('.slist .grp').evaluateAll((els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim())), [
    'Errors 6',
    'Empty 1',
    'Loading 1',
    'Notices 2',
    'Dialogs 1',
  ]);
  assert.match(await text('.row[data-id="promo-off"]'), /Not on this page$/);
  // A part the page hides (hidden attribute) is not on this page either, and the badge does not count it.
  assert.match(await text('.row[data-id="coupon-bad"]'), /Not on this page$/);
  assert.equal(await bar('.row[data-id="coupon-bad"]').isDisabled(), true);
  assert.equal(await bar('.row[data-id="promo-off"]').isDisabled(), true);
  await page.keyboard.press('Escape');
  await bar('[data-mode="states"]').click();
  await settle();
  await bar('.unresolved summary').click();
  assert.match(await text('.unresolved ul'), /state gone change 1: "nope" is not an annotation in this file/);
  await page.goto(`${base}/demo`);
  await openBar();
  assert.equal(await bar('[data-mode="states"]').getAttribute('aria-disabled'), 'true');
  assert.equal(await bar('[data-mode="states"]').getAttribute('title'), 'No states on this screen yet');
});

test('one state on, its card, then Normal gives the page back exactly', async () => {
  await open();
  const before = await page.evaluate(() => document.body.innerHTML);
  await pick('method-closed');
  assert.equal(await text('.sname'), 'Delivery method not available');
  assert.equal(await page.locator('#method').getAttribute('aria-invalid'), 'true');
  assert.equal(await page.locator('#next').isDisabled(), true);
  assert.equal(await page.locator('#method + [data-demotime]').textContent(), 'Courier delivery is not available for this area.');
  assert.match(
    await text('.scard'),
    /^Delivery method not available Draft When it shows: The delivery area does not offer courier delivery\. .Courier delivery is not available for this area\.. Simulated in your browser\. Nothing is sent\.$/,
  );
  assert.ok(await framed('#method'));
  assert.equal(await bar('.simtag').isVisible(), true);
  await bar('.sreset').click();
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => document.body.innerHTML), before);
  assert.equal(await bar('.simtag').isVisible(), false);
  assert.equal(await text('.sname'), 'Normal');
});

test('every kind of change goes back exactly: empty, loading, show and text', async () => {
  await open();
  const before = await page.evaluate(() => document.body.innerHTML);
  for (const id of ['no-items', 'total-loading', 'fee-tip']) await pick(id);
  assert.equal(await page.locator('#tip').isVisible(), true);
  assert.equal(await page.locator('#total').textContent(), 'Total charge: 104.00 EUR');
  await pick('no-items');
  assert.equal(await page.locator('#recent').textContent(), 'No items yet.');
  await pick('total-loading');
  assert.equal(await all('.shim').count(), 1);
  await bar('.sreset').click();
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => document.body.innerHTML), before);
  assert.equal(await all('.shim').count(), 0);
});

test('All errors: numbers in page order, two errors on one part, the stepper and the arrow keys', async () => {
  await open();
  // The badge equals the stepper total.
  assert.match(await text('.tog'), /^All errors ?5$/);
  await bar('.tog').click();
  await settle();
  assert.equal(await text('.sname'), 'All errors · 5');
  assert.deepEqual(await all('.mk').allTextContents(), ['1', '2, 3', '4', '5']);
  assert.equal(await text('.spos'), '1 of 5');
  assert.ok(await framed('#stock'));
  assert.equal(await page.locator('#amount + [data-demotime]').textContent(), 'Type an amount.');
  await bar('.fwd').click();
  await settle();
  assert.ok(await framed('#amount'));
  await page.keyboard.press('ArrowRight');
  await settle();
  assert.equal(await text('.spos'), '3 of 5');
  assert.equal(await page.locator('#amount + [data-demotime]').textContent(), 'The amount is above your daily limit of 50 items.');
  // The banner, one message under Amount, the message under Delivery method.
  assert.equal(await page.locator('[data-demotime]').count(), 3);
  await page.keyboard.press('ArrowLeft');
  await settle();
  assert.equal(await page.locator('#amount + [data-demotime]').textContent(), 'Type an amount.');
  await bar('.tog').click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('[data-demotime]').count(), 0);
  assert.equal(await all('.mk').count(), 0);
});

test('a message under a field of a grid row sits in the States layer and moves nothing; Normal gives the page back', async () => {
  await open();
  const before = await page.evaluate(() => document.body.innerHTML);
  const last = await page.locator('#last').boundingBox();
  await pick('first-required');
  assert.equal(await page.evaluate(() => document.getElementById('row').children.length), 2);
  assert.deepEqual(await page.locator('#last').boundingBox(), last);
  assert.equal(await all('.smsg').count(), 1);
  assert.equal(await text('.smsg'), 'Type a first name.');
  const msg = await bar('.smsg').boundingBox();
  const first = await page.locator('#first').boundingBox();
  assert.ok(Math.abs(msg.x - first.x) < 2 && msg.y >= first.y + first.height);
  await bar('.sreset').click();
  await page.waitForTimeout(500);
  assert.equal(await all('.smsg').count(), 0);
  assert.equal(await page.evaluate(() => document.body.innerHTML), before);
});

test('a state on a part the page hides is not on this page; with a state shown and no mode on, the real Next is blocked until Normal', async () => {
  await open();
  await pick('amount-required');
  await bar('[data-mode="states"]').click();
  await settle();
  await page.click('#next');
  assert.deepEqual(await log(), []);
  await bar('[data-mode="states"]').click();
  await settle();
  await bar('.sreset').click();
  await page.waitForTimeout(500);
  await bar('[data-mode="states"]').click();
  await settle();
  await page.click('#next');
  assert.deepEqual(await log(), ['next', 'submit']);
});

test('the state stays in Inspect with the Simulated tag; the real Next does nothing; collapsing the bar resets', async () => {
  await open();
  await page.click('#next');
  assert.deepEqual(await log(), []);
  await pick('amount-required');
  await bar('[data-mode="inspect"]').click();
  await settle();
  assert.equal(await bar('.simtag').isVisible(), true);
  assert.equal(await page.locator('#amount + [data-demotime]').textContent(), 'Type an amount.');
  await bar('.pill').click();
  await page.waitForTimeout(600);
  assert.equal(await page.locator('[data-demotime]').count(), 0);
});

test('a dialog state; Escape closes the list, then the card, then the mode, and keeps the state', async () => {
  await open();
  await pick('session-expired');
  assert.equal(await text('.sdlg h2'), 'Your session has ended');
  await bar('.sbtn').click();
  await settle();
  await page.keyboard.press('Escape');
  await settle();
  assert.equal(await bar('.slist').isVisible(), false);
  await page.keyboard.press('Escape');
  await settle();
  assert.equal(await bar('.scard').isVisible(), false);
  await page.keyboard.press('Escape');
  await settle();
  assert.equal(await bar('[data-mode="states"]').getAttribute('aria-checked'), 'false');
  assert.equal(await bar('.sdlg').isVisible(), true);
  await bar('.dclose').click();
  await settle();
  assert.equal(await bar('.sdlg').isVisible(), false);
});

// --- Helpers

function bar(selector) {
  return page.locator(`demotime-bar ${selector}`).first();
}

function all(selector) {
  return page.locator(`demotime-bar ${selector}`);
}

function text(selector) {
  return bar(selector).textContent().then((s) => s.replace(/\s+/g, ' ').trim());
}

function settle() {
  return page.waitForTimeout(700);
}

// A clean page, the bar open, States on.
async function open() {
  await page.goto(`${base}/states`);
  await openBar();
  await bar('[data-mode="states"]').click();
  await settle();
}

// Opens the bar if it is collapsed. The bar stays open over a page load in the same tab.
async function openBar() {
  if ((await bar('.pill').getAttribute('aria-expanded')) === 'false') await bar('.pill').click();
}

async function pick(id) {
  await bar('.sbtn').click();
  await settle();
  await bar(`.row[data-id="${id}"]`).click();
  await settle();
}

// The frame sits 4 px around the part.
async function framed(selector) {
  const [ring, part] = await Promise.all([bar('.ring.sframe').boundingBox(), page.locator(selector).boundingBox()]);
  return Boolean(ring && part) && Math.abs(ring.x - (part.x - 4)) < 2 && Math.abs(ring.y - (part.y - 4)) < 2 && Math.abs(ring.width - (part.width + 8)) < 2;
}

function log() {
  return page.evaluate(() => log.splice(0));
}
