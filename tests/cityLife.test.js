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

// At ten on a Monday morning (unless told otherwise) the class is chanting and the yard is out.
// `more`: a world to walk in (cars, a road, walls).
function make(seed = 1, clock = { m: 640 }, more = {}) { // twenty to eleven: the class is in the square
  const sounds = [];
  const io = {
    sound: new Proxy({}, { get: (t, k) => () => sounds.push(k) }),
    minutes: () => clock.m,
  };
  const routes = cityRoutes();
  const life = createCityLife({
    crowd: createCrowd({ max: 72 }),
    routes,
    anchors: { adultDoor: { x: 2.2, z: -82.1 }, spawn: { x: 0, z: -0.4 }, exitSpawn: { x: -2.2, z: -80.6 } },
    lampHeads: lamps(),
    io,
    rng: seededRandom(seed),
    ...more,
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
        // They round corners a little inside the line, and go round each other (and the player)
        // up to 1.6 m off it.
        const room = Math.hypot(a.x - w.p.x, a.z - w.p.z) < 7 ? 2.4 : 1.7;
        assert.ok(d < room, `${a.key} (${a.kind}) is ${d.toFixed(2)} m off the pavement at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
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
  // Run, always toward the neighbouring point furthest (by the paths) from the officials, and
  // never straight back: somebody who paces up and down between two points is not running away.
  let to = routes.near(p.x, p.z);
  let from = null;
  for (let f = 0; f < 240 / DT && life.officials.state === 'coming'; f++) {
    const T = routes.nodes[to];
    const d = Math.hypot(T.x - p.x, T.z - p.z);
    if (d < 0.05) {
      const o = routes.near(life.officials.x, life.officials.z);
      let best = to;
      let bl = -1;
      for (const n of routes.neighbours(to)) {
        if (n === from || routes.neighbours(n).length < 2) continue; // not into a dead end
        const l = routes.length(routes.path(o, n));
        if (l > bl) {
          bl = l;
          best = n;
        }
      }
      from = to;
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

  // (Not an observer: they are never in a hurry.)
  const other = life.people.find((a) => a.kind === 'walker' && !a.hidden && a !== walker && a.role !== 'observer');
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
  assert.ok(life.people.length <= 100);
});

// --- The townspeople's day -----------------------------------------------------------------------

const doorwayNear = (life, x, z) => {
  const places = [...life.debug.houses, ...Object.values(life.debug.PLACE).filter(Boolean)];
  return places.some((pl) => pl.steps && pl.steps.some((s) => Math.hypot(s.x - x, s.z - z) < 1.2));
};

test('a Monday morning: out of front doors, into the school and work, never popping up in view', () => {
  const clock = { m: 7 * 60 + 30 };
  const { life } = make(12, clock);
  life.start({ day: 1 });
  const p = { x: 0, z: -40, yaw: Math.PI, eyeY: 1.6, moving: false, speed: 0 };
  const seen = new Map(life.debug.walkers.map((a) => [a, !a.hidden]));
  const inSchool = new Set();
  const inWork = new Set();
  for (let f = 0; f < (130 / 0.5) / DT; f++) { // 07:30 to 09:40
    life.update(DT, p);
    clock.m += DT * 0.5;
    for (const a of life.debug.walkers) {
      const was = seen.get(a);
      const is = !a.hidden;
      if (is && !was) {
        // Appeared: in a doorway, or somewhere the player could not see it happen.
        const d = Math.hypot(a.x - p.x, a.z - p.z);
        assert.ok(doorwayNear(life, a.x, a.z), `${a.key} appeared at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}, not in a doorway`);
        assert.ok(d > 3, `${a.key} appeared beside the player`);
      }
      if (!is && was && a.inPlace === life.debug.PLACE.school) inSchool.add(a.key);
      if (!is && was && a.inPlace === life.debug.PLACE.work) inWork.add(a.key);
      seen.set(a, is);
    }
  }
  assert.ok(inSchool.size >= 5, `${inSchool.size} went into the school`);
  assert.ok(inWork.size >= 2, `${inWork.size} went to work`);
  for (const a of life.debug.walkers) {
    assert.ok(a.role && a.res && a.house, `${a.key} has a role and a house`);
  }
});

test('people who keep to one place come and go on foot when the player is there to see it', () => {
  const clock = { m: 6 * 60 + 41 };
  const { life } = make(12, clock);
  life.start({ day: 1 });
  const p = { x: 0, z: -40, yaw: Math.PI, eyeY: 1.6, moving: false, speed: 0 };
  const { kids } = life.debug;
  const was = new Map();
  const go = (minutes) => {
    for (let f = 0; f < (minutes * 2) / DT; f++) {
      clock.m += DT * 0.5;
      life.update(DT, p);
      for (const k of kids) {
        // Nobody appears out of the air, or is gone into it, where the player is standing.
        if (was.has(k) && was.get(k) !== k.hidden) assert.ok(Math.hypot(k.x - p.x, k.z - p.z) > 30, `${k.key} ${k.hidden ? 'gone' : 'there'} at ${k.x.toFixed(1)}, ${k.z.toFixed(1)}`);
        was.set(k, k.hidden);
      }
    }
  };
  go(6);
  assert.ok(kids.some((k) => !k.hidden && k.shift), 'on their way from the school');
  go(60);
  assert.ok(kids.every((k) => !k.hidden && !k.shift), 'all there');
  assert.ok(kids.every((k) => Math.hypot(k.x - k.home0.x, k.z - k.home0.z) < 4));
  clock.m = 8 * 60 + 34; // the bell is at nine
  go(45);
  assert.ok(kids.every((k) => k.hidden), 'all in school');
});

test('after eight nobody goes in at the door of the walk, and there is no queue at it', () => {
  const clock = { m: 19 * 60 + 30 };
  const { life } = make(5, clock);
  life.start({ day: 1 });
  const p = { x: 6, z: -77, yaw: 0.6, eyeY: 1.6, moving: false, speed: 0 };
  let late = 0;
  life.on('adultDoor', (open) => (late += open && clock.m >= 20 * 60 ? 1 : 0));
  while (clock.m < 22 * 60 + 30) {
    clock.m += DT * 0.5;
    life.update(DT, p);
  }
  assert.equal(late, 0);
  assert.ok(life.people.filter((a) => a.kind === 'queue').every((a) => a.hidden));
});

test('when the player steps out at five past seven on a Monday, the city is already up', () => {
  const clock = { m: 7 * 60 + 5 };
  const { life } = make(12, clock);
  life.start({ day: 1 });
  const p = { x: 0, z: -2, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  const out = () => life.people.filter((a) => !a.hidden).length;
  assert.ok(out() >= 30, `${out()} people are out`);
  let home = 0; // people who come past on the player's own street in the first real minute and a half
  const met = new Set();
  for (let f = 0; f < 90 / DT; f++) {
    life.update(DT, p);
    clock.m += DT * 0.5;
    for (const a of life.debug.walkers) if (!a.hidden && Math.abs(a.x) < 5 && a.z > -26 && a.z < 2) met.add(a.key);
    home = met.size;
  }
  assert.ok(home >= 5, `${home} townspeople on the home street`);
});

test('about(): what a conversation knows about somebody', () => {
  const { life } = make(13);
  const p = { x: 0, z: -20, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  for (let f = 0; f < 20; f++) life.update(DT, p);
  const w = life.debug.walkers.find((a) => !a.hidden);
  const ab = life.about(w.key);
  assert.equal(ab.person, w.key);
  assert.ok(['child', 'student', 'adult', 'parent', 'elder', 'worker', 'observer'].includes(ab.role));
  assert.ok(typeof ab.errand === 'string' && ab.errand.length > 0);
  assert.equal(typeof ab.observerNear, 'boolean');
  // An observer is labelled like anybody else.
  const o = life.debug.walkers.find((a) => a.role === 'observer');
  assert.equal(life.about(o.key).label, 'Citizen');
  assert.equal(life.about(life.debug.kids[0].key).role, 'child');
  assert.equal(life.about('nobody'), null);
});

test('obey(): follows a step behind, waits, goes where asked', () => {
  const { life, routes } = make(14);
  const p = { x: 0, z: -12, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  for (let f = 0; f < 20; f++) life.update(DT, p);
  const w = life.debug.walkers.find((a) => !a.hidden && a.role !== 'observer' && Math.hypot(a.x - p.x, a.z - p.z) < 40);
  assert.ok(w, 'somebody out');
  // Stand beside them, talk, and ask them along; then walk north up the street.
  p.x = w.x;
  p.z = w.z + 1.2;
  life.talkStart(w.key);
  life.talkEnd(w.key, '');
  assert.ok(life.obey(w.key, 'follows'));
  let far = 0;
  for (let f = 0; f < 30 / DT; f++) {
    if (f > 40 && p.z > -22) {
      p.z -= 1.4 * DT;
      p.moving = true;
      p.speed = 1.4;
    } else p.moving = false;
    life.update(DT, p);
    if (f > 200) far = Math.max(far, Math.hypot(w.x - p.x, w.z - p.z));
  }
  assert.ok(far < 3.5, `kept within ${far.toFixed(1)} m`);
  assert.equal(w.doing, 'follow');

  assert.ok(life.obey(w.key, 'waits'));
  const x0 = w.x;
  for (let f = 0; f < 20 / DT; f++) life.update(DT, p);
  assert.equal(w.x, x0, 'waits where they are');

  assert.ok(life.obey(w.key, 'goes', { place: 'square' }));
  let reached = false;
  for (let f = 0; f < 120 / DT && !reached; f++) {
    life.update(DT, p);
    reached = w.doing === 'there' && w.target === life.debug.PLACE.square;
  }
  assert.ok(reached, `went to the square (${w.doing})`);
  assert.equal(life.obey('nobody', 'follows'), false);
  assert.ok(routes.nodes[routes.near(w.x, w.z)]);
});

test('people the player informed on are gone, every day after', () => {
  const clock = { m: 8 * 60 };
  const { life } = make(15, clock);
  const target = life.debug.walkers[3];
  life.start({ day: 2, gone: [target.key] });
  const p = { x: 0, z: -40, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  for (let f = 0; f < 4000; f++) {
    life.update(DT, p);
    clock.m += DT * 0.5;
    assert.ok(target.hidden, 'not seen again');
  }
  life.start({ day: 3, gone: [target.key] });
  assert.ok(target.gone && target.hidden);
  // A new game: everybody is back.
  life.start({ day: 1 });
  assert.ok(!target.gone);
});

test('they notice a player crawling, and say so', () => {
  const { life, log } = make(16);
  const k = life.debug.walkers.find((a) => !a.hidden && a.doing === 'there') || life.people.find((a) => a.kind === 'group' && !a.hidden);
  const p = { x: k.x + 1.5, z: k.z, yaw: 0, eyeY: 0.5, moving: false, speed: 0 };
  for (let f = 0; f < 40; f++) life.update(DT, p);
  assert.ok(log.say.some((s) => /drop|down there|pavement|nothing down/.test(s.text)), log.say.map((s) => s.text).join(' / '));
});

test('after curfew two officials walk the streets, and come for a player they see', () => {
  const clock = { m: 22 * 60 + 30 };
  const { life, log } = make(17, clock);
  life.start({ day: 1 });
  const p = { x: 0, z: -40, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  life.update(DT, p);
  assert.ok(life.debug.patrol.on, 'out on patrol');
  assert.ok(life.debug.walkers.filter((a) => !a.hidden).length <= 6, 'hardly anybody else out');
  assert.ok(life.debug.kids.every((k) => k.hidden), 'no class at night');
  for (let f = 0; f < 400 / DT && life.officials.state !== 'caught'; f++) {
    // Stand still facing whoever is nearest, so they are seen and they see.
    life.update(DT, p);
    clock.m += DT * 0.5;
  }
  assert.ok(log.coming >= 1, 'they came');
  assert.equal(life.officials.state, 'caught');
});

test('the officials reach a player standing in a gap in a fence (1 m, not 0.6)', async () => {
  const { createCityKit } = await import('../src/scenes/props/cityKit.js');
  const { buildCentre, buildBlocks } = await import('../src/scenes/props/city.js');
  const { buildEast } = await import('../src/scenes/props/eastSide.js');
  const { buildWest } = await import('../src/scenes/props/westSide.js');
  const { createMover } = await import('../src/engine/collision.js');
  const { createWayfinder } = await import('../src/engine/wayfinder.js');
  const kit = createCityKit();
  const parts = [buildCentre(kit, {}).part, ...buildBlocks(kit, {}).parts, ...buildEast(kit, {}).parts, ...buildWest(kit, {}).parts];
  const mover = createMover({ walkable: parts.flatMap((q) => q.walkable), colliders: parts.flatMap((q) => q.colliders), radius: 0.3 });
  for (const [x, z] of [[58.4, -14.9], [46.4, -17.1], [38.0, -53.5]]) {
    const caught = { n: 0 };
    const life = createCityLife({
      crowd: createCrowd({ max: 100 }),
      routes: cityRoutes(),
      doors: kit.doors,
      way: createWayfinder({ open: mover.allowed }),
      io: { minutes: () => 600 },
      rng: seededRandom(3),
    });
    life.on('caught', () => caught.n++);
    const p = { x, z, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
    life.update(DT, p);
    life.alarm(2);
    for (let f = 0; f < 150 / DT && life.officials.state === 'coming'; f++) life.update(DT, p);
    assert.equal(life.officials.state, 'caught', `at ${x}, ${z}: ${life.officials.state}, ${life.officials.distance.toFixed(2)} m`);
  }
});

// --- Found by the reviewers on 15 December ---

// One person on the street, sent from node a to node b, with nobody else about.
function alone(seed, from, to, more, player) {
  const { life, routes } = make(seed, { m: 600 }, more);
  const p = { x: 0, z: -60, yaw: 0, eyeY: 1.6, moving: false, speed: 0, ...player };
  for (let f = 0; f < 5; f++) life.update(DT, p);
  life.debug.ev.list = []; // no chime or other event to stop them
  const a = life.debug.walkers.find((w) => w.role === 'adult');
  for (const o of life.people) {
    if (o === a) continue;
    o.hidden = true;
    o.person.group.visible = false;
    if (o.plan) o.plan = [];
    o.gone = true;
  }
  const N = routes.nodes;
  a.hidden = false;
  a.gone = false;
  a.person.group.visible = true;
  a.x = N[from].x;
  a.z = N[from].z;
  a.path = routes.path(from, to);
  Object.assign(a, { seg: 0, u: 0, off: 0, dodge: 0, e0: 1, e1: 0, wait: 0, free: false, mateA: null, doing: 'go', target: life.debug.PLACE.square, leg: { errand: 'sit', until: 2000, back: 'evening', mate: -1, backMate: -1 }, speedWant: 1.3, hurry: 0 });
  life.debug.setSeg(a);
  return { life, routes, a, p };
}

test('somebody standing in the middle of the street is walked round, without a stop', () => {
  for (const at of [-8.3, -12, -14.5, -17.9]) {
    const { life, a, p } = alone(21, 'home.m0', 'sq.m.b', {}, { x: 0, z: at });
    let close = Infinity;
    let still = 0;
    let jump = 0;
    let f = 0;
    for (; f < 120 / DT && a.doing === 'go'; f++) {
      const x = a.x;
      const z = a.z;
      life.update(DT, p);
      jump = Math.max(jump, Math.hypot(a.x - x, a.z - z));
      close = Math.min(close, Math.hypot(a.x - p.x, a.z - p.z));
      if (a.v === 0) still += DT;
    }
    assert.equal(a.doing, 'there', `reached the square (player at ${at})`);
    assert.ok(close > 0.7, `came within ${close.toFixed(2)} m`);
    assert.ok(still < 1.5, `stood still for ${still.toFixed(1)} s`);
    assert.ok(jump < 0.25, `jumped ${jump.toFixed(2)} m`);
    assert.ok(f * DT < 60, `took ${(f * DT).toFixed(0)} s`);
  }
});

test('cars: people wait at the kerb, go round one that has stopped, and are never inside one', () => {
  const road = (x, z) => z < -24 && z > -30;
  // A car that stands across the way over for ten seconds, then one that never goes.
  for (const [until, x0, x1] of [[10, -1.5, 1.6], [1e9, -1.5, 1.6], [1e9, -5, 1.2]]) {
    let t = 0;
    const solid = (x, z) => (t < until && x > x0 && x < x1 && z < -24.4 && z > -26.6 ? Math.min(x - x0, x1 - x, z + 26.6, -24.4 - z) : 0);
    const { life, a, p } = alone(22, 'home.m2', 'sq.m.b', { road, solid }, {});
    let mid = 0;
    for (; t < 120 && a.doing === 'go'; t += DT) {
      life.update(DT, p);
      assert.ok(solid(a.x, a.z) < 0.02, `inside the car at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
      if (road(a.x, a.z) && a.v === 0) mid += DT;
    }
    assert.equal(a.doing, 'there', `reached the square past a car from ${x0} to ${x1}`);
    assert.ok(mid < 2, `stood about in the road for ${mid.toFixed(1)} s`);
  }
});

test('turned back from somebody they cannot get round, they still get where they were going', () => {
  // The player stands at a corner the way turns at, for a while, with walls either side.
  let walls = false;
  const { life, a, p, routes } = alone(23, 'home.m0', 'sq.m.b', { way: { straight: () => !walls, path: () => null } }, { x: 0, z: -12 });
  walls = true;
  const seen = new Set();
  for (let t = 0; t < 240 && a.doing === 'go'; t += DT) {
    life.update(DT, p);
    seen.add(routes.near(a.x, a.z));
    assert.ok(edgeDist(routes, a.x, a.z) < 0.5, 'kept to the footpaths');
  }
  assert.equal(a.doing, 'there');
});

test('two watchers never pick the same place to stand, and nobody stands about in the road', () => {
  const road = (x, z) => (z < -24 && z > -30) || (z < -70 && z > -76);
  const { life, routes } = make(24, { m: 540 }, { road });
  const w = wanderer(routes, seededRandom(5));
  let pairs = 0;
  for (let f = 0; f < (12 * 60) / DT; f++) {
    w.step(DT, life.people);
    life.update(DT, w.p);
    if (f % 20) continue;
    const there = life.debug.walkers.filter((a) => !a.hidden && a.doing === 'there' && a.path.length === 1 && a.v === 0 && !a.spot);
    for (const a of there) assert.ok(!road(a.x, a.z), `${a.key} stands in the road at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
    for (let i = 0; i < there.length; i++) for (let j = i + 1; j < there.length; j++) if (Math.hypot(there[i].x - there[j].x, there[i].z - there[j].z) < 0.3) pairs++;
  }
  assert.ok(pairs < 5, `${pairs} seconds of two people on one spot`);
});

test('the kiosk: one at it, the rest in a line behind, and the line moves up', () => {
  const { life, routes } = make(25, { m: 600 });
  const p = { x: 0, z: -20, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  for (let f = 0; f < 5; f++) life.update(DT, p);
  const N = routes.nodes;
  const some = life.debug.walkers.filter((w) => w.role !== 'observer' && w.role !== 'child').slice(0, 3);
  for (const o of life.people) if (!some.includes(o)) Object.assign(o, { hidden: true, gone: true });
  some.forEach((a, i) => {
    Object.assign(a, { hidden: false, gone: false, x: N['sq.m.kiosk'].x, z: N['sq.m.kiosk'].z, path: ['sq.m.kiosk', 'sq.kiosk'], seg: 0, u: 0, off: 0, dodge: 0, e0: 1, e1: 0, wait: 0, free: false, mateA: null, spot: null, doing: 'go', target: life.debug.PLACE.kiosk, leg: { errand: 'kiosk', until: 600 + 10 + i * 8, back: 'evening', mate: -1, backMate: -1 }, speedWant: 1.2 - i * 0.2 });
    a.person.group.visible = true;
    life.debug.setSeg(a);
  });
  for (let f = 0; f < 12 / DT; f++) life.update(DT, p);
  const at = some.map((a) => [a.x, a.z]);
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]) > 0.7, `apart: ${JSON.stringify(at)}`);
  assert.ok(some.every((a) => a.doing === 'there'));
});

test('having gone wide round a car, they come back to the footpath when a wall is ahead', () => {
  const road = (x, z) => z < -24 && z > -30;
  let parked = true;
  const solid = (x, z) => (parked && x > -1 && x < 1.5 && z < -24.4 && z > -26.6 ? Math.min(x + 1, 1.5 - x, z + 26.6, -24.4 - z) : 0);
  // North of the road a wall stands a step to either side of the footpath.
  const wall = (x, z) => z < -30.5 && z > -33 && Math.abs(x) > 0.7;
  const way = { straight: (ax, az, bx, bz) => { for (let t = 0; t <= 1; t += 0.1) if (wall(ax + (bx - ax) * t, az + (bz - az) * t)) return false; return true; }, path: () => null };
  const { life, a, p } = alone(26, 'home.m2', 'sq.m.b', { road, solid, way }, {});
  let still = 0;
  for (let t = 0; t < 120 && a.doing === 'go'; t += DT) {
    life.update(DT, p);
    assert.ok(!wall(a.x, a.z), `in the wall at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
    still = a.v === 0 ? still + DT : 0;
    assert.ok(still < 12, `stuck at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
    if (a.z < -28) parked = false;
  }
  assert.equal(a.doing, 'there');
});

// --- 16 December: nobody walks into the player ---

// The player walks the home street and the square against the morning, with it, weaving,
// standing in the middle of the pavement, and running. Measured: how near anybody comes by
// their own step, whether anybody stops face to face, people who do not get on, and legs that
// do not match the ground.
test('at twenty past eight nobody walks into the player, whatever the player does', () => {
  const { life, routes } = make(31, { m: 500 });
  life.start({ day: 1 });
  const N = routes.nodes;
  const line = ['home.m0', 'home.m1', 'home.m2', 'home.m3', 'home.m4', 'sRoad.zebra', 'sq.m.top', 'sq.m.a', 'sq.m.kiosk', 'sq.m.b'].map((n) => N[n]);
  const p = { x: line[0].x, z: line[0].z, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  let closest = Infinity;
  let faceClose = 0;
  let faceStops = 0;
  let legs = 0;
  const last = new Map();
  const stuck = new Map();
  let worstStuck = 0;
  let t = 0;
  for (const mode of ['north', 'south', 'weave', 'still', 'run']) {
    let i = mode === 'south' ? line.length - 1 : 0;
    const dir = mode === 'south' ? -1 : 1;
    if (mode !== 'still') Object.assign(p, { x: line[i].x, z: line[i].z });
    const speed = mode === 'run' ? 5 : 3;
    for (let f = 0; f < 30 / DT; f++, t += DT) {
      const T = line[i];
      if (mode !== 'still' && T) {
        const dx = T.x - p.x;
        const dz = T.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.2) i += dir;
        else {
          let mx = dx / d;
          let mz = dz / d;
          if (mode === 'weave') mx += Math.cos(t * 2.1) * 0.9;
          const l = Math.hypot(mx, mz);
          const nx = p.x + (mx / l) * speed * DT;
          const nz = p.z + (mz / l) * speed * DT;
          // The player's own collision: people are solid (city.js slips round them).
          if (!life.people.some((a) => !a.hidden && Math.hypot(a.x - nx, a.z - nz) < 0.6 && Math.hypot(a.x - nx, a.z - nz) < Math.hypot(a.x - p.x, a.z - p.z))) {
            p.x = nx;
            p.z = nz;
          }
          p.yaw = Math.atan2(-mx, -mz);
        }
      }
      p.moving = mode !== 'still' && !!line[i];
      p.speed = p.moving ? speed : 0;
      const before = life.people.map((a) => [a.x, a.z, a.hidden]); // (just come into sight: no step to judge)
      life.update(DT, p);
      life.people.forEach((a, k) => {
        if (a.hidden || before[k][2] || a.kind === 'official' || a.kind === 'follower' || a.sitting) return;
        const [bx, bz] = before[k];
        const step = Math.hypot(a.x - bx, a.z - bz);
        if (step > 0.5) return; // put somewhere new
        const d0 = Math.hypot(bx - p.x, bz - p.z);
        const d1 = Math.hypot(a.x - p.x, a.z - p.z);
        if (d1 < d0 - 1e-4) closest = Math.min(closest, d1);
        const facing = ((p.x - a.x) * -Math.sin(a.yaw) + (p.z - a.z) * -Math.cos(a.yaw)) / (d1 || 1);
        if (d1 < 0.9 && facing > 0.5 && a.doing !== 'there') faceClose += DT; // (somebody standing about, whom the player walks up to, is another matter)
        const v = step / DT;
        if ((last.get(a) || 0) > 0.3 && v < 0.05 && d1 < 1.6 && facing > 0.7) faceStops++;
        last.set(a, v);
        if (v > 0.2 && Math.abs(a.v - v) > 0.25) legs++;
        // On their way somewhere and not moving on, though the player is not in the way.
        const going = a.kind === 'walker' && (a.doing === 'go' || a.doing === 'back') && !a.talking && a.freeze <= 0 && a.stare <= 0;
        const s = going && v < 0.05 && d1 > 3 && !a.blockedByCar ? (stuck.get(a) || 0) + DT : 0;
        stuck.set(a, s);
        worstStuck = Math.max(worstStuck, s);
      });
    }
  }
  assert.ok(closest >= 0.9, `somebody stepped to ${closest.toFixed(2)} m from the player`);
  assert.ok(faceClose < 0.5, `${faceClose.toFixed(1)} s face to face within 0.9 m`);
  assert.ok(faceStops <= 2, `${faceStops} stops face to face`);
  assert.equal(legs, 0, 'legs as fast as the ground goes by');
  assert.ok(worstStuck < 4, `somebody stood stuck for ${worstStuck.toFixed(1)} s`);
});

test('standing about: a step aside for a player who walks at them, then back to their place', () => {
  const { life } = make(32, { m: 600 });
  life.start({ day: 1 });
  const p = { x: 0, z: -20, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  for (let f = 0; f < 10; f++) life.update(DT, p);
  const a = life.people.find((o) => o.kind === 'group' && !o.hidden);
  const home = { x: a.x, z: a.z };
  // Walk straight at them from 4 m off, past them and on.
  const dx = 0.3;
  p.x = a.x + dx;
  p.z = a.z + 4;
  let stepped = 0;
  let closest = Infinity;
  for (let f = 0; f < 3.5 / DT; f++) {
    p.z -= 2.4 * DT;
    p.moving = true;
    p.speed = 2.4;
    p.yaw = 0;
    life.update(DT, p);
    stepped = Math.max(stepped, Math.hypot(a.x - home.x, a.z - home.z));
    closest = Math.min(closest, Math.hypot(a.x - p.x, a.z - p.z));
  }
  assert.ok(stepped > 0.3, `stepped ${stepped.toFixed(2)} m aside`);
  assert.ok(closest > 0.6, `the player came within ${closest.toFixed(2)} m`);
  p.moving = false;
  p.speed = 0;
  p.z -= 10;
  for (let f = 0; f < 8 / DT; f++) life.update(DT, p);
  assert.ok(Math.hypot(a.x - home.x, a.z - home.z) < 0.3, 'back in their place');
});

test('the man with the broom works the morning and the afternoon, and is gone in between', () => {
  const clock = { m: 9 * 60 };
  const { life } = make(33, clock);
  life.start({ day: 1 });
  const p = { x: 0, z: 0, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  const sweeper = () => life.people.find((o) => o.kind === 'worker');
  assert.equal(life.people.filter((o) => o.kind === 'worker').length, 1, 'only the broom: the painters are somebody else\'s');
  life.update(DT, p);
  assert.equal(sweeper().hidden, false, 'at nine');
  const x0 = sweeper().x;
  for (let f = 0; f < 6 / DT; f++) life.update(DT, p);
  assert.ok(Math.abs(sweeper().x - x0) > 0.3, 'sweeps along');
  assert.ok(sweeper().v < 0.6);
  clock.m = 12 * 60;
  life.start({ day: 1 });
  life.update(DT, p);
  assert.equal(sweeper().hidden, true, 'not at noon');
  clock.m = 14 * 60;
  life.start({ day: 1 });
  life.update(DT, p);
  assert.equal(sweeper().hidden, false, 'at two');
  clock.m = 17 * 60;
  life.start({ day: 1 });
  life.update(DT, p);
  assert.equal(sweeper().hidden, true, 'not at five');
});

test('adopt(): somebody another module drives, who otherwise is like everybody else', () => {
  const { life } = make(34, { m: 600 });
  const seen = { start: 0, drive: 0, hiddenDrive: 0 };
  const a = life.adopt({
    kind: 'guest',
    opts: { coat: '#445566' },
    role: 'worker',
    errand: 'paint',
    start(who, info) {
      seen.start++;
      assert.equal(who, a);
      assert.equal(info.day, 1);
      tools0.show(who, 1, -20, 0);
    },
    drive(who, dt, tools) {
      seen.drive++;
      if (who.hidden) seen.hiddenDrive++;
      tools.moveTo(who, 1, -24, 1.2, dt);
    },
  });
  // (start runs before the first drive: borrow show from a stand-in until then)
  const tools0 = { show: (who, x, z, yaw) => Object.assign(who, { hidden: false, x, z, yaw, yawT: yaw }) && (who.person.group.visible = true) };
  assert.equal(a.hidden, true, 'starts hidden');
  const p = { x: 0, z: 0, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  life.update(DT, p);
  assert.ok(seen.hiddenDrive >= 1, 'driven while hidden too');
  life.start({ day: 1 });
  assert.equal(seen.start, 1);
  for (let f = 0; f < 60; f++) life.update(DT, p);
  assert.ok(a.z < -21, `walked (${a.z.toFixed(2)})`);
  assert.equal(life.about(a.key).errand, 'paint');
  assert.equal(a.label(), 'Talk');
  life.talkStart(a.key);
  const n = seen.drive;
  const z = a.z;
  for (let f = 0; f < 20; f++) life.update(DT, p);
  assert.equal(seen.drive, n, 'not driven while talking');
  assert.equal(a.z, z);
  life.talkEnd(a.key, 'leaves');
  for (let f = 0; f < 15 / DT && !a.hidden; f++) life.update(DT, p);
  assert.equal(a.hidden, true, 'walked off and out of sight');
});

// --- 16 December, second look: what bad players and thin things found ---

// A lamppost narrower than a stride stands on their line. The look half a metre ahead used to
// land beyond it, so they kept choosing the way through it and stood still in front of it.
test('a lamppost on the footpath is walked round, not stood in front of', () => {
  const post = (x, z) => x > 0.5 && x < 1.1 && z < -14.85 && z > -15.15;
  const way = { straight: (ax, az, bx, bz) => { for (let t = 0; t <= 1; t += 0.1) if (post(ax + (bx - ax) * t, az + (bz - az) * t)) return false; return true; }, path: () => null };
  const { life, a, p } = alone(27, 'home.m1', 'sq.m.b', { way }, {});
  a.lane = 0.8; // walking well to the right of the line, as after going round somebody
  let still = 0;
  let worst = 0;
  for (let t = 0; t < 60 && a.doing === 'go'; t += DT) {
    life.update(DT, p);
    assert.ok(!post(a.x, a.z), `in the post at ${a.x.toFixed(2)}, ${a.z.toFixed(2)}`);
    still = a.v < 0.05 ? still + DT : 0;
    worst = Math.max(worst, still);
  }
  assert.ok(worst < 1, `stood ${worst.toFixed(1)} s`);
  assert.equal(a.doing, 'there');
});

// Three who set off together: two side by side and the third a step behind, never two on one spot.
test('three walking together do not walk in each other', () => {
  const { life } = make(5, { m: 460 });
  life.start({ day: 1 });
  const p = { x: 0, z: 30, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  let near = 0;
  let trios = 0;
  for (let f = 0; f < 60 / DT; f++) {
    life.update(DT, p);
    const ws = life.debug.walkers.filter((w) => !w.hidden && w.mateA && (w.doing === 'go' || w.doing === 'back'));
    for (const w of ws) {
      for (const o of ws) {
        if (o === w || o.mateA !== w.mateA) continue;
        trios++;
        if (Math.hypot(o.x - w.x, o.z - w.z) < 0.45) near += DT;
      }
    }
  }
  assert.ok(trios > 0, 'no three set off together on this morning');
  assert.ok(near < 1, `${near.toFixed(1)} s two of three within 0.45 m`);
});
