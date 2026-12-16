import * as THREE from 'three';
import { makeCanvas, toTexture, seededRandom } from '../props/cityKit.js';
import { lookFor } from '../../game/looks.js';
import { makeAtlas, plate, cycler } from './allotments.js';
import * as W from '../../data/town/canal.js';

// The canal, south of Lower Road (LOTS.canal, x -125..112, z 64.5..105). A towpath along the
// whole north side (z 64.5..68.3, free for a bicycle), dark slow water (z 68.6..82, its surface
// 0.9 m down), a stone footbridge at x -30 to a narrow path on the south bank with one bench,
// poplars beyond. The canal goes out under the wall at the east end (x 112) through a low barred
// arch, and comes in through the same kind of arch at the west end (x -125). The barge is moored at
// x -8..8; its stern deck can be stepped onto by a plank.
//
// Four parts of under 60 m each, so that only what is in front of the player is drawn.

const TOW = [63.5, 68.3]; // the towpath (overlapping the pavement by a metre)
const EDGE = [68.3, 68.6]; // the stone edge on the towpath side
const WATER = [68.6, 82.0];
const SOUTH = [82.0, 82.3]; // the stone edge on the far side
const SPATH = { x0: -75, x1: 56, z0: 82.3, z1: 84.5 }; // the path on the far bank
// The water's surface: a hair above the ground, because the whole world is flat and the ground
// under it is the lead's. The stone edges either side stand 0.3 m above it.
const WY = 0.016;
const XW = -124.8; // the face of the wall at the west end
const XE = 111.6; // and at the east end
const BRIDGE = { x0: -31.2, x1: -28.8, z0: 67.9, z1: 82.7 };
const IRON = { x0: 31.8, x1: 34.2 }; // the second bridge, at the end of East Avenue
const BARGE = { x0: -8, x1: 8, z0: 68.9, z1: 71.1, deck: 3.6, plank: [5.35, 6.15] };
const SPLITS = [-125, -65, -5, 55, 112.5];
const ARCH = { z0: 70.2, z1: 80.4, top: 1.5 };

export function buildCanal(kit, { io, tools: T } = {}) {
  const rnd = seededRandom(5505);
  const spots = [];
  const people = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const say = (text) => text && io?.say?.(text);
  const minutes = () => (io?.minutes ? io.minutes() : 600);

  const parts = SPLITS.slice(0, -1).map((x0, i) => kit.part(`canal${i + 1}`));
  const partAt = (x) => {
    for (let i = 0; i < parts.length; i++) if (x < SPLITS[i + 1]) return parts[i];
    return parts[parts.length - 1];
  };
  const B = kit.part('canalBarge');
  const A = makeAtlas(kit, 'canal', 512);

  // The water: one small picture of ripples, slid along slowly.
  const [wc, wg] = makeCanvas(128, 128);
  wg.fillStyle = '#26302c';
  wg.fillRect(0, 0, 128, 128);
  const wr = seededRandom(9);
  for (let i = 0; i < 70; i++) {
    const y = wr() * 128;
    const x = wr() * 128;
    const l = 10 + wr() * 34;
    wg.fillStyle = wr() < 0.5 ? 'rgba(90,110,100,0.35)' : 'rgba(10,14,12,0.45)';
    wg.fillRect(x, y, l, 1.5);
    wg.fillRect(x - 128, y, l, 1.5);
  }
  const waterTex = toTexture(wc, true);
  if (kit.keepTex) kit.keepTex(waterTex);
  kit.mat('canal:water', '#ffffff', { map: waterTex });

  // --- Each stretch: towpath, edges, water, the far bank, poplars, reeds -----------------------------
  for (let i = 0; i < parts.length; i++) {
    const P = parts[i];
    const x0 = Math.max(SPLITS[i], XW);
    const x1 = Math.min(SPLITS[i + 1], XE);
    T.flat(P, 'stone', '#b5a888', x0, x1, 64.5, TOW[1], 0.006);
    T.flat(P, 'stone', '#a39876', x0, x1, 64.5, 64.9, 0.008); // a worn line along the pavement side
    P.walk(x0, x1, TOW[0], TOW[1]);
    // The far bank, rough grass to the end of the world.
    T.flat(P, 'stone', '#7d9466', x0, x1, SOUTH[1], 105, 0.006);
    // The water and the walls it lies between.
    const wgeo = new THREE.PlaneGeometry(x1 - x0, WATER[1] - WATER[0]).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, WY, (WATER[0] + WATER[1]) / 2);
    const uv = wgeo.attributes.uv;
    const pos = wgeo.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, pos.getX(k) / 7, -pos.getZ(k) / 7);
    P.push('canal:water', wgeo);
    // Edges: stone, a hand high, broken where the bridge and the plank are.
    const north = [[x0, x1]];
    const cut = (list, a, b) => list.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([u, v]) => v - u > 0.05)));
    let n2 = cut(north, BRIDGE.x0 - 0.2, BRIDGE.x1 + 0.2);
    n2 = cut(n2, -33.4, BRIDGE.x0 - 0.2); // a railing here instead: see under the bridge
    n2 = cut(n2, IRON.x0 - 0.2, IRON.x1 + 0.2);
    n2 = cut(n2, BARGE.plank[0] - 0.05, BARGE.plank[1] + 0.05);
    for (const [a, b] of n2) {
      T.box(P, 'stone', '#a9a497', b - a, 0.3, EDGE[1] - EDGE[0], (a + b) / 2, 0.15, (EDGE[0] + EDGE[1]) / 2);
      P.solid(a, b, EDGE[0], EDGE[1]);
    }
    for (const [a, b] of cut(cut([[x0, x1]], BRIDGE.x0 - 0.2, BRIDGE.x1 + 0.2), IRON.x0 - 0.2, IRON.x1 + 0.2)) {
      T.box(P, 'stone', '#a39e91', b - a, 0.3, SOUTH[1] - SOUTH[0], (a + b) / 2, 0.15, (SOUTH[0] + SOUTH[1]) / 2);
      P.solid(a, b, SOUTH[0], SOUTH[1]);
    }
    // Poplars in a row on the far bank, one every seven metres or so.
    for (let x = Math.ceil((x0 + 2) / 7) * 7 + 1.5; x < x1 - 1; x += 7) if (x < SPATH.x0 - 2 || x > SPATH.x1 + 2) T.tree(P, x + (rnd() - 0.5) * 1.2, 88 + (rnd() - 0.5) * 0.8, { kind: 'poplar', h: 10 + rnd() * 3, seed: Math.round(x) });
    // Reeds, mostly along the far side.
    for (let x = x0 + rnd() * 3; x < x1 - 1; x += 2 + rnd() * 5) if (Math.abs(x + 30) > 2.4 && Math.abs(x - 33) > 2.4 && Math.abs(x + 45) > 2.2 && Math.abs(x + 12) > 4) reeds(P, x, WATER[1] - 0.5 - rnd() * 0.6, 10 + Math.floor(rnd() * 8));
    for (let x = x0 + 4 + rnd() * 10; x < x1 - 1; x += 14 + rnd() * 16) if (Math.abs(x) > 12 && Math.abs(x + 30) > 4 && Math.abs(x - 33) > 4) reeds(P, x, WATER[0] + 0.45, 6);
    tufts(P, x0, x1, SOUTH[1] + 0.1, SOUTH[1] + 1.6, Math.round((x1 - x0) * 1.2), 0.45);
    // Grass in the cracks along the stone edge of the towpath.
    tufts(P, x0, x1, EDGE[0] - 0.12, EDGE[0] - 0.01, Math.round((x1 - x0) * 0.8), 0.22);
  }
  // Grass on the banks, in the same material as the leaves.
  function tufts(P, x0, x1, z0, z1, n, h) {
    for (let k = 0; k < n; k++) {
      const x = x0 + (x1 - x0) * rnd();
      const z = z0 + (z1 - z0) * rnd();
      if (z < SPATH.z1 + 0.4 && z > SPATH.z0 - 0.1 && x > SPATH.x0 - 0.5 && x < SPATH.x1 + 0.5) continue;
      const q = h * (0.6 + rnd() * 0.8);
      T.put(P, 'leaf', '#7f9a5c', new THREE.ConeGeometry(0.05, q, 3, 1, true).rotateZ((rnd() - 0.5) * 0.6).translate(x, q / 2, z), null, (y) => 0.75 + (y / q) * 0.35);
    }
  }
  // A low fence of posts and two rails, in wood.
  function rails(P, x0, z0, x1, z1, h = 0.9) {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const len = along ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const n = Math.max(1, Math.round(len / 2));
    for (let k = 0; k <= n; k++) {
      const x = along ? Math.min(x0, x1) + 0.04 + ((len - 0.08) * k) / n : x0;
      const z = along ? z0 : Math.min(z0, z1) + 0.04 + ((len - 0.08) * k) / n;
      T.box(P, 'wood', '#6d6a60', 0.08, h, 0.08, x, h / 2, z);
    }
    for (const y of [0.35, h - 0.06]) {
      if (along) T.box(P, 'wood', '#7d7a70', len, 0.06, 0.04, (x0 + x1) / 2, y, z0);
      else T.box(P, 'wood', '#7d7a70', 0.04, 0.06, len, x0, y, (z0 + z1) / 2);
    }
    if (along) P.solid(Math.min(x0, x1), Math.max(x0, x1), z0 - 0.04, z0 + 0.04);
    else P.solid(x0 - 0.04, x0 + 0.04, Math.min(z0, z1), Math.max(z0, z1));
  }
  function reeds(P, x, z, n) {
    for (let k = 0; k < n; k++) {
      const h = 0.9 + rnd() * 0.9;
      const px = x + (rnd() - 0.5) * 0.8;
      const pz = z + (rnd() - 0.5) * 0.5;
      const g = new THREE.ConeGeometry(0.03, h, 3, 1, true).rotateZ((rnd() - 0.5) * 0.25).translate(px, WY + h / 2, pz);
      T.put(P, 'leaf', rnd() < 0.3 ? '#a39a62' : '#6f8a55', g, null, (y) => 0.8 + 0.3 * ((y - WY) / h));
      if (rnd() < 0.25) T.put(P, 'wood', '#5a4028', new THREE.CylinderGeometry(0.03, 0.03, 0.16, 5).translate(px, WY + h + 0.05, pz));
    }
  }

  // --- The ends: the wall, and the arch the water goes through -----------------------------------
  const drops = [];
  function wallEnd(P, xFace, out) {
    // out: +1 the wall lies east of the face (the east end), -1 west of it.
    const xc = xFace + out * 0.3;
    const box = (z0, z1, y0, y1) => T.box(P, 'stone', '#d2cec5', 0.6, y1 - y0, z1 - z0, xc, (y0 + y1) / 2, (z0 + z1) / 2);
    box(TOW[0], ARCH.z0, WY, 12);
    box(ARCH.z1, 105, WY, 12);
    box(ARCH.z0, ARCH.z1, ARCH.top, 12);
    P.solid(Math.min(xFace, xFace + out * 0.6), Math.max(xFace, xFace + out * 0.6), TOW[0], 105);
    // The arch: dark inside, a ring of darker stones, bars that stop short of the water.
    const zc = (ARCH.z0 + ARCH.z1) / 2;
    T.put(P, 'stone', '#0d0f10', new THREE.PlaneGeometry(ARCH.z1 - ARCH.z0, ARCH.top - WY).rotateY(out > 0 ? -Math.PI / 2 : Math.PI / 2).translate(xFace + out * 0.55, (ARCH.top + WY) / 2, zc));
    for (const z of [ARCH.z0, ARCH.z1]) T.put(P, 'stone', '#3a3c3b', new THREE.PlaneGeometry(0.6, ARCH.top - WY).translate(xc, (ARCH.top + WY) / 2, z).rotateY(0));
    T.put(P, 'stone', '#2a2c2c', new THREE.PlaneGeometry(0.6, ARCH.z1 - ARCH.z0).rotateX(Math.PI / 2).rotateY(0).translate(xc, ARCH.top - 0.01, zc));
    const n = 13;
    for (let k = 0; k <= n; k++) {
      const z = ARCH.z0 + ((ARCH.z1 - ARCH.z0) * k) / n;
      const a = (k / n) * Math.PI;
      const y = ARCH.top + 0.25 + Math.sin(a) * 0.35;
      T.box(P, 'stone', k % 2 ? '#8f8a80' : '#a29d92', 0.08, 0.42, (ARCH.z1 - ARCH.z0) / n + 0.02, xFace - out * 0.03, y - 0.1, z);
    }
    for (let z = ARCH.z0 + 0.3; z < ARCH.z1 - 0.1; z += 0.32) T.box(P, 'stone', '#2b2e30', 0.05, ARCH.top - 0.3, 0.05, xFace + out * 0.12, (ARCH.top + 0.3) / 2, z);
    T.box(P, 'stone', '#2b2e30', 0.06, 0.06, ARCH.z1 - ARCH.z0, xFace + out * 0.12, 0.33, zc);
    // Rust running down from the bars, and a stain where the water drips.
    for (const dz of [-2.1, 0.4, 2.6]) T.put(P, 'stone', '#9a8466', new THREE.PlaneGeometry(0.18, 1.4).rotateY(out > 0 ? -Math.PI / 2 : Math.PI / 2).translate(xFace - out * 0.005, ARCH.top + 1.05, zc + dz));
    for (let k = 0; k < 4; k++) drops.push({ x: xFace + out * 0.25, z: ARCH.z0 + 1.5 + rnd() * (ARCH.z1 - ARCH.z0 - 3), t: rnd() * 1.6, sp: 0.9 + rnd() * 0.5 });
    // A low wall along the towpath where there is no pavement beside it.
    return xc;
  }
  wallEnd(parts[parts.length - 1], XE, 1);
  wallEnd(parts[0], XW, -1);
  for (const [P, a, b] of [[parts[0], XW, -114.6], [parts[parts.length - 1], 100.6, XE]]) {
    T.wall(P, a, 64.75, b, 64.75, { h: 1.1, t: 0.3, kind: 'stone', colour: '#9c7a64', cap: '#bdb7aa' });
  }
  const archOut = cycler(W.ARCH.out.lines);
  const archIn = cycler(W.ARCH.in.lines);
  spots.push({ id: 'canal:archEast', pos: V(XE, 0.6, 70.8), radius: 4.0, minDot: 0.75, label: W.ARCH.out.label, use: () => say(archOut()) });
  spots.push({ id: 'canal:archWest', pos: V(XW, 0.6, 70.8), radius: 4.0, minDot: 0.75, label: W.ARCH.in.label, use: () => say(archIn()) });
  // Milestones by both arches: CITY 0, both ways.
  const postCell = A.cell(96, 64, (g, w, h) => plate(g, w, h, [W.POST.plate], { bg: '#c9c3b4', fg: '#3b3a36', border: null }));
  const postLine = cycler(W.POST.lines);
  for (const [P, x, id] of [[parts[parts.length - 1], 107.5, 'canal:postEast'], [parts[0], -120.5, 'canal:postWest']]) {
    T.box(P, 'stone', '#bfb9aa', 0.5, 0.7, 0.3, x, 0.35, 67.95);
    T.put(P, 'stone', '#bfb9aa', new THREE.CylinderGeometry(0.25, 0.25, 0.3, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(x, 0.7, 67.95));
    A.plane(P, postCell, 0.42, 0.28, x, 0.45, 67.79, null, Math.PI);
    A.plane(P, postCell, 0.42, 0.28, x, 0.45, 68.11, null, 0);
    P.solid(x - 0.25, x + 0.25, 67.8, 68.1);
    spots.push({ id, pos: V(x, 0.45, 67.79), radius: 2.0, minDot: 0.7, label: W.POST.label, use: () => say(postLine()) });
  }

  // --- The footbridge ----------------------------------------------------------------------------
  {
    const P = partAt(-30);
    T.box(P, 'stone', '#b9b3a6', BRIDGE.x1 - BRIDGE.x0, 0.05, BRIDGE.z1 - BRIDGE.z0, -30, 0.025, (BRIDGE.z0 + BRIDGE.z1) / 2);
    P.walk(BRIDGE.x0, BRIDGE.x1, 67.0, 83.6);
    const len = BRIDGE.z1 - BRIDGE.z0;
    const rise = (z) => 0.95 + 0.38 * Math.sin((Math.PI * (z - BRIDGE.z0)) / len);
    for (const x of [BRIDGE.x0 - 0.12, BRIDGE.x1 + 0.12]) {
      for (const [w, y0, top, col] of [[0.24, 0, 0, '#b3ad9f'], [0.34, 0, 0.1, '#c8c2b4']]) {
        const g = new THREE.BoxGeometry(w, 1, len, 1, 1, 14).translate(x, 0.5, (BRIDGE.z0 + BRIDGE.z1) / 2);
        const p = g.attributes.position;
        for (let k = 0; k < p.count; k++) {
          const hy = rise(p.getZ(k));
          p.setY(k, p.getY(k) > 0.5 ? hy + top : top > 0 ? hy : y0);
        }
        g.computeVertexNormals();
        T.put(P, 'stone', col, g);
      }
      P.solid(x - 0.12, x + 0.12, BRIDGE.z0, BRIDGE.z1);
    }
    // Under it, on the west side, low down: chalk.
    const chalk = A.cell(256, 96, (g, w, h) => {
      g.fillStyle = '#8c877b';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(240,238,228,0.85)';
      g.lineWidth = 2;
      for (let k = 0; k < 7; k++) {
        const x = 8 + k * 35;
        g.strokeRect(x, 20, 30, 56);
        g.beginPath();
        g.moveTo(x, 20);
        g.lineTo(x + 11, 40);
        g.lineTo(x + 19, 40);
        g.lineTo(x + 30, 20);
        g.moveTo(x, 76);
        g.lineTo(x + 11, 56);
        g.lineTo(x + 19, 56);
        g.lineTo(x + 30, 76);
        g.moveTo(x + 11, 40);
        g.lineTo(x + 11, 56);
        g.moveTo(x + 19, 40);
        g.lineTo(x + 19, 56);
        g.stroke();
        if (k === 6) {
          g.lineWidth = 3;
          g.strokeRect(x + 12, 43, 6, 12);
          g.lineWidth = 2;
        }
      }
    });
    A.plane(P, chalk, 0.9, 0.32, BRIDGE.x0 - 0.245, 0.22, 69.35, null, -Math.PI / 2);
    // A railing on the towpath edge beside the bridge (somebody fell in once).
    for (let x = -33.3; x <= BRIDGE.x0 - 0.25; x += 0.55) T.box(P, 'stone', '#3f4446', 0.04, 0.95, 0.04, x, 0.475, 68.4);
    T.box(P, 'stone', '#3f4446', -31.4 - -33.3, 0.05, 0.05, (-33.3 + -31.4) / 2, 0.95, 68.4);
    P.solid(-33.4, BRIDGE.x0 - 0.24, 68.3, 68.5);
    const chalkAgain = cycler(W.CHALK.again);
    let seen = false;
    spots.push({
      id: 'canal:chalk',
      pos: V(BRIDGE.x0 - 0.25, 0.22, 69.35),
      radius: 2.2,
      minDot: 0.7,
      low: true,
      label: W.CHALK.label,
      use() {
        if (!seen) {
          seen = true;
          io?.read?.({ kind: 'wall', title: W.CHALK.title, lines: W.CHALK.lines });
        } else say(chalkAgain());
        io?.noticed?.('canal:chalk');
      },
    });
  }

  // The other bridge: iron, flat, newer, and it hums. At the end of East Avenue.
  {
    const P = partAt(33);
    T.box(P, 'metal', '#6d7276', IRON.x1 - IRON.x0, 0.05, 14.8, 33, 0.025, 75.3);
    P.walk(IRON.x0, IRON.x1, 67, 83.6);
    for (const x of [IRON.x0 - 0.06, IRON.x1 + 0.06]) {
      T.box(P, 'metal', '#4f6b6a', 0.1, 0.08, 14.8, x, 1.02, 75.3);
      T.box(P, 'metal', '#4f6b6a', 0.1, 0.16, 14.8, x, 0.12, 75.3);
      for (let k = 0; k <= 10; k++) T.box(P, 'metal', '#4f6b6a', 0.08, 1.0, 0.08, x, 0.5, 67.98 + k * 1.464);
      for (let k = 0; k < 10; k++) T.bar(P, 'metal', '#5a7675', 0.018, [x, 0.16, 68 + k * 1.464 + (k % 2) * 1.44], [x, 1.0, 68 + k * 1.464 + (1 - (k % 2)) * 1.44], null, 4);
      P.solid(x - 0.06, x + 0.06, 67.9, 82.7);
    }
  }

  // --- The far bank: the path, the bench, the view back --------------------------------------------
  {
    const P = partAt(-30);
    const Q = partAt(SPATH.x1 - 2);
    const R5 = partAt(10);
    for (const [R, a, b] of [[partAt(-70), SPATH.x0, -65], [P, -65, -5], [R5, -5, 55], [parts[3], 55, SPATH.x1]]) {
      T.flat(R, 'stone', '#a89c7e', a, b, SPATH.z0, SPATH.z1, 0.009);
      R.walk(a, b, SPATH.z0, SPATH.z1 + 0.6);
    }
    // A rail along the back of it, open where the lanes of the low bank come down to the water.
    for (const [R, a, b] of [[partAt(-70), SPATH.x0, -65], [P, -65, -54.5], [P, -51.5, -32.5], [P, -27.5, -8], [R5, 8, 30.5], [R5, 35.5, 55], [parts[3], 55, SPATH.x1]]) rails(R, a, SPATH.z1 + 0.15, b, SPATH.z1 + 0.15);
    for (const [R, x] of [[partAt(-70), SPATH.x0 - 0.05], [Q, SPATH.x1 + 0.05]]) {
      rails(R, x, SPATH.z0, x, SPATH.z1 + 0.15);
      T.bush(R, x + (x < 0 ? -0.7 : 0.7), 83.5, { r: 0.8, colour: '#5d7a4a', seed: 4 });
    }
    // The one bench, facing the water and the city.
    const bx = -12;
    const m = kit.frame(bx, SPATH.z1 - 0.3, Math.PI);
    T.box(P, 'wood', '#8f7556', 1.7, 0.05, 0.42, 0, 0.45, 0, m);
    T.box(P, 'wood', '#8f7556', 1.7, 0.32, 0.04, 0, 0.72, -0.2, m);
    for (const s of [-1, 1]) T.box(P, 'wood', '#6f5a43', 0.06, 0.45, 0.4, s * 0.75, 0.225, 0, m);
    const a = kit.worldOf(m, -0.85, 0, -0.23);
    const b = kit.worldOf(m, 0.85, 0, 0.21);
    P.solid(a.x, b.x, a.z, b.z);
    P.seats?.push({ x: bx, z: SPATH.z1 - 0.3, yaw: 0 });
    const benchLine = cycler(W.BENCH.lines);
    spots.push({ id: 'canal:bench', pos: V(bx, 0.5, SPATH.z1 - 0.3), radius: 2.2, minDot: 0.6, label: W.BENCH.label, use: () => say(benchLine()) });
    // A rowing boat tied up on this side, and a bicycle wheel in the reeds.
    const R = partAt(-45);
    const bm = kit.frame(-45, 81.05, 0.04);
    T.put(R, 'wood', '#6f8a8f', new THREE.CylinderGeometry(0.62, 0.62, 3.2, 10, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.6, 1).translate(0, WY + 0.32, 0), bm);
    T.box(R, 'wood', '#8f7556', 0.2, 0.04, 1.1, -0.5, WY + 0.2, 0, bm);
    T.box(R, 'wood', '#8f7556', 0.2, 0.04, 1.1, 0.7, WY + 0.2, 0, bm);
    T.bar(R, 'wood', '#c9b88a', 0.012, [-1.5, WY + 0.3, 0], [-1.7, 0.25, 0.95], bm, 3);
    const boatLine = cycler(W.BOAT.lines);
    spots.push({ id: 'canal:boat', pos: V(-45, WY + 0.4, 81.0), radius: 3.2, minDot: 0.7, label: W.BOAT.label, use: () => say(boatLine()) });
    T.put(R, 'stone', '#3f4446', new THREE.TorusGeometry(0.33, 0.02, 4, 16).rotateY(0.6).rotateX(0.3).translate(-38.5, WY + 0.15, 81.2));
  }

  // --- On the towpath: something every fifteen metres or so ------------------------------------------
  const bollard = (x) => {
    const P = partAt(x);
    T.rod(P, 'stone', '#2f3234', 0.13, 0.5, x, 0.25, 67.95, null, 10, 0.11);
    T.rod(P, 'stone', '#2f3234', 0.17, 0.06, x, 0.52, 67.95, null, 10);
    P.solid(x - 0.17, x + 0.17, 67.78, 68.12);
  };
  for (const x of [-110, -87, -52, -6, 2, 18, 44, 72, 96]) bollard(x);
  // The notice, at the west end.
  {
    const P = partAt(-95);
    const cell = A.cell(256, 160, (g, w, h) => plate(g, w, h, W.NOTICE.plate, { bg: '#e6e2d6', fg: '#24323a', border: '#24323a' }));
    const m = kit.frame(-95, 64.8, 0);
    for (const s of [-1, 1]) T.box(P, 'wood', '#3b3f42', 0.07, 1.9, 0.07, s * 0.6, 0.95, -0.02, m);
    T.box(P, 'wood', '#3b3f42', 1.28, 0.8, 0.04, 0, 1.45, -0.03, m);
    A.plane(P, cell, 1.2, 0.74, 0, 1.45, 0.0, m);
    P.solid(-95.65, -94.55, 64.75, 64.86);
    const again = cycler(W.NOTICE.again);
    let read = false;
    spots.push({
      id: 'canal:notice',
      pos: V(-95, 1.45, 64.85),
      radius: 2.6,
      minDot: 0.7,
      label: W.NOTICE.label,
      use() {
        if (!read) {
          read = true;
          io?.read?.({ kind: 'sign', title: W.NOTICE.title, lines: W.NOTICE.lines });
        } else say(again());
      },
    });
  }
  // Lifebuoys on posts.
  const buoyLine = cycler(W.BUOY.lines);
  for (const x of [-62, 31, 86]) {
    const P = partAt(x);
    T.box(P, 'wood', '#3b3f42', 0.1, 1.5, 0.1, x, 0.75, 67.95);
    T.put(P, 'stone', '#d89a3a', new THREE.TorusGeometry(0.28, 0.07, 6, 14).translate(x, 1.05, 67.85));
    for (const a of [0, 1.57, 3.14, 4.71]) T.box(P, 'stone', '#efe9da', 0.06, 0.15, 0.15, x + Math.cos(a) * 0.28, 1.05 + Math.sin(a) * 0.28, 67.85);
    P.solid(x - 0.35, x + 0.35, 67.78, 68.0);
    spots.push({ id: `canal:buoy${x}`.replace('-', 'm'), pos: V(x, 1.05, 67.82), radius: 2.2, minDot: 0.7, label: W.BUOY.label, use: () => say(buoyLine()) });
  }
  // Benches on the towpath, their backs to the street.
  for (const x of [-80, 58]) {
    const P = partAt(x);
    const m = kit.frame(x, 65.05, 0);
    T.box(P, 'wood', '#9a8566', 1.7, 0.05, 0.42, 0, 0.45, 0, m);
    T.box(P, 'wood', '#9a8566', 1.7, 0.32, 0.04, 0, 0.72, -0.2, m);
    for (const s of [-1, 1]) T.box(P, 'stone', '#3f4446', 0.06, 0.45, 0.4, s * 0.75, 0.225, 0, m);
    P.solid(x - 0.85, x + 0.85, 64.82, 65.26);
    P.seats?.push({ x, z: 65.05, yaw: Math.PI });
  }
  // A trolley, half in the water.
  {
    const P = partAt(-70);
    const m = new THREE.Matrix4().makeRotationZ(0.5).premultiply(new THREE.Matrix4().makeRotationY(0.3)).setPosition(-70, WY + 0.1, 69.3);
    const t = (w, h, d, x, y, z) => T.box(P, 'stone', '#8a9094', w, h, d, x, y, z, m);
    t(0.9, 0.03, 0.55, 0, 0.35, 0);
    t(0.9, 0.5, 0.02, 0, 0.6, 0.27);
    t(0.9, 0.5, 0.02, 0, 0.6, -0.27);
    t(0.02, 0.5, 0.55, 0.45, 0.6, 0);
    t(0.02, 0.5, 0.55, -0.45, 0.6, 0);
    tufts(P, -70.5, -69.5, 69.0, 69.6, 8, 0.5);
    const line = cycler(W.TROLLEY.lines);
    spots.push({ id: 'canal:trolley', pos: V(-70, WY + 0.5, 69.3), radius: 2.6, minDot: 0.7, label: W.TROLLEY.label, use: () => say(line()) });
  }
  // A pipe from the far wall, dribbling.
  {
    const P = partAt(70);
    T.put(P, 'stone', '#4a4e50', new THREE.CylinderGeometry(0.11, 0.11, 0.6, 10).rotateX(Math.PI / 2).translate(70, 0.17, WATER[1] - 0.2));
    T.put(P, 'stone', '#3b4a44', new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8).translate(70, WY + 0.003, WATER[1] - 0.8));
  }
  // Flat stones for skimming, in a little heap.
  {
    const P = partAt(24);
    for (let k = 0; k < 9; k++) T.put(P, 'stone', k % 2 ? '#8f8b83' : '#a7a39a', new THREE.CylinderGeometry(0.07, 0.08, 0.025, 7).translate(24 + (rnd() - 0.5) * 0.4, 0.015 + k * 0.004, 67.95 + (rnd() - 0.5) * 0.2));
    const best = () => io?.flag?.('canal:skimBest') || 0;
    spots.push({
      id: 'canal:skim',
      pos: V(24, 0.1, 68.0),
      radius: 2.4,
      minDot: 0.55,
      label: W.SKIM.label,
      use() {
        const r = io?.rng ? io.rng() : Math.random();
        const n = 1 + Math.min(6, Math.floor(r * r * 7.9));
        io?.sound?.blip?.();
        let text = W.SKIM.hops[n - 1];
        if (n > best()) {
          io?.flag?.('canal:skimBest', n);
          if (n > 1) text += ` ${W.SKIM.record}`;
        } else text += ` ${W.SKIM.best.replace('{n}', String(best()))}`;
        say(text);
      },
    });
  }

  // --- The barge --------------------------------------------------------------------------------------
  {
    const P = B;
    const hull = '#2f4a3c';
    const zc = (BARGE.z0 + BARGE.z1) / 2;
    const bw = BARGE.z1 - BARGE.z0;
    T.box(P, 'plain', hull, BARGE.x1 + 6.6, 0.12, bw, (BARGE.x1 - 6.6) / 2, 0.06, zc);
    for (const z of [BARGE.z0 + 0.14, BARGE.z1 - 0.14]) T.box(P, 'plain', '#c9a64a', 10.0, 0.08, 0.02, -1.4, 0.25, z + (z < zc ? -0.006 : 0.006));
    // The bow: narrowing to a point.
    const bow = new THREE.CylinderGeometry(bw / 2, bw / 2, 0.5, 3, 1).rotateY(-Math.PI / 2).scale(1.6, 1, 1).translate(-6.6 - 0.2, 0.25, zc);
    T.put(P, 'plain', hull, bow);
    // The cabin.
    T.box(P, 'plain', '#3b5a4a', 3.6 + 6.4, 1.6, bw - 0.3, (3.6 - 6.4) / 2, 0.8, zc);
    T.box(P, 'plain', '#2f3234', 3.6 + 6.5, 0.08, bw - 0.1, (3.6 - 6.4) / 2, 1.64, zc);
    for (let x = -5.6; x < 3; x += 1.4) {
      for (const z of [BARGE.z0 + 0.145, BARGE.z1 - 0.145]) T.box(P, 'glow', '#7a7262', 0.42, 0.32, 0.02, x, 1.1, z);
    }
    T.box(P, 'plain', '#2a3a32', 0.04, 1.4, 0.7, 3.62, 0.7, zc); // the cabin door, shut
    T.rod(P, 'plain', '#2a2b2d', 0.06, 0.7, 1.6, 1.98, BARGE.z0 + 0.5, null, 8); // the stove's chimney
    T.rod(P, 'plain', '#2a2b2d', 0.1, 0.06, 1.6, 2.33, BARGE.z0 + 0.5, null, 8);
    for (const x of [-4.5, -2.8, -0.9]) {
      T.rod(P, 'plain', '#b5653f', 0.12, 0.2, x, 1.78, zc + 0.2, null, 8, 0.15);
      T.put(P, 'plain', '#5f8a4c', new THREE.IcosahedronGeometry(0.17, 0).translate(x, 1.98, zc + 0.2));
    }
    const nameCell = A.cell(256, 64, (g, w, h) => plate(g, w, h, [W.BARGE_NAME], { bg: '#3b5a4a', fg: '#e8d79a', border: null, font: "Georgia, 'Times New Roman', serif" }));
    A.plane(B, nameCell, 1.8, 0.45, -2.2, 0.55, BARGE.z0 + 0.144, null, Math.PI);
    // The stern deck: walkable, a rim round it.
    T.flat(P, 'wood', '#7d6548', BARGE.deck, BARGE.x1 - 0.1, BARGE.z0 + 0.1, BARGE.z1 - 0.1, 0.012);
    P.walk(BARGE.deck + 0.1, BARGE.x1 - 0.15, BARGE.z0 + 0.2, BARGE.z1 - 0.2);
    const rim = (x0, x1, z0, z1) => {
      T.box(P, 'plain', hull, x1 - x0, 0.36, z1 - z0, (x0 + x1) / 2, 0.18, (z0 + z1) / 2);
      P.solid(x0, x1, z0, z1);
    };
    rim(BARGE.deck, BARGE.plank[0], BARGE.z0, BARGE.z0 + 0.2);
    rim(BARGE.plank[1], BARGE.x1, BARGE.z0, BARGE.z0 + 0.2);
    rim(BARGE.deck, BARGE.x1, BARGE.z1 - 0.2, BARGE.z1);
    rim(BARGE.x1 - 0.2, BARGE.x1, BARGE.z0 + 0.2, BARGE.z1 - 0.2);
    P.solid(-8.6, BARGE.deck + 0.1, BARGE.z0, BARGE.z1); // the cabin and the bow
    // The plank, from the towpath to the deck.
    T.box(P, 'wood', '#a68a62', BARGE.plank[1] - BARGE.plank[0], 0.05, 1.3, (BARGE.plank[0] + BARGE.plank[1]) / 2, 0.025, 68.75);
    P.walk(BARGE.plank[0], BARGE.plank[1], 67.4, BARGE.z0 + 0.5);
    // The tiller over the stern.
    T.bar(P, 'wood', '#6d5640', 0.03, [BARGE.x1, 0.3, zc], [BARGE.x1 + 0.9, 0.9, zc + 0.2], null, 5);
    // The stove and its kettle.
    T.box(P, 'plain', '#2a2b2d', 0.45, 0.6, 0.45, 7.2, 0.3, BARGE.z1 - 0.48);
    T.rod(P, 'plain', '#2a2b2d', 0.05, 0.9, 7.35, 1.05, BARGE.z1 - 0.48, null, 6);
    T.rod(P, 'plain', '#9aa0a4', 0.1, 0.16, 7.15, 0.68, BARGE.z1 - 0.48, null, 10, 0.13);
    T.box(P, 'plain', '#ff9a4a', 0.2, 0.08, 0.01, 7.2, 0.18, BARGE.z1 - 0.48 - 0.231);
    P.solid(6.97, 7.43, BARGE.z1 - 0.71, BARGE.z1 - 0.25);
    // A folding chair, and the line with fish on it.
    T.chair(P, null, 4.6, 70.3, { colour: '#4f6b8a', turn: Math.PI / 2 });
    for (const x of [4.0, 7.7]) {
      T.box(P, 'wood', '#6d5640', 0.05, 2.0, 0.05, x, 1.0, BARGE.z1 - 0.28);
      P.solid(x - 0.03, x + 0.03, BARGE.z1 - 0.31, BARGE.z1 - 0.2);
    }
    T.bar(P, 'wood', '#d8d2b8', 0.006, [4.0, 1.92, BARGE.z1 - 0.28], [7.7, 1.88, BARGE.z1 - 0.28], null, 3);
    for (const x of [5.0, 5.7, 6.5]) {
      T.bar(P, 'wood', '#d8d2b8', 0.004, [x, 1.9, BARGE.z1 - 0.28], [x, 1.7, BARGE.z1 - 0.28], null, 3);
      T.put(P, 'plain', '#9aa4a0', new THREE.IcosahedronGeometry(0.1, 0).scale(0.45, 1.6, 0.2).translate(x, 1.55, BARGE.z1 - 0.28));
    }
    // The bargee's rod, resting on the rim, the line out in the water.
    T.bar(P, 'wood', '#3b3f42', 0.012, [6.8, 0.35, BARGE.z1 - 0.1], [7.6, 2.2, BARGE.z1 + 2.6], null, 4);
    T.bar(P, 'wood', '#d8d2b8', 0.003, [7.6, 2.2, BARGE.z1 + 2.6], [7.65, WY, BARGE.z1 + 3.6], null, 3);
    T.put(P, 'plain', '#d8a031', new THREE.IcosahedronGeometry(0.04, 0).translate(7.65, WY + 0.02, BARGE.z1 + 3.6));
    // Ropes to the bollards on the towpath.
    for (const [bx, hx] of [[-6, -5.5], [2, 3.0]]) T.bar(P, 'wood', '#b5a37a', 0.02, [bx, 0.5, 67.95], [hx, 0.15, BARGE.z0 + 0.05], null, 4);
  }
  const bargePos = V(6.0, 1.0, 70.0);
  const fishLine = cycler(W.FISH.lines);
  const stoveLine = cycler(W.STOVE.lines);
  const rodLine = cycler(W.ROD.catches);
  const notYet = cycler(W.BARGE.notYet);
  let rides = 0;
  const evening = () => minutes() >= 1080 && minutes() < 1410;
  spots.push({
    id: 'canal:barge',
    pos: bargePos,
    radius: 3.4,
    minDot: 0.55,
    label: () => (evening() ? W.BARGE.ride : W.BARGE.ask),
    use() {
      const t = minutes();
      if (!evening()) return say(t >= 1410 || t < 360 ? W.BARGE.night : notYet());
      io?.sound?.creak?.();
      io?.wait?.({
        text: W.BARGE.wait.join('\n'),
        minutes: 40,
        then: () => {
          io?.place?.({ x: XW + 3.4, z: 66.2, yaw: -Math.PI / 2 });
          io?.clue?.('leave.barge');
          io?.remember?.('canal', 'leaving');
          say(rides++ ? W.BARGE.again : W.BARGE.after);
        },
      });
    },
  });
  spots.push({ id: 'canal:stove', pos: V(7.2, 0.7, BARGE.z1 - 0.48), radius: 2.0, minDot: 0.7, label: W.STOVE.label, use: () => say(stoveLine()) });
  spots.push({ id: 'canal:fish', pos: V(5.7, 1.6, BARGE.z1 - 0.28), radius: 2.2, minDot: 0.75, label: W.FISH.label, use: () => say(fishLine()) });
  spots.push({ id: 'canal:line', pos: V(7.1, 1.0, BARGE.z1), radius: 2.0, minDot: 0.75, label: W.ROD.label, use: () => say(rodLine()) });

  // --- Ducks, and the drip in the arches: drawn only when somebody is near ---------------------------
  const duckGeo = mergeColoured([
    T.put({ push: (k, g) => g }, 'plain', '#7a6248', new THREE.IcosahedronGeometry(0.14, 0).scale(1.5, 0.75, 1)),
    T.put({ push: (k, g) => g }, 'plain', '#2f4a3a', new THREE.IcosahedronGeometry(0.075, 0).translate(0.17, 0.14, 0)),
    T.put({ push: (k, g) => g }, 'plain', '#d8a031', new THREE.BoxGeometry(0.08, 0.025, 0.04).translate(0.26, 0.13, 0)),
    T.put({ push: (k, g) => g }, 'plain', '#5a4630', new THREE.ConeGeometry(0.05, 0.12, 4).rotateZ(1.3).translate(-0.22, 0.06, 0)),
  ]);
  const DUCKS = 7;
  const ducks = new THREE.InstancedMesh(duckGeo, kit.mats['t:plain'], DUCKS);
  ducks.name = 'canal:ducks';
  ducks.frustumCulled = false;
  const duck = Array.from({ length: DUCKS }, (_, k) => ({ x: 16 + k, z: 74 + (k % 3), a: k, r: 2 + (k % 3) * 1.4, sp: 0.15 + 0.05 * (k % 4), cx: 17, cz: 74.5, yaw: 0 }));
  const dm = new THREE.Matrix4();
  const dq = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const dp = new THREE.Vector3();
  let fedT = 0;
  function placeDucks() {
    for (let k = 0; k < DUCKS; k++) {
      const d = duck[k];
      dq.setFromAxisAngle(up, d.yaw);
      dm.compose(dp.set(d.x, WY + 0.02, d.z), dq, one);
      ducks.setMatrixAt(k, dm);
    }
    ducks.instanceMatrix.needsUpdate = true;
  }
  placeDucks();
  const duckLook = cycler(W.DUCKS.look);
  const duckFed = cycler(W.DUCKS.fed);
  spots.push({
    id: 'canal:ducks',
    pos: V(15, WY + 0.3, 69.6),
    radius: 3.0,
    minDot: 0.5,
    label: () => (io?.bag?.has?.('bun') ? W.DUCKS.feed : W.DUCKS.watch),
    use() {
      if (io?.bag?.has?.('bun') && io.bag.take('bun')) {
        fedT = 25;
        io?.remember?.('canal', 'kind');
        return say(duckFed());
      }
      say(duckLook());
    },
  });
  const dropGeo = T.put({ push: (k, g) => g }, 'plain', '#9fb3b8', new THREE.BoxGeometry(0.02, 0.07, 0.02));
  const drip = new THREE.InstancedMesh(dropGeo, kit.mats['t:plain'], drops.length);
  drip.name = 'canal:drips';
  drip.frustumCulled = false;
  function placeDrops(dt) {
    for (let k = 0; k < drops.length; k++) {
      const d = drops[k];
      d.t = (d.t + dt * d.sp) % 1.6;
      dm.makeTranslation(d.x, d.t < 1 ? ARCH.top - 0.1 - d.t * d.t * (ARCH.top - 0.1 - WY) : -20, d.z);
      drip.setMatrixAt(k, dm);
    }
    drip.instanceMatrix.needsUpdate = true;
  }
  placeDrops(0);

  // --- People ---------------------------------------------------------------------------------------
  const lineOf = (list) => cycler(list);
  // The bargee: on the deck most of the day, in the cabin at night. Not on any register.
  const bargeeSays = lineOf(W.BARGEE_SAYS);
  let bargeeT = 10;
  people.push({
    id: 'canal:bargee',
    kind: 'keeper',
    opts: { ...lookFor({ seed: 7731, role: 'adult' }), coat: '#3d4a52', pants: '#3a3d40', carry: undefined, band: false },
    character: 'bargee',
    role: 'adult',
    place: 'canal',
    errand: 'barge',
    talk: true,
    carry: null,
    start() {},
    drive(a, dt, tl) {
      const t = tl.minutes;
      const on = t >= 360 && t < 1410;
      const x = 5.2;
      const z = 70.2;
      if (!on) {
        if (!a.hidden && (!tl.inView(a.x, a.z, 0.3) || tl.distP(a.x, a.z) > 30)) tl.hide(a);
        return;
      }
      if (a.hidden) {
        if (!tl.inView(x, z, 0.3) || tl.distP(x, z) > 30) tl.show(a, x, z, 0);
        else return;
      }
      tl.moveTo(a, x, z, 0.7, dt);
      if (tl.distP(a.x, a.z) < 6) {
        tl.lookAtPlayer(a, false);
        bargeeT -= dt;
        if (bargeeT <= 0) {
          tl.say(a, bargeeSays(), '');
          bargeeT = 50;
        }
      } else a.yawT = Math.PI * 0.5;
    },
  });
  // Two anglers: one on the towpath by the allotments, one on the far bank.
  const anglerSays = lineOf(W.ANGLER_SAYS);
  const rods = [];
  for (const [i, x, z, yaw, hours] of [[0, 38, 67.7, Math.PI, [420, 720]], [1, -55, 82.75, 0, [900, 1200]]]) {
    const g = new THREE.Mesh(
      mergeColoured([
        T.put({ push: (k, gg) => gg }, 'plain', '#2f3234', barGeo([x + 0.25, 0.9, z + (yaw ? 0.15 : -0.15)], [x + 0.6, 2.4, yaw ? z + 3.4 : z - 3.4], 0.012)),
        T.put({ push: (k, gg) => gg }, 'plain', '#d8d2b8', barGeo([x + 0.6, 2.4, yaw ? z + 3.4 : z - 3.4], [x + 0.62, WY, yaw ? z + 4.4 : z - 4.4], 0.003)),
        T.put({ push: (k, gg) => gg }, 'plain', '#d8a031', new THREE.IcosahedronGeometry(0.04, 0).translate(x + 0.62, WY + 0.02, yaw ? z + 4.4 : z - 4.4)),
        T.put({ push: (k, gg) => gg }, 'plain', '#6f8a8f', new THREE.CylinderGeometry(0.13, 0.11, 0.24, 8).translate(x - 0.5, 0.42, yaw ? 68.45 : 82.15)),
      ]),
      kit.mats['t:plain'],
    );
    g.name = `canal:rod${i}`;
    g.visible = false;
    rods.push(g);
    const st = { sayT: 20 };
    people.push({
      id: `canal:angler${i + 1}`,
      kind: 'keeper',
      opts: { ...lookFor({ seed: 6100 + i * 17, role: i ? 'elder' : 'adult' }), carry: undefined },
      character: 'citizen',
      role: 'adult',
      place: 'canal',
      errand: 'fish',
      talk: true,
      carry: null,
      start() {},
      drive(a, dt, tl) {
        const t = tl.minutes;
        const on = t >= hours[0] && t < hours[1];
        if (!on) {
          if (!a.hidden && (!tl.inView(a.x, a.z, 0.3) || tl.distP(a.x, a.z) > 35)) {
            tl.hide(a);
            g.visible = false;
          }
          return;
        }
        if (a.hidden) {
          if (tl.inView(x, z, 0.3) && tl.distP(x, z) < 35) return;
          tl.show(a, x, z, yaw);
          g.visible = true;
        }
        a.yawT = yaw;
        tl.raise(a, 'R', 0.5, 0.1);
        if (tl.distP(a.x, a.z) < 4) {
          st.sayT -= dt;
          if (st.sayT <= 0) {
            tl.say(a, anglerSays(), '');
            st.sayT = 60;
          }
        }
      },
    });
  }
  // Somebody out for a walk who goes east along the towpath, sees the wall, and turns round.
  const walkerSays = lineOf(W.WALKER_SAYS);
  const wk = { mode: 'off', t: 0 };
  people.push({
    id: 'canal:walker',
    kind: 'guest',
    opts: { ...lookFor({ seed: 8123, role: 'adult' }), carry: undefined },
    character: 'citizen',
    role: 'adult',
    place: 'canal',
    errand: 'walk',
    talk: true,
    carry: null,
    start() {
      wk.mode = 'off';
      wk.t = 30;
    },
    drive(a, dt, tl) {
      const t = tl.minutes;
      const on = t >= 540 && t < 1080;
      wk.t -= dt;
      if (a.hidden) {
        if (!on || wk.t > 0) return;
        if (tl.inView(60, 65.6, 0.3) && tl.distP(60, 65.6) < 40) return;
        tl.show(a, 60, 65.6, -Math.PI / 2);
        wk.mode = 'east';
      }
      if (wk.mode === 'east') {
        if (tl.moveTo(a, 107.5, 65.8, 1.2, dt)) {
          wk.mode = 'look';
          wk.t = 4;
          if (tl.distP(a.x, a.z) < 12) tl.say(a, walkerSays(), '');
        }
      } else if (wk.mode === 'look') {
        tl.lookAt(a, 112, 9, 66, false);
        if (wk.t <= 0) wk.mode = 'west';
      } else if (wk.mode === 'west') {
        if (tl.moveTo(a, 40, 65.4, 1.1, dt) || (a.x < 70 && (!tl.inView(a.x, a.z, 0.3) || tl.distP(a.x, a.z) > 40))) {
          if (!tl.inView(a.x, a.z, 0.3) || tl.distP(a.x, a.z) > 40) {
            tl.hide(a);
            wk.mode = 'off';
            wk.t = 90;
          }
        }
      }
    },
  });

  // --- Paths for the passers-by --------------------------------------------------------------------
  const nodes = {};
  const edges = [];
  const joins = [];
  let last = null;
  for (let x = -121; x <= 109; x += 23) {
    const id = `canal_t${Math.round(x)}`.replace('-', 'm');
    nodes[id] = { x, z: 66.2 };
    if (last) edges.push([last, id]);
    last = id;
    if (x > -114 && x < 100) {
      const j = `${id}j`;
      nodes[j] = { x, z: 64.0 };
      edges.push([id, j]);
      joins.push(j);
    }
  }
  nodes.canal_bridgeN = { x: -30, z: 66.2 };
  nodes.canal_bridgeS = { x: -30, z: 83.4 };
  nodes.canal_southW = { x: -73, z: 83.4 };
  nodes.canal_southE = { x: 10, z: 83.4 };
  edges.push(['canal_bridgeN', 'canal_bridgeS'], ['canal_bridgeS', 'canal_southW'], ['canal_bridgeS', 'canal_southE']);
  // The bridge node sits on the towpath line, joined to the two points nearest it.
  const near = Object.keys(nodes).filter((k) => k.startsWith('canal_t') && !k.endsWith('j')).sort((p, q) => Math.abs(nodes[p].x + 30) - Math.abs(nodes[q].x + 30));
  edges.push(['canal_bridgeN', near[0]], ['canal_bridgeN', near[1]]);

  for (const P of parts) P.finish();
  B.finish();

  return {
    parts: [...parts, B],
    groups: [ducks, drip, ...rods],
    spots,
    people,
    paths: { nodes, edges, joins },
    anchors: { canalBarge: V(6, 0, 70), canalWest: V(XW + 3.4, 0, 66.2), canalEast: V(XE - 2, 0, 66.2), canalBench: V(-12, 0, 84.2), canalBridge: V(-30, 0, 75) },
    update(dt, player) {
      waterTex.offset.x = (waterTex.offset.x + dt * 0.012) % 1;
      if (!player) return;
      const px = player.x;
      const pz = player.z;
      if ((px - 17) * (px - 17) + (pz - 74) * (pz - 74) < 1600) {
        fedT = Math.max(0, fedT - dt);
        for (let k = 0; k < DUCKS; k++) {
          const d = duck[k];
          let tx;
          let tz;
          if (fedT > 0) {
            tx = 15 + (k - 3) * 0.45;
            tz = 69.4 + (k % 2) * 0.4;
          } else {
            d.a += dt * d.sp;
            tx = d.cx + Math.cos(d.a) * d.r * 1.8;
            tz = d.cz + Math.sin(d.a) * d.r;
          }
          const dx = tx - d.x;
          const dz = tz - d.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.05) {
            const v = Math.min(dist, dt * (fedT > 0 ? 1.4 : 0.5));
            d.x += (dx / dist) * v;
            d.z += (dz / dist) * v;
            d.yaw = Math.atan2(-dz, dx);
          }
        }
        placeDucks();
      }
      if ((px - XE) * (px - XE) < 900 || (px - XW) * (px - XW) < 900) placeDrops(dt);
    },
    reset() {
      fedT = 0;
    },
  };
}

function barGeo(from, to, r) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const len = a.distanceTo(b) || 0.001;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return new THREE.CylinderGeometry(r, r, len, 4).applyMatrix4(new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
}

// Several coloured geometries as one (position, normal, uv, color).
function mergeColoured(list) {
  const out = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of out) n += g.attributes.position.count;
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const size = out[0].attributes[name].itemSize;
    const arr = new Float32Array(n * size);
    let o = 0;
    for (const g of out) {
      arr.set(g.attributes[name].array, o);
      o += g.attributes[name].array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  return merged;
}

