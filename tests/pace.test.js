import test from 'node:test';
import assert from 'node:assert/strict';
import { stepsFor, chipOf, firstStep, createPace, MOST_PIXELS } from '../src/engine/pace.js';

const MACBOOK = stepsFor(2, 1440, 900);
const LAPTOP = stepsFor(1, 1366, 768);

// Play for `secs` on a computer that needs work(step) seconds a frame, on a screen with `hz`
// pictures a second. Returns the steps it went through, with when.
function play(pace, work, secs, hz = 60) {
  const tick = 1 / hz;
  let due = 0;
  let shown = 0;
  const went = [];
  while (shown < secs) {
    due = Math.max(due, shown - 2 * tick) + work(pace.now);
    const next = Math.max(shown + tick, Math.ceil(due / tick - 1e-9) * tick); // waits for the screen
    const dt = next - shown;
    shown = next;
    if (pace.frame(dt)) went.push({ at: shown, ...pace.now });
  }
  return went;
}
// `fixed` for the things drawn (fewer on low), and so much for every million pixels.
const gpu = (fixed, perM, w = 1440, h = 900) => (s) => (fixed * (s.quality === 'low' ? 0.6 : 1) + perM * ((w * h * s.ratio ** 2) / 1e6) * (s.quality === 'low' ? 0.7 : 1)) / 1000;

test('the steps draw fewer pixels first and take the shadows away after that', () => {
  assert.equal(MACBOOK[0].quality, 'high');
  assert.ok(MACBOOK[0].ratio > 1.7 && MACBOOK[0].ratio <= 2);
  assert.equal(MACBOOK.at(-1).quality, 'low');
  assert.ok(MACBOOK.findIndex((s) => s.quality === 'low') >= 3);
  assert.deepEqual(LAPTOP[0], { quality: 'high', ratio: 1 });
  assert.deepEqual(LAPTOP[1], { quality: 'low', ratio: 1 });
  const big = stepsFor(2, 2560, 1440)[0].ratio;
  assert.ok(2560 * 1440 * big * big <= MOST_PIXELS * 1.02, `${big}`);
});

test('a MacBook at 35 frames a second gets to 50 and more within seconds, shadows and all', () => {
  const pace = createPace(MACBOOK);
  const work = gpu(5, 5);
  assert.ok(work(MACBOOK[0]) > 1 / 40);
  const went = play(pace, work, 30);
  assert.ok(went.length && went[0].at < 5, JSON.stringify(went));
  assert.ok(work(pace.now) < 1 / 50);
  assert.equal(pace.now.quality, 'high');
});

test('a slow one ends on low, quickly, and one that is far too slow at the least there is', () => {
  const a = createPace(MACBOOK);
  play(a, gpu(16, 9), 25);
  assert.equal(a.now.quality, 'low');
  const b = createPace(LAPTOP);
  const went = play(b, gpu(20, 60, 1366, 768), 25);
  assert.equal(b.step, LAPTOP.length - 1);
  assert.ok(went.at(-1).at < 14, JSON.stringify(went));
});

test('too many things rather than too many pixels: it goes straight to low', () => {
  const pace = createPace(MACBOOK);
  const went = play(pace, gpu(26, 0.01), 20);
  assert.equal(pace.now.quality, 'low');
  assert.ok(went.length <= 3, JSON.stringify(went));
});

test('a computer that keeps up is left alone, whatever its screen', () => {
  for (const hz of [60, 120, 144]) {
    const pace = createPace(MACBOOK);
    assert.deepEqual(play(pace, () => 0.006, 60, hz), []);
  }
});

test('a steady 30 that nothing changes is the browser saving a battery: everything is put back', () => {
  const pace = createPace(MACBOOK);
  play(pace, () => 1 / 30, 60, 30);
  assert.equal(pace.step, 0);
  assert.equal(pace.settled, true);
});

test('begun low, it climbs back while there is room, and does not go up and down for ever', () => {
  const work = gpu(5, 5);
  const pace = createPace(MACBOOK, { at: 3 });
  const went = play(pace, work, 400);
  assert.ok(went.length >= 1 && went.length <= 5, JSON.stringify(went));
  assert.ok(work(pace.now) < 1 / 50);
  assert.equal(play(pace, work, 200).length, 0, 'and then it stays');
});

test('a hitch now and then, a hidden tab or nonsense is not a slow computer', () => {
  const pace = createPace(MACBOOK);
  for (let i = 0; i < 2000; i++) assert.equal(pace.frame(i % 60 === 0 ? 0.2 : 1 / 60), false);
  for (const bad of [0, NaN, -1, undefined, 5]) for (let i = 0; i < 60; i++) assert.equal(pace.frame(bad), false);
  for (let i = 0; i < 400; i++) assert.equal(pace.frame(i % 40 === 0 ? 2 : 1 / 60), false, 'looking at another tab now and then');
});

test('a computer that hardly draws at all is put on the least there is at once', () => {
  const pace = createPace(MACBOOK);
  const went = play(pace, (s) => 0.1 + 0.2 * s.ratio ** 2, 8);
  assert.equal(pace.step, MACBOOK.length - 1);
  assert.ok(went[0].at < 4, JSON.stringify(went));
});

test('chips by name', () => {
  assert.equal(chipOf('ANGLE (Intel Inc., ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 645, Unspecified Version)'), 'weak');
  assert.equal(chipOf('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'weak');
  assert.equal(chipOf('ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)'), '');
  assert.equal(chipOf('Apple GPU'), '');
  assert.equal(chipOf('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)'), '');
  assert.equal(chipOf('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'), 'none');
  assert.equal(chipOf(''), '');
  assert.equal(firstStep(MACBOOK, ''), 0);
  assert.equal(MACBOOK[firstStep(MACBOOK, 'weak')].quality, 'low');
  assert.equal(firstStep(MACBOOK, 'none'), MACBOOK.length - 1);
});
