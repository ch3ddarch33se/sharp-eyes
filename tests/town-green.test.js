import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDistrict } from './helpers/townCheck.js';
import { auditHitboxes } from './helpers/hitboxes.js';
import { LOTS } from '../src/scenes/town/townPlan.js';
import { buildAllotments } from '../src/scenes/town/allotments.js';

function audit(name, got) {
  const parts = got.district.parts;
  const r = LOTS[name];
  const out = auditHitboxes({
    roots: [...parts.map((p) => p.group), ...(got.district.groups || [])],
    walkable: parts.flatMap((p) => p.walkable),
    colliders: parts.flatMap((p) => p.colliders),
    region: { minX: r.x0, maxX: r.x1, minZ: r.z1, maxZ: r.z0 },
  });
  return out;
}

test('the allotments hold together', () => {
  const got = checkDistrict('allotments', buildAllotments, { lots: ['allotments'] });
  const a = audit('allotments', got);
  if (process.env.GREEN_SHOW) console.log(JSON.stringify({ tris: got.triangles, meshes: got.meshes, spots: got.spots, phantoms: a.phantoms, ghosts: a.ghosts, walls: a.walls }, null, 1).slice(0, 6000));
  const big = (list) => (list || []).filter((f) => f.area > 0.05);
  assert.deepEqual(big(a.phantoms).concat(big(a.ghosts), big(a.walls)), []);
  const said = got.calls.map((c) => c[1]);
  for (const id of ['okafor.plot', 'okafor.flyer', '5505']) assert.ok(said.includes(id), id);
});

import { buildCanal } from '../src/scenes/town/canal.js';
test('the canal holds together', () => {
  const got = checkDistrict('canal', buildCanal, { lots: ['canal'] });
  const a = audit('canal', got);
  if (process.env.GREEN_SHOW) console.log(JSON.stringify({ tris: got.triangles, meshes: got.meshes, spots: got.spots, phantoms: a.phantoms, ghosts: a.ghosts, walls: a.walls }));
  const big = (list) => (list || []).filter((f) => f.area > 0.05);
  assert.deepEqual(big(a.phantoms).concat(big(a.ghosts), big(a.walls)), []);
  // Using everything once gave the barge's ride in the evening: dark, then the far end, then the clue.
  const calls = got.calls.map((c) => c[0] + ':' + (c[1] && c[1].x !== undefined ? 'xz' : c[1]));
  assert.ok(calls.includes('wait:' + got.calls.find((c) => c[0] === 'wait')?.[1]));
  assert.ok(calls.includes('place:xz'));
  assert.ok(calls.includes('clue:leave.barge'));
});
