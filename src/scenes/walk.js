import * as THREE from 'three';
import { buildCorridor, CORRIDOR } from './props/corridor.js';
import { createAnomalyFx, anomalyPlace } from './props/anomalyFx.js';
import { makePerson, PEOPLE } from './props/people.js';
import { ANOMALY_BY_ID, RANDOM_POOL } from '../data/anomalies.js';
import { SCREEN_TEXT } from '../data/canon.js';
import { dayData, CLOCK, BAND_LINES, CARDS } from '../data/days.js';
import { createLoopLogic, FORWARD, BACK } from '../game/loopLogic.js';
import { createLoopSpace, hiddenFromLines } from '../game/loopSpace.js';
import { createHesitation, clockAfter, falseExitChance } from '../game/walkRules.js';
import { OBJECTIVES } from '../data/uiText.js';

// The morning walk: a hallway that never ends.
//
// The hallway is a short entry passage, a corner, the long main corridor, another corner
// and another passage, which leads round a corner into the same main corridor again. There
// is no fog: walls hide what is round each corner. Halfway along each passage is a line.
// Crossing it decides the lap and moves the player by exactly one cell of the hallway, out
// of sight of everything that changes. Walk on round the far corners or turn back round
// the corner behind you: both lead into the next lap, and there is no cut, blink or turn.
// (The sums are in src/game/loopSpace.js and src/game/chain.js.)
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

const BACKGROUND = '#d9dbdb'; // never seen: the hallway is closed on every side
const { ARM, WALL_MARGIN } = CORRIDOR; // shared with the tests: see src/scenes/props/corridor.js
const EXIT_S = CORRIDOR.EXIT_DOOR.s; // the way out, on the loop that has it (out of sight when that loop begins)
const EXIT_HALF = CORRIDOR.EXIT_DOOR.half; // half the width of the way out
const WALK_SPEED = 2.7;
const WALKER_LANE = 0.8; // how far to the walker's own left of centre it keeps
const WALKER_RADIUS = 0.55;
const WALKER_BODY = 0.45; // metres round its middle that count as part of it, for "can it be seen from here?"
const WALKER_GONE = 5; // metres along the hallway it must be from the player before a pass can end
const WALKER_TURN = 4; // radians a second it turns at a corner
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
  scene.background = new THREE.Color(BACKGROUND);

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
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 12;
  scene.add(sun, sun.target);
  const applyQuality = (name) => {
    sun.castShadow = name === 'high';
    corridor.shadowSheet.visible = name === 'high';
  };
  applyQuality(view.quality);
  view.onQuality(applyQuality);
  // The light and the sheet its shadows fall on follow the player.
  function placeSun() {
    sun.position.set(controls.x + 0.5, 6, controls.z + 0.4);
    sun.target.position.set(controls.x, 0, controls.z);
    corridor.shadowSheet.position.set(controls.x, corridor.shadowSheet.position.y, controls.z);
  }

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
    const { spill: SPILL, deep: DEEP } = CORRIDOR.EXIT_DOOR;
    day.position.set(0, H / 2, -DEEP);
    const spill = new THREE.Mesh(
      new THREE.PlaneGeometry(EXIT_HALF * 2 + 0.5, SPILL).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }),
    );
    spill.position.set(0, 0.006, SPILL / 2);
    const sideMat = new THREE.MeshBasicMaterial({ color: '#f4f4f1', side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.PlaneGeometry(DEEP, doorH).rotateY(Math.PI / 2), sideMat);
      cheek.position.set(side * EXIT_HALF, doorH / 2, -DEEP / 2);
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
    u: 0, // metres along the middle of the floor (chain.path)
    d: 0, // how far to the side of that it keeps
    go: -1, // which way it is walking along the path
    x: 0, // where that puts it
    w: 0,
    yaw: 0, // which way its body faces
    leaving: false, // on its way out when the lap began: gone as soon as it is out of sight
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

  const space = createLoopSpace({ L, W, D: CORRIDOR.D, arm: ARM });
  const chain = space.chain;
  // The floor, for "can the player see that from here?": the hallway itself, and the two
  // places a false exit can open (one for a lap walked each way), where someone standing
  // in the opening is looking out from behind the line of the wall.
  const sight = [
    ...chain.floor(-2, 2),
    { x0: -W / 2 - FX.deep, x1: -W / 2, w0: FX.s0, w1: FX.s1 },
    { x0: W / 2, x1: W / 2 + FX.deep, w0: L - FX.s1, w1: L - FX.s0 },
  ];
  const sightTurns = chain.corners(sight); // the corners that can cut a view off
  // Standing on a line, this much of each end of the main corridor can be seen.
  const seenDepth = chain.seenDepth(WALL_MARGIN);

  // The scene and the rules must agree on what a loop can contain: anything the scene
  // cannot show, or cannot put in place unseen, is left out of the draw. A loop is laid
  // out while the player stands on a line, so its one difference must be further into the
  // main corridor than can be seen from there. An event must also not happen before the
  // lap can be decided.
  function usable(a) {
    if (!a || !anomalyFx.canShow(a.id)) return false;
    const place = anomalyPlace(a);
    if (!place || !hiddenFromLines(place.s, { L, depth: seenDepth })) return false;
    return !a.trigger || place.s - a.trigger > ARM + 0.5;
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
  let cfg = dayData(1).walk;
  let pool = usablePool;
  let logic = null;
  let walk = null; // whole-walk tallies
  let hesitation = createHesitation();
  let firstQueue = []; // anomalies for the loops straight after loop zero
  let pending = null; // an anomaly that happens when the player comes near: { id, s, trigger }
  let exitOpen = false;
  let leaving = -1; // seconds into walking out, or -1
  let taken = -1; // seconds since stepping into the false exit, or -1
  let backdrop = false; // true behind the title screen: nothing is scored
  let dim = 0; // how far the lights are down, 0..1
  let dimHold = 0; // seconds the lights stay down
  const bandQueue = []; // messages waiting for the band
  let bandBusy = 0;

  const playerW = () => -controls.z;
  const playerAt = () => ({ x: controls.x, w: -controls.z });
  const local = () => space.toLocal(controls.x, playerW());

  function placeFrame() {
    loopFrame.position.set(0, 0, -space.origin);
    loopFrame.rotation.y = space.dir > 0 ? 0 : Math.PI;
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

  // It keeps to a lane beside the middle of the floor. Because the hallway is a staircase,
  // that lane is simply the middle line moved diagonally.
  function laneAt(u, d) {
    const p = chain.path(u);
    return { x: p.x + d, w: p.w - d, hx: p.hx, hw: p.hw };
  }
  function placeWalker() {
    const at = laneAt(walker.u, walker.d);
    walker.x = at.x;
    walker.w = at.w;
    return at;
  }
  const headingYaw = (at, go) => Math.atan2(-at.hx * go, at.hw * go);
  // Where the player is looking from. Never off the floor: from there every line of sight
  // would count as blocked, and anything could come or go in plain view.
  function eyeAt() {
    const p = playerAt();
    return sight.some((r) => chain.inside(r, p.x, p.w)) ? p : chain.keepIn(p.x, p.w, sight);
  }
  const seesBodyAt = (at) => chain.seesBody(eyeAt(), at, WALKER_BODY, sight, 16, sightTurns);
  const seesWalker = () => walker.active && seesBodyAt(walker);
  function dropWalker(wait = 0) {
    walker.active = false;
    walker.wait = wait;
    walkerBody.group.visible = false;
  }

  // A new pass begins where the player cannot see it, coming the other way. `q` is metres
  // along the lap from the end the player came in by. When a lap begins (the player is on
  // a line) that is the far part of the main corridor, so it is already walking toward
  // them as they round the corner. Later in a lap it has to start round the far corner.
  function spawnWalker() {
    const dir = space.dir;
    const me = playerAt();
    const meAlong = chain.along(me.x, me.w);
    const d = dir * Math.max(0.15, WALKER_LANE - 0.22 * walker.level); // its own left: the player's right
    const tries = [L - 6 + rng() * 5, L + W / 2 + 2 + rng() * 2.5, chain.P + 4];
    for (const q of tries) {
      const u = dir > 0 ? q : L - q;
      // It has to be coming toward them: one that set off behind them would be walking away.
      if ((u - meAlong) * dir < WALKER_GONE) continue;
      const at = laneAt(u, d);
      if (Math.hypot(at.x - me.x, at.w - me.w) < 9 || seesBodyAt(at)) continue;
      walker.active = true;
      walker.go = -dir;
      walker.u = u;
      walker.d = d;
      walker.x = at.x;
      walker.w = at.w;
      walker.yaw = headingYaw(at, walker.go);
      walker.leaving = false;
      walk.lapWalker = true;
      walker.phase = rng() * 6;
      walker.pause = 0;
      walker.willStop = rng() < (cfg.walker.stopChance || 0) || walker.level >= 3;
      walker.stareT = 0;
      walker.stared = false;
      walker.turn = 0;
      return true;
    }
    return false;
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
      if (walker.wait <= 0 && !exitOpen && !spawnWalker()) walker.wait = 0.5;
      return;
    }
    const me = playerAt();
    const meAlong = chain.along(me.x, me.w);
    const ahead = (meAlong - walker.u) * walker.go; // > 0 while it is still coming toward the player
    const dist = Math.hypot(me.x - walker.x, me.w - walker.w);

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
    // On the loop with the way out, a walker going the player's way down the main corridor
    // comes to the end wall and stops beside the door, eyes down. The door is not for it.
    if (exitOpen && walker.go === space.dir && Math.abs(walker.x) < W / 2) {
      const at = space.toLocal(walker.x, walker.w);
      const stopAt = EXIT_S - WALKER_WAIT;
      if (at.s > stopAt - 5 && at.s < EXIT_S) {
        const want = space.dir * (at.x >= 0 ? 1 : -1) * WALKER_ASIDE; // the side it is already on
        // A step to the side only. (Its lane is the middle line moved diagonally, so the
        // same step along the path cancels the part that would carry it toward the wall.)
        const side = clamp(want - walker.d, -0.5 * dt, 0.5 * dt);
        const next = laneAt(walker.u + side, walker.d + side);
        if (!crowds(next.x, next.w)) {
          walker.d += side;
          walker.u += side;
        }
        if (at.s >= stopAt) speed = 0;
      }
    }
    // Someone standing in its way: it stops in front of them and waits, eyes down. It never
    // walks through the player and never pushes them.
    if (speed > 0) {
      const next = laneAt(walker.u + walker.go * speed * dt, walker.d);
      if (crowds(next.x, next.w)) speed = 0;
    }
    walker.u += walker.go * speed * dt;
    const at = placeWalker();
    walker.phase += speed * dt * 2.6;
    walkerBody.setWalk(walker.phase, speed > 0 ? 1 : 0);
    walker.yaw += clamp(wrapAngle(headingYaw(at, walker.go) - walker.yaw), -WALKER_TURN * dt, WALKER_TURN * dt);

    // The pass is over once it has gone by (or was already on its way out when the lap
    // began), is a few metres off, and no part of it can be seen. If it went on down the lap
    // ahead of the player it was this lap's walker; if not, the lap's own sets off at once.
    if ((walker.leaving || ahead < 0) && Math.abs(meAlong - walker.u) >= WALKER_GONE && !seesWalker()) {
      if ((walker.u - meAlong) * space.dir > 0) walk.lapWalker = true;
      dropWalker(walk.lapWalker ? 5 + rng() * 5 : 0);
      return;
    }
    const bodyYaw = walker.yaw;
    walkerBody.group.visible = true;
    walkerBody.group.position.set(walker.x, 0, -walker.w);
    walkerBody.group.rotation.y = bodyYaw;
    walkerBody.group.updateMatrixWorld(true); // so its head is where it is now, not where it was drawn last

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
    const toPlayer = wrapAngle(Math.atan2(-(me.x - walker.x), me.w - walker.w) - bodyYaw);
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

  // Lay out a loop in the main corridor, the way the player is now heading into it: its
  // one difference (if any) goes in place at once, hidden round the corner.
  function showLoop(loop) {
    placeFrame();
    pending = null;
    anomalyFx.set(null);
    const a = loop && loop.anomaly ? ANOMALY_BY_ID[loop.anomaly] : null;
    if (a && a.trigger) {
      pending = { id: a.id, s: anomalyPlace(a).s, trigger: a.trigger };
    } else if (a) {
      anomalyFx.set(a.id, { dir: space.dir, frame: loopFrame, instant: true });
    }
    exit.visible = exitOpen;
    if (!backdrop) {
      if (exitOpen) hud.setObjective(OBJECTIVES.exit);
      else if (loop) hud.setObjective(OBJECTIVES[loop.kind === 'baseline' ? 'loopZero' : 'decide']);
    }
    emit('loop', loop);
  }

  // The player is on a line, so the main corridor is out of sight: a walker they cannot
  // see is taken away, and the lap's own walker set off from the far end. On the loop with
  // the way out there is no new one, and none left beyond the end wall.
  // A walker they can see stays, of course. Unless it is still coming toward them it is on
  // its way out, and the lap's own walker sets off when it has gone (updateWalker).
  function walkerForLap() {
    if (walker.active && !seesWalker()) dropWalker();
    if (exitOpen) {
      if (walker.active && space.toLocal(walker.x, walker.w).s > EXIT_S - WALKER_WAIT) dropWalker();
      return;
    }
    walk.lapWalker = false;
    if (!walker.active) {
      spawnWalker();
      return;
    }
    const me = playerAt();
    const coming = walker.go !== space.dir && (chain.along(me.x, me.w) - walker.u) * walker.go > 0;
    walker.leaving = !coming;
    // One already on its way to meet them is this lap's walker. One going their way (they
    // turned back and it is walking out with them) is not: if they leave it behind out of
    // sight, the lap's own sets off at once; while it stays in view no other can, as there
    // is only one of it.
    walk.lapWalker = coming;
  }

  function start({ day, backdrop: asBackdrop = false } = {}) {
    cfg = (day || dayData(1)).walk;
    backdrop = !!asBackdrop;
    const allowed = new Set(cfg.pool || []);
    pool = cfg.pool ? usablePool.filter((a) => allowed.has(a.id)) : usablePool;
    logic = createLoopLogic({ pool, rng, target: cfg.target || 8, anomalyChance: cfg.anomalyChance ?? 0.6 });
    hesitation = createHesitation(cfg.hesitation);
    firstQueue = (cfg.first || []).filter((id) => usable(ANOMALY_BY_ID[id]));
    // (lapWalker: the lap being walked has had a walker of its own set off for it.)
    walk = { seconds: 0, hesitations: 0, stares: 0, late: false, lateMinutes: 0, offered: 0, lastOffer: false, lapWalker: false };
    pending = null;
    exitOpen = false;
    leaving = -1;
    taken = -1;
    dim = 0;
    dimHold = 0;
    bandQueue.length = 0;
    bandBusy = 0;
    dropWalker(0.5);
    walker.level = 0;
    space.reset(1);
    hud.resetWalkUi();
    controls.canMove = true;
    controls.frozen = false;
    controls.speed = WALK_SPEED;
    controls.minPitch = -1.25;
    corridor.setFalseExit(0);
    corridor.setExitCount(0);
    corridor.setTileColor(cfg.tile || CORRIDOR.TILE_BASELINE);
    // A walk begins in the entry passage, on its line, facing the corner. (Behind the title
    // screen the view is from that corner, straight down the main corridor.)
    const e = space.entry();
    controls.setPose(backdrop ? { x: 0, z: W / 2, yaw: 0, pitch: 0 } : { x: e.x, z: -e.w, yaw: e.yaw, pitch: 0 });
    exit.visible = false;
    if (!backdrop) {
      hud.setMeter(0);
      showClock();
      hud.setBandLine(SCREEN_TEXT.beginsClean.toUpperCase(), 4500);
    }
    showLoop(logic.begin());
    if (!backdrop) walkerForLap();
  }

  // The player crossed a line. They are moved by one cell of the hallway, which cannot be
  // seen, and the main corridor they are now heading into is laid out for the next lap
  // (or, if the lap was never entered, the same lap again from this end). The first thing
  // they see of it is the EXIT sign just round the corner, with its new number.
  function commit(ev) {
    controls.shift(ev.shift.x, -ev.shift.w);
    placeSun(); // or a walker in view would be without its shadow for a frame
    walker.u += ev.laps * chain.P; // it stays where it was, relative to the player
    if (walker.active) placeWalker();
    if (exitOpen || !logic || logic.state.ended) {
      placeFrame(); // nothing left to decide: the way out is ahead, whichever end you come in by
      walkerForLap();
      return;
    }
    if (!ev.counted) {
      showLoop(logic.state.current);
      walkerForLap();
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
    corridor.setExitCount(result.counter);
    if (result.ended === 'exit') exitOpen = true;
    showClock();
    showLoop(result.next);
    walkerForLap();
    emit('decision', { ...result, lap: logic.state.loopsWalked - 1 });
  }

  function update(dt) {
    if (!logic) return;
    placeSun();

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
    const ev = space.step(controls.x, playerW());
    if (ev) commit(ev);
    anomalyFx.update(dt);
    updateWalker(dt);
    updateBand(dt);

    const p = local();
    if (pending && Math.abs(p.x) <= W / 2 && Math.abs(pending.s - p.s) <= pending.trigger) {
      anomalyFx.set(pending.id, { dir: space.dir, frame: loopFrame });
      pending = null;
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
    if (anomalyFx.current === 'falseExit' && p.s > FX.s0 && p.s < FX.s1 && p.x * FX.side > W / 2 + 0.12) {
      taken = 0;
      controls.canMove = false;
      controls.stop();
      hud.setObjective('');
      return;
    }
    // Through the doorway: out.
    if (exitOpen && p.s >= EXIT_S - 0.45 && p.s < EXIT_S + 1 && Math.abs(p.x) < EXIT_HALF) {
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
    dropWalker();
    hud.setDim(0);
    hud.setMeter(null);
    emit('end', { ended, ...stats(snap) });
  }

  // Where the player may stand: the floor of the hallway, a step in from every wall, as
  // rectangles (chain.floor). On the loop with the way out the main corridor stops at the
  // end wall, with its doorway; when the hallway offers its staircase, the opening is added.
  function standable() {
    const rects = chain.floor(-1, 1, WALL_MARGIN); // [main -1, bar -1, main 0, bar 0, main 1, bar 1]
    const lim = W / 2 - WALL_MARGIN;
    const box = (s0, s1, x0, x1) => {
      const a = space.toWorld(s0, x0);
      const b = space.toWorld(s1, x1);
      return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), w0: Math.min(a.w, b.w), w1: Math.max(a.w, b.w) };
    };
    if (exitOpen) {
      rects[2] = box(-W + WALL_MARGIN, EXIT_S - WALL_MARGIN, -lim, lim);
      const door = EXIT_HALF - 0.05;
      rects.push(box(EXIT_S - WALL_MARGIN - 0.2, EXIT_S + 0.4, -door, door));
    }
    if (anomalyFx.current === 'falseExit') {
      const a = FX.side * (lim - 0.2);
      const b = FX.side * (W / 2 + FX.deep);
      rects.push(box(FX.s0 + 0.28, FX.s1 - 0.28, Math.min(a, b), Math.max(a, b)));
    }
    return rects;
  }

  // Staying on that floor is a clamp to the nearest point of it: pushing into a wall slides
  // along it, round the corners too.
  function constrain(x, z, px, pz) {
    let w = -z;
    // Round the walker, never through it.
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
          const at = laneAt(walker.u, walker.d); // exactly on it: step out in front
          x = walker.x + at.hx * walker.go * WALKER_RADIUS;
          w = walker.w + at.hw * walker.go * WALKER_RADIUS;
        }
      }
    }
    const rects = standable();
    ({ x, w } = chain.keepIn(x, w, rects));
    // Pinned between the walker and a wall: the wall wins, and the player stays where they
    // were rather than be pressed into either.
    if (nearWalker && Math.hypot(x - walker.x, w - walker.w) < WALKER_RADIUS - 1e-3 && px !== undefined) {
      const was = chain.keepIn(px, -pz, rects);
      if (Math.hypot(was.x - walker.x, was.w - walker.w) >= WALKER_RADIUS - 0.02) ({ x, w } = was);
    }
    return { x, z: -w };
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
    // The anomaly waiting to happen when the player comes near, if this loop has one.
    get armed() {
      return pending && pending.id;
    },
    get chain() {
      return chain;
    },
    get dim() {
      return dim;
    },
  };
}

export { FORWARD, BACK };
