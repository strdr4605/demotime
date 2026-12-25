// e2e: the bar opens and collapses, and it stays open or collapsed when the page changes. Also the permissions of the two users.
// Each test runs on each stack of the sandbox (see e2e-stack.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eachStack } from './e2e-stack.js';

eachStack((t) => {
  test('a new tab starts with the pill; a click opens the bar, a second click collapses it', async () => {
    await t.goto('/items');
    assert.equal(await t.isOpen(), false);
    assert.equal(await t.bar('.modes').isVisible(), false);

    await t.bar('.pill').click();
    await t.settle();
    assert.equal(await t.isOpen(), true);
    assert.equal(await t.bar('.modes').isVisible(), true);
    assert.equal(await t.counts(), '7 inspectable · 2 on other tabs');

    await t.bar('.pill').click();
    await t.settle();
    assert.equal(await t.isOpen(), false);
    assert.equal(await t.bar('.modes').isVisible(), false);
    assert.equal(await t.bar('.summary').isVisible(), false);
  });

  test('the open bar stays open after a link of the app, and shows the counts of the new page', async () => {
    await t.open('/items');
    await t.page.click('#nav-new');
    await t.page.locator('#name').waitFor();
    await t.ready();

    assert.equal(t.page.url(), `${t.base}/items/new`);
    assert.equal(await t.isOpen(), true);
    assert.equal(await t.bar('.modes').isVisible(), true);
    assert.equal(await t.counts(), '2 inspectable · 1 on other tabs');
  });

  test('the open bar stays open after a sent form: a new item, then its deletion', async () => {
    await t.open('/items/new');
    await t.page.fill('#name', 'Delta');
    await t.page.click('#save');
    await t.page.click('#confirm-ok');
    await t.page.locator('.item', { hasText: 'Delta' }).waitFor();
    await t.ready();
    assert.equal(t.page.url(), `${t.base}/items`);
    assert.equal(await t.isOpen(), true);
    assert.equal(await t.counts(), '7 inspectable · 2 on other tabs');

    await t.page.click('[aria-label="Delete Delta"]');
    await t.page.locator('.item', { hasText: 'Delta' }).waitFor({ state: 'detached' });
    await t.ready();
    assert.equal(await t.isOpen(), true);
    assert.equal(await t.page.locator('.item').count(), 3);
  });

  test('the open bar stays open after a reload and after Back', async () => {
    await t.open('/items');
    await t.page.reload();
    await t.ready();
    assert.equal(await t.isOpen(), true);
    assert.equal(await t.counts(), '7 inspectable · 2 on other tabs');

    await t.page.click('#nav-new');
    await t.page.locator('#name').waitFor();
    await t.page.goBack();
    await t.page.locator('#items .item').first().waitFor();
    await t.ready();
    assert.equal(await t.isOpen(), true);
    assert.equal(await t.counts(), '7 inspectable · 2 on other tabs');
  });

  test('the path changes and the page does not: the counts are those of the new path', async () => {
    await t.open('/items');
    await t.page.evaluate(() => history.replaceState(null, '', '/items/new'));
    await t.settle();
    // No part of the form is on this page.
    assert.notEqual(await t.text('.summary'), '7 inspectable · 2 on other tabs');

    await t.page.evaluate(() => history.replaceState(null, '', '/items'));
    await t.settle();
    assert.equal(await t.counts(), '7 inspectable · 2 on other tabs');
  });

  test('the open bar stays open after a change of the user, and shows the counts of that user', async () => {
    await t.open('/items');
    await t.page.selectOption('#user', 'viewer');
    await t.page.locator('ul#items .item').first().waitFor();
    await t.ready();

    assert.equal(await t.isOpen(), true);
    assert.equal(await t.counts(), '4 inspectable · 4 on other tabs');
  });

  test('the collapsed bar stays collapsed after a link, a reload and a change of the user', async () => {
    await t.open('/items');
    await t.bar('.pill').click();
    await t.settle();

    await t.page.click('#nav-new');
    await t.page.locator('#name').waitFor();
    await t.ready();
    assert.equal(await t.isOpen(), false);

    await t.page.reload();
    await t.ready();
    assert.equal(await t.isOpen(), false);

    await t.page.selectOption('#user', 'viewer');
    await t.page.locator('#denied').waitFor();
    await t.ready();
    assert.equal(await t.isOpen(), false);
    assert.equal(await t.bar('.modes').isVisible(), false);
  });

  test('a page load keeps the open bar but not the mode: Inspect is off and the page works', async () => {
    await t.open('/items');
    await t.mode('inspect');
    assert.equal(await t.modeOn(), 'inspect');

    await t.page.reload();
    await t.ready();
    assert.equal(await t.isOpen(), true);
    assert.equal(await t.modeOn(), null);

    await t.page.click('#add');
    await t.page.locator('#name').waitFor();
    assert.equal(t.page.url(), `${t.base}/items/new`);
  });

  test('a second tab has its own bar: it starts with the pill', async () => {
    await t.open('/items');
    const second = await t.page.context().newPage();
    await second.goto(`${t.base}/items`);
    await second.locator('#main').waitFor();

    assert.equal(await second.locator('demotime-bar .pill').getAttribute('aria-expanded'), 'false');
    assert.equal(await t.isOpen(), true);
  });

  test('viewer: the parts for admin only are hidden and counted, and Delete is not found', async () => {
    await t.open('/items', 'viewer');
    assert.equal(await t.page.isHidden('#add'), true);
    assert.equal(await t.page.isHidden('#nav-new'), true);
    assert.equal(await t.page.locator('.delete').count(), 0);

    assert.equal(await t.counts(), '4 inspectable · 4 on other tabs');
    assert.equal(await t.text('.unresolved summary'), '1 unresolved');
    await t.bar('.unresolved summary').click();
    assert.equal(await t.text('.unresolved ul'), 'delete .item:first-child .delete');
  });

  test('viewer: /items/new is denied, and the bar finds no part of the form', async () => {
    await t.open('/items/new', 'viewer');
    assert.equal(await t.page.textContent('#denied'), 'You cannot open this page.');
    assert.equal(await t.page.locator('#name').count(), 0);

    assert.equal(await t.counts(), '0 inspectable');
    assert.equal(await t.text('.unresolved summary'), '3 unresolved');
  });

  test('admin and viewer see the same role chips on a card: admin allowed, viewer denied', async () => {
    await t.open('/items', 'admin');
    await t.mode('inspect');
    await t.page.hover('#add');
    await t.settle();
    assert.deepEqual(await t.all('.card .role').evaluateAll((chips) => chips.map((chip) => chip.title)), ['admin: allowed', 'viewer: denied']);
    assert.equal(await t.text('.card .rule'), 'Only admin can add an item.');

    // The viewer cannot point at Add or Delete. A part without a permission shows no chips.
    await t.goto('/items', 'viewer');
    await t.mode('inspect');
    await t.page.hover('#items');
    await t.settle();
    assert.equal(await t.bar('.card').isVisible(), true);
    assert.equal(await t.all('.card .role').count(), 0);
  });
});
