import * as THREE from 'three';
import { buildCity, CITY } from './props/city.js';
import { makePerson, PEOPLE } from './props/people.js';
import { CANON, SCREEN_TEXT } from '../data/canon.js';
import { OBJECTIVES, PROMPTS, HINTS, SIGNS, ASK } from '../data/uiText.js';
import { STREET_BEATS, OUTSIDE_BEATS, REPORT_BEATS, STREET_RULES } from '../data/streetBeats.js';
import { TILES_EXCHANGE, DAY_HINTS, dayData } from '../data/days.js';
import {
  makeMover,
  createInteractables,
  createSequencer,
  createFollower,
  createCamEase,
  createStepper,
  headToward,
  clamp,
  smooth,
  wrapAngle,
} from './sceneKit.js';

// The city: one set, three visits.
//   'morning'  the walk from home to the hallway entrance (street, square, entrance)
//   'after'    outside again after the exit screen: the red crosswalks, Theo's question
//   'report'   outside after reporting: the walk ends at the Wellness Centre doors
//   'day'      a day of the redesign: out of the hallway, alone, free to roam, then home
// Which line plays where is data (src/data/streetBeats.js); the words are in canon.js.

const SKY = '#dfe6ea';
const TALK_SPEED = 1.7; // walking while Daniel explains
const WALK_SPEED = 2.8;

// --- 'day' mode -----------------------------------------------------------------------------------
const SPEAKERS = { theo: 'Theo', daniel: 'Daniel' };
// The exchange as spoken captions, made once so the scene can recognise them as they appear.
const EXCHANGE_LINES = TILES_EXCHANGE.map((e) => ({
  kind: 'dialogue',
  speaker: SPEAKERS[e.speaker] || e.speaker,
  text: e.text,
}));
const EXCHANGE_NEAR = 9; // metres: the exchange starts the first time the player is this close
// (from the hallway that is as the player steps onto the crossing, with the two of them in view across it)
const EXCHANGE_GAP = 0.9; // seconds between one line ending and the next
const EXCHANGE_LINGER = 1.6; // seconds they stay where they are after the last line
const EXCHANGE_GIVE_UP = 15; // seconds: a line that never reaches the screen is skipped
const HINT_AFTER = 25; // seconds: the hint comes anyway if the player never went near them
const PAIR_Z = CITY.CROSS2.z0 + 2.2; // on the pavement, home side of the second crosswalk
const PAIR_THEO_X = 1.35;
const PAIR_DANIEL_X = 2.15;
const PAIR_SPEED = 1.0; // a slow walk
const PAIR_GONE_DIST = 45; // this far off they are taken away, if the player is not looking
const PAIR_FOG_DIST = 130; // and this far off they are lost in the haze anyway
const PAIR_GONE_Z = CITY.STREET_B.z0 + 1; // just into the square: from here they can be taken away unseen
const PAIR_STOP_Z = CITY.SQUARE.z0 - 2; // the far end of the square: as far as they ever walk
const PAIR_UNSEEN_DOT = 0.3; // the player is looking more than about 70 degrees away from them
const PAIR_RADIUS = 0.55; // the player's centre is kept this far from the pair
const HOME_FADE = 0.6;
// The captions' own reading time (src/ui/captions.js), so the next line waits for it.
const readSeconds = (text) => Math.max(2.0, 0.8 + text.length * 0.05);

// The poster's words, one per line where it fits: a short word joins the next one.
function posterLines(sentence) {
  const words = String(sentence || '').toUpperCase().split(/\s+/).filter(Boolean);
  const lines = [];
  for (let i = 0; i < words.length; i++) {
    if (words[i].length <= 2 && i + 1 < words.length) {
      lines.push(`${words[i]} ${words[i + 1]}`);
      i += 1;
    } else lines.push(words[i]);
  }
  return lines;
}

export function createStreet(ctx) {
  const { view, controls, hud, captions, overlays, closeLooks, talkBox, sound } = ctx;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 35, 135);
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9c9c4', 2.2));
  const sun = new THREE.DirectionalLight('#ffffff', 1.0);
  sun.position.set(-30, 60, 20);
  scene.add(sun);

  const set = buildCity({
    text: {
      lamppost: SCREEN_TEXT.lamppost,
      wellness: SCREEN_TEXT.wellness,
      kiosk: SIGNS.kiosk,
      entrance: SIGNS.entrance,
      studentsDoor: SIGNS.studentsDoor,
      adultsDoor: SIGNS.adultsDoor,
      poster: posterLines(SCREEN_TEXT.neverTrust),
    },
  });
  scene.add(set.group);
  const A = set.anchors;

  // --- People ---
  const noShadow = (o) => ({ ...o, castShadow: false });
  const theo = makePerson(noShadow(PEOPLE.theo));
  scene.add(theo.group);
  const follow = createFollower(theo, controls);
  const theoHeadSt = {};
  const theoHead = new THREE.Vector3();

  // Second graders in two rows under the statue.
  const kids = [];
  for (let i = 0; i < 6; i++) {
    const kid = makePerson(noShadow({ ...PEOPLE.child(i + 2), height: 1.14 + (i % 3) * 0.03 }));
    const col = (i % 3) - 1;
    const row = Math.floor(i / 3);
    kid.group.position.set(A.chantSpot.x + col * 0.75, 0, A.chantSpot.z + row * 0.8);
    kid.group.rotation.y = 0; // facing the bronze man
    kid.setHeadPitch(-0.35); // looking up at him
    scene.add(kid.group);
    kids.push(kid);
  }
  const kidsCentre = new THREE.Vector3(A.chantSpot.x, 1.1, A.chantSpot.z + 0.4);

  // Adults filing into the next door, eyes already on the floor.
  const adults = [];
  for (let i = 0; i < 4; i++) {
    const adult = makePerson(noShadow(PEOPLE.adult(i * 3 + 1)));
    adult.setHeadPitch(0.42);
    scene.add(adult.group);
    adults.push({ person: adult, z: 0, phase: i * 1.7 });
  }
  const ADULT_FROM = CITY.CROSS2.z0 + 4; // where the line of adults comes into view
  const ADULT_GAP = 3.2;

  // Day mode: Daniel and Theo by the red crosswalk (not the Theo who follows the player).
  const pairTheo = makePerson(noShadow(PEOPLE.theo));
  const pairDaniel = makePerson(noShadow(PEOPLE.daniel));
  for (const p of [pairTheo, pairDaniel]) {
    p.group.visible = false;
    scene.add(p.group);
  }

  const listeners = { done: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  const constrainMove = makeMover(set.walkable, set.colliders, 0.3);
  const things = createInteractables({ view, hud });
  const cam = createCamEase(controls);
  const steps = createStepper(controls, () => sound.footstep());
  const line = (id) => CANON[id] || id;

  let mode = 'morning';
  let t = 0;
  let fired = 0; // how many position beats have played (they go strictly in order)
  let talkDone = false;
  let scanned = false;
  let doorT = -1; // the students' door sliding open
  let adultDoor = 0;
  let autoWalk = null; // { path, i, speed, done }
  let finishing = null; // { t } the tile comparison / the final fade
  let shownIds = new Set();
  let chantLevel = 0;
  let day = null; // the DAYS entry in 'day' mode
  let hinted = false;
  // The exchange: 'none' | 'waiting' | 'playing' | 'done'.
  //   line: index of the line queued or on screen; shownAt: when it appeared (-1 = not yet)
  let ex = { state: 'none', line: 0, queuedAt: 0, shownAt: -1 };
  // The pair: 'hidden' | 'standing' | 'walking'.
  let pair = { state: 'hidden', z: PAIR_Z, phase: 0 };

  captions.onLine?.((l) => {
    if (l.id) shownIds.add(l.id);
    if (mode === 'day' && ex.state === 'playing' && l === EXCHANGE_LINES[ex.line]) {
      ex.shownAt = t;
      onExchangeLine(ex.line);
    }
  });

  const seqr = createSequencer({
    captions,
    controls,
    resolve: line,
    fx: {
      objective(key) {
        hud.setObjective(OBJECTIVES[key] || '');
      },
      speed(v) {
        controls.speed = v === 'talk' ? TALK_SPEED : WALK_SPEED;
      },
      talkDone() {
        talkDone = true;
      },
      lookAt(what) {
        if (what === 'theo') cam.lookAt(theo.head.getWorldPosition(theoHead).clone());
        else if (what === 'wellness') cam.lookAt(A.wellnessSign, 1.2);
        else if (what === 'crosswalk') cam.lookAt(A.crosswalk2, 1.0);
        else if (what === 'statue') cam.lookAt(A.statueHead, 1.2);
        else if (what === 'okafor') cam.lookAt(A.okaforWindow, 1.1);
        else if (what === 'ahead') cam.lookAt(mode === 'morning' ? 0 : Math.PI);
      },
      theoStop(flag) {
        follow.state.stopped = flag !== false;
      },
      notebook(stage) {
        if (stage) overlays.showNotebook({ squares: STREET_RULES.notebookSquares, from: '#ffffff', to: STREET_RULES.tileNow, stage });
        else overlays.hide();
      },
      band(text) {
        hud.setBandLine(text || '');
        hud.setBandWarn(!!text);
      },
      ask() {
        askTheo();
      },
      walk(name) {
        startAutoWalk(name);
      },
      doorOpen() {
        doorT = 0;
        sound.doorSlide();
      },
      finish(kind) {
        finishing = { kind, t: 0 };
        controls.canMove = false;
      },
    },
  });

  // --- The typed answer to Theo ---------------------------------------------------------------
  function askTheo() {
    controls.canMove = false;
    ctx.releaseMouse?.();
    hud.setHint('');
    hud.setBandVisible(false); // the text box sits where the band is
    let answered = false;
    const go = () => {
      if (answered) return;
      answered = true;
      talkBox.close();
      hud.setBandVisible(true);
      ctx.captureMouse?.();
      seqr.play(OUTSIDE_BEATS.afterAnswer, { hold: true });
    };
    talkBox.open({
      name: 'Theo',
      placeholder: ASK.placeholder,
      closeLabel: ASK.skip,
      maxLength: 200,
      onSend: (text) => {
        ctx.onAnswer?.(text);
        go();
      },
      onClose: go,
    });
    talkBox.addLine({ who: 'them', name: 'Theo', text: ASK.question });
  }

  // --- Being steered: the camera walks a path by itself -------------------------------------------
  function startAutoWalk(name) {
    const path = (mode === 'report' ? REPORT_BEATS.paths : OUTSIDE_BEATS.paths)[name];
    if (!path) return;
    controls.frozen = true;
    controls.canMove = false;
    autoWalk = { path: path.points.map((p) => ({ ...p })), i: 0, speed: path.speed || 1.3, then: path.then };
  }

  function updateAutoWalk(dt) {
    const w = autoWalk;
    const p = w.path[w.i];
    const dx = p.x - controls.x;
    const dz = p.z - controls.z;
    const d = Math.hypot(dx, dz);
    const stepLen = w.speed * dt;
    if (d <= stepLen) {
      controls.setPose({ x: p.x, z: p.z });
      w.i += 1;
      if (w.i >= w.path.length) {
        autoWalk = null;
        if (w.then) seqr.play(w.then, { hold: true });
      }
      return;
    }
    const yaw = Math.atan2(-dx, -dz);
    controls.setPose({
      x: controls.x + (dx / d) * stepLen,
      z: controls.z + (dz / d) * stepLen,
      yaw: controls.yaw + wrapAngle(yaw - controls.yaw) * Math.min(1, dt * 3),
      pitch: controls.pitch + (-0.04 - controls.pitch) * Math.min(1, dt * 3),
    });
  }

  // --- Things to use -------------------------------------------------------------------------------
  function buildThings() {
    things.clear();
    if (mode === 'day') {
      buildDayThings();
      return;
    }
    if (mode !== 'morning') return;
    things.add({
      id: 'scanner',
      pos: A.scanner,
      radius: 2.6,
      minDot: 0.6,
      label: PROMPTS.scan,
      enabled: () => !scanned,
      use() {
        scanned = true;
        sound.scan();
        set.setScannerLight('#35d07f');
        hud.setBandLine(SIGNS.scanned, 2200);
        hud.setObjective(OBJECTIVES.enter);
      },
    });
    things.add({
      id: 'door',
      pos: A.entranceDoor,
      radius: 3.0,
      minDot: 0.6,
      label: PROMPTS.takeHand,
      use() {
        if (!scanned) {
          captions.caption({ kind: 'hint', text: HINTS.scanFirst });
          cam.lookAt(A.scanner);
          return;
        }
        things.clear();
        hud.setObjective('');
        seqr.play(STREET_BEATS.enter, { hold: true });
      },
    });
    if (ctx.talkTo) {
      things.add({
        id: 'kid',
        pos: kidsCentre,
        radius: 3.2,
        minDot: 0.75,
        label: PROMPTS.talkKid,
        use: () => ctx.talkTo('secondGrader', { place: 'square' }),
      });
      things.add({
        id: 'kiosk',
        pos: A.kioskScreen,
        radius: 2.6,
        minDot: 0.75,
        label: PROMPTS.kiosk,
        use: () => ctx.talkTo('kiosk', { place: 'square' }),
      });
      things.add({
        id: 'theo',
        pos: theoHead,
        radius: 2.0,
        minDot: 0.85,
        label: PROMPTS.talkTheo,
        use: () => ctx.talkTo('theo', { place: 'street' }),
      });
    }
  }

  function buildDayThings() {
    if (ctx.talkTo) {
      things.add({
        id: 'kid',
        pos: kidsCentre,
        radius: 3.2,
        minDot: 0.75,
        label: PROMPTS.talkKid,
        use: () => ctx.talkTo('secondGrader', { place: 'square' }),
      });
      things.add({
        id: 'kiosk',
        pos: A.kioskScreen,
        radius: 2.6,
        minDot: 0.75,
        label: PROMPTS.kiosk,
        use: () => ctx.talkTo('kiosk', { place: 'day' }),
      });
    }
    things.add({
      id: 'home',
      pos: A.homeDoor,
      radius: 3.0,
      minDot: 0.5,
      label: DAY_HINTS.homeDoor,
      use() {
        things.clear();
        controls.canMove = false;
        finishing = { kind: 'home', t: 0 };
      },
    });
  }

  // --- Day mode: the exchange by the red crosswalk --------------------------------------------------
  function placePair(z) {
    pairTheo.group.position.set(PAIR_THEO_X, 0, z);
    pairDaniel.group.position.set(PAIR_DANIEL_X, 0, z);
  }

  function resetPair(show) {
    pair = { state: show ? 'standing' : 'hidden', z: PAIR_Z, phase: 0 };
    for (const p of [pairTheo, pairDaniel]) {
      p.group.visible = show;
      p.group.rotation.y = 0; // facing the crosswalk (-Z)
      p.setWalk(0, 0);
      p.clearArm('L');
      p.clearArm('R');
      p.setHeadYaw(0);
    }
    placePair(PAIR_Z);
    pairTheo.setHeadPitch(0.6); // looking down at the red crossing
    pairDaniel.setHeadPitch(0.15);
  }

  function queueExchangeLine(i) {
    ex.line = i;
    ex.queuedAt = t;
    ex.shownAt = -1;
    captions.caption(EXCHANGE_LINES[i]);
  }

  // A line of the exchange has just reached the screen.
  function onExchangeLine(i) {
    const who = TILES_EXCHANGE[i] && TILES_EXCHANGE[i].speaker;
    if (who === 'theo') {
      pairTheo.setHeadPitch(-0.35); // up at his brother
      pairTheo.setHeadYaw(-0.55); // Daniel is on his right (+X)
      pairDaniel.setHeadPitch(0.35);
      pairDaniel.setHeadYaw(0.5);
    } else if (who === 'daniel') {
      pairDaniel.setHeadPitch(0.4);
      pairDaniel.setHeadYaw(0.55);
    }
  }

  function startPairWalk() {
    pair.state = 'walking';
    for (const p of [pairTheo, pairDaniel]) {
      p.group.rotation.y = Math.PI; // toward the square (+Z)
      p.setHeadYaw(0);
    }
    pairTheo.setHeadPitch(0.25);
    pairDaniel.setHeadPitch(0.1);
  }

  function hidePair() {
    pair.state = 'hidden';
    pairTheo.group.visible = false;
    pairDaniel.group.visible = false;
  }

  function updateDay(dt) {
    const pdx = controls.x - (PAIR_THEO_X + PAIR_DANIEL_X) / 2;
    const pdz = controls.z - pair.z;
    const pairDist = Math.hypot(pdx, pdz);

    if (ex.state === 'waiting' && pair.state === 'standing' && pairDist < EXCHANGE_NEAR) {
      ex.state = 'playing';
      queueExchangeLine(0);
    } else if (ex.state === 'playing') {
      const text = EXCHANGE_LINES[ex.line].text;
      const shown = ex.shownAt >= 0;
      const last = ex.line + 1 >= EXCHANGE_LINES.length;
      const read = shown && t - ex.shownAt >= readSeconds(text) + (last ? EXCHANGE_LINGER : EXCHANGE_GAP);
      const lost = !shown && t - ex.queuedAt >= EXCHANGE_GIVE_UP;
      if (read || lost) {
        if (ex.line + 1 < EXCHANGE_LINES.length) queueExchangeLine(ex.line + 1);
        else {
          ex.state = 'done';
          startPairWalk();
        }
      }
    }

    if (pair.state === 'walking') {
      // Someone standing right in front of them: they wait, they do not walk through.
      const nearX = clamp(controls.x, PAIR_THEO_X, PAIR_DANIEL_X);
      const gapZ = controls.z - pair.z;
      const blocked = gapZ > 0 && Math.hypot(controls.x - nearX, gapZ) < PAIR_RADIUS + 0.35;
      if (!blocked) {
        pair.z += PAIR_SPEED * dt;
        pair.phase += PAIR_SPEED * dt * 3.4;
      }
      placePair(pair.z);
      pairTheo.setWalk(pair.phase, blocked ? 0 : 0.5);
      pairDaniel.setWalk(pair.phase + 0.4, blocked ? 0 : 0.45);
      // They are taken away only where the player cannot see it happen: far off, or once
      // they are into the square and the player is looking somewhere else.
      const toX = (PAIR_THEO_X + PAIR_DANIEL_X) / 2 - controls.x;
      const toZ = pair.z - controls.z;
      const facing = pairDist > 0.01 ? (-Math.sin(controls.yaw) * toX - Math.cos(controls.yaw) * toZ) / pairDist : 1;
      const unseen = facing < PAIR_UNSEEN_DOT;
      if (pairDist > PAIR_FOG_DIST || (unseen && (pairDist > PAIR_GONE_DIST || pair.z >= PAIR_GONE_Z))) hidePair();
      else if (pair.z >= PAIR_STOP_Z) {
        // The far end of the square, still watched: they stand and wait.
        pair.z = PAIR_STOP_Z;
        placePair(pair.z);
        pairTheo.setWalk(0, 0);
        pairDaniel.setWalk(0, 0);
      }
    }
    // Someone standing in their way is eased aside, not walked through.
    if (pair.state !== 'hidden') {
      const out = pushOutOfPair(controls.x, controls.z, controls.x, controls.z - 1);
      if (out.x !== controls.x || out.z !== controls.z) {
        const safe = constrainMove(out.x, out.z, controls.x, controls.z);
        controls.shift(safe.x - controls.x, safe.z - controls.z);
      }
    }

    if (!hinted && (ex.state === 'done' || ex.state === 'none' || (ex.state === 'waiting' && t >= HINT_AFTER))) {
      hinted = true;
      hud.setObjective(DAY_HINTS.goHome);
    }
  }

  // Keep the player out of the pair: one capsule from Theo to Daniel, pushed out of sideways.
  function pushOutOfPair(x, z, px, pz) {
    if (pair.state === 'hidden') return { x, z };
    const ax = PAIR_THEO_X;
    const bx = PAIR_DANIEL_X;
    const cz = pair.z;
    const nx = clamp(x, ax, bx);
    let dx = x - nx;
    let dz = z - cz;
    let d = Math.hypot(dx, dz);
    if (d >= PAIR_RADIUS) return { x, z };
    if (d < 1e-4) {
      // Right on the line between them: go back the way the player came.
      dx = px - clamp(px, ax, bx);
      dz = pz - cz;
      d = Math.hypot(dx, dz);
      if (d < 1e-4) {
        dx = 0;
        dz = 1;
        d = 1;
      }
    }
    return { x: nx + (dx / d) * PAIR_RADIUS, z: cz + (dz / d) * PAIR_RADIUS };
  }

  // --- Start ------------------------------------------------------------------------------------------
  function start({ mode: m = 'morning', day: d } = {}) {
    mode = m === 'after' || m === 'report' || m === 'day' ? m : 'morning';
    day = mode === 'day' ? d || dayData(1) : null;
    hinted = false;
    ex = { state: 'none', line: 0, queuedAt: 0, shownAt: -1 };
    t = 0;
    fired = 0;
    talkDone = false;
    scanned = false;
    doorT = -1;
    adultDoor = 0;
    autoWalk = null;
    finishing = null;
    shownIds = new Set();
    chantLevel = 0;
    seqr.clear();
    captions.clear();
    overlays.hide();
    closeLooks.hide();
    hud.resetWalkUi();
    cam.cancel();
    controls.canMove = true;
    controls.frozen = false;
    controls.minPitch = -1.25;
    controls.speed = WALK_SPEED;
    set.setDoorOpen('students', 0);
    set.setDoorOpen('adults', 0);
    set.setScannerLight(null);
    follow.state.stopped = false;
    theo.clearArm('L');
    theo.clearArm('R');
    sound.setAmbience('outside');

    const morning = mode === 'morning';
    const dayMode = mode === 'day';
    theo.group.visible = !dayMode;
    kids.forEach((k) => (k.group.visible = morning || dayMode));
    adults.forEach((a, i) => {
      a.person.group.visible = morning;
      a.z = ADULT_FROM + i * ADULT_GAP;
    });
    if (dayMode) set.setCrosswalkColor(day.outside && day.outside.crosswalk);
    else set.setCrosswalkColor(morning ? STREET_RULES.crosswalkMorning : STREET_RULES.crosswalkAfter);
    const withPair = dayMode && !!(day.outside && day.outside.tilesExchange);
    resetPair(withPair);
    if (withPair) ex.state = 'waiting';

    const spawn = morning ? A.spawn : A.exitSpawn;
    controls.setPose({ x: spawn.x, z: spawn.z, yaw: spawn.yaw ?? 0, pitch: 0 });
    follow.snap(spawn.yaw ?? 0);
    steps.reset();
    buildThings();

    if (dayMode) {
      // Alone, free to roam. No story, no beats; the hint comes in updateDay.
      hud.setObjective('');
    } else if (morning) {
      hud.setObjective(OBJECTIVES.street);
      seqr.play(STREET_BEATS.opening, { hold: false });
    } else if (mode === 'after') {
      seqr.play(OUTSIDE_BEATS.opening, { hold: true });
    } else {
      seqr.play(REPORT_BEATS.opening, { hold: true });
    }
  }

  // Position beats, strictly in story order: a beat waits for the ones before it.
  function fireBeats() {
    if (mode === 'day') return;
    const list = mode === 'morning' ? STREET_BEATS.walk : mode === 'after' ? OUTSIDE_BEATS.walk : [];
    while (fired < list.length) {
      const b = list[fired];
      if (b.needsTalk && !talkDone) return;
      // Any one of the beat's conditions is enough.
      let go = false;
      if (b.z !== undefined && (mode === 'morning' ? controls.z <= b.z : controls.z >= b.z)) go = true;
      if (b.near === 'kids' && Math.hypot(controls.x - kidsCentre.x, controls.z - kidsCentre.z) < b.within) go = true;
      if (b.after !== undefined && t >= b.after && !seqr.busy) go = true;
      if (!go) return;
      fired += 1;
      if (b.caption) captions.caption(line(b.caption));
      if (b.scene) seqr.play(b.scene, { hold: b.hold !== false });
    }
  }

  function updatePeople(dt) {
    if (mode === 'day') {
      updateKids();
      return;
    }
    follow.update(dt);
    theo.head.getWorldPosition(theoHead);
    if (mode === 'morning' && !talkDone) {
      // Writing in the notebook as he walks.
      theo.setArmRaise('L', 0.9, 0.25);
      theo.setArmRaise('R', 0.95 + Math.sin(t * 7) * 0.05, -0.2);
      theo.setHeadPitch(0.5);
      theo.setHeadYaw(0);
    } else {
      theo.clearArm('L');
      theo.setArmRaise('R', 0.25, 0.7);
      headToward(theo, follow.state.yaw, view.camera.position, dt, theoHeadSt);
    }

    if (mode !== 'morning') return;
    updateKids();
    updateAdults(dt);
  }

  function updateKids() {
    // The chant: a small sway, all together.
    kids.forEach((k, i) => {
      k.group.position.y = Math.max(0, Math.sin(t * 3.1 + (i % 3) * 0.2)) * 0.012;
      k.setArmRaise('R', 0, 0.05 + Math.max(0, Math.sin(t * 3.1)) * 0.05);
    });
    const dist = Math.hypot(controls.x - kidsCentre.x, controls.z - kidsCentre.z);
    const level = clamp(1 - (dist - 5) / 20, 0, 1);
    if (Math.abs(level - chantLevel) > 0.04 || (level === 0 && chantLevel !== 0)) {
      chantLevel = level;
      sound.setChant(level * 0.9);
    }
  }

  function updateAdults(dt) {
    // Adults, one after another, into the next door.
    const doorZ = A.adultDoor.z;
    let nearDoor = false;
    for (const a of adults) {
      a.z -= 1.15 * dt;
      if (a.z < doorZ - 1.2) a.z += adults.length * ADULT_GAP; // back of the line
      a.phase += dt * 3.9;
      a.person.setWalk(a.phase, 0.9);
      a.person.group.position.set(CITY.ADULTS_X, 0, a.z);
      a.person.group.rotation.y = 0;
      a.person.group.visible = a.z < ADULT_FROM + 0.5 && a.z > doorZ - 0.9;
      if (a.z < doorZ + 2.4 && a.z > doorZ - 1.0) nearDoor = true;
    }
    adultDoor += ((nearDoor ? 1 : 0) - adultDoor) * Math.min(1, dt * 4);
    set.setDoorOpen('adults', adultDoor);
  }

  function updateFinish(dt) {
    const f = finishing;
    f.t += dt;
    if (f.kind === 'home') {
      hud.setFade('#000', smooth(clamp(f.t / HOME_FADE, 0, 1)));
      if (f.t >= HOME_FADE) {
        finishing = null;
        emit('done', { mode: 'day', to: 'home' });
      }
    } else if (f.kind === 'tiles') {
      // Day 1 beside today, then out.
      if (!f.shown) {
        f.shown = true;
        hud.setFade('#000', 0);
        hud.setPrompt(PROMPTS.continue);
        closeLooks.showTileCompare({
          from: STREET_RULES.tileDay1,
          to: STREET_RULES.tileNow,
          labelFrom: SIGNS.day1,
          labelTo: SIGNS.today,
        });
      }
      hud.setFade('#0b0c0d', smooth(clamp(f.t / 1.2, 0, 1)) * 0.82);
      if (f.t >= STREET_RULES.tileCompareSeconds || (f.skip && f.t > 1.6)) {
        finishing = null;
        closeLooks.hide();
        hud.setPrompt('');
        emit('done', { mode });
      }
    } else {
      hud.setFade('#000', smooth(clamp(f.t / 1.6, 0, 1)));
      if (f.t >= 2.2) {
        finishing = null;
        emit('done', { mode });
      }
    }
  }

  function update(dt) {
    t += dt;
    captions.update(dt);
    seqr.update(dt);
    if (autoWalk) updateAutoWalk(dt);
    else cam.update(dt);
    steps.update();
    updatePeople(dt);
    if (mode === 'day') updateDay(dt);
    if (!finishing) fireBeats();
    things.update(!seqr.holding && !autoWalk && !finishing && !captions.blocking && !ctx.talking?.());

    if (doorT >= 0) {
      doorT += dt;
      set.setDoorOpen('students', smooth(clamp(doorT / 0.9, 0, 1)));
    }
    if (finishing) updateFinish(dt);
  }

  return {
    name: 'street',
    scene,
    far: 320,
    start,
    update,
    constrain(x, z, px, pz) {
      // The pair waits at the kerb until Daniel has finished explaining the rules.
      const kerb = CITY.CROSS1.z0 + 0.5;
      if (mode === 'morning' && !talkDone && z < kerb) z = Math.max(z, Math.min(pz, kerb));
      if (mode === 'day') ({ x, z } = pushOutOfPair(x, z, px, pz));
      return constrainMove(x, z, px, pz);
    },
    interact() {
      if (finishing && finishing.kind === 'tiles') {
        finishing.skip = true;
        return true;
      }
      return things.interact();
    },
    // Enter: whoever is in front, otherwise Theo, who is always beside you.
    talk() {
      if (mode === 'day') {
        if (finishing || captions.blocking || !ctx.talkTo) return false;
        const front = things.current;
        if (front && (front.id === 'kid' || front.id === 'kiosk')) {
          front.use();
          return true;
        }
        return false;
      }
      if (mode !== 'morning' || seqr.holding || captions.blocking || autoWalk || finishing || !ctx.talkTo) return false;
      const front = things.current;
      if (front && (front.id === 'kid' || front.id === 'kiosk')) {
        front.use();
        return true;
      }
      return ctx.talkTo('theo', { place: 'street' });
    },
    on(name, fn) {
      listeners[name].add(fn);
      return () => listeners[name].delete(fn);
    },
    get mode() {
      return mode;
    },
    get exchange() {
      return ex.state;
    },
    get shown() {
      return [...shownIds];
    },
    get scanned() {
      return scanned;
    },
    anchors: A,
  };
}
