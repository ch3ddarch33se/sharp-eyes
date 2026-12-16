import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameWatch } from '../src/engine/frameWatch.js';

// Seconds until the watch speaks up, for a machine that needs `work` seconds a frame on a
// screen that shows `hz` pictures a second. Infinity if it never does in two minutes.
function until(work, hz = 60) {
  const watch = createFrameWatch();
  const tick = 1 / hz;
  let due = 0;
  let shown = 0;
  while (shown < 120) {
    due += work;
    const next = Math.max(shown + tick, Math.ceil(due / tick - 1e-9) * tick); // waits for the screen
    const dt = next - shown;
    shown = next;
    if (watch.frame(dt)) return shown;
  }
  return Infinity;
}

test('a slow machine is noticed within a few seconds, whatever the screen does with its frames', () => {
  for (const fps of [27, 25, 24, 20, 15, 10]) assert.ok(until(1 / fps) < 25, `${fps} fps: ${until(1 / fps)} s`);
  for (const fps of [25, 20, 12]) assert.ok(until(1 / fps, 144) < 12, `${fps} fps at 144 Hz`);
  assert.ok(until(1 / 20) < 6, `20 fps quickly: ${until(1 / 20)}`);
});

test('a machine that keeps up is left alone, and so is a steady 30', () => {
  for (const fps of [30, 31, 40, 50, 60]) assert.equal(until(1 / fps), Infinity, `${fps} fps`);
});

test('a hitch, a hidden tab or the first second does not count', () => {
  const watch = createFrameWatch();
  for (let i = 0; i < 20; i++) assert.equal(watch.frame(0.06), false, 'the first second');
  for (let i = 0; i < 600; i++) assert.equal(watch.frame(i % 120 === 0 ? 0.2 : 1 / 60), false, 'a hitch now and then');
  for (let i = 0; i < 60; i++) assert.equal(watch.frame(1), false, 'a throttled tab');
  for (const bad of [0, NaN, -1, undefined]) assert.equal(watch.frame(bad), false);
});
