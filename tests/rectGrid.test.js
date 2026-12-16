import test from 'node:test';
import assert from 'node:assert/strict';
import { createRectGrid } from '../src/engine/rectGrid.js';
import { createMover } from '../src/engine/collision.js';

// Deterministic random numbers.
function rand(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rect = (r, size) => {
  const x = r() * 200 - 100;
  const z = r() * 200 - 100;
  return { minX: x, maxX: x + r() * size, minZ: z, maxZ: z + r() * size };
};

test('the grid finds everything that touches a place, in order', () => {
  const r = rand(3);
  const rects = Array.from({ length: 900 }, () => rect(r, 14));
  const grid = createRectGrid(rects, 8);
  for (let i = 0; i < 600; i++) {
    const x = r() * 220 - 110;
    const z = r() * 220 - 110;
    const touching = rects.filter((q) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ);
    const at = grid.at(x, z);
    for (const q of touching) assert.ok(at.includes(q));
    const near = grid.near(x - 2, x + 2, z - 2, z + 2);
    const wanted = rects.filter((q) => q.maxX >= x - 2 && q.minX <= x + 2 && q.maxZ >= z - 2 && q.minZ <= z + 2);
    for (const q of wanted) assert.ok(near.includes(q));
    assert.deepEqual(near.map((q) => rects.indexOf(q)), near.map((q) => rects.indexOf(q)).sort((a, b) => a - b));
    assert.equal(new Set(near).size, near.length);
  }
});

test('a door that is open when the grid is made is there again once it is shut', () => {
  const shut = { minX: -1, maxX: 1, minZ: -0.1, maxZ: 0.1 };
  const door = { minX: 1e6, maxX: 1e6, minZ: 1e6, maxZ: 1e6 };
  const m = createMover({ walkable: [{ minX: -5, maxX: 5, minZ: -5, maxZ: 5 }], colliders: [door], radius: 0.3 });
  assert.ok(m.constrain(0, -2, 0, 2).z < -1.9);
  Object.assign(door, shut);
  assert.ok(m.constrain(0, -2, 0, 2).z > 0.35);
  Object.assign(door, { minX: 1e6, maxX: 1e6, minZ: 1e6, maxZ: 1e6 });
  assert.ok(m.constrain(0, -2, 0, 2).z < -1.9);
});

test('walking with the grid is walking without it', () => {
  // The same rules, looking at everything: what collision.js did before.
  const r = rand(11);
  const clampTo = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const R = 0.3;
  const walkable = Array.from({ length: 160 }, () => rect(r, 40));
  const colliders = Array.from({ length: 300 }, () => rect(r, 3));
  const m = createMover({ walkable, colliders, radius: R });
  const free = (x, z) =>
    walkable.some((q) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ) &&
    !colliders.some((c) => (x - clampTo(x, c.minX, c.maxX)) ** 2 + (z - clampTo(z, c.minZ, c.maxZ)) ** 2 < R * R - 1e-9);
  let walked = 0;
  for (let i = 0; i < 4000; i++) {
    const x = r() * 200 - 100;
    const z = r() * 200 - 100;
    assert.equal(m.allowed(x, z), free(x, z), `${x}, ${z}`);
    if (!free(x, z)) continue;
    const to = m.constrain(x + r() * 2 - 1, z + r() * 2 - 1, x, z);
    assert.ok(free(to.x, to.z) || (Math.abs(to.x - x) < 1e-6 && Math.abs(to.z - z) < 1e-6));
    walked += 1;
  }
  assert.ok(walked > 500);
});

test('a thing that is moved somewhere else stops you there, and no longer where it was', () => {
  const walkable = [{ minX: -20, maxX: 20, minZ: -20, maxZ: 20 }];
  const box = { minX: 15, maxX: 15, minZ: 15, maxZ: 15 };
  const crowd = Array.from({ length: 900 }, (_, i) => ({ minX: 30 + i, maxX: 30.5 + i, minZ: 0, maxZ: 1 }));
  for (const others of [[], crowd]) {
    const m = createMover({ walkable, colliders: [...others, box], radius: 0.3 });
    assert.ok(m.constrain(-8, -8.4, -8, -6).z < -8.3);
    Object.assign(box, { minX: -9, maxX: -7, minZ: -8, maxZ: -7 });
    assert.ok(m.constrain(-8, -8.4, -8, -6).z > -6.8, 'it stands there now');
    assert.equal(m.allowed(-8, -7.5), false);
    Object.assign(box, { minX: 2, maxX: 4, minZ: 2, maxZ: 4 });
    assert.ok(m.constrain(-8, -8.4, -8, -6).z < -8.3, 'and has gone again');
    assert.equal(m.allowed(3, 3), false);
    Object.assign(box, { minX: 15, maxX: 15, minZ: 15, maxZ: 15 });
  }
});

test('more can be added to the list later', () => {
  const rects = [{ minX: 0, maxX: 1, minZ: 0, maxZ: 1 }];
  const grid = createRectGrid(rects, 4);
  rects.push({ minX: 10, maxX: 11, minZ: 10, maxZ: 11 });
  grid.refresh();
  assert.deepEqual(grid.near(9, 12, 9, 12), [rects[1]]);
  assert.deepEqual(grid.near(0, 1, 0, 1), [rects[0]]);
});
