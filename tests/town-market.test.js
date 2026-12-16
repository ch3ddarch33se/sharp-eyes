import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDistrict } from './helpers/townCheck.js';
import { auditHitboxes } from './helpers/hitboxes.js';
import { buildMarket } from '../src/scenes/town/market.js';
import { LOTS } from '../src/scenes/town/townPlan.js';

test('the market holds together', () => {
  checkDistrict('market', buildMarket, { lots: ['market'] });
});

test('what blocks the player in the market is what the player sees', () => {
  const { district: d } = checkDistrict('market', buildMarket, { lots: ['market'] });
  const L = LOTS.market;
  const got = auditHitboxes({
    roots: d.parts.map((p) => p.group),
    walkable: d.parts.flatMap((p) => p.walkable),
    colliders: d.parts.flatMap((p) => p.colliders),
    region: { minX: L.x0, maxX: L.x1, minZ: L.z1, maxZ: L.z0 },
  });
  // The houses from tools.house leave 0.2 m2 at the doorway recess: the kit's, not the market's.
  const house = (f) => f.collider && (f.collider.maxX - f.collider.minX) * (f.collider.maxZ - f.collider.minZ) >= 20 && f.area <= 0.25;
  const big = (list) => (list || []).filter((f) => f.area > 0.05 && !house(f));
  const report = JSON.stringify({ phantom: big(got.phantoms), ghost: big(got.ghosts), wall: big(got.walls) }, null, 1);
  assert.equal(big(got.phantoms).length + big(got.ghosts).length + big(got.walls).length, 0, report);
});

test('the dusty cup gives Mr. Okafor\'s number, and the clocks agree on Thursday evening', () => {
  const { district: d, calls } = checkDistrict('market', buildMarket, { lots: ['market'] });
  assert.ok(calls.some((c) => c[0] === 'number' && c[1] === '2217'));
  const mesh = d.parts[0].group.children.find((o) => o.material?.map && o.geometry.parameters?.width === 2.4);
  const before = mesh.material.map;
  d.update(0.1, { x: 0, z: 40, speed: 0 }, { minutes: 1100, day: 4 });
  assert.notEqual(mesh.material.map, before);
  d.update(0.1, { x: 0, z: 40, speed: 0 }, { minutes: 1100, day: 5 });
  assert.equal(mesh.material.map, before);
});
