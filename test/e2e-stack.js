// The setup that the e2e tests share: DemoTime on the atom app (sandbox/APP-SPEC.md), through the proxy, once for each stack.
// The proxy runs in demo mode, as `npm run demotime:<stack>` does. Each test gets a new browser tab with nothing remembered.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { after, afterEach, before, beforeEach, describe } from 'node:test';
import { createProxy } from '../src/proxy.js';
import { listen } from './fixture-server.js';

const SANDBOX = new URL('../sandbox/', import.meta.url);

// Each entry starts the app of one stack and gives back a server that is not listening yet.
const STACKS = {
  node: async () => (await import('../sandbox/node/server.js')).createApp(),
  react: async () => (await import('../sandbox/react/server.js')).createApp(),
};

// Runs `define(t)` in one suite for each stack. `t` holds the stack name, the page and the helpers below.
// `t.page` and `t.base` are set before each test: read them inside a test, not in `define`.
export function eachStack(define) {
  for (const [stack, start] of Object.entries(STACKS)) {
    describe(`stack ${stack}`, () => {
      const t = helpers(stack);
      let browser, app, proxy;

      before(async () => {
        // Installed Google Chrome: playwright-core downloads no browser.
        browser = await chromium.launch({ channel: 'chrome' });
        app = await start();
        const target = await listen(app);
        proxy = createProxy({ target, specs: new URL(`${stack}/.demotime`, SANDBOX).pathname, demo: target });
        t.base = await listen(proxy);
      });

      after(async () => {
        await browser?.close();
        for (const server of [proxy, app]) server?.close();
      });

      beforeEach(async () => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        t.page = await context.newPage();
      });

      afterEach(() => t.page?.context().close());

      define(t);
    });
  }
}

// One annotation of a screen file of the stack, for example annotation('node', 'items', 'add').
export async function annotation(stack, screen, key) {
  const spec = JSON.parse(await readFile(new URL(`${stack}/.demotime/screens/${screen}.json`, SANDBOX), 'utf8'));
  return spec.annotations[key];
}

function helpers(stack) {
  const t = {
    stack,
    base: null,
    page: null,

    // One part of the bar. The bar is in a shadow root: Playwright looks into it.
    bar: (selector) => t.page.locator(`demotime-bar ${selector}`).first(),

    all: (selector) => t.page.locator(`demotime-bar ${selector}`),

    text: (selector) => t.bar(selector).textContent().then(squash),

    // The motion of the bar and of the cards ends in less time than this.
    settle: () => t.page.waitForTimeout(700),

    // Loads a page of the app as the given user and waits for the bar. It does not open the bar.
    async goto(path, user = 'admin') {
      await t.page.context().addCookies([{ name: 'user', value: user, url: t.base }]);
      await t.page.goto(t.base + path);
      await t.ready();
    },

    // The app shows its page and the bar is there.
    async ready() {
      await t.page.locator('#main').waitFor();
      await t.bar('.pill').waitFor();
    },

    // Loads a page of the app as the given user, with the bar open and its counts shown.
    async open(path, user = 'admin') {
      await t.goto(path, user);
      await t.openBar();
      await t.bar('.summary .stat').waitFor();
    },

    // Opens the bar if it is collapsed.
    async openBar() {
      if (!(await t.isOpen())) await t.bar('.pill').click();
      await t.settle();
    },

    isOpen: async () => (await t.bar('.pill').getAttribute('aria-expanded')) === 'true',

    // Sets a mode on: 'inspect', 'onboarding' or 'states'.
    async mode(name) {
      const button = t.bar(`[data-mode="${name}"]`);
      if ((await button.getAttribute('aria-checked')) !== 'true') await button.click();
      await t.settle();
    },

    // The mode that is on, or null.
    modeOn: () => t.all('[data-mode][aria-checked="true"]').evaluateAll((on) => on[0]?.dataset.mode ?? null),

    // The specs load after the page: wait for the counts. The bar reads a changed page in the next frame, before the
    // browser paints it: wait for that frame, or the counts can be those of the page that nobody sees any more.
    async counts() {
      await t.bar('.summary:has(.stat)').waitFor();
      await t.page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));

      return squash(await t.bar('.summary').textContent());
    },

    // True when the frame `ring` of the bar sits 4 px around the part of the page.
    async framed(ring, part) {
      const [a, b] = await Promise.all([t.bar(ring).boundingBox(), t.page.locator(part).boundingBox()]);

      return Boolean(a && b) && near(a.x, b.x - 4) && near(a.y, b.y - 4) && near(a.width, b.width + 8) && near(a.height, b.height + 8);
    },

    // The page changes its style with a rule only: no element changes, and no event tells it.
    addRule: (rule) =>
      t.page.evaluate((rule) => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(rule);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      }, rule),

    // How many times a script asks for an animation frame in 500 ms. 0: nothing works in each frame.
    frameRequests: () =>
      t.page.evaluate(async () => {
        const real = window.requestAnimationFrame;
        let count = 0;
        window.requestAnimationFrame = (fn) => {
          count += 1;
          return real(fn);
        };
        await new Promise((done) => setTimeout(done, 500));
        window.requestAnimationFrame = real;

        return count;
      }),

    // Which of the three states of /items the page shows: the list, the empty note, the error note.
    shown: () => Promise.all(['#items', '#empty', '#error'].map((part) => t.page.isVisible(part))),

    // What is on top at the middle of the part: the tag name of that element, in lower case.
    async onTop(locator) {
      const box = await locator.boundingBox();

      return t.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.localName ?? null, [box.x + box.width / 2, box.y + box.height / 2]);
    },
  };

  return t;
}

function squash(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function near(a, b) {
  return Math.abs(a - b) < 2;
}
