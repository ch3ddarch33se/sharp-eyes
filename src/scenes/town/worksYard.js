import * as THREE from 'three';
import { LOTS } from './townPlan.js';
import { PEOPLE } from '../props/people.js';
import { makeCanvas, toTexture, FONT, fitFont } from '../props/cityKit.js';
import { SIGNS, SPEAKER, LABELS, LINES } from '../../data/town/worksYard.js';

// The works yard, north of Upper Road: where the sameness is made. Open gates, a yard of identical
// things waiting to go out (grey doors with bolts on the outside, lampposts with their signs already
// on, white tiles and one warmer pallet, benches, eight bronze men under sheets), a kiln, a poster
// press, a forklift, the foreman's hut, and the paint store with its sixty tins.
//
//   gate x -80..-66 on the road side      hut x -87..-84 (door east)       paint store x -57..-46, z -195..-201
//   racks of doors and lampposts on the west, bronze men along the north, press and skip on the east.

const L = LOTS.works; // x -103.5..-38.5, z -164.5..-203
const FRONT = -164.7; // the fence along Upper Road
const BACK = -202.8; // the fence in front of the city wall
const GATE = [-80, -66];
const STORE = { x: -51.5, z: -195, w: 11, d: 6, doorX: -4, doorW: 1.3, winX: 4.5 }; // front faces south
const OPEN = [7 * 60, 18 * 60]; // the paint store's shutter is up
const FOREMAN = [7 * 60, 17 * 60];
const STATUES = 8;
const WRONG = 5; // the bronze man who points the other way (counted from the west)
const statueX = (i) => -99 + i * 2.8;
const STATUE_Z = -199.2;

// Sixty colours, evenly from the first tin to the last.
export function tinColour(i, out = new THREE.Color()) {
  const a = new THREE.Color('#f4efe9');
  const b = new THREE.Color('#b3332b');
  return out.copy(a).lerp(b, i / 59);
}

export function buildWorks(kit, { io, tools: T }) {
  const P = kit.part('works');
  const st = { lines: {}, pulled: new Array(STATUES).fill(false), pulledCount: 0, crank: 0, poster: 0, label: true, open: true, day: 1 };
  const next = (key, list) => {
    const n = st.lines[key] || 0;
    st.lines[key] = n + 1;
    return list[n % list.length];
  };
  const say = (text, who = '') => text && io.say?.(text, who);
  const minutes = () => (io.minutes ? io.minutes() : 600);
  const isOpen = (m = minutes()) => m >= OPEN[0] && m < OPEN[1];
  const foremanIn = (m = minutes()) => m >= FOREMAN[0] && m < FOREMAN[1];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // --- Ground, fences, gates ---------------------------------------------------------------------
  T.flat(P, 'concrete', '#b7b4ad', L.x0, L.x1, L.z1, L.z0, 0.004);
  // Stains, tracks and puddles: the yard is used.
  const stains = [[-73, -168, 6, 7, '#b0ada6'], [-60, -184, 3, 2.4, '#a29f99'], [-62, -194, 2.2, 1.4, '#a6a39c'], [-44, -178, 3, 3, '#afaca5'], [-98, -178, 9, 20, '#aeaba4']];
  for (const [x, z, w, d, c] of stains) T.flat(P, 'plain', c, x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.007);
  for (const x of [-74.6, -71.4]) T.flat(P, 'plain', '#a3a099', x - 0.25, x + 0.25, -192, -164.6, 0.008); // tyre tracks from the gate
  for (const [x, z, r] of [[-77, -175, 0.9], [-58, -190, 0.6], [-90, -192, 0.7]]) T.put(P, 'plain', '#7f8a92', new THREE.CircleGeometry(r, 12).rotateX(-Math.PI / 2).scale(1.4, 1, 1).translate(x, 0.01, z));
  P.walk(L.x0, L.x1, L.z1, L.z0 + 1);
  const mesh = { kind: 'mesh', h: 2.2 };
  T.fence(P, L.x0 + 0.2, FRONT, GATE[0] - 0.5, FRONT, mesh);
  T.fence(P, GATE[1] + 0.5, FRONT, L.x1 - 0.2, FRONT, mesh);
  T.fence(P, L.x0 + 0.2, FRONT, L.x0 + 0.2, BACK, mesh);
  T.fence(P, L.x1 - 0.2, FRONT, L.x1 - 0.2, BACK, mesh);
  T.fence(P, L.x0 + 0.2, BACK, L.x1 - 0.2, BACK, mesh);
  for (const x of [GATE[0] - 0.25, GATE[1] + 0.25]) {
    T.box(P, 'concrete', '#c3c0b8', 0.5, 2.6, 0.5, x, 1.3, FRONT, null);
    T.box(P, 'stone', '#d2cfc8', 0.6, 0.1, 0.6, x, 2.65, FRONT, null);
    P.solid(x - 0.25, x + 0.25, FRONT - 0.25, FRONT + 0.25);
  }
  // The gates, swung open against the fence inside, chained back.
  T.fence(P, GATE[0] - 6.5, FRONT - 0.4, GATE[0] - 0.6, FRONT - 0.4, { kind: 'mesh', h: 2.0, colour: '#6f7579' });
  T.fence(P, GATE[1] + 0.6, FRONT - 0.4, GATE[1] + 6.5, FRONT - 0.4, { kind: 'mesh', h: 2.0, colour: '#6f7579' });
  const gm = kit.frame(GATE[0] - 3.4, FRONT + 0.06, 0);
  T.signBoard(P, gm, SIGNS.gate, { x: 0, y: 1.5, w: 2.4, h: 0.8, bg: '#f4f3ee', fg: '#2a2c30', z: 0.02 });

  const spots = [];
  const spot = (id, pos, label, use, extra = {}) => spots.push({ id: `works:${id}`, pos, radius: 2.4, minDot: 0.75, label, use, ...extra });
  spot('gate', V(GATE[0] - 3.4, 1.5, FRONT + 0.1), LABELS.gate, () => say(next('gate', LINES.gate)), { through: true });

  // --- The foreman's hut, by the gate, its door to the east ------------------------------------------
  const hm = kit.frame(-84, -169.5, Math.PI / 2); // local x runs to world -z, the room lies to the west
  T.room(P, hm, {
    w: 4, d: 3, h: 2.6, doorX: 0.7, doorW: 1.0, windows: [{ x: -1.1, w: 1.1, y: 1.55, h: 0.9 }], wall: '#87958c', kind: 'metal', inside: '#d9d3c2',
    floor: '#80766a', floorKind: 'wood', trim: '#e1ddd2', plinth: null, roof: 'flat', roofColour: '#5f676c',
  });
  T.table(P, hm, -0.4, -2.45, { w: 1.9, d: 0.6, colour: '#8f7a5e' });
  T.box(P, 'plain', '#efe9d8', 0.24, 0.02, 0.32, -0.6, 0.78, -2.4, hm); // the clipboard
  T.box(P, 'metal', '#7a5a3a', 0.26, 0.03, 0.34, -0.6, 0.765, -2.4, hm);
  T.rod(P, 'metal', '#c9c5bb', 0.08, 0.2, 0.2, 0.87, -2.45, hm, 10); // kettle
  for (const dx of [0.5, 0.62]) T.rod(P, 'plain', dx > 0.55 ? '#2f4d66' : '#e9e4d8', 0.04, 0.09, dx, 0.81, -2.3, hm, 8);
  T.chair(P, hm, -0.4, -1.8, { turn: Math.PI, colour: '#6b6f72' });
  T.box(P, 'metal', '#2e3133', 0.34, 0.2, 0.1, -1.1, 1.18, -0.2, hm); // the radio on the sill
  T.box(P, 'cloth', '#d8742e', 0.04, 0.75, 0.5, 1.79, 1.45, -1.5, hm); // the jacket on its hook
  const hutAt = (x, y, z) => kit.worldOf(hm, x, y, z);
  spot('orders', hutAt(-0.6, 0.8, -2.4), LABELS.orders, () => {
    const o = next('orders', LINES.orders);
    io.sound?.paper?.();
    io.read?.({ kind: 'paper', title: o.title, lines: o.lines });
  });
  spot('radio', hutAt(-1.1, 1.2, -0.5), LABELS.radio, () => {
    io.sound?.click?.();
    say(next('radio', LINES.radio), SPEAKER.radio);
  });
  spot('jacket', hutAt(1.68, 1.45, -1.5), LABELS.jacket, () => say(next('jacket', LINES.jacket)));
  // The rota on the hut's south wall, and the foreman's chair facing the gate.
  const rotaTex = T.text([SIGNS.rota, 'MON  CROSSINGS N.', 'TUE  CROSSINGS S.', 'WED  EDGES', 'THU  SIGNS', 'FRI  CROSSINGS', 'TINS 0417/52'], { w: 256, h: 256, bg: '#f2efe4', fg: '#24303a', even: true, align: 'left' });
  T.box(P, 'wood', '#6d5a44', 1.06, 1.06, 0.04, -85.5, 1.55, -167.46);
  P.sign(rotaTex, 1.0, 1.0, -85.5, 1.55, -167.43, 0);
  P.solid(-86.03, -84.97, -167.5, -167.42);
  spot('rota', V(-85.5, 1.55, -167.3), LABELS.rota, () => {
    const r = next('rota', LINES.rota);
    io.read?.({ kind: 'paper', title: r.title, lines: r.lines });
  });
  T.chair(P, null, -82.7, -166.9, { turn: 0, colour: '#9c8a6c' });
  T.box(P, 'plain', '#dcd8cc', 0.3, 0.02, 0.4, -82.7, 0.48, -166.9); // a newspaper on it
  T.wallLamp(P, kit.frame(-84, -168.3, Math.PI / 2), { y: 2.3 });

  // --- An open shed over the west side: a steel frame and a roof, nothing else ------------------------
  {
    const xs = [-102.9, -93.6];
    const zs = [-168.2, -173.6, -179, -184.4, -189.8];
    for (const x of xs) {
      for (const z of zs) {
        T.box(P, 'metal', '#5b6a73', 0.22, 5.2, 0.22, x, 2.6, z);
        P.solid(x - 0.11, x + 0.11, z - 0.11, z + 0.11);
      }
      T.box(P, 'metal', '#5b6a73', 0.16, 0.36, zs[0] - zs[4] + 0.3, x, 5.0, (zs[0] + zs[4]) / 2);
    }
    for (const z of zs) T.bar(P, 'metal', '#5b6a73', 0.07, [xs[0], 5.1, z], [xs[1], 5.6, z]);
    T.put(P, 'roof', '#8a9398', new THREE.BoxGeometry(10.4, 0.08, zs[0] - zs[4] + 1.2).rotateZ(-Math.atan2(0.5, 9.3)).translate((xs[0] + xs[1]) / 2, 5.42, (zs[0] + zs[4]) / 2));
  }
  // Two containers, one on the other, between the bronze men and the kiln.
  T.box(P, 'metal', '#5f7f8c', 6, 2.6, 2.4, -74.2, 1.3, -201.2);
  T.box(P, 'metal', '#8c5f4a', 6, 2.6, 2.4, -74.6, 3.9, -201.0);
  for (let i = 0; i < 12; i++) for (const [y, c] of [[1.3, '#4f6b77'], [3.9, '#74503e']]) T.box(P, 'metal', c, 0.06, 2.3, 0.02, -77 + i * 0.5 + (y > 2 ? -0.4 : 0), y, -199.98 + (y > 2 ? 0.2 : 0));
  P.solid(-77.2, -71.2, -202.4, -200.0);
  P.footprint(-77.2, -71.2, -202.4, -200.0);
  // Window frames for house fronts, all alike, leaning on the east fence.
  for (let i = 0; i < 14; i++) {
    const z = -183.4 - i * 0.75;
    T.put(P, 'wood', '#eceae4', new THREE.BoxGeometry(0.06, 1.45, 1.26).rotateZ(-0.18).translate(-39.35, 0.72, z));
    T.put(P, 'wood', '#5f6a70', new THREE.PlaneGeometry(1.0, 1.15).rotateY(Math.PI / 2).rotateZ(-0.18).translate(-39.29, 0.73, z));
  }
  P.solid(-39.55, -39.19, -193.8, -182.75);

  // --- The racks of grey doors: thirty, bolts on the outside, a slot at eye level --------------------
  for (const cx of [-101, -98.4, -95.8]) {
    for (let i = 0; i < 10; i++) {
      const z = -172.2 + 0.6 - i * 0.14;
      T.box(P, 'metal', '#8e9297', 0.96, 2.08, 0.045, cx, 1.18, z);
      T.box(P, 'metal', '#5d6165', 0.2, 0.05, 0.04, cx + 0.3, 1.05, z + 0.04); // the bolt
      T.box(P, 'plain', '#2a2d30', 0.22, 0.05, 0.02, cx, 1.6, z + 0.03); // the slot
      T.box(P, 'metal', '#6b6f73', 0.06, 0.04, 0.06, cx - 0.36, 1.0, z + 0.04); // the handle
    }
    for (const s of [-1, 1]) {
      T.box(P, 'wood', '#9a7f5c', 0.08, 0.12, 1.7, cx + s * 0.5, 0.06, -172.25);
      T.bar(P, 'metal', '#4b5054', 0.025, [cx + s * 0.52, 0.1, -171.4], [cx + s * 0.52, 2.0, -172.2]);
      T.bar(P, 'metal', '#4b5054', 0.025, [cx + s * 0.52, 0.1, -173.1], [cx + s * 0.52, 2.0, -172.2]);
    }
    P.solid(cx - 0.53, cx + 0.53, -172.95, -171.5);
  }
  spot('doors', V(-98.4, 1.5, -171.3), LABELS.doors, () => say(next('doors', LINES.doors)));

  // --- Lampposts lying side by side on bearers, their signs already on --------------------------------
  for (const x of [-100.9, -97.6]) T.box(P, 'wood', '#8a7354', 0.16, 0.16, 3.4, x, 0.08, -184.5);
  for (let i = 0; i < 8; i++) {
    const z = -186 + i * 0.42;
    T.put(P, 'metal', '#8a8e92', new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8).rotateZ(Math.PI / 2).translate(-99.1, 0.24, z));
    T.box(P, 'metal', '#8a8e92', 0.8, 0.06, 0.08, -97.0, 0.24, z);
    T.box(P, 'plain', '#f4f2ea', 0.4, 0.1, 0.2, -96.7, 0.18, z);
    T.box(P, 'metal', '#2c2f33', 0.14, 0.14, 0.24, -97.4, 0.38, z); // the camera
    P.push('lampSign', new THREE.PlaneGeometry(0.54, 0.32).rotateX(-Math.PI / 2).translate(-99.6, 0.33, z));
  }
  P.solid(-101.35, -96.45, -186.15, -182.9);
  spot('lamps', V(-99.4, 0.6, -182.6), LABELS.lamps, () => say(next('lamps', LINES.lamps)));

  // --- Benches, all alike, each with an armrest in the middle -----------------------------------------
  for (let i = 0; i < 5; i++) {
    const x = -91.5 + i * 2.2;
    P.bench(x, -177.6, 0);
    T.box(P, 'metal', '#5d6165', 0.05, 0.28, 0.4, x, 0.62, -177.6);
  }
  spot('benches', V(-87.1, 0.7, -177.2), LABELS.benches, () => say(next('benches', LINES.benches)));

  // --- Tiles on pallets: white, white, white, and one a shade warmer -----------------------------------
  const WARM = [3, 1];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 6; i++) {
      const x = -79 + i * 2.2;
      const z = -184.5 - r * 2.5;
      const warm = i === WARM[0] && r === WARM[1];
      T.pallet(P, null, x, z, { w: 1.2, d: 1.0 });
      const h = 1.1 + ((i * 3 + r) % 3) * 0.2;
      T.box(P, 'plain', warm ? '#f4e4dc' : '#f2f0ea', 1.1, h, 0.9, x, 0.15 + h / 2, z);
      for (const y of [0.4, 0.15 + h - 0.25]) T.box(P, 'plain', '#d3cfc6', 1.12, 0.03, 0.92, x, y, z); // straps
    }
  }
  spot('tiles', V(-76.8, 1.2, -183.8), LABELS.tiles, () => say(next('tiles', LINES.tiles)));
  spot('warm', V(-72.4, 1.1, -187.0), LABELS.warm, () => say(next('warm', LINES.warm)));

  // --- The forklift, a stack of tiles on its forks ---------------------------------------------------
  {
    const fm = kit.frame(-61, -183.5, 0);
    T.box(P, 'metal', '#d8a021', 1.15, 0.9, 1.9, 0, 0.75, 0, fm);
    T.box(P, 'metal', '#3a3d40', 1.1, 0.5, 0.5, 0, 0.95, 0.85, fm); // counterweight
    T.box(P, 'cloth', '#2f3234', 0.5, 0.12, 0.45, 0, 1.28, 0.2, fm); // seat
    T.box(P, 'cloth', '#2f3234', 0.5, 0.5, 0.1, 0, 1.55, 0.45, fm);
    for (const sx of [-0.5, 0.5]) for (const sz of [-0.55, 0.65]) T.box(P, 'metal', '#3a3d40', 0.06, 1.2, 0.06, sx, 1.8, sz, fm);
    T.box(P, 'metal', '#3a3d40', 1.1, 0.06, 1.3, 0, 2.4, 0.05, fm);
    for (const sx of [-0.32, 0.32]) T.box(P, 'metal', '#3a3d40', 0.1, 2.6, 0.12, sx, 1.3, -1.0, fm); // mast
    for (const sx of [-0.3, 0.3]) T.box(P, 'metal', '#3a3d40', 0.12, 0.05, 1.1, sx, 0.6, -1.6, fm); // forks
    T.pallet(P, fm, 0, -1.6, { y: 0.62, w: 1.1, d: 0.9, hard: false });
    T.box(P, 'plain', '#f2f0ea', 1.0, 0.7, 0.85, 0, 1.2, -1.6, fm);
    for (const sx of [-0.6, 0.6]) {
      for (const sz of [-0.6, 0.6]) T.put(P, 'metal', '#25272a', new THREE.CylinderGeometry(0.3, 0.3, 0.22, 12).rotateZ(Math.PI / 2).translate(sx, 0.3, sz), fm);
    }
    T.rod(P, 'metal', '#25272a', 0.14, 0.04, 0, 1.55, -0.3, fm, 12); // steering wheel
    T.solid(P, fm, -0.72, 0.72, -1.06, 1.1);
    T.solid(P, fm, -0.55, 0.55, -2.15, -1.06); // the forks and what is on them
    spot('horn', kit.worldOf(fm, 0, 1.45, -0.2), LABELS.horn, () => {
      io.sound?.horn?.();
      const m = minutes();
      if (m >= 21 * 60 || m < 6 * 60) {
        say(next('hornNight', LINES.hornNight));
        if ((st.lines.hornNight || 0) === 2) io.suspect?.(5, 'works');
      } else if (foremanIn(m)) say(next('hornForeman', LINES.hornForeman), SPEAKER.foreman);
      else say(next('horn', LINES.horn));
    });
  }

  // --- The skip of old front doors -------------------------------------------------------------------
  {
    const x = -44;
    const z = -187;
    T.box(P, 'metal', '#c9a53a', 4, 0.12, 2.2, x, 0.12, z);
    for (const s of [-1, 1]) T.box(P, 'metal', '#c9a53a', 4, 1.3, 0.08, x, 0.75, z + s * 1.06);
    for (const s of [-1, 1]) T.box(P, 'metal', '#b8962f', 0.08, 1.3, 2.2, x + s * 1.96, 0.75, z);
    const old = ['#d8a021', '#2f5d50', '#a63a2c', '#1f4e79', '#5b3a6b', '#1d6a72', '#b2456e'];
    old.forEach((c, i) => {
      const g = new THREE.BoxGeometry(0.8, 1.7, 0.05).rotateX(-0.6 + (i % 3) * 0.3).rotateY((i - 3) * 0.06).translate(x - 1.5 + i * 0.5, 0.95 + (i % 2) * 0.15, z + ((i % 3) - 1) * 0.3);
      T.put(P, 'wood', c, g);
    });
    T.put(P, 'metal', '#c9a34a', new THREE.SphereGeometry(0.05, 6, 4).translate(x - 0.5, 1.75, z + 0.62)); // the brass fox, more or less
    P.solid(x - 2.05, x + 2.05, z - 1.15, z + 1.15);
    spot('skip', V(x, 1.4, z + 1.35), LABELS.skip, () => say(next('skip', LINES.skip)));
  }

  // --- The poster press under a lean-to on the east fence --------------------------------------------
  const wheel = new THREE.Group();
  {
    const x0 = -43.6;
    const x1 = -39.2;
    const z0 = -181;
    const z1 = -175.5;
    for (const [x, z] of [[x0, z1], [x0, z0]]) T.box(P, 'metal', '#5d6165', 0.1, 2.8, 0.1, x, 1.4, z);
    P.solid(x0 - 0.05, x0 + 0.05, z1 - 0.05, z1 + 0.05);
    P.solid(x0 - 0.05, x0 + 0.05, z0 - 0.05, z0 + 0.05);
    T.put(P, 'roof', '#6c7479', new THREE.BoxGeometry(x1 - x0 + 0.6, 0.06, z1 - z0 + 0.4).rotateZ(-0.12).translate((x0 + x1) / 2, 2.95, (z0 + z1) / 2));
    // The machine.
    T.box(P, 'metal', '#3f5a52', 1.0, 1.0, 1.8, -41.2, 0.5, -178.2);
    T.box(P, 'metal', '#2f4640', 0.9, 0.12, 1.7, -41.2, 1.06, -178.2);
    for (const z of [-178.7, -177.9]) T.put(P, 'metal', '#9da3a6', new THREE.CylinderGeometry(0.13, 0.13, 0.95, 12).rotateZ(Math.PI / 2).translate(-41.2, 1.25, z));
    T.box(P, 'plain', '#f4f2ea', 0.75, 0.01, 0.6, -41.2, 1.13, -177.62); // a sheet half out
    T.box(P, 'metal', '#3f5a52', 0.12, 0.5, 0.12, -41.8, 1.0, -178.2); // the crank's bearing
    const g = new THREE.TorusGeometry(0.42, 0.035, 6, 20).rotateY(Math.PI / 2);
    const spokes = [0, 1, 2].map((k) => new THREE.BoxGeometry(0.03, 0.84, 0.03).rotateX((k * Math.PI) / 3));
    const handle = new THREE.CylinderGeometry(0.025, 0.025, 0.18, 6).rotateZ(Math.PI / 2).translate(-0.09, 0.42, 0);
    const parts = [g, ...spokes, handle].map((q) => (q.index ? q.toNonIndexed() : q));
    const merged = new THREE.Mesh(mergeAll(parts), new THREE.MeshLambertMaterial({ color: '#7b2f2c' }));
    merged.name = 'works:wheel';
    wheel.add(merged);
    wheel.position.set(-41.95, 1.0, -178.2);
    // A table of printed posters, and a line of them drying.
    T.table(P, null, -40.2, -176.3, { w: 1.2, d: 0.7, colour: '#8f7a5e' });
    for (let i = 0; i < 6; i++) T.box(P, 'plain', i % 2 ? '#f4f2ea' : '#eeeae0', 0.6, 0.012, 0.42, -40.2 + (i % 2) * 0.05, 0.78 + i * 0.012, -176.3);
    T.bar(P, 'metal', '#2f3234', 0.006, [x0, 2.2, -180.6], [x0, 2.2, -175.9]);
    for (let i = 0; i < 5; i++) {
      const z = -180.2 + i * 0.95;
      T.put(P, 'plain', '#f6f4ee', new THREE.PlaneGeometry(0.62, 0.86).rotateY(Math.PI / 2).translate(x0 + 0.06, 1.75, z));
      T.put(P, 'plain', ['#2a2c30', '#7b2f2c', '#2f4d66', '#2a2c30', '#4b5054'][i], new THREE.PlaneGeometry(0.5, 0.14).rotateY(Math.PI / 2).translate(x0 + 0.065, 1.98, z));
      T.put(P, 'plain', '#c9c5bb', new THREE.PlaneGeometry(0.36, 0.3).rotateY(Math.PI / 2).translate(x0 + 0.065, 1.65, z));
    }
    P.solid(-41.75, -40.65, -179.15, -177.25);
    P.solid(x0 - 0.02, x0 + 0.12, -180.6, -175.9); // the posters drying on their line
    const pressTex = T.text(SIGNS.press, { w: 256, h: 64, bg: '#2f4640', fg: '#efe9d8' });
    P.sign(pressTex, 0.8, 0.2, -41.2, 0.78, -177.28, 0);
    spot('press', V(-41.95, 1.1, -178.2), LABELS.press, () => {
      io.sound?.rattle?.();
      st.crank = 1.2;
      const p = LINES.posters[st.poster++ % LINES.posters.length];
      say(next('pressSay', LINES.pressSay));
      io.read?.({ kind: 'poster', title: p.title, lines: p.lines });
    });
  }

  // --- The kiln and its chimney -----------------------------------------------------------------------
  {
    const x = -66;
    const z = -198;
    T.box(P, 'brick', '#8c5a46', 4, 3, 4, x, 1.5, z);
    T.box(P, 'brick', '#7a4d3c', 4.2, 0.3, 4.2, x, 3.15, z);
    T.box(P, 'brick', '#8c5a46', 1.1, 10, 1.1, x + 1.0, 5, z - 1.2);
    T.box(P, 'stone', '#5d5550', 1.25, 0.2, 1.25, x + 1.0, 10.1, z - 1.2);
    T.box(P, 'metal', '#3a3d40', 1.4, 1.5, 0.12, x, 1.0, z + 2.02); // the iron door
    T.box(P, 'metal', '#25272a', 0.5, 0.06, 0.06, x + 0.5, 1.1, z + 2.1);
    T.put(P, 'glow', '#ff8a3c', new THREE.CircleGeometry(0.09, 10).translate(x - 0.3, 1.45, z + 2.09)); // the spyhole
    T.put(P, 'glow', '#e8622a', new THREE.PlaneGeometry(1.2, 0.08).translate(x, 0.28, z + 2.09)); // light under the door
    P.solid(x - 2.1, x + 2.1, z - 2.1, z + 2.1);
    P.footprint(x - 2, x + 2, z - 2, z + 2);
    T.signBoard(P, kit.frame(x, z + 2, 0), SIGNS.kiln, { x: 0, y: 2.3, w: 1.1, h: 0.3, bg: '#f4f3ee', fg: '#2a2c30', z: 0.04 });
    for (let i = 0; i < 4; i++) T.barrel(P, null, x + 3.0 + (i % 2) * 0.7, z - 1.2 + Math.floor(i / 2) * 0.7, { colour: '#6f7579' });
    spot('kiln', V(x - 0.3, 1.45, z + 2.1), LABELS.kiln, () => {
      const m = minutes();
      say(m >= 6 * 60 && m < 22 * 60 ? next('kiln', LINES.kiln) : next('kilnCold', LINES.kilnCold));
    });
  }

  // --- Eight bronze men under sheets, along the back ---------------------------------------------------
  const tarps = new THREE.InstancedMesh(tarpGeometry(), new THREE.MeshLambertMaterial({ color: '#6c7770' }), STATUES);
  tarps.name = 'works:tarps';
  const tm = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const tarpAt = (i) => tm.makeRotationY(i === WRONG ? Math.PI : 0).setPosition(statueX(i), 0.15, STATUE_Z);
  for (let i = 0; i < STATUES; i++) {
    const x = statueX(i);
    const dir = i === WRONG ? -1 : 1;
    T.pallet(P, null, x, STATUE_Z, { w: 1.1, d: 1.0, hard: false });
    bronzeMan(T, P, x, STATUE_Z, dir);
    P.solid(x - 0.36, x + 0.36, STATUE_Z - 0.34, STATUE_Z + 0.34);
    tarps.setMatrixAt(i, tarpAt(i));
  }
  if (WRONG >= 0) T.box(P, 'plain', '#e9dfc2', 0.1, 0.07, 0.01, statueX(WRONG) + 0.32, 1.66, STATUE_Z - 0.6); // the label on his wrist
  const coverAll = () => {
    for (let i = 0; i < STATUES; i++) {
      st.pulled[i] = false;
      tarps.setMatrixAt(i, tarpAt(i));
    }
    st.pulledCount = 0;
    tarps.instanceMatrix.needsUpdate = true;
  };
  for (let i = 0; i < STATUES; i++) {
    const n = 2 + i;
    spot(`statue${i}`, V(statueX(i), 1.4, STATUE_Z + 0.4), () => (st.pulled[i] ? LABELS.sheetDone : LABELS.sheet), () => {
      if (!st.pulled[i]) {
        st.pulled[i] = true;
        tarps.setMatrixAt(i, hidden);
        tarps.instanceMatrix.needsUpdate = true;
        io.sound?.rustle?.();
        const k = st.pulledCount++;
        if (i === WRONG) {
          say(LINES.wrongSay);
          io.read?.({ kind: 'note', title: LINES.wrongTitle, lines: LINES.wrongLabel });
        } else say(LINES.sheets[Math.min(k, LINES.sheets.length - 1)].replace('{n}', String(n)));
        return;
      }
      if (i === WRONG) io.read?.({ kind: 'note', title: LINES.wrongTitle, lines: LINES.wrongLabel });
      else say(next('sheetsDone', LINES.sheetsDone));
    });
  }

  // --- The paint store ----------------------------------------------------------------------------------
  const sm = kit.frame(STORE.x, STORE.z, 0);
  T.room(P, sm, {
    w: STORE.w, d: STORE.d, h: 3.2, doorX: STORE.doorX, doorW: STORE.doorW, windows: [{ x: 0.5, w: 1.2, y: 1.7, h: 0.9 }, { x: 3.0, w: 1.2, y: 1.7, h: 0.9 }],
    wall: '#c9c4b8', kind: 'brick', inside: '#e4ded0', floor: '#9a958b', floorKind: 'concrete', trim: '#5d6a64', plinth: '#8f8a80',
    backDoor: { x: STORE.winX, w: 1.0 }, roof: 'shed', roofColour: '#6c7479', rise: 0.6,
  });
  // The back "door" is a window: a low wall under it, a frame, and the glass long gone.
  const bw = (x, y, z) => kit.worldOf(sm, x, y, z);
  T.box(P, 'brick', '#c9c4b8', 1.0, 1.0, 0.2, STORE.winX, 0.5, -STORE.d + 0.1, sm);
  T.box(P, 'stone', '#8f8a80', 1.1, 0.06, 0.32, STORE.winX, 1.03, -STORE.d + 0.1, sm);
  T.box(P, 'wood', '#5d6a64', 1.0, 0.06, 0.08, STORE.winX, 1.6, -STORE.d + 0.1, sm);
  T.box(P, 'wood', '#5d6a64', 0.05, 1.2, 0.08, STORE.winX, 1.65, -STORE.d + 0.1, sm);
  {
    const a = bw(STORE.winX - 0.55, 0, -STORE.d - 0.1);
    const b = bw(STORE.winX + 0.55, 0, -STORE.d + 0.3);
    P.solid(a.x, b.x, a.z, b.z);
  }
  T.signBoard(P, sm, SIGNS.store, { x: 1.75, y: 2.75, w: 3.2, h: 0.45, bg: '#5d6a64', fg: '#f0ece0', z: 0.06 });
  T.signBoard(P, sm, SIGNS.storeSmall, { x: STORE.doorX, y: 2.62, w: 1.6, h: 0.2, bg: '#f4f3ee', fg: '#2a2c30', z: 0.06 });
  T.wallLamp(P, sm, { x: STORE.doorX + 1.1, y: 2.4 });
  T.wallLamp(P, kit.frame(STORE.x, STORE.z - STORE.d, Math.PI), { x: -STORE.winX + 0.9, y: 2.3 });
  // Sixty tins in one row at eye height, on one long shelf along the back wall.
  const backZ = -STORE.d + 0.2;
  const sx0 = -5.2;
  const sx1 = 3.7;
  T.shelf(P, sm, sx0, sx1, backZ, { h: 2.0, rows: 4, colour: '#8c8f88', goods: null });
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 7; k++) {
      const x = sx0 + 0.5 + k * 1.25 + (r % 2) * 0.3;
      const h = 0.18 + ((k + r) % 3) * 0.08;
      T.box(P, 'plain', ['#cfc9bb', '#9a958b', '#e9e4d8', '#6f7579'][(k + r) % 4], 0.5 + ((k * 3) % 4) * 0.08, h, 0.24, x, 0.095 + (1.9 * r) / 4 + h / 2, backZ + 0.16, sm);
    }
  }
  const tinY = 0.08 + (1.9 * 3) / 4 + 0.015;
  const step = (sx1 - sx0 - 0.2) / 60;
  const c = new THREE.Color();
  const labelGroup = new THREE.Group();
  for (let i = 0; i < 60; i++) {
    const x = sx0 + 0.1 + step * (i + 0.5);
    tinColour(i, c);
    const hex = `#${c.getHexString()}`;
    T.rod(P, 'plain', hex, 0.06, 0.15, x, tinY + 0.075, backZ + 0.18, sm, 10);
    T.rod(P, 'metal', '#9da3a6', 0.062, 0.012, x, tinY + 0.155, backZ + 0.18, sm, 10);
    if (i === 51) {
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.05), new THREE.MeshLambertMaterial({ color: '#efe9d8' }));
      lab.name = 'works:label52';
      lab.position.copy(kit.worldOf(sm, x, tinY + 0.07, backZ + 0.243));
      labelGroup.add(lab);
    } else T.plane(P, 'plain', '#ece6d6', 0.07, 0.05, x, tinY + 0.07, backZ + 0.242, sm);
  }
  // Other things: a workbench with the stock book, rollers, a stack of tins by the door, a ladder.
  T.table(P, sm, 2.6, -2.4, { w: 1.8, d: 0.8, colour: '#8f7a5e' });
  T.box(P, 'plain', '#2f4d66', 0.34, 0.04, 0.46, 2.3, 0.79, -2.4, sm);
  T.box(P, 'plain', '#efe9d8', 0.32, 0.01, 0.44, 2.3, 0.815, -2.4, sm);
  for (let i = 0; i < 3; i++) T.put(P, 'cloth', '#e9e4d8', new THREE.CylinderGeometry(0.05, 0.05, 0.25, 8).rotateZ(Math.PI / 2).translate(3.0 + i * 0.12, 0.8, -2.2), sm);
  for (let i = 0; i < 4; i++) T.rod(P, 'plain', '#f2f0ea', 0.12, 0.3, -2.9 + (i % 2) * 0.27, 0.15 + Math.floor(i / 2) * 0.3, -1.0, sm, 12);
  {
    const a = bw(-3.02, 0, -1.12);
    const b = bw(-2.51, 0, -0.88);
    P.solid(a.x, b.x, a.z, b.z);
  }
  T.ladder(P, sm, -1.4, -STORE.d + 0.2, { h: 2.6, out: 0.6 });
  T.put(P, 'cloth', '#dcd6c6', new THREE.PlaneGeometry(1.6, 1.1).rotateX(-Math.PI / 2).translate(0.6, 0.016, -3.6), sm);
  // The roller shutter over the doorway: down outside working hours.
  const shutter = new THREE.Group();
  {
    const g = new THREE.BoxGeometry(STORE.doorW + 0.06, 2.25, 0.05);
    const ms = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#8d9498', map: kit.keepTex(slatsTexture()) }));
    ms.name = 'works:shutter';
    ms.position.copy(kit.worldOf(sm, STORE.doorX, 1.125, 0.06));
    shutter.add(ms);
  }
  P.solid(...rect(bw(STORE.doorX - STORE.doorW / 2, 0, -0.2), bw(STORE.doorX + STORE.doorW / 2, 0, 0.1)));
  const shutterBox = P.colliders[P.colliders.length - 1];
  const shutterRect = { ...shutterBox };
  const setOpen = (open) => {
    st.open = open;
    shutter.visible = !open;
    if (open) Object.assign(shutterBox, { minX: 1e6, maxX: 1e6, minZ: 1e6, maxZ: 1e6 });
    else Object.assign(shutterBox, shutterRect);
  };
  setOpen(true); // open while the city is being built (and checked)
  // Paint-store spots.
  const shelfMid = bw((sx0 + sx1) / 2, tinY + 0.1, backZ + 0.3);
  let swatches = null;
  spot('shelf', shelfMid, LABELS.shelf, () => {
    io.clue?.('colour.shelf');
    io.noticed?.('works:shelf');
    if (!swatches) swatches = shelfCanvas();
    io.read?.({ kind: 'look', title: LINES.shelfTitle, lines: [next('shelf', LINES.shelf), LINES.shelfSmall], canvas: swatches });
  }, { radius: 3.2 });
  const t52 = bw(sx0 + 0.1 + step * 51.5, tinY + 0.08, backZ + 0.25);
  spot('tin52', t52, () => (st.label ? LABELS.tin52 : LABELS.tin52Gone), () => {
    if (st.label) {
      st.label = false;
      labelGroup.visible = false;
      io.bag?.add?.('tinLabel');
      io.sound?.paper?.();
      say(LINES.tin52);
      return;
    }
    say(next('tin52Gone', LINES.tin52Gone));
  }, { radius: 1.9 });
  spot('book', bw(2.3, 0.82, -2.4), LABELS.book, () => {
    const b = next('book', LINES.book);
    io.sound?.paper?.();
    io.read?.({ kind: 'paper', title: b.title, lines: b.lines });
  });
  spot('tins', bw(-2.75, 0.6, -1.0), () => io.jobAt?.('job:tinsFrom') || '', () => io.doJob?.('job:tinsFrom'));
  spot('shutter', bw(STORE.doorX, 1.2, 0.3), () => (st.open ? '' : LABELS.shutter), () => {
    io.sound?.rattle?.();
    say(next('shutter', LINES.shutter));
  });
  spot('windowIn', bw(STORE.winX, 1.25, -STORE.d - 0.3), () => (st.open ? '' : LABELS.windowIn), () => {
    const p = bw(STORE.winX, 0, -STORE.d + 1.2);
    io.sound?.creak?.();
    say(LINES.windowIn);
    io.place?.({ x: p.x, z: p.z, yaw: Math.PI });
  });
  spot('windowOut', bw(STORE.winX, 1.25, -STORE.d + 0.5), () => (st.open ? '' : LABELS.windowOut), () => {
    const p = bw(STORE.winX, 0, -STORE.d - 1.0);
    io.sound?.creak?.();
    say(LINES.windowOut);
    io.place?.({ x: p.x, z: p.z, yaw: 0 });
  });

  // --- A floodlight over the yard ---------------------------------------------------------------------------
  T.rod(P, 'metal', '#6f7579', 0.09, 7, -70, 3.5, -179, null, 8, 0.07);
  T.box(P, 'metal', '#3a3d40', 0.7, 0.4, 0.3, -70, 7.0, -178.8);
  T.put(P, 'glow', '#fff1cf', new THREE.PlaneGeometry(0.6, 0.3).rotateX(Math.PI / 2 + 0.6).translate(-70, 6.8, -178.6));
  P.solid(-70.1, -69.9, -179.1, -178.9);
  // Traces of people: cones, a cable drum, mugs on a pallet.
  for (const [x, z] of [[-79, -171], [-67, -171], [-58, -177]]) {
    T.put(P, 'plain', '#d8742e', new THREE.ConeGeometry(0.17, 0.6, 10).translate(x, 0.3, z));
    T.box(P, 'plain', '#d8742e', 0.36, 0.04, 0.36, x, 0.02, z);
    P.solid(x - 0.18, x + 0.18, z - 0.18, z + 0.18);
  }
  T.put(P, 'wood', '#8a7354', new THREE.CylinderGeometry(0.6, 0.6, 0.12, 14).rotateZ(Math.PI / 2).translate(-88.4, 0.6, -190.3));
  T.put(P, 'wood', '#8a7354', new THREE.CylinderGeometry(0.6, 0.6, 0.12, 14).rotateZ(Math.PI / 2).translate(-87.6, 0.6, -190.3));
  T.put(P, 'cloth', '#3a3d40', new THREE.CylinderGeometry(0.56, 0.56, 0.7, 14).rotateZ(Math.PI / 2).translate(-88, 0.6, -190.3));
  P.solid(-88.5, -87.5, -190.88, -189.72);
  T.pallet(P, null, -82.6, -173.2, { w: 1.1, d: 0.9, hard: false });
  for (const [dx, cl] of [[-0.2, '#e9e4d8'], [0.1, '#a63a2c'], [0.3, '#e9e4d8']]) T.rod(P, 'plain', cl, 0.045, 0.1, -82.6 + dx, 0.2, -173.1, null, 8);

  // Pools of light at night, like the street lamps': the floodlight, the hut, both sides of the store.
  for (const q of [V(-70, 6.8, -178.4), V(-83.5, 2.3, -168.3), bw(STORE.doorX + 1.1, 2.4, 0.4), bw(-STORE.winX + 0.9, 2.3, -STORE.d - 0.4)]) kit.lamps.push(q);
  P.finish();

  // --- The foreman ---------------------------------------------------------------------------------------
  const BOSS = { x: -82.9, z: -168.3, yaw: Math.PI }; // in his doorway, watching the gate (and not the paint store)
  const foreman = { a: null, call: 25 };
  const people = [{
    id: 'works:foreman',
    kind: 'keeper',
    opts: { ...PEOPLE.adult(61), coat: '#d8742e', pants: '#3d4044' },
    character: 'foreman',
    role: 'worker',
    place: 'works',
    errand: 'work',
    talk: true,
    start(a, { minutes: m = 600 } = {}) {
      foreman.a = a;
    },
    drive(a, dt, tools) {
      foreman.a = a;
      const m = tools.minutes;
      const here = foremanIn(m);
      const seen = tools.inView(BOSS.x, BOSS.z, 0.4) && tools.distP(BOSS.x, BOSS.z) < 30;
      if (here && a.hidden && !seen) tools.show(a, BOSS.x, BOSS.z, BOSS.yaw);
      if (!here && !a.hidden && !seen) tools.hide(a);
      if (a.hidden) return;
      foreman.call -= dt;
      if (foreman.call < 0 && tools.distP(a.x, a.z) < 9) {
        foreman.call = 40 + Math.random() * 30;
        tools.say(a, next('foremanCalls', LINES.foremanCalls), SPEAKER.foreman);
      }
      if (tools.distP(a.x, a.z) < 4) tools.lookAtPlayer(a, false);
    },
  }];

  return {
    parts: [P],
    groups: [tarps, wheel, shutter, labelGroup],
    spots,
    anchors: { gate: V((GATE[0] + GATE[1]) / 2, 0, FRONT), paintStore: bw(STORE.doorX, 0, 0.8), backWindow: bw(STORE.winX, 0, -STORE.d - 1.0) },
    people,
    update(dt, player, now) {
      const m = now && Number.isFinite(now.minutes) ? now.minutes : minutes();
      const open = isOpen(m);
      if (open !== st.open) setOpen(open);
      if (st.crank > 0) {
        st.crank -= dt;
        wheel.rotation.x -= dt * 6;
      }
    },
    reset({ day = 1, minutes: m = 600, fresh = true } = {}) {
      st.day = day;
      setOpen(isOpen(m));
      if (fresh) {
        coverAll();
        st.label = true;
        labelGroup.visible = true;
      }
    },
  };
}

// --- Small things of its own -----------------------------------------------------------------------

const rect = (a, b) => [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)];

function mergeAll(list) {
  // Plain merge of non-indexed geometries with position and normal only.
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

// A sheet thrown over a standing figure: a lumpy cone with a round top.
function tarpGeometry() {
  const g = new THREE.CylinderGeometry(0.3, 0.6, 1.95, 10, 4).translate(0, 0.975, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 1 + 0.08 * Math.sin(i * 1.7) * (y < 1.8 ? 1 : 0);
    p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k + (y > 1.1 && y < 1.6 ? 0.06 : 0));
  }
  const top = new THREE.SphereGeometry(0.32, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0, 1.95, 0);
  // The pointing arm makes a bulge in the sheet, on the side it points to.
  const arm = new THREE.CylinderGeometry(0.12, 0.2, 0.95, 8).rotateX(Math.PI / 2 - 0.25).translate(0.3, 1.62, 0.45);
  const merged = mergeAll([g.toNonIndexed(), top.toNonIndexed(), arm.toNonIndexed()]);
  merged.computeVertexNormals();
  return merged;
}

// A bronze man on a pallet, his arm out; dir 1 points south (+z), -1 north.
function bronzeMan(T, P, x, z, dir) {
  const c = '#6e5032';
  const y = 0.15;
  for (const s of [-0.12, 0.12]) T.box(P, 'metal', c, 0.16, 0.8, 0.2, x + s, y + 0.4, z);
  T.put(P, 'metal', c, new THREE.CylinderGeometry(0.22, 0.32, 0.85, 8).translate(x, y + 1.2, z)); // the coat
  T.put(P, 'metal', c, new THREE.SphereGeometry(0.13, 8, 6).translate(x, y + 1.78, z));
  T.box(P, 'metal', c, 0.12, 0.55, 0.12, x - 0.27, y + 1.25, z); // the arm down
  T.bar(P, 'metal', c, 0.06, [x + 0.26, y + 1.5, z], [x + 0.32, y + 1.72, z + dir * 0.72]); // the arm pointing
}

function slatsTexture() {
  const [c, g] = makeCanvas(64, 128);
  g.fillStyle = '#c9cdd0';
  g.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 8) {
    g.fillStyle = '#9aa0a4';
    g.fillRect(0, y, 64, 2);
  }
  return toTexture(c);
}

// The close-up of the shelf: sixty swatches in a row, each with its number.
function shelfCanvas() {
  const [c, g] = makeCanvas(1024, 256);
  g.fillStyle = '#e4ded0';
  g.fillRect(0, 0, 1024, 256);
  const col = new THREE.Color();
  const w = 1000 / 60;
  for (let i = 0; i < 60; i++) {
    tinColour(i, col);
    g.fillStyle = `#${col.getHexString()}`;
    g.fillRect(12 + i * w, 60, w + 0.5, 130);
  }
  g.fillStyle = '#2a2c30';
  fitFont(g, '0417/1', 22, 160, 'bold');
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText('0417/1', 12, 220);
  g.textAlign = 'right';
  g.fillText('0417/60', 1012, 220);
  g.textAlign = 'center';
  g.font = `bold 18px ${FONT}`;
  g.fillText('0417/52', 12 + 51.5 * w, 32);
  return c;
}
