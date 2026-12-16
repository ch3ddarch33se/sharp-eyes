// Rectangles on the ground, sorted into squares, so that a question about one place only looks at
// the few that are near it. The city has thousands of them. Pure: no rendering.
//
//   const grid = createRectGrid(rects, 8);     rects: [{ minX, maxX, minZ, maxZ }], read live
//   grid.at(x, z)                              those whose square holds the point (maybe not touching it)
//   grid.near(minX, maxX, minZ, maxZ, out)     those that may touch the box, in the order they were given
//   grid.refresh()                             look whether any has moved since: -> how many had
//
// A rectangle may be moved (a door that opens, a chair that stands somewhere else today), and more
// may be added to the list: call refresh() before asking, once a frame is enough. One that has
// ever moved is looked at every time from then on, wherever it is.

const AWAY = 1e5; // further than any city is wide: not sorted, always looked at

export function createRectGrid(rects, size = 8) {
  const key = (i, j) => (i + 2048) * 4096 + (j + 2048);
  const at = (v) => Math.floor(v / size);
  const cells = new Map(); // square -> the numbers of the rectangles that touch it
  let lists = new Map(); // the same with the loose ones, as rectangles, in order
  let loose = []; // numbers: away, or moved at some time
  let away = [];
  let was = new Float64Array(0); // where each one was last seen
  let marks = new Uint32Array(0);
  let count = 0;
  let mark = 0;

  const found = [];
  const byOrder = (a, b) => a - b;
  const far = (v) => !(Math.abs(v) < AWAY);

  function note(n) {
    const r = rects[n];
    const k = n * 4;
    was[k] = r.minX;
    was[k + 1] = r.maxX;
    was[k + 2] = r.minZ;
    was[k + 3] = r.maxZ;
  }
  function list() {
    away = loose.map((n) => rects[n]);
    lists = new Map([...cells].map(([k, ids]) => [k, [...new Set([...ids, ...loose])].sort(byOrder).map((n) => rects[n])]));
  }
  // Sort them all, from where they are now. `kept`: the ones that are known to move.
  function sort(kept = []) {
    count = rects.length;
    cells.clear();
    loose = kept.slice();
    was = new Float64Array(count * 4);
    marks = new Uint32Array(count);
    mark = 0;
    const moves = new Set(kept);
    for (let n = 0; n < count; n++) {
      note(n);
      if (moves.has(n)) continue;
      const r = rects[n];
      if (far(r.minX) || far(r.maxX) || far(r.minZ) || far(r.maxZ)) {
        loose.push(n);
        continue;
      }
      for (let i = at(r.minX); i <= at(r.maxX); i++) {
        for (let j = at(r.minZ); j <= at(r.maxZ); j++) {
          const k = key(i, j);
          const c = cells.get(k);
          if (c) c.push(n);
          else cells.set(k, [n]);
        }
      }
    }
    list();
  }
  sort();

  return {
    rects,
    refresh() {
      if (rects.length !== count) {
        sort(rects.length > count ? loose : []);
        return rects.length;
      }
      let moved = 0;
      let fresh = false;
      for (let n = 0, k = 0; n < count; n++, k += 4) {
        const r = rects[n];
        if (r.minX === was[k] && r.maxX === was[k + 1] && r.minZ === was[k + 2] && r.maxZ === was[k + 3]) continue;
        moved += 1;
        note(n);
        if (loose.includes(n)) continue;
        loose.push(n);
        fresh = true;
      }
      if (fresh) list();
      return moved;
    },
    at: (x, z) => lists.get(key(at(x), at(z))) || away,
    near(minX, maxX, minZ, maxZ, out = []) {
      out.length = 0;
      found.length = 0;
      mark += 1;
      const i1 = at(maxX);
      const j1 = at(maxZ);
      for (let i = at(minX); i <= i1; i++) {
        for (let j = at(minZ); j <= j1; j++) {
          const c = cells.get(key(i, j));
          if (!c) continue;
          for (let q = 0; q < c.length; q++) {
            if (marks[c[q]] === mark) continue;
            marks[c[q]] = mark;
            found.push(c[q]);
          }
        }
      }
      for (let q = 0; q < loose.length; q++) {
        if (marks[loose[q]] === mark) continue;
        marks[loose[q]] = mark;
        found.push(loose[q]);
      }
      if (found.length > 1) found.sort(byOrder);
      for (let q = 0; q < found.length; q++) out.push(rects[found[q]]);
      return out;
    },
  };
}
