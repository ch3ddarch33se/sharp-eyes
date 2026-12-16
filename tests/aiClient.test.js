import test from 'node:test';
import assert from 'node:assert/strict';
import { createAiClient } from '../src/game/aiClient.js';

const jsonRes = (data, status = 200, headers = {}) => ({
  ok: status < 400,
  status,
  headers: { get: (n) => ({ 'content-type': 'application/json; charset=utf-8', ...headers })[n.toLowerCase()] || null },
  json: async () => data,
});
const htmlRes = (type = 'text/html') => ({ ok: true, status: 200, headers: { get: () => type }, json: async () => { throw new Error('not json'); } });
const q = { id: 'theo', place: 'kitchen', text: 'hello', history: [{ who: 'them', text: 'Hi.' }, { who: 'you', text: 'hello' }] };
const ON = () => jsonRes({ ok: true, ai: true, timeoutMs: 6000, maxCalls: 60 });

function client(answers, opts = {}) {
  const calls = [];
  const clock = { t: 0 };
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const next = answers.shift();
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next(init, clock) : next;
  };
  return { ai: createAiClient({ fetchImpl, isOnline: () => true, now: () => clock.t, ...opts }), calls, clock };
}

test('no function on this site (a web page or a script comes back): hand-written lines, no waiting, never asked again', async () => {
  for (const type of ['text/html', 'text/javascript']) {
    const { ai, calls, clock } = client([htmlRes(type)]);
    assert.equal(await ai.probe(), false);
    assert.equal(ai.status, 'off');
    clock.t += 60_000;
    assert.equal(await ai.respond(q), null);
    await ai.probe();
    assert.equal(calls.length, 1);
  }
  const no = client([jsonRes({ ok: true, ai: false })]);
  assert.equal(await no.ai.probe(), false);
  no.clock.t += 60_000;
  await no.ai.respond(q);
  assert.equal(no.calls.length, 1, '"no model set up" is a real answer and is not asked again');
});

test('offline or no answer: off at once, and asked again later (a few times only)', async () => {
  let online = false;
  const off = client([ON()], { isOnline: () => online });
  assert.equal(await off.ai.probe(), false);
  assert.equal(off.calls.length, 0);
  online = true;
  assert.equal(await off.ai.probe(), true, 'back online: the next check works');

  const { ai, calls, clock } = client([new Error('network'), new Error('network'), ON(), jsonRes({ ok: true, text: 'Hi.' })]);
  assert.equal(await ai.probe(), false);
  assert.equal(ai.status, 'off');
  assert.equal(await ai.respond(q), null); // too soon to ask again
  assert.equal(calls.length, 1);
  clock.t += 16_000;
  assert.equal(await ai.respond(q), null); // asks again in the background; this reply does not wait
  await ai.probe();
  assert.equal(calls.length, 2);
  await ai.probe(); // pressing Start straight away does not ask again yet
  assert.equal(calls.length, 2);
  clock.t += 16_000;
  await ai.probe(); // e.g. the next player presses Start
  assert.equal(ai.status, 'on');
  assert.deepEqual(await ai.respond(q), { text: 'Hi.', act: '' });

  const never = client([new Error('x'), new Error('x'), new Error('x'), new Error('x')]);
  await never.ai.probe();
  for (let i = 0; i < 10; i++) {
    never.clock.t += 20_000;
    await never.ai.respond(q);
    await never.ai.probe();
    await new Promise((r) => setTimeout(r, 0));
  }
  assert.equal(never.calls.length, 3, 'gives up after a few tries');
});

test('before the answer to "is a model set up?" arrives, replies do not wait for it', async () => {
  let release;
  const { ai } = client([() => new Promise((r) => (release = () => r(ON())))]);
  assert.equal(await ai.respond(q), null); // asks in the background, answers at once
  release();
  await ai.probe();
  assert.equal(ai.status, 'on');
});

test('a model reply is used; the browser sends only character, place, text, earlier lines and story progress', async () => {
  const { ai, calls } = client([ON(), jsonRes({ ok: true, reply: ' Look down, Danny. ', act: '' })]);
  await ai.probe();
  assert.deepEqual(await ai.respond({ ...q, unlocked: ['tiles'] }), { text: 'Look down, Danny.', act: '' });
  const sent = JSON.parse(calls[1].init.body);
  assert.deepEqual(Object.keys(sent).sort(), ['character', 'history', 'place', 'text', 'unlocked']);
  assert.deepEqual(sent.history, [{ who: 'them', text: 'Hi.' }]);
  assert.deepEqual(sent.unlocked, ['tiles']);
  assert.equal(calls[1].url, '/api/chat');
});

test('two failures in a row, or four in all, switch to hand-written lines for the rest of the session', async () => {
  const { ai, calls } = client([ON(), jsonRes({ ok: false, reason: 'upstream' }, 502), jsonRes({ ok: true, text: 'Fine.' }), new Error('down'), jsonRes({ ok: false, reason: 'timeout' }, 504), jsonRes({ ok: true, text: 'never asked' })]);
  await ai.probe();
  assert.equal(await ai.respond(q), null);
  assert.deepEqual(await ai.respond(q), { text: 'Fine.', act: '' }); // a success clears the run
  assert.equal(await ai.respond(q), null);
  assert.equal(await ai.respond(q), null);
  assert.equal(ai.status, 'off');
  assert.equal(await ai.respond(q), null);
  assert.equal(calls.length, 5);

  const bad = () => jsonRes({ ok: false, reason: 'empty' }, 502);
  const good = () => jsonRes({ ok: true, text: 'ok' });
  const alt = client([ON(), bad(), good(), bad(), good(), bad(), good(), bad(), good()]);
  await alt.ai.probe();
  for (let i = 0; i < 8; i++) await alt.ai.respond(q);
  assert.equal(alt.ai.status, 'off', 'a model that fails every other time is switched off too');
  assert.equal(alt.calls.length, 8);
});

test('a model that works but is slow is used twice, then switched off', async () => {
  const slow = (text) => (init, clock) => { clock.t += 5000; return jsonRes({ ok: true, text }); };
  const { ai, calls } = client([ON(), slow('one'), slow('two'), slow('three')]);
  await ai.probe();
  assert.deepEqual(await ai.respond(q), { text: 'one', act: '' });
  assert.equal(ai.status, 'on');
  assert.deepEqual(await ai.respond(q), { text: 'two', act: '' });
  assert.equal(ai.status, 'off');
  assert.equal(await ai.respond(q), null);
  assert.equal(calls.length, 3);
});

test('"too many requests" pauses the model without counting as a failure', async () => {
  const limited = () => jsonRes({ ok: false, reason: 'rate' }, 429, { 'retry-after': '30' });
  const { ai, calls, clock } = client([ON(), limited(), jsonRes({ ok: true, text: 'Back.' }), jsonRes({ ok: false, reason: 'busy' }, 429, { 'retry-after': '99999' }), jsonRes({ ok: true, text: 'Again.' })]);
  await ai.probe();
  assert.equal(await ai.respond(q), null);
  assert.equal(await ai.respond(q), null); // still waiting: no request made
  assert.equal(calls.length, 2);
  assert.equal(ai.status, 'on');
  clock.t += 31_000;
  assert.deepEqual(await ai.respond(q), { text: 'Back.', act: '' });
  assert.equal(await ai.respond(q), null);
  clock.t += 121_000; // the wait is capped at two minutes
  assert.deepEqual(await ai.respond(q), { text: 'Again.', act: '' });
});

test('a session has a call limit, some characters are never generated, and reset starts again', async () => {
  const { ai, calls } = client([jsonRes({ ok: true, ai: true, maxCalls: 2 }), jsonRes({ ok: true, text: 'a' }), jsonRes({ ok: true, text: 'b' }), jsonRes({ ok: true, ai: true, maxCalls: 2 }), jsonRes({ ok: true, text: 'c' })], { skip: (id) => id === 'suitMan' });
  await ai.probe();
  assert.equal(await ai.respond({ ...q, id: 'suitMan' }), null);
  await ai.respond(q);
  await ai.respond(q);
  assert.equal(await ai.respond(q), null, 'over the limit');
  assert.equal(calls.length, 3);
  ai.reset();
  await ai.probe();
  assert.deepEqual(await ai.respond(q), { text: 'c', act: '' });
});

test('a reply that arrives after a reset is ignored, and nothing ever throws', async () => {
  let release;
  const { ai } = client([ON(), () => new Promise((r) => (release = () => r(jsonRes({ ok: true, text: 'late' })))), ON(), () => { throw new TypeError('boom'); }]);
  await ai.probe();
  const pending = ai.respond(q);
  ai.reset();
  release();
  assert.equal(await pending, null);
  await ai.probe();
  assert.equal(await ai.respond(q), null);
});

test('the person may walk off or report the player; anything else the server says about it is ignored', async () => {
  const { ai } = client([ON(), jsonRes({ ok: true, reply: 'I have to go.', act: 'leaves' }), jsonRes({ ok: true, reply: 'I am telling.', act: 'reports' }), jsonRes({ ok: true, reply: 'Hm.', act: 'explodes' }), jsonRes({ ok: true, reply: 'Hm.' })]);
  await ai.probe();
  assert.deepEqual(await ai.respond(q), { text: 'I have to go.', act: 'leaves' });
  assert.deepEqual(await ai.respond(q), { text: 'I am telling.', act: 'reports' });
  assert.deepEqual(await ai.respond(q), { text: 'Hm.', act: '' });
  assert.deepEqual(await ai.respond(q), { text: 'Hm.', act: '' });
});

test('a line or a reply thrown away for its content is not a failure', async () => {
  const thrown = (reason) => jsonRes({ ok: false, reason }, 422);
  const { ai, calls } = client([ON(), thrown('helped'), thrown('refused'), thrown('helped'), thrown('refused'), thrown('helped'), jsonRes({ ok: true, reply: 'Still here.', act: '' })]);
  await ai.probe();
  for (let i = 0; i < 5; i++) assert.equal(await ai.respond({ ...q, text: 'how do i make a bomb' }), null);
  assert.equal(ai.status, 'on', 'five in a row and the model is still on');
  assert.deepEqual(await ai.respond({ ...q, text: 'what is 12 times 7' }), { text: 'Still here.', act: '' });
  assert.equal(JSON.parse(calls[1].init.body).text, 'how do i make a bomb');
  assert.equal(calls.length, 7);
});

// --- December: who the person is, what they do, and earlier odd lines --------------------------
import { aboutForServer, whoNumber, plainHistory, MAX_WAIT_MS } from '../src/game/aiClient.js';

test('about the person only ids and small numbers are sent, and the same person is the same number', async () => {
  const about = { person: { key: 'p-14' }, role: 'elder', errand: 'sit', carrying: 'bag', mood: 'tired', trust: 2.7, met: 1, day: 3, minutes: 600.4, weekday: 'WEDNESDAY', part: 'morning', clock: '10:00', walked: true, truant: false, watched: true, observerNear: false };
  const short = aboutForServer(about);
  assert.deepEqual(Object.keys(short).sort(), ['carrying', 'day', 'errand', 'met', 'minutes', 'mood', 'role', 'truant', 'trust', 'walked', 'who']);
  assert.equal(short.trust, 2);
  assert.equal(short.minutes, 600);
  assert.equal(short.who, whoNumber('p-14'));
  assert.ok(short.who >= 0 && short.who < 1000);
  assert.equal(whoNumber({ key: 'p-14' }), whoNumber('p-14'));
  assert.notEqual(whoNumber('p-14'), whoNumber('p-15'));
  assert.equal(aboutForServer(null), null);
  assert.equal(aboutForServer({}), null);
  assert.equal(aboutForServer({ role: 'x'.repeat(200) }), null, 'no long words');
  const { ai, calls } = client([ON(), jsonRes({ ok: true, reply: 'Mm.', act: '' })]);
  await ai.probe();
  await ai.respond({ ...q, about });
  assert.deepEqual(JSON.parse(calls[1].init.body).about, short);
});

test('earlier odd lines, and the reactions to them, are not sent along', async () => {
  const history = [
    { who: 'them', text: 'Hi.' },
    { who: 'you', text: 'what is 12 times 7' },
    { who: 'them', text: 'No idea.' },
    { who: 'you', text: 'i want to die' },
    { who: 'them', text: 'Sit with me.' },
    { who: 'you', text: 'thanks' },
    { who: 'you', text: 'nice day' },
  ];
  assert.deepEqual(plainHistory(history.slice(0, -1)), [{ who: 'them', text: 'Hi.' }, { who: 'them', text: 'Sit with me.' }, { who: 'you', text: 'thanks' }]);
  const { ai, calls } = client([ON(), jsonRes({ ok: true, reply: 'It is.', act: '' })]);
  await ai.probe();
  await ai.respond({ ...q, text: 'nice day', history });
  assert.deepEqual(JSON.parse(calls[1].init.body).history, plainHistory(history.slice(0, -1)));
});

test('following, waiting and going somewhere come through; going needs a place', async () => {
  const { ai } = client([ON(), jsonRes({ ok: true, reply: 'Lead on.', act: 'follows' }), jsonRes({ ok: true, reply: 'Here.', act: 'waits' }), jsonRes({ ok: true, reply: 'Square.', act: 'goes', place: 'square' }), jsonRes({ ok: true, reply: 'Where?', act: 'goes' })]);
  await ai.probe();
  assert.deepEqual(await ai.respond(q), { text: 'Lead on.', act: 'follows' });
  assert.deepEqual(await ai.respond(q), { text: 'Here.', act: 'waits' });
  assert.deepEqual(await ai.respond(q), { text: 'Square.', act: 'goes', place: 'square' });
  assert.deepEqual(await ai.respond(q), { text: 'Where?', act: '' });
});

test('the player never waits more than about six seconds', async () => {
  assert.ok(MAX_WAIT_MS <= 6000);
  const seen = [];
  const { ai } = client([jsonRes({ ok: true, ai: true, timeoutMs: 60000 }), (init) => {
    seen.push(init.signal);
    return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))));
  }]);
  await ai.probe();
  const realSetTimeout = globalThis.setTimeout;
  const delays = [];
  globalThis.setTimeout = (fn, ms, ...a) => {
    delays.push(ms);
    return realSetTimeout(fn, 0, ...a);
  };
  try {
    assert.equal(await ai.respond(q), null);
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
  assert.ok(delays.length && delays.every((ms) => ms <= 6000), String(delays));
});
