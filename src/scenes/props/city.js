import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sloganTexture } from '../../engine/textures.js';

// The outdoor set: a spotless, uniform street from the player's home to the hallway
// entrance. Everything static is collected per material and merged into one mesh per
// material, so the whole city is a few dozen draw calls. Only the two sliding doors,
// the signs with text, the kiosk screen and the bollards (instanced) are separate.
//
// World: metres, ground y = 0, the player walks toward -Z, +X is the player's right.
// Facades are built in a local frame (origin at the bottom centre of the front, front
// facing local +Z, local +X along the front) and then rotated into place:
//   rotY = +PI/2  front faces +X (left side of the street)
//   rotY = -PI/2  front faces -X (right side), local +X runs toward world +Z
//   rotY = PI     front faces -Z (the home house, closing the street behind the player)

export const CITY = {
  PAVE_HALF: 3.5, // pavement x from -3.5 to 3.5 on both streets
  HOUSE_LEN: 6,
  HOUSE_H: 6.4,
  HOUSE_D: 8,
  HOME_Z: 1.5,
  HOME_STREET: { z0: 0, z1: -24 },
  CROSS1: { z0: -24, z1: -30 },
  SQUARE: { z0: -30, z1: -52, x0: -11, x1: 11 },
  STREET_B: { z0: -52, z1: -70 },
  CROSS2: { z0: -70, z1: -76 },
  PLAZA: { z0: -76, z1: -82, x0: -12, x1: 12 },
  ENTRANCE_H: 5,
  ZEBRA_HALF: 2.5,
  STATUE: { x: -4.5, z: -41, plinthH: 1.2, h: 3.2 },
  KIOSK: { x: 7, z: -38, h: 2 },
  OKAFOR_Z: -61,
  WELLNESS_X: -4.1, // grey building face; grass strip from here to -3.5
  WELLNESS_H: 7,
  WELLNESS_DOOR_Z: -66,
  STUDENTS_X: -2.2,
  ADULTS_X: 2.2,
  DOOR_W: 1.4,
  DOOR_H: 2.3,
  SCANNER: { x: -3.4, z: -81 },
  LOCKERS: { x0: -9, x1: -5 },
  LAMP_X: 3.0,
  LAMP_SIGN_Y: 2.3,
  FAR_WALL: 120,
  MARGIN: 0.45, // how far the player is kept from walls
};

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

const COLOURS = {
  wall: '#f2f0ea',
  trim: '#d6d4ce',
  roof: '#b8bbbe',
  door: '#8e9297',
  glass: '#4a5560',
  void: '#14171b',
  curtain: '#ece5d6',
  ground: '#d8d6cf',
  kerb: '#c2c0b9',
  asphalt: '#3b3d40',
  paint: '#e6e6e0',
  bronze: '#6e5032',
  plaque: '#8a6a42',
  stone: '#bdb8ae',
  concrete: '#b2b1ac',
  grey: '#a3a5a7',
  metal: '#8a8e92',
  camera: '#2c2f33',
  lamp: '#f4f2ea',
  bench: '#c4beb2',
  kiosk: '#e8e8e4',
  grass: '#86a077',
  backdrop: '#e3e1db',
  farwall: '#ecebe7',
  interior: '#16181b',
  slideDoor: '#272a2e',
  locker: '#9a9ea2',
  bollard: '#cfcdc6',
  reader: '#33363a',
  signPlate: '#f4f3ee',
};

// --- Small safe helpers ---

function colour(v, def) {
  return typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? v : def;
}

function num(v, def) {
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function textOf(texts, key) {
  const v = texts && typeof texts === 'object' ? texts[key] : undefined;
  return typeof v === 'string' ? v.trim() : '';
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(canvas, repeat = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Largest bold font size (px) that fits the text into maxW.
function fitFont(g, text, size, maxW, weight = 'bold') {
  let px = size;
  for (; px > 8; px -= 2) {
    g.font = `${weight} ${px}px ${FONT}`;
    const m = g.measureText(text);
    const w = m && typeof m.width === 'number' ? m.width : 0;
    if (w <= maxW) break;
  }
  return px;
}

// A plain sign: off-white plate, dark centred text. Missing text leaves it blank.
function signTexture(text, w, h, { bg = COLOURS.signPlate, fg = '#2a2c30', border = true } = {}) {
  const [c, g] = makeCanvas(w, h);
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
  } else {
    g.clearRect(0, 0, w, h);
  }
  if (border) {
    g.strokeStyle = 'rgba(60,62,66,0.35)';
    g.lineWidth = Math.max(2, h * 0.03);
    g.strokeRect(g.lineWidth, g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2);
  }
  if (text) {
    fitFont(g, text, Math.floor(h * 0.5), w * 0.88);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + h * 0.02);
  }
  return toTexture(c);
}

// Several lines of text wrapped to a width, for the kiosk screen.
function wrapLines(g, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    const m = g.measureText(test);
    if (line && m && m.width > maxW) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 6);
}

function kioskTexture(text) {
  const w = 320;
  const h = 400;
  const [c, g] = makeCanvas(w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#eef6f6');
  grad.addColorStop(1, '#cfe2e4');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, w * 0.8);
  glow.addColorStop(0, 'rgba(255,255,255,0.55)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  if (text) {
    g.fillStyle = '#23343a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 30px ${FONT}`;
    const lines = wrapLines(g, text, w * 0.82);
    const lh = 38;
    const top = h / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => g.fillText(l, w / 2, top + i * lh));
  }
  return toTexture(c);
}

// Pale square paving slabs; one canvas covers 2 m x 2 m of ground.
function pavingTexture() {
  const px = 64;
  const [c, g] = makeCanvas(px * 4, px * 4);
  const rnd = seededRandom(7);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const v = 226 + Math.floor(rnd() * 10);
      g.fillStyle = `rgb(${v},${v - 1},${v - 5})`;
      g.fillRect(x * px, y * px, px, px);
    }
  }
  g.fillStyle = 'rgba(150,146,138,0.5)';
  for (let i = 0; i < 4; i++) {
    g.fillRect(i * px, 0, 2, c.height);
    g.fillRect(0, i * px, c.width, 2);
  }
  return toTexture(c, true);
}

// The old base of the entrance wall: small yellowed glazed tiles in running bond,
// with grime in the grout. One canvas covers 0.6 m x 0.3 m of wall.
function oldTileTexture() {
  const [c, g] = makeCanvas(256, 128);
  g.fillStyle = '#9d916c';
  g.fillRect(0, 0, 256, 128);
  const rnd = seededRandom(23);
  const tw = 64;
  const th = 32;
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? tw / 2 : 0;
    for (let col = -1; col < 5; col++) {
      const x = col * tw + off;
      const y = row * th;
      const v = Math.floor(rnd() * 18);
      g.fillStyle = `rgb(${212 - v},${196 - v},${136 - v})`;
      g.fillRect(x + 2, y + 2, tw - 4, th - 4);
      g.fillStyle = 'rgba(255,255,240,0.18)'; // the old glaze still catches light
      g.fillRect(x + 4, y + 4, tw - 12, 5);
    }
  }
  return toTexture(c, true);
}

// Locker fronts: 8 columns x 2 rows of doors with vents and small handles.
function lockerTexture() {
  const [c, g] = makeCanvas(512, 256);
  g.fillStyle = '#a2a6aa';
  g.fillRect(0, 0, 512, 256);
  const cw = 64;
  const rh = 128;
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 8; k++) {
      const x = k * cw;
      const y = r * rh;
      g.strokeStyle = '#6f7377';
      g.lineWidth = 3;
      g.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
      g.fillStyle = '#7d8185';
      for (let v = 0; v < 4; v++) g.fillRect(x + 14, y + 12 + v * 7, cw - 28, 3);
      g.fillRect(x + cw - 16, y + rh / 2 - 8, 5, 16);
    }
  }
  return toTexture(c);
}

// Set texture coordinates from world position so merged pieces line up seamlessly.
// mode 'xz' for the ground, 'xy' for walls facing Z.
function worldUV(geo, su, sv, mode) {
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!p || !uv) return geo;
  for (let i = 0; i < p.count; i++) {
    if (mode === 'xz') uv.setXY(i, p.getX(i) / su, -p.getZ(i) / sv);
    else uv.setXY(i, p.getX(i) / su, p.getY(i) / sv);
  }
  uv.needsUpdate = true;
  return geo;
}

export function buildCity(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const texts = o.text && typeof o.text === 'object' ? o.text : {};
  const C = CITY;
  const group = new THREE.Group();
  group.name = 'city';

  const textures = [];
  const keepTex = (t) => {
    textures.push(t);
    return t;
  };

  // --- Materials (all Lambert except the glowing screen and the indicator light) ---
  const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const mats = {};
  for (const key of Object.keys(COLOURS)) mats[key] = lambert(COLOURS[key]);
  mats.lamp.emissive = new THREE.Color('#6a6860');
  mats.paving = lambert('#ffffff', { map: keepTex(pavingTexture()) });
  mats.oldTile = lambert('#ffffff', { map: keepTex(oldTileTexture()) });
  mats.lockerFront = lambert('#ffffff', { map: keepTex(lockerTexture()) });
  mats.stripes = lambert(colour(o.crosswalkColor, '#f2f2ee'));
  mats.farwall.side = THREE.BackSide;

  // --- Geometry batches: key = material name ---
  const batches = {};
  const push = (key, geo) => {
    (batches[key] || (batches[key] = [])).push(geo);
    return geo;
  };
  const box = (key, w, h, d, x, y, z, m) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    if (m) g.applyMatrix4(m);
    return push(key, g);
  };
  // Vertical plane facing local +Z.
  const plane = (key, w, h, x, y, z, m) => {
    const g = new THREE.PlaneGeometry(w, h).translate(x, y, z);
    if (m) g.applyMatrix4(m);
    return push(key, g);
  };
  // Horizontal rectangle (world coordinates), facing up.
  const flat = (key, x0, x1, z0, z1, y) => {
    const g = new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)).rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    return push(key, g);
  };
  const frame = (x, z, rotY) => new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z);
  const worldOf = (m, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m);

  const colliders = [];
  const addCollider = (minX, maxX, minZ, maxZ) => colliders.push({ minX, maxX, minZ, maxZ });

  // --- Facades ---
  function windowAt(m, x, y, curtains) {
    box('trim', 1.26, 1.56, 0.06, x, y, 0.03, m);
    plane(curtains ? 'glass' : 'void', 1.1, 1.4, x, y, 0.065, m);
    if (curtains) {
      plane('curtain', 0.36, 1.32, x - 0.37, y - 0.02, 0.07, m);
      plane('curtain', 0.36, 1.32, x + 0.37, y - 0.02, 0.07, m);
      plane('curtain', 1.1, 0.16, x, y + 0.62, 0.075, m);
    }
    box('trim', 1.36, 0.07, 0.16, x, y - 0.76, 0.08, m);
  }

  function doorAt(m, x) {
    box('trim', 1.24, 2.3, 0.06, x, 1.15, 0.03, m);
    box('door', 1.0, 2.1, 0.05, x, 1.17, 0.06, m);
    box('trim', 1.3, 0.12, 0.34, x, 0.06, 0.17, m);
  }

  // One building front with its body behind it.
  function facade(m, { w = 6, h = C.HOUSE_H, d = C.HOUSE_D, floors = 2, doorX = -1.9, curtains = true } = {}) {
    box('wall', w, h, d, 0, h / 2, -d / 2, m);
    box('trim', w, 0.3, 0.04, 0, 0.15, 0.02, m);
    box('trim', w + 0.04, 0.22, 0.18, 0, h - 0.11, 0.07, m);
    box('trim', 0.14, h, 0.05, -w / 2 + 0.07, h / 2, 0.025, m);
    box('trim', 0.14, h, 0.05, w / 2 - 0.07, h / 2, 0.025, m);
    box('roof', w - 0.3, 0.25, d - 0.3, 0, h + 0.125, -d / 2, m);
    const step = w >= 6.8 ? 2.2 : 1.9;
    const slots = [-step, 0, step];
    for (let f = 0; f < floors; f++) {
      const y = 1.5 + f * 3;
      for (const s of slots) {
        if (f === 0 && Math.abs(s - doorX) < 0.5) doorAt(m, s);
        else windowAt(m, s, y, curtains);
      }
    }
  }

  // Ground and pavements.
  flat('ground', -125, 125, 85, -165, 0);
  worldUV(flat('paving', -C.PAVE_HALF, C.PAVE_HALF, C.HOME_Z, C.HOME_STREET.z1, 0.003), 2, 2, 'xz');
  worldUV(flat('paving', C.SQUARE.x0, C.SQUARE.x1, C.SQUARE.z0, C.SQUARE.z1, 0.003), 2, 2, 'xz');
  worldUV(flat('paving', -C.PAVE_HALF, C.PAVE_HALF, C.STREET_B.z0, C.STREET_B.z1, 0.003), 2, 2, 'xz');
  worldUV(flat('paving', C.PLAZA.x0, C.PLAZA.x1, C.PLAZA.z0, C.PLAZA.z1, 0.003), 2, 2, 'xz');

  // --- 1. Home street ---
  const houseCentres = [-3, -9, -15, -21];
  for (const zc of houseCentres) {
    facade(frame(-C.PAVE_HALF, zc, Math.PI / 2), { doorX: 1.9 }); // mirrored, so both doors sit at zc - 1.9
    facade(frame(C.PAVE_HALF, zc, -Math.PI / 2), { doorX: -1.9 });
  }
  // The player's home closes the street behind them; door at x = 0.
  facade(frame(0, C.HOME_Z, Math.PI), { w: 7, doorX: 0 });
  box('wall', 8, C.HOUSE_H, 9.5, -7.5, C.HOUSE_H / 2, 4.75);
  box('wall', 8, C.HOUSE_H, 9.5, 7.5, C.HOUSE_H / 2, 4.75);
  box('roof', 23, 0.25, 9.2, 0, C.HOUSE_H + 0.125, 4.9);

  // --- 2 and 5. Roads with zebra crossings ---
  const bollards = [];
  function road(z0, z1) {
    flat('asphalt', -125, 125, z0, z1, 0.006);
    const zc = (z0 + z1) / 2;
    // Zebra stripes run along the walking direction, across the player's path.
    for (let x = -2; x <= 2; x++) flat('stripes', x - 0.225, x + 0.225, z0 - 0.4, z1 + 0.4, 0.01);
    // Dashed centre line, kept clear of the crossing.
    for (let x = 5; x < 120; x += 5) {
      flat('paint', x, x + 2.2, zc - 0.06, zc + 0.06, 0.009);
      flat('paint', -x - 2.2, -x, zc - 0.06, zc + 0.06, 0.009);
    }
    // Kerbs on both edges with a dropped gap at the crossing.
    for (const [zk, s] of [[z0, -1], [z1, 1]]) {
      const zz = zk + s * 0.1;
      box('kerb', 122.5, 0.1, 0.2, -C.ZEBRA_HALF - 61.25, 0.05, zz);
      box('kerb', 122.5, 0.1, 0.2, C.ZEBRA_HALF + 61.25, 0.05, zz);
    }
  }
  road(C.CROSS1.z0, C.CROSS1.z1);
  road(C.CROSS2.z0, C.CROSS2.z1);

  // Bollards along the pavement edge: the only way across is the zebra.
  function bollardRow(z, maxX) {
    const xs = [2.75];
    for (let x = 3.95; x <= maxX; x += 1.2) xs.push(x);
    if (maxX < 3.95) xs.push(3.3);
    for (const x of xs) {
      bollards.push([x, z], [-x, z]);
    }
  }
  bollardRow(C.CROSS1.z0 + 0.25, 3.3);
  bollardRow(C.CROSS1.z1 - 0.25, 10.8);
  bollardRow(C.CROSS2.z0 + 0.25, 3.3);
  bollardRow(C.CROSS2.z1 - 0.25, 11.6);

  // --- 3. The square ---
  const sqW = (C.SQUARE.z0 - C.SQUARE.z1) / 3;
  for (let i = 0; i < 3; i++) {
    const zc = C.SQUARE.z0 - sqW * (i + 0.5);
    const f = { w: sqW, h: 9, floors: 3, doorX: 0 };
    facade(frame(C.SQUARE.x0, zc, Math.PI / 2), f);
    facade(frame(C.SQUARE.x1, zc, -Math.PI / 2), f);
  }

  // Statue: a blocky man facing +Z, right arm raised and pointing back toward -Z.
  const S = C.STATUE;
  box('stone', 1.6, S.plinthH - 0.12, 1.6, S.x, (S.plinthH - 0.12) / 2, S.z);
  box('stone', 1.8, 0.12, 1.8, S.x, S.plinthH - 0.06, S.z);
  box('stone', 1.8, 0.1, 1.8, S.x, 0.05, S.z);
  box('plaque', 0.6, 0.34, 0.02, S.x, 0.62, S.z + 0.81);
  addCollider(S.x - 0.95, S.x + 0.95, S.z - 0.95, S.z + 0.95);
  // The two rows of second graders who stand in front of it (placed by the street scene
  // around anchors.chantSpot): nobody walks through them.
  addCollider(S.x - 1.0, S.x + 1.0, S.z + 3.8 - 0.25, S.z + 3.8 + 0.8 + 0.25);
  const b = S.plinthH; // statue base
  // Facing +Z, his right side is -X.
  box('bronze', 0.3, 0.12, 0.46, S.x - 0.2, b + 0.06, S.z + 0.06); // feet
  box('bronze', 0.3, 0.12, 0.46, S.x + 0.2, b + 0.06, S.z + 0.06);
  box('bronze', 0.28, 1.3, 0.3, S.x - 0.19, b + 0.77, S.z); // legs
  box('bronze', 0.28, 1.3, 0.3, S.x + 0.19, b + 0.77, S.z);
  box('bronze', 0.78, 0.5, 0.44, S.x, b + 1.6, S.z); // coat skirt
  box('bronze', 0.8, 0.95, 0.42, S.x, b + 2.3, S.z); // chest
  box('bronze', 0.18, 0.16, 0.18, S.x, b + 2.84, S.z); // neck
  push('bronze', new THREE.SphereGeometry(0.22, 10, 8).translate(S.x, b + 2.98, S.z));
  // Left arm (+X) hangs by his side.
  box('bronze', 0.2, 1.0, 0.22, S.x + 0.5, b + 2.2, S.z);
  // Right arm: from the shoulder, up and back over his shoulder toward the entrance.
  const shoulder = new THREE.Vector3(S.x - 0.48, b + 2.68, S.z);
  const dir = new THREE.Vector3(-0.18, 0.62, -0.76).normalize();
  const armQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const armM = (len, w, along) =>
    new THREE.Matrix4().compose(
      shoulder.clone().addScaledVector(dir, along),
      armQ,
      new THREE.Vector3(w, len, w),
    );
  push('bronze', new THREE.BoxGeometry(1, 1, 1).applyMatrix4(armM(1.0, 0.2, 0.5)));
  push('bronze', new THREE.BoxGeometry(1, 1, 1).applyMatrix4(armM(0.16, 0.15, 1.08))); // hand
  push('bronze', new THREE.BoxGeometry(1, 1, 1).applyMatrix4(armM(0.16, 0.05, 1.22))); // finger

  // Civic Kiosk, facing -X.
  const K = C.KIOSK;
  box('kiosk', 0.3, K.h, 0.9, K.x, K.h / 2, K.z);
  box('trim', 0.4, 0.08, 1.0, K.x, 0.04, K.z);
  box('camera', 0.02, 0.92, 0.72, K.x - 0.15, 1.35, K.z); // dark bezel
  addCollider(K.x - 0.25, K.x + 0.25, K.z - 0.55, K.z + 0.55);
  const kioskTex = keepTex(kioskTexture(textOf(texts, 'kiosk')));
  const screenMat = new THREE.MeshBasicMaterial({ map: kioskTex, color: '#f0f8f8' });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.8).rotateY(-Math.PI / 2), screenMat);
  screen.position.set(K.x - 0.165, 1.35, K.z);
  screen.name = 'kioskScreen';
  group.add(screen);

  // Benches, all the same.
  for (const [bx, bz] of [[-8.5, -47], [5.5, -47], [8.5, -47]]) {
    box('bench', 1.8, 0.06, 0.45, bx, 0.45, bz);
    box('bench', 1.8, 0.4, 0.05, bx, 0.72, bz - 0.22);
    box('metal', 0.06, 0.45, 0.45, bx - 0.75, 0.225, bz);
    box('metal', 0.06, 0.45, 0.45, bx + 0.75, 0.225, bz);
    addCollider(bx - 0.95, bx + 0.95, bz - 0.3, bz + 0.28);
  }

  // --- 4. Street B ---
  const bCentres = [-55, -61, -67];
  let okaforM = null;
  for (const zc of bCentres) {
    const m = frame(C.PAVE_HALF, zc, -Math.PI / 2);
    const empty = zc === C.OKAFOR_Z;
    if (empty) okaforM = m;
    facade(m, { doorX: -1.9, curtains: !empty });
  }
  // The long grey building: no windows, one plain double door.
  const WX = C.WELLNESS_X;
  const wLen = C.STREET_B.z0 - C.STREET_B.z1;
  const wMid = (C.STREET_B.z0 + C.STREET_B.z1) / 2;
  box('grey', 10, C.WELLNESS_H, wLen, WX - 5, C.WELLNESS_H / 2, wMid);
  box('trim', 0.04, 0.3, wLen, WX + 0.02, 0.15, wMid);
  box('roof', 9.7, 0.2, wLen - 0.3, WX - 5, C.WELLNESS_H + 0.1, wMid);
  box('trim', 0.06, 2.4, 2.0, WX + 0.03, 1.2, C.WELLNESS_DOOR_Z);
  box('door', 0.05, 2.3, 0.89, WX + 0.07, 1.15, C.WELLNESS_DOOR_Z - 0.455);
  box('door', 0.05, 2.3, 0.89, WX + 0.07, 1.15, C.WELLNESS_DOOR_Z + 0.455);
  flat('grass', WX, -C.PAVE_HALF, C.STREET_B.z0, C.STREET_B.z1, 0.008);
  box('kerb', 0.08, 0.08, wLen, -C.PAVE_HALF, 0.04, wMid);
  const wellText = textOf(texts, 'wellness').toUpperCase();
  const wellnessSignPos = new THREE.Vector3(WX + 0.02, 4.6, -60);
  if (wellText) {
    const t = keepTex(signTexture(wellText, 2048, 192, { bg: null, fg: '#2b2d31', border: false }));
    const mat = lambert('#ffffff', { map: t, transparent: true, depthWrite: false });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.125).rotateY(Math.PI / 2), mat);
    sign.position.copy(wellnessSignPos);
    sign.name = 'wellnessSign';
    group.add(sign);
  }

  // --- 6. The entrance ---
  const EZ = C.PLAZA.z1; // front wall face
  const EH = C.ENTRANCE_H;
  const DW = C.DOOR_W;
  const DH = C.DOOR_H;
  const T = 0.3; // wall thickness
  const sx = C.STUDENTS_X;
  const ax = C.ADULTS_X;
  // Solid pieces between and around the two doorways.
  const pieces = [
    [C.PLAZA.x0, sx - DW / 2],
    [sx + DW / 2, ax - DW / 2],
    [ax + DW / 2, C.PLAZA.x1],
  ];
  for (const [x0, x1] of pieces) {
    const w = x1 - x0;
    const xc = (x0 + x1) / 2;
    box('concrete', w, EH - 1, T, xc, 1 + (EH - 1) / 2, EZ - T / 2);
    // The old tiled base is thicker than the concrete sitting on it.
    worldUV(box('oldTile', w, 1, T + 0.04, xc, 0.5, EZ - T / 2 + 0.02), 0.6, 0.3, 'xy');
  }
  for (const dx of [sx, ax]) {
    box('concrete', DW, EH - DH, T, dx, DH + (EH - DH) / 2, EZ - T / 2);
    plane('interior', DW, DH, dx, DH / 2, EZ - T + 0.01);
  }
  box('concrete', 24, EH, 10, 0, EH / 2, EZ - T - 5);
  box('trim', 24.2, 0.2, 0.4, 0, EH - 0.1, EZ - 0.05); // coping
  box('concrete', 8, 0.12, 1.6, 0, 2.8, EZ + 0.8); // canopy
  box('trim', 8.02, 0.2, 0.04, 0, 2.8, EZ + 1.6);

  // Sliding doors: they move sideways into the wall, students' to -X, adults' to +X.
  const doorGeo = new THREE.BoxGeometry(DW + 0.02, DH, 0.04);
  const slideMat = mats.slideDoor;
  const doors = {
    students: { mesh: new THREE.Mesh(doorGeo, slideMat), x: sx, dir: -1 },
    adults: { mesh: new THREE.Mesh(doorGeo, slideMat), x: ax, dir: 1 },
  };
  for (const [name, d] of Object.entries(doors)) {
    d.mesh.position.set(d.x, DH / 2, EZ - T / 2);
    d.mesh.name = `${name}Door`;
    group.add(d.mesh);
  }

  // Entrance signs.
  const signMeshes = [];
  function wallSign(text, w, h, x, y, cw, ch) {
    const t = keepTex(signTexture(text, cw, ch));
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lambert('#ffffff', { map: t }));
    mesh.position.set(x, y, EZ + 0.07);
    group.add(mesh);
    signMeshes.push(mesh);
    return mesh;
  }
  wallSign(textOf(texts, 'entrance'), 5.2, 0.7, 0, 3.75, 1024, 138).name = 'entranceSign';
  wallSign(textOf(texts, 'studentsDoor'), 1.3, 0.28, sx, 2.52, 512, 110).name = 'studentsSign';
  wallSign(textOf(texts, 'adultsDoor'), 1.3, 0.28, ax, 2.52, 512, 110).name = 'adultsSign';

  // A poster on the wall beside the students' door, at eye height. `text.poster` is a list
  // of lines (a single string is one line); no lines, no poster.
  const posterLines = (Array.isArray(texts.poster) ? texts.poster : [texts.poster])
    .filter((l) => typeof l === 'string' && l.trim() !== '')
    .map((l) => l.trim());
  const posterPos = new THREE.Vector3(sx - DW / 2 - 1.2, 1.6, EZ + 0.06);
  if (posterLines.length) {
    const t = keepTex(sloganTexture(posterLines));
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.25), lambert('#ffffff', { map: t }));
    poster.position.copy(posterPos);
    poster.name = 'neverTrustPoster';
    group.add(poster);
  }

  // Wristband scanner post.
  const SC = C.SCANNER;
  box('metal', 0.14, 0.95, 0.14, SC.x, 0.475, SC.z);
  box('metal', 0.24, 0.04, 0.24, SC.x, 0.02, SC.z);
  const tilt = new THREE.Matrix4().makeRotationX(0.5).setPosition(SC.x, 1.0, SC.z);
  box('reader', 0.26, 0.04, 0.2, 0, 0, 0, tilt);
  const lightMat = new THREE.MeshBasicMaterial({ color: '#3a3d40' });
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.04), lightMat);
  light.position.set(0.08, 0.03, 0.06).applyMatrix4(tilt);
  light.rotation.x = 0.5; // the plate tilts up toward the approaching player
  light.name = 'scannerLight';
  group.add(light);
  addCollider(SC.x - 0.15, SC.x + 0.15, SC.z - 0.15, SC.z + 0.15);

  // Lockers against the front wall.
  const L = C.LOCKERS;
  const lw = L.x1 - L.x0;
  const lx = (L.x0 + L.x1) / 2;
  box('locker', lw, 1.9, 0.5, lx, 0.95, EZ + 0.25 + 0.04);
  plane('lockerFront', lw - 0.04, 1.86, lx, 0.95, EZ + 0.545);
  addCollider(L.x0, L.x1, EZ, EZ + 0.6);

  // --- 7. Lampposts with camera heads and double-sided sign plates ---
  const lampText = textOf(texts, 'lamppost');
  const lampMat = lambert('#ffffff', { map: keepTex(signTexture(lampText, 512, 300)) });
  const lampSignGeos = [];
  const lampSigns = [];
  const lampSpots = [];
  for (const z of [-4, -12, -20, -56, -64]) lampSpots.push([-C.LAMP_X, z], [C.LAMP_X, z]);
  for (const z of [-31, -51.1]) lampSpots.push([-10.4, z], [10.4, z]);
  for (const [x, z] of lampSpots) {
    const s = Math.sign(x) || 1; // plates and arms lean toward the middle of the street
    push('metal', new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8).translate(x, 2.2, z));
    box('metal', 0.9, 0.06, 0.08, x - s * 0.45, 4.35, z);
    box('lamp', 0.42, 0.1, 0.22, x - s * 0.8, 4.3, z);
    box('camera', 0.2, 0.13, 0.13, x - s * 0.16, 3.7, z); // camera head on a stub
    box('void', 0.05, 0.07, 0.07, x - s * 0.28, 3.68, z);
    const cx = x - s * 0.36;
    const y = C.LAMP_SIGN_Y;
    box('metal', 0.58, 0.36, 0.03, cx, y, z);
    box('metal', 0.1, 0.04, 0.04, x - s * 0.06, y + 0.12, z);
    box('metal', 0.1, 0.04, 0.04, x - s * 0.06, y - 0.12, z);
    lampSignGeos.push(new THREE.PlaneGeometry(0.54, 0.32).translate(cx, y, z + 0.017));
    lampSignGeos.push(new THREE.PlaneGeometry(0.54, 0.32).rotateY(Math.PI).translate(cx, y, z - 0.017));
    lampSigns.push(new THREE.Vector3(cx, y, z));
    addCollider(x - 0.1, x + 0.1, z - 0.1, z + 0.1);
  }
  const lampSignMesh = new THREE.Mesh(mergeGeometries(lampSignGeos, false), lampMat);
  lampSignGeos.forEach((g) => g.dispose());
  lampSignMesh.name = 'lampSigns';
  group.add(lampSignMesh);

  // --- 8. Backdrop: uniform pale blocks and a far wall closing the horizon ---
  const BH = 12;
  function blockRow(x0, x1, z0, z1, len = 12, gap = 2) {
    for (let z = z0; z - len >= z1 - 0.01; z -= len + gap) {
      box('backdrop', x1 - x0, BH, len, (x0 + x1) / 2, BH / 2, z - len / 2);
    }
  }
  const sideSegs = [[14, -22], [-32, -68], [-78, -118]];
  for (const [xa, xb] of [[22, 32], [36, 46], [50, 60]]) {
    for (const [z0, z1] of sideSegs) {
      blockRow(xa, xb, z0, z1);
      blockRow(-xb, -xa, z0, z1);
    }
  }
  // Fill between the near buildings and the first backdrop row.
  for (const s of [-1, 1]) {
    blockRow(s > 0 ? 12 : -20, s > 0 ? 20 : -12, 0, -22, 10, 2);
    box('backdrop', 8, 8, 16, s * 16, 4, -84.3);
    box('backdrop', 8, 8, 18, s * 16, 4, -61);
  }
  for (const z0 of [26, 40]) {
    for (let x = -20; x < 20; x += 14) box('backdrop', 12, BH, 10, x + 6, BH / 2, z0 - 5);
  }
  for (const z0 of [-96, -110]) {
    for (let x = -20; x < 20; x += 14) box('backdrop', 12, BH, 10, x + 6, BH / 2, z0 - 5);
  }
  const FW = C.FAR_WALL;
  const farWall = new THREE.Mesh(new THREE.BoxGeometry(FW * 2, 46, FW * 2), mats.farwall);
  farWall.position.set(0, 22.5, -40);
  farWall.name = 'farWall';
  group.add(farWall);

  // --- Merge the batches into one mesh per material ---
  for (const [key, list] of Object.entries(batches)) {
    if (!list.length || !mats[key]) continue;
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mats[key]);
    mesh.name = `city:${key}`;
    group.add(mesh);
  }

  // Bollards, instanced.
  const bollardMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.85, 10).translate(0, 0.425, 0),
    mats.bollard,
    bollards.length,
  );
  const tmp = new THREE.Matrix4();
  bollards.forEach(([x, z], i) => {
    bollardMesh.setMatrixAt(i, tmp.makeTranslation(x, 0, z));
    addCollider(x - 0.13, x + 0.13, z - 0.13, z + 0.13);
  });
  bollardMesh.instanceMatrix.needsUpdate = true;
  bollardMesh.computeBoundingSphere();
  bollardMesh.name = 'bollards';
  group.add(bollardMesh);

  // --- Walkable rectangles (inset by the wall margin, overlapping >= 0.5 m) ---
  const M = C.MARGIN;
  const ph = C.PAVE_HALF - M;
  const zh = C.ZEBRA_HALF - 0.3;
  const walkable = [
    { minX: -ph, maxX: ph, minZ: C.CROSS1.z0, maxZ: C.HOME_Z - M },
    { minX: -zh, maxX: zh, minZ: C.CROSS1.z1 - 0.6, maxZ: C.CROSS1.z0 + 0.6 },
    { minX: C.SQUARE.x0 + M, maxX: C.SQUARE.x1 - M, minZ: C.SQUARE.z1 + M, maxZ: C.SQUARE.z0 },
    { minX: -ph, maxX: ph, minZ: C.STREET_B.z1, maxZ: C.STREET_B.z0 + 1.0 },
    { minX: -zh, maxX: zh, minZ: C.CROSS2.z1 - 0.6, maxZ: C.CROSS2.z0 + 0.6 },
    { minX: C.PLAZA.x0 + M, maxX: C.PLAZA.x1 - M, minZ: EZ + 0.6, maxZ: C.PLAZA.z0 },
  ];

  // --- Anchors ---
  const okM = okaforM || frame(C.PAVE_HALF, C.OKAFOR_Z, -Math.PI / 2);
  const anchors = {
    spawn: { x: 0, z: 0, yaw: 0 },
    exitSpawn: { x: sx, z: EZ + 1.4, yaw: Math.PI },
    lampSigns,
    crosswalk1: new THREE.Vector3(0, 0, (C.CROSS1.z0 + C.CROSS1.z1) / 2),
    crosswalk2: new THREE.Vector3(0, 0, (C.CROSS2.z0 + C.CROSS2.z1) / 2),
    statueHead: new THREE.Vector3(S.x, b + 2.98, S.z),
    statuePlaque: new THREE.Vector3(S.x, 0.62, S.z + 0.82),
    chantSpot: { x: S.x, z: S.z + 0.8 + 3 },
    kioskScreen: screen.position.clone(),
    kioskStand: { x: K.x - 0.9, z: K.z },
    okaforWindow: worldOf(okM, 0, 1.5, 0.07),
    okaforDoor: worldOf(okM, -1.9, 1.15, 0.09),
    wellnessSign: wellnessSignPos.clone(),
    wellnessDoor: new THREE.Vector3(WX + 0.1, 1.15, C.WELLNESS_DOOR_Z),
    entranceDoor: new THREE.Vector3(sx, DH / 2, EZ - T / 2),
    adultDoor: new THREE.Vector3(ax, DH / 2, EZ - T / 2),
    scanner: new THREE.Vector3(SC.x, 1.0, SC.z),
    lockers: new THREE.Vector3(lx, 0.95, EZ + 0.55),
    entranceWallBase: new THREE.Vector3(8, 0.5, EZ + 0.04),
    poster: posterPos.clone(),
    // The front door of the player's home (the house closing the home street, door at x = 0).
    homeDoor: new THREE.Vector3(0, 1.17, C.HOME_Z - 0.09),
  };

  // --- Controls ---
  function setCrosswalkColor(color) {
    try {
      mats.stripes.color.set(colour(color, '#f2f2ee'));
    } catch {
      mats.stripes.color.set('#f2f2ee');
    }
  }

  function setDoorOpen(which, t) {
    const d = doors[which];
    if (!d) return;
    const k = clamp(num(t, 0), 0, 1);
    d.mesh.position.x = d.x + d.dir * DW * k;
  }

  function setScannerLight(color) {
    try {
      lightMat.color.set(colour(color, '#3a3d40'));
    } catch {
      lightMat.color.set('#3a3d40');
    }
  }

  function dispose() {
    const seen = new Set();
    group.traverse((obj) => {
      if (obj.geometry && !seen.has(obj.geometry)) {
        seen.add(obj.geometry);
        obj.geometry.dispose();
      }
      const ms = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of ms) {
        if (!seen.has(m)) {
          seen.add(m);
          m.dispose();
        }
      }
    });
    for (const m of Object.values(mats)) m.dispose();
    for (const t of textures) t.dispose();
  }

  return {
    group,
    walkable,
    colliders,
    anchors,
    setCrosswalkColor,
    setDoorOpen,
    setScannerLight,
    dispose,
  };
}
