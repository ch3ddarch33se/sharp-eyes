import { HOURS, isWorkday, MINUTES_PER_SECOND } from './week.js';

// Who lives in the city, and where each of them is going on a given day at a given time.
// Pure numbers, no Three.js: the same seed, day and person always give the same plan, so it can be
// tested, and so the same person keeps the same house, role and habits every day of the week.
//
//   makeCast({ seed, houses, count })  -> [{ id, role, home, house, speed }]  (house = household number)
//   planDay(person, day, { seed, cast }) -> [{ at, to, errand, until, back, mate, speed }]
//        leave home at `at` (minutes after midnight) for place `to`, doing `errand`; stay there until
//        `until` (0: turn round at once); then home again doing `back`. `mate`: the id of the person
//        they walk beside (same times, same way); they follow that person's lead.
//   observersFor(cast, day, seed)      -> ids of the four adults who watch, that day
//   whereAt(plan, minutes, travel)     -> 'home' | { leg, phase: 'going' | 'there' | 'back' }
//   isOut(plan, minutes, travel)       -> true if they are on the street (not indoors) at that time
//
// Places (cityLife.js turns them into points of the footpaths):
//   home  school  work  walk (the entrance doors)  shop (the adults' door: cartons)  square
//   loop (round the square with a stroller)  wall (the site at the edge)  station  kiosk  park

export const PLACES = Object.freeze(['home', 'school', 'work', 'walk', 'shop', 'square', 'loop', 'wall', 'station', 'centre', 'kiosk', 'park', 'player']);
// Places with a door: people go in and are out of sight until it is time to come out.
export const INDOORS = Object.freeze(new Set(['home', 'school', 'work', 'walk', 'station', 'centre']));
// A rough walk from a house to anywhere, in game minutes (about 70 m at a walking pace).
export const TRAVEL = Math.round(70 / 1.25 * MINUTES_PER_SECOND);
const DOG_WALKERS = new Set(['adult', 'elder', 'parent']);
const DOOR_SHUT = HOURS.walkCloses - 12; // nobody sets out for the walk who would not be there by then
const LAST_OUT = 21 * 60 + 40; // nobody sets off after this: the curfew is at 22:00
// The first households are the player's neighbours: they set out just as the player does.
export const NEAR = 4;

const at = (h, m = 0) => h * 60 + m;

// A number in 0..1 from a few whole numbers: the same numbers always give the same answer.
export function mix(...n) {
  let h = 0x811c9dc5;
  for (const v of n) {
    h = Math.imul(h ^ (v | 0), 0x01000193) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
  }
  return h / 4294967296;
}

// Households, one per house until there are enough people: a family (a parent and one or two
// children), a working adult with a teenager, a couple, an old person, a city worker.
const HOUSEHOLDS = [
  ['parent', 'child', 'child'],
  ['parent', 'child'],
  ['parent', 'child'],
  ['adult', 'student'],
  ['adult', 'student'],
  ['adult', 'adult'],
  ['adult'],
  ['adult'],
  ['elder'],
  ['elder', 'elder'],
  ['worker'],
  ['parent', 'child', 'student'],
];

export function makeCast({ seed = 1, houses = 40, count = 64 } = {}) {
  const cast = [];
  const homes = Math.max(1, houses | 0);
  for (let h = 0; cast.length < count && h < homes * 3; h++) {
    const kind = HOUSEHOLDS[Math.floor(mix(seed, h, 1) * HOUSEHOLDS.length)];
    const home = h % homes;
    for (const role of kind) {
      if (cast.length >= count) break;
      const id = cast.length;
      const speed = role === 'elder' ? 0.8 + mix(seed, id, 2) * 0.2 : role === 'child' ? 1.15 : 1.05 + mix(seed, id, 2) * 0.4;
      const p = { id, role, home, house: h, speed };
      // One household in three has a dog, and one person in it who takes the dog out.
      if (DOG_WALKERS.has(role) && mix(seed, h, 55) < 0.42 && !cast.some((o) => o.house === h && o.dog)) p.dog = true;
      cast.push(p);
    }
  }
  return cast;
}

// Four adults a day, a different four each day.
export function observersFor(cast, day = 1, seed = 1) {
  const adults = cast.filter((p) => p.role === 'adult');
  return adults
    .map((p) => ({ id: p.id, r: mix(seed, day, p.id, 77) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, 4)
    .map((p) => p.id);
}

function leg(to, errand, atMin, until, back, extra = {}) {
  return { at: Math.round(atMin), to, errand, until: Math.round(until), back, mate: -1, speed: 0, ...extra };
}

// Where somebody works: always the same place. Most in the long grey building, some at the
// school, some at the Wellness Centre.
export function jobOf(p, seed = 1) {
  const r = mix(seed, p.id, 77);
  return r < 0.55 ? 'work' : r < 0.78 ? 'school' : 'centre';
}

// The plan of one person's day, before anyone is put beside anyone.
function ownDay(p, day, seed, watch) {
  const r = (n) => mix(seed, p.id, day, n);
  const j = (n, lo, hi) => lo + r(n) * (hi - lo);
  const work = isWorkday(day);
  const near = p.home < NEAR; // they live on the player's own street
  const out = [];
  const walk = (lo, hi, n = 9) => {
    const a = j(n, lo, hi);
    out.push(leg('walk', 'walk_go', a, a + TRAVEL + j(n + 1, 25, 45), 'walk_back'));
  };
  if (watch) {
    // Out all day, near whoever looks as though they might have something to say.
    out.push(leg('player', 'watch', j(1, at(7, 20), at(8, 30)), at(12), 'walk_go'));
    walk(at(12, 30), at(13));
    out.push(leg('player', 'watch', j(3, at(14, 30), at(15)), j(4, at(19), at(20)), 'evening'));
    return out;
  }
  if (p.dog) {
    // Round the square and back: first thing, and again in the afternoon or after work.
    const busy = work && p.role !== 'elder';
    const a = busy ? j(20, at(6, 50), at(7, 5)) : j(20, at(8, 20), at(10, 30));
    const b = busy ? j(21, at(18, 20), at(19, 40)) : j(21, at(14), at(17));
    if (!busy || (!near && p.role !== 'parent')) out.push(leg('loop', 'dog_walk', a, a + j(22, busy ? 40 : 60, busy ? 55 : 100), 'dog_walk'));
    out.push(leg('loop', 'dog_walk', b, b + j(23, 45, 80), 'dog_walk'));
  }
  switch (p.role) {
    case 'child':
      if (work) {
        // The school run is set by the parent (see planDay); this is the way home.
        out.push(leg('school', 'school_go', j(1, at(7, 15), at(8, 5)), HOURS.schoolDone + j(2, 0, 20), 'school_home'));
        if (r(3) < 0.5) out.push(leg('square', 'play', j(4, at(16), at(17)), j(5, at(17, 30), at(18, 30)), 'school_home'));
      } else {
        out.push(leg('square', 'play', j(1, at(10), at(10, 40)), j(2, at(12), at(12, 40)), 'play'));
        out.push(leg('square', 'play', j(3, at(14), at(15)), j(4, at(16, 30), at(17, 30)), 'play'));
      }
      break;
    case 'student':
      if (work) {
        const a = near ? j(1, at(7, 4), at(7, 35)) : j(1, at(7, 10), at(8, 40));
        out.push(leg('school', a > at(8, 25) ? 'late' : 'school_go', a, HOURS.schoolDone + j(2, 0, 25), 'school_home', { speed: a > at(8, 25) ? 2.3 : 0 }));
        walk(at(15, 40), at(17, 30));
      } else {
        walk(at(9, 30), at(11, 30));
        out.push(leg('square', 'chat', j(3, at(13, 30), at(15)), j(4, at(16), at(18)), 'evening'));
      }
      if (r(5) < 0.35) out.push(leg('square', 'evening', j(6, at(19), at(20)), j(7, at(20, 30), at(21, 30)), 'evening'));
      break;
    case 'parent':
      if (work && mix(seed, p.id, 31) < 0.55) {
        // To work once the children are at school, and out again when they are.
        out.push(leg(jobOf(p, seed), 'work_go', j(1, at(8, 40), at(9, 5)), j(2, at(14), at(15, 30)), 'work_home'));
        walk(at(16), at(17, 45));
        if (r(4) < 0.6) out.push(leg('shop', 'shop_go', j(5, at(17, 50), at(18, 30)), j(6, at(18, 50), at(19, 20)), 'shop_home'));
        break;
      }
      if (r(1) < 0.4) out.push(leg('loop', 'stroller', j(2, at(8, 20), at(9, 30)), j(3, at(10, 30), at(11, 30)), 'stroller', { speed: 0.6 }));
      else walk(at(8, 20), at(10));
      out.push(leg('shop', 'shop_go', j(4, at(11, 30), at(12, 30)), j(7, at(12, 40), at(13, 30)), 'shop_home'));
      if (!work) out.push(leg('square', 'chat', j(5, at(14), at(15)), j(6, at(16, 30), at(17, 30)), 'evening'));
      break;
    case 'adult':
      if (work) {
        // Half of them do their walk first; the others straight after work, before the door shuts.
        const early = r(9) < 0.5;
        if (early) walk(at(6, 30), at(7, 10));
        out.push(leg(jobOf(p, seed), 'work_go', near ? j(1, at(7), at(7, 20)) : j(1, at(6, 40), at(8)), j(2, at(16, 45), at(18)), 'work_home'));
        if (!early) walk(at(17, 50), at(18, 50));
      } else {
        walk(at(9), at(11));
        if (r(3) < 0.6) out.push(leg('shop', 'shop_go', j(4, at(11, 45), at(13)), j(12, at(13, 10), at(14)), 'shop_home'));
        if (r(5) < 0.5) out.push(leg('square', 'chat', j(6, at(14, 30), at(16)), j(7, at(16, 30), at(18)), 'evening'));
      }
      if (r(8) < 0.25) out.push(leg('square', 'evening', j(10, at(19, 50), at(20, 40)), j(11, at(21), at(21, 40)), 'evening'));
      break;
    case 'elder':
      walk(near ? at(7, 2) : at(6, 45), near ? at(7, 25) : at(8, 30));
      out.push(leg(r(2) < 0.5 ? 'square' : 'kiosk', r(2) < 0.5 ? 'sit' : 'kiosk', j(3, at(9, 20), at(10, 30)), j(4, at(11, 20), at(12)), 'evening'));
      if (r(5) < 0.6) out.push(leg('shop', 'shop_go', j(6, at(12, 30), at(13, 30)), j(9, at(13, 50), at(14, 30)), 'shop_home'));
      out.push(leg('square', 'evening', j(7, at(17, 30), at(18, 30)), j(8, at(18, 45), at(19, 30)), 'evening'));
      break;
    case 'worker':
      if (work) out.push(leg('wall', 'build', j(1, at(6, 50), at(7, 30)), j(2, at(16, 30), at(17)), 'work_home'));
      else walk(at(9), at(11));
      if (work) walk(at(17, 50), at(19));
      break;
    default:
      walk(at(9), at(18));
  }
  return out;
}

// Legs in order, none starting before the last is done, none after the last call to be indoors.
function tidy(legs) {
  legs.sort((a, b) => a.at - b.at);
  const kept = [];
  let free = 0;
  for (const l of legs) {
    if (l.at < free) {
      const shift = free - l.at;
      l.at += shift;
      if (l.until) l.until += shift;
    }
    if (l.at + TRAVEL > LAST_OUT) continue;
    if (l.to === 'walk' && l.at + TRAVEL > DOOR_SHUT) continue;
    if (l.until && l.until < l.at + TRAVEL) l.until = l.at + TRAVEL;
    if (l.until > LAST_OUT) l.until = LAST_OUT; // home by curfew
    kept.push(l);
    free = Math.max(l.at, l.until || l.at + TRAVEL) + TRAVEL + 5;
  }
  return kept;
}

const planCache = new Map();

// The whole day for one person. `cast` lets families walk together: children go to school with a
// parent from the same house, and come home with a brother or sister.
export function planDay(p, day = 1, { seed = 1, cast = [p], watchers = null } = {}) {
  const key = `${seed}:${day}:${cast.length}:${p.id}:${watchers ? watchers.join(',') : ''}`;
  if (planCache.has(key)) return planCache.get(key);
  const watch = (watchers || []).includes(p.id);
  const legs = ownDay(p, day, seed, watch);
  const family = cast.filter((q) => q.house === p.house && q.id !== p.id);
  const parent = family.find((q) => q.role === 'parent');
  const kids = family.filter((q) => q.role === 'child');
  if (isWorkday(day)) {
    if (p.role === 'child' && parent && !(watchers || []).includes(parent.id)) {
      // Walked there by the parent: same time, beside them.
      const go = legs.find((l) => l.to === 'school');
      if (go) {
        go.at = schoolRun(parent, day, seed);
        go.mate = parent.id;
        go.errand = 'school_go';
      }
    }
    if (p.role === 'parent' && kids.length && !watch) {
      legs.push(leg('school', 'school_run', schoolRun(p, day, seed), 0, 'school_drop'));
    }
    if (p.role === 'child' && kids.length) {
      // The younger one (higher id) walks home beside the older.
      const older = kids.find((k) => k.id < p.id);
      const go = legs.find((l) => l.to === 'school');
      if (older && go) {
        const theirs = ownDay(older, day, seed, false).find((l) => l.to === 'school');
        if (theirs) {
          go.until = theirs.until;
          go.backMate = older.id;
        }
      }
    }
  } else if (p.role === 'child' && parent) {
    // At the weekend the children go out with the parent.
    for (const l of legs) l.mate = parent.id;
  } else if (p.role === 'parent' && kids.length && !watch) {
    const k = ownDay(kids[0], day, seed, false);
    for (const l of k) legs.push({ ...l, errand: 'play', back: 'play', mate: -1, speed: 0.95 });
  }
  const out = tidy(legs);
  if (planCache.size > 4000) planCache.clear();
  planCache.set(key, out);
  return out;
}

function schoolRun(parent, day, seed) {
  const r = mix(seed, parent.id, day, 21);
  return Math.round(parent.home < NEAR ? at(7, 3) + r * 22 : at(7, 8) + r * 47); // there before the nine o'clock bell
}

// Where somebody is at a given time, by their plan, if every walk took `travel` minutes.
export function whereAt(plan, minutes, travel = TRAVEL) {
  for (const l of plan) {
    if (minutes < l.at) break;
    const arrive = l.at + travel;
    const leave = l.until ? Math.max(l.until, arrive) : arrive;
    if (minutes < arrive) return { leg: l, phase: 'going' };
    if (minutes < leave) return { leg: l, phase: 'there' };
    if (minutes < leave + travel) return { leg: l, phase: 'back' };
  }
  return 'home';
}

export function isOut(plan, minutes, travel = TRAVEL) {
  const w = whereAt(plan, minutes, travel);
  if (w === 'home') return false;
  return w.phase !== 'there' || !INDOORS.has(w.leg.to);
}

// After 22:00 nobody is out but officials; this is when they walk the streets.
export const nightPatrol = (minutes) => {
  const n = ((minutes % 1440) + 1440) % 1440;
  return n >= HOURS.curfew || n < at(5, 30);
};

// When the people who keep to one place are there. kind is cityLife's: 'class' (the second
// graders and their teacher), 'yard', 'queue', 'painters', 'groups', 'sitters', 'neighbour', 'wall'.
// The player wakes at seven and is out a few minutes later, so the city is up by then.
// `who`: which of the groups; the first has nowhere to be.
export function present(kind, day = 1, minutes = 480, who = 0) {
  const n = ((minutes % 1440) + 1440) % 1440;
  const work = isWorkday(day);
  switch (kind) {
    case 'class':
      // The chant before the bell, then to school; and back in the square from half past ten.
      return work && ((n >= at(6, 45) && n < at(8, 35)) || (n >= at(10, 30) && n < at(12)));
    case 'yard':
      return work && n >= at(10) && n < HOURS.schoolDone;
    case 'queue':
      return (n >= at(6, 45) && n < at(9, 30)) || (n >= at(11) && n < at(14)); // breakfast cartons, and the midday ones
    case 'painters':
      return work && n >= at(7) && n < at(17);
    case 'groups':
      // Most of them have work to go to, and come out again for lunch and after it.
      if (work && who > 0) return (n >= at(6, 45) && n < at(8, 30)) || (n >= at(12) && n < at(13, 10)) || (n >= at(17, 15) && n < at(20));
      return n >= at(6, 45) && n < (work ? at(20) : at(21));
    case 'sitters':
      return n >= at(6, 50) && n < at(19, 30);
    case 'neighbour':
      return n >= at(6, 30) && n < at(21);
    case 'wall':
      return n >= at(6, 30) && n < HOURS.curfew;
    default:
      return n >= at(7) && n < HOURS.curfew;
  }
}

// How many of the groups' people stand about: more at the weekend.
export const groupCount = (day) => (isWorkday(day) ? 3 : 4);
