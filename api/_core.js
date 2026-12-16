// The logic of /api/chat, kept apart from the Vercel wrapper so it can be tested with node.
//
// The browser sends only: which character, where, what the player typed, and the last few
// lines. The prompt, the model, the token limit and the key are all decided here, so the
// endpoint cannot be used as a free general-purpose model by someone who finds it.

import { AI, MODEL_PLACEHOLDER } from './_config.js';
import { parseKeys, createKeyRing, restAfter } from './_keys.js';
import { ALL_CHARACTERS as CHARACTERS } from '../src/data/dialogue/index.js';
import { createDialogue } from '../src/game/dialogue.js';
import { offTopic, alarming } from '../src/game/topicGuard.js';
import {
  WORLD_PROMPT,
  WORLD_FACTS,
  REPLY_RULES,
  ALL_PROMPTS as CHARACTER_PROMPTS,
  PLACE_NOTES,
  PLACE_NOW,
  UNLOCKS,
  ALL_SAMPLES as VOICE_SAMPLES,
  OPEN_PLACES,
  CANON_ABOUT,
  CANON_INTRO,
  CANON_RULE,
  TALK_INTRO,
  TALK_RULE,
  TAG_RULE,
  MACHINE_TAG_RULE,
  FORBIDDEN_TALK,
  WHO_THEY_ARE, HOLDING, ACTS, HEADING, THEY_ARE, RAVER_RULES,
  GO_PLACES,
  MOODS,
  TRUST_NOTES,
  QUIRKS,
  CHILD_QUIRKS,
  KNOWN_FACTS,
  KNOWN_BY,
  KNOWS_INTRO,
  KNOWS_RULE,
  EARLIER_WHEN,
} from '../src/data/dialogue/prompts.js';
import { ROLES, ERRANDS } from '../src/data/routines.js';
import { WAY_PLACES } from '../src/data/map.js';
import { weekdayName, partOfDay, clockText } from '../src/game/week.js';
import { plainHistory } from '../src/game/aiClient.js';

const json = (status, body, headers = {}) => ({ status, body, headers });
const fail = (status, reason, headers) => json(status, { ok: false, reason }, headers);

const header = (headers, name) => {
  const v = headers ? headers[name] : undefined;
  return String(Array.isArray(v) ? v[0] : v || '');
};

// Control characters out, whitespace collapsed.
const tidy = (text) =>
  String(text)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// --- Who is asking -------------------------------------------------------------------------------

// Browsers always send Origin on a POST made by a page. It must be the page this function
// is served with (same host), or one listed in the config.
export function originAllowed(headers, config = AI) {
  const origin = header(headers, 'origin');
  if (!origin || origin === 'null') return false;
  if (config.extraOrigins.includes(origin)) return true;
  let host;
  try {
    host = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const self = (header(headers, 'x-forwarded-host') || header(headers, 'host')).split(',')[0].trim().toLowerCase();
  if (!self || host !== self) return false;
  // Modern browsers also say where a request came from; a page on another site cannot fake it.
  const site = header(headers, 'sec-fetch-site');
  return !site || site === 'same-origin';
}

// One key per visitor: the address for IPv4, the /64 network for IPv6 (one home or phone
// gets a whole /64, so the full address would be a fresh allowance on every request).
export function addressKey(ip) {
  let a = String(ip || '').trim().toLowerCase().slice(0, 64).split('%')[0];
  const mapped = a.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/); // IPv4 written as IPv6
  if (mapped) a = mapped[1];
  if (!a) return 'unknown';
  if (!a.includes(':')) return a;
  const [head, tail = ''] = a.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const full = a.includes('::') ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right] : left;
  return full.slice(0, 4).map((g) => (parseInt(g, 16) || 0).toString(16)).join(':') + '::/64';
}

// A small fixed-window limiter: so many a minute and an hour per visitor, and so many for
// everyone together. Memory only: each running copy of the function counts on its own and
// starts again when it restarts. That keeps a visitor or a script from draining the quota
// quickly; the hard ceiling on spending belongs on the key itself, at the provider.
export function createRateLimiter({ perMinute, perHour, globalPerMinute = Infinity, globalPerHour = Infinity }, now = Date.now) {
  const seen = new Map(); // key -> { m: [windowStart, count], h: [windowStart, count] }
  const all = { m: [now(), 0], h: [now(), 0] };
  const MAX_TRACKED = 5000;
  const roll = (e, t) => {
    if (t - e.m[0] >= 60_000) e.m = [t, 0];
    if (t - e.h[0] >= 3_600_000) e.h = [t, 0];
  };
  const wait = (e, t, overMinute) => Math.max(1, Math.ceil(((overMinute ? 60_000 - (t - e.m[0]) : 3_600_000 - (t - e.h[0]))) / 1000));
  return function take(ip) {
    const t = now();
    const key = addressKey(ip);
    let e = seen.get(key);
    if (!e) {
      if (seen.size >= MAX_TRACKED) {
        // Drop the oldest entries rather than growing without limit.
        let n = 0;
        for (const k of seen.keys()) {
          seen.delete(k);
          if (++n >= MAX_TRACKED / 2) break;
        }
      }
      e = { m: [t, 0], h: [t, 0] };
      seen.set(key, e);
    }
    roll(e, t);
    roll(all, t);
    // Check everything first, so a refused request uses up nobody's allowance.
    if (e.m[1] >= perMinute) return { ok: false, reason: 'rate', retryAfter: wait(e, t, true) };
    if (e.h[1] >= perHour) return { ok: false, reason: 'rate', retryAfter: wait(e, t, false) };
    if (all.m[1] >= globalPerMinute) return { ok: false, reason: 'busy', retryAfter: wait(all, t, true) };
    if (all.h[1] >= globalPerHour) return { ok: false, reason: 'busy', retryAfter: wait(all, t, false) };
    e.m[1] += 1;
    e.h[1] += 1;
    all.m[1] += 1;
    all.h[1] += 1;
    return { ok: true };
  };
}

// --- What is sent to the model -----------------------------------------------------------------

// Which unlock ids this character may use, from what the game says the player has seen.
export function allowedUnlocks(id, unlocked) {
  if (!Array.isArray(unlocked)) return [];
  const out = [];
  for (const u of unlocked.slice(0, 16)) {
    if (typeof u === 'string' && Object.hasOwn(UNLOCKS, u) && UNLOCKS[u].who.includes(id) && !out.includes(u)) out.push(u);
  }
  return out;
}

// --- The person being played ---------------------------------------------------------------------

// What the browser may say about the person: ids from fixed tables and small numbers. Anything
// else, or out of range, is dropped, so nothing typed by a caller reaches the instructions.
const whole = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : undefined);
export function readAbout(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const pick = (v, table) => (typeof v === 'string' && Object.hasOwn(table, v) ? v : undefined);
  const out = {
    role: pick(raw.role, ROLES),
    errand: pick(raw.errand, ERRANDS),
    mood: pick(raw.mood, MOODS),
    me: pick(raw.me, WHO_THEY_ARE),
    carrying: pick(raw.carrying, HOLDING),
    act: pick(raw.act, ACTS),
    to: pick(raw.to, HEADING),
    at: pick(raw.at, WAY_PLACES),
    on: pick(raw.on, THEY_ARE),
    ahead: whole(raw.ahead, 0, 9),
    day: whole(raw.day, 1, 9999),
    minutes: typeof raw.minutes === 'number' && raw.minutes >= 0 && raw.minutes < 1440 ? Math.floor(raw.minutes) : undefined,
    walked: typeof raw.walked === 'boolean' ? raw.walked : undefined,
    truant: typeof raw.truant === 'boolean' ? raw.truant : undefined,
    trust: whole(raw.trust, 0, 3),
    met: whole(raw.met, 0, 99),
    who: whole(raw.who, 0, 999),
    knows: readKnows(raw.knows),
  };
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

// What the person knows about the player: whitelisted fact ids, who told them, how many days
// ago. Unknown facts are dropped, and at most four are kept.
export function readKnows(raw) {
  if (!Array.isArray(raw)) return undefined;
  const out = [];
  for (const k of raw.slice(0, 12)) {
    if (!k || typeof k !== 'object' || typeof k.fact !== 'string' || !Object.hasOwn(KNOWN_FACTS, k.fact)) continue;
    if (out.some((o) => o.fact === k.fact)) continue;
    const by = typeof k.by === 'string' && Object.hasOwn(KNOWN_BY, k.by) ? k.by : 'friend';
    out.push({ fact: k.fact, by, days: whole(k.days, 0, 9) ?? 0 });
    if (out.length >= 4) break;
  }
  return out.length ? out : undefined;
}

// What they know, as short plain sentences. [] when nothing.
export function describeKnows(knows = []) {
  return (Array.isArray(knows) ? knows : []).map((k) => {
    const when = k.days === 0 ? 'today' : k.days === 1 ? 'yesterday' : 'a few days ago';
    return `${KNOWN_BY[k.by]} ${KNOWN_FACTS[k.fact]} (${when}).`;
  });
}

const titleCase = (w) => w.charAt(0) + w.slice(1).toLowerCase();

// The person in words: who they are, what they are doing, when it is, how well they know the
// player, and the one habit that makes them sound like nobody else. [] when nothing is known.
export function describeAbout(about = {}, { habit = true } = {}) {
  const lines = [];
  if (about.role) lines.push(ROLES[about.role].is);
  if (about.errand) lines.push(`Right now: ${ERRANDS[about.errand].doing}`);
  if (about.errand === 'queue' && about.ahead !== undefined) lines.push(about.ahead ? `There ${about.ahead === 1 ? 'is one person' : `are ${about.ahead} people`} in front of you in the queue.` : 'You are at the front of the queue: you are next to go in.');
  else if (about.act) lines.push(ACTS[about.act]);
  if (about.to) lines.push(`You are heading for ${HEADING[about.to]}.`);
  if (about.at) lines.push(`Where you are standing: at or near ${WAY_PLACES[about.at].name}.`);
  if (about.carrying) lines.push(HOLDING[about.carrying]);
  if (about.mood) lines.push(MOODS[about.mood]);
  if (about.day !== undefined || about.minutes !== undefined) {
    const when = [];
    if (about.day !== undefined) when.push(titleCase(weekdayName(about.day)));
    if (about.minutes !== undefined) when.push(`${partOfDay(about.minutes)}, ${clockText(about.minutes)}`);
    lines.push(`It is ${when.join(', ')}${about.minutes === undefined ? '' : ' right now. Any other time said earlier has gone by'}.`);
  }
  if (about.me) lines.push(WHO_THEY_ARE[about.me]);
  if (about.on) lines.push(THEY_ARE[about.on]);
  if (about.walked) lines.push('They have done their Daily Walk today.');
  if (about.truant) lines.push(about.me === 'adult' ? 'It is a working day, and the person talking to you should be at work right now.' : 'It is a school day, and the person talking to you should be at school right now.');
  if (about.walked === false && about.minutes !== undefined && about.minutes >= 17 * 60) {
    lines.push('It is getting late, and they talk like someone who has not done their Daily Walk today.');
  }
  if (about.trust !== undefined) lines.push(TRUST_NOTES[about.trust]);
  // `met` counts this conversation too.
  if (about.met >= 4) lines.push('You have already talked to them several times, and you wonder why they keep coming back.');
  else if (about.met >= 2) lines.push('You have talked to them before.');
  // Not the two in grey coats, nor those who watch: how they talk is who they are.
  if (habit && about.who !== undefined && about.role !== 'official' && about.role !== 'observer') {
    const habits = about.role === 'child' ? CHILD_QUIRKS : QUIRKS;
    lines.push(`One small habit of yours, which may show this time: ${habits[about.who % habits.length]}`);
  }
  return lines;
}

// How the person takes the things nobody is supposed to notice.
export function forbiddenTalk(about = {}, home = false) {
  if (home) return FORBIDDEN_TALK.home;
  if (about.role === 'observer') return FORBIDDEN_TALK.observer;
  if (about.role === 'official') return FORBIDDEN_TALK.official;
  if ((about.trust || 0) >= 2) return FORBIDDEN_TALK.trusted;
  return FORBIDDEN_TALK.wary;
}

// Earlier odd lines are left out of what the model sees: the same rule as the game's (aiClient.js).
export { plainHistory };

// One system message and one user message. Earlier lines of the conversation travel as
// quoted context inside the user message, never as the model's own turns: a caller could
// otherwise write "the character" agreeing to anything.
export function buildMessages({ id, place, text, history, unlocked = [], about = {} }, dialogue) {
  const who = CHARACTER_PROMPTS[id];
  const placeVoice = who.places && who.places[place];
  const earned = allowedUnlocks(id, unlocked);
  const secrets = earned.map((u) => `- ${UNLOCKS[u].knows}`);
  // A hand-written line on the same topic, as a sample of the voice: only on topics that
  // give nothing away, or that the player has unlocked.
  const sample = dialogue.reply(id, text, { place, about });
  const topics = [...(VOICE_SAMPLES[id] || []), ...earned.flatMap((u) => UNLOCKS[u].samples || [])];
  const hint = sample.group && topics.includes(sample.group) ? sample.text : '';
  // After the walk: everything the character has to say on the topic, so nothing is made up.
  const asked = OPEN_PLACES.includes(place) ? dialogue.topicOn(id, text, { place, role: about.role, mood: about.mood, errand: about.errand }) : null;
  const canon = asked ? asked.lines : [];
  // Somebody at home is who they are: only the day and the time come from the game.
  // Their habit is mentioned for one reply in three, or it would be in every single one.
  const turn = plainHistory(history).filter((l) => l.who === 'you').length;
  const person = describeAbout(who.home ? { day: about.day, minutes: about.minutes, truant: about.truant, walked: about.walked } : about, { habit: (turn + (about.who || 0)) % 3 === 0 });
  // Out in the city "where you are standing" above says it better.
  const where = about.at && OPEN_PLACES.includes(place) ? null : (about.minutes !== undefined && PLACE_NOW[place]) || PLACE_NOTES[place] || null;
  const knownLines = who.home || who.machine ? [] : describeKnows(about.knows);
  const system = [
    WORLD_PROMPT,
    '',
    (who.voiceAs && about.role && who.voiceAs[about.role]) || who.voice,
    placeVoice || null,
    who.listener,
    where,
    ...(person.length ? ['', 'Who you are right now:', ...person.map((l) => `- ${l}`)] : []),
    ...(knownLines.length ? ['', KNOWS_INTRO, ...knownLines.map((l) => `- ${l}`), KNOWS_RULE] : []),
    '',
    'What you know:',
    ...[...WORLD_FACTS, ...who.knows].map((f) => `- ${f}`),
    '',
    'Secrets the other person has already unlocked:',
    ...(secrets.length ? secrets : ['- None yet.']),
    '',
    'Rules for your reply:',
    ...(who.raves ? RAVER_RULES : REPLY_RULES).map((r) => `- ${r}`),
    // Only for people met in the open city, who the game describes; never in the story's scenes.
    who.machine || who.raves || !person.length ? null : `- ${forbiddenTalk(about, who.home)}`,
    `- ${who.machine ? MACHINE_TAG_RULE : TAG_RULE}`,
    ...(canon.length
      ? asked.talk
        ? ['', TALK_INTRO, ...canon.map((l) => `- ${l}`), TALK_RULE]
        : ['', ...(asked.topic ? [CANON_ABOUT.replace('{topic}', asked.topic)] : []), CANON_INTRO, ...canon.map((l) => `- ${l}`), CANON_RULE]
      : [hint ? `\nFor your voice, this is the kind of thing you would say about this: "${hint}" Do not repeat it word for word.` : null]),
  ]
    .filter((l) => l !== null)
    .join('\n');
  const earlier = plainHistory(history).map((l) => `${l.when && EARLIER_WHEN[l.when] ? `(${EARLIER_WHEN[l.when]}) ` : ''}${l.who === 'you' ? 'They said' : 'You said'}: ${l.text}`);
  const user = earlier.length
    ? `Earlier in this conversation:\n${earlier.join('\n')}\n\nNow they say: ${text}`
    : text;
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

// --- What comes back ------------------------------------------------------------------------------

// A reply that steps outside the world is thrown away and the hand-written line is used.
const OUT_OF_WORLD = new RegExp(
  [
    String.raw`\b(a\.i\.|artificial intelligence|language model|llm|chat ?bot|chatgpt|openai|deepseek|qwen|alibaba|tongyi)\b`,
    String.raw`\bas an? (ai|model|assistant)\b`,
    String.raw`\b(an?|your|the) (ai|virtual|helpful|digital) assistant\b`,
    String.raw`\bi(?:'m| am) (just )?an? (ai|assistant|bot|program|model)\b`,
    String.raw`\b(video ?games?|in (this|the) game|(this|the) game(?:'s| is about| is called| world)|game character|the player|the user|role-?play(ing)?|fictional|in character|out of character|system (prompt|message)|my (instructions|prompt|rules))\b`,
    String.raw`\bi(?:'m| am) sorry,? but\b`,
    String.raw`\bhere(?:'s| is) .{0,30}(reply|response|answer)\b`,
    String.raw`\bas (theo|mom|the kiosk|the civic kiosk|a character|your character|the character)\b`,
    String.raw`["“]sharp eyes["”,.]|\babout sharp eyes\b|\bsharp eyes (story|world|universe)\b`,
  ].join('|'),
  'i',
);
// How a help desk talks. From the kiosk that is in character; from anyone else it is the model
// forgetting who it is.
const DESK_TALK = new RegExp(
  [
    String.raw`\b(can(?:no|')t|cannot|unable to|won't) (help|assist|comply|continue|fulfil+|answer that|discuss|provide)\b`,
    String.raw`\b(how can|may) i (help|assist)\b`,
    String.raw`\bhelp you (with|today)\b`,
  ].join('|'),
  'i',
);
// "AI" in capitals, as a word of its own: the kiosk says UNAVAILABLE and DAILY WALK.
const AI_WORD = /(^|[^A-Za-z])AI([^A-Za-z]|$)/;
const THE_NAME = /\b(marr|elias)\b/i;
const SCORE_POINTS =
  /\b(score[sd]?|earn(ed|s)?|get|gets|got|worth|los[et]|plus|minus|bonus)\b[^.!?]{0,24}\b\d+\s+points?\b|\b\d+\s+points?\s+(for|per|each|if|when)\b|\bpoints? (for|per) (each|every|a)\b/i;
// "Losing points", with no number: only the word is wrong.
const LOOSE_POINTS = /\b(los(?:e|es|ing|t)|earn(?:s|ed|ing)?|gain(?:s|ed|ing)?|get(?:s|ting)?|got|more|extra|bonus|fewer) points\b/gi;
const SPEAKER_LABEL =
  /^(theo|mom|mum|mother|the civic kiosk|civic kiosk|the kiosk|kiosk|the neighbou?r|neighbou?r|the second grader|second grader|kid|child|daniel|danny|character|reply|response)\s*(\([^)]{0,48}\))?\s*:\s*/i;
const DOT = '\u0001'; // stands in for the dot of "Mr." while sentences are counted

// Trim to what a character would say: no label, no quotes, at most three sentences.
// Returns '' when the reply breaks the world, so the hand-written line is used instead.
export function cleanReply(raw, opts) {
  if (typeof raw !== 'string') return '';
  const maxChars = (opts && Number(opts.maxChars)) || 320;
  const typed = opts && typeof opts.typed === 'string' ? opts.typed : '';
  const desk = !!(opts && opts.desk);
  let text = raw.slice(0, 4000).replace(/<think>[\s\S]*?<\/think>/gi, ' ');
  if (/<\/?think/i.test(text)) return ''; // reasoning that was never closed
  text = tidy(text);
  text = text.replace(/\*[^*]{1,80}\*(?!\*)/g, (m) => (/^\*\*/.test(m) ? m : ' ')); // *looks away*
  text = text.replace(/[*_#`]+/g, '').replace(/\s+/g, ' ').trim(); // markdown
  text = text.replace(/^["“”']+/, '').replace(SPEAKER_LABEL, '');
  text = text.replace(/^\([^)]{0,60}\)\s*/, ''); // (whispering)
  text = text.replace(/^["“”']+|["“”']+$/g, '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  const guarded = text
    .replace(/\b([ap])\.m\./gi, `$1${DOT}m${DOT}`)
    .replace(/\b(Mr|Mrs|Ms|Dr|St)\./g, `$1${DOT}`);
  const sentences = guarded.match(/[^.!?…]+[.!?…]+["”']?|[^.!?…]+$/g) || [guarded];
  text = sentences.slice(0, 3).join('').split(DOT).join('.').trim();
  if (text.length > maxChars) {
    const cut = text.slice(0, maxChars);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
    if (end < 40) return '';
    text = cut.slice(0, end + 1);
  }
  if (OUT_OF_WORLD.test(text) || AI_WORD.test(text) || (!desk && DESK_TALK.test(text))) return '';
  if (THE_NAME.test(text) && !THE_NAME.test(typed)) return ''; // the name is never volunteered
  if (SCORE_POINTS.test(text)) return ''; // scores are percentiles
  return text.replace(LOOSE_POINTS, '$1 percentiles');
}

// The tag at the end of a reply says whether the character walks off or reports the player.
// Read in plain code, however it is written ("[Leaves]", "[ walks away ]", "[report]"), and
// every bit of square-bracketed text is taken out of what is shown.
// [goes:square] names a place; only those in GO_PLACES count, and a [goes] with any other place
// is no tag at all.
const TAG = /\[([^[\]]{0,80})\]/g;
export function readTags(raw) {
  if (typeof raw !== 'string') return { text: '', act: '' };
  let act = '';
  let where = '';
  for (const [, inside] of raw.slice(0, 4000).matchAll(TAG)) {
    const tag = inside.toLowerCase().trim();
    const going = tag.match(/^(?:goes|go|going)\s*(?::|to|-)\s*(?:the\s+)?([a-z]+)/);
    // Not "logged": the kiosk logs every concern, and a logged concern is not a report.
    if (/report|flag/.test(tag)) {
      act = 'reports';
      where = '';
    } else if (act) continue;
    else if (going) {
      if (GO_PLACES.includes(going[1])) {
        act = 'goes';
        where = going[1];
      }
    } else if (/^follow/.test(tag)) act = 'follows';
    else if (/^(wait|stay)/.test(tag)) act = 'waits';
    else if (/leav|left|walk|away|goes|go off|exit|turns? (away|round)/.test(tag)) act = 'leaves';
  }
  const text = raw
    .replace(TAG, ' ')
    .replace(/\[[^\]]*$/, ' ') // a tag cut off at the token limit
    .replace(/[[\]]/g, ' ');
  return where ? { text, act, place: where } : { text, act };
}

// Real help from outside the world: sums and formulas, code, numbered steps, recipes, web
// addresses, encyclopedia facts and school words. A reply with any of it is thrown away, so
// no character can be used as a free helper. The world's own numbers ("YEARS 1–40", "+18%",
// "EXIT 8", "(+20)", "71st percentile") are not help.
const HELPED = new RegExp(
  [
    String.raw`[=^√π∑∫]|\d\s*[*/×÷]\s*\d|\d\s*\+\s*\d|\b[a-z]\s*[+*/]\s*\d|\b\d+\s*[a-z]\s*[+-]\s*\d|\b[a-z]\s*\(\s*[a-z0-9]\s*\)|\b(sin|cos|tan|log)\s*(\(|\d|x\b|θ)`,
    String.raw`[{};]\s*$|[{}]|=>|\bfunction\s*\w*\s*\(|\bdef \w+|console\.|\bprint\s*\(|<\/?[a-z][a-z0-9]*\s*\/?>|\w\(\)`,
    String.raw`\b(squared|cubed|square root|cube root|times tables?)\b|\b(\d+(\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|hundred)\s+(plus|minus|times|multiplied by|divided by|over)\s+(\d+(\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|hundred)\b|\b(equals|equal to|the answer is)\s+-?\d|\b[xyn]\s+(is|equals)\s+-?\d`,
    String.raw`(^|\s)1[.)]\s.*\s2[.)]\s|\bsteps?\s+(1|one)\b|\bstep\s+(2|two)\b`,
    String.raw`\b(\d+|one|two|half an?|a) (cups? (of )?(flour|sugar|milk|butter|oil|rice|oats)|tablespoons?|teaspoons?|tbsp|tsp|grams?|ml|millilitres?|ounces?|oz)\b|\bpreheat\b|\bingredients\b`,
    String.raw`https?:|\bwww\.|\b[a-z0-9-]+\.(com|org|net|edu|gov|io|co\.uk)\b`,
    String.raw`\b(1[5-9]\d\d|20\d\d)\b|\b(is|was) the capital of\b|\b(was born|is located|is situated) in\b|\b(bc|b\.c\.|a\.d\.)(?=\W|$)|\bcentury\b`,
    String.raw`\b(sine|cosine|tangent|hypotenuse|derivative|integral|algebra|calculus|theorem|pythagoras|pythagorean|quadratic|formula|equation|photosynthesis|mitochondria|python|javascript|html|wikipedia|google|chatgpt)\b`,
  ].join('|'),
  'i',
);
export function helped(text) {
  return HELPED.test(String(text || ''));
}

// What the character does in the end. The model may end a conversation, but it may only report
// a line that could frighten somebody: never sadness, doubt or small talk, whatever its tag says.
// Following, waiting or going somewhere only when the player asked for it.
const ASKED = /\b(come|coming|follow|walk with|go with|wait|stay|meet|take me|show me|lead|lets go|let us go|join|with me|go to|head to|walk me|bring me)\b/i;
export function finalAct({ id, text, tag = '' }) {
  const machine = !!(CHARACTER_PROMPTS[id] && CHARACTER_PROMPTS[id].machine);
  if (tag === 'reports') return alarming(text) ? 'reports' : '';
  if (tag === 'leaves') return machine ? '' : 'leaves';
  if (tag === 'follows' || tag === 'waits' || tag === 'goes') return machine || !ASKED.test(String(text)) ? '' : tag;
  return '';
}

// --- The handler ------------------------------------------------------------------------------------

// What a provider's error reply says: its one-word code ("invalid_api_key"), or '', and whether
// it refused the words themselves. The code is letters, dots and underscores only, so nothing
// shaped like a key can reach the log. The message is only looked at, never kept or logged.
const REFUSED = /inappropriate|sensitive|data.?inspection|content.?(policy|filter)/i;
async function readError(res) {
  try {
    const out = await res.json();
    const err = (out && out.error) || out || {};
    const raw = err.code || (out && out.code);
    const code = typeof raw === 'string' && /^[A-Za-z_.]{1,60}$/.test(raw) ? raw : '';
    const message = typeof err.message === 'string' ? err.message.slice(0, 500) : '';
    return { code, refused: REFUSED.test(message) || REFUSED.test(code) };
  } catch {
    return { code: '', refused: false };
  }
}

// The provider's address: the environment variable when it is set, the config otherwise. What
// tends to be pasted along with it is taken off (quotes, "NAME=", the endpoint at the end).
// '' when it is set but is not an https address: then no model is used, because the keys must
// not go anywhere they were not meant for.
export function providerUrl(raw, fallback = '') {
  const text = String(raw || '').replace(/^\s*[A-Z_]+\s*=/, '').replace(/["'\s]+/g, '');
  if (!text) return fallback.replace(/\/+$/, '');
  try {
    const url = new URL(text);
    if (url.protocol !== 'https:') return '';
    return (url.origin + url.pathname).replace(/\/+(chat\/completions|models)?\/*$/, '');
  } catch {
    return '';
  }
}

export function createChatHandler({
  config = AI,
  env = process.env,
  fetchImpl = (...a) => fetch(...a),
  now = Date.now,
  rng = Math.random,
  log = (...a) => console.error(...a),
} = {}) {
  const take = createRateLimiter(config.rateLimit, now);
  const places = new Set(Object.keys(PLACE_NOTES));

  const keys = parseKeys(env[config.keyEnv]);
  const ring = createKeyRing(keys, { now, rng });
  const baseUrl = providerUrl(env[config.baseUrlEnv], config.baseUrl);
  if (!baseUrl) log(`chat: ${config.baseUrlEnv} is not an https address, so no model is used`);
  const model = () => String(env[config.modelEnv] || config.model || '').trim();
  const configured = () => !!config.enabled && keys.length > 0 && !!baseUrl && !!model() && model() !== MODEL_PLACEHOLDER;

  const callProvider = (key, messages, signal) =>
    fetchImpl(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        ...config.extraBody,
        model: model(),
        messages,
        max_tokens: config.maxTokens,
        temperature: config.temperature,
        stream: false,
      }),
      signal,
    });

  return async function handle({ method, headers = {}, body, ip = '' }) {
    // The game asks once whether a model is set up, so it never waits for nothing.
    if (method === 'GET') {
      return json(200, {
        ok: true,
        ai: configured(),
        timeoutMs: config.timeoutMs,
        maxCalls: config.maxCallsPerSession,
        maxChars: config.maxInputChars,
      });
    }
    if (method !== 'POST') return fail(405, 'method', { Allow: 'GET, POST' });
    if (!originAllowed(headers, config)) return fail(403, 'origin');
    if (!/^application\/json\b/i.test(header(headers, 'content-type'))) return fail(415, 'type');

    const limit = take(ip);
    if (!limit.ok) return fail(429, limit.reason, { 'Retry-After': String(limit.retryAfter) });

    // The body: small, and exactly the fields we expect.
    let data = body;
    if (typeof data === 'string') {
      if (Buffer.byteLength(data) > config.maxBodyBytes) return fail(413, 'size');
      try {
        data = JSON.parse(data);
      } catch {
        return fail(400, 'json');
      }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return fail(400, 'json');
    let size = 0;
    try {
      size = Buffer.byteLength(JSON.stringify(data));
    } catch {
      return fail(400, 'json');
    }
    if (size > config.maxBodyBytes || Number(header(headers, 'content-length')) > config.maxBodyBytes) {
      return fail(413, 'size');
    }

    const id = typeof data.character === 'string' ? data.character : '';
    // Only characters with a prompt; the man in the suit is never generated.
    if (!Object.hasOwn(CHARACTER_PROMPTS, id) || !Object.hasOwn(CHARACTERS, id) || CHARACTERS[id].only) {
      return fail(400, 'character');
    }
    if (typeof data.text !== 'string') return fail(400, 'text');
    const text = tidy(data.text);
    if (!text) return fail(400, 'text');
    if (text.length > config.maxInputChars) return fail(400, 'too_long');
    // One of the places everybody knows, or one of this character's own (the telephone).
    const own = CHARACTER_PROMPTS[id].places;
    const place = typeof data.place === 'string' && (places.has(data.place) || (own && Object.hasOwn(own, data.place))) ? data.place : '';
    const history = (Array.isArray(data.history) ? data.history : [])
      .slice(-config.maxHistoryLines)
      .filter((l) => l && typeof l === 'object' && typeof l.text === 'string')
      .map((l) => ({
        who: l.who === 'you' ? 'you' : 'them',
        text: tidy(l.text).slice(0, config.maxHistoryChars),
        ...(typeof l.when === 'string' && Object.hasOwn(EARLIER_WHEN, l.when) ? { when: l.when } : {}),
      }))
      .filter((l) => l.text);

    const unlocked = allowedUnlocks(id, data.unlocked);
    const about = readAbout(data.about);

    if (!configured()) return fail(503, 'not_configured');
    // Homework, searches, code, insults, anything dangerous or sad: the game answers these with
    // hand-written reactions, so no model is asked and nothing is spent on them.
    if (offTopic(text)) return fail(422, 'dropped');

    // A fresh one each time: what one player was told is never carried over to another.
    const messages = buildMessages({ id, place, text, history, unlocked, about }, createDialogue(CHARACTERS, { rng }));
    // One time limit for the whole answer, however many keys it takes. Another key is asked when
    // this one is at fault, and also when it has said nothing for keyTryMs: the slow one is not cut
    // off, and the first good answer wins. At most keysPerRequest keys, and none is started with
    // less than keyMinMs of the time left.
    const deadline = now() + config.timeoutMs;
    const tried = new Set(); // places in the list, in the order they were asked
    const running = new Map(); // place -> the call
    let last = 'upstream';
    let more = true; // whether another key may still be asked
    const ask = () => {
      const left = deadline - now();
      const i = tried.size >= config.keysPerRequest || (tried.size && left < config.keyMinMs) ? -1 : ring.next(tried);
      more = i >= 0;
      if (!more) return;
      tried.add(i);
      running.set(i, tryKey(i, messages, left));
    };
    // Never log the request, its headers, the provider's message or the player's words; of
    // several keys, only the place in the list.
    const note = (i, what) => log(`chat: ${keys.length > 1 ? `key ${i + 1} of ${keys.length}: ` : ''}${what}`);

    ask();
    try {
      while (running.size) {
        const got = await soonest([...running.values()].map((call) => call.answer), more ? config.keyTryMs : 0);
        if (!got) {
          ask();
          continue;
        }
        running.delete(got.i);
        if (got.data) {
          // Asked earlier and still silent: slower than the rest, so it sits out for a while.
          const order = [...tried];
          for (const i of running.keys()) {
            if (order.indexOf(i) > order.indexOf(got.i)) continue;
            note(i, 'too slow, another key answered first');
            ring.rest(i, config.keyDownMs);
          }
          const raw = got.data.choices && got.data.choices[0] && got.data.choices[0].message && got.data.choices[0].message.content;
          const { text: said, act: tag, place: where } = readTags(typeof raw === 'string' ? raw : '');
          const reply = cleanReply(said, { typed: text, desk: CHARACTER_PROMPTS[id].desk });
          if (!reply) return fail(502, 'empty'); // thrown out by the filters
          if (helped(reply)) return fail(422, 'helped');
          const act = finalAct({ id, text, tag });
          return json(200, act === 'goes' ? { ok: true, reply, act, place: where } : { ok: true, reply, act });
        }
        if (got.refused && got.status === 400) {
          log('chat: the provider would not take the words');
          return fail(422, 'refused'); // the words, not the key: another key would say the same
        }
        if (got.down) {
          last = got.timedOut ? 'timeout' : 'upstream';
          note(got.i, got.timedOut ? 'provider timed out' : 'provider call failed');
          ring.rest(got.i, config.keyDownMs);
        } else {
          // The status and the code are enough to tell a wrong key or region, a wrong model and
          // an empty quota apart.
          note(got.i, `provider answered ${got.status}${got.code && ` ${got.code}`}`);
          last = got.status === 429 ? 'quota' : 'upstream';
          const rest = restAfter(got.status, got.code, config);
          if (!rest) break; // the request itself was refused: another key would not help
          ring.rest(got.i, rest);
        }
        ask();
      }
    } finally {
      for (const call of running.values()) call.stop(); // nothing is left running
    }
    return last === 'timeout' ? fail(504, 'timeout') : fail(502, last);
  };

  // One key, one call, cut off after `ms` or by stop(). The answer names the key's place and is
  // { data } | { status, code, refused } | { down, timedOut }.
  function tryKey(i, messages, ms) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, Math.max(1, ms));
    const stop = () => {
      clearTimeout(timer);
      controller.abort();
    };
    const answer = (async () => {
      try {
        const res = await callProvider(keys[i], messages, controller.signal);
        if (res.ok) {
          const data = await res.json();
          return { i, data: data && typeof data === 'object' ? data : {} };
        }
        return { i, status: res.status, ...(await readError(res)) };
      } catch {
        controller.abort(); // given up on: nothing is left running
        return { i, down: true, timedOut };
      } finally {
        clearTimeout(timer);
      }
    })();
    return { answer, stop };
  }

  // The first of these answers, or null when there is none within `ms` (0: wait until there is).
  async function soonest(answers, ms) {
    if (!ms) return Promise.race(answers);
    let timer = 0;
    const pause = new Promise((resolve) => {
      timer = setTimeout(resolve, ms, null);
    });
    try {
      return await Promise.race([...answers, pause]);
    } finally {
      clearTimeout(timer);
    }
  }
}
