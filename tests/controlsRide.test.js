import test from 'node:test';
import assert from 'node:assert/strict';
import { createControls } from '../src/engine/controls.js';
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
  for (const e of ['jump', 'bell', 'bump']) c.on(e, () => heard.push(e));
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

test('riding: the jump key rings the bell and never jumps; crouch does nothing', () => {
  const g = game();
  g.c.mount();
  g.key('Space');
  g.key('ShiftLeft');
  g.run(0.5);
  assert.deepEqual(g.heard, ['bell']);
  assert.equal(g.c.airborne, false);
  assert.ok(Math.abs(g.camera.position.y - 1.62) < 0.02);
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
