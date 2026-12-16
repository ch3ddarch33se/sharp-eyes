import test from 'node:test';
import assert from 'node:assert/strict';
import { BIKE, LEAN_MAX, createRide, stepRide, headingDir, speedAfterWall, personAhead, limitFor, turnRate } from '../src/game/bike.js';

// Ride for `secs` at `hz` steps a second; `input(t, r)` says what is held. Returns where it ended.
function ride(hz, secs, input, start = createRide(0)) {
  const r = start;
  const dt = 1 / hz;
  let x = 0;
  let z = 0;
  let minX = 0;
  let maxX = 0;
  let minZ = 0;
  let maxZ = 0;
  for (let i = 0; i < Math.round(secs * hz); i++) {
    stepRide(r, input(i * dt, r), dt);
    const d = headingDir(r.heading);
    x += d.x * r.speed * dt;
    z += d.z * r.speed * dt;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  return { r, x, z, width: Math.max(maxX - minX, maxZ - minZ) };
}

test('the 200 m from the market to New Rows take about half a minute', () => {
  let t = 0;
  const r = createRide(0);
  let gone = 0;
  while (gone < 200 && t < 120) {
    stepRide(r, { pedal: 1 }, 1 / 60);
    gone += r.speed / 60;
    t += 1 / 60;
  }
  assert.ok(t > 22 && t < 34, `took ${t.toFixed(1)} s`);
});

test('the same ride at 30, 60 and 144 steps a second ends in the same place (within 2 percent)', () => {
  // Pedal, look 90 degrees to the left after 2 s, let go at 6 s, brake at 9 s, steer right a while.
  const input = (t) => ({
    pedal: t < 6 ? 1 : t < 9 ? 0 : -1,
    sprint: t > 3 && t < 5,
    view: t < 2 ? 0 : Math.PI / 2,
    steer: t > 6.5 && t < 7.5 ? -1 : 0,
  });
  const ends = [30, 60, 144].map((hz) => ride(hz, 11, input));
  const ref = ends[1];
  const len = Math.hypot(ref.x, ref.z);
  for (const e of ends) {
    assert.ok(Math.hypot(e.x - ref.x, e.z - ref.z) < len * 0.02, `${e.x.toFixed(2)},${e.z.toFixed(2)} vs ${ref.x.toFixed(2)},${ref.z.toFixed(2)}`);
    assert.ok(Math.abs(e.r.heading - ref.r.heading) < 0.03);
  }
  for (const hz of [30, 144]) {
    const a = ride(hz, 5, () => ({ pedal: 1 }));
    const b = ride(60, 5, () => ({ pedal: 1 }));
    assert.ok(Math.abs(a.z - b.z) < Math.abs(b.z) * 0.02);
  }
});

test('the turning circle at walking pace is under 2 m across', () => {
  for (const pace of [1.4, 3.0]) {
    const opts = { ...BIKE, top: pace, accel: 100 };
    const r = createRide(0, pace);
    const period = (2 * Math.PI) / turnRate(pace);
    let x = 0;
    let z = 0;
    let lo = [0, 0];
    let hi = [0, 0];
    for (let t = 0; t < period * 1.5; t += 1 / 60) {
      stepRide(r, { pedal: 1, steer: 1 }, 1 / 60, opts);
      const d = headingDir(r.heading);
      x += (d.x * r.speed) / 60;
      z += (d.z * r.speed) / 60;
      lo = [Math.min(lo[0], x), Math.min(lo[1], z)];
      hi = [Math.max(hi[0], x), Math.max(hi[1], z)];
    }
    const across = Math.max(hi[0] - lo[0], hi[1] - lo[1]);
    assert.ok(across < 2, `${pace} m/s: ${across.toFixed(2)} m`);
  }
  assert.ok(turnRate(BIKE.top) < turnRate(3) / 2, 'gentler at speed');
});

test('a full stop from top speed takes less than 6 m', () => {
  for (const hz of [30, 60, 144]) {
    const r = createRide(0, BIKE.top);
    let gone = 0;
    let n = 0;
    while (r.speed > 0 && n++ < 10000) {
      stepRide(r, { pedal: -1 }, 1 / hz);
      gone += r.speed / hz;
    }
    assert.ok(gone < 6, `${gone.toFixed(2)} m`);
    assert.equal(r.speed, 0);
  }
});

test('holding back after a stop rolls slowly backwards, after a short wait', () => {
  const r = createRide(0, 0);
  stepRide(r, { pedal: -1 }, 0.2);
  assert.equal(r.speed, 0);
  for (let i = 0; i < 120; i++) stepRide(r, { pedal: -1 }, 1 / 60);
  assert.ok(Math.abs(r.speed + BIKE.back) < 1e-9, `${r.speed}`);
});

test('the heading follows the view while moving, never at a standstill, and the view leans a little', () => {
  const still = createRide(0, 0);
  for (let i = 0; i < 60; i++) stepRide(still, { view: 1 }, 1 / 60);
  assert.equal(still.heading, 0);
  const r = createRide(0, 6);
  let most = 0;
  for (let i = 0; i < 180; i++) {
    stepRide(r, { pedal: 1, view: Math.PI / 2 }, 1 / 60);
    most = Math.max(most, Math.abs(r.lean));
  }
  assert.ok(Math.abs(r.heading - Math.PI / 2) < 0.02, `${r.heading}`);
  assert.ok(most > 0.02 && most <= LEAN_MAX + 1e-9, `${most}`);
  assert.ok(r.lean < 0.01, 'straight again');
});

test('coasting rolls a long way, but stops', () => {
  const a = ride(60, 60, () => ({}), createRide(0, BIKE.top));
  assert.equal(a.r.speed, 0);
  assert.ok(Math.abs(a.z) > 40);
});

test('a wall takes away only the speed that went into it', () => {
  const r = createRide(0, 8);
  speedAfterWall(r, 0, 0, 1 / 60);
  assert.equal(r.speed, 0, 'head on: stopped');
  const s = createRide(Math.PI / 6, 8); // 30 degrees left of north, brushing a wall to the west
  const d = headingDir(s.heading);
  speedAfterWall(s, 0, (d.z * 8) / 60, 1 / 60);
  assert.ok(s.speed > 6 && s.speed < 8, `${s.speed}`);
});

test('somebody ahead slows the bicycle; somebody beside or behind does not', () => {
  const people = [{ x: 0.2, z: -1.0 }, { x: 2, z: -0.5 }, { x: 0, z: 1 }, { x: 0, z: -0.5, hidden: true }];
  const p = personAhead(people, 0, 0, 0);
  assert.equal(p.person, people[0]);
  assert.ok(limitFor(p.ahead) < 3);
  assert.ok(limitFor(0.5) < 1, 'only just rolling: the wheel turns aside round them');
  assert.equal(limitFor(null), Infinity);
  assert.equal(personAhead([{ x: 1.5, z: 0 }], 0, 0, 0), null);
  const r = createRide(0, 8);
  stepRide(r, { pedal: 1, limit: 0 }, 1 / 60);
  assert.ok(r.speed < 8);
});
