// The traffic's rules, with no scene: paths along the lanes, cars that follow each other, slow
// for corners and stop for anybody in their way. Pure and deterministic, tested in
// tests/traffic.test.js; src/scenes/props/traffic.js draws it.
//
// A path is a line through lane corners with every corner rounded off, sampled every STEP
// metres. A car is a point at distance `s` along its path, facing along it. Nothing here
// allocates once the cars exist.

export const STEP = 0.5; // metres between samples of a path

const ACCEL = 1.6; // metres a second, per second, gathering speed
const BRAKE = 4.5; // braking for something seen in good time
const SIDE_GRIP = 1.6; // how hard a careful driver takes a corner (m/s/s sideways)
const LOOK = 20; // metres of road ahead a driver watches
export const PERSON_ROOM = 0.5; // how far to the side of a car a person still counts as in its way
export const PERSON_GAP = 2.2; // where a car stops short of a person
export const HARD_GAP = 0.7; // never closer than this to a person ahead, braking or not
export const SIDE_GAP = 0.35; // nor this close beside one
const SWING_IN = 1.1; // how far a car will swing toward the middle line to pass somebody
const SWING_OUT = 0.75; // and toward the kerb
const MAX_BANDS = 12;
const bands = { n: 0, lo: new Float32Array(MAX_BANDS), hi: new Float32Array(MAX_BANDS), d: new Float32Array(MAX_BANDS), k: new Int16Array(MAX_BANDS) };
const CAR_GAP = 1.4; // bumper to bumper, queueing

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
  // The careful speed at every sample, then braking for the corners ahead in good time.
  const V = new Float32Array(count);
  for (let i = 0; i < count; i++) V[i] = K[i] > 0 ? Math.sqrt(SIDE_GRIP / K[i]) : 99;
  for (let pass = 0; pass < (closed ? 2 : 1); pass++) {
    for (let i = count - 2 + (closed ? 1 : 0); i >= 0; i--) {
      const next = V[(i + 1) % count];
      V[i] = Math.min(V[i], Math.sqrt(next * next + 2 * (BRAKE * 0.5) * STEP));
    }
  }
  return { X: Float32Array.from(X), Z: Float32Array.from(Z), YAW, V, count, length: count * STEP, closed, zebras: [] };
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

// A car: what the rules need. `L` long, `W` wide, `cruise` its usual speed in m/s.
export function makeCar(path, s, { L = 4.2, W = 1.8, cruise = 6 } = {}) {
  return {
    path,
    s,
    v: 0,
    L,
    W,
    cruise,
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
  };
}

const spot = { x: 0, z: 0, yaw: 0 };

// Distance along a closed path from a to b going forwards (b behind a: a long way).
function along(path, a, b) {
  const d = b - a;
  if (!path.closed) return d;
  const L = path.length;
  return ((d % L) + L) % L;
}

// One step of every car. `people` is { n, x: Float32Array, z: Float32Array } (index 0 may be the
// player), `busy` is an array of zebra ids with somebody on or about to step onto them.
export function stepCars(cars, dt, people, busy) {
  if (!(dt > 0)) return;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (!c.on) continue;
    pathAt(c.path, c.s, spot);
    c.x = spot.x + Math.cos(spot.yaw) * c.off;
    c.z = spot.z - Math.sin(spot.yaw) * c.off;
    c.yaw = spot.yaw;
  }
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (!c.on) continue;
    const P = c.path;
    const front = c.s + c.L / 2;
    const look = Math.min(LOOK, 4 + (c.v * c.v) / (2 * BRAKE) + c.v * 1.2);
    let gap = 99;
    c.forPerson = -1;
    c.blocker = -1;
    // People: anyone close to the road ahead, beside the bonnet included. A car may swing a
    // little to either side within its road to pass somebody slowly (never the player: for the
    // player it always stops). Each person rules out a band of swings; the smallest swing left
    // over is taken, and if there is none the car stops short of the nearest.
    const reach = c.W / 2 + PERSON_ROOM;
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
    const tryOff = (o) => {
      if (o < -SWING_OUT || o > SWING_IN) return;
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
      for (let d = 0; d <= look + o.L / 2; d += 1) {
        pathAt(P, front + d, spot);
        const dx = o.x - spot.x;
        const dz = o.z - spot.z;
        if (dx * dx + dz * dz < room * room) {
          // Only what is in front of us: its middle must be further on than ours.
          const fwd = (o.x - c.x) * Math.sin(c.yaw) + (o.z - c.z) * Math.cos(c.yaw);
          if (fwd > 0) {
            const g = d - o.L / 2 - CAR_GAP;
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
    // Zebras with somebody at them: stop before the stripes.
    for (const zb of P.zebras) {
      if (!busy[zb.id]) continue;
      const d = along(P, front, zb.s0);
      if (d < 0 || d > look + 2) continue;
      // Already over the line: carry on across rather than stop on the stripes.
      if (along(P, c.s - c.L / 2, zb.s1) < c.L) continue;
      const g = d - 0.8;
      if (g < gap) gap = g;
    }
    if (c.stopAt >= 0) {
      const g = along(P, front, c.stopAt);
      if (g < gap && g < 60) gap = g;
    }
    if (c.hold) gap = 0;
    c.ahead = gap;

    // The speed it wants: its own, the corner's, and what it can stop in.
    const corner = P.V[Math.max(0, Math.min(P.count - 1, Math.floor((((c.s % P.length) + P.length) % P.length) / STEP)))];
    let want = Math.min(c.cruise, corner, Math.sqrt(2 * BRAKE * Math.max(0, gap)));
    if (gap <= 0.05) want = 0;
    if (want > c.v) c.v = Math.min(want, c.v + ACCEL * dt);
    else c.v = Math.max(want, c.v - BRAKE * 2 * dt);

    // Whatever the speed says, never move into a person.
    let ds = c.v * dt;
    if (ds > 0 && tooClose(c, ds, people)) {
      ds = 0;
      c.v = 0;
    }
    c.s += ds;
    c.roll += ds;
    // Swing out, or back in, slowly; never back in onto somebody.
    const toward = c.offWant > c.off ? Math.min(c.offWant, c.off + 0.9 * dt) : Math.max(c.offWant, c.off - 0.6 * dt);
    if (!sideClose(c, toward, people)) c.off = toward;
    // Where it is now, for the others this step and for keeping the player out of it.
    pathAt(P, c.s, spot);
    c.x = spot.x + Math.cos(spot.yaw) * c.off;
    c.z = spot.z - Math.sin(spot.yaw) * c.off;
    c.yaw = spot.yaw;
    if (P.closed) c.s = ((c.s % P.length) + P.length) % P.length;
  }
}

// Would moving `ds` further bring the car within HARD_GAP of anybody ahead of its middle, or
// any closer than SIDE_GAP to anybody beside it (a turning car swings its tail)?
function tooClose(c, ds, people) {
  pathAt(c.path, c.s + ds, spot);
  const sn = Math.sin(spot.yaw);
  const cs = Math.cos(spot.yaw);
  const nx = spot.x + cs * c.off;
  const nz = spot.z - sn * c.off;
  for (let k = 0; k < people.n; k++) {
    const dx = people.x[k] - nx;
    const dz = people.z[k] - nz;
    const f = dx * sn + dz * cs; // forwards
    const l = dx * cs - dz * sn; // sideways
    if (f > 0 && f < c.L / 2 + HARD_GAP && Math.abs(l) < c.W / 2 + SIDE_GAP) return true;
    const now = boxGap(c.x, c.z, c.yaw, c.L, c.W, people.x[k], people.z[k]);
    if (now > 1.5) continue;
    const then = Math.hypot(Math.max(0, Math.abs(f) - c.L / 2), Math.max(0, Math.abs(l) - c.W / 2));
    if (then < SIDE_GAP && then < now) return true;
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
  pathAt(c.path, c.s, spot);
  const sn = Math.sin(spot.yaw);
  const cs = Math.cos(spot.yaw);
  for (let k = 0; k < people.n; k++) {
    const dx = people.x[k] - spot.x;
    const dz = people.z[k] - spot.z;
    const f = dx * sn + dz * cs;
    const l = dx * cs - dz * sn - off;
    if (Math.abs(f) < c.L / 2 + HARD_GAP && Math.abs(l) < c.W / 2 + SIDE_GAP) return true;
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

// How many cars are out at this time of day: busy by day, fewer in the evening, one or two at night.
export function carsWanted(minutes, most) {
  const n = ((Number(minutes) || 0) % 1440 + 1440) % 1440;
  if (n >= 7 * 60 && n < 19 * 60) return most;
  if (n >= 6 * 60 && n < 7 * 60) return Math.ceil(most / 2);
  if (n >= 19 * 60 && n < 22 * 60) return Math.max(2, Math.ceil(most / 2));
  return Math.min(2, most);
}

// When the next bus comes: every 80 s for somebody waiting near the stop, now and then otherwise.
export const BUS_NEAR = 40;
export function busWait(near, rng) {
  return near ? 80 : 160 + rng() * 120;
}
