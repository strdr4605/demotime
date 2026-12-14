// DemoTime motion: spring easings, card placement and a glide that keeps up with scrolling.
// Shared by Inspect (bar.js) and Onboarding (onboarding.js). No DOM access at import time,
// so Node tests can import this file.

export const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const EASE_IN = 'cubic-bezier(0.5, 0, 0.75, 0)';
// A card that flies away: slow start, quick middle, soft end.
export const FLY = 'cubic-bezier(0.55, 0, 0.25, 1)';

// Spring curves through linear() easing; without linear(), a plain ease-out.
const HAS_LINEAR = globalThis.CSS?.supports?.('transition-timing-function', 'linear(0, 1)') ?? false;
export const POP = HAS_LINEAR ? spring(0.72) : EASE_OUT; // about 4% overshoot, for things that appear
export const GLIDE = HAS_LINEAR ? spring(0.9) : EASE_OUT; // almost none, for things that move

// Unit step response of a damped spring at t (0 to 1 of the animation). It has settled at t = 1.
export function springAt(damping, t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const w = 5.8 / damping;
  const wd = w * Math.sqrt(1 - damping ** 2);
  return 1 - Math.exp(-damping * w * t) * (Math.cos(wd * t) + ((damping * w) / wd) * Math.sin(wd * t));
}

// The same spring as a CSS easing, sampled at 41 points.
export function spring(damping) {
  const points = [];
  for (let i = 0; i <= 40; i++) points.push(i === 40 ? '1' : springAt(damping, i / 40).toFixed(4));
  return `linear(${points.join(', ')})`;
}

// The system setting "Reduce motion". Read on each use, so a change applies at once.
export function reduced() {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(n, max));
}

// The visual viewport leaves out the scrollbars, which innerWidth and innerHeight include.
export function viewport() {
  const v = window.visualViewport;
  return v && v.scale === 1 ? { w: v.width, h: v.height } : { w: innerWidth, h: innerHeight };
}

// Where a card goes beside a part, never over it. It tries the sides in `order`, keeps the side it had (`side`)
// while that side still has room, or always with `keep`. With no room on any side it takes the roomier side
// with a shorter card (`height`), or sits beside `anchor` (the pointer). `floor` is the lowest y it may reach.
// `notch` is where the notch sits on the card's edge that faces the part.
export function place({ rect: r, w, h, view, floor, order, side = null, keep = false, rtl = false, anchor = null, margin = 8, gap = 12 }) {
  const room = {
    below: floor - (r.bottom + gap),
    above: r.top - gap - margin,
    right: view.w - margin - (r.right + gap),
    left: r.left - gap - margin,
  };
  const vertical = (s) => s === 'below' || s === 'above';
  const fits = (s) => (vertical(s) ? room[s] >= h : room[s] >= w && floor - margin >= h);

  let next = keep && side ? side : [side, ...order].find((s) => s && order.includes(s) && fits(s));

  if (!next) {
    const v = room.below >= room.above ? 'below' : 'above';
    const hz = (rtl ? room.left >= room.right : room.left > room.right) ? 'left' : 'right';
    next = room[v] >= 160 ? v : room[hz] >= w ? hz : 'pointer';
  }

  const limit = vertical(next) ? room[next] : floor - margin;
  const height = Math.min(h, Math.max(limit, 120));

  let left;
  let top;

  if (vertical(next)) {
    left = rtl ? r.right - w : r.left;
    top = next === 'below' ? r.bottom + gap : r.top - gap - height;
  } else if (next === 'right' || next === 'left') {
    left = next === 'right' ? r.right + gap : r.left - gap - w;
    top = r.top;
  } else {
    // The pointer stays visible: the card sits beside the point, flipped when the edge is near.
    const p = anchor ?? { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    left = p.x + 18 + w <= view.w - margin ? p.x + 18 : p.x - 18 - w;
    top = p.y + 22 + height <= floor ? p.y + 22 : p.y - 14 - height;
  }

  left = clamp(left, margin, view.w - w - margin);
  top = clamp(top, margin, floor - height);

  // The notch points at the middle of the part's facing edge.
  const raw = vertical(next) ? (r.left + r.right) / 2 - left : (r.top + r.bottom) / 2 - top;
  const notch = clamp(raw, 18, (vertical(next) ? w : height) - 18);
  return { side: next, left, top, height, notch };
}

export function cancelAll(el) {
  for (const a of el.getAnimations()) a.cancel();
}

// Sets each key of `box` (left, top, width, height) as a px style.
function setBox(el, box) {
  for (const [key, value] of Object.entries(box)) el.style[key] = `${value}px`;
}

// A spring tween on requestAnimationFrame. It reads `to()` on every frame, so a moving box keeps up
// with a part that scrolls during the move. Returns a function that stops the tween.
function tween({ from, to, duration, delay = 0, damping = 0.9, step, done }) {
  const start = performance.now() + delay;

  let id = requestAnimationFrame(function frame(now) {
    const t = clamp((now - start) / duration, 0, 1);
    const k = springAt(damping, t);
    const target = to();
    const box = {};
    for (const key of Object.keys(from)) box[key] = from[key] + (target[key] - from[key]) * k;
    step(box);
    if (t < 1) id = requestAnimationFrame(frame);
    else done?.();
  });
  return () => cancelAnimationFrame(id);
}

// A fixed box that glides to its place and then stays on it while the page scrolls.
// `measure()` gives the place now ({ left, top }, and optionally width and height), or null.
export function mover(el, measure) {
  let stop = null;
  const settle = () => {
    const box = measure();
    if (box) setBox(el, box);
  };
  return {
    go({ from = null, duration = 420, delay = 0, damping = 0.9 } = {}) {
      stop?.();
      stop = null;
      if (!from || reduced()) return settle();
      stop = tween({ from, to: () => measure() ?? from, duration, delay, damping, step: (box) => setBox(el, box), done: () => (stop = null) });
    },
    // After a scroll or a resize: a box at rest moves with its part. A gliding box follows its part without this call.
    snap() {
      if (!stop) settle();
    },
    stop() {
      stop?.();
      stop = null;
    },
  };
}
