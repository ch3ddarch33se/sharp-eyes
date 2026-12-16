import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeCanvas, toTexture, fitFont, wrapLines, seededRandom, worldUV, FONT } from '../props/cityKit.js';
import { createTownKit, WHITE, OLD_WALLS, OLD_TRIMS, OLD_ROOFS } from './townKit.js';
import { PEOPLE } from '../props/people.js';
import { LOTS } from './townPlan.js';
import { ITEMS } from '../../data/items.js';
import * as W from '../../data/town/market.js';

// The market: a paved square between Middle Road and Lower Road, shop houses down both sides
// (half of them painted white up to a line), six stalls in the middle, the empty plinth where
// the drinking fountain was. Grocer, closed hat shop and barber on the west side; the cafe on
// the east. The telephone box (north-east corner), the bicycle rack (south-west) and the bus
// stop are the lead's: that ground is left free.
//
// Frames: west fronts face east (rotY +PI/2: local +x runs north, depth runs west);
// east fronts face west (rotY -PI/2: local +x runs south, depth runs east).

const L = LOTS.market; // x -27.5..27.5, z 24.5 (north) .. 53.5 (south)
const WEST = -19.5; // the line of the west fronts
const EAST = 19.5;
const HOURS = [480, 1140]; // keepers behind their counters 08:00-19:00
const weekday = (day) => (((day - 1) % 7) + 7) % 7; // 0 Monday .. 6 Sunday
const isSunday = (day) => weekday(day) === 6;

// Words with one more each time: the last stays (or goes round with loop).
function teller(list, { loop = false, start = 0 } = {}) {
  let i = start;
  return () => {
    const s = list[Math.min(i, list.length - 1) % list.length];
    i = loop ? (i + 1) % list.length : Math.min(i + 1, list.length - 1);
    return s;
  };
}

// --- One texture for every printed thing in the market ---------------------------------------------
function createAtlas(size = 1024) {
  const [c, g] = makeCanvas(size, size);
  g.fillStyle = '#d9d4c8';
  g.fillRect(0, 0, size, size);
  const rows = []; // { y, h, x }: first fit
  function add(w, h, draw) {
    let row = rows.find((q) => q.h >= h && q.x + w <= size);
    if (!row) {
      const last = rows[rows.length - 1];
      row = { y: last ? last.y + last.h + 2 : 0, h, x: 0 };
      rows.push(row);
    }
    const { x, y } = row;
    if (y + h > size) throw new Error('market: the sign atlas is full');
    const r = { x, y, w, h, u0: x / size, u1: (x + w) / size, v0: 1 - (y + h) / size, v1: 1 - y / size };
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    draw(g, w, h);
    g.restore();
    row.x += w + 2;
    return r;
  }
  return { canvas: c, add };
}
// A painted name: background, a border, centred lines.
function plate(lines, { bg = '#2f4d45', fg = '#f0e6cf', border = true, weight = 'bold', font = FONT } = {}) {
  return (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (border) {
      g.strokeStyle = fg;
      g.globalAlpha = 0.45;
      g.lineWidth = Math.max(2, h * 0.04);
      g.strokeRect(g.lineWidth * 1.5, g.lineWidth * 1.5, w - g.lineWidth * 3, h - g.lineWidth * 3);
      g.globalAlpha = 1;
    }
    const list = [].concat(lines);
    const rh = (h * 0.84) / list.length;
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    list.forEach((s, i) => {
      if (font === FONT) fitFont(g, s, Math.floor(rh * 0.7), w * 0.86, weight);
      else g.font = `${weight} ${Math.floor(rh * 0.62)}px ${font}`;
      g.fillText(s, w / 2, h * 0.08 + rh * (i + 0.5));
    });
  };
}
function clockFaces(times) {
  return (g, w, h) => {
    g.fillStyle = '#5b4632';
    g.fillRect(0, 0, w, h);
    const n = times.length;
    const cols = Math.ceil(n / 2);
    const rnd = seededRandom(19);
    times.forEach(([hh, mm], i) => {
      const cx = ((i % cols) + 0.5) * (w / cols) + (rnd() - 0.5) * 8;
      const cy = (Math.floor(i / cols) + 0.5) * (h / 2) + (rnd() - 0.5) * 8;
      const r = Math.min(w / cols, h / 2) * (0.3 + rnd() * 0.12);
      g.fillStyle = ['#8a6a47', '#3f4a46', '#b8a17c', '#6b4a3a'][i % 4];
      g.beginPath();
      if (i % 3 === 1) g.rect(cx - r * 1.15, cy - r * 1.15, r * 2.3, r * 2.3);
      else g.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#efe8d6';
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#2a2c30';
      g.lineWidth = 2;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        g.beginPath();
        g.moveTo(cx + Math.sin(a) * r * 0.82, cy - Math.cos(a) * r * 0.82);
        g.lineTo(cx + Math.sin(a) * r * 0.95, cy - Math.cos(a) * r * 0.95);
        g.stroke();
      }
      const hand = (a, len, wd) => {
        g.lineWidth = wd;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len);
        g.stroke();
      };
      hand(((hh % 12) + mm / 60) * (Math.PI / 6), r * 0.5, 4);
      hand((mm / 60) * Math.PI * 2, r * 0.8, 2.5);
    });
  };
}

export function buildMarket(kit, { io = {}, rng = Math.random, tools = null } = {}) {
  const T = tools || createTownKit(kit);
  const P = kit.part('market');
  const F = (x, z, r = 0) => kit.frame(x, z, r);
  const sub = (m, x, z, r = 0) => m.clone().multiply(kit.frame(x, z, r));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const at = (m, x, y, z) => kit.worldOf(m, x, y, z);
  const spots = [];
  const people = [];
  const anchors = {};
  const s = { day: 1, minutes: 600, haircut: 0, tune: 0, crumbs: 0, clocksSame: false, quiet: false, playing: false, sayT: 30 };
  const open = () => {
    const m = io.minutes?.() ?? s.minutes;
    return m >= HOURS[0] && m < HOURS[1];
  };
  const say = (text, who = '') => text && io.say?.(text, who);

  // --- Printed things ------------------------------------------------------------------------------
  const atlas = createAtlas(1024);
  const A = {
    grocer: atlas.add(510, 96, plate(W.SIGNS.grocer, { bg: '#f2f0ea', fg: '#3b4a52' })),
    cafe: atlas.add(510, 96, plate(W.SIGNS.cafe, { bg: '#7c2f2c', fg: '#f3e7cf' })),
    barber: atlas.add(510, 96, plate(W.SIGNS.barber, { bg: '#1f4e79', fg: '#f0e6cf' })),
    closedOld: atlas.add(510, 96, plate(W.SIGNS.closedOld, { bg: '#5b3a6b', fg: '#e8c547' })),
    closed: atlas.add(510, 160, plate(W.SIGNS.closed, { bg: '#f4f3ee', fg: '#2a2c30' })),
    scales: atlas.add(256, 128, plate(W.SIGNS.scales, { bg: '#a63a2c', fg: '#f7efd9' })),
    percentile: atlas.add(256, 192, plate(W.SIGNS.percentile, { bg: '#2f4d66', fg: '#f2f0ea' })),
    plaque: atlas.add(320, 160, plate(W.SIGNS.plaque, { bg: '#b08d3c', fg: '#3a2a10', weight: 'bold' })),
    chalk: atlas.add(128, 160, plate(W.SIGNS.chalk, { bg: '#2f3a40', fg: '#e9e6dc', border: false, weight: 'normal' })),
    hours: atlas.add(128, 64, plate(W.SIGNS.hours, { bg: '#f4f3ee', fg: '#2a2c30' })),
    white: atlas.add(160, 64, plate(W.SIGNS.flowersNote, { bg: '#f4f3ee', fg: '#2a2c30' })),
    dial: atlas.add(128, 128, (g, w, h) => {
      g.fillStyle = '#efe8d6';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#2a2c30';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w / 2, h * 0.62, w * 0.4, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
      g.fillStyle = '#5f8251';
      g.fillRect(w * 0.42, h * 0.2, w * 0.16, h * 0.08);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(w / 2, h * 0.62);
      g.lineTo(w / 2 + 2, h * 0.26);
      g.stroke();
    }),
    stalls: W.SIGNS.stalls.map((t, i) => atlas.add(168, 48, plate(t, { bg: ['#efe6d2', '#e8dcc0', '#f0ece0', '#e3cfa4', '#f2f0ea', '#f4f3ee'][i], fg: '#3f4a46' }))),
    chart: atlas.add(200, 256, (g, w, h) => {
      g.fillStyle = '#f3ecd8';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2a2c30';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      fitFont(g, W.SIGNS.chart[0], 26, w * 0.86);
      g.fillText(W.SIGNS.chart[0], w / 2, 24);
      g.save();
      g.scale(0.8, 0.8);
      for (const [cx, back] of [[(w * 0.29) / 0.8, false], [(w * 0.71) / 0.8, true]]) {
        const cy = (h * 0.46) / 0.8;
        g.fillStyle = '#d8c2ad';
        g.beginPath();
        g.ellipse(cx, cy, 38, 50, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#4a3a2e';
        g.beginPath();
        g.ellipse(cx, cy - 22, 40, 30, 0, Math.PI, Math.PI * 2);
        g.fill();
        g.fillRect(cx - 40, cy - 24, 80, back ? 34 : 10);
        if (!back) {
          g.fillStyle = '#d8c2ad';
          g.beginPath();
          g.arc(cx + 34, cy + 2, 8, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#d8c2ad';
        g.fillRect(cx - 14, cy + 44, 28, 34);
      }
      g.restore();
      g.fillStyle = '#2a2c30';
      g.font = `16px ${FONT}`;
      const lines = wrapLines(g, W.SIGNS.chartSmall, w * 0.86, 3);
      lines.forEach((t, i) => g.fillText(t, w / 2, h * 0.84 + i * 20));
    }),
    board: atlas.add(320, 200, (g, w, h) => {
      g.fillStyle = '#c4a67c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2a2c30';
      g.textAlign = 'center';
      fitFont(g, W.SIGNS.board, 34, w * 0.6);
      g.textBaseline = 'middle';
      g.fillText(W.SIGNS.board, w / 2, 26);
      const rnd = seededRandom(5);
      for (let i = 0; i < 7; i++) {
        const cx = 10 + (i % 4) * 76 + rnd() * 8;
        const cy = 50 + Math.floor(i / 4) * 74 + rnd() * 6;
        g.save();
        g.translate(cx + 35, cy + 35);
        g.rotate((rnd() - 0.5) * 0.12);
        g.fillStyle = ['#f4f3ee', '#f3ecd8', '#e8e6df', '#efe2c2'][i % 4];
        g.fillRect(-32, -32, 64, 64);
        g.fillStyle = '#5a5e61';
        for (let k = 0; k < 5; k++) g.fillRect(-25, -23 + k * 10, 26 + rnd() * 22, 3);
        g.fillStyle = '#a63a2c';
        g.beginPath();
        g.arc(0, -32, 4, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }),
    cups: atlas.add(480, 128, (g, w, h) => {
      g.fillStyle = '#7b5a3c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f0e6cf';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 15px ${FONT}`;
      const rnd = seededRandom(31);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 8; c++) {
          const n = r === 1 && c === 5 ? '2217' : String(1000 + Math.floor(rnd() * 8900));
          g.fillText(n, ((c + 0.5) * w) / 8, ((r + 0.82) * h) / 4);
        }
      }
    }),
  };
  const tex = toTexture(atlas.canvas);
  kit.mat('market:signs', '#ffffff', { map: kit.keepTex(tex) });
  // A printed rectangle facing local +Z in the frame m.
  function print(m, r, w, h, x, y, z) {
    const g = new THREE.PlaneGeometry(w, h).translate(x, y, z);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
    P.push('market:signs', g.applyMatrix4(m));
  }

  // --- The ground ------------------------------------------------------------------------------------
  {
    const [c, g] = makeCanvas(256, 256);
    const rnd = seededRandom(41);
    g.fillStyle = '#8d8a82';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const v = 168 + Math.floor(rnd() * 26);
        g.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
        const off = (y % 2) * 16;
        g.beginPath();
        g.roundRect?.(x * 32 + off + 2 - (off && x === 7 ? 256 : 0), y * 32 + 2, 28, 28, 6);
        if (!g.roundRect) g.rect(x * 32 + off + 2, y * 32 + 2, 28, 28);
        g.fill();
        if (off && x === 7) {
          g.beginPath();
          g.rect(x * 32 + off + 2, y * 32 + 2, 28, 28);
          g.fill();
        }
      }
    }
    kit.mat('market:cobble', '#ffffff', { map: kit.keepTex(toTexture(c, true)) });
    const ground = (x0, x1, z0, z1) => {
      const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.005, (z0 + z1) / 2);
      P.push('market:cobble', worldUV(geo, 2.2, 2.2, 'xz'));
    };
    ground(WEST, EAST, L.z1, L.z0);
    ground(EAST, L.x1, L.z1, 28.5); // the corner by the telephone box
    // A band of pale slabs in front of each row of shops, and a drain or two.
    T.flat(P, 'stone', '#cfcbc0', WEST, WEST + 1.6, L.z1, L.z0, 0.008);
    T.flat(P, 'stone', '#cfcbc0', EAST - 1.6, EAST, 28.5, L.z0, 0.008);
    T.drain(P, -3, 40.5);
    T.drain(P, 6, 50);
    // The square is open to both roads and the corner; reach over onto the pavements.
    P.walk(WEST, EAST, L.z1 - 1, L.z0 + 1);
    P.walk(EAST - 0.2, L.x1 + 1, L.z1 - 1, 28.5);
  }

  // --- West side: house, grocer, closed hat shop, barber, house ---------------------------------------
  const halfLine = (wall, y = 3.3) => ({ y, below: WHITE, above: wall });
  T.house(P, F(WEST, 27.5, Math.PI / 2), { w: 6, d: 8, wall: OLD_WALLS[0], half: halfLine(OLD_WALLS[0]), trim: '#f0e6cf', shutters: OLD_TRIMS[0], roof: 'gable', roofColour: OLD_ROOFS[0], chimney: 1, door: { col: 1 }, back: true, flowers: ['#f0ece0'] });
  T.house(P, F(WEST, 51, Math.PI / 2), { w: 5, d: 8, cols: 2, wall: OLD_WALLS[3], half: halfLine(OLD_WALLS[3], 3.6), trim: '#f0e6cf', shutters: OLD_TRIMS[2], roof: 'gable', roofColour: OLD_ROOFS[1], door: { col: 0 }, back: true });

  // The grocer.
  const G = F(WEST, 34.5, Math.PI / 2);
  T.room(P, G, { w: 8, d: 8, h: 3.2, doorX: 2.4, doorW: 1.4, windows: [{ x: -1.2, w: 3.6, y: 1.55, h: 1.7 }], wall: WHITE, inside: '#ece7da', floor: '#b8b1a2', floorKind: 'stone', roof: 'none', backDoor: { x: 3.1, w: 1.0 } });
  T.storeys(P, G, { w: 8, d: 8, y0: 3.2, floors: 1, wall: OLD_WALLS[4], half: { y: 4.2, below: WHITE, above: OLD_WALLS[4] }, cols: 3, roof: 'gable', roofColour: OLD_ROOFS[2], shutters: OLD_TRIMS[1], chimney: 1, back: true });
  T.awning(P, G, { x: -1.2, w: 4.2, y: 2.9, depth: 1.2, colours: ['#7f9fb5', '#efe6d2'] });
  print(G, A.grocer, 3.4, 0.64, 0, 3.0 + 0.06 + 0.32 + 0.1, 0.07);
  T.box(P, 'wood', '#2f3a40', 3.5, 0.72, 0.05, 0, 3.48, 0.04, G);
  print(G, A.hours, 0.3, 0.15, 2.4 + 0.95, 1.5, 0.02);
  T.counter(P, G, -2.4, 1.6, -5.0, { colour: '#8a6a47' });
  const tins = ['#cfcbc0'];
  T.shelf(P, sub(G, -3.8, -2.8, Math.PI / 2), -1.8, 1.8, 0, { goods: tins, rows: 4, h: 2.0, seed: 3 });
  T.shelf(P, sub(G, 3.8, -2.8, -Math.PI / 2), -1.6, 1.6, 0, { goods: ['#b98a52'], kind: 'boxes', rows: 4, h: 2.0, seed: 4, gap: 0.02 });
  T.shelf(P, G, -3.6, 2.2, -7.8, { goods: tins, rows: 4, h: 2.2, seed: 5 });
  // On the counter: the scales, a bell, a paper bag.
  T.box(P, 'metal', '#9aa0a4', 0.36, 0.12, 0.28, -1.6, 1.06, -5.3, G);
  T.rod(P, 'metal', '#b08d3c', 0.05, 0.06, 0.6, 1.03, -5.2, G, 10);
  T.box(P, 'cloth', '#c8b692', 0.2, 0.26, 0.12, 0.9, 1.13, -5.35, G);
  // Old fruit crates outside, names scratched out.
  for (let i = 0; i < 6; i++) {
    const cx = -3.3 + (i % 3) * 0.62;
    const lay = Math.floor(i / 3);
    T.crate(P, G, cx, 0.62, { y: lay * 0.36, w: 0.6, d: 0.42, colour: lay ? '#a98a62' : '#b4946a', hard: false, fill: i === 4 ? ['#b8382c'] : null });
  }
  T.solid(P, G, -3.62, -1.73, 0.4, 0.84);
  T.crate(P, G, -0.9, 0.55, { fill: ['#b8382c', '#a63a2c'], colour: '#b4946a' });
  T.crate(P, G, -0.9, 0.55, { y: 0.34, colour: '#a98a62', hard: false });

  // The hat shop that has closed.
  const X = F(WEST, 41, Math.PI / 2);
  {
    const win = { x0: -2.1, x1: 0.9, y0: 0.6, y1: 2.6 };
    T.holedWall(P, X, { x0: -2.5, x1: 2.5, y0: 0, y1: 3.2, holes: [win], colour: OLD_WALLS[9], reveal: 0.2, split: { y: 2.9, below: WHITE, above: OLD_WALLS[9] } });
    T.holedWall(P, X, { x0: -2.3, x1: 2.3, y0: 0, y1: 3.2, z: -0.2, holes: [win], kind: 'lit', colour: '#d8cfc0', reveal: 0, back: true });
    for (const sx of [-1, 1]) T.put(P, 'lit', '#cfc6b6', new THREE.PlaneGeometry(3.2, 3.2).rotateY((-sx * Math.PI) / 2).translate(sx * 2.3, 1.6, -1.8), X);
    T.put(P, 'lit', '#c4bbab', new THREE.PlaneGeometry(4.6, 3.2).translate(0, 1.6, -3.4), X);
    T.put(P, 'lit', '#e2dccf', new THREE.PlaneGeometry(4.6, 3.2).rotateX(Math.PI / 2).translate(0, 3.18, -1.8), X);
    T.put(P, 'wood', '#8a7a64', new THREE.PlaneGeometry(4.6, 3.2).rotateX(-Math.PI / 2).translate(0, 0.01, -1.8), X);
    // The rest of the house behind the shop, and its sides.
    T.put(P, 'plaster', OLD_WALLS[9], new THREE.PlaneGeometry(4.6, 3.2).rotateY(Math.PI).translate(0, 1.6, -8), X);
    // The frame, a dusty pane that can be seen through, the sill.
    for (const sx of [-1, 1]) T.box(P, 'wood', '#3f4a46', 0.08, 2.0, 0.08, -0.6 + sx * 1.46, 1.6, -0.1, X);
    for (const yy of [0.64, 2.56]) T.box(P, 'wood', '#3f4a46', 3.0, 0.08, 0.08, -0.6, yy, -0.1, X);
    T.box(P, 'wood', '#3f4a46', 0.05, 2.0, 0.05, -0.6, 1.6, -0.1, X);
    T.box(P, 'stone', '#c9c6bd', 3.2, 0.07, 0.24, -0.6, 0.565, 0.06, X);
    kit.mat('market:dust', '#b9bdb8', { transparent: true, opacity: 0.22, depthWrite: false });
    P.push('market:dust', new THREE.PlaneGeometry(2.9, 1.9).translate(-0.6, 1.6, -0.12).applyMatrix4(X));
    const disp = [['#5f8251', -1.7], ['#d8a021', -1.05], ['#a63a2c', -0.35], ['#1f4e79', 0.3], ['#b2456e', -1.35]];
    T.box(P, 'wood', '#6b4a3a', 3.0, 0.5, 0.7, -0.6, 0.35, -0.5, X);
    disp.forEach(([c, x], i) => {
      const y = i === 4 ? 0.62 : 0.6 + 0.25 + (i % 2) * 0.18;
      T.rod(P, 'metal', '#2f3234', 0.015, y - 0.6, x, 0.6 + (y - 0.6) / 2, -0.5, X, 5);
      T.rod(P, 'cloth', c, 0.17, 0.05, x, y + 0.02, -0.5, X, 12);
      T.rod(P, 'cloth', c, 0.1, 0.16, x, y + 0.12, -0.5, X, 12, 0.11);
      if (i === 2) T.bar(P, 'plain', '#f2f0ea', 0.012, [x + 0.08, y + 0.16, -0.5], [x + 0.2, y + 0.42, -0.58], X);
    });
    // The door, boarded.
    T.box(P, 'wood', '#5b3a6b', 0.95, 2.2, 0.06, 1.65, 1.1, -0.1, X);
    for (const yb of [0.7, 1.5]) T.box(P, 'wood', '#a89274', 1.2, 0.14, 0.04, 1.65, yb, -0.05, X);
    print(X, A.closedOld, 4.2, 0.6, 0, 2.92 + 0.32, 0.05);
    print(X, A.closed, 1.5, 0.47, -0.6, 1.9, 0.03);
    T.storeys(P, X, { w: 5, d: 8, y0: 3.2, floors: 1, wall: OLD_WALLS[9], cols: 2, roof: 'gable', roofColour: OLD_ROOFS[3], dark: true, back: true });
    T.solid(P, X, -2.5, 2.5, -8, 0);
    T.footprint(P, X, -2.5, 2.5, -8, 0);
  }

  // The barber.
  const B = F(WEST, 46, Math.PI / 2);
  T.room(P, B, { w: 5, d: 8, h: 3.2, doorX: 1.35, doorW: 1.2, windows: [{ x: -1.0, w: 2.0, y: 1.55, h: 1.6 }], wall: WHITE, inside: '#e3ddd0', floor: '#8f9498', floorKind: 'stone', roof: 'none', backDoor: { x: 1.6, w: 0.9 } });
  T.storeys(P, B, { w: 5, d: 8, y0: 3.2, floors: 1, wall: '#e9e6df', cols: 2, roof: 'gable', roofColour: '#9a9da0', back: true });
  print(B, A.barber, 2.6, 0.5, -0.2, 3.5, 0.07);
  T.box(P, 'wood', '#2f3a40', 2.7, 0.58, 0.05, -0.2, 3.5, 0.04, B);
  // The pole: red and white rings, all the way up.
  for (let k = 0; k < 8; k++) T.rod(P, 'plain', k % 2 ? '#f2f0ea' : '#a63a2c', 0.07, 0.14, 2.25, 1.4 + k * 0.14, 0.2, B, 10);
  T.rod(P, 'metal', '#b8bbbe', 0.09, 0.08, 2.25, 1.35, 0.2, B, 10);
  T.rod(P, 'metal', '#b8bbbe', 0.09, 0.08, 2.25, 2.55, 0.2, B, 10);
  T.solid(P, B, 2.16, 2.34, 0.11, 0.29);
  // The chair, turned to the wall where the mirror was.
  const chairAt = [-0.5, -4.6];
  T.rod(P, 'metal', '#5b5f63', 0.26, 0.06, chairAt[0], 0.03, chairAt[1], B, 12);
  T.rod(P, 'metal', '#5b5f63', 0.06, 0.4, chairAt[0], 0.25, chairAt[1], B, 8);
  T.box(P, 'cloth', '#7c2f2c', 0.56, 0.14, 0.52, chairAt[0], 0.52, chairAt[1], B);
  T.box(P, 'cloth', '#7c2f2c', 0.56, 0.62, 0.1, chairAt[0], 0.9, chairAt[1] + 0.27, B);
  for (const sx of [-1, 1]) T.box(P, 'metal', '#9aa0a4', 0.05, 0.05, 0.5, chairAt[0] + sx * 0.3, 0.75, chairAt[1], B);
  T.solid(P, B, chairAt[0] - 0.33, chairAt[0] + 0.33, chairAt[1] - 0.27, chairAt[1] + 0.33);
  // The pale patch where the mirror hung, the shelf under it, the chart on the side wall.
  T.plane(P, 'lit', '#f3efe6', 1.0, 1.3, chairAt[0], 1.65, -7.79 + 0.004 + 0.0, sub(B, 0, 0, 0)); // faces +Z (into the room)
  T.box(P, 'wood', '#8a6a47', 1.4, 0.04, 0.22, chairAt[0], 1.0, -7.69, B);
  T.solid(P, B, chairAt[0] - 0.7, chairAt[0] + 0.7, -7.8, -7.58);
  T.rod(P, 'plain', '#2f3a40', 0.03, 0.16, chairAt[0] - 0.4, 1.1, -7.68, B, 6);
  T.box(P, 'metal', '#b8bbbe', 0.16, 0.02, 0.04, chairAt[0] + 0.2, 1.03, -7.66, B);
  const chartM = sub(B, -2.3, -3.6, Math.PI / 2);
  print(chartM, A.chart, 0.72, 0.9, 0, 1.6, 0.01);
  T.cupboard(P, sub(B, 2.3, -6.2, -Math.PI / 2), 0, 0, { w: 1.0, h: 1.1, d: 0.4, colour: '#cfcdc6', kind: 'wood' });
  T.chair(P, B, -1.6, -1.2, { turn: Math.PI / 2, colour: '#8a6a47' });
  T.chair(P, B, -1.6, -2.0, { turn: Math.PI / 2, colour: '#8a6a47' });
  T.rod(P, 'metal', '#7d8286', 0.17, 0.42, 0.8, 0.21, -4.4, B, 10); // a bin of hair
  T.solid(P, B, 0.63, 0.97, -4.57, -4.23);

  // --- East side: cafe, houses -------------------------------------------------------------------------
  const C = F(EAST, 33, -Math.PI / 2);
  T.room(P, C, { w: 9, d: 8, h: 3.2, doorX: 2.8, doorW: 1.4, windows: [{ x: -1.6, w: 3.8, y: 1.55, h: 1.7 }], wall: '#e3cfa4', inside: '#efe2c2', floor: '#a88f6d', roof: 'none', backDoor: { x: 3.3, w: 1.0 } });
  T.storeys(P, C, { w: 9, d: 8, y0: 3.2, floors: 2, wall: '#e3cfa4', cols: 3, roof: 'gable', roofColour: OLD_ROOFS[0], shutters: OLD_TRIMS[0], chimney: 1, back: true, flowers: ['#f0ece0', '#e8c547'], curtain: '#d9c4a0', litUp: (f, i) => f === 0 && i === 1 });
  T.awning(P, C, { x: -1.6, w: 4.4, y: 2.95, depth: 1.5, colours: ['#7c2f2c', '#efe6d2'] });
  T.awning(P, C, { x: 2.8, w: 1.9, y: 2.95, depth: 1.0, colours: ['#7c2f2c', '#efe6d2'] });
  print(C, A.cafe, 2.6, 0.5, 0.6, 3.55, 0.07);
  T.box(P, 'wood', '#3b2a22', 2.7, 0.58, 0.05, 0.6, 3.55, 0.04, C);
  T.wallLamp(P, C, { x: -4.1, y: 2.7 });
  T.counter(P, C, -4.0, 1.2, -5.2, { colour: '#7b5a3c', top: '#e9e3d3' });
  T.box(P, 'metal', '#b8bbbe', 0.4, 0.42, 0.34, -3.2, 1.2, -5.5, C); // the urn
  T.rod(P, 'metal', '#5b5f63', 0.03, 0.1, -3.2, 1.06, -5.28, C, 6);
  T.box(P, 'glow', '#efe2c2', 0.7, 0.3, 0.4, -0.8, 1.15, -5.45, C); // buns under glass
  for (let i = 0; i < 6; i++) T.rod(P, 'plain', '#c89a5c', 0.07, 0.07, -1.05 + (i % 3) * 0.24, 1.07, -5.55 + Math.floor(i / 3) * 0.18, C, 8);
  // The wall of hooks and cups, each under a house number. One cup is dusty: 2217.
  const cupsM = sub(C, -1.5, -7.8, 0);
  T.box(P, 'wood', '#7b5a3c', 4.2, 1.2, 0.04, 0, 1.75, 0.02, cupsM);
  print(cupsM, A.cups, 4.0, 1.0, 0, 1.75, 0.045);
  const dustyCup = { c: 5, r: 1 };
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      const cx = -2 + (c + 0.5) * 0.5;
      const cy = 1.75 + 0.5 - (r + 0.5) * 0.25 + 0.06;
      const dusty = r === dustyCup.r && c === dustyCup.c;
      T.rod(P, 'plain', dusty ? '#9b968a' : ['#f2f0ea', '#e8e6df', '#d9e2e6'][(r + c) % 3], 0.045, 0.09, cx, cy, 0.12, cupsM, 8, 0.04);
      T.box(P, 'metal', '#5b5f63', 0.01, 0.01, 0.08, cx, cy + 0.06, 0.07, cupsM);
    }
  }
  const dustyAt = at(cupsM, -2 + (dustyCup.c + 0.5) * 0.5, 1.75 + 0.5 - (dustyCup.r + 0.5) * 0.25 + 0.06, 0.12);
  // Tables: two inside, two out under the awning.
  const tablesL = [[-2.9, -2.4], [0.2, -2.6], [-2.8, 1.05], [-0.6, 1.05]];
  tablesL.forEach(([x, z], i) => {
    T.table(P, C, x, z, { round: true, w: 0.7, colour: i < 2 ? '#8a6a47' : '#d9d2c2' });
    T.chair(P, C, x - 0.55, z, { turn: -Math.PI / 2, colour: i < 2 ? '#a67f55' : '#5b5f63' });
    T.chair(P, C, x + 0.55, z, { turn: Math.PI / 2, colour: i < 2 ? '#a67f55' : '#5b5f63' });
    T.rod(P, 'plain', '#f2f0ea', 0.04, 0.08, x + 0.12, 0.8, z - 0.05, C, 8); // a cup somebody left
  });
  const tables = tablesL.map(([x, z]) => at(C, x, 0.9, z));
  const CB = sub(C, -4.3, 0.6, 0);
  T.board(P, CB, 0, 0, { w: 0.55, h: 0.7, y: 0.75, colour: '#2f3234', cork: '#2f3a40' }); // a chalk board
  print(CB, A.chalk, 0.5, 0.62, 0, 0.75, 0.003);

  // A lamp hanging in each shop, lit after dark like the windows.
  for (const [m, x, z] of [[G, 0, -3.2], [B, 0, -3.4], [C, -2.0, -3.0], [C, 1.8, -5.0]]) {
    T.bar(P, 'metal', '#2f3234', 0.006, [x, 3.2, z], [x, 2.55, z], m);
    T.put(P, 'metal', '#3f4a46', new THREE.ConeGeometry(0.22, 0.18, 10, 1, true).translate(x, 2.48, z), m);
    T.put(P, 'glow', '#f6e3b4', new THREE.SphereGeometry(0.07, 8, 6).translate(x, 2.42, z), m);
  }

  T.house(P, F(EAST, 40.5, -Math.PI / 2), { w: 6, d: 8, wall: OLD_WALLS[1], half: halfLine(OLD_WALLS[1], 3.1), trim: '#f0e6cf', shutters: OLD_TRIMS[3], roof: 'gableFront', rise: 2.0, roofColour: OLD_ROOFS[1], door: { col: 2 }, back: true, flowers: ['#f0ece0'] });
  T.house(P, F(EAST, 46, -Math.PI / 2), { w: 5, d: 8, cols: 2, wall: WHITE, trim: '#d6d4ce', roof: 'flat', door: { col: 1 }, back: true, curtain: '#e8e6df' });
  T.house(P, F(EAST, 51, -Math.PI / 2), { w: 5, d: 8, cols: 2, floors: 3, floorH: 2.8, wall: OLD_WALLS[6], half: halfLine(OLD_WALLS[6], 2.6), trim: '#6b4a3a', shutters: OLD_TRIMS[1], roof: 'gable', roofColour: OLD_ROOFS[3], door: { col: 0 }, back: true, chimney: 1 });

  // --- The middle: plinth, loudspeaker, job board, stalls, machines -----------------------------------
  // The plinth where the fountain stood.
  const plinth = { x: 0, z: 30.5 };
  T.rod(P, 'stone', '#b8b2a6', 0.95, 0.5, plinth.x, 0.25, plinth.z, null, 8, 1.05);
  T.rod(P, 'stone', '#c9c3b6', 0.7, 0.3, plinth.x, 0.65, plinth.z, null, 8);
  T.rod(P, 'metal', '#9b6a3c', 0.05, 0.22, plinth.x, 0.9, plinth.z, null, 8);
  T.rod(P, 'metal', '#7d5530', 0.07, 0.05, plinth.x, 1.02, plinth.z, null, 8);
  T.solid(P, null, plinth.x - 0.97, plinth.x + 0.97, plinth.z - 0.4, plinth.z + 0.4);
  T.solid(P, null, plinth.x - 0.4, plinth.x + 0.4, plinth.z - 0.97, plinth.z + 0.97);
  T.solid(P, null, plinth.x - 0.72, plinth.x + 0.72, plinth.z - 0.72, plinth.z + 0.72);
  const plaqueM = F(plinth.x, plinth.z - 0.73, Math.PI);
  print(plaqueM, A.plaque, 0.5, 0.25, 0, 0.66, 0.02);

  // The loudspeaker on its post.
  const post = { x: 5.5, z: 29 };
  T.rod(P, 'metal', '#5d6165', 0.07, 5.0, post.x, 2.5, post.z, null, 8, 0.09);
  T.solid(P, null, post.x - 0.12, post.x + 0.12, post.z - 0.1, post.z + 0.18);
  for (const [dir, k] of [[0, 0], [Math.PI, 1], [Math.PI / 2, 2]]) {
    const m = F(post.x, post.z, dir);
    T.put(P, 'metal', '#8d9498', new THREE.CylinderGeometry(0.24, 0.06, 0.5, 10, 1, true).rotateX(Math.PI / 2 - 0.25).translate(0, 4.6 - k * 0.02, 0.3), m);
    T.box(P, 'metal', '#5d6165', 0.12, 0.12, 0.2, 0, 4.65, 0.06, m);
  }
  T.box(P, 'metal', '#5d6165', 0.24, 0.3, 0.14, post.x, 1.5, post.z + 0.1);

  // The job board, near the north side, read from the square.
  const JB = F(-7.5, 27.0, 0);
  T.board(P, JB, 0, 0, { w: 1.9, h: 1.2, y: 1.45, roof: true });
  print(JB, A.board, 1.86, 1.16, 0, 1.45, 0.005);

  // Two lampposts in the square.
  P.lamp(-12.5, 28.5, Math.PI / 2);
  P.lamp(13.5, 48.5, -Math.PI / 2);

  // Stalls: a counter, goods, four poles and a striped roof. rotY 0: customers on the south side.
  const STALL = [
    { x: -10, z: 36.4, r: 0, cloth: ['#5f8251', '#efe6d2'] },
    { x: 0, z: 36.4, r: 0, cloth: ['#8a6a2f', '#e8dcc0'] },
    { x: 10, z: 36.4, r: 0, cloth: ['#2f4d66', '#efe6d2'] },
    { x: -10, z: 44.6, r: Math.PI, cloth: ['#6b4a3a', '#e3cfa4'] },
    { x: 0, z: 44.6, r: Math.PI, cloth: ['#7f9fb5', '#f2f0ea'] },
    { x: 10, z: 44.6, r: Math.PI, cloth: ['#b2456e', '#f0ece0'] },
  ];
  const clockMeshes = {};
  STALL.forEach((st, i) => {
    const m = F(st.x, st.z, st.r);
    st.m = m;
    const w = 3.4;
    T.box(P, 'wood', '#9b7a54', w, 0.86, 0.85, 0, 0.43, -0.43, m);
    T.box(P, 'wood', '#b8a17c', w + 0.08, 0.05, 0.93, 0, 0.885, -0.43, m);
    T.box(P, 'cloth', st.cloth[1], w - 0.1, 0.6, 0.02, 0, 0.42, 0.01, m);
    for (const sx of [-1, 1]) {
      for (const zz of [0.02, -1.9]) T.rod(P, 'metal', '#4b5054', 0.035, zz < -1 ? 2.45 : 2.2, sx * (w / 2 + 0.02), (zz < -1 ? 2.45 : 2.2) / 2, zz, m, 6);
    }
    // The roof slopes down to the customers' side.
    const n = 7;
    const ang = Math.atan2(0.3, 2.2);
    for (let k = 0; k < n; k++) {
      const sx = -w / 2 - 0.15 + ((w + 0.3) / n) * (k + 0.5);
      T.put(P, 'cloth', st.cloth[k % 2], new THREE.BoxGeometry((w + 0.3) / n, 0.03, 2.5).rotateX(-ang).translate(sx, 2.32, -0.95), m);
      T.put(P, 'cloth', st.cloth[k % 2], new THREE.BoxGeometry((w + 0.3) / n, 0.2, 0.02).translate(sx, 2.06, 0.3), m);
    }
    print(m, A.stalls[i], 1.2, 0.3, 0, 1.93, 0.32);
    T.solid(P, m, -w / 2 - 0.04, w / 2 + 0.04, -0.9, 0.03);
    anchors[`market:stall${i + 1}`] = at(m, 0, 0, -1.4);
  });
  // What is on each stall.
  {
    const [veg, rope, buttons, clocks, brushes, flowers] = STALL.map((q) => q.m);
    for (let k = 0; k < 3; k++) {
      T.crate(P, veg, -0.9 + k * 0.9, -0.45, { y: 0.9, w: 0.8, d: 0.6, h: 0.22, hard: false });
      for (let c = 0; c < 6; c++) T.put(P, 'leaf', c % 2 ? '#8fb06a' : '#7fa35d', new THREE.IcosahedronGeometry(0.12, 0).translate(-1.15 + k * 0.9 + (c % 3) * 0.25, 1.08, -0.6 + Math.floor(c / 3) * 0.3), veg);
    }
    for (let k = 0; k < 2; k++) T.crate(P, null, -11.8 + k * 0.75, 34.6, { colour: '#a98a62' });
    T.crate(P, null, -11.4, 34.6, { y: 0.34, fill: ['#8fb06a'], hard: false });
    T.sack(P, null, -8.4, 34.7, { colour: '#c8b692' });
    for (let k = 0; k < 5; k++) {
      T.put(P, 'plain', ['#a89274', '#7a6a5e', '#b8a17c'][k % 3], new THREE.TorusGeometry(0.2, 0.06, 6, 14).rotateX(Math.PI / 2).translate(-1.0 + k * 0.5, 0.97 + (k % 2) * 0.05, -0.45), rope);
    }
    T.put(P, 'plain', '#7a6a5e', new THREE.TorusGeometry(0.32, 0.08, 6, 16).rotateX(Math.PI / 2).translate(1.0, 0.08, -1.4), rope);
    T.barrel(P, null, 2.2, 34.4);
    const jars = ['#a63a2c', '#d8a021', '#1f4e79', '#5f8251', '#b2456e', '#5b3a6b', '#d9e2e6', '#7c7f82'];
    jars.forEach((c, k) => {
      const x = -1.15 + k * 0.33;
      T.rod(P, 'plain', '#d9e2e6', 0.12, 0.24, x, 1.03, -0.45, buttons, 8);
      T.rod(P, 'plain', c, 0.105, k === 7 ? 0.04 : 0.17, x, k === 7 ? 0.94 : 0.99, -0.45, buttons, 8);
    });
    // The clocks: a board of faces that can all change at once, and a few on the counter.
    const faces = [[1, 50], [7, 5], [10, 35], [3, 20], [5, 55], [11, 10], [8, 40], [2, 15]];
    const same = faces.map(() => [4, 17]);
    const mk = (times) => {
      const [c, g] = makeCanvas(512, 256);
      clockFaces(times)(g, 512, 256);
      return kit.keepTex(toTexture(c));
    };
    clockMeshes.diff = mk(faces);
    clockMeshes.same = mk(same);
    T.box(P, 'wood', '#5b4632', 2.5, 1.26, 0.05, 0, 1.55, -1.85, clocks);
    const cw = at(clocks, 0, 1.55, -1.82);
    clockMeshes.mesh = P.sign(clockMeshes.diff, 2.4, 1.2, cw.x, cw.y, cw.z, STALL[3].r);
    T.solid(P, clocks, -1.28, 1.28, -1.9, -1.8);
    for (let k = 0; k < 4; k++) {
      T.box(P, 'wood', ['#8a6a47', '#3f4a46', '#b8a17c', '#6b4a3a'][k], 0.26, 0.3, 0.14, -1.0 + k * 0.62, 1.06, -0.5, clocks);
      T.rod(P, 'plain', '#efe8d6', 0.09, 0.02, -1.0 + k * 0.62, 1.08, -0.42, clocks, 10);
    }
    for (let k = 0; k < 9; k++) {
      const x = -1.15 + k * 0.28;
      T.rod(P, 'plain', '#f2f0ea', 0.025, 0.24 + (k % 3) * 0.05, x, 1.06, -0.5, brushes, 6);
      T.box(P, 'wood', '#b8a17c', 0.08 + (k % 2) * 0.06, 0.1, 0.04, x, 1.24 + (k % 3) * 0.05, -0.5, brushes);
    }
    T.box(P, 'metal', '#cfcdc6', 0.5, 0.36, 0.5, 0.9, 0.18, -1.3, brushes);
    T.solid(P, brushes, 0.65, 1.15, -1.55, -1.05);
    for (let k = 0; k < 5; k++) {
      const x = -1.1 + k * 0.55;
      T.rod(P, 'metal', '#8b9094', 0.16, 0.3, x, 1.05, -0.45, flowers, 10, 0.13);
      for (let f = 0; f < 6; f++) {
        const a = f * 1.05 + k;
        const fx = x + Math.cos(a) * 0.08;
        const fz = -0.45 + Math.sin(a) * 0.08;
        T.bar(P, 'leaf', '#587a4b', 0.008, [x, 1.1, -0.45], [fx, 1.48 + (f % 3) * 0.06, fz], flowers);
        T.put(P, 'plain', '#f6f4ee', new THREE.IcosahedronGeometry(0.06, 0).translate(fx, 1.5 + (f % 3) * 0.06, fz), flowers);
      }
    }
    print(flowers, A.white, 0.4, 0.16, 0, 0.6, 0.03);
    T.rod(P, 'metal', '#8b9094', 0.18, 0.34, 10.9, 0.17, 46.0, null, 10, 0.15); // a bucket behind
    T.solid(P, null, 10.72, 11.08, 45.82, 46.18);
  }

  // Bollards along Middle Road, so that nothing with wheels comes in but bicycles.
  for (let x = -17; x <= 17; x += 2.5) if (Math.abs(x - 0.5) > 1.2) T.bollard(P, null, x, 24.95, { colour: '#cfcdc6' });
  // Bunting across the square: white flags, and one that was another colour once.
  for (const [z, seed] of [[35.2, 1], [45.8, 2]]) {
    const n = 64;
    const x0 = WEST + 0.1;
    const x1 = EAST - 0.1;
    const yAt = (k) => 4.7 - 1.1 * Math.sin(Math.PI * k);
    for (let i = 0; i < 8; i++) T.bar(P, 'metal', '#5b5f63', 0.008, [x0 + ((x1 - x0) * i) / 8, yAt(i / 8), z], [x0 + ((x1 - x0) * (i + 1)) / 8, yAt((i + 1) / 8), z]);
    for (let i = 1; i < n; i++) {
      const k = i / n;
      const x = x0 + (x1 - x0) * k;
      const y = yAt(k);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([x - 0.13, y, z, x + 0.13, y, z, x, y - 0.3, z]), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
      g.setIndex([0, 2, 1, 0, 1, 2]);
      g.computeVertexNormals();
      T.put(P, 'cloth', i === 23 + seed * 7 ? '#d9b9b0' : i % 3 ? '#f2f0ea' : '#e6e3da', g);
    }
  }
  // A handcart by the cabbages, crates waiting to be taken in, a dropped glove.
  {
    const m = F(-15.2, 36.6, 0);
    T.box(P, 'wood', '#8a6a47', 1.2, 0.3, 0.8, 0, 0.62, 0, m);
    for (const sx of [-1, 1]) T.put(P, 'wood', '#4b3a2a', new THREE.CylinderGeometry(0.34, 0.34, 0.06, 14).rotateZ(Math.PI / 2).translate(sx * 0.66, 0.34, 0), m);
    for (const sz of [-0.3, 0.3]) T.box(P, 'wood', '#8a6a47', 1.0, 0.05, 0.05, -1.1, 0.7, sz, m);
    T.crate(P, m, 0.15, 0, { y: 0.77, fill: ['#8fb06a'], hard: false });
    T.solid(P, m, -0.7, 0.7, -0.4, 0.4);
    for (const sz of [-0.3, 0.3]) T.solid(P, m, -1.6, -0.7, sz - 0.04, sz + 0.04);
  }
  T.crate(P, null, -1.9, 34.5, { colour: '#a98a62' });
  T.crate(P, null, -1.3, 34.4, { y: 0, colour: '#b4946a' });
  T.crate(P, null, -1.6, 34.45, { y: 0.34, colour: '#a98a62', hard: false });
  T.sack(P, null, 8.0, 46.4, { colour: '#c8b692' });
  T.box(P, 'cloth', '#7c2f2c', 0.18, 0.02, 0.1, -4.4, 0.012, 42.6); // somebody's glove
  // Chalk on the stones: a hopscotch, the numbers worn off.
  for (const [cx, cz, w] of [[-0.9, 49.6, 0.5], [-0.9, 49.0, 0.5], [-1.15, 48.4, 0.5], [-0.65, 48.4, 0.5], [-0.9, 47.8, 0.5], [-1.15, 47.2, 0.5], [-0.65, 47.2, 0.5]]) {
    for (const [a0, a1, b0, b1] of [[cx - w / 2, cx + w / 2, cz - 0.3, cz - 0.27], [cx - w / 2, cx + w / 2, cz + 0.27, cz + 0.3], [cx - w / 2, cx - w / 2 + 0.03, cz - 0.3, cz + 0.3], [cx + w / 2 - 0.03, cx + w / 2, cz - 0.3, cz + 0.3]]) {
      T.flat(P, 'plain', '#e9e6dc', a0, a1, b0, b1, 0.009);
    }
  }

  // The machines: scales by the closed shop, the percentile machine by the house opposite.
  const SC = F(WEST + 1.8, 41.6, Math.PI / 2);
  T.box(P, 'metal', '#a63a2c', 0.6, 1.7, 0.42, 0, 0.85, -0.21, SC);
  T.box(P, 'metal', '#7c2f2c', 0.66, 0.1, 0.48, 0, 1.75, -0.21, SC);
  T.box(P, 'metal', '#5b5f63', 0.64, 0.08, 0.6, 0, 0.04, 0.3, SC);
  print(SC, A.dial, 0.38, 0.38, 0, 1.35, 0.005);
  print(SC, A.scales, 0.5, 0.25, 0, 0.85, 0.005);
  T.solid(P, SC, -0.33, 0.33, -0.45, 0.05);
  const PM = F(EAST - 1.8, 42.8, -Math.PI / 2);
  T.box(P, 'metal', '#2f4d66', 0.66, 1.6, 0.5, 0, 0.8, -0.25, PM);
  T.box(P, 'glow', '#e8c547', 0.5, 0.06, 0.04, 0, 1.68, 0.0, PM);
  print(PM, A.percentile, 0.5, 0.38, 0, 1.25, 0.005);
  T.box(P, 'metal', '#16181b', 0.2, 0.03, 0.02, 0, 0.9, 0.006, PM);
  T.solid(P, PM, -0.33, 0.33, -0.5, 0.02);

  // The south side: benches, trees in stone rings, a bin; the bicycle rack's ground is left free.
  P.bench(-3.5, 50.6, Math.PI);
  P.bench(7, 50.6, Math.PI);
  for (const [x, z, k] of [[-7.2, 49.2, 0], [12, 46.9 + 2.3, 1]]) {
    T.box(P, 'stone', '#b8b2a6', 1.5, 0.4, 1.5, x, 0.2, z); // a square kerb, the size of its collider
    T.flat(P, 'dirt', '#5b4a3a', x - 0.6, x + 0.6, z - 0.6, z + 0.6, 0.41);
    T.tree(P, x, z, { kind: 'pollard', h: 5.6, seed: 7 + k, solid: false });
    T.solid(P, null, x - 0.75, x + 0.75, z - 0.75, z + 0.75);
  }
  T.bin(P, null, 1.4, 51.2);
  T.bin(P, null, -18.6, 29.4);
  T.planter(P, null, 21.2, 28.0, { w: 1.4, colours: ['#f0ece0'] });
  T.pallet(P, null, 16.2, 47.0, { hard: false });
  T.solid(P, null, 15.88, 16.68, 46.75, 47.23);
  T.crate(P, null, 16.2, 47.0, { y: 0.15, colour: '#a98a62', hard: false });
  T.crate(P, null, 16.35, 46.95, { y: 0.49, colour: '#b4946a', hard: false });
  T.sack(P, null, -15.0, 44.8);
  T.sack(P, null, -14.4, 45.0, { colour: '#b8a888' });
  T.barrel(P, null, 14.6, 34.6);

  // --- The pigeons --------------------------------------------------------------------------------------
  const NB = 14;
  const birdGeo = (() => {
    const body = new THREE.SphereGeometry(0.1, 7, 5).scale(1, 0.8, 1.6).translate(0, 0.14, 0);
    const head = new THREE.SphereGeometry(0.055, 6, 4).translate(0, 0.25, -0.13);
    const tail = new THREE.BoxGeometry(0.08, 0.02, 0.14).translate(0, 0.15, 0.17);
    const wing = new THREE.BoxGeometry(0.34, 0.015, 0.12).translate(0, 0.19, 0.0);
    const parts = [body, head, tail, wing].map((g) => (g.index ? g.toNonIndexed() : g));
    for (const g of parts) g.deleteAttribute('uv');
    return mergeGeometries(parts, false);
  })();
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshLambertMaterial({ color: '#8b8f96' }), NB);
  birds.name = 'market:pigeons';
  birds.frustumCulled = false;
  const HOMES = [[-2, 33], [1.5, 33.5], [3, 31.8], [-3.5, 31], [-6, 40], [-1, 41.5], [4.5, 40.2], [7, 39.6], [-4, 48], [0.5, 47.8], [3.5, 48.5], [-13, 40.5], [13.5, 41], [15, 31]];
  const B0 = HOMES.map(([x, z], i) => ({ x, z, y: 0, hx: x, hz: z, yaw: i, vx: 0, vy: 0, vz: 0, fly: 0, t: i * 0.37, peck: 0 }));
  const dummy = new THREE.Object3D();
  function placeBirds() {
    for (let i = 0; i < NB; i++) {
      const b = B0[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.fly ? -0.2 : b.peck, b.yaw, 0);
      dummy.scale.set(b.fly ? 1 + 0.35 * Math.abs(Math.sin(b.t * 18)) : 0.62, 1, 1);
      dummy.updateMatrix();
      birds.setMatrixAt(i, dummy.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
  }
  placeBirds();
  const scatter = (px, pz) => {
    for (const b of B0) {
      if (b.fly) continue;
      const dx = b.x - px;
      const dz = b.z - pz;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 6) continue;
      b.fly = 3 + Math.random() * 3;
      b.vx = (dx / d) * 3;
      b.vz = (dz / d) * 3;
      b.vy = 2.6 + Math.random();
      b.yaw = Math.atan2(-b.vx, -b.vz);
      const h = HOMES[Math.floor(Math.random() * HOMES.length)];
      b.hx = h[0] + (Math.random() - 0.5) * 2;
      b.hz = h[1] + (Math.random() - 0.5) * 2;
    }
  };
  function updateBirds(dt, player) {
    const fast = player && (player.speed || 0) > 3.4;
    if (fast) scatter(player.x, player.z);
    for (const b of B0) {
      b.t += dt;
      if (b.fly > 0) {
        b.fly -= dt;
        if (b.fly > 1.6) {
          b.vy = Math.max(-0.5, b.vy - dt * 0.8);
          b.x += b.vx * dt;
          b.z += b.vz * dt;
          b.y = Math.min(7, b.y + b.vy * dt);
        } else {
          // Coming back down to somewhere to stand.
          const k = Math.min(1, dt * 2.2);
          b.x += (b.hx - b.x) * k;
          b.z += (b.hz - b.z) * k;
          b.y += (0 - b.y) * k;
          b.yaw = Math.atan2(-(b.hx - b.x), -(b.hz - b.z));
          if (b.fly <= 0) {
            b.fly = 0;
            b.y = 0;
          }
        }
      } else {
        // Pecking, and now and then a few steps.
        b.peck = Math.sin(b.t * 5 + b.x) > 0.6 ? 0.5 : 0;
        if (Math.sin(b.t * 0.7 + b.z) > 0.97) {
          b.x += -Math.sin(b.yaw) * dt * 0.3;
          b.z += -Math.cos(b.yaw) * dt * 0.3;
        }
        if (Math.sin(b.t * 0.31 + b.hx) > 0.995) b.yaw += dt * 3;
        if (s.crumbs > 0 && player) {
          const tx = player.x + Math.sin(b.t) * 0.7;
          const tz = player.z + Math.cos(b.t * 1.3) * 0.7;
          const dx = tx - b.x;
          const dz = tz - b.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.5) {
            b.x += (dx / d) * dt * 0.9;
            b.z += (dz / d) * dt * 0.9;
            b.yaw = Math.atan2(-dx, -dz);
          }
        }
      }
    }
    placeBirds();
  }

  // --- Things to use ------------------------------------------------------------------------------------
  const spot = (o) => spots.push({ radius: 2.4, minDot: 0.8, ...o });
  const keeperHere = {}; // filled in by the people below: is the keeper behind the counter?
  const mem = (who, fact) => io.remember?.(who, fact);

  // Grocer.
  const grocerAt = at(G, -0.4, 1.55, -6.3);
  const tillAt = at(G, -1.6, 1.1, -5.3);
  const bell = teller(W.GROCER.bell, { loop: true });
  const grocerSays = teller(W.GROCER.bought, { loop: true });
  spot({ id: 'market:grocer', pos: grocerAt, radius: 2.6, label: () => (keeperHere.grocer ? W.LABELS.grocerTalk : ''), use: () => io.talk?.('grocer', { place: 'market', name: W.SPEAKER.grocer }) });
  spot({
    id: 'market:grocerTill',
    pos: tillAt,
    radius: 2.2,
    label: () => (keeperHere.grocer ? W.LABELS.grocerBuy : W.LABELS.grocerBell),
    use() {
      if (!keeperHere.grocer) {
        io.sound?.chime?.();
        say(bell());
        return;
      }
      shop(W.GROCER, 'market:grocer', () => say(grocerSays(), W.SPEAKER.grocer));
    },
  });
  function shop(def, who, thanks) {
    const cash = io.credits?.() ?? 0;
    io.choose?.({
      title: def.title,
      lines: def.lines,
      options: def.goods.map((g) => ({ id: g.id, label: ITEMS[g.id]?.name || g.id, note: W.PRICE.replace('{n}', String(g.price)), off: cash < g.price ? W.GROCER.poor : '' })),
      onPick(id) {
        const g = def.goods.find((q) => q.id === id);
        if (!g) return;
        if (!io.spend?.(g.price)) return;
        io.bag?.add?.(g.id, 1);
        io.sound?.click?.();
        mem(who, 'bought');
        thanks();
      },
    });
  }
  const tinsT = teller(W.GROCER.tins);
  const loavesT = teller(W.GROCER.loaves);
  const cratesT = teller(W.GROCER.crates);
  spot({ id: 'market:tins', pos: at(G, -3.4, 1.3, -2.8), radius: 2.2, label: W.LABELS.tins, use: () => say(tinsT()) });
  spot({ id: 'market:loaves', pos: at(G, 3.4, 1.2, -2.8), radius: 2.2, label: W.LABELS.loaves, use: () => say(loavesT()) });
  spot({ id: 'market:crates', pos: at(G, -2.7, 0.7, 0.62), radius: 2.2, label: W.LABELS.crates, use: () => say(cratesT()) });
  // The closed shop.
  const closedT = teller(W.CLOSED);
  spot({ id: 'market:hats', pos: at(X, -0.6, 1.2, -0.4), radius: 2.4, label: W.LABELS.closed, use: () => say(closedT()) });
  // Barber.
  const barberAt = at(B, 0.5, 1.55, -3.9);
  anchors['market:barberChair'] = at(B, chairAt[0], 0, chairAt[1]);
  const afterCut = teller(W.BARBER.chair.after, { loop: true });
  const emptyChair = teller(W.BARBER.chair.empty);
  spot({ id: 'market:barber', pos: barberAt, radius: 2.4, label: () => (keeperHere.barber ? W.LABELS.barberTalk : ''), use: () => io.talk?.('barber', { place: 'market', name: W.SPEAKER.barber }) });
  spot({
    id: 'market:barberChair',
    pos: at(B, chairAt[0], 0.8, chairAt[1]),
    radius: 2.2,
    label: W.LABELS.barberChair,
    use() {
      if (!keeperHere.barber) return say(emptyChair());
      const day = io.day?.() ?? s.day;
      if (io.flag?.('market:haircut') === day) return say(W.BARBER.chair.again, W.SPEAKER.barber);
      const paid = io.spend?.(W.BARBER.chair.price);
      if (!paid) say(W.BARBER.chair.free, W.SPEAKER.barber);
      io.sound?.click?.();
      io.wait?.({
        text: W.BARBER.chair.text,
        minutes: 25,
        then: () => {
          io.flag?.('market:haircut', day);
          mem('market:barber', paid ? 'bought' : 'kind');
          say(afterCut(), W.SPEAKER.barber);
        },
      });
    },
  });
  const chartT = teller(W.BARBER.chartAgain);
  let chartSeen = false;
  spot({
    id: 'market:chart',
    pos: at(chartM, 0, 1.6, 0),
    radius: 2.2,
    label: W.LABELS.chart,
    use() {
      if (!chartSeen) {
        chartSeen = true;
        io.read?.({ kind: 'poster', title: W.BARBER.chart.title, lines: W.BARBER.chart.lines });
      } else say(chartT());
    },
  });
  const mirrorT = teller(W.BARBER.mirror);
  spot({ id: 'market:mirror', pos: at(B, chairAt[0], 1.65, -7.79), radius: 3.6, label: W.LABELS.mirror, use: () => say(mirrorT()) });
  // Cafe.
  const cafeAt = at(C, -1.4, 1.55, -6.4);
  const cafeSays = teller(W.CAFE.bought, { loop: true });
  spot({ id: 'market:cafe', pos: cafeAt, radius: 2.6, label: () => (keeperHere.cafe ? W.LABELS.cafeTalk : ''), use: () => io.talk?.('cafe', { place: 'market', name: W.SPEAKER.cafe }) });
  spot({
    id: 'market:cafeTill',
    pos: at(C, 0.6, 1.1, -5.4),
    radius: 2.2,
    label: () => (keeperHere.cafe ? W.LABELS.cafeBuy : ''),
    use: () => shop(W.CAFE, 'market:cafe', () => say(cafeSays(), W.SPEAKER.cafe)),
  });
  const overheard = teller(W.CAFE.overheard, { loop: true, start: Math.floor(rng() * W.CAFE.overheard.length) });
  tables.forEach((p, i) => {
    spot({
      id: `market:cafeTable${i + 1}`,
      pos: p,
      radius: 1.8,
      label: W.LABELS.sit,
      use() {
        if (!open()) {
          io.wait?.({ text: W.CAFE.closed, minutes: 20 });
          return;
        }
        io.wait?.({ text: W.CAFE.sit, minutes: 20, then: () => say(overheard()) });
      },
    });
  });
  const cupsT = teller(W.CAFE.cups);
  const dustyT = teller(W.CAFE.dustyAgain);
  let cupLooks = 0;
  spot({
    id: 'market:cups',
    pos: dustyAt,
    radius: 3.0,
    minDot: 0.9,
    label: W.LABELS.cups,
    use() {
      cupLooks += 1;
      if (cupLooks <= 2) return say(cupsT());
      if (cupLooks === 3) {
        say(W.CAFE.dusty);
        io.number?.('2217');
        return;
      }
      say(dustyT());
    },
  });
  // Stalls.
  const stallT = W.STALLS.map((list) => (list ? teller(list) : null));
  const clocksDiff = teller(W.CLOCKS.different);
  const clocksSame = teller(W.CLOCKS.same);
  STALL.forEach((st, i) => {
    const look = at(st.m, 0, 1.1, -0.45);
    spot({
      id: `market:stall${i + 1}`,
      pos: look,
      radius: 2.2,
      label: i === 3 ? W.LABELS.clocks : W.LABELS.stall,
      use() {
        if (i === 3) {
          if (s.clocksSame) say(clocksSame());
          else say(clocksDiff());
          return;
        }
        say(stallT[i]());
      },
    });
  });
  // Machines.
  const scalesT = teller(W.SCALES.card, { loop: true });
  spot({
    id: 'market:scales',
    pos: at(SC, 0, 1.3, 0),
    radius: 2.2,
    label: W.LABELS.scales,
    use() {
      if (!io.spend?.(1)) return say(W.SCALES.poor);
      io.sound?.blip?.();
      say(scalesT());
    },
  });
  const pctT = teller(W.PERCENTILE.card, { loop: true });
  spot({
    id: 'market:percentile',
    pos: at(PM, 0, 1.3, 0),
    radius: 2.2,
    label: W.LABELS.percentile,
    use() {
      if (!io.spend?.(1)) return say(W.PERCENTILE.poor);
      io.sound?.blip?.();
      const n = 41 + Math.floor((io.rng?.() ?? rng()) * 18);
      io.read?.({ kind: 'paper', title: W.PERCENTILE.title, lines: [pctT().replace('{n}', String(n))], small: true });
    },
  });
  // Loudspeaker.
  const speakerT = {};
  for (const k of Object.keys(W.SPEAKER_LINES)) speakerT[k] = teller(W.SPEAKER_LINES[k], { loop: true });
  const speakerLine = () => {
    const m = io.minutes?.() ?? s.minutes;
    if (m < 360 || m >= 1290) return { text: speakerT.night(), who: '' };
    if (m < 600) return { text: speakerT.morning(), who: W.SPEAKER.speaker };
    if (m < 1080) return { text: speakerT.day(), who: W.SPEAKER.speaker };
    return { text: speakerT.evening(), who: W.SPEAKER.speaker };
  };
  spot({
    id: 'market:speaker',
    pos: V(post.x, 3.2, post.z),
    radius: 4.2,
    minDot: 0.85,
    label: W.LABELS.speaker,
    use() {
      const l = speakerLine();
      say(l.text, l.who);
      if (l.text.includes('2020')) io.number?.('2020');
    },
  });
  // Job board and plinth.
  spot({ id: 'market:board', pos: at(JB, 0, 1.45, 0), radius: 2.4, label: W.LABELS.board, use: () => io.jobs?.() });
  const plinthT = teller(W.PLINTH.again);
  let plaqueRead = false;
  spot({
    id: 'market:plinth',
    pos: V(plinth.x, 0.7, plinth.z - 0.7),
    radius: 2.2,
    label: W.LABELS.plinth,
    use() {
      if (!plaqueRead) {
        plaqueRead = true;
        io.read?.({ kind: 'plaque', title: W.PLINTH.title, lines: W.PLINTH.lines });
      } else say(plinthT());
    },
  });
  // Pigeons, if you have a bun.
  const pigeonT = teller(W.PIGEONS);
  spot({
    id: 'market:pigeons',
    pos: V(0, 0.3, 33.2),
    radius: 3.2,
    minDot: 0.6,
    label: () => (io.bag?.has?.('bun') ? W.LABELS.pigeons : ''),
    use() {
      if (!io.bag?.take?.('bun', 1)) return;
      s.crumbs = 25;
      say(pigeonT());
    },
  });

  // --- People ---------------------------------------------------------------------------------------------
  const hidden = (tools, x, z) => !tools.inView(x, z, 0.45) || tools.distP(x, z) > 32;
  const officialNear = (x, z, r) => {
    const list = io.people?.();
    if (!list || !list.length) return false;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p && p.kind === 'official' && !p.hidden && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) return true;
    }
    return false;
  };
  // A keeper behind a counter: in through the back door at eight, out of it at seven.
  function keeper(id, character, look, door, inside, stand, yaw) {
    const k = { on: false };
    people.push({
      id: `market:${id}`,
      kind: 'keeper',
      opts: { ...PEOPLE.adult(look) },
      character,
      role: 'worker',
      place: 'market',
      errand: 'shop',
      talk: true,
      start(a) {
        k.on = false;
        keeperHere[id] = false;
        a.leg = 0;
      },
      drive(a, dt, tools) {
        const m = tools.minutes;
        const want = m >= HOURS[0] && m < HOURS[1] && !(id === 'barber' && isSunday(tools.day));
        if (want && a.hidden) {
          if (hidden(tools, door.x, door.z)) {
            tools.show(a, door.x, door.z, yaw);
            a.leg = 1;
          }
          return;
        }
        if (a.hidden) return;
        if (want) {
          if (a.leg === 1 && tools.moveTo(a, inside.x, inside.z, 1.1, dt)) a.leg = 2;
          else if (a.leg === 2 && tools.moveTo(a, stand.x, stand.z, 1.0, dt)) a.leg = 3;
          else if (a.leg === 3) {
            a.yawT = yaw;
            if (tools.distP(a.x, a.z) < 4) tools.lookAtPlayer(a, false);
          }
          keeperHere[id] = a.leg === 3;
        } else {
          keeperHere[id] = false;
          if (a.leg === 3 || a.leg === 2) {
            if (tools.moveTo(a, inside.x, inside.z, 1.1, dt)) a.leg = 4;
          } else if (tools.moveTo(a, door.x, door.z, 1.1, dt)) tools.hide(a);
          if (a.leg < 4 && a.leg !== 2 && a.leg !== 3) a.leg = 4;
        }
      },
    });
  }
  // World points from the frames: the back door (just inside), a turn, and the place behind the counter.
  keeper('grocer', 'grocer', 140, at(G, 3.1, 0, -7.6), at(G, 2.6, 0, -6.6), at(G, -0.4, 0, -6.4), Math.PI / 2 + Math.PI);
  keeper('cafe', 'cafe', 152, at(C, 3.3, 0, -7.6), at(C, 2.6, 0, -6.6), at(C, -1.4, 0, -6.5), -Math.PI / 2 + Math.PI);
  keeper('barber', 'barber', 163, at(B, 1.6, 0, -7.6), at(B, 1.3, 0, -6.0), at(B, 0.5, 0, -3.9), Math.PI / 2 + Math.PI);

  // Stall keepers: there while the market is open, gone while nobody sees.
  const MUR = teller(W.MURMUR, { loop: true });
  function stallKeeper(i, look, from, to) {
    const st = STALL[i];
    const p = anchors[`market:stall${i + 1}`];
    const yaw = st.r === 0 ? Math.PI : 0; // facing the customers
    people.push({
      id: `market:stallKeeper${i + 1}`,
      kind: 'keeper',
      opts: { ...PEOPLE.adult(look) },
      character: 'citizen',
      role: 'worker',
      place: 'market',
      errand: 'stall',
      talk: true,
      drive(a, dt, tools) {
        const m = tools.minutes;
        const want = m >= from && m < to && !(i === 0 && isSunday(tools.day));
        if (want && a.hidden && hidden(tools, p.x, p.z)) tools.show(a, p.x, p.z, yaw);
        if (!want && !a.hidden && hidden(tools, a.x, a.z)) tools.hide(a);
        if (!a.hidden) {
          a.yawT = yaw;
          if (tools.distP(a.x, a.z) < 3.5) tools.lookAtPlayer(a, false);
        }
      },
    });
  }
  stallKeeper(0, 171, 480, 1080);
  stallKeeper(3, 177, 540, 1170); // the clocks: he stays later
  stallKeeper(5, 183, 510, 1080);

  // Shoppers: come in from a road, look at two stalls, carry something away.
  const ENTRIES = [V(-3, 0, 23.2), V(4, 0, 23.2), V(-6, 0, 54.8), V(16, 0, 54.8), V(22.5, 0, 25.5)];
  const LEAVE = [V(-40, 0, 23.2), V(40, 0, 23.2), V(-40, 0, 54.8), V(40, 0, 54.8)];
  const CARRY = ['bag', 'box', 'flowers', 'bags', 'bag'];
  function shopper(n, look) {
    const q = { at: 0, plan: [], step: 0, wait: 0, next: 0 };
    people.push({
      id: `market:shopper${n + 1}`,
      kind: 'shopper',
      opts: { ...PEOPLE.adult(look) },
      character: 'citizen',
      role: 'adult',
      place: 'market',
      errand: 'shopping',
      talk: true,
      start(a, { minutes }) {
        q.step = -1;
        q.next = minutes + 5 + n * 17;
      },
      drive(a, dt, tools) {
        const m = tools.minutes;
        const sunday = isSunday(tools.day);
        const hours = m >= 490 + n * 10 && m < (sunday ? 960 : 1200);
        if (a.hidden) {
          if (!hours || m < q.next || (sunday && n > 1)) return;
          const e = ENTRIES[(n * 2 + Math.floor(m / 37)) % ENTRIES.length];
          if (!hidden(tools, e.x, e.z)) return;
          const s1 = (n + Math.floor(m / 11)) % 6;
          const s2 = (s1 + 2 + (n % 3)) % 6;
          q.plan = [anchors[`market:stall${s1 + 1}`], anchors[`market:stall${s2 + 1}`]].map((p, k) => {
            const st = STALL[k ? s2 : s1];
            return V(p.x + (n % 2 ? 0.6 : -0.6), 0, st.z + (st.r === 0 ? 0.75 : -0.75));
          });
          q.plan.push(LEAVE[(n + Math.floor(m / 23)) % LEAVE.length]);
          q.step = 0;
          q.wait = 0;
          tools.setCarry(a, null);
          tools.show(a, e.x, e.z, 0);
          return;
        }
        const goal = q.plan[q.step];
        if (!goal) return;
        if (q.step < 2) {
          if (tools.seek(a, goal.x, goal.z, dt, 1.25)) {
            q.wait += dt;
            tools.lookAt(a, goal.x, 1.0, goal.z + (goal.z < 40 ? -1 : 1), true);
            if (q.wait > 0.5 && q.wait < 0.6 && tools.distP(a.x, a.z) < 6) tools.say(a, MUR(), '');
            if (q.wait > 6 + n) {
              q.step += 1;
              q.wait = 0;
              if (q.step === 2) tools.setCarry(a, CARRY[n % CARRY.length]);
            }
          }
        } else if (tools.seek(a, goal.x, goal.z, dt, 1.3) || (tools.distP(a.x, a.z) > 26 && hidden(tools, a.x, a.z))) {
          if (hidden(tools, a.x, a.z)) {
            tools.hide(a);
            q.next = m + 20 + n * 9;
            q.plan = [];
          }
        }
      },
    });
  }
  shopper(0, 191);
  shopper(1, 197);
  shopper(2, 203);

  // The musician: plays by the benches from ten to six, but not while a grey coat is near.
  const MU = { x: 2.6, z: 49.3 };
  anchors['market:musician'] = V(MU.x, 0, MU.z);
  let musician = null;
  people.push({
    id: 'market:musician',
    kind: 'keeper',
    opts: { ...PEOPLE.adult(211), hat: '#3f4a46' },
    character: 'citizen',
    role: 'adult',
    place: 'market',
    errand: 'music',
    talk: true,
    start(a) {
      musician = a;
      s.playing = false;
    },
    drive(a, dt, tools) {
      musician = a;
      const m = tools.minutes;
      const want = m >= 600 && m < 1080;
      if (want && a.hidden && hidden(tools, MU.x, MU.z)) tools.show(a, MU.x, MU.z, 0);
      if (!want && !a.hidden && hidden(tools, a.x, a.z)) tools.hide(a);
      if (a.hidden) {
        s.playing = false;
        return;
      }
      a.think = (a.think || 0) - dt;
      if (a.think <= 0) {
        a.think = 1;
        s.quiet = officialNear(a.x, a.z, 20);
      }
      s.playing = want && !s.quiet;
      a.yawT = 0;
      if (s.playing) {
        const t = tools.time || 0;
        tools.raise(a, 'L', 1.35, 0.35);
        tools.raise(a, 'R', 1.0 + 0.25 * Math.sin(t * (3 + s.tune)), -0.15);
      } else {
        tools.raise(a, 'L', 0, 0);
        tools.raise(a, 'R', 0, 0);
      }
    },
  });
  const coinT = teller(W.MUSIC.coin, { loop: true });
  const listenT = teller(W.MUSIC.listen, { loop: true });
  spot({
    id: 'market:musician',
    pos: V(MU.x, 1.3, MU.z),
    radius: 2.4,
    bonus: 0.25, // before talking to them
    label: () => (musician && !musician.hidden ? (s.playing && (io.credits?.() ?? 0) > 0 ? W.LABELS.coin : W.LABELS.listen) : ''),
    use() {
      if (!s.playing) return say(W.MUSIC.quiet);
      if (!io.spend?.(1)) {
        say(io.credits?.() > 0 ? listenT() : W.MUSIC.poor);
        return;
      }
      s.tune = (s.tune + 1) % 4;
      io.sound?.tune?.(s.tune);
      mem('market:musician', 'gave');
      say(coinT());
    },
  });

  // --- Footpaths for the passers-by ---------------------------------------------------------------------
  const paths = {
    nodes: {
      'market:n1': { x: -3, z: 25.9 },
      'market:n2': { x: 4, z: 25.9 },
      'market:ne': { x: 21.5, z: 25.9 },
      'market:c1': { x: -3, z: 33 },
      'market:c2': { x: 4, z: 33 },
      'market:mw': { x: -15, z: 40.5 },
      'market:mm': { x: -5, z: 40.5 },
      'market:me': { x: 5, z: 40.5 },
      'market:mx': { x: 15.5, z: 40.5 },
      'market:s1': { x: -5, z: 48 },
      'market:s2': { x: 9.5, z: 48 },
      'market:sw': { x: -5, z: 53.2 },
      'market:se': { x: 9.5, z: 53.2 },
    },
    edges: [
      ['market:n1', 'market:c1'], ['market:n2', 'market:c2'], ['market:n1', 'market:n2'], ['market:n2', 'market:ne'],
      ['market:c1', 'market:c2'], ['market:c1', 'market:mm'], ['market:c2', 'market:me'], ['market:mw', 'market:mm'], ['market:mm', 'market:me'], ['market:me', 'market:mx'],
      ['market:mm', 'market:s1'], ['market:me', 'market:s2'], ['market:s1', 'market:s2'], ['market:s1', 'market:sw'], ['market:s2', 'market:se'],
    ],
    joins: ['market:n1', 'market:n2', 'market:ne', 'market:sw', 'market:se'],
  };

  P.finish();

  return {
    parts: [P],
    groups: [birds],
    spots,
    anchors,
    people,
    paths,
    update(dt, player, now = {}) {
      if (!player) return;
      if (now.minutes != null) s.minutes = now.minutes;
      if (now.day != null) s.day = now.day;
      const dx = player.x - 0;
      const dz = player.z - 39;
      if (dx * dx + dz * dz > 60 * 60) return;
      // The clocks: one evening (Thursday, from six) they all say the same.
      const same = weekday(s.day) === 3 && s.minutes >= 1080;
      if (same !== s.clocksSame) {
        s.clocksSame = same;
        clockMeshes.mesh.material.map = same ? clockMeshes.same : clockMeshes.diff;
      }
      if (s.crumbs > 0) s.crumbs -= dt;
      updateBirds(dt, player);
      // Now and then the loudspeaker says something, if the player is near enough to hear.
      s.sayT -= dt;
      if (s.sayT <= 0) {
        s.sayT = 70 + rng() * 60;
        const near = Math.hypot(player.x - post.x, player.z - post.z) < 18;
        if (near && s.minutes >= 420 && s.minutes < 1260) {
          const l = speakerLine();
          if (l.who) say(l.text, l.who);
        }
      }
    },
    reset({ day = 1, minutes = 480 } = {}) {
      s.day = day;
      s.minutes = minutes;
      s.crumbs = 0;
      s.sayT = 40;
      for (const b of B0) {
        b.x = b.hx = HOMES[B0.indexOf(b)][0];
        b.z = b.hz = HOMES[B0.indexOf(b)][1];
        b.y = 0;
        b.fly = 0;
      }
      placeBirds();
    },
  };
}
