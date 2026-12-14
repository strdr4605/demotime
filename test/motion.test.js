import assert from 'node:assert/strict';
import { test } from 'node:test';
import { place, spring, springAt } from '../src/motion.js';

const VIEW = { w: 1200, h: 800 };
const INSPECT = ['below', 'above', 'right', 'left'];
const rect = (left, top, right, bottom) => ({ left, top, right, bottom });

test('springAt starts at 0, ends at 1, and POP overshoots about 4%', () => {
  assert.equal(springAt(0.9, 0), 0);
  assert.equal(springAt(0.72, 1), 1);
  let peak = 0;
  for (let i = 0; i <= 400; i++) peak = Math.max(peak, springAt(0.72, i / 400));
  assert.ok(peak > 1.03 && peak < 1.05, `peak ${peak}`);
});

test('spring is a CSS linear() easing with 41 points', () => {
  const css = spring(0.72);
  assert.match(css, /^linear\(0\.0000, .*, 1\)$/);
  assert.equal(css.split(',').length, 41);
});

test('place: below first when it fits', () => {
  assert.deepEqual(place({ rect: rect(100, 100, 200, 130), w: 300, h: 200, view: VIEW, floor: 750, order: INSPECT }), {
    side: 'below', left: 100, top: 142, height: 200, notch: 50,
  });
});

test('place: above when below has no room', () => {
  const p = place({ rect: rect(100, 500, 200, 530), w: 300, h: 300, view: VIEW, floor: 750, order: INSPECT });
  assert.equal(p.side, 'above');
  assert.equal(p.top, 188);
});

test('place: the Explore order puts the card on the right, the notch stays off the corner', () => {
  assert.deepEqual(place({ rect: rect(100, 100, 200, 130), w: 250, h: 80, view: VIEW, floor: 750, order: ['right', 'below', 'above'] }), {
    side: 'right', left: 212, top: 100, height: 80, notch: 18,
  });
});

test('place: a side that still fits is kept, keep forces it', () => {
  assert.equal(place({ rect: rect(100, 300, 200, 330), w: 300, h: 200, view: VIEW, floor: 750, order: INSPECT, side: 'above' }).side, 'above');
  assert.equal(place({ rect: rect(100, 600, 200, 630), w: 300, h: 200, view: VIEW, floor: 750, order: INSPECT, side: 'below', keep: true }).side, 'below');
});

test('place: right-to-left text lines the card up with the right edge of the part', () => {
  const p = place({ rect: rect(900, 100, 1000, 130), w: 300, h: 200, view: VIEW, floor: 750, order: ['below', 'above', 'left', 'right'], rtl: true });
  assert.equal(p.side, 'below');
  assert.equal(p.left, 700);
});

test('place: no side fits, the roomier side gets a shorter card', () => {
  assert.deepEqual(place({ rect: rect(300, 300, 900, 340), w: 600, h: 600, view: VIEW, floor: 792, order: INSPECT }), {
    side: 'below', left: 300, top: 352, height: 440, notch: 300,
  });
});

test('place: no room anywhere, the card sits at the pointer', () => {
  assert.deepEqual(
    place({ rect: rect(10, 150, 1190, 250), w: 300, h: 500, view: { w: 1200, h: 400 }, floor: 392, order: INSPECT, anchor: { x: 600, y: 200 } }),
    { side: 'pointer', left: 618, top: 8, height: 384, notch: 192 },
  );
});
