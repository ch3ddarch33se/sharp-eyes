import * as THREE from 'three';
import { buildKitchen, drawTaxBill } from './props/kitchenSet.js';
import { makePerson, PEOPLE } from './props/people.js';
import { CANON, SCREEN_TEXT } from '../data/canon.js';
import { OBJECTIVES, PROMPTS, HINTS } from '../data/uiText.js';
import { DAY_HINTS } from '../data/days.js';
import { makeMover, createInteractables, createSequencer, createCamEase, createStepper, clamp } from './sceneKit.js';

// The kitchen: the tax bill on the fridge, and Theo writing in the notebook he is not
// supposed to have. The player has to read the bill before leaving (it is the reason for
// everything that follows); talking to Theo is optional.
//
// start({ mode: 'evening', bill: { line, note } }): coming home at the end of the day. Nobody
// is here. The bill on the fridge shows the day's line (and note, if any) and can be read as
// often as the player likes; the bedroom door ends the day ('done' with { mode, slept }).
// With no options, or mode 'morning', the scene plays the morning as before.

const SLEEP_FADE = 1.2; // seconds to black before the day ends

export function createKitchen(ctx) {
  const { view, controls, hud, captions, closeLooks, sound } = ctx;
  const text = { taxLine: SCREEN_TEXT.taxLine, momNote: SCREEN_TEXT.momNote };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e9e6df');
  const hemi = new THREE.HemisphereLight('#ffffff', '#f1ece2', 2.7);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3df', 0.9); // morning, through the window
  sun.position.set(4, 3, 0.5);
  scene.add(sun);

  const set = buildKitchen({ text });
  scene.add(set.group);
  const A = set.anchors;
  const billCanvas = drawTaxBill(text);

  // Theo at the table, writing.
  const theo = makePerson({ ...PEOPLE.theo, castShadow: false });
  scene.add(theo.group);
  const seat = A.theoSeat;
  theo.group.position.set(seat.x, (seat.seatY ?? 0.45) - theo.legL.position.y + 0.04, seat.z);
  theo.group.rotation.y = seat.yaw ?? Math.PI;
  theo.legL.rotation.x = 1.45;
  theo.legR.rotation.x = 1.45;
  theo.setHeadPitch(0.55);
  const theoHead = new THREE.Vector3();

  const listeners = { done: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  const constrainMove = makeMover(set.walkable, set.colliders, 0.28);
  const things = createInteractables({ view, hud });
  const cam = createCamEase(controls);
  const steps = createStepper(controls, () => sound.footstep({ soft: true }));
  const line = (id) => CANON[id] || id;

  let billSeen = false;
  let leaving = -1;
  let t = 0;
  let mode = 'morning';
  let reading = false; // evening: the bill close-up is up
  let sleeping = -1; // evening: seconds into the fade to black, or -1

  const seqr = createSequencer({
    captions,
    controls,
    resolve: line,
    fx: {
      billShow() {
        closeLooks.showPicture({ canvas: billCanvas });
      },
      billHide() {
        closeLooks.hide();
      },
      objective(key) {
        hud.setObjective(OBJECTIVES[key] || '');
      },
      lookAt(what) {
        if (what === 'theo') cam.lookAt(theo.head.getWorldPosition(theoHead).clone());
        else if (what === 'door') cam.lookAt(A.door);
      },
    },
  });

  // Evening: the bill close-up, opened and closed by the same key.
  function openBill() {
    reading = true;
    controls.canMove = false;
    closeLooks.showPicture({ canvas: billCanvas });
    things.update(false); // forget the shown prompt, so it is set again after closing
    hud.setPrompt(PROMPTS.continue);
  }
  function closeBill() {
    reading = false;
    closeLooks.hide();
    hud.setPrompt('');
    controls.canMove = true;
  }

  function buildEveningThings() {
    things.clear();
    things.add({
      id: 'bill',
      pos: A.bill,
      radius: 2.6,
      minDot: 0.8,
      label: DAY_HINTS.readBill,
      use: openBill,
    });
    // The bedroom door: the day ends by sleeping. The front door is not offered.
    things.add({
      id: 'sleep',
      pos: A.bedroomDoor,
      radius: 1.9,
      minDot: 0.7,
      label: DAY_HINTS.sleep,
      use() {
        sleeping = 0;
        controls.canMove = false;
        hud.setPrompt('');
      },
    });
  }

  function buildThings() {
    things.clear();
    things.add({
      id: 'bill',
      pos: A.bill,
      radius: 4.2, // readable from where the player starts
      minDot: 0.8,
      label: PROMPTS.bill,
      enabled: () => !billSeen, // read once: the story does not say it twice
      use() {
        billSeen = true;
        seqr.play([
          { fx: 'billShow' },
          { say: 'k1' },
          { fx: 'billHide' },
          { fx: 'lookAt', arg: 'theo' },
          { say: 'k2' },
          { fx: 'objective', arg: 'kitchenLeave' },
          { fx: 'lookAt', arg: 'door' },
        ]);
      },
    });
    if (ctx.talkTo) {
      things.add({
        id: 'theo',
        pos: theo.head.getWorldPosition(new THREE.Vector3()),
        radius: 2.2,
        minDot: 0.8,
        label: PROMPTS.talkTheo,
        use: () => ctx.talkTo('theo', { place: 'kitchen' }),
      });
    }
    things.add({
      id: 'door',
      pos: A.door,
      radius: 1.9,
      minDot: 0.7,
      label: PROMPTS.door,
      use() {
        if (!billSeen) {
          captions.caption({ kind: 'hint', text: HINTS.billFirst });
          cam.lookAt(A.bill);
          return;
        }
        leaving = 0;
        controls.canMove = false;
        sound.doorSlide();
      },
    });
  }

  function start(opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    mode = o.mode === 'evening' ? 'evening' : 'morning';
    billSeen = false;
    leaving = -1;
    reading = false;
    sleeping = -1;
    t = 0;
    seqr.clear();
    captions.clear();
    closeLooks.hide();
    cam.cancel();
    hud.resetWalkUi(); // also clears the fade
    set.setDoorOpen(0);
    controls.frozen = false;
    controls.minPitch = -1.25;
    controls.speed = 2.4; // indoors
    if (mode === 'evening') startEvening(o.bill);
    else startMorning();
  }

  function startEvening(bill) {
    const b = bill && typeof bill === 'object' ? bill : {};
    const evening = {
      taxLine: typeof b.line === 'string' ? b.line : '',
      momNote: typeof b.note === 'string' ? b.note : '',
    };
    set.setBillText(evening);
    drawTaxBill(evening, billCanvas);
    theo.group.visible = false;
    hemi.intensity = 2.1;
    sun.intensity = 0.3; // late in the day
    hud.setBandVisible(true);
    hud.setObjective('');
    controls.canMove = true;
    const s = A.homeSpawn;
    controls.setPose({ x: s.x, z: s.z, yaw: s.yaw ?? -Math.PI / 2, pitch: 0 });
    steps.reset();
    sound.setAmbience('kitchen');
    buildEveningThings();
  }

  function startMorning() {
    set.setBillText(text);
    drawTaxBill(text, billCanvas);
    theo.group.visible = true;
    hemi.intensity = 2.7;
    sun.intensity = 0.9;
    hud.setBandVisible(false); // the wristbands are still on their chargers
    hud.setObjective(OBJECTIVES.kitchenBill);
    controls.canMove = true;
    controls.setPose({ x: A.spawn.x, z: A.spawn.z, yaw: A.spawn.yaw ?? 0, pitch: 0 });
    // Start by looking toward the fridge, so the bill is the first thing seen.
    const dx = A.bill.x - A.spawn.x;
    const dz = A.bill.z - A.spawn.z;
    controls.setPose({ yaw: Math.atan2(-dx, -dz) });
    steps.reset();
    sound.setAmbience('kitchen');
    buildThings();
  }

  function updateEvening(dt) {
    captions.update(dt);
    cam.update(dt);
    steps.update();
    if (!reading) things.update(sleeping < 0 && !captions.blocking && !ctx.talking?.());
    if (sleeping >= 0) {
      sleeping += dt;
      hud.setFade('#000', clamp(sleeping / SLEEP_FADE, 0, 1));
      if (sleeping >= SLEEP_FADE) {
        sleeping = -1;
        emit('done', { mode: 'evening', slept: true });
      }
    }
  }

  function update(dt) {
    if (mode === 'evening') {
      updateEvening(dt);
      return;
    }
    t += dt;
    captions.update(dt);
    seqr.update(dt);
    cam.update(dt);
    steps.update();
    things.update(!seqr.holding && leaving < 0 && !captions.blocking && !ctx.talking?.());

    // Theo writes: small movements of the hand, eyes on the page.
    theo.setArmRaise('R', 0.95 + Math.sin(t * 7) * 0.05, 0.12 + Math.sin(t * 3.1) * 0.05);
    theo.setArmRaise('L', 0.8, 0.1);

    if (leaving >= 0) {
      leaving += dt;
      set.setDoorOpen(clamp(leaving / 0.7, 0, 1));
      if (leaving > 0.8) {
        leaving = -1;
        emit('done');
      }
    }
  }

  return {
    name: 'kitchen',
    scene,
    far: 60,
    start,
    update,
    constrain: (x, z, px, pz) => constrainMove(x, z, px, pz),
    interact() {
      if (mode === 'evening') {
        if (reading) {
          closeBill();
          return true;
        }
        if (sleeping >= 0) return false;
      }
      return things.interact();
    },
    // Enter: Theo is the only one here to talk to (in the morning; nobody in the evening).
    talk() {
      if (mode === 'evening') return false;
      if (seqr.holding || captions.blocking || leaving >= 0 || !ctx.talkTo) return false;
      return ctx.talkTo('theo', { place: 'kitchen' });
    },
    on(name, fn) {
      listeners[name].add(fn);
      return () => listeners[name].delete(fn);
    },
    get billSeen() {
      return billSeen;
    },
    get mode() {
      return mode;
    },
    get reading() {
      return reading;
    },
  };
}
