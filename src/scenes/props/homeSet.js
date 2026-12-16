import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawTaxBill } from './kitchenSet.js';

// The player's flat: two small rooms, very tidy, kept by someone careful.
//
//   x -4..0   kitchen and living room: front door (blue, in the -Z wall, toward the street),
//             fridge with the bill, counter and sink, table and one chair, radio, a pale square
//             where a picture hung, the band's charger and coat hooks by the door.
//   x  0..4   bedroom, through an open doorway at z 0.3..1.3: bed, bedside clock, wardrobe,
//             window onto a painted street (with a real camera outside that turns to look in),
//             and a second door in the +Z wall that opens onto bricks.
//
// Every colour is baked into the geometry, so all the still parts are one mesh and each thing
// that moves is one more: about 16 draw calls in all. The scene supplies the lights.

export const HOME = { W: 8, D: 4.5, H: 2.5 };
export const FRONT_DOOR_COLOR = '#5b9bc9'; // the only blue door on the street

const C = {
  wall: '#ecebe6',
  floor: '#d8d3c8',
  ceiling: '#f4f3f0',
  white: '#f2f2ef',
  gap: '#b9bab6',
  top: '#9a9c9a',
  steel: '#a7abb0',
  dark: '#35383c',
  wood: '#d9c7a6',
  linen: '#f4f4f0',
  blanket: '#a9b3bd',
  coat: '#8e9196',
  carton: '#c2c4c4',
  lamp: '#fbfbf6',
  grey: '#c9cbcc',
  blue: FRONT_DOOR_COLOR,
  red: '#c8302c',
  scarf: '#b0302a',
  green: '#5bea6b',
  outside: '#f4f6f0',
  water: '#cfe2ee',
  oldFloor: '#f1efe8', // paler than the floor: what it was before the painting began
  card: '#b89a72', // cardboard
  paper: '#f7f5ee',
  phone: '#e7e2d6',
};

function makeCanvas(w, h) {
  if (typeof document === 'undefined' || !document.createElement) return [null, null];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext ? c.getContext('2d') : null;
  return [c, g];
}

function canvasTexture(canvas) {
  if (!canvas) return null;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// The note on the fridge before there is a bill: a few lines of handwriting, too small to
// read from across the room (the close-up has the words).
export function drawFridgeNote(into = null) {
  let c = into;
  let g = null;
  try {
    if (c && typeof c.getContext === 'function') {
      c.width = 256;
      c.height = 320;
      g = c.getContext('2d');
    } else [c, g] = makeCanvas(256, 320);
    if (!c || !g) return c;
    g.fillStyle = '#fbfaf3';
    g.fillRect(0, 0, 256, 320);
    g.strokeStyle = 'rgba(30, 43, 79, 0.85)';
    g.lineWidth = 5;
    for (const [y, w] of [[70, 170], [120, 120], [190, 150], [235, 90]]) {
      g.beginPath();
      g.moveTo(34, y);
      for (let x = 34; x < 34 + w; x += 8) g.lineTo(x, y - ((x * 7) % 9));
      g.stroke();
    }
  } catch (e) {
    // a blank note is still a note
  }
  return c;
}

// The bedside clock: green digits on black. Redraws `into` when given.
function drawClock(text, into = null) {
  const [c, g] = into ? [into, into.getContext('2d')] : makeCanvas(128, 64);
  if (!c || !g) return c;
  try {
    g.fillStyle = '#141616';
    g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#6bf07a';
    g.font = "bold 40px 'Courier New', monospace";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 64, 34);
  } catch (e) {
    // dark face
  }
  return c;
}

// The street, painted: identical houses with identical doors, one blue, and lampposts.
function drawStreet() {
  const [c, g] = makeCanvas(512, 256);
  if (!c || !g) return c;
  try {
    g.fillStyle = '#e8eef2';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#cfd2d0';
    g.fillRect(0, 196, 512, 60); // the road
    g.fillStyle = '#e9e7e0';
    g.fillRect(0, 188, 512, 10); // kerb
    for (let i = 0; i < 6; i++) {
      const x = 8 + i * 86;
      g.fillStyle = '#f1efe9';
      g.fillRect(x, 96, 72, 92);
      g.fillStyle = '#b7b9b8';
      g.beginPath();
      g.moveTo(x - 4, 98);
      g.lineTo(x + 36, 64);
      g.lineTo(x + 76, 98);
      g.fill();
      g.fillStyle = '#8a8d90';
      g.fillRect(x + 28, 140, 18, 48);
      g.fillStyle = '#d6dde2';
      g.fillRect(x + 8, 112, 16, 16);
      g.fillRect(x + 50, 112, 16, 16);
    }
    g.fillStyle = '#55595d';
    for (const x of [92, 350]) g.fillRect(x, 70, 4, 126);
  } catch (e) {
    // a pale sky is fine
  }
  return c;
}

// Brick, very neat, behind the second door.
function drawBricks() {
  const [c, g] = makeCanvas(128, 128);
  if (!c || !g) return c;
  try {
    g.fillStyle = '#d8d2c8';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#9c5b48';
    for (let r = 0; r < 8; r++) {
      const off = r % 2 ? 16 : 0;
      for (let x = -32 + off; x < 128; x += 32) g.fillRect(x + 1, r * 16 + 1, 30, 14);
    }
  } catch (e) {
    // mortar only
  }
  return c;
}

// The kitchen clock: a round white face with two hands, redrawn once a game minute.
function drawWallClock(minutes, into = null) {
  const [c, g] = into ? [into, into.getContext('2d')] : makeCanvas(128, 128);
  if (!c || !g) return c;
  try {
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#f7f6f2';
    g.beginPath();
    g.arc(64, 64, 60, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#3a3d40';
    g.stroke();
    g.fillStyle = '#3a3d40';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r0 = i % 3 ? 50 : 44;
      g.save();
      g.translate(64 + Math.sin(a) * ((r0 + 54) / 2), 64 - Math.cos(a) * ((r0 + 54) / 2));
      g.rotate(a);
      g.fillRect(-2, -(54 - r0) / 2, 4, 54 - r0);
      g.restore();
    }
    const m = ((Math.floor(Number(minutes) || 0) % 1440) + 1440) % 1440;
    const hand = (a, len, w) => {
      g.lineWidth = w;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(64, 64);
      g.lineTo(64 + Math.sin(a) * len, 64 - Math.cos(a) * len);
      g.stroke();
    };
    hand(((m % 720) / 720) * Math.PI * 2, 30, 7);
    hand(((m % 60) / 60) * Math.PI * 2, 46, 4);
  } catch (e) {
    // a face with no hands
  }
  return c;
}

// The tear-off calendar: the weekday in big letters, the torn stubs of the days before.
function drawCalendar(weekdayName, into = null) {
  const [c, g] = into ? [into, into.getContext('2d')] : makeCanvas(128, 160);
  if (!c || !g) return c;
  try {
    g.fillStyle = '#fbfaf5';
    g.fillRect(0, 0, 128, 160);
    g.fillStyle = '#6f7478';
    g.fillRect(0, 0, 128, 26);
    g.fillStyle = '#e9e7e0';
    for (let x = 6; x < 128; x += 12) g.fillRect(x, 26, 6, 5); // torn stubs
    const name = String(weekdayName || 'MONDAY').toUpperCase();
    g.fillStyle = '#2f3236';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 34;
    g.font = `bold ${size}px 'Helvetica Neue', Arial, sans-serif`;
    while (size > 14 && g.measureText(name).width > 116) {
      size -= 2;
      g.font = `bold ${size}px 'Helvetica Neue', Arial, sans-serif`;
    }
    g.fillText(name, 64, 92);
    g.fillStyle = '#b9bab6';
    g.fillRect(24, 128, 80, 3);
  } catch (e) {
    // a blank page
  }
  return c;
}

// What the peephole shows: a round, bent view of the step. `who` is 'neighbour',
// 'observer', 'pair', 'officials' or 'eye'.
export function drawPeephole(who = 'neighbour', into = null) {
  let c = into;
  let g = null;
  try {
    if (c && typeof c.getContext === 'function') {
      c.width = 512;
      c.height = 512;
      g = c.getContext('2d');
    } else [c, g] = makeCanvas(512, 512);
    if (!c || !g) return c;
    g.fillStyle = '#050606';
    g.fillRect(0, 0, 512, 512);
    g.save();
    g.beginPath();
    g.arc(256, 256, 230, 0, Math.PI * 2);
    g.clip();
    const sky = g.createRadialGradient(256, 200, 20, 256, 256, 260);
    sky.addColorStop(0, '#f6f7f2');
    sky.addColorStop(1, '#9ea4a6');
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#c9cbc6';
    g.fillRect(0, 380, 512, 132); // the step
    if (who === 'eye') {
      g.fillStyle = '#d9c3b2';
      g.fillRect(0, 0, 512, 512);
      g.fillStyle = '#f4f1ea';
      g.beginPath();
      g.ellipse(256, 256, 200, 110, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#5a5f63';
      g.beginPath();
      g.arc(256, 256, 84, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0b0c0d';
      g.beginPath();
      g.arc(256, 256, 40, 0, Math.PI * 2);
      g.fill();
    } else {
      // Figures, wide in the middle and thin at the edges, as through a fisheye.
      const figure = (x, coat, tall, clip) => {
        g.fillStyle = coat;
        g.beginPath();
        g.ellipse(x, 400, 92 * tall, 190 * tall, 0, Math.PI, 0);
        g.fill();
        g.fillStyle = '#c7ab97';
        g.beginPath();
        g.arc(x, 196 - (tall - 1) * 60, 56 * tall, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#26282a';
        for (const s of [-1, 1]) g.fillRect(x + s * 20 * tall - 5, 188 - (tall - 1) * 60, 10, 8);
        if (clip) {
          g.fillStyle = '#e8e4d8';
          g.fillRect(x - 40, 300, 70, 90);
        }
      };
      if (who === 'officials') {
        figure(170, '#7c7f82', 1.05, false);
        figure(345, '#7c7f82', 1.1, false);
      } else if (who === 'pair') {
        figure(165, '#6b7178', 0.95, false);
        figure(340, '#5d6670', 1.05, true);
      } else figure(256, who === 'observer' ? '#5d6670' : '#7a6f66', 1.1, who === 'observer');
    }
    g.restore();
    const rim = g.createRadialGradient(256, 256, 170, 256, 256, 232);
    rim.addColorStop(0, 'rgba(0,0,0,0)');
    rim.addColorStop(1, 'rgba(0,0,0,0.85)');
    g.fillStyle = rim;
    g.beginPath();
    g.arc(256, 256, 232, 0, Math.PI * 2);
    g.fill();
  } catch (e) {
    // a dark lens
  }
  return c;
}

// The drawing under the table: crayon, a house with a blue door, three people, one rubbed out.
export function drawChildDrawing(into = null) {
  let c = into;
  let g = null;
  try {
    if (c && typeof c.getContext === 'function') {
      c.width = 512;
      c.height = 384;
      g = c.getContext('2d');
    } else [c, g] = makeCanvas(512, 384);
    if (!c || !g) return c;
    g.fillStyle = '#f7f3e6';
    g.fillRect(0, 0, 512, 384);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const line = (col, w, pts) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.stroke();
    };
    line('#6d6f72', 6, [60, 300, 60, 160, 170, 90, 280, 160, 280, 300, 60, 300]); // the house
    g.fillStyle = '#4f8fc4';
    g.fillRect(145, 220, 50, 80); // the blue door
    line('#e0b23c', 6, [420, 40, 420, 40]);
    g.strokeStyle = '#e0b23c';
    g.beginPath();
    g.arc(430, 60, 26, 0, Math.PI * 2);
    g.stroke();
    // Three people holding hands.
    const person = (x, h, col) => {
      g.strokeStyle = col;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(x, 330 - h, 14, 0, Math.PI * 2);
      g.stroke();
      line(col, 5, [x, 344 - h, x, 350 - h * 0.35, x - 14, 362, x, 350 - h * 0.35, x + 14, 362]);
      line(col, 5, [x - 24, 352 - h * 0.7, x + 24, 352 - h * 0.7]);
    };
    person(330, 90, '#3b4a6b');
    person(390, 60, '#3b4a6b');
    person(450, 90, '#3b4a6b');
    // The third has been rubbed out: a grey smudge over it.
    g.fillStyle = 'rgba(214, 208, 192, 0.92)';
    g.beginPath();
    g.ellipse(450, 300, 40, 70, 0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(214, 208, 192, 0.9)';
    g.fillRect(380, 350, 110, 26); // the name, rubbed out
  } catch (e) {
    // a blank page
  }
  return c;
}

// --- Geometry with its colour baked in --------------------------------------------------------
function createPainter() {
  const list = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color();
  function put(color, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    q.setFromEuler(e.set(rx, ry, rz));
    m.compose(p.set(x, y, z), q, one);
    geo.applyMatrix4(m);
    col.set(color);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = col.r;
      arr[i * 3 + 1] = col.g;
      arr[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    list.push(geo);
  }
  const box = (color, w, h, d, x, y, z, ry = 0, rz = 0) => put(color, new THREE.BoxGeometry(w, h, d), x, y, z, 0, ry, rz);
  // A box given by its extents, which is how most of the room is measured.
  const span = (color, x0, x1, y0, y1, z0, z1) =>
    box(color, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  function mesh(material, name) {
    if (!list.length) return null;
    let geo = null;
    try {
      geo = list.length > 1 ? mergeGeometries(list) : list[0];
    } catch (err) {
      geo = null;
    }
    if (!geo) return null;
    if (geo !== list[0]) list.forEach((g) => g.dispose());
    list.length = 0;
    const out = new THREE.Mesh(geo, material);
    out.name = name;
    return out;
  }
  return { put, box, span, mesh };
}

export function buildHome(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const { H } = HOME;
  const group = new THREE.Group();
  group.name = 'home';

  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const S = createPainter(); // still, lit
  const G = createPainter(); // still, unlit

  // --- Shell ------------------------------------------------------------------------------------
  const T = 0.1;
  const X0 = -4;
  const X1 = 4;
  const Z0 = -2.25;
  const Z1 = 2.25;
  const dH = 2.05; // door height
  S.span(C.floor, X0, X1, -T, 0, Z0, Z1);
  S.span(C.ceiling, X0, X1, H, H + T, Z0, Z1);
  // North wall (-Z), with the front door at x -3.35..-2.45.
  const fd0 = -3.35;
  const fd1 = -2.45;
  S.span(C.wall, X0 - T, fd0, 0, H, Z0 - T, Z0);
  S.span(C.wall, fd1, X1 + T, 0, H, Z0 - T, Z0);
  S.span(C.wall, fd0, fd1, dH, H, Z0 - T, Z0);
  // South wall (+Z), with the second door at x 0.6..1.45.
  const sd0 = 0.6;
  const sd1 = 1.45;
  S.span(C.wall, X0 - T, sd0, 0, H, Z1, Z1 + T);
  S.span(C.wall, sd1, X1 + T, 0, H, Z1, Z1 + T);
  S.span(C.wall, sd0, sd1, dH, H, Z1, Z1 + T);
  // West wall, plain.
  S.span(C.wall, X0 - T, X0, 0, H, Z0, Z1);
  // East wall, with the window at z -1.2..0, y 0.95..2.05.
  const wz0 = -1.2;
  const wz1 = 0;
  const wy0 = 0.95;
  const wy1 = 2.05;
  S.span(C.wall, X1, X1 + T, 0, H, Z0, wz0);
  S.span(C.wall, X1, X1 + T, 0, H, wz1, Z1);
  S.span(C.wall, X1, X1 + T, 0, wy0, wz0, wz1);
  S.span(C.wall, X1, X1 + T, wy1, H, wz0, wz1);
  // The wall between the rooms, with an open doorway at z 0.3..1.3.
  const pz0 = 0.3;
  const pz1 = 1.3;
  S.span(C.wall, -0.05, 0.05, 0, H, Z0, pz0);
  S.span(C.wall, -0.05, 0.05, 0, H, pz1, Z1);
  S.span(C.wall, -0.05, 0.05, dH, H, pz0, pz1);
  for (const z of [pz0, pz1]) S.span(C.white, -0.07, 0.07, 0, dH, z - 0.03, z + 0.03);
  S.span(C.white, -0.07, 0.07, dH, dH + 0.05, pz0 - 0.03, pz1 + 0.03);
  // Skirting, all round, so the rooms do not look like boxes.
  S.span(C.white, X0, X1, 0, 0.08, Z0, Z0 + 0.015);
  S.span(C.white, X0, X1, 0, 0.08, Z1 - 0.015, Z1);
  // A lamp in the middle of each ceiling: a mesh of its own, so it can glow at night.
  const lampP = createPainter();
  for (const x of [-2, 2]) {
    lampP.put(C.lamp, new THREE.CylinderGeometry(0.22, 0.26, 0.08, 16), x, H - 0.04, 0);
  }
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#d9d8d2' });
  const lamps = lampP.mesh(lampMat, 'home-lamps');
  if (lamps) group.add(lamps);

  // --- Front door: bright street behind it, white casing ---------------------------------------
  // The light outside is a plane well back from the step, so a visitor fits in between; its
  // colour follows the hour.
  const outsideMat = new THREE.MeshBasicMaterial({ color: C.outside });
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.2), outsideMat);
  outside.position.set((fd0 + fd1) / 2, 1.5, Z0 - 1.5);
  outside.name = 'home-outside';
  group.add(outside);
  S.span('#cfd1cc', fd0 - 1.6, fd1 + 1.6, -0.02, 0, Z0 - 1.5, Z0 - T); // the step and the pavement
  S.span(C.white, fd0 - 0.06, fd0, 0, dH + 0.06, Z0, Z0 + 0.03);
  S.span(C.white, fd1, fd1 + 0.06, 0, dH + 0.06, Z0, Z0 + 0.03);
  S.span(C.white, fd0 - 0.06, fd1 + 0.06, dH, dH + 0.06, Z0, Z0 + 0.03);
  S.span(C.grey, fd0 + 0.1, fd1 - 0.1, 0, 0.004, Z0 + 0.03, Z0 + 0.6); // a doormat

  // Coat hooks, one coat, and the band's charger, on the west wall by the door.
  for (const hz of [-1.85, -1.6, -1.35]) {
    S.span(C.dark, X0, X0 + 0.01, 1.48, 1.53, hz - 0.012, hz + 0.012);
    S.box(C.dark, 0.07, 0.012, 0.012, X0 + 0.04, 1.51, hz, 0, 0.35);
  }
  S.span(C.coat, X0 + 0.02, X0 + 0.14, 0.75, 1.5, -1.85 - 0.22, -1.85 + 0.22);
  S.span(C.white, X0, X0 + 0.15, 1.08, 1.1, -1.2, -0.8);
  S.span(C.dark, X0 + 0.04, X0 + 0.11, 1.1, 1.145, -1.03, -0.97);
  G.span(C.green, X0 + 0.11, X0 + 0.114, 1.13, 1.138, -1.004, -0.996);

  // --- Fridge (body; the door moves) ------------------------------------------------------------
  const fx0 = -2.05;
  const fx1 = -1.35;
  const fFront = -1.55;
  const fTop = 1.8;
  S.span(C.white, fx0, fx1, 0, 0.05, Z0, fFront); // floor of it
  S.span(C.white, fx0, fx1, fTop - 0.05, fTop, Z0, fFront);
  S.span(C.white, fx0, fx0 + 0.04, 0, fTop, Z0, fFront);
  S.span(C.white, fx1 - 0.04, fx1, 0, fTop, Z0, fFront);
  S.span(C.white, fx0, fx1, 0, fTop, Z0, Z0 + 0.04);
  S.span(C.grey, fx0 + 0.04, fx1 - 0.04, 0.68, 0.7, Z0 + 0.04, fFront - 0.02);
  S.span(C.grey, fx0 + 0.04, fx1 - 0.04, 1.18, 1.2, Z0 + 0.04, fFront - 0.02);
  // Eight identical grey cartons, four to a shelf.
  for (const sy of [0.7, 1.2]) {
    for (let i = 0; i < 4; i++) {
      S.box(C.carton, 0.12, 0.22, 0.12, fx0 + 0.12 + i * 0.155, sy + 0.11, -1.85);
    }
  }

  // --- Counter, sink and tap --------------------------------------------------------------------
  const cx0 = -1.25;
  const cx1 = -0.08;
  const cTop = 0.92;
  const cFront = -1.65;
  S.span(C.white, cx0, cx1, 0.06, cTop - 0.04, Z0, cFront);
  S.span(C.gap, cx0, cx1, 0, 0.06, Z0, cFront - 0.05);
  S.span(C.top, cx0 - 0.01, cx1 + 0.01, cTop - 0.04, cTop, Z0, cFront + 0.03);
  S.span(C.gap, -0.67, -0.665, 0.1, cTop - 0.08, cFront, cFront + 0.004);
  S.span(C.white, cx0, cx1, 1.45, 2.1, Z0, Z0 + 0.34); // wall cupboard
  S.span(C.gap, -0.67, -0.665, 1.47, 2.08, Z0 + 0.34, Z0 + 0.344);
  const sinkX = -0.65;
  S.span(C.steel, sinkX - 0.22, sinkX + 0.22, cTop, cTop + 0.006, -2.13, -1.75);
  S.span(C.gap, sinkX - 0.18, sinkX + 0.18, cTop + 0.002, cTop + 0.008, -2.1, -1.78);
  S.put(C.steel, new THREE.CylinderGeometry(0.012, 0.012, 0.25, 8), sinkX, cTop + 0.125, -2.17);
  S.span(C.steel, sinkX - 0.012, sinkX + 0.012, cTop + 0.23, cTop + 0.25, -2.17, -2.02);
  const tapPos = new THREE.Vector3(sinkX, cTop + 0.23, -2.03);

  // --- Table, and the chair (a mesh of its own: it can be moved) --------------------------------
  const tx = -2.2;
  const tz = 0.8;
  const tTop = 0.74;
  S.span(C.wood, tx - 0.4, tx + 0.4, tTop - 0.035, tTop, tz - 0.35, tz + 0.35);
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) S.box(C.wood, 0.045, tTop - 0.035, 0.045, tx + a * 0.35, (tTop - 0.035) / 2, tz + b * 0.3);
  }
  S.put(C.white, new THREE.CylinderGeometry(0.1, 0.06, 0.012, 14), tx, tTop + 0.006, tz - 0.1); // one plate
  const chairP = createPainter();
  const seatTop = 0.47;
  chairP.box(C.wood, 0.42, 0.04, 0.42, 0, seatTop - 0.02, 0);
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) chairP.box(C.wood, 0.035, seatTop - 0.04, 0.035, a * 0.18, (seatTop - 0.04) / 2, b * 0.18);
    chairP.box(C.wood, 0.035, 0.45, 0.035, a * 0.18, seatTop + 0.225, 0.18);
  }
  chairP.box(C.wood, 0.42, 0.12, 0.025, 0, seatTop + 0.38, 0.18);
  const chair = chairP.mesh(solid, 'home-chair');
  const chairAt = { x: tx, z: 1.55 };
  if (chair) {
    chair.position.set(chairAt.x, 0, chairAt.z);
    group.add(chair);
  }

  // --- Low cabinet and the radio on the south wall ---------------------------------------------
  S.span(C.white, -1.4, -0.6, 0.12, 0.75, 1.85, Z1);
  S.span(C.white, -1.4, -1.36, 0, 0.12, 1.85, Z1);
  S.span(C.white, -0.64, -0.6, 0, 0.12, 1.85, Z1);
  S.span(C.gap, -1.003, -0.997, 0.1, 0.72, 1.846, 1.85);
  const radioPos = new THREE.Vector3(-1.0, 0.86, 2.05);
  S.span(C.wood, -1.17, -0.83, 0.75, 0.95, 1.95, 2.17);
  S.span(C.grey, -1.13, -0.97, 0.79, 0.91, 1.948, 1.95);
  S.put(C.dark, new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12), -0.9, 0.85, 1.945, Math.PI / 2);
  S.put(C.steel, new THREE.CylinderGeometry(0.003, 0.003, 0.4, 4), -0.86, 1.13, 2.1, 0, 0, -0.3);

  // --- Bed, bedside table and clock -------------------------------------------------------------
  const bx0 = 2.4;
  const bx1 = 3.4;
  const bz0 = 0.25;
  const bz1 = 2.2;
  S.span(C.white, bx0, bx1, 0.08, 0.35, bz0, bz1);
  S.span(C.linen, bx0 + 0.02, bx1 - 0.02, 0.35, 0.5, bz0 + 0.02, bz1 - 0.02);
  S.span(C.blanket, bx0 - 0.01, bx1 + 0.01, 0.3, 0.53, bz0, 1.55);
  S.span(C.linen, bx0 + 0.15, bx1 - 0.15, 0.5, 0.62, 1.75, 2.12); // pillow
  S.span(C.white, bx0, bx1, 0, 0.95, bz1, Z1); // headboard
  const clockPos = new THREE.Vector3(3.72, 0.6, 1.95);
  S.span(C.white, 3.5, 3.95, 0, 0.5, 1.75, Z1);
  S.span(C.gap, 3.5, 3.95, 0.3, 0.305, 1.745, 1.75);
  S.span(C.dark, 3.62, 3.84, 0.5, 0.62, 1.88, 2.0);

  // --- Wardrobe (hollow; the two doors move) ----------------------------------------------------
  const wx0 = 2.5;
  const wx1 = 3.8;
  const wFront = -1.65;
  const wTop = 2.0;
  // It stands on four short feet. Under it, where no painter could reach, the floor is the
  // colour it used to be.
  S.span(C.white, wx0, wx1, 0.11, 0.15, Z0, wFront);
  for (const fx of [wx0 + 0.04, wx1 - 0.08]) for (const fz of [Z0 + 0.04, wFront - 0.08]) S.span(C.white, fx, fx + 0.04, 0, 0.11, fz, fz + 0.04);
  S.span(C.oldFloor, wx0 + 0.02, wx1 - 0.02, 0, 0.002, Z0 + 0.02, wFront + 0.03);
  S.span(C.white, wx0, wx1, wTop - 0.04, wTop, Z0, wFront);
  S.span(C.white, wx0, wx0 + 0.03, 0, wTop, Z0, wFront);
  S.span(C.white, wx1 - 0.03, wx1, 0, wTop, Z0, wFront);
  S.span(C.white, wx0, wx1, 0, wTop, Z0, Z0 + 0.03);
  S.put(C.steel, new THREE.CylinderGeometry(0.012, 0.012, wx1 - wx0 - 0.06, 8), (wx0 + wx1) / 2, 1.78, -1.95, 0, 0, Math.PI / 2);
  // Seven identical grey coats, side on, in eight evenly spaced places (the last is empty).
  const slot = (i) => wx0 + 0.13 + i * 0.148;
  for (let i = 0; i < 7; i++) {
    S.span(C.coat, slot(i) - 0.045, slot(i) + 0.045, 0.75, 1.72, -2.17, -1.73);
    S.span(C.dark, slot(i) - 0.006, slot(i) + 0.006, 1.72, 1.79, -1.96, -1.94);
  }
  // The coat that is not yours: same coat, a red scarf over it.
  const oddP = createPainter();
  oddP.span(C.coat, -0.045, 0.045, 0.75, 1.72, -0.22, 0.22);
  oddP.span(C.dark, -0.006, 0.006, 1.72, 1.79, -0.01, 0.01);
  oddP.span(C.scarf, -0.055, 0.055, 1.3, 1.66, -0.08, 0.08);
  const oddCoat = oddP.mesh(solid, 'home-oddCoat');
  if (oddCoat) {
    oddCoat.position.set(slot(7), 0, -1.95);
    oddCoat.visible = false;
    group.add(oddCoat);
  }

  // --- Window, and outside it the camera ------------------------------------------------------
  const fw = 0.05;
  const wzc = (wz0 + wz1) / 2;
  const wyc = (wy0 + wy1) / 2;
  S.span(C.white, X1 - 0.04, X1 + 0.02, wy1, wy1 + fw, wz0 - fw, wz1 + fw);
  S.span(C.white, X1 - 0.04, X1 + 0.02, wy0 - fw, wy0, wz0 - fw, wz1 + fw);
  S.span(C.white, X1 - 0.04, X1 + 0.02, wy0, wy1, wz0 - fw, wz0);
  S.span(C.white, X1 - 0.04, X1 + 0.02, wy0, wy1, wz1, wz1 + fw);
  S.span(C.white, X1 - 0.03, X1 + 0.01, wy0, wy1, wzc - 0.015, wzc + 0.015);
  S.span(C.white, X1 - 0.14, X1, wy0 - 0.07, wy0 - 0.04, wz0 - 0.1, wz1 + 0.1); // sill
  // Outside: the lamppost, then the painted street beyond.
  const camBase = new THREE.Vector3(5.2, 2.55, -0.5);
  S.put(C.dark, new THREE.CylinderGeometry(0.06, 0.07, 3.2, 8), 5.6, 1.6, -0.5);
  S.span(C.dark, 5.2, 5.6, 2.72, 2.78, -0.53, -0.47);
  // Pavement under the window, so looking down out of it does not show nothing.
  G.span('#d9dbd6', X1 + T, 7.5, -0.02, 0, -5, 4);
  const viewTex = canvasTexture(drawStreet());
  const viewMat = new THREE.MeshBasicMaterial(viewTex ? { map: viewTex } : { color: '#e8eef2' });
  const view = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5).rotateY(-Math.PI / 2), viewMat);
  view.position.set(7.5, 1.7, -0.6);
  view.name = 'home-view';
  group.add(view);
  // One window across the street that is lit after dark. Only one.
  const litWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.34).rotateY(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffd98a' }),
  );
  litWindow.position.set(7.45, 1.8, -1.6);
  litWindow.visible = false;
  litWindow.name = 'home-litWindow';
  group.add(litWindow);
  // The camera's head, a pivot that yaws and pitches toward whoever is inside.
  const camP = createPainter();
  camP.span(C.dark, -0.07, 0.07, -0.07, 0.07, -0.2, 0.1);
  camP.span(C.dark, -0.02, 0.02, 0.07, 0.2, -0.02, 0.02);
  camP.put(C.dark, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), 0, 0, -0.21, Math.PI / 2);
  camP.span(C.red, 0.03, 0.05, 0.03, 0.05, -0.236, -0.23);
  const camHead = new THREE.Group();
  camHead.name = 'home-camera';
  camHead.rotation.order = 'YXZ';
  camHead.position.copy(camBase);
  const camMesh = camP.mesh(solid, 'home-cameraHead');
  if (camMesh) camHead.add(camMesh);
  group.add(camHead);

  // --- The pale square where a picture hung (west wall) ----------------------------------------
  const squarePos = new THREE.Vector3(X0 + 0.005, 1.55, 0.8);
  const square = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.5).rotateY(Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#f6f5f1' }),
  );
  square.position.copy(squarePos);
  square.name = 'home-square';
  group.add(square);
  S.span(C.dark, X0, X0 + 0.01, 1.84, 1.85, 0.795, 0.805); // the nail is still there

  // --- Light switch, bedroom side of the doorway -----------------------------------------------
  const switchPos = new THREE.Vector3(0.06, 1.2, 1.5);
  S.span(C.white, 0.05, 0.065, 1.14, 1.26, 1.46, 1.54);
  S.span(C.gap, 0.065, 0.075, 1.18, 1.22, 1.49, 1.51);

  // --- Bricks behind the second door -------------------------------------------------------------
  const brickTex = canvasTexture(drawBricks());
  if (brickTex) {
    brickTex.wrapS = THREE.RepeatWrapping;
    brickTex.wrapT = THREE.RepeatWrapping;
    brickTex.repeat.set(1.6, 3.6);
  }
  const bricks = new THREE.Mesh(
    new THREE.PlaneGeometry(sd1 - sd0 + 0.2, dH + 0.1).rotateY(Math.PI),
    new THREE.MeshLambertMaterial(brickTex ? { map: brickTex } : { color: '#9c5b48' }),
  );
  bricks.position.set((sd0 + sd1) / 2, (dH + 0.1) / 2, Z1 + 0.14);
  bricks.name = 'home-bricks';
  group.add(bricks);
  S.span(C.white, sd0 - 0.06, sd0, 0, dH + 0.06, Z1 - 0.03, Z1);
  S.span(C.white, sd1, sd1 + 0.06, 0, dH + 0.06, Z1 - 0.03, Z1);
  S.span(C.white, sd0 - 0.06, sd1 + 0.06, dH, dH + 0.06, Z1 - 0.03, Z1);

  // --- The bill on the fridge door, and the door leaves -----------------------------------------
  const billCanvas = drawFridgeNote();
  const billTex = canvasTexture(billCanvas);
  const billMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.31),
    new THREE.MeshBasicMaterial(billTex ? { map: billTex } : { color: '#fbfaf3' }),
  );
  billMesh.name = 'home-bill';

  // A leaf in a pivot at its hinge; it runs along the pivot's +X, `thick` along Z.
  function leaf(name, width, height, color, handleSide, extra) {
    const P = createPainter();
    P.span(color, 0.005, width - 0.005, 0, height, -0.02, 0.02);
    if (handleSide) {
      for (const s of [1, -1]) {
        P.span(C.steel, width - 0.1, width - 0.08, 0.98, 1.02, s * 0.02, s * 0.05);
        P.span(C.steel, width - 0.2, width - 0.08, 0.99, 1.01, s * 0.045, s * 0.06);
      }
    }
    if (extra) extra(P);
    const pivot = new THREE.Group();
    pivot.name = name;
    const m = P.mesh(solid, `${name}-leaf`);
    if (m) pivot.add(m);
    group.add(pivot);
    return pivot;
  }

  // Front door: hinge at x -3.35, swings into the room (+Z).
  const frontDoor = leaf('home-frontDoor', fd1 - fd0, dH - 0.01, C.blue, true, (P) => {
    P.span('#4a86b4', 0.12, fd1 - fd0 - 0.12, 1.2, 1.85, 0.02, 0.03);
    P.span('#4a86b4', 0.12, fd1 - fd0 - 0.12, 0.2, 1.05, 0.02, 0.03);
  });
  frontDoor.position.set(fd0, 0, Z0 + 0.03);

  // Second door: hinge at x 1.45, the leaf runs toward -X, swings into the bedroom (-Z).
  const sideDoor = leaf('home-sideDoor', sd1 - sd0, dH - 0.03, '#8a8d90', true);
  sideDoor.position.set(sd1, 0.018, Z1 - 0.03);
  sideDoor.rotation.y = Math.PI;

  // Fridge door: hinge at x -2.05, swings into the room; the bill rides on it.
  const fridgeDoor = leaf('home-fridgeDoor', fx1 - fx0, fTop, C.white, false, (P) => {
    P.span(C.gap, 0.01, fx1 - fx0 - 0.01, 1.15, 1.158, 0.02, 0.024);
    P.span(C.steel, fx1 - fx0 - 0.07, fx1 - fx0 - 0.05, 1.25, 1.6, 0.02, 0.05);
    P.put(C.dark, new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12), 0.3, 1.6, 0.026, Math.PI / 2);
  });
  fridgeDoor.position.set(fx0, 0, fFront + 0.02);
  billMesh.position.set(0.3, 1.45, 0.024);
  billMesh.rotation.z = 0.03;
  fridgeDoor.add(billMesh);

  // Wardrobe doors: hinged at the outer edges, opening outward like a pair of hands.
  const wW = (wx1 - wx0) / 2;
  const wardL = leaf('home-wardrobeL', wW, wTop - 0.19, C.white, false, (P) => {
    P.span(C.steel, wW - 0.05, wW - 0.035, 0.9, 1.15, 0.02, 0.04);
  });
  wardL.position.set(wx0, 0.15, wFront + 0.02);
  const wardR = leaf('home-wardrobeR', wW, wTop - 0.19, C.white, false, (P) => {
    P.span(C.steel, wW - 0.05, wW - 0.035, 0.9, 1.15, -0.04, -0.02);
  });
  wardR.position.set(wx1, 0.15, wFront + 0.02);
  wardR.rotation.y = Math.PI;

  // The tap's running water.
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.008, cTop + 0.23 - (cTop + 0.006), 6),
    new THREE.MeshBasicMaterial({ color: C.water, transparent: true, opacity: 0.7 }),
  );
  water.position.set(sinkX, (cTop + 0.23 + cTop) / 2, -2.03);
  water.visible = false;
  water.name = 'home-water';
  group.add(water);

  // The clock's face.
  const clockTex = canvasTexture(drawClock(o.clock || '07:40'));
  const clockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.09).rotateY(Math.PI),
    new THREE.MeshBasicMaterial(clockTex ? { map: clockTex } : { color: '#141616' }),
  );
  // On the -Z side of the clock body, facing the room.
  clockFace.position.set(3.73, 0.56, 1.877);
  clockFace.name = 'home-clock';
  group.add(clockFace);

  // --- The kitchen clock and the calendar, on the kitchen side of the wall between the rooms ---
  const wallClockTex = canvasTexture(drawWallClock(7 * 60));
  const kitchenClock = new THREE.Mesh(
    new THREE.CircleGeometry(0.15, 24).rotateY(-Math.PI / 2),
    new THREE.MeshBasicMaterial(wallClockTex ? { map: wallClockTex, transparent: true } : { color: '#f7f6f2' }),
  );
  kitchenClock.position.set(-0.056, 1.92, -1.05);
  kitchenClock.name = 'home-kitchenClock';
  group.add(kitchenClock);
  const calTex = canvasTexture(drawCalendar('MONDAY'));
  const calendar = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.3).rotateY(-Math.PI / 2),
    new THREE.MeshLambertMaterial(calTex ? { map: calTex } : { color: '#fbfaf5' }),
  );
  calendar.position.set(-0.058, 1.4, -0.45);
  calendar.name = 'home-calendar';
  group.add(calendar);
  S.span(C.dark, -0.07, -0.05, 1.555, 1.57, -0.47, -0.43); // its nail

  // --- The telephone on the west wall, with a little light that blinks while it rings -------
  const phoneZ = -0.3;
  const phoneY = 1.38;
  S.span(C.phone, X0, X0 + 0.07, phoneY - 0.12, phoneY + 0.12, phoneZ - 0.08, phoneZ + 0.08);
  S.span(C.phone, X0 + 0.07, X0 + 0.12, phoneY - 0.11, phoneY + 0.11, phoneZ - 0.1, phoneZ - 0.04); // receiver
  S.span(C.dark, X0 + 0.07, X0 + 0.075, phoneY - 0.05, phoneY + 0.03, phoneZ - 0.01, phoneZ + 0.06); // dial
  S.span(C.dark, X0 + 0.02, X0 + 0.03, 0.08, phoneY - 0.12, phoneZ + 0.04, phoneZ + 0.05); // the cord to the floor
  const phoneLight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.018), new THREE.MeshBasicMaterial({ color: '#4a2a28' }));
  phoneLight.position.set(X0 + 0.075, phoneY + 0.08, phoneZ + 0.05);
  phoneLight.name = 'home-phoneLight';
  group.add(phoneLight);
  const phonePos = new THREE.Vector3(X0 + 0.1, phoneY, phoneZ);

  // --- Things that come and go: the box, the jar, Mom's note, the slip under the door --------
  function extra(name, paint) {
    const P = createPainter();
    paint(P);
    const m = P.mesh(solid, name);
    if (m) group.add(m);
    return m;
  }
  // The box she packed, under the charger by the front door.
  const boxAt = { x0: -3.92, x1: -3.47, z0: -1.12, z1: -0.72, h: 0.38 };
  const box = extra('home-box', (P) => {
    P.span(C.card, boxAt.x0, boxAt.x1, 0, boxAt.h, boxAt.z0, boxAt.z1);
    P.span('#a3875f', boxAt.x0 + 0.01, boxAt.x1 - 0.01, boxAt.h, boxAt.h + 0.004, (boxAt.z0 + boxAt.z1) / 2 - 0.02, (boxAt.z0 + boxAt.z1) / 2 + 0.02); // tape
    P.box(C.card, boxAt.x1 - boxAt.x0, 0.006, 0.18, (boxAt.x0 + boxAt.x1) / 2, boxAt.h + 0.06, boxAt.z1 + 0.06, 0, 0); // a flap left up
    P.span(C.blanket, boxAt.x1 - 0.12, boxAt.x1 - 0.02, boxAt.h - 0.06, boxAt.h + 0.03, boxAt.z0 + 0.05, boxAt.z0 + 0.16); // a sleeve
  });
  if (box) box.visible = false;
  const boxCollider = { minX: 99, maxX: 99, minZ: 99, maxZ: 99 };
  const boxPos = new THREE.Vector3((boxAt.x0 + boxAt.x1) / 2, boxAt.h, (boxAt.z0 + boxAt.z1) / 2);

  // The money jar on the counter: glass, and a stack of coins as tall as what you have.
  const jarX = -0.3;
  const jarZ = -2.0;
  const jar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.17, 14, 1, true),
    new THREE.MeshLambertMaterial({ color: '#dfe9ee', transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
  );
  jar.position.set(jarX, cTop + 0.085, jarZ);
  jar.name = 'home-jar';
  group.add(jar);
  S.put(C.steel, new THREE.CylinderGeometry(0.062, 0.062, 0.015, 14), jarX, cTop + 0.177, jarZ); // the lid
  const coins = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 12).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: '#c9a94f' }));
  coins.position.set(jarX, cTop + 0.002, jarZ);
  coins.name = 'home-coins';
  group.add(coins);
  const jarPos = new THREE.Vector3(jarX, cTop + 0.09, jarZ + 0.06);

  // Mom's note on the table, there when she is out.
  const noteMesh = extra('home-momNote', (P) => {
    P.box(C.paper, 0.15, 0.003, 0.2, tx + 0.15, tTop + 0.002, tz + 0.08, 0.3);
    P.box('#3b4a6b', 0.09, 0.0035, 0.01, tx + 0.15, tTop + 0.003, tz + 0.03, 0.3);
    P.box('#3b4a6b', 0.06, 0.0035, 0.01, tx + 0.14, tTop + 0.003, tz + 0.08, 0.3);
  });
  if (noteMesh) noteMesh.visible = false;
  const notePos = new THREE.Vector3(tx + 0.15, tTop + 0.01, tz + 0.08);
  // A paper slid under the front door onto the mat.
  const slipMesh = extra('home-slip', (P) => P.box(C.paper, 0.2, 0.003, 0.14, fd0 + 0.5, 0.006, Z0 + 0.25, 0.4));
  if (slipMesh) slipMesh.visible = false;
  const slipPos = new THREE.Vector3(fd0 + 0.5, 0.01, Z0 + 0.25);

  // --- Low down, for somebody crawling: small, quiet, wrong --------------------------------------
  // Tally marks scratched on the side of the bed base, near the floor.
  for (let i = 0; i < 9; i++) {
    const z = 0.55 + i * 0.025 + Math.floor(i / 5) * 0.04;
    if (i === 4) S.box('#9d988e', 0.003, 0.004, 0.11, bx0 - 0.002, 0.15, 0.55 + 0.05, 0, 0);
    else S.span('#9d988e', bx0 - 0.004, bx0, 0.12, i === 8 ? 0.15 : 0.18, z, z + 0.004);
  }
  // A drawing, face down on the floor under the table.
  S.box(C.paper, 0.3, 0.003, 0.22, tx - 0.05, 0.002, tz + 0.05, 0.2);
  S.box('#d9d4c4', 0.06, 0.0035, 0.008, tx - 0.05, 0.004, tz + 0.05, 0.2); // crayon showing through
  // Letters tied with string, pushed under the low cabinet (it stands on a plinth with a gap).
  S.box('#efe9da', 0.2, 0.05, 0.14, -1.0, 0.026, 2.0, 0.1);
  S.box('#8a6a4a', 0.21, 0.052, 0.006, -1.0, 0.027, 2.0, 0.1);
  // Light under the door that opens onto bricks.
  // The door stands a little off the floor; the gap glows, and a faint spill reaches the room.
  G.span('#fff4d6', sd0 + 0.03, sd1 - 0.03, 0.001, 0.016, Z1 - 0.045, Z1 - 0.015);
  G.span('#e9dfc6', sd0 + 0.06, sd1 - 0.06, 0.0005, 0.0015, Z1 - 0.2, Z1 - 0.045);
  // One small shoe under the bed.
  S.span('#5a4b3f', 2.95, 3.03, 0, 0.05, 0.9, 1.06);
  S.span('#f2f2ef', 2.97, 3.01, 0.05, 0.052, 0.95, 1.0);

  // Merge the still parts.
  const still = S.mesh(solid, 'home-still');
  if (still) group.add(still);
  const lit = G.mesh(glow, 'home-glow');
  if (lit) group.add(lit);

  // --- Gameplay data ----------------------------------------------------------------------------
  const r = 0.3; // walls are kept this far from the player's centre
  const walkable = [
    { minX: X0 + r, maxX: -0.05 - r, minZ: Z0 + r, maxZ: Z1 - r }, // kitchen and living room
    { minX: 0.05 + r, maxX: X1 - r, minZ: Z0 + r, maxZ: Z1 - r }, // bedroom
    { minX: -0.5, maxX: 0.5, minZ: pz0 + r, maxZ: pz1 - r }, // the doorway between
  ];
  const colliders = [
    { minX: bx0, maxX: bx1, minZ: bz0, maxZ: Z1 }, // bed
    { minX: 3.5, maxX: X1, minZ: 1.75, maxZ: Z1 }, // bedside table
    { minX: wx0, maxX: wx1, minZ: Z0, maxZ: wFront }, // wardrobe
    { minX: fx0, maxX: fx1, minZ: Z0, maxZ: fFront }, // fridge
    { minX: cx0, maxX: cx1, minZ: Z0, maxZ: cFront }, // counter
    { minX: tx - 0.4, maxX: tx + 0.4, minZ: tz - 0.35, maxZ: tz + 0.35 }, // table
    { minX: chairAt.x - 0.22, maxX: chairAt.x + 0.22, minZ: chairAt.z - 0.22, maxZ: chairAt.z + 0.22 }, // chair
    { minX: -1.4, maxX: -0.6, minZ: 1.85, maxZ: Z1 }, // cabinet
    boxCollider, // the packed box, when it is there (moved far away when not)
  ];
  const anchors = {
    // In bed, lying down, and where you stand once up.
    lie: { x: 2.9, z: 1.85, eye: 0.7, yaw: 0, pitch: 1.3 },
    sit: { x: 2.75, z: 1.3, eye: 1.0, yaw: 0.8, pitch: -0.1 },
    stand: { x: 2.0, z: 1.3, eye: 1.6, yaw: Math.PI / 2, pitch: 0 },
    // Come in from the street: just inside the front door, facing into the room.
    homeSpawn: { x: (fd0 + fd1) / 2, z: -1.45, yaw: Math.PI },
    bed: new THREE.Vector3(2.9, 0.6, 1.3),
    underBed: new THREE.Vector3(bx0 - 0.05, 0.12, 0.85),
    frontDoor: new THREE.Vector3(fd1 - 0.1, 1.0, Z0 + 0.06),
    bill: new THREE.Vector3(fx0 + 0.3, 1.45, fFront + 0.05),
    fridge: new THREE.Vector3((fx0 + fx1) / 2, 0.85, fFront + 0.03),
    radio: radioPos,
    wardrobe: new THREE.Vector3((wx0 + wx1) / 2, 1.2, wFront + 0.03),
    sideDoor: new THREE.Vector3(sd0 + 0.1, 1.0, Z1 - 0.06),
    window: new THREE.Vector3(X1, wyc, wzc),
    tap: tapPos,
    square: squarePos,
    lightSwitch: switchPos,
    clock: clockPos,
    camera: camBase,
    phone: phonePos,
    peephole: new THREE.Vector3((fd0 + fd1) / 2, 1.55, Z0 + 0.05),
    box: boxPos,
    jar: jarPos,
    momNote: notePos,
    slip: slipPos,
    // Mom's two places in the kitchen, and where somebody stands on the step outside.
    momSink: { x: -1.0, z: -1.2, yaw: 0 },
    momTable: { x: -1.45, z: 0.25, yaw: Math.PI / 2 },
    step: { x: (fd0 + fd1) / 2, z: Z0 - 0.55 },
    // Low things, for somebody crawling.
    tally: new THREE.Vector3(bx0 - 0.01, 0.2, 0.65),
    oldFloor: new THREE.Vector3((wx0 + wx1) / 2, 0.03, wFront + 0.02),
    drawing: new THREE.Vector3(tx - 0.05, 0.02, tz + 0.05),
    letters: new THREE.Vector3(-1.0, 0.04, 1.95),
    doorLight: new THREE.Vector3((sd0 + sd1) / 2, 0.02, Z1 - 0.03),
    shoe: new THREE.Vector3(2.99, 0.04, 0.98),
  };

  // Whether a straight line from the eye to a thing gets past the wall between the rooms
  // (through the doorway, or not crossing it at all), so nothing is used through a wall.
  const clearLine = (ax, ay, az, bx, by, bz) => {
    if (Math.abs(ax) <= 0.05 || ax < 0 === bx < 0) return true;
    const t = -ax / (bx - ax);
    const z = az + t * (bz - az);
    const y = ay + t * (by - ay);
    return z > pz0 && z < pz1 && y < dH;
  };

  // --- Moving parts -------------------------------------------------------------------------------
  const k01 = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
  };
  const setFrontDoor = (t) => {
    frontDoor.rotation.y = -k01(t) * 1.45;
  };
  const setSideDoor = (t) => {
    sideDoor.rotation.y = Math.PI - k01(t) * 1.4;
  };
  const setFridge = (t) => {
    fridgeDoor.rotation.y = -k01(t) * 1.7;
  };
  const setWardrobe = (t) => {
    wardL.rotation.y = -k01(t) * 1.6;
    wardR.rotation.y = Math.PI + k01(t) * 1.6;
  };
  const setTap = (on) => {
    water.visible = !!on;
  };
  const setOddCoat = (on) => {
    if (oddCoat) oddCoat.visible = !!on;
  };
  // After the Wellness Centre: the square is painted over, and the chair faces the wall.
  const setRested = (on) => {
    square.visible = !on;
    if (chair) chair.rotation.y = on ? Math.PI * 0.5 : 0;
  };
  // Turn the camera outside toward a point (no allocation: called every frame).
  const lookCamera = (x, y, z) => {
    const dx = x - camBase.x;
    const dy = y - camBase.y;
    const dz = z - camBase.z;
    camHead.rotation.y = Math.atan2(-dx, -dz);
    camHead.rotation.x = Math.atan2(dy, Math.hypot(dx, dz));
  };

  // --- The hour ---------------------------------------------------------------------------------
  let clockShown = '';
  const clockImg = clockTex && clockTex.image;
  const setClock = (text) => {
    if (!clockImg || text === clockShown) return;
    clockShown = text;
    drawClock(text, clockImg);
    clockTex.needsUpdate = true;
  };
  let wallShown = -1;
  const setKitchenClock = (minutes) => {
    const m = Math.floor(Number(minutes) || 0);
    if (!wallClockTex || !wallClockTex.image || m === wallShown) return;
    wallShown = m;
    drawWallClock(m, wallClockTex.image);
    wallClockTex.needsUpdate = true;
  };
  let calShown = '';
  const setCalendar = (name) => {
    if (!calTex || !calTex.image || name === calShown) return;
    calShown = name;
    drawCalendar(name, calTex.image);
    calTex.needsUpdate = true;
  };
  // What the light outside looks like: one colour for the window's street and the doorway.
  const setOutside = (color, lit) => {
    viewMat.color.copy(color);
    outsideMat.color.copy(color);
    litWindow.visible = !!lit;
  };
  const setLamps = (on) => {
    lampMat.color.set(on ? '#fff8e6' : '#b8b7b1');
  };
  const setPhoneLight = (on) => {
    phoneLight.material.color.set(on ? '#ff4a3a' : '#4a2a28');
  };
  const setBox = (on) => {
    if (box) box.visible = !!on;
    boxCollider.minX = on ? boxAt.x0 : 99;
    boxCollider.maxX = on ? boxAt.x1 : 99;
    boxCollider.minZ = on ? boxAt.z0 : 99;
    boxCollider.maxZ = on ? boxAt.z1 : 99;
  };
  // A stack of coins as tall as the money: 200 credits fill the jar.
  const setCredits = (n) => {
    const k = Math.min(1, Math.max(0, Number(n) || 0) / 200);
    coins.scale.y = Math.max(0.002, k * 0.16);
    coins.visible = k > 0;
  };
  const setMomNote = (on) => {
    if (noteMesh) noteMesh.visible = !!on;
  };
  const setSlip = (on) => {
    if (slipMesh) slipMesh.visible = !!on;
  };

  // The fridge shows a note before the first walk, the bill after.
  function setBill(bill) {
    const img = billTex && billTex.image;
    if (!img) return;
    if (bill) drawTaxBill({ taxLine: bill.line, momNote: bill.note }, img);
    else drawFridgeNote(img);
    billTex.needsUpdate = true;
  }

  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    const seen = new Set();
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material && !seen.has(obj.material)) {
        seen.add(obj.material);
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    });
  }

  return {
    group,
    walkable,
    colliders,
    anchors,
    setFrontDoor,
    setSideDoor,
    setFridge,
    setWardrobe,
    setTap,
    setOddCoat,
    setRested,
    lookCamera,
    clearLine,
    setBill,
    setClock,
    setKitchenClock,
    setCalendar,
    setOutside,
    setLamps,
    setPhoneLight,
    setBox,
    setCredits,
    setMomNote,
    setSlip,
    dispose,
  };
}
