// Browser check of tours across pages on the wizard fixture (/wiz/one, /wiz/two, /wiz/three). Two proxies: one as on
// the dev stack, one with the demo option.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { after, before, test } from 'node:test';
import { createProxy } from '../src/proxy.js';
import { fixtureUpstream, listen } from './fixture-server.js';

const FIXTURE = new URL('./fixture/', import.meta.url);

let upstream, proxies, browser, page, base, demoBase;

before(async () => {
  upstream = fixtureUpstream();
  const target = await listen(upstream);
  proxies = [createProxy({ target, specs: FIXTURE.pathname }), createProxy({ target, specs: FIXTURE.pathname, demo: target })];
  [base, demoBase] = await Promise.all(proxies.map(listen));
  browser = await chromium.launch({ channel: 'chrome' });
  page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
});

after(async () => {
  await browser?.close();
  for (const server of [...(proxies ?? []), upstream]) server?.close();
});

test('Explore: steps on other pages are dashed, a line between pages, their card names the page', async () => {
  await open(base, '/wiz/one');
  assert.equal(await text('.jn'), 'Order with the wizard');
  assert.equal(await all('.mid .pg').count(), 2);
  assert.deepEqual(await all('.mid .step').evaluateAll((els) => els.map((el) => el.className)), [
    'step visible',
    'step visible',
    'step elsewhere',
    'step elsewhere',
    'step elsewhere',
  ]);
  await bar('.step[data-i="2"]').hover();
  await settle();
  assert.equal(await text('.tip'), '3 Pick the shelf This step is on the Wizard, step 2 page.');
});

test('the job list: a tour that passes through, with its pages and where it starts', async () => {
  await open(base, '/wiz/two');
  await bar('.job').click();
  await settle();
  assert.match(await text('.jrow'), /^Order with the wizard 5 steps · 3 pages · Starts on Wizard, step 1/);
});

test('Explore: the link of a "go": "link" step opens its page; the send part stays blocked', async () => {
  await open(base, '/wiz/one');
  // A valid amount: a send that got through would reach /wiz/two, so staying here means the click was blocked.
  await page.fill('#amount', '10.00');
  await page.click('#next');
  await page.waitForTimeout(800);
  assert.match(page.url(), /\/wiz\/one$/);
  assert.equal(await page.locator('#error').count(), 0);
  await open(base, '/wiz/two');
  await Promise.all([page.waitForURL('**/wiz/three'), page.click('#review')]);
});

test('Guided on the dev stack: the send step keeps the form blocked and disables Next', async () => {
  await open(base, '/wiz/one');
  await setType('guided');
  await bar('.start').click();
  await settle();
  await bar('.b-next').click();
  await settle();
  assert.equal(await text('.ttitle'), 'Go on with Next');
  assert.equal(await text('.tcard .send'), 'The next steps need demo mode: sending this form is blocked here.');
  assert.equal(await bar('.b-next').isDisabled(), true);
  assert.ok(Number(await bar('.b-next').evaluate((el) => getComputedStyle(el).opacity)) < 0.5);
  // A valid amount: a leaked send would reach /wiz/two (an empty one comes back to /wiz/one either way).
  const posts = recordPosts();
  await page.fill('#amount', '10.00');
  await page.click('#next');
  await page.waitForTimeout(600);
  assert.match(page.url(), /\/wiz\/one$/);
  assert.equal(await page.locator('#error').count(), 0);
  assert.deepEqual(posts, []);
});

test('Guided in demo mode: a filled Next on a step that is not a send step sends nothing', async () => {
  await open(demoBase, '/wiz/one');
  await setType('guided');
  await bar('.start').click();
  await settle();
  const posts = recordPosts();
  await page.fill('#amount', '10.00');
  // At step 1 the tour card covers the page Next: press it from the page.
  await page.evaluate(() => document.querySelector('#next').click());
  await page.waitForTimeout(600);
  assert.match(page.url(), /\/wiz\/one$/);
  assert.deepEqual(posts, []);
});

test('Guided: a form that a page script sends with submit() or requestSubmit() is stopped; after the tour it is sent', async () => {
  await open(demoBase, '/wiz/one');
  await setType('guided');
  await bar('.start').click();
  await settle();
  const posts = recordPosts();
  await page.fill('#amount', '10.00');
  await page.evaluate(() => {
    document.getElementById('form').submit();
    document.getElementById('form').requestSubmit();
  });
  await page.waitForTimeout(600);
  assert.deepEqual(posts, []);
  await bar('.end').click();
  await settle();
  await Promise.all([page.waitForURL('**/wiz/two'), page.evaluate(() => document.getElementById('form').submit())]);
});

test('Guided in demo mode: Back from the send step closes the guard again', async () => {
  await atSendStep();
  await bar('.b-back').click();
  await settle();
  assert.equal(await text('.tstat'), 'Step 1 of 5');
  const posts = recordPosts();
  await page.fill('#amount', '10.00');
  await page.evaluate(() => document.querySelector('#next').click());
  await page.waitForTimeout(600);
  assert.match(page.url(), /\/wiz\/one$/);
  assert.deepEqual(posts, []);
});

test('Guided in demo mode: a Next that sends with form.submit() carries the tour to the next page', async () => {
  await atSendStep();
  await page.fill('#amount', '10');
  await Promise.all([page.waitForURL('**/wiz/two'), page.click('#next-js')]);
  await settle();
  assert.equal(await text('.tstat'), 'Step 3 of 5');
  assert.equal(await text('.ttitle'), 'Pick the shelf');
});

test('Guided in demo mode: a form that comes back keeps the send step, with a note', async () => {
  await atSendStep();
  await Promise.all([page.waitForResponse((r) => r.request().method() === 'POST'), page.click('#next')]);
  await page.waitForLoadState('load');
  await settle();
  assert.equal(await text('.tstat'), 'Step 2 of 5');
  assert.equal(await text('.tcard .again'), 'The page came back. Check the message on the page, fix it, and press Next again.');
  assert.equal(await page.locator('#error').textContent(), 'Type an amount.');
});

test('Guided in demo mode: a reload at the send step keeps the step, without the note', async () => {
  await atSendStep();
  await page.reload();
  await settle();
  assert.equal(await text('.tstat'), 'Step 2 of 5');
  assert.equal(await bar('.tcard .again').count(), 0);
});

test('Guided in demo mode: send, go on, the link, Back with the browser, Done', async () => {
  await atSendStep();
  assert.equal(await text('.tcard .send'), 'Fill in this step and press Next on the page. This sends the form with test data.');
  await page.fill('#amount', '10');
  await Promise.all([page.waitForURL('**/wiz/two'), page.click('#next')]);
  await settle();
  assert.equal(await text('.tstat'), 'Step 3 of 5');
  assert.equal(await text('.ttitle'), 'Pick the shelf');
  assert.ok(await framed('#shelf'));
  assert.equal(await bar('.b-back').isDisabled(), true);
  assert.equal(await bar('.b-back').getAttribute('title'), 'Earlier steps are on the previous page.');
  await bar('.b-next').click();
  await settle();
  await Promise.all([page.waitForURL('**/wiz/three'), bar('.b-next').click()]);
  await settle();
  assert.equal(await text('.tstat'), 'Step 5 of 5');
  assert.equal(await bar('.b-back').isDisabled(), false);
  await Promise.all([page.waitForURL('**/wiz/two'), bar('.b-back').click()]);
  await settle();
  assert.equal(await text('.tstat'), 'Step 4 of 5');
  await Promise.all([page.waitForURL('**/wiz/three'), bar('.b-next').click()]);
  await settle();
  await bar('.b-next').click();
  await settle();
  assert.equal(await page.evaluate(() => localStorage.getItem('demotime:done:wiz-one:order')), '1');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('demotime:tour')), null);
});

test('a page that is not part of the tour ends it: the bar stays open, with no mode on', async () => {
  await atSendStep();
  await page.goto(`${demoBase}/tour`);
  await settle();
  assert.equal(await bar('.pill').getAttribute('aria-expanded'), 'true');
  assert.equal(await bar('[data-mode="onboarding"]').getAttribute('aria-checked'), 'false');
  assert.equal(await bar('.tcard').isVisible(), false);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('demotime:tour')), null);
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

// The POST requests the page makes from now on.
function recordPosts() {
  const posts = [];
  page.on('request', (r) => {
    if (r.method() === 'POST') posts.push(r.url());
  });
  return posts;
}

function settle() {
  return page.waitForTimeout(700);
}

// A clean tab on `path`: nothing remembered, the bar open, Onboarding on. It passes through /demo (no tours)
// first, so a tour left running by the test before ends there.
async function open(at, path) {
  await page.goto(`${at}/demo`);
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(`${at}${path}`);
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

// The demo proxy, Guided, at step 2 of the wizard tour (the send step).
async function atSendStep() {
  await open(demoBase, '/wiz/one');
  await setType('guided');
  await bar('.start').click();
  await settle();
  await bar('.b-next').click();
  await settle();
}

// The frame sits 4 px around the part.
async function framed(selector) {
  const [ring, part] = await Promise.all([bar('.ring.frame').boundingBox(), page.locator(selector).boundingBox()]);
  return Boolean(ring && part) && Math.abs(ring.x - (part.x - 4)) < 2 && Math.abs(ring.y - (part.y - 4)) < 2 && Math.abs(ring.width - (part.width + 8)) < 2;
}
