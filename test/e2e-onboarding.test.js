// e2e: Onboarding on the atom app. The tours of the screen files run on the real page: Explore, then Guided.
// Each test runs on each stack of the sandbox (see e2e-stack.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annotation, eachStack } from './e2e-stack.js';

// The tour look-around of the screen file items.json: the part and the text of each step.
const LOOK_AROUND = [
  { part: '#nav-items', key: 'nav-items', text: 'The sidebar has the pages of the app' },
  { part: '#sidebar-toggle', key: 'sidebar-toggle', text: 'Menu opens and closes the sidebar' },
  { part: '#user', key: 'user', text: 'Change the user here' },
];

const NOT_ON_SCREEN = 'This part is not on screen right now.';

eachStack((t) => {
  test('Onboarding starts with the tour of this page; the job list shows each tour and changes the tour', async () => {
    await t.open('/items');
    await t.mode('onboarding');
    assert.equal(await t.text('.job'), 'Look around');
    assert.equal(await t.all('.mid .step').count(), 3);

    await t.bar('.job').click();
    await t.settle();
    assert.match(await t.text('.jrow[data-uid="items:look-around"]'), /^Look around 3 steps.*Open now$/);
    assert.match(await t.text('.jrow[data-uid="items:add-item"]'), /^Add an item 5 steps · 2 pages.*Draft$/);

    await t.bar('.jrow[data-uid="items:add-item"]').click();
    await t.settle();
    assert.equal(await t.bar('.sheet').isVisible(), false);
    assert.equal(await t.text('.job'), 'Add an item');
    assert.equal(await t.text('.mid'), '1 Add 2 Name 3 Save 4 Confirm 5 List');
  });

  test('Explore: the pointer on a step shows its text and frames its part; away from the steps, both go', async () => {
    await startOnboarding('explore');

    for (const [i, step] of LOOK_AROUND.entries()) {
      const { does } = await annotation(t.stack, 'items', step.key);

      await t.bar(`.step[data-i="${i}"]`).hover();
      await t.settle();
      assert.equal(await t.text('.tip'), `${i + 1} ${step.text} ${does}`);
      assert.ok(await t.framed('.ring.frame', step.part), `step ${i + 1} frames ${step.part}`);
    }

    await t.page.mouse.move(700, 500);
    await t.settle();
    assert.equal(await t.bar('.tip').isVisible(), false);
    assert.equal(await t.bar('.ring.frame').isVisible(), false);
  });

  test('Explore: a step of a different page tells which page it is on', async () => {
    await startOnboarding('explore', 'add-item');
    assert.deepEqual(await t.all('.mid .step').evaluateAll((steps) => steps.map((step) => step.classList.contains('elsewhere'))), [
      false,
      true,
      true,
      true,
      false,
    ]);

    await t.bar('.step[data-i="1"]').hover();
    await t.settle();
    assert.equal(await t.text('.tip'), '2 Type the name of the item This step is on the New item page.');
    assert.equal(await t.bar('.ring.frame').isVisible(), false);
  });

  test('Guided: Start shows step 1 with its card and its frame; Next and Back change the step', async () => {
    await startOnboarding('guided');
    assert.equal(await t.text('.mid'), 'Start tour 3 steps');

    await t.bar('.start').click();
    await t.settle();
    await assertStep(1);
    assert.equal(await t.bar('.b-back').isDisabled(), true);

    await t.bar('.b-next').click();
    await t.settle();
    await assertStep(2);

    await t.bar('.b-next').click();
    await t.settle();
    await assertStep(3);
    assert.equal(await t.text('.b-next'), 'Done');

    await t.bar('.b-back').click();
    await t.settle();
    await assertStep(2);
  });

  test('Guided: the arrow keys change the step', async () => {
    await startOnboarding('guided');
    await t.bar('.start').click();
    await t.settle();

    await t.page.keyboard.press('ArrowRight');
    await t.settle();
    await assertStep(2);

    await t.page.keyboard.press('ArrowLeft');
    await t.settle();
    await assertStep(1);
  });

  test('Guided: a click on the page does not reach the app while the tour runs', async () => {
    await startOnboarding('guided');
    await t.bar('.start').click();
    await t.settle();

    const add = await t.page.locator('#add').boundingBox();
    await t.page.mouse.click(add.x + 5, add.y + 5);
    await t.settle();
    assert.equal(t.page.url(), `${t.base}/items`);
    await assertStep(1);
  });

  test('Guided: End tour stops the tour and Onboarding stays on', async () => {
    await startOnboarding('guided');
    await t.bar('.start').click();
    await t.bar('.b-next').click();
    await t.settle();

    await t.bar('.end').click();
    await t.settle();
    await assertNoTour('Start tour 3 steps');
  });

  test('Guided: Done on the last step ends the tour', async () => {
    await startOnboarding('guided');
    await t.bar('.start').click();
    await t.bar('.b-next').click();
    await t.bar('.b-next').click();
    await t.settle();

    await t.bar('.b-next').click();
    await t.settle();
    await assertNoTour('Start tour 3 steps');
  });

  test('Guided, tour add-item: step 1 frames Add and shows who can use it', async () => {
    const add = await annotation(t.stack, 'items', 'add');

    await startOnboarding('guided', 'add-item');
    assert.equal(await t.text('.mid'), 'Start tour 5 steps');

    await t.bar('.start').click();
    await t.settle();
    assert.equal(await t.text('.tstat'), 'Step 1 of 5');
    assert.equal(await t.text('.tcard .ttitle'), 'Open the form for a new item');
    assert.equal(await t.text('.tcard .ttext'), add.does);
    assert.deepEqual(await t.all('.tcard .role').allTextContents(), ['admin: allowed', 'viewer: denied']);
    assert.ok(await t.framed('.ring.frame', '#add'));
    assert.equal(await t.bar('.b-next').isDisabled(), false);
  });

  test('Guided: the part of the step goes off screen: the frame goes and the card tells it', async () => {
    await startOnboarding('guided');
    await t.bar('.start').click();
    await t.settle();

    // The app closes its sidebar with the attribute `hidden`. A click on Menu cannot do it: the tour blocks the click.
    await t.page.evaluate(() => {
      document.querySelector('#sidebar').hidden = true;
    });
    await t.settle();
    assert.equal(await t.bar('.ring.frame').isVisible(), false);
    assert.equal(await t.text('.tcard .where'), NOT_ON_SCREEN);
  });

  test('Guided: the frame follows a move that no event tells, and stops when the tour ends', async () => {
    await startOnboarding('guided', 'add-item');
    await t.bar('.start').click();
    await t.settle();
    assert.ok(await t.framed('.ring.frame', '#add'));

    await t.addRule('#main { padding-top: 90px }');
    await t.settle();
    assert.ok(await t.framed('.ring.frame', '#add'));

    await t.bar('.end').click();
    await t.settle();
    assert.equal(await t.frameRequests(), 0);
  });

  test('Guided: a style rule hides the part of the step: the frame goes and the card tells it', async () => {
    await startOnboarding('guided', 'add-item');
    await t.bar('.start').click();
    await t.settle();

    await t.addRule('#add { display: none }');
    await t.settle();
    assert.equal(await t.bar('.ring.frame').isVisible(), false);
    assert.equal(await t.text('.tcard .where'), NOT_ON_SCREEN);
  });

  test('Guided, tour add-item: Back goes to the page from which the tour opened the form', async () => {
    await startOnboarding('guided', 'add-item');
    await t.bar('.start').click();
    await t.settle();
    await t.bar('.b-next').click();
    await t.page.waitForURL('**/items/new');
    await t.ready();
    await t.settle();
    assert.equal(await t.text('.tstat'), 'Step 2 of 5');

    await t.bar('.b-back').click();
    await t.page.waitForURL('**/items');
    await t.ready();
    await t.settle();
    assert.equal(await t.text('.tstat'), 'Step 1 of 5');
    assert.ok(await t.framed('.ring.frame', '#add'));
  });

  test('Guided, tour add-item: Back is disabled when the list is not the page before in the history', async () => {
    await t.open('/items/new');
    await t.page.click('#nav-items');
    await t.page.locator('#items').waitFor();
    await t.ready();
    await t.settle();
    await t.page.goBack();
    await t.page.locator('#name').waitFor();
    await t.ready();
    await t.settle();

    await t.mode('onboarding');
    await t.bar('[data-type="guided"]').click();
    await t.settle();
    await t.bar('.start').click();
    await t.settle();
    assert.equal(await t.text('.tstat'), 'Step 2 of 5');
    assert.equal(await t.bar('.b-back').isDisabled(), true);

    // The arrow key does the same as Back.
    await t.page.keyboard.press('ArrowLeft');
    await t.settle();
    assert.equal(t.page.url(), `${t.base}/items/new`);
    assert.equal(await t.text('.tstat'), 'Step 2 of 5');
  });

  if (t.stack === 'react') {
    test('Guided, tour add-item: Next on step 1 opens the form and shows step 2', async () => {
      await startOnboarding('guided', 'add-item');
      await t.bar('.start').click();
      await t.settle();

      await t.bar('.b-next').click();
      await t.page.waitForURL('**/items/new');
      await t.settle();
      assert.equal(await t.text('.tstat'), 'Step 2 of 5');
      assert.ok(await t.framed('.ring.frame', '#name'));
    });

    test('Guided, tour add-item: the tour goes on through each change of route up to Done', async () => {
      await startOnboarding('guided', 'add-item');
      await t.bar('.start').click();
      await t.settle();
      await t.bar('.b-next').click();
      await t.page.waitForURL('**/items/new');
      await t.settle();

      await t.page.fill('#name', 'Delta');
      await t.bar('.b-next').click();
      await t.settle();
      await t.bar('.b-next').click();
      await t.settle();
      assert.equal(await t.text('.tstat'), 'Step 4 of 5');
      assert.equal(await t.text('.tcard .where'), NOT_ON_SCREEN);

      // Save opens the modal: the part of step 4 appears, and the step frames it.
      await t.page.click('#save');
      await t.settle();
      assert.ok(await t.framed('.ring.frame', '#confirm-ok'));

      await t.page.click('#confirm-ok');
      await t.page.waitForURL('**/items');
      await t.settle();
      assert.equal(await t.text('.tstat'), 'Step 5 of 5');
      assert.ok(await t.framed('.ring.frame', '#items'));

      await t.bar('.b-next').click();
      await t.settle();
      await assertNoTour('Start tour 5 steps');
    });

    test('Guided, tour add-item: Back of the browser to a page that is not the next one ends the tour', async () => {
      await startOnboarding('guided', 'add-item');
      await t.bar('.start').click();
      await t.settle();
      await t.bar('.b-next').click();
      await t.page.waitForURL('**/items/new');
      await t.settle();
      assert.equal(await t.text('.tstat'), 'Step 2 of 5');

      await t.page.goBack();
      await t.page.locator('#items').waitFor();
      await t.settle();
      // The bar offers the first tour of this page again.
      await assertNoTour('Start tour 3 steps');
    });
  }

  // The node app keeps its items in the server: this test adds the item Delta and deletes it again. It is the last test.
  if (t.stack === 'node') {
    test('Guided, tour add-item: the tour continues on the form page and comes back to the list', async () => {
      await startOnboarding('guided', 'add-item');
      await t.bar('.start').click();
      await t.settle();

      await t.bar('.b-next').click();
      await t.page.waitForURL('**/items/new');
      await t.ready();
      await t.settle();
      assert.equal(await t.isOpen(), true);
      assert.equal(await t.text('.tstat'), 'Step 2 of 5');
      assert.equal(await t.text('.tcard .ttitle'), 'Type the name of the item');
      assert.ok(await t.framed('.ring.frame', '#name'));

      await t.page.fill('#name', 'Delta');
      await t.bar('.b-next').click();
      await t.settle();
      assert.equal(await t.text('.tstat'), 'Step 3 of 5');
      assert.ok(await t.framed('.ring.frame', '#save'));

      // The part of step 4 is in the modal, and the modal is closed: Next waits for the person to open it.
      await t.bar('.b-next').click();
      await t.settle();
      assert.equal(await t.text('.tstat'), 'Step 4 of 5');
      assert.equal(await t.text('.tcard .where'), NOT_ON_SCREEN);
      assert.equal(await t.bar('.ring.frame').isVisible(), false);
      assert.equal(await t.bar('.b-next').isDisabled(), true);

      await t.page.click('#save');
      await t.page.click('#confirm-ok');
      await t.page.waitForURL('**/items');
      await t.ready();
      await t.settle();
      assert.equal(await t.text('.tstat'), 'Step 5 of 5');
      assert.equal(await t.text('.tcard .ttitle'), 'Find the new item in the list');
      assert.ok(await t.framed('.ring.frame', '#items'));
      assert.equal(await t.page.locator('.item', { hasText: 'Delta' }).count(), 1);

      await t.bar('.b-next').click();
      await t.settle();
      await assertNoTour('Start tour 5 steps');

      await t.page.keyboard.press('Escape');
      await t.settle();
      assert.equal(await t.modeOn(), null);
      await t.page.click('[aria-label="Delete Delta"]');
      await t.page.locator('.item', { hasText: 'Delta' }).waitFor({ state: 'detached' });
      assert.equal(await t.page.locator('.item').count(), 3);
    });
  }

  // Opens /items with Onboarding on, the given tour and the given type: 'explore' or 'guided'.
  async function startOnboarding(type, tour = 'look-around') {
    await t.open('/items');
    await t.mode('onboarding');

    if (tour !== 'look-around') {
      await t.bar('.job').click();
      await t.bar(`.jrow[data-uid="items:${tour}"]`).click();
      await t.settle();
    }

    await t.bar(`[data-type="${type}"]`).click();
    await t.settle();
  }

  // The bar, the card and the frame show the given step of the tour look-around. The first step is 1.
  async function assertStep(number) {
    const step = LOOK_AROUND[number - 1];
    const { does } = await annotation(t.stack, 'items', step.key);

    assert.equal(await t.text('.tstat'), `Step ${number} of 3`);
    assert.equal(await t.text('.tcard .tname'), 'Look around');
    assert.equal(await t.text('.tcard .tcount'), `${number} of 3`);
    assert.equal(await t.text('.tcard .ttitle'), step.text);
    assert.equal(await t.text('.tcard .ttext'), does);
    assert.ok(await t.framed('.ring.frame', step.part), `step ${number} frames ${step.part}`);
  }

  // No tour runs: no card and no frame. Onboarding is on and the bar offers the start of the tour again.
  async function assertNoTour(startText) {
    assert.equal(await t.bar('.tcard').isVisible(), false);
    assert.equal(await t.bar('.ring.frame').isVisible(), false);
    assert.equal(await t.modeOn(), 'onboarding');
    assert.equal(await t.text('.mid'), startText);
    assert.equal(await t.page.evaluate(() => sessionStorage.getItem('demotime:tour')), null);
  }
});
