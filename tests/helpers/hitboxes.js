// A check that what blocks the player is what the player can see. Works on any set of built
// parts (the whole city, or one district), in Node, with no screen.
//
// Every triangle of the still scenery is put on a grid over the ground (5 cm cells). A cell is
// "drawn" when something visible stands over it between knee and head height (y 0.2 to 1.7),
// or when it is inside something closed (under a roof, with walls all round it, like the inside
// of a building). Then three kinds of fault are looked for:
//
//   phantom   part of a collider with nothing drawn within 8 cm of it: you bump into air.
//   ghost     something drawn, on ground you may walk on (20 cm or more inside its edge),
//             with no collider: you walk through it.
//   wall      the edge of the walkable ground with nothing drawn within 60 cm beyond it:
//             you stop at nothing.
//
// Each comes as { x, z (the middle), w, d (size in metres), area (m2), near (what is drawn
// nearest, by mesh name) }. Phantoms also carry the collider and the rectangle that would fit.

import * as THREE from 'three';

export const CELL = 0.05;
const LOW = 0.2;
const HIGH = 1.7;
const PHANTOM_ROOM = 0.08; // a collider may stick out this far past what is drawn
const GHOST_INSET = 0.2; // ghosts this close to the edge of the walkable ground do not count
const WALL_LOOK = 0.6; // something drawn this close beyond the edge explains the edge
const GHOST_SLACK = 0.06; // a collider this close to a drawn cell covers it
const TOUCH = 0.035; // a face this close under the top of a box is something set into it
const PLAYER = 0.3; // the player's radius
const LOOSE = 0.05; // a collider may reach this far past the outline of what it stands for

// Meshes that are meant to be walked through, are not there, or are too small to bump into.
// Matched against the mesh's name (merged meshes are named "<part>:<material>").
export const WALK_THROUGH = [
  /:void$/, // the dark lining of doorways and recesses: inside the building's own collider
  /^lowDown:/, // litter, chalk and what people leave on the ground
  /^lowBlink$/, // a small light on the ground
  /lampSign$/, // the signs on the lampposts hang at 2.3 m
  /^scannerLight$/, // a light on the wall
  /^yardBall$/, // the ball in the schoolyard: rolls
  /:stripes$/, /:paint$/, /:asphalt$/, /:paving$/, /:kerb$/, /:ground$/, // the ground
  /^phoneLight$/, // the light on top of the telephone box
];

// Things smaller than this (their widest side, in metres) are not ghosts: a pole you could
// squeeze past, a bottle, a sign on a wall.
const SMALL = 0.12;

const rectArea = (r) => (r.maxX - r.minX) * (r.maxZ - r.minZ);
export const blockedArea = (rects) => rects.reduce((s, r) => s + rectArea(r), 0);

// --- Triangles to cells ------------------------------------------------------------------------

// Cut a polygon [[x,y,z],...] to y >= lo (keep = 1) or y <= hi (keep = -1).
function clipY(poly, lim, keep) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ia = (a[1] - lim) * keep >= 0;
    const ib = (b[1] - lim) * keep >= 0;
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (lim - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * t, lim, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}

// Cut a flat polygon [[x,z],...] to coordinate k >= lim (keep = 1) or <= lim (keep = -1).
function clip2(poly, k, lim, keep) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ia = (a[k] - lim) * keep >= 0;
    const ib = (b[k] - lim) * keep >= 0;
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (lim - a[k]) / (b[k] - a[k]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function createGrid(bounds) {
  const x0 = Math.floor(bounds.minX / CELL) * CELL;
  const z0 = Math.floor(bounds.minZ / CELL) * CELL;
  const nx = Math.ceil((bounds.maxX - x0) / CELL) + 1;
  const nz = Math.ceil((bounds.maxZ - z0) / CELL) + 1;
  const ix = (x) => Math.floor((x - x0) / CELL);
  const iz = (z) => Math.floor((z - z0) / CELL);
  const cx = (i) => x0 + (i + 0.5) * CELL;
  const cz = (j) => z0 + (j + 0.5) * CELL;
  return { x0, z0, nx, nz, ix, iz, cx, cz, n: nx * nz };
}

// Mark every cell the polygon's shadow on the ground touches: cells whose middle is inside,
// and every cell an edge passes through (so that a wall seen edge-on still counts).
function rasterize(G, poly, mark) {
  if (poly.length < 3) return;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of poly) {
    minZ = Math.min(minZ, p[2]);
    maxZ = Math.max(maxZ, p[2]);
  }
  const j0 = Math.max(0, G.iz(minZ));
  const j1 = Math.min(G.nz - 1, G.iz(maxZ));
  // Fill: the shadow of a flat polygon is convex.
  for (let j = j0; j <= j1; j++) {
    const z = G.cz(j);
    let lo = Infinity;
    let hi = -Infinity;
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k];
      const b = poly[(k + 1) % poly.length];
      if ((a[2] <= z && b[2] >= z) || (a[2] >= z && b[2] <= z)) {
        if (a[2] === b[2]) {
          lo = Math.min(lo, a[0], b[0]);
          hi = Math.max(hi, a[0], b[0]);
        } else {
          const x = a[0] + ((z - a[2]) / (b[2] - a[2])) * (b[0] - a[0]);
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
        }
      }
    }
    if (lo > hi) continue;
    const i0 = Math.max(0, Math.ceil((lo - G.x0) / CELL - 0.5));
    const i1 = Math.min(G.nx - 1, Math.floor((hi - G.x0) / CELL - 0.5));
    for (let i = i0; i <= i1; i++) mark(j * G.nx + i);
  }
  // Edges.
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k];
    const b = poly[(k + 1) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const steps = Math.max(1, Math.ceil(len / (CELL * 0.5)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const i = G.ix(a[0] + (b[0] - a[0]) * t);
      const j = G.iz(a[2] + (b[2] - a[2]) * t);
      if (i >= 0 && j >= 0 && i < G.nx && j < G.nz) mark(j * G.nx + i);
    }
  }
}

// Every visible mesh under the given objects, with its triangles in world space.
function* meshesOf(roots, skip) {
  for (const root of roots) {
    root.updateMatrixWorld(true);
    const stack = [root];
    while (stack.length) {
      const o = stack.pop();
      if (!o.visible) continue;
      for (const c of o.children) stack.push(c);
      if (!o.isMesh) continue;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && (m.visible === false || (m.transparent && m.opacity < 0.05))) continue;
      if (skip.some((re) => re.test(o.name || ''))) continue;
      yield o;
    }
  }
}

function eachTriangle(mesh, fn) {
  const g = mesh.geometry;
  const pos = g.attributes.position;
  if (!pos) return;
  const idx = g.index;
  const n = idx ? idx.count : pos.count;
  const mats = [];
  if (mesh.isInstancedMesh) {
    const im = new THREE.Matrix4();
    for (let k = 0; k < mesh.count; k++) {
      mesh.getMatrixAt(k, im);
      mats.push(new THREE.Matrix4().multiplyMatrices(mesh.matrixWorld, im));
    }
  } else mats.push(mesh.matrixWorld);
  const v = new THREE.Vector3();
  const tri = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const mw of mats) {
    for (let t = 0; t + 2 < n; t += 3) {
      for (let k = 0; k < 3; k++) {
        const vi = idx ? idx.getX(t + k) : t + k;
        v.fromBufferAttribute(pos, vi).applyMatrix4(mw);
        tri[k][0] = v.x;
        tri[k][1] = v.y;
        tri[k][2] = v.z;
      }
      fn(tri);
    }
  }
}

// --- The audit ---------------------------------------------------------------------------------

// roots: the still scenery (Object3Ds). walkable, colliders: rectangles. region (optional): only
// look inside this rectangle. skip: more mesh names to leave out.
export function auditHitboxes({ roots, walkable, colliders, region = null, skip = [], small = SMALL }) {
  // An open door's collider is kept far away from everything until it is shut: not there.
  const here = (r) => Math.abs(r.minX) < 1e4 && Math.abs(r.maxX) < 1e4 && Math.abs(r.minZ) < 1e4 && Math.abs(r.maxZ) < 1e4;
  walkable = walkable.filter(here);
  colliders = colliders.filter(here);
  const all = [...walkable, ...colliders];
  const touching = region ? colliders.filter((c) => c.maxX >= region.minX && c.minX <= region.maxX && c.maxZ >= region.minZ && c.minZ <= region.maxZ) : [];
  const b = region
    ? {
        // Every collider that reaches into the region is looked at whole.
        minX: Math.min(region.minX, ...touching.map((c) => c.minX)),
        maxX: Math.max(region.maxX, ...touching.map((c) => c.maxX)),
        minZ: Math.min(region.minZ, ...touching.map((c) => c.minZ)),
        maxZ: Math.max(region.maxZ, ...touching.map((c) => c.maxZ)),
      }
    : {
        minX: Math.min(...all.map((r) => r.minX)),
        maxX: Math.max(...all.map((r) => r.maxX)),
        minZ: Math.min(...all.map((r) => r.minZ)),
        maxZ: Math.max(...all.map((r) => r.maxZ)),
      };
  const G = createGrid({ minX: b.minX - 1, maxX: b.maxX + 1, minZ: b.minZ - 1, maxZ: b.maxZ + 1 });
  const occ = new Uint8Array(G.n); // drawn between LOW and HIGH
  const up = new Uint8Array(G.n); // the lowest thing overhead (above HIGH): 1 faces up, 2 down
  const upAt = new Float32Array(G.n).fill(Infinity);
  let upY = 0;
  let upFace = 0;
  const who = new Int32Array(G.n).fill(-1);
  const names = [];
  const slabs = []; // every drawn polygon between LOW and HIGH, flattened to the ground

  const skipAll = [...WALK_THROUGH, ...skip];
  for (const mesh of meshesOf(roots, skipAll)) {
    const id = names.push(mesh.name || mesh.parent?.name || '?') - 1;
    const markOcc = (c) => {
      occ[c] = 1;
      who[c] = id;
    };
    const markUp = (c) => {
      // Something resting on a box's top (its trim, say) does not make the box hollow.
      if (upY < upAt[c] - TOUCH) {
        upAt[c] = upY;
        up[c] = upFace;
      } else if (upFace === 1 && upY < upAt[c] + TOUCH) up[c] = 1;
    };
    eachTriangle(mesh, (tri) => {
      const ys = [tri[0][1], tri[1][1], tri[2][1]];
      const top = Math.max(...ys);
      const bottom = Math.min(...ys);
      // Quick reject: nowhere near the grid.
      const xs = [tri[0][0], tri[1][0], tri[2][0]];
      const zs = [tri[0][2], tri[1][2], tri[2][2]];
      if (Math.max(...xs) < G.x0 || Math.min(...xs) > G.x0 + G.nx * CELL) return;
      if (Math.max(...zs) < G.z0 || Math.min(...zs) > G.z0 + G.nz * CELL) return;
      if (top >= LOW && bottom <= HIGH) {
        const slab = clipY(clipY(tri.map((p) => [...p]), LOW, 1), HIGH, -1);
        rasterize(G, slab, markOcc);
        if (slab.length >= 3) {
          const flat = slab.map((q) => [q[0], q[2]]);
          slabs.push({ poly: flat, minX: Math.min(...flat.map((q) => q[0])), maxX: Math.max(...flat.map((q) => q[0])), minZ: Math.min(...flat.map((q) => q[1])), maxZ: Math.max(...flat.map((q) => q[1])) });
        }
      }
      if (top > HIGH) {
        // Overhead: keep the lowest surface over each cell and which way it faces. A roof seen
        // from inside a solid box faces up; a ceiling or an awning seen from under it faces down.
        const ux = tri[1][0] - tri[0][0], uy = tri[1][1] - tri[0][1], uz = tri[1][2] - tri[0][2];
        const vx = tri[2][0] - tri[0][0], vy = tri[2][1] - tri[0][1], vz = tri[2][2] - tri[0][2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz);
        if (len > 1e-12 && Math.abs(ny / len) > 0.2) {
          const over = clipY(tri.map((p) => [...p]), HIGH, 1);
          upY = Math.min(...over.map((p) => p[1]));
          upFace = ny > 0 ? 1 : 2;
          rasterize(G, over, markUp);
        }
      }
    });
  }

  // Inside something closed: under the top of something (a surface facing up), with walls in all
  // four directions before that top ends.
  const solid = new Uint8Array(occ);
  {
    const { nx, nz } = G;
    const enc = new Uint8Array(G.n).fill(15);
    const scan = (bit, outer, inner, cellOf) => {
      for (let a = 0; a < outer; a++) {
        let seen = false;
        for (let k = 0; k < inner; k++) {
          const c = cellOf(a, k);
          if (occ[c]) seen = true;
          else if (up[c] !== 1) seen = false;
          if (!seen) enc[c] &= ~bit;
        }
      }
    };
    scan(1, nz, nx, (j, i) => j * nx + i);
    scan(2, nz, nx, (j, i) => j * nx + (nx - 1 - i));
    scan(4, nx, nz, (i, j) => j * nx + i);
    scan(8, nx, nz, (i, j) => (nz - 1 - j) * nx + i);
    for (let c = 0; c < G.n; c++) if (!occ[c] && up[c] === 1 && enc[c] === 15) solid[c] = 1;
  }

  // Colliders and walkable ground on the same grid (by cell middles).
  const fill = (rects, arr, grow = 0) => {
    for (const r of rects) {
      const i0 = Math.max(0, Math.ceil((r.minX - grow - G.x0) / CELL - 0.5));
      const i1 = Math.min(G.nx - 1, Math.floor((r.maxX + grow - G.x0) / CELL - 0.5));
      const j0 = Math.max(0, Math.ceil((r.minZ - grow - G.z0) / CELL - 0.5));
      const j1 = Math.min(G.nz - 1, Math.floor((r.maxZ + grow - G.z0) / CELL - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) arr[j * G.nx + i] = 1;
    }
  };
  const walk = new Uint8Array(G.n);
  fill(walkable, walk);
  const covered = new Uint8Array(G.n);
  fill(colliders, covered, GHOST_SLACK);

  const inRegion = (i, j) => !region || (G.cx(i) >= region.minX && G.cx(i) <= region.maxX && G.cz(j) >= region.minZ && G.cz(j) <= region.maxZ);
  const near = (i, j, r) => {
    const counts = new Map();
    for (let dj = -r; dj <= r; dj++) {
      for (let di = -r; di <= r; di++) {
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= G.nx || jj >= G.nz) continue;
        const w = who[jj * G.nx + ii];
        if (w >= 0) counts.set(names[w], (counts.get(names[w]) || 0) + 1);
      }
    }
    return [...counts.entries()].sort((p, q) => q[1] - p[1])[0]?.[0] || 'nothing';
  };
  const R = (m) => Math.ceil(m / CELL - 1e-9);
  const anyWithin = (arr, i, j, r) => {
    for (let dj = -r; dj <= r; dj++) {
      for (let di = -r; di <= r; di++) {
        if (di * di + dj * dj > r * r + r) continue;
        const ii = i + di;
        const jj = j + dj;
        if (ii >= 0 && jj >= 0 && ii < G.nx && jj < G.nz && arr[jj * G.nx + ii]) return true;
      }
    }
    return false;
  };

  // Connected groups of flagged cells (4-neighbours) -> { x, z, w, d, area, cells, near }.
  // `flag` covers the grid, or only the window of nw x nh cells starting at cell (oi, oj).
  function groups(flag, minCells = 1, oi = 0, oj = 0, nw = G.nx, nh = G.nz) {
    const total = nw * nh;
    const seen = new Uint8Array(total);
    const out = [];
    const queue = new Int32Array(total);
    for (let c = 0; c < total; c++) {
      if (!flag[c] || seen[c]) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = c;
      seen[c] = 1;
      let i0 = Infinity;
      let i1 = -Infinity;
      let j0 = Infinity;
      let j1 = -Infinity;
      while (head < tail) {
        const k = queue[head++];
        const li = k % nw;
        const lj = (k - li) / nw;
        const i = li + oi;
        const j = lj + oj;
        i0 = Math.min(i0, i);
        i1 = Math.max(i1, i);
        j0 = Math.min(j0, j);
        j1 = Math.max(j1, j);
        for (const n of [k - 1, k + 1, k - nw, k + nw]) {
          if (n < 0 || n >= total || seen[n] || !flag[n]) continue;
          if ((n === k - 1 && li === 0) || (n === k + 1 && li === nw - 1)) continue;
          seen[n] = 1;
          queue[tail++] = n;
        }
      }
      if (tail < minCells) continue;
      const minX = G.x0 + i0 * CELL;
      const maxX = G.x0 + (i1 + 1) * CELL;
      const minZ = G.z0 + j0 * CELL;
      const maxZ = G.z0 + (j1 + 1) * CELL;
      out.push({
        x: +((minX + maxX) / 2).toFixed(2),
        z: +((minZ + maxZ) / 2).toFixed(2),
        w: +(maxX - minX).toFixed(2),
        d: +(maxZ - minZ).toFixed(2),
        area: +(tail * CELL * CELL).toFixed(3),
        cells: tail,
        rect: { minX, maxX, minZ, maxZ },
        near: near(Math.round((i0 + i1) / 2), Math.round((j0 + j1) / 2), Math.max(4, Math.ceil((i1 - i0 + j1 - j0) / 2) + 4)),
      });
    }
    return out;
  }

  // Where the player could stand round a collider if it were not there: walkable ground with
  // nothing drawn within the player's radius, joined to the edge of a window 1 m round it. A
  // phantom cell must be within the player's radius of such a place: room the player could
  // never get into (inside a telephone box, behind a panel leaning on a wall, a gap narrower
  // than the player) is not lost to the collider.
  const BODY = R(PLAYER);
  const disk = [];
  for (let dj = -BODY; dj <= BODY; dj++) for (let di = -BODY; di <= BODY; di++) if (di * di + dj * dj <= BODY * BODY) disk.push([di, dj]);
  function reachAround(ci0, ci1, cj0, cj1) {
    const pad = BODY + 20;
    const a0 = Math.max(0, ci0 - pad);
    const a1 = Math.min(G.nx - 1, ci1 + pad);
    const b0 = Math.max(0, cj0 - pad);
    const b1 = Math.min(G.nz - 1, cj1 + pad);
    const w = a1 - a0 + 1;
    const h = b1 - b0 + 1;
    const free = new Uint8Array(w * h);
    for (let j = b0; j <= b1; j++) {
      for (let i = a0; i <= a1; i++) {
        if (!walk[j * G.nx + i]) continue;
        let ok = true;
        for (const [di, dj] of disk) {
          const ii = i + di;
          const jj = j + dj;
          if (ii >= 0 && jj >= 0 && ii < G.nx && jj < G.nz && solid[jj * G.nx + ii]) {
            ok = false;
            break;
          }
        }
        if (ok) free[(j - b0) * w + (i - a0)] = 1;
      }
    }
    // Flood from the window's edge.
    const got = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let tail = 0;
    for (let k = 0; k < w * h; k++) {
      const i = k % w;
      const j = (k - i) / w;
      if (free[k] && (i === 0 || j === 0 || i === w - 1 || j === h - 1)) {
        got[k] = 1;
        queue[tail++] = k;
      }
    }
    for (let head = 0; head < tail; head++) {
      const k = queue[head];
      const i = k % w;
      for (const n of [i > 0 ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) {
        if (n < 0 || n >= w * h || got[n] || !free[n]) continue;
        got[n] = 1;
        queue[tail++] = n;
      }
    }
    return (i, j) => {
      for (const [di, dj] of disk) {
        const ii = i + di - a0;
        const jj = j + dj - b0;
        if (ii >= 0 && jj >= 0 && ii < w && jj < h && got[jj * w + ii]) return true;
      }
      return false;
    };
  }

  // a) Phantoms, collider by collider.
  const phantoms = [];
  const room = R(PHANTOM_ROOM);
  for (const c of colliders) {
    const i0 = Math.max(0, Math.ceil((c.minX - G.x0) / CELL - 0.5));
    const i1 = Math.min(G.nx - 1, Math.floor((c.maxX - G.x0) / CELL - 0.5));
    const j0 = Math.max(0, Math.ceil((c.minZ - G.z0) / CELL - 0.5));
    const j1 = Math.min(G.nz - 1, Math.floor((c.maxZ - G.z0) / CELL - 0.5));
    if (region && (c.maxX < region.minX || c.minX > region.maxX || c.maxZ < region.minZ || c.minZ > region.maxZ)) continue;
    if (i1 < i0 || j1 < j0) continue;
    const reach = reachAround(i0, i1, j0, j1);
    const nw = i1 - i0 + 1;
    const flag = new Uint8Array(nw * (j1 - j0 + 1));
    let bad = 0;
    let fx0 = Infinity;
    let fx1 = -Infinity;
    let fz0 = Infinity;
    let fz1 = -Infinity;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * G.nx + i;
        if (solid[k]) {
          fx0 = Math.min(fx0, i);
          fx1 = Math.max(fx1, i);
          fz0 = Math.min(fz0, j);
          fz1 = Math.max(fz1, j);
        }
        if (!anyWithin(solid, i, j, room) && reach(i, j)) {
          flag[(j - j0) * nw + (i - i0)] = 1;
          bad++;
        }
      }
    }
    if (bad < 4) continue;
    const parts = groups(flag, 4, i0, j0, nw, j1 - j0 + 1);
    if (!parts.length) continue;
    const fit =
      fx0 <= fx1
        ? { minX: +(G.x0 + fx0 * CELL).toFixed(2), maxX: +(G.x0 + (fx1 + 1) * CELL).toFixed(2), minZ: +(G.z0 + fz0 * CELL).toFixed(2), maxZ: +(G.z0 + (fz1 + 1) * CELL).toFixed(2) }
        : null;
    phantoms.push({
      x: +((c.minX + c.maxX) / 2).toFixed(2),
      z: +((c.minZ + c.maxZ) / 2).toFixed(2),
      w: +(c.maxX - c.minX).toFixed(2),
      d: +(c.maxZ - c.minZ).toFixed(2),
      area: +(bad * CELL * CELL).toFixed(3),
      blocked: +rectArea(c).toFixed(3),
      collider: c,
      fit,
      near: parts[0].near,
      pieces: parts.map(({ x, z, w, d, area }) => ({ x, z, w, d, area })),
    });
  }

  // a2) Loose colliders: a side more than LOOSE past the exact outline of what is drawn inside
  // it. The east and west sides are measured on what is drawn between the north and south sides
  // (a little in from them, so a post at the end of a fence does not count), cut to 10 cm past
  // the collider; and the other way round. A long wall the collider is part of does not count.
  const loose = [];
  const extent = (x0, x1, z0, z1, k) => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const sp of slabs) {
      if (sp.maxX < x0 || sp.minX > x1 || sp.maxZ < z0 || sp.minZ > z1) continue;
      let poly = sp.poly;
      poly = clip2(poly, 0, x0, 1);
      poly = clip2(poly, 0, x1, -1);
      poly = clip2(poly, 1, z0, 1);
      poly = clip2(poly, 1, z1, -1);
      for (const q of poly) {
        lo = Math.min(lo, q[k]);
        hi = Math.max(hi, q[k]);
      }
    }
    // The inside of something closed has no faces of its own: take the middles of its cells.
    const i0 = Math.max(0, Math.ceil((x0 - G.x0) / CELL - 0.5));
    const i1 = Math.min(G.nx - 1, Math.floor((x1 - G.x0) / CELL - 0.5));
    const j0 = Math.max(0, Math.ceil((z0 - G.z0) / CELL - 0.5));
    const j1 = Math.min(G.nz - 1, Math.floor((z1 - G.z0) / CELL - 0.5));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const c = j * G.nx + i;
        if (!solid[c] || occ[c]) continue;
        const v = k ? G.cz(j) : G.cx(i);
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
    }
    return [lo, hi];
  };
  for (const c of colliders) {
    if (region && (c.maxX < region.minX || c.minX > region.maxX || c.maxZ < region.minZ || c.minZ > region.maxZ)) continue;
    const ex = c.maxX - c.minX > 1 ? 0.15 : 0;
    const ez = c.maxZ - c.minZ > 1 ? 0.15 : 0;
    const [fx0, fx1] = extent(c.minX - 0.1, c.maxX + 0.1, c.minZ + ez, c.maxZ - ez, 0);
    const [fz0, fz1] = extent(c.minX + ex, c.maxX - ex, c.minZ - 0.1, c.maxZ + 0.1, 1);
    const fit = fx0 <= fx1 && fz0 <= fz1 ? { minX: fx0, maxX: fx1, minZ: fz0, maxZ: fz1 } : null;
    const over = fit
      ? { w: fit.minX - c.minX, e: c.maxX - fit.maxX, n: fit.minZ - c.minZ, s: c.maxZ - fit.maxZ }
      : { w: Infinity, e: Infinity, n: Infinity, s: Infinity };
    const worst = Math.max(over.w, over.e, over.n, over.s);
    if (worst > LOOSE + 0.005) {
      const r2 = (v) => +v.toFixed(3);
      loose.push({
        x: r2((c.minX + c.maxX) / 2),
        z: r2((c.minZ + c.maxZ) / 2),
        w: r2(c.maxX - c.minX),
        d: r2(c.maxZ - c.minZ),
        collider: c,
        fit: fit && { minX: r2(fit.minX), maxX: r2(fit.maxX), minZ: r2(fit.minZ), maxZ: r2(fit.maxZ) },
        over: worst === Infinity ? null : { w: r2(over.w), e: r2(over.e), n: r2(over.n), s: r2(over.s) },
        blocked: r2(rectArea(c)),
        drawn: fit ? r2(rectArea(fit)) : 0,
      });
    }
  }

  // b) Ghosts: drawn, well inside the walkable ground, under no collider.
  const inset = R(GHOST_INSET);
  const ghostFlag = new Uint8Array(G.n);
  for (let j = inset; j < G.nz - inset; j++) {
    for (let i = inset; i < G.nx - inset; i++) {
      const k = j * G.nx + i;
      if (!solid[k] || covered[k] || !walk[k] || !inRegion(i, j)) continue;
      if (!walk[k - inset] || !walk[k + inset] || !walk[k - inset * G.nx] || !walk[k + inset * G.nx]) continue;
      if (!walk[k - inset - inset * G.nx] || !walk[k + inset + inset * G.nx] || !walk[k + inset - inset * G.nx] || !walk[k - inset + inset * G.nx]) continue;
      ghostFlag[k] = 1;
    }
  }
  const ghosts = groups(ghostFlag, 4).filter((g) => Math.max(g.w, g.d) >= small);

  // c) Invisible walls: walkable cells at the edge with nothing drawn within WALL_LOOK beyond.
  const look = R(WALL_LOOK + CELL / 2); // measured from the edge, not from the middle of its cell
  const wallFlag = new Uint8Array(G.n);
  for (let j = 1; j < G.nz - 1; j++) {
    for (let i = 1; i < G.nx - 1; i++) {
      const k = j * G.nx + i;
      if (!walk[k] || !inRegion(i, j)) continue;
      if (walk[k - 1] && walk[k + 1] && walk[k - G.nx] && walk[k + G.nx]) continue;
      if (covered[k]) continue; // a collider meets the edge: that is the collider's business
      if (!anyWithin(solid, i, j, look)) wallFlag[k] = 1;
    }
  }
  const walls = groups(wallFlag, 6).map(({ x, z, w, d, near: n }) => ({ x, z, w, d, length: +Math.max(w, d).toFixed(2), near: n }));

  return { phantoms, loose, ghosts, walls, grid: { ...G, occ, solid, walk } };
}

// Things drawn outside every part that stand still are scenery too: the parked bicycles
// (instanced meshes in city.bikes.groups; the rest of those groups moves) and any mesh of the
// districts' own groups marked userData.still (a door that is only repainted, say).
function stillInstances(city) {
  const out = [];
  for (const g of city.bikes?.groups || []) g.traverse((o) => o.isInstancedMesh && o.visible && out.push(o));
  for (const g of city.town?.groups || []) if (/^carPark:/.test(g.name)) g.traverse((o) => /^vehicles:/.test(o.name) && o.isInstancedMesh && out.push(o));
  for (const g of city.town?.groups || []) g.traverse((o) => o.isMesh && o.userData?.still && out.push(o));
  return out;
}

// The city's still scenery, ready for auditHitboxes: every part (the parked cars and the ticket
// machine of 'traffic' are drawn with the moving traffic, so that part's colliders are left out).
export function cityScenery(city, { leaveOut = ['traffic'] } = {}) {
  const parts = city.parts.filter((p) => !leaveOut.includes(p.name));
  return {
    roots: [...parts.map((p) => p.group), ...(city.joined?.groups || []), city.doors.group, ...stillInstances(city)],
    walkable: city.parts.flatMap((p) => p.walkable),
    colliders: parts.flatMap((p) => p.colliders),
  };
}
