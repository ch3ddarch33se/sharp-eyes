import { weekdayName } from '../src/game/week.js';
import './helpers/fakeCanvas.js'; // first: some builders draw on a canvas
import test from 'node:test';
import assert from 'node:assert/strict';
import { CORRIDOR, corridorLayout } from '../src/scenes/props/corridor.js';
import * as THREE from 'three';
import { anomalyPlace, anomalySolids, createAnomalyFx } from '../src/scenes/props/anomalyFx.js';
import * as PROPS from '../src/scenes/props/anomalyProps.js';
import { threeSignsLayout, footprintTrail } from '../src/scenes/props/anomalyProps.js';
import { ANOMALIES, RANDOM_POOL, ANOMALY_BY_ID } from '../src/data/anomalies.js';
import { DAYS, dayData, LOOKS, weightOf } from '../src/data/days.js';
import { ENDINGS } from '../src/data/endings.js';
import { buildCorridor } from '../src/scenes/props/corridor.js';
import { makePerson } from '../src/scenes/props/people.js';
import { createLoopSpace, hiddenFromLines } from '../src/game/loopSpace.js';

const { L } = CORRIDOR;
const { ARM, WALL_MARGIN } = CORRIDOR;
// How far into the main corridor can be seen from the line in a connecting passage.
const depth = createLoopSpace({ L, W: CORRIDOR.W, D: CORRIDOR.D }).chain.seenDepth(WALL_MARGIN);
const isWalker = (a) => a.type === 'walker';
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
    assert.ok(typeof a.missed === 'string' && a.missed.length > 3, `${a.id} needs a "missed" phrase`);
    if (isWalker(a)) continue; // walk.js shows these, on the man himself
    const place = anomalyPlace(a);
    assert.ok(place, `${a.id} points at something the corridor does not have`);
    assert.ok(place.s > 0 && place.s < L);
    // A loop is laid out while the player stands on a line in a connector: its difference
    // must be deeper into the main corridor than can be seen from there, at either end.
    // The whole of it, not just its middle.
    assert.ok(
      hiddenFromLines(place.s, { L, depth, half: place.half }),
      `${a.id} at ${place.s.toFixed(1)} m (±${place.half} m) could be seen appearing from a line (which sees ${depth.toFixed(2)} m in)`,
    );
    // An event must not go off before the lap can be decided.
    if (a.trigger) assert.ok(place.s - a.trigger > ARM + 0.5, `${a.id} would go off before the lap is armed`);
  }
});

test('anomalies sit in the same place whichever way the loop is walked', () => {
  for (const a of ANOMALIES.filter((x) => !isWalker(x))) {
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

test('nothing solid stands in the walker\'s lane or blocks the way past', () => {
  const lim = CORRIDOR.W / 2 - WALL_MARGIN; // the middle of a person keeps this far from the middle
  for (const a of ANOMALIES) {
    for (const dir of [1, -1]) {
      for (const solid of anomalySolids(a, corridorLayout(dir))) {
        assert.ok([solid.x, solid.s, solid.r].every(Number.isFinite), a.id);
        // The walker comes past at x = +0.8, 0.45 m wide.
        assert.ok(solid.x + solid.r <= 0.1 + 1e-9, `${a.id} reaches x = ${(solid.x + solid.r).toFixed(2)}`);
        // Room to walk past on the right: between the solid and the right wall.
        const room = lim - (solid.x + solid.r + 0.28);
        assert.ok(room >= 0.75 - 1e-9, `${a.id} leaves only ${room.toFixed(2)} m to get past`);
        assert.ok(solid.s - solid.r > 3 && solid.s + solid.r < 22.2, `${a.id} solid at ${solid.s}`);
      }
    }
  }
  // The solid ones have something solid.
  for (const id of ['openDoor', 'chair', 'balloon', 'teddy', 'suitcase', 'plant', 'child', 'hangingCamera']) {
    assert.ok(anomalySolids(ANOMALY_BY_ID[id]).length > 0, `${id} should be solid`);
  }
  assert.deepEqual(anomalySolids(ANOMALY_BY_ID.penny), []);
  assert.deepEqual(anomalySolids(null), []);
});

test('the open door swings into the corridor from its far side', () => {
  const a = ANOMALY_BY_ID.openDoor;
  const door = corridorLayout(1).doors[a.door - 1];
  assert.equal(door.side, -1);
  assert.ok(Math.abs(door.s - 12.6) < 1e-6);
  const solids = anomalySolids(a);
  // From near the wall outward, and all past the middle of the doorway (its hinge side).
  for (let i = 1; i < solids.length; i++) assert.ok(solids[i].x > solids[i - 1].x);
  assert.ok(solids.every((c) => c.s > door.s));
  assert.ok(solids[solids.length - 1].x > -0.75, 'it should stand well out into the corridor');
});

test('the corridor things the anomalies change are the ones the brief names', () => {
  const up = corridorLayout(1);
  const at = (list, n) => ({ s: +list[n - 1].s.toFixed(3), side: list[n - 1].side });
  assert.deepEqual(at(up.doors, ANOMALY_BY_ID.blueDoor.door), { s: 9, side: -1 });
  assert.deepEqual(at(up.posters, ANOMALY_BY_ID.giantPoster.poster), { s: 16.2, side: -1 });
  assert.deepEqual(at(up.cameras, ANOMALY_BY_ID.hangingCamera.camera), { s: 14.4, side: -1 });
  const dark = ANOMALY_BY_ID.darkStretch.light;
  assert.deepEqual([dark - 1, dark, dark + 1].map((n) => +up.lights[n - 1].s.toFixed(3)), [9, 12.6, 16.2]);
  // The crooked frames are plain to see now.
  for (const a of RANDOM_POOL.filter((x) => x.type === 'crookedFrame')) {
    assert.ok(Math.abs(a.degrees) >= 20 && Math.abs(a.degrees) <= 30, a.id);
  }
});

test('the three signs hang clear of heads and of the ceiling, each lower and more tilted', () => {
  const signs = threeSignsLayout(ANOMALY_BY_ID.threeSigns.s);
  assert.equal(signs.length, 3);
  for (let i = 0; i < signs.length; i++) {
    const g = signs[i];
    assert.ok(g.low >= 2.05, `sign ${i} comes down to ${g.low.toFixed(3)} m`);
    assert.ok(g.high < CORRIDOR.H - 0.02, `sign ${i} goes up to ${g.high.toFixed(3)} m`);
    if (i > 0) {
      assert.ok(g.s > signs[i - 1].s, 'one behind another');
      assert.ok(g.low < signs[i - 1].low && g.roll > signs[i - 1].roll, 'lower and more tilted');
    }
  }
  // Not under a ceiling light (each is 1.5 m long, in the middle of its module).
  for (const g of signs) {
    for (const light of corridorLayout(1).lights) assert.ok(Math.abs(light.s - g.s) > 0.75 + 0.05, `sign at ${g.s}`);
  }
});

test('the footprints stay on the floor and the left wall, and stop under the ceiling', () => {
  const steps = footprintTrail(ANOMALY_BY_ID.footprints.s);
  const place = anomalyPlace(ANOMALY_BY_ID.footprints);
  assert.ok(steps.some((p) => p.wall) && steps.some((p) => !p.wall));
  for (const p of steps) {
    assert.ok(Math.abs(p.s - place.s) <= place.half, `footprint at ${p.s}`);
    if (p.wall) {
      assert.equal(p.x, -CORRIDOR.W / 2);
      assert.ok(p.y > 0 && p.y + 0.13 < CORRIDOR.H);
      // In clear wall: no door or poster on the left there.
      for (const item of [...corridorLayout(1).doors, ...corridorLayout(1).posters]) {
        if (item.side === -1) assert.ok(Math.abs(item.s - p.s) > 0.6, `footprint on the wall at ${p.s}`);
      }
    } else {
      assert.ok(p.x > -CORRIDOR.W / 2 + 0.05 && p.x < 0.2);
    }
  }
  const top = steps.filter((p) => p.wall).reduce((m, p) => Math.max(m, p.y), 0);
  assert.ok(top > 2.2, 'it should end near the ceiling');
});

test('every anomaly has one kind, and it gets harder to spot on the way to EXIT 8', () => {
  const all = [...LOOKS.plain, ...LOOKS.close, ...LOOKS.fine];
  assert.equal(new Set(all).size, all.length, 'none in two lists');
  const pool = new Set(RANDOM_POOL.map((a) => a.id));
  for (const id of all) assert.ok(pool.has(id), `${id} is not in the random pool`);
  const share = (look, exit) => LOOKS[look].reduce((sum, id) => sum + weightOf(id, exit), 0);
  for (const exit of [1, 4, 8]) assert.ok(Math.abs(share('plain', exit) + share('close', exit) + share('fine', exit) - 1) < 1e-9);
  assert.ok(share('plain', 1) <= 0.3 && share('plain', 8) < 0.1, 'mostly not the ones you see from the far end');
  assert.ok(share('fine', 8) > share('fine', 4) && share('fine', 4) > share('fine', 1));
  // What can kill is never one of the two laps straight after EXIT 0.
  for (let n = 1; n <= 8; n++) {
    for (const id of dayData(n).walk.first.flat()) assert.ok(!['fingers', 'floorHole', 'crawler', 'stepsBehind'].includes(id), `day ${n}: ${id}`);
  }
});

test('the ones that kill: only when you are in reach, and each has its ending', () => {
  const corridor = buildCorridor();
  const fx = createAnomalyFx(corridor, ANOMALY_BY_ID);
  const frame = new THREE.Group();
  corridor.group.add(frame);
  // Walk from the start at `x`, as far as `to`; -> what it was caught by, and where.
  const walk = (id, x, to, { back = false } = {}) => {
    fx.set(id, { frame, instant: true });
    let s = 0.5;
    for (; s < to && !fx.caught; s += 0.045) fx.update(1 / 60, { x, s });
    if (back) for (; s > 0 && !fx.caught; s -= 0.045) fx.update(1 / 60, { x, s });
    const how = fx.caught;
    if (how) {
      assert.ok(fx.grip && Number.isFinite(fx.grip.s), `${id} says where`);
      for (let k = 0; k <= 1; k += 0.1) fx.take(k);
      assert.ok(ENDINGS[how], how);
    }
    fx.set(null);
    return how;
  };
  assert.equal(walk('fingers', 0, 22), 'handed');
  assert.equal(walk('fingers', 0.95, 22), '', 'not along the far wall');
  assert.equal(walk('floorHole', -0.7, 22), 'fell');
  assert.equal(walk('floorHole', 0.5, 22), '');
  assert.equal(walk('crawler', 0.9, 22), 'overhead', 'there is no way round under it');
  assert.equal(walk('crawler', 0, 12.5, { back: true }), '', 'turn back in time and it stays where it is');
  assert.equal(walk('stepsBehind', 0.3, 24), 'instep');
  assert.equal(walk('stepsBehind', 0.3, 13, { back: true }), '', 'turn back and they stop');
  assert.equal(walk('handleGone3', 0, 22), '');
  corridor.dispose();
});

test('everything day 1 can draw is something the scene knows how to show, or a walker', () => {
  const fx = createAnomalyFx({}, ANOMALY_BY_ID); // canShow needs data only, not the corridor
  const day = DAYS[0].walk;
  for (const id of [...day.first.flat(), ...day.pool]) {
    if (isWalker(ANOMALY_BY_ID[id])) assert.equal(fx.canShow(id), false, `${id} is walk.js's to show`);
    else assert.ok(fx.canShow(id), id);
  }
  // A walker entry is ignored by set(), without throwing.
  assert.equal(fx.set('manTall', { frame: new THREE.Group() }), false);
  assert.equal(fx.current, null);
});

test('every entry that can be drawn is shown by anomalyFx or is a walker', () => {
  const fx = createAnomalyFx({}, ANOMALY_BY_ID);
  for (const a of RANDOM_POOL) assert.ok(isWalker(a) || fx.canShow(a.id), a.id);
});

test('any day from 1 up is sound, and every id it names exists', () => {
  const shape = Object.keys(DAYS[0]).sort();
  const walkShape = Object.keys(DAYS[0].walk).sort();
  const fx = createAnomalyFx({}, ANOMALY_BY_ID);
  const tiles = [];
  for (let n = 1; n <= 12; n++) {
    const d = dayData(n);
    assert.equal(d.day, n);
    assert.equal(d.card, weekdayName(n));
    assert.deepEqual(Object.keys(d).sort(), shape, `day ${n}`);
    assert.deepEqual(Object.keys(d.walk).sort(), walkShape, `day ${n}`);
    assert.equal(d.walk.target, 8);
    assert.ok(d.walk.anomalyChance >= 0.6 && d.walk.anomalyChance <= 0.65, `day ${n} chance`);
    assert.ok(!d.walk.walker.stopChance, 'the man never stops on a clean lap');
    assert.ok(d.trial && d.trial.line);
    assert.match(d.walk.tile, /^#[0-9a-f]{6}$/);
    tiles.push(d.walk.tile);
    assert.ok(d.walk.first.length >= 2, `day ${n} first`);
    for (const id of [...d.walk.pool, ...d.walk.first.flat()]) {
      assert.ok(ANOMALY_BY_ID[id], `day ${n}: ${id} does not exist`);
      assert.ok(!ANOMALY_BY_ID[id].story, `day ${n}: ${id} is a story one`);
    }
    for (const id of d.walk.first.flat()) {
      assert.ok(d.walk.pool.includes(id), `day ${n}: first ${id} is not in the pool`);
      assert.ok(fx.canShow(id), `day ${n}: first ${id} cannot be shown by anomalyFx`);
    }
    assert.equal(dayData(n), d, 'the same object every time');
  }
  // The tiles redden, a little each day.
  const red = (hex) => parseInt(hex.slice(1, 3), 16) - parseInt(hex.slice(3, 5), 16);
  for (let i = 1; i < tiles.length; i++) assert.ok(red(tiles[i]) >= red(tiles[i - 1]), `day ${i + 1} tile`);
  assert.ok(red(tiles[4]) - red(tiles[0]) >= 8 && red(tiles[4]) - red(tiles[0]) <= 24, 'day 5 is plainly but not wildly pinker');
  assert.notEqual(dayData(2).walk.first, DAYS[0].walk.first);
  assert.equal(dayData(0), DAYS[0]);
  assert.equal(dayData('x'), DAYS[0]);
});

// --- The second batch, built in a real corridor (on the fake canvas) and walked past. ---
const NEW_IDS = [
  'doorAjar',
  'fingers',
  'posterMissing',
  'posterEyes',
  'moreLights',
  'redLights',
  'floorPattern',
  'wallPattern',
  'bloodDrip',
  'eyes',
  'cameras',
  'handprints',
  'floorHole',
  'facingWall',
  'sidewaysDoor',
  'caution',
  'manyPosters',
  'crawler',
];

// Everything about the corridor that an anomaly might touch, to compare after off().
function snapshot(corridor) {
  const out = [];
  const m = new THREE.Matrix4();
  corridor.group.traverse((o) => {
    const mats = [].concat(o.material || []);
    out.push([
      o.uuid,
      o.visible,
      o.children.length,
      ...o.position.toArray(),
      ...o.rotation.toArray().slice(0, 3),
      ...o.scale.toArray(),
      ...mats.map((x) => `${x.uuid}:${x.color ? x.color.getHex() : ''}`),
    ]);
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        out.push(m.toArray());
      }
    }
  });
  return out;
}

function resources(root, except) {
  const geos = new Set();
  const mats = new Set();
  const texs = new Set();
  root.traverse((o) => {
    if (o.geometry && !except.geos.has(o.geometry)) geos.add(o.geometry);
    for (const m of [].concat(o.material || [])) {
      if (except.mats.has(m)) continue;
      mats.add(m);
      for (const v of Object.values(m)) if (v && v.isTexture && !except.texs.has(v)) texs.add(v);
    }
  });
  return { geos, mats, texs };
}

test('the second batch: inside the corridor and its own stretch, walked past both ways, and gone without a trace', () => {
  const corridor = buildCorridor();
  const known = resources(corridor.group, { geos: new Set(), mats: new Set(), texs: new Set() });
  // People share their geometry for the page's lifetime: that is not the anomaly's to free.
  const person = makePerson({});
  person.group.traverse((o) => o.geometry && known.geos.add(o.geometry));
  person.dispose();
  const fx = createAnomalyFx(corridor, ANOMALY_BY_ID);
  for (const id of NEW_IDS) {
    const a = ANOMALY_BY_ID[id];
    assert.ok(a, id);
    assert.ok(fx.canShow(id), id);
    const place = anomalyPlace(a);
    for (const dir of [1, -1]) {
      const origin = dir > 0 ? 0 : L;
      const frame = new THREE.Group();
      frame.rotation.order = 'YXZ';
      frame.position.set(0, 0, -origin);
      frame.rotation.y = dir > 0 ? 0 : Math.PI;
      const before = snapshot(corridor);
      corridor.group.add(frame);
      corridor.group.updateMatrixWorld(true);
      assert.ok(fx.set(id, { dir, frame, instant: true }), `${id} (${dir}) shows`);
      const what = id === 'doorAjar' || id === 'fingers' ? [corridor.view(dir).doors[a.door - 1].group] : frame.children.slice();
      const made = resources(frame, known);
      if (what[0] !== frame.children[0]) {
        const extra = resources(what[0], known);
        extra.geos.forEach((g) => made.geos.add(g));
        extra.mats.forEach((g) => made.mats.add(g));
        extra.texs.forEach((g) => made.texs.add(g));
      }
      // Walk past it and on, looking about; some frames without a player.
      const box = new THREE.Box3();
      const one = new THREE.Box3();
      const inv = new THREE.Matrix4().copy(frame.matrixWorld).invert();
      for (let i = 0; i < 200; i++) {
        const player = i % 50 === 7 ? null : { x: 0.6 * Math.sin(i * 0.05), s: 2 + i * 0.1 };
        fx.update(1 / 30, player);
        corridor.group.updateMatrixWorld(true);
        for (const root of what) {
          root.traverse((o) => {
            if (o.isInstancedMesh) o.boundingBox = null;
          });
          one.makeEmpty().expandByObject(root);
          if (!one.isEmpty()) box.union(one.applyMatrix4(inv));
        }
      }
      const s0 = -box.max.z;
      const s1 = -box.min.z;
      const tag = `${id} (${dir})`;
      assert.ok(!box.isEmpty() && s1 - s0 > 0.05, `${tag} added nothing to measure`);
      assert.ok(box.min.x >= -CORRIDOR.W / 2 - 1e-6 && box.max.x <= CORRIDOR.W / 2 + 1e-6, `${tag} goes through a wall: x ${box.min.x.toFixed(2)}..${box.max.x.toFixed(2)}`);
      assert.ok(box.min.y >= -0.01 && box.max.y <= CORRIDOR.H + 0.01, `${tag} goes through the floor or ceiling: y ${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)}`);
      assert.ok(s0 >= place.s - place.half - 1e-6 && s1 <= place.s + place.half + 1e-6, `${tag} spans ${s0.toFixed(2)}..${s1.toFixed(2)}, not ${place.s} ± ${place.half}`);
      if (anomalySolids(a).length) assert.ok(box.max.x <= 0.1, `${tag} reaches x = ${box.max.x.toFixed(2)}`);
      // Gone, every last thing of it.
      const freed = new Set();
      for (const r of [...made.geos, ...made.mats, ...made.texs]) r.addEventListener('dispose', () => freed.add(r));
      fx.set(null, { dir, frame });
      assert.equal(frame.children.length, 0, `${tag} left something in the frame`);
      corridor.group.remove(frame);
      assert.deepEqual(snapshot(corridor), before, `${tag} did not put the corridor back`);
      for (const r of [...made.geos, ...made.mats, ...made.texs]) assert.ok(freed.has(r), `${tag} did not free a ${r.type || r.constructor.name}`);
    }
  }
  corridor.dispose();
});

test('the people facing the wall turn their heads only once the player is close or past', () => {
  const corridor = buildCorridor();
  const fx = createAnomalyFx(corridor, ANOMALY_BY_ID);
  const frame = new THREE.Group();
  corridor.group.add(frame);
  const a = ANOMALY_BY_ID.facingWall;
  fx.set('facingWall', { frame, instant: true });
  // A person's head is the group among its children that turns about y.
  const people = [];
  frame.traverse((o) => o.name === 'person' && people.push(o));
  assert.equal(people.length, 3);
  const heads = people.map((p) => p.children[0].children.find((c) => c.isGroup)); // body, then head
  const yaws = () => heads.filter((h) => Math.abs(h.rotation.y) > 0.05).length;
  for (let i = 0; i < 30; i++) fx.update(0.1, { x: 0.8, s: a.s - 4 });
  assert.equal(yaws(), 0, 'still while the player is far off and not yet past');
  for (let i = 0; i < 30; i++) fx.update(0.1, { x: 0.8, s: a.s + 3 });
  assert.ok(yaws() >= 3, 'every head turned once the player was past');
  fx.set(null);
});

test('the fingers slip back inside when the player comes near', () => {
  const corridor = buildCorridor();
  const fx = createAnomalyFx(corridor, ANOMALY_BY_ID);
  const frame = new THREE.Group();
  corridor.group.add(frame);
  const a = ANOMALY_BY_ID.fingers;
  fx.set('fingers', { frame, instant: true });
  const door = corridor.view(1).doors[a.door - 1];
  const shown = () => {
    let n = 0;
    door.group.traverse((o) => o.isMesh && o.geometry.type === 'CapsuleGeometry' && o.parent.parent.visible && n++);
    return n;
  };
  for (let i = 0; i < 30; i++) fx.update(0.1, { x: 0.8, s: door.s - 6 });
  assert.equal(shown(), 4);
  for (let i = 0; i < 30; i++) fx.update(0.1, { x: 0, s: door.s - 1.5 });
  assert.equal(shown(), 0);
  fx.set(null);
});

test('the new solid ones are solid', () => {
  for (const id of ['doorAjar', 'facingWall', 'caution']) {
    assert.ok(anomalySolids(ANOMALY_BY_ID[id]).length > 0, `${id} should be solid`);
  }
});

test('the props built without a canvas stay inside the corridor and inside their place', () => {
  // The builders that draw on no canvas can be built here and measured, moving as in play.
  const build = {
    bloodPool: (a) => PROPS.bloodPool(a.x, a.s),
    penny: (a) => PROPS.penny(a.x, a.s),
    chair: (a) => PROPS.chair(a.x, a.s),
    teddy: (a) => PROPS.teddy(a.x, a.s),
    suitcase: (a) => PROPS.suitcase(a.x, a.s),
    plant: (a) => PROPS.plant(a.x, a.s),
    ceilingHole: (a) => PROPS.ceilingHole(a.x, a.s),
  };
  for (const [id, make] of Object.entries(build)) {
    const a = ANOMALY_BY_ID[id];
    const prop = make(a);
    const box = new THREE.Box3();
    for (let i = 0; i < 60; i++) {
      if (prop.update) prop.update(0.1, { x: 0.5, s: 4 + i * 0.25 });
      prop.group.updateMatrixWorld(true);
      box.expandByObject(prop.group);
    }
    const place = anomalyPlace(a);
    const s0 = -box.max.z;
    const s1 = -box.min.z;
    assert.ok(box.min.x >= -CORRIDOR.W / 2 - 1e-6 && box.max.x <= CORRIDOR.W / 2, `${id} goes through a wall`);
    assert.ok(box.min.y >= -0.06 && box.max.y <= CORRIDOR.H + 0.01, `${id} goes through the floor or ceiling`);
    assert.ok(s0 >= place.s - place.half - 1e-6 && s1 <= place.s + place.half + 1e-6, `${id} spans ${s0.toFixed(2)}..${s1.toFixed(2)}`);
    if (anomalySolids(a).length) assert.ok(box.max.x <= 0.1, `${id} reaches x = ${box.max.x.toFixed(2)}`);
    prop.dispose();
  }
});
