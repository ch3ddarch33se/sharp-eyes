import * as THREE from 'three';
import { PEOPLE } from './people.js';
import { WITHDRAWN_SCREEN } from '../../data/endings.js';
import { FRONT_DOOR_COLOR } from './homeSet.js';
import {
  createPart,
  movingBox,
  picture,
  instanced,
  setInstance,
  setInstanceColour,
  houseRow,
  lamppost,
  nearest,
  lerp,
  span,
  clamp01,
  cues,
} from './endingKit.js';

// The second half of the ending sets (see endingSets.js for what a set is).

const TAU = Math.PI * 2;
// The player as others see them (the same as PLAYER_LOOK in endingSets.js, kept here so the
// two files do not import each other).
const YOU = { height: 1.66, coat: '#5f7489', pants: '#383c42', hair: '#3f3129', skin: '#c4ab99', shoes: '#2b2d30', band: true };

// --- RETURN SERVICE: the bus, the town going by, a tunnel, and the same stop ---------------------
function bus(k) {
  const root = new THREE.Group();
  // Inside: the bus runs towards -Z, you sit on the right, by a window.
  const part = createPart('bus');
  const C = '#d9d7d0';
  part.box('#5d6063', 2.5, 0.1, 10, 0, -0.05, 0);
  part.box('#e9e8e3', 2.5, 0.1, 10, 0, 2.35, 0);
  for (const sx of [-1, 1]) {
    part.box(C, 0.08, 0.95, 10, sx * 1.25, 0.47, 0); // under the windows
    part.box(C, 0.08, 0.5, 10, sx * 1.25, 2.05, 0); // over them
    for (let z = -4.5; z <= 4.6; z += 1.5) part.box('#bdbbb4', 0.1, 0.9, 0.12, sx * 1.25, 1.35, z); // pillars
  }
  part.box(C, 2.5, 2.4, 0.08, 0, 1.2, 5);
  part.box('#2f3236', 2.5, 0.9, 0.08, 0, 0.45, -5);
  for (let z = -3; z <= 4; z += 1.1) {
    for (const sx of [-0.68, 0.68]) {
      part.box('#6d7a86', 0.8, 0.1, 0.45, sx, 0.45, z);
      part.box('#6d7a86', 0.8, 0.55, 0.08, sx, 0.75, z + 0.22);
    }
  }
  part.cyl('#c9ccd0', 0.025, 0.025, 2.3, 0.2, 0, -1.2, { sides: 6 });
  part.cyl('#c9ccd0', 0.025, 0.025, 2.3, -0.2, 0, 1.8, { sides: 6 });
  root.add(part.finish());
  const screen = movingBox('#9fb4c2', 2.5, 1.0, 0.04, { basic: true }); // the windscreen
  screen.position.set(0, 1.4, -5.02);
  root.add(screen);
  const strip = movingBox('#fffdf2', 0.3, 0.03, 8.5, { basic: true });
  strip.position.set(0, 2.29, 0);
  root.add(strip);
  const driver = k.person({ ...PEOPLE.adult(9), coat: '#3d4a5a' });
  driver.sit(true);
  driver.group.position.set(-0.68, 0.48 - driver.seatDrop, -4.1);

  // Outside: one street, built once and slid past the window.
  const town = new THREE.Group();
  const tp = createPart('town');
  tp.box('#3b3d40', 260, 0.1, 9, 60, -0.05, 4); // road, under the bus too (local z: towards the bus)
  tp.box('#d8d6cf', 260, 0.1, 3, 60, -0.03, -1.5);
  const doors = houseRow(tp, { x0: -60, x1: 180, z: -3, rng: k.rng });
  for (let x = -56; x < 180; x += 12) lamppost(tp, x, -0.6);
  // The stop: a shelter and a pole with a round sign.
  const STOP = 80;
  tp.box('#cfcdc6', 3, 0.08, 1.4, STOP, 2.3, -1.2);
  tp.box('#9fb0bd', 3, 2.2, 0.05, STOP, 1.15, -1.9, { basic: true });
  tp.box('#8a8e92', 0.08, 2.3, 0.08, STOP - 1.4, 1.15, -0.6);
  tp.box('#8a8e92', 0.08, 2.3, 0.08, STOP + 1.4, 1.15, -0.6);
  tp.cyl('#8a8e92', 0.04, 0.04, 2.6, STOP + 2.4, 0, -0.4, { sides: 6 });
  tp.cyl('#2f6db0', 0.3, 0.3, 0.04, STOP + 2.4, 2.6, -0.4, { rx: Math.PI / 2, sides: 20 });
  town.add(tp.finish());
  const homeX = nearest(doors, STOP - 7);
  const blue = movingBox(FRONT_DOOR_COLOR, 1.0, 2.1, 0.08);
  blue.position.set(homeX, 1.05, -2.96);
  town.add(blue);
  // Turned so the row runs along the bus (local x -> world +Z) and faces it (local +Z -> world -X),
  // then moved out to the right of the road.
  town.rotation.y = -Math.PI / 2;
  town.position.set(4.6, -0.35, 0);
  root.add(town);

  // The tunnel: two dark walls and a roof, with lamps sliding by.
  const tunnel = new THREE.Group();
  const tn = createPart('tunnel');
  tn.box('#2a2b2c', 0.2, 4, 80, -2.4, 1.6, 0);
  tn.box('#2a2b2c', 0.2, 4, 80, 2.4, 1.6, 0);
  tn.box('#1f2021', 5, 0.2, 80, 0, 3.4, 0);
  tunnel.add(tn.finish());
  const LAMPS = 12;
  const lamps = instanced(new THREE.BoxGeometry(0.08, 0.12, 0.5), '#ffb860', LAMPS, { basic: true });
  tunnel.add(lamps);
  tunnel.visible = false;
  root.add(tunnel);

  // Where the street is: leaving the stop, a tunnel, and back, slowing down, to the same stop.
  const offset = (t) => {
    if (t < 10) return -STOP + (t < 3 ? (4 / 3) * t * t : 12 + 8 * (t - 3));
    if (t < 14) return -STOP + 68 + 8 * (t - 10);
    const u = Math.min(t, 19) - 14;
    return -STOP - 20 + 8 * u - 0.8 * u * u;
  };
  return {
    group: root,
    duration: 25,
    env: { bg: '#dfe4e8', hemi: ['#ffffff', '#cfcac0', 2.2], sun: ['#fff4e0', 0.7, [6, 8, 2]] },
    look: { yaw: 0.9, pitch: 0.35 },
    steps: null,
    cam(t, o) {
      o.x = 0.62;
      o.z = 0.3 + Math.sin(t * 9) * 0.004;
      o.eye = 1.22 + Math.sin(t * 13) * (t < 19 ? 0.004 : 0);
      o.yaw = -1.0 + span(t, 19.2, 21) * 0.85; // towards the window, then the front
      o.pitch = -0.05;
    },
    update(t, dt, fx) {
      if (fx.once('engine')) fx.sound.setLayer?.('hum', 0.5);
      const inTunnel = t >= 10 && t < 14;
      town.visible = !inTunnel;
      tunnel.visible = inTunnel;
      screen.material.color.set(inTunnel ? '#3a2c1c' : '#9fb4c2');
      town.position.z = offset(t);
      if (inTunnel) {
        for (let i = 0; i < LAMPS; i++) {
          const z = (((i * 7 + (t - 10) * 8) % (LAMPS * 7)) + LAMPS * 7) % (LAMPS * 7) - 40;
          setInstance(lamps, i, 2.28, 2.3, z);
        }
        const flick = Math.sin(t * 37) > 0.6 ? '#8a877c' : '#fffdf2';
        strip.material.color.set(flick);
        if (fx.once('tunnel')) fx.env({ bg: '#0c0c0d', hemi: ['#ffcf98', '#1a1a1a', 0.8], sun: ['#ffb860', 0.3, [3, 2, 0]] });
      } else if (t >= 14 && fx.once('out')) {
        strip.material.color.set('#fffdf2');
        fx.env({ bg: '#dfe4e8', hemi: ['#ffffff', '#cfcac0', 2.2], sun: ['#fff4e0', 0.7, [6, 8, 2]] });
      }
      if (t > 16.5 && fx.once('brake')) fx.sound.brake?.();
      if (t > 20.4 && fx.once('hiss')) fx.sound.hiss?.();
      driver.setHeadYaw(span(t, 19.2, 20.2) * 1.2);
    },
  };
}

// --- RIGHT OF WAY: behind the wheel, the same forty-eight metres of street, for good --------------
function driver(k) {
  const root = new THREE.Group();
  const P = 48; // one stretch of street, and then the same again
  const COPIES = 4;
  const ZEBRA = -44.2; // in each stretch: where the car stops once, right behind it
  const ALL = P * COPIES;
  const right = createPart('row');
  const doors = houseRow(right, { x0: 0, x1: ALL, z: -3, rng: () => 0.5, wall: '#ebe8e0' }); // all as wide: it repeats
  for (let i = 3; i < doors.length; i += doors.length / COPIES) right.box(FRONT_DOOR_COLOR, 1.02, 2.12, 0.1, doors[i], 1.06, -2.97);
  const row = right.finish();
  const town = new THREE.Group();
  for (const s of [1, -1]) {
    const r = s > 0 ? row : row.clone();
    r.rotation.y = -s * (Math.PI / 2); // the fronts face the road from both sides
    r.position.set(s > 0 ? 1 : -4, 0, s > 0 ? P - ALL : P);
    town.add(r);
  }
  const ground = createPart('ground');
  const mid = P - ALL / 2;
  ground.box('#3b3d40', 6, 0.1, ALL, -1.5, -0.05, mid);
  for (const x of [2.75, -5.75]) ground.box('#d8d6cf', 2.5, 0.16, ALL, x, -0.02, mid);
  for (let i = 0; i < COPIES; i++) {
    const z1 = P - i * P;
    for (const x of [-1.62, -1.38]) ground.box('#d9a52e', 0.12, 0.02, P - 6, x, 0.01, z1 - P / 2 + 2.5);
    for (let k = 0; k < 6; k++) ground.box('#d8d6cf', 0.5, 0.02, 2.4, -4.0 + k, 0.012, z1 + ZEBRA);
    for (const z of [-10, -26, -42]) lamppost(ground, 1.85, z1 + z);
  }
  town.add(ground.finish());
  root.add(town);

  // Inside: the driver sits on the left.
  const cab = createPart('cab');
  const C = '#8d979a';
  cab.box('#33373b', 1.5, 0.28, 0.4, 0, 0.78, -0.82); // dashboard
  // The car in front: the same car. It stops when you stop.
  const F = -10.5;
  cab.box(C, 1.5, 0.62, 3.7, 0, 0.56, F);
  cab.box('#33373b', 1.3, 0.46, 1.9, 0, 1.08, F - 0.1);
  cab.box(C, 1.32, 0.05, 1.7, 0, 1.33, F - 0.1);
  for (const x of [-0.6, 0.6]) {
    cab.box('#b3362c', 0.22, 0.12, 0.04, x, 0.62, F + 1.86, { basic: true });
    cab.box('#33373b', 0.2, 0.5, 0.6, x, 0.25, F + 1.15);
  }
  cab.box('#33373b', 0.46, 0.1, 0.3, -0.34, 0.95, -0.78); // the hood over the dials
  cab.box(C, 1.44, 0.05, 1.1, 0, 0.78, -1.5); // bonnet
  cab.box(C, 1.5, 0.06, 1.9, 0, 1.46, 0.25); // roof
  for (const x of [-0.74, 0.74]) {
    cab.box('#33373b', 0.07, 0.75, 2.2, x, 0.5, 0); // doors, up to the glass
    cab.box(C, 0.05, 0.62, 0.06, x * 0.99, 1.17, -0.62, { rx: 0.35 }); // pillars
    cab.box(C, 0.05, 0.62, 0.1, x, 1.17, 0.42);
  }
  cab.box(C, 0.2, 0.06, 0.03, 0, 1.36, -0.5); // the mirror
  for (const x of [-0.36, 0.36]) {
    cab.box('#6d6257', 0.5, 0.14, 0.5, x, 0.42, 0.2);
    cab.box('#6d6257', 0.5, 0.62, 0.12, x, 0.74, 0.5);
  }
  // The passenger is a coat.
  cab.box('#5b4a3a', 0.44, 0.52, 0.16, 0.36, 0.78, 0.36);
  cab.box('#5b4a3a', 0.12, 0.42, 0.14, 0.12, 0.72, 0.28, { rx: 0.4 });
  cab.box('#5b4a3a', 0.12, 0.42, 0.14, 0.6, 0.72, 0.28, { rx: 0.4 });
  cab.box('#33373b', 0.26, 0.1, 0.26, 0.36, 1.1, 0.38); // and a hat
  root.add(cab.finish());
  const wheel = new THREE.Group();
  const onWheel = createPart('hands');
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    onWheel.box('#1f2123', 0.062, 0.03, 0.03, Math.sin(a) * 0.18, Math.cos(a) * 0.18, 0, { rz: -a });
  }
  onWheel.box('#1f2123', 0.34, 0.03, 0.02, 0, 0, 0);
  onWheel.box('#c9a23a', 0.07, 0.07, 0.04, 0, -0.06, 0.03); // the padlock
  onWheel.box('#1f2123', 0.05, 0.05, 0.015, 0, -0.01, 0.03);
  for (const s of [-1, 1]) {
    onWheel.box(YOU.skin, 0.07, 0.09, 0.07, s * 0.175, 0.03, 0.02, { rz: -s * 0.3 });
    onWheel.box(YOU.coat, 0.09, 0.09, 0.34, s * 0.2, -0.04, 0.2, { rx: 0.35 });
  }
  wheel.add(onWheel.finish());
  wheel.position.set(-0.36, 0.93, -0.52);
  wheel.rotation.x = -0.42;
  root.add(wheel);

  // Who comes to try the handle: you, as the others see you.
  const you = k.person(YOU);
  you.group.position.set(2.6, 0.06, -5);

  // Eight metres a second; a stop at the crossing from 12 to 16.
  const gone = (t) => {
    if (t < 10) return 8 * t;
    if (t < 12) return 80 + 8 * (t - 10) - 2 * (t - 10) ** 2;
    if (t < 16) return 88;
    if (t < 18) return 88 + 2 * (t - 16) ** 2;
    return 96 + 8 * (t - 18);
  };
  return {
    group: root,
    duration: 24,
    env: { bg: '#dfe4e8', hemi: ['#ffffff', '#cfcac0', 2.2], sun: ['#fff4e0', 0.7, [6, 8, 2]] },
    look: { yaw: 1.5, pitch: 0.4 },
    steps: null,
    cam(t, o) {
      const go = t < 11.5 || t > 16.4 ? 1 : 0;
      o.x = -0.36;
      o.z = 0.12;
      o.eye = 1.2 + Math.sin(t * 13) * 0.003 * go;
      o.yaw = -0.04 - span(t, 12.6, 13.4) * 0.95 + span(t, 15.6, 16.4) * 0.95; // over to the handle, and back
      o.pitch = -0.08;
    },
    update(t, dt, fx) {
      if (fx.once('engine')) fx.sound.setLayer?.('hum', 0.5);
      const d = gone(t);
      town.position.z = d % P;
      wheel.rotation.z = Math.sin(t * 0.9) * 0.03;
      if (t > 10.2 && fx.once('brake')) fx.sound.brake?.();
      // Across the pavement to the door, a look inside, and left behind.
      const come = span(t, 11.6, 13.2);
      you.group.position.set(lerp(2.9, 1.22, come), lerp(0.06, 0, come), lerp(-3.4, -0.05, come) + (d > 88 ? d - 88 : 0));
      you.group.rotation.y = lerp(Math.PI * 0.8, Math.PI / 2, span(t, 12.6, 13.3));
      you.group.visible = t > 10.5 && t < 20;
      you.setWalk(t * 5, 0.6 * (t > 11.6 && t < 13 ? 1 : 0));
      if (t > 13.4 && fx.once('try')) fx.sound.rattle?.();
      if (t > 14.5 && fx.once('again')) fx.sound.rattle?.();
    },
  };
}

// --- FORTY DAYS: tally marks in the dark, light at the end, and the children's song --------------
function drawTally(g, w, h, count) {
  g.fillStyle = '#4a4946';
  g.fillRect(0, 0, w, h);
  // Older marks, somebody else's, fainter and in a different hand.
  g.strokeStyle = 'rgba(205,200,190,0.28)';
  g.lineWidth = 3;
  for (let i = 0; i < 23; i++) {
    const x = 24 + (i % 12) * 20 + Math.floor((i % 12) / 5) * 14;
    const y = h * 0.66 + Math.floor(i / 12) * 44;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 3, y + 34);
    g.stroke();
  }
  // Yours: groups of five, the fifth across.
  g.strokeStyle = '#e4ded2';
  g.lineWidth = 5;
  for (let i = 0; i < count; i++) {
    const group = Math.floor(i / 5);
    const row = Math.floor(group / 4);
    const gx = 30 + (group % 4) * 118;
    const gy = 26 + row * 70;
    const j = i % 5;
    g.beginPath();
    if (j < 4) {
      g.moveTo(gx + j * 20, gy);
      g.lineTo(gx + j * 20 + 2, gy + 50);
    } else {
      g.moveTo(gx - 8, gy + 40);
      g.lineTo(gx + 72, gy + 10);
    }
    g.stroke();
  }
}

const DRIPS = [2, 4.6, 8.2];

function lost(k) {
  const root = new THREE.Group();
  const dark = new THREE.Group();
  const part = createPart('underStation');
  part.box('#2c2b29', 2.4, 0.1, 50, 0, -0.05, -20);
  part.box('#3d3c39', 0.2, 2.4, 50, -1.3, 1.2, -20);
  part.box('#3d3c39', 0.2, 2.4, 50, 1.3, 1.2, -20);
  part.box('#252422', 2.6, 0.2, 50, 0, 2.5, -20);
  part.box('#3d3c39', 2.6, 2.4, 0.2, 0, 1.2, 4);
  part.box('#ffffff', 2.4, 2.4, 0.1, 0, 1.2, -45, { basic: true }); // the light at the end
  part.box('#ffe2a0', 0.1, 0.12, 0.1, 0.6, 2.3, 0.2, { basic: true }); // one bulb in a cage
  part.box('#1c1b1a', 0.16, 0.02, 0.16, 0.6, 2.37, 0.2);
  for (let z = -3; z > -44; z -= 4) part.box('#4b4a46', 2.4, 0.06, 0.2, 0, 0.03, z); // sleepers
  dark.add(part.finish());
  const tally = picture(1.5, 0.75, 512, (g, w, h) => drawTally(g, w, h, 0), { basic: false });
  tally.rotation.y = Math.PI / 2; // on the left wall, facing into the tunnel
  tally.position.set(-1.19, 1.15, -0.4);
  dark.add(tally);
  root.add(dark);
  let marks = 0;

  // The square, forty days on: redder, and a ring of children round the bronze man.
  const SX = 300;
  const square = new THREE.Group();
  const sq = createPart('square');
  sq.box('#e2b2a6', 40, 0.1, 40, SX, -0.05, -8); // the tiles have had forty nights of paint
  sq.box('#bdb8ae', 1.6, 1.2, 1.6, SX, 0.6, -8);
  sq.box('#6e5032', 0.5, 1.0, 0.32, SX, 1.7, -8);
  sq.box('#6e5032', 0.32, 0.32, 0.32, SX, 2.38, -8);
  sq.box('#6e5032', 0.12, 0.6, 0.12, SX - 0.3, 2.2, -8.1, { rz: 0.9 }); // pointing at something
  houseRow(sq, { x0: SX - 24, x1: SX + 24, z: -20, rng: k.rng });
  lamppost(sq, SX - 6, -6);
  lamppost(sq, SX + 6, -6);
  square.add(sq.finish());
  square.visible = false;
  root.add(square);
  const kids = [];
  for (let i = 0; i < 7; i++) {
    const p = k.person({ ...PEOPLE.child(i * 3 + 1) });
    p.setArmRaise('L', 0.3, 1.2);
    p.setArmRaise('R', 0.3, 1.2);
    p.group.visible = false;
    kids.push(p);
  }
  let ring = 0;
  const drip = cues(DRIPS);
  return {
    group: root,
    duration: 23,
    env: { bg: '#020202', hemi: ['#5a564c', '#0b0a09', 0.7], sun: ['#ffd890', 0.4, [0.6, 2.3, 0.2]] },
    look: { yaw: 0.6, pitch: 0.35 },
    steps: { echo: true },
    cam(t, o) {
      if (t < 12) {
        o.x = lerp(0.5, 0, span(t, 6.5, 8));
        o.z = lerp(0.3, -15, span(t, 7.5, 12));
        o.eye = lerp(0.95, 1.6, span(t, 6.5, 8));
        o.yaw = lerp(Math.PI / 2 - 0.15, 0, span(t, 6.3, 8));
        o.pitch = lerp(-0.05, 0, span(t, 6.3, 8));
      } else {
        o.x = SX + 0.6;
        o.z = lerp(0, -1.4, span(t, 12, 20));
        o.eye = 1.6;
        o.yaw = 0;
        o.pitch = -0.08;
      }
    },
    update(t, dt, fx) {
      if (fx.once('station')) fx.sound.setLayer?.('station', 0.35);
      if (drip(t)) fx.sound.drip?.();
      const want = Math.min(40, Math.floor(span(t, 0.6, 6) * 40));
      if (want !== marks) {
        marks = want;
        tally.userData.redraw((g, w, h) => drawTally(g, w, h, marks));
      }
      fx.fade('#ffffff', t < 12 ? span(t, 10.4, 12) : 1 - span(t, 12, 13.2));
      if (t >= 12 && fx.once('square')) {
        dark.visible = false;
        square.visible = true;
        for (const p of kids) p.group.visible = true;
        fx.env({ bg: '#e9e7e1', hemi: ['#ffffff', '#e3d6cf', 2.4], sun: ['#fff4e0', 0.8, [4, 9, 5]] });
        fx.sound.setLayer?.('station', 0);
      }
      if (t >= 13.3 && fx.once('chant')) fx.sound.setChant?.(0.5);
      if (t >= 21.6 && fx.once('hushChant')) fx.sound.setChant?.(0);
      if (t >= 12) {
        // Round the bronze man, hand in hand; on the last line they stop and look at you.
        const stop = span(t, 20.4, 21.2);
        ring += dt * 0.45 * (1 - stop);
        const turn = ring;
        for (let i = 0; i < kids.length; i++) {
          const a = turn + (i / kids.length) * TAU;
          const p = kids[i];
          p.group.position.set(SX + Math.sin(a) * 2.3, 0, -8 + Math.cos(a) * 2.3);
          const walkYaw = a + Math.PI / 2 + Math.PI; // facing along the ring
          const dx = SX + 0.6 - p.group.position.x;
          const dz = 0 - p.group.position.z;
          const lookYaw = Math.atan2(-dx, -dz) + Math.PI;
          p.group.rotation.y = lerp(walkYaw, nearAngle(lookYaw, walkYaw), stop);
          p.setWalk((t - 12) * 5 + i, 0.6 * (1 - stop));
        }
      }
    },
  };
}

// The same angle as `a`, wound to within half a turn of `near` (so a turn takes the short way).
function nearAngle(a, near) {
  let d = (a - near) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return near + d;
}

// --- CIVIC OBSERVER: a grey coat, a desk, a wall of small screens; on one, a blue door -----------
const COLS = 5;
const ROWS = 4;
const BLUE_SCREEN = 13; // screen fourteen
function drawScreens(g, w, h, rng, t) {
  g.fillStyle = '#0a0b0c';
  g.fillRect(0, 0, w, h);
  const cw = w / COLS;
  const ch = h / ROWS;
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = (i % COLS) * cw + 6;
    const y = Math.floor(i / COLS) * ch + 6;
    const sw = cw - 12;
    const sh = ch - 12;
    const tone = 150 + Math.floor(rng() * 40);
    g.fillStyle = `rgb(${tone},${tone + 4},${tone + 2})`;
    g.fillRect(x, y, sw, sh);
    // Pavement and house fronts, seen from a lamppost.
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(x, y + sh * 0.62, sw, sh * 0.38);
    g.fillStyle = 'rgba(60,64,70,0.35)';
    for (let d = 0; d < 3; d++) g.fillRect(x + 10 + d * (sw / 3), y + sh * 0.3, sw * 0.12, sh * 0.32);
    if (i === BLUE_SCREEN) {
      g.fillStyle = '#5b9bc9';
      g.fillRect(x + sw * 0.43, y + sh * 0.22, sw * 0.16, sh * 0.42);
      continue; // nobody comes out
    }
    // People: small dark shapes, somewhere else every time the picture changes.
    const n = 1 + Math.floor(rng() * 4);
    for (let p = 0; p < n; p++) {
      const px = x + 8 + ((rng() * (sw - 16) + t * 9 * (p + 1)) % (sw - 16));
      const py = y + sh * (0.5 + rng() * 0.25);
      g.fillStyle = '#2a2d31';
      g.fillRect(px, py, 6, 14);
      g.beginPath();
      g.arc(px + 3, py - 4, 4, 0, TAU);
      g.fill();
    }
  }
  // A thin timestamp line under every screen.
  g.fillStyle = 'rgba(200,210,205,0.5)';
  for (let i = 0; i < COLS * ROWS; i++) g.fillRect((i % COLS) * cw + 8, Math.floor(i / COLS) * ch + ch - 10, 24 + (i % 3) * 6, 3);
}

function observer(k) {
  const root = new THREE.Group();
  const part = createPart('office');
  part.box('#4a4d50', 6, 0.1, 6, 0, -0.05, -0.5);
  part.box('#5a5d60', 6, 3, 0.1, 0, 1.5, -2.6);
  part.box('#5a5d60', 0.1, 3, 6, -3, 1.5, -0.5);
  part.box('#5a5d60', 0.1, 3, 6, 3, 1.5, -0.5);
  part.box('#3e4144', 6, 0.1, 6, 0, 3.0, -0.5);
  part.box('#1a1c1e', 4.3, 2.3, 0.06, 0, 1.75, -2.53); // the bezel round the screens
  part.box('#8d8f8c', 1.8, 0.05, 0.8, 0, 0.75, -0.55); // the desk
  part.box('#6f716e', 1.8, 0.7, 0.05, 0, 0.38, -0.93);
  part.box('#efede6', 0.3, 0.004, 0.4, 0.15, 0.777, -0.5); // a form
  part.box('#1f2226', 0.012, 0.012, 0.15, 0.36, 0.785, -0.48, { ry: 0.4 }); // a pen
  part.cyl('#e8e3d8', 0.04, 0.035, 0.09, -0.45, 0.775, -0.6, { sides: 10 }); // tea
  // Your sleeves, grey, resting on the desk.
  part.box('#7c7f82', 0.09, 0.08, 0.42, -0.2, 0.81, -0.3, { ry: -0.3 });
  part.box('#7c7f82', 0.09, 0.08, 0.42, 0.2, 0.81, -0.3, { ry: 0.3 });
  part.box('#c4ab99', 0.07, 0.04, 0.1, -0.13, 0.79, -0.55);
  part.box('#c4ab99', 0.07, 0.04, 0.1, 0.13, 0.79, -0.55);
  root.add(part.finish());
  const screens = picture(4.1, 2.1, 1024, (g, w, h) => drawScreens(g, w, h, k.rng, 0));
  screens.position.set(0, 1.75, -2.49);
  root.add(screens);
  // Screen fourteen, lit round its edge at the end.
  const sw = 4.1 / COLS;
  const sh = 2.1 / ROWS;
  const bx = -2.05 + (BLUE_SCREEN % COLS) * sw + sw / 2;
  const by = 1.75 + 1.05 - Math.floor(BLUE_SCREEN / COLS) * sh - sh / 2;
  const frame = movingBox('#e0e6e2', sw, sh, 0.01, { basic: true });
  frame.position.set(bx, by, -2.5);
  frame.scale.set(1.04, 1.06, 1);
  frame.visible = false;
  root.add(frame);
  const colleague = k.person({ ...PEOPLE.greyCoat });
  colleague.group.position.set(-1.1, 0, -0.1);
  colleague.group.rotation.y = -0.9;
  colleague.group.visible = false;
  let drawn = 0;
  const lookAt = Math.atan2(-bx, 2.7);
  return {
    group: root,
    duration: 19,
    env: { bg: '#101214', hemi: ['#b9c4cc', '#2a2c2e', 1.1], sun: ['#d6e2ec', 0.5, [0, 2, 3]] },
    look: { yaw: 0.8, pitch: 0.4 },
    steps: null,
    cam(t, o) {
      const lean = span(t, 9.5, 12.5) * (1 - span(t, 14.5, 16));
      o.x = 0;
      o.z = lerp(0.25, -0.15, lean);
      o.eye = 1.22;
      o.yaw = lerp(0, lookAt, lean) + span(t, 14.8, 16.2) * 0.75 * (1 - span(t, 17.5, 18.5));
      o.pitch = lerp(-0.6, 0.12, span(t, 2.5, 5)) + lean * 0.05;
    },
    update(t, dt, fx) {
      if (t - drawn > 0.45) {
        drawn = t;
        screens.userData.redraw((g, w, h) => drawScreens(g, w, h, k.rng, t));
      }
      frame.visible = t > 10 && t < 16 && Math.floor(t * 2) % 2 === 0;
      if (t > 12 && fx.once('note')) fx.sound.paper?.();
      if (t > 14.5 && fx.once('colleague')) colleague.group.visible = true;
      colleague.setHeadPitch(0.15);
    },
  };
}

// --- THE SMALLEST DOOR: your bedroom, very small; behind you, a door; something bigger looks in --
function tinyBedroom(part, s, x, z) {
  // Your bedroom at scale s: floor, three low walls, the bed, the wardrobe, a door.
  const b = (c, sx, sy, sz, px, py, pz) => part.box(c, sx * s, sy * s, sz * s, x + px * s, py * s, z + pz * s);
  b('#cdbfae', 4, 0.1, 3, 0, 0.05, 0);
  b('#e4e0d6', 4, 2.4, 0.1, 0, 1.2, -1.5);
  b('#e4e0d6', 0.1, 2.4, 3, -2, 1.2, 0);
  b('#e4e0d6', 0.1, 2.4, 3, 2, 1.2, 0);
  b('#ece8de', 1.0, 0.5, 2.0, -1.4, 0.35, -0.4); // bed
  b('#9fb4c6', 1.0, 0.1, 1.4, -1.4, 0.62, -0.1);
  b('#f4f2ec', 0.8, 0.12, 0.4, -1.4, 0.65, -1.15);
  b('#a98a66', 0.9, 2.0, 0.55, 1.45, 1.0, -1.15); // wardrobe
  b('#8e9297', 0.9, 2.0, 0.06, 0.2, 1.0, -1.44); // its own little door
  b('#cfd8de', 0.06, 0.9, 1.1, -1.96, 1.5, 0.6); // window
}

function doors(k) {
  const root = new THREE.Group();
  const part = createPart('nested');
  // Your room, ordinary size, dim. The tiny room sits on its floor in front of you.
  part.box('#6f6559', 6, 0.1, 6, 0, -0.05, 0);
  part.box('#c9c3b6', 6, 2.6, 0.1, 0, 1.3, -3);
  part.box('#c9c3b6', 0.1, 2.6, 6, -3, 1.3, 0);
  part.box('#c9c3b6', 0.1, 2.6, 6, 3, 1.3, 0);
  part.box('#d6d1c6', 6, 0.1, 6, 0, 2.65, 0);
  part.box('#c9c3b6', 2.45, 2.6, 0.1, -1.775, 1.3, 3); // the wall behind you, a doorway in it
  part.box('#c9c3b6', 2.45, 2.6, 0.1, 1.775, 1.3, 3);
  part.box('#c9c3b6', 1.1, 0.5, 0.1, 0, 2.35, 3);
  tinyBedroom(part, 0.25, 0, -0.35);
  root.add(part.finish());
  // The door behind you, on its hinge.
  const hinge = new THREE.Group();
  hinge.position.set(-0.55, 0, 3);
  const door = movingBox('#8e9297', 1.1, 2.1, 0.06);
  door.position.set(0.55, 1.05, 0);
  hinge.add(door);
  root.add(hinge);
  // The room the giant is in: a warm wall far behind it, so the doorway is not a hole.
  const beyond = movingBox('#e8dfcc', 30, 20, 0.2, { basic: true });
  beyond.position.set(0, 2, 14);
  root.add(beyond);
  // You, small, in the small room, looking up; and you, big, outside the door.
  const tiny = k.person({ ...YOU });
  tiny.group.scale.setScalar(0.25);
  tiny.group.position.set(0.05, 0.025, -0.25);
  tiny.group.rotation.y = Math.PI;
  tiny.setHeadPitch(-0.95);
  const giant = k.person({ ...YOU });
  const G = 4.6;
  giant.group.scale.setScalar(G);
  const headY = 1.55; // where a 1.66 m person's eyes are, near enough
  giant.group.position.set(2.6, 1.35 - headY * G, 4.2);
  giant.setHeadPitch(0.1);
  giant.group.visible = false;
  return {
    group: root,
    duration: 21,
    env: { bg: '#141210', hemi: ['#e8e0d0', '#3a332a', 1.4], sun: ['#ffe9c8', 0.7, [1, 4, -2]] },
    look: { yaw: 0.6, pitch: 0.4 },
    steps: null,
    cam(t, o) {
      o.x = 0;
      o.z = lerp(0.75, 1.2, span(t, 9.5, 12));
      o.eye = 1.6;
      o.yaw = span(t, 9.8, 12.3) * Math.PI; // round, to the door behind you
      o.pitch = lerp(-1.05, 0, span(t, 9.8, 12.3)) + span(t, 16, 19) * 0.12;
    },
    update(t, dt, fx) {
      if (t > 9.5 && fx.once('creak')) fx.sound.creak?.();
      hinge.rotation.y = -span(t, 9.6, 12) * 1.7; // swings away from you
      if (t > 12.2) giant.group.visible = true;
      // It leans into the doorway from the side, and stops when it sees you.
      giant.group.position.x = lerp(2.6, 0.1, span(t, 12.4, 15));
      giant.setHeadYaw(lerp(0.5, 0, span(t, 13.5, 15.5)));
      giant.setHeadPitch(lerp(0.1, 0.18, span(t, 15, 17)));
      tiny.setHeadPitch(t > 9.5 ? -0.95 + span(t, 9.6, 10.5) * 0.4 : -0.95);
    },
  };
}

// --- THE OTHER SIDE: out from under the wall into grass and real morning ------------------------
const RUSTLES = [0.4, 1.4, 2.4, 3.4];

function under(k) {
  const root = new THREE.Group();
  const part = createPart('outside');
  part.box('#7e9b62', 300, 0.1, 300, 0, -0.05, -100);
  part.box('#8a7a63', 3, 0.02, 4, 0, 0.005, 0.5); // dug-out earth under the wall
  // The wall, unfinished at the bottom: a gap you could crawl through. The city behind it.
  part.box('#6c6b66', 300, 0.1, 40, 0, -0.04, 21.5);
  part.box('#b2b1ac', 40, 6.3, 1, -21, 3.15, 1);
  part.box('#b2b1ac', 40, 6.3, 1, 21, 3.15, 1);
  part.box('#b2b1ac', 2.2, 5.6, 1, 0, 3.5, 1);
  for (let x = -38; x < 40; x += 3.1) part.box('#6b5a48', 0.04, 0.8, 0.04, x, 6.4 + (Math.abs(x * 7) % 5) * 0.08, 1); // rods out of the top
  // Far hills and a few trees, no lampposts anywhere.
  part.box('#8fa684', 220, 18, 30, 30, -4, -150, { rz: 0.04 });
  part.box('#9cb091', 200, 14, 30, -70, -3, -130, { rz: -0.05 });
  const trees = [[-9, -16], [-14, -22], [8, -19], [15, -12], [22, -30], [-25, -35], [4, -40]];
  for (const [x, z] of trees) {
    part.cyl('#7b6550', 0.18, 0.24, 2.2, x, 0, z, { sides: 7 });
    part.cyl('#5f7d4b', 0, 1.8, 3.6, x, 1.8, z, { sides: 8 });
  }
  // A fallen trunk the people sit on.
  part.cyl('#8b7258', 0.22, 0.22, 4.4, 0.2, 0.22, -7, { rz: Math.PI / 2, sides: 9 });
  root.add(part.finish());
  // Grass tufts, scattered: one draw call.
  const TUFTS = 360;
  const tufts = instanced(new THREE.ConeGeometry(0.06, 0.32, 4), '#6f8e55', TUFTS);
  for (let i = 0; i < TUFTS; i++) {
    const r = 2 + k.rng() * 28;
    const a = k.rng() * TAU;
    const x = Math.sin(a) * r;
    const z = -Math.abs(Math.cos(a) * r) - 0.5;
    setInstance(tufts, i, x, 0.14, z, k.rng() * 3, 0, 1, 0.6 + k.rng() * 0.8);
    if (i % 3 === 0) setInstanceColour(tufts, i, '#86a46a');
  }
  root.add(tufts);
  // The people already here, on the trunk. One of them shifts along to make room.
  const sitters = [];
  const xs = [-1.4, -0.7, 0.35, 1.1];
  for (let i = 0; i < xs.length; i++) {
    const p = k.person({ ...PEOPLE.adult(i * 4 + 3), band: false });
    p.sit(true);
    p.group.rotation.y = Math.PI; // facing you, the way you came
    p.group.position.set(xs[i], 0.44 - p.seatDrop, -7.15);
    sitters.push(p);
  }
  const mover = sitters[2];
  const rustle = cues(RUSTLES);
  return {
    group: root,
    duration: 21,
    env: { bg: '#f3e2c8', hemi: ['#dbe8f4', '#6d7a4f', 1.5], sun: ['#ffd9a8', 1.6, [-30, 12, -40]] },
    look: { yaw: 1.2, pitch: 0.5 },
    steps: { soft: true },
    cam(t, o) {
      o.x = lerp(0, 0.2, span(t, 13, 18));
      o.z = lerp(5.5, -1.0, clamp01(t / 5.5)) + lerp(0, -3.4, span(t, 15.5, 20));
      o.eye = lerp(0.32, 1.6, span(t, 5, 7.5)) - span(t, 19, 21) * 0.5 + Math.sin(t * 7) * 0.02 * (1 - span(t, 4, 5));
      o.yaw = Math.sin(span(t, 8, 13) * Math.PI) * 0.7;
      o.pitch = lerp(0.05, 0.35, span(t, 6.5, 8)) * (1 - span(t, 9, 11)) - span(t, 13, 15) * 0.12;
    },
    update(t, dt, fx) {
      if (t > 3.5 && fx.once('wind')) fx.sound.setLayer?.('wind', 0.55);
      if (rustle(t)) fx.sound.rustle?.();
      // Shuffles along to the right, with a glance at you.
      mover.group.position.x = lerp(0.35, 1.0, span(t, 15.4, 16.6));
      sitters[3].group.position.x = lerp(1.1, 1.65, span(t, 15.2, 16.4));
      mover.setHeadYaw(span(t, 14.8, 15.6) * 0.3 * (1 - span(t, 17, 18)));
      sitters[1].setHeadYaw(-0.3 * span(t, 15, 16));
    },
  };
}

// --- EVERYBODY LOOKED: the square, everyone looks up, the cameras cannot choose ------------------
function lookup(k) {
  const root = new THREE.Group();
  const part = createPart('lookSquare');
  part.box('#e6c3b9', 50, 0.1, 50, 0, -0.05, -8);
  part.box('#bdb8ae', 1.8, 1.4, 1.8, 0, 0.7, -12);
  part.box('#6e5032', 0.55, 1.1, 0.35, 0, 1.95, -12);
  part.box('#6e5032', 0.34, 0.34, 0.34, 0, 2.7, -12);
  part.box('#6e5032', 0.12, 0.65, 0.12, -0.32, 2.5, -12.1, { rz: 0.9 });
  houseRow(part, { x0: -25, x1: 25, z: -24, rng: k.rng });
  // Lampposts round the square; their cameras are drawn separately, because they move.
  const posts = [[-6, -4], [6, -4], [-8, -11], [8, -11], [-4, -17], [4, -17]];
  for (const [x, z] of posts) lamppost(part, x, z, { camera: false });
  root.add(part.finish());
  const cams = instanced(new THREE.BoxGeometry(0.3, 0.24, 0.52), '#2c2f33', posts.length);
  const reds = instanced(new THREE.BoxGeometry(0.09, 0.09, 0.04), '#ff3b2e', posts.length, { basic: true });
  root.add(cams, reds);

  // The crowd: people round the square, the nearest right beside you.
  const people = [];
  const spots = [[0.95, -1.35], [-1.6, -2.2], [2.4, -3.1], [-3.0, -5.2], [1.2, -6.4], [3.8, -7.4], [-1.0, -8.6], [-4.6, -9.3], [5.6, -9.8], [2.0, -10.5], [-2.6, -12.4], [4.4, -13.5], [-5.4, -14.4], [0.6, -15.6], [-6.6, -6.8], [6.8, -5.2]];
  for (let i = 0; i < spots.length; i++) {
    const [x, z] = spots[i];
    const look = i % 3 === 1 ? PEOPLE.child(i) : PEOPLE.adult(i * 2 + 1);
    const p = k.person({ ...look, bag: i % 4 === 1 ? '#5a5650' : undefined, scarf: i % 5 === 2 ? '#7a6f64' : undefined });
    p.group.position.set(x, 0, z);
    // Most of them half towards you, so you can see their faces when they tip up.
    p.group.rotation.y = Math.atan2(x, z) + (i === 0 ? 0.9 : (k.rng() - 0.5) * 1.1);
    const d = Math.hypot(x, z);
    people.push({ p, at: i === 0 ? 5.2 : 7.4 + d * 0.18 + k.rng() * 0.5 });
  }
  // Each camera picks somebody, then somebody else, sooner and sooner.
  const camState = posts.map(([x, z], i) => ({ x, z, yaw: i * 1.3, pitch: 0.45, target: i % people.length, next: 12 + k.rng(), outAt: 17 + i * 0.45 + k.rng() * 0.2, out: false }));
  const aimCam = (c, i, dt, t) => {
    const tg = people[c.target].p.group.position;
    const want = Math.atan2(-(tg.x - c.x), -(tg.z - c.z));
    const speed = c.out ? 0 : 2 + span(t, 12, 17) * 10;
    c.yaw += clampTurn(nearAngle(want, c.yaw) - c.yaw, speed * dt);
    c.pitch += ((c.out ? 1.1 : 0.45) - c.pitch) * Math.min(1, dt * (c.out ? 1.5 : 4)); // a dead camera hangs its head
    setInstance(cams, i, c.x, 3.8, c.z, c.yaw, -c.pitch);
    const fx = -Math.sin(c.yaw) * Math.cos(c.pitch) * 0.27;
    const fz = -Math.cos(c.yaw) * Math.cos(c.pitch) * 0.27;
    setInstance(reds, i, c.x + fx, 3.8 - Math.sin(c.pitch) * 0.27, c.z + fz, c.yaw, -c.pitch);
  };
  return {
    group: root,
    duration: 23,
    env: { bg: '#dfe3e6', hemi: ['#ffffff', '#d8cfc8', 2.2], sun: ['#fff4e0', 0.8, [5, 9, 4]] },
    look: { yaw: 0.45, pitch: 0.3 },
    steps: null,
    cam(t, o) {
      o.x = 0;
      o.z = 0;
      o.eye = 1.6;
      const up1 = span(t, 0.6, 3) * (1 - span(t, 3.6, 5));
      const toNeighbour = span(t, 3.6, 5) * (1 - span(t, 6.4, 7.6));
      const pan = span(t, 6.4, 11);
      const up2 = span(t, 11, 13) * (1 - span(t, 19.5, 21.5));
      // Up at a camera, across to the person beside you, slowly over the crowd, up at the posts.
      const crowdYaw = lerp(0.75, -0.45, pan) * span(t, 6.4, 7.6);
      o.yaw = up1 * -0.8 - toNeighbour * 0.62 + crowdYaw * (1 - up2) + up2 * 0.05;
      o.pitch = up1 * 0.7 - toNeighbour * 0.12 + up2 * 0.3 - 0.02;
    },
    update(t, dt, fx) {
      for (const { p, at } of people) p.setHeadPitch(-0.95 * span(t, at, at + 1.2));
      for (let i = 0; i < camState.length; i++) {
        const c = camState[i];
        if (!c.out && t >= c.next) {
          // The next person who looked up, or just the next one: it cannot settle.
          c.target = (c.target + 3 + i) % people.length;
          c.next = t + Math.max(0.12, 1.4 - span(t, 12, 17) * 1.3);
        }
        if (!c.out && t >= c.outAt) {
          c.out = true;
          setInstanceColour(reds, i, '#2a2020');
          fx.sound.click?.();
        }
        aimCam(c, i, dt, t);
      }
    },
  };
}

// --- WITHDRAWN: you turn back on a clean loop, and so do five others; the number moves ---------------
// Four pieces: your corridor (first person), the corridors side by side from above, the exit screen
// that cannot settle, and the crossing in the square at first light, where one stripe goes white.
const LANES = 6;
const LANE_W = 2.6;
const LANE_PITCH = 2.9;
const LANE_NEAR = 6; // the corridors run from here towards -Z
const LANE_FAR = -32; // the end wall, with the screen in it
const MINE = 2; // which corridor is yours
const laneX = (i) => (i - (LANES - 1) / 2) * LANE_PITCH;
// When each corridor's walker stops and turns round: yours first, then one through the wall,
// then another, then three at once, nearly.
const TURN_AT = [11.5, 9.6, 3.2, 6.6, 11.9, 11.2];
const LANE_START = [-3.0, 0.5, 2, -1.2, -4.6, 1.4];
const CUT_A = 5.2; // to the corridors from above
const CUT_B = 13.2; // to the screen
const CUT_C = 17.8; // to the crossing
const SQ_Z = 300; // the square is far from the corridors, so the crowd never draws both
const PAINT_FROM = 18.6; // the roller starts up the first stripe
const PAINT_TO = 25.6;

function drawExitScreen(g, w, h, step, blink) {
  const S = WITHDRAWN_SCREEN;
  g.fillStyle = '#07090a';
  g.fillRect(0, 0, w, h);
  g.font = `bold ${Math.round(h * 0.085)}px ui-monospace, Menlo, Consolas, monospace`;
  g.textBaseline = 'middle';
  const x = w * 0.07;
  const row = (i) => h * (0.28 + i * 0.2);
  g.fillStyle = '#d6e2dc';
  g.fillText(S.trial, x, row(0));
  const n = S.settling.length;
  let cursorAt = row(1);
  let cursorX = x;
  if (step >= 1) {
    const label = `${S.rate} `;
    g.fillText(label, x, row(1));
    cursorX = x + g.measureText(label).width;
    if (step >= 2) {
      const settled = step >= 2 + n;
      const value = settled ? S.settled : S.settling[step - 2];
      // Not sure of itself: amber while it moves, the usual phosphor once it has settled.
      g.fillStyle = settled ? '#d6e2dc' : step % 2 ? '#e8c27a' : '#b9c7c1';
      g.fillText(value, cursorX, row(1));
      cursorX += g.measureText(`${value} `).width;
      g.fillStyle = '#d6e2dc';
    }
    if (step >= 3 + n) {
      g.fillText(S.verdict, x, row(2));
      cursorAt = row(2);
      cursorX = x + g.measureText(`${S.verdict} `).width;
    }
  }
  if (blink) g.fillRect(cursorX, cursorAt - h * 0.045, h * 0.05, h * 0.09);
}

// Which part of the screen's story it is showing at time t (an integer, so it is redrawn only
// when that changes): 0 the trial alone, 1 + ERROR RATE, 2.. a number that will not settle,
// then the settled number, then the verdict.
const SETTLE = [14.2, 14.5, 14.8, 15.05, 15.3, 15.55, 15.8, 16.05, 16.35];
function screenStep(t) {
  if (t < 13.8) return 0;
  let step = 1;
  for (let i = 0; i < SETTLE.length; i++) if (t >= SETTLE[i]) step = 2 + i;
  if (t >= 16.75) step = 2 + SETTLE.length;
  if (t >= 17.2) step = 3 + SETTLE.length;
  return step;
}

function withdrawn(k) {
  const root = new THREE.Group();

  // The corridors: plain white, roofless so they can be seen from above, side by side.
  const halls = new THREE.Group();
  const hp = createPart('corridors');
  const len = LANE_NEAR - LANE_FAR;
  const midZ = (LANE_NEAR + LANE_FAR) / 2;
  const span6 = LANES * LANE_PITCH + 0.3;
  hp.box('#cfcdc7', span6 + 6, 0.1, len + 8, 0, -0.08, midZ); // between and round them, seen from above
  for (let i = 0; i < LANES; i++) {
    const x = laneX(i);
    hp.box('#eeebe5', LANE_W, 0.1, len, x, -0.05, midZ);
    for (let z = LANE_NEAR - 3.6; z > LANE_FAR; z -= 3.6) hp.box('#dcd8d0', LANE_W, 0.004, 0.03, x, 0.002, z); // tile seams
    hp.box('#d9d5cc', 0.02, 0.12, len, x - LANE_W / 2 + 0.01, 0.06, midZ);
    hp.box('#d9d5cc', 0.02, 0.12, len, x + LANE_W / 2 - 0.01, 0.06, midZ);
    if (i === MINE) continue; // yours is the real one, below
    hp.box('#22272a', 2.2, 1.3, 0.04, x, 1.55, LANE_FAR + 0.03, { basic: true }); // the same screen, seen from afar
    hp.box('#9fb0a8', 1.4, 0.06, 0.05, x - 0.2, 1.8, LANE_FAR + 0.06, { basic: true }); // a line of its text
  }
  for (let i = 0; i <= LANES; i++) hp.box('#f4f2ed', LANE_PITCH - LANE_W, 2.8, len, laneX(i) - LANE_PITCH / 2, 1.4, midZ); // the walls between
  hp.box('#f4f2ed', span6, 2.8, 0.1, 0, 1.4, LANE_FAR - 0.05);
  halls.add(hp.finish());
  // Your corridor has a ceiling and lights, for when you are inside it.
  const lid = createPart('lid');
  const mx = laneX(MINE);
  lid.box('#f6f5f1', LANE_W, 0.1, len, mx, 2.85, midZ);
  for (let z = LANE_NEAR - 1.8; z > LANE_FAR; z -= 3.6) lid.box('#fffdf4', 0.5, 0.04, 1.2, mx, 2.78, z, { basic: true });
  const ceiling = lid.finish();
  halls.add(ceiling);
  const screen = picture(2.2, 1.3, 512, (g, w, h) => drawExitScreen(g, w, h, 0, true));
  screen.position.set(mx, 1.55, LANE_FAR + 0.06);
  halls.add(screen);
  root.add(halls);

  // One walker in every corridor; yours is you.
  const walkers = [];
  for (let i = 0; i < LANES; i++) {
    const look = i === MINE ? YOU : { ...PEOPLE.adult(i * 6 + 1), band: true };
    const p = k.person(look);
    p.group.position.set(laneX(i), 0, LANE_START[i]);
    walkers.push({ p, z: LANE_START[i], turn: TURN_AT[i], speed: 1.0 + (i % 3) * 0.08 });
  }

  // The crossing in the square, at first light.
  const square = new THREE.Group();
  const sp = createPart('crossing');
  const Z = SQ_Z;
  sp.box('#e2c6bc', 80, 0.1, 60, 0, -0.06, Z + 14); // the square's tiles, this side
  sp.box('#e2c6bc', 80, 0.1, 40, 0, -0.06, Z - 24); // and the far side
  sp.box('#45474b', 80, 0.1, 8, 0, -0.04, Z); // the road
  sp.box('#b9b5ad', 80, 0.16, 0.25, 0, 0.0, Z + 4.1); // kerbs
  sp.box('#b9b5ad', 80, 0.16, 0.25, 0, 0.0, Z - 4.1);
  const STRIPES = 7;
  const HALF = 3.3; // half as wide as the crossing
  const stripeZ = (i) => Z + 3.1 - i * 1.0; // bars along the road, one behind the other for whoever crosses
  for (let i = 1; i < STRIPES; i++) sp.box('#b0563f', HALF * 2, 0.02, 0.45, 0, 0.012, stripeZ(i)); // the trial's colour
  sp.box('#b0563f', HALF * 2, 0.02, 0.45, 0, 0.011, stripeZ(0)); // the nearest one, under the white
  // The bronze man on his plinth, across the road, and the houses behind him.
  sp.box('#bdb8ae', 1.8, 1.4, 1.8, 3, 0.7, Z - 14);
  sp.box('#6e5032', 0.55, 1.1, 0.35, 3, 1.95, Z - 14);
  sp.box('#6e5032', 0.34, 0.34, 0.34, 3, 2.7, Z - 14);
  sp.box('#6e5032', 0.12, 0.65, 0.12, 2.68, 2.5, Z - 13.9, { rz: 0.9 });
  houseRow(sp, { x0: -30, x1: 30, z: Z - 24, rng: k.rng });
  for (const [x, z] of [[-6, Z + 4.8], [6, Z + 4.8], [-6, Z - 4.8], [6, Z - 4.8]]) lamppost(sp, x, z);
  // The cart's one tin, on the pavement, with its white lid.
  sp.cyl('#9a9c9a', 0.15, 0.15, 0.3, -4.5, 0, Z + 4.45, { sides: 12 });
  sp.cyl('#f4f3ee', 0.16, 0.16, 0.035, -4.5, 0.3, Z + 4.45, { sides: 12 });
  square.add(sp.finish());
  // The new white, growing along the nearest bar in front of the roller; the painter steps backwards.
  const white = movingBox('#f4f2ec', 1, 0.02, 0.47);
  white.position.set(-HALF, 0.016, stripeZ(0));
  white.scale.x = 0.001;
  square.add(white);
  root.add(square);

  const roller = k.person({ ...pick2(PEOPLE.adult(3)), ...PAINTER2 });
  roller.setCarry('roller');
  roller.group.position.set(-HALF + 0.8, 0, stripeZ(0));
  roller.group.rotation.y = Math.PI / 2; // facing back along the bar, at what is done
  const mate = k.person({ ...pick2(PEOPLE.adult(8)), ...PAINTER2 });
  mate.group.position.set(-5.0, 0, Z + 4.9);
  mate.group.rotation.y = -1.0; // half towards the stripe
  // A handful on the pavement, watching. Nobody says anything.
  const watchers = [];
  const spots = [[-5.4, 5.8, 0.35], [-4.0, 5.1, -0.25], [-1.3, 5.3, 0.2], [0.2, 5.6, 0.35], [1.6, 5.4, 0.5], [-0.6, 7.1, 0.3]];
  for (let i = 0; i < spots.length; i++) {
    const [x, z, ry] = spots[i];
    const look = i === 1 ? PEOPLE.child(5) : PEOPLE.adult(i * 5 + 2);
    const p = k.person({ ...look, scarf: i === 3 ? '#7a6f64' : undefined, bag: i === 4 ? '#5a5650' : undefined });
    p.group.position.set(x, 0, Z + z);
    p.group.rotation.y = ry;
    p.setHeadPitch(0.25);
    watchers.push(p);
  }
  const child = watchers[1];
  const looker = watchers[2];

  const ticks = cues(SETTLE);
  let shown = -1;
  return {
    group: root,
    duration: 27,
    env: { bg: '#f4f3ef', hemi: ['#ffffff', '#ece8e1', 2.6], sun: ['#fff6ea', 0.6, [2, 6, 3]] },
    look: { yaw: 0.4, pitch: 0.3 },
    steps: { soft: false },
    cam(t, o) {
      if (t < CUT_A) {
        // Walking a clean loop; stopping; turning round.
        o.x = mx;
        o.z = 2 - 1.2 * Math.min(t, 3) + 0.5 * span(t, 4.4, 5.2);
        o.eye = 1.6 + Math.abs(Math.sin(Math.min(t, 3) * 2.8)) * 0.02;
        o.yaw = Math.PI * span(t, 3.3, 4.7) - 0.03;
        o.pitch = -0.04;
      } else if (t < CUT_B) {
        // From above the near end, all six side by side, drifting slowly in.
        o.x = laneX(MINE) * 0.3 * (1 - span(t, 6, 12));
        o.z = lerp(4.5, 2.5, span(t, CUT_A, CUT_B));
        o.eye = lerp(12.5, 11.5, span(t, CUT_A, CUT_B));
        o.yaw = 0;
        o.pitch = -1.0;
      } else if (t < CUT_C) {
        o.x = mx;
        o.z = lerp(LANE_FAR + 3.4, LANE_FAR + 2.6, span(t, CUT_B, CUT_C));
        o.eye = 1.6;
        o.yaw = 0;
        o.pitch = 0.0;
      } else {
        // On the pavement, a little behind the watchers; at the end, up.
        o.x = -2.1;
        o.z = Z + 9.6;
        o.eye = 1.62;
        o.yaw = 0.05 - span(t, 21.5, 23.2) * 0.05;
        o.pitch = -0.2 + span(t, 24.6, 26.4) * 0.85;
      }
    },
    update(t, dt, fx) {
      // Cuts: white between the corridors, a slow dark into the morning.
      if (t < CUT_B + 1) fx.fade('#ffffff', Math.max(span(t, CUT_A - 0.5, CUT_A) * (1 - span(t, CUT_A, CUT_A + 0.6)), span(t, CUT_B - 0.5, CUT_B) * (1 - span(t, CUT_B, CUT_B + 0.6))));
      else fx.fade('#000000', span(t, CUT_C - 0.5, CUT_C) * (1 - span(t, CUT_C, CUT_C + 0.9)));
      const inHalls = t < CUT_C;
      halls.visible = inHalls;
      square.visible = !inHalls;
      roller.group.visible = mate.group.visible = !inHalls;
      for (const p of watchers) p.group.visible = !inHalls;
      ceiling.visible = t < CUT_A || t >= CUT_B;
      if (t < CUT_C && fx.once('hum')) fx.sound.setLayer?.('hum', 0.35);
      if (t >= CUT_C && fx.once('morning')) {
        fx.sound.setLayer?.('hum', 0);
        fx.sound.setLayer?.('wind', 0.3);
        fx.env({ bg: '#f2dcc4', hemi: ['#e6edf4', '#c9b6a4', 1.7], sun: ['#ffcf9a', 1.5, [-30, 8, -12]] });
      }

      // The walkers: down the corridor, stop, turn round, walk back the way they came.
      for (let i = 0; i < LANES; i++) {
        const w = walkers[i];
        const p = w.p;
        p.group.visible = inHalls && !(i === MINE && t < CUT_A);
        if (!inHalls) continue;
        const turnEnd = w.turn + 0.9;
        let z;
        let moving;
        if (t < w.turn) {
          z = w.z - w.speed * t;
          moving = 1;
        } else if (t < turnEnd) {
          z = w.z - w.speed * w.turn;
          moving = 0.25;
        } else {
          z = Math.min(LANE_NEAR - 0.8, w.z - w.speed * w.turn + 0.8 * (t - turnEnd));
          moving = z < LANE_NEAR - 0.8 ? 0.8 : 0;
        }
        p.group.position.z = z;
        p.group.rotation.y = Math.PI * span(t, w.turn, turnEnd);
        p.setWalk(t * 3.4 + i, moving);
        // A look over the shoulder first, as if checking that nothing was wrong.
        p.setHeadYaw(0.6 * span(t, w.turn - 0.6, w.turn) * (1 - span(t, w.turn + 0.2, turnEnd)));
      }

      // The screen: redrawn only when what it says changes.
      const step = screenStep(t);
      const blink = step < 2 + SETTLE.length && Math.floor(t * 2.2) % 2 === 0;
      const key = step * 2 + (blink ? 1 : 0);
      if (key !== shown) {
        shown = key;
        screen.userData.redraw((g, w, h) => drawExitScreen(g, w, h, step, blink));
      }
      if (ticks(t) && t > CUT_B) fx.sound.click?.();

      // The square: one stripe rolled white, slowly, while people watch.
      if (!inHalls) {
        const k2 = clamp01((t - PAINT_FROM) / (PAINT_TO - PAINT_FROM));
        const front = lerp(-HALF, HALF, k2); // the roller's head
        roller.setWork(0.5 + 0.5 * Math.sin(t * 2.6));
        const reach = roller.workReach;
        roller.group.position.set(front + reach, 0, stripeZ(0));
        roller.setWalk(t * -2.6, k2 > 0 && k2 < 1 ? 0.3 : 0);
        roller.setHeadPitch(0.35);
        const lenW = Math.max(0.001, front + HALF);
        white.scale.x = lenW;
        white.position.x = -HALF + lenW / 2;
        mate.setHeadYaw(span(t, 20.6, 21.2) * -0.5 * (1 - span(t, 22.5, 23.5)));
        // The child points at the white; one of them looks up; then you do.
        if (t > 21.8) child.setArmRaise('R', 1.35 * span(t, 21.8, 22.4) * (1 - span(t, 24.5, 25.2)), 0.15);
        child.setHeadPitch(0.25 - span(t, 22.6, 23.4) * 0.5);
        looker.setHeadPitch(0.25 - span(t, 23.6, 24.6) * 1.15);
      }
    },
  };
}

const PAINTER2 = { coat: '#e9e7e1', pants: '#dcdad3', hat: '#f2f0ea', band: true, paint: '#f4f2ec' };
const pick2 = (o) => ({ height: o.height, skin: o.skin, hair: o.hair, hairStyle: o.hairStyle, pants: o.pants });

function clampTurn(d, most) {
  return Math.max(-most, Math.min(most, d));
}

export const SETS_TWO = { bus, driver, lost, observer, doors, under, lookup, withdrawn };
