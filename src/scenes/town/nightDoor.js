import * as THREE from 'three';
import { PEOPLE } from '../props/people.js';
import { NIGHT_DOOR as W } from '../../data/town/nightDoor.js';

// The service yard behind the entrance to the Daily Walk: the back of the most important building
// in the city, and it looks like the back of a supermarket. Bins, pallets, a vent that breathes, a
// cage of grey coats, a box of lost property, and one lamp over a steel door with no handle.
// After nine in the evening a list hangs beside the door. After eleven, somebody in a grey coat and
// slippers may be walked to it, politely, and let in. Nobody is hurt and nothing is said.
//
//   z -103.5  ---------------- Back Road (open) ----------------
//             pallets        bins | hiding place       vent
//   z -92.5   shutter   bicycle  chair   [night door] box  coats
//             ========== the entrance block's back wall (z -92.3) ==========
//             x -19.5                                        19.5

const PI = Math.PI;
const LOT = { x0: -19.5, x1: 19.5, zN: -103.5, zS: -92.5 };
const WALL = -92.3; // the back wall of the entrance block (not ours)
const DOOR = { x: 3, hinge: 2.5, w: 1.0 };
const BINS = { x0: -5.98, x1: -5.02, z0: -97.18, z1: -92.67, gap: [-95.58, -95.02] }; // a gap to look through
const HIDE = { x0: -9.5, x1: -6.0, z0: -97.5, z1: -92.6 }; // behind the bins, seen from the door
const VENT = { x0: 12.5, x1: 14.5, z0: -94.0, z1: LOT.zS };
const CAGE = { x0: 7.0, x1: 10.6, z0: -94.3, z1: LOT.zS };
// The way in from the road and back out, for the two at the door.
const ROAD = [24, -104.7];
const IN = [[17, -101.5], [6, -95.3], [4.3, -94.0]];
const IN2 = [[17.8, -102.2], [5.2, -95.9], [3.0, -93.95]];
const OUT = [[6, -95.3], [17, -101.5], ROAD];

function turns(list) {
  let i = 0;
  return () => list[i++ % list.length];
}

export function buildServiceYard(kit, { io, tools: T } = {}) {
  const P = kit.part('serviceYard');
  const frame = kit.frame;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);

  // The ground: concrete, oil, a hatched box in front of the door, a drain.
  T.flat(P, 'concrete', '#9b9c98', LOT.x0, LOT.x1, LOT.zN, LOT.zS, 0.006);
  T.flat(P, 'concrete', '#8d8e8a', LOT.x0, LOT.x1, LOT.zN, LOT.zN + 0.6, 0.008);
  for (const [x, z, r] of [[-11, -99, 0.9], [-9.4, -100.4, 0.5], [9.5, -99.5, 1.1], [15.2, -97.4, 0.6]]) T.put(P, 'plain', '#5e5f5c', new THREE.CircleGeometry(r, 10).rotateX(-PI / 2).scale(1, 1, 0.6).translate(x, 0.009, z));
  for (let k = 0; k < 5; k++) T.put(P, 'plain', '#d8b23a', new THREE.PlaneGeometry(0.12, 1.9).rotateX(-PI / 2).rotateY(PI / 4).translate(1.8 + k * 0.6, 0.01, -93.75));
  for (const [x0, x1, z0, z1] of [[1.1, 4.9, -94.95, -94.85], [1.1, 4.9, -92.6, -92.5], [1.1, 1.2, -94.95, -92.5], [4.8, 4.9, -94.95, -92.5]]) T.flat(P, 'plain', '#d8b23a', x0, x1, z0, z1, 0.011);
  T.drain(P, -1, -98.5);
  // The ends of the yard: brick walls with a cap.
  T.wall(P, LOT.x0 + 0.13, LOT.zS, LOT.x0 + 0.13, LOT.zN + 0.3, { h: 2.6, t: 0.24, colour: '#8f7a6a' });
  T.wall(P, LOT.x1 - 0.13, LOT.zS, LOT.x1 - 0.13, LOT.zN + 0.3, { h: 2.6, t: 0.24, colour: '#8f7a6a' });

  // On the back wall: a shutter for deliveries, pipes, two lamps.
  const mWall = frame(0, WALL, PI); // facing north, into the yard; local +x is world -x
  const wx = (x) => -x;
  T.box(P, 'metal', '#a7aaa8', 3.2, 3.0, 0.06, wx(-11), 1.5, 0.03, mWall);
  for (let k = 0; k < 14; k++) T.box(P, 'metal', '#8c8f8d', 3.2, 0.025, 0.02, wx(-11), 0.2 + k * 0.2, 0.065, mWall);
  T.box(P, 'metal', '#5f6264', 3.5, 0.3, 0.3, wx(-11), 3.15, 0.15, mWall);
  T.signBoard(P, mWall, W.shutter, { x: wx(-11), y: 3.6, w: 2.4, h: 0.3, bg: '#f2f0ea', fg: '#2a2c30', px: 512, z: 0.03 });
  for (const x of [-7.2, 16.4]) T.rod(P, 'metal', '#6d7072', 0.05, 6, x, 3, WALL - 0.08, null, 8);
  T.wallLamp(P, mWall, { x: wx(DOOR.x), y: 2.75 });
  T.wallLamp(P, mWall, { x: wx(-11), y: 4.0 });

  // The night door: a steel frame, a dark doorway, the leaf (it moves, so it is a part of its own).
  T.box(P, 'metal', '#55595c', 1.3, 0.1, 0.18, wx(DOOR.x), 2.35, 0.09, mWall);
  for (const s of [-1, 1]) T.box(P, 'metal', '#55595c', 0.1, 2.35, 0.18, wx(DOOR.x + s * 0.58), 1.175, 0.09, mWall);
  T.box(P, 'dark', '#0e1012', DOOR.w + 0.06, 2.3, 0.02, wx(DOOR.x), 1.15, 0.01, mWall);
  T.box(P, 'concrete', '#b2b3ae', 1.5, 0.05, 0.5, wx(DOOR.x), 0.025, 0.25, mWall);
  P.solid(DOOR.x - 0.63, DOOR.x + 0.63, WALL - 0.2, WALL);
  const L = kit.part('nightDoorLeaf');
  T.box(L, 'metal', '#6f7376', DOOR.w, 2.25, 0.06, DOOR.w / 2, 1.13, 0);
  T.box(L, 'metal', '#5f6366', DOOR.w - 0.2, 0.02, 0.01, DOOR.w / 2, 0.4, -0.035);
  L.finish();
  L.group.position.set(DOOR.hinge, 0, WALL - 0.13);

  // The list, on a nail beside the door. Only there after nine in the evening.
  const B = kit.part('nightDoorList');
  T.box(B, 'wood', '#8a6a47', 0.32, 0.44, 0.015, 0, 0, 0);
  T.box(B, 'metal', '#b9bab4', 0.12, 0.03, 0.02, 0, 0.2, -0.012);
  B.sign(T.hand([...W.list.lines.slice(0, 1), ...W.list.lines.slice(1)], { w: 256, h: 352, size: 26, bg: '#f4f1e6', fg: '#2a2c30', seed: 4 }), 0.28, 0.38, 0, -0.02, -0.01, PI);
  B.finish();
  B.group.position.set(DOOR.x + 0.95, 1.55, WALL - 0.03);
  B.group.visible = false;

  // Bins in a row, lids down.
  for (let k = 0; k < 5; k++) {
    const z = -93.05 - k * 0.8 - (k >= 3 ? 0.55 : 0);
    const x = -5.5;
    const tint = ['#5f6468', '#676c70', '#5a5f63', '#62676b', '#6b7074'][k];
    T.box(P, 'plain', tint, 0.88, 1.05, 0.74, x, 0.6, z);
    T.box(P, 'plain', T.tone(tint, 0.8), 0.94, 0.06, 0.78, x, 1.15, z);
    for (const s of [-1, 1]) T.box(P, 'metal', '#1d1f20', 0.1, 0.18, 0.06, x + 0.38, 0.09, z + s * 0.3);
  }
  P.solid(BINS.x0, BINS.x1, BINS.gap[1], BINS.z1);
  P.solid(BINS.x0, BINS.x1, BINS.z0, BINS.gap[0]);
  // Pallets, stacked and leaning.
  for (let k = 0; k < 5; k++) T.pallet(P, null, -15.6, -94.2, { y: k * 0.15, w: 1.2, d: 1.0, colour: k % 2 ? '#b59a74' : '#a68a62', hard: k === 0 });
  T.put(P, 'wood', '#9e8460', new THREE.BoxGeometry(1.2, 0.14, 1.0).rotateZ(1.3).translate(-19.0, 0.6, -98));
  P.solid(-19.27, -18.73, -98.5, -97.5);
  // A chair where somebody takes their break, facing the wall, and a mug on a crate.
  T.chair(P, null, -3.4, -93.2, { colour: '#c9c4b5', turn: 0 });
  T.crate(P, null, -4.1, -93.05, { w: 0.4, h: 0.34, d: 0.36, colour: '#b4946a' });
  T.rod(P, 'plain', '#efe8d6', 0.045, 0.1, -4.1, 0.4, -93.05, null, 8);
  // The staff bicycle, against the wall.
  {
    const by = 0.34;
    for (const x of [-2.25, -0.75]) T.put(P, 'metal', '#1f2122', new THREE.TorusGeometry(0.33, 0.022, 4, 16).translate(x, by, -92.72));
    for (const [a, b] of [[[-2.25, by, -92.72], [-1.5, 0.52, -92.72]], [[-1.5, 0.52, -92.72], [-0.9, 0.85, -92.72]], [[-1.5, 0.52, -92.72], [-1.6, 0.9, -92.72]], [[-1.6, 0.9, -92.72], [-0.9, 0.85, -92.72]], [[-0.9, 0.85, -92.72], [-0.75, by, -92.72]], [[-2.25, by, -92.72], [-1.6, 0.9, -92.72]], [[-0.9, 0.85, -92.72], [-0.95, 1.05, -92.72]]]) T.bar(P, 'metal', '#2a2c2e', 0.018, a, b);
    T.box(P, 'metal', '#2a2c2e', 0.04, 0.03, 0.5, -0.95, 1.05, -92.72);
    T.box(P, 'cloth', '#2a2522', 0.24, 0.05, 0.1, -1.6, 0.93, -92.72);
    T.box(P, 'metal', '#1f2122', 0.7, 0.04, 0.1, -2.0, 0.65, -92.72);
    P.solid(-2.6, -0.42, -92.76, -92.68);
  }
  // A mop in a bucket.
  T.rod(P, 'plain', '#c9a646', 0.17, 0.3, 1.0, 0.15, -92.75, null, 10, 0.15);
  T.bar(P, 'wood', '#b8a17c', 0.015, [1.0, 0.2, -92.75], [0.95, 1.5, -92.52]);
  P.solid(0.83, 1.17, -92.92, -92.58);
  // The box of lost property, on a small table.
  T.table(P, null, 5.3, -92.95, { w: 0.9, d: 0.55, colour: '#7b6a52' });
  T.crate(P, null, 5.3, -92.95, { y: 0.765, w: 0.6, h: 0.3, d: 0.42, colour: '#b9a079', hard: false });
  T.box(P, 'cloth', '#b8232f', 0.04, 0.02, 0.22, 5.12, 1.08, -92.98);
  T.box(P, 'cloth', '#3a3f5a', 0.12, 0.05, 0.16, 5.42, 1.08, -92.9);
  T.box(P, 'plain', '#3a8a8a', 0.22, 0.1, 0.14, 5.45, 1.1, -93.02);
  P.sign(T.text(W.lostBox, { w: 256, h: 48, bg: '#efe8d6', fg: '#2a2c30' }), 0.5, 0.09, 5.3, 0.92, -93.165, 0);
  // The cage of grey coats.
  T.fence(P, CAGE.x0, CAGE.z0, CAGE.x1, CAGE.z0, { kind: 'mesh', h: 2.1 });
  T.fence(P, CAGE.x0, CAGE.z0, CAGE.x0, CAGE.z1, { kind: 'mesh', h: 2.1 });
  T.fence(P, CAGE.x1, CAGE.z0, CAGE.x1, CAGE.z1, { kind: 'mesh', h: 2.1 });
  T.box(P, 'metal', '#8b9094', CAGE.x1 - CAGE.x0, 0.03, 0.03, (CAGE.x0 + CAGE.x1) / 2, 1.95, -93.3);
  for (let k = 0; k < 8; k++) {
    const x = 7.45 + k * 0.4;
    T.bar(P, 'metal', '#c9c9c4', 0.008, [x - 0.2, 1.85, -93.3], [x + 0.2, 1.85, -93.3]);
    T.bar(P, 'metal', '#c9c9c4', 0.008, [x, 1.85, -93.3], [x, 1.95, -93.3]);
    if (k === 7) continue;
    T.box(P, 'cloth', ['#7c7f82', '#787b7e', '#808386'][k % 3], 0.44, 1.05, 0.14, x, 1.3, -93.3);
    T.box(P, 'cloth', '#6f7275', 0.2, 0.1, 0.16, x, 1.82, -93.3);
    for (const s of [-1, 1]) T.box(P, 'cloth', '#cdbfa8', 0.09, 0.05, 0.22, x + s * 0.06, 0.025, -93.2);
  }
  // The vent, breathing: a metal shaft up the wall, a grille that moves, a strip of paper on it.
  T.box(P, 'metal', '#9a9e9f', VENT.x1 - VENT.x0, 3.4, VENT.z1 - VENT.z0, (VENT.x0 + VENT.x1) / 2, 1.7, (VENT.z0 + VENT.z1) / 2);
  T.box(P, 'metal', '#8a8e8f', 1.6, 0.5, 0.06, (VENT.x0 + VENT.x1) / 2, 3.2, VENT.z0 - 0.03);
  P.solid(VENT.x0, VENT.x1, VENT.z0 - 0.07, VENT.z1);
  const G = kit.part('nightDoorVent');
  T.box(G, 'metal', '#6c7071', 1.3, 0.9, 0.04, 0, 0, 0);
  for (let k = 0; k < 7; k++) T.box(G, 'metal', '#4f5354', 1.2, 0.04, 0.06, 0, -0.36 + k * 0.12, -0.02);
  G.finish();
  G.group.position.set((VENT.x0 + VENT.x1) / 2, 1.5, VENT.z0 - 0.03);
  const S = kit.part('nightDoorStrip');
  T.box(S, 'cloth', '#efe8d6', 0.05, 0.35, 0.005, 0, -0.175, 0);
  S.finish();
  S.group.position.set((VENT.x0 + VENT.x1) / 2 + 0.3, 1.9, VENT.z0 - 0.08);
  // A skip, half full of things nobody will say what they were.
  T.slab(P, 'metal', '#d8a021', 15.3, 18.8, 0, 1.35, -96.5, -94.3);
  T.slab(P, 'metal', '#b8861a', 15.2, 18.9, 1.3, 1.42, -96.6, -94.2);
  for (const [x, z, c] of [[15.9, -95.2, '#b9a079'], [16.6, -95.8, '#efe8d6'], [17.5, -95.0, '#b9a079'], [18.2, -95.9, '#8f9498']]) T.box(P, 'plain', c, 0.6, 0.35, 0.5, x, 1.55, z);
  P.solid(15.2, 18.9, -96.6, -94.2);
  // Cardboard, baled and strapped.
  for (const [x, z, y] of [[-17.6, -101.4, 0], [-17.6, -100.5, 0], [-17.6, -100.95, 0.7]]) {
    T.box(P, 'plain', '#b49a6a', 1.1, 0.7, 0.85, x, y + 0.35, z);
    for (const dx of [-0.3, 0.3]) T.box(P, 'plain', '#3a3f5a', 0.03, 0.71, 0.86, x + dx, y + 0.35, z);
  }
  P.solid(-18.15, -17.05, -101.83, -100.07);
  // Two roll cages by the shutter, one of them full of paper cups in boxes.
  for (const [x, full] of [[-14.4, true], [-13.4, false]]) {
    for (const sx of [-0.38, 0.38]) for (const sz of [-0.33, 0.33]) T.box(P, 'metal', '#8b9094', 0.03, 1.7, 0.03, x + sx, 0.88, -93.2 + sz);
    for (const y of [0.12, 0.9, 1.7]) T.box(P, 'metal', '#8b9094', 0.8, 0.03, 0.7, x, y, -93.2);
    if (full) for (const [dy, dx] of [[0.32, -0.2], [0.32, 0.2], [1.1, -0.2], [1.1, 0.2], [1.5, 0]]) T.box(P, 'plain', '#efe8d6', 0.34, 0.36, 0.5, x + dx, dy, -93.2);
  }
  P.solid(-14.82, -12.98, -93.56, -92.84);
  // Black buffers either side of the shutter, cones, a hose on the wall, a camera over the door.
  for (const x of [-12.85, -9.15]) T.box(P, 'plain', '#1d1f20', 0.2, 0.35, 0.12, x, 0.45, WALL - 0.06);
  for (const [x, z] of [[-8.4, -93.4], [-8.0, -94.0]]) {
    T.put(P, 'plain', '#d86a2c', new THREE.ConeGeometry(0.17, 0.6, 8).translate(x, 0.33, z));
    T.box(P, 'plain', '#d86a2c', 0.36, 0.04, 0.36, x, 0.02, z);
  }
  P.solid(-8.55, -8.25, -93.55, -93.25);
  P.solid(-8.15, -7.85, -94.15, -93.85);
  T.put(P, 'metal', '#3f6b4a', new THREE.TorusGeometry(0.28, 0.06, 6, 14).translate(-6.8, 1.4, WALL - 0.12));
  T.box(P, 'metal', '#2f4d3a', 0.1, 0.1, 0.2, -6.8, 1.4, WALL - 0.1);
  T.box(P, 'metal', '#e6e6e0', 0.14, 0.14, 0.28, DOOR.x - 0.9, 3.1, WALL - 0.2);
  T.box(P, 'metal', '#5a5c5e', 0.04, 0.2, 0.04, DOOR.x - 0.9, 3.25, WALL - 0.1);
  {
    const keep = P.sign(T.text(W.keepClear, { w: 512, h: 96, bg: null, fg: '#d8b23a', border: false }), 3.0, 0.56, DOOR.x, 0.012, -96.0, 0, { transparent: true, alphaTest: 0.4 });
    keep.rotation.set(-PI / 2, 0, PI);
  }
  // A barrier at the way in, up, and by the look of it always up.
  T.box(P, 'metal', '#d9d6cc', 0.3, 1.0, 0.3, -18.6, 0.5, -102.9);
  T.bar(P, 'metal', '#c23a2c', 0.04, [-18.6, 1.0, -102.9], [-17.2, 4.4, -102.9]);
  T.bar(P, 'metal', '#efe8d6', 0.041, [-18.0, 2.45, -102.9], [-17.6, 3.42, -102.9]);
  P.solid(-18.75, -18.45, -103.05, -102.75);
  // A sign at the way in.
  T.signBoard(P, frame(LOT.x0 + 0.25, -101.5, PI / 2), W.sign, { x: 0, y: 1.7, w: 1.4, h: 0.5, bg: '#2f3a44', fg: '#f2f0ea', z: 0.02 });

  // Where the player can be.
  P.walk(LOT.x0, LOT.x1, LOT.zN - 1, CAGE.z0);
  P.walk(LOT.x0, CAGE.x0, CAGE.z0 - 0.1, LOT.zS);
  P.walk(CAGE.x1, LOT.x1, CAGE.z0 - 0.1, LOT.zS);
  P.finish();

  // --- What happens at the door ------------------------------------------------------------------
  const sc = { phase: 'idle', t: 0, leg: 0, placed: false, done: -1, crouch: 0, seen: false, warned: false, door: 0, doorWant: 0, breath: 0 };
  const cast = { escort: null, walker: null };
  const night = (m) => m >= 23 * 60 || m < 4 * 60;
  const listUp = (m) => m >= 21 * 60 || m < 5 * 60;
  const nightOf = (day, m) => (m < 12 * 60 ? day - 1 : day);
  const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
  const start = (placed) => {
    sc.phase = 'cue';
    sc.placed = placed;
    sc.t = 0;
    sc.leg = 0;
    sc.done = nightOf(io.day?.() ?? 1, io.minutes?.() ?? 0);
  };

  const spots = [];
  const spot = (id, pos, label, use, more = {}) => spots.push({ id: `yard:${id}`, pos, radius: 2.2, minDot: 0.75, label, use, ...more });
  const say = (s) => io.say?.(s);
  const sayEach = (list) => {
    const next = turns(list);
    return () => say(next());
  };
  {
    const day = turns(W.door.day);
    const late = turns(W.door.night);
    spot('door', v(DOOR.x, 1.4, WALL - 0.15), W.door.label, () => {
      io.sound?.knock?.();
      if (listUp(io.minutes?.() ?? 600)) return say(late());
      const s = day();
      say(s);
      if (s.includes(W.door.number)) io.number?.(W.door.number);
    });
  }
  {
    let n = 0;
    const again = turns(W.list.again);
    spot('list', v(DOOR.x + 0.95, 1.55, WALL - 0.05), W.list.label, () => {
      const k = n++;
      if (k === 0 || k % 4 === 3) {
        io.sound?.paper?.();
        io.read?.({ kind: 'paper', title: W.list.title, lines: W.list.lines, small: W.list.small });
        io.clue?.('okafor.list');
      } else say(again());
    }, { enabled: () => listUp(io.minutes?.() ?? 600) });
  }
  spot('bins', v(-5.5, 1.1, -96.8), W.labels.bins, () => {
    io.sound?.thud?.();
    binNext();
  });
  const binNext = sayEach(W.bins);
  {
    const day = turns(W.hide.day);
    const none = turns(W.hide.nothing);
    spot('hide', v(-6.4, 0.6, -95.3), W.hide.label, () => {
      const m = io.minutes?.() ?? 600;
      if (!night(m)) return say(day());
      if (sc.phase !== 'idle' || sc.done === nightOf(io.day?.() ?? 1, m)) return say(none());
      io.wait?.({ text: W.hide.night, minutes: 15, then: () => start(true) });
    }, { low: true });
  }
  spot('vent', v(13.5, 1.5, VENT.z0 - 0.05), W.vent.label, sayEach(W.vent.lines));
  spot('coats', v(8.8, 1.3, CAGE.z0 - 0.05), W.coats.label, sayEach(W.coats.lines));
  {
    const next = turns(W.lost.lines);
    let took = false;
    spot('lost', v(5.3, 1.0, -92.95), W.lost.label, () => {
      const s = next();
      say(s);
    });
    spot('ribbon', v(5.12, 1.08, -93.05), () => (took ? '' : W.lost.ribbon), () => {
      if (took) return;
      took = true;
      io.bag?.add?.('hairRibbon');
      say(W.lost.took);
    }, { radius: 1.8 });
  }
  {
    const next = turns(W.bike.lines);
    spot('bike', v(-1.5, 0.8, -92.75), W.bike.label, () => {
      const s = next();
      if (s === W.bike.lines[1]) io.sound?.bikeBell?.();
      say(s);
    });
  }
  spot('chair', v(-3.4, 0.6, -93.2), W.labels.chair, sayEach(W.chair));
  spot('pallets', v(-15.6, 0.7, -94.2), W.labels.pallets, sayEach(W.pallets));

  // The two who come to the door. Neither of them talks.
  const people = [
    {
      id: 'yard:escort',
      kind: 'night',
      opts: { ...PEOPLE.greyCoat, coat: '#3d4248', pants: '#2f3236', hat: '#2f3236', height: 1.8 },
      character: 'citizen',
      role: 'official',
      place: 'serviceYard',
      errand: 'escort',
      talk: false,
      carry: 'clipboard',
      start(a) {
        cast.escort = a;
      },
      drive(a, dt, t) {
        cast.escort = a;
        const w = cast.walker;
        if (!w) return;
        sc.t += dt;
        const p = sc.phase;
        if (p === 'idle') {
          if (!a.hidden && !t.inView(a.x, a.z)) t.hide(a);
          if (!w.hidden && !t.inView(w.x, w.z)) t.hide(w);
          return;
        }
        if (p === 'cue') {
          const [x, z] = sc.placed ? IN[0] : ROAD;
          if (!sc.placed && t.inView(x, z)) return;
          t.show(a, x, z, PI / 2 - 0.4);
          t.show(w, sc.placed ? IN2[0][0] : x + 0.8, sc.placed ? IN2[0][1] : z - 0.5, PI / 2 - 0.4);
          t.setCarry?.(a, 'clipboard');
          sc.phase = 'walk';
          sc.leg = sc.placed ? 1 : 0;
          return;
        }
        if ((p === 'walk' || p === 'knock') && sc.seen) {
          t.lookAtPlayer(a, true);
          t.lookAtPlayer(w, false);
          return;
        }
        if (p === 'walk') {
          const [x, z] = IN[sc.leg];
          const [x2, z2] = IN2[sc.leg];
          const there = t.moveTo(a, x, z, 0.75, dt);
          const there2 = t.moveTo(w, x2, z2, 0.75, dt);
          if (there && there2) {
            sc.leg += 1;
            if (sc.leg >= IN.length) {
              sc.phase = 'knock';
              sc.t = 0;
            }
          }
          return;
        }
        if (p === 'knock') {
          t.lookAt(a, DOOR.x, 1.5, WALL, true);
          t.lookAt(w, DOOR.x, 1.6, WALL, true);
          if (sc.t < 0.8) t.raise?.(a, 'R', 0.7, 0.1);
          if (sc.t > 0.8 && sc.t - dt <= 0.8 && t.distP(a.x, a.z) < 30) io.sound?.knock?.();
          if (sc.t > 2.2) sc.doorWant = 1;
          if (sc.t > 3.6) {
            sc.phase = 'in';
            sc.t = 0;
          }
          return;
        }
        if (p === 'in') {
          if (!w.hidden && t.moveTo(w, DOOR.x, WALL - 0.35, 0.5, dt)) t.hide(w);
          if (w.hidden && sc.t > 1.2) {
            sc.doorWant = 0;
            sc.phase = 'tick';
            sc.t = 0;
          }
          return;
        }
        if (p === 'tick') {
          t.raise?.(a, 'L', 0.6, 0.05);
          if (sc.t > 0.6 && sc.t - dt <= 0.6 && t.distP(a.x, a.z) < 30) io.sound?.doorShut?.();
          if (sc.t > 1.6 && sc.t - dt <= 1.6 && t.distP(a.x, a.z) < 20) io.sound?.paper?.();
          if (sc.t > 3) {
            sc.phase = 'leave';
            sc.leg = 0;
            sc.t = 0;
          }
          return;
        }
        if (p === 'leave') {
          const [x, z] = OUT[Math.min(sc.leg, OUT.length - 1)];
          if (t.moveTo(a, x, z, 0.9, dt)) sc.leg += 1;
          if ((sc.leg >= OUT.length || sc.leg >= 2) && (!t.inView(a.x, a.z) || t.distP(a.x, a.z) > 35)) {
            t.hide(a);
            sc.phase = 'idle';
            if (Math.hypot(t.player.x - DOOR.x, t.player.z - WALL) < 25) io.flag?.('saw:nightdoor', true);
          }
        }
      },
    },
    {
      id: 'yard:walker',
      kind: 'night',
      opts: { ...PEOPLE.greyCoat, shoes: '#d9cdb8', hair: '#8a8078' },
      character: 'citizen',
      role: 'adult',
      place: 'serviceYard',
      errand: 'go_in',
      talk: false,
      start(a) {
        cast.walker = a;
      },
      drive(a) {
        cast.walker = a; // walked by the other one
      },
    },
  ];

  return {
    parts: [P, L, B, G, S],
    groups: [],
    spots,
    people,
    anchors: { nightDoor: v(DOOR.x, 0, WALL - 1.2), bins: v(-7.2, 0, -95.0), yard: v(0, 0, -99) },
    update(dt, player, now) {
      if (Math.abs(player.x) > 80 || Math.abs(player.z + 98) > 70) return;
      const m = now?.minutes ?? 600;
      const day = now?.day ?? 1;
      B.group.visible = listUp(m);
      // The vent breathes: about six times a minute.
      sc.breath += dt;
      const b = Math.sin(sc.breath * 0.62);
      G.group.position.z = VENT.z0 - 0.03 - b * 0.015;
      S.group.rotation.x = 0.15 + b * 0.35;
      // The door.
      const target = sc.doorWant ? PI / 2 - 0.2 : 0;
      const d = target - sc.door;
      if (Math.abs(d) > 0.001) {
        sc.door += Math.sign(d) * Math.min(Math.abs(d), dt * 1.1);
        L.group.rotation.y = sc.door;
      }
      // Watched: standing in the open within 12 m of the two of them.
      const crouched = io.player?.crouched ?? player.crouched;
      const e = cast.escort;
      const hidden = crouched && inRect(HIDE, player.x, player.z);
      sc.seen = !!(e && !e.hidden && sc.phase !== 'idle' && !hidden && Math.hypot(player.x - e.x, player.z - e.z) < 12 && (!crouched || !inRect(HIDE, player.x, player.z)));
      if (sc.seen && !sc.warned && (sc.phase === 'walk' || sc.phase === 'knock')) {
        sc.warned = true;
        io.suspect?.(15, 'night door');
        io.say?.(W.watched);
      }
      // Crouched behind the bins late at night, for a while: they come.
      if (sc.phase === 'idle' && night(m) && sc.done !== nightOf(day, m)) {
        sc.crouch = crouched && inRect(HIDE, player.x, player.z) ? sc.crouch + dt : 0;
        if (sc.crouch > 4) start(false);
      }
    },
    reset() {
      sc.phase = 'idle';
      sc.doorWant = 0;
      sc.door = 0;
      sc.warned = false;
      sc.crouch = 0;
      L.group.rotation.y = 0;
    },
  };
}
