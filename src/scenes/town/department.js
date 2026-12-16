import * as THREE from 'three';
import { LOTS } from './townPlan.js';
import { tint } from './townKit.js';
import { PEOPLE } from '../props/people.js';
import { makeCanvas, toTexture, FONT, fitFont } from '../props/cityKit.js';
import { SIGNS, SPEAKER, LABELS, LINES } from '../../data/town/department.js';

// The Department of Works, north of Upper Road: a new, quiet, very clean office block of three floors.
// Only the ground floor can be entered. By day the lobby is open (reception, forms, a waiting room
// with ticket numbers, a pneumatic post); a clerk stops anybody at the inner door. After nine at night
// the side door on the west is propped open with a tin, and only the night clerk is in: a desk with a
// telephone, tea on the hour. Behind the inner door: the drawers of old trials, a desk with a blotter,
// a chart on the wall, and the model room.
//
//   building x -18..18, z -172 (front, south) .. -194        lobby z -172..-180 (waiting room on its west)
//   hall x -18..6, z -180..-194 (side door at z -187.6)      model room x 6..18, z -180..-194

const L = LOTS.department; // x -27.5..27.5, z -164.5..-203
const B = { x0: -18, x1: 18, zf: -172, zb: -194, h: 4.2, t: 0.25 };
const PART = -180; // the wall between the lobby and the back
const MODEL_X = 6; // the wall of the model room
const INNER = { x: 3.2, w: 1.2 }; // the inner door, in the partition
const SIDE = { z: -187.6, w: 1.2 }; // the side door, in the west wall
const MODEL_DOOR = { z: -187.5, w: 1.4 };
const KITCHEN = { x0: -18, x1: -14.2, z0: -190.6, door: -15.6 }; // a closed kitchen in the north-west corner
const DAY = [8 * 60, 18 * 60]; // the front doors are open
const SIDE_OPEN = [21 * 60, 6 * 60]; // the side door is propped open (over midnight)
const NIGHT = [20 * 60, 6 * 60 + 30]; // the night clerk is in
const DESK = { x: -4, z: -186.2, yaw: Math.PI }; // the night clerk, facing the inner door
const COUNTER = { x: -1, z: -179.45, yaw: Math.PI }; // the day clerk, behind the counter
const TEA = { x: KITCHEN.door, z: KITCHEN.z0 + 0.45 };
const over = (m, [a, b]) => (a < b ? m >= a && m < b : m >= a || m < b);

export function buildDepartment(kit, { io, tools: T }) {
  const P = kit.part('department');
  const st = { lines: {}, cards: 0, seenOnce: false, seenT: 0, day: 1, frontOpen: true, sideOpen: true };
  const next = (key, list) => {
    const n = st.lines[key] || 0;
    st.lines[key] = n + 1;
    return list[n % list.length];
  };
  const say = (text, who = '') => text && io.say?.(text, who);
  const minutes = () => (io.minutes ? io.minutes() : 600);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const spots = [];
  const spot = (id, pos, label, use, extra = {}) => spots.push({ id: `department:${id}`, pos, radius: 2.4, minDot: 0.75, label, use, ...extra });
  const WALL = '#eeede8';
  const IN = '#f1f0ec';

  // --- Ground: a clean forecourt, a path round the building, railings at the edges --------------------
  P.paving(L.x0, L.x1, B.zf, L.z0);
  T.flat(P, 'concrete', '#cfcdc6', L.x0, L.x1, L.z1, B.zf, 0.003);
  T.flat(P, 'grass', '#86a077', B.x1 + 1.2, L.x1 - 0.8, B.zb + 1, B.zf - 1.5, 0.006); // a strip of lawn on the east, cut very short
  P.walk(L.x0, L.x1, B.zf - 0.2, L.z0 + 1); // the forecourt
  P.walk(L.x0, B.x0, L.z1, B.zf); // the west side, to the side door
  P.walk(B.x0, L.x1, L.z1, B.zb); // behind
  P.walk(B.x1, L.x1, B.zb, B.zf); // the east side
  const rail = { kind: 'rail', h: 1.1, colour: '#5b6166' };
  T.fence(P, L.x0 + 0.2, L.z0 - 0.3, L.x0 + 0.2, L.z1 + 0.2, rail);
  T.fence(P, L.x1 - 0.2, L.z0 - 0.3, L.x1 - 0.2, L.z1 + 0.2, rail);
  T.fence(P, L.x0 + 0.2, L.z1 + 0.2, L.x1 - 0.2, L.z1 + 0.2, rail);
  // Identical planters with white flowers, and bollards.
  for (let i = 0; i < 6; i++) {
    const x = -16.5 + i * 6.6;
    if (Math.abs(x) < 3) continue;
    T.planter(P, null, x, -168.2, { w: 1.6, d: 0.6, h: 0.55, colour: '#d9d7d0', colours: ['#f4f2ec'], n: 16 });
  }
  for (const x of [-2.4, 2.4]) T.bollard(P, null, x, -166.2, { colour: '#d9d7d0' });
  // The name, on a stone by the pavement.
  T.box(P, 'stone', '#d9d6ce', 3.4, 0.95, 0.5, -10, 0.475, -165.6);
  P.solid(-11.7, -8.3, -165.85, -165.35);
  T.signBoard(P, kit.frame(-10, -165.35, 0), SIGNS.plinth, { x: 0, y: 0.55, w: 3.0, h: 0.62, bg: '#d9d6ce', fg: '#3a3d40', border: false, z: 0.02 });
  spot('plinth', V(-10, 0.6, -165.2), LABELS.plinth, () => say(next('plinth', LINES.plinth)));

  // Behind and beside: bins, a humming box, a row of young trees all the same height, a bench on the lawn.
  for (let i = 0; i < 4; i++) T.bin(P, null, 8 + i * 0.7, B.zb - 0.6, { colour: '#7d8286' });
  T.box(P, 'metal', '#b9bcbf', 2.2, 1.4, 1.1, -6, 0.7, B.zb - 1.0);
  for (let i = 0; i < 6; i++) T.box(P, 'metal', '#8f9498', 1.9, 0.03, 0.02, -6, 0.3 + i * 0.18, B.zb - 1.56);
  P.solid(-7.1, -4.9, B.zb - 1.55, B.zb - 0.45);
  for (let i = 0; i < 5; i++) T.tree(P, 23.5, -170 - i * 5.5, { kind: 'round', h: 6.5, seed: 3 });
  P.bench(25.5, -183, -Math.PI / 2);

  // --- The building: ground floor walls by hand, two floors above it --------------------------------
  const front = kit.frame(0, B.zf, 0);
  const panes = [[-16.6, -12.4], [-11.6, -7.4], [-6.6, -2.4], [2.4, 6.6], [7.4, 11.6], [12.4, 16.6]];
  const holes = [{ x0: -1.3, x1: 1.3, y0: 0, y1: 2.7 }, ...panes.map(([a, b]) => ({ x0: a, x1: b, y0: 0.5, y1: 3.5 }))];
  T.holedWall(P, front, { x0: B.x0, x1: B.x1, y0: 0, y1: B.h, holes, kind: 'stone', colour: WALL, reveal: B.t });
  T.holedWall(P, front, { x0: B.x0 + B.t, x1: B.x1 - B.t, y0: 0, y1: B.h, z: -B.t, holes, kind: 'lit', colour: IN, reveal: 0, back: true });
  for (const [a, b] of panes) {
    for (const x of [a + 0.03, (a + b) / 2, b - 0.03]) T.box(P, 'metal', '#5b6166', 0.06, 3.0, 0.08, x, 2.0, -0.12, front);
    for (const y of [0.53, 2.6, 3.47]) T.box(P, 'metal', '#5b6166', b - a, 0.06, 0.08, (a + b) / 2, y, -0.12, front);
    T.box(P, 'stone', '#d9d6ce', b - a + 0.1, 0.06, 0.2, (a + b) / 2, 0.47, 0, front);
  }
  P.solid(B.x0, -1.3, B.zf - B.t, B.zf + 0.1);
  P.solid(1.3, B.x1, B.zf - B.t, B.zf + 0.1);
  // A canopy over the door with the name on it.
  T.box(P, 'stone', '#e3e1db', 6, 0.22, 2.2, 0, 3.2, B.zf + 1.0);
  T.signBoard(P, kit.frame(0, B.zf, 0), SIGNS.name, { x: 0, y: 3.86, w: 7.5, h: 0.5, bg: '#eeede8', fg: '#2a2c30', border: false, z: 0.03 });
  T.signBoard(P, kit.frame(2.2, B.zf, 0), SIGNS.hours, { x: 0, y: 1.5, w: 0.6, h: 0.3, bg: '#f4f3ee', fg: '#2a2c30', z: 0.02 });
  // West wall with the side door, east wall, back wall.
  const west = kit.frame(B.x0, (B.zf + B.zb) / 2, -Math.PI / 2); // local x = world z + 183
  const sideX = SIDE.z - (B.zf + B.zb) / 2;
  const sideHole = [{ x0: sideX - SIDE.w / 2, x1: sideX + SIDE.w / 2, y0: 0, y1: 2.2 }];
  const halfD = (B.zf - B.zb) / 2;
  T.holedWall(P, west, { x0: -halfD, x1: halfD, y0: 0, y1: B.h, holes: sideHole, kind: 'stone', colour: WALL, reveal: B.t });
  T.holedWall(P, west, { x0: -halfD + B.t, x1: halfD - B.t, y0: 0, y1: B.h, z: -B.t, holes: sideHole, kind: 'lit', colour: IN, reveal: 0, back: true });
  P.solid(B.x0, B.x0 + B.t, B.zb, SIDE.z - SIDE.w / 2);
  P.solid(B.x0, B.x0 + B.t, SIDE.z + SIDE.w / 2, B.zf);
  P.walk(B.x0 - 0.8, B.x0 + B.t + 0.6, SIDE.z - SIDE.w / 2, SIDE.z + SIDE.w / 2);
  T.box(P, 'stone', '#c9c6be', 1.4, 0.1, 0.9, B.x0 - 0.45, 0.05, SIDE.z); // the step
  T.wallLamp(P, kit.frame(B.x0, SIDE.z - 1.2, -Math.PI / 2), { y: 2.5 });
  const east = kit.frame(B.x1, (B.zf + B.zb) / 2, Math.PI / 2);
  T.holedWall(P, east, { x0: -halfD, x1: halfD, y0: 0, y1: B.h, kind: 'stone', colour: WALL, reveal: 0 });
  T.holedWall(P, east, { x0: -halfD + B.t, x1: halfD - B.t, y0: 0, y1: B.h, z: -B.t, kind: 'lit', colour: IN, reveal: 0, back: true });
  P.solid(B.x1 - B.t, B.x1, B.zb, B.zf);
  const back = kit.frame(0, B.zb, Math.PI);
  T.holedWall(P, back, { x0: B.x0, x1: B.x1, y0: 0, y1: B.h, kind: 'stone', colour: WALL, reveal: 0 });
  T.holedWall(P, back, { x0: B.x0 + B.t, x1: B.x1 - B.t, y0: 0, y1: B.h, z: -B.t, kind: 'lit', colour: IN, reveal: 0, back: true });
  P.solid(B.x0, B.x1, B.zb, B.zb + B.t);
  T.box(P, 'stone', '#c9c6be', B.x1 - B.x0 + 0.1, 0.3, 0.06, 0, 0.15, B.zb - 0.04);
  (kit.rooms || (kit.rooms = [])).push({ minX: B.x0, maxX: B.x1, minZ: B.zb, maxZ: B.zf }); // you can go in: on the map, and not in the way of the eye
  // Two floors above, that nobody goes up to. One window is lit at night.
  T.storeys(P, kit.frame(0, B.zf, 0), {
    w: B.x1 - B.x0, d: B.zf - B.zb, floors: 2, floorH: 3.4, y0: B.h, wall: WALL, kind: 'stone', trim: '#cfcdc6', cols: 12, win: [1.6, 1.8], curtain: '#dcdad4', closed: true,
    roof: 'flat', roofColour: '#b8bbbe', band: '#d9d6ce', back: false, litUp: (f, i) => f === 0 && i === 9,
  });

  // --- Inside: floors, ceiling, lights, the partitions ---------------------------------------------
  T.flat(P, 'stone', '#e4e2dc', B.x0, B.x1, PART, B.zf, 0.012); // the lobby: polished stone
  T.flat(P, 'cloth', '#b9b6ae', B.x0, MODEL_X, B.zb, PART, 0.012); // the hall: carpet
  T.flat(P, 'stone', '#dedcd6', MODEL_X, B.x1, B.zb, PART, 0.012);
  T.put(P, 'lit', '#f4f3ef', new THREE.PlaneGeometry(B.x1 - B.x0, B.zf - B.zb).rotateX(Math.PI / 2).translate(0, B.h - 0.01, (B.zf + B.zb) / 2));
  for (let i = 0; i < 6; i++) {
    for (const z of [-174.5, -177.5, -183, -187.5, -192]) {
      const x = -15 + i * 6;
      if (z < PART && x > MODEL_X) continue; // the model room has its own light
      T.put(P, 'glow', '#f6f3ea', new THREE.PlaneGeometry(1.6, 0.5).rotateX(Math.PI / 2).translate(x, B.h - 0.03, z));
    }
  }
  const part = kit.frame(0, PART + 0.1, 0); // the partition's south face at z -179.9
  const innerHole = [{ x0: INNER.x - INNER.w / 2, x1: INNER.x + INNER.w / 2, y0: 0, y1: 2.2 }];
  T.holedWall(P, part, { x0: B.x0 + B.t, x1: B.x1 - B.t, y0: 0, y1: B.h, holes: innerHole, kind: 'lit', colour: '#e9e7e1', reveal: 0.2 });
  T.holedWall(P, part, { x0: B.x0 + B.t, x1: B.x1 - B.t, y0: 0, y1: B.h, z: -0.2, holes: innerHole, kind: 'lit', colour: IN, reveal: 0, back: true });
  P.solid(B.x0, INNER.x - INNER.w / 2, PART - 0.1, PART + 0.1);
  P.solid(INNER.x + INNER.w / 2, B.x1, PART - 0.1, PART + 0.1);
  // The inner door: always shut, a little window in it.
  T.box(P, 'wood', '#c9c4b8', INNER.w, 2.2, 0.05, INNER.x, 1.1, PART + 0.0);
  T.box(P, 'plain', '#3d4a52', 0.3, 0.5, 0.06, INNER.x, 1.6, PART);
  T.box(P, 'metal', '#9da3a6', 0.14, 0.03, 0.1, INNER.x + 0.42, 1.0, PART);
  P.solid(INNER.x - INNER.w / 2, INNER.x + INNER.w / 2, PART - 0.1, PART + 0.1);
  T.signBoard(P, part, SIGNS.staff, { x: INNER.x, y: 2.45, w: 0.8, h: 0.18, bg: '#2a2c30', fg: '#f4f3ee', z: 0.02 });
  // The model room's wall, with a wide doorway.
  const mw = kit.frame(MODEL_X, (PART + B.zb) / 2, Math.PI / 2); // local x = -(z + 187)
  const mHole = [{ x0: -(MODEL_DOOR.z + 187) - MODEL_DOOR.w / 2, x1: -(MODEL_DOOR.z + 187) + MODEL_DOOR.w / 2, y0: 0, y1: 2.3 }];
  T.holedWall(P, mw, { x0: -7 + 0.1, x1: 7 - B.t, y0: 0, y1: B.h, holes: mHole, kind: 'lit', colour: IN, reveal: 0.15 });
  T.holedWall(P, mw, { x0: -7 + 0.1, x1: 7 - B.t, y0: 0, y1: B.h, z: -0.15, holes: mHole, kind: 'lit', colour: '#f6f5f1', reveal: 0, back: true });
  P.solid(MODEL_X - 0.15, MODEL_X, B.zb, MODEL_DOOR.z - MODEL_DOOR.w / 2);
  P.solid(MODEL_X - 0.15, MODEL_X, MODEL_DOOR.z + MODEL_DOOR.w / 2, PART);
  // The kitchen in the corner: shut away, a dark doorway the clerk goes through.
  T.box(P, 'lit', IN, KITCHEN.x1 - KITCHEN.x0, B.h, 0.15, (KITCHEN.x0 + KITCHEN.x1) / 2, B.h / 2, KITCHEN.z0 + 0.075);
  T.box(P, 'lit', IN, 0.15, B.h, KITCHEN.z0 - B.zb, KITCHEN.x1 - 0.075, B.h / 2, (KITCHEN.z0 + B.zb) / 2);
  P.plane('void', 0.9, 2.1, KITCHEN.door, 1.05, KITCHEN.z0 + 0.16);
  T.box(P, 'wood', '#c9c4b8', 1.1, 0.1, 0.18, KITCHEN.door, 2.15, KITCHEN.z0 + 0.08);
  P.solid(KITCHEN.x0, KITCHEN.x1, B.zb, KITCHEN.z0 + 0.15);
  T.footprint(P, null, KITCHEN.x0, KITCHEN.x1, B.zb, KITCHEN.z0);
  // Where the player may walk inside.
  P.walk(-1.3, 1.3, B.zf - 0.6, B.zf + 0.6);
  P.walk(B.x0 + B.t, B.x1 - B.t, PART + 0.1, B.zf - B.t);
  P.walk(B.x0 + B.t, MODEL_X - 0.15, B.zb + B.t, PART - 0.1);
  P.walk(MODEL_X, B.x1 - B.t, B.zb + B.t, PART - 0.1);
  P.walk(MODEL_X - 0.4, MODEL_X + 0.4, MODEL_DOOR.z - MODEL_DOOR.w / 2, MODEL_DOOR.z + MODEL_DOOR.w / 2);

  // --- The lobby: reception, forms, a waiting room with numbers, the tube --------------------------
  T.counter(P, null, -3, 1, -178.4, { d: 0.6, h: 1.05, colour: '#d9d6ce', top: '#f2f1ec' });
  T.box(P, 'plain', '#f4f2ec', 0.3, 0.04, 0.4, -2.2, 1.08, -178.7); // forms
  T.box(P, 'plain', '#e9e4d8', 0.3, 0.04, 0.4, -1.8, 1.08, -178.7);
  T.box(P, 'metal', '#2a2c30', 0.08, 0.1, 0.08, -0.5, 1.1, -178.7); // the stamp
  T.bar(P, 'metal', '#9da3a6', 0.004, [-1.1, 1.06, -178.5], [-1.3, 1.08, -178.8]); // the pen on its chain
  T.signBoard(P, part, SIGNS.reception, { x: -1, y: 2.6, w: 1.6, h: 0.28, bg: '#f4f3ee', fg: '#2a2c30', border: false, z: 0.02 });
  // The waiting room: rows of joined seats facing the number board.
  for (const z of [-176.2, -174.6]) {
    for (let k = 0; k < 9; k++) T.chair(P, null, -16.6 + k * 0.62, z, { colour: '#8f9498', turn: Math.PI, hard: false });
    T.box(P, 'metal', '#5b6166', 5.6, 0.05, 0.08, -14.1, 0.25, z);
    P.solid(-16.82, -11.4, z - 0.22, z + 0.22);
  }
  const serving = T.text(SIGNS.serving, { w: 256, h: 128, bg: '#1d2024', fg: '#e8622a', border: false });
  T.box(P, 'metal', '#2a2c30', 1.32, 0.7, 0.08, -14.1, 2.7, PART + 0.14);
  P.sign(serving, 1.2, 0.6, -14.1, 2.7, PART + 0.185, 0, { basic: true });
  // The ticket machine by the door.
  T.box(P, 'metal', '#c9cdd0', 0.4, 1.2, 0.35, -5, 0.6, -173.2);
  T.box(P, 'plain', '#a63a2c', 0.18, 0.05, 0.05, -5, 1.05, -173.0);
  P.solid(-5.2, -4.8, -173.375, -173.025);
  spot('ticket', V(-5, 1.1, -173.0), LABELS.ticket, () => {
    io.sound?.click?.();
    say(next('ticket', LINES.ticket));
  });
  // The pneumatic post on the east wall: a brass tube from floor to ceiling.
  T.rod(P, 'metal', '#b08d4a', 0.12, B.h, B.x1 - B.t - 0.18, B.h / 2, -176, null, 12);
  T.box(P, 'metal', '#8a6a42', 0.3, 0.45, 0.3, B.x1 - B.t - 0.2, 1.2, -176);
  T.box(P, 'plain', '#1d2024', 0.02, 0.2, 0.18, B.x1 - B.t - 0.36, 1.25, -176);
  P.solid(B.x1 - B.t - 0.35, B.x1 - B.t, -176.17, -175.83);
  T.signBoard(P, east, SIGNS.post, { x: 7, y: 1.85, w: 0.7, h: 0.14, bg: '#f4f3ee', fg: '#2a2c30', z: -B.t + 0.02 });
  const POST_TAKES = ['paperCup', 'newspaper', 'parcel', 'bun', 'apple', 'chalk', 'pencil', 'soap', 'matches', 'seeds'];
  spot('post', V(B.x1 - B.t - 0.36, 1.25, -176), LABELS.post, () => {
    const id = POST_TAKES.find((k) => io.bag?.has?.(k));
    if (id && io.bag.take(id)) {
      io.sound?.hiss?.();
      say(next('post', LINES.post));
      return;
    }
    say(next('postNothing', LINES.postNothing));
  });
  // Plastic plants and a long bench on the east.
  for (const [x, z] of [[-17.3, -172.9], [17.3, -172.9], [-6.8, -179.4], [8, -179.4]]) {
    T.rod(P, 'plain', '#f2f1ec', 0.25, 0.5, x, 0.25, z, null, 10, 0.2);
    for (let k = 0; k < 5; k++) T.put(P, 'leaf', '#5f8251', new THREE.IcosahedronGeometry(0.26, 0).translate(x + Math.cos(k * 1.3) * 0.15, 0.75 + k * 0.13, z + Math.sin(k * 1.3) * 0.15));
    P.solid(x - 0.33, x + 0.33, z - 0.33, z + 0.33);
  }
  spot('plant', V(8, 1.0, -179.2), LABELS.plant, () => say(next('plant', LINES.plant)));
  for (const x of [11, 13.4]) P.bench(x, -179.2, 0);

  // --- The hall behind: the night desk, the drawers, the memo desk, the chart --------------------------
  T.table(P, null, DESK.x, -185.5, { w: 1.6, d: 0.8, colour: '#d9d6ce' });
  T.chair(P, null, DESK.x - 1.0, -186.3, { turn: 0.6, colour: '#5b6166' });
  T.box(P, 'plain', '#1d2024', 0.24, 0.08, 0.2, DESK.x - 0.5, 0.8, -185.3); // the telephone
  T.box(P, 'plain', '#1d2024', 0.26, 0.05, 0.06, DESK.x - 0.5, 0.87, -185.36);
  T.box(P, 'plain', '#f4f2ec', 0.3, 0.01, 0.4, DESK.x + 0.2, 0.775, -185.4); // the log
  T.rod(P, 'plain', '#e9e4d8', 0.04, 0.1, DESK.x + 0.6, 0.82, -185.2, null, 8); // a mug
  T.put(P, 'glow', '#f6e3b4', new THREE.ConeGeometry(0.14, 0.18, 10, 1, true).translate(DESK.x + 0.55, 1.15, -185.75)); // a desk lamp
  T.rod(P, 'metal', '#2a2c30', 0.015, 0.35, DESK.x + 0.55, 0.95, -185.75);
  spot('phone', V(DESK.x - 0.5, 0.85, -185.3), LABELS.phone, () => {
    io.number?.('8181');
    say(next('phone', LINES.phone));
  });
  // The drawers: a wall of filing cabinets on the north.
  for (let i = 0; i < 8; i++) {
    const x = -12.6 + i * 1.0;
    T.box(P, 'metal', '#c9cdd0', 0.96, 1.35, 0.62, x, 0.675, B.zb + B.t + 0.31);
    for (let k = 0; k < 4; k++) {
      T.box(P, 'metal', '#dfe2e4', 0.86, 0.28, 0.02, x, 0.2 + k * 0.32, B.zb + B.t + 0.63);
      T.box(P, 'metal', '#6f7579', 0.16, 0.03, 0.03, x, 0.27 + k * 0.32, B.zb + B.t + 0.65);
      T.box(P, 'plain', '#f4f2ec', 0.1, 0.05, 0.01, x, 0.31 + k * 0.32, B.zb + B.t + 0.645);
    }
  }
  T.box(P, 'metal', '#dfe2e4', 0.86, 0.28, 0.6, -8.6, 1.16, B.zb + B.t + 0.75); // one drawer left open
  P.solid(-13.1, -5.1, B.zb + B.t, B.zb + B.t + 0.66);
  P.solid(-9.05, -8.15, B.zb + B.t + 0.66, B.zb + B.t + 1.05); // the open drawer
  spot('drawers', V(-8.6, 1.3, B.zb + B.t + 0.9), LABELS.drawers, () => {
    io.sound?.paper?.();
    const n = st.cards++;
    if (n < LINES.cards.length) {
      const c = LINES.cards[n];
      io.read?.({ kind: 'old', title: c.title, lines: c.lines });
      if (n >= 2) io.clue?.('colour.files');
    } else {
      io.clue?.('colour.files');
      say(LINES.cardsDone[(n - LINES.cards.length) % LINES.cardsDone.length]);
      if (n >= LINES.cards.length + LINES.cardsDone.length) st.cards = 0;
    }
  });
  spot('bottom', V(-5.6, 0.25, B.zb + B.t + 0.7), LABELS.bottom, () => {
    io.sound?.paper?.();
    const c = next('bottom', LINES.bottom);
    io.read?.({ kind: 'old', title: c.title, lines: c.lines });
  }, { low: true, radius: 2.0 });
  // Desks in rows, all alike, each with a typewriter under a cover and a chair pushed in.
  for (const z of [-182.6, -190.4, -192.6]) {
    for (const x of [-0.6, 2.4]) {
      T.table(P, null, x, z, { w: 1.4, d: 0.7, colour: '#d9d6ce' });
      T.box(P, 'cloth', '#5b6166', 0.45, 0.16, 0.35, x, 0.83, z);
      T.chair(P, null, x, z - 0.55, { turn: 0, colour: '#5b6166' });
    }
  }
  // A clock over the drawers, and a water cooler.
  T.rod(P, 'plain', '#f4f2ec', 0.25, 0.04, -8.6, 2.6, B.zb + B.t + 0.02, null, 20);
  T.put(P, 'plain', '#2a2c30', new THREE.PlaneGeometry(0.02, 0.18).translate(-8.6, 2.66, B.zb + B.t + 0.045));
  T.put(P, 'plain', '#2a2c30', new THREE.PlaneGeometry(0.14, 0.02).translate(-8.55, 2.6, B.zb + B.t + 0.045));
  T.box(P, 'plain', '#e9e7e1', 0.36, 1.0, 0.36, -13.6, 0.5, B.zb + B.t + 0.3);
  T.rod(P, 'plain', '#9fc3d6', 0.15, 0.42, -13.6, 1.22, B.zb + B.t + 0.3, null, 12);
  P.solid(-13.8, -13.4, B.zb + B.t + 0.1, B.zb + B.t + 0.5);
  // The memo desk, with its blotter.
  T.table(P, null, -13, -184, { w: 1.8, d: 0.9, colour: '#8f7a5e' });
  T.chair(P, null, -13, -184.75, { turn: 0, colour: '#6b5a48' });
  T.box(P, 'plain', '#2f4d45', 0.9, 0.012, 0.55, -13, 0.78, -184);
  T.box(P, 'plain', '#f4f2ec', 0.2, 0.01, 0.28, -12.4, 0.79, -183.8);
  spot('blotter', V(-13, 0.8, -184), LABELS.blotter, () => {
    io.sound?.paper?.();
    say(next('blotter', LINES.blotterSay));
    io.read?.({ kind: 'paper', title: LINES.memo.title, lines: LINES.memo.lines });
    io.clue?.('colour.memo');
  });
  // A coat stand with a long grey coat on it.
  T.rod(P, 'metal', '#2a2c30', 0.025, 1.8, -16.8, 0.9, -181, null, 6);
  T.put(P, 'cloth', '#7c7f82', new THREE.CylinderGeometry(0.16, 0.26, 1.15, 8).translate(-16.8, 1.15, -181.1));
  P.solid(-17.1, -16.5, -181.4, -180.8);
  // The chart: sixty days, a flat line; a yellow sheet pinned beside it.
  const chartTex = toTexture(chartCanvas(SIGNS.chartTitle));
  T.box(P, 'wood', '#2a2c30', 4.6, 1.8, 0.04, -12, 1.8, PART - 0.12);
  P.sign(chartTex, 4.5, 1.7, -12, 1.8, PART - 0.145, Math.PI);
  T.box(P, 'plain', '#e8c547', 0.3, 0.42, 0.01, -9.35, 1.7, PART - 0.135);
  T.box(P, 'plain', '#2a2c30', 0.2, 0.015, 0.012, -9.35, 1.83, PART - 0.14);
  T.box(P, 'plain', '#2a2c30', 0.16, 0.015, 0.012, -9.35, 1.78, PART - 0.14);
  T.box(P, 'plain', '#7f7f7f', 0.12, 0.01, 0.012, -9.35, 1.6, PART - 0.14);
  spot('chart', V(-10.5, 1.7, PART - 0.2), LABELS.chart, () => {
    if (!st.lines.chart) io.read?.({ kind: 'paper', title: LINES.chart.title, lines: LINES.chart.lines });
    else say(next('chartAgain', LINES.chartAgain));
    st.lines.chart = (st.lines.chart || 0) + 1;
    io.clue?.('one.sheet');
  }, { radius: 3 });

  // --- The model room ----------------------------------------------------------------------------------
  const MT = { x0: 8, x1: 16, z0: -188.7, z1: -185.3, h: 0.9 };
  T.box(P, 'wood', '#b59a74', MT.x1 - MT.x0, 0.1, MT.z1 - MT.z0, (MT.x0 + MT.x1) / 2, MT.h - 0.05, (MT.z0 + MT.z1) / 2);
  T.box(P, 'lit', '#f6f5f1', MT.x1 - MT.x0 - 0.12, 0.02, MT.z1 - MT.z0 - 0.12, (MT.x0 + MT.x1) / 2, MT.h + 0.01, (MT.z0 + MT.z1) / 2);
  for (const [x, z] of [[MT.x0 + 0.1, MT.z0 + 0.1], [MT.x1 - 0.1, MT.z0 + 0.1], [MT.x0 + 0.1, MT.z1 - 0.1], [MT.x1 - 0.1, MT.z1 - 0.1]]) T.box(P, 'wood', '#6b5a48', 0.1, MT.h - 0.1, 0.1, x, (MT.h - 0.1) / 2, z);
  T.box(P, 'lit', '#e9e7e1', MT.x1 - MT.x0 - 0.1, 0.5, MT.z1 - MT.z0 - 0.3, (MT.x0 + MT.x1) / 2, 0.45, (MT.z0 + MT.z1) / 2);
  P.solid(MT.x0, MT.x1, MT.z0, MT.z1);
  buildModel(T, P, MT);
  T.put(P, 'glow', '#fbf8ef', new THREE.PlaneGeometry(MT.x1 - MT.x0, MT.z1 - MT.z0).rotateX(Math.PI / 2).translate((MT.x0 + MT.x1) / 2, B.h - 0.03, (MT.z0 + MT.z1) / 2));
  // The pencil on the frame, and drawings on the walls.
  T.box(P, 'plain', '#6b6b6b', 0.5, 0.012, 0.004, 9.0, MT.h - 0.03, MT.z1 + 0.003);
  T.box(P, 'plain', '#6b6b6b', 0.35, 0.012, 0.004, 8.93, MT.h - 0.06, MT.z1 + 0.003);
  for (let i = 0; i < 4; i++) {
    T.box(P, 'wood', '#2a2c30', 1.5, 1.0, 0.03, 8 + i * 2.8, 1.9, B.zb + B.t + 0.02);
    T.box(P, 'plain', '#f4f2ec', 1.4, 0.9, 0.01, 8 + i * 2.8, 1.9, B.zb + B.t + 0.04);
    T.box(P, 'plain', '#9aa0a4', 1.2, 0.02, 0.012, 8 + i * 2.8, 1.9, B.zb + B.t + 0.05); // one street, drawn
  }
  T.signBoard(P, kit.frame(B.x1 - B.t, -187, -Math.PI / 2), SIGNS.model, { x: 0, y: 2.0, w: 1.6, h: 0.22, bg: '#f4f3ee', fg: '#2a2c30', border: false, z: 0.02 });
  spot('model', V(12, 1.0, -187), LABELS.model, () => {
    say(next('model', LINES.model));
    io.clue?.('same.model');
    io.noticed?.('department:model');
  }, { radius: 3.2, minDot: 0.6 });
  spot('little', V(LOOKER.x, MT.h + 0.04, LOOKER.z), LABELS.little, () => say(next('little', LINES.little)), { low: true, radius: 2.4 });
  spot('margin', V(9.0, MT.h - 0.04, MT.z1 + 0.02), LABELS.margin, () => {
    io.read?.({ kind: 'note', title: LINES.margin.title, lines: LINES.margin.lines });
    io.clue?.('same.margin');
  }, { radius: 1.8 });

  // --- Doors that open and shut with the clock ------------------------------------------------------
  const doorMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const frontDoors = new THREE.Group();
  {
    const g = [new THREE.BoxGeometry(1.28, 2.68, 0.05).translate(-0.65, 1.34, 0), new THREE.BoxGeometry(1.28, 2.68, 0.05).translate(0.65, 1.34, 0)].map((q) => tint(q.toNonIndexed(), '#3d4a52'));
    const bars = [new THREE.BoxGeometry(0.4, 0.04, 0.08).translate(-0.2, 1.1, 0), new THREE.BoxGeometry(0.4, 0.04, 0.08).translate(0.2, 1.1, 0)].map((q) => tint(q.toNonIndexed(), '#c9cdd0'));
    const m = new THREE.Mesh(mergeAll([...g, ...bars]), doorMat);
    m.name = 'department:frontDoors';
    m.position.set(0, 0, B.zf - 0.12);
    frontDoors.add(m);
  }
  P.solid(-1.3, 1.3, B.zf - 0.2, B.zf - 0.04);
  const frontBox = P.colliders[P.colliders.length - 1];
  const sideDoor = new THREE.Group();
  const shutLeaf = new THREE.Mesh(tint(new THREE.BoxGeometry(0.05, 2.18, SIDE.w - 0.04).translate(0, 1.09, 0).toNonIndexed(), '#9aa0a4'), doorMat);
  shutLeaf.name = 'department:sideShut';
  shutLeaf.position.set(B.x0 + 0.1, 0, SIDE.z);
  const openLeaf = new THREE.Mesh(mergeAll([
    tint(new THREE.BoxGeometry(SIDE.w - 0.04, 2.18, 0.05).translate(-(SIDE.w - 0.04) / 2, 1.09, 0).toNonIndexed(), '#9aa0a4'),
    tint(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 12).translate(-0.85, 0.15, 0.12).toNonIndexed(), '#b3332b'),
    tint(new THREE.CylinderGeometry(0.122, 0.122, 0.02, 12).translate(-0.85, 0.31, 0.12).toNonIndexed(), '#9da3a6'),
  ]), doorMat);
  openLeaf.name = 'department:sideOpen';
  openLeaf.position.set(B.x0, 0, SIDE.z - SIDE.w / 2); // hinged on the north side, swung out to the west
  openLeaf.rotation.y = -Math.PI / 2 + 0.35;
  sideDoor.add(shutLeaf, openLeaf);
  P.solid(B.x0, B.x0 + B.t, SIDE.z - SIDE.w / 2, SIDE.z + SIDE.w / 2);
  const sideBox = P.colliders[P.colliders.length - 1];
  const frontRect = { ...frontBox };
  const sideRect = { ...sideBox };
  const away = { minX: 1e6, maxX: 1e6, minZ: 1e6, maxZ: 1e6 };
  const setDoors = (m) => {
    st.frontOpen = over(m, DAY);
    st.sideOpen = over(m, SIDE_OPEN);
    frontDoors.visible = !st.frontOpen;
    Object.assign(frontBox, st.frontOpen ? away : frontRect);
    shutLeaf.visible = !st.sideOpen;
    openLeaf.visible = st.sideOpen;
    Object.assign(sideBox, st.sideOpen ? away : sideRect);
  };
  // Open while the city is built and checked; the clock shuts them.
  st.frontOpen = st.sideOpen = true;
  frontDoors.visible = shutLeaf.visible = false;
  Object.assign(frontBox, away);
  Object.assign(sideBox, away);

  // Door spots: the inner door, the side door from both sides, the front door from inside.
  const dayClerkIn = (m = minutes()) => over(m, DAY);
  spot('inner', V(INNER.x, 1.4, PART + 0.2), () => (dayClerkIn() ? LABELS.inner : LABELS.innerNight), () => {
    if (dayClerkIn()) say(next('inner', LINES.inner), SPEAKER.clerk);
    else {
      io.sound?.rattle?.();
      say(next('innerNight', LINES.innerNight));
    }
  });
  spot('innerBack', V(INNER.x, 1.4, PART - 0.2), LABELS.innerNight, () => {
    io.sound?.rattle?.();
    say(next('innerNight', LINES.innerNight));
  });
  spot('side', V(B.x0 - 0.1, 1.3, SIDE.z), () => (st.sideOpen ? '' : LABELS.side), () => {
    io.sound?.rattle?.();
    say(next('side', LINES.side));
  });
  spot('sideOut', V(B.x0 + 0.4, 1.3, SIDE.z), () => (st.sideOpen ? '' : LABELS.leave), () => {
    io.sound?.doorShut?.();
    io.place?.({ x: B.x0 - 1.2, z: SIDE.z, yaw: Math.PI / 2 });
  });
  spot('frontOut', V(0, 1.3, B.zf - 0.5), () => (st.frontOpen ? '' : LABELS.leave), () => {
    io.sound?.doorShut?.();
    io.place?.({ x: 0, z: B.zf + 1.5, yaw: Math.PI });
  });
  spot('tin', V(B.x0 - 0.75, 0.35, SIDE.z - 1.45), () => (st.sideOpen ? LABELS.tin : ''), () => say(next('tin', LINES.tin)), { low: true, radius: 2.2 });

  // Forms at reception. The reply comes the next morning.
  spot('forms', V(-1.5, 1.15, -178.3), () => {
    if (!dayClerkIn()) return '';
    const f = io.flag?.('department.form');
    return f && f.day < (io.day?.() || 1) ? LABELS.reply : LABELS.forms;
  }, () => {
    const f = io.flag?.('department.form');
    const today = io.day?.() || 1;
    if (f && f.day < today) {
      io.flag?.('department.form', null);
      io.flag?.('department.replies', (io.flag?.('department.replies') || 0) + 1);
      say(next('replySay', LINES.replySay), SPEAKER.clerk);
      io.sound?.paper?.();
      io.read?.({ kind: 'paper', title: LINES.replyTitle, lines: LINES.reply });
      return;
    }
    if (f) {
      say(LINES.waiting, SPEAKER.clerk);
      return;
    }
    io.choose?.({
      title: LINES.formsTitle,
      lines: LINES.formsLines,
      options: LINES.forms.map((o) => ({ id: o.id, label: o.label, note: o.note })),
      onPick(id) {
        if (!id) return;
        io.sound?.paper?.();
        io.flag?.('department.form', { day: today, kind: id });
        say(LINES.filed[id], SPEAKER.clerk);
        if (id === 'concern') io.remember?.('department', 'tiles');
      },
    });
  });

  // Pools of light at night: the side door, and under the canopy.
  kit.lamps.push(V(B.x0 - 0.4, 2.5, SIDE.z - 1.2), V(0, 3.0, B.zf + 1.2));
  P.finish();

  // --- People: the day clerk at reception, the night clerk at the desk -------------------------------
  const night = { a: null, mode: 'off' };
  const seenAt = (tools, x, z) => tools.inView(x, z, 0.35) && tools.distP(x, z) < 40;
  const people = [
    {
      id: 'department:clerk',
      kind: 'keeper',
      opts: { ...PEOPLE.adult(47), coat: '#cfcdc6', pants: '#45474a' },
      character: 'clerk',
      role: 'worker',
      place: 'department',
      errand: 'work',
      talk: true,
      start() {},
      drive(a, dt, tools) {
        const here = over(tools.minutes, DAY);
        if (here && a.hidden && !seenAt(tools, COUNTER.x, COUNTER.z)) tools.show(a, COUNTER.x, COUNTER.z, COUNTER.yaw);
        if (!here && !a.hidden && !seenAt(tools, a.x, a.z)) tools.hide(a);
        if (!a.hidden && tools.distP(a.x, a.z) < 5) tools.lookAtPlayer(a, false);
      },
    },
    {
      id: 'department:nightClerk',
      kind: 'keeper',
      opts: { ...PEOPLE.adult(73), coat: '#8a8f94', pants: '#3d4044' },
      character: 'clerk',
      role: 'worker',
      place: 'department',
      errand: 'work',
      talk: true,
      start() {
        night.mode = 'off';
      },
      drive(a, dt, tools) {
        night.a = a;
        const m = tools.minutes;
        const on = over(m, NIGHT);
        const tea = on && m % 60 < 5;
        if (!on) {
          if (!a.hidden && !seenAt(tools, a.x, a.z)) tools.hide(a);
          night.mode = 'off';
          return;
        }
        if (a.hidden) {
          if (night.mode === 'tea' && !tea) {
            tools.show(a, TEA.x, TEA.z, Math.PI);
            night.mode = 'back';
          } else if (night.mode === 'off' && !seenAt(tools, DESK.x, DESK.z)) {
            tools.show(a, DESK.x, DESK.z, DESK.yaw);
            night.mode = 'desk';
          }
          return;
        }
        if (night.mode === 'desk' && tea) night.mode = 'going';
        if (night.mode === 'going' && tools.moveTo(a, TEA.x, TEA.z, 1.1, dt)) {
          tools.hide(a);
          night.mode = 'tea';
          if (tools.distP(TEA.x, TEA.z) < 14) io.sound?.hiss?.();
        }
        if (night.mode === 'back' && tools.moveTo(a, DESK.x, DESK.z, 1.1, dt)) night.mode = 'desk';
        if (night.mode === 'desk') {
          if (st.seenT > 0 && tools.distP(a.x, a.z) < 6) tools.lookAtPlayer(a, false);
          else tools.lookAt(a, DESK.x, 1.2, PART, true);
        }
      },
    },
  ];

  // Seen inside at night by the night clerk: the first time they are embarrassed for you; after that, it goes down.
  const inBack = (p) => p.x > B.x0 && p.x < B.x1 && p.z < PART && p.z > B.zb;
  function watch(player, dt) {
    if (st.seenT > 0) st.seenT -= dt;
    const a = night.a;
    if (!a || a.hidden || st.seenT > 0 || !inBack(player)) return;
    if ((player.x > MODEL_X) !== (a.x > MODEL_X)) return; // the model room's wall is between
    const dx = player.x - a.x;
    const dz = player.z - a.z;
    const d = Math.hypot(dx, dz) || 0.01;
    const look = (dx * -Math.sin(a.yaw) + dz * -Math.cos(a.yaw)) / d;
    const near = player.crouched ? 1.2 : 2.0;
    const far = player.crouched ? 6 : 11;
    if (!(d < near || (look > 0.45 && d < far))) return;
    st.seenT = 25;
    if (!st.seenOnce) {
      st.seenOnce = true;
      say(next('seenFirst', LINES.seenFirst), SPEAKER.night);
      return;
    }
    say(next('seenAgain', LINES.seenAgain), SPEAKER.night);
    io.suspect?.(20, 'department');
  }

  return {
    parts: [P],
    groups: [frontDoors, sideDoor],
    spots,
    anchors: { front: V(0, 0, B.zf + 2), sideDoor: V(B.x0 - 1.2, 0, SIDE.z), nightDesk: V(DESK.x, 0, DESK.z), model: V(12, 0, -187) },
    people,
    update(dt, player, now) {
      const m = now && Number.isFinite(now.minutes) ? now.minutes : minutes();
      if (over(m, DAY) !== st.frontOpen || over(m, SIDE_OPEN) !== st.sideOpen) setDoors(m);
      if (player && Math.abs(player.x) < 60 && Math.abs(player.z + 185) < 60) watch(player, dt);
    },
    reset({ day = 1, minutes: m = 600 } = {}) {
      st.day = day;
      st.seenT = 0;
      setDoors(m);
    },
  };
}

// --- The model: one long street, no corners, every house the same, tiny people all facing east ------
const LOOKER = { x: 12.32, z: -186.78 };
function buildModel(T, P, MT) {
  const y = MT.h + 0.02;
  const zc = (MT.z0 + MT.z1) / 2;
  T.box(P, 'lit', '#e4e3de', MT.x1 - MT.x0 - 0.3, 0.004, 0.36, (MT.x0 + MT.x1) / 2, y + 0.002, zc); // the street
  const n = 20;
  const step = (MT.x1 - MT.x0 - 0.4) / n;
  for (const side of [-1, 1]) {
    for (const row of [0.42, 0.85]) {
      for (let i = 0; i < n; i++) {
        const x = MT.x0 + 0.2 + step * (i + 0.5);
        const z = zc + side * row;
        T.box(P, 'lit', '#fbfaf6', step - 0.04, 0.26, 0.34, x, y + 0.13, z);
        T.put(P, 'lit', '#f1f0eb', new THREE.CylinderGeometry(0.01, 0.2, 0.12, 4, 1).rotateY(Math.PI / 4).scale((step - 0.04) / 0.28, 1, 0.34 / 0.28).translate(x, y + 0.32, z));
        if (row < 0.5) T.box(P, 'lit', '#d9d8d2', 0.05, 0.09, 0.004, x - step * 0.2, y + 0.045, z - side * 0.171); // the door, the same place on each
      }
    }
  }
  // The little people on the pavements, all facing the same way (east, +x).
  for (const side of [-1, 1]) {
    for (let i = 0; i < 46; i++) {
      const x = MT.x0 + 0.3 + i * 0.16 + (side > 0 ? 0.08 : 0);
      const z = zc + side * 0.14 + ((i * 7) % 3) * 0.012 * side;
      const up = Math.abs(x - LOOKER.x) < 0.07 && Math.abs(z - LOOKER.z) < 0.05;
      T.box(P, 'lit', '#f6f5f1', 0.014, 0.034, 0.012, x, y + 0.017, z);
      if (up) T.box(P, 'lit', '#efece4', 0.011, 0.011, 0.011, x - 0.004, y + 0.043, z); // his head is tipped back
      else T.box(P, 'lit', '#f6f5f1', 0.011, 0.011, 0.011, x + 0.003, y + 0.04, z);
      T.box(P, 'lit', '#f6f5f1', 0.004, 0.004, 0.004, up ? x - 0.002 : x + 0.009, up ? y + 0.05 : y + 0.04, z); // the nose: the way he faces
    }
  }
}

function mergeAll(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    else col.fill(1, o * 3, (o + g.attributes.position.count) * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// Sixty days on a grid, and a line that does not move.
function chartCanvas(title) {
  const [c, g] = makeCanvas(1024, 384);
  g.fillStyle = '#f7f6f2';
  g.fillRect(0, 0, 1024, 384);
  g.fillStyle = '#2a2c30';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  fitFont(g, title, 30, 900, 'bold');
  g.fillText(title, 40, 36);
  g.strokeStyle = '#c9cdd0';
  g.lineWidth = 1;
  for (let i = 0; i <= 60; i++) {
    const x = 70 + i * 15;
    g.beginPath();
    g.moveTo(x, 70);
    g.lineTo(x, 330);
    g.stroke();
  }
  for (let k = 0; k <= 10; k++) {
    const y = 330 - k * 26;
    g.beginPath();
    g.moveTo(70, y);
    g.lineTo(970, y);
    g.stroke();
  }
  g.strokeStyle = '#2a2c30';
  g.lineWidth = 2;
  g.strokeRect(70, 70, 900, 260);
  g.strokeStyle = '#a63a2c';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(70, 252);
  g.lineTo(970, 252);
  g.stroke();
  g.font = `bold 18px ${FONT}`;
  g.fillStyle = '#5b6166';
  g.fillText('DAY 1', 60, 352);
  g.textAlign = 'right';
  g.fillText('DAY 60', 980, 352);
  return c;
}
