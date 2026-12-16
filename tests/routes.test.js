import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRoutes } from '../src/game/routes.js';
import { cityRoutes } from '../src/scenes/props/cityRoutes.js';
import { createMover } from '../src/engine/collision.js';

const hasArt = existsSync(fileURLToPath(new URL('../src/scenes/props/cityArt.js', import.meta.url)));

test('createRoutes: shortest path, neighbours, nearest point', () => {
  const r = createRoutes({
    nodes: { a: { x: 0, z: 0 }, b: { x: 10, z: 0 }, c: { x: 10, z: 10 }, d: { x: 0, z: 10 }, lone: { x: 50, z: 50 } },
    edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['a', 'd'], ['a', 'nowhere'], ['a', 'b']],
  });
  assert.equal(r.edges.length, 4);
  assert.deepEqual(r.neighbours('a').sort(), ['b', 'd']);
  assert.deepEqual(r.path('a', 'b'), ['a', 'b']);
  assert.equal(r.path('a', 'c').length, 3);
  assert.deepEqual(r.path('a', 'a'), ['a']);
  assert.deepEqual(r.path('a', 'lone'), []);
  assert.deepEqual(r.path('a', 'missing'), []);
  assert.equal(r.near(9, 1), 'b');
  assert.equal(r.near(49, 49), 'lone');
});

test('cityRoutes: big enough, all joined up, sane path lengths', () => {
  const r = cityRoutes();
  const ids = Object.keys(r.nodes);
  assert.ok(ids.length >= 60, `${ids.length} points`);
  for (const id of ids) {
    const n = r.nodes[id];
    assert.ok(Number.isFinite(n.x) && Number.isFinite(n.z), id);
  }
  // Every point reaches every other: one search from the first point reaches all.
  const seen = new Set([ids[0]]);
  const todo = [ids[0]];
  while (todo.length) for (const n of r.neighbours(todo.pop())) if (!seen.has(n)) seen.add(n), todo.push(n);
  assert.equal(seen.size, ids.length, `cut off: ${ids.filter((i) => !seen.has(i)).join(', ')}`);
  // A path is never shorter than the straight line, and never absurdly longer, for every pair.
  // (Home street is shut at its south end, so the side street behind it is a long way round.)
  for (const a of ids) {
    for (const b of ids) {
      if (a >= b) continue;
      const p = r.path(a, b);
      assert.ok(p.length >= 2, `${a} -> ${b}`);
      const len = r.length(p);
      const straight = Math.hypot(r.nodes[a].x - r.nodes[b].x, r.nodes[a].z - r.nodes[b].z);
      assert.ok(len >= straight - 1e-6 && len <= straight * 4 + 60, `${a} -> ${b}: ${len.toFixed(1)} m for ${straight.toFixed(1)} m`);
    }
  }
  // Home to the entrance is the walk you would take: straight up the middle.
  const walk = r.path(r.near(0, 0), r.near(0, -80));
  assert.ok(r.length(walk) < 95, `home to entrance ${r.length(walk)}`);
  // Everybody's places are on the net.
  for (const id of ['door.school', 'door.work', 'door.station', 'wall.site', 'door.students', 'door.adults', 'sq.kiosk']) assert.ok(r.nodes[id], id);
});

test('cityRoutes keeps clear of the class, the statue, the kiosk and the benches', () => {
  const r = cityRoutes();
  const keepOut = [
    { minX: -7, maxX: -2, minZ: -39, maxZ: -35 }, // the class of second graders
    { minX: -5.45, maxX: -3.55, minZ: -41.95, maxZ: -40.05 },
    { minX: 6.75, maxX: 7.25, minZ: -38.55, maxZ: -37.45 },
    ...[-8.5, 5.5, 8.5].map((x) => ({ minX: x - 0.95, maxX: x + 0.95, minZ: -47.3, maxZ: -46.72 })),
  ];
  for (const [a, b] of r.edges) {
    const A = r.nodes[a];
    const B = r.nodes[b];
    const n = Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / 0.25);
    for (let i = 0; i <= n; i++) {
      const x = A.x + ((B.x - A.x) * i) / n;
      const z = A.z + ((B.z - A.z) * i) / n;
      for (const k of keepOut) {
        const dx = x - Math.max(k.minX, Math.min(k.maxX, x));
        const dz = z - Math.max(k.minZ, Math.min(k.maxZ, z));
        assert.ok(dx * dx + dz * dz >= 0.09, `${a} -> ${b} passes too close at ${x.toFixed(2)}, ${z.toFixed(2)}`);
      }
    }
  }
});

test('every footpath is ground the player may stand on', { skip: hasArt ? false : 'src/scenes/props/cityArt.js is not there yet' }, async () => {
  const { createCityKit } = await import('../src/scenes/props/cityKit.js');
  const { buildCentre, buildBlocks } = await import('../src/scenes/props/city.js');
  const { buildEast } = await import('../src/scenes/props/eastSide.js');
  const { buildWest } = await import('../src/scenes/props/westSide.js');
  const kit = createCityKit();
  // The school, the station, the processing building and the wall are out on the east and west sides.
  const parts = [buildCentre(kit, {}).part, ...buildBlocks(kit, {}).parts, ...buildEast(kit, {}).parts, ...buildWest(kit, {}).parts];
  const { createTown } = await import('../src/scenes/town/town.js');
  parts.push(...createTown(kit, { io: {}, rng: () => 0.5 }).parts);
  const walkable = parts.flatMap((p) => p.walkable || []);
  const colliders = parts.flatMap((p) => p.colliders || []);
  assert.ok(walkable.length > 0, 'no walkable ground found');
  const mover = createMover({ walkable, colliders, radius: 0.3 });
  const r = cityRoutes();
  const bad = [];
  for (const [a, b] of r.edges) {
    const A = r.nodes[a];
    const B = r.nodes[b];
    const n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / 0.25));
    for (let i = 0; i <= n; i++) {
      const x = A.x + ((B.x - A.x) * i) / n;
      const z = A.z + ((B.z - A.z) * i) / n;
      if (!mover.allowed(x, z)) {
        bad.push(`${a} -> ${b} at ${x.toFixed(2)}, ${z.toFixed(2)}`);
        break;
      }
    }
  }
  assert.deepEqual(bad, []);
});
