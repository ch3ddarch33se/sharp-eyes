import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoopStreet, isLate, LOOP } from '../src/game/loopStreet.js';

// The street of New Rows: middle at x -72.5, z -144.4, from x -104 to -38.
const STREET = { cx: -72.5, zc: -144.4, x0: -104, x1: -38 };
const LATE = 22 * 60;

// Walk at 1.5 m/s along x (dir +1 east, -1 west) for `seconds`, doing what the loop says.
function walk(loop, p, { seconds, dir = 1, minutes = LATE, alone = true, riding = false, speed = 1.5, dt = 0.05, log }) {
  for (let t = 0; t < seconds; t += dt) {
    p.x += dir * speed * dt;
    const r = loop.update(dt, { x: p.x, z: p.z, minutes, alone, riding });
    if (r.shift) p.x += r.shift;
    if (log) {
      if (r.shift) log.shifts.push(r.shift);
      if (r.clue) log.clues += 1;
      if (r.wait) log.waits.push(r.wait);
      if (r.let) log.lets.push(r.let);
      log.minDark = Math.min(log.minDark, r.dark);
    }
  }
  return p;
}
const newLog = () => ({ shifts: [], clues: 0, waits: [], lets: [], minDark: Infinity });

test('late is from half past nine to five, also past midnight', () => {
  assert.equal(isLate(21 * 60 + 29), false);
  assert.equal(isLate(21 * 60 + 30), true);
  assert.equal(isLate(24 * 60 + 60), true);
  assert.equal(isLate(4 * 60 + 59), true);
  assert.equal(isLate(12 * 60), false);
});

test('alone after dark, the street does not end: whole periods back, the clue on the third', () => {
  const loop = createLoopStreet(STREET);
  const p = { x: -90, z: -144.4 };
  const log = newLog();
  walk(loop, p, { seconds: 40, log });
  assert.ok(log.shifts.length >= 5, `shifts: ${log.shifts.length}`);
  for (const s of log.shifts) assert.equal(s, -LOOP.period);
  assert.equal(log.clues, 1);
  assert.ok(p.x < STREET.x1 && p.x > STREET.cx - 4, `still in the middle: ${p.x}`);
});

test('by day, with somebody near, or on a bicycle, nothing happens', () => {
  for (const extra of [{ minutes: 15 * 60 }, { alone: false }, { riding: true }]) {
    const loop = createLoopStreet(STREET);
    const p = { x: -90, z: -144.4 };
    const log = newLog();
    walk(loop, p, { seconds: 40, log, ...extra });
    assert.equal(log.shifts.length, 0, JSON.stringify(extra));
    assert.ok(p.x > STREET.x1 - 2, 'walked to the end');
  }
});

test('turning round lets go at once, and it holds again only after leaving the street', () => {
  const loop = createLoopStreet(STREET);
  const p = { x: -80, z: -144.4 };
  const log = newLog();
  walk(loop, p, { seconds: 12, log });
  const n = log.shifts.length;
  assert.ok(n >= 2);
  walk(loop, p, { seconds: 30, dir: -1, log });
  assert.deepEqual(log.lets, ['back']);
  assert.equal(log.shifts.length, n, 'no shift after turning round');
  assert.ok(p.x < STREET.x0, 'walked out of the west end');
});

test('a mark is seen once more, then the end of the street is there; not again that night', () => {
  const loop = createLoopStreet(STREET);
  const p = { x: -80, z: -144.4 };
  const log = newLog();
  walk(loop, p, { seconds: 10, log });
  assert.ok(log.shifts.length >= 1);
  loop.mark();
  const before = log.shifts.length;
  walk(loop, p, { seconds: 30, log });
  assert.equal(log.shifts.length, before + 1, 'one more time round');
  assert.deepEqual(log.lets, ['mark']);
  assert.ok(p.x > STREET.x1, 'out at the east end');
  // Back in, the same night: nothing.
  p.x = -90;
  const again = newLog();
  walk(loop, p, { seconds: 40, log: again });
  assert.equal(again.shifts.length, 0);
  // The next night it is back.
  loop.morning();
  p.x = -90;
  const next = newLog();
  walk(loop, p, { seconds: 20, log: next });
  assert.ok(next.shifts.length >= 2);
});

test('after a minute the lamps go out behind, it lets go by itself, and the clock moves on two hours', () => {
  const loop = createLoopStreet(STREET);
  const p = { x: -80, z: -144.4 };
  const log = newLog();
  walk(loop, p, { seconds: LOOP.hold + LOOP.dim + 30, log });
  assert.ok(log.minDark < 1, 'every lamp behind is out');
  assert.deepEqual(log.lets, ['time']);
  assert.deepEqual(log.waits, [LOOP.wait]);
  assert.ok(p.x > STREET.x1, 'it let go at the far end');
});

test('standing still holds nothing and costs nothing', () => {
  const loop = createLoopStreet(STREET);
  const p = { x: -72.5, z: -144.4 };
  const log = newLog();
  walk(loop, p, { seconds: 200, speed: 0, log });
  assert.equal(log.shifts.length + log.waits.length + log.lets.length, 0);
  assert.equal(log.minDark, Infinity, 'the clock only runs once it has taken hold');
});
