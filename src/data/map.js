import { ROADS, ROAD_NAMES, junctions, EDGE_OF } from '../scenes/town/townPlan.js';
import { MINUTES_PER_SECOND } from '../game/week.js';

// Every word on the city map, on the street signs, and in the way people describe how to get
// somewhere. Two layers on the map: what the city printed, and what the player pencils in over
// it once they have been somewhere. Everything here is NEW: to review.

// --- The printed map ------------------------------------------------------------------------------------
export const MAP_TEXT = {
  issuer: 'Issued by the Department of Works', // NEW
  sheet: 'Sheet 1 of 1. Correct at time of printing.', // NEW
  noInfo: 'NO INFORMATION', // NEW: beyond the wall, the only thing printed
  here: 'You are here', // NEW
  bus: 'City bus, one way round', // NEW
  phone: 'Public telephone', // NEW
  rack: 'City bicycles', // NEW
  metres: 'm', // NEW: after the number on the scale bar
  north: 'N', // NEW
  controls: 'Drag or arrows to move · Wheel or + − to zoom · Double click: back to you', // NEW
  close: 'to close', // NEW: after the key, as on the reader
};

// What the print says on each district (ids from LOTS in src/scenes/town/townPlan.js), and how
// it is drawn: 'water', 'unused' (hatched), 'renewal' (cross-hatched, no houses shown), 'blank'
// (left out: nothing at all, not even the block colour). No text: nothing printed there.
export const LOT_PRINT = {
  market: { text: 'MARKET' }, // NEW
  southBank: { text: 'LIABLE TO FLOODING', look: 'unused' }, // NEW
  cut: { text: '', look: 'blank' },
  oldQuarter: { text: 'RENEWAL IN PROGRESS', look: 'renewal' }, // NEW
  allotments: { text: 'UNUSED LAND', look: 'unused' }, // NEW
  canal: { text: 'CANAL', look: 'water' }, // NEW
  schoolSide: { text: 'PARKING' }, // NEW
  terminus: { text: 'COACH TERMINUS' }, // NEW
  gate: { text: 'EAST GATE' }, // NEW
  stationYard: { text: 'STATION YARD' }, // NEW
  sidings: { text: '' },
  staffCarPark: { text: 'STAFF PARKING' }, // NEW
  serviceYard: { text: '', look: 'blank' },
  newRows: { text: 'NEW ROWS' }, // NEW
  hospital: { text: '', look: 'blank' },
  stones: { text: 'OPEN SPACE' }, // NEW
  works: { text: 'WORKS YARD' }, // NEW
  department: { text: 'DEPARTMENT OF WORKS' }, // NEW
};

// Printed names in the old middle of the city (src/scenes/props/cityPlan.js), where there are no lots.
// `up`: written along a street that runs north to south.
export const MIDDLE_PRINT = [
  { text: 'CIVIC SQUARE', x: 0, z: -41 }, // NEW
  { text: 'HOME STREET', x: 0, z: -12, up: true }, // NEW
  { text: 'DAILY WALK', x: 0, z: -88 }, // brief (the name), as printed: NEW
  { text: 'CIVIC WELLNESS CENTRE', x: -9, z: -61, up: true }, // Draft 3
  { text: 'EASTGATE ELEMENTARY', x: 55, z: -26 }, // Draft 3
  { text: 'CIVIC SAFETY PROCESSING', x: -58, z: -78 }, // bible
  { text: 'STATION (CLOSED)', x: -62, z: -26 }, // NEW
];

// --- The pencil ---------------------------------------------------------------------------------------
// What the player writes over a district once they have walked in it: the name they would give it,
// and small drawings ('tree', 'bike', 'phone', 'door', 'house', 'wave', 'star', 'cross').
// `strike`: the printed words are crossed out first.
export const LOT_PENCIL = {
  market: { name: '', draw: ['star'] },
  southBank: { name: 'the low bank', draw: ['house', 'star', 'house'], strike: true }, // NEW
  cut: { name: 'way through', draw: [] }, // NEW
  oldQuarter: { name: 'Old Quarter', draw: ['door', 'tree', 'door'], strike: true }, // NEW
  allotments: { name: 'allotments', draw: ['tree', 'tree'], strike: true }, // NEW
  canal: { name: 'the barge', draw: ['wave'] }, // NEW
  schoolSide: { name: '', draw: [] },
  terminus: { name: 'coaches', draw: [] }, // NEW
  gate: { name: 'the gate', draw: [] }, // NEW
  stationYard: { name: 'old carriage', draw: [] }, // NEW
  sidings: { name: 'rails', draw: [] }, // NEW
  staffCarPark: { name: '', draw: [] },
  serviceYard: { name: 'night door', draw: ['door'] }, // NEW
  newRows: { name: 'all the same', draw: ['house', 'house', 'house'] }, // NEW
  hospital: { name: 'old hospital', draw: ['cross', 'tree'] }, // NEW
  stones: { name: 'the stones', draw: ['star'] }, // NEW
  works: { name: 'paint store', draw: [] }, // NEW
  department: { name: '', draw: [] },
};

// Pencil notes for places the player has seen (ids from PLACES in src/data/world.js).
export const PLACE_PENCIL = {
  wall: 'a gap', // NEW
  station: 'look up', // NEW
};

// The day's duties: the name beside the ring. Ids from PLACES.
export const DUTY_NAMES = {
  home: 'Home', // NEW
  school: 'School', // NEW
  walk: 'Daily walk', // brief
  processing: 'Work', // NEW
};

// --- Street signs ------------------------------------------------------------------------------------------
// One sign at every corner where two roads meet, with both names (the lead draws them).
// { id, x, z, roads: [along x, along z], names: [two names], arms: { n, s, e, w } }
export const STREET_SIGNS = junctions(ROADS).map((j) => ({
  id: `sign:${j.roads[0]}:${j.roads[1]}`,
  x: j.x,
  z: j.z,
  roads: j.roads,
  names: j.roads.map((r) => ROAD_NAMES[r] || ''),
  arms: j.arms,
}));

// --- Asking the way --------------------------------------------------------------------------------------
// Places somebody may be asked about: how they say it, and where it is.
export const WAY_PLACES = {
  home: { name: 'Home Street', x: 0, z: -20 }, // NEW
  square: { name: 'the square', x: 0, z: -41 }, // NEW
  walk: { name: 'the Daily Walk', x: 0, z: -80 }, // NEW
  school: { name: 'the school', x: 41, z: -26 }, // NEW
  station: { name: 'the old station', x: -41, z: -26 }, // NEW
  processing: { name: 'Processing', x: -40, z: -78 }, // NEW
  market: { name: 'the market', x: 0, z: 26 }, // NEW
  oldQuarter: { name: 'the Old Quarter', x: -70, z: 26 }, // NEW
  allotments: { name: 'the allotments', x: 64, z: 26 }, // NEW
  canal: { name: 'the canal', x: 0, z: 66 }, // NEW
  bank: { name: 'the footbridge', x: -30, z: 66 }, // NEW
  terminus: { name: 'the coach terminus', x: 80, z: -12 }, // NEW
  gate: { name: 'the East Gate', x: 100, z: -23 }, // NEW
  stationYard: { name: 'the station yard', x: -70, z: 12 }, // NEW
  newRows: { name: 'New Rows', x: -70, z: -115 }, // NEW
  hospital: { name: 'the old hospital', x: 0, z: -115 }, // NEW
  stones: { name: 'the stones', x: 40, z: -128 }, // NEW
  works: { name: 'the works yard', x: -70, z: -165 }, // NEW
  department: { name: 'the Department of Works', x: 0, z: -165 }, // NEW
};

// The one of them nearest to a point, if it is near at all. -> id or ''
export function nearPlace(x, z, within = 30) {
  let best = '';
  let d = within;
  for (const [id, p] of Object.entries(WAY_PLACES)) {
    const n = Math.hypot(p.x - x, p.z - z);
    if (n < d) [best, d] = [id, n];
  }
  return best;
}

export const WAY_TEXT = {
  up: 'up', // NEW: going north
  down: 'down', // NEW: going south
  along: 'along', // NEW: east or west
  left: 'left', // NEW
  right: 'right', // NEW
  ahead: 'straight on', // NEW
  corner: 'the corner', // NEW
  end: 'the end', // NEW
  then: 'then', // NEW
  here: 'You are standing in it.', // NEW
  near: 'Just there. You can nearly see it from here.', // NEW
  more: 'After that, ask again.', // NEW
  bike: 'Less on a bicycle.', // NEW
  unknown: 'Never heard of it.', // NEW
  // [most minutes, words]
  time: [
    [2, 'A minute or two.'], // NEW
    [6, 'Five minutes.'], // NEW
    [12, 'Ten minutes.'], // NEW
    [18, 'A quarter of an hour.'], // NEW
    [25, 'Twenty minutes.'], // NEW
    [40, 'Half an hour.'], // NEW
    [Infinity, 'The best part of an hour.'], // NEW
  ],
};

// The old middle has no roads, only streets to walk: these join it up for asking the way.
// `say` is said instead of "up <road>".
export const WAY_LINKS = [
  { id: 'homeStreet', axis: 'z', c: 0, a: -27, b: 0, name: 'Home Street' }, // NEW
  { id: 'squareWay', axis: 'z', c: 0, a: -79, b: -27, say: 'through the square' }, // NEW
];
const WAYS = [...ROADS, ...WAY_LINKS];
const wayName = (id) => ROAD_NAMES[id] || (WAY_LINKS.find((w) => w.id === id) || {}).name || '';

const WALK = 3; // metres a second, as the player walks
const NEAR = 25; // a corner this close to a place is "to <the place>"

// The road graph: a node at every junction, every road's ends, and wherever a place meets its road.
function roadGraph(extra) {
  const nodes = [];
  const add = (x, z, road) => {
    let n = nodes.find((m) => Math.abs(m.x - x) < 0.5 && Math.abs(m.z - z) < 0.5);
    if (!n) nodes.push((n = { x, z, roads: new Set(), id: nodes.length, edges: [] }));
    n.roads.add(road);
    return n;
  };
  for (const j of junctions(WAYS)) j.roads.forEach((r) => add(j.x, j.z, r));
  for (const r of WAYS) {
    for (const t of [r.a, r.b]) (r.axis === 'x' ? add(t, r.c, r.id) : add(r.c, t, r.id));
  }
  const ends = extra.map((p) => add(p.x, p.z, p.road));
  for (const r of WAYS) {
    const on = nodes.filter((n) => n.roads.has(r.id));
    const key = (n) => (r.axis === 'x' ? n.x : n.z);
    on.sort((a, b) => key(a) - key(b));
    for (let i = 1; i < on.length; i++) {
      const d = Math.abs(key(on[i]) - key(on[i - 1]));
      on[i].edges.push({ to: on[i - 1], road: r.id, d });
      on[i - 1].edges.push({ to: on[i], road: r.id, d });
    }
  }
  return { nodes, ends };
}

// The nearest point on any road to (x, z): { road, x, z, d }.
export function nearestRoad(x, z) {
  let best = null;
  for (const r of WAYS) {
    const lo = Math.min(r.a, r.b);
    const hi = Math.max(r.a, r.b);
    const along = Math.min(hi, Math.max(lo, r.axis === 'x' ? x : z));
    const px = r.axis === 'x' ? along : r.c;
    const pz = r.axis === 'x' ? r.c : along;
    const d = Math.hypot(px - x, pz - z);
    if (!best || d < best.d) best = { road: r.id, x: px, z: pz, d };
  }
  return best;
}

function shortest(from, to) {
  const dist = new Map([[from, 0]]);
  const prev = new Map();
  const open = new Set([from]);
  while (open.size) {
    let n = null;
    for (const m of open) if (!n || dist.get(m) < dist.get(n)) n = m;
    open.delete(n);
    if (n === to) break;
    for (const e of n.edges) {
      const d = dist.get(n) + e.d;
      if (d < (dist.has(e.to) ? dist.get(e.to) : Infinity)) {
        dist.set(e.to, d);
        prev.set(e.to, { from: n, road: e.road });
        open.add(e.to);
      }
    }
  }
  if (!dist.has(to)) return null;
  const steps = [];
  for (let n = to; n !== from; n = prev.get(n).from) steps.unshift({ a: prev.get(n).from, b: n, road: prev.get(n).road });
  return { steps, d: dist.get(to) };
}

function place(p) {
  if (typeof p === 'string') return WAY_PLACES[p] ? { id: p, ...WAY_PLACES[p] } : null;
  if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) return { id: p.id || '', name: p.name || '', x: p.x, z: p.z };
  return null;
}

// The words for how long it takes, from metres.
export function timeWords(metres) {
  const minutes = (metres / WALK) * MINUTES_PER_SECOND;
  const words = WAY_TEXT.time.find(([most]) => minutes <= most)[1];
  return minutes > 6 ? `${words} ${WAY_TEXT.bike}` : words;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// A short way from one place to another, as somebody in the street would say it. `from` and `to`
// are ids from WAY_PLACES or { x, z } (the player). Pure: the same question, the same answer.
export function DIRECTIONS(from, to) {
  const a = place(from);
  const b = place(to);
  if (!a || !b) return WAY_TEXT.unknown;
  if (Math.hypot(a.x - b.x, a.z - b.z) < 8) return WAY_TEXT.here;
  const ra = nearestRoad(a.x, a.z);
  const rb = nearestRoad(b.x, b.z);
  const { ends: [na, nb] } = roadGraph([ra, rb]);
  const path = shortest(na, nb);
  if (!path) return WAY_TEXT.unknown;
  const metres = path.d + ra.d + rb.d;
  // One leg for each road, going one way.
  const legs = [];
  for (const s of path.steps) {
    const dx = Math.sign(Math.round(s.b.x - s.a.x));
    const dz = Math.sign(Math.round(s.b.z - s.a.z));
    const last = legs[legs.length - 1];
    if (last && last.road === s.road && last.dx === dx && last.dz === dz) last.end = s.b;
    else legs.push({ road: s.road, dx, dz, start: s.a, end: s.b });
  }
  if (!legs.length || metres < 25) return `${WAY_TEXT.near} ${timeWords(metres)}`;
  const shown = legs.slice(0, 4);
  const way = (l) => (l.dz < 0 ? WAY_TEXT.up : l.dz > 0 ? WAY_TEXT.down : WAY_TEXT.along);
  const corner = (n, road) => {
    const named = Object.entries(WAY_PLACES)
      .filter(([id, p]) => id !== b.id && p.name !== b.name && id !== a.id && Math.hypot(p.x - n.x, p.z - n.z) < NEAR + EDGE_OF)
      .sort((p, q) => Math.hypot(p[1].x - n.x, p[1].z - n.z) - Math.hypot(q[1].x - n.x, q[1].z - n.z))[0];
    if (named) return named[1].name;
    const r = WAYS.find((x) => x.id === road);
    const at = r.axis === 'x' ? n.x : n.z;
    return Math.abs(at - r.a) < 1 || Math.abs(at - r.b) < 1 ? WAY_TEXT.end : WAY_TEXT.corner;
  };
  let text = '';
  const go = (l) => {
    const link = WAY_LINKS.find((w) => w.id === l.road);
    return link && link.say ? link.say : `${way(l)} ${wayName(l.road)}`;
  };
  shown.forEach((l, i) => {
    const last = i === shown.length - 1;
    const goal = last && shown.length === legs.length ? b.name || corner(l.end, l.road) : corner(l.end, l.road);
    if (i === 0) text = `${cap(go(l))} to ${goal}`;
    else {
      const p = shown[i - 1];
      // Facing north (-z), east (+x) is to the right: screen cross product.
      const cross = p.dx * l.dz - p.dz * l.dx;
      const turn = cross > 0 ? WAY_TEXT.right : cross < 0 ? WAY_TEXT.left : WAY_TEXT.ahead;
      text += `, ${WAY_TEXT.then} ${turn} ${go(l)}${last && shown.length === legs.length ? ` to ${goal}` : ''}`;
    }
  });
  text += '.';
  if (legs.length > shown.length) text += ` ${WAY_TEXT.more}`;
  return `${text} ${timeWords(metres)}`;
}

// What comes up on the screen the first time each day the player walks into a district: the name
// people use for it, which is not always the printed one.
export const LOT_TOAST = {
  market: 'The market', // NEW
  oldQuarter: 'The Old Quarter', // NEW
  allotments: 'The allotments', // NEW
  canal: 'The canal', // NEW
  schoolSide: 'The playing field', // NEW
  terminus: 'Coach terminus', // NEW
  gate: 'The East Gate', // NEW
  stationYard: 'The station yard', // NEW
  sidings: 'The sidings', // NEW
  staffCarPark: 'Staff parking', // NEW
  serviceYard: 'Behind the Daily Walk', // NEW
  newRows: 'New Rows', // NEW
  hospital: 'The old hospital', // NEW
  stones: 'The stones', // NEW
  works: 'The works yard', // NEW
  department: 'Department of Works', // NEW
};
