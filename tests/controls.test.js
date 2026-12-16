import test from 'node:test';
import assert from 'node:assert/strict';
import { createControls } from '../src/engine/controls.js';
import { createBindings } from '../src/game/bindings.js';
import { stepJump, edgeTurn, JUMP_SPEED } from '../src/engine/movement.js';

// A browser small enough to read: events, and a mouse that can be captured or refused.
function browser({ refuse = false } = {}) {
  const make = () => {
    const on = {};
    return {
      on,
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
  doc.hidden = false;
  const canvas = make();
  canvas.style = {};
  const state = { refuse, asks: 0 };
  canvas.requestPointerLock = () => {
    state.asks += 1;
    if (state.refuse) return Promise.reject(Object.assign(new Error('no'), { name: 'SecurityError' }));
    doc.pointerLockElement = canvas;
    doc.fire('pointerlockchange');
    return Promise.resolve();
  };
  doc.exitPointerLock = () => {
    doc.pointerLockElement = null;
    doc.fire('pointerlockchange');
  };
  globalThis.window = win;
  globalThis.document = doc;
  return { win, doc, canvas, state };
}

const settingsStub = () => {
  let store = {};
  return { get: (k) => (k === 'bindings' ? store : undefined), set: (k, v) => { if (k === 'bindings') store = v; }, onChange: () => () => {} };
};

function game(opts) {
  const b = browser(opts);
  const bindings = createBindings({ settings: settingsStub() });
  const camera = { position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } }, rotation: { set() {} } };
  let t = 10000;
  const c = createControls(b.canvas, camera, { bindings, now: () => t });
  const heard = [];
  for (const e of ['use', 'escape', 'map', 'notes', 'jump', 'land', 'blur']) c.on(e, (arg) => heard.push([e, arg && arg.source].filter(Boolean).join(':')));
  c.enabled = true;
  c.live = true;
  const key = (code, extra = {}) => b.win.fire('keydown', { code, ...extra });
  return { ...b, c, camera, bindings, heard, key, pass: (ms) => (t += ms) };
}

test('starting takes the mouse; looking round needs no button', () => {
  const g = game();
  g.c.capture();
  assert.equal(g.c.locked, true);
  g.pass(100); // past the first bogus jump
  g.win.fire('mousemove', { movementX: 100, movementY: 0 });
  assert.ok(g.c.yaw < 0, 'moving the mouse right turns right');
});

test('where the mouse cannot be captured the view follows the pointer, still with no button held', async () => {
  const g = game({ refuse: true });
  g.c.capture();
  await Promise.resolve();
  assert.equal(g.c.locked, false);
  assert.equal(g.c.freeLook, true);
  g.win.fire('mousemove', { movementX: -50, movementY: 0, clientX: 500 });
  assert.ok(g.c.yaw > 0);
  const was = g.c.yaw;
  g.win.fire('mousemove', { movementX: 0, movementY: 0, clientX: 5 }); // pressed against the left side
  g.c.update(0.05);
  assert.ok(g.c.yaw > was, 'keeps turning at the edge of the window');
  g.c.release();
});

test('Esc with the mouse captured arrives as one escape, however the browser reports it', () => {
  const g = game();
  g.c.capture();
  g.doc.exitPointerLock(); // what Esc does in the browser
  assert.deepEqual(g.heard, ['escape:unlock']);
  g.key('Escape'); // some browsers send the key as well
  assert.deepEqual(g.heard, ['escape:unlock']);
  g.pass(1000);
  g.key('Escape');
  assert.deepEqual(g.heard, ['escape:unlock', 'escape:key']);
});

test('giving the mouse back for a close-up is not an escape, and closing it takes the mouse again by itself', () => {
  const g = game();
  g.c.capture();
  g.c.release();
  assert.equal(g.c.locked, false);
  assert.deepEqual(g.heard, []);
  assert.equal(g.canvas.style.cursor, '');
  g.c.capture();
  assert.equal(g.c.locked, true);
  assert.equal(g.canvas.style.cursor, 'none');
});

test('a refusal is followed by another try at the next key or click', async () => {
  const g = game({ refuse: true });
  g.c.capture();
  await Promise.resolve();
  assert.equal(g.state.asks, 1);
  g.state.refuse = false;
  g.pass(1400);
  g.key('KeyW');
  assert.equal(g.state.asks, 2);
  assert.equal(g.c.locked, true);
});

test('a lock that arrives after a menu has opened is given straight back', () => {
  const g = game();
  g.c.capture();
  g.c.release();
  g.doc.pointerLockElement = g.canvas;
  g.doc.fire('pointerlockchange');
  assert.equal(g.c.locked, false);
  assert.deepEqual(g.heard, []);
});

test('use, map and notes come from the bindings, and follow a change of key', () => {
  const g = game();
  g.key('KeyE');
  g.key('KeyM');
  const tab = g.key('Tab');
  assert.equal(tab.defaultPrevented, true, 'Tab does not leave the game');
  g.bindings.set('use', 'KeyF');
  g.key('KeyF');
  assert.deepEqual(g.heard, ['use:key', 'map:key', 'notes:key', 'use:key']);
});

test('keys typed into a text box, or pressed in a menu, are not the game\'s', () => {
  const g = game();
  g.key('KeyE', { target: { tagName: 'INPUT', getAttribute: () => 'text' } });
  g.c.live = false;
  const e = g.key('Tab');
  assert.equal(e.defaultPrevented, false);
  assert.deepEqual(g.heard, []);
  g.key('Escape');
  assert.deepEqual(g.heard, ['escape:key'], 'Esc is always passed on');
});

test('browser shortcuts are left alone, and Cmd never leaves a key stuck down', () => {
  const g = game();
  g.key('KeyW');
  assert.equal(g.c.held('forward'), true);
  const e = g.key('KeyR', { metaKey: true });
  assert.equal(e.defaultPrevented, false);
  assert.equal(g.c.held('forward'), false);
});

test('walking, running, crouching and jumping', () => {
  const g = game();
  const run = (n) => { for (let i = 0; i < n; i++) g.c.update(1 / 60); };
  g.key('KeyW');
  run(60);
  const walked = -g.c.z;
  assert.ok(walked > 2.5 && walked < 3.1);
  g.c.canRun = true;
  g.key('ControlLeft');
  run(60);
  assert.ok(-g.c.z - walked > 4, 'sprinting is faster');
  g.win.fire('keyup', { code: 'ControlLeft' });
  g.key('ShiftLeft');
  run(60);
  assert.ok(g.camera.position.y < 0.55, 'down on the ground');
  assert.equal(g.c.crouching, true);
  const from = -g.c.z;
  run(60);
  assert.ok(-g.c.z - from > 0.8 && -g.c.z - from < 1.5, 'and slow');
  g.win.fire('keyup', { code: 'ShiftLeft' });
  run(60);
  g.key('Space');
  let top = 0;
  for (let i = 0; i < 60; i++) {
    g.c.update(1 / 60);
    top = Math.max(top, g.camera.position.y);
  }
  assert.ok(top > 2.0 && top < 2.3, `jumped to ${top}`);
  assert.ok(Math.abs(g.camera.position.y - 1.6) < 0.01, 'and came down');
  assert.deepEqual(g.heard, ['jump', 'land']);
});

test('with Ctrl held to sprint, the other keys do their game jobs and the browser gets none of them', () => {
  const g = game();
  g.c.canRun = true;
  g.key('ControlLeft');
  const stopped = [];
  const press = (code) => g.win.fire('keydown', { code, ctrlKey: true, target: null, preventDefault: () => stopped.push(code), defaultPrevented: false });
  for (const code of ['KeyW', 'KeyS', 'KeyD', 'KeyR', 'KeyE']) press(code);
  assert.deepEqual([...new Set(stopped)], ['KeyW', 'KeyS', 'KeyD', 'KeyR', 'KeyE'], 'Ctrl+W, Ctrl+S and the rest are kept from the browser');
  assert.equal(g.c.held('forward'), true);
  assert.ok(g.heard.includes('use:key'));
});

test('forward twice, quickly, is a sprint until it is let go', () => {
  const g = game();
  const run = (n) => { for (let i = 0; i < n; i++) g.c.update(1 / 60); };
  g.c.canRun = true;
  g.key('KeyW');
  g.win.fire('keyup', { code: 'KeyW' });
  g.key('KeyW');
  run(60);
  assert.equal(g.c.running, true);
  g.win.fire('keyup', { code: 'KeyW' });
  run(30);
  assert.equal(g.c.running, false);
});

test('losing the window lets go of every key', () => {
  const g = game();
  g.key('KeyW');
  g.win.fire('blur');
  assert.equal(g.c.held('forward'), false);
  assert.deepEqual(g.heard, ['blur']);
});

test('jump and edge sums', () => {
  let y = 1e-4;
  let vy = JUMP_SPEED;
  let t = 0;
  let landed = 0;
  while (!landed && t < 2) {
    ({ y, vy, landed } = stepJump(y, vy, 1 / 60));
    t += 1 / 60;
  }
  assert.ok(landed > 0.8 && landed < 1.2);
  assert.ok(t > 0.5 && t < 0.7);
  assert.equal(edgeTurn(500, 1000), 0);
  assert.equal(edgeTurn(0, 1000), -1);
  assert.equal(edgeTurn(1000, 1000), 1);
  assert.equal(edgeTurn(NaN, 1000), 0);
});
