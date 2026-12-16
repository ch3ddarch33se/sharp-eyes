import * as THREE from 'three';
import { PEOPLE } from './people.js';
import { createPart, movingBox, hallway, houseRow, lerp, span, clamp01 } from './endingKit.js';

// What becomes of somebody the hallway keeps (see endingSets.js for what a set is, and
// src/scenes/walk.js for how it gets them). Each is the same corridor afterwards, seen from
// where they are now: in the floor, behind a door, down the hole, one step behind somebody,
// against the ceiling. Nothing is shown happening to anybody.

const HALL = { length: 60, tile: '#f1d3cc' };
const LIGHT = { bg: '#f4f3ef', hemi: ['#ffffff', '#efe4de', 2.3], sun: ['#fff6ea', 0.5, [2, 6, 3]] };
const PAINTER = { coat: '#e9e7e1', pants: '#dcdad3', hat: '#f2f0ea', band: true };

// Somebody walking down the corridor towards +z (or away, dir -1).
function stroller(k, look, { x, z, speed, dir = 1 }) {
  const p = k.person(look);
  const me = { p, x, z, speed, phase: k.rng() * 6 };
  p.group.rotation.y = dir > 0 ? Math.PI : 0;
  me.step = (dt, go = 1) => {
    me.z += dir * speed * go * dt;
    me.phase += speed * go * dt * 4.4;
    p.group.position.set(me.x, 0, me.z);
    p.setWalk(me.phase, go > 0 ? 1 : 0);
  };
  p.group.position.set(x, 0, z);
  return me;
}

// --- UNDERFOOT: a tile's view -------------------------------------------------------------------
function underfoot(k) {
  const root = new THREE.Group();
  root.add(hallway(HALL).group);
  const you = movingBox('#e6a99c', 0.6, 0.006, 0.6); // a shade redder than the rest
  you.position.set(0, 0.004, -0.75);
  root.add(you);
  const man = stroller(k, PEOPLE.greyCoat, { x: 0.34, z: -12, speed: 1.25 });
  const next = stroller(k, PEOPLE.adult(7), { x: -0.1, z: -19, speed: 1.05 });
  return {
    group: root,
    duration: 18,
    env: LIGHT,
    look: { yaw: 0.5, pitch: 0.3 },
    steps: null,
    cam(t, o) {
      o.x = 0;
      o.z = 0;
      o.eye = 0.16;
      o.yaw = 0;
      o.pitch = 0.16;
    },
    update(t, dt, fx) {
      man.step(dt);
      man.p.setHeadPitch(0.42);
      // The next one slows down, looks at the new tile, and goes round it.
      const look = next.z > -2.6 && next.z < -0.9 ? 0.12 : 1;
      next.step(dt, t > 10 && t < 14.5 ? look : 1);
      if (next.z > -4) {
        next.p.setHeadPitch(0.7);
        next.x = lerp(-0.1, -0.75, clamp01((next.z + 3) / 2));
      }
      if (t > 8.6 && fx.once('step')) fx.sound.footstep?.({});
    },
  };
}

// --- COME IN: a crack of light, and your own fingers round the edge of it -------------------------
function handed(k) {
  const root = new THREE.Group();
  root.add(hallway(HALL).group);
  // You stand in the doorway on the left; the dark is two black leaves with a gap between.
  const X = -1.16;
  const dark = createPart('dark');
  dark.box('#050505', 0.02, 2.8, 2.4, 0, 1.4, 1.3);
  dark.box('#050505', 0.02, 2.8, 2.4, 0, 1.4, -1.42);
  dark.box('#050505', 0.02, 0.8, 0.4, 0, 2.4, 0);
  dark.box('#050505', 0.02, 0.7, 0.4, 0, 0.35, 0);
  const slit = dark.finish();
  slit.position.set(X + 0.34, 0, 0);
  root.add(slit);
  const hand = createPart('hand');
  for (let i = 0; i < 4; i++) hand.box('#d9c6b6', 0.03, 0.021, 0.1, 0, 1.46 - i * 0.032, -0.2 + (i === 3 ? -0.012 : 0));
  const fingers = hand.finish();
  fingers.position.x = X + 0.325;
  root.add(fingers);
  const one = stroller(k, PEOPLE.adult(4), { x: 0.75, z: -9.5, speed: 0.9 });
  const two = stroller(k, PEOPLE.adult(12), { x: 0.3, z: -16.4, speed: 1.0 });
  return {
    group: root,
    duration: 18,
    env: LIGHT,
    look: { yaw: 0.25, pitch: 0.15 },
    steps: null,
    cam(t, o) {
      o.x = X;
      o.z = 0.02;
      o.eye = 1.55;
      o.yaw = -Math.PI / 2 + 0.22;
      o.pitch = -0.04;
    },
    update(t, dt, fx) {
      one.step(dt);
      two.step(dt, t > 15.4 ? 0 : 1);
      two.p.setHeadYaw(t > 15.2 ? 1.1 : 0); // this one has seen them
      fingers.position.z = 0.012 * Math.sin(t * 2.1) * span(t, 3, 5);
      if (t > 3 && fx.once('creak')) fx.sound.creak?.();
    },
  };
}

// --- NO BOTTOM: the hole from below, getting smaller, and then a tile --------------------------------
function fell(k) {
  const root = new THREE.Group();
  const UP = 2.4; // the first height of the light above your eyes
  const well = new THREE.Group();
  root.add(well);
  const light = movingBox('#fbf7ee', 1.3, 0.02, 1.3, { basic: true });
  light.position.y = 1.4;
  well.add(light);
  const rim = createPart('rim');
  for (const [x, z, w, d] of [[0, 1.1, 3.2, 0.95], [0, -1.1, 3.2, 0.95], [1.1, 0, 0.95, 1.3], [-1.1, 0, 0.95, 1.3]]) rim.box('#15110f', w, 0.12, d, x, 0, z);
  well.add(rim.finish());
  const tile = movingBox('#2a211e', 1.5, 0.06, 1.5);
  tile.position.set(2.6, 0.12, 0);
  well.add(tile);
  // Two of them look in over the edge.
  const heads = [k.person({ ...PEOPLE.adult(3), ...PAINTER }), k.person({ ...PEOPLE.adult(8), ...PAINTER })];
  return {
    group: root,
    duration: 16,
    env: { bg: '#020202', hemi: ['#ffffff', '#b8aea4', 0.9], sun: ['#fff6ea', 0.2, [0, 6, 0]] },
    look: { yaw: 0.6, pitch: 0.25 },
    steps: null,
    cam(t, o) {
      o.x = 0;
      o.z = 0;
      o.eye = 1.6;
      o.yaw = 0;
      o.pitch = 1.35;
    },
    update(t, dt, fx) {
      const y = 1.6 + UP + t * 0.32; // falling, slowly
      well.position.y = y;
      heads.forEach((p, i) => {
        p.group.visible = t > 4.5 + i;
        p.group.position.set(i ? 0.85 : -0.85, y, i ? -0.2 : 0.25);
        p.group.rotation.y = i ? Math.PI / 2 : -Math.PI / 2;
        p.setHeadPitch(1.0);
      });
      tile.position.x = lerp(2.6, 0, span(t, 10.5, 13));
      if (t > 12.8 && fx.once('thud')) fx.sound.thud?.();
      if (t > 13) fx.fade('#000', clamp01((t - 13) / 1.2));
    },
  };
}

// --- IN STEP: somebody's back, two metres ahead, always ---------------------------------------------
function instep(k) {
  const root = new THREE.Group();
  root.add(hallway({ ...HALL, length: 44 }).group);
  const them = stroller(k, PEOPLE.adult(2), { x: 0.1, z: -1.9, speed: 1.2, dir: -1 });
  let z = 0;
  let turn = 0;
  return {
    group: root,
    duration: 18,
    env: LIGHT,
    look: { yaw: 0.5, pitch: 0.3 },
    steps: { soft: true },
    cam(t, o) {
      o.x = 0.05;
      o.z = z;
      o.eye = 1.6;
      o.yaw = 0;
      o.pitch = -0.03;
    },
    update(t, dt, fx) {
      const stops = (t > 6.5 && t < 8.6) || t > 12;
      them.step(dt, stops ? 0 : 1);
      z = Math.min(z, Math.max(them.z + 1.9, z - 1.5 * dt)); // and you a moment after
      if (t > 6.9 && fx.once('late')) fx.sound.footstep?.({ soft: true });
      if (t > 12.4 && fx.once('late2')) fx.sound.footstep?.({ soft: true });
      turn = Math.PI * (span(t, 12.8, 13.6) - span(t, 15.4, 16.2));
      them.p.group.rotation.y = turn;
      them.p.setHeadPitch(t > 13 && t < 15.4 ? 0.12 : 0);
    },
  };
}

// --- HEAD ROOM: the tops of people's heads ----------------------------------------------------------
function overhead(k) {
  const root = new THREE.Group();
  root.add(hallway(HALL).group);
  const arms = createPart('arms'); // yours, flat against the ceiling, ahead of you
  for (const s of [-1, 1]) {
    arms.box('#d9c6b6', 0.05, 0.05, 0.6, s * 0.3, 2.72, -0.65);
    for (let i = 0; i < 4; i++) arms.box('#d9c6b6', 0.014, 0.02, 0.16, s * 0.3 + (i - 1.5) * 0.022, 2.73, -1.02);
  }
  root.add(arms.finish());
  const one = stroller(k, PEOPLE.adult(5), { x: 0.2, z: -10.5, speed: 1.15 });
  const two = stroller(k, PEOPLE.adult(5), { x: -0.2, z: -14.5, speed: 1.15 });
  const last = stroller(k, PEOPLE.adult(11), { x: 0, z: -13.6, speed: 0.78 });
  return {
    group: root,
    duration: 18.5,
    env: LIGHT,
    look: { yaw: 0.6, pitch: 0.25 },
    steps: null,
    cam(t, o) {
      o.x = 0;
      o.z = 0;
      o.eye = 2.58;
      o.yaw = 0.04 * Math.sin(t * 0.5);
      o.pitch = -0.62;
    },
    update(t, dt, fx) {
      one.step(dt);
      two.step(dt);
      const here = last.z > -1.9;
      last.step(dt, here ? 0 : 1);
      last.p.setHeadYaw(here ? 0 : 0.8 * Math.sin(t * 1.1)); // counting doors
      if (here) last.p.setHeadPitch(-0.9 * span(t, 16, 17)); // and then the ceiling
      if (t > 16.6 && fx.once('seen')) fx.sound.lightsOut?.();
    },
  };
}

// --- CONTENT: a lovely morning, a cart with nobody behind it, and then somebody behind it -------------
function content(k) {
  const root = new THREE.Group();
  const part = createPart('morning');
  part.box('#e3dccb', 60, 0.1, 44, 0, -0.05, 0);
  for (let i = -5; i <= 5; i++) part.box('#d8d0bd', 60, 0.004, 0.05, 0, 0.003, i * 3.4);
  houseRow(part, { x0: -30, x1: 30, z: -12, rng: k.rng });
  houseRow(part, { x0: -30, x1: 30, z: 18, rng: k.rng });
  // The cart (src/scenes/town/vendors.js), as you see it from both sides.
  part.box('#f6f0df', 2.1, 0.62, 0.78, 0, 0.6, 0);
  part.box('#f0c419', 2.24, 0.06, 0.92, 0, 0.94, 0);
  part.box('#f0c419', 1.5, 0.36, 0.02, 0, 0.64, 0.4);
  part.box('#8f9599', 0.06, 1.6, 0.06, 0.8, 1.75, -0.2);
  part.box('#f0c419', 2.5, 0.05, 1.9, 0, 2.55, -0.1);
  part.box('#f6f0df', 2.5, 0.2, 0.03, 0, 2.44, 0.86);
  for (let i = 0; i < 6; i++) part.box(i % 2 ? '#f0d98a' : '#f3ead2', 0.13, 0.15, 0.13, -0.85 + i * 0.16, 1.04, 0.1);
  root.add(part.finish());
  const people = [];
  for (let i = 0; i < 6; i++) {
    people.push(stroller(k, { ...PEOPLE.adult(i * 3 + 1), hat: '#f0c419' }, { x: (i % 2 ? 1 : -1) * (3.1 + (i % 3) * 1.3), z: -9 - i * 2.6, speed: 0.95, dir: 1 }));
  }
  const buyer = k.person(PEOPLE.adult(10));
  buyer.group.position.set(0.15, 0, 9);
  return {
    group: root,
    duration: 21,
    env: { bg: '#f3ecd6', hemi: ['#fffdf2', '#e6d9b8', 2.3], sun: ['#fff0c8', 1.0, [4, 8, 5]] },
    look: { yaw: 0.6, pitch: 0.3 },
    steps: { soft: true },
    cam(t, o) {
      // Up to it, round it, and there you are.
      const near = span(t, 2, 10.5);
      const round = span(t, 13, 16.5);
      const a = round * Math.PI;
      const d = lerp(lerp(6.5, 2.1, near), 1.05, round);
      o.x = Math.sin(a) * Math.max(d, 1.9 * Math.sin(a));
      o.z = Math.cos(a) * d;
      o.eye = 1.6;
      o.yaw = a; // always towards the cart
      o.pitch = -0.12 * (1 - round) - 0.04;
    },
    update(t, dt, fx) {
      for (const w of people) {
        w.step(dt);
        if (w.z > 14) w.z -= 24;
        w.p.setHeadYaw(0.3 * Math.sign(-w.x)); // everybody has a nod for you
      }
      const come = span(t, 15.5, 19);
      buyer.group.position.z = lerp(9, 1.3, come);
      buyer.setWalk(t * 4.4, come > 0 && come < 1 ? 1 : 0);
      buyer.group.rotation.y = 0;
      if (t > 19.2 && fx.once('bell')) fx.sound.ding?.();
    },
  };
}

export const SETS_HALL = { underfoot, handed, fell, instep, overhead, content };
