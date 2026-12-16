import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCityKit, seededRandom } from '../src/scenes/props/cityKit.js';
import { buildCentre, buildBlocks } from '../src/scenes/props/city.js';
import { buildEast } from '../src/scenes/props/eastSide.js';
import { buildWest } from '../src/scenes/props/westSide.js';
import { createLowDown, LOW_SPOTS, TRAIL, WRONG_TRAIL, linesFor } from '../src/scenes/props/lowDown.js';
import { LOW_DOWN, LOW_LABELS } from '../src/data/lowDown.js';
import { THING, WORLD_SIGNS } from '../src/data/world.js';

function build(io = {}) {
  const kit = createCityKit();
  const log = [];
  const low = createLowDown(kit, {
    io: {
      read: (item) => log.push(`read:${item.title}:${item.lines.join(' ')}`),
      noticed: (id) => log.push(`noticed:${id}`),
      suspect: (n, why) => log.push(`suspect:${n}:${why}`),
      sound: new Proxy({}, { get: (_, k) => () => log.push(`sound:${String(k)}`) }),
      ...io,
    },
    rng: seededRandom(4),
  });
  return { kit, low, log };
}

// The whole city's ground, to check that every thing can be reached by somebody crawling.
function wholeCity() {
  const kit = createCityKit();
  const centre = buildCentre(kit, { text: { kiosk: 'K', wellness: 'W', entrance: 'E', poster: ['P'] }, things: THING });
  const blocks = buildBlocks(kit, { things: THING });
  const east = buildEast(kit, { things: THING, signs: WORLD_SIGNS, io: {}, rng: seededRandom(1) });
  const west = buildWest(kit, { things: THING, signs: WORLD_SIGNS, io: {}, rng: seededRandom(1) });
  const parts = [centre.part, ...blocks.parts, ...east.parts, ...west.parts];
  const walkable = parts.flatMap((p) => p.walkable);
  const colliders = parts.flatMap((p) => p.colliders);
  const R = 0.3;
  const free = (x, z) =>
    walkable.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) &&
    !colliders.some((r) => x > r.minX - R && x < r.maxX + R && z > r.minZ - R && z < r.maxZ + R);
  return { kit, free };
}

test('at least 22 small things, all below the knee, all only for somebody crawling', () => {
  const { low } = build();
  assert.ok(low.spots.length >= 22, `${low.spots.length} things`);
  assert.equal(low.spots.length, LOW_SPOTS.length);
  for (const s of low.spots) {
    assert.equal(s.low, true, s.id);
    assert.ok(s.pos instanceof THREE.Vector3, s.id);
    assert.ok(s.pos.y < 0.45, `${s.id} is low`);
    assert.equal(typeof s.label, 'string');
    assert.ok(s.label.length > 0, s.id);
    assert.equal(typeof s.use, 'function');
  }
  for (const s of LOW_SPOTS) {
    if (s.w) assert.ok(s.at[1] + s.w / 4 < 0.56 || !s.face, `${s.id}: its top is near the knee at most`);
  }
});

test('every thing has its words, and every word is short', () => {
  const ids = new Set(LOW_SPOTS.map((s) => s.id));
  assert.equal(ids.size, LOW_SPOTS.length, 'ids are unique');
  for (const id of ids) {
    const t = LOW_DOWN[id];
    assert.ok(t, `${id} has words`);
    assert.ok(LOW_LABELS[t.label], `${id}: label ${t.label}`);
    for (const lines of [t.lines, ...(t.days || []), ...Object.values(t.seen || {})]) {
      assert.ok(Array.isArray(lines) && lines.length > 0, id);
      for (const l of lines) assert.ok(typeof l === 'string' && l.length > 0 && l.length <= 90, `${id}: "${l}"`);
    }
  }
  for (const id of Object.keys(LOW_DOWN)) assert.ok(ids.has(id), `${id} is somewhere`);
  for (const id of [...TRAIL, ...WRONG_TRAIL]) assert.ok(ids.has(id), id);
  assert.ok(Object.values(LOW_DOWN).filter((t) => t.bait).length >= 2, 'some bait');
});

test('three draw calls for the lot', () => {
  const { low } = build();
  let meshes = 0;
  low.group.traverse((o) => {
    if (o.isMesh) meshes++;
  });
  assert.ok(meshes <= 3, `${meshes} meshes`);
});

test('every thing can be reached on foot, and none is hidden inside a building', () => {
  const { low } = build();
  const { kit, free } = wholeCity();
  const SKIN = 0.3; // as throughBuilding in src/scenes/city.js
  const inBlock = (x, z) => kit.blocks.some((r) => x > r.minX + SKIN && x < r.maxX - SKIN && z > r.minZ + SKIN && z < r.maxZ - SKIN);
  for (const s of low.spots) {
    assert.ok(!inBlock(s.pos.x, s.pos.z), `${s.id} is not inside a building`);
    // Some free ground within reach of it.
    let ok = false;
    for (let a = 0; a < 24 && !ok; a++) {
      for (let r = 0.1; r <= s.radius - 0.3 && !ok; r += 0.1) {
        ok = free(s.pos.x + Math.cos((a / 24) * Math.PI * 2) * r, s.pos.z + Math.sin((a / 24) * Math.PI * 2) * r);
      }
    }
    assert.ok(ok, `${s.id} can be reached`);
  }
});

test('the chalk trail goes from home to the wall; the white paint goes to the station', () => {
  const at = Object.fromEntries(LOW_SPOTS.map((s) => [s.id, s.at]));
  const first = at[TRAIL[0]];
  const last = at[TRAIL[TRAIL.length - 1]];
  assert.ok(Math.hypot(first[0], first[2]) < 12, 'it starts near home');
  assert.ok(last[0] > 63 && last[2] < -71 && last[2] > -75, 'it ends at the gap in the wall');
  // No step is a long way from the one before: somebody crawling can find the next one.
  for (let i = 1; i < TRAIL.length; i++) {
    const a = at[TRAIL[i - 1]];
    const b = at[TRAIL[i]];
    assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) < 36, `${TRAIL[i - 1]} -> ${TRAIL[i]}`);
  }
  const end = at[WRONG_TRAIL[WRONG_TRAIL.length - 1]];
  assert.ok(end[0] < -66 && Math.abs(end[2] + 27) < 1.6, 'the white paint ends in the station corridor');
});

test('reading: the first is noticed, the trail ends are noticed, bait is suspicious once a day', () => {
  const { low, log } = build();
  const use = (id) => low.spots.find((s) => s.id === `low:${id}`).use();
  use('homeArrow');
  use('squareArrow');
  assert.equal(log.filter((l) => l === 'noticed:lowDown').length, 1);
  assert.ok(log.some((l) => l.startsWith('read:IN CHALK')));
  use('lastMark');
  assert.ok(log.includes('noticed:lowTrail'));
  use('follow');
  assert.ok(log.includes('noticed:lowLure'));
  assert.ok(!log.some((l) => l.startsWith('suspect')));
  use('notFar');
  use('notFar');
  assert.equal(log.filter((l) => l === 'suspect:8:lowBait').length, 1, 'once a day');
  low.reset({ day: 2 });
  use('notFar');
  assert.equal(log.filter((l) => l === 'suspect:8:lowBait').length, 2);
});

test('the words change with the day and with what this player has already seen', () => {
  assert.notDeepEqual(linesFor('coins', 1), linesFor('coins', 2));
  assert.deepEqual(linesFor('coins', 1), linesFor('coins', 1 + LOW_DOWN.coins.days.length));
  assert.notDeepEqual(linesFor('lastMark', 1, []), linesFor('lastMark', 1, ['under']));
  assert.notDeepEqual(linesFor('follow', 1, []), linesFor('follow', 1, ['lost']));
  assert.notDeepEqual(linesFor('half1', 1, []), linesFor('half1', 1, ['bus']));
  assert.deepEqual(linesFor('nope'), []);
  const { low, log } = build();
  low.reset({ day: 3, memory: ['under'] });
  low.spots.find((s) => s.id === 'low:lastMark').use();
  assert.ok(log.some((l) => l.includes('looks a lot like you')));
  low.reset({ day: NaN, memory: 'odd' });
  low.reset();
});

test('the wristband blinks only while somebody is near, and odd players break nothing', () => {
  const { low } = build();
  const blink = low.group.getObjectByName('lowBlink');
  const near = { x: -3, z: -63 };
  let on = 0;
  for (let i = 0; i < 300; i++) {
    low.update(1 / 30, near);
    if (blink.visible) on++;
  }
  assert.ok(on > 10 && on < 120, `blinked ${on} frames of 300`);
  for (let i = 0; i < 60; i++) low.update(1 / 30, { x: 60, z: 20 });
  assert.equal(blink.visible, false);
  for (const odd of [null, undefined, {}, { x: NaN, z: 1 }, { position: { x: -3, z: -63 } }]) low.update(NaN, odd);
});
