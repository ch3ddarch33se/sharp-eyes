// The game's side of AI dialogue. The browser only ever talks to /api/chat on its own site.
//
// The rule: a hand-written line is always ready, and the player never waits for nothing.
//   - The game asks /api/chat once, in the background, whether a model is set up. A web page
//     instead of an answer (local preview) or "no": the model is off and every reply is the
//     hand-written line, at once. No answer at all (offline, a slow start): also off, and
//     asked again later, a few times.
//   - When a model is set up, a reply may take up to the timeout; any error, timeout or
//     refusal gives the hand-written line. Two failed or slow replies in a row, or four
//     failures in all, switch the model off for the session.
//   - "Too many requests" is not a failure: the model is skipped until the wait is over.
//   - A line or a reply the server threw away for its content (422: an odd line, real outside
//     help, or words the provider would not take) is not a failure either: the hand-written
//     line is used, and the model stays on.
//   - Odd lines (homework, insults...) are never sent: src/game/talk.js answers them itself.
//     Nor are earlier odd lines sent along as the conversation so far.
//   - The answer may say what the person does: walks off ('leaves'), reports the player
//     ('reports'), comes along ('follows'), waits ('waits') or goes somewhere ('goes', with `place`).
//   - About the person, only ids and small numbers are sent (see aboutForServer).

import { offTopic } from './topicGuard.js';

const PROBE_TIMEOUT_MS = 4000; // never blocks the player
const PROBE_RETRY_MS = 15000;
const PROBE_RETRIES = 3;
const GRACE_MS = 700; // on top of the server's own timeout
export const MAX_WAIT_MS = 6000; // the longest the player ever waits before the hand-written line
const SLOW_MS = 3500; // a reply slower than this is used, but counts against the model
const MAX_FAILURES = 4;
const MAX_PAUSE_MS = 120000;
const ACTS = new Set(['', 'leaves', 'reports', 'follows', 'waits', 'goes']);

// A number from 0 to 999 that stays the same for the same person: the server picks their way of
// talking by it. Made from the person's key (a string, or an object with key/id/seed/name).
export function whoNumber(person) {
  const key = person && typeof person === 'object' ? person.key ?? person.id ?? person.seed ?? person.name ?? '' : person;
  if (key === undefined || key === null || key === '') return undefined;
  let h = 0x811c9dc5;
  const s = String(key);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h % 1000;
}

// What the server is told about the person: ids and small numbers, nothing else. The server checks
// every one again. -> an object, or null when there is nothing to say.
export function aboutForServer(about) {
  if (!about || typeof about !== 'object') return null;
  const out = {};
  for (const k of ['role', 'errand', 'mood', 'me', 'carrying', 'act', 'to', 'at', 'on']) if (typeof about[k] === 'string' && about[k].length <= 24) out[k] = about[k];
  const int = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : undefined);
  const nums = { day: int(about.day, 1, 9999), minutes: int(about.minutes, 0, 1439), trust: int(about.trust, 0, 3), met: int(about.met, 0, 99), ahead: int(about.ahead, 0, 9) };
  for (const [k, v] of Object.entries(nums)) if (v !== undefined) out[k] = v;
  for (const k of ['walked', 'truant']) if (typeof about[k] === 'boolean') out[k] = about[k];
  // What they know about the player: ids only, at most four, the server checks them again.
  if (Array.isArray(about.knows)) {
    const knows = about.knows
      .filter((k) => k && typeof k.fact === 'string' && /^[a-z]{2,12}$/.test(k.fact))
      .slice(0, 4)
      .map((k) => ({ fact: k.fact, by: typeof k.by === 'string' && /^[a-z]{2,12}$/.test(k.by) ? k.by : 'self', days: int(Number(k.days) || 0, 0, 9) }));
    if (knows.length) out.knows = knows;
  }
  const who = Number.isInteger(about.who) && about.who >= 0 && about.who <= 999 ? about.who : whoNumber(about.person);
  if (who !== undefined) out.who = who;
  return Object.keys(out).length ? out : null;
}

// The conversation so far without the odd lines and the reactions to them (a sad line is left
// out too, but the kind answer to it stays).
export function plainHistory(history, classify = offTopic) {
  const out = [];
  let skipReply = false;
  for (const line of Array.isArray(history) ? history : []) {
    if (!line || typeof line.text !== 'string') continue;
    if (line.who === 'you') {
      let reason = '';
      try {
        reason = classify(line.text);
      } catch {
        reason = '';
      }
      skipReply = !!reason && reason !== 'hurt';
      if (reason) continue;
    } else if (skipReply) {
      skipReply = false;
      continue;
    }
    out.push(line);
  }
  return out;
}

export function createAiClient({
  url = '/api/chat',
  fetchImpl = (...a) => fetch(...a),
  isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false,
  skip = () => false, // (id) => true for characters who are never generated
  now = () => Date.now(),
} = {}) {
  let status = 'unknown'; // 'unknown' | 'on' | 'off'
  let streak = 0; // failed or slow replies in a row
  let failures = 0; // failed replies this session
  let calls = 0;
  let timeoutMs = 5000;
  let maxCalls = 60;
  let probing = null;
  let retryAt = Infinity; // when a probe that got no answer may be tried again
  let retries = 0;
  let pausedUntil = 0;
  let epoch = 0; // goes up on reset, so a late answer from before is ignored

  // -> { res, data } for a JSON answer, { none: true } when something else answered
  //    (there is no function at this address), null when nothing answered.
  async function getJson(input, init, ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      const res = await fetchImpl(input, { ...init, signal: controller.signal });
      const type = (res.headers && res.headers.get && res.headers.get('content-type')) || '';
      if (!/^application\/json\b/i.test(type)) return { none: true };
      const data = await res.json();
      return data && typeof data === 'object' ? { res, data } : { none: true };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function noAnswer() {
    status = 'off';
    probing = null;
    retryAt = retries < PROBE_RETRIES ? now() + PROBE_RETRY_MS : Infinity;
  }

  function probe() {
    if (probing) return probing;
    // After a check that got no answer, wait before asking again (and stop after a few).
    if (status === 'off' && now() < retryAt) return Promise.resolve(false);
    const mine = epoch;
    if (!isOnline()) {
      // No request was made, so there is nothing to space out: ask as soon as we are back.
      status = 'off';
      retryAt = 0;
      return Promise.resolve(false);
    }
    retryAt = Infinity;
    probing = getJson(url, { method: 'GET', headers: { Accept: 'application/json' } }, PROBE_TIMEOUT_MS).then((got) => {
      if (mine !== epoch) return false;
      if (!got) {
        retries += 1;
        noAnswer();
        return false;
      }
      const d = got.res && got.res.ok ? got.data : null;
      status = d && d.ok === true && d.ai === true ? 'on' : 'off';
      if (d && Number.isFinite(d.timeoutMs)) timeoutMs = Math.min(Math.max(d.timeoutMs, 1000), MAX_WAIT_MS - GRACE_MS);
      if (d && Number.isFinite(d.maxCalls)) maxCalls = Math.max(0, d.maxCalls);
      return status === 'on';
    });
    return probing;
  }

  function switchOff() {
    status = 'off';
    retryAt = Infinity;
  }

  return {
    get status() {
      return status;
    },
    get calls() {
      return calls;
    },
    probe,
    // A new player: counters start again and the site is asked afresh.
    reset() {
      epoch += 1;
      status = 'unknown';
      streak = 0;
      failures = 0;
      calls = 0;
      probing = null;
      retryAt = Infinity;
      retries = 0;
      pausedUntil = 0;
    },
    // -> { text, act, place? } from the model, or null: use the hand-written line. Never throws.
    async respond({ id, place = '', text, history = [], unlocked = [], about = null }) {
      // Asked in the background; this reply does not wait for the answer.
      if (status !== 'on') probe();
      if (status !== 'on' || skip(id) || calls >= maxCalls || now() < pausedUntil || !isOnline()) return null;
      const mine = epoch;
      const started = now();
      const short = aboutForServer(about);
      calls += 1;
      const got = await getJson(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          // The line just typed travels as `text`; history is what came before it.
          body: JSON.stringify({
            character: id,
            place,
            text,
            // Lines from an earlier talk keep their `when` ('today', 'yesterday', 'before').
            history: plainHistory(Array.isArray(history) ? history.slice(0, -1) : [])
              .slice(-6)
              .map((l) => (l.when ? { who: l.who, text: l.text, when: l.when } : { who: l.who, text: l.text })),
            unlocked,
            ...(short ? { about: short } : {}),
          }),
        },
        timeoutMs + GRACE_MS,
      );
      if (mine !== epoch) return null;
      const d = got && got.res ? got.data : null;
      const said = d && typeof d.reply === 'string' ? d.reply : d && typeof d.text === 'string' ? d.text : '';
      if (d && got.res.ok && d.ok === true && said.trim()) {
        streak = now() - started > SLOW_MS ? streak + 1 : 0;
        if (streak >= 2) switchOff(); // working, but too slow to keep a showcase moving
        const act = ACTS.has(d.act) ? d.act : '';
        if (act === 'goes') return typeof d.place === 'string' && /^[a-z]{2,12}$/.test(d.place) ? { text: said.trim(), act, place: d.place } : { text: said.trim(), act: '' };
        return { text: said.trim(), act };
      }
      // Thrown away for what it said, not because anything is broken.
      if (got && got.res && got.res.status === 422) return null;
      // Our own limiter said wait: skip the model for a while; it is not broken.
      if (got && got.res && got.res.status === 429 && d && (d.reason === 'rate' || d.reason === 'busy')) {
        const wait = Number(got.res.headers && got.res.headers.get && got.res.headers.get('retry-after')) || 60;
        pausedUntil = now() + Math.min(Math.max(wait, 1) * 1000, MAX_PAUSE_MS);
        return null;
      }
      streak += 1;
      failures += 1;
      if (streak >= 2 || failures >= MAX_FAILURES || (d && d.reason === 'not_configured')) switchOff();
      return null;
    },
  };
}
