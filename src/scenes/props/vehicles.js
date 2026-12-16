import * as THREE from 'three';
import { makeCanvas, toTexture, fitFont, FONT } from './cityKit.js';

// What the vehicles look like and how they are drawn: modest old small cars that everybody
// has the same four of, a van, a pickup, a little lorry, the street sweeper and the bus.
// No rules here (src/game/traffic.js has them) and no words (the caller passes plates and the
// bus sign in from src/data/traffic.js).
//
// createVehicles(kit, list, { sign }) where list = [{ id, type, colour, glass?, plate, dent?,
// driver, parked }]. One instanced mesh for the body of each type in use, one for all the glass,
// one for the soft shadows under them and one for the headlight pools: never more than eleven
// draws, however many vehicles. Wheels, steering, the lean, the doors, the window and the lights
// move in the vertex shader from four numbers a vehicle, so set() writes only a vehicle that
// changed and nothing is allocated per frame.
//
// Local frame of a vehicle: +z forward, +x its left (the driver's side: people drive on the
// right), y up, the ground at y 0, the middle of the body at x 0, z 0.

export const VEHICLE_TYPES = ['small', 'estate', 'saloon', 'van', 'pickup', 'truck', 'sweeper', 'bus'];

const lin = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const ZERO = [0, 0, 0];
const WHITE_UV = [0.985, 0.015]; // a white corner of the picture

// Parts the vertex shader moves (aux.y).
const PART = { body: 0, frontWheel: 1, rearWheel: 2, window: 3, leafFront: 4, leafBack: 5, person: 6, brushL: 7, brushR: 8, dent: 9 };
// Lights (aux.z).
const LAMP = { none: 0, head: 1, tail: 2, indL: 3, indR: 4, beacon: 5, sign: 6, inside: 7 };

// A style: colour, painted or not, which part, which light, how shiny.
function S(hex, o = {}) {
  return { c: lin(hex), paint: o.paint ? 1 : 0, kind: o.kind || 0, lamp: o.lamp || 0, shine: o.shine ?? 0.25, pivot: o.pivot || ZERO, uv: o.uv || null, glass: !!o.glass };
}
const PAINT = S('#ffffff', { paint: true, shine: 0.75 });
const DENT = S('#c6c6c6', { paint: true, kind: PART.dent, shine: 0.1 }); // a dent's shadow, shown on a car that has one
const DENT_LIT = S('#ececec', { paint: true, kind: PART.dent, shine: 1.4 });
const UNDER = S('#19191a', { shine: 0 });
const TRIM = S('#28292b', { shine: 0.15 });
const CHROME = S('#c3c6c6', { shine: 1.2 });
const SEAM = S('#1c1d1f', { shine: 0 });
const INSIDE = S('#2b2927', { shine: 0 });
const SEAT = S('#4b4540', { shine: 0.05 });
const GRILLE = S('#2a2c2e', { shine: 0.5 });
const HEAD = S('#e6e4da', { lamp: LAMP.head, shine: 1.2 });
const TAIL = S('#7c1b17', { lamp: LAMP.tail, shine: 1 });
const IND_L = S('#b06d1a', { lamp: LAMP.indL, shine: 1 });
const IND_R = S('#b06d1a', { lamp: LAMP.indR, shine: 1 });
const PLATE = S('#ffffff', { uv: 'plate', shine: 0.2 });
const GLASS = S('#ffffff', { glass: true });
const BOX_PALE = S('#e2e3de', { shine: 0.3 });
const STRIPE = S('#7f9e8d', { shine: 0.3 });

// --- Building geometry ------------------------------------------------------------------------
function builder() {
  return { pos: [], nor: [], col: [], aux: [], piv: [], uv: [], tris: 0 };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : null;
};

function vtx(B, s, p, n, uv) {
  B.pos.push(p[0], p[1], p[2]);
  B.nor.push(n[0], n[1], n[2]);
  B.col.push(s.c[0], s.c[1], s.c[2]);
  B.aux.push(s.paint, s.kind, s.lamp, s.shine);
  B.piv.push(s.pivot[0], s.pivot[1], s.pivot[2]);
  const u = uv || (Array.isArray(s.uv) ? s.uv : WHITE_UV);
  B.uv.push(u[0], u[1]);
}
// A triangle. With normals given it is wound to face along them; without, it is flat.
function tri(B, s, a, b, c, na, nb, nc, ua, ub, uc) {
  const g = norm(cross(sub(b, a), sub(c, a)));
  if (!g) return;
  if (!na) na = nb = nc = g;
  const avg = [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]];
  if (dot(g, avg) < 0) {
    [b, c] = [c, b];
    [nb, nc] = [nc, nb];
    [ub, uc] = [uc, ub];
  }
  vtx(B, s, a, na, ua);
  vtx(B, s, b, nb, ub);
  vtx(B, s, c, nc, uc);
  B.tris++;
}
function quad(B, s, a, b, c, d, n, uvs) {
  const nn = n || norm(cross(sub(c, a), sub(d, b)));
  if (!nn) return;
  tri(B, s, a, b, c, nn, nn, nn, uvs?.[0], uvs?.[1], uvs?.[2]);
  tri(B, s, a, c, d, nn, nn, nn, uvs?.[0], uvs?.[2], uvs?.[3]);
}
// An axis-aligned box.
function box(B, s, x0, x1, y0, y1, z0, z1, skip = '') {
  const v = (x, y, z) => [x, y, z];
  if (!skip.includes('+x')) quad(B, s, v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), v(x1, y0, z1), [1, 0, 0]);
  if (!skip.includes('-x')) quad(B, s, v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0), [-1, 0, 0]);
  if (!skip.includes('+y')) quad(B, s, v(x0, y1, z0), v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), [0, 1, 0]);
  if (!skip.includes('-y')) quad(B, s, v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1), [0, -1, 0]);
  if (!skip.includes('+z')) quad(B, s, v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1), [0, 0, 1]);
  if (!skip.includes('-z')) quad(B, s, v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0), v(x1, y0, z0), [0, 0, -1]);
}
const cbox = (B, s, cx, cy, cz, w, h, d, skip) => box(B, s, cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2, cz - d / 2, cz + d / 2, skip);

// A box with its edges and corners cut off: the light catches the cuts.
function bevelBox(B, s, cx, cy, cz, w, h, d, c) {
  const a = [w / 2 - c, h / 2 - c, d / 2 - c];
  const P = (sx, sy, sz, ox, oy, oz) => [cx + sx * (a[0] + ox), cy + sy * (a[1] + oy), cz + sz * (a[2] + oz)];
  for (const sg of [-1, 1]) {
    quad(B, s, P(sg, -1, -1, c, 0, 0), P(sg, 1, -1, c, 0, 0), P(sg, 1, 1, c, 0, 0), P(sg, -1, 1, c, 0, 0), [sg, 0, 0]);
    quad(B, s, P(-1, sg, -1, 0, c, 0), P(1, sg, -1, 0, c, 0), P(1, sg, 1, 0, c, 0), P(-1, sg, 1, 0, c, 0), [0, sg, 0]);
    quad(B, s, P(-1, -1, sg, 0, 0, c), P(1, -1, sg, 0, 0, c), P(1, 1, sg, 0, 0, c), P(-1, 1, sg, 0, 0, c), [0, 0, sg]);
  }
  const r2 = Math.SQRT1_2;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    quad(B, s, P(sx, sy, -1, c, 0, 0), P(sx, sy, -1, 0, c, 0), P(sx, sy, 1, 0, c, 0), P(sx, sy, 1, c, 0, 0), [sx * r2, sy * r2, 0]);
    quad(B, s, P(sx, -1, sy, c, 0, 0), P(sx, -1, sy, 0, 0, c), P(sx, 1, sy, 0, 0, c), P(sx, 1, sy, c, 0, 0), [sx * r2, 0, sy * r2]);
    quad(B, s, P(-1, sx, sy, 0, c, 0), P(-1, sx, sy, 0, 0, c), P(1, sx, sy, 0, 0, c), P(1, sx, sy, 0, c, 0), [0, sx * r2, sy * r2]);
  }
  const r3 = 1 / Math.sqrt(3);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const n = [sx * r3, sy * r3, sz * r3];
    tri(B, s, P(sx, sy, sz, c, 0, 0), P(sx, sy, sz, 0, c, 0), P(sx, sy, sz, 0, 0, c), n, n, n);
  }
}

// A bar across the vehicle (a bumper): its section in (y, z) with the corners cut, from x0 to x1.
function bar(B, s, x0, x1, y, z, h, d, c) {
  const sec = [[y - h / 2, z - d / 2], [y - h / 2, z + d / 2 - c], [y - h / 2 + c, z + d / 2], [y + h / 2 - c, z + d / 2], [y + h / 2, z + d / 2 - c], [y + h / 2, z - d / 2]];
  for (let i = 0; i < sec.length; i++) {
    const [ya, za] = sec[i];
    const [yb, zb] = sec[(i + 1) % sec.length];
    const n = norm([0, -(zb - za), yb - ya]);
    const mid = [0, (ya + yb) / 2 - y, (za + zb) / 2 - z];
    const nn = dot(n, mid) < 0 ? [0, -n[1], -n[2]] : n;
    quad(B, s, [x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], nn);
  }
  for (const [x, sx] of [[x0, -1], [x1, 1]]) {
    const n = [sx, 0, 0];
    for (let i = 1; i < sec.length - 1; i++) tri(B, s, [x, ...sec[0]], [x, ...sec[i]], [x, ...sec[i + 1]], n, n, n);
  }
}

// A flat round thing (a lamp, a cap) facing along `n` (one of the axes).
function disc(B, s, c, r, segs, axis, uv) {
  const n = { x: [1, 0, 0], '-x': [-1, 0, 0], z: [0, 0, 1], '-z': [0, 0, -1], y: [0, 1, 0] }[axis];
  const at = (a) => {
    const u = Math.cos(a) * r;
    const v = Math.sin(a) * r;
    if (axis === 'y') return [c[0] + u, c[1], c[2] + v];
    if (axis.includes('x')) return [c[0], c[1] + v, c[2] + u];
    return [c[0] + u, c[1] + v, c[2]];
  };
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    tri(B, typeof s === 'function' ? s(i) : s, c, at(a0), at(a1), n, n, n, uv, uv, uv);
  }
}

// A low round head.
function sphere(B, s, c, r, segs = 6, rings = 4, sy = 1.15) {
  const at = (i, j) => {
    const t = (j / rings) * Math.PI;
    const a = (i / segs) * Math.PI * 2;
    const n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
    return [[c[0] + n[0] * r, c[1] + n[1] * r * sy, c[2] + n[2] * r], n];
  };
  for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) {
    const [a, na] = at(i, j);
    const [b, nb] = at(i + 1, j);
    const [cc, nc] = at(i + 1, j + 1);
    const [d, nd] = at(i, j + 1);
    if (j > 0) tri(B, s, a, b, cc, na, nb, nc);
    if (j < rings - 1) tri(B, s, a, cc, d, na, nc, nd);
  }
}

// A wheel on the axle along x, its outer face toward `side`: tread, sidewall, a rim with holes
// that show it turning. 56 triangles.
function wheel(B, cx, cy, cz, r, w, side, front) {
  const kind = front ? PART.frontWheel : PART.rearWheel;
  const pivot = [cx, cy, cz];
  const tyre = S('#1c1d1f', { kind, pivot, shine: 0.1 });
  const wall = S('#262729', { kind, pivot, shine: 0.1 });
  const rim = S('#9a9ea0', { kind, pivot, shine: 1 });
  const hole = S('#2c2e30', { kind, pivot, shine: 0.2 });
  const N = 8;
  const xo = cx + (side * w) / 2;
  const xi = cx - (side * w) / 2;
  const ring = (rad, x, i) => {
    const a = (i / N) * Math.PI * 2;
    return [x, cy + Math.sin(a) * rad, cz + Math.cos(a) * rad];
  };
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const n0 = [0, Math.sin(a0), Math.cos(a0)];
    const n1 = [0, Math.sin(a1), Math.cos(a1)];
    // The tread, rounded toward the outer face.
    const r2 = r * 0.93;
    const xm = cx + side * (w / 2 - 0.02);
    const nb0 = norm([side * 0.6, n0[1], n0[2]]);
    const nb1 = norm([side * 0.6, n1[1], n1[2]]);
    tri(B, tyre, ring(r, xi, i), ring(r, xm, i), ring(r, xm, i + 1), n0, n0, n1);
    tri(B, tyre, ring(r, xi, i), ring(r, xm, i + 1), ring(r, xi, i + 1), n0, n1, n1);
    tri(B, tyre, ring(r, xm, i), ring(r2, xo, i), ring(r2, xo, i + 1), nb0, nb0, nb1);
    tri(B, tyre, ring(r, xm, i), ring(r2, xo, i + 1), ring(r, xm, i + 1), nb0, nb1, nb1);
    const sn = [side, 0, 0];
    quad(B, wall, ring(r2, xo, i), ring(r * 0.66, xo, i), ring(r * 0.66, xo, i + 1), ring(r2, xo, i + 1), sn);
    tri(B, i % 2 ? hole : rim, [xo + side * 0.012, cy, cz], ring(r * 0.66, xo - side * 0.01, i), ring(r * 0.66, xo - side * 0.01, i + 1), sn, sn, sn);
  }
}

// A body lofted through cross-sections along z. stations: [{ z, pts }] in rising z, each pts a
// half section [[x, y], ...] from the bottom middle round the +x side to the top middle (x >= 0),
// all with the same number of points. face(seg, k, side, zMid) gives the style of each panel
// (k: which piece of the half section), or null for none; a style with glass goes to G.
function loft(B, G, st, face) {
  const m = st[0].pts.length;
  const R = 2 * m - 2;
  const P = st.map((s) => {
    const r = s.pts.map((p) => [p[0], p[1], s.z]);
    for (let k = m - 2; k >= 1; k--) r.push([-s.pts[k][0], s.pts[k][1], s.z]);
    return r;
  });
  const N = P.map((r) => r.map(() => [0, 0, 0]));
  const quadN = [];
  for (let i = 0; i < st.length - 1; i++) {
    quadN.push([]);
    for (let j = 0; j < R; j++) {
      const j1 = (j + 1) % R;
      const n = cross(sub(P[i + 1][j1], P[i][j]), sub(P[i + 1][j], P[i][j1]));
      quadN[i].push(n);
      for (const [a, b] of [[i, j], [i, j1], [i + 1, j], [i + 1, j1]]) {
        N[a][b][0] += n[0];
        N[a][b][1] += n[1];
        N[a][b][2] += n[2];
      }
    }
  }
  const nn = N.map((r, i) => r.map((n, j) => norm(n) || norm([P[i][j][0], P[i][j][1] - 0.7, 0]) || [0, 1, 0]));
  for (let i = 0; i < st.length - 1; i++) {
    const zMid = (st[i].z + st[i + 1].z) / 2;
    for (let j = 0; j < R; j++) {
      if (Math.hypot(...quadN[i][j]) < 1e-9) continue; // nothing there (a repeated section)
      const side = j < m - 1 ? 1 : -1;
      const k = j < m - 1 ? j : R - 1 - j;
      const s = face(i, k, side, zMid);
      if (!s) continue;
      const T = s.glass ? G : B;
      if (!T) continue;
      const j1 = (j + 1) % R;
      const flat = s.flat;
      const a = P[i][j], b = P[i][j1], c = P[i + 1][j1], d = P[i + 1][j];
      const fa = flat ? null : nn[i][j], fb = flat ? null : nn[i][j1], fc = flat ? null : nn[i + 1][j1], fd = flat ? null : nn[i + 1][j];
      if (flat) quad(T, s, a, b, c, d);
      else {
        tri(T, s, a, b, c, fa, fb, fc);
        tri(T, s, a, c, d, fa, fc, fd);
      }
    }
  }
}

// The flat end of a lofted body, in bands between heights: band(yMid) gives each band's style.
function cap(B, G, s, dir, band, extra = []) {
  const side = s.pts.slice(1);
  const ys = [...new Set([...side.map((p) => p[1]), ...extra])].sort((a, b) => a - b);
  const xAt = (y) => {
    if (y <= side[0][1]) return side[0][0];
    for (let i = 0; i < side.length - 1; i++) {
      const [x0, y0] = side[i];
      const [x1, y1] = side[i + 1];
      if (y >= y0 && y <= y1) return y1 - y0 < 1e-9 ? Math.max(x0, x1) : x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
    }
    return side[side.length - 1][0];
  };
  const n = [0, 0, dir];
  for (let i = 0; i < ys.length - 1; i++) {
    const ya = ys[i];
    const yb = ys[i + 1];
    if (yb - ya < 1e-6) continue;
    const st = band((ya + yb) / 2);
    if (!st) continue;
    const T = st.glass ? G : B;
    const xa = xAt(ya + 1e-7);
    const xb = xAt(yb - 1e-7);
    quad(T, st, [-xa, ya, s.z], [xa, ya, s.z], [xb, yb, s.z], [-xb, yb, s.z], n);
  }
}

// A dent on the -x side: a shadow with a bright rim on its lower edge.
function dent(B, x, y, z) {
  disc(B, DENT_LIT, [x - 0.001, y - 0.012, z + 0.01], 0.085, 7, '-x');
  disc(B, DENT, [x - 0.002, y, z], 0.08, 7, '-x');
}

// The bottom of a body at z: the sill, or the arch over a wheel.
function bottomAt(z, y0, axles, r, R) {
  for (const a of axles) if (Math.abs(z - a) < R) return Math.max(y0, r + Math.sqrt(R * R - (z - a) * (z - a)));
  return y0;
}

// A quad on a side of the body (x = const), from (z0, y0) to (z1, y1).
const sideQuad = (B, s, x, z0, z1, y0, y1, uvs) => quad(B, s, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [Math.sign(x), 0, 0], uvs);
// A quad on an end (z = const), from (x0, y0) to (x1, y1).
const endQuad = (B, s, z, x0, x1, y0, y1, uvs) => quad(B, s, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, Math.sign(z)], uvs);
const PLATE_UV = [[2, 0], [3, 0], [3, 1], [2, 1]]; // the shader picks the plate's own corner of the picture

// A person sitting (the driver, the passengers): shown only while the vehicle says so.
function sitter(B, x, y, z, skin, clothes, wheelZ) {
  const kind = PART.person;
  const cl = S(clothes, { kind, shine: 0.05 });
  const sk = S(skin, { kind, shine: 0.2 });
  const hair = S('#2c2723', { kind, shine: 0.1 });
  cbox(B, cl, x, y + 0.2, z, 0.36, 0.46, 0.2); // the body
  sphere(B, sk, [x, y + 0.55, z + 0.02], 0.1);
  cbox(B, hair, x, y + 0.63, z - 0.01, 0.2, 0.06, 0.21);
  if (wheelZ != null) {
    for (const hx of [-0.14, 0.14]) {
      const z0 = z + 0.06;
      const z1 = wheelZ - 0.02;
      box(B, cl, x + hx - 0.035, x + hx + 0.035, y + 0.26, y + 0.33, Math.min(z0, z1), Math.max(z0, z1), '+z-z');
    }
  }
}

// A steering wheel, flat across in front of the driver.
function steering(B, x, y, z, r = 0.17) {
  const s = S('#1b1c1d', { shine: 0.3 });
  const N = 8;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const p = (a, rr) => [x + Math.cos(a) * rr, y + Math.sin(a) * rr, z];
    quad(B, s, p(a0, r), p(a1, r), p(a1, r - 0.03), p(a0, r - 0.03), [0, 0, -1]);
  }
  box(B, s, x - 0.02, x + 0.02, y - r, y, z - 0.01, z + 0.01, '+z-z');
}

// --- The cars ---------------------------------------------------------------------------------
// One shape for small, estate, saloon and pickup; the numbers make the difference.
const CARS = {
  small: { L: 3.1, W: 1.42, H: 1.38, r: 0.25, tw: 0.15, front: 1.05, rear: -1.0, sill: 0.2, belt: 0.74, nose: 0.6, ws0: 0.62, ws1: 0.1, rr1: -1.0, rw0: -1.42, doors: 2, round: true, chrome: true },
  estate: { L: 3.7, W: 1.5, H: 1.38, r: 0.27, tw: 0.16, front: 1.22, rear: -1.18, sill: 0.21, belt: 0.76, nose: 0.62, ws0: 0.8, ws1: 0.2, rr1: -1.6, rw0: -1.76, doors: 4 },
  saloon: { L: 3.8, W: 1.52, H: 1.32, r: 0.27, tw: 0.16, front: 1.22, rear: -1.2, sill: 0.2, belt: 0.76, nose: 0.62, ws0: 0.78, ws1: 0.16, rr1: -0.82, rw0: -1.3, doors: 4, boot: true, chrome: true },
  pickup: { L: 3.8, W: 1.52, H: 1.45, r: 0.28, tw: 0.17, front: 1.2, rear: -1.15, sill: 0.24, belt: 0.8, nose: 0.66, ws0: 0.95, ws1: 0.45, rr1: -0.36, rw0: -0.4, doors: 2, bed: -0.45 },
};

function carShape(type, B, G) {
  const c = CARS[type];
  const L2 = c.L / 2;
  const hw = c.W / 2;
  const y0 = c.sill;
  const R = c.r + 0.045; // the wheel arches
  const st = [];
  const topAt = (z) => {
    if (c.bed != null && z < c.bed) return c.belt - 0.04;
    if (z > c.ws0) {
      const t = Math.min(1, (z - c.ws0) / (L2 - 0.1 - c.ws0));
      return c.belt - (c.belt - c.nose) * Math.pow(t, 1.5);
    }
    if (c.boot && z < c.rw0) return c.belt + 0.02 - 0.06 * Math.pow((c.rw0 - z) / (c.rw0 + L2), 2);
    return c.belt;
  };
  const hwAt = (z) => hw * (1 - 0.035 * Math.pow(Math.abs(z) / L2, 4));
  const section = (z, bottom, inset = 0) => {
    const top = topAt(z) - inset * 0.7;
    const w = hwAt(z) - inset;
    const b = bottom + inset * 0.6;
    const sillTop = Math.max(b + 0.07, Math.min(top - 0.2, y0 + 0.13));
    return { z, pts: [[0, b], [w - 0.02, b], [w, sillTop], [w - 0.01, top - 0.08], [w - 0.08, top], [0, top + 0.012]] };
  };
  const add = (z, bottom, inset) => st.push(section(z, bottom === y0 ? bottomAt(z, y0, [c.front, c.rear], c.r, R) : bottom, inset));
  add(-L2, y0, 0.06);
  add(-L2 + 0.1, y0);
  for (const a of [c.rear, c.front]) {
    add(a - R, y0);
    add(a - R, c.r);
    for (const t of [145, 90, 35]) add(a + R * Math.cos((t * Math.PI) / 180), c.r + R * Math.sin((t * Math.PI) / 180));
    add(a + R, c.r);
    add(a + R, y0);
    if (a === c.rear) {
      add(c.rw0 - 0.001, y0);
      add(c.rw0, y0);
      if (c.bed != null) {
        add(c.bed - 0.001, y0);
        add(c.bed, y0);
      }
    }
  }
  add(c.ws0, y0);
  add(c.ws0 + 0.001, y0);
  add((c.ws0 + L2) / 2 + 0.05, y0);
  add(L2 - 0.1, y0);
  add(L2, y0, 0.06);
  // Keep the order: rising z, and at the same z the order they were added.
  const order = st.map((s, i) => [s, i]);
  order.sort((a, b) => a[0].z - b[0].z || a[1] - b[1]);
  const stations = order.map((o) => o[0]);
  const cabin = (z) => z > c.rw0 && z < c.ws0;
  const overArch = (z) => Math.abs(z - c.front) < R || Math.abs(z - c.rear) < R;
  loft(B, null, stations, (i, k, side, z) => {
    if (k === 0) return overArch(z) ? UNDER : null; // the rest of the underneath is never seen
    if (k === 1) return TRIM; // the sill
    if (k === 4) return c.bed != null && z < c.bed ? INSIDE : cabin(z) ? INSIDE : PAINT;
    return PAINT;
  });
  const back = stations[0];
  const front = stations[stations.length - 1];
  cap(B, null, back, -1, (y) => (y < y0 + 0.08 ? UNDER : PAINT));
  cap(B, null, front, 1, (y) => (y < y0 + 0.08 ? UNDER : PAINT));

  // The cabin: windscreen, roof, rear window; pillars and the roof painted, the windows glass.
  const hb = hw - 0.09;
  const hr = hb - 0.13;
  const bz = c.doors === 2 ? c.ws0 - 1.08 : c.ws0 - 0.55 * (c.ws0 - (c.rear + R)); // the B pillar
  const gh = (z, roofY) => {
    const lowY = Math.max(c.belt + 0.01, roofY - 0.07);
    const top = Math.max(c.belt + 0.015, roofY);
    const w2 = roofY - c.belt < 0.1 ? hb - 0.02 : hr;
    return { z, pts: [[0, c.belt], [hb, c.belt], [w2, lowY], [w2 - 0.06, top], [0, top + 0.01]] };
  };
  const H = c.H;
  const upright = type === 'pickup'; // the back of the cab stands straight up
  const gst = [...(upright ? [gh(c.rw0, H - 0.01)] : [gh(c.rw0, c.belt + 0.012), gh(c.rr1, H - 0.02)]), gh((c.rr1 + bz) / 2, H), gh(bz - 0.05, H), gh(bz + 0.05, H), gh(c.ws1, H - 0.01), gh(c.ws0, c.belt + 0.012)];
  const ws = gst.length - 2; // the windscreen segment
  loft(B, G, gst, (i, k, side) => {
    if (k === 0) return null; // the bottom, on the body
    if (k === 2) return PAINT; // the roof rails and pillars
    if (k === 3) return i === ws || (i === 0 && !upright) ? GLASS : PAINT;
    // The side windows: glass between the pillars.
    if (i === ws) return PAINT; // the A pillar's foot
    if (i === 0) return c.doors === 2 || upright ? PAINT : GLASS; // the C pillar or a little window
    const zm = (gst[i].z + gst[i + 1].z) / 2;
    if (Math.abs(zm - bz) < 0.06) return PAINT; // the B pillar
    return side > 0 && zm > bz ? { ...GLASS, kind: PART.window } : GLASS;
  });
  if (type === 'pickup') {
    // The back of the cab, upright, with a small window.
    const g0 = gst[0];
    cap(B, G, g0, -1, (y) => (y > c.belt + 0.2 && y < H - 0.12 ? GLASS : PAINT), [c.belt + 0.2, H - 0.12]);
    // The load bed's sides and tailgate.
    const bs = c.bed - 0.02;
    for (const sx of [-1, 1]) cbox(B, PAINT, sx * (hw - 0.04), c.belt + 0.06, (bs - L2 + 0.02) / 2, 0.06, 0.2, bs + L2 - 0.02, '-y');
    cbox(B, PAINT, 0, c.belt + 0.06, -L2 + 0.05, c.W - 0.06, 0.2, 0.06, '-y');
  }
  // Inside: the dashboard, the seats, the wheel.
  const seatZ = bz - 0.16;
  box(B, INSIDE, -hb + 0.02, hb - 0.02, c.belt - 0.06, c.belt + 0.05, c.ws0 - 0.4, c.ws0 - 0.12, '-y');
  for (const sx of [-1, 1]) {
    cbox(B, SEAT, sx * 0.3, c.belt + 0.14, seatZ - 0.05, 0.42, 0.56, 0.11, '-y');
  }
  if (c.doors === 4) cbox(B, SEAT, 0, c.belt + 0.1, (bz + c.rear) / 2 - 0.15, 2 * hb - 0.15, 0.4, 0.12, '-y');
  const wheelZ = c.ws0 - 0.42;
  steering(B, 0.3, c.belt + 0.14, wheelZ);
  sitter(B, 0.3, c.belt - 0.12, seatZ + 0.12, '#e0b897', '#4d5258', wheelZ);

  // The front: lamps, grille, bumper, plate, indicators.
  const fz = front.z + 0.004;
  const ny = c.nose - 0.06;
  if (c.round) {
    for (const sx of [-1, 1]) {
      disc(B, CHROME, [sx * (hw - 0.2), ny - 0.08, fz], 0.095, 8, 'z');
      disc(B, HEAD, [sx * (hw - 0.2), ny - 0.08, fz + 0.004], 0.078, 8, 'z');
    }
    endQuad(B, GRILLE, fz, -(hw - 0.33), hw - 0.33, ny - 0.13, ny - 0.04);
  } else {
    for (const sx of [-1, 1]) {
      endQuad(B, CHROME, fz, sx * (hw - 0.36), sx * (hw - 0.1), ny - 0.16, ny - 0.02);
      endQuad(B, HEAD, fz + 0.003, sx * (hw - 0.345), sx * (hw - 0.115), ny - 0.145, ny - 0.035);
    }
    endQuad(B, GRILLE, fz, -(hw - 0.38), hw - 0.38, ny - 0.14, ny - 0.03);
  }
  for (const sx of [-1, 1]) endQuad(B, sx > 0 ? IND_L : IND_R, fz, sx * (hw - 0.2), sx * (hw - 0.1), ny - 0.24, ny - 0.19);
  const bump = c.chrome ? CHROME : TRIM;
  bar(B, bump, -hw + 0.01, hw - 0.01, 0.32, L2 + 0.0, 0.11, 0.1, 0.03);
  bar(B, bump, -hw + 0.01, hw - 0.01, 0.32, -L2 + 0.0, 0.11, -0.1, -0.03);
  endQuad(B, PLATE, L2 + 0.052, -0.2, 0.2, 0.275, 0.365, PLATE_UV);
  // The back: lamps, plate.
  const rz = back.z - 0.004;
  const ty = Math.max(c.belt - 0.2, y0 + 0.25);
  for (const sx of [-1, 1]) {
    endQuad(B, TAIL, rz, sx * (hw - 0.3), sx * (hw - 0.1), ty, ty + 0.11);
    endQuad(B, sx > 0 ? IND_L : IND_R, rz, sx * (hw - 0.3), sx * (hw - 0.1), ty - 0.06, ty - 0.01);
  }
  endQuad(B, PLATE, -L2 - 0.052, 0.2, -0.2, 0.275, 0.365, PLATE_UV);

  // The sides: door lines, handles, mirrors.
  const sideX = (z) => hwAt(z) + 0.003;
  const lines = c.doors === 2 ? [c.ws0 - 0.02, bz + 0.03] : [c.ws0 - 0.02, bz, c.rear + R + 0.04];
  const door = { x: hw + 0.04, y: c.belt - 0.09, z: bz - 0.14 };
  for (const sx of [-1, 1]) {
    for (const z of lines) sideQuad(B, SEAM, sx * sideX(z), z - 0.007, z + 0.007, y0 + 0.14, c.belt - 0.02);
    for (const z of c.doors === 4 ? [bz - 0.14, c.rear + R + 0.18] : [bz - 0.14]) cbox(B, CHROME, sx * (hwAt(z) + 0.012), c.belt - 0.09, z, 0.024, 0.026, 0.12, sx > 0 ? '-x-y' : '+x-y');
    // The mirror on its stalk.
    const mz = c.ws0 - 0.12;
    cbox(B, TRIM, sx * (hw + 0.03), c.belt + 0.04, mz, 0.06, 0.025, 0.03, '+x-x');
    cbox(B, TRIM, sx * (hw + 0.08), c.belt + 0.08, mz, 0.05, 0.07, 0.1);
  }
  dent(B, -(hwAt(0.2) + 0.004), c.belt - 0.24, 0.2); // the dent in the passenger door
  wheels(B, c, hw);
  const info = { L: c.L, W: c.W, H: c.H, wheelbase: c.front - c.rear, front: c.front, rear: c.rear, cab: { y0: c.belt, z0: c.rr1, z1: c.ws0 }, seat: [0.3, seatZ], door, look: { x: 0, y: c.belt + 0.3, z: c.ws0 - 0.05 } };
  return info;
}

function wheels(B, c, hw) {
  const x = hw - c.tw / 2 - 0.035;
  for (const sx of [-1, 1]) {
    wheel(B, sx * x, c.r, c.front, c.r, c.tw, sx, true);
    wheel(B, sx * x, c.r, c.rear, c.r, c.tw, sx, false);
  }
}

// --- The van, the lorry and the sweeper: a cab with a box behind -----------------------------
const BOXY = {
  van: { L: 3.9, W: 1.58, H: 1.8, r: 0.28, tw: 0.17, front: 1.28, rear: -1.18, sill: 0.24, belt: 0.88, nose: 0.74, ws0: 1.3, ws1: 0.82, back: -1.9, glassTo: 0.1 },
  truck: { L: 4.9, W: 1.8, H: 2.4, r: 0.37, tw: 0.22, front: 1.58, rear: -1.5, sill: 0.42, belt: 1.08, nose: 0.98, ws0: 2.2, ws1: 1.98, cabH: 2.04, back: 0.86, glassTo: 1.25, box: [-2.45, 0.78] },
  sweeper: { L: 3.0, W: 1.35, H: 1.98, r: 0.25, tw: 0.15, front: 0.95, rear: -0.95, sill: 0.25, belt: 0.82, nose: 0.74, ws0: 1.42, ws1: 1.32, cabH: 1.95, back: 0.22, glassTo: 0.34, box: [-1.5, 0.16] },
};

function boxyShape(type, B, G) {
  const c = BOXY[type];
  const L2 = c.L / 2;
  const hw = c.W / 2;
  const y0 = c.sill;
  const R = c.r + 0.05;
  const cabStart = c.box ? c.box[1] + 0.03 : -L2;
  const topAt = (z) => {
    if (c.box && z < cabStart) return c.sill + 0.42;
    if (z > c.ws0) return c.belt - (c.belt - c.nose) * Math.min(1, (z - c.ws0) / (L2 - 0.08 - c.ws0));
    return c.belt;
  };
  const section = (z, bottom, inset = 0) => {
    const top = topAt(z) - inset * 0.7;
    const w = hw - inset;
    const b = bottom + inset * 0.6;
    const sillTop = Math.max(b + 0.07, Math.min(top - 0.2, y0 + 0.13));
    return { z, pts: [[0, b], [w - 0.02, b], [w, sillTop], [w - 0.01, top - 0.08], [w - 0.07, top], [0, top + 0.01]] };
  };
  const list = [];
  const add = (z, bottom, inset) => list.push(section(z, bottom === y0 ? bottomAt(z, y0, [c.front, c.rear], c.r, R) : bottom, inset));
  add(-L2, y0, 0.05);
  add(-L2 + 0.08, y0);
  for (const a of [c.rear, c.front]) {
    add(a - R, y0);
    add(a - R, c.r);
    for (const t of [145, 90, 35]) add(a + R * Math.cos((t * Math.PI) / 180), c.r + R * Math.sin((t * Math.PI) / 180));
    add(a + R, c.r);
    add(a + R, y0);
  }
  if (c.box) {
    add(cabStart - 0.001, y0);
    add(cabStart, y0);
  }
  add(c.ws0, y0);
  add(L2 - 0.08, y0);
  add(L2, y0, 0.05);
  const order = list.map((s, i) => [s, i]).sort((a, b) => a[0].z - b[0].z || a[1] - b[1]);
  const stations = order.map((o) => o[0]);
  const chassis = (z) => c.box && z < cabStart;
  const overArch = (z) => Math.abs(z - c.front) < R || Math.abs(z - c.rear) < R;
  loft(B, null, stations, (i, k, side, z) => {
    if (k === 0) return overArch(z) ? UNDER : null;
    if (k === 1) return TRIM;
    if (chassis(z)) return k === 4 ? UNDER : TRIM;
    return PAINT;
  });
  cap(B, null, stations[0], -1, (y) => (y < y0 + 0.08 ? UNDER : c.box ? TRIM : PAINT));
  cap(B, null, stations[stations.length - 1], 1, (y) => (y < y0 + 0.08 ? UNDER : PAINT));

  // The cab: steep windscreen, a roof, an upright back.
  const top = c.cabH || c.H;
  const hb = hw - 0.06;
  const hr = hb - 0.05;
  const gh = (z, roofY) => {
    const t = Math.max(c.belt + 0.015, roofY);
    return { z, pts: [[0, c.belt], [hb, c.belt], [roofY - c.belt < 0.1 ? hb - 0.01 : hr, Math.max(c.belt + 0.01, t - 0.08)], [hr - 0.06, t], [0, t + 0.01]] };
  };
  const gst = [gh(c.back, top), gh(c.glassTo - 0.001, top), gh(c.glassTo, top), gh(c.ws1, top - 0.01), gh(c.ws0, c.belt + 0.01)];
  if (c.glassTo <= c.back + 0.05) gst.splice(1, 1);
  const ws = gst.length - 2;
  loft(B, G, gst, (i, k, side, zm) => {
    if (k === 0) return null;
    if (k === 2) return PAINT;
    if (k === 3) return i === ws ? GLASS : PAINT;
    if (i === ws) return type === 'van' ? PAINT : GLASS;
    if (zm > c.glassTo) return side > 0 ? { ...GLASS, kind: PART.window } : GLASS;
    return PAINT;
  });
  const g0 = gst[0];
  if (type === 'van') {
    // The back doors, each with a small window.
    cap(B, G, g0, -1, () => PAINT);
    for (const sx of [-1, 1]) endQuad(G, GLASS, c.back - 0.004, sx * 0.08, sx * (hb - 0.12), c.belt + 0.12, top - 0.18);
    endQuad(B, SEAM, c.back - 0.003, -0.006, 0.006, y0 + 0.1, top - 0.05);
  } else {
    cap(B, G, g0, -1, (y) => (y > c.belt + 0.25 && y < top - 0.15 ? GLASS : PAINT), [c.belt + 0.25, top - 0.15]);
  }
  // Behind the cab: the lorry's box or the sweeper's hopper.
  if (c.box) {
    const [z0, z1] = c.box;
    const by0 = c.sill + 0.42;
    bevelBox(B, BOX_PALE, 0, (by0 + c.H) / 2, (z0 + z1) / 2, c.W + 0.02, c.H - by0, z1 - z0, type === 'truck' ? 0.05 : 0.12);
    if (type === 'truck') {
      for (const sx of [-1, 1]) sideQuad(B, STRIPE, sx * (hw + 0.012), z0 + 0.2, z1 - 0.2, by0 + 0.95, by0 + 1.2);
      endQuad(B, SEAM, z0 - 0.003, -0.006, 0.006, by0 + 0.1, c.H - 0.1);
      for (const sx of [-1, 1]) endQuad(B, CHROME, z0 - 0.003, sx * 0.04, sx * 0.07, by0 + 0.5, by0 + 0.9);
    } else {
      // The hopper's lid line and the brushes in front.
      for (const sx of [-1, 1]) sideQuad(B, SEAM, sx * (hw + 0.012), z0 + 0.15, z1 - 0.1, c.H - 0.38, c.H - 0.36);
      bevelBox(B, S('#c9a227', { lamp: LAMP.beacon, shine: 1 }), 0, top + 0.08, (c.back + c.ws1) / 2, 0.16, 0.13, 0.16, 0.03);
      for (const sx of [-1, 1]) {
        const pivot = [sx * 0.42, 0.07, L2 - 0.05];
        const brush = S('#3d4043', { kind: sx > 0 ? PART.brushL : PART.brushR, pivot, shine: 0.1 });
        const bristle = S('#7a6a4a', { kind: sx > 0 ? PART.brushL : PART.brushR, pivot, shine: 0 });
        disc(B, (i) => (i % 2 ? brush : bristle), pivot, 0.3, 8, 'y');
        cbox(B, brush, pivot[0], 0.25, pivot[2] - 0.12, 0.05, 0.36, 0.05);
      }
    }
  }
  // Inside the cab.
  const seatZ = (c.back + c.ws1) / 2 - 0.1;
  box(B, INSIDE, -hb + 0.02, hb - 0.02, c.belt - 0.05, c.belt + 0.06, c.ws0 - 0.3, c.ws0 - 0.06, '-y');
  for (const sx of [-1, 1]) cbox(B, SEAT, sx * 0.3 * (hw / 0.79), c.belt + 0.12, seatZ - 0.05, 0.44, 0.5, 0.11);
  const wheelZ = Math.min(c.ws0 - 0.3, seatZ + 0.45);
  const sx0 = 0.3 * (hw / 0.79);
  steering(B, sx0, c.belt + 0.16, wheelZ);
  sitter(B, sx0, c.belt - 0.1, seatZ + 0.1, '#c99a74', '#55595e', wheelZ);
  // Lamps, grille, bumpers, plates.
  const fz = L2 + 0.004;
  const ny = c.nose - 0.08;
  for (const sx of [-1, 1]) {
    endQuad(B, HEAD, fz, sx * (hw - 0.32), sx * (hw - 0.1), ny - 0.16, ny - 0.04);
    endQuad(B, sx > 0 ? IND_L : IND_R, fz, sx * (hw - 0.18), sx * (hw - 0.08), ny - 0.24, ny - 0.19);
  }
  endQuad(B, GRILLE, fz, -(hw - 0.36), hw - 0.36, ny - 0.18, ny - 0.03);
  bar(B, TRIM, -hw, hw, y0 + 0.1, L2, 0.13, 0.1, 0.03);
  bar(B, TRIM, -hw, hw, y0 + 0.1, -L2, 0.13, -0.1, -0.03);
  endQuad(B, PLATE, L2 + 0.052, -0.2, 0.2, y0 + 0.18, y0 + 0.28, PLATE_UV);
  endQuad(B, PLATE, -L2 - 0.052, 0.2, -0.2, y0 + 0.18, y0 + 0.28, PLATE_UV);
  const rz = -L2 - 0.054;
  const ty = c.box ? y0 + 0.2 : c.belt - 0.25;
  for (const sx of [-1, 1]) {
    endQuad(B, TAIL, rz, sx * (hw - 0.3), sx * (hw - 0.08), ty, ty + 0.12);
    endQuad(B, sx > 0 ? IND_L : IND_R, rz, sx * (hw - 0.3), sx * (hw - 0.08), ty - 0.07, ty - 0.01);
  }
  // Door lines, handles, mirrors.
  const dz0 = c.ws0 - 0.05;
  const dz1 = c.glassTo - 0.02;
  const door = { x: hw + 0.04, y: c.belt - 0.08, z: dz1 + 0.14 };
  for (const sx of [-1, 1]) {
    for (const z of [dz0, dz1]) sideQuad(B, SEAM, sx * (hw + 0.003), z - 0.007, z + 0.007, y0 + 0.14, c.belt - 0.02);
    cbox(B, CHROME, sx * (hw + 0.012), c.belt - 0.08, dz1 + 0.14, 0.024, 0.026, 0.12, sx > 0 ? '-x-y' : '+x-y');
    const mz = c.ws0 - 0.1;
    cbox(B, TRIM, sx * (hw + 0.03), c.belt + 0.06, mz, 0.06, 0.03, 0.04, '+x-x');
    cbox(B, TRIM, sx * (hw + 0.09), c.belt + 0.13, mz, 0.06, 0.16, 0.13);
  }
  if (type === 'van') sideQuad(B, SEAM, -(hw + 0.003), -0.55, -0.536, y0 + 0.14, top - 0.12); // the sliding door
  dent(B, -(hw + 0.004), c.belt - 0.26, -0.1);
  wheels(B, c, hw);
  return { L: c.L, W: c.W, H: c.H, wheelbase: c.front - c.rear, front: c.front, rear: c.rear, cab: { y0: c.belt, z0: c.back, z1: c.ws0 }, seat: [sx0, seatZ], door, look: { x: 0, y: c.belt + 0.35, z: c.ws0 - 0.05 } };
}

// --- The bus ------------------------------------------------------------------------------------
const BUS = { L: 7.4, W: 2.1, H: 2.65, r: 0.42, tw: 0.25, front: 2.7, rear: -1.2, sill: 0.3, belt: 1.02, winTop: 2.12, door: [0.92, 2.04] };

function busShape(B, G, signUv) {
  const c = BUS;
  const L2 = c.L / 2;
  const hw = c.W / 2;
  const y0 = c.sill;
  const R = c.r + 0.06;
  const H = c.H;
  const section = (z, bottom, inset = 0) => {
    const w = hw - inset;
    return { z, pts: [[0, bottom], [w - 0.08, bottom], [w, bottom + 0.08], [w, c.belt], [w - 0.03, c.winTop], [w - 0.05, H - 0.2 - inset * 0.5], [w - 0.22, H - 0.02 - inset * 0.5], [0, H - inset * 0.5]] };
  };
  const list = [];
  const add = (z, bottom, inset) => list.push(section(z, bottom === y0 ? bottomAt(z, y0, [c.front, c.rear], c.r, R) : bottom, inset));
  add(-L2, y0, 0.06);
  add(-L2 + 0.16, y0);
  for (const a of [c.rear, c.front]) {
    add(a - R, y0);
    add(a - R, c.r);
    for (const t of [145, 90, 35]) add(a + R * Math.cos((t * Math.PI) / 180), c.r + R * Math.sin((t * Math.PI) / 180));
    add(a + R, c.r);
    add(a + R, y0);
  }
  // The pillars between the windows, and the door.
  const pillars = [];
  for (let z = -L2 + 0.55; z < c.door[0] - 0.3; z += 1.12) pillars.push(z);
  pillars.push(c.door[0] - 0.08, c.door[1] + 0.08);
  for (const p of pillars) {
    add(p - 0.06, y0);
    add(p + 0.06, y0);
  }
  for (const z of c.door) add(z, y0);
  add(L2 - 0.16, y0);
  add(L2, y0, 0.06);
  const order = list.map((s, i) => [s, i]).sort((a, b) => a[0].z - b[0].z || a[1] - b[1]);
  const stations = order.map((o) => o[0]);
  const inDoor = (z) => z > c.door[0] && z < c.door[1];
  const atPillar = (z) => pillars.some((p) => Math.abs(z - p) < 0.065) || z < -L2 + 0.3;
  const windowGlass = { ...GLASS, lamp: LAMP.inside };
  loft(B, G, stations, (i, k, side, z) => {
    if (k <= 1) return UNDER;
    if (side < 0 && inDoor(z) && (k === 2 || k === 3)) return null; // the doorway, behind the doors
    if (k === 3) return atPillar(z) || z > L2 - 0.1 ? PAINT : windowGlass;
    return PAINT;
  });
  const front = stations[stations.length - 1];
  const back = stations[0];
  cap(B, G, front, 1, (y) => (y < y0 + 0.08 ? UNDER : y > c.belt - 0.05 && y < c.winTop + 0.04 ? windowGlass : PAINT), [c.belt - 0.05, c.winTop + 0.04]);
  cap(B, G, back, -1, (y) => (y < y0 + 0.08 ? UNDER : y > c.belt + 0.35 && y < c.winTop ? windowGlass : PAINT), [c.belt + 0.35, c.winTop]);
  // A green band along the sides, below the windows.
  for (const sx of [-1, 1]) {
    for (const [z0, z1] of sx < 0 ? [[-L2 + 0.25, c.door[0] - 0.02], [c.door[1] + 0.02, L2 - 0.2]] : [[-L2 + 0.25, L2 - 0.2]]) {
      sideQuad(B, STRIPE, sx * (hw + 0.004), z0, z1, 0.62, 0.74);
    }
  }
  // The folding doors: two leaves that swing in, each upright with a dark window.
  const leaf = (z0, z1, kind, hinge) => {
    const pivot = [-hw - 0.03, 0, hinge];
    const lo = S('#ffffff', { paint: true, kind, pivot, shine: 0.6 });
    const win = S('#26303a', { kind, pivot, shine: 1.2 });
    box(B, lo, -hw - 0.05, -hw - 0.01, y0 + 0.08, c.belt, z0 + 0.01, z1 - 0.01);
    box(B, win, -hw - 0.05, -hw - 0.01, c.belt, c.winTop, z0 + 0.01, z1 - 0.01);
  };
  const dm = (c.door[0] + c.door[1]) / 2;
  leaf(c.door[0], dm, PART.leafBack, c.door[0]);
  leaf(dm, c.door[1], PART.leafFront, c.door[1]);
  // The sign over the windscreen.
  endQuad(B, S('#ffffff', { lamp: LAMP.sign, uv: null }), L2 + 0.005, -0.82, 0.82, c.winTop + 0.1, c.winTop + 0.42, signUv);
  // Front: lamps, grille, bumper, plate; back: lamps, plate, the engine grille.
  const fz = L2 + 0.004;
  for (const sx of [-1, 1]) {
    endQuad(B, HEAD, fz, sx * (hw - 0.42), sx * (hw - 0.14), 0.52, 0.66);
    endQuad(B, sx > 0 ? IND_L : IND_R, fz, sx * (hw - 0.26), sx * (hw - 0.14), 0.7, 0.78);
  }
  endQuad(B, GRILLE, fz, -0.5, 0.5, 0.46, 0.7);
  bar(B, TRIM, -hw, hw, 0.36, L2, 0.16, 0.12, 0.04);
  bar(B, TRIM, -hw, hw, 0.36, -L2, 0.16, -0.12, -0.04);
  endQuad(B, PLATE, L2 + 0.062, -0.22, 0.22, 0.75, 0.86, PLATE_UV);
  endQuad(B, PLATE, -L2 - 0.062, 0.22, -0.22, 0.6, 0.71, PLATE_UV);
  const rz = -L2 - 0.004;
  for (const sx of [-1, 1]) {
    endQuad(B, TAIL, rz, sx * (hw - 0.3), sx * (hw - 0.1), 0.62, 0.9);
    endQuad(B, sx > 0 ? IND_L : IND_R, rz, sx * (hw - 0.3), sx * (hw - 0.1), 0.92, 1.0);
  }
  endQuad(B, GRILLE, rz, -0.6, 0.6, 0.62, 0.95);
  for (const sx of [-1, 1]) {
    cbox(B, TRIM, sx * (hw + 0.12), 2.0, L2 - 0.12, 0.05, 0.3, 0.14); // mirrors on arms
    cbox(B, TRIM, sx * (hw + 0.05), 2.12, L2 - 0.12, 0.12, 0.03, 0.03);
  }
  // Inside: rows of seats, the driver, and passengers who face the front.
  const seatsZ = [];
  for (let z = c.door[0] - 0.75; z > -L2 + 0.5; z -= 0.86) seatsZ.push(z);
  for (const z of seatsZ) for (const sx of [-0.56, 0.56]) cbox(B, SEAT, sx, c.belt + 0.08, z - 0.2, 0.8, 0.5, 0.1);
  const riders = [];
  seatsZ.forEach((z, r) => {
    for (const sx of [-0.7, -0.38, 0.38, 0.7]) if ((r * 3 + Math.round(sx * 10)) % 5 === 0) riders.push([sx, z]);
  });
  const SKINS = ['#e8c4a6', '#c99a74', '#8d5a3c', '#f1d2b8', '#6b4430', '#d8ad8a'];
  const CLOTHES = ['#5a5f66', '#6e675c', '#4b5560', '#7a7468', '#5d6655'];
  riders.forEach(([x, z], i) => sitter(B, x, c.belt - 0.18, z - 0.05, SKINS[i % SKINS.length], CLOTHES[i % CLOTHES.length], null));
  box(B, INSIDE, -hw + 0.06, hw - 0.06, c.belt - 0.08, c.belt + 0.1, L2 - 0.6, L2 - 0.06, '-y');
  const seatZ = L2 - 1.05;
  cbox(B, SEAT, 0.6, c.belt + 0.1, seatZ - 0.08, 0.5, 0.55, 0.1);
  steering(B, 0.6, c.belt + 0.12, L2 - 0.62, 0.22);
  sitter(B, 0.6, c.belt - 0.12, seatZ + 0.06, '#c99a74', '#3e4a57', L2 - 0.64);
  const x = hw - c.tw / 2 - 0.04;
  for (const sx of [-1, 1]) {
    wheel(B, sx * x, c.r, c.front, c.r, c.tw, sx, true);
    wheel(B, sx * x, c.r, c.rear, c.r, c.tw, sx, false);
  }
  return { L: c.L, W: c.W, H, wheelbase: c.front - c.rear, front: c.front, rear: c.rear, cab: { y0: c.belt, z0: -L2, z1: L2 }, seat: [0.6, seatZ], door: { x: -hw - 0.1, y: 1.2, z: dm }, look: { x: 0, y: 1.6, z: L2 - 0.3 } };
}

// --- The picture with every plate and the bus sign ------------------------------------------------
const PLATE_COLS = 4;
const PLATE_ROWS = 5;
const CELL_W = 128;
const CELL_H = 64;
const ATLAS = 512;
const SIGN_Y = 336; // top of the bus sign, in pixels
const SIGN_H = 96;

function atlasTexture(plates, sign) {
  const [cv, g] = makeCanvas(ATLAS, ATLAS);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, ATLAS, ATLAS);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  plates.slice(0, PLATE_COLS * PLATE_ROWS).forEach((p, i) => {
    const x = (i % PLATE_COLS) * CELL_W;
    const y = Math.floor(i / PLATE_COLS) * CELL_H;
    g.fillStyle = '#f2efe2';
    g.fillRect(x, y, CELL_W, CELL_H);
    g.strokeStyle = '#26282c';
    g.lineWidth = 4;
    g.strokeRect(x + 4, y + 4, CELL_W - 8, CELL_H - 8);
    g.fillStyle = '#202226';
    fitFont(g, p, 36, 108);
    g.fillText(p, x + CELL_W / 2, y + CELL_H / 2 + 2);
  });
  g.fillStyle = '#121314';
  g.fillRect(0, SIGN_Y, ATLAS, SIGN_H);
  g.fillStyle = '#ffb347';
  g.font = `bold 56px ${FONT}`;
  fitFont(g, sign || '', 60, 470);
  g.fillText(sign || '', ATLAS / 2, SIGN_Y + SIGN_H / 2 + 3);
  return toTexture(cv);
}
const SIGN_UV = [[0.01, 1 - (SIGN_Y + SIGN_H - 4) / ATLAS], [0.99, 1 - (SIGN_Y + SIGN_H - 4) / ATLAS], [0.99, 1 - (SIGN_Y + 4) / ATLAS], [0.01, 1 - (SIGN_Y + 4) / ATLAS]];

// --- Shaders ------------------------------------------------------------------------------------
const MOVE_GLSL = /* glsl */ `
attribute vec4 aux;
attribute vec3 pivot;
attribute vec4 iDrive;
attribute vec4 iState;
attribute vec4 iMove;
uniform float uBlink;
varying float vGlow;
varying float vShine;
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
`;
const MOVE_BODY = /* glsl */ `
float part = aux.y;
mat3 R = mat3(1.0);
vec3 P = position;
if (part > 0.5 && part < 2.5) {
  R = (part < 1.5 ? rotY(iDrive.y) : mat3(1.0)) * rotX(iDrive.x / max(pivot.y, 0.05));
  P = R * (position - pivot) + pivot;
} else {
  if (part > 3.5 && part < 5.5) {
    R = rotY(iMove.x * 1.4 * (part < 4.5 ? -1.0 : 1.0));
    P = R * (position - pivot) + pivot;
  } else if (part > 6.5 && part < 8.5) {
    R = rotY(iDrive.x * 2.5 * (part < 7.5 ? 1.0 : -1.0));
    P = R * (position - pivot) + pivot;
  } else if (part > 5.5 && part < 6.5) {
    P *= step(0.5, iMove.z);
  } else if (part > 8.5) {
    P *= step(0.5, iMove.w);
  }
  float pt = iDrive.z;
  P = vec3(P.x, P.y - P.z * pt, P.z + P.y * pt);
  R = mat3(1.0, 0.0, 0.0, 0.0, 1.0, pt, 0.0, -pt, 1.0) * R;
}
vec3 objectNormal = R * normal;
float lamp = aux.z;
float g = 0.0;
if (lamp > 0.5) {
  if (lamp < 1.5) g = iState.x > 0.5 ? 1.6 : 0.0;
  else if (lamp < 2.5) g = iState.y > 0.05 ? 1.7 : (iState.x > 0.5 ? 0.8 : 0.0);
  else if (lamp < 3.5) g = iState.z > 0.5 ? 2.2 * uBlink : 0.0;
  else if (lamp < 4.5) g = iState.z < -0.5 ? 2.2 * uBlink : 0.0;
  else if (lamp < 5.5) g = iMove.z > 0.5 ? 2.4 * uBlink : 0.0;
  else if (lamp < 6.5) g = iState.x > 0.5 ? 1.3 : 0.35;
}
vGlow = g;
vShine = aux.w;
`;

function bodyMaterial(map) {
  const m = new THREE.MeshPhongMaterial({ color: '#ffffff', map, vertexColors: true, side: THREE.DoubleSide, shininess: 38, specular: new THREE.Color('#5a5a5a') });
  m.userData.blink = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBlink = m.userData.blink;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${MOVE_GLSL}`)
      .replace('#include <beginnormal_vertex>', MOVE_BODY)
      .replace('#include <begin_vertex>', 'vec3 transformed = P;')
      .replace('#include <color_vertex>', `vColor = vec4(1.0);\nvColor.rgb *= color;\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb *= mix(vec3(1.0), instanceColor.rgb, aux.x);\n#endif`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
if (uv.x > 1.5) {
  vec2 l = uv - vec2(2.0, 0.0);
  float p = iState.w;
  vec2 cell = vec2(mod(p, ${PLATE_COLS}.0), floor(p / ${PLATE_COLS}.0));
  vMapUv = vec2((cell.x + 0.04 + l.x * 0.92) * ${CELL_W / ATLAS}, 1.0 - (cell.y + 0.92 - l.y * 0.84) * ${CELL_H / ATLAS});
}
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nvarying float vShine;')
      .replace('#include <specularmap_fragment>', 'float specularStrength = vShine;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
  };
  m.customProgramCacheKey = () => 'vehicleBody1';
  return m;
}

function glassMaterial() {
  const m = new THREE.MeshPhongMaterial({ color: '#ffffff', transparent: true, opacity: 0.66, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, shininess: 90, specular: new THREE.Color('#9aa2a6') });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 gaux;
attribute vec4 iDrive;
attribute vec4 iState;
attribute vec4 iMove;
varying float vGlow;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
if (abs(gaux.x - iMove.w) > 0.5) transformed = vec3(0.0);
else {
  if (gaux.y > 2.5 && gaux.y < 3.5) transformed.y -= iMove.y * 0.42;
  float pt = iDrive.z;
  transformed = vec3(transformed.x, transformed.y - transformed.z * pt, transformed.z + transformed.y * pt);
}
vGlow = gaux.z > 6.5 && iState.x > 0.5 ? 1.0 : 0.0;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.95, 0.78, 0.45) * vGlow;\ndiffuseColor.a = mix(diffuseColor.a, 0.85, vGlow);');
  };
  m.customProgramCacheKey = () => 'vehicleGlass1';
  return m;
}

// The soft dark patch under a vehicle: a rectangle, dark in the middle, clear at the edge.
function shadowGeometry() {
  const pos = [];
  const col = [];
  const ring = (h, a) => [[-h[0], -h[1], a], [h[0], -h[1], a], [h[0], h[1], a], [-h[0], h[1], a]];
  const inner = ring([0.4, 0.42], 0.5);
  const outer = ring([0.58, 0.6], 0);
  const push = (p) => {
    pos.push(p[0], 0, p[1]);
    col.push(0, 0, 0, p[2]);
  };
  const T = (a, b, c) => {
    push(a);
    push(c);
    push(b);
  };
  T(inner[0], inner[1], inner[2]);
  T(inner[0], inner[2], inner[3]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    T(outer[i], outer[j], inner[j]);
    T(outer[i], inner[j], inner[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.computeVertexNormals();
  return g;
}

// The light of the headlamps on the road: from just ahead of the car (z -0.5) to 6 m on (z 0.5,
// scaled), narrow and bright near, wide and faint far, soft at the sides.
function poolGeometry() {
  const pos = [];
  const col = [];
  const rows = [[-0.5, 0.18, 0.3], [-0.1, 0.32, 0.2], [0.5, 0.5, 0]];
  const pt = (r, f) => [f * r[1], r[0], f === 0 ? r[2] : 0];
  const push = ([x, z, a]) => {
    pos.push(x, 0, z);
    col.push(1, 1, 1, a);
  };
  for (let i = 0; i < rows.length - 1; i++) {
    for (const [f0, f1] of [[-1, 0], [0, 1]]) {
      const a0 = pt(rows[i], f0), a1 = pt(rows[i], f1), b0 = pt(rows[i + 1], f0), b1 = pt(rows[i + 1], f1);
      for (const p of [a0, b1, a1, a0, b0, b1]) push(p);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}

function toGeometry(B, glass = false) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
  if (glass) {
    g.setAttribute('gaux', new THREE.Float32BufferAttribute(B.aux, 4));
  } else {
    g.setAttribute('color', new THREE.Float32BufferAttribute(B.col, 3));
    g.setAttribute('aux', new THREE.Float32BufferAttribute(B.aux, 4));
    g.setAttribute('pivot', new THREE.Float32BufferAttribute(B.piv, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
  }
  g.computeBoundingSphere();
  return g;
}

// Every type's shape, built once (the numbers never change).
const shapes = new Map();
function shapeOf(type) {
  if (!shapes.has(type)) {
    const B = builder();
    const G = builder();
    let info;
    if (type === 'bus') info = busShape(B, G, SIGN_UV);
    else if (BOXY[type]) info = boxyShape(type, B, G);
    else info = carShape(CARS[type] ? type : 'small', B, G);
    shapes.set(type, { B, G, info });
  }
  return shapes.get(type);
}

// The sizes of a type, for the rules and the spots: { L, W, H, wheelbase, cab, seat, door, look }.
export function vehicleSize(type) {
  return shapeOf(VEHICLE_TYPES.includes(type) ? type : 'small').info;
}
export function vehicleTriangles(type) {
  const s = shapeOf(type);
  return { body: s.B.tris, glass: s.G.tris };
}

export function createVehicles(kit, list, { sign = '' } = {}) {
  const group = new THREE.Group();
  group.name = 'city:vehicles';
  const types = VEHICLE_TYPES.filter((t) => list.some((v) => (VEHICLE_TYPES.includes(v.type) ? v.type : 'small') === t));
  // Plates: each different text once.
  const plateTexts = [];
  const plateOf = (p) => {
    const text = String(p ?? '');
    let i = plateTexts.indexOf(text);
    if (i < 0 && plateTexts.length < PLATE_COLS * PLATE_ROWS) i = plateTexts.push(text) - 1;
    return Math.max(0, i);
  };
  const items = list.map((v, i) => {
    const type = VEHICLE_TYPES.includes(v.type) ? v.type : 'small';
    return { i, type, local: 0, plate: plateOf(v.plate), v, last: null };
  });
  const tex = atlasTexture(plateTexts, sign);
  if (kit && kit.keepTex) kit.keepTex(tex);
  const bodyMat = bodyMaterial(tex);
  const meshes = {};
  const byType = {};
  const attrs = (n) => ({ drive: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), state: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), move: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4) });
  const color = new THREE.Color();
  for (const type of types) {
    const mine = items.filter((it) => it.type === type);
    mine.forEach((it, k) => {
      it.local = k;
    });
    const geo = toGeometry(shapeOf(type).B);
    const a = attrs(mine.length);
    for (const [k, attr] of Object.entries({ iDrive: a.drive, iState: a.state, iMove: a.move })) {
      attr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(k, attr);
    }
    const mesh = new THREE.InstancedMesh(geo, bodyMat, mine.length);
    mesh.name = `vehicles:${type}`;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const it of mine) mesh.setColorAt(it.local, color.set(it.v.colour || '#c9cdcd'));
    group.add(mesh);
    meshes[type] = mesh;
    byType[type] = { mesh, a, dirty: [Infinity, -1] };
  }
  // All the glass in one mesh: each instance shows only its own type's.
  const GB = builder();
  types.forEach((type, ti) => {
    const g = shapeOf(type).G;
    const start = GB.aux.length;
    for (const k of ['pos', 'nor', 'col', 'aux', 'piv', 'uv']) GB[k].push(...g[k]);
    for (let i = start; i < GB.aux.length; i += 4) GB.aux[i] = ti;
  });
  const glassGeo = toGeometry(GB, true);
  const ga = attrs(items.length);
  for (const [k, attr] of Object.entries({ iDrive: ga.drive, iState: ga.state, iMove: ga.move })) {
    attr.setUsage(THREE.DynamicDrawUsage);
    glassGeo.setAttribute(k, attr);
  }
  const glass = new THREE.InstancedMesh(glassGeo, glassMaterial(), Math.max(1, items.length));
  glass.count = items.length;
  glass.name = 'vehicles:glass';
  glass.frustumCulled = false;
  glass.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  glass.renderOrder = 2;
  for (const it of items) {
    glass.setColorAt(it.i, color.set(it.v.glass || '#2b3a42'));
    ga.move.array[it.i * 4 + 3] = types.indexOf(it.type);
  }
  group.add(glass);
  meshes.glass = glass;
  // The shadows and, at night, the light on the road ahead.
  const shadow = new THREE.InstancedMesh(shadowGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), Math.max(1, items.length));
  shadow.count = items.length;
  shadow.name = 'vehicles:shadow';
  shadow.frustumCulled = false;
  shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(shadow);
  meshes.shadow = shadow;
  const pools = new THREE.InstancedMesh(poolGeometry(), new THREE.MeshBasicMaterial({ color: '#fff1c4', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), Math.max(1, items.length));
  pools.count = items.length;
  pools.name = 'vehicles:pools';
  pools.frustumCulled = false;
  pools.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(pools);
  meshes.pools = pools;
  const shared = { glass: [Infinity, -1] };

  // --- Writing one vehicle ---
  const M = new THREE.Matrix4();
  const T = new THREE.Matrix4();
  const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);
  const SCALE = new THREE.Vector3();
  const FIELDS = ['x', 'z', 'yaw', 'steer', 'roll', 'brake', 'indicate', 'night', 'door', 'window', 'shown', 'driver'];
  for (const it of items) {
    it.last = new Float64Array(FIELDS.length).fill(NaN);
    it.s = { x: 0, z: 0, yaw: 0, steer: 0, roll: 0, brake: 0, indicate: 0, night: 0, door: 0, window: 0, shown: 1, driver: it.v.driver ? 1 : 0 };
  }
  const num = (v, d) => (typeof v === 'boolean' ? (v ? 1 : 0) : Number.isFinite(v) ? v : d);
  const grow = (d, i) => {
    if (i < d[0]) d[0] = i;
    if (i > d[1]) d[1] = i;
  };
  function set(i, s = {}) {
    const it = items[i];
    if (!it) return;
    const st = it.s;
    for (let f = 0; f < FIELDS.length; f++) {
      const k = FIELDS[f];
      if (k in s) st[k] = num(s[k], st[k]);
    }
    let same = true;
    for (let f = 0; f < FIELDS.length; f++) if (it.last[f] !== st[FIELDS[f]]) same = false;
    if (same) return;
    for (let f = 0; f < FIELDS.length; f++) it.last[f] = st[FIELDS[f]];
    const info = shapeOf(it.type).info;
    const bt = byType[it.type];
    if (st.shown) M.makeRotationY(st.yaw).setPosition(st.x, 0, st.z);
    else M.copy(ZERO_M);
    bt.mesh.setMatrixAt(it.local, M);
    glass.setMatrixAt(i, M);
    // The shadow, a little bigger than the body.
    if (st.shown) T.makeRotationY(st.yaw).scale(SCALE.set(info.W * 1.05, 1, info.L * 1.02)).setPosition(st.x, 0.025, st.z);
    shadow.setMatrixAt(i, st.shown ? T : ZERO_M);
    if (st.shown && st.night && st.driver) {
      T.makeRotationY(st.yaw);
      const fx = Math.sin(st.yaw) * (info.L / 2 + 3.9);
      const fz = Math.cos(st.yaw) * (info.L / 2 + 3.9);
      T.scale(SCALE.set(info.W * 3, 1, 7)).setPosition(st.x + fx, 0.035, st.z + fz);
      pools.setMatrixAt(i, T);
    } else pools.setMatrixAt(i, ZERO_M);
    const pitch = Math.max(-0.04, Math.min(0.04, st.brake * 0.022));
    for (const [a, k] of [[bt.a, it.local], [ga, i]]) {
      const d = a.drive.array;
      d[k * 4] = st.roll;
      d[k * 4 + 1] = Math.max(-0.6, Math.min(0.6, st.steer));
      d[k * 4 + 2] = pitch;
      const e = a.state.array;
      e[k * 4] = st.night ? 1 : 0;
      e[k * 4 + 1] = st.brake;
      e[k * 4 + 2] = st.indicate;
      e[k * 4 + 3] = it.plate;
      const m = a.move.array;
      m[k * 4] = st.door;
      m[k * 4 + 1] = st.window;
      m[k * 4 + 2] = st.driver ? 1 : 0;
      if (a !== ga) m[k * 4 + 3] = it.v.dent ? 1 : 0;
    }
    grow(bt.dirty, it.local);
    grow(shared.glass, i);
  }
  const mark = (attr, d, size) => {
    attr.clearUpdateRanges?.();
    attr.addUpdateRange?.(d[0] * size, (d[1] - d[0] + 1) * size);
    attr.needsUpdate = true;
  };
  function commit(time = 0) {
    bodyMat.userData.blink.value = Math.floor(time * 2.6) % 2 === 0 ? 1 : 0;
    for (const type of types) {
      const bt = byType[type];
      const d = bt.dirty;
      if (d[1] < 0) continue;
      mark(bt.mesh.instanceMatrix, d, 16);
      mark(bt.a.drive, d, 4);
      mark(bt.a.state, d, 4);
      mark(bt.a.move, d, 4);
      d[0] = Infinity;
      d[1] = -1;
    }
    const d = shared.glass;
    if (d[1] >= 0) {
      for (const m of [glass, shadow, pools]) mark(m.instanceMatrix, d, 16);
      mark(ga.drive, d, 4);
      mark(ga.state, d, 4);
      mark(ga.move, d, 4);
      d[0] = Infinity;
      d[1] = -1;
    }
  }
  // Start: everything where the list says, hidden until placed.
  for (const it of items) set(it.i, { shown: 0, driver: it.v.driver ? 1 : 0 });
  commit(0);
  for (const type of types) if (meshes[type].instanceColor) meshes[type].instanceColor.needsUpdate = true;
  if (glass.instanceColor) glass.instanceColor.needsUpdate = true;
  return { group, meshes, set, commit, size: (type) => vehicleSize(type), count: items.length };
}
