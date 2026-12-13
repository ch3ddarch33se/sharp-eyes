import * as THREE from 'three';
import { buildCorridor, CORRIDOR } from './props/corridor.js';
import { createAnomalyFx } from './props/anomalyFx.js';
import { makePerson, PEOPLE } from './props/people.js';
import { createLoopLogic, FORWARD, BACK } from '../game/loopLogic.js';
import { ANOMALY_BY_ID, RANDOM_POOL } from '../data/anomalies.js';
import { HALLWAY_BEATS, WALK_RULES } from '../data/hallwayBeats.js';
import { CANON, SCREEN_TEXT } from '../data/canon.js';
import { OBJECTIVES, PROMPTS, HINTS, CHOICE, BAND } from '../data/uiText.js';
import { ENDINGS } from '../data/endings.js';
import { UNLOCK_AFTER } from '../data/dialogue/unlocks.js';

// The hallway scene: one corridor segment that brings the player back to its start.
//
// Walking past the far end is "keep walking"; walking back past the start is "turn back".
// Either way the lights blink for a moment, and in that blink the player is placed at the
// start of the next loop, the EXIT sign is updated and the next loop's anomaly is set.
//
// What happens on each loop is data (src/data/hallwayBeats.js). This file plays it.

const HAZE = '#dfe1e1';
const BACK_LINE = -4; // walk this far behind the start to turn back
const WALL_MARGIN = 0.36;
const WALKER_START = 24;
const WALKER_SPEED = 1.3;
const WALKER_X = 0.8;
const BAND_RED = '#ff3b30';

// Blink timeline, in seconds: [time, darkness]. The swap happens at SWAP_AT, in full dark.
const BLINK = [
  [0.0, 1],
  [0.16, 1],
  [0.31, 0], // one dip to black and back: never a double flash
];
const SWAP_AT = 0.08;
const BLINK_END = BLINK[BLINK.length - 1][0];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (t) => t * t * (3 - 2 * t);

export function createHallway(ctx, { beats = HALLWAY_BEATS, rng = Math.random } = {}) {
  const { view, controls, hud, captions, overlays } = ctx;
  const { L, W } = CORRIDOR;
  const FXIT = CORRIDOR.FALSE_EXIT;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, 7, 25);

  const corridor = buildCorridor();
  scene.add(corridor.group);
  const anomalyFx = createAnomalyFx(corridor, ANOMALY_BY_ID);

  // Light for the people only; the corridor itself is painted, not lit.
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

  // --- People ---
  const theo = makePerson(PEOPLE.theo);
  const walker = makePerson(PEOPLE.greyCoat);
  const otherDaniel = makePerson(PEOPLE.daniel); // only seen in the walker ending
  walker.setHeadPitch(0.4); // eyes on the floor
  otherDaniel.group.visible = false;
  scene.add(theo.group, walker.group, otherDaniel.group);

  // The scene and the logic must agree on what a loop contains. An anomaly the scene
  // cannot show is dropped here, so that loop is honestly clean instead of unwinnable.
  const pool = RANDOM_POOL.filter((a) => anomalyFx.canShow(a.id));
  const safeBeats = {};
  for (const [n, beat] of Object.entries(beats)) {
    const bad = beat && beat.anomaly && !anomalyFx.canShow(beat.anomaly);
    if (bad && import.meta.env.DEV) console.warn(`Loop ${n}: unknown anomaly "${beat.anomaly}"`);
    safeBeats[n] = bad ? { ...beat, anomaly: null } : beat;
  }

  const listeners = { decision: new Set(), end: new Set(), loop: new Set(), flicker: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  // --- State ---
  let logic = null;
  let pending = null; // decision made, waiting for the dark moment to apply it
  let blinkT = -1;
  let walk = null; // whole-walk tallies
  let lp = null; // per-loop flags
  let seq = null; // the scene now playing
  const seqQueue = [];
  let pendingEnd = null;
  let ending = null; // the walker ending, once it starts
  const tileNow = new THREE.Color(CORRIDOR.TILE_BASELINE);
  const tileFrom = new THREE.Color();
  const tileTo = new THREE.Color();
  let tileT = -1;

  const theoState = {
    x: 0,
    z: 0,
    yaw: 0,
    dir: 1, // which way the pair is travelling: 1 = down the corridor, -1 = back
    drift: 0,
    side: -1, // which side of Daniel he walks on (-1 = the left when heading down the corridor)
    phase: 0,
    look: null,
    lookT: 0,
    bandT: 0,
    stopped: false,
    headYaw: 0,
    headPitch: 0,
  };
  let camEase = null; // a scene gently turning Daniel's head: { target, t }
  let flick = { wait: 9, t: -1 }; // the fluorescent tubes stutter now and then
  const walkerState = { s: WALKER_START, phase: 0, mode: 'walk', active: true };

  const tmp = new THREE.Vector3();
  const fwd = new THREE.Vector3();

  const line = (id) => CANON[id];
  const hint = (text) => ({ kind: 'hint', text });
  const playerS = () => -controls.z;

  captions.onLine((l) => {
    if (walk && l.id) walk.shown.add(l.id);
  });

  // ------------------------------------------------------------------ scenes (sequences)

  // Things a beat can ask the hallway to do.
  const FX = {
    theoLook(mode) {
      theoState.look = mode || null;
      theoState.lookT = 0;
    },
    theoBand() {
      theoState.bandT = 3.2;
      theo.setBandLight(BAND_RED);
      hud.theoBand(`${BAND.theoTag}: ${SCREEN_TEXT.hesitation}`);
    },
    theoStop() {
      theoState.stopped = true;
    },
    theoGo() {
      theoState.stopped = false;
    },
    // Turn Daniel's head toward someone for a moment; the player can look away again.
    lookAt(target) {
      camEase = { target, t: 0 };
    },
    notebook(stage) {
      // The last square is the colour the floor really is.
      const to = `#${tileNow.clone().multiplyScalar(0.955).getHexString()}`;
      overlays.showNotebook({ squares: WALK_RULES.notebookSquares, from: '#ffffff', to, stage });
    },
    poster(highlight) {
      overlays.showPoster({ highlight: !!highlight });
    },
    overlayHide() {
      overlays.hide();
    },
    noLookDown() {
      controls.minPitch = -0.06;
    },
    walkerPause() {
      walkerState.mode = 'slow';
    },
    walkerGo() {
      walkerState.mode = 'walk';
    },
    tilesRed() {
      tileFrom.copy(tileNow);
      tileTo.set(WALK_RULES.tileRed);
      tileT = 0;
    },
    bandHesitation() {
      lp.bandTick = 0;
      lp.bandShown = -1;
      walk.hesitations += 1;
      hud.setBandWarn(true);
    },
    choiceOpen() {
      lp.choiceOpen = true;
      lp.choiceT = 0;
      lp.choiceS = playerS();
      hud.setChoice(CHOICE);
      hud.setObjective(OBJECTIVES.choice);
    },
  };

  function startSeq(steps, hold = true) {
    seqQueue.push({ steps, hold, i: 0, wait: 0, waiting: false });
    if (!seq) nextSeq();
  }

  function nextSeq() {
    seq = seqQueue.shift() || null;
    if (!seq) {
      controls.canMove = !pendingEnd && !ending;
      return;
    }
    if (seq.hold) controls.canMove = false;
    stepSeq();
  }

  function stepSeq() {
    const mine = seq;
    while (seq === mine && mine.i < mine.steps.length) {
      const st = mine.steps[mine.i++];
      if (st.caption) captions.caption(line(st.caption));
      else if (st.say) {
        mine.waiting = true;
        captions.say([].concat(st.say).map(line), () => {
          if (seq !== mine) return;
          mine.waiting = false;
          stepSeq();
        });
        return;
      } else if (st.fx) {
        if (FX[st.fx]) FX[st.fx](st.arg);
      } else if (st.wait) {
        mine.wait = st.wait;
        return;
      }
    }
    if (seq === mine && !mine.waiting && mine.wait <= 0) {
      seq = null;
      nextSeq();
    }
  }

  function clearSeqs() {
    seq = null;
    seqQueue.length = 0;
  }

  // ------------------------------------------------------------------ loops

  function newLoopFlags(loop) {
    return {
      loop,
      fired: new Set(),
      furthest: 0,
      turned: false,
      noticed: false,
      aimed: false,
      aimHintT: 0,
      choiceOpen: false,
      choiceT: 0,
      choiceS: 0,
      bandTick: null,
      bandShown: -1,
      idle: 0,
      idleArmed: true,
    };
  }

  function showLoop(loop) {
    anomalyFx.set(loop ? loop.anomaly : null);
    lp = newLoopFlags(loop);
    controls.minPitch = -1.25;
    camEase = null;
    theoState.look = null;
    theoState.stopped = false;
    theoState.dir = 1;
    theoState.drift = 0;
    walkerState.s = WALKER_START;
    walkerState.mode = 'walk';
    walkerState.active = !!loop;
    hud.setPrompt('');
    if (!loop) return;
    const beat = loop.beat;
    let objective = OBJECTIVES[loop.kind === 'baseline' ? 'loopZero' : (beat && beat.objective) || 'decide'];
    if (loop.help) {
      // After three resets Theo starts pointing at the right answer.
      objective = loop.anomaly ? OBJECTIVES.helpAnomaly : OBJECTIVES.helpClean;
      captions.caption(hint(loop.anomaly ? HINTS.theoPoints : HINTS.theoClean));
      if (loop.anomaly) theoState.look = 'anomaly';
    }
    hud.setObjective(objective);
    emit('loop', loop);
  }

  function start() {
    logic = createLoopLogic({
      beats: safeBeats,
      pool,
      rng,
      // After many resets the hallway offers the false exit.
      offerAfterResets: WALK_RULES.falseExitAfterResets,
      offerAnomaly: anomalyFx.canShow('falseExit') ? 'falseExit' : null,
    });
    walk = { seconds: 0, hesitations: 0, shown: new Set(), resetHintShown: false };
    pending = null;
    pendingEnd = null;
    ending = null;
    camEase = null;
    flick = { wait: 7 + rng() * 6, t: -1 };
    blinkT = -1;
    tileT = -1;
    clearSeqs();
    captions.clear();
    overlays.hide();
    hud.resetWalkUi();
    controls.canMove = true;
    controls.frozen = false;
    controls.speed = 2.8;
    corridor.setFalseExit(false);
    corridor.setExitCount(0);
    tileNow.set(CORRIDOR.TILE_BASELINE);
    corridor.setTileColor(tileNow);
    otherDaniel.group.visible = false;
    theo.group.visible = true;
    walker.group.visible = true;
    theo.setBandLight(null);
    controls.setPose({ x: 0, z: 0, yaw: 0, pitch: 0 });
    showLoop(logic.begin());
    snapTheo();
  }

  function commit(move) {
    if (pending || !logic || logic.state.ended || ending) return;
    const prev = lp;
    const events = (prev.loop.beat && prev.loop.beat.events) || [];
    const result = logic.decide(move, { beatPlayed: prev.fired.size >= events.length });
    result.turnedBefore = prev.turned;
    pending = result;
    blinkT = 0;
    hud.setBlink(1);
    hud.setChoice(null);
    emit('decision', result);
  }

  function applyPending() {
    const result = pending;
    // Loop zero keeps its line list even when it is walked a second time.
    const beat = result.loop.kind === 'baseline' ? safeBeats[0] : result.loop.beat;
    const s = playerS();
    if (result.move === FORWARD) {
      // Seamless: every module looks the same, so stepping back one loop length is invisible.
      controls.setPose({ z: -(s - L) });
    } else {
      const over = clamp(BACK_LINE - s, 0, 1);
      if (Math.cos(controls.yaw) < 0) {
        // They turned round and walked: spin the pose half a turn so they keep walking ahead.
        controls.setPose({ x: -controls.x, z: -over, yaw: controls.yaw + Math.PI });
      } else {
        // They backed up while still facing forward: leave them facing forward.
        controls.setPose({ z: 0 });
      }
    }
    clearSeqs();
    overlays.hide();
    corridor.setExitCount(result.counter);
    if (result.ding && !result.turnedBefore) hud.ding();

    showLoop(result.next || null);
    snapTheo();

    // Any story line of the loop just passed that has not been seen yet plays now.
    if (result.correct && beat && beat.afterCorrect) {
      for (const id of beat.afterCorrect) {
        if (!walk.shown.has(id) && !captions.has(id)) captions.caption(line(id));
      }
    }
    if (result.reset && !result.ended && !walk.resetHintShown) {
      walk.resetHintShown = true;
      captions.caption(hint(HINTS.firstReset));
    }

    if (result.ended) {
      controls.canMove = false;
      hud.setObjective('');
      hud.setBandWarn(false);
      hud.setBandLine('');
      if (result.ended === 'exit') {
        if (beat && beat.forwardLine) captions.caption(line(beat.forwardLine));
        captions.caption(line('x1'));
      }
      else ENDINGS.report.after.forEach((l) => captions.caption(l));
      pendingEnd = { ended: result.ended, delay: 1.2 };
    }
  }

  function stats() {
    return {
      resets: logic.state.resets,
      hesitations: walk.hesitations,
      walkSeconds: Math.round(walk.seconds),
    };
  }

  // ------------------------------------------------------------------ per-frame pieces

  function fireEvents(s) {
    const beat = lp.loop.beat;
    if (!beat || !beat.events) return;
    const walkerDist = walkerState.active ? Math.hypot(walkerState.s - s, WALKER_X - controls.x) : Infinity;
    beat.events.forEach((ev, i) => {
      if (lp.fired.has(i)) return;
      let go = false;
      if (ev.at !== undefined) go = s >= ev.at || (ev.orTurn && lp.turned);
      // Turning back means he saw it, so the "notice" line always comes before the "turn" lines.
      else if (ev.when === 'notice') go = lp.noticed || lp.turned;
      else if (ev.when === 'turn') go = lp.turned;
      else if (ev.when === 'walkerNear') go = walkerDist < 5.5 && walkerState.s > s;
      if (!go) return;
      lp.fired.add(i);
      // A beat walked a second time (after a wrong turn) does not repeat lines already read.
      if (!beat.choice && eventLines(ev).every((id) => walk.shown.has(id) || captions.has(id))) return;
      if (ev.caption) captions.caption(line(ev.caption), { urgent: ev.when === 'notice' || ev.when === 'turn' });
      if (ev.scene) startSeq(ev.scene, ev.hold !== false);
    });
  }

  const eventLines = (ev) => {
    const ids = ev.caption ? [ev.caption] : [];
    for (const st of ev.scene || []) {
      if (st.caption) ids.push(st.caption);
      if (st.say) ids.push(...[].concat(st.say));
    }
    return ids.length ? ids : [null]; // an event with no words always plays
  };

  // Is the anomaly close and roughly in front of the camera?
  function facingAnomaly(radius, minDot) {
    const pos = anomalyFx.position;
    if (!pos) return false;
    tmp.copy(pos).sub(view.camera.position);
    const dist = tmp.length();
    if (dist > radius) return false;
    view.camera.getWorldDirection(fwd);
    return tmp.multiplyScalar(1 / Math.max(dist, 1e-4)).dot(fwd) > minDot;
  }

  const needsAim = () => !!(lp && lp.loop && lp.loop.beat && lp.loop.beat.aimTheo && lp.loop.anomaly && !lp.aimed);
  const choicePending = () => !!(lp && lp.loop && lp.loop.kind === 'choice' && !lp.choiceOpen);

  function updateLoop(dt) {
    const s = playerS();
    const loop = lp.loop;

    // Turning round: the band dings the moment they do, right or wrong.
    lp.furthest = Math.max(lp.furthest, s);
    if (!lp.turned && controls.moving) {
      const walkedBack = Math.cos(controls.yaw) < -0.3 && s < lp.furthest - 1;
      if (walkedBack || s < -1.5) {
        if (needsAim()) {
          // Loop three: this turn does not count until Theo has seen the frame.
          if (lp.aimHintT <= 0) {
            lp.aimHintT = 8;
            captions.caption(hint(HINTS.theoNotSeen), { urgent: true });
          }
        } else {
          lp.turned = true;
          hud.ding();
        }
      }
    }

    // Daniel notices the scripted anomalies himself; that is what a top walker does.
    if (!lp.noticed && loop.kind === 'story' && loop.anomaly && facingAnomaly(5, 0.55)) lp.noticed = true;

    // Loop three: the player has to aim Theo at the frame before turning back.
    if (needsAim()) {
      const want = facingAnomaly(6.5, 0.45);
      if (want !== lp.promptOn) {
        lp.promptOn = want;
        hud.setPrompt(want ? PROMPTS.aimTheo : '');
      }
      lp.aimHintT -= dt;
    }

    fireEvents(s);

    // The loop-eight hesitation: the band keeps blinking and counting.
    if (lp.bandTick !== null) {
      lp.bandTick += dt;
      const whole = Math.floor(lp.bandTick);
      if (whole !== lp.bandShown) {
        lp.bandShown = whole;
        const mm = Math.floor(whole / 60);
        const ss = String(whole % 60).padStart(2, '0');
        hud.setBandLine(`${SCREEN_TEXT.hesitation} ${mm}:${ss}`);
      }
    }

    if (lp.choiceOpen) {
      lp.choiceT += dt;
      if (!corridor.falseExitOpen && lp.choiceT >= WALK_RULES.falseExitAfterChoiceSeconds) {
        corridor.setFalseExit(true); // long hesitation: the hallway makes its offer
        hud.setBlink(0.5);
        lp.flash = 0.12;
      }
    } else if (!seq || !seq.hold) {
      // Standing still too long anywhere else is noted too.
      lp.idle = controls.moving ? 0 : lp.idle + dt;
      if (lp.idle < 0.5) lp.idleArmed = true;
      if (lp.idleArmed && lp.idle >= WALK_RULES.hesitationSeconds) {
        lp.idleArmed = false;
        walk.hesitations += 1;
        hud.bandWarn(SCREEN_TEXT.hesitation);
      }
    }
    if (lp.flash > 0) {
      lp.flash -= dt;
      if (lp.flash <= 0) hud.setBlink(0);
    }

    // Stepping into the false exit.
    if (corridor.falseExitOpen && controls.x > W / 2 + 0.55) {
      startWalkerEnding();
      return;
    }

    if (s >= L) commit(FORWARD);
    else if (s <= BACK_LINE) commit(BACK);
  }

  function updateTiles(dt) {
    if (tileT < 0) return;
    tileT = Math.min(1, tileT + dt / 2.6);
    tileNow.copy(tileFrom).lerp(tileTo, smooth(tileT));
    corridor.setTileColor(tileNow);
    if (tileT >= 1) tileT = -1;
  }

  // Theo trails half a step behind Daniel, holding on. "Behind" follows the way the pair is
  // walking, not where the player happens to be looking, so looking round finds him there.
  function theoTarget() {
    const st = theoState;
    if (controls.x < -0.75) st.side = 1;
    else if (controls.x > 0.75) st.side = -1;
    const x = clamp(controls.x + st.side * 0.45, -W / 2 + 0.3, W / 2 - 0.3);
    return { x, z: controls.z + st.dir * 0.7 };
  }

  function snapTheo() {
    theoState.dir = 1;
    theoState.drift = 0;
    theoState.side = -1;
    const t = theoTarget();
    theoState.x = t.x;
    theoState.z = t.z;
    theoState.yaw = 0;
    theoState.lastZ = controls.z;
    theo.group.position.set(t.x, 0, t.z);
    theo.group.rotation.y = 0;
  }

  function lookToward(person, st, target, dt) {
    // Turn the head toward a world point, within what a neck can do.
    person.head.getWorldPosition(tmp);
    const dx = target.x - tmp.x;
    const dy = target.y - tmp.y;
    const dz = target.z - tmp.z;
    const yaw = wrapAngle(Math.atan2(-dx, -dz) - st.yaw);
    const pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    easeHead(person, st, clamp(yaw, -1.2, 1.2), clamp(pitch, -0.9, 0.9), dt);
  }

  function easeHead(person, st, yaw, pitch, dt) {
    const k = Math.min(1, dt * 6);
    st.headYaw += (yaw - st.headYaw) * k;
    st.headPitch += (pitch - st.headPitch) * k;
    person.setHeadYaw(st.headYaw);
    person.setHeadPitch(st.headPitch);
  }

  const lookTarget = new THREE.Vector3();
  // Where Theo's eyes go when he is "looking at the wrong things": ceiling, corners, floor.
  const WANDER = [
    [0, -0.75],
    [0.9, -0.45],
    [-0.8, -0.5],
    [0.2, 0.6],
  ];

  function updateTheo(dt) {
    const st = theoState;
    // Work out which way the pair is heading from how the player has actually moved.
    st.drift = clamp(st.drift + (st.lastZ - controls.z), -0.6, 0.6);
    st.lastZ = controls.z;
    if (st.drift >= 0.6) st.dir = 1;
    else if (st.drift <= -0.6) st.dir = -1;
    const t = theoTarget();
    const dx = t.x - st.x;
    const dz = t.z - st.z;
    const gap = Math.hypot(dx, dz);
    let moved = 0;
    if (gap > 3) {
      snapTheo();
    } else if (!st.stopped) {
      const k = Math.min(1, dt * 7);
      st.x += dx * k;
      st.z += dz * k;
      moved = gap * k;
      const heading = st.dir > 0 ? 0 : Math.PI;
      st.yaw += wrapAngle(heading - st.yaw) * Math.min(1, dt * 7);
    }
    const speed = dt > 0 ? moved / dt : 0;
    theoState.phase += speed * dt * 3.4;
    theo.setWalk(theoState.phase, clamp(speed / 2.2, 0, 1));
    theo.setArmRaise('R', 0.25, 0.7); // his hand in Daniel's
    theo.group.position.set(theoState.x, 0, theoState.z);
    theo.group.rotation.y = theoState.yaw;

    if (theoState.look === 'wander') {
      theoState.lookT += dt;
      const [y, p] = WANDER[Math.floor(theoState.lookT / 1.1) % WANDER.length];
      easeHead(theo, theoState, y, p, dt);
    } else if (theoState.look === 'walker' && walkerState.active) {
      lookTarget.set(WALKER_X, 1.6, -walkerState.s);
      lookToward(theo, theoState, lookTarget, dt);
    } else if (theoState.look === 'floor') {
      easeHead(theo, theoState, 0, 0.62, dt);
    } else if (theoState.look === 'anomaly' && anomalyFx.position) {
      lookToward(theo, theoState, anomalyFx.position, dt);
    } else {
      easeHead(theo, theoState, 0, 0.05, dt);
    }

    if (theoState.bandT > 0) {
      theoState.bandT -= dt;
      // Blink.
      theo.setBandLight(theoState.bandT > 0 && Math.floor(theoState.bandT * 4) % 2 === 0 ? BAND_RED : null);
    }
  }

  function updateWalker(dt) {
    if (!walkerState.active) {
      walker.group.visible = false;
      return;
    }
    let speed = WALKER_SPEED;
    // During the loop-six scene he drifts past slowly, so there is time to see him.
    if (walkerState.mode === 'slow' && walkerState.s - playerS() < 2.6) speed = 0.13;
    walkerState.s -= speed * dt;
    walkerState.phase += speed * dt * 2.6;
    walker.setWalk(walkerState.phase, clamp(speed / 1.3, 0.15, 1));
    walker.group.visible = walkerState.s > -16;
    walker.group.position.set(WALKER_X, 0, -walkerState.s);
    walker.group.rotation.y = Math.PI; // walking the other way
  }

  function updateLights() {
    const z = controls.z;
    sun.position.set(0.5, 6, z + 0.4);
    sun.target.position.set(0, 0, z);
    corridor.shadowSheet.position.z = z;
  }

  function updateBlink(dt) {
    const before = blinkT;
    blinkT += dt;
    if (pending && before < SWAP_AT && blinkT >= SWAP_AT) {
      applyPending();
      pending = null;
    }
    if (blinkT >= BLINK_END) {
      if (pending) {
        applyPending();
        pending = null;
      }
      blinkT = -1;
      hud.setBlink(0);
      return;
    }
    let dark = 0;
    for (let i = 0; i < BLINK.length - 1; i++) {
      const [t0, d0] = BLINK[i];
      const [t1, d1] = BLINK[i + 1];
      if (blinkT >= t0 && blinkT < t1) {
        dark = d0 + ((d1 - d0) * (blinkT - t0)) / (t1 - t0);
        break;
      }
    }
    hud.setBlink(dark);
  }

  // ------------------------------------------------------------------ the walker ending
  // Take the false exit and you become a walker: calm, eyes down, passing through every
  // copy. No Game Over screen; the player simply walks past Daniel and Theo.

  function startWalkerEnding() {
    ending = { t: 0, swapped: false, done: false, passT: -1 };
    clearSeqs();
    captions.clear();
    overlays.hide();
    hud.setChoice(null);
    hud.setObjective('');
    hud.setPrompt('');
    hud.setBandWarn(false);
    hud.setBandLine('');
    controls.frozen = true;
    controls.canMove = false;
    lp.bandTick = null;
  }

  const WE = { white: 2.0, hold: 4.6, clear: 6.8, camS: 19, pairS: -4, pairSpeed: 2.1, mySpeed: 1.15 };

  function updateWalkerEnding(dt) {
    const e = ending;
    e.t += dt;
    const t = e.t;
    if (t < WE.white) {
      hud.setFade('#fff6d6', smooth(t / WE.white));
      hud.setCenterText(ENDINGS.walker.offer, smooth(clamp((t - 0.7) / 1.2, 0, 1)));
      return;
    }
    if (!e.swapped) {
      e.swapped = true;
      // Now on the other side: a walker in someone else's copy of the hallway.
      corridor.setFalseExit(false);
      anomalyFx.set(null);
      walkerState.active = false;
      walker.group.visible = false;
      tileNow.set(CORRIDOR.TILE_BASELINE);
      corridor.setTileColor(tileNow);
      corridor.setExitCount(0);
      controls.minPitch = -1.25;
      controls.setPose({ x: WALKER_X, z: -WE.camS, yaw: Math.PI, pitch: -0.5 });
      e.camS = WE.camS;
      e.pairS = WE.pairS;
      otherDaniel.group.visible = true;
      hud.setBandVisible(false); // walkers wear no wristband
      theo.group.visible = true;
      theo.setBandLight(null);
      theoState.headYaw = 0;
      theoState.headPitch = 0;
    }
    if (t < WE.hold) {
      hud.setFade('#fff6d6', 1);
    } else if (t < WE.clear) {
      const k = (t - WE.hold) / (WE.clear - WE.hold);
      hud.setFade('#fff6d6', 1 - smooth(k));
      hud.setCenterText(ENDINGS.walker.offer, 1 - smooth(clamp(k * 1.6, 0, 1)));
    } else if (e.passT < 0) {
      hud.setFade('#000', 0);
      hud.setCenterText('');
    }

    if (t >= WE.hold) {
      // Walking, eyes on the floor. Nothing to decide any more.
      e.camS -= WE.mySpeed * dt;
      e.pairS += WE.pairSpeed * dt;
      const bob = Math.sin(t * 5.2) * 0.012;
      controls.setPose({ x: WALKER_X, z: -e.camS, yaw: Math.PI, pitch: -0.5 + bob });

      const phase = t * 5.4;
      otherDaniel.group.position.set(-0.15, 0, -e.pairS);
      otherDaniel.group.rotation.y = 0;
      otherDaniel.setWalk(phase, 1);
      otherDaniel.setArmRaise('L', 0.2, 0.55);
      theo.group.position.set(-0.68, 0, -e.pairS + 0.2);
      theo.group.rotation.y = 0;
      theo.setWalk(phase * 1.25, 1);
      theo.setArmRaise('R', 0.25, 0.7);
      // Theo is the one who looks at faces.
      theoState.yaw = 0;
      lookTarget.copy(view.camera.position);
      lookToward(theo, theoState, lookTarget, dt);

      if (e.passT < 0 && e.pairS > e.camS + 1.5) e.passT = t;
      if (e.passT >= 0) {
        const k = clamp((t - e.passT - 1.6) / 1.6, 0, 1);
        hud.setFade('#000', smooth(k));
        if (k >= 1 && !e.done) {
          e.done = true;
          emit('end', { ended: 'walker', ...stats() });
        }
      }
    }
  }

  // ------------------------------------------------------------------ scene interface

  function update(dt) {
    if (!logic) return;
    captions.update(dt);
    if (ending) {
      updateWalkerEnding(dt);
      updateLights();
      return;
    }
    if (seq && seq.wait > 0) {
      seq.wait -= dt;
      if (seq.wait <= 0) stepSeq();
    }
    updateTiles(dt);
    // "He didn't look down": if the floor of the view was raised, lift the gaze to it.
    if (controls.pitch < controls.minPitch) {
      controls.setPose({ pitch: Math.min(controls.minPitch, controls.pitch + dt * 1.6) });
    }
    updateFlicker(dt);
    if (blinkT >= 0) updateBlink(dt);
    else if (lp.loop && !logic.state.ended) {
      if (!seq || !seq.hold) walk.seconds += dt;
      updateLoop(dt);
    }
    if (pendingEnd && blinkT < 0) {
      pendingEnd.delay -= dt;
      if (pendingEnd.delay <= 0 && !captions.busy) {
        const { ended } = pendingEnd;
        pendingEnd = null;
        emit('end', { ended, ...stats() });
      }
    }
    if (!ending) {
      updateTheo(dt);
      updateWalker(dt);
      updateCamEase(dt);
    }
    updateLights();
  }

  // Fluorescent flicker: two quick dips in the light, a few times a minute.
  const FLICK = [
    [0.0, 0.22],
    [0.05, 0],
    [0.12, 0.16],
    [0.17, 0],
  ];
  function updateFlicker(dt) {
    if (blinkT >= 0 || pendingEnd || (lp && lp.flash > 0)) {
      flick.t = -1;
      if (blinkT >= 0) flick.wait = Math.max(flick.wait, 1.5); // never right after a blink
      return;
    }
    if (flick.t < 0) {
      flick.wait -= dt;
      if (flick.wait > 0) return;
      flick.wait = 9 + rng() * 14;
      flick.t = 0;
      emit('flicker');
    }
    flick.t += dt;
    let dark = 0;
    for (const [at, d] of FLICK) if (flick.t >= at) dark = d;
    hud.setBlink(dark);
    if (flick.t >= FLICK[FLICK.length - 1][0]) flick.t = -1;
  }

  // A scene turning Daniel's head: toward Theo, the walker's face, or back down the hallway.
  function updateCamEase(dt) {
    if (!camEase) return;
    camEase.t += dt;
    let yaw = 0;
    let pitch = 0;
    if (camEase.target === 'theo' || camEase.target === 'walker') {
      const who = camEase.target === 'theo' ? theo : walker;
      who.head.getWorldPosition(tmp);
      const dx = tmp.x - controls.x;
      const dz = tmp.z - controls.z;
      yaw = Math.atan2(-dx, -dz);
      pitch = Math.atan2(tmp.y - controls.eye, Math.hypot(dx, dz));
    }
    const k = Math.min(1, dt * 5);
    controls.setPose({
      yaw: controls.yaw + wrapAngle(yaw - controls.yaw) * k,
      pitch: controls.pitch + (Math.max(pitch, controls.minPitch) - controls.pitch) * k,
    });
    if (camEase.t > 0.9) camEase = null;
  }

  // The scene owns its walls: keep the player inside the corridor.
  function constrain(x, z, px) {
    const half = W / 2 - WALL_MARGIN;
    let s = -z;
    let minS = BACK_LINE - 3;
    // Loop three cannot be turned back on until Theo has seen the frame; loop eight
    // cannot be left until Daniel has stopped to look at the tiles.
    if (needsAim() || choicePending()) minS = BACK_LINE + 0.3;
    if (choicePending()) s = Math.min(s, L - 0.5);
    s = clamp(s, minS, L + 3);
    if (corridor.falseExitOpen) {
      const d0 = FXIT.s0 + 0.3;
      const d1 = FXIT.s1 - 0.3;
      if (px > half + 0.001) {
        // Already in the doorway: stay between its jambs.
        return { x: clamp(x, -half, W / 2 + 1.4), z: -clamp(s, d0, d1) };
      }
      if (s > d0 && s < d1) return { x: clamp(x, -half, W / 2 + 1.4), z: -s };
    }
    return { x: clamp(x, -half, half), z: -s };
  }

  // E / click. Returns true if the hallway used it.
  function interact() {
    if (!lp || ending || blinkT >= 0) return false;
    if (needsAim() && facingAnomaly(6.5, 0.45)) {
      lp.aimed = true;
      lp.noticed = true;
      theoState.look = 'anomaly';
      hud.setPrompt('');
      hud.setObjective(OBJECTIVES.aimed);
      captions.caption(line(lp.loop.beat.aimTheo.line), { urgent: true });
      return true;
    }
    return false;
  }

  return {
    name: 'hallway',
    scene,
    far: 80,
    corridor,
    anomalyFx,
    people: { theo, walker, otherDaniel },
    start,
    update,
    constrain,
    interact,
    commit,
    stats,
    // Enter: whisper to Theo. Not during a story scene, a blink or an ending.
    talk() {
      if (!lp || ending || pendingEnd || logic.state.ended || lp.choiceOpen || captions.blocking) return false;
      if (blinkT >= 0 || (seq && seq.hold) || !theo.group.visible || !ctx.talkTo) return false;
      // What Theo may talk about depends on which story lines have been on screen this walk.
      const unlocked = Object.keys(UNLOCK_AFTER).filter((u) => walk && walk.shown.has(UNLOCK_AFTER[u]));
      return ctx.talkTo('theo', { place: 'hallway', unlocked });
    },
    get logic() {
      return logic;
    },
    get busy() {
      return blinkT >= 0;
    },
    get inScene() {
      return !!(seq && seq.hold);
    },
    get loopFlags() {
      return lp;
    },
    get walkState() {
      return walk;
    },
    on(name, fn) {
      listeners[name].add(fn);
      return () => listeners[name].delete(fn);
    },
  };
}
