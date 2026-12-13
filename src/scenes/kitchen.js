import * as THREE from 'three';
import { buildKitchen, drawTaxBill } from './props/kitchenSet.js';
import { makePerson, PEOPLE } from './props/people.js';
import { CANON, SCREEN_TEXT } from '../data/canon.js';
import { OBJECTIVES, PROMPTS, HINTS } from '../data/uiText.js';
import { makeMover, createInteractables, createSequencer, createCamEase, createStepper, clamp } from './sceneKit.js';

// The kitchen: the tax bill on the fridge, and Theo writing in the notebook he is not
// supposed to have. The player has to read the bill before leaving (it is the reason for
// everything that follows); talking to Theo is optional.

export function createKitchen(ctx) {
  const { view, controls, hud, captions, closeLooks, sound } = ctx;
  const text = { taxLine: SCREEN_TEXT.taxLine, momNote: SCREEN_TEXT.momNote };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e9e6df');
  scene.add(new THREE.HemisphereLight('#ffffff', '#f1ece2', 2.7));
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

  function start() {
    billSeen = false;
    leaving = -1;
    t = 0;
    seqr.clear();
    captions.clear();
    closeLooks.hide();
    hud.resetWalkUi();
    hud.setBandVisible(false); // the wristbands are still on their chargers
    hud.setObjective(OBJECTIVES.kitchenBill);
    set.setDoorOpen(0);
    controls.canMove = true;
    controls.frozen = false;
    controls.minPitch = -1.25;
    controls.speed = 2.0; // indoors
    controls.setPose({ x: A.spawn.x, z: A.spawn.z, yaw: A.spawn.yaw ?? 0, pitch: 0 });
    // Start by looking toward the fridge, so the bill is the first thing seen.
    const dx = A.bill.x - A.spawn.x;
    const dz = A.bill.z - A.spawn.z;
    controls.setPose({ yaw: Math.atan2(-dx, -dz) });
    steps.reset();
    sound.setAmbience('kitchen');
    buildThings();
  }

  function update(dt) {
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
    interact: () => things.interact(),
    // Enter: Theo is the only one here to talk to.
    talk() {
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
  };
}
