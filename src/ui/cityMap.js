import './cityMap.css';
import { arrowDir } from '../game/mapMath.js';
import { ROADS, ROAD_NAMES, LOTS, BUS_STOPS, BUS_LANE, BIKE_RACKS, PHONES, WALL_LINE, WORLD, EDGE_OF } from '../scenes/town/townPlan.js';
import { CITY } from '../scenes/props/cityPlan.js';
import { MAP_TEXT, LOT_PRINT, LOT_PENCIL, MIDDLE_PRINT, PLACE_PENCIL, DUTY_NAMES } from '../data/map.js';

// The official city map, printed, with what the player has found pencilled in over it.
// One canvas: the print and the pencil are drawn into a picture of their own when the view or
// the data changes; every frame only that picture is copied and the pulsing marks drawn on top.
// Keys and mouse: wheel or + and - zoom, drag or the arrows move, double click finds you.

const PRINT = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const HAND = "'Bradley Hand', 'Segoe Print', 'Chalkboard SE', 'Comic Neue', 'Comic Sans MS', cursive";
const PAPER = '#fbfaf6';
const BLOCK = '#dde4ea';
const BLOCK_EDGE = '#c5d0da';
const FOOT = '#bccad6';
const FOOT_EDGE = '#9fb0bf';
const STREET = '#ffffff';
const CASING = '#b7c3cd';
const WATER = '#bcd6e6';
const INK = '#26323d';
const SOFT = '#6b7b89';
const BUS = '#d0592b';
const HERE = '#c3271c';
const PENCIL = 'rgba(52, 56, 64, 0.86)';
const DUTIES = ['home', 'school', 'walk', 'processing'];
const MAX_SCALE = 12; // pixels a metre, closest in
const CANAL = { z0: 70, z1: 86 }; // the water inside the canal's lot
const STEP_PX = 70; // how far one arrow key moves the map

// The paper: the world as far as the wall, the corner beyond the wall cut away.
const SHEET = [
  [WORLD.x0, WORLD.z0], ...WALL_LINE.map(([x, z]) => [x, z]),
  [WORLD.x0, WORLD.z1],
];

// --- Pure helpers (tested) -----------------------------------------------------------------------------------

// A view is { cx, cz, s }: the world point in the middle of the canvas and pixels a metre.
export function fitView(box, w, h, pad = 40) {
  const spanX = Math.max(box.maxX - box.minX, 1);
  const spanZ = Math.max(box.maxZ - box.minZ, 1);
  const s = Math.min(Math.max(w - pad * 2, 1) / spanX, Math.max(h - pad * 2, 1) / spanZ);
  return { cx: (box.minX + box.maxX) / 2, cz: (box.minZ + box.maxZ) / 2, s };
}

// The furthest out one may zoom: the whole city with a little room round it.
export function minScale(w, h) {
  return fitView({ minX: WORLD.x0, maxX: WORLD.x1, minZ: WORLD.z1, maxZ: WORLD.z0 }, w, h, 30).s * 0.9;
}

// Keeps the scale in range and the middle of the view over the city.
export function clampView(v, w, h) {
  const s = Math.min(MAX_SCALE, Math.max(minScale(w, h), v.s));
  const cx = Math.min(WORLD.x1, Math.max(WORLD.x0, v.cx));
  const cz = Math.min(WORLD.z0, Math.max(WORLD.z1, v.cz));
  return { cx, cz, s };
}

// Zooms by `f` keeping the world point under the screen point (px, py) where it is.
export function zoomAt(v, f, px, py, w, h) {
  const wx = v.cx + (px - w / 2) / v.s;
  const wz = v.cz + (py - h / 2) / v.s;
  const s = Math.min(MAX_SCALE, Math.max(minScale(w, h), v.s * f));
  return clampView({ cx: wx - (px - w / 2) / s, cz: wz - (py - h / 2) / s, s }, w, h);
}

// The first view: the middle of the city (the square) and the player both in sight.
export function openingView(me, w, h, bottom = 0) {
  const box = { minX: -70, maxX: 70, minZ: -100, maxZ: 20 };
  if (me) {
    box.minX = Math.min(box.minX, me.x - 20);
    box.maxX = Math.max(box.maxX, me.x + 20);
    box.minZ = Math.min(box.minZ, me.z - 20);
    box.maxZ = Math.max(box.maxZ, me.z + 20);
  }
  const v = fitView(box, w, h - bottom, 30);
  v.cz += bottom / 2 / v.s; // the title block at the bottom keeps its corner
  return clampView(v, w, h);
}

// Everything the map is told, with a default for whatever is missing.
export function mapData(o = {}) {
  const pt = (p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.z));
  const list = (v) => (Array.isArray(v) ? v : []);
  const rects = (v) => list(v).filter((r) => r && [r.minX, r.maxX, r.minZ, r.maxZ].every((n) => Number.isFinite(Number(n))));
  const me = o.me || o.player;
  return {
    me: pt(me) ? { x: +me.x, z: +me.z, yaw: Number(me.yaw) || 0 } : null,
    footprints: rects(o.footprints || o.blocks),
    places: list(o.places).filter(pt).map((p) => ({
      id: p.id || '', name: String(p.name || ''), x: +p.x, z: +p.z, seen: !!(p.seen ?? p.known), due: !!p.due,
    })),
    been: o.been instanceof Set ? o.been : new Set(list(o.been)),
    stops: list(o.stops || BUS_STOPS).filter(pt),
    racks: list(o.racks || BIKE_RACKS).filter(pt),
    phones: list(o.phones || PHONES.map((p) => ({ id: p.id, x: p.x, z: p.z, found: false }))).filter(pt),
    bikes: list(o.bikes).filter(pt),
    roads: list(o.roads || ROADS),
    lots: o.lots || LOTS,
    wall: list(o.wall || WALL_LINE),
    keys: o.keys || 'Esc',
    onClose: o.onClose,
  };
}

// A small steady random number from a word, so the pencil does not shimmer between redraws.
function seeded(word) {
  let h = 2166136261;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const lotRect = (l) => ({ minX: l.x0, maxX: l.x1, minZ: l.z1, maxZ: l.z0 });
const inside = (r, x, z) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function createCityMap(root, { title } = {}) {
  let layer = null;
  let canvas = null;
  let base = null; // the print and the pencil, at this view
  let data = null;
  let view = null;
  let size = { w: 0, h: 0, dpr: 1 };
  let dirty = true;
  let frame = 0;
  let drag = null;
  let lastDraw = 0;

  function uiScale() {
    const px = root && typeof getComputedStyle === 'function' ? parseFloat(getComputedStyle(root).fontSize) : 16;
    return Number.isFinite(px) && px > 0 ? px / 16 : 1;
  }

  const X = (wx) => size.w / 2 + (wx - view.cx) * view.s;
  const Y = (wz) => size.h / 2 + (wz - view.cz) * view.s;

  function resize() {
    const w = Math.max(200, window.innerWidth || 800);
    const h = Math.max(160, window.innerHeight || 600);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    // Setting a canvas's size throws its picture away: only when it really changed.
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }
    if (base && (base.width !== pw || base.height !== ph)) {
      base.width = pw;
      base.height = ph;
    }
    size = { w, h, dpr };
    if (view) view = clampView(view, w, h);
    dirty = true;
  }

  // --- The print ---------------------------------------------------------------------------------------------
  function sheetPath(g) {
    g.beginPath();
    SHEET.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z))));
    g.closePath();
  }

  function rect(g, r) {
    g.rect(X(r.minX), Y(r.minZ), (r.maxX - r.minX) * view.s, (r.maxZ - r.minZ) * view.s);
  }

  // Diagonal lines over a rectangle, one way or both.
  function hatch(g, r, gap, both) {
    const x0 = X(r.minX);
    const y0 = Y(r.minZ);
    const w = (r.maxX - r.minX) * view.s;
    const h = (r.maxZ - r.minZ) * view.s;
    g.save();
    g.beginPath();
    g.rect(x0, y0, w, h);
    g.clip();
    g.beginPath();
    for (let t = -h; t < w; t += gap) {
      g.moveTo(x0 + t, y0 + h);
      g.lineTo(x0 + t + h, y0);
      if (both) {
        g.moveTo(x0 + t, y0);
        g.lineTo(x0 + t + h, y0 + h);
      }
    }
    g.stroke();
    g.restore();
  }

  function roadRect(r) {
    const lo = Math.min(r.a, r.b) - EDGE_OF;
    const hi = Math.max(r.a, r.b) + EDGE_OF;
    return r.axis === 'x'
      ? { minX: lo, maxX: hi, minZ: r.c - EDGE_OF, maxZ: r.c + EDGE_OF }
      : { minX: r.c - EDGE_OF, maxX: r.c + EDGE_OF, minZ: lo, maxZ: hi };
  }

  // The streets of the old middle, which are not roads: home street, the square, street B, the plaza.
  function middleStreets() {
    const c = CITY;
    const h = c.PAVE_HALF;
    return [
      { minX: -h, maxX: h, minZ: c.HOME_STREET.z1, maxZ: c.HOME_STREET.z0 },
      { minX: c.SQUARE.x0, maxX: c.SQUARE.x1, minZ: c.SQUARE.z1, maxZ: c.SQUARE.z0 },
      { minX: -h, maxX: h, minZ: c.STREET_B.z1, maxZ: c.STREET_B.z0 },
      { minX: c.PLAZA.x0, maxX: c.PLAZA.x1, minZ: c.PLAZA.z1, maxZ: c.PLAZA.z0 },
      { minX: c.EDGE.x0, maxX: c.EDGE.wall, minZ: c.EDGE.z1, maxZ: c.EDGE.z0 },
    ];
  }

  // Labels that must not sit on each other: each asks for its box, the first one wins.
  let taken = [];
  function claim(x, y, w, h) {
    if (x < 0 || y < 0 || x + w > size.w || y + h > size.h) return false;
    for (const t of taken) if (x < t.x + t.w && t.x < x + w && y < t.y + t.h && t.y < y + h) return false;
    taken.push({ x, y, w, h });
    return true;
  }

  function spaced(g, text, x, y, spacing) {
    // Letter spacing by hand: canvas letterSpacing is not everywhere yet.
    let w = 0;
    for (const ch of text) w += g.measureText(ch).width + spacing;
    w -= spacing;
    let at = x - w / 2;
    const align = g.textAlign;
    g.textAlign = 'left';
    for (const ch of text) {
      g.fillText(ch, at, y);
      at += g.measureText(ch).width + spacing;
    }
    g.textAlign = align;
    return w;
  }

  function spacedWidth(g, text, spacing) {
    let w = 0;
    for (const ch of text) w += g.measureText(ch).width + spacing;
    return w - spacing;
  }

  // A printed label: small capitals, letter spaced, a white halo so it reads over anything.
  function printLabel(g, text, x, y, px, { up = false, colour = SOFT, weight = 600, spacing = 1.2, force = false } = {}) {
    if (!text) return null;
    const u = uiScale();
    g.font = `${weight} ${Math.round(px * u)}px ${PRINT}`;
    const w = spacedWidth(g, text, spacing * u);
    const h = px * u * 1.3;
    const bw = up ? h : w + 6;
    const bh = up ? w + 6 : h;
    if (!force && !claim(x - bw / 2, y - bh / 2, bw, bh)) return null;
    g.save();
    g.translate(x, y);
    if (up) g.rotate(-Math.PI / 2);
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillStyle = colour;
    spaced(g, text, 0, 0, spacing * u);
    g.restore();
    return { w, h, up };
  }

  // A road's name in the middle of each stretch between two corners where it fits.
  function roadNames(g, roads) {
    const u = uiScale();
    const px = Math.max(8, Math.min(11.5, 4.2 + view.s * 1.1));
    if (view.s < 1.4) return;
    for (const r of roads) {
      const name = (ROAD_NAMES[r.id] || '').toUpperCase();
      if (!name) continue;
      const cuts = [Math.min(r.a, r.b), Math.max(r.a, r.b)];
      for (const q of roads) {
        if (q.axis === r.axis) continue;
        if (r.c >= Math.min(q.a, q.b) - 1 && r.c <= Math.max(q.a, q.b) + 1 && q.c > cuts[0] && q.c < cuts[cuts.length - 1]) cuts.push(q.c);
      }
      cuts.sort((a, b) => a - b);
      g.font = `600 ${Math.round(px * u)}px ${PRINT}`;
      const need = spacedWidth(g, name, 1.2 * u) + 30;
      for (let i = 1; i < cuts.length; i++) {
        const len = (cuts[i] - cuts[i - 1] - EDGE_OF * 2) * view.s;
        if (len < need) continue;
        const mid = (cuts[i] + cuts[i - 1]) / 2;
        const x = r.axis === 'x' ? X(mid) : X(r.c);
        const y = r.axis === 'x' ? Y(r.c) : Y(mid);
        if (x < -200 || x > size.w + 200 || y < -200 || y > size.h + 200) continue;
        printLabel(g, name, x, y, px, { up: r.axis === 'z', colour: '#7d8b97', weight: 600, spacing: 1.2 });
      }
    }
  }

  function phoneSign(g, x, y, k) {
    g.fillStyle = INK;
    g.fillRect(x - 3.5 * k, y - 4.5 * k, 7 * k, 9 * k);
    g.fillStyle = PAPER;
    g.fillRect(x - 2 * k, y - 2.5 * k, 4 * k, 2.2 * k);
    g.fillRect(x - 2 * k, y + 1 * k, 4 * k, 1.2 * k);
  }

  function rackSign(g, x, y, k) {
    g.strokeStyle = INK;
    g.lineWidth = 1.2 * k;
    g.beginPath();
    g.arc(x - 3.2 * k, y + 1 * k, 2.4 * k, 0, Math.PI * 2);
    g.moveTo(x + 5.6 * k, y + 1 * k);
    g.arc(x + 3.2 * k, y + 1 * k, 2.4 * k, 0, Math.PI * 2);
    g.moveTo(x - 3.2 * k, y + 1 * k);
    g.lineTo(x - 0.5 * k, y - 2.5 * k);
    g.lineTo(x + 3.2 * k, y + 1 * k);
    g.stroke();
  }

  function stopSign(g, x, y, k) {
    g.fillStyle = '#fff';
    g.strokeStyle = BUS;
    g.lineWidth = 2 * k;
    g.beginPath();
    g.arc(x, y, 3.6 * k, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }

  // Small arrowheads along the bus line, the way it goes.
  function busArrows(g, line, k) {
    g.fillStyle = BUS;
    const every = 120 * k;
    let left = every / 2;
    for (let i = 1; i < line.length; i++) {
      const ax = X(line[i - 1][0]);
      const ay = Y(line[i - 1][1]);
      const bx = X(line[i][0]);
      const by = Y(line[i][1]);
      const len = Math.hypot(bx - ax, by - ay);
      const dx = (bx - ax) / len;
      const dy = (by - ay) / len;
      for (let t = left; t < len; t += every) {
        const x = ax + dx * t;
        const y = ay + dy * t;
        g.beginPath();
        g.moveTo(x + dx * 4 * k, y + dy * 4 * k);
        g.lineTo(x - dx * 3 * k - dy * 3.5 * k, y - dy * 3 * k + dx * 3.5 * k);
        g.lineTo(x - dx * 3 * k + dy * 3.5 * k, y - dy * 3 * k - dx * 3.5 * k);
        g.closePath();
        g.fill();
        left = t + every - len;
      }
      if (left >= len) left -= len;
    }
  }

  // --- The pencil --------------------------------------------------------------------------------------------
  // A line drawn by hand: a little off, and the same little off every time.
  function wobbly(g, pts, rnd, amt, closed) {
    g.beginPath();
    const all = closed ? [...pts, pts[0]] : pts;
    all.forEach(([x, y], i) => {
      const jx = x + (rnd() - 0.5) * amt;
      const jy = y + (rnd() - 0.5) * amt;
      if (!i) g.moveTo(jx, jy);
      else {
        const [px, py] = all[i - 1];
        g.quadraticCurveTo((px + x) / 2 + (rnd() - 0.5) * amt, (py + y) / 2 + (rnd() - 0.5) * amt, jx, jy);
      }
    });
    g.stroke();
  }

  function circlePts(x, y, r, n = 9) {
    const out = [];
    for (let i = 0; i < n; i++) out.push([x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);
    return out;
  }

  function sketch(g, kind, x, y, k, rnd) {
    g.strokeStyle = PENCIL;
    g.lineWidth = 1.1 * k;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const j = 1.2 * k;
    if (kind === 'tree') {
      wobbly(g, circlePts(x, y - 4 * k, 5 * k), rnd, j, true);
      wobbly(g, [[x, y + 1 * k], [x, y + 7 * k]], rnd, j * 0.5);
    } else if (kind === 'bike') {
      wobbly(g, circlePts(x - 5 * k, y + 2 * k, 3.4 * k, 7), rnd, j * 0.6, true);
      wobbly(g, circlePts(x + 5 * k, y + 2 * k, 3.4 * k, 7), rnd, j * 0.6, true);
      wobbly(g, [[x - 5 * k, y + 2 * k], [x - 1 * k, y - 3 * k], [x + 3.5 * k, y - 3 * k], [x + 5 * k, y + 2 * k]], rnd, j * 0.5);
      wobbly(g, [[x - 1 * k, y - 3 * k], [x + 0.5 * k, y + 2 * k], [x - 5 * k, y + 2 * k]], rnd, j * 0.5);
      wobbly(g, [[x + 3.5 * k, y - 3 * k], [x + 3 * k, y - 5.5 * k]], rnd, j * 0.4);
    } else if (kind === 'phone') {
      wobbly(g, [[x - 4 * k, y - 7 * k], [x + 4 * k, y - 7 * k], [x + 4 * k, y + 7 * k], [x - 4 * k, y + 7 * k]], rnd, j, true);
      wobbly(g, [[x - 2 * k, y - 3 * k], [x + 2 * k, y - 3 * k]], rnd, j * 0.5);
      wobbly(g, [[x - 2 * k, y + 1 * k], [x + 2 * k, y + 1 * k]], rnd, j * 0.5);
    } else if (kind === 'door') {
      wobbly(g, [[x - 3.5 * k, y + 7 * k], [x - 3.5 * k, y - 4 * k], [x, y - 7 * k], [x + 3.5 * k, y - 4 * k], [x + 3.5 * k, y + 7 * k]], rnd, j);
      wobbly(g, [[x + 1.5 * k, y + 1 * k], [x + 1.8 * k, y + 1.3 * k]], rnd, 0);
    } else if (kind === 'house') {
      wobbly(g, [[x - 4 * k, y + 5 * k], [x - 4 * k, y - 1 * k], [x, y - 5 * k], [x + 4 * k, y - 1 * k], [x + 4 * k, y + 5 * k]], rnd, j, true);
    } else if (kind === 'wave') {
      wobbly(g, [[x - 8 * k, y], [x - 4 * k, y - 3 * k], [x, y], [x + 4 * k, y - 3 * k], [x + 8 * k, y]], rnd, j * 0.6);
      wobbly(g, [[x - 6 * k, y + 4 * k], [x - 2 * k, y + 1 * k], [x + 2 * k, y + 4 * k], [x + 6 * k, y + 1 * k]], rnd, j * 0.6);
    } else if (kind === 'star') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI + 0.3;
        wobbly(g, [[x - Math.cos(a) * 5 * k, y - Math.sin(a) * 5 * k], [x + Math.cos(a) * 5 * k, y + Math.sin(a) * 5 * k]], rnd, j * 0.5);
      }
    } else if (kind === 'cross') {
      wobbly(g, [[x, y - 6 * k], [x, y + 6 * k]], rnd, j * 0.5);
      wobbly(g, [[x - 5 * k, y - 1 * k], [x + 5 * k, y - 1 * k]], rnd, j * 0.5);
    }
  }

  function pencilText(g, text, x, y, px, rnd, tilt = 0.06) {
    const u = uiScale();
    g.save();
    g.translate(x, y);
    g.rotate((rnd() - 0.5) * tilt * 2);
    g.font = `${Math.round(px * u)}px ${HAND}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = PENCIL;
    g.fillText(text, 0, 0);
    const w = g.measureText(text).width;
    g.restore();
    return w;
  }

  // --- The fixed parts: compass, title block -----------------------------------------------------------------
  function compass(g) {
    const u = uiScale();
    const r = 20 * u;
    const x = size.w - 34 * u;
    const y = 36 * u;
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.strokeStyle = INK;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    g.moveTo(x, y - r * 0.72);
    g.lineTo(x + r * 0.28, y + r * 0.42);
    g.lineTo(x, y + r * 0.22);
    g.lineTo(x - r * 0.28, y + r * 0.42);
    g.closePath();
    g.fill();
    g.font = `700 ${Math.round(10 * u)}px ${PRINT}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText(MAP_TEXT.north, x, y - r - 2 * u);
  }

  function niceMetres(px) {
    const want = px / view.s;
    return [10, 20, 25, 50, 100, 200].find((m) => m >= want * 0.8) || 200;
  }

  // Bottom left: the title, three signs and a scale, like the corner of a printed sheet.
  function titleBlock(g) {
    const u = uiScale();
    const pad = 12 * u;
    const w = 236 * u;
    const rowH = 17 * u;
    const h = pad * 2 + 22 * u + 14 * u + 10 * u + rowH * 3 + 26 * u;
    const x = 16 * u;
    const y = size.h - h - 30 * u;
    taken.push({ x, y, w, h });
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = INK;
    g.lineWidth = 1.5;
    g.strokeRect(x + 0.5, y + 0.5, w, h);
    g.lineWidth = 0.6;
    g.strokeRect(x + 3.5, y + 3.5, w - 6, h - 6);
    let at = y + pad;
    g.fillStyle = INK;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.font = `800 ${Math.round(17 * u)}px ${PRINT}`;
    g.save();
    g.translate(x + pad, at);
    g.textAlign = 'left';
    const tw = spacedWidth(g, String(title || 'Map').toUpperCase(), 3 * u);
    g.textBaseline = 'top';
    spaced(g, String(title || 'Map').toUpperCase(), tw / 2, 0, 3 * u);
    g.restore();
    at += 22 * u;
    g.font = `500 ${Math.round(9.5 * u)}px ${PRINT}`;
    g.fillStyle = SOFT;
    g.fillText(MAP_TEXT.issuer, x + pad, at);
    at += 14 * u;
    g.fillStyle = BLOCK_EDGE;
    g.fillRect(x + pad, at, w - pad * 2, 1);
    at += 10 * u;
    const rows = [
      [(cx, cy) => {
        g.strokeStyle = BUS;
        g.lineWidth = 2.5 * u;
        g.beginPath();
        g.moveTo(cx - 9 * u, cy);
        g.lineTo(cx + 9 * u, cy);
        g.stroke();
        stopSign(g, cx, cy, u);
      }, MAP_TEXT.bus],
      [(cx, cy) => phoneSign(g, cx, cy, u), MAP_TEXT.phone],
      [(cx, cy) => rackSign(g, cx, cy, u), MAP_TEXT.rack],
    ];
    g.font = `500 ${Math.round(11 * u)}px ${PRINT}`;
    for (const [mark, words] of rows) {
      mark(x + pad + 10 * u, at + rowH / 2);
      g.fillStyle = INK;
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.font = `500 ${Math.round(11 * u)}px ${PRINT}`;
      g.fillText(words, x + pad + 28 * u, at + rowH / 2);
      at += rowH;
    }
    // The scale bar, and the sheet's small print.
    at += 6 * u;
    const metres = niceMetres(70 * u);
    const bar = metres * view.s;
    g.fillStyle = INK;
    g.fillRect(x + pad, at, bar / 2, 4 * u);
    g.strokeStyle = INK;
    g.lineWidth = 1;
    g.strokeRect(x + pad + 0.5, at + 0.5, bar, 4 * u);
    g.font = `500 ${Math.round(9 * u)}px ${PRINT}`;
    g.textBaseline = 'middle';
    g.fillText(`${metres} ${MAP_TEXT.metres}`, x + pad + bar + 6 * u, at + 2 * u);
    g.fillStyle = SOFT;
    g.font = `400 ${Math.round(8.5 * u)}px ${PRINT}`;
    g.textBaseline = 'top';
    g.fillText(MAP_TEXT.sheet, x + pad, at + 10 * u);
  }

  // --- Drawing the print and the pencil into the base picture ------------------------------------------------
  function drawBase() {
    const g = base.getContext('2d');
    if (!g) return;
    const d = data;
    const u = uiScale();
    const k = Math.max(0.75, Math.min(1.3, view.s / 4)) * u; // size of the little signs
    g.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    g.clearRect(0, 0, size.w, size.h);
    taken = [];

    // The fixed parts claim their corners first.
    taken.push({ x: size.w - 64 * u, y: 0, w: 64 * u, h: 64 * u });

    // The paper, with a shadow under it.
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 24;
    g.shadowOffsetY = 6;
    sheetPath(g);
    g.fillStyle = PAPER;
    g.fill();
    g.restore();

    g.save();
    sheetPath(g);
    g.clip();

    // Blocks everywhere, then the districts' own looks.
    g.fillStyle = BLOCK;
    g.fillRect(X(WORLD.x0), Y(WORLD.z1), (WORLD.x1 - WORLD.x0) * view.s, (WORLD.z0 - WORLD.z1) * view.s);
    const lots = Object.entries(d.lots || {});
    const look = (id) => (LOT_PRINT[id] || {}).look || '';
    const hidden = new Set(lots.filter(([id]) => ['renewal', 'blank', 'unused'].includes(look(id))).map(([id]) => id));
    for (const [id, l] of lots) {
      const r = lotRect(l);
      const kind = look(id);
      if (kind === 'blank') {
        g.fillStyle = PAPER;
        g.beginPath();
        rect(g, { minX: r.minX - 0.5, maxX: r.maxX + 0.5, minZ: r.minZ - 0.5, maxZ: r.maxZ + 0.5 });
        g.fill();
      } else if (kind === 'water') {
        g.fillStyle = WATER;
        g.beginPath();
        rect(g, { minX: r.minX, maxX: r.maxX, minZ: CANAL.z0, maxZ: CANAL.z1 });
        g.fill();
        g.strokeStyle = 'rgba(80, 130, 165, 0.35)';
        g.lineWidth = 1;
        for (let z = CANAL.z0 + 4; z < CANAL.z1 - 1; z += 4) {
          g.beginPath();
          g.moveTo(X(r.minX), Y(z));
          g.lineTo(X(r.maxX), Y(z));
          g.stroke();
        }
      } else if (kind === 'unused') {
        g.fillStyle = '#e7eadf';
        g.beginPath();
        rect(g, r);
        g.fill();
        g.strokeStyle = 'rgba(120, 135, 110, 0.35)';
        g.lineWidth = 1;
        hatch(g, r, 7, false);
      } else if (kind === 'renewal') {
        g.fillStyle = '#e6e8ec';
        g.beginPath();
        rect(g, r);
        g.fill();
        g.strokeStyle = 'rgba(110, 120, 135, 0.28)';
        g.lineWidth = 1;
        hatch(g, r, 9, true);
        g.setLineDash([6, 4]);
        g.strokeStyle = SOFT;
        g.beginPath();
        rect(g, r);
        g.stroke();
        g.setLineDash([]);
      }
    }

    // Buildings: not where the print leaves the ground out (the pencil draws those, once seen).
    const hiddenAt = (f) => {
      const x = (f.minX + f.maxX) / 2;
      const z = (f.minZ + f.maxZ) / 2;
      for (const id of hidden) if (inside(lotRect(d.lots[id]), x, z)) return id;
      return '';
    };
    g.fillStyle = FOOT;
    g.strokeStyle = FOOT_EDGE;
    g.lineWidth = 0.75;
    g.beginPath();
    const sketchy = [];
    for (const f of d.footprints) {
      const lot = hiddenAt(f);
      if (lot) {
        if (d.been.has(lot)) sketchy.push(f);
        continue;
      }
      rect(g, f);
    }
    g.fill();
    g.stroke();

    // Streets: the grey edges first, then the white over them so that corners join.
    const streets = [...d.roads.map(roadRect), ...middleStreets()];
    g.fillStyle = CASING;
    for (const r of streets) {
      g.beginPath();
      rect(g, { minX: r.minX - 0.6, maxX: r.maxX + 0.6, minZ: r.minZ - 0.6, maxZ: r.maxZ + 0.6 });
      g.fill();
    }
    g.fillStyle = STREET;
    g.beginPath();
    for (const r of streets) rect(g, r);
    g.fill();

    // The bus line.
    if (BUS_LANE.length > 1) {
      g.strokeStyle = BUS;
      g.lineWidth = Math.max(2, 0.9 * view.s);
      g.lineJoin = 'round';
      g.globalAlpha = 0.85;
      g.beginPath();
      BUS_LANE.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z))));
      g.stroke();
      g.globalAlpha = 1;
      busArrows(g, BUS_LANE, u);
    }

    // The wall: a heavy line with short teeth on the city side.
    g.restore();
    g.strokeStyle = INK;
    g.lineCap = 'square';
    g.lineWidth = Math.max(3, 1.2 * view.s);
    g.beginPath();
    d.wall.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z))));
    g.stroke();
    g.lineWidth = 1.2;
    g.beginPath();
    for (let i = 1; i < d.wall.length; i++) {
      const [ax, az] = d.wall[i - 1];
      const [bx, bz] = d.wall[i];
      const len = Math.hypot(bx - ax, bz - az);
      const tx = (bx - ax) / len;
      const tz = (bz - az) / len;
      // The city is on the left going round the wall this way.
      const nx = -tz;
      const nz = tx;
      for (let t = 2; t < len; t += Math.max(3, 9 / view.s)) {
        const x = ax + tx * t;
        const z = az + tz * t;
        g.moveTo(X(x), Y(z));
        g.lineTo(X(x) + nx * 5, Y(z) + nz * 5);
      }
    }
    g.stroke();
    // The other edges of the sheet: a fine line.
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(38, 50, 61, 0.5)';
    g.beginPath();
    g.moveTo(X(WALL_LINE[0][0]), Y(WALL_LINE[0][1]));
    g.lineTo(X(WORLD.x0), Y(WORLD.z0));
    g.lineTo(X(WORLD.x0), Y(WORLD.z1));
    g.stroke();

    // The fixed corner first, so nothing is printed under it.
    titleBlock(g);
    compass(g);

    // Room for the marks drawn every frame: the player and the duties.
    if (d.me) claim(X(d.me.x) - 16, Y(d.me.z) - 16, 32, 32);
    for (const p of d.places) {
      const id = p.id || '';
      if (!DUTIES.includes(id) && !p.due) continue;
      g.font = `800 ${Math.round(12 * u)}px ${PRINT}`;
      const w = g.measureText(DUTY_NAMES[id] || p.name).width;
      claim(X(p.x) - 9, Y(p.z) - 9, 18, 18);
      claim(X(p.x) + 10 * u, Y(p.z) - 8 * u, w + 8 * u, 16 * u);
    }

    // Beyond the paper: nothing, and three small words, a good way off the edge.
    for (const [x, z, dx, dy] of [[66, -125, 1, 0], [-30, -205, 0, -1], [112, 30, 1, 0], [-125, -60, -1, 0], [0, 105, 0, 1]]) {
      g.font = `600 ${Math.round(8 * u)}px ${PRINT}`;
      const half = spacedWidth(g, MAP_TEXT.noInfo, 2 * u) / 2;
      const sx = X(x) + dx * (half + 24 * u);
      const sy = Y(z) + dy * 24 * u;
      if (sx < 0 || sx > size.w || sy < 0 || sy > size.h) continue;
      printLabel(g, MAP_TEXT.noInfo, sx, sy, 8, { colour: 'rgba(225, 230, 235, 0.5)', weight: 600, spacing: 2 });
    }

    // Signs: bus stops, telephones, bicycle racks.
    for (const p of d.stops) stopSign(g, X(p.x), Y(p.z), k);
    for (const p of d.phones) phoneSign(g, X(p.x), Y(p.z), k);
    for (const p of d.racks) rackSign(g, X(p.x), Y(p.z), k);

    // Printed words: districts first, then the middle, then stops, then roads.
    const lotPx = Math.max(9, Math.min(13, 6 + view.s * 1.2));
    const struck = [];
    for (const [id, l] of lots) {
      const p = LOT_PRINT[id];
      if (!p || !p.text) continue;
      const r = lotRect(l);
      const cx = X((r.minX + r.maxX) / 2);
      const cy = Y((r.minZ + r.maxZ) / 2) - (d.been.has(id) ? 9 * u : 0);
      const z = p.look === 'water' ? (CANAL.z0 + CANAL.z1) / 2 : null;
      g.font = `700 ${Math.round(lotPx * u)}px ${PRINT}`;
      if (spacedWidth(g, p.text, 1.8 * u) > (r.maxX - r.minX) * view.s - 8) continue;
      const at = printLabel(g, p.text, cx, z === null ? cy : Y(z), lotPx, { colour: '#55687a', weight: 700, spacing: 1.8 });
      if (at && d.been.has(id) && (LOT_PENCIL[id] || {}).strike) struck.push({ id, x: cx, y: cy, w: at.w });
    }
    if (view.s > 1.6) {
      for (const m of MIDDLE_PRINT) printLabel(g, m.text, X(m.x), Y(m.z), Math.max(8.5, lotPx - 1.5), { up: m.up, colour: '#55687a', weight: 700, spacing: 1.4 });
    }
    if (view.s > 2.2) {
      g.textBaseline = 'middle';
      for (const p of d.stops) {
        const name = String(p.name || '');
        g.font = `600 ${Math.round(9.5 * u)}px ${PRINT}`;
        const w = g.measureText(name).width;
        const sx = X(p.x);
        const sy = Y(p.z);
        for (const [ox, oy] of [[8, 0], [-8 - w, 0], [-w / 2, -11], [-w / 2, 11]]) {
          if (!claim(sx + ox * (ox > 0 ? k : 1) - 1, sy + oy - 6 * u, w + 2, 12 * u)) continue;
          g.fillStyle = BUS;
          g.textAlign = 'left';
          g.fillText(name, sx + ox * (ox > 0 ? k : 1), sy + oy);
          break;
        }
      }
    }
    roadNames(g, d.roads);

    // --- The pencil, over the print ---
    g.lineCap = 'round';
    for (const s of struck) {
      const rnd = seeded(`strike:${s.id}`);
      g.strokeStyle = PENCIL;
      g.lineWidth = 1.3 * u;
      wobbly(g, [[s.x - s.w / 2 - 4, s.y + 1], [s.x + s.w / 2 + 4, s.y - 1]], rnd, 1.5);
    }
    for (const f of sketchy) {
      const rnd = seeded(`foot:${f.minX}:${f.minZ}`);
      g.strokeStyle = 'rgba(52, 56, 64, 0.55)';
      g.lineWidth = 1;
      wobbly(g, [[X(f.minX), Y(f.minZ)], [X(f.maxX), Y(f.minZ)], [X(f.maxX), Y(f.maxZ)], [X(f.minX), Y(f.maxZ)]], rnd, 1.6, true);
    }
    const handPx = Math.max(12, Math.min(19, 8 + view.s * 1.6));
    for (const [id, l] of lots) {
      if (!d.been.has(id)) continue;
      const pen = LOT_PENCIL[id];
      if (!pen) continue;
      const rnd = seeded(`lot:${id}`);
      const r = lotRect(l);
      const cx = X((r.minX + r.maxX) / 2);
      const p = LOT_PRINT[id] || {};
      const cy = Y(p.look === 'water' ? CANAL.z1 + 6 : (r.minZ + r.maxZ) / 2) + (p.text ? 9 * u : 0);
      let w = 0;
      if (pen.name) w = pencilText(g, pen.name, cx, cy, handPx, rnd);
      const draw = pen.draw || [];
      const sk = Math.max(0.9, Math.min(1.5, view.s / 3.5)) * u;
      draw.forEach((kind, i) => {
        const side = i % 2 ? -1 : 1;
        const n = Math.floor(i / 2);
        const x = cx + side * (w / 2 + 14 * sk + n * 18 * sk);
        sketch(g, kind, x, cy + (rnd() - 0.5) * 6, sk, rnd);
      });
    }
    for (const p of d.places) {
      const note = PLACE_PENCIL[p.id];
      if (!note || !p.seen) continue;
      pencilText(g, note, X(p.x) - 14 * u, Y(p.z) + 18 * u, handPx * 0.85, seeded(`place:${p.id}`), 0.1);
    }
    for (const p of d.phones) {
      if (!p.found) continue;
      const rnd = seeded(`phone:${p.id}`);
      g.strokeStyle = PENCIL;
      g.lineWidth = 1.1 * u;
      wobbly(g, circlePts(X(p.x), Y(p.z), 9 * k, 8), rnd, 2);
      if (p.number) pencilText(g, String(p.number), X(p.x) + 12 * k + 14 * u, Y(p.z) - 8 * u, handPx * 0.85, rnd, 0.12);
    }
    for (const b of d.bikes) {
      const rnd = seeded(`bike:${Math.round(b.x)}:${Math.round(b.z)}`);
      sketch(g, 'bike', X(b.x), Y(b.z), Math.max(0.8, Math.min(1.3, view.s / 4)) * u, rnd);
    }
  }

  // --- Every frame: copy the base, then the marks that pulse --------------------------------------------------
  function drawLive(t) {
    const g = canvas.getContext('2d');
    if (!g) return;
    const u = uiScale();
    const pulse = 0.5 + 0.5 * Math.sin(t / 420);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (base) g.drawImage(base, 0, 0);
    g.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);

    // The day's duties: a ring and the name, strong when it is time.
    for (const p of data.places) {
      const id = p.id || '';
      if (!DUTIES.includes(id) && !p.due) continue;
      const name = DUTY_NAMES[id] || p.name;
      const x = X(p.x);
      const y = Y(p.z);
      const strong = p.due;
      g.strokeStyle = strong ? HERE : 'rgba(38, 50, 61, 0.55)';
      g.lineWidth = strong ? 2.5 : 1.5;
      g.beginPath();
      g.arc(x, y, 7 * u, 0, Math.PI * 2);
      g.stroke();
      if (strong) {
        g.globalAlpha = 0.5 * (1 - pulse);
        g.beginPath();
        g.arc(x, y, (8 + pulse * 7) * u, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }
      g.font = `${strong ? 800 : 600} ${Math.round(12 * u)}px ${PRINT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const w = g.measureText(name).width;
      g.fillStyle = 'rgba(255,255,255,0.88)';
      g.fillRect(x + 10 * u, y - 8 * u, w + 8 * u, 16 * u);
      g.fillStyle = strong ? HERE : 'rgba(38, 50, 61, 0.75)';
      g.fillText(name, x + 14 * u, y + 0.5);
    }

    // You are here: an arrow the way you face, a soft ring breathing round it.
    const me = data.me;
    if (me) {
      const cx = X(me.x);
      const cy = Y(me.z);
      g.fillStyle = `rgba(195, 39, 28, ${0.16 + 0.12 * (1 - pulse)})`;
      g.beginPath();
      g.arc(cx, cy, (15 + pulse * 6) * u, 0, Math.PI * 2);
      g.fill();
      const { dx, dy } = arrowDir(me.yaw);
      const len = 12 * u;
      const half = 8 * u;
      const nx = -dy;
      const ny = dx;
      g.beginPath();
      g.moveTo(cx + dx * len, cy + dy * len);
      g.lineTo(cx - dx * len * 0.7 + nx * half, cy - dy * len * 0.7 + ny * half);
      g.lineTo(cx - dx * len * 0.3, cy - dy * len * 0.3);
      g.lineTo(cx - dx * len * 0.7 - nx * half, cy - dy * len * 0.7 - ny * half);
      g.closePath();
      g.fillStyle = HERE;
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.lineJoin = 'round';
      g.fill();
      g.stroke();
      g.font = `700 ${Math.round(10.5 * u)}px ${PRINT}`;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      const w = g.measureText(MAP_TEXT.here).width;
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fillRect(cx - w / 2 - 4 * u, cy + 18 * u, w + 8 * u, 14 * u);
      g.fillStyle = HERE;
      g.fillText(MAP_TEXT.here, cx, cy + 19.5 * u);
    }
  }

  function render() {
    if (!canvas || !data || !view) return;
    if (dirty && base) {
      drawBase();
      dirty = false;
    }
    drawLive(now());
  }

  // Redraws at about thirty frames a second while open (the pulse), the print only when needed.
  function tick(t) {
    if (!layer) return;
    frame = requestAnimationFrame(tick);
    if (!dirty && t - lastDraw < 33) return;
    lastDraw = t;
    render();
  }

  function changed(next) {
    view = clampView(next, size.w, size.h);
    dirty = true;
    if (typeof requestAnimationFrame !== 'function') render();
  }

  // --- Input --------------------------------------------------------------------------------------------------
  function onWheel(e) {
    e.preventDefault?.();
    const box = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
    const f = Math.exp(-Math.max(-120, Math.min(120, e.deltaY || 0)) * 0.0022);
    changed(zoomAt(view, f, e.clientX - box.left, e.clientY - box.top, size.w, size.h));
  }

  function onDown(e) {
    drag = { x: e.clientX, y: e.clientY, cx: view.cx, cz: view.cz, id: e.pointerId };
    canvas.setPointerCapture?.(e.pointerId);
    canvas.classList?.add('cm-dragging');
  }

  function onMove(e) {
    if (!drag) return;
    changed({ cx: drag.cx - (e.clientX - drag.x) / view.s, cz: drag.cz - (e.clientY - drag.y) / view.s, s: view.s });
  }

  function onUp() {
    if (!drag) return;
    canvas.releasePointerCapture?.(drag.id);
    canvas.classList?.remove?.('cm-dragging');
    drag = null;
  }

  function onDouble() {
    if (data.me) changed({ cx: data.me.x, cz: data.me.z, s: Math.max(view.s, 4) });
  }

  function onKey(e) {
    if (!layer) return;
    const step = STEP_PX / view.s;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault?.();
      changed({ cx: view.cx + moves[e.key][0], cz: view.cz + moves[e.key][1], s: view.s });
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault?.();
      changed(zoomAt(view, 1.3, size.w / 2, size.h / 2, size.w, size.h));
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault?.();
      changed(zoomAt(view, 1 / 1.3, size.w / 2, size.h / 2, size.w, size.h));
    }
  }

  function onResize() {
    if (!canvas) return;
    resize();
    if (typeof requestAnimationFrame !== 'function') render();
  }

  function close() {
    if (!layer) return;
    const was = data;
    if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
    frame = 0;
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKey);
    layer.remove();
    layer = null;
    canvas = null;
    base = null;
    data = null;
    drag = null;
    if (was && typeof was.onClose === 'function') was.onClose();
  }

  function open(next = {}) {
    close();
    // The old onClose may itself have opened something: that is replaced too.
    if (layer) close();
    data = mapData(next);
    layer = document.createElement('div');
    layer.className = 'cm-layer';
    canvas = document.createElement('canvas');
    canvas.className = 'cm-sheet';
    base = document.createElement('canvas');
    const keys = document.createElement('div');
    keys.className = 'cm-keys';
    keys.textContent = `${MAP_TEXT.controls} · ${data.keys} ${MAP_TEXT.close}`;
    layer.append(canvas, keys);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('dblclick', onDouble);
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);
    if (root && root.append) root.append(layer);
    view = null;
    resize();
    const u = uiScale();
    view = openingView(data.me, size.w, size.h, 150 * u);
    dirty = true;
    render();
    if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(tick);
  }

  return {
    open,
    close,
    get isOpen() {
      return layer !== null;
    },
    // Where the map is looking: { cx, cz, s } (for tests).
    get view() {
      return view ? { ...view } : null;
    },
    // The player moved while the map is open: only the marks on top are drawn again.
    update(player) {
      if (!layer || !data || !player) return;
      data.me = { x: Number(player.x) || 0, z: Number(player.z) || 0, yaw: Number(player.yaw) || 0 };
      if (typeof requestAnimationFrame !== 'function') drawLive(now());
    },
  };
}
