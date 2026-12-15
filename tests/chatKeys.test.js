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
  let t = 1_000_000;
  const handle = createChatHandler({
    config: { ...AI, ...config },
    env: { ALIBABA_API_KEY: value },
    now: () => t,
    rng,
    log: (...a) => logs.push(a.join(' ')),
    fetchImpl: async (url, init) => {
      const key = init.headers.Authorization.slice('Bearer '.length);
      used.push(key);
      signals.push(init.signal);
      t += takes;
      const refusal = answer(key, used.length);
      if (refusal === 'down') throw new TypeError('fetch failed');
      if (refusal === 'hang') {
        await new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
      }
      const [status, code] = refusal || [200];
      return {
        ok: status === 200,
        status,
        json: async () => (status === 200 ? { choices: [{ message: { content: 'Look at the floor.' } }] } : { error: { code, message: `not allowed: ${key}` } }),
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
  assert.deepEqual((await say()).body, { ok: true, text: 'Look at the floor.' });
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

test('another key is tried only when the key was the problem', async () => {
  const calls = async (...refusal) => {
    const { say, used } = setup('a | b', { answer: (key) => (key === 'a' ? refusal : undefined) });
    return [(await say()).status, used.length];
  };
  for (const r of [[401, 'invalid_api_key'], [402], [403, 'access_denied'], [403, 'AllocationQuota.FreeTierOnly'], [404, 'model_not_found'], [429], [400, 'Arrearage']]) {
    assert.deepEqual(await calls(...r), [200, 2], r.join(' '));
  }
  for (const r of [[400, 'DataInspectionFailed'], [400], [413], [500], [503]]) assert.deepEqual(await calls(...r), [502, 1], r.join(' '));
  // No connection, or no answer: the others would fare no better.
  for (const [trouble, status] of [['down', 502], ['hang', 504]]) {
    const { say, used } = setup('a | b', { answer: () => trouble, config: { timeoutMs: 20 } });
    assert.equal((await say()).status, status);
    assert.equal(used.length, 1, trouble);
  }
});

test('one time limit covers the whole request, not one for each key', async () => {
  const { say, used, signals } = setup('a | b', { answer: (key) => (key === 'a' ? [401, 'invalid_api_key'] : 'hang'), config: { timeoutMs: 20 } });
  assert.equal((await say()).status, 504);
  assert.deepEqual(used, ['a', 'b']);
  assert.equal(signals[0], signals[1]);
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
