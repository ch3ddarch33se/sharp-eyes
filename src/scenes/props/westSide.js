import * as THREE from 'three';
import { CITY } from './cityPlan.js';
import { FONT, makeCanvas, toTexture, fitFont, wrapLines, seededRandom, worldUV, clamp, num } from './cityKit.js';
import {
  WEST_LABELS as L,
  SHUTTER_KNOCK,
  SHUTTER_ANSWER,
  SHUTTER_DARK,
  TICKET_WINDOW,
  TURNSTILE,
  CLOCK_TIME,
  SLOT_LOOK,
  SLOT_POST,
  BINS,
  SWING,
  TARP,
  SHUTTER_LOW,
  CORRIDOR_COLD,
  TALLY,
  STAFF_SIGN,
  STAFF_DOOR,
  WORK_WINDOW,
  TIME_CLOCK,
} from '../../data/westSide.js';
import { HOURS, isWorkday } from '../../game/week.js';

// The west end of the city, three parts:
//   station     the old closed station: tiled front, ticket hall, and a corridor the exact size
//               of the hallway, ending in a steel shutter with light under it
//   processing  Civic Safety Processing, poured around the old library's portico; it hums
//   yard        what is left of the park behind the Wellness Centre
// Every word on these things comes from src/data/world.js and src/data/westSide.js.

const listOf = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string') : []);

// The way something faces, as a rotation about Y for a plane that faces +Z.
const FACE = { east: Math.PI / 2, west: -Math.PI / 2, north: Math.PI, south: 0 };

// Where the evening shift is in its day: 'weekend' | 'early' | 'open' | 'late' | 'closed'.
// 'open' and 'late' are when the staff door lets you clock in (late after the bell).
export function workState(minutes, day) {
  if (!isWorkday(day)) return 'weekend';
  const m = ((Number(minutes) || 0) % 1440 + 1440) % 1440;
  if (m < HOURS.workOpens) return 'early';
  if (m < HOURS.workBell) return 'open';
  if (m < HOURS.workCloses) return 'late';
  return 'closed';
}

// --- Textures ---------------------------------------------------------------------------------------

// The plate over the staff door.
function staffSignTexture(lines) {
  const [c, g] = makeCanvas(512, 192);
  g.fillStyle = '#d9dcd8';
  g.fillRect(0, 0, 512, 192);
  g.fillStyle = '#25282c';
  g.fillRect(0, 0, 512, 70);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const rows = lines.length ? lines : [''];
  rows.forEach((line, i) => {
    g.fillStyle = i === 0 ? '#e9ebe6' : '#25282c';
    fitFont(g, line, i === 0 ? 46 : 34, 470);
    g.fillText(line, 256, i === 0 ? 36 : 70 + (i - 0.5) * 56 + 4);
  });
  return toTexture(c);
}

// The enamel sign over the arch, painted over in grey; the old letters still show through.
function stationSignTexture(lines, closed) {
  const w = 1024;
  const h = 256;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#2f4a6a'; // the old blue enamel, at the edges where the paint missed
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#8d8e8f';
  g.fillRect(14, 12, w - 30, h - 22);
  const rnd = seededRandom(41);
  for (let i = 0; i < 40; i++) {
    const v = 128 + Math.floor(rnd() * 22);
    g.fillStyle = `rgba(${v},${v + 1},${v + 3},0.5)`; // brush strokes
    g.fillRect(rnd() * w, 12 + rnd() * (h - 30), 80 + rnd() * 200, 6 + rnd() * 10);
  }
  // The raised letters underneath catch the light through one coat of paint.
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const rows = lines.length ? lines : [''];
  const lh = (h - 40) / rows.length;
  rows.forEach((line, i) => {
    fitFont(g, line, Math.floor(lh * 0.7), w * 0.72);
    const y = 26 + lh * (i + 0.5);
    g.fillStyle = 'rgba(70,72,76,0.35)';
    g.fillText(line, w * 0.44 + 2, y + 2);
    g.fillStyle = 'rgba(214,218,224,0.32)';
    g.fillText(line, w * 0.44, y);
  });
  if (closed) {
    g.save();
    g.translate(w * 0.89, h / 2);
    g.rotate(-0.08);
    g.fillStyle = '#55575a';
    fitFont(g, closed, 54, w * 0.18);
    g.fillText(closed, 0, 0);
    g.restore();
  }
  return toTexture(c);
}

// A dead clock, stopped.
function clockTexture({ h: hr, m: mi }) {
  const s = 256;
  const [c, g] = makeCanvas(s, s);
  const r = s / 2;
  g.fillStyle = '#3a3c40';
  g.fillRect(0, 0, s, s);
  g.fillStyle = '#d9d2bb';
  g.beginPath();
  g.arc(r, r, r - 12, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a2c30';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillRect(r + Math.sin(a) * (r - 32) - 4, r - Math.cos(a) * (r - 32) - 4, 8, 8);
  }
  const hand = (a, len, wd) => {
    g.strokeStyle = '#1f2124';
    g.lineWidth = wd;
    g.beginPath();
    g.moveTo(r, r);
    g.lineTo(r + Math.sin(a) * len, r - Math.cos(a) * len);
    g.stroke();
  };
  hand(((hr % 12) + mi / 60) / 12 * Math.PI * 2, r * 0.45, 10);
  hand((mi / 60) * Math.PI * 2, r * 0.72, 6);
  g.strokeStyle = 'rgba(40,40,40,0.6)'; // a crack across the glass
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(r * 0.3, r * 0.4);
  g.lineTo(r * 0.9, r * 1.1);
  g.lineTo(r * 1.5, r * 1.3);
  g.stroke();
  return toTexture(c);
}

// The notice board: pale rectangles where notices used to be, and the one that is left.
function boardTexture(missing) {
  const w = 1024;
  const h = 640;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#6f6249';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#4a3f2e';
  g.lineWidth = 18;
  g.strokeRect(9, 9, w - 18, h - 18);
  const rnd = seededRandom(17);
  for (let i = 0; i < 9; i++) {
    const x = 40 + (i % 3) * 330 + rnd() * 30;
    const y = 40 + Math.floor(i / 3) * 195 + rnd() * 20;
    if (i === 4) continue; // where the notice is
    g.fillStyle = 'rgba(160,146,112,0.55)';
    g.fillRect(x, y, 200 + rnd() * 60, 140 + rnd() * 20);
    g.fillStyle = '#2a2620';
    g.fillRect(x + 6, y + 6, 5, 5); // pin holes
  }
  // The notice itself, yellowed.
  const nx = 352;
  const ny = 140;
  const nw = 320;
  const nh = 400;
  g.fillStyle = '#d8cfa8';
  g.fillRect(nx, ny, nw, nh);
  g.fillStyle = '#2b2a26';
  g.textAlign = 'center';
  g.textBaseline = 'top';
  fitFont(g, missing.title || '', 56, nw - 40);
  g.fillText(missing.title || '', nx + nw / 2, ny + 18);
  // A figure: grey coat, red scarf.
  g.fillStyle = '#8b8d90';
  g.fillRect(nx + nw / 2 - 40, ny + 130, 80, 110);
  g.beginPath();
  g.arc(nx + nw / 2, ny + 105, 26, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#a3423a';
  g.fillRect(nx + nw / 2 - 30, ny + 128, 60, 14);
  g.fillStyle = '#2b2a26';
  g.font = `20px ${FONT}`;
  let y = ny + 254;
  for (const line of listOf(missing.lines)) {
    for (const part of wrapLines(g, line, nw - 36, 3)) {
      g.fillText(part, nx + nw / 2, y);
      y += 24;
    }
  }
  // The torn-off corner where the date was.
  g.fillStyle = '#6f6249';
  g.beginPath();
  g.moveTo(nx + nw, ny + nh);
  g.lineTo(nx + nw - 70, ny + nh);
  g.lineTo(nx + nw, ny + nh - 50);
  g.fill();
  return toTexture(c);
}

// Small mismatched tiles, orange, green and cream, dim: the renovation that made the corridor
// stop looking like the hallway. One canvas covers 0.6 m x 0.6 m.
function corridorTileTexture() {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#4a463d';
  g.fillRect(0, 0, 256, 256);
  const tones = [[178, 118, 70], [104, 138, 100], [190, 180, 146], [170, 104, 62], [120, 150, 110]];
  const rnd = seededRandom(9);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const [r, gg, b] = tones[Math.floor(rnd() * tones.length)];
      const k = 0.72 + rnd() * 0.12;
      g.fillStyle = `rgb(${Math.round(r * k)},${Math.round(gg * k)},${Math.round(b * k)})`;
      g.fillRect(x * 64 + 3, y * 64 + 3, 58, 58);
    }
  }
  return toTexture(c, true);
}

// The new name on the concrete, and above it the ghost of the old letters that were taken off.
function processingSignTexture(oldName, newName) {
  const w = 1024;
  const h = 256;
  const [c, g] = makeCanvas(w, h);
  g.clearRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (oldName) {
    fitFont(g, oldName, 70, w * 0.7, 'normal');
    g.fillStyle = 'rgba(28,30,33,0.28)'; // cleaner concrete where the letters were
    g.fillText(oldName, w / 2, h * 0.27);
  }
  if (newName) {
    fitFont(g, newName, 76, w * 0.94);
    g.fillStyle = '#e6e6e2';
    g.fillText(newName, w / 2, h * 0.72);
  }
  return toTexture(c);
}

// One panel of the old fence: the same smiling family, weathered, and the words.
function hoardingTexture(fence) {
  const w = 1024;
  const h = 512;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#a9c2cf'; // faded sky
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#9bb58a'; // faded grass
  g.fillRect(0, h * 0.72, w, h * 0.28);
  // The family: four of them, holding hands, smiling the same smile.
  const people = [[230, 1], [330, 1], [700, 0.7], [790, 0.7]];
  for (const [x, s] of people) {
    const top = h * 0.72 - 230 * s;
    g.fillStyle = '#d9a07a';
    g.beginPath();
    g.arc(x, top + 30 * s, 30 * s, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = s < 1 ? '#e2c45d' : '#6d8fb4';
    g.fillRect(x - 32 * s, top + 64 * s, 64 * s, 110 * s);
    g.fillStyle = '#3b3d40';
    g.fillRect(x - 24 * s, top + 174 * s, 18 * s, 56 * s);
    g.fillRect(x + 6 * s, top + 174 * s, 18 * s, 56 * s);
    g.strokeStyle = '#3b3d40';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, top + 32 * s, 15 * s, 0.2, Math.PI - 0.2);
    g.stroke();
  }
  g.fillStyle = '#2c3d4a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (fence.title) {
    fitFont(g, fence.title, 70, w * 0.4);
    g.fillText(fence.title, w * 0.51, h * 0.17);
  }
  listOf(fence.lines).forEach((line, i) => {
    fitFont(g, line, 34, w * 0.4);
    g.fillText(line, w * 0.51, h * 0.36 + i * 46);
  });
  // Weather: peeling patches and streaks.
  const rnd = seededRandom(5);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(${200 + rnd() * 30},${196 + rnd() * 30},${186 + rnd() * 30},${0.25 + rnd() * 0.3})`;
    g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 40, 4 + rnd() * 24);
  }
  for (let i = 0; i < 24; i++) {
    g.fillStyle = 'rgba(70,64,56,0.12)';
    g.fillRect(rnd() * w, 0, 3 + rnd() * 6, h * (0.3 + rnd() * 0.7));
  }
  return toTexture(c);
}

// --- Building -----------------------------------------------------------------------------------------

export function buildWest(kit, { things = {}, signs = {}, io = {}, rng = Math.random } = {}) {
  const M = CITY.MARGIN;
  const rand = () => num(typeof rng === 'function' ? rng() : typeof io.rng === 'function' ? io.rng() : Math.random(), 0.5);
  // The time and the day, from the game when it can tell us; otherwise a weekday noon.
  let today = 1;
  const minutes = () => num(io?.minutes?.(), 12 * 60);
  const day = () => num(io?.day?.(), today);
  const say = (text) => io?.say?.(text);
  const sound = (name, ...args) => io?.sound?.[name]?.(...args);
  // A caption from a list, never the same one twice in a row.
  const lastPick = new Map();
  const pick = (list) => {
    const n = list.length;
    if (!n) return '';
    const prev = lastPick.has(list) ? lastPick.get(list) : -1;
    let i = Math.floor(rand() * n) % n;
    if (n > 1 && i === prev) i = (i + 1) % n;
    lastPick.set(list, i);
    return list[i];
  };

  kit.mat('stationShell', '#5a5750'); // dim: there are no lights indoors, only darker paint
  const glow = kit.mat('stationGlow', '#ffffff', { emissive: new THREE.Color('#fff6dc') });
  kit.mat('stationCorridorTile', '#ffffff', { map: kit.keepTex(corridorTileTexture()) });
  kit.mat('processingConcrete', '#4b4e53');
  kit.mat('yardDeadGrass', '#a1997a');
  kit.mat('yardTarp', '#5e6c75');
  kit.mat('yardHoarding', '#ffffff', { map: kit.keepTex(hoardingTexture(things.fence || {})) });

  const vplane = (P, key, w, h, x, y, z, rotY) => P.push(key, new THREE.PlaneGeometry(w, h).rotateY(rotY).translate(x, y, z));
  const boxAt = (P, key, x0, x1, y0, y1, z0, z1) =>
    P.box(key, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

  const spots = [];
  const anchors = {};

  // =====================================================================================================
  // The old station. Front at x -58 facing east; the arch at z -27.
  // =====================================================================================================
  const st = kit.part('station');
  const FX = CITY.STATION.front; // -58
  const AZ = -27; // the arch's middle
  const HALL = { x0: FX - 0.6, x1: -66, z0: -22, z1: -32, h: 4 };
  const COR = { x1: -78, z0: AZ + 1.5, z1: AZ - 1.5, h: 2.8 };
  const BACK = -80;
  // Only the solid masses go on the map: the line-of-sight check treats a footprint as a wall,
  // so one covering the hall and the corridor would hide the shutter and the ticket window.
  st.footprint(FX, BACK, -13, HALL.z0);
  st.footprint(FX, BACK, HALL.z1, -39.5);
  st.footprint(HALL.x1, BACK, HALL.z0, COR.z0);
  st.footprint(HALL.x1, BACK, COR.z1, HALL.z1);
  st.footprint(COR.x1, BACK, COR.z0, COR.z1);
  st.paving(FX, -41, -13, -39.5);

  // The front: old yellow tile, an arch 4 m wide and 3.2 m high.
  const tileFront = (x0, x1, y0, y1, z0, z1) => worldUV(boxAt(st, 'oldTile', x0, x1, y0, y1, z0, z1), 0.6, 0.3, 'zy');
  tileFront(FX - 0.6, FX, 0, 8, -13, AZ + 2);
  tileFront(FX - 0.6, FX, 0, 8, AZ - 2, -39.5);
  tileFront(FX - 0.6, FX, 3.2, 8, AZ + 2, AZ - 2);
  // A thick tiled rim round the arch, and a cornice.
  tileFront(FX - 0.1, FX + 0.15, 0, 3.45, AZ + 2, AZ + 2.3);
  tileFront(FX - 0.1, FX + 0.15, 0, 3.45, AZ - 2.3, AZ - 2);
  tileFront(FX - 0.1, FX + 0.15, 3.2, 3.45, AZ + 2.3, AZ - 2.3);
  tileFront(FX - 0.1, FX + 0.3, 7.6, 8.0, -13, -39.5);

  // The body: solid round the hall and the corridor, so their walls are its faces.
  boxAt(st, 'stationShell', FX - 0.6, BACK, 0, 8, -13, HALL.z0); // south
  boxAt(st, 'stationShell', FX - 0.6, BACK, 0, 8, HALL.z1, -39.5); // north
  boxAt(st, 'stationShell', HALL.x0, HALL.x1, HALL.h, 8, HALL.z0, HALL.z1); // hall ceiling
  boxAt(st, 'stationShell', HALL.x1, COR.x1, 0, 8, HALL.z0, COR.z0); // corridor walls
  boxAt(st, 'stationShell', HALL.x1, COR.x1, 0, 8, COR.z1, HALL.z1);
  boxAt(st, 'stationShell', HALL.x1, COR.x1, COR.h, 8, COR.z0, COR.z1); // corridor ceiling
  // Behind the shutter, solid except for a low slot under it that goes back into the dark.
  const UNDER = { h: 0.24, back: COR.x1 - 0.7 };
  boxAt(st, 'stationShell', COR.x1, BACK, UNDER.h, 8, HALL.z0, HALL.z1);
  boxAt(st, 'stationShell', UNDER.back, BACK, 0, UNDER.h, HALL.z0, HALL.z1);
  st.flat('stationShell', FX, HALL.x1, AZ + 2, AZ - 2, 0.004); // under the arch
  st.flat('stationShell', HALL.x0, HALL.x1, HALL.z0, HALL.z1, 0.004);

  // Boarded windows either side of the arch.
  for (const zc of [-18, -36]) {
    vplane(st, 'stationShell', 2.4, 2, FX + 0.005, 2.2, zc, FACE.east);
    for (const [y, tilt] of [[1.6, 0.25], [2.3, -0.2], [2.9, 0.1]]) {
      st.push('wood', new THREE.BoxGeometry(0.05, 0.22, 2.8).rotateX(tilt).translate(FX + 0.04, y, zc));
    }
  }
  // Two planks leaning beside the arch.
  for (const dz of [2.9, 3.3]) st.push('wood', new THREE.BoxGeometry(0.05, 2.6, 0.22).rotateZ(-0.25).translate(FX + 0.4, 1.25, AZ - dz));
  st.solid(FX, FX + 0.55, AZ - 3.42, AZ - 2.78);

  // The painted-over sign over the arch, and the dead clock above it.
  const signY = 3.95;
  st.sign(stationSignTexture(listOf(things.station?.lines), signs.stationClosed || ''), 5.6, 1.4, FX + 0.17, signY, AZ, FACE.east).name = 'stationSign';
  st.sign(clockTexture(CLOCK_TIME), 1.3, 1.3, FX + 0.02, 6.0, AZ, FACE.east).name = 'stationClock';
  anchors.station = new THREE.Vector3(FX + 0.2, signY, AZ);

  // The dead turnstiles, stacked on their sides, and one still standing that turns.
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 3 - (layer === 2 ? 1 : 0); i++) {
      st.box('metal', 1.0, 0.3, 0.85, FX + 1.6 + (layer % 2) * 0.15, 0.15 + layer * 0.31, -31.6 - i * 0.9);
    }
  }
  st.solid(FX + 1.1, FX + 2.25, -31.175, -33.825);
  const TS = { x: FX + 2.2, z: -35.6 };
  st.box('metal', 0.3, 1.0, 0.85, TS.x, 0.5, TS.z);
  st.solid(TS.x - 0.15, TS.x + 0.15, TS.z - 0.95, TS.z + 0.425); // with the arm's sweep
  const armGeo = mergeBoxes([
    new THREE.BoxGeometry(0.14, 0.14, 0.14),
    ...[0, 1, 2].map((k) => new THREE.BoxGeometry(0.05, 0.05, 0.5).translate(0, 0, -0.25).rotateX((k * Math.PI * 2) / 3 + 0.4)),
  ]);
  const arm = new THREE.Mesh(armGeo, kit.mats.metal);
  arm.name = 'turnstileArm';
  arm.position.set(TS.x, 0.95, TS.z - 0.45);
  st.group.add(arm);
  let armTurn = 0; // radians still to turn

  // The ticket hall: three windows on the south wall, the middle one lit behind its blind.
  const winZ = HALL.z0 - 0.01;
  boxAt(st, 'wood', HALL.x0 - 0.5, HALL.x1 + 0.5, 0, 1.0, HALL.z0, HALL.z0 - 0.6); // counter
  st.solid(HALL.x0 - 0.5, HALL.x1 + 0.5, HALL.z0, HALL.z0 - 0.6);
  for (const [i, x] of [-60.3, -62.3, -64.3].entries()) {
    boxAt(st, 'wood', x - 0.65, x + 0.65, 1.0, 1.08, winZ, winZ - 0.08);
    boxAt(st, 'wood', x - 0.65, x + 0.65, 1.95, 2.03, winZ, winZ - 0.08);
    for (const s of [-1, 1]) boxAt(st, 'wood', x + s * 0.6 - 0.05, x + s * 0.6 + 0.05, 1.0, 2.03, winZ, winZ - 0.08);
    const lit = i === 1;
    vplane(st, 'metal', 1.1, lit ? 0.76 : 0.87, x, lit ? 1.6 : 1.515, winZ - 0.005, FACE.north);
    if (lit) vplane(st, 'stationGlow', 1.1, 0.12, x, 1.14, winZ, FACE.north);
  }
  const ticketPos = new THREE.Vector3(-62.3, 1.3, HALL.z0 - 0.75);

  // Benches against the north wall, and the board between them with the missing notice.
  st.bench(-64.3, HALL.z1 + 0.75, 0);
  st.bench(-59.8, HALL.z1 + 0.75, 0);
  st.sign(boardTexture(things.missing || {}), 1.6, 1.0, -62.05, 1.6, HALL.z1 + 0.02, FACE.south).name = 'stationBoard';
  anchors.missing = new THREE.Vector3(-62.05, 1.6, HALL.z1 + 0.05);

  // The corridor: mismatched cheerful tiles, the size of the hallway exactly.
  const tile = (g, mode) => worldUV(g, 0.6, 0.6, mode);
  const corLen = HALL.x1 - COR.x1;
  const corX = (HALL.x1 + COR.x1) / 2;
  tile(vplane(st, 'stationCorridorTile', corLen, COR.h, corX, COR.h / 2, COR.z0 - 0.01, FACE.north), 'xy');
  tile(vplane(st, 'stationCorridorTile', corLen, COR.h, corX, COR.h / 2, COR.z1 + 0.01, FACE.south), 'xy');
  tile(st.flat('stationCorridorTile', HALL.x1, COR.x1, COR.z0, COR.z1, 0.006), 'xz');
  // The steel shutter, stopped a forearm short of the floor. Standing, all you see under it is
  // dark and a thin line of light far back; low down you see how much room there is.
  boxAt(st, 'metal', COR.x1, COR.x1 + 0.1, UNDER.h, COR.h, COR.z0, COR.z1);
  for (let y = UNDER.h + 0.25; y < COR.h; y += 0.3) boxAt(st, 'metal', COR.x1 + 0.1, COR.x1 + 0.13, y, y + 0.04, COR.z0 - 0.02, COR.z1 + 0.02);
  st.flat('void', UNDER.back, COR.x1, COR.z0, COR.z1, 0.004);
  vplane(st, 'void', 3, UNDER.h, UNDER.back + 0.01, UNDER.h / 2, AZ, FACE.east);
  vplane(st, 'stationGlow', 3, 0.05, UNDER.back + 0.02, 0.025, AZ, FACE.east);
  // Marks in fours, scratched low on the tiles beside it: ten groups, the fifth line never drawn.
  const scratch = seededRandom(40);
  for (let k = 0; k < 10; k++) {
    for (let i = 0; i < 4; i++) {
      const x = -76.85 + k * 0.1 + i * 0.018;
      st.push('metal', new THREE.BoxGeometry(0.006, 0.1 + scratch() * 0.02, 0.004).rotateZ((scratch() - 0.5) * 0.15).translate(x, 0.2 + scratch() * 0.02, COR.z0 - 0.012));
    }
  }
  st.flat('stationGlow', COR.x1 + 0.1, COR.x1 + 0.45, COR.z0 - 0.05, COR.z1 + 0.05, 0.009);
  const shutterPos = new THREE.Vector3(COR.x1 + 0.4, 1.4, AZ);

  // A chair in the corridor. It is a little closer to the shutter every day.
  const chairGeo = mergeBoxes([
    new THREE.BoxGeometry(0.42, 0.04, 0.42).translate(0, 0.45, 0),
    new THREE.BoxGeometry(0.42, 0.45, 0.04).translate(0, 0.7, 0.19),
    ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => new THREE.BoxGeometry(0.04, 0.45, 0.04).translate(a * 0.18, 0.225, b * 0.18)),
  ]);
  const chair = new THREE.Mesh(chairGeo, kit.mats.wood);
  chair.name = 'corridorChair';
  chair.position.set(-68, 0, COR.z0 - 0.3);
  chair.rotation.y = Math.PI; // facing the shutter's side wall, a little turned
  st.group.add(chair);
  st.solid(-68.24, -67.76, COR.z0 - 0.55, COR.z0 - 0.05); // the chair (moved with it each day)
  const chairSolid = st.colliders[st.colliders.length - 1];

  // Where the player may walk: the forecourt, the arch, the hall, the corridor.
  st.walk(FX + M, -41.45, -13 - M, -39.5 + M);
  st.walk(-42.5, -40.5, -22, -39.05); // overlaps the south road and the open ground
  st.walk(FX - 2, FX + 2, AZ + 2 - M, AZ - 2 + M);
  st.walk(HALL.x0 - M, HALL.x1 + M, HALL.z0 - M, HALL.z1 + M);
  st.walk(HALL.x1 + 1.5, COR.x1 + M, COR.z0 - M, COR.z1 + M);
  st.finish();

  let underLooked = false; // looked under it: now you can go
  spots.push(
    {
      id: 'west:under',
      pos: new THREE.Vector3(COR.x1 + 0.12, 0.12, AZ),
      radius: 2.0,
      minDot: 0.5,
      low: true,
      label: () => (underLooked ? L.underGo : L.underLook),
      use: () => {
        if (underLooked) {
          sound('rustle');
          io?.leave?.('lost');
          return;
        }
        sound('whisper');
        io?.read?.({ ...SHUTTER_LOW });
        underLooked = true;
      },
    },
    {
      id: 'west:tally',
      pos: new THREE.Vector3(-76.4, 0.2, COR.z0 - 0.05),
      radius: 1.8,
      minDot: 0.6,
      low: true,
      label: L.tally,
      use: () => {
        sound('paper');
        io?.read?.({ ...TALLY });
      },
    },
    { id: 'west:shutter', pos: shutterPos, radius: 2.2, minDot: 0.6, label: () => (pending ? '' : L.knock), use: knockShutter },
    { id: 'west:ticket', pos: ticketPos, radius: 2.0, label: L.ticket, use: () => { sound('click'); say(pick(TICKET_WINDOW)); } },
    {
      id: 'west:turnstile',
      pos: new THREE.Vector3(TS.x, 0.95, TS.z - 0.6),
      radius: 2.0,
      label: () => (armTurn > 0 ? '' : L.turnstile),
      use: () => {
        armTurn = (Math.PI * 2) / 3;
        sound('thud');
        if (rand() < 0.5) say(pick(TURNSTILE));
      },
    },
  );

  // Knocks: sometimes two come back, a few seconds later.
  let pending = null; // { t, knocks } seconds until the next answering knock
  let shutterLit = true;
  function knockShutter() {
    sound('knock');
    if (!shutterLit && rand() < 0.5) say(SHUTTER_DARK);
    else say(pick(SHUTTER_KNOCK));
    if (rand() < 0.45) pending = { t: 2.5 + rand() * 2.5, knocks: 2 };
  }

  // =====================================================================================================
  // Civic Safety Processing. Front at x -58 facing east, z -59.5 to -95.5, 14 m high.
  // =====================================================================================================
  const pr = kit.part('processing');
  const PX = CITY.PROCESSING.front; // -58
  const PZ = -73; // the old portico's middle, facing the north road
  pr.footprint(PX, -72, -59.5, -95.5);
  pr.paving(PX, -46, -60, -95);
  // The concrete mass, with one lit room let into its front: the evening shift's sorting room.
  const ROOM = { z0: -80.2, z1: -82.8, sill: 0.95, top: 2.25, h: 3, back: PX - 3.4, skin: 0.25 };
  boxAt(pr, 'processingConcrete', PX, -72, 0, 14, -59.5, ROOM.z0);
  boxAt(pr, 'processingConcrete', PX, -72, 0, 14, ROOM.z1, -95.5);
  boxAt(pr, 'processingConcrete', ROOM.back, -72, 0, 14, ROOM.z0, ROOM.z1);
  boxAt(pr, 'processingConcrete', PX, ROOM.back, ROOM.h, 14, ROOM.z0, ROOM.z1);
  boxAt(pr, 'processingConcrete', PX, PX - ROOM.skin, 0, ROOM.sill, ROOM.z0, ROOM.z1);
  boxAt(pr, 'processingConcrete', PX, PX - ROOM.skin, ROOM.top, ROOM.h, ROOM.z0, ROOM.z1);
  // Inside, every surface bright: it is lit as if somebody were always working.
  kit.mat('workLit', '#e8e4d4', { emissive: new THREE.Color('#77725f') });
  const RZ = (ROOM.z0 + ROOM.z1) / 2;
  const RW = ROOM.z0 - ROOM.z1;
  const RD = PX - ROOM.skin - ROOM.back;
  const RX = (PX - ROOM.skin + ROOM.back) / 2;
  vplane(pr, 'workLit', RW, ROOM.h, ROOM.back + 0.01, ROOM.h / 2, RZ, FACE.east);
  vplane(pr, 'workLit', RD, ROOM.h, RX, ROOM.h / 2, ROOM.z0 - 0.01, FACE.north);
  vplane(pr, 'workLit', RD, ROOM.h, RX, ROOM.h / 2, ROOM.z1 + 0.01, FACE.south);
  pr.push('workLit', new THREE.PlaneGeometry(RD, RW).rotateX(Math.PI / 2).translate(RX, ROOM.h - 0.01, RZ));
  pr.flat('grey', PX - ROOM.skin, ROOM.back, ROOM.z0, ROOM.z1, 0.01);
  // The window: a frame and two bars, no glass to catch the light.
  boxAt(pr, 'stone', PX, PX + 0.06, ROOM.sill - 0.06, ROOM.sill, ROOM.z0 + 0.05, ROOM.z1 - 0.05);
  boxAt(pr, 'stone', PX, PX + 0.06, ROOM.top, ROOM.top + 0.06, ROOM.z0 + 0.05, ROOM.z1 - 0.05);
  // Everything small in and by the room shares one batch, each piece painted its own colour.
  kit.mat('workPiles', '#ffffff', { vertexColors: true, emissive: new THREE.Color('#2a2824') });
  const piece = (colour, x0, x1, y0, y1, z0, z1) =>
    pr.push('workPiles', tintGeo(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), colour));
  const STEEL = '#8d9196';
  for (const z of [ROOM.z0 - 0.87, ROOM.z1 + 0.87]) piece(STEEL, PX - 0.04, PX + 0.02, ROOM.sill, ROOM.top, z + 0.02, z - 0.02);
  // Two long tables running back into the room, and on them, things sorted into piles.
  const piles = seededRandom(23);
  const GLOVES = ['#3b3a38', '#6d4b33', '#8a2f2c', '#2f4a6a', '#5d6b45', '#b9a27a'];
  for (const tz of [RZ + 0.6, RZ - 0.6]) {
    piece('#b8b2a2', PX - 0.45, ROOM.back + 0.3, 0.72, 0.76, tz + 0.35, tz - 0.35);
    for (const s of [-1, 1]) for (const x of [PX - 0.55, ROOM.back + 0.4]) piece(STEEL, x - 0.02, x + 0.02, 0, 0.72, tz + s * 0.3 + 0.02, tz + s * 0.3 - 0.02);
  }
  const pile = (geo, colour) => pr.push('workPiles', tintGeo(geo, colour));
  // Nearest the window: gloves. Then glasses, folded. Then small shoes, in pairs.
  for (let i = 0; i < 22; i++) {
    const x = PX - 0.7 - piles() * 0.6;
    const z = RZ + 0.6 + (piles() - 0.5) * 0.45;
    pile(new THREE.BoxGeometry(0.16, 0.025, 0.1).rotateY(piles() * 3).translate(x, 0.775 + (i % 5) * 0.022, z), GLOVES[i % GLOVES.length]);
  }
  for (let i = 0; i < 18; i++) {
    const x = PX - 1.6 - piles() * 0.6;
    const z = RZ + 0.6 + (piles() - 0.5) * 0.45;
    pile(new THREE.BoxGeometry(0.12, 0.03, 0.04).rotateY(piles() * 0.6 - 0.3).translate(x, 0.78 + (i % 3) * 0.03, z), i % 3 ? '#1d1e20' : '#7a6a52');
  }
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 4; k++) {
      const len = 0.11 + r * 0.025; // sorted by size
      const x = PX - 0.8 - r * 0.55;
      const z = RZ - 0.82 + k * 0.15;
      const c = GLOVES[(r * 4 + k) % GLOVES.length];
      for (const s of [-1, 1]) pile(new THREE.BoxGeometry(len, 0.05, 0.05).translate(x, 0.785, z + s * 0.032), c);
    }
  }

  // The library's steps, columns and pediment, still sticking out of the new wall.
  boxAt(pr, 'stone', PX, PX + 3.2, 0, 0.2, PZ + 6, PZ - 6);
  boxAt(pr, 'stone', PX, PX + 2.8, 0.2, 0.4, PZ + 6, PZ - 6);
  boxAt(pr, 'stone', PX, PX + 2.4, 0.4, 0.6, PZ + 6, PZ - 6);
  for (const dz of [-4.5, -1.5, 1.5, 4.5]) pr.push('stone', new THREE.CylinderGeometry(0.36, 0.4, 5.8, 12).translate(PX + 1.8, 0.6 + 2.9, PZ + dz));
  boxAt(pr, 'stone', PX, PX + 2.4, 6.4, 7.3, PZ + 6.2, PZ - 6.2);
  {
    const tri = new THREE.Shape([new THREE.Vector2(-6.2, 0), new THREE.Vector2(6.2, 0), new THREE.Vector2(0, 1.8)]);
    const ped = new THREE.ExtrudeGeometry(tri, { depth: 2.4, bevelEnabled: false });
    ped.rotateY(Math.PI / 2).translate(PX, 7.3, PZ);
    pr.push('stone', ped);
  }
  pr.solid(PX, PX + 3.2, PZ + 6, PZ - 6);
  pr.sign(processingSignTexture(signs.library || '', signs.processing || ''), 16, 4, PX + 0.02, 11.3, PZ, FACE.east, { transparent: true, depthWrite: false }).name = 'processingSign';
  anchors.processing = new THREE.Vector3(PX + 3.3, 1.7, PZ);

  // The book-return slot, still in the wall.
  const SLOT = { z: -63.5, y: 1.05 };
  boxAt(pr, 'stone', PX, PX + 0.06, SLOT.y - 0.18, SLOT.y + 0.18, SLOT.z + 0.4, SLOT.z - 0.4);
  vplane(pr, 'void', 0.56, 0.07, PX + 0.065, SLOT.y, SLOT.z, FACE.east);
  let slotUses = 0;
  spots.push({
    id: 'west:slot',
    pos: new THREE.Vector3(PX + 0.1, SLOT.y, SLOT.z),
    radius: 2.0,
    label: () => (slotUses % 2 ? L.slotPost : L.slotLook),
    use: () => {
      if (slotUses % 2) {
        sound('paper');
        say(pick(SLOT_POST));
      } else {
        sound('whisper');
        say(pick(SLOT_LOOK));
      }
      slotUses++;
    },
  });

  // Rows of identical bins.
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 7; i++) {
      const x = -49 - row * 1.4;
      const z = -82 - i * 1.6;
      boxAt(pr, 'grey', x - 0.32, x + 0.32, 0, 0.95, z + 0.32, z - 0.32);
      boxAt(pr, 'processingConcrete', x - 0.35, x + 0.35, 0.95, 1.02, z + 0.35, z - 0.35);
      pr.solid(x - 0.35, x + 0.35, z + 0.35, z - 0.35); // a bin each: there is room to walk between them
    }
  }
  spots.push({ id: 'west:bins', pos: new THREE.Vector3(-48.6, 1.0, -84.4), radius: 2.0, label: L.bins, use: () => { sound('click'); say(pick(BINS)); } });

  // The conveyor hatch: a ledge along the wall, and a hatch that opens, takes a crate, and shuts.
  const H = { z: -88, y: 1.15, ledgeY: 0.9, from: -84.2 };
  boxAt(pr, 'grey', PX, PX + 0.8, H.ledgeY - 0.08, H.ledgeY, -83.9, -88.7);
  pr.solid(PX, PX + 0.8, -83.9, -88.7);
  vplane(pr, 'void', 0.9, 0.62, PX + 0.005, H.y, H.z, FACE.east);
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.66, 0.94), kit.mats.grey);
  hatch.name = 'processingHatch';
  hatch.position.set(PX + 0.03, H.y, H.z);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), kit.mats.metal);
  crate.name = 'processingCrate';
  crate.position.set(PX + 0.4, H.ledgeY + 0.16, H.from);
  pr.group.add(hatch, crate);
  const HATCH_CYCLE = 15;
  let hatchT = rand() * HATCH_CYCLE;

  // The staff door, its sign, and the time clock beside it.
  const STAFF = { z: -91.6, clockZ: -90.3 };
  boxAt(pr, 'stone', PX, PX + 0.08, 0, 2.3, STAFF.z + 0.62, STAFF.z + 0.52);
  boxAt(pr, 'stone', PX, PX + 0.08, 0, 2.3, STAFF.z - 0.52, STAFF.z - 0.62);
  boxAt(pr, 'stone', PX, PX + 0.08, 2.2, 2.3, STAFF.z + 0.62, STAFF.z - 0.62);
  boxAt(pr, 'grey', PX, PX + 0.05, 0, 2.2, STAFF.z + 0.52, STAFF.z - 0.52);
  piece(STEEL, PX + 0.05, PX + 0.1, 1.0, 1.05, STAFF.z - 0.3, STAFF.z - 0.42);
  vplane(pr, 'workLit', 0.3, 0.4, PX + 0.055, 1.6, STAFF.z, FACE.east); // a small lit window in the door
  pr.sign(staffSignTexture(listOf(STAFF_SIGN)), 1.3, 0.49, PX + 0.02, 2.7, STAFF.z, FACE.east).name = 'staffSign';
  piece(STEEL, PX, PX + 0.18, 1.1, 1.55, STAFF.clockZ + 0.2, STAFF.clockZ - 0.2);
  vplane(pr, 'workLit', 0.22, 0.1, PX + 0.185, 1.45, STAFF.clockZ, FACE.east); // its little display
  boxAt(pr, 'grey', PX, PX + 0.08, 0.7, 1.0, STAFF.clockZ + 0.18, STAFF.clockZ - 0.18); // the card rack
  for (let i = 0; i < 6; i++) piece('#efe6c8', PX + 0.08, PX + 0.09, 0.78, 1.04, STAFF.clockZ + 0.15 - i * 0.06, STAFF.clockZ + 0.11 - i * 0.06);
  pr.solid(PX, PX + 0.19, STAFF.clockZ + 0.2, STAFF.clockZ - 0.2);
  let staffLine = 0;
  spots.push(
    {
      id: 'west:staffDoor',
      pos: new THREE.Vector3(PX + 0.1, 1.2, STAFF.z),
      radius: 2.2,
      label: () => {
        const st = workState(minutes(), day());
        return st === 'open' ? L.clockIn : st === 'late' ? L.clockInLate : L.staffDoor;
      },
      use: () => {
        const st = workState(minutes(), day());
        if ((st === 'open' || st === 'late') && typeof io?.duty === 'function') {
          sound('click');
          io.duty('work');
          return;
        }
        sound('rattle');
        const list = STAFF_DOOR[st] || STAFF_DOOR.closed;
        say(list[staffLine++ % list.length]);
      },
    },
    {
      id: 'west:timeClock',
      pos: new THREE.Vector3(PX + 0.2, 1.3, STAFF.clockZ),
      radius: 2.0,
      minDot: 0.85,
      label: L.clockMachine,
      use: () => {
        sound('click');
        io?.read?.({ ...TIME_CLOCK });
      },
    },
    {
      id: 'west:workWindow',
      pos: new THREE.Vector3(PX + 0.1, 1.6, RZ),
      radius: 2.6,
      minDot: 0.75,
      label: L.workWindow,
      use: () => {
        sound('whisper');
        io?.read?.({ ...WORK_WINDOW });
      },
    },
  );
  anchors.work = new THREE.Vector3(PX + 0.1, 1.6, RZ);

  pr.walk(PX + M, -46.95, -60 - M, -95 + M);
  pr.walk(PX + M, -45.5, -68, -78); // overlaps the north road
  pr.finish();

  // =====================================================================================================
  // The yard behind the Wellness Centre: what is left of the park.
  // =====================================================================================================
  const yd = kit.part('yard');
  const BY = CITY.BACKYARD;
  for (const [x0, x1, z0, z1] of [[-26.5, -22, -57.5, -61], [-21, -16.5, -54.5, -58.5], [-26, -21.5, -63, -67], [-19, -15.5, -60, -63.5], [-22.5, -18.5, -66, -67.3]]) {
    yd.flat('yardDeadGrass', x0, x1, z0, z1, 0.004);
  }
  // Four sawn-off stumps.
  for (const [x, z, r] of [[-25.6, -59.4, 0.42], [-17.4, -56.6, 0.34], [-19.6, -61.2, 0.38], [-25.2, -66.2, 0.46]]) {
    yd.push('bark', new THREE.CylinderGeometry(r, r * 1.12, 0.38, 10).translate(x, 0.19, z));
    // A cross of two boxes, so the corners do not stick out past the round stump.
    yd.solid(x - r, x + r, z - 0.6 * r, z + 0.6 * r);
    yd.solid(x - 0.6 * r, x + 0.6 * r, z - r, z + r);
  }
  // The swing frame, and its one swing.
  const SW = { x: -21.4, z: -64.2, top: 2.4 };
  for (const dz of [-1.5, 1.5]) {
    for (const s of [-1, 1]) yd.push('metal', new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6).rotateZ(s * 0.18).translate(SW.x + s * 0.22, 1.2, SW.z + dz));
    yd.solid(SW.x - 0.44, SW.x + 0.44, SW.z + dz - 0.045, SW.z + dz + 0.045); // the legs, as far as they spread at knee height
  }
  yd.push('metal', new THREE.CylinderGeometry(0.045, 0.045, 3.1, 6).rotateX(Math.PI / 2).translate(SW.x, SW.top, SW.z));
  // The seat, wherever it has swung to (moved in update).
  yd.solid(SW.x - 0.12, SW.x + 0.12, SW.z - 0.23, SW.z + 0.23);
  const seatSolid = yd.colliders[yd.colliders.length - 1];
  const swing = new THREE.Mesh(
    mergeBoxes([
      new THREE.BoxGeometry(0.02, 1.9, 0.02).translate(0, -0.95, -0.2),
      new THREE.BoxGeometry(0.02, 1.9, 0.02).translate(0, -0.95, 0.2),
      new THREE.BoxGeometry(0.24, 0.04, 0.46).translate(0, -1.9, 0),
    ]),
    kit.mats.metal,
  );
  swing.name = 'yardSwing';
  swing.position.set(SW.x, SW.top, SW.z);
  yd.group.add(swing);
  let swingT = 0;
  let swingAmp = 0;

  // The old fence, stacked against the back wall: the same family on every panel.
  const wallX = CITY.WELLNESS_BACK;
  // Each leans back against the wall; the nearest one (to the north) hides none of its picture.
  // The box's -X face looks into the yard and reads left to right from there.
  for (const [z, lean, out] of [[-61.2, 0.1, 0.42], [-62.8, 0.12, 0.36], [-64.4, 0.14, 0.3], [-66, 0.16, 0.24]]) {
    yd.push('yardHoarding', new THREE.BoxGeometry(0.04, 1.3, 2.5).rotateZ(-lean).translate(wallX - out, 0.66, z));
    // From the panel's foot (at knee height) back to the wall: too narrow behind to get into.
    yd.solid(wallX - out - 0.02 - 0.46 * Math.sin(lean), wallX, z - 1.25, z + 1.25);
  }
  anchors.fence = new THREE.Vector3(wallX - 0.45, 1.3, -61.2);

  // A park bench facing the panels, and the pile under a tarpaulin in the corner.
  yd.bench(-24.2, -61.8, FACE.east);
  const TP = { x: -16.6, z: -66.5 }; // clear of the pavement behind it
  yd.push('yardTarp', new THREE.BoxGeometry(2.2, 0.9, 1.6).translate(TP.x, 0.45, TP.z));
  yd.push('yardTarp', new THREE.BoxGeometry(1.4, 0.4, 1.2).rotateY(0.3).translate(TP.x + 0.2, 1.05, TP.z));
  yd.solid(TP.x - 1.1, TP.x + 1.1, TP.z - 0.8, TP.z + 0.8);
  spots.push(
    {
      id: 'west:swing',
      pos: new THREE.Vector3(SW.x, 0.8, SW.z),
      radius: 2.2,
      label: L.swing,
      use: () => {
        swingAmp = Math.min(0.6, swingAmp + 0.3);
        sound('creak');
        say(pick(SWING));
      },
    },
    { id: 'west:tarp', pos: new THREE.Vector3(TP.x, 0.9, TP.z + 0.9), radius: 2.2, label: L.tarp, use: () => { sound('paper'); say(pick(TARP)); } },
  );

  yd.walk(BY.x0 - 1.5, wallX - M, BY.z0 - M, BY.z1 - 1.5);
  yd.finish();

  // =====================================================================================================
  // What moves
  // =====================================================================================================
  const near = (p, x, z, r) => p && Math.hypot(p.x - x, p.z - z) < r;
  // In the far half of the corridor, somebody beyond the shutter walks when you walk: one of
  // their steps a moment after each of yours. Crawling, the cold along the floor is noticed.
  const ECHO = { from: -70, stride: 0.74, delay: 0.32 };
  const steps = { x: 0, z: 0, have: false, acc: 0, wait: -1, cold: false };
  function corridor(p, player, step) {
    const inside = p && p.x < ECHO.from && p.x > COR.x1 - 0.5 && Math.abs(p.z - AZ) < 1.6;
    if (!inside) {
      steps.have = false;
      steps.wait = -1;
      return;
    }
    if (steps.have) {
      const d = Math.hypot(p.x - steps.x, p.z - steps.z);
      if (d < 1.5) steps.acc += d; // a jump is a teleport, not a step
      if (steps.acc >= ECHO.stride) {
        steps.acc -= ECHO.stride;
        if (steps.wait < 0) steps.wait = ECHO.delay;
      }
    }
    steps.x = p.x;
    steps.z = p.z;
    steps.have = true;
    if (steps.wait >= 0 && (steps.wait -= step) < 0) sound('footstep', { soft: true, echo: true });
    const low = num(player?.eyeY, 1.6) < 1;
    if (low && !steps.cold && p.x < COR.x1 + 4) {
      steps.cold = true;
      say(CORRIDOR_COLD);
    }
  }

  function update(dt, player) {
    const step = clamp(num(dt, 0), 0, 0.1);
    const p = posOf(player);
    corridor(p, player, step);

    // The swing: a little on its own, more if pushed.
    swingT += step;
    swingAmp *= Math.exp(-0.35 * step);
    swing.rotation.z = (0.07 + swingAmp) * Math.sin(swingT * 2.27);
    const seatX = SW.x + 1.9 * Math.sin(swing.rotation.z);
    seatSolid.minX = seatX - 0.12;
    seatSolid.maxX = seatX + 0.12;

    // The turnstile's arm turns a third of the way round.
    if (armTurn > 0) {
      const d = Math.min(armTurn, step * 5);
      arm.rotation.x += d;
      armTurn -= d;
    }

    // The hatch cycle: the crate rides the ledge, the hatch opens, takes it, shuts.
    const before = hatchT;
    hatchT = (hatchT + step) % HATCH_CYCLE;
    const t = hatchT;
    const ride = clamp(t / 5, 0, 1);
    const inside = clamp((t - 5.6) / 1.0, 0, 1);
    crate.visible = t < 6.6;
    crate.position.set(PX + 0.4 - inside * 1.0, H.ledgeY + 0.16, H.from + (H.z - H.from) * ride);
    const open = t < 5 ? 0 : t < 5.6 ? (t - 5) / 0.6 : t < 6.6 ? 1 : t < 7.2 ? 1 - (t - 6.6) / 0.6 : 0;
    hatch.position.y = H.y + open * 0.68;
    if (near(p, PX + 3, H.z, 14)) {
      if (before < 5 && t >= 5) sound('click');
      if (before < 6.6 && t >= 6.6) sound('doorShut');
    }

    // Two knocks from behind the shutter.
    if (pending) {
      pending.t -= step;
      if (pending.t <= 0) {
        sound('knock');
        pending.knocks--;
        if (pending.knocks > 0) pending.t = 0.4;
        else {
          if (near(p, COR.x1, AZ, 16)) say(pick(SHUTTER_ANSWER));
          pending = null;
        }
      }
    }
  }

  // A new day: the chair is closer to the shutter, the light under it may be off.
  function reset({ day = 1 } = {}) {
    const d = Math.max(1, Math.floor(num(day, 1)));
    today = d;
    underLooked = false;
    steps.cold = false;
    steps.have = false;
    steps.wait = -1;
    chair.position.x = -68 - ((d - 1) % 6) * 1.5;
    chairSolid.minX = chair.position.x - 0.24;
    chairSolid.maxX = chair.position.x + 0.24;
    chair.rotation.y = Math.PI + (rand() - 0.5) * 0.5;
    shutterLit = d === 1 || rand() > 0.3;
    glow.emissive.set(shutterLit ? '#fff6dc' : '#1a1812');
    glow.color.set(shutterLit ? '#ffffff' : '#3a3833');
    pending = null;
    armTurn = 0;
    swingAmp = 0;
    slotUses = 0;
  }

  // How loud the hum and the station's own quiet are where the player stands.
  function layers(player) {
    const p = posOf(player);
    if (!p) return { hum: 0, station: 0 };
    // The hum: from 40 m away, loudest against the wall.
    const dx = Math.max(0, p.x - PX, -72 - p.x);
    const dz = Math.max(0, p.z - -59.5, -95.5 - p.z);
    const hum = clamp(1 - Math.hypot(dx, dz) / 40, 0, 1);
    // The station: rises from the forecourt to the shutter, fades within 20 m outside it.
    const ox = Math.max(0, p.x - -41, COR.x1 - p.x);
    const oz = Math.max(0, p.z - -13, -39.5 - p.z);
    const along = clamp((-41 - clamp(p.x, COR.x1, -41)) / (-41 - COR.x1), 0, 1);
    const station = clamp((0.15 + 0.85 * along) * (1 - Math.hypot(ox, oz) / 20), 0, 1);
    return { hum: num(hum * hum, 0), station: num(station, 0) };
  }

  reset({ day: 1 });
  return { parts: [st, pr, yd], anchors, spots, update, reset, layers };
}

// The player as { x, z }: a Vector3, an object with .position, or nothing. The answer is one
// shared object, so that update() makes no garbage every frame; read it before the next call.
const seenAt = { x: 0, z: 0 };
function posOf(player) {
  const p = player && player.position ? player.position : player;
  if (!p) return null;
  const x = num(p.x, NaN);
  const z = num(p.z, NaN);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  seenAt.x = x;
  seenAt.z = z;
  return seenAt;
}

// A box painted one colour, for a batch whose pieces are each coloured separately.
function tintGeo(geo, hex) {
  const col = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// A few boxes merged into one geometry (for the small things that move).
function mergeBoxes(list) {
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  for (const g of list) {
    const base = pos.length / 3;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    uv.push(...g.attributes.uv.array);
    for (const i of g.index.array) idx.push(base + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}
