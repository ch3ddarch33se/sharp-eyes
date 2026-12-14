import test from 'node:test';
import assert from 'node:assert/strict';
import { CORRIDOR, corridorLayout } from '../src/scenes/props/corridor.js';
import { anomalyPlace } from '../src/scenes/props/anomalyFx.js';
import { ANOMALIES, RANDOM_POOL } from '../src/data/anomalies.js';
import { createLoopSpace, hiddenFromLines } from '../src/game/loopSpace.js';

const { L } = CORRIDOR;
const { ARM, WALL_MARGIN } = CORRIDOR;
// How far into the main corridor can be seen from the line in a connecting passage.
const depth = createLoopSpace({ L, W: CORRIDOR.W, D: CORRIDOR.D }).chain.seenDepth(WALL_MARGIN);
const strip = (list) => list.map(({ s, side }) => ({ s: +s.toFixed(6), side }));

test('the corridor is the same walked in either direction', () => {
  const up = corridorLayout(1);
  const down = corridorLayout(-1);
  for (const key of ['doors', 'posters', 'lights', 'cameras']) {
    assert.deepEqual(strip(down[key]), strip(up[key]), key);
  }
  assert.equal(up.doors.length, 8);
  assert.equal(up.posters.length, 6);
  assert.equal(up.lights.length, 7);
  assert.equal(up.cameras.length, 6);
  // No camera sits at the very ends of the main corridor:
  assert.ok(up.cameras.every((c) => c.s > 1 && c.s < L - 1));
  // The false exit is in clear wall on the walker's left (no door or poster in the way).
  const fx = CORRIDOR.FALSE_EXIT;
  for (const item of [...up.doors, ...up.posters]) {
    if (item.side !== fx.side) continue;
    assert.ok(item.s + 0.6 < fx.s0 || item.s - 0.6 > fx.s1, `something hangs in the false exit at ${item.s}`);
  }
});

test('every anomaly points at something real and can be put in place without being seen', () => {
  const ids = new Set();
  for (const a of ANOMALIES) {
    assert.ok(!ids.has(a.id), `duplicate id ${a.id}`);
    ids.add(a.id);
    assert.ok(a.label && a.label.length > 5, `${a.id} needs a label`);
    const place = anomalyPlace(a);
    assert.ok(place, `${a.id} points at something the corridor does not have`);
    assert.ok(place.s > 0 && place.s < L);
    // A loop is laid out while the player stands on a line in a connector: its difference
    // must be deeper into the main corridor than can be seen from there, at either end.
    assert.ok(
      hiddenFromLines(place.s, { L, depth }),
      `${a.id} at ${place.s.toFixed(1)} m could be seen appearing from a line (which sees ${depth.toFixed(2)} m in)`,
    );
    // An event must not go off before the lap can be decided.
    if (a.trigger) assert.ok(place.s - a.trigger > ARM + 0.5, `${a.id} would go off before the lap is armed`);
  }
});

test('anomalies sit in the same place whichever way the loop is walked', () => {
  for (const a of ANOMALIES) {
    const up = anomalyPlace(a, corridorLayout(1));
    const down = anomalyPlace(a, corridorLayout(-1));
    assert.ok(Math.abs(up.s - down.s) < 1e-6 && Math.abs(up.x - down.x) < 1e-6, a.id);
  }
});

test('the random pool has enough variety and nothing from the story', () => {
  assert.ok(RANDOM_POOL.length >= 6);
  assert.ok(RANDOM_POOL.every((a) => !a.story));
  const types = new Set(RANDOM_POOL.map((a) => a.type));
  assert.ok(types.size >= 4);
});
