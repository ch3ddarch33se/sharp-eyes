// The traffic's rules, with no scene: paths along the lanes, cars that follow each other, slow
// for corners and stop for anybody in their way. Pure and deterministic, tested in
// tests/traffic.test.js; src/scenes/props/traffic.js draws it.
//
// A path is a line through lane corners with every corner rounded off, sampled every STEP
// metres. A car's rear axle is at distance `s` along its path and the car faces along the path
// there, as a real car does: the rear wheels follow the line and the front swings out round a
// bend (nothing turns about its middle). Nothing here allocates once the cars exist.

import { TRAFFIC_HOURS } from '../data/traffic.js';

export const STEP = 0.5; // metres between samples of a path

const ACCEL = 1.4; // metres a second, per second, gathering speed
const EASE = 2.2; // how gently it slows for what it sees coming (m/s/s)
const BRAKE = 3.2; // a firm stop, planned
const HARD = 7; // the hardest it ever brakes (somebody stepping out)
const SIDE_GRIP = 1.5; // how hard a careful driver takes a corner (m/s/s sideways)
const LOOK = 22; // metres of road ahead a driver watches
const HEADWAY = 0.9; // seconds behind the car ahead, moving
export const PERSON_ROOM = 0.5; // how far to the side of a car a person still counts as in its way
export const PERSON_GAP = 2.5; // where a car stops short of a person
export const HARD_GAP = 0.7; // never closer than this to a person ahead, braking or not
export const SIDE_GAP = 0.35; // nor this close beside one
const THING_ROOM = 0.3; // the same for a traffic cone or a bicycle left lying: less, but never over it
const THING_SIDE = 0.2;
const roomOf = (people, k) => (people.thing && people.thing[k] ? THING_ROOM : PERSON_ROOM);
const sideOf = (people, k) => (people.thing && people.thing[k] ? THING_SIDE : SIDE_GAP);
const SWING_IN = 0.3; // how far a car will swing toward the middle line to pass somebody (each path may say less or more)
const SWING_OUT = 0.4; // and toward the kerb (never on a bend: the body would ride up onto the pavement)
const SWING_RATE = 0.25; // metres sideways for every metre along, at most: it steers across, it never slides
const MAX_BANDS = 12;
const bands = { n: 0, lo: new Float32Array(MAX_BANDS), hi: new Float32Array(MAX_BANDS), d: new Float32Array(MAX_BANDS), k: new Int16Array(MAX_BANDS) };
const CAR_GAP = 2.2; // bumper to bumper, queueing
const near = new Int16Array(64); // the people close enough to one car to matter, this step
const BODY_GAP = 0.05; // two bodies never come closer than this, whatever else happens
export const MAX_ZONES = 64; // places where two paths cross (corners where a long body swings across)

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Round every corner of a line through `pts` ([[x, z], ...]) with arcs of radius `radius` (or the
// radius given as a third number on that corner), and sample it. `closed` joins the end to the start.
export function makePath(pts, { closed = true, radius = 6 } = {}) {
  const n = pts.length;
  const pieces = []; // { kind: 'line', ax, az, bx, bz } | { kind: 'arc', cx, cz, r, a0, sweep }
  const corner = (i) => pts[((i % n) + n) % n];
  // Where each corner's arc begins and ends.
  const cut = [];
  for (let i = 0; i < n; i++) {
    const end = !closed && (i === 0 || i === n - 1);
    const [px, pz] = corner(i - 1);
    const [cx, cz, rr] = corner(i);
    const [nx, nz] = corner(i + 1);
    if (end) {
      cut.push({ inX: cx, inZ: cz, outX: cx, outZ: cz, arc: null });
      continue;
    }
    let ux = cx - px;
    let uz = cz - pz;
    let vx = nx - cx;
    let vz = nz - cz;
    const lu = Math.hypot(ux, uz) || 1;
    const lv = Math.hypot(vx, vz) || 1;
    ux /= lu;
    uz /= lu;
    vx /= lv;
    vz /= lv;
    const turn = wrapAngle(Math.atan2(vz, vx) - Math.atan2(uz, ux)); // + turns toward +z from +x
    if (Math.abs(turn) < 1e-3) {
      cut.push({ inX: cx, inZ: cz, outX: cx, outZ: cz, arc: null });
      continue;
    }
    const r = Math.min(rr || radius, (Math.min(lu, lv) * 0.5) / Math.tan(Math.abs(turn) / 2));
    const t = r * Math.tan(Math.abs(turn) / 2);
    const side = Math.sign(turn); // the centre lies to this side of the way along
    const inX = cx - ux * t;
    const inZ = cz - uz * t;
    const ocx = inX - uz * r * side;
    const ocz = inZ + ux * r * side;
    const a0 = Math.atan2(inZ - ocz, inX - ocx);
    cut.push({ inX, inZ, outX: cx + vx * t, outZ: cz + vz * t, arc: { cx: ocx, cz: ocz, r, a0, sweep: turn } });
  }
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = cut[i];
    const b = cut[(i + 1) % n];
    if (a.arc && (i > 0 || closed)) pieces.push({ kind: 'arc', ...a.arc });
    pieces.push({ kind: 'line', ax: a.outX, az: a.outZ, bx: b.inX, bz: b.inZ });
  }
  if (!closed && cut[n - 1].arc) pieces.push({ kind: 'arc', ...cut[n - 1].arc });

  // Sample every STEP metres.
  const X = [];
  const Z = [];
  const K = []; // how sharply it bends here (1 / radius)
  let carry = 0;
  for (const p of pieces) {
    const len = p.kind === 'line' ? Math.hypot(p.bx - p.ax, p.bz - p.az) : Math.abs(p.sweep) * p.r;
    for (let d = carry; d < len; d += STEP) {
      const f = len > 0 ? d / len : 0;
      if (p.kind === 'line') {
        X.push(p.ax + (p.bx - p.ax) * f);
        Z.push(p.az + (p.bz - p.az) * f);
        K.push(0);
      } else {
        const a = p.a0 + p.sweep * f;
        X.push(p.cx + Math.cos(a) * p.r);
        Z.push(p.cz + Math.sin(a) * p.r);
        K.push(1 / p.r);
      }
    }
    // Keep the spacing even across pieces: the next sample is this far into the next one.
    const m = len > carry ? Math.ceil((len - carry) / STEP - 1e-9) : 0;
    carry = carry + m * STEP - len;
  }
  if (!closed) {
    const [ex, ez] = corner(n - 1);
    X.push(ex);
    Z.push(ez);
    K.push(0);
  }
  const count = X.length;
  const YAW = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const j = closed ? (i + 1) % count : Math.min(i + 1, count - 1);
    const h = closed || i < count - 1 ? j : i;
    const k = h === i ? Math.max(0, i - 1) : i;
    YAW[i] = Math.atan2(X[h] - X[k], Z[h] - Z[k]); // rotation about Y that turns +z to the way along
  }
  // How fast it turns there (radians a metre, + to the left): the steering, for drawing.
  const TURN = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const j = closed ? (i + 1) % count : Math.min(i + 1, count - 1);
    TURN[i] = j === i ? 0 : wrapAngle(YAW[j] - YAW[i]) / STEP;
  }
  // The careful speed at every sample, then braking for the corners ahead in good time.
  const V = new Float32Array(count);
  for (let i = 0; i < count; i++) V[i] = K[i] > 0 ? Math.sqrt(SIDE_GRIP / K[i]) : 99;
  for (let pass = 0; pass < (closed ? 2 : 1); pass++) {
    for (let i = count - 2 + (closed ? 1 : 0); i >= 0; i--) {
      const next = V[(i + 1) % count];
      V[i] = Math.min(V[i], Math.sqrt(next * next + 2 * EASE * STEP));
    }
  }
  return { X: Float32Array.from(X), Z: Float32Array.from(Z), YAW, V, TURN, count, length: count * STEP, closed, zebras: [] };
}

// Where on the path distance `s` is. Writes { x, z, yaw } into `out`.
export function pathAt(path, s, out) {
  const n = path.count;
  let f = s / STEP;
  if (path.closed) f = ((f % n) + n) % n;
  else f = Math.max(0, Math.min(n - 1.0001, f));
  const i = Math.floor(f);
  const j = path.closed ? (i + 1) % n : Math.min(i + 1, n - 1);
  const t = f - i;
  out.x = path.X[i] + (path.X[j] - path.X[i]) * t;
  out.z = path.Z[i] + (path.Z[j] - path.Z[i]) * t;
  out.yaw = path.YAW[i] + wrapAngle(path.YAW[j] - path.YAW[i]) * t;
  out.turn = path.TURN ? path.TURN[i] : 0;
  return out;
}

// Where a car's body is with its rear axle at `s` and swung `off` to its left: writes the middle
// of the body { x, z, yaw } and the steering of its front wheels into `out`.
export function poseAt(c, s, off, out) {
  pathAt(c.path, s, out);
  // The rear axle, swung `off` to the side of the line.
  out.x += Math.cos(out.yaw) * off;
  out.z -= Math.sin(out.yaw) * off;
  // Swinging across, the body points the way it is going, turning about its rear axle.
  if (c.offV) out.yaw += Math.atan2(c.offV, Math.max(c.v, 1.5));
  out.x += Math.sin(out.yaw) * c.ra;
  out.z += Math.cos(out.yaw) * c.ra;
  out.steer = Math.atan(c.wb * out.turn);
  return out;
}

// Mark where a path runs over each zebra: [{ id, s0, s1 }], s0 where it reaches the stripes.
// `zebras` are rectangles { minX, maxX, minZ, maxZ }.
export function markZebras(path, zebras) {
  path.zebras.length = 0;
  zebras.forEach((zb, id) => {
    let inside = false;
    let s0 = 0;
    for (let i = 0; i <= path.count; i++) {
      const k = i % path.count;
      const on = i < path.count && path.X[k] >= zb.minX && path.X[k] <= zb.maxX && path.Z[k] >= zb.minZ && path.Z[k] <= zb.maxZ;
      if (on && !inside) s0 = i * STEP;
      if (!on && inside) path.zebras.push({ id, s0, s1: i * STEP });
      inside = on;
    }
  });
  return path.zebras;
}

// Is (x, z) within `pad` of the rectangle?
export const nearRect = (r, x, z, pad) => x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad;

// A car: what the rules need. `L` long, `W` wide, `cruise` its usual speed in m/s, `rear` and
// `front` where its axles are from the middle of the body (rear negative). `s` is where its rear
// axle is along the path.
export function makeCar(path, s, { L = 4.2, W = 1.8, cruise = 6, rear = -L * 0.3, front = L * 0.33, swingIn = path && Number.isFinite(path.swingIn) ? path.swingIn : SWING_IN, swingOut = SWING_OUT } = {}) {
  const ra = -rear; // the middle of the body, ahead of the rear axle
  return {
    path,
    s,
    v: 0,
    L,
    W,
    cruise,
    ra,
    wb: front - rear,
    fb: L / 2 + ra, // the front bumper, ahead of the rear axle
    rb: L / 2 - ra, // the back bumper, behind it
    steer: 0,
    brake: 0, // how hard it is braking, 0 to 1
    still: 0, // seconds it has stood still
    on: true, // on the road (false: put away out of sight)
    hold: false, // told to wait where it is (the bus at its stop)
    stopAt: -1, // a distance along the path to stop the front at, or -1
    blocker: -1, // the car it is waiting behind
    forPerson: -1, // the person (index into the list) it is waiting for, or -1
    x: 0,
    z: 0,
    yaw: 0,
    roll: 0, // metres the wheels have turned, for drawing them
    ahead: 99, // free road ahead of the bumper, last step
    off: 0, // metres it has swung out toward the middle line (its left), to pass somebody
    offWant: 0,
    offV: 0, // how fast it is swinging (m/s), so the body turns as it goes across
    swingIn,
    swingOut,
    claims: new Uint8Array(MAX_ZONES), // the crossings it has the right of way over
    waitSince: -1, // when it began to wait at a crossing (seconds on the cars' own clock)
    waitGroup: null,
  };
}

const spot = { x: 0, z: 0, yaw: 0, turn: 0, steer: 0 };

// Distance along a closed path from a to b going forwards (b behind a: a long way).
function along(path, a, b) {
  const d = b - a;
  if (!path.closed) return d;
  const L = path.length;
  return ((d % L) + L) % L;
}

// Do two turned boxes (middle x z, yaw, length L, width W) come within `pad` of each other?
export function boxesOverlap(ax, az, ay, aL, aW, bx, bz, by, bL, bW, pad = 0) {
  const as = Math.sin(ay);
  const ac = Math.cos(ay);
  const bs = Math.sin(by);
  const bc = Math.cos(by);
  const dx = bx - ax;
  const dz = bz - az;
  const ha = aL / 2 + pad / 2;
  const wa = aW / 2 + pad / 2;
  const hb = bL / 2 + pad / 2;
  const wb = bW / 2 + pad / 2;
  // The four axes: each box's way along (sin, cos) and across (cos, -sin).
  for (let k = 0; k < 4; k++) {
    const ux = k === 0 ? as : k === 1 ? ac : k === 2 ? bs : bc;
    const uz = k === 0 ? ac : k === 1 ? -as : k === 2 ? bc : -bs;
    const ra = ha * Math.abs(as * ux + ac * uz) + wa * Math.abs(ac * ux - as * uz);
    const rb = hb * Math.abs(bs * ux + bc * uz) + wb * Math.abs(bc * ux - bs * uz);
    if (Math.abs(dx * ux + dz * uz) >= ra + rb) return false;
  }
  return true;
}

// Where two paths cross: somewhere the body of one (its longest vehicle, `car`) would overlap the
// body of the other at an angle. Each crossing is a "zone" taken by one path at a time; it is
// marked on both paths as { zone, side, s0, len } (rear axle distances), and the zones close
// together along a path are grouped, to be taken all at once (so nobody holds one corner while
// waiting for another). `list` is [{ path, car }]. Returns the number of zones.
export function markConflicts(list) {
  const pa = { x: 0, z: 0, yaw: 0, turn: 0, steer: 0 };
  const pb = { x: 0, z: 0, yaw: 0, turn: 0, steer: 0 };
  for (const { path } of list) {
    path.conflicts = [];
    path.groups = [];
  }
  let zones = 0;
  for (let a = 0; a < list.length; a++) {
    for (let b = a + 1; b < list.length; b++) {
      const A = list[a];
      const B = list[b];
      const na = A.path.count;
      const nb = B.path.count;
      const hitA = new Uint8Array(na);
      const hitB = new Uint8Array(nb);
      const pairs = []; // [ia, ib]
      const bx = new Float32Array(nb);
      const bz = new Float32Array(nb);
      const byw = new Float32Array(nb);
      for (let j = 0; j < nb; j++) {
        poseAt(B.car, j * STEP, 0, pb);
        bx[j] = pb.x;
        bz[j] = pb.z;
        byw[j] = pb.yaw;
      }
      const far = (A.car.L + B.car.L) / 2 + 1;
      for (let i = 0; i < na; i++) {
        poseAt(A.car, i * STEP, 0, pa);
        for (let j = 0; j < nb; j++) {
          if (Math.abs(bx[j] - pa.x) > far || Math.abs(bz[j] - pa.z) > far) continue;
          // Going the same way side by side is following, not crossing.
          if (Math.abs(wrapAngle(byw[j] - pa.yaw)) < 0.5) continue;
          if (!boxesOverlap(pa.x, pa.z, pa.yaw, A.car.L, A.car.W, bx[j], bz[j], byw[j], B.car.L, B.car.W, 0.25)) continue;
          hitA[i] = 1;
          hitB[j] = 1;
          pairs.push(i, j);
        }
      }
      // Runs of samples on each path, then runs joined by a pair are one zone.
      const runsOf = (hit, n, closed) => {
        const id = new Int16Array(n).fill(-1);
        const runs = [];
        for (let i = 0; i < n; i++) {
          if (!hit[i]) continue;
          if (i > 0 && hit[i - 1]) id[i] = id[i - 1];
          else {
            id[i] = runs.length;
            runs.push({ i0: i, n: 0 });
          }
          runs[id[i]].n++;
        }
        // Round the end of a closed path into its start.
        if (closed && runs.length > 1 && hit[0] && hit[n - 1]) {
          const last = id[n - 1];
          runs[last].n += runs[0].n;
          for (let i = 0; i < n && id[i] === 0; i++) id[i] = last;
          runs[0].n = 0;
        }
        return { id, runs };
      };
      const ra = runsOf(hitA, na, A.path.closed);
      const rb = runsOf(hitB, nb, B.path.closed);
      const zoneOfA = new Int16Array(ra.runs.length).fill(-1);
      const zoneOfB = new Int16Array(rb.runs.length).fill(-1);
      for (let k = 0; k < pairs.length; k += 2) {
        const x = ra.id[pairs[k]];
        const y = rb.id[pairs[k + 1]];
        let z = zoneOfA[x] >= 0 ? zoneOfA[x] : zoneOfB[y];
        if (z < 0) z = zones++;
        // Two zones that turn out to be one: keep the lower number.
        const other = zoneOfA[x] >= 0 && zoneOfB[y] >= 0 && zoneOfA[x] !== zoneOfB[y] ? Math.max(zoneOfA[x], zoneOfB[y]) : -1;
        if (other >= 0) {
          z = Math.min(zoneOfA[x], zoneOfB[y]);
          for (let q = 0; q < zoneOfA.length; q++) if (zoneOfA[q] === other) zoneOfA[q] = z;
          for (let q = 0; q < zoneOfB.length; q++) if (zoneOfB[q] === other) zoneOfB[q] = z;
        }
        zoneOfA[x] = z;
        zoneOfB[y] = z;
      }
      ra.runs.forEach((r, q) => {
        if (r.n && zoneOfA[q] >= 0) A.path.conflicts.push({ zone: zoneOfA[q], side: a, s0: r.i0 * STEP, len: r.n * STEP + STEP });
      });
      rb.runs.forEach((r, q) => {
        if (r.n && zoneOfB[q] >= 0) B.path.conflicts.push({ zone: zoneOfB[q], side: b, s0: r.i0 * STEP, len: r.n * STEP + STEP });
      });
    }
  }
  if (zones > MAX_ZONES) throw new Error(`traffic: ${zones} crossings, more than ${MAX_ZONES}`);
  // Group the zones on each path that lie close together (one corner).
  for (const { path } of list) {
    const cs = path.conflicts.sort((p, q) => p.s0 - q.s0);
    for (const c of cs) {
      const g = path.groups[path.groups.length - 1];
      if (g && c.s0 - g.s0 <= g.len + 6) {
        g.len = Math.max(g.len, c.s0 + c.len - g.s0);
        // The same zone twice (the body leaves it and comes back): one stretch.
        const same = g.list.find((q) => q.zone === c.zone);
        if (same) same.len = Math.max(same.len, c.s0 + c.len - same.s0);
        else g.list.push(c);
      } else path.groups.push({ s0: c.s0, len: c.len, list: [c] });
    }
    // The last group may run on round the end into the first.
    if (path.closed && path.groups.length > 1) {
      const first = path.groups[0];
      const last = path.groups[path.groups.length - 1];
      if (first.s0 + path.length - last.s0 <= last.len + 6) {
        last.len = Math.max(last.len, first.s0 + path.length + first.len - last.s0);
        for (const c of first.list) {
          const same = last.list.find((q) => q.zone === c.zone);
          if (same) same.len = Math.max(same.len, c.s0 + path.length + c.len - same.s0);
          else last.list.push(c);
        }
        path.groups.shift();
      }
    }
  }
  return zones;
}

// The crossings: take every zone of a corner together when coming up to it, wait if somebody
// from another path has any of them or has waited there longer, and let them go once past.
// Returns how far the rear axle may still go before the crossing (99: no need to stop).
function crossings(cars, i, held, waited, clock, roomAhead) {
  const c = cars[i];
  const P = c.path;
  if (!P.groups || !P.groups.length) return 99;
  let gap = 99;
  // Let go of what is behind.
  for (const g of P.groups) {
    for (const z of g.list) {
      if (!c.claims[z.zone]) continue;
      const v = along(P, z.s0, c.s);
      if (v >= z.len && v < z.len + 60) {
        c.claims[z.zone] = 0;
        held[z.zone * 8 + z.side]--;
      }
    }
  }
  const reach = (c.v * c.v) / (2 * EASE) + 4;
  // No longer waiting where it is no longer (moved on out of sight, say).
  if (c.waitGroup && along(P, c.s, c.waitGroup.s0) > reach + 2 && along(P, c.waitGroup.s0, c.s) >= c.waitGroup.len) {
    c.waitGroup = null;
    c.waitSince = -1;
  }
  for (const g of P.groups) {
    const e = along(P, c.s, g.s0);
    const inside = along(P, g.s0, c.s) < g.len;
    if (!inside && e > reach) continue;
    let mine = true;
    let free = true;
    for (const z of g.list) {
      if (along(P, z.s0, c.s) >= z.len && along(P, z.s0, c.s) < z.len + 60) continue; // already past this one
      if (c.claims[z.zone]) continue;
      mine = false;
      for (let side = 0; side < 8; side++) {
        if (side === z.side) continue;
        if (held[z.zone * 8 + side] > 0) free = false;
        const w = waited[z.zone * 8 + side];
        if (w >= 0 && (c.waitSince < 0 || w < c.waitSince)) free = false;
      }
    }
    if (mine) continue;
    // Room on the far side: never stop half across. (Waiting for room is not waiting for the
    // others: it keeps nobody else from going.)
    if (free && !inside && roomAhead < e + g.len) {
      gap = Math.min(gap, e - 0.3);
      continue;
    }
    if (free || inside) {
      for (const z of g.list) {
        if (c.claims[z.zone]) continue;
        if (along(P, z.s0, c.s) >= z.len && along(P, z.s0, c.s) < z.len + 60) continue;
        c.claims[z.zone] = 1;
        held[z.zone * 8 + z.side]++;
      }
      if (c.waitGroup === g) {
        c.waitGroup = null;
        c.waitSince = -1;
      }
    } else {
      if (c.waitGroup !== g) {
        c.waitGroup = g;
        c.waitSince = clock;
      }
      gap = Math.min(gap, e - 0.3);
    }
  }
  return gap;
}

// One step of every car. `people` is { n, x: Float32Array, z: Float32Array } (index 0 may be the
// player), `busy` is an array of zebra ids with somebody on or about to step onto them.
export function stepCars(cars, dt, people, busy) {
  if (!(dt > 0)) return;
  // Who has which crossing, and who has been waiting for one since when.
  if (!cars.held) {
    cars.held = new Int16Array(MAX_ZONES * 8);
    cars.waited = new Float32Array(MAX_ZONES * 8);
    cars.clock = 0;
  }
  const { held, waited } = cars;
  cars.clock += dt;
  held.fill(0);
  waited.fill(-1);
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (!c.on) {
      c.claims.fill(0);
      c.waitGroup = null;
      c.waitSince = -1;
      continue;
    }
    place(c);
    const gs = c.path.groups;
    if (!gs) continue;
    for (const g of gs) for (const z of g.list) if (c.claims[z.zone]) held[z.zone * 8 + z.side]++;
    if (c.waitGroup) {
      for (const z of c.waitGroup.list) {
        const k = z.zone * 8 + z.side;
        if (waited[k] < 0 || c.waitSince < waited[k]) waited[k] = c.waitSince;
      }
    }
  }
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (!c.on) continue;
    const P = c.path;
    const front = c.s + c.fb;
    const look = Math.min(LOOK, 5 + (c.v * c.v) / (2 * EASE) + c.v * HEADWAY);
    let gap = 99;
    c.forPerson = -1;
    c.blocker = -1;
    // People: anyone close to the road ahead, beside the bonnet included. A car may swing a
    // little to either side within its road to pass somebody slowly (never the player: for the
    // player it always stops). Each person rules out a band of swings; the smallest swing left
    // over is taken, and if there is none the car stops short of the nearest.
    bands.n = 0;
    let firstD = 99;
    let firstK = -1;
    for (let d = -c.L * 0.5; d <= look; d += 1) {
      pathAt(P, front + d, spot);
      const sn = Math.sin(spot.yaw);
      const cs = Math.cos(spot.yaw);
      for (let k = 0; k < people.n; k++) {
        const dx = people.x[k] - spot.x;
        const dz = people.z[k] - spot.z;
        const f = dx * sn + dz * cs;
        if (f < -0.5 || f >= 0.5) continue; // each person is met at one sample only
        const l = dx * cs - dz * sn;
        const player = k === 0;
        const reach = c.W / 2 + roomOf(people, k);
        if (player ? Math.abs(l) < reach + 0.3 || Math.abs(l - c.off) < reach + 0.3 : Math.abs(l) < reach + SWING_IN + 0.1) {
          if (player || bands.n >= MAX_BANDS) {
            if (d < firstD) {
              firstD = d;
              firstK = k;
            }
            continue;
          }
          bands.lo[bands.n] = l - reach;
          bands.hi[bands.n] = l + reach;
          bands.d[bands.n] = d;
          bands.k[bands.n] = k;
          bands.n++;
        }
      }
    }
    // The smallest swing that clears everybody, if there is one.
    let best = NaN;
    // On a bend (anywhere under the body) it keeps to its line.
    const bend = bendAt(P, c.s - c.rb) || bendAt(P, c.s) || bendAt(P, c.s + c.fb * 0.5) || bendAt(P, c.s + c.fb) || bendAt(P, c.s + c.fb + 3) || bendAt(P, c.s + c.fb + 6);
    const swingOut = bend ? 0 : c.swingOut;
    const swingIn = bend ? 0 : c.swingIn;
    const tryOff = (o) => {
      if (o < -swingOut - 1e-6 || o > swingIn + 1e-6) return;
      for (let b = 0; b < bands.n; b++) if (o > bands.lo[b] && o < bands.hi[b]) return;
      if (Number.isNaN(best) || Math.abs(o) < Math.abs(best) - 1e-6 || (Math.abs(Math.abs(o) - Math.abs(best)) < 1e-6 && Math.abs(o - c.off) < Math.abs(best - c.off))) best = o;
    };
    tryOff(0);
    for (let b = 0; b < bands.n; b++) {
      tryOff(bands.lo[b] - 0.03);
      tryOff(bands.hi[b] + 0.03);
    }
    if (Number.isNaN(best)) {
      c.offWant = c.off;
      for (let b = 0; b < bands.n; b++) {
        if (bands.d[b] < firstD && c.off > bands.lo[b] && c.off < bands.hi[b]) {
          firstD = bands.d[b];
          firstK = bands.k[b];
        }
      }
      // Nobody in the way of where it is now: it may still go on.
    } else {
      c.offWant = best;
      // Still swinging out: creep up, no closer than a metre.
      for (let b = 0; b < bands.n; b++) {
        if (c.off > bands.lo[b] - 0.02 && c.off < bands.hi[b] + 0.02) {
          const g = Math.max(0, bands.d[b]) - 1.0;
          if (g < gap) gap = g;
        }
      }
    }
    if (firstK >= 0) {
      const g = Math.max(0, firstD) - PERSON_GAP;
      if (g < gap) {
        gap = g;
        c.forPerson = firstK;
      }
    }
    // The body itself, where it is about to be: on a bend the nose and the tail swing out over
    // ground the line never passes, so whoever stands there is seen in time and the car slows
    // to a stop instead of stopping dead.
    {
      let nc = 0;
      const far = look + c.L;
      for (let k = 0; k < people.n && nc < near.length; k++) {
        const dx = people.x[k] - c.x;
        const dz = people.z[k] - c.z;
        if (dx * dx + dz * dz < far * far) near[nc++] = k;
      }
      if (nc) {
        const sn0 = Math.sin(c.yaw);
        const cs0 = Math.cos(c.yaw);
        for (let d = 0.5; d <= look && d - 0.25 < gap; d += d < 6 ? 0.5 : 1) {
          poseAt(c, c.s + d, c.off, ghost);
          const sn = Math.sin(ghost.yaw);
          const cs = Math.cos(ghost.yaw);
          let hit = -1;
          for (let q = 0; q < nc; q++) {
            const k = near[q];
            const dx = people.x[k] - ghost.x;
            const dz = people.z[k] - ghost.z;
            const f = dx * sn + dz * cs;
            const l = dx * cs - dz * sn;
            const then = Math.hypot(Math.max(0, Math.abs(f) - c.L / 2), Math.max(0, Math.abs(l) - c.W / 2));
            const side = sideOf(people, k);
            const ahead = f > 0 && f < c.L / 2 + HARD_GAP + 0.3 && Math.abs(l) < c.W / 2 + side + 0.05;
            if (!ahead && then >= side + 0.1) continue;
            // Only if it would bring the body closer than it is now.
            const ex = people.x[k] - c.x;
            const ez = people.z[k] - c.z;
            const fn = ex * sn0 + ez * cs0;
            const ln = ex * cs0 - ez * sn0;
            const now = Math.hypot(Math.max(0, Math.abs(fn) - c.L / 2), Math.max(0, Math.abs(ln) - c.W / 2));
            if (then < now - 0.01) {
              hit = k;
              break;
            }
          }
          if (hit >= 0) {
            const g = d - 0.5;
            if (g < gap) {
              gap = g;
              c.forPerson = hit;
            }
            break;
          }
        }
      }
    }
    // Other cars ahead, on any path.
    for (let j = 0; j < cars.length; j++) {
      const o = cars[j];
      if (j === i || !o.on) continue;
      const ox = o.x - c.x;
      const oz = o.z - c.z;
      const far = look + c.L + o.L;
      if (ox * ox + oz * oz > far * far) continue;
      // Two cars each waiting for the other: the lower number goes first.
      if (o.blocker === i && i < j) continue;
      const room = (c.W + o.W) / 2 + 0.3;
      for (let d = -0.5; d <= look + o.L / 2; d += 1) {
        pathAt(P, front + d, spot);
        // Where it is swung out to, too.
        const dx = o.x - spot.x - Math.cos(spot.yaw) * c.off;
        const dz = o.z - spot.z + Math.sin(spot.yaw) * c.off;
        if (dx * dx + dz * dz < room * room) {
          // Only what is in front of us: its middle must be further on than ours.
          const fwd = (o.x - c.x) * Math.sin(c.yaw) + (o.z - c.z) * Math.cos(c.yaw);
          if (fwd > 0) {
            // Keep back further the faster it goes, unless the one ahead is going as fast.
            const g = d - o.L / 2 - CAR_GAP - Math.max(0, c.v - o.v * 0.7) * HEADWAY;
            if (g < gap) {
              gap = g;
              c.blocker = j;
              c.forPerson = -1;
            }
          }
          break;
        }
      }
    }
    // Crossings: wait for whoever has the corner, unless the car ahead leaves no room past it.
    {
      const b = c.blocker >= 0 ? cars[c.blocker] : null;
      const roomAhead = !b || b.v > 1.5 ? 99 : Math.max(0, gap);
      const g = crossings(cars, i, held, waited, cars.clock, roomAhead);
      if (g < gap) {
        gap = g;
        c.blocker = -1;
        c.forPerson = -1;
      }
    }
    // Zebras with somebody at them: stop before the stripes.
    for (const zb of P.zebras) {
      if (!busy[zb.id]) continue;
      const d = along(P, front, zb.s0);
      if (d < 0 || d > look + 2) continue;
      // Already over the line: carry on across rather than stop on the stripes.
      if (along(P, c.s - c.rb, zb.s1) < c.L) continue;
      const g = d - 1.2;
      if (g < gap) gap = g;
    }
    if (c.stopAt >= 0) {
      const g = along(P, c.s, c.stopAt); // where its rear axle is to stop
      if (g < gap && g < 60) gap = g;
    }
    if (c.hold) gap = 0;
    c.ahead = gap;

    // The speed it wants: its own, the bends' ahead (the front reaches them first), and what it
    // can stop in, gently.
    const corner = Math.min(speedAt(P, c.s), speedAt(P, c.s + c.wb));
    let want = Math.min(c.cruise, corner, Math.sqrt(2 * EASE * Math.max(0, gap)));
    if (gap <= 0.05) want = 0;
    const was = c.v;
    if (want > c.v) c.v = Math.min(want, c.v + ACCEL * (c.v < 1 ? 0.7 : 1) * dt);
    else {
      // Slow as gently as will still do: a planned stop, harder only if it must.
      const need = gap > 0.05 ? (c.v * c.v) / (2 * gap) : HARD;
      const most = c.forPerson >= 0 ? HARD : BRAKE * 1.6; // only for a person does it stand on the brake
      const rate = Math.min(most, Math.max(EASE, need > BRAKE ? need * 1.1 : BRAKE));
      c.v = Math.max(want, c.v - rate * dt);
    }
    const slowing = (was - c.v) / dt;
    c.brake += ((slowing > 0.3 ? Math.min(1, slowing / 4) : 0) - c.brake) * Math.min(1, dt * 6);

    // Whatever the speed says, never move into a person, nor into another car.
    let ds = c.v * dt;
    if (ds > 0 && (tooClose(c, ds, people) || bodyHits(cars, i, ds))) {
      ds = 0;
      c.v = 0;
    }
    c.s += ds;
    c.roll += ds;
    c.still = ds > 0.001 ? 0 : c.still + dt;
    // Swing out, or back in, as it rolls along (steering across, never sliding sideways); never
    // back in onto somebody.
    const most = Math.min(0.9, SWING_RATE * c.v);
    const vWant = Math.max(-most, Math.min(most, (c.offWant - c.off) * 0.8)); // (gently: the nose swings out further than the middle)
    const wasV = c.offV;
    c.offV += Math.max(-1.2 * dt, Math.min(1.2 * dt, vWant - c.offV));
    if (Math.abs(c.offV) > most) c.offV = Math.sign(c.offV) * most;
    let toward = c.off + c.offV * dt;
    if ((c.offV > 0 && toward > c.offWant && c.off <= c.offWant) || (c.offV < 0 && toward < c.offWant && c.off >= c.offWant)) {
      toward = c.offWant;
      c.offV = 0;
    }
    // (The way the body points goes with the swing, so that is checked too.)
    if (!sideClose(c, toward, people) && !sideHits(cars, i, toward)) c.off = toward;
    else {
      c.offV = 0;
      if (sideClose(c, c.off, people) || sideHits(cars, i, c.off)) c.offV = wasV;
    }
    // Where it is now, for the others this step and for keeping the player out of it.
    if (P.closed) c.s = ((c.s % P.length) + P.length) % P.length;
    place(c);
  }
}

// Put a car's body where its rear axle and swing say.
export function place(c) {
  poseAt(c, c.s, c.off, spot);
  c.x = spot.x;
  c.z = spot.z;
  c.yaw = spot.yaw;
  c.steer = spot.steer;
  return c;
}

// Would moving `ds` on bring this car's body into another's (that it is not already touching)?
const ghost = { x: 0, z: 0, yaw: 0, turn: 0, steer: 0 };
function bodyHits(cars, i, ds) {
  const c = cars[i];
  poseAt(c, c.s + ds, c.off, ghost);
  return hitsAny(cars, i, ghost);
}
function sideHits(cars, i, off) {
  const c = cars[i];
  poseAt(c, c.s, off, ghost);
  return hitsAny(cars, i, ghost);
}
function hitsAny(cars, i, at) {
  const c = cars[i];
  for (let j = 0; j < cars.length; j++) {
    const o = cars[j];
    if (j === i || !o.on) continue;
    if (Math.abs(o.x - at.x) > 9 || Math.abs(o.z - at.z) > 9) continue;
    if (!boxesOverlap(at.x, at.z, at.yaw, c.L, c.W, o.x, o.z, o.yaw, o.L, o.W, BODY_GAP)) continue;
    if (boxesOverlap(c.x, c.z, c.yaw, c.L, c.W, o.x, o.z, o.yaw, o.L, o.W, BODY_GAP)) {
      // Already touching (put there out of sight): only moving apart is allowed.
      const before = (c.x - o.x) ** 2 + (c.z - o.z) ** 2;
      const after = (at.x - o.x) ** 2 + (at.z - o.z) ** 2;
      if (after >= before) continue;
    }
    return true;
  }
  return false;
}

// Is the path bending at distance s?
function bendAt(P, s) {
  if (!P.TURN) return false;
  const k = P.closed ? (((s % P.length) + P.length) % P.length) / STEP : s / STEP;
  return Math.abs(P.TURN[Math.max(0, Math.min(P.count - 1, Math.floor(k)))]) > 0.01;
}

// The careful speed at distance s along a path.
function speedAt(P, s) {
  const k = P.closed ? (((s % P.length) + P.length) % P.length) / STEP : s / STEP;
  return P.V[Math.max(0, Math.min(P.count - 1, Math.floor(k)))];
}

// Would moving `ds` further bring the car within HARD_GAP of anybody ahead of its middle, or
// any closer than SIDE_GAP to anybody beside it (a turning car swings its tail)?
function tooClose(c, ds, people) {
  poseAt(c, c.s + ds, c.off, spot);
  const sn = Math.sin(spot.yaw);
  const cs = Math.cos(spot.yaw);
  const nx = spot.x;
  const nz = spot.z;
  for (let k = 0; k < people.n; k++) {
    const dx = people.x[k] - nx;
    const dz = people.z[k] - nz;
    const f = dx * sn + dz * cs; // forwards
    const l = dx * cs - dz * sn; // sideways
    const side = sideOf(people, k);
    if (f > 0 && f < c.L / 2 + HARD_GAP && Math.abs(l) < c.W / 2 + side) return true;
    const now = boxGap(c.x, c.z, c.yaw, c.L, c.W, people.x[k], people.z[k]);
    if (now > 1.5) continue;
    const then = Math.hypot(Math.max(0, Math.abs(f) - c.L / 2), Math.max(0, Math.abs(l) - c.W / 2));
    if (then < side && then < now) return true;
  }
  return false;
}

// How far a point is outside a turned box.
function boxGap(cx, cz, yaw, L, W, x, z) {
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  const f = (x - cx) * sn + (z - cz) * cs;
  const l = (x - cx) * cs - (z - cz) * sn;
  return Math.hypot(Math.max(0, Math.abs(f) - L / 2), Math.max(0, Math.abs(l) - W / 2));
}

// Would swinging back to `off` bring its side within SIDE_GAP of anybody beside it?
function sideClose(c, off, people) {
  poseAt(c, c.s, off, spot);
  const sn = Math.sin(spot.yaw);
  const cs = Math.cos(spot.yaw);
  for (let k = 0; k < people.n; k++) {
    const dx = people.x[k] - spot.x;
    const dz = people.z[k] - spot.z;
    const f = dx * sn + dz * cs;
    const l = dx * cs - dz * sn;
    if (Math.abs(f) < c.L / 2 + HARD_GAP && Math.abs(l) < c.W / 2 + sideOf(people, k)) return true;
  }
  return false;
}

// Push a point out of a turned box (a car), for the player. Returns true if it moved it.
// `out` gets the new x, z. `pad` is the walker's radius.
export function outOfBox(cx, cz, yaw, L, W, x, z, pad, out) {
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  const dx = x - cx;
  const dz = z - cz;
  const f = dx * sn + dz * cs;
  const l = dx * cs - dz * sn;
  const hf = L / 2 + pad;
  const hl = W / 2 + pad;
  if (Math.abs(f) >= hf || Math.abs(l) >= hl) return false;
  // Out by the nearest side.
  let nf = f;
  let nl = l;
  if (hf - Math.abs(f) < hl - Math.abs(l)) nf = Math.sign(f || 1) * hf;
  else nl = Math.sign(l || 1) * hl;
  out.x = cx + nf * sn + nl * cs;
  out.z = cz + nf * cs - nl * sn;
  return true;
}

// The hours, from the table in src/data/traffic.js. `day` is the day number (1 a Monday); without
// one it is taken as a working day.
const dayKind = (day) => (Number.isFinite(day) && (((Math.floor(day) - 1) % 7) + 7) % 7 >= 5 ? 'weekend' : 'workday');
const clock = (minutes) => ((Number(minutes) || 0) % 1440 + 1440) % 1440;

// A share 0..1 from a list of [minute, share] points, straight lines between them.
export function shareAt(points, minutes) {
  const n = clock(minutes);
  if (!points || !points.length) return 0;
  if (n <= points[0][0]) return points[0][1];
  for (let i = 0; i < points.length - 1; i++) {
    const [m0, a] = points[i];
    const [m1, b] = points[i + 1];
    if (n >= m0 && n <= m1) return m1 > m0 ? a + ((b - a) * (n - m0)) / (m1 - m0) : b;
  }
  return points[points.length - 1][1];
}

// How many of `most` ordinary cars are out: plenty while people go to and from work, a few at
// lunch, almost none while they are at work, none late at night.
export function carsWanted(minutes, most, day) {
  return Math.round(most * shareAt(TRAFFIC_HOURS[dayKind(day)].cars, minutes));
}

// Is the one vehicle with this job out now? ('sweeper', 'delivery', 'black', 'bus')
export function jobOut(job, minutes, day) {
  const n = clock(minutes);
  const spans = TRAFFIC_HOURS[dayKind(day)][job] || [];
  for (const [from, to, on = 0, off = 0] of spans) {
    const inside = from <= to ? n >= from && n < to : n >= from || n < to;
    if (!inside) continue;
    if (!on) return true;
    // Now and then: out `on` minutes in every `on + off`.
    return (n - from + 1440) % (on + off) < on;
  }
  return false;
}

// How many cars are parked at the kerbs, of `most`: more when people are at home.
export function parkedWanted(minutes, most, day) {
  return Math.max(1, Math.round(most * shareAt(TRAFFIC_HOURS[dayKind(day)].parked, minutes)));
}

// When the next bus comes: every 80 s for somebody waiting near the stop, now and then otherwise.
export const BUS_NEAR = 40;
export function busWait(near, rng) {
  return near ? 80 : 160 + rng() * 120;
}
