import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './cityPlan.js';
import { PEOPLE } from './people.js';
import { ROLLER_REACH } from './crowd.js';
import { makeCanvas, FONT, zebraBars } from './cityKit.js';
import { isWorkday, weekNumber, MINUTES_PER_SECOND } from '../../game/week.js';
import * as T from '../../data/painters.js';

// The crossing painters: a crew of two with a hand cart, traffic cones and a fold-out sign.
// On working days they repaint one zebra crossing from half past nine to twelve and another
// from one to half past three (a different pair every day). They cone off half the crossing,
// one of them rolls paint along a stripe while the other tops up the tray, moves the cones and
// checks the line, then they swap; then the other half, then they pack up and go. Before they
// start, the stripes they will do are scuffed; behind the roller they are wet for a while.
// Walk through wet paint and you leave footprints. Nights, evenings and weekends: nobody.
//
// The two people are ordinary people of the street, taken in with life.adopt(): they can be
// talked to, freeze at the chime and so on. Where they are and what they do is worked out from
// the time since they started (a timetable), so it is the same whenever the player comes out.

export const SHIFTS = [
  [9 * 60 + 30, 12 * 60],
  [13 * 60, 15 * 60 + 30],
];
const INSET = 0.4; // the stripes stop this far inside the road
const [REACH0, REACH1] = ROLLER_REACH;

// The timetable, in seconds of the player's time from the start of a shift.
const ARRIVE = 16; // walking in with the cart
const CONE_T = 3.2; // to walk to one cone and put it out or pick it up (moving one is two of these)
const SIGN_T = 3;
const GAP = 4.5; // from the end of one stripe to the start of the next: back to where it begins
const BACK = 5; // the cone carrier back at the cart before they go
const LEAVE = 16;
const WAIT_MAX = 110; // the most the timetable waits for them in a shift (s): the morning is over before lunch is
const WAIT_HIDDEN = 40; // of that, for them to turn up unseen
const WAIT_ONE = 20; // and for the cone carrier at any one cone
const PIECE_MAX = 30; // one stripe, at most
const REST = 8; // between the first coat and the second
const PIECE_MIN = 12;
const DRY = 30; // seconds after the roller passes until it is the ordinary colour again
const STROKE = 1.7; // seconds for one push and pull of the roller

// --- Crossings ---------------------------------------------------------------------------------

// One crossing from the numbers cityKit's zebra(axis, a0, a1, b0, b1) is called with: the
// stripes, the way across (axis), where the cart is parked (side) and where the crew come from
// (entry). `end` says which end of the crossing the cart is at: 0 the low end of a0..a1, 1 the
// high end; `out` (+1/-1) which side of the stripes; or give side and entry yourself. `room`
// (+1/-1): the side of it where there is road to step back on, at the end of a stripe. `lane`
// (+1/-1): the half of the road they do, if not the cart's.
export function crossingOf(id, axis, a0, a1, b0, b1, { side = null, entry = null, exit = null, end = 0, out = 1, room = 1, lane = 0 } = {}) {
  const lo = Math.min(b0, b1);
  const vHi = Math.max(b0, b1);
  const uLo = Math.min(a0, a1);
  const uHi = Math.max(a0, a1);
  const stripes = zebraBars(a0, a1).map(([from, to]) => (axis === 'z' ? { minX: lo, maxX: vHi, minZ: from, maxZ: to } : { minX: from, maxX: to, minZ: lo, maxZ: vHi }));
  const xz = (u, v) => (axis === 'z' ? { x: v, z: u } : { x: u, z: v });
  const sideUV = [end ? uHi + INSET + 1.0 : uLo - INSET - 1.0, out > 0 ? vHi + 0.9 : lo - 0.9];
  const s = side || xz(sideUV[0], sideUV[1]);
  const away = end ? 1 : -1;
  const e = entry || (axis === 'z' ? { x: s.x, z: s.z + away * 12 } : { x: s.x + away * 12, z: s.z });
  const box = axis === 'z' ? { minX: lo, maxX: vHi, minZ: uLo, maxZ: uHi } : { minX: uLo, maxX: uHi, minZ: lo, maxZ: vHi };
  // Where they walk on to after the entry, out of sight, when the work is over.
  const el = Math.hypot(e.x - s.x, e.z - s.z) || 1;
  const x = exit || { x: e.x + ((e.x - s.x) / el) * 16, z: e.z + ((e.z - s.z) / el) * 16 };
  return { id, axis, room, lane, ...box, stripes, side: { x: s.x, z: s.z }, entry: { x: e.x, z: e.z }, exit: { x: x.x, z: x.z } };
}

// The crossings they do, with the cart on a quiet bit of pavement beside each, off the walkers'
// lines. On the two big roads only the lane the bus does not use, and not beside the avenues:
// there the bus cuts the corner over both. The rest are in the side streets, where nothing drives.
export function cityCrossings() {
  const C = CITY;
  const { z0: S0, z1: S1 } = C.CROSS1;
  const { z0: N0, z1: N1 } = C.CROSS2;
  const H = C.ZEBRA_HALF - 0.275; // 2.225, as city.js
  // A side street's, as streets.js draws it: over the road whose middle is at z, beside a junction.
  const side = (id, x, z, out, cartZ) => crossingOf(id, 'z', z - 2.68, z + 2.67, x - 1, x + 1, {
    room: out, side: { x: x + out * 1.9, z: cartZ }, entry: { x: x + out * 13, z: cartZ }, exit: { x: x + out * 18, z: cartZ },
  });
  return [
    side('southEast', 37.35, 19, 1, 23.6),
    crossingOf('nMid', 'z', N0 - 0.4, N1 + 0.4, -H, H, { room: -1, lane: 1, side: { x: 4.2, z: N1 - 3.2 }, entry: { x: 10.5, z: N1 - 3.5 }, exit: { x: 28.7, z: N1 - 1.6 } }),
    side('southWest', -37.35, 19, -1, 23.6),
    side('northWest', -28.65, -109, 1, -113.7),
    crossingOf('sMid', 'z', S0 - 0.4, S1 + 0.4, -H, H, { room: -1, side: { x: 3.25, z: S1 - 2.0 }, entry: { x: 5.5, z: -43.5 }, exit: { x: 2.2, z: -60 } }),
    side('northEast', 28.65, -109, -1, -113.7),
  ];
}

// Which crossings are done on a day: [morning, afternoon] as indexes into the list, or null.
export function crossingsFor(day, count) {
  if (!isWorkday(day) || count < 1) return null;
  const d = Math.max(1, Math.floor(day));
  const am = (d * 7 + 3) % count;
  const pm = count > 1 ? (am + 1 + ((d * 3) % (count - 1))) % count : am;
  return [am, pm];
}

// --- Shapes ------------------------------------------------------------------------------------

function tinted(geo, color) {
  const c = new THREE.Color(color);
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
function merged(list) {
  const g = mergeGeometries(list, false);
  list.forEach((p) => p.dispose());
  return g;
}

// A traffic cone, standing on the ground.
function coneGeometry() {
  return merged([
    tinted(new THREE.BoxGeometry(0.34, 0.03, 0.34).translate(0, 0.015, 0), '#b8521f'),
    tinted(new THREE.CylinderGeometry(0.03, 0.12, 0.48, 10).translate(0, 0.27, 0), '#dd6a2c'),
    tinted(new THREE.CylinderGeometry(0.062, 0.082, 0.09, 10).translate(0, 0.31, 0), '#efeee8'),
  ]);
}

// The hand cart: a tray on two wheels at the back and two legs at the front, handles to push
// it by, three tins and a roller tray on top. Its front is -Z.
function cartGeometry() {
  const parts = [
    tinted(new THREE.BoxGeometry(0.62, 0.22, 0.9).translate(0, 0.52, 0), '#5f7a6a'),
    tinted(new THREE.BoxGeometry(0.66, 0.04, 0.94).translate(0, 0.64, 0), '#4c6356'),
    tinted(new THREE.BoxGeometry(0.7, 0.04, 0.04).translate(0, 0.2, 0.3), '#2e3033'),
  ];
  for (const sx of [-1, 1]) {
    parts.push(tinted(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 14).rotateZ(Math.PI / 2).translate(sx * 0.37, 0.2, 0.3), '#222426'));
    parts.push(tinted(new THREE.BoxGeometry(0.04, 0.4, 0.04).translate(sx * 0.27, 0.2, -0.38), '#2e3033'));
    // Handles from the back of the tray up to the bar.
    parts.push(tinted(new THREE.BoxGeometry(0.035, 0.035, 0.42).rotateX(-0.6).translate(sx * 0.27, 0.78, 0.6), '#2e3033'));
  }
  parts.push(tinted(new THREE.BoxGeometry(0.6, 0.04, 0.04).translate(0, 0.9, 0.78), '#2e3033'));
  for (const [x, z] of [[-0.16, -0.24], [0.15, -0.22], [-0.14, 0.05]]) {
    parts.push(tinted(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 12).translate(x, 0.76, z), '#a3a5a3'));
    parts.push(tinted(new THREE.CylinderGeometry(0.101, 0.101, 0.07, 12).translate(x, 0.76, z), '#e2e0d8'));
    parts.push(tinted(new THREE.CylinderGeometry(0.104, 0.104, 0.015, 12).translate(x, 0.865, z), '#8a8c8a'));
  }
  parts.push(tinted(new THREE.BoxGeometry(0.3, 0.05, 0.36).translate(0.12, 0.69, 0.22), '#3a3c3f'));
  return merged(parts);
}

function signTex() {
  const [c, g] = makeCanvas(256, 360);
  g.fillStyle = '#e8c33a';
  g.fillRect(0, 0, 256, 360);
  g.strokeStyle = '#2a2c30';
  g.lineWidth = 10;
  g.strokeRect(12, 12, 232, 336);
  g.fillStyle = '#2a2c30';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const words = String(T.SIGN_TOP).split(' ');
  g.font = `bold 58px ${FONT}`;
  words.forEach((w, i) => g.fillText(w, 128, 120 + i * 70 - (words.length - 1) * 20));
  g.font = `bold 24px ${FONT}`;
  g.fillText(T.SIGN_SMALL, 128, 300);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Worn paint: white with the road showing through in patches (multiplied by the paint colour).
function scuffTex(rng) {
  const [c, g] = makeCanvas(64, 256);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 70; i++) {
    const v = 70 + Math.floor(rng() * 60);
    g.fillStyle = `rgb(${v},${v},${v + 4})`;
    g.beginPath();
    g.ellipse(rng() * 64, rng() * 256, 2 + rng() * 9, 3 + rng() * 22, rng() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// --- The crew and their work -------------------------------------------------------------------

const LOOK = { coat: '#d9d6cc', pants: '#c9c4b8', hat: '#e4e1d8', hatStyle: 'cap', top: 'overalls', skirt: null, scarf: null, bag: null, band: true };
const MAX_CONES = 6;
const MAX_PRINTS = 24;
const PRINT_STEP = 0.62;
const WET_FEET = 6; // metres of footprints after stepping in it

export function createPainters(kit, { life, crossings = cityCrossings(), rng = Math.random, io = {}, colour = '#f2f2ee' } = {}) {
  const rand = typeof rng === 'function' ? rng : Math.random;
  const part = kit.part('painters');
  const group = part.group;

  // --- Each crossing, worked out once: along (u) is the way a walker crosses, across (v).
  const geoms = crossings.map((c) => {
    const zAxis = c.axis === 'z';
    const U = (x, z) => (zAxis ? z : x);
    const V = (x, z) => (zAxis ? x : z);
    const uLo = zAxis ? c.minZ : c.minX;
    const uHi = zAxis ? c.maxZ : c.maxX;
    const vLo = zAxis ? c.minX : c.minZ;
    const vHi = zAxis ? c.maxX : c.maxZ;
    const uMid = (uLo + uHi) / 2;
    const vMid = (vLo + vHi) / 2;
    const near = U(c.side.x, c.side.z) < uMid ? -1 : 1; // the cart's end
    const toX = (u, v) => (zAxis ? v : u);
    const toZ = (u, v) => (zAxis ? u : v);
    const yawOf = (du, dv) => Math.atan2(-(zAxis ? dv : du), -(zAxis ? du : dv)); // facing a (u, v) direction
    const n = c.stripes.length / 2; // in each half of the road
    // A stripe is rolled from `vIn` to `vOut`, the painter stepping backwards off the end of it.
    const out = c.room;
    const vIn = out > 0 ? vLo : vHi;
    const vOut = out > 0 ? vHi : vLo;
    // One lane of the road, and two coats: a job is this half done twice.
    const lane = c.lane || near;
    const halves = [lane, lane].map((sgn) => {
      const uEnd = sgn > 0 ? uHi : uLo;
      // The stripe furthest from the cart first: nobody has to go home over wet paint.
      const pieces = c.stripes
        .map((s) => ({ u0: U(s.minX, s.minZ), u1: U(s.maxX, s.maxZ), vStart: vIn, vEnd: vOut, sgn: out, len: vHi - vLo }))
        .map((p) => ({ ...p, u: (p.u0 + p.u1) / 2 }))
        .filter((p) => (p.u - uMid) * sgn > 0)
        .sort((a, b) => (b.u - a.u) * near);
      const cu = [uMid + sgn * 0.06, uEnd - sgn * 1.0];
      const [cIn, cOut] = [vIn - out * 0.45, vOut + out * 1.25];
      // In the order they are put out, so that each is a short walk from the last.
      const cones = [{ u: cu[1], v: cIn }, { u: cu[0], v: cIn }];
      if (vHi - vLo > 3) for (const k of [-0.3, 0.3]) cones.push({ u: cu[0], v: vMid + out * k * (vHi - vLo) });
      cones.push({ u: cu[0], v: cOut }, { u: cu[1], v: cOut });
      const outer = [0, 1]; // the ones to see to, where nobody is stepping backwards
      const roadEnd = uEnd + sgn * INSET;
      const closed = {
        minX: Math.min(toX(uMid, vIn - out * 0.6), toX(roadEnd, vOut + out * 1.4)),
        maxX: Math.max(toX(uMid, vIn - out * 0.6), toX(roadEnd, vOut + out * 1.4)),
        minZ: Math.min(toZ(uMid, vIn - out * 0.6), toZ(roadEnd, vOut + out * 1.4)),
        maxZ: Math.max(toZ(uMid, vIn - out * 0.6), toZ(roadEnd, vOut + out * 1.4)),
      };
      // Where the one not painting waits with the tray in the far half: in the coned lane, by its end.
      const tray = { u: uEnd + sgn * 0.15, v: vIn - out * 0.35 };
      return { sgn, uEnd, pieces, cones, outer, closed, tray, sign: { u: (uMid + uEnd) / 2, v: cIn } };
    });
    // The cart is parked lengthways along the pavement, facing away from the crossing.
    const sv = V(c.side.x, c.side.z) > vMid ? 1 : -1;
    const cartYaw = yawOf(0, sv);
    const fx = zAxis ? sv : 0;
    const fz = zAxis ? 0 : sv;
    const bl = Math.hypot(c.entry.x - c.side.x, c.entry.z - c.side.z) || 1;
    return {
      c, near, zAxis, U, V, toX, toZ, yawOf, uLo, uHi, vLo, vHi, uMid, vMid, n, halves,
      bx: (c.entry.x - c.side.x) / bl, // the way in, backwards: one step of it apart
      bz: (c.entry.z - c.side.z) / bl,
      cart: { x: c.side.x, z: c.side.z, yaw: cartYaw, fx, fz },
      // Where each of them stands when at the cart: behind its handles, and beside that, both on
      // the crossing's side of it, so that the way to work never goes through the cart.
      home: [
        { x: c.side.x - fx * 1.15, z: c.side.z - fz * 1.15, yaw: cartYaw },
        { x: c.side.x - fx * 1.15 + (zAxis ? 0 : 1) * 0.75 * -near, z: c.side.z - fz * 1.15 + (zAxis ? 1 : 0) * 0.75 * -near, yaw: 0 },
      ],
    };
  });
  for (const g of geoms) {
    const h = g.home[1];
    h.yaw = Math.atan2(-(g.cart.x - h.x), -(g.cart.z - h.z));
  }

  // --- Today's two shifts, filled in by plan().
  const maxPieces = Math.max(1, ...geoms.map((g) => g.n * 2));
  const jobs = [0, 1].map((i) => ({ i, on: false, g: null, start: 0, end: 0, D: PIECE_MAX, nc: 4, tSetup: 0, tPaint: [0, 0], tMove: 0, tCollect: 0, tSignOff: 0, tLeave: 0, tGone: 0, p: new Float32Array(maxPieces), lag: 0, waitAt: -1, waitFor: 0, hiddenFor: 0 }));
  function planJob(job, g, shift) {
    job.on = true;
    job.g = g;
    job.start = SHIFTS[shift][0];
    job.end = SHIFTS[shift][1];
    const nc = g.halves[0].cones.length;
    job.nc = nc;
    const n = g.n;
    const window = (job.end - job.start) / MINUTES_PER_SECOND;
    const fixed = ARRIVE + 2 * nc * CONE_T + 2 * SIGN_T + REST + BACK + LEAVE;
    job.D = Math.max(PIECE_MIN, Math.min(PIECE_MAX, (window - fixed) / (2 * n) - GAP));
    job.tSetup = ARRIVE;
    job.tPaint[0] = ARRIVE + nc * CONE_T + SIGN_T;
    job.tMove = job.tPaint[0] + n * (job.D + GAP);
    job.tPaint[1] = job.tMove + REST;
    job.tCollect = job.tPaint[1] + n * (job.D + GAP);
    job.tSignOff = job.tCollect + nc * CONE_T + SIGN_T;
    job.tLeave = job.tSignOff + BACK;
    job.tGone = job.tLeave + LEAVE;
    job.p.fill(0);
    job.lag = 0;
    job.waitAt = -1;
    job.waitFor = 0;
    job.hiddenFor = 0;
  }
  // When piece k (0..2n-1) starts being rolled.
  const pieceStart = (job, k) => {
    const n = job.g.n;
    const h = k < n ? 0 : 1;
    return job.tPaint[h] + (k - h * n) * (job.D + GAP) + GAP;
  };
  const pieceOf = (job, k) => job.g.halves[k < job.g.n ? 0 : 1].pieces[k % job.g.n];
  // Who rolls piece k: they swap every two stripes.
  const painterOf = (k) => Math.floor(k / 2) % 2;

  // u seconds into a piece: how far from its start the painter stands (at) and how far ahead
  // of the feet the roller is (reach). Push-and-pull strokes of about half a metre with the
  // feet still; between strokes a short step back. The last pull ends exactly on the end.
  const rollTmp = { at: 0, reach: 0 };
  function rollerInto(job, piece, u, out) {
    const D = job.D;
    const K = Math.max(1, Math.round(D / STROKE - 0.5)); // whole strokes, then a last pull
    const m = K + 0.5;
    const f = Math.max(0, Math.min(1, u / D));
    const s = m * f;
    out.reach = (REACH0 + REACH1) / 2 + ((REACH1 - REACH0) / 2) * Math.cos(2 * Math.PI * s);
    const j = Math.floor(s);
    const w = Math.max(0, Math.min(1, (s - j - 0.6) / 0.35)); // the step, late in each stroke
    const stepped = Math.min(1, (j + w * w * (3 - 2 * w)) / K);
    out.at = REACH1 + (piece.len - (REACH1 - REACH0)) * stepped;
    return out;
  }

  // What crew member i is doing t seconds into a shift: fills `o`. `we` is when what they are
  // doing should be done (the timetable waits for them), or -1.
  const plans = [0, 1].map(() => ({ mode: 'off', x: 0, z: 0, yaw: 0, carry: null, work: -1, push: false, lookX: NaN, lookZ: NaN, k: -1, speed: 1.3, we: -1 }));
  function stand(o, g, u, v, du, dv) {
    o.x = g.toX(u, v);
    o.z = g.toZ(u, v);
    o.yaw = g.yawOf(du, dv);
  }
  function atHome(o, g, i) {
    const h = g.home[i];
    o.x = h.x;
    o.z = h.z;
    o.yaw = h.yaw;
    o.lookX = g.cart.x;
    o.lookZ = g.cart.z;
  }
  // Beside cone ci of half h, inside the coned lane, facing it.
  function atCone(o, g, h, ci) {
    const half = g.halves[h];
    const cn = half.cones[ci];
    const out = cn.v < g.vMid ? -1 : 1;
    // Diagonally in from it: the way along the row of cones stays clear of them.
    stand(o, g, cn.u + half.sgn * 0.45, cn.v - out * 0.4, -half.sgn, 0);
    o.lookX = g.toX(cn.u, cn.v);
    o.lookZ = g.toZ(cn.u, cn.v);
  }
  function atSign(o, g, h) {
    const half = g.halves[h];
    const sg = half.sign;
    stand(o, g, sg.u + half.sgn * 0.55, sg.v + 0.1, -half.sgn, 0);
    o.lookX = g.toX(sg.u, sg.v);
    o.lookZ = g.toZ(sg.u, sg.v);
  }
  function plan(job, t, i, o) {
    const g = job.g;
    o.work = -1;
    o.push = false;
    o.lookX = o.lookZ = NaN;
    o.k = -1;
    o.speed = 1.3;
    o.carry = 'bucket';
    o.we = -1;
    if (t < 0 || t >= job.tGone) {
      o.mode = 'off';
      return o;
    }
    const nc = job.nc;
    const n = g.n;
    if (t < job.tSetup || t >= job.tLeave) {
      // Walking in, or away, with the cart.
      o.mode = t < job.tSetup ? 'arrive' : 'leave';
      if (o.mode === 'arrive') atHome(o, g, i);
      else {
        o.x = g.c.entry.x + g.bx * i;
        o.z = g.c.entry.z + g.bz * i;
        o.yaw = 0;
      }
      o.push = i === 0;
      o.carry = i === 0 ? null : 'bucket';
      return o;
    }
    const setup = t < job.tPaint[0];
    const moving = t >= job.tMove && t < job.tPaint[1];
    const collecting = t >= job.tCollect;
    if (setup || moving || collecting) {
      if (i === 0) {
        o.mode = 'cart';
        atHome(o, g, 0);
        return o;
      }
      // The cones and the sign: the second of them does it, one at a time.
      o.mode = 'cones';
      o.carry = null;
      if (setup) {
        const ci = Math.floor((t - job.tSetup) / CONE_T);
        if (ci < nc) {
          atCone(o, g, 0, ci);
          o.carry = 'cone';
          o.we = job.tSetup + (ci + 1) * CONE_T;
        } else {
          atSign(o, g, 0);
          o.we = job.tPaint[0];
        }
      } else if (moving) {
        // A breather by the cart before the second coat.
        o.mode = 'rest';
        o.carry = 'bucket';
        atHome(o, g, 1);
      } else if (t < job.tSignOff) {
        // Picked up the other way round, the sign last.
        const ci = Math.floor((t - job.tCollect) / CONE_T);
        if (ci < nc) {
          atCone(o, g, 1, nc - 1 - ci);
          o.carry = 'cone';
          o.we = job.tCollect + (ci + 1) * CONE_T;
        } else {
          atSign(o, g, 1);
          o.we = job.tSignOff;
        }
      } else {
        o.mode = 'back';
        atHome(o, g, 1);
        o.we = job.tLeave;
      }
      return o;
    }
    // Painting: which piece, and who has the roller.
    const h = t < job.tMove ? 0 : 1;
    const j = Math.min(n - 1, Math.floor((t - job.tPaint[h]) / (job.D + GAP)));
    const k = h * n + j;
    const piece = pieceOf(job, k);
    const t0 = pieceStart(job, k);
    o.k = k;
    if (painterOf(k) === i) {
      o.carry = 'roller';
      const r = rollerInto(job, piece, t - t0, rollTmp);
      if (t < t0) {
        o.mode = 'toStripe';
        stand(o, g, piece.u, piece.vStart + piece.sgn * REACH1, 0, -piece.sgn);
        o.work = 1;
      } else {
        o.mode = 'paint';
        stand(o, g, piece.u, piece.vStart + piece.sgn * r.at, 0, -piece.sgn);
        o.work = (r.reach - REACH0) / (REACH1 - REACH0);
      }
      return o;
    }
    // The other one: the tray (at the cart, or in the coned lane when it is the far half), then
    // checks the last stripe, then sees to one of the cones by the traffic. Never in the open lane.
    const f = (t - (t0 - GAP)) / (job.D + GAP);
    const half = g.halves[h];
    if (f < 0.35) {
      o.mode = 'tray';
      if (half.sgn === g.near) atHome(o, g, 1);
      else stand(o, g, half.tray.u, half.tray.v, -half.sgn, 0);
    } else if (f < 0.7) {
      o.mode = 'check';
      o.carry = 'clipboard';
      const other = half.pieces[j > 0 ? j - 1 : Math.min(n - 1, j + 1)];
      stand(o, g, other.u, other.vEnd + other.sgn * 0.75, 0, -other.sgn);
      o.lookX = g.toX(other.u, other.vStart);
      o.lookZ = g.toZ(other.u, other.vStart);
    } else {
      o.mode = 'cone';
      o.carry = null;
      atCone(o, g, h, half.outer[k % half.outer.length]);
    }
    return o;
  }

  // Is cone ci out at time t? (The timetable waits for the carrier to get there.)
  const coneOut = (job, ci, t) => t >= job.tSetup + (ci + 1) * CONE_T && t < job.tCollect + (job.nc - ci) * CONE_T;
  // Which half the sign stands by at time t, or -1.
  function signHalf(job, t) {
    return t < job.tPaint[0] || t >= job.tSignOff ? -1 : 0;
  }

  // --- What can be seen ---
  const paintCol = new THREE.Color(colour);
  const coneMesh = new THREE.InstancedMesh(coneGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), MAX_CONES * 2);
  coneMesh.name = 'painters:cones';
  coneMesh.count = 0;
  coneMesh.frustumCulled = false;
  coneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const cart = new THREE.Mesh(cartGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  cart.name = 'painters:cart';
  cart.visible = false;
  const signMat = new THREE.MeshLambertMaterial({ map: signTex() });
  const sign = new THREE.Group();
  sign.name = 'painters:sign';
  sign.visible = false;
  const leaf = new THREE.PlaneGeometry(0.46, 0.66).translate(0, 0.33, 0);
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(leaf, signMat);
    m.rotation.order = 'YXZ';
    m.rotation.y = s > 0 ? 0 : Math.PI;
    m.rotation.x = -0.22;
    m.position.z = s * 0.075;
    sign.add(m);
  }
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const scuffMat = new THREE.MeshLambertMaterial({ color: paintCol.clone(), map: scuffTex(rand), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const wetMat = new THREE.MeshPhongMaterial({ color: paintCol.clone(), shininess: 90, specular: new THREE.Color('#8c8c8c'), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const printMat = new THREE.MeshLambertMaterial({ color: paintCol.clone(), transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const overlay = (name, mat, cap) => {
    const m = new THREE.InstancedMesh(flat, mat, cap);
    m.name = name;
    m.count = 0;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return m;
  };
  const scuff = overlay('painters:scuffed', scuffMat, maxPieces * 2);
  const wet = overlay('painters:wet', wetMat, maxPieces * 2);
  const printGeo = new THREE.PlaneGeometry(0.1, 0.24).rotateX(-Math.PI / 2);
  const prints = new THREE.InstancedMesh(printGeo, printMat, MAX_PRINTS);
  prints.name = 'painters:footprints';
  prints.count = 0;
  prints.frustumCulled = false;
  group.add(coneMesh, cart, sign, scuff, wet, prints);
  part.finish();

  // --- State ---
  const st = {
    day: 1,
    minutes: 0,
    walked: false,
    dark: 0, // how many steps after a start() nobody can see yet
    today: null, // [am, pm] crossing indexes
    job: null, // the shift going on now (one of jobs), or null
    lastG: null, // the crossing of the last shift seen, for walking away from it
    t: -1, // seconds into it
    // What the player's feet are doing.
    wetFeet: 0,
    lastX: NaN,
    lastZ: NaN,
    stepAcc: 0,
    foot: 1,
    printN: 0,
    printHead: 0,
    wetSaidAt: -99,
    nearSaidAt: -99,
    crewSaidAt: -99,
    excuseAt: -99,
    excuseLine: 0,
    nearFor: 0,
    time: 0,
    wetLine: 0,
    nearLine: 0,
    crewLine: 0,
    tinLine: 0,
  };
  const closed = []; // the rectangles of road the traffic must keep out of, now
  const closedNow = (x, z) => {
    for (const r of closed) if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
    return false;
  };

  // Where things stand now, for solidAt and the drawing.
  const conesNow = [];
  for (let i = 0; i < MAX_CONES * 2; i++) conesNow.push({ x: 0, z: 0 });
  let coneCount = 0;
  const cartNow = { on: false, held: false, x: 0, z: 0, yaw: 0, job: null }; // held: being pushed
  const signNow = { on: false, x: 0, z: 0, yaw: 0 };

  // --- The crew ---
  const crew = [0, 1].map((i) => ({ i, a: null, carry: undefined, driven: false, atWork: false, say: null, speaker: T.SPEAKER, offStage: 0, tools: null, px: 0, pz: 0, stuck: 0 }));
  const tip = { x: 0, z: 0 };
  const wrapA = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  // If the way from (ax, az) to (bx, bz) runs through the parked cart (with room to pass), the
  // corner of that room to make for first, in `via`.
  const via = { x: 0, z: 0 };
  const CART_A = 0.62 + 0.3; // half its length and width, and room for a person
  const CART_C = 0.36 + 0.3;
  const slab = { t0: 0, t1: 1 };
  function clip(p, q, h) {
    if (Math.abs(q) < 1e-9) return Math.abs(p) < h;
    const u0 = Math.min((-h - p) / q, (h - p) / q);
    const u1 = Math.max((-h - p) / q, (h - p) / q);
    slab.t0 = Math.max(slab.t0, u0);
    slab.t1 = Math.min(slab.t1, u1);
    return slab.t0 < slab.t1;
  }
  function roundCart(ax, az, bx, bz) {
    const s = Math.sin(cartNow.yaw);
    const co = Math.cos(cartNow.yaw);
    // Into the cart's own frame: `al` along it (its front is -al), `ac` across.
    const al = (x, z) => -(x - cartNow.x) * s - (z - cartNow.z) * co;
    const ac = (x, z) => (x - cartNow.x) * co - (z - cartNow.z) * s;
    const a0 = al(ax, az);
    const c0 = ac(ax, az);
    const a1 = al(bx, bz);
    const c1 = ac(bx, bz);
    if (Math.abs(a1) < CART_A && Math.abs(c1) < CART_C) return false; // going to it
    if (Math.abs(a0) < CART_A && Math.abs(c0) < CART_C) return false; // already in its room
    // Does the segment cross the box? (slab test)
    slab.t0 = 0;
    slab.t1 = 1;
    if (!clip(a0, a1 - a0, CART_A) || !clip(c0, c1 - c0, CART_C)) return false;
    // The corner (a little outside the room) that makes the shorter way round.
    let best = Infinity;
    for (let sa = -1; sa <= 1; sa += 2) {
      for (let sc = -1; sc <= 1; sc += 2) {
        const ka = sa * (CART_A + 0.1);
        const kc = sc * (CART_C + 0.1);
        // Only a corner they can walk straight to: outside one of its two faces.
        if (!(sa * a0 >= CART_A || sc * c0 >= CART_C)) continue;
        const cost = Math.hypot(ka - a0, kc - c0) + Math.hypot(a1 - ka, c1 - kc);
        if (cost < best) {
          best = cost;
          via.x = cartNow.x - ka * s + kc * co;
          via.z = cartNow.z - ka * co - kc * s;
        }
      }
    }
    return best < Infinity;
  }

  // The same for the cones and the sign that are out: the first one the way passes too close to,
  // and a point beside it, on the side the way already passes.
  function roundThings(ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const L = Math.hypot(dx, dz);
    if (L < 1e-6) return false;
    const ux = dx / L;
    const uz = dz / L;
    let best = Infinity;
    for (let i = 0; i <= coneCount; i++) {
      const sign = i === coneCount;
      if (sign && !signNow.on) break;
      const cx = sign ? signNow.x : conesNow[i].x;
      const cz = sign ? signNow.z : conesNow[i].z;
      const R = sign ? 0.5 : 0.4;
      if (Math.hypot(bx - cx, bz - cz) < R) continue; // going to it
      const t = (cx - ax) * ux + (cz - az) * uz;
      const ad = Math.hypot(ax - cx, az - cz);
      if (ad < R) {
        // Too close to it already, and heading its way: a step straight out from it first.
        if (t <= 0 || ad < 1e-4) continue;
        via.x = cx + ((ax - cx) / ad) * (R + 0.15);
        via.z = cz + ((az - cz) / ad) * (R + 0.15);
        return true;
      }
      if (t <= 0 || t >= L || t >= best) continue;
      const side = (cx - ax) * -uz + (cz - az) * ux; // + : it is on the left of the way
      if (Math.abs(side) >= R) continue;
      best = t;
      const k = side > 0 ? -1 : 1;
      via.x = cx + -uz * k * (R + 0.12);
      via.z = cz + ux * k * (R + 0.12);
    }
    return best < Infinity;
  }

  // Walking somewhere and getting nowhere with the player in the way: a word, now and then.
  function blocked(c, a, dt, tools) {
    const moved = Math.hypot(a.x - c.px, a.z - c.pz);
    c.px = a.x;
    c.pz = a.z;
    c.stuck = moved < 0.2 * dt ? c.stuck + dt : 0;
    if (c.stuck > 2 && !c.say && tools.distP(a.x, a.z) < 2.5 && st.time - st.excuseAt > 20) {
      c.say = T.EXCUSE_LINES[st.excuseLine++ % T.EXCUSE_LINES.length];
      st.excuseAt = st.time;
    }
  }

  function drive(c, a, dt, tools) {
    c.driven = true;
    c.tools = tools;
    const job = st.job;
    const o = plans[c.i];
    if (job) plan(job, st.t, c.i, o);
    else o.mode = 'off';
    if (o.mode === 'off') {
      c.atWork = false;
      if (!a.hidden) {
        a.person.setWork?.(-1);
        const pushing = c.i === 0 && cartNow.held;
        const carry = pushing ? null : 'bucket';
        if (c.carry !== carry) {
          tools.setCarry(a, carry);
          c.carry = carry;
        }
        if (pushing) {
          tools.raise(a, 'L', 0.72, -0.08);
          tools.raise(a, 'R', 0.72, -0.08);
        }
        // Off the way they came, then on round the corner; gone once nobody sees them.
        if (!tools.inView(a.x, a.z, 0.35) || tools.distP(a.x, a.z) > 30) tools.hide(a);
        else if (st.lastG) {
          const e = st.lastG.c.entry;
          const x = st.lastG.c.exit;
          if (c.offStage === 0 && Math.hypot(a.x - e.x, a.z - e.z) < 1.5) c.offStage = 1;
          const to = c.offStage ? x : e;
          tools.seek(a, to.x + st.lastG.bx * c.i, to.z + st.lastG.bz * c.i, dt, 1.3);
          blocked(c, a, dt, tools);
          if (c.say && tools.say(a, c.say, c.speaker)) c.say = null;
        }
      }
      return;
    }
    c.offStage = 0;
    const g = job.g;
    if (a.hidden) {
      // Walking in at the start of a shift; later on they are simply there, if nobody sees them appear.
      // Late, where they would be by now; otherwise (or if that is watched) from the way in,
      // or from further back along it. Never where the player can see them appear.
      const late = st.t > job.tSetup - 3;
      const unseen = (x, z) => st.dark > 0 || (!tools.inView(x, z, 0.3) && tools.distP(x, z) > 6) || tools.distP(x, z) > 60;
      const e = g.c.entry;
      const x = g.c.exit;
      const off = g.bx * c.i; // the second one a step behind the first
      const offZ = g.bz * c.i;
      let at = 0;
      if (late && unseen(o.x, o.z)) at = 1;
      else if (unseen(e.x + off, e.z + offZ)) at = 2;
      else if (unseen(x.x + off, x.z + offZ)) at = 3;
      if (!at) return;
      if (at === 1) tools.show(a, o.x, o.z, o.yaw);
      else {
        const sx = (at === 2 ? e.x : x.x) + off;
        const sz = (at === 2 ? e.z : x.z) + offZ;
        tools.show(a, sx, sz, Math.atan2(-(o.x - sx), -(o.z - sz)));
      }
      if (c.i === 0) cartNow.held = st.t < job.tSetup; // pushing it in, or (late) it is already parked
    }
    // The cart pusher, leaving: back to the handles first.
    let tx = o.x;
    let tz = o.z;
    let tyaw = o.yaw;
    if (c.i === 0 && o.mode === 'leave' && !cartNow.held && cartNow.on) {
      tx = cartNow.x + Math.sin(cartNow.yaw) * 1.15;
      tz = cartNow.z + Math.cos(cartNow.yaw) * 1.15;
      tyaw = cartNow.yaw;
    }
    let d = Math.hypot(tx - a.x, tz - a.z);
    if (d > 0.3 && o.mode !== 'paint' && ((cartNow.on && !cartNow.held && roundCart(a.x, a.z, tx, tz)) || roundThings(a.x, a.z, tx, tz))) {
      // Round the parked cart, a cone or the sign, not into it: cityLife's people stop at
      // anything solid, and out in the road they only walk straight at where they are going.
      tx = via.x;
      tz = via.z;
      d = Math.hypot(tx - a.x, tz - a.z);
    }
    // A roller is carried upright while walking; it goes down on the road only to paint.
    let carry = o.carry;
    if (carry === 'roller' && (d > 0.15 || Math.abs(wrapA(a.yaw - tyaw)) > 0.15)) carry = 'rollerUp';
    if (c.carry !== carry) {
      tools.setCarry(a, carry);
      c.carry = carry;
    }
    c.atWork = false;
    if (o.mode === 'paint' && d < 0.4) {
      // On the stripe: small steps backwards behind the roller, as the timetable says.
      const s = Math.min(d, 0.6 * dt);
      if (d > 1e-4) {
        a.x += ((tx - a.x) / d) * s;
        a.z += ((tz - a.z) / d) * s;
      }
      const sp = s / Math.max(dt, 1e-3);
      a.v = sp > 0.05 ? Math.max(0.3, sp) : 0;
      if (a.v > 0) a.stepped = true;
      a.yawT = tyaw;
      a.person.setWork?.(o.work);
      c.atWork = d - s < 0.06 && Math.abs(wrapA(a.yaw - tyaw)) < 0.12;
    } else if (o.mode === 'leave' && (c.i !== 0 || cartNow.held)) {
      a.person.setWork?.(-1);
      tools.seek(a, tx, tz, dt, 1.2);
      if (d > 0.3) blocked(c, a, dt, tools);
    } else if (d > 0.1) {
      a.person.setWork?.(o.mode === 'toStripe' || o.mode === 'paint' ? 1 : -1);
      if (d > 5) tools.seek(a, tx, tz, dt, o.speed);
      else tools.moveTo(a, tx, tz, o.speed, dt);
    } else {
      a.person.setWork?.(o.mode === 'toStripe' ? 1 : -1);
      a.yawT = tyaw;
      a.v = 0;
    }
    if (c.i === 0 && cartNow.held) {
      tools.raise(a, 'L', 0.72, -0.08);
      tools.raise(a, 'R', 0.72, -0.08);
    }
    if (o.mode === 'cone' && d < 0.3) tools.raise(a, 'R', 0.55 + 0.2 * Math.sin(st.time * 2.5), 0.05);
    if (o.lookX === o.lookX && d < 0.4) tools.lookAt(a, o.lookX, 0.1, o.lookZ, false);
    if (c.say) {
      if (tools.say(a, c.say, c.speaker)) c.say = null;
      else if (tools.distP(a.x, a.z) > 9) c.say = null;
    }
  }

  if (life && typeof life.adopt === 'function') {
    for (const c of crew) {
      c.a = life.adopt({
        kind: 'painter',
        opts: { ...PEOPLE.adult(88 + c.i * 3), ...LOOK, paint: colour },
        character: 'citizen',
        role: 'worker',
        place: 'painting',
        errand: 'paint',
        talk: true,
        carry: 'bucket',
        drive: (a, dt, tools) => drive(c, a, dt, tools),
        start: () => {
          c.carry = undefined;
        },
      });
      c.carry = 'bucket';
    }
  }
  const people = crew.map((c) => c.a).filter(Boolean);

  // --- The tins: readable up close on the cart ---
  const tinPos = new THREE.Vector3(0, -100, 0);
  const batch = () => T.TIN_BATCH.replace('{week}', String(51 + weekNumber(st.day)).padStart(2, '0'));
  const spots = [
    {
      id: 'painters:tin',
      pos: tinPos,
      radius: 1.8,
      minDot: 0.75,
      enabled: () => cartNow.on,
      label: () => (cartNow.on ? T.TIN_LABEL : ''),
      use: () => {
        const text = T.TIN_TEXT[st.tinLine++ % T.TIN_TEXT.length].replace('{batch}', batch());
        io.say?.(text, '');
        io.noticed?.('painters:tin');
      },
    },
  ];

  // --- A new morning, or the player out again after hours indoors ---
  function start({ day = 1, minutes = 0, walked = false } = {}) {
    st.day = day;
    st.minutes = minutes;
    st.walked = !!walked;
    st.today = crossingsFor(day, geoms.length);
    jobs[0].on = jobs[1].on = false;
    if (st.today) {
      planJob(jobs[0], geoms[st.today[0]], 0);
      planJob(jobs[1], geoms[st.today[1]], 1);
    }
    // Whatever has been done by now, as the timetable says.
    for (const job of jobs) {
      if (!job.on) continue;
      const t = (minutes - job.start) / MINUTES_PER_SECOND;
      const N = job.g.n * 2;
      for (let k = 0; k < N; k++) {
        const u = t - pieceStart(job, k);
        job.p[k] = u <= 0 ? 0 : u >= job.D ? 1 : rollerFrac(job, pieceOf(job, k), u);
      }
    }
    st.wetFeet = 0;
    st.printN = 0;
    st.printHead = 0;
    st.lastX = NaN;
    prints.count = 0;
    for (const c of crew) {
      c.say = null;
      c.atWork = false;
      c.offStage = 0;
    }
    cartNow.job = null;
    cartNow.held = false;
    st.dark = 2; // the first steps after this, before the screen is light: they may simply be there
    refresh(minutes);
  }
  function rollerFrac(job, piece, u) {
    const r = rollerInto(job, piece, u, rollTmp);
    return Math.max(0, Math.min(1, (r.at - r.reach) / piece.len));
  }

  // The shift going on at this minute, and how far into it.
  function refresh(minutes) {
    st.minutes = minutes;
    st.job = null;
    st.t = -1;
    for (const job of jobs) {
      if (!job.on) continue;
      const t = (minutes - job.start) / MINUTES_PER_SECOND - job.lag;
      if (t >= 0 && t < job.tGone) {
        st.job = job;
        st.t = t;
        st.lastG = job.g;
      }
    }
  }

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();

  function setInstance(mesh, i, x, y, z, yaw) {
    q.setFromEuler(e.set(0, yaw, 0));
    m4.compose(pos.set(x, y, z), q, one);
    mesh.setMatrixAt(i, m4);
  }
  // A strip of a stripe, between two fractions of its piece.
  function strip(mesh, i, g, piece, f0, f1, y) {
    const va = piece.vStart + piece.sgn * piece.len * f0;
    const vb = piece.vStart + piece.sgn * piece.len * f1;
    const dv = Math.abs(vb - va);
    const du = piece.u1 - piece.u0;
    const cv = (va + vb) / 2;
    m4.makeScale(g.zAxis ? dv : du, 1, g.zAxis ? du : dv).setPosition(g.toX(piece.u, cv), y, g.toZ(piece.u, cv));
    mesh.setMatrixAt(i, m4);
  }

  // Is (x, z) on paint that is still wet?
  function wetAt(x, z) {
    for (const job of jobs) {
      if (!job.on) continue;
      const t = (st.minutes - job.start) / MINUTES_PER_SECOND - job.lag;
      if (t < 0 || t > job.tGone + DRY + PIECE_MAX) continue;
      const g = job.g;
      const u = g.U(x, z);
      const v = g.V(x, z);
      if (u < g.uLo - 0.2 || u > g.uHi + 0.2 || v < g.vLo - 0.2 || v > g.vHi + 0.2) continue;
      const N = g.n * 2;
      for (let k = 0; k < N; k++) {
        const pc = pieceOf(job, k);
        if (u < pc.u0 - 0.12 || u > pc.u1 + 0.12) continue;
        const f = ((v - pc.vStart) * pc.sgn) / pc.len;
        const dry = Math.max(0, Math.min(1, (t - pieceStart(job, k) - DRY) / job.D));
        if (f >= dry - 0.03 && f <= job.p[k] + 0.03 && job.p[k] > dry) return true;
      }
    }
    return false;
  }

  function nearestCrew(x, z) {
    let best = null;
    let bd = Infinity;
    for (const c of crew) {
      if (!c.a || c.a.hidden) continue;
      const d = Math.hypot(c.a.x - x, c.a.z - z);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best ? (best.dist = bd, best) : null;
  }

  function update(dt, player, minutes) {
    const step = Math.max(0, Math.min(0.25, Number(dt) || 0));
    st.time += step;
    const m = typeof minutes === 'number' && Number.isFinite(minutes) ? minutes : st.minutes + step * MINUTES_PER_SECOND;
    refresh(m);
    if (st.dark > 0) st.dark -= 1;
    const job = st.job;

    // The roller paints what it goes over; the timetable waits for a painter who is held up.
    if (job) {
      const o = plans[2] || (plans[2] = { mode: 'off', x: 0, z: 0, yaw: 0, carry: null, work: -1, push: false, lookX: NaN, lookZ: NaN, k: -1, speed: 1.3, we: -1 });
      let wait = false;
      let hiddenWait = false;
      for (const c of crew) {
        if (!c.a) continue;
        plan(job, st.t, c.i, o);
        if (c.a.hidden) {
          // Not here yet, and the player is looking at where they should be: nothing gets done
          // there by itself; they will turn up when nobody is looking.
          if (job.hiddenFor < WAIT_HIDDEN && c.tools && c.tools.inView(o.x, o.z, 0.3) && c.tools.distP(o.x, o.z) < 60) hiddenWait = true;
          continue;
        }
        if (o.mode === 'paint') {
          const piece = pieceOf(job, o.k);
          if (c.driven && c.atWork) {
            const reach = c.a.person.workReach || REACH0;
            tip.x = c.a.x - Math.sin(c.a.yaw) * reach;
            tip.z = c.a.z - Math.cos(c.a.yaw) * reach;
            const f = ((job.g.V(tip.x, tip.z) - piece.vStart) * piece.sgn) / piece.len;
            if (f > job.p[o.k]) job.p[o.k] = Math.min(1, f);
          } else if (!c.a.hidden) wait = true; // talking, or somebody in the way: the work waits
        } else if (o.we >= 0 && !c.a.hidden && st.t > o.we - 0.25 && (!c.driven || Math.hypot(o.x - c.a.x, o.z - c.a.z) > 0.6)) {
          // A cone is put down or picked up only when they are there (but not for ever).
          if (job.waitAt !== o.we) {
            job.waitAt = o.we;
            job.waitFor = 0;
          }
          job.waitFor += step;
          if (job.waitFor < WAIT_ONE) wait = true;
        }
      }
      if ((wait || hiddenWait) && job.lag < WAIT_MAX) {
        job.lag += step;
        if (hiddenWait && !wait) job.hiddenFor += step;
      }
      // A piece whose time is over is finished (whoever was meant to do it is not seen).
      const N = job.g.n * 2;
      for (let k = 0; k < N; k++) if (st.t > pieceStart(job, k) + job.D + 0.5) job.p[k] = 1;
    }
    for (const c of crew) {
      // Held up (talking, staring at the chime...): they turn about, so the roller comes up off the road.
      if (!c.driven && c.carry === 'roller' && c.tools && c.a && !c.a.hidden) {
        c.tools.setCarry(c.a, 'rollerUp');
        c.carry = 'rollerUp';
      }
      c.driven = false;
    }
    // Shifts over for the day are all done; the morning one too, by the afternoon.
    for (const jb of jobs) {
      if (!jb.on) continue;
      const t = (m - jb.start) / MINUTES_PER_SECOND - jb.lag;
      if (t >= jb.tGone) jb.p.fill(1);
    }

    layoutThings(job, st.t);
    drawPaint(m);
    feet(player, m);
    talk(player, step);
  }

  function layoutThings(job, t) {
    closed.length = 0;
    coneCount = 0;
    cartNow.on = signNow.on = false;
    if (job) {
      const g = job.g;
      const half = g.halves[0];
      for (let ci = 0; ci < job.nc; ci++) {
        if (!coneOut(job, ci, t)) continue;
        const cn = half.cones[ci];
        const c = conesNow[coneCount++];
        c.x = g.toX(cn.u, cn.v);
        c.z = g.toZ(cn.u, cn.v);
      }
      // Shut from before the first cone until their carrier is back on the pavement.
      if (t >= job.tSetup && t < job.tLeave) closed.push(half.closed);
      const sh = signHalf(job, t);
      if (sh >= 0) {
        const s = g.halves[sh].sign;
        signNow.on = true;
        signNow.x = g.toX(s.u, s.v);
        signNow.z = g.toZ(s.u, s.v);
        signNow.yaw = g.zAxis ? 0 : Math.PI / 2; // its faces toward the traffic
      }
      // The cart: pushed (it goes where its pusher goes), or standing where it was let go.
      const pusher = crew[0].a;
      const o = plans[0];
      if (cartNow.job !== job) {
        cartNow.job = job;
        cartNow.held = !!(pusher && !pusher.hidden && t < job.tSetup);
        cartNow.x = g.cart.x;
        cartNow.z = g.cart.z;
        cartNow.yaw = g.cart.yaw;
      }
      const shown = pusher && !pusher.hidden;
      if (shown && cartNow.held) {
        cartNow.on = true;
        cartNow.x = pusher.x - Math.sin(pusher.yaw) * 1.15;
        cartNow.z = pusher.z - Math.cos(pusher.yaw) * 1.15;
        cartNow.yaw = pusher.yaw;
        // Let go once it stands where it belongs (or when there is painting to be done).
        const home = g.home[0];
        const there = Math.hypot(pusher.x - home.x, pusher.z - home.z) < 0.2 && Math.abs(wrapA(pusher.yaw - g.cart.yaw)) < 0.1;
        if (o.mode !== 'leave' && (there || o.mode === 'paint' || o.mode === 'toStripe')) cartNow.held = false;
      } else if (shown) {
        cartNow.on = true;
        // Taken up again at the handles to go.
        if (o.mode === 'leave') {
          const hx = cartNow.x + Math.sin(cartNow.yaw) * 1.15;
          const hz = cartNow.z + Math.cos(cartNow.yaw) * 1.15;
          if (Math.hypot(pusher.x - hx, pusher.z - hz) < 0.2 && Math.abs(wrapA(pusher.yaw - cartNow.yaw)) < 0.15) cartNow.held = true;
        }
      } else if (t >= job.tSetup && t < job.tLeave) {
        cartNow.on = true;
        cartNow.held = false;
      }
    } else {
      // Pushed away after the shift, until its pusher is out of sight.
      const pusher = crew[0].a;
      cartNow.job = null;
      if (cartNow.held && pusher && !pusher.hidden) {
        cartNow.on = true;
        cartNow.x = pusher.x - Math.sin(pusher.yaw) * 1.15;
        cartNow.z = pusher.z - Math.cos(pusher.yaw) * 1.15;
        cartNow.yaw = pusher.yaw;
      } else cartNow.held = false;
    }
    for (let i = 0; i < coneCount; i++) setInstance(coneMesh, i, conesNow[i].x, 0, conesNow[i].z, i * 0.7);
    if (coneCount || coneMesh.count) coneMesh.instanceMatrix.needsUpdate = true;
    coneMesh.count = coneCount;
    cart.visible = cartNow.on;
    if (cartNow.on) {
      cart.position.set(cartNow.x, 0, cartNow.z);
      cart.rotation.y = cartNow.yaw;
      tinPos.set(cartNow.x, 0.8, cartNow.z);
    } else tinPos.set(0, -100, 0);
    sign.visible = signNow.on;
    if (signNow.on) {
      sign.position.set(signNow.x, 0, signNow.z);
      sign.rotation.y = signNow.yaw;
    }
  }

  function drawPaint(minutes) {
    let ns = 0;
    let nw = 0;
    for (const job of jobs) {
      if (!job.on) continue;
      const t = (minutes - job.start) / MINUTES_PER_SECOND - job.lag;
      if (t > job.tGone + DRY + PIECE_MAX + 5) continue; // long dry
      const g = job.g;
      const N = g.n * 2;
      for (let k = 0; k < N; k++) {
        const pc = pieceOf(job, k);
        const p = job.p[k];
        if (p < 0.999 && k < g.n) strip(scuff, ns++, g, pc, p, 1, 0.012);
        const dry = Math.max(0, Math.min(p, (t - pieceStart(job, k) - DRY) / job.D));
        if (p - dry > 0.002) strip(wet, nw++, g, pc, dry, p, 0.013);
      }
    }
    if (ns || scuff.count) scuff.instanceMatrix.needsUpdate = true;
    if (nw || wet.count) wet.instanceMatrix.needsUpdate = true;
    scuff.count = ns;
    wet.count = nw;
  }

  // Footprints in the paint colour, after stepping in wet paint.
  function feet(player, minutes) {
    if (!player) return;
    const x = Number(player.x);
    const z = Number(player.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (st.lastX !== st.lastX) {
      st.lastX = x;
      st.lastZ = z;
      return;
    }
    const dx = x - st.lastX;
    const dz = z - st.lastZ;
    const d = Math.hypot(dx, dz);
    st.lastX = x;
    st.lastZ = z;
    if (d > 3) return; // moved by the game, not by walking
    if (d > 0 && wetAt(x, z)) {
      if (st.wetFeet < 0.5 && st.time - st.wetSaidAt > 10) {
        const c = nearestCrew(x, z);
        if (c && c.dist < 14) {
          c.say = T.WET_LINES[st.wetLine++ % T.WET_LINES.length];
          st.wetSaidAt = st.time;
        }
      }
      st.wetFeet = WET_FEET;
    }
    if (st.wetFeet <= 0 || d <= 0) return;
    st.stepAcc += d;
    while (st.stepAcc >= PRINT_STEP && st.wetFeet > 0) {
      st.stepAcc -= PRINT_STEP;
      st.wetFeet -= PRINT_STEP;
      const yaw = Math.atan2(-dx, -dz);
      st.foot = -st.foot;
      const side = st.foot * 0.11;
      const px = x + Math.cos(yaw) * side;
      const pz = z - Math.sin(yaw) * side;
      setInstance(prints, st.printHead, px, 0.014, pz, yaw);
      st.printHead = (st.printHead + 1) % MAX_PRINTS;
      st.printN = Math.min(MAX_PRINTS, st.printN + 1);
      prints.count = st.printN;
      prints.instanceMatrix.needsUpdate = true;
    }
  }

  // A few words when the player stands near them, and to each other.
  function talk(player, dt) {
    if (!player || !st.job) {
      st.nearFor = 0;
      return;
    }
    const c = nearestCrew(player.x, player.z);
    if (!c) return;
    st.nearFor = c.dist < 3.5 ? st.nearFor + dt : 0;
    if (st.nearFor > 1.5 && st.time - st.nearSaidAt > 16 && !c.say) {
      c.say = T.NEAR_LINES[st.nearLine++ % T.NEAR_LINES.length];
      st.nearSaidAt = st.time;
      st.crewSaidAt = st.time;
    } else if (c.dist < 9 && st.time - st.crewSaidAt > 22 && st.time - st.nearSaidAt > 6) {
      const other = crew[1 - c.i];
      if (other.a && !other.a.hidden && !other.say) {
        other.say = T.CREW_LINES[st.crewLine++ % T.CREW_LINES.length];
        st.crewSaidAt = st.time;
      }
    }
  }

  function setColour(css) {
    paintCol.set(css);
    scuffMat.color.copy(paintCol);
    wetMat.color.copy(paintCol).offsetHSL(0, 0, 0.04);
    printMat.color.copy(paintCol);
    for (const c of crew) c.a?.person?.setColours?.({ paint: css });
  }
  setColour(colour);

  // How deep (x, z) is inside the cart, a cone or the sign: for people walking.
  function solidAt(x, z) {
    let deep = 0;
    if (cartNow.on && !cartNow.held) {
      const dx = x - cartNow.x;
      const dz = z - cartNow.z;
      const s = Math.sin(cartNow.yaw);
      const co = Math.cos(cartNow.yaw);
      const along = Math.abs(-dx * s - dz * co); // the cart's length
      const across = Math.abs(dx * co - dz * s);
      const dd = Math.min(0.62 - along, 0.36 - across);
      if (dd > deep) deep = dd;
    }
    for (let i = 0; i < coneCount; i++) {
      const dd = 0.2 - Math.hypot(x - conesNow[i].x, z - conesNow[i].z);
      if (dd > deep) deep = dd;
    }
    if (signNow.on) {
      const dd = 0.3 - Math.hypot(x - signNow.x, z - signNow.z);
      if (dd > deep) deep = dd;
    }
    return deep;
  }

  return {
    group,
    part,
    people,
    spots,
    closed,
    closedAt: closedNow,
    start,
    update,
    setColour,
    solidAt,
    wetAt,
    // For the tests and the map.
    crossings,
    get today() {
      return st.today;
    },
    get now() {
      const job = st.job;
      return { job: job ? job.i : -1, crossing: job ? job.g.c.id : '', t: st.t, mode0: plans[0].mode, mode1: plans[1].mode, k0: plans[0].k, k1: plans[1].k };
    },
    progress(shift) {
      const job = jobs[shift];
      return job && job.on ? job.p.subarray(0, job.g.n * 2) : null;
    },
    get cones() {
      return conesNow.slice(0, coneCount);
    },
    get cart() {
      return cartNow;
    },
    get sign() {
      return signNow;
    },
    plan: (shift, t, i) => (jobs[shift].on ? { ...plan(jobs[shift], t, i, { mode: 'off' }) } : null),
    // Piece k of a shift: where its stripe is, and which way along it they go.
    pieceAt(shift, k) {
      const g = jobs[shift].g;
      const p = pieceOf(jobs[shift], k);
      return { from: { x: g.toX(p.u, p.vStart), z: g.toZ(p.u, p.vStart) }, to: { x: g.toX(p.u, p.vEnd), z: g.toZ(p.u, p.vEnd) }, len: p.len };
    },
    timetable(shift) {
      const j = jobs[shift];
      return j.on ? { D: j.D, tSetup: j.tSetup, tPaint: [...j.tPaint], tMove: j.tMove, tCollect: j.tCollect, tLeave: j.tLeave, tGone: j.tGone, pieces: j.g.n * 2, start: j.start, end: j.end } : null;
    },
    dispose() {
      for (const o of [coneMesh, cart, scuff, wet, prints]) {
        o.geometry.dispose();
        o.material.dispose();
      }
      leaf.dispose();
      signMat.map?.dispose();
      signMat.dispose();
      scuffMat.map?.dispose();
    },
  };
}
