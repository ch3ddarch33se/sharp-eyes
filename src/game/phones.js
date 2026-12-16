// Telephones: which number reaches whom, at what hour, and a call as a little script that can be
// stepped through. Pure: no DOM, no sound, no three.js. The words are in src/data/phones.js;
// the receiver is src/ui/phone.js and the boxes src/scenes/props/phoneBoxes.js.
//
// A call: { digits, kind, ring, who, nodes, start, known, talk }
//   kind   'answer' (somebody picks up after `ring` seconds), 'ringout' (it rings `ring` seconds and
//          nobody comes) or 'engaged'
//   nodes  { id: { say: [lines], options: [{ say, to }], clue, suspect, flags: [[k, v]], talk, sound } }
//   known  the number is one of the city's: it goes into the notebook
// ctx: { minutes, day, flag(name) -> value, status: { school, work, walk }, box, rng, lastWrong }

import { CALLS, MOM, PASSERS, INCOMING, WRONG } from '../data/phones.js';
import { weekdayName, isWorkday, HOURS } from './week.js';

export const BOX_NUMBERS = Object.freeze({
  square: '7501', market: '7502', oldQuarter: '7503', stationYard: '7504', gate: '7505', hospital: '7506', newRows: '7507',
});
const BOX_OF = Object.fromEntries(Object.entries(BOX_NUMBERS).map(([id, n]) => [n, id]));

// Every number the city knows, and the script behind it.
export const NUMBERS = Object.freeze({
  '0000': 'operator', '1111': 'clock', '2020': 'report', '0417': 'colour', '2217': 'okafor', '4060': 'wife',
  '5505': 'bait', '6142': 'home', '7300': 'school', '8181': 'works', '9040': 'hospital', '4001': 'old', '3100': 'missing',
});

const at = (h, m = 0) => h * 60 + m;
const dayMinutes = (m) => ((Math.floor(Number(m) || 0) % 1440) + 1440) % 1440;
export const isLate = (m) => { const n = dayMinutes(m); return n >= at(22) || n < at(5); }; // after ten at night
export const isNight = (m) => { const n = dayMinutes(m); return n >= at(21) || n < at(5, 30); }; // from nine

export const digitsOf = (s) => String(s ?? '').replace(/\D/g, '').slice(0, 4);

const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
const rand = (ctx) => (typeof ctx?.rng === 'function' ? ctx.rng() : Math.random());
const flagOf = (ctx, name) => (typeof ctx?.flag === 'function' ? ctx.flag(name) : undefined);

function call(digits, script, extra = {}) {
  return { digits, kind: 'answer', ring: 3, who: script.who || '', nodes: script.nodes, start: 'start', known: !!NUMBERS[digits] || !!BOX_OF[digits], ...extra };
}
const ringout = (digits, ring, extra = {}) => ({ digits, kind: 'ringout', ring, who: '', nodes: {}, start: null, known: !!NUMBERS[digits] || !!BOX_OF[digits], ...extra });

// --- The speaking clock ---
const ONES = ['oh', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];
const word = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));

// 'seven forty-two', 'nine o'clock', 'ten oh five'. Twelve-hour, as a speaking clock says it.
export function clockWords(minutes) {
  const n = dayMinutes(minutes);
  const h = Math.floor(n / 60) % 12 || 12;
  const m = n % 60;
  if (m === 0) return `${word(h)} o'clock`;
  return `${word(h)} ${m < 10 ? `oh ${ONES[m]}` : word(m)}`;
}

function clockCall(digits, ctx) {
  const C = CALLS.clock;
  const line = fill(isLate(ctx.minutes) ? C.late : C.day, { time: clockWords(ctx.minutes) });
  return call(digits, { who: C.who, nodes: { start: { say: [line, C.after] } } }, { ring: 1 });
}

// --- Home ---
function momOpening(ctx) {
  const n = dayMinutes(ctx.minutes);
  const st = ctx.status || {};
  const work = isWorkday(ctx.day);
  if (isNight(n) || n >= HOURS.curfew) return 'night';
  if (work && st.school === 'missed') return 'missed';
  if (work && n >= HOURS.schoolOpens && n < HOURS.schoolCloses && st.school !== 'done' && st.school !== 'late') return n < at(8) ? 'morning' : 'school';
  if (n < at(8)) return 'morning';
  if (st.walk === 'missed' || st.walkMissed) return 'walkMissed';
  if (n >= at(18)) return 'evening';
  return 'afternoon';
}

function homeCall(digits, ctx) {
  if (ctx.status?.me === 'adult') return call(digits, { who: CALLS.nobody.who, nodes: { start: { say: CALLS.nobody.say } } }, { ring: 4 });
  const open = momOpening(ctx);
  const work = isWorkday(ctx.day);
  const nodes = { ...MOM.nodes };
  // Asking her to say you are ill: once, and only while there is still a school day to miss.
  let ill = 'ill';
  if (!work) ill = 'illNoSchool';
  else if (open === 'missed' || dayMinutes(ctx.minutes) >= HOURS.schoolCloses) ill = 'illLate';
  else if (flagOf(ctx, 'momSaidIll') || flagOf(ctx, 'calledInSick') === ctx.day) ill = 'illAgain';
  if (ill === 'ill') nodes.ill = { ...MOM.nodes.ill, flags: [['momSaidIll', ctx.day], ['calledInSick', ctx.day]] };
  const start = {
    say: MOM.open[open],
    options: [
      { say: MOM.options.fine, to: 'fine' },
      { say: MOM.options.ill, to: ill },
      { say: MOM.options.dad, to: 'dad' },
    ],
  };
  return call(digits, { who: MOM.who, nodes: { ...nodes, start } }, { ring: 2 + rand(ctx) * 2, open });
}

// --- The school office ---
function schoolCall(digits, ctx) {
  const S = CALLS.school;
  const n = dayMinutes(ctx.minutes);
  if (!isWorkday(ctx.day) || n < HOURS.schoolOpens || n >= at(16)) return call(digits, { who: S.who, nodes: { start: S.closed } }, { ring: 4 });
  if (ctx.status?.me === 'adult') return call(digits, { who: S.who, nodes: { start: S.grown } }, { ring: 3 });
  const before = flagOf(ctx, 'calledInSick');
  const nodes = { ...S.nodes };
  if (before) {
    const sickDay = before === ctx.day ? 'today' : weekdayName(before).toLowerCase();
    nodes.sickAgain = { ...S.nodes.sickAgain, say: S.nodes.sickAgain.say.map((l) => fill(l, { sickDay })) };
    nodes.start = { ...S.nodes.start, options: S.nodes.start.options.map((o) => (o.to === 'sick' ? { ...o, to: 'sickAgain' } : o)) };
  } else {
    nodes.sick = { ...S.nodes.sick, flags: [['calledInSick', ctx.day]] };
  }
  return call(digits, { who: S.who, nodes }, { ring: 3 });
}

// A wrong number: never the same one twice running. -> index into WRONG
export function pickWrong(rng = Math.random, last = -1, list = WRONG) {
  let i = Math.floor(rng() * list.length) % list.length;
  if (list.length > 1 && i === last) i = (i + 1 + (Math.floor(rng() * (list.length - 1)) % (list.length - 1))) % list.length;
  return i;
}

export function wrongCall(digits, index) {
  const w = WRONG[index] || WRONG[0];
  if (w.none) return ringout(digits, 22, { wrong: index });
  const start = { say: w.say, ...(w.options ? { options: w.options } : {}) };
  return call(digits, { who: w.who, nodes: { ...(w.nodes || {}), start } }, { ring: 2 + (index % 4), wrong: index, known: false });
}

// What happens when `digits` are dialled from box `ctx.box`.
export function dial(input, ctx = {}) {
  const digits = digitsOf(input);
  const own = BOX_NUMBERS[ctx.box];
  if (digits.length < 4) return null;
  if (own && digits === own) return { digits, kind: 'engaged', ring: 0, who: '', nodes: {}, start: null, known: true };
  if (BOX_OF[digits]) {
    // Another box: it rings down the street. Now and then somebody passing picks up.
    if (rand(ctx) < 0.3) {
      const say = PASSERS[Math.floor(rand(ctx) * PASSERS.length) % PASSERS.length];
      return call(digits, { who: '', nodes: { start: { say } } }, { ring: 5 + rand(ctx) * 6, box: BOX_OF[digits] });
    }
    return ringout(digits, 16, { box: BOX_OF[digits] });
  }
  const name = NUMBERS[digits];
  const m = ctx.minutes;
  switch (name) {
    case 'clock': return clockCall(digits, ctx);
    case 'home': return homeCall(digits, ctx);
    case 'school': return schoolCall(digits, ctx);
    case 'operator': return call(digits, CALLS.operator, { ring: 2 });
    case 'report': return call(digits, CALLS.report, { ring: 1 });
    case 'colour': return call(digits, CALLS.colour, { ring: 4 });
    case 'okafor': return call(digits, CALLS.okafor, { ring: 0.6 });
    case 'wife': return call(digits, CALLS.wife, { ring: 6 });
    case 'missing': return call(digits, CALLS.missing, { ring: 2 });
    case 'bait': return call(digits, CALLS.bait, { ring: 0.3 });
    case 'works':
      if (!isNight(m)) return call(digits, { who: CALLS.works.who, nodes: { start: CALLS.works.day } }, { ring: 3 });
      return call(digits, CALLS.works, { ring: 7 });
    case 'hospital':
      if (!isNight(m)) return ringout(digits, 30);
      return call(digits, CALLS.hospital, { ring: 18 });
    case 'old':
      if (!flagOf(ctx, 'knows4001') && !isLate(m)) return ringout(digits, 40);
      return call(digits, CALLS.old, { ring: 12 });
    default: return wrongCall(digits, pickWrong(ctx.rng || Math.random, ctx.lastWrong ?? -1));
  }
}

// A box rings and the player answers: the stranger (a conversation), or a short written call.
export function incoming(ctx = {}) {
  if (rand(ctx) < 0.5) return { digits: '', kind: 'answer', ring: 0, who: '', nodes: { start: { say: [], talk: 'stranger' } }, start: 'start', known: false, talk: 'stranger' };
  const i = Math.floor(rand(ctx) * INCOMING.length) % INCOMING.length;
  return call('', INCOMING[i], { ring: 0, known: false, incoming: i });
}

// Where an option leads: the next node's id, or null when the call is over.
export function step(c, nodeId, choice) {
  const node = c?.nodes?.[nodeId];
  const opt = node?.options?.[choice];
  if (!opt || !c.nodes[opt.to]) return null;
  return opt.to;
}

export const nodeOf = (c, id) => (c && id ? c.nodes?.[id] || null : null);
export const endsHere = (node) => !node || !node.options || !node.options.length;

// What entering a node does, as a flat list: [{ clue }, { suspect }, { flag: [k, v] }, { sound }, { talk }].
export function effectsOf(node) {
  const out = [];
  if (!node) return out;
  if (node.clue) out.push({ clue: node.clue });
  if (node.suspect) out.push({ suspect: node.suspect });
  for (const f of node.flags || []) out.push({ flag: f });
  if (node.sound) out.push({ sound: node.sound });
  if (node.talk) out.push({ talk: node.talk });
  return out;
}

// Every script the game can produce, for the tests: each number at several hours and states.
export function everyCall() {
  const out = [];
  const hours = [at(6), at(7, 45), at(10), at(13), at(15), at(19), at(21, 30), at(23)];
  const statuses = [{}, { school: 'missed' }, { school: 'done', walk: 'missed' }, { me: 'adult' }];
  const flagSets = [{}, { knows4001: true, calledInSick: 1, momSaidIll: 1 }];
  for (const digits of [...Object.keys(NUMBERS), ...Object.values(BOX_NUMBERS)]) {
    for (const minutes of hours) for (const day of [1, 2, 6]) for (const status of statuses) for (const fl of flagSets) for (const r of [0.1, 0.9]) {
      const c = dial(digits, { minutes, day, status, box: 'market', flag: (k) => fl[k], rng: () => r });
      if (c) out.push(c);
    }
  }
  WRONG.forEach((w, i) => out.push(wrongCall('1234', i)));
  INCOMING.forEach((w, i) => out.push(call('', w, { incoming: i })));
  out.push(incoming({ rng: () => 0.1 }));
  return out;
}
