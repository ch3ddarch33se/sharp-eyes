import * as THREE from 'three';
import { PEOPLE } from './people.js';
import { FRONT_DOOR_COLOR } from './homeSet.js';
import {
  createPart,
  movingBox,
  picture,
  instanced,
  setInstance,
  setInstanceColour,
  hallway,
  houseRow,
  lamppost,
  nearest,
  lerp,
  span,
  clamp01,
  cues,
} from './endingKit.js';
import { SETS_TWO } from './endingSets2.js';
import { SETS_HALL } from './endingSets3.js';

// The little worlds the endings happen in, one builder per ending id. src/scenes/endings.js
// plays them. A builder is handed `k`:
//   k.person(opts)   a person from the shared crowd (taken back when the set is freed)
//   k.rng()          0..1, the same every time for the same ending
//   k.facts          { weekday, day, clock, credits, allies, informed, laps }, any may be missing
// and returns a set:
//   group            everything static or moving that belongs to it
//   duration         seconds until the card
//   env              { bg, hemi: [sky, ground, intensity], sun: [colour, intensity, [x, y, z]] }
//   look             { yaw, pitch }: how far the player may look away from where the scene
//                    points the eyes, or null: the head cannot turn at all
//   steps            footstep options while the camera travels, or null for silence
//   cam(t, o)        where the eyes are at time t: o.x, o.z, o.eye, o.yaw, o.pitch
//   update(t, dt, fx) everything that moves. fx: { sound, once(key), fade(colour, a), env(e) }
//
// Nobody is hurt on screen. Every set is under about 20 meshes plus the crowd's few.

export const PLAYER_LOOK = {
  // The player as other people see them: a teenager in a blue-grey jacket.
  height: 1.66,
  coat: '#5f7489',
  pants: '#383c42',
  hair: '#3f3129',
  skin: '#c4ab99',
  shoes: '#2b2d30',
  band: true,
};

const TAU = Math.PI * 2;
const PAINTER = { coat: '#e9e7e1', pants: '#dcdad3', hat: '#f2f0ea', band: true };

// --- RELIEVED OF DUTY: you keep walking the hallway; everybody checks your face -------------------
function walker(k) {
  const root = new THREE.Group();
  const hall = hallway({ length: 90, tile: '#eec4ba' });
  root.add(hall.group);
  const SPEED = 1.25;
  const people = [];
  for (let i = 0; i < 7; i++) {
    const p = k.person({ ...PEOPLE.adult(i * 5 + 2), face: 'eyes' });
    p.group.rotation.y = Math.PI; // walking towards you
    people.push({ p, x: i % 2 ? 0.72 : -0.72, z: -9 - i * 4.2, phase: i * 1.7, speed: 1.05 + k.rng() * 0.3 });
  }
  let camZ = 0;
  return {
    group: root,
    duration: 19,
    env: { bg: '#f4f3ef', hemi: ['#ffffff', '#efe4de', 2.3], sun: ['#fff6ea', 0.5, [2, 6, 3]] },
    look: { yaw: 0.45, pitch: 0.3 },
    steps: { soft: false },
    cam(t, o) {
      camZ = -SPEED * t;
      o.x = 0;
      o.z = camZ;
      o.eye = 1.6 + Math.abs(Math.sin(t * 2.8)) * 0.025;
      o.yaw = 0;
      o.pitch = -0.03;
    },
    update(t, dt, fx) {
      if (t > 2 && fx.once('ding')) fx.sound.chime?.();
      for (const w of people) {
        w.z += w.speed * dt;
        if (w.z > camZ + 2.5) w.z -= 7 * 4.2; // round again, far ahead
        w.phase += dt * w.speed * 4.4;
        w.p.group.position.set(w.x, 0, w.z);
        w.p.setWalk(w.phase, 1);
        // Their eyes find your face as they pass, and stay on it a moment too long.
        const ahead = camZ - w.z;
        w.p.setHeadYaw(Math.atan2(0 - w.x, ahead) * (ahead > -0.2 ? 1 : 0.6));
        w.p.setHeadPitch(-0.05);
      }
    },
  };
}

// --- THE LONG WAY: the lights go out towards you; then a chair, a screen, a counter ---------------
function drawLapScreen(g, w, h, lap, walk) {
  g.fillStyle = '#0d0f10';
  g.fillRect(0, 0, w, h);
  // The hallway seen from behind somebody walking it.
  const cx = w / 2;
  const vy = h * 0.42;
  g.fillStyle = '#d9d6cf';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(cx - 40, vy - 30);
  g.lineTo(cx - 40, vy + 30);
  g.lineTo(0, h);
  g.fill();
  g.beginPath();
  g.moveTo(w, 0);
  g.lineTo(cx + 40, vy - 30);
  g.lineTo(cx + 40, vy + 30);
  g.lineTo(w, h);
  g.fill();
  g.fillStyle = '#e8c2b9';
  g.beginPath();
  g.moveTo(0, h);
  g.lineTo(cx - 40, vy + 30);
  g.lineTo(cx + 40, vy + 30);
  g.lineTo(w, h);
  g.fill();
  g.fillStyle = '#f2f1ec';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(cx - 40, vy - 30);
  g.lineTo(cx + 40, vy - 30);
  g.lineTo(w, 0);
  g.fill();
  g.fillStyle = '#b9b5ad';
  g.fillRect(cx - 40, vy - 30, 80, 60);
  // A small figure in a blue-grey jacket, walking away, bobbing.
  const bob = Math.abs(Math.sin(walk)) * 4;
  g.fillStyle = '#5f7489';
  g.fillRect(cx - 14, h * 0.55 - bob, 28, 46);
  g.fillStyle = '#3f3129';
  g.beginPath();
  g.arc(cx, h * 0.55 - 12 - bob, 12, 0, TAU);
  g.fill();
  g.fillStyle = '#383c42';
  g.fillRect(cx - 12, h * 0.55 + 46 - bob, 10, 34 + Math.sin(walk) * 6);
  g.fillRect(cx + 2, h * 0.55 + 46 - bob, 10, 34 - Math.sin(walk) * 6);
  // The counter, the only thing on screen that changes much.
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(w - 230, 16, 214, 64);
  g.fillStyle = '#f2efe6';
  g.font = "bold 44px ui-monospace, Menlo, Consolas, monospace";
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.fillText(`LAP ${lap}`, w - 30, 49);
}

function forfeit(k) {
  const root = new THREE.Group();
  const hall = hallway({ length: 44, tile: '#eec4ba' });
  root.add(hall.group);
  const n = hall.lightZ.length;
  // Each light's moment: the far end first, the one above you last.
  const offAt = hall.lightZ.map((z, i) => 2.4 + ((n - 1 - i) / Math.max(1, n - 1)) * 5);
  const off = new Array(n).fill(false);

  // The other room, far away from the hallway: dark, a chair, a screen.
  const ROOM_X = 120;
  const room = new THREE.Group();
  const part = createPart('chairRoom');
  part.box('#16181a', 5, 0.1, 5, ROOM_X, -0.05, 0);
  part.box('#1c1e21', 5, 2.6, 0.1, ROOM_X, 1.3, -2.5);
  part.box('#1c1e21', 0.1, 2.6, 5, ROOM_X - 2.5, 1.3, 0);
  part.box('#1c1e21', 0.1, 2.6, 5, ROOM_X + 2.5, 1.3, 0);
  part.box('#2a2c2f', 0.12, 0.08, 0.6, ROOM_X - 0.32, 0.72, 0.15); // the chair's arms, under your hands
  part.box('#2a2c2f', 0.12, 0.08, 0.6, ROOM_X + 0.32, 0.72, 0.15);
  part.box('#111214', 2.3, 1.4, 0.08, ROOM_X, 1.25, -1.9); // the screen's frame
  part.box('#111214', 0.08, 1.0, 0.08, ROOM_X, 0.5, -1.95);
  room.add(part.finish());
  const screen = picture(2.1, 1.18, 512, (g, w, h) => drawLapScreen(g, w, h, 1, 0));
  screen.position.set(ROOM_X, 1.25, -1.85);
  room.add(screen);
  room.visible = false;
  root.add(room);
  let lap = 1;
  let drawnAt = -1;

  const LIT = 2.3;
  const dimming = { bg: '#f4f3ef', hemi: ['#ffffff', '#efe4de', LIT], sun: ['#fff6ea', 0.5, [2, 6, 3]] }; // changed in place
  return {
    group: root,
    duration: 22,
    env: { bg: '#f4f3ef', hemi: ['#ffffff', '#efe4de', LIT], sun: ['#fff6ea', 0.5, [2, 6, 3]] },
    look: null,
    steps: null,
    cam(t, o) {
      const inRoom = t >= 8.6;
      o.x = inRoom ? ROOM_X : 0;
      o.z = inRoom ? lerp(0.3, 0.05, span(t, 9, 22)) : 0;
      o.eye = inRoom ? 1.15 : 1.6;
      o.yaw = 0;
      o.pitch = inRoom ? -0.04 : -0.02;
    },
    update(t, dt, fx) {
      let on = 0;
      for (let i = 0; i < n; i++) {
        if (!off[i] && t >= offAt[i]) {
          off[i] = true;
          setInstanceColour(hall.lights, i, '#3b3b3a');
          fx.sound.click?.();
        }
        if (!off[i]) on += 1;
      }
      const lit = on / n;
      const inRoom = t >= 8.6;
      if (!inRoom) {
        dimming.bg = lit ? '#f4f3ef' : '#050505';
        dimming.hemi[2] = 0.04 + LIT * lit;
        dimming.sun[1] = 0.5 * lit;
        fx.env(dimming);
        fx.fade('#000', span(t, 7.4, 8.3));
      } else {
        if (fx.once('room')) {
          room.visible = true;
          hall.group.visible = false;
          fx.env({ bg: '#050506', hemi: ['#8a94a0', '#0c0d0e', 0.35], sun: ['#c9d4e0', 0.25, [0, 3, 2]] });
          fx.sound.whirr?.();
        }
        fx.fade('#000', 1 - span(t, 8.6, 9.6));
        // One lap, then faster, then faster still: 800 by the end.
        const k3 = clamp01((t - 9.5) / 11);
        const want = 1 + Math.floor(799 * k3 * k3 * k3);
        if (want !== lap || t - drawnAt > 0.12) {
          if (t - drawnAt >= 0.05) {
            if (want > lap && want - lap < 4) fx.sound.blip?.();
            lap = want;
            drawnAt = t;
            screen.userData.redraw((g, w, h) => drawLapScreen(g, w, h, lap, t * (2 + k3 * 30)));
          }
        }
      }
    },
  };
}

// --- LEFT STANDING: the painters work along the walls, politely, round you --------------------------
function slow(k) {
  const root = new THREE.Group();
  const hall = hallway({ length: 44, tile: '#f1d3cc' });
  root.add(hall.group);
  const FRESH = '#e7b2a6';
  const wallL = movingBox('#efcdc4', 0.02, 2.6, 1);
  const wallR = movingBox('#efcdc4', 0.02, 2.6, 1);
  wallL.position.set(-1.49, 1.3, 0);
  wallR.position.set(1.49, 1.3, 0);
  const floor = movingBox(FRESH, 2.96, 0.006, 1);
  floor.position.y = 0.004;
  const feet = movingBox('#f1d3cc', 0.62, 0.006, 0.5); // the patch you are standing on
  feet.position.set(0, 0.008, -0.12);
  feet.visible = false;
  const shoes = createPart('shoes');
  shoes.box('#2b2d30', 0.11, 0.08, 0.27, -0.1, 0.04, -0.18);
  shoes.box('#2b2d30', 0.11, 0.08, 0.27, 0.1, 0.04, -0.16);
  root.add(wallL, wallR, floor, feet, shoes.finish());
  const L = k.person({ ...PAINTER, ...pick(PEOPLE.adult(3)), coat: PAINTER.coat });
  const R = k.person({ ...PAINTER, ...pick(PEOPLE.adult(8)), coat: PAINTER.coat });
  const F = k.person({ ...PAINTER, ...pick(PEOPLE.adult(13)), coat: PAINTER.coat });
  for (const p of [L, R]) p.setCarry('rollerUp'); // these two paint the walls
  F.setCarry('rollerUp');
  L.group.rotation.y = Math.PI / 2; // facing their wall
  R.group.rotation.y = -Math.PI / 2;
  F.group.rotation.y = Math.PI; // walking towards you, painting the floor behind
  const START = -14;
  const strip = (mesh, from, to) => {
    const len = Math.max(0.001, to - from);
    mesh.scale.z = len;
    mesh.position.z = from + len / 2;
  };
  return {
    group: root,
    duration: 19,
    env: { bg: '#f4f3ef', hemi: ['#ffffff', '#efe4de', 2.3], sun: ['#fff6ea', 0.5, [2, 6, 3]] },
    look: { yaw: 0.9, pitch: 0.4 },
    steps: null,
    cam(t, o) {
      o.x = 0;
      o.z = 0.12;
      o.eye = 1.6;
      o.yaw = 0;
      o.pitch = lerp(-0.04, -1.3, span(t, 14.8, 16.8)); // at the end, down to your shoes
    },
    update(t, dt) {
      const lz = lerp(START, 3.5, clamp01((t - 0.5) / 16));
      const rz = lerp(START - 2, 2.5, clamp01((t - 1) / 16));
      L.group.position.set(-0.95, 0, lz);
      R.group.position.set(0.95, 0, rz);
      strip(wallL, START, lz);
      strip(wallR, START - 2, rz);
      L.group.position.y = Math.sin(t * 3) * 0.015;
      R.group.position.y = Math.sin(t * 3 + 1.3) * 0.015;
      L.setWalk(t * 2.2, 0.35);
      R.setWalk(t * 2.2 + 1, 0.35);
      // The floor painter: up to you, a pause, a polite step aside, and on past.
      let fz;
      let fx = 0;
      if (t < 1) fz = -12;
      else if (t < 8) fz = lerp(-12, -1.0, (t - 1) / 7);
      else if (t < 10.5) {
        fz = -1.0;
        fx = lerp(0, 0.85, span(t, 9, 10.5));
      } else {
        fz = lerp(-1.0, 3.6, clamp01((t - 10.5) / 3.5));
        fx = 0.85;
      }
      F.group.position.set(fx, 0, fz);
      const walking = t < 8 || t > 10.5;
      F.setWalk(t * 3.6, walking ? 0.6 : 0);
      F.setHeadPitch(t > 4 && t < 10.5 ? -0.12 : 0.25);
      F.setHeadYaw(t > 9 && t < 12 ? 0.5 : 0);
      strip(floor, -12.2, fz - 0.35);
      feet.visible = fz - 0.35 > 0.13;
    },
  };
}

// Only the looks of a preset, without its coat or band.
function pick(o) {
  return { height: o.height, skin: o.skin, hair: o.hair, hairStyle: o.hairStyle, pants: o.pants };
}

// --- RESTED: a white room, a painted window, one question; then your lovely street ------------------
function drawPaintedWeather(g, w, h) {
  g.fillStyle = '#7fb6e6';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#9cc77a';
  g.beginPath();
  g.ellipse(w * 0.3, h * 1.05, w * 0.6, h * 0.32, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#86b866';
  g.beginPath();
  g.ellipse(w * 0.85, h * 1.08, w * 0.5, h * 0.3, 0, 0, TAU);
  g.fill();
  // The sun, with a face that is only a smile.
  g.fillStyle = '#f6d55c';
  g.beginPath();
  g.arc(w * 0.76, h * 0.26, h * 0.12, 0, TAU);
  g.fill();
  g.strokeStyle = '#f6d55c';
  g.lineWidth = 6;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    g.beginPath();
    g.moveTo(w * 0.76 + Math.cos(a) * h * 0.16, h * 0.26 + Math.sin(a) * h * 0.16);
    g.lineTo(w * 0.76 + Math.cos(a) * h * 0.22, h * 0.26 + Math.sin(a) * h * 0.22);
    g.stroke();
  }
  g.strokeStyle = '#9a7b2a';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(w * 0.76, h * 0.27, h * 0.06, 0.2, Math.PI - 0.2);
  g.stroke();
  g.fillStyle = '#ffffff';
  for (const [x, y, s] of [[0.22, 0.22, 1], [0.45, 0.14, 0.7]]) {
    for (const [dx, dy, r] of [[0, 0, 0.07], [0.06, -0.03, 0.08], [0.12, 0, 0.065]]) {
      g.beginPath();
      g.arc(w * (x + dx * s), h * (y + dy * s), h * r * s, 0, TAU);
      g.fill();
    }
  }
  // A brush mark at the edge, where the paint ran out.
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillRect(w * 0.02, h * 0.62, w * 0.05, h * 0.03);
}

function centre(k) {
  const root = new THREE.Group();
  const part = createPart('whiteRoom');
  part.box('#efeee9', 4, 0.1, 4, 0, -0.05, 0);
  part.box('#fbfaf7', 4, 0.1, 4, 0, 2.75, 0);
  part.box('#f7f6f2', 4, 2.7, 0.1, 0, 1.35, -2);
  part.box('#f7f6f2', 4, 2.7, 0.1, 0, 1.35, 2);
  part.box('#f7f6f2', 0.1, 2.7, 4, -2, 1.35, 0);
  part.box('#f7f6f2', 0.1, 2.7, 4, 2, 1.35, 0);
  part.box('#e4e2dc', 1.5, 0.08, 0.1, 0, 0.83, -1.92); // the window frame
  part.box('#e4e2dc', 1.5, 0.08, 0.1, 0, 1.97, -1.92);
  part.box('#e4e2dc', 0.08, 1.2, 0.1, -0.71, 1.4, -1.92);
  part.box('#e4e2dc', 0.08, 1.2, 0.1, 0.71, 1.4, -1.92);
  part.box('#e4e2dc', 0.04, 1.1, 0.06, 0, 1.4, -1.9);
  part.box('#e9e7e2', 0.5, 0.42, 0.5, 0, 0.21, -0.6); // a small table, nothing on it
  part.box('#d9d7d1', 0.42, 0.04, 0.42, 0, 0.44, -0.6);
  const weather = picture(1.34, 1.06, 512, drawPaintedWeather, { basic: true });
  weather.position.set(0, 1.4, -1.94);
  const speaker = movingBox('#cfcdc7', 0.16, 0.16, 0.03, { basic: true });
  speaker.position.set(0, 2.35, -1.94);
  const white = new THREE.Group();
  white.add(part.finish(), weather, speaker);
  root.add(white);

  // The street, much later, and lovely.
  const SX = 200;
  const street = new THREE.Group();
  const sp = createPart('lovelyStreet');
  sp.box('#d8d6cf', 60, 0.1, 30, SX, -0.05, -4);
  sp.box('#e9b6aa', 60, 0.02, 3, SX, 0.01, -6.6); // the pavement tiles, freshly painted
  const homeX = nearest(houseRow(sp, { x0: SX - 30, x1: SX + 30, z: -8, rng: k.rng }), SX);
  for (const [x, c] of [[-4, '#e6739a'], [-3.4, '#f2c94c'], [3.4, '#e6739a'], [4, '#9b7fd1'], [-9, '#f2c94c'], [9, '#e6739a']]) {
    sp.box('#5f8a4e', 0.5, 0.3, 0.5, SX + x, 0.15, -7.5);
    sp.box(c, 0.42, 0.14, 0.42, SX + x, 0.36, -7.5); // flowers, all open at once
  }
  lamppost(sp, SX - 6, -5.2);
  lamppost(sp, SX + 6, -5.2);
  street.add(sp.finish());
  const blue = movingBox(FRONT_DOOR_COLOR, 1.0, 2.1, 0.08);
  blue.position.set(homeX, 1.05, -7.94); // the house nearest the middle is yours
  street.add(blue);
  street.visible = false;
  root.add(street);
  const mom = k.person({ height: 1.68, coat: '#8a6f62', pants: '#4b4a4d', hair: '#4a3a30', skin: '#c9ad98', band: true });
  const neighbour = k.person({ ...PEOPLE.adult(4) });
  mom.group.visible = false;
  neighbour.group.visible = false;
  mom.group.rotation.y = Math.PI;
  neighbour.group.rotation.y = Math.PI * 0.8;
  mom.group.position.set(homeX + 0.9, 0, -7.3);
  neighbour.group.position.set(SX - 4.2, 0, -4.5);

  const voiceAt = [1, 5.5, 10, 14.3];
  const voiceCue = cues(voiceAt);
  return {
    group: root,
    duration: 23,
    env: { bg: '#ffffff', hemi: ['#ffffff', '#f3f1ec', 2.5], sun: ['#ffffff', 0.4, [1, 4, 2]] },
    look: { yaw: 0.7, pitch: 0.4 },
    steps: null,
    cam(t, o) {
      const out = t >= 16;
      o.x = out ? SX : 0;
      o.z = out ? 0 : 1.2;
      o.eye = out ? 1.6 : 1.2;
      o.yaw = out ? lerp(0.12, 0, span(t, 16, 19)) + Math.atan2(SX - homeX, 8) : 0;
      o.pitch = out ? 0.02 : 0.05;
    },
    update(t, dt, fx) {
      // The little grille glows while the voice speaks.
      let speaking = 0;
      for (const a of voiceAt) if (t >= a && t < a + 1.6) speaking = 1;
      speaker.material.color.set(speaking ? '#f4f2e8' : '#cfcdc7');
      if (voiceCue(t)) fx.sound.blip?.();
      fx.fade('#ffffff', t < 16 ? span(t, 15, 16) : 1 - span(t, 16, 17.4));
      if (t >= 16 && fx.once('street')) {
        white.visible = false;
        street.visible = true;
        mom.group.visible = true;
        neighbour.group.visible = true;
        fx.env({ bg: '#cfe6f7', hemi: ['#fffaf0', '#e9e1cf', 3.1], sun: ['#fff1d6', 1.2, [-4, 8, 6]] });
      }
      if (t >= 16) {
        const wave = Math.sin(t * 6) * 0.35;
        mom.setArmRaise('R', 2.5, 0.4 + wave);
        neighbour.setArmRaise('L', 2.5, 0.4 - wave);
        mom.setHeadPitch(-0.05);
      }
    },
  };
}

// --- NO FIXED ADDRESS: the bench at night, your box, and the blue door painted grey ----------------
function evicted(k) {
  const root = new THREE.Group();
  const part = createPart('nightSquare');
  part.box('#5b5a57', 60, 0.1, 40, 0, -0.05, -6);
  part.box('#2a2b2d', 60, 0.02, 6, 0, 0.01, -6); // the road
  part.box('#e6e6e0', 1.2, 0.022, 0.14, -6, 0.012, -6);
  part.box('#e6e6e0', 1.2, 0.022, 0.14, 0, 0.012, -6);
  part.box('#e6e6e0', 1.2, 0.022, 0.14, 6, 0.012, -6);
  const fronts = houseRow(part, { x0: -30, x1: 30, z: -11, rng: k.rng, wall: '#bfc2c6', door: () => '#6b6f74' });
  const doorX = nearest(fronts, 0);
  // The bench and your box on it.
  part.box('#8a857b', 1.9, 0.06, 0.5, 0, 0.45, 0.3);
  part.box('#8a857b', 1.9, 0.4, 0.06, 0, 0.75, 0.55);
  part.box('#5c5a55', 0.08, 0.45, 0.45, -0.85, 0.22, 0.3);
  part.box('#5c5a55', 0.08, 0.45, 0.45, 0.85, 0.22, 0.3);
  part.box('#a68b63', 0.46, 0.34, 0.38, 0.6, 0.65, 0.3);
  part.box('#b59a72', 0.46, 0.02, 0.2, 0.6, 0.83, 0.2, { rx: -0.6 });
  part.box('#5f7489', 0.18, 0.08, 0.2, 0.55, 0.85, 0.32); // a sleeve of your jacket sticking out
  part.box('#e8e3d4', 0.12, 0.16, 0.02, 0.68, 0.88, 0.3); // the fridge note, kept
  lamppost(part, -3.4, 1.4, { light: '#ffe7b0' }); // behind you
  lamppost(part, doorX + 3.2, -9.4, { light: '#ffe7b0' }); // over the road, by the door
  const group = part.finish();
  root.add(group);
  // A couple of lit windows over the road.
  const lit = createPart('windows');
  const far = fronts.filter((x) => Math.abs(x - doorX) > 4);
  lit.box('#f3d38e', 1.0, 1.0, 0.06, (far[1] ?? -8) - 1.6, 4.2, -10.94, { basic: true });
  lit.box('#f3d38e', 1.0, 1.0, 0.06, (far[far.length - 2] ?? 8) + 1.6, 4.2, -10.94, { basic: true });
  root.add(lit.finish());
  const blue = movingBox(FRONT_DOOR_COLOR, 1.0, 2.1, 0.06);
  blue.position.set(doorX, 1.05, -10.92);
  const grey = movingBox('#6b6f74', 1.0, 2.1, 0.06);
  grey.position.set(doorX, 1.05, -10.9);
  grey.scale.y = 0.001;
  root.add(blue, grey);
  const painter = k.person({ ...PAINTER, ...pick(PEOPLE.adult(6)), coat: '#cfcdc6' });
  painter.setCarry('rollerUp');
  painter.group.position.set(doorX - 0.8, 0, -10.3);
  painter.group.rotation.y = -0.7; // beside the door, so you can watch it change
  const doorYaw = Math.atan2(-(doorX + 0.1), 11.2); // from the bench to the door
  return {
    group: root,
    duration: 19,
    env: { bg: '#0b0e14', hemi: ['#4a5878', '#14161a', 1.3], sun: ['#ffe2a8', 1.5, [1, 5, 7]] },
    look: { yaw: 1.0, pitch: 0.45 },
    steps: null,
    cam(t, o) {
      o.x = -0.1;
      o.z = 0.3;
      o.eye = 1.15;
      // A look at the box beside you, then back across the road.
      o.yaw = doorYaw + (-0.75 - doorYaw) * span(t, 5, 7) * (1 - span(t, 9.5, 11.5));
      o.pitch = lerp(-0.02, -0.45, span(t, 5, 7)) * (1 - span(t, 9.5, 11.5));
    },
    update(t, dt, fx) {
      if (fx.once('wind')) fx.sound.setLayer?.('wind', 0.25);
      const k2 = span(t, 9.5, 17.5);
      grey.scale.y = Math.max(0.001, k2);
      grey.position.y = 2.1 - (2.1 * Math.max(0.001, k2)) / 2; // from the top down
      painter.group.position.y = Math.sin(t * 4) * 0.02;
      painter.setWalk(t * 2, t > 9.5 && t < 17.5 ? 0.25 : 0);
    },
  };
}

// --- HOUSEHOLD UNDER REVIEW: home, emptied; the kettle still warm --------------------------------
function curtains(k) {
  const root = new THREE.Group();
  const part = createPart('emptyHome');
  const W = '#ecebe6';
  const F = '#b9ad9c';
  // Front room (z 2.5 .. -2.5) and kitchen (z -2.5 .. -7), a doorway between.
  part.box(F, 5, 0.1, 9.5, 0, -0.05, -2.25);
  part.box('#f4f3ef', 5, 0.1, 9.5, 0, 2.55, -2.25);
  part.box(W, 0.1, 2.5, 9.5, -2.5, 1.25, -2.25);
  part.box(W, 0.1, 2.5, 9.5, 2.5, 1.25, -2.25);
  part.box(W, 5, 2.5, 0.1, 0, 1.25, 2.5);
  part.box(W, 5, 2.5, 0.1, 0, 1.25, -7);
  part.box(W, 1.8, 2.5, 0.1, -1.6, 1.25, -2.5); // the wall between, with a doorway
  part.box(W, 1.8, 2.5, 0.1, 1.6, 1.25, -2.5);
  part.box(W, 1.4, 0.4, 0.1, 0, 2.3, -2.5);
  // Where things were: paler squares on the walls and floor.
  part.box('#f7f6f2', 0.02, 0.7, 0.9, 2.44, 1.55, 0.6);
  part.box('#f7f6f2', 0.02, 0.5, 0.5, 2.44, 1.6, -1.2);
  part.box('#c9bfb0', 2.2, 0.004, 1.5, 0.3, 0.002, 0.2); // the rug
  part.box('#f7f6f2', 0.5, 0.5, 0.02, -1.6, 1.9, -2.44); // the clock
  part.box(FRONT_DOOR_COLOR, 0.06, 2.1, 1.0, 2.45, 1.05, 1.9); // the front door, blue on this side too
  // Windows on the left wall, bare, the curtain rails still up.
  for (const z of [0.4, -5]) {
    part.box('#cfd8de', 0.04, 1.1, 1.3, -2.46, 1.45, z, { basic: true });
    part.box('#dcdad4', 0.06, 0.06, 1.5, -2.43, 2.0, z);
    part.box('#8e9297', 0.05, 0.03, 1.7, -2.4, 2.18, z);
    for (const dz of [-0.75, -0.45, 0.45, 0.75]) part.box('#8e9297', 0.03, 0.05, 0.03, -2.4, 2.15, z + dz); // rings
  }
  // The kitchen: a counter, and nothing on it but the kettle.
  part.box('#d8d4cc', 0.6, 0.9, 3, 2.18, 0.45, -5.3);
  part.box('#c7c2b8', 0.64, 0.04, 3.04, 2.16, 0.92, -5.3);
  part.box('#f7f6f2', 0.02, 0.5, 0.7, 2.47, 1.6, -4.4); // where the fridge note was
  part.cyl('#c9cdd1', 0.1, 0.12, 0.2, 2.0, 0.94, -5.7, { sides: 14 });
  part.box('#c9cdd1', 0.12, 0.03, 0.03, 1.86, 1.08, -5.7, { rz: -0.6 }); // spout
  part.box('#2c2f33', 0.03, 0.14, 0.03, 2.13, 1.06, -5.7);
  part.box('#2c2f33', 0.03, 0.03, 0.1, 2.13, 1.14, -5.7);
  root.add(part.finish());
  // Steam: a few pale puffs going up and away.
  const STEAM = 6;
  const steam = instanced(new THREE.BoxGeometry(0.05, 0.05, 0.05), '#ffffff', STEAM, { basic: true });
  steam.material.transparent = true;
  steam.material.opacity = 0.55;
  steam.material.depthWrite = false;
  root.add(steam);

  return {
    group: root,
    duration: 18,
    env: { bg: '#cfd8de', hemi: ['#f4f6f8', '#b9ad9c', 2.0], sun: ['#e8eef4', 0.6, [-6, 4, -1]] },
    look: { yaw: 0.5, pitch: 0.3 },
    steps: { echo: true },
    cam(t, o) {
      o.x = lerp(1.6, 0.3, span(t, 2.5, 5));
      o.z = lerp(1.6, -4.6, span(t, 3, 12));
      o.eye = 1.6;
      // Round to the window on the left, then to the kettle on the right.
      const toWindow = span(t, 2.8, 5) * (1 - span(t, 6.5, 8.5));
      const toWindow2 = span(t, 8.5, 10) * (1 - span(t, 11.2, 12.5));
      const toKettle = span(t, 12, 14);
      o.yaw = toWindow * 0.9 + toWindow2 * 1.0 - toKettle * 1.05 + (t < 2.5 ? 0.5 * (1 - span(t, 1.5, 2.8)) : 0);
      o.pitch = -0.04 - toKettle * 0.32;
    },
    update(t, dt, fx) {
      if (t > 0.4 && fx.once('door')) fx.sound.doorShut?.();
      if (t > 13.5 && fx.once('tick')) fx.sound.click?.();
      for (let i = 0; i < STEAM; i++) {
        const life = ((t * 0.5 + i / STEAM) % 1 + 1) % 1;
        const s = 1 + life * 2.5;
        setInstance(steam, i, 1.84 - life * 0.08, 1.12 + life * 0.6, -5.7 + Math.sin(i * 2.1 + t) * 0.04, 0, 0, s * (1 - life));
      }
    },
  };
}

const SETS_ONE = { walker, forfeit, slow, centre, evicted, curtains };
export const ENDING_SETS = { ...SETS_ONE, ...SETS_TWO, ...SETS_HALL };

// Build the set for one ending, or null for an id that has none.
export function buildEndingSet(id, k) {
  const make = Object.prototype.hasOwnProperty.call(ENDING_SETS, id) ? ENDING_SETS[id] : null;
  return make ? make(k) : null;
}
