import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHome } from '../src/scenes/home.js';
import { buildHome } from '../src/scenes/props/homeSet.js';
import { HOME_LINES, HOME_REMINDERS } from '../src/data/home.js';

// A stand-in for everything the scene is handed.
function fakeCtx() {
  const camera = new THREE.PerspectiveCamera(70, 1.6, 0.05, 60);
  camera.rotation.order = 'YXZ';
  const controls = {
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    eye: 1.6,
    canMove: true,
    frozen: false,
    speed: 3,
    minPitch: -1.35,
    setPose({ x = this.x, z = this.z, yaw = this.yaw, pitch = this.pitch } = {}) {
      this.x = x;
      this.z = z;
      this.yaw = yaw;
      this.pitch = pitch;
      camera.position.set(this.x, this.eye, this.z);
      camera.rotation.set(this.pitch, this.yaw, 0);
      camera.updateMatrixWorld(true);
    },
  };
  const log = { captions: [], prompts: [], fades: [], objectives: [], opened: [], sounds: [] };
  const hud = {
    setPrompt: (t) => log.prompts.push(t),
    setObjective: (t) => log.objectives.push(t),
    setFade: (c, a) => log.fades.push(a),
    resetWalkUi() {},
    setBandVisible() {},
  };
  const captions = {
    caption: (c) => log.captions.push(c.text),
    clear() {},
    update() {},
    blocking: false,
  };
  const reader = {
    item: null,
    get isOpen() {
      return this.item !== null;
    },
    open(item) {
      this.item = item;
      log.opened.push(item);
    },
    close() {
      const was = this.item;
      this.item = null;
      if (was && was.onClose) was.onClose();
    },
  };
  const sound = new Proxy({}, { get: (t, k) => () => log.sounds.push(k) });
  return { ctx: { view: { camera }, controls, hud, captions, reader, sound, settings: {} }, controls, log, camera };
}

// Run the scene until nothing is playing.
function settle(home, secs = 4) {
  for (let t = 0; t < secs; t += 1 / 30) home.update(1 / 30);
}

function lookAt(controls, p) {
  const dx = p.x - controls.x;
  const dz = p.z - controls.z;
  const pitch = Math.max(-1.25, Math.min(1.35, Math.atan2(p.y - controls.eye, Math.hypot(dx, dz))));
  controls.setPose({ yaw: Math.atan2(-dx, -dz), pitch });
}

test('the flat builds in Node with few draw calls', () => {
  const { ctx } = fakeCtx();
  const home = createHome(ctx);
  let calls = 0;
  home.scene.traverse((o) => {
    if (o.isMesh) calls += 1;
  });
  assert.ok(calls > 5 && calls < 35, `draw calls: ${calls}`);
  const set = buildHome();
  assert.ok(set.walkable.length && set.colliders.length);
  set.dispose();
});

test('waking up plays by itself, emits once, and gives control back', () => {
  const { ctx, controls, log } = fakeCtx();
  const home = createHome(ctx);
  let awake = 0;
  home.on('awake', () => awake++);
  home.start({ mode: 'wake', day: 1, bill: null });
  assert.equal(controls.frozen, true);
  assert.ok(controls.eye < 1, 'lying down');
  assert.ok(controls.pitch > 1, 'looking at the ceiling');
  home.update(0.1);
  settle(home, 3);
  assert.equal(awake, 1);
  assert.equal(controls.frozen, false);
  assert.equal(controls.canMove, true);
  assert.equal(controls.eye, 1.6);
  assert.equal(log.fades.at(-1), 0);
  assert.ok(log.objectives.includes(log.objectives.find((o) => o)), 'day 1 shows the helper line');
});

test('a key skips the wake-up at once, emits once', () => {
  const { ctx, controls } = fakeCtx();
  const home = createHome(ctx);
  let awake = 0;
  home.on('awake', () => awake++);
  home.start({ mode: 'wake', day: 2 });
  home.update(0.2);
  assert.equal(home.interact(), true);
  settle(home, 3);
  assert.equal(awake, 1);
  assert.equal(controls.frozen, false);
  assert.equal(controls.eye, 1.6);
});

test('the helper line greets every new player on the first morning, and nobody after that', () => {
  const { ctx, log } = fakeCtx();
  const home = createHome(ctx);
  home.start({ mode: 'wake', day: 1 });
  home.start({ mode: 'wake', day: 1 }); // the next classmate presses START
  assert.equal(log.objectives.filter((o) => o).length, 2);
  home.start({ mode: 'wake', day: 2 });
  home.start({ mode: 'home', day: 1 });
  assert.equal(log.objectives.filter((o) => o).length, 2);
});

test('leave and sleep each emit once and leave nothing stuck', () => {
  const { ctx, controls } = fakeCtx();
  const home = createHome(ctx);
  let left = 0;
  let slept = 0;
  home.on('leave', () => left++);
  home.on('sleep', () => slept++);
  home.start({ mode: 'home', day: 1, bill: { line: 'X', note: 'y' }, walked: true });
  assert.equal(home.use('frontDoor'), true);
  assert.equal(home.use('frontDoor'), false, 'not twice while the door swings');
  settle(home, 2);
  assert.equal(left, 1);
  assert.equal(controls.canMove, true);
  home.start({ mode: 'home', day: 1 });
  assert.equal(home.use('bed'), true);
  settle(home, 3);
  assert.equal(slept, 1);
  assert.equal(controls.canMove, true);
  assert.equal(controls.frozen, false);
  assert.equal(controls.eye, 1.6);
});

test('sleep is allowed at once, before any walk', () => {
  const { ctx } = fakeCtx();
  const home = createHome(ctx);
  let slept = 0;
  home.on('sleep', () => slept++);
  home.start({ mode: 'wake', day: 1 });
  home.interact();
  assert.equal(home.use('bed'), true);
  settle(home, 3);
  assert.equal(slept, 1);
});

// Flood fill of where the player can stand, in 0.1 m steps, with the scene's own walls.
function reachable(home, from) {
  const step = 0.1;
  const key = (x, z) => `${Math.round(x / step)},${Math.round(z / step)}`;
  const seen = new Map([[key(from.x, from.z), from]]);
  const todo = [from];
  while (todo.length) {
    const p = todo.pop();
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const n = { x: p.x + dx, z: p.z + dz };
      const k = key(n.x, n.z);
      if (seen.has(k)) continue;
      const c = home.constrain(n.x, n.z, p.x, p.z);
      if (Math.abs(c.x - n.x) > 1e-6 || Math.abs(c.z - n.z) > 1e-6) continue;
      seen.set(k, n);
      todo.push(n);
    }
  }
  return [...seen.values()];
}

test('every thing can be reached on foot and picked by looking at it', () => {
  const { ctx, controls } = fakeCtx();
  const home = createHome(ctx);
  home.start({ mode: 'home', day: 1 });
  const spots = reachable(home, { x: controls.x, z: controls.z });
  const set = home.set;
  // The bed, where you wake, is in the same space as the front door.
  const stand = set.anchors.stand;
  assert.ok(spots.some((s) => Math.hypot(s.x - stand.x, s.z - stand.z) < 0.15), 'bedside reachable');
  for (const id of home.thingIds) {
    const t = home.things[id];
    const near = spots
      .map((s) => ({ s, d: Math.hypot(s.x - t.pos.x, 1.6 - t.pos.y, s.z - t.pos.z) }))
      .filter((o) => o.d < t.radius)
      .sort((a, b) => a.d - b.d);
    assert.ok(near.length, `${id}: no reachable spot`);
    let picked = false;
    for (const { s } of near.slice(0, 40)) {
      controls.setPose({ x: s.x, z: s.z });
      lookAt(controls, t.pos);
      home.update(0);
      if (home.looking === id) {
        picked = true;
        break;
      }
    }
    assert.ok(picked, `${id}: never picked`);
  }
});

test('every thing works ten times in a row, in any order, and never repeats a line', () => {
  const { ctx, controls, log } = fakeCtx();
  const home = createHome(ctx);
  home.start({ mode: 'wake', day: 1, bill: null });
  home.interact();
  const ids = home.thingIds.filter((id) => id !== 'bed' && id !== 'frontDoor');
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const order = [];
  for (const id of ids) for (let i = 0; i < 10; i++) order.push(id);
  for (let i = 0; i < 80; i++) order.push(ids[Math.floor(rnd() * ids.length)]);
  for (const id of order) {
    settle(home, 1.6); // doors finish moving, a peek comes back up
    if (ctx.reader.isOpen) home.interact();
    if (id === 'bill' && home.things.fridge.label() !== 'Open the fridge') home.use('fridge');
    settle(home, 1);
    assert.equal(home.use(id), true, `${id} could not be used`);
    if (ctx.reader.isOpen) home.interact();
  }
  settle(home, 2);
  assert.equal(controls.frozen, false);
  assert.equal(controls.canMove, true);
  assert.equal(controls.eye, 1.6);
  for (let i = 1; i < log.captions.length; i++) {
    assert.notEqual(log.captions[i], log.captions[i - 1], `repeated: ${log.captions[i]}`);
  }
  // Notes on the fridge also take turns.
  const notes = log.opened.map((o) => (o.lines || []).join('|'));
  for (let i = 1; i < notes.length; i++) assert.notEqual(notes[i], notes[i - 1]);
  assert.ok(log.captions.length > 50);
});

test('the bill shows the day when there is one', () => {
  const { ctx, log } = fakeCtx();
  const home = createHome(ctx);
  home.start({ mode: 'home', day: 2, bill: { line: 'CITIZEN 2291', note: 'thank you' }, walked: true });
  home.use('bill');
  const item = log.opened.at(-1);
  assert.equal(item.kind, 'paper');
  assert.ok(item.canvas);
  home.interact();
  assert.ok(HOME_LINES.bill.includes(log.captions.at(-1)));
});

test('the text lists have no line twice running', () => {
  for (const [key, list] of Object.entries(HOME_LINES)) {
    assert.ok(list.length >= 2, key);
    assert.equal(new Set(list).size, list.length, key);
  }
  assert.ok(HOME_REMINDERS.length >= 2);
});

test('rested changes the room quietly', () => {
  const { ctx } = fakeCtx();
  const home = createHome(ctx);
  home.start({ mode: 'wake', day: 3, rested: true });
  const square = home.scene.getObjectByName('home-square');
  assert.equal(square.visible, false);
  home.start({ mode: 'wake', day: 3, rested: false });
  assert.equal(square.visible, true);
});

test('nothing in the other room can be used through the wall', () => {
  const { ctx, controls } = fakeCtx();
  const home = createHome(ctx);
  home.start({ mode: 'home', day: 1 });
  const hits = [];
  for (let x = -3.7; x <= 3.7; x += 0.1) {
    if (Math.abs(x) < 0.5) continue; // the doorway sees both rooms
    for (let z = -1.95; z <= 1.95; z += 0.1) {
      const c = home.constrain(x, z, x, z);
      if (Math.abs(c.x - x) > 1e-6 || Math.abs(c.z - z) > 1e-6) continue;
      for (const id of home.thingIds) {
        const p = home.things[id].pos;
        if (p.x < 0 === x < 0) continue;
        controls.setPose({ x, z });
        lookAt(controls, p);
        home.update(0);
        if (home.looking === id) hits.push(`${id} from ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
  }
  assert.deepEqual(hits.slice(0, 5), []);
});
