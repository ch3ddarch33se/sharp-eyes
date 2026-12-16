// The same checks for every district of the bigger city (src/scenes/town/*.js), in Node.
//
//   import { checkDistrict } from './helpers/townCheck.js';
//   test('market', () => checkDistrict('market', buildMarket, { lots: ['market'] }));
//
// Builds the district with a pretend game round it and looks at what came out: is it inside its
// plot, is it light enough to draw, can the player get to everything there is to use, does using
// everything (by day, by night, twice) do only things the game can do, and does a minute of it run.
import './fakeCanvas.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCityKit } from '../../src/scenes/props/cityKit.js';
import { createTownKit } from '../../src/scenes/town/townKit.js';
import { LOTS } from '../../src/scenes/town/townPlan.js';
import { CLUES } from '../../src/data/clues.js';

export const TALKERS = ['citizen', 'kiosk', 'neighbour', 'secondGrader', 'parent', 'grocer', 'cafe', 'barber', 'wife', 'gardener', 'bargee', 'guard', 'caretaker', 'foreman', 'clerk', 'operator', 'stranger', 'raver', 'dealer'];
const KINDS = ['note', 'paper', 'old', 'plaque', 'poster', 'screen', 'sign', 'wall', 'look'];
const R = 0.3;

// A game that writes down what is asked of it. Everything that is asked is also checked.
export function fakeGame({ minutes = 600, day = 1, credits = 50 } = {}) {
  const calls = [];
  const flags = {};
  const bag = new Map();
  const s = { minutes, day, credits };
  const note = (name, ...args) => {
    calls.push([name, ...args]);
  };
  const io = {
    calls,
    s,
    say: (text, who = '') => {
      assert.equal(typeof text, 'string', 'io.say needs a string');
      assert.ok(text.trim().length > 0, 'io.say with nothing to say');
      note('say', text, who);
    },
    read: (item) => {
      assert.ok(item && typeof item === 'object', 'io.read needs an object');
      if (item.kind) assert.ok(KINDS.includes(item.kind), `io.read: unknown kind ${item.kind}`);
      assert.ok(item.canvas || item.title || (item.lines && [].concat(item.lines).length), 'io.read with nothing on it');
      note('read', item.title || '');
      item.onClose?.();
    },
    clue: (id) => {
      assert.ok(CLUES[id], `unknown clue ${id}`);
      note('clue', id);
      return true;
    },
    number: (digits) => {
      assert.match(String(digits), /^\d{4}$/, 'a telephone number has four digits');
      note('number', String(digits));
    },
    talk: (id, opts = {}) => {
      assert.ok(TALKERS.includes(id), `unknown character ${id}`);
      note('talk', id, opts);
      return true;
    },
    choose: ({ title, options, onPick }) => {
      assert.ok(title, 'io.choose needs a title');
      assert.ok(Array.isArray(options) && options.length >= 1 && options.length <= 9, 'io.choose needs 1 to 9 options');
      for (const o of options) assert.ok(o.id && o.label, 'an option needs an id and a label');
      note('choose', title);
      const free = options.filter((o) => !o.off);
      onPick?.(free.length ? free[calls.length % free.length].id : null);
    },
    wait: ({ text = '', minutes: m = 0, then } = {}) => {
      assert.ok(Number.isFinite(m) && m >= 0 && m <= 600, 'io.wait: minutes between 0 and 600');
      s.minutes += m;
      note('wait', text, m);
      then?.();
    },
    bag: {
      has: (id) => (bag.get(id) || 0) > 0,
      count: (id) => bag.get(id) || 0,
      add: (id, n = 1) => {
        bag.set(id, (bag.get(id) || 0) + n);
        note('bag.add', id, n);
      },
      take: (id, n = 1) => {
        if ((bag.get(id) || 0) < n) return false;
        bag.set(id, bag.get(id) - n);
        note('bag.take', id, n);
        return true;
      },
      list: () => [...bag.keys()],
    },
    credits: () => s.credits,
    earn: (n) => {
      assert.ok(Number.isFinite(n), 'io.earn needs a number');
      s.credits += n;
    },
    spend: (n) => {
      if (s.credits < n) return false;
      s.credits -= n;
      return true;
    },
    flag: (name, value) => {
      if (value === undefined) return flags[name];
      flags[name] = value;
      note('flag', name, value);
      return value;
    },
    minutes: () => s.minutes,
    day: () => s.day,
    suspect: (n, why) => note('suspect', n, why),
    remember: (who, fact) => note('remember', who, fact),
    ending: (id) => note('ending', id),
    duty: (what) => note('duty', what),
    place: (p) => note('place', p),
    phone: (id) => note('phone', id),
    jobAt: () => '',
    leadAt: () => 'Look',
    leadState: () => 'open',
    leadUse: (spot) => note('lead', spot),
    leadStart: (id) => note('leadStart', id),
    leadShop: (from) => note('leadShop', from),
    doJob: () => null,
    jobs: () => note('jobs'),
    placeSeen: () => {},
    noticed: () => {},
    people: () => [],
    player: { x: 0, z: 0, yaw: 0, pitch: 0, eyeY: 1.6, speed: 0, moving: false, crouched: false },
    sound: new Proxy({}, { get: () => () => {} }),
    rng: Math.random,
  };
  return io;
}

const inRect = (r, x, z) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;

// Where the player can get to inside the plots, starting from the pavements round them.
// -> { ok(x, z), near(x, z, r): a point somebody can stand on within r of it, or null }
export function reachable(parts, lots, { step = 0.2 } = {}) {
  const walk = parts.flatMap((p) => p.walkable);
  const block = parts.flatMap((p) => p.colliders);
  const x0 = Math.min(...lots.map((l) => l.x0)) - 2;
  const x1 = Math.max(...lots.map((l) => l.x1)) + 2;
  const z0 = Math.min(...lots.map((l) => l.z1)) - 2;
  const z1 = Math.max(...lots.map((l) => l.z0)) + 2;
  const nx = Math.ceil((x1 - x0) / step);
  const nz = Math.ceil((z1 - z0) / step);
  const inLot = (x, z) => lots.some((l) => x >= l.x0 && x <= l.x1 && z <= l.z0 && z >= l.z1);
  const free = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * step;
      const z = z0 + (j + 0.5) * step;
      const pavement = !inLot(x, z); // what lies round a plot is the street, and the street is the lead's
      if (!pavement && !walk.some((r) => inRect(r, x, z))) continue;
      const hit = block.some((c) => {
        const dx = x - Math.max(c.minX, Math.min(c.maxX, x));
        const dz = z - Math.max(c.minZ, Math.min(c.maxZ, z));
        return dx * dx + dz * dz < R * R - 1e-9;
      });
      if (!hit) free[j * nx + i] = pavement ? 2 : 1;
    }
  }
  const seen = new Uint8Array(nx * nz);
  const queue = [];
  for (let k = 0; k < free.length; k++) {
    if (free[k] === 2) {
      seen[k] = 1;
      queue.push(k);
    }
  }
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q];
    const i = k % nx;
    const j = (k - i) / nx;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const n = b * nx + a;
      if (!free[n] || seen[n]) continue;
      seen[n] = 1;
      queue.push(n);
    }
  }
  const cell = (x, z) => {
    const i = Math.floor((x - x0) / step);
    const j = Math.floor((z - z0) / step);
    return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i;
  };
  let island = 0;
  for (let k = 0; k < free.length; k++) if (free[k] === 1 && !seen[k]) island++;
  return {
    ok: (x, z) => {
      const k = cell(x, z);
      return k >= 0 && seen[k] === 1;
    },
    near(x, z, r) {
      let best = null;
      let bd = r * r;
      for (let k = 0; k < seen.length; k++) {
        if (!seen[k]) continue;
        const i = k % nx;
        const px = x0 + (i + 0.5) * step;
        const pz = z0 + ((k - i) / nx + 0.5) * step;
        const d = (px - x) ** 2 + (pz - z) ** 2;
        if (d <= bd) {
          bd = d;
          best = { x: px, z: pz, d: Math.sqrt(d) };
        }
      }
      return best;
    },
    islandArea: island * step * step, // ground the player may walk on but can never get to
  };
}

// Build it, look it over, use everything. Throws (with everything that is wrong) or returns what it found.
export function checkDistrict(name, build, { lots = [name], triangles = 45000, calls = 34, over = 1.2, shared = [] } = {}) {
  const wrong = [];
  const kit = createCityKit({ lampText: 'INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY.' });
  const io = fakeGame();
  const tools = createTownKit(kit);
  const d = build(kit, { io, rng: Math.random, tools });
  assert.ok(d && Array.isArray(d.parts) && d.parts.length, `${name}: no parts`);
  const rects = lots.map((id) => {
    assert.ok(LOTS[id], `no such plot: ${id}`);
    return LOTS[id];
  });
  // --- Size and place ---
  let tris = 0;
  let draws = 0;
  const box = new THREE.Box3();
  const everything = [...d.parts.map((p) => p.group), ...(d.groups || [])];
  for (const g of everything) {
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      if (!o.isMesh) return;
      draws += 1;
      const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
      tris += (n / 3) * (o.isInstancedMesh ? o.count : 1);
      if (!/^t:|/.test(o.name) || shared.includes(o.name)) return;
      box.setFromObject(o);
      const inside = rects.some((l) => box.min.x >= l.x0 - 14 && box.max.x <= l.x1 + 14 && box.min.z >= l.z1 - 14 && box.max.z <= l.z0 + 14);
      const some = rects.reduce((u, l) => ({ x0: Math.min(u.x0, l.x0), x1: Math.max(u.x1, l.x1), z0: Math.max(u.z0, l.z0), z1: Math.min(u.z1, l.z1) }), { ...rects[0] });
      const within = box.min.x >= some.x0 - over && box.max.x <= some.x1 + over && box.min.z >= some.z1 - over && box.max.z <= some.z0 + over;
      if (!within && !inside) wrong.push(`${o.name || 'a mesh'} reaches out of the plot: x ${box.min.x.toFixed(1)}..${box.max.x.toFixed(1)}, z ${box.min.z.toFixed(1)}..${box.max.z.toFixed(1)}`);
    });
  }
  if (tris > triangles) wrong.push(`${Math.round(tris)} triangles (at most ${triangles})`);
  if (draws > calls) wrong.push(`${draws} meshes (at most ${calls})`);
  // --- What can be used ---
  const spots = d.spots || [];
  const ids = new Set();
  const way = reachable(d.parts, rects);
  if (way.islandArea > 1.5) wrong.push(`${way.islandArea.toFixed(1)} m2 of walkable ground cannot be reached`);
  for (const sp of spots) {
    if (!sp.id || ids.has(sp.id)) wrong.push(`spot without an id of its own: ${sp.id}`);
    ids.add(sp.id);
    if (!sp.pos || ![sp.pos.x, sp.pos.y, sp.pos.z].every(Number.isFinite)) {
      wrong.push(`${sp.id}: no place`);
      continue;
    }
    if (typeof sp.use !== 'function') wrong.push(`${sp.id}: cannot be used`);
    const r = sp.radius || 2.2;
    // Measured from the eyes, as the game does: standing 1.6 m up, or crouching at 0.5 m.
    const dy = sp.pos.y - (sp.low ? 0.5 : 1.6);
    const flat = Math.sqrt(Math.max(0, r * r - dy * dy));
    const st = way.near(sp.pos.x, sp.pos.z, Math.max(0.25, flat - 0.1));
    if (!st) wrong.push(`${sp.id}: nobody can stand close enough (radius ${r}, ${sp.pos.x.toFixed(1)}, ${sp.pos.z.toFixed(1)})`);
  }
  // --- Use everything: in the morning, in the afternoon, at night, with an empty and a full purse ---
  for (const [minutes, day, credits] of [[540, 1, 0], [900, 2, 50], [1330, 3, 50], [1400, 6, 5], [700, 7, 50]]) {
    io.s.minutes = minutes;
    io.s.day = day;
    io.s.credits = credits;
    try {
      d.reset?.({ day, minutes, fresh: true });
    } catch (err) {
      wrong.push(`reset on day ${day}: ${err.stack.split('\n').slice(0, 3).join(' ')}`);
    }
    for (let round = 0; round < 3; round++) {
      for (const sp of spots) {
        try {
          const label = typeof sp.label === 'function' ? sp.label() : sp.label;
          if (label != null && typeof label !== 'string') wrong.push(`${sp.id}: the label is not words`);
          if (sp.enabled && !sp.enabled()) continue;
          if (label) sp.use();
        } catch (err) {
          wrong.push(`${sp.id} at ${minutes}: ${err.message}`);
        }
      }
    }
    try {
      const c = rects[0];
      const player = { x: (c.x0 + c.x1) / 2, z: (c.z0 + c.z1) / 2, yaw: 0, pitch: 0, eyeY: 1.6, speed: 0, moving: false, crouched: false };
      for (let t = 0; t < 400; t++) d.update?.(0.05, player, { minutes: minutes + t * 0.025, day });
    } catch (err) {
      wrong.push(`update at ${minutes}: ${err.stack.split('\n').slice(0, 3).join(' ')}`);
    }
  }
  // --- Footpaths for the passers-by lie on walkable ground ---
  if (d.paths) {
    const { nodes = {}, edges = [], joins = [] } = d.paths;
    for (const [id, n] of Object.entries(nodes)) if (!way.near(n.x, n.z, 0.3)) wrong.push(`path point ${id} is not on free ground`);
    for (const [a, b] of edges) {
      if (!nodes[a] || !nodes[b]) {
        wrong.push(`path ${a}-${b} names a point that does not exist`);
        continue;
      }
      const len = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
      for (let s = 0; s <= len; s += 0.25) {
        const k = len ? s / len : 0;
        if (!way.near(nodes[a].x + (nodes[b].x - nodes[a].x) * k, nodes[a].z + (nodes[b].z - nodes[a].z) * k, 0.3)) {
          wrong.push(`path ${a}-${b} runs through something`);
          break;
        }
      }
    }
    for (const id of joins) if (!nodes[id]) wrong.push(`join ${id} does not exist`);
    if (Object.keys(nodes).length && !joins.length) wrong.push('the paths join nothing');
  }
  for (const q of d.people || []) {
    if (!q.id || typeof q.drive !== 'function') wrong.push(`a person without an id or a drive: ${q.id}`);
    if (q.character && !TALKERS.includes(q.character)) wrong.push(`${q.id}: unknown character ${q.character}`);
  }
  assert.deepEqual(wrong, [], `${name}:\n  ${wrong.join('\n  ')}`);
  return { triangles: Math.round(tris), meshes: draws, spots: spots.length, calls: io.calls, district: d, kit };
}
