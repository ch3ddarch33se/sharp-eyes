import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCityKit, DOOR } from '../src/scenes/props/cityKit.js';
import { createCityDoors } from '../src/scenes/props/cityDoors.js';
import { planDoors, makeCycler, isHomeStreet, createStory, knockStory, sceneById, storyAtRest, beatViews } from '../src/game/doorPlan.js';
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
    // Exactly one nest of doors, on the home street.
    assert.equal(kinds.filter((k) => k === 'another').length, 1);
    assert.ok(isHomeStreet(doors[planDoors(doors, { day: 1 + (seed % 5), seed }).nested]));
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
  for (const key of ['PAINT', 'BRICK', 'BRICK_WET', 'NOTHING', 'HALLWAY', 'HALLWAY_AFTER', 'CHAIR', 'EMPTY', 'EMPTY_AFTER', 'LEAVING', 'WELLNESS']) {
    const list = TEXT[key];
    assert.ok(list.length >= 5, key);
    for (const l of list) assert.ok(l.length > 0 && l.length < 90, `${key}: ${l}`);
  }
  for (const l of [...TEXT.NESTED.open, TEXT.NESTED.first, TEXT.NESTED.tooLow, TEXT.NESTED.shut, ...TEXT.PEST, TEXT.LEFT]) assert.ok(l.length > 0 && l.length < 90, l);
  assert.equal(TEXT.NESTED.open.length, 6);
  const next = makeCycler(['a', 'b', 'c']);
  let last = '';
  for (let i = 0; i < 60; i++) {
    const v = next();
    assert.notEqual(v, last);
    last = v;
  }
});

// What a beat lets the player learn, checked against the rules every scene must keep.
test('scenes: 3 to 6 beats, short lines, and a later beat never takes back an earlier one', () => {
  assert.ok(TEXT.SCENES.length >= 30, `${TEXT.SCENES.length} scenes`);
  const ids = new Set();
  const LOCKS = ['', 'chain', 'barred'];
  for (const sc of [...TEXT.SCENES, TEXT.CHAINED, TEXT.NIGHT]) {
    assert.ok(!ids.has(sc.id), `two scenes called ${sc.id}`);
    ids.add(sc.id);
    assert.ok(['knock', 'open', 'eyes'].includes(sc.door), sc.id);
    assert.ok(sc.beats.length >= 3 && sc.beats.length <= 6, `${sc.id}: ${sc.beats.length} beats`);
    let who = '';
    let lock = '';
    let dark = false;
    sc.beats.forEach((b, k) => {
      const see = beatViews(b);
      const where = `${sc.id} beat ${k + 1}`;
      for (const l of [b.say, ...[].concat(b.speak || [])].filter(Boolean)) assert.ok(l.length < 90, `${where}: ${l}`);
      assert.ok(b.say || b.speak, `${where} says nothing`);
      for (const v of see) assert.ok(['crack', 'eye', 'chain', 'hand', 'light', 'shadow', 'flap'].includes(v), `${where}: ${v}`);
      if (b.who) {
        assert.ok(!who || who === b.who, `${where}: was ${who}, now ${b.who}`);
        who = b.who;
      }
      if (who === 'none') assert.ok(!b.speak && !see.has('crack') && !see.has('flap'), `${where}: nobody home, yet somebody there`);
      if (dark) assert.ok(!see.has('light') && !see.has('shadow'), `${where}: the light came back`);
      if (b.light === 'off') dark = true;
      if (lock === 'barred') assert.ok(!see.has('crack'), `${where}: barred, yet it opens`);
      if (lock === 'chain' && see.has('crack')) assert.ok(see.has('chain'), `${where}: the chain came off`);
      if (b.lock) {
        assert.ok(LOCKS.indexOf(b.lock) > LOCKS.indexOf(lock), `${where}: lock goes ${lock} -> ${b.lock}`);
        lock = b.lock;
      }
      if (see.has('chain') && LOCKS.indexOf(lock) < 1) lock = 'chain';
    });
    const rest = sc.beats[sc.beats.length - 1];
    assert.ok(!beatViews(rest).has('crack') && !rest.talk, `${sc.id}: the last beat must be a resting state`);
  }
  // Somebody who only answers with the slogan, the eye colour, the child, the party, the Centre,
  // your own knock from the other side.
  for (const id of ['slogan', 'eyecolour', 'child', 'party', 'centre', 'echo']) assert.ok(sceneById(id), id);
});

const words = (b) => [...[].concat(b.speak || []), b.say || ''].join(' ');

// The door's story, knocked on ten times, at all hours: what it has shown only ever grows.
function knockTen(id, minutes, day = 3) {
  const story = createStory(id, 2);
  const seen = [];
  let prev = { who: '', lock: '', light: '' };
  for (let k = 0; k < 10; k++) {
    const { beat, see } = knockStory(story, { minutes, day });
    const f = { ...story.facts };
    if (prev.who) assert.equal(f.who, prev.who, `${id} at ${minutes}: who changed`);
    assert.ok(['', 'chain', 'barred'].indexOf(f.lock) >= ['', 'chain', 'barred'].indexOf(prev.lock), `${id}: unlocked again`);
    if (prev.light === 'off') {
      assert.equal(f.light, 'off', `${id}: light back on`);
      assert.ok(!see.has('light') && !see.has('shadow'), `${id}: shows a light that went out`);
    }
    if (f.lock === 'barred' || f.who === 'none') assert.ok(!see.has('crack'), `${id}: opens when it cannot`);
    if (f.lock && see.has('crack')) assert.ok(see.has('chain'), `${id}: opens without its chain`);
    seen.push(words(beat));
    prev = f;
  }
  return { story, seen };
}

test('the same door knocked ten times never contradicts itself, and comes to rest', () => {
  for (const sc of [...TEXT.SCENES, TEXT.CHAINED]) {
    for (const minutes of [10 * 60, 15 * 60, 8 * 60, 23 * 60]) {
      const { story, seen } = knockTen(sc.id, minutes);
      if (minutes === 15 * 60) {
        assert.ok(storyAtRest(story), `${sc.id} never came to rest`);
        // Resting: the last knocks all say the same thing.
        assert.equal(seen[9], seen[8], `${sc.id} at rest still changing`);
        assert.equal(seen[0], words(sc.beats[0]));
      }
    }
  }
});

test('the hour matters: out on a weekday morning, asleep after ten, in in the afternoon', () => {
  const home = TEXT.SCENES.find((sc) => sc.home && !sc.stays);
  const morning = createStory(home.id, 1);
  const a = knockStory(morning, { minutes: 8 * 60, day: 1 }); // a Monday
  assert.ok(TEXT.LEAVING.includes(a.beat.say));
  assert.equal(knockStory(morning, { minutes: 8 * 60 + 5, day: 1 }).beat.say, TEXT.LEFT);
  assert.equal(morning.beat, 0, 'the scene has not started');
  // On a Saturday morning they are in.
  const sat = createStory(home.id, 1);
  assert.equal(knockStory(sat, { minutes: 8 * 60, day: 6 }).from, 'day');
  // Gone for the day is gone for the day: still out long after the hour for leaving, whatever
  // was said first; back once school is done.
  for (const at of [9 * 60 + 30, 11 * 60, 14 * 60]) assert.equal(knockStory(morning, { minutes: at, day: 1 }).beat.say, TEXT.LEFT, `${at}`);
  // But somebody nobody has seen leave may be in at eleven.
  assert.equal(knockStory(createStory(home.id, 1), { minutes: 11 * 60, day: 1 }).from, 'day');
  // In the afternoon the scene plays.
  assert.equal(knockStory(morning, { minutes: 15 * 60, day: 1 }).from, 'day');
  // After ten, nobody answers, and the lights go out one after another.
  const night = createStory(home.id, 1);
  const n1 = knockStory(night, { minutes: 22 * 60 + 30, day: 1 });
  assert.equal(n1.from, 'night');
  assert.equal(n1.beat.light, 'off');
  assert.equal(night.facts.light, 'off');
  for (let k = 0; k < 4; k++) assert.ok(!knockStory(night, { minutes: 23 * 60, day: 1 }).see.has('light'));
  // Past midnight (the clock runs on past 1440 until you sleep) it is still night.
  assert.equal(knockStory(createStory(home.id), { minutes: 1440 + 60, day: 1 }).from, 'night');
  // An oddity does not keep hours.
  assert.equal(knockStory(createStory('echo'), { minutes: 23 * 60, day: 1 }).from, 'day');
});

test('every door can be used 5 times in any order, and they all end shut', () => {
  for (const seed of [3, 11, 99]) {
    const kit = cityKit();
    const io = fakeIo();
    let r = seed;
    const rng = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
    const doors = createCityDoors(kit, { io, rng, extra: [{ id: 'wellness', pos: new THREE.Vector3(-4, 1.2, -66) }] });
    doors.reset({ day: 1, seed });
    assert.equal(doors.spots.length, kit.doors.length + 1); // every door but home, the low nest doors, the wellness doors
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
      if (s.kind === 'another') return; // the nest stays as far open as you got, all day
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
    if (i < 0) return; // the low nest doors
    const before = state[i].kind;
    spot.use();
    run(doors, 3, { x: spot.pos.x, z: spot.pos.z + 0.01, yaw: 0 });
    if (['brick', 'nothing', 'another', 'hallway', 'chair', 'empty'].includes(before)) assert.ok(state[i].angle > 1.3, `${before} opened`);
    spot.use(); // the next door, or shut it
    run(doors, 3, { x: spot.pos.x, z: spot.pos.z + 0.01, yaw: 0 });
    seen.add(before);
    run(doors, 30, { x: 500, z: 500, yaw: 0 });
    if (before === 'another') assert.ok(state[i].angle > 1.5, 'the nest stays open');
    else assert.equal(state[i].angle, 0, `${before} did not shut`);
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

test('never more than three doors open at once, besides the nest', () => {
  const kit = cityKit();
  const doors = createCityDoors(kit, { io: fakeIo(), rng: () => 0.1 });
  doors.reset({ day: 3, seed: 21 });
  const near = { x: 0, z: -12, yaw: 0 };
  for (const s of doors.spots) s.use();
  run(doors, 1, near);
  assert.ok(doors.debug.state.filter((s) => s.angle > 0 && s.kind !== 'another').length <= 3);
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

// Stand at door i (in the street, facing it).
function standAt(kit, i, back = 1.2) {
  const d = kit.doors[i];
  const out = new THREE.Vector3(Math.sin(d.rotY), 0, Math.cos(d.rotY));
  return { x: d.x + out.x * back, z: d.z + out.z * back, yaw: Math.atan2(out.x, out.z) };
}

test('in the city: every scene door knocked ten times shows only what its story allows', () => {
  const kit = cityKit();
  const io = fakeIo();
  const doors = createCityDoors(kit, { io, rng: () => 0.5 });
  doors.reset({ day: 2, seed: 13, minutes: 15 * 60 });
  const { state, pool } = doors.debug;
  const sceneDoors = state.map((s, i) => i).filter((i) => state[i].story.scene && state[i].kind !== 'eyes');
  assert.ok(sceneDoors.length >= 4);
  for (const i of sceneDoors) {
    const at = standAt(kit, i);
    for (let k = 0; k < 10; k++) {
      doors.debug.use(i);
      for (let t = 0; t < 12; t += 0.05) {
        doors.update(0.05, at);
        const s = state[i];
        const p = pool[s.slot];
        if (!p) continue;
        if (s.story.facts.light === 'off' && t > 3) // it shows, then goes out
          assert.ok(!p.views.light.visible && !p.views.shadow.visible, `door ${i}: a light that went out`);
        if (s.story.facts.lock === 'barred') assert.ok(s.angle === 0, `door ${i}: barred, yet open`);
      }
      assert.ok(!state[i].busy, `door ${i} stuck busy`);
    }
    assert.ok(storyAtRest(state[i].story), `door ${i} (${state[i].story.scene}) not at rest`);
    assert.equal(doors.debug.label(i), TEXT.LABELS.knockAgain);
  }
  doors.dispose();
});

test('the nest of doors: seven deep, the fourth on only for somebody crawling, the seventh ends the game', () => {
  const kit = cityKit();
  const io = fakeIo();
  const endings = [];
  io.ending = (id) => endings.push(id);
  const doors = createCityDoors(kit, { io, rng: () => 0.5 });
  doors.reset({ day: 1, seed: 4 });
  const { state, pool, nestSpot } = doors.debug;
  const i = doors.debug.plan.nested;
  assert.ok(i >= 0 && state[i].kind === 'another');
  assert.ok(nestSpot.low, 'the low doors are only offered to somebody crawling');
  assert.ok(nestSpot.pos.y < 1, 'down by the floor');
  const spot = doors.spots.find((s) => s.id === `door:${kit.doors[i].id || i}`);
  const at = standAt(kit, i);
  spot.use(); // the front door
  run(doors, 2, at);
  assert.ok(state[i].angle > 1.5);
  assert.equal(pool[state[i].slot], pool[0], 'the nest has its own reveal');
  // Standing: two inner doors open, the next is too low.
  for (let k = 0; k < 2; k++) {
    assert.equal(spot.label(), TEXT.LABELS.next);
    spot.use();
    run(doors, 2, at);
  }
  assert.equal(state[i].step, 2);
  assert.equal(spot.label(), TEXT.LABELS.tooLow);
  spot.use();
  run(doors, 2, at);
  assert.equal(state[i].step, 2, 'standing up cannot reach the fourth');
  assert.ok(io.log.includes(`say::${TEXT.NESTED.tooLow}`));
  // Crawling: the rest, one at a time, each line different.
  for (let k = 2; k < 6; k++) {
    assert.ok(nestSpot.enabled());
    assert.equal(nestSpot.label(), TEXT.LABELS.next);
    nestSpot.use();
    run(doors, 2, at);
    assert.equal(state[i].step, k + 1);
  }
  assert.deepEqual(endings, [], 'not until it has opened');
  run(doors, 4, at);
  assert.deepEqual(endings, ['doors']);
  for (const l of TEXT.NESTED.open) assert.ok(io.log.includes(`say::${l}`), l);
  // Every inner door swung toward you, and they stay that way when you walk off.
  run(doors, 60, { x: 500, z: 500, yaw: 0 });
  assert.ok(state[i].angle > 1.5);
  for (const q of pool[0].inner) assert.ok(q.rotation.y < -1, 'inner door open');
  assert.equal(nestSpot.label(), '');
  // Each inner door is smaller than the one before.
  for (let k = 1; k < pool[0].inner.length; k++) {
    const a = new THREE.Box3().setFromObject(pool[0].inner[k - 1].clone().rotateY(1));
    const b = new THREE.Box3().setFromObject(pool[0].inner[k].clone().rotateY(1));
    assert.ok(b.max.y < a.max.y);
  }
  doors.dispose();
});

test('doors remember: a secret bricks the house up, asking too often gets a chain, the Centre empties it', () => {
  const kit = cityKit();
  const doors = createCityDoors(kit, { io: fakeIo(), rng: () => 0.5 });
  doors.reset({ day: 2, seed: 9, minutes: 15 * 60 });
  const { state } = doors.debug;
  const knockable = state.map((s, i) => i).filter((i) => state[i].story.scene && state[i].kind !== 'eyes' && !isHomeStreet(kit.doors[i]));
  assert.ok(knockable.length >= 3);
  const [a, b, c] = knockable;
  state[a].story.marks.push('secret');
  state[b].story.marks.push('centre');
  for (let k = 0; k < 8; k++) {
    doors.debug.use(c);
    run(doors, 10, standAt(kit, c));
  }
  assert.ok(state[c].story.marks.includes('pest'));
  const memory = doors.remember();
  assert.equal(memory.day, 2);
  assert.ok(JSON.parse(JSON.stringify(memory)).doors, 'plain data');
  doors.reset({ day: 3, seed: 10 });
  assert.equal(state[a].kind, 'brick');
  assert.ok(state[a].wet);
  assert.equal(state[b].kind, 'empty');
  assert.equal(state[c].story.scene, 'chained');
  // Bricks stay, and so does an empty house: the day after that, and after a day away.
  const later = doors.remember();
  for (const day of [4, 6]) {
    const d3 = createCityDoors(kit, { io: fakeIo(), rng: () => 0.5 });
    d3.reset({ day, seed: 20 + day, memory: later });
    assert.equal(d3.debug.state[a].kind, 'brick', `day ${day}`);
    assert.ok(!d3.debug.state[a].wet, 'the mortar has dried');
    assert.equal(d3.debug.state[b].kind, 'empty', `day ${day}`);
    assert.ok(d3.emptied().includes(a), 'and who lived there is still gone');
    assert.ok(d3.emptied().includes(b));
    const again = d3.remember();
    d3.reset({ day: day + 1, seed: 40, memory: again });
    assert.equal(d3.debug.state[a].kind, 'brick', `and on day ${day + 1}`);
    assert.equal(d3.debug.state[b].kind, 'empty');
    d3.dispose();
  }
  // The same day again keeps them.
  doors.reset({ day: 3, seed: 11 });
  assert.equal(state[a].kind, 'brick');
  // A day later, or a new game, they have moved on.
  doors.reset({ day: 1, seed: 10 });
  assert.notEqual(state[c].story.scene, 'chained');
  // Handed back explicitly, as saved data.
  doors.reset({ day: 3, seed: 10, memory });
  assert.equal(state[c].story.scene, 'chained');
  // The bricked-up door says so when tried.
  const io2 = fakeIo();
  const d2 = createCityDoors(kit, { io: io2, rng: () => 0.5 });
  d2.reset({ day: 3, seed: 10, memory });
  d2.debug.use(a);
  assert.ok(TEXT.BRICK_WET.some((l) => io2.log.includes(`say::${l}`)));
  d2.dispose();
  doors.dispose();
});

test('knocking like a pest: six doors in a minute gets you noticed, once', () => {
  const kit = cityKit();
  const io = fakeIo();
  const suspects = [];
  io.suspect = (n, why) => suspects.push([n, why]);
  const doors = createCityDoors(kit, { io, rng: () => 0.5 });
  doors.reset({ day: 2, seed: 5, minutes: 15 * 60 });
  const { state } = doors.debug;
  const list = state.map((s, i) => i).filter((i) => state[i].story.scene).slice(0, 7);
  assert.ok(list.length >= 6);
  for (const i of list) {
    doors.debug.use(i);
    run(doors, 6, standAt(kit, i));
  }
  assert.deepEqual(suspects, [[6, 'knocking']]);
  run(doors, 5, { x: 0, z: 0, yaw: 0 });
  assert.ok(TEXT.PEST.some((l) => io.log.includes(`say::${l}`)));
  doors.dispose();
});

test('a gone house stands empty; the plan is the same for the same seed and memory', () => {
  const kit = cityKit();
  const p = (o) => planDoors(kit.doors, { day: 4, seed: 77, ...o });
  const a = p({});
  assert.equal(JSON.stringify(a), JSON.stringify(p({})));
  const i = a.kinds.findIndex((k, j) => k === 'locked' && !isHomeStreet(kit.doors[j]));
  assert.equal(p({ gone: [String(i)] }).kinds[i], 'empty');
  const past = { [String(i)]: { marks: ['pest'] } };
  assert.equal(JSON.stringify(p({ past })), JSON.stringify(p({ past })));
  assert.equal(p({ past }).scenes[i], 'chained');
  // Every door you can knock on has a scene; nothing else does.
  a.kinds.forEach((k, j) => assert.equal(!!a.scenes[j], ['locked', 'answers', 'eyes'].includes(k), `${k} ${a.scenes[j]}`));
});
