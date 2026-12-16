import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDistrict } from './helpers/townCheck.js';
import { auditHitboxes } from './helpers/hitboxes.js';
import { buildHospital } from '../src/scenes/town/hospital.js';
import { buildServiceYard } from '../src/scenes/town/nightDoor.js';
import { LOTS } from '../src/scenes/town/townPlan.js';

// The pavements round a plot (the lead's), so that its open edges are not walls.
const round = (l) => [
  { minX: l.x0 - 2.5, maxX: l.x1 + 2.5, minZ: l.z0, maxZ: l.z0 + 2.5 },
  { minX: l.x0 - 2.5, maxX: l.x1 + 2.5, minZ: l.z1 - 2.5, maxZ: l.z1 },
  { minX: l.x0 - 2.5, maxX: l.x0, minZ: l.z1 - 2.5, maxZ: l.z0 + 2.5 },
  { minX: l.x1, maxX: l.x1 + 2.5, minZ: l.z1 - 2.5, maxZ: l.z0 + 2.5 },
];
const audit = (r, lot, sides = round(lot)) => {
  const parts = r.district.parts;
  const got = auditHitboxes({ roots: parts.map((p) => p.group), walkable: [...parts.flatMap((p) => p.walkable), ...sides], colliders: parts.flatMap((p) => p.colliders), region: { minX: lot.x0, maxX: lot.x1, minZ: lot.z1, maxZ: lot.z0 } });
  const big = (list, a) => list.filter((f) => f.area > a).map((f) => `${f.x.toFixed(2)},${f.z.toFixed(2)} ${f.w.toFixed(2)}x${f.d.toFixed(2)} ${f.near || ''}`);
  return { phantoms: big(got.phantoms, 0.02), ghosts: big(got.ghosts, 0.02), walls: big(got.walls, 0.05), loose: (got.loose || []).map((l) => `${l.x},${l.z} ${l.w}x${l.d} ${JSON.stringify(l.over)}`) };
};

test('the old hospital holds together', () => {
  const r = checkDistrict('hospital', buildHospital, { lots: ['hospital'] });
  console.log('# hospital', r.triangles, 'triangles', r.meshes, 'meshes', r.spots, 'spots');
  const a = audit(r, LOTS.hospital);
  console.log('# hospital audit', JSON.stringify(a));
  assert.deepEqual([a.phantoms, a.ghosts, a.walls, a.loose], [[], [], [], []]);
});

test('the service yard holds together', () => {
  const r = checkDistrict('serviceYard', buildServiceYard, { lots: ['serviceYard'] });
  console.log('# yard', r.triangles, 'triangles', r.meshes, 'meshes', r.spots, 'spots');
  const L = LOTS.serviceYard;
  // Only the road side is open; behind it is the entrance block, at the ends its neighbours.
  const a = audit(r, L, [round(L)[1]]);
  console.log('# yard audit', JSON.stringify(a));
  assert.deepEqual([a.phantoms, a.ghosts, a.walls, a.loose], [[], [], [], []]);
});
