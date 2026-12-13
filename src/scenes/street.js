import * as THREE from 'three';
import { buildCity, CITY } from './props/city.js';
import { makePerson, PEOPLE } from './props/people.js';
import { CANON, SCREEN_TEXT } from '../data/canon.js';
import { OBJECTIVES, PROMPTS, HINTS, SIGNS, ASK } from '../data/uiText.js';
import { STREET_BEATS, OUTSIDE_BEATS, REPORT_BEATS, STREET_RULES } from '../data/streetBeats.js';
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
// Which line plays where is data (src/data/streetBeats.js); the words are in canon.js.

const SKY = '#dfe6ea';
const TALK_SPEED = 1.7; // walking while Daniel explains
const WALK_SPEED = 2.8;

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

  captions.onLine?.((l) => {
    if (l.id) shownIds.add(l.id);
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

  // --- Start ------------------------------------------------------------------------------------------
  function start({ mode: m = 'morning' } = {}) {
    mode = m === 'after' || m === 'report' ? m : 'morning';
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
    kids.forEach((k) => (k.group.visible = morning));
    adults.forEach((a, i) => {
      a.person.group.visible = morning;
      a.z = ADULT_FROM + i * ADULT_GAP;
    });
    set.setCrosswalkColor(morning ? STREET_RULES.crosswalkMorning : STREET_RULES.crosswalkAfter);

    const spawn = morning ? A.spawn : A.exitSpawn;
    controls.setPose({ x: spawn.x, z: spawn.z, yaw: spawn.yaw ?? 0, pitch: 0 });
    follow.snap(spawn.yaw ?? 0);
    steps.reset();
    buildThings();

    if (morning) {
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
    if (f.kind === 'tiles') {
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
    get shown() {
      return [...shownIds];
    },
    get scanned() {
      return scanned;
    },
    anchors: A,
  };
}
