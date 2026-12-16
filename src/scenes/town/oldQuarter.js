import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DOOR, FONT, makeCanvas, toTexture, seededRandom, worldUV, fitFont } from '../props/cityKit.js';
import { OLD_WALLS, OLD_TRIMS, OLD_DOORS, OLD_ROOFS, WHITE, tint } from './townKit.js';
import { LOTS } from './townPlan.js';
import { PEOPLE } from '../props/people.js';
import { weekday } from '../../game/week.js';
import * as W from '../../data/town/oldQuarter.js';

// The Old Quarter: the last streets that have not been renewed. Every house a different colour,
// height and roof; crooked lanes (made by setbacks), a small square with a tree, the last working
// drinking fountain and a chess game that moves once a day. At the east edge, facing West Avenue,
// the white has begun: three houses white up to a line, and their doors can be painted back after dark.
//
//   lanes:   west lane z 36.5..40 (x -103.5..-79)   north lane x -74..-70.5 (z 24.5..32)
//            square x -79..-60, z 32..47             south lane x -68.5..-65 (z 47..53.5)
//            east lane z 38.5/39.5..42/43 (x -60..-38.5)
//   The ground between the houses is all walkable; the houses' own colliders shape the lanes.

const LOT = LOTS.oldQuarter;
const N = Math.PI; // front faces north
const S = 0;
const E = Math.PI / 2;
const CX = (LOT.x0 + LOT.x1) / 2;
const CZ = (LOT.z0 + LOT.z1) / 2;
const RED = ['#a63a2c', '#b2402f', '#9c3328'];
const OWN = 'oldQuarter:own'; // doors that are ours, taken back out of kit.doors

// --- Canvas: one atlas for every sign, the mosaic, notices and the barber's stripes ---------------
// [x0, y0, x1, y1] in pixels of a 1024 x 1024 canvas.
const A = {
  mosaic: [0, 0, 1024, 448],
  fish: [0, 448, 256, 704],
  moon: [256, 448, 512, 704],
  boot: [512, 448, 768, 704],
  pole: [768, 448, 1024, 704],
  notice: [0, 704, 256, 960],
  torn: [256, 704, 512, 960],
  card: [512, 704, 768, 960],
  chess: [768, 704, 896, 832],
  note: [896, 704, 1024, 832],
};

function drawAtlas() {
  const [c, g] = makeCanvas(1024, 1024);
  g.clearRect(0, 0, 1024, 1024);
  const rnd = seededRandom(1907);
  // The mosaic: small tiles, every one different, and the words along the top.
  const [mx, my, mw, mh] = [0, 0, 1024, 448];
  g.fillStyle = '#d9cfb8';
  g.fillRect(mx, my, mw, mh);
  const TILE = ['#2f6f8f', '#d8a021', '#a63a2c', '#3f7f5f', '#e8dcc0', '#7b4a8a', '#1d6a72', '#c9775a', '#f0e6cf', '#5b7fb0', '#8fa97f', '#b2456e'];
  const t = 32;
  for (let y = 64; y < mh - 4; y += t) {
    for (let x = 0; x < mw; x += t) {
      const col = TILE[Math.floor(rnd() * TILE.length)];
      g.fillStyle = col;
      g.fillRect(x + 2, y + 2, t - 4, t - 4);
      const k = Math.floor(rnd() * 7);
      g.fillStyle = rnd() < 0.5 ? '#f4efe2' : '#22313a';
      g.globalAlpha = 0.85;
      if (k === 0) g.fillRect(x + 8, y + 8, t - 16, t - 16);
      else if (k === 1) {
        g.beginPath();
        g.arc(x + t / 2, y + t / 2, 8, 0, 6.3);
        g.fill();
      } else if (k === 2) {
        g.beginPath();
        g.moveTo(x + 4, y + t - 4);
        g.lineTo(x + t / 2, y + 4);
        g.lineTo(x + t - 4, y + t - 4);
        g.fill();
      } else if (k === 3) {
        g.fillRect(x + 4, y + t / 2 - 2, t - 8, 4);
        g.fillRect(x + t / 2 - 2, y + 4, 4, t - 8);
      } else if (k === 4) {
        // a small fish
        g.beginPath();
        g.ellipse(x + t / 2 - 2, y + t / 2, 9, 5, 0, 0, 6.3);
        g.moveTo(x + t / 2 + 6, y + t / 2);
        g.lineTo(x + t - 4, y + t / 2 - 6);
        g.lineTo(x + t - 4, y + t / 2 + 6);
        g.fill();
      }
      g.globalAlpha = 1;
      if (rnd() < 0.05) {
        g.strokeStyle = '#3a3630';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x + 3, y + 5 + rnd() * 20);
        g.lineTo(x + t - 3, y + 5 + rnd() * 20);
        g.stroke();
      }
    }
  }
  // A band of plain tiles with the words in them.
  g.fillStyle = '#efe6cf';
  g.fillRect(0, 0, mw, 64);
  g.fillStyle = '#1f4e79';
  g.fillRect(0, 56, mw, 8);
  g.fillStyle = '#1f3b5c';
  fitFont(g, W.TILES.top, 40, mw - 40, 'bold');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(W.TILES.top, mw / 2, 30);
  g.strokeStyle = 'rgba(80,70,60,0.35)';
  g.lineWidth = 2;
  for (let x = 0; x < mw; x += 64) g.strokeRect(x, 0, 64, 56);

  // House signs on painted boards.
  const board = ([x0, y0], bg) => {
    g.fillStyle = bg;
    g.fillRect(x0 + 6, y0 + 6, 244, 244);
    g.strokeStyle = '#3a2a1c';
    g.lineWidth = 8;
    g.strokeRect(x0 + 10, y0 + 10, 236, 236);
  };
  board(A.fish, '#2f5d6e');
  g.fillStyle = '#e8a23a';
  g.beginPath();
  g.ellipse(110, 576, 70, 40, 0, 0, 6.3);
  g.fill();
  g.beginPath();
  g.moveTo(170, 576);
  g.lineTo(225, 536);
  g.lineTo(225, 616);
  g.fill();
  g.fillStyle = '#1b1b1b';
  g.beginPath();
  g.arc(72, 566, 7, 0, 6.3);
  g.fill();
  g.strokeStyle = '#f0e6cf';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(60, 520, 8, 0, 6.3);
  g.stroke();
  board(A.moon, '#24304a');
  g.fillStyle = '#f2d36b';
  g.beginPath();
  g.arc(384, 576, 80, 0, 6.3);
  g.fill();
  g.fillStyle = '#24304a';
  g.beginPath();
  g.arc(420, 556, 74, 0, 6.3);
  g.fill();
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) g.fillRect(270 + rnd() * 210, 470 + rnd() * 200, 4, 4);
  board(A.boot, '#c9b48a');
  g.fillStyle = '#6b3f22';
  g.fillRect(580, 500, 70, 120);
  g.fillRect(580, 590, 140, 50);
  g.beginPath();
  g.arc(720, 615, 25, -1.6, 1.6);
  g.fill();
  g.fillStyle = '#2a1a10';
  g.fillRect(570, 640, 160, 12);
  g.strokeStyle = '#efe6cf';
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(585, 520 + i * 20);
    g.lineTo(645, 530 + i * 20);
    g.stroke();
  }
  // The barber's stripes: red, white, blue, slanting.
  g.save();
  g.beginPath();
  g.rect(768, 448, 256, 256);
  g.clip();
  g.fillStyle = '#f4f1ea';
  g.fillRect(768, 448, 256, 256);
  for (let i = -6; i < 12; i++) {
    g.fillStyle = i % 2 ? '#b8322a' : '#2a4f8f';
    g.beginPath();
    const x = 768 + i * 43;
    g.moveTo(x, 704);
    g.lineTo(x + 22, 704);
    g.lineTo(x + 22 + 256, 448);
    g.lineTo(x + 256, 448);
    g.fill();
  }
  g.restore();
  // The printed notice on the yellow door.
  const [nx, ny] = A.notice;
  g.fillStyle = '#f4f2ea';
  g.fillRect(nx + 20, ny + 10, 216, 236);
  g.fillStyle = '#222';
  g.textAlign = 'center';
  const lines = W.NOTICE.lines;
  lines.forEach((s, i) => {
    if (!s) return;
    fitFont(g, s, i === 3 ? 16 : 22, 190, i === 3 ? 'normal' : 'bold');
    g.fillText(s, nx + 128, ny + 60 + i * 40);
  });
  g.fillStyle = '#b0302a';
  g.beginPath();
  g.arc(nx + 128, ny + 22, 5, 0, 6.3);
  g.fill();
  // The torn notice: only the right half is left.
  const [tx, ty] = A.torn;
  g.fillStyle = '#ebe3cc';
  g.beginPath();
  g.moveTo(tx + 236, ty + 8);
  g.lineTo(tx + 236, ty + 248);
  let yy = ty + 248;
  let xx = tx + 110;
  g.lineTo(xx, yy);
  while (yy > ty + 8) {
    yy -= 10 + rnd() * 14;
    xx = tx + 96 + rnd() * 28;
    g.lineTo(xx, Math.max(ty + 8, yy));
  }
  g.closePath();
  g.fill();
  g.fillStyle = '#2a2622';
  g.textAlign = 'right';
  W.TORN.poster.forEach((s, i) => {
    fitFont(g, s, i === 0 ? 34 : i === 4 ? 40 : 18, 120, 'bold');
    g.fillText(s, tx + 228, ty + 40 + i * (i === 4 ? 46 : 38));
  });
  // A grey smudge where the photograph was.
  g.fillStyle = 'rgba(90,90,90,0.35)';
  g.fillRect(tx + 120, ty + 64, 40, 50);
  // The card in her window.
  const [cx, cy] = A.card;
  g.fillStyle = '#efe2c4';
  g.fillRect(cx + 16, cy + 60, 224, 136);
  g.fillStyle = '#3a2f6b';
  g.textAlign = 'center';
  W.CARD.lines.forEach((s, i) => {
    fitFont(g, s, i ? 18 : 34, 200, i ? 'normal' : 'bold');
    g.fillText(s, cx + 128, cy + 100 + i * 50);
  });
  // A chessboard, seen from above.
  const [bx, by] = A.chess;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    g.fillStyle = (i + j) % 2 ? '#5a3c26' : '#e4d2ad';
    g.fillRect(bx + i * 16, by + j * 16, 16, 16);
  }
  // A folded note.
  const [ox, oy] = A.note;
  g.fillStyle = '#f6f1e2';
  g.fillRect(ox + 8, oy + 20, 112, 88);
  g.fillStyle = '#2b3a55';
  g.font = `italic 16px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(W.GIFT.lines[0], ox + 64, oy + 60);
  return toTexture(c);
}

function cobbleTexture() {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#8f8576';
  g.fillRect(0, 0, 256, 256);
  const rnd = seededRandom(41);
  const STONES = ['#b9ad98', '#a89f8e', '#c2b59d', '#9d968a', '#b4a184', '#aaa294', '#bfb6a6', '#a39079'];
  for (let row = 0; row < 8; row++) {
    let x = row % 2 ? -14 : 0;
    while (x < 256) {
      const w = 26 + rnd() * 12;
      g.fillStyle = STONES[Math.floor(rnd() * STONES.length)];
      const y = row * 32 + 3 + rnd() * 2;
      g.beginPath();
      if (g.roundRect) g.roundRect(x + 2, y, w - 4, 26 + rnd() * 2, 7);
      else g.rect(x + 2, y, w - 4, 26);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(x + 6, y + 3, w - 14, 4);
      x += w;
    }
  }
  return toTexture(c, true);
}

// Texture coordinates of a geometry squeezed into one region of the atlas.
function toRegion(geo, [x0, y0, x1, y1]) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / 1024, 1 - (y0 + (1 - uv.getY(i)) * (y1 - y0)) / 1024);
  uv.needsUpdate = true;
  return geo;
}

// A cycle of answers: each call gives the next one.
function cycle(list) {
  let i = 0;
  return () => list[i++ % list.length];
}

const isDark = (m) => m >= 19 * 60 || m < 6 * 60 + 30;
const isEvening = (m) => m >= 18 * 60 || m < 6 * 60;

export function buildOldQuarter(kit, { io, rng = Math.random, tools: T }) {
  const P = kit.part('oldQuarter');
  const F = (x, z, r) => kit.frame(x, z, r);
  const R = seededRandom(1312);
  const pick = (list) => list[Math.floor(R() * list.length) % list.length];
  const atlasTex = kit.keepTex(drawAtlas());
  kit.mat('oldQuarter:atlas', '#ffffff', { map: atlasTex, alphaTest: 0.5 });
  kit.mat('oldQuarter:cobbles', '#ffffff', { map: kit.keepTex(cobbleTexture()) });
  const at = (m, x, y, z) => kit.worldOf(m, x, y, z);
  // A picture from the atlas on a plane facing local +Z (or -Z), in the frame m.
  const picture = (region, w, h, x, y, z, m, turn = 0) => {
    const g = toRegion(new THREE.PlaneGeometry(w, h), region);
    if (turn) g.rotateY(turn);
    g.translate(x, y, z);
    if (m) g.applyMatrix4(m);
    return P.push('oldQuarter:atlas', g);
  };

  // --- The ground ---
  P.push('oldQuarter:cobbles', worldUV(new THREE.PlaneGeometry(LOT.x1 - LOT.x0, LOT.z0 - LOT.z1).rotateX(-Math.PI / 2).translate(CX, 0.005, CZ), 1.4, 1.4, 'xz'));

  // --- Houses ---
  // A house by the edges of its plot: along x (fronts north or south) or along z (fronts east).
  let hn = 0;
  const homes = {};
  const built = []; // every house's ground, for the walkable ground
  function home(key, a0, a1, front, back, rot, o = {}) {
    hn += 1;
    const w = a1 - a0;
    const d = Math.abs(back - front);
    const c = (a0 + a1) / 2;
    const m = rot === E ? F(front, c, rot) : F(c, front, rot);
    const wall = o.wall || OLD_WALLS[(hn * 3) % OLD_WALLS.length];
    const opt = {
      w, d, floors: 2, floorH: 2.9, wall, trim: o.trim || pick(['#f0e6cf', '#e8dcc0', '#efe9dc', '#d9cdb2']),
      shutters: hn % 2 ? null : OLD_TRIMS[(hn * 5) % OLD_TRIMS.length], roof: ['gable', 'gableFront', 'gable', 'shed', 'gable'][hn % 5],
      roofColour: OLD_ROOFS[hn % OLD_ROOFS.length], rise: 1.3 + (hn % 4) * 0.35, cols: w < 4.6 ? 1 : w < 6.5 ? 2 : 3, bars: 1,
      chimney: hn % 3 === 0 ? 1 : 0, flowers: hn % 4 === 1 ? ['#d7607a', '#e8c547', '#f0ece0'] : null, band: hn % 5 === 2 ? '#e8dcc0' : null,
      curtain: pick(['#ece5d6', '#e9d9b0', '#f1e0e0', '#dfe8e0', '#ece5d6']), plinth: pick(['#8f8576', '#a49a88', '#7f7468']),
      door: { col: hn % 2 ? 0 : Math.max(0, (o.cols || (w < 4.6 ? 1 : w < 6.5 ? 2 : 3)) - 1), color: OLD_DOORS[(hn * 7) % OLD_DOORS.length] },
      ...o,
    };
    const got = T.house(P, m, opt);
    const p0 = at(m, -w / 2, 0, 0);
    const p1 = at(m, w / 2, 0, -d);
    built.push({ minX: Math.min(p0.x, p1.x), maxX: Math.max(p0.x, p1.x), minZ: Math.min(p0.z, p1.z), maxZ: Math.max(p0.z, p1.z) });
    homes[key] = { m, w, d, got, opt };
    return homes[key];
  }
  // A door of our own in a house's doorway: the opening is the kit's, the leaf is ours.
  function ownDoor(h) {
    const i = kit.doors.findIndex((q) => q.id === OWN);
    if (i >= 0) kit.doors.splice(i, 1);
    return h.got.doorX;
  }
  const own = (extra = {}) => ({ door: { col: 0, id: OWN }, ...extra });

  // North row on Middle Road (fronts north).
  home('a1', -103.5, -98.3, 24.5, 30, N, { floors: 2, wall: OLD_WALLS[0] });
  home('a2', -98.3, -93.9, 25.1, 30, N, { floors: 3, floorH: 2.7, wall: OLD_WALLS[3], roof: 'gableFront', rise: 2.0 });
  const barber = home('a3', -93.9, -87.9, 24.7, 30, N, { wall: '#e3cfa4', curtain: '#f1e0e0', roof: 'gable' });
  home('a4', -87.9, -83.1, 25.4, 30, N, { floors: 1, floorH: 3.2, wall: OLD_WALLS[6], roof: 'gableFront', rise: 2.3 });
  home('a5', -83.1, -79, 24.8, 30, N, { floors: 3, floorH: 2.6, wall: OLD_WALLS[9], roof: 'shed' });
  home('a6', -79, -74, 24.5, 32, N, { wall: '#c9775a', floors: 2, floorH: 3.1, roof: 'gable', chimney: 1 });
  home('b1', -70.5, -65.5, 24.9, 32, N, { wall: OLD_WALLS[4], floors: 3, floorH: 2.7, roof: 'gable' });
  home('b2', -65.5, -60.9, 24.5, 32, N, { wall: OLD_WALLS[7], floors: 2 });
  home('b3', -60.9, -54.7, 25.2, 31, N, { wall: OLD_WALLS[5], floors: 2, floorH: 3.0, roof: 'gableFront' });
  home('b4', -54.7, -50.2, 24.7, 31, N, { wall: OLD_WALLS[2], floors: 3, floorH: 2.6 });
  home('b5', -50.2, -44.5, 24.5, 31, N, { wall: OLD_WALLS[8], floors: 2, roof: 'gable' });

  // The west lane, north side (fronts south).
  home('c1', -103.5, -98, 36.5, 30, S, { wall: OLD_WALLS[1], floors: 2 });
  const wife = home('c2', -98, -93.8, 36.0, 30, S, own({ wall: '#e9d9b0', cols: 2, floors: 2, floorH: 2.8, shutters: '#2f5d50', litUp: (f, i) => f === 0 && i === 1, roof: 'gable' }));
  const moon = home('c3', -93.8, -87.5, 36.5, 30, S, { wall: OLD_WALLS[3], floors: 3, floorH: 2.6, roof: 'gableFront' });
  const yellow = home('c4', -87.5, -83, 35.7, 30, S, own({ wall: '#a9b7a0', cols: 2, floors: 2, roof: 'shed' }));
  const fish = home('c5', -83, -79, 36.2, 30, S, { wall: OLD_WALLS[0], floors: 2, floorH: 3.1, cols: 1 });
  // The west lane, south side (fronts north).
  home('d1', -103.5, -98.7, 40, 46.5, N, { wall: OLD_WALLS[6], floors: 2 });
  const boot = home('d2', -98.7, -92.9, 40.4, 46.5, N, { wall: OLD_WALLS[9], floors: 3, floorH: 2.7 });
  home('d3', -92.9, -88.6, 40, 46.5, N, { wall: OLD_WALLS[1], floors: 2, roof: 'gableFront' });
  home('d4', -88.6, -85, 40.6, 46.5, N, { wall: OLD_WALLS[4], floors: 2, floorH: 2.6, cols: 1 });
  // On the square, fronting east: the radio and the wind chime.
  const radio = home('sq1', 40, 47, -79, -85, E, { wall: '#7f9fb5', floors: 3, floorH: 2.7, cols: 2, roof: 'gable', shutters: '#f0e6cf' });
  // Lower Road, fronts south (the backs have windows on the square and the south lane).
  home('e1', -103.5, -97.5, 53.5, 46.5, S, { wall: OLD_WALLS[2], floors: 2 });
  home('e2', -97.5, -93.4, 53, 46.5, S, { wall: OLD_WALLS[5], floors: 3, floorH: 2.6 });
  home('e3', -93.4, -88.4, 53.5, 46.5, S, { wall: OLD_WALLS[7], floors: 2, roof: 'gableFront' });
  home('e4', -88.4, -84, 53.2, 46.5, S, { wall: OLD_WALLS[8], floors: 2 });
  home('e5', -84, -79, 53.5, 47, S, { wall: OLD_WALLS[3], floors: 2, floorH: 3.0 });
  home('e6', -79, -73.8, 53.5, 47, S, { wall: OLD_WALLS[0], floors: 2, roof: 'gable' });
  home('e7', -73.8, -68.5, 53.3, 47, S, { wall: OLD_WALLS[6], floors: 3, floorH: 2.6 });
  home('e8', -65, -60, 53.5, 47, S, { wall: OLD_WALLS[1], floors: 2, roof: 'gableFront' });
  // The east lane: north side (fronts south) and south side (fronts north), and Lower Road behind.
  home('f1', -60, -55.2, 38.5, 31, S, { wall: '#d8b64c', floors: 2, roof: 'gable' });
  home('f2', -55.2, -50, 38.8, 31, S, { wall: OLD_WALLS[9], floors: 2, floorH: 2.7 });
  const shelfHouse = home('f3', -50, -44.5, 39.5, 31, S, { wall: OLD_WALLS[2], floors: 2, roof: 'shed' });
  home('g1', -60, -54.5, 42, 48, N, { wall: OLD_WALLS[5], floors: 3, floorH: 2.6 });
  home('g2', -54.5, -50, 42.3, 48, N, { wall: OLD_WALLS[0], floors: 2, cols: 2 });
  home('g3', -50, -44.5, 43, 48, N, { wall: OLD_WALLS[3], floors: 2, roof: 'gableFront' });
  home('h1', -60, -55, 53.5, 48, S, { wall: OLD_WALLS[4], floors: 2 });
  home('h2', -55, -50.5, 53.1, 48, S, { wall: OLD_WALLS[6], floors: 3, floorH: 2.6 });
  home('h3', -50.5, -44.5, 53.5, 48, S, { wall: OLD_WALLS[8], floors: 2 });

  // The renewal, on West Avenue: white up to a line, which stops in the middle of a window.
  const LINE = 4.45;
  const white = [
    home('w1', 24.5, 31, -38.5, -44.5, E, own({ wall: '#d9a15f', half: { y: LINE, below: WHITE, above: '#d9a15f' }, shutters: null, cols: 2, curtain: '#eeeeea', roof: 'gable', roofColour: OLD_ROOFS[0] })),
    home('w2', 31, 39.5, -38.5, -44.5, E, own({ wall: '#8fa97f', half: { y: LINE, below: WHITE, above: '#8fa97f' }, shutters: null, cols: 3, curtain: '#eeeeea', roof: 'gableFront', roofColour: OLD_ROOFS[2], door: { col: 1, id: OWN } })),
    home('w3', 43, 49.5, -38.5, -44.5, E, own({ wall: '#c98f9a', half: { y: LINE, below: WHITE, above: '#c98f9a' }, shutters: null, cols: 2, curtain: '#eeeeea', roof: 'gable', roofColour: OLD_ROOFS[1], flowers: ['#d7607a', '#f0ece0'] })),
  ];

  // --- Doors of our own ---
  const leaf = (m, x, colour, knob = '#c9a63a') => {
    T.box(P, 'wood', colour, DOOR.w - 0.04, DOOR.h - 0.02, 0.05, x, DOOR.sill + DOOR.h / 2, -0.09, m);
    for (const y of [0.75, 1.6]) T.box(P, 'wood', T.tone(colour, 0.86), 0.6, 0.6, 0.02, x, DOOR.sill + y, -0.06, m);
    T.box(P, 'metal', knob, 0.06, 0.06, 0.06, x + 0.34, DOOR.sill + 1.0, -0.04, m);
  };
  const wifeX = ownDoor(wife);
  leaf(wife.m, wifeX, '#2f6b4f');
  const yellowX = ownDoor(yellow);
  leaf(yellow.m, yellowX, '#e0b13a', '#6b4a22');
  picture(A.notice, 0.36, 0.36, yellowX, 1.5, -0.035, yellow.m);
  const whiteX = white.map((h) => ownDoor(h));

  // The white doors are one moving mesh with a colour per door, so they can be painted back.
  const doorGroup = new THREE.Group();
  doorGroup.name = 'oldQuarter:doors';
  const doorParts = [];
  const doorRange = [];
  let vtx = 0;
  white.forEach((h, i) => {
    const gs = [new THREE.BoxGeometry(DOOR.w - 0.04, DOOR.h - 0.02, 0.05).translate(whiteX[i], DOOR.sill + DOOR.h / 2, -0.09)];
    for (const y of [0.75, 1.6]) gs.push(new THREE.BoxGeometry(0.6, 0.6, 0.02).translate(whiteX[i], DOOR.sill + y, -0.06));
    const g = mergeGeometries(gs.map((q) => q.toNonIndexed()));
    gs.forEach((q) => q.dispose());
    g.applyMatrix4(h.m);
    doorRange.push([vtx, g.attributes.position.count]);
    vtx += g.attributes.position.count;
    doorParts.push(tint(g, WHITE));
  });
  const doorGeo = mergeGeometries(doorParts);
  doorParts.forEach((g) => g.dispose());
  const doorMesh = new THREE.Mesh(doorGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  doorMesh.name = 'oldQuarter:doors';
  doorMesh.userData.still = true; // only ever repainted: the hitbox audit counts it as scenery
  doorGroup.add(doorMesh);
  const doorCol = new THREE.Color();
  function colourDoor(i, colour) {
    doorCol.set(colour);
    const a = doorGeo.attributes.color;
    const [from, n] = doorRange[i];
    for (let k = from; k < from + n; k++) a.setXYZ(k, doorCol.r, doorCol.g, doorCol.b);
    a.needsUpdate = true;
  }
  // The gift on the step of the first white door: a bun on a folded note.
  const giftGeo = mergeGeometries([
    tint(new THREE.SphereGeometry(0.09, 8, 6).scale(1, 0.6, 1).translate(0, 0.17, 0).toNonIndexed(), '#c58a45'),
    tint(new THREE.BoxGeometry(0.2, 0.01, 0.15).translate(0, 0.125, 0).toNonIndexed(), '#f3ecd8'),
  ]);
  const gift = new THREE.Mesh(giftGeo, doorMesh.material);
  gift.name = 'oldQuarter:gift';
  const giftAt = at(white[0].m, whiteX[0] - 0.35, 0, 0.12);
  gift.position.set(giftAt.x, 0, giftAt.z);
  gift.visible = false;
  doorGroup.add(gift);

  // --- On the fronts ---
  // The tiled wall on the back of a6, facing the square.
  const tm = F(-76.5, 32, S);
  picture(A.mosaic, 4.6, 2.01, 0, 1.45, 0.025, tm);
  T.box(P, 'stone', '#e8dcc0', 4.8, 0.08, 0.1, 0, 2.5, 0.05, tm);
  T.box(P, 'stone', '#8f8576', 4.8, 0.42, 0.07, 0, 0.21, 0.035, tm);
  // Hand-painted signs hung from brackets, instead of numbers.
  function hangSign(h, x, region) {
    const m = h.m;
    T.bar(P, 'metal', '#2f3234', 0.018, [x, 2.95, 0], [x, 2.95, 0.72], m);
    T.bar(P, 'metal', '#2f3234', 0.012, [x, 2.65, 0], [x, 2.95, 0.4], m);
    picture(region, 0.52, 0.52, x + 0.012, 2.62, 0.46, m, Math.PI / 2);
    picture(region, 0.52, 0.52, x - 0.012, 2.62, 0.46, m, -Math.PI / 2);
    T.box(P, 'wood', '#3a2a1c', 0.018, 0.56, 0.56, x, 2.62, 0.46, m);
    return at(m, x, 2.62, 0.46);
  }
  const fishAt = hangSign(fish, 1.1, A.fish);
  const moonAt = hangSign(moon, moon.got.doorX + 0.95, A.moon);
  const bootAt = hangSign(boot, boot.got.doorX - 0.95, A.boot);
  // The barber's pole on a house that is a home now.
  const pm = barber.m;
  const px = barber.got.doorX + 0.85;
  P.push('oldQuarter:atlas', toRegion(new THREE.CylinderGeometry(0.075, 0.075, 0.8, 10, 1, true), A.pole).translate(px, 2.3, 0.2).applyMatrix4(pm));
  for (const y of [1.88, 2.72]) T.rod(P, 'metal', '#d8d4c8', 0.095, 0.06, px, y, 0.2, pm);
  T.put(P, 'metal', '#d8d4c8', new THREE.SphereGeometry(0.08, 8, 6).translate(px, 2.78, 0.2), pm);
  T.bar(P, 'metal', '#2f3234', 0.015, [px, 2.3, 0], [px, 2.3, 0.13], pm);
  const poleAt = at(pm, px, 2.3, 0.2);
  // Her window: a lamp, a telephone, the card.
  const wm = wife.m;
  const wx = -wife.w / 2 + (wife.w / 2) * 1.5; // the ground floor window beside the door
  T.box(P, 'plain', '#1d1f22', 0.2, 0.09, 0.1, wx - 0.22, 1.04, -0.065, wm);
  T.box(P, 'plain', '#1d1f22', 0.2, 0.04, 0.05, wx - 0.22, 1.11, -0.065, wm);
  T.rod(P, 'metal', '#5d4a3a', 0.012, 0.3, wx + 0.3, 1.14, -0.065, wm);
  T.put(P, 'glow', '#f2c27a', new THREE.CylinderGeometry(0.05, 0.09, 0.14, 8).translate(wx + 0.3, 1.33, -0.065), wm);
  picture(A.card, 0.26, 0.26, wx + 0.02, 1.2, -0.04, wm);
  const cardAt = at(wm, wx + 0.02, 1.2, 0);
  const greenAt = at(wm, wifeX, 1.3, 0.05);
  const noticeAt = at(yellow.m, yellowX, 1.55, 0.05);
  // Flower pots and a boot scraper by the doors that are lived in.
  T.planter(P, wm, wifeX - 0.85, 0.3, { w: 0.5, d: 0.34, h: 0.4, colour: '#9b5a43', colours: ['#d7607a', '#f0ece0'] });
  T.planter(P, yellow.m, yellowX + 0.85, 0.28, { w: 0.46, d: 0.3, h: 0.36, colour: '#7b5a3c', colours: ['#e8c547', '#8f6fb0'] });
  T.planter(P, fish.m, -1.3, 0.28, { w: 0.5, d: 0.3, h: 0.42, colour: '#86503f', colours: ['#d7607a', '#e8c547'] });

  // The torn notice, on the side of a6 along the north lane.
  const nm = F(-74, 27.3, E);
  picture(A.torn, 0.5, 0.5, 0, 1.55, 0.03, nm);
  const tornAt = at(nm, 0, 1.55, 0.06);

  // The radio in an upper window on the square.
  const rm = radio.m;
  const rx = radio.w / 4;
  T.box(P, 'wood', '#6b4a2c', 0.34, 0.2, 0.1, rx, 2.7 + 1.62 - 0.55, -0.06, rm);
  T.box(P, 'plain', '#d9c9a0', 0.12, 0.1, 0.01, rx - 0.08, 2.7 + 1.62 - 0.55, -0.005, rm);
  const radioAt = at(rm, rx, 2.7 + 1.62, 0.1);
  // The wind chime at the corner of the same house.
  const cm = F(-79, 40, E);
  T.bar(P, 'metal', '#2f3234', 0.015, [-0.15, 2.7, 0], [-0.15, 2.7, 0.5], cm);
  T.rod(P, 'wood', '#8a6a47', 0.07, 0.03, -0.15, 2.5, 0.48, cm, 8);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const len = 0.22 + ((i * 3) % 7) * 0.04;
    T.rod(P, 'metal', '#c8c4b8', 0.008, len, -0.15 + Math.cos(a) * 0.055, 2.46 - len / 2, 0.48 + Math.sin(a) * 0.055, cm, 5);
  }
  const chimeAt = at(cm, -0.15, 2.35, 0.48);

  // Wall lamps, no two alike.
  T.wallLamp(P, homes.c1.m, { x: 0.6, y: 2.55 });
  T.wallLamp(P, homes.d3.m, { x: -0.7, y: 2.5, colour: '#4f6b57' });
  T.wallLamp(P, homes.f2.m, { x: 0.5, y: 2.6, colour: '#6b4a3a' });
  T.wallLamp(P, homes.b2.m, { x: 0, y: 2.7 });
  T.wallLamp(P, homes.e3.m, { x: 0.8, y: 2.6 });
  const lantern = (m, x, y) => {
    T.bar(P, 'metal', '#2a2c2e', 0.015, [x, y + 0.35, 0], [x, y + 0.35, 0.32], m);
    T.box(P, 'glow', '#f6dc9c', 0.16, 0.24, 0.16, x, y + 0.1, 0.32, m);
    for (const s of [-1, 1]) for (const t of [-1, 1]) T.box(P, 'metal', '#2a2c2e', 0.02, 0.28, 0.02, x + s * 0.09, y + 0.1, 0.32 + t * 0.09, m);
    T.put(P, 'metal', '#2a2c2e', new THREE.ConeGeometry(0.14, 0.12, 4).rotateY(Math.PI / 4).translate(x, y + 0.29, 0.32), m);
  };
  const globe = (m, x, y) => {
    T.bar(P, 'metal', '#8a6a2f', 0.015, [x, y, 0], [x, y + 0.1, 0.26], m);
    T.put(P, 'glow', '#fbecc6', new THREE.SphereGeometry(0.12, 10, 8).translate(x, y - 0.02, 0.3), m);
  };
  lantern(homes.c3.m, -1.6, 2.4);
  lantern(homes.g1.m, 0.9, 2.45);
  lantern(tm, 2.0, 2.65);
  globe(homes.d1.m, 0.3, 2.55);
  globe(homes.a3.m, -1.6, 2.6);
  globe(homes.e7.m, 1.2, 2.5);
  lantern(radio.m, -2.5, 2.4);

  // --- Side walls and backs that face a lane or the square: windows, a back door ---
  // face: the way the wall looks ('e' +x, 'w' -x, 's' +z, 'n' -z); c: where the wall is; at: along it.
  const ROT = { e: E, w: -Math.PI / 2, s: S, n: N };
  const frameOn = (face, c, at) => (face === 'e' || face === 'w' ? F(c, at, ROT[face]) : F(at, c, ROT[face]));
  function deco(face, c, list) {
    for (const q of list) {
      const m = frameOn(face, c, q.at);
      T.windowIn(P, m, 0, q.y, q.w || 0.85, q.h || 1.2, {
        z: 0.13, frame: q.frame || '#efe9dc', bars: 1, curtain: q.curtain || '#ece5d6', shutters: q.sh || null, room: 0.5, flowers: q.flowers ? ['#d7607a', '#e8c547', '#f0ece0'] : null,
      });
      if (q.y < 2.5) {
        // A window low enough to bump into: its sill and shutters stand out from the wall.
        const w = q.w || 0.85;
        const half = q.sh ? w / 2 + Math.min(w * 0.5, 0.5) + 0.03 : w / 2 + 0.1;
        const a = at(m, -half, 0, 0);
        const b = at(m, half, 0, q.flowers ? 0.36 : 0.29);
        P.solid(a.x, b.x, a.z, b.z);
      }
    }
  }
  function backDoor(face, c, at, colour) {
    const m = frameOn(face, c, at);
    for (const sx of [-1, 1]) T.box(P, 'stone', '#e8dcc0', 0.1, 2.15, 0.06, sx * 0.5, 1.075, 0.03, m);
    T.box(P, 'stone', '#e8dcc0', 1.1, 0.1, 0.06, 0, 2.2, 0.03, m);
    T.box(P, 'wood', colour, 0.9, 2.08, 0.05, 0, 1.06, 0.025, m);
    for (let i = 0; i < 4; i++) T.box(P, 'wood', T.tone(colour, 0.85), 0.2, 1.9, 0.015, -0.3 + i * 0.2, 1.05, 0.055, m);
    T.box(P, 'metal', '#2a2c2e', 0.05, 0.05, 0.05, 0.33, 1.0, 0.07, m);
    T.box(P, 'stone', '#9d968a', 1.1, 0.12, 0.3, 0, 0.06, 0.15, m);
  }
  const SH = OLD_TRIMS;
  deco('e', -74, [{ at: 30.4, y: 1.6 }, { at: 25.9, y: 4.4, sh: SH[0] }, { at: 29.6, y: 4.4, sh: SH[0] }]);
  deco('w', -70.5, [{ at: 26.4, y: 1.7, flowers: true }, { at: 30.3, y: 4.3 }, { at: 26.4, y: 4.3, sh: SH[2] }]);
  backDoor('w', -70.5, 29.6, '#5b3a6b');
  deco('s', 32, [{ at: -69.1, y: 1.7, sh: SH[1] }, { at: -66.9, y: 4.4, flowers: true }, { at: -69.1, y: 4.4, sh: SH[1] }, { at: -63.2, y: 1.7, sh: SH[3] }, { at: -63.2, y: 4.4 }, { at: -77.6, y: 4.3 }, { at: -75.4, y: 4.3, flowers: true }]);
  backDoor('s', 32, -66.6, '#1d6a72');
  deco('e', -79, [{ at: 34.4, y: 4.4, sh: SH[4] }]);
  deco('n', 47, [{ at: -77.6, y: 1.7, sh: SH[5] }, { at: -77.6, y: 4.4 }, { at: -75.2, y: 4.4, flowers: true }, { at: -72.8, y: 4.3 }, { at: -70.0, y: 4.3, flowers: true }, { at: -72.8, y: 1.7, sh: SH[6] }, { at: -63.8, y: 1.7 }, { at: -61.6, y: 4.4, sh: SH[2] }]);
  backDoor('n', 47, -75.2, '#7b4a22');
  backDoor('n', 47, -62.2, '#b2456e');
  deco('w', -60, [{ at: 45.5, y: 4.4 }, { at: 43.2, y: 1.8, sh: SH[0] }, { at: 33.0, y: 4.4 }, { at: 37.0, y: 4.4, flowers: true }]);
  deco('e', -68.5, [{ at: 50.2, y: 1.7 }, { at: 50.2, y: 4.3, sh: SH[1] }]);
  deco('w', -65, [{ at: 49.4, y: 4.4, sh: SH[3] }]);
  backDoor('w', -65, 51.6, '#2f5d50');
  deco('w', -103.5, [{ at: 33.2, y: 4.4 }, { at: 43.2, y: 1.7, sh: SH[2] }, { at: 43.2, y: 4.4 }, { at: 27.2, y: 4.3 }, { at: 50.0, y: 4.3, flowers: true }]);
  deco('n', 24.5, [{ at: -41.5, y: 5.0 }]);
  deco('s', 49.5, [{ at: -41.5, y: 4.9 }]);
  // The lady's chair outside her door in the west lane, and a stool beside it.
  T.chair(P, null, -100.6, 37.05, { turn: 0 });
  T.stool(P, null, -101.3, 36.85, { h: 0.45 });

  // --- The square ---
  T.tree(P, -75.6, 36.4, { kind: 'round', h: 7, seed: 4 });
  // A low ring of stones round the tree, to sit on.
  T.box(P, 'stone', '#b5aa96', 1.6, 0.42, 1.6, -75.6, 0.21, 36.4);
  P.solid(-76.4, -74.8, 35.6, 37.2);
  // The fountain: a basin, a column, a spout, water.
  const FX = -66;
  const FZ = 42.6;
  T.put(P, 'stone', '#b9b0a0', new THREE.CylinderGeometry(0.72, 0.76, 0.55, 16).translate(FX, 0.275, FZ));
  T.put(P, 'plain', '#6f9cb3', new THREE.CylinderGeometry(0.62, 0.62, 0.02, 16).translate(FX, 0.5, FZ));
  T.put(P, 'stone', '#a89f8e', new THREE.CylinderGeometry(0.14, 0.18, 1.15, 8).translate(FX, 0.57, FZ));
  T.put(P, 'stone', '#c6bca8', new THREE.CylinderGeometry(0.22, 0.17, 0.12, 8).translate(FX, 1.18, FZ));
  T.bar(P, 'metal', '#a5824a', 0.025, [FX, 1.1, FZ], [FX - 0.24, 1.02, FZ], null);
  T.bar(P, 'plain', '#9fc4d6', 0.012, [FX - 0.25, 1.0, FZ], [FX - 0.32, 0.5, FZ], null, 4);
  T.box(P, 'metal', '#a5824a', 0.18, 0.08, 0.01, FX, 0.32, FZ + 0.78);
  for (const [a, b] of [[0.76, 0.32], [0.32, 0.76], [0.58, 0.58]]) P.solid(FX - a, FX + a, FZ - b, FZ + b);
  const fountainAt = new THREE.Vector3(FX - 0.3, 1.0, FZ);
  // Setts laid in rings round it, a darker one and a lighter one by turns.
  for (let i = 0; i < 6; i++) {
    const r0 = 1.02 + i * 0.24;
    T.put(P, 'stone', i % 2 ? '#b2a793' : '#a1978a', new THREE.RingGeometry(r0, r0 + 0.24, 28, 1).rotateX(-Math.PI / 2).translate(FX, 0.008, FZ));
  }
  T.put(P, 'stone', '#d2c8b4', new THREE.TorusGeometry(0.74, 0.05, 4, 16).rotateX(Math.PI / 2).translate(FX, 0.55, FZ));
  T.put(P, 'stone', '#a89f8e', new THREE.CylinderGeometry(0.98, 1.02, 0.1, 16).translate(FX, 0.05, FZ));
  // The chess table: a game, one move a day.
  const CHX = -75.2;
  const CHZ = 44.1;
  T.table(P, null, CHX, CHZ, { w: 0.8, round: true, colour: '#8a6a47' });
  T.chair(P, null, CHX - 0.75, CHZ, { turn: -Math.PI / 2 });
  T.chair(P, null, CHX + 0.75, CHZ, { turn: Math.PI / 2 });
  P.push('oldQuarter:atlas', toRegion(new THREE.PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2).translate(CHX, 0.752, CHZ), A.chess));
  const pr = seededRandom(64);
  for (let i = 0; i < 11; i++) {
    const h = 0.04 + pr() * 0.05;
    T.rod(P, 'plain', i % 2 ? '#2a1d14' : '#efe6cf', 0.013, h, CHX - 0.19 + Math.floor(pr() * 8) * 0.0525 + 0.026, 0.755 + h / 2, CHZ - 0.19 + Math.floor(pr() * 8) * 0.0525 + 0.026, null, 6);
  }
  const chessAt = new THREE.Vector3(CHX, 0.8, CHZ);
  // A bench of planks against the back of e6/e7, looking at the fountain.
  const bench = (x, z, rot, w = 1.7) => {
    const m = F(x, z, rot);
    T.box(P, 'wood', '#8a6a47', w, 0.06, 0.42, 0, 0.45, 0, m);
    T.box(P, 'wood', '#8a6a47', w, 0.3, 0.05, 0, 0.72, -0.2, m);
    for (const s of [-1, 1]) T.box(P, 'wood', '#6b4a2c', 0.07, 0.45, 0.4, s * (w / 2 - 0.12), 0.225, 0, m);
    const a = at(m, -w / 2, 0, -0.23);
    const b = at(m, w / 2, 0, 0.21);
    P.solid(a.x, b.x, a.z, b.z);
  };
  bench(-71.2, 46.6, N);
  bench(-62, 33.6, S, 1.5);
  // The baker's oven hatch, in the side of f1 on the square.
  const hm = F(-60, 35.2, -Math.PI / 2);
  T.box(P, 'wood', '#5a3c26', 0.9, 0.7, 0.06, 0, 1.4, 0.03, hm);
  T.plane(P, 'glow', '#e9a45a', 0.7, 0.5, 0, 1.4, 0.065, hm);
  T.box(P, 'wood', '#7b4a22', 0.36, 0.5, 0.03, -0.18, 1.4, 0.08, hm);
  T.box(P, 'stone', '#d9cdb2', 1.0, 0.07, 0.26, 0, 1.03, 0.13, hm);
  for (let i = 0; i < 3; i++) T.put(P, 'plain', '#c58a45', new THREE.SphereGeometry(0.06, 7, 5).scale(1, 0.6, 1).translate(0.2 + i * 0.1, 1.1, 0.14), hm);
  { const a = at(hm, -0.5, 0, 0); const b = at(hm, 0.5, 0, 0.26); P.solid(a.x, b.x, a.z, b.z); }
  const hatchAt = at(hm, 0, 1.35, 0.1);
  // A crate of empty bottles, a barrel with geraniums, a bicycle wheel against a wall.
  T.crate(P, null, -60.6, 46.5, { fill: ['#3f7f5f', '#8a6a47', '#3f7f5f'] });
  T.barrel(P, null, -78.3, 33.0, { r: 0.28, h: 0.7, colour: '#7b5a3c' });
  T.flowers(P, -78.5, -78.1, 32.8, 33.2, { n: 8, h: 0.85, colours: ['#d23b3b', '#e8c547'] });
  T.planter(P, null, -60.7, 44.2, { w: 0.5, d: 0.9, h: 0.45, colour: '#9b5a43', colours: ['#d7607a', '#e8c547', '#8f6fb0'] });

  // --- The paint shelf in a doorway of the east lane, and the renewal ---
  const sm = shelfHouse.m;
  const shx = shelfHouse.got.doorX + (shelfHouse.got.doorX > 0 ? -1.05 : 1.05);
  T.box(P, 'wood', '#7b5a3c', 0.6, 1.25, 0.28, shx, 0.625, 0.16, sm);
  for (const y of [0.45, 0.85, 1.22]) T.box(P, 'wood', '#9b7a54', 0.64, 0.03, 0.3, shx, y, 0.16, sm);
  const jars = ['#b2402f', '#a63a2c', '#2f5d50', '#d8a021', '#1f4e79', '#b2402f'];
  jars.forEach((c, i) => T.rod(P, 'plain', c, 0.045, 0.1, shx - 0.2 + (i % 3) * 0.2, 0.52 + Math.floor(i / 3) * 0.4, 0.17, sm, 7));
  { const a = at(sm, shx - 0.3, 0, 0.02); const b = at(sm, shx + 0.3, 0, 0.3); P.solid(a.x, b.x, a.z, b.z); }
  const shelfAt = at(sm, shx, 0.9, 0.2);
  // The painters' things at the white houses: a ladder, a grey sheet, pots.
  const w2 = white[1].m;
  T.ladder(P, w2, 2.2, 0, { h: 4.4, out: 0.75 });
  T.put(P, 'cloth', '#9a9da0', new THREE.BoxGeometry(2.2, 0.03, 0.75).translate(-1.6, 0.015, 0.38), w2);
  T.put(P, 'cloth', '#8d9092', new THREE.BoxGeometry(0.5, 0.12, 0.3).translate(-0.8, 0.06, 0.4), w2);
  for (const [x, z] of [[-2.2, 0.25], [-1.95, 0.5]]) {
    { const a = at(w2, x - 0.11, 0, z - 0.11); const b = at(w2, x + 0.11, 0, z + 0.11); P.solid(a.x, b.x, a.z, b.z); }
    T.rod(P, 'metal', '#eceae4', 0.1, 0.32, x, 0.17, z, w2, 10);
    T.rod(P, 'metal', '#c4c2bc', 0.105, 0.02, x, 0.34, z, w2, 10);
  }
  // A line of white drips under the edge of the paint, on the last house.
  for (let i = 0; i < 9; i++) T.box(P, 'plaster', WHITE, 0.04, 0.12 + (i % 3) * 0.06, 0.01, -2.6 + i * 0.6, LINE + 0.03 - (0.12 + (i % 3) * 0.06) / 2 + 0.02, 0.006, white[2].m);
  const doorAt = white.map((h, i) => at(h.m, whiteX[i], 1.25, 0.08));

  // --- Washing across the lanes ---
  const CLOTHES = ['#b8322a', '#e8c547', '#2a4f8f', '#f0ece0', '#3f7f5f', '#d7607a', '#efe6cf', '#7b4a8a'];
  function washing(x0, z0, x1, z1, y, seed) {
    T.bar(P, 'metal', '#ddd8cc', 0.006, [x0, y, z0], [x1, y, z1], null, 4);
    const rr = seededRandom(seed);
    const len = Math.hypot(x1 - x0, z1 - z0);
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let s = 0.5; s < len - 0.5; s += 0.55 + rr() * 0.35) {
      const k = s / len;
      const w = 0.3 + rr() * 0.35;
      const h = 0.35 + rr() * 0.4;
      const g = new THREE.BoxGeometry(alongX ? w : 0.012, h, alongX ? 0.012 : w).translate(x0 + (x1 - x0) * k, y - h / 2 - 0.08 * Math.sin(k * Math.PI), z0 + (z1 - z0) * k);
      T.put(P, 'cloth', CLOTHES[Math.floor(rr() * CLOTHES.length)], g);
    }
  }
  washing(-96.6, 35.9, -96.6, 40.5, 4.0, 1);
  washing(-90.2, 36.5, -90.2, 40.0, 3.8, 2);
  washing(-57.4, 38.5, -57.4, 42, 3.9, 3);
  washing(-74, 28.6, -70.5, 28.6, 4.1, 4);
  washing(-66.8, 47, -66.8, 49.5, 3.6, 5); // hardly a line: socks over the south lane
  const washAt = new THREE.Vector3(-96.6, 3.6, 38.2);

  // --- The cat ---
  const catGeo = mergeGeometries([
    tint(new THREE.BoxGeometry(0.16, 0.16, 0.36).translate(0, 0.14, 0).toNonIndexed(), '#c8783a'),
    tint(new THREE.BoxGeometry(0.15, 0.13, 0.13).translate(0, 0.27, -0.2).toNonIndexed(), '#c8783a'),
    tint(new THREE.ConeGeometry(0.03, 0.06, 4).translate(-0.045, 0.36, -0.2).toNonIndexed(), '#a85f2c'),
    tint(new THREE.ConeGeometry(0.03, 0.06, 4).translate(0.045, 0.36, -0.2).toNonIndexed(), '#a85f2c'),
    tint(new THREE.BoxGeometry(0.04, 0.04, 0.3).rotateX(-0.9).translate(0, 0.25, 0.24).toNonIndexed(), '#a85f2c'),
    tint(new THREE.BoxGeometry(0.1, 0.06, 0.01).translate(0, 0.27, -0.267).toNonIndexed(), '#f0e6cf'),
  ]);
  const cat = new THREE.Mesh(catGeo, doorMesh.material);
  cat.name = 'oldQuarter:cat';
  const catGroup = new THREE.Group();
  catGroup.add(cat);
  const CAT_AT = [
    { x: -70.2, z: 46.3, yaw: 0.4 },
    { x: -63.4, z: 46.4, yaw: -0.5 },
  ];
  const catPos = new THREE.Vector3(CAT_AT[0].x, 0.3, CAT_AT[0].z);

  // --- What happens ---
  const st = { painted: [false, false, false], strokes: 0, catAt: 0, catGo: 0, bunDay: -1, chessDay: -1, nod: false, gift: false, card: 0, tiles: 0, notice: 0, torn: 0 };
  const say = (text, who = '') => text && io.say(text, who);
  const mins = () => io.minutes?.() ?? 600;
  const next = {
    tiles: cycle(W.TILES.after), notice: cycle(W.NOTICE.after), night: cycle(W.GREEN.night), card: cycle(W.CARD.after), window: cycle(W.WINDOW),
    torn: cycle(W.TORN.after), fountain: cycle(W.FOUNTAIN), shelfDay: cycle(W.SHELF.day), take: cycle(W.SHELF.take), door: cycle(W.DOORS.day),
    noPaint: cycle(W.DOORS.noPaint), paint: cycle(W.DOORS.paint), done: cycle(W.DOORS.done), morning: cycle(W.DOORS.morning), radioDay: cycle(W.RADIO.day),
    radioNight: cycle(W.RADIO.night), chessAgain: cycle(W.CHESS.again), right: cycle(W.HATCH.right), wrong: cycle(W.HATCH.wrong), hatchAgain: cycle(W.HATCH.again),
    chime: cycle(W.CHIME), pole: cycle(W.POLE), fish: cycle(W.SIGNS.fish), moon: cycle(W.SIGNS.moon), boot: cycle(W.SIGNS.boot), washing: cycle(W.WASHING),
  };
  const painted = () => io.flag('old:painted') || 0;

  const spots = [
    {
      id: 'oldQuarter:tiles', pos: new THREE.Vector3(-76.5, 1.6, 32.05), radius: 3.2, minDot: 0.6, label: W.LABELS.tiles,
      use() {
        if (st.tiles++ === 0) {
          io.read({ kind: 'wall', title: W.TILES.title, lines: W.TILES.lines, onClose: () => io.clue('same.order') });
        } else say(next.tiles());
      },
    },
    {
      id: 'oldQuarter:notice', pos: noticeAt, radius: 2.2, minDot: 0.75, label: W.LABELS.notice,
      use() {
        if (st.notice++ % 3 === 0) io.read({ kind: 'paper', title: W.NOTICE.title, lines: W.NOTICE.lines, onClose: () => io.clue('same.notice') });
        else say(next.notice());
      },
    },
    {
      id: 'oldQuarter:greenDoor', pos: greenAt, radius: 2.2, minDot: 0.75, label: W.LABELS.knockGreen,
      use() {
        io.sound?.knock?.();
        const m = mins();
        if (isDark(m)) return say(next.night());
        if (m < 8 * 60) return say(W.GREEN.away);
        io.talk('wife', { place: 'door' });
      },
    },
    {
      id: 'oldQuarter:card', pos: cardAt, radius: 2.2, minDot: 0.8, label: () => (st.card % 2 ? W.LABELS.window : W.LABELS.card),
      use() {
        if (st.card++ % 2 === 0) io.read({ kind: 'note', title: W.CARD.title, lines: W.CARD.lines, onClose: () => say(next.card()) });
        else say(next.window());
      },
    },
    {
      id: 'oldQuarter:torn', pos: tornAt, radius: 2.2, minDot: 0.75, label: W.LABELS.torn,
      use() {
        if (st.torn++ % 3 === 0) {
          io.read({
            kind: 'old', title: W.TORN.title, lines: W.TORN.lines,
            onClose: () => {
              io.clue('bronze.half');
              if (io.flag('seen40')) io.number('4060');
            },
          });
        } else {
          say(next.torn());
          if (io.flag('seen40')) io.number('4060');
        }
      },
    },
    {
      id: 'oldQuarter:fountain', pos: fountainAt, radius: 2.0, minDot: 0.7, label: W.LABELS.fountain,
      use() {
        io.sound?.drink?.();
        say(next.fountain());
      },
    },
    {
      id: 'oldQuarter:shelf', pos: shelfAt, radius: 2.0, minDot: 0.75, label: () => (isEvening(mins()) ? W.LABELS.shelf : W.LABELS.shelfDay),
      use() {
        if (!isEvening(mins())) return say(next.shelfDay());
        if (io.bag.has('redPaint')) return say(W.SHELF.full);
        io.bag.add('redPaint');
        io.sound?.click?.();
        say(next.take());
      },
    },
    ...white.map((h, i) => ({
      id: `oldQuarter:whiteDoor${i + 1}`, pos: doorAt[i], radius: 2.2, minDot: 0.75,
      label: () => (st.painted[i] ? W.LABELS.painted : isDark(mins()) && io.bag.has('redPaint') ? W.LABELS.paint : W.LABELS.door),
      use() {
        if (st.painted[i]) return say(next.done());
        if (!isDark(mins())) {
          if (st.nod) {
            st.nod = false;
            return say(next.morning());
          }
          return say(next.door());
        }
        if (!io.bag.has('redPaint')) return say(next.noPaint());
        io.bag.take('redPaint');
        st.painted[i] = true;
        colourDoor(i, RED[i]);
        io.flag('old:painted', painted() + 1);
        io.suspect(6, 'paint');
        io.remember?.('oldQuarter', 'kind');
        io.sound?.paper?.();
        say(next.paint());
      },
    })),
    {
      id: 'oldQuarter:gift', pos: new THREE.Vector3(giftAt.x, 0.2, giftAt.z), radius: 2.0, minDot: 0.7, low: false, label: () => (gift.visible ? W.LABELS.gift : ''),
      use() {
        if (!gift.visible) return;
        gift.visible = false;
        io.flag('old:gift', true);
        io.bag.add('bun');
        io.read({ kind: 'note', title: W.GIFT.title, lines: W.GIFT.lines, onClose: () => say(W.GIFT.taken) });
      },
    },
    {
      id: 'oldQuarter:radio', pos: radioAt, radius: 4.5, minDot: 0.85, label: W.LABELS.radio,
      use() {
        const m = mins();
        if (m < 8 * 60 || m >= 22 * 60) return say(next.radioNight());
        io.sound?.radio?.();
        say(next.radioDay());
      },
    },
    {
      id: 'oldQuarter:chess', pos: chessAt, radius: 1.9, minDot: 0.7, label: W.LABELS.chess,
      use() {
        const day = io.day?.() ?? 1;
        if (st.chessDay !== day) {
          st.chessDay = day;
          io.read({ kind: 'look', title: W.CHESS.title, lines: [W.CHESS.moves[(Math.max(1, day) - 1) % W.CHESS.moves.length]] });
        } else say(next.chessAgain());
      },
    },
    {
      id: 'oldQuarter:hatch', pos: hatchAt, radius: 2.0, minDot: 0.75, label: W.LABELS.hatch,
      use() {
        io.sound?.knock?.();
        const m = mins();
        if (m < 6 * 60 || m >= 15 * 60) return say(W.HATCH.closed);
        const day = io.day?.() ?? 1;
        if (st.bunDay === day) return say(next.hatchAgain());
        io.choose({
          title: W.HATCH.title,
          options: W.HATCH.days.map((label, i) => ({ id: `d${i}`, label })),
          onPick(id) {
            if (!id) return;
            if (id === `d${weekday(day)}`) {
              st.bunDay = day;
              io.bag.add('bun');
              say(next.right());
            } else say(next.wrong());
          },
        });
      },
    },
    {
      id: 'oldQuarter:cat', pos: catPos, radius: 1.8, minDot: 0.6, label: () => (st.strokes < 3 && !st.catGo ? W.LABELS.cat : ''),
      use() {
        if (st.strokes >= 3 || st.catGo) return say(W.CAT_GONE);
        say(W.CAT[st.strokes]);
        st.strokes += 1;
        if (st.strokes === 3) st.catGo = 1;
      },
    },
    { id: 'oldQuarter:chime', pos: chimeAt, radius: 2.2, minDot: 0.75, label: W.LABELS.chime, use: () => (io.sound?.windChime?.(), say(next.chime())) },
    { id: 'oldQuarter:pole', pos: poleAt, radius: 2.4, minDot: 0.75, label: W.LABELS.pole, use: () => say(next.pole()) },
    { id: 'oldQuarter:fish', pos: fishAt, radius: 2.6, minDot: 0.8, label: W.LABELS.sign, use: () => say(next.fish()) },
    { id: 'oldQuarter:moon', pos: moonAt, radius: 2.6, minDot: 0.8, label: W.LABELS.sign, use: () => say(next.moon()) },
    { id: 'oldQuarter:boot', pos: bootAt, radius: 2.6, minDot: 0.8, label: W.LABELS.sign, use: () => say(next.boot()) },
    { id: 'oldQuarter:washing', pos: washAt, radius: 3.4, minDot: 0.9, label: W.LABELS.washing, use: () => say(next.washing()) },
  ];

  // --- People ---
  const hm2 = (h) => h * 60;
  // Show somebody where they belong while the player cannot see it happen; hide them the same way.
  function keep(a, tools, want, x, z, yaw, sit) {
    const unseen = !tools.inView(x, z, 0.3) || tools.distP(x, z) > 30;
    if (want && a.hidden && unseen) {
      tools.show(a, x, z, yaw);
      if (sit) {
        a.person.sit?.(true);
        a.sitting = true;
        const drop = a.person.seatDrop;
        a.y = 0.45 - (Number.isFinite(drop) ? drop : a.person.height * 0.46);
      }
    } else if (!want && !a.hidden && (!tools.inView(a.x, a.z, 0.3) || tools.distP(a.x, a.z) > 30)) {
      if (a.sitting) {
        a.person.sit?.(false);
        a.sitting = false;
      }
      tools.hide(a);
    }
    return !a.hidden;
  }
  // Looking you in the face, and now and then a line, out loud.
  function face(a, tools, lines, dt, who) {
    const d = tools.distP(a.x, a.z);
    if (d < 7) tools.lookAtPlayer(a, false);
    a.oqT = (a.oqT || 0) - dt;
    if (d < 5 && a.oqT <= 0) {
      a.oqT = 14 + rng() * 10;
      a.oqI = (a.oqI || 0) + 1;
      tools.say(a, lines[a.oqI % lines.length], who);
    }
  }
  const painterDoor = at(moon.m, moon.got.doorX, 0, 0.55);
  const people = [
    {
      id: 'oldQuarter:chessWhite', kind: 'oldQuarter', opts: { ...PEOPLE.adult(141), height: 1.66 }, character: 'neighbour', role: 'elder', errand: 'chess', talk: true,
      drive(a, dt, tools) {
        const m = tools.minutes;
        if (keep(a, tools, m >= hm2(10) && m < hm2(18.5), CHX - 0.72, CHZ, -Math.PI / 2, true)) face(a, tools, W.CHESS_TALK, dt, W.NAMES.neighbour);
      },
    },
    {
      id: 'oldQuarter:chessBlack', kind: 'oldQuarter', opts: { ...PEOPLE.adult(152), height: 1.7 }, character: 'neighbour', role: 'elder', errand: 'chess', talk: true,
      drive(a, dt, tools) {
        const m = tools.minutes;
        if (keep(a, tools, m >= hm2(10.5) && m < hm2(18), CHX + 0.72, CHZ, Math.PI / 2, true) && tools.distP(a.x, a.z) < 7) tools.lookAtPlayer(a, false);
      },
    },
    // The pair who always argue about colour.
    ...[0, 1].map((k) => ({
      id: `oldQuarter:argue${k}`, kind: 'oldQuarter', opts: PEOPLE.adult(163 + k * 7), character: 'neighbour', role: 'adult', errand: 'chat', talk: true,
      drive(a, dt, tools) {
        const m = tools.minutes;
        const x = k ? -62.9 : -61.9;
        const z = k ? 38.6 : 37.4;
        if (!keep(a, tools, m >= hm2(9) && m < hm2(19), x, z, k ? Math.PI + 0.7 : -0.7 + 0.1, false)) return;
        a.oqP = (a.oqP || k * 2.3) + dt;
        const talking = Math.floor(a.oqP / 2.6) % 2 === k;
        tools.raise(a, k ? 'L' : 'R', talking ? 0.45 + 0.25 * Math.sin(a.oqP * 5) : 0, talking ? 0.3 : 0);
        if (tools.distP(a.x, a.z) < 4) tools.lookAtPlayer(a, false);
        else tools.lookAt(a, k ? -61.9 : -62.9, 1.6, k ? 37.4 : 38.6, false);
        a.oqT = (a.oqT || 0) - dt;
        if (k === 0 && tools.distP(a.x, a.z) < 7 && a.oqT <= 0) {
          a.oqT = 16;
          a.oqI = (a.oqI || 0) + 1;
          const row = W.ARGUE[a.oqI % W.ARGUE.length];
          tools.say(a, row.join(' / '), W.NAMES.neighbour);
        }
      },
    })),
    {
      id: 'oldQuarter:sitter', kind: 'oldQuarter', opts: PEOPLE.adult(178), character: 'neighbour', role: 'elder', errand: 'sit', talk: true,
      drive(a, dt, tools) {
        const m = tools.minutes;
        if (keep(a, tools, m >= hm2(8) && m < hm2(19), -100.6, 37.05, Math.PI, true)) face(a, tools, W.SITTER_TALK, dt, W.NAMES.neighbour);
      },
    },
    // The one who paints doors back after dark.
    {
      id: 'oldQuarter:painter', kind: 'oldQuarter', opts: PEOPLE.adult(189), character: 'neighbour', role: 'adult', errand: 'paint', talk: true,
      drive(a, dt, tools) {
        const m = tools.minutes;
        if (!keep(a, tools, m >= hm2(19.5) || m < hm2(1), painterDoor.x + 0.3, painterDoor.z, 0, false)) return;
        a.oqP = (a.oqP || 0) + dt;
        tools.raise(a, 'R', 0.55 + 0.2 * Math.sin(a.oqP * 2.2), 0.15 + 0.1 * Math.sin(a.oqP * 1.1));
        if (tools.distP(a.x, a.z) < 3) face(a, tools, W.PAINTER_TALK, dt, W.NAMES.painter);
      },
    },
  ];

  // --- Paths for the passers-by ---
  const paths = {
    nodes: {
      'oldQuarter:w0': { x: -103.2, z: 38.3 },
      'oldQuarter:w1': { x: -80.5, z: 38.3 },
      'oldQuarter:c': { x: -70.5, z: 39.8 },
      'oldQuarter:n0': { x: -72.3, z: 24.8 },
      'oldQuarter:n1': { x: -72.3, z: 33 },
      'oldQuarter:s0': { x: -66.8, z: 53.2 },
      'oldQuarter:s1': { x: -66.8, z: 46.5 },
      'oldQuarter:e0': { x: -60.5, z: 40.8 },
      'oldQuarter:e1': { x: -39, z: 41.2 },
    },
    edges: [
      ['oldQuarter:w0', 'oldQuarter:w1'], ['oldQuarter:w1', 'oldQuarter:c'], ['oldQuarter:n0', 'oldQuarter:n1'], ['oldQuarter:n1', 'oldQuarter:c'],
      ['oldQuarter:s0', 'oldQuarter:s1'], ['oldQuarter:s1', 'oldQuarter:c'], ['oldQuarter:c', 'oldQuarter:e0'], ['oldQuarter:e0', 'oldQuarter:e1'],
    ],
    joins: ['oldQuarter:w0', 'oldQuarter:n0', 'oldQuarter:s0', 'oldQuarter:e1'],
  };

  // Walkable ground: everything round the lot's houses, a metre over its edges onto the pavements.
  // Cut along every house edge into cells; the free cells, joined along x, are the rectangles.
  {
    const box0 = { x0: LOT.x0 - 1, x1: LOT.x1 + 1, z0: LOT.z1 - 1, z1: LOT.z0 + 1 };
    const xs = new Set([box0.x0, box0.x1]);
    const zs = new Set([box0.z0, box0.z1]);
    for (const b of built) {
      xs.add(b.minX);
      xs.add(b.maxX);
      zs.add(b.minZ);
      zs.add(b.maxZ);
    }
    const X = [...xs].sort((p, q) => p - q);
    const Z = [...zs].sort((p, q) => p - q);
    for (let j = 0; j < Z.length - 1; j++) {
      const cz = (Z[j] + Z[j + 1]) / 2;
      let from = null;
      for (let i = 0; i < X.length; i++) {
        const cx = i < X.length - 1 ? (X[i] + X[i + 1]) / 2 : Infinity;
        const free = i < X.length - 1 && !built.some((b) => cx > b.minX && cx < b.maxX && cz > b.minZ && cz < b.maxZ);
        if (free && from === null) from = X[i];
        if (!free && from !== null) {
          P.walk(from, X[i], Z[j], Z[j + 1]);
          from = null;
        }
      }
    }
  }

  P.finish();

  function whiten() {
    for (let i = 0; i < 3; i++) {
      if (!st.painted[i]) continue;
      st.painted[i] = false;
      colourDoor(i, WHITE);
      st.nod = true;
    }
  }
  function placeCat(i) {
    st.catAt = i;
    const c = CAT_AT[i];
    catGroup.position.set(c.x, 0, c.z);
    catGroup.rotation.y = c.yaw;
    catPos.set(c.x, 0.3, c.z);
  }
  placeCat(0);

  return {
    parts: [P],
    groups: [doorGroup, catGroup],
    spots,
    anchors: { square: new THREE.Vector3(-70, 0, 39.5), fountain: new THREE.Vector3(FX, 0, FZ), greenDoor: greenAt.clone(), whiteDoors: doorAt[1].clone() },
    people,
    paths,
    update(dt, player, now) {
      if (!player || Math.abs(player.x - CX) > 70 || Math.abs(player.z - CZ) > 60) return;
      const m = now?.minutes ?? 600;
      // Painted doors are white again by the morning: done while nobody is watching.
      if (m >= 6 * 60 && m < 18 * 60 && (st.painted[0] || st.painted[1] || st.painted[2]) && Math.hypot(player.x - -38.5, player.z - 37) > 22) whiten();
      // The cat walks off after the third stroke.
      if (st.catGo) {
        const c = CAT_AT[st.catAt === 0 ? 1 : 0];
        const dx = c.x - catGroup.position.x;
        const dz = c.z - catGroup.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.1) {
          st.catAt = st.catAt === 0 ? 1 : 0;
          st.catGo = 0;
          catGroup.rotation.y = c.yaw;
        } else {
          const s = Math.min(d, 0.9 * dt);
          catGroup.position.x += (dx / d) * s;
          catGroup.position.z += (dz / d) * s;
          catGroup.rotation.y = Math.atan2(dx, dz);
        }
        catPos.set(catGroup.position.x, 0.3, catGroup.position.z);
      }
    },
    reset({ fresh } = {}) {
      whiten();
      if (fresh) {
        st.strokes = 0;
        st.catGo = 0;
        placeCat(0);
      }
      if (painted() >= 3 && !io.flag('old:gift')) gift.visible = true;
    },
  };
}
