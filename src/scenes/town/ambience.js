import { LOTS } from './townPlan.js';

// Quiet places of their own in the bigger city: what you hear depends on where you stand and the
// hour. Loops (birds, water, the market, wind, hums, machines, crickets) fade with distance from
// their place; small sounds (drips under the arches, gulls, the hall clock, far dogs) come at
// uneven gaps. At most three loops at once: the loudest three win, and the ones already playing
// get a small head start so two places side by side do not flicker.
//
//   const amb = createAmbience({ sound });
//   amb.update(dt, { x, z, yaw, minutes, riding });  // every frame while in the city
//   amb.stop();                                       // leaving the city, a menu, an ending
//
// yaw and riding are accepted for later and not used. The sound object only needs the methods it
// has; any missing one is skipped.

const MAX_LOOPS = 3;
const KEEP = 0.06; // head start for a loop that is already playing
const OFF = 0.02; // below this a loop is not worth a slot

// A rectangle in the plan's terms (x0..x1, z from zS south to zN north), and how far its sound carries.
const rect = (x0, x1, zA, zB, fade) => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(zA, zB), z1: Math.max(zA, zB), fade });
const lotRect = (id, fade) => rect(LOTS[id].x0, LOTS[id].x1, LOTS[id].z0, LOTS[id].z1, fade);
const point = (x, z, r, fade) => rect(x - r, x + r, z - r, z + r, fade);

// 1 inside, falling to 0 at `fade` metres outside.
function near(r, x, z) {
  const dx = x < r.x0 ? r.x0 - x : x > r.x1 ? x - r.x1 : 0;
  const dz = z < r.z0 ? r.z0 - z : z > r.z1 ? z - r.z1 : 0;
  if (dx === 0 && dz === 0) return 1;
  const d = Math.sqrt(dx * dx + dz * dz);
  return d >= r.fade ? 0 : 1 - d / r.fade;
}
const nearest = (rs, x, z) => {
  let best = 0;
  for (let i = 0; i < rs.length; i++) {
    const v = near(rs[i], x, z);
    if (v > best) best = v;
  }
  return best;
};

// Hours as minutes of the day.
const H = (h) => h * 60;
const between = (m, a, b) => (a <= b ? m >= a && m < b : m >= a || m < b);

export const PLACES = {
  allotments: lotRect('allotments', 12),
  canalBirds: rect(-125, 112, 64.5, 105, 10),
  hospitalGarden: [rect(-27.5, 27.5, -130, -118.6, 5), rect(-27.5, 27.5, -153.5, -146, 5)],
  hives: point(87, 27, 2, 10),
  water: rect(-125, 112, 68, 82, 8),
  arches: [point(112, 75, 1, 12), point(-125, 75, 1, 12)],
  market: rect(-19, 19, 24, 54, 14),
  sidings: rect(-100, -40, -50, 10, 10),
  stones: lotRect('stones', 10),
  newRows: lotRect('newRows', 8),
  newRowsInside: lotRect('newRows', 0.001),
  works: lotRect('works', 15),
  mixer: point(-51.5, -192.5, 2, 12),
  gulls: rect(-125, 112, 64.5, 105, 25),
  hall: rect(-6, 4, -137, -130, 3),
};

// Each loop: the sound method, its loudest level, and how loud it should be here and now.
// Levels stay well under a footstep: the layers in sound.js already sit low on their own bus.
const LOOPS = [
  { name: 'birds', max: 0.55, level: (x, z, m) => (between(m, H(6), H(20)) ? Math.max(near(PLACES.allotments, x, z), near(PLACES.canalBirds, x, z), nearest(PLACES.hospitalGarden, x, z)) : 0) },
  { name: 'bees', max: 0.6, level: (x, z, m) => (between(m, H(8), H(19)) ? near(PLACES.hives, x, z) : 0) },
  { name: 'water', max: 0.6, level: (x, z) => near(PLACES.water, x, z) },
  { name: 'crowdMurmur', max: 0.6, level: (x, z, m) => (between(m, H(8), H(19)) ? near(PLACES.market, x, z) : 0) },
  { name: 'breeze', max: 0.5, level: (x, z) => Math.max(near(PLACES.sidings, x, z), near(PLACES.stones, x, z)) },
  { name: 'electricHum', max: 0.5, level: (x, z) => near(PLACES.newRows, x, z) },
  { name: 'machineHum', max: 0.5, level: (x, z, m) => (between(m, H(7), H(18)) ? near(PLACES.works, x, z) : 0) },
  { name: 'paintMixer', max: 0.5, level: (x, z, m) => (between(m, H(7), H(18)) ? near(PLACES.mixer, x, z) : 0) },
  // Crickets everywhere at night, except in and right round New Rows (on purpose).
  { name: 'crickets', max: 0.35, level: (x, z, m) => (between(m, H(21), H(5)) ? 1 - near(PLACES.newRows, x, z) : 0) },
];

const dayOf = (m) => ((m % 1440) + 1440) % 1440;

export function createAmbience({ sound, rng = Math.random } = {}) {
  const s = sound || {};
  const loops = LOOPS.map((l) => ({ ...l, fn: typeof s[l.name] === 'function' ? s[l.name] : null, want: 0, on: false, pick: false }));
  const call = (name, v) => {
    const f = s[name];
    if (typeof f === 'function') f.call(s, v);
  };

  // Timers for the small sounds, in seconds.
  let dripT = 2;
  let gullT = 20 + rng() * 30;
  let tickT = 1;
  let dogT = -1; // seconds until the next far dog tonight; -1 when none is due
  let dogsLeft = 0;
  let night = false;

  function stopLoops() {
    for (const l of loops) {
      if (l.on && l.fn) l.fn.call(s, 0);
      l.on = false;
      l.want = 0;
      l.pick = false;
    }
  }

  function update(dt, p) {
    if (!p) return;
    const d = Math.min(Math.max(dt || 0, 0), 0.25);
    const x = p.x;
    const z = p.z;
    const m = dayOf(p.minutes || 0);

    // Loops: how loud each wants to be, then the loudest three (no sorting, no arrays).
    for (const l of loops) {
      l.want = l.fn ? l.level(x, z, m) * l.max : 0;
      l.pick = false;
    }
    for (let k = 0; k < MAX_LOOPS; k++) {
      let best = null;
      let bestV = OFF;
      for (const l of loops) {
        if (l.pick) continue;
        const v = l.want + (l.on ? KEEP : 0);
        if (l.want > OFF && v > bestV) {
          best = l;
          bestV = v;
        }
      }
      if (!best) break;
      best.pick = true;
    }
    for (const l of loops) {
      if (l.pick) {
        l.fn.call(s, l.want);
        l.on = true;
      } else if (l.on) {
        l.fn.call(s, 0);
        l.on = false;
      }
    }

    // Drips under the two arches where the canal goes through the wall.
    const arch = nearest(PLACES.arches, x, z);
    if (arch > 0) {
      dripT -= d;
      if (dripT <= 0) {
        call('drip', 0.6 * arch);
        dripT = 1.6 + rng() * 4.5;
      }
    }

    // Gulls over the canal by day, now and then.
    const g = near(PLACES.gulls, x, z);
    if (g > 0 && between(m, H(6), H(20))) {
      gullT -= d;
      if (gullT <= 0) {
        call('gullCry', 0.35 + 0.5 * g);
        gullT = 30 + rng() * 50;
      }
    }

    // The clock in the old hospital's hall.
    const hall = near(PLACES.hall, x, z);
    if (hall > 0) {
      tickT -= d;
      if (tickT <= 0) {
        call('clockTick', 0.5 * hall);
        tickT += 1;
        if (tickT < 0) tickT = 1;
      }
    } else tickT = 1;

    // Dogs far away, once or twice a night (never in New Rows).
    const isNight = between(m, H(21), H(5));
    if (isNight && !night) {
      dogsLeft = rng() < 0.5 ? 1 : 2;
      dogT = 40 + rng() * 120;
    }
    if (!isNight) dogsLeft = 0;
    night = isNight;
    if (dogsLeft > 0) {
      dogT -= d;
      if (dogT <= 0 && near(PLACES.newRowsInside, x, z) === 0) {
        call('dogBark', 0.25 + rng() * 0.3);
        dogsLeft--;
        dogT = 90 + rng() * 240;
      }
    }
  }

  function stop() {
    stopLoops();
    dripT = 2;
    tickT = 1;
  }

  return { update, stop };
}
