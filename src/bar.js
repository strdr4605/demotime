// DemoTime dev bar. The proxy injects this file into each HTML page as an ES module.
// It uses the screen specs whose `match` wins for the current URL path (see match.js) and gives an Inspect mode.
import { filesFor, routeOf } from './match.js';
import { EASE_IN, EASE_OUT, GLIDE, POP, place, reduced, viewport } from './motion.js';
import { checkTours, createOnboarding } from './onboarding.js';
import { checkStates, createStates } from './states.js';

// A page can contain the tag twice (for example its own copy and the injected one). Keep one bar only.
if (!window.__demotime) {
  window.__demotime = true;
  start();
}

function start() {

  // The bar is open: kept in this browser tab only (see keepOpen).
  const OPEN_KEY = 'demotime:open';

  // Known gaps in Inspect mode, not worth an overlay: a page capture listener on window added before ours
  // runs first; a keyboard change on a <select> is not blocked; Enter in a field submits a form that is not annotated.
  const PRESS_EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu'];

  // 16 px line icons, one stroke weight. Paths are drawn for a 16 x 16 box.
  const ICONS = {
    tab: '<path d="M1.5 13h13M3.5 13V4.75c0-.7.55-1.25 1.25-1.25h6.5c.7 0 1.25.55 1.25 1.25V13"/>',
    button: '<path d="M7 7l6.5 2.4-2.9 1.1-1.1 2.9z"/><path d="M5.5 2.5v2M2.5 5.5h2M3.3 3.3l1.3 1.3"/>',
    link: '<path d="M6.5 9.5l3-3M7 4.5l1-1a2.83 2.83 0 0 1 4 4l-1 1M9 11.5l-1 1a2.83 2.83 0 0 1-4-4l1-1"/>',
    combobox: '<rect x="1.75" y="3.75" width="12.5" height="8.5" rx="2"/><path d="M4.5 8h3.5M10 7.25l1.25 1.25 1.25-1.25"/>',
    textbox: '<rect x="1.75" y="4" width="12.5" height="8" rx="2"/><path d="M5 6.25v3.5"/>',
    checkbox: '<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/><path d="M5.25 8.25l1.9 1.9 3.6-4"/>',
    radio: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2" fill="currentColor" stroke="none"/>',
    area: '<rect x="2.25" y="2.25" width="11.5" height="11.5" rx="2" stroke-dasharray="2.4 2.1"/>',
    opens: '<path d="M9.5 2.75h3.75V6.5M13.25 2.75 7.5 8.5M11.25 9.5v2.75c0 .55-.45 1-1 1h-6.5c-.55 0-1-.45-1-1v-6.5c0-.55.45-1 1-1H6.5"/>',
    shield: '<path d="M8 1.75l5.25 1.85V7.5c0 3.05-2.15 5.45-5.25 6.75C4.9 12.95 2.75 10.55 2.75 7.5V3.6z"/>',
    check: '<path d="M3.5 8.5l3 3 6-6.5"/>',
    cross: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>',
    question: '<path d="M6 6.1a2 2 0 1 1 2.75 1.85c-.45.2-.75.6-.75 1.1v.45M8 11.75v.01"/>',
    code: '<path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5"/>',
    chevron: '<path d="M6 3.5 10.5 8 6 12.5"/>',
    pin: '<path d="M8 10.5v4M5 2h6M6.25 2v3.75L4 9.5h8L9.75 5.75V2"/>',
    mouse: '<rect x="4.25" y="1.75" width="7.5" height="12.5" rx="3.75"/><path d="M8 4.5v2"/>',
    target: '<circle cx="8" cy="8" r="5.25"/><circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none"/><path d="M8 .75v2.5M8 12.75v2.5M.75 8h2.5M12.75 8h2.5"/>',
    cursor: '<path d="M3.5 2.5l9 4.25-3.9 1.35L7.25 12z"/>',
    route: '<circle cx="3.75" cy="12.25" r="1.75"/><circle cx="12.25" cy="3.75" r="1.75"/><path d="M5.5 12.25h4.25a2.25 2.25 0 0 0 0-4.5h-3.5a2.25 2.25 0 0 1 0-4.5h4.25"/>',
    play: '<path d="M5 3.5v9l7.5-4.5z"/>',
    left: '<path d="M12.5 8h-9M7 4.5 3.5 8 7 11.5"/>',
    right: '<path d="M3.5 8h9M9 4.5 12.5 8 9 11.5"/>',
    bar: '<rect x="1.75" y="9.5" width="12.5" height="4.25" rx="2.1"/><circle cx="5" cy="11.6" r=".6" fill="currentColor"/><circle cx="8" cy="11.6" r=".6" fill="currentColor"/><circle cx="11" cy="11.6" r=".6" fill="currentColor"/>',
    light: '<circle cx="8" cy="8" r="2.25"/><path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.05 1.05M11.35 11.35l1.05 1.05M3.6 12.4l1.05-1.05M11.35 4.65l1.05-1.05"/>',
    safe: '<path d="M8 1.75l5.25 1.85V7.5c0 3.05-2.15 5.45-5.25 6.75C4.9 12.95 2.75 10.55 2.75 7.5V3.6z"/><path d="M5.75 8l1.6 1.6 3-3.1"/>',
    layers: '<path d="M8 2 14 5 8 8 2 5z"/><path d="M2 8l6 3 6-3"/><path d="M2 11l6 3 6-3"/>',
    reset: '<path d="M2.6 10a5.75 5.75 0 1 0 1.45-6.05L1.5 6.75"/><path d="M1.5 3v3.75h3.75"/>',
    chevl: '<path d="M10 3.5 5.5 8l4.5 4.5"/>',
    alert: '<circle cx="8" cy="8" r="6.25"/><path d="M8 4.9v3.6"/><circle cx="8" cy="11.1" r=".8" fill="currentColor" stroke="none"/>',
    inbox: '<path d="M1.75 9.25 3.6 3.75c.17-.5.63-.75 1.1-.75h6.6c.47 0 .93.25 1.1.75l1.85 5.5v3c0 .55-.45 1-1 1H2.75c-.55 0-1-.45-1-1z"/><path d="M1.75 9.25H5.5l.9 1.75h3.2l.9-1.75h3.75"/>',
    loader: '<path d="M8 1.75v2.5M8 11.75v2.5M1.75 8h2.5M11.75 8h2.5M3.6 3.6l1.75 1.75M10.65 10.65l1.75 1.75M3.6 12.4l1.75-1.75M10.65 5.35l1.75-1.75"/>',
    info: '<circle cx="8" cy="8" r="6.25"/><path d="M8 7.25v3.9"/><circle cx="8" cy="4.95" r=".8" fill="currentColor" stroke="none"/>',
    window: '<rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2"/><path d="M1.75 5.75h12.5M5 9.5h6"/>',
  };

  // What the card calls the element, by its role.
  const KINDS = {
    tab: 'Tab', button: 'Button', link: 'Link', combobox: 'Dropdown',
    textbox: 'Field', checkbox: 'Checkbox', radio: 'Option', area: 'Area',
  };

  let allEntries = [];
  let entries = [];
  let pageSpecs = []; // the spec files of this page, in the order of their names
  let visible = new Map();
  let inspect = false;
  let current = null;
  let pinned = false;
  let specNote = '';
  // Where the card sits: below, above, right or left of the element, or at the pointer when no side has room.
  let side = null;
  // The last pointer position on the page. A hover card grows out of it.
  let pointer = null;
  // Where the card opened, for a card placed at the pointer: it stays there, so the pointer can reach it.
  let anchor = null;
  // The last pointer position on the current element: the way to the card starts there.
  let exitPoint = null;
  // While the pointer is on its way from the element to the card, the card waits instead of closing.
  let linger = null;
  let pendingEntry = null;
  let lastDistance = Infinity;
  // The Evidence list stays open or closed from one pinned card to the next.
  let evidenceOpen = false;
  // The mode: null, 'inspect' or 'onboarding'. One at a time.
  let mode = null;
  let allSpecs = [];
  // The tours of the current path, and what is wrong in their spec files.
  let tours = [];
  let tourProblems = [];
  // Onboarding's press guard (see setGuard), or null.
  let guard = null;
  // The proxy runs with --demo (demo mode, fictional data): a guided tour may let the person send a form.
  let demo = false;
  // The states of the current path, and what is wrong in their spec files.
  let stateList = [];
  let stateProblems = [];
  // The open modal dialogs of the page, in the order in which they were opened.
  let modals = [];

  const { host, bar, pill, name, modes, inspectButton, onboardingButton, statesButton, simTag, summary, unresolved, slot, statesSlot, card, ring, boxes } = mount();
  const modeButtons = { inspect: inspectButton, onboarding: onboardingButton, states: statesButton };
  const onboarding = createOnboarding({ bar, slot, modeButton: onboardingButton, setGuard, icon, esc, roleChip, isDemo: () => demo, follow, screensOf: (route) => filesFor(allSpecs, route).map((spec) => spec.screen) });
  const states = createStates({ bar, slot: statesSlot, tag: simTag, setGuard, otherMode: () => mode === 'onboarding', follow, icon, esc });

  const pageHandlers = {
    // Not pointerover: a scroll also sends it, when the page moves under a still mouse.
    pointermove: onHover,
    focusin: onHover,
    focusout: () => pinned || showCard(null),
    keydown: onKey,
    submit: onSubmit,
    scroll: queueDraw,
    resize: queueDraw,
  };
  for (const type of PRESS_EVENTS) pageHandlers[type] = onPress;

  // Onboarding's guard: Inspect's block on annotated parts, without the card.
  const guardHandlers = { submit: onGuardSubmit, change: onGuardChange };
  for (const type of PRESS_EVENTS) guardHandlers[type] = onGuardPress;

  pill.addEventListener('click', () => setOpen(pill.getAttribute('aria-expanded') !== 'true'));
  modes.addEventListener('click', (e) => {
    const button = e.target.closest('[data-mode]');
    if (button) chooseMode(button.dataset.mode);
  });
  modes.addEventListener('keydown', onModesKey);
  window.addEventListener('keydown', onEscape);
  card.addEventListener('click', onCardClick);
  // In a modal dialog of the page (see liftBar), the dialog must not take a press on the bar as its own.
  for (const type of PRESS_EVENTS) host.addEventListener(type, (e) => modals.length && e.stopPropagation());
  restoreOpen();

  loadSpecs()
    .then((found) => {
      allSpecs = found;
      allEntries = found.flatMap((spec) => Object.entries(spec.annotations ?? {}).flatMap(([key, ann]) => (isObject(ann) ? { key, ann, spec } : [])));
      if (allEntries.length || allSpecs.some((spec) => spec.checked.tours.length || spec.checkedStates.states.length)) watch();
      // A bar that restoreOpen opened shows its counts also when no spec has content to watch.
      else recheck();
      // A guided tour from the page before goes on here: the bar opens by itself, with Onboarding on.
      const page = pageTours(filesFor(allSpecs, routeOf(location)));
      if (onboarding.waiting(page.list, page.names)) {
        setOpen(true);
        setMode('onboarding');
      }
    })
    .catch((err) => {
      specNote = `specs not loaded: ${err.message}`;
      render();
    });

  // --- Inspect mode ---

  function setOpen(open) {
    pill.setAttribute('aria-expanded', open);
    keepOpen(open);
    // A collapsed bar must not leave a hidden mode that blocks clicks.
    if (!open) {
      setMode(null);
      // A collapsed bar shows the real page.
      states.reset();
    }
    morphBar(open);
    if (open) recheck();
    else render();
  }

  // A bar that was open on the page before starts open, without the opening motion. The mode stays off.
  function restoreOpen() {
    if (!wasOpen()) return;
    pill.setAttribute('aria-expanded', true);
    switchBar(true);
  }

  function setInspect(on) {
    inspect = on;
    for (const [type, fn] of Object.entries(pageHandlers)) {
      window[on ? 'addEventListener' : 'removeEventListener'](type, fn, true);
    }
    if (!on) closeCard();
    draw();
    if (on) follow();
  }

  // One mode at a time: Inspect, Onboarding, or none.
  function setMode(next) {
    if (next === mode) return;
    const previous = mode;
    mode = next;
    for (const button of Object.values(modeButtons)) {
      button.setAttribute('aria-checked', String(button.dataset.mode === mode));
    }
    // Onboarding and States measure their controls, so they must show before they start.
    showControls(pill.getAttribute('aria-expanded') === 'true');
    // Off first, then on: each mode sets or clears the shared guard.
    if (mode !== 'inspect') setInspect(false);
    if (mode !== 'onboarding') onboarding.setOn(false);
    if (mode !== 'states') states.setOn(false);
    if (mode === 'inspect') setInspect(true);
    if (mode === 'onboarding') onboarding.setOn(true);
    if (mode === 'states') states.setOn(true);
    // A simulated state keeps the page guarded when no mode does.
    if (mode !== 'onboarding' && mode !== 'states') states.settle();
    moveThumb(previous);
    render();
  }

  // A click on a mode sets it on; a click on the lit mode sets it off. Onboarding needs tours on the screen.
  function chooseMode(next) {
    if (next === 'onboarding' && !tours.length) return;
    if (next === 'states' && !stateList.length) return;
    setMode(mode === next ? null : next);
  }

  // The arrow keys move between the modes, as in any radio group. Dimmed modes are skipped.
  function onModesKey(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const order = Object.values(modeButtons).filter((b) => b === e.target || b.getAttribute('aria-disabled') !== 'true');
    const at = order.indexOf(e.target);
    const next = order[(at + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length];
    if (!next || next === e.target) return;
    next.focus();
    setMode(next.dataset.mode);
  }

  // The blue thumb: it grows in, stretches over both modes on a switch and settles, or shrinks away.
  function moveThumb(previous) {
    const thumb = modes.querySelector('.thumb');
    for (const a of thumb.getAnimations()) a.cancel();
    if (!mode) {
      thumb.style.opacity = '0';
      if (reduced()) thumb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 });
      else thumb.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.86)' }], { duration: 150, easing: EASE_IN });
      return;
    }
    const to = modeButtons[mode];
    Object.assign(thumb.style, { left: `${to.offsetLeft}px`, width: `${to.offsetWidth}px`, opacity: '1' });
    if (reduced()) return thumb.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    if (!previous) return thumb.animate([{ opacity: 0, transform: 'scale(0.7)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320, easing: POP });
    // The leading edge goes first; for a moment the thumb covers both modes, then the back edge catches up.
    const from = modeButtons[previous];
    const left = Math.min(from.offsetLeft, to.offsetLeft);
    const right = Math.max(from.offsetLeft + from.offsetWidth, to.offsetLeft + to.offsetWidth);
    thumb.animate(
      [
        { left: `${from.offsetLeft}px`, width: `${from.offsetWidth}px` },
        { left: `${left}px`, width: `${right - left}px`, offset: 0.42 },
        { left: `${to.offsetLeft}px`, width: `${to.offsetWidth}px` },
      ],
      { duration: 460, easing: GLIDE },
    );
  }

  // The right side of the open bar: the counts (no mode, or Inspect), the Onboarding controls or the States
  // controls. The Simulated tag shows in every mode while a state is on.
  function showControls(animate = false) {
    const open = bar.classList.contains('open');
    const counts = open && (mode === null || mode === 'inspect');
    const rise = animate && counts && summary.hidden && !reduced();
    modes.hidden = !open;
    summary.hidden = !counts;
    slot.hidden = !open || mode !== 'onboarding';
    statesSlot.hidden = !open || mode !== 'states';
    simTag.hidden = !open || !states.active();
    if (rise) summary.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE_OUT });
  }

  // Escape closes one thing at a time. The Inspect card goes first (Inspect's onKey stops the event),
  // then the tour list or a running tour (Onboarding), then the mode itself.
  function onEscape(e) {
    if (e.key !== 'Escape' || !mode || e.defaultPrevented) return;
    e.preventDefault();
    if (mode === 'onboarding' && onboarding.escape()) return;
    // States: the state list, then the card. Escape never resets the state.
    if (mode === 'states' && states.escape()) return;
    setMode(null);
  }

  // Onboarding's press guard: { blockAll, allows, pressing(e), open(), sends(), blocked() }, or null to remove it.
  // sends() (optional): a page script sends a form with form.submit(). blocked() (optional): a click was stopped.
  function setGuard(next) {
    const was = Boolean(guard);
    guard = next;
    if (Boolean(guard) === was) return;
    for (const [type, fn] of Object.entries(guardHandlers)) {
      window[guard ? 'addEventListener' : 'removeEventListener'](type, fn, true);
    }
    // form.submit() from a page script fires no submit event: a guided tour stops it here.
    HTMLFormElement.prototype.submit = guard ? guardedSubmit : pageSubmit;
    HTMLFormElement.prototype.requestSubmit = guard ? guardedRequestSubmit : pageRequestSubmit;
  }

  const pageSubmit = HTMLFormElement.prototype.submit;
  const pageRequestSubmit = HTMLFormElement.prototype.requestSubmit;

  function guardedSubmit() {
    if (stopsAll()) return;
    guard?.sends?.();
    pageSubmit.call(this);
  }

  function guardedRequestSubmit(submitter) {
    if (stopsAll()) return;
    pageRequestSubmit.call(this, submitter);
  }

  // A guided tour, except at an open send step: nothing on the page reacts.
  function stopsAll() {
    return Boolean(guard?.blockAll() && !guard.open());
  }

  // A guided tour stops every press; otherwise annotated parts are blocked, except the tabs a tour may press.
  // A click the tour makes itself (pressing) goes through.
  function onGuardPress(e) {
    // open(): in demo mode, at a send step, the person fills in the page and presses its Next.
    if (fromBar(e) || guard.pressing(e) || guard.open()) return;
    const entry = entryFor(e);
    if (!guard.blockAll() && (!entry || guard.allows(entry))) return;

    block(e);
    if (e.type === 'click') guard.blocked?.();
  }

  // A guided tour stops the page handlers of a field that the keyboard changes (for example a select that sends on change).
  function onGuardChange(e) {
    if (!fromBar(e) && stopsAll()) block(e);
  }

  function onGuardSubmit(e) {
    if (guard.open()) return;
    if (guard.blockAll() || visible.has(e.submitter) || visible.has(e.target)) block(e);
  }

  function onHover(e) {
    if (fromBar(e)) {
      // The pointer reached the card: the card stays open.
      if (e.composedPath().includes(card)) cancelLinger();
      return;
    }
    const moved = e.type === 'pointermove';
    if (moved) pointer = { x: e.clientX, y: e.clientY };
    if (pinned) return;

    const entry = entryFor(e);
    if (entry && entry === current) {
      cancelLinger();
      if (moved) exitPoint = pointer;
      return;
    }
    // On the way from the element to its card the pointer crosses the gap, and possibly other elements.
    if (moved && current && onTheWay(pointer)) return waitOnTheWay(entry);
    cancelLinger();
    showCard(entry, moved ? pointer : null);
  }

  // The way to the card: the shape that spans the point where the pointer left the element and the card.
  function onTheWay(p) {
    if (card.hidden) return false;
    const b = cardBox(8);
    const from = exitPoint ?? centerOf(current.el.getBoundingClientRect());
    const corners = [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]];
    return insideHull(hull([[from.x, from.y], ...corners]), p);
  }

  // The card waits while the pointer gets closer to it. A pointer that stops on the way, or turns away,
  // has changed its mind: after a short wait the card goes to the element under the pointer, or closes.
  function waitOnTheWay(entry) {
    pendingEntry = entry;
    const distance = distanceToCard(pointer);
    const closer = distance < lastDistance;
    lastDistance = distance;
    if (linger && !closer) return;
    clearTimeout(linger);
    linger = setTimeout(() => {
      linger = null;
      lastDistance = Infinity;
      if (!pinned) showCard(pendingEntry, pointer);
    }, 400);
  }

  function cancelLinger() {
    clearTimeout(linger);
    linger = null;
    lastDistance = Infinity;
  }

  // A click on a hover card pins it. A click on its Evidence line also opens the list.
  function onCardClick(e) {
    if (pinned || !current) return;
    if (e.composedPath().some((node) => node.localName === 'summary')) {
      e.preventDefault();
      evidenceOpen = true;
    }
    cancelLinger();
    pinned = true;
    showCard(current, pointer);
  }

  function onPress(e) {
    if (fromBar(e)) return;
    const entry = entryFor(e);
    if (!entry) {
      if (e.type === 'click') closeCard();
      return;
    }

    block(e);
    if (e.type !== 'click') return;
    pinned = true;
    showCard(entry, pointer);
  }

  // Enter in a text field submits the form without a click on the button.
  function onSubmit(e) {
    if (visible.has(e.submitter) || visible.has(e.target)) block(e);
  }

  function onKey(e) {
    if (e.key !== 'Escape' || !current) return;
    block(e);
    closeCard();
  }

  function block(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function fromBar(e) {
    return e.composedPath().includes(host);
  }

  function entryFor(e) {
    for (const node of e.composedPath()) {
      if (visible.has(node)) return visible.get(node);
    }
    return null;
  }

  // --- Spec loading and element status ---

  async function loadSpecs() {
    const [names, config] = await Promise.all([getJson('/__demotime/screens.json'), loadConfig()]);
    demo = config.demo === true;
    const specs = await Promise.all(
      names.map((name) =>
        getJson(`/__demotime/screens/${encodeURIComponent(name)}.json`)
          .then((spec) => readable(spec, name))
          .catch((err) => skipSpec(name, err)),
      ),
    );

    const found = specs.filter(Boolean);
    const byName = new Map(found.map((spec) => [spec.screen, spec]));

    // The tours are checked once, at load. Each tour keeps its spec, and each step the spec of its page,
    // to find its part among the entries.
    return found.filter((spec) => {
      try {
        const checked = checkTours(spec, byName);
        for (const tour of checked.tours) {
          tour.spec = spec;
          for (const step of tour.steps) step.spec = byName.get(step.screen) ?? null;
        }
        // The states are checked once too. Each keeps its spec, to find its parts among the entries.
        const checkedStates = checkStates(spec);
        for (const s of checkedStates.states) s.spec = spec;
        return Object.assign(spec, { checked, checkedStates });
      } catch (err) {
        return skipSpec(spec.screen, err);
      }
    });
  }

  // The name on the pill does not wait for the specs: it must also show when they do not load.
  async function loadConfig() {
    const config = await getJson('/__demotime/config.json').catch(() => ({}));
    name.classList.remove('waiting');
    if (config.iconOnly === true) {
      name.hidden = true;
      pill.title = 'DemoTime';
    }
    return config;
  }

  // The spec with safe values in the fields that the bar reads without a check. `demotime check` reports bad values.
  function readable(spec, name) {
    if (!isObject(spec)) throw new Error('the file is not a JSON object');
    // A spec without "screen" takes its file name, so a step's "screen" finds it.
    if (typeof spec.screen !== 'string') spec.screen = name;
    if (!Array.isArray(spec.roles)) delete spec.roles;
    return spec;
  }

  // A bad file is left out. It does not stop the bar or the other files.
  function skipSpec(name, err) {
    console.warn('[demotime]', `${name}: ${err.message}`);
    specNote = 'a spec failed to load, see console';
    return null;
  }

  function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  async function getJson(url) {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    return res.json();
  }

  function watch() {
    liftBar();
    recheck();
    let queued = false;
    // One recheck per frame is enough.
    const queueRecheck = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        recheck();
      });
    };
    // Tab switches, modals and Ajax updates change classes, styles or nodes.
    new MutationObserver((records) => {
      liftBar(records);
      queueRecheck();
    }).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'open'],
    });
    // A single-page app can change the path after its last change of the page.
    // shortcut: a browser without the Navigation API sees such a path only at the next change of the page.
    window.navigation?.addEventListener('currententrychange', queueRecheck);
    // A hash router changes only the hash. These events come in each browser, also when the page does not change.
    window.addEventListener('hashchange', queueRecheck);
    window.addEventListener('popstate', queueRecheck);
  }

  // A modal dialog is above all z-indexes, and the page outside it does not react. Thus the bar moves into the dialog
  // on top, as a popover: the size, the overflow and the transform of the dialog do not change it. When the dialog
  // closes or goes away, the bar moves back.
  // A dialog can close and open again before the observer runs. It is then above all others, also above a bar that is
  // already in it. Only its changes of "open" (`records`) tell this.
  // shortcut: does not see a dialog in a shadow root of the page.
  function liftBar(records = []) {
    const open = [...document.querySelectorAll('dialog:modal')];
    const changed = records.filter((r) => r.attributeName === 'open').map((r) => r.target);
    const known = modals.filter((d) => open.includes(d) && !changed.includes(d));
    const opened = open.filter((d) => !known.includes(d)).sort((a, b) => changed.lastIndexOf(a) - changed.lastIndexOf(b));
    modals = [...known, ...opened];
    const home = modals.at(-1) ?? document.documentElement;
    if (host.parentNode === home && !opened.includes(home)) return;

    // Also when the bar is already there: this closes the popover, and it opens again on top.
    home.append(host);
    if (!modals.length) return host.removeAttribute('popover');
    host.setAttribute('popover', 'manual');
    host.showPopover();
  }

  function recheck() {
    // Counts show only in the open bar, and Inspect needs the open bar. setOpen rechecks on open.
    if (!bar.classList.contains('open')) return;

    // Filter here, not at load: a single-page app changes the path or the hash route without a reload.
    pageSpecs = filesFor(allSpecs, routeOf(location));
    entries = allEntries.filter((e) => pageSpecs.includes(e.spec));
    visible = new Map();
    for (const entry of entries) {
      entry.el = null;
      entry.sameAs = null;
      try {
        entry.el = find(entry.ann.selector);
      } catch {
        entry.invalid = true;
      }
      entry.status = !entry.el ? 'unresolved' : isVisible(entry.el) ? 'visible' : 'hidden';
      if (entry.status !== 'visible') continue;
      // Inspect shows one annotation for each element: the first one. One from another file goes to the unresolved list.
      const first = visible.get(entry.el);
      if (!first) visible.set(entry.el, entry);
      else if (first.spec !== entry.spec) entry.sameAs = first;
    }

    const page = pageTours(pageSpecs);
    tours = page.list;
    tourProblems = page.problems;
    onboarding.update(tours, entries, page.names);
    if (mode === 'onboarding' && !tours.length) setMode(null);
    stateList = pageSpecs.flatMap((spec) => spec.checkedStates.states);
    stateProblems = pageSpecs.flatMap((spec) => spec.checkedStates.problems.map((p) => ({ ...p, screen: spec.screen })));
    states.update(stateList, entries);
    if (mode === 'states' && !stateList.length) setMode(null);

    // Also true when the element is hidden, removed, or belongs to the previous route.
    if (current && visible.get(current.el) !== current) closeCard();
    render();
    draw();
  }

  // The tours of this page: those that start here first, then those that pass through it. The problems are
  // those of this page's own files (`here`).
  function pageTours(here) {
    const names = here.map((spec) => spec.screen);
    const starts = (t) => names.includes(t.steps[0].screen);
    const list = allSpecs.flatMap((spec) => spec.checked.tours).filter((t) => t.steps.some((s) => names.includes(s.screen)));
    list.sort((a, b) => Number(starts(b)) - Number(starts(a)));
    return { list, names, problems: here.flatMap((spec) => spec.checked.problems.map((p) => ({ ...p, screen: spec.screen }))) };
  }

  // Playwright-like form role=<role>[name="<accessible name>"]: it needs no id or class in the page markup.
  // Any other selector is CSS. A bad selector throws, and recheck marks the entry invalid.
  function find(selector) {
    if (!selector.startsWith('role=')) return document.querySelector(selector);

    const m = selector.match(/^role=([\w-]+)\[name="(.*)"\]$/);
    if (!m) throw new SyntaxError(`bad role selector: ${selector}`);
    const [, role, name] = m;
    return [...document.querySelectorAll('*')].find((el) => roleOf(el) === role && nameOf(el) === squash(name)) ?? null;
  }

  // Set before first use: roleOf() runs only after the async spec load.
  const INPUT_ROLES = {
    button: 'button', submit: 'button', reset: 'button',
    text: 'textbox', email: 'textbox', tel: 'textbox', url: 'textbox', search: 'textbox',
    checkbox: 'checkbox', radio: 'radio',
  };

  // Implicit roles: a small subset of HTML-AAM. A <select> is always combobox, also with multiple or size > 1.
  function roleOf(el) {
    const explicit = el.getAttribute('role')?.trim();
    if (explicit) return explicit.split(/\s+/)[0];

    const tag = el.localName;
    if (tag === 'button') return 'button';
    if (tag === 'a') return el.hasAttribute('href') ? 'link' : null;
    if (tag === 'select') return 'combobox';
    if (tag === 'textarea') return 'textbox';
    if (/^h[1-6]$/.test(tag)) return 'heading';
    if (tag === 'input') return INPUT_ROLES[el.type] ?? null;
    return null;
  }

  // shortcut: no <label for>, title or placeholder names, add them when a spec needs to name a field.
  function nameOf(el) {
    const ids = el.getAttribute('aria-labelledby');
    const labelledBy = ids && ids.trim().split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
    const isInputButton = el.localName === 'input' && ['button', 'submit', 'reset'].includes(el.type);
    return squash(el.getAttribute('aria-label') || labelledBy || (isInputButton ? el.value : el.textContent));
  }

  function squash(text) {
    return text.replace(/\s+/g, ' ').trim();
  }

  function isVisible(el) {
    if (!el.checkVisibility) return el.getClientRects().length > 0;
    return el.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true });
  }

  // --- Rendering ---

  function render() {
    const hidden = entries.filter((e) => e.status === 'hidden').length;
    const bad = entries.filter((e) => e.status === 'unresolved');

    const stats = entries.length ? [['ok', `${visible.size} inspectable`]] : [['muted', `no spec for ${routeOf(location)}`]];
    if (hidden) stats.push(['muted', `${hidden} on other tabs`]);
    if (specNote) stats.push(['warn', specNote]);
    summary.innerHTML = stats
      .map(([tone, text]) => `<span class="stat"><i class="dot ${tone}"></i>${esc(text)}</span>`)
      .join('<span class="sep"> · </span>');

    // With 2 or more files on the page, each problem names its file.
    const file = (screen) => (pageSpecs.length > 1 ? `<code>${esc(screen)}.json</code> ` : '');
    const problems = [
      ...bad.map((e) => `<li>${file(e.spec.screen)}<b>${esc(e.key)}</b> <code>${esc(e.ann.selector)}</code>${e.invalid ? ' (invalid selector)' : ''}</li>`),
      ...entries
        .filter((e) => e.sameAs)
        .map((e) => `<li>${file(e.spec.screen)}<b>${esc(e.key)}</b> is the same element as "${esc(e.sameAs.key)}" in ${esc(e.sameAs.spec.screen)}.json</li>`),
      ...[...tourProblems, ...onboarding.problems()].map((p) => `<li>${file(p.screen)}<b>${esc(p.tour ? `tour ${p.tour}` : 'tours')}</b> ${esc(p.message)}</li>`),
      ...stateProblems.map((p) => `<li>${file(p.screen)}<b>${esc(p.state ? `state ${p.state}` : 'states')}</b> ${esc(p.message)}</li>`),
    ];
    unresolved.hidden = !problems.length || pill.getAttribute('aria-expanded') !== 'true' || mode === 'onboarding' || mode === 'states';
    unresolved.querySelector('summary').innerHTML = `${icon('chevron', 'chev')}<span>${problems.length} unresolved</span>`;
    unresolved.querySelector('ul').innerHTML = problems.join('');

    // Onboarding needs tours on this screen.
    onboardingButton.setAttribute('aria-disabled', String(!tours.length));
    onboardingButton.title = tours.length ? '' : 'No tours on this screen yet';
    // States needs states on this screen.
    statesButton.setAttribute('aria-disabled', String(!stateList.length));
    statesButton.title = stateList.length ? '' : 'No states on this screen yet';
  }

  function showCard(entry, origin = null) {
    if (!entry) return closeCard();
    const previous = current;
    // Measured before the change: the card and the frame move on from where they are now, also in mid-animation.
    const cardFrom = card.hidden ? null : card.getBoundingClientRect();
    const ringFrom = ring.hidden ? null : ring.getBoundingClientRect();
    for (const el of [card, ring]) for (const a of el.getAnimations()) a.cancel();

    // A new element gets a fresh side. A pinned card keeps its side while it still fits there.
    if (previous !== entry) {
      side = null;
      anchor = origin ?? pointer;
      exitPoint = origin;
    }
    current = entry;
    card.classList.toggle('pinned', pinned);
    card.innerHTML = cardHtml(entry);
    card.hidden = false;
    ring.hidden = false;

    const details = card.querySelector('details');
    details?.addEventListener('toggle', () => {
      // The event is asynchronous: the card can be closed before it comes.
      if (!current) return;
      evidenceOpen = details.open;
      placeCard({ keepSide: true });
    });

    draw();
    if (!previous) {
      cardIn(origin);
      ringIn();
    } else if (previous !== entry) {
      cardMove(cardFrom);
      ringMove(ringFrom);
    } else if (pinned) {
      // The full card can need another side: it glides there.
      cardMove(cardFrom);
      pinPulse();
    }
  }

  function closeCard() {
    cancelLinger();
    if (!current) return;
    cardOut();
    ringOut();
    current = null;
    pinned = false;
    side = null;
    card.hidden = true;
    card.classList.remove('pinned');
    draw();
  }

  let drawQueued = false;
  function queueDraw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(() => {
      drawQueued = false;
      draw();
    });
  }

  // While Inspect is on, or a tour or a state shows its frame: the frames follow each part that moves. A style rule, a
  // font or an image can move a part, and no event tells it. Thus the positions are compared in each frame, and drawn
  // only after a change. Onboarding and States start it when they show a frame; it stops when no frame is left.
  let following = 0;
  function follow(before = '') {
    cancelAnimationFrame(following);
    const framed = onboarding.framed() ?? states.framed();
    if (!inspect && !framed) return;
    const parts = inspect ? entries.flatMap((e) => e.el ?? []) : [framed];
    const now = parts.map((el) => Object.values(el.getBoundingClientRect().toJSON()).join()).join(' ');
    if (before && now !== before) {
      if (entries.some((e) => parts.includes(e.el) && isVisible(e.el) !== (e.status === 'visible'))) recheck();
      else {
        draw();
        onboarding.reposition();
        states.reposition();
      }
    }
    following = requestAnimationFrame(() => follow(now));
  }

  // Outlines live in the shadow root as fixed boxes, so the page DOM and styles stay unchanged.
  // The current element gets the solid frame instead of a dashed box.
  function draw() {
    boxes.replaceChildren(
      ...(inspect ? [...visible.keys()] : [])
        .filter((el) => el !== current?.el)
        .map((el) => {
          const r = el.getBoundingClientRect();
          const box = document.createElement('div');
          box.className = 'box';
          Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
          return box;
        }),
    );
    if (!current) return;
    placeRing(current.el);
    placeCard();
  }

  function placeRing(el) {
    const r = el.getBoundingClientRect();
    const pad = 4;
    Object.assign(ring.style, {
      left: `${r.left - pad}px`,
      top: `${r.top - pad}px`,
      width: `${r.width + pad * 2}px`,
      height: `${r.height + pad * 2}px`,
    });
    ring.classList.toggle('pinned', pinned);
  }

  // The card goes beside the element, never over it: below first, then above, then after it, then before it.
  // It keeps its side while that side still has room, so a scroll does not make it jump.
  function placeCard({ keepSide = false } = {}) {
    const el = current.el;
    const body = card.querySelector('.body');
    const rtl = getComputedStyle(el).direction === 'rtl';
    card.dir = rtl ? 'rtl' : 'ltr';
    body.style.maxHeight = '';
    const h = card.offsetHeight;
    const p = place({
      rect: el.getBoundingClientRect(),
      w: card.offsetWidth,
      h,
      view: viewport(),
      floor: floorY(),
      order: rtl ? ['below', 'above', 'left', 'right'] : ['below', 'above', 'right', 'left'],
      side,
      keep: keepSide,
      rtl,
      anchor,
    });
    if (p.height < h) body.style.maxHeight = `${p.height}px`;
    card.style.setProperty('--notch', `${p.notch}px`);
    card.style.left = `${p.left}px`;
    card.style.top = `${p.top}px`;
    card.dataset.side = p.side;
    side = p.side;
  }

  // The lowest point a card may reach: above the open bar, else above the bottom of the window.
  function floorY() {
    return (bar.classList.contains('open') ? bar.getBoundingClientRect().top : viewport().h) - 8;
  }

  function cardHtml({ key, ann, spec, el }) {
    const perm = ann.permission;
    const roles = spec.roles ?? Object.keys(perm?.roles ?? {});
    const kind = kindOf(el);
    const permEvidence = [].concat(perm?.evidence ?? []);
    const ownEvidence = [].concat(ann.evidence ?? []);
    const count = permEvidence.length + ownEvidence.length;

    return `
      <div class="body">
        <header class="head">
          <span class="kind">${icon(kind)}</span>
          <p class="title">${esc(titleOf(key, el))}</p>
          <div class="meta"><code title="${esc(key)}">${esc(key)}</code><span class="sep-dot" aria-hidden="true">·</span><span class="kind-name">${KINDS[kind]}</span>${chip(ann.status)}</div>
        </header>
        ${ann.does ? `<p class="does">${esc(ann.does)}</p>` : ''}
        ${
          ann.opens
            ? `<div class="fact">${icon('opens')}<div><p class="label">Opens</p><p class="text clamp3">${esc(ann.opens)}</p></div></div>`
            : ''
        }
        <section class="access">
          <div class="access-head">${icon('shield')}<p class="label">Who can use it</p>${perm ? chip(perm.status, true) : ''}</div>
          ${
            perm
              ? `<ul class="roles">${roles.map((role) => roleChip(role, perm.roles?.[role])).join('')}</ul>
                 ${perm.rule ? `<p class="rule clamp2">${esc(perm.rule)}</p>` : ''}`
              : '<p class="rule">Not documented.</p>'
          }
        </section>
        ${
          count
            ? `<details class="evidence"${pinned && evidenceOpen ? ' open' : ''}>
                <summary${pinned ? '' : ' tabindex="-1"'}>${icon('code')}<span>Evidence</span><span class="count">${count}</span>${icon('chevron', 'chev')}</summary>
                ${evidenceGroup('Access', permEvidence)}${evidenceGroup('Behavior', ownEvidence)}
              </details>`
            : ''
        }
        <footer class="foot">${
          pinned
            ? `<span class="pinned-label">${icon('pin')}Pinned</span><span class="esc"><kbd>Esc</kbd> to close</span>`
            : `${icon('mouse')}<span>Click to pin and read everything</span>`
        }</footer>
      </div>
      <span class="notch" aria-hidden="true"></span>`;
  }

  function kindOf(el) {
    if (el.getAttribute('role') === 'tab' || el.closest('[role="tablist"], .nav-tabs')) return 'tab';
    const role = roleOf(el);
    return role in KINDS ? role : 'area';
  }

  // The element's own words when they are short, else the spec key in words.
  function titleOf(key, el) {
    const field = /^(select|textarea)$/.test(el.localName) || (el.localName === 'input' && !['button', 'submit', 'reset'].includes(el.type));
    let text = '';
    if (el.labels?.length) text = el.labels[0].textContent;
    else if (field) text = el.getAttribute('aria-label') || el.placeholder || '';
    else text = nameOf(el);
    text = squash(text ?? '').replace(/:$/, '');
    return text && text.length <= 48 ? text : sentence(key);
  }

  function chip(status, small = false) {
    const ok = status === 'verified';
    return `<span class="chip ${ok ? 'ok' : 'warn'}${small ? ' sm' : ''}">${icon(ok ? 'check' : 'question')}${esc(
      ok ? 'Verified' : sentence(status ?? 'unverified'),
    )}</span>`;
  }

  // The colon and the value stay in the text for screen readers; the chip shows them as color and icon.
  function roleChip(role, value = 'not set') {
    const tone = value === 'allowed' ? 'allowed' : value === 'denied' ? 'denied' : 'unset';
    const mark = { allowed: 'check', denied: 'cross', unset: 'question' }[tone];
    return `<li class="role ${tone}" title="${esc(role)}: ${esc(value)}">${icon(mark)}<span>${esc(role)}</span><span class="vh">: ${esc(value)}</span></li>`;
  }

  function evidenceGroup(title, items) {
    if (!items.length) return '';
    return `<div class="ev-group"><p class="ev-title">${title}</p><ul>${items.map(pathItem).join('')}</ul></div>`;
  }

  // The file name and lines carry the weight; the folders are quieter.
  function pathItem(item) {
    const [, dir = '', file = ''] = String(item).match(/^(.*\/)?([^/]*)$/);
    const [, name, lines = ''] = file.match(/^(.*?)(:[\d,\s-]+)?$/);
    return `<li><code><span class="dir">${esc(dir)}</span><span class="file">${esc(name)}</span><span class="lines">${esc(lines)}</span></code></li>`;
  }

  function sentence(text) {
    const words = String(text).replace(/[-_]+/g, ' ').trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
  }

  function icon(name, className = '') {
    return `<svg viewBox="0 0 16 16" aria-hidden="true"${className ? ` class="${className}"` : ''}>${ICONS[name]}</svg>`;
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  }

  function centerOf(r) {
    return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
  }

  // The card's place without its running animation (a growing card is still smaller), widened by `pad`.
  function cardBox(pad = 0) {
    const left = parseFloat(card.style.left) - pad;
    const top = parseFloat(card.style.top) - pad;
    return { left, top, right: left + card.offsetWidth + pad * 2, bottom: top + card.offsetHeight + pad * 2 };
  }

  function distanceToCard(p) {
    const b = cardBox();
    return Math.hypot(Math.max(b.left - p.x, 0, p.x - b.right), Math.max(b.top - p.y, 0, p.y - b.bottom));
  }

  // Convex hull of a few points (monotone chain).
  function hull(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) =>
      list.reduce((out, p) => {
        while (out.length >= 2 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
        out.push(p);
        return out;
      }, []);
    const lower = half(sorted);
    const upper = half([...sorted].reverse());
    return [...lower.slice(0, -1), ...upper.slice(0, -1)];
  }

  // Inside a convex polygon: the point is on the same side of every edge.
  function insideHull(poly, p) {
    let sign = 0;
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[(i + 1) % poly.length];
      const s = Math.sign((bx - ax) * (p.y - ay) - (by - ay) * (p.x - ax));
      if (s && sign && s !== sign) return false;
      sign ||= s;
    }
    return true;
  }

  // --- Motion ---

  // The card grows out of the pointer (or, from the keyboard, out of the element's edge) to its place.
  function cardIn(origin) {
    if (reduced()) return card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    const r = card.getBoundingClientRect();
    const o = origin ?? anchorPoint();
    card.style.transformOrigin = `${o.x - r.left}px ${o.y - r.top}px`;
    card.animate(
      [
        { opacity: 0, transform: 'scale(0.35)', filter: 'blur(3px)' },
        { opacity: 1, filter: 'blur(0px)', offset: 0.4 },
        { opacity: 1, transform: 'none', filter: 'blur(0px)' },
      ],
      { duration: 280, easing: POP },
    );
  }

  // From one element to the next, the card glides; its new content fades in.
  function cardMove(from) {
    if (reduced() || !from) return;
    const to = card.getBoundingClientRect();
    card.style.transformOrigin = '0 0';
    card.animate(
      [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transform: 'none' }],
      { duration: 260, easing: GLIDE },
    );
    card.querySelector('.body').animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 180, easing: EASE_OUT });
  }

  // A copy of the card fades out, so the real card is hidden at once and its state stays simple.
  function cardOut() {
    if (card.hidden || reduced()) return;
    const r = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.className = card.className.replace('card', 'ghost');
    ghost.removeAttribute('role');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    if (pointer) ghost.style.transformOrigin = `${pointer.x - r.left}px ${pointer.y - r.top}px`;
    card.after(ghost);
    ghost
      .animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.94)' }], { duration: 140, easing: EASE_IN, fill: 'forwards' })
      .finished.catch(() => {})
      .then(() => ghost.remove());
  }

  // The frame locks on: it closes in on the element.
  function ringIn() {
    if (reduced()) return;
    ring.animate([{ opacity: 0, transform: 'scale(1.18)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE_OUT });
  }

  function ringMove(from) {
    if (reduced() || !from) return;
    const to = ring.getBoundingClientRect();
    const box = (r) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    ring.animate([box(from), box(to)], { duration: 260, easing: GLIDE });
  }

  function ringOut() {
    if (reduced()) {
      ring.hidden = true;
      return;
    }
    ring
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: EASE_IN, fill: 'forwards' })
      .finished.then(() => {
        if (!current) ring.hidden = true;
      })
      .catch(() => {});
  }

  // A click on an open card pins it: a ripple goes out from the card and the frame. Shadows only, so nothing moves.
  function pinPulse() {
    if (reduced()) return;
    for (const el of [card.querySelector('.body'), ring]) {
      const base = getComputedStyle(el).boxShadow;
      el.animate(
        [{ boxShadow: `0 0 0 0 rgba(31, 111, 235, 0.45), ${base}` }, { boxShadow: `0 0 0 10px rgba(31, 111, 235, 0), ${base}` }],
        { duration: 450, easing: EASE_OUT },
      );
    }
  }

  // The point of the element nearest to the card.
  function anchorPoint() {
    const r = current.el.getBoundingClientRect();
    const x = (r.left + r.right) / 2;
    const y = (r.top + r.bottom) / 2;
    return { below: { x, y: r.bottom }, above: { x, y: r.top }, right: { x: r.right, y }, left: { x: r.left, y } }[side] ?? { x, y };
  }

  // The bar animates its own box (FLIP on layout values): measure, switch the layout, play from the old box to the new one.
  // Opening, the pill lifts, stretches along the bottom edge, dips past it and settles: it snaps onto the edge.
  // Closing, the controls fade first, then the bar shrinks back into the pill.
  let barToken = 0;
  function morphBar(open) {
    const token = ++barToken;
    const controls = [modes, summary, unresolved, slot, statesSlot, simTag];
    for (const el of controls) for (const a of el.getAnimations()) a.cancel();

    if (open) {
      const from = barBox();
      for (const a of bar.getAnimations()) a.cancel();
      switchBar(true);
      if (reduced()) return;
      animateBar(from, barBox(), true);
      controls
        .filter((el) => !el.hidden)
        .forEach((el, i) =>
          el.animate([{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], {
            duration: 260,
            delay: 200 + i * 60,
            easing: EASE_OUT,
            fill: 'backwards',
          }),
        );
      return;
    }

    const fades = reduced()
      ? []
      : controls.filter((el) => !el.hidden).map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: EASE_IN, fill: 'forwards' }));
    Promise.all(fades.map((a) => a.finished)).then(() => {
      if (token !== barToken) return;
      const from = barBox();
      for (const a of [...bar.getAnimations(), ...fades]) a.cancel();
      switchBar(false);
      if (!reduced()) animateBar(from, barBox(), false);
    }, () => {});
  }

  function switchBar(open) {
    bar.classList.toggle('open', open);
    showControls();
  }

  function barBox() {
    const r = bar.getBoundingClientRect();
    const cs = getComputedStyle(bar);
    const view = viewport();
    return {
      left: r.left,
      right: view.w - r.right,
      bottom: view.h - r.bottom,
      // A 999px pill radius stays round until the very end. Thus start from the radius that shows.
      borderRadius: `${Math.min(parseFloat(cs.borderTopLeftRadius), r.height / 2)}px`,
      borderWidth: `${cs.borderTopWidth} ${cs.borderRightWidth} ${cs.borderBottomWidth} ${cs.borderLeftWidth}`,
      padding: `${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`,
      boxShadow: cs.boxShadow,
    };
  }

  function animateBar(from, to, docking) {
    const frame = (b, change = {}) => {
      const f = { ...b, ...change };
      return {
        left: `${f.left}px`, right: `${f.right}px`, bottom: `${f.bottom}px`,
        borderRadius: f.borderRadius, borderWidth: f.borderWidth, padding: f.padding, boxShadow: f.boxShadow,
      };
    };
    const keyframes = docking
      ? [
          { ...frame(from), easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
          { ...frame(from, { bottom: from.bottom + 5 }), offset: 0.16, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)' },
          { ...frame(to, { bottom: to.bottom - 3, borderRadius: '10px' }), offset: 0.66, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
          frame(to),
        ]
      : [
          { ...frame(from), easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
          { ...frame(to, { bottom: to.bottom + 3 }), offset: 0.72, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' },
          frame(to),
        ];
    bar.animate(keyframes, { duration: docking ? 480 : 320 });
  }

  // --- Open or collapsed, in this browser tab only: kept over a page load, as the running tour is ---

  function keepOpen(open) {
    try {
      if (open) sessionStorage.setItem(OPEN_KEY, '1');
      else sessionStorage.removeItem(OPEN_KEY);
    } catch {
      // Storage blocked: the next page starts with the bar collapsed.
    }
  }

  function wasOpen() {
    try {
      return sessionStorage.getItem(OPEN_KEY) === '1';
    } catch {
      return false;
    }
  }

  // --- Shadow DOM ---

  function mount() {
    const host = document.createElement('demotime-bar');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${styles()}</style>
      <div class="boxes"></div>
      <div class="ring" hidden></div>
      <div class="card" role="status" hidden></div>
      <div class="bar" dir="ltr" role="region" aria-label="DemoTime">
        <button class="pill" aria-label="DemoTime" aria-expanded="false"><span class="mark">${icon('target')}</span><span class="name waiting">DemoTime</span>${icon('chevron', 'chev')}</button>
        <div class="modes" role="radiogroup" aria-label="Mode" hidden>
          <span class="thumb" aria-hidden="true"></span>
          <button role="radio" aria-checked="false" data-mode="inspect">${icon('cursor')}Inspect</button>
          <button role="radio" aria-checked="false" data-mode="onboarding">${icon('route')}Onboarding</button>
          <button role="radio" aria-checked="false" data-mode="states">${icon('layers')}States</button>
        </div>
        <span class="summary" hidden></span>
        <details class="unresolved" hidden><summary></summary><ul></ul></details>
        <div class="ob" hidden></div>
        <div class="st" hidden></div>
        <span class="simtag" tabindex="0" aria-describedby="dt-sim-tt" hidden><i class="sd"></i>Simulated<span class="tt" id="dt-sim-tt" role="tooltip">A simulated state is on. Clicks on annotated parts are paused. Reset to see the real page.</span></span>
      </div>`;
    // On <html>, not <body>: some pages replace the whole body.
    document.documentElement.append(host);

    const $ = (selector) => root.querySelector(selector);
    return {
      host,
      bar: $('.bar'),
      pill: $('.pill'),
      name: $('.name'),
      modes: $('.modes'),
      inspectButton: $('[data-mode="inspect"]'),
      onboardingButton: $('[data-mode="onboarding"]'),
      statesButton: $('[data-mode="states"]'),
      simTag: $('.simtag'),
      summary: $('.summary'),
      unresolved: $('.unresolved'),
      slot: $('.ob'),
      statesSlot: $('.st'),
      card: $('.card'),
      ring: $('.ring'),
      boxes: $('.boxes'),
    };
  }

  function styles() {
    return `
  /* !important: page rules for the host win over normal :host rules, but not over important ones. */
  :host {
    all: initial !important;
    display: block !important;
    position: fixed !important;
    left: 0 !important;
    bottom: 0 !important;
    width: 0 !important;
    height: 0 !important;
    z-index: 2147483647 !important;
    --ink: #1b1f24 !important;
    --text: #3d444d !important;
    --muted: #59636e !important;
    --quiet: #6e7781 !important;
    --line: #e3e6ea !important;
    --edge: #d5dae0 !important;
    --wash: #f3f5f7 !important;
    --accent: #1f6feb !important;
    --accent-wash: rgba(31, 111, 235, 0.1) !important;
    --ok: #1a7f37 !important;
    --ok-wash: #e7f5eb !important;
    --ok-edge: #a9dbb7 !important;
    --no: #b42335 !important;
    --no-wash: #fdedef !important;
    --warn: #865a00 !important;
    --warn-wash: #fff4d9 !important;
    --warn-edge: #d8a634 !important;
    --sheet-shadow: 0 1px 2px rgba(16, 24, 40, 0.07), 0 14px 34px -10px rgba(16, 24, 40, 0.32) !important;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  [hidden] { display: none !important; }
  ::selection { background: rgba(31, 111, 235, 0.2); }
  .bar, .card, .ghost { font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); }
  code, kbd { font: 11.5px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  svg { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

  /* --- Bar --- */
  .bar {
    position: fixed; left: 12px; bottom: 12px; display: flex; align-items: center; gap: 8px;
    padding: 4px; background: #fff; border: 1px solid var(--edge); border-radius: 999px;
    box-shadow: 0 1px 2px rgba(16, 24, 40, 0.08), 0 10px 26px -8px rgba(16, 24, 40, 0.3);
  }
  .bar.open {
    left: 0; right: 0; bottom: 0; border-radius: 0; border-width: 1px 0 0; padding: 4px 12px;
    box-shadow: 0 -1px 0 rgba(16, 24, 40, 0.02), 0 -10px 26px -14px rgba(16, 24, 40, 0.22);
  }
  button {
    font: inherit; color: inherit; background: none; border: 0; cursor: pointer;
    display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; white-space: nowrap;
  }
  button:focus-visible, summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .pill { padding: 3px 8px 3px 4px; font-weight: 600; transition: background-color 0.15s, transform 0.12s; }
  .pill:hover { background: var(--wash); }
  .pill:active { transform: scale(0.96); }
  /* Until the config tells if the name shows. */
  .name.waiting { visibility: hidden; }
  .mark { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 999px; background: var(--accent); color: #fff; }
  .mark svg { width: 14px; height: 14px; stroke-width: 1.7; }
  .pill .chev { width: 14px; height: 14px; color: var(--quiet); transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1); }
  .pill[aria-expanded="true"] .chev { transform: rotate(180deg); }
  /* The mode switch: a blue thumb slides under the mode that is on. */
  .modes { position: relative; display: inline-flex; flex: none; padding: 2px; background: var(--wash); border: 1px solid var(--edge); border-radius: 999px; }
  .modes button { position: relative; z-index: 1; padding: 3px 12px 3px 9px; font-weight: 500; color: var(--text); transition: color 0.2s, transform 0.12s; }
  .modes button svg { width: 14px; height: 14px; }
  .modes button:not([aria-checked="true"]):not([aria-disabled="true"]):hover { color: var(--ink); }
  .modes button[aria-checked="true"] { color: #fff; }
  .modes button[aria-disabled="true"] { opacity: 0.45; cursor: default; }
  .modes button:active:not([aria-disabled="true"]) { transform: scale(0.96); }
  .modes .thumb {
    position: absolute; top: 2px; bottom: 2px; left: 2px; width: 0; border-radius: 999px; background: var(--accent); opacity: 0;
    box-shadow: 0 1px 2px rgba(16, 24, 40, 0.18), 0 2px 6px -2px rgba(31, 111, 235, 0.5);
  }
  /* The Onboarding controls take the place of the counts. */
  .ob { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; color: var(--muted); white-space: nowrap; }
  .summary { display: flex; align-items: center; min-width: 0; color: var(--muted); white-space: nowrap; overflow: hidden; }
  .stat { display: inline-flex; align-items: center; gap: 6px; }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
  .dot.ok { color: #2da44e; }
  .dot.muted { color: #afb8c1; }
  .dot.warn { color: #bf8700; }
  .sep { margin: 0 8px; color: #afb8c1; }
  .unresolved { position: relative; color: var(--no); }
  .unresolved summary { display: inline-flex; align-items: center; gap: 4px; font-weight: 500; cursor: pointer; list-style: none; }
  .unresolved summary::-webkit-details-marker { display: none; }
  .unresolved .chev { width: 13px; height: 13px; transform: rotate(-90deg); transition: transform 0.2s; }
  .unresolved[open] .chev { transform: rotate(90deg); }
  .unresolved ul {
    position: absolute; bottom: calc(100% + 10px); left: 0; min-width: 300px; max-height: 40vh; overflow: auto;
    list-style: none; padding: 8px 12px; background: #fff; color: var(--ink);
    border: 1px solid var(--edge); border-radius: 10px; box-shadow: var(--sheet-shadow);
  }
  .unresolved li + li { margin-top: 4px; }

  /* --- Element outlines and the frame on the current element --- */
  .box { position: fixed; pointer-events: none; outline: 1px dashed rgba(31, 111, 235, 0.55); outline-offset: 2px; border-radius: 3px; }
  .ring {
    position: fixed; pointer-events: none; border: 2px solid var(--accent); border-radius: 8px;
    background: rgba(31, 111, 235, 0.06); box-shadow: 0 0 0 4px rgba(31, 111, 235, 0.14);
    transition: background-color 0.2s, box-shadow 0.2s;
  }
  .ring.pinned { background: rgba(31, 111, 235, 0.1); box-shadow: 0 0 0 5px rgba(31, 111, 235, 0.24); }

  /* --- Card --- */
  .card, .ghost { position: fixed; width: min(360px, calc(100vw - 16px)); }
  .ghost { pointer-events: none; }
  /* The pointer can rest on a hover card; a click on it pins it. */
  .card:not(.pinned) { cursor: pointer; }
  .body {
    position: relative; padding: 14px 16px 12px; overflow: auto; overscroll-behavior: contain;
    background: #fff; border: 1px solid var(--edge); border-radius: 12px; box-shadow: var(--sheet-shadow);
    overflow-wrap: anywhere; scrollbar-width: thin; scrollbar-color: #c3c9d0 transparent;
  }
  /* The title gets the full width; the key, the kind and the status share the line under it. */
  .head { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 10px; row-gap: 4px; align-items: center; }
  .kind { grid-row: span 2; align-self: start; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; background: var(--accent-wash); color: var(--accent); }
  .kind svg { width: 17px; height: 17px; }
  .title { font-size: 14.5px; line-height: 1.25; font-weight: 650; letter-spacing: -0.01em; overflow-wrap: break-word; }
  .meta { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 11.5px; color: var(--muted); white-space: nowrap; }
  .meta code { min-width: 0; font-size: 11px; color: var(--muted); background: var(--wash); padding: 0 5px; border-radius: 4px; overflow: hidden; text-overflow: ellipsis; }
  .meta .chip { margin-inline-start: auto; }
  .chip {
    display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 8px 0 6px; border-radius: 999px;
    font-size: 11.5px; font-weight: 600; white-space: nowrap; border: 1px solid;
  }
  .chip svg { width: 12px; height: 12px; stroke-width: 2.2; }
  .chip.ok { color: var(--ok); background: var(--ok-wash); border-color: var(--ok-edge); }
  .chip.warn { color: var(--warn); background: var(--warn-wash); border-color: var(--warn-edge); border-style: dashed; }
  .chip.sm { height: 20px; font-size: 11px; margin-inline-start: auto; }
  .does { margin-top: 12px; font-size: 13.5px; line-height: 1.45; color: var(--ink); }
  .fact { display: grid; grid-template-columns: 16px 1fr; gap: 8px; margin-top: 12px; }
  .fact > svg, .access-head > svg { color: var(--quiet); margin-top: 1px; }
  .label { font-size: 12px; font-weight: 600; color: var(--muted); }
  .text { margin-top: 2px; font-size: 12.5px; line-height: 1.45; color: var(--text); }
  .access { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--line); }
  .access-head { display: flex; align-items: center; gap: 8px; }
  .roles { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; list-style: none; }
  .role { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px 0 8px; border-radius: 999px; font-size: 12.5px; font-weight: 600; }
  .role svg { width: 13px; height: 13px; stroke-width: 2.2; }
  .role.allowed { color: var(--ok); background: var(--ok-wash); }
  .role.denied { color: var(--no); background: var(--no-wash); }
  .role.unset { color: var(--muted); background: var(--wash); border: 1px dashed #c3c9d0; }
  .rule { margin-top: 8px; font-size: 12px; line-height: 1.45; color: var(--muted); }
  .evidence { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); }
  .evidence summary { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: var(--muted); list-style: none; cursor: pointer; border-radius: 6px; }
  .evidence summary::-webkit-details-marker { display: none; }
  .evidence summary > svg:first-child { color: var(--quiet); }
  .count { padding: 0 6px; border-radius: 999px; background: var(--wash); font-size: 11px; line-height: 18px; font-variant-numeric: tabular-nums; }
  .evidence .chev { width: 14px; height: 14px; margin-inline-start: auto; color: var(--quiet); transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1); }
  .evidence[open] .chev { transform: rotate(90deg); }
  .card:not(.pinned) .evidence .chev, .ghost:not(.pinned) .evidence .chev { display: none; }
  .ev-group { margin-top: 8px; }
  .ev-title { font-size: 11px; font-weight: 600; color: var(--quiet); }
  .ev-group ul { margin-top: 2px; list-style: none; }
  .ev-group li + li { margin-top: 2px; }
  .dir { color: var(--quiet); }
  .file { color: var(--ink); font-weight: 500; }
  .lines { color: var(--accent); }
  .foot { display: flex; align-items: center; gap: 6px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); font-size: 11.5px; color: var(--muted); }
  .foot svg { width: 14px; height: 14px; color: var(--quiet); }
  .pinned-label { display: inline-flex; align-items: center; gap: 5px; color: var(--accent); font-weight: 600; }
  .pinned-label svg { color: var(--accent); }
  .esc { margin-inline-start: auto; }
  kbd { font-size: 10.5px; padding: 0 5px; border: 1px solid var(--edge); border-bottom-width: 2px; border-radius: 4px; background: var(--wash); color: var(--text); }
  [dir="rtl"] .chev { scale: -1 1; }

  /* Hover cards show the gist; a pinned card shows the full text. */
  .card:not(.pinned) .clamp3, .ghost:not(.pinned) .clamp3 { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .card:not(.pinned) .clamp2, .ghost:not(.pinned) .clamp2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

  /* The notch: a turned square on the edge that faces the element. */
  .notch {
    position: absolute; width: 12px; height: 12px; background: #fff; border: 0 solid var(--edge); transform: rotate(45deg);
  }
  [data-side="below"] .notch { top: -6px; left: calc(var(--notch) - 6px); border-top-width: 1px; border-left-width: 1px; border-top-left-radius: 3px; }
  [data-side="above"] .notch { bottom: -6px; left: calc(var(--notch) - 6px); border-bottom-width: 1px; border-right-width: 1px; border-bottom-right-radius: 3px; }
  [data-side="right"] .notch { left: -6px; top: calc(var(--notch) - 6px); border-left-width: 1px; border-bottom-width: 1px; border-bottom-left-radius: 3px; }
  [data-side="left"] .notch { right: -6px; top: calc(var(--notch) - 6px); border-top-width: 1px; border-right-width: 1px; border-top-right-radius: 3px; }
  [data-side="pointer"] .notch { display: none; }

  @media (prefers-reduced-motion: reduce) {
    .modes button:active:not([aria-disabled="true"]) { transform: none; }
  }
`;
  }
}
