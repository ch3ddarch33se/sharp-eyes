import * as THREE from 'three';
import { buildCorridor, CORRIDOR } from './props/corridor.js';
import { buildStairs } from './props/stairs.js';
import { buildEntryWall, ENTRY_WALL } from './props/entryWall.js';
import { createAnomalyFx, anomalyPlace } from './props/anomalyFx.js';
import { makePerson, PEOPLE } from './props/people.js';
import { ANOMALY_BY_ID, RANDOM_POOL } from '../data/anomalies.js';
import { SCREEN_TEXT } from '../data/canon.js';
import { dayData, CLOCK, BAND_LINES, WALKER_REST, weightOf } from '../data/days.js';
import { createLoopLogic, FORWARD, BACK } from '../game/loopLogic.js';
import { createLoopSpace, hiddenFromLines } from '../game/loopSpace.js';
import { createHesitation, createPacer, clockAfter, falseExitChance, fill } from '../game/walkRules.js';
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
// What each loop contains is decided by src/game/loopLogic.js: EXIT 0 is the baseline, with
// the way back walled off (src/scenes/props/entryWall.js), then every loop is either the same
// again or has one thing from src/data/anomalies.js. Different: turn back. Same: keep walking.
// Wrong, and it is EXIT 1 again; nobody says why. The right answer at EXIT 8 brings the stairs:
// round the next corner the corridor ends in a wall with a wide opening, and a flight of steps
// goes up into daylight (src/scenes/props/stairs.js).
//
// On top of that, the things that make it tense (their numbers are in src/data/days.js):
//   hesitation  standing still, or going round in circles, fills a meter on the band; full, it
//               is noted, and after enough of those the walk is over
//   the clock   every loop is a minute outside; too many and you are late
//   the walker  the man in the grey coat comes past on every lap, eyes down, exactly as in
//               loop zero. Looking him in the face is noted, and changes nothing else.
//               When he is the lap's anomaly (type 'walker' in anomalies.js) he is set off
//               differently: too tall, a different man, staring, running, standing, or
//               walking backwards, on the wrong side... He stops for nobody: stand in his way
//               and he walks over you. The running one comes straight for you, and the standing
//               one sets off when you come near.
//   the rest    a hand at a door, a hole, a thing on the ceiling, steps behind you
//               (src/scenes/props/anomalyFx.js, `caught`). Each has an ending of its own.
//   the offer   after enough mistakes the hallway shows a way out that is not one
//   giving up   possible at any time, from the menu (forfeit)

const BACKGROUND = '#d9dbdb'; // never seen: the hallway is closed on every side
const { ARM, WALL_MARGIN } = CORRIDOR; // shared with the tests: see src/scenes/props/corridor.js
const STAIRS_S = CORRIDOR.STAIRS.s; // the stair wall, on the lap after the right answer at EXIT 8
const STAIRS_HALF = CORRIDOR.STAIRS.half; // half the width of its opening
const WALK_SPEED = 2.7;
const WALKER_LANE = 0.8; // how far to the walker's own left of centre it keeps
const WALKER_RADIUS = 0.55;
const SOLID_GAP = 0.28; // how close the middle of the player comes to something solid
const WALKER_BODY = 0.45; // metres round its middle that count as part of it, for "can it be seen from here?"
const WALKER_GONE = 5; // metres along the hallway it must be from the player before a pass can end
const WALKER_TURN = 4; // radians a second it turns at a corner (at walking pace)
const STARE_RANGE = 7; // metres: nearer than this, looking at its face counts
const STARE_MISS = 0.2; // metres: how close to the middle of the face the reticle must be
const FACE_UP = 0.16; // metres from a person's neck to the middle of their face
const WALKER_WAIT = 0.9; // metres short of the stair wall where a walker stops, on the lap with the stairs
const WALKER_ASIDE = 0.98; // and how far from the middle of the corridor it stands there
const WALKER_AT_WALL = 0.75; // how close to the wall at EXIT 0 he comes
const MOVING_SPEED = 0.5; // slower than this counts as standing still
const HEAD_DOWN = 0.42; // radians: eyes on the floor
// The man as an anomaly (src/data/anomalies.js, type 'walker'). Each is set off for the lap
// out of sight; after the lap he is himself again.
const VARIANTS = new Set(['tall', 'yellow', 'stares', 'runs', 'stops', 'backwards', 'left', 'bag', 'shoes', 'band']);
const TALL = 2.45; // metres: his head near the 2.8 m ceiling
const RUN_SPEED = 5;
const CHARGE_SPEED = 2.1; // the standing one, once he comes
const CHARGE_AT = 6; // metres: how near he lets you come first
const STEER = 2.2; // metres a second to the side, coming for you: you are a little quicker
const SHOVE_SPEED = 0.45; // pushing against somebody who will not move
const DYING = 2.3; // seconds from being caught to the end of the walk
const LONG_STRIDE = 0.6; // the tall one's steps, as a part of the usual number per metre
const EYES_WIDE = 1.9; // how much taller his eyes are when he stares

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, k) => a + (b - a) * k;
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

  // --- The way out: the stairs, put in place out of sight after the right answer at
  // EXIT 8. Everything of the corridor beyond the stair wall is cut away while they show
  // (corridor.cutAt), so its ceiling never cuts through the stairwell.
  const stairs = buildStairs({ maps: corridor.maps });
  loopFrame.add(stairs.group);
  const plan = stairs.plan;
  const entryWall = buildEntryWall({ maps: corridor.maps });
  scene.add(entryWall.group);
  // Clipping planes only work when the renderer allows them. (Not in Node, where there is
  // no renderer: nothing is drawn there.)
  if (view.renderer) view.renderer.localClippingEnabled = true;

  // --- The walker: grey coat, no band, eyes on the floor. There is only ever one of him.
  // His other looks (too tall, a different man) are bodies of their own, built once and
  // kept hidden; which one is used is chosen only when he is set off, out of sight.
  const bodies = {
    plain: makePerson(PEOPLE.greyCoat),
    tall: makePerson(PEOPLE.greyCoat),
    // A plainly different man: shorter, broader, bright yellow coat, black hair.
    shoes: makePerson({ ...PEOPLE.greyCoat, shoes: '#b3202a' }),
    band: makePerson({ ...PEOPLE.greyCoat, band: true }),
    bag: makePerson(PEOPLE.greyCoat),
    yellow: makePerson({ height: 1.64, coat: '#f2cc16', pants: '#2c3440', hair: '#151312', skin: '#a88a74', shoes: '#3d3f42' }),
  };
  bodies.tall.group.scale.set(0.8, TALL / bodies.tall.height, 0.8); // thin, same coat
  bodies.yellow.group.scale.set(1.2, 1, 1.15);
  {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.46), new THREE.MeshLambertMaterial({ color: '#4a3527' }));
    bag.position.set(0.36, 0.52, -0.02);
    bodies.bag.group.add(bag);
  }
  for (const b of Object.values(bodies)) {
    b.group.visible = false;
    b.group.rotation.order = 'YXZ'; // turn, then lean
    scene.add(b.group);
  }
  // His eyes (the third thing on his head, after the skull and the hair), for staring.
  const plainEyes = bodies.plain.head.children[2] || null;
  const eyesY = plainEyes ? plainEyes.scale.y : 1;
  const bodyFor = (variant) => bodies[variant] || bodies.plain;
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
    stareT: 0,
    stared: false, // already looked in the face on this pass
    variant: '', // '' as in loop zero, or the anomaly he is on this lap
    body: bodies.plain,
    running: false, // the runner starts to run once he has been seen
    seen: false, // the player has seen him on this pass
    met: false, // and while he was still coming toward them
    push: 0, // seconds he has been pushing against the player
    coming: false, // the standing one has set off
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
  // The man as an anomaly is shown here, by setting him off differently for the lap.
  function usable(a) {
    if (a && a.type === 'walker') return VARIANTS.has(a.variant);
    if (!a || !anomalyFx.canShow(a.id)) return false;
    const place = anomalyPlace(a);
    if (!place || !hiddenFromLines(place.s, { L, depth: seenDepth, half: place.half })) return false;
    return !a.trigger || place.s - a.trigger > ARM + 0.5;
  }
  // Can the man be set off afresh for the coming lap? Not while the player can see him: he
  // cannot vanish in view. Then the lap must have an anomaly, and it cannot be him.
  let freshWalker = true;
  const allow = (id) => !(ANOMALY_BY_ID[id] && ANOMALY_BY_ID[id].type === 'walker') || freshWalker;
  const usablePool = RANDOM_POOL.filter((a) => {
    const ok = usable(a);
    if (!ok && import.meta.env?.DEV) console.warn(`Anomaly "${a.id}" cannot be placed unseen; left out`);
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
  let pacer = createPacer();
  let clock = CLOCK; // when this walk began
  let lapSeen = 0; // how far into the main corridor the player has been able to see on this lap
  let dip = 0; // how far the light is down for a moment
  let given = -1; // seconds since giving up, or since one hesitation too many, or -1
  let givenHow = ''; // which of the two
  let firstQueue = []; // anomalies for the loops straight after loop zero
  let pending = null; // an anomaly that happens when the player comes near: { id, s, trigger }
  let exitOpen = false; // the stairs are there
  let leaving = -1; // seconds into the white at the top of the stairs, or -1
  let leaveFrom = 0; // how white it already was then
  let taken = -1; // seconds since stepping into the false exit, or -1
  let dying = null; // { how, t, ... } once something has got the player
  let backdrop = false; // true behind the title screen: nothing is scored
  let eyeLift = 0; // metres the player's eye is raised by the stairs
  let eyeSet = NaN; // the eye height the walk last wrote
  let glow = 0; // how white the picture is on the stairs, 0..1
  const bandQueue = []; // messages waiting for the band
  let bandBusy = 0;

  const playerW = () => -controls.z;
  const playerAt = () => ({ x: controls.x, w: -controls.z });
  const local = () => space.toLocal(controls.x, playerW());

  function placeFrame() {
    loopFrame.position.set(0, 0, -space.origin);
    loopFrame.rotation.y = space.dir > 0 ? 0 : Math.PI;
    loopFrame.updateMatrixWorld(true);
    // The cut goes with the stairs, whichever way the lap runs.
    if (exitOpen) corridor.cutAt(space.toWorld(STAIRS_S).w, space.dir);
    else corridor.cutAt(null);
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
    const c = clockAfter(logic.state.loopsWalked, clock);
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
    walker.body.group.visible = false;
  }
  // The variant of the man this lap is for: '' unless the lap's anomaly is him.
  function lapVariant() {
    const loop = logic && logic.state.current;
    const a = loop && loop.anomaly ? ANOMALY_BY_ID[loop.anomaly] : null;
    return a && a.type === 'walker' && VARIANTS.has(a.variant) ? a.variant : '';
  }

  // A new pass begins where the player cannot see it, coming the other way. `q` is metres
  // along the lap from the end the player came in by. When a lap begins (the player is on
  // a line) that is the far part of the main corridor, so it is already walking toward
  // them as they round the corner. Later in a lap it has to start round the far corner.
  // The one who stands still stands in the middle of the corridor, halfway along.
  function spawnWalker(variant = '') {
    const dir = space.dir;
    const me = playerAt();
    const meAlong = chain.along(me.x, me.w);
    const stands = variant === 'stops';
    const d = stands ? 0 : dir * WALKER_LANE * (variant === 'left' ? -1 : 1); // its own left: the player's right
    const tries = stands ? [L / 2] : [L - 6 + rng() * 5, L + W / 2 + 2 + rng() * 2.5, chain.P + 4];
    for (const q of tries) {
      const u = dir > 0 ? q : L - q;
      // It has to be coming toward them: one that set off behind them would be walking away.
      if ((u - meAlong) * dir < WALKER_GONE) continue;
      const at = laneAt(u, d);
      if (Math.hypot(at.x - me.x, at.w - me.w) < 9 || seesBodyAt(at)) continue;
      walker.body.group.visible = false;
      walker.body = bodyFor(variant);
      walker.variant = variant;
      walker.active = true;
      walker.go = -dir;
      walker.u = u;
      walker.d = d;
      walker.x = at.x;
      walker.w = at.w;
      walker.yaw = stands ? Math.atan2(-(me.x - at.x), me.w - at.w) : headingYaw(at, walker.go);
      walker.leaving = false;
      walk.lapWalker = true;
      walker.phase = rng() * 6;
      walker.stareT = 0;
      walker.stared = false;
      walker.running = false;
      walker.coming = false;
      walker.push = 0;
      walker.seen = false;
      walker.met = false;
      // Himself again, or as the lap has him. (He is out of sight.)
      if (plainEyes) plainEyes.scale.y = eyesY * (variant === 'stares' ? EYES_WIDE : 1);
      walker.body.clearArm('L');
      walker.body.clearArm('R');
      walker.body.group.rotation.x = 0;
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

  // Is the player ahead of him rather than beside him?
  function inFront(at, me) {
    const dx = me.x - at.x;
    const dw = me.w - at.w;
    return (dx * at.hx + dw * at.hw) * walker.go > 0.5 * Math.hypot(dx, dw);
  }

  // His pace for the variant he is: the same in every lap he is himself.
  function walkerSpeed() {
    const pace = cfg.walker.speed || 1.25;
    if (walker.variant === 'stops') return walker.coming ? CHARGE_SPEED : 0;
    if (walker.variant === 'runs') return walker.running ? RUN_SPEED : pace;
    if (walker.variant === 'tall') return pace * 0.9;
    return pace;
  }

  function updateWalker(dt) {
    if (!walker.active) {
      walker.body.group.visible = false;
      // The next one sets off a little after the last has gone, always from out of sight.
      walker.wait -= dt;
      if (walker.wait <= 0 && !exitOpen && !spawnWalker(lapVariant())) walker.wait = 0.5;
      return;
    }
    const me = playerAt();
    const meAlong = chain.along(me.x, me.w);
    const ahead = (meAlong - walker.u) * walker.go; // > 0 while it is still coming toward the player
    const body = walker.body;
    const v = walker.variant;
    const inView = seesWalker();
    if (inView) {
      walker.seen = true;
      if (ahead > 0) walker.met = true;
      if (v === 'runs') walker.running = true; // he breaks into a run when you see him
    }

    let speed = walkerSpeed();
    // The standing one sets off once somebody is near enough.
    if (v === 'stops' && !walker.coming && !backdrop && inView && ahead > 0 && ahead < CHARGE_AT) walker.coming = true;
    // These two are coming for the player, not past them: in the main corridor they keep
    // putting themselves in front of them, a little slower than the player can step aside.
    if (((v === 'runs' && walker.running) || walker.coming) && ahead > 0 && Math.abs(walker.x) < W / 2 && Math.abs(me.x) < W / 2) {
      const side = clamp(clamp(me.x, -0.95, 0.95) - walker.d, -STEER * dt, STEER * dt);
      walker.d += side;
      walker.u += side; // the lane is the middle line moved diagonally
    }
    // On the lap with the stairs, a walker going the player's way down the main corridor
    // comes to the stair wall and stops beside it, eyes down. The stairs are not for it.
    if (exitOpen && walker.go === space.dir && Math.abs(walker.x) < W / 2) {
      const at = space.toLocal(walker.x, walker.w);
      const stopAt = STAIRS_S - WALKER_WAIT;
      if (at.s > stopAt - 5 && at.s < STAIRS_S) {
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
    // At EXIT 0 the passage it would leave by is shut: it stops there, facing the wall.
    if (entryWall.group.visible && walker.go < 0 && walker.x - ENTRY_WALL.x < WALKER_AT_WALL) speed = 0;
    // Somebody in his way. He does not stop and he does not go round: he leans on them, and
    // after a moment he walks on, over whatever is there. The ones who are coming for the
    // player do not lean.
    if (speed > 0) {
      const next = laneAt(walker.u + walker.go * speed * dt, walker.d);
      if (crowds(next.x, next.w) && inFront(next, me)) {
        const hunting = walker.coming || (v === 'runs' && walker.running);
        if (!backdrop && !walker.push && !hunting) bandSay(BAND_LINES.inTheWay);
        walker.push += dt;
        if (!backdrop && walker.push > (hunting ? 0.12 : (cfg.walker.patience ?? 1))) return void die('underfoot');
        speed = Math.min(speed, SHOVE_SPEED);
      } else walker.push = Math.max(0, walker.push - dt * 0.5);
    }
    walker.u += walker.go * speed * dt;
    const at = placeWalker();
    const before = walker.phase;
    const stride = v === 'tall' ? LONG_STRIDE : v === 'runs' && walker.running ? 0.55 : 1;
    walker.phase += speed * dt * 2.6 * stride * (v === 'backwards' ? -1 : 1);
    body.setWalk(walker.phase, speed > 0 ? 1 : 0);
    if (v === 'runs' && walker.running && speed > 0) {
      // Arms pumping, leaning into it, and loud quick steps.
      const sw = Math.sin(walker.phase);
      body.setArmRaise('L', 0.5 - sw * 1.1, 0.08);
      body.setArmRaise('R', 0.5 + sw * 1.1, 0.08);
      body.group.rotation.x = -0.16;
      if (Math.floor(before / Math.PI) !== Math.floor(walker.phase / Math.PI) && Math.hypot(me.x - walker.x, me.w - walker.w) < 24) {
        if (ctx.sound && ctx.sound.footstep) ctx.sound.footstep({});
      }
    } else if (v === 'runs') {
      body.clearArm('L');
      body.clearArm('R');
      body.group.rotation.x = 0;
    }
    // Which way the body faces: along the way it walks; the other way round if it walks
    // backwards; at the player if it stands.
    const toPlayerYaw = Math.atan2(-(me.x - walker.x), me.w - walker.w);
    let wantYaw = headingYaw(at, walker.go);
    if (v === 'backwards') wantYaw += Math.PI;
    if (v === 'stops' && !walker.coming) wantYaw = toPlayerYaw;
    const turnRate = WALKER_TURN * Math.max(1, speed / 1.25);
    walker.yaw += clamp(wrapAngle(wantYaw - walker.yaw), -turnRate * dt, turnRate * dt);

    // The pass is over once it has gone by (or was already on its way out when the lap
    // began), is a few metres off, and no part of it can be seen. If it went on down the lap
    // ahead of the player it was this lap's walker; if not, the lap's own sets off at once.
    // The man as an anomaly comes once: the next lap sets him off as himself.
    if ((walker.leaving || ahead < 0) && Math.abs(meAlong - walker.u) >= WALKER_GONE && !inView) {
      if ((walker.u - meAlong) * space.dir > 0) walk.lapWalker = true;
      dropWalker(!walk.lapWalker ? 0 : v ? Infinity : 5 + rng() * 5);
      return;
    }
    // On the lap with the stairs, one that has gone on beyond the stair wall is gone.
    if (exitOpen && space.toLocal(walker.x, walker.w).s > STAIRS_S + 0.3 && Math.abs(walker.x) < W / 2) {
      dropWalker(Infinity);
      return;
    }
    const bodyYaw = walker.yaw;
    body.group.visible = true;
    body.group.position.set(walker.x, 0, -walker.w);
    body.group.rotation.y = bodyYaw;
    body.group.updateMatrixWorld(true); // so its head is where it is now, not where it was drawn last

    // Looking it in the face.
    headAt.set(0, FACE_UP, 0); // the head's own origin is the neck
    body.head.localToWorld(headAt);
    view.camera.getWorldDirection(lookDir);
    headAt.sub(view.camera.position);
    const headDist = headAt.length();
    // How far the line of sight passes from the middle of its face.
    const along = headAt.dot(lookDir);
    const miss = along > 0 ? Math.sqrt(Math.max(0, headDist * headDist - along * along)) : Infinity;
    const faceVisible = v === 'stops' || v === 'stares' || (v !== 'backwards' && ahead > -0.4); // you cannot see the face of someone who has passed
    if (!backdrop && !walker.stared && faceVisible && headDist < STARE_RANGE && miss < STARE_MISS) {
      walker.stareT += dt;
      if (walker.stareT >= (cfg.walker.stareSeconds || 0.9)) stare();
    } else {
      walker.stareT = Math.max(0, walker.stareT - dt * 2);
    }
    // Eyes down, always, as in loop zero. The one who stares keeps his head up and turned
    // to the player the whole way past; the one who stands looks at them.
    const toPlayer = wrapAngle(toPlayerYaw - bodyYaw);
    if (v === 'stares') {
      body.setHeadYaw(clamp(toPlayer, -1.3, 1.3));
      body.setHeadPitch(-0.06);
    } else if (v === 'stops') {
      body.setHeadYaw(clamp(toPlayer, -1.1, 1.1));
      body.setHeadPitch(0.05);
    } else {
      body.setHeadYaw(0);
      body.setHeadPitch(HEAD_DOWN);
    }
  }

  // The player looked the walker in the face. The band notes it; he does not react, and
  // nothing in the hallway changes.
  function stare() {
    walker.stared = true;
    walk.stares += 1;
    bandSay(SCREEN_TEXT.neverTrust.toUpperCase());
    if (hesitation.spike(cfg.hesitation.stareSpike ?? 0.6)) noteHesitation();
  }

  function noteHesitation() {
    walk.hesitations += 1;
    const most = cfg.hesitation.most || Infinity;
    bandSay(Number.isFinite(most) ? fill(BAND_LINES.hesitations, { count: walk.hesitations, most }) : BAND_LINES.hesitation);
    emit('noted', walk.hesitations);
    if (walk.hesitations >= most) giveUp('slow');
  }

  // The walk stops here: the player gave it up, or stood about once too often. The lights go,
  // one after another, and then it is over.
  function giveUp(how) {
    if (backdrop || !logic || given >= 0 || taken >= 0 || leaving >= 0 || dying) return false;
    given = 0;
    givenHow = how;
    controls.canMove = false;
    controls.stop();
    hud.setObjective('');
    return true;
  }

  // Something in the hallway has the player. The view is taken from them, they see what it is,
  // and the lights go before anything is shown. `grip`: where it has them, { x, s, up }.
  function die(how, grip = null) {
    if (backdrop || !logic || dying || given >= 0 || taken >= 0 || leaving >= 0) return false;
    const at = grip ? space.toWorld(grip.s, grip.x) : { x: walker.x, w: walker.w };
    const dx = at.x - controls.x;
    const dz = -at.w - controls.z;
    let yaw = Math.hypot(dx, dz) > 0.05 ? Math.atan2(-dx, -dz) : controls.yaw;
    if (how === 'instep') yaw = controls.yaw + Math.PI; // round to look: there is nobody there
    if (how === 'fell' || how === 'overhead') yaw = controls.yaw;
    dying = { how, t: 0, x: controls.x, z: controls.z, yaw0: controls.yaw, pitch0: controls.pitch, turn: wrapAngle(yaw - controls.yaw) || (how === 'instep' ? Math.PI : 0), to: { x: at.x, z: -at.w }, thud: false };
    controls.canMove = false;
    controls.stop();
    hud.setObjective('');
    const sound = ctx.sound || {};
    if (how === 'handed') sound.creak?.();
    if (how === 'overhead') sound.whisper?.();
    if (how === 'instep') sound.heart?.();
    return true;
  }
  const DEATHS = {
    // He walks on. You are lower than you were.
    underfoot(d, k) {
      const down = smooth(clamp(k * 3.2, 0, 1));
      liftEye(-1.35 * down);
      // Backwards, off your feet, so that he is in front of you when you land.
      const away = Math.hypot(d.x - d.to.x, d.z - d.to.z) || 1;
      const back = chain.keepIn(d.x + ((d.x - d.to.x) / away) * 0.9 * down, -(d.z + ((d.z - d.to.z) / away) * 0.9 * down), standable());
      controls.setPose({ x: back.x, z: -back.w });
      return { look: clamp(k * 5, 0, 1), pitch: 0.6 * down, dark: clamp((k - 0.34) * 6, 0, 1), thud: 0.28 };
    },
    // The door opens, and you go in.
    handed(d, k) {
      const pull = smooth(clamp((k - 0.2) / 0.4, 0, 1));
      controls.setPose({ x: lerp(d.x, d.to.x, pull * 0.7), z: lerp(d.z, d.to.z, pull * 0.7) });
      return { look: clamp(k * 6, 0, 1), pitch: -0.05, dark: clamp((k - 0.42) * 6, 0, 1), thud: 0.58 };
    },
    fell(d, k) {
      const down = clamp(k * 3, 0, 1);
      controls.setPose({ x: lerp(d.x, d.to.x, down), z: lerp(d.z, d.to.z, down) });
      liftEye(-1.5 * down * down);
      return { look: 1, pitch: 0.9 * down, dark: clamp((k - 0.22) * 8, 0, 1), thud: 0.95 };
    },
    // You look round.
    instep(d, k) {
      return { look: smooth(clamp(k * 3, 0, 1)), pitch: -0.1, dark: k > 0.5 ? 1 : 0, thud: 0.52 };
    },
    // You look up.
    overhead(d, k) {
      return { look: 0, pitch: 0.95 * smooth(clamp(k * 5, 0, 1)) - 0.8 * clamp((k - 0.2) * 5, 0, 1), dark: k > 0.46 ? 1 : 0, thud: 0.47 };
    },
  };
  function updateDeath(dt) {
    const d = dying;
    d.t += dt;
    const k = clamp(d.t / DYING, 0, 1);
    if (anomalyFx.caught === d.how) anomalyFx.take(k);
    anomalyFx.update(dt, null);
    if (d.how === 'underfoot' && walker.active) {
      // On over, a step at a time.
      const pace = walker.running ? 2 : 0.7;
      walker.u += walker.go * pace * dt;
      placeWalker();
      walker.phase += pace * dt * 3.4;
      walker.body.setWalk(walker.phase, 1);
      walker.body.group.position.set(walker.x, 0, -walker.w);
    }
    const o = DEATHS[d.how](d, k);
    controls.setPose({ yaw: d.yaw0 + d.turn * o.look, pitch: d.pitch0 + (o.pitch - d.pitch0) * Math.min(1, k * 6) });
    if (k >= o.thud && !d.thud) {
      d.thud = true;
      if (ctx.sound && ctx.sound.thud) ctx.sound.thud();
    }
    hud.setFade('#000', o.dark);
    if (k >= 1) finish(d.how);
  }

  // --- Loops --------------------------------------------------------------------------------------

  // Lay out a loop in the main corridor, the way the player is now heading into it: its
  // one difference (if any) goes in place at once, hidden round the corner.
  function showLoop(loop) {
    placeFrame();
    pending = null;
    anomalyFx.set(null);
    const a = loop && loop.anomaly ? ANOMALY_BY_ID[loop.anomaly] : null;
    if (a && a.type === 'walker') {
      // Shown by setting the man off differently (walkerForLap).
    } else if (a && a.trigger) {
      pending = { id: a.id, s: anomalyPlace(a).s, trigger: a.trigger };
    } else if (a) {
      anomalyFx.set(a.id, { dir: space.dir, frame: loopFrame, instant: true });
    }
    stairs.group.visible = exitOpen;
    if (!backdrop) {
      if (exitOpen) hud.setObjective(OBJECTIVES.exit);
      else if (loop && loop.kind === 'baseline') hud.setObjective(OBJECTIVES.loopZero);
      else if (loop) hud.setObjective(logic.state.counter >= logic.target ? OBJECTIVES.lastLap : OBJECTIVES.decide);
    }
    emit('loop', loop);
  }

  // The player is on a line, so the main corridor is out of sight: a walker they cannot
  // see is taken away, and the lap's own walker set off from the far end, as himself or as
  // the lap's anomaly. On the lap with the stairs there is no new one.
  // A walker they can see stays, of course (and then the lap was given an anomaly: see
  // commit). Unless it is still coming toward them it is on its way out, and the lap's own
  // walker sets off when it has gone (updateWalker).
  function walkerForLap() {
    if (walker.active && !seesWalker()) dropWalker();
    if (exitOpen) {
      if (!walker.active) walker.wait = Infinity;
      return;
    }
    walk.lapWalker = false;
    if (!walker.active) {
      spawnWalker(lapVariant());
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

  // `minutes`: what time it is outside as the door seals (minutes after midnight).
  function start({ day, minutes = CLOCK.startMinutes, backdrop: asBackdrop = false } = {}) {
    cfg = (day || dayData(1)).walk;
    clock = { ...CLOCK, startMinutes: minutes };
    backdrop = !!asBackdrop;
    const allowed = new Set(cfg.pool || []);
    pool = cfg.pool ? usablePool.filter((a) => allowed.has(a.id)) : usablePool;
    logic = createLoopLogic({ pool, rng, target: cfg.target || 8, anomalyChance: cfg.anomalyChance ?? 0.6, allow, weigh: (id, exit) => weightOf(id, exit, cfg.mix) });
    hesitation = createHesitation(cfg.hesitation);
    pacer = createPacer(cfg.pace);
    lapSeen = 0;
    given = -1;
    givenHow = '';
    entryWall.group.visible = !backdrop;
    // An entry that is a list means one of those, picked at random.
    firstQueue = (cfg.first || [])
      .map((entry) => {
        if (!Array.isArray(entry)) return entry;
        const choices = entry.filter((id) => usable(ANOMALY_BY_ID[id]));
        return choices.length ? choices[Math.floor(rng() * choices.length) % choices.length] : null;
      })
      .filter((id) => usable(ANOMALY_BY_ID[id]));
    // (lapWalker: the lap being walked has had a walker of its own set off for it.)
    walk = { seconds: 0, hesitations: 0, stares: 0, late: false, lateMinutes: 0, offered: 0, lastOffer: false, lapWalker: false };
    pending = null;
    exitOpen = false;
    stairs.group.visible = false;
    leaving = -1;
    leaveFrom = 0;
    taken = -1;
    dying = null;
    dip = 0;
    glow = 0;
    // The eye back where it was before any stairs (start may come again mid-walk).
    liftEye(0);
    freshWalker = true;
    bandQueue.length = 0;
    bandBusy = 0;
    dropWalker(0.5);
    space.reset(1);
    hud.resetWalkUi();
    controls.canMove = true;
    controls.frozen = false;
    controls.speed = WALK_SPEED;
    controls.minPitch = -1.25;
    corridor.setFalseExit(0);
    corridor.setExitCount(0);
    corridor.setTileColor(cfg.tile || CORRIDOR.TILE_BASELINE);
    // A walk begins in the entry passage, a step in from the door, facing the corner. (Behind
    // the title screen the view is from that corner, straight down the main corridor.)
    const e = space.entry();
    controls.setPose(backdrop ? { x: 0, z: W / 2, yaw: 0, pitch: 0 } : { x: e.x + ENTRY_WALL.ahead, z: -e.w, yaw: e.yaw, pitch: 0 });
    if (!backdrop) {
      hud.setDim(0);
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
    pacer.lap(ev.laps * chain.P);
    walker.u += ev.laps * chain.P; // it stays where it was, relative to the player
    if (walker.active) placeWalker();
    // Did they turn back without ever having been able to see what was wrong? Then it was a
    // guess, and the next lap will be a clean one.
    const guessed = ev.counted && ev.move === BACK && !couldSee();
    lapSeen = 0;
    if (exitOpen || !logic || logic.state.ended) {
      placeFrame(); // nothing left to decide: the stairs are ahead, whichever end you come in by
      walkerForLap();
      return;
    }
    // If the man is in view he cannot be set off afresh: the coming lap must then have an
    // anomaly (so that turning back is right whatever the player thought), and not him.
    freshWalker = !seesWalker();
    if (!ev.counted) {
      // The same lap again, from the other end; drawn again if it no longer suits.
      showLoop(logic.refit({ needAnomaly: !freshWalker }));
      walkerForLap();
      return;
    }
    // What the next loop will hold, if the rules have something particular in mind.
    const st = logic.state;
    if (!st.queued) {
      if (firstQueue.length) {
        logic.queueAnomaly(firstQueue.shift());
      } else if (canOffer && st.zeroDone && !walk.lastOffer && !backdrop && walk.offered < (cfg.falseExit.times ?? Infinity)) {
        const p = falseExitChance({ resets: st.resets, hesitations: walk.hesitations }, cfg.falseExit);
        if (p > 0 && rng() < p) logic.queueAnomaly('falseExit');
      }
    }
    const result = logic.decide(ev.move, { needAnomaly: !freshWalker, needClean: guessed });
    entryWall.group.visible = false; // EXIT 0 is behind them, and out of sight
    walk.lastOffer = !!(result.next && result.next.anomaly === 'falseExit');
    if (walk.lastOffer) walk.offered += 1;
    corridor.setExitCount(result.counter);
    if (result.ended === 'exit') {
      exitOpen = true;
      stairs.floorMat.color.copy(corridor.floorMat.color); // the same tiles as the corridor
    }
    showClock();
    showLoop(result.next);
    walkerForLap();
    emit('decision', { ...result, lap: logic.state.loopsWalked - 1 });
  }

  // How far into the main corridor somebody in the passage can see past the corner: all the
  // way once they are round it. (Loop-local: they come in from x = -MID, with s below 0.)
  function viewInto(p) {
    const across = -W / 2 - p.x;
    if (p.s >= 0 || across <= 0.05) return Infinity;
    return (W * -p.s) / across;
  }
  // Could they have seen this lap's one difference by now?
  function couldSee() {
    const loop = logic && logic.state.current;
    const a = loop && loop.anomaly ? ANOMALY_BY_ID[loop.anomaly] : null;
    if (!a) return true;
    if (a.type === 'walker') return walker.seen;
    if (pending) return false; // it has not even happened
    const place = anomalyPlace(a);
    return !place || lapSeen > place.s - place.half;
  }

  function update(dt) {
    if (!logic) return;
    placeSun();

    if (given >= 0) {
      given += dt;
      hud.setDim(clamp(given / 1.5, 0, 1) * 0.65);
      hud.setFade('#000', smooth(clamp((given - 0.9) / 1.5, 0, 1)));
      if (given >= 2.6) finish(givenHow);
      return;
    }

    if (dying) return void updateDeath(dt);

    if (leaving >= 0) {
      // Into the daylight at the top of the stairs.
      leaving += dt;
      hud.setFade('#fff', leaveFrom + (1 - leaveFrom) * clamp(leaving / 0.9, 0, 1));
      if (leaving >= 1.1) finish('exit');
      return;
    }
    if (taken >= 0) {
      // Up the stairs into the daylight. It is not a way out.
      taken += dt;
      hud.setFade('#fff6d8', smooth(clamp(taken / 1.1, 0, 1)));
      hud.setCenterText(WALKER_REST, smooth(clamp((taken - 0.9) / 1.0, 0, 1)));
      if (taken >= 4.2) finish('walker');
      return;
    }

    walk.seconds += dt;
    const ev = space.step(controls.x, playerW());
    if (ev) commit(ev);
    anomalyFx.update(dt, local());
    if (!backdrop) {
      // Somebody else's steps. With the sound off they can still be felt: the light dips.
      for (const near of anomalyFx.steps()) {
        if (ctx.sound && ctx.sound.footstep) ctx.sound.footstep({ soft: near < 0.6 });
        dip = Math.max(dip, near > 0.45 ? (near - 0.45) * 0.5 : 0);
      }
      if (dip > 0) {
        dip = Math.max(0, dip - dt * 0.7);
        hud.setDim(dip);
      }
      if (anomalyFx.caught) return void die(anomalyFx.caught, anomalyFx.grip);
    }
    updateWalker(dt);
    if (dying) return;
    updateBand(dt);

    const p = local();
    lapSeen = Math.max(lapSeen, viewInto(p));
    if (pending && Math.abs(p.x) <= W / 2 && Math.abs(pending.s - p.s) <= pending.trigger) {
      anomalyFx.set(pending.id, { dir: space.dir, frame: loopFrame });
      pending = null;
      emit('flicker');
    }

    // Hesitation: not on loop zero (that one is for looking), not once the way out is open.
    const loop = logic.state.current;
    const counting = !backdrop && !exitOpen && !!loop && loop.kind !== 'baseline';
    const v = controls.velocity;
    const getting = pacer.update(dt, chain.along(controls.x, playerW()));
    if (hesitation.update(dt, { moving: getting && Math.hypot(v.x, v.z) > MOVING_SPEED, active: counting })) noteHesitation();
    if (!backdrop) hud.setMeter(hesitation.level);
    if (given >= 0) return;

    // Into the opening in the wall: taken.
    if (anomalyFx.current === 'falseExit' && p.s > FX.s0 && p.s < FX.s1 && p.x * FX.side > W / 2 + 0.12) {
      taken = 0;
      controls.canMove = false;
      controls.stop();
      hud.setObjective('');
      return;
    }
    if (exitOpen) climb(p);
  }

  // Up the stairs: the eye rises with the steps, the light grows, and near the top the
  // picture goes white and the walk is over.
  function climb(p) {
    const inside = p.s > STAIRS_S - 0.5 && Math.abs(p.x) < STAIRS_HALF + 0.3;
    liftEye(inside ? stairs.heightAt(p.s) : 0);
    const up = inside ? clamp((p.s - plan.first) / (plan.top - plan.first), 0, 1) : 0;
    const next = 0.55 * up * up;
    if (next !== glow && !backdrop) hud.setFade('#fff', next);
    glow = next;
    if (inside && p.s >= plan.top + 0.5) {
      leaving = 0;
      leaveFrom = glow;
      controls.canMove = false;
      controls.stop();
    }
  }

  // Raise the eye `lift` metres above level ground. If another scene has set the eye since
  // (the player left mid-climb), that is level ground now: taking the old lift off it would
  // put the eye below the floor.
  function liftEye(lift) {
    if (controls.eye !== eyeSet) eyeLift = 0;
    controls.eye += lift - eyeLift;
    eyeLift = lift;
    eyeSet = controls.eye;
  }

  function finish(ended) {
    const snap = logic.snapshot();
    leaving = -1;
    taken = -1;
    given = -1;
    dying = null;
    logic = null;
    dropWalker();
    liftEye(0); // the eye back where it was
    hud.setDim(0);
    hud.setMeter(null);
    emit('end', { ended, ...stats(snap) });
  }

  // Where the player may stand: the floor of the hallway, a step in from every wall, as
  // rectangles (chain.floor). On the lap with the stairs the main corridor stops at the
  // stair wall, and the opening and the stairwell up to the daylight are added; when the
  // hallway offers its false staircase, that opening is added.
  function standable() {
    const rects = chain.floor(-1, 1, WALL_MARGIN); // [main -1, bar -1, main 0, bar 0, main 1, bar 1]
    if (entryWall.group.visible) {
      rects[0] = { x0: 1, x1: 0, w0: 1, w1: 0 }; // nothing beyond the wall at EXIT 0
      rects[1] = { ...rects[1], x0: ENTRY_WALL.x + WALL_MARGIN };
    }
    const lim = W / 2 - WALL_MARGIN;
    const box = (s0, s1, x0, x1) => {
      const a = space.toWorld(s0, x0);
      const b = space.toWorld(s1, x1);
      return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), w0: Math.min(a.w, b.w), w1: Math.max(a.w, b.w) };
    };
    if (exitOpen) {
      rects[2] = box(-W + WALL_MARGIN, STAIRS_S - WALL_MARGIN, -lim, lim);
      const open = STAIRS_HALF - WALL_MARGIN;
      rects.push(box(STAIRS_S - WALL_MARGIN - 0.2, plan.end - WALL_MARGIN, -open, open));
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
    // Round anything solid the loop's anomaly put in the corridor, the same way.
    for (const solid of anomalyFx.solids) {
      const c = space.toWorld(solid.s, solid.x);
      const reach = solid.r + SOLID_GAP;
      const dx = x - c.x;
      const dw = w - c.w;
      const d = Math.hypot(dx, dw);
      if (d >= reach) continue;
      if (d > 1e-4) {
        x = c.x + (dx / d) * reach;
        w = c.w + (dw / d) * reach;
      } else {
        ({ x, w } = space.toWorld(solid.s, solid.x + reach)); // exactly on it: step out to the right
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
    stairs,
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
    // What has the player, if something has (an ending's id).
    get dying() {
      return dying && dying.how;
    },
    // The anomaly waiting to happen when the player comes near, if this loop has one.
    get armed() {
      return pending && pending.id;
    },
    // Give the walk up. -> false when there is nothing to give up.
    forfeit: () => giveUp('forfeit'),
    entryWall,
    get chain() {
      return chain;
    },
    // The lights never dim by themselves any more (kept for the debug tools).
    get dim() {
      return 0;
    },
    get freshWalker() {
      return freshWalker;
    },
  };
}

export { FORWARD, BACK };
