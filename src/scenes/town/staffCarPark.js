import * as THREE from 'three';
import { PEOPLE } from '../props/people.js';
import { isWorkday } from '../../game/week.js';
import { LOTS } from './townPlan.js';
import { solo, createAtlas, cycler } from './stationYard.js';
import * as C from '../../data/town/staffCarPark.js';

// The staff car park behind Processing (LOTS.staffCarPark, x -103.5..-77, z -103.5..-41).
// Thirty bays, a barrier that lifts by itself, a hut with nobody in it, a ticket machine that
// has never charged anybody, one tree planted ten times, a smoking shelter where nobody smokes,
// the old library in a skip, and a hole under the fence to the sidings.

const tod = (m) => ((m % 1440) + 1440) % 1440;
// Breaks: eleven minutes, the same for everybody, four times a working day.
const BREAKS = [10 * 60, 12 * 60 + 30, 15 * 60, 17 * 60 + 30];
const onBreak = (minutes, day) => isWorkday(day) && BREAKS.some((b) => tod(minutes) >= b && tod(minutes) < b + 11);
const evening = (m) => tod(m) >= 17 * 60 && tod(m) < 21 * 60 + 30;

export function buildStaffCarPark(kit, { io = {}, rng = Math.random, tools } = {}) {
  const T = tools;
  const L = LOTS.staffCarPark; // x0 -103.5, x1 -77, z0 -41 (south), z1 -103.5 (north)
  const P = kit.part('staffCarPark');
  const atlas = createAtlas(kit, T, 'staffCarPark:atlas', 512);
  const spots = [];
  const groups = [];

  // --- Ground ---
  T.flat(P, 'asphalt', '#4f5154', L.x0, L.x1, L.z1, -69.5, 0.004);
  T.flat(P, 'dirt', '#7f7a6c', L.x0, L.x1, -69.5, L.z0, 0.003);
  T.flat(P, 'concrete', '#b5b1a8', -101, -79, -69.5, -60, 0.006); // the paved bit by the shelter and the skip
  P.walk(L.x0 - 1, -77.4, L.z1 - 1, L.z0 + 0.1);
  // The back path to the sidings: trodden through the weeds.
  T.flat(P, 'dirt', '#6a6355', -91, -88.2, -60, -41.1, 0.007);
  T.tufts(P, -103, -91.4, -59, -41.4, { n: 70, colour: '#7a8d58', seed: 21 });
  T.tufts(P, -87.8, -78, -59, -41.4, { n: 60, colour: '#7a8d58', seed: 22 });

  // --- Thirty bays, three rows of ten; RESERVED in every one ---
  const bays = [
    ...T.bays(P, { x: -100.6, z: -72, yaw: Math.PI / 2, n: 10, w: 2.4, l: 4.6 }),
    ...T.bays(P, { x: -90.1, z: -96, yaw: -Math.PI / 2, n: 10, w: 2.4, l: 4.6 }),
    ...T.bays(P, { x: -84.3, z: -72, yaw: Math.PI / 2, n: 10, w: 2.4, l: 4.6 }),
  ];
  for (const b of bays) {
    const out = b.yaw > 0 ? 1 : -1; // the way the bay opens to its aisle (+x for cars that point west)
    atlas.board(P, C.SIGN_BAYS, 1.3, 0.3, b.x + out * 1.6, 0.011, b.z, 0, { bg: null, fg: '#e6e6e0', flat: out > 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  // A kerbed strip between the middle rows, with the same tree ten times.
  T.slab(P, 'concrete', '#b9b4aa', -87.8, -86.6, 0, 0.15, -96, -72);
  T.flat(P, 'grass', '#6f8a55', -87.7, -86.7, -95.9, -72.1, 0.152);
  const one = treeOnce(T, { kind: 'round', h: 5.4, seed: 7 });
  const treesAt = [];
  for (let z = -73.6; z > -96; z -= 2.4 * 1.0 + 0.04) treesAt.push([-87.2, z]);
  for (const [x, z] of treesAt.filter((_, i) => i % 2 === 0)) one(P, x, z);
  // Wheel stops along the west row's front, a low wall along Far Street.
  T.wall(P, -103.35, -70, -103.35, -103.4, { h: 0.6, t: 0.25, kind: 'concrete', colour: '#a9a49a', cap: '#c9c3b6' });
  T.wall(P, -103.35, -41.2, -103.35, -58.4, { h: 0.6, t: 0.25, kind: 'concrete', colour: '#a9a49a', cap: '#c9c3b6' });
  T.hedge(P, -102.8, -41.6, -102.8, -58.4, { h: 1.4, t: 0.8 });
  // More of the same tree along the fence, then the tall lamps, all alike too.
  for (const z of [-44.5, -49.5, -54.5]) one(P, -79.2, z);
  for (const [x, z] of [[-95.3, -76], [-95.3, -92], [-79.6, -76], [-79.6, -92], [-92, -55]]) {
    T.rod(P, 'metal', '#5b6066', 0.1, 7, x, 3.5, z, null, 8, 0.07);
    T.box(P, 'metal', '#3c4146', 0.7, 0.14, 0.3, x, 7.0, z);
    T.box(P, 'glow', '#f2f0e0', 0.6, 0.04, 0.24, x, 6.92, z);
    P.solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1);
  }
  // SLOW on the aisles and arrows the way round.
  atlas.board(P, C.SIGN_SLOW, 2.4, 0.8, -95.3, 0.012, -99.0, 0, { bg: null, fg: '#e6e6e0', flat: Math.PI });
  atlas.board(P, C.SIGN_SLOW, 2.4, 0.8, -79.6, 0.012, -70.5, 0, { bg: null, fg: '#e6e6e0', flat: 0 });
  for (const [x, z, a] of [[-95.3, -86, Math.PI], [-95.3, -80, Math.PI], [-79.6, -82, 0], [-79.6, -88, 0]]) {
    T.put(P, 'plain', '#e6e6e0', new THREE.PlaneGeometry(0.25, 1.4).rotateX(-Math.PI / 2).translate(0, 0, 0.5).rotateY(a).translate(x, 0.011, z));
    T.put(P, 'plain', '#e6e6e0', new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.45, 0), new THREE.Vector2(0.45, 0), new THREE.Vector2(0, 0.7)])).rotateX(-Math.PI / 2).rotateY(a).translate(x, 0.011, z));
  }
  // Four wheelie bins in a row, the same, and a picnic table nobody sits at.
  for (let i = 0; i < 4; i++) {
    const x = -84.2 + i * 0.8;
    T.box(P, 'plain', '#3f4a46', 0.6, 1.0, 0.7, x, 0.5, -57.4);
    T.box(P, 'plain', '#35403c', 0.64, 0.06, 0.76, x, 1.03, -57.43);
  }
  P.solid(-84.5, -81.5, -57.78, -57.03);
  T.table(P, null, -92.5, -51, { w: 1.8, d: 0.8, h: 0.74, colour: '#8f949a' });
  for (const s of [-0.75, 0.75]) {
    T.box(P, 'wood', '#8f949a', 1.8, 0.05, 0.3, -92.5, 0.45, -51 + s);
    P.solid(-93.4, -91.6, -51 + s - 0.15, -51 + s + 0.15);
  }
  const treeLine = cycler(C.TREES);
  spots.push({ id: 'staffCarPark:trees', pos: new THREE.Vector3(-87.2, 2.6, -84.4), radius: 3.6, minDot: 0.6, label: C.LABELS.trees, use() { io.say?.(treeLine()); } });

  // --- The fence along the back of Processing, with the staff gate and its reader ---
  T.fence(P, -77.2, -41.2, -77.2, -65.2, { kind: 'mesh', h: 2.2 });
  T.fence(P, -77.2, -66.8, -77.2, -103.4, { kind: 'mesh', h: 2.2 });
  for (const z of [-65.2, -66.8]) T.box(P, 'metal', '#3c4146', 0.12, 2.4, 0.12, -77.2, 1.2, z);
  T.box(P, 'metal', '#5d6266', 0.05, 2.0, 1.5, -77.2, 1.1, -66.0);
  P.solid(-77.25, -77.15, -66.8, -65.2);
  atlas.board(P, C.SIGN_GATE, 1.0, 0.4, -77.32, 2.0, -66.0, -Math.PI / 2, { bg: '#25282c', fg: '#e8e6df' });
  T.box(P, 'metal', '#2a2d30', 0.1, 1.2, 0.14, -77.6, 0.6, -64.7);
  T.box(P, 'glow', '#d0402c', 0.02, 0.05, 0.05, -77.66, 1.1, -64.7);
  P.solid(-77.65, -77.55, -64.77, -64.63);
  const readerLine = cycler(C.READER);
  spots.push({ id: 'staffCarPark:reader', pos: new THREE.Vector3(-77.66, 1.1, -64.7), radius: 1.9, label: C.LABELS.reader, use() { io.sound?.buzzer?.(); io.say?.(readerLine()); } });
  // The windows at the back of Processing are not ours, but you can look up at them in the evening.
  const winLine = cycler(C.WINDOWS);
  spots.push({
    id: 'staffCarPark:windows', pos: new THREE.Vector3(-72.4, 7.2, -79), radius: 8.6, minDot: 0.85, through: true,
    label: () => (evening(io.minutes?.() || 0) ? C.LABELS.windows : ''),
    use() {
      io.say?.(winLine());
      io.remember?.('staffCarPark', 'lookedup');
    },
  });

  // --- The way in from Back Road: barrier, hut, ticket machine ---
  const BR = { x: -92.0, z: -100.2, len: 5.9 };
  T.box(P, 'metal', '#d8d6cf', 0.4, 1.0, 0.4, BR.x, 0.5, BR.z);
  T.box(P, 'plain', '#c8302a', 0.42, 0.12, 0.42, BR.x, 0.85, BR.z);
  P.solid(BR.x - 0.2, BR.x + 0.2, BR.z - 0.2, BR.z + 0.2);
  T.box(P, 'metal', '#d8d6cf', 0.1, 0.8, 0.1, BR.x - BR.len, 0.4, BR.z);
  P.solid(BR.x - BR.len - 0.05, BR.x - BR.len + 0.05, BR.z - 0.05, BR.z + 0.05);
  const arm = solo(kit, 'staffCarPark:barrier', (Q) => {
    for (let i = 0; i < 6; i++) T.box(Q, 'plain', i % 2 ? '#f2efe6' : '#c8302a', BR.len / 6, 0.09, 0.07, -(i + 0.5) * (BR.len / 6), 0, 0);
  });
  arm.position.set(BR.x, 0.98, BR.z);
  groups.push(arm);
  const bar = { k: 0, want: 0, idle: 40 };
  const barrierLine = cycler(C.BARRIER);
  spots.push({ id: 'staffCarPark:barrier', pos: new THREE.Vector3(BR.x - 1.5, 1.0, BR.z), radius: 2.4, label: C.LABELS.barrier, use() { bar.want = 1; bar.idle = 5; io.say?.(barrierLine()); } });
  atlas.board(P, C.SIGN_ENTRANCE, 2.6, 0.9, -98.6, 2.3, -102.3, Math.PI, { bg: '#25282c', fg: '#e8e6df' });
  atlas.board(P, C.SIGN_ENTRANCE, 2.6, 0.9, -98.6, 2.3, -102.2, 0, { bg: '#25282c', fg: '#e8e6df' });
  for (const s of [-1.2, 1.2]) T.box(P, 'metal', '#3c4146', 0.08, 2.8, 0.08, -98.6 + s, 1.4, -102.25);
  // The ticket machine, on the walking side.
  T.box(P, 'metal', '#5b6066', 0.6, 1.6, 0.4, -99.4, 0.8, -97.6);
  T.box(P, 'glow', '#9fd0b0', 0.36, 0.22, 0.02, -99.4, 1.3, -97.39);
  T.box(P, 'plain', '#1c1d1f', 0.2, 0.03, 0.02, -99.4, 1.05, -97.39);
  atlas.board(P, C.SIGN_MACHINE, 0.5, 0.2, -99.4, 1.58, -97.39, 0, { bg: '#e8c547', fg: '#2a2c30', frame: false });
  P.solid(-99.7, -99.1, -97.8, -97.4);
  const ticket = cycler(C.TICKET);
  spots.push({ id: 'staffCarPark:ticket', pos: new THREE.Vector3(-99.4, 1.3, -97.38), radius: 1.9, label: C.LABELS.ticket, use() { io.sound?.whirr?.(); io.read?.({ ...ticket() }); } });
  // The attendant's hut: a room with nobody in it. Its door faces the aisle to the west.
  const hm = kit.frame(-90.85, -100.4, -Math.PI / 2); // front at x -90.85, facing west
  T.room(P, hm, {
    w: 2.6, d: 2.3, h: 2.5, t: 0.1, doorX: 0.65, doorW: 0.9, doorH: 2.05, windows: [{ x: -0.55, w: 1.0, y: 1.45, h: 0.9 }], wall: '#d9dcd8', kind: 'plaster', inside: '#e8e4d8',
    floor: '#8f8a80', floorKind: 'concrete', trim: '#5b6066', roof: 'flat', roofColour: '#8f949a', plinth: null,
  });
  T.solid(P, hm, -0.55 - 0.58, -0.55 + 0.58, -0.1, 0.12); // the sill
  atlas.board(P, C.SIGN_HUT, 1.2, 0.26, 0, 2.3, 0.02, 0, { bg: '#25282c', fg: '#e8e6df', frame: false, m: hm, x: 0, y: 2.3, z: 0.02 });
  // Inside: a desk, a chair pushed in, a screen, the logbook, a mug.
  T.table(P, hm, -0.55, -1.95, { w: 1.3, d: 0.5, h: 0.76, colour: '#8f949a' });
  T.chair(P, hm, -0.55, -1.35, { colour: '#3f4a46', turn: Math.PI });
  T.box(P, 'metal', '#1c1d1f', 0.5, 0.34, 0.06, -0.75, 1.0, -2.08, hm);
  T.box(P, 'glow', '#9fb8c8', 0.44, 0.28, 0.01, -0.75, 1.0, -2.045, hm);
  T.box(P, 'plain', '#2f4d66', 0.32, 0.03, 0.24, -0.25, 0.79, -1.9, hm);
  T.rod(P, 'plain', '#f0ece0', 0.045, 0.1, -0.05, 0.83, -1.82, hm, 10);
  const w = (x, y, z) => kit.worldOf(hm, x, y, z);
  const logLine = cycler(C.LOGBOOK);
  const screenLine = cycler(C.SCREEN);
  const mugLine = cycler(C.MUG);
  spots.push({ id: 'staffCarPark:logbook', pos: w(-0.25, 0.8, -1.9), radius: 1.7, label: C.LABELS.logbook, use() { io.sound?.paper?.(); io.read?.({ ...logLine() }); } });
  spots.push({ id: 'staffCarPark:screen', pos: w(-0.75, 1.0, -2.04), radius: 1.8, label: C.LABELS.screen, use() { io.say?.(screenLine()); } });
  spots.push({ id: 'staffCarPark:mug', pos: w(-0.05, 0.83, -1.82), radius: 1.6, label: C.LABELS.mug, use() { io.say?.(mugLine()); } });

  // --- The smoking shelter, facing Processing ---
  const sm = kit.frame(-98.6, -50.5, Math.PI / 2);
  T.shelter(P, sm, { w: 3.2, d: 1.3, colour: '#6f777d' });
  atlas.board(P, C.SIGN_SHELTER, 1.4, 0.26, 0, 2.2, -1.24, 0, { bg: '#e8e6df', fg: '#25282c', frame: false, m: sm, x: 0, y: 2.05, z: -1.22 });
  T.bin(P, null, -96.6, -48.2, { colour: '#5b6066', h: 0.9 });
  const shelterLine = cycler(C.SHELTER_EMPTY);
  const smokerLine = cycler(C.SMOKERS);
  let stood = 0;
  spots.push({
    id: 'staffCarPark:shelter', pos: new THREE.Vector3(-98.8, 1.2, -50.5), radius: 2.6,
    label: () => (onBreak(io.minutes?.() || 0, io.day?.() || 1) ? C.LABELS.shelterWith : C.LABELS.shelter),
    use() {
      if (onBreak(io.minutes?.() || 0, io.day?.() || 1)) {
        stood += 1;
        if (stood % 2 === 1) io.say?.(smokerLine(), C.SMOKERS_SPEAKER);
        else io.wait?.({ text: C.SHELTER_WAIT.text, minutes: C.SHELTER_WAIT.minutes });
        return;
      }
      io.say?.(shelterLine());
    },
  });

  // --- The skip behind the building: the old library, spines cut off, and shredded paper ---
  const SK = { x: -80.6, z: -61.2 };
  const sk = kit.frame(SK.x, SK.z, Math.PI / 2);
  T.slab(P, 'metal', '#d8a021', -1.9, 1.9, 0.12, 1.3, -1.0, 1.0, sk);
  T.slab(P, 'metal', '#b8861a', -2.1, 2.1, 1.18, 1.32, -1.05, 1.05, sk);
  for (const s of [-1.6, 1.6]) T.box(P, 'metal', '#3a3d3b', 0.2, 0.12, 2.0, s, 0.06, 0, sk);
  atlas.board(P, C.SIGN_SKIP, 1.6, 0.3, 0, 0.75, 1.01, 0, { bg: '#e8e6df', fg: '#25282c', frame: false, m: kit.frame(SK.x, SK.z, -Math.PI / 2), x: 0, y: 0.75, z: 1.01 });
  const rnd = mulberry(31);
  const BOOK = ['#7c2f2c', '#2f4d66', '#4f6b57', '#d8b64c', '#5b3a6b', '#e8e0cc', '#8a6a2f', '#a63a2c'];
  for (let i = 0; i < 80; i++) {
    const x = -1.7 + rnd() * 3.4;
    const z = -0.8 + rnd() * 1.6;
    const g = new THREE.BoxGeometry(0.16 + rnd() * 0.08, 0.04 + rnd() * 0.04, 0.22 + rnd() * 0.06).rotateY(rnd() * 3).rotateX((rnd() - 0.5) * 0.5).translate(x, 1.2 + rnd() * 0.16, z);
    T.put(P, 'plain', rnd() < 0.5 ? '#efe9da' : BOOK[Math.floor(rnd() * BOOK.length) % BOOK.length], g, sk);
  }
  for (let i = 0; i < 60; i++) {
    const g = new THREE.BoxGeometry(0.012, 0.01, 0.3 + rnd() * 0.2).rotateY(rnd() * 3).translate(-1.7 + rnd() * 3.4, 1.27 + rnd() * 0.12, -0.8 + rnd() * 1.6);
    T.put(P, 'plain', '#f4f1e8', g, sk);
  }
  // Two books that fell out.
  T.box(P, 'plain', '#2f4d66', 0.22, 0.05, 0.3, SK.x - 1.4, 0.025, SK.z + 2.2);
  T.box(P, 'plain', '#efe9da', 0.2, 0.01, 0.28, SK.x - 0.8, 0.005, SK.z + 2.6);
  P.solid(SK.x - 1.05, SK.x + 1.05, SK.z - 2.1, SK.z + 2.1);
  P.footprint(SK.x - 1.0, SK.x + 1.0, SK.z - 1.9, SK.z + 1.9);
  let took = 0;
  const pageLine = cycler(C.PAGES);
  spots.push({
    id: 'staffCarPark:page', pos: new THREE.Vector3(SK.x - 0.8, 1.3, SK.z), radius: 2.0, label: C.LABELS.page,
    use() {
      took += 1;
      io.sound?.paper?.();
      if (took % 5 === 0) io.say?.(C.PAGES_SHRED);
      else io.read?.({ ...pageLine() });
    },
  });

  // --- The hole under the fence to the sidings (the fence is built with the sidings) ---
  const FZ = -40.92;
  atlas.board(P, C.SIGN_PATH, 1.2, 0.3, -86.4, 1.5, FZ - 0.06, Math.PI, { bg: '#e8e6df', fg: '#7c2f2c' });
  spots.push({
    id: 'staffCarPark:hole', pos: new THREE.Vector3(-89.42, 0.3, FZ - 0.1), radius: 1.6, low: true, label: C.LABELS.hole,
    use() {
      io.place?.({ x: -89.42, z: FZ + 0.9, yaw: Math.PI });
      io.say?.(C.HOLE_IN);
    },
  });

  // --- The people on their break: out of the staff gate, eleven minutes at the shelter, in again ---
  const GATE = { x: -78.0, z: -66.0 };
  const STAND = [[-97.2, -49.6], [-97.0, -51.4], [-96.2, -50.5]];
  const people = STAND.map(([sx, sz], i) => ({
    id: `staffCarPark:break${i}`, kind: 'guest', opts: { ...PEOPLE.adult(140 + i * 7) }, character: 'citizen', role: 'worker', place: 'work', errand: '', talk: true, box: null, carry: null,
    start(a) {
      a.brk = 0; // 0 away, 1 walking out, 2 standing, 3 walking in
    },
    drive(a, dt, tl) {
      const brk = onBreak(tl.minutes ?? 0, tl.day ?? 1);
      if (a.brk === 0 && brk && a.hidden && !tl.inView(GATE.x, GATE.z, 0.3)) {
        tl.show(a, GATE.x - i * 0.7, GATE.z + i * 0.4, Math.PI / 2);
        a.brk = 1;
      }
      if (a.brk === 1 && tl.moveTo(a, sx, sz, 1.2, dt)) a.brk = 2;
      if (a.brk === 2) {
        a.yawT = -Math.PI / 2; // all facing the building, the same way
        if (!brk) a.brk = 3;
      }
      if (a.brk === 3 && tl.moveTo(a, GATE.x - 0.4, GATE.z, 1.3, dt)) {
        tl.hide(a);
        a.brk = 0;
      }
    },
  }));

  P.finish();
  atlas.done();

  function update(dt, player) {
    const p = player || io.player;
    const close = p && Math.abs(p.x - (BR.x - BR.len / 2)) < 4.5 && Math.abs(p.z - BR.z) < 4.5;
    bar.idle -= dt;
    if (bar.idle < -6) bar.idle = 25 + Math.random() * 40; // it lifts for nobody, now and then
    bar.want = close || bar.idle < 0 ? 1 : 0;
    bar.k += (bar.want - bar.k) * Math.min(1, dt * 2.2);
    arm.rotation.z = -bar.k * 1.45;
  }
  function reset() {
    bar.k = 0;
    stood = 0;
  }
  return { parts: [P], groups, spots, people, bays, update, reset, anchors: { shelter: new THREE.Vector3(-98, 1.6, -50.5), skip: new THREE.Vector3(SK.x, 1.3, SK.z) } };
}

// The same tree, planted again and again: built once, copied exactly.
function treeOnce(T, opts) {
  const got = [];
  const Q = { push: (key, geo) => got.push([key, geo]) && geo, solid() {} };
  T.tree(Q, 0, 0, { ...opts, solid: false });
  return (P, x, z) => {
    for (const [key, geo] of got) P.push(key, geo.clone().translate(x, 0, z));
    P.solid(x - 0.16, x + 0.16, z - 0.16, z + 0.16);
  };
}
function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
