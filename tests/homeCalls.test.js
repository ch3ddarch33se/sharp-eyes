import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHome, momHome, bedPrompt, wakeKey, fill } from '../src/scenes/home.js';
import { HOME_PROMPTS, MOM_WAKE, MOM_SHOUT, PHONE, DOOR, SLIP, OUTSIDE } from '../src/data/home.js';

// Home with a life of its own: the time of day, Mom, the telephone and the front door.

function fakeCtx(life) {
  const camera = new THREE.PerspectiveCamera(70, 1.6, 0.05, 60);
  camera.rotation.order = 'YXZ';
  const controls = {
    x: 0, z: 0, yaw: 0, pitch: 0, eye: 1.6, canMove: true, frozen: false, speed: 3, minPitch: -1.35,
    setPose({ x = this.x, z = this.z, yaw = this.yaw, pitch = this.pitch } = {}) {
      Object.assign(this, { x, z, yaw, pitch });
      camera.position.set(x, this.eye, z);
      camera.rotation.set(pitch, yaw, 0);
      camera.updateMatrixWorld(true);
    },
  };
  const log = { lines: [], sounds: [], opened: [], talks: [] };
  const hud = { setPrompt() {}, setObjective() {}, setFade() {}, resetWalkUi() {}, setBandVisible() {} };
  const captions = { caption: (c) => log.lines.push(c), clear() {}, update() {}, blocking: false };
  const reader = {
    item: null,
    get isOpen() { return this.item !== null; },
    open(item) { this.item = item; log.opened.push(item); },
    close() { const was = this.item; this.item = null; if (was && was.onClose) was.onClose(); },
  };
  const sound = new Proxy({}, { get: (t, k) => () => log.sounds.push(k) });
  let seed = 3;
  const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const ctx = { view: { camera }, controls, hud, captions, reader, sound, settings: {}, rng, life };
  return { ctx, controls, log };
}

function fakeLife(over = {}) {
  return { day: 1, minutes: 7 * 60, strikes: 0, credits: 20, walked: false, school: '', truant: false, ...over };
}

const run = (home, secs) => {
  for (let t = 0; t < secs; t += 1 / 30) home.update(1 / 30);
};
const said = (log, speaker) => log.lines.filter((l) => l.kind === 'dialogue' && (!speaker || l.speaker === speaker)).map((l) => l.text);
const inside = (home) => {
  home.start({ mode: 'home', day: 1 });
  run(home, 0.1);
};

test('the bed says what it does at each time of day', () => {
  assert.equal(bedPrompt(7 * 60), HOME_PROMPTS.bedMorning);
  assert.equal(bedPrompt(11 * 60 + 59), HOME_PROMPTS.bedMorning);
  assert.equal(bedPrompt(13 * 60), HOME_PROMPTS.bedNap);
  assert.equal(bedPrompt(18 * 60), HOME_PROMPTS.bedNight);
  assert.equal(bedPrompt(25 * 60), HOME_PROMPTS.bedNight, 'after midnight too');
  const life = fakeLife({ minutes: 15 * 60 });
  const { ctx } = fakeCtx(life);
  const home = createHome(ctx);
  inside(home);
  assert.equal(home.things.bed.label(), HOME_PROMPTS.bedNap);
  life.minutes = 19 * 60;
  assert.equal(home.things.bed.label(), HOME_PROMPTS.bedNight);
});

test('Mom is in until half past nine and from half past five, and all weekend', () => {
  assert.equal(momHome(7 * 60, 1), true);
  assert.equal(momHome(9 * 60 + 29, 1), true);
  assert.equal(momHome(9 * 60 + 30, 1), false);
  assert.equal(momHome(17 * 60 + 29, 5), false);
  assert.equal(momHome(17 * 60 + 30, 5), true);
  assert.equal(momHome(12 * 60, 6), true, 'Saturday');
  assert.equal(momHome(12 * 60, 7), true, 'Sunday');
  const life = fakeLife();
  const { ctx } = fakeCtx(life);
  const home = createHome(ctx);
  inside(home);
  assert.equal(home.mom.here, true);
  assert.equal(home.scene.getObjectByName('home-momNote').visible, false);
  life.minutes = 10 * 60;
  run(home, 0.1);
  assert.equal(home.mom.here, false);
  assert.equal(home.mom.group.visible, false);
  assert.equal(home.scene.getObjectByName('home-momNote').visible, true, 'a note on the table instead');
  assert.equal(home.things.mom.enabled(), false);
  life.minutes = 17 * 60 + 31;
  run(home, 0.1);
  assert.equal(home.mom.here, true);
});

test('without a life the flat is a Monday at seven', () => {
  const { ctx } = fakeCtx(undefined);
  const home = createHome(ctx);
  inside(home);
  assert.equal(home.mom.here, true);
  assert.equal(home.things.bed.label(), HOME_PROMPTS.bedMorning);
});

test('Mom says one line when you get up, chosen by what happened', () => {
  assert.equal(wakeKey(null, { day: 1 }), 'first');
  assert.equal(wakeKey({ missed: [], late: [] }, { day: 2 }), 'weekday');
  assert.equal(wakeKey({ missed: [], late: [] }, { day: 6 }), 'weekend');
  assert.equal(wakeKey({ missed: [], late: ['walk'] }, { day: 2 }), 'late');
  assert.equal(wakeKey({ missed: ['walk'], late: [] }, { day: 2 }), 'missedWalk');
  assert.equal(wakeKey({ missed: ['work', 'walk'], late: [] }, { day: 2 }), 'missedWork');
  assert.equal(wakeKey({ missed: ['school'], strike: true, strikes: 1 }, { day: 2 }), 'strike1');
  assert.equal(wakeKey({ missed: ['school'], strike: true, strikes: 2 }, { day: 2 }), 'strike2');
  assert.equal(wakeKey({ missed: ['school'], strike: true, strikes: 2 }, { day: 2, nap: true }), 'nap');

  const life = fakeLife({ day: 3, strikes: 1 });
  const { ctx, log } = fakeCtx(life);
  const home = createHome(ctx);
  home.start({ mode: 'wake', summary: { missed: ['school'], strike: true, strikes: 1, late: [] } });
  run(home, 3);
  const mom = said(log, 'Mom');
  assert.equal(mom.length, 1);
  assert.ok(MOM_WAKE.strike1.includes(mom[0]));
  // From a nap at eleven on a weekday she is at work: nothing is said.
  life.minutes = 11 * 60;
  home.start({ mode: 'wake', nap: true, summary: null });
  run(home, 3);
  assert.equal(said(log, 'Mom').length, 1);
});

test('the second strike puts a real box by the front door', () => {
  const life = fakeLife({ strikes: 1 });
  const { ctx } = fakeCtx(life);
  const home = createHome(ctx);
  inside(home);
  const box = home.scene.getObjectByName('home-box');
  assert.equal(box.visible, false);
  life.strikes = 2;
  life.minutes += 1;
  run(home, 0.1);
  assert.equal(box.visible, true);
  // It stands on the floor: you cannot walk through it.
  const p = home.things.box.pos;
  const c = home.constrain(p.x, p.z, p.x + 0.6, p.z);
  assert.ok(Math.hypot(c.x - p.x, c.z - p.z) > 0.1);
});

test('Mom shouts about school, louder the second time; from work she telephones', () => {
  const life = fakeLife({ day: 2, minutes: 8 * 60 + 10 });
  const { ctx, log } = fakeCtx(life);
  const home = createHome(ctx);
  inside(home);
  assert.equal(home.call('school1'), true);
  const first = said(log, 'Mom').at(-1);
  assert.ok(MOM_SHOUT.school1.some((l) => fill(l, { day: 2 }) === first));
  assert.ok(/TUESDAY/.test(first), first);
  home.call('school2');
  const second = said(log, 'Mom').at(-1);
  assert.equal(second, second.toUpperCase(), 'shouted');
  // Napped through it: she has gone to work, so the telephone rings instead.
  life.minutes = 10 * 60;
  run(home, 0.1);
  home.call('school2');
  assert.equal(home.ringing, true);
  home.use('phone');
  assert.equal(home.ringing, false);
  assert.ok(MOM_SHOUT.phone.includes(said(log, 'Mom').at(-1)));
});

test('the telephone rings until answered, at most 25 seconds; otherwise a dead line', () => {
  const life = fakeLife({ minutes: 15 * 60 + 30 });
  const { ctx, log } = fakeCtx(life);
  const home = createHome(ctx);
  inside(home);
  home.use('phone');
  assert.ok(PHONE.dead.includes(log.lines.at(-1).text), 'nobody is calling');
  home.call('work1');
  assert.equal(home.things.phone.label(), HOME_PROMPTS.phoneAnswer);
  run(home, 10);
  assert.ok(log.sounds.filter((s) => s === 'ring').length >= 3);
  home.use('phone');
  assert.equal(said(log, PHONE.callers.work).length, 1);
  home.call('workMissed');
  run(home, 26);
  assert.equal(home.ringing, false);
  assert.ok(PHONE.stopped.includes(log.lines.at(-1).text));
  assert.equal(said(log, PHONE.callers.work).length, 1, 'nobody answered the second time');
});

test('a polite knock: open the door, a look through the peephole, or say nothing', () => {
  const life = fakeLife({ minutes: 9 * 60 });
  const { ctx, controls, log } = fakeCtx(life);
  const home = createHome(ctx);
  inside(home);
  let escorted = 0;
  home.on('escorted', () => escorted++);
  home.call('walk1');
  assert.ok(log.sounds.includes('knock'));
  assert.equal(home.things.frontDoor.label(), HOME_PROMPTS.openDoor);
  assert.equal(home.things.peephole.enabled(), true);
  home.use('peephole');
  assert.equal(log.opened.at(-1).kind, 'paper');
  home.interact();
  assert.ok(Object.values(DOOR.peep).includes(log.lines.at(-1).text));
  // Say nothing: they go away.
  run(home, 15);
  assert.equal(home.visit, null);
  assert.ok(DOOR.gone.includes(log.lines.at(-1).text));
  assert.equal(home.things.frontDoor.label(), HOME_PROMPTS.leave);
  // walk2: the same one, with a colleague. This time open.
  home.call('walk2');
  run(home, 1);
  assert.equal(home.use('frontDoor'), true);
  assert.equal(home.visit.phase, 'talk');
  assert.equal(home.visitors.shown, 2, 'two of them on the step');
  assert.equal(controls.frozen, true);
  run(home, 8);
  assert.equal(home.visit, null);
  assert.equal(controls.frozen, false);
  assert.ok(said(log).length >= 2);
  run(home, 2);
  assert.equal(home.visitors.shown, 0, 'they stepped aside');
  assert.equal(escorted, 0);
});

test('walk3: they pound, they do not go away, and then they have a key', () => {
  const life = fakeLife({ minutes: 16 * 60 });
  const { ctx, controls, log } = fakeCtx(life);
  const home = createHome(ctx);
  inside(home);
  let escorted = 0;
  home.on('escorted', () => escorted++);
  home.call('walk3');
  assert.ok(log.sounds.includes('pound'));
  assert.equal(home.visit.who, 'officials');
  run(home, 19);
  assert.equal(home.visit.phase, 'knock', 'still there');
  run(home, 2);
  assert.ok(log.lines.some((l) => l.text === DOOR.key));
  run(home, 2);
  assert.equal(home.visit.phase, 'talk');
  assert.ok(home.set.group.getObjectByName('home-frontDoor').rotation.y < -0.5, 'the door opened by itself');
  run(home, 10);
  assert.equal(escorted, 1);
  assert.equal(controls.frozen, false);
  assert.ok(said(log, DOOR.speakers.officials).length >= 2);
  // Opened at once, and skipped with a key: escorted all the same, once.
  home.start({ mode: 'home' });
  home.call('walk3');
  home.use('frontDoor');
  assert.equal(home.interact(), true);
  assert.equal(escorted, 2);
  run(home, 5);
  assert.equal(escorted, 2);
});

test('missed things: a slip under the door, and small things outside at dusk and curfew', () => {
  const life = fakeLife({ minutes: 20 * 60 });
  const { ctx, log } = fakeCtx(life);
  const home = createHome(ctx);
  inside(home);
  home.call('walkMissed');
  assert.equal(home.things.slip.enabled(), true);
  home.use('slip');
  assert.deepEqual(log.opened.at(-1).lines, SLIP);
  assert.equal(home.things.slip.enabled(), false);
  home.call('dusk');
  assert.ok(OUTSIDE.dusk.includes(log.lines.at(-1).text));
  home.call('curfew');
  assert.ok(OUTSIDE.curfew.includes(log.lines.at(-1).text));
  assert.equal(home.call('blackout'), false, 'not the flat\'s to handle');
});

test('the light follows the hour: one lit window across the street after dark', () => {
  const life = fakeLife({ minutes: 10 * 60 });
  const { ctx } = fakeCtx(life);
  const home = createHome(ctx);
  inside(home);
  const lit = home.scene.getObjectByName('home-litWindow');
  const out = home.scene.getObjectByName('home-outside');
  const dayGlow = out.material.color.r;
  assert.equal(lit.visible, false);
  life.minutes = 22 * 60;
  run(home, 0.1);
  assert.equal(lit.visible, true);
  assert.ok(out.material.color.r < dayGlow * 0.5, 'dark outside');
});

test('the jar counts what you have; Mom can be talked to', () => {
  const life = fakeLife({ credits: 85 });
  const { ctx, log } = fakeCtx(life);
  const talks = [];
  ctx.talkTo = (id, opts) => talks.push({ id, opts }) > 0;
  life.moment = () => ({ weekday: 'MONDAY', clock: '07:00' });
  const home = createHome(ctx);
  inside(home);
  home.use('jar');
  assert.ok(log.lines.at(-1).text.includes('85'));
  assert.ok(home.scene.getObjectByName('home-coins').scale.y > 0.05);
  home.use('mom');
  assert.equal(talks.length, 1);
  assert.equal(talks[0].id, 'parent');
  assert.equal(talks[0].opts.place, 'home');
  assert.equal(talks[0].opts.about.person, 'mom');
  assert.equal(talks[0].opts.about.trust, 3);
  assert.equal(talks[0].opts.about.weekday, 'MONDAY');
});
