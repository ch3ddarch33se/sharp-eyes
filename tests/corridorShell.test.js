import './helpers/fakeCanvas.js'; // first: building the corridor draws canvas textures
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CORRIDOR, shellWalls, buildCorridor } from '../src/scenes/props/corridor.js';
import { createChain } from '../src/game/chain.js';

// The corridor that is drawn (src/scenes/props/corridor.js) and the corridor the game walks
// and looks through (src/game/chain.js) are written separately. These tests tie them
// together, and check that nothing that changes between laps can be seen changing.

const { L, W, D, SIGN_S, SIGN_HALF, WALL_MARGIN, STAIRS, FALSE_EXIT } = CORRIDOR;
const chain = createChain({ L, W, D });
const rects = chain.floor(-2, 2);
const onFloor = (x, w) => rects.some((r) => chain.inside(r, x, w));
const CELLS = [-1, 0, 1];

// Points from a to b every `step`, leaving out `skip` at each end.
function* along(a, b, step, skip = 0) {
  const n = Math.round((b - a) / step);
  for (let i = 0; i <= n; i++) {
    const t = a + i * step;
    if (t < a + skip - 1e-9 || t > b - skip + 1e-9) continue;
    yield t;
  }
}

// Every wall run of shellWalls() in cells -1, 0 and 1, in world (x, w), with its unit
// direction (from -> to) and the unit normal of the side it faces (to the right of that).
function worldRuns() {
  const out = [];
  for (const k of CELLS) {
    for (const r of shellWalls()) {
      const from = [r.from[0] + k * chain.TX, r.from[1] + k * chain.TW];
      const to = [r.to[0] + k * chain.TX, r.to[1] + k * chain.TW];
      const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const d = [(to[0] - from[0]) / len, (to[1] - from[1]) / len];
      out.push({ k, name: r.name, from, to, len, d, face: [d[1], -d[0]] });
    }
  }
  return out;
}

// Does a run pass through (x, w), between its ends?
function onRun(run, x, w) {
  const px = x - run.from[0];
  const pw = w - run.from[1];
  const t = px * run.d[0] + pw * run.d[1];
  const off = Math.abs(px * run.d[1] - pw * run.d[0]);
  return off < 1e-6 && t >= -1e-6 && t <= run.len + 1e-6;
}

// The eyes on the lines across the connectors (src/game/loopSpace.js), where the next lap
// is laid out: across the passage from WALL_MARGIN to W - WALL_MARGIN, and also 0.3 m past
// the line, for a frame that overshoots it.
function lineEyes(side) {
  const eyes = [];
  for (const h of along(WALL_MARGIN, W - WALL_MARGIN, 0.12)) {
    for (const x of [chain.MID, chain.MID + 0.3]) {
      eyes.push(side > 0 ? { x, w: L + h } : { x: -x, w: -h });
    }
  }
  return eyes;
}

// Guards: CORRIDOR.TX / TW coming from anywhere but the chain, so the cells drawn either
// side of cell 0 would sit somewhere the game does not think they are.
test('the drawn cells are spaced as the chain spaces them', () => {
  assert.equal(CORRIDOR.TX, chain.TX);
  assert.equal(CORRIDOR.TW, chain.TW);
});

// Guards: a drawn wall standing where the game has floor (the player walks through it or
// is stopped by nothing), or one facing the wrong way (its back face would show, and with
// back faces culled it would be invisible).
test('every drawn wall stands on the edge of the floor and faces into it', () => {
  const runs = worldRuns();
  assert.equal(runs.length, 4 * CELLS.length);
  for (const run of runs) {
    for (const t of along(0, run.len, 0.05, 0.02)) {
      const x = run.from[0] + t * run.d[0];
      const w = run.from[1] + t * run.d[1];
      const at = `${run.name} of cell ${run.k} at (${x.toFixed(2)}, ${w.toFixed(2)})`;
      assert.ok(onFloor(x + 0.01 * run.face[0], w + 0.01 * run.face[1]), `floor in front of the ${at}`);
      assert.ok(!onFloor(x - 0.01 * run.face[0], w - 0.01 * run.face[1]), `no floor behind the ${at}`);
    }
  }
});

// Guards: a hole in the drawn walls anywhere the player can look out of the floor. The
// player is only ever in cell 0's main corridor and the halves of bar(0) and bar(-1); every
// edge of those where the floor ends must have a drawn wall on it.
test('no gap in the walls round anywhere the player can be', () => {
  const runs = worldRuns();
  let checked = 0;
  for (const r of [chain.main(0), chain.bar(0), chain.bar(-1)]) {
    const edges = [
      // [fixed coordinate is x?, value, from, to, outward step]
      [true, r.x0, r.w0, r.w1, -1],
      [true, r.x1, r.w0, r.w1, 1],
      [false, r.w0, r.x0, r.x1, -1],
      [false, r.w1, r.x0, r.x1, 1],
    ];
    for (const [isX, fixed, a, b, out] of edges) {
      for (const t of along(a, b, 0.05, 0.02)) {
        const [x, w] = isX ? [fixed, t] : [t, fixed];
        const [ox, ow] = isX ? [x + 0.01 * out, w] : [x, w + 0.01 * out];
        if (onFloor(ox, ow)) continue;
        checked += 1;
        assert.ok(
          runs.some((run) => onRun(run, x, w)),
          `the floor ends at (${x.toFixed(2)}, ${w.toFixed(2)}) but no wall is drawn there`,
        );
      }
    }
  }
  assert.ok(checked > 1000, `checked ${checked} edge points`);
});

// Guards: an EXIT sign close enough to a connector that its number could be seen being
// redrawn while the player stands on a line.
test('no EXIT sign can be seen from either line', () => {
  const eyes = [...lineEyes(1), ...lineEyes(-1)];
  const points = [];
  for (const k of CELLS) {
    for (const s of [SIGN_S, L - SIGN_S]) {
      for (const x of along(-SIGN_HALF, SIGN_HALF, 0.05)) points.push({ x: x + k * chain.TX, w: s + k * chain.TW });
    }
  }
  for (const eye of eyes) {
    for (const p of points) {
      assert.equal(chain.sees(eye, p), false, `sign at (${p.x.toFixed(2)}, ${p.w.toFixed(2)}) seen from (${eye.x.toFixed(2)}, ${eye.w.toFixed(2)})`);
    }
  }
});

// Guards: the stair wall (on the lap after the right answer at EXIT 8) so shallow that it
// can be seen appearing from the line of the passage the player comes in by, or so deep
// that the stairwell behind it does not fit.
test('the stairs cannot be seen appearing from the end the player comes in by', () => {
  assert.equal(CORRIDOR.EXIT_DOOR, undefined, 'the old end wall with a doorway is gone');
  assert.ok(STAIRS.s - 0.05 >= chain.seenDepth(WALL_MARGIN) + 0.3, `the wall (and the sign on it) is ${STAIRS.s} m in`);
  assert.ok(STAIRS.half < W / 2, 'the opening is narrower than the corridor');
  const eyes = lineEyes(-1);
  for (const x of along(-W / 2 + 0.05, W / 2 - 0.05, 0.05)) {
    for (const eye of eyes) {
      const p = { x, w: STAIRS.s - 0.05 };
      assert.equal(chain.sees(eye, p), false, `(${x.toFixed(2)}, ${p.w}) seen from (${eye.x.toFixed(2)}, ${eye.w.toFixed(2)})`);
    }
  }
});

// Guards: a piece of the corridor that the cut does not reach (its ceiling or a light
// showing inside the stairwell), or a cut that is never taken away.
test('everything in the corridor can be cut away beyond one plane, and normally nothing is', () => {
  const corridor = buildCorridor();
  const mats = new Set();
  corridor.group.traverse((o) => {
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
  });
  assert.ok(mats.size > 10);
  for (const m of mats) assert.ok(m.clippingPlanes && m.clippingPlanes[0] === corridor.cut, `${m.type} is not cut`);
  const kept = (w) => corridor.cut.distanceToPoint(new THREE.Vector3(0, 1, -w)) >= 0;
  for (const w of [-60, 0, 12, 60]) assert.ok(kept(w), 'no cut: everything kept');
  corridor.cutAt(3.1, 1); // a lap walked north: the far side is north of the wall
  assert.ok(kept(3.0) && kept(-20) && !kept(3.2) && !kept(40));
  corridor.cutAt(L - 3.1, -1); // walked south
  assert.ok(kept(L - 3.0) && kept(L + 20) && !kept(L - 3.2) && !kept(0));
  corridor.cutAt(null);
  assert.ok(kept(40) && kept(-40));
});

// Guards: the false exit (its opening and the light spilling round it) being close enough
// to either end of the main corridor to be seen opening or closing from a line. A lap can
// be walked either way, so it must be hidden from both ends.
test('the false exit and its light are hidden from both ends of the main corridor', () => {
  const hidden = chain.seenDepth(WALL_MARGIN) + 0.3;
  const from = FALSE_EXIT.s0 - FALSE_EXIT.spill;
  const to = FALSE_EXIT.s1 + FALSE_EXIT.spill;
  assert.ok(from > hidden, `from the south end: ${from} m in, needs more than ${hidden}`);
  assert.ok(L - to > hidden, `from the north end: ${L - to} m in, needs more than ${hidden}`);
});
