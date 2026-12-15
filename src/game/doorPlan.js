// Which front door is what today. Pure: numbers in, a plan out, so it can be tested without
// a scene. Every game and every day gets a different plan from its seed, but the rules hold:
// the doors on the player's own street show a little of everything at once, two doors next
// to each other are never the same kind, there is exactly one hallway in the city, and at most
// three doors that open when you are not looking.

export const KINDS = ['locked', 'paint', 'brick', 'nothing', 'another', 'hallway', 'chair', 'answers', 'eyes', 'empty'];

// How often each kind turns up away from the home street (locked is the plain answer).
const WEIGHTS = { locked: 0.38, answers: 0.15, paint: 0.13, brick: 0.09, nothing: 0.08, another: 0.08, chair: 0.09 };

// Everything the home street shows at once: all different, so neighbours always differ.
const HOME_MIX = ['locked', 'paint', 'brick', 'nothing', 'another', 'answers', 'chair', 'eyes'];

const NEIGHBOUR = 7.5; // metres: doors this close count as next to each other
const MAX_EYES = 3;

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

function pickWeighted(rnd, avoid) {
  const keys = Object.keys(WEIGHTS).filter((k) => !avoid.has(k));
  const pool = keys.length ? keys : Object.keys(WEIGHTS);
  let total = 0;
  for (const k of pool) total += WEIGHTS[k];
  let r = rnd() * total;
  for (const k of pool) {
    r -= WEIGHTS[k];
    if (r <= 0) return k;
  }
  return pool[pool.length - 1];
}

// doors: [{ id, empty, x, z }] (kit.doors). Returns { kinds, knock, hallway }:
//   kinds[i]   what door i is today ('home' for the player's own)
//   knock[i]   a locked door that offers "Knock" instead of "Try the door"
//   hallway    the index of today's hallway door (-1 if there is nowhere to put it)
export function planDoors(doors, { day = 1, seed = 0 } = {}) {
  const rnd = seeded((Number(seed) >>> 0) ^ Math.imul((Number(day) | 0) + 1, 0x9e3779b1));
  const n = doors.length;
  const kinds = new Array(n).fill('');
  const near = (i, j) => Math.hypot(doors[i].x - doors[j].x, doors[i].z - doors[j].z) < NEIGHBOUR;

  // Fixed ones first.
  doors.forEach((d, i) => {
    if (d.id === 'home') kinds[i] = 'home';
    else if (d.id === 'okafor' || d.empty) kinds[i] = 'empty';
  });

  // The home street: one of everything, in a different order each time.
  const home = [];
  doors.forEach((d, i) => {
    if (!kinds[i] && isHomeStreet(d)) home.push(i);
  });
  const mix = shuffle(HOME_MIX, rnd);
  home.forEach((i, k) => {
    kinds[i] = mix[k % mix.length];
  });

  // One hallway, somewhere on the way through the middle (anywhere, if there is no middle).
  const free = (test) => doors.map((d, i) => i).filter((i) => !kinds[i] && test(doors[i]));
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
    kinds[i] = pickWeighted(rnd, avoid);
  }

  const knock = kinds.map((k) => k === 'locked' && rnd() < 0.5);
  return { kinds, knock, hallway };
}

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
