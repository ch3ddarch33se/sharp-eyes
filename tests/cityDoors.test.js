import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCityKit, DOOR } from '../src/scenes/props/cityKit.js';
import { createCityDoors } from '../src/scenes/props/cityDoors.js';
import { planDoors, makeCycler, isHomeStreet } from '../src/game/doorPlan.js';
import * as TEXT from '../src/data/doors.js';

// The same fronts as the middle of the city (src/scenes/props/city.js), plus an avenue.
function cityKit() {
  const kit = createCityKit();
  const P = kit.part('test');
  const { frame } = kit;
  for (const zc of [-3, -9, -15, -21]) {
    P.facade(frame(-3.5, zc, Math.PI / 2), { doorX: 1.9 });
    P.facade(frame(3.5, zc, -Math.PI / 2), { doorX: -1.9 });
  }
  P.facade(frame(0, 1.5, Math.PI), { w: 7, doorX: 0, door: { id: 'home', color: '#5b9bc9' } });
  const sqW = 22 / 3;
  for (let i = 0; i < 3; i++) {
    const zc = -30 - sqW * (i + 0.5);
    P.facade(frame(-11, zc, Math.PI / 2), { w: sqW, h: 9, floors: 3, doorX: 0 });
    P.facade(frame(11, zc, -Math.PI / 2), { w: sqW, h: 9, floors: 3, doorX: 0 });
  }
  for (const zc of [-55, -61, -67]) {
    const empty = zc === -61;
    P.facade(frame(3.5, zc, -Math.PI / 2), { doorX: -1.9, curtains: !empty, door: empty ? { id: 'okafor' } : {} });
  }
  for (const zc of [-36, -43, -50, -57, -64]) P.facade(frame(27.5, zc, -Math.PI / 2), { w: 7, h: 9.4, floors: 3, doorX: 0 });
  return kit;
}

function fakeIo(log = []) {
  const sound = new Proxy({}, { get: (_, k) => () => log.push(`sound:${String(k)}`) });
  return {
    log,
    sound,
    say: (text, speaker = '') => {
      assert.equal(typeof text, 'string');
      log.push(`say:${speaker}:${text}`);
    },
    talk: (who, opts) => log.push(`talk:${who}:${opts?.place}`),
    rng: Math.random,
  };
}

const run = (doors, seconds, player) => {
  for (let t = 0; t < seconds; t += 0.05) {
    doors.update(0.05, player);
    assertPoolExclusive(doors);
  }
};

function assertPoolExclusive(doors) {
  const { state, pool } = doors.debug;
  const owners = new Map();
  state.forEach((s, i) => {
    if (s.slot < 0) return;
    assert.ok(!owners.has(s.slot), `slot ${s.slot} shared by doors ${owners.get(s.slot)} and ${i}`);
    owners.set(s.slot, i);
    assert.equal(pool[s.slot].owner, i);
  });
  // A door that is not shut always has its reveal.
  state.forEach((s, i) => {
    if (s.angle > 0.001 && i !== doors.debug.state.findIndex(() => false)) {
      if (s.kind !== 'home') assert.ok(s.slot >= 0, `door ${i} (${s.kind}) open with no reveal`);
    }
  });
}

// Corners of the leaf in the door's own frame.
function leafBox(doors, kit, i) {
  const m = new THREE.Matrix4();
  doors.debug.leaves.getMatrixAt(i, m);
  const inv = doors.debug.frames[i].clone().invert();
  const box = new THREE.Box3().setFromBufferAttribute(doors.debug.leaves.geometry.attributes.position);
  const out = new THREE.Box3();
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    out.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(m).applyMatrix4(inv));
  }
  return out;
}

test('the plan: a mix on the home street, neighbours differ, one hallway, seeds differ', () => {
  const kit = cityKit();
  const doors = kit.doors;
  for (let seed = 1; seed < 40; seed++) {
    const { kinds, hallway } = planDoors(doors, { day: 1 + (seed % 5), seed });
    assert.equal(kinds.filter((k) => k === 'hallway').length, 1);
    assert.equal(kinds[hallway], 'hallway');
    assert.ok(kinds.filter((k) => k === 'eyes').length <= 3);
    const home = kinds.filter((_, i) => isHomeStreet(doors[i]));
    assert.equal(home.length, 8);
    assert.ok(new Set(home).size >= 6, `home street mix: ${home}`);
    assert.ok(home.includes('locked') && home.includes('paint'));
    doors.forEach((a, i) => {
      if (a.id === 'okafor') assert.equal(kinds[i], 'empty');
      if (a.id === 'home') assert.equal(kinds[i], 'home');
      doors.forEach((b, j) => {
        if (j > i && Math.hypot(a.x - b.x, a.z - b.z) < 7.5) assert.notEqual(kinds[i], kinds[j], `neighbours ${i} ${j}`);
      });
    });
  }
  const a = planDoors(doors, { day: 1, seed: 1 }).kinds.join();
  const b = planDoors(doors, { day: 1, seed: 2 }).kinds.join();
  const c = planDoors(doors, { day: 2, seed: 1 }).kinds.join();
  assert.notEqual(a, b);
  assert.notEqual(a, c);
  assert.equal(a, planDoors(doors, { day: 1, seed: 1 }).kinds.join());
});

test('captions: at least 5 a kind, short, never twice running', () => {
  for (const key of ['LOCKED', 'NOBODY', 'PAINT', 'BRICK', 'NOTHING', 'ANOTHER', 'ANOTHER_DEEPER', 'ANOTHER_LAST', 'HALLWAY', 'HALLWAY_AFTER', 'CHAIR', 'EYES', 'EMPTY', 'ANSWERS', 'KNOCK_AGAIN', 'WELLNESS']) {
    const list = TEXT[key];
    assert.ok(list.length >= 5, key);
    for (const item of list) {
      const lines = typeof item === 'string' ? [item] : item.text ? [item.text] : item.lines;
      for (const l of lines) assert.ok(l.length > 0 && l.length < 90, `${key}: ${l}`);
    }
  }
  const next = makeCycler(['a', 'b', 'c']);
  let last = '';
  for (let i = 0; i < 60; i++) {
    const v = next();
    assert.notEqual(v, last);
    last = v;
  }
});

test('every door can be used 5 times in any order, and they all end shut', () => {
  for (const seed of [3, 11, 99]) {
    const kit = cityKit();
    const io = fakeIo();
    let r = seed;
    const rng = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
    const doors = createCityDoors(kit, { io, rng, extra: [{ id: 'wellness', pos: new THREE.Vector3(-4, 1.2, -66) }] });
    doors.reset({ day: 1, seed });
    assert.equal(doors.spots.length, kit.doors.length); // every door but home, plus the wellness doors
    for (const s of doors.spots) {
      assert.ok(s.pos instanceof THREE.Vector3);
      assert.equal(typeof s.use, 'function');
    }
    const order = [];
    for (let k = 0; k < 5; k++) doors.spots.forEach((_, i) => order.push(i));
    order.sort(() => rng() - 0.5);
    for (const i of order) {
      const spot = doors.spots[i];
      const label = typeof spot.label === 'function' ? spot.label() : spot.label;
      assert.equal(typeof label, 'string');
      spot.use();
      // Stand at the door, looking away and then at it, for a moment.
      const p = spot.pos;
      run(doors, 0.6, { x: p.x, z: p.z, yaw: rng() * 6.28 });
    }
    // Everyone walks off: every door shuts itself.
    run(doors, 70, { x: 500, z: 500, yaw: 0 });
    doors.debug.state.forEach((s, i) => {
      assert.equal(s.angle, 0, `door ${i} (${s.kind}) still open`);
      assert.equal(s.slot, -1);
    });
    assert.ok(io.log.some((l) => l.startsWith('say:')));
    doors.dispose();
  }
});

test('opening every kind in turn, close by', () => {
  const kit = cityKit();
  const io = fakeIo();
  const doors = createCityDoors(kit, { io, rng: () => 0.5 });
  doors.reset({ day: 2, seed: 7 });
  const { state } = doors.debug;
  const seen = new Set();
  doors.spots.forEach((spot, k) => {
    const i = kit.doors.findIndex((d, j) => spot.id === (d.id ? `door:${d.id}` : `door:${j}`));
    const before = state[i].kind;
    spot.use();
    run(doors, 3, { x: spot.pos.x, z: spot.pos.z + 0.01, yaw: 0 });
    if (['brick', 'nothing', 'another', 'hallway', 'chair', 'empty'].includes(before)) assert.ok(state[i].angle > 1.3, `${before} opened`);
    spot.use(); // the next door, or shut it
    run(doors, 3, { x: spot.pos.x, z: spot.pos.z + 0.01, yaw: 0 });
    seen.add(before);
    run(doors, 30, { x: 500, z: 500, yaw: 0 });
    assert.equal(state[i].angle, 0, `${before} did not shut`);
  });
  for (const k of ['locked', 'paint', 'brick', 'nothing', 'another', 'hallway', 'chair', 'answers', 'eyes', 'empty']) assert.ok(seen.has(k), k);
  // The hallway door is paint once it has shut.
  assert.ok(!state.some((s) => s.kind === 'hallway'));
  assert.ok(io.log.some((l) => l.startsWith(`say:${TEXT.ANSWERS_SPEAKER}:`)));
});

test('leaves: a shut leaf lies in its opening, an open one inside the recess', () => {
  const kit = cityKit();
  const doors = createCityDoors(kit, { io: fakeIo(), rng: () => 0.3 });
  doors.reset({ day: 1, seed: 5 });
  const eps = 1e-6;
  kit.doors.forEach((d, i) => {
    if (doors.debug.state[i].kind === 'paint') return;
    const b = leafBox(doors, kit, i);
    assert.ok(b.min.x >= -DOOR.w / 2 - eps && b.max.x <= DOOR.w / 2 + eps, `shut x ${i}`);
    assert.ok(b.min.y >= d.y - eps && b.max.y <= d.y + DOOR.h + eps, `shut y ${i}`);
    assert.ok(b.min.z >= -0.12 && b.max.z <= 0, `shut z ${i}: ${b.min.z} ${b.max.z}`);
  });
  doors.openHome(1);
  const h = kit.doors.findIndex((d) => d.id === 'home');
  const b = leafBox(doors, kit, h);
  assert.ok(b.min.x >= -DOOR.w / 2 - eps && b.max.x <= DOOR.w / 2 + eps);
  assert.ok(b.min.z >= -(DOOR.depth - 0.02) && b.max.z <= 0, `open z ${b.min.z} ${b.max.z}`);
  // A painted door has no leaf to see.
  const p = doors.debug.state.findIndex((s) => s.kind === 'paint');
  const m = new THREE.Matrix4();
  doors.debug.leaves.getMatrixAt(p, m);
  assert.equal(new THREE.Vector3().setFromMatrixScale(m).length(), 0);
  doors.dispose();
});

test('never more than three doors open at once', () => {
  const kit = cityKit();
  const doors = createCityDoors(kit, { io: fakeIo(), rng: () => 0.1 });
  doors.reset({ day: 3, seed: 21 });
  const near = { x: 0, z: -12, yaw: 0 };
  for (const s of doors.spots) s.use();
  run(doors, 1, near);
  assert.ok(doors.debug.state.filter((s) => s.angle > 0).length <= 3);
  doors.dispose();
});

test('a door that watches opens a crack while you look away, and shuts when you look', () => {
  const kit = cityKit();
  const doors = createCityDoors(kit, { io: fakeIo(), rng: () => 0.4 });
  doors.reset({ day: 1, seed: 8 });
  const i = doors.debug.state.findIndex((s) => s.kind === 'eyes');
  assert.ok(i >= 0);
  const d = kit.doors[i];
  const out = new THREE.Vector3(Math.sin(d.rotY), 0, Math.cos(d.rotY)); // the way the front faces
  const at = { x: d.x + out.x * 2, z: d.z + out.z * 2 };
  // Facing the way the front faces is facing away from the door. yaw 0 faces -Z.
  const away = Math.atan2(-out.x, -out.z);
  run(doors, 3, { ...at, yaw: away });
  assert.ok(doors.debug.state[i].angle > 0.1, 'cracked open');
  run(doors, 1, { ...at, yaw: away + Math.PI });
  assert.equal(doors.debug.state[i].angle, 0, 'shut when looked at');
  doors.dispose();
});

test('the black box behind a door that opens onto nothing is not level with the recess lining', () => {
  const kit = cityKit();
  const doors = createCityDoors(kit, { io: fakeIo() });
  const box = doors.debug.pool[0].group.children.find((c) => c.isMesh && c.material.side === THREE.BackSide);
  assert.ok(box, 'the nothing box');
  const bottom = box.position.y - box.scale.y / 2;
  // The kit's dark floor lining is 5 mm above the sill; coplanar faces flicker.
  assert.ok(Math.abs(bottom - 0.005) > 0.002, `bottom at ${bottom}`);
});
