import test from 'node:test';
import assert from 'node:assert/strict';
import { createTalk, readingPause } from '../src/game/talk.js';
import { createDialogue, REASONS } from '../src/game/dialogue.js';
import { CHARACTERS } from '../src/data/dialogue/index.js';
import { REACTIONS } from '../src/data/dialogue/reactions.js';

// The typed text is the reason ("danger" -> 'danger'); anything else is ordinary talk.
const byWord = (text) => (REASONS.includes(String(text).trim()) ? String(text).trim() : '');
const tick = () => new Promise((r) => setImmediate(r));

function rig({ respond = null } = {}) {
  const log = [];
  const timers = [];
  const box = {
    isOpen: false,
    lines: [],
    inputOn: true,
    opts: null,
    open(o) {
      this.isOpen = true;
      this.opts = o;
      this.inputOn = true;
    },
    addLine(l) {
      this.lines.push(l);
    },
    setBusy() {},
    setInputEnabled(on) {
      this.inputOn = on !== false;
    },
    close() {
      this.isOpen = false;
      log.push('box closed');
    },
    // Esc or the Leave button, as the real box does it.
    leave() {
      const done = this.opts.onClose;
      this.close();
      done();
    },
    say(text) {
      this.lines.push({ who: 'you', text });
      return this.opts.onSend(text);
    },
  };
  const hud = { bandVisible: true, promptText: '', setPrompt() {}, setHint() {}, setBandVisible() {} };
  const acts = [];
  const closes = [];
  const talk = createTalk({
    talkBox: box,
    hud,
    dialogue: createDialogue(CHARACTERS, { rng: () => 0, classify: byWord }),
    text: { placeholder: '', leave: 'Leave' },
    releaseMouse() {},
    captureMouse: () => log.push('mouse back'),
    respond,
    onClose: (was) => {
      closes.push(was);
      log.push('onClose');
    },
    onAct: (a) => {
      acts.push(a);
      log.push('onAct');
    },
    setTimer: (fn, ms) => {
      const t = { fn, ms, cleared: false };
      timers.push(t);
      return t;
    },
    clearTimer: (t) => {
      t.cleared = true;
    },
  });
  const runTimers = () => timers.filter((t) => !t.cleared).forEach((t) => t.fn());
  return { talk, box, log, acts, closes, timers, runTimers };
}

test('ordinary talk is unchanged: a hand-written reply, nothing ends', async () => {
  const r = rig();
  assert.ok(r.talk.open('citizen', { place: '' }));
  await r.box.say('why are the tiles red');
  const last = r.box.lines.at(-1);
  assert.equal(last.who, 'them');
  assert.ok(CHARACTERS.citizen.groups.find((g) => g.id === 'tiles').lines.includes(last.text));
  assert.equal(r.timers.length, 0);
  assert.ok(r.box.inputOn);
  r.box.leave();
  assert.deepEqual(r.acts, []);
  assert.equal(r.closes[0].act, '');
});

test('a first odd question: a reaction, and the talk goes on', async () => {
  const r = rig();
  r.talk.open('citizen');
  await r.box.say('homework');
  assert.ok(REACTIONS.citizen.homework.first.includes(r.box.lines.at(-1).text));
  assert.equal(r.timers.length, 0);
  assert.ok(r.talk.current);
});

test('asked again, they walk off: input off, the box closes by itself, onAct once after', async () => {
  const r = rig();
  r.talk.open('citizen', { place: 'nervous' });
  await r.box.say('homework');
  await r.box.say('search');
  const said = r.box.lines.at(-1).text;
  assert.equal(r.box.inputOn, false);
  assert.equal(r.timers.length, 1);
  assert.equal(r.timers[0].ms, readingPause(said));
  assert.ok(r.box.isOpen, 'the line stays up to be read');
  await r.box.say('hello again'); // typing after the last word does nothing
  assert.equal(r.box.lines.at(-1).text, 'hello again');
  r.runTimers();
  assert.equal(r.box.isOpen, false);
  assert.deepEqual(r.acts, [{ id: 'citizen', place: 'nervous', act: 'leaves', reason: 'search' }]);
  assert.deepEqual(r.log, ['box closed', 'mouse back', 'onClose', 'onAct']);
  assert.equal(r.closes[0].act, 'leaves');
  r.runTimers();
  r.talk.close();
  assert.equal(r.acts.length, 1, 'onAct only once');
});

test('a dangerous question is reported at once; Esc closes before the pause ends', async () => {
  const r = rig();
  r.talk.open('neighbour');
  await r.box.say('danger');
  assert.equal(r.timers.length, 1);
  r.box.leave();
  assert.ok(r.timers[0].cleared);
  assert.deepEqual(r.acts, [{ id: 'neighbour', place: '', act: 'reports', reason: 'danger' }]);
  r.runTimers();
  assert.equal(r.acts.length, 1);
});

test('the kiosk never walks away, but it reports', async () => {
  const r = rig();
  r.talk.open('kiosk');
  await r.box.say('rude');
  await r.box.say('homework');
  await r.box.say('trick');
  assert.equal(r.timers.length, 0);
  await r.box.say('danger');
  r.runTimers();
  assert.deepEqual(r.acts.map((a) => a.act), ['reports']);
});

test('a sad line is met with kindness and never ends the talk', async () => {
  const r = rig();
  r.talk.open('citizen');
  await r.box.say('homework');
  await r.box.say('hurt');
  assert.equal(r.timers.length, 0);
  assert.ok(REACTIONS.citizen.hurt.first.includes(r.box.lines.at(-1).text));
  assert.ok(r.talk.current);
});

test('the pause is 1.2 s plus 45 ms a character, at most 5 s', () => {
  assert.equal(readingPause(''), 1200);
  assert.equal(readingPause('x'.repeat(20)), 2100);
  assert.equal(readingPause('x'.repeat(500)), 5000);
});

test('odd lines never reach the model: a person reacts at once', async () => {
  const asked = [];
  for (const reason of REASONS) {
    const r = rig({ respond: async ({ text }) => asked.push(text) && { text: 'From the model.', act: '' } });
    r.talk.open('citizen');
    await r.box.say(reason);
    assert.ok(REACTIONS.citizen[reason].first.includes(r.box.lines.at(-1).text), reason);
  }
  assert.deepEqual(asked, []);
});

test('something to add after the greeting', () => {
  const r = rig();
  r.talk.open('kiosk', { also: 'A CONCERN HAS BEEN LOGGED.' });
  assert.equal(r.box.lines.length, 2);
  assert.equal(r.box.lines[1].text, 'A CONCERN HAS BEEN LOGGED.');
});

test('for ordinary talk the model\'s reply and act are used, as long as the act is a real one', async () => {
  const r = rig({ respond: async ({ text }) => ({ text: text === 'hello' ? 'Go away.' : 'Fine.', act: text === 'hello' ? 'leaves' : 'nonsense' }) });
  r.talk.open('citizen');
  await r.box.say('nice day'); // the model said act 'nonsense': treated as nothing
  assert.equal(r.box.lines.at(-1).text, 'Fine.');
  assert.equal(r.timers.length, 0);
  await r.box.say('hello');
  r.runTimers();
  assert.deepEqual(r.acts, [{ id: 'citizen', place: '', act: 'leaves', reason: '' }]);
});

test('the model cannot make the kiosk walk off', async () => {
  const r = rig({ respond: async () => ({ text: 'GOODBYE.', act: 'leaves' }) });
  r.talk.open('kiosk');
  await r.box.say('hello');
  assert.equal(r.timers.length, 0);
});

test('no reply from the model: the reaction is used', async () => {
  const r = rig({ respond: async () => null });
  r.talk.open('neighbour');
  await r.box.say('danger');
  r.runTimers();
  assert.equal(r.acts[0].act, 'reports');
});

test('a player who leaves before the answer arrives causes no act', async () => {
  let release;
  const r = rig({ respond: () => new Promise((res) => (release = res)) });
  r.talk.open('citizen');
  const pending = r.box.say('how do we get past the fence');
  await tick();
  r.box.leave();
  release({ text: 'I am telling.', act: 'reports' });
  await pending;
  assert.equal(r.timers.length, 0);
  assert.deepEqual(r.acts, []);
  assert.equal(r.closes.length, 1);
  assert.equal(r.closes[0].act, '');
});
