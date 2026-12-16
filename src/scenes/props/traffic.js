import * as THREE from 'three';
import { CITY } from './cityPlan.js';
import { signTexture, makeCanvas, toTexture, fitFont, FONT, clamp } from './cityKit.js';
import { makePath, pathAt, markZebras, makeCar, stepCars, outOfBox, carsWanted, busWait, nearRect, BUS_NEAR, SIDE_GAP } from '../../game/traffic.js';
import { darkness } from '../../game/week.js';
import {
  TRAFFIC_LABELS as LABEL, TRAFFIC_SPEAKERS as WHO, PLATES, BLOCKED_LINES, BLOCKED_NOTED, HORN_TEXT, LIFT_LINES,
  HANDLE_DRIVER, HANDLE_PARKED, LOOK_PARKED, LOOK_DRIVER, BUS_SIGN, BUS_NO_TICKET, BUS_KNOWS_YOU, BUS_LEAVES, BUS_BOARD,
  TICKET_SIGN, TICKET_BOUGHT, TICKET_SHORT, TICKET_SHORT_UNKNOWN, TICKET_ALREADY,
} from '../../data/traffic.js';
import { TOY_PLACES } from './cityToys.js';

// Cars on the ring of roads round the middle of the city, a few more up and down the north road,
// cars parked at the kerbs out of everybody's way, and the bus that stops on the south road.
// The rules (lanes, following, stopping for people) are in src/game/traffic.js; this draws them
// and lets the player use them. Every word is in src/data/traffic.js.
//
// Everything that moves is drawn with eight instanced meshes, whatever the number of cars.
// Nobody is going anywhere: the same cars come round with the same plates and the same drivers.

const C = CITY;
const SR = (C.CROSS1.z0 + C.CROSS1.z1) / 2; // the south road's middle line, z -27
const NR = (C.CROSS2.z0 + C.CROSS2.z1) / 2; // the north road's, z -73
const AV = (C.AVE.x0 + C.AVE.x1) / 2; // the avenues' middle lines, x +-33
const LANE = 1.5; // a lane's middle, from the road's middle line. People drive on the right.

// The lanes, by the way they go. North is -z, so driving east the right-hand side is +z.
export const LANES = {
  southEast: SR + LANE, southWest: SR - LANE,
  northEast: NR + LANE, northWest: NR - LANE,
  eastNorth: AV + LANE, eastSouth: AV - LANE,
  westNorth: -AV + LANE, westSouth: -AV - LANE,
};

// Where the paths go. The ring turns right at every corner; the north road's cars go out to
// both ends of it and turn round; the bus goes the other way round on the lanes nobody else uses.
export function trafficPaths() {
  const L = LANES;
  const ring = makePath([[L.westNorth, L.southWest], [L.westNorth, L.northEast], [L.eastSouth, L.northEast], [L.eastSouth, L.southWest]], { radius: 2.5 });
  const westEnd = -43.5;
  const eastEnd = 47.5;
  const shuttle = makePath([[westEnd, L.northEast, 1.5], [eastEnd, L.northEast, 1.5], [eastEnd, L.northWest, 1.5], [westEnd, L.northWest, 1.5]]);
  const busLane = SR + 1.3; // close to the kerb at the stop
  const bus = makePath([[L.westSouth, busLane], [L.eastNorth, busLane], [L.eastNorth, L.northWest], [L.westSouth, L.northWest]], { radius: 4.5 });
  for (const p of [ring, shuttle, bus]) markZebras(p, ZEBRAS);
  return { ring, shuttle, bus };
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

// Parked cars: at kerbs no moving car uses, never in front of a door, a zebra, a lamppost or a
// path people walk (tests/traffic.test.js checks all of it). yaw as for the cars: 0 faces +z.
const E = Math.PI / 2; // facing east
const W = -Math.PI / 2; // facing west
export const PARKED = [
  { type: 'estate', x: 38.8, z: C.CROSS1.z0 - 0.95, yaw: E }, // the south road's dead end by the school
  { type: 'small', x: 39.0, z: C.CROSS1.z1 + 0.95, yaw: W },
  { type: 'van', x: -38.5, z: C.CROSS1.z0 - 1.0, yaw: E }, // in front of the old station
  { type: 'small', x: -39.0, z: C.CROSS1.z1 + 0.95, yaw: W },
  { type: 'estate', x: 52.8, z: C.CROSS2.z1 + 0.95, yaw: W }, // the north road, short of the wall
];

// The ticket machine, at the bus stop between the pole and the bench, its face to the pavement.
export const TICKET_PLACE = { x: TOY_PLACES.busPole.x - 1.5, z: C.CROSS1.z0 + 0.85, rotY: 0, w: 0.6, d: 0.34 };

// --- What the vehicles look like --------------------------------------------------------------------
// Local frame: +z forward, +x the driver's (left) side, y up. Each type is a list of pieces.
const PALE = ['#eef0ec', '#c9cdcd', '#a9aeb0', '#aac3d3', '#b9d3c2', '#dfe4e2', '#c3d6de', '#98a3a8'];
const SKIN = ['#e8c4a6', '#c99a74', '#8d5a3c', '#f1d2b8', '#6b4430', '#d8ad8a'];

function shape(type) {
  const s = { L: 4.2, W: 1.75, boxes: [], glass: [], lights: [], wheels: [], seat: null, plates: [], spin: [], doors: [], cab: null, extra: {} };
  const box = (w, h, d, x, y, z, col = 'body') => s.boxes.push([w, h, d, x, y, z, col]);
  // A cabin of glass from y0 to y1, z0 to z1 (back to front): four panes and a roof.
  const cabin = (y0, y1, z0, z1, w, col = 'body') => {
    const h = y1 - y0;
    const d = z1 - z0;
    const zm = (z0 + z1) / 2;
    s.glass.push([w, h, 0.04, 0, y0 + h / 2, z1, 'front']);
    s.glass.push([w, h, 0.04, 0, y0 + h / 2, z0, 'back']);
    s.glass.push([0.04, h, d, w / 2, y0 + h / 2, zm, 'win']); // the driver's window
    s.glass.push([0.04, h, d, -w / 2, y0 + h / 2, zm, 'side']);
    box(w + 0.04, 0.07, d + 0.04, 0, y1 + 0.035, zm, col);
    for (const sx of [-1, 1]) for (const sz of [z0, z1]) box(0.05, h, 0.05, (sx * w) / 2, y0 + h / 2, sz, col);
    s.cab = { y0, y1, z0, z1 };
  };
  const wheels = (r, zs, width = 0.2) => {
    for (const z of zs) for (const sx of [-1, 1]) s.wheels.push([r, width, sx * (s.W / 2 - width / 2 + 0.02), r, z]);
  };
  const lamps = (y, w = 0.26) => {
    for (const sx of [-1, 1]) {
      s.lights.push([w, 0.12, 0.03, sx * (s.W / 2 - 0.22), y, s.L / 2 + 0.005, 'head']);
      s.lights.push([w * 0.8, 0.12, 0.03, sx * (s.W / 2 - 0.2), y, -s.L / 2 - 0.005, 'tail']);
    }
    s.plates.push([0, y - 0.2, s.L / 2 + 0.02, 0], [0, y - 0.2, -s.L / 2 - 0.02, Math.PI]);
    box(s.W + 0.02, 0.14, 0.12, 0, 0.34, s.L / 2 - 0.04, 'dark');
    box(s.W + 0.02, 0.14, 0.12, 0, 0.34, -s.L / 2 + 0.04, 'dark');
  };
  if (type === 'small' || type === 'estate' || type === 'long') {
    const long = type === 'long';
    s.L = type === 'small' ? 3.6 : long ? 5.5 : 4.5;
    s.W = type === 'small' ? 1.64 : long ? 1.9 : 1.76;
    const top = long ? 0.78 : 0.86;
    box(s.W, top - 0.26, s.L, 0, (top + 0.26) / 2, 0);
    const back = type === 'estate' ? -s.L / 2 + 0.15 : long ? -s.L / 2 + 1.1 : -s.L / 2 + 0.6;
    const front = type === 'small' ? s.L / 2 - 1.05 : s.L / 2 - (long ? 1.7 : 1.45);
    cabin(top, top + (long ? 0.46 : 0.5), back, front, s.W - 0.1);
    wheels(long ? 0.33 : 0.3, [s.L / 2 - (long ? 0.95 : 0.7), -s.L / 2 + (long ? 0.95 : 0.7)]);
    lamps(top - 0.2);
    s.seat = [0.38, front - 0.75];
  } else if (type === 'van') {
    s.L = 4.8;
    s.W = 1.9;
    box(s.W, 0.6, s.L, 0, 0.6, 0);
    box(s.W, 0.95, s.L - 1.3, 0, 1.37, -0.65); // the load space
    cabin(0.9, 1.6, s.L / 2 - 1.35, s.L / 2 - 0.55, s.W - 0.08);
    box(s.W, 0.25, 0.8, 0, 1.72, s.L / 2 - 0.95);
    wheels(0.33, [s.L / 2 - 0.8, -s.L / 2 + 0.8]);
    lamps(0.72);
    s.seat = [0.42, s.L / 2 - 1.15];
  } else if (type === 'truck') {
    s.L = 6.2;
    s.W = 2.1;
    box(s.W, 0.7, 1.8, 0, 0.75, s.L / 2 - 0.9); // the cab
    cabin(1.1, 1.85, s.L / 2 - 1.7, s.L / 2 - 0.35, s.W - 0.08);
    box(s.W - 0.04, 0.3, 0.6, 0, 1.25, s.L / 2 - 0.3);
    box(s.W + 0.04, 2.3, s.L - 2.0, 0, 1.75, -1.0, 'pale'); // the box behind
    box(s.W - 0.2, 0.25, s.L - 1.6, 0, 0.45, -0.8, 'dark'); // the chassis
    box(s.W + 0.06, 0.32, 0.02, 0, 2.2, -s.L / 2 + 0.99, 'stripe');
    wheels(0.42, [s.L / 2 - 1.0, -s.L / 2 + 1.4, -s.L / 2 + 0.55], 0.26);
    lamps(0.8);
    s.seat = [0.48, s.L / 2 - 1.2];
  } else if (type === 'sweeper') {
    s.L = 4.0;
    s.W = 1.6;
    box(s.W, 0.5, s.L, 0, 0.6, 0);
    cabin(0.85, 1.75, s.L / 2 - 1.5, s.L / 2 - 0.25, s.W - 0.1);
    box(s.W, 1.2, s.L - 1.7, 0, 1.45, -0.85, 'pale'); // the hopper
    s.lights.push([0.2, 0.12, 0.2, 0, 1.88, s.L / 2 - 0.9, 'amber']);
    for (const sx of [-1, 1]) s.spin.push([0.62, 0.06, 0.62, sx * 0.55, 0.1, s.L / 2 + 0.05]);
    wheels(0.3, [s.L / 2 - 0.75, -s.L / 2 + 0.6]);
    lamps(0.7);
    s.seat = [0.3, s.L / 2 - 0.95];
  } else if (type === 'bus') {
    s.L = 10.6;
    s.W = 2.5;
    box(s.W, 0.95, s.L, 0, 0.78, 0); // the lower body
    box(s.W + 0.02, 0.12, s.L + 0.02, 0, 1.22, 0, 'stripe');
    // The window band all round, then the roof.
    s.glass.push([s.W - 0.04, 0.95, 0.04, 0, 1.75, s.L / 2 - 0.02, 'front']);
    s.glass.push([s.W - 0.04, 0.85, 0.04, 0, 1.75, -s.L / 2 + 0.02, 'back']);
    s.glass.push([0.04, 0.85, s.L - 0.1, s.W / 2 - 0.02, 1.75, 0, 'side']);
    s.glass.push([0.04, 0.85, s.L - 2.4, -s.W / 2 + 0.02, 1.75, -1.0, 'side']);
    box(s.W, 0.62, s.L, 0, 2.5, 0); // roof and sign box
    for (let z = -s.L / 2 + 1.2; z < s.L / 2 - 1; z += 1.6) {
      box(0.06, 0.9, 0.1, s.W / 2 - 0.02, 1.75, z);
      if (z < s.L / 2 - 2.6) box(0.06, 0.9, 0.1, -s.W / 2 + 0.02, 1.75, z);
    }
    // The door, on the kerb side at the front: it slides back to open.
    s.doors.push([0.05, 2.0, 1.1, -s.W / 2 - 0.03, 1.3, s.L / 2 - 1.05]);
    box(0.03, 2.0, 1.1, -s.W / 2 - 0.006, 1.3, s.L / 2 - 1.05, 'dark'); // the doorway behind it
    box(0.06, 2.1, 0.1, -s.W / 2, 1.3, s.L / 2 - 0.45);
    box(0.06, 2.1, 0.1, -s.W / 2, 1.3, s.L / 2 - 1.65);
    s.wheels.push([0.5, 0.3, s.W / 2 - 0.15, 0.5, s.L / 2 - 1.9], [0.5, 0.3, -s.W / 2 + 0.15, 0.5, s.L / 2 - 1.9]);
    s.wheels.push([0.5, 0.3, s.W / 2 - 0.15, 0.5, -s.L / 2 + 2.2], [0.5, 0.3, -s.W / 2 + 0.15, 0.5, -s.L / 2 + 2.2]);
    lamps(0.6, 0.3);
    s.seat = [0.75, s.L / 2 - 1.1];
    s.cab = { y0: 1.3, y1: 2.2, z0: -s.L / 2, z1: s.L / 2 };
    // Passengers, two by two, facing the front.
    s.extra.riders = [];
    for (let r = 0; r < 4; r++) for (const sx of [-0.62, 0.62]) if ((r + (sx > 0 ? 1 : 0)) % 3) s.extra.riders.push([sx, s.L / 2 - 3.2 - r * 1.6]);
  }
  return s;
}

// --- Plates, all on one picture: 4 by 4 -------------------------------------------------------------
function plateAtlas() {
  const [c, g] = makeCanvas(512, 256);
  g.fillStyle = '#f4f2e8';
  g.fillRect(0, 0, 512, 256);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  PLATES.slice(0, 16).forEach((p, i) => {
    const x = (i % 4) * 128;
    const y = Math.floor(i / 4) * 64;
    g.strokeStyle = '#2a2c30';
    g.lineWidth = 3;
    g.strokeRect(x + 4, y + 4, 120, 56);
    g.fillStyle = '#23252a';
    fitFont(g, p, 34, 110);
    g.fillText(p, x + 64, y + 33);
  });
  return toTexture(c);
}

function busSignTexture() {
  const [c, g] = makeCanvas(512, 96);
  g.fillStyle = '#16181a';
  g.fillRect(0, 0, 512, 96);
  g.fillStyle = '#ffb347';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold 56px ${FONT}`;
  fitFont(g, BUS_SIGN, 60, 470);
  g.fillText(BUS_SIGN, 256, 50);
  return toTexture(c);
}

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

// Who drives what, where. The same every day.
const FLEET = [
  { type: 'long', path: 'ring', at: 0.0, colour: '#1c1e21', glass: '#2a3036', cruise: 6.2, plate: 12 },
  { type: 'small', path: 'ring', at: 0.17, colour: PALE[0], cruise: 7, plate: 0 },
  { type: 'estate', path: 'ring', at: 0.33, colour: PALE[3], cruise: 6.8, plate: 1, dent: true },
  { type: 'van', path: 'ring', at: 0.5, colour: PALE[5], cruise: 6.2, plate: 2 },
  { type: 'small', path: 'ring', at: 0.67, colour: PALE[4], cruise: 7, plate: 3 },
  { type: 'estate', path: 'ring', at: 0.83, colour: PALE[2], cruise: 6.8, plate: 4 },
  { type: 'sweeper', path: 'shuttle', at: 0.0, colour: '#e9ebe6', cruise: 3.2, plate: 5 },
  { type: 'truck', path: 'shuttle', at: 0.27, colour: PALE[1], cruise: 5.6, plate: 6 },
  { type: 'small', path: 'shuttle', at: 0.52, colour: PALE[6], cruise: 7, plate: 7 },
  { type: 'estate', path: 'shuttle', at: 0.76, colour: PALE[7], cruise: 6.8, plate: 8 },
];
// Which go home first as the day ends: the last in this list stay out at night.
const NIGHT_ORDER = [1, 3, 4, 7, 9, 5, 2, 8, 6, 0];

const HORN_AT = 1.6; // seconds stopped for the player before the horn
const WINDOW_AT = 3.4; // and before the window comes down
const NOTE_AT = 25; // and before the driver writes something down
const STOP_SECS = 14; // the bus doors stay open this long

export function createTraffic(kit, { io = {}, rng = null, people = null, parts = null } = {}) {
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
  FLEET.forEach((f, i) => {
    const sh = shape(f.type);
    const car = makeCar(paths[f.path], f.at * paths[f.path].length, { L: sh.L, W: sh.W, cruise: f.cruise });
    vehicles.push({ id: `car${i}`, f, sh, car, colour: f.colour, glass: f.glass || '#c8d4da', skin: SKIN[i % SKIN.length], plate: f.plate, parked: false });
    cars.push(car);
  });
  PARKED.forEach((p, i) => {
    const sh = shape(p.type);
    vehicles.push({ id: `parked${i}`, f: p, sh, car: null, colour: PALE[(i * 3 + 1) % PALE.length], glass: '#c8d4da', skin: null, plate: 9 + (i % 3) + (i > 5 ? 4 : 0), parked: true, x: p.x, z: p.z, yaw: p.yaw });
  });
  const busShape = shape('bus');
  const busCar = makeCar(paths.bus, 0, { L: busShape.L, W: busShape.W, cruise: 4.2 });
  const busVeh = { id: 'bus', f: { type: 'bus' }, sh: busShape, car: busCar, colour: '#e6e1cf', glass: '#d6dccf', skin: SKIN[1], plate: 13, parked: false, bus: true };
  vehicles.push(busVeh);
  cars.push(busCar);
  for (const v of vehicles) {
    v.door = 0; // the bus door: 0 shut, 1 open
    v.window = 0; // the driver's window: 0 up, 1 down
    v.dirty = true;
  }

  // Where the bus stops: its door beside the pole.
  const pole = TOY_PLACES.busPole;
  let busStopS = 0;
  {
    let best = Infinity;
    const want = pole.x + 1.05; // the front, with the door beside the pole
    for (let i = 0; i < paths.bus.count; i++) {
      if (Math.abs(paths.bus.Z[i] - (SR + 1.3)) > 0.05) continue;
      const d = Math.abs(paths.bus.X[i] - want);
      if (d < best) {
        best = d;
        busStopS = i * 0.5;
      }
    }
  }

  // --- Instanced meshes: everything that moves, in eight draws ---
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const lists = { boxes: [], glass: [], wheels: [], lights: [], heads: [], plates: [], pools: [] };
  const COL = {
    dark: '#2b2d30', pale: '#eceee9', stripe: '#8fae9c', trim: '#c9cbcb', hub: '#a4a8aa', clothes: '#55595e',
    hair: '#2f2a26', wheel: '#232427', dent: '#7d8790', brush: '#3c3f42',
  };
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  const local = (w, h, d, x, y, z, rotY = 0) => {
    tmpQ.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rotY);
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), tmpQ.clone(), new THREE.Vector3(w, h, d));
  };
  const add = (list, v, m, color, kind = '', extra = null) => list.push({ v, m, color, kind, extra, i: list.length });

  for (const v of vehicles) {
    const { sh } = v;
    const colourOf = (k) => (k === 'body' ? v.colour : COL[k] || k);
    for (const [w, h, d, x, y, z, col] of sh.boxes) add(lists.boxes, v, local(w, h, d, x, y, z), colourOf(col));
    for (const [w, h, d, x, y, z, k] of sh.glass) add(lists.glass, v, local(w, h, d, x, y, z), v.glass, k === 'win' ? 'win' : '');
    for (const [r, wd, x, y, z] of sh.wheels) {
      add(lists.wheels, v, null, COL.wheel, 'wheel', { r, wd, x, y, z });
      add(lists.boxes, v, null, COL.hub, 'hub', { r, wd, x: x + Math.sign(x) * (wd / 2 + 0.01), y, z });
    }
    for (const [w, h, d, x, y, z] of sh.spin) add(lists.boxes, v, null, COL.brush, 'spin', { w, h, d, x, y, z });
    for (const [w, h, d, x, y, z] of sh.doors) add(lists.boxes, v, null, '#b9c4bd', 'door', { w, h, d, x, y, z });
    for (const [w, h, d, x, y, z, k] of sh.lights) add(lists.lights, v, local(w, h, d, x, y, z), '#000000', k);
    for (const [x, y, z, ry] of sh.plates) add(lists.plates, v, local(0.42, 0.11, 1, x, y, z, ry), '#ffffff', '', { plate: v.plate });
    if (v.f.dent) add(lists.boxes, v, local(0.02, 0.16, 0.34, -sh.W / 2 - 0.005, 0.62, -0.5), COL.dent);
    // The driver (and on the bus, the passengers): sitting, hands on the wheel, eyes ahead.
    if (sh.seat && !v.parked) {
      const [sx, sz] = sh.seat;
      const y0 = sh.cab ? sh.cab.y0 : 0.9;
      const seated = (x, z, wheel) => {
        add(lists.boxes, v, local(0.4, 0.46, 0.24, x, y0 + 0.02, z), v.bus && !wheel ? PALE[(Math.round(z * 3) + 9) % PALE.length] : COL.clothes);
        add(lists.heads, v, local(0.11, 0.13, 0.12, x, y0 + 0.36, z + 0.02), wheel ? v.skin : SKIN[Math.abs(Math.round(z * 7 + x * 3)) % SKIN.length]);
        add(lists.boxes, v, local(0.2, 0.06, 0.2, x, y0 + 0.44, z - 0.01), COL.hair);
        if (wheel) {
          add(lists.boxes, v, local(0.36, 0.36, 0.03, x, y0 + 0.1, z + 0.42), COL.dark);
          for (const hx of [-0.15, 0.15]) add(lists.boxes, v, local(0.07, 0.07, 0.1, x + hx, y0 + 0.16, z + 0.38), v.skin);
        }
      };
      seated(sx, sz, true);
      for (const [rx, rz] of sh.extra.riders || []) seated(rx, rz, false);
    }
    if (!v.parked) add(lists.pools, v, local(2.4, 1, 6, 0, 0.03, sh.L / 2 + 3.2), '#fff1c4');
  }

  const meshes = {};
  const make = (name, geo, mat, list) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    m.count = list.length;
    m.name = `traffic:${name}`;
    m.frustumCulled = false; // the cars move about; the box three.js would work out goes stale
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const col = new THREE.Color();
    for (const it of list) m.setColorAt(it.i, col.set(it.color));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    group.add(m);
    meshes[name] = m;
    return m;
  };
  make('boxes', unitBox, new THREE.MeshLambertMaterial({ color: '#ffffff' }), lists.boxes);
  make('glass', unitBox, new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.42, depthWrite: false }), lists.glass);
  make('wheels', new THREE.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#ffffff' }), lists.wheels);
  make('lights', unitBox, new THREE.MeshBasicMaterial({ color: '#ffffff' }), lists.lights);
  make('heads', new THREE.SphereGeometry(1, 10, 8), new THREE.MeshLambertMaterial({ color: '#ffffff' }), lists.heads);
  const plateTex = kit.keepTex ? kit.keepTex(plateAtlas()) : plateAtlas();
  const plateMat = new THREE.MeshLambertMaterial({ map: plateTex });
  const plateGeo = new THREE.PlaneGeometry(1, 1);
  plateGeo.setAttribute('plate', new THREE.InstancedBufferAttribute(Float32Array.from(lists.plates.map((p) => p.extra.plate)), 1));
  // Each plate shows its own corner of the picture.
  plateMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float plate;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vMapUv * 0.25 + vec2(mod(plate, 4.0) * 0.25, 0.75 - floor(plate / 4.0) * 0.25);\n#endif');
  };
  make('plates', plateGeo, plateMat, lists.plates);
  const pools = make('pools', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }), lists.pools);
  pools.visible = false;
  // The bus's lit sign.
  const signTex = kit.keepTex ? kit.keepTex(busSignTexture()) : busSignTexture();
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.36), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.name = 'traffic:busSign';
  sign.matrixAutoUpdate = false;
  group.add(sign);
  const signLocal = local(1, 1, 1, 0, 2.5, busShape.L / 2 + 0.012);

  // Every piece, by vehicle, so a vehicle that has not moved is not drawn again.
  for (const v of vehicles) v.pieces = [];
  for (const [name, list] of Object.entries(lists)) for (const it of list) it.v.pieces.push({ mesh: meshes[name], it });

  // --- The still parts: the ticket machine, and the parked cars' ground ---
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
  for (const v of vehicles) {
    if (!v.parked) continue;
    const along = Math.abs(Math.sin(v.yaw)) > 0.5; // lies east-west
    const hx = (along ? v.sh.L : v.sh.W) / 2;
    const hz = (along ? v.sh.W : v.sh.L) / 2;
    P.solid(v.x - hx, v.x + hx, v.z - hz, v.z + hz);
  }
  P.finish();
  if (Array.isArray(parts)) parts.push(P);

  // --- Drawing ---
  const carM = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const lit = { on: null };
  const colour = new THREE.Color();
  const HEAD_OFF = new THREE.Color('#d9d9d0');
  const HEAD_ON = new THREE.Color('#fff6d0');
  const TAIL_OFF = new THREE.Color('#7a2b27');
  const TAIL_ON = new THREE.Color('#e0392c');
  const TAIL_BRAKE = new THREE.Color('#ff5a40');
  const AMBER_ON = new THREE.Color('#ffb347');
  const AMBER_OFF = new THREE.Color('#8a6a3a');

  function draw(v, night, blink) {
    const shown = v.parked || v.car.on;
    const x = v.parked ? v.x : v.car.x;
    const z = v.parked ? v.z : v.car.z;
    const yaw = v.parked ? v.yaw : v.car.yaw;
    carM.makeRotationY(yaw).setPosition(x, 0, z);
    const roll = v.car ? v.car.roll : 0;
    for (const { mesh, it } of v.pieces) {
      if (!shown || (mesh === pools && !night)) {
        mesh.setMatrixAt(it.i, hidden);
      } else if (it.kind === 'wheel' || it.kind === 'hub') {
        const e = it.extra;
        tmpQ.setFromAxisAngle(AXIS_X, roll / e.r);
        tmpP.set(e.x, e.y, e.z);
        if (it.kind === 'wheel') tmpS.set(e.wd, e.r, e.r);
        else tmpS.set(0.03, e.r * 1.5, 0.1);
        mesh.setMatrixAt(it.i, tmpM.compose(tmpP, tmpQ, tmpS).premultiply(carM));
      } else if (it.kind === 'spin') {
        const e = it.extra;
        tmpQ.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, roll * 3 * Math.sign(e.x));
        mesh.setMatrixAt(it.i, tmpM.compose(tmpP.set(e.x, e.y, e.z), tmpQ, tmpS.set(e.w, e.h, e.d)).premultiply(carM));
      } else if (it.kind === 'door') {
        const e = it.extra;
        tmpQ.identity();
        tmpP.set(e.x - v.door * 0.06, e.y, e.z - v.door * 1.05);
        mesh.setMatrixAt(it.i, tmpM.compose(tmpP, tmpQ, tmpS.set(e.w, e.h, e.d)).premultiply(carM));
      } else if (it.kind === 'win') {
        tmpM.copy(it.m);
        tmpM.elements[13] -= v.window * 0.42;
        tmpM.elements[5] *= 1 - v.window * 0.9;
        mesh.setMatrixAt(it.i, tmpM.premultiply(carM));
      } else {
        mesh.setMatrixAt(it.i, tmpM.multiplyMatrices(carM, it.m));
      }
      if (mesh === meshes.lights) {
        const braking = v.car && v.car.braking;
        if (it.kind === 'head') colour.copy(night && shown ? HEAD_ON : HEAD_OFF);
        else if (it.kind === 'tail') colour.copy(braking ? TAIL_BRAKE : night && !v.parked ? TAIL_ON : TAIL_OFF);
        else colour.copy(blink ? AMBER_ON : AMBER_OFF);
        if (v.parked) colour.copy(it.kind === 'tail' ? TAIL_OFF : HEAD_OFF);
        mesh.setColorAt(it.i, colour);
      }
      if (mesh === meshes.glass && v.bus) mesh.setColorAt(it.i, colour.set(night ? '#f3e2a8' : v.glass));
    }
    if (v.bus) {
      sign.visible = shown;
      sign.matrix.multiplyMatrices(carM, signLocal);
    }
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
  // A spot that rides on a vehicle: `at` is local [x, y, z].
  const ride = (v, id, at, label, use, enabled) => {
    const s = { id, pos: new THREE.Vector3(), local: new THREE.Vector3(...at), v, radius: 2.6, minDot: 0.72, label, use, enabled };
    spots.push(s);
    return s;
  };
  const still = (v) => v.parked || (v.car.on && v.car.v < 0.3);
  for (const v of vehicles) {
    if (v.bus) continue;
    const { L: l, W: w } = v.sh;
    const cab = v.sh.cab || { y0: 0.9, z0: -0.5, z1: 0.5 };
    const zc = (cab.z0 + cab.z1) / 2;
    if (!v.parked) {
      ride(v, `${v.id}:lift`, [w / 2 + 0.05, cab.y0 + 0.3, zc + 0.3], LABEL.lift, () => {
        v.window = 1;
        v.dirty = true;
        sound().whirr?.();
        const text = nextLift();
        later(0.8, () => say(text, 'driver'));
        v.windowT = 6;
      }, () => still(v));
    }
    ride(v, `${v.id}:handle`, [-w / 2 - 0.05, 0.85, zc + 0.2], LABEL.handle, () => {
      sound().rattle?.();
      const text = v.parked ? nextHandleP() : nextHandleD();
      later(0.5, () => say(text));
    }, () => still(v));
    ride(v, `${v.id}:look`, [0, cab.y0 + 0.25, Math.min(cab.z1, l / 2 - 0.3)], LABEL.look, () => {
      const text = v.parked ? nextLookP() : nextLookD();
      say(text);
    }, () => still(v));
  }

  // The bus: getting on, and the ticket machine.
  let ticket = false;
  let memory = [];
  const bus = { state: 'driving', t: 0, wait: 30, lastStop: -999, stopping: false };
  const boardSpot = ride(busVeh, 'bus:board', [-busShape.W / 2 - 0.1, 1.2, busShape.L / 2 - 1.05], LABEL.board, () => {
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
  const MAX_PEOPLE = 48;
  const near = { n: 0, x: new Float32Array(MAX_PEOPLE), z: new Float32Array(MAX_PEOPLE) };
  const busy = new Array(ZEBRAS.length).fill(false);
  const take = (x, z, moving = true) => {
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
    near.n++;
    // At the kerb by a zebra: about to step onto it, if they are walking at all. (Anybody
    // already in the road is in the rules as a person.)
    if (!inRoad && moving) for (let k = 0; k < ZEBRAS.length; k++) if (!busy[k] && nearRect(ZEBRAS[k], x, z, 0.3)) busy[k] = true;
  };

  // --- How many cars are out ---
  let wanted = FLEET.length;
  let countT = 0;
  function manageCount(px, pz) {
    for (let r = 0; r < NIGHT_ORDER.length; r++) {
      const i = NIGHT_ORDER[r];
      const car = cars[i];
      const out = r >= FLEET.length - wanted;
      if (car.on === out) continue;
      // Only out of the player's sight: far away, and with room on the road.
      const far = !Number.isFinite(px) || Math.hypot(car.x - px, car.z - pz) > 38;
      if (!far) continue;
      if (out) {
        pathAt(car.path, car.s, spotAt);
        let room = true;
        for (const o of cars) if (o !== car && o.on && Math.hypot(o.x - spotAt.x, o.z - spotAt.z) < 9) room = false;
        if (!room) continue;
        car.x = spotAt.x;
        car.z = spotAt.z;
        car.yaw = spotAt.yaw;
      }
      car.on = out;
      car.v = 0;
      vehicles[i].dirty = true;
    }
  }
  const spotAt = { x: 0, z: 0, yaw: 0 };

  // --- The player in the way ---
  const blockT = new Float32Array(cars.length); // seconds stopped for the player
  const freeT = new Float32Array(cars.length); // seconds since the player let it go
  const told = new Uint8Array(cars.length); // 1 horn, 2 window, 3 noted
  const passT = new Float32Array(cars.length);
  const lastV = new Float32Array(cars.length);
  let blink = false;

  function updatePlayer(dt, px, pz, havePlayer) {
    // Only somebody out in the road gets the horn: waiting at the kerb is allowed.
    let inRoad = false;
    if (havePlayer) for (const r of ROADS) if (nearRect(r, px, pz, -0.05)) inRoad = true;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const veh = i < FLEET.length ? vehicles[i] : busVeh;
      c.braking = c.v < lastV[i] - 0.02 && c.v > 0.05;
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
  // A car held up a long time by somebody other than the player (people at work in the road,
  // a knot of cars at a corner) moves on along its road when the player cannot see it.
  const stuckT = new Float32Array(cars.length);
  function unstick(dt, px, pz, yaw) {
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (!c.on || c.hold || c.v > 0.3 || c.forPerson === 0 || c.stopAt >= 0) {
        stuckT[i] = 0;
        continue;
      }
      stuckT[i] += dt;
      if (stuckT[i] < 10 || seen(c.x, c.z, px, pz, yaw, 30)) continue;
      // Find a clear place 12 to 40 m on, out of sight too.
      for (let ahead = 12; ahead <= 40; ahead += 4) {
        pathAt(c.path, c.s + ahead, spotAt);
        if (seen(spotAt.x, spotAt.z, px, pz, yaw, 30)) continue;
        let room = true;
        for (const o of cars) if (o !== c && o.on && Math.hypot(o.x - spotAt.x, o.z - spotAt.z) < c.L + 4) room = false;
        for (let k = 0; k < near.n && room; k++) if (Math.hypot(near.x[k] - spotAt.x, near.z[k] - spotAt.z) < c.L) room = false;
        if (!room) continue;
        c.s = c.path.closed ? (c.s + ahead) % c.path.length : c.s + ahead;
        c.off = 0;
        c.x = spotAt.x;
        c.z = spotAt.z;
        c.yaw = spotAt.yaw;
        stuckT[i] = 0;
        (i < FLEET.length ? vehicles[i] : busVeh).dirty = true;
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
    if (d > far * 2.2) return false;
    if (!Number.isFinite(yaw)) return d < far;
    return (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > 0.35;
  }

  // --- The bus at its stop ---
  function updateBus(dt, px, pz) {
    const nearStop = Number.isFinite(px) && Math.hypot(px - pole.x, pz - pole.z) < BUS_NEAR;
    const c = busCar;
    bus.t += dt;
    bus.wait -= dt;
    if (bus.state === 'driving') {
      // Coming up to the stop: decide whether it stops this time round.
      const toStop = (((busStopS - (c.s + c.L / 2)) % paths.bus.length) + paths.bus.length) % paths.bus.length;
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

    countT -= step;
    if (countT <= 0) {
      countT = 1;
      wanted = carsWanted(mins, FLEET.length);
      manageCount(px, pz);
    }
    updateBus(step, px, pz);
    stepCars(cars, step, near, busy);
    unstick(step, px, pz, p ? p.yaw : NaN);
    updatePlayer(step, px, pz, havePlayer);

    // Drawing: only what moved, and the lights when night falls.
    const night = darkness(mins) > 0.3;
    blink = Math.floor(clock * 2.5) % 2 === 0;
    const relight = lit.on !== night;
    lit.on = night;
    pools.visible = night;
    let drew = false;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const moved = v.car && v.car.on && (v.car.v > 0 || v.car.braking);
      if (v.dirty || moved || relight || v.f.type === 'sweeper') {
        draw(v, night, blink);
        drew = true;
      }
    }
    if (drew) {
      for (const m of Object.values(meshes)) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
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

  // How far (metres) a point is inside the space of a car, the bus or a parked van; 0: clear of
  // them all. For the crowd, who wait or walk round. The space of a car on the road is a bit more
  // than its side room in the rules: somebody waiting beside it never holds it up.
  const ROAD_ROOM = SIDE_GAP + 0.2;
  const PARKED_ROOM = 0.1;
  function inside(x, z) {
    let deep = 0;
    for (const v of vehicles) {
      if (!v.parked && !v.car.on) continue;
      const cx = v.parked ? v.x : v.car.x;
      const cz = v.parked ? v.z : v.car.z;
      if (Math.abs(cx - x) > 7 || Math.abs(cz - z) > 7) continue;
      const room = v.parked ? PARKED_ROOM : ROAD_ROOM;
      if (!outOfBox(cx, cz, v.parked ? v.yaw : v.car.yaw, v.sh.L, v.sh.W, x, z, room, pushed)) continue;
      deep = Math.max(deep, Math.hypot(pushed.x - x, pushed.z - z));
    }
    return deep;
  }
  const inRoad = (x, z) => ROADS.some((r) => nearRect(r, x, z, 0));
  // Does anything that drives pass over this point, or close by it, somewhere on its way? The bus
  // cuts the corners of the pavement: whoever stood about there would stop it for good.
  const longest = new Map(); // path -> the longest vehicle on it
  for (const v of vehicles) if (!v.parked && (longest.get(v.car.path)?.L || 0) < v.sh.L) longest.set(v.car.path, v.sh);
  const along = { x: 0, z: 0, yaw: 0 };
  function sweeps(x, z, room = 0.9) {
    for (const [path, sh] of longest) {
      for (let s = 0; s < path.length; s += 0.5) {
        pathAt(path, s, along);
        if (Math.abs(along.x - x) > 7 || Math.abs(along.z - z) > 7) continue;
        if (outOfBox(along.x, along.z, along.yaw, sh.L, sh.W, x, z, room, pushed)) return true;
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
      const on = v.parked || v.car.on;
      if (!on) continue;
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

  function reset({ day, minutes, memory: seen, ticket: has } = {}) {
    void day;
    memory = Array.isArray(seen) ? seen.slice() : typeof io.memory === 'function' ? (io.memory() || []).slice() : memory;
    if (typeof has === 'boolean') ticket = has;
    pending.length = 0;
    FLEET.forEach((f, i) => {
      const c = cars[i];
      c.s = f.at * c.path.length;
      c.v = 0;
      c.on = true;
      c.blocker = -1;
      pathAt(c.path, c.s, spotAt);
      c.x = spotAt.x;
      c.z = spotAt.z;
      c.yaw = spotAt.yaw;
    });
    // The bus starts round the far side, a little under a minute from the stop.
    busCar.s = (busStopS + paths.bus.length * 0.25) % paths.bus.length;
    busCar.v = 0;
    busCar.hold = false;
    busCar.stopAt = -1;
    pathAt(paths.bus, busCar.s, spotAt);
    busCar.x = spotAt.x;
    busCar.z = spotAt.z;
    busCar.yaw = spotAt.yaw;
    bus.state = 'driving';
    bus.stopping = false;
    bus.wait = 0;
    bus.lastStop = -999;
    busVeh.door = 0;
    blockT.fill(0);
    told.fill(0);
    for (const v of vehicles) {
      v.window = 0;
      v.windowT = 0;
      v.dirty = true;
    }
    wanted = carsWanted(Number.isFinite(minutes) ? minutes : 9 * 60, FLEET.length);
    // At the start of a day nobody is looking yet: put the right number out at once.
    for (let r = 0; r < NIGHT_ORDER.length; r++) cars[NIGHT_ORDER[r]].on = r >= FLEET.length - wanted;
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
    meshes,
    get memory() {
      return memory;
    },
  };
}

const AXIS_X = new THREE.Vector3(1, 0, 0);
