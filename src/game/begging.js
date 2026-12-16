import { BEG_LINES } from '../data/begging.js';

// Sitting on the pavement with a paper cup. Pure: update() is given who is passing and
// answers with what one of them does, every 8 to 15 seconds while somebody is near. Takings
// come to roughly 4 to 12 credits in two minutes. Sooner or later an official comes over
// (sooner near the square), which ends it. The caller does the rest: captions, credits,
// suspicion, memory.

export const EYE = 0.6; // the player's eye height while sitting
export const NEAR = 4.5; // metres: close enough to notice the cup
export const GAP = [8, 15]; // seconds between two things happening
export const OFFICIAL_AFTER = [140, 200]; // seconds until an official comes over
export const OFFICIAL_SQUARE = [50, 80]; // the same, near the square
export const SUSPICION = 6; // what being moved on adds
const RECENT = 4; // nobody does two things in a row

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
const between = (rng, [a, b]) => a + rng() * (b - a);

// Lines come out in a shuffled order and only repeat once all have been used.
function lineBag(rng, list) {
  let order = [];
  return () => {
    if (!order.length) {
      order = list.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    return list[order.pop()];
  };
}

// How likely each thing is from this person, now. Pure, exported for the tests.
export function weights({ role = 'adult', trust = 0, heard = false } = {}, { earned = 0, minutes = 720, me = '' } = {}) {
  const t = clamp01(trust);
  const late = minutes >= 21 * 60 || minutes < 6 * 60;
  if (role === 'child') return { coin: 0.18, food: 0.04, look: 0.68, cross: 0.1, kick: 0 };
  let coin = 0.44 + 0.3 * t;
  let food = 0.06 + 0.06 * t;
  let look = 0.3;
  let cross = 0.22 * (1 - t) + (heard && t < 0.4 ? 0.12 : 0);
  let kick = t > 0.5 ? 0 : 0.035;
  if (earned >= 10) coin *= 0.5; // the cup looks full enough
  if (late) {
    coin *= 0.6;
    cross += 0.1;
  }
  if (me === 'child') { // people stop for a child
    coin *= 1.25;
    food *= 1.6;
    kick = 0;
  }
  return { coin, food, look, cross, kick };
}

export function createBegging({ rng = Math.random } = {}) {
  const lines = {};
  for (const k of Object.keys(BEG_LINES)) lines[k] = lineBag(rng, BEG_LINES[k]);
  let on = false;
  let t = 0;
  let next = 0;
  let earned = 0;
  let officialAt = Infinity;
  let recent = [];
  let me = '';

  function choose(w) {
    const total = w.coin + w.food + w.look + w.cross + w.kick;
    let r = rng() * total;
    for (const k of ['coin', 'food', 'look', 'cross', 'kick']) {
      r -= w[k];
      if (r < 0) return k;
    }
    return 'look';
  }

  function event(kind, p) {
    const out = { kind, person: p ? p.person : null, credits: 0, line: '' };
    if (kind === 'coin') {
      const child = p && p.role === 'child';
      const kind2 = child ? 'coinChild' : clamp01(p && p.trust) > 0.6 ? 'coinKind' : 'coin';
      out.line = lines[kind2]();
      out.credits = child ? 1 : kind2 === 'coinKind' || rng() < 0.3 ? 2 : 1;
      out.fact = 'gave';
    } else if (kind === 'food') {
      const f = lines.food();
      out.line = f.line;
      out.item = f.item;
      out.fact = 'gave';
    } else {
      out.line = lines[kind]();
      out.fact = 'begged';
    }
    earned += out.credits;
    return out;
  }

  return {
    // `place`: 'square' when sitting near the square, where officials come sooner.
    start(_minutes, { place = '', me: who = '' } = {}) {
      me = who;
      on = true;
      t = 0;
      earned = 0;
      recent = [];
      next = between(rng, [4, 8]); // the first one comes a little sooner
      officialAt = between(rng, place === 'square' ? OFFICIAL_SQUARE : OFFICIAL_AFTER);
    },
    stop() {
      on = false;
    },
    update(dt, { passers = [], minutes = 720 } = {}) {
      if (!on) return null;
      const step = Math.max(0, Math.min(Number(dt) || 0, 1));
      t += step;
      // An official walking past notices quickly.
      const grey = passers.find((p) => p && p.role === 'official' && p.dist <= 8);
      if (grey && t > 15) officialAt = Math.min(officialAt, t + 3);
      if (t >= officialAt) {
        on = false;
        return { kind: 'official', person: grey ? grey.person : null, credits: 0, line: lines.official(), suspicion: SUSPICION, fact: 'begged' };
      }
      next -= step;
      if (next > 0) return null;
      let best = null;
      for (const p of passers) {
        if (!p || p.role === 'official' || !(p.dist <= NEAR) || recent.includes(p.person)) continue;
        if (!best || p.dist < best.dist) best = p;
      }
      if (!best) {
        next = 1; // look again in a second
        return null;
      }
      next = between(rng, GAP);
      recent.push(best.person);
      if (recent.length > RECENT) recent.shift();
      return event(choose(weights(best, { earned, minutes, me })), best);
    },
    get on() {
      return on;
    },
    get earned() {
      return earned;
    },
  };
}
