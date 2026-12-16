import * as THREE from 'three';
import { merged, paint, tube } from './headShapes.js';
import { seededRandom } from './cityKit.js';
import { ANIMALS } from '../../data/animals.js';

// Dogs out with the people who walk them (src/game/schedule.js: 'dog_walk'), a few cats that
// keep to their own places, and the pigeons of the square. Like the crowd, every kind of piece is
// one InstancedMesh for all of them: ten draw calls at most, however many there are.
//
//   const animals = createAnimals({ life, open, sound, say, rng });
//     .group  .spots (to pet)  .start({ day })  .update(dt, player, hour)
//     .near (who can be bumped into: { x, z })   .dogs  .cats  .birds

const UP = new THREE.Vector3(0, 1, 0);
const along = (g) => g.rotateX(-Math.PI / 2); // a tube that stood up lies down, its top in front (-Z)
const ball = (w, h, d, x, y, z, c, n = 10) => paint(new THREE.SphereGeometry(0.5, n, Math.max(5, Math.round(n * 0.7))).scale(w, h, d).translate(x, y, z), c);
const INK = [0.07, 0.06, 0.06];
const eyes = (x, y, z, r) => [-1, 1].flatMap((s) => [ball(r, r, r, s * x, y, z, [0.12, 0.08, 0.05], 8), ball(r * 0.35, r * 0.35, r * 0.35, s * x - r * 0.15, y + r * 0.25, z - r * 0.42, [1, 1, 1], 6)]);

// --- Shapes, for a dog half a metre high at the shoulder, looking down -Z, its feet at 0 -----------
const belly = (cx, sz) => 1 + 0.1 * Math.max(0, -sz); // a little lighter underneath
const DOG_BODY = merged([
  along(tube(
    [
      { y: -0.31, a: 0.04, b: 0.05, z: 0.03 },
      { y: -0.28, a: 0.08, b: 0.085, z: 0.02 },
      { y: -0.16, a: 0.09, b: 0.095, z: 0.015 },
      { y: -0.02, a: 0.082, b: 0.085, z: 0.02 },
      { y: 0.12, a: 0.1, b: 0.115 },
      { y: 0.23, a: 0.1, b: 0.125 },
      { y: 0.29, a: 0.07, b: 0.09, z: 0.03 },
    ],
    { n: 14, p: 2, top: { cap: 1, dome: 0.03 }, bottom: { cap: 1, dome: 0.015 }, side: belly },
  )),
  tube([{ y: -0.02, a: 0.085, b: 0.1 }, { y: 0.1, a: 0.068, b: 0.075 }, { y: 0.22, a: 0.058, b: 0.062 }], { n: 12, p: 2, top: { cap: 1, dome: 0.02 } }).rotateX(-0.62).translate(0, 0.03, -0.23), // neck
  paint(new THREE.TorusGeometry(0.066, 0.011, 6, 16).rotateX(Math.PI / 2 - 0.62).translate(0, 0.145, -0.31), [0.75, 0.16, 0.13]), // collar
]).translate(0, 0.38, 0);
const muzzle = [
  ball(0.092, 0.08, 0.16, 0, -0.012, -0.12, 1.04),
  ball(0.04, 0.032, 0.03, 0, 0.018, -0.197, INK, 8), // nose
  ball(0.052, 0.012, 0.08, 0, -0.047, -0.135, [0.8, 0.36, 0.36], 8), // tongue, just showing
];
const dogHead = (ears) => merged([ball(0.16, 0.155, 0.17, 0, 0.035, -0.02, 1, 14), ...muzzle, ...eyes(0.046, 0.052, -0.088, 0.027), ...ears]);
const FLOP = dogHead([-1, 1].map((s) => paint(new THREE.SphereGeometry(0.5, 9, 6).scale(0.028, 0.14, 0.085).rotateZ(s * 0.24).translate(s * 0.088, 0.025, 0.005), 0.78)));
const PRICK = dogHead([-1, 1].map((s) => paint(new THREE.ConeGeometry(0.036, 0.1, 8).scale(1, 1, 0.55).rotateZ(s * -0.16).translate(s * 0.052, 0.14, 0.0), 0.82)));
const LEG = merged([
  tube([{ y: -0.36, a: 0.02, b: 0.022 }, { y: -0.2, a: 0.022, b: 0.026, z: 0.012 }, { y: -0.08, a: 0.034, b: 0.045 }, { y: 0.03, a: 0.036, b: 0.055 }], { n: 9, p: 2, top: { cap: 1, dome: 0.02 } }),
  ball(0.052, 0.036, 0.075, 0, -0.362, -0.012, 0.96, 8), // paw
]);
const TAIL = tube([{ y: 0, a: 0.026, b: 0.026 }, { y: 0.12, a: 0.024, b: 0.024, z: 0.012 }, { y: 0.22, a: 0.016, b: 0.016, z: -0.004 }, { y: 0.29, a: 0.006, b: 0.006, z: -0.03 }], { n: 8, p: 2, top: { cap: 1, dome: 0.01 } });

// A cat sitting, its front feet together; and its head.
const CAT_BODY = merged([
  tube([{ y: 0, a: 0.085, b: 0.1, z: 0.03 }, { y: 0.06, a: 0.098, b: 0.115, z: 0.03 }, { y: 0.15, a: 0.082, b: 0.09, z: 0 }, { y: 0.25, a: 0.055, b: 0.058, z: -0.035 }], { n: 14, p: 2, top: { cap: 1, dome: 0.02 } }),
  ...[-1, 1].flatMap((s) => [
    paint(new THREE.CylinderGeometry(0.022, 0.018, 0.19, 8).translate(s * 0.028, 0.095, -0.085), 1),
    ball(0.042, 0.026, 0.06, s * 0.028, 0.013, -0.098, 1.05, 8),
    ball(0.06, 0.1, 0.14, s * 0.082, 0.05, 0.02, 0.95, 9),
  ]),
]);
const CAT_HEAD = merged([
  ball(0.118, 0.1, 0.105, 0, 0.03, -0.01, 1, 14),
  ball(0.05, 0.034, 0.03, 0, 0.012, -0.056, 1.1, 8),
  ball(0.014, 0.01, 0.01, 0, 0.022, -0.072, [0.72, 0.4, 0.4], 6),
  ...[-1, 1].flatMap((s) => [
    paint(new THREE.ConeGeometry(0.028, 0.055, 6).scale(1, 1, 0.5).rotateZ(s * -0.2).translate(s * 0.036, 0.088, 0), 0.85),
    ball(0.026, 0.024, 0.014, s * 0.027, 0.04, -0.056, [0.62, 0.7, 0.25], 8),
    ball(0.008, 0.02, 0.008, s * 0.027, 0.04, -0.064, INK, 6),
  ]),
]);

// A pigeon with its wings folded, and one open wing (to its right).
const BIRD = merged([
  along(tube([{ y: -0.17, a: 0.018, b: 0.006, z: 0.012, c: 0.6 }, { y: -0.08, a: 0.035, b: 0.028, z: 0.012, c: 0.82 }, { y: 0, a: 0.05, b: 0.052 }, { y: 0.06, a: 0.044, b: 0.05, z: 0.008 }, { y: 0.1, a: 0.024, b: 0.03, z: 0.03 }], { n: 10, p: 2, top: { cap: 1, dome: 0.01 }, bottom: { cap: 0.6, dome: 0 } })).translate(0, 0.095, 0),
  ball(0.044, 0.09, 0.046, 0, 0.145, -0.088, [0.5, 0.72, 0.64], 9),
  ball(0.044, 0.042, 0.052, 0, 0.186, -0.1, 0.78, 9),
  paint(new THREE.ConeGeometry(0.008, 0.03, 5).rotateX(-Math.PI / 2).translate(0, 0.182, -0.138), [0.25, 0.23, 0.22]),
  ...[-1, 1].flatMap((s) => [
    ball(0.011, 0.011, 0.011, s * 0.02, 0.192, -0.11, [0.9, 0.42, 0.12], 6),
    paint(new THREE.CylinderGeometry(0.004, 0.004, 0.055, 5).translate(s * 0.018, 0.027, 0), [0.85, 0.36, 0.34]),
  ]),
]);
const WING = (() => {
  const g = new THREE.BufferGeometry();
  const p = [[0, 0, -0.05], [0, 0, 0.06], [0.12, 0.01, -0.06], [0.12, 0.01, 0.055], [0.23, 0, 0.0]];
  const faces = [[0, 1, 2], [2, 1, 3], [2, 3, 4], [0, 2, 1], [2, 3, 1], [2, 4, 3]];
  const pos = faces.flatMap((f) => f.flatMap((i) => p[i]));
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.computeVertexNormals();
  return paint(g, (x) => (x > 0.15 ? 0.55 : 0.95));
})();

const COATS = ['#c99a5b', '#8a5a36', '#3a3431', '#e6dccb', '#a9713f', '#6f6a66', '#d9b98a', '#4d3728'];
const CATS = ['#c48f5c', '#3b3836', '#e9e2d6'];
const GREY = '#8b9196';
const LEAD = new THREE.Color('#8f2f28');
const WHITE = new THREE.Color('#ffffff');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Where the cats are to be found; the first that is open ground of each list. The grey one is a
// long way from the poster.
const CAT_PLACES = [
  [{ x: 3.0, z: -36.3 }, { x: 7.3, z: -36.2 }],
  [{ x: -3.1, z: -14.6 }, { x: -3.1, z: -6.0 }],
  [{ x: 7.6, z: 35.2 }, { x: 6.5, z: 28 }, { x: -6.5, z: 28 }],
];
const GREY_PLACES = [{ x: 46.5, z: -66.5 }, { x: 44, z: -20 }, { x: -46, z: -66 }];
const FLOCKS = [{ x: 1.8, z: -45 }, { x: -8.2, z: -44.2 }, { x: 8.2, z: -44.6 }, { x: -1.6, z: -33.4 }, { x: 5.4, z: -33.6 }, { x: 0, z: -76.5 }];
const BIRDS = 10;
const MAX = { dog: 12, cat: 4 };

export function createAnimals({ life, open = () => true, sound = {}, say = () => {}, rng = Math.random } = {}) {
  const group = new THREE.Group();
  group.name = 'animals';
  const lambert = () => new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true });
  const mat = lambert();
  const KINDS = {
    dogBody: [DOG_BODY, MAX.dog], flop: [FLOP, MAX.dog], prick: [PRICK, MAX.dog], leg: [LEG, MAX.dog * 4], tail: [TAIL, MAX.dog + MAX.cat],
    catBody: [CAT_BODY, MAX.cat], catHead: [CAT_HEAD, MAX.cat], bird: [BIRD, BIRDS], wing: [WING, BIRDS * 2],
    lead: [new THREE.CylinderGeometry(0.5, 0.5, 1, 4), MAX.dog, new THREE.MeshBasicMaterial({ color: LEAD })],
    shade: [new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2), MAX.dog + MAX.cat + BIRDS, new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18, depthWrite: false })],
  };
  const meshes = {};
  const n = {};
  for (const [k, [geo, count, own]] of Object.entries(KINDS)) {
    const mesh = new THREE.InstancedMesh(geo, own || mat, count);
    mesh.name = `animals:${k}`;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (!own) mesh.setColorAt(0, WHITE);
    group.add(mesh);
    meshes[k] = mesh;
    n[k] = 0;
  }
  const M = new THREE.Matrix4();
  const L = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const a3 = new THREE.Vector3();
  const b3 = new THREE.Vector3();
  function draw(kind, color, x, y, z, rx = 0, ry = 0, rz = 0, sc = 1, sy = sc, sz = sc) {
    const i = n[kind]++;
    L.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s.set(sc, sy, sz));
    meshes[kind].setMatrixAt(i, L.premultiply(M));
    if (color) {
      meshes[kind].setColorAt(i, color);
      meshes[kind].instanceColor.needsUpdate = true;
    }
  }
  const stand = (x, y, z, yaw, size) => M.compose(p.set(x, y, z), q.setFromAxisAngle(UP, yaw), s.set(size, size, size));
  function shade(x, z, w, d, yaw) {
    M.identity();
    draw('shade', null, x, 0.013, z, 0, yaw, 0, w, 1, d);
  }

  // --- Dogs ---------------------------------------------------------------------------------------
  const random = seededRandom(90210);
  const owners = life ? life.debug.walkers.filter((a) => a.res && a.res.dog) : [];
  const dogs = owners.slice(0, MAX.dog).map((owner, i) => ({
    kind: 'dog', owner, name: ANIMALS.names[i % ANIMALS.names.length], color: new THREE.Color(COATS[(i * 3 + 1) % COATS.length]), head: i % 2 ? 'prick' : 'flop',
    size: [1.1, 0.72, 0.95, 1.25, 0.62][i % 5], on: false, x: 0, z: 0, yaw: 0, v: 0, step: 0, sit: 0, still: 0, happy: 0, sniff: 0, sniffT: 2 + random() * 5, pos: new THREE.Vector3(0, -50, 0),
  }));
  const walkingTheDog = (a) => !a.hidden && a.errand === 'dog_walk';

  function updateDog(d, dt, player, time) {
    const a = d.owner;
    const on = walkingTheDog(a);
    if (!on) {
      d.on = false;
      d.pos.y = -50;
      return;
    }
    const fx = -Math.sin(a.yaw);
    const fz = -Math.cos(a.yaw);
    const rx = fz; // their left: the right hand has the stick, or the shopping
    const rz = -fx;
    const reach = 0.5 + d.size * 0.1;
    // At heel, on the left; behind where there is no room; a little ahead when there is something to smell.
    const on1 = d.sniff > 0 ? 0.55 : -0.12;
    let tx = a.x + rx * reach + fx * on1;
    let tz = a.z + rz * reach + fz * on1;
    if (!open(tx, tz)) {
      tx = a.x - fx * 0.75;
      tz = a.z - fz * 0.75;
    }
    if (!d.on) {
      d.on = true;
      d.x = tx;
      d.z = tz;
      d.yaw = a.yaw;
    }
    // Out of other people's way, and the player's.
    for (const o of life.people) {
      if (o === a || o.hidden) continue;
      const dx = tx - o.x;
      const dz = tz - o.z;
      const r = Math.hypot(dx, dz);
      if (r < 0.6 && r > 1e-3) {
        tx = o.x + (dx / r) * 0.6;
        tz = o.z + (dz / r) * 0.6;
      }
    }
    const px = tx - player.x;
    const pz = tz - player.z;
    const pr = Math.hypot(px, pz);
    if (pr < 0.62 && pr > 1e-3) {
      tx = player.x + (px / pr) * 0.62;
      tz = player.z + (pz / pr) * 0.62;
    }
    const gx = tx - d.x;
    const gz = tz - d.z;
    const far = Math.hypot(gx, gz);
    const want = d.happy > 0 ? 0 : Math.min(far * 3.2, 4);
    d.v += (want - d.v) * Math.min(1, dt * 8);
    if (far > 0.04 && d.v > 0.05) {
      const go = Math.min(far, d.v * dt);
      d.x += (gx / far) * go;
      d.z += (gz / far) * go;
    }
    const moving = far > 0.12 && d.v > 0.25;
    const face = d.happy > 0 ? Math.atan2(-(player.x - d.x), -(player.z - d.z)) : moving ? Math.atan2(-gx, -gz) * 1 : a.yaw;
    d.yaw += turn(d.yaw, moving && a.v > 0.4 ? a.yaw + clamp(turn(a.yaw, face), -0.6, 0.6) : face) * Math.min(1, dt * 7);
    const pace = Math.max(moving ? d.v : 0, a.v > 0.2 ? a.v : 0);
    d.step += (pace * dt * 7) / d.size;
    d.gait = (d.gait || 0) + (Math.min(1, pace) - (d.gait || 0)) * Math.min(1, dt * 8);
    d.still = pace > 0.15 ? 0 : d.still + dt;
    d.sit += ((d.still > 1.6 ? 1 : 0) - d.sit) * Math.min(1, dt * 4);
    d.happy = Math.max(0, d.happy - dt);
    d.sniffT -= dt;
    if (d.sniff > 0) d.sniff -= dt;
    else if (d.sniffT < 0) {
      d.sniffT = 6 + random() * 9;
      d.sniff = a.v > 0.2 ? 1.6 : 0;
    }
    d.pos.set(d.x, 0.42 * d.size, d.z);

    const c = d.color;
    const size = d.size;
    const k = d.sit;
    const hop = d.happy > 0 ? Math.abs(Math.sin(time * 9)) * 0.03 : 0;
    stand(d.x, hop, d.z, d.yaw, size);
    const tilt = 0.5 * k;
    // Sitting, the body turns up about its front feet.
    const by = 0.38;
    const bz = -0.2;
    const at = (y, z) => [by + (y - by) * Math.cos(tilt) - (z - bz) * Math.sin(tilt), bz + (z - bz) * Math.cos(tilt) + (y - by) * Math.sin(tilt)];
    const [oy, oz] = at(0, 0);
    draw('dogBody', c, 0, oy, oz, tilt);
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      const side = i % 2 ? 1 : -1;
      const swing = Math.sin(d.step + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 * d.gait;
      const [ly, lz] = front ? [0.37, -0.2] : at(0.37, 0.21);
      draw('leg', c, side * 0.062, Math.max(ly, front ? 0.36 : 0.1), lz, front ? swing : swing + 1.25 * k, 0, 0, 1, front ? 1 : 1 - 0.35 * k);
    }
    const [hy, hz] = at(0.575, -0.375);
    const low = d.sniff > 0 && d.happy <= 0 ? 1 : 0;
    d.low = (d.low || 0) + (low - (d.low || 0)) * Math.min(1, dt * 5);
    draw(d.head, c, 0, hy - d.low * 0.2, hz - d.low * 0.05, (d.happy > 0 ? 0.35 : 0) - d.low * 0.7 + Math.sin(d.step * 2) * 0.03, Math.sin(time * 0.7 + size * 9) * 0.2 * k, d.happy > 0 ? Math.sin(time * 2.2) * 0.16 : 0);
    const [ty, tz1] = at(0.44, 0.29);
    draw('tail', c, 0, ty, tz1, 0.75 - 0.2 * d.gait, 0, Math.sin(time * (d.happy > 0 ? 18 : 8)) * (d.happy > 0 ? 0.7 : 0.35));
    // The lead, from the hand to the collar.
    const H = a.person.height || 1.7;
    const sy = Math.sin(d.yaw);
    const cy = Math.cos(d.yaw);
    a3.set(a.x + rx * H * 0.165 + fx * 0.06, H * 0.43, a.z + rz * H * 0.165 + fz * 0.06);
    const [ny, nz] = at(0.56, -0.29);
    b3.set(d.x + sy * nz * size, ny * size + hop, d.z + cy * nz * size);
    const len = a3.distanceTo(b3);
    if (len > 0.05 && len < 2.5) {
      M.identity();
      const i = n.lead++;
      L.compose(p.addVectors(a3, b3).multiplyScalar(0.5), q.setFromUnitVectors(UP, b3.sub(a3).normalize()), s.set(0.013, len, 0.013));
      meshes.lead.setMatrixAt(i, L);
    }
    shade(d.x, d.z, 0.26 * size, 0.72 * size, d.yaw);
  }

  // --- Cats --------------------------------------------------------------------------------------
  const place = (list) => list.find((c) => open(c.x, c.z)) || null;
  const cats = [];
  const addCat = (at, color, grey) => {
    if (!at) return;
    const yaw = random() * 6.28;
    cats.push({ kind: 'cat', x: at.x, z: at.z, yaw, yaw0: yaw, look: 0, happy: 0, t: random() * 9, color: new THREE.Color(color), grey, pos: new THREE.Vector3(at.x, 0.26, at.z) });
  };
  CAT_PLACES.forEach((list, i) => addCat(place(list), CATS[i], false));
  addCat(place(GREY_PLACES), GREY, true);

  function updateCat(c, dt, player, time) {
    const dx = player.x - c.x;
    const dz = player.z - c.z;
    const r = Math.hypot(dx, dz);
    if (r > 60) return;
    c.happy = Math.max(0, c.happy - dt);
    // It watches whoever is near, only as far as its neck goes.
    const want = r < 7 ? clamp(turn(c.yaw, Math.atan2(-dx, -dz)), -1.2, 1.2) : Math.sin(time * 0.23 + c.t) * 0.7;
    c.look += (want - c.look) * Math.min(1, dt * 3);
    const purr = c.happy > 0 ? Math.sin(time * 7) * 0.02 : 0;
    stand(c.x, 0, c.z, c.yaw, 1.15);
    draw('catBody', c.color, 0, 0, 0, 0, 0, 0, 1 + purr);
    draw('catHead', c.color, 0, 0.262, -0.052, c.happy > 0 ? 0.3 : 0, c.look, c.happy > 0 ? 0.22 : 0);
    draw('tail', c.color, 0.03, 0.02, 0.12, 1.45, -0.9 + Math.sin(time * 1.6 + c.t) * 0.25, 0, 0.75, 0.95);
    shade(c.x, c.z, 0.3, 0.36, c.yaw);
  }

  // --- Pigeons -----------------------------------------------------------------------------------
  const flocks = FLOCKS.filter((f) => open(f.x, f.z));
  let flock = 0;
  let scan = 0;
  const birds = flocks.length
    ? Array.from({ length: BIRDS }, (_, i) => ({ x: flocks[0].x, z: flocks[0].z, y: 0, yaw: random() * 6.28, t: random() * 3, mode: 'peck', color: new THREE.Color(['#8d949c', '#a3a9ae', '#6f767e', '#d9d6cf'][i % 4]), from: null, to: null, f: 0 }))
    : [];
  function seat(b, f) {
    for (let i = 0; i < 12; i++) {
      const a = random() * 6.28;
      const r = 0.3 + random() * 1.3;
      const x = f.x + Math.cos(a) * r;
      const z = f.z + Math.sin(a) * r;
      if (open(x, z)) return { x, z };
    }
    return { x: f.x, z: f.z };
  }
  function startle(player) {
    let best = flock;
    let room = -1;
    flocks.forEach((f, i) => {
      if (i === flock) return;
      let d = Math.hypot(f.x - player.x, f.z - player.z);
      for (const o of life.people) if (!o.hidden) d = Math.min(d, 1.5 * Math.hypot(f.x - o.x, f.z - o.z));
      d += random();
      if (d > room) {
        room = d;
        best = i;
      }
    });
    flock = best;
    for (const b of birds) {
      b.from = { x: b.x, z: b.z };
      b.to = seat(b, flocks[flock]);
      b.mode = 'fly';
      b.f = -random() * 0.35;
      b.len = 1.9 + Math.hypot(b.to.x - b.x, b.to.z - b.z) / 9;
      b.side = (random() - 0.5) * 3;
      b.top = 2.6 + random() * 1.8;
    }
    const d = Math.hypot(birds[0].x - player.x, birds[0].z - player.z);
    if (d < 16) sound.flutter?.(1 - d / 18);
  }
  function updateBirds(dt, player, minutes) {
    if (!birds.length || minutes < 6.6 * 60 || minutes > 20.4 * 60) return;
    const here = flocks[flock];
    if (Math.hypot(here.x - player.x, here.z - player.z) > 70) return;
    scan -= dt;
    if (scan < 0 && birds[0].mode !== 'fly') {
      scan = 0.2;
      const near = (x, z, r) => birds.some((b) => Math.hypot(b.x - x, b.z - z) < r);
      const fast = player.speed > 2.4 || player.riding;
      let off = near(player.x, player.z, fast ? 3.4 : 1.5);
      for (const o of life.people) {
        if (off) break;
        if (!o.hidden && o.v > 0.2 && Math.abs(o.x - here.x) < 3.5 && Math.abs(o.z - here.z) < 3.5) off = near(o.x, o.z, 0.85);
      }
      if (off) startle(player);
    }
    for (const b of birds) {
      let pitch = 0;
      let wing = 0;
      if (b.mode === 'fly') {
        b.f += dt / b.len;
        const k = clamp(b.f, 0, 1);
        const u = k * k * (3 - 2 * k);
        const dx = b.to.x - b.from.x;
        const dz = b.to.z - b.from.z;
        const len = Math.hypot(dx, dz) || 1;
        const bow = Math.sin(k * Math.PI) * b.side;
        b.x = b.from.x + dx * u + (dz / len) * bow;
        b.z = b.from.z + dz * u - (dx / len) * bow;
        b.y = Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.8 * b.top || 0;
        b.yaw += turn(b.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 9);
        if (b.f > 0) {
          wing = Math.sin(b.f * b.len * 34) * 0.95 + 0.25;
          pitch = k < 0.3 ? 0.4 : k > 0.8 ? 0.35 : 0;
        }
        if (b.f >= 1) {
          b.mode = 'peck';
          b.y = 0;
          b.t = random() * 2;
        }
      } else {
        b.t -= dt;
        if (b.mode === 'walk') {
          const go = 0.35 * dt;
          const x = b.x - Math.sin(b.yaw) * go;
          const z = b.z - Math.cos(b.yaw) * go;
          if (open(x, z) && Math.hypot(x - here.x, z - here.z) < 2) {
            b.x = x;
            b.z = z;
          } else b.yaw += 2.4;
        } else pitch = -Math.max(0, Math.sin(b.t * 7)) * 0.75;
        if (b.t < 0) {
          b.mode = b.mode === 'walk' ? 'peck' : 'walk';
          b.t = 0.6 + random() * 1.8;
          if (b.mode === 'walk') b.yaw += (random() - 0.5) * 3;
        }
      }
      stand(b.x, b.y, b.z, b.yaw, 1.15);
      draw('bird', b.color, 0, 0, 0, pitch);
      if (wing) {
        draw('wing', b.color, 0.03, 0.12, 0, pitch, 0, wing);
        draw('wing', b.color, -0.03, 0.12, 0, -pitch, Math.PI, wing);
      }
      if (b.y < 1) shade(b.x, b.z, 0.12, 0.24, b.yaw);
    }
  }

  // --- Petting them -------------------------------------------------------------------------------
  const pick = (list) => list[Math.floor(rng() * list.length) % list.length];
  const spots = [
    ...dogs.map((d, i) => ({
      id: `animals:dog${i}`, pos: d.pos, radius: 1.9, minDot: 0.86, bonus: 0.05, enabled: () => d.on, label: ANIMALS.dog,
      use() {
        d.happy = 3.2;
        sound.bark?.(d.size);
        say(pick(ANIMALS.dogLines).replaceAll('{name}', d.name));
      },
    })),
    ...cats.map((c, i) => ({
      id: `animals:cat${i}`, pos: c.pos, radius: 1.8, minDot: 0.86, bonus: 0.05, label: ANIMALS.cat,
      use() {
        c.happy = 3.5;
        sound.purr?.();
        say(pick(c.grey ? ANIMALS.greyLines : ANIMALS.catLines));
      },
    })),
  ];

  const near = [];
  let time = 0;
  function update(dt, player, { minutes = 720 } = {}) {
    time += dt;
    for (const k of Object.keys(n)) n[k] = 0;
    near.length = 0;
    for (const d of dogs) {
      updateDog(d, dt, player, time);
      if (d.on) near.push(d);
    }
    for (const c of cats) {
      updateCat(c, dt, player, time);
      near.push(c);
    }
    updateBirds(dt, player, minutes);
    for (const k of Object.keys(n)) {
      const mesh = meshes[k];
      mesh.visible = n[k] > 0;
      if (n[k]) mesh.instanceMatrix.needsUpdate = true;
      mesh.count = n[k];
    }
  }
  return {
    group,
    spots,
    near,
    dogs,
    cats,
    birds,
    start() {
      for (const d of dogs) d.on = false;
    },
    // People walk round a cat. (A dog gets out of the way by itself.)
    solidAt(x, z) {
      for (const c of cats) {
        const d = Math.hypot(x - c.x, z - c.z);
        if (d < 0.42) return 0.42 - d;
      }
      return 0;
    },
    update,
  };
}
