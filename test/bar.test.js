// Browser check of bar.js through the proxy. Playwright is a devDependency. The test uses the installed Google Chrome.
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { after, before, test } from 'node:test';
import { createProxy } from '../src/proxy.js';
import { listen } from './fixture-server.js';

const FIXTURE = new URL('./fixture/', import.meta.url);

let upstream, proxy, browser, page;

before(async () => {
  const html = await readFile(new URL('page.html', FIXTURE));
  upstream = http.createServer((req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(html));
  proxy = createProxy({ target: await listen(upstream), specs: FIXTURE.pathname });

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

// pushState plus a DOM change, as a single-page app router does.
async function route(path) {
  await page.evaluate((p) => {
    history.pushState(null, '', p);
    document.body.append(document.createElement('div'));
  }, path);
  await page.evaluate(() => new Promise(requestAnimationFrame));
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
