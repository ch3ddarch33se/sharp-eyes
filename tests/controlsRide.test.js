import test from 'node:test';
import assert from 'node:assert/strict';
import { createControls } from '../src/engine/controls.js';
import { createMover } from '../src/engine/collision.js';
import { createBindings } from '../src/game/bindings.js';

// The same small browser as in controls.test.js.
function game() {
  const make = () => {
    const on = {};
    return {
      addEventListener: (n, fn) => (on[n] ||= []).push(fn),
      removeEventListener: () => {},
      fire(n, e = {}) {
        const ev = { target: null, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...e };
        (on[n] || []).forEach((fn) => fn(ev));
        return ev;
      },
    };
  };
  const win = make();
  win.innerWidth = 1000;
  const doc = make();
  doc.pointerLockElement = null;
  const canvas = make();
  canvas.style = {};
  canvas.requestPointerLock = () => {
    doc.pointerLockElement = canvas;
    doc.fire('pointerlockchange');
    return Promise.resolve();
  };
  globalThis.window = win;
  globalThis.document = doc;
  let store = {};
  const settings = { get: (k) => (k === 'bindings' ? store : undefined), set: (k, v) => { if (k === 'bindings') store = v; }, onChange: () => () => {} };
  const bindings = createBindings({ settings });
  const rot = { x: 0, y: 0, z: 0 };
  const camera = { position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } }, rotation: { set(x, y, z) { Object.assign(rot, { x, y, z }); } } };
  let t = 10000;
  const c = createControls(canvas, camera, { bindings, now: () => t });
  const heard = [];
  for (const e of ['jump', 'bell', 'bump', 'hop', 'land', 'skid', 'wheelDown']) c.on(e, () => heard.push(e));
  c.enabled = true;
  c.live = true;
  const key = (code) => win.fire('keydown', { code });
  const up = (code) => win.fire('keyup', { code });
  const run = (secs, constrain, hz = 60) => {
    for (let i = 0; i < Math.round(secs * hz); i++) {
      t += 1000 / hz;
      c.update(1 / hz, constrain);
    }
  };
  return { c, camera, rot, heard, key, up, run, win };
}

test('on foot nothing changes: no roll, walking pace, jumping works', () => {
  const g = game();
  g.key('KeyW');
  g.run(1);
  assert.ok(Math.abs(g.c.z + 2.85) < 0.1, `${g.c.z}`);
  assert.equal(g.rot.z, 0);
  assert.equal(g.c.riding, false);
  g.key('Space');
  assert.deepEqual(g.heard, ['jump']);
});

test('riding: forward pedals up to the top speed, sprint goes faster, the eye is the rider\'s', () => {
  const g = game();
  g.c.mount();
  assert.equal(g.c.riding, true);
  g.key('KeyW');
  g.run(4);
  assert.ok(Math.abs(g.c.rideSpeed - 8.2) < 1e-6, `${g.c.rideSpeed}`);
  assert.equal(g.c.moving, true);
  assert.ok(g.c.distance > 15);
  assert.ok(Math.abs(g.camera.position.y - 1.62) < 0.02);
  g.key('ControlLeft');
  g.run(2);
  assert.ok(g.c.rideSpeed > 9.5, `${g.c.rideSpeed}`);
});

test('riding: the jump key jumps at once, the bell has a key of its own', () => {
  const g = game();
  g.c.mount();
  g.key('KeyQ');
  g.key('Space');
  g.run(0.05);
  g.up('Space');
  let most = 0;
  for (let i = 0; i < 60; i++) {
    g.run(1 / 60);
    most = Math.max(most, g.camera.position.y);
  }
  assert.deepEqual(g.heard, ['bell', 'hop', 'land']);
  assert.ok(most > 2.1 && most < 2.4, `${most}`);
  assert.ok(Math.abs(g.camera.position.y - 1.62) < 0.02, 'down again');
  assert.equal(g.c.ridePitch, 0);
});

test('riding: jump held down is one jump, and never a wheelie; both at once work', () => {
  const g = game();
  g.c.mount();
  g.key('KeyW');
  g.run(2);
  g.key('Space');
  g.run(2);
  assert.equal(g.c.ridePitch, 0);
  assert.deepEqual(g.heard, ['hop', 'land']);
  g.up('Space');
  g.key('KeyR');
  g.run(1);
  g.key('Space');
  g.run(0.2);
  assert.ok(g.c.ridePitch > 0.3 && g.c.rideAir > 0.2, `${g.c.ridePitch} ${g.c.rideAir}`);
});

test('riding: the wheelie key held lifts the front wheel and keeps it up; let go and it comes down', () => {
  const g = game();
  g.c.mount();
  g.key('KeyR');
  g.run(0.6);
  assert.equal(g.c.ridePitch, 0, 'not at a standstill');
  g.key('KeyW');
  g.run(2.5);
  let low = 9;
  let high = 0;
  for (let i = 0; i < 240; i++) {
    g.run(1 / 60);
    low = Math.min(low, g.c.ridePitch);
    high = Math.max(high, g.c.ridePitch);
  }
  assert.ok(low > 0.4 && high < 0.65, `${low} to ${high}`);
  assert.ok(g.c.rideSpeed > 8);
  g.up('KeyR');
  g.run(0.8);
  assert.equal(g.c.ridePitch, 0);
  assert.deepEqual(g.heard, ['wheelDown']);
});

test('riding: the crawl key locks the back wheel: slower at once, and it turns sharper', () => {
  const turn = (skid) => {
    const g = game();
    g.c.mount();
    g.key('KeyW');
    g.run(3);
    g.key('KeyA');
    if (skid) g.key('ShiftLeft');
    g.run(0.5);
    return { yaw: g.c.rideHeading, speed: g.c.rideSpeed, heard: g.heard };
  };
  const a = turn(false);
  const b = turn(true);
  assert.ok(b.yaw > a.yaw * 1.3, `${b.yaw} ${a.yaw}`);
  assert.ok(b.speed < a.speed - 1);
  assert.deepEqual(b.heard, ['skid']);
});

// A wall along z = -10 and a fence 10 cm thick along x = 5, as a scene would keep them.
const REACH = 1.32;
const room = { walkable: [{ minX: -30, maxX: 30, minZ: -10, maxZ: 30 }], colliders: [{ minX: 5, maxX: 5.1, minZ: -10, maxZ: 30 }] };
function walled() {
  const g = game();
  const mover = createMover({ ...room, radius: 0.3 });
  g.c.nose = mover.allowed;
  g.c.mount({ reach: REACH });
  const front = () => ({ x: g.c.x - Math.sin(g.c.rideHeading) * REACH, z: g.c.z - Math.cos(g.c.rideHeading) * REACH });
  const ride = (secs) => {
    for (let i = 0; i < secs * 60; i++) {
      g.run(1 / 60, mover.constrain);
      const f = front();
      assert.ok(mover.allowed(g.c.x, g.c.z), `rider ${g.c.x.toFixed(2)}, ${g.c.z.toFixed(2)}`);
      assert.ok(f.z > -10.05 && (f.x < 4.75 || f.x > 5.35), `front wheel ${f.x.toFixed(2)}, ${f.z.toFixed(2)}`);
    }
  };
  return { g, ride, front };
}

test('riding: the front wheel stops at a wall head on, and slides along one met at an angle', () => {
  const a = walled();
  a.g.key('KeyW');
  a.ride(4);
  assert.ok(Math.abs(a.g.c.z - (-10 + REACH)) < 0.1, `${a.g.c.z}`);
  const b = walled();
  b.g.c.setPose({ yaw: 0.9 });
  b.g.key('KeyW');
  b.ride(5);
  assert.ok(b.g.c.x < -9, `${b.g.c.x}: went on along the wall`);
});

test('riding: stopped against a wall, looking away and pedalling takes you away from it', () => {
  for (const turn of [1.2, 2, 3, -1.6]) {
    const { g, ride } = walled();
    g.key('KeyW');
    ride(3);
    const at = { x: g.c.x, z: g.c.z };
    g.c.setPose({ yaw: turn });
    ride(2.6);
    assert.ok(Math.hypot(g.c.x - at.x, g.c.z - at.z) > 1.4, `${turn}: ${Math.hypot(g.c.x - at.x, g.c.z - at.z).toFixed(2)} m`);
  }
});

test('riding: the front wheel never goes through a thin fence, however the bicycle is turned', () => {
  const { g, ride } = walled();
  g.key('KeyW');
  for (let i = 0; i < 40; i++) {
    g.c.setPose({ yaw: g.c.yaw + Math.sin(i * 1.7) * 1.4 - 0.25 });
    if (i % 5 === 0) g.key('KeyD');
    if (i % 5 === 2) g.up('KeyD');
    ride(0.6);
    assert.ok(g.c.x < 4.75, `${g.c.x}`);
  }
});

test('riding: looking left while pedalling takes the bicycle left; the view leans, but not with steady on', () => {
  const g = game();
  g.c.mount();
  g.key('KeyW');
  g.run(2);
  g.c.setPose({ yaw: Math.PI / 2 }); // as if the mouse had turned the view
  let most = 0;
  for (let i = 0; i < 120; i++) {
    g.run(1 / 60);
    most = Math.max(most, Math.abs(g.rot.z));
  }
  assert.ok(Math.abs(g.c.rideHeading - Math.PI / 2) < 0.05);
  assert.ok(most > 0.02 && most < 0.075, `${most}`);
  const s = game();
  s.c.steady = true;
  s.c.mount();
  s.key('KeyW');
  s.run(2);
  s.c.setPose({ yaw: Math.PI / 2 });
  s.run(2);
  assert.equal(s.rot.z, 0);
});

test('riding: the steering keys turn the bicycle and the view together', () => {
  const g = game();
  g.c.mount();
  g.key('KeyW');
  g.run(1);
  g.key('KeyA');
  g.run(0.5);
  assert.ok(g.c.yaw > 0.3, `${g.c.yaw}`);
  assert.ok(Math.abs(g.c.yaw - g.c.rideHeading) < 0.1);
});

test('riding: back brakes, then rolls slowly backwards; a wall stops the bicycle softly', () => {
  const g = game();
  g.c.mount();
  g.key('KeyW');
  g.run(4);
  g.up('KeyW');
  g.key('KeyS');
  const z0 = g.c.z;
  g.run(1.5);
  assert.ok(Math.abs(g.c.z - z0) < 6);
  g.run(1);
  assert.ok(Math.abs(g.c.rideSpeed + 0.8) < 1e-6);
  const w = game();
  w.c.mount();
  w.key('KeyW');
  const wall = (x, z, px, pz, r) => ({ x, z: Math.max(z, -10 + r) });
  w.run(5, wall);
  assert.ok(Math.abs(w.c.z + 9.65) < 1e-6, `${w.c.z}`);
  assert.equal(w.c.rideSpeed < 0.5, true);
  assert.deepEqual(w.heard, ['bump']);
});

test('getting off: the keys walk again, no roll is left, stop() and setPose still work while riding', () => {
  const g = game();
  g.c.mount();
  g.key('KeyW');
  g.run(2);
  g.c.stop();
  assert.equal(g.c.rideSpeed, 0);
  g.c.setPose({ x: 5, z: 5, yaw: 0 });
  assert.equal(g.camera.position.x, 5);
  g.c.unmount();
  assert.equal(g.c.riding, false);
  g.run(1);
  assert.equal(g.rot.z, 0);
  assert.ok(Math.abs(g.camera.position.y - 1.6) < 1e-9);
});

test('rideLimit holds the bicycle back (somebody ahead)', () => {
  const g = game();
  g.c.mount();
  g.key('KeyW');
  g.c.rideLimit = 1.5;
  g.run(3);
  assert.ok(g.c.rideSpeed <= 1.5 + 1e-9);
});
