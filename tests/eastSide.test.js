import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCityKit, seededRandom } from '../src/scenes/props/cityKit.js';
import { buildEast, stepBall, windAt, YARD, schoolState, inSession } from '../src/scenes/props/eastSide.js';
import { createPractice, CHANGES, PICTURES, MAX_STARS, arrangePictures } from '../src/game/practice.js';
import { THING, WORLD_SIGNS } from '../src/data/world.js';

// The walkable ground buildBlocks (city.js) adds near the east end, copied here because
// city.js needs cityArt.js, which is not there yet.
const BLOCKS_EAST = [
  { minX: 0, maxX: 41.5, minZ: -29.55, maxZ: -24.45 }, // the south road
  { minX: 11.95, maxX: 41.5, minZ: -25, maxZ: -21.95 },
  { minX: 19.45, maxX: 41.5, minZ: -32.05, maxZ: -29 },
  { minX: 27.95, maxX: 38.05, minZ: -78.05, maxZ: -29 }, // the east avenue
  { minX: 36, maxX: 41.5, minZ: -39.05, maxZ: -29 },
  { minX: 0, maxX: 54.5, minZ: -75.55, maxZ: -70.45 }, // the north road
  { minX: 11.95, maxX: 54.5, minZ: -71, maxZ: -67.95 },
  { minX: 10, maxX: 54.5, minZ: -78.05, maxZ: -75 },
];

function build(io = {}) {
  const kit = createCityKit();
  const calls = [];
  const sound = new Proxy({}, { get: (_, k) => () => calls.push(String(k)) });
  const east = buildEast(kit, {
    things: THING,
    signs: WORLD_SIGNS,
    io: { say: (t, s) => calls.push(`say:${s}:${t}`), read: (item) => calls.push(`read:${item.title}`), sound, rng: seededRandom(3), ...io },
    rng: seededRandom(3),
  });
  return { kit, east, calls };
}

const overlaps = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
const within = (r, x, z) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;

// Flood fill on a 0.25 m grid over walkable ground, minus every solid grown by the player's radius.
function reachable(walkable, solids, starts) {
  const G = 0.25;
  const X0 = 30;
  const X1 = 70;
  const Z0 = -90;
  const Z1 = -10;
  const nx = Math.round((X1 - X0) / G);
  const nz = Math.round((Z1 - Z0) / G);
  const ok = new Uint8Array(nx * nz);
  const seen = new Uint8Array(nx * nz);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const x = X0 + (i + 0.5) * G;
      const z = Z0 + (j + 0.5) * G;
      if (!walkable.some((r) => within(r, x, z))) continue;
      if (solids.some((s) => x > s.minX - 0.3 && x < s.maxX + 0.3 && z > s.minZ - 0.3 && z < s.maxZ + 0.3)) continue;
      ok[i * nz + j] = 1;
    }
  }
  const queue = [];
  for (const [x, z] of starts) {
    const k = Math.floor((x - X0) / G) * nz + Math.floor((z - Z0) / G);
    assert.ok(ok[k], `start (${x}, ${z}) is walkable`);
    seen[k] = 1;
    queue.push(k);
  }
  while (queue.length) {
    const k = queue.pop();
    const i = Math.floor(k / nz);
    const j = k % nz;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const q = a * nz + b;
      if (ok[q] && !seen[q]) {
        seen[q] = 1;
        queue.push(q);
      }
    }
  }
  // Is some reached cell within `r` metres of (x, z)?
  return (x, z, r) => {
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        if (!seen[i * nz + j]) continue;
        if (Math.hypot(X0 + (i + 0.5) * G - x, Z0 + (j + 0.5) * G - z) <= r) return true;
      }
    }
    return false;
  };
}

test('the east end builds, and every part is a handful of draw calls', () => {
  const { east } = build();
  assert.equal(east.parts.length, 3);
  let total = 0;
  for (const part of east.parts) {
    let meshes = 0;
    part.group.traverse((o) => {
      if (o.isMesh) meshes++;
    });
    assert.ok(meshes < 30, `${part.name}: ${meshes} meshes`);
    total += meshes;
  }
  assert.ok(total < 70, `${total} meshes in all`);
  for (const k of ['practice', 'wall', 'schoolDoor', 'ball']) assert.ok(east.anchors[k] instanceof THREE.Vector3, k);
  for (const s of east.spots) {
    assert.ok(s.pos instanceof THREE.Vector3, s.id);
    assert.equal(typeof s.use, 'function');
    const label = typeof s.label === 'function' ? s.label() : s.label;
    assert.equal(typeof label, 'string');
  }
});

test('every anchor and spot can be reached on foot', () => {
  const { east } = build();
  const walk = [...BLOCKS_EAST, ...east.parts.flatMap((p) => p.walkable)];
  const solids = east.parts.flatMap((p) => p.colliders);
  const near = reachable(walk, solids, [[40, -27], [50, -73]]);
  const A = east.anchors;
  assert.ok(near(A.practice.x, A.practice.z, 1.0), 'practice hallway');
  assert.ok(near(A.schoolDoor.x, A.schoolDoor.z, 1.0), 'school door');
  assert.ok(near(A.ball.x, A.ball.z, 1.5), 'ball');
  assert.ok(near(A.wall.x, A.wall.z, 5), 'wall');
  for (const s of east.spots) assert.ok(near(s.pos.x, s.pos.z, (s.radius || 2.4) - 0.2), `spot ${s.id}`);
  // Both starting points join up: the yard and the wall are one walk apart.
  const fromYard = reachable(walk, solids, [[40, -27]]);
  assert.ok(fromYard(60, -73, 0.5), 'from the school to the wall');
});

test('nothing walkable is inside a solid wall', () => {
  const { east } = build();
  const walk = east.parts.flatMap((p) => p.walkable);
  for (const w of east.walls) for (const r of walk) assert.ok(!overlaps(w, r), `walk ${JSON.stringify(r)} in wall ${JSON.stringify(w)}`);
  // The graffito on the house wall keeps 2 m of clear ground in front of it.
  const clear = { minX: 40.6, maxX: 44.2, minZ: -39.5, maxZ: -37.5 };
  for (const s of east.parts.flatMap((p) => p.colliders)) assert.ok(!overlaps(s, clear), 'graffito clear');
});

test('practice: the first round is as it is, then at most one change', () => {
  const rng = seededRandom(11);
  const g = createPractice({ rng });
  assert.ok(g.view().every((s) => s.change === null));
  assert.equal(g.isSame(), true);
  for (let i = 0; i < 200; i++) {
    const v = g.view();
    const changed = v.filter((s) => s.change);
    if (g.eyes) assert.ok(v.every((s) => s.change === 'eye'));
    else {
      assert.ok(changed.length <= 1);
      for (const c of changed) assert.ok(CHANGES[c.pic].includes(c.change));
    }
    g.answer(rng() < 0.5);
  }
});

test('practice: right answers give stars, wrong ones take them all, five shows the eyes', () => {
  const g = createPractice({ rng: seededRandom(5) });
  let r;
  for (let i = 0; i < MAX_STARS - 1; i++) {
    r = g.answer(g.isSame());
    assert.equal(r.correct, true);
    assert.equal(r.stars, i + 1);
    assert.equal(r.outcome, 'right');
  }
  r = g.answer(g.isSame());
  assert.equal(r.outcome, 'five');
  assert.equal(g.eyes, true);
  assert.equal(g.isSame(), false, 'all eyes is different');
  r = g.answer(false);
  assert.equal(r.outcome, 'eyesRight');
  assert.equal(g.stars, 0);
  assert.equal(g.eyes, false);
  g.answer(g.isSame());
  r = g.answer(!g.isSame());
  assert.equal(r.correct, false);
  assert.equal(r.outcome, 'wrong');
  assert.equal(r.stars, 0);
});

test('practice: never four rounds alike in a row; every picture hangs', () => {
  const g = createPractice({ rng: () => 0.99 }); // a coin that always says "no change"
  const seen = [];
  for (let i = 0; i < 20; i++) {
    seen.push(g.isSame());
    g.answer(g.isSame());
    if (g.eyes) g.answer(false);
  }
  for (let i = 3; i < seen.length; i++) assert.ok(!(seen[i] && seen[i - 1] && seen[i - 2] && seen[i - 3]));
  const pics = arrangePictures(seededRandom(2));
  for (const p of PICTURES) assert.ok(pics.includes(p));
});

test('the buttons answer once, then wait for another walk through', () => {
  const { east, calls } = build();
  const same = east.spots.find((s) => s.id === 'practiceSame');
  assert.equal(same.label(), 'Press SAME');
  same.use();
  assert.ok(calls.includes('star'), 'first round is the same');
  assert.equal(same.label(), '');
  // Still looking at the pictures from the buttons: nothing changes yet.
  east.update(0.05, { pos: { x: 57, z: -14.6 }, yaw: Math.PI / 2 });
  assert.equal(east.debug.isArmed(), false);
  // Turn round (facing east), walk back to the start: armed again.
  east.update(0.05, { pos: { x: 57, z: -14.6 }, yaw: -Math.PI / 2 });
  east.update(0.05, { pos: { x: 49.5, z: -14.6 }, yaw: -Math.PI / 2 });
  assert.equal(east.debug.isArmed(), true);
});

test('the ball stays in the yard and never passes through the player', () => {
  const { east } = build();
  const B = east.debug.ballBounds;
  const ball = { x: 52, z: -26, vx: 0, vz: 0, r: 0.12 };
  const rnd = seededRandom(9);
  const p = { x: 50, z: -25, vx: 0, vz: 0 };
  const W = { minX: YARD.x0 + 0.45, maxX: YARD.x1 - 0.45, minZ: YARD.zN + 0.45, maxZ: YARD.zS - 0.45 };
  for (let i = 0; i < 6000; i++) {
    // The player chases the ball half the time, wanders otherwise; sometimes runs into the fence.
    const chase = rnd() < 0.6;
    const ax = chase ? ball.x - p.x : rnd() - 0.5;
    const az = chase ? ball.z - p.z : rnd() - 0.5;
    const l = Math.hypot(ax, az) || 1;
    const sp = rnd() < 0.5 ? 4.6 : 3;
    p.vx = (ax / l) * sp;
    p.vz = (az / l) * sp;
    p.x = Math.min(W.maxX, Math.max(W.minX, p.x + p.vx / 60));
    p.z = Math.min(W.maxZ, Math.max(W.minZ, p.z + p.vz / 60));
    stepBall(ball, 1 / 60, { bounds: B, obstacles: [], player: p });
    assert.ok(within(B, ball.x, ball.z), `ball left the yard at step ${i}`);
    assert.ok(Math.hypot(ball.x - p.x, ball.z - p.z) >= 0.42 - 1e-6, `ball inside the player at step ${i}`);
  }
  // A hard kick into the corner still stays in.
  Object.assign(ball, { x: 46, z: -36, vx: -40, vz: -40 });
  for (let i = 0; i < 120; i++) stepBall(ball, 1 / 60, { bounds: B });
  assert.ok(within(B, ball.x, ball.z));
});

test('walking into the ball kicks it; it slows and stops', () => {
  const { east, calls } = build();
  const b = east.debug.ball;
  Object.assign(b, { x: 52, z: -26, vx: 0, vz: 0 });
  for (let x = 51.2; x < 51.7; x += 0.07) east.update(1 / 60, { pos: { x, z: -26 }, yaw: -Math.PI / 2 }); // running east
  assert.ok(b.vx > 1, 'rolling east');
  assert.ok(calls.includes('kick'));
  for (let i = 0; i < 600; i++) east.update(1 / 60, { pos: { x: 45, z: -38 }, yaw: 0 });
  assert.equal(b.vx, 0);
  assert.equal(b.vz, 0);
  assert.ok(east.anchors.ball.distanceTo(new THREE.Vector3(b.x, b.r, b.z)) < 1e-9, 'the anchor follows the ball');
});

test('the wind rises toward the wall; the gap shows a view a day', () => {
  const { east, calls } = build();
  assert.equal(windAt(0, -10), 0);
  assert.ok(east.wind({ pos: { x: 61, z: -73 } }) > east.wind({ pos: { x: 50, z: -73 } }));
  assert.ok(east.wind({ pos: { x: 61, z: -73 } }) > 0.7);
  assert.ok(east.wind({ pos: { x: 50, z: -26 } }) < 0.2);
  east.reset({ day: 2 });
  east.spots.find((s) => s.id === 'gap').use();
  assert.ok(calls.some((c) => c.startsWith('read:THROUGH THE GAP')));
  // The tarpaulin moves without throwing.
  for (let i = 0; i < 5; i++) east.update(1 / 30, { pos: { x: 64, z: -73 }, yaw: -Math.PI / 2 });
  const door = east.spots.find((s) => s.id === 'schoolDoor');
  door.use();
  assert.ok(calls.includes('rattle'));
});

test('an odd player (NaN, null, far away) never breaks the ball or the hallway', () => {
  const { east } = build();
  const odd = [{ x: NaN, z: 3 }, null, undefined, { pos: { x: 1e9, z: -1e9 }, yaw: Infinity }, { position: { x: 50, z: -14.6 } }];
  for (const who of odd) {
    for (const dt of [0, 0.016, 0.05, NaN]) for (let i = 0; i < 50; i++) east.update(dt, who);
  }
  const b = east.debug.ball;
  assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z) && Number.isFinite(b.vx) && Number.isFinite(b.vz), 'the ball is somewhere');
});

test('no building footprint covers a spot or an anchor (they would be hidden)', () => {
  const { kit, east } = build();
  const SKIN = 0.3; // as throughBuilding in src/scenes/city.js
  const inBlock = (x, z) => kit.blocks.some((r) => x > r.minX + SKIN && x < r.maxX - SKIN && z > r.minZ + SKIN && z < r.maxZ - SKIN);
  for (const s of east.spots) assert.ok(!inBlock(s.pos.x, s.pos.z), `spot ${s.id}`);
  for (const [k, a] of Object.entries(east.anchors)) assert.ok(!inBlock(a.x, a.z), `anchor ${k}`);
});

test('the school keeps its hours: in at opening time, late after the bell, shut otherwise', () => {
  assert.equal(schoolState(7 * 60, 1), 'early');
  assert.equal(schoolState(8 * 60, 1), 'open');
  assert.equal(schoolState(10 * 60, 1), 'late');
  assert.equal(schoolState(13 * 60, 1), 'closed');
  assert.equal(schoolState(15 * 60, 1), 'after');
  assert.equal(schoolState(8 * 60, 6), 'weekend', 'Saturday');
  assert.equal(inSession(10 * 60, 2), true);
  assert.equal(inSession(19 * 60, 2), false);
  let now = 8 * 60;
  const duties = [];
  const { east, calls } = build({ minutes: () => now, day: () => 1, duty: (w) => duties.push(w) });
  const door = east.spots.find((s) => s.id === 'schoolDoor');
  assert.equal(door.label(), 'Go in to school');
  door.use();
  assert.deepEqual(duties, ['school']);
  now = 9.5 * 60;
  assert.equal(door.label(), 'Go in late');
  now = 16 * 60;
  assert.equal(door.label(), 'Try the door');
  door.use();
  assert.equal(duties.length, 1, 'shut after school');
  assert.ok(calls.some((c) => c.startsWith('say::Locked.')));
  // The lights and the bicycles follow the clock.
  east.update(0.1, { x: 50, z: -26 });
  const lit = east.parts[0].group.getObjectByName('schoolLit');
  assert.equal(lit.visible, false);
  now = 10 * 60;
  east.update(0.1, { x: 50, z: -26 });
  assert.equal(lit.visible, true);
  assert.ok(east.spots.find((s) => s.id === 'timetable'));
});

test('under the wall: boarded by day; after dark, look, then crawl under', () => {
  let now = 12 * 60;
  const left = [];
  const { east, calls } = build({ minutes: () => now, leave: (w) => left.push(w) });
  const under = east.spots.find((s) => s.id === 'underWall');
  assert.equal(under.low, true, 'only for somebody crawling');
  assert.ok(under.pos.y < 0.45);
  under.use();
  under.use();
  assert.equal(left.length, 0, 'never by day');
  assert.ok(calls.includes('read:UNDER THE TARPAULIN'));
  assert.equal(under.label(), 'Look under the tarpaulin');
  now = 21 * 60;
  for (let i = 0; i < 30; i++) east.update(0.1, { x: 64, z: -73, yaw: -Math.PI / 2 });
  assert.equal(east.parts[2].group.getObjectByName('wallTies').visible, false, 'untied');
  under.use();
  assert.equal(under.label(), 'Crawl under');
  under.use();
  assert.deepEqual(left, ['under']);
  // Morning again: tied down, and you have to look again.
  now = 9 * 60;
  east.update(0.1, { x: 64, z: -73 });
  assert.equal(under.label(), 'Look under the tarpaulin');
});
