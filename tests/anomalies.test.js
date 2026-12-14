import test from 'node:test';
import assert from 'node:assert/strict';
import { CORRIDOR, corridorLayout } from '../src/scenes/props/corridor.js';
import { anomalyPlace } from '../src/scenes/props/anomalyFx.js';
import { ANOMALIES, RANDOM_POOL } from '../src/data/anomalies.js';
import { hiddenAtSeams } from '../src/game/loopSpace.js';

const { L } = CORRIDOR;
const BACK_LINE = 3; // the walk scene's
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
  // No camera sits on the seam, and a door never faces a door's twin across the seam oddly:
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
    assert.ok(a.sight > 0, `${a.id} needs a sight distance`);
    const place = anomalyPlace(a);
    assert.ok(place, `${a.id} points at something the corridor does not have`);
    assert.ok(place.s > 0 && place.s < L);
    if (a.trigger) {
      // An event: it must not go off the moment the loop begins, wherever the player starts.
      assert.ok(place.s - BACK_LINE > a.trigger, `${a.id} would go off at the start of the loop`);
      assert.ok(L - place.s >= a.sight * 0.6, `${a.id} would be seen coming back on`);
    } else {
      assert.ok(
        hiddenAtSeams(place.s, a.sight, { L, backLine: BACK_LINE }),
        `${a.id} at ${place.s.toFixed(1)} m could be seen appearing (sight ${a.sight} m)`,
      );
    }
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
