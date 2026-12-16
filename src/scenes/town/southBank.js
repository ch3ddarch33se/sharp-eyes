import * as THREE from 'three';
import { seededRandom } from '../props/cityKit.js';
import { cycler, makeAtlas, plate } from './allotments.js';
import { LOTS } from './townPlan.js';
import { stander, stroller, within } from './stander.js';
import { BANK as W } from '../../data/town/southBank.js';
import { ITEMS } from '../../data/items.js';
import { CHEAP } from '../../data/leads.js';

// The low bank, over the canal (LOTS.southBank, x -75..56, z 84.5..154). Nobody has straightened it
// yet: no lampposts, no cameras, no two doors alike. Two bridges lead to it (./canal.js).
//
//   z  84.5- 90   Bank Street, along the water
//      90  - 97   old houses, fronts north       gaps at x -54..-52, -32..-28 (Bridge Lane),
//      97  -100   the back alley                          -8..8 (the pump), 31..35
//     100  -107   old houses, fronts south, and the picture house
//     107  -113   Low Street
//     113  -137   the football ground, the old fair, the night market
//     138  -146   the old railway, on fourteen arches (some bricked up, some lived in, the last one open)
//     146  -154   behind it, at the east end only: pieces of the wall

const L = LOTS.southBank;
const CUTS = [-75, -32, 8, 56];
const ARCHES = 14;
const PITCH = (L.x1 - L.x0) / ARCHES;
const R = 3.1; // an arch: this far to either side of its middle,
const SPRING = 2.5; // straight up to here, then round
const TOP = 8.2;
const Z0 = 138;
const Z1 = 146;
export const archX = (n) => L.x0 + PITCH * (n - 0.5); // n from 1, west to east
// What is in each arch, west to east.
const IN = ['brick', 'home', 'brick', 'four', 'brick', 'posters', 'shop', 'brick', 'nine', 'store', 'store', 'fire', 'brick', 'open'];
const DUSK = [960, 1500]; // the market, from four in the afternoon to one at night

export function buildSouthBank(kit, { io, tools: T } = {}) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const say = (text, who = '') => text && io?.say?.(text, who);
  const minutes = () => (io?.minutes ? io.minutes() : 600);
  const spots = [];
  const people = [];
  const groups = [];
  const rnd = seededRandom(8418);
  const m0 = kit.frame(0, 0, 0);
  const town = CUTS.slice(0, 3).map((_, i) => kit.part(`lowBank${i + 1}`));
  const line = CUTS.slice(0, 3).map((_, i) => kit.part(`lowArches${i + 1}`));
  const pick = (list, x) => list[x < CUTS[1] ? 0 : x < CUTS[2] ? 1 : 2];
  const at = (x) => pick(town, x);
  const add = (id, w, pos, more = {}) => {
    const next = w.lines && !w.title ? cycler(w.lines) : null;
    spots.push({ id: `bank:${id}`, pos, radius: 2.4, minDot: 0.65, label: w.label, use: () => (w.title ? io?.read?.({ kind: 'wall', title: w.title, lines: w.lines }) : say(next())), ...more });
  };
  // A thing that is only something to look into while somebody has sent you there.
  const lead = (id, pos, more = {}) => spots.push({ id, pos, radius: 2.6, minDot: 0.55, bonus: 0.3, label: () => io?.leadAt?.(id) || '', use: () => io?.leadUse?.(id), ...more });

  // Every word over here is on one picture, so that a sign costs nothing to draw.
  const A = makeAtlas(kit, 'lowBank', 1024);
  const sign = (P, lines, { w: cw, h: ch, bg, fg, border = '#6d6556' }, w, h, x, y, z, rotY = 0, m = null) => A.plane(P, A.cell(cw, ch, (g, a, b) => plate(g, a, b, lines, { bg, fg, border })), w, h, x, y, z, m, rotY);
  const board = (P, m, lines, { x = 0, y, w, h, bg, fg = '#f0e6cf', z = 0.06 }) => {
    T.box(P, 'wood', T.tone(bg, 0.7), w + 0.06, h + 0.06, 0.05, x, y, z - 0.03, m);
    const cw = Math.min(512, Math.round(w * 130 + 60));
    sign(P, lines, { w: cw, h: Math.round((cw * h) / w), bg, fg }, w, h, x, y, z, 0, m);
  };

  // --- The ground -----------------------------------------------------------------------------------
  for (let i = 0; i < 3; i++) {
    const P = town[i];
    const [a, b] = [CUTS[i], CUTS[i + 1]];
    T.flat(P, 'stone', '#9c9078', a, b, L.z1, 90, 0.012); // Bank Street
    T.flat(P, 'stone', '#857a68', a, b, 90, 107, 0.012);
    T.flat(P, 'stone', '#70675a', a, b, 97, 100, 0.014); // the alley
    T.flat(P, 'stone', '#9c9078', a, b, 107, 113, 0.013); // Low Street
    T.flat(P, 'dirt', '#9a8c6c', a, b, 113, Z0, 0.012);
    P.walk(a, b, L.z1 - 0.2, Z0);
  }
  T.flat(town[0], 'grass', '#86a06c', -72, -38, 114, 134, 0.016);
  T.flat(town[1], 'grass', '#8ba272', -31.9, -2, 114.5, 133, 0.016);
  T.tufts(town[0], -74, -36, 134.5, 137.5, { n: 120, seed: 3 });
  T.tufts(town[2], 33, 55, 114, 137, { n: 160, seed: 5 });

  // --- The houses: every one a different colour, height and roof --------------------------------------
  const WALLS = ['#d9a15f', '#c9775a', '#8fa97f', '#7f9fb5', '#d8b64c', '#c98f9a', '#e3cfa4', '#a9b7a0', '#b5654a', '#93869f'];
  let n = 0;
  const homes = {};
  const row = (x0, x1, count, z, yaw, own = {}) => {
    const w = (x1 - x0) / count;
    for (let i = 0; i < count; i++, n++) {
      const x = x0 + w * (i + 0.5);
      const m = kit.frame(x, z, yaw);
      const floors = n % 5 === 3 ? 3 : n % 4 === 1 ? 1 : 2;
      const got = T.house(at(x), m, {
        w, d: 7, floors, floorH: 2.8, wall: WALLS[(n * 7 + 2) % WALLS.length], kind: n % 3 === 1 ? 'brick' : 'plaster', trim: ['#f0e6cf', '#d9cdb2', '#efe9dc'][n % 3],
        shutters: n % 2 ? T.OLD_TRIMS[(n * 5) % T.OLD_TRIMS.length] : null, roof: ['gable', 'gableFront', 'shed', 'gable'][n % 4], roofColour: T.OLD_ROOFS[n % T.OLD_ROOFS.length],
        rise: 1.3 + (n % 3) * 0.4, cols: w < 5.9 ? 2 : 3, chimney: n % 2, flowers: n % 4 === 2 ? ['#d7607a', '#e8c547', '#f0ece0'] : null, plinth: '#7f7468', back: true,
        door: { col: n % 2, color: T.OLD_DOORS[(n * 3 + 1) % T.OLD_DOORS.length] }, ...(own[i] || {}),
      });
      homes[n] = { m, w, got, x };
    }
  };
  const N = Math.PI;
  row(-72, -54, 3, 90, N);
  row(-52, -32, 3, 90, N, { 1: { door: { col: 1, color: '#1f4e79' }, wall: '#e3cfa4', floors: 2 } }); // the blue door
  const blue = homes[4];
  row(-28, -8, 3, 90, N);
  row(8, 31, 4, 90, N);
  row(35, 53, 3, 90, N);
  row(-72, -54, 3, 107, 0);
  row(-28, -8, 3, 107, 0);
  row(8, 31, 4, 107, 0);

  // The hooks beside the blue door.
  {
    const P = at(blue.x);
    const hx = blue.got.doorX > 0 ? -1.9 : 1.9;
    T.box(P, 'wood', '#6f5a43', 2.5, 0.16, 0.04, hx, 1.75, 0.03, blue.m);
    for (let k = 0; k < 11; k++) T.box(P, 'metal', '#3a3d40', 0.03, 0.09, 0.05, hx - 1.1 + k * 0.22, 1.71, 0.05, blue.m);
    T.bar(P, 'cloth', '#3f4b5a', 0.035, [hx + 1.1, 1.62, 0.055], [hx + 1.1, 0.95, 0.055], blue.m, 6);
    const p = kit.worldOf(blue.m, hx, 1.6, 0.1);
    add('hooks', W.hooksLook, V(p.x, p.y, p.z), { label: () => (io?.leadAt?.('lead:hooks') ? '' : W.hooksLook.label) });
    lead('lead:hooks', V(p.x, p.y, p.z));
  }

  // --- The back alley: bins, crates, washing, lamps that nobody reads by ------------------------------
  for (let k = 0; k < 17; k++) {
    const x = -70 + k * 7.3 + rnd() * 2;
    if ((x > -33.5 && x < -26.5) || (x > -9 && x < 9) || (x > 29.5 && x < 36.5) || x > 52 || (x > -55 && x < -51)) continue;
    const P = at(x);
    const north = k % 2 === 0;
    const z = north ? 97.45 : 99.55;
    if (k % 3 === 0) T.bin(P, m0, x, z, { colour: ['#59615a', '#6b6f72', '#7d6a55'][k % 3] });
    else if (k % 3 === 1) T.crate(P, m0, x, z, {});
    else T.barrel(P, m0, x, z, {});
    T.bar(P, 'metal', '#ddd8cc', 0.006, [x + 2, 4.3, 97], [x + 2, 4.3, 100], null, 4);
    for (let q = 0; q < 4; q++) T.box(P, 'cloth', ['#c9775a', '#e9e6dd', '#7f9fb5', '#d8b64c', '#8fa97f'][(q + k) % 5], 0.012, 0.5 + 0.12 * (q % 2), 0.4, x + 2, 4.0 - 0.06 * (q % 2), 97.6 + q * 0.6);
    if (k % 4 === 0) T.wallLamp(P, kit.frame(x + 1, 97.02, 0), { y: 2.7 });
  }

  // --- The little square with the pump ------------------------------------------------------------------
  {
    const P = town[1];
    T.box(P, 'stone', '#a39a86', 1.3, 0.22, 1.3, -2.5, 0.11, 98.5);
    T.box(P, 'metal', '#2f4d45', 0.34, 1.25, 0.34, -2.5, 0.84, 98.5);
    T.rod(P, 'metal', '#2f4d45', 0.2, 0.22, -2.5, 1.56, 98.5, null, 8);
    T.bar(P, 'metal', '#3a3d40', 0.03, [-2.5, 1.3, 98.5], [-1.95, 1.0, 98.5], null, 6);
    T.bar(P, 'metal', '#3a3d40', 0.025, [-2.5, 1.35, 98.5], [-2.95, 0.85, 98.3], null, 6);
    P.solid(-3.15, -1.85, 97.85, 99.15);
    add('pump', W.pump, V(-2.5, 1.1, 98.5));
    T.tree(town[1], 4.5, 102.5, { kind: 'round', h: 6.2, seed: 12 });
    P.bench(5.6, 95.2, -Math.PI / 2);
    T.planter?.(P, m0, -6.6, 92.2, {});
    T.crate(P, m0, 0.6, 93.6, { w: 0.8, h: 0.3, d: 0.6, colour: '#8a6f4f' });
    T.crate(P, m0, -5.8, 104.6, {});
    // The board by the bridge: what the city has to say about this side.
    const sm = kit.frame(-33.3, 85.6, N);
    for (const x of [-0.75, 0.75]) T.box(P, 'metal', '#6d7276', 0.07, 2.1, 0.07, x, 1.05, -0.04, sm);
    board(P, sm, W.signs.bridge, { x: 0, y: 1.7, w: 1.9, h: 0.75, bg: '#e8e6df', fg: '#2a2c30', z: 0.04 });
    P.solid(-34.3, -32.3, 85.55, 85.68);
    board(P, kit.frame(-28, 93, -Math.PI / 2), [W.signs.lane], { x: 0, y: 2.7, w: 1.5, h: 0.3, bg: '#7c2f2c' });
  }

  // --- The picture house --------------------------------------------------------------------------------
  {
    const P = town[0];
    const m = kit.frame(-42, 107, 0);
    T.box(P, 'plaster', '#b9a58a', 20, 9.4, 6.6, 0, 4.7, -3.7, m);
    P.solid(-52, -32, 100, 106.6);
    kit.footprint?.(-52, -32, 100, 107);
    P.footprint?.(-52, -32, 100, 107);
    for (const x of [-9.4, -5.2, 5.2, 9.4]) {
      T.box(P, 'stone', '#d3c3a3', 0.9, 9.9, 0.4, x, 4.95, -0.2, m);
      P.solid(-42 + x - 0.45, -42 + x + 0.45, 106.6, 107);
    }
    T.box(P, 'stone', '#d3c3a3', 20.4, 0.5, 7, 0, 9.6, -3.5, m);
    for (let k = 0; k < 5; k++) T.box(P, 'stone', '#c9775a', 9.4 - k * 1.7, 0.5, 0.5, 0, 10.1 + k * 0.5, -0.4, m);
    T.box(P, 'wood', '#7c2f2c', 11, 0.9, 1.9, 0, 3.75, 0.65, m); // the canopy
    sign(P, W.cinema.board, { w: 1024, h: 128, bg: '#efe9d8', fg: '#1d1f22', border: '' }, 10.4, 0.72, -42, 3.75, 107 + 1.62, 0);
    board(P, m, [W.cinema.name], { x: 0, y: 7.2, w: 8.6, h: 1.1, bg: '#7c2f2c', fg: '#f0e6cf', z: -0.34 });
    for (let k = 0; k < 4; k++) {
      const x = -2.7 + k * 1.8;
      T.box(P, 'wood', '#5b2522', 1.5, 2.5, 0.06, x, 1.25, -0.38, m);
      T.box(P, 'plain', '#20242a', 1.1, 1.3, 0.03, x, 1.6, -0.34, m);
    }
    for (const x of [-7.3, 7.3]) {
      T.box(P, 'wood', '#3a3533', 1.9, 2.6, 0.06, x, 2.0, -0.38, m);
      T.box(P, 'plain', '#cfc6b0', 1.6, 2.3, 0.02, x, 2.0, -0.34, m);
    }
    add('cinema', W.cinema, V(-42, 1.6, 106.7), { radius: 3 });
  }

  // --- The football ground -------------------------------------------------------------------------------
  for (const x of [-69, -41]) {
    const P = town[0];
    for (const z of [121.6, 126.4]) {
      T.box(P, 'wood', '#efe9dc', 0.1, 2.1, 0.1, x, 1.05, z);
      P.solid(x - 0.05, x + 0.05, z - 0.05, z + 0.05);
    }
    T.box(P, 'wood', '#efe9dc', 0.1, 0.1, 4.9, x, 2.12, 124);
  }
  T.flat(town[0], 'dirt', '#a39571', -67, -62, 121, 127, 0.02);
  T.flat(town[0], 'dirt', '#a39571', -48, -43, 121, 127, 0.02);
  T.put(town[0], 'plain', '#b5654a', new THREE.SphereGeometry(0.13, 10, 8).translate(-55, 0.14, 118));
  town[0].solid(-55.13, -54.87, 117.87, 118.13);
  for (let i = 0; i < 3; i++) people.push(stroller({ id: `bank:kid${i + 1}`, roam: [-66, -44, 115.5, 132.5], hours: [930, 1170], role: 'child', look: 4200 + i * 13, speed: 2.5, rest: 0.8, calls: W.kids, every: 14, errand: 'play' }));

  // --- The old fair: a ring of horses that has not turned for years ----------------------------------------
  {
    const P = town[1];
    const [cx, cz] = [-17, 123.5];
    T.put(P, 'wood', '#a5805a', new THREE.CylinderGeometry(4.9, 4.9, 0.03, 28).translate(cx, 0.03, cz));
    T.put(P, 'wood', '#8f6c49', new THREE.RingGeometry(4.5, 4.9, 28).rotateX(-Math.PI / 2).translate(cx, 0.052, cz));
    T.box(P, 'wood', '#c9b27a', 1.5, 3.6, 1.5, cx, 1.8, cz);
    for (const [dx, dz] of [[0.76, 0], [-0.76, 0], [0, 0.76], [0, -0.76]]) T.box(P, 'plain', '#93a7b4', dx ? 0.02 : 1.0, 2.0, dx ? 1.0 : 0.02, cx + dx, 1.7, cz + dz);
    P.solid(cx - 0.77, cx + 0.77, cz - 0.77, cz + 0.77);
    const roof = new THREE.ConeGeometry(5.3, 1.7, 16, 1, true).translate(cx, 4.65, cz);
    T.put(P, 'cloth', '#b8493a', roof);
    T.put(P, 'cloth', '#efe6d2', new THREE.CylinderGeometry(5.3, 5.3, 0.5, 16, 1, true).translate(cx, 3.6, cz));
    T.put(P, 'cloth', '#7c2f2c', new THREE.CircleGeometry(5.25, 16).rotateX(Math.PI / 2).translate(cx, 3.82, cz));
    T.put(P, 'metal', '#d8b64c', new THREE.SphereGeometry(0.22, 10, 8).translate(cx, 5.6, cz));
    const coats = ['#e9e2cf', '#93806a', '#c98f9a', '#7f9fb5', '#efe9dc', '#5b4a3f', '#d8b64c', '#8fa97f'];
    const horse = (x, z, yaw, colour) => {
      const m = kit.frame(x, z, yaw);
      const body = new THREE.SphereGeometry(0.34, 12, 9).scale(0.62, 0.72, 1.55).translate(0, 1.02, 0);
      T.put(P, 'plain', colour, body, m);
      T.put(P, 'plain', colour, new THREE.CylinderGeometry(0.1, 0.21, 0.56, 8).scale(0.8, 1, 1.25).rotateX(0.72).translate(0, 1.3, 0.5), m);
      T.put(P, 'plain', colour, new THREE.CapsuleGeometry(0.085, 0.26, 4, 9).scale(0.85, 1, 1.1).rotateX(2.05).translate(0, 1.47, 0.84), m);
      for (const ex of [-0.05, 0.05]) T.put(P, 'plain', colour, new THREE.ConeGeometry(0.03, 0.11, 5).translate(ex, 1.63, 0.7), m);
      T.box(P, 'cloth', '#4a382c', 0.05, 0.5, 0.12, 0, 0, 0, new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeRotationX(0.72).setPosition(0, 1.4, 0.4)));
      for (const [lx, lz, tilt] of [[-0.12, 0.36, 0.5], [0.12, 0.36, -0.2], [-0.12, -0.36, -0.5], [0.12, -0.36, 0.2]]) T.put(P, 'plain', colour, new THREE.CylinderGeometry(0.05, 0.035, 0.66, 6).translate(0, -0.33, 0).rotateX(tilt).translate(lx, 0.88, lz), m);
      T.put(P, 'cloth', '#7c2f2c', new THREE.SphereGeometry(0.24, 9, 6, 0, Math.PI * 2, 0, 1.2).scale(0.9, 0.6, 1.1).translate(0, 1.17, -0.04), m);
      T.put(P, 'cloth', '#5a4636', new THREE.ConeGeometry(0.07, 0.5, 6).rotateX(-2.5).translate(0, 0.98, -0.62), m);
      T.bar(P, 'metal', '#d8b64c', 0.025, [0, 0.04, -0.02], [0, 3.6, -0.02], m, 6);
      T.solid(P, m, -0.22, 0.22, -0.7, 0.95);
    };
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      for (const [j, r] of [[0, 2.3], [1, 3.75]]) horse(cx + Math.sin(a) * r, cz + Math.cos(a) * r, a + Math.PI / 2, coats[k * 2 + j]);
    }
    const hp = V(cx, 1.4, cz - 3.75);
    add('horse', W.horse, hp, { label: () => (io?.leadAt?.('lead:horse') ? '' : W.horse.label) });
    lead('lead:horse', hp);
    // A ticket hut beside it, shut.
    T.box(P, 'wood', '#2f5d50', 1.5, 2.3, 1.3, -25.2, 1.15, 118);
    T.box(P, 'cloth', '#d8b64c', 1.8, 0.1, 1.6, -25.2, 2.36, 118);
    T.box(P, 'wood', '#1f3f36', 0.9, 0.7, 0.03, -25.2, 1.5, 117.34);
    P.solid(-25.95, -24.45, 117.35, 118.65);
  }

  // --- The night market ----------------------------------------------------------------------------------
  {
    const P = town[2];
    const cloths = [['#b8493a', '#efe6d2'], ['#2f5d50', '#efe6d2'], ['#1f4e79', '#e9d9b0'], ['#d8a021', '#efe6d2'], ['#5b3a6b', '#efe6d2']];
    const stall = (x, z, yaw, k, sign) => {
      const m = kit.frame(x, z, yaw);
      T.box(P, 'wood', '#8a6f4f', 2.6, 0.88, 0.7, 0, 0.44, 0, m);
      T.box(P, 'wood', '#a88a62', 2.7, 0.05, 0.8, 0, 0.905, 0, m);
      T.solid(P, m, -1.35, 1.35, -0.4, 0.4);
      for (const s of [-1.3, 1.3]) {
        T.box(P, 'wood', '#6f5a43', 0.07, 2.5, 0.07, s, 1.25, -1.5, m);
        T.box(P, 'wood', '#6f5a43', 0.07, 1.7, 0.07, s, 1.7, -0.35, m);
        T.solid(P, m, s - 0.04, s + 0.04, -1.54, -1.46);
      }
      T.box(P, 'wood', '#6f5a43', 2.7, 0.06, 0.06, 0, 2.5, -1.5, m);
      const g = new THREE.BoxGeometry(2.9, 0.03, 2.3).rotateX(0.1).translate(0, 2.5, -0.55);
      T.put(P, 'cloth', cloths[k][0], g, m);
      for (let q = 0; q < 8; q++) T.box(P, 'cloth', cloths[k][q % 2], 0.36, 0.24, 0.015, -1.27 + q * 0.363, 2.28, 0.6, m);
      board(P, m, [sign], { x: 0, y: 0.5, w: 1.5, h: 0.34, bg: '#2f3234', fg: '#f0e6cf', z: 0.39 });
      for (let q = 0; q < 7; q++) {
        const c = ['#d8b64c', '#c9775a', '#7f9fb5', '#e9e2cf', '#8fa97f'][(q * 3 + k) % 5];
        const gx = -1.05 + q * 0.35;
        if ((q + k) % 3 === 0) T.box(P, 'plain', c, 0.18, 0.2, 0.18, gx, 1.03, 0.02, m);
        else if ((q + k) % 3 === 1) T.put(P, 'plain', c, new THREE.CylinderGeometry(0.07, 0.09, 0.24, 9).translate(gx, 1.05, 0.05), m);
        else T.put(P, 'plain', c, new THREE.SphereGeometry(0.1, 9, 7).translate(gx, 1.02, 0.0), m);
      }
      return m;
    };
    const places = [[11.5, 117.5, 0], [16.6, 117.5, 0], [21.7, 117.5, 0], [14, 125.2, N], [19.4, 125.2, N]];
    const open = () => within(minutes(), DUSK);
    W.market.stalls.forEach((s, k) => {
      const [x, z, yaw] = places[k];
      const m = stall(x, z, yaw, k, s.sign);
      const p = kit.worldOf(m, 0, 1.1, 0);
      const back = kit.worldOf(m, 0.2, 0, -0.95);
      const next = cycler(s.says);
      people.push(stander({ id: `bank:${s.id}`, x: back.x, z: back.z, yaw: yaw + N, hours: DUSK, character: 'citizen', role: k % 2 ? 'elder' : 'adult', look: 4300 + k * 31, opts: { band: false }, errand: 'stall' }));
      spots.push({
        id: `bank:stall:${s.id}`, pos: V(p.x, p.y, p.z), radius: 2.6, minDot: 0.6, label: () => (open() ? s.label : ''),
        use() {
          if (!open()) return say(W.market.closed);
          if (s.good) {
            if (!io?.spend?.(s.price)) return say(W.market.poor);
            io?.bag?.add?.(s.good, 1);
            io?.sound?.click?.();
            say(`${ITEMS[s.good].name}. ${next()}`);
          } else say(next());
        },
      });
    });
    // The one with the tray, who will tell you anything for a credit.
    {
      const [x, z, yaw] = places[4];
      const m = stall(x, z, yaw, 4, 'FACTS');
      const p = kit.worldOf(m, 0, 1.1, 0);
      const back = kit.worldOf(m, 0.2, 0, -0.95);
      people.push(stander({ id: 'bank:facts', x: back.x, z: back.z, yaw: yaw + N, hours: DUSK, character: 'dealer', place: 'tray', look: 4391, opts: { coat: '#b5654a', hat: '#d8b64c', band: false }, speaker: CHEAP.speaker, calls: ['Facts! One credit!'], every: 38 })); // NEW
      let told = 0;
      spots.push({
        id: 'bank:facts', pos: V(p.x, p.y, p.z), radius: 2.6, minDot: 0.6, label: () => (open() ? CHEAP.label : ''),
        use() {
          if (!open()) return say(CHEAP.shut);
          if (!io?.spend?.(CHEAP.price)) return say(CHEAP.poor, CHEAP.speaker);
          say(told < CHEAP.facts.length ? CHEAP.facts[told] : CHEAP.again, CHEAP.speaker);
          told = told < CHEAP.facts.length ? told + 1 : 0;
        },
      });
    }
    // Strings of bulbs over it, from pole to pole.
    const poles = [[8.6, 115], [24.8, 115], [8.6, 127.4], [24.8, 127.4]];
    for (const [x, z] of poles) {
      T.box(P, 'wood', '#5f4d3a', 0.12, 3.9, 0.12, x, 1.95, z);
      P.solid(x - 0.06, x + 0.06, z - 0.06, z + 0.06);
    }
    for (const [a, b] of [[0, 1], [2, 3], [0, 3], [1, 2]]) {
      const [p, q] = [poles[a], poles[b]];
      let last = null;
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const now = [p[0] + (q[0] - p[0]) * t, 3.8 - Math.sin(t * N) * 0.55, p[1] + (q[1] - p[1]) * t];
        if (last) T.bar(P, 'plain', '#2f3234', 0.008, last, now, null, 4);
        if (k && k < 10) T.put(P, 'glow', '#f6d99a', new THREE.SphereGeometry(0.055, 7, 5).translate(now[0], now[1] - 0.06, now[2]));
        last = now;
      }
    }
    // A boat out of the water, and the shed it came from.
    T.box(P, 'wood', '#6f6250', 8, 3.2, 4.6, 45, 1.6, 102.6);
    T.box(P, 'metal', '#86503f', 8.4, 0.12, 5, 45, 3.26, 102.6);
    T.box(P, 'wood', '#4f4538', 2.6, 2.6, 0.05, 45, 1.3, 104.93);
    P.solid(41, 49, 100.3, 104.95);
    P.footprint?.(41, 49, 100.3, 104.9);
    const boat = new THREE.CylinderGeometry(0.75, 0.75, 4, 12, 1, false, 0, N).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(44, 0.02, 108.8);
    T.put(P, 'wood', '#7f9fb5', boat);
    P.solid(42, 46, 108.05, 109.55);
    add('boat', W.boat, V(44, 0.5, 108.2), { low: true });
  }

  // --- The old railway ---------------------------------------------------------------------------------------
  // One wall with the openings cut out of its foot, the same from behind, and a barrel over each opening.
  const inward = (g) => {
    const ix = g.index;
    for (let k = 0; k < ix.count; k += 3) {
      const t = ix.getX(k);
      ix.setX(k, ix.getX(k + 2));
      ix.setX(k + 2, t);
    }
    const nn = g.attributes.normal;
    for (let k = 0; k < nn.count; k++) nn.setXYZ(k, -nn.getX(k), -nn.getY(k), -nn.getZ(k));
    return g;
  };
  const archShape = (r, spring, seg = null) => {
    const s = seg || new THREE.Shape();
    s.moveTo(-r, 0);
    s.lineTo(-r, spring);
    s.absarc(0, spring, r, N, 0, true);
    s.lineTo(r, 0);
    return s;
  };
  const face = (x0, x1, flip) => {
    const s = new THREE.Shape();
    const X = (x) => (flip ? -x : x); // seen from the front, the world runs the other way
    const list = [];
    for (let k = 1; k <= ARCHES; k++) if (archX(k) > x0 && archX(k) < x1) list.push(X(archX(k)));
    list.sort((a, b) => a - b);
    const [lo, hi] = flip ? [-x1, -x0] : [x0, x1];
    s.moveTo(lo, 0);
    for (const c of list) {
      s.lineTo(c - R, 0);
      s.lineTo(c - R, SPRING);
      s.absarc(c, SPRING, R, N, 0, true);
      s.lineTo(c + R, 0);
    }
    s.lineTo(hi, 0);
    s.lineTo(hi, TOP);
    s.lineTo(lo, TOP);
    return new THREE.ShapeGeometry(s, 9);
  };
  const ends = [L.x0, (archX(5) + archX(4)) / 2, (archX(9) + archX(10)) / 2, L.x1];
  const BRICK = '#9a6a53';
  for (let i = 0; i < 3; i++) {
    const P = line[i];
    const [a, b] = [ends[i], ends[i + 1]];
    T.put(P, 'brick', BRICK, face(a, b, true), kit.frame(0, Z0, N));
    if (b > 30) T.put(P, 'brick', '#8b5f4b', face(a, b, false), kit.frame(0, Z1, 0));
    T.box(P, 'stone', '#b3a58c', b - a, 0.34, Z1 - Z0 + 0.5, (a + b) / 2, TOP + 0.17, (Z0 + Z1) / 2);
    for (const z of [Z0 + 0.1, Z1 - 0.1]) T.box(P, 'brick', '#8d604c', b - a, 0.95, 0.34, (a + b) / 2, TOP + 0.8, z);
    for (const s of [-0.75, 0.75]) T.box(P, 'metal', '#6a4b3a', b - a, 0.12, 0.08, (a + b) / 2, TOP + 0.5, 142 + s);
  }
  const O = {}; // the middle of each arch, by what is in it
  IN.forEach((what, k) => {
    const x = archX(k + 1);
    const P = line[x < ends[1] ? 0 : x < ends[2] ? 1 : 2];
    O[what] = { x, P };
    // The pier on its west side (and after the last one, the east side too), its number over the middle.
    const pier = (a, b) => {
      T.box(P, 'brick', '#74513f', b - a, SPRING, Z1 - Z0 - 0.04, (a + b) / 2, SPRING / 2, (Z0 + Z1) / 2);
      P.solid(a, b, Z0, Z1);
    };
    pier(Math.max(L.x0, x - PITCH + R), x - R);
    if (k === ARCHES - 1) pier(x + R, L.x1);
    for (const s of [-1, 1]) T.box(P, 'stone', '#b3a58c', 0.34, 0.22, 0.1, x + s * (R + 0.17), SPRING, Z0 - 0.03); // springers
    sign(P, [String(k + 1)], { w: 64, h: 64, bg: '#efe9d8', fg: '#2a2c30' }, 0.8, 0.8, x, SPRING + R + 0.85, Z0 - 0.012, N);
    const deep = what === 'brick' || what === 'posters' || what === 'nine' ? 0.45 : Z1 - Z0;
    const vault = inward(new THREE.CylinderGeometry(R, R, deep, 18, 1, true, -Math.PI / 2, N).rotateX(-Math.PI / 2)).translate(x, SPRING, Z0 + deep / 2);
    T.put(P, 'brick', '#6f4d3d', vault);
    if (what === 'open') {
      T.flat(P, 'stone', '#6d665a', x - R, x + R, Z0, Z1, 0.014);
      P.walk(x - R, x + R, Z0 - 0.5, Z1 + 0.5);
      return;
    }
    T.put(P, 'brick', deep < 1 ? ['#a57a5f', '#8f7a68', '#b08a6a'][k % 3] : '#5f4335', new THREE.ShapeGeometry(archShape(R, SPRING), 9), kit.frame(x, Z0 + deep, N));
    const wall = Math.min(0.3, Z1 - Z0 - deep + 0.3);
    T.box(P, 'brick', '#5f4335', R * 2, SPRING, wall, x, SPRING / 2, Z0 + deep + wall / 2 + 0.01);
    P.solid(x - R, x + R, Z0 + deep, Z0 + deep + wall);
    if (x > 28) T.put(P, 'brick', '#83594a', new THREE.ShapeGeometry(archShape(R, SPRING), 9), kit.frame(x, Z1 - 0.3, 0)); // seen from behind
    if (deep > 1) {
      T.flat(P, 'stone', '#6d665a', x - R, x + R, Z0, Z1, 0.014);
      P.walk(x - R, x + R, Z0 - 0.5, Z1 - 0.3);
      T.put(P, 'glow', '#f3d08a', new THREE.SphereGeometry(0.07, 8, 6).translate(x, 3.5, Z0 + 3));
      T.bar(P, 'plain', '#2f3234', 0.008, [x, 3.55, Z0 + 3], [x, 5.5, Z0 + 3], null, 4);
    }
  });
  // Somebody lives in the second.
  {
    const { x, P } = O.home;
    T.box(P, 'wood', '#7a6248', 1.0, 0.4, 2.0, x - 2.5, 0.2, Z1 - 1.6);
    T.box(P, 'cloth', '#7f9fb5', 1.02, 0.14, 1.5, x - 2.5, 0.46, Z1 - 1.85);
    P.solid(x - 3.01, x - 1.99, Z1 - 2.6, Z1 - 0.6);
    for (const y of [1.2, 1.7]) {
      T.box(P, 'wood', '#8f7556', 2.6, 0.05, 0.26, x + 1.2, y, Z1 - 0.15);
      for (let q = 0; q < 8; q++) T.put(P, 'plain', ['#b5654a', '#d8b64c', '#8fa97f', '#c9b88a'][(q * 3 + Math.round(y * 10)) % 4], new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8).translate(x + 0.1 + q * 0.31, y + 0.14, Z1 - 0.15));
    }
    T.table(P, m0, x + 1.6, Z1 - 1.7, { w: 1.0, d: 0.7 });
    T.stool(P, m0, x + 0.6, Z1 - 2.4, {});
    T.flat(P, 'cloth', '#93544a', x - 1.4, x + 1.4, Z0 + 3, Z0 + 5.4, 0.02);
    add('home', W.arch.home, V(x + 1.2, 1.5, Z1 - 0.4), { radius: 2.8 });
  }
  // The loose brick in the fourth.
  {
    const { x, P } = O.four;
    T.box(P, 'brick', '#b07b62', 0.24, 0.08, 0.1, x + 1.1, 1.28, Z1 - 0.03);
    T.crate(P, m0, x - 2.4, Z1 - 0.6, {});
    T.sack(P, m0, x - 1.5, Z1 - 0.5, {});
    add('four', W.arch.four, V(x + 1.1, 1.3, Z1 - 0.1), { label: () => (io?.leadAt?.('lead:brick') ? '' : W.arch.four.label) });
    lead('lead:brick', V(x + 1.1, 1.3, Z1 - 0.1));
  }
  {
    const { x, P } = O.posters;
    sign(P, ['LOOK UP!'], { w: 160, h: 212, bg: '#d8c48f', fg: '#7c2f2c' }, 0.9, 1.2, x + 0.8, 1.7, Z0 + 0.44, N);
    sign(P, ['MIND YOUR', 'SURROUNDINGS'], { w: 160, h: 212, bg: '#9fb3a6', fg: '#2a2c30' }, 0.9, 1.2, x - 0.5, 1.62, Z0 + 0.44, N);
    sign(P, ['EVERY WALK', 'BEGINS', 'CLEAN'], { w: 160, h: 212, bg: '#f2f0ea', fg: '#2a2c30' }, 0.9, 1.2, x - 0.12, 1.4, Z0 + 0.43, N);
    add('posters', W.arch.posters, V(x, 1.6, Z0 + 0.4));
  }
  {
    const { x, P } = O.shop;
    T.box(P, 'wood', '#8a6f4f', 3.2, 0.06, 0.7, x, 0.88, Z1 - 0.4);
    for (const s of [-1.5, 1.5]) T.box(P, 'wood', '#6f5a43', 0.1, 0.86, 0.6, x + s, 0.43, Z1 - 0.4);
    P.solid(x - 1.6, x + 1.6, Z1 - 0.75, Z1 - 0.05);
    for (let q = 0; q < 9; q++) T.put(P, 'plain', q === 4 ? '#b0302a' : '#3a3d40', new THREE.TorusGeometry(0.05, 0.014, 5, 12).rotateX(Math.PI / 2).translate(x - 1.2 + q * 0.3, 0.925, Z1 - 0.42 + (q % 2) * 0.12));
    for (const s of [-2.3, 2.4]) T.put(P, 'metal', '#4b5054', new THREE.TorusGeometry(0.33, 0.025, 6, 20).rotateY(0.2).translate(x + s, 0.36, Z1 - 0.12));
    add('shop', W.arch.shop, V(x, 1.0, Z1 - 0.45));
  }
  // A shutter over the ninth.
  {
    const { x, P } = O.nine;
    for (let q = 0; q < 11; q++) T.box(P, 'metal', q % 2 ? '#7a8078' : '#858c83', 3.2, 0.24, 0.05, x, 0.16 + q * 0.245, Z0 + 0.42);
    T.box(P, 'stone', '#b3a58c', 3.6, 0.2, 0.12, x, 2.9, Z0 + 0.4);
    add('nine', W.arch.nine, V(x, 1.1, Z0 + 0.35), { label: () => (io?.leadAt?.('lead:arch9') ? '' : W.arch.nine.label) });
    lead('lead:arch9', V(x, 0.8, Z0 + 0.35));
  }
  for (const [k, what] of IN.entries()) {
    if (what !== 'store') continue;
    const x = archX(k + 1);
    const P = line[x < ends[2] ? 1 : 2];
    for (let q = 0; q < 5; q++) T.crate(P, m0, x - 2.2 + q * 1.05, Z1 - 0.5 - (q % 2) * 0.15, { colour: ['#b4946a', '#a08358'][q % 2] });
    for (let q = 0; q < 3; q++) T.barrel(P, m0, x + 2.4, Z0 + 2.4 + q * 0.8, {});
  }
  // A fire, a sofa, and somebody who is expecting company.
  let flames = null;
  {
    const { x, P } = O.fire;
    T.rod(P, 'metal', '#5b4436', 0.32, 0.86, x, 0.43, Z0 + 3.2, null, 12);
    P.solid(x - 0.3, x + 0.3, Z0 + 2.9, Z0 + 3.5);
    T.box(P, 'cloth', '#6f4a52', 2.1, 0.44, 0.8, x, 0.22, Z1 - 1.0);
    T.box(P, 'cloth', '#634049', 2.1, 0.5, 0.2, x, 0.66, Z1 - 0.7);
    for (const s of [-1, 1]) T.box(P, 'cloth', '#634049', 0.2, 0.62, 0.8, x + s * 1.05, 0.31, Z1 - 1.0);
    P.solid(x - 1.15, x + 1.15, Z1 - 1.4, Z1 - 0.6);
    const geo = new THREE.SphereGeometry(0.12, 8, 8).scale(1, 2.1, 1).translate(0, 0.2, 0);
    flames = new THREE.Group();
    flames.name = 'bank:fire';
    const hot = ['#e8702a', '#f08a2c', '#f7d060'].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 }));
    for (const [c, s, fx, fz] of [[0, 1, -0.1, 0.05], [0, 0.8, 0.12, -0.04], [1, 0.95, 0.02, 0.12], [1, 0.7, -0.04, -0.13], [2, 0.6, 0.02, 0.03]]) {
      const f = new THREE.Mesh(geo, hot[c]);
      f.position.set(fx, 0, fz);
      f.scale.setScalar(s);
      flames.add(f);
    }
    flames.position.set(x, 0.82, Z0 + 3.2);
    groups.push(flames);
    const fp = V(x, 1.0, Z0 + 3.2);
    spots.push({
      id: 'lead:fire', pos: fp, radius: 2.4, minDot: 0.5, bonus: 0.1,
      label: () => ({ new: 'Warm your hands', open: io?.leadAt?.('lead:fire') || '', done: 'Warm your hands' })[io?.leadState?.('bun') || 'new'], // NEW
      use() {
        const s = io?.leadState?.('bun') || 'new';
        if (s === 'new') io?.leadStart?.('bun');
        else if (s === 'open') io?.leadUse?.('lead:fire');
        else say(fireSays());
      },
    });
    people.push(stander({ id: 'bank:fire', x: x + 1.15, z: Z0 + 4.2, yaw: Math.PI / 4, hours: [0, 1440], character: 'raver', place: 'fire', role: 'elder', look: 4411, opts: { coat: '#54634f', hat: '#7c2f2c', band: false }, calls: W.fireCalls, every: 30, near: 7 }));
  }
  const fireSays = cycler(W.fireCalls);

  // --- Behind the last arch: the wall, before it is a wall ------------------------------------------------------
  {
    const P = line[2];
    const x0 = 28;
    T.flat(P, 'dirt', '#8d836c', x0, L.x1, Z1 - 0.32, L.z0, 0.012);
    P.walk(x0, L.x1, Z1 - 0.2, L.z0);
    T.fence(P, x0, L.z0, L.x1, L.z0, { kind: 'mesh', h: 2.4 });
    T.fence(P, x0, Z1, x0, L.z0, { kind: 'mesh', h: 2.4 });
    T.fence(P, L.x1, Z1, L.x1, L.z0, { kind: 'mesh', h: 2.4 });
    const names = [['HOME STREET'], ['SOUTH ROAD'], ['MIDDLE ROAD']];
    for (let k = 0; k < 3; k++) {
      const x = 33.5 + k * 7.2;
      for (let q = 0; q < 5; q++) T.box(P, q % 2 ? 'concrete' : 'stone', q % 2 ? '#a8a7a2' : '#9d9c97', 6, 0.36, 2.6, x, 0.24 + q * 0.42, 151.6);
      P.solid(x - 3, x + 3, 150.3, 152.9);
      sign(P, names[k], { w: 340, h: 64, bg: '#efe9d8', fg: '#2a2c30' }, 1.7, 0.32, x, 1.5, 150.285, N);
    }
    const pp = V(40.7, 1.4, 150.3);
    add('panels', W.panels, pp, { radius: 3.4, label: () => (io?.leadAt?.('lead:panels') ? '' : W.panels.label) });
    lead('lead:panels', pp, { radius: 3.4 });
  }

  // --- The edges of it ------------------------------------------------------------------------------------------
  for (const [x, i] of [[L.x0 + 0.05, 0], [L.x1 - 0.05, 2]]) {
    T.fence(town[i], x, L.z1 + 0.4, x, Z0, { kind: 'board', h: 2 });
    for (let k = 0; k < 6; k++) T.tree(town[i], x + (i ? 2.6 : -2.6) * (1 + (k % 2) * 0.6), 90 + k * 9, { kind: k % 2 ? 'poplar' : 'round', h: 7 + (k % 3) * 1.5, seed: 30 + k + i, solid: false });
  }

  // --- People -----------------------------------------------------------------------------------------------------
  people.push(
    stander({ id: 'bank:crate', x: 0.6, z: 93.0, yaw: 0, hours: [480, 1230], character: 'raver', place: 'crate', role: 'elder', look: 4433, opts: { coat: '#8a3f5c', hat: '#2c2b29', band: false }, calls: W.crateCalls, every: 13, near: 22 }),
    stander({ id: 'bank:bridge', x: -29.4, z: 80.2, yaw: -Math.PI / 2, hours: [500, 1260], character: 'raver', place: 'bridge', role: 'elder', look: 4457, opts: { coat: '#4f6f80', hat: '#c9a24a', band: false }, calls: W.bridgeCalls, every: 30, near: 7 }),
    stroller({ id: 'bank:walk1', from: { x: -60, z: 87.4 }, to: { x: 46, z: 87.2 }, hours: [420, 1290], role: 'elder', look: 4471, opts: { band: false }, calls: W.residents, speed: 0.9 }),
    stroller({ id: 'bank:walk2', from: { x: 40, z: 110.2 }, to: { x: -64, z: 110.4 }, hours: [400, 1400], role: 'parent', look: 4489, opts: { band: false }, calls: W.residents, speed: 1.2 }),
    stroller({ id: 'bank:walk3', roam: [26, 46, 113.5, 135], hours: [600, 1440], role: 'adult', look: 4507, opts: { band: false }, calls: W.residents, rest: 12 }),
    stroller({ id: 'bank:shopper', roam: [9.5, 24, 119.6, 122.8], hours: DUSK, role: 'adult', look: 4519, opts: { band: false }, speed: 0.8, rest: 7 }),
  );

  for (const P of [...town, ...line]) P.finish();
  let flick = 0;
  return {
    parts: [...town, ...line],
    groups,
    spots,
    people,
    anchors: { lowBank: V(-30, 0, 88), pump: V(0, 0, 96), fair: V(-17, 0, 117), nightMarket: V(16.6, 0, 121.4), arches: V(archX(12), 0, 136), lastArch: V(archX(14), 0, 148) },
    update(dt, player) {
      if (!player || !flames) return;
      const dx = player.x - flames.position.x;
      const dz = player.z - flames.position.z;
      if (dx * dx + dz * dz > 1600) return;
      flick += dt * 9;
      flames.children.forEach((f, k) => {
        f.scale.y = f.scale.x * (1 + Math.sin(flick * (1 + k * 0.37) + k * 2) * 0.28);
      });
    },
  };
}
