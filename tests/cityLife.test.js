import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCrowd } from '../src/scenes/props/crowd.js';
import { cityRoutes } from '../src/scenes/props/cityRoutes.js';
import { seededRandom } from '../src/scenes/props/cityKit.js';
import { createCityLife } from '../src/scenes/props/cityLife.js';

const DT = 0.05;
const ROUTED = new Set(['walker', 'extra', 'scarf', 'follower']);

function lamps() {
  const out = [];
  for (let z = -2; z > -80; z -= 12) out.push({ x: 3, y: 3.7, z }, { x: -3, y: 3.7, z: z - 6 });
  return out;
}

function make(seed = 1) {
  const sounds = [];
  const io = {
    sound: new Proxy({}, { get: (t, k) => () => sounds.push(k) }),
  };
  const routes = cityRoutes();
  const life = createCityLife({
    crowd: createCrowd({ max: 72 }),
    routes,
    anchors: { adultDoor: { x: 2.2, z: -82.1 }, spawn: { x: 0, z: -0.4 }, exitSpawn: { x: -2.2, z: -80.6 } },
    lampHeads: lamps(),
    io,
    rng: seededRandom(seed),
  });
  const log = { say: [], event: [], coming: 0, caught: 0, lost: 0 };
  life.on('say', (e) => log.say.push(e));
  life.on('event', (e) => log.event.push(e));
  life.on('coming', () => log.coming++);
  life.on('caught', () => log.caught++);
  life.on('lost', () => log.lost++);
  return { life, routes, log, sounds };
}

function edgeDist(routes, x, z) {
  let best = Infinity;
  for (const [a, b] of routes.edges) {
    const A = routes.nodes[a];
    const B = routes.nodes[b];
    const dx = B.x - A.x;
    const dz = B.z - A.z;
    const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - A.x - dx * t, z - A.z - dz * t));
  }
  return best;
}

// A player who wanders the net, now walking, now running, now standing, never into anyone.
function wanderer(routes, rng, start = 'home.m0') {
  const p = { x: routes.nodes[start].x, z: routes.nodes[start].z, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  let to = start;
  let pause = 0;
  let speed = 3;
  return {
    p,
    step(dt, people) {
      if (pause > 0) {
        pause -= dt;
        p.moving = false;
        return;
      }
      const T = routes.nodes[to];
      const dx = T.x - p.x;
      const dz = T.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.05) {
        const nb = routes.neighbours(to);
        to = nb[Math.floor(rng() * nb.length)];
        speed = rng() < 0.3 ? 4.6 : 3.0;
        if (rng() < 0.15) pause = 1 + rng() * 6;
        return;
      }
      const s = Math.min(d, speed * dt);
      const nx = p.x + (dx / d) * s;
      const nz = p.z + (dz / d) * s;
      p.yaw = Math.atan2(-dx, -dz);
      // The player's own collision: people are solid.
      const blocked = people.some((a) => !a.person.group.visible ? false : Math.hypot(a.x - nx, a.z - nz) < 0.65 && Math.hypot(a.x - nx, a.z - nz) < Math.hypot(a.x - p.x, a.z - p.z));
      if (blocked) {
        p.moving = false;
        if (rng() < 0.02) to = routes.near(p.x, p.z);
        return;
      }
      p.x = nx;
      p.z = nz;
      p.moving = true;
      p.speed = speed;
    },
  };
}

test('ten minutes with a wandering player: pavements, no overlap, no NaN, events one at a time', () => {
  const { life, routes, log } = make(3);
  const rng = seededRandom(99);
  const w = wanderer(routes, rng);
  const modes = new Set();
  let open = null;
  life.on('event', (e) => {
    if (e.phase === 'start') {
      assert.equal(open, null, `event ${e.id} started while ${open} was on`);
      open = e.id;
    } else {
      assert.equal(open, e.id);
      open = null;
    }
  });
  life.start({ day: 1, walked: false });
  let minPlayer = Infinity;
  for (let f = 0; f < (10 * 60) / DT; f++) {
    w.step(DT, life.people);
    life.update(DT, w.p);
    modes.add(life.debug.cls.mode);
    assert.ok(life.chant >= 0 && life.chant <= 1);
    if (f % 5) continue;
    for (const a of life.people) {
      if (a.hidden) continue;
      assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z) && Number.isFinite(a.yaw), `${a.key} NaN`);
      assert.ok(Number.isFinite(a.eye.y));
      if (a.kind === 'official') continue;
      if (ROUTED.has(a.kind) && !a.free && !a.box) {
        const d = edgeDist(routes, a.x, a.z);
        assert.ok(d < 0.5, `${a.key} (${a.kind}) is ${d.toFixed(2)} m off the pavement at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
      } else if (a.box) {
        const b = a.box;
        assert.ok(a.x >= b.minX - 0.05 && a.x <= b.maxX + 0.05 && a.z >= b.minZ - 0.05 && a.z <= b.maxZ + 0.05, `${a.key} (${a.kind}) left its place`);
      }
      minPlayer = Math.min(minPlayer, Math.hypot(a.x - w.p.x, a.z - w.p.z));
    }
  }
  assert.ok(minPlayer > 0.6, `someone walked into the player (${minPlayer.toFixed(2)} m)`);
  assert.ok(modes.has('chant') && modes.has('chat'), 'the class both chants and chatters');
  const starts = log.event.filter((e) => e.phase === 'start').length;
  assert.ok(starts >= 2, `only ${starts} events`);
  assert.ok(log.say.length > 3, 'something was overheard');
  for (let i = 1; i < log.say.length; i++) assert.ok(log.say[i].text, 'an overheard line has words');
});

test('every event can happen, and they never overlap', () => {
  for (const seed of [5, 8]) {
    const { life, routes, log } = make(seed);
    const rng = seededRandom(seed * 7);
    const w = wanderer(routes, rng, 'sq.m.a');
    life.start({ day: 2, walked: true });
    life.debug.ev.list = ['chime', 'movers', 'scarf', 'runner', 'repeat', 'same', 'count'];
    let open = null;
    const ended = new Set();
    life.on('event', (e) => {
      if (e.phase === 'start') {
        assert.equal(open, null);
        open = e.id;
      } else {
        open = null;
        ended.add(e.id);
      }
    });
    for (let f = 0; f < (16 * 60) / DT && ended.size < 7; f++) {
      w.step(DT, life.people);
      life.update(DT, w.p);
      for (const a of life.people) assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z));
    }
    assert.ok(ended.size >= 6, `seed ${seed}: only ${[...ended].join(', ')} ended`);
    assert.ok(log.say.length > 0);
  }
});

test('the officials catch a player who stands still', () => {
  const { life, log } = make(4);
  const p = { x: 0, z: -40, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  life.update(DT, p);
  life.alarm(2);
  assert.equal(life.officials.state, 'coming');
  assert.equal(log.coming, 1);
  assert.ok(life.officials.distance >= 28 || life.officials.distance === Infinity);
  for (let f = 0; f < 120 / DT && life.officials.state === 'coming'; f++) life.update(DT, p);
  assert.equal(life.officials.state, 'caught');
  assert.equal(log.caught, 1);
  assert.ok(life.officials.distance <= 1.2 && life.officials.distance > 0.6);
  life.callOff();
  assert.equal(life.officials.state, 'none');
});

// Standing at the far ends of town, facing north (nothing out of sight at home): they must still
// arrive, not start so far off that they give up on a player who never moved.
test('the officials reach a still player at home, the far east, the far west and the plaza', () => {
  for (const [x, z] of [[0, 0.6], [45, -77.6], [-45, -77.6], [0, -78]]) {
    const { life, log } = make(2);
    const p = { x, z, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
    life.update(DT, p);
    life.alarm(2);
    for (let f = 0; f < 120 / DT && life.officials.state === 'coming'; f++) life.update(DT, p);
    assert.equal(life.officials.state, 'caught', `at ${x}, ${z}`);
    assert.equal(log.lost, 0);
  }
});

test('the officials lose a player who runs away', () => {
  const { life, routes, log } = make(6);
  const p = { x: 0, z: -12, yaw: 0, eyeY: 1.6, moving: true, speed: 4.6 };
  life.update(DT, p);
  life.alarm(2);
  // Run, always toward the neighbouring point furthest (by the paths) from the officials.
  let to = routes.near(p.x, p.z);
  for (let f = 0; f < 240 / DT && life.officials.state === 'coming'; f++) {
    const T = routes.nodes[to];
    const d = Math.hypot(T.x - p.x, T.z - p.z);
    if (d < 0.05) {
      const o = routes.near(life.officials.x, life.officials.z);
      let best = to;
      let bl = -1;
      for (const n of routes.neighbours(to)) {
        if (routes.neighbours(n).length < 2) continue; // not into a dead end
        const l = routes.length(routes.path(o, n));
        if (l > bl) {
          bl = l;
          best = n;
        }
      }
      to = best;
    } else {
      const s = Math.min(d, 4.6 * DT);
      p.yaw = Math.atan2(-(T.x - p.x), -(T.z - p.z));
      p.x += ((T.x - p.x) / d) * s;
      p.z += ((T.z - p.z) / d) * s;
    }
    life.update(DT, p);
  }
  assert.equal(life.officials.state, 'lost');
  assert.equal(log.lost, 1);
  assert.equal(log.caught, 0);
});

test('talking: they stop and face you, then carry on, leave, or report', () => {
  const { life } = make(7);
  const p = { x: 0, z: -20, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  for (let f = 0; f < 40; f++) life.update(DT, p);
  const walker = life.people.find((a) => a.kind === 'walker' && !a.hidden);
  const kid = life.people.find((a) => a.character === 'secondGrader');
  const neighbour = life.people.find((a) => a.character === 'neighbour');
  assert.ok(neighbour && neighbour.place === 'nervous');
  const wall = life.people.find((a) => a.kind === 'wall');
  assert.equal(wall.label(), '');
  assert.equal(walker.label(), 'Talk');
  assert.equal(kid.label(), 'Talk');

  life.talkStart(walker.key);
  const x0 = walker.x;
  const z0 = walker.z;
  for (let f = 0; f < 60; f++) life.update(DT, p);
  assert.equal(walker.x, x0);
  assert.equal(walker.z, z0);
  const want = Math.atan2(-(p.x - walker.x), -(p.z - walker.z));
  assert.ok(Math.abs(Math.atan2(Math.sin(want - walker.yaw), Math.cos(want - walker.yaw))) < 0.1, 'faces the player');
  assert.equal(walker.label(), '');
  life.talkEnd(walker.key, '');
  assert.equal(walker.label(), 'Talk');

  life.talkStart(kid.key);
  life.talkEnd(kid.key, 'leaves');
  assert.equal(kid.label(), '');
  for (let f = 0; f < 40; f++) life.update(DT, p);
  assert.equal(kid.label(), '');

  const other = life.people.find((a) => a.kind === 'walker' && !a.hidden && a !== walker);
  life.talkStart(other.key);
  life.talkEnd(other.key, 'reports');
  life.update(DT, p);
  assert.equal(other.mood, 'reporting');
  for (let f = 0; f < 80; f++) life.update(DT, p);
  assert.equal(other.label(), '');
  assert.ok(other.hurry > 0, 'hurries off afterwards');
});

test('the chime: everyone stops and looks up, then carries on', () => {
  const { life } = make(9);
  const p = { x: 0, z: -40, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  for (let f = 0; f < 20; f++) life.update(DT, p);
  life.everyoneStops(8);
  const w = life.people.find((a) => a.kind === 'walker' && !a.hidden);
  const x0 = w.x;
  for (let f = 0; f < 100; f++) life.update(DT, p);
  assert.equal(w.x, x0);
  assert.ok(w.hp < 0, 'looking up');
  assert.equal(life.chant, 0, 'the class is silent too');
  for (let f = 0; f < 200; f++) life.update(DT, p);
  assert.equal(w.freeze <= 0, true);
});

test('a new morning differs from the last', () => {
  const { life } = make(11);
  const pos = () => life.people.filter((a) => a.kind === 'walker').map((a) => `${a.x.toFixed(1)},${a.z.toFixed(1)}`).join(';');
  life.start({ day: 1 });
  const a = pos();
  const evA = life.debug.ev.list.join();
  life.start({ day: 2, walked: true });
  assert.notEqual(pos(), a);
  assert.ok(life.debug.ev.list.length >= 2 && life.debug.ev.list.length <= 3);
  assert.ok(typeof evA === 'string');
  assert.ok(life.people.length <= 72);
});
