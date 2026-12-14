// e2e: States on the atom app. A simulated state makes the page look as the real page of that state looks.
// The app shows its real states with `?state=empty` and `?state=error` (sandbox/APP-SPEC.md).
// Each test runs on each stack of the sandbox (see e2e-stack.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annotation, eachStack } from './e2e-stack.js';

const SIMULATED = 'Simulated in your browser. Nothing is sent.';

eachStack((t) => {
  test('States starts at Normal: the real page shows and nothing is marked as simulated', async () => {
    await t.open('/items');
    await t.mode('states');
    assert.equal(await t.text('.sbtn'), 'Normal');
    assert.equal(await t.bar('.simtag').isVisible(), false);
    assert.equal(await t.bar('.sreset').isVisible(), false);
    assert.deepEqual(await t.shown(), [true, false, false]);

    await t.bar('.sbtn').click();
    await t.settle();
    assert.deepEqual(await t.all('.slist .row .rn').evaluateAll((rows) => rows.map((row) => row.textContent.replace(/\s+/g, ' ').trim())), [
      'The items did not load When: The request for the items fails.',
      'No items When: The list has no items.',
    ]);
  });

  test('the state No items makes the page look as the real page with no items looks', async () => {
    await t.open('/items');
    await pick('no-items');
    assert.deepEqual(await look(t.page), await look(await realPage('empty')));
    assert.deepEqual(await t.shown(), [false, true, false]);

    assert.equal(await t.text('.sbtn'), 'No items');
    assert.ok(await t.framed('.ring.sframe', '#empty'));
    assert.match(await t.text('.scard'), /^No items .*When it shows: The list has no items\./);
    assert.ok((await t.text('.scard')).endsWith(SIMULATED));
  });

  test('the state The items did not load makes the page look as the real page with the error looks', async () => {
    await t.open('/items');
    await pick('load-failed');
    assert.deepEqual(await look(t.page), await look(await realPage('error')));
    assert.deepEqual(await t.shown(), [false, false, true]);

    assert.equal(await t.text('.sbtn'), 'The items did not load');
    assert.ok(await t.framed('.ring.sframe', '#error'));
    assert.match(await t.text('.scard'), /^The items did not load .*When it shows: The request for the items fails\./);
    assert.ok((await t.text('.scard')).endsWith(SIMULATED));
  });

  test('Normal puts the real page back', async () => {
    await t.open('/items');
    const before = await look(t.page);

    await pick('no-items');
    assert.notDeepEqual(await look(t.page), before);

    await t.bar('.sreset').click();
    await t.settle();
    assert.deepEqual(await look(t.page), before);
    assert.equal(await t.page.locator('.item').count(), 3);
    assert.equal(await t.text('.sbtn'), 'Normal');
    assert.equal(await t.bar('.simtag').isVisible(), false);
    assert.equal(await t.bar('.sreset').isVisible(), false);
    assert.equal(await t.bar('.ring.sframe').isVisible(), false);
  });

  test('the tag Simulated shows while a state is on, also in Inspect; Inspect reads the simulated page', async () => {
    const error = await annotation(t.stack, 'items', 'error');

    await t.open('/items');
    await pick('load-failed');
    assert.match(await t.text('.simtag'), /^Simulated/);

    await t.mode('inspect');
    assert.match(await t.text('.simtag'), /^Simulated/);
    assert.deepEqual(await t.shown(), [false, false, true]);
    assert.equal(await t.counts(), '6 inspectable · 3 on other tabs');

    await t.page.hover('#error');
    await t.settle();
    assert.equal(await t.text('.card .does'), error.does);
  });

  test('a simulated state is not kept after a reload: the real page shows, with no tag', async () => {
    await t.open('/items');
    await pick('no-items');

    await t.page.reload();
    await t.ready();
    await t.settle();
    assert.deepEqual(await t.shown(), [true, false, false]);
    assert.equal(await t.page.locator('.item').count(), 3);
    assert.equal(await t.bar('.simtag').isVisible(), false);
    assert.equal(await t.isOpen(), true);
  });

  test('a simulated state changes this tab only: a second tab shows the real page', async () => {
    await t.open('/items');
    await pick('no-items');

    const other = await t.page.context().newPage();
    await other.goto(`${t.base}/items`);
    await other.locator('#main').waitFor();
    assert.equal(await other.locator('.item').count(), 3);
    assert.equal(await other.isVisible('#empty'), false);
  });

  test('All errors shows each error state of the page; Normal puts the real page back', async () => {
    await t.open('/items');
    await t.mode('states');
    assert.equal(await t.text('.tog'), 'All errors 1');

    await t.bar('.tog').click();
    await t.settle();
    assert.equal(await t.bar('.tog').getAttribute('aria-pressed'), 'true');
    assert.equal(await t.text('.sbtn'), 'All errors · 1');
    assert.equal(await t.text('.spos'), '1 of 1');
    assert.match(await t.text('.simtag'), /^Simulated/);
    assert.deepEqual(await look(t.page), await look(await realPage('error')));

    await t.bar('.sreset').click();
    await t.settle();
    assert.deepEqual(await t.shown(), [true, false, false]);
    assert.equal(await t.bar('.simtag').isVisible(), false);
  });

  test('All errors frames the error note that it shows', { todo: 'known bug 2: the frame is at the hidden list, a box of 8 px at the top left corner' }, async () => {
    await t.open('/items');
    await t.mode('states');
    await t.bar('.tog').click();
    await t.settle();
    assert.ok(await t.framed('.ring.sframe', '#error'));
  });

  test('with one state on, a different state of the same part can be picked from the list', { todo: 'new bug: with a state on, each state of the hidden list shows as Not on this page and cannot be picked' }, async () => {
    await t.open('/items');
    await pick('no-items');

    await t.bar('.sbtn').click();
    await t.settle();
    assert.equal(await t.bar('.slist .row[data-id="load-failed"]').isDisabled(), false);

    await t.bar('.slist .row[data-id="load-failed"]').click();
    await t.settle();
    assert.deepEqual(await t.shown(), [false, false, true]);
  });

  // Sets States on and picks one state from the list of states.
  async function pick(id) {
    await t.mode('states');
    await t.bar('.sbtn').click();
    await t.bar(`.slist .row[data-id="${id}"]`).click();
    await t.settle();
  }

  // A second tab with the real page of the app in the given state: 'empty' or 'error'. The bar is not opened there.
  async function realPage(state) {
    const page = await t.page.context().newPage();

    await page.goto(`${t.base}/items?state=${state}`);
    await page.locator('#main').waitFor();

    return page;
  }
});

// What a person sees of /items: the position, the size and the text of each part. A hidden part has no size and no text.
function look(page) {
  return page.evaluate(() =>
    ['h1', '#add', '#items', '#empty', '#error'].map((selector) => {
      const part = document.querySelector(selector);
      const box = part?.getBoundingClientRect();

      if (!box?.width) return { selector, hidden: true };

      return {
        selector,
        box: [box.x, box.y, box.width, box.height].map(Math.round),
        text: part.textContent.replace(/\s+/g, ' ').trim(),
      };
    }),
  );
}
