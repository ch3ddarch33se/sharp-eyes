import * as THREE from 'three';
import { makeCanvas, toTexture, worldUV, seededRandom, FONT, fitFont, wrapLines } from '../props/cityKit.js';
import { PEOPLE } from '../props/people.js';
import { HOSPITAL as W } from '../../data/town/hospital.js';

// The old hospital between Back Road and Upper Road: a brick building of two floors behind
// railings, an overgrown garden, a small car park. Only the ground floor can be entered: rooms that
// open into one another, every floor and every wall different, and a corridor of eight windows,
// none alike. Ward four, at the end of the corridor, is locked until the caretaker trusts the
// player (flag 'hospital:ward4'), they carry key8, or it is after ten at night.
//
//   x  -27.5 ........................................ 27.5
//   z -153.5  railings, back gate .......................  (Upper Road)
//             back garden                 |  ambulance
//   z -146    +--corridor, 8 windows---+ward|
//             | ward1 | ward2 |st| ward3| 4 |  car park
//   z -137    | day room  | hall | rec |off |  (6 bays)
//   z -130    +-----------+-door-+-----+----+
//             garden, fountain, wheelchair, roses
//   z -118.6  railings and gate ......... car park mouth
//   z -114.5  forecourt (bike rack, telephone box)  (Back Road)

const X0 = -20; // the building's outer faces
const X1 = 14;
const ZF = -130;
const ZB = -146;
const H = 3.6; // inside: from the floor to the ceiling
const TOP = 7.6; // the eaves
const TE = 0.3; // outside walls
const TI = 0.2; // inside walls
const RAIL = -118.6; // the railings along Back Road
const LOT = { x0: -27.5, x1: 27.5, zS: -114.5, zN: -153.5 };
const PI = Math.PI;

// Where a wall line's middle is, for a room edge that may be the outside wall.
const lineOf = (v) => (v === ZF ? ZF - TE / 2 : v === ZB ? ZB + TE / 2 : v === X0 ? X0 + TE / 2 : v === X1 ? X1 - TE / 2 : v);
const insetOf = (v) => (v === ZF || v === ZB || v === X0 || v === X1 ? TE : TI / 2);

// Rooms by the middle lines of their walls (outer faces for the outside walls).
const ROOMS = [
  { id: 'day', x0: X0, x1: -6, z0: -137, z1: ZF, dado: '#c98d5a', upper: '#efe1c0', peel: ['#8fae8a', '#d9b8b0'], floor: 'octo' },
  { id: 'hall', x0: -6, x1: 4, z0: -137, z1: ZF, dado: '#5f7f6a', upper: '#e6dcc4', peel: ['#c9a3a0', '#9fb6c4'], floor: 'checker' },
  { id: 'records', x0: 4, x1: 9, z0: -137, z1: ZF, dado: '#80868c', upper: '#d9d6cf', peel: ['#c8b46a'], floor: '#7f8a7a' },
  { id: 'office', x0: 9, x1: X1, z0: -137, z1: ZF, dado: '#7c5f4a', upper: '#d8c8a8', peel: ['#a9c0a0'], floor: '#9a5a48' },
  { id: 'ward1', x0: X0, x1: -11, z0: -142.5, z1: -137, dado: '#9db8b0', upper: '#ece6d6', peel: ['#d39c8f', '#e0cf8a'], floor: '#9b7b58' },
  { id: 'ward2', x0: -11, x1: -2, z0: -142.5, z1: -137, dado: '#b7a6c6', upper: '#ebe5da', peel: ['#a9c6b0'], floor: '#a88a62' },
  { id: 'stairs', x0: -2, x1: 2, z0: -142.5, z1: -137, dado: '#6f6a5e', upper: '#ddd2bc', peel: ['#b85f4f'], floor: '#8d877a' },
  { id: 'ward3', x0: 2, x1: 9, z0: -142.5, z1: -137, dado: '#a9bfd1', upper: '#ede6d6', peel: ['#e2b27a'], floor: '#8e9aa0' },
  { id: 'corridor', x0: X0, x1: 9, z0: ZB, z1: -142.5, dado: '#4f7a73', upper: '#e9e0c8', peel: ['#c96f5a', '#e0c76a'], floor: 'green' },
  { id: 'ward4', x0: 9, x1: X1, z0: ZB, z1: -137, dado: '#d3cec3', upper: '#e8e4da', peel: [], floor: '#b9b4a8' },
];
// Wall lines: ax is the way the wall runs, c its middle line, a..b how far.
const WALLS = [
  { ax: 'x', c: ZF - TE / 2, a: X0, b: X1, t: TE },
  { ax: 'x', c: ZB + TE / 2, a: X0, b: X1, t: TE },
  { ax: 'z', c: X0 + TE / 2, a: ZB + TE, b: ZF - TE, t: TE },
  { ax: 'z', c: X1 - TE / 2, a: ZB + TE, b: ZF - TE, t: TE },
  { ax: 'x', c: -137, a: X0 + TE, b: X1 - TE, t: TI },
  { ax: 'x', c: -142.5, a: X0 + TE, b: 9 - TI / 2, t: TI },
  { ax: 'z', c: -6, a: -137 + TI / 2, b: ZF - TE, t: TI },
  { ax: 'z', c: 4, a: -137 + TI / 2, b: ZF - TE, t: TI },
  { ax: 'z', c: 9, a: ZB + TE, b: ZF - TE, t: TI },
  { ax: 'z', c: -11, a: -142.5 + TI / 2, b: -137 - TI / 2, t: TI },
  { ax: 'z', c: -2, a: -142.5 + TI / 2, b: -137 - TI / 2, t: TI },
  { ax: 'z', c: 2, a: -142.5 + TI / 2, b: -137 - TI / 2, t: TI },
];
// Holes in walls: doors (y0 0) and windows. a..b along the wall.
const D = (ax, c, a, b, y1 = 2.4) => ({ ax, c, a, b, y0: 0, y1, door: true });
const Wn = (ax, c, mid, w, y0 = 0.9, h = 1.9) => ({ ax, c, a: mid - w / 2, b: mid + w / 2, y0, y1: y0 + h });
const FRONT = ZF - TE / 2;
const BACK = ZB + TE / 2;
const WEST = X0 + TE / 2;
const EAST = X1 - TE / 2;
// The eight windows of the corridor, none alike: [x, w, h, middle y, frame, bars]
const EIGHT = [
  [-17.5, 0.7, 2.3, 1.95, '#3f6b4a', 1],
  [-14, 2.0, 1.0, 1.6, '#e8e4da', 3],
  [-10.5, 0.9, 0.9, 2.65, '#2f5d8a', 0],
  [-7, 1.6, 1.7, 1.45, '#8a3a2c', 2],
  [-3.5, 1.1, 1.6, 1.75, '#6b4a2f', 0],
  [0, 1.2, 1.9, 1.75, '#efe6cf', 1],
  [3.5, 1.2, 1.7, 1.75, '#5a7f9a', 1], // bricked up, with a window painted on the inside
  [7, 1.5, 0.6, 1.6, '#c98f9a', 0], // two small ones side by side
];
const OPENINGS = [
  D('x', FRONT, -0.9, 0.9, 2.7),
  ...[-17, -13, -9, -4, 2.6, 6.5, 11.5].map((x) => Wn('x', FRONT, x, 1.3)),
  D('x', -137, -16, -14.9), D('x', -137, -1.2, 1.2, 2.7), D('x', -137, 6.5, 7.6),
  D('x', -142.5, -16, -14.9), D('x', -142.5, -7, -5.9), D('x', -142.5, -2, 2, H), D('x', -142.5, 5, 6.1),
  D('z', -6, -134.6, -132.9), D('z', 4, -134.4, -133.2), D('z', 9, -133.6, -132.5), D('z', -11, -140.3, -139.2), D('z', 9, -144.65, -143.55),
  Wn('z', WEST, -133.5, 1.3), Wn('z', WEST, -139.8, 1.3), D('z', WEST, -144.7, -143.5),
  D('z', EAST, -134.2, -133.1), Wn('z', EAST, -131.6, 1.1), Wn('z', EAST, -139.5, 1.1, 1.0, 1.7), Wn('z', EAST, -143.3, 1.1, 1.0, 1.7),
  ...EIGHT.filter((e, i) => i !== 6 && i !== 7).map(([x, w, h, y]) => Wn('x', BACK, x, w, y - h / 2, h)),
  Wn('x', BACK, 6.55, 0.6, 1.3, 0.6), Wn('x', BACK, 7.45, 0.6, 1.3, 0.6),
];
// Windows upstairs: only glass in the outer face. [side, along]
const UPPER = [
  ...[-17, -13, -9, -4, 2.6, 6.5, 11.5].map((v) => ['S', v]),
  ...[-17.5, -14, -10.5, -7, -3.5, 0, 3.5, 7, 11.5].map((v) => ['N', v]),
  ...[-133.5, -139.8, -144.1].map((v) => ['W', v]),
  ...[-131.6, -135, -139.5, -143.3].map((v) => ['E', v]),
];

// The caretaker's ways through the ground floor (straight lines between these points).
const NODES = {
  off: [11.5, -133.4], dRO: [9, -133.05], rec: [6.5, -133.4], dRH: [4, -133.8], hall: [0, -133.6], dHD: [-6, -133.75], day: [-13, -133.6],
  dDW1: [-15.45, -137], ward1: [-15.5, -139.8], dW1C: [-15.45, -142.5], cW1: [-15.5, -144.1], dW12: [-11, -139.75], ward2: [-6.5, -139.8],
  dW2C: [-6.45, -142.5], cW2: [-6.5, -144.1], dHP: [0, -137], stairs: [-0.6, -140], corridor: [0, -144.1], ward3: [5.5, -139.8], dW3C: [5.55, -142.5], cW3: [5.5, -144.1],
};
const LINKS = [
  ['off', 'dRO'], ['dRO', 'rec'], ['rec', 'dRH'], ['dRH', 'hall'], ['hall', 'dHD'], ['dHD', 'day'], ['day', 'dDW1'], ['dDW1', 'ward1'], ['ward1', 'dW12'], ['dW12', 'ward2'],
  ['ward1', 'dW1C'], ['dW1C', 'cW1'], ['ward2', 'dW2C'], ['dW2C', 'cW2'], ['hall', 'dHP'], ['dHP', 'stairs'], ['stairs', 'corridor'], ['cW1', 'cW2'], ['cW2', 'corridor'],
  ['corridor', 'cW3'], ['cW3', 'dW3C'], ['dW3C', 'ward3'],
];
// Where he sweeps, back and forth, in each room (never the records room, never ward four).
const SWEEP = {
  hall: [[-3.5, -132.2], [-0.5, -131.6]], day: [[-11, -132.6], [-17.5, -133.2]], ward1: [[-15, -140.2], [-13.6, -140.6]], ward2: [[-7.5, -140.5], [-4.2, -140.4]],
  stairs: [[-0.9, -138.4], [-0.9, -141.6]], corridor: [[-12, -144.3], [6, -144.0]], ward3: [[6.2, -140.6], [7.8, -139.4]],
};
const ROUTE = ['hall', 'day', 'corridor', 'ward1', 'ward2', 'stairs', 'ward3', 'corridor', 'hall', 'day', 'ward2', 'ward1', 'corridor', 'hall'];

function path(from, to) {
  const seen = { [from]: null };
  const queue = [from];
  while (queue.length) {
    const n = queue.shift();
    if (n === to) break;
    for (const [a, b] of LINKS) {
      const m = a === n ? b : b === n ? a : null;
      if (m && !(m in seen)) {
        seen[m] = n;
        queue.push(m);
      }
    }
  }
  const out = [];
  for (let n = to; n && n !== from; n = seen[n]) out.unshift(n);
  return out;
}

// Things that say something different each time: in order, round and round.
function turns(list) {
  let i = 0;
  return () => list[i++ % list.length];
}

// --- Pictures ------------------------------------------------------------------------------------

function brickTexture() {
  const [c, g] = makeCanvas(256, 128);
  g.fillStyle = '#d8cdbb';
  g.fillRect(0, 0, 256, 128);
  const rnd = seededRandom(41);
  const cols = ['#9a4f3a', '#a85a40', '#8c4634', '#b0654a', '#94503e', '#7f4332', '#a35f4a'];
  for (let r = 0; r < 8; r++) {
    const off = r % 2 ? 32 : 0;
    for (let i = -1; i < 4; i++) {
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.fillRect(off + i * 64 + 2, r * 16 + 2, 61, 13);
      if (rnd() < 0.3) {
        g.fillStyle = 'rgba(40,20,10,0.18)';
        g.fillRect(off + i * 64 + 2 + rnd() * 30, r * 16 + 2, 20, 13);
      }
    }
  }
  return toTexture(c, true);
}
function floorTexture(kind) {
  const [c, g] = makeCanvas(256, 256);
  const rnd = seededRandom(kind.length * 13);
  if (kind === 'checker') {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? '#26282a' : '#e9e2d0';
      g.fillRect(i * 64, j * 64, 64, 64);
    }
  } else if (kind === 'octo') {
    g.fillStyle = '#3d2f2a';
    g.fillRect(0, 0, 256, 256);
    const s = 128;
    const k = 38;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#b8613f' : '#c8704a';
      const x = i * s;
      const y = j * s;
      g.beginPath();
      g.moveTo(x + k, y + 3);
      g.lineTo(x + s - k, y + 3);
      g.lineTo(x + s - 3, y + k);
      g.lineTo(x + s - 3, y + s - k);
      g.lineTo(x + s - k, y + s - 3);
      g.lineTo(x + k, y + s - 3);
      g.lineTo(x + 3, y + s - k);
      g.lineTo(x + 3, y + k);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#e8dcc0';
    for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128], [256, 0], [0, 256], [256, 256], [256, 128], [128, 256]]) {
      g.save();
      g.translate(x, y);
      g.rotate(PI / 4);
      g.fillRect(-20, -20, 40, 40);
      g.restore();
    }
  } else {
    // Green and cream, small, with a border every metre.
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      g.fillStyle = (i + j) % 2 ? '#5f8a72' : '#ded6bd';
      g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30);
    }
    g.fillStyle = '#2f4d40';
    g.fillRect(0, 0, 256, 6);
  }
  // Wear: paler in a few places, a few cracked tiles.
  for (let i = 0; i < 30; i++) {
    g.fillStyle = `rgba(255,250,235,${0.04 + rnd() * 0.06})`;
    g.beginPath();
    g.arc(rnd() * 256, rnd() * 256, 10 + rnd() * 40, 0, PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(30,25,20,0.35)';
  g.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 50, y + (rnd() - 0.5) * 50);
    g.stroke();
  }
  return toTexture(c, true);
}

// Everything readable on one sheet (one material, one draw call). [x, y, w, h] in pixels.
const CELL = {
  arch: [0, 0, 1024, 128], gate: [0, 128, 512, 256], plate: [512, 128, 512, 256], clock: [0, 384, 256, 256], activities: [256, 384, 256, 384],
  plaque: [512, 384, 512, 256], stairs: [512, 640, 512, 128], jigsaw: [0, 640, 256, 256], tally: [512, 768, 512, 256], drawers: [0, 896, 256, 128], four: [256, 768, 256, 256],
};
function atlasTexture() {
  const [c, g] = makeCanvas(1024, 1024);
  g.clearRect(0, 0, 1024, 1024);
  const box = (k, bg, border = '') => {
    const [x, y, w, h] = CELL[k];
    g.fillStyle = bg;
    g.fillRect(x, y, w, h);
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = 8;
      g.strokeRect(x + 6, y + 6, w - 12, h - 12);
    }
    return [x, y, w, h];
  };
  const lines = (k, list, { fg = '#2a2c30', font = FONT, weight = 'bold', size = 40, pad = 0.1 } = {}) => {
    const [x, y, w, h] = CELL[k];
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const step = (h * (1 - pad * 2)) / list.length;
    list.forEach((s, i) => {
      g.font = `${weight} ${size}px ${font}`;
      fitFont(g, s, size, w * 0.86, weight);
      g.fillText(s, x + w / 2, y + h * pad + step * (i + 0.5));
    });
  };
  // Iron letters over the gate, on nothing.
  g.fillStyle = '#23292a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold 96px Georgia, 'Times New Roman', serif`;
  g.fillText(W.arch.split('').join(' '), 512, 70);
  g.fillRect(40, 118, 944, 8);
  box('gate', '#e9e4d6', '#7a2a24');
  lines('gate', W.gate.lines, { fg: '#7a2a24', size: 44 });
  box('plate', '#b8a36c', '#6f5f34');
  lines('plate', W.plate.lines, { fg: '#2f2812', font: "Georgia, 'Times New Roman', serif", size: 40 });
  // The clock: twenty to four.
  {
    const [x, y] = CELL.clock;
    g.fillStyle = '#e9e2cf';
    g.beginPath();
    g.arc(x + 128, y + 128, 120, 0, PI * 2);
    g.fill();
    g.lineWidth = 10;
    g.strokeStyle = '#2a2622';
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      g.fillStyle = '#2a2622';
      g.fillRect(x + 128 + Math.sin(a) * 98 - 4, y + 128 - Math.cos(a) * 98 - 4, 8, 8);
    }
    g.lineCap = 'round';
    const hand = (a, len, wid) => {
      g.lineWidth = wid;
      g.beginPath();
      g.moveTo(x + 128, y + 128);
      g.lineTo(x + 128 + Math.sin(a) * len, y + 128 - Math.cos(a) * len);
      g.stroke();
    };
    hand((40 / 60) * PI * 2, 92, 7);
    hand(((3 + 40 / 60) / 12) * PI * 2, 60, 11);
  }
  box('activities', '#f2eddc');
  {
    const [x, y, w] = CELL.activities;
    g.fillStyle = '#2b3a55';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = `bold 26px ${FONT}`;
    g.fillText(W.activities.title.toUpperCase(), x + 18, y + 40);
    g.font = `19px ${FONT}`;
    let yy = y + 80;
    for (const s of W.activities.lines) for (const l of wrapLines(g, s, w - 36, 2)) {
      g.fillText(l, x + 18, yy);
      yy += 32;
    }
  }
  box('plaque', '#b59a52', '#7d6a33');
  lines('plaque', W.plaque.lines, { fg: '#3b2f12', font: "Georgia, 'Times New Roman', serif", size: 30, pad: 0.14 });
  box('stairs', '#f2f0ea', '#a33a2c');
  lines('stairs', [W.stairsSign], { fg: '#a33a2c', size: 64 });
  // The jigsaw: a crowded station, everybody looking up. One piece missing, near the middle.
  {
    const [x, y] = box('jigsaw', '#c9c2ae');
    const rnd = seededRandom(17);
    g.fillStyle = '#9fb3c0';
    g.fillRect(x, y, 256, 90);
    g.fillStyle = '#6f6a60';
    for (let i = 0; i < 5; i++) g.fillRect(x + i * 56, y + 20, 10, 120);
    for (let i = 0; i < 70; i++) {
      const px = x + rnd() * 256;
      const py = y + 120 + rnd() * 130;
      g.fillStyle = ['#5d6b7a', '#8a5a4a', '#3f4a46', '#b59a6a', '#6b5a7a'][i % 5];
      g.fillRect(px - 6, py, 12, 26);
      g.fillStyle = '#d9b89a';
      g.beginPath();
      g.arc(px, py - 4, 6, 0, PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(60,50,40,0.35)';
    g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      g.beginPath();
      g.moveTo(x + i * 32, y);
      g.lineTo(x + i * 32, y + 256);
      g.moveTo(x, y + i * 32);
      g.lineTo(x + 256, y + i * 32);
      g.stroke();
    }
    g.fillStyle = '#7b5f42';
    g.fillRect(x + 128, y + 128, 32, 32);
  }
  // Ward four's wall: thin new paint, and forty pencil strokes under it.
  {
    const [x, y, w, h] = box('tally', '#e8e4da');
    const rnd = seededRandom(40);
    g.strokeStyle = 'rgba(90,92,100,0.55)';
    g.lineCap = 'round';
    for (let r = 0; r < 4; r++) for (let i = 0; i < 10; i++) {
      g.lineWidth = r === 3 && i === 9 ? 4 : 2.4;
      const sx = x + 60 + i * 40 + (rnd() - 0.5) * 6;
      const sy = y + 40 + r * 52;
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx + (rnd() - 0.5) * 6, sy + 34 + rnd() * 6);
      g.stroke();
    }
    g.fillStyle = 'rgba(232,228,218,0.45)';
    g.fillRect(x, y, w, h);
  }
  box('drawers', '#e9e2cf');
  {
    const [x, y] = CELL.drawers;
    g.fillStyle = '#2a2c30';
    g.font = `bold 22px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['A - D', 'E - H', 'I - L', 'M - P', 'Q - T', 'U - Z'].forEach((s, i) => g.fillText(s, x + 43 + (i % 3) * 85, y + 34 + Math.floor(i / 3) * 62));
  }
  box('four', '#3f5c52');
  g.fillStyle = '#efe6cf';
  g.font = `bold 200px Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('4', CELL.four[0] + 128, CELL.four[1] + 140);
  return toTexture(c);
}

// --- The building --------------------------------------------------------------------------------

export function buildHospital(kit, { io, tools: T } = {}) {
  const P = kit.part('hospital');
  kit.mat('hosp:brick', '#ffffff', { map: kit.keepTex(brickTexture()) });
  for (const k of ['checker', 'octo', 'green']) kit.mat(`hosp:${k}`, '#ffffff', { map: kit.keepTex(floorTexture(k)) });
  kit.mat('hosp:atlas', '#ffffff', { map: kit.keepTex(atlasTexture()), alphaTest: 0.5, side: THREE.DoubleSide });
  const frame = kit.frame;

  // A picture from the atlas, facing local +Z in the frame m.
  function pic(cell, w, h, x, y, z, m) {
    const [px, py, pw, ph] = CELL[cell];
    const g = new THREE.PlaneGeometry(w, h).translate(x, y, z);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (px + uv.getX(i) * pw) / 1024, 1 - (py + (1 - uv.getY(i)) * ph) / 1024);
    if (m) g.applyMatrix4(m);
    P.push('hosp:atlas', g);
  }
  // Brick: any geometry holedWall makes, with texture coordinates from where it is.
  const BRICK = {
    push(key, g) {
      const p = g.attributes.position;
      const n = g.attributes.normal;
      const uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(n.getX(i));
        const az = Math.abs(n.getZ(i));
        const u = Math.abs(n.getY(i)) > 0.5 ? p.getX(i) : ax > az ? p.getZ(i) : p.getX(i);
        const v = Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i);
        uv.setXY(i, u / 1.2, v / 0.6);
      }
      return P.push('hosp:brick', g);
    },
  };

  const holesOn = (ax, c, lo, hi) => OPENINGS.filter((o) => o.ax === ax && Math.abs(o.c - c) < 0.01 && o.b > lo + 0.01 && o.a < hi - 0.01);
  // Local x along a face in the frame (cx, cz, rot), for a world point.
  const along = (wx, wz, cx, cz, rot) => (wx - cx) * Math.cos(rot) - (wz - cz) * Math.sin(rot);

  // The rooms: painted faces (a dado below, another colour above, older colours where it peels),
  // floors, ceilings.
  const rect = {};
  for (const r of ROOMS) {
    const i = { x0: r.x0 + insetOf(r.x0), x1: r.x1 - insetOf(r.x1), z0: r.z0 + insetOf(r.z0), z1: r.z1 - insetOf(r.z1) };
    rect[r.id] = i;
    const sides = [
      { s: 'N', ax: 'x', c: lineOf(r.z0), cx: (i.x0 + i.x1) / 2, cz: i.z0, rot: 0, lo: i.x0, hi: i.x1 },
      { s: 'S', ax: 'x', c: lineOf(r.z1), cx: (i.x0 + i.x1) / 2, cz: i.z1, rot: PI, lo: i.x0, hi: i.x1 },
      { s: 'W', ax: 'z', c: lineOf(r.x0), cx: i.x0, cz: (i.z0 + i.z1) / 2, rot: PI / 2, lo: i.z0, hi: i.z1 },
      { s: 'E', ax: 'z', c: lineOf(r.x1), cx: i.x1, cz: (i.z0 + i.z1) / 2, rot: -PI / 2, lo: i.z0, hi: i.z1 },
    ];
    for (const f of sides) {
      const m = frame(f.cx, f.cz, f.rot);
      const len = f.hi - f.lo;
      const outside = [ZF, ZB, X0, X1].includes(f.s === 'N' ? r.z0 : f.s === 'S' ? r.z1 : f.s === 'W' ? r.x0 : r.x1);
      const holes = holesOn(f.ax, f.c, f.lo, f.hi).map((o) => {
        const p = f.ax === 'x' ? [along(o.a, f.cz, f.cx, f.cz, f.rot), along(o.b, f.cz, f.cx, f.cz, f.rot)] : [along(f.cx, o.a, f.cx, f.cz, f.rot), along(f.cx, o.b, f.cx, f.cz, f.rot)];
        return { x0: Math.max(-len / 2, Math.min(...p)), x1: Math.min(len / 2, Math.max(...p)), y0: o.y0, y1: Math.min(H, o.y1) };
      });
      const reveal = !outside && (f.s === 'S' || f.s === 'W') ? TI : 0;
      T.holedWall(P, m, { x0: -len / 2, x1: len / 2, y0: 0, y1: H, holes, kind: 'lit', colour: r.upper, split: { y: 1.25, below: r.dado, above: r.upper }, reveal, revealColour: '#d9d0bc' });
      // A dark rail where the two colours meet, and a skirting.
      const solidRuns = [];
      let from = -len / 2;
      for (const h of [...holes].filter((q) => q.y0 < 1.3).sort((a, b) => a.x0 - b.x0)) {
        if (h.x0 - from > 0.05) solidRuns.push([from, h.x0]);
        from = Math.max(from, h.x1);
      }
      if (len / 2 - from > 0.05) solidRuns.push([from, len / 2]);
      for (const [a, b] of solidRuns) {
        T.box(P, 'wood', T.tone(r.dado, 0.6), b - a, 0.05, 0.03, (a + b) / 2, 1.25, 0.015, m);
        T.box(P, 'wood', '#5a4636', b - a, 0.14, 0.025, (a + b) / 2, 0.07, 0.0125, m);
      }
      // Peeling: patches of the colours underneath.
      const rnd = seededRandom(r.id.length * 31 + f.s.charCodeAt(0));
      for (let k = 0; k < (r.peel.length ? 3 : 0); k++) {
        const pw = 0.25 + rnd() * 0.6;
        const ph = 0.15 + rnd() * 0.45;
        const px = -len / 2 + 0.4 + rnd() * (len - 0.8);
        const py = 1.5 + rnd() * 1.6;
        if (holes.some((q) => px + pw / 2 > q.x0 - 0.1 && px - pw / 2 < q.x1 + 0.1 && py - ph / 2 < q.y1 + 0.1)) continue;
        T.plane(P, 'lit', r.peel[k % r.peel.length], pw, ph, px, py, 0.004, m);
        T.plane(P, 'lit', r.peel[(k + 1) % r.peel.length], pw * 0.55, ph * 0.5, px + pw * 0.12, py - ph * 0.1, 0.007, m);
      }
    }
    // Floor and ceiling.
    if (typeof r.floor === 'string' && r.floor.startsWith('#')) T.flat(P, r.id.startsWith('ward') ? 'wood' : 'plain', r.floor, i.x0, i.x1, i.z0, i.z1, 0.012);
    else worldUV(P.flat(`hosp:${r.floor}`, i.x0, i.x1, i.z0, i.z1, 0.012), r.floor === 'checker' ? 1 : r.floor === 'octo' ? 0.9 : 1, r.floor === 'checker' ? 1 : r.floor === 'octo' ? 0.9 : 1, 'xz');
    T.put(P, 'lit', '#efe8d8', new THREE.PlaneGeometry(i.x1 - i.x0, i.z1 - i.z0).rotateX(PI / 2).translate((i.x0 + i.x1) / 2, H - 0.01, (i.z0 + i.z1) / 2));
    P.walk(i.x0, i.x1, i.z0, i.z1);
  }
  // Doorways: a threshold to walk on, a wooden frame round inside ones.
  for (const o of OPENINGS.filter((q) => q.door)) {
    const w = WALLS.find((q) => q.ax === o.ax && Math.abs(q.c - o.c) < 0.01);
    const t = w ? w.t : TI;
    if (o.ax === 'x') {
      T.flat(P, 'stone', '#b9b0a0', o.a, o.b, o.c - t / 2, o.c + t / 2, 0.014);
      P.walk(o.a, o.b, o.c - t / 2 - 0.4, o.c + t / 2 + 0.4);
    } else {
      T.flat(P, 'stone', '#b9b0a0', o.c - t / 2, o.c + t / 2, o.a, o.b, 0.014);
      P.walk(o.c - t / 2 - 0.4, o.c + t / 2 + 0.4, o.a, o.b);
    }
  }
  // Colliders: every wall, with the doorways left open.
  for (const w of WALLS) {
    const gaps = OPENINGS.filter((o) => o.door && o.ax === w.ax && Math.abs(o.c - w.c) < 0.01).sort((a, b) => a.a - b.a);
    let from = w.a;
    const run = (a, b) => {
      if (b - a < 0.01) return;
      // A centimetre past both faces, so that the faces are inside it.
      if (w.ax === 'x') P.solid(a, b, w.c - w.t / 2 - 0.01, w.c + w.t / 2 + 0.01);
      else P.solid(w.c - w.t / 2 - 0.01, w.c + w.t / 2 + 0.01, a, b);
    };
    for (const g of gaps) {
      run(from, g.a);
      from = g.b;
    }
    run(from, w.b);
  }
  // The ends of the walls either side of the wide opening into the corridor.
  for (const x of [-2, 2]) {
    T.box(P, 'lit', '#ddd2bc', TI, H, TI, x, H / 2, -142.5);
    P.solid(x - TI / 2, x + TI / 2, -142.5 - TI / 2, -142.5 + TI / 2);
  }

  // The outside: brick, deep reveals, windows; a stone plinth, a band between the floors, quoins.
  const faces = [
    { s: 'S', m: frame((X0 + X1) / 2, ZF, 0), len: X1 - X0, ax: 'x', c: FRONT, cx: (X0 + X1) / 2, cz: ZF, rot: 0 },
    { s: 'N', m: frame((X0 + X1) / 2, ZB, PI), len: X1 - X0, ax: 'x', c: BACK, cx: (X0 + X1) / 2, cz: ZB, rot: PI },
    { s: 'W', m: frame(X0, (ZF + ZB) / 2, -PI / 2), len: ZF - ZB, ax: 'z', c: WEST, cx: X0, cz: (ZF + ZB) / 2, rot: -PI / 2 },
    { s: 'E', m: frame(X1, (ZF + ZB) / 2, PI / 2), len: ZF - ZB, ax: 'z', c: EAST, cx: X1, cz: (ZF + ZB) / 2, rot: PI / 2 },
  ];
  for (const f of faces) {
    const loc = (a) => (f.ax === 'x' ? along(a, f.cz, f.cx, f.cz, f.rot) : along(f.cx, a, f.cx, f.cz, f.rot));
    const ground = holesOn(f.ax, f.c, -1e9, 1e9).map((o) => {
      const p = [loc(o.a), loc(o.b)];
      return { x0: Math.min(...p), x1: Math.max(...p), y0: o.y0, y1: o.y1, door: o.door };
    });
    const ups = UPPER.filter(([s]) => s === f.s).map(([, v]) => {
      const x = loc(v);
      return { x0: x - 0.55, x1: x + 0.55, y0: 4.7, y1: 6.3, up: true };
    });
    T.holedWall(BRICK, f.m, { x0: -f.len / 2, x1: f.len / 2, y0: 0, y1: TOP, holes: [...ground, ...ups], kind: 'brick', colour: '#ffffff', reveal: TE });
    // Stone: plinth, band, cornice, lintels and sills; quoins at the corners.
    const runs = [];
    let from = -f.len / 2;
    for (const h of ground.filter((q) => q.door).sort((a, b) => a.x0 - b.x0)) {
      runs.push([from, h.x0]);
      from = h.x1;
    }
    runs.push([from, f.len / 2]);
    for (const [a, b] of runs) if (b - a > 0.05) T.box(P, 'stone', '#b5ab98', b - a, 0.5, 0.06, (a + b) / 2, 0.25, 0.03, f.m);
    T.box(P, 'stone', '#cfc6b4', f.len + 0.04, 0.18, 0.1, 0, 3.85, 0.05, f.m);
    T.box(P, 'stone', '#cfc6b4', f.len + 0.1, 0.3, 0.18, 0, TOP - 0.15, 0.09, f.m);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) T.box(P, 'stone', '#d4cbb8', k % 2 ? 0.45 : 0.7, 0.32, 0.04, s * (f.len / 2 - (k % 2 ? 0.225 : 0.35)), 0.7 + k * 0.78, 0.02, f.m);
    for (const h of [...ground.filter((q) => !q.door), ...ups]) {
      const w = h.x1 - h.x0;
      const x = (h.x0 + h.x1) / 2;
      T.box(P, 'stone', '#d4cbb8', w + 0.3, 0.22, 0.06, x, h.y1 + 0.11, 0.03, f.m);
      T.box(P, 'stone', '#c9c0ad', w + 0.2, 0.08, 0.16, x, h.y0 - 0.04, 0.08, f.m);
      if (h.up) {
        const i = Math.round(x * 7 + f.s.charCodeAt(0));
        T.windowIn(P, f.m, x, (h.y0 + h.y1) / 2, w, h.y1 - h.y0, { frame: '#ded8c8', bars: 2, curtain: i % 3 === 0 ? '#9db09a' : null, dark: i % 3 !== 0, sill: null });
        if (i % 5 === 0) for (let b = 0; b < 4; b++) T.box(P, 'wood', '#8a7a62', w + 0.1, 0.16, 0.03, x, h.y0 + 0.25 + b * 0.38, 0.02, f.m);
      }
    }
  }
  // Frames of the windows you can see through (ground floor), in the middle of the wall.
  function frameWin(m, x, y, w, h, colour, bars, t) {
    const f = 0.07;
    for (const s of [-1, 1]) T.box(P, 'wood', colour, f, h, 0.06, x + s * (w / 2 - f / 2), y, -t / 2, m);
    for (const s of [-1, 1]) T.box(P, 'wood', colour, w, f, 0.06, x, y + s * (h / 2 - f / 2), -t / 2, m);
    for (let i = 1; i <= bars; i++) T.box(P, 'wood', colour, 0.04, h, 0.04, x - w / 2 + (w * i) / (bars + 1), y, -t / 2, m);
    if (h > 1.2) T.box(P, 'wood', colour, w, 0.04, 0.04, x, y + h * 0.18, -t / 2, m);
  }
  for (const f of faces) {
    for (const o of holesOn(f.ax, f.c, -1e9, 1e9).filter((q) => !q.door)) {
      if (f.s === 'N') continue; // the eight have frames of their own
      const p = f.ax === 'x' ? [along(o.a, f.cz, f.cx, f.cz, f.rot), along(o.b, f.cz, f.cx, f.cz, f.rot)] : [along(f.cx, o.a, f.cx, f.cz, f.rot), along(f.cx, o.b, f.cx, f.cz, f.rot)];
      frameWin(f.m, (p[0] + p[1]) / 2, (o.y0 + o.y1) / 2, Math.abs(p[1] - p[0]), o.y1 - o.y0, '#e9e3d3', 1, TE);
    }
  }
  // The eight windows.
  const mBack = frame((X0 + X1) / 2, ZB, PI);
  const bx = (x) => along(x, ZB, (X0 + X1) / 2, ZB, PI);
  const mIn = frame(0, ZB + TE, 0); // the corridor's side of the back wall, facing in
  EIGHT.forEach(([x, w, h, y, colour, bars], i) => {
    if (i === 6) {
      // Bricked up: a patch of newer brick outside, a painted window inside.
      T.box(P, 'brick', '#8e5a46', w + 0.1, h + 0.1, 0.02, bx(x), y, 0.012, mBack);
      T.plane(P, 'lit', '#9cc3da', w, h, x, y, 0.012, mIn);
      T.plane(P, 'lit', '#e7c75a', 0.3, 0.3, x + 0.3, y + 0.45, 0.016, mIn);
      T.plane(P, 'lit', '#7fa36a', w, 0.35, x, y - h / 2 + 0.175, 0.016, mIn);
      T.plane(P, 'lit', '#3a3a3a', 0.08, 0.03, x - 0.25, y + 0.3, 0.018, mIn);
      for (const s of [-1, 1]) T.box(P, 'wood', colour, 0.08, h, 0.03, x + s * (w / 2 - 0.04), y, 0.03, mIn);
      for (const s of [-1, 1]) T.box(P, 'wood', colour, w, 0.08, 0.03, x, y + s * (h / 2 - 0.04), 0.03, mIn);
      T.box(P, 'wood', colour, 0.04, h, 0.03, x, y, 0.03, mIn);
      return;
    }
    if (i === 7) {
      for (const xx of [6.55, 7.45]) frameWin(mBack, bx(xx), 1.6, 0.6, 0.6, colour, 0, TE);
    } else frameWin(mBack, bx(x), y, w, h, colour, bars, TE);
    if (i === 4) T.plane(P, 'glow', '#e8c14f', w - 0.1, h - 0.1, bx(x), y, -TE / 2 + 0.01, mBack);
    if (i === 5) {
      const fan = new THREE.CircleGeometry(w / 2, 12, 0, PI).translate(x, y + h / 2 + 0.06, 0.01);
      T.put(P, 'glow', '#d8e8f0', fan, mIn);
      T.put(P, 'glow', '#d8e8f0', new THREE.CircleGeometry(w / 2, 12, 0, PI).translate(bx(x), y + h / 2 + 0.06, 0.01), mBack);
    }
    // A sill inside, and on it something.
    T.box(P, 'wood', colour, (i === 7 ? 1.6 : w) + 0.16, 0.05, 0.22, x, y - h / 2 - 0.025, 0.08, mIn);
  });
  // On the sills: a geranium, three shells, a horse, a cup. The window seat.
  T.rod(P, 'plain', '#a0583a', 0.08, 0.14, -17.5, 0.8 + 0.07, ZB + TE + 0.08);
  T.put(P, 'leaf', '#5f8251', new THREE.IcosahedronGeometry(0.13, 0).translate(-17.5, 1.05, ZB + TE + 0.08));
  T.put(P, 'leaf', '#c83a3a', new THREE.IcosahedronGeometry(0.05, 0).translate(-17.45, 1.15, ZB + TE + 0.12));
  for (const [dx, r] of [[-0.3, 0.035], [0, 0.05], [0.3, 0.035]]) T.put(P, 'plain', '#efe2d2', new THREE.SphereGeometry(r, 6, 4).scale(1, 0.6, 1).translate(-14 + dx, 1.1, ZB + TE + 0.09));
  T.box(P, 'wood', '#b07a48', 0.22, 0.12, 0.06, 0, 0.85, ZB + TE + 0.09);
  T.box(P, 'wood', '#b07a48', 0.06, 0.1, 0.05, 0.1, 0.95, ZB + TE + 0.09);
  T.rod(P, 'plain', '#f0ece0', 0.04, 0.08, 7, 1.34, ZB + TE + 0.09);
  T.box(P, 'wood', '#8a3a2c', 1.6, 0.45, 0.42, -7, 0.225, ZB + TE + 0.21);
  T.box(P, 'cloth', '#b5654a', 1.5, 0.08, 0.36, -7, 0.49, ZB + TE + 0.21);
  P.solid(-7.8, -6.2, ZB + TE, ZB + TE + 0.42);

  // The front: a porch on two columns, the door leaves standing open, a clock that has stopped.
  T.box(P, 'stone', '#cfc6b4', 4.4, 0.22, 1.6, 0, 3.05, ZF + 0.8);
  T.box(P, 'stone', '#b9b0a0', 4.6, 0.12, 1.7, 0, 3.2, ZF + 0.85);
  for (const s of [-1, 1]) {
    T.rod(P, 'stone', '#ddd5c4', 0.14, 2.95, s * 1.6, 1.475, ZF + 1.3, null, 10);
    T.box(P, 'stone', '#cfc6b4', 0.36, 0.18, 0.36, s * 1.6, 0.09, ZF + 1.3);
    P.solid(s * 1.6 - 0.18, s * 1.6 + 0.18, ZF + 1.12, ZF + 1.48);
    // A door leaf, open against the wall inside.
    T.box(P, 'wood', '#2f5d50', 0.88, 2.6, 0.05, s * 1.36, 1.32, ZF - TE - 0.03);
  }
  T.flat(P, 'stone', '#c2b8a6', -2.3, 2.3, ZF, ZF + 1.7, 0.016);
  pic('clock', 1.0, 1.0, 0, 4.6, ZF + 0.045);
  T.put(P, 'stone', '#cfc6b4', new THREE.CylinderGeometry(0.58, 0.58, 0.06, 16).rotateX(PI / 2).translate(0, 4.6, ZF + 0.01));
  pic('plate', 0.62, 0.31, -1.55, 1.6, ZF + 0.015);
  // The roof: slate, two chimneys.
  const mRoof = frame((X0 + X1) / 2, ZF, 0);
  T.roof(P, mRoof, { w: X1 - X0, d: ZF - ZB, h: TOP, kind: 'gable', colour: '#5d6166', rise: 3.4, gable: '#8e5442', gableKind: 'brick', trim: '#cfc6b4' });
  T.chimney(P, mRoof, { x: -12, z: -8, y: TOP, h: 4.4, colour: '#8e5442' });
  T.chimney(P, mRoof, { x: 9, z: -8, y: TOP, h: 4.4, colour: '#8e5442' });
  (kit.rooms || (kit.rooms = [])).push({ minX: X0, maxX: X1, minZ: ZB, maxZ: ZF });

  // --- Inside ------------------------------------------------------------------------------------
  // The hall: reception desk with a bell and the visitors' book, chairs for waiting, a dead palm.
  const mDesk = frame(2.4, -134.6, 0);
  T.counter(P, mDesk, -0.9, 0.9, 0, { d: 0.6, h: 1.0, colour: '#6b4a32', top: '#3d2c22' });
  T.rod(P, 'metal', '#c9a646', 0.06, 0.05, 1.9, 1.03, -134.85, null, 10, 0.03);
  T.box(P, 'plain', '#3b4a3a', 0.36, 0.05, 0.26, 2.8, 1.03, -134.85);
  T.box(P, 'plain', '#efe8d6', 0.34, 0.01, 0.24, 2.8, 1.06, -134.85);
  T.shelf(P, frame(2.4, -136.9, 0), -1.1, 1.1, 0, { h: 1.8, rows: 5, d: 0.28, colour: '#6b4a32', goods: ['#efe8d6', '#d9cfb4', '#c9b99a'], kind: 'boxes', seed: 3 });
  for (const x of [-5.1, -4.5, -3.9]) T.chair(P, null, x, -136.5, { colour: '#7b5a3c', turn: 0 });
  T.planter(P, null, 3.3, -130.9, { w: 0.5, d: 0.5, h: 0.45, colour: '#9a6a4a', colours: ['#8a7a4a'], n: 8 });
  T.rod(P, 'wood', '#6b4a32', 0.03, 1.8, -5.5, 0.9, -131.0);
  T.box(P, 'cloth', '#4f5a5a', 0.3, 0.9, 0.12, -5.5, 1.3, -130.9);
  P.solid(-5.65, -5.35, -131.05, -130.84);
  // The day room: piano, jigsaw, armchairs, a sheet of what happens on which day.
  const mPiano = frame(-8.5, -137 + TI / 2, 0);
  T.box(P, 'wood', '#3b2a22', 1.5, 1.25, 0.6, 0, 0.625, 0.3, mPiano);
  T.box(P, 'plain', '#efe8d6', 1.36, 0.04, 0.16, 0, 0.78, 0.66, mPiano);
  for (let k = 0; k < 20; k++) T.box(P, 'plain', '#1d1b1a', 0.025, 0.045, 0.08, -0.62 + k * 0.066, 0.8, 0.63, mPiano);
  T.box(P, 'wood', '#3b2a22', 1.5, 0.06, 0.24, 0, 0.74, 0.62, mPiano);
  T.box(P, 'plain', '#efe8d6', 0.22, 0.28, 0.01, -0.3, 1.05, 0.605, mPiano);
  P.solid(-9.25, -7.75, -136.9, -136.16);
  T.stool(P, null, -8.5, -135.6, { colour: '#3b2a22' });
  T.table(P, null, -11.6, -135.6, { w: 1.2, d: 0.7, colour: '#9b7a54' });
  pic('jigsaw', 0.5, 0.5, 0, 0, 0, new THREE.Matrix4().makeRotationX(-PI / 2).setPosition(-11.6, 0.778, -135.6));
  T.chair(P, null, -11.6, -134.85, { colour: '#a67f55', turn: PI });
  T.chair(P, null, -10.75, -135.6, { colour: '#8f6f4f', turn: -PI / 2 });
  for (const [x, c] of [[-17, '#7a5a7a'], [-13.4, '#5f7a6a']]) {
    T.box(P, 'cloth', c, 0.85, 0.42, 0.8, x, 0.21, -131.1);
    T.box(P, 'cloth', c, 0.85, 0.6, 0.18, x, 0.72, -130.79);
    for (const s of [-1, 1]) T.box(P, 'cloth', T.tone(c, 0.85), 0.14, 0.3, 0.8, x + s * 0.36, 0.57, -131.1);
    P.solid(x - 0.43, x + 0.43, -131.5, -130.7);
  }
  T.flat(P, 'cloth', '#7c3f3a', -16, -12, -134.8, -132.2, 0.016);
  pic('activities', 0.5, 0.75, 2, 1.6, 0.012, frame(X0 + TE, -133.5, PI / 2));
  // The records room: shelves of boxes, a card cabinet with one drawer out.
  T.shelf(P, frame(5.25, -137 + TI / 2, 0), -1.05, 1.05, 0, { h: 2.2, rows: 5, colour: '#8a6a47', goods: ['#c9b99a', '#b9a888', '#d9cfb4'], kind: 'boxes', seed: 5 });
  T.shelf(P, frame(9 - TI / 2, -135.3, -PI / 2), -1.4, 1.4, 0, { h: 2.2, rows: 5, colour: '#8a6a47', goods: ['#2f5a3a', '#3a4f6a', '#6a3a2f'], kind: 'books', seed: 7 });
  const mCab = frame(4 + TI / 2, -131.3, PI / 2);
  T.box(P, 'wood', '#6b5a44', 1.2, 1.3, 0.5, 0, 0.65, 0.25, mCab);
  for (let k = 0; k < 6; k++) T.box(P, 'wood', '#7d6a52', 0.36, 0.5, 0.02, -0.4 + (k % 3) * 0.4, 1.0 - Math.floor(k / 3) * 0.6, 0.51, mCab);
  T.box(P, 'wood', '#7d6a52', 0.36, 0.22, 0.4, -0.4, 0.62, 0.7, mCab);
  pic('drawers', 1.15, 0.6, 0, 0.75, 0.525, mCab);
  P.solid(4.1, 4.6, -131.9, -130.7);
  P.solid(4.6, 4.92, -131.1, -130.7);
  T.table(P, null, 7.6, -131.2, { w: 1.0, d: 0.6, colour: '#6b5a44' });
  T.rod(P, 'metal', '#2f5a3a', 0.09, 0.08, 7.9, 0.82, -131.3, null, 8, 0.02);
  // The caretaker's room: tea, a radio, a board of keys.
  T.table(P, null, 11.8, -135.9, { w: 1.1, d: 0.6, colour: '#8a6a47' });
  T.chair(P, null, 11.8, -135.15, { colour: '#6b4a32', turn: PI });
  T.rod(P, 'metal', '#b8b8b0', 0.09, 0.2, 11.5, 0.86, -135.95, null, 10);
  T.box(P, 'plain', '#5a3a2a', 0.3, 0.18, 0.14, 12.15, 0.85, -136.0);
  T.rod(P, 'plain', '#efe8d6', 0.04, 0.09, 11.8, 0.81, -135.75, null, 8);
  T.rod(P, 'plain', '#c9a0a0', 0.04, 0.09, 11.95, 0.81, -135.75, null, 8);
  T.board(P, frame(10.3, -137 + TI / 2, 0), 0, 0, { w: 0.9, h: 0.6, y: 1.6, legs: false, colour: '#5a4636', cork: '#8a6a47' });
  for (let k = 0; k < 12; k++) if (k !== 7) T.box(P, 'metal', '#c9a646', 0.03, 0.08, 0.01, 9.95 + (k % 6) * 0.13, 1.72 - Math.floor(k / 6) * 0.24, -137 + TI / 2 + 0.03);
  T.box(P, 'cloth', '#4f5a4a', 0.14, 0.95, 0.45, X1 - TE - 0.08, 1.35, -131.4);
  P.solid(X1 - TE - 0.15, X1 - TE, -131.62, -131.18);
  T.rod(P, 'plain', '#3a5a7a', 0.15, 0.3, 13.3, 0.15, -136.4);
  P.solid(13.15, 13.45, -136.55, -136.25);
  T.bar(P, 'wood', '#b8a17c', 0.015, [13.3, 0.2, -136.4], [13.55, 1.5, -136.6]);

  // Iron beds. m: head at local -Z, foot at +Z.
  function bed(x, z, rot, { made = true, bare = false, sheet = '#f2efe6', blanket = '#c9c2b0' } = {}) {
    const m = frame(x, z, rot);
    for (const sx of [-0.44, 0.44]) for (const sz of [-0.95, 0.95]) T.box(P, 'metal', '#e1ddd2', 0.04, sz < 0 ? 1.1 : 0.8, 0.04, sx, sz < 0 ? 0.55 : 0.4, sz, m);
    for (const [sz, top] of [[-0.95, 1.08], [0.95, 0.78]]) {
      T.box(P, 'metal', '#e1ddd2', 0.92, 0.04, 0.04, 0, top, sz, m);
      for (let k = 1; k < 6; k++) T.box(P, 'metal', '#e1ddd2', 0.02, top - 0.45, 0.02, -0.44 + k * 0.147, 0.45 + (top - 0.45) / 2, sz, m);
    }
    T.box(P, 'metal', '#b9b5aa', 0.9, 0.04, 1.9, 0, 0.42, 0, m);
    if (bare) {
      T.box(P, 'cloth', '#c4b9a0', 0.84, 0.12, 0.6, 0, 0.5, 0.6, m);
      T.box(P, 'cloth', '#c4b9a0', 0.84, 0.3, 0.34, 0, 0.6, -0.5, m);
    } else {
      T.box(P, 'cloth', sheet, 0.86, 0.16, 1.86, 0, 0.52, 0, m);
      if (made) T.box(P, 'cloth', blanket, 0.9, 0.06, 1.3, 0, 0.62, 0.25, m);
      T.box(P, 'cloth', '#f6f3ea', 0.6, 0.1, 0.32, 0, 0.64, -0.72, m);
    }
    T.solid(P, m, -0.46, 0.46, -0.97, 0.97);
  }
  bed(-18.7, -138.2, PI / 2); // head to the west wall
  bed(-18.7, -141.2, PI / 2, { blanket: '#9db8b0' });
  bed(-12.1, -138.0, -PI / 2, { blanket: '#c9b48a' });
  bed(-12.1, -141.6, -PI / 2, { made: false });
  bed(-9.5, -138.1, PI, { blanket: '#b7a6c6' });
  bed(-4.0, -138.1, PI, { blanket: '#c9c2b0' });
  bed(3.1, -138.2, PI / 2, { bare: true });
  bed(3.1, -141.3, PI / 2, { bare: true });
  // In ward two, green curtains drawn round one bed.
  {
    const x0 = -10.0;
    const x1 = -9.0;
    const z0 = -139.17;
    const z1 = -137.1;
    for (const [a, b, c] of [[z0, z1, x0], [z0, z1, x1]]) T.box(P, 'cloth', '#5f7f5a', 0.03, 2.1, b - a, c, 1.2, (a + b) / 2);
    T.box(P, 'cloth', '#5f7f5a', x1 - x0, 2.1, 0.03, (x0 + x1) / 2, 1.2, z0);
    T.box(P, 'metal', '#9a9a94', x1 - x0 + 0.04, 0.03, z1 - z0, (x0 + x1) / 2, 2.27, (z0 + z1) / 2);
    P.solid(x0 - 0.02, x1 + 0.02, z0 - 0.02, z1);
  }
  // Bedside lockers.
  for (const [x, z] of [[-19.45, -139.45], [-5.0, -137.33]]) {
    T.box(P, 'metal', '#c9c4b5', 0.42, 0.8, 0.42, x, 0.4, z);
    P.solid(x - 0.21, x + 0.21, z - 0.21, z + 0.21);
  }
  // Ward three: a trolley.
  T.box(P, 'metal', '#c9c9c4', 0.6, 0.04, 1.0, 8.2, 0.85, -141.5);
  T.box(P, 'metal', '#c9c9c4', 0.6, 0.04, 1.0, 8.2, 0.35, -141.5);
  for (const sx of [-0.27, 0.27]) for (const sz of [-0.47, 0.47]) T.box(P, 'metal', '#9a9a94', 0.03, 0.85, 0.03, 8.2 + sx, 0.425, -141.5 + sz);
  P.solid(7.9, 8.5, -142.0, -141.0);
  // The stairs: up to wards five and six, closed with a chain.
  for (let k = 0; k < 12; k++) T.box(P, 'wood', k % 2 ? '#7a5a3c' : '#84623f', 1.0, 0.18 * (k + 1), 0.3, 1.4, 0.09 * (k + 1), -138.15 - k * 0.3);
  T.box(P, 'wood', '#84623f', 1.0, 2.16, 0.9, 1.4, 1.08, -142.0);
  T.box(P, 'wood', '#5a4636', 0.05, 0.05, 4.4, 0.88, 1.0, -140.1);
  P.solid(0.88, 1.9, -142.4, -137.9);
  for (const x of [0.9, 1.88]) T.rod(P, 'metal', '#4b5054', 0.025, 0.9, x, 0.45, -137.85);
  P.solid(0.86, 1.92, -137.9, -137.8);
  for (let k = 0; k < 7; k++) T.box(P, 'metal', '#8a8a84', 0.13, 0.03, 0.03, 0.98 + k * 0.13, 0.82 - Math.sin((k / 6) * PI) * 0.12, -137.85);
  pic('stairs', 0.5, 0.125, 1.39, 0.6, -137.83);
  // The corridor: a plaque, a trolley of nothing.
  pic('plaque', 0.5, 0.25, 0, 1.55, 0, frame(2.8, -142.5 - TI / 2 - 0.012, PI));
  T.box(P, 'metal', '#b9c0bf', 0.5, 0.7, 0.9, -12.7, 0.45, -143.05);
  P.solid(-12.95, -12.45, -143.5, -142.6);
  // Ward four: one bed, made; a chair facing the wall; forty strokes; a bare bulb, always on.
  bed(12.2, -138.1, PI, { blanket: '#d9d4c6' });
  T.chair(P, null, 13.0, -141.4, { colour: '#7b5a3c', turn: PI / 2 });
  pic('tally', 1.3, 0.65, 0, 1.5, 0.012, frame(X1 - TE, -141.4, -PI / 2));
  pic('four', 0.3, 0.3, 0, 2.65, 0, frame(9 - TI / 2 - 0.012, -144.1, -PI / 2));
  // Beside the bed: a locker, a glass of water on it, a pair of slippers side by side.
  T.box(P, 'metal', '#d9d4c6', 0.42, 0.8, 0.42, 11.2, 0.4, -137.35);
  P.solid(10.99, 11.41, -137.56, -137.12);
  T.rod(P, 'plain', '#cfe0e6', 0.035, 0.11, 11.2, 0.86, -137.3, null, 8);
  for (const dx of [-0.07, 0.07]) T.box(P, 'cloth', '#cdbfa8', 0.1, 0.05, 0.25, 12.2 + dx - 0.6, 0.025, -139.4);
  T.box(P, 'metal', '#e1ddd2', 0.9, 0.55, 0.08, 12.0, 0.45, -145.6);
  P.solid(11.55, 12.45, -145.7, -145.56);
  T.bar(P, 'metal', '#2a2a2a', 0.008, [11.4, H, -141], [11.4, 3.0, -141]);
  T.put(P, 'glow', '#fff1c8', new THREE.SphereGeometry(0.07, 8, 6).translate(11.4, 2.95, -141));
  for (const z of [-139.5, -143.3]) {
    T.plane(P, 'glow', '#efdcae', 1.0, 1.6, 0, 1.85, 0.05, frame(X1 - TE, z, -PI / 2));
    T.plane(P, 'glow', '#efdcae', 1.0, 1.6, 0, 1.85, -0.07, frame(X1 - TE, z, PI / 2));
  }

  // --- The garden ----------------------------------------------------------------------------------
  T.flat(P, 'grass', '#7d9662', LOT.x0, 15, RAIL, ZF, 0.006);
  T.flat(P, 'grass', '#768f5c', LOT.x0, X0, ZB - 7.5, ZF, 0.006);
  T.flat(P, 'grass', '#71895a', X0, 15, LOT.zN, ZB, 0.006);
  T.flat(P, 'grass', '#7a915e', 15, LOT.x1, LOT.zN, -140, 0.006);
  T.flat(P, 'plain', '#6d6f71', 15, LOT.x1, -140, LOT.zS, 0.008);
  T.flat(P, 'plain', '#6d6f71', X1, 15, ZB, ZF, 0.008);
  T.flat(P, 'stone', '#c9c3b6', LOT.x0, 15, LOT.zS, RAIL, 0.008);
  // Paths: gravel to the door, round the fountain, along the front, round to the back.
  const G = '#b9ab90';
  T.flat(P, 'dirt', G, -1.2, 1.2, RAIL, ZF, 0.01);
  T.flat(P, 'dirt', G, -2.6, 2.6, -126.6, -121.4, 0.011);
  T.flat(P, 'dirt', G, -19.5, 13.5, -129.95, -128.9, 0.011);
  T.flat(P, 'dirt', G, -24.0, -22.6, -153.0, -128.9, 0.011);
  T.flat(P, 'dirt', G, -24.0, -19.0, -129.95, -128.9, 0.012);
  T.flat(P, 'dirt', G, -12.2, -2.6, -124.4, -123.6, 0.011);
  T.flat(P, 'dirt', G, -24.0, 14.0, -148.6, -147.5, 0.011);
  // The fountain: a square basin, dry, a stone fish with its mouth open.
  {
    const fx = 0;
    const fz = -124;
    for (const [w, d, x, z] of [[2.6, 0.2, 0, -1.2], [2.6, 0.2, 0, 1.2], [0.2, 2.2, -1.2, 0], [0.2, 2.2, 1.2, 0]]) T.box(P, 'stone', '#c9c0ad', w, 0.55, d, fx + x, 0.275, fz + z);
    for (const [w, d, x, z] of [[2.7, 0.28, 0, -1.2], [2.7, 0.28, 0, 1.2], [0.28, 2.2, -1.2, 0], [0.28, 2.2, 1.2, 0]]) T.box(P, 'stone', '#d6cdb9', w, 0.06, d, fx + x, 0.58, fz + z);
    T.flat(P, 'dirt', '#7d6a4f', fx - 1.1, fx + 1.1, fz - 1.1, fz + 1.1, 0.06);
    T.rod(P, 'stone', '#c9c0ad', 0.2, 1.1, fx, 0.55, fz, null, 10, 0.26);
    T.rod(P, 'stone', '#d6cdb9', 0.6, 0.14, fx, 1.12, fz, null, 14, 0.4);
    T.put(P, 'stone', '#a9a090', new THREE.ConeGeometry(0.14, 0.45, 6).rotateX(-0.9).translate(fx, 1.45, fz + 0.05));
    const rnd = seededRandom(9);
    for (let k = 0; k < 14; k++) T.flat(P, 'leaf', ['#a8743a', '#8a6a2f', '#b98a4a'][k % 3], fx - 1 + rnd() * 1.9, fx - 0.88 + rnd() * 1.9, fz - 1 + rnd() * 1.9, fz - 0.9 + rnd() * 1.9, 0.07 + k * 0.001);
    P.solid(fx - 1.34, fx + 1.34, fz - 1.34, fz + 1.34);
  }
  // Roses that have got out, hedges gone shaggy, tall grass, trees.
  const rose = (x, z, r, seed) => {
    T.put(P, 'leaf', seed % 2 ? '#4f6e44' : '#56744a', new THREE.IcosahedronGeometry(r, 1).scale(1, 0.8, 1).translate(x, r * 0.72, z));
    // Round, so three rectangles: a square and a cross.
    P.solid(x - r * 0.7, x + r * 0.7, z - r * 0.7, z + r * 0.7);
    P.solid(x - r * 0.94, x + r * 0.94, z - r * 0.42, z + r * 0.42);
    P.solid(x - r * 0.42, x + r * 0.42, z - r * 0.94, z + r * 0.94);
    const rnd = seededRandom(seed * 7 + 3);
    for (let k = 0; k < 16; k++) {
      const a = rnd() * PI * 2;
      const y = r * (0.5 + rnd() * 0.85);
      const out = 0.62 + rnd() * 0.24;
      T.put(P, 'leaf', ['#b3263a', '#d84c6b', '#e8a0b0', '#c23a4a', '#f0e6e0'][k % 5], new THREE.IcosahedronGeometry(0.08 + rnd() * 0.04, 0).translate(x + Math.cos(a) * r * out, y, z + Math.sin(a) * r * out * 0.92));
    }
  };
  [[-17, -128, 0.7], [-14.5, -128.1, 0.55], [-9.5, -128, 0.75], [-5, -128.1, 0.6], [5.5, -128, 0.7], [9.2, -128.1, 0.6], [12.3, -127.9, 0.55], [3.6, -126.9, 0.7], [-6.8, -125.8, 0.5], [-25.2, -132, 0.6], [-25.6, -141, 0.7]].forEach(([x, z, r], k) => rose(x, z, r, k + 1));
  T.tufts(P, LOT.x0 + 0.5, 14.5, RAIL - 0.5, ZF + 0.5, { n: 140, h: 0.19, colour: '#6f8f5e', seed: 2 });
  T.tufts(P, X0, 14.5, LOT.zN + 0.6, ZB - 0.4, { n: 120, h: 0.19, colour: '#728f58', seed: 4 });
  T.tufts(P, LOT.x0 + 0.4, X0 - 0.4, LOT.zN + 0.5, ZF, { n: 60, h: 0.19, seed: 6 });
  T.flowers(P, -26, -13, -126, -119.5, { n: 30, colours: ['#e8c547', '#f0ece0', '#8f6fb0'], h: 0.1, seed: 3 });
  T.flowers(P, -16, 12, -152.5, -149.5, { n: 26, colours: ['#e8c547', '#d7607a'], h: 0.1, seed: 8 });
  T.tree(P, -23.5, -122.5, { kind: 'round', h: 7.5, seed: 3 });
  T.tree(P, 9.5, -121.8, { kind: 'bare', h: 6.2, seed: 5 });
  T.tree(P, -25, -150, { kind: 'birch', h: 9, seed: 2 });
  T.tree(P, -9, -151, { kind: 'round', h: 6.5, seed: 7 });
  T.tree(P, 4, -151.2, { kind: 'pollard', h: 6, seed: 9 });
  T.tree(P, 24.5, -150.5, { kind: 'birch', h: 7, seed: 4 });
  // Benches: one by the path, one facing the back wall for no reason anybody remembers.
  function seat(x, z, rot) {
    const m = frame(x, z, rot);
    T.box(P, 'wood', '#8a6a47', 1.7, 0.05, 0.42, 0, 0.45, 0, m);
    T.box(P, 'wood', '#8a6a47', 1.7, 0.36, 0.04, 0, 0.76, -0.2, m);
    for (const s of [-0.75, 0.75]) T.box(P, 'metal', '#2e3a33', 0.06, 0.45, 0.44, s, 0.225, 0, m);
    T.solid(P, m, -0.85, 0.85, -0.23, 0.23);
  }
  seat(-8, -121.2, PI);
  seat(-6, -151.6, 0);
  // Railings all round, a gate with a fallen letter, a back gate onto Upper Road.
  const R = { kind: 'rail', h: 1.7, colour: '#2e3a33', gap: 0.2 };
  T.fence(P, LOT.x0 + 0.2, RAIL, -1.85 - 0.26, RAIL, R);
  T.fence(P, 1.85 + 0.26, RAIL, 15, RAIL, R);
  T.fence(P, LOT.x0 + 0.2, RAIL, LOT.x0 + 0.2, LOT.zN + 0.2, R);
  T.fence(P, LOT.x0 + 0.2, LOT.zN + 0.2, -24, LOT.zN + 0.2, R);
  T.fence(P, -22.4, LOT.zN + 0.2, LOT.x1 - 0.2, LOT.zN + 0.2, R);
  T.fence(P, LOT.x1 - 0.2, RAIL, LOT.x1 - 0.2, LOT.zN + 0.2, R);
  T.wall(P, 15, RAIL, 15, ZF, { h: 0.9, t: 0.3, colour: '#9a5a44' });
  for (const s of [-1, 1]) {
    T.box(P, 'brick', '#94503e', 0.52, 2.3, 0.52, s * 1.85, 1.15, RAIL);
    T.box(P, 'stone', '#cfc6b4', 0.62, 0.12, 0.62, s * 1.85, 2.36, RAIL);
    P.solid(s * 1.85 - 0.26, s * 1.85 + 0.26, RAIL - 0.26, RAIL + 0.26);
  }
  // One leaf open against the railings, one hanging off a hinge.
  for (const [x, tilt] of [[-1.62, 0], [1.62, 0.06]]) {
    const m = frame(x, RAIL - 0.85, PI / 2).multiply(new THREE.Matrix4().makeRotationZ(tilt));
    T.box(P, 'metal', '#2e3a33', 1.6, 0.05, 0.04, 0, 1.5, 0, m);
    T.box(P, 'metal', '#2e3a33', 1.6, 0.05, 0.04, 0, 0.2, 0, m);
    for (let k = 0; k < 9; k++) T.box(P, 'metal', '#2e3a33', 0.025, 1.4, 0.025, -0.75 + k * 0.19, 0.85, 0, m);
    P.solid(x - 0.03, x + 0.03, RAIL - 1.65, RAIL - 0.05);
  }
  pic('arch', 3.4, 0.42, 0, 2.75, RAIL);
  T.bar(P, 'metal', '#23292a', 0.02, [-1.75, 2.42, RAIL], [1.75, 2.42, RAIL]);
  T.put(P, 'metal', '#23292a', new THREE.TorusGeometry(0.17, 0.03, 4, 12).rotateX(-PI / 2).translate(-2.4, 0.04, RAIL - 0.6));
  pic('gate', 0.5, 0.25, -1.85, 1.5, RAIL + 0.265);
  // The back gate, standing open.
  T.box(P, 'metal', '#2e3a33', 0.04, 1.5, 1.5, -24.0, 0.85, LOT.zN + 0.95);
  P.solid(-24.04, -23.96, LOT.zN + 0.2, LOT.zN + 1.7);

  // --- The car park -----------------------------------------------------------------------------
  const bays = T.bays(P, { x: 24.6, z: -138.6, yaw: -PI / 2, n: 6, w: 2.4, l: 4.4 });
  // An old ambulance on bricks, its back doors open.
  {
    const ax = 19.6;
    const az0 = -150.6;
    const az1 = -145.1;
    T.slab(P, 'plaster', '#e6e2d6', ax - 1.1, ax + 1.1, 0.45, 2.6, az0 + 1.4, az1);
    T.slab(P, 'plaster', '#e6e2d6', ax - 1.05, ax + 1.05, 0.45, 2.0, az0, az0 + 1.4);
    T.slab(P, 'glass', '#46525d', ax - 0.95, ax + 0.95, 1.3, 1.9, az0 - 0.01, az0 + 0.3);
    T.box(P, 'plain', '#b8493a', 2.22, 0.22, 4.12, ax, 1.4, (az0 + 1.4 + az1) / 2);
    T.box(P, 'dark', '#101215', 1.9, 2.0, 0.02, ax, 1.5, az1 + 0.005);
    for (const s of [-1, 1]) {
      T.box(P, 'plaster', '#e6e2d6', 0.05, 2.0, 0.95, ax + s * 1.08, 1.5, az1 + 0.48);
      for (const z of [az0 + 0.9, az1 - 0.9]) T.box(P, 'brick', '#94503e', 0.3, 0.45, 0.3, ax + s * 0.8, 0.225, z);
    }
    P.solid(ax - 1.1, ax + 1.1, az0, az1);
    for (const s of [-1, 1]) P.solid(ax + s * 1.08 - 0.03, ax + s * 1.08 + 0.03, az1, az1 + 0.95);
  }

  // Where the player can be: round the building, the forecourt and its pavement, the back gate.
  P.walk(LOT.x0, LOT.x1, LOT.zS + 1, ZF);
  P.walk(LOT.x0 - 1, LOT.x1 + 1, RAIL, LOT.zS + 1);
  P.walk(LOT.x0, X0, LOT.zN, ZF);
  P.walk(X1, LOT.x1, LOT.zN, ZF);
  P.walk(LOT.x0, LOT.x1, LOT.zN, ZB);
  P.walk(-24, -22.4, LOT.zN - 1, LOT.zN + 0.3);
  P.walk(15, LOT.x1 + 1, -140, LOT.zS);

  P.finish();

  // --- Things that move: the wheelchair, the door of ward four ---------------------------------
  const C = kit.part('hospitalChair');
  for (const s of [-1, 1]) {
    T.put(C, 'metal', '#3a3c3e', new THREE.TorusGeometry(0.3, 0.022, 4, 16).rotateY(PI / 2).translate(s * 0.3, 0.32, 0.05));
    T.box(C, 'metal', '#8a8c8e', 0.03, 0.55, 0.03, s * 0.24, 0.58, -0.18);
    T.box(C, 'metal', '#2a2c2e', 0.05, 0.1, 0.1, s * 0.22, 0.07, 0.4);
  }
  T.box(C, 'metal', '#5a3a3a', 0.46, 0.05, 0.44, 0, 0.5, 0.05);
  T.box(C, 'metal', '#5a3a3a', 0.46, 0.44, 0.04, 0, 0.74, -0.17);
  T.box(C, 'metal', '#7a5a4a', 0.4, 0.06, 0.3, 0, 0.55, 0.05);
  T.box(C, 'metal', '#5a5c5e', 0.4, 0.03, 0.12, 0, 0.18, 0.42);
  const chairAt = { x: -12, z: -126.2 };
  P.solid(chairAt.x - 0.34, chairAt.x + 0.34, chairAt.z - 0.22, chairAt.z + 0.45);
  C.finish();
  C.group.position.set(chairAt.x, 0, chairAt.z);

  const Dp = kit.part('hospitalDoor');
  T.box(Dp, 'wood', '#3f5c52', 0.08, 2.3, 1.06, 0, 1.15, 0.55);
  T.box(Dp, 'wood', '#c9a646', 0.1, 0.05, 0.12, 0, 1.05, 0.95);
  Dp.finish();
  const HINGE = { x: 9, z: -144.65 };
  Dp.group.position.set(HINGE.x, 0, HINGE.z);
  P.solid(0, 0, 0, 0);
  const doorBox = P.colliders[P.colliders.length - 1];
  const SHUT = { minX: 8.96, maxX: 9.04, minZ: -144.65, maxZ: -143.55 };
  const OPEN = { minX: 9.1, maxX: 10.12, minZ: -144.69, maxZ: -144.61 };
  let doorOpen = true;
  let doorAng = PI / 2;
  let unlocked = false;
  const night = (m) => m >= 22 * 60 || m < 5 * 60;
  const setDoor = (open) => {
    doorOpen = open;
    Object.assign(doorBox, open ? OPEN : SHUT);
  };
  setDoor(true);
  Dp.group.rotation.y = doorAng;
  const inWard4 = (p) => p.x > 8.8 && p.x < X1 && p.z < -137 && p.z > ZB;

  // --- Things to use ---------------------------------------------------------------------------------
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const say = (s) => io.say?.(s);
  const counted = (n = 0) => ({ n });
  const spots = [];
  const spot = (id, pos, label, use, more = {}) => spots.push({ id: `hospital:${id}`, pos, radius: 2.2, minDot: 0.75, label, use, ...more });
  // Read the first time (and every fourth time), then the other things it has to say.
  const readThen = (item, again, { first = null } = {}) => {
    const c = counted();
    const next = turns(again);
    return () => {
      const k = c.n++;
      if (k === 0 || k % 4 === 3) {
        io.read?.(item);
        if (k === 0) first?.();
      } else say(next());
    };
  };
  const sayEach = (list) => {
    const next = turns(list);
    return () => say(next());
  };

  spot('gate', v(-1.85, 1.5, RAIL + 0.3), W.labels.notice, readThen({ kind: 'sign', title: W.gate.title, lines: W.gate.lines }, W.gate.again));
  spot('fountain', v(0, 0.9, -124), W.labels.fountain, sayEach(W.fountain));
  spot('wheelchair', v(chairAt.x, 0.7, chairAt.z), W.labels.wheelchair, sayEach(W.wheelchair));
  spot('roses', v(-9.5, 0.8, -128), W.labels.roses, sayEach(W.roses));
  {
    const next = turns(W.bench.sit);
    spot('bench', v(-8, 0.6, -121.2), W.bench.label, () => io.wait?.({ text: next(), minutes: 15 }));
  }
  spot('plate', v(-1.55, 1.6, ZF + 0.02), W.labels.plate, readThen({ kind: 'plaque', title: W.plate.title, lines: W.plate.lines }, W.plate.again, { first: () => io.number?.('9040') }));
  spot('clock', v(0, 4.6, ZF + 0.02), W.labels.clock, sayEach(W.lostClock), { radius: 6 });
  spot('ambulance', v(19.6, 1.4, -144.9), W.labels.ambulance, sayEach(W.ambulance));
  let caretaker = null;
  {
    const plain = turns(W.desk.bell);
    const busy = turns(W.desk.bellCaretaker);
    spot('bell', v(1.9, 1.05, -134.85), W.labels.bell, () => {
      io.sound?.shopBell?.();
      const here = caretaker && !caretaker.hidden && Math.hypot(caretaker.x - 0, caretaker.z + 138) < 25;
      say(here ? busy() : plain());
    });
  }
  {
    let page = 0;
    spot('book', v(2.8, 1.05, -134.85), W.labels.book, () => {
      io.sound?.pageTurn?.();
      io.read?.({ kind: 'paper', title: W.desk.book.title, lines: W.desk.book.pages[page++ % W.desk.book.pages.length] });
    });
  }
  spots.push({ id: 'hospital:letter', pos: v(2.4, 1.05, -134.9), radius: 2.2, minDot: 0.75, label: () => io.jobAt?.('job:letter') || '', use: () => io.doJob?.('job:letter') });
  {
    let note = 0;
    let played = 0;
    const end = turns(W.piano.end);
    spot('piano', v(-8.5, 0.85, -136.2), W.piano.label, () => {
      const f = W.piano.tune[note];
      if (io.sound?.note) io.sound.note(f);
      else io.sound?.click?.();
      if (played++ === 0) say(W.piano.first);
      note += 1;
      if (note >= W.piano.tune.length) {
        note = 0;
        say(end());
      }
    });
  }
  spot('jigsaw', v(-11.6, 0.8, -135.6), W.labels.jigsaw, sayEach(W.jigsaw));
  spot('activities', v(X0 + TE + 0.02, 1.6, -135.5), W.labels.sheet, readThen({ kind: 'note', title: W.activities.title, lines: W.activities.lines }, W.activities.again));
  spot('shelves', v(8.7, 1.3, -135.3), W.labels.shelves, sayEach(W.shelves));
  {
    const card = { kind: 'old', title: W.drawer.card.title, lines: W.drawer.card.lines, small: W.drawer.card.small };
    const read = readThen(card, W.drawer.again, { first: () => io.clue?.('bronze.record') });
    spot('drawer', v(4.6, 0.65, -130.9), W.drawer.label, () => {
      io.sound?.paper?.();
      read();
    });
  }
  spot('stairs', v(1.2, 1.0, -137.85), W.labels.stairs, sayEach(W.stairs));
  spot('plaque', v(2.8, 1.55, -142.62), W.labels.plaque, readThen({ kind: 'plaque', title: W.plaque.title, lines: W.plaque.lines }, W.plaque.again));
  EIGHT.forEach(([x, , , y], i) => spot(`window${i + 1}`, v(i === 7 ? 7 : x, Math.min(y, 2.2), ZB + TE + 0.05), i === 6 ? W.labels.paintedWindow : W.labels.window, sayEach(W.windows[i])));
  spot('bed', v(-18.7, 0.7, -138.2), W.bed.label, sayEach(W.bed.lines));
  spot('curtain', v(-9.5, 1.2, -139.2), W.bed.label, sayEach([...W.bed.lines].reverse()));
  {
    const locked = turns(W.ward4.locked);
    spot('ward4', v(8.95, 1.2, -144.1), () => (doorOpen ? '' : W.ward4.label), () => {
      if (doorOpen) return;
      if (io.flag?.('hospital:ward4') || io.bag?.has?.('key8')) {
        unlocked = true;
        io.flag?.('hospital:ward4open', true);
        io.sound?.creak?.();
        setDoor(true);
        say(W.ward4.open);
        return;
      }
      io.sound?.rattle?.();
      say(locked());
    });
  }
  spot('tally', v(X1 - TE - 0.02, 1.5, -141.4), W.tally.label, readThen({ kind: 'wall', title: W.tally.title, lines: W.tally.lines }, W.tally.again));
  spot('chair', v(13.0, 0.7, -141.4), W.labels.chair, sayEach(W.chair));
  {
    const c = counted();
    const again = turns(W.headboard.again);
    const interview = { kind: 'old', title: W.headboard.interview.title, lines: W.headboard.interview.lines };
    spot('headboard', v(12.2, 0.95, -137.2), W.headboard.label, () => {
      const k = c.n++;
      io.sound?.paper?.();
      if (k === 0 || k % 4 === 2) {
        io.read?.(interview);
        io.clue?.('bronze.interview');
        io.flag?.('read:interview', true);
      } else if (k === 1 || k % 4 === 3) {
        io.read?.({ kind: 'note', title: W.headboard.back.title, lines: W.headboard.back.lines });
        io.clue?.('bronze.number');
      } else say(again());
    });
  }
  spot('bulb', v(11.4, 2.9, -141), W.labels.bulb, sayEach(W.bulb), { radius: 2.6 });
  spot('keys', v(10.3, 1.6, -136.85), W.labels.keys, sayEach(W.keys));
  {
    const next = turns(W.radio);
    spot('radio', v(12.15, 0.86, -136.0), W.labels.radio, () => {
      io.sound?.radioBlip?.();
      say(next());
    });
  }
  spot('kettle', v(11.5, 0.9, -135.95), W.labels.tea, sayEach(W.kettle));

  // --- The caretaker --------------------------------------------------------------------------------
  const ct = { at: 'off', path: [], room: '', leg: 0 };
  const node = (id) => NODES[id];
  const people = [{
    id: 'hospital:caretaker',
    kind: 'keeper',
    opts: { ...PEOPLE.adult(140), coat: '#8a7a5c', pants: '#4a4238', longCoat: true },
    character: 'caretaker',
    role: 'worker',
    place: 'hospital',
    errand: 'sweep',
    talk: true,
    box: null,
    carry: 'broom',
    start(a) {
      caretaker = a;
      ct.at = 'off';
      ct.path = [];
      ct.room = '';
    },
    drive(a, dt, t) {
      caretaker = a;
      const h = Math.floor((t.minutes ?? 600) / 60) % 24;
      const on = h >= 7 && h < 21;
      if (a.hidden) {
        const [ox, oz] = node('off');
        if (on && !t.inView(ox, oz)) {
          t.show(a, ox, oz, PI / 2);
          t.setCarry?.(a, 'broom');
          ct.at = 'off';
          ct.path = [];
          ct.room = '';
        }
        return;
      }
      const want = on ? ROUTE[(h - 7 + (t.day || 1)) % ROUTE.length] : 'off';
      if (want !== ct.room) {
        ct.room = want;
        ct.path = [ct.at, ...path(ct.at, want)];
      }
      if (ct.path.length) {
        const [x, z] = node(ct.path[0]);
        if (t.moveTo(a, x, z, 1.0, dt)) ct.at = ct.path.shift();
        return;
      }
      if (want === 'off') {
        if (!t.inView(a.x, a.z) || t.distP(a.x, a.z) > 30) t.hide(a);
        return;
      }
      // Back and forth; when he leaves, he goes back through the middle of the room first.
      const [x, z] = SWEEP[want][ct.leg];
      if (t.moveTo(a, x, z, 0.45, dt)) ct.leg ^= 1;
    },
  }];

  return {
    parts: [P, C, Dp],
    groups: [],
    spots,
    anchors: { door: v(0, 0, ZF + 1.5), ward4: v(11.4, 0, -141), records: v(6.5, 0, -133.5), gate: v(0, 0, RAIL + 1.5), backGate: v(-23.2, 0, LOT.zN + 1) },
    people,
    bays,
    paths: {
      nodes: {
        hospitalGate: { x: 0, z: -117 }, hospitalIn: { x: 0, z: -121.0 }, hospitalRingA: { x: -2.05, z: -121.9 }, hospitalRingB: { x: -2.05, z: -126.0 }, hospitalPorch: { x: 0, z: -127.6 },
        hospitalStep: { x: 0, z: -129.4 }, hospitalSide: { x: -23.3, z: -129.4 }, hospitalBack: { x: -23.3, z: -148 },
      },
      edges: [['hospitalGate', 'hospitalIn'], ['hospitalIn', 'hospitalRingA'], ['hospitalRingA', 'hospitalRingB'], ['hospitalRingB', 'hospitalPorch'], ['hospitalPorch', 'hospitalStep'], ['hospitalStep', 'hospitalSide'], ['hospitalSide', 'hospitalBack']],
      joins: ['hospitalGate'],
    },
    update(dt, player, now) {
      if (Math.abs(player.x) > 90 || Math.abs(player.z + 134) > 80) return;
      const m = now?.minutes ?? 600;
      const want = unlocked || night(m);
      if (want !== doorOpen) {
        const near = Math.hypot(player.x - 9, player.z + 144.1) < 1.2;
        if (want || (!inWard4(player) && !near)) {
          setDoor(want);
          if (Math.hypot(player.x - 9, player.z + 144) < 20) io.sound?.[want ? 'creak' : 'doorShut']?.();
        }
      }
      const target = doorOpen ? PI / 2 : 0;
      const d = target - doorAng;
      if (Math.abs(d) > 0.001) {
        doorAng += Math.sign(d) * Math.min(Math.abs(d), dt * 1.4);
        Dp.group.rotation.y = doorAng;
      }
    },
    reset({ day = 1, minutes = 540 } = {}) {
      // The wheelchair has been turned a little toward where the sun will be.
      C.group.rotation.y = [0.12, -0.08, 0.2, -0.15, 0.05, 0.18, -0.1][day % 7];
      const want = unlocked || night(minutes);
      setDoor(want);
      doorAng = want ? PI / 2 : 0;
      Dp.group.rotation.y = doorAng;
    },
  };
}
