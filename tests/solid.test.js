import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCity } from '../src/scenes/city.js';
import { createLife } from '../src/game/life.js';
import { seededRandom } from '../src/scenes/props/cityKit.js';
import { outOfBox } from '../src/game/traffic.js';

// Everything that moves is solid to everything else that moves, not only to the player: people to
// people, cars and the bus to people, to the painters' cones and to a bicycle left in the road.

function city() {
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 200);
  const controls = {
    x: 0, z: 0, yaw: 0, pitch: 0, eye: 1.6, canMove: true, velocity: { x: 0, z: 0 },
    setPose(p) { Object.assign(this, p); camera.position.set(this.x, this.eye, this.z); },
    stop() {}, held: () => false,
  };
  const none = () => new Proxy({}, { get: () => () => {} });
  const life = createLife({ rng: seededRandom(3) });
  const c = createCity({
    view: { camera, quality: 'low', onQuality() {} }, controls, hud: none(), life, sound: none(), rng: seededRandom(103),
    captions: { caption() {}, update() {}, clear() {}, busy: false, blocking: false },
    read() {}, notice() {}, placeSeen() {}, talking: () => false, busy: () => false, reports: () => 0, reported() {},
    talkTo: () => true, duty() {}, ending() {}, suspect() {}, moment: () => ({ ...life.moment() }),
  });
  return { c, life, controls };
}

test('a working morning by the square: nobody and nothing goes through anybody or anything', () => {
  const g = city();
  g.c.start({ from: 'home', day: 1, fresh: true });
  g.life.pass(9 * 60 + 25 - g.life.minutes);
  const bike = g.c.bikes.bikes[0];
  const out = { x: 0, z: 0 };
  let through = 0;
  let hit = 0;
  let pairs = 0;
  const dt = 1 / 20;
  for (let i = 0; i < 20 * 300; i++) {
    if (i === 20) Object.assign(bike, { x: -12, z: -25.6, yaw: 0.4, lean: 0.1, state: 'loose' });
    const at = [[3, -33], [-8, -31.2], [8, -67]][Math.floor(i / 800) % 3];
    g.controls.setPose({ x: at[0], z: at[1], yaw: i * 0.01 });
    g.life.pass(dt * 0.5);
    g.c.update(dt);
    const near = g.c.life.people.filter((a) => !a.hidden && !a.sitting && Math.hypot(a.x - at[0], a.z - at[1]) < 28);
    pairs += near.length;
    for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) if (Math.hypot(near[a].x - near[b].x, near[a].z - near[b].z) < 0.3) through++;
    for (const c of g.c.traffic.cars) {
      if (!c.on) continue;
      for (const a of near) if (outOfBox(c.x, c.z, c.yaw, c.L, c.W, a.x, a.z, 0.1, out)) hit++;
      for (const k of g.c.painters.cones) if (outOfBox(c.x, c.z, c.yaw, c.L, c.W, k.x, k.z, 0.1, out)) hit++;
      if (i > 20 && outOfBox(c.x, c.z, c.yaw, c.L, c.W, bike.x, bike.z, 0, out)) hit++;
    }
  }
  assert.ok(pairs > 10000, `${pairs} people seen`);
  assert.ok(through < 20, `two people in one place for ${through} frames of 6000`);
  assert.equal(hit, 0, 'a vehicle inside somebody, a cone or the bicycle');
  assert.ok(bike.lean > 1 && Math.abs(bike.z - -25.6) > 0.5, `the bicycle was pushed aside: ${bike.x.toFixed(1)}, ${bike.z.toFixed(1)}, lean ${bike.lean.toFixed(1)}`);
});
