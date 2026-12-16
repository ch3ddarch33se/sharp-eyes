import * as THREE from 'three';
import { makeCanvas, toTexture, FONT, fitFont } from '../props/cityKit.js';
import { ROADS, ROAD_NAMES, HALF, PAVE, EDGE_OF, BUS_STOPS, WALL_LINE, WALL_HEIGHT, junctions } from './townPlan.js';

// The streets of the bigger city, all made from the list of roads in townPlan.js: asphalt, kerbs with
// rounded corners, a pavement on both sides of everything, crossings, lampposts, street names, bus
// stops, the wall round the city; and from the same numbers, where people walk (a net of footpaths)
// and where they cross. Nothing here is drawn by hand, so a road added to the plan is a whole street.
//
//   segments()            the stretches between junctions: [{ road, axis, c, s0, s1, from, to, id }]
//   crossings()           every zebra: [{ id, x, z, axis, rect }], axis: the way you walk over it
//   streetNet()           { nodes: { id: { x, z } }, edges: [[a, b]], cross: Set of 'a|b' }
//   buildStreets(kit, T)  -> { parts, walk }       the new roads (the old ones are in ../props/city.js)

export const CORNER = 1.5; // radius of a kerb at a corner
export const PATH = 3.95; // where people walk: this far from the middle of the road
const LAMP = 3.35; // where the lampposts stand
const LAMP_EVERY = 15;

const J = junctions();
const at = (x, z) => J.find((j) => Math.abs(j.x - x) < 0.5 && Math.abs(j.z - z) < 0.5) || null;

// The stretches between junctions, from the lower number to the higher one.
export function segments(roads = ROADS) {
  const out = [];
  for (const r of roads) {
    const lo = Math.min(r.a, r.b);
    const hi = Math.max(r.a, r.b);
    const cuts = J.filter((j) => (r.axis === 'x' ? Math.abs(j.z - r.c) < 0.5 : Math.abs(j.x - r.c) < 0.5))
      .map((j) => (r.axis === 'x' ? j.x : j.z))
      .filter((v) => v >= lo - 0.5 && v <= hi + 0.5);
    const marks = [...new Set([lo, hi, ...cuts])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < marks.length; i++) {
      const [s0, s1] = [marks[i], marks[i + 1]];
      if (s1 - s0 < 1) continue;
      const from = r.axis === 'x' ? at(s0, r.c) : at(r.c, s0);
      const to = r.axis === 'x' ? at(s1, r.c) : at(r.c, s1);
      const oldAvenue = (r.id === 'west' || r.id === 'east') && s0 > -74 && s1 < -26;
      out.push({ id: `${r.id}:${i}`, road: r.id, axis: r.axis, c: r.c, s0, s1, from, to, old: !!r.old || oldAvenue });
    }
  }
  return out;
}

// The arms of a junction: where the road goes on from it, and the way to walk over that arm.
const ARMS = { n: { x: 0, z: -1, walk: 'x' }, s: { x: 0, z: 1, walk: 'x' }, e: { x: 1, z: 0, walk: 'z' }, w: { x: -1, z: 0, walk: 'z' } };
const ZEBRA = { near: 3.35, far: 5.35 }; // from the middle of the junction, along the arm

export function crossings() {
  const out = [];
  J.forEach((j, i) => {
    for (const [arm, A] of Object.entries(ARMS)) {
      if (!j.arms[arm]) continue;
      const mid = (ZEBRA.near + ZEBRA.far) / 2;
      const half = (ZEBRA.far - ZEBRA.near) / 2;
      const x = j.x + A.x * mid;
      const z = j.z + A.z * mid;
      const rect = A.walk === 'z'
        ? { minX: x - half, maxX: x + half, minZ: z - HALF, maxZ: z + HALF }
        : { minX: x - HALF, maxX: x + HALF, minZ: z - half, maxZ: z + half };
      out.push({ id: `j${i}${arm}`, j: i, arm, x, z, axis: A.walk, rect });
    }
  });
  return out;
}

// --- Where people walk --------------------------------------------------------------------------------

const CORNERS = { ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] };
// Between which two corners you walk when you cross an arm (or pass where an arm is missing).
const ACROSS = { n: ['nw', 'ne'], s: ['sw', 'se'], e: ['ne', 'se'], w: ['nw', 'sw'] };

export function streetNet({ every = 14 } = {}) {
  const nodes = {};
  const edges = [];
  const cross = new Set();
  J.forEach((j, i) => {
    for (const [k, [sx, sz]] of Object.entries(CORNERS)) nodes[`j${i}${k}`] = { x: j.x + sx * PATH, z: j.z + sz * PATH };
    for (const [arm, [a, b]] of Object.entries(ACROSS)) {
      const e = [`j${i}${a}`, `j${i}${b}`];
      edges.push(e);
      if (j.arms[arm]) cross.add(e.join('|'));
    }
  });
  for (const s of segments()) {
    if (s.old) continue; // the middle has a net of its own (../props/cityRoutes.js)
    for (const side of [-1, 1]) {
      const end = (j, dir) => {
        if (!j) return null;
        const i = J.indexOf(j);
        if (s.axis === 'x') return `j${i}${side < 0 ? 'n' : 's'}${dir > 0 ? 'e' : 'w'}`;
        return `j${i}${dir > 0 ? 's' : 'n'}${side < 0 ? 'w' : 'e'}`;
      };
      const first = end(s.from, 1);
      const last = end(s.to, -1);
      const a = s.from ? s.s0 + PATH : s.s0 + 1.5;
      const b = s.to ? s.s1 - PATH : s.s1 - 1.5;
      const n = Math.max(1, Math.round((b - a) / every));
      let prev = first;
      for (let k = first ? 1 : 0; k <= n; k++) {
        const v = a + ((b - a) * k) / n;
        const isLast = k === n && last;
        const id = isLast ? last : `s:${s.id}:${side < 0 ? 'a' : 'b'}${k}`;
        if (!isLast) nodes[id] = s.axis === 'x' ? { x: v, z: s.c + side * PATH } : { x: s.c + side * PATH, z: v };
        if (prev) edges.push([prev, id]);
        prev = id;
      }
    }
  }
  return { nodes, edges, cross };
}

// --- Drawing -------------------------------------------------------------------------------------------

// A quarter turn of kerb: asphalt rounded into the corner of two pavements, and the kerb round it.
// (jx, jz) is the middle of the junction, (sx, sz) which of its four corners.
export function roundCorner(P, jx, jz, sx, sz, R = CORNER) {
  const n = 6;
  const ox = jx + sx * (HALF + R);
  const oz = jz + sz * (HALF + R);
  const pos = [];
  const pt = (k, r = R) => {
    const a = (k / n) * (Math.PI / 2);
    return [ox - sx * Math.sin(a) * r, oz - sz * Math.cos(a) * r];
  };
  const y = 0.0075;
  const c = [jx + sx * HALF, jz + sz * HALF];
  for (let k = 0; k < n; k++) {
    const p = pt(k);
    const q = pt(k + 1);
    // Facing up, whichever corner it is.
    const tri = sx * sz > 0 ? [c, q, p] : [c, p, q];
    for (const [x, z] of tri) pos.push(x, y, z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex([...Array(pos.length / 3).keys()]);
  g.computeVertexNormals();
  P.push('asphalt', g);
  const r = R + 0.1;
  const len = ((Math.PI / 2) * r) / n + 0.03;
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * (Math.PI / 2);
    const x = ox - sx * Math.sin(a) * r;
    const z = oz - sz * Math.cos(a) * r;
    P.push('kerb', new THREE.BoxGeometry(len, 0.1, 0.2).rotateY(sx * sz > 0 ? a : -a).translate(x, 0.05, z));
  }
  // And straight on from the end of the curve to where the road's own kerb begins.
  const rest = PAVE - R;
  if (rest > 0.02) {
    const mid = HALF + R + rest / 2;
    P.box('kerb', rest, 0.1, 0.2, jx + sx * mid, 0.05, jz + sz * (HALF - 0.1));
    P.box('kerb', 0.2, 0.1, rest, jx + sx * (HALF - 0.1), 0.05, jz + sz * mid);
  }
}

// One picture with every street name on it, and a little plate cut from it for each corner.
const PLATE = { w: 1.16, h: 0.2 };
function namePlates(names) {
  const rows = names.length;
  const [c, g] = makeCanvas(512, Math.max(64, rows * 88));
  const rh = c.height / rows;
  names.forEach((name, i) => {
    g.fillStyle = '#f4f3ee';
    g.fillRect(0, i * rh, c.width, rh);
    g.strokeStyle = '#33506a';
    g.lineWidth = 5;
    g.strokeRect(7, i * rh + 7, c.width - 14, rh - 14);
    fitFont(g, name.toUpperCase(), Math.floor(rh * 0.5), c.width * 0.84);
    g.fillStyle = '#23384b';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name.toUpperCase(), c.width / 2, (i + 0.52) * rh);
  });
  const geo = (i, rotY, x, y, z) => {
    const p = new THREE.PlaneGeometry(PLATE.w, PLATE.h);
    const uv = p.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + (1 - uv.getY(k))) / rows);
    return p.rotateY(rotY).translate(x, y, z);
  };
  return { texture: toTexture(c), geo };
}

// Streets are drawn in pieces of about eighty metres square: few enough to be cheap, small enough
// that what is behind you is left out.
const COLS = [-71, 0, 64];
const ROWS = [20, -50, -116];
const regionOf = (x, z) => `${COLS.filter((c) => x > c).length}${ROWS.filter((r) => z < r).length}`;

export function buildStreets(kit, T, { stops = BUS_STOPS } = {}) {
  const anchors = {}; // bus:<stop>: where its pole stands
  const parts = [];
  const regions = new Map();
  const region = (x, z) => {
    const id = regionOf(x, z);
    if (!regions.has(id)) {
      regions.set(id, kit.part(`streets${id}`));
      parts.push(regions.get(id));
    }
    return regions.get(id);
  };
  const list = segments().filter((s) => !s.old);
  const names = Object.keys(ROAD_NAMES);
  const plates = namePlates(names.map((id) => ROAD_NAMES[id]));
  kit.mat('streetNames', '#ffffff', { map: kit.keepTex(plates.texture) });

  // --- The stretches between junctions ---
  for (const s of list) {
    const P = s.axis === 'x' ? region((s.s0 + s.s1) / 2, s.c) : region(s.c, (s.s0 + s.s1) / 2);
    const a = s.from ? s.s0 + EDGE_OF : s.s0;
    const b = s.to ? s.s1 - EDGE_OF : s.s1;
    const X = s.axis === 'x';
    const flat = (key, s0, s1, t0, t1, y) => (X ? P.flat(key, s0, s1, s.c + t0, s.c + t1, y) : P.flat(key, s.c + t0, s.c + t1, s0, s1, y));
    flat('asphalt', a, b, -HALF, HALF, 0.006);
    // The middle line, even dashes; and the line where cars wait for the crossing.
    const n = Math.max(1, Math.floor((b - a - 3) / 5));
    const off = (b - a - (n * 5 - 2.8)) / 2;
    for (let i = 0; i < n; i++) flat('paint', a + off + i * 5, a + off + i * 5 + 2.2, -0.06, 0.06, 0.009);
    if (s.to) flat('paint', b - 0.75, b - 0.45, X ? 0.15 : -HALF + 0.25, X ? HALF - 0.25 : -0.15, 0.009);
    if (s.from) flat('paint', a + 0.45, a + 0.75, X ? -HALF + 0.25 : 0.15, X ? -0.15 : HALF - 0.25, 0.009);
    for (const side of [-1, 1]) {
      if (X) P.paving(a, b, s.c + side * HALF, s.c + side * EDGE_OF);
      else P.paving(s.c + side * HALF, s.c + side * EDGE_OF, a, b);
      const len = b - a;
      const c = (a + b) / 2;
      if (X) P.box('kerb', len, 0.1, 0.2, c, 0.05, s.c + side * (HALF - 0.1));
      else P.box('kerb', 0.2, 0.1, len, s.c + side * (HALF - 0.1), 0.05, c);
      // Lampposts, on alternate sides, their arms over the road.
      const k = Math.max(1, Math.round((b - a) / LAMP_EVERY));
      for (let i = 0; i < k; i++) {
        if ((i + (side > 0 ? 1 : 0)) % 2) continue;
        const v = a + ((b - a) * (i + 0.5)) / k;
        const x = X ? v : s.c + side * LAMP;
        const z = X ? s.c + side * LAMP : v;
        if (stops.some((q) => Math.hypot(q.x - x, q.z - z) < 3.2)) continue;
        P.lamp(x, z, X ? (side < 0 ? Math.PI : 0) : side < 0 ? -Math.PI / 2 : Math.PI / 2);
      }
      // Drains by the kerb.
      for (let v = a + 7 + (side > 0 ? 5 : 0); v < b - 3; v += 22) {
        if (X) T.drain(P, v, s.c + side * (HALF - 0.38));
        else T.drain(P, s.c + side * (HALF - 0.36), v, { w: 0.32, d: 0.5 });
      }
    }
    // A road that just stops: the pavement goes round its end.
    if (s.road === 'farEast' && !s.from) {
      P.paving(s.c - EDGE_OF, s.c + EDGE_OF, s.s0, s.s0 - 6.5);
      P.box('kerb', HALF * 2, 0.1, 0.2, s.c, 0.05, s.s0 + 0.1);
      P.walk(s.c - EDGE_OF + 0.45, s.c + EDGE_OF - 0.45, s.s0 + 1, s.s0 - 6.05);
    }
  }

  // --- Junctions ---
  J.forEach((j, i) => {
    const old = j.roads.some((r) => r === 'south' || r === 'north');
    const { x, z } = j;
    const P = region(x, z);
    if (!old) {
      P.flat('asphalt', x - HALF, x + HALF, z - HALF, z + HALF, 0.006);
      for (const [arm, A] of Object.entries(ARMS)) {
        const [x0, x1, z0, z1] = A.walk === 'x'
          ? [x - HALF, x + HALF, z + A.z * HALF, z + A.z * EDGE_OF]
          : [x + A.x * HALF, x + A.x * EDGE_OF, z - HALF, z + HALF];
        if (j.arms[arm]) P.flat('asphalt', x0, x1, z0, z1, 0.006);
        else {
          P.paving(x0, x1, z0, z1);
          if (A.walk === 'x') P.box('kerb', HALF * 2 + PAVE * 2, 0.1, 0.2, x, 0.05, z + A.z * (HALF - 0.1));
          else P.box('kerb', 0.2, 0.1, HALF * 2 + PAVE * 2, x + A.x * (HALF - 0.1), 0.05, z);
        }
      }
      for (const [k, [sx, sz]] of Object.entries(CORNERS)) {
        P.paving(x + sx * HALF, x + sx * EDGE_OF, z + sz * HALF, z + sz * EDGE_OF);
        if (j.arms[k[0]] && j.arms[k[1]]) roundCorner(P, x, z, sx, sz);
      }
    } else {
      // The old roads are drawn already, up to their own edges: only the new mouth is missing.
      const dir = j.roads.includes('south') ? 1 : -1;
      P.flat('asphalt', x - HALF, x + HALF, z + dir * HALF, z + dir * EDGE_OF, 0.0065);
      for (const sx of [-1, 1]) {
        P.paving(x + sx * HALF, x + sx * EDGE_OF, z + dir * HALF, z + dir * EDGE_OF, 0.0035);
        for (const sz of [-1, 1]) roundCorner(P, x, z, sx, sz);
      }
    }
    for (const c of crossings()) {
      if (c.j !== i) continue;
      if (old && c.arm !== (j.roads.includes('south') ? 's' : 'n')) continue; // the others are there
      const r = c.rect;
      // Bars along the way the traffic goes, side by side across the road.
      for (let k = 0; k < 6; k++) {
        const v = -HALF + 0.32 + k * 0.97;
        if (c.axis === 'z') P.flat('stripes', r.minX, r.maxX, c.z + v, c.z + v + 0.5, 0.0105);
        else P.flat('stripes', c.x + v, c.x + v + 0.5, r.minZ, r.maxZ, 0.0105);
      }
    }
    // The names of the two streets, on a post at one corner.
    const k = ['se', 'nw', 'ne', 'sw'][i % 4];
    const [sx, sz] = CORNERS[k];
    const px = x + sx * (HALF + 1.95);
    const pz = z + sz * (HALF + 1.95);
    const [rx, rz] = j.roads;
    P.push('metal', new THREE.CylinderGeometry(0.035, 0.035, 2.75, 8).translate(px, 1.375, pz));
    for (const back of [0, Math.PI]) {
      P.push('streetNames', plates.geo(names.indexOf(rx), back, px, 2.62, pz + (back ? -0.04 : 0.04)));
      P.push('streetNames', plates.geo(names.indexOf(rz), back + Math.PI / 2, px + (back ? -0.04 : 0.04), 2.36, pz));
    }
    P.solid(px - 0.05, px + 0.05, pz - 0.05, pz + 0.05);
  });

  // --- Bus stops: a shelter at the back of the pavement, a pole with the name ---
  for (const q of stops) {
    const S = region(q.x, q.z);
    if (q.old) {
      busPole(S, q, q.x, q.z - 0.5, true);
      continue;
    }
    const s = list.find((t) => (t.axis === 'x' ? Math.abs(q.z - t.c) < EDGE_OF && q.x > t.s0 && q.x < t.s1 : Math.abs(q.x - t.c) < EDGE_OF && q.z > t.s0 && q.z < t.s1));
    if (!s) continue;
    const X = s.axis === 'x';
    const side = Math.sign(X ? q.z - s.c : q.x - s.c);
    const rotY = X ? (side > 0 ? Math.PI : 0) : side > 0 ? -Math.PI / 2 : Math.PI / 2; // the open side looks at the road
    const back = EDGE_OF - 0.02;
    const m = X ? kit.frame(q.x, s.c + side * (back - 1.1), rotY) : kit.frame(s.c + side * (back - 1.1), q.z, rotY);
    T.shelter(S, m, { w: 2.6, d: 1.1 });
    // The pole, by the kerb, a little further on.
    const along = 2.1;
    const pole = X ? [q.x + along, s.c + side * (HALF + 0.35)] : [s.c + side * (HALF + 0.35), q.z + along];
    busPole(S, q, pole[0], pole[1], X);
  }
  // With the name of the stop on both sides, for somebody coming along the pavement.
  function busPole(S, q, x, z, X) {
    S.push('metal', new THREE.CylinderGeometry(0.035, 0.035, 2.6, 8).translate(x, 1.3, z));
    S.solid(x - 0.05, x + 0.05, z - 0.05, z + 0.05);
    const face = X ? Math.PI / 2 : 0;
    for (const f of [0, Math.PI]) {
      const tex = T.text(['BUS', q.name.toUpperCase()], { w: 256, h: 160, bg: '#f4f3ee', fg: '#23384b' });
      const dx = X ? (f ? -0.04 : 0.04) : 0; // clear of the pole
      const dz = X ? 0 : f ? -0.04 : 0.04;
      S.sign(tex, 0.52, 0.32, x + dx, 2.38, z + dz, face + f);
    }
    anchors[`bus:${q.id}`] = new THREE.Vector3(x, 0, z);
  }

  // --- Where the player may walk: every road with its pavements ---
  const W = kit.part('streetWalk');
  parts.push(W);
  const w = EDGE_OF - 0.45;
  for (const s of list) {
    const a = s.s0 - (s.from ? w : 0);
    const b = s.s1 + (s.to ? w : 0);
    if (s.axis === 'x') W.walk(a, b, s.c - w, s.c + w);
    else W.walk(s.c - w, s.c + w, a, b);
  }
  for (const P of parts) P.finish();
  return { parts, anchors };
}

// --- The edge of everything -------------------------------------------------------------------------------

// The ground, and the wall round the city: concrete panels, seams, lifting loops; inside, a strip of
// weeds. `gap`: [z0, z1] on the line x = 66 where the old wall (with its gap) is built by eastSide.js.
export function buildEdge(kit, T, { gap = [-41, -178] } = {}) {
  const parts = [];
  const G = kit.part('ground');
  parts.push(G);
  G.flat('ground', -260, 260, 210, -330, 0);
  G.finish();
  kit.mat('panelB', '#a8a7a2');
  for (let i = 0; i + 1 < WALL_LINE.length; i++) {
    const [ax, az] = WALL_LINE[i];
    const [bx, bz] = WALL_LINE[i + 1];
    const X = Math.abs(bx - ax) > Math.abs(bz - az);
    const len = Math.abs(X ? bx - ax : bz - az);
    const dir = Math.sign(X ? bx - ax : bz - az);
    // Cut into parts of at most 60 m, so that what is behind you is not drawn.
    const cuts = Math.max(1, Math.ceil(len / 60));
    for (let c = 0; c < cuts; c++) {
      const W = kit.part(`cityWall:${i}:${c}`);
      let any = false;
      const from = (len * c) / cuts;
      const to = (len * (c + 1)) / cuts;
      const n = Math.max(1, Math.round((to - from) / 4));
      const pw = (to - from) / n;
      for (let k = 0; k < n; k++) {
        const mid = from + pw * (k + 0.5);
        const v = (X ? ax : az) + dir * mid;
        if (!X && ax === 66 && v < gap[0] && v > gap[1]) continue;
        // The wall stands just outside the line.
        const out = 0.2;
        const [x, z] = X ? [v, az - out] : [ax + (ax > 0 ? out : -out), v];
        const key = (k + i) % 3 === 1 ? 'panelB' : 'concrete';
        if (X) W.box(key, pw - 0.05, WALL_HEIGHT, 0.4, x, WALL_HEIGHT / 2, z);
        else W.box(key, 0.4, WALL_HEIGHT, pw - 0.05, x, WALL_HEIGHT / 2, z);
        if (X) W.box('darkConcrete', 0.06, WALL_HEIGHT, 0.34, v + (dir * pw) / 2, WALL_HEIGHT / 2, z);
        else W.box('darkConcrete', 0.34, WALL_HEIGHT, 0.06, x, WALL_HEIGHT / 2, v + (dir * pw) / 2);
        any = true;
      }
      if (!any) continue;
      W.finish();
      parts.push(W);
    }
  }
  return { parts };
}
