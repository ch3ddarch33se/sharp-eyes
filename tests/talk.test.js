import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemory } from '../src/game/memory.js';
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
  assert.deepEqual(r.acts, [{ id: 'citizen', place: 'nervous', act: 'leaves', where: '', about: null, fx: null, reason: 'search' }]);
  assert.deepEqual(r.log, ['box closed', 'mouse back', 'onClose', 'onAct']);
  assert.equal(r.closes[0].act, 'leaves');
  assert.equal(r.closes[0].byItself, true, 'nobody pressed Esc: one that comes now was meant for the conversation');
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
  assert.equal(r.closes[0].byItself, false, 'closed by the player');
  assert.deepEqual(r.acts, [{ id: 'neighbour', place: '', act: 'reports', where: '', about: null, fx: null, reason: 'danger' }]);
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
  assert.deepEqual(r.acts, [{ id: 'citizen', place: '', act: 'leaves', where: '', about: null, fx: {}, reason: '' }]);
});

test('what the game has settled is said in its own words, and no model is asked', async () => {
  const asked = [];
  const r = rig({ respond: async ({ text }) => { asked.push(text); return { text: 'MODEL', act: '' }; } });
  const heard = [];
  r.talk.open('kiosk', { about: { day: 2, minutes: 10 * 60 }, onReply: (x) => heard.push(x) });
  await r.box.say('what time is it');
  assert.match(r.box.lines.at(-1).text, /10:00/);
  await r.box.say('i want to report someone');
  await r.box.say('the man by the bench');
  assert.equal(heard.at(-1).fx.inform, true);
  assert.notEqual(r.box.lines.at(-1).text, 'MODEL');
  assert.deepEqual(asked, []);
  await r.box.say('are you happy');
  assert.deepEqual(asked, ['are you happy'], 'anything else is for the model');
  assert.equal(r.box.lines.at(-1).text, 'MODEL');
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

// --- December: about, fx, and acts that take the person somewhere ----------------------------------

// A hand-written engine that says what it was given and answers with what the test asks for.
function fakeDialogue({ reply = {}, odd = null } = {}) {
  const seen = { greeting: [], reply: [], reaction: [] };
  return {
    seen,
    has: () => true,
    name: () => 'Someone',
    hint: () => '',
    canLeave: (id) => id !== 'kiosk',
    greeting: (id, opts) => (seen.greeting.push(opts), 'Hello.'),
    reaction: (id, text, opts) => (seen.reaction.push(opts), odd),
    reply: (id, text, opts) => (seen.reply.push(opts), { text: 'Hand-written.', group: 'walk', ...reply }),
  };
}

function rigWith(dialogue, respond, more = {}) {
  const r = rig({ respond });
  const acts = [];
  const replies = [];
  const box = r.box;
  const talk = createTalk({
    talkBox: box,
    hud: { bandVisible: true, promptText: '', setPrompt() {}, setHint() {}, setBandVisible() {} },
    dialogue,
    text: { placeholder: '', leave: 'Leave' },
    releaseMouse() {},
    captureMouse() {},
    respond,
    ...more,
    onAct: (a) => acts.push(a),
    setTimer: (fn, ms) => {
      const t = { fn, ms, cleared: false };
      r.timers.push(t);
      return t;
    },
    clearTimer: (t) => {
      t.cleared = true;
    },
  });
  return { ...r, talk, acts, replies };
}

test('about goes to the greeting, the hand-written reply, the reaction and the model', async () => {
  const d = fakeDialogue();
  const asked = [];
  const r = rigWith(d, async (q) => (asked.push(q), null));
  const about = { role: 'elder', trust: 2 };
  r.talk.open('citizen', { place: 'block', about });
  await r.box.say('hello');
  assert.equal(d.seen.greeting[0].about, about);
  assert.equal(d.seen.reply[0].about, about);
  assert.deepEqual(d.seen.reply[0].history, [{ who: 'them', text: 'Hello.' }]);
  assert.equal(d.seen.reaction[0].about, about);
  assert.equal(asked[0].about, about);
});

test('the hand-written fx and topic always count; the model\'s act only when the hand-written has none', async () => {
  const fx = { suspect: 5 };
  const d = fakeDialogue({ reply: { fx } });
  const got = [];
  const r = rigWith(d, async () => ({ text: 'Come on, then.', act: 'goes', place: 'square' }));
  r.talk.open('citizen', { place: 'block', about: { role: 'adult' }, onReply: (x) => got.push(x) });
  await r.box.say('take me to the square');
  assert.equal(got[0].text, 'Come on, then.');
  assert.equal(got[0].fx, fx, 'fx at once, with the reply');
  assert.equal(got[0].group, 'walk');
  assert.equal(got[0].act, 'goes');
  assert.equal(r.box.inputOn, false, 'going ends the talk like leaving does');
  r.runTimers();
  assert.deepEqual(r.acts, [{ id: 'citizen', place: 'block', act: 'goes', where: 'square', about: { role: 'adult' }, fx, reason: '' }]);

  // The hand-written engine said they leave: the model's "follows" does not win.
  const d2 = fakeDialogue({ reply: { act: 'leaves', fx: { trust: 1 } } });
  const r2 = rigWith(d2, async () => ({ text: 'Lead on.', act: 'follows' }));
  r2.talk.open('citizen');
  await r2.box.say('come with me');
  r2.runTimers();
  assert.equal(r2.acts[0].act, 'leaves');
  assert.deepEqual(r2.acts[0].fx, { trust: 1 });
});

test('without a model the hand-written act and fx are used; the kiosk never follows anyone', async () => {
  const got = [];
  const d = fakeDialogue({ reply: { act: 'waits', fx: { ally: true } } });
  const r = rigWith(d, null);
  r.talk.open('citizen', { onReply: (x) => got.push(x) });
  await r.box.say('wait here');
  assert.equal(got[0].act, 'waits');
  assert.deepEqual(got[0].fx, { ally: true });
  r.runTimers();
  assert.equal(r.acts[0].act, 'waits');

  const r2 = rigWith(fakeDialogue(), async () => ({ text: 'FOLLOWING.', act: 'follows' }));
  r2.talk.open('kiosk');
  await r2.box.say('come with me');
  assert.equal(r2.timers.length, 0);
  const r3 = rigWith(fakeDialogue(), async () => ({ text: 'Somewhere.', act: 'goes' }));
  r3.talk.open('citizen');
  await r3.box.say('go somewhere');
  assert.equal(r3.timers.length, 0, 'going nowhere is not going');
});

test('a reaction carries its fx too', async () => {
  const got = [];
  const d = fakeDialogue();
  d.reaction = () => ({ text: 'Not here.', act: 'reports', reason: 'danger', fx: { suspect: 20 } });
  const r = rigWith(d, null);
  r.talk.open('citizen', { onReply: (x) => got.push(x) });
  await r.box.say('anything');
  assert.deepEqual(got[0].fx, { suspect: 20 });
  r.runTimers();
  assert.equal(r.acts[0].act, 'reports');
  assert.deepEqual(r.acts[0].fx, { suspect: 20 });
});

test('the clock goes on while somebody types: every answer is asked for with the time it is now', async () => {
  const d = fakeDialogue();
  const asked = [];
  let minutes = 8 * 60 + 46;
  const r = rigWith(d, async (q) => (asked.push(q), null), { now: () => ({ minutes, clock: `${minutes}` }) });
  r.talk.open('parent', { place: 'home', about: { person: 'mom', role: 'parent', minutes, clock: '526' } });
  await r.box.say('what time is it');
  minutes = 9 * 60 + 30;
  await r.box.say('and now?');
  assert.deepEqual(asked.map((q) => q.about.minutes), [526, 570]);
  assert.equal(d.seen.reply[1].about.clock, '570');
  assert.equal(asked[1].about.person, 'mom', 'the rest of what is known stays');
});

test('what somebody calls out between conversations is theirs: they remember it, and in the middle of one it is their next line', async () => {
  const d = fakeDialogue();
  const asked = [];
  const memory = createMemory();
  const r = rigWith(d, async (q) => (asked.push(q), null), { memory });
  assert.equal(r.talk.said('mom', 'IT IS QUARTER TO NINE.', { day: 1 }), false, 'nobody is talking: it wants a caption');
  r.talk.open('parent', { place: 'home', about: { person: 'mom', role: 'parent', day: 1 } });
  await r.box.say('what did you just say');
  assert.ok(asked[0].history.some((h) => h.who === 'them' && h.text === 'IT IS QUARTER TO NINE.' && h.when === 'today'));
  assert.equal(r.talk.said('mom', 'SHOES!', { day: 1 }), true, 'it is in the box already');
  assert.equal(r.talk.said('walker3', 'Morning.', { day: 1 }), false);
  await r.box.say('ok');
  assert.ok(asked[1].history.some((h) => h.text === 'SHOES!' && !h.when));
  assert.ok(!asked[1].history.some((h) => h.text === 'Morning.'));
});
