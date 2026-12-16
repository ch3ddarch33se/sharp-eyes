// How somebody on foot picks their next step, like a person on a pavement: they look a few
// seconds ahead, see where they and everybody near them will be, and bend their way early and
// gently round them, keeping to the side they first chose.
//
//   const s = createSteer();
//   s.clear();
//   s.add(x, z, vx, vz, gap, weight, hard, isPlayer)   once for each neighbour
//   s.solve(me, ok, out)
//
// me:  { x, z, vx, vz, gx, gz, speed, side, dt, horizon }
//      (gx, gz) is the unit direction they want to go, speed how fast; side is the side the player
//      is passed on (+1: player on their right, -1: on their left, 0: not chosen yet).
// ok(vx, vz): may this velocity be taken (ground, walls, cars, road)? Asked lazily, best first.
// out: { vx, vz, side, dmin, free }  the velocity picked, the side now chosen, the closest
//      approach to the player it leads to, and whether the plain way was free.
//
// Pure maths, no allocation per call. Metres and seconds; the ground is (x, z).

// Directions tried, off the wanted way (radians), and fractions of the wanted speed.
const FAN = [0, 0.2, -0.2, 0.4, -0.4, 0.65, -0.65, 0.95, -0.95, 1.3, -1.3, 1.75, -1.75];
const SPEEDS = [1, 0.7, 0.4];
const COS = FAN.map(Math.cos);
const SIN = FAN.map(Math.sin);
const NC = FAN.length * SPEEDS.length + 2; // and a step straight back, and standing still

const W_GOAL = 1.0; // away from the wanted velocity
const W_TURN = 0.5; // change from the present velocity
const W_HIT = 4.0; // a closest approach inside somebody's gap
const W_CLOSE = 1.5; // closing in on somebody already too near
const W_SIDE = 2.5; // passing the player on the other side from the one chosen
const W_RIGHT = 0.25; // a slight wish to keep to the right, so two people meeting choose alike

const OPEN_T = 0.5; // s: how far ahead a gap that is opening is judged

export const ACCEL = 3.0; // m/s per second, at most
export const TURN = 3.5; // radians a second, at most (about 200 degrees)

export function createSteer({ max = 24 } = {}) {
  const S = 8;
  const nb = new Float64Array(max * S); // x z vx vz gap weight hard player
  let n = 0;
  const cvx = new Float64Array(NC);
  const cvz = new Float64Array(NC);
  const score = new Float64Array(NC);
  const lat = new Float64Array(NC); // the player's place to the side at the closest approach
  const dmin = new Float64Array(NC);

  function clear() {
    n = 0;
  }
  function add(x, z, vx, vz, gap, weight, hard = 0, isPlayer = false) {
    if (n >= max) return false;
    const o = n * S;
    nb[o] = x;
    nb[o + 1] = z;
    nb[o + 2] = vx;
    nb[o + 3] = vz;
    nb[o + 4] = gap;
    nb[o + 5] = weight;
    nb[o + 6] = hard;
    nb[o + 7] = isPlayer ? 1 : 0;
    n++;
    return true;
  }

  function solve(me, ok, out) {
    const { x, z, gx, gz } = me;
    const speed = Math.max(0, me.speed);
    const H = me.horizon || 3;
    const dt = me.dt || 0.05;
    // The candidates.
    let k = 0;
    for (let s = 0; s < SPEEDS.length; s++) {
      const v = speed * SPEEDS[s];
      for (let f = 0; f < FAN.length; f++) {
        cvx[k] = (gx * COS[f] - gz * SIN[f]) * v;
        cvz[k] = (gz * COS[f] + gx * SIN[f]) * v;
        k++;
      }
    }
    // A step straight back from the nearest who is too near (or from the way ahead).
    let bx = -gx;
    let bz = -gz;
    let near = Infinity;
    for (let j = 0; j < n; j++) {
      const o = j * S;
      const dx = x - nb[o];
      const dz = z - nb[o + 1];
      const d = Math.hypot(dx, dz);
      if (d < nb[o + 4] && d < near && d > 1e-6) {
        near = d;
        bx = dx / d;
        bz = dz / d;
      }
    }
    cvx[k] = bx * 0.45;
    cvz[k] = bz * 0.45;
    k++;
    cvx[k] = 0;
    cvz[k] = 0;
    const STILL = k;
    k++;

    const goalNorm = 1 / Math.max(speed * speed, 0.25);
    const rx0 = -gz; // their right, as they mean to go
    const rz0 = gx;
    for (let c = 0; c < k; c++) {
      const vx = cvx[c];
      const vz = cvz[c];
      const ex = vx - gx * speed;
      const ez = vz - gz * speed;
      let sc = (ex * ex + ez * ez) * goalNorm * W_GOAL;
      const tx = vx - me.vx;
      const tz = vz - me.vz;
      sc += (tx * tx + tz * tz) * goalNorm * W_TURN;
      const nx = x + vx * dt;
      const nz = z + vz * dt;
      let pl = 0;
      let pd = Infinity;
      for (let j = 0; j < n && sc < Infinity; j++) {
        const o = j * S;
        const rx = nb[o] - x;
        const rz = nb[o + 1] - z;
        const wx = nb[o + 2] - vx;
        const wz = nb[o + 3] - vz;
        const gap = nb[o + 4];
        const wt = nb[o + 5];
        const d0 = Math.hypot(rx, rz);
        // Never nearer than `hard` by their own step.
        const hard = nb[o + 6];
        if (hard > 0 && c !== STILL) {
          const d1 = Math.hypot(nb[o] - nx, nb[o + 1] - nz);
          if (d1 < hard && d1 < d0 - 1e-6) {
            sc = Infinity;
            break;
          }
        }
        const ww = wx * wx + wz * wz;
        const rw = rx * wx + rz * wz;
        let t = ww > 1e-9 ? -rw / ww : 0;
        if (t < 0) t = 0;
        else if (t > H) t = H;
        const cx = rx + wx * t;
        const cz = rz + wz * t;
        const dc = Math.hypot(cx, cz);
        // Already too near and drawing apart: what counts is how near they will still be in a
        // moment, so that stepping away scores better than standing there.
        let dh = dc;
        if (t === 0 && d0 < gap && rw > 0) dh = Math.hypot(rx + wx * OPEN_T, rz + wz * OPEN_T);
        if (dh < gap) sc += wt * W_HIT * ((gap - dh) / gap) * (0.25 + (0.75 * (H - t)) / H);
        if (d0 < gap && rw < 0) sc += (wt * W_CLOSE * (-rw / (d0 || 1e-3)) * (gap - d0)) / gap;
        const isP = nb[o + 7] > 0;
        if (dc < gap * 1.5) {
          const side = cx * rx0 + cz * rz0; // >0: they are on the right at the closest approach
          if (isP) {
            if (dc < pd) {
              pd = dc;
              pl = side;
            }
            if (Math.abs(side) > 0.05) {
              if (me.side && Math.sign(side) !== me.side) sc += W_SIDE * wt;
              else if (!me.side && side > 0) sc += W_RIGHT;
            }
          } else if (side > 0.05) sc += W_RIGHT * wt;
        }
      }
      score[c] = sc;
      lat[c] = pl;
      dmin[c] = pd;
    }
    // The best that may be taken.
    const plain = score[0];
    let pick = STILL;
    for (let tries = 0; tries < k; tries++) {
      let best = -1;
      let bs = Infinity;
      for (let c = 0; c < k; c++) {
        if (score[c] < bs) {
          bs = score[c];
          best = c;
        }
      }
      if (best < 0) break;
      if (best === STILL || ok(cvx[best], cvz[best])) {
        pick = best;
        break;
      }
      score[best] = Infinity;
    }
    out.vx = cvx[pick];
    out.vz = cvz[pick];
    out.dmin = dmin[pick];
    out.free = pick === 0 && plain === score[0] && dmin[0] === Infinity;
    out.side = me.side;
    if (!me.side && Math.abs(lat[pick]) > 0.05 && dmin[pick] < Infinity) out.side = lat[pick] > 0 ? 1 : -1;
    return out;
  }

  return { clear, add, solve, get count() {
    return n;
  } };
}

// From the present velocity toward the wanted one, no faster than ACCEL and, while walking,
// turning no faster than TURN. Leaves the result in out.vx, out.vz.
export function smooth(vx, vz, wx, wz, dt, out, accel = ACCEL, turn = TURN) {
  let dx = wx - vx;
  let dz = wz - vz;
  const dv = Math.hypot(dx, dz);
  const most = accel * dt;
  if (dv > most) {
    dx *= most / dv;
    dz *= most / dv;
  }
  let nx = vx + dx;
  let nz = vz + dz;
  const s0 = Math.hypot(vx, vz);
  const s1 = Math.hypot(nx, nz);
  if (s0 > 0.3 && s1 > 0.3) {
    const a = Math.atan2(vx * nz - vz * nx, vx * nx + vz * nz);
    const lim = turn * dt;
    if (Math.abs(a) > lim) {
      const r = Math.sign(a) * lim;
      const c = Math.cos(r);
      const s = Math.sin(r);
      const ux = vx / s0;
      const uz = vz / s0;
      nx = (ux * c - uz * s) * s1;
      nz = (uz * c + ux * s) * s1;
    }
  }
  out.vx = nx;
  out.vz = nz;
  return out;
}
