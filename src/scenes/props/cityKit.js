import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// What the whole city is made of: one set of materials, one kind of house front, one kind of
// lamppost. Every district is a "part": static pieces are collected per material and merged
// into one mesh per material when the part is finished, so a street is a handful of draw
// calls, and a part that is behind the player is not drawn at all.
//
// World: metres, ground y = 0, north is -Z, +X is east. Yaw 0 faces -Z and grows to the left
// (toward -X), the same as the player's.
// Things are built in a local frame (origin at the bottom centre of the front, front facing
// local +Z, local +X along the front) and turned into place with frame(x, z, rotY):
//   rotY = 0      front faces +Z (south)     rotY = PI      front faces -Z (north)
//   rotY = +PI/2  front faces +X (east)      rotY = -PI/2   front faces -X (west)

export const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export const COLOURS = {
  wall: '#f2f0ea',
  trim: '#d6d4ce',
  roof: '#b8bbbe',
  door: '#8e9297',
  glass: '#4d5d6c',
  void: '#14171b',
  curtain: '#ece5d6',
  ground: '#d8d6cf',
  kerb: '#c2c0b9',
  asphalt: '#3b3d40',
  paint: '#e6e6e0',
  midline: '#d9a52e', // between two ways of traffic; white only ever says where to stop
  bronze: '#7c6242',
  plaque: '#8a6a42',
  stone: '#bdb8ae',
  concrete: '#b2b1ac',
  darkConcrete: '#85878a',
  grey: '#a3a5a7',
  metal: '#8a8e92',
  camera: '#2c2f33',
  lamp: '#f4f2ea',
  bench: '#c4beb2',
  kiosk: '#e8e8e4',
  grass: '#86a077',
  dirt: '#a79a85',
  wood: '#a98a66',
  bark: '#7b6550',
  backdrop: '#e3e1db',
  farwall: '#ecebe7',
  interior: '#16181b',
  slideDoor: '#272a2e',
  locker: '#9a9ea2',
  bollard: '#cfcdc6',
  reader: '#33363a',
  signPlate: '#f4f3ee',
  // The school's paints: the only bright colours in the city.
  paintYellow: '#e9c95a',
  paintBlue: '#5b9bc9',
  paintGreen: '#7fb27a',
  paintOrange: '#dd9558',
  paintCream: '#f0e2b8',
};

// --- Small helpers, shared by every part ---------------------------------------------------------

export const num = (v, def) => (typeof v === 'number' && Number.isFinite(v) ? v : def);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const colour = (v, def) => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? v : def);

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function toTexture(canvas, repeat = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Largest font size (px) that fits the text into maxW; leaves the context set to it.
export function fitFont(g, text, size, maxW, weight = 'bold') {
  let px = size;
  for (; px > 8; px -= 2) {
    g.font = `${weight} ${px}px ${FONT}`;
    const m = g.measureText(text);
    const w = m && typeof m.width === 'number' ? m.width : 0;
    if (w <= maxW) break;
  }
  return px;
}

// Text broken into lines no wider than maxW, in the context's current font.
export function wrapLines(g, text, maxW, most = 6) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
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
  return lines.slice(0, most);
}

// A plain sign: off-white plate, dark centred text. Missing text leaves it blank.
export function signTexture(text, w, h, { bg = COLOURS.signPlate, fg = '#2a2c30', border = true } = {}) {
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

// Set texture coordinates from world position so merged pieces line up seamlessly.
// mode 'xz' for the ground, 'xy' for walls facing Z, 'zy' for walls facing X.
export function worldUV(geo, su, sv, mode) {
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!p || !uv) return geo;
  for (let i = 0; i < p.count; i++) {
    if (mode === 'xz') uv.setXY(i, p.getX(i) / su, -p.getZ(i) / sv);
    else if (mode === 'zy') uv.setXY(i, p.getZ(i) / su, p.getY(i) / sv);
    else uv.setXY(i, p.getX(i) / su, p.getY(i) / sv);
  }
  uv.needsUpdate = true;
  return geo;
}

// --- Textures every part can use -------------------------------------------------------------------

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

// Small yellowed glazed tiles in running bond, with grime in the grout: what the entrance
// and the old station are built over. One canvas covers 0.6 m x 0.3 m of wall.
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

// A front door: the opening's width and height, the step up to it, and how far the dark
// recess behind it goes back.
export const DOOR = { w: 1.0, h: 2.1, sill: 0.12, depth: 1.3 };

// --- The kit ---------------------------------------------------------------------------------------

// The bars of a zebra across a road from a0 to a1 (painted edge to painted edge): as many on each
// side of the middle, half a metre wide and nearly as far apart. -> [[from, to], ...], low to high
export function zebraBars(a0, a1) {
  const lo = Math.min(a0, a1);
  const len = Math.abs(a1 - a0);
  const n = 2 * Math.max(1, Math.round((len + 0.47) / 0.97 / 2));
  const pitch = (len - 0.5) / (n - 1);
  return Array.from({ length: n }, (_, i) => [lo + i * pitch, lo + i * pitch + 0.5]);
}

export function createCityKit({ lampText = '', crosswalkColor = '#f2f2ee' } = {}) {
  const textures = [];
  const keepTex = (t) => {
    textures.push(t);
    return t;
  };
  const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

  const mats = {};
  for (const key of Object.keys(COLOURS)) mats[key] = lambert(COLOURS[key]);
  mats.lamp.emissive = new THREE.Color('#6a6860');
  mats.paving = lambert('#ffffff', { map: keepTex(pavingTexture()) });
  mats.oldTile = lambert('#ffffff', { map: keepTex(oldTileTexture()) });
  mats.stripes = lambert(colour(crosswalkColor, '#f2f2ee'));
  mats.lampSign = lambert('#ffffff', { map: keepTex(signTexture(lampText, 512, 300)) });

  // Every lamppost camera, for the cameras that turn (see createCameras below).
  const lampHeads = [];
  // The lamps themselves, for the light they throw at night (createLampLight below).
  const lamps = [];
  // Where every lamppost's sign hangs (the same sign on each), for reading it.
  const lampSigns = [];
  // Every front door in the city: { id, color, empty, part, x, y, z, rotY }. x, y, z is the
  // middle of the opening's bottom edge, on the face of the wall; rotY is the way the front
  // faces (frame(x, z, rotY) is the house front's frame, with the opening centred on x = 0).
  const doors = [];

  // The ground every building stands on, for the map: { minX, maxX, minZ, maxZ }.
  const blocks = [];

  const frame = (x, z, rotY = 0) => new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z);
  const worldOf = (m, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m);

  // Add (or fetch) a material of your own, used by every part under this name.
  function mat(name, color, extra) {
    if (!mats[name]) mats[name] = lambert(color, extra);
    return mats[name];
  }

  function part(name) {
    const group = new THREE.Group();
    group.name = `city:${name}`;
    const batches = {};
    const colliders = [];
    const walkable = [];

    const push = (key, geo) => {
      (batches[key] || (batches[key] = [])).push(geo);
      return geo;
    };
    // A box by its size and centre, in the frame `m` (world coordinates without one).
    const box = (key, w, h, d, x, y, z, m) => {
      const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
      if (m) g.applyMatrix4(m);
      return push(key, g);
    };
    // A vertical plane facing local +Z.
    const plane = (key, w, h, x, y, z, m) => {
      const g = new THREE.PlaneGeometry(w, h).translate(x, y, z);
      if (m) g.applyMatrix4(m);
      return push(key, g);
    };
    // A horizontal rectangle in world coordinates, facing up.
    const flat = (key, x0, x1, z0, z1, y) => {
      const g = new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)).rotateX(-Math.PI / 2);
      g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
      return push(key, g);
    };
    const paving = (x0, x1, z0, z1, y = 0.003) => worldUV(flat('paving', x0, x1, z0, z1, y), 2, 2, 'xz');

    // Nobody walks through this rectangle / the player may walk inside this one.
    const solid = (minX, maxX, minZ, maxZ) =>
      colliders.push({ minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX), minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ) });
    const walk = (minX, maxX, minZ, maxZ) =>
      walkable.push({ minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX), minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ) });

    // A building stands on this rectangle (drawn on the map, nothing else).
    const footprint = (x0, x1, z0, z1) =>
      blocks.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });

    // A textured rectangle of its own (signs, posters): not merged. `opts` goes to the material.
    function sign(texture, w, h, x, y, z, rotY = 0, { basic = false, ...opts } = {}) {
      const material = basic
        ? new THREE.MeshBasicMaterial({ map: texture, ...opts })
        : new THREE.MeshLambertMaterial({ map: texture, ...opts });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      keepTex(texture);
      group.add(mesh);
      return mesh;
    }

    // --- House fronts ---
    // A window as a builder would set it: a stone surround standing out of the wall, white
    // glazing bars (planes, they are only seen from the front), curtains drawn back to the
    // sides, a sill that throws a little shadow. The glass catches the sky (surfaces.js).
    function windowAt(m, x, y, curtains = true) {
      const W = 1.1;
      const H = 1.4;
      box('trim', 1.34, 0.13, 0.09, x, y + 0.765, 0.045, m); // head
      box('trim', 0.12, H, 0.08, x - 0.61, y, 0.04, m); // jambs
      box('trim', 0.12, H, 0.08, x + 0.61, y, 0.04, m);
      box('trim', 1.42, 0.08, 0.17, x, y - 0.74, 0.085, m); // sill
      plane(curtains ? 'glass' : 'void', W, H, x, y, 0.012, m);
      if (curtains) {
        plane('curtain', 0.24, 1.3, x - 0.42, y - 0.03, 0.016, m);
        plane('curtain', 0.24, 1.3, x + 0.42, y - 0.03, 0.016, m);
        plane('curtain', W, 0.1, x, y + 0.63, 0.017, m);
      }
      // The sash: an outer frame, one upright and one bar across, all alike.
      const z = 0.022;
      plane('signPlate', W, 0.06, x, y + H / 2 - 0.03, z, m);
      plane('signPlate', W, 0.08, x, y - H / 2 + 0.04, z, m);
      plane('signPlate', 0.06, H - 0.1, x - W / 2 + 0.03, y, z, m);
      plane('signPlate', 0.06, H - 0.1, x + W / 2 - 0.03, y, z, m);
      plane('signPlate', 0.045, H - 0.1, x, y, z + 0.002, m);
      plane('signPlate', W - 0.1, 0.045, x, y + 0.27, z + 0.002, m);
    }
    // The frame of a front door, standing in an opening in the wall. The door itself is not
    // drawn here: every door in the city is listed in kit.doors and drawn, opened and shut
    // by src/scenes/props/cityDoors.js.
    function doorAt(m, x, { id = '', color = '', empty = false } = {}) {
      const { w, h, sill } = DOOR;
      for (const s of [-1, 1]) box('trim', 0.12, h + 0.12, 0.1, x + s * (w / 2 + 0.06), sill + (h + 0.12) / 2, 0.02, m);
      box('trim', w + 0.24, 0.12, 0.1, x, sill + h + 0.06, 0.02, m);
      box('trim', 1.3, sill, 0.34, x, sill / 2, 0.17, m);
      const at = worldOf(m, x, sill, 0);
      const out = new THREE.Vector3(0, 0, 1).transformDirection(m);
      doors.push({ id, color, empty, part: name, x: at.x, y: at.y, z: at.z, rotY: Math.atan2(out.x, out.z) });
    }
    // The body of a building with a doorway in it: a recess DOOR.depth deep, dark inside.
    function bodyWithDoor(m, w, h, d, x) {
      const D = DOOR;
      const l = x - D.w / 2 + w / 2; // wall to the left of the opening, and to the right
      const r = w / 2 - x - D.w / 2;
      const top = D.sill + D.h;
      box('wall', w, h, d - D.depth, 0, h / 2, -D.depth - (d - D.depth) / 2, m);
      box('wall', l, h, D.depth, -w / 2 + l / 2, h / 2, -D.depth / 2, m);
      box('wall', r, h, D.depth, w / 2 - r / 2, h / 2, -D.depth / 2, m);
      box('wall', D.w, h - top, D.depth, x, top + (h - top) / 2, -D.depth / 2, m);
      box('wall', D.w, D.sill, D.depth, x, D.sill / 2, -D.depth / 2, m);
      // The dark lining of the recess.
      plane('void', D.w, D.h, x, D.sill + D.h / 2, -D.depth + 0.01, m);
      const side = (sx) => {
        const g = new THREE.PlaneGeometry(D.depth - 0.02, D.h).rotateY((-sx * Math.PI) / 2);
        g.translate(x + sx * (D.w / 2 - 0.005), D.sill + D.h / 2, -D.depth / 2);
        push('void', g.applyMatrix4(m));
      };
      side(-1);
      side(1);
      push('void', new THREE.PlaneGeometry(D.w, D.depth - 0.02).rotateX(Math.PI / 2).translate(x, top - 0.005, -D.depth / 2).applyMatrix4(m));
      push('void', new THREE.PlaneGeometry(D.w, D.depth - 0.02).rotateX(-Math.PI / 2).translate(x, D.sill + 0.005, -D.depth / 2).applyMatrix4(m));
    }
    // One building front with its body behind it (local -Z). Three windows a floor (two in a
    // narrow house), a door. `door` can give it an id of its own ('home', 'okafor') and a colour.
    function facade(m, { w = 6, h = 6.4, d = 8, floors = 2, doorX = -1.9, curtains = true, door = {} } = {}) {
      bodyWithDoor(m, w, h, d, doorX);
      const a = worldOf(m, -w / 2, 0, 0);
      const b = worldOf(m, w / 2, 0, -d);
      footprint(a.x, b.x, a.z, b.z);
      // The plinth course stops at the doorway.
      const l = doorX - 0.62 + w / 2;
      const r = w / 2 - doorX - 0.62;
      box('trim', l, 0.45, 0.05, -w / 2 + l / 2, 0.225, 0.025, m);
      box('trim', r, 0.45, 0.05, w / 2 - r / 2, 0.225, 0.025, m);
      // Cornice in two steps, the gutter along it, a band at every floor.
      box('trim', w + 0.04, 0.22, 0.2, 0, h - 0.11, 0.08, m);
      box('trim', w + 0.04, 0.1, 0.1, 0, h - 0.27, 0.05, m);
      box('metal', w, 0.09, 0.09, 0, h + 0.045, 0.14, m);
      for (let f = 1; f < floors; f++) box('trim', w, 0.1, 0.05, 0, f * 3 - 0.05, 0.025, m);
      // The joints between one house and the next.
      box('trim', 0.14, h, 0.05, -w / 2 + 0.07, h / 2, 0.025, m);
      box('trim', 0.14, h, 0.05, w / 2 - 0.07, h / 2, 0.025, m);
      // A downpipe at the end away from the door, with a shoe at the bottom.
      const pipeX = Math.abs(w / 2 - 0.24 - doorX) > 0.9 ? w / 2 - 0.24 : -w / 2 + 0.24;
      box('metal', 0.08, h - 0.2, 0.08, pipeX, (h - 0.2) / 2 + 0.1, 0.1, m);
      box('metal', 0.1, 0.08, 0.1, pipeX, 0.06, 0.1, m);
      box('metal', 0.1, 0.1, 0.12, pipeX, h - 0.08, 0.1, m); // the hopper under the gutter
      // The roof, with what stands on it against the sky: a chimney stack, an aerial, a vent.
      box('roof', w - 0.3, 0.25, d - 0.3, 0, h + 0.125, -d / 2, m);
      const cx = -pipeX * 0.72;
      box('wall', 0.7, 1.4, 0.55, cx, h + 0.95, -1.0, m);
      box('trim', 0.82, 0.08, 0.66, cx, h + 1.69, -1.0, m);
      for (const s of [-0.16, 0.16]) box('roof', 0.14, 0.32, 0.14, cx + s, h + 1.89, -1.0, m);
      const ax = cx + (cx > 0 ? -1.2 : 1.2);
      box('metal', 0.04, 1.6, 0.04, ax, h + 1.05, -2.4, m);
      box('metal', 0.9, 0.03, 0.03, ax, h + 1.7, -2.4, m);
      box('metal', 0.6, 0.03, 0.03, ax, h + 1.5, -2.4, m);
      box('metal', 0.03, 0.03, 0.5, ax, h + 1.7, -2.4 - 0.25, m);
      box('metal', 0.3, 0.35, 0.3, -cx * 0.4, h + 0.42, -3.4, m);
      // A hood over the door on two brackets, and the same mat in front of every door.
      box('trim', 1.6, 0.09, 0.42, doorX, DOOR.sill + DOOR.h + 0.3, 0.21, m);
      for (const s of [-1, 1]) box('trim', 0.07, 0.26, 0.3, doorX + s * 0.72, DOOR.sill + DOOR.h + 0.13, 0.15, m);
      push('asphalt', new THREE.PlaneGeometry(0.9, 0.55).rotateX(-Math.PI / 2).translate(doorX, 0.005, 0.66).applyMatrix4(m));
      const step = w >= 6.8 ? 2.2 : 1.9;
      const cols = w < 5 ? [-w / 4, w / 4] : [-step, 0, step];
      for (let f = 0; f < floors; f++) {
        const y = 1.5 + f * 3;
        for (const s of cols) {
          if (f === 0 && Math.abs(s - doorX) < 0.5) doorAt(m, doorX, { empty: !curtains, ...door });
          else {
            windowAt(m, s, y, curtains);
            // Houses of two floors keep a window box upstairs, with nothing in it.
            if (f > 0 && floors === 2) box('trim', 1.1, 0.2, 0.2, s, y - 0.88, 0.18, m);
          }
        }
      }
    }

    // --- Roads ---
    // What tells the two ways of a road apart: two unbroken yellow lines down the middle `c`,
    // from s0 to s1. (A broken white one would mean that both lanes go the same way.)
    function midline(axis, s0, s1, c) {
      if (s1 - s0 < 0.5) return;
      for (const t of [-0.18, 0.06]) {
        if (axis === 'x') flat('midline', s0, s1, c + t, c + t + 0.12, 0.009);
        else flat('midline', c + t, c + t + 0.12, s0, s1, 0.009);
      }
    }
    // Where cars wait: a white line across their own half, the right-hand one. `dir` is the way
    // they come along the axis (+1 or -1), `s` the end of the line nearest to the crossing.
    function stopLine(axis, s, c, half, dir) {
      const s1 = s - dir * 0.3;
      const right = axis === 'x' ? dir : -dir;
      const t = [c + right * 0.28, c + right * (half - 0.25)];
      if (axis === 'x') flat('paint', s, s1, t[0], t[1], 0.009);
      else flat('paint', t[0], t[1], s, s1, 0.009);
    }
    // A road along X or Z: asphalt, the middle lines, kerbs. `gaps` are [from, to] along
    // its length where there is no line and no kerb (crossings, junctions).
    function road(axis, a0, a1, b0, b1, gaps = []) {
      const lo = Math.min(a0, a1);
      const hi = Math.max(a0, a1);
      const bl = Math.min(b0, b1);
      const bh = Math.max(b0, b1);
      const strip = (key, s0, s1, t0, t1, y) => (axis === 'x' ? flat(key, s0, s1, t0, t1, y) : flat(key, t0, t1, s0, s1, y));
      strip('asphalt', lo, hi, bl, bh, 0.006);
      const mid = (bl + bh) / 2;
      // Up to every crossing and junction, and a line to wait at on both sides of it.
      const breaks = [];
      for (const [g0, g1] of gaps.map(([p, q]) => [Math.min(p, q), Math.max(p, q)]).sort((p, q) => p[0] - q[0])) {
        const last = breaks[breaks.length - 1];
        if (last && g0 - last[1] < 1) last[1] = Math.max(last[1], g1);
        else breaks.push([g0, g1]);
      }
      let at = lo + 0.5;
      for (const [g0, g1] of breaks) {
        if (g0 - lo > 1) {
          midline(axis, at, g0 - 0.45, mid);
          stopLine(axis, g0 - 0.45, mid, (bh - bl) / 2, 1);
        }
        if (hi - g1 > 1) stopLine(axis, g1 + 0.45, mid, (bh - bl) / 2, -1);
        at = g1 + 0.45;
      }
      midline(axis, at, hi - 0.5, mid);
      // Kerbs run between the gaps.
      const cuts = [...gaps.map(([g0, g1]) => [Math.min(g0, g1), Math.max(g0, g1)]), [hi, hi]].sort((p, q) => p[0] - q[0]);
      let from = lo;
      for (const [g0, g1] of cuts) {
        const to = Math.min(g0, hi);
        if (to - from > 0.3) {
          const len = to - from;
          const c = (from + to) / 2;
          for (const edge of [bl + 0.1, bh - 0.1]) {
            if (axis === 'x') box('kerb', len, 0.1, 0.2, c, 0.05, edge);
            else box('kerb', 0.2, 0.1, len, edge, 0.05, c);
          }
        }
        from = Math.max(from, g1);
      }
    }
    // A zebra for someone walking along `axis` from a0 to a1, between b0 and b1: bars along the way
    // the traffic goes, side by side across the road; all of them change colour together.
    function zebra(axis, a0, a1, b0, b1) {
      const lo = Math.min(b0, b1);
      const hi = Math.max(b0, b1);
      for (const [from, to] of zebraBars(a0, a1)) {
        if (axis === 'z') flat('stripes', lo, hi, from, to, 0.01);
        else flat('stripes', from, to, lo, hi, 0.01);
      }
      // Blistered slabs on the pavement at both ends, for feet that cannot see the stripes.
      const s0 = Math.min(a0, a1);
      const s1 = Math.max(a0, a1);
      for (const [p0, p1] of [[s0 - 1.05, s0 - 0.45], [s1 + 0.45, s1 + 1.05]]) {
        if (axis === 'z') flat('kerb', lo, hi, p0, p1, 0.007);
        else flat('kerb', p0, p1, lo, hi, 0.007);
      }
    }

    // --- Lampposts ---
    // `yaw` is the way the arm reaches. The sign hangs under it and reads from both sides;
    // the camera is drawn by createCameras, so that it can turn. At a `kerb` the sign hangs on
    // the other side, over the pavement: a bus would take it along.
    function lamp(x, z, yaw, { kerb = false } = {}) {
      const m = frame(x, z, yaw); // local -Z is the way the arm reaches
      const out = kerb ? 1 : -1;
      push('metal', new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8).translate(x, 2.2, z));
      box('metal', 0.08, 0.06, 0.9, 0, 4.35, -0.45, m);
      box('lamp', 0.22, 0.1, 0.42, 0, 4.3, -0.8, m);
      const y = 2.3;
      box('metal', 0.03, 0.36, 0.58, 0, y, out * 0.36, m);
      box('metal', 0.04, 0.04, 0.1, 0, y + 0.12, out * 0.06, m);
      box('metal', 0.04, 0.04, 0.1, 0, y - 0.12, out * 0.06, m);
      push('lampSign', new THREE.PlaneGeometry(0.54, 0.32).rotateY(Math.PI / 2).translate(0.017, y, out * 0.36).applyMatrix4(m));
      push('lampSign', new THREE.PlaneGeometry(0.54, 0.32).rotateY(-Math.PI / 2).translate(-0.017, y, out * 0.36).applyMatrix4(m));
      const head = worldOf(m, 0, 3.7, -0.2);
      lampHeads.push({ x: head.x, y: head.y, z: head.z, yaw });
      lampSigns.push(worldOf(m, 0, y, out * 0.36));
      lamps.push(worldOf(m, 0, 4.24, -0.8));
      solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1);
    }

    // A bench, all the same. `rotY` as for a house front: which way the sitter faces.
    const seats = [];
    function bench(x, z, rotY = 0) {
      const m = frame(x, z, rotY);
      box('bench', 1.8, 0.06, 0.45, 0, 0.45, 0, m);
      box('bench', 1.8, 0.4, 0.05, 0, 0.72, -0.22, m);
      box('metal', 0.06, 0.45, 0.45, -0.75, 0.225, 0, m);
      box('metal', 0.06, 0.45, 0.45, 0.75, 0.225, 0, m);
      const a = worldOf(m, -0.9, 0, -0.25);
      const b = worldOf(m, 0.9, 0, 0.23);
      solid(a.x, b.x, a.z, b.z);
      seats.push({ x, z, yaw: rotY + Math.PI });
    }

    // Merge everything into the group. Call once, at the end.
    function finish() {
      for (const [key, list] of Object.entries(batches)) {
        if (!list.length || !mats[key]) continue;
        // Spheres and boxes are indexed and some shapes are not: merging needs them alike.
        const alike = list.some((g) => !g.index) ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list;
        const merged = mergeGeometries(alike, false);
        list.forEach((g) => g.dispose());
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, mats[key]);
        mesh.name = `${name}:${key}`;
        mesh.userData.merged = true; // nobody else holds on to it: see ../town/weld.js
        group.add(mesh);
        delete batches[key];
      }
      return group;
    }

    return {
      name,
      group,
      colliders,
      walkable,
      seats,
      push,
      box,
      plane,
      flat,
      paving,
      solid,
      walk,
      footprint,
      sign,
      windowAt,
      doorAt,
      facade,
      road,
      midline,
      stopLine,
      zebra,
      lamp,
      bench,
      finish,
    };
  }

  return {
    mats,
    mat,
    lambert,
    keepTex,
    frame,
    worldOf,
    part,
    lampHeads,
    lampSigns,
    lamps,
    doors,
    blocks,
    setCrosswalkColor(color) {
      mats.stripes.color.set(colour(color, '#f2f2ee'));
    },
    dispose() {
      for (const m of Object.values(mats)) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}

// --- The light of the lampposts ------------------------------------------------------------------------

// A pool of light on the ground under every lamp, all of them one draw call. `set(k)`: 0 by
// day (nothing is drawn), 1 at night.
export function createLampLight(lamps, { radius = 4.6 } = {}) {
  const [c, g] = makeCanvas(128, 128);
  const fade = g.createRadialGradient(64, 64, 2, 64, 64, 63);
  if (fade) {
    fade.addColorStop(0, 'rgba(255,226,170,0.85)');
    fade.addColorStop(0.35, 'rgba(255,214,150,0.42)');
    fade.addColorStop(1, 'rgba(255,200,130,0)');
    g.fillStyle = fade;
  }
  g.fillRect(0, 0, 128, 128);
  const material = new THREE.MeshBasicMaterial({ map: toTexture(c), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), material, Math.max(1, lamps.length));
  mesh.name = 'lampLight';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const m = new THREE.Matrix4();
  lamps.forEach((v, i) => mesh.setMatrixAt(i, m.makeTranslation(v.x, 0.03, v.z)));
  mesh.count = lamps.length;
  mesh.visible = false;
  return {
    mesh,
    set(k) {
      mesh.visible = k > 0.01;
      material.opacity = 0.42 * k;
    },
  };
}

// --- The cameras on the lampposts ----------------------------------------------------------------------
// One instanced mesh for every camera in the city, and one for their lights. A camera close
// to the player turns to follow them, at a camera's speed, and turns back when they have gone.
const REST_PITCH = -0.45; // looking down the street
const TURN = 1.5; // radians a second
const WATCH_NEAR = 15; // metres

export function createCameras(heads) {
  const body = new THREE.BoxGeometry(0.14, 0.14, 0.26);
  const lens = new THREE.BoxGeometry(0.08, 0.08, 0.06).translate(0, 0, -0.15);
  const tint = (g, hex) => {
    const c = new THREE.Color(hex);
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const geo = mergeGeometries([tint(body, COLOURS.camera), tint(lens, '#0c0e10')]);
  body.dispose();
  lens.dispose();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), heads.length);
  mesh.name = 'lampCameras';
  mesh.frustumCulled = false; // spread over the whole city
  const lights = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.035, 0.035, 0.02).translate(0.045, 0.045, -0.135),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    heads.length,
  );
  lights.name = 'lampCameraLights';
  lights.frustumCulled = false;

  const OFF = new THREE.Color('#1d2022');
  const ON = new THREE.Color('#ff3b2f');
  const state = heads.map((h) => ({ yaw: h.yaw, pitch: REST_PITCH, lit: false }));
  const m = new THREE.Matrix4();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  function place(i) {
    const h = heads[i];
    m.compose(p.set(h.x, h.y, h.z), q.setFromEuler(e.set(state[i].pitch, state[i].yaw, 0)), one);
    mesh.setMatrixAt(i, m);
    lights.setMatrixAt(i, m);
  }
  heads.forEach((_, i) => {
    place(i);
    lights.setColorAt(i, OFF);
  });

  const group = new THREE.Group();
  group.add(mesh, lights);

  return {
    group,
    // `target` is the point to watch; `alert` makes every camera in sight of it watch.
    update(dt, target, alert = false) {
      let moved = false;
      let relit = false;
      const near = alert ? 45 : WATCH_NEAR;
      for (let i = 0; i < heads.length; i++) {
        const h = heads[i];
        const s = state[i];
        const dx = target.x - h.x;
        const dz = target.z - h.z;
        const d = Math.hypot(dx, dz);
        const watching = d < near;
        const yaw = watching && d > 0.05 ? Math.atan2(-dx, -dz) : h.yaw;
        const pitch = watching ? Math.atan2(target.y - h.y, Math.max(d, 0.2)) : REST_PITCH;
        const dy = wrap(yaw - s.yaw);
        const dp = pitch - s.pitch;
        if (Math.abs(dy) > 0.002 || Math.abs(dp) > 0.002) {
          const most = TURN * (alert ? 2 : 1) * dt;
          s.yaw = wrap(s.yaw + clamp(dy, -most, most));
          s.pitch += clamp(dp, -most, most);
          place(i);
          moved = true;
        }
        if (watching !== s.lit) {
          s.lit = watching;
          lights.setColorAt(i, watching ? ON : OFF);
          relit = true;
        }
      }
      if (moved) {
        mesh.instanceMatrix.needsUpdate = true;
        lights.instanceMatrix.needsUpdate = true;
      }
      if (relit) lights.instanceColor.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      lights.geometry.dispose();
      mesh.material.dispose();
      lights.material.dispose();
    },
  };
}
