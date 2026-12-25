// DemoTime States: the states of a screen (errors, empty lists, loading, notices, dialogs) shown on the real page,
// in this browser tab only. Nothing is sent. The functions before createStates have no DOM access at import time,
// so Node tests can import this file.

import { EASE_IN, EASE_OUT, GLIDE, POP, cancelAll, clamp, mover, place, reduced, viewport } from './motion.js';

// The groups in list order, with their names and icons.
export const GROUPS = {
  errors: { name: 'Errors', icon: 'alert' },
  empty: { name: 'Empty', icon: 'inbox' },
  loading: { name: 'Loading', icon: 'loader' },
  notices: { name: 'Notices', icon: 'info' },
  dialogs: { name: 'Dialogs', icon: 'window' },
};

const ID = /^[A-Za-z0-9-]+$/;
const STATUSES = ['verified', 'needs-confirmation'];
const KINDS = ['invalid', 'message', 'banner', 'show', 'hide', 'text', 'disabled', 'loading', 'empty', 'dialog'];
const TONES = ['danger', 'info'];

// Reads the `states` list of a screen spec. A broken rule does not stop the bar: it becomes a problem for the
// unresolved list, and the state shows what it can. A change without a part of this file is left out, and so is
// a state with no changes left.
export function checkStates(spec) {
  const states = [];
  const problems = [];
  const list = spec.states ?? [];
  const annotations = spec.annotations ?? {};
  if (!Array.isArray(list)) return { states, problems: [{ state: '', message: '"states" must be a list' }] };

  const seen = new Set();
  list.forEach((raw, n) => {
    const good = typeof raw?.id === 'string' && ID.test(raw.id);
    const id = good ? raw.id : `state-${n + 1}`;
    const say = (message) => problems.push({ state: id, message });
    if (!good) say('"id" must use letters, digits and "-" only');
    if (seen.has(id)) say('"id" is used twice');
    seen.add(id);

    const group = Object.hasOwn(GROUPS, raw?.group) ? raw.group : 'notices';
    if (group !== raw?.group) say('"group" must be errors, empty, loading, notices or dialogs');
    let title = clean(raw?.title);
    if (!title) {
      say('"title" is missing');
      title = sentence(id);
    } else if (title.length > 40) say('"title" is longer than 40 characters');
    const when = clean(raw?.when);
    if (!when) say('"when" is missing');
    else if (when.length > 80) say('"when" is longer than 80 characters');
    if (raw?.status !== undefined && !STATUSES.includes(raw.status)) say('"status" must be "verified" or "needs-confirmation"');

    const rawChanges = Array.isArray(raw?.changes) ? raw.changes : [];
    if (!rawChanges.length) return say('"changes" is empty');
    const changes = rawChanges.flatMap((c, i) => {
      const where = `change ${i + 1}`;
      const kinds = Object.keys(c ?? {}).filter((k) => k !== 'key');
      for (const k of kinds) if (!KINDS.includes(k)) say(`${where}: unknown change "${k}"`);
      const change = { key: typeof c?.key === 'string' && c.key ? c.key : null };
      for (const k of kinds) if (KINDS.includes(k)) change[k] = c[k];
      if (change.banner !== undefined && !(TONES.includes(change.banner?.tone) && clean(change.banner?.text))) {
        say(`${where}: "banner" needs "tone" ("danger" or "info") and "text"`);
        delete change.banner;
      }
      if (change.dialog !== undefined && !(clean(change.dialog?.title) && clean(change.dialog?.text))) {
        say(`${where}: "dialog" needs "title" and "text"`);
        delete change.dialog;
      }
      const real = Object.keys(change).filter((k) => k !== 'key');
      if (!real.length) {
        if (!kinds.length) say(`${where}: no change given`);
        return [];
      }
      if (real.some((k) => k !== 'dialog') && !change.key) {
        say(`${where}: "key" is missing`);
        return [];
      }
      if (change.key && !Object.hasOwn(annotations, change.key)) {
        say(`${where}: "${change.key}" is not an annotation in this file`);
        return [];
      }
      return [change];
    });
    if (!changes.length) return;

    const evidence = Array.isArray(raw.evidence) ? raw.evidence.filter((e) => typeof e === 'string') : [];
    states.push({ id, group, title, when, draft: raw.status !== 'verified', evidence, changes });
  });
  return { states, problems };
}

// All errors: the error states that have a part on this page, numbered from the top of the page down by their
// highest part (`tops`: a Map of part to its top). A state that shares a part with an earlier state in the list waits:
// that part shows the earlier one until the stepper reaches the later one. `partOf` gives the part of a state's key:
// two files of one page can use the same key for different parts, or two keys for one part.
export function numberErrors(states, tops, partOf = (s, key) => key) {
  const taken = new Set();
  const list = [];
  states.forEach((s, order) => {
    const top = (k) => tops.get(partOf(s, k));
    if (s.group !== 'errors') return;
    const keys = keysOf(s).filter((k) => tops.has(partOf(s, k)));
    if (!keys.length) return;
    const waits = keys.some((k) => taken.has(partOf(s, k)));
    if (!waits) for (const k of keys) taken.add(partOf(s, k));
    const anchor = keys.reduce((a, k) => (top(k) < top(a) ? k : a));
    list.push({ id: s.id, order, anchor, keys, waits, top: top(anchor) });
  });
  list.sort((a, b) => a.top - b.top || a.order - b.order);
  return list.map(({ id, anchor, keys, waits }, i) => ({ id, n: i + 1, anchor, keys, waits }));
}

// A part is on the page when the bar found it visible, or when the same state shows it (`show`): a part the page
// hides, or one that is not there, is not on the page.
export function onPage(s, key, entries) {
  const e = entries.find((x) => x.spec === s.spec && x.key === key);
  if (!e?.el) return false;
  return e.status === 'visible' || s.changes.some((c) => c.key === key && c.show);
}

const RED = '#cf222e';
const GUARD = { blockAll: () => false, allows: () => false, pressing: () => false, open: () => false };

// The States UI. Its controls live in `slot`, in the bar. The frame, the card, the list, the numbers, the loading
// covers and the dialog sit immediately before the bar, in its shadow root. The changes go into the page itself, and each
// keeps what it replaced, so Normal gives the page back exactly. The bar calls update() after each page check,
// setOn() when the mode changes, escape() on Escape and reset() when it collapses. `tag` is the Simulated tag.
export function createStates({ bar, slot, tag, setGuard, otherMode = () => false, follow = () => {}, icon, esc }) {
  const css = document.createElement('style');
  css.textContent = STYLES;
  const layer = node('div', 'slayer');
  const dim = node('div', 'sdim');
  const dialog = node('div', 'sdlg');
  const ring = node('div', 'ring sframe');
  const card = node('div', 'scard', '<div class="sbody"></div><span class="notch" aria-hidden="true"></span>');
  const list = node('div', 'slist');
  for (const el of [dim, dialog, ring, card, list]) el.hidden = true;
  card.setAttribute('role', 'status');
  dialog.setAttribute('role', 'dialog');
  // Before the bar, so the bar paints on top. The dim and the dialog come first in the shadow root, so every card,
  // frame and list of Onboarding and Inspect paints above them.
  bar.before(css, layer, ring, card, list);
  bar.parentNode.prepend(dim, dialog);
  layer.style.setProperty('--pop', POP);
  const body = card.querySelector('.sbody');
  const floorY = () => bar.getBoundingClientRect().top - 8;

  let on = false;
  let states = [];
  let entries = [];
  let applied = new Map(); // state position in the list -> { s, undo: [functions], added: [nodes that fade out on Normal] }
  let covered = []; // the parts that a state hides or shows: { el, was: Map of entry -> its status on the real page }
  let all = null; // All errors: { plan, at }
  let fading = null; // the undo of a Normal that is still fading out
  let framed = null; // the part in the frame
  let cardAt = null; // { s, el, withFrame } while the card is open
  let shims = []; // loading covers: { el, box }
  let notes = []; // messages drawn in this layer, for parts in a grid or flex row: { el, box }
  let marks = []; // the numbers of All errors: { el, box, ps }
  let boxes = []; // the dashed frames of a hovered row: { el, box }
  let onAc = null; // the listeners while States is on
  let queued = false;
  const ringMover = mover(ring, () => (framed ? frameBox(framed) : null));
  const cardMover = mover(card, () => (cardAt ? placeCard() : null));

  // The covers, the numbers and the card follow the page, also while States is off.
  window.addEventListener('scroll', queueReposition, { capture: true, passive: true });
  window.addEventListener('resize', queueReposition);
  // A message that DemoTime adds pushes the parts below it down: the frame and the card must follow.
  // shortcut: sees only a change of the body height, observe the scroll container if a page keeps the body fixed.
  new ResizeObserver(queueReposition).observe(document.body);
  // A page that Back brings out of the cache must not keep a simulated state.
  window.addEventListener('pagehide', () => reset(true));
  layer.addEventListener('pointerover', onMarkOver);
  layer.addEventListener('pointerout', onMarkOut);
  dialog.addEventListener('click', (e) => {
    if (e.target.closest('.dclose')) reset();
  });
  list.addEventListener('pointerover', (e) => {
    const row = e.target.closest('.row');
    const s = row && !row.disabled ? byId(row.dataset.at) : null;
    if (s) drawBoxes(s);
    else clearBoxes();
  });
  list.addEventListener('pointerleave', clearBoxes);
  list.addEventListener('click', (e) => {
    const row = e.target.closest('.row');
    if (!row || row.disabled) return;
    openList(false);
    pick(row.dataset.at);
  });

  // --- Called by the bar

  // After each page check. Another page (a single-page app's route) drops the changes of the page before.
  function update(nextStates, nextEntries) {
    const gone = [...applied.values()].some((rec) => !nextStates.includes(rec.s));
    states = nextStates;
    entries = nextEntries;
    if (gone) reset(true);
    checkFrame();
    queueReposition();
  }

  function setOn(next) {
    if (next === on) return;
    on = next;
    if (!on) {
      // The changes stay, with the Simulated tag. The numbers, the card and the list go.
      onAc?.abort();
      openList(false);
      closeCard();
      clearMarks();
      clearBoxes();
      settle();
      return;
    }
    onAc = new AbortController();
    const signal = onAc.signal;
    slot.innerHTML = controlsHtml();
    slot.addEventListener('click', onSlotClick, { signal });
    window.addEventListener('keydown', onKey, { signal });
    window.addEventListener('pointerdown', onOutside, { signal, capture: true });
    // As in Inspect: presses on annotated parts are stopped, so a click on the real Next does nothing.
    setGuard(GUARD);
    markControls();
    if (all) {
      drawMarks();
      goTo(all.at);
    }
  }

  // While a simulated state is on and no other mode holds the guard, the page stays guarded: the person's own
  // press on the real Next must not send a simulated value. The bar calls this when a mode ends.
  function settle() {
    if (!on && !otherMode()) setGuard(applied.size ? GUARD : null);
  }

  // Escape: the state list first, then the card. False when there was nothing to close.
  function escape() {
    if (slot.querySelector('.sbtn')?.getAttribute('aria-expanded') === 'true') {
      openList(false);
      return true;
    }
    if (cardAt) {
      closeCard();
      return true;
    }
    return false;
  }

  // --- The controls in the bar

  function controlsHtml() {
    const errors = errorPlan().length;
    return `<button class="job sbtn" aria-haspopup="true" aria-expanded="false"><span class="gi"></span><span class="sname">Normal</span>${icon('chevron', 'up')}</button>
      <button class="tog" aria-pressed="false"${errors ? '' : ' disabled'}>${icon('alert')}All errors <span class="cnt">${errors}</span></button>
      <span class="stp" hidden><button class="sb back" aria-label="Previous error">${icon('chevl')}</button><span class="spos"></span><button class="sb fwd" aria-label="Next error">${icon('chevron')}</button></span>
      <button class="end sreset" hidden>${icon('reset')}Normal</button>`;
  }

  // The state button, All errors, the stepper and Normal follow what is on.
  function markControls() {
    if (!on) return;
    const one = all ? null : states.find((s) => applied.has(at(s)));
    const group = all ? 'errors' : one?.group;
    setName(all ? `All errors · ${all.plan.length}` : one ? one.title : 'Normal');
    const gi = slot.querySelector('.gi');
    gi.className = `gi${group ? ` g-${group}` : ''}`;
    gi.innerHTML = icon(group ? GROUPS[group].icon : 'layers');
    const tog = slot.querySelector('.tog');
    const errors = errorPlan().length;
    tog.setAttribute('aria-pressed', String(Boolean(all)));
    tog.querySelector('.cnt').textContent = String(errors);
    tog.disabled = !errors && !all;
    const stp = slot.querySelector('.stp');
    stp.hidden = !all;
    if (all) {
      stp.querySelector('.spos').innerHTML = `<b>${all.at + 1}</b> of ${all.plan.length}`;
      stp.querySelector('.back').disabled = all.at <= 0;
      stp.querySelector('.fwd').disabled = all.at >= all.plan.length - 1;
    }
    slot.querySelector('.sreset').hidden = !applied.size;
  }

  // The state button's name changes with a short fade, as the tour name does in Onboarding.
  function setName(text) {
    const el = slot.querySelector('.sname');
    // The name it is going to have: a fade that is still running must not put an old name back.
    if (el.dataset.to === text) return;
    el.dataset.to = text;
    cancelAll(el);
    if (el.textContent === text) return;
    if (reduced()) {
      el.textContent = text;
      return;
    }
    el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(3px)' }], { duration: 90, easing: EASE_IN, fill: 'forwards' }).onfinish = () => {
      el.textContent = el.dataset.to;
      cancelAll(el);
      el.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT });
    };
  }

  // The amber tag in the bar: while any state is on, in every mode.
  function markTag() {
    const was = !tag.hidden;
    tag.hidden = !applied.size || !bar.classList.contains('open');
    if (!tag.hidden && !was && !reduced()) tag.animate([{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: POP });
  }

  function onSlotClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.classList.contains('sbtn')) openList(b.getAttribute('aria-expanded') !== 'true');
    else if (b.classList.contains('tog')) {
      if (all) reset();
      else showAll();
    } else if (b.classList.contains('back')) goTo(all.at - 1);
    else if (b.classList.contains('fwd')) goTo(all.at + 1);
    else if (b.classList.contains('sreset')) reset();
  }

  // While All errors is on: the arrow keys step. Not while the focus is in a field, not on a switch, not with a
  // modifier key.
  function onKey(e) {
    if (!all || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const target = e.composedPath()[0];
    if (isField(target) || target?.getAttribute?.('role') === 'radio') return;
    e.preventDefault();
    goTo(all.at + (e.key === 'ArrowRight' ? 1 : -1));
  }

  // --- The state list

  function openList(yes) {
    const button = slot.querySelector('.sbtn');
    if (!button || yes === (button.getAttribute('aria-expanded') === 'true')) return;
    button.setAttribute('aria-expanded', String(yes));
    cancelAll(list);
    if (!yes) {
      clearBoxes();
      const out = reduced() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 0, transform: 'translateY(4px) scale(0.97)' }];
      const done = () => {
        if (button.getAttribute('aria-expanded') === 'false') list.hidden = true;
      };
      list.animate(out, { duration: reduced() ? 120 : 140, easing: EASE_IN, fill: 'forwards' }).onfinish = done;
      // A timer too: a pane that holds back animation frames must not leave the list open.
      setTimeout(done, 160);
      return;
    }
    list.innerHTML = listHtml();
    list.hidden = false;
    const b = button.getBoundingClientRect();
    list.style.left = `${clamp(b.left - 6, 8, viewport().w - list.offsetWidth - 8)}px`;
    list.style.top = `${Math.max(8, b.top - 8 - list.offsetHeight)}px`;
    if (reduced()) {
      list.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
      return;
    }
    list.animate([{ opacity: 0, transform: 'translateY(8px) scale(0.92)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: POP });
    [...list.querySelectorAll('.row')].forEach((el, i) =>
      el.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 280, delay: 50 + i * 35, easing: EASE_OUT, fill: 'backwards' }),
    );
  }

  function listHtml() {
    const groups = Object.entries(GROUPS).map(([g, { name, icon: ic }]) => {
      const rows = states.filter((s) => s.group === g);
      if (!rows.length) return '';
      return `<div class="grp">${esc(name)} <span class="count">${rows.length}</span></div><ul class="rows">${rows.map((s) => rowHtml(s, ic)).join('')}</ul>`;
    });
    return `<div class="sh-head">States of this screen <span class="count">${states.length}</span></div><div class="list">${groups.join('')}</div>`;
  }

  function rowHtml(s, ic) {
    const ok = pickable(s);
    const shown = !all && applied.has(at(s));
    const badge = !ok
      ? '<span class="badge miss">Not on this page</span>'
      : shown
        ? `<span class="badge son">${icon('check')}</span>`
        : s.draft
          ? '<span class="badge draft">Draft</span>'
          : '<span></span>';
    return `<li><button class="row${shown ? ' on' : ''}" data-id="${esc(s.id)}" data-at="${at(s)}"${ok ? '' : ' disabled'}><span class="gico g-${s.group}">${icon(ic)}</span> <span class="rn">${esc(s.title)} <small>When: ${esc(s.when)}</small></span> ${badge}</button></li>`;
  }

  // The list closes on a press outside it and outside the state button.
  function onOutside(e) {
    const button = slot.querySelector('.sbtn');
    if (button?.getAttribute('aria-expanded') !== 'true') return;
    const path = e.composedPath();
    if (!path.includes(list) && !path.includes(button)) openList(false);
  }

  // Hover a row: a dashed frame on each part the state changes.
  function drawBoxes(s) {
    clearBoxes();
    const entries = realEntries();
    for (const k of keysOf(s)) {
      const el = onPage(s, k, entries) ? partEl(s, k) : null;
      if (!el || !isShown(el)) continue;
      const box = node('div', 'sbox');
      layer.append(box);
      const b = { el, box };
      boxes.push(b);
      paintBox(b, 4);
      fadeIn(box, 160);
    }
  }

  function clearBoxes() {
    for (const b of boxes) b.box.remove();
    boxes = [];
  }

  // --- Showing states

  // One state, alone: its changes, the frame on its first part and its card. All errors goes off.
  function pick(id) {
    const s = byId(id);
    if (!s || !pickable(s)) return;
    clearAll();
    apply(s);
    markControls();
    markTag();
    showCard(s, firstPart(s), s.group !== 'dialogs');
  }

  // Every error state at once, numbered from the top of the page. The stepper starts on number 1.
  function showAll() {
    clearAll();
    // Duplicate ids are both kept, so the plan is keyed on the position in the list.
    const plan = errorPlan();
    if (!plan.length) {
      closeCard();
      markControls();
      markTag();
      return;
    }
    for (const p of plan) if (!p.waits) apply(byId(p.id));
    all = { plan, at: 0 };
    markTag();
    drawMarks();
    goTo(0);
  }

  // The stepper: the frame glides to the part and the card follows. A state that waited for its part takes it over.
  // The error states with a part on this page, numbered: the badge, the name and the stepper all count these.
  function errorPlan() {
    return numberErrors(states.map((s, i) => ({ ...s, id: String(i) })), topsOfParts(), partEl);
  }

  function goTo(at) {
    if (!all || at < 0 || at >= all.plan.length) return;
    all.at = at;
    const p = all.plan[at];
    if (!applied.has(p.id)) {
      for (const q of all.plan) if (q.id !== p.id && applied.has(q.id) && sharesPart(p, q)) undo(q.id);
      apply(byId(p.id));
    }
    markControls();
    paintMarks();
    showCard(byId(p.id), errorPart(p), true);
  }

  // Back to the real page. Everything DemoTime added fades out, then every change is undone, newest first.
  // `quiet`: at once, without the fade.
  function reset(quiet = false) {
    const recs = [...applied.values()].reverse();
    applied = new Map();
    all = null;
    // First of all: nothing that goes wrong below can leave the simulation on.
    takeOff(recs, quiet);
    clearMarks();
    closeCard();
    markControls();
    markTag();
    settle();
  }

  function takeOff(recs, quiet) {
    if (!recs.length) return;
    const added = recs.flatMap((r) => r.added);
    const fades = quiet ? [] : added.map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced() ? 120 : 160, easing: EASE_IN, fill: 'forwards' }));
    let ran = false;
    const undoAll = () => {
      if (ran) return;
      ran = true;
      if (fading === undoAll) fading = null;
      for (const a of fades) a.cancel();
      for (const r of recs) for (const fn of [...r.undo].reverse()) fn();
    };
    if (!fades.length) return undoAll();
    fading = undoAll;
    Promise.all(fades.map((a) => a.finished.catch(() => {}))).then(undoAll);
    // A timer too: a pane that holds back animation frames must not hold the real page back.
    setTimeout(undoAll, 260);
  }

  // Undo everything at once, without a fade: before another state goes on.
  function clearAll() {
    fading?.();
    for (const id of [...applied.keys()].reverse()) undo(id);
    all = null;
    clearMarks();
  }

  function apply(s) {
    const entries = realEntries();
    const rec = { s, undo: [], added: [] };
    for (const c of s.changes) {
      if (c.dialog) openDialog(c.dialog, rec);
      const el = c.key && onPage(s, c.key, entries) ? partEl(s, c.key) : null;
      if (el) change(el, c, rec);
    }
    applied.set(at(s), rec);
  }

  function undo(id) {
    const rec = applied.get(id);
    if (!rec) return;
    applied.delete(id);
    for (const fn of [...rec.undo].reverse()) fn();
  }

  // The changes of one part. Each pushes its undo, which puts back exactly what was there.
  function change(el, c, rec) {
    if (c.hide || c.show) rec.undo.push(cover(el));
    if (c.invalid || c.show || c.hide || c.disabled) {
      const old = ['style', 'aria-invalid', 'aria-disabled', 'hidden', 'disabled'].map((n) => [n, el.getAttribute(n)]);
      rec.undo.push(() => {
        for (const [n, v] of old) {
          if (v === null) {
            // The browser writes an inline style down only when it is read. Read it first, or the removed
            // attribute comes back as an empty style="".
            if (n === 'style') el.getAttribute(n);
            el.removeAttribute(n);
          } else el.setAttribute(n, v);
        }
      });
    }
    if (c.invalid) {
      el.setAttribute('aria-invalid', 'true');
      el.style.outline = `2px solid ${RED}`;
      el.style.outlineOffset = '1px';
      if (!reduced()) el.animate([{ outlineColor: 'rgba(207, 34, 46, 0)' }, { outlineColor: RED }], { duration: 200, easing: EASE_OUT });
    }
    if (c.disabled) {
      if ('disabled' in el) el.disabled = true;
      else {
        el.setAttribute('aria-disabled', 'true');
        el.style.opacity = '0.55';
      }
    }
    if (c.hide) el.style.setProperty('display', 'none', 'important');
    if (c.show) {
      el.hidden = false;
      if (getComputedStyle(el).display === 'none') el.style.setProperty('display', 'revert', 'important');
      fadeIn(el, 260);
      rec.added.push(el);
    }
    if (typeof c.text === 'string') {
      if (/^(input|textarea)$/.test(el.localName)) {
        const old = el.value;
        el.value = c.text;
        rec.undo.push(() => {
          el.value = old;
        });
      } else {
        const old = [...el.childNodes];
        el.textContent = c.text;
        rec.undo.push(() => el.replaceChildren(...old));
      }
    }
    if (typeof c.empty === 'string') {
      const box = el.localName === 'table' ? (el.tBodies[0] ?? el) : el;
      const old = [...box.childNodes];
      const index = el.localName === 'select' ? el.selectedIndex : -1;
      box.replaceChildren(emptyNode(box, c.empty));
      rec.undo.push(() => {
        box.replaceChildren(...old);
        if (index >= 0) el.selectedIndex = index;
      });
    }
    if (c.banner) {
      const banner = pageNode('div', c.banner.text, bannerStyle(c.banner.tone));
      el.before(banner);
      grow(banner);
      rec.added.push(banner);
      rec.undo.push(() => banner.remove());
    }
    if (typeof c.message === 'string') {
      // In a grid or flex row an extra child becomes a cell of its own and moves the fields after it. Thus the
      // message is drawn in this layer, under the part. Elsewhere it is a node in the page.
      if (/grid|flex/.test(getComputedStyle(el.parentElement ?? el).display)) {
        const box = node('div', 'smsg');
        box.textContent = c.message;
        layer.append(box);
        const note = { el, box };
        notes.push(note);
        paintNote(note);
        slideIn(box);
        rec.added.push(box);
        rec.undo.push(() => {
          box.remove();
          notes = notes.filter((x) => x !== note);
        });
      } else {
        const msg = pageNode('div', c.message, { color: RED, fontSize: '0.875em', lineHeight: '1.35', marginTop: '4px' });
        el.after(msg);
        slideIn(msg);
        rec.added.push(msg);
        rec.undo.push(() => msg.remove());
      }
    }
    if (c.loading) {
      const box = node('div', 'shim');
      if (reduced()) box.style.animation = 'none';
      layer.append(box);
      const sh = { el, box };
      shims.push(sh);
      paintBox(sh, 0);
      fadeIn(box, 200);
      rec.added.push(box);
      rec.undo.push(() => {
        box.remove();
        shims = shims.filter((x) => x !== sh);
      });
    }
  }

  // A dialog over the page; the page behind dims.
  function openDialog(d, rec) {
    cancelAll(dim);
    cancelAll(dialog);
    dialog.innerHTML = `<div class="dbox"><h2>${esc(d.title)}</h2><p>${esc(d.text)}</p><div class="dfoot"><button class="dclose">Close</button></div></div>`;
    dialog.setAttribute('aria-label', d.title);
    dim.hidden = false;
    dialog.hidden = false;
    fadeIn(dim, 200);
    const box = dialog.firstElementChild;
    if (reduced()) fadeIn(box, 120);
    else box.animate([{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: POP });
    rec.added.push(dim, dialog);
    rec.undo.push(() => {
      dim.hidden = true;
      dialog.hidden = true;
      dialog.replaceChildren();
      cancelAll(dim);
      cancelAll(dialog);
    });
  }

  // --- Motion of the changes

  // A message slides down 4 px and fades in.
  function slideIn(el) {
    if (reduced()) return fadeIn(el, 120);
    el.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT });
  }

  // A banner grows from no height.
  function grow(el) {
    if (reduced()) return fadeIn(el, 120);
    const h = el.offsetHeight;
    el.animate(
      [
        { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px', marginBottom: '0px' },
        { height: `${h}px`, opacity: 1, paddingTop: '10px', paddingBottom: '10px', marginBottom: '12px' },
      ],
      { duration: 320, easing: GLIDE },
    );
  }

  function fadeIn(el, ms) {
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced() ? 120 : ms, easing: EASE_OUT });
  }

  // --- The frame, the card and the numbers

  function frame(el) {
    const from = framed && !ring.hidden ? boxOf(ring) : null;
    framed = el;
    cancelAll(ring);
    ring.hidden = false;
    follow();
    if (from) return ringMover.go({ from, duration: 420 });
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
      if (!framed) ring.hidden = true;
    };
  }

  // The card beside the part (or beside the dialog), with the same skin as the Inspect card.
  function showCard(s, el, withFrame) {
    if (el && withFrame) {
      bringIntoView(el);
      frame(el);
    } else unframe();
    const was = cardAt && !card.hidden ? boxOf(card) : null;
    cardAt = { s, el, withFrame };
    card.dataset.side = '';
    cancelAll(card);
    body.innerHTML = cardHtml(s);
    card.hidden = false;
    if (was) return cardMover.go({ from: { left: was.left, top: was.top }, duration: 440 });
    cardMover.go();
    if (reduced()) card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    else card.animate([{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: POP });
  }

  // The page removed or hid the part in the frame, or a part shows again: the frame and the card go to the highest part
  // of the state that shows. With no such part, the frame goes and the card stays above the bar. The page does not
  // scroll: the person did not ask for this move.
  // shortcut: with no frame, a part that comes back by a style rule alone shows its frame only at the next page check.
  function checkFrame() {
    if (!cardAt?.withFrame || (cardAt.el && isShown(cardAt.el))) return;
    const el = firstPart(cardAt.s);
    if (el === cardAt.el) return;
    cardAt.el = el;
    card.dataset.side = '';
    if (el) frame(el);
    else unframe();
  }

  function closeCard() {
    if (!cardAt) return;
    cardAt = null;
    cardMover.stop();
    unframe();
    cancelAll(card);
    const out = reduced() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 0, transform: 'scale(0.97)' }];
    const done = () => {
      if (!cardAt) card.hidden = true;
    };
    card.animate(out, { duration: reduced() ? 120 : 140, easing: EASE_IN, fill: 'forwards' }).onfinish = done;
    setTimeout(done, 160);
  }

  function placeCard() {
    const rect = (cardAt.el ?? bar).getBoundingClientRect();
    const p = place({ rect, w: card.offsetWidth, h: card.offsetHeight, view: viewport(), floor: floorY(), order: ['right', 'below', 'above'], side: card.dataset.side || null });
    card.dataset.side = p.side;
    card.style.setProperty('--notch', `${p.notch}px`);
    return { left: p.left, top: p.top };
  }

  function cardHtml(s) {
    const quote = s.changes.map((c) => c.message ?? c.banner?.text ?? c.dialog?.text ?? c.empty ?? c.text).find((t) => typeof t === 'string' && t);
    const chip = s.draft ? `<span class="chip warn sm">${icon('question')}Draft</span>` : `<span class="chip ok sm">${icon('check')}Verified</span>`;
    return `<div class="sh"><span class="gi g-${s.group}">${icon(GROUPS[s.group].icon)}</span> <b>${esc(s.title)}</b> ${chip}</div>
      <p class="swhen"><span>When it shows:</span> ${esc(s.when)}</p>
      ${quote ? `<p class="squote q-${s.group}">&ldquo;${esc(quote)}&rdquo;</p>` : ''}
      ${s.evidence.length ? `<p class="sev">${s.evidence.map((e) => `<code>${esc(e)}</code>`).join(' ')}</p>` : ''}
      <p class="ssafe">${icon('safe')}Simulated in your browser. Nothing is sent.</p>`;
  }

  // A part outside the window, or under the bar, scrolls to the middle.
  function bringIntoView(el) {
    const r = el.getBoundingClientRect();
    if (r.top >= 8 && r.bottom <= floorY()) return;
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  }

  // All errors: a small red number on the top left corner of each changed part, popping in one after another.
  // Two errors on one part share a number: "3, 4".
  function drawMarks() {
    clearMarks();
    const byAnchor = new Map();
    for (const p of all.plan) {
      const part = partEl(byId(p.id), p.anchor) ?? p;
      byAnchor.set(part, [...(byAnchor.get(part) ?? []), p]);
    }
    let i = 0;
    for (const ps of byAnchor.values()) {
      const el = errorPart(ps[0]) ?? partEl(byId(ps[0].id), ps[0].anchor);
      if (!el) continue;
      const label = ps.map((p) => p.n).join(', ');
      const box = node('button', 'mk', label);
      box.setAttribute('aria-label', `Error ${label}`);
      layer.append(box);
      marks.push({ el, box, ps });
      if (reduced()) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
      else box.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 40, easing: POP, fill: 'backwards' });
      i += 1;
    }
    paintMarks();
  }

  function paintNote({ el, box }) {
    const r = el.getBoundingClientRect();
    box.hidden = !r.width && !r.height;
    box.style.left = `${r.left}px`;
    box.style.top = `${r.bottom + 4}px`;
    box.style.width = `${r.width}px`;
  }

  function paintMarks() {
    for (const m of marks) {
      m.el = errorPart(shownError(m)) ?? m.el;
      const r = m.el.getBoundingClientRect();
      m.box.style.left = `${r.left - 10}px`;
      m.box.style.top = `${r.top - 10}px`;
      m.box.hidden = !r.width && !r.height;
      m.box.classList.toggle('cur', Boolean(all) && m.ps.includes(all.plan[all.at]));
    }
  }

  function clearMarks() {
    for (const m of marks) m.box.remove();
    marks = [];
  }

  // Hover a number: the card of the state its part shows. Leaving it, the card goes back to the stepper's state.
  function onMarkOver(e) {
    const box = e.target.closest?.('.mk');
    const m = box && marks.find((x) => x.box === box);
    if (!m) return;
    showCard(byId(shownError(m).id), m.el, true);
  }

  function onMarkOut(e) {
    if (!all || !e.target.closest?.('.mk') || e.relatedTarget?.closest?.('.mk')) return;
    const p = all.plan[all.at];
    showCard(byId(p.id), errorPart(p), true);
  }

  function queueReposition() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      reposition();
    });
  }

  function reposition() {
    ringMover.snap();
    cardMover.snap();
    paintMarks();
    for (const sh of shims) paintBox(sh, 0);
    for (const n of notes) paintNote(n);
    for (const b of boxes) paintBox(b, 4);
  }

  // --- Parts

  // States are told apart by their position in the list: two states may share an id.
  function at(s) {
    return String(states.indexOf(s));
  }

  function byId(position) {
    return states[Number(position)] ?? null;
  }

  function partEl(s, key) {
    return entries.find((e) => e.spec === s.spec && e.key === key)?.el ?? null;
  }

  // Two errors of All errors share a part: the same key of the same file, or keys of two files for one element.
  function sharesPart(p, q) {
    const [a, b] = [byId(p.id), byId(q.id)];
    return p.keys.some((k) => q.keys.some((j) => (a.spec === b.spec && k === j) || (partEl(a, k) !== null && partEl(a, k) === partEl(b, j))));
  }

  // The part that an error of All errors marks: its highest part, or, when the state hides that one, the highest
  // part that shows.
  function errorPart(p) {
    const el = partEl(byId(p.id), p.anchor);
    return el && isShown(el) ? el : firstPart(byId(p.id));
  }

  // The error that a number stands for now: errors on one part share the number, and one of them is on.
  function shownError(m) {
    return m.ps.find((p) => applied.has(p.id)) ?? m.ps[0];
  }

  // The bar reads the page with the simulated state on it. These are the entries as the real page has them: a part
  // that only the state hides is on the page, and a part that only the state shows is not. The page can remove or
  // replace a part while the state is on. The state does not touch the new one: its own status is the real one.
  function realEntries() {
    return entries.map((e) => ({ ...e, status: covered.find(({ el, was }) => was.has(e) && el.contains(e.el))?.was.get(e) ?? e.status }));
  }

  // Before a state hides or shows `el`: keeps the real status of the parts in it. Gives the undo.
  function cover(el) {
    const real = realEntries();
    const was = new Map(entries.flatMap((e, i) => (e.el && el.contains(e.el) ? [[e, real[i].status]] : [])));
    const cov = { el, was };
    covered.push(cov);
    return () => {
      covered = covered.filter((x) => x !== cov);
      // The next state can go on before the bar reads the page again.
      for (const [e, status] of was) if (el.contains(e.el)) e.status = status;
    };
  }

  // A state can be picked when every part it changes is on the page (a dialog needs none).
  function pickable(s) {
    const entries = realEntries();
    return s.changes.every((c) => !c.key || onPage(s, c.key, entries));
  }

  // The top-most part the state changes, or the dialog's box.
  function firstPart(s) {
    if (s.changes.some((c) => c.dialog)) return dialog.querySelector('.dbox');
    const entries = realEntries();
    const els = keysOf(s)
      .map((k) => (onPage(s, k, entries) ? partEl(s, k) : null))
      .filter((el) => el && isShown(el));
    return els.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0] ?? null;
  }

  // The top of each part on screen, from the top of the page, for numberErrors.
  function topsOfParts() {
    const tops = new Map();
    for (const e of realEntries()) if (e.status === 'visible') tops.set(e.el, e.el.getBoundingClientRect().top + window.scrollY);
    return tops;
  }

  return { update, setOn, escape, reset, settle, reposition, framed: () => framed, active: () => applied.size > 0 };
}

// A node DemoTime adds to the page. It carries data-demotime, so the page's own nodes are easy to tell apart.
function pageNode(tag, text, style) {
  const el = document.createElement(tag);
  el.dataset.demotime = 'state';
  el.textContent = text;
  Object.assign(el.style, style);
  return el;
}

// The only content of an empty list or dropdown.
function emptyNode(box, text) {
  const quiet = { color: '#6e7781', fontStyle: 'italic', padding: '8px 0' };
  if (box.localName === 'select') {
    const option = document.createElement('option');
    option.dataset.demotime = 'state';
    option.textContent = text;
    option.disabled = true;
    option.selected = true;
    return option;
  }
  if (box.localName === 'ul' || box.localName === 'ol') return pageNode('li', text, { ...quiet, listStyle: 'none' });
  if (box.localName === 'tbody' || box.localName === 'table') {
    const row = document.createElement('tr');
    row.dataset.demotime = 'state';
    const cell = pageNode('td', text, quiet);
    cell.colSpan = 99;
    row.append(cell);
    return row;
  }
  return pageNode('div', text, quiet);
}

function bannerStyle(tone) {
  const [color, background, edge] = tone === 'danger' ? [RED, '#fff5f4', '#ffcecb'] : ['#0b4fa8', '#eef5ff', '#c4dcff'];
  return { color, background, border: `1px solid ${edge}`, borderRadius: '8px', padding: '10px 12px', margin: '0 0 12px', fontSize: '0.9375em', boxSizing: 'border-box', overflow: 'hidden' };
}

function paintBox({ el, box }, pad) {
  const r = el.getBoundingClientRect();
  Object.assign(box.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + 2 * pad}px`, height: `${r.height + 2 * pad}px` });
}

function frameBox(el) {
  const r = el.getBoundingClientRect();
  return { left: r.left - 4, top: r.top - 4, width: r.width + 8, height: r.height + 8 };
}

function boxOf(el) {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

function isShown(el) {
  return el.getClientRects().length > 0;
}

function isField(el) {
  return Boolean(el) && (/^(input|select|textarea)$/.test(el.localName) || el.isContentEditable);
}

function node(tag, className, html = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.innerHTML = html;
  return el;
}

// The parts a state changes, each once.
function keysOf(s) {
  return [...new Set(s.changes.map((c) => c.key).filter(Boolean))];
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function sentence(text) {
  const words = String(text).replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// States' own CSS. The bar's CSS (variables, buttons, .ring, .notch, .chip) and Onboarding's (.job, .end, .sh-head,
// .count, .badge) apply too: they share the shadow root.
const STYLES = `
  :host { --err: #cf222e !important; --err-wash: #ffebe9 !important; --err-edge: #ffcecb !important; }
  .st { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; color: var(--muted); white-space: nowrap; }
  .gi, .gico { display: grid; place-items: center; flex: none; border-radius: 6px; background: var(--wash); color: var(--muted); }
  .gi { width: 20px; height: 20px; }
  .gico { width: 24px; height: 24px; border-radius: 7px; }
  .gi svg, .gico svg { width: 13px; height: 13px; }
  .g-errors { background: var(--err-wash); color: var(--err); }
  .g-loading, .g-notices { background: var(--accent-wash); color: var(--accent); }
  .g-dialogs { background: #eceef2; color: var(--text); }
  .tog { display: inline-flex; align-items: center; gap: 6px; padding: 3px 6px 3px 9px; font-weight: 500; color: var(--text); background: #fff; border: 1px solid var(--edge); border-radius: 999px; transition: background-color 0.2s, color 0.2s, border-color 0.2s; }
  .tog svg { width: 14px; height: 14px; }
  .tog .cnt { min-width: 18px; padding: 0 5px; border-radius: 999px; background: var(--wash); border: 1px solid var(--edge); font-size: 11px; line-height: 16px; text-align: center; }
  .tog[aria-pressed="true"] { color: var(--err); background: var(--err-wash); border-color: var(--err-edge); }
  .tog[aria-pressed="true"] .cnt { background: var(--err); border-color: var(--err); color: #fff; }
  .tog:disabled { opacity: 0.45; cursor: default; }
  .stp { display: inline-flex; align-items: center; gap: 2px; }
  .sb { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border-radius: 999px; color: var(--text); }
  .sb:hover:not(:disabled) { background: var(--wash); }
  .sb:disabled { opacity: 0.35; cursor: default; }
  .sb svg { width: 14px; height: 14px; }
  .spos { min-width: 50px; text-align: center; font-size: 12.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .spos b { color: var(--ink); }

  /* The Simulated tag, in every mode while a state is on */
  .simtag { position: relative; display: inline-flex; align-items: center; gap: 6px; flex: none; height: 22px; padding: 0 9px 0 8px; border-radius: 999px; background: var(--warn-wash); border: 1px solid var(--warn-edge); color: var(--warn); font-size: 11.5px; font-weight: 600; cursor: default; }
  .simtag .sd { width: 6px; height: 6px; border-radius: 50%; background: #bf8700; }
  .simtag .tt { position: absolute; right: -4px; bottom: calc(100% + 10px); width: 220px; padding: 7px 10px; border-radius: 8px; background: rgba(27, 31, 36, 0.92); color: #fff; font-size: 12px; font-weight: 400; line-height: 1.4; white-space: normal; opacity: 0; transform: translateY(4px); transition: opacity 0.15s, transform 0.15s; pointer-events: none; }
  .simtag .tt::after { content: ""; position: absolute; top: 100%; right: 18px; border: 5px solid transparent; border-top-color: rgba(27, 31, 36, 0.92); }
  .simtag:hover .tt, .simtag:focus-visible .tt { opacity: 1; transform: none; }

  /* The state list */
  .slist { position: fixed; width: 340px; max-height: min(460px, calc(100vh - 120px)); display: grid; grid-template-rows: auto 1fr; padding: 6px; background: #fff; border: 1px solid var(--edge); border-radius: 14px; box-shadow: var(--sheet-shadow); font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); transform-origin: 20% 100%; }
  .slist .list { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
  .grp { display: flex; align-items: center; gap: 6px; padding: 9px 8px 3px; font-size: 11.5px; font-weight: 600; color: var(--muted); }
  .rows { list-style: none; margin: 0; padding: 0; }
  .row { display: grid; grid-template-columns: 26px 1fr auto; align-items: center; column-gap: 10px; width: 100%; padding: 5px 8px; border-radius: 9px; text-align: start; white-space: normal; }
  .row:hover:not(:disabled) { background: var(--wash); }
  .row.on { background: var(--accent-wash); }
  .row:disabled { opacity: 0.55; cursor: default; }
  .row .rn { display: grid; font-weight: 600; line-height: 1.3; }
  .row small { font-weight: 400; font-size: 12px; color: var(--muted); }
  .badge.son { color: var(--accent); }

  /* The card */
  .scard { position: fixed; width: 300px; font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); }
  .sbody { padding: 12px 14px; background: #fff; border: 1px solid var(--edge); border-radius: 12px; box-shadow: var(--sheet-shadow); }
  .scard .sh { display: flex; align-items: center; gap: 8px; }
  .scard .sh b { flex: 1; min-width: 0; font-size: 13.5px; font-weight: 650; line-height: 1.25; }
  .swhen { margin: 8px 0 0; color: var(--text); }
  .swhen span { font-weight: 600; color: var(--muted); }
  .squote { margin: 8px 0 0; padding: 6px 10px; border-left: 3px solid var(--edge); border-radius: 4px; background: var(--wash); color: var(--ink); }
  .squote.q-errors { border-left-color: var(--err); background: #fff5f4; }
  .sev { display: flex; flex-wrap: wrap; gap: 4px; margin: 8px 0 0; }
  .sev code { font: 11px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--muted); background: var(--wash); padding: 0 5px; border-radius: 4px; }
  .ssafe { display: flex; align-items: center; gap: 6px; margin: 10px 0 0; font-size: 12px; color: var(--ok); }
  .ssafe svg { width: 14px; height: 14px; }

  /* On the page: numbers, dashed frames, loading covers, the dialog */
  .slayer { position: fixed; inset: 0; pointer-events: none; }
  .mk { position: fixed; display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 999px; background: var(--err); color: #fff; font: 700 11px/1 system-ui, -apple-system, "Segoe UI", sans-serif; box-shadow: 0 0 0 2px #fff, 0 2px 6px rgba(16, 24, 40, 0.3); pointer-events: auto; cursor: pointer; transition: transform 0.3s var(--pop, ease), background-color 0.2s; }
  .mk:hover, .mk.cur { background: #a40e26; transform: scale(1.18); }
  .sbox { position: fixed; border: 2px dashed var(--accent); border-radius: 8px; background: rgba(31, 111, 235, 0.04); }
  .shim { position: fixed; border-radius: 6px; background: linear-gradient(90deg, #eef1f4 25%, #f8fafc 50%, #eef1f4 75%); background-size: 200% 100%; animation: dt-shimmer 1.2s linear infinite; }
  @keyframes dt-shimmer { from { background-position: 100% 0; } to { background-position: -100% 0; } }
  .sdim { position: fixed; inset: 0; background: rgba(16, 24, 40, 0.32); }
  .sdlg { position: fixed; inset: 0; display: grid; place-items: center; pointer-events: none; font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); }
  .dbox { width: min(420px, calc(100vw - 32px)); padding: 20px 22px 16px; background: #fff; border-radius: 14px; box-shadow: 0 24px 48px -12px rgba(16, 24, 40, 0.35); pointer-events: auto; }
  .dbox h2 { margin: 0 0 6px; font-size: 16px; }
  .dbox p { margin: 0; color: var(--text); }
  .dfoot { display: flex; justify-content: flex-end; margin-top: 16px; }
  .dclose { padding: 6px 14px; border-radius: 8px; background: var(--accent); color: #fff; font-weight: 600; }

  .smsg { position: fixed; color: var(--err); font: 14px/1.35 system-ui, -apple-system, "Segoe UI", sans-serif; pointer-events: none; }

  @media (prefers-reduced-motion: reduce) {
    .shim { animation: none; }
    .mk:hover, .mk.cur { transform: none; }
    .simtag .tt { transform: none; }
  }
`;
