// A net of footpaths: named points joined by straight walks. Pure numbers, no Three.js,
// so it can be tested and used by anything that moves people about.
//
// createRoutes({ nodes: { id: { x, z } }, edges: [[a, b], ...] }) ->
//   { nodes, edges, near(x, z), path(a, b, skip), neighbours(id), length(a, b) }
// Edges go both ways. Edges naming a point that does not exist are dropped.

export function createRoutes({ nodes = {}, edges = [] } = {}) {
  const ids = Object.keys(nodes);
  const links = new Map(ids.map((id) => [id, []]));
  const kept = [];
  const dist = (a, b) => Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);

  for (const e of edges) {
    if (!Array.isArray(e)) continue;
    const [a, b] = e;
    if (a === b || !links.has(a) || !links.has(b)) continue;
    if (links.get(a).includes(b)) continue; // listed twice
    links.get(a).push(b);
    links.get(b).push(a);
    kept.push([a, b]);
  }

  // The nearest point of the net to (x, z); '' if the net is empty.
  function near(x, z) {
    let best = '';
    let bd = Infinity;
    for (const id of ids) {
      const d = (nodes[id].x - x) ** 2 + (nodes[id].z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
    return best;
  }

  // Shortest way from a to b as a list of ids, both ends included; [] if there is none. `skip`
  // (optional) is a point to keep away from: somebody is standing there.
  // Dijkstra with a plain scan for the next point: the net is a few hundred points at most.
  function path(a, b, skip = '') {
    if (!links.has(a) || !links.has(b) || b === skip) return [];
    if (a === b) return [a];
    const cost = new Map([[a, 0]]);
    const from = new Map();
    const done = new Set();
    for (;;) {
      let cur = null;
      let cd = Infinity;
      for (const [id, d] of cost) {
        if (!done.has(id) && d < cd) {
          cd = d;
          cur = id;
        }
      }
      if (cur === null) return [];
      if (cur === b) break;
      done.add(cur);
      for (const n of links.get(cur)) {
        if (done.has(n) || n === skip) continue;
        const d = cd + dist(cur, n);
        if (d < (cost.has(n) ? cost.get(n) : Infinity)) {
          cost.set(n, d);
          from.set(n, cur);
        }
      }
    }
    const out = [b];
    while (out[0] !== a) out.unshift(from.get(out[0]));
    return out;
  }

  // Metres along a list of ids (a path).
  function length(list) {
    let s = 0;
    for (let i = 1; i < list.length; i++) s += dist(list[i - 1], list[i]);
    return s;
  }

  return {
    nodes,
    edges: kept,
    near,
    path,
    length,
    neighbours: (id) => (links.has(id) ? links.get(id).slice() : []),
  };
}
