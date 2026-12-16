// What each person in the city knows about the player, for one game only. Pure, no words of
// its own: the lines people say about it are in src/data/memory.js.
//
//   const memory = createMemory({ rng });
//   memory.learn('walker3', 'tiles', { day: 1, minutes: 480 });       // they saw it themselves
//   memory.link('walker3', 'walker4', 'home');                         // they live together
//   memory.meet('walker3', 'walker4', { day: 1, minutes: 500 });       // they talk: walker4 hears of it
//   memory.overnight(2);                                               // and over supper, everyone else
//
// A fact is an id from FACTS. Each person keeps the best version of it they have: `hops` is how
// many mouths it went through (0: they were there). From two hops on it is vague: they know
// *something* was said, not quite what. At four it is not passed on any more.
// The kiosk and other machines are never told anything; officials are told everything and
// forget nothing, and hearsay reaches them whole.

// Small numbers are how interesting a fact is to pass on (and to mention when greeting you).
export const FACTS = Object.freeze({
  stole: 9, reportedby: 9, bikehit: 8, plan: 8, begged: 7, rude: 6, okafor: 6, wall: 6, leaving: 6, greycoats: 5,
  sign: 5, odd: 5, tiles: 5, lookedup: 4, gave: 4, helped: 4, kind: 3, bought: 2, worked: 2, talked: 1,
});
export const KINDS = Object.freeze(['home', 'work', 'class', 'friend', 'neighbour']);
// What the person calls whoever told them, by the kind of link (see `by` in about()).
const BY_KIND = { work: 'colleague', class: 'classmate', friend: 'friend', neighbour: 'neighbour' };
// How likely each kind of link is to pass a fact on overnight.
const OVERNIGHT = { home: 1, neighbour: 0.7, friend: 0.6, work: 0.4, class: 0.4 };
const MAX_HOPS = 3; // passed on up to this; heard at four hops, it stops there
const VAGUE = 2;
const HISTORY_LINES = 6;
const LINE_CHARS = 160;

export const KEEPERS = Object.freeze(['grocer', 'cafe', 'barber', 'gardener', 'bargee', 'caretaker', 'foreman', 'clerk', 'guard']);
export const MACHINES = Object.freeze(['kiosk', 'operator']);

const isFact = (f) => typeof f === 'string' && Object.hasOwn(FACTS, f);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const later = (a, b) => num(a.day) - num(b.day) || num(a.minutes) - num(b.minutes);

export function createMemory({ rng = Math.random, machines = MACHINES } = {}) {
  const facts = new Map(); // person -> Map(fact -> { fact, from, day, minutes, hops })
  const links = new Map(); // person -> Map(other -> kind)
  const roles = new Map(); // person -> role id ('official' hears whole)
  const talks = new Map(); // person -> [{ who, text, day }]
  const money = new Map(); // person -> { day, asked, gave }
  const deaf = new Set(machines);
  let today = 1;

  const mine = (person) => {
    let m = facts.get(person);
    if (!m) facts.set(person, (m = new Map()));
    return m;
  };
  const official = (person) => roles.get(person) === 'official' || roles.get(person) === 'observer';

  // Keeps whichever version is better: fewer hops, then newer. -> true if anything changed.
  function learn(person, fact, { day = today, minutes = 0, from = '', hops = 0 } = {}) {
    if (!person || !isFact(fact)) return false;
    if (deaf.has(person) && from) return false; // nothing is passed to the kiosk
    const h = official(person) ? 0 : Math.max(0, Math.floor(num(hops)));
    const m = mine(person);
    const had = m.get(fact);
    const entry = { fact, from: String(from || ''), day: num(day, today), minutes: num(minutes), hops: h };
    if (had && (had.hops < h || (had.hops === h && later(had, entry) >= 0))) return false;
    m.set(fact, entry);
    return true;
  }

  const has = (person, fact) => !!(facts.get(person) && facts.get(person).has(fact));

  function knows(person) {
    const m = facts.get(person);
    if (!m) return [];
    return [...m.values()].sort((a, b) => later(b, a) || FACTS[b.fact] - FACTS[a.fact]).map((e) => ({ ...e, vague: e.hops >= VAGUE }));
  }

  function link(a, b, kind) {
    if (!a || !b || a === b || !KINDS.includes(kind)) return;
    for (const [x, y] of [[a, b], [b, a]]) {
      let m = links.get(x);
      if (!m) links.set(x, (m = new Map()));
      // A stronger link wins: living together beats working together.
      const had = m.get(y);
      if (!had || KINDS.indexOf(kind) < KINDS.indexOf(had)) m.set(y, kind);
    }
  }
  const linksOf = (person) => [...(links.get(person) || new Map())].map(([other, kind]) => ({ other, kind }));
  const kindOf = (a, b) => (links.get(a) && links.get(a).get(b)) || '';

  // What `teller` would pass to `hearer`: the facts the hearer does not have, or has worse.
  function news(teller, hearer) {
    const out = [];
    if (deaf.has(hearer)) return out;
    for (const e of (facts.get(teller) || new Map()).values()) {
      if (e.hops > MAX_HOPS) continue;
      const had = facts.get(hearer) && facts.get(hearer).get(e.fact);
      const hops = official(hearer) ? 0 : e.hops + 1;
      if (!had || had.hops > hops) out.push({ e, hops });
    }
    return out;
  }

  // Two people who know each other stop to talk. Each tells the other what they do not know
  // yet. -> the most interesting thing said, { fact, about, teller, hearer, vague, kind }, or null.
  // `about` is who saw it in the first place (the teller themselves when they were there).
  function meet(a, b, { day = today, minutes = 0 } = {}) {
    if (!a || !b || a === b) return null;
    let best = null;
    for (const [teller, hearer] of [[a, b], [b, a]]) {
      for (const { e, hops } of news(teller, hearer)) {
        learn(hearer, e.fact, { day, minutes, from: teller, hops });
        const score = FACTS[e.fact] - e.hops * 0.5;
        if (!best || score > best.score) best = { score, fact: e.fact, about: e.hops === 0 ? teller : e.from, teller, hearer, vague: e.hops + 1 >= VAGUE, kind: kindOf(teller, hearer) };
      }
    }
    if (!best) return null;
    delete best.score;
    return best;
  }

  // Night: households tell each other everything, neighbours most things, colleagues and
  // classmates some. What is heard tonight is passed on tomorrow night, not tonight.
  function overnight(day = today + 1) {
    const told = [];
    for (const [teller, m] of links) {
      for (const [hearer, kind] of m) {
        const odds = OVERNIGHT[kind] || 0;
        for (const { e, hops } of news(teller, hearer)) {
          if (odds >= 1 || rng() < odds) told.push([hearer, e.fact, { day: day - 1, minutes: 21 * 60, from: teller, hops }]);
        }
      }
    }
    // Officials compare notes.
    const officials = [...roles].filter(([p]) => official(p)).map(([p]) => p);
    for (const p of officials) for (const q of officials) if (p !== q) for (const { e } of news(p, q)) told.push([q, e.fact, { day: e.day, minutes: e.minutes, from: p, hops: 0 }]);
    for (const [hearer, fact, opts] of told) learn(hearer, fact, opts);
    newDay(day);
  }

  function newDay(day) {
    if (Number.isFinite(day)) today = day;
  }

  // The last few lines of earlier conversations with this person, oldest first, each marked
  // `when`: 'today' | 'yesterday' | 'before'.
  function history(person) {
    return (talks.get(person) || []).map((l) => ({ who: l.who, text: l.text, when: l.day === today ? 'today' : l.day === today - 1 ? 'yesterday' : 'before' }));
  }
  function keepHistory(person, lines, { day = today } = {}) {
    if (!person || !Array.isArray(lines)) return;
    const fresh = lines
      .filter((l) => l && typeof l.text === 'string' && l.text.trim() && !l.when)
      .map((l) => ({ who: l.who === 'you' ? 'you' : 'them', text: l.text.trim().slice(0, LINE_CHARS), day }));
    if (!fresh.length) return;
    talks.set(person, [...(talks.get(person) || []), ...fresh].slice(-HISTORY_LINES));
  }

  const purse = (person, day) => {
    let p = money.get(person);
    if (!p || p.day !== day) money.set(person, (p = { day, asked: 0, gave: 0 }));
    return p;
  };
  // The player asked this person for money. -> how often they have asked today, this time too.
  function askedMoney(person, day = today) {
    const p = purse(person, day);
    p.asked += 1;
    return p.asked;
  }
  function gave(person, day = today, n = 0) {
    purse(person, day).gave += Math.max(0, num(n));
  }

  // Everything a conversation with this person needs, in ids and small numbers.
  //   knows        newest first, at most `max`: { fact, by, days, vague }
  //   earlier      history(person)
  //   askedToday   times asked for money today, before now
  //   gaveToday    credits they gave today
  //   heardBegging word has reached them that the player begs
  function about(person, { day = today, max = 4 } = {}) {
    const p = money.get(person);
    const mineToday = p && p.day === day ? p : { asked: 0, gave: 0 };
    const known = knows(person).slice(0, max).map((e) => ({ fact: e.fact, by: byOf(person, e), days: Math.max(0, Math.min(9, day - e.day)), vague: e.vague }));
    const begged = facts.get(person) && facts.get(person).get('begged');
    return { knows: known, earlier: history(person), askedToday: mineToday.asked, gaveToday: mineToday.gave, heardBegging: !!begged && begged.hops >= 1 };
  }
  // Who told them: 'self' if they were there.
  function byOf(person, e) {
    if (e.hops === 0 || !e.from) return 'self';
    const kind = kindOf(person, e.from);
    if (kind === 'home') {
      const grown = (r) => r === 'adult' || r === 'elder';
      return grown(roles.get(person)) && grown(roles.get(e.from)) ? 'partner' : 'family';
    }
    return BY_KIND[kind] || 'friend';
  }

  return {
    reset() {
      facts.clear();
      talks.clear();
      money.clear();
      today = 1;
    },
    newDay,
    get day() {
      return today;
    },
    learn,
    has,
    knows,
    link,
    links: linksOf,
    kindOf,
    role(person, role) {
      if (role === undefined) return roles.get(person) || '';
      roles.set(person, role);
      return role;
    },
    meet,
    overnight,
    history,
    keepHistory,
    people: () => [...facts].filter(([, m]) => m.size).map(([person]) => ({ person, facts: knows(person) })),
    askedMoney,
    gave,
    about,
  };
}

// A small fixed choice by number, so the same cast gets the same links every game.
const pickBy = (n, list) => list[((n % list.length) + list.length) % list.length];

// The links between the people of makeCast(): one household, the same class, the same workplace,
// next-door houses; and each new keeper to a few people. A cast entry may carry its person key
// (`key`); otherwise `keyOf(entry)` is used. `keepers` maps a keeper's character id to their key.
export function linkCast(memory, cast, { keyOf = (r) => r.key || `walker${r.id}`, keepers = {} } = {}) {
  const people = (Array.isArray(cast) ? cast : []).filter((r) => r && Number.isFinite(r.id));
  const key = (r) => keyOf(r);
  for (const r of people) memory.role(key(r), r.role);
  const byHouse = new Map();
  for (const r of people) {
    if (!byHouse.has(r.house)) byHouse.set(r.house, []);
    byHouse.get(r.house).push(r);
  }
  for (const house of byHouse.values()) for (const a of house) for (const b of house) if (a !== b) memory.link(key(a), key(b), 'home');
  // Classes: the children in two classes, the students in one; workplaces: the wall for the
  // workers, four offices for the rest.
  const placeOf = (r) =>
    r.role === 'child' ? ['class', `c${r.id % 2}`]
      : r.role === 'student' ? ['class', 's']
        : r.role === 'worker' ? ['work', 'wall']
          : r.role === 'adult' || r.role === 'parent' ? ['work', `o${r.id % 4}`] : null;
  const groups = new Map();
  for (const r of people) {
    const p = placeOf(r);
    if (!p) continue;
    const g = `${p[0]}:${p[1]}`;
    if (!groups.has(g)) groups.set(g, { kind: p[0], list: [] });
    groups.get(g).list.push(r);
  }
  // Not everyone in a class or an office talks to everyone: each to the next two.
  for (const { kind, list } of groups.values()) {
    for (let i = 0; i < list.length; i++) for (let j = 1; j <= 2 && list.length > 1; j++) memory.link(key(list[i]), key(list[(i + j) % list.length]), kind);
  }
  // Next-door houses on the same street.
  for (const a of people) for (const b of people) if (a !== b && a.house !== b.house && Math.abs(a.home - b.home) === 1) memory.link(key(a), key(b), 'neighbour');
  // The old elders all know each other a little.
  const elders = people.filter((r) => r.role === 'elder');
  for (let i = 0; i + 1 < elders.length; i++) memory.link(key(elders[i]), key(elders[i + 1]), 'friend');
  // The keepers: who comes in, who they work with.
  const whoFor = {
    grocer: ['parent', 'elder', 'adult'], cafe: ['adult', 'student'], barber: ['adult', 'elder'], gardener: ['elder'],
    bargee: ['worker', 'adult'], caretaker: ['elder', 'worker'], foreman: ['worker'], clerk: ['adult', 'parent'], guard: ['worker', 'adult'],
  };
  const k = (id) => keepers[id] || id;
  KEEPERS.forEach((id, n) => {
    const fits = people.filter((r) => whoFor[id].includes(r.role));
    const kind = id === 'foreman' ? 'work' : id === 'gardener' || id === 'caretaker' ? 'friend' : 'neighbour';
    for (let i = 0; i < Math.min(4, fits.length); i++) memory.link(k(id), key(pickBy(n * 7 + i * 5, fits)), kind);
  });
  for (const [a, b, kind] of [['grocer', 'cafe', 'neighbour'], ['cafe', 'barber', 'neighbour'], ['grocer', 'barber', 'neighbour'],
    ['foreman', 'clerk', 'work'], ['clerk', 'guard', 'work'], ['bargee', 'gardener', 'friend'], ['caretaker', 'gardener', 'friend']]) {
    memory.link(k(a), k(b), kind);
  }
  memory.role(k('guard'), 'official');
}

// Asking somebody for money. Pure: the game hands over what this says.
//   role        who they are ('child', 'elder', 'official'...)
//   trust       0..3, how well they like the player
//   mood        'cheerful' | 'nervous' | ...
//   askedToday  how often the player asked them already today
//   gaveToday   credits they gave the player today
//   heardBegging word has reached them that the player goes round asking
//   time        minutes after midnight
// -> { gives: 0..6 credits, group, item?: 'bun', suspect?: n }. group names the lines in
// src/data/memory.js MONEY: give, food, lecture, wristband, no, child, official, annoyed,
// gaveAlready, ready.
export function askForMoney({ role = 'adult', trust = 0, mood = '', askedToday = 0, gaveToday = 0, heardBegging = false, time = 720, rng = Math.random } = {}) {
  if (role === 'child') return { gives: 0, group: 'child' };
  if (role === 'official' || role === 'observer') return { gives: 0, group: 'official', suspect: 10 };
  if (gaveToday > 0) return { gives: 0, group: 'gaveAlready' };
  if (askedToday > 0) return { gives: 0, group: 'annoyed', trust: -1 };
  const t = Math.max(0, Math.min(3, Number(trust) || 0));
  const base = { elder: 0.4, adult: 0.28, parent: 0.25, worker: 0.3, teacher: 0.25, student: 0.18 }[role] ?? 0.28;
  let odds = base + 0.15 * t + (mood === 'cheerful' ? 0.1 : mood === 'nervous' ? -0.1 : 0);
  if (heardBegging) odds -= 0.15;
  if (time >= 21 * 60 || time < 6 * 60) odds -= 0.1; // nobody gets their purse out in the dark
  odds = Math.max(0.03, Math.min(0.85, odds));
  const roll = rng();
  if (roll < odds) {
    // Mostly one or two; a friend gives more. Students never have much.
    const most = role === 'student' ? 2 : 2 + t;
    const gives = Math.min(6, 1 + Math.floor(rng() * rng() * most + rng() * 1.2));
    return { gives: Math.max(1, Math.min(role === 'student' ? 2 : 5, gives)), group: 'give' };
  }
  // No money, then: a bun from the kind ones, a lecture, a ringing wristband, or just no.
  const r = rng();
  if (heardBegging && r < 0.5) return { gives: 0, group: 'ready' };
  if (r < 0.15 + 0.05 * t && role !== 'worker') return { gives: 0, group: 'food', item: 'bun' };
  if (r < 0.45) return { gives: 0, group: 'lecture' };
  if (r < 0.65) return { gives: 0, group: 'wristband' };
  return { gives: 0, group: 'no' };
}
