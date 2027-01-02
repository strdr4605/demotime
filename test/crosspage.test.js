// Browser check of tours across pages on the wizard fixture (/wiz/one, /wiz/two, /wiz/three). Two proxies: one as on
// the dev stack, one with the demo option.
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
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

// --- Hash routes: 2 screens of a hash router, /#/budget and /#/garage. No page load between them.

const HASH_APP = `<!doctype html>
<title>Hash app</title>
<nav><a id="to-budget" href="#/budget">Budget</a> <a id="to-garage" href="#/garage">Garage</a></nav>
<main id="view"></main>
<script>
  const VIEWS = { '#/budget': '<h1 id="total">Budget: 120</h1>', '#/garage': '<h1 id="car">Garage: 1 car</h1><button id="wash" type="button">Wash</button>' };
  const show = () => (document.getElementById('view').innerHTML = VIEWS[location.hash] ?? '<p id="home">Home</p>');
  addEventListener('hashchange', show);
  show();
</script>`;

const HASH_SPECS = {
  budget: {
    screen: 'budget',
    match: '/#/budget',
    title: 'Budget',
    annotations: { total: { selector: '#total', does: 'Shows the total.' }, garage: { selector: '#to-garage', does: 'Opens the garage.' } },
    tours: [
      {
        id: 'cars',
        title: 'From the budget to the car',
        steps: [
          { key: 'total', short: 'Total', title: 'The total of the month' },
          { key: 'garage', short: 'Garage', title: 'The garage opens from here', go: 'link' },
          { key: 'car', screen: 'garage', short: 'Car', title: 'The cars of the garage' },
          { key: 'wash', screen: 'garage', short: 'Wash', title: 'The wash of a car' },
        ],
      },
    ],
  },
  garage: { screen: 'garage', match: '/#/garage', title: 'Garage', annotations: { car: { selector: '#car', does: 'Shows the cars.' }, wash: { selector: '#wash', does: 'Washes the car.' } } },
};

test('hash routes: the link of a "go": "link" step opens the other hash screen without a page load, and the tour goes on', async (t) => {
  const at = await hashApp(t);
  await open(at, '/#/budget');
  assert.equal(await text('.jn'), 'From the budget to the car');
  assert.equal(await all('.mid .pg').count(), 1);
  assert.deepEqual(await all('.mid .step').evaluateAll((els) => els.map((el) => el.className)), ['step visible', 'step visible', 'step elsewhere', 'step elsewhere']);
  // No problem such as: "go": "link" needs a link to another page.
  assert.equal(await bar('.unresolved').isVisible(), false);

  await setType('guided');
  await bar('.start').click();
  await settle();
  await bar('.b-next').click();
  await settle();
  assert.equal(await text('.tstat'), 'Step 2 of 4');

  // A page load would remove this mark.
  await page.evaluate(() => (window.samePage = true));
  await Promise.all([page.waitForURL('**/#/garage'), bar('.b-next').click()]);
  await settle();
  assert.equal(await text('.tstat'), 'Step 3 of 4');
  assert.equal(await text('.ttitle'), 'The cars of the garage');
  assert.ok(await framed('#car'));

  // Back: the step before is on the hash screen before, so the browser goes back.
  assert.equal(await bar('.b-back').isDisabled(), false);
  await Promise.all([page.waitForURL('**/#/budget'), bar('.b-back').click()]);
  await settle();
  assert.equal(await text('.tstat'), 'Step 2 of 4');
  assert.ok(await framed('#to-garage'));

  await Promise.all([page.waitForURL('**/#/garage'), bar('.b-next').click()]);
  await settle();
  await bar('.b-next').click();
  await settle();
  assert.equal(await text('.tstat'), 'Step 4 of 4');
  assert.ok(await framed('#wash'));
  await bar('.b-next').click();
  await settle();
  assert.equal(await page.evaluate(() => localStorage.getItem('demotime:done:budget:cars')), '1');
  assert.equal(await page.evaluate(() => window.samePage), true);
});

test('hash routes: a hash screen that is not part of the tour ends it', async (t) => {
  const at = await hashApp(t);
  await open(at, '/#/budget');
  await setType('guided');
  await bar('.start').click();
  await settle();
  assert.equal(await bar('.tcard').isVisible(), true);

  await page.evaluate(() => (location.hash = '#/other'));
  await settle();
  assert.equal(await bar('.tcard').isVisible(), false);
  assert.equal(await text('.summary'), 'no spec for /#/other');
});

// --- Hash routes: 1 spec file with "match": "/" for all hash routes. A tab opens a hash route, and the view comes late.

const LATE_APP = `<!doctype html>
<title>Late app</title>
<h1 id="head">Budget</h1>
<div role="tablist"><a id="tab-two" role="tab" aria-selected="false" href="#/budget/two">Two</a></div>
<main id="view"></main>
<script>
  addEventListener('hashchange', () => setTimeout(() => (document.getElementById('view').innerHTML = '<p id="late">Late part</p>'), 900));
</script>`;

const LATE_SPECS = {
  home: {
    screen: 'home',
    match: '/',
    title: 'Budget',
    annotations: { head: { selector: '#head', does: 'Shows the name.' }, tab: { selector: '#tab-two', does: 'Opens tab Two.' }, late: { selector: '#late', does: 'Shows the late part.' } },
    tours: [
      {
        id: 'late',
        title: 'To the late part',
        steps: [
          { key: 'tab', short: 'Tab', title: 'Tab Two opens the late part', press: true },
          { key: 'late', short: 'Late', title: 'The late part' },
        ],
      },
    ],
  },
};

test('hash routes: a pressed tab with a hash link, on the same spec files, keeps the wait for a late view', async (t) => {
  const at = await hashApp(t, LATE_APP, LATE_SPECS);
  await open(at, '/');
  await setType('guided');
  await bar('.start').click();
  await settle();
  assert.equal(await text('.tstat'), 'Step 1 of 2');

  await bar('.b-next').click();
  await page.waitForURL('**/#/budget/two');
  // The view comes after 900 ms. Until then the card of step 1 stays: the tour waits for the part.
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#late').count(), 0);
  assert.equal(await text('.ttitle'), 'Tab Two opens the late part');
  assert.doesNotMatch(await text('.tcard'), /Not found on this page/);

  await page.waitForTimeout(1300);
  assert.equal(await text('.tstat'), 'Step 2 of 2');
  assert.equal(await text('.ttitle'), 'The late part');
  assert.ok(await framed('#late'));
});

// --- Helpers

// A hash app behind its own proxy, with its spec files in a temporary folder. It gives the URL of the proxy.
async function hashApp(t, html = HASH_APP, screens = HASH_SPECS) {
  const specs = await mkdtemp(path.join(os.tmpdir(), 'demotime-hash-'));
  await mkdir(path.join(specs, 'screens'));
  for (const [name, spec] of Object.entries(screens)) await writeFile(path.join(specs, 'screens', `${name}.json`), JSON.stringify(spec));

  const app = http.createServer((req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(html));
  const own = createProxy({ target: await listen(app), specs });
  t.after(async () => {
    // The shared tab leaves the hash app first, so that no request is open when the servers close.
    await page.goto('about:blank');
    own.close();
    app.close();
    await rm(specs, { recursive: true });
  });

  return listen(own);
}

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
