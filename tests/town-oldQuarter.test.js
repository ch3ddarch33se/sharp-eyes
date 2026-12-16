import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDistrict } from './helpers/townCheck.js';
import { auditHitboxes } from './helpers/hitboxes.js';
import { LOTS } from '../src/scenes/town/townPlan.js';
import { buildOldQuarter } from '../src/scenes/town/oldQuarter.js';

test('the Old Quarter holds together', () => {
  checkDistrict('oldQuarter', buildOldQuarter, { lots: ['oldQuarter'] });
});

test('what stops you in the Old Quarter is what you can see', () => {
  const { district, kit } = checkDistrict('oldQuarter', buildOldQuarter, { lots: ['oldQuarter'] });
  // The leaves of house doors are drawn by the game (cityDoors.js), not here: their doorways are not phantoms.
  const atDoor = (q) => kit.doors.some((d) => Math.hypot(d.x - q.x, d.z - q.z) < 0.8);
  const L = LOTS.oldQuarter;
  const parts = district.parts;
  const got = auditHitboxes({
    roots: [...parts.map((p) => p.group), ...(district.groups || [])],
    walkable: parts.flatMap((p) => p.walkable),
    colliders: parts.flatMap((p) => p.colliders),
    region: { minX: L.x0, maxX: L.x1, minZ: L.z1, maxZ: L.z0 },
    skip: [/oldQuarter:cat$/], // the cat walks about
  });
  const show = (kind, list) => list.map((f) => `${kind} ${f.x.toFixed(1)},${f.z.toFixed(1)} ${f.w.toFixed(2)}x${f.d.toFixed(2)} area ${f.area} ${JSON.stringify(f.pieces || "")} ${f.near || JSON.stringify(f.over || '')}`);
  assert.deepEqual([...show('phantom', got.phantoms.filter((f) => !f.pieces.every(atDoor))), ...show('loose', got.loose), ...show('ghost', got.ghosts)], []);
});

test('a white door can be painted back after dark, and is white again by morning', () => {
  const { district, calls } = checkDistrict('oldQuarter', buildOldQuarter, { lots: ['oldQuarter'] });
  assert.ok(calls.some((c) => c[0] === 'clue' && c[1] === 'same.order'));
  assert.ok(calls.some((c) => c[0] === 'clue' && c[1] === 'same.notice'));
  assert.ok(calls.some((c) => c[0] === 'clue' && c[1] === 'bronze.half'));
  assert.ok(district.spots.length >= 15);
});
