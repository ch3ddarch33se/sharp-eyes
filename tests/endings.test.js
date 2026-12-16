import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEndings, SKIP_AFTER } from '../src/scenes/endings.js';
import { ENDINGS, ENDING_ORDER } from '../src/data/endings.js';
import { ENDING_SETS } from '../src/scenes/props/endingSets.js';

// A stand-in for everything the scene is handed, recording what it does to the screen.
function fakeCtx() {
  const camera = new THREE.PerspectiveCamera(70, 1.6, 0.05, 400);
  camera.rotation.order = 'YXZ';
  const controls = {
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    eye: 1.6,
    canMove: true,
    frozen: false,
    setPose({ x = this.x, z = this.z, yaw = this.yaw, pitch = this.pitch } = {}) {
      this.x = x;
      this.z = z;
      this.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      this.pitch = pitch;
      camera.position.set(this.x, this.eye, this.z);
      camera.rotation.set(this.pitch, this.yaw, 0);
    },
    stop() {},
  };
  const log = { captions: [], fade: 0, fadeColour: '#000', centre: '', cleared: 0, sounds: [], inGame: true };
  const hud = {
    setPrompt() {},
    setFade(c, a) {
      log.fade = a;
      log.fadeColour = c;
    },
    setCenterText(t) {
      log.centre = t || '';
    },
    setInGame(on) {
      log.inGame = on;
    },
  };
  const captions = {
    caption: (c) => log.captions.push(c.text),
    clear() {
      log.cleared += 1;
    },
    update() {},
  };
  const sound = new Proxy({}, { get: (t, name) => (...args) => log.sounds.push([name, ...args]) });
  return { ctx: { view: { camera }, controls, hud, captions, sound }, controls, log };
}

function run(endings, seconds, dt = 1 / 30) {
  for (let t = 0; t < seconds; t += dt) endings.update(dt);
}

test('there is a set for every ending', () => {
  assert.deepEqual(Object.keys(ENDING_SETS).sort(), [...ENDING_ORDER].sort());
});

for (const id of ENDING_ORDER) {
  test(`${id}: plays, says every line, ends black within 30 s, and leaves nothing behind`, () => {
    const { ctx, controls, log } = fakeCtx();
    const endings = createEndings(ctx);
    const before = endings.scene.children.length;
    let done = null;
    endings.on('done', (which) => (done = which));
    endings.start({ id, facts: { weekday: 'Tuesday', credits: 12, laps: 8, informed: 3, allies: 5 } });
    assert.equal(endings.id, id);
    assert.equal(controls.canMove, false, 'nobody walks in an ending');
    assert.equal(log.inGame, false, 'no wristband or reticle');
    let t = 0;
    let most = 0;
    while (!done && t < 30) {
      endings.update(1 / 30);
      t += 1 / 30;
      most = Math.max(most, endings.meshes);
      assert.ok(Number.isFinite(controls.x) && Number.isFinite(controls.z) && Number.isFinite(controls.yaw), 'the view stays somewhere real');
    }
    assert.equal(done, id);
    assert.ok(t >= 12 && t <= (id === 'withdrawn' ? 28.5 : 25.5), `${id} lasted ${t.toFixed(1)} s`);
    assert.ok(most < 40, `${id} drew ${most} meshes`);
    assert.deepEqual(log.captions, ENDINGS[id].captions.map((c) => c.text), 'every caption, in order');
    assert.equal(log.fade, 1, 'the screen is black for the card');
    assert.equal(endings.playing, false);
    const people = endings.scene.children.find((c) => c.name === 'crowd');
    assert.ok(people.children.some((c) => c.name === 'person') || id === 'curtains' || id === 'forfeit');

    endings.stop();
    assert.equal(log.fade, 0);
    assert.equal(log.centre, '');
    assert.equal(log.inGame, true);
    assert.equal(controls.canMove, true);
    assert.equal(endings.scene.children.length, before, 'the set is gone');
    assert.equal(people.children.filter((c) => c.name === 'person').length, 0, 'and its people');
    assert.equal(endings.meshes, 0, 'nothing is drawn: the crowd has nobody left');
    endings.dispose();
  });
}

test('an ending cannot be skipped in its first seconds, then can', () => {
  const { ctx, log } = fakeCtx();
  const endings = createEndings(ctx);
  let done = 0;
  endings.on('done', () => (done += 1));
  endings.start({ id: 'lookup' });
  run(endings, SKIP_AFTER - 0.5);
  assert.equal(endings.interact(), false);
  run(endings, 1);
  const said = log.captions.length;
  assert.equal(endings.interact(), true);
  assert.equal(endings.interact(), false, 'once is enough');
  run(endings, 1);
  assert.equal(done, 1);
  assert.equal(log.fade, 1);
  assert.equal(log.captions.length, said, 'a skip says nothing more');
  run(endings, 30);
  assert.equal(done, 1, 'done only once');
  endings.dispose();
});

test('a new start frees the last set; an unknown id plays something rather than nothing', () => {
  const { ctx } = fakeCtx();
  const endings = createEndings(ctx);
  endings.start({ id: 'bus' });
  run(endings, 2);
  const kids = endings.scene.children.length;
  endings.start({ id: 'under' });
  run(endings, 2);
  assert.equal(endings.scene.children.length, kids);
  endings.start({ id: 'nonsense' });
  assert.equal(endings.id, 'walker');
  endings.start();
  assert.equal(endings.id, 'walker');
  endings.dispose();
});

test('the player may look away only as far as the set allows', () => {
  const { ctx, controls } = fakeCtx();
  const endings = createEndings(ctx);
  endings.start({ id: 'evicted' });
  run(endings, 1);
  const yaw = controls.yaw;
  controls.yaw += 3; // a wild turn of the mouse
  run(endings, 1 / 30);
  assert.ok(Math.abs(controls.yaw - yaw) <= 1.05, 'turned no further than the limit');
  endings.start({ id: 'forfeit' });
  assert.equal(controls.frozen, true, 'in THE LONG WAY the head cannot turn');
  endings.dispose();
});

test('the same ending plays the same way every time', () => {
  const a = fakeCtx();
  const b = fakeCtx();
  const ea = createEndings(a.ctx);
  const eb = createEndings(b.ctx);
  ea.start({ id: 'lookup' });
  eb.start({ id: 'lookup' });
  run(ea, 15);
  run(eb, 15);
  assert.equal(a.controls.yaw.toFixed(5), b.controls.yaw.toFixed(5));
  assert.equal(a.log.sounds.length, b.log.sounds.length);
  ea.dispose();
  eb.dispose();
});
