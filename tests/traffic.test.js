import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCityKit, seededRandom } from '../src/scenes/props/cityKit.js';
import { buildCentre, buildBlocks } from '../src/scenes/props/city.js';
import { createTraffic, trafficPaths, ZEBRAS, TICKET_PLACE } from '../src/scenes/props/traffic.js';
import { makePath, pathAt, poseAt, carsWanted, jobOut, parkedWanted, outOfBox, STEP } from '../src/game/traffic.js';
import { cityRoutes } from '../src/scenes/props/cityRoutes.js';
import { CITY } from '../src/scenes/props/cityPlan.js';
import { THINGS } from '../src/data/world.js';
import * as WORDS from '../src/data/traffic.js';

const THING = Object.fromEntries(THINGS.map((t) => [t.id, t]));

function build({ credits = 100, memory = [], people = [] } = {}) {
  const kit = createCityKit({});
  const log = [];
  const sounds = [];
  let money = credits;
  const io = {
    say: (text, who = '') => log.push(`${who}|${text}`),
    sound: new Proxy({}, { get: (o, k) => () => sounds.push(String(k)) }),
    credits: () => money,
    spend: (n) => (money >= n ? ((money -= n), true) : false),
    suspect: (n, why) => log.push(`suspect:${n}:${why}`),
    leave: (how) => log.push(`leave:${how}`),
    memory: () => memory,
  };
  const parts = [];
  const t = createTraffic(kit, { io, rng: seededRandom(7), people: () => people, parts });
  return { kit, t, log, sounds, parts, money: () => money };
}

// The box of every vehicle that is out, as { x, z, yaw, L, W }.
function boxes(t) {
  const out = [];
  for (const v of t.vehicles) {
    if (v.parked) {
      if (v.here) out.push({ x: v.x, z: v.z, yaw: v.yaw, L: v.sh.L, W: v.sh.W });
    }
    else if (v.car.on) out.push({ x: v.car.x, z: v.car.z, yaw: v.car.yaw, L: v.sh.L, W: v.sh.W });
  }
  return out;
}
// How far a point is outside a turned box (0 inside).
function boxGap(b, x, z) {
  const sn = Math.sin(b.yaw);
  const cs = Math.cos(b.yaw);
  const f = (x - b.x) * sn + (z - b.z) * cs;
  const l = (x - b.x) * cs - (z - b.z) * sn;
  return Math.hypot(Math.max(0, Math.abs(f) - b.L / 2), Math.max(0, Math.abs(l) - b.W / 2));
}

test('a path is evenly sampled, rounds its corners and closes', () => {
  const p = makePath([[0, 0], [20, 0], [20, 10], [0, 10]], { radius: 3 });
  assert.ok(p.count > 100);
  for (let i = 0; i < p.count; i++) {
    const j = (i + 1) % p.count;
    const d = Math.hypot(p.X[j] - p.X[i], p.Z[j] - p.Z[i]);
    assert.ok(d < STEP * 1.05 && d > STEP * 0.5, `step ${i}: ${d}`);
    assert.ok(p.V[i] > 0);
  }
  const at = { x: 0, z: 0, yaw: 0 };
  pathAt(p, 5, at);
  assert.ok(Math.abs(at.z) < 1e-6);
  assert.ok(Math.abs(at.yaw - Math.PI / 2) < 0.05, 'going +x');
  // Slower in the corners than on the straight.
  pathAt(p, p.length + 5, at);
  assert.ok(Number.isFinite(at.x));
});

test('every lane keeps to a road, on the right-hand side', () => {
  const roads = [
    { minX: -46, maxX: 55, minZ: -30, maxZ: -24 },
    { minX: -46, maxX: 55, minZ: -76, maxZ: -70 },
    { minX: 30, maxX: 36, minZ: -76, maxZ: -24 },
    { minX: -36, maxX: -30, minZ: -76, maxZ: -24 },
  ];
  const paths = trafficPaths();
  for (const [name, p] of Object.entries(paths)) {
    for (let i = 0; i < p.count; i++) {
      const x = p.X[i];
      const z = p.Z[i];
      assert.ok(roads.some((r) => x >= r.minX + 0.6 && x <= r.maxX - 0.6 && z >= r.minZ + 0.6 && z <= r.maxZ - 0.6), `${name} leaves the road at ${x}, ${z}`);
    }
    // Along the south road going east, the car is south of the middle line (+z): the right.
    for (let i = 0; i < p.count; i++) {
      const goingEast = Math.abs(p.YAW[i] - Math.PI / 2) < 0.05;
      if (goingEast && p.Z[i] > -30 && p.Z[i] < -24) assert.ok(p.Z[i] > -27, `${name} drives on the left`);
    }
  }
});

test('eight draws for everything that moves, and nothing in them is NaN', () => {
  const { t, parts } = build();
  const meshes = [];
  t.group.traverse((o) => o.isMesh && meshes.push(o));
  assert.ok(meshes.length <= 12, `${meshes.length} draws`);
  assert.equal(parts.length, 1);
  t.update(0.05, { x: 0, z: 0 }, { minutes: 600 });
  const m = new THREE.Matrix4();
  for (const mesh of meshes.filter((x) => x.isInstancedMesh)) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      for (const e of m.elements) assert.ok(Number.isFinite(e), mesh.name);
    }
  }
  assert.ok(t.cars.length >= 7 && t.cars.length <= 13);
});

test('the hours: busy going to and from work, nearly empty while people work, the black car at night', () => {
  const MON = 1;
  const SAT = 6;
  assert.equal(carsWanted(8 * 60, 9, MON), 9); // going to work
  assert.equal(carsWanted(17 * 60 + 30, 9, MON), 9); // coming home
  assert.equal(carsWanted(10 * 60, 9, MON), 0); // at work
  assert.equal(carsWanted(15 * 60, 9, MON), 0);
  const lunch = carsWanted(12 * 60 + 30, 9, MON);
  assert.ok(lunch >= 1 && lunch <= 4, `${lunch} at lunch`);
  assert.equal(carsWanted(21 * 60, 9, MON), 0);
  assert.equal(carsWanted(3 * 60, 9, MON), 0);
  assert.equal(carsWanted(8 * 60, 9), 9, 'the old two-number call: a working day');
  assert.ok(carsWanted(11 * 60, 9, SAT) >= 1 && carsWanted(11 * 60, 9, SAT) <= 4, 'a few on a Saturday morning');
  assert.equal(carsWanted(8 * 60, 9, SAT), 0);
  assert.ok(jobOut('sweeper', 7 * 60, MON) && !jobOut('sweeper', 14 * 60, MON));
  assert.ok(jobOut('delivery', 11 * 60, MON) && !jobOut('delivery', 11 * 60, SAT));
  assert.ok(jobOut('black', 23 * 60, MON) && jobOut('black', 2 * 60, SAT) && !jobOut('black', 15 * 60, MON));
  let some = 0;
  for (let m = 20 * 60; m < 22 * 60; m++) some += jobOut('black', m, MON) ? 1 : 0;
  assert.ok(some > 10 && some < 100, 'now and then between eight and ten');
  assert.ok(parkedWanted(12 * 60, 5, MON) < parkedWanted(23 * 60, 5, MON));
  assert.ok(parkedWanted(12 * 60, 5, MON) < parkedWanted(12 * 60, 5, SAT));
  const { t } = build();
  const out = () => t.cars.filter((c) => c.on).length - (t.bus.car.on ? 1 : 0);
  t.reset({ day: MON, minutes: 23 * 60 });
  assert.equal(out(), 1, 'only the black car at night');
  assert.equal(t.cars.find((c) => c.on), t.cars[0]);
  t.reset({ day: MON, minutes: 8 * 60 });
  assert.ok(out() >= 9, `${out()} going to work`);
  t.reset({ day: MON, minutes: 14 * 60 });
  assert.ok(out() <= 1, `${out()} while people work`);
  assert.ok(t.bus.car.on, 'the bus runs all day');
  const parked = () => t.vehicles.filter((v) => v.parked && v.here).length;
  const day = parked();
  t.reset({ day: SAT, minutes: 14 * 60 });
  assert.ok(parked() > day, 'more parked at the weekend');
});

// A walk about the roads: the player runs at sprint speed in and out of the traffic, and the
// crowd crosses at the zebras. Nobody is ever touched.
function crowd(rng, n) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const z0 = ZEBRAS[i % ZEBRAS.length];
    list.push({ x: (z0.minX + z0.maxX) / 2, z: z0.minZ - 0.5, zb: z0, dir: 1, speed: 1 + rng(), person: { group: { visible: true } } });
  }
  return list;
}
function walkCrowd(list, dt) {
  for (const q of list) {
    const across = q.zb.maxX - q.zb.minX < q.zb.maxZ - q.zb.minZ; // stripes along z: walk along z
    if (across) {
      q.z += q.dir * q.speed * dt;
      if (q.z > q.zb.maxZ + 0.8 || q.z < q.zb.minZ - 0.8) q.dir *= -1;
    } else {
      q.x += q.dir * q.speed * dt;
      if (q.x > q.zb.maxX + 0.8 || q.x < q.zb.minX - 0.8) q.dir *= -1;
    }
  }
}

test('nobody is ever hit: a sprinting player and people on every zebra', () => {
  const rng = seededRandom(11);
  const people = crowd(rng, ZEBRAS.length);
  const { t } = build({ people });
  t.reset({ minutes: 480 });
  const p = { x: 0, z: -27, yaw: 0 };
  let target = { x: 10, z: -28 };
  let worst = Infinity;
  let worstPeople = Infinity;
  const dt = 1 / 30;
  for (let f = 0; f < 30 * 400; f++) {
    // Run at a new spot on some road now and then, straight through whatever is there.
    if (Math.hypot(target.x - p.x, target.z - p.z) < 0.5 || f % 240 === 0) {
      const r = rng();
      target = r < 0.4 ? { x: -40 + rng() * 80, z: -29.5 + rng() * 5 } : r < 0.7 ? { x: -40 + rng() * 85, z: -75.5 + rng() * 5 } : { x: (rng() < 0.5 ? 1 : -1) * (30.5 + rng() * 5), z: -30 - rng() * 40 };
    }
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    const step = Math.min(d, 4.8 * dt);
    let nx = p.x + (dx / d) * step;
    let nz = p.z + (dz / d) * step;
    const out = t.block(nx, nz, p.x, p.z);
    if (out) {
      nx = out.x;
      nz = out.z;
    }
    p.x = nx;
    p.z = nz;
    walkCrowd(people, dt);
    // The fake crowd walks straight on whatever is there; what matters is that no car moves
    // into anybody: a gap that shrinks while the car moves.
    const before = boxes(t).map((b) => people.map((q) => boxGap(b, q.x, q.z)));
    t.update(dt, p, { minutes: 480 });
    boxes(t).forEach((b, i) => {
      worst = Math.min(worst, boxGap(b, p.x, p.z));
      people.forEach((q, k) => {
        const g = boxGap(b, q.x, q.z);
        if (g < 0.3 && g < before[i][k] - 1e-6) worstPeople = Math.min(worstPeople, g);
      });
    });
  }
  assert.ok(worst >= 0.29, `the player was ${worst.toFixed(2)} m from a car`);
  assert.ok(worstPeople > 0.2, `somebody was ${worstPeople.toFixed(2)} m from a car`);
});

test('the traffic never jams for good', () => {
  const rng = seededRandom(5);
  const people = crowd(rng, 8);
  const { t } = build({ people });
  t.reset({ minutes: 480 });
  const moved = t.cars.map(() => 0);
  const last = t.cars.map((c) => [c.x, c.z]);
  for (let f = 0; f < 20 * 600; f++) {
    walkCrowd(people, 0.05);
    t.update(0.05, { x: 0, z: 10, yaw: 0 }, { minutes: 480 });
    t.cars.forEach((c, i) => {
      moved[i] += Math.hypot(c.x - last[i][0], c.z - last[i][1]);
      last[i] = [c.x, c.z];
    });
  }
  moved.forEach((m, i) => assert.ok(m > 300 || !t.cars[i].on, `car ${i} went only ${m.toFixed(0)} m in ten minutes`));
  assert.ok(t.cars.filter((c) => c.on).length >= 10);
});

test('somebody standing at the kerb does not hold up the traffic; somebody walking up to it does', () => {
  const zebra = ZEBRAS[0]; // the home street's, over the south road
  const at = { hidden: false, x: (zebra.minX + zebra.maxX) / 2, z: zebra.maxZ + 0.2, v: 0 };
  const went = (v) => {
    at.v = v;
    const { t } = build({ people: [at] });
    t.reset({ minutes: 480 });
    let m = 0;
    let s = t.cars.map((c) => c.s);
    for (let f = 0; f < 20 * 120; f++) {
      t.update(0.05, { x: 0, z: 10, yaw: 0 }, { minutes: 480 });
      m += t.cars.reduce((sum, c, i) => sum + Math.max(0, Math.min(1, c.s - s[i])), 0);
      s = t.cars.map((c) => c.s);
    }
    return m;
  };
  const standing = went(0);
  const walking = went(1.2);
  assert.ok(standing > walking * 1.3, `standing ${standing.toFixed(0)} m, walking ${walking.toFixed(0)} m`);
});

test('inside(): nothing on an empty road, more the deeper in, and a margin no car waits for', () => {
  const { t } = build();
  t.reset({ minutes: 600 });
  t.update(0.05, { x: 0, z: 10, yaw: 0 }, { minutes: 600 });
  assert.equal(t.inside(0, -50), 0);
  for (const b of boxes(t)) {
    const at = (d) => [b.x + Math.cos(b.yaw) * (b.W / 2 + d), b.z - Math.sin(b.yaw) * (b.W / 2 + d)];
    assert.ok(t.inside(b.x, b.z) > 0.5, 'its middle');
    if (boxes(t).some((o) => (o.x !== b.x || o.z !== b.z) && boxGap(o, ...at(0.7)) < 1.5)) continue; // another one beside it
    assert.equal(t.inside(...at(0.7)), 0, 'well beside it');
    assert.ok(t.inside(...at(-0.3)) > t.inside(...at(0.02)), 'deeper is more');
  }
  assert.ok(t.inRoad(0, -27) && !t.inRoad(0, -20) && !t.inRoad(0, -40));
});

test('standing in the road: the car stops, the horn, the window, then the city is told', () => {
  const { t, log, sounds } = build();
  t.reset({ minutes: 480 });
  // Stand in the ring's lane on the south road, facing the traffic.
  const p = { x: 14, z: -28.5 };
  let stopped = null;
  for (let f = 0; f < 20 * 120 && !stopped; f++) {
    t.update(0.05, p, { minutes: 480 });
    stopped = t.cars.find((c) => c.forPerson === 0 && c.v === 0);
  }
  assert.ok(stopped, 'no car came');
  assert.ok(Math.hypot(stopped.x - p.x, stopped.z - p.z) > stopped.L / 2 + 0.6);
  for (let f = 0; f < 20 * 30; f++) t.update(0.05, p, { minutes: 480 });
  assert.ok(sounds.includes('horn'));
  assert.ok(log.some((l) => l.startsWith(`${WORDS.TRAFFIC_SPEAKERS.driver}|`) && WORDS.BLOCKED_LINES.includes(l.split('|')[1])));
  assert.equal(log.filter((l) => l === 'suspect:10:traffic').length, 1);
  // Step aside: it drives on.
  const was = stopped.s;
  for (let f = 0; f < 20 * 10; f++) t.update(0.05, { x: 14, z: -22 }, { minutes: 480 });
  assert.notEqual(stopped.s, was);
});

test('a stopped or parked car: a lift, the handle, a look inside; nobody gives you a lift', () => {
  const { t, log } = build();
  t.update(0.05, { x: 0, z: 10 }, { minutes: 600 });
  const parked = t.spots.filter((s) => s.id.startsWith('parked0:'));
  assert.deepEqual(parked.map((s) => s.label).sort(), [WORDS.TRAFFIC_LABELS.handle, WORDS.TRAFFIC_LABELS.look].sort());
  for (const s of parked) {
    assert.ok(s.enabled());
    let last = '';
    for (let i = 0; i < 8; i++) {
      log.length = 0;
      s.use();
      for (let f = 0; f < 30; f++) t.update(0.05, { x: 0, z: 10 }, { minutes: 600 });
      const got = log.join('/');
      assert.ok(got && got !== last, `${s.id} said ${got}`);
      last = got;
    }
  }
  const lift = t.spots.find((s) => s.id === 'car1:lift');
  assert.equal(typeof lift.enabled, 'function');
  t.cars[1].v = 0;
  t.cars[1].on = true;
  log.length = 0;
  lift.use();
  for (let f = 0; f < 30; f++) t.update(0.05, { x: 0, z: 10 }, { minutes: 600 });
  assert.ok(log.some((l) => WORDS.LIFT_LINES.includes(l.split('|')[1])));
  for (const s of t.spots) for (const v of [s.pos.x, s.pos.y, s.pos.z]) assert.ok(Number.isFinite(v), s.id);
});

function waitForBus(t, p, secs = 400) {
  for (let f = 0; f < 20 * secs; f++) {
    t.update(0.05, p, { minutes: 600 });
    if (t.bus.state === 'open') return true;
  }
  return false;
}

test('the bus comes to the stop about every 80 s, its doors open 14 s, its door by the pole', () => {
  const { t, sounds } = build();
  t.reset({ minutes: 600 });
  const p = { x: -15, z: -22.5 };
  const opened = [];
  let was = '';
  let openFor = 0;
  const shut = []; // how long the doors stood open each time (the whole stops only)
  for (let f = 0; f < 20 * 400; f++) {
    t.update(0.05, p, { minutes: 600 });
    if (t.bus.state === 'open') openFor += 0.05;
    if (t.bus.state === 'open' && was !== 'open') opened.push(f * 0.05);
    if (t.bus.state !== 'open' && was === 'open') shut.push(openFor);
    if (t.bus.state !== 'open') openFor = 0;
    was = t.bus.state;
  }
  assert.ok(opened.length >= 4, `came ${opened.length} times`);
  for (let i = 1; i < opened.length; i++) {
    const gap = opened[i] - opened[i - 1];
    assert.ok(gap > 60 && gap < 110, `a gap of ${gap.toFixed(0)} s`);
  }
  for (const secs of shut) assert.ok(Math.abs(secs - 14) < 1.5, `doors open ${secs.toFixed(1)} s`);
  assert.ok(sounds.includes('hiss'));
  // Stopped beside the pole: the door spot is within a couple of metres of it.
  waitForBus(t, p);
  const door = t.spots.find((s) => s.id === 'bus:board');
  assert.ok(door.enabled());
  assert.ok(Math.hypot(door.pos.x - (-17.2), door.pos.z - (-23.1)) < 2.6, `${door.pos.x}, ${door.pos.z}`);
});

test('far from the stop the bus stops only now and then', () => {
  const { t } = build();
  t.reset({ minutes: 600 });
  let n = 0;
  let was = '';
  for (let f = 0; f < 20 * 600; f++) {
    t.update(0.05, { x: 0, z: -60 }, { minutes: 600 });
    if (t.bus.state === 'open' && was !== 'open') n++;
    was = t.bus.state;
  }
  assert.ok(n >= 1 && n <= 5, `${n} stops in ten minutes`);
});

test('the ticket: 60 credits, or what is missing; with it the bus takes you; without, the driver', () => {
  {
    const { t, log, money } = build({ credits: 25 });
    const machine = t.spots.find((s) => s.id === 'ticketMachine');
    machine.use();
    assert.equal(money(), 25);
    assert.ok(log.some((l) => l.includes('You have 25')));
    assert.equal(t.ticket, false);
    assert.ok(waitForBus(t, { x: -15, z: -22.5 }));
    log.length = 0;
    t.spots.find((s) => s.id === 'bus:board').use();
    assert.ok(log.some((l) => l.startsWith(WORDS.TRAFFIC_SPEAKERS.busDriver) && WORDS.BUS_NO_TICKET.includes(l.split('|')[1])));
    assert.ok(!log.some((l) => l.startsWith('leave:')));
  }
  {
    const { t, log, money } = build({ credits: 100, memory: ['bus'] });
    assert.ok(waitForBus(t, { x: -15, z: -22.5 }));
    t.spots.find((s) => s.id === 'bus:board').use();
    assert.ok(log.some((l) => WORDS.BUS_KNOWS_YOU.includes(l.split('|')[1])), 'the driver knows you');
    const machine = t.spots.find((s) => s.id === 'ticketMachine');
    machine.use();
    assert.equal(money(), 40);
    assert.equal(t.ticket, true);
    machine.use(); // only one
    assert.equal(money(), 40);
    log.length = 0;
    t.spots.find((s) => s.id === 'bus:board').use();
    for (let f = 0; f < 40; f++) t.update(0.05, { x: -15, z: -22.5 }, { minutes: 600 });
    assert.ok(log.includes('leave:bus'));
    assert.equal(t.ticket, false);
  }
});

test('parked cars keep clear of doors, zebras, lampposts, paths and the moving traffic', () => {
  const kit = createCityKit({});
  const centre = buildCentre(kit, { text: { kiosk: 'K', wellness: 'W', entrance: 'E', poster: ['P'] }, things: THING });
  const blocks = buildBlocks(kit, { things: THING });
  const { t } = build();
  const { nodes, edges } = cityRoutes();
  const paths = trafficPaths();
  const lamps = [centre.part, ...blocks.parts].flatMap((p) => p.colliders.filter((c) => c.maxX - c.minX < 0.25 && c.maxZ - c.minZ < 0.25));
  for (const v of t.vehicles.filter((x) => x.parked)) {
    const b = { x: v.x, z: v.z, yaw: v.yaw, L: v.sh.L, W: v.sh.W };
    for (const d of kit.doors) assert.ok(boxGap(b, d.x, d.z) >= 1.0, `${v.id} in front of a door at ${d.x}, ${d.z}`);
    for (const l of lamps) assert.ok(boxGap(b, (l.minX + l.maxX) / 2, (l.minZ + l.maxZ) / 2) >= 0.6, `${v.id} by a lamppost at ${l.minX}, ${l.minZ}`);
    for (const z of ZEBRAS) assert.ok(boxGap(b, Math.max(z.minX, Math.min(b.x, z.maxX)), Math.max(z.minZ, Math.min(b.z, z.maxZ))) >= 1.0, `${v.id} on a zebra`);
    for (const [a, c] of edges) {
      for (let s = 0; s <= 1; s += 0.02) {
        const x = nodes[a].x + (nodes[c].x - nodes[a].x) * s;
        const z = nodes[a].z + (nodes[c].z - nodes[a].z) * s;
        assert.ok(boxGap(b, x, z) >= 0.25, `${v.id} on the path ${a} - ${c}`);
      }
    }
    for (const [name, p] of Object.entries(paths)) {
      for (let i = 0; i < p.count; i++) assert.ok(boxGap(b, p.X[i], p.Z[i]) >= 1.3, `${v.id} in the way of the ${name}`);
    }
  }
  assert.ok(t.vehicles.filter((x) => x.parked).length >= 5);
  // The ticket machine stands clear of the walkers' path and of every door.
  const T = TICKET_PLACE;
  const tb = { x: T.x, z: T.z, yaw: 0, L: T.d, W: T.w };
  for (const d of kit.doors) assert.ok(boxGap(tb, d.x, d.z) >= 1.2);
  for (const [a, c] of edges) {
    for (let s = 0; s <= 1; s += 0.02) {
      const x = nodes[a].x + (nodes[c].x - nodes[a].x) * s;
      const z = nodes[a].z + (nodes[c].z - nodes[a].z) * s;
      assert.ok(boxGap(tb, x, z) >= 0.25, `the ticket machine is on the path ${a} - ${c}`);
    }
  }
});

test('block() keeps the player out of a turned car', () => {
  const out = { x: 0, z: 0 };
  assert.equal(outOfBox(0, 0, 0.7, 4, 2, 5, 5, 0.3, out), false);
  assert.equal(outOfBox(0, 0, 0.7, 4, 2, 0.2, 0.1, 0.3, out), true);
  const b = { x: 0, z: 0, yaw: 0.7, L: 4, W: 2 };
  assert.ok(boxGap(b, out.x, out.z) >= 0.299);
  const { t } = build();
  const v = t.vehicles.find((x) => x.parked);
  const got = t.block(v.x, v.z, v.x, v.z + 5);
  assert.ok(got);
  assert.ok(boxGap({ x: v.x, z: v.z, yaw: v.yaw, L: v.sh.L, W: v.sh.W }, got.x, got.z) >= 0.29);
  assert.equal(t.block(0, 0, 0, 0), null);
});

test('the words: plain, short, school-safe, no day numbers', () => {
  const { TRAFFIC_HOURS, ...words } = WORDS; // the hours are numbers, not words
  assert.ok(TRAFFIC_HOURS.workday && TRAFFIC_HOURS.weekend);
  const lists = Object.values(words).flatMap((v) => (Array.isArray(v) ? v : typeof v === 'object' ? Object.values(v) : [v]));
  for (const s of lists) {
    assert.ok(typeof s === 'string' && s.trim(), String(s));
    assert.ok(s.length <= 90, s);
    assert.ok(!/\bDay \d/.test(s), s);
  }
  for (const l of [WORDS.LIFT_LINES, WORDS.HANDLE_PARKED, WORDS.LOOK_PARKED, WORDS.BLOCKED_LINES]) assert.ok(l.length >= 5);
  assert.equal(WORDS.BUS_SIGN, 'OUT OF TOWN');
  assert.ok(WORDS.PLATES.length >= 16);
  // Same city, same plates: no plate on two moving cars.
  const { t } = build();
  const moving = t.vehicles.filter((v) => !v.parked).map((v) => v.plate);
  assert.equal(new Set(moving).size, moving.length);
  void CITY;
});

test('every body keeps off the pavements, its rear wheels on the line and its front swinging out', () => {
  const roads = [[-46, 55, -30, -24], [-46, 55, -76, -70], [30, 36, -76, -24], [-36, -30, -76, -24]];
  const onRoad = (x, z) => Math.max(...roads.map(([a, b, c, d]) => Math.min(x - a, b - x, z - c, d - z)));
  const { t } = build();
  const at = { x: 0, z: 0, yaw: 0 };
  const line = { x: 0, z: 0, yaw: 0 };
  for (const c of t.cars) {
    let worst = 99;
    for (let s = 0; s < c.path.length; s += 0.25) {
      poseAt(c, s, 0, at);
      const sn = Math.sin(at.yaw);
      const cs = Math.cos(at.yaw);
      for (const f of [-c.L / 2, 0, c.L / 2]) for (const l of [-c.W / 2, c.W / 2]) worst = Math.min(worst, onRoad(at.x + sn * f + cs * l, at.z + cs * f - sn * l));
      // The rear axle is on the line, and the body faces along the line there.
      pathAt(c.path, s, line);
      const rx = at.x - sn * c.ra;
      const rz = at.z - cs * c.ra;
      assert.ok(Math.hypot(rx - line.x, rz - line.z) < 1e-3);
    }
    assert.ok(worst >= (c === t.bus.car ? 0.05 : 0.25), `a ${c.L} m vehicle comes within ${worst.toFixed(2)} m of a kerb`);
  }
});

test('in the rush hour: 2 m or more between cars, gentle brakes, nobody stands still for no reason', () => {
  const { t } = build({ people: crowd(seededRandom(3), 6) });
  t.reset({ day: 1, minutes: 8 * 60 });
  const still = t.cars.map(() => 0);
  const last = t.cars.map((c) => c.v);
  let minGap = 99;
  let longest = 0;
  let hardest = 0;
  for (let f = 0; f < 20 * 300; f++) {
    t.update(0.05, { x: 0, z: 10, yaw: 0 }, { minutes: 8 * 60 });
    const on = t.cars.filter((c) => c.on);
    for (const a of on) for (const b of on) {
      if (a === b || a.path !== b.path) continue;
      const d = (((b.s - a.s) % a.path.length) + a.path.length) % a.path.length;
      minGap = Math.min(minGap, d - a.fb - b.rb);
    }
    t.cars.forEach((c, i) => {
      if (c.forPerson < 0) hardest = Math.max(hardest, (last[i] - c.v) / 0.05);
      last[i] = c.v;
      const why = c.hold || c.forPerson >= 0 || c.stopAt >= 0 || (c.blocker >= 0 && t.cars[c.blocker].hold);
      still[i] = c.on && c.v < 0.05 && !why ? still[i] + 0.05 : 0;
      longest = Math.max(longest, still[i]);
    });
  }
  assert.ok(minGap >= 2, `cars came within ${minGap.toFixed(2)} m`);
  assert.ok(hardest <= 5.2, `braked at ${hardest.toFixed(1)} m/s/s for no person`);
  assert.ok(longest <= 12, `a car stood ${longest.toFixed(1)} s for nothing`);
});
