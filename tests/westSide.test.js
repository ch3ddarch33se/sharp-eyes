import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCityKit } from '../src/scenes/props/cityKit.js';
import { buildWest } from '../src/scenes/props/westSide.js';
import { THING, WORLD_SIGNS } from '../src/data/world.js';

// The walkable ground buildBlocks (src/scenes/props/city.js) lays down near the west end,
// copied here so this test does not depend on the rest of the city being built.
const BLOCKS_WEST = [
  { minX: -41.5, maxX: 0, minZ: -29.55, maxZ: -24.45 }, // the south road
  { minX: -41.5, maxX: -11.95, minZ: -25, maxZ: -21.95 }, // its south pavement
  { minX: -41.5, maxX: -19.45, minZ: -32.05, maxZ: -29 }, // its north pavement
  { minX: -38.05, maxX: -27.95, minZ: -78.05, maxZ: -29 }, // the west avenue
  { minX: -41.5, maxX: -36, minZ: -39.05, maxZ: -29 }, // the open ground beside it
  { minX: -47, maxX: 0, minZ: -75.55, maxZ: -70.45 }, // the north road
  { minX: -47, maxX: -27.5, minZ: -71, maxZ: -67.95 }, // its south pavement
  { minX: -47, maxX: -10, minZ: -78.05, maxZ: -75 }, // its north pavement
];
const RADIUS = 0.3;

function makeIo() {
  const said = [];
  const played = [];
  const sound = new Proxy({}, { get: (_, k) => () => played.push(k) });
  return { said, played, io: { say: (t) => said.push(t), sound, rng: Math.random } };
}

function build(seed = 1) {
  const kit = createCityKit();
  let s = seed;
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const { io, said, played } = makeIo();
  const west = buildWest(kit, { things: THING, signs: WORLD_SIGNS, io, rng });
  return { kit, west, said, played };
}

function world(west) {
  const walkable = [...BLOCKS_WEST, ...west.parts.flatMap((p) => p.walkable)];
  const colliders = west.parts.flatMap((p) => p.colliders);
  const inside = (r, x, z, pad = 0) => x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad;
  const ok = (x, z) => walkable.some((r) => inside(r, x, z)) && !colliders.some((r) => inside(r, x, z, RADIUS));
  return { ok };
}

// Every cell of a 0.25 m grid the player can reach on foot from the start points.
function reachable(ok, starts) {
  const S = 0.25;
  const key = (i, j) => `${i},${j}`;
  const seen = new Set();
  const queue = [];
  for (const [x, z] of starts) {
    const i = Math.round(x / S);
    const j = Math.round(z / S);
    assert.ok(ok(i * S, j * S), `start ${x}, ${z} is walkable`);
    seen.add(key(i, j));
    queue.push([i, j]);
  }
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      const k = key(ni, nj);
      if (seen.has(k) || ni < -480 || ni > 40 || nj < -440 || nj > 40) continue;
      if (!ok(ni * S, nj * S)) continue;
      seen.add(k);
      queue.push([ni, nj]);
    }
  }
  const cells = [...seen].map((k) => k.split(',').map((n) => Number(n) * S));
  return (x, z, r) => cells.some(([cx, cz]) => Math.hypot(cx - x, cz - z) <= r);
}

test('the west end builds, with every part finished and every anchor a point', () => {
  const { west } = build();
  assert.equal(west.parts.length, 3);
  for (const p of west.parts) assert.ok(p.group.children.length > 0, p.name);
  for (const k of ['station', 'missing', 'processing', 'fence']) {
    const a = west.anchors[k];
    assert.ok(a instanceof THREE.Vector3, k);
    assert.ok(a.y > 0.8 && a.y < 4.5, `${k} is near eye height`);
  }
  for (const s of west.spots) {
    assert.ok(s.id && s.pos instanceof THREE.Vector3 && typeof s.use === 'function', s.id);
    const label = typeof s.label === 'function' ? s.label() : s.label;
    assert.ok(typeof label === 'string' && label.length > 0, `${s.id} has a label`);
  }
});

test('every anchor and spot can be reached on foot', () => {
  const { west } = build();
  const { ok } = world(west);
  const near = reachable(ok, [[-40, -27], [-45, -73], [-29, -60]]);
  for (const [k, a] of Object.entries(west.anchors)) assert.ok(near(a.x, a.z, 2.4), `anchor ${k}`);
  for (const s of west.spots) assert.ok(near(s.pos.x, s.pos.z, (s.radius ?? 2.4) - 0.2), `spot ${s.id}`);
});

test('a straight walk from the forecourt through the arch reaches the shutter', () => {
  const { west } = build();
  const { ok } = world(west);
  for (let x = -42; x >= -77.5; x -= 0.05) assert.ok(ok(x, -27), `blocked at x ${x.toFixed(2)}`);
});

test('the sound layers stay in range and never go NaN', () => {
  const { west } = build();
  for (let x = -110; x <= 20; x += 2.5) {
    for (let z = -120; z <= 10; z += 2.5) {
      const l = west.layers(new THREE.Vector3(x, 1.6, z));
      for (const v of [l.hum, l.station]) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `${x}, ${z}`);
    }
  }
  for (const odd of [null, undefined, {}, { x: NaN, z: 3 }, { position: { x: -60, z: -27 } }]) {
    const l = west.layers(odd);
    assert.ok(Number.isFinite(l.hum) && Number.isFinite(l.station));
  }
  assert.ok(west.layers({ x: -77, z: -27 }).station > west.layers({ x: -45, z: -27 }).station, 'louder at the shutter');
  assert.ok(west.layers({ x: -50, z: -75 }).hum > west.layers({ x: -10, z: -75 }).hum, 'hum louder near the building');
});

test('spots answer, things move, and a new day changes the station', () => {
  const { west, said, played } = build(7);
  const player = new THREE.Vector3(-76, 1.6, -27);
  for (let round = 0; round < 6; round++) {
    for (const s of west.spots) {
      if (s.enabled && !s.enabled()) continue;
      const label = typeof s.label === 'function' ? s.label() : s.label;
      if (label) s.use();
    }
    for (let i = 0; i < 120; i++) west.update(1 / 20, player);
  }
  assert.ok(said.length >= 30, 'captions were shown');
  assert.ok(said.every((t) => typeof t === 'string' && t.length > 0));
  assert.ok(played.includes('knock'));
  west.update(NaN, undefined);
  west.update(0.016, null);
  const chairX = () => west.parts[0].group.getObjectByName('corridorChair').position.x;
  west.reset({ day: 1 });
  const d1 = chairX();
  west.reset({ day: 3 });
  assert.ok(chairX() < d1, 'the chair is closer to the shutter');
  west.reset({});
});

test('the whole west end is fewer than 30 draw calls', () => {
  const { west } = build();
  let meshes = 0;
  for (const p of west.parts) p.group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes < 30, `${meshes} draw calls`);
});

// The city hides a spot when a building footprint lies between the eye and it, so a footprint
// laid over the ticket hall and the corridor would make the shutter and the window unusable.
test('no building footprint covers a spot, an anchor, or the walk to them', () => {
  const { kit, west } = build();
  const SKIN = 0.3; // as throughBuilding in src/scenes/city.js
  const inBlock = (x, z) => kit.blocks.some((r) => x > r.minX + SKIN && x < r.maxX - SKIN && z > r.minZ + SKIN && z < r.maxZ - SKIN);
  for (const s of west.spots) assert.ok(!inBlock(s.pos.x, s.pos.z), `spot ${s.id}`);
  for (const [k, a] of Object.entries(west.anchors)) assert.ok(!inBlock(a.x, a.z), `anchor ${k}`);
  for (let x = -42; x >= -77.5; x -= 0.25) assert.ok(!inBlock(x, -27), `the arch line at x ${x}`);
});
