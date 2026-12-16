import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './cityPlan.js';
import { HOURS, isWorkday, darkness, clockText } from '../../game/week.js';
import { COLOURS, FONT, makeCanvas, toTexture, fitFont, signTexture, clamp } from './cityKit.js';
import { createPractice, SLOTS } from '../../game/practice.js';
import { EAST_LABELS, SCHOOL_DOOR, TIMETABLE, BIKES, COAT, DRAWINGS, DRAWING_CAPTION, HOPSCOTCH, PRACTICE, GAP, BARRIER_SIGN, UNDER } from '../../data/eastSide.js';

// The east end of the city: Eastgate Elementary with its yard and practice hallway (a small
// game of its own, rules in src/game/practice.js), and the wall going up at the city's edge.
// Three parts: 'school' (yard and building), 'practice' (the hallway) and 'edge' (the wall),
// so whichever is behind the player is not drawn. Measurements in metres, as in cityPlan.js.

const M = CITY.MARGIN;
const SC = CITY.SCHOOL; // x 41..70, z -13..-39.5, front at x 62

// The yard, inside its fence. The west fence stands at 44.4 so the graffito on the house wall
// at x 42.4 keeps its two metres of clear ground; the gate is where the south road ends.
export const YARD = { x0: 44.4, x1: SC.front, zS: SC.z0, zN: SC.z1, gateS: -23, gateN: -31 };
const SCHOOL_Z = { s: -14, n: -38 }; // the school front, 24 m long
const DOOR_Z = -26;

// The practice hallway along the south fence: entered from the west, buttons at the east end.
export const HALL = { x0: 49, x1: 58, zS: -13.34, zN: -15.86, z: -14.6, t: 0.12, h: 1.35 };
const PICS = { x: 52.6, len: 4.8, h: 1.2, y: 0.74 }; // the strip of 4 pictures on each wall
const BUTTONS = { x: 57.2, same: -14.0, different: -15.2, y: 1.0 };

// The wall: 4 m panels along x 66; two are missing where the north road would go on.
export const EDGE = { wall: CITY.EDGE.wall, panel: 4, h: 12, gapZ0: -69, gapZ1: -77, barrier: 62 };
const TEAR = new THREE.Vector3(66.05, 1.6, -73.3);

// --- Small pure helpers (tested) --------------------------------------------------------------------

// Where the school is in its day: 'weekend' | 'early' | 'open' | 'late' | 'closed' | 'after'.
// 'open' and 'late' are when the front door lets you in (late after the bell).
export function schoolState(minutes, day) {
  if (!isWorkday(day)) return 'weekend';
  const m = ((Number(minutes) || 0) % 1440 + 1440) % 1440;
  if (m < HOURS.schoolOpens) return 'early';
  if (m < HOURS.schoolBell) return 'open';
  if (m < HOURS.schoolCloses) return 'late';
  if (m < HOURS.schoolDone) return 'closed';
  return 'after';
}
// Children are inside: the classroom lights are on and the bicycles are in the rack.
export const inSession = (minutes, day) => ['open', 'late', 'closed'].includes(schoolState(minutes, day));

// After dark the work lamp at the gap is off and the tarpaulin has come loose at the bottom.
export const loose = (minutes) => darkness(minutes) > 0.9;

// Read wherever the player is, whatever shape it comes in: { pos }, { position } or { x, z }.
function readPlayer(player, out) {
  const p = player && (player.pos || player.position || player);
  out.ok = Boolean(p && Number.isFinite(p.x) && Number.isFinite(p.z)); // a NaN would poison the ball for good
  if (!out.ok) return out;
  out.x = p.x;
  out.z = p.z;
  out.yaw = typeof player.yaw === 'number' ? player.yaw : NaN;
  return out;
}

// How loud the wind is: nothing in the streets, rising toward the wall.
export function windAt(x, z) {
  const along = z > -45 ? clamp(1 - (z + 45) / 20, 0, 1) : z < -120 ? 0 : 1;
  const near = clamp(1 - (EDGE.wall - x) / 26, 0, 1);
  const gap = z < EDGE.gapZ0 + 2 && z > EDGE.gapZ1 - 2 ? 0.15 : 0;
  return clamp(near * along + gap * near, 0, 1);
}

// --- The ball ---------------------------------------------------------------------------------------
// A ball rolls with friction, bounces off the fence and off anything in the yard, and is
// never inside the player: walking into it kicks it.
const FRICTION = 1.6; // m/s every second
const BOUNCE = 0.55;
const MAX_STEP = 0.08; // metres per sub-step, so it never jumps through a thin thing

function shove(b, p, pr) {
  const min = pr + b.r;
  let dx = b.x - p.x;
  let dz = b.z - p.z;
  let d = Math.hypot(dx, dz);
  if (d >= min) return 0;
  if (d < 1e-6) {
    const s = Math.hypot(p.vx || 0, p.vz || 0);
    dx = s > 0 ? p.vx / s : 1;
    dz = s > 0 ? p.vz / s : 0;
    d = 1;
  }
  const nx = dx / d;
  const nz = dz / d;
  b.x = p.x + nx * min;
  b.z = p.z + nz * min;
  const vn = (p.vx || 0) * nx + (p.vz || 0) * nz;
  const push = Math.max(vn * 1.6 + 0.8, 1.2);
  const bn = b.vx * nx + b.vz * nz;
  if (bn < push) {
    b.vx += (push - bn) * nx;
    b.vz += (push - bn) * nz;
  }
  return push;
}

function keepIn(b, B) {
  if (b.x < B.minX) {
    b.x = B.minX;
    if (b.vx < 0) b.vx = -b.vx * BOUNCE;
  } else if (b.x > B.maxX) {
    b.x = B.maxX;
    if (b.vx > 0) b.vx = -b.vx * BOUNCE;
  }
  if (b.z < B.minZ) {
    b.z = B.minZ;
    if (b.vz < 0) b.vz = -b.vz * BOUNCE;
  } else if (b.z > B.maxZ) {
    b.z = B.maxZ;
    if (b.vz > 0) b.vz = -b.vz * BOUNCE;
  }
}

const inside = (B, x, z) => x >= B.minX && x <= B.maxX && z >= B.minZ && z <= B.maxZ;

// Out of a rectangle by the shortest way that stays in the yard, bouncing.
function keepOut(b, o, B) {
  const x0 = o.minX - b.r;
  const x1 = o.maxX + b.r;
  const z0 = o.minZ - b.r;
  const z1 = o.maxZ + b.r;
  if (b.x <= x0 || b.x >= x1 || b.z <= z0 || b.z >= z1) return;
  let best = Infinity;
  let side = -1;
  const tries = [
    [b.x - x0, x0, b.z],
    [x1 - b.x, x1, b.z],
    [b.z - z0, b.x, z0],
    [z1 - b.z, b.x, z1],
  ];
  tries.forEach(([pen, x, z], i) => {
    if (pen < best && inside(B, x, z)) {
      best = pen;
      side = i;
    }
  });
  if (side < 0) return;
  const [, x, z] = tries[side];
  b.x = x;
  b.z = z;
  if (side === 0 && b.vx > 0) b.vx = -b.vx * BOUNCE;
  if (side === 1 && b.vx < 0) b.vx = -b.vx * BOUNCE;
  if (side === 2 && b.vz > 0) b.vz = -b.vz * BOUNCE;
  if (side === 3 && b.vz < 0) b.vz = -b.vz * BOUNCE;
}

// Last of all: if the fence has pushed it back into the player, slide it along the fence.
function separate(b, p, pr, B) {
  const min = pr + b.r + 1e-4;
  let dx = b.x - p.x;
  let dz = b.z - p.z;
  let d = Math.hypot(dx, dz);
  if (d >= min) return;
  if (d < 1e-6) {
    dx = 1;
    dz = 0;
    d = 1;
  }
  b.x = p.x + (dx / d) * min;
  b.z = p.z + (dz / d) * min;
  keepIn(b, B);
  if (Math.hypot(b.x - p.x, b.z - p.z) >= min - 1e-6) return;
  const hz = Math.sqrt(Math.max(0, min * min - (b.x - p.x) ** 2)) + 0.01;
  const hx = Math.sqrt(Math.max(0, min * min - (b.z - p.z) ** 2)) + 0.01;
  const sz = dz >= 0 ? 1 : -1;
  const sx = dx >= 0 ? 1 : -1;
  const options = [
    [b.x, p.z + sz * hz],
    [p.x + sx * hx, b.z],
    [b.x, p.z - sz * hz],
    [p.x - sx * hx, b.z],
  ];
  for (const [x, z] of options) {
    if (inside(B, x, z)) {
      b.x = x;
      b.z = z;
      break;
    }
  }
  // Whatever was carrying it toward the player stops.
  const vn = b.vx * (b.x - p.x) + b.vz * (b.z - p.z);
  if (vn < 0) {
    b.vx *= 0.2;
    b.vz *= 0.2;
  }
}

// One step of the ball. `ball` { x, z, vx, vz, r }; `player` { x, z, vx, vz } or null.
// Returns how hard the player kicked it this step (0 if they did not touch it).
export function stepBall(ball, dt, { bounds, obstacles = [], player = null, playerR = 0.3 } = {}) {
  dt = clamp(dt || 0, 0, 0.1);
  let kicked = 0;
  if (player) kicked = shove(ball, player, playerR);
  const speed = Math.hypot(ball.vx, ball.vz);
  if (speed > 0) {
    const k = Math.max(0, speed - FRICTION * dt) / speed;
    ball.vx *= k;
    ball.vz *= k;
  }
  const n = Math.max(1, Math.ceil((Math.hypot(ball.vx, ball.vz) * dt) / MAX_STEP));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    ball.x += ball.vx * h;
    ball.z += ball.vz * h;
    for (const o of obstacles) keepOut(ball, o, bounds);
    keepIn(ball, bounds);
  }
  if (player) separate(ball, player, playerR, bounds);
  return kicked;
}

// --- Pictures (canvas) -----------------------------------------------------------------------------------

const P = COLOURS;
const MAIN = { house: P.paintOrange, sun: P.paintYellow, ball: P.paintBlue, cat: P.paintOrange, tree: P.paintGreen, boat: P.paintBlue };
const ALT = { house: P.paintGreen, sun: P.paintBlue, ball: P.paintOrange, cat: P.paintBlue, tree: P.paintOrange, boat: P.paintYellow };
const INK = '#2b2620';
const FRAMES = [P.paintBlue, P.paintYellow, P.paintGreen, P.paintOrange];

function face(g, x, y, r, frown) {
  g.fillStyle = INK;
  g.beginPath();
  g.arc(x - r * 0.4, y - r * 0.2, r * 0.12, 0, Math.PI * 2);
  g.arc(x + r * 0.4, y - r * 0.2, r * 0.12, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = Math.max(3, r * 0.1);
  g.beginPath();
  if (frown) g.arc(x, y + r * 0.75, r * 0.45, Math.PI * 1.2, Math.PI * 1.8);
  else g.arc(x, y + r * 0.05, r * 0.45, Math.PI * 0.2, Math.PI * 0.8);
  g.stroke();
}

function eye(g, x, y, s) {
  g.fillStyle = '#f4f1e8';
  g.beginPath();
  g.moveTo(x - s * 0.42, y);
  g.quadraticCurveTo(x, y - s * 0.34, x + s * 0.42, y);
  g.quadraticCurveTo(x, y + s * 0.34, x - s * 0.42, y);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = s * 0.025;
  g.stroke();
  g.fillStyle = '#101010';
  g.beginPath();
  g.arc(x, y, s * 0.13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(x + s * 0.04, y - s * 0.04, s * 0.03, 0, Math.PI * 2);
  g.fill();
}

// One big simple picture in a square cell; `change` as in practice.js (or 'eye').
export function drawPicture(g, x0, y0, s, pic, change, frameColour = P.paintBlue) {
  g.fillStyle = frameColour;
  g.fillRect(x0, y0, s, s);
  g.fillStyle = '#fbf8ef';
  g.fillRect(x0 + s * 0.06, y0 + s * 0.06, s * 0.88, s * 0.88);
  if (change === 'eye') {
    eye(g, x0 + s / 2, y0 + s / 2, s * 0.8);
    return;
  }
  const u = (v) => x0 + v * s;
  const v = (w) => y0 + w * s;
  g.save();
  if (change === 'flip') {
    g.translate(x0 + s / 2, y0 + s / 2);
    g.rotate(Math.PI);
    g.translate(-x0 - s / 2, -y0 - s / 2);
  }
  const main = change === 'colour' ? ALT[pic] : MAIN[pic];
  const gone = change === 'gone';
  if (pic !== 'sun' && pic !== 'boat') {
    g.fillStyle = P.paintGreen;
    g.fillRect(u(0.08), v(0.82), s * 0.84, s * 0.1);
  }
  if (!gone) {
    if (pic === 'house') {
      g.fillStyle = main;
      g.fillRect(u(0.25), v(0.46), s * 0.5, s * 0.38);
      g.fillStyle = P.paintBlue;
      g.beginPath();
      g.moveTo(u(0.2), v(0.48));
      g.lineTo(u(0.5), v(0.2));
      g.lineTo(u(0.8), v(0.48));
      g.fill();
      g.fillStyle = change === 'window' ? '#111111' : P.paintCream;
      g.fillRect(u(0.31), v(0.52), s * 0.12, s * 0.12);
      g.fillStyle = P.paintCream;
      g.fillRect(u(0.57), v(0.52), s * 0.12, s * 0.12);
      g.fillStyle = INK;
      g.fillRect(u(0.45), v(0.66), s * 0.1, s * 0.18);
    } else if (pic === 'sun') {
      g.strokeStyle = main;
      g.lineWidth = s * 0.035;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        g.beginPath();
        g.moveTo(u(0.5 + Math.cos(a) * 0.26), v(0.48 + Math.sin(a) * 0.26));
        g.lineTo(u(0.5 + Math.cos(a) * 0.38), v(0.48 + Math.sin(a) * 0.38));
        g.stroke();
      }
      g.fillStyle = main;
      g.beginPath();
      g.arc(u(0.5), v(0.48), s * 0.21, 0, Math.PI * 2);
      g.fill();
      face(g, u(0.5), v(0.48), s * 0.21, change === 'frown');
    } else if (pic === 'ball') {
      g.fillStyle = main;
      g.beginPath();
      g.arc(u(0.5), v(0.58), s * 0.23, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = P.paintCream;
      g.lineWidth = s * 0.05;
      g.beginPath();
      g.arc(u(0.5), v(0.95), s * 0.4, Math.PI * 1.28, Math.PI * 1.72);
      g.stroke();
    } else if (pic === 'cat') {
      g.fillStyle = main;
      g.beginPath();
      g.moveTo(u(0.3), v(0.46));
      g.lineTo(u(0.33), v(0.24));
      g.lineTo(u(0.46), v(0.36));
      g.moveTo(u(0.7), v(0.46));
      g.lineTo(u(0.67), v(0.24));
      g.lineTo(u(0.54), v(0.36));
      g.fill();
      g.beginPath();
      g.arc(u(0.5), v(0.52), s * 0.22, 0, Math.PI * 2);
      g.fill();
      face(g, u(0.5), v(0.52), s * 0.22, change === 'frown');
      g.strokeStyle = INK;
      g.lineWidth = 2;
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(u(0.5 + sx * 0.12), v(0.55));
        g.lineTo(u(0.5 + sx * 0.34), v(0.52));
        g.stroke();
      }
    } else if (pic === 'tree') {
      g.fillStyle = '#7b5a3c';
      g.fillRect(u(0.45), v(0.52), s * 0.1, s * 0.32);
      g.fillStyle = main;
      g.beginPath();
      g.arc(u(0.5), v(0.4), s * 0.24, 0, Math.PI * 2);
      g.fill();
    } else if (pic === 'boat') {
      g.fillStyle = P.paintBlue;
      g.fillRect(u(0.08), v(0.78), s * 0.84, s * 0.14);
      g.strokeStyle = INK;
      g.lineWidth = s * 0.02;
      g.beginPath();
      g.moveTo(u(0.5), v(0.66));
      g.lineTo(u(0.5), v(0.2));
      g.stroke();
      g.fillStyle = P.paintCream;
      g.beginPath();
      g.moveTo(u(0.52), v(0.22));
      g.lineTo(u(0.75), v(0.6));
      g.lineTo(u(0.52), v(0.6));
      g.fill();
      g.fillStyle = main;
      g.beginPath();
      g.moveTo(u(0.2), v(0.64));
      g.lineTo(u(0.8), v(0.64));
      g.lineTo(u(0.68), v(0.8));
      g.lineTo(u(0.32), v(0.8));
      g.fill();
    }
  }
  g.restore();
}

// Four pictures side by side on a 1024 x 256 canvas.
function drawStrip(g, slots, from) {
  g.fillStyle = P.paintCream;
  g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 4; i++) {
    const s = slots[from + i];
    if (s) drawPicture(g, i * 256 + 8, 8, 240, s.pic, s.change, FRAMES[(from + i) % FRAMES.length]);
  }
}

function starPath(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

function drawStars(g, n) {
  g.fillStyle = P.paintCream;
  g.fillRect(0, 0, 512, 112);
  g.strokeStyle = P.paintBlue;
  g.lineWidth = 6;
  g.strokeRect(3, 3, 506, 106);
  for (let i = 0; i < 5; i++) {
    starPath(g, 56 + i * 100, 58, 40);
    g.fillStyle = i < n ? '#f2c230' : 'rgba(0,0,0,0.06)';
    g.fill();
    g.strokeStyle = i < n ? '#a37a12' : 'rgba(60,60,60,0.35)';
    g.lineWidth = 3;
    g.stroke();
  }
}

function linesTexture(lines, w, h, bg, fg) {
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const list = (Array.isArray(lines) ? lines : [lines]).filter((l) => typeof l === 'string' && l);
  const lh = h / Math.max(1, list.length);
  list.forEach((l, i) => {
    fitFont(g, l, Math.floor(lh * 0.62), w * 0.9);
    g.fillText(l, w / 2, lh * (i + 0.5));
  });
  return toTexture(c);
}

function exitTexture(text) {
  const [c, g] = makeCanvas(512, 160);
  g.fillStyle = P.paintYellow;
  g.fillRect(0, 0, 512, 160);
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitFont(g, text || '', 110, 300);
  g.fillText(text || '', 200, 84);
  starPath(g, 420, 80, 56);
  g.fillStyle = '#f2c230';
  g.fill();
  g.strokeStyle = '#a37a12';
  g.lineWidth = 5;
  g.stroke();
  return toTexture(c);
}

// The same smiling house, again and again, in crayon. One has a black window.
function drawingsTexture(black, rnd) {
  const [c, g] = makeCanvas(1024, 256);
  g.fillStyle = '#ded9cc';
  g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 8; i++) {
    const x = i * 128 + 8 + rnd() * 6;
    const y = 14 + rnd() * 10;
    g.fillStyle = '#fbfaf5';
    g.fillRect(x, y, 112, 224);
    const col = FRAMES[i % FRAMES.length];
    g.fillStyle = col;
    g.fillRect(x + 24, y + 96, 64, 56);
    g.fillStyle = P.paintBlue;
    g.beginPath();
    g.moveTo(x + 18, y + 98);
    g.lineTo(x + 56, y + 62);
    g.lineTo(x + 94, y + 98);
    g.fill();
    g.fillStyle = i === black ? '#0c0c0c' : P.paintCream;
    g.fillRect(x + 32, y + 106, 16, 14);
    g.fillStyle = P.paintCream;
    g.fillRect(x + 64, y + 106, 16, 14);
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x + 56, y + 128, 12, Math.PI * 0.2, Math.PI * 0.8);
    g.stroke();
    g.fillStyle = P.paintYellow;
    g.beginPath();
    g.arc(x + 92, y + 34, 13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = `bold 15px ${FONT}`;
    g.fillText(DRAWING_CAPTION, x + 56, y + 196);
  }
  return toTexture(c);
}

// Pale tarpaulin with creases, and a small tear at (u, v) (0..1, v from the bottom).
function tarpTexture(tu, tv) {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#d9d6ca';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(120,118,108,0.25)';
  g.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.moveTo(i * 42, 0);
    g.lineTo(i * 42 + 8, 256);
    g.stroke();
  }
  g.fillStyle = 'rgba(80,78,70,0.5)';
  for (const x of [4, 128, 250]) for (const y of [4, 85, 170, 250]) g.fillRect(x - 2, y - 2, 5, 5); // eyelets
  const x = tu * 256;
  const y = (1 - tv) * 256;
  g.fillStyle = '#16181b';
  g.beginPath();
  g.moveTo(x - 2, y - 7);
  g.lineTo(x + 3, y - 1);
  g.lineTo(x + 1, y + 7);
  g.lineTo(x - 3, y + 1);
  g.fill();
  return toTexture(c);
}

function ballTexture() {
  const [c, g] = makeCanvas(128, 64);
  g.fillStyle = P.paintOrange;
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = P.paintCream;
  g.fillRect(0, 26, 128, 12);
  return toTexture(c);
}

// The timetable by the door: the hours come from week.js, so they always agree with the game.
function timetableTexture() {
  const [c, g] = makeCanvas(256, 320);
  g.fillStyle = '#f4f1e6';
  g.fillRect(0, 0, 256, 320);
  g.strokeStyle = P.paintBlue;
  g.lineWidth = 10;
  g.strokeRect(5, 5, 246, 310);
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitFont(g, TIMETABLE.title, 34, 210);
  g.fillText(TIMETABLE.title, 128, 40);
  TIMETABLE.rows.forEach(([what, key], i) => {
    const y = 96 + i * 46;
    g.textAlign = 'left';
    fitFont(g, what, 22, 140, 'normal');
    g.fillText(what, 22, y);
    g.textAlign = 'right';
    fitFont(g, clockText(HOURS[key]), 26, 80);
    g.fillText(clockText(HOURS[key]), 234, y);
  });
  g.textAlign = 'center';
  fitFont(g, TIMETABLE.foot, 15, 220, 'normal');
  g.fillText(TIMETABLE.foot, 128, 290);
  return toTexture(c);
}

// A box painted one colour, for the meshes that colour each piece separately.
function tinted(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const col = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

// A bicycle along X, its middle at (x, z): two wheels, a frame, a saddle and handlebars.
function bicycle(x, z, colour) {
  const out = [];
  for (const s of [-1, 1]) out.push(tinted(new THREE.TorusGeometry(0.3, 0.025, 4, 14).translate(x + s * 0.5, 0.32, z), '#2a2b2e'));
  out.push(tinted(new THREE.BoxGeometry(1.0, 0.04, 0.04).rotateZ(-0.12).translate(x, 0.55, z), colour));
  out.push(tinted(new THREE.BoxGeometry(0.04, 0.42, 0.04).rotateZ(0.3).translate(x - 0.08, 0.5, z), colour));
  out.push(tinted(new THREE.BoxGeometry(0.22, 0.05, 0.1).translate(x - 0.18, 0.76, z), '#2a2b2e'));
  out.push(tinted(new THREE.BoxGeometry(0.04, 0.06, 0.46).translate(x + 0.44, 0.84, z), '#2a2b2e'));
  return out;
}

// --- The build -------------------------------------------------------------------------------------------

export function buildEast(kit, { things = {}, signs = {}, io = {}, rng = Math.random } = {}) {
  const { frame, worldOf } = kit;
  const random = () => {
    const r = typeof io.rng === 'function' ? io.rng() : rng();
    return Number.isFinite(r) ? r : 0.5;
  };
  const sound = () => io.sound || {};
  const say = (text, who = '') => typeof io.say === 'function' && text && io.say(text, who);
  // The time and the day, from the game when it can tell us; otherwise a weekday noon.
  let today = 1;
  const minutes = () => {
    const m = io.minutes?.();
    return Number.isFinite(m) ? m : 12 * 60;
  };
  const day = () => {
    const d = io.day?.();
    return Number.isFinite(d) ? d : today;
  };
  const walls = []; // big solid things nobody may stand inside (for the tests)
  const wall = (part, x0, x1, z0, z1) => {
    part.solid(x0, x1, z0, z1);
    walls.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });
  };
  const spots = [];

  // ===== 1. The school and its yard =====
  const S = kit.part('school');
  const Y = YARD;
  S.paving(41, Y.x1, Y.zS, Y.zN);

  // The fence: green posts and two rails, low enough to see over; a wide open gate.
  const fenceX = (x, z0, z1) => {
    const len = Math.abs(z1 - z0);
    for (let z = Math.min(z0, z1); z <= Math.max(z0, z1) + 0.01; z += 2) S.box('paintGreen', 0.08, 0.9, 0.08, x, 0.45, z);
    for (const y of [0.4, 0.8]) S.box('paintGreen', 0.04, 0.06, len, x, y, (z0 + z1) / 2);
    wall(S, x - 0.04, x + 0.04, z0, z1); // as thick as the posts
  };
  const fenceZ = (z, x0, x1) => {
    const len = Math.abs(x1 - x0);
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) + 0.01; x += 2) S.box('paintGreen', 0.08, 0.9, 0.08, x, 0.45, z);
    for (const y of [0.4, 0.8]) S.box('paintGreen', len, 0.06, 0.04, (x0 + x1) / 2, y, z);
    wall(S, x0, x1, z - 0.04, z + 0.04);
  };
  fenceX(Y.x0, Y.zS, Y.gateS);
  fenceX(Y.x0, Y.gateN, Y.zN);
  fenceZ(Y.zS, Y.x0, Y.x1);
  fenceZ(Y.zN, 46.5, Y.x1); // west of 46.5 the house's blind wall is the fence
  for (const z of [Y.gateS, Y.gateN]) {
    S.box('paintYellow', 0.22, 1.3, 0.22, Y.x0, 0.65, z);
    S.solid(Y.x0 - 0.11, Y.x0 + 0.11, z - 0.11, z + 0.11);
  }

  // The building: two floors, its front facing west across the yard.
  const SZc = (SCHOOL_Z.s + SCHOOL_Z.n) / 2;
  const SL = SCHOOL_Z.s - SCHOOL_Z.n;
  const SH = 7.4;
  const m = frame(Y.x1, SZc, -Math.PI / 2); // local +X runs toward +Z (south)
  S.box('wall', SL, SH, 8, 0, SH / 2, -4, m);
  S.box('trim', SL + 0.2, 0.3, 8.2, 0, SH + 0.15, -4, m);
  S.box('trim', SL + 0.04, 0.3, 0.04, 0, 0.15, 0.02, m);
  S.footprint(Y.x1, Y.x1 + 8, SCHOOL_Z.s, SCHOOL_Z.n);
  wall(S, Y.x1, Y.x1 + 8, SCHOOL_Z.s, SCHOOL_Z.n);
  const doorL = SZc - DOOR_Z; // the door's local x (local +X is world +Z)
  for (const f of [0, 1]) {
    for (let lx = -10.5; lx <= 10.6; lx += 3) {
      if (f === 0 && Math.abs(lx - doorL) < 2.2) continue;
      S.windowAt(m, lx, 1.9 + f * 3);
    }
  }
  // The double door: blue leaves with small windows, under a little canopy. Locked.
  S.box('trim', 2.3, 2.55, 0.08, doorL, 1.275, 0.04, m);
  for (const s of [-1, 1]) {
    S.box('paintBlue', 0.98, 2.35, 0.06, doorL + s * 0.5, 1.175, 0.09, m);
    S.plane('glass', 0.42, 0.7, doorL + s * 0.5, 1.55, 0.125, m);
  }
  S.box('paintYellow', 3.2, 0.14, 1.2, doorL, 2.85, 0.6, m);
  // Paint at child height, all along the front.
  let k = 0;
  for (let lx = -SL / 2 + 0.7; lx < SL / 2 - 0.6; lx += 1.1) {
    if (Math.abs(lx - doorL) < 1.6) continue;
    const key = ['paintYellow', 'paintBlue', 'paintGreen', 'paintOrange'][k++ % 4];
    S.plane(key, 1.0, 0.8, lx, 0.65, 0.03, m);
  }
  if (signs.school) {
    const t = signTexture(String(signs.school), 1024, 128, { bg: null, fg: '#2b2d31', border: false });
    const at = worldOf(m, 0, 6.35, 0.04);
    S.sign(t, 11, 1.375, at.x, at.y, at.z, -Math.PI / 2, { transparent: true, depthWrite: false }).name = 'schoolName';
  }
  const doorPos = worldOf(m, doorL, 1.2, 0.1);
  let doorLine = 0;
  // In school hours the door lets you in and the game takes it from there (io.duty); out of
  // them it is locked, and what you see through the glass depends on the time.
  spots.push({
    id: 'schoolDoor',
    pos: doorPos,
    radius: 2.2,
    label: () => {
      const st = schoolState(minutes(), day());
      return st === 'open' ? EAST_LABELS.goIn : st === 'late' ? EAST_LABELS.goInLate : EAST_LABELS.door;
    },
    use() {
      const st = schoolState(minutes(), day());
      if ((st === 'open' || st === 'late') && typeof io.duty === 'function') {
        sound().creak?.();
        io.duty('school');
        return;
      }
      sound().rattle?.();
      const list = SCHOOL_DOOR[st] || SCHOOL_DOOR.closed;
      say(list[doorLine++ % list.length]);
    },
  });

  // The timetable in a frame beside the door, at an adult's eye height.
  const ttAt = worldOf(m, doorL + 1.8, 1.55, 0.05);
  S.box('trim', 0.04, 1.02, 0.82, ttAt.x - 0.01, ttAt.y, ttAt.z);
  S.sign(timetableTexture(), 0.72, 0.9, ttAt.x - 0.035, ttAt.y, ttAt.z, -Math.PI / 2).name = 'schoolTimetable';
  spots.push({
    id: 'timetable',
    pos: new THREE.Vector3(ttAt.x - 0.05, ttAt.y, ttAt.z),
    radius: 2.2,
    minDot: 0.85,
    label: EAST_LABELS.timetable,
    use() {
      io.read?.({ kind: 'look', title: TIMETABLE.title, lines: [...TIMETABLE.rows.map(([w, k]) => `${w}  ${clockText(HOURS[k])}`), TIMETABLE.foot] });
    },
  });

  // Coat hooks at child height on the front, and one coat left behind.
  const hookZ = [-29.6, -30.1, -30.6, -31.1, -31.6, -32.1, -32.6, -33.1];
  for (const z of hookZ) S.box('metal', 0.12, 0.04, 0.04, Y.x1 - 0.06, 1.15, z);
  const coatZ = hookZ[hookZ.length - 1 - Math.floor(random() * 3)];
  const coatKey = ['paintBlue', 'paintOrange', 'paintGreen', 'paintYellow'][Math.floor(random() * 4) % 4];
  S.box(coatKey, 0.12, 0.6, 0.38, Y.x1 - 0.1, 0.85, coatZ);
  S.box(coatKey, 0.12, 0.14, 0.2, Y.x1 - 0.1, 1.2, coatZ);
  spots.push({
    id: 'coat',
    pos: new THREE.Vector3(Y.x1 - 0.1, 0.9, coatZ),
    radius: 2.2,
    minDot: 0.8,
    label: EAST_LABELS.coat,
    use() {
      io.read?.({ ...COAT });
    },
  });

  // In school hours: lit classrooms, coats on every hook, bicycles in the rack. Two meshes,
  // shown and hidden together by the clock.
  const litGeos = [];
  for (const f of [0, 1]) {
    for (let lx = -10.5; lx <= 10.6; lx += 3) {
      if (f === 0 && Math.abs(lx - doorL) < 2.2) continue;
      litGeos.push(new THREE.PlaneGeometry(1.1, 1.4).translate(lx, 1.9 + f * 3, 0.067).applyMatrix4(m));
    }
  }
  const lit = new THREE.Mesh(mergeGeometries(litGeos, false), new THREE.MeshBasicMaterial({ color: '#efe2b4' }));
  litGeos.forEach((g) => g.dispose());
  lit.name = 'schoolLit';
  const busy = [];
  const COATS = ['#5d7fa6', '#c9774a', '#7f9a62', '#d8b84a', '#9a5f6e', '#6d6f73'];
  hookZ.forEach((z, i) => {
    if (z === coatZ) return;
    const col = COATS[Math.floor(random() * COATS.length) % COATS.length];
    busy.push(tinted(new THREE.BoxGeometry(0.1, 0.5 + (i % 3) * 0.06, 0.34).translate(Y.x1 - 0.1, 0.9, z), col));
  });
  const BIKE = { x: 60.7, z0: -34.4, n: 9, step: 0.48 };
  for (let i = 0; i < BIKE.n; i++) busy.push(...bicycle(BIKE.x, BIKE.z0 - i * BIKE.step, COATS[Math.floor(random() * COATS.length) % COATS.length]));
  const busyMesh = new THREE.Mesh(mergeGeometries(busy, false), new THREE.MeshLambertMaterial({ vertexColors: true }));
  busy.forEach((g) => g.dispose());
  busyMesh.name = 'schoolBusy';
  S.group.add(lit, busyMesh);
  // The rack itself is always there: a low rail with hoops.
  const rackZ1 = BIKE.z0 - (BIKE.n - 1) * BIKE.step;
  S.box('metal', 0.05, 0.05, BIKE.z0 - rackZ1 + 0.4, BIKE.x + 0.35, 0.42, (BIKE.z0 + rackZ1) / 2);
  for (let i = 0; i < BIKE.n; i++) S.box('metal', 0.04, 0.42, 0.04, BIKE.x + 0.35, 0.21, BIKE.z0 - i * BIKE.step);
  S.solid(BIKE.x + 0.32, BIKE.x + 0.38, BIKE.z0 + 0.2, rackZ1 - 0.2);
  // Each bicycle, when they are there (showSession): wheels and frame, and the handlebars.
  // There is no room between two to walk through, but there is no wall either.
  const bikeSolids = [];
  for (let i = 0; i < BIKE.n; i++) {
    for (let k = 0; k < 2; k++) {
      S.solid(0, 0, 0, 0);
      bikeSolids.push(S.colliders[S.colliders.length - 1]);
    }
  }
  const placeBikes = (on) => {
    bikeSolids.forEach((r, j) => {
      const z = BIKE.z0 - Math.floor(j / 2) * BIKE.step;
      const bars = j % 2 === 1;
      // Away, a rectangle of no size on the rail.
      r.minX = on ? BIKE.x + (bars ? 0.42 : -0.83) : BIKE.x + 0.35;
      r.maxX = on ? BIKE.x + (bars ? 0.46 : 0.83) : BIKE.x + 0.35;
      r.minZ = z - (on ? (bars ? 0.23 : 0.05) : 0);
      r.maxZ = z + (on ? (bars ? 0.23 : 0.05) : 0);
    });
  };
  spots.push({
    id: 'bikes',
    pos: new THREE.Vector3(BIKE.x - 0.5, 0.6, (BIKE.z0 + rackZ1) / 2),
    radius: 2.4,
    minDot: 0.7,
    label: () => (busyMesh.visible ? EAST_LABELS.bikes : ''),
    use() {
      sound().click?.();
      io.read?.({ ...BIKES });
    },
  });
  let session = null; // whether the school is in session, as last shown
  const showSession = (on) => {
    if (on === session) return;
    session = on;
    lit.visible = on;
    busyMesh.visible = on;
    placeBikes(on);
  };

  // Hopscotch: two rows of squares, nearly the same. One square in the second row is bigger.
  const odd = 3 + Math.floor(random() * 5);
  for (let i = 0; i < 9; i++) {
    const x = 46.2 + i * 0.64;
    S.flat(i % 2 ? 'paintYellow' : 'paintBlue', x, x + 0.56, -37.0, -37.56, 0.012);
    const big = i === odd ? 0.07 : 0;
    S.flat(i % 2 ? 'paintYellow' : 'paintBlue', x - big, x + 0.56 + big, -38.05 + big, -38.61 - big, 0.012);
  }
  spots.push({
    id: 'hopscotch',
    pos: new THREE.Vector3(49.1, 0.3, -37.8),
    radius: 2.6,
    minDot: 0.6,
    label: EAST_LABELS.hopscotch,
    use() {
      sound().click?.();
      say(HOPSCOTCH[Math.floor(random() * HOPSCOTCH.length) % HOPSCOTCH.length]);
    },
  });

  // The drawing wall, on the north fence.
  S.box('trim', 6.1, 1.6, 0.05, 56, 0.95, Y.zN + 0.06);
  S.sign(drawingsTexture(Math.floor(random() * 8), random), 6, 1.5, 56, 0.95, Y.zN + 0.095).name = 'drawings';
  spots.push({
    id: 'drawings',
    pos: new THREE.Vector3(56, 0.95, Y.zN + 0.1),
    radius: 2.8,
    minDot: 0.75,
    label: EAST_LABELS.drawings,
    use() {
      sound().paper?.();
      io.read?.({ ...DRAWINGS });
    },
  });

  // A small slide on the west edge, a bench by the school, a camera over the yard.
  for (const [x, z] of [[45.3, -17.6], [46.1, -17.6], [45.3, -18.3], [46.1, -18.3]]) S.box('metal', 0.06, 1.2, 0.06, x, 0.6, z);
  S.box('paintYellow', 1.0, 0.08, 0.9, 45.7, 1.2, -17.95);
  for (let i = 1; i < 4; i++) S.box('metal', 0.8, 0.04, 0.04, 45.7, i * 0.3, -17.55);
  const chute = new THREE.Matrix4().makeRotationX(-0.297).setPosition(45.7, 0.66, -20.1);
  S.box('paintBlue', 0.6, 0.05, 3.76, 0, 0, 0, chute);
  for (const s of [-1, 1]) S.box('paintBlue', 0.04, 0.16, 3.76, s * 0.3, 0.08, 0, chute);
  S.solid(45.2, 46.2, -17.5, -18.4); // the ladder and the platform
  S.solid(45.38, 46.02, -18.4, -21.85); // the chute, to where it is ankle high
  S.bench(61.0, -20.5, -Math.PI / 2);
  S.lamp(45.2, -34.5, -Math.PI / 2);

  // The ball.
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), kit.lambert('#ffffff', { map: kit.keepTex(ballTexture()) }));
  ballMesh.name = 'yardBall';
  S.group.add(ballMesh);
  const ball = { x: 52, z: -26, vx: 0, vz: 0, r: 0.12 };
  const ballPos = new THREE.Vector3(ball.x, ball.r, ball.z);
  const ballBounds = { minX: Y.x0 + 0.1 + ball.r, maxX: Y.x1 - 0.05 - ball.r, minZ: Y.zN + 0.1 + ball.r, maxZ: Y.zS - 0.1 - ball.r };
  const ballObstacles = [
    { minX: HALL.x0 - 0.15, maxX: HALL.x1 + 0.15, minZ: HALL.zN - 0.1, maxZ: Y.zS + 0.5 }, // the practice hallway, solid to the fence
    { minX: 45.2, maxX: 46.2, minZ: -21.95, maxZ: -17.5 }, // slide
    { minX: 60.7, maxX: Y.x1 + 0.5, minZ: -21.5, maxZ: -19.5 }, // bench
    { minX: BIKE.x - 0.85, maxX: Y.x1 + 0.5, minZ: rackZ1 - 0.3, maxZ: BIKE.z0 + 0.3 }, // the bicycle rack
  ];
  const lastP = { x: 0, z: 0, yaw: NaN, ok: false };
  const player = { x: 0, z: 0, vx: 0, vz: 0 };
  let havePrev = false;
  let kickCool = 0;
  const kickBall = (speed) => {
    let dx = ball.x - lastP.x;
    let dz = ball.z - lastP.z;
    let d = Math.hypot(dx, dz);
    if (!lastP.ok || d < 1e-3) {
      const a = random() * Math.PI * 2;
      dx = Math.cos(a);
      dz = Math.sin(a);
      d = 1;
    }
    ball.vx = (dx / d) * speed;
    ball.vz = (dz / d) * speed;
    sound().kick?.();
    kickCool = 0.4;
  };
  spots.push({
    id: 'ball',
    pos: ballPos,
    radius: 2.0,
    minDot: 0.75,
    label: EAST_LABELS.ball,
    use: () => kickBall(6 + random() * 2),
  });
  const stepOpts = { bounds: ballBounds, obstacles: ballObstacles, player: null };
  const qa = new THREE.Quaternion();
  const axis = new THREE.Vector3();

  S.finish();
  // Where the player may walk in the yard: around the practice hallway and inside it.
  S.walk(40.5, Y.x0 + 1.1, Y.gateS - M, Y.gateN + M); // through the gate, from the end of the road
  // Edges a little short of where the colliders stop the player (0.3 from them), so that what
  // stops you is the fence or the wall itself, not empty ground in front of it. (The school's
  // front keeps M: its sills stand out from the wall.)
  const F = 0.04 + 0.28; // from a fence line (posts 0.04 either side)
  const R = 0.28; // from a collider's face
  S.walk(Y.x0 + F, Y.x1 - M, HALL.zN - HALL.t / 2 - R, Y.zN + F); // north of the hallway
  S.walk(Y.x0 + F, Y.x1 - M, Y.zS - M, HALL.zN + HALL.t / 2 + R); // the strip the hallway stands in (clear of its south wall)
  S.walk(Y.x0 + F, HALL.x0 - 0.1 - R, Y.zS - F, -17.2); // round its west end
  S.walk(HALL.x1 + 0.1 + R, Y.x1 - M, Y.zS - F, -17.2); // and its east end

  // ===== 2. The practice hallway =====
  const H = kit.part('practice');
  const hx = (HALL.x0 + HALL.x1) / 2;
  const hl = HALL.x1 - HALL.x0;
  for (const z of [HALL.zS, HALL.zN]) {
    H.box('paintCream', hl, HALL.h, HALL.t, hx, HALL.h / 2, z);
    H.box('paintBlue', hl + 0.04, 0.1, HALL.t + 0.04, hx, HALL.h + 0.05, z);
    H.box('paintGreen', hl + 0.02, 0.14, HALL.t + 0.02, hx, 0.07, z);
    wall(H, HALL.x0, HALL.x1, z - HALL.t / 2, z + HALL.t / 2);
  }
  H.flat('paintCream', HALL.x0, HALL.x1, HALL.zS, HALL.zN, 0.008); // a pale floor, like the real one
  // Two arches; the first says the rule, the last says EXIT with a gold star.
  const arch = (x, top) => {
    for (const z of [HALL.zS, HALL.zN]) {
      H.box('paintYellow', 0.2, top, 0.2, x, top / 2, z);
      H.solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1);
    }
    H.box('paintOrange', 0.24, top - 2.1, HALL.zS - HALL.zN + 0.2, x, (top + 2.1) / 2, HALL.z); // the board the signs hang on
  };
  arch(HALL.x0, 3.0);
  arch(HALL.x1, 3.5);
  if (Array.isArray(signs.practiceRules) || typeof signs.practiceRules === 'string') {
    H.sign(linesTexture(signs.practiceRules, 1024, 256, P.paintYellow, INK), 2.6, 0.65, HALL.x0 - 0.13, 2.55, HALL.z, -Math.PI / 2).name = 'practiceRules';
  }
  H.sign(exitTexture(String(signs.practiceExit || '')), 1.5, 0.47, HALL.x1 - 0.13, 3.15, HALL.z, -Math.PI / 2, { basic: true }).name = 'practiceExit';
  const [starCanvas, starG] = makeCanvas(512, 112);
  drawStars(starG, 0);
  const starTex = toTexture(starCanvas);
  H.sign(starTex, 2.2, 0.48, HALL.x1 - 0.13, 2.55, HALL.z, -Math.PI / 2).name = 'practiceStars';
  // The pictures: one strip of four on each wall.
  const strips = [];
  for (const [z, rot] of [[HALL.zS - HALL.t / 2 - 0.01, Math.PI], [HALL.zN + HALL.t / 2 + 0.01, 0]]) {
    const [c, g] = makeCanvas(1024, 256);
    const tex = toTexture(c);
    const mesh = H.sign(tex, PICS.len, PICS.h, PICS.x, PICS.y, z, rot);
    mesh.name = 'practicePictures';
    strips.push({ g, tex });
  }
  // SAME and DIFFERENT: big round buttons on posts, facing the way you came.
  kit.mat('buttonRed', '#c4574a');
  for (const [z, key, text, bg] of [
    [BUTTONS.same, 'paintGreen', PRACTICE.buttons.same, P.paintGreen],
    [BUTTONS.different, 'buttonRed', PRACTICE.buttons.different, '#c4574a'],
  ]) {
    H.box('metal', 0.1, BUTTONS.y, 0.1, BUTTONS.x + 0.08, BUTTONS.y / 2, z);
    H.box('paintCream', 0.08, 0.6, 0.6, BUTTONS.x + 0.04, BUTTONS.y, z);
    H.push(key, new THREE.CylinderGeometry(0.22, 0.22, 0.1, 20).rotateZ(Math.PI / 2).translate(BUTTONS.x - 0.02, BUTTONS.y, z));
    H.sign(signTexture(text, 256, 64, { bg, fg: '#ffffff', border: false }), 0.6, 0.15, BUTTONS.x, BUTTONS.y + 0.42, z, -Math.PI / 2).name = 'practiceButtonLabel';
    H.solid(BUTTONS.x - 0.05, BUTTONS.x + 0.15, z - 0.3, z + 0.3);
  }
  H.finish();

  const practice = createPractice({ rng: random, slots: SLOTS });
  let pending = false; // the pictures still show last round
  let pendingFor = 0;
  let armed = true; // may answer now
  let hintIn = -1;
  let toldAgain = false;
  const redraw = () => {
    const view = practice.view();
    strips.forEach((s, i) => {
      drawStrip(s.g, view, i * 4);
      s.tex.needsUpdate = true;
    });
  };
  const redrawStars = () => {
    drawStars(starG, practice.stars);
    starTex.needsUpdate = true;
  };
  const press = (same) => {
    if (!armed || pending) return;
    sound().click?.();
    const r = practice.answer(same);
    const list = r.outcome === 'wrong' ? PRACTICE.wrong : PRACTICE.right;
    const line = PRACTICE[r.outcome] && typeof PRACTICE[r.outcome] === 'string' ? PRACTICE[r.outcome] : list[Math.floor(random() * list.length) % list.length];
    if (r.correct) sound().star?.();
    else sound().buzzer?.();
    say(line, PRACTICE.voice);
    redrawStars();
    pending = true;
    pendingFor = 0;
    armed = false;
    if (!toldAgain) hintIn = 3.5;
  };
  const canPress = () => armed && !pending;
  spots.push(
    {
      id: 'practiceSame',
      pos: new THREE.Vector3(BUTTONS.x - 0.05, BUTTONS.y, BUTTONS.same),
      radius: 2.0,
      minDot: 0.9,
      label: () => (canPress() ? EAST_LABELS.same : ''),
      enabled: canPress,
      use: () => press(true),
    },
    {
      id: 'practiceDifferent',
      pos: new THREE.Vector3(BUTTONS.x - 0.05, BUTTONS.y, BUTTONS.different),
      radius: 2.0,
      minDot: 0.9,
      label: () => (canPress() ? EAST_LABELS.different : ''),
      enabled: canPress,
      use: () => press(false),
    },
  );
  // Pictures change only while nobody is looking at them.
  const seesPictures = (p) => {
    const dx = PICS.x - p.x;
    const dz = HALL.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 3) return true;
    if (d > 40) return false;
    if (!Number.isFinite(p.yaw)) return d < 15;
    return (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d > 0.2;
  };
  const atStart = (p) => p.x < HALL.x0 + 1.2 && p.x > HALL.x0 - 3 && p.z < HALL.zS + 1 && p.z > HALL.zN - 2;

  // ===== 3. The wall at the city's edge =====
  const E = kit.part('edge');
  const W = EDGE.wall;
  E.flat('dirt', 54, W, -60, -86, 0.004);
  kit.mat('panelB', '#a8a7a2');
  // Panels from the corner by the school northward, as far as the sky; seams and lifting loops.
  let i = 0;
  for (let z = -41; z > -178; z -= EDGE.panel, i++) {
    const zc = z - EDGE.panel / 2;
    if (zc < EDGE.gapZ0 && zc > EDGE.gapZ1) continue;
    E.box(i % 3 === 1 ? 'panelB' : 'concrete', 0.4, EDGE.h, EDGE.panel - 0.06, W + 0.2, EDGE.h / 2, zc);
    E.box('darkConcrete', 0.36, EDGE.h, 0.06, W + 0.2, EDGE.h / 2, z);
    if (z > -100) for (const s of [-1, 1]) E.box('metal', 0.08, 0.3, 0.3, W + 0.2, EDGE.h + 0.12, zc + s * 1.2);
  }
  wall(E, W, W + 0.4, -41, -69);
  wall(E, W, W + 0.4, -77, -178);
  // It turns east past the school and goes on south behind the blocks.
  E.box('concrete', 26, EDGE.h, 0.4, W + 13, EDGE.h / 2, -41);
  E.box('concrete', 0.4, EDGE.h, 139, 92, EDGE.h / 2, -41 + 69.5);
  for (let z = -41; z < 98; z += EDGE.panel) E.box('darkConcrete', 0.44, EDGE.h, 0.06, 92, EDGE.h / 2, z);

  // The gap: scaffolding in front, a pale tarpaulin across it that moves in the wind.
  const gapC = (EDGE.gapZ0 + EDGE.gapZ1) / 2;
  const gapW = EDGE.gapZ0 - EDGE.gapZ1;
  for (const z of [-69.2, -71.2, -74.9, -76.9]) {
    E.box('metal', 0.07, EDGE.h, 0.07, 65.75, EDGE.h / 2, z);
    E.solid(65.715, 65.785, z - 0.035, z + 0.035);
  }
  for (let y = 2.3; y < EDGE.h; y += 2.3) E.box('metal', 0.06, 0.06, gapW, 65.75, y, gapC);
  for (let y = 2.3; y < EDGE.h; y += 2.3) E.box('wood', 0.9, 0.05, gapW, 65.35, y - 0.05, gapC); // planks to stand on
  wall(E, W + 0.1, W + 0.34, EDGE.gapZ1, EDGE.gapZ0); // the tarpaulin, and the boards behind it
  const TW = gapW + 0.2;
  const TH = EDGE.h - 0.3;
  const tu = (TEAR.z - (gapC - TW / 2)) / TW;
  const tv = TEAR.y / TH;
  const tarpGeo = new THREE.PlaneGeometry(TW, TH, 16, 12).rotateY(-Math.PI / 2).translate(W + 0.1, TH / 2, gapC);
  const tarp = new THREE.Mesh(tarpGeo, kit.lambert('#ffffff', { map: kit.keepTex(tarpTexture(tu, tv)), side: THREE.DoubleSide }));
  tarp.name = 'wallTarp';
  E.group.add(tarp);
  const tarpPos = tarpGeo.attributes.position;
  const tarpNorm = tarpGeo.attributes.normal;
  const tarpBase = Float32Array.from(tarpPos.array);
  const tarpU = new Float32Array(tarpPos.count);
  const tarpV = new Float32Array(tarpPos.count);
  for (let j = 0; j < tarpPos.count; j++) {
    tarpU[j] = (tarpBase[j * 3 + 2] - (gapC - TW / 2)) / TW;
    tarpV[j] = tarpBase[j * 3 + 1] / TH;
  }
  const billow = (u, v, t, amp) =>
    amp * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * (Math.sin(t * 1.7 + u * 5 + v * 3) + 0.4 * Math.sin(t * 2.9 - u * 4));
  // Where the bottom edge comes loose after dark: right in front of the gap in the barrier.
  // Each corner of the cloth there lifts toward you and up, leaving a hole underneath.
  const HOLE = { z: -73.2, half: 0.75 };
  const looseX = new Float32Array(tarpPos.count);
  const looseY = new Float32Array(tarpPos.count);
  for (let j = 0; j < tarpPos.count; j++) {
    const dz = Math.abs(tarpBase[j * 3 + 2] - HOLE.z);
    if (tarpV[j] > 0.01 || dz > HOLE.half + 0.3) continue;
    const k = clamp(1 - dz / (HOLE.half + 0.3), 0, 1);
    looseX[j] = -0.5 * k;
    looseY[j] = 0.55 * k;
  }
  let flap = 0; // 0 tied down, 1 loose
  let isLoose = false;

  // By day the bottom edge is tied to pegs and a work lamp shines on it; boards behind.
  kit.mat('workLamp', '#f4f0dc', { emissive: new THREE.Color('#fff1c0') });
  E.box('metal', 0.05, 1.6, 0.05, 64.6, 0.8, -70.9);
  for (const a of [0, 2.1, 4.2]) E.box('metal', 0.04, 0.04, 0.5, 64.6 + Math.sin(a) * 0.2, 0.02, -70.9 + Math.cos(a) * 0.2);
  E.push('workLamp', new THREE.BoxGeometry(0.22, 0.18, 0.3).rotateY(-0.9).rotateZ(0.5).translate(64.65, 1.65, -71.0));
  E.solid(64.44, 64.86, -71.18, -70.82); // its stand and head, at the edge of the way through
  const ties = [];
  for (let z = EDGE.gapZ0 - 0.4; z > EDGE.gapZ1 + 0.3; z -= 0.5) {
    const near = Math.abs(z - HOLE.z) < HOLE.half + 0.2;
    const rope = new THREE.BoxGeometry(0.3, 0.015, 0.015).rotateZ(0.5).translate(W - 0.04, 0.07, z);
    const peg = new THREE.BoxGeometry(0.04, 0.12, 0.04).translate(W - 0.17, 0.06, z);
    if (near) ties.push(tinted(rope, '#c9c2a4'), tinted(peg, '#6b5a40'));
    else {
      E.push('wood', rope);
      E.push('wood', peg);
    }
  }
  for (let i = 0; i < 4; i++) ties.push(tinted(new THREE.BoxGeometry(0.03, 0.14, HOLE.half * 2 + 0.4).translate(W + 0.32, 0.08 + i * 0.15, HOLE.z), i % 2 ? '#8a7350' : '#7a6646'));
  // Behind the boards, darkness: only seen at night, when the boards are gone.
  E.push('void', new THREE.PlaneGeometry(HOLE.half * 2 + 0.4, 0.62).rotateY(-Math.PI / 2).translate(W + 0.4, 0.31, HOLE.z));
  const dayOnly = new THREE.Mesh(mergeGeometries(ties, false), new THREE.MeshLambertMaterial({ vertexColors: true }));
  ties.forEach((g) => g.dispose());
  dayOnly.name = 'wallTies';
  E.group.add(dayOnly);
  let underLooked = false; // looked under it tonight: now you can go
  spots.push({
    id: 'underWall',
    pos: new THREE.Vector3(W - 0.15, 0.15, HOLE.z),
    radius: 1.9,
    minDot: 0.5,
    low: true,
    label: () => (isLoose && underLooked ? EAST_LABELS.underGo : EAST_LABELS.underLook),
    use() {
      if (isLoose && underLooked) {
        sound().rustle?.();
        io.leave?.('under');
        return;
      }
      sound().whisper?.();
      io.read?.({ ...(isLoose ? UNDER.night : UNDER.day) });
      underLooked = isLoose;
    },
  });
  let gapView = GAP.views[0];
  spots.push({
    id: 'gap',
    pos: TEAR.clone(),
    radius: 2.4,
    minDot: 0.8,
    label: EAST_LABELS.gap,
    use() {
      sound().whisper?.();
      io.read?.({ kind: GAP.kind, title: GAP.title, lines: gapView.slice() });
    },
  });

  // The low barrier in front of the site; one section has been pulled aside by the gap.
  const barrier = (z0, z1) => {
    for (let z = z0; z > z1 + 0.5; z -= 2) {
      const zc = z - 1;
      E.box('bollard', 0.06, 0.5, 1.9, EDGE.barrier, 0.65, zc);
      for (const s of [-0.8, 0.8]) E.box('kerb', 0.4, 0.12, 0.12, EDGE.barrier, 0.06, zc + s);
      for (const s of [-0.8, 0.8]) E.box('metal', 0.05, 0.9, 0.05, EDGE.barrier, 0.45, zc + s);
    }
    // As thick as the rails, and only as long as they go.
    const n = Math.ceil((z0 - z1 - 0.5) / 2);
    wall(E, EDGE.barrier - 0.035, EDGE.barrier + 0.035, z0 - 0.05, z0 - 2 * (n - 1) - 1.95);
  };
  barrier(-61, -71.5);
  barrier(-74.5, -85);
  const aside = frame(63.4, -70.5, 0.55);
  E.box('bollard', 1.9, 0.5, 0.06, 0, 0.65, 0, aside);
  E.box('metal', 1.6, 0.05, 0.4, 0, 0.03, 0, aside);
  // Its end pokes into the way through the gap: three steps along the slant.
  for (const [x0, x1, z0, z1] of [[64.08, 64.25, -71.04, -70.88], [63.92, 64.08, -70.955, -70.79], [63.76, 63.92, -70.86, -70.69]]) E.solid(x0, x1, z0, z1);
  E.sign(linesTexture(BARRIER_SIGN, 512, 160, COLOURS.signPlate, '#2a2c30'), 1.2, 0.38, EDGE.barrier - 0.04, 0.68, -66, -Math.PI / 2).name = 'barrierSign';

  // Floodlights, a stack of panels waiting, a crane.
  for (const z of [-63, -83]) {
    E.box('metal', 0.15, 7.2, 0.15, 63.3, 3.6, z);
    E.box('metal', 0.1, 0.1, 1.6, 63.3, 7.1, z);
    for (const s of [-0.5, 0.5]) E.box('lamp', 0.3, 0.45, 0.6, 63.15, 7.35, z + s);
  }
  for (let l = 0; l < 3; l++) {
    E.box('concrete', 3.9, 0.35, 6, 58.5, 0.25 + l * 0.45, -81.8);
    for (const s of [-2, 2]) E.box('wood', 3.9, 0.08, 0.2, 58.5, 0.04 + l * 0.45, -81.8 + s);
  }
  E.solid(56.55, 60.45, -78.8, -84.8);
  E.box('metal', 1.0, 24, 1.0, 73, 12, -66);
  E.box('metal', 22, 0.8, 0.8, 71, 24.4, -66);
  E.box('darkConcrete', 2.4, 1.6, 1.6, 80.5, 23.6, -66);
  E.box('metal', 1.4, 1.4, 1.4, 73.6, 23.2, -66);
  E.box('metal', 0.6, 0.3, 0.4, 64.5, 24, -66); // the trolley
  const crane = new THREE.Group();
  crane.position.set(64.5, 23.8, -66);
  crane.name = 'craneLoad';
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.04, 9, 0.04).translate(0, -4.5, 0), kit.mats.metal);
  const load = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 4).translate(0, -12, 0), kit.mats.concrete);
  crane.add(cable, load);
  E.group.add(crane);
  E.lamp(55.2, -63.5, -Math.PI / 2);
  E.finish();
  E.walk(53.5, EDGE.barrier - 0.035 - 0.28, -68, -78); // from the end of the north road (to 0.3 from the rails)
  E.walk(54 + M, EDGE.barrier - 0.035 - 0.28, -61 - M, -85 + M); // the open ground
  E.walk(EDGE.barrier - 1, W - 0.5, -70.95, -74.55); // through the gap in the barrier (between the rails' ends), up to the tarpaulin

  // ===== Running it =====
  let time = 0;
  const p = lastP;

  function update(dt, who) {
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    time += dt;
    readPlayer(who, p);
    // The player's speed, from where they were last frame (a jump is a teleport, not a run).
    if (p.ok && havePrev && dt > 0) {
      const vx = (p.x - player.x) / dt;
      const vz = (p.z - player.z) / dt;
      const fast = Math.hypot(vx, vz) > 12;
      player.vx = fast ? 0 : vx;
      player.vz = fast ? 0 : vz;
    } else {
      player.vx = 0;
      player.vz = 0;
    }
    if (p.ok) {
      player.x = p.x;
      player.z = p.z;
      havePrev = true;
    }

    // The ball, while anyone is near it or it is still rolling.
    kickCool -= dt;
    const near = p.ok && Math.abs(p.x - ball.x) < 30 && Math.abs(p.z - ball.z) < 30;
    if (near || ball.vx !== 0 || ball.vz !== 0) {
      const ox = ball.x;
      const oz = ball.z;
      stepOpts.player = p.ok ? player : null;
      const hit = stepBall(ball, dt, stepOpts);
      if (hit > 1.5 && kickCool <= 0) {
        sound().kick?.();
        kickCool = 0.4;
      }
      if (Math.hypot(ball.vx, ball.vz) < 0.02) {
        ball.vx = 0;
        ball.vz = 0;
      }
      const mx = ball.x - ox;
      const mz = ball.z - oz;
      const d = Math.hypot(mx, mz);
      if (d > 1e-5) {
        axis.set(mz / d, 0, -mx / d);
        qa.setFromAxisAngle(axis, d / ball.r);
        ballMesh.quaternion.premultiply(qa);
      }
    }
    ballPos.set(ball.x, ball.r, ball.z);
    ballMesh.position.copy(ballPos);

    // The practice hallway.
    if (pending) {
      pendingFor += dt;
      if ((p.ok && !seesPictures(p)) || pendingFor > 25) {
        redraw();
        pending = false;
      }
    }
    if (!armed && !pending && p.ok && atStart(p)) armed = true;
    if (hintIn > 0) {
      hintIn -= dt;
      if (hintIn <= 0 && !armed) {
        say(PRACTICE.again);
        toldAgain = true;
      }
    }

    // The clock: classrooms lit in school hours; after dark the lamp is off and the cloth loose.
    const now = minutes();
    showSession(inSession(now, day()));
    const night = loose(now);
    if (night !== isLoose) {
      isLoose = night;
      dayOnly.visible = !night;
      kit.mats.workLamp.emissive.set(night ? '#000000' : '#fff1c0');
      kit.mats.workLamp.color.set(night ? '#55534c' : '#f4f0dc');
      if (!night) underLooked = false;
    }
    flap += ((isLoose ? 1 : 0) - flap) * Math.min(1, dt * 2);

    // The wall: the crane's load sways, the tarpaulin moves (only when someone is there).
    if (p.ok && p.x > 40 && p.z < -40) {
      crane.rotation.z = Math.sin(time * 0.45) * 0.025;
      crane.rotation.x = Math.sin(time * 0.31 + 1) * 0.02;
      load.rotation.y = Math.sin(time * 0.2) * 0.25;
      const amp = 0.18 + windAt(p.x, p.z) * 0.22;
      const e = 0.01;
      for (let j = 0; j < tarpPos.count; j++) {
        const u = tarpU[j];
        const v = tarpV[j];
        const b = billow(u, v, time, amp);
        tarpPos.array[j * 3] = tarpBase[j * 3] + b + looseX[j] * flap;
        tarpPos.array[j * 3 + 1] = tarpBase[j * 3 + 1] + looseY[j] * flap;
        // The slope of the cloth, for its shading: facing west, tilted by how it bulges.
        const du = (billow(u + e, v, time, amp) - b) / (e * TW);
        const dv = (billow(u, v + e, time, amp) - b) / (e * TH);
        const len = Math.hypot(1, du, dv);
        tarpNorm.array[j * 3] = -1 / len;
        tarpNorm.array[j * 3 + 1] = dv / len;
        tarpNorm.array[j * 3 + 2] = du / len;
      }
      tarpPos.needsUpdate = true;
      tarpNorm.needsUpdate = true;
    }
  }

  function reset({ day } = {}) {
    practice.reset();
    redraw();
    redrawStars();
    pending = false;
    armed = true;
    hintIn = -1;
    toldAgain = false;
    ball.x = 48 + random() * 10;
    ball.z = -19 - random() * 15;
    ball.vx = 0;
    ball.vz = 0;
    havePrev = false;
    const n = GAP.views.length;
    const d = Number.isFinite(day) ? Math.floor(day) - 1 : Math.floor(random() * n);
    gapView = GAP.views[((d % n) + n) % n];
    doorLine = Math.floor(random() * 4);
    if (Number.isFinite(day)) today = Math.max(1, Math.floor(day));
    underLooked = false;
    session = null;
    showSession(inSession(minutes(), today));
  }
  reset({});

  const windP = { x: 0, z: 0, yaw: 0, ok: false };
  function wind(who) {
    const q = readPlayer(who, windP);
    return q.ok ? windAt(q.x, q.z) : 0;
  }

  const anchors = {
    practice: new THREE.Vector3(53.5, 1.1, HALL.zN - HALL.t / 2 - 0.02),
    wall: new THREE.Vector3(W - 0.02, 4, -65),
    schoolDoor: doorPos.clone(),
    ball: ballPos,
  };

  return {
    parts: [S, H, E],
    anchors,
    spots,
    update,
    reset,
    wind,
    walls,
    // For tests: the game and the ball as they are now.
    debug: { practice, ball, ballBounds, isArmed: () => armed && !pending, press },
  };
}
