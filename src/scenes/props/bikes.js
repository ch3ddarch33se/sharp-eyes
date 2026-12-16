import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeCanvas, toTexture, fitFont, wrapLines, FONT } from './cityKit.js';
import { personAhead, limitFor, headingDir, TOUCH, TRICKS } from '../../game/bike.js';
import {
  BIKE_LABELS, BIKE_PRICE, RACK_SIGN, RACK_SIGN_TITLE, RACK_SIGN_LINES, BIKE_REFUSED, BIKE_PAID, WRISTBAND,
  JOURNEY_LINES, JOURNEY_ROUND, JOURNEY_SHORT, OLD_BIKE_FIRST, BIKE_HOW, ONE_WHEEL,
} from '../../data/bikes.js';

// The city bicycles: racks of identical grey-white bicycles, each with a number, two credits a
// day, and one old green bicycle that belongs to nobody. Riding itself is in
// src/engine/controls.js (mount/unmount) and src/game/bike.js; this draws the bicycles, the one
// you are on (handlebars, hands, basket and front wheel at the bottom of the view), and decides
// who may take what.
//
// Every parked city bicycle is one instance of the same few meshes, so all of them cost a handful
// of draw calls. A bicycle is built facing -Z (yaw 0, like the player), its middle between the
// axles on the ground.

const R = 0.34; // wheel radius, metres
const AXLE = 0.54; // from the middle to each axle
const HEAD_Z = -0.44; // where the handlebars turn
const SPACING = 0.72; // between bicycles in a rack
const LENGTH = 0.9; // half the length of a bicycle, wheels included
// The bicycle you ride sits this far ahead of where it really would, so that the handlebars and
// your hands are at the bottom of the view when you look straight ahead.
const RIDE_AHEAD = 0.74;
const REACH = RIDE_AHEAD + AXLE + R - 0.3; // from the rider to the middle of a shoulder's room at the front wheel
const SHOULDER = { x: 0.21, y: -0.26, z: 0.05 }; // from the eyes: where the sleeves go
const PALE_LINE = '#9cc4cb';
const PLATE_COLS = 8;
const PLATE_ROWS = 8;
const OLD_BIKE = { x: 88.9, z: 51, yaw: 0 };

const COLOURS = {
  paint: '#e3e5e2',
  old: '#4d6a4b',
  dark: '#2a2c2f',
  metal: '#a4aaaf',
  line: PALE_LINE,
  glove: '#3b3f45',
  sleeve: '#4a5360',
};

// --- Shapes ------------------------------------------------------------------------------------

const UP = new THREE.Vector3(0, 1, 0);

// A round bar from a to b ([x, y, z]), `sides` faces round, open at the ends.
function tube(a, b, r, sides = 4) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const g = new THREE.CylinderGeometry(r, r, len, sides, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, vb.clone().sub(va).normalize());
  g.applyQuaternion(q);
  const mid = va.add(vb).multiplyScalar(0.5);
  return g.translate(mid.x, mid.y, mid.z);
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// A tyre: a ring standing upright along Z, its middle at (0, y, z).
function tyre(y, z, fine) {
  return new THREE.TorusGeometry(R - 0.022, 0.024, fine ? 6 : 3, fine ? 24 : 12).rotateY(Math.PI / 2).translate(0, y, z);
}
// A few spokes, right across the wheel, and the hub.
function spokes(y, z, fine) {
  const out = [];
  const n = fine ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI;
    const dy = Math.cos(a) * (R - 0.04);
    const dz = Math.sin(a) * (R - 0.04);
    out.push(tube([0, y - dy, z - dz], [0, y + dy, z + dz], 0.004, 3));
  }
  out.push(new THREE.CylinderGeometry(0.03, 0.03, 0.1, fine ? 6 : 4, 1, true).rotateZ(Math.PI / 2).translate(0, y, z));
  return out;
}
// A mudguard: part of a cylinder over the wheel, from angle a0 to a1 (0 is straight up, + forward).
function guard(z, a0, a1, width, r, segs) {
  const g = new THREE.CylinderGeometry(r, r, width, segs, 1, true, Math.PI / 2 + a0, a1 - a0);
  return g.rotateZ(Math.PI / 2).translate(0, R, z);
}
// The four sides and the floor of a basket (its material shows both faces).
function basket(w, h, d, x, y, z) {
  const quads = [
    [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], // floor
    [[-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1]],
    [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]],
    [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]],
    [[1, 0, -1], [1, 0, 1], [1, 1, 1], [1, 1, -1]],
  ];
  const pos = [];
  const uv = [];
  for (const q of quads) {
    const p = q.map(([a, b, c]) => [x + (a * w) / 2, y + b * h, z + (c * d) / 2]);
    for (const tri of [[0, 1, 2], [0, 2, 3]]) {
      for (const k of tri) {
        pos.push(...p[k]);
        uv.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Every piece of one bicycle, by what moves with what (`body`, `front` turns with the
// handlebars, `frontWheel` and `rearWheel` spin) and by material. The wheels are built round
// their own axle so they can spin; the front is built round the steering line.
// `ridden`: the one under the rider, who sits on the saddle (it is left out: it would show in front).
export function bicycleShapes({ fine = false, ridden = false } = {}) {
  const S = fine ? 6 : 4;
  const piece = () => ({ paint: [], dark: [], metal: [], line: [], basket: [] });
  const body = piece();
  const front = piece();
  const frontWheel = piece();
  const rearWheel = piece();
  const bb = [0, 0.29, 0.04]; // the pedals turn here
  const seat = [0, 0.84, 0.21];
  const headLow = [0, 0.64, HEAD_Z + 0.02];
  const headTop = [0, 0.86, HEAD_Z - 0.02];
  const rear = [0, R, AXLE];
  // The frame: a low step-through, two tubes from the head down to the pedals.
  body.paint.push(tube(headLow, [0, 0.38, -0.2], 0.022, S), tube([0, 0.38, -0.2], bb, 0.022, S));
  body.paint.push(tube([0, 0.78, HEAD_Z], [0, 0.5, -0.12], 0.016, S), tube([0, 0.5, -0.12], [0, 0.5, 0.12], 0.016, S));
  body.paint.push(tube(bb, seat, 0.02, S), tube(headLow, headTop, 0.026, S));
  for (const s of [-1, 1]) {
    body.paint.push(tube([s * 0.03, bb[1], bb[2]], [s * 0.055, R, AXLE], 0.012, S));
    body.paint.push(tube([s * 0.02, seat[1] - 0.02, seat[2]], [s * 0.055, R, AXLE], 0.011, S));
  }
  body.line.push(tube([0, 0.7, HEAD_Z + 0.006], [0, 0.76, HEAD_Z - 0.005], 0.0275, S));
  body.line.push(tube([0, 0.62, 0.15], [0, 0.66, 0.16], 0.0215, S));
  // Saddle and seat post.
  if (!ridden) {
    body.metal.push(tube(seat, [0, 0.97, 0.25], 0.012, S));
    body.dark.push(box(0.15, 0.06, 0.26, 0, 1.0, 0.25));
  }
  // Chain guard over the chain on the right, cranks and pedals.
  body.paint.push(box(0.016, 0.11, 0.56, 0.075, 0.31, 0.29));
  body.line.push(box(0.018, 0.012, 0.56, 0.076, 0.34, 0.29));
  body.metal.push(tube([0.1, 0.29, 0.04], [0.1, 0.14, 0.08], 0.012, 3), tube([-0.1, 0.29, 0.04], [-0.1, 0.44, 0.0], 0.012, 3));
  body.dark.push(box(0.1, 0.022, 0.06, 0.15, 0.14, 0.08), box(0.1, 0.022, 0.06, -0.15, 0.44, 0.0));
  // Rear carrier with the number plate behind it, the rear mudguard and the stand.
  body.metal.push(box(0.14, 0.014, 0.34, 0, 0.73, 0.5));
  for (const s of [-1, 1]) body.metal.push(tube([s * 0.065, 0.73, 0.62], [s * 0.06, R, AXLE], 0.006, 3));
  body.paint.push(guard(AXLE, -1.6, 0.35, 0.06, R + 0.035, fine ? 10 : 6));
  body.line.push(guard(AXLE, -1.55, 0.3, 0.014, R + 0.037, fine ? 10 : 4));
  body.metal.push(tube([-0.05, 0.3, 0.3], [-0.15, 0.03, 0.34], 0.008, 3));
  // The front: fork, stem, swept-back bars with grips, basket, mudguard, lamp.
  for (const s of [-1, 1]) front.paint.push(tube([s * 0.02, headLow[1], headLow[2]], [s * 0.05, R, -AXLE], 0.012, S));
  front.metal.push(tube(headTop, [0, 1.04, HEAD_Z + 0.02], 0.014, S));
  front.metal.push(tube([-0.2, 1.05, HEAD_Z + 0.04], [0.2, 1.05, HEAD_Z + 0.04], 0.011, S));
  for (const s of [-1, 1]) {
    front.metal.push(tube([s * 0.2, 1.05, HEAD_Z + 0.04], [s * 0.27, 1.07, HEAD_Z + 0.17], 0.011, S));
    front.dark.push(tube([s * 0.265, 1.07, HEAD_Z + 0.165], [s * 0.3, 1.075, HEAD_Z + 0.27], 0.017, S));
  }
  front.basket.push(basket(0.36, 0.22, 0.28, 0, 0.8, -0.66));
  front.metal.push(tube([0, 0.82, -0.53], [0, 0.95, HEAD_Z], 0.008, 3), tube([0, 0.8, -0.66], [0, R + 0.06, -AXLE - 0.02], 0.008, 3));
  front.paint.push(guard(-AXLE, -0.45, 1.3, 0.06, R + 0.035, fine ? 10 : 6));
  front.line.push(guard(-AXLE, -0.4, 1.25, 0.014, R + 0.037, fine ? 10 : 4));
  front.paint.push(box(0.07, 0.06, 0.07, 0, 0.74, -0.52));
  // The wheels, round their own axles.
  frontWheel.dark.push(tyre(0, 0, fine));
  frontWheel.metal.push(...spokes(0, 0, fine));
  rearWheel.dark.push(tyre(0, 0, fine));
  rearWheel.metal.push(...spokes(0, 0, fine));
  return { body, front, frontWheel, rearWheel };
}

// The number plate: a small quad, behind the carrier, facing back (+Z).
const PLATE = { w: 0.15, h: 0.085, y: 0.66, z: 0.688 };

function plateTexture(count) {
  const [c, g] = makeCanvas(512, 256);
  const cw = 512 / PLATE_COLS;
  const ch = 256 / PLATE_ROWS;
  for (let i = 0; i < PLATE_COLS * PLATE_ROWS; i++) {
    const x = (i % PLATE_COLS) * cw;
    const y = Math.floor(i / PLATE_COLS) * ch;
    g.fillStyle = '#f4f3ee';
    g.fillRect(x, y, cw, ch);
    g.fillStyle = PALE_LINE;
    g.fillRect(x, y, 6, ch);
    if (i < count) {
      g.fillStyle = '#26282b';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      fitFont(g, '000', ch * 0.78, cw * 0.78);
      g.fillText(String(i + 1).padStart(3, '0'), x + cw / 2 + 3, y + ch / 2 + 1);
    }
  }
  return toTexture(c);
}

// A wire basket: a grid with holes.
function wireTexture() {
  const [c, g] = makeCanvas(64, 64);
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = '#5a5f65';
  g.lineWidth = 3;
  for (let i = 0; i <= 64; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 64);
    g.moveTo(0, i);
    g.lineTo(64, i);
    g.stroke();
  }
  g.lineWidth = 6;
  g.strokeRect(0, 0, 64, 64);
  const t = toTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  return t;
}

function rackSignTexture() {
  const [c, g] = makeCanvas(384, 256);
  g.fillStyle = '#f2f1ec';
  g.fillRect(0, 0, 384, 256);
  g.fillStyle = PALE_LINE;
  g.fillRect(0, 0, 384, 18);
  g.fillStyle = '#26282b';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitFont(g, RACK_SIGN_TITLE, 46, 340);
  g.fillText(RACK_SIGN_TITLE, 192, 58);
  const rest = RACK_SIGN.replace(RACK_SIGN_TITLE, '').replace(/^[.\s]+/, '');
  g.font = `bold 26px ${FONT}`;
  wrapLines(g, rest, 330, 5).forEach((line, i) => g.fillText(line, 192, 118 + i * 34));
  return toTexture(c);
}

// --- The bicycles ------------------------------------------------------------------------------

// createBikes(kit, { racks, io, rng, controls, oldBike }) -> { parts, groups, spots, update, reset,
// riding, getOff, bikes }. `controls` is src/engine/controls.js (mount, unmount, rideSpeed...).
export function createBikes(kit, { racks = [], io = {}, rng = Math.random, controls = null, oldBike = OLD_BIKE } = {}) {
  const part = kit.part('bikes');
  const mats = {
    paint: kit.mat('bikesPaint', COLOURS.paint),
    old: kit.mat('bikesOld', COLOURS.old),
    dark: kit.mat('bikesDark', COLOURS.dark),
    metal: kit.mat('bikesMetal', COLOURS.metal),
    line: kit.mat('bikesLine', COLOURS.line),
    basket: kit.mat('bikesBasket', '#ffffff', { map: kit.keepTex(wireTexture()), alphaTest: 0.5, side: THREE.DoubleSide }),
    glove: kit.mat('bikesGlove', COLOURS.glove),
    sleeve: kit.mat('bikesSleeve', COLOURS.sleeve),
  };
  const KEYS = ['paint', 'dark', 'metal', 'line', 'basket'];

  // Every city bicycle: where its rack is and where it is now.
  const bikes = [];
  const rackInfo = racks.map((r) => {
    const right = { x: Math.cos(r.yaw), z: -Math.sin(r.yaw) };
    const slots = [];
    for (let i = 0; i < r.n; i++) {
      const off = (i - (r.n - 1) / 2) * SPACING;
      const home = { x: r.x + right.x * off, z: r.z + right.z * off, yaw: r.yaw };
      const b = { id: bikes.length, number: bikes.length + 1, rack: r.id, home, x: home.x, z: home.z, yaw: home.yaw, lean: 0, state: 'rack' };
      bikes.push(b);
      slots.push(b);
    }
    return { rack: r, right, slots };
  });

  // --- The racks: a rail, a clamp for each front wheel, a post with a sign ---
  // (the kit merges everything pushed under each of these names into one mesh)
  kit.mat('bikesRack', '#8d9398');
  kit.mat('bikesSign', '#ffffff', { map: kit.keepTex(rackSignTexture()) });
  kit.mat('bikesSignBack', '#b9bdc0');
  const spots = [];
  for (const { rack, slots } of rackInfo) {
    const m = kit.frame(rack.x, rack.z, rack.yaw);
    const half = ((rack.n - 1) / 2) * SPACING;
    part.box('bikesRack', half * 2 + 0.5, 0.04, 0.05, 0, 0.03, -AXLE, m);
    part.box('bikesRack', half * 2 + 0.5, 0.04, 0.05, 0, 0.03, -AXLE + 0.3, m);
    for (let i = 0; i < rack.n; i++) {
      const x = (i - (rack.n - 1) / 2) * SPACING;
      for (const s of [-1, 1]) {
        part.push('bikesRack', tube([x + s * 0.05, 0.03, -AXLE - 0.15], [x + s * 0.05, 0.4, -AXLE - 0.05], 0.012, 5).applyMatrix4(m));
        part.push('bikesRack', tube([x + s * 0.05, 0.03, -AXLE + 0.28], [x + s * 0.05, 0.4, -AXLE - 0.05], 0.012, 5).applyMatrix4(m));
      }
    }
    // The post stands at the left end of the row, at the front wheels; the sign faces back.
    const px = -half - 0.6;
    part.push('bikesRack', new THREE.CylinderGeometry(0.035, 0.035, 1.7, 6).translate(px, 0.85, -0.2).applyMatrix4(m));
    part.push('bikesSign', new THREE.PlaneGeometry(0.48, 0.32).translate(px, 1.5, -0.16).applyMatrix4(m));
    part.push('bikesSignBack', new THREE.PlaneGeometry(0.48, 0.32).rotateY(Math.PI).translate(px, 1.5, -0.165).applyMatrix4(m));
    const post = kit.worldOf(m, px, 0, -0.2);
    part.solid(post.x - 0.05, post.x + 0.05, post.z - 0.05, post.z + 0.05);
    // The fronts of the row (baskets, handlebars, the clamps) as one rectangle; behind that each
    // bicycle is only its rear wheel, so each place gets a thin strip, wheel to wheel.
    const rect = (x0, x1, z0, z1) => {
      const a = kit.worldOf(m, x0, 0, z0);
      const b = kit.worldOf(m, x1, 0, z1);
      part.solid(Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z));
    };
    rect(-half - 0.2, half + 0.2, -0.78, -0.34); // baskets
    rect(-half - 0.3, half + 0.3, -0.34, -0.12); // handlebars
    for (let i = 0; i < rack.n; i++) {
      const x = (i - (rack.n - 1) / 2) * SPACING;
      rect(x - 0.08, x + 0.08, -LENGTH, LENGTH);
    }
    const signAt = kit.worldOf(m, px, 1.5, -0.1);
    spots.push({
      id: `bikes:sign:${rack.id}`,
      pos: new THREE.Vector3(signAt.x, signAt.y, signAt.z),
      radius: 2.2,
      minDot: 0.8,
      label: () => (ride ? '' : BIKE_LABELS.readSign),
      use: () => io.read?.({ kind: 'sign', title: RACK_SIGN_TITLE, lines: RACK_SIGN_LINES }),
    });
    const mid = kit.worldOf(m, 0, 0.8, 0);
    spots.push({
      id: `bikes:rack:${rack.id}`,
      pos: new THREE.Vector3(mid.x, mid.y, mid.z),
      radius: half + 2.2,
      minDot: 0.6,
      label: () => {
        if (ride || !slots.some((s) => s.state === 'rack')) return '';
        return paidDay === dayNow() ? BIKE_LABELS.takeFree : BIKE_LABELS.take;
      },
      use: () => {
        const p = io.player || { x: mid.x, z: mid.z };
        let best = null;
        for (const s of slots) if (s.state === 'rack' && (!best || dist2(s, p) < dist2(best, p))) best = s;
        if (best && pay()) takeCity(best);
      },
    });
  }
  part.finish();

  // --- The parked city bicycles: one instanced mesh per material ---
  const coarse = bicycleShapes({ fine: false });
  const shapesAt = (shapes, key, steer = 0) => {
    const list = [];
    const turnFront = new THREE.Matrix4().makeTranslation(0, 0, HEAD_Z).multiply(new THREE.Matrix4().makeRotationY(steer)).multiply(new THREE.Matrix4().makeTranslation(0, 0, -HEAD_Z));
    for (const g of shapes.body[key]) list.push(g.clone());
    for (const g of shapes.front[key]) list.push(g.clone().applyMatrix4(turnFront));
    for (const g of shapes.frontWheel[key]) list.push(g.clone().translate(0, R, -AXLE).applyMatrix4(turnFront));
    for (const g of shapes.rearWheel[key]) list.push(g.clone().translate(0, R, AXLE));
    return list;
  };
  const mergeAll = (list) => {
    if (!list.length) return null;
    const alike = list.some((g) => !g.index) ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list;
    return mergeGeometries(alike.map((g) => {
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      return g;
    }), false);
  };
  const parked = new THREE.Group();
  parked.name = 'bikes:parked';
  const count = Math.max(1, bikes.length);
  const instanced = KEYS.map((key) => {
    const geo = mergeAll(shapesAt(coarse, key, 0.12));
    const mesh = new THREE.InstancedMesh(geo, mats[key], count);
    mesh.name = `bikes:${key}`;
    mesh.frustumCulled = false; // the bicycles are all over the city
    parked.add(mesh);
    return mesh;
  });
  // The number plates: one merged mesh, each plate's corners written where its bicycle is.
  const plateGeo = new THREE.BufferGeometry();
  const platePos = new Float32Array(count * 4 * 3);
  const plateUv = new Float32Array(count * 4 * 2);
  const plateIdx = [];
  for (let i = 0; i < count; i++) {
    const cx = (i % PLATE_COLS) / PLATE_COLS;
    const cy = 1 - Math.floor(i / PLATE_COLS) / PLATE_ROWS;
    const u = [cx, cx + 1 / PLATE_COLS];
    const v = [cy - 1 / PLATE_ROWS, cy];
    plateUv.set([u[0], v[0], u[1], v[0], u[1], v[1], u[0], v[1]], i * 8);
    plateIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  plateGeo.setAttribute('position', new THREE.BufferAttribute(platePos, 3));
  plateGeo.setAttribute('uv', new THREE.BufferAttribute(plateUv, 2));
  plateGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 12).fill(0), 3));
  plateGeo.setIndex(plateIdx);
  const plateTex = kit.keepTex(plateTexture(bikes.length));
  const plateMat = kit.mat('bikesPlate', '#ffffff', { map: plateTex });
  const plates = new THREE.Mesh(plateGeo, plateMat);
  plates.name = 'bikes:plates';
  plates.frustumCulled = false;
  parked.add(plates);
  const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler(0, 0, 0, 'YXZ');
  const tmpV = new THREE.Vector3();
  const tmpS = new THREE.Vector3(1, 1, 1);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  function place(b) {
    const shown = b.state !== 'ridden';
    if (shown) {
      tmpE.set(0, b.yaw, b.lean);
      tmpQ.setFromEuler(tmpE);
      tmpV.set(b.x, 0, b.z);
      tmpM.compose(tmpV, tmpQ, tmpS);
    } else tmpM.copy(ZERO);
    for (const mesh of instanced) mesh.setMatrixAt(b.id, tmpM);
    const pos = plateGeo.attributes.position;
    const nrm = plateGeo.attributes.normal;
    for (let k = 0; k < 4; k++) {
      tmpV.set((CORNERS[k][0] * PLATE.w) / 2, PLATE.y + (CORNERS[k][1] * PLATE.h) / 2, PLATE.z);
      tmpV.applyMatrix4(tmpM);
      pos.setXYZ(b.id * 4 + k, tmpV.x, tmpV.y, tmpV.z);
      nrm.setXYZ(b.id * 4 + k, Math.sin(b.yaw), 0, Math.cos(b.yaw));
    }
  }
  function placeAll() {
    for (const b of bikes) place(b);
    flush();
  }
  function flush() {
    for (const mesh of instanced) mesh.instanceMatrix.needsUpdate = true;
    plateGeo.attributes.position.needsUpdate = true;
    plateGeo.attributes.normal.needsUpdate = true;
  }

  // --- The old green bicycle: its own few meshes ---
  const old = { x: oldBike.x, z: oldBike.z, yaw: oldBike.yaw || 0, lean: 0.2, state: 'parked', taken: false };
  const oldGroup = new THREE.Group();
  oldGroup.name = 'bikes:old';
  const oldShapes = bicycleShapes({ fine: false });
  for (const key of KEYS) {
    const geo = mergeAll(shapesAt(oldShapes, key, -0.25));
    if (geo) oldGroup.add(new THREE.Mesh(geo, key === 'paint' || key === 'line' ? mats.old : mats[key]));
  }
  const placeOld = () => {
    oldGroup.visible = old.state !== 'ridden';
    oldGroup.position.set(old.x, 0, old.z);
    oldGroup.rotation.set(0, old.yaw, old.lean, 'YXZ');
  };

  // --- The one you ride: finer, with turning handlebars, spinning wheels and two hands ---
  const fine = bicycleShapes({ fine: true, ridden: true });
  const rider = new THREE.Group();
  rider.name = 'bikes:ridden';
  rider.visible = false;
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0, HEAD_Z);
  const frontSpin = new THREE.Group();
  frontSpin.position.set(0, R, -AXLE - HEAD_Z);
  const rearSpin = new THREE.Group();
  rearSpin.position.set(0, R, AXLE);
  // Everything but the sleeves hangs in a frame that tips up round the back axle: a wheelie.
  const tilt = new THREE.Group();
  tilt.position.set(0, R, AXLE);
  const frame = new THREE.Group();
  frame.position.set(0, -R, -AXLE);
  tilt.add(frame);
  rider.add(tilt);
  frame.add(steerPivot, rearSpin);
  steerPivot.add(frontSpin);
  const paintMeshes = [];
  for (const key of KEYS) {
    const add = (list, parent, shift) => {
      const geo = mergeAll(list.map((g) => g.clone()));
      if (!geo) return;
      if (shift) geo.translate(0, 0, shift);
      const mesh = new THREE.Mesh(geo, mats[key]);
      mesh.frustumCulled = false;
      if (key === 'paint' || key === 'line') paintMeshes.push({ mesh, key });
      parent.add(mesh);
    };
    add(fine.body[key], frame, 0);
    add(fine.front[key], steerPivot, -HEAD_Z);
    add(fine.frontWheel[key], frontSpin, 0);
    add(fine.rearWheel[key], rearSpin, 0);
  }
  // The plate of the bicycle being ridden (behind you: only seen in pictures, but it is there).
  const ridePlateGeo = new THREE.PlaneGeometry(PLATE.w, PLATE.h).translate(0, PLATE.y, PLATE.z);
  const ridePlate = new THREE.Mesh(ridePlateGeo, plateMat);
  frame.add(ridePlate);
  // Hands in grey gloves on the grips. The sleeves go from the wrists back to the shoulders,
  // which stay with the eyes when the handlebars turn: they are stretched to fit every frame.
  const GRIP = { x: 0.285, y: 1.075, z: HEAD_Z + 0.215 };
  const sleeves = [];
  const sleeveGeo = new THREE.CylinderGeometry(0.036, 0.042, 1, 7, 1, true).translate(0, 0.5, 0);
  for (const s of [-1, 1]) {
    const hand = mergeAll([
      box(0.075, 0.05, 0.1, 0, 0.012, 0), // the back of the hand over the grip
      box(0.07, 0.035, 0.035, 0, -0.012, -0.045), // fingers round the front
      box(0.03, 0.03, 0.05, -s * 0.04, 0.005, -0.02), // thumb
      tube([0, 0.0, 0.04], [0, 0.012, 0.09], 0.034, 7), // the cuff
    ]);
    const handMesh = new THREE.Mesh(hand, mats.glove);
    handMesh.position.set(s * GRIP.x, GRIP.y, GRIP.z - HEAD_Z);
    handMesh.frustumCulled = false;
    steerPivot.add(handMesh);
    const sleeve = new THREE.Mesh(sleeveGeo, mats.sleeve);
    sleeve.frustumCulled = false;
    rider.add(sleeve);
    sleeves.push({ s, mesh: sleeve });
  }
  const wrist = new THREE.Vector3();
  const shoulder = new THREE.Vector3();
  const along = new THREE.Vector3();
  // Stretch each sleeve from its wrist (which turns with the bars) to its shoulder.
  function fitSleeves(steer, ahead, pitch, eyeY) {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const c = Math.cos(steer);
    const sn = Math.sin(steer);
    for (const { s, mesh } of sleeves) {
      const lx = s * GRIP.x;
      const lz = GRIP.z + 0.09 - HEAD_Z;
      wrist.set(lx * c + lz * sn, GRIP.y + 0.012, HEAD_Z - lx * sn + lz * c);
      const up = wrist.y - R; // tipped up with the bicycle, round the back axle
      const on = wrist.z - AXLE;
      wrist.y = R + up * cp - on * sp;
      wrist.z = AXLE + up * sp + on * cp;
      shoulder.set(s * SHOULDER.x, eyeY + SHOULDER.y, ahead + SHOULDER.z);
      along.subVectors(shoulder, wrist);
      const len = along.length();
      mesh.position.copy(wrist);
      mesh.quaternion.setFromUnitVectors(UP, along.multiplyScalar(1 / len));
      mesh.scale.set(1, len, 1);
    }
  }

  // --- State ---
  let ride = null; // { kind: 'city' | 'old', bike, from, startMin, time }
  let paidDay = -1;
  let spinAngle = 0;
  let frontAngle = 0;
  let tickAcc = 0;
  let squeakAcc = 0;
  let settle = 0; // 1 as you get on: the bicycle comes upright under you
  let oneWheel = 0; // seconds the front wheel has been up
  let toldWheel = -1e9;
  let toldHow = false;
  let sinceSaid = 1e9; // seconds since the wristband last spoke
  let bumpedAt = -1e9;
  let bumpedWho = null;
  let clock = 0;
  let oldSaid = false;
  const found = { person: null, ahead: 0 };
  const dayNow = () => (typeof io.day === 'function' ? io.day() : 1);
  const minutesNow = () => (typeof io.minutes === 'function' ? io.minutes() : 0);
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
  const pick = (list) => list[Math.floor(rng() * list.length) % list.length];

  function pay() {
    if (paidDay === dayNow()) return true;
    if (typeof io.spend === 'function' && !io.spend(BIKE_PRICE)) {
      io.say?.(pick(BIKE_REFUSED));
      io.sound?.blip?.();
      return false;
    }
    paidDay = dayNow();
    io.say?.(BIKE_PAID);
    return true;
  }

  function nearestRack(x, z) {
    let best = null;
    let bd = Infinity;
    for (const r of racks) {
      const d = (r.x - x) ** 2 + (r.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = r;
      }
    }
    return best;
  }

  function mount(opts) {
    if (!controls) return;
    const p = io.player || ride.bike;
    controls.mount?.({ ...opts, reach: REACH, heading: roomyHeading(p, controls.yaw ?? p.yaw ?? 0) });
    rider.visible = true;
    spinAngle = 0;
    settle = 1;
    oneWheel = 0;
    if (!toldHow && io.keys) {
      toldHow = true;
      io.say?.(BIKE_HOW.replace('{jump}', io.keys('jump')).replace('{wheelie}', io.keys('wheelie')).replace('{crouch}', io.keys('crouch')).replace('{bell}', io.keys('bell')));
    }
  }

  // The way to point the bicycle when getting on: where the player looks, or the nearest way to
  // that with room for a whole bicycle (they mostly look at a rack, and behind it is a wall).
  function roomyHeading(p, yaw) {
    if (typeof io.free !== 'function') return yaw;
    for (let k = 0; k <= 24; k++) {
      const h = yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12);
      const d = headingDir(h);
      let room = true;
      for (const f of [0.35, 0.7, 1.05, REACH, REACH + 0.25]) room = room && io.free(p.x + d.x * f, p.z + d.z * f);
      if (room) return h;
    }
    return yaw;
  }
  if (controls) controls.nose = (x, z) => typeof io.free !== 'function' || io.free(x, z);

  function takeCity(b) {
    const p = io.player || b;
    b.state = 'ridden';
    place(b);
    flush();
    const from = nearestRack(p.x, p.z);
    ride = { kind: 'city', bike: b, from, startMin: minutesNow(), time: 0 };
    for (const { mesh, key } of paintMeshes) mesh.material = mats[key];
    ridePlate.visible = true;
    const cx = (b.id % PLATE_COLS) / PLATE_COLS;
    const cy = 1 - Math.floor(b.id / PLATE_COLS) / PLATE_ROWS;
    const uv = ridePlateGeo.attributes.uv;
    uv.setXY(0, cx, cy);
    uv.setXY(1, cx + 1 / PLATE_COLS, cy);
    uv.setXY(2, cx, cy - 1 / PLATE_ROWS);
    uv.setXY(3, cx + 1 / PLATE_COLS, cy - 1 / PLATE_ROWS);
    uv.needsUpdate = true;
    io.sound?.click?.();
    mount({});
  }

  function takeOld() {
    old.state = 'ridden';
    old.taken = true;
    placeOld();
    ride = { kind: 'old', bike: old, from: null, startMin: minutesNow(), time: 0 };
    for (const { mesh } of paintMeshes) mesh.material = mats.old;
    ridePlate.visible = false;
    if (!oldSaid) {
      oldSaid = true;
      io.say?.(OLD_BIKE_FIRST);
    }
    io.sound?.creak?.();
    mount({ top: 7.2, accel: 2.8 });
  }

  // Where to leave a bicycle: beside the rider on free ground.
  function standingPlace(p, heading) {
    const d = headingDir(heading);
    const right = { x: -d.z, z: d.x };
    const tries = [[0.75, 0], [-0.75, 0], [0, 1.1], [0, -1.3], [1.2, 0], [-1.2, 0]];
    for (const [s, f] of tries) {
      const x = p.x + right.x * s + d.x * f;
      const z = p.z + right.z * s + d.z * f;
      if (typeof io.free !== 'function' || io.free(x, z, 0.45)) return { x, z };
    }
    return { x: p.x, z: p.z };
  }

  function getOff() {
    if (!ride) return;
    const p = io.player || { x: ride.bike.x, z: ride.bike.z };
    const heading = controls?.rideHeading ?? p.yaw ?? 0;
    const at = standingPlace(p, heading);
    const b = ride.bike;
    b.x = at.x;
    b.z = at.z;
    b.yaw = heading;
    b.lean = 0.1; // on its stand
    if (ride.kind === 'city') {
      b.state = 'loose';
      place(b);
      flush();
      journey(at);
    } else {
      old.state = 'parked';
      placeOld();
    }
    ride = null;
    rider.visible = false;
    controls?.unmount?.();
    if (controls) controls.rideLimit = Infinity;
    io.sound?.click?.();
  }

  // The wristband's note of a city-bicycle journey, at most once every few minutes.
  function journey(at) {
    const from = ride.from;
    const to = nearestRack(at.x, at.z);
    if (!from || !to || sinceSaid < 180 || ride.time < 4) return;
    let min = Math.round(minutesNow() - ride.startMin);
    if (min < 0) min += 24 * 60;
    const line = min < 1 ? JOURNEY_SHORT : from.id === to.id ? pick(JOURNEY_ROUND) : pick(JOURNEY_LINES);
    const text = line.replaceAll('{from}', from.name.toUpperCase()).replaceAll('{to}', to.name.toUpperCase()).replaceAll('{min}', String(min));
    sinceSaid = 0;
    io.say?.(text, WRISTBAND);
  }

  // A bicycle left standing somewhere: the nearest one is on offer again, for nothing.
  const loosePos = new THREE.Vector3(0, -100, 0);
  let looseBike = null;
  spots.push({
    id: 'bikes:loose',
    pos: loosePos,
    radius: 2.2,
    minDot: 0.6,
    label: () => (!ride && looseBike ? BIKE_LABELS.takeAgain : ''),
    enabled: () => !ride && !!looseBike,
    use: () => {
      if (looseBike && !ride) takeCity(looseBike);
    },
  });
  const oldPos = new THREE.Vector3(old.x, 0.8, old.z);
  spots.push({
    id: 'bikes:old',
    pos: oldPos,
    radius: 2.2,
    minDot: 0.6,
    label: () => (!ride && old.state === 'parked' ? BIKE_LABELS.takeOld : ''),
    enabled: () => !ride && old.state === 'parked',
    use: () => {
      if (!ride && old.state === 'parked') takeOld();
    },
  });
  // Getting off: always in front of the rider, and the only thing on offer while riding.
  const offPos = new THREE.Vector3(0, -100, 0);
  const offSpot = {
    id: 'bikes:off',
    pos: offPos,
    radius: 6,
    minDot: -2,
    through: true,
    label: () => (canGetOff() ? BIKE_LABELS.getOff : ''),
    enabled: () => !!ride && canGetOff(),
    use: () => getOff(),
  };
  spots.push(offSpot);
  for (const s of spots) {
    if (s === offSpot || s.enabled) continue;
    s.enabled = () => !ride;
  }
  // Two of a rack's bicycles have been left somewhere else (an odd job): `places` [{ x, z, yaw }].
  function stray(rackId, places = []) {
    let n = 0;
    for (const at of places) {
      const b = bikes.find((k) => k.rack === rackId && k.state === 'rack');
      if (!b) break;
      Object.assign(b, { x: at.x, z: at.z, yaw: at.yaw || 0, lean: 0.1, state: 'loose' });
      place(b);
      n += 1;
    }
    if (n) flush();
    return n;
  }
  // Pushed aside by a car: one left in the road, or the old green one.
  function shove(b, x, z, lean) {
    Object.assign(b, { x, z, lean });
    if (b === old) placeOld();
    else {
      place(b);
      flush();
    }
  }
  // Those standing about (not in a rack, not ridden), and how deep a point is in one of them.
  const standing = [];
  function left() {
    standing.length = 0;
    for (const b of bikes) if (b.state === 'loose') standing.push(b);
    if (old.state === 'parked') standing.push(old);
    return standing;
  }
  function solidAt(x, z) {
    let deep = 0;
    for (const b of left()) {
      const dx = x - b.x;
      const dz = z - b.z;
      if (dx * dx + dz * dz > 2) continue;
      const along = Math.max(-0.6, Math.min(0.6, -dx * Math.sin(b.yaw) - dz * Math.cos(b.yaw)));
      deep = Math.max(deep, 0.32 - Math.hypot(dx + Math.sin(b.yaw) * along, dz + Math.cos(b.yaw) * along));
    }
    return deep;
  }
  // The bicycle being ridden goes into a rack's empty place. -> whether it did
  function shelve(rackId) {
    const info = rackInfo.find((r) => r.rack.id === rackId);
    if (!ride || ride.kind !== 'city' || !info) return false;
    const b = ride.bike;
    getOff();
    const slot = b.rack === rackId ? b.home : (info.slots.find((s) => s.state !== 'rack') || b).home;
    Object.assign(b, { x: slot.x, z: slot.z, yaw: slot.yaw, lean: 0, state: 'rack' });
    place(b);
    flush();
    return true;
  }

  const canGetOff = () => !!ride && ride.time > 0.5 && (Math.abs(controls?.rideSpeed || 0) < 2.5 || ride.time > 3);

  function update(dt, player = io.player, now) {
    clock += dt;
    sinceSaid += dt;
    void now;
    if (!ride) {
      // The nearest bicycle left standing, for the 'take it again' spot.
      looseBike = null;
      if (player) {
        let bd = 36;
        for (const b of bikes) {
          if (b.state !== 'loose') continue;
          const d = dist2(b, player);
          if (d < bd) {
            bd = d;
            looseBike = b;
          }
        }
      }
      if (looseBike) loosePos.set(looseBike.x, 0.8, looseBike.z);
      else loosePos.set(0, -100, 0);
      oldPos.set(old.x, 0.8, old.z);
      return;
    }
    if (!controls || !player) return;
    ride.time += dt;
    const speed = controls.rideSpeed || 0;
    const heading = controls.rideHeading;
    const dx = -Math.sin(heading);
    const dz = -Math.cos(heading);
    ride.bike.x = player.x;
    ride.bike.z = player.z;

    // Somebody ahead: slow down, never push through; a real bump is noticed once.
    const people = typeof io.people === 'function' ? io.people() : null;
    const ahead = people ? personAhead(people, player.x, player.z, heading, 2.6, 0.5, found) : null;
    controls.rideLimit = limitFor(ahead ? ahead.ahead : null);
    if (ahead && ahead.ahead < TOUCH && speed > 0.8) {
      if (speed > 3 && (bumpedWho !== ahead.person || clock - bumpedAt > 4)) {
        bumpedWho = ahead.person;
        bumpedAt = clock;
        io.bumped?.(ahead.person);
      }
      controls.rideSpeed = 0.8;
    }

    // Freewheel ticks when rolling without pedalling; the old one squeaks with the pedals.
    if (!controls.pedalling && speed > 0.6) {
      tickAcc += dt * speed * 2.6;
      if (tickAcc >= 1) {
        tickAcc %= 1;
        io.sound?.bikeTick?.(Math.min(1, speed / 8.2));
      }
    } else tickAcc = 0;
    if (ride.kind === 'old' && controls.pedalling) {
      squeakAcc += dt * (0.5 + speed * 0.2);
      if (squeakAcc >= 1) {
        squeakAcc %= 1;
        io.sound?.bikeSqueak?.(Math.min(1, speed / 7));
      }
    }

    // One wheel for a while: the wristband has something to say, and so may whoever sees it.
    const pitch = controls.ridePitch || 0;
    oneWheel = pitch > TRICKS.pitch * 0.6 ? oneWheel + dt : 0;
    if (oneWheel > 1.6 && ride.kind === 'city' && clock - toldWheel > 100) {
      toldWheel = clock;
      io.say?.(pick(ONE_WHEEL), WRISTBAND);
      io.suspect?.(2, 'bicycle');
    }

    // The bicycle under you: where you are, the way it points, leaning as you lean, always on
    // the ground (its front wheel has a place of its own in the world: see controls.js).
    settle = Math.max(0, settle - dt * 3.2);
    const ahead2 = RIDE_AHEAD + pitch * 0.4;
    rider.position.set(player.x + dx * ahead2, controls.rideAir || 0, player.z + dz * ahead2);
    rider.rotation.set(0, heading + (controls.rideSlide || 0), (controls.roll || 0) + settle * settle * 0.3, 'YXZ');
    tilt.rotation.x = pitch;
    steerPivot.rotation.y = controls.rideSteer || 0;
    fitSleeves(steerPivot.rotation.y, ahead2, pitch, (player.eyeY ?? 1.62) - (controls.rideAir || 0));
    spinAngle -= (speed * dt) / R;
    // In the air the front wheel only runs on, slowing down.
    if (pitch > 0.05) frontAngle -= (speed * 0.5 * dt) / R;
    else frontAngle = spinAngle;
    frontSpin.rotation.x = frontAngle;
    rearSpin.rotation.x = spinAngle;
    // The 'Get off' spot floats in front of the eyes, wherever they look.
    const yaw = player.yaw ?? heading;
    const look = player.pitch ?? 0;
    offPos.set(player.x - Math.sin(yaw) * Math.cos(look), (player.eyeY ?? 1.6) + Math.sin(look), player.z - Math.cos(yaw) * Math.cos(look));
  }

  // A new morning: every city bicycle is back in its rack (not the one being ridden).
  function reset(today) {
    void today;
    for (const b of bikes) {
      if (b.state === 'ridden') continue;
      b.state = 'rack';
      b.x = b.home.x;
      b.z = b.home.z;
      b.yaw = b.home.yaw;
      b.lean = 0;
    }
    placeAll();
  }

  if (controls?.on) {
    controls.on('bell', () => ride && io.sound?.bikeBell?.());
    controls.on('skid', () => ride && io.sound?.bikeBrake?.());
    controls.on('hop', () => ride && io.sound?.bikeTick?.(1));
    controls.on('wheelDown', (v) => ride && io.sound?.land?.(Math.min(4, v)));
  }

  placeAll();
  placeOld();

  return {
    parts: [part],
    groups: [parked, oldGroup, rider],
    spots,
    update,
    reset,
    getOff,
    stray,
    shelve,
    shove,
    left,
    solidAt,
    bikes,
    old,
    get riding() {
      return !!ride;
    },
    get rideKind() {
      return ride ? ride.kind : '';
    },
  };
}
