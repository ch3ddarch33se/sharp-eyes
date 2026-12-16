// A way on foot from one place to another, round whatever stands in between.
//
//   createWayfinder({ open }) where open(x, z) says whether somebody can stand there.
//     straight(ax, az, bx, bz, short)  is the straight line open? (`short`: stop that far before b)
//     path(ax, az, bx, bz)             the turns to take, the last one as close to b as anybody can
//                                      stand; null when there is no way, or only a very long one
//
// Nothing is worked out in advance: each square of ground is looked at once, when it is first
// needed, and remembered.

const CELL = 0.4; // metres; a person is 0.6 wide
const STEP = 0.15; // how closely a straight line is checked
const NEAR = 4; // how many squares round a blocked start or end to look for a free one
const MAX_SQUARES = 9000; // gives up after this many: about 40 m in every direction
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function createWayfinder({ open }) {
  const known = new Map();
  const key = (i, j) => (i + 4096) * 8192 + (j + 4096);
  const middle = (i) => (i + 0.5) * CELL;
  function free(i, j) {
    const k = key(i, j);
    let v = known.get(k);
    if (v === undefined) {
      v = !!open(middle(i), middle(j));
      known.set(k, v);
    }
    return v;
  }

  function straight(ax, az, bx, bz, short = 0) {
    const d = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(d / STEP);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if ((1 - t) * d < short) break;
      if (!open(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
    }
    return true;
  }

  // The free square nearest to a point.
  function square(x, z) {
    const ci = Math.floor(x / CELL);
    const cj = Math.floor(z / CELL);
    let best = null;
    let bestD = Infinity;
    for (let i = ci - NEAR; i <= ci + NEAR; i++) {
      for (let j = cj - NEAR; j <= cj + NEAR; j++) {
        const d = Math.hypot(middle(i) - x, middle(j) - z);
        if (d >= bestD || !free(i, j)) continue;
        best = { i, j };
        bestD = d;
      }
    }
    return best;
  }

  function path(ax, az, bx, bz) {
    const a = square(ax, az);
    const b = square(bx, bz);
    if (!a || !b) return null;
    // A*: squares nearest to the goal first, never cutting a corner.
    const goal = key(b.i, b.j);
    const guess = (i, j) => Math.hypot(i - b.i, j - b.j);
    const best = new Map([[key(a.i, a.j), 0]]);
    const from = new Map();
    const heap = [];
    push(heap, guess(a.i, a.j), a.i, a.j);
    const done = new Set();
    let found = false;
    while (heap.length) {
      const { i, j } = pop(heap);
      const k = key(i, j);
      if (done.has(k)) continue;
      if (k === goal) {
        found = true;
        break;
      }
      done.add(k);
      if (done.size > MAX_SQUARES) return null;
      const g = best.get(k);
      for (const [di, dj] of SIDES) {
        const ni = i + di;
        const nj = j + dj;
        if (!free(ni, nj) || (di && dj && !(free(ni, j) && free(i, nj)))) continue;
        const nk = key(ni, nj);
        const ng = g + (di && dj ? Math.SQRT2 : 1);
        if (ng >= (best.get(nk) ?? Infinity)) continue;
        best.set(nk, ng);
        from.set(nk, [i, j]);
        push(heap, ng + guess(ni, nj), ni, nj);
      }
    }
    if (!found) return null;
    const squares = [[b.i, b.j]];
    for (let at = from.get(goal); at; at = from.get(key(at[0], at[1]))) squares.push(at);
    const points = squares.reverse().map(([i, j]) => ({ x: middle(i), z: middle(j) }));
    // Only the turns: from each point, straight to the last one that can be walked to directly.
    const out = [];
    let here = { x: ax, z: az };
    let n = 0;
    while (n < points.length) {
      let far = n;
      for (let m = points.length - 1; m > n; m--) {
        if (!straight(here.x, here.z, points[m].x, points[m].z)) continue;
        far = m;
        break;
      }
      here = points[far];
      out.push(here);
      n = far + 1;
    }
    return out;
  }

  return { straight, path };
}

// A small binary heap: the lowest score on top.
function push(heap, score, i, j) {
  let n = heap.length;
  heap.push({ score, i, j });
  while (n > 0) {
    const up = (n - 1) >> 1;
    if (heap[up].score <= heap[n].score) break;
    [heap[up], heap[n]] = [heap[n], heap[up]];
    n = up;
  }
}

function pop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let n = 0;
    for (;;) {
      const l = 2 * n + 1;
      const r = l + 1;
      let m = n;
      if (l < heap.length && heap[l].score < heap[m].score) m = l;
      if (r < heap.length && heap[r].score < heap[m].score) m = r;
      if (m === n) break;
      [heap[m], heap[n]] = [heap[n], heap[m]];
      n = m;
    }
  }
  return top;
}
