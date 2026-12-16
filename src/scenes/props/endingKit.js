import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeCanvas, toTexture } from './cityKit.js';

// Small tools the ending sets are built with. A set is a handful of merged meshes (one per
// colour), a few things that move on their own, and some people from the shared crowd.
//
// World as everywhere else: metres, floor y = 0, yaw 0 looks down -Z and grows to the left.

export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (t) => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
// Times that each fire once, in order, as t passes them: cue(t) returns true for each one passed.
export function cues(times) {
  let next = 0;
  return (t) => {
    if (next >= times.length || t < times[next]) return false;
    next += 1;
    return true;
  };
}

// 0 before `a`, 1 after `b`, eased in between.
export const span = (t, a, b) => smooth((t - a) / (b - a));

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

// Static pieces collected by colour and merged into one mesh per colour when finished.
export function createPart(name = 'part') {
  const lists = new Map(); // key -> { colour, basic, geos: [] }

  function put(geo, colour, x, y, z, { rx = 0, ry = 0, rz = 0, basic = false } = {}) {
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _m.compose(_p, _q, _s);
    geo.applyMatrix4(_m);
    const key = `${colour}|${basic ? 1 : 0}`;
    if (!lists.has(key)) lists.set(key, { colour, basic, geos: [] });
    lists.get(key).geos.push(geo);
  }

  return {
    // A box `sx` by `sy` by `sz` centred at (x, y, z).
    box(colour, sx, sy, sz, x, y, z, opts) {
      put(new THREE.BoxGeometry(sx, sy, sz), colour, x, y, z, opts);
    },
    // A cylinder (or a cone, with r0 = 0) standing on (x, y, z).
    cyl(colour, r0, r1, h, x, y, z, opts = {}) {
      const g = new THREE.CylinderGeometry(r0, r1, h, opts.sides || 10);
      g.translate(0, h / 2, 0);
      put(g, colour, x, y, z, opts);
    },
    finish() {
      const group = new THREE.Group();
      group.name = name;
      for (const { colour, basic, geos } of lists.values()) {
        const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
        if (geos.length > 1) for (const g of geos) g.dispose();
        const mat = basic ? new THREE.MeshBasicMaterial({ color: colour }) : new THREE.MeshLambertMaterial({ color: colour });
        group.add(new THREE.Mesh(geo, mat));
      }
      lists.clear();
      return group;
    },
  };
}

// One thing that moves by itself: a box with its own material.
export function movingBox(colour, sx, sy, sz, { basic = false, map = null } = {}) {
  const opts = { color: colour };
  if (map) opts.map = map;
  const mat = basic ? new THREE.MeshBasicMaterial(opts) : new THREE.MeshLambertMaterial(opts);
  return new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
}

// A flat picture facing +Z (turn it with rotation.y), drawn on a canvas.
export function picture(w, h, px, draw, { basic = true } = {}) {
  const [c, g] = canvasOf(px, Math.max(2, Math.round((px * h) / w)));
  draw(g, c.width, c.height);
  const tex = toTexture(c);
  const mat = basic ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.userData.canvas = c;
  mesh.userData.redraw = (fn) => {
    fn(g, c.width, c.height);
    tex.needsUpdate = true;
  };
  return mesh;
}

const canvasOf = (w, h) => makeCanvas(w, h);

// Several of one thing, each with its own place and colour, for one draw call.
export function instanced(geo, colour, count, { basic = false } = {}) {
  const mat = basic ? new THREE.MeshBasicMaterial({ color: '#ffffff' }) : new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const c = new THREE.Color(colour);
  for (let i = 0; i < count; i++) mesh.setColorAt(i, c);
  mesh.frustumCulled = false;
  return mesh;
}
const _c = new THREE.Color();
// Turned by `ry` then tipped by `rx`; scaled by `sx` (and `sy` upwards). Plain numbers, so it
// can be called every frame without making anything.
export function setInstance(mesh, i, x, y, z, ry = 0, rx = 0, sx = 1, sy = sx) {
  _e.set(rx, ry, 0, 'YXZ');
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sx);
  _m.compose(_p, _q, _s);
  _s.set(1, 1, 1);
  _e.order = 'XYZ';
  mesh.setMatrixAt(i, _m);
  mesh.instanceMatrix.needsUpdate = true;
}
export function setInstanceColour(mesh, i, colour) {
  mesh.setColorAt(i, _c.set(colour));
  mesh.instanceColor.needsUpdate = true;
}

// Free everything a set made: geometries, materials and their pictures.
export function freeGroup(group) {
  group.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (m.map) m.map.dispose();
      m.dispose();
    }
    if (o.isInstancedMesh) o.dispose();
  });
  group.removeFromParent();
}

// A simple room: floor, ceiling and four walls (inside faces), with an optional gap in the
// wall at -Z for a doorway or window. Built into `part`.
export function room(part, { w, d, h, x = 0, z = 0, floor, wall, ceiling, thick = 0.1 }) {
  part.box(floor, w, thick, d, x, -thick / 2, z);
  if (ceiling) part.box(ceiling, w, thick, d, x, h + thick / 2, z);
  part.box(wall, w, h, thick, x, h / 2, z - d / 2 - thick / 2);
  part.box(wall, w, h, thick, x, h / 2, z + d / 2 + thick / 2);
  part.box(wall, thick, h, d, x - w / 2 - thick / 2, h / 2, z);
  part.box(wall, thick, h, d, x + w / 2 + thick / 2, h / 2, z);
}

// The hallway, plainly: walls, a tiled floor tinted the colour of the week, ceiling lights.
// Endless in -Z: everything repeats every `module` metres, so a camera can walk forever by
// wrapping its z. Returns { group, lights (InstancedMesh), lightZ: [...] }.
export function hallway({ length = 60, width = 3, height = 2.8, module = 3.6, tile = '#f1d3cc', z0 = 4 } = {}) {
  const part = createPart('hall');
  const z1 = z0 - length;
  const mid = (z0 + z1) / 2;
  part.box(tile, width, 0.1, length, 0, -0.05, mid);
  part.box('#f4f3ef', width, 0.1, length, 0, height + 0.05, mid);
  part.box('#eceae4', 0.1, height, length, -width / 2 - 0.05, height / 2, mid);
  part.box('#eceae4', 0.1, height, length, width / 2 + 0.05, height / 2, mid);
  part.box('#f4f3ef', width, height, 0.1, 0, height / 2, z0 + 0.05);
  // Skirting, tile seams and a door now and then, so movement can be seen.
  part.box('#d9d5cc', 0.02, 0.12, length, -width / 2 + 0.01, 0.06, mid);
  part.box('#d9d5cc', 0.02, 0.12, length, width / 2 - 0.01, 0.06, mid);
  const n = Math.floor(length / module);
  for (let i = 0; i < n; i++) {
    const z = z0 - i * module;
    part.box('#e2c2bb', width, 0.004, 0.03, 0, 0.002, z);
    part.box('#e2c2bb', width, 0.004, 0.03, 0, 0.002, z - module / 2);
    const side = i % 2 ? 1 : -1;
    part.box('#c8c6c0', 0.06, 2.1, 0.95, side * (width / 2 - 0.02), 1.05, z - module / 2);
    part.box('#8e9297', 0.04, 0.05, 0.12, side * (width / 2 - 0.06), 1.0, z - module / 2 + 0.32);
  }
  const group = part.finish();
  const lights = instanced(new THREE.BoxGeometry(0.5, 0.04, 1.2), '#fffdf4', n, { basic: true });
  const lightZ = [];
  for (let i = 0; i < n; i++) {
    const z = z0 - i * module - module / 2;
    lightZ.push(z);
    setInstance(lights, i, 0, height - 0.02, z);
  }
  group.add(lights);
  return { group, lights, lightZ, module };
}

// A row of plain house fronts along x, facing +Z, from x0 to x1. `door(i)` may give a colour.
// Returns the x of every front door, so a set can find the one it wants.
export function houseRow(part, { x0, x1, z, rng, door = () => '#8e9297', wall = '#f2f0ea', h = 6 }) {
  let x = x0;
  let i = 0;
  const doors = [];
  while (x < x1) {
    const w = 5 + Math.floor(rng() * 3);
    const cx = x + w / 2;
    part.box(i % 2 ? wall : '#ebe8e0', w - 0.1, h, 4, cx, h / 2, z - 2);
    part.box('#b8bbbe', w + 0.2, 0.3, 4.4, cx, h + 0.15, z - 2);
    part.box(door(i), 1.0, 2.1, 0.08, cx, 1.05, z + 0.02);
    part.box('#4a5560', 1.0, 1.0, 0.06, cx - 1.6, 1.6, z + 0.02);
    part.box('#4a5560', 1.0, 1.0, 0.06, cx + 1.6, 1.6, z + 0.02);
    part.box('#4a5560', 1.0, 1.0, 0.06, cx - 1.6, 4.2, z + 0.02);
    part.box('#4a5560', 1.0, 1.0, 0.06, cx + 1.6, 4.2, z + 0.02);
    part.box('#ece5d6', 1.04, 0.5, 0.08, cx - 1.6, 1.85, z + 0.04);
    part.box('#ece5d6', 1.04, 0.5, 0.08, cx + 1.6, 1.85, z + 0.04);
    doors.push(cx);
    x += w;
    i += 1;
  }
  return doors;
}

// The door in `doors` nearest to x.
export const nearest = (doors, x) => doors.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), doors[0] ?? x);

// A lamppost with a camera on top, standing at (x, z).
export function lamppost(part, x, z, { light = '#f4f2ea', camera = true } = {}) {
  part.cyl('#8a8e92', 0.07, 0.09, 4.2, x, 0, z, { sides: 8 });
  part.box(light, 0.36, 0.14, 0.36, x, 4.25, z, { basic: true });
  if (camera) part.box('#2c2f33', 0.16, 0.14, 0.3, x, 3.8, z + 0.12);
}
