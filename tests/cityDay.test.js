import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCity } from '../src/scenes/city.js';
import { createLife, ALLIES_NEEDED } from '../src/game/life.js';
import { seededRandom } from '../src/scenes/props/cityKit.js';

// The whole city, built and run in Node with a stand-in for the screen: how it joins up with
// the clock, the money and the officials (src/main.js does the rest).

function game(seed = 1) {
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 200);
  camera.rotation.order = 'YXZ';
  const vel = { x: 0, z: 0 };
  const controls = {
    x: 0, z: 0, yaw: 0, pitch: 0, eye: 1.6, canMove: true, frozen: false, speed: 3, minPitch: -1.3, moving: false, velocity: vel,
    setPose({ x = this.x, z = this.z, yaw = this.yaw, pitch = this.pitch } = {}) {
      Object.assign(this, { x, z, yaw, pitch });
      camera.position.set(x, this.eye, z);
      camera.rotation.set(pitch, yaw, 0);
      camera.updateMatrixWorld(true);
    },
    stop() { vel.x = 0; vel.z = 0; },
    held: () => false,
  };
  const seen = { prompt: '', band: [], said: [], endings: [], duties: [], talks: [], suspected: 0 };
  const hud = new Proxy(
    { setPrompt: (t) => (seen.prompt = t), setBandLine: (t) => seen.band.push(t), bandWarn: (t) => seen.band.push(t) },
    { get: (t, k) => (k in t ? t[k] : () => {}) },
  );
  const captions = { caption: ({ text }) => seen.said.push(text), update() {}, clear() {}, busy: false, blocking: false };
  const life = createLife({ rng: seededRandom(seed) });
  const ctx = {
    view: { camera, quality: 'low', onQuality() {} },
    controls, hud, captions, life,
    sound: new Proxy({}, { get: () => () => {} }),
    rng: seededRandom(seed + 100),
    read: () => {}, notice: () => {}, placeSeen: () => {}, talking: () => false, busy: () => false,
    reports: () => 0, reported: () => {},
    talkTo: (id, opts) => { seen.talks.push({ id, ...opts }); return true; },
    duty: (what) => seen.duties.push(what),
    ending: (id) => seen.endings.push(id),
    suspect: (n) => { seen.suspected += n; },
    moment: (person) => ({ ...life.moment(), trust: life.trustOf(person), met: life.meet(person) }),
  };
  const city = createCity(ctx);
  const events = [];
  for (const name of ['walk', 'home', 'taken', 'escorted', 'lost']) city.on(name, () => events.push(name));
  const run = (seconds, dt = 1 / 20) => { for (let t = 0; t < seconds; t += dt) city.update(dt); };
  return { city, life, controls, seen, events, run, at: (h, m = 0) => life.pass(h * 60 + m - life.minutes) };
}

test('you come out of school, of work, of the walk and of your own house on free ground', () => {
  const g = game();
  for (const from of ['home', 'walk', 'school', 'work']) {
    g.city.start({ from, day: 1, fresh: from === 'home' });
    assert.ok(g.city.mover.allowed(g.controls.x, g.controls.z), `${from}: (${g.controls.x.toFixed(1)}, ${g.controls.z.toFixed(1)})`);
    // And there is room to walk away from the door.
    const x = g.controls.x - Math.sin(g.controls.yaw) * 1.2;
    const z = g.controls.z - Math.cos(g.controls.yaw) * 1.2;
    assert.ok(g.city.mover.allowed(x, z), `${from}: a step ahead`);
  }
});

test('the light follows the clock: day, dusk, and lamps at night', () => {
  const g = game();
  g.city.start({ from: 'home', day: 1 });
  const look = () => {
    const c = g.city.scene.background;
    return { sky: c.r + c.g + c.b, lamps: g.city.scene.getObjectByName('lampLight').visible, window: g.city.kit.mats.curtain.emissive.r };
  };
  g.at(9);
  g.run(0.5);
  const day = look();
  assert.equal(day.lamps, false);
  assert.equal(day.window, 0);
  g.at(20, 45);
  g.run(0.5);
  const night = look();
  assert.ok(night.sky < day.sky * 0.4, 'dark');
  assert.equal(night.lamps, true);
  assert.ok(night.window > 0.2, 'somebody is at home');
  g.at(23);
  g.run(0.5);
  assert.ok(look().window < night.window * 0.4, 'and after curfew they have gone to bed');
});

test('the door of the walk is shut from eight in the evening', () => {
  const g = game();
  g.city.start({ from: 'home', day: 1 });
  const use = (id) => {
    g.city.items.update(false);
    const it = g.city.things.find((i) => i.id === id);
    it.use();
  };
  g.at(20, 5);
  use('scanner');
  g.run(2);
  assert.match(g.seen.band.join(' '), /CLOSED/);
  assert.deepEqual(g.events, []);
});

test('at four o\'clock they come for you, and it is only to walk you there', () => {
  const g = game(3);
  g.at(16);
  g.city.start({ from: 'home', day: 1 });
  g.controls.setPose({ x: 0, z: -20, yaw: 0, pitch: 0 });
  g.run(2);
  g.city.fetch();
  assert.equal(g.city.life.officials.state, 'coming');
  g.run(120);
  assert.deepEqual(g.events, ['escorted']);
});

test('somebody you were reported by is another matter', () => {
  const g = game(4);
  g.at(10);
  g.city.start({ from: 'home', day: 1 });
  g.controls.setPose({ x: 0, z: -20, yaw: 0, pitch: 0 });
  g.run(1);
  g.city.reported();
  g.run(140);
  assert.deepEqual(g.events, ['taken']);
});

test('five who have noticed, and somebody looks up in the square: only then, and only there', () => {
  const g = game(5);
  g.city.start({ from: 'home', day: 1 });
  const S = { x: 0, z: -50 };
  g.controls.setPose({ ...S, yaw: 0, pitch: 1 });
  g.run(3);
  assert.deepEqual(g.seen.endings, [], 'alone it is only the sky');
  for (let i = 0; i < ALLIES_NEEDED; i++) g.life.ally(`p${i}`);
  g.controls.setPose({ x: 0, z: -12, yaw: 0, pitch: 1 });
  g.run(3);
  assert.deepEqual(g.seen.endings, [], 'not in the street');
  g.controls.setPose({ ...S, yaw: 0, pitch: 0 });
  g.run(3);
  assert.deepEqual(g.seen.endings, []);
  g.controls.setPose({ ...S, yaw: 0, pitch: 1 });
  g.run(3);
  assert.equal(g.seen.endings[0], 'lookup');
});

test('people live behind real doors: nobody comes out of one that is painted on, or bricked up', () => {
  const g = game(6);
  const real = new Set(['locked', 'answers']);
  for (let day = 1; day <= 6; day++) {
    g.city.start({ from: 'home', day });
    const { lived } = g.city.life;
    assert.ok(lived.length >= 18 && lived.length <= 34, `${lived.length} houses with people in them`);
    const emptied = new Set(g.city.doors.emptied());
    const { plan } = g.city.doors.debug;
    for (const i of lived) {
      if (!emptied.has(i)) assert.ok(real.has(plan.kinds[i]), `day ${day}, door ${i}: ${plan.kinds[i]}`);
      for (const key of g.city.life.livingAt(i)) {
        const p = g.city.life.people.find((q) => q.key === key);
        assert.equal(!!p.gone, emptied.has(i), `${key} of door ${i}`);
      }
    }
    // The odd ones are all still there, on the doors that are left.
    for (const kind of ['another', 'hallway', 'paint', 'brick', 'nothing', 'chair']) assert.ok(plan.kinds.includes(kind), `day ${day}: no ${kind}`);
  }
});

test('somebody you told the kiosk about is gone the next day, and their house with them', () => {
  const g = game(7);
  g.city.start({ from: 'home', day: 1 });
  const who = g.city.life.people.find((p) => g.city.life.doorOf(p.key) >= 0);
  g.life.inform(who.key);
  g.city.start({ from: 'home', day: 2 });
  const door = g.city.life.doorOf(who.key);
  assert.equal(g.city.doors.debug.plan.kinds[door], 'empty');
  for (const key of g.city.life.livingAt(door)) assert.ok(g.city.life.people.find((p) => p.key === key).gone);
});

test('a door opens when somebody who lives there uses it', () => {
  const g = game(8);
  g.at(7, 45);
  g.city.start({ from: 'home', day: 1 });
  g.controls.setPose({ x: 0, z: -40, yaw: 0, pitch: 0 });
  const { state } = g.city.doors.debug;
  let opened = 0;
  let was = new Set();
  for (let t = 0; t < 240; t += 1 / 20) {
    g.life.pass(1 / 20 / 2);
    g.city.update(1 / 20);
    const now = new Set(state.flatMap((s, i) => (s.passing ? [i] : [])));
    for (const i of now) if (!was.has(i)) opened += 1;
    was = now;
  }
  assert.ok(opened >= 5, `${opened} doors opened by the people who live there`);
});

test('wait at the bus stop and the bus comes, with people about who watch you', () => {
  for (const seed of [1, 4, 9]) {
    const g = game(seed);
    g.at(10);
    g.city.start({ from: 'home', day: 1, fresh: true });
    const machine = g.city.things.find((i) => i.id === 'ticketMachine').pos;
    let came = 0;
    for (let t = 0.05; t < 240 && !came; t += 0.05) {
      g.controls.setPose({ x: machine.x, z: machine.z + 1.2 });
      g.city.update(0.05);
      g.life.pass(0.025);
      if (g.city.traffic.bus.state === 'open') came = t;
    }
    assert.ok(came, `seed ${seed}: four minutes and no bus`);
  }
});

test('the officials reach somebody who stands still, wherever that is', () => {
  const g = game(3);
  g.at(10);
  g.city.start({ from: 'home', day: 1, fresh: true });
  for (const [x, z] of [[0, -12], [-22, -28], [14, -72], [30, -60], [58, -36], [-18, -56], [42, -72]]) {
    if (!g.city.mover.allowed(x, z)) continue;
    g.controls.setPose({ x, z, yaw: 0 });
    g.city.update(0.05);
    g.city.life.callOff();
    g.city.life.alarm(2);
    let t = 0;
    for (; t < 150 && g.city.life.officials.state === 'coming'; t += 0.05) {
      g.controls.setPose({ x, z });
      g.city.update(0.05);
    }
    assert.equal(g.city.life.officials.state, 'caught', `${x}, ${z}: ${g.city.life.officials.state} after ${t.toFixed(0)} s`);
  }
});
