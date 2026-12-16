import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCityKit } from '../src/scenes/props/cityKit.js';
import { createBikes } from '../src/scenes/props/bikes.js';
import { BIKE_RACKS } from '../src/scenes/town/townPlan.js';
import { BIKE_LABELS, BIKE_PRICE } from '../src/data/bikes.js';

// A pretend game: credits, a clock, a player, controls that only remember what they were told.
function world({ credits = 10, free = null, people = null } = {}) {
  const said = [];
  const sounds = [];
  const io = {
    credits: () => credits,
    spend: (n) => (credits >= n ? ((credits -= n), true) : false),
    say: (t, who) => said.push([t, who || '']),
    read: (r) => said.push(['read', r.title]),
    day: () => io._day,
    minutes: () => io._min,
    _day: 1,
    _min: 600,
    player: { x: -14, z: 49.5, yaw: 0, pitch: 0, eyeY: 1.62 },
    sound: new Proxy({}, { get: (t, k) => (...a) => sounds.push([k, ...a]) }),
    bumped: (p) => said.push(['bumped', p.name]),
  };
  if (free) io.free = free;
  if (people) io.people = people;
  const bells = [];
  const controls = {
    riding: false, rideSpeed: 0, rideHeading: 0, rideSteer: 0, roll: 0, pedalling: false, rideLimit: Infinity, mounted: null,
    mount(o) { this.riding = true; this.mounted = o; },
    unmount() { this.riding = false; this.rideSpeed = 0; },
    on(e, fn) { if (e === 'bell') bells.push(fn); },
  };
  const kit = createCityKit();
  const bikes = createBikes(kit, { racks: BIKE_RACKS, io, rng: () => 0, controls });
  const offer = () => bikes.spots.filter((s) => (s.enabled ? s.enabled() : true)).map((s) => [s.id, typeof s.label === 'function' ? s.label() : s.label]).filter(([, l]) => l);
  const use = (id) => bikes.spots.find((s) => s.id === id).use();
  return { io, controls, bikes, said, sounds, offer, use, bells, kit, get credits() { return credits; } };
}

const tris = (mesh) => {
  const g = mesh.geometry;
  return (g.index ? g.index.count : g.attributes.position.count) / 3;
};

test('45 or so parked bicycles cost a handful of draw calls and under 25,000 triangles', () => {
  const w = world();
  const n = w.bikes.bikes.length;
  assert.equal(n, BIKE_RACKS.reduce((s, r) => s + r.n, 0));
  const parked = w.bikes.groups[0];
  let calls = 0;
  let triangles = 0;
  parked.traverse((o) => {
    if (o.isInstancedMesh) {
      calls += 1;
      triangles += tris(o) * o.count;
    } else if (o.isMesh) {
      calls += 1;
      triangles += tris(o);
    }
  });
  const per45 = (triangles / n) * 45;
  assert.ok(calls <= 6, `${calls} draw calls`);
  assert.ok(per45 < 25000, `${Math.round(per45)} triangles for 45`);
  console.log(`# parked: ${calls} draw calls, ${Math.round(triangles / n)} triangles a bicycle, ${Math.round(per45)} for 45`);
});

test('every rack has one collider round its row, exactly as big as the bicycles in it', () => {
  const w = world();
  const cols = w.bikes.parts[0].colliders;
  for (const r of BIKE_RACKS) {
    const long = (r.n - 1) * 0.72 + 0.6;
    const mine = cols.filter((c) => Math.hypot((c.minX + c.maxX) / 2 - r.x, (c.minZ + c.maxZ) / 2 - r.z) < long / 2 + 0.2);
    assert.ok(mine.length > r.n, `${r.id}: ${mine.length}`);
    const row = { minX: Math.min(...mine.map((c) => c.minX)), maxX: Math.max(...mine.map((c) => c.maxX)), minZ: Math.min(...mine.map((c) => c.minZ)), maxZ: Math.max(...mine.map((c) => c.maxZ)) };
    const along = Math.abs(Math.sin(r.yaw)) > 0.5 ? row.maxZ - row.minZ : row.maxX - row.minX;
    const across = Math.abs(Math.sin(r.yaw)) > 0.5 ? row.maxX - row.minX : row.maxZ - row.minZ;
    assert.ok(Math.abs(along - long) < 0.01, `${r.id} ${along}`);
    assert.ok(Math.abs(across - 1.8) < 0.01, `${r.id} ${across}`);
  }
  // Every bicycle drawn lies inside its row's rectangle.
  const box = new THREE.Box3();
  const m = new THREE.Matrix4();
  const mesh = w.bikes.groups[0].children[0];
  mesh.geometry.computeBoundingBox();
  for (const b of w.bikes.bikes) {
    mesh.getMatrixAt(b.id, m);
    box.copy(mesh.geometry.boundingBox).applyMatrix4(m);
    const c = cols.find((c) => b.x >= c.minX && b.x <= c.maxX && b.z >= c.minZ && b.z <= c.maxZ);
    assert.ok(box.min.x >= c.minX - 0.05 && box.max.x <= c.maxX + 0.05 && box.min.z >= c.minZ - 0.05 && box.max.z <= c.maxZ + 0.05, `bike ${b.number}`);
  }
});

test('taking a bicycle costs 2 credits once a day; with too little money it is politely refused', () => {
  const poor = world({ credits: 1 });
  poor.use('bikes:rack:market');
  assert.equal(poor.controls.riding, false);
  assert.equal(poor.said.length, 1);
  const w = world();
  assert.deepEqual(w.offer().find(([id]) => id === 'bikes:rack:market'), ['bikes:rack:market', BIKE_LABELS.take]);
  w.use('bikes:rack:market');
  assert.equal(w.controls.riding, true);
  assert.equal(w.credits, 10 - BIKE_PRICE);
  assert.equal(w.bikes.riding, true);
  // Riding: only 'Get off' is on offer (after a moment).
  w.bikes.update(0.1, w.io.player);
  assert.deepEqual(w.offer(), []);
  w.bikes.update(1, w.io.player);
  assert.deepEqual(w.offer(), [['bikes:off', BIKE_LABELS.getOff]]);
  w.use('bikes:off');
  assert.equal(w.controls.riding, false);
  const left = w.bikes.bikes.find((b) => b.state === 'loose');
  assert.ok(left);
  w.bikes.update(0.1, w.io.player);
  assert.ok(w.offer().some(([id, l]) => id === 'bikes:loose' && l === BIKE_LABELS.takeAgain));
  w.use('bikes:loose');
  assert.equal(w.credits, 8, 'the same one again is free');
  w.bikes.getOff();
  assert.equal(w.offer().find(([id]) => id === 'bikes:rack:school')[1], BIKE_LABELS.takeFree);
  w.use('bikes:rack:school');
  assert.equal(w.credits, 8, 'the same day any city bicycle is free');
});

test('getting off leaves the bicycle on free ground beside you; a new morning puts every one back', () => {
  const w = world({ free: (x) => x < -14.2 }); // only the left is free
  w.use('bikes:rack:market');
  w.bikes.update(1, w.io.player);
  w.bikes.getOff();
  const b = w.bikes.bikes.find((x) => x.state === 'loose');
  assert.ok(b.x < -14.2 && Math.hypot(b.x - w.io.player.x, b.z - w.io.player.z) < 1.5);
  w.bikes.reset({ day: 2 });
  assert.ok(w.bikes.bikes.every((x) => x.state === 'rack' && x.x === x.home.x));
});

test('the wristband notes a journey from the nearest rack to the nearest rack, at most once every few minutes', () => {
  const w = world();
  w.use('bikes:rack:market');
  w.said.length = 0;
  for (let i = 0; i < 30; i++) w.bikes.update(1, w.io.player);
  w.io.player = { ...w.io.player, x: -60, z: -112 };
  w.io._min = 604;
  w.bikes.getOff();
  assert.equal(w.said.length, 1);
  assert.match(w.said[0][0], /MARKET TO NEW ROWS\. 4 MINUTES/);
  w.use('bikes:loose');
  for (let i = 0; i < 30; i++) w.bikes.update(1, w.io.player);
  w.bikes.getOff();
  assert.equal(w.said.length, 1, 'not again so soon');
});

test('the old green bicycle: nobody\'s, free, slower, and it stays where it was left, also overnight', () => {
  const w = world();
  w.io.player = { x: 88.9, z: 53, yaw: 0, pitch: 0, eyeY: 1.62 };
  w.bikes.update(0.1, w.io.player);
  assert.ok(w.offer().some(([id, l]) => id === 'bikes:old' && l === BIKE_LABELS.takeOld));
  w.use('bikes:old');
  assert.equal(w.credits, 10);
  assert.ok(w.controls.mounted.top < 8.2);
  w.io.player = { ...w.io.player, x: 60, z: 40 };
  w.bikes.update(1, w.io.player);
  w.bikes.getOff();
  w.bikes.reset({ day: 2 });
  assert.ok(Math.hypot(w.bikes.old.x - 60, w.bikes.old.z - 40) < 1.5);
  assert.ok(w.bikes.bikes.every((b) => b.state === 'rack'));
});

test('somebody ahead slows the bicycle; a real bump is noticed once and stops it', () => {
  const person = { name: 'a', x: -14, z: 48, hidden: false };
  const w = world({ people: () => [person] });
  w.use('bikes:rack:market');
  w.controls.rideSpeed = 6;
  w.bikes.update(1 / 60, w.io.player); // 1.5 m ahead: hold back
  assert.ok(w.controls.rideLimit < 6 || w.controls.rideLimit === Infinity);
  person.z = 49.0; // 0.5 m ahead
  w.controls.rideSpeed = 5;
  w.bikes.update(1 / 60, w.io.player);
  assert.equal(w.controls.rideSpeed, 0);
  w.controls.rideSpeed = 5;
  w.bikes.update(1 / 60, w.io.player);
  assert.equal(w.said.filter(([t]) => t === 'bumped').length, 1);
  person.z = 48.5; // 1 m ahead
  w.controls.rideSpeed = 2;
  w.bikes.update(1 / 60, w.io.player);
  assert.ok(w.controls.rideLimit < 2.5 && w.controls.rideLimit > 0);
});

test('the bell rings on the jump key, the freewheel ticks when rolling', () => {
  const w = world();
  w.use('bikes:rack:market');
  w.bells.forEach((fn) => fn());
  w.controls.rideSpeed = 6;
  for (let i = 0; i < 30; i++) w.bikes.update(1 / 30, w.io.player);
  assert.ok(w.sounds.some(([k]) => k === 'bikeBell'));
  assert.ok(w.sounds.filter(([k]) => k === 'bikeTick').length > 5);
});

test('the ridden bicycle follows the rider and stays clear of the near plane', () => {
  const w = world();
  w.use('bikes:rack:market');
  w.controls.rideHeading = Math.PI / 2;
  for (let i = 0; i < 30; i++) w.bikes.update(1 / 30, w.io.player);
  const rider = w.bikes.groups[2];
  assert.equal(rider.visible, true);
  rider.updateMatrixWorld(true);
  const eye = new THREE.Vector3(w.io.player.x, 1.62, w.io.player.z);
  let nearest = Infinity;
  const v = new THREE.Vector3();
  rider.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      // Only what is in front of the eyes can be cut by the near plane.
      const ahead = -(v.x - eye.x) * Math.sin(Math.PI / 2) - (v.z - eye.z) * Math.cos(Math.PI / 2);
      if (ahead > 0 && Math.hypot(v.x - eye.x, v.y - eye.y) < 0.2) nearest = Math.min(nearest, ahead);
    }
  });
  assert.ok(nearest > 0.05, `${nearest}`);
  assert.ok(rider.position.x < w.io.player.x, 'it is ahead, to the west');
});
