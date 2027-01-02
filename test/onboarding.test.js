// Browser check of Onboarding through the proxy, on test/fixture/tour.html.
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { after, before, test } from 'node:test';
import { createProxy } from '../src/proxy.js';
import { listen } from './fixture-server.js';

const FIXTURE = new URL('./fixture/', import.meta.url);

let upstream, proxy, browser, page, base;

before(async () => {
  upstream = http.createServer(async (req, res) => {
    const file = req.url.startsWith('/tour') ? 'tour.html' : 'page.html';
    res.writeHead(200, { 'content-type': 'text/html' }).end(await readFile(new URL(file, FIXTURE)));
  });
  proxy = createProxy({ target: await listen(upstream), specs: FIXTURE.pathname });
  base = await listen(proxy);
  // Installed Google Chrome: playwright-core downloads no browser.
  browser = await chromium.launch({ channel: 'chrome' });
  page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
});

after(async () => {
  await browser?.close();
  for (const server of [proxy, upstream]) server?.close();
});

test('mode switch: Onboarding on and off; the counts hide while it is on', async () => {
  await fresh();
  assert.equal(await bar('[data-mode="onboarding"]').getAttribute('aria-checked'), 'true');
  assert.equal(await bar('.summary').isVisible(), false);
  assert.equal(await text('.jn'), 'Add a new item');
  assert.equal(await text('.mid'), '1 Tab 2 Type 3 Shelf 4 Save 5 Far');
  await bar('[data-mode="inspect"]').click();
  assert.equal(await bar('[data-mode="onboarding"]').getAttribute('aria-checked'), 'false');
  assert.equal(await bar('.summary').isVisible(), true);
  assert.equal(await bar('.ob').isVisible(), false);
  await bar('[data-mode="inspect"]').click();
  assert.equal(await bar('[data-mode="inspect"]').getAttribute('aria-checked'), 'false');
});

test('the unresolved list names the broken tours', async () => {
  await fresh();
  await bar('[data-mode="onboarding"]').click();
  assert.equal(await text('.unresolved summary'), '2 unresolved');
  assert.match(
    await text('.unresolved ul'),
    /tour edit-item step 4: "nope" is not an annotation in this file.*tour leave step 1: "press" is only for a tab that stays on this page/s,
  );
});

test('Escape turns Onboarding off; a screen without tours dims Onboarding', async () => {
  await fresh();
  await page.keyboard.press('Escape');
  assert.equal(await bar('[data-mode="onboarding"]').getAttribute('aria-checked'), 'false');
  await route('/demo');
  assert.equal(await bar('[data-mode="onboarding"]').getAttribute('aria-disabled'), 'true');
  assert.equal(await bar('[data-mode="onboarding"]').getAttribute('title'), 'No tours on this screen yet');
  // Playwright does not click a dimmed (aria-disabled) button: send the click itself.
  await bar('[data-mode="onboarding"]').dispatchEvent('click');
  assert.equal(await bar('[data-mode="onboarding"]').getAttribute('aria-checked'), 'false');
});

test('Explore | Guided is remembered after a reload', async () => {
  await fresh();
  await setType('guided');
  assert.equal(await text('.mid'), 'Start tour 5 steps');
  await page.reload();
  await openBar();
  await bar('[data-mode="onboarding"]').click();
  await settle();
  assert.equal(await bar('[data-type="guided"]').getAttribute('aria-checked'), 'true');
});

test('Explore keeps the Inspect guard: annotated parts and unsafe tabs do not react, the rest does', async () => {
  await fresh();
  await page.click('#next');
  await page.click('.t-away');
  await page.click('#plain');
  assert.deepEqual(await log(), ['plain']);
});

test('the bar says which clicks are paused: in Explore, during a tour and after it; not with Onboarding off', async () => {
  const parts = ['Annotated parts paused', 'Clicks on annotated parts are paused. Turn Onboarding off to use the page.'];
  await fresh();
  assert.deepEqual(await paused(), parts);

  await setType('guided');
  assert.deepEqual(await paused(), parts);
  await bar('.start').click();
  await settle();
  assert.deepEqual(await paused(), ['Page paused', 'Clicks on the page are paused during the tour.']);

  await bar('.end').click();
  await settle();
  assert.deepEqual(await paused(), parts);

  await bar('[data-mode="onboarding"]').click();
  await settle();
  assert.equal(await paused(), null);
  await page.click('#next');
  assert.equal((await log())[0], 'next');
});

test('a stopped click shows the full text about paused clicks for a moment; a click that works does not', async () => {
  const opacity = () => bar('.paused .tt').evaluate((el) => getComputedStyle(el).opacity);
  await fresh();
  await page.click('#plain');
  assert.equal(await opacity(), '0');
  await page.click('#next');
  assert.equal(await opacity(), '1');
  assert.deepEqual(await log(), ['plain']);
  await page.waitForTimeout(2700);
  assert.equal(await opacity(), '0');
});

test('in a narrow window the icon about paused clicks stays', async (t) => {
  t.after(() => page.setViewportSize({ width: 1200, height: 800 }));
  await fresh();
  await page.setViewportSize({ width: 1000, height: 800 });
  assert.equal(await bar('.paused svg').isVisible(), true);
  assert.equal(await bar('.paused .pt').isVisible(), false);
});

test('In the bar: a step frames its part and opens a small card beside it', async () => {
  await fresh();
  await bar('.step[data-i="1"]').hover();
  await page.waitForTimeout(500);
  assert.equal(await text('.tip'), '2 Pick the item type Tool or Part. It filters the Shelf list.');
  assert.ok(await framed('#type'));
  assert.match(await bar('.step[data-i="0"]').getAttribute('class'), /\bpassed\b/);
  // Leaving the row puts the card out; hovering a part on the page does nothing in this style.
  await page.hover('#shelf');
  await page.waitForTimeout(500);
  assert.equal(await bar('.tip').isVisible(), false);
  assert.equal(await bar('.ring.frame').isVisible(), false);
});

test('In the bar: a tab click switches the job; hidden and missing steps say so above their number', async () => {
  await fresh();
  await page.click('.t-edit');
  await settle();
  assert.equal(await text('.jn'), 'Edit an item');
  assert.equal(await text('.mid'), '1 Tab 2 Item 3 Lookup ? Gone 5 Save');
  await bar('.step[data-i="2"]').hover();
  await page.waitForTimeout(500);
  assert.equal(await text('.tip'), '3 Look up the item This part is not on screen right now.');
  assert.equal(await bar('.ring.frame').isVisible(), false);
  await bar('.step[data-i="3"]').hover();
  await page.waitForTimeout(500);
  assert.equal(await text('.tip'), '? A step whose key is missing Not found on this page.');
});

test('job list: closed, it keeps no animation; opened again, it is fully visible', async () => {
  await fresh();
  const sheet = () => page.evaluate(() => {
    const el = document.querySelector('demotime-bar').shadowRoot.querySelector('.sheet');
    return { hidden: el.hidden, opacity: getComputedStyle(el).opacity, animations: el.getAnimations().length };
  });
  await bar('.job').click();
  await settle();
  await bar('.job').click();
  await settle();
  assert.deepEqual(await sheet(), { hidden: true, opacity: '1', animations: 0 });
  await bar('.job').click();
  await settle();
  assert.deepEqual(await sheet(), { hidden: false, opacity: '1', animations: 0 });
});

test('job list: badges, a row picks the job, a step on a closed tab, the Explore style is remembered', async () => {
  await fresh();
  await bar('.job').click();
  await settle();
  assert.equal(await bar('.job').getAttribute('aria-expanded'), 'true');
  assert.deepEqual(await page.locator('demotime-bar .jrow .badge').allTextContents(), ['Open now', '1 step missing', 'Draft']);
  assert.equal(await text('.jrow[data-uid="tour:add-item"]'), 'Add a new item 5 steps · New item tab Open now');
  await bar('.jrow[data-uid="tour:edit-item"]').hover();
  await page.waitForTimeout(500);
  assert.ok(await framed('.t-edit'));
  await bar('.jrow[data-uid="tour:edit-item"]').click();
  await settle();
  assert.equal(await bar('.job').getAttribute('aria-expanded'), 'false');
  assert.equal(await text('.jn'), 'Edit an item');
  await bar('.step[data-i="1"]').hover();
  await page.waitForTimeout(500);
  assert.equal(await text('.tip'), '2 Pick the item This step is on the Edit item tab. Open the tab to see it.');
  assert.ok(await framed('.t-edit'));
  assert.match(await bar('.ring.frame').getAttribute('class'), /\baway\b/);
  await bar('.job').click();
  await bar('[data-style="flashlight"]').click();
  await page.keyboard.press('Escape');
  await settle();
  assert.equal(await bar('.job').getAttribute('aria-expanded'), 'false');
  assert.equal(await text('.mid'), 'Point at the page. Hold ⌥ for all.');
  await page.reload();
  await openBar();
  await bar('[data-mode="onboarding"]').click();
  await settle();
  assert.equal(await text('.mid'), 'Point at the page. Hold ⌥ for all.');
});

test('Flashlight: numbers near the pointer, the nearest opens; Alt shows all; the bar puts them out', async () => {
  await fresh();
  await bar('.job').click();
  await bar('[data-style="flashlight"]').click();
  await page.keyboard.press('Escape');
  await settle();
  const pins = page.locator('demotime-bar .pin');
  const opacity = () => pins.evaluateAll((all) => all.map((p) => Number(p.style.opacity)));
  assert.equal(await pins.count(), 5);
  const box = await page.locator('#type').boundingBox();
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.waitForTimeout(400);
  const near = await opacity();
  assert.equal(near[1], 1);
  assert.equal(near[4], 0);
  assert.equal(await text('.pin.open'), '2 Pick the item type');
  assert.ok(await framed('#type'));
  await page.keyboard.down('Alt');
  assert.deepEqual(await opacity(), [1, 1, 1, 1, 1]);
  await page.keyboard.up('Alt');
  const pill = await bar('.pill').boundingBox();
  await page.mouse.move(pill.x + 5, pill.y + 5);
  await page.waitForTimeout(400);
  assert.deepEqual(await opacity(), [0, 0, 0, 0, 0]);
});

test('Guided: Start, Next, Back, the arrow keys, End tour', async () => {
  await fresh();
  await setType('guided');
  await bar('.start').click();
  await settle();
  assert.equal(await text('.tstat'), 'Step 1 of 5');
  assert.match(await text('.tcard'), /^Add a new item 1 of 5 Open the New item tab Shows the New item form\./);
  assert.match(await text('.tcard .roles'), /viewer: denied.*admin: allowed/);
  assert.match(await bar('.ring.frame').getAttribute('class'), /\bdim\b/);
  assert.ok(await framed('.t-new'));
  await bar('.b-next').click();
  await settle();
  assert.equal(await text('.tstat'), 'Step 2 of 5');
  assert.equal(await text('.ttitle'), 'Pick the item type');
  assert.ok(await framed('#type'));
  await page.keyboard.press('ArrowRight');
  await settle();
  assert.ok(await framed('#shelf'));
  await page.keyboard.press('ArrowLeft');
  await settle();
  assert.equal(await text('.tstat'), 'Step 2 of 5');
  await bar('.end').click();
  await settle();
  assert.equal(await bar('.tcard').isVisible(), false);
  assert.equal(await text('.mid'), 'Start tour 5 steps');
});

test('Guided: a closed tab opens on Next; hidden and missing parts put the card above the bar', async () => {
  await fresh();
  await setType('guided');
  await bar('.job').click();
  await bar('.jrow[data-uid="tour:edit-item"]').click();
  await settle();
  await page.keyboard.press('ArrowRight');
  await settle();
  assert.match(await text('.ttext'), /Press Next and the tour opens the tab for you\.$/);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('#pane-edit').isVisible(), true);
  assert.ok(await framed('#which'));
  await page.keyboard.press('ArrowRight');
  await settle();
  assert.equal(await bar('.tcard').getAttribute('data-side'), 'none');
  assert.equal(await text('.where'), 'This part is not on screen right now.');
  await page.keyboard.press('ArrowRight');
  await settle();
  assert.equal(await text('.where'), 'Not found on this page.');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
  await settle();
  assert.equal(await text('.tstat'), 'Step 1 of 5');
  assert.equal(await page.locator('#pane-edit').isVisible(), true);
  assert.deepEqual(await log(), []);
});

test('Guided: every press, change and submit on the page is stopped; scrolling works', async () => {
  await fresh();
  await setType('guided');
  await bar('.start').click();
  await settle();
  await page.evaluate(() => {
    document.querySelector('#type').addEventListener('change', () => log.push('change'));
    document.querySelector('#plain').click();
    document.querySelector('#next').click();
    document.querySelector('#f').requestSubmit();
    document.querySelector('#type').dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.deepEqual(await log(), []);
  await page.mouse.move(600, 300);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => scrollY > 0));
  await page.keyboard.press('Escape');
  await settle();
  await page.evaluate(() => {
    document.querySelector('#plain').click();
    document.querySelector('#type').dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.deepEqual(await log(), ['plain', 'change']);
});

test('Guided: Done marks the job, also after a reload; a tab that leaves the page is never pressed', async () => {
  await fresh();
  await setType('guided');
  await bar('.job').click();
  await bar('.jrow[data-uid="tour:leave"]').click();
  await settle();
  await bar('.start').click();
  await settle();
  await bar('.b-next').click();
  await settle();
  assert.equal(await text('.b-next'), 'Done');
  assert.equal(await text('.tcard .safe'), 'In the tour, nothing is sent');
  await bar('.b-next').click();
  await settle();
  assert.equal(await bar('.tcard').isVisible(), false);
  assert.deepEqual(await log(), []);
  await page.reload();
  await openBar();
  await bar('[data-mode="onboarding"]').click();
  await settle();
  await bar('.job').click();
  await settle();
  assert.equal(await text('.jrow[data-uid="tour:leave"] .badge'), 'Done');
});

test('Guided: a part below the window scrolls to the middle and the frame follows', async () => {
  await fresh();
  await setType('guided');
  await bar('.start').click();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1500);
  assert.equal(await text('.tstat'), 'Step 5 of 5');
  const box = await page.locator('#far-btn').boundingBox();
  assert.ok(Math.abs(box.y + box.height / 2 - 400) < 60, `the part is at y ${box.y}`);
  assert.ok(await framed('#far-btn'));
});

// --- Helpers

function bar(selector) {
  return page.locator(`demotime-bar ${selector}`).first();
}

function text(selector) {
  return bar(selector).textContent().then((s) => s.replace(/\s+/g, ' ').trim());
}

// The tag about paused clicks: its short text and its full text. Null when it does not show.
async function paused() {
  return (await bar('.paused').isVisible()) ? [await text('.paused .pt'), await text('.paused .tt')] : null;
}

function settle() {
  return page.waitForTimeout(700);
}

// A clean page: nothing remembered, the bar open, Onboarding on.
async function fresh() {
  // The page of the test before keeps its guided tour when it goes away. Thus clear the storage on a URL that has no
  // bar: that page is gone, and nothing can keep the tour again.
  await page.goto(`${base}/__demotime/config.json`);
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(`${base}/tour`);
  await openBar();
  await bar('[data-mode="onboarding"]').click();
  await settle();
}

// Opens the bar if it is collapsed. The bar stays open over a page load in the same tab.
async function openBar() {
  if ((await bar('.pill').getAttribute('aria-expanded')) === 'false') await bar('.pill').click();
}

async function setType(value) {
  await bar(`[data-type="${value}"]`).click();
  await settle();
}

// The frame sits 4 px around the part.
async function framed(selector) {
  const [ring, part] = await Promise.all([bar('.ring.frame').boundingBox(), page.locator(selector).boundingBox()]);
  return Boolean(ring && part) && Math.abs(ring.x - (part.x - 4)) < 2 && Math.abs(ring.y - (part.y - 4)) < 2 && Math.abs(ring.width - (part.width + 8)) < 2;
}

function log() {
  return page.evaluate(() => log.splice(0));
}

// pushState plus a DOM change, as a single-page app router does.
async function route(path) {
  await page.evaluate((p) => {
    history.pushState(null, '', p);
    document.body.append(document.createElement('div'));
  }, path);
  await page.evaluate(() => new Promise(requestAnimationFrame));
}
