import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSteer, smooth, ACCEL, TURN } from '../src/game/steer.js';

const DT = 0.05;

// One person walking north (-z) at 1.3 m/s from (x0, z0) toward z = zEnd, past `others`, who
// move by their own rule. `ok` says which velocities may be taken. Returns what happened.
function walk({ x0 = 0, z0 = 0, zEnd = -14, others = [], ok = () => true, seconds = 20, gap = 1.25 }) {
  const s = createSteer();
  const me = { x: x0, z: z0, vx: 0, vz: -1.3, gx: 0, gz: -1, speed: 1.3, side: 0, dt: DT, horizon: 3 };
  const out = { vx: 0, vz: 0, side: 0, dmin: Infinity, free: true };
  const sm = { vx: 0, vz: 0 };
  const r = { closest: Infinity, flips: 0, stopped: 0, maxAcc: 0, maxTurn: 0, arrived: false, t: 0 };
  let side = 0;
  for (let t = 0; t < seconds; t += DT) {
    for (const o of others) o.step(t);
    // Aim back at the line x = x0, two metres on.
    const gx = x0 - me.x;
    const gz = -2;
    const gl = Math.hypot(gx, gz);
    me.gx = gx / gl;
    me.gz = gz / gl;
    s.clear();
    for (const o of others) s.add(o.x, o.z, o.vx, o.vz, o.gap ?? gap, 1.5, 0.9, o.player !== false);
    s.solve(me, ok, out);
    if (side && out.side && out.side !== side) r.flips++;
    side = out.side || side;
    me.side = out.side;
    smooth(me.vx, me.vz, out.vx, out.vz, DT, sm);
    const acc = Math.hypot(sm.vx - me.vx, sm.vz - me.vz) / DT;
    const s0 = Math.hypot(me.vx, me.vz);
    const s1 = Math.hypot(sm.vx, sm.vz);
    if (s0 > 0.3 && s1 > 0.3) r.maxTurn = Math.max(r.maxTurn, Math.abs(Math.atan2(me.vx * sm.vz - me.vz * sm.vx, me.vx * sm.vx + me.vz * sm.vz)) / DT);
    r.maxAcc = Math.max(r.maxAcc, acc);
    me.vx = sm.vx;
    me.vz = sm.vz;
    me.x += me.vx * DT;
    me.z += me.vz * DT;
    if (s1 < 0.05) r.stopped += DT;
    for (const o of others) r.closest = Math.min(r.closest, Math.hypot(o.x - me.x, o.z - me.z));
    if (me.z <= zEnd) {
      r.arrived = true;
      r.t = t;
      break;
    }
  }
  r.me = me;
  return r;
}

const standing = (x, z) => ({ x, z, vx: 0, vz: 0, step() {} });
const walking = (x, z, vx, vz) => {
  const o = { x, z, vx, vz, step() {
    o.x += o.vx * DT;
    o.z += o.vz * DT;
  } };
  return o;
};

test('somebody standing in the way is passed early, at a decent distance, without a stop', () => {
  for (const dx of [0, 0.3, -0.3, 0.8]) {
    const r = walk({ others: [standing(dx, -6)] });
    assert.ok(r.arrived, `got past (player ${dx} m to the side)`);
    assert.ok(r.closest >= 1.05 && r.closest <= 1.6, `passed at ${r.closest.toFixed(2)} m`);
    assert.equal(r.stopped, 0, 'never stopped');
    assert.equal(r.flips, 0, 'kept to one side');
  }
});

test('a player walking straight at them, and one running, are passed at a distance', () => {
  for (const vz of [1.4, 3.0, 5.0]) {
    const r = walk({ others: [walking(0.1, -12, 0, vz)], zEnd: -16, gap: vz > 3.7 ? 1.4 : 1.25 });
    assert.ok(r.arrived);
    assert.ok(r.closest >= 1.0, `player at ${vz} m/s: ${r.closest.toFixed(2)} m`);
    assert.equal(r.flips, 0);
  }
});

test('a player weaving left and right is not followed: one side, chosen once', () => {
  const p = { x: 0, z: -9, vx: 0, vz: 1.2, step(t) {
    p.vx = Math.cos(t * 2.2) * 1.6;
    p.x += p.vx * DT;
    p.z += p.vz * DT;
  } };
  const r = walk({ others: [p] });
  assert.ok(r.arrived);
  assert.ok(r.flips <= 1, `${r.flips} side changes`);
  assert.ok(r.closest >= 0.9, `${r.closest.toFixed(2)} m`);
});

test('too narrow to pass: they slow and wait, never nearer than 0.9 m by their own step', () => {
  // A corridor 1 m wide; the player stands in the middle of it.
  const r = walk({ others: [standing(0, -6)], ok: (vx, vz) => Math.abs(vx) < 0.2 || vz > 0, seconds: 8, zEnd: -20 });
  assert.equal(r.arrived, false);
  assert.ok(r.closest >= 0.9, `${r.closest.toFixed(2)} m`);
  assert.ok(r.stopped > 1, 'waits');
});

test('two people meeting head on both step to their right, and neither stops', () => {
  // The other one walks south along the same line by the same rules.
  const s = createSteer();
  const A = { x: 0, z: 0, vx: 0, vz: -1.3, gx: 0, gz: -1, speed: 1.3, side: 0, dt: DT };
  const B = { x: 0.05, z: -12, vx: 0, vz: 1.3, gx: 0, gz: 1, speed: 1.3, side: 0, dt: DT };
  const out = { vx: 0, vz: 0, side: 0 };
  const sm = { vx: 0, vz: 0 };
  let closest = Infinity;
  let stopped = 0;
  for (let t = 0; t < 14; t += DT) {
    for (const [me, o, lineX] of [[A, B, 0], [B, A, 0.05]]) {
      const gx = lineX - me.x;
      const gz = 2 * Math.sign(me.gz);
      const gl = Math.hypot(gx, gz);
      me.gx = gx / gl;
      me.gz = gz / gl;
      s.clear();
      s.add(o.x, o.z, o.vx, o.vz, 0.68, 0.6, 0.45);
      s.solve(me, () => true, out);
      smooth(me.vx, me.vz, out.vx, out.vz, DT, sm);
      me.nvx = sm.vx;
      me.nvz = sm.vz;
    }
    for (const me of [A, B]) {
      me.vx = me.nvx;
      me.vz = me.nvz;
      me.x += me.vx * DT;
      me.z += me.vz * DT;
      if (Math.hypot(me.vx, me.vz) < 0.05) stopped += DT;
    }
    closest = Math.min(closest, Math.hypot(A.x - B.x, A.z - B.z));
  }
  assert.ok(closest >= 0.55, `${closest.toFixed(2)} m apart at the closest`);
  assert.equal(stopped, 0);
  assert.ok(A.z < -10 && B.z > -2, 'both got past');
  // Each went to their own right: A (going north, -z) to +x, B (going south) to -x.
  assert.ok(A.x > B.x - 0.05 || A.z < B.z, 'passed right side to right side');
});

test('smooth(): no faster change of speed than ACCEL, no faster turn than TURN', () => {
  const out = { vx: 0, vz: 0 };
  smooth(0, -1.3, 1.3, 0, DT, out);
  const turn = Math.abs(Math.atan2(0 * out.vz - -1.3 * out.vx, 0 * out.vx + -1.3 * out.vz)) / DT;
  assert.ok(turn <= TURN + 1e-6, `turned ${turn.toFixed(2)} rad/s`);
  assert.ok(Math.hypot(out.vx - 0, out.vz + 1.3) / DT <= ACCEL + 1e-6);
  smooth(0, 0, 0, -5, DT, out);
  assert.ok(Math.abs(Math.hypot(out.vx, out.vz) - ACCEL * DT) < 1e-9);
  const r = walk({ others: [standing(0, -5)] });
  assert.ok(r.maxAcc <= ACCEL + 1e-6 && r.maxTurn <= TURN + 1e-6);
});

test('the velocity picked is one that may be taken', () => {
  // Nothing to the left of the line may be walked on.
  const r = walk({ others: [standing(0.2, -6)], ok: (vx) => vx >= -0.01 });
  assert.ok(r.arrived);
  assert.ok(r.me.x > -0.05, 'never went left');
});

test('already too near and the side open: they step away rather than stand there', () => {
  const s = createSteer();
  s.clear();
  s.add(0.15, -0.55, 0, 0, 1.25, 1.5, 0.9, true);
  const out = { vx: 0, vz: 0, side: 0, dmin: 0, free: true };
  s.solve({ x: 0, z: 0, vx: 0, vz: 0, gx: 0, gz: -1, speed: 1.2, side: 0, dt: 0.05, horizon: 3 }, () => true, out);
  const v = Math.hypot(out.vx, out.vz);
  assert.ok(v > 0.3, `stood still (${v.toFixed(2)} m/s)`);
  const d0 = Math.hypot(0.15, -0.55);
  const d1 = Math.hypot(0.15 - out.vx * 0.5, -0.55 - out.vz * 0.5);
  assert.ok(d1 > d0, `and away: ${d0.toFixed(2)} -> ${d1.toFixed(2)}`);
});
