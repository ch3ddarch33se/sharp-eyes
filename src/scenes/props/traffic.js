import * as THREE from 'three';
import { CITY } from './cityPlan.js';
import { signTexture, clamp } from './cityKit.js';
import { makePath, pathAt, poseAt, place, markZebras, markConflicts, makeCar, stepCars, outOfBox, carsWanted, jobOut, parkedWanted, busWait, nearRect, BUS_NEAR, SIDE_GAP } from '../../game/traffic.js';
import { darkness } from '../../game/week.js';
import {
  TRAFFIC_LABELS as LABEL, TRAFFIC_SPEAKERS as WHO, PLATES, BLOCKED_LINES, BLOCKED_NOTED, HORN_TEXT, LIFT_LINES,
  HANDLE_DRIVER, HANDLE_PARKED, LOOK_PARKED, LOOK_DRIVER, BUS_SIGN, BUS_NO_TICKET, BUS_KNOWS_YOU, BUS_LEAVES, BUS_BOARD,
  TICKET_SIGN, TICKET_BOUGHT, TICKET_SHORT, TICKET_SHORT_UNKNOWN, TICKET_ALREADY,
} from '../../data/traffic.js';
import { TOY_PLACES } from './cityToys.js';
import { createVehicles, vehicleSize } from './vehicles.js';

// Cars round the middle of the city, one way round on the inner lanes and the other way on the
// outer ones, cars parked at the kerbs of the dead ends, and the bus that stops on the south road.
// The rules (lanes, following, stopping for people) and the hours are in src/game/traffic.js; the
// vehicles' looks in vehicles.js; this puts them together and lets the player use them. Every word
// is in src/data/traffic.js.
//
// People go to work and come home: the roads are busy then, nearly empty while everybody is at
// work, and at night only the long black car goes round. Cars come and go only out of sight.
// Nobody is going anywhere: the same cars come round with the same plates and the same drivers.

const C = CITY;
const SR = (C.CROSS1.z0 + C.CROSS1.z1) / 2; // the south road's middle line, z -27
const NR = (C.CROSS2.z0 + C.CROSS2.z1) / 2; // the north road's, z -73
const AV = (C.AVE.x0 + C.AVE.x1) / 2; // the avenues' middle lines, x +-33
const LANE = 1.5; // a lane's middle, from the road's middle line. People drive on the right.
const OUTER = 1.3; // the outer lanes, a little nearer the middle: the corners are tight

// The lanes, by the way they go. North is -z, so driving east the right-hand side is +z.
export const LANES = {
  southEast: SR + OUTER, southWest: SR - LANE,
  northEast: NR + LANE, northWest: NR - OUTER,
  eastNorth: AV + OUTER, eastSouth: AV - LANE,
  westNorth: -AV + LANE, westSouth: -AV - OUTER,
};

// Where the paths go (the line each rear axle follows). The ring goes clockwise on the inner
// lanes, turning right at every corner; the outer loop goes the other way, turning left; the bus
// takes the outer loop a little nearer the middle and round wide corners, so that its long body
// keeps off the pavements. Measured with tests/traffic.test.js.
export function trafficPaths() {
  const L = LANES;
  const ring = makePath([[L.westNorth, L.southWest], [L.westNorth, L.northEast], [L.eastSouth, L.northEast], [L.eastSouth, L.southWest]], { radius: 2.6 });
  const outer = makePath([[L.westSouth, L.southEast], [L.eastNorth, L.southEast], [L.eastNorth, L.northWest], [L.westSouth, L.northWest]], { radius: 6 });
  const bus = makePath([[-AV - 0.9, SR + 0.8], [AV + 0.9, SR + 0.8], [AV + 0.9, NR - 0.8], [-AV - 0.9, NR - 0.8]], { radius: 10 });
  for (const p of [ring, outer, bus]) markZebras(p, ZEBRAS);
  // How far each may swing toward the middle line to pass somebody: the bus, a little over the
  // line already, not at all; the ring only a little, as the bus comes the other way beside it.
  ring.swingIn = 0.3;
  outer.swingIn = 0.5;
  bus.swingIn = 0;
  return { ring, outer, bus };
}

// Every zebra, as a rectangle on the ground (as drawn in city.js buildBlocks).
const zb = (x0, x1, z0, z1) => ({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });
export const ZEBRAS = [];
for (const [z0, z1] of [[C.CROSS1.z0, C.CROSS1.z1], [C.CROSS2.z0, C.CROSS2.z1]]) {
  ZEBRAS.push(zb(-C.ZEBRA_HALF, C.ZEBRA_HALF, z0 + 0.4, z1 - 0.4));
  for (const [a, b] of [[27.4, 29.9], [-29.9, -27.4]]) ZEBRAS.push(zb(a, b, z0 + 0.4, z1 - 0.4));
}
for (const s of [-1, 1]) {
  ZEBRAS.push(zb(s * C.AVE.x0, s * C.AVE.x1, C.CROSS1.z1 - 0.2, C.CROSS1.z1 - 2.3));
  ZEBRAS.push(zb(s * C.AVE.x0, s * C.AVE.x1, C.CROSS2.z0 + 0.2, C.CROSS2.z0 + 2.3));
}

// The roads, for knowing who is near enough to them to matter.
const ROADS = [
  zb(-46, 55, C.CROSS1.z0, C.CROSS1.z1), // the south road (longer than it is: cheap and safe)
  zb(-46, 55, C.CROSS2.z0, C.CROSS2.z1),
  zb(C.AVE.x0, C.AVE.x1, C.CROSS1.z1, C.CROSS2.z0),
  zb(-C.AVE.x1, -C.AVE.x0, C.CROSS1.z1, C.CROSS2.z0),
];

// Parked cars: at the kerbs of the dead ends where nothing drives, never in front of a door, a
// zebra, a lamppost or a path people walk (tests/traffic.test.js checks all of it). yaw as for the
// cars: 0 faces +z. More of them are there at night and at weekends, when people are at home; the
// first stays all day.
const E = Math.PI / 2; // facing east
const W = -Math.PI / 2; // facing west
export const PARKED = [
  { type: 'estate', x: 38.8, z: C.CROSS1.z0 - 0.95, yaw: E, colour: '#9fa9a3', plate: 14 }, // the south road's dead end by the school
  { type: 'small', x: 39.0, z: C.CROSS1.z1 + 0.95, yaw: W, colour: '#c9b48e', plate: 15 },
  { type: 'truck', x: -38.6, z: C.CROSS1.z0 - 1.0, yaw: E, colour: '#7d8a6a', plate: 16 }, // in front of the old station
  { type: 'small', x: -39.0, z: C.CROSS1.z1 + 0.95, yaw: W, colour: '#a9c0cc', plate: 17 },
  { type: 'saloon', x: 52.6, z: C.CROSS2.z1 + 0.95, yaw: W, colour: '#8a7058', plate: 18 }, // the north road, short of the wall
];
const PARKED_ORDER = [0, 3, 1, 4, 2]; // which are still there when only a few are

// The ticket machine, at the bus stop between the pole and the bench, its back to the kerb.
export const TICKET_PLACE = { x: TOY_PLACES.busPole.x - 1.5, z: C.CROSS1.z0 + 0.45, rotY: 0, w: 0.6, d: 0.34 };

// A picker that never gives the same line twice running.
function picker(list, rng) {
  let last = -1;
  return () => {
    if (!list.length) return '';
    let i = Math.floor(rng() * list.length) % list.length;
    if (list.length > 1 && i === last) i = (i + 1) % list.length;
    last = i;
    return list[i];
  };
}

const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

// Who drives what, where. The same every day. `job`: the ones that keep their own hours (the
// others go to work and come home). Paint: the same few dull colours everybody has.
const FLEET = [
  { type: 'saloon', path: 'ring', at: 0.0, colour: '#1c1e21', glass: '#161b1f', cruise: 6.4, plate: 12, job: 'black' },
  { type: 'small', path: 'ring', at: 0.14, colour: '#e4dcc0', cruise: 6.8, plate: 0 },
  { type: 'estate', path: 'ring', at: 0.29, colour: '#a9c0cc', cruise: 6.6, plate: 1, dent: true },
  { type: 'van', path: 'ring', at: 0.43, colour: '#cfd2cf', cruise: 6.0, plate: 2, job: 'delivery' },
  { type: 'saloon', path: 'ring', at: 0.57, colour: '#b5c4a5', cruise: 6.6, plate: 3 },
  { type: 'pickup', path: 'ring', at: 0.71, colour: '#7d8a6a', cruise: 6.4, plate: 4 },
  { type: 'small', path: 'ring', at: 0.86, colour: '#a3a7a8', cruise: 6.8, plate: 5 },
  { type: 'sweeper', path: 'outer', at: 0.0, colour: '#c9b98a', cruise: 3.0, plate: 6, job: 'sweeper' },
  { type: 'estate', path: 'outer', at: 0.2, colour: '#8a7058', cruise: 6.6, plate: 7 },
  { type: 'small', path: 'outer', at: 0.4, colour: '#b5c4a5', cruise: 6.8, plate: 8 },
  { type: 'saloon', path: 'outer', at: 0.6, colour: '#d8d6cc', cruise: 6.6, plate: 9 },
  { type: 'estate', path: 'outer', at: 0.8, colour: '#8e9fae', cruise: 6.6, plate: 10 },
];
// The ones that go to work, in the order they set off (the first out are the last home).
const COMMUTERS = [1, 8, 4, 10, 2, 9, 5, 11, 6];

const HORN_AT = 1.6; // seconds stopped for the player before the horn
const WINDOW_AT = 3.4; // and before the window comes down
const NOTE_AT = 25; // and before the driver writes something down
const STOP_SECS = 14; // the bus doors stay open this long

export function createTraffic(kit, { io = {}, rng = null, people = null, parts = null, closed = null, things = null, shove = null } = {}) {
  // `closed()`: the rectangles of road shut for work; `things(put)`: calls put(x, z, bike) for
  // everything standing in the road that is nobody; `shove(bike, x, z, lean)` moves a bicycle.
  const rand = typeof rng === 'function' ? rng : typeof io.rng === 'function' ? io.rng : Math.random;
  const sound = () => io.sound || {};
  const say = (text, who = '') => io.say?.(text, who ? WHO[who] || '' : '');
  const peopleList = () => {
    const p = typeof people === 'function' ? people() : people;
    return Array.isArray(p) ? p : [];
  };

  const group = new THREE.Group();
  group.name = 'city:traffic';
  const paths = trafficPaths();

  // --- The vehicles ---
  const vehicles = [];
  const cars = []; // the moving ones, for the rules (the bus last)
  const carVeh = []; // the vehicle of each car
  FLEET.forEach((f, i) => {
    const sh = vehicleSize(f.type);
    const car = makeCar(paths[f.path], f.at * paths[f.path].length, { L: sh.L, W: sh.W, cruise: f.cruise, rear: sh.rear, front: sh.front });
    const v = { id: `car${i}`, f, type: f.type, sh, car, colour: f.colour, glass: f.glass, plate: f.plate, parked: false, here: true };
    vehicles.push(v);
    cars.push(car);
    carVeh.push(v);
  });
  PARKED.forEach((p, i) => {
    vehicles.push({ id: `parked${i}`, f: p, type: p.type, sh: vehicleSize(p.type), car: null, colour: p.colour, plate: p.plate, parked: true, here: true, x: p.x, z: p.z, yaw: p.yaw });
  });
  const busShape = vehicleSize('bus');
  const busCar = makeCar(paths.bus, 0, { L: busShape.L, W: busShape.W, cruise: 4.2, rear: busShape.rear, front: busShape.front, swingOut: 0.6 });
  const busVeh = { id: 'bus', f: { type: 'bus', job: 'bus' }, type: 'bus', sh: busShape, car: busCar, colour: '#e6e1cf', glass: '#2e3a40', plate: 13, parked: false, here: true, bus: true };
  vehicles.push(busVeh);
  cars.push(busCar);
  carVeh.push(busVeh);
  // Where the paths cross at the corners (a long body swings across the other lanes): one path at
  // a time there. Worked out from the longest vehicle on each.
  markConflicts(Object.values(paths).map((path) => ({ path, car: cars.filter((c) => c.path === path).sort((a, b) => b.L - a.L)[0] })).filter((p) => p.car));
  for (const v of vehicles) {
    v.door = 0; // the bus door: 0 shut, 1 open
    v.window = 0; // the driver's window: 0 up, 1 down
    v.steer = 0; // the front wheels, as drawn (they turn smoothly)
    v.dirty = true;
  }

  const V = createVehicles(kit, vehicles.map((v) => ({ id: v.id, type: v.type, colour: v.colour, glass: v.glass, plate: PLATES[v.plate % PLATES.length], dent: !!v.f.dent, driver: !v.parked, parked: v.parked })), { sign: BUS_SIGN });
  group.add(V.group);

  // Where the bus stops: its door beside the pole.
  const pole = TOY_PLACES.busPole;
  let busStopS = 0;
  {
    let best = Infinity;
    const want = pole.x - (busShape.door.z - busShape.rear); // the rear axle, with the door at the pole
    for (let i = 0; i < paths.bus.count; i++) {
      if (Math.abs(paths.bus.Z[i] - (SR + 0.8)) > 0.05 || Math.abs(paths.bus.YAW[i] - Math.PI / 2) > 0.05) continue;
      const d = Math.abs(paths.bus.X[i] - want);
      if (d < best) {
        best = d;
        busStopS = i * 0.5;
      }
    }
  }

  // --- The still parts: the ticket machine ---
  const P = kit.part('traffic');
  {
    const T = TICKET_PLACE;
    const m = kit.frame(T.x, T.z, T.rotY);
    kit.mat('ticketBody', '#6f7f86');
    P.box('ticketBody', T.w, 1.45, T.d, 0, 0.725, 0, m);
    P.box('camera', 0.34, 0.22, 0.02, 0, 1.18, T.d / 2 + 0.01, m); // the screen
    P.box('metal', 0.18, 0.03, 0.03, 0.12, 0.92, T.d / 2 + 0.015, m); // the coin slot
    P.box('camera', 0.26, 0.05, 0.03, 0, 0.62, T.d / 2 + 0.015, m); // where the ticket comes out
    const at = kit.worldOf(m, 0, 1.38, T.d / 2 + 0.012);
    P.sign(signTexture(TICKET_SIGN, 512, 110), 0.5, 0.11, at.x, at.y, at.z, T.rotY);
    P.solid(T.x - T.w / 2, T.x + T.w / 2, T.z - T.d / 2, T.z + T.d / 2);
  }
  // (The parked cars come and go, so they keep people out through block() and inside(), not
  // as fixed walls.)
  P.finish();
  if (Array.isArray(parts)) parts.push(P);

  // --- Drawing ---
  const carM = new THREE.Matrix4();
  const lit = { on: null };
  const ahead = { x: 0, z: 0, yaw: 0, turn: 0 };
  const shown = (v) => (v.parked ? v.here : v.car.on);
  // Which way it is about to turn, for the indicators: +1 left, -1 right.
  function indicator(v) {
    const c = v.car;
    if (!c || c.v < 0.2 && !v.bus) return 0;
    if (v.bus && bus.state === 'closing') return 1; // pulling out from the stop
    pathAt(c.path, c.s, ahead);
    const y0 = ahead.yaw;
    pathAt(c.path, c.s + c.wb + 9, ahead);
    const d = Math.atan2(Math.sin(ahead.yaw - y0), Math.cos(ahead.yaw - y0));
    return d > 0.5 ? 1 : d < -0.5 ? -1 : 0;
  }
  const state = { x: 0, z: 0, yaw: 0, steer: 0, roll: 0, brake: 0, indicate: 0, night: false, door: 0, window: 0, shown: true, driver: true };
  function draw(i, v, night, dt) {
    const c = v.car;
    const on = shown(v);
    state.shown = on;
    state.driver = !v.parked;
    state.door = v.door;
    state.window = v.window;
    if (v.parked) {
      state.x = v.x;
      state.z = v.z;
      state.yaw = v.yaw;
      state.steer = 0;
      state.roll = 0;
      state.brake = 0;
      state.indicate = 0;
      state.night = false;
    } else {
      v.steer += (c.steer - v.steer) * Math.min(1, dt * 5);
      state.x = c.x;
      state.z = c.z;
      state.yaw = c.yaw;
      state.steer = Math.round(v.steer * 200) / 200;
      state.roll = c.roll;
      state.brake = c.v > 0.05 || c.brake > 0.05 ? Math.round(c.brake * 20) / 20 : 0;
      state.indicate = indicator(v);
      state.night = night;
    }
    V.set(i, state);
    v.dirty = false;
  }

  // --- Using the cars ---
  const spots = [];
  const nextLift = picker(LIFT_LINES, rand);
  const nextHandleD = picker(HANDLE_DRIVER, rand);
  const nextHandleP = picker(HANDLE_PARKED, rand);
  const nextLookP = picker(LOOK_PARKED, rand);
  const nextLookD = picker(LOOK_DRIVER, rand);
  const nextBlocked = picker(BLOCKED_LINES, rand);
  const nextNoted = picker(BLOCKED_NOTED, rand);
  const nextNoTicket = picker(BUS_NO_TICKET, rand);
  const nextKnows = picker(BUS_KNOWS_YOU, rand);
  const nextLeaves = picker(BUS_LEAVES, rand);
  const nextAlready = picker(TICKET_ALREADY, rand);
  const pending = [];
  let clock = 0;
  let quiet = false; // true while reset() draws: nothing is asked of anybody else
  const later = (secs, fn) => pending.push({ t: clock + secs, fn });
  const rob = io.rob || null; // src/game/robbery.js
  // A spot that rides on a vehicle: `at` is local [x, y, z].
  const ride = (v, id, at, label, use, enabled) => {
    const s = { id, pos: new THREE.Vector3(), local: new THREE.Vector3(...at), v, radius: 2.6, minDot: 0.72, label, use, enabled };
    spots.push(s);
    return s;
  };
  const still = (v) => (v.parked ? v.here : v.car.on && v.car.v < 0.3);
  for (const v of vehicles) {
    if (v.bus) continue;
    const { W: w, cab, seat, door, look } = v.sh;
    if (!v.parked) {
      // At the driver's window (the left-hand side: people drive on the right).
      ride(v, `${v.id}:lift`, [w / 2 + 0.05, cab.y0 + 0.3, seat[1] + 0.3], rob ? () => (v.window > 0 && !rob.done(v.id) ? rob.snatchLabel : LABEL.lift) : LABEL.lift, () => {
        // The window is down, and there is a bag on the seat.
        if (rob && v.window > 0 && rob.snatch(v.id)) return;
        v.window = 1;
        v.dirty = true;
        sound().whirr?.();
        const text = nextLift();
        later(0.8, () => say(text, 'driver'));
        v.windowT = 6;
      }, () => still(v));
    }
    // The handle of the passenger's door, on the kerb side.
    const handle = ride(v, `${v.id}:handle`, [-door.x, door.y, door.z], rob && v.parked ? () => rob.label(v.id, LABEL.handle) : LABEL.handle, () => {
      const locked = () => {
        sound().rattle?.();
        const text = v.parked ? nextHandleP() : nextHandleD();
        later(0.5, () => say(text));
      };
      if (rob && v.parked) rob.use(v.id, handle.pos, locked);
      else locked();
    }, () => still(v));
    ride(v, `${v.id}:look`, [look.x, look.y, look.z], LABEL.look, () => {
      const text = v.parked ? nextLookP() : nextLookD();
      say(text);
    }, () => still(v));
  }

  // The bus: getting on, and the ticket machine.
  let ticket = false;
  let memory = [];
  const bus = { state: 'driving', t: 0, wait: 30, lastStop: -999, stopping: false };
  const boardSpot = ride(busVeh, 'bus:board', [busShape.door.x, busShape.door.y, busShape.door.z], LABEL.board, () => {
    if (bus.state !== 'open') return;
    if (ticket) {
      ticket = false;
      say(BUS_BOARD);
      sound().hiss?.();
      later(1.2, () => io.leave?.('bus'));
      return;
    }
    const knows = typeof io.memory === 'function' && (io.memory() || []).includes('bus');
    say(knows ? nextKnows() : nextNoTicket(), 'busDriver');
  }, () => bus.state === 'open');
  boardSpot.radius = 3.2;
  boardSpot.minDot = 0.6;
  const T = TICKET_PLACE;
  spots.push({
    id: 'ticketMachine',
    pos: new THREE.Vector3(T.x, 1.15, T.z + T.d / 2),
    radius: 2.2,
    minDot: 0.7,
    label: () => (ticket ? LABEL.ticketHave : LABEL.ticket),
    use() {
      if (ticket) {
        say(nextAlready(), 'machine');
        return;
      }
      const have = typeof io.credits === 'function' ? io.credits() : null;
      const ok = typeof io.spend === 'function' ? io.spend(60) : false;
      if (ok) {
        ticket = true;
        sound().coin?.();
        later(0.8, () => sound().click?.());
        later(1.0, () => say(TICKET_BOUGHT[Math.floor(rand() * TICKET_BOUGHT.length) % TICKET_BOUGHT.length]));
      } else {
        sound().buzzer?.();
        say(Number.isFinite(have) ? fill(TICKET_SHORT, { credits: Math.floor(have) }) : TICKET_SHORT_UNKNOWN, 'machine');
      }
    },
  });

  // --- Who is near the roads, for the rules ---
  const MAX_PEOPLE = 64;
  const near = { n: 0, x: new Float32Array(MAX_PEOPLE), z: new Float32Array(MAX_PEOPLE), thing: new Uint8Array(MAX_PEOPLE), ref: [] };
  const busy = new Array(ZEBRAS.length).fill(false);
  const take = (x, z, moving = true, thing = 0, ref = null) => {
    if (near.n >= MAX_PEOPLE || !Number.isFinite(x) || !Number.isFinite(z)) return;
    let roadside = false;
    let inRoad = false;
    for (const r of ROADS) {
      if (nearRect(r, x, z, 1.6)) roadside = true;
      if (nearRect(r, x, z, 0)) inRoad = true;
    }
    if (!roadside) return;
    near.x[near.n] = x;
    near.z[near.n] = z;
    near.thing[near.n] = thing;
    near.ref[near.n] = ref;
    near.n++;
    // At the kerb by a zebra: about to step onto it, if they are walking at all. (Anybody
    // already in the road is in the rules as a person.)
    if (!inRoad && moving) for (let k = 0; k < ZEBRAS.length; k++) if (!busy[k] && nearRect(ZEBRAS[k], x, z, 0.3)) busy[k] = true;
  };

  // --- Who is out at this hour ---
  let day = 1;
  const wantOn = new Uint8Array(cars.length);
  let parkedWant = PARKED.length;
  function decide(mins) {
    const n = carsWanted(mins, COMMUTERS.length, day);
    wantOn.fill(0);
    for (let r = 0; r < n; r++) wantOn[COMMUTERS[r]] = 1;
    FLEET.forEach((f, i) => {
      if (f.job) wantOn[i] = jobOut(f.job, mins, day) ? 1 : 0;
    });
    // People hear that a lane is shut, and go another way. (The bus has the other lane.)
    if ((closed?.() || []).some((r) => ROADS.some((q) => r.minX < q.maxX && r.maxX > q.minX && r.minZ < q.maxZ && r.maxZ > q.minZ))) cars.forEach((c, i) => c.path === paths.ring && (wantOn[i] = 0));
    wantOn[cars.length - 1] = jobOut('bus', mins, day) ? 1 : 0;
    parkedWant = parkedWanted(mins, PARKED.length, day);
  }
  const spotAt = { x: 0, z: 0, yaw: 0, turn: 0, steer: 0 };
  function manageCount(px, pz, yaw) {
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const out = wantOn[i] === 1;
      if (car.on === out) continue;
      // Only out of the player's sight, and the bus never with its doors open.
      if (seen(car.x, car.z, px, pz, yaw, 34)) continue;
      if (car === busCar && bus.state !== 'driving') continue;
      if (out) {
        poseAt(car, car.s, 0, spotAt);
        if (seen(spotAt.x, spotAt.z, px, pz, yaw, 34)) continue;
        let room = true;
        for (const o of cars) if (o !== car && o.on && Math.hypot(o.x - spotAt.x, o.z - spotAt.z) < 10) room = false;
        if (!room) continue;
        car.off = 0;
        car.offV = 0;
        place(car);
      }
      car.on = out;
      car.v = 0;
      carVeh[i].dirty = true;
    }
    for (let r = 0; r < PARKED_ORDER.length; r++) {
      const v = vehicles[FLEET.length + PARKED_ORDER[r]];
      const here = r < parkedWant;
      if (v.here === here || seen(v.x, v.z, px, pz, yaw, 34)) continue;
      // Never on top of somebody.
      let clear = true;
      for (let k = 0; k < near.n; k++) if (outOfBox(v.x, v.z, v.yaw, v.sh.L, v.sh.W, near.x[k], near.z[k], 0.6, pushed)) clear = false;
      if (here && !clear) continue;
      v.here = here;
      v.dirty = true;
    }
  }

  // --- The player in the way ---
  const blockT = new Float32Array(cars.length); // seconds stopped for the player
  const freeT = new Float32Array(cars.length); // seconds since the player let it go
  const told = new Uint8Array(cars.length); // 1 horn, 2 window, 3 noted
  const passT = new Float32Array(cars.length);
  const lastV = new Float32Array(cars.length);

  function updatePlayer(dt, px, pz, havePlayer) {
    // Only somebody out in the road gets the horn: waiting at the kerb is allowed.
    let inRoad = false;
    if (havePlayer) for (const r of ROADS) if (nearRect(r, px, pz, -0.05)) inRoad = true;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const veh = carVeh[i];
      c.braking = c.brake > 0.1;
      // A sharp stop for the player.
      if (havePlayer && c.forPerson === 0 && lastV[i] > 3 && c.v < lastV[i] - 0.1) sound().brake?.();
      lastV[i] = c.v;
      if (inRoad && c.on && c.forPerson === 0 && c.v < 0.2 && !(veh.bus && bus.state !== 'driving')) {
        blockT[i] += dt;
        freeT[i] = 0;
        if (told[i] < 1 && blockT[i] > HORN_AT) {
          told[i] = 1;
          sound().horn?.();
          if (Math.hypot(c.x - px, c.z - pz) < 12) say(HORN_TEXT[Math.floor(rand() * HORN_TEXT.length) % HORN_TEXT.length]);
        }
        if (told[i] < 2 && blockT[i] > WINDOW_AT) {
          told[i] = 2;
          veh.window = 1;
          veh.windowT = 8;
          veh.dirty = true;
          sound().whirr?.();
          const text = nextBlocked();
          later(0.9, () => say(text, veh.bus ? 'busDriver' : 'driver'));
        }
        if (told[i] < 3 && blockT[i] > NOTE_AT) {
          told[i] = 3;
          say(nextNoted());
          io.suspect?.(10, 'traffic');
        }
      } else {
        freeT[i] += dt;
        if (freeT[i] > 3) {
          blockT[i] = 0;
          told[i] = 0;
        }
      }
      if (veh.windowT > 0 && (veh.windowT -= dt) <= 0) {
        veh.window = 0;
        veh.dirty = true;
      }
      // Passing close by.
      passT[i] = Math.max(0, passT[i] - dt);
      if (havePlayer && c.on && c.v > 3 && passT[i] <= 0) {
        const dx = c.x - px;
        const dz = c.z - pz;
        if (dx * dx + dz * dz < 36) {
          sound().carPass?.();
          passT[i] = 6;
        }
      }
    }
  }

  // --- Nobody stuck for ever ---
  // A bicycle left in the road: they stop for it, sound the horn, and in the end push it aside
  // with the bumper, at a walk. It lies down at the side of the road, and you can pick it up.
  const bikeT = new Float32Array(cars.length);
  const SHOVED = [];
  function moveBikes(dt) {
    SHOVED.length = 0;
    for (let k = 1; k < near.n; k++) if (near.ref[k] && near.ref[k].letBy > clock && !SHOVED.includes(near.ref[k])) SHOVED.push(near.ref[k]);
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const bike = c.on && c.v < 0.1 && c.forPerson > 0 && c.forPerson < near.n ? near.ref[c.forPerson] : null;
      const was = bikeT[i];
      bikeT[i] = bike ? was + dt : 0;
      if (bike && was < HORN_AT && bikeT[i] >= HORN_AT && Math.hypot(c.x - near.x[0], c.z - near.z[0]) < 30) sound().horn?.();
      if (bikeT[i] > 4) {
        bike.letBy = clock + 15;
        letBy.add(bike);
        bikeT[i] = 0;
      }
    }
    for (const b of letBy) {
      if (b.letBy <= clock || b.state === 'ridden' || b.state === 'rack') {
        letBy.delete(b);
        continue;
      }
      for (const c of cars) {
        if (!c.on || Math.hypot(c.x - b.x, c.z - b.z) > c.L) continue;
        const sn = Math.sin(c.yaw);
        const cs = Math.cos(c.yaw);
        const f = (b.x - c.x) * sn + (b.z - c.z) * cs;
        const l = (b.x - c.x) * cs - (b.z - c.z) * sn;
        // How far its wheels reach along the car and across it, as it lies now.
        const turn = b.yaw - c.yaw;
        const along = 0.15 + 0.75 * Math.abs(Math.cos(turn));
        const over = 0.15 + 0.75 * Math.abs(Math.sin(turn));
        const deepF = c.L / 2 + along - Math.abs(f);
        const deepL = c.W / 2 + over + 0.1 - Math.abs(l);
        if (deepF <= -0.4 || deepL <= 0) continue;
        c.v = Math.min(c.v, 0.9);
        // To the kerb (its right), unless it is well over on the other side already.
        const to = l > 0.5 ? 1 : -1;
        const dl = to * Math.min(2.2 * dt, 0.1);
        const df = f > 0 && deepF > 0 && deepL > 0.3 ? Math.min(deepF, 1.2 * dt) : 0;
        shove?.(b, b.x + cs * dl + sn * df, b.z - sn * dl + cs * df, Math.min(1.3, (b.lean || 0) + dt * 1.6));
      }
    }
  }
  const letBy = new Set();

  // A car held up a while by somebody other than the player (people at work in the road, a knot
  // of cars at a corner) moves on along its road when the player cannot see it.
  const stuckT = new Float32Array(cars.length);
  function unstick(dt, px, pz, yaw) {
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const behindBus = c.blocker >= 0 && cars[c.blocker].hold;
      if (!c.on || c.hold || c.v > 0.3 || c.forPerson === 0 || c.stopAt >= 0 || behindBus) {
        stuckT[i] = 0;
        continue;
      }
      stuckT[i] += dt;
      // Waiting its turn at a corner is a reason; it is moved on only if that lasts far too long.
      const turn = c.waitGroup || (c.blocker >= 0 && cars[c.blocker].waitGroup);
      if (stuckT[i] < (turn ? 25 : 9) || seen(c.x, c.z, px, pz, yaw, 30)) continue;
      // Find a clear place 12 to 40 m on, out of sight too.
      for (let ahead = 12; ahead <= 40; ahead += 4) {
        poseAt(c, c.s + ahead, 0, spotAt);
        if (seen(spotAt.x, spotAt.z, px, pz, yaw, 30)) continue;
        let room = true;
        for (const o of cars) if (o !== c && o.on && Math.hypot(o.x - spotAt.x, o.z - spotAt.z) < c.L + 4) room = false;
        for (let k = 0; k < near.n && room; k++) if (Math.hypot(near.x[k] - spotAt.x, near.z[k] - spotAt.z) < c.L) room = false;
        if (!room) continue;
        c.s = c.path.closed ? (c.s + ahead) % c.path.length : c.s + ahead;
        c.waitGroup = null;
        c.waitSince = -1;
        c.off = 0;
        c.offV = 0;
        place(c);
        stuckT[i] = 0;
        carVeh[i].dirty = true;
        break;
      }
    }
  }
  // Could the player see this spot? Near, or in front of them. yaw 0 faces -z.
  function seen(x, z, px, pz, yaw, far) {
    if (!Number.isFinite(px)) return false;
    const dx = x - px;
    const dz = z - pz;
    const d = Math.hypot(dx, dz);
    if (d < 14) return true;
    if (d > Math.max(far * 2.2, 100)) return false; // a car is still a car at 80 m down a straight road
    if (!Number.isFinite(yaw)) return d < far;
    return (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > 0.35;
  }

  // --- The bus at its stop ---
  function updateBus(dt, px, pz) {
    const nearStop = Number.isFinite(px) && Math.hypot(px - pole.x, pz - pole.z) < BUS_NEAR;
    const c = busCar;
    bus.t += dt;
    bus.wait -= dt;
    if (!c.on) return;
    if (bus.state === 'driving') {
      // Coming up to the stop: decide whether it stops this time round.
      const toStop = (((busStopS - c.s) % paths.bus.length) + paths.bus.length) % paths.bus.length;
      if (!bus.stopping && toStop < 30 && toStop > 20) {
        bus.stopping = nearStop || bus.wait <= 0; // every time round for somebody waiting
        if (bus.stopping) c.stopAt = busStopS;
      }
      if (bus.stopping && toStop < 0.6 && c.v < 0.05) {
        bus.state = 'open';
        bus.t = 0;
        bus.stopping = false;
        c.hold = true;
        bus.lastStop = clock;
        sound().brake?.();
        later(0.4, () => sound().hiss?.());
        later(0.9, () => sound().chime?.());
      }
      if (toStop > 31 && toStop < paths.bus.length - 5) bus.stopping = false;
    } else if (bus.state === 'open') {
      busVeh.door = Math.min(1, busVeh.door + dt * 2);
      busVeh.dirty = true;
      if (bus.t > STOP_SECS) {
        bus.state = 'closing';
        bus.t = 0;
        sound().hiss?.();
        if (Number.isFinite(px) && Math.hypot(px - c.x, pz - c.z) < 9) say(nextLeaves());
      }
    } else if (bus.state === 'closing') {
      busVeh.door = Math.max(0, busVeh.door - dt * 2);
      busVeh.dirty = true;
      if (busVeh.door <= 0 && bus.t > 1) {
        bus.state = 'driving';
        c.hold = false;
        c.stopAt = -1;
        bus.wait = busWait(nearStop, rand);
      }
    }
  }

  // --- Each frame ---
  let countT = 0;
  function update(dt, player, { minutes } = {}) {
    const step = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0;
    clock += step;
    for (let i = 0; i < pending.length; ) {
      if (pending[i].t <= clock) {
        const fn = pending[i].fn;
        pending.splice(i, 1);
        fn();
      } else i++;
    }
    const p = player && (player.position || player);
    const px = p && Number.isFinite(p.x) ? p.x : NaN;
    const pz = p && Number.isFinite(p.z) ? p.z : NaN;
    const havePlayer = Number.isFinite(px) && Number.isFinite(pz);
    const mins = Number.isFinite(minutes) ? minutes : typeof io.minutes === 'function' ? Number(io.minutes()) : 9 * 60;

    // Who is in or near the road. The player first, always index 0 when there.
    near.n = 0;
    busy.fill(false);
    if (havePlayer) {
      near.x[0] = px;
      near.z[0] = pz;
      near.n = 1;
      let inRoad = false;
      for (const r of ROADS) if (nearRect(r, px, pz, 0)) inRoad = true;
      if (!inRoad) for (let k = 0; k < ZEBRAS.length; k++) if (nearRect(ZEBRAS[k], px, pz, 0.3)) busy[k] = true;
    } else {
      near.x[0] = 1e6;
      near.z[0] = 1e6;
      near.n = 1; // keeps index 0 for the player
    }
    for (const q of quiet ? [] : peopleList()) {
      if (!q || (q.person && q.person.group && q.person.group.visible === false)) continue;
      take(q.x, q.z, !(q.v < 0.05)); // somebody standing at the kerb is only standing there
    }

    if (!quiet) things?.((x, z, bike = null, person = false) => {
      if (!(bike && bike.letBy > clock)) take(x, z, false, person ? 0 : 1, bike);
    });

    countT -= step;
    if (countT <= 0) {
      countT = 1;
      decide(mins);
      manageCount(px, pz, p ? p.yaw : NaN);
    }
    updateBus(step, px, pz);
    stepCars(cars, step, near, busy);
    moveBikes(step);
    unstick(step, px, pz, p ? p.yaw : NaN);
    updatePlayer(step, px, pz, havePlayer);

    // Drawing: only what changed (vehicles.js skips a vehicle that has not).
    const night = darkness(mins) > 0.3;
    const relight = lit.on !== night;
    lit.on = night;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const moving = v.car && v.car.on && (v.car.v > 0 || v.car.brake > 0.01 || Math.abs(v.steer - v.car.steer) > 0.002);
      if (v.dirty || moving || relight || (v.car && v.car.on && v.car.v < 0.2)) draw(i, v, night, step);
    }
    V.commit(clock);
    // The spots that ride on vehicles go where their vehicle is.
    for (const s of spots) {
      if (!s.v) continue;
      const c = s.v.car;
      if (!c) {
        if (!s.placed) {
          carM.makeRotationY(s.v.yaw).setPosition(s.v.x, 0, s.v.z);
          s.pos.copy(s.local).applyMatrix4(carM);
          s.placed = true;
        }
        continue;
      }
      carM.makeRotationY(c.yaw).setPosition(c.x, 0, c.z);
      s.pos.copy(s.local).applyMatrix4(carM);
    }
  }

  // How far (metres) a point is inside the space of a car, the bus or a parked car; 0: clear of
  // them all. For the crowd, who wait or walk round. The space of a car on the road is a bit more
  // than its side room in the rules: somebody waiting beside it never holds it up.
  const ROAD_ROOM = SIDE_GAP + 0.2;
  const PARKED_ROOM = 0.3; // somebody's shoulder, not their middle
  function inside(x, z) {
    let deep = 0;
    for (const v of vehicles) {
      if (!shown(v)) continue;
      const cx = v.parked ? v.x : v.car.x;
      const cz = v.parked ? v.z : v.car.z;
      if (Math.abs(cx - x) > 13 || Math.abs(cz - z) > 13) continue;
      const room = v.parked ? PARKED_ROOM : ROAD_ROOM;
      const yaw = v.parked ? v.yaw : v.car.yaw;
      // A car on the move also takes the road it is about to cover, so nobody steps out under it.
      const ext = v.parked ? 0 : Math.min(6, v.car.v * 1.5);
      const ex = cx + Math.sin(yaw) * ext * 0.5;
      const ez = cz + Math.cos(yaw) * ext * 0.5;
      if (Math.abs(ex - x) > 7 + ext || Math.abs(ez - z) > 7 + ext) continue;
      if (!outOfBox(ex, ez, yaw, v.sh.L + ext, v.sh.W, x, z, room, pushed)) continue;
      deep = Math.max(deep, Math.hypot(pushed.x - x, pushed.z - z));
    }
    return deep;
  }
  const inRoad = (x, z) => ROADS.some((r) => nearRect(r, x, z, 0));
  // Does anything that drives pass over this point, or close by it, somewhere on its way? Worked
  // out once a path from where its longest vehicle's body goes (its front swings wide on bends).
  const swept = [];
  for (const [name, path] of Object.entries(paths)) {
    let longest = null;
    for (let i = 0; i < cars.length; i++) if (cars[i].path === path && (!longest || cars[i].L > longest.L)) longest = cars[i];
    if (!longest) continue;
    const n = Math.ceil(path.length / 0.5);
    const xs = new Float32Array(n);
    const zs = new Float32Array(n);
    const ys = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      poseAt(longest, k * 0.5, 0, spotAt);
      xs[k] = spotAt.x;
      zs[k] = spotAt.z;
      ys[k] = spotAt.yaw;
    }
    swept.push({ name, n, xs, zs, ys, L: longest.L, W: longest.W });
  }
  function sweeps(x, z, room = 0.9) {
    for (const w of swept) {
      for (let k = 0; k < w.n; k++) {
        if (Math.abs(w.xs[k] - x) > 7 || Math.abs(w.zs[k] - z) > 7) continue;
        if (outOfBox(w.xs[k], w.zs[k], w.ys[k], w.L, w.W, x, z, room, pushed)) return true;
      }
    }
    return false;
  }

  // Keep the player out of every car. Returns the corrected position, or null if none was needed.
  const pushed = { x: 0, z: 0 };
  const result = { x: 0, z: 0 };
  function block(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    let hit = false;
    let bx = x;
    let bz = z;
    // Twice round, in case one car pushes the player into another.
    for (let pass = 0; pass < 2; pass++) for (const v of vehicles) {
      if (!shown(v)) continue;
      const cx = v.parked ? v.x : v.car.x;
      const cz = v.parked ? v.z : v.car.z;
      if (Math.abs(cx - bx) > 7 || Math.abs(cz - bz) > 7) continue;
      const yaw = v.parked ? v.yaw : v.car.yaw;
      if (outOfBox(cx, cz, yaw, v.sh.L, v.sh.W, bx, bz, 0.3, pushed)) {
        bx = pushed.x;
        bz = pushed.z;
        hit = true;
      }
    }
    if (!hit) return null;
    result.x = bx;
    result.z = bz;
    return result;
  }

  function reset({ day: d, minutes, memory: remembered, ticket: has } = {}) {
    day = Number.isFinite(d) ? d : 1;
    memory = Array.isArray(remembered) ? remembered.slice() : typeof io.memory === 'function' ? (io.memory() || []).slice() : memory;
    if (typeof has === 'boolean') ticket = has;
    pending.length = 0;
    FLEET.forEach((f, i) => {
      const c = cars[i];
      c.s = f.at * c.path.length;
      c.v = 0;
      c.off = 0;
      c.blocker = -1;
      c.brake = 0;
      c.offV = 0;
      c.claims.fill(0);
      c.waitGroup = null;
      c.waitSince = -1;
      place(c);
    });
    // The bus starts round the far side, a little under a minute from the stop.
    busCar.s = (busStopS + paths.bus.length * 0.25) % paths.bus.length;
    busCar.v = 0;
    busCar.hold = false;
    busCar.stopAt = -1;
    busCar.off = 0;
    busCar.offV = 0;
    busCar.claims.fill(0);
    busCar.waitGroup = null;
    busCar.waitSince = -1;
    place(busCar);
    bus.state = 'driving';
    bus.stopping = false;
    bus.wait = 0;
    bus.lastStop = -999;
    busVeh.door = 0;
    blockT.fill(0);
    told.fill(0);
    stuckT.fill(0);
    for (const v of vehicles) {
      v.window = 0;
      v.windowT = 0;
      v.dirty = true;
      if (v.car) v.steer = v.car.steer;
    }
    // At the start of a day nobody is looking yet: put the right ones out at once.
    const mins = Number.isFinite(minutes) ? minutes : 9 * 60;
    decide(mins);
    cars.forEach((c, i) => {
      c.on = wantOn[i] === 1;
    });
    PARKED_ORDER.forEach((k, r) => {
      vehicles[FLEET.length + k].here = r < parkedWant;
    });
    countT = 0;
    lit.on = null;
    // Drawn where they now are, before the first frame (nobody else need exist yet).
    quiet = true;
    update(0.0001, null, { minutes });
    quiet = false;
  }

  reset({});

  return {
    group,
    part: P,
    spots,
    update,
    reset,
    block,
    inside,
    inRoad,
    sweeps,
    get cars() {
      return cars;
    },
    get bus() {
      return { car: busCar, state: bus.state, door: busVeh.door, stopS: busStopS };
    },
    get ticket() {
      return ticket;
    },
    vehicles,
    paths,
    meshes: V.meshes,
    get memory() {
      return memory;
    },
  };
}
