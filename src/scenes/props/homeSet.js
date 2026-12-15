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

// The bedside clock: green digits on black.
function drawClock(text) {
  const [c, g] = makeCanvas(128, 64);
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
  // A lamp in the middle of each ceiling.
  for (const x of [-2, 2]) {
    S.put(C.lamp, new THREE.CylinderGeometry(0.22, 0.26, 0.08, 16), x, H - 0.04, 0);
  }

  // --- Front door: bright street behind it, white casing ---------------------------------------
  G.put(C.outside, new THREE.PlaneGeometry(fd1 - fd0 + 0.3, dH + 0.2), (fd0 + fd1) / 2, (dH + 0.2) / 2, Z0 - 0.3);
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
  S.span(C.white, -1.4, -0.6, 0, 0.75, 1.85, Z1);
  S.span(C.gap, -1.003, -0.997, 0.05, 0.72, 1.846, 1.85);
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
  S.span(C.white, wx0, wx1, 0, 0.06, Z0, wFront);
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
  const view = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 4.5).rotateY(-Math.PI / 2),
    new THREE.MeshBasicMaterial(viewTex ? { map: viewTex } : { color: '#e8eef2' }),
  );
  view.position.set(7.5, 1.7, -0.6);
  view.name = 'home-view';
  group.add(view);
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
  const sideDoor = leaf('home-sideDoor', sd1 - sd0, dH - 0.01, '#8a8d90', true);
  sideDoor.position.set(sd1, 0, Z1 - 0.03);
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
  const wardL = leaf('home-wardrobeL', wW, wTop - 0.08, C.white, false, (P) => {
    P.span(C.steel, wW - 0.05, wW - 0.035, 0.9, 1.15, 0.02, 0.04);
  });
  wardL.position.set(wx0, 0.04, wFront + 0.02);
  const wardR = leaf('home-wardrobeR', wW, wTop - 0.08, C.white, false, (P) => {
    P.span(C.steel, wW - 0.05, wW - 0.035, 0.9, 1.15, -0.04, -0.02);
  });
  wardR.position.set(wx1, 0.04, wFront + 0.02);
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
    dispose,
  };
}
