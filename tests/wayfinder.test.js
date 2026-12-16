import test from 'node:test';
import assert from 'node:assert/strict';
import { createWayfinder } from '../src/engine/wayfinder.js';
import { createMover } from '../src/engine/collision.js';

const FIELD = [{ minX: -20, maxX: 20, minZ: -20, maxZ: 20 }];
const finder = (colliders, walkable = FIELD) => createWayfinder({ open: createMover({ walkable, colliders, radius: 0.3 }).allowed });

// Walks the whole way and checks every bit of it.
function walk(way, ax, az, bx, bz) {
  const turns = way.path(ax, az, bx, bz);
  assert.ok(turns, 'there is a way');
  let at = { x: ax, z: az };
  let metres = 0;
  for (const p of turns) {
    assert.ok(way.straight(at.x, at.z, p.x, p.z), `open from ${JSON.stringify(at)} to ${JSON.stringify(p)}`);
    metres += Math.hypot(p.x - at.x, p.z - at.z);
    at = p;
  }
  return { turns, at, metres };
}

test('open ground: straight there', () => {
  const way = finder([]);
  assert.equal(way.straight(-5, 0, 5, 0), true);
  const { turns, at, metres } = walk(way, -5, 0.1, 5, 0.1);
  assert.equal(turns.length, 1);
  assert.ok(Math.hypot(at.x - 5, at.z - 0.1) < 0.4);
  assert.ok(metres < 10.5);
});

test('round a building, by the shorter side, without touching it', () => {
  const way = finder([{ minX: -2, maxX: 2, minZ: -8, maxZ: 3 }]);
  assert.equal(way.straight(-5, 0, 5, 0), false);
  const { turns, at, metres } = walk(way, -5, 0, 5, 0);
  assert.ok(turns.length >= 2 && turns.length <= 5, `${turns.length} turns`);
  assert.ok(Math.max(...turns.map((p) => p.z)) > 3.2, 'round the near end');
  assert.ok(Math.hypot(at.x - 5, at.z) < 0.4);
  assert.ok(metres < 14, `${metres.toFixed(1)} m`); // 13.1 is the least there is
});

test('through the gap in a wall, into a yard', () => {
  const way = finder([
    { minX: 0, maxX: 0.2, minZ: -20, maxZ: 5 },
    { minX: 0, maxX: 0.2, minZ: 6.4, maxZ: 20 },
  ]);
  const { turns } = walk(way, -6, -6, 6, -6);
  assert.ok(turns.some((p) => p.z > 5 && p.z < 6.4 && Math.abs(p.x) < 1.5), 'through the gap');
});

test('no way at all: null, and it does not look for ever', () => {
  const box = [
    { minX: 3, maxX: 3.2, minZ: -2, maxZ: 2 },
    { minX: 6, maxX: 6.2, minZ: -2, maxZ: 2 },
    { minX: 3, maxX: 6.2, minZ: -2.2, maxZ: -2 },
    { minX: 3, maxX: 6.2, minZ: 2, maxZ: 2.2 },
  ];
  assert.equal(finder(box).path(-5, 0, 4.6, 0), null);
  assert.equal(finder([], [{ minX: 0, maxX: 1, minZ: 0, maxZ: 1 }]).path(0.5, 0.5, 90, 90), null, 'nowhere to stand there');
  const t0 = performance.now();
  finder(box, [{ minX: -400, maxX: 400, minZ: -400, maxZ: 400 }]).path(-5, 0, 4.6, 0);
  assert.ok(performance.now() - t0 < 400);
});

test('somebody who sits, or leans on a wall, can still be walked up to', () => {
  const bench = { minX: 4, maxX: 5, minZ: -0.3, maxZ: 0.3 };
  const way = finder([bench]);
  const { at } = walk(way, -4, 0, 4.5, 0);
  assert.ok(Math.hypot(at.x - 4.5, at.z) < 1.2, 'close enough to speak to');
  // `short` leaves out the last bit of the line: the seat itself.
  assert.equal(way.straight(4.5, 1.1, 4.5, 0), false);
  assert.equal(way.straight(4.5, 1.1, 4.5, 0, 0.65), true);
});

test('each square of ground is only looked at once', () => {
  let looks = 0;
  const way = createWayfinder({
    open: () => {
      looks += 1;
      return true;
    },
  });
  way.path(0, 0, 8, 3);
  const first = looks;
  way.path(0, 0, 8, 3);
  assert.ok(looks - first < first / 2, `${first} looks, then ${looks - first}`);
});
