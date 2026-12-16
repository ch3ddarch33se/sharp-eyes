import * as THREE from 'three';
import { makeCanvas, toTexture, seededRandom, FONT } from '../props/cityKit.js';
import { lookFor } from '../../game/looks.js';
import * as W from '../../data/town/allotments.js';

// The allotments, between Middle Road and Lower Road east of East Avenue (LOTS.allotments,
// x 38.5..89.5, z 24.5..53.5). The only place in the city without a lamppost. A tall hedge all
// round, a gate in the north and one in the south (x 62..64), a gravel path between them and one
// across (z 38.5..40), twenty-two plots behind low fences, the shared ground in the south-west
// (the hut, the greenhouse, the tea table, compost), an orchard with bees in the north-east, and
// plot 12 in the south-east corner with Mr. Okafor's shed on it.
//
//   NW plots 1-4 / 5-8     NE plots 9-11 / 20-22   orchard
//   ---------------- path across (z 38.5..40) -----------------
//   hut, greenhouse, tea   SE plots 19-16 / 15-12   east strip (the lead's green bicycle at 88.9, 51)
//
// Plots are not walked on: the player stays on the paths and leans over the fences.

const X0 = 39.3; // inner face of the west hedge
const X1 = 89.05; // inner face of the east hedge
const Z0 = 25.3; // inner face of the north hedge
const Z1 = 52.7; // inner face of the south hedge
const PX = [62, 64]; // the path from gate to gate
const PZ = [38.5, 40]; // the path across
const NZ = [31.6, 32.6]; // the narrow path between the northern plots
const SZ = [45.6, 46.6]; // the narrow path between the south-eastern plots
const ORCH = 80.5; // the orchard starts here
const STRIP = 86; // the grass strip along the east hedge starts here
const NOTCH = { x0: 42.6, x1: 50.4, z: 50.0 }; // the bay for the bicycle rack, cut into the south hedge

const GREY_COAT = '#7c7f82';

// --- One picture for every sign and paper in a district ------------------------------------------
// Cells are drawn on one canvas; planes that show them are merged into one mesh.
export function makeAtlas(kit, name, size = 1024) {
  const [c, g] = makeCanvas(size, size);
  g.fillStyle = '#8a8a86';
  g.fillRect(0, 0, size, size);
  const tex = toTexture(c);
  if (kit.keepTex) kit.keepTex(tex);
  const key = `${name}:atlas`;
  kit.mat(key, '#ffffff', { map: tex });
  let x = 0;
  let y = 0;
  let rowH = 0;
  function cell(w, h, draw) {
    if (x + w > size) {
      x = 0;
      y += rowH;
      rowH = 0;
    }
    const r = { x, y };
    x += w;
    rowH = Math.max(rowH, h);
    g.save();
    g.translate(r.x, r.y);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    draw(g, w, h);
    g.restore();
    return { u0: r.x / size, u1: (r.x + w) / size, v0: 1 - (r.y + h) / size, v1: 1 - r.y / size };
  }
  // A plane facing local +Z (turned by rotY), w by h, its middle at x, y, z in the frame m.
  function plane(P, uv, w, h, x, y, z, m = null, rotY = 0) {
    const geo = new THREE.PlaneGeometry(w, h);
    const a = geo.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setXY(i, uv.u0 + a.getX(i) * (uv.u1 - uv.u0), uv.v0 + a.getY(i) * (uv.v1 - uv.v0));
    if (rotY) geo.rotateY(rotY);
    geo.translate(x, y, z);
    if (m) geo.applyMatrix4(m);
    return P.push(key, geo);
  }
  return { cell, plane, key, tex };
}

// Words on a plate, centred, as big as fits.
export function plate(g, w, h, lines, { bg = '#efe9da', fg = '#2b2d2f', font = FONT, weight = 'bold', border = '#6d6556', hand = false } = {}) {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = Math.max(2, h * 0.04);
    g.strokeRect(g.lineWidth, g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2);
  }
  const list = [].concat(lines);
  const unit = (h * 0.84) / list.length;
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  list.forEach((s, i) => {
    let px = Math.floor(unit * (i === 0 && list.length > 1 ? 0.78 : 0.62));
    for (; px > 8; px -= 2) {
      g.font = `${hand ? '' : weight} ${px}px ${font}`;
      const m = g.measureText(s);
      if (!m || !(m.width > w * 0.88)) break;
    }
    g.fillText(s, w / 2, h * 0.08 + unit * (i + 0.5));
  });
}

// Round and round through a list of lines.
export function cycler(list) {
  let i = 0;
  return () => list[i++ % list.length];
}

export function buildAllotments(kit, { io, tools: T0 } = {}) {
  const T = T0;
  const P = kit.part('allotments');
  const A = makeAtlas(kit, 'allotments');
  const rnd = seededRandom(1212);
  const spots = [];
  const people = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const say = (text) => text && io?.say?.(text);
  const minutes = () => (io?.minutes ? io.minutes() : 600);
  const day = () => (io?.day ? io.day() : 1);

  // --- The ground ---------------------------------------------------------------------------------
  T.flat(P, 'grass', '#7f9a66', 38.5, 89.5, 24.5, 53.5, 0.004);
  const gravel = (x0, x1, z0, z1) => T.flat(P, 'dirt', '#b9ad95', x0, x1, z0, z1, 0.008);
  const worn = (x0, x1, z0, z1) => T.flat(P, 'dirt', '#9c9a78', x0, x1, z0, z1, 0.008);
  gravel(PX[0], PX[1], 24.5, 53.5);
  gravel(X0, X1, PZ[0], PZ[1]);
  worn(X0, PX[0], NZ[0], NZ[1]);
  worn(PX[1], ORCH, NZ[0], NZ[1]);
  worn(PX[1], STRIP, SZ[0], SZ[1]);
  gravel(NOTCH.x0 + 0.7, NOTCH.x1 - 0.7, NOTCH.z + 0.7, 53.5);
  T.flat(P, 'grass', '#8aa46c', STRIP, X1, PZ[1], Z1, 0.007);
  T.flat(P, 'grass', '#86a46e', ORCH, X1, Z0, PZ[0], 0.007);
  T.flat(P, 'grass', '#8fa772', X0, PX[0], PZ[1], Z1, 0.007);
  // A trodden line across the grass, from the hut to the tea table and the greenhouse.
  worn(44.8, 53, 42.9, 43.9);
  worn(47.5, 48.5, 43.9, 45.4);

  // Where the player may walk.
  P.walk(PX[0], PX[1], 23.5, 54.5);
  P.walk(X0, X1, PZ[0], PZ[1]);
  P.walk(X0, PX[0], NZ[0], NZ[1]);
  P.walk(PX[1], ORCH, NZ[0], NZ[1]);
  P.walk(ORCH, X1, Z0, PZ[0]);
  P.walk(PX[1], STRIP, SZ[0], SZ[1]);
  P.walk(STRIP, X1, PZ[1], Z1);
  P.walk(X0, PX[0], PZ[1], NOTCH.z);
  P.walk(X0, NOTCH.x0, NOTCH.z, Z1);
  P.walk(NOTCH.x1, PX[0], NOTCH.z, Z1);
  P.walk(NOTCH.x0 + 0.7, NOTCH.x1 - 0.7, NOTCH.z + 0.7, 54.5); // the bicycle bay, open to the pavement

  // --- The hedge ------------------------------------------------------------------------------------
  const HH = 2.4;
  T.hedge(P, 38.5, 24.9, PX[0], 24.9, { h: HH, t: 0.8, seed: 1 });
  T.hedge(P, PX[1], 24.9, 89.55, 24.9, { h: HH, t: 0.8, seed: 2 });
  T.hedge(P, 38.9, 25.3, 38.9, 52.7, { h: HH, t: 0.8, seed: 3 });
  T.hedge(P, 89.3, 25.3, 89.3, 52.7, { h: HH, t: 0.5, seed: 4 });
  T.hedge(P, 38.5, 53.1, NOTCH.x0 + 0.7, 53.1, { h: HH, t: 0.8, seed: 5 });
  T.hedge(P, NOTCH.x1 - 0.7, 53.1, PX[0], 53.1, { h: HH, t: 0.8, seed: 6 });
  T.hedge(P, PX[1], 53.1, 89.55, 53.1, { h: HH, t: 0.8, seed: 7 });
  T.hedge(P, NOTCH.x0, NOTCH.z + 0.35, NOTCH.x1, NOTCH.z + 0.35, { h: HH, t: 0.7, seed: 8 });
  T.hedge(P, NOTCH.x0 + 0.35, NOTCH.z + 0.7, NOTCH.x0 + 0.35, 52.7, { h: HH, t: 0.7, seed: 9 });
  T.hedge(P, NOTCH.x1 - 0.35, NOTCH.z + 0.7, NOTCH.x1 - 0.35, 52.7, { h: HH, t: 0.7, seed: 10 });

  // --- The gates --------------------------------------------------------------------------------
  const gateSign = A.cell(256, 128, (g, w, h) => plate(g, w, h, W.GATE_SIGN, { bg: '#2f4d3f', fg: '#efe6cf', border: '#c9b88a' }));
  function gate(z, out) {
    for (const x of [PX[0] + 0.08, PX[1] - 0.08]) {
      T.box(P, 'wood', '#6d5640', 0.16, 1.7, 0.16, x, 0.85, z, null);
      T.box(P, 'wood', '#5d4a37', 0.22, 0.06, 0.22, x, 1.73, z, null);
      P.solid(x - 0.08, x + 0.08, z - 0.08, z + 0.08);
    }
    // The leaf stands open against the hedge, grown into it.
    const leafZ = z - out * 1.05;
    for (const y of [0.25, 0.65, 1.05]) T.box(P, 'wood', '#7a6a55', 0.05, 0.08, 1.0, PX[1] + 0.06, y, leafZ);
    for (const dz of [-0.45, 0.45]) T.box(P, 'wood', '#7a6a55', 0.05, 1.0, 0.08, PX[1] + 0.06, 0.6, leafZ + dz);
    // The board on the hedge beside the gate, facing the street.
    const bx = PX[0] - 1.1;
    T.box(P, 'wood', '#4b3b2c', 1.5, 0.78, 0.05, bx, 1.55, z + out * 0.42, null);
    A.plane(P, gateSign, 1.4, 0.7, bx, 1.55, z + out * 0.45, null, out > 0 ? 0 : Math.PI);
    const gateLine = cycler(W.GATE.again);
    let read = false;
    spots.push({
      id: out > 0 ? 'allotments:gateS' : 'allotments:gateN',
      pos: V(bx, 1.55, z + out * 0.45),
      radius: 2.6,
      minDot: 0.7,
      label: W.GATE.label,
      use() {
        if (!read) {
          read = true;
          io?.read?.({ kind: 'sign', title: W.GATE.title, lines: W.GATE.lines });
        } else say(gateLine());
      },
    });
  }
  gate(24.9, -1);
  gate(53.1, 1);

  // --- Low fences --------------------------------------------------------------------------------
  // Posts and two rails, or wire netting, or pickets; each plot has its own.
  function fenceRun(x0, z0, x1, z1, kind = 'rail', colour = '#8a7458') {
    if (kind === 'mesh') return T.fence(P, x0, z0, x1, z1, { kind: 'mesh', h: 0.9, colour: '#6f756f' });
    if (kind === 'picket') return T.fence(P, x0, z0, x1, z1, { kind: 'picket', h: 0.72, colour });
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const len = along ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const n = Math.max(1, Math.round(len / 1.5));
    const h = 0.78;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const x = x0 + (x1 - x0) * k;
      const z = z0 + (z1 - z0) * k;
      const lean = (rnd() - 0.5) * 0.06;
      T.box(P, 'wood', colour, 0.07, h + lean, 0.07, Math.min(Math.max(x, Math.min(x0, x1) + 0.035), Math.max(x0, x1) - 0.035), (h + lean) / 2, Math.min(Math.max(z, Math.min(z0, z1) + 0.035), Math.max(z0, z1) - 0.035));
    }
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    for (const y of [0.3, h - 0.08]) {
      if (along) T.box(P, 'wood', T.tone(colour, 1.06), len, 0.05, 0.03, mx, y, mz);
      else T.box(P, 'wood', T.tone(colour, 1.06), 0.03, 0.05, len, mx, y, mz);
    }
    if (along) P.solid(Math.min(x0, x1), Math.max(x0, x1), mz - 0.04, mz + 0.04);
    else P.solid(mx - 0.04, mx + 0.04, Math.min(z0, z1), Math.max(z0, z1));
  }

  // --- What grows ---------------------------------------------------------------------------------
  const ico = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.IcosahedronGeometry(r, 0).scale(sx, sy, sz).translate(x, y, z);
  function beans(x0, x1, z0, z1, alongX) {
    // Rows of canes leaning together, with leaves climbing them.
    const rows = alongX ? Math.max(1, Math.floor((z1 - z0) / 1.6)) : Math.max(1, Math.floor((x1 - x0) / 1.6));
    for (let r = 0; r < rows; r++) {
      const c = alongX ? z0 + ((r + 0.5) * (z1 - z0)) / rows : x0 + ((r + 0.5) * (x1 - x0)) / rows;
      const len = alongX ? x1 - x0 : z1 - z0;
      const n = Math.max(2, Math.floor(len / 0.9));
      for (let i = 0; i < n; i++) {
        const s = (alongX ? x0 : z0) + 0.3 + ((len - 0.6) * i) / (n - 1);
        for (const side of [-1, 1]) {
          const foot = alongX ? [s, 0, c + side * 0.3] : [c + side * 0.3, 0, s];
          const top = alongX ? [s, 1.9, c - side * 0.05] : [c - side * 0.05, 1.9, s];
          T.bar(P, 'wood', '#b89f6c', 0.012, foot, top, null, 3);
        }
        // The plants climbing the canes: a column of leaves, a little ragged.
        const hgt = 0.75 + rnd() * 0.25;
        const off = (rnd() - 0.5) * 0.1;
        T.put(P, 'leaf', rnd() < 0.3 ? '#6a9653' : '#5a8547', alongX ? ico(0.16, s + off, hgt, c, 1.1, 4.2, 1.6) : ico(0.16, c, hgt, s + off, 1.6, 4.2, 1.1));
        if (rnd() < 0.5) T.put(P, 'plain', '#d8d2b8', alongX ? ico(0.035, s + 0.12, hgt + 0.2, c + 0.2) : ico(0.035, c + 0.2, hgt + 0.2, s + 0.12));
      }
      if (alongX) T.bar(P, 'wood', '#b89f6c', 0.012, [x0 + 0.2, 1.8, c], [x1 - 0.2, 1.8, c], null, 3);
      else T.bar(P, 'wood', '#b89f6c', 0.012, [c, 1.8, z0 + 0.2], [c, 1.8, z1 - 0.2], null, 3);
    }
  }
  function cabbages(x0, x1, z0, z1, colour = '#6f917c') {
    for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.7) {
      for (let z = z0 + 0.35; z < z1 - 0.2; z += 0.7) {
        if (rnd() < 0.08) continue;
        const r = 0.17 + rnd() * 0.06;
        T.put(P, 'leaf', rnd() < 0.15 ? '#8aa86f' : colour, ico(r, x + (rnd() - 0.5) * 0.08, r * 0.7, z + (rnd() - 0.5) * 0.08, 1.2, 0.85, 1.2));
      }
    }
  }
  function potatoes(x0, x1, z0, z1) {
    for (let z = z0 + 0.4; z < z1 - 0.3; z += 0.75) {
      T.box(P, 'dirt', '#5d4b39', x1 - x0 - 0.4, 0.16, 0.36, (x0 + x1) / 2, 0.08, z);
      for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.55) T.put(P, 'leaf', '#6c8f52', ico(0.17, x, 0.3, z, 1.2, 0.7, 1.1));
    }
  }
  function onions(x0, x1, z0, z1) {
    T.tufts(P, x0 + 0.2, x1 - 0.2, z0 + 0.2, z1 - 0.2, { n: Math.round((x1 - x0) * (z1 - z0) * 3), colour: '#7f9e5e', h: 0.38, seed: Math.round(x0) });
  }
  function sunflowers(x0, x1, z0, z1) {
    for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.9) {
      const z = z0 + 0.5 + rnd() * 0.4;
      const h = 1.6 + rnd() * 0.6;
      T.bar(P, 'leaf', '#5f7f45', 0.025, [x, 0, z], [x, h, z], null, 4);
      T.put(P, 'leaf', '#58743f', ico(0.14, x, h * 0.55, z, 1.4, 0.3, 1));
      T.put(P, 'plain', '#d9ad37', new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8).rotateX(1.3).translate(x, h, z + 0.06));
      T.put(P, 'plain', '#5a3f22', new THREE.CylinderGeometry(0.1, 0.1, 0.06, 6).rotateX(1.3).translate(x, h, z + 0.08));
    }
    potatoes(x0, x1, z0 + 1.2, z1);
  }
  function rhubarb(x0, x1, z0, z1) {
    for (let x = x0 + 0.6; x < x1 - 0.4; x += 1.1) {
      for (let z = z0 + 0.6; z < z1 - 0.4; z += 1.2) {
        T.put(P, 'leaf', '#4f7a3f', ico(0.42, x, 0.3, z, 1.3, 0.35, 1.2));
        T.bar(P, 'plain', '#9c4a4a', 0.02, [x, 0, z], [x + 0.15, 0.32, z + 0.1], null, 3);
      }
    }
  }
  function overgrown(x0, x1, z0, z1, seed) {
    T.tufts(P, x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1, { n: Math.round((x1 - x0) * (z1 - z0) * 2.5), colour: '#8a9b5e', h: 0.55, seed });
    T.bush(P, x0 + (x1 - x0) * 0.7, z0 + (z1 - z0) * 0.4, { r: 0.6, colour: '#6d8a55', seed, solid: false });
    T.flowers(P, x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, { n: 10, colours: ['#e8c547', '#f0ece0'], h: 0.5, seed });
  }
  function flowerBed(x0, x1, z0, z1, seed) {
    T.flowers(P, x0 + 0.2, x1 - 0.2, z0 + 0.2, z1 - 0.2, { n: 46, colours: ['#d97c8e', '#e8c547', '#f0ece0', '#8f6fb0', '#e39a4a'], h: 0.42, seed });
  }
  function netted(x0, x1, z0, z1) {
    cabbages(x0 + 0.2, x1 - 0.2, z0 + 0.2, z1 - 0.2, '#6a8f86');
    for (const [x, z] of [[x0 + 0.3, z0 + 0.3], [x1 - 0.3, z0 + 0.3], [x0 + 0.3, z1 - 0.3], [x1 - 0.3, z1 - 0.3]]) T.box(P, 'wood', '#9c8665', 0.04, 0.7, 0.04, x, 0.35, z);
    const g = new THREE.PlaneGeometry(x1 - x0 - 0.6, z1 - z0 - 0.6).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.7, (z0 + z1) / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) * 2, uv.getY(i) * (z1 - z0) * 2);
    P.push(netKey(), g);
  }
  let net = '';
  function netKey() {
    if (net) return net;
    const [c, g] = makeCanvas(64, 64);
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = '#3f5a4a';
    g.lineWidth = 3;
    for (let i = 0; i <= 64; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 64);
      g.moveTo(0, i);
      g.lineTo(64, i);
      g.stroke();
    }
    net = 'allotments:net';
    const t = toTexture(c, true);
    if (kit.keepTex) kit.keepTex(t);
    kit.mat(net, '#ffffff', { map: t, alphaTest: 0.35, side: THREE.DoubleSide });
    return net;
  }

  // A small shed of somebody's own (not to go into), front toward +Z of its frame.
  function shed(x, z, rotY, { w = 1.9, d = 1.5, colour = '#6f8a9a', roof = '#55595d', h = 2.0 } = {}) {
    const m = kit.frame(x, z, rotY);
    T.box(P, 'wood', colour, w, h, d, 0, h / 2, -d / 2, m);
    for (let i = 0; i < 6; i++) T.box(P, 'wood', T.tone(colour, 0.9), 0.02, h, 0.02, -w / 2 + (w * (i + 0.5)) / 6, h / 2, 0.005, m);
    T.box(P, 'wood', T.tone(colour, 0.82), 0.75, 1.8, 0.03, -w / 4, 0.92, 0.015, m);
    T.box(P, 'metal', '#4b5054', 0.05, 0.12, 0.04, -w / 4 + 0.28, 1.0, 0.04, m);
    T.plane(P, 'plain', '#2d3236', 0.5, 0.4, w / 4, 1.45, 0.025, m);
    T.roof(P, m, { w, d, h, kind: 'shed', colour: roof, rise: 0.35, gable: colour, gableKind: 'wood' });
    T.solid(P, m, -w / 2, w / 2, -d, 0);
    T.footprint(P, m, -w / 2, w / 2, -d, 0);
  }

  // --- The plots -----------------------------------------------------------------------------------
  const numCells = {};
  const numberCell = (n) =>
    numCells[n] ||
    (numCells[n] = A.cell(n === 12 ? 160 : 64, 48, (g, w, h) => plate(g, w, h, n === 12 ? [`12  ${W.OKAFOR}`] : n === 7 ? [`7  ${W.VACANT}`] : [String(n)], { bg: n === 12 ? '#e9e3d2' : '#f1ecdf', fg: '#33302a', border: '#7d6f5a' })));
  // side: where the number post stands ('n','s','w','e'), at `at` along that side.
  function plot(n, x0, x1, z0, z1, { crop, fences, kind = 'rail', colour = '#8a7458', soil = '#6b5843', side = 'n', at = 0.4, alongX = true } = {}) {
    T.flat(P, 'dirt', soil, x0 + 0.08, x1 - 0.08, z0 + 0.08, z1 - 0.08, 0.012);
    // Edging boards round the soil, too low to trip on.
    T.box(P, 'wood', '#7a6650', x1 - x0 - 0.2, 0.12, 0.05, (x0 + x1) / 2, 0.06, z0 + 0.12);
    T.box(P, 'wood', '#7a6650', x1 - x0 - 0.2, 0.12, 0.05, (x0 + x1) / 2, 0.06, z1 - 0.12);
    for (const f of fences) {
      if (f === 'n') fenceRun(x0, z0, x1, z0, kind, colour);
      if (f === 's') fenceRun(x0, z1, x1, z1, kind, colour);
      if (f === 'w') fenceRun(x0, z0, x0, z1, kind, colour);
      if (f === 'e') fenceRun(x1, z0, x1, z1, kind, colour);
    }
    const i0 = x0 + 0.3;
    const i1 = x1 - 0.3;
    const j0 = z0 + 0.3;
    const j1 = z1 - 0.3;
    if (crop === 'beans') beans(i0, i1, j0, j1, alongX);
    if (crop === 'cabbages') cabbages(i0, i1, j0, j1);
    if (crop === 'potatoes') potatoes(i0, i1, j0, j1);
    if (crop === 'onions') onions(i0, i1, j0, j1);
    if (crop === 'sunflowers') sunflowers(i0, i1, j0, j1);
    if (crop === 'rhubarb') rhubarb(i0, i1, j0, j1);
    if (crop === 'overgrown') overgrown(i0, i1, j0, j1, n);
    if (crop === 'flowers') flowerBed(i0, i1, j0, j1, n);
    if (crop === 'netted') netted(i0, i1, j0, j1);
    // The number on a short post just inside the fence, facing the path.
    const w = n === 12 ? 0.62 : 0.26;
    let px;
    let pz;
    let rot;
    if (side === 'n' || side === 's') {
      px = x0 + (x1 - x0) * at;
      pz = side === 'n' ? z0 + 0.16 : z1 - 0.16;
      rot = side === 'n' ? Math.PI : 0;
    } else {
      pz = z0 + (z1 - z0) * at;
      px = side === 'w' ? x0 + 0.16 : x1 - 0.16;
      rot = side === 'w' ? -Math.PI / 2 : Math.PI / 2;
    }
    T.box(P, 'wood', '#6d5a44', 0.05, 1.05, 0.05, px, 0.52, pz);
    const m = kit.frame(px, pz, rot);
    T.box(P, 'wood', '#5a4a38', w + 0.04, 0.22, 0.03, 0, 1.0, 0.03, m);
    A.plane(P, numberCell(n), w, 0.19, 0, 1.0, 0.05, m);
    return { x: px, z: pz, rot };
  }

  const NW = [X0, 44.975, 50.65, 56.325, PX[0]];
  const NE = [PX[1], 69.5, 75, ORCH];
  const SE = [PX[1], 69.5, 75, ORCH, STRIP];
  const crops = ['beans', 'cabbages', 'potatoes', 'flowers', 'onions', 'beans', null, 'rhubarb'];
  const kinds = ['rail', 'mesh', 'rail', 'picket', 'rail', 'rail', 'mesh', 'rail'];
  const woods = ['#8a7458', '#6f756f', '#9a8566', '#e0d8c6', '#7d6a52', '#a48e6c', '#6f756f', '#856f55'];
  const plotAt = {};
  for (let i = 0; i < 4; i++) {
    plotAt[i + 1] = plot(i + 1, NW[i], NW[i + 1], Z0, NZ[0], { crop: crops[i], fences: i === 3 ? ['s', 'e'] : ['s'], kind: kinds[i], colour: woods[i], side: 's', at: 0.3 });
    plotAt[i + 5] = plot(i + 5, NW[i], NW[i + 1], NZ[1], PZ[0], { crop: crops[i + 4], fences: i === 3 ? ['n', 's', 'e'] : ['n', 's'], kind: kinds[i + 4], colour: woods[i + 4], side: i === 2 ? 's' : 'n', at: 0.7, soil: i === 2 ? '#7a6550' : '#6b5843' });
  }
  const neCrops = [['sunflowers', 'netted', 'potatoes'], ['cabbages', 'overgrown', 'flowers']];
  for (let i = 0; i < 3; i++) {
    plotAt[9 + i] = plot(9 + i, NE[i], NE[i + 1], Z0, NZ[0], { crop: neCrops[0][i], fences: i === 0 ? ['s', 'w'] : i === 2 ? ['s', 'e'] : ['s'], kind: kinds[(i + 3) % 8], colour: woods[(i + 3) % 8], side: 's', at: 0.5 });
    plotAt[20 + i] = plot(20 + i, NE[i], NE[i + 1], NZ[1], PZ[0], { crop: neCrops[1][i], fences: i === 0 ? ['n', 's', 'w'] : i === 2 ? ['n', 's', 'e'] : ['n', 's'], kind: kinds[(i + 5) % 8], colour: woods[(i + 5) % 8], side: 'n', at: 0.5, alongX: false });
  }
  const seN = ['cabbages', 'beans', 'onions', 'potatoes'];
  for (let i = 0; i < 4; i++) {
    plotAt[19 - i] = plot(19 - i, SE[i], SE[i + 1], PZ[1], SZ[0], { crop: seN[i], fences: i === 0 ? ['n', 's', 'w'] : i === 3 ? ['n', 's', 'e'] : ['n', 's'], kind: kinds[(i + 1) % 8], colour: woods[(i + 1) % 8], side: 'n', at: 0.5 });
  }
  const seS = ['sunflowers', 'cabbages', 'overgrown'];
  for (let i = 0; i < 3; i++) {
    plotAt[15 - i] = plot(15 - i, SE[i], SE[i + 1], SZ[1], Z1, { crop: seS[i], fences: i === 0 ? ['n', 'w'] : ['n'], kind: kinds[(i + 2) % 8], colour: woods[(i + 2) % 8], side: 'n', at: 0.5 });
  }

  // Sheds of their own on some plots, every one different.
  shed(41.2, 27.2, Math.PI / 2, { w: 1.7, d: 1.5, colour: '#6f8a9a', roof: '#4c5054' }); // plot 1, the blue one
  shed(60.6, 26.9, -Math.PI / 2, { w: 1.6, d: 1.3, colour: '#a9855a', roof: '#5d4f43', h: 1.9 }); // plot 4
  shed(72.2, 27.8, 0, { w: 2.2, d: 1.2, colour: '#8f9a76', roof: '#3f4446', h: 2.1 }); // plot 10
  shed(78.6, 44.3, 0, { w: 1.8, d: 1.4, colour: '#b9b2a0', roof: '#6a5b4c' }); // plot 17
  shed(66.3, 47.6, Math.PI, { w: 1.6, d: 1.3, colour: '#5f6f86', roof: '#4c5054', h: 1.85 }); // plot 15
  shed(77.3, 47.6, Math.PI, { w: 2.0, d: 1.2, colour: '#7d5f4a', roof: '#3f4446' }); // plot 13, gone to weeds
  // A wheelbarrow, a spade left in the soil, a cold frame: things in use.
  const barrow = (x, z, a) => {
    const m = kit.frame(x, z, a);
    T.put(P, 'metal', '#4f6b62', new THREE.BoxGeometry(0.62, 0.28, 0.9).translate(0, 0.45, 0), m);
    T.put(P, 'dirt', '#5d4b39', new THREE.BoxGeometry(0.54, 0.04, 0.8).translate(0, 0.58, 0), m);
    T.rod(P, 'metal', '#2c2f33', 0.17, 0.08, 0, 0.17, 0.55, m, 10);
    for (const s of [-1, 1]) T.bar(P, 'wood', '#8f7556', 0.02, [s * 0.26, 0.55, 0.4], [s * 0.3, 0.62, -0.75], m, 4);
    for (const s of [-1, 1]) T.bar(P, 'metal', '#2c2f33', 0.015, [s * 0.22, 0.32, -0.3], [s * 0.22, 0, -0.35], m, 4);
    T.solid(P, m, -0.34, 0.34, -0.48, 0.46);
    T.solid(P, m, -0.06, 0.06, 0.46, 0.73); // the wheel
  };
  barrow(55.3, 50.9, Math.PI / 2);
  const spade = (x, z) => {
    T.bar(P, 'wood', '#9c7e58', 0.018, [x, 0.15, z], [x + 0.08, 1.05, z + 0.04], null, 5);
    T.box(P, 'metal', '#7e8488', 0.2, 0.26, 0.02, x, 0.1, z);
  };
  spade(53.3, 36.2);
  spade(72.6, 49.6);
  spade(44.1, 28.8);
  // A cold frame on plot 19, lid propped open.
  T.box(P, 'wood', '#8c7759', 1.4, 0.3, 0.8, 66.5, 0.15, 42.0);
  T.put(P, 'plain', '#b9d0c4', new THREE.BoxGeometry(1.36, 0.03, 0.78).rotateX(-0.5).translate(66.5, 0.47, 41.8));

  // --- Plot 12 ------------------------------------------------------------------------------------
  const P12 = { x0: ORCH, x1: STRIP, z0: SZ[1], z1: Z1 };
  // Tidier and darker than anything round it: watered.
  T.flat(P, 'dirt', '#4a3b2d', P12.x0 + 0.08, P12.x1 - 0.08, P12.z0 + 0.08, P12.z1 - 0.08, 0.012);
  for (const z of [P12.z0 + 0.12, P12.z1 - 0.12]) T.box(P, 'wood', '#8b7356', P12.x1 - P12.x0 - 0.2, 0.12, 0.05, (P12.x0 + P12.x1) / 2, 0.06, z);
  fenceRun(P12.x0, P12.z0, 83.1, P12.z0, 'picket', '#e6dfcf');
  fenceRun(P12.x1, P12.z0, P12.x1, P12.z1, 'picket', '#e6dfcf');
  beans(P12.x0 + 0.3, 82.9, P12.z0 + 0.35, P12.z1 - 0.3, false);
  cabbages(83.0, P12.x1 - 0.3, 49.6, P12.z1 - 0.3, '#5f8a72');
  // The name on its own post, by the path.
  const sign12 = { x: 81.7, z: P12.z0 + 0.16 };
  T.box(P, 'wood', '#6d5a44', 0.05, 1.05, 0.05, sign12.x, 0.52, sign12.z);
  {
    const m = kit.frame(sign12.x, sign12.z, Math.PI);
    T.box(P, 'wood', '#5a4a38', 0.68, 0.22, 0.03, 0, 1.0, 0.03, m);
    A.plane(P, numberCell(12), 0.64, 0.19, 0, 1.0, 0.05, m);
  }
  const p12line = cycler(W.PLOT12.lines);
  spots.push({
    id: 'allotments:plot12',
    pos: V(sign12.x, 1.0, sign12.z),
    radius: 2.4,
    minDot: 0.7,
    label: W.PLOT12.label,
    use() {
      say(p12line());
      io?.clue?.('okafor.plot');
      io?.remember?.('allotments', 'okafor');
    },
  });

  // His shed: a room, the door stiff but not locked. Front to the north on the narrow path.
  const S12 = kit.frame(84.5, SZ[1], Math.PI);
  const ROOM = { w: 2.8, d: 2.6, h: 2.3, t: 0.12, doorX: 0.45, doorW: 0.9, doorH: 1.95 };
  T.room(P, S12, {
    ...ROOM,
    windows: [{ x: -0.72, w: 0.78, y: 1.45, h: 0.72 }],
    wall: '#5d7a63', kind: 'wood', inside: '#b7a07a', floor: '#6e5a42', floorKind: 'wood', ceiling: '#9c8566', trim: '#e3dccb', plinth: null,
    roof: 'shed', roofColour: '#4f5356', rise: 0.4, bars: 1,
  });
  T.solid(P, S12, -1.15, -0.29, 0, 0.14); // the window sill outside
  // Planks on the outside, and the door itself: open inward, against nothing.
  for (let i = 0; i < 9; i++) if (Math.abs(-1.4 + 0.31 * (i + 0.5) - 0.45) > 0.5 && Math.abs(-1.4 + 0.31 * (i + 0.5) + 0.72) > 0.44) T.box(P, 'wood', '#4f6a55', 0.02, ROOM.h, 0.015, -1.4 + 0.31 * (i + 0.5), ROOM.h / 2, 0.008, S12);
  T.box(P, 'wood', '#466152', 0.04, 1.9, 0.86, 0.92, 0.97, -0.12 - 0.43, S12);
  T.box(P, 'metal', '#3b3f42', 0.03, 0.1, 0.05, 0.87, 1.0, -0.82, S12);
  T.solid(P, S12, 0.9, 0.94, -0.98, -0.12);
  // Inside: the tool wall, the calendar, the chair at the window, the flyer behind the door.
  const toolCell = A.cell(256, 128, (g, w, h) => {
    g.fillStyle = '#c9b48d';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#efe6cf';
    g.lineWidth = 4;
    const outline = (x, len, head) => {
      g.strokeRect(x - 3, 14, 6, len);
      g.strokeRect(x - head / 2, 14 + len, head, 22);
    };
    outline(30, 70, 26); // spade (gone)
    outline(70, 72, 34); // rake
    outline(110, 70, 18); // hoe
    outline(150, 60, 30); // fork
    // The pair of glasses, with nothing on it.
    g.beginPath();
    g.arc(200, 60, 12, 0, Math.PI * 2);
    g.moveTo(236, 60);
    g.arc(224, 60, 12, 0, Math.PI * 2);
    g.moveTo(212, 58);
    g.lineTo(212, 58);
    g.stroke();
  });
  A.plane(P, toolCell, 2.2, 1.1, 0, 1.45, -ROOM.d + ROOM.t + 0.01, S12);
  // The tools that are still there, over their outlines (the spade's is empty).
  const toolX = (px) => -1.1 + (px / 256) * 2.2;
  T.bar(P, 'wood', '#9c7e58', 0.016, [toolX(70), 1.8, -ROOM.d + ROOM.t + 0.04], [toolX(70), 1.15, -ROOM.d + ROOM.t + 0.04], S12, 4);
  T.box(P, 'metal', '#6f7579', 0.28, 0.04, 0.03, toolX(70), 1.1, -ROOM.d + ROOM.t + 0.04, S12);
  T.bar(P, 'wood', '#9c7e58', 0.016, [toolX(150), 1.8, -ROOM.d + ROOM.t + 0.04], [toolX(150), 1.25, -ROOM.d + ROOM.t + 0.04], S12, 4);
  T.box(P, 'metal', '#6f7579', 0.22, 0.2, 0.02, toolX(150), 1.15, -ROOM.d + ROOM.t + 0.04, S12);
  const calCell = A.cell(128, 160, (g, w, h) => {
    g.fillStyle = '#f2eee2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7f9a66';
    g.fillRect(8, 8, w - 16, 58);
    g.fillStyle = '#5b7a4b';
    for (let i = 0; i < 6; i++) g.fillRect(14 + i * 18, 40 - (i % 3) * 8, 10, 26 + (i % 3) * 8);
    g.strokeStyle = '#9a958a';
    g.lineWidth = 1;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) g.strokeRect(8 + c * 16, 74 + r * 16, 16, 16);
    g.strokeStyle = '#2b4a8a';
    g.lineWidth = 2;
    // Every day crossed off, up to a Thursday, which is circled.
    for (let k = 0; k < 17; k++) {
      const c = k % 7;
      const r = Math.floor(k / 7);
      g.beginPath();
      g.moveTo(10 + c * 16, 76 + r * 16);
      g.lineTo(22 + c * 16, 88 + r * 16);
      g.moveTo(22 + c * 16, 76 + r * 16);
      g.lineTo(10 + c * 16, 88 + r * 16);
      g.stroke();
    }
    g.beginPath();
    g.arc(8 + 3 * 16 + 8, 74 + 2 * 16 + 8, 9, 0, Math.PI * 2);
    g.stroke();
  });
  A.plane(P, calCell, 0.42, 0.52, ROOM.w / 2 - ROOM.t - 0.01, 1.5, -1.7, S12, -Math.PI / 2);
  T.chair(P, S12, -0.72, -0.62, { colour: '#8f7350', turn: 0 });
  T.box(P, 'wood', '#a68a62', 0.8, 0.04, 0.16, -0.72, 1.06, -0.2, S12); // the sill inside
  T.rod(P, 'plain', '#e8e2d3', 0.04, 0.09, -0.5, 1.13, -0.2, S12, 8); // the cup
  T.box(P, 'wood', '#7d6a52', 0.9, 0.7, 0.45, -0.75, 0.35, -2.2, S12); // a seed chest under the tools
  T.solid(P, S12, -1.2, -0.3, -2.45, -1.97);
  T.sack(P, S12, 0.85, -2.15, { colour: '#b9a77f', r: 0.26 });
  const flyerCell = A.cell(128, 176, (g, w, h) => {
    g.fillStyle = '#f7f4ea';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c1d1f';
    g.textAlign = 'center';
    g.font = `bold 21px ${FONT}`;
    g.fillText("YOU'RE", w / 2, 30);
    g.fillText('NOT', w / 2, 54);
    g.fillText('CRAZY', w / 2, 78);
    g.font = `12px ${FONT}`;
    g.fillText('You noticed.', w / 2, 102);
    g.fillText('Others did too.', w / 2, 117);
    g.font = `bold 26px ${FONT}`;
    g.fillText('5505', w / 2, 148);
    g.fillStyle = '#6a6a66';
    g.font = `italic 14px ${T.HAND}`;
    g.save();
    g.translate(w - 20, 168);
    g.rotate(-0.12);
    g.fillText('THURSDAY', -30, 0);
    g.restore();
  });
  // Pinned on the inside of the front wall, in the corner the open door hides.
  A.plane(P, flyerCell, 0.21, 0.29, 1.12, 1.42, -ROOM.t - 0.006, S12, Math.PI);
  const shedPos = (x, y, z) => kit.worldOf(S12, x, y, z);
  const stiffLines = cycler([W.SHED12.stiff]);
  spots.push({
    id: 'allotments:shedDoor',
    pos: shedPos(ROOM.doorX, 1.3, 0.05),
    radius: 2.0,
    minDot: 0.8,
    label: () => (io?.flag?.('green:shedOpen') ? '' : 'Push the shed door'), // NEW (label)
    use() {
      io?.sound?.creak?.();
      say(stiffLines());
      io?.flag?.('green:shedOpen', true);
    },
  });
  const flyerAgain = cycler(W.SHED12.flyer.again);
  let flyerRead = false;
  spots.push({
    id: 'allotments:flyer',
    pos: shedPos(1.12, 1.42, -ROOM.t - 0.05),
    radius: 1.8,
    minDot: 0.75,
    label: W.SHED12.flyer.label,
    use() {
      io?.sound?.paper?.();
      if (!flyerRead) {
        flyerRead = true;
        io?.read?.({ kind: 'poster', title: W.SHED12.flyer.title, lines: W.SHED12.flyer.lines });
      } else say(flyerAgain());
      io?.clue?.('okafor.flyer');
      io?.number?.('5505');
      io?.remember?.('allotments', 'okafor');
    },
  });
  const calAgain = cycler(W.SHED12.calendar.again);
  let calRead = false;
  spots.push({
    id: 'allotments:calendar',
    pos: shedPos(ROOM.w / 2 - ROOM.t - 0.02, 1.5, -1.7),
    radius: 1.8,
    minDot: 0.75,
    label: W.SHED12.calendar.label,
    use() {
      if (!calRead) {
        calRead = true;
        io?.read?.({ kind: 'paper', title: W.SHED12.calendar.title, lines: W.SHED12.calendar.lines });
      } else say(calAgain());
    },
  });
  const toolLine = cycler(W.SHED12.tools.lines);
  spots.push({ id: 'allotments:tools', pos: shedPos(0, 1.45, -ROOM.d + ROOM.t + 0.05), radius: 2.2, minDot: 0.75, label: W.SHED12.tools.label, use: () => say(toolLine()) });
  const chairLine = cycler(W.SHED12.chair.lines);
  spots.push({ id: 'allotments:chair', pos: shedPos(-0.72, 0.6, -0.62), radius: 1.6, minDot: 0.7, label: W.SHED12.chair.label, use: () => say(chairLine()) });

  // --- The scarecrow, at the crossing, in a grey coat ----------------------------------------------
  {
    const m = kit.frame(65.0, 37.6, -Math.PI * 0.82);
    T.bar(P, 'wood', '#7d6a52', 0.035, [0, 0, 0], [0, 1.75, 0], m, 6);
    T.box(P, 'wood', '#7d6a52', 1.35, 0.06, 0.06, 0, 1.42, 0, m);
    T.put(P, 'cloth', GREY_COAT, new THREE.CylinderGeometry(0.2, 0.33, 1.0, 8).translate(0, 0.98, 0), m);
    for (const s of [-1, 1]) T.box(P, 'cloth', T.tone(GREY_COAT, 0.95), 0.5, 0.15, 0.15, s * 0.4, 1.41, 0, m);
    T.put(P, 'cloth', '#d8c7a0', new THREE.IcosahedronGeometry(0.16, 1).scale(1, 1.15, 1).translate(0, 1.7, 0), m);
    T.put(P, 'cloth', '#3c3d3f', new THREE.CylinderGeometry(0.25, 0.25, 0.02, 12).translate(0, 1.84, 0), m);
    T.put(P, 'cloth', '#3c3d3f', new THREE.CylinderGeometry(0.12, 0.14, 0.16, 10).translate(0, 1.93, 0), m);
    T.box(P, 'plain', '#2a2b2d', 0.035, 0.035, 0.01, -0.05, 1.73, 0.15, m);
    T.box(P, 'plain', '#2a2b2d', 0.035, 0.035, 0.01, 0.05, 1.73, 0.15, m);
    T.tufts(P, 64.6, 65.4, 37.2, 38.0, { n: 10, colour: '#c9b27a', h: 0.25, seed: 5 });
    for (const s of [-1, 1]) T.tufts(P, 65 + s * 0.62 - 0.05, 65 + s * 0.62 + 0.05, 37.55, 37.65, { n: 4, colour: '#c9b27a', h: 0.12, seed: 6 + s });
    const greet = cycler(W.SCARECROW.lines);
    spots.push({ id: 'allotments:scarecrow', pos: V(65.0, 1.5, 37.6), radius: 3.0, minDot: 0.75, label: W.SCARECROW.label, use: () => say(greet()) });
  }

  // --- The shared ground in the south-west ----------------------------------------------------------
  // The hut: tea, seeds, the rota, the watering can. A room, its door to the east.
  const HUT = kit.frame(44.8, 43.0, Math.PI / 2);
  const HR = { w: 4.0, d: 3.4, h: 2.4, t: 0.14 };
  T.room(P, HUT, {
    ...HR, doorX: -0.6, doorW: 1.0, doorH: 2.0,
    windows: [{ x: 1.05, w: 1.0, y: 1.45, h: 0.8 }],
    wall: '#a9855a', kind: 'wood', inside: '#d8c9a8', floor: '#8a7253', floorKind: 'wood', ceiling: '#c4b08a', trim: '#efe6cf', plinth: null,
    roof: 'gable', roofColour: '#5d6164', rise: 0.8,
  });
  T.solid(P, HUT, 0.47, 1.63, 0, 0.14); // the window sill outside
  for (let i = 0; i < 13; i++) if (Math.abs(-2 + 0.31 * (i + 0.5) + 0.6) > 0.55 && Math.abs(-2 + 0.31 * (i + 0.5) - 1.05) > 0.55) T.box(P, 'wood', '#977650', 0.02, HR.h, 0.015, -2 + 0.31 * (i + 0.5), HR.h / 2, 0.008, HUT);
  // The back wall: shelves of jars and seed packets.
  T.shelf(P, HUT, -1.75, 0.2, -HR.d + HR.t, { h: 1.9, d: 0.3, rows: 4, goods: ['#d9c38a', '#b8d0a0', '#e0b0a0', '#a8c0d8', '#efe6cf'], kind: 'boxes', seed: 4 });
  T.table(P, HUT, 1.05, -1.0, { w: 1.2, d: 0.65, colour: '#9a7b55' });
  T.rod(P, 'metal', '#c9ccce', 0.11, 0.2, 0.75, 0.86, -1.0, HUT, 10); // the kettle
  T.bar(P, 'metal', '#2c2f33', 0.012, [0.75, 0.96, -1.08], [0.75, 0.99, -0.92], HUT, 4);
  T.rod(P, 'metal', '#6c8a6a', 0.07, 0.14, 1.15, 0.83, -0.85, HUT, 8); // the tin
  T.rod(P, 'metal', '#b0a06a', 0.06, 0.12, 1.32, 0.82, -1.1, HUT, 8);
  T.box(P, 'plain', '#efe9d8', 0.3, 0.02, 0.22, 1.35, 0.775, -1.15, HUT); // the rota book, open
  // The watering can on its hook by the door.
  const canGeo = new THREE.CylinderGeometry(0.12, 0.13, 0.26, 10).translate(0, 0, 0);
  T.box(P, 'metal', '#3b3f42', 0.04, 0.04, 0.12, -1.45, 1.55, -HR.t - 0.06, HUT);
  const canAt = kit.worldOf(HUT, -1.45, 1.38, -HR.t - 0.2);
  const can = new THREE.Group();
  {
    const g = new THREE.Mesh(T.put({ push: (k, gg) => gg }, 'metal', '#4f7a5e', canGeo), kit.mats['t:metal']);
    const spout = new THREE.Mesh(T.put({ push: (k, gg) => gg }, 'metal', '#4f7a5e', new THREE.CylinderGeometry(0.018, 0.025, 0.36, 6).rotateZ(-0.9).translate(0.2, 0.06, 0)), kit.mats['t:metal']);
    g.add(spout);
    can.add(g);
    can.position.copy(canAt);
    can.name = 'allotments:can';
  }
  const hutPos = (x, y, z) => kit.worldOf(HUT, x, y, z);
  spots.push({
    id: 'allotments:seeds',
    pos: hutPos(-0.8, 1.1, -HR.d + HR.t + 0.2),
    radius: 2.2,
    minDot: 0.7,
    label: W.HUT.seeds.label,
    use() {
      if (io?.bag?.has?.('seeds')) return say(W.HUT.seeds.full);
      if (io?.spend?.(2)) {
        io?.bag?.add?.('seeds');
        io?.sound?.click?.();
        say(W.HUT.seeds.took);
      } else say(W.HUT.seeds.broke);
    },
  });
  const rotaAgain = cycler(W.HUT.rota.again);
  let rotaRead = false;
  spots.push({
    id: 'allotments:rota',
    pos: hutPos(1.35, 0.8, -1.15),
    radius: 1.8,
    minDot: 0.7,
    label: W.HUT.rota.label,
    use() {
      if (!rotaRead) {
        rotaRead = true;
        io?.read?.({ kind: 'paper', title: W.HUT.rota.title, lines: W.HUT.rota.lines });
      } else say(rotaAgain());
    },
  });
  const kettleLine = cycler(W.HUT.kettle.lines);
  spots.push({ id: 'allotments:kettle', pos: hutPos(0.75, 0.9, -1.0), radius: 1.8, minDot: 0.7, label: W.HUT.kettle.label, use: () => say(kettleLine()) });
  spots.push({
    id: 'allotments:can',
    pos: hutPos(-1.45, 1.4, -HR.t - 0.2),
    radius: 1.8,
    minDot: 0.7,
    label: () => (io?.bag?.has?.('wateringCan') ? W.HUT.can.back : can.visible ? W.HUT.can.borrow : ''),
    use() {
      if (io?.bag?.has?.('wateringCan')) {
        io?.bag?.take?.('wateringCan');
        can.visible = true;
        say(W.HUT.can.hung);
      } else if (can.visible) {
        io?.bag?.add?.('wateringCan');
        can.visible = false;
        say(W.HUT.can.took);
      }
    },
  });

  // Water butts, green and black, each with a cup on a string.
  const butts = [[45.3, 41.45], [52.55, 41.95], [86.5, 47.05]];
  const buttLine = cycler(W.THINGS.butt.lines);
  butts.forEach(([x, z], i) => {
    T.barrel(P, null, x, z, { r: 0.34, h: 0.98, colour: i === 1 ? '#2f3a34' : '#3f5a46' });
    T.rod(P, 'metal', '#2a302c', 0.33, 0.03, x, 0.99, z, null, 12);
    T.rod(P, 'plain', '#2c3a44', 0.29, 0.01, x, 0.975, z, null, 12);
    spots.push({ id: `allotments:butt${i + 1}`, pos: V(x, 1.0, z), radius: 2.0, minDot: 0.7, label: W.THINGS.butt.label, use: () => say(buttLine()) });
  });

  // Compost bays against the west hedge.
  for (let i = 0; i < 3; i++) {
    const z = 46.1 + i * 1.3;
    for (const dz of [0.02, 1.24]) T.box(P, 'wood', '#7a6347', 1.6, 0.9, 0.05, 40.2, 0.45, z + dz);
    T.box(P, 'wood', '#6d583f', 0.05, 0.9, 1.25, 41.0, 0.18 + i * 0.05, z + 0.63);
    T.put(P, 'dirt', ['#4a3a2a', '#5a4a33', '#6a5a3a'][i], new THREE.SphereGeometry(0.62, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.55 + i * 0.15, 0.95).translate(40.15, 0, z + 0.63));
  }
  P.solid(39.3, 41.03, 46.1, 50.0);
  const compostLine = cycler(W.THINGS.compost.lines);
  spots.push({ id: 'allotments:compost', pos: V(40.4, 0.5, 48.0), radius: 2.4, minDot: 0.7, label: W.THINGS.compost.label, use: () => say(compostLine()) });

  // The greenhouse: in at one end, out at the other.
  const G = { x0: 53, x1: 61, z0: 41.6, z1: 45.0, door: [42.8, 43.8] };
  kit.mat('allotments:glass', '#d6e8e2', { transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const glass = (geo) => P.push('allotments:glass', geo);
  const frameC = '#e8e6df';
  for (const z of [G.z0 + 0.06, G.z1 - 0.06]) {
    T.box(P, 'brick', '#9c6f56', G.x1 - G.x0, 0.7, 0.12, (G.x0 + G.x1) / 2, 0.35, z);
    glass(new THREE.PlaneGeometry(G.x1 - G.x0, 1.4).translate((G.x0 + G.x1) / 2, 1.4, z));
    for (let x = G.x0; x <= G.x1 + 0.01; x += 1) T.box(P, 'metal', frameC, 0.05, 1.4, 0.05, x, 1.4, z);
    T.box(P, 'metal', frameC, G.x1 - G.x0, 0.05, 0.06, (G.x0 + G.x1) / 2, 2.1, z);
  }
  for (const x of [G.x0 + 0.06, G.x1 - 0.06]) {
    for (const [a, b] of [[G.z0, G.door[0]], [G.door[1], G.z1]]) {
      T.box(P, 'brick', '#9c6f56', 0.12, 0.7, b - a, x, 0.35, (a + b) / 2);
      glass(new THREE.PlaneGeometry(b - a, 1.4).rotateY(Math.PI / 2).translate(x, 1.4, (a + b) / 2));
      P.solid(x - 0.06, x + 0.06, a, b);
    }
    for (const z of G.door) T.box(P, 'metal', frameC, 0.06, 2.1, 0.06, x, 1.05, z);
    T.box(P, 'metal', frameC, 0.06, 0.06, 1.0, x, 2.1, (G.door[0] + G.door[1]) / 2);
    // The gable above the doors.
    const tri = new THREE.BufferGeometry();
    const zc = (G.z0 + G.z1) / 2;
    tri.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([x, 2.1, G.z0, x, 2.1, G.z1, x, 2.75, zc]), 3));
    tri.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from([1, 0, 0, 1, 0, 0, 1, 0, 0]), 3));
    tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
    tri.setIndex([0, 1, 2]);
    glass(tri);
  }
  P.solid(G.x0, G.x1, G.z0, G.z0 + 0.12);
  P.solid(G.x0, G.x1, G.z1 - 0.12, G.z1);
  {
    const zc = (G.z0 + G.z1) / 2;
    const half = (G.z1 - G.z0) / 2;
    const slope = Math.hypot(half, 0.65);
    const ang = Math.atan2(0.65, half);
    for (const s of [-1, 1]) {
      glass(new THREE.PlaneGeometry(G.x1 - G.x0, slope).rotateX(Math.PI / 2 + s * -ang).translate((G.x0 + G.x1) / 2, 2.1 + 0.325, zc + (s * half) / 2));
      for (let x = G.x0; x <= G.x1 + 0.01; x += 1) T.bar(P, 'metal', frameC, 0.022, [x, 2.1, zc + s * half], [x, 2.75, zc], null, 4);
    }
    T.box(P, 'metal', frameC, G.x1 - G.x0, 0.06, 0.06, (G.x0 + G.x1) / 2, 2.75, zc);
  }
  // Staging along both sides, pots and tomatoes on it.
  for (const [a, b] of [[G.z0 + 0.12, 42.35], [44.25, G.z1 - 0.12]]) {
    T.box(P, 'wood', '#8f7556', G.x1 - G.x0 - 0.4, 0.05, b - a, (G.x0 + G.x1) / 2, 0.8, (a + b) / 2);
    for (const x of [G.x0 + 0.3, (G.x0 + G.x1) / 2, G.x1 - 0.3]) T.box(P, 'wood', '#7a6347', 0.05, 0.8, 0.05, x, 0.4, (a + b) / 2);
    P.solid(G.x0 + 0.2, G.x1 - 0.2, a, b);
    for (let x = G.x0 + 0.4; x < G.x1 - 0.3; x += 0.42) {
      const z = (a + b) / 2 + (rnd() - 0.5) * 0.2;
      T.rod(P, 'plain', rnd() < 0.3 ? '#e9e4d6' : '#b5653f', 0.07, 0.13, x, 0.89, z, null, 6, 0.09);
      if (rnd() < 0.7) T.put(P, 'leaf', '#6c934f', ico(0.1 + rnd() * 0.05, x, 1.02 + rnd() * 0.06, z, 1, 0.8, 1));
    }
  }
  for (let x = G.x0 + 0.8; x < G.x1 - 0.5; x += 1.4) {
    T.bar(P, 'wood', '#a88f62', 0.01, [x, 0.85, 44.6], [x, 1.95, 44.6], null, 3);
    for (let k = 0; k < 3; k++) T.put(P, 'leaf', '#5f8a4c', ico(0.14, x + (rnd() - 0.5) * 0.15, 1.1 + k * 0.28, 44.6, 1, 1.2, 0.8));
    T.put(P, 'plain', '#7fa04a', ico(0.04, x + 0.08, 1.25, 44.48));
  }
  T.flat(P, 'stone', '#a9a497', G.x0 + 0.1, G.x1 - 0.1, 42.35, 44.25, 0.011);
  const ghLine = cycler(W.THINGS.greenhouse.lines);
  spots.push({ id: 'allotments:greenhouse', pos: V(57, 1.0, 44.5), radius: 2.0, minDot: 0.7, label: W.THINGS.greenhouse.label, use: () => say(ghLine()) });

  // The tea table under the apple tree, chairs that do not match.
  T.table(P, null, 49.0, 46.4, { w: 1.6, d: 0.9, colour: '#a98c64' });
  T.put(P, 'cloth', '#c96f5a', new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1).translate(48.8, 0.765, 46.35)); // the cosy
  for (const [x, z] of [[49.4, 46.2], [49.6, 46.6], [48.3, 46.6]]) T.rod(P, 'plain', '#e8e2d3', 0.045, 0.1, x, 0.815, z, null, 8);
  T.rod(P, 'metal', '#6c8a6a', 0.08, 0.1, 49.2, 0.815, 46.7, null, 8); // the biscuit tin that says SCREWS
  T.chair(P, null, 48.4, 45.6, { colour: '#7a8a96', turn: 0 });
  T.chair(P, null, 49.7, 45.6, { colour: '#b0915f', turn: 0.2 });
  T.chair(P, null, 49.0, 47.25, { colour: '#6f8f6a', turn: Math.PI });
  T.chair(P, null, 50.2, 46.5, { colour: '#a35f4a', turn: -Math.PI / 2 });
  T.tree(P, 51.6, 48.6, { kind: 'apple', h: 5.2, seed: 3 });
  T.tree(P, 44.6, 48.4, { kind: 'apple', h: 5.2, seed: 7 });
  T.planter(P, null, 57.5, 47.8, { w: 3.0, d: 1.0, h: 0.45, colour: '#8f7556', colours: ['#e8c547', '#f0ece0'], n: 20 });
  const tea = cycler(W.TEA.lines);
  spots.push({
    id: 'allotments:tea',
    pos: V(49.0, 0.85, 46.4),
    radius: 2.4,
    minDot: 0.65,
    label: W.TEA.label,
    use() {
      const t = minutes();
      if (t < 480 || t >= 1140) return say(W.TEA.cold);
      say(tea());
      if (io?.flag?.('green:tea') !== day()) {
        io?.flag?.('green:tea', day());
        io?.bag?.add?.('tea');
      }
    },
  });
  const apple = (id, x, z) =>
    spots.push({
      id,
      pos: V(x, 2.0, z),
      radius: 3.0,
      minDot: 0.6,
      label: W.THINGS.apple.label,
      use() {
        if (io?.flag?.('green:apple') === day()) return say(W.THINGS.apple.done);
        io?.flag?.('green:apple', day());
        io?.bag?.add?.('apple');
        say(W.THINGS.apple.took);
      },
    });
  apple('allotments:apple', 51.6, 48.6);

  // --- The orchard and the bees -------------------------------------------------------------------
  T.tree(P, 83.4, 28.2, { kind: 'apple', h: 5.2, seed: 11 });
  T.tree(P, 86.9, 33.0, { kind: 'apple', h: 5.3, seed: 12 });
  T.tree(P, 82.8, 35.9, { kind: 'apple', h: 5.2, seed: 13 });
  apple('allotments:apple2', 82.8, 35.9);
  const hive = (x, z) => {
    T.box(P, 'wood', '#7a6347', 0.6, 0.35, 0.6, x, 0.175, z);
    T.box(P, 'wood', '#e9e2cf', 0.5, 0.3, 0.5, x, 0.5, z);
    T.box(P, 'wood', '#d8cfb8', 0.5, 0.3, 0.5, x, 0.8, z);
    T.box(P, 'wood', '#5d6164', 0.6, 0.06, 0.6, x, 0.98, z);
    T.box(P, 'plain', '#2a2b2d', 0.2, 0.025, 0.01, x, 0.38, z + 0.255);
    P.solid(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
  };
  hive(87.6, 27.0);
  hive(86.6, 27.0);
  hive(87.8, 37.4);
  // A bench in the orchard, for watching them.
  const bench = (x, z, rotY, colour = '#8f7556') => {
    const m = kit.frame(x, z, rotY);
    T.box(P, 'wood', colour, 1.6, 0.05, 0.42, 0, 0.45, 0, m);
    T.box(P, 'wood', colour, 1.6, 0.32, 0.04, 0, 0.72, -0.2, m);
    for (const s of [-1, 1]) T.box(P, 'wood', T.tone(colour, 0.85), 0.06, 0.45, 0.4, s * 0.7, 0.225, 0, m);
    const a = kit.worldOf(m, -0.8, 0, -0.23);
    const b = kit.worldOf(m, 0.8, 0, 0.21);
    P.solid(a.x, b.x, a.z, b.z);
    P.seats?.push({ x, z, yaw: rotY + Math.PI });
  };
  bench(84.6, 31.6, -Math.PI / 2 + Math.PI, '#9a8566');
  const beeLine = cycler(W.THINGS.bees.lines);
  spots.push({ id: 'allotments:bees', pos: V(87.1, 0.8, 27.0), radius: 3.0, minDot: 0.65, label: W.THINGS.bees.label, use: () => say(beeLine()) });
  // The bees themselves: small dark specks going round, drawn only when somebody is near.
  const beeGeo = T.put({ push: (k, g) => g }, 'plain', '#2b2618', new THREE.BoxGeometry(0.03, 0.025, 0.045));
  const bees = new THREE.InstancedMesh(beeGeo, kit.mats['t:plain'], 14);
  bees.name = 'allotments:bees';
  bees.frustumCulled = false;
  const beeM = new THREE.Matrix4();
  const beeSeed = Array.from({ length: 14 }, (_, i) => [rnd() * 6.3, 0.6 + rnd() * 1.4, 0.4 + rnd() * 1.6, (i % 3) * 0.4 + 0.5]);
  for (let i = 0; i < 14; i++) bees.setMatrixAt(i, beeM.makeTranslation(87.1, -5, 27));

  // --- Plot 7, to let: the player may plant here ---------------------------------------------------
  const P7 = { x0: NW[2], x1: NW[3], z0: NZ[1], z1: PZ[0] };
  T.box(P, 'wood', '#6d5a44', 0.05, 1.0, 0.05, P7.x0 + 1.2, 0.5, P7.z1 - 0.5);
  T.tufts(P, P7.x0 + 0.3, P7.x1 - 0.3, P7.z0 + 0.3, P7.z0 + 1.4, { n: 30, colour: '#8a9b5e', h: 0.3, seed: 77 });
  const sproutGeo = T.put({ push: (k, g) => g }, 'leaf', '#7fae5a', new THREE.ConeGeometry(0.05, 0.16, 3).translate(0, 0.08, 0));
  const sproutLeaves = T.put({ push: (k, g) => g }, 'leaf', '#6f9e4c', new THREE.IcosahedronGeometry(0.07, 0).scale(1.4, 0.6, 1.4).translate(0, 0.17, 0));
  const sGeo = mergeTwo(sproutGeo, sproutLeaves);
  const SPROUTS = 18;
  const sprouts = new THREE.InstancedMesh(sGeo, kit.mats['t:leaf'], SPROUTS);
  sprouts.name = 'allotments:sprouts';
  const sproutAt = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) sproutAt.push([P7.x0 + 1.0 + i * 0.7, P7.z0 + 2.2 + r * 1.0]);
  const drills = new THREE.Group();
  drills.name = 'allotments:drills';
  {
    const g = new THREE.PlaneGeometry(4.0, 0.12).rotateX(-Math.PI / 2);
    const geos = [0, 1, 2].map((r) => T.put({ push: (k, gg) => gg }, 'dirt', '#3e3024', g.clone().translate(P7.x0 + 2.75, 0.016, P7.z0 + 2.2 + r)));
    drills.add(new THREE.Mesh(mergeMany(geos), kit.mats['t:dirt']));
  }
  function showGrowth() {
    const at = io?.flag?.('green:planted');
    const planted = typeof at === 'number';
    drills.visible = planted;
    const stage = planted ? Math.max(0, Math.min(3, day() - at)) : 0;
    const k = [0, 0.5, 1.2, 2.6][stage];
    for (let i = 0; i < SPROUTS; i++) {
      const [x, z] = sproutAt[i];
      beeM.makeScale(k, k * (stage === 3 ? 2.2 : 1), k).setPosition(x, k ? 0 : -1, z);
      sprouts.setMatrixAt(i, beeM);
    }
    sprouts.instanceMatrix.needsUpdate = true;
    sprouts.visible = planted && stage > 0;
    return stage;
  }
  const emptyLine = cycler(W.PLANT.empty);
  spots.push({
    id: 'allotments:plant',
    pos: V(P7.x0 + 2.8, 0.4, P7.z1 - 0.3),
    radius: 2.6,
    minDot: 0.6,
    label: () => (typeof io?.flag?.('green:planted') === 'number' ? W.PLANT.check : io?.bag?.has?.('seeds') ? W.PLANT.sow : W.PLANT.look),
    use() {
      const at = io?.flag?.('green:planted');
      if (typeof at === 'number') {
        const stage = showGrowth();
        const lines = W.PLANT.stages[stage];
        return say(lines[(day() + stage) % lines.length]);
      }
      if (io?.bag?.has?.('seeds') && io.bag.take('seeds')) {
        io?.flag?.('green:planted', day());
        showGrowth();
        io?.remember?.('allotments', 'kind');
        return say(W.PLANT.sown);
      }
      say(emptyLine());
    },
  });

  // --- Odd jobs: water three plots ---------------------------------------------------------------
  const jobAt = [
    ['allotments:job1', 'job:plot1', V(53.5, 0.6, NZ[0])],
    ['allotments:job2', 'job:plot2', V(72.25, 0.6, PZ[1])],
    ['allotments:job3', 'job:plot3', V(72.25, 0.6, SZ[1])],
  ];
  for (const [id, job, pos] of jobAt) spots.push({ id, pos, radius: 2.4, minDot: 0.6, label: () => io?.jobAt?.(job) || '', use: () => io?.doJob?.(job) });

  // A shed to look at: the blue one on plot 1, the nearest to the north gate.
  const shedLine = cycler(W.THINGS.shed.lines);
  spots.push({ id: 'allotments:shed', pos: V(60.0, 1.3, 27.6), radius: 3.6, minDot: 0.7, label: W.THINGS.shed.label, use: () => say(shedLine()) });

  // --- The gardener --------------------------------------------------------------------------------
  // Old, muddy, slow. Arrives by the south gate at eight, works one plot after another, has tea,
  // waters plot 12 last, and goes home at seven.
  const N = {
    gateS: [63, 53.9], south: [63, 51.5], cross: [63, 39.25], north: [63, 32.1], gateN: [63, 24.0],
    sw: [48, 44.6], c2: [51.5, 40.4], se: [63, 46.1],
  };
  const STATIONS = [
    { at: 480, to: [42.2, 32.1], yaw: Math.PI, via: ['south', 'cross', 'north'], say: 0 }, // plot 5
    { at: 545, to: [47.8, 32.1], yaw: 0, via: [], say: 1 }, // plot 2
    { at: 610, to: [53.5, 32.1], yaw: 0, via: [], say: 2 }, // plot 3
    { at: 690, to: [66.7, 32.1], yaw: 0, via: ['north'], say: 0 }, // plot 9
    { at: 780, to: [48.6, 44.9], yaw: Math.PI, via: ['north', 'cross', 'c2', 'sw'], say: -1 }, // tea
    { at: 840, to: [72.2, 39.25], yaw: Math.PI, via: ['c2', 'cross'], say: 1 }, // plot 18
    { at: 930, to: [72.2, 46.1], yaw: Math.PI, via: ['cross', 'se'], say: 2 }, // plot 14
    { at: 1030, to: [71.5, 39.25], yaw: 0, via: ['se', 'cross'], say: 0 }, // plot 21
    { at: 1095, to: [81.8, 46.1], yaw: Math.PI, via: ['cross', 'se'], say: 3, last: true }, // plot 12
    { at: 1140, to: N.gateS, yaw: 0, via: ['se', 'south'], leave: true },
  ];
  const route = STATIONS.map((s) => [...s.via.map((k) => N[k]), s.to]);
  const g = { k: -1, wp: 0, sayT: 8, arm: 0 };
  const sayLine = (i) => W.GARDENER_SAYS[i % W.GARDENER_SAYS.length];
  const stationFor = (t) => {
    let k = -1;
    for (let i = 0; i < STATIONS.length; i++) if (t >= STATIONS[i].at) k = i;
    return k;
  };
  people.push({
    id: 'allotments:gardener',
    kind: 'keeper',
    opts: { ...lookFor({ seed: 4412, role: 'elder' }), coat: '#6b6a4f', pants: '#4b4a3c', carry: undefined, band: true },
    character: 'gardener',
    role: 'worker',
    place: 'allotments',
    errand: 'garden',
    talk: true,
    carry: null,
    start(a, { minutes: t = 600 } = {}) {
      g.k = stationFor(t);
      g.wp = route[Math.max(0, g.k)].length - 1; // a new morning: already where the timetable says
    },
    drive(a, dt, tl) {
      const t = tl.minutes;
      const k = stationFor(t);
      const off = k < 0 || STATIONS[k].leave;
      if (k !== g.k) {
        g.k = k;
        g.wp = 0;
      }
      if (off) {
        if (a.hidden) return;
        if (!tl.inView(a.x, a.z, 0.4) || tl.distP(a.x, a.z) > 40) return tl.hide(a);
        if (k >= 0) {
          const r = route[k];
          const p = r[Math.min(g.wp, r.length - 1)];
          if (tl.moveTo(a, p[0], p[1], 0.9, dt) && g.wp < r.length - 1) g.wp += 1;
        }
        return;
      }
      const st = STATIONS[k];
      if (a.hidden) {
        // Comes in at the gate, or is simply at work already if nobody is looking.
        if (!tl.inView(st.to[0], st.to[1], 0.3) || tl.distP(st.to[0], st.to[1]) > 45) {
          tl.show(a, st.to[0], st.to[1], st.yaw);
          g.wp = route[k].length - 1;
        } else if (!tl.inView(N.gateS[0], N.gateS[1], 0.3) || tl.distP(N.gateS[0], N.gateS[1]) > 30) {
          tl.show(a, N.gateS[0], N.gateS[1], 0);
          g.wp = 0;
        } else return;
      }
      const r = route[k];
      const p = r[Math.min(g.wp, r.length - 1)];
      const there = tl.moveTo(a, p[0], p[1], 0.85, dt);
      if (there && g.wp < r.length - 1) g.wp += 1;
      if (there && g.wp >= r.length - 1) {
        a.yawT = st.yaw;
        if (st.say >= 0) {
          // Watering: the can goes up and down.
          g.arm += dt;
          tl.raise(a, 'R', 0.45 + 0.15 * Math.sin(g.arm * 1.3), 0.1);
          g.sayT -= dt;
          if (g.sayT <= 0 && tl.distP(a.x, a.z) < 5) {
            tl.say(a, sayLine(st.say), '');
            g.sayT = 45;
          }
        }
      }
    },
  });

  // --- Paths for the passers-by ------------------------------------------------------------------
  const paths = {
    nodes: {
      allotments_gN: { x: 63, z: 24.0 }, allotments_n: { x: 63, z: 32.1 }, allotments_x: { x: 63, z: 39.25 }, allotments_s: { x: 63, z: 46.1 }, allotments_gS: { x: 63, z: 54.0 },
      allotments_nw: { x: 40.2, z: 32.1 }, allotments_ne: { x: 80.0, z: 32.1 }, allotments_orch: { x: 84.0, z: 33.4 },
      allotments_w: { x: 40.2, z: 39.25 }, allotments_e: { x: 87.6, z: 39.25 }, allotments_se: { x: 85.5, z: 46.1 }, allotments_strip: { x: 87.6, z: 46.1 },
      allotments_c2: { x: 51.5, z: 40.4 }, allotments_tea: { x: 47.0, z: 43.4 },
    },
    edges: [
      ['allotments_gN', 'allotments_n'], ['allotments_n', 'allotments_x'], ['allotments_x', 'allotments_s'], ['allotments_s', 'allotments_gS'],
      ['allotments_n', 'allotments_nw'], ['allotments_n', 'allotments_ne'], ['allotments_ne', 'allotments_orch'],
      ['allotments_x', 'allotments_w'], ['allotments_x', 'allotments_e'], ['allotments_s', 'allotments_se'], ['allotments_se', 'allotments_strip'], ['allotments_strip', 'allotments_e'],
      ['allotments_x', 'allotments_c2'], ['allotments_c2', 'allotments_tea'],
    ],
    joins: ['allotments_gN', 'allotments_gS'],
  };

  P.finish();
  const groups = [bees, sprouts, drills, can];
  showGrowth();

  let beeT = 0;
  return {
    parts: [P],
    groups,
    spots,
    people,
    paths,
    anchors: { allotmentsGateN: V(63, 0, 24.0), allotmentsGateS: V(63, 0, 54.0), okaforShed: shedPos(0, 0, -1.3), allotmentsTea: V(49, 0, 46.4) },
    update(dt, player) {
      if (!player) return;
      const dx = player.x - 87.1;
      const dz = player.z - 28;
      if (dx * dx + dz * dz > 900) return;
      beeT += dt;
      for (let i = 0; i < 14; i++) {
        const [a0, y, r, sp] = beeSeed[i];
        const a = a0 + beeT * sp * (i % 2 ? 1 : -1);
        const hx = i < 9 ? (i % 2 ? 87.6 : 86.6) : 87.8;
        const hz = i < 9 ? 27.0 : 37.4;
        beeM.makeRotationY(-a).setPosition(hx + Math.cos(a) * r, y + Math.sin(beeT * 3 + i) * 0.12, hz + Math.sin(a) * r * 0.8);
        bees.setMatrixAt(i, beeM);
      }
      bees.instanceMatrix.needsUpdate = true;
    },
    reset() {
      can.visible = !io?.bag?.has?.('wateringCan');
      showGrowth();
    },
  };
}

// Two or more geometries with the same attributes as one.
function mergeMany(list) {
  const out = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of out) n += g.attributes.position.count;
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color']) {
    if (!out.every((g) => g.attributes[name])) continue;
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
function mergeTwo(a, b) {
  return mergeMany([a, b]);
}
