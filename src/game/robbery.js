import {
  ROB_LABELS, ROB_HOW, ROB_START, ROB_LEFT, ROB_MONEY, ROB_ITEM, ROB_NOTHING, ROB_EMPTY, ROB_SNATCH, ROB_SEEN, ROB_FINE, ROB_FINE_NONE, ROB_BAND,
} from '../data/robbery.js';
import { ITEMS } from '../data/items.js';

// Robbing cars. No scene in here: a car is an id and a place. Breaking into one takes a few
// seconds beside it; whoever looks your way meanwhile, or is near enough to hear, has seen you.
// Unseen, you keep what you find and are only watched more closely. Seen, the wristband takes a
// fine, the one who saw it tells the others, and the two in grey coats come. They know what you
// did: being caught after that is an ending of its own (io.robbed() tells the game).
//
//   const rob = createRobbery({ io, rng, cameras });
//   rob.label(id), rob.use(id, at, locked)   for the handle of a parked car; locked() says "Locked."
//   rob.snatch(id, at)                       from a driver whose window is down
//   rob.update(dt, player), rob.reset(day)

export const NEED = 3.4; // seconds beside the car
export const FINE = 10;
const HEARD = 3.5; // metres: this near, they need not be looking
const SEES = 16;
const FACING = 0.35; // how squarely they must face you (a cosine)
const STARE = 0.5; // seconds before they believe it
const CAMERA = 9; // a lamppost this near has seen something, if not who
const BARS = 6;

const THINGS = ['torch', 'busPass', 'parcel', 'newspaper', 'apple', 'tea', 'soap', 'matches', 'bun'].filter((id) => ITEMS[id]);

export function createRobbery({ io, rng = Math.random, cameras = [] } = {}) {
  const tried = new Set();
  const robbed = new Set();
  const later = [];
  let job = null; // the car being broken into: { id, at, reach, t, tick, stare, who, seen }
  let count = 0;
  let today = 0;
  let told = false;

  const pick = (list) => list[Math.floor(rng() * list.length) % list.length];
  const say = (text, who = '') => io.say?.(text, who);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
  const sound = (name) => io.sound?.[name]?.();

  // Somebody saw. `who` is one of the people, or null for a driver.
  function seen(who) {
    const role = who ? (ROB_SEEN[who.role] ? who.role : 'adult') : 'driver';
    const line = pick(ROB_SEEN[role]);
    say(line, who ? io.nameOf?.(who) || '' : io.driverName || '');
    if (who?.key) io.remember?.(who.key, 'stole');
    const fine = Math.min(FINE, Math.max(0, Math.floor(io.credits?.() || 0)));
    if (fine > 0) io.spend?.(fine);
    later.push({ t: 2.6, fn: () => say(fine > 0 ? fill(ROB_FINE, { n: fine }) : ROB_FINE_NONE) });
    io.robbed?.();
    io.report?.(ROB_BAND);
  }

  function loot(scale = 1) {
    count += 1;
    const r = count === 1 ? 0 : rng(); // the first one is always worth it
    if (r < 0.5 || scale > 1) {
      const n = Math.round((6 + Math.floor(rng() * 11)) * scale);
      io.earn?.(n);
      sound('coins');
      return { n };
    }
    if (r < 0.82) {
      const id = pick(THINGS);
      io.bag?.add?.(id, 1);
      return { item: ITEMS[id].name.toLowerCase() };
    }
    return {};
  }

  function finish() {
    const { id, at, seen: caught } = job;
    job = null;
    robbed.add(id);
    sound('click');
    const got = loot();
    const text = got.n ? fill(pick(ROB_MONEY), got) : got.item ? fill(pick(ROB_ITEM), got) : pick(ROB_NOTHING);
    if (caught) later.push({ t: 4.6, fn: () => say(text) });
    else {
      say(text);
      const filmed = cameras.some((c) => Math.hypot(c.x - at.x, c.z - at.z) < CAMERA);
      // One car too many: nobody saw you, but it adds up.
      if (io.suspect?.(filmed ? 24 : 14, 'car')) io.robbed?.();
    }
  }

  function watcher() {
    let best = null;
    let bd = Infinity;
    for (const p of io.people?.() || []) {
      if (p.hidden || p.kind === 'wall') continue;
      const dx = job.px - p.x;
      const dz = job.pz - p.z;
      const d = Math.hypot(dx, dz);
      if (d > SEES || d >= bd) continue;
      if (d > HEARD) {
        if ((-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d < FACING) continue;
        if (io.blocked?.(p.x, p.z, job.px, job.pz)) continue;
      }
      best = p;
      bd = d;
    }
    return best;
  }

  return {
    get busy() { return !!job; },
    get count() { return count; },
    done: (id) => robbed.has(id),
    snatchLabel: ROB_LABELS.snatch,
    label(id, plain) {
      if (job && job.id === id) {
        const n = Math.min(BARS, Math.floor((job.t / NEED) * BARS));
        return `${ROB_LABELS.busy} ${'▮'.repeat(n)}${'▯'.repeat(BARS - n)}`;
      }
      if (robbed.has(id)) return ROB_LABELS.empty;
      return tried.has(id) ? ROB_LABELS.open : plain;
    },
    use(id, at, locked, { reach = 2.5 } = {}) {
      if (job) return;
      if (robbed.has(id)) return void say(pick(ROB_EMPTY));
      if (!tried.has(id)) {
        tried.add(id);
        locked?.();
        if (!told) later.push({ t: 2.2, fn: () => !job && say(fill(ROB_HOW, { use: io.keys?.('use') || 'E' })) });
        told = true;
        return;
      }
      job = { id, at: { x: at.x, z: at.z }, reach, t: 0, tick: 0, stare: 0, who: null, seen: false, px: at.x, pz: at.z };
      sound('rattle');
      say(pick(ROB_START));
    },
    // Straight out of somebody's hands, nearly: worth more, and always seen.
    snatch(id) {
      if (robbed.has(id)) return false;
      robbed.add(id);
      const { n } = loot(1.8);
      say(fill(ROB_SNATCH, { n }));
      sound('horn');
      later.push({ t: 1.6, fn: () => seen(null) });
      return true;
    },
    update(dt, player) {
      for (let i = later.length - 1; i >= 0; i--) {
        later[i].t -= dt;
        if (later[i].t <= 0) later.splice(i, 1)[0].fn();
      }
      if (!job || !player) return;
      job.px = player.x;
      job.pz = player.z;
      if (Math.hypot(player.x - job.at.x, player.z - job.at.z) > job.reach) {
        job = null;
        say(pick(ROB_LEFT));
        return;
      }
      job.t += dt;
      job.tick += dt;
      if (job.tick > 0.8) {
        job.tick = 0;
        sound('rattle');
      }
      if (!job.seen) {
        const who = watcher();
        job.stare = who ? job.stare + dt : Math.max(0, job.stare - dt);
        if (who && job.stare > STARE) {
          job.seen = true;
          seen(who);
        }
      }
      if (job.t >= NEED) finish();
    },
    // Every visit to the city; the cars have been filled again when it is another day.
    reset(day = 1) {
      job = null;
      later.length = 0;
      if (day !== today) {
        tried.clear();
        robbed.clear();
      }
      today = day;
    },
  };
}
