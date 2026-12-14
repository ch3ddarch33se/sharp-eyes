import * as THREE from 'three';
import { buildCorridor, CORRIDOR } from './props/corridor.js';
import { createAnomalyFx, anomalyPlace } from './props/anomalyFx.js';
import { makePerson, PEOPLE } from './props/people.js';
import { ANOMALY_BY_ID, RANDOM_POOL } from '../data/anomalies.js';
import { SCREEN_TEXT } from '../data/canon.js';
import { dayData, CLOCK, BAND_LINES, CARDS } from '../data/days.js';
import { createLoopLogic, FORWARD, BACK } from '../game/loopLogic.js';
import { createLoopSpace, hiddenAtSeams } from '../game/loopSpace.js';
import { createHesitation, clockAfter, falseExitChance } from '../game/walkRules.js';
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
//
// On top of that, the things that make it tense (their numbers are in src/data/days.js):
//   hesitation  standing still fills a meter on the band; full, it is noted
//   the clock   every loop is a minute outside; too many and you are late
//   the walker  passes on every loop, eyes down; look it in the face and things change
//   the offer   after enough mistakes the hallway shows a way out that is not one

const HAZE = '#dfe1e1';
const SEE = 17; // metres: beyond this the corridor is lost in the haze
const HAZE_FROM = 4;
const BACK_LINE = 3; // walk this far back past the start of a loop to turn back
const WALL_MARGIN = 0.36;
const START_S = 0.6; // where a walk begins: the first EXIT sign is just ahead
const EXIT_S = 22; // the way out, on the loop that has it (out of sight when that loop begins)
const EXIT_HALF = 0.62; // half the width of the way out
const WALK_SPEED = 2.7;
const WALKER_LANE = 0.8; // how far to the walker's own left of centre it keeps
const WALKER_RADIUS = 0.55;
const STARE_RANGE = 7; // metres: nearer than this, looking at its face counts
const STARE_MISS = 0.2; // metres: how close to the middle of the face the reticle must be
const FACE_UP = 0.16; // metres from a person's neck to the middle of their face
const WALKER_WAIT = 0.9; // metres short of the end wall where a walker stops, on the loop with the way out
const WALKER_ASIDE = 0.98; // and how far from the middle of the corridor it stands there
const MOVING_SPEED = 0.5; // slower than this counts as standing still
const DIM_MOST = 0.5;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (t) => t * t * (3 - 2 * t);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createWalk(ctx, { rng = Math.random } = {}) {
  const { view, controls, hud } = ctx;
  const { L, W, H } = CORRIDOR;
  const FX = CORRIDOR.FALSE_EXIT;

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

  // --- The walker: grey coat, no band, eyes on the floor.
  const walkerBody = makePerson(PEOPLE.greyCoat);
  walkerBody.group.visible = false;
  scene.add(walkerBody.group);
  const walker = {
    active: false,
    wait: 0, // seconds until the next one sets off
    w: 0, // world position along the corridor
    x: 0,
    go: -1, // which way it is walking along w
    phase: 0,
    pause: 0, // seconds left standing still
    willStop: false,
    stareT: 0,
    stared: false, // already looked in the face on this pass
    turn: 0, // 0..1 its head turned toward the player
    level: 0, // how many times it has been looked in the face: it keeps closer each time
  };
  const headAt = new THREE.Vector3();
  const lookDir = new THREE.Vector3();

  // The scene and the rules must agree on what a loop can contain: anything the scene
  // cannot show, or cannot put in place unseen, is left out of the draw.
  const seams = { L, backLine: BACK_LINE };
  function usable(a) {
    if (!a || !anomalyFx.canShow(a.id)) return false;
    const place = anomalyPlace(a);
    if (!place) return false;
    if (a.trigger) return place.s - BACK_LINE > a.trigger && place.s < L - 2;
    return hiddenAtSeams(place.s, a.sight ?? SEE, seams);
  }
  const usablePool = RANDOM_POOL.filter((a) => {
    const ok = usable(a);
    if (!ok && import.meta.env.DEV) console.warn(`Anomaly "${a.id}" cannot be placed unseen; left out`);
    return ok;
  });
  const canOffer = usable(ANOMALY_BY_ID.falseExit);

  const listeners = { decision: new Set(), end: new Set(), loop: new Set(), flicker: new Set(), noted: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  // --- State ---
  const space = createLoopSpace({ L, backLine: BACK_LINE });
  let cfg = dayData(1).walk;
  let signStep = 1; // what one right answer adds to the number on the EXIT signs
  let pool = usablePool;
  let logic = null;
  let walk = null; // whole-walk tallies
  let hesitation = createHesitation();
  let firstQueue = []; // anomalies for the loops straight after loop zero
  let armed = null; // an anomaly that happens when the player comes near: { id, s, trigger }
  let exitOpen = false;
  let leaving = -1; // seconds into walking out, or -1
  let taken = -1; // seconds since stepping into the false exit, or -1
  let backdrop = false; // true behind the title screen: nothing is scored
  let dim = 0; // how far the lights are down, 0..1
  let dimHold = 0; // seconds the lights stay down
  const bandQueue = []; // messages waiting for the band
  let bandBusy = 0;

  const playerW = () => -controls.z;
  const local = () => space.toLocal(playerW(), controls.x);

  function placeFrame() {
    const f = space.frames().current;
    loopFrame.position.set(0, 0, -f.origin);
    loopFrame.rotation.y = f.dir > 0 ? 0 : Math.PI;
    loopFrame.updateMatrixWorld(true);
  }

  // The band says one thing at a time.
  function bandSay(text) {
    if (backdrop || !text) return;
    bandQueue.push(text);
  }
  function updateBand(dt) {
    bandBusy = Math.max(0, bandBusy - dt);
    if (bandBusy > 0 || !bandQueue.length) return;
    hud.bandWarn(bandQueue.shift(), 2200);
    bandBusy = 2.4;
  }

  function showClock() {
    if (backdrop) return;
    const c = clockAfter(logic.state.loopsWalked, CLOCK);
    hud.setClock(c.text, c.late);
    if (c.late && !walk.late) bandSay(BAND_LINES.late);
    walk.late = c.late;
    walk.lateMinutes = c.lateMinutes;
  }

  // --- The walker -------------------------------------------------------------------------------

  // A new pass begins out of sight ahead, coming the other way.
  function spawnWalker() {
    const dir = space.dir;
    walker.active = true;
    walker.go = -dir;
    walker.w = playerW() + dir * (SEE + 2 + rng() * 3);
    // Its own left of centre, which is the player's right; closer each time it has been stared at.
    walker.x = dir * Math.max(0.15, WALKER_LANE - 0.22 * walker.level);
    walker.phase = rng() * 6;
    walker.pause = 0;
    walker.willStop = rng() < (cfg.walker.stopChance || 0) || walker.level >= 3;
    walker.stareT = 0;
    walker.stared = false;
    walker.turn = 0;
  }

  // Would the walker, standing at (x, w), be closer to the player than it is allowed to
  // come, and closer than it is now?
  function crowds(x, w) {
    const pw = playerW();
    const next = Math.hypot(controls.x - x, pw - w);
    return next < WALKER_RADIUS + 0.04 && next < Math.hypot(controls.x - walker.x, pw - walker.w);
  }

  function updateWalker(dt) {
    if (!walker.active) {
      walkerBody.group.visible = false;
      // The next one sets off a little after the last has gone, always from out of sight.
      walker.wait -= dt;
      if (walker.wait <= 0 && !exitOpen) spawnWalker();
      return;
    }
    const pw = playerW();
    const ahead = (pw - walker.w) * walker.go; // > 0 while it is still coming toward the player
    const dist = Math.hypot(pw - walker.w, controls.x - walker.x);

    // Now and then it stops for a moment a few metres away. It never does anything else.
    if (walker.willStop && ahead > 0 && dist < 4.2) {
      walker.willStop = false;
      walker.pause = 2.4;
    }
    let speed = cfg.walker.speed || 1.25;
    if (walker.pause > 0) {
      walker.pause -= dt;
      speed = 0;
    }
    // On the loop with the way out, a walker going the player's way comes to the end wall
    // and stops beside the door, eyes down. The door is not for it.
    if (exitOpen && walker.go === space.dir) {
      const ws = space.dir * (walker.w - space.origin);
      const stopAt = EXIT_S - WALKER_WAIT;
      if (ws > stopAt - 5) {
        const side = walker.x * space.dir >= 0 ? 1 : -1; // loop-local side it is already on
        const wantX = space.dir * side * WALKER_ASIDE;
        const nextX = walker.x + clamp(wantX - walker.x, -0.5 * dt, 0.5 * dt);
        if (!crowds(nextX, walker.w)) walker.x = nextX;
      }
      if (ws >= stopAt) {
        speed = 0;
        walker.w = space.origin + space.dir * stopAt;
      }
    }
    // Someone standing in its way: it stops in front of them and waits, eyes down. It never
    // walks through the player and never pushes them.
    if (speed > 0 && crowds(walker.x, walker.w + walker.go * speed * dt)) speed = 0;
    walker.w += walker.go * speed * dt;
    walker.phase += speed * dt * 2.6;
    walkerBody.setWalk(walker.phase, speed > 0 ? 1 : 0);

    // Gone into the haze: the pass is over. (Walking away, that is as soon as it cannot be
    // seen; still coming, only if the player has turned and left it far behind.)
    const goingAway = (walker.w - pw) * walker.go > 0;
    if (dist > (goingAway ? SEE + 1 : SEE + 8)) {
      walker.active = false;
      walker.wait = 1.5 + rng() * 3;
      walkerBody.group.visible = false;
      return;
    }
    const bodyYaw = walker.go > 0 ? 0 : Math.PI;
    walkerBody.group.visible = true;
    walkerBody.group.position.set(walker.x, 0, -walker.w);
    walkerBody.group.rotation.y = bodyYaw;

    // Looking it in the face.
    headAt.set(0, FACE_UP, 0); // the head's own origin is the neck
    walkerBody.head.localToWorld(headAt);
    view.camera.getWorldDirection(lookDir);
    headAt.sub(view.camera.position);
    const headDist = headAt.length();
    // How far the line of sight passes from the middle of its face.
    const along = headAt.dot(lookDir);
    const miss = along > 0 ? Math.sqrt(Math.max(0, headDist * headDist - along * along)) : Infinity;
    const faceVisible = ahead > -0.4; // you cannot see the face of someone who has passed
    if (!backdrop && !walker.stared && faceVisible && headDist < STARE_RANGE && miss < STARE_MISS) {
      walker.stareT += dt;
      if (walker.stareT >= (cfg.walker.stareSeconds || 0.9)) stare();
    } else {
      walker.stareT = Math.max(0, walker.stareT - dt * 2);
    }
    // After that it looks back for a moment. Eyes down again when it walks on.
    const want = walker.stared && walker.pause > 0 ? 1 : 0;
    walker.turn += (want - walker.turn) * Math.min(1, dt * 3);
    const toPlayer = wrapAngle(Math.atan2(-(controls.x - walker.x), -(controls.z + walker.w)) - bodyYaw);
    walkerBody.setHeadYaw(clamp(toPlayer, -1.1, 1.1) * walker.turn);
    walkerBody.setHeadPitch(0.42 * (1 - walker.turn) + 0.04 * walker.turn);
  }

  // The player looked a walker in the face. Nothing attacks; things get worse.
  function stare() {
    walker.stared = true;
    walker.level += 1;
    walker.pause = 2.2;
    walk.stares += 1;
    dimHold = 5;
    bandSay(SCREEN_TEXT.neverTrust.toUpperCase());
    if (hesitation.spike(cfg.hesitation.stareSpike ?? 0.6)) noteHesitation();
    emit('flicker');
  }

  function noteHesitation() {
    walk.hesitations += 1;
    bandSay(BAND_LINES.hesitation);
    emit('noted', walk.hesitations);
  }

  // --- Loops --------------------------------------------------------------------------------------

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
    if (!backdrop) {
      if (exitOpen) hud.setObjective(OBJECTIVES.exit);
      else if (loop) hud.setObjective(OBJECTIVES[loop.kind === 'baseline' ? 'loopZero' : 'decide']);
    }
    emit('loop', loop);
  }

  // The end wall has just been put across the corridor, out of sight. A walker beyond it
  // (also out of sight) would have to come through it: it is not there any more.
  function clearBeyondExit() {
    if (exitOpen && walker.active && space.dir * (walker.w - space.origin) > EXIT_S - WALKER_WAIT) {
      walker.active = false;
      walkerBody.group.visible = false;
    }
  }

  function start({ day, backdrop: asBackdrop = false } = {}) {
    cfg = (day || dayData(1)).walk;
    backdrop = !!asBackdrop;
    signStep = cfg.signStep || 1;
    const allowed = new Set(cfg.pool || []);
    pool = cfg.pool ? usablePool.filter((a) => allowed.has(a.id)) : usablePool;
    logic = createLoopLogic({ pool, rng, target: cfg.target || 8, anomalyChance: cfg.anomalyChance ?? 0.6 });
    hesitation = createHesitation(cfg.hesitation);
    firstQueue = (cfg.first || []).filter((id) => usable(ANOMALY_BY_ID[id]));
    walk = { seconds: 0, hesitations: 0, stares: 0, late: false, lateMinutes: 0, offered: 0, lastOffer: false };
    armed = null;
    exitOpen = false;
    leaving = -1;
    taken = -1;
    dim = 0;
    dimHold = 0;
    bandQueue.length = 0;
    bandBusy = 0;
    walker.active = false;
    walker.wait = 0.5;
    walker.level = 0;
    walkerBody.group.visible = false;
    space.reset(1);
    hud.resetWalkUi();
    controls.canMove = true;
    controls.frozen = false;
    controls.speed = WALK_SPEED;
    controls.minPitch = -1.25;
    corridor.setFalseExit(0);
    corridor.setExitCount(0);
    corridor.setTileColor(cfg.tile || CORRIDOR.TILE_BASELINE);
    controls.setPose({ x: 0, z: -START_S, yaw: 0, pitch: 0 });
    exit.visible = false;
    if (!backdrop) {
      hud.setMeter(0);
      showClock();
      hud.setBandLine(SCREEN_TEXT.beginsClean.toUpperCase(), 4500);
    }
    showLoop(logic.begin());
  }

  // The player crossed a line. The only thing that may be seen to happen is the EXIT sign
  // ahead changing its number: the corridor is the same one loop along, and the next
  // loop's difference is further off than it can be made out.
  function commit(ev) {
    controls.shift(0, -ev.shift);
    if (walker.active) walker.w += ev.shift; // it stays where it was, relative to the player
    if (exitOpen || !logic || logic.state.ended) {
      placeFrame(); // nothing left to decide: the way out is ahead, whichever way you face
      clearBeyondExit();
      return;
    }
    // What the next loop will hold, if the rules have something particular in mind.
    const st = logic.state;
    if (!st.queued) {
      if (firstQueue.length) {
        logic.queueAnomaly(firstQueue.shift());
      } else if (canOffer && st.zeroDone && !walk.lastOffer && !backdrop) {
        const p = falseExitChance({ resets: st.resets, hesitations: walk.hesitations }, cfg.falseExit);
        if (p > 0 && rng() < p) logic.queueAnomaly('falseExit');
      }
    }
    const result = logic.decide(ev.move);
    walk.lastOffer = !!(result.next && result.next.anomaly === 'falseExit');
    if (walk.lastOffer) walk.offered += 1;
    corridor.setExitCount(result.counter * signStep);
    if (result.ended === 'exit') {
      exitOpen = true;
      clearBeyondExit();
    }
    showClock();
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
      if (leaving >= 1.1) finish('exit');
      return;
    }
    if (taken >= 0) {
      // Up the stairs into the daylight. It is not a way out.
      taken += dt;
      hud.setFade('#fff6d8', smooth(clamp(taken / 1.1, 0, 1)));
      hud.setCenterText(CARDS.walker.lines[0], smooth(clamp((taken - 0.9) / 1.0, 0, 1)));
      if (taken >= 4.2) finish('walker');
      return;
    }

    walk.seconds += dt;
    const ev = space.step(playerW(), controls.yaw);
    if (ev) commit(ev);
    anomalyFx.update(dt);
    updateWalker(dt);
    updateBand(dt);

    const p = local();
    if (armed && Math.abs(armed.s - p.s) <= armed.trigger) {
      anomalyFx.set(armed.id, { dir: space.dir, frame: loopFrame });
      armed = null;
      emit('flicker');
    }

    // The lights: down for a while after a walker has been looked in the face.
    dimHold = Math.max(0, dimHold - dt);
    dim += ((dimHold > 0 ? 1 : 0) - dim) * Math.min(1, dt * (dimHold > 0 ? 5 : 0.6));
    if (!backdrop) hud.setDim(dim * DIM_MOST);

    // Hesitation: not on loop zero (that one is for looking), not once the way out is open.
    const loop = logic.state.current;
    const counting = !backdrop && !exitOpen && !!loop && loop.kind !== 'baseline';
    const v = controls.velocity;
    if (hesitation.update(dt, { moving: Math.hypot(v.x, v.z) > MOVING_SPEED, active: counting })) noteHesitation();
    if (!backdrop) hud.setMeter(hesitation.level);

    // Into the opening in the wall: taken.
    if (anomalyFx.current === 'falseExit' && p.x * FX.side > W / 2 + 0.12) {
      taken = 0;
      controls.canMove = false;
      controls.stop();
      hud.setObjective('');
      return;
    }
    // Through the doorway: out.
    if (exitOpen && p.s >= EXIT_S - 0.45 && Math.abs(p.x) < EXIT_HALF) {
      leaving = 0;
      controls.canMove = false;
      controls.stop();
    }
  }

  function finish(ended) {
    const snap = logic.snapshot();
    leaving = -1;
    taken = -1;
    logic = null;
    walker.active = false;
    walkerBody.group.visible = false;
    hud.setDim(0);
    hud.setMeter(null);
    emit('end', { ended, ...stats(snap) });
  }

  // Straight walls, so staying inside them is a clamp: pushing into a wall slides along it.
  function constrain(x, z) {
    const lim = W / 2 - WALL_MARGIN;
    const { min, max } = space.limits();
    const offered = anomalyFx.current === 'falseExit';

    // How far along the corridor the player may be, given where they are across it.
    const along = (w, lx) => {
      w = clamp(w, min, max);
      if (exitOpen) {
        // The end wall, with its doorway.
        const inDoor = Math.abs(lx) < EXIT_HALF - 0.05;
        const stop = inDoor ? EXIT_S + 0.4 : EXIT_S - WALL_MARGIN;
        if (space.dir * (w - space.origin) > stop) w = space.origin + space.dir * stop;
      }
      return w;
    };

    // Round the walker, never through it.
    let w = -z;
    let nearWalker = false;
    if (walker.active) {
      const dx = x - walker.x;
      const dw = w - walker.w;
      const d = Math.hypot(dx, dw);
      if (d < WALKER_RADIUS) {
        nearWalker = true;
        if (d > 1e-4) {
          x = walker.x + (dx / d) * WALKER_RADIUS;
          w = walker.w + (dw / d) * WALKER_RADIUS;
        } else {
          w = walker.w - walker.go * WALKER_RADIUS; // exactly on it: step out in front
        }
      }
    }

    w = clamp(w, min, max);
    const s = space.dir * (w - space.origin);
    let lx = space.dir * x; // loop-local: positive is the walker's right
    // The opening of the false exit, when it is there: one step through the wall.
    const inOpening = offered && s > FX.s0 + 0.28 && s < FX.s1 - 0.28;
    const deep = offered && lx * FX.side > lim; // already inside the opening
    if (inOpening || deep) {
      lx = FX.side < 0 ? clamp(lx, -(W / 2 + 0.6), lim) : clamp(lx, -lim, W / 2 + 0.6);
      if (lx * FX.side > lim) w = space.origin + space.dir * clamp(s, FX.s0 + 0.28, FX.s1 - 0.28);
    } else {
      lx = clamp(lx, -lim, lim);
    }
    w = along(w, lx);
    let nx = space.dir * lx;

    // Pinned between the walker and a wall: the wall wins, and the player is slid along
    // the corridor until they are clear of it.
    if (nearWalker) {
      const dx = nx - walker.x;
      const dw = w - walker.w;
      if (Math.hypot(dx, dw) < WALKER_RADIUS - 1e-3) {
        const rest = Math.sqrt(Math.max(0, WALKER_RADIUS * WALKER_RADIUS - dx * dx));
        const sign = dw !== 0 ? Math.sign(dw) : -walker.go;
        w = along(walker.w + sign * rest, lx);
      }
    }
    return { x: nx, z: -w };
  }

  function stats(snap = logic ? logic.snapshot() : {}) {
    return {
      resets: snap.resets || 0,
      turns: snap.turns || 0,
      loops: snap.loopsWalked || 0,
      hesitations: walk ? walk.hesitations : 0,
      stares: walk ? walk.stares : 0,
      lateMinutes: walk ? walk.lateMinutes : 0,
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
    walker,
    get pool() {
      return pool;
    },
    get logic() {
      return logic;
    },
    get hesitation() {
      return hesitation;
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
    get dim() {
      return dim;
    },
    SEE,
  };
}

export { FORWARD, BACK };
