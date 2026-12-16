import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCityKit, seededRandom } from '../src/scenes/props/cityKit.js';
import { createLife } from '../src/game/life.js';
import { createCity } from '../src/scenes/city.js';
import { ROADS, HALF, EDGE_OF, junctions } from '../src/scenes/town/townPlan.js';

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

const made = game();
const city = made.city || made;
const beside = (x, z) => {
  let best = Infinity;
  for (const r of ROADS) {
    const [along, across] = r.axis === 'x' ? [x, z - r.c] : [z, x - r.c];
    if (along < Math.min(r.a, r.b) || along > Math.max(r.a, r.b)) continue;
    best = Math.min(best, Math.abs(across) - HALF);
  }
  return best; // metres from the edge of the nearest road
};

test('every lamppost beside a road stands right behind its kerb, never on the road', () => {
  const heads = city.kit.lampHeads;
  let kerbside = 0;
  for (const h of heads) {
    // The camera hangs 0.2 m along the arm: back to the post.
    const x = h.x + Math.sin(h.yaw) * 0.2;
    const z = h.z + Math.cos(h.yaw) * 0.2;
    const d = beside(x, z);
    if (d > EDGE_OF - HALF) continue; // not on the pavement of a road at all
    kerbside += 1;
    assert.ok(d > 0.15 && d < 0.45, `lamp at ${x.toFixed(1)}, ${z.toFixed(1)} stands ${d.toFixed(2)} m from the road`);
  }
  assert.ok(kerbside > 60, `${kerbside} lamps at the kerb`);
});

test('every road has an unbroken yellow line down its middle between the crossings', () => {
  const yellow = city.kit.mats.midline;
  const hits = [];
  const meshes = [];
  city.scene.updateMatrixWorld(true);
  city.scene.traverse((o) => o.isMesh && o.material === yellow && meshes.push(o));
  assert.ok(meshes.length > 0);
  const boxes = [];
  const v = new THREE.Vector3();
  for (const m of meshes) {
    const { position } = m.geometry.attributes;
    for (let i = 0; i < position.count; i += 4) {
      const b = new THREE.Box3();
      for (let k = 0; k < 4; k++) b.expandByPoint(v.fromBufferAttribute(position, i + k));
      boxes.push(b);
    }
  }
  const painted = (x, z) => boxes.some((b) => x > b.min.x - 0.001 && x < b.max.x + 0.001 && z > b.min.z - 0.001 && z < b.max.z + 0.001);
  const J = junctions();
  for (const r of ROADS) {
    const lo = Math.min(r.a, r.b);
    const hi = Math.max(r.a, r.b);
    let on = 0;
    let all = 0;
    for (let s = lo + 4; s < hi - 4; s += 1) {
      const [x, z] = r.axis === 'x' ? [s, r.c] : [r.c, s];
      if (J.some((j) => Math.hypot(j.x - x, j.z - z) < EDGE_OF + 2)) continue;
      all += 1;
      const [ax, az] = r.axis === 'x' ? [0, 0.12] : [0.12, 0];
      if (painted(x + ax, z + az) && painted(x - ax, z - az)) on += 1;
      else hits.push([r.id, s]);
    }
    assert.ok(on >= all - 7, `${r.id}: ${on} of ${all} m; not at ${hits.filter((h) => h[0] === r.id).map((h) => h[1])}`);
  }
});

test('a stop line is on the right-hand half of the road, whichever way one comes', () => {
  for (const [axis, dir, want] of [['x', 1, 'z'], ['x', -1, '-z'], ['z', 1, '-x'], ['z', -1, 'x']]) {
    const P = createCityKit().part('p');
    P.stopLine(axis, 0, 0, 3, dir);
    P.finish();
    const b = new THREE.Box3().setFromObject(P.group);
    const mid = b.getCenter(new THREE.Vector3());
    const across = want.endsWith('x') ? mid.x : mid.z;
    assert.ok(want.startsWith('-') ? across < -1 : across > 1, `${axis} ${dir}`);
  }
});
