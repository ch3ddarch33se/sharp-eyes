import * as THREE from 'three';
import { buildCorridor, CORRIDOR } from './props/corridor.js';
import { createAnomalyFx, anomalyPlace } from './props/anomalyFx.js';
import { ANOMALY_BY_ID, RANDOM_POOL } from '../data/anomalies.js';
import { createLoopLogic, FORWARD, BACK } from '../game/loopLogic.js';
import { createLoopSpace, hiddenAtSeams } from '../game/loopSpace.js';
import { OBJECTIVES } from '../data/uiText.js';

// The morning walk: a hallway that never ends.
//
// The corridor is one pattern repeated for ever, the same in both directions, and you can
// only see so far down it. Walk past the end of a loop and you are slid back by exactly
// one loop: nothing moves on screen. Turn round and walk back past the start and the next
// loop simply begins the way you are now walking. There is no cut, blink or turn.
// (The sums are in src/game/loopSpace.js.)
//
// What each loop contains is decided by src/game/loopLogic.js: loop zero is the baseline,
// then every loop is either the same again or has one thing from src/data/anomalies.js.
// Different: turn back. Same: keep walking. Eight right in a row and the exit is there.

const HAZE = '#dfe1e1';
const SEE = 17; // metres: beyond this the corridor is lost in the haze
const HAZE_FROM = 4;
const BACK_LINE = 3; // walk this far back past the start of a loop to turn back
const WALL_MARGIN = 0.36;
const START_S = 0.6; // where a walk begins: the first EXIT sign is just ahead
const EXIT_S = 22; // the way out, on the loop that has it (out of sight when that loop begins)
const EXIT_HALF = 0.62; // half the width of the way out
const WALK_SPEED = 2.7;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createWalk(ctx, { rng = Math.random } = {}) {
  const { view, controls, hud } = ctx;
  const { L, W, H } = CORRIDOR;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, HAZE_FROM, SEE);

  const corridor = buildCorridor();
  scene.add(corridor.group);

  // Everything that belongs to the loop being walked (its anomaly, its way out) lives in
  // this group, whose coordinates are the loop's own: x to the walker's right, z = -s.
  const loopFrame = new THREE.Group();
  loopFrame.rotation.order = 'YXZ';
  scene.add(loopFrame);
  const anomalyFx = createAnomalyFx(corridor, ANOMALY_BY_ID);

  // Light for people only; the corridor itself is painted, not lit.
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9b4b0', 2.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.1);
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -3;
  sun.shadow.camera.right = 3;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 12;
  scene.add(sun, sun.target);
  const applyQuality = (name) => {
    sun.castShadow = name === 'high';
    corridor.shadowSheet.visible = name === 'high';
  };
  applyQuality(view.quality);
  view.onQuality(applyQuality);

  // --- The way out: a wall across the corridor with an open, lit doorway. Only there on
  // the loop after the eighth right answer, and put in place while it is out of sight.
  const exit = new THREE.Group();
  {
    const wallMat = new THREE.MeshBasicMaterial({ color: '#d9dbdb' });
    const sideW = W / 2 - EXIT_HALF;
    for (const side of [-1, 1]) {
      const piece = new THREE.Mesh(new THREE.PlaneGeometry(sideW, H), wallMat);
      piece.position.set(side * (EXIT_HALF + sideW / 2), H / 2, 0);
      exit.add(piece);
    }
    const doorH = 2.15;
    const over = new THREE.Mesh(new THREE.PlaneGeometry(EXIT_HALF * 2, H - doorH), wallMat);
    over.position.set(0, doorH + (H - doorH) / 2, 0);
    const frameMat = new THREE.MeshBasicMaterial({ color: '#f2c318' });
    const jambGeo = new THREE.BoxGeometry(0.07, doorH, 0.07);
    const jambA = new THREE.Mesh(jambGeo, frameMat);
    jambA.position.set(-EXIT_HALF, doorH / 2, 0.03);
    const jambB = jambA.clone();
    jambB.position.x = EXIT_HALF;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(EXIT_HALF * 2 + 0.14, 0.07, 0.07), frameMat);
    lintel.position.set(0, doorH + 0.035, 0.03);
    // Daylight beyond the doorway.
    const day = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    day.position.set(0, H / 2, -1.2);
    const spill = new THREE.Mesh(
      new THREE.PlaneGeometry(EXIT_HALF * 2 + 0.5, 1.6).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }),
    );
    spill.position.set(0, 0.006, 0.8);
    const sideMat = new THREE.MeshBasicMaterial({ color: '#f4f4f1', side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.PlaneGeometry(1.2, doorH).rotateY(Math.PI / 2), sideMat);
      cheek.position.set(side * EXIT_HALF, doorH / 2, -0.6);
      exit.add(cheek);
    }
    exit.add(over, jambA, jambB, lintel, day, spill);
    exit.position.z = -EXIT_S;
    exit.visible = false;
    loopFrame.add(exit);
  }

  // The scene and the rules must agree on what a loop can contain: anything the scene
  // cannot show, or cannot put in place unseen, is left out of the draw.
  const seams = { L, backLine: BACK_LINE };
  function usable(a) {
    if (!anomalyFx.canShow(a.id)) return false;
    const place = anomalyPlace(a);
    if (!place) return false;
    if (a.trigger) return place.s - BACK_LINE > a.trigger && place.s < L - 2;
    return hiddenAtSeams(place.s, a.sight ?? SEE, seams);
  }
  const pool = RANDOM_POOL.filter((a) => {
    const ok = usable(a);
    if (!ok && import.meta.env.DEV) console.warn(`Anomaly "${a.id}" cannot be placed unseen; left out`);
    return ok;
  });

  const listeners = { decision: new Set(), end: new Set(), loop: new Set(), flicker: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  // --- State ---
  const space = createLoopSpace({ L, backLine: BACK_LINE });
  let logic = null;
  let walk = null; // whole-walk tallies
  let armed = null; // an anomaly that happens when the player comes near: { id, s, trigger }
  let exitOpen = false;
  let leaving = -1; // seconds into walking out, or -1

  const playerW = () => -controls.z;
  const local = () => space.toLocal(playerW(), controls.x);

  function placeFrame() {
    const f = space.frames().current;
    loopFrame.position.set(0, 0, -f.origin);
    loopFrame.rotation.y = f.dir > 0 ? 0 : Math.PI;
    loopFrame.updateMatrixWorld(true);
  }

  // Begin a loop: put its one difference (if any) in place, out of sight.
  function showLoop(loop) {
    placeFrame();
    armed = null;
    anomalyFx.set(null);
    const a = loop && loop.anomaly ? ANOMALY_BY_ID[loop.anomaly] : null;
    if (a && a.trigger) {
      armed = { id: a.id, s: anomalyPlace(a).s, trigger: a.trigger };
    } else if (a) {
      anomalyFx.set(a.id, { dir: space.dir, frame: loopFrame });
    }
    exit.visible = exitOpen;
    if (exitOpen) hud.setObjective(OBJECTIVES.exit || '');
    else if (loop) hud.setObjective(OBJECTIVES[loop.kind === 'baseline' ? 'loopZero' : 'decide']);
    emit('loop', loop);
  }

  function start() {
    logic = createLoopLogic({ pool, rng });
    walk = { seconds: 0, hesitations: 0 };
    armed = null;
    exitOpen = false;
    leaving = -1;
    space.reset(1);
    hud.resetWalkUi();
    controls.canMove = true;
    controls.frozen = false;
    controls.speed = WALK_SPEED;
    controls.minPitch = -1.25;
    corridor.setFalseExit(0);
    corridor.setExitCount(0);
    corridor.setTileColor(CORRIDOR.TILE_BASELINE);
    controls.setPose({ x: 0, z: -START_S, yaw: 0, pitch: 0 });
    exit.visible = false;
    showLoop(logic.begin());
  }

  // The player crossed a line. The only thing that may be seen to happen is the EXIT sign
  // ahead changing its number: the corridor is the same one loop along, and the next
  // loop's difference is further off than it can be made out.
  function commit(ev) {
    controls.shift(0, -ev.shift);
    if (exitOpen || !logic || logic.state.ended) {
      placeFrame(); // nothing left to decide: the way out is ahead, whichever way you face
      return;
    }
    const result = logic.decide(ev.move);
    corridor.setExitCount(result.counter);
    if (result.ended === 'exit') exitOpen = true;
    showLoop(result.next);
    emit('decision', result);
  }

  function update(dt) {
    if (!logic) return;
    const z = controls.z;
    sun.position.set(0.5, 6, z + 0.4);
    sun.target.position.set(0, 0, z);
    corridor.shadowSheet.position.z = z;

    if (leaving >= 0) {
      leaving += dt;
      hud.setFade('#fff', clamp(leaving / 0.9, 0, 1));
      if (leaving >= 1.1) {
        leaving = -1;
        const snap = logic.snapshot();
        logic = null;
        emit('end', { ended: 'exit', ...stats(snap) });
      }
      return;
    }

    walk.seconds += dt;
    const ev = space.step(playerW(), controls.yaw);
    if (ev) commit(ev);
    anomalyFx.update(dt);

    const p = local();
    if (armed && Math.abs(armed.s - p.s) <= armed.trigger) {
      anomalyFx.set(armed.id, { dir: space.dir, frame: loopFrame });
      armed = null;
      emit('flicker');
    }
    // Through the doorway: out.
    if (exitOpen && p.s >= EXIT_S - 0.45 && Math.abs(p.x) < EXIT_HALF) {
      leaving = 0;
      controls.canMove = false;
      controls.stop();
    }
  }

  // Straight walls, so staying inside them is a clamp: pushing into a wall slides along it.
  function constrain(x, z) {
    const lim = W / 2 - WALL_MARGIN;
    let nx = clamp(x, -lim, lim);
    const { min, max } = space.limits();
    let w = clamp(-z, min, max);
    if (exitOpen) {
      // The end wall, with its doorway.
      const s = space.dir * (w - space.origin);
      const lx = space.dir * nx;
      const inDoor = Math.abs(lx) < EXIT_HALF - 0.05;
      const stop = inDoor ? EXIT_S + 0.4 : EXIT_S - WALL_MARGIN;
      if (s > stop) w = space.origin + space.dir * stop;
    }
    return { x: nx, z: -w };
  }

  function stats(snap = logic ? logic.snapshot() : {}) {
    return {
      resets: snap.resets || 0,
      turns: snap.turns || 0,
      loops: snap.loopsWalked || 0,
      hesitations: walk ? walk.hesitations : 0,
      walkSeconds: walk ? walk.seconds : 0,
    };
  }

  return {
    name: 'hallway',
    scene,
    far: 60,
    start,
    update,
    constrain,
    on(name, fn) {
      listeners[name].add(fn);
      return () => listeners[name].delete(fn);
    },
    stats,
    corridor,
    anomalyFx,
    loopFrame,
    space,
    pool,
    get logic() {
      return logic;
    },
    // Where the player is in the loop being walked: { s, x }.
    get local() {
      return local();
    },
    get exitOpen() {
      return exitOpen;
    },
    get armed() {
      return armed && armed.id;
    },
    SEE,
  };
}

export { FORWARD, BACK };
