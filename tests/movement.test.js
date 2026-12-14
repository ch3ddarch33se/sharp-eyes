import test from 'node:test';
import assert from 'node:assert/strict';
import { wishDirection, stepVelocity, lookDelta, ACCEL, DECEL, MAX_PITCH, MAX_LOOK_PIXELS } from '../src/engine/movement.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test('W goes where you look, D to the right of it, and diagonals are no faster', () => {
  let d = wishDirection(1, 0, 0);
  assert.ok(near(d.x, 0) && near(d.z, -1)); // yaw 0 faces -Z
  d = wishDirection(0, 1, 0);
  assert.ok(near(d.x, 1) && near(d.z, 0));
  d = wishDirection(1, 0, Math.PI / 2); // turned left: facing -X
  assert.ok(near(d.x, -1) && near(d.z, 0));
  d = wishDirection(1, 1, 0.7);
  assert.ok(near(Math.hypot(d.x, d.z), 1));
  assert.deepEqual(wishDirection(0, 0, 1.2), { x: 0, z: 0 });
});

test('speed eases in, never overshoots, and eases out to a full stop', () => {
  const v = { x: 0, z: 0 };
  const dt = 1 / 60;
  let frames = 0;
  let last = 0;
  while (Math.hypot(v.x, v.z) < 3 - 1e-9 && frames < 600) {
    stepVelocity(v, 0, -3, dt);
    const speed = Math.hypot(v.x, v.z);
    assert.ok(speed >= last - 1e-9 && speed <= 3 + 1e-9);
    last = speed;
    frames += 1;
  }
  assert.ok(near(v.z, -3), 'reaches walking speed exactly');
  assert.ok(frames > 2 && frames * dt < 0.25, `takes a moment but not long (${frames} frames)`);
  assert.ok(near(frames * dt, 3 / ACCEL, dt));
  frames = 0;
  while ((v.x !== 0 || v.z !== 0) && frames < 600) {
    stepVelocity(v, 0, 0, dt);
    frames += 1;
  }
  assert.deepEqual(v, { x: 0, z: 0 }, 'stops dead, no drift');
  assert.ok(near(frames * dt, 3 / DECEL, dt));
  // Reversing passes through zero rather than snapping.
  const r = { x: 0, z: -3 };
  stepVelocity(r, 0, 3, dt);
  assert.ok(r.z > -3 && r.z < 0);
  // A zero or negative time step changes nothing; a huge one lands on the target.
  assert.deepEqual(stepVelocity({ x: 1, z: 1 }, 5, 5, 0), { x: 1, z: 1 });
  assert.deepEqual(stepVelocity({ x: 1, z: 1 }, 5, 5, 10), { x: 5, z: 5 });
});

test('the same distance is covered at 30 and at 144 frames a second (within a few centimetres)', () => {
  const run = (fps) => {
    const v = { x: 0, z: 0 };
    let z = 0;
    for (let i = 0; i < fps * 2; i++) {
      stepVelocity(v, 0, -3, 1 / fps);
      z += v.z / fps;
    }
    return z;
  };
  assert.ok(Math.abs(run(30) - run(144)) < 0.08, `${run(30)} vs ${run(144)}`);
});

test('mouse look: right turns right, up looks up, invert flips only up and down, sensitivity scales', () => {
  const a = lookDelta(10, -10, 1, false);
  assert.ok(a.yaw < 0 && a.pitch > 0);
  const b = lookDelta(10, -10, 1, true);
  assert.equal(b.yaw, a.yaw);
  assert.equal(b.pitch, -a.pitch);
  const c = lookDelta(10, -10, 2, false);
  assert.ok(near(c.yaw, a.yaw * 2) && near(c.pitch, a.pitch * 2));
  assert.equal(lookDelta(0, 0), null);
  // A fast flick on a slow frame arrives as one big event: it turns the view, capped.
  const flick = lookDelta(900, 0);
  assert.ok(Math.abs(flick.yaw - a.yaw * 90) < 1e-9, 'a fast flick still counts in full');
  assert.equal(lookDelta(50000, -50000).yaw, lookDelta(MAX_LOOK_PIXELS, 0).yaw, 'capped, not dropped');
  assert.equal(lookDelta(50000, -50000).pitch, lookDelta(0, -MAX_LOOK_PIXELS).pitch);
  assert.equal(lookDelta(NaN, 1), null);
  assert.ok(lookDelta(3, 3, 0).yaw !== 0, 'a broken sensitivity falls back to 1');
  assert.ok(MAX_PITCH < Math.PI / 2, 'the view cannot flip over the top');
});
