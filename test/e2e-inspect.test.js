// e2e: Inspect on the atom app. The cards show the text of the screen files, and a click on an annotated part does not reach the page.
// Each test runs on each stack of the sandbox (see e2e-stack.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annotation, eachStack } from './e2e-stack.js';

eachStack((t) => {
  test('the hover card of Add shows the text of the screen file, and a frame marks the part', async () => {
    const add = await annotation(t.stack, 'items', 'add');

    await t.open('/items');
    await t.mode('inspect');
    await t.page.hover('#add');
    await t.settle();

    assert.ok(await t.framed('.ring', '#add'));
    assert.equal(await t.text('.card .title'), 'Add item');
    assert.equal(await t.text('.card .meta'), 'add·LinkVerified');
    assert.equal(await t.text('.card .does'), add.does);
    assert.equal(await t.text('.card .fact .text'), add.opens);
    assert.equal(await t.text('.card .rule'), add.permission.rule);
    assert.equal(await t.text('.card .evidence .count'), String(add.evidence.length + add.permission.evidence.length));
    assert.equal(await t.text('.card .foot'), 'Click to pin and read everything');
  });

  test('the card follows the pointer from part to part, and closes on a part without an annotation', async () => {
    const [user, items] = await Promise.all([annotation(t.stack, 'items', 'user'), annotation(t.stack, 'items', 'items')]);

    await t.open('/items');
    await t.mode('inspect');
    // The card of the user part is at the right side: it does not cover the list.
    await t.page.hover('#user');
    await t.settle();
    assert.equal(await t.text('.card .does'), user.does);

    // The pointer moves as the pointer of a person does: no check of the element below it.
    const row = await t.page.locator('#items .item >> nth=2').boundingBox();
    await t.page.mouse.move(row.x + row.width / 2, row.y + row.height / 2, { steps: 5 });
    await t.settle();
    assert.equal(await t.text('.card .does'), items.does);
    assert.ok(await t.framed('.ring', '#items'));

    const title = await t.page.locator('h1').boundingBox();
    await t.page.mouse.move(title.x + title.width / 2, title.y + title.height / 2, { steps: 5 });
    await t.settle();
    assert.equal(await t.bar('.card').isVisible(), false);
    assert.equal(await t.bar('.ring').isVisible(), false);
  });

  test('a click on an annotated link pins its card and does not open the link; Escape closes the card', async () => {
    await t.open('/items');
    await t.mode('inspect');
    await t.page.click('#add');
    await t.settle();

    assert.equal(t.page.url(), `${t.base}/items`);
    assert.equal(await t.page.isVisible('#items'), true);
    assert.equal(await t.text('.card .foot'), 'PinnedEsc to close');

    // The pinned card stays when the pointer goes away, and its Evidence list opens.
    await t.page.hover('h1');
    await t.settle();
    assert.equal(await t.bar('.card').isVisible(), true);
    await t.bar('.card .evidence summary').click();
    assert.equal(await t.bar('.card .evidence .file').isVisible(), true);

    await t.page.keyboard.press('Escape');
    await t.settle();
    assert.equal(await t.bar('.card').isVisible(), false);
    assert.equal(await t.modeOn(), 'inspect');
  });

  test('a click on Delete and on the user picker does nothing to the app while Inspect is on', async () => {
    const remove = await annotation(t.stack, 'items', 'delete');

    await t.open('/items');
    await t.mode('inspect');
    await t.page.click('.item:first-child .delete');
    await t.settle();
    assert.equal(await t.text('.card .does'), remove.does);
    assert.equal(await t.page.locator('.item').count(), 3);

    await t.page.keyboard.press('Escape');
    await t.page.click('#sidebar-toggle');
    await t.settle();
    assert.equal(await t.page.isVisible('#sidebar'), true);
  });

  test('with Inspect off again, the same click opens the link', async () => {
    await t.open('/items');
    await t.mode('inspect');
    await t.bar('[data-mode="inspect"]').click();
    await t.settle();
    assert.equal(await t.modeOn(), null);

    await t.page.click('#add');
    await t.page.locator('#name').waitFor();
    assert.equal(t.page.url(), `${t.base}/items/new`);
  });

  test('Escape with no card open sets Inspect off; the bar stays open', async () => {
    await t.open('/items');
    await t.mode('inspect');
    await t.page.keyboard.press('Escape');
    await t.settle();

    assert.equal(await t.modeOn(), null);
    assert.equal(await t.isOpen(), true);
  });

  test('the counts: admin and viewer on /items, and the form of /items/new', async () => {
    await t.open('/items', 'admin');
    assert.equal(await t.counts(), '7 inspectable · 2 on other tabs');
    assert.equal(await t.bar('.unresolved').isVisible(), false);

    await t.open('/items/new', 'admin');
    assert.equal(await t.counts(), '2 inspectable · 1 on other tabs');

    await t.open('/items', 'viewer');
    assert.equal(await t.counts(), '4 inspectable · 4 on other tabs');
    assert.equal(await t.text('.unresolved summary'), '1 unresolved');
  });

  test('a hidden part is counted "on other tabs": the list in the empty state, the modal until Save opens it', async () => {
    await t.open('/items?state=empty');
    assert.deepEqual(await t.shown(), [false, true, false]);
    // Hidden: the list, its first Delete (not found) and the error note. Shown now: the empty note.
    assert.equal(await t.counts(), '6 inspectable · 2 on other tabs');
    assert.equal(await t.text('.unresolved summary'), '1 unresolved');

    await t.mode('inspect');
    await t.page.hover('#empty');
    await t.settle();
    assert.equal(await t.text('.card .does'), (await annotation(t.stack, 'items', 'empty')).does);

    await t.open('/items/new');
    assert.equal(await t.counts(), '2 inspectable · 1 on other tabs');
    // The field is necessary: without a name, Save does not open the modal.
    await t.page.fill('#name', 'Delta');
    await t.page.click('#save');
    await t.page.locator('#confirm[open]').waitFor();
    await t.settle();
    assert.equal(await t.counts(), '3 inspectable');
  });

  test('?dir=rtl: the frame and the card follow the mirrored page', async () => {
    await t.open('/items?dir=rtl');
    await t.mode('inspect');
    await t.page.hover('#add');
    await t.settle();

    assert.ok(await t.framed('.ring', '#add'));
    assert.equal(await t.bar('.card').getAttribute('dir'), 'rtl');
    assert.equal(await t.text('.card .title'), 'Add item');

    // The card is fully in the window and does not cover the part.
    const [card, part] = await Promise.all([t.bar('.card').boundingBox(), t.page.locator('#add').boundingBox()]);
    assert.ok(card.x >= 0 && card.x + card.width <= 1280, 'the card is in the window');
    assert.ok(card.y >= part.y + part.height || card.y + card.height <= part.y || card.x >= part.x + part.width || card.x + card.width <= part.x, 'the card does not cover the part');

    await t.page.hover('#nav-items');
    await t.settle();
    assert.ok(await t.framed('.ring', '#nav-items'));
  });

  test('a layout change that no attribute shows: the frame follows the part', async () => {
    await t.open('/items');
    await t.mode('inspect');
    await t.page.click('#add');
    await t.settle();
    assert.ok(await t.framed('.ring', '#add'));

    // A style rule of the page hides the sidebar: #main moves, and no element changes.
    await t.page.evaluate(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('#sidebar { display: none }');
      document.adoptedStyleSheets = [sheet];
    });
    await t.settle();
    assert.ok(await t.framed('.ring', '#add'));
  });

  test('an open modal: the bar and the card are on top of it and can be used', async () => {
    await t.open('/items/new');
    await t.page.fill('#name', 'Delta');
    await t.page.click('#save');
    await t.page.locator('#confirm[open]').waitFor();
    assert.equal(await t.onTop(t.bar('.pill')), 'demotime-bar');

    await t.mode('inspect');
    await t.page.hover('#confirm-ok');
    await t.settle();
    assert.equal(await t.onTop(t.bar('.card')), 'demotime-bar');
  });

  test('a second modal on the first one: the bar is on top of the last one, and goes back when they close', async () => {
    await t.open('/items/new');
    await t.page.fill('#name', 'Delta');
    await t.page.click('#save');
    await t.page.locator('#confirm[open]').waitFor();
    await t.page.evaluate(() => {
      const second = document.createElement('dialog');
      second.id = 'second';
      second.textContent = 'Second';
      // Before #confirm in the document: the order of opening decides which one is on top.
      document.body.prepend(second);
      second.showModal();
    });
    await t.settle();
    await assertUsable();

    // The page removes the dialog that the bar is in.
    await t.page.evaluate(() => document.querySelector('#second').remove());
    await t.settle();
    await assertUsable();

    await t.page.evaluate(() => document.querySelector('#confirm').close());
    await t.settle();
    await assertUsable();
    assert.equal(await t.page.evaluate(() => document.querySelector('demotime-bar').parentNode === document.documentElement), true);
    assert.equal(await t.page.locator('demotime-bar').getAttribute('popover'), null);
  });

  test('a modal closes and opens again at once: the bar stays on top of it', async () => {
    await t.open('/items/new');
    await reopen('#confirm');
    await assertUsable();

    // The bar is already in the dialog.
    await reopen('#confirm');
    await assertUsable();
    assert.equal(await t.frameRequests(), 0);
  });

  test('two modals, and one of them closes and opens again at once: the bar is on top of that one', async () => {
    await t.open('/items/new');
    await t.page.evaluate(() => {
      const second = document.createElement('dialog');
      second.id = 'second';
      second.textContent = 'Second';
      document.body.append(second);
      document.querySelector('#confirm').showModal();
      second.showModal();
    });
    await t.settle();
    await assertUsable();

    await reopen('#confirm');
    await assertUsable();

    await reopen('#second');
    await assertUsable();

    await reopen('#second');
    await assertUsable();
  });

  // The page closes a dialog and opens it again as a modal, with no time between the two.
  async function reopen(selector) {
    await t.page.evaluate((selector) => {
      const dialog = document.querySelector(selector);
      dialog.close();
      dialog.showModal();
    }, selector);
    await t.settle();
  }

  // The bar is on top of the page and takes clicks: the pill collapses it and opens it again.
  async function assertUsable() {
    assert.equal(await t.onTop(t.bar('.pill')), 'demotime-bar');

    await t.bar('.pill').click();
    await t.settle();
    assert.equal(await t.isOpen(), false);

    await t.bar('.pill').click();
    await t.settle();
    assert.equal(await t.isOpen(), true);
  }
});
