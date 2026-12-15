import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLOURS, DOOR, makeCanvas, toTexture, seededRandom, fitFont, FONT, clamp } from './cityKit.js';
import { planDoors, makeCycler } from '../../game/doorPlan.js';
import * as TEXT from '../../data/doors.js';

// Every front door in the city. All the leaves are one instanced mesh (and their handles a
// second), so any door can swing by setting its matrix; painted doors are a third. What a door
// does is decided each day by doorPlan.js. What is behind an open door is one of a small pool
// of reveal groups, moved into the recess of the door being opened: at most POOL doors are
// open at once, and a reveal is only placed or taken away while its door is shut.
//
// Door local frame (see cityKit): origin at the middle of the opening's bottom on the wall face,
// +Z out to the street, +X along the front. The leaf hinges on the left (-X, as seen from the
// street) and opens inward (-Z), into the recess DOOR.depth deep.

const POOL = 3;
const LEAF_W = DOOR.w - 0.02;
const LEAF_H = DOOR.h - 0.01;
const LEAF_T = 0.05;
const HINGE_Z = -0.085; // the back face of a shut leaf
const OPEN = 1.42; // radians; still inside the recess
const CRACK = 0.42; // a hand's width at the far edge
const AWAY = 6; // metres: an open door shuts when the player is further than this
const HANDLE = new THREE.Vector3(0.86, 1.0, LEAF_T); // on the leaf, from the hinge
const SAY_GAP = 2.2; // seconds between two lines from inside

// --- Geometry --------------------------------------------------------------------------------

function tinted(g, shade) {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3).fill(shade);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// A leaf with its origin at the hinge (back, bottom, left): x 0..LEAF_W, y 0..LEAF_H, z 0..LEAF_T.
function leafGeometry() {
  const parts = [
    tinted(new THREE.BoxGeometry(LEAF_W, LEAF_H, LEAF_T).translate(LEAF_W / 2, LEAF_H / 2, LEAF_T / 2), 1),
    // Two pressed panels, a shade darker.
    tinted(new THREE.BoxGeometry(0.66, 0.62, 0.01).translate(LEAF_W / 2, 1.5, LEAF_T + 0.002), 0.86),
    tinted(new THREE.BoxGeometry(0.66, 0.78, 0.01).translate(LEAF_W / 2, 0.55, LEAF_T + 0.002), 0.86),
    // The letter slot.
    tinted(new THREE.BoxGeometry(0.3, 0.05, 0.012).translate(LEAF_W / 2, 1.08, LEAF_T + 0.004), 0.22),
  ];
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

// A lever handle: the rose at the origin, the lever reaching back toward the hinge (-X).
function handleGeometry() {
  const parts = [
    new THREE.BoxGeometry(0.05, 0.1, 0.02).translate(0, 0, 0.01),
    new THREE.BoxGeometry(0.03, 0.03, 0.06).translate(0, 0, 0.04),
    new THREE.BoxGeometry(0.15, 0.025, 0.025).translate(-0.06, 0, 0.07),
  ];
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

// --- Canvas pictures ---------------------------------------------------------------------------

// A door painted on the wall: right from across the street, wrong from close by.
function paintTexture() {
  const W = 256;
  const H = 540;
  const [c, g] = makeCanvas(W, H);
  const rnd = seededRandom(31);
  g.fillStyle = COLOURS.door;
  g.fillRect(0, 0, W, H);
  // Brush strokes.
  for (let i = 0; i < 60; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    g.fillRect(rnd() * W, rnd() * H, 4 + rnd() * 50, 2 + rnd() * 3);
  }
  // The painted shadow: on the hinge side and along the top, where no real door has one.
  const sh = g.createLinearGradient(0, 0, 26, 0);
  sh.addColorStop(0, 'rgba(20,22,26,0.55)');
  sh.addColorStop(1, 'rgba(20,22,26,0)');
  g.fillStyle = sh;
  g.fillRect(0, 0, 26, H);
  g.fillStyle = 'rgba(20,22,26,0.3)';
  g.fillRect(0, 0, W, 10);
  // Wobbly panels.
  const wobbly = (x, y, w, h) => {
    g.beginPath();
    const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    g.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k <= 4; k++) {
      const [ax, ay] = pts[k - 1];
      const [bx, by] = pts[k % 4];
      for (let s = 1; s <= 6; s++) g.lineTo(ax + ((bx - ax) * s) / 6 + (rnd() - 0.5) * 5, ay + ((by - ay) * s) / 6 + (rnd() - 0.5) * 5);
    }
    g.closePath();
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fill();
    g.strokeStyle = 'rgba(40,42,46,0.7)';
    g.lineWidth = 4;
    g.stroke();
  };
  wobbly(40, 50, 176, 150);
  wobbly(44, 300, 170, 200);
  // A crooked letter slot.
  g.save();
  g.translate(128, 262);
  g.rotate(0.06);
  g.fillStyle = '#2a2c30';
  g.fillRect(-40, -7, 80, 14);
  g.restore();
  // The handle, with a drip running down from it.
  g.fillStyle = '#5c6064';
  g.fillRect(204, 268, 16, 24);
  g.fillRect(180, 272, 38, 8);
  g.fillRect(208, 292, 5, 46);
  g.beginPath();
  g.arc(210.5, 340, 5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.fillRect(182, 272, 30, 2);
  return toTexture(c);
}

function brickTexture() {
  const [c, g] = makeCanvas(256, 512);
  g.fillStyle = '#c9c2b5'; // mortar
  g.fillRect(0, 0, 256, 512);
  const rnd = seededRandom(17);
  const bw = 64;
  const bh = 24;
  for (let row = 0; row * bh < 512; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let col = -1; col < 5; col++) {
      const v = Math.floor(rnd() * 24);
      g.fillStyle = `rgb(${150 - v},${78 - v / 2},${60 - v / 2})`;
      g.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
    }
  }
  return toTexture(c);
}

// The hallway, seen down its length: white walls, tiles, lights, and the yellow sign.
function hallwayTexture() {
  const W = 256;
  const H = 540;
  const [c, g] = makeCanvas(W, H);
  const vx = W / 2;
  const vy = H * 0.5;
  const quad = (pts, fill) => {
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  const fx = 70; // half size of the far end
  const fy = 90;
  quad([0, 0, W, 0, vx + fx, vy - fy, vx - fx, vy - fy], '#f4f3ee'); // ceiling
  quad([0, H, W, H, vx + fx, vy + fy, vx - fx, vy + fy], '#e8e2da'); // floor
  quad([0, 0, vx - fx, vy - fy, vx - fx, vy + fy, 0, H], '#ecebe6'); // left wall
  quad([W, 0, vx + fx, vy - fy, vx + fx, vy + fy, W, H], '#e2e1dc'); // right wall
  g.fillStyle = '#f8f8f4';
  g.fillRect(vx - fx, vy - fy, fx * 2, fy * 2); // the far wall: around the corner
  // Floor tile lines run to the far end.
  g.strokeStyle = 'rgba(150,140,130,0.5)';
  g.lineWidth = 2;
  for (let i = 0; i <= 6; i++) {
    g.beginPath();
    g.moveTo((W * i) / 6, H);
    g.lineTo(vx - fx + (fx * 2 * i) / 6, vy + fy);
    g.stroke();
  }
  for (let k = 1; k < 7; k++) {
    const t = 1 - 1 / (1 + k * 0.6);
    const y = H + (vy + fy - H) * t;
    const x0 = (vx - fx) * t;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(W - x0, y);
    g.stroke();
  }
  // Ceiling lights.
  g.fillStyle = '#ffffff';
  for (let k = 0; k < 4; k++) {
    const t = 0.15 + k * 0.22;
    const y = (vy - fy) * t;
    const w = 50 * (1 - t * 0.7);
    g.fillRect(vx - w / 2, y, w, 6 * (1 - t * 0.6));
  }
  // The yellow EXIT sign hanging near the far end.
  g.fillStyle = '#e9c95a';
  g.fillRect(vx - 44, vy - fy + 12, 88, 40);
  g.fillStyle = '#2a2c30';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitFont(g, TEXT.HALLWAY_SIGN.exit, 18, 50);
  g.fillText(TEXT.HALLWAY_SIGN.exit, vx - 14, vy - fy + 32);
  g.font = `bold 22px ${FONT}`;
  g.fillText(TEXT.HALLWAY_SIGN.count, vx + 28, vy - fy + 33);
  return toTexture(c);
}

function tileTexture() {
  const [c, g] = makeCanvas(128, 128);
  g.fillStyle = '#e6dfd6';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(140,130,120,0.5)';
  for (let i = 0; i < 4; i++) {
    g.fillRect(i * 32, 0, 2, 128);
    g.fillRect(0, i * 32, 128, 2);
  }
  const t = toTexture(c, true);
  t.repeat.set(3, 3);
  return t;
}

// A stripped wall: paler rectangles where the pictures hung.
function strippedTexture() {
  const [c, g] = makeCanvas(256, 512);
  g.fillStyle = '#cbc6bc';
  g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#e4e1d9';
  g.fillRect(30, 130, 80, 100);
  g.fillRect(140, 110, 70, 56);
  g.fillRect(150, 190, 56, 70);
  g.fillRect(60, 280, 120, 70);
  g.fillStyle = '#7d786f';
  for (const [x, y] of [[70, 126], [175, 106], [178, 186], [120, 276]]) g.fillRect(x, y, 3, 3); // nail holes
  return toTexture(c);
}

function eyeTexture() {
  const [c, g] = makeCanvas(128, 64);
  g.fillStyle = '#000000';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#e8e4da';
  g.beginPath();
  g.ellipse(64, 32, 54, 22, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#4b3a2a';
  g.beginPath();
  g.arc(70, 32, 17, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#050505';
  g.beginPath();
  g.arc(70, 32, 8, 0, Math.PI * 2);
  g.fill();
  return toTexture(c);
}

// --- The doors -----------------------------------------------------------------------------------

// createCityDoors(kit, { doors, io, rng, extra }): see the end of this file for what it returns.
export function createCityDoors(kit, { doors = kit.doors, io = {}, rng = Math.random, extra = [] } = {}) {
  const sound = io.sound || {};
  const say = (text, speaker = '') => text && io.say?.(text, speaker);
  const group = new THREE.Group();
  group.name = 'cityDoors';
  const n = doors.length;

  const textures = [];
  const keep = (t) => (textures.push(t), t);
  const geometries = [];
  const geo = (g) => (geometries.push(g), g);
  const materials = [];
  const lambert = (o) => (materials.push(new THREE.MeshLambertMaterial(o)), materials[materials.length - 1]);
  const basic = (o) => (materials.push(new THREE.MeshBasicMaterial(o)), materials[materials.length - 1]);

  // Leaves, handles and painted doors: one instanced mesh each.
  const leafGeo = geo(leafGeometry());
  const leafMat = lambert({ vertexColors: true });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, Math.max(1, n));
  leaves.name = 'doorLeaves';
  const handles = new THREE.InstancedMesh(geo(handleGeometry()), lambert({ color: COLOURS.metal }), Math.max(1, n));
  handles.name = 'doorHandles';
  const paint = new THREE.InstancedMesh(geo(new THREE.PlaneGeometry(DOOR.w, DOOR.h)), lambert({ map: keep(paintTexture()) }), Math.max(1, n));
  paint.name = 'paintedDoors';
  for (const m of [leaves, handles, paint]) {
    m.frustumCulled = false; // spread over the whole city
    group.add(m);
  }
  leaves.count = handles.count = paint.count = n;

  // Fixed matrices per door: its frame, the hinge, the painted picture.
  const frames = doors.map((d) => new THREE.Matrix4().makeRotationY(d.rotY).setPosition(d.x, 0, d.z));
  const hingeOf = doors.map((d, i) => frames[i].clone().multiply(new THREE.Matrix4().makeTranslation(-LEAF_W / 2, d.y + 0.005, HINGE_Z)));
  const paintAt = doors.map((d, i) => frames[i].clone().multiply(new THREE.Matrix4().makeTranslation(0, d.y + DOOR.h / 2, 0.004)));
  const handleAt = new THREE.Matrix4().makeTranslation(HANDLE.x, HANDLE.y, HANDLE.z);
  const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
  const col = new THREE.Color();
  doors.forEach((d, i) => leaves.setColorAt(i, col.set(d.color || COLOURS.door)));

  // --- The pool of things behind doors ---
  const M = {
    brick: lambert({ map: keep(brickTexture()) }),
    black: basic({ color: '#000000', side: THREE.BackSide }),
    hall: basic({ map: keep(hallwayTexture()) }),
    tiles: basic({ map: keep(tileTexture()) }),
    hallWall: basic({ color: '#e9e8e2' }),
    roomFloor: lambert({ color: '#5f5a53' }),
    roomWall: lambert({ color: '#827d74' }),
    chair: lambert({ color: '#6a553f' }),
    stripped: lambert({ map: keep(strippedTexture()) }),
    bare: lambert({ color: '#bdb8ae' }),
    bareFloor: lambert({ color: '#9c968b' }),
    wall: lambert({ color: COLOURS.wall }),
    eye: basic({ map: keep(eyeTexture()) }),
    inner: lambert({ vertexColors: true, color: COLOURS.door }),
  };
  const D = DOOR.depth;
  const planeGeo = geo(new THREE.PlaneGeometry(1, 1));
  const boxGeo = geo(new THREE.BoxGeometry(1, 1, 1));
  // A rectangle facing +Z (or up, or sideways), by its size and centre, in the door's frame.
  const quad = (mat, w, h, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(planeGeo, mat);
    m.scale.set(w, h, 1);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    return m;
  };
  const block = (mat, w, h, d, x, y, z) => {
    const m = new THREE.Mesh(boxGeo, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    return m;
  };
  const W = DOOR.w - 0.02;
  const Hh = DOOR.h - 0.01;
  // A wall standing across the recess at depth z, with a doorway of w x h in the middle.
  const wallWithDoorway = (z, ww, wh, w, h) => {
    const g = new THREE.Group();
    const side = (ww - w) / 2;
    g.add(quad(M.wall, side, wh, -w / 2 - side / 2, wh / 2, z));
    g.add(quad(M.wall, side, wh, w / 2 + side / 2, wh / 2, z));
    g.add(quad(M.wall, w, wh - h, 0, h + (wh - h) / 2, z));
    return g;
  };
  // A small leaf of its own (the same leaf, scaled), hinged on the left of a doorway.
  const smallLeaf = (z, w, h) => {
    const m = new THREE.Mesh(leafGeo, M.inner);
    const pivot = new THREE.Group();
    pivot.position.set(-w / 2, 0.003, z - LEAF_T * 0.6);
    m.scale.set(w / LEAF_W, h / LEAF_H, 0.6);
    pivot.add(m);
    return pivot;
  };

  function revealGroup() {
    const g = new THREE.Group();
    g.visible = false;
    const v = {};
    // A brick wall just past the leaf's swing.
    v.brick = quad(M.brick, W, Hh, 0, Hh / 2, -1.15);
    // Nothing at all: a black box with no floor to it. Lifted 4 mm so its bottom is not in the
    // same plane as the recess lining's floor (5 mm above the sill), which would flicker.
    v.nothing = block(M.black, W - 0.01, Hh - 0.01, D - 0.1, 0, Hh / 2 + 0.004, -0.06 - (D - 0.1) / 2);
    // Another door, and another, and a tiny one.
    v.another = new THREE.Group();
    v.another.add(wallWithDoorway(-0.25, 0.9, 2.0, 0.7, 1.5));
    v.another.add(wallWithDoorway(-0.85, 0.64, 1.9, 0.45, 1.0));
    v.another.add(quad(M.wall, 0.6, 1.8, 0, 0.9, -1.27));
    const inner = [smallLeaf(-0.25, 0.7, 1.5), smallLeaf(-0.85, 0.45, 1.0), smallLeaf(-1.255, 0.25, 0.55)];
    inner.forEach((p) => v.another.add(p));
    // The hallway: tiles running in, white sides, and the corridor painted at the end.
    v.hallway = new THREE.Group();
    v.hallway.add(quad(M.hall, W, Hh, 0, Hh / 2, -1.2));
    v.hallway.add(quad(M.tiles, W, 1.1, 0, 0.012, -0.65, -Math.PI / 2));
    v.hallway.add(quad(M.hallWall, 1.1, Hh, 0.485, Hh / 2, -0.65, 0, -Math.PI / 2));
    v.hallway.add(quad(M.hallWall, 1.1, Hh, -0.485, Hh / 2, -0.65, 0, Math.PI / 2));
    v.hallway.add(quad(M.hallWall, W, 1.1, 0, Hh - 0.004, -0.65, Math.PI / 2));
    // A tiny room, one chair facing the wall.
    v.chair = new THREE.Group();
    v.chair.add(quad(M.roomWall, W, Hh, 0, Hh / 2, -1.25));
    v.chair.add(quad(M.roomFloor, W, 1.15, 0, 0.012, -0.68, -Math.PI / 2));
    v.chair.add(block(M.chair, 0.42, 0.04, 0.4, 0.1, 0.44, -0.85)); // seat
    v.chair.add(block(M.chair, 0.42, 0.46, 0.04, 0.1, 0.69, -0.67)); // back, toward the door
    for (const [x, z] of [[-0.09, -1.03], [0.29, -1.03], [-0.09, -0.67], [0.29, -0.67]]) v.chair.add(block(M.chair, 0.035, 0.42, 0.035, x, 0.21, z));
    // A stripped room.
    v.empty = new THREE.Group();
    v.empty.add(quad(M.stripped, W, Hh, 0, Hh / 2, -1.25));
    v.empty.add(quad(M.bareFloor, W, 1.15, 0, 0.012, -0.68, -Math.PI / 2));
    v.empty.add(quad(M.bare, 1.15, Hh, 0.485, Hh / 2, -0.68, 0, -Math.PI / 2));
    // An eye in the gap by the door's free edge.
    v.eye = quad(M.eye, 0.1, 0.05, 0.445, 1.52, -0.62);
    for (const k of Object.keys(v)) {
      v[k].visible = false;
      g.add(v[k]);
    }
    group.add(g);
    return { group: g, views: v, inner, owner: -1 };
  }
  const pool = Array.from({ length: POOL }, revealGroup);

  // --- Per door state ---
  const cyc = {};
  const cycler = (key) => cyc[key] || (cyc[key] = makeCycler(TEXT[key], rng));
  let plan = { kinds: [], knock: [], hallway: -1 };
  const state = doors.map(() => ({
    kind: '',
    knock: false,
    angle: 0,
    target: 0,
    speed: 1.6,
    dip: 0,
    slot: -1,
    open: 0, // seconds since it was opened
    hold: 0, // and how long it stays open
    step: 0, // for 'another': how many inner doors are open
    answered: false,
    queue: [], // [{ t, fn }]: things that happen a little later
    toPaint: false,
    cooldown: 0,
    dirty: true,
  }));
  const homeIndex = doors.findIndex((d) => d.id === 'home');

  function place(i) {
    const s = state[i];
    if (s.kind === 'paint') {
      leaves.setMatrixAt(i, HIDDEN);
      handles.setMatrixAt(i, HIDDEN);
      paint.setMatrixAt(i, paintAt[i]);
    } else {
      leafM.multiplyMatrices(hingeOf[i], rot.makeRotationY(s.angle));
      leaves.setMatrixAt(i, leafM);
      handleM.multiplyMatrices(leafM, handleAt).multiply(rot.makeRotationZ(s.dip));
      handles.setMatrixAt(i, handleM);
      paint.setMatrixAt(i, HIDDEN);
    }
    s.dirty = false;
    leaves.instanceMatrix.needsUpdate = true;
    handles.instanceMatrix.needsUpdate = true;
    paint.instanceMatrix.needsUpdate = true;
  }
  const leafM = new THREE.Matrix4();
  const handleM = new THREE.Matrix4();
  const rot = new THREE.Matrix4();

  // Take a reveal from the pool and put it in door i's recess (only ever while it is shut).
  function takeSlot(i, view, eye = false) {
    const k = pool.findIndex((p) => p.owner < 0);
    if (k < 0) return false;
    const p = pool[k];
    p.owner = i;
    p.group.matrixAutoUpdate = false;
    p.group.matrix.copy(frames[i]).multiply(rot.makeTranslation(0, doors[i].y, 0));
    p.group.matrixWorldNeedsUpdate = true;
    for (const [name, obj] of Object.entries(p.views)) obj.visible = name === view || (eye && name === 'eye');
    p.inner.forEach((q) => (q.rotation.y = 0));
    p.group.visible = true;
    state[i].slot = k;
    return true;
  }
  function freeSlot(i) {
    const s = state[i];
    if (s.slot < 0) return;
    const p = pool[s.slot];
    p.group.visible = false;
    p.owner = -1;
    s.slot = -1;
  }

  // Swing door i open onto `view` for `hold` seconds. False if the pool is full.
  function openDoor(i, view, { hold = 6, to = OPEN, speed = 1.6, eye = false } = {}) {
    const s = state[i];
    if (s.slot < 0 && !takeSlot(i, view, eye)) return false;
    s.target = to;
    s.speed = speed;
    s.open = 0;
    s.hold = hold;
    s.step = 0;
    return true;
  }
  function shutDoor(i, speed = 2.2) {
    const s = state[i];
    s.target = 0;
    s.speed = speed;
    s.queue.length = 0;
    if (s.slot >= 0) pool[s.slot].inner.forEach((q) => (q.userData.target = 0));
  }
  const later = (i, t, fn) => state[i].queue.push({ t, fn });
  const isOpen = (s) => s.angle > 0.001 || s.target > 0;

  function locked(i) {
    const s = state[i];
    sound.rattle?.();
    s.dip = 0.45;
    const line = cycler('LOCKED')();
    if (line) {
      say(line.text);
      if (line.sound) later(i, 0.6, () => sound[line.sound]?.());
    }
  }

  function answer(i) {
    const s = state[i];
    sound.knock?.();
    if (s.answered) {
      later(i, 1.2, () => say(cycler('KNOCK_AGAIN')()));
      return;
    }
    s.answered = true;
    s.busy = true;
    const ex = cycler('ANSWERS')() || { lines: [] };
    later(i, 1 + rng(), () => {
      if (!openDoor(i, 'eye', { hold: 60, to: CRACK, speed: 0.9, eye: false })) {
        s.busy = false;
        say(cycler('NOBODY')());
        return;
      }
      pool[s.slot].views.eye.visible = !!ex.eye;
      sound.creak?.();
      ex.lines.forEach((line, k) => later(i, 0.5 + k * SAY_GAP, () => say(line, TEXT.ANSWERS_SPEAKER)));
      const end = 0.5 + ex.lines.length * SAY_GAP;
      if (ex.talk) {
        later(i, end - SAY_GAP + 1.2, () => {
          s.busy = false;
          if (s.far) return void shutDoor(i, 1.2); // you have already gone
          s.hold = s.open + 25; // stays ajar while you talk
          io.talk?.('citizen', { place: 'nervous' });
        });
      } else {
        later(i, end, () => {
          s.busy = false;
          shutDoor(i, 1.2);
        });
      }
    });
  }

  function use(i) {
    const s = state[i];
    if (s.busy) return;
    // An open door: the next inner door, or shut it.
    if (isOpen(s) && s.kind !== 'eyes') {
      if (s.kind === 'another' && s.slot >= 0 && s.angle > OPEN * 0.8) {
        const inner = pool[s.slot].inner;
        if (s.step < 2) {
          inner[s.step].userData.target = s.step === 0 ? 0.9 : 0.85;
          s.step++;
          s.hold = s.open + 8;
          sound.creak?.();
          say(cycler('ANOTHER_DEEPER')());
        } else {
          sound.rattle?.();
          say(cycler('ANOTHER_LAST')());
        }
        return;
      }
      shutDoor(i);
      return;
    }
    switch (s.kind) {
      case 'locked':
        if (s.knock) {
          sound.knock?.();
          later(i, 1.4, () => say(cycler('NOBODY')()));
        } else locked(i);
        break;
      case 'eyes':
        if (isOpen(s)) shutDoor(i, 8);
        sound.rattle?.();
        s.dip = 0.45;
        s.cooldown = 4;
        say(cycler('EYES')());
        break;
      case 'paint':
        sound.thud?.();
        say(cycler(s.wasHallway ? 'HALLWAY_AFTER' : 'PAINT')());
        break;
      case 'answers':
        answer(i);
        break;
      case 'brick':
      case 'chair':
      case 'empty':
      case 'another':
      case 'nothing':
      case 'hallway': {
        const hold = { brick: 6, chair: 8, empty: 10, another: 10, nothing: 5, hallway: 4 }[s.kind];
        if (!openDoor(i, s.kind, { hold, speed: s.kind === 'nothing' ? 0.9 : 1.6 })) {
          locked(i);
          break;
        }
        sound.creak?.();
        if (s.kind === 'nothing') later(i, 0.8, () => sound.whisper?.());
        if (s.kind === 'hallway') {
          later(i, 0.4, () => sound.flicker?.());
          s.toPaint = true;
        }
        say(cycler(s.kind === 'hallway' ? 'HALLWAY' : s.kind.toUpperCase())());
        break;
      }
      default:
        locked(i);
    }
  }

  function label(i) {
    const s = state[i];
    if (s.busy || (s.angle > 0.001 && Math.abs(s.angle - s.target) > 0.05 && s.kind !== 'eyes')) return '';
    if (isOpen(s) && s.kind !== 'eyes') {
      if (s.kind === 'another' && s.step < 3 && s.slot >= 0) return s.step < 2 ? TEXT.LABELS.next : TEXT.LABELS.try;
      return TEXT.LABELS.shut;
    }
    if (s.kind === 'answers') return s.answered ? TEXT.LABELS.knockAgain : TEXT.LABELS.knock;
    if (s.kind === 'locked' && s.knock) return TEXT.LABELS.knock;
    return TEXT.LABELS.try;
  }

  const spots = [];
  doors.forEach((d, i) => {
    if (i === homeIndex) return;
    spots.push({
      id: d.id ? `door:${d.id}` : `door:${i}`,
      pos: new THREE.Vector3(0, d.y + 1.1, 0.25).applyMatrix4(frames[i]),
      radius: 2.4,
      minDot: 0.7,
      label: () => label(i),
      use: () => use(i),
    });
  });
  const wellness = makeCycler(TEXT.WELLNESS, rng);
  for (const e of extra || []) {
    if (!e || !e.pos) continue;
    spots.push({
      id: e.id || 'wellness',
      pos: e.pos,
      radius: 2.4,
      minDot: 0.7,
      label: TEXT.LABELS.try,
      use: () => {
        sound.rattle?.();
        say(wellness());
      },
    });
  }

  function reset({ day = 1, seed } = {}) {
    const sd = typeof seed === 'number' && Number.isFinite(seed) ? seed : Math.floor(rng() * 1e9);
    plan = planDoors(doors, { day, seed: sd });
    state.forEach((s, i) => {
      s.angle = 0;
      s.target = 0;
      s.dip = 0;
      s.queue.length = 0;
      s.busy = false;
      s.answered = false;
      s.toPaint = false;
      s.wasHallway = false;
      s.step = 0;
      s.cooldown = 0;
      freeSlot(i);
      s.kind = plan.kinds[i];
      s.knock = !!plan.knock[i];
      place(i);
    });
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  }

  const look = { x: 0, z: 0 };
  // player: { x, z, yaw } or { position: Vector3, yaw }. yaw 0 faces -Z.
  function update(dt, player) {
    const step = Math.min(Math.max(num(dt), 0), 0.1);
    const px = player?.position ? player.position.x : num(player?.x);
    const pz = player?.position ? player.position.z : num(player?.z);
    const yaw = num(player?.yaw);
    look.x = -Math.sin(yaw);
    look.z = -Math.cos(yaw);
    for (let i = 0; i < n; i++) {
      const s = state[i];
      if (i === homeIndex) continue;
      // Things that happen a little later.
      if (s.queue.length) {
        s.queue[0].t -= step;
        if (s.queue[0].t <= 0) s.queue.shift().fn();
      }
      if (s.cooldown > 0) s.cooldown -= step;
      const dx = doors[i].x - px;
      const dz = doors[i].z - pz;
      const dist = Math.hypot(dx, dz);
      s.far = dist > 2.8; // too far to be talking to whoever is inside
      // A door that watches: opens a crack while you look away, shuts when you look.
      if (s.kind === 'eyes' && dist < 3 && s.cooldown <= 0) {
        const facing = dist > 0.01 ? (dx * look.x + dz * look.z) / dist : 1;
        if (s.target === 0 && s.angle < 0.001 && facing < 0.6) {
          if (openDoor(i, 'eye', { hold: 30, to: CRACK * 0.8, speed: 0.25, eye: true })) s.open = 0;
        } else if (s.target > 0 && facing > 0.85) {
          shutDoor(i, 8);
          s.cooldown = 2;
        }
      }
      // An open door shuts itself after a while, or when you walk off.
      if (s.target > 0) {
        s.open += step;
        if (s.open > s.hold || dist > AWAY) {
          s.busy = false;
          shutDoor(i, s.kind === 'eyes' ? 8 : 1.8);
        }
      }
      if (s.angle !== s.target) {
        const most = s.speed * step;
        s.angle += clamp(s.target - s.angle, -most, most);
        s.dirty = true;
        if (s.angle === 0) sound.doorShut?.();
      }
      // Shut again (or never got going): the reveal goes back to the pool.
      if (s.slot >= 0 && s.angle === 0 && s.target === 0) {
        freeSlot(i);
        if (s.toPaint) {
          s.toPaint = false;
          s.wasHallway = true;
          s.kind = 'paint';
          s.dirty = true;
        }
      }
      if (s.dip > 0) {
        s.dip = Math.max(0, s.dip - step * 1.5);
        s.dirty = true;
      }
      // The inner doors of 'another'.
      if (s.slot >= 0 && s.kind === 'another') {
        for (const q of pool[s.slot].inner) {
          const t = q.userData.target || 0;
          if (q.rotation.y !== t) q.rotation.y += clamp(t - q.rotation.y, -2 * step, 2 * step);
        }
      }
      if (s.dirty) place(i);
    }
  }

  function openHome(t) {
    if (homeIndex < 0) return;
    state[homeIndex].angle = clamp(num(t), 0, 1) * OPEN;
    place(homeIndex);
  }

  function dispose() {
    group.removeFromParent();
    leaves.dispose();
    handles.dispose();
    paint.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  }

  reset({ day: 1 });

  return {
    group,
    spots,
    reset,
    update,
    openHome,
    dispose,
    // For tests only: what each door is and how it stands.
    debug: { state, pool, leaves, handles, paint, frames, get plan() { return plan; }, use, label },
  };
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
