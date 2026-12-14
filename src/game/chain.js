// The shape of the hallway, seen from above. Pure maths, tested with `npm test`.
//
// The hallway is a chain of identical cells, each one step up a staircase:
//
//                      +--------+
//                      | main 1 |
//       +--------------+        |
//       |  bar 0  ......        |      main  the long corridor, W wide and L long
//       |        +-------------+       bar   W deep: a corner square, a connector D long,
//       | main 0 |                           and the next cell's corner square
//       |        |
//
// "x" is east and "w" is north (the scene uses z = -w). Cell 0's main corridor is centred
// on x = 0 and runs from w = 0 to w = L. Each cell is the last one moved by (TX, TW).
// The whole chain lands on itself when turned half a turn about the middle of any main
// corridor, which is what lets a lap be walked from either end and be "the same hallway".
//
// Walls block every view here, so "can the player see that?" is a real question with an
// exact answer: a straight line that never leaves the floor.

const inside = (r, x, w, slack = 0) => x >= r.x0 - slack && x <= r.x1 + slack && w >= r.w0 - slack && w <= r.w1 + slack;

export function createChain({ L, W = 3, D = 6 } = {}) {
  if (!(L > 0)) throw new Error('chain needs a corridor length');
  const TX = W + D;
  const TW = L + W;
  const P = L + 2 * W + D; // metres walked along the middle of the floor from one cell to the next
  const MID = W / 2 + D / 2; // the middle of a connector is this far east (or west) of the main corridor

  const main = (k) => ({ x0: k * TX - W / 2, x1: k * TX + W / 2, w0: k * TW, w1: k * TW + L });
  const bar = (k) => ({ x0: k * TX - W / 2, x1: k * TX + W / 2 + D + W, w0: k * TW + L, w1: k * TW + L + W });

  // The floor of cells `from`..`to` as overlapping rectangles: each main corridor is run on
  // through the corner squares at both its ends, so the pieces overlap where they join.
  // `margin` shrinks every piece on all sides (how close a body may come to a wall).
  function floor(from = -1, to = 1, margin = 0) {
    const out = [];
    for (let k = from; k <= to; k++) {
      const m = main(k);
      out.push({ x0: m.x0 + margin, x1: m.x1 - margin, w0: m.w0 - W + margin, w1: m.w1 + W - margin });
      const b = bar(k);
      out.push({ x0: b.x0 + margin, x1: b.x1 - margin, w0: b.w0 + margin, w1: b.w1 - margin });
    }
    return out;
  }

  // The nearest point to (x, w) that is on the floor made of `rects`. Walking into a wall
  // therefore slides along it.
  function keepIn(x, w, rects) {
    let best = null;
    let bestD = Infinity;
    for (const r of rects) {
      if (!(r.x1 >= r.x0 && r.w1 >= r.w0)) continue;
      const cx = Math.max(r.x0, Math.min(r.x1, x));
      const cw = Math.max(r.w0, Math.min(r.w1, w));
      const d = (cx - x) * (cx - x) + (cw - w) * (cw - w);
      if (d === 0) return { x, w };
      if (d < bestD) {
        bestD = d;
        best = { x: cx, w: cw };
      }
    }
    return best || { x, w };
  }

  const wide = floor(-2, 2); // the floor as far as anyone in cell 0 could ever see

  // Can a point at `a` see a point at `b`? True when the straight line between them stays
  // over the floor all the way. (The parts of the line inside each rectangle are found
  // exactly, then checked to cover the whole line.)
  function sees(a, b, rects = wide) {
    const dx = b.x - a.x;
    const dw = b.w - a.w;
    const spans = [];
    for (const r of rects) {
      let t0 = 0;
      let t1 = 1;
      let ok = true;
      for (const [p, d, lo, hi] of [
        [a.x, dx, r.x0, r.x1],
        [a.w, dw, r.w0, r.w1],
      ]) {
        if (Math.abs(d) < 1e-12) {
          if (p < lo || p > hi) ok = false;
        } else {
          const ta = (lo - p) / d;
          const tb = (hi - p) / d;
          t0 = Math.max(t0, Math.min(ta, tb));
          t1 = Math.min(t1, Math.max(ta, tb));
        }
        if (!ok || t0 > t1) {
          ok = false;
          break;
        }
      }
      if (ok) spans.push([t0, t1]);
    }
    spans.sort((p, q) => p[0] - q[0]);
    let reach = 0;
    for (const [t0, t1] of spans) {
      if (t0 > reach + 1e-9) return false;
      reach = Math.max(reach, t1);
      if (reach >= 1) return true;
    }
    return reach >= 1 - 1e-9;
  }

  // The corners a view can be cut off by: the places where the floor's edge turns outward,
  // so that there is floor on three sides of the point and wall on the fourth. Found from
  // the rectangles themselves (they overlap, so these are mostly where two of their edges
  // cross, not corners of any one of them).
  const turnsOf = new WeakMap();
  function corners(rects = wide) {
    if (turnsOf.has(rects)) return turnsOf.get(rects);
    const on = (x, w) => rects.some((r) => inside(r, x, w));
    const seen = new Set();
    const out = [];
    const e = 1e-4;
    for (const a of rects) {
      for (const x of [a.x0, a.x1]) {
        for (const b of rects) {
          for (const w of [b.w0, b.w1]) {
            // Does a's upright edge at x meet b's level edge at w?
            if (w < a.w0 || w > a.w1 || x < b.x0 || x > b.x1) continue;
            const key = `${x.toFixed(6)},${w.toFixed(6)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            let sides = 0;
            for (const sx of [-e, e]) for (const sw of [-e, e]) if (on(x + sx, w + sw)) sides += 1;
            if (sides === 3) out.push({ x, w });
          }
        }
      }
    }
    turnsOf.set(rects, out);
    return out;
  }

  // Can a point at `a` see any part of a body standing at `b`? The body is taken to be a
  // disc of `radius`, a little bigger than the person (shoulders, a swinging arm), standing
  // clear of the walls. (A point inside a wall is never seen: the line to it leaves the
  // floor.) Three things are tried:
  //   its middle;
  //   `n` points round its edge, which catches a body showing past one corner: the part
  //   that shows is then wider than the gap between two of those points;
  //   and the lines of sight that just graze each corner in `turns`. A view between two
  //   corners can be a strip thinner than that gap, but its edges are always such lines,
  //   so a point just to either side of each one, where it enters the disc, settles it.
  const GRAZE = 1e-6; // radians to either side of a corner
  function seesBody(a, b, radius = 0.45, rects = wide, n = 16, turns = corners(rects)) {
    if (sees(a, b, rects)) return true;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      if (sees(a, { x: b.x + Math.cos(t) * radius, w: b.w + Math.sin(t) * radius }, rects)) return true;
    }
    const dx = b.x - a.x;
    const dw = b.w - a.w;
    for (const c of turns) {
      const ex = c.x - a.x;
      const ew = c.w - a.w;
      const e = Math.hypot(ex, ew);
      if (e < 1e-9) continue;
      for (const tilt of [-GRAZE, GRAZE]) {
        const cs = Math.cos(tilt);
        const sn = Math.sin(tilt);
        const ux = (ex * cs - ew * sn) / e; // a line of sight just to one side of the corner
        const uw = (ex * sn + ew * cs) / e;
        const t = dx * ux + dw * uw; // how far along it the body's middle is nearest
        if (t <= 0) continue;
        const off2 = radius * radius - ((dx - ux * t) ** 2 + (dw - uw * t) ** 2);
        if (off2 < 0) continue; // it passes the body by
        // Where it enters the disc (a little way in). If that cannot be seen, nothing
        // farther along the same line can be either.
        const tt = t - Math.sqrt(off2) * 0.9;
        if (sees(a, { x: a.x + ux * tt, w: a.w + uw * tt }, rects)) return true;
      }
    }
    return false;
  }

  // The middle of the floor as a path. `u` is metres along it: 0 at the start of cell 0's
  // main corridor, L at its end, then round the corner, along the bar, round the next
  // corner and into the next main corridor at u = P. Returns the point and the heading
  // (hx, hw) of someone walking toward larger u.
  function path(u) {
    const k = Math.floor((u + W / 2) / P);
    const r = u - k * P; // from -W/2 (the middle of the corner square before this main corridor)
    const ox = k * TX;
    const ow = k * TW;
    if (r <= L + W / 2) return { x: ox, w: ow + r, hx: 0, hw: 1 };
    return { x: ox + (r - L - W / 2), w: ow + L + W / 2, hx: 1, hw: 0 };
  }

  // Roughly how far along that path a point on the floor is.
  function along(x, w) {
    for (let k = -3; k <= 3; k++) {
      const b = bar(k);
      if (inside(b, x, w)) {
        const e = Math.max(0, Math.min(W + D, x - k * TX));
        // In a corner square the path is still running north (or has started to again).
        if (e === 0) return k * P + L + Math.min(W / 2, w - b.w0);
        if (e === W + D) return k * P + L + W / 2 + W + D + Math.max(0, w - (b.w0 + W / 2));
        return k * P + L + W / 2 + e;
      }
    }
    const k = Math.round(x / TX);
    return k * P + (w - k * TW);
  }

  // Standing on the middle line of a connector (where a lap is decided and the next one
  // laid out), how far into a main corridor can anything be seen? `margin` is how close to
  // a wall the eye can get. Everything that changes between laps must be deeper than this.
  function seenDepth(margin = 0) {
    return ((W - margin) * W) / (D / 2);
  }

  return { L, W, D, TX, TW, P, MID, main, bar, floor, keepIn, sees, seesBody, corners, path, along, seenDepth, inside };
}
