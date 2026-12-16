import './helpers/fakeCanvas.js'; // first: the scenery draws canvas textures while it is built
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CORRIDOR } from '../src/scenes/props/corridor.js';
import { buildStairs, stairsPlan, stairsHeight } from '../src/scenes/props/stairs.js';
import { createChain } from '../src/game/chain.js';
import { createWalk } from '../src/scenes/walk.js';
import { FORWARD, BACK } from '../src/game/loopLogic.js';
import { dayData } from '../src/data/days.js';
import { ANOMALY_BY_ID } from '../src/data/anomalies.js';

// The stairs out (src/scenes/props/stairs.js), and the morning walk (src/scenes/walk.js)
// driven in Node with a stand-in for the browser: walked from loop zero to the top of the
// stairs, and walked for thousands of laps to check the man in the grey coat.

const { L, W, D, WALL_MARGIN, STAIRS } = CORRIDOR;
const chain = createChain({ L, W, D });
const plan = stairsPlan();

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// --- The stairs on their own ---------------------------------------------------------------------

test('the stairs are as asked: a wide, tall opening and about fifteen real steps up', () => {
  assert.ok(Math.abs(STAIRS.half * 2 - 2.2) < 0.15, 'about 2.2 m wide');
  assert.ok(STAIRS.open >= 2.3 && STAIRS.open < CORRIDOR.H, 'about 2.5 m high, under the ceiling');
  assert.ok(STAIRS.steps >= 13 && STAIRS.steps <= 17);
  assert.equal(STAIRS.rise, 0.17);
  assert.equal(STAIRS.run, 0.3);
  assert.ok(Math.abs(plan.height - STAIRS.steps * STAIRS.rise) < 1e-9);
  assert.ok(plan.end < L - 3, 'the stairwell ends well inside the length of the main corridor');
});

test('the floor of the stairwell climbs evenly from 0 to the top landing', () => {
  assert.equal(stairsHeight(0), 0);
  assert.equal(stairsHeight(plan.wall + 0.1), 0);
  let last = 0;
  for (let s = plan.wall; s <= plan.end; s += 0.05) {
    const h = stairsHeight(s);
    assert.ok(h >= last - 1e-9 && h - last < 0.05, `at ${s.toFixed(2)}`);
    last = h;
  }
  assert.ok(Math.abs(stairsHeight(plan.end) - plan.height) < 1e-9);
  // On every tread the ramp is within half a step of the tread itself.
  for (let i = 0; i < plan.steps; i++) {
    const mid = plan.first + (i + 0.5) * plan.run;
    assert.ok(Math.abs(stairsHeight(mid) - (i + 1) * plan.rise) <= plan.rise / 2 + 1e-9);
  }
});

// Guards: the stair wall (and its sign, and the cut that takes the corridor away beyond it)
// shallow enough to be seen appearing from the line the player stands on when it is made.
test('the stair wall cannot be seen from the line where it is put in place', () => {
  assert.ok(plan.wall - 0.05 >= chain.seenDepth(WALL_MARGIN) + 0.3, `the wall is ${plan.wall} m in`);
  const eyes = [];
  for (let h = WALL_MARGIN; h <= W - WALL_MARGIN + 1e-9; h += 0.12) {
    for (const x of [chain.MID, chain.MID + 0.3]) eyes.push({ x: -x, w: -h });
  }
  for (const eye of eyes) {
    for (let x = -W / 2 + 0.01; x <= W / 2 - 0.01; x += 0.05) {
      const p = { x, w: plan.wall - 0.05 }; // the sign hangs 3 cm in front of the wall
      assert.equal(chain.sees(eye, p), false, `(${x.toFixed(2)}, ${p.w}) seen from (${eye.x.toFixed(2)}, ${eye.w.toFixed(2)})`);
    }
  }
});

test('the stairwell is built inside its own walls, and every piece stays between them', () => {
  const st = buildStairs();
  const box = new THREE.Box3().setFromObject(st.group);
  assert.ok(box.min.x >= -W / 2 - 1e-6 && box.max.x <= W / 2 + 1e-6, 'no wider than the corridor');
  assert.ok(-box.max.z >= plan.wall - 0.05 - 1e-6, 'nothing in front of the wall');
  assert.ok(-box.min.z <= plan.end + 1e-6);
  assert.ok(box.max.y <= plan.height + CORRIDOR.H + 1e-6);
  assert.equal(st.group.visible, false, 'hidden until the right answer at EXIT 8');
  let meshes = 0;
  st.group.traverse((o) => {
    if (o.isMesh) meshes += 1;
  });
  assert.ok(meshes <= 10, `few draw calls (${meshes})`);
});

// --- The walk, driven in Node --------------------------------------------------------------------

function fakeCtx() {
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 80);
  camera.rotation.order = 'YXZ';
  const vel = { x: 0, z: 0 };
  const controls = {
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    eye: 1.6,
    canMove: true,
    frozen: false,
    speed: 2.7,
    minPitch: -1.25,
    setPose({ x = this.x, z = this.z, yaw = this.yaw, pitch = this.pitch } = {}) {
      Object.assign(this, { x, z, yaw, pitch });
    },
    shift(dx, dz) {
      this.x += dx;
      this.z += dz;
    },
    stop() {
      vel.x = 0;
      vel.z = 0;
    },
    get velocity() {
      return vel;
    },
  };
  const seen = { fade: 0, objective: '' };
  const hud = new Proxy(
    {
      setFade: (c, a) => (seen.fade = a),
      setObjective: (t) => (seen.objective = t),
    },
    { get: (t, k) => (k in t ? t[k] : () => {}) },
  );
  const steps = { n: 0 };
  const view = { camera, quality: 'low', onQuality() {}, renderer: { localClippingEnabled: false } };
  return { ctx: { view, controls, hud, sound: { footstep: () => (steps.n += 1) } }, controls, camera, seen, steps, vel };
}

// A player that walks to points given in the lap's own terms (s along it, x to the right),
// at `speed`, through the scene's own constrain(), a frame at a time.
function driver(seed, { dt = 1 / 20, day = dayData(1) } = {}) {
  const f = fakeCtx();
  const walk = createWalk(f.ctx, { rng: seeded(seed) });
  const decisions = [];
  let ended = null;
  walk.on('decision', (d) => decisions.push(d));
  walk.on('end', (e) => (ended = e));
  walk.start({ day });
  const { controls, camera, vel } = f;
  const me = {
    f,
    walk,
    decisions,
    get ended() {
      return ended;
    },
    frames: 0,
    crossings: 0, // lines crossed (each moves the player by a whole cell)
    onFrame: null,
    tick(tx, tw, speed) {
      const px = controls.x;
      const pz = controls.z;
      let wx = controls.x;
      let wz = controls.z;
      if (tx !== undefined && controls.canMove) {
        const dx = tx - controls.x;
        const dz = -tw - controls.z;
        const d = Math.hypot(dx, dz);
        const step = Math.min(d, speed * dt);
        if (d > 1e-6) {
          wx += (dx / d) * step;
          wz += (dz / d) * step;
          controls.yaw = Math.atan2(-dx, -dz);
        }
        ({ x: controls.x, z: controls.z } = walk.constrain(wx, wz, px, pz));
      }
      vel.x = (controls.x - px) / dt;
      vel.z = (controls.z - pz) / dt;
      camera.position.set(controls.x, controls.eye, controls.z);
      camera.rotation.set(0, controls.yaw, 0);
      camera.updateMatrixWorld(true);
      const bx = controls.x;
      walk.update(dt);
      if (Math.abs(controls.x - bx) > 3) me.crossings += 1;
      me.frames += 1;
      if (me.onFrame) me.onFrame();
    },
    // Walk to loop-local (s, x) of the lap as it is now. Stops early (returning true) when a
    // line is crossed or the walk ends.
    to(s, x, speed = 2.7) {
      const n = me.crossings;
      const target = walk.space.toWorld(s, x);
      for (let i = 0; i < 4000; i++) {
        if (me.crossings !== n || ended) return true;
        if (Math.hypot(controls.x - target.x, -controls.z - target.w) < 0.02) return false;
        me.tick(target.x, target.w, speed);
      }
      return false;
    },
    wait(seconds) {
      for (let t = 0; t < seconds; t += dt) me.tick();
    },
    local: () => walk.local,
  };
  return me;
}

// One lap from the line, deciding `move`. `how` varies the way it is walked.
function walkLap(me, move, how = {}) {
  const { speed = 2.7, backAt = 6, pause = 0, behind = false } = how;
  const n = me.decisions.length;
  const lane = -0.7; // the player's left: the man keeps to their right
  if (pause) me.wait(pause);
  if (me.to(-1.5, lane, speed)) return me.decisions.length > n;
  if (move === FORWARD) {
    if (!me.to(L + 1.5, lane, speed) && !me.to(L + 1.5, 6, speed)) me.to(L + 1.5, 7, speed);
    return me.decisions.length > n;
  }
  if (behind) {
    // In until the man has gone by, then back after him: he may still be in view at the line.
    const w = me.walk.walker;
    for (let i = 0; i < 2000 && me.local().s < L - 2; i++) {
      const ahead = w.active ? (me.walk.chain.along(me.f.controls.x, -me.f.controls.z) - w.u) * w.go : 1;
      if (w.active && ahead < -1.2) break;
      const t = me.walk.space.toWorld(Math.min(L - 2, me.local().s + 1), lane);
      me.tick(t.x, t.w, speed);
    }
  } else {
    me.to(backAt, lane, speed);
  }
  if (!me.to(-1.5, lane, speed)) me.to(-1.5, -6, speed);
  return me.decisions.length > n;
}

test('a whole walk, answered rightly, ends at the top of the stairs: by walking on, and by turning back', () => {
  for (const lastMove of [FORWARD, BACK]) {
    let done = false;
    for (let seed = 1; seed < 80 && !done; seed++) {
      const me = driver(seed);
      const { walk, f } = me;
      const eye0 = f.controls.eye;
      // EXIT 0, then eight right answers, the last of them at EXIT 8.
      assert.ok(walkLap(me, FORWARD));
      for (let i = 0; i < 8; i++) {
        const loop = walk.logic.state.current;
        assert.ok(loop, `lap ${i + 1}`);
        assert.equal(walk.logic.state.counter, i + 1, `the sign says EXIT ${i + 1}`);
        if (i === 7) {
          if (loop.correct !== lastMove) break;
        }
        assert.ok(walkLap(me, loop.correct, { speed: 2.7 }), `lap ${i + 1} decided`);
        const d = me.decisions.at(-1);
        assert.equal(d.correct, true);
        assert.equal(d.ding, true, 'a right answer dings');
        assert.ok(d.counter <= 8, 'the sign never says 9');
      }
      if (!walk.exitOpen) continue;
      done = true;
      assert.equal(me.decisions.at(-1).ended, 'exit');
      assert.equal(me.decisions.at(-1).move, lastMove);
      assert.equal(walk.stairs.group.visible, true);
      // The cut is at the stair wall, on the far side from the player.
      const wall = walk.space.toWorld(STAIRS.s).w;
      const cut = walk.corridor.cut;
      const keeps = (w) => cut.distanceToPoint(new THREE.Vector3(0, 1, -w)) >= 0;
      assert.ok(keeps(wall - walk.space.dir * 0.5) && !keeps(wall + walk.space.dir * 0.5));
      assert.equal(me.ended, null, 'not over until the stairs are climbed');
      // The wall beside the opening cannot be walked through.
      const side = walk.space.toWorld(STAIRS.s - 0.05, STAIRS.half + 0.2);
      const held = walk.constrain(side.x, -side.w);
      assert.ok(walk.space.toLocal(held.x, -held.z).s <= STAIRS.s - WALL_MARGIN + 1e-9, 'beside the opening is wall');
      const into = walk.space.toWorld(STAIRS.s + 1, 0);
      const went = walk.constrain(into.x, -into.w);
      assert.ok(Math.abs(walk.space.toLocal(went.x, -went.z).s - (STAIRS.s + 1)) < 1e-9, 'the opening is open');
      // Round the corner and up.
      me.to(-1.5, 0);
      let highest = 0;
      let brightest = 0;
      me.onFrame = () => {
        highest = Math.max(highest, f.controls.eye - eye0);
        brightest = Math.max(brightest, f.seen.fade);
      };
      me.to(plan.end - 0.5, 0, 2.7);
      me.wait(2);
      assert.ok(me.ended, 'the walk ends at the top');
      assert.equal(me.ended.ended, 'exit');
      assert.ok(highest > plan.height * 0.9, `the eye climbs (${highest.toFixed(2)} m)`);
      assert.equal(brightest, 1, 'the picture goes white');
      assert.equal(f.controls.eye, eye0, 'the eye is put back');
      assert.ok(!walk.walker.active, 'nobody on the stairs');
      // And the walk can be walked again at once, from the beginning.
      walk.start({ day: dayData(1) });
      assert.equal(walk.exitOpen, false);
      assert.equal(walk.stairs.group.visible, false);
      assert.equal(f.controls.eye, eye0);
      assert.equal(walk.logic.state.counter, 0);
    }
    assert.ok(done, `found a walk whose last right answer is ${lastMove}`);
  }
});

test('a wrong answer at EXIT 8 is EXIT 1 again, and there are no stairs', () => {
  const me = driver(3);
  const { walk } = me;
  walkLap(me, FORWARD);
  for (let i = 0; i < 7; i++) walkLap(me, walk.logic.state.current.correct);
  assert.equal(walk.logic.state.counter, 8);
  const loop = walk.logic.state.current;
  walkLap(me, loop.correct === BACK ? FORWARD : BACK);
  const d = me.decisions.at(-1);
  assert.equal(d.counter, 1);
  assert.equal(d.ding, false);
  assert.equal(walk.exitOpen, false);
  assert.equal(walk.stairs.group.visible, false);
});

test('backdrop mode (the title screen) runs without scoring, and start can be called again and again', () => {
  const f = fakeCtx();
  const walk = createWalk(f.ctx, { rng: seeded(9) });
  for (let i = 0; i < 5; i++) {
    walk.start({ day: dayData(1), backdrop: i % 2 === 0 });
    for (let t = 0; t < 3; t += 0.05) walk.update(0.05);
    assert.equal(walk.exitOpen, false);
  }
  assert.ok(walk.stats().loops >= 0);
});

// The student: "the man stops walking" is an anomaly. So on every lap with no anomaly he
// must come past exactly as in loop zero: set off afresh, himself, in his lane, never
// stopping, never closer, eyes down. Thousands of laps of mixed play.
test('no clean lap ever lacks the man, and on every clean lap he is exactly as in loop zero', () => {
  const plays = [
    (me, move, r) => walkLap(me, move, { speed: 2.7 }),
    (me, move, r) => walkLap(me, move, { speed: 1.1 }),
    (me, move, r) => walkLap(me, move, { backAt: 2 + r() * 20 }),
    (me, move, r) => walkLap(me, move, { pause: r() * 6 }),
    (me, move, r) => walkLap(me, BACK, { behind: true, speed: r() < 0.5 ? 1.0 : 2.7 }),
  ];
  let clean = 0;
  let forced = 0;
  let laps = 0;
  // A day whose way out is far off, so that every walk is long.
  const one = dayData(1);
  // and on which nothing can end it early: what kills has tests of its own.
  const safe = one.walk.pool.filter((id) => !['fingers', 'floorHole', 'crawler', 'stepsBehind', 'manRuns', 'manStops'].includes(id));
  const long = { ...one, walk: { ...one.walk, pool: safe, target: 9999, walker: { ...one.walk.walker, patience: Infinity }, hesitation: { ...one.walk.hesitation, most: Infinity } } };
  for (let seed = 1; seed <= 16; seed++) {
    const r = seeded(seed * 77);
    const me = driver(seed, { day: long });
    const { walk } = me;
    const w = walk.walker;
    walkLap(me, FORWARD); // loop zero
    let lap = null; // what we know of the lap being walked
    const beginLap = () => {
      const loop = walk.logic && walk.logic.state.current;
      lap = loop && { loop, clean: !loop.anomaly, met: false };
      if (!lap) return;
      if (!walk.freshWalker) forced += 1;
      if (lap.clean) {
        assert.ok(walk.freshWalker, 'a clean lap only when the man can be set off afresh');
        assert.ok(w.active, 'set off as the lap begins');
        assert.equal(w.variant, '');
        assert.equal(w.met, false);
      }
    };
    beginLap();
    const people = walk.scene.children.filter((o) => o.name === 'person');
    me.onFrame = () => {
      assert.ok(people.filter((p) => p.visible).length <= 1, 'there is only one of him');
      if (!lap || !lap.clean) return;
      if (w.active) {
        assert.equal(w.variant, '', 'himself');
        assert.equal(Math.abs(w.d), 0.8, 'in his lane');
        if (w.met) lap.met = true;
      }
    };
    // Each decision closes the lap that was walked and opens the next.
    walk.on('decision', () => {
      laps += 1;
      if (lap && lap.clean) {
        clean += 1;
        assert.ok(lap.met, `seed ${seed}, lap ${laps}: a clean lap where the man never came past`);
      }
      beginLap();
    });
    for (let i = 0; i < 200; i++) {
      const loop = walk.logic && walk.logic.state.current;
      if (!loop || walk.exitOpen || me.ended) break;
      const right = r() < 0.75;
      const move = right ? loop.correct : loop.correct === BACK ? FORWARD : BACK;
      plays[Math.floor(r() * plays.length)](me, move, r);
    }
  }
  assert.ok(laps > 3000, `laps walked: ${laps}`);
  assert.ok(clean > 400, `clean laps: ${clean}`);
  console.log(`  ${laps} laps, ${clean} clean, ${forced} had to have an anomaly`);
  assert.ok(forced > 0, 'some laps had to have an anomaly because he was still in view');
});

test('the man as an anomaly: each variant is set off for its lap, plainly seen, and himself again after', () => {
  const variants = Object.values(ANOMALY_BY_ID).filter((a) => a.type === 'walker');
  assert.ok(variants.length >= 6);
  for (const a of variants) {
    let checked = false;
    const one = dayData(1);
    const day = { ...one, walk: { ...one.walk, first: [], pool: [a.id, 'blueDoor', 'chair'] } };
    for (let seed = 1; seed < 400 && !checked; seed++) {
      const me = driver(seed, { day });
      const { walk } = me;
      walkLap(me, FORWARD);
      for (let i = 0; i < 12 && !checked; i++) {
        const loop = walk.logic.state.current;
        if (!loop) break;
        if (loop.anomaly !== a.id) {
          walkLap(me, loop.correct);
          continue;
        }
        const w = walk.walker;
        assert.ok(w.active);
        assert.equal(w.variant, a.variant);
        // Turning back as soon as the lap can be decided: he must have been seen by then.
        const body = w.body;
        let sawHim = false;
        let nearest = Infinity;
        let fastest = 0;
        let lastU = w.u;
        const steps0 = me.f.steps.n;
        const n = me.decisions.length;
        me.onFrame = () => {
          if (me.decisions.length !== n || !w.active || w.variant !== a.variant) return;
          if (w.seen) sawHim = true;
          nearest = Math.min(nearest, Math.hypot(me.f.controls.x - w.x, -me.f.controls.z - w.w));
          fastest = Math.max(fastest, Math.abs(w.u - lastU) * 20);
          lastU = w.u;
        };
        walkLap(me, BACK, { backAt: 1.3, speed: 2.7 });
        me.onFrame = null;
        assert.ok(sawHim, `${a.id}: seen before the player decided`);
        assert.ok(nearest > 0.5, `${a.id}: never touches the player (${nearest.toFixed(2)} m)`);
        if (a.variant === 'stops') assert.equal(fastest, 0, 'he stands still while nobody is near');
        if (a.variant === 'runs') {
          assert.ok(fastest > 4.5, `he runs (${fastest.toFixed(1)} m/s)`);
          assert.ok(me.f.steps.n > steps0, 'loud quick footsteps');
        }
        if (a.variant === 'tall') assert.ok(Math.abs(body.height * body.group.scale.y - 2.45) < 0.01, 'about 2.45 m');
        if (a.variant === 'yellow') assert.ok(body.height < 1.7 && body.group.scale.x > 1.1, 'another build');
        if (!['tall', 'yellow'].includes(a.variant)) assert.equal(body.height, 1.78, 'his own body');
        assert.ok(me.decisions.at(-1).correct);
        // Next lap: himself, unless the lap is another of him, or he is still in view (and
        // then the next lap has an anomaly of its own).
        const next = walk.logic.state.current;
        if (w.active && next && !(ANOMALY_BY_ID[next.anomaly] || {}).variant) {
          assert.ok(w.variant === '' || (!walk.freshWalker && next.anomaly), `${a.id}: ${w.variant} carried into a lap`);
        }
        checked = true;
      }
    }
    assert.ok(checked, `${a.id} was drawn in some walk`);
  }
});

// The student: "the walking guy might just keep walking if you try to stop him and he walks
// right over you". Stand in his way and he does; step aside and he does not.
test('he walks over whoever stays in his way, and the two who come for you come for you', () => {
  const one = dayData(1);
  const only = (id) => ({ ...one, walk: { ...one.walk, first: [], anomalyChance: 1, pool: [id] } });
  // As himself, at EXIT 0: stand in his lane until he comes.
  const stand = (aside) => {
    const me = driver(3);
    const w = me.walk.walker;
    me.to(6, 0.8);
    let pushed = 0;
    for (let i = 0; i < 20 * 40 && !me.ended && !me.walk.dying; i++) {
      me.wait(0.05);
      if (w.push > 0) pushed += 1;
      if (aside && pushed > 3) {
        me.to(me.walk.local.s, -0.9);
        aside = false;
      }
      if (!w.active) break;
    }
    return me.walk.dying;
  };
  assert.equal(stand(false), 'underfoot');
  assert.equal(stand(true), null);
  for (const id of ['manRuns', 'manStops']) {
    const me = driver(4, { day: only(id) });
    walkLap(me, FORWARD);
    assert.equal(me.walk.logic.state.current.anomaly, id);
    me.to(1.2, 0);
    me.to(id === 'manRuns' ? 2 : 8, 0);
    for (let i = 0; i < 20 * 14 && !me.walk.dying; i++) me.wait(0.05);
    assert.equal(me.walk.dying, 'underfoot', id);
    for (let i = 0; i < 20 * 4 && !me.ended; i++) me.wait(0.05);
    assert.equal(me.ended.ended, 'underfoot');
  }
});

// Left mid-climb (another scene set the eye to its own height), then walked again: the old
// lift must not be taken off the new eye height.
test('leaving the stairs half climbed and starting again keeps the eye where the other scene put it', () => {
  const one = dayData(1);
  const short = { ...one, walk: { ...one.walk, target: 1, first: [] } };
  const me = driver(5, { day: short });
  const { walk, f } = me;
  walkLap(me, FORWARD);
  for (let i = 0; i < 6 && !walk.exitOpen; i++) walkLap(me, walk.logic.state.current.correct);
  assert.ok(walk.exitOpen, 'the stairs are there');
  me.to(-1.5, 0);
  me.to(plan.first + 2, 0);
  assert.ok(f.controls.eye > 2, 'part way up');
  f.controls.eye = 1.6; // the city's own height
  walk.start({ day: dayData(1) });
  assert.equal(f.controls.eye, 1.6);
});

// --- EXIT 0, hesitating, guessing and giving up -----------------------------------------------------

test('EXIT 0 has no way back: a wall, as long as the baseline lasts, and then it is gone', () => {
  const me = driver(5);
  const { walk, f } = me;
  assert.equal(walk.entryWall.group.visible, true);
  const start = { x: f.controls.x, z: f.controls.z };
  // Straight at the door behind, from everywhere in the passage, for a good while.
  for (const s of [-1.5, -0.6, -2.5]) {
    me.to(s, -20);
    assert.ok(f.controls.x >= -chain.MID - 1e-9, 'the line behind cannot be crossed');
  }
  me.to(8, 0); // to the corridor and back again
  me.to(-1.5, -20);
  me.wait(30);
  assert.equal(me.decisions.length, 0, 'nothing has been decided');
  assert.equal(walk.stats().hesitations, 0, 'and EXIT 0 is for looking: no hurry');
  assert.ok(start.x > -chain.MID + 0.5, 'the walk begins a step in from the door');
  assert.ok(walkLap(me, FORWARD));
  assert.equal(walk.entryWall.group.visible, false, 'gone with the first line');
  assert.equal(walk.logic.state.counter, 1);
  // From here on there is a way back.
  assert.ok(walkLap(me, BACK));
});

test('the man at EXIT 0 never walks through the wall', () => {
  const me = driver(11);
  const { walk } = me;
  let nearest = Infinity;
  me.onFrame = () => {
    if (walk.walker.active) nearest = Math.min(nearest, walk.walker.x - walk.entryWall.x);
  };
  me.wait(60);
  assert.ok(nearest > 0.3 && nearest < 1.2, `he comes to ${nearest.toFixed(2)} m from it, and stops`);
});

test('standing still, or going round in circles, is noted quickly, and eight times is the end of the walk', () => {
  for (const circling of [false, true]) {
    const me = driver(7);
    const { walk } = me;
    walkLap(me, FORWARD);
    me.to(-1.5, 0);
    me.to(4, -0.7);
    let first = -1;
    let t = 0;
    for (; t < 90 && !me.ended; t += 0.05) {
      if (circling) {
        const a = t * 4;
        const at = walk.space.toWorld(4 + 0.45 * Math.sin(a), -0.7 + 0.45 * Math.cos(a));
        me.tick(at.x, at.w, 2.7);
      } else me.tick();
      if (first < 0 && walk.stats().hesitations > 0) first = t;
    }
    assert.ok(first > 1.5 && first < 5, `${circling ? 'circling' : 'standing'}: noted after ${first.toFixed(1)} s`);
    assert.ok(me.ended, 'and it ends');
    assert.equal(me.ended.ended, 'slow');
    assert.ok(t > 20 && t < 60, `after ${t.toFixed(0)} s`);
  }
});

test('an ordinary walk, with a look round now and then, is never noted', () => {
  const me = driver(21);
  const { walk } = me;
  walkLap(me, FORWARD);
  for (let i = 0; i < 12 && walk.logic && !walk.exitOpen; i++) walkLap(me, walk.logic.state.current.correct, { pause: 1.2, speed: 2 });
  assert.equal(walk.stats().hesitations, 0);
});

test('turning back at the corner without looking never gets anywhere', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const me = driver(seed);
    const { walk } = me;
    walkLap(me, FORWARD);
    let best = 0;
    for (let i = 0; i < 60 && !me.ended; i++) {
      me.to(-1.5, -3.6); // under a metre past the line, and back over it
      me.to(-1.5, -6);
      if (walk.logic) best = Math.max(best, walk.logic.state.counter);
    }
    assert.ok(best <= 4, `seed ${seed}: EXIT ${best}`);
    assert.ok(!me.ended || me.ended.ended !== 'exit');
  }
});

test('giving up ends the walk, once, and not behind the title screen', () => {
  const me = driver(3);
  walkLap(me, FORWARD);
  me.to(4, 0);
  assert.equal(me.walk.forfeit(), true);
  assert.equal(me.walk.forfeit(), false);
  assert.equal(me.ended, null, 'the lights go first');
  me.wait(4);
  assert.equal(me.ended.ended, 'forfeit');
  assert.equal(me.walk.forfeit(), false, 'nothing left to give up');
  const f = fakeCtx();
  const title = createWalk(f.ctx, { rng: seeded(9) });
  title.start({ day: dayData(1), backdrop: true });
  assert.equal(title.forfeit(), false);
  assert.equal(title.entryWall.group.visible, false);
});
