import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatHandler } from '../api/_core.js';
import { AI } from '../api/_config.js';
import { parseKeys } from '../api/_keys.js';

// Made-up keys, as many as a long list would have.
const LIST = Array.from({ length: 18 }, (_, i) => `fake-${String.fromCharCode(97 + i)}`);
const SITE = 'sharp-eyes.example.app';
const headers = { origin: `https://${SITE}`, host: SITE, 'content-type': 'application/json' };

// `answer(key, call)` decides what the provider says to a key: nothing for a good reply,
// [status, code], 'hang' for no answer, 'down' for no connection. `used` is the key each call
// carried, in order, and `signals` is what would cut that call short.
function setup(value, { answer = () => {}, config, rng = () => 0, takes = 0 } = {}) {
  const used = [];
  const signals = [];
  const logs = [];
  let t = 1_000_000; // what the test adds to the real clock
  const handle = createChatHandler({
    config: { ...AI, ...config },
    env: { ALIBABA_API_KEY: value },
    now: () => t + Date.now(),
    rng,
    log: (...a) => logs.push(a.join(' ')),
    fetchImpl: async (url, init) => {
      const key = init.headers.Authorization.slice('Bearer '.length);
      used.push(key);
      signals.push(init.signal);
      t += takes;
      const refusal = answer(key, used.length);
      if (refusal === 'down') throw new TypeError('fetch failed');
      if (refusal === 'hang' || typeof refusal === 'number') {
        await new Promise((resolve, reject) => {
          if (refusal !== 'hang') setTimeout(resolve, refusal); // an answer, after this many ms
          init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
        });
      }
      const [status, code, message = `not allowed: ${key}`] = (Array.isArray(refusal) && refusal) || [200];
      return {
        ok: status === 200,
        status,
        json: async () => (status === 200 ? { choices: [{ message: { content: 'Look at the floor.' } }] } : { error: { code, message } }),
      };
    },
  });
  let visitor = 0;
  const say = () => {
    visitor += 1;
    return handle({ method: 'POST', headers, body: { character: 'kiosk', place: 'day', text: 'hello', history: [] }, ip: `10.0.0.${visitor % 250}` });
  };
  return { handle, say, used, signals, logs, tick: (ms) => (t += ms) };
}

test('a list of keys is read however it was pasted', () => {
  for (const sep of [' | ', '|', ',', ', ', ';', '\n', ' \r\n', ' ']) assert.deepEqual(parseKeys(LIST.join(sep)), LIST, JSON.stringify(sep));
  assert.deepEqual(parseKeys(`"${LIST.join(' | ')}"`), LIST, 'with the quotes of an env file');
  assert.deepEqual(parseKeys(`ALIBABA_API_KEY="${LIST.join(' | ')}"`), LIST, 'the whole line of an env file');
  assert.deepEqual(parseKeys('fake-a= | fake=b'), ['fake-a=', 'fake=b'], 'a "=" that is part of a key stays');
  assert.deepEqual(parseKeys(` ${LIST[0]}\n`), [LIST[0]]);
  assert.deepEqual(parseKeys('a | b | a | | b'), ['a', 'b'], 'no repeats, no blanks');
  assert.deepEqual(parseKeys('a | bé | c\u0000'), ['a'], 'nothing that cannot go in a header');
  for (const none of [undefined, null, '', '  ', ' | | ', '""']) assert.deepEqual(parseKeys(none), []);
});

test('every key in the list is used, in turn, one to a request', async () => {
  const { say, used } = setup(LIST.join(' | '));
  for (let i = 0; i < LIST.length; i++) assert.equal((await say()).status, 200);
  assert.deepEqual(used, LIST);
  await say();
  assert.equal(used.at(-1), LIST[0], 'then round again');
  // Another copy of the function starts somewhere else and still gets round to all of them.
  const other = setup(LIST.join(' | '), { rng: () => 0.5 });
  for (let i = 0; i < LIST.length; i++) await other.say();
  assert.equal(other.used[0], LIST[9]);
  assert.deepEqual([...other.used].sort(), LIST);
  const last = setup(LIST.join(' | '), { rng: () => 0.999999 });
  assert.equal((await last.say()).status, 200);
});

test('a refused key is passed over at once: the player still gets a reply', async () => {
  const { say, used, logs, tick } = setup('a | b | c', { answer: (key) => (key === 'a' ? [401, 'invalid_api_key'] : undefined) });
  assert.deepEqual((await say()).body, { ok: true, reply: 'Look at the floor.', act: '' });
  assert.deepEqual(used, ['a', 'b']);
  assert.deepEqual(logs, ['chat: key 1 of 3: provider answered 401 invalid_api_key'], 'known by its place, never by itself');
  // It sits out, for longer than a busy one, and the others take turns without it...
  tick(AI.keyBusyMs);
  for (let i = 0; i < 5; i++) await say();
  assert.deepEqual(used.slice(2), ['c', 'b', 'c', 'b', 'c']);
  // ...until it is due back.
  tick(AI.keyRefusedMs);
  await say();
  assert.deepEqual(used.slice(7), ['a', 'b']);
});

test('a key that is only busy is back sooner', async () => {
  let busy = true;
  const { say, used, tick } = setup('a | b', { answer: (key) => (key === 'a' && busy ? [429, 'Throttling'] : undefined) });
  assert.equal((await say()).status, 200);
  assert.deepEqual(used, ['a', 'b']);
  busy = false;
  await say();
  assert.equal(used.at(-1), 'b');
  tick(AI.keyBusyMs);
  await say();
  assert.equal(used.at(-1), 'a');
  assert.ok(AI.keyBusyMs < AI.keyRefusedMs);
});

test('another key is tried when the key or the provider was the problem, not the request', async () => {
  const calls = async (...refusal) => {
    const { say, used } = setup('a | b', { answer: (key) => (key === 'a' ? refusal : undefined) });
    return [(await say()).status, used.length];
  };
  for (const r of [[401, 'invalid_api_key'], [402], [403, 'access_denied'], [403, 'AllocationQuota.FreeTierOnly'], [404, 'model_not_found'], [429], [400, 'Arrearage'], [500], [502], [503, 'ServiceUnavailable']]) {
    assert.deepEqual(await calls(...r), [200, 2], r.join(' '));
  }
  for (const r of [[400], [400, 'InvalidParameter'], [413], [422]]) assert.deepEqual(await calls(...r), [502, 1], r.join(' '));
  assert.deepEqual(await calls(400, 'DataInspectionFailed'), [422, 1], 'the words were refused: another key would say the same');
  // No connection, or no answer within keyTryMs: the next key.
  for (const trouble of ['down', 'hang']) {
    const { say, used } = setup('a | b', { answer: (key) => (key === 'a' ? trouble : undefined), config: { keyTryMs: 10 } });
    assert.equal((await say()).status, 200, trouble);
    assert.deepEqual(used, ['a', 'b'], trouble);
  }
});

test('one time limit covers the whole request, not one for each key', async () => {
  const { say, used } = setup('a | b', { answer: (key) => (key === 'a' ? [401, 'invalid_api_key'] : 'hang'), config: { timeoutMs: 40, keyMinMs: 10 } });
  const t0 = Date.now();
  assert.equal((await say()).status, 504);
  assert.ok(Date.now() - t0 < 1000);
  assert.deepEqual(used, ['a', 'b']);
});

test('the first key fails with 500, the second answers; the first sits out for a while', async () => {
  const { say, used, logs, tick } = setup('a | b', { answer: (key) => (key === 'a' ? [500, 'InternalError'] : undefined) });
  assert.deepEqual((await say()).body, { ok: true, reply: 'Look at the floor.', act: '' });
  assert.deepEqual(used, ['a', 'b']);
  assert.deepEqual(logs, ['chat: key 1 of 2: provider answered 500 InternalError']);
  await say();
  assert.deepEqual(used.slice(2), ['b'], 'a sits out');
  tick(AI.keyDownMs);
  await say();
  assert.deepEqual(used.slice(3), ['a', 'b'], 'and is back after keyDownMs');
  assert.ok(AI.keyDownMs < AI.keyBusyMs);
});

test('the first key does not answer, the second does, within the time limit', async () => {
  const config = { keyTryMs: 15, timeoutMs: 2000, keyMinMs: 5 };
  const { say, used, signals, logs, tick } = setup('a | b', { answer: (key) => (key === 'a' ? 'hang' : undefined), config });
  const t0 = Date.now();
  assert.deepEqual((await say()).body, { ok: true, reply: 'Look at the floor.', act: '' });
  assert.ok(Date.now() - t0 < 1000, 'the second key was asked after keyTryMs, not at the end');
  assert.deepEqual(used, ['a', 'b']);
  assert.equal(signals[0].aborted, true, 'the call given up on is cut off');
  assert.equal(signals[1].aborted, false);
  assert.deepEqual(logs, ['chat: key 1 of 2: too slow, another key answered first']);
  await say();
  assert.equal(used.at(-1), 'b', 'the silent key sits out');
  tick(AI.keyDownMs);
  await say();
  assert.deepEqual(used.slice(3), ['a', 'b'], 'and is tried again after keyDownMs');
});

test('a slow key is not cut off when another is asked: the first answer wins', async () => {
  const config = { keyTryMs: 20, timeoutMs: 2000, keyMinMs: 5 };
  // Slow but first: its answer is used, the second call is dropped, and neither sits out.
  const slow = setup('a | b', { answer: (key) => (key === 'a' ? 60 : 'hang'), config });
  assert.deepEqual((await slow.say()).body, { ok: true, reply: 'Look at the floor.', act: '' });
  assert.deepEqual(slow.used, ['a', 'b']);
  assert.deepEqual(slow.signals.map((s) => s.aborted), [false, true]);
  assert.deepEqual(slow.logs, []);
  // The second fails while the first is still thinking: the first is waited for.
  const second = setup('a | b', { answer: (key) => (key === 'a' ? 60 : [500]), config });
  assert.equal((await second.say()).status, 200);
  assert.deepEqual(second.logs, ['chat: key 2 of 2: provider answered 500']);
  // Two slow ones and a quick third.
  const third = setup('a | b | c', { answer: (key) => (key === 'c' ? undefined : 'hang'), config });
  assert.equal((await third.say()).status, 200);
  assert.deepEqual(third.used, ['a', 'b', 'c']);
  assert.deepEqual(third.signals.map((s) => s.aborted), [true, true, false]);
});

test('when every key is down: three tries at most, then the hand-written line', async () => {
  const five = 'a | b | c | d | e';
  const errors = setup(five, { answer: () => [503] });
  assert.deepEqual((await errors.say()).body, { ok: false, reason: 'upstream' });
  assert.equal(errors.used.length, AI.keysPerRequest);
  assert.equal(AI.keysPerRequest, 3);
  const gone = setup(five, { answer: () => 'down' });
  assert.deepEqual((await gone.say()).body, { ok: false, reason: 'upstream' });
  assert.equal(gone.used.length, 3);
  // No answer from any of them: another is asked every keyTryMs, but not with too little time left.
  const config = { keyTryMs: 40, timeoutMs: 100, keyMinMs: 40 };
  const silent = setup(five, { answer: () => 'hang', config });
  assert.deepEqual((await silent.say()).body, { ok: false, reason: 'timeout' });
  assert.deepEqual(silent.used, ['a', 'b'], 'about 20 ms left for a third: not started');
  assert.ok(silent.signals.every((s) => s.aborted));
});

test('a single key that does not answer is given the whole time limit', async () => {
  const { say, used, signals } = setup('only', { answer: () => 'hang', config: { keyTryMs: 5, timeoutMs: 60 } });
  const t0 = Date.now();
  assert.deepEqual((await say()).body, { ok: false, reason: 'timeout' });
  assert.ok(Date.now() - t0 >= 50, 'not cut off at keyTryMs');
  assert.equal(used.length, 1);
  assert.equal(signals[0].aborted, true);
});

test('words the provider will not take do not count against the key', async () => {
  const words = 'why are the tiles red';
  const { handle, used, logs } = setup('a | b', { answer: (key, n) => (n === 1 ? [400, null, 'Input text data may contain inappropriate content.'] : undefined) });
  const ask = (text) => handle({ method: 'POST', headers, body: { character: 'kiosk', place: 'day', text, history: [] }, ip: '10.1.1.1' });
  assert.deepEqual((await ask(words)).body, { ok: false, reason: 'refused' });
  await ask('hello');
  await ask('hello');
  assert.deepEqual(used, ['a', 'b', 'a'], 'a did not sit out');
  assert.ok(!logs.join('\n').includes('inappropriate') && !logs.join('\n').includes(words));
});

test('every timer is cleared, whatever happens', async () => {
  const realSet = globalThis.setTimeout;
  const realClear = globalThis.clearTimeout;
  const live = new Set();
  globalThis.setTimeout = (fn, ms) => {
    const id = realSet(() => {
      live.delete(id);
      fn();
    }, ms);
    live.add(id);
    return id;
  };
  globalThis.clearTimeout = (id) => {
    live.delete(id);
    realClear(id);
  };
  try {
    for (const answer of [() => undefined, () => [401], () => [500], () => 'down', (k) => (k === 'a' ? 'hang' : undefined), () => [400, null, 'sensitive']]) {
      const { say } = setup('a | b | c', { answer, config: { keyTryMs: 5, timeoutMs: 100, keyMinMs: 1 } });
      await say();
      assert.equal(live.size, 0, String(answer));
    }
  } finally {
    globalThis.setTimeout = realSet;
    globalThis.clearTimeout = realClear;
  }
});

test('the player does not wait while the whole list is tried', async () => {
  const { say, used } = setup(LIST.join(' | '), { answer: () => [401, 'invalid_api_key'], takes: 600 });
  assert.deepEqual((await say()).body, { ok: false, reason: 'upstream' });
  assert.equal(used.length, 3, 'asked at 0, 0.6 and 1.2 seconds, then no more');
  // The next request goes on from there instead of starting again.
  await say();
  assert.deepEqual(used, LIST.slice(0, 6));
});

test('when every key has been refused, a request asks once and no more', async () => {
  const { handle, say, used, tick } = setup('a | b | c', { answer: () => [429, 'insufficient_quota'] });
  assert.deepEqual((await say()).body, { ok: false, reason: 'quota' });
  assert.deepEqual(used, ['a', 'b', 'c']);
  tick(1000);
  for (let i = 0; i < 3; i++) {
    assert.equal((await say()).status, 502);
    assert.equal(used.length, 4 + i);
    tick(1000);
  }
  assert.deepEqual(used.slice(3), ['a', 'b', 'c'], 'the one due back first');
  assert.equal((await handle({ method: 'GET', headers: {} })).body.ai, true);
  // A busy key is due back before a refused one, whoever's turn it would have been.
  const mixed = setup('a | b', { answer: (key) => (key === 'a' ? [401, 'invalid_api_key'] : [429]) });
  await mixed.say();
  mixed.tick(1000);
  await mixed.say();
  assert.deepEqual(mixed.used, ['a', 'b', 'b']);
});

test('a single key is tried every time, as if there were no list', async () => {
  let bad = true;
  const { say, used, logs } = setup('only', { answer: () => (bad ? [401, 'invalid_api_key'] : undefined) });
  assert.equal((await say()).status, 502);
  bad = false;
  assert.equal((await say()).status, 200, 'it does not sit out');
  assert.equal(used.length, 2);
  assert.deepEqual(logs, ['chat: provider answered 401 invalid_api_key']);
});

test('no key of a list reaches a reply, an error or the log, nor does the size of the list reach the page', async () => {
  for (const refusal of [undefined, [401, 'fake-a'], [403, 'x'], [429], [500], 'hang']) {
    const { handle, say, logs } = setup(LIST.join(' | '), { answer: () => refusal, config: { timeoutMs: 20 } });
    const shown = JSON.stringify([await say(), await handle({ method: 'GET', headers: {} })]);
    for (const key of LIST) assert.ok(!shown.includes(key) && !logs.join('\n').includes(key), String(refusal));
    assert.ok(!/\b18\b/.test(shown));
  }
});
