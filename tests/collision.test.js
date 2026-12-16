import test from 'node:test';
import assert from 'node:assert/strict';
import { createMover, slipPast } from '../src/engine/collision.js';

const room = { minX: -3, maxX: 3, minZ: -3, maxZ: 3 };
const R = 0.3;

// Walk from (x, z) with a constant wish for `seconds`, one 60 Hz step at a time.
function walk(mover, x, z, vx, vz, seconds = 1) {
  const dt = 1 / 60;
  let stuck = 0;
  for (let t = 0; t < seconds; t += dt) {
    const n = mover.constrain(x + vx * dt, z + vz * dt, x, z);
    if (Math.hypot(n.x - x, n.z - z) < 1e-7) stuck += 1;
    x = n.x;
    z = n.z;
  }
  return { x, z, stuck };
}

test('open floor: a step is not changed', () => {
  const m = createMover({ walkable: [room], radius: R });
  assert.deepEqual(m.constrain(0.5, -0.25, 0, 0), { x: 0.5, z: -0.25 });
});

test('walking into a wall at an angle slides along it at the sideways speed', () => {
  const m = createMover({ walkable: [room], radius: R });
  const end = walk(m, 0, 2.9, 2, 2, 1); // pushing into the +Z wall while moving +X
  assert.ok(Math.abs(end.z - 3) < 1e-9, 'stays on the wall');
  assert.ok(Math.abs(end.x - 2) < 0.05, `kept all its sideways speed (x = ${end.x})`);
  assert.equal(end.stuck, 0);
});

test('a corner of the room stops you without jitter, and you leave it at once', () => {
  const m = createMover({ walkable: [room], radius: R });
  const end = walk(m, 2.5, 2.5, 3, 3, 1);
  assert.deepEqual({ x: end.x, z: end.z }, { x: 3, z: 3 });
  const out = m.constrain(2.9, 2.9, 3, 3);
  assert.deepEqual(out, { x: 2.9, z: 2.9 });
});

test('a doorway between two rooms: no catching on the frame, from any angle', () => {
  // Two rooms joined by a 1 m wide, 0.4 m deep doorway at x in [-0.5, 0.5].
  const walkable = [
    { minX: -3, maxX: 3, minZ: 0, maxZ: 4 },
    { minX: -0.5, maxX: 0.5, minZ: -0.4, maxZ: 0 },
    { minX: -3, maxX: 3, minZ: -4.4, maxZ: -0.4 },
  ];
  const m = createMover({ walkable, radius: R });
  for (const startX of [-2.5, -1.2, -0.6, 0, 0.45, 0.9, 2.2]) {
    // Head for the far room diagonally toward the door, like someone not lining up.
    const vx = (0 - startX) * 0.9;
    const end = walk(m, startX, 2.5, vx, -3, 2.2);
    assert.ok(end.z < -0.4, `from x=${startX}: got through (z = ${end.z.toFixed(2)})`);
  }
  // Pushing straight at the wall beside the door: you slide along it if you lean, and never pass through.
  const blocked = walk(m, 2, 2, 0, -3, 2);
  assert.ok(Math.abs(blocked.z) < 1e-9);
  const lean = walk(m, 2, 2, -1.2, -3, 3);
  assert.ok(lean.z < -0.4, 'leaning toward the door finds it');
});

test('furniture: round the corners instead of snagging on them', () => {
  const table = { minX: -0.5, maxX: 0.5, minZ: -0.5, maxZ: 0.5 };
  const m = createMover({ walkable: [room], colliders: [table], radius: R });
  // Aim just inside the corner: the player is carried round it and keeps going.
  const end = walk(m, 0.62, 2, 0, -3, 1.4);
  assert.ok(end.z < -0.5 - R, `passed the table (z = ${end.z.toFixed(2)})`);
  assert.ok(end.x >= 0.5 + R - 1e-6, 'went round the side');
  assert.ok(end.stuck < 3);
  // Head-on into the middle of a face: stopped at arm's length, not inside.
  const stop = walk(m, 0, 2, 0, -3, 1.5);
  assert.ok(Math.abs(stop.z - (0.5 + R)) < 1e-6);
  // Never inside the table, whatever the approach.
  for (let a = 0; a < Math.PI * 2; a += 0.37) {
    const p = walk(m, Math.cos(a) * 2, Math.sin(a) * 2, -Math.cos(a) * 3, -Math.sin(a) * 3, 1.2);
    assert.ok(m.allowed(p.x, p.z), `angle ${a.toFixed(2)} ended inside something`);
  }
});

test('a wall and a cabinet meeting at a corner do not trap the player', () => {
  const cabinet = { minX: 2, maxX: 3, minZ: -1, maxZ: 1 }; // against the +X wall
  const m = createMover({ walkable: [room], colliders: [cabinet], radius: R });
  // Slide down the +X wall into the cabinet's side: stop there, then walk away freely.
  const end = walk(m, 3, 2.5, 1, -3, 1.2);
  assert.ok(Math.abs(end.z - (1 + R)) < 1e-6 && end.x === 3);
  const away = walk(m, end.x, end.z, -3, 0, 0.5);
  assert.ok(away.x < 1.7 && away.stuck === 0);
  // Along the cabinet's front and past its corner.
  const along = walk(m, 1.5, -2, 0.6, 3, 2);
  assert.ok(along.z > 1 + R - 1e-6, 'got past the cabinet front');
});

test('nothing gets through a thin wall or a thin obstacle, even in one long frame', () => {
  const thin = { minX: -3, maxX: 3, minZ: -0.02, maxZ: 0.02 };
  const m = createMover({ walkable: [room], colliders: [thin], radius: R });
  const out = m.constrain(0, -2.5, 0, 2.5); // a five-metre step
  assert.ok(out.z >= 0.02 + R - 1e-6, `stopped at the wall (z = ${out.z})`);
  const far = createMover({ walkable: [room], radius: R }).constrain(50, 0, 0, 0);
  assert.deepEqual(far, { x: 3, z: 0 });
});

test('bad input and bad starting places are survived', () => {
  const table = { minX: -0.5, maxX: 0.5, minZ: -0.5, maxZ: 0.5 };
  const m = createMover({ walkable: [room], colliders: [table], radius: R });
  assert.deepEqual(m.constrain(NaN, 1, 2, 2), { x: 2, z: 2 });
  assert.deepEqual(m.constrain(Infinity, 1, 2, 2), { x: 2, z: 2 });
  // Starting inside the table (a bad spawn): the first step pushes out to somewhere legal.
  const out = m.constrain(0.05, 0.1, 0, 0.1);
  assert.ok(m.allowed(out.x, out.z));
  // Starting outside the floor: brought back in.
  const back = m.constrain(9, 9, 10, 10);
  assert.ok(m.allowed(back.x, back.z));
  // A gap narrower than the player: stopped in front of it, standing somewhere legal.
  const pinch = createMover({
    walkable: [room],
    colliders: [
      { minX: -3, maxX: -0.2, minZ: -0.5, maxZ: 0.5 },
      { minX: 0.2, maxX: 3, minZ: -0.5, maxZ: 0.5 },
    ],
    radius: R,
  });
  const p = walk(pinch, 0, 2, 0, -3, 2);
  assert.ok(p.z > 0.5 && pinch.allowed(p.x, p.z), `did not squeeze through (z = ${p.z.toFixed(2)})`);
  // No walkable list at all means "anywhere", limited only by the obstacles.
  assert.deepEqual(createMover({ radius: R }).constrain(40, 40, 0, 0), { x: 40, z: 40 });
});

// --- People ---
// Walk south to north at `v` with people in the way, one 60 Hz step at a time.
function among(people, x, v = 2.6, seconds = 2) {
  const room = 0.6;
  let z = 2;
  let nearest = Infinity;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const n = slipPast(x, z - v / 60, x, z, people, room) || { x, z: z - v / 60 };
    x = n.x;
    z = n.z;
    for (const q of people) if (!q.hidden) nearest = Math.min(nearest, Math.hypot(x - q.x, z - q.z));
  }
  return { x, z, nearest };
}

test('walking straight at somebody takes you round them, not to a stop', () => {
  const end = among([{ x: 0, z: 0 }], 0);
  assert.ok(end.z < -1, `got past (z = ${end.z})`);
  assert.ok(end.x > 0.5, 'round the right-hand side when they are exactly in the way');
  assert.ok(end.nearest > 0.599, `never through them (${end.nearest})`);
});

test('you go round the side you were already passing', () => {
  assert.ok(among([{ x: 0, z: 0 }], -0.05).x < -0.5, 'left');
  assert.ok(among([{ x: 0, z: 0 }], 0.05).x > 0.5, 'right');
});

test('slipping past is never faster than walking', () => {
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const px = Math.cos(a) * 0.6;
    const pz = Math.sin(a) * 0.6;
    const n = slipPast(px, pz - 0.04, px, pz, [{ x: 0, z: 0 }], 0.6);
    if (n) assert.ok(Math.hypot(n.x - px, n.z - pz) < 0.0405, `at ${i}: ${Math.hypot(n.x - px, n.z - pz)}`);
  }
});

test('standing still, or with nobody near, nothing is pushed about', () => {
  assert.equal(slipPast(0, 2, 0, 2.04, [{ x: 0, z: 0 }], 0.6), null);
  assert.equal(slipPast(0, 0.3, 0, 0.34, [{ x: 0, z: 0, hidden: true }], 0.6), null);
  const n = slipPast(0, 0.5, 0, 0.5, [{ x: 0, z: 0 }], 0.6); // somebody came too near: a step back, no slide
  assert.ok(Math.abs(n.x) < 1e-9 && Math.abs(n.z - 0.6) < 1e-9);
});
