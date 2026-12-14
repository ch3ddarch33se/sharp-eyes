import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The kitchen where the game opens: a plain, tidy room at breakfast time.
// Room: x -2.2..2.2, z -1.9..1.9, ceiling 2.5. The player starts near the front, facing -Z.
// Static parts are merged into one mesh per material to stay near 20 draw calls.
// The scene supplies the lights; this file adds none.

export const KITCHEN = { W: 4.4, D: 3.8, H: 2.5 };

const PRINT_FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const HAND_FONT = "'Segoe Script', 'Bradley Hand', 'Comic Sans MS', cursive";

function makeCanvas(w, h) {
  if (typeof document === 'undefined' || !document.createElement) return [null, null];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext ? c.getContext('2d') : null;
  return [c, g];
}

// Small deterministic noise so the pen loop looks the same on every run.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Shrink a font until the text fits the width (fonts differ between laptops).
function fitFont(g, text, maxW, size, minSize, family, weight = '') {
  let s = size;
  for (; s > minSize; s -= 2) {
    g.font = `${weight} ${s}px ${family}`.trim();
    if (g.measureText(text).width <= maxW) break;
  }
  return s;
}

// Break text into lines that fit maxW, at spaces.
function wrapLines(g, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (line && g.measureText(test).width > maxW) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Grey placeholder bar standing in for printed words nobody needs to read.
function bar(g, x, y, w, h, shade = '#c9cbcd') {
  g.fillStyle = shade;
  g.fillRect(x, y, w, h);
}

// Hand-drawn pen loop: an ellipse that wobbles and overshoots its start, like a real circle.
function penLoop(g, cx, cy, rx, ry, rnd) {
  const start = -2.6 + rnd() * 0.4;
  const sweep = Math.PI * 2 + 0.45;
  const steps = 64;
  const tilt = -0.03;
  g.save();
  g.translate(cx, cy);
  g.rotate(tilt);
  g.strokeStyle = 'rgba(200, 28, 30, 0.9)';
  g.lineWidth = 4.5;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  let wob = 0;
  for (let i = 0; i <= steps; i++) {
    const a = start + (sweep * i) / steps;
    wob += (rnd() - 0.5) * 0.012;
    wob *= 0.92;
    // The loop drifts outward a little as it closes, so the two ends do not meet.
    const grow = 1 + 0.05 * (i / steps) + wob;
    const x = Math.cos(a) * rx * grow;
    const y = Math.sin(a) * ry * grow;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.restore();
}

// A household tax bill: official-looking but unreadable, except the one circled row and
// the handwritten note under it. Returns a canvas, or null if there is no document.
// Pass `into` (a canvas drawTaxBill made earlier) to redraw that canvas in place.
export function drawTaxBill(text = {}, into = null) {
  const t = text && typeof text === 'object' ? text : {};
  const taxLine = str(t.taxLine);
  const momNote = str(t.momNote);
  const W = 640;
  const H = 820;
  let c = null;
  try {
    let made;
    if (into && typeof into.getContext === 'function') {
      into.width = W; // also wipes what was drawn before
      into.height = H;
      made = [into, into.getContext('2d')];
    } else made = makeCanvas(W, H);
    c = made[0];
    const g = made[1];
    if (!c || !g) return c;
    const rnd = seededRandom(23);

    // Paper
    g.fillStyle = '#fbfbf8';
    g.fillRect(0, 0, W, H);

    // Header: seal outline, two title bars, a reference block on the right, a rule.
    g.strokeStyle = '#8d9196';
    g.lineWidth = 3;
    g.strokeRect(40, 40, 70, 70);
    g.beginPath();
    g.arc(75, 75, 22, 0, Math.PI * 2);
    g.stroke();
    bar(g, 130, 48, 260, 20, '#8d9196');
    bar(g, 130, 80, 190, 12);
    bar(g, 130, 100, 150, 10);
    bar(g, 440, 48, 160, 12);
    bar(g, 440, 68, 130, 10);
    bar(g, 440, 86, 150, 10);
    g.fillStyle = '#5f6469';
    g.fillRect(40, 132, W - 80, 4);

    // Address block
    bar(g, 40, 160, 180, 12);
    bar(g, 40, 180, 150, 12);
    bar(g, 40, 200, 120, 12);

    // Rows: a label bar on the left and an amount bar on the right, with thin rules.
    const rowTop = 250;
    const rowH = 50;
    const rows = 8;
    const readRow = 4;
    for (let i = 0; i < rows; i++) {
      const y = rowTop + i * rowH;
      g.fillStyle = '#e2e4e6';
      g.fillRect(40, y + rowH - 1, W - 80, 2);
      if (i === readRow) continue;
      bar(g, 52, y + 18, 150 + Math.floor(rnd() * 140), 13);
      bar(g, W - 52 - 90, y + 18, 70 + Math.floor(rnd() * 20), 13);
    }

    // The one readable row, in dark print, circled in red pen.
    if (taxLine) {
      const y = rowTop + readRow * rowH + rowH / 2;
      const size = fitFont(g, taxLine, W - 130, 34, 18, PRINT_FONT, 'bold');
      g.fillStyle = '#1b1d20';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillText(taxLine, 64, y);
      const tw = Math.min(W - 110, Math.max(80, g.measureText(taxLine).width || 0));
      penLoop(g, 64 + tw / 2, y + 1, tw / 2 + 26, size * 0.5 + 18, rnd);
    }

    // Totals line under the rows, also unreadable.
    const totY = rowTop + rows * rowH + 14;
    g.fillStyle = '#5f6469';
    g.fillRect(40, totY, W - 80, 2);
    bar(g, 52, totY + 14, 120, 13, '#b4b7ba');
    bar(g, W - 52 - 100, totY + 14, 100, 13, '#b4b7ba');

    // Handwritten note, slightly slanted, blue-black ink.
    if (momNote) {
      g.save();
      g.translate(60, totY + 78);
      g.rotate(-0.045);
      g.fillStyle = '#1e2b4f';
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      const maxW = W - 130;
      let size = 38;
      let lines = [];
      // Shrink until the note fits in the space left under the rows.
      for (; size >= 22; size -= 2) {
        g.font = `italic ${size}px ${HAND_FONT}`;
        lines = wrapLines(g, momNote, maxW);
        if (lines.length * size * 1.25 <= H - (totY + 78) - 20) break;
      }
      lines.forEach((line, i) => g.fillText(line, 0, i * size * 1.25));
      g.restore();
    }
  } catch (e) {
    // A half-drawn bill is better than a crash; return what was drawn.
  }
  return c;
}

// Two open pages with faint ruling and a few grey pencil marks (unreadable on purpose).
function drawNotebookPages() {
  const [c, g] = makeCanvas(256, 180);
  if (!c || !g) return c;
  try {
    const rnd = seededRandom(7);
    g.fillStyle = '#fbfaf6';
    g.fillRect(0, 0, 256, 180);
    g.strokeStyle = 'rgba(120, 150, 190, 0.5)';
    g.lineWidth = 1;
    for (let y = 30; y < 175; y += 16) {
      g.beginPath();
      g.moveTo(8, y);
      g.lineTo(120, y);
      g.moveTo(136, y);
      g.lineTo(248, y);
      g.stroke();
    }
    // Fold shadow down the middle
    g.fillStyle = 'rgba(0, 0, 0, 0.12)';
    g.fillRect(124, 0, 8, 180);
    // Pencil marks on the left page only: he is part way through.
    g.strokeStyle = 'rgba(90, 90, 95, 0.75)';
    g.lineWidth = 2;
    for (let y = 28; y < 110; y += 16) {
      g.beginPath();
      let x = 14;
      g.moveTo(x, y - 3);
      const end = 60 + rnd() * 55;
      while (x < end) {
        x += 4;
        g.lineTo(x, y - 3 - rnd() * 6);
      }
      g.stroke();
    }
  } catch (e) {
    // plain pages are fine
  }
  return c;
}

function canvasTexture(canvas) {
  if (!canvas) return null;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildKitchen(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const text = o.text && typeof o.text === 'object' ? o.text : {};
  const { H } = KITCHEN;
  const group = new THREE.Group();
  group.name = 'kitchen';

  const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const bas = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

  const mats = {
    wall: lam('#ecebe6'),
    floor: lam('#dcd8cf'),
    ceiling: lam('#f4f3f0'),
    white: lam('#f2f2ef'),
    gap: lam('#b9bab6'),
    top: lam('#9a9c9a'),
    steel: lam('#a7abb0'),
    dark: lam('#35383c'),
    wood: lam('#d9c7a6'),
    bowl: lam('#f7f7f4', { side: THREE.DoubleSide }),
    crayon: lam('#3b6fae'),
    cover: lam('#9aa3ad'),
    curtain: lam('#e3e1d8', { side: THREE.DoubleSide }),
    pane: bas('#f6f8f2'),
    outside: bas('#eef0ea'),
    green: bas('#5bea6b'),
  };

  // Geometry waiting to be merged, per material name.
  const parts = {};
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  function put(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    tmpQ.setFromEuler(tmpE.set(rx, ry, rz));
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ, one);
    geo.applyMatrix4(tmpM);
    (parts[mat] = parts[mat] || []).push(geo);
  }
  const box = (mat, w, h, d, x, y, z, ry = 0, rz = 0) =>
    put(mat, new THREE.BoxGeometry(w, h, d), x, y, z, 0, ry, rz);

  // --- Shell: walls are 0.1 m boxes just outside the room, with openings ---
  const T = 0.1;
  box('floor', 4.4, T, 3.8, 0, -T / 2, 0);
  box('ceiling', 4.4, T, 3.8, 0, H + T / 2, 0);
  box('wall', 4.6, H, T, 0, H / 2, -1.95);
  box('wall', 4.6, H, T, 0, H / 2, 1.95);
  // Left wall, door opening z 0.45..1.35, 2.05 tall
  const dz0 = 0.45;
  const dz1 = 1.35;
  const dH = 2.05;
  box('wall', T, H, dz0 + 2.0, -2.25, H / 2, (-2.0 + dz0) / 2);
  box('wall', T, H, 2.0 - dz1, -2.25, H / 2, (dz1 + 2.0) / 2);
  box('wall', T, H - dH, dz1 - dz0, -2.25, (H + dH) / 2, (dz0 + dz1) / 2);
  // Right wall, window opening z -0.9..0.3, y 0.95..2.05
  const wz0 = -0.9;
  const wz1 = 0.3;
  const wy0 = 0.95;
  const wy1 = 2.05;
  const wzc = (wz0 + wz1) / 2;
  const wyc = (wy0 + wy1) / 2;
  box('wall', T, H, wz0 + 2.0, 2.25, H / 2, (-2.0 + wz0) / 2);
  box('wall', T, H, 2.0 - wz1, 2.25, H / 2, (wz1 + 2.0) / 2);
  box('wall', T, wy0, wz1 - wz0, 2.25, wy0 / 2, wzc);
  box('wall', T, H - wy1, wz1 - wz0, 2.25, (H + wy1) / 2, wzc);

  // --- Window: flat bright pane, white frame, sill, short plain curtain ---
  put('pane', new THREE.PlaneGeometry(wz1 - wz0, wy1 - wy0), 2.24, wyc, wzc, 0, -Math.PI / 2);
  const fw = 0.05;
  box('white', 0.06, fw, wz1 - wz0 + fw * 2, 2.19, wy1 + fw / 2, wzc);
  box('white', 0.06, fw, wz1 - wz0 + fw * 2, 2.19, wy0 - fw / 2, wzc);
  box('white', 0.06, wy1 - wy0, fw, 2.19, wyc, wz0 - fw / 2);
  box('white', 0.06, wy1 - wy0, fw, 2.19, wyc, wz1 + fw / 2);
  box('white', 0.04, wy1 - wy0, 0.03, 2.2, wyc, wzc);
  box('white', 0.04, 0.03, wz1 - wz0, 2.2, wyc + 0.1, wzc);
  box('white', 0.14, 0.03, wz1 - wz0 + 0.2, 2.15, wy0 - 0.06, wzc);
  const rod = new THREE.CylinderGeometry(0.012, 0.012, wz1 - wz0 + 0.3, 8);
  put('steel', rod, 2.1, wy1 + 0.12, wzc, Math.PI / 2);
  // Two side panels with soft folds, ending at the sill.
  const cH = wy1 + 0.12 - (wy0 - 0.02);
  for (const cz of [wz0 + 0.12, wz1 - 0.12]) {
    const p = new THREE.PlaneGeometry(0.36, cH, 8, 1);
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 52) * 0.018);
    p.computeVertexNormals();
    put('curtain', p, 2.1, wy1 + 0.12 - cH / 2, cz, 0, -Math.PI / 2);
  }

  // --- Door to outside (left wall): bright light behind it, white casing ---
  put('outside', new THREE.PlaneGeometry(dz1 - dz0 + 0.2, dH + 0.1), -2.32, (dH + 0.1) / 2, (dz0 + dz1) / 2, 0, Math.PI / 2);
  box('white', 0.02, dH + 0.06, 0.06, -2.19, (dH + 0.06) / 2, dz0 - 0.03);
  box('white', 0.02, dH + 0.06, 0.06, -2.19, (dH + 0.06) / 2, dz1 + 0.03);
  box('white', 0.02, 0.06, dz1 - dz0 + 0.12, -2.19, dH + 0.03, (dz0 + dz1) / 2);

  // --- Bedroom door (right wall, z 0.55..1.4): a closed leaf in a white casing ---
  // It does not open onto anything; the leaf sits against the wall (see below).
  const bz0 = 0.55;
  const bz1 = 1.4;
  box('white', 0.05, dH + 0.06, 0.06, 2.175, (dH + 0.06) / 2, bz0 - 0.03);
  box('white', 0.05, dH + 0.06, 0.06, 2.175, (dH + 0.06) / 2, bz1 + 0.03);
  box('white', 0.05, 0.06, bz1 - bz0 + 0.12, 2.175, dH + 0.03, (bz0 + bz1) / 2);

  // --- Coat hooks (four, 1.5 m) and a small shelf with three charging cradles ---
  for (const hz of [-0.56, -0.32, -0.08, 0.16]) {
    box('dark', 0.01, 0.05, 0.025, -2.195, 1.5, hz);
    box('dark', 0.07, 0.012, 0.012, -2.16, 1.51, hz, 0, 0.35);
  }
  box('white', 0.15, 0.02, 0.95, -2.125, 1.1, -0.2);
  for (const cz of [-0.5, -0.2, 0.1]) {
    box('dark', 0.07, 0.045, 0.06, -2.13, 1.1 + 0.01 + 0.0225, cz);
    box('green', 0.003, 0.008, 0.008, -2.13 + 0.035 + 0.0015, 1.14, cz);
  }

  // --- Fridge (back wall, x -1.2) ---
  const fx = -1.2;
  const fFront = -1.2;
  box('white', 0.7, 1.8, 0.7, fx, 0.9, -1.55);
  box('gap', 0.68, 0.008, 0.006, fx, 1.15, fFront + 0.002);
  box('steel', 0.02, 0.34, 0.03, fx + 0.3, 1.4, fFront + 0.02);
  box('steel', 0.02, 0.3, 0.03, fx + 0.3, 0.92, fFront + 0.02);

  // Tax bill on the fridge door, one round magnet, tilted a little.
  const billPos = new THREE.Vector3(fx - 0.05, 1.45, fFront + 0.004);
  const billTex = canvasTexture(drawTaxBill(text));
  const billMat = bas('#ffffff', billTex ? { map: billTex } : {});
  const bill = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.39), billMat);
  bill.position.copy(billPos);
  bill.rotation.z = 0.03;
  bill.name = 'taxBill';
  group.add(bill);
  const magnet = new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12);
  put('dark', magnet, billPos.x - 0.005, billPos.y + 0.17, fFront + 0.008, Math.PI / 2);

  // --- Counter run with sink, and wall cupboards: three identical units ---
  const cx0 = -0.84;
  const unit = 0.5;
  const units = 3;
  const cLen = unit * units;
  const ccx = cx0 + cLen / 2;
  const cTop = 0.92;
  const cFront = -1.32;
  box('white', cLen, cTop - 0.1, 0.58, ccx, 0.06 + (cTop - 0.1) / 2, -1.61);
  box('gap', cLen, 0.06, 0.52, ccx, 0.03, -1.64);
  box('top', cLen + 0.02, 0.04, 0.62, ccx, cTop - 0.02, -1.59);
  for (let i = 0; i < units; i++) {
    const ux = cx0 + unit * (i + 0.5);
    if (i > 0) {
      box('gap', 0.006, cTop - 0.12, 0.004, cx0 + unit * i, 0.06 + (cTop - 0.1) / 2, cFront + 0.001);
      box('gap', 0.006, 0.68, 0.004, cx0 + unit * i, 1.8, -1.559);
    }
    box('steel', 0.12, 0.015, 0.02, ux, cTop - 0.14, cFront + 0.01);
    box('steel', 0.1, 0.015, 0.02, ux, 1.49, -1.55);
  }
  box('white', cLen, 0.7, 0.34, ccx, 1.8, -1.73);
  // Sink in the middle unit
  const sx = cx0 + unit * 1.5;
  box('steel', 0.44, 0.006, 0.38, sx, cTop + 0.003, -1.6);
  box('gap', 0.36, 0.006, 0.3, sx, cTop + 0.005, -1.6);
  put('steel', new THREE.CylinderGeometry(0.012, 0.012, 0.25, 8), sx, cTop + 0.125, -1.83);
  box('steel', 0.025, 0.02, 0.16, sx, cTop + 0.24, -1.76);

  // --- Table and two chairs ---
  const tx = 0.9;
  const tz = -0.4;
  const tW = 0.9;
  const tD = 0.75;
  const tTop = 0.74;
  box('wood', tW, 0.035, tD, tx, tTop - 0.0175, tz);
  for (const sx2 of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box('wood', 0.045, tTop - 0.035, 0.045, tx + sx2 * (tW / 2 - 0.05), (tTop - 0.035) / 2, tz + sz * (tD / 2 - 0.05));
    }
  }
  const seatTop = 0.47;
  // facing +1 means the sitter faces +Z, so the back is on the -Z side.
  function chair(cx, cz, facing) {
    box('wood', 0.42, 0.04, 0.42, cx, seatTop - 0.02, cz);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) box('wood', 0.035, seatTop - 0.04, 0.035, cx + a * 0.18, (seatTop - 0.04) / 2, cz + b * 0.18);
      box('wood', 0.035, 0.45, 0.035, cx + a * 0.18, seatTop + 0.225, cz - facing * 0.18);
    }
    box('wood', 0.42, 0.12, 0.025, cx, seatTop + 0.38, cz - facing * 0.18);
  }
  const theo = { x: tx, z: -0.95 };
  chair(theo.x, theo.z, 1);
  chair(tx, 0.15, -1);

  // On the table: notebook and pencil crayon in front of the far seat, two cereal bowls.
  const nbPos = new THREE.Vector3(tx - 0.05, tTop + 0.0065, -0.6);
  box('cover', 0.21, 0.006, 0.15, nbPos.x, tTop + 0.003, nbPos.z);
  const pagesTex = canvasTexture(drawNotebookPages());
  const pagesMat = bas('#ffffff', pagesTex ? { map: pagesTex } : {});
  const pagesGeo = new THREE.PlaneGeometry(0.2, 0.14).rotateX(-Math.PI / 2).rotateY(Math.PI);
  const pages = new THREE.Mesh(pagesGeo, pagesMat);
  pages.position.copy(nbPos);
  pages.name = 'notebook';
  group.add(pages);

  const crayon = new THREE.CylinderGeometry(0.0045, 0.0045, 0.15, 6).rotateZ(Math.PI / 2);
  const tip = new THREE.ConeGeometry(0.0045, 0.018, 6).rotateZ(-Math.PI / 2).translate(0.084, 0, 0);
  const crX = tx + 0.12;
  const crZ = -0.6;
  put('crayon', crayon, crX, tTop + 0.0045, crZ, 0, 1.2);
  put('wood', tip, crX, tTop + 0.0045, crZ, 0, 1.2);

  const bowlPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.035, 0.0),
    new THREE.Vector2(0.06, 0.02),
    new THREE.Vector2(0.072, 0.05),
    new THREE.Vector2(0.074, 0.055),
  ];
  for (const [bx, bz] of [[tx + 0.27, -0.6], [tx, -0.2]]) {
    put('bowl', new THREE.LatheGeometry(bowlPts, 12), bx, tTop, bz);
    put('wood', new THREE.CircleGeometry(0.058, 10).rotateX(-Math.PI / 2), bx, tTop + 0.035, bz);
  }

  // Merge each material's parts into one mesh.
  for (const [name, list] of Object.entries(parts)) {
    let merged = null;
    try {
      merged = list.length > 1 ? mergeGeometries(list) : list[0];
    } catch (e) {
      merged = null;
    }
    if (merged) {
      if (merged !== list[0]) list.forEach((g) => g.dispose());
      const m = new THREE.Mesh(merged, mats[name]);
      m.name = `kitchen-${name}`;
      group.add(m);
    } else {
      list.forEach((g) => group.add(new THREE.Mesh(g, mats[name])));
    }
  }

  // --- Door leaves: a panel and a lever handle on both faces, in a pivot group whose origin
  // is the hinge. The leaf runs along the pivot's +Z, and the handle sits near its far edge.
  const doorMat = lam('#8a8d90');
  const handleMat = lam('#b5b8bc');
  const handleY = 1.0;
  function doorLeaf(name, dW) {
    const pivot = new THREE.Group();
    pivot.name = name;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.04, dH - 0.01, dW - 0.01), doorMat);
    panel.position.set(0, (dH - 0.01) / 2, dW / 2);
    pivot.add(panel);
    const hParts = [];
    const handleZ = dW - 0.09;
    for (const side of [1, -1]) {
      const rose = new THREE.CylinderGeometry(0.025, 0.025, 0.012, 12).rotateZ(Math.PI / 2);
      rose.translate(side * 0.026, handleY, handleZ);
      const lever = new THREE.BoxGeometry(0.018, 0.018, 0.12);
      lever.translate(side * 0.055, handleY, handleZ - 0.05);
      const neck = new THREE.BoxGeometry(0.035, 0.016, 0.016);
      neck.translate(side * 0.04, handleY, handleZ);
      hParts.push(rose, lever, neck);
    }
    let handleGeo = null;
    try {
      handleGeo = mergeGeometries(hParts);
    } catch (e) {
      handleGeo = null;
    }
    if (handleGeo) {
      hParts.forEach((g) => g.dispose());
      pivot.add(new THREE.Mesh(handleGeo, handleMat));
    } else {
      hParts.forEach((g) => pivot.add(new THREE.Mesh(g, handleMat)));
    }
    group.add(pivot);
    return { pivot, handleZ };
  }

  // The front door: hinged at z 0.45, swings into the room toward +X.
  const dW = dz1 - dz0;
  const front = doorLeaf('kitchenDoor', dW);
  const pivot = front.pivot;
  pivot.position.set(-2.22, 0, dz0);
  const handleZ = front.handleZ;

  // The bedroom door: hinged at z 1.4, turned to face -X so the handle is near z 0.55.
  // Its leaf stands just proud of the right wall (x 2.17..2.21, the wall's face is at 2.2),
  // inside the casing. The walkable area stops at x 1.85, so it needs no collider.
  const bW = bz1 - bz0;
  const bed = doorLeaf('bedroomDoor', bW);
  bed.pivot.position.set(2.19, 0, bz1);
  bed.pivot.rotation.y = Math.PI;

  // --- Gameplay data ---
  const inset = 0.35;
  const walkable = [{ minX: -2.2 + inset, maxX: 2.2 - inset, minZ: -1.9 + inset, maxZ: 1.9 - inset }];
  const chairBox = (cx, cz) => ({ minX: cx - 0.21, maxX: cx + 0.21, minZ: cz - 0.21, maxZ: cz + 0.21 });
  const colliders = [
    { minX: fx - 0.35, maxX: fx + 0.35, minZ: -1.9, maxZ: fFront },
    { minX: cx0, maxX: cx0 + cLen, minZ: -1.9, maxZ: -1.28 },
    { minX: tx - tW / 2, maxX: tx + tW / 2, minZ: tz - tD / 2, maxZ: tz + tD / 2 },
    chairBox(theo.x, theo.z),
    chairBox(tx, 0.15),
  ];
  const anchors = {
    spawn: { x: 0.6, z: 1.2, yaw: 0 },
    bill: billPos.clone(),
    billStand: { x: fx - 0.05, z: -0.45 },
    theoSeat: { x: theo.x, z: theo.z, yaw: Math.PI, seatY: seatTop },
    notebook: nbPos.clone(),
    door: new THREE.Vector3(-2.22 + 0.055, handleY, dz0 + handleZ),
    doorStand: { x: -1.45, z: (dz0 + dz1) / 2 },
    // Coming home: just inside the front door, facing into the room (+X).
    homeSpawn: { x: -1.45, z: (dz0 + dz1) / 2, yaw: -Math.PI / 2 },
    // The room-side handle of the bedroom door, and where to stand to use it.
    bedroomDoor: new THREE.Vector3(2.19 - 0.055, handleY, bz1 - bed.handleZ),
    bedroomDoorStand: { x: 1.6, z: (bz0 + bz1) / 2 },
  };

  // Redraw the bill on the fridge with new words (the texture is uploaded again).
  function setBillText(t = {}) {
    const img = billTex && billTex.image;
    if (!img) return;
    drawTaxBill(t && typeof t === 'object' ? t : {}, img);
    billTex.needsUpdate = true;
  }

  function setDoorOpen(t) {
    const v = Number(t);
    const k = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
    pivot.rotation.y = k * 1.45; // about 83 degrees at full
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

  return { group, walkable, colliders, anchors, setDoorOpen, setBillText, dispose };
}
