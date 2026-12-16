import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCity } from '../src/scenes/city.js';
import { createLife } from '../src/game/life.js';
import { createCityKit, seededRandom } from '../src/scenes/props/cityKit.js';
import { auditHitboxes, cityScenery, blockedArea } from './helpers/hitboxes.js';

// What stops the player is what the player can see: no colliders bigger than what is drawn,
// nothing drawn on open ground that you walk through. (tests/helpers/hitboxes.js does the work.)

// Faults that are known and are somebody else's to mend, by where they are. Keep this short.
const KNOWN_GHOSTS = [];
const known = (g) => KNOWN_GHOSTS.some((k) => Math.abs(g.x - k.x) < 0.5 && Math.abs(g.z - k.z) < 2);

function game() {
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 200);
  const controls = {
    x: 0, z: 0, yaw: 0, pitch: 0, eye: 1.6, canMove: true, frozen: false, speed: 3, moving: false, velocity: { x: 0, z: 0 },
    setPose({ x = this.x, z = this.z, yaw = this.yaw, pitch = this.pitch } = {}) {
      Object.assign(this, { x, z, yaw, pitch });
    },
    stop() {},
    held: () => false,
  };
  const any = new Proxy({}, { get: () => () => {} });
  const life = createLife({ rng: seededRandom(1) });
  const city = createCity({
    view: { camera, quality: 'low', onQuality() {} },
    controls, hud: any, life, sound: any,
    captions: { caption() {}, update() {}, clear() {}, busy: false, blocking: false },
    rng: seededRandom(101),
    read() {}, notice() {}, placeSeen() {}, talking: () => false, busy: () => false,
    reports: () => 0, reported() {}, talkTo: () => true, duty() {}, ending() {}, suspect() {},
    moment: (person) => ({ ...life.moment(), trust: life.trustOf(person), met: life.meet(person) }),
  });
  return { city, life };
}

const where = (list) => list.map((f) => `(${f.x}, ${f.z}) ${f.w}x${f.d} near ${f.near || ''}`).join('; ');
const loosely = (list) => list.map((f) => `(${f.x}, ${f.z}) ${f.w}x${f.d} over ${JSON.stringify(f.over)}`).join('; ');

test('the audit itself: finds a collider three times too big, a box with none, and an edge at nothing', () => {
  const kit = createCityKit();
  const P = kit.part('trial');
  P.walk(0, 10, 0, 10);
  P.box('wall', 10, 3, 0.2, 5, 1.5, -0.1); // a wall along the north edge, so that edge is explained
  P.box('metal', 0.1, 1, 2, 3, 0.5, 5); // a fence, 10 cm thick
  P.solid(2.85, 3.15, 4, 6); // ... with a collider 30 cm thick
  P.box('wood', 0.6, 0.8, 0.6, 7, 0.4, 5); // a crate with no collider at all
  P.finish();
  const r = auditHitboxes({ roots: [P.group], walkable: P.walkable, colliders: P.colliders });
  assert.equal(r.loose.length, 1);
  assert.ok(r.loose[0].over.w > 0.09 && r.loose[0].over.e > 0.09);
  assert.equal(r.ghosts.length, 1);
  assert.ok(Math.abs(r.ghosts[0].x - 7) < 0.1 && Math.abs(r.ghosts[0].z - 5) < 0.1);
  assert.ok(r.walls.length >= 1, 'the open east, west and south edges');
  assert.ok(r.walls.every((w) => w.z > 0.3), 'not the walled north edge');
  assert.ok(Math.abs(blockedArea(P.colliders) - 0.6) < 1e-9);
});

test('in the whole city, every collider is the size of what is drawn and nothing drawn is walked through', () => {
  const { city } = game();
  const r = auditHitboxes(cityScenery(city));
  assert.deepEqual(r.phantoms.length, 0, `phantoms: ${where(r.phantoms)}`);
  // Nothing sticks out further than a hand's breadth; plants and things thinner than that may
  // be brushed past.
  const loose = r.loose.filter((f) => Math.max(...Object.values(f.over)) > 0.2);
  assert.deepEqual(loose.length, 0, `loose colliders: ${loosely(loose)}`);
  // Nobody stops at nothing: the edge of the ground you may walk on is always something you can
  // see. (In front of the great gate, behind the barrier, nobody ever stands.)
  const walls = r.walls.filter((w) => !(w.x > 108.5 && w.z > -29 && w.z < -17));
  assert.deepEqual(walls.length, 0, `invisible walls: ${where(walls)}`);
  const ghosts = r.ghosts.filter((g) => !known(g) && !/leaf/.test(g.near || '') && Math.min(g.w, g.d) > 0.2);
  assert.deepEqual(ghosts.length, 0, `ghosts: ${where(ghosts)}`);
});

test('while school is in, the bicycles in the rack block; the swing seat blocks wherever it has swung', () => {
  const { city, life } = game();
  city.start({ from: 'home', day: 1, fresh: true });
  life.pass(9 * 60 + 30 - life.minutes);
  for (let i = 0; i < 40; i++) city.update(1 / 20);
  const school = city.parts.find((p) => p.name === 'school').group;
  assert.equal(school.getObjectByName('schoolBusy').visible, true, 'the bicycles are in the rack');
  const all = cityScenery(city);
  for (const region of [
    { minX: 57, maxX: 63, minZ: -40, maxZ: -32 }, // the bicycle rack
    { minX: -24, maxX: -19, minZ: -67, maxZ: -61 }, // the swing
  ]) {
    const r = auditHitboxes({ ...all, region });
    assert.equal(r.phantoms.length + r.loose.length, 0, `${JSON.stringify(region)}: ${where(r.phantoms)} ${loosely(r.loose)}`);
    assert.equal(r.ghosts.length, 0, `${JSON.stringify(region)}: ${where(r.ghosts)}`);
  }
});
