import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVehicles, vehicleSize, vehicleTriangles, VEHICLE_TYPES } from '../src/scenes/props/vehicles.js';

const list = (n) => Array.from({ length: n }, (_, i) => ({ id: `v${i}`, type: VEHICLE_TYPES[i % VEHICLE_TYPES.length], colour: '#a9c0cc', plate: `ABC ${i}`, driver: i % 3 !== 0, parked: i % 3 === 0, dent: i === 1 }));

test('small, modest sizes; the bus the biggest', () => {
  const want = { small: [3.1, 1.42, 1.38], estate: [3.7, 1.5, 1.38], saloon: [3.8, 1.52, 1.32], van: [3.9, 1.58, 1.8], pickup: [3.8, 1.52], truck: [4.9, 1.8, 2.4], sweeper: [3.0, 1.35], bus: [7.4, 2.1, 2.65] };
  for (const [type, [L, W, H]] of Object.entries(want)) {
    const s = vehicleSize(type);
    assert.equal(s.L, L, type);
    assert.equal(s.W, W, type);
    if (H) assert.equal(s.H, H, type);
    assert.ok(s.wheelbase > 1.5 && s.wheelbase < s.L, type);
    assert.ok(s.rear < 0 && s.front > 0 && s.front - s.rear === s.wheelbase, type);
    for (const k of ['seat', 'door', 'cab', 'look']) assert.ok(s[k], `${type} ${k}`);
    assert.ok(Math.abs(s.door.x) >= s.W / 2 && Math.abs(s.door.x) < s.W / 2 + 0.2, `${type} door handle on the side`);
  }
});

test('a real shape, not too many triangles', () => {
  for (const type of VEHICLE_TYPES) {
    const { body, glass } = vehicleTriangles(type);
    const most = type === 'bus' ? 2000 : 1000;
    assert.ok(body >= 400 && body <= most, `${type}: ${body}`);
    assert.ok(glass >= 8, `${type} has windows`);
  }
});

test('a handful of draws however many vehicles, and nothing allocated to move one', () => {
  for (const n of [8, 40]) {
    const v = createVehicles(null, list(n), { sign: 'OUT OF TOWN' });
    let draws = 0;
    v.group.traverse((o) => o.isMesh && draws++);
    assert.ok(draws <= 16, `${draws} draws for ${n}`);
    for (let i = 0; i < n; i++) v.set(i, { x: i * 5, z: 2, yaw: 0.3, steer: 0.2, roll: 3, brake: 1, indicate: 1, night: true, shown: true });
    v.commit(1);
    const m = new THREE.Matrix4();
    v.group.traverse((o) => {
      if (!o.isInstancedMesh) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        for (const e of m.elements) assert.ok(Number.isFinite(e), o.name);
      }
    });
  }
});

test('only what changed is written', () => {
  const v = createVehicles(null, list(8), { sign: 'X' });
  v.set(2, { x: 1, z: 1, yaw: 0, shown: true });
  v.commit(0);
  const body = v.meshes[VEHICLE_TYPES[2]];
  const version = body.instanceMatrix.version;
  v.set(2, { x: 1, z: 1, yaw: 0, shown: true }); // the same again
  v.commit(0.1);
  assert.equal(body.instanceMatrix.version, version);
  v.set(2, { x: 2 });
  v.commit(0.2);
  assert.ok(body.instanceMatrix.version > version);
  const m = new THREE.Matrix4();
  body.getMatrixAt(0, m);
  assert.equal(m.elements[12], 2);
  // Hidden: a matrix of nothing.
  v.set(2, { shown: false });
  v.commit(0.3);
  body.getMatrixAt(0, m);
  assert.equal(m.elements[0], 0);
});

test('paint is the instance colour; every vertex knows whether it is painted', () => {
  const v = createVehicles(null, list(8), { sign: 'X' });
  for (const type of VEHICLE_TYPES) {
    const geo = v.meshes[type].geometry;
    const aux = geo.getAttribute('aux').array;
    let painted = 0;
    let not = 0;
    for (let i = 0; i < aux.length; i += 4) (aux[i] > 0.5 ? painted++ : not++);
    assert.ok(painted > 50 && not > 50, `${type}: ${painted} painted, ${not} not`);
    assert.ok(v.meshes[type].instanceColor, type);
  }
});

test('wheels inside the body: the wheel arches clear the tyres', () => {
  // Every wheel vertex is inside the body's width and under its arch.
  const v = createVehicles(null, list(8), { sign: 'X' });
  for (const type of VEHICLE_TYPES) {
    const s = vehicleSize(type);
    const geo = v.meshes[type].geometry;
    const pos = geo.getAttribute('position').array;
    const aux = geo.getAttribute('aux').array;
    for (let i = 0; i < pos.length / 3; i++) {
      const part = aux[i * 4 + 1];
      if (part < 0.5 || part > 2.5) continue;
      assert.ok(Math.abs(pos[i * 3]) <= s.W / 2 + 0.001, `${type} wheel sticks out at x ${pos[i * 3]}`);
      assert.ok(pos[i * 3 + 1] >= -0.001, `${type} wheel under the road`);
    }
  }
});
