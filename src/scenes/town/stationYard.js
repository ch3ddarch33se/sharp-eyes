import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeCanvas, toTexture, seededRandom } from '../props/cityKit.js';
import { PEOPLE } from '../props/people.js';
import { LOTS } from './townPlan.js';
import * as W from '../../data/town/stationYard.js';

// The station yard (south of the old station, where the trains came in from the west) and the
// sidings behind the station, with the bricked-up tunnel and the children's den.
//
//   buildStationYard  LOTS.stationYard: two tracks, the platform with its broken tiles, the signal
//                     and its lever, the hand trolley (45 m of track), the turntable, the water
//                     tower, the carriage you can walk into, ten commuter bays.
//   buildSidings      LOTS.sidings: the tunnel mouth with three walls, a goods wagon, the den.
//
// Small helpers shared with staffCarPark.js are exported at the bottom.

const NIGHT = (m) => {
  const t = ((m % 1440) + 1440) % 1440;
  return t >= 21 * 60 || t < 6 * 60;
};
const near = (p, x, z, r) => p && (p.x - x) ** 2 + (p.z - z) ** 2 < r * r;
// One line after another from a list, starting again at the end.
export function cycler(list) {
  let i = 0;
  return () => list[i++ % list.length];
}

// --- The yard -----------------------------------------------------------------------------------

export function buildStationYard(kit, { io = {}, rng = Math.random, tools } = {}) {
  const T = tools;
  const L = LOTS.stationYard; // x -103.5..-38.5, z -12.5..13.5
  const P = kit.part('stationYard');
  const atlas = createAtlas(kit, T, 'stationYard:atlas', 1024);
  const spots = [];
  const groups = [];
  const rnd = seededRandom(4117);

  // --- Ground: ballast, the car park's asphalt, the platform ---
  T.flat(P, 'dirt', '#8e877c', L.x0, L.x1, L.z1, L.z0, 0.003);
  T.flat(P, 'asphalt', '#55575a', -69, -42.5, 7.6, L.z0, 0.006);
  P.walk(L.x0 - 1, L.x1 + 1, -12.5, L.z0 + 1);
  P.walk(L.x0 - 1, -80.6, -13.4, -12); // into the sidings
  P.walk(-41.6, L.x1 + 1, -13.4, -12); // to the old station's forecourt
  // Puddles and oil stains: things in use.
  for (const [x, z, w, d] of [[-60, 4.6, 1.6, 0.9], [-78, -5.8, 2.2, 1.1], [-52, 10.5, 1.2, 0.8], [-99, -10.8, 1.4, 0.7]]) T.flat(P, 'plain', '#6b6a66', x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.008);

  // Track A (the trolley's) at z -3, track B (the carriage's) at z -8.5.
  track(T, P, -103.5, -46.6, -3, rnd);
  track(T, P, -103.5, -100.3, -8.5, rnd); // (under the carriage there is only its floor)
  track(T, P, -83.7, -82.7, -8.5, rnd);
  T.flat(P, 'dirt', '#6f685e', -100.3, -83.7, -10.0, -7.0, 0.006);
  bufferStop(T, P, atlas, -46.1, -3, 1);
  bufferStop(T, P, atlas, -82.2, -8.5, 1);
  T.tufts(P, -103, -48, -4.6, -1.8, { n: 200, colour: '#7d8f5e', seed: 3 });
  T.tufts(P, -103, -40, 3.4, 7.4, { n: 90, colour: '#86955f', seed: 8 });
  T.tufts(P, -88, -41, -12.4, -11.2, { n: 80, colour: '#7d8f5e', seed: 9 });
  // What grows by itself: birches, a buddleia against the station, ivy up its wall.
  for (const [x, z, h, seed] of [[-102.2, -11.4, 7.5, 1], [-43.5, -9.6, 8.5, 2], [-40.2, -0.8, 6.5, 3], [-61.5, -11.6, 5.5, 4]]) T.tree(P, x, z, { kind: 'birch', h, seed });
  for (const [x, r] of [[-79.2, 0.7], [-53.8, 0.6], [-47.5, 0.8]]) {
    T.bush(P, x, -11.9, { r, colour: '#5f7f52', seed: Math.round(-x) });
    T.flowers(P, x - r, x + r, -12.4, -11.4, { n: 10, colours: ['#8f6fb0', '#b2456e'], h: 1.1 + r, seed: Math.round(-x) + 1 });
  }
  const ivy = seededRandom(51);
  for (let i = 0; i < 46; i++) {
    const x = -79 + ivy() * 36;
    const y = ivy() * ivy() * 5.5;
    if (Math.abs(x - -66) < 2.2 && y < 5) continue;
    T.put(P, 'leaf', ivy() < 0.5 ? '#4f6e45' : '#5f7f52', new THREE.CircleGeometry(0.35 + ivy() * 0.5, 6).translate(x, y + 0.3, -12.96));
  }
  T.tufts(P, -103, -100.5, -10.2, -6.9, { n: 14, colour: '#7d8f5e', seed: 4 });
  T.tufts(P, -100.4, -83.6, -6.85, -5.2, { n: 40, colour: '#7d8f5e', seed: 14 });
  T.tufts(P, -80, -42, -12.3, -10.5, { n: 50, colour: '#86955f', seed: 5 });
  T.flowers(P, -64, -48, -4.4, -4.0, { n: 14, colours: ['#e8c547', '#f0ece0'], seed: 6, h: 0.12 });

  // --- The platform: z -1.6..3.0, x -88..-49, 15 cm up, its edge in broken tiles ---
  const PL = { x0: -88, x1: -49, z0: -1.6, z1: 3.0, h: 0.15 };
  T.slab(P, 'concrete', '#b9b4aa', PL.x0, PL.x1, 0, PL.h, PL.z0 + 0.62, PL.z1);
  T.slab(P, 'stone', '#8f8a80', PL.x0, PL.x1, 0, PL.h - 0.02, PL.z0, PL.z0 + 0.62);
  brokenTiles(T, P, PL.x0 + 0.05, PL.x1 - 0.05, PL.z0 + 0.04, PL.z0 + 0.58, PL.h - 0.015, seededRandom(77), { grey: [-60, -53] });
  for (let x = PL.x0 + 3; x < PL.x1; x += 3) T.flat(P, 'plain', '#a7a299', x - 0.02, x + 0.02, PL.z0 + 0.62, PL.z1, PL.h + 0.002);
  // Benches, an old lamp, the platform sign, a bin, a luggage barrow.
  bench(T, P, -74, 2.45);
  bench(T, P, -62, 2.45);
  for (const x of [-86.2, -59, -52]) oldLamp(T, P, x, 2.4);
  // A canopy over the middle of the platform, on iron columns, with a fretted edge.
  const CA = { x0: -82.5, x1: -63.5, z0: -1.1, z1: 3.0, y: 3.4 };
  for (let x = -81.6; x < CA.x1; x += 4.5) {
    T.rod(P, 'metal', '#2f4a3e', 0.09, CA.y, x, CA.y / 2, 2.6, null, 8, 0.07);
    T.box(P, 'metal', '#2f4a3e', 0.24, 0.2, 0.24, x, 0.1, 2.6);
    T.bar(P, 'metal', '#2f4a3e', 0.04, [x, CA.y - 0.8, 2.6], [x, CA.y - 0.05, 1.0]);
    P.solid(x - 0.12, x + 0.12, 2.48, 2.72);
  }
  T.put(P, 'roof', '#5d6266', new THREE.BoxGeometry(CA.x1 - CA.x0, 0.08, CA.z1 - CA.z0).rotateX(-0.12).translate((CA.x0 + CA.x1) / 2, CA.y + 0.2, (CA.z0 + CA.z1) / 2));
  T.slab(P, 'wood', '#e8dcc0', CA.x0, CA.x1, CA.y - 0.02, CA.y + 0.12, CA.z0 - 0.02, CA.z1);
  for (let x = CA.x0 + 0.15; x < CA.x1; x += 0.3) T.put(P, 'wood', '#e8dcc0', new THREE.ConeGeometry(0.15, 0.32, 4).rotateX(Math.PI).rotateY(Math.PI / 4).scale(1, 1, 0.15).translate(x, CA.y - 0.2, CA.z0));
  T.box(P, 'wood', '#e8dcc0', CA.x1 - CA.x0, 0.24, 0.04, (CA.x0 + CA.x1) / 2, CA.y - 0.04, CA.z0);
  for (const x of [-78, -70.5]) T.box(P, 'glow', '#f6e3b4', 0.3, 0.12, 0.3, x, CA.y - 0.1, 1.0);
  // The platform sign hangs under it, to be read walking along.
  for (const s of [-0.45, 0.45]) T.bar(P, 'metal', '#2f3234', 0.01, [-73.5, CA.y - 0.02, 0.9 + s], [-73.5, 2.85, 0.9 + s]);
  atlas.board(P, W.SIGN_PLATFORM, 1.9, 0.42, -73.53, 2.6, 0.9, -Math.PI / 2, { bg: '#22463c', fg: '#f0e6cf', frame: false });
  atlas.board(P, W.SIGN_PLATFORM, 1.9, 0.42, -73.47, 2.6, 0.9, Math.PI / 2, { bg: '#22463c', fg: '#f0e6cf', frame: false });
  T.box(P, 'wood', '#1d3a31', 0.05, 0.48, 1.96, -73.5, 2.6, 0.9);
  T.bin(P, null, -66, 2.5, { colour: '#3c4a44' });
  barrow(T, P, -54, 1.6);

  // --- The signal and its lever (the arm moves; far away a bell answers, once) ---
  const SIG = { x: -86.3, z: -4.6 };
  T.rod(P, 'metal', '#4a4f4c', 0.12, 6, SIG.x, 3, SIG.z, null, 8, 0.08);
  T.box(P, 'metal', '#4a4f4c', 0.5, 0.08, 0.5, SIG.x, 0.04, SIG.z);
  T.ladder(P, null, SIG.x, SIG.z + 0.13, { h: 4.6, out: 0.22 });
  P.solid(SIG.x - 0.13, SIG.x + 0.13, SIG.z - 0.13, SIG.z + 0.13);
  const arm = solo(kit, 'stationYard:signalArm', (Q) => {
    T.box(Q, 'metal', '#b8302a', 0.05, 0.24, 1.3, 0, 0, 0.75);
    T.box(Q, 'plain', '#f2efe6', 0.055, 0.25, 0.12, 0, 0, 1.15);
    T.box(Q, 'metal', '#2f3234', 0.08, 0.3, 0.3, 0, 0, 0);
  });
  arm.position.set(SIG.x + 0.12, 5.3, SIG.z);
  groups.push(arm);
  const LEV = { x: -85.6, z: -0.6 };
  T.box(P, 'metal', '#5a5f5c', 0.5, 0.34, 0.9, LEV.x, PL.h + 0.17, LEV.z);
  P.solid(LEV.x - 0.25, LEV.x + 0.25, LEV.z - 0.45, LEV.z + 0.45);
  const lever = solo(kit, 'stationYard:lever', (Q) => {
    T.box(Q, 'metal', '#2f3234', 0.06, 1.2, 0.06, 0, 0.6, 0);
    T.box(Q, 'plain', '#cfc9bb', 0.1, 0.16, 0.1, 0, 1.18, 0);
  });
  lever.position.set(LEV.x, PL.h + 0.3, LEV.z);
  groups.push(lever);
  // A wire from the lever to the signal, on little pulleys.
  for (let z = LEV.z - 0.5; z > SIG.z + 0.3; z -= 0.9) T.box(P, 'metal', '#3a3d3b', 0.08, 0.12, 0.08, LEV.x - 0.2, 0.06, z);
  const sig = { pulls: 0, k: 0, want: 0, bellT: -1, rang: -1, laterT: -1, rangLate: -1 };
  const leverLine = cycler(W.LEVER);
  spots.push({
    id: 'stationYard:lever', pos: new THREE.Vector3(LEV.x, 1.4, LEV.z), radius: 2.2, label: W.LABELS.lever,
    use() {
      sig.pulls += 1;
      sig.want = sig.want ? 0 : 1;
      io.sound?.rattle?.();
      const day = io.day?.() || 1;
      if (sig.rang !== day) {
        sig.rang = day;
        sig.bellT = 2.4;
        io.say?.(W.LEVER[0]);
        return;
      }
      if (NIGHT(io.minutes?.() || 0) && sig.rangLate !== day && sig.pulls > 2) {
        sig.rangLate = day;
        sig.laterT = 6;
      }
      let line = leverLine();
      if (line === W.LEVER[0]) line = leverLine();
      io.say?.(line);
    },
  });

  // --- The hand trolley on track A: 45 m, x -96..-51 ---
  const TR = { x: -60, v: 0, dir: -1, lo: -96, hi: -51, rock: 0, on: false, banged: 0 };
  const trolley = solo(kit, 'stationYard:trolley', (Q) => {
    T.box(Q, 'wood', '#7a5b3c', 2.0, 0.08, 1.7, 0, 0.42, 0);
    for (const sx of [-0.7, 0.7]) for (const sz of [-0.72, 0.72]) T.put(Q, 'metal', '#2b2c2d', new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12).rotateX(Math.PI / 2).translate(sx, 0.28, sz));
    for (const sz of [-0.72, 0.72]) T.box(Q, 'metal', '#3a3b3c', 1.8, 0.1, 0.08, 0, 0.36, sz);
    T.box(Q, 'metal', '#4c5a54', 0.12, 0.9, 0.12, 0, 0.9, 0);
    for (const sz of [-0.86, 0.86]) T.box(Q, 'plain', '#d2a23a', 2.0, 0.06, 0.02, 0, 0.47, sz);
  });
  trolley.position.set(TR.x, 0, -3);
  const beam = solo(kit, 'stationYard:pump', (Q) => {
    T.box(Q, 'metal', '#3a4a44', 1.9, 0.07, 0.07, 0, 0, 0);
    for (const s of [-0.95, 0.95]) T.box(Q, 'metal', '#3a4a44', 0.06, 0.06, 1.1, s, 0, 0);
  });
  beam.position.set(0, 1.38, 0);
  trolley.add(beam);
  atlas.board(trolley, W.SIGN_TROLLEY, 0.9, 0.26, 0, 0.42, 0.87, 0, { bg: '#d2a23a', fg: '#2a2c30' });
  groups.push(trolley);
  const onTrolley = (p) => p && Math.abs(p.x - TR.x) < 1.0 && Math.abs(p.z + 3) < 0.85;
  const onLine = cycler(W.TROLLEY_ON);
  const pumpLine = cycler(W.TROLLEY_PUMP);
  const pushLine = cycler(W.TROLLEY_PUSH);
  const endLine = cycler(W.TROLLEY_END);
  const tPos = new THREE.Vector3(TR.x, 1.3, -3);
  const pushPos = new THREE.Vector3(TR.x, 0.5, -3);
  const kick = (k) => {
    if (Math.abs(TR.v) < 0.05) {
      if (TR.x > TR.hi - 0.5) TR.dir = -1;
      else if (TR.x < TR.lo + 0.5) TR.dir = 1;
    }
    TR.v = Math.max(-4.5, Math.min(4.5, TR.v + TR.dir * k));
    io.sound?.creak?.();
  };
  spots.push({
    id: 'stationYard:trolley', pos: tPos, radius: 2.4,
    label: () => (onTrolley(io.player) ? W.LABELS.pump : W.LABELS.trolley),
    use() {
      if (onTrolley(io.player)) {
        kick(1.3);
        io.say?.(pumpLine());
        return;
      }
      placeAt.x = TR.x;
      placeAt.z = -3;
      placeAt.yaw = TR.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      io.place?.(placeAt);
      io.say?.(onLine());
    },
  });
  spots.push({
    id: 'stationYard:trolleyPush', pos: pushPos, radius: 2.0,
    label: () => (onTrolley(io.player) || Math.abs(TR.v) > 0.3 ? '' : W.LABELS.push),
    use() {
      const p = io.player;
      if (p && Math.abs(TR.v) < 0.05) TR.dir = p.x < TR.x ? 1 : -1;
      kick(2.2);
      io.say?.(pushLine());
    },
  });
  const placeAt = { x: 0, z: 0, yaw: 0 };

  // --- The turntable: turns a little each push ---
  const TT = { x: -93, z: 7.4, r: 4.0, a: 0.3, want: 0.3, n: 0, dir: 1 };
  T.put(P, 'concrete', '#77736b', new THREE.RingGeometry(TT.r - 0.3, TT.r + 0.35, 40).rotateX(-Math.PI / 2).translate(TT.x, 0.012, TT.z));
  T.put(P, 'dirt', '#5e5850', new THREE.CircleGeometry(TT.r - 0.3, 40).rotateX(-Math.PI / 2).translate(TT.x, 0.009, TT.z));
  T.put(P, 'metal', '#5a5047', new THREE.RingGeometry(TT.r - 0.42, TT.r - 0.34, 40).rotateX(-Math.PI / 2).translate(TT.x, 0.016, TT.z));
  const deck = solo(kit, 'stationYard:turntable', (Q) => {
    T.box(Q, 'wood', '#6d5a46', 7.6, 0.12, 1.9, 0, 0.06, 0);
    for (const s of [-0.72, 0.72]) T.box(Q, 'metal', '#6e5040', 7.6, 0.1, 0.07, 0, 0.16, s);
    for (const s of [-1, 1]) T.box(Q, 'metal', '#3e4245', 0.3, 0.14, 2.0, s * 3.7, 0.07, 0);
    T.put(Q, 'metal', '#3e4245', new THREE.CylinderGeometry(0.4, 0.45, 0.16, 12).translate(0, 0.08, 0));
    // The push bar at one end, at hip height.
    T.box(Q, 'metal', '#2f3234', 0.08, 0.08, 1.6, 4.1, 0.95, 0);
    for (const s of [-0.75, 0.75]) T.box(Q, 'metal', '#2f3234', 0.06, 0.9, 0.06, 4.1, 0.5, s);
  });
  deck.position.set(TT.x, 0, TT.z);
  deck.rotation.y = TT.a;
  groups.push(deck);
  atlas.board(P, W.SIGN_TURNTABLE, 1.2, 0.4, TT.x + 4.7, 0.9, TT.z + 2.2, Math.PI / 2, { bg: '#e9e4d4', fg: '#7c2f2c' });
  T.box(P, 'metal', '#3c4a44', 0.06, 0.7, 0.06, TT.x + 4.68, 0.35, TT.z + 2.2);
  P.solid(TT.x + 4.62, TT.x + 4.74, TT.z + 1.57, TT.z + 2.83);
  const ttLine = cycler(W.TURNTABLE);
  spots.push({
    id: 'stationYard:turntable', pos: new THREE.Vector3(TT.x, 0.6, TT.z), radius: 4.6, minDot: 0.6, label: W.LABELS.turntable,
    use() {
      TT.n += 1;
      if (TT.n % 6 === 0) TT.dir = -TT.dir;
      TT.want += (TT.dir * Math.PI) / 6;
      io.sound?.creak?.();
      io.say?.(ttLine());
    },
  });

  // --- The water tower and the stacks of sleepers, against the station's south wall ---
  const WT = { x: -66, z: -9.2 };
  for (const sx of [-1.3, 1.3]) {
    for (const sz of [-1.3, 1.3]) {
      T.box(P, 'brick', '#8a5a48', 0.42, 5, 0.42, WT.x + sx, 2.5, WT.z + sz);
      P.solid(WT.x + sx - 0.21, WT.x + sx + 0.21, WT.z + sz - 0.21, WT.z + sz + 0.21);
    }
  }
  for (const y of [1.8, 3.6]) {
    for (const s of [-1.3, 1.3]) {
      T.box(P, 'metal', '#4a4f4c', 2.6, 0.08, 0.08, WT.x, y, WT.z + s);
      T.box(P, 'metal', '#4a4f4c', 0.08, 0.08, 2.6, WT.x + s, y, WT.z);
    }
  }
  T.box(P, 'wood', '#5c4636', 3.4, 0.2, 3.4, WT.x, 5.1, WT.z);
  T.rod(P, 'metal', '#5f6f6a', 1.8, 2.6, WT.x, 6.5, WT.z, null, 20);
  T.rod(P, 'metal', '#4f5e5a', 1.85, 0.12, WT.x, 7.86, WT.z, null, 20);
  T.put(P, 'roof', '#4a4744', new THREE.ConeGeometry(1.95, 0.8, 20).translate(WT.x, 8.3, WT.z));
  for (const y of [5.6, 6.5, 7.4]) T.rod(P, 'metal', '#3f4c48', 1.83, 0.06, WT.x, y, WT.z, null, 20);
  T.bar(P, 'metal', '#3a3d3b', 0.12, [WT.x + 1.6, 6.0, WT.z + 0.6], [WT.x + 3.0, 4.6, WT.z + 1.9]);
  T.box(P, 'plain', '#e8e2d2', 1.4, 0.5, 0.02, WT.x, 6.7, WT.z + 1.81);
  atlas.board(P, W.SIGN_TOWER, 1.3, 0.42, WT.x, 6.7, WT.z + 1.83, 0, { bg: '#e8e2d2', fg: '#2f4d45', frame: false });
  T.ladder(P, null, WT.x - 1.3, WT.z + 1.6, { h: 5.0, out: 0.5 });
  const towerLine = cycler(W.TOWER);
  spots.push({ id: 'stationYard:tower', pos: new THREE.Vector3(WT.x, 1.3, WT.z + 1.4), radius: 2.6, label: W.LABELS.tower, use() { io.sound?.thud?.(); io.say?.(towerLine()); } });
  for (const [x, z, n, seed] of [[-77.6, -10.6, 6, 1], [-74.4, -11.1, 4, 2], [-57, -10.9, 5, 3]]) sleeperStack(T, P, x, z, n, seededRandom(seed * 13));
  const sleeperMore = cycler(W.SLEEPERS_MORE);
  let sat = 0;
  spots.push({
    id: 'stationYard:sleepers', pos: new THREE.Vector3(-77.6, 0.9, -10.6), radius: 2.2, label: W.LABELS.sleepers,
    use() {
      sat += 1;
      if (sat % 2 === 1) io.wait?.({ text: W.SLEEPERS.text, minutes: W.SLEEPERS.minutes });
      else io.say?.(sleeperMore());
    },
  });

  // --- The carriage on track B: a long room, 2.9 m wide, every compartment different ---
  const car = carriage(kit, T, P, atlas, io, spots, groups);

  // --- Ten commuter bays along Middle Road; a rail behind them; the sign ---
  const bays = T.bays(P, { x: -67.6, z: 10.45, yaw: 0, n: 10, w: 2.4, l: 4.6 });
  for (const b of bays) T.box(P, 'concrete', '#c9c4b8', 1.5, 0.12, 0.2, b.x, 0.06, 8.35);
  T.fence(P, -69.2, 7.7, -43.2, 7.7, { kind: 'rail', h: 1.0, colour: '#3c4a44' });
  T.box(P, 'metal', '#3c4a44', 0.08, 2.2, 0.08, -69.8, 1.1, 12.4);
  P.solid(-69.86, -69.74, 12.34, 12.46);
  atlas.board(P, W.SIGN_PARKING, 1.4, 0.7, -69.8, 2.1, 12.45, 0, { bg: '#1f4e79', fg: '#f4f3ee' });
  atlas.board(P, W.SIGN_PARKING, 1.4, 0.7, -69.8, 2.1, 12.35, Math.PI, { bg: '#1f4e79', fg: '#f4f3ee' });
  const parkLine = cycler(W.PARKING);
  spots.push({ id: 'stationYard:parking', pos: new THREE.Vector3(-69.8, 2.1, 12.4), radius: 2.6, label: W.LABELS.parking, use() { io.say?.(parkLine()); } });
  // A little planting at the west end of the bays, and a goods yard sign at the west entrance.
  T.planter(P, null, -71.2, 11.6, { w: 1.6, d: 0.6, colour: '#8a7a66' });
  T.box(P, 'metal', '#3c4a44', 0.08, 2.4, 0.08, -102.6, 1.2, -0.4);
  atlas.board(P, W.SIGN_YARD, 1.4, 0.56, -102.6, 2.15, -0.4, -Math.PI / 2, { bg: '#f4f3ee', fg: '#7c2f2c' });

  // The tiles, the sweep job, the buffer.
  const tileLine = cycler(W.TILES);
  spots.push({ id: 'stationYard:tiles', pos: new THREE.Vector3(-72, 0.15, -1.3), radius: 2.4, label: W.LABELS.tiles, use() { io.read?.({ ...tileLine() }); } });
  spots.push({ id: 'stationYard:sweep', pos: new THREE.Vector3(-64, 0.4, 0.8), radius: 3, label: () => io.jobAt?.('job:sweep') || '', use: () => io.doJob?.('job:sweep') });
  const bufLine = cycler(W.BUFFER);
  spots.push({ id: 'stationYard:buffer', pos: new THREE.Vector3(-46.4, 0.7, -3), radius: 2.2, label: W.LABELS.buffer, use() { io.sound?.thud?.(); io.say?.(bufLine()); } });

  // --- Paths for the passers-by: in from Middle Road, along the platform, out to West Avenue ---
  const paths = {
    nodes: {
      stationYardS: { x: -72.2, z: 13.2 },
      stationYardM: { x: -72.2, z: 5.2 },
      stationYardW: { x: -84, z: 5.2 },
      stationYardWest: { x: -103.2, z: 1.2 },
      stationYardE: { x: -47.5, z: 5.2 },
      stationYardEast: { x: -38.8, z: 5.2 },
      stationYardP: { x: -79, z: 0.6 },
      stationYardQ: { x: -50.5, z: 0.6 },
    },
    edges: [['stationYardS', 'stationYardM'], ['stationYardM', 'stationYardW'], ['stationYardW', 'stationYardWest'], ['stationYardM', 'stationYardE'], ['stationYardE', 'stationYardEast'], ['stationYardW', 'stationYardP'], ['stationYardP', 'stationYardQ'], ['stationYardQ', 'stationYardE']],
    joins: ['stationYardS', 'stationYardWest', 'stationYardEast'],
  };

  P.finish();
  atlas.done();

  // --- Moving things ---
  function update(dt, player, now = {}) {
    const p = player || io.player;
    // The signal arm and the lever ease toward where they were pulled.
    sig.k += (sig.want - sig.k) * Math.min(1, dt * 3);
    arm.rotation.x = -sig.k * 0.7;
    lever.rotation.x = -0.45 + sig.k * 0.9;
    if (sig.bellT > 0) {
      sig.bellT -= dt;
      if (sig.bellT <= 0) (io.sound?.farBell || io.sound?.chime)?.();
    }
    if (sig.laterT > 0) {
      sig.laterT -= dt;
      if (sig.laterT <= 0) {
        (io.sound?.farBell || io.sound?.chime)?.();
        if (near(p, LEV.x, LEV.z, 30)) io.say?.(W.BELL_LATER);
      }
    }
    // The turntable.
    TT.a += (TT.want - TT.a) * Math.min(1, dt * 0.9);
    deck.rotation.y = TT.a;
    // The trolley: rolls, slows, stops at the ends; whoever stands on it goes with it.
    if (Math.abs(TR.v) > 0.001) {
      const was = TR.x;
      TR.x += TR.v * dt;
      TR.v -= Math.sign(TR.v) * Math.min(Math.abs(TR.v), 0.32 * dt);
      if (TR.x < TR.lo || TR.x > TR.hi) {
        TR.x = Math.max(TR.lo, Math.min(TR.hi, TR.x));
        if (Math.abs(TR.v) > 0.6 && near(p, TR.x, -3, 25)) {
          io.sound?.thud?.();
          io.say?.(endLine());
        }
        TR.v = 0;
        TR.dir = TR.x > (TR.lo + TR.hi) / 2 ? -1 : 1;
      }
      const dx = TR.x - was;
      if (p && Math.abs(dx) > 0 && Math.abs(p.x - was) < 1.0 && Math.abs(p.z + 3) < 0.85) {
        placeAt.x = p.x + dx;
        placeAt.z = p.z;
        placeAt.yaw = p.yaw || 0;
        io.place?.(placeAt);
      }
      TR.rock += Math.abs(dx) * 2.2;
      trolley.position.x = TR.x;
      tPos.x = TR.x;
      pushPos.x = TR.x;
    }
    beam.rotation.x = Math.sin(TR.rock) * 0.28;
    car.update(dt, p, now);
  }
  function reset({ day = 1, minutes = 480 } = {}) {
    sig.want = 0;
    sig.k = 0;
    sig.bellT = -1;
    sig.laterT = -1;
    TR.v = 0;
    car.reset({ day, minutes });
  }
  reset({});

  return { parts: [P], groups, spots, anchors: { trolley: tPos, carriage: car.anchor, signal: new THREE.Vector3(SIG.x, 5.3, SIG.z) }, people: car.people, paths, bays, update, reset };
}

// --- The carriage -----------------------------------------------------------------------------------

const SEATS = ['#a8323a', '#2f6b5a', '#c08a2a', '#3a5a8c', '#7a4a7a', '#c56a3a'];
const CURTAINS = ['#e8d9a8', '#d7607a', '#2f4d66', '#e8c547', '#8fa97f', '#7c2f2c'];
const RUGS = ['#5b3a2c', '#3f4a46', '#6b4a3a', '#2f3d4f', '#4e3a4f', '#5a4a2a'];

function carriage(kit, T, P, atlas, io, spots, groups) {
  const W0 = 16.4;
  const D = 2.9;
  const H = 2.7;
  const t = 0.12;
  const CX = -92;
  const m = kit.frame(CX, -8.5 + D / 2, 0); // front (the door side) faces south, toward the yard
  const comp = (i) => -W0 / 2 + t + i * 2.3; // west edge of compartment i (0 is the last one, at the west end)
  const DOORX = 6.6;
  const windows = [];
  for (let i = 0; i < 6; i++) windows.push({ x: comp(i) + 1.15, w: 1.3, y: 1.6, h: 0.78 });
  windows.push({ x: 7.6, w: 0.5, y: 1.6, h: 0.78 });
  T.room(P, m, {
    w: W0, d: D, h: H, t, doorX: DOORX, doorW: 0.95, doorH: 2.1, windows, wall: '#6e2a26', kind: 'wood', inside: '#b98252', floor: '#6b4c34', floorKind: 'wood',
    ceiling: '#eadfc4', trim: '#d8c79a', plinth: null, roof: 'none', bars: 0,
  });
  // A rounded roof, a dark underframe with its wheels, a cream band at the windows.
  T.put(P, 'roof', '#3b3a38', new THREE.CylinderGeometry(1, 1, W0 + 0.2, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.5, (D + 0.24) / 2).translate(0, H, -D / 2), m);
  for (const s of [0, 1]) {
    const z = s ? -D - 0.012 : 0.012;
    const z2 = s ? -D - 0.02 : 0.02;
    const z3 = s ? -D - 0.026 : 0.026;
    const turn = s ? Math.PI : 0;
    const segs = s ? [[-W0 / 2, W0 / 2]] : [[-W0 / 2, DOORX - 0.6], [DOORX + 0.6, W0 / 2]];
    for (const [a, b] of segs) {
      T.put(P, 'plain', '#2a2826', new THREE.PlaneGeometry(b - a, 0.5).rotateY(turn).translate((a + b) / 2, 0.25, z), m);
      T.put(P, 'plain', '#d8c79a', new THREE.PlaneGeometry(b - a, 0.07).rotateY(turn).translate((a + b) / 2, 2.12, z2), m);
    }
    for (const x of [-6.9, -5.4, 5.4, 6.9]) {
      if (!s && Math.abs(x - DOORX) < 0.8) continue;
      T.put(P, 'metal', '#1d1e1f', new THREE.CircleGeometry(0.42, 14).rotateY(turn).translate(x, 0.42, z2), m);
      T.put(P, 'metal', '#5a5e61', new THREE.CircleGeometry(0.12, 8).rotateY(turn).translate(x, 0.42, z3), m);
    }
    // The ends of the carriage: buffers.
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-0.75, -2.15]) T.put(P, 'metal', '#2a2b2c', new THREE.CylinderGeometry(0.16, 0.16, 0.36, 10).rotateZ(Math.PI / 2).translate(sx * (W0 / 2 + 0.18), 0.85, sz), m);
  }
  for (const zz of [-8.5 + D / 2 - 0.75, -8.5 + D / 2 - 2.15]) {
    P.solid(CX - W0 / 2 - 0.36, CX - W0 / 2, zz - 0.16, zz + 0.16);
    P.solid(CX + W0 / 2, CX + W0 / 2 + 0.36, zz - 0.16, zz + 0.16);
  }
  // The sills under the windows stand out a little.
  for (const q of windows) T.solid(P, m, q.x - q.w / 2 - 0.08, q.x + q.w / 2 + 0.08, -t, 0.12);
  // A step below the door, and the 2ND plates.
  T.box(P, 'metal', '#2f3133', 1.1, 0.1, 0.35, DOORX, 0.05, 0.18, m);
  atlas.board(P, W.SIGN_CARRIAGE, 0.7, 0.4, 1, 1.0, 0, 0, { bg: '#d8c79a', fg: '#2a2c30', frame: false, m, x: 5.1, y: 1.0, z: 0.02 });
  atlas.board(P, W.SIGN_CARRIAGE, 0.7, 0.4, 1, 1.0, 0, 0, { bg: '#d8c79a', fg: '#2a2c30', frame: false, m, x: -4.0, y: 1.0, z: 0.02 });

  // Inside: the corridor along the front (local z -t..-1.0), six compartments behind it.
  const ZP = -1.0; // the corridor partition
  const ZB = -D + t; // the inside of the back wall
  const doorW = 0.9;
  for (let i = 0; i < 6; i++) {
    const x0 = comp(i);
    const x1 = x0 + 2.3;
    const xc = (x0 + x1) / 2;
    // Partition with a doorway in the middle: wood below, open above with a frame.
    for (const [a, b] of [[x0, xc - doorW / 2], [xc + doorW / 2, x1]]) {
      T.slab(P, 'wood', '#8a5a36', a, b, 0, 1.0, ZP - 0.03, ZP + 0.03, m);
      T.slab(P, 'wood', '#8a5a36', a, b, 2.05, H, ZP - 0.03, ZP + 0.03, m);
      for (const x of [a + 0.03, b - 0.03]) T.slab(P, 'wood', '#6e4426', x - 0.03, x + 0.03, 1.0, 2.05, ZP - 0.035, ZP + 0.035, m);
      T.solid(P, m, a, b, ZP - 0.03, ZP + 0.03);
    }
    T.slab(P, 'wood', '#8a5a36', xc - doorW / 2, xc + doorW / 2, 2.05, H, ZP - 0.03, ZP + 0.03, m);
    // A divider at the east end of each compartment (the west end of the first is the end wall).
    T.slab(P, 'wood', '#8a5a36', x1 - 0.04, x1 + 0.04, 0, H, ZB, ZP, m);
    T.solid(P, m, x1 - 0.04, x1 + 0.04, ZB, ZP);
    // Two benches facing each other.
    const seat = SEATS[i];
    for (const s of [0, 1]) {
      const a = s ? x1 - 0.6 : x0 + 0.04;
      const b = s ? x1 - 0.04 : x0 + 0.6;
      const back = s ? [x1 - 0.18, x1 - 0.04] : [x0 + 0.04, x0 + 0.18];
      T.slab(P, 'wood', '#4a3424', a, b, 0, 0.36, ZB, ZP - 0.06, m);
      T.slab(P, 'cloth', seat, a, b, 0.36, 0.48, ZB, ZP - 0.06, m);
      T.slab(P, 'cloth', seat, back[0], back[1], 0.48, 1.22, ZB, ZP - 0.06, m);
      T.slab(P, 'cloth', T.tone(seat, 0.8), back[0] - 0.01, back[1] + 0.01, 1.0, 1.12, ZB, ZP - 0.06, m);
      T.solid(P, m, a, b, ZB, ZP - 0.06);
      // The luggage rack above.
      for (const z of [ZB + 0.1, ZB + 0.42]) T.slab(P, 'metal', '#c9a44a', a, b, 1.96, 1.99, z - 0.01, z + 0.01, m);
      // Coat hooks on the divider, by the window.
      T.box(P, 'metal', '#c9a44a', 0.05, 0.05, 0.08, s ? x1 - 0.09 : x0 + 0.09, 1.55, ZB + 0.25, m);
    }
    // The window at the back with its curtains, and a little table under it.
    T.plane(P, 'plain', '#a9bcc2', 1.3, 0.78, xc, 1.6, ZB + 0.004, m);
    for (const s of [-1, 1]) T.plane(P, 'cloth', CURTAINS[i], 0.36, 0.9, xc + s * 0.55, 1.58, ZB + 0.02, m);
    T.plane(P, 'cloth', CURTAINS[i], 1.5, 0.14, xc, 2.0, ZB + 0.024, m);
    T.slab(P, 'wood', '#7a5236', xc - 0.28, xc + 0.28, 0.68, 0.72, ZB, ZB + 0.32, m);
    T.solid(P, m, xc - 0.28, xc + 0.28, ZB, ZB + 0.32);
    T.put(P, 'cloth', RUGS[i], new THREE.PlaneGeometry(1.1, ZP - ZB - 0.1).rotateX(-Math.PI / 2).translate(xc, 0.016, (ZP + ZB) / 2), m);
    // Lamps on the ceiling.
    T.box(P, 'glow', '#f6e3b4', 0.3, 0.05, 0.3, xc, H - 0.05, (ZP + ZB) / 2, m);
  }
  // The back windows from outside.
  for (let i = 0; i < 6; i++) T.plane(P, 'plain', '#46525d', 1.3, 0.78, 0, 1.6, 0, kit.frame(CX + comp(i) + 1.15, -8.5 - D / 2 - 0.006, Math.PI));
  // Corridor: brass rail under the windows, lamps.
  T.slab(P, 'metal', '#c9a44a', -W0 / 2 + 0.2, 5.6, 1.12, 1.15, -t - 0.06, -t - 0.03, m);
  T.solid(P, m, -W0 / 2 + 0.2, 5.6, -t - 0.06, -t);
  for (let i = 0; i < 6; i++) T.box(P, 'glow', '#f6e3b4', 0.22, 0.04, 0.22, comp(i) + 1.15, H - 0.05, -0.55, m);

  // What is in each compartment. 0 (the last one, at the west end): the page from the manual.
  const cx = (i) => comp(i) + 1.15;
  T.box(P, 'plain', '#efe6cc', 0.24, 0.005, 0.32, cx(0) + 0.05, 0.725, ZB + 0.16, m);
  T.box(P, 'plain', '#3a3a38', 0.5, 0.06, 0.18, cx(0) - 0.2, 2.03, ZB + 0.26, m); // an umbrella on the rack
  // 1: the glove on the seat.
  T.box(P, 'cloth', '#6b4528', 0.12, 0.03, 0.2, comp(1) + 0.32, 0.5, ZB + 0.6, m);
  T.box(P, 'cloth', '#6b4528', 0.03, 0.025, 0.07, comp(1) + 0.38, 0.5, ZB + 0.45, m);
  // 2: a blanket and a pillow; somebody sleeps here at night.
  T.slab(P, 'cloth', '#7f6a8a', comp(2) + 1.72, comp(2) + 2.24, 0.48, 0.58, ZB + 0.1, ZP - 0.2, m);
  T.box(P, 'cloth', '#e9e4d6', 0.3, 0.12, 0.4, comp(2) + 1.98, 0.62, ZP - 0.4, m);
  T.box(P, 'plain', '#3d6b8a', 0.12, 0.2, 0.12, cx(2), 0.82, ZB + 0.15, m); // a jar of water
  // 3: a newspaper and a hat.
  T.box(P, 'plain', '#dad5c8', 0.4, 0.01, 0.3, comp(3) + 0.32, 0.49, ZB + 0.9, m);
  T.put(P, 'cloth', '#3b3430', new THREE.CylinderGeometry(0.12, 0.13, 0.12, 12).translate(cx(3) + 0.5, 2.06, ZB + 0.26), m);
  // 4: a suitcase on the rack, dead flowers in a jar.
  T.box(P, 'wood', '#8a5a3a', 0.6, 0.22, 0.34, cx(4) - 0.6, 2.11, ZB + 0.26, m);
  T.box(P, 'plain', '#b9c4c4', 0.1, 0.18, 0.1, cx(4), 0.81, ZB + 0.15, m);
  T.box(P, 'leaf', '#8a7a4a', 0.18, 0.2, 0.18, cx(4), 1.0, ZB + 0.15, m);
  // 5: a thermos and a cup, a book left open.
  T.put(P, 'metal', '#2f6b5a', new THREE.CylinderGeometry(0.05, 0.05, 0.28, 10).translate(cx(5) - 0.12, 0.86, ZB + 0.15), m);
  T.box(P, 'plain', '#f0ece0', 0.07, 0.08, 0.07, cx(5) + 0.1, 0.76, ZB + 0.12, m);
  T.box(P, 'plain', '#7c2f2c', 0.26, 0.03, 0.18, comp(5) + 1.95, 0.5, ZB + 0.8, m);
  // The vestibule: coat hooks, one hanger.
  for (let k = 0; k < 5; k++) T.box(P, 'metal', '#c9a44a', 0.04, 0.05, 0.1, 6.0 + k * 0.4, 1.75, ZB + 0.05, m);
  T.bar(P, 'wood', '#a88a62', 0.012, [6.4 - 0.18, 1.6, ZB + 0.03], [6.4 + 0.18, 1.6, ZB + 0.03], m);

  const w = (x, y, z) => kit.worldOf(m, x, y, z);
  const manualAgain = cycler(W.MANUAL_AGAIN);
  let readManual = 0;
  spots.push({
    id: 'stationYard:manual', pos: w(cx(0) + 0.05, 0.75, ZB + 0.16), radius: 1.9, label: W.LABELS.manual,
    use() {
      readManual += 1;
      io.sound?.paper?.();
      io.read?.({ kind: W.MANUAL.kind, title: W.MANUAL.title, lines: W.MANUAL.lines.slice() });
      io.clue?.('same.manual');
      if (readManual > 1) io.say?.(manualAgain());
    },
  });
  const gloveLine = cycler(W.GLOVE);
  spots.push({ id: 'stationYard:glove', pos: w(comp(1) + 0.32, 0.5, ZB + 0.6), radius: 1.9, label: W.LABELS.glove, use() { io.say?.(gloveLine()); } });
  const hookLine = cycler(W.HOOKS);
  spots.push({ id: 'stationYard:hooks', pos: w(6.8, 1.7, ZB + 0.08), radius: 2.0, label: W.LABELS.hooks, use() { io.say?.(hookLine()); } });
  const seatLine = cycler(W.SEAT);
  let sits = 0;
  spots.push({
    id: 'stationYard:seat', pos: w(comp(3) + 0.32, 0.5, ZB + 0.5), radius: 2.0, label: W.LABELS.seat,
    use() {
      sits += 1;
      if (sits % 3 === 0) io.wait?.({ text: W.SEAT_WAIT.text, minutes: W.SEAT_WAIT.minutes });
      else io.say?.(seatLine());
    },
  });

  // At night: a warm light in the windows, and somebody asleep in compartment 2 who is on no list.
  const nightGlow = solo(kit, 'stationYard:carriageNight', (Q) => {
    for (let i = 1; i < 4; i++) T.put(Q, 'glow', '#ffd9a0', new THREE.PlaneGeometry(1.2, 0.7).rotateY(Math.PI).translate(cx(i), 1.6, -D - 0.02));
    T.put(Q, 'glow', '#ffd9a0', new THREE.PlaneGeometry(1.2, 0.7).translate(cx(2), 1.6, ZB + 0.03));
  }, kit.mats['t:glow']);
  nightGlow.applyMatrix4(m);
  nightGlow.visible = false;
  groups.push(nightGlow);
  const bed = w(cx(2) + 0.55, 0, (ZP + ZB) / 2 + 0.1);
  let sleeper = null;
  const sayLine = cycler(W.SLEEPER_LINES);
  let spoke = -1;
  const people = [{
    id: 'stationYard:sleeper', kind: 'guest', opts: { ...PEOPLE.adult(171) }, character: 'citizen', role: 'adult', place: 'street', errand: '', talk: true, box: null, carry: null,
    start(a, { minutes = 0 } = {}) {
      sleeper = a;
      a.home = bed;
    },
    drive(a, dt, tl) {
      const night = NIGHT(tl.minutes ?? io.minutes?.() ?? 0);
      if (night && a.hidden && !tl.inView(bed.x, bed.z, 0.2) && tl.distP(bed.x, bed.z) > 6) {
        tl.show(a, bed.x, bed.z, Math.PI / 2);
        a.person?.sit?.(true);
        a.sitting = true;
      } else if (!night && !a.hidden && !tl.inView(bed.x, bed.z, 0.2) && tl.distP(bed.x, bed.z) > 6) {
        a.person?.sit?.(false);
        a.sitting = false;
        tl.hide(a);
      }
      if (!a.hidden) {
        const d = tl.distP(a.x, a.z);
        if (d < 2.4) {
          tl.lookAtPlayer(a, false);
          const day = tl.day ?? 1;
          if (spoke !== day) {
            spoke = day;
            tl.say(a, sayLine(), W.SLEEPER_SPEAKER);
          }
        }
      }
    },
  }];

  return {
    people,
    anchor: w(0, 1.6, -1.45),
    update(dt, p, now) {
      nightGlow.visible = NIGHT(now.minutes ?? io.minutes?.() ?? 0);
    },
    reset() {
      spoke = -1;
    },
  };
}

// --- The sidings --------------------------------------------------------------------------------------

export function buildSidings(kit, { io = {}, rng = Math.random, tools } = {}) {
  const T = tools;
  const L = LOTS.sidings; // x -103.5..-80.5, z -41..-12.5
  const P = kit.part('sidings');
  const atlas = createAtlas(kit, T, 'sidings:atlas', 512);
  const spots = [];
  const groups = [];
  const rnd = seededRandom(9031);

  T.flat(P, 'dirt', '#857e72', L.x0, L.x1, L.z1, L.z0, 0.003);
  P.walk(-101.0, -80.0, -40.85, -12.0);
  P.walk(-103.4, -101.0, -40.85, -35.2);
  P.walk(-103.4, -101.0, -18.8, -12.0);
  T.tufts(P, -103, -81, -40.5, -13, { n: 170, colour: '#7a8d58', seed: 11 });
  T.flowers(P, -100, -82, -40.6, -38.2, { n: 20, colours: ['#e8c547', '#f0ece0', '#d7607a'], seed: 12, h: 0.12 });

  // --- The tunnel mouth on the west edge: a stone portal with an arch, dark inside, and in
  // front of it three walls, the same, each built in front of the last ---
  const TZ = -27;
  const AR = 2.7; // half the arch's width; the arch is round above y 3.6
  const AY = 3.6;
  const PX = -101.6; // the face of the portal
  const stone = '#8a7f6e';
  T.slab(P, 'stone', stone, -103.5, PX, 0, 8.4, -35, TZ - AR);
  T.slab(P, 'stone', stone, -103.5, PX, 0, 8.4, TZ + AR, -19);
  for (let k = 0; k < 10; k++) {
    const y0 = AY + k * 0.3;
    const half = Math.sqrt(Math.max(0, AR * AR - (y0 + 0.15 - AY) ** 2));
    T.slab(P, 'stone', stone, -103.5, PX, y0, y0 + 0.3, TZ - AR, TZ - half);
    T.slab(P, 'stone', stone, -103.5, PX, y0, y0 + 0.3, TZ + half, TZ + AR);
  }
  T.slab(P, 'stone', stone, -103.5, PX, AY + 3.0, 8.4, TZ - AR, TZ + AR);
  T.plane(P, 'plain', '#0d0e10', AR * 2, 8, 0, 4, 0, kit.frame(-103.3, TZ, Math.PI / 2));
  // The ring of the arch, the cornice, the stones.
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    const g = new THREE.BoxGeometry(0.3, 0.42, 0.62).rotateX(-a + Math.PI / 2).translate(PX + 0.12, AY + Math.sin(a) * (AR + 0.3), TZ + Math.cos(a) * (AR + 0.3));
    T.put(P, 'stone', i === 6 ? '#b0a690' : '#9d927e', g);
  }
  for (const s of [-1, 1]) T.slab(P, 'stone', '#9d927e', PX, PX + 0.14, 0, AY, TZ + s * (AR + 0.05) - 0.3, TZ + s * (AR + 0.05) + 0.3);
  T.slab(P, 'stone', '#6c665c', PX, PX + 0.35, 8.1, 8.6, -35.3, -18.7);
  for (let r = 1; r < 9; r++) T.slab(P, 'plain', '#7a705f', PX, PX + 0.01, r * 0.9, r * 0.9 + 0.03, -35, -19);
  P.solid(-103.5, PX, -35, TZ - AR);
  P.solid(-103.5, PX, TZ + AR, -19);
  P.footprint(-103.5, PX, -35, -19);
  // Wing walls along the edge.
  T.wall(P, -103.3, -35, -103.3, -41, { h: 2.2, t: 0.3, kind: 'stone', colour: stone, cap: '#9d927e' });
  T.wall(P, -103.3, -19, -103.3, -12.6, { h: 2.2, t: 0.3, kind: 'stone', colour: stone, cap: '#9d927e' });
  // Three walls, exactly alike, one in the arch and two more in front of it, the same date on each.
  const dirt = ['#4a403a', '#8b857b', '#cfc8b8'];
  [PX - 0.2, PX + 2.6, PX + 5.4].forEach((x, i) => {
    const c = dirt[i];
    T.slab(P, 'brick', c, x, x + 0.32, 0, 3.4, TZ - AR, TZ + AR);
    T.slab(P, 'stone', T.tone(c, 1.08), x - 0.04, x + 0.36, 3.4, 3.5, TZ - AR - 0.04, TZ + AR + 0.04);
    for (let r = 1; r < 9; r++) T.slab(P, 'plain', T.tone(c, 0.84), x + 0.32, x + 0.325, r * 0.37, r * 0.37 + 0.025, TZ - AR, TZ + AR);
    atlas.board(P, W.WALL_DATES[i], 3.0, 0.4, x + 0.33, 2.25, TZ, Math.PI / 2, { bg: null, fg: i === 0 ? '#e8e2d2' : '#3a3c40', frame: false });
    atlas.board(P, W.WALL_SMALL[i], 1.4, 0.18, x + 0.33, 1.85, TZ, Math.PI / 2, { bg: null, fg: i === 0 ? '#e8e2d2' : '#3a3c40', frame: false });
    P.solid(x, x + 0.32, TZ - AR, TZ + AR);
    if (i > 0) for (const s of [-1, 1]) T.slab(P, 'brick', T.tone(c, 0.9), x - 0.05, x + 0.37, 0, 3.55, TZ + s * AR - 0.18, TZ + s * AR + 0.18);
    if (i > 0) for (const s of [-1, 1]) P.solid(x - 0.05, x + 0.37, TZ + s * AR - 0.18, TZ + s * AR + 0.18);
  });
  // Leftover bricks, a bucket.
  for (let i = 0; i < 6; i++) T.box(P, 'brick', '#cfc8b8', 0.22, 0.07, 0.1, -95.2 + (i % 3) * 0.24, 0.035 + Math.floor(i / 3) * 0.07, -23.4 + (i % 2) * 0.12);
  T.rod(P, 'metal', '#5b6066', 0.15, 0.28, -94.3, 0.14, -23.0, null, 10, 0.17);
  P.solid(-94.47, -94.13, -23.17, -22.83);
  const wallsRead = { ...W.WALLS };
  spots.push({ id: 'sidings:walls', pos: new THREE.Vector3(PX + 5.75, 2.1, TZ), radius: 3.6, minDot: 0.7, label: W.LABELS.walls, use() { io.read?.(wallsRead); } });
  const knockLine = cycler(W.KNOCK_WALL);
  spots.push({ id: 'sidings:knock', pos: new THREE.Vector3(PX + 5.73, 1.2, TZ + 1.3), radius: 1.8, label: W.LABELS.knockWall, use() { io.sound?.knock?.(); io.say?.(knockLine()); } });

  // Track C from the walls to a buffer; track D with the goods wagon, along the den.
  track(T, P, PX + 0.15, -84.4, TZ, rnd);
  bufferStop(T, P, atlas, -83.9, TZ, 1);
  track(T, P, -101, -84.4, -35.4, rnd);
  bufferStop(T, P, atlas, -83.9, -35.4, 1);
  track(T, P, -101, -84.4, -17.5, rnd);
  bufferStop(T, P, atlas, -83.9, -17.5, 1);
  for (const [x, z, n, seed] of [[-88, -22, 5, 5], [-92.5, -31.2, 3, 6]]) sleeperStack(T, P, x, z, n, seededRandom(seed * 7));
  // The goods wagon: a closed van, door open toward the yard.
  const WG = { x0: -98, x1: -90.6, z0: -36.7, z1: -34.1, h: 3.1 };
  T.slab(P, 'wood', '#6d4a36', WG.x0, WG.x1, 0.55, WG.h, WG.z0, WG.z1);
  T.slab(P, 'plain', '#2a2826', WG.x0 + 0.3, WG.x1 - 0.3, 0, 0.55, WG.z0 + 0.1, WG.z1 - 0.1);
  T.put(P, 'roof', '#4a4744', new THREE.CylinderGeometry(1, 1, WG.x1 - WG.x0 + 0.2, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.3, 1.45).translate((WG.x0 + WG.x1) / 2, WG.h, (WG.z0 + WG.z1) / 2));
  for (let x = WG.x0 + 0.5; x < WG.x1; x += 0.7) T.box(P, 'wood', '#5e3e2c', 0.06, WG.h - 0.6, 0.04, x, (WG.h + 0.55) / 2, WG.z1 + 0.02);
  T.plane(P, 'dark', '#101215', 1.6, 1.9, (WG.x0 + WG.x1) / 2, 1.6, WG.z1 + 0.025);
  T.box(P, 'wood', '#6d4a36', 1.7, 2.0, 0.06, (WG.x0 + WG.x1) / 2 + 1.75, 1.6, WG.z1 + 0.08);
  for (const x of [WG.x0 + 1.1, WG.x1 - 1.1]) {
    for (const z of [WG.z0 - 0.01, WG.z1 + 0.01]) T.put(P, 'metal', '#1d1e1f', new THREE.CircleGeometry(0.4, 12).rotateY(z > WG.z0 ? 0 : Math.PI).translate(x, 0.4, z));
  }
  P.solid(WG.x0, WG.x1, WG.z0, WG.z1 + 0.11);
  P.footprint(WG.x0, WG.x1, WG.z0, WG.z1);
  const wagonLine = cycler(W.WAGON);
  spots.push({ id: 'sidings:wagon', pos: new THREE.Vector3((WG.x0 + WG.x1) / 2, 1.5, WG.z1), radius: 2.2, label: W.LABELS.wagon, use() { io.say?.(wagonLine()); } });

  // --- The fence at the back (the staff car park behind it), with a hole low down ---
  const FZ = -40.92;
  const HOLE = { x0: -89.85, x1: -89.0, h: 0.62 };
  T.fence(P, -103.3, FZ, HOLE.x0, FZ, { kind: 'board', h: 1.9, colour: '#8f8270' });
  T.fence(P, HOLE.x1, FZ, -77.25, FZ, { kind: 'board', h: 1.9, colour: '#8f8270' });
  for (let i = 0; i < 4; i++) T.box(P, 'wood', '#8f8270', 0.2, 1.9 - HOLE.h, 0.025, HOLE.x0 + 0.11 + i * 0.21, HOLE.h + (1.9 - HOLE.h) / 2, FZ);
  T.box(P, 'wood', '#a69a86', 0.2, 0.62, 0.025, HOLE.x1 + 0.3, 0.31, FZ + 0.045); // the loose board, put aside
  P.solid(HOLE.x0, HOLE.x1, FZ - 0.035, FZ + 0.035);
  // --- The den: between the wagon and the fence ---
  const DEN = { x0: -98, x1: -86.4, z0: -40.85, z1: -36.9 };
  T.flat(P, 'cloth', '#9a6a4a', -96.5, -89, -40.6, -37.4, 0.012); // an old rug
  T.put(P, 'cloth', '#3f6a8a', new THREE.BoxGeometry(6.4, 0.03, 2.6).rotateX(-0.25).translate(-94.0, 2.25, -39.6));
  for (const x of [-97.0, -91.0]) T.box(P, 'wood', '#7a6a55', 0.08, 2.6, 0.08, x, 1.3, -38.4);
  // Pallets for a wall at the west end, crates for seats, the lantern on a crate.
  T.pallet(P, null, -97.6, -39.4, { w: 0.9, d: 2.2 });
  T.pallet(P, null, -97.6, -39.4, { y: 0.14, w: 0.9, d: 2.2, hard: false });
  T.crate(P, null, -93.4, -39.3, { w: 0.6, h: 0.4, d: 0.5, colour: '#c08a2a' });
  T.crate(P, null, -91.6, -38.6, { w: 0.5, h: 0.36, d: 0.45, colour: '#4f6b57' });
  T.crate(P, null, -90.2, -39.9, { w: 0.55, h: 0.38, d: 0.45, colour: '#b4946a' });
  T.box(P, 'metal', '#2f3234', 0.16, 0.24, 0.16, -93.4, 0.52, -39.3);
  const lanternGlow = solo(kit, 'sidings:lantern', (Q) => T.box(Q, 'glow', '#ffd27a', 0.12, 0.16, 0.12, 0, 0, 0), kit.mats['t:glow']);
  lanternGlow.position.set(-93.4, 0.53, -39.3);
  groups.push(lanternGlow);
  // Drawings pinned to the inside of the fence, the sign, the list of doors on the wagon.
  W.DEN_DRAWINGS.forEach((lines, i) => {
    atlas.hand(P, lines, 0.55, 0.42, -96.2 + i * 1.55, 1.25 + (i % 2) * 0.15, FZ + 0.05, 0, { seed: i + 3, bg: ['#f3ecd8', '#e8f0f4', '#fbf2c8', '#f4e1e1'][i] });
  });
  atlas.hand(P, W.DEN_SIGN, 1.1, 0.6, -86.5, 1.5, -38.8, Math.PI / 2, { seed: 9, bg: '#d8c79a', fg: '#7c2f2c', size: 22 });
  // Bunting under the tarp.
  const FLAG = ['#d7607a', '#e8c547', '#3a6fb0', '#8fbf5a', '#e07a2f', '#f0ece0'];
  for (let i = 0; i < 18; i++) {
    const x = -97 + i * 0.34;
    const g = new THREE.BufferGeometry();
    const y = 2.05 - Math.sin((i / 17) * Math.PI) * 0.25;
    T.put(P, 'cloth', FLAG[i % FLAG.length], new THREE.ConeGeometry(0.1, 0.22, 3).rotateX(Math.PI).translate(x, y - 0.11, -38.45));
    g.dispose();
  }
  T.bar(P, 'plain', '#e8e2d2', 0.006, [-97, 2.05, -38.45], [-91, 2.05, -38.45]);
  T.box(P, 'wood', '#7a6a55', 0.06, 1.3, 0.06, -86.56, 0.65, -38.8);
  P.solid(-86.6, -86.45, -39.37, -38.23);
  atlas.hand(P, W.DOORS_LIST.lines.map((s) => s.split(' - ')[0]), 0.5, 0.66, -92.4, 1.45, WG.z0 - 0.02, Math.PI, { seed: 4, bg: '#f3ecd8', size: 20 });
  const denLine = cycler(W.DEN);
  spots.push({ id: 'sidings:denSign', pos: new THREE.Vector3(-86.5, 1.5, -38.8), radius: 2.2, label: W.LABELS.den, use() { io.say?.(denLine()); } });
  spots.push({ id: 'sidings:doors', pos: new THREE.Vector3(-92.4, 1.45, WG.z0), radius: 2.0, label: W.LABELS.doors, use() { io.sound?.paper?.(); io.read?.({ ...W.DOORS_LIST, lines: W.DOORS_LIST.lines.slice() }); } });
  let drawn = 0;
  spots.push({
    id: 'sidings:drawings', pos: new THREE.Vector3(-93.9, 1.3, FZ + 0.05), radius: 2.4, minDot: 0.6, label: W.LABELS.drawings,
    use() {
      const line = W.DRAWINGS[drawn % W.DRAWINGS.length];
      drawn += 1;
      io.say?.(line);
      if (line.includes('4001')) io.number?.('4001');
    },
  });
  let lit = false;
  const onLine = cycler(W.LANTERN_ON);
  const offLine = cycler(W.LANTERN_OFF);
  spots.push({
    id: 'sidings:lantern', pos: new THREE.Vector3(-93.4, 0.55, -39.3), radius: 1.9, label: () => (lit ? W.LABELS.lanternOff : W.LABELS.lantern),
    use() {
      lit = !lit;
      io.sound?.click?.();
      io.say?.(lit ? onLine() : offLine());
    },
  });
  spots.push({
    id: 'sidings:hole', pos: new THREE.Vector3(-89.42, 0.3, FZ + 0.1), radius: 1.6, low: true, label: W.LABELS.hole,
    use() {
      io.place?.({ x: -89.42, z: FZ - 0.9, yaw: 0 });
      io.say?.(W.HOLE_OUT);
    },
  });

  const paths = {
    nodes: { sidingsS: { x: -85.5, z: -12.6 }, sidingsN: { x: -85.5, z: -32.5 }, sidingsW: { x: -99, z: -31.5 } },
    edges: [['sidingsS', 'sidingsN'], ['sidingsN', 'sidingsW']],
    joins: ['sidingsS'],
  };
  P.finish();
  atlas.done();
  return {
    parts: [P], groups, spots, paths,
    anchors: { den: new THREE.Vector3(-93, 1, -39), tunnel: new THREE.Vector3(PX + 2, 2.5, TZ) },
    update(dt, player, now = {}) {
      lanternGlow.visible = lit || (NIGHT(now.minutes ?? 0) && (now.day ?? 1) % 3 === 0);
    },
    reset() {
      lit = false;
    },
  };
}

// --- Parts used by both lots -------------------------------------------------------------------------

// Two rusty rails on sleepers along x at z, with ballast between.
function track(T, P, x0, x1, z, rnd) {
  T.flat(P, 'dirt', '#6f685e', x0, x1, z - 1.5, z + 1.5, 0.006);
  for (const s of [-0.72, 0.72]) {
    T.slab(P, 'metal', '#7a4e36', x0, x1, 0, 0.12, z + s - 0.035, z + s + 0.035);
    T.slab(P, 'metal', '#9a8a7a', x0, x1, 0.12, 0.13, z + s - 0.03, z + s + 0.03);
  }
  for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.65) {
    const j = (rnd() - 0.5) * 0.06;
    T.box(P, 'wood', rnd() < 0.15 ? '#3a3028' : '#5a4a3c', 0.24, 0.07, 2.5, x + j, 0.035, z + j);
  }
}
function bufferStop(T, P, atlas, x, z, dir) {
  T.slab(P, 'metal', '#a63a2c', x - 0.15, x + 0.15, 0, 1.0, z - 1.0, z + 1.0);
  T.slab(P, 'plain', '#f0ece0', x - 0.16, x + 0.16, 0.7, 0.86, z - 1.0, z + 1.0);
  for (const s of [-0.72, 0.72]) T.put(P, 'metal', '#2a2b2c', new THREE.CylinderGeometry(0.17, 0.17, 0.4, 10).rotateZ(Math.PI / 2).translate(x - dir * 0.35, 0.78, z + s));
  T.bar(P, 'metal', '#6e3a2c', 0.06, [x + 0.15, 0.95, z], [x + 1.2, 0.05, z]);
  P.solid(x - 0.15, x + 0.15, z - 1.0, z + 1.0);
  for (const s of [-0.72, 0.72]) P.solid(x - 0.55, x - 0.15, z + s - 0.17, z + s + 0.17);
  P.solid(x + 0.15, x + 0.95, z - 0.07, z + 0.07);
}
function sleeperStack(T, P, x, z, n, rnd) {
  for (let i = 0; i < n; i++) {
    const along = i % 2 === 0;
    for (let k = 0; k < 4; k++) {
      const off = (k - 1.5) * 0.28;
      const c = rnd() < 0.3 ? '#3e342b' : '#55463a';
      if (along) T.box(P, 'wood', c, 2.5, 0.14, 0.24, x + (rnd() - 0.5) * 0.06, 0.07 + i * 0.145, z + off);
      else T.box(P, 'wood', c, 0.24, 0.14, 1.1, x + off * 1.6 + (rnd() - 0.5) * 0.04, 0.07 + i * 0.145, z);
    }
  }
  P.solid(x - 1.25, x + 1.25, z - 0.55, z + 0.55);
}
// A platform bench, its back to the yard, facing the rails.
function bench(T, P, x, z) {
  T.box(P, 'wood', '#6e4a32', 1.8, 0.06, 0.45, x, 0.6, z);
  T.box(P, 'wood', '#6e4a32', 1.8, 0.36, 0.05, x, 0.86, z + 0.22);
  for (const s of [-0.8, 0.8]) T.box(P, 'metal', '#2f3d38', 0.06, 0.6, 0.45, x + s, 0.3, z);
  P.solid(x - 0.9, x + 0.9, z - 0.23, z + 0.25);
}
function oldLamp(T, P, x, z) {
  T.rod(P, 'metal', '#2f3d38', 0.08, 3.3, x, 1.65, z, null, 8, 0.06);
  P.solid(x - 0.08, x + 0.08, z - 0.08, z + 0.08);
  T.box(P, 'metal', '#2f3d38', 0.3, 0.06, 0.3, x, 3.33, z);
  T.box(P, 'glow', '#f6e3b4', 0.22, 0.32, 0.22, x, 3.52, z);
  T.put(P, 'metal', '#2f3d38', new THREE.ConeGeometry(0.22, 0.2, 4).rotateY(Math.PI / 4).translate(x, 3.78, z));
}
function barrow(T, P, x, z) {
  T.box(P, 'wood', '#7a5b3c', 1.6, 0.06, 0.8, x, 0.55, z);
  for (const s of [-1, 1]) T.box(P, 'wood', '#5e452e', 1.6, 0.18, 0.04, x, 0.66, z + s * 0.38);
  T.put(P, 'metal', '#2b2c2d', new THREE.CylinderGeometry(0.25, 0.25, 0.9, 12).rotateX(Math.PI / 2).translate(x - 0.4, 0.25, z));
  T.bar(P, 'metal', '#2b2c2d', 0.02, [x + 0.8, 0.55, z - 0.3], [x + 1.4, 1.0, z - 0.3]);
  T.bar(P, 'metal', '#2b2c2d', 0.02, [x + 0.8, 0.55, z + 0.3], [x + 1.4, 1.0, z + 0.3]);
  T.box(P, 'cloth', '#8a6a47', 0.5, 0.3, 0.4, x - 0.2, 0.73, z);
  T.box(P, 'wood', '#a6855a', 0.4, 0.22, 0.32, x + 0.35, 0.69, z + 0.05);
  P.solid(x - 0.8, x + 0.8, z - 0.46, z + 0.46);
  for (const s of [-0.3, 0.3]) P.solid(x + 0.8, x + 1.42, z + s - 0.04, z + s + 0.04);
}
// Bright broken tiles, every one different, in a strip; `grey`: a stretch grouted over.
function brokenTiles(T, P, x0, x1, z0, z1, y, rnd, { grey = null } = {}) {
  const COL = ['#e8c547', '#d7607a', '#2f9a8a', '#3a6fb0', '#e07a2f', '#8fbf5a', '#b2456e', '#f0ece0', '#5b3a6b', '#d8a021', '#1d6a72', '#c9775a'];
  T.flat(P, 'plain', '#d9d4c6', x0, x1, z0, z1, y - 0.003);
  const s = 0.15;
  for (let x = x0; x < x1 - s * 0.5; x += s) {
    for (let z = z0; z < z1 - s * 0.5; z += s) {
      const g = grey && x > grey[0] && x < grey[1];
      const w = s * (0.7 + rnd() * 0.22);
      const d = s * (0.7 + rnd() * 0.22);
      const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY((rnd() - 0.5) * 0.5).translate(x + s / 2 + (rnd() - 0.5) * 0.02, y, z + s / 2 + (rnd() - 0.5) * 0.02);
      T.put(P, 'plain', g ? (rnd() < 0.5 ? '#8c8a85' : '#96938d') : COL[Math.floor(rnd() * COL.length) % COL.length], geo, null, () => 0.9 + rnd() * 0.2);
    }
  }
}

// --- Helpers for both files ----------------------------------------------------------------------------

// A mesh that moves (an arm, a barrier, a trolley): drawn with the town kit's calls into a list,
// merged into one mesh with one material (all the kit's kinds share a white, vertex-coloured one).
export function solo(kit, name, fill, material = null) {
  const list = [];
  const Q = {
    name,
    push: (key, geo) => {
      list.push(geo);
      return geo;
    },
    plane: (key, w, h, x, y, z, m) => {
      const g = new THREE.PlaneGeometry(w, h).translate(x, y, z);
      if (m) g.applyMatrix4(m);
      list.push(g);
      return g;
    },
    solid() {},
    walk() {},
    footprint() {},
  };
  fill(Q);
  const alike = list.map((g) => {
    const h = g.index ? g.toNonIndexed() : g;
    if (!h.attributes.color) {
      const c = new Float32Array(h.attributes.position.count * 3).fill(1);
      h.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    if (!h.attributes.uv) h.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(h.attributes.position.count * 2), 2));
    return h;
  });
  const merged = mergeGeometries(alike, false);
  list.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, material || kit.mats['t:metal']);
  mesh.name = name;
  return mesh;
}

// All the words of one lot on one picture, so that every sign there is one draw call.
// board(P, lines, w, h, x, y, z, rotY, opts) puts printed words; hand(...) handwriting.
export function createAtlas(kit, T, key, size = 1024) {
  const [c, g] = makeCanvas(size, size);
  g.clearRect(0, 0, size, size);
  const tex = toTexture(c);
  kit.mat(key, '#ffffff', { map: kit.keepTex(tex), transparent: false, alphaTest: 0.3 });
  let cx = 0;
  let cy = 0;
  let row = 0;
  const cells = new Map();
  function cell(id, w, h, draw) {
    if (cells.has(id)) return cells.get(id);
    if (cx + w > size) {
      cx = 0;
      cy += row;
      row = 0;
    }
    const r = { u0: (cx + 1) / size, u1: (cx + w - 1) / size, v0: 1 - (cy + h - 1) / size, v1: 1 - (cy + 1) / size };
    draw(g, cx, cy, w, h);
    cx += w;
    row = Math.max(row, h);
    cells.set(id, r);
    return r;
  }
  function plane(P, r, w, h, x, y, z, rotY, m = null, lying = null) {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
    if (lying != null) geo.rotateX(-Math.PI / 2).rotateY(lying).translate(x, y, z);
    else geo.rotateY(rotY).translate(x, y, z);
    if (m) geo.applyMatrix4(m);
    if (P.isObject3D) {
      const mesh = new THREE.Mesh(geo, kit.mats[key]);
      mesh.name = `${key}:solo`;
      P.add(mesh);
      return mesh;
    }
    return P.push(key, geo);
  }
  const dens = size >= 1024 ? 200 : 150; // pixels a metre
  const px = (w, h) => [Math.min(size / 2, Math.max(64, Math.round(w * dens))), Math.min(size / 4, Math.max(32, Math.round(h * dens)))];
  return {
    key,
    tex,
    // Printed words on a plate (a backing board behind it unless frame: false).
    board(P, lines, w, h, x, y, z, rotY = 0, { bg = '#f4f3ee', fg = '#2a2c30', frame = true, m = null, x: lx, y: ly, z: lz, flat = null } = {}) {
      const list = [].concat(lines);
      const [cw, ch] = px(w, h);
      const r = cell(`b|${list.join('|')}|${bg}|${fg}|${cw}x${ch}`, cw, ch, (gg, X, Y, Wd, Hd) => {
        const t = T.text(list, { w: Wd, h: Hd, bg: bg || null, fg, border: !!bg });
        gg.drawImage(t.image, X, Y, Wd, Hd);
        t.dispose();
      });
      if (m) return plane(P, r, w, h, lx, ly, lz + 0.004, 0, m);
      if (flat != null) return plane(P, r, w, h, x, y, z, 0, null, flat);
      if (frame && !P.isObject3D) {
        const back = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
        T.box(P, 'wood', '#3b3a36', w + 0.06, h + 0.06, 0.04, 0, 0, -0.025, back);
      }
      return plane(P, r, w, h, x, y, z, rotY);
    },
    hand(P, lines, w, h, x, y, z, rotY = 0, { bg = '#f3ecd8', fg = '#2b3a55', seed = 1, size: fs = 30 } = {}) {
      const list = [].concat(lines);
      const [cw, ch] = px(w, h);
      const r = cell(`h|${list.join('|')}|${seed}`, cw, ch, (gg, X, Y, Wd, Hd) => {
        const t = T.hand(list, { w: Wd, h: Hd, bg, fg, seed, size: Math.round(fs * (Hd / 128)) });
        gg.drawImage(t.image, X, Y, Wd, Hd);
        t.dispose();
      });
      return plane(P, r, w, h, x, y, z, rotY);
    },
    done() {
      tex.needsUpdate = true;
    },
  };
}
