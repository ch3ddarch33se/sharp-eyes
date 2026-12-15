import * as THREE from 'three';
import { buildHome } from './props/homeSet.js';
import { drawTaxBill } from './props/kitchenSet.js';
import { HOME_OBJECTIVE, HOME_PROMPTS, HOME_REMINDERS, HOME_LINES, HOME_CLOCK } from '../data/home.js';
import { makeMover, createInteractables, createStepper, clamp, smooth } from './sceneKit.js';

// The player's own flat, where each day begins. Nothing here has to be done: the bed always
// lets you sleep, the front door always lets you out, and everything else is there to be
// fiddled with as often as you like.
//
// start({ mode: 'wake' | 'home', day, bill: { line, note } | null, walked, rested })
//   'wake'  in bed: the view opens from black looking at the ceiling, sits up and stands by
//           itself in about 2.5 s (interact() skips it), then the player is free.
//   'home'  just inside the front door, back from the street.
//   rested  after the Wellness Centre: the pale square has been painted over and the chair
//           faces the wall. Nobody mentions it.
// Events: 'awake' (the wake-up is over, played or skipped), 'leave' (out of the front door),
// 'sleep' (asleep: the screen is left black for the caller, who starts the next day).

const WAKE = { blink: 0.7, sit0: 0.9, sit1: 1.6, stand1: 2.5 };
const SLEEP = { lie: 0.9, fade: 1.2 };
const LEAVE = 0.8; // the front door's swing before 'leave'
const PEEK = 1.4; // a look under the bed: down and back up
const EYE = 1.6;
const DOOR_RATE = 2.2; // doors, fridge and wardrobe: fraction of a full swing per second
const LIGHT = { on: 2.7, off: 0.75, sunOn: 0.8, sunOff: 0.35 };

// Lines from a list in turn, so the same one never comes twice running.
function turns(list) {
  let i = -1;
  return () => {
    i = (i + 1) % list.length;
    return list[i];
  };
}

export function createHome(ctx) {
  const { view, controls, hud, captions } = ctx;
  const sound = ctx.sound || {};
  const reader = ctx.reader || null;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e9e6df');
  const hemi = new THREE.HemisphereLight('#ffffff', '#f1ece2', LIGHT.on);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3df', LIGHT.sunOn); // through the bedroom window
  sun.position.set(5, 3, -0.6);
  scene.add(sun);

  const set = buildHome({ clock: HOME_CLOCK });
  scene.add(set.group);
  const A = set.anchors;

  const listeners = { awake: new Set(), leave: new Set(), sleep: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  const constrainMove = makeMover(set.walkable, set.colliders, 0.28);
  // Only what can be seen from here: nothing in the other room through the wall.
  const things = createInteractables({
    view,
    hud,
    clear: (it) => {
      const eye = view.camera.position;
      return set.clearLine(eye.x, eye.y, eye.z, it.pos.x, it.pos.y, it.pos.z);
    },
  });
  const steps = createStepper(controls, () => sound.footstep?.({ soft: true }));
  const say = (text) => {
    if (text) captions.caption({ kind: 'narration', text });
  };

  // Lines keep their place across days, so a new morning does not start the lists over.
  const next = {};
  for (const [key, list] of Object.entries(HOME_LINES)) next[key] = turns(list);
  const nextReminder = turns(HOME_REMINDERS);

  // What is open, on or happening.
  const open = { front: 0, side: 0, fridge: 0, wardrobe: 0 }; // shown, 0..1
  const want = { side: 0, fridge: 0, wardrobe: 0 }; // where each is going
  let tapOn = false;
  let lightOn = true;
  let wake = -1; // seconds into the wake-up, or -1
  let sleeping = -1;
  let leaving = -1;
  let peek = -1;
  const uses = { wardrobe: 0, underBed: 0 };
  let tick = 0;
  let objectiveShown = false;
  let objectiveUp = false;
  let bill = null;
  let rested = false;
  let billCanvas = null;
  const lieFrom = { x: 0, z: 0, eye: EYE, yaw: 0, pitch: 0 };

  const busy = () => wake >= 0 || sleeping >= 0 || leaving >= 0 || peek >= 0;
  const readerOpen = () => !!(reader && reader.isOpen);

  function hold(on) {
    controls.canMove = !on;
    controls.frozen = on;
  }

  // Put the view at a pose, eye height included.
  function pose(p) {
    controls.eye = p.eye;
    controls.setPose({ x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch });
  }
  const mix = (a, b, k) => a + (b - a) * k;
  const at = { x: 0, z: 0, eye: EYE, yaw: 0, pitch: 0 };
  function posePart(a, b, k) {
    at.x = mix(a.x, b.x, k);
    at.z = mix(a.z, b.z, k);
    at.eye = mix(a.eye, b.eye, k);
    at.yaw = mix(a.yaw, b.yaw, k);
    at.pitch = mix(a.pitch, b.pitch, k);
    pose(at);
  }

  function clearObjective() {
    if (!objectiveUp) return;
    objectiveUp = false;
    hud.setObjective('');
  }

  // --- The things -------------------------------------------------------------------------------
  function readBill() {
    if (!reader) return;
    sound.paper?.();
    if (bill) {
      billCanvas = drawTaxBill({ taxLine: bill.line, momNote: bill.note }, billCanvas);
      reader.open({ kind: 'paper', canvas: billCanvas, onClose: () => say(next.bill()) });
    } else {
      reader.open({ kind: 'note', lines: nextReminder() });
    }
  }

  const THINGS = {
    bed: {
      pos: A.bed,
      radius: 2.4,
      minDot: 0.82,
      label: HOME_PROMPTS.sleep,
      use() {
        clearObjective();
        if (tapOn) toggleTap(); // nobody leaves a tap running
        lieFrom.x = controls.x;
        lieFrom.z = controls.z;
        lieFrom.eye = controls.eye;
        lieFrom.yaw = controls.yaw;
        lieFrom.pitch = controls.pitch;
        sleeping = 0;
        hold(true);
        things.update(false);
      },
    },
    frontDoor: {
      pos: A.frontDoor,
      radius: 2.2,
      minDot: 0.84,
      label: HOME_PROMPTS.leave,
      use() {
        clearObjective();
        leaving = 0;
        controls.canMove = false;
        sound.creak?.();
        hud.setBandVisible(true); // off the charger on the way out
        things.update(false);
      },
    },
    bill: {
      pos: A.bill,
      radius: 2.6,
      minDot: 0.88,
      label: () => (bill ? HOME_PROMPTS.bill : HOME_PROMPTS.note),
      enabled: () => want.fridge === 0 && open.fridge < 0.05,
      use: readBill,
    },
    fridge: {
      pos: A.fridge,
      radius: 2.2,
      minDot: 0.88,
      label: () => (want.fridge ? HOME_PROMPTS.fridgeClose : HOME_PROMPTS.fridgeOpen),
      use() {
        want.fridge = want.fridge ? 0 : 1;
        if (want.fridge) {
          sound.click?.();
          say(next.fridge());
        } else sound.doorShut?.();
      },
    },
    radio: {
      pos: A.radio,
      radius: 2.2,
      minDot: 0.9,
      label: HOME_PROMPTS.radio,
      use() {
        sound.click?.();
        sound.nextStation?.();
        say(next.radio());
      },
    },
    wardrobe: {
      pos: A.wardrobe,
      radius: 2.4,
      minDot: 0.85,
      label: () => (want.wardrobe ? HOME_PROMPTS.wardrobeClose : HOME_PROMPTS.wardrobeOpen),
      use() {
        want.wardrobe = want.wardrobe ? 0 : 1;
        if (!want.wardrobe) {
          sound.doorShut?.();
          return;
        }
        uses.wardrobe += 1;
        // Now and then, one coat more than you own. Changed only while the doors are shut.
        const odd = uses.wardrobe % 4 === 3;
        set.setOddCoat(odd);
        sound.creak?.();
        if (odd) sound.whisper?.();
        say(odd ? next.wardrobeOdd() : next.wardrobe());
      },
    },
    sideDoor: {
      pos: A.sideDoor,
      radius: 2.2,
      minDot: 0.88,
      label: () => (want.side ? HOME_PROMPTS.doorClose : HOME_PROMPTS.doorOpen),
      use() {
        want.side = want.side ? 0 : 1;
        if (want.side) {
          sound.creak?.();
          say(next.door());
        } else sound.doorShut?.();
      },
    },
    window: {
      pos: A.window,
      radius: 2.8,
      minDot: 0.85,
      label: HOME_PROMPTS.window,
      use: () => say(next.window()),
    },
    tap: {
      pos: A.tap,
      radius: 1.9,
      minDot: 0.9,
      label: () => (tapOn ? HOME_PROMPTS.tapOff : HOME_PROMPTS.tapOn),
      use: () => toggleTap(),
    },
    square: {
      pos: A.square,
      radius: 2.8,
      minDot: 0.88,
      label: HOME_PROMPTS.square,
      use: () => say(rested ? next.squareRested() : next.square()),
    },
    underBed: {
      pos: A.underBed,
      radius: 2.0,
      minDot: 0.9,
      label: HOME_PROMPTS.underBed,
      use() {
        uses.underBed += 1;
        peek = 0;
        hold(true);
        things.update(false);
        say(uses.underBed % 3 === 0 ? next.underBedFound() : next.underBed());
      },
    },
    lightSwitch: {
      pos: A.lightSwitch,
      radius: 1.9,
      minDot: 0.93,
      label: () => (lightOn ? HOME_PROMPTS.lightOff : HOME_PROMPTS.lightOn),
      use() {
        lightOn = !lightOn;
        hemi.intensity = lightOn ? LIGHT.on : LIGHT.off;
        sun.intensity = lightOn ? LIGHT.sunOn : LIGHT.sunOff;
        sound.click?.();
        say(lightOn ? next.lightOn() : next.lightOff());
      },
    },
  };

  function toggleTap() {
    tapOn = !tapOn;
    set.setTap(tapOn);
    if (tapOn) {
      sound.rattle?.();
      say(next.tap());
    } else sound.click?.();
  }

  function buildThings() {
    things.clear();
    for (const [id, t] of Object.entries(THINGS)) things.add({ id, ...t });
  }

  // --- Start --------------------------------------------------------------------------------------
  function resetRoom() {
    open.front = 0;
    open.side = want.side = 0;
    open.fridge = want.fridge = 0;
    open.wardrobe = want.wardrobe = 0;
    set.setFrontDoor(0);
    set.setSideDoor(0);
    set.setFridge(0);
    set.setWardrobe(0);
    set.setOddCoat(false);
    tapOn = false;
    set.setTap(false);
    lightOn = true;
    hemi.intensity = LIGHT.on;
    sun.intensity = LIGHT.sunOn;
  }

  function start(opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const mode = o.mode === 'home' ? 'home' : 'wake';
    const day = Number(o.day) || 1;
    const b = o.bill && typeof o.bill === 'object' ? o.bill : null;
    bill = b ? { line: typeof b.line === 'string' ? b.line : '', note: typeof b.note === 'string' ? b.note : '' } : null;
    rested = !!o.rested;
    wake = sleeping = leaving = peek = -1;
    tick = 0;
    if (reader && reader.isOpen) reader.close();
    captions.clear();
    hud.resetWalkUi(); // also clears the fade and the objective
    objectiveUp = false;
    resetRoom();
    set.setBill(bill);
    set.setRested(rested);
    controls.minPitch = -1.25;
    controls.speed = 2.4; // indoors
    controls.eye = EYE;
    hold(false);
    buildThings();
    sound.setAmbience?.('kitchen');

    if (mode === 'home') {
      hud.setBandVisible(true);
      const s = A.homeSpawn;
      controls.setPose({ x: s.x, z: s.z, yaw: s.yaw, pitch: 0 });
    } else {
      hud.setBandVisible(false); // it is on its charger by the door
      wake = 0;
      hold(true);
      pose(A.lie);
      hud.setFade('#000', 1);
      if (day === 1 && !objectiveShown) {
        objectiveShown = true;
        objectiveUp = true;
        hud.setObjective(HOME_OBJECTIVE);
      }
    }
    steps.reset();
  }

  // --- Each frame ---------------------------------------------------------------------------------
  function endWake() {
    wake = -1;
    pose(A.stand);
    hud.setFade('#000', 0);
    hold(false);
    steps.reset();
    emit('awake');
  }

  function updateWake(dt) {
    wake += dt;
    const t = wake;
    // Eyes open, half close, open again.
    const blink = t < 0.3 ? 1 - t / 0.3 * 0.7 : t < 0.42 ? 0.3 + ((t - 0.3) / 0.12) * 0.6 : 0.9 - ((t - 0.42) / (WAKE.blink - 0.42)) * 0.9;
    hud.setFade('#000', clamp(blink, 0, 1));
    if (t < WAKE.sit0) pose(A.lie);
    else if (t < WAKE.sit1) posePart(A.lie, A.sit, smooth((t - WAKE.sit0) / (WAKE.sit1 - WAKE.sit0)));
    else if (t < WAKE.stand1) posePart(A.sit, A.stand, smooth((t - WAKE.sit1) / (WAKE.stand1 - WAKE.sit1)));
    else endWake();
  }

  function updateSleep(dt) {
    sleeping += dt;
    const t = sleeping;
    if (t < SLEEP.lie) posePart(lieFrom, A.lie, smooth(t / SLEEP.lie));
    else pose(A.lie);
    hud.setFade('#000', clamp((t - SLEEP.lie * 0.5) / SLEEP.fade, 0, 1));
    if (t >= SLEEP.lie * 0.5 + SLEEP.fade) {
      sleeping = -1;
      // Up again behind the black, so nothing is left lying down if the caller is slow.
      pose(A.stand);
      hold(false);
      emit('sleep');
    }
  }

  function updatePeek(dt) {
    peek += dt;
    const k = Math.sin(clamp(peek / PEEK, 0, 1) * Math.PI);
    controls.eye = EYE - k * 1.15;
    controls.setPose({});
    if (peek >= PEEK) {
      peek = -1;
      controls.eye = EYE;
      controls.setPose({});
      hold(false);
    }
  }

  // Ease each door toward where it is going.
  function ease(key, setter, dt) {
    const v = open[key];
    const w = want[key];
    if (v === w) return;
    const n = w > v ? Math.min(w, v + dt * DOOR_RATE) : Math.max(w, v - dt * DOOR_RATE);
    open[key] = n;
    setter(smooth(n));
  }

  function update(dt) {
    captions.update?.(dt);
    if (wake >= 0) updateWake(dt);
    else if (sleeping >= 0) updateSleep(dt);
    else if (peek >= 0) updatePeek(dt);
    if (leaving >= 0) {
      leaving += dt;
      open.front = clamp(leaving / 0.7, 0, 1);
      set.setFrontDoor(smooth(open.front));
      if (leaving >= LEAVE) {
        leaving = -1;
        controls.canMove = true;
        emit('leave');
      }
    }
    ease('side', set.setSideDoor, dt);
    ease('fridge', set.setFridge, dt);
    ease('wardrobe', set.setWardrobe, dt);
    steps.update();
    things.update(!busy() && !readerOpen() && !captions.blocking && !ctx.talking?.());

    // The camera outside keeps its eye on you.
    set.lookCamera(controls.x, controls.eye, controls.z);

    // The bedside clock ticks when you are near it (it does not move on).
    tick += dt;
    if (tick >= 1) {
      tick -= 1;
      const dx = controls.x - A.clock.x;
      const dz = controls.z - A.clock.z;
      if (dx * dx + dz * dz < 9) sound.clockTick?.();
    }
  }

  return {
    name: 'home',
    scene,
    far: 60,
    start,
    update,
    constrain: (x, z, px, pz) => constrainMove(x, z, px, pz),
    // E or a click. Skips the wake-up, closes the close-up, or uses what is looked at.
    interact() {
      if (wake >= 0) {
        endWake();
        return true;
      }
      if (readerOpen()) {
        reader.close();
        return true;
      }
      if (busy()) return false;
      return things.interact();
    },
    talk: () => false,
    on(name, fn) {
      listeners[name].add(fn);
      return () => listeners[name].delete(fn);
    },
    // For tests and the debug hook: use a thing by id, as if it were looked at.
    use(id) {
      const t = THINGS[id];
      if (!t || busy() || readerOpen()) return false;
      if (t.enabled && !t.enabled()) return false;
      t.use();
      return true;
    },
    thingIds: Object.keys(THINGS),
    things: THINGS,
    set,
    // The id of the thing the prompt is showing, or null.
    get looking() {
      return things.current ? things.current.id : null;
    },
    get waking() {
      return wake >= 0;
    },
    get busy() {
      return busy();
    },
  };
}
