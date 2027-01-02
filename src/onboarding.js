// DemoTime Onboarding: the tours of a screen, step by step. Explore (free roam) or Guided (a tour with a soft dim).
// The functions before createOnboarding have no DOM access at import time, so Node tests can import this file.
import { routeOf } from './match.js';
import { EASE_IN, EASE_OUT, FLY, GLIDE, POP, cancelAll, clamp, mover, place, reduced, viewport } from './motion.js';

const ID = /^[A-Za-z0-9-]+$/;
const STATUSES = ['verified', 'needs-confirmation'];
const GOES = ['link', 'send'];

// Reads the `tours` list of a screen spec. A broken rule does not stop the bar: it becomes a problem
// for the unresolved list, and the tour shows what it can. A tour without steps is left out.
// A step can be on another page: its "screen" names that page's spec in `screens` (a Map of name to spec).
export function checkTours(spec, screens = new Map()) {
  const tours = [];
  const problems = [];
  const list = spec.tours ?? [];
  const screen = spec.screen ?? 'screen';
  const specOf = (name) => (name === screen ? spec : (screens.get(name) ?? null));
  const same = (a, b) => samePage({ screen: a, spec: specOf(a) }, { screen: b, spec: specOf(b) });
  if (!Array.isArray(list)) return { tours, problems: [{ tour: '', message: '"tours" must be a list' }] };

  const seen = new Set();
  list.forEach((raw, n) => {
    const good = typeof raw?.id === 'string' && ID.test(raw.id);
    const id = good ? raw.id : `tour-${n + 1}`;
    const say = (message) => problems.push({ tour: id, message });
    if (!good) say('"id" must use letters, digits and "-" only');
    const twice = seen.has(id);
    if (twice) say('"id" is used twice');
    seen.add(id);

    let title = typeof raw?.title === 'string' ? raw.title.trim() : '';
    if (!title) {
      say('"title" is missing');
      title = sentence(id);
    } else if (title.length > 40) say('"title" is longer than 40 characters');
    if (raw?.status !== undefined && !STATUSES.includes(raw.status)) say('"status" must be "verified" or "needs-confirmation"');

    const rawSteps = Array.isArray(raw?.steps) ? raw.steps : [];
    if (!rawSteps.length) return say('"steps" is empty');

    const steps = rawSteps.map((s, i) => {
      const where = `step ${i + 1}`;
      const page = typeof s?.screen === 'string' && s.screen ? s.screen : screen;
      const pageSpec = specOf(page);
      if (!pageSpec) say(`${where}: screen "${page}" has no file`);
      const annotations = pageSpec?.annotations ?? {};
      const key = typeof s?.key === 'string' ? s.key : '';
      const ann = Object.hasOwn(annotations, key) ? annotations[key] : null;
      if (pageSpec && !ann) {
        say(page === screen ? `${where}: "${key}" is not an annotation in this file` : `${where}: "${key}" is not an annotation of screen "${page}"`);
      }
      let short = typeof s?.short === 'string' ? s.short.trim() : '';
      if (!short) {
        say(`${where}: "short" is missing`);
        short = String(i + 1);
      } else if (short.length > 12) say(`${where}: "short" is longer than 12 characters`);
      let stepTitle = typeof s?.title === 'string' ? s.title.trim() : '';
      if (!stepTitle) {
        say(`${where}: "title" is missing`);
        stepTitle = short;
      } else if (stepTitle.length > 60) say(`${where}: "title" is longer than 60 characters`);
      const text = typeof s?.text === 'string' ? s.text : (ann?.does ?? '');
      const go = GOES.includes(s?.go) ? s.go : null;
      if (s?.go !== undefined && !go) say(`${where}: "go" must be "link" or "send"`);
      if (go && s?.press === true) say(`${where}: "go" and "press" cannot be on the same step`);
      return { key, screen: page, short, title: stepTitle, text, press: s?.press === true, go, known: Boolean(ann) };
    });

    // A page change needs "go" on the last step before it, and "go" needs a page change after it.
    steps.forEach((s, i) => {
      const changes = i + 1 < steps.length && !same(steps[i + 1].screen, s.screen);
      if (changes && !s.go) say(`step ${i + 1}: the next step is on another page, so this step needs "go"`);
      if (!changes && s.go) say(`step ${i + 1}: "go" needs the next step on another page`);
    });

    const presses = steps.flatMap((s, i) => (s.press ? [i] : []));
    if (presses.length > 1) say('"press" is on more than 1 step');
    // One entry for each page: the first of its files that the tour uses.
    const names = steps.map((s) => s.screen);
    const pages = names
      .filter((name, i) => names.findIndex((other) => same(other, name)) === i)
      .map((name) => {
        const siblings = [...screens.keys()].filter((other) => same(other, name)).map(specOf);
        return { screen: name, title: pageTitle([specOf(name), ...siblings], name) };
      });
    const uid = `${screen}:${id}${twice ? `#${n + 1}` : ''}`;
    tours.push({ uid, screen, id, title, draft: raw.status !== 'verified', tab: presses[0] ?? -1, steps, pages });
  });
  return { tours, problems };
}

// Two steps are on the same page when their files have the same "match". A file can be missing, or have no "match":
// then only its own steps are on its page. Each step is { screen, spec }.
export function samePage(a, b) {
  return a.screen === b.screen || (typeof a.spec?.match === 'string' && a.spec.match === b.spec?.match);
}

// Keys that more than 1 tour uses on the same page (such as the shared Next button). They say nothing about
// which tour is on screen.
export function sharedKeys(tours) {
  const count = new Map();
  for (const t of tours) {
    for (const k of new Set(t.steps.map((s) => `${s.screen ?? t.screen}|${s.key}`))) count.set(k, (count.get(k) ?? 0) + 1);
  }
  return new Set([...count].filter(([, n]) => n > 1).map(([k]) => k));
}

// The tour the bar shows: the one whose tab is selected, else the one with most of its own steps on screen,
// else the first. Each tour is { selected, own }.
export function pickJob(jobs) {
  const open = jobs.findIndex((j) => j.selected);
  if (open >= 0) return open;
  let best = 0;
  let most = 0;
  jobs.forEach((j, i) => {
    if (j.own > most) {
      most = j.own;
      best = i;
    }
  });
  return best;
}

// A tab counts as selected when it, or the li around it, has aria-selected="true" or the class active.
export function isSelectedTab(el) {
  return el.getAttribute('aria-selected') === 'true' || el.classList.contains('active') || Boolean(el.closest('li')?.classList.contains('active'));
}

// The tour may click only a tab that stays on the page. It must be a tab, and what the click activates must be safe:
// a link to "#...", a javascript: link, a link without href, a button of type "button", or no link, button or form
// control around it at all. A button without a type submits a form, so it is refused. The check cannot see page scripts.
export function isSafeTab(el) {
  const tab = el.getAttribute('role') === 'tab' || Boolean(el.closest('[role="tablist"], .nav-tabs'));
  if (!tab) return false;
  const hit = el.closest('a[href], button, input, select, textarea, label, summary');
  if (!hit) return true;
  if (hit.localName === 'a') {
    const href = hit.getAttribute('href').trim();
    return href === '' || href.startsWith('#') || /^javascript:/i.test(href);
  }
  return hit.localName === 'button' && (hit.getAttribute('type') ?? '').toLowerCase() === 'button';
}

// The press guard lets an event through only when it comes from the element the tour is pressing.
export function isPressEvent(pressed, e) {
  return pressed !== null && e.composedPath().includes(pressed);
}

// The tour may open only a plain link to another page, in this tab. A link to a hash route ("#/garage") is such a
// link: a hash router shows another page for it. A link to an anchor ("#top") is not.
export function isPageLink(el) {
  if (el.localName !== 'a') return false;
  const href = (el.getAttribute('href') ?? '').trim();
  const target = (el.getAttribute('target') ?? '').toLowerCase();
  if (href === '' || (href.startsWith('#') && !href.startsWith('#/')) || el.hasAttribute?.('download') || (target !== '' && target !== '_self')) return false;
  // Parse as the browser does (it drops tabs and control characters), so a hidden "javascript:" shows as its protocol.
  let url, base;
  try {
    base = new URL(el.baseURI || 'http://local/');
    url = new URL(href, base);
  } catch {
    return false;
  }
  return (url.protocol === 'http:' || url.protocol === 'https:') && (!el.baseURI || url.origin === base.origin);
}

// The guard steps aside only for a running tour (step index i of tour t) in demo mode, at a "go": "send"
// step that is on this page (`here` holds the screen names of this page).
export function sendOpen(t, i, demo, here) {
  const step = t && Number.isInteger(i) ? t.steps[i] : null;
  return Boolean(step) && demo === true && step.go === 'send' && here.includes(step.screen ?? t.screen);
}

// Where a tour kept by the page before goes on, on this page. `saved` is { uid, i, from }: the step to show next
// and the screen of the page that was left. `here` holds the screen names of this page.
// { i, again: false }: step i is on this page. { i, again: true }: the page that was left came back (for example
// the server found an error in the form), so the tour stays on its last step there. null: the tour ends.
export function resumeAt(saved, t, here) {
  if (!saved || !t || !Number.isInteger(saved.i) || !t.steps[saved.i]) return null;
  if (here.includes(t.steps[saved.i].screen)) return { i: saved.i, again: false };
  const left = t.steps[saved.i - 1];
  if (left && left.screen === saved.from && here.includes(left.screen)) return { i: saved.i - 1, again: true };
  return null;
}

// What Back does on step i: 'step' (the step before is on this page), 'history' (it is on the page before, which
// a link opened, and this page was opened from there: the browser goes back), or 'none'.
export function backFrom(t, i, here, cameFrom) {
  if (i <= 0) return 'none';
  const before = t.steps[i - 1];
  if (here.includes(before.screen)) return 'step';
  return before.go === 'link' && cameFrom.includes(before.screen) ? 'history' : 'none';
}

function sentence(text) {
  const words = String(text).replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// A page's name in the bar: the first "title" in its files, else the screen name.
function pageTitle(specs, name) {
  const titled = specs.find((spec) => typeof spec?.title === 'string' && spec.title.trim());
  return titled ? titled.title.trim() : name;
}

function squash(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

const TYPE_KEY = 'demotime:onboarding-type';
const STYLE_KEY = 'demotime:explore-style';
const DONE_KEY = 'demotime:done:';

// The Onboarding UI. It lives in the bar's shadow root: its controls in `slot` (inside the bar); the frame,
// the cards and the tour list immediately before the bar. The bar calls update() after each page check, setOn() when
// the mode changes, and escape() on Escape. `screensOf` gives the screen names of a path. `setGuard` sets the bar's press guard; `icon`, `esc` and `roleChip` are the bar's.
export function createOnboarding({ bar, slot, modeButton, setGuard, icon, esc, roleChip, isDemo = () => false, follow = () => {}, screensOf = () => [] }) {
  const css = document.createElement('style');
  css.textContent = STYLES;
  const layer = node('div', 'layer');
  const ring = node('div', 'ring frame');
  const tipEl = node('div', 'tip', '<div class="tb"></div><span class="notch" aria-hidden="true"></span>');
  const card = node('div', 'tcard', '<div class="tbody"></div><span class="notch" aria-hidden="true"></span>');
  const sheet = node('div', 'sheet');
  for (const el of [ring, tipEl, card, sheet]) el.hidden = true;
  tipEl.setAttribute('role', 'status');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Guided tour');
  // Before the bar, so the bar paints on top: the guided dim never covers it.
  bar.before(css, layer, ring, tipEl, card, sheet);
  // The spring for the CSS transitions: labels that open, numbers that grow.
  for (const el of [slot, layer]) el.style.setProperty('--pop', POP);
  const cbody = card.querySelector('.tbody');
  const floorY = () => bar.getBoundingClientRect().top - 8;

  let on = false;
  let tours = [];
  let entries = [];
  let here = []; // the screen names of this page
  let path = routeOf(location); // the route that `here` belongs to: the path, with the hash route if there is one
  let pathname = location.pathname; // the path alone, without the hash route
  let routed = false; // a single-page app changed the route: the referrer is not the page before any more
  let problems = [];
  let jobUid = null; // the tour in the bar
  let autoUid = null; // the tour of the open tab
  let type = load(TYPE_KEY, ['explore', 'guided'], 'explore');
  let exploreStyle = load(STYLE_KEY, ['bar', 'flashlight'], 'bar');
  let tour = null; // { i } while a guided tour runs
  let token = 0; // a newer action makes older timers and animations stop
  let pressed = null; // the tab the tour is clicking itself, else null
  let leaving = null; // the step the next page goes on at, once the tour or the person takes the page away
  let sent = false; // the person sent the form at a send step: the next page goes on at the next step
  let shape = ''; // what the middle of the bar shows; a change renders it again
  let midAc = null; // the listeners of the middle of the bar
  let onAc = null; // the listeners while Onboarding is on
  let flash = null; // the flashlight while it is on
  let framed = null; // the part in the frame
  let tipAt = null; // { el, order }: what the small card stands beside
  let repositionQueued = false;
  const ringMover = mover(ring, () => (framed ? frameBox(framed) : null));
  const tipMover = mover(tipEl, () => (tipAt ? placeTip() : null));
  const cardMover = mover(card, () => (tour ? placeCard() : null));

  // --- Called by the bar

  // After each page check: the tours and parts of this page. It runs also while Onboarding is off,
  // for the unresolved list.
  function update(nextTours, nextEntries, names) {
    tours = nextTours;
    entries = nextEntries;
    const moved = routeOf(location) !== path;
    // A hash route that the same spec files match, on the same path, is the same page: a tab with a hash link opened.
    // The tour then keeps its step and its wait for the part. A step that left the page itself always goes on.
    const samePage = location.pathname === pathname && names.join('\n') === here.join('\n') && leaving === null && !sent && tour?.sendClicked !== tour?.i;
    if (moved) routed = true;
    path = routeOf(location);
    pathname = location.pathname;
    here = names;
    problems = tours.flatMap((t) => {
      const out = [];
      const el = tabEl(t);
      if (el && !isSafeTab(el)) out.push({ tour: t.id, screen: t.screen, message: `step ${t.tab + 1}: "press" is only for a tab that stays on this page` });
      t.steps.forEach((s, i) => {
        const part = s.go === 'link' ? stepInfo(t, i).el : null;
        if (part && !isPageLink(part)) out.push({ tour: t.id, screen: t.screen, message: `step ${i + 1}: "go": "link" needs a link to another page` });
      });
      return out;
    });
    if (!on || !tours.length) return;
    // A new page: a tour of the old page ends.
    if (tour && !tours.some((t) => t.uid === jobUid)) finish(false, true);
    if (tour && moved && !samePage) changeRoute();
    const auto = pickAuto();
    if (auto !== autoUid) {
      autoUid = auto;
      if (!tour && auto !== jobUid) return setJob(auto);
    }
    if (!tours.some((t) => t.uid === jobUid)) return setJob(autoUid);
    refresh();
  }

  function setOn(next) {
    if (next === on) return;
    on = next;
    if (!on) {
      token++;
      finish(false, true);
      openSheet(false);
      clearStep();
      midAc?.abort();
      onAc?.abort();
      layer.replaceChildren();
      flash = null;
      setGuard(null);
      return;
    }
    onAc = new AbortController();
    const signal = onAc.signal;
    slot.innerHTML = controlsHtml();
    const typeSeg = slot.querySelector('.type');
    jobButton().addEventListener('click', (e) => openSheet(e.currentTarget.getAttribute('aria-expanded') !== 'true'), { signal });
    typeSeg.addEventListener(
      'click',
      (e) => {
        const option = e.target.closest('[data-type]');
        if (option) setType(option.dataset.type);
      },
      { signal },
    );
    typeSeg.addEventListener('keydown', onTypeKey, { signal });
    slot.querySelector('.mid').addEventListener('click', onMidClick, { signal });
    window.addEventListener('keydown', onKey, { signal });
    window.addEventListener('pointerdown', onOutside, { signal, capture: true });
    window.addEventListener('scroll', queueReposition, { signal, capture: true, passive: true });
    window.addEventListener('resize', queueReposition, { signal });
    window.addEventListener('pagehide', onPageHide, { signal });
    window.addEventListener('submit', onSubmit, { signal });
    window.addEventListener('click', onSendClick, { signal, capture: true });
    setGuard({ blockAll: () => tour !== null, allows: allowsPress, pressing: (e) => isPressEvent(pressed, e), open: sending, sends: onSend, blocked: tellPaused });
    autoUid = pickAuto();
    jobUid = autoUid;
    markType();
    slot.querySelector('.jn').textContent = J().title;
    if (!resumeSaved()) renderMid(true);
  }

  // Escape: the tour list first, then a running tour. False when there was nothing to close.
  function escape() {
    if (jobButton()?.getAttribute('aria-expanded') === 'true') {
      openSheet(false);
      return true;
    }
    if (tour) {
      finish(false);
      return true;
    }
    return false;
  }

  // --- Tours across pages

  // At page load, before Onboarding is on: does a tour kept by the page before go on here?
  // If not, it is forgotten: the tour ends without "Done".
  function waiting(list, names) {
    const saved = peek();
    const ok = Boolean(saved) && Boolean(resumeAt(saved, list.find((t) => t.uid === saved.uid) ?? null, names));
    if (saved && !ok) drop();
    return ok;
  }

  // A tour kept by the page before goes on here, in Guided, its card growing out of the bar. True when it did.
  function resumeSaved() {
    const saved = peek();
    drop();
    const t = saved ? (tours.find((x) => x.uid === saved.uid) ?? null) : null;
    const at = resumeAt(saved, t, here);
    if (!at) return false;
    jobUid = t.uid;
    slot.querySelector('.jn').textContent = t.title;
    type = 'guided';
    save(TYPE_KEY, type);
    markType();
    startTour(at.i, at.again);
    return true;
  }

  // The page goes away with a tour on (a link, a sent form, Back, a reload): this tab keeps where the tour goes on.
  function onPageHide() {
    if (tour) keep(goesOn(sent));
  }

  // A form sent at a send step: the tour goes on at the next step. If the same page comes back, resumeAt turns that
  // into "again". A reload without a sent form keeps the step.
  function goesOn(wasSent) {
    const t = J();
    return { uid: t.uid, i: leaving ?? (wasSent ? tour.i + 1 : tour.i), from: t.steps[tour.i].screen };
  }

  // A single-page app shows another route with a tour on: no page goes away, so the tour goes on here at once, by the
  // same rules as after a page load. If it does not go on here, it ends.
  function changeRoute() {
    const t = J();
    const at = resumeAt(goesOn(sent || tour.sendClicked === tour.i), t, here);
    if (!at) return finish(false, true);
    const dir = Math.sign(at.i - tour.i);
    Object.assign(tour, at);
    leaving = null;
    updateStat(t);
    showTourStep(t, at.i, { my: ++token, dir });
  }

  // A single-page app sends with its own script and no submit event gets through: a click on the part of the send step
  // is the only sign.
  function onSendClick(e) {
    if (sending() && e.composedPath().includes(stepInfo(J(), tour.i).el)) tour.sendClicked = tour.i;
  }

  // A submit event that no page script stopped. This listener is on window without capture, so it runs last.
  function onSubmit(e) {
    if (!e.defaultPrevented) onSend();
  }

  // Also from the bar: form.submit() fires no submit event, so the bar tells us.
  function onSend() {
    if (sending()) sent = true;
  }

  // In demo mode, at a "go": "send" step, the guard steps aside: the person fills in the step and presses
  // the page's Next. The tour itself never presses it.
  function sending() {
    return tour !== null && sendOpen(J(), tour.i, isDemo(), here);
  }

  // Next on a "go": "link" step: the tour opens the link itself (opening a page is allowed everywhere).
  function leave(t, from) {
    const { el } = stepInfo(t, from);
    if (!el || !isPageLink(el)) return;
    leaving = from + 1;
    press(el);
  }

  // Back to the page before a link: the browser goes back, and the tour goes on there at step i.
  function goBack(i) {
    leaving = i;
    history.back();
  }

  // The screens of the page before this one in the history (same site only): the page that the browser goes back to.
  // It is not always the page that the person saw last: that one can also be the next one in the history.
  // shortcut: a browser without the Navigation API has only the referrer, and no Back after a change of route.
  function cameFrom() {
    const nav = window.navigation;
    const before = nav ? nav.entries()[nav.currentEntry?.index - 1]?.url : routed ? '' : document.referrer;
    let path = '';
    try {
      const url = new URL(before);
      if (url.origin === location.origin) path = routeOf(url);
    } catch {
      // No page before, or a page of a different site.
    }
    return screensOf(path);
  }

  // Back on a page from the browser's memory (back-forward cache): this page's old tour is stale; the kept one goes on.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted || !on) return;
    const saved = peek();
    finish(false, true);
    if (saved) keep(saved);
    if (!resumeSaved()) renderMid(false);
  });

  // While Onboarding is on, annotated parts stay blocked as in Inspect. A tab that a tour presses, and a link that
  // a tour opens ("go": "link"), stay clickable.
  // Compare the elements: two files of the page can describe the same one, and the bar gives the first.
  function allowsPress(entry) {
    return tours.some((t) =>
      t.steps.some((s, i) => entryOf(t, i)?.el === entry.el && ((i === t.tab && isSafeTab(entry.el)) || (s.go === 'link' && isPageLink(entry.el)))),
    );
  }

  // --- Tours and steps

  function J() {
    return tours.find((t) => t.uid === jobUid) ?? tours[0];
  }

  // The part of step i: an entry of this page, from the spec of the step's page.
  function entryOf(t, i) {
    const s = t.steps[i];
    // A step whose page has no file has spec null: it has no part. Only a step without the field uses the tour's spec.
    const spec = s.spec === undefined ? t.spec : s.spec;
    return spec ? (entries.find((e) => e.spec === spec && e.key === s.key) ?? null) : null;
  }

  // Where a step's part is: elsewhere (on another page); visible; away (on a closed tab of the tour);
  // hidden (not on screen); missing (no part).
  function stepInfo(t, i) {
    if (!here.includes(t.steps[i].screen ?? t.screen)) return { state: 'elsewhere', el: null };
    const entry = entryOf(t, i);
    if (!entry || entry.status === 'unresolved') return { state: 'missing', el: null };
    const tab = tabEl(t);
    // A shared step (such as Next) is on every tab, but with the tour's tab closed it does another tab's action.
    const s = t.steps[i];
    if (entry.status === 'visible' && sharedKeys(tours).has(`${s.screen ?? t.screen}|${s.key}`) && i !== t.tab && tab !== null && !isSelectedTab(tab)) {
      return { state: 'away', el: entry.el };
    }
    if (entry.status === 'visible') return { state: 'visible', el: entry.el };
    const away = i !== t.tab && tab !== null && !isSelectedTab(tab);
    return { state: away ? 'away' : 'hidden', el: entry.el };
  }

  function tabEl(t) {
    return t.tab >= 0 ? (entryOf(t, t.tab)?.el ?? null) : null;
  }

  // The name of the page of step i, as the bar shows it.
  function pageName(t, i) {
    const step = t.steps[i];
    const first = t.steps.find((s) => samePage(s, step));
    return t.pages?.find((p) => p.screen === first.screen)?.title ?? step.screen;
  }

  function tabName(t) {
    return squash(tabEl(t)?.textContent ?? '');
  }

  // The tour of the open tab, else the tour with most of its own steps on screen, else the first.
  function pickAuto() {
    const shared = sharedKeys(tours);
    const jobs = tours.map((t) => {
      const tab = tabEl(t);
      const own = t.steps.filter((s, i) => !s.press && !shared.has(`${s.screen ?? t.screen}|${s.key}`) && stepInfo(t, i).state === 'visible').length;
      return { selected: tab !== null && isSelectedTab(tab), own };
    });
    return tours[pickJob(jobs)]?.uid ?? null;
  }

  function jobButton() {
    return slot.querySelector('.job');
  }

  // --- The controls in the bar

  function controlsHtml() {
    return `<button class="job" aria-haspopup="true" aria-expanded="false">${icon('route')}<span class="jn"></span>${icon('chevron', 'up')}</button>
      <div class="type" role="radiogroup" aria-label="Onboarding type"><span class="thumb" aria-hidden="true"></span><button role="radio" data-type="explore">Explore</button><button role="radio" data-type="guided">Guided</button></div>
      <div class="mid"></div>
      <span class="paused" tabindex="0" role="status" aria-describedby="dt-paused-tt">${icon('cursor')}<span class="pt"></span><span class="tt" id="dt-paused-tt" role="tooltip"></span></span>`;
  }

  // Tells which clicks the guard stops now. At an open send step it stops none, so the tag goes.
  function updatePaused() {
    const tag = slot.querySelector('.paused');
    tag.hidden = sending();
    tag.querySelector('.pt').textContent = tour ? 'Page paused' : 'Annotated parts paused';
    tag.querySelector('.tt').textContent = tour
      ? 'Clicks on the page are paused during the tour.'
      : 'Clicks on annotated parts are paused. Turn Onboarding off to use the page.';
  }

  // The guard stopped a click: the full text shows for a moment, so the person sees why nothing happened.
  function tellPaused() {
    const tip = slot.querySelector('.paused .tt');
    cancelAll(tip);
    tip.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'none', offset: 0.9 }, {}], { duration: 2500 });
  }

  function setType(next) {
    if (next === type) return;
    const from = slot.querySelector(`[data-type="${type}"]`);
    finish(false, true);
    type = next;
    save(TYPE_KEY, type);
    markType(from);
    renderMid(true);
  }

  function onTypeKey(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = type === 'explore' ? 'guided' : 'explore';
    setType(next);
    slot.querySelector(`[data-type="${next}"]`).focus();
  }

  function markType(from = null) {
    const seg = slot.querySelector('.type');
    for (const b of seg.querySelectorAll('[data-type]')) b.setAttribute('aria-checked', String(b.dataset.type === type));
    slideThumb(seg, seg.querySelector(`[data-type="${type}"]`), from);
  }

  // A secondary switch: its white thumb slides to the chosen option.
  function slideThumb(seg, to, from = null) {
    const thumb = seg.querySelector('.thumb');
    cancelAll(thumb);
    Object.assign(thumb.style, { left: `${to.offsetLeft}px`, width: `${to.offsetWidth}px` });
    if (from && from !== to && !reduced()) {
      thumb.animate([{ left: `${from.offsetLeft}px`, width: `${from.offsetWidth}px` }, { left: `${to.offsetLeft}px`, width: `${to.offsetWidth}px` }], { duration: 380, easing: GLIDE });
    }
  }

  function setJob(uid, animate = true) {
    jobUid = uid;
    const jn = slot.querySelector('.jn');
    const title = J().title;
    if (animate && !reduced()) {
      cancelAll(jn);
      jn.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(3px)' }], { duration: 90, easing: EASE_IN, fill: 'forwards' }).onfinish = () => {
        jn.textContent = title;
        cancelAll(jn);
        jn.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT });
      };
    } else jn.textContent = title;
    renderMid(animate);
  }

  // After a page change: the middle renders again if its shape changed, else only the positions follow.
  function refresh() {
    if (shapeOf(J()) !== shape) renderMid(false);
    else reposition();

    // The part of the step appeared, went away or was replaced: the frame and the card follow. Not while the step still
    // waits for its tab (goTour): it is not drawn yet.
    if (!tour || tour.drawn?.i !== tour.i) return;
    const { state, el } = stepInfo(J(), tour.i);
    if (state !== tour.drawn.state || el !== tour.drawn.el) showTourStep(J(), tour.i, { my: token });
  }

  function shapeOf(t) {
    return [type, exploreStyle, t.uid, tour ? 'tour' : '', ...t.steps.map((_, i) => stepInfo(t, i).state)].join('|');
  }

  // The middle of the bar: the step row or the flashlight hint (Explore), or Start tour or the running tour (Guided).
  function renderMid(animate) {
    const t = J();
    const mid = slot.querySelector('.mid');
    if (!t || !mid) return;
    midAc?.abort();
    midAc = new AbortController();
    const signal = midAc.signal;
    shape = shapeOf(t);
    updatePaused();
    flash = null;
    layer.replaceChildren();
    if (!tour) clearStep();
    jobButton().disabled = tour !== null;
    // Built when it is filled in, so a step change during the fade-out is not lost.
    const fill = () => {
      mid.innerHTML = midHtml(J());
      // Narrow window: the steps show numbers only, and the one under the pointer opens its label.
      const steps = mid.querySelector('.steps');
      if (steps && mid.scrollWidth > mid.clientWidth + 1) steps.classList.add('compact');
      if (animate && reduced()) mid.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
      else if (animate) {
        [...mid.querySelectorAll('.step, .lk, .pg, .hint, .soft, .tstat, .end')].forEach((el, i) =>
          el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: i * 28, easing: EASE_OUT, fill: 'backwards' }),
        );
      }
      if (type === 'explore') wireExplore(signal);
    };
    if (animate && !reduced() && mid.childElementCount) {
      mid.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(4px)' }], { duration: 100, easing: EASE_IN }).onfinish = () => {
        if (!signal.aborted) fill();
      };
    } else fill();
  }

  function midHtml(t) {
    const n = t.steps.length;
    if (type === 'guided') {
      return tour
        ? `<span class="tstat"><b>Step ${tour.i + 1}</b> of ${n}</span> <button class="end">${icon('cross')}End tour</button>`
        : `<button class="soft start">${icon('play')}Start tour</button> <span class="hint">${plural(n, 'step')}</span>`;
    }
    if (exploreStyle === 'flashlight') return '<span class="hint">Point at the page. Hold <kbd>⌥</kbd> for all.</span>';
    // Between the steps of two pages, a thin upright line instead of the short link.
    const gap = (i) => (samePage(t.steps[i], t.steps[i - 1]) ? ' <i class="lk"></i> ' : ' <i class="pg" aria-hidden="true"></i> ');
    return `<div class="steps">${t.steps.map((_, i) => (i ? gap(i) : '') + stepHtml(t, i)).join('')}</div>`;
  }

  function stepHtml(t, i) {
    const { state } = stepInfo(t, i);
    const s = t.steps[i];
    return `<button class="step ${state}" data-i="${i}" aria-label="Step ${i + 1}: ${esc(s.short)}"><span class="n">${state === 'missing' ? '?' : i + 1}</span> <span class="lb">${esc(s.short)}</span></button>`;
  }

  // --- The frame and the small card

  // The frame. In a guided tour it also carries the dim: a huge shadow, so the hole follows the frame.
  function frame(el, { away = false, dim = false, delay = 0 } = {}) {
    const from = framed && !ring.hidden ? boxOf(ring) : null;
    framed = el;
    cancelAll(ring);
    ring.classList.toggle('away', away);
    ring.classList.toggle('dim', dim);
    ring.hidden = false;
    follow();
    if (from) return ringMover.go({ from, duration: 420, delay });
    ringMover.go();
    if (reduced()) ring.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    else ring.animate([{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: POP });
  }

  function unframe() {
    if (!framed) return;
    framed = null;
    ringMover.stop();
    cancelAll(ring);
    ring.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced() ? 120 : 200, easing: EASE_IN, fill: 'forwards' }).onfinish = () => {
      if (framed) return;
      ring.hidden = true;
      ring.classList.remove('dim', 'away');
    };
  }

  function frameBox(el) {
    const r = el.getBoundingClientRect();
    return { left: r.left - 4, top: r.top - 4, width: r.width + 8, height: r.height + 8 };
  }

  function boxOf(el) {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  // Explore: the small card beside a part (or beside a step number in the bar). `tone` is away, hidden or missing.
  function tip(el, n, title, text, tone = '', order = ['right', 'below', 'above']) {
    const was = tipAt && !tipEl.hidden ? boxOf(tipEl) : null;
    if (tipAt?.el !== el) tipEl.dataset.side = '';
    tipAt = { el, order };
    cancelAll(tipEl);
    const body = tipEl.querySelector('.tb');
    body.innerHTML = `<div class="th"><span class="tn ${tone}">${tone === 'missing' ? '?' : n}</span> <b>${esc(title)}</b></div> ${text ? `<p>${esc(text)}</p>` : ''}`;
    tipEl.hidden = false;
    if (was) {
      tipMover.go({ from: { left: was.left, top: was.top }, duration: 400 });
      if (!reduced()) body.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 260, easing: EASE_OUT });
      return;
    }
    tipMover.go();
    if (reduced()) tipEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    else tipEl.animate([{ opacity: 0, transform: 'translateX(-6px) scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: POP });
  }

  function placeTip() {
    const p = place({
      rect: tipAt.el.getBoundingClientRect(),
      w: tipEl.offsetWidth,
      h: tipEl.offsetHeight,
      view: viewport(),
      floor: floorY(),
      order: tipAt.order,
      side: tipEl.dataset.side || null,
    });
    tipEl.dataset.side = p.side;
    tipEl.style.setProperty('--notch', `${p.notch}px`);
    return { left: p.left, top: p.top };
  }

  function hideTip() {
    if (!tipAt) return;
    tipAt = null;
    tipMover.stop();
    cancelAll(tipEl);
    const out = reduced() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 0, transform: 'scale(0.97)' }];
    tipEl.animate(out, { duration: reduced() ? 120 : 140, easing: EASE_IN, fill: 'forwards' }).onfinish = () => {
      if (!tipAt) tipEl.hidden = true;
    };
  }

  function clearStep() {
    unframe();
    hideTip();
  }

  function queueReposition() {
    if (repositionQueued) return;
    repositionQueued = true;
    requestAnimationFrame(() => {
      repositionQueued = false;
      reposition();
    });
  }

  // After a scroll, a resize or a page change: the frame, the cards and the flashlight numbers follow their parts.
  function reposition() {
    ringMover.snap();
    tipMover.snap();
    cardMover.snap();
    flash?.paint();
  }

  // --- Explore

  // Explore wires the middle of the bar. "In the bar": only the steps in the bar react; hovering the page does nothing.
  function wireExplore(signal) {
    if (exploreStyle === 'flashlight') return wireFlashlight(signal);
    const t = J();
    const mid = slot.querySelector('.mid');
    const steps = [...mid.querySelectorAll('.step')];
    const links = [...mid.querySelectorAll('.lk, .pg')];
    const mark = (i) => {
      steps.forEach((el, j) => {
        el.classList.toggle('on', j === i);
        el.classList.toggle('passed', i >= 0 && j < i);
      });
      links.forEach((el, j) => el.classList.toggle('passed', i >= 0 && j < i));
    };
    const set = hoverer((i) => {
      mark(i);
      if (i < 0) clearStep();
      else showStep(t, i, steps[i]);
    }, signal);
    steps.forEach((el, i) => {
      el.addEventListener('pointerenter', () => set(i), { signal });
      el.addEventListener('pointerleave', () => set(-1), { signal });
      el.addEventListener('focus', () => set(i), { signal });
      el.addEventListener('blur', () => set(-1), { signal });
    });
  }

  // A step on its part; a step on a closed tab on that tab (dashed); a hidden or missing step above its number.
  function showStep(t, i, stepEl) {
    const s = t.steps[i];
    const { state, el } = stepInfo(t, i);
    if (state === 'elsewhere') {
      unframe();
      return tip(stepEl, i + 1, s.title, `This step is on the ${pageName(t, i)} page.`, 'elsewhere', ['above']);
    }
    if (state === 'visible') {
      frame(el);
      return tip(el, i + 1, s.title, s.text);
    }
    if (state === 'away') {
      const tab = tabEl(t);
      frame(tab, { away: true });
      return tip(tab, i + 1, s.title, `This step is on the ${tabName(t)} tab. Open the tab to see it.`, 'away');
    }
    unframe();
    const text = state === 'missing' ? 'Not found on this page.' : 'This part is not on screen right now.';
    tip(stepEl, i + 1, s.title, text, state, ['above']);
  }

  // "Flashlight": a soft light follows the pointer over the page. The numbers of the tour's steps that are on screen
  // sit on the top left corner of their parts and fade in as the pointer comes near (full within 24 px, gone at 204 px).
  // Within 30 px the number lifts, opens its title, and the frame lights the part. Alt shows all numbers.
  // Steps whose part is not on screen show nothing; with the tour's tab closed, only the tab's number shows.
  function wireFlashlight(signal) {
    const t = J();
    const glow = node('span', 'glow');
    if (!reduced()) layer.append(glow);
    const shown = t.steps.flatMap((s, i) => {
      const { state, el } = stepInfo(t, i);
      return state === 'visible' ? [{ s, i, el }] : [];
    });
    const pins = shown.map(({ s, i }) => {
      const pin = node('span', 'pin', `<span class="n">${i + 1}</span> <span class="pl">${esc(s.title)}</span>`);
      layer.append(pin);
      return pin;
    });
    let alt = false;
    let pt = null;
    const set = hoverer((j) => {
      pins.forEach((pin, x) => pin.classList.toggle('open', x === j));
      if (j < 0) unframe();
      else frame(shown[j].el);
    }, signal);

    const paint = () => {
      const rects = shown.map(({ el }) => el.getBoundingClientRect());
      const ds = rects.map((r) => (pt ? Math.hypot(Math.max(r.left - pt.x, 0, pt.x - r.right), Math.max(r.top - pt.y, 0, pt.y - r.bottom)) : Infinity));
      const nearest = Math.min(...ds);
      const best = nearest < 30 ? ds.indexOf(nearest) : -1;
      pins.forEach((pin, j) => {
        const o = alt ? 1 : clamp(1 - (ds[j] - 24) / 180, 0, 1);
        const lift = j === best && !reduced() ? -10 : 0;
        const scale = reduced() ? 1 : 0.55 + 0.45 * o;
        pin.style.left = `${rects[j].left - 11}px`;
        pin.style.top = `${rects[j].top - 11}px`;
        pin.style.opacity = String(o);
        pin.style.transform = `translateY(${lift}px) scale(${scale})`;
      });
      set(best);
    };
    const away = () => {
      pt = null;
      glow.style.opacity = '0';
      paint();
    };
    flash = { paint };
    paint();

    window.addEventListener(
      'pointermove',
      (e) => {
        const path = e.composedPath();
        // On the bar or the tour list the light goes out.
        if (path.includes(bar) || path.includes(sheet)) return away();
        pt = { x: e.clientX, y: e.clientY };
        glow.style.opacity = '1';
        glow.style.transform = `translate(${pt.x - 150}px, ${pt.y - 150}px)`;
        paint();
      },
      { signal, passive: true },
    );
    document.documentElement.addEventListener('pointerleave', away, { signal });
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Alt') return;
        e.preventDefault();
        alt = true;
        paint();
      },
      { signal },
    );
    window.addEventListener(
      'keyup',
      (e) => {
        if (e.key !== 'Alt') return;
        alt = false;
        paint();
      },
      { signal },
    );
    window.addEventListener(
      'blur',
      () => {
        alt = false;
        paint();
      },
      { signal },
    );
  }

  // --- The tour list

  // It rises out of the tour name. Not during a guided tour.
  function openSheet(yes) {
    const button = jobButton();
    if (!button || (yes && tour)) return;
    if (yes === (button.getAttribute('aria-expanded') === 'true')) return;
    button.setAttribute('aria-expanded', String(yes));
    cancelAll(sheet);
    if (!yes) {
      if (!tour) unframe();
      const out = reduced() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 0, transform: 'translateY(4px) scale(0.97)' }];
      // No fill: Chrome 149 can keep a finished "forwards" fill that getAnimations() does not return. Then cancelAll()
      // misses it and the next open ends at opacity 0. onfinish hides the list before the next paint, so nothing flashes.
      sheet.animate(out, { duration: reduced() ? 120 : 140, easing: EASE_IN }).onfinish = () => {
        if (button.getAttribute('aria-expanded') === 'false') sheet.hidden = true;
      };
      return;
    }
    clearStep();
    sheet.innerHTML = sheetHtml();
    sheet.hidden = false;
    const b = button.getBoundingClientRect();
    sheet.style.left = `${clamp(b.left - 6, 8, viewport().w - sheet.offsetWidth - 8)}px`;
    // Anchored by its bottom edge to the top of the bar: the tour name and the sheet height are still settling on the first open.
    sheet.style.top = 'auto';
    sheet.style.bottom = `${viewport().h - bar.getBoundingClientRect().top + 8}px`;
    const seg = sheet.querySelector('.mseg');
    slideThumb(seg, seg.querySelector(`[data-style="${exploreStyle}"]`));
    if (reduced()) {
      sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
      return;
    }
    sheet.animate([{ opacity: 0, transform: 'translateY(8px) scale(0.92)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: POP });
    [...sheet.querySelectorAll('.jrow, .sh-foot')].forEach((el, i) =>
      el.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 280, delay: 50 + i * 35, easing: EASE_OUT, fill: 'backwards' }),
    );
  }

  function sheetHtml() {
    const rows = tours.map((t) => {
      const missing = t.steps.filter((_, i) => stepInfo(t, i).state === 'missing').length;
      // One badge: the tour of the open tab, else missing parts, else finished, else draft.
      const badge =
        t.uid === autoUid
          ? '<span class="badge here">Open now</span>'
          : missing
            ? `<span class="badge miss">${plural(missing, 'step')} missing</span>`
            : isDone(t)
              ? `<span class="badge done">${icon('check')}Done</span>`
              : t.draft
                ? '<span class="badge draft">Draft</span>'
                : '<span></span>';
      const pages = t.pages.length > 1 ? ` · ${plural(t.pages.length, 'page')}` : '';
      const starts = here.includes(t.steps[0].screen) ? '' : ` · Starts on ${esc(t.pages[0].title)}`;
      const where = `${pages}${starts}${tabName(t) ? ` · ${esc(tabName(t))} tab` : ''}`;
      return `<li><button class="jrow${t.uid === jobUid ? ' cur' : ''}" data-uid="${esc(t.uid)}"><span class="ic">${icon('route')}</span> <span class="rn">${esc(t.title)} <small>${plural(t.steps.length, 'step')}${where}</small></span> ${badge}</button></li>`;
    });
    return `<div class="sh-head">Tours on this screen <span class="count">${tours.length}</span></div>
      <ul class="jobs">${rows.join('')}</ul>
      <div class="sh-foot">Explore style <div class="mseg" role="radiogroup" aria-label="Explore style"><span class="thumb" aria-hidden="true"></span><button role="radio" data-style="bar" aria-checked="${exploreStyle === 'bar'}">${icon('bar')}In the bar</button><button role="radio" data-style="flashlight" aria-checked="${exploreStyle === 'flashlight'}">${icon('light')}Flashlight</button></div></div>`;
  }

  function isDone(t) {
    return load(DONE_KEY + t.uid, ['1'], '') === '1';
  }

  function tabShown(t) {
    return t.tab >= 0 && entryOf(t, t.tab)?.status === 'visible';
  }

  function setStyle(next) {
    if (next === exploreStyle) return;
    const seg = sheet.querySelector('.mseg');
    const from = seg.querySelector(`[data-style="${exploreStyle}"]`);
    exploreStyle = next;
    save(STYLE_KEY, exploreStyle);
    for (const b of seg.querySelectorAll('[data-style]')) b.setAttribute('aria-checked', String(b.dataset.style === exploreStyle));
    slideThumb(seg, seg.querySelector(`[data-style="${exploreStyle}"]`), from);
    if (type === 'explore') renderMid(true);
  }

  // The list closes on a press outside it and outside the tour name.
  function onOutside(e) {
    if (jobButton()?.getAttribute('aria-expanded') !== 'true') return;
    const path = e.composedPath();
    if (!path.includes(sheet) && !path.includes(jobButton())) openSheet(false);
  }

  // Hover a row: the frame goes to that tour's tab, so you see where the tour lives.
  sheet.addEventListener('pointerover', (e) => {
    const row = e.target.closest('.jrow');
    const t = row && tours.find((x) => x.uid === row.dataset.uid);
    if (!t || !tabShown(t)) return unframe();
    if (framed !== tabEl(t)) frame(tabEl(t));
  });
  sheet.addEventListener('pointerleave', () => {
    if (!tour) unframe();
  });
  sheet.addEventListener('click', (e) => {
    const row = e.target.closest('.jrow');
    if (row) {
      openSheet(false);
      if (row.dataset.uid !== jobUid) setJob(row.dataset.uid);
      return;
    }
    const option = e.target.closest('[data-style]');
    if (option) setStyle(option.dataset.style);
  });

  // --- Guided

  // Start tour: at the first step on this page. A tour that goes on from the page before starts at `at`,
  // and its card grows out of the bar. `again`: the page that was left came back.
  function startTour(at = null, again = false) {
    if (tour || type !== 'guided') return;
    const t = J();
    const i = at ?? Math.max(0, t.steps.findIndex((s) => here.includes(s.screen ?? t.screen)));
    const start = slot.querySelector('.start');
    const grow = at !== null ? boxOf(bar) : start ? boxOf(start) : null;
    openSheet(false);
    tour = { i, el: null, side: null, again };
    leaving = null;
    const my = ++token;
    renderMid(true);
    showTourStep(t, i, { my, grow });
  }

  async function goTour(i) {
    if (!tour || i < 0 || i === tour.i) return;
    const t = J();
    if (i >= t.steps.length) return finish(true);
    const dir = i > tour.i ? 1 : -1;
    const from = tour.i;
    // Another page. Next on a send step: nothing, the person sends the form on the page. Next on a link step:
    // the tour opens the link. Back to the page before a link: the browser goes back.
    if (dir > 0 && t.steps[from].go === 'send') return;
    if (dir > 0 && t.steps[from].go === 'link') return leave(t, from);
    const back = dir < 0 ? backFrom(t, from, here, cameFrom()) : 'step';
    if (back === 'history') return goBack(i);
    if (back === 'none') return;
    const my = ++token;
    tour.i = i;
    tour.again = false;
    leaving = null;
    updateStat(t);
    // Next from the tab step on a closed tab: the tour presses the tab (switching tabs is allowed), then waits until
    // the next part is on screen, at most 2 s. Only a tab that stays on the page; Back never closes it again.
    const tab = tabEl(t);
    if (dir > 0 && from === t.tab && tab && !isSelectedTab(tab) && isSafeTab(tab)) {
      press(tab);
      await Promise.all([sleep(160), waitFor(() => stepInfo(t, i).state === 'visible', 2000)]);
      if (my !== token || !tour) return;
    }
    showTourStep(t, i, { my, dir });
  }

  // The frame (with the dim) moves first; the text slides out; the card glides after the frame; the new text
  // slides in from the side you are heading to; the new progress segment fills. A part that is not on screen
  // puts the card above the bar, without a frame.
  function showTourStep(t, i, { my, dir = 0, grow = null }) {
    const { state, el } = stepInfo(t, i);
    tour.drawn = { i, state, el };
    const target = state === 'visible' ? el : null;
    if (target) {
      bringIntoView(target);
      frame(target, { dim: true });
    } else unframe();
    const html = cardHtml(t, i, state);
    cancelAll(card);

    if (card.hidden || grow) {
      // The first step: the card grows out of the Start button.
      Object.assign(tour, { el: target, side: null });
      cbody.innerHTML = html;
      card.hidden = false;
      cardMover.go();
      if (reduced()) return card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
      const c = card.getBoundingClientRect();
      const o = grow ?? c;
      const dx = o.left + o.width / 2 - (c.left + c.width / 2);
      const dy = o.top + o.height / 2 - (c.top + c.height / 2);
      card.animate([{ opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.3)` }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 60, easing: POP, fill: 'backwards' });
      return;
    }

    const sw = cbody.querySelector('.sw');
    cancelAll(sw);
    if (reduced()) {
      Object.assign(tour, { el: target, side: null });
      cbody.innerHTML = html;
      cardMover.go();
      cbody.querySelector('.sw').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
      return;
    }
    sw.animate([{ opacity: 1 }, { opacity: 0, transform: `translateX(${-10 * dir}px)` }], { duration: 110, easing: EASE_IN, fill: 'forwards' }).onfinish = () => {
      if (my !== token || !tour) return;
      const before = boxOf(card);
      const oldHeight = cbody.offsetHeight;
      Object.assign(tour, { el: target, side: null });
      cbody.innerHTML = html;
      cardMover.go({ from: { left: before.left, top: before.top }, duration: 440 });
      cbody.animate([{ height: `${oldHeight}px` }, { height: `${cbody.offsetHeight}px` }], { duration: 360, easing: GLIDE });
      cbody.querySelector('.sw').animate([{ opacity: 0, transform: `translateX(${12 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 60, easing: EASE_OUT, fill: 'backwards' });
      const cur = cbody.querySelector('.segs .cur');
      if (cur && dir > 0) cur.animate([{ transform: 'scaleX(0.2)' }, { transform: 'none' }], { duration: 420, easing: EASE_OUT });
    };
  }

  function updateStat(t) {
    const stat = slot.querySelector('.tstat');
    if (stat && tour) stat.innerHTML = `<b>Step ${tour.i + 1}</b> of ${t.steps.length}`;
    updatePaused();
  }

  // The tour clicks the tab itself: a small press, then a real click that the guard lets through.
  function press(el) {
    if (!reduced()) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.95)' }, { transform: 'scale(1)' }], { duration: 220, easing: EASE_OUT });
    pressed = el;
    try {
      el.click();
    } finally {
      pressed = null;
    }
  }

  // A part outside the window, or under the bar, scrolls to the middle. The frame follows it during the scroll.
  function bringIntoView(el) {
    const r = el.getBoundingClientRect();
    if (r.top >= 8 && r.bottom <= floorY()) return;
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  }

  // Below the part if it fits, else above. Without a part, above the middle of the bar.
  function placeCard() {
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const view = viewport();
    if (!tour.el) {
      const b = bar.getBoundingClientRect();
      card.dataset.side = 'none';
      return { left: clamp(b.left + (b.width - w) / 2, 8, view.w - w - 8), top: Math.max(8, b.top - 12 - h) };
    }
    const p = place({ rect: tour.el.getBoundingClientRect(), w, h, view, floor: floorY(), order: ['below', 'above'], side: tour.side });
    tour.side = p.side;
    card.dataset.side = p.side;
    card.style.setProperty('--notch', `${p.notch}px`);
    return { left: p.left, top: p.top };
  }

  function cardHtml(t, i, state) {
    const s = t.steps[i];
    const n = t.steps.length;
    const last = i === n - 1;
    const tab = tabEl(t);
    const closed = i === t.tab && tab !== null && !isSelectedTab(tab) && isSafeTab(tab);
    const text = closed ? `${s.text} Press Next and the tour opens the tab for you.`.trim() : s.text;
    const where =
      state === 'missing'
        ? 'Not found on this page.'
        : state === 'elsewhere'
          ? `This step is on the ${esc(pageName(t, i))} page.`
          : state === 'visible'
            ? ''
            : 'This part is not on screen right now.';
    // A send step: in demo mode the person sends the form; anywhere else it stays blocked.
    const send =
      s.go === 'send'
        ? isDemo()
          ? 'Fill in this step and press Next on the page. This sends the form with test data.'
          : 'The next steps need demo mode: sending this form is blocked here.'
        : '';
    const again = tour?.again && i === tour.i ? 'The page came back. Check the message on the page, fix it, and press Next again.' : '';
    const back = backFrom(t, i, here, cameFrom());
    const backTitle = back === 'none' && i > 0 ? ' title="Earlier steps are on the previous page."' : '';
    const sends = t.steps.some((x) => x.go === 'send');
    return `<div class="thead"><span class="tk">${icon('route')}</span> <span class="tname">${esc(t.title)}</span> <span class="tcount">${i + 1} of ${n}</span></div>
      <div class="segs">${t.steps.map((_, j) => `<i class="${j < i ? 'done' : j === i ? 'cur' : ''}"></i>`).join('')}</div>
      <div class="sw"><h3 class="ttitle">${esc(s.title)}</h3> ${text ? `<p class="ttext">${esc(text)}</p>` : ''} ${where ? `<p class="where">${where}</p>` : ''} ${again ? `<p class="where again">${again}</p>` : ''} ${send ? `<p class="where send">${send}</p>` : ''} ${i === 0 ? rolesHtml(t) : ''} ${last && !sends ? `<p class="safe">${icon('safe')}In the tour, nothing is sent</p>` : ''}</div>
      <div class="tfoot"><button class="b-back"${back === 'none' ? ' disabled' : ''}${backTitle}>${icon('left')}Back</button> <span class="keys"><kbd>←</kbd><kbd>→</kbd></span> <button class="b-next"${s.go === 'send' ? ' disabled' : ''}>${last ? `Done${icon('check')}` : `Next${icon('right')}`}</button></div>`;
  }

  // Step 1 only: who can use the first part, when at least one role may not.
  function rolesHtml(t) {
    const entry = entryOf(t, 0);
    const roles = entry?.ann.permission?.roles ?? {};
    if (!Object.values(roles).includes('denied')) return '';
    const names = entry.spec.roles ?? Object.keys(roles);
    return `<ul class="roles">${names.map((role) => roleChip(role, roles[role])).join('')}</ul>`;
  }

  // The tour ends: the frame and the dim fade, the card flies into the Onboarding button. `completed` marks the tour
  // "Done" and pops the button. `quiet` leaves the middle of the bar to the caller.
  function finish(completed, quiet = false) {
    if (!tour) return;
    const t = J();
    const my = ++token;
    tour = null;
    updatePaused();
    leaving = null;
    drop();
    unframe();
    cardMover.stop();
    cancelAll(card);
    if (completed) save(DONE_KEY + t.uid, '1');
    const c = card.getBoundingClientRect();
    const o = modeButton.getBoundingClientRect();
    const fly = !reduced() && o.width > 0;
    const out = fly
      ? [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${o.left + o.width / 2 - (c.left + c.width / 2)}px, ${o.top + o.height / 2 - (c.top + c.height / 2)}px) scale(0.12)` }]
      : [{ opacity: 1 }, { opacity: 0 }];
    card.animate(out, { duration: fly ? 420 : 120, easing: FLY, fill: 'forwards' }).onfinish = () => {
      if (tour) return;
      card.hidden = true;
      cancelAll(card);
    };
    if (quiet) return;
    setTimeout(
      () => {
        if (my !== token) return;
        renderMid(true);
        if (completed && !reduced()) modeButton.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 380, easing: POP });
      },
      completed ? 380 : 120,
    );
  }

  function onMidClick(e) {
    if (e.target.closest('.start')) startTour();
    else if (e.target.closest('.end')) finish(false);
  }

  // Guided only: → starts the tour or goes on, ← goes back. Not while the focus is in a field or a list on the page,
  // not on a switch in the bar, not with a modifier key.
  function onKey(e) {
    if (type !== 'guided' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const target = e.composedPath()[0];
    if (isField(target) || target?.getAttribute?.('role') === 'radio') return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (tour) goTour(tour.i + 1);
      else startTour();
    } else if (tour) {
      e.preventDefault();
      goTour(tour.i - 1);
    }
  }

  card.addEventListener('click', (e) => {
    if (!tour) return;
    if (e.target.closest('.b-next')) goTour(tour.i + 1);
    else if (e.target.closest('.b-back')) goTour(tour.i - 1);
  });

  return { update, setOn, escape, waiting, reposition, framed: () => framed, problems: () => problems };
}

function load(key, allowed, fallback) {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode or full storage: the choice is not remembered.
  }
}

// The running tour, in this browser tab only: kept when a page goes away, read once by the next page.
const TOUR_KEY = 'demotime:tour';

function keep(value) {
  try {
    sessionStorage.setItem(TOUR_KEY, JSON.stringify(value));
  } catch {
    // Storage blocked: the tour ends with the page.
  }
}

function peek() {
  try {
    return JSON.parse(sessionStorage.getItem(TOUR_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function drop() {
  try {
    sessionStorage.removeItem(TOUR_KEY);
  } catch {
    // Nothing kept.
  }
}

function node(tag, className, html = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.innerHTML = html;
  return el;
}

function isField(el) {
  return Boolean(el) && (/^(input|select|textarea)$/.test(el.localName) || el.isContentEditable);
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

// Hover with a grace time: leaving waits 160 ms, so the pointer can cross the gap to the next step without a blink.
// onSet(i) runs when the hovered index changes; -1 is none.
function hoverer(onSet, signal) {
  let current = -1;
  let timer = 0;
  signal?.addEventListener('abort', () => clearTimeout(timer));
  return (i) => {
    clearTimeout(timer);
    if (i >= 0) {
      if (i !== current) {
        current = i;
        onSet(i);
      }
      return;
    }
    timer = setTimeout(() => {
      if (current === -1) return;
      current = -1;
      onSet(-1);
    }, 160);
  };
}

// Resolves true as soon as test() is true (checked once per frame), or false after `ms`.
function waitFor(test, ms) {
  return new Promise((resolve) => {
    const end = performance.now() + ms;
    const check = () => {
      if (test()) return resolve(true);
      if (performance.now() >= end) return resolve(false);
      requestAnimationFrame(check);
    };
    check();
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Onboarding's own CSS. The bar's CSS (variables, buttons, .ring, .notch, .roles, kbd) applies too:
// both live in the same shadow root.
const STYLES = `
  .layer { position: fixed; inset: 0; pointer-events: none; }
  .ring.frame { box-shadow: 0 0 0 4px rgba(31, 111, 235, 0.16), 0 0 0 200vmax rgba(16, 24, 40, 0); transition: box-shadow 0.35s; }
  .ring.frame.dim { box-shadow: 0 0 0 4px rgba(31, 111, 235, 0.16), 0 0 0 200vmax rgba(16, 24, 40, 0.22); }
  .ring.frame.away { border-style: dashed; background: rgba(31, 111, 235, 0.03); }

  /* Explore: the small card */
  .tip { position: fixed; width: min(250px, calc(100vw - 16px)); pointer-events: none; font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); }
  .tb { position: relative; padding: 10px 12px; background: #fff; border: 1px solid var(--edge); border-radius: 12px; box-shadow: var(--sheet-shadow); }
  .th { display: flex; align-items: center; gap: 8px; }
  .th b { font-size: 13.5px; font-weight: 650; letter-spacing: -0.01em; line-height: 1.25; }
  .tn { display: grid; place-items: center; flex: none; width: 20px; height: 20px; border-radius: 50%; background: var(--accent); color: #fff; font-size: 11.5px; font-weight: 700; }
  .tn.away, .tn.hidden { background: #fff; color: var(--accent); border: 1.5px dashed var(--accent); }
  .tn.missing { background: var(--warn-wash); color: var(--warn); border: 1.5px solid var(--warn-edge); }
  .tb p { margin-top: 4px; font-size: 12.5px; line-height: 1.45; color: var(--text); }

  /* Explore: the flashlight */
  .glow { position: fixed; left: 0; top: 0; width: 300px; height: 300px; border-radius: 50%; opacity: 0; transition: opacity 0.3s;
    background: radial-gradient(circle, rgba(31, 111, 235, 0.1), rgba(31, 111, 235, 0.04) 40%, transparent 68%); }
  .pin { position: fixed; display: inline-flex; align-items: center; height: 22px; border-radius: 999px; white-space: nowrap; background: var(--accent); color: #fff;
    font: 600 12px/22px system-ui, -apple-system, sans-serif; box-shadow: 0 0 0 2px #fff, 0 2px 6px rgba(16, 24, 40, 0.3); opacity: 0;
    transition: opacity 0.12s linear, transform 0.12s linear; }
  .pin .n { display: inline-block; width: 22px; text-align: center; }
  .pin .pl { display: inline-block; max-width: 0; overflow: hidden; opacity: 0; transition: max-width 0.5s var(--pop, ease), opacity 0.2s, padding 0.5s var(--pop, ease); }
  .pin.open .pl { max-width: 230px; opacity: 1; padding-right: 10px; }

  /* The controls in the bar */
  .job { padding: 3px 8px 3px 9px; font-weight: 600; color: var(--ink); flex: none; }
  .job:hover:not(:disabled), .job[aria-expanded="true"] { background: var(--wash); }
  .job:disabled { opacity: 0.5; cursor: default; }
  .job > svg:first-child { width: 14px; height: 14px; color: var(--accent); }
  .job .jn { display: inline-block; }
  .job .up { width: 12px; height: 12px; color: var(--quiet); transform: rotate(-90deg); transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1); }
  .job[aria-expanded="true"] .up { transform: rotate(90deg); }
  .type, .mseg { position: relative; display: inline-flex; flex: none; padding: 2px; background: var(--wash); border: 1px solid var(--edge); border-radius: 999px; }
  .type button { position: relative; z-index: 1; padding: 2px 10px; font-size: 12.5px; font-weight: 500; color: var(--muted); transition: color 0.2s; }
  .mseg { margin-inline-start: auto; }
  .mseg button { position: relative; z-index: 1; padding: 2px 10px 2px 7px; font-size: 12px; font-weight: 500; color: var(--text); transition: color 0.2s; }
  .mseg button svg { width: 13px; height: 13px; }
  .type button[aria-checked="true"], .mseg button[aria-checked="true"] { color: var(--ink); font-weight: 600; }
  .type .thumb, .mseg .thumb { position: absolute; top: 2px; bottom: 2px; border-radius: 999px; background: #fff; box-shadow: 0 1px 2px rgba(16, 24, 40, 0.16), 0 0 0 1px rgba(16, 24, 40, 0.04); }
  .mid { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; }
  .paused { position: relative; display: inline-flex; align-items: center; gap: 5px; flex: none; height: 22px; padding: 0 8px 0 6px; border-radius: 999px; background: var(--wash); border: 1px solid var(--edge); color: var(--text); font-size: 11.5px; font-weight: 600; cursor: default; }
  .paused svg { width: 13px; height: 13px; }
  .paused .tt { position: absolute; right: 0; bottom: calc(100% + 10px); width: 240px; padding: 7px 10px; border-radius: 8px; background: rgba(27, 31, 36, 0.92); color: #fff; font-size: 12px; font-weight: 400; line-height: 1.4; white-space: normal; opacity: 0; transition: opacity 0.15s; pointer-events: none; }
  .paused:hover .tt, .paused:focus-visible .tt { opacity: 1; }
  /* A narrow window needs the space for the steps: only the icon stays. */
  @media (max-width: 1150px) {
    .paused { padding: 0 4px; }
    .paused .pt { display: none; }
  }
  .hint { font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; }
  .soft { padding: 3px 12px 3px 9px; font-weight: 600; color: var(--accent); background: var(--accent-wash); flex: none; }
  .soft svg { width: 13px; height: 13px; }
  .end { margin-inline-start: auto; padding: 3px 10px 3px 8px; color: var(--muted); font-weight: 500; }
  .end:hover { background: var(--wash); color: var(--ink); }
  .end svg { width: 13px; height: 13px; }
  .tstat { color: var(--muted); }
  .tstat b { color: var(--ink); font-weight: 600; }

  /* Explore "In the bar": the step row */
  .steps { display: flex; align-items: center; min-width: 0; }
  .step { padding: 3px 8px 3px 3px; font-weight: 500; color: var(--text); transition: background-color 0.2s, color 0.2s; }
  .step .n { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--wash); border: 1px solid var(--edge); color: var(--muted); font-size: 11px; font-weight: 700;
    transition: background-color 0.25s, color 0.25s, border-color 0.25s, transform 0.35s var(--pop, ease); }
  .step.away, .step.hidden { color: var(--quiet); }
  .step.away .n, .step.hidden .n { background: #fff; border-style: dashed; border-color: #b4bcc6; }
  .step.missing .n { background: var(--warn-wash); border-color: var(--warn-edge); color: var(--warn); }
  .step.passed .n { background: var(--accent-wash); border-color: transparent; color: var(--accent); }
  .step.on { background: var(--accent-wash); color: var(--ink); }
  .step.on .n { background: var(--accent); border: 1px solid var(--accent); color: #fff; transform: scale(1.1); }
  .step.missing.on .n { background: var(--warn); border-color: var(--warn); }
  .step .lb { display: inline-block; overflow: hidden; vertical-align: bottom; }
  .steps.compact .step { padding-right: 3px; }
  .steps.compact .step .lb { max-width: 0; opacity: 0; transition: max-width 0.45s var(--pop, ease), opacity 0.2s; }
  .steps.compact .step.on { padding-right: 8px; }
  .steps.compact .step.on .lb { max-width: 80px; opacity: 1; }
  .lk { width: 10px; height: 2px; border-radius: 1px; background: var(--line); transition: background-color 0.25s; flex: none; }
  .lk.passed { background: rgba(31, 111, 235, 0.45); }

  /* The tour list */
  .sheet { position: fixed; width: min(330px, calc(100vw - 16px)); padding: 6px; background: #fff; border: 1px solid var(--edge); border-radius: 14px; box-shadow: var(--sheet-shadow);
    font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); transform-origin: 24px 100%; }
  .sh-head { display: flex; align-items: center; gap: 8px; padding: 6px 8px 8px; font-size: 12px; color: var(--muted); font-weight: 600; }
  .jobs { list-style: none; max-height: calc(100vh - 160px); overflow: auto; scrollbar-width: thin; }
  .jrow { display: grid; grid-template-columns: 30px 1fr auto; align-items: center; column-gap: 10px; width: 100%; padding: 7px 8px; border-radius: 9px; text-align: start; white-space: normal; }
  .jrow:hover { background: var(--wash); }
  .jrow.cur { background: var(--accent-wash); }
  .jrow .ic { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 9px; background: var(--wash); color: var(--text); }
  .jrow.cur .ic { background: var(--accent); color: #fff; }
  .jrow .rn { display: grid; font-weight: 600; line-height: 1.3; }
  .jrow small { font-weight: 400; font-size: 12px; color: var(--muted); }
  .badge { display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
  .badge svg { width: 12px; height: 12px; stroke-width: 2.2; }
  .badge.here { color: var(--accent); background: #fff; border: 1px solid rgba(31, 111, 235, 0.35); }
  .badge.done { color: var(--ok); background: var(--ok-wash); }
  .badge.draft { color: var(--muted); background: var(--wash); border: 1px dashed #c3c9d0; }
  .badge.miss { color: var(--warn); background: var(--warn-wash); }
  .sh-foot { display: flex; align-items: center; gap: 10px; margin-top: 2px; padding: 9px 8px 5px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); font-weight: 600; }

  /* Guided: the step card */
  .tcard { position: fixed; width: min(320px, calc(100vw - 16px)); font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); }
  .tbody { position: relative; padding: 14px 16px 12px; overflow: hidden; background: #fff; border: 1px solid var(--edge); border-radius: 12px; box-shadow: var(--sheet-shadow); }
  .tcard .notch { z-index: 1; }
  [data-side="none"] .notch { display: none; }
  .thead { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); }
  .tk { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 7px; background: var(--accent-wash); color: var(--accent); }
  .tk svg { width: 13px; height: 13px; }
  .tname { font-weight: 600; color: var(--text); }
  .tcount { margin-inline-start: auto; font-variant-numeric: tabular-nums; }
  .segs { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 4px; margin-top: 10px; }
  .segs i { height: 4px; border-radius: 2px; background: var(--line); transform-origin: left; }
  .segs i.done { background: rgba(31, 111, 235, 0.45); }
  .segs i.cur { background: var(--accent); }
  .ttitle { margin-top: 12px; font-size: 15px; line-height: 1.3; font-weight: 650; letter-spacing: -0.01em; }
  .ttext { margin-top: 4px; font-size: 13.5px; line-height: 1.45; color: var(--text); }
  .where { margin-top: 6px; font-size: 12.5px; color: var(--warn); }
  .tcard .roles { margin-top: 10px; }
  .safe { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; font-size: 12px; font-weight: 600; color: var(--ok); }
  .safe svg { width: 14px; height: 14px; }
  .tfoot { display: flex; align-items: center; gap: 8px; margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--line); font-size: 11.5px; color: var(--muted); }
  .keys { display: inline-flex; gap: 3px; }
  .b-back { padding: 4px 10px 4px 8px; font-weight: 500; color: var(--text); }
  .b-back:hover:not(:disabled) { background: var(--wash); }
  .b-back:disabled { opacity: 0.35; cursor: default; }
  .b-next { margin-inline-start: auto; padding: 5px 12px 5px 14px; font-weight: 600; background: var(--accent); color: #fff; box-shadow: 0 1px 2px rgba(16, 24, 40, 0.15); }
  .b-next:hover:not(:disabled) { background: #1a64d6; }
  .b-next:disabled { opacity: 0.35; cursor: default; }
  .b-next:active, .b-back:active:not(:disabled) { transform: scale(0.96); }
  .b-next svg, .b-back svg { width: 14px; height: 14px; }

  /* Steps on another page: a dashed number, as for a closed tab, and a thin line between the pages. */
  .step.elsewhere { color: var(--quiet); }
  .step.elsewhere .n { background: #fff; border-style: dashed; border-color: #b4bcc6; }
  .tn.elsewhere { background: #fff; color: var(--muted); border: 1.5px dashed #b4bcc6; }
  .pg { width: 1px; height: 16px; margin: 0 4px; background: var(--edge); flex: none; }

  /* The notes of a tour across pages: what to do on a send step, and a form that came back. */
  .where.send { color: var(--text); }
  .where.again { color: var(--warn); }

  @media (prefers-reduced-motion: reduce) {
    .pin, .pin .pl, .step .n, .steps.compact .step .lb, .ring.frame { transition: opacity 0.12s !important; }
    .job .up { transition: none !important; }
    .step.on .n, .b-next:active, .b-back:active:not(:disabled) { transform: none !important; }
  }
`;
