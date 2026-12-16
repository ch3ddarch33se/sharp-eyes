import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDistrict } from './helpers/townCheck.js';
import { auditHitboxes } from './helpers/hitboxes.js';
import { LOTS } from '../src/scenes/town/townPlan.js';
import { buildNewRows } from '../src/scenes/town/newRows.js';

// The pavements round a plot belong to the lead: stand-ins for them, so that the edge of our ground
// at the lot's edge is not taken for an edge at nothing.
function ring(l, w = 3) {
  return [
    { minX: l.x0 - w, maxX: l.x1 + w, minZ: l.z0, maxZ: l.z0 + w },
    { minX: l.x0 - w, maxX: l.x1 + w, minZ: l.z1 - w, maxZ: l.z1 },
    { minX: l.x0 - w, maxX: l.x0, minZ: l.z1 - w, maxZ: l.z0 + w },
    { minX: l.x1, maxX: l.x1 + w, minZ: l.z1 - w, maxZ: l.z0 + w },
  ];
}
function audit(got, lot) {
  const parts = got.district.parts;
  const r = auditHitboxes({
    roots: parts.map((p) => p.group),
    walkable: [...parts.flatMap((p) => p.walkable), ...ring(lot)],
    colliders: parts.flatMap((p) => p.colliders),
    region: { minX: lot.x0, maxX: lot.x1, minZ: lot.z1, maxZ: lot.z0 },
  });
  const say = (list) => list.map((f) => `(${f.x}, ${f.z}) ${f.w}x${f.d} near ${f.near || ''}`).join('; ');
  return { r, say };
}

test('New Rows holds together', () => {
  const got = checkDistrict('newRows', buildNewRows, { lots: ['newRows'] });
  console.log(`# newRows: ${got.triangles} triangles, ${got.meshes} meshes, ${got.spots} spots`);
  const { r, say } = audit(got, LOTS.newRows);
  assert.deepEqual(say(r.phantoms), '', 'phantoms');
  assert.deepEqual(say(r.ghosts), '', 'ghosts');
  assert.deepEqual(say(r.walls), '', 'walls');
});

test('New Rows: every door answers the same; the count is flagged in the evening', () => {
  const got = checkDistrict('newRows', buildNewRows, { lots: ['newRows'] });
  const says = got.calls.filter((c) => c[0] === 'say' && /We have everything we need/.test(c[1]));
  assert.ok(says.length > 20);
  const plain = says.filter((c) => c[1] === 'Thank you. We have everything we need.');
  assert.ok(plain.length >= says.length - 1, 'one door, once, says something else');
  const d = got.district;
  d.reset({ day: 4, minutes: 20 * 60 });
  d.update(0.1, { x: -72, z: -144.4, yaw: 0 }, { minutes: 20 * 60, day: 4 });
  const lit = got.calls.filter((c) => c[0] === 'flag' && c[1] === 'rows:lit').pop();
  assert.ok(lit && lit[2] >= 5 && lit[2] <= 13, `lit: ${lit}`);
  assert.equal(d.spots.filter((s) => s.id.startsWith('newRows:door:')).length, 28);
});

import { buildStones } from '../src/scenes/town/stones.js';

test('the stones hold together', () => {
  const got = checkDistrict('stones', buildStones, { lots: ['stones'] });
  console.log(`# stones: ${got.triangles} triangles, ${got.meshes} meshes, ${got.spots} spots`);
  const { r, say } = audit(got, LOTS.stones);
  assert.deepEqual(say(r.phantoms), '', 'phantoms');
  assert.deepEqual(say(r.ghosts), '', 'ghosts');
  assert.deepEqual(say(r.walls), '', 'walls');
});

test('the stones: one more each week; chalk is gone by morning and a flower lies there', () => {
  const got = checkDistrict('stones', buildStones, { lots: ['stones'] });
  const d = got.district;
  d.reset({ day: 1, minutes: 480 });
  assert.equal(d.count, 61);
  d.reset({ day: 8, minutes: 480 });
  assert.equal(d.count, 62);
  const chalkMesh = d.groups.find((g) => g.name === 'stones:chalk');
  const single = d.groups.find((g) => g.name === 'stones:flowers1');
  const spot = d.spots.find((s) => s.id === 'stones:stone');
  // Next to the first stone of the second block, nearest the gate.
  d.update(0.1, { x: 43, z: -124.5 }, { minutes: 600, day: 8 });
  const calls = got.calls;
  const before = calls.length;
  assert.ok(spot.pos.x > 43 && spot.pos.x < 44.1);
  // Nothing written without chalk: the fake bag is empty, so it is looked at.
  spot.use();
  assert.equal(calls[before][0], 'say');
  assert.equal(chalkMesh.visible, false);
  d.reset({ day: 9, minutes: 480 });
  assert.equal(single.visible, false, 'nothing was written, so no single flower');
});
