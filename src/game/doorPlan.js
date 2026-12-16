import { HOURS, isWorkday } from './week.js';
import { SCENES, CHAINED, NIGHT, LEAVING, LEFT } from '../data/doors.js';

// Which front door is what today, and what is behind it. Pure: numbers in, a plan out, so it
// can be tested without a scene. Every game and every day gets a different plan from its seed,
// but the rules hold: the doors on the player's own street show a little of everything at
// once, two doors next to each other are never the same kind, there is exactly one hallway and
// exactly one nest of doors (on the home street), and at most three doors that open when you
// are not looking. Every door you can knock on gets ONE scene for the whole day (see SCENES in
// src/data/doors.js), and what you did yesterday can change what a door is today.

export const KINDS = ['locked', 'paint', 'brick', 'nothing', 'another', 'hallway', 'chair', 'answers', 'eyes', 'empty'];

// How often each kind turns up away from the home street (locked is the plain answer). There
// is no 'another' here: the nest of doors is placed once, by hand.
const WEIGHTS = { locked: 0.4, answers: 0.18, paint: 0.13, brick: 0.09, nothing: 0.08, chair: 0.09 };

// Where nobody in particular lives, more of the doors are not really doors.
const ODD_WEIGHTS = { locked: 0.24, answers: 0.06, paint: 0.24, brick: 0.16, nothing: 0.14, chair: 0.16 };

// Everything the home street shows at once: all different, so neighbours always differ.
const HOME_MIX = ['locked', 'paint', 'brick', 'nothing', 'answers', 'chair', 'eyes'];

const NEIGHBOUR = 7.5; // metres: doors this close count as next to each other
const MAX_EYES = 3;

// Which scenes a kind of door draws from.
const SCENE_DOOR = { locked: 'knock', answers: 'open', eyes: 'eyes' };
const BY_ID = new Map([...SCENES, CHAINED, NIGHT].map((sc) => [sc.id, sc]));
export const sceneById = (id) => BY_ID.get(id) || null;

// What a door is called in memory: its id, or its place in the list.
export const doorKey = (d, i) => (d && d.id ? String(d.id) : String(i));

// A small seeded generator (mulberry32), so a plan can be made again from its seed.
export function seeded(seed) {
  let a = (Number(seed) || 0) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const isHomeStreet = (d) => Math.abs(Math.abs(d.x) - 3.5) < 0.3 && d.z <= 0 && d.z >= -24;
// The middle of the city, where everybody walks: the square and the street past the Okafor house.
export const isOnRoute = (d) => Math.abs(d.x) <= 12 && d.z < -24 && d.z > -76;

function shuffle(list, rnd) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickWeighted(rnd, avoid, weights = WEIGHTS) {
  const keys = Object.keys(weights).filter((k) => !avoid.has(k));
  const pool = keys.length ? keys : Object.keys(weights);
  let total = 0;
  for (const k of pool) total += weights[k];
  let r = rnd() * total;
  for (const k of pool) {
    r -= weights[k];
    if (r <= 0) return k;
  }
  return pool[pool.length - 1];
}

// doors: [{ id, empty, x, z }] (kit.doors). Options:
//   day, seed   which day of which game
//   past        what happened at the doors yesterday: { [doorKey]: { marks: [...] } } (see
//               remember() in cityDoors.js). 'secret' bricks a house up, 'sealed' keeps it so,
//               'centre' empties it, 'pest' puts a chain on the door.
//   gone        door keys (or indexes) of houses that have been emptied: they stand open, bare
//   lived       places in the list of houses people come out of and go home to: always a real
//               door, with somebody behind it
// Returns { kinds, knock, hallway, nested, scenes, wet, offset }:
//   kinds[i]   what door i is today ('home' for the player's own)
//   knock[i]   a door that offers "Knock" instead of "Try the door"
//   hallway    the index of today's hallway door (-1 if there is nowhere to put it)
//   nested     the index of today's nest of doors (-1 if there is nowhere to put it)
//   scenes[i]  the id of the scene behind a door you knock on ('' for the rest)
//   wet[i]     bricked up since yesterday, the paint still wet
//   offset[i]  where in its list a door that opens onto something starts
export function planDoors(doors, { day = 1, seed = 0, past = null, gone = null, lived = null } = {}) {
  const rnd = seeded((Number(seed) >>> 0) ^ Math.imul((Number(day) | 0) + 1, 0x9e3779b1));
  const n = doors.length;
  const kinds = new Array(n).fill('');
  const scenes = new Array(n).fill('');
  const wet = new Array(n).fill(false);
  const near = (i, j) => Math.hypot(doors[i].x - doors[j].x, doors[i].z - doors[j].z) < NEIGHBOUR;
  const goneSet = new Set((Array.isArray(gone) ? gone : []).map(String));

  // Fixed ones first.
  doors.forEach((d, i) => {
    if (d.id === 'home') kinds[i] = 'home';
    else if (d.id === 'okafor' || d.empty || goneSet.has(doorKey(d, i)) || goneSet.has(String(i))) kinds[i] = 'empty';
  });

  // Yesterday, carried over.
  if (past && typeof past === 'object') {
    doors.forEach((d, i) => {
      const marks = past[doorKey(d, i)]?.marks;
      if (kinds[i] || !Array.isArray(marks)) return;
      if (marks.includes('sealed')) kinds[i] = 'brick'; // and bricks stay
      else if (marks.includes('secret')) {
        kinds[i] = 'brick';
        wet[i] = true;
      } else if (marks.includes('centre')) kinds[i] = 'empty';
      else if (marks.includes('pest')) {
        kinds[i] = 'locked';
        scenes[i] = CHAINED.id;
      }
    });
  }

  // Houses with people in them: a door you knock on, whoever comes to it.
  const livedIn = new Set(Array.isArray(lived) ? lived : []);
  for (let i = 0; i < n; i++) {
    if (kinds[i] || !livedIn.has(i)) continue;
    const beside = (kind) => doors.some((d, j) => j !== i && kinds[j] === kind && near(i, j));
    const answers = beside('locked') ? !beside('answers') || rnd() < 0.3 : !beside('answers') && rnd() < 0.3;
    kinds[i] = answers ? 'answers' : 'locked';
  }

  // The nest of doors: exactly one, on the home street (on the square if the street is full).
  const free = (test) => doors.map((d, i) => i).filter((i) => !kinds[i] && test(doors[i]));
  let nestAt = free(isHomeStreet);
  if (!nestAt.length) nestAt = free(isOnRoute);
  if (!nestAt.length) nestAt = free(() => true);
  const nested = nestAt.length ? nestAt[Math.floor(rnd() * nestAt.length)] : -1;
  if (nested >= 0) kinds[nested] = 'another';

  // The rest of the home street: one of everything, in a different order each time, leaving out
  // what yesterday has already put there.
  const home = free(isHomeStreet);
  const used = new Set(doors.map((d, i) => (isHomeStreet(d) ? kinds[i] : '')).filter(Boolean));
  const mix = shuffle(HOME_MIX.filter((k) => !used.has(k) || k === 'locked' || k === 'paint'), rnd);
  home.forEach((i, k) => {
    kinds[i] = mix[k % mix.length];
  });

  // One hallway, somewhere on the way through the middle (anywhere, if there is no middle).
  let spots = free(isOnRoute);
  if (!spots.length) spots = free(() => true);
  const hallway = spots.length ? spots[Math.floor(rnd() * spots.length)] : -1;
  if (hallway >= 0) kinds[hallway] = 'hallway';

  // A couple more doors that watch, near the routes, never next to another one.
  let eyes = kinds.filter((k) => k === 'eyes').length;
  for (const i of shuffle(free(isOnRoute), rnd)) {
    if (eyes >= MAX_EYES || rnd() < 0.4) continue;
    if (kinds.some((k, j) => k === 'eyes' && near(i, j))) continue;
    kinds[i] = 'eyes';
    eyes++;
  }

  // Everything else, never the same as a neighbour.
  for (let i = 0; i < n; i++) {
    if (kinds[i]) continue;
    const avoid = new Set();
    for (let j = 0; j < n; j++) if (j !== i && kinds[j] && near(i, j)) avoid.add(kinds[j]);
    kinds[i] = pickWeighted(rnd, avoid, livedIn.size ? ODD_WEIGHTS : WEIGHTS);
  }

  // One scene behind each door you knock on, dealt like cards so that the same one comes round
  // again only once the whole pack has been used.
  const packs = {};
  const deal = (door, home) => {
    const pack = packs[door] || (packs[door] = []);
    const fits = (id) => !home || !!sceneById(id).home;
    if (!pack.some(fits)) pack.push(...shuffle(SCENES.filter((sc) => sc.door === door && !pack.includes(sc.id)).map((sc) => sc.id), rnd));
    for (let k = pack.length - 1; k >= 0; k--) if (fits(pack[k])) return pack.splice(k, 1)[0];
    return '';
  };
  for (let i = 0; i < n; i++) if (!scenes[i] && SCENE_DOOR[kinds[i]]) scenes[i] = deal(SCENE_DOOR[kinds[i]], livedIn.has(i));

  const knock = kinds.map((k, i) => !!scenes[i] && k !== 'eyes' && sceneById(scenes[i])?.label !== 'try');
  const offset = kinds.map(() => Math.floor(rnd() * 64));
  return { kinds, knock, hallway, nested, scenes, wet, offset };
}

// --- One door's scene, a knock at a time ---------------------------------------------------------

const LOCKS = ['', 'chain', 'barred'];
const views = (beat) => new Set(String(beat?.see || '').split(/\s+/).filter(Boolean));
export const beatViews = views;
const isNight = (m) => {
  const t = ((Number(m) % 1440) + 1440) % 1440;
  return t >= HOURS.curfew || t < 6 * 60;
};
const isLeavingTime = (m, day) => {
  const t = ((Number(m) % 1440) + 1440) % 1440;
  return isWorkday(day) && t >= HOURS.schoolOpens && t < HOURS.walkBell;
};

// Once they have said they are out for the day, nobody is in until school is done.
const stillOut = (m) => ((Number(m) % 1440) + 1440) % 1440 < HOURS.schoolDone;

// A door's story for the day. `facts` is what the player has learnt about the house so far,
// and only ever grows: who: '' | 'in' | 'none', lock: '' | 'chain' | 'barred', light: '' | 'on' | 'off'.
export function createStory(sceneId, offset = 0) {
  return { scene: sceneId || '', beat: 0, night: 0, left: 0, knocks: 0, offset, marks: [], facts: { who: '', lock: '', light: '' } };
}

// Knock once. Returns { beat, from } where `from` says which list it came from: 'day' (the
// door's own scene), 'night', 'leaving' (a beat that is only a line) or '' (no scene at all).
// The beat it hands back is already made safe against what the player knows: a door that is
// barred does not open, a light that went out does not come back on.
export function knockStory(story, { minutes = HOURS.wake + 60, day = 1 } = {}) {
  const scene = sceneById(story.scene);
  story.knocks++;
  if (!scene) return { beat: null, from: '' };
  let beat;
  let from = 'day';
  if (scene.home && isNight(minutes)) {
    beat = NIGHT.beats[Math.min(story.night++, NIGHT.beats.length - 1)];
    from = 'night';
  } else if (scene.home && !scene.stays && story.beat === 0 && (isLeavingTime(minutes, day) || (story.left > 0 && stillOut(minutes)))) {
    beat = { say: story.left++ ? LEFT : LEAVING[story.offset % LEAVING.length] };
    from = 'leaving';
  } else {
    beat = scene.beats[Math.min(story.beat, scene.beats.length - 1)];
    story.beat = Math.min(story.beat + 1, scene.beats.length);
  }
  if (beat.mark && !story.marks.includes(beat.mark)) story.marks.push(beat.mark);
  const f = story.facts;
  const see = views(beat);
  // Never take anything back.
  if (f.light === 'off') {
    see.delete('light');
    see.delete('shadow');
  }
  if (f.lock === 'barred' || f.who === 'none') ['crack', 'eye', 'chain', 'hand'].forEach((v) => see.delete(v));
  if (f.lock === 'chain' && see.has('crack')) see.add('chain');
  if (see.has('chain')) see.add('crack');
  // And learn.
  if (beat.who && !f.who) f.who = beat.who;
  if (see.has('crack') || beat.speak || beat.talk) f.who = f.who || 'in';
  const lock = beat.lock || (see.has('chain') ? 'chain' : '');
  if (LOCKS.indexOf(lock) > LOCKS.indexOf(f.lock)) f.lock = lock;
  if (see.has('light') && !f.light) f.light = 'on';
  if (beat.light === 'off') f.light = 'off';
  return { beat, from, see };
}
// Has this door come to rest (knocking again changes nothing)?
export const storyAtRest = (story) => {
  const scene = sceneById(story.scene);
  return !scene || story.beat >= scene.beats.length;
};

// Lines from a list in turn, reshuffled each time round, never the same one twice running.
export function makeCycler(list, rnd = Math.random) {
  const items = Array.isArray(list) ? list.filter(Boolean) : [];
  let order = [];
  let last = -1;
  return () => {
    if (!items.length) return null;
    if (!order.length) {
      order = shuffle(items.map((_, i) => i), rnd);
      if (order.length > 1 && order[order.length - 1] === last) order.reverse();
    }
    last = order.pop();
    return items[last];
  };
}
