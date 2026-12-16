import * as THREE from 'three';
import { makeCanvas, toTexture, fitFont, seededRandom, clamp, num } from './cityKit.js';
import { LOW_DOWN, LOW_LABELS } from '../../data/lowDown.js';

// Low down: nobody in this city looks below the knee, so that is where people leave things for
// each other. Chalk on the paving, scratches on the plinth, buttons against a wall, a wristband
// in the grass. All of it below 0.45 m, and only on offer to somebody crawling (`low: true`).
//
// Two trails: chalk in a child's hand from home past the bronze man, up the north road to the
// gap in the wall; and white stencilled paint from the square along the south road into the old
// station. A few of the neat ones are bait: reading them is noticed (io.suspect).
//
// Three draw calls for the lot: every drawing is a cell of one 1024 x 1024 canvas, merged into one
// mesh; the small objects are one mesh coloured piece by piece; the wristband's light is the third.

// --- Where everything is ----------------------------------------------------------------------------
// `at` [x, y, z]. A drawing lies on the ground (`point` [dx, dz]: the way an arrow points;
// `up` [dx, dz]: the way the top of the words faces) or on a wall (`face` [nx, nz]: the way the
// wall faces). `w` is its width in metres; every drawing is twice as wide as it is high.
// `draw` names the picture; things with no picture (`draw` absent) are small objects instead.
const N = [0, -1];
const S = [0, 1];
const E = [1, 0];
const W = [-1, 0];

export const LOW_SPOTS = [
  // The chalk trail.
  { id: 'homeArrow', draw: 'chalkArrow', at: [2.2, 0.004, -11], point: N, w: 0.6 },
  { id: 'squareArrow', draw: 'chalkArrow', at: [-4.5, 0.004, -43.4], point: N, w: 0.6 },
  { id: 'initials', draw: 'scratch', at: [-5.302, 0.26, -41.1], face: W, w: 0.4 },
  { id: 'dontLook', draw: 'chalkText', at: [-4.5, 0.31, -41.802], face: N, w: 0.76 },
  { id: 'half1', draw: 'chalkText', at: [-1.4, 0.004, -49.6], up: N, w: 0.9 },
  { id: 'streetArrow', draw: 'chalkArrow', at: [2.3, 0.004, -56.5], point: N, w: 0.6 },
  { id: 'buttons', at: [3.34, 0.006, -59.4] },
  { id: 'wristband', at: [-3.72, 0.03, -63.2] },
  { id: 'half2', draw: 'chalkText', at: [2.0, 0.004, -68.6], up: N, w: 1.0 },
  { id: 'roadArrow', draw: 'chalkArrow', at: [6.5, 0.012, -71.0], point: E, w: 0.6 },
  { id: 'drawing', draw: 'drawing', at: [17.6, 0.16, -67.548], face: N, w: 0.5 },
  { id: 'half3', draw: 'chalkText', at: [24, 0.004, -69.0], up: E, w: 0.9 },
  { id: 'avenueArrow', draw: 'chalkArrow', at: [33, 0.012, -71.3], point: E, w: 0.6 },
  { id: 'coins', at: [40.5, 0.004, -69.2] },
  { id: 'nestedDoors', draw: 'doors', at: [47.7, 0.16, -67.548], face: N, w: 0.5 },
  { id: 'half4', draw: 'chalkText', at: [53.4, 0.012, -71.2], up: E, w: 0.9 },
  { id: 'groundArrow', draw: 'dirtArrow', at: [57, 0.008, -73], point: E, w: 0.7 },
  { id: 'half5', draw: 'chalkText', at: [60.6, 0.008, -73.0], up: E, w: 0.9 },
  { id: 'lastMark', draw: 'figure', at: [64.75, 0.008, -72.5], point: E, w: 0.5 },
  { id: 'kioskWorn', draw: 'worn', at: [6.846, 0.2, -38], face: W, w: 0.5 },
  // The white paint.
  { id: 'squareStencil', draw: 'stencilText', at: [-8.6, 0.004, -31.6], up: W, w: 0.9 },
  { id: 'roadStencil', draw: 'stencilArrow', at: [-16, 0.012, -27.4], point: W, w: 0.7 },
  { id: 'notFar', draw: 'stencilText', at: [-30, 0.012, -27.0], up: W, w: 0.9 },
  { id: 'forecourtStencil', draw: 'stencilArrow', at: [-46, 0.008, -27], point: W, w: 0.7 },
  { id: 'follow', draw: 'stencilText', at: [-72.5, 0.012, -27], up: W, w: 1.1 },
  // Bait.
  { id: 'wellDone', draw: 'stencilText', at: [5.4, 0.004, -40.6], up: N, w: 1.0 },
  { id: 'restHere', draw: 'stencilText', at: [-2.5, 0.004, -66.6], up: W, w: 0.8 },
];

// The chalk trail in order, home to the wall, and the white paint, square to the shutter.
export const TRAIL = ['homeArrow', 'squareArrow', 'dontLook', 'half1', 'streetArrow', 'half2', 'roadArrow', 'drawing', 'half3', 'avenueArrow', 'nestedDoors', 'half4', 'groundArrow', 'half5', 'lastMark'];
export const WRONG_TRAIL = ['squareStencil', 'roadStencil', 'notFar', 'forecourtStencil', 'follow'];

// The lines for one thing, today, for a player who has already seen these endings.
export function linesFor(id, day = 1, memory = []) {
  const t = LOW_DOWN[id];
  if (!t) return [];
  const seen = Array.isArray(memory) ? memory : [];
  if (t.seen) {
    for (const [ending, lines] of Object.entries(t.seen)) {
      if (ending === 'any' ? seen.length > 0 : seen.includes(ending)) return lines.slice();
    }
  }
  if (Array.isArray(t.days) && t.days.length) {
    const d = Math.max(1, Math.floor(num(day, 1)));
    return t.days[(d - 1) % t.days.length].slice();
  }
  return t.lines.slice();
}

// --- The pictures -----------------------------------------------------------------------------------

const COLS = 4;
const ROWS = 8;
const CW = 256;
const CH = 128;
const CHALK = 'rgba(238,236,226,';
const PAINT = '#f6f6f2';

// Chalk: drawn several times, a little off, thin and powdery.
function chalkStroke(g, rnd, path, width = 7) {
  for (let k = 0; k < 3; k++) {
    g.strokeStyle = `${CHALK}${0.35 + rnd() * 0.25})`;
    g.lineWidth = width * (0.6 + rnd() * 0.5);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    path.forEach(([x, y], i) => {
      const jx = x + (rnd() - 0.5) * 3;
      const jy = y + (rnd() - 0.5) * 3;
      if (i) g.lineTo(jx, jy);
      else g.moveTo(jx, jy);
    });
    g.stroke();
  }
}

function arrowPath(x0, x1, y) {
  return [[x0, y], [x1, y], [x1 - 34, y - 26], [x1, y], [x1 - 34, y + 26]];
}

function chalkText(g, rnd, text, x, y, w, h) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitFont(g, text, h, w, 'normal');
  for (let k = 0; k < 2; k++) {
    g.fillStyle = `${CHALK}${0.35 + rnd() * 0.2})`;
    g.save();
    g.translate(x + (rnd() - 0.5) * 2, y + (rnd() - 0.5) * 2);
    g.rotate((rnd() - 0.5) * 0.03);
    g.fillText(text, 0, 0);
    g.restore();
  }
}

// One cell. (x, y) is its top-left corner on the atlas.
function drawCell(g, kind, mark, x, y, rnd) {
  g.save();
  g.beginPath();
  g.rect(x, y, CW, CH);
  g.clip();
  g.translate(x, y);
  const words = mark || '';
  if (kind === 'chalkArrow') chalkStroke(g, rnd, arrowPath(30, 226, 64), 9);
  else if (kind === 'dirtArrow') {
    g.strokeStyle = 'rgba(60,48,34,0.75)';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    arrowPath(30, 226, 64).forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.stroke();
  } else if (kind === 'stencilArrow') {
    g.fillStyle = PAINT;
    g.beginPath();
    g.moveTo(26, 50);
    g.lineTo(160, 50);
    g.lineTo(160, 22);
    g.lineTo(232, 64);
    g.lineTo(160, 106);
    g.lineTo(160, 78);
    g.lineTo(26, 78);
    g.closePath();
    g.fill();
  } else if (kind === 'chalkText') {
    // Long words go on two lines, as a hand on the ground would write them.
    const parts = words.split(' ');
    if (words.length > 16 && parts.length > 2) {
      const cut = Math.ceil(parts.length / 2);
      chalkText(g, rnd, parts.slice(0, cut).join(' '), CW / 2, 40, CW - 20, 34);
      chalkText(g, rnd, parts.slice(cut).join(' '), CW / 2, 88, CW - 20, 34);
    } else chalkText(g, rnd, words, CW / 2, 64, CW - 20, 44);
  } else if (kind === 'stencilText') {
    g.fillStyle = PAINT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const parts = words.split(' ');
    if (words.length > 14 && parts.length > 2) {
      const cut = Math.ceil(parts.length / 2);
      fitFont(g, parts.slice(0, cut).join(' '), 40, CW - 16);
      g.fillText(parts.slice(0, cut).join(' '), CW / 2, 40);
      fitFont(g, parts.slice(cut).join(' '), 40, CW - 16);
      g.fillText(parts.slice(cut).join(' '), CW / 2, 90);
    } else {
      fitFont(g, words, 54, CW - 16);
      g.fillText(words, CW / 2, 66);
    }
  } else if (kind === 'scratch') {
    g.strokeStyle = 'rgba(214,210,198,0.9)';
    g.fillStyle = 'rgba(214,210,198,0.9)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fitFont(g, words, 40, CW - 30, 'normal');
    g.fillText(words, CW / 2, 64);
    g.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(140 + rnd() * 10, 46 + i * 7);
      g.lineTo(226 + rnd() * 10, 50 + i * 6);
      g.stroke();
    }
  } else if (kind === 'drawing') {
    // A long wall; under it a small figure on hands and knees; on the far side, a tree.
    g.strokeStyle = 'rgba(232,230,220,0.9)';
    g.lineWidth = 4;
    g.strokeRect(70, 12, 40, 102);
    chalkStroke(g, rnd, [[8, 114], [248, 114]], 4);
    chalkStroke(g, rnd, [[52, 100], [88, 100]], 5);
    chalkStroke(g, rnd, [[56, 100], [56, 112]], 4);
    chalkStroke(g, rnd, [[84, 100], [84, 112]], 4);
    g.fillStyle = 'rgba(240,200,90,0.9)';
    g.beginPath();
    g.arc(96, 98, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(120,170,90,0.9)';
    g.beginPath();
    g.arc(196, 52, 28, 0, Math.PI * 2);
    g.fill();
    chalkStroke(g, rnd, [[196, 80], [196, 112]], 6);
  } else if (kind === 'doors') {
    let w = 92;
    let h = 116;
    let bottom = 122;
    while (w > 6) {
      chalkStroke(g, rnd, [[CW / 2 - w / 2, bottom], [CW / 2 - w / 2, bottom - h], [CW / 2 + w / 2, bottom - h], [CW / 2 + w / 2, bottom]], 4);
      w *= 0.62;
      h *= 0.66;
    }
  } else if (kind === 'figure') {
    // On hands and knees, head toward the right (toward the wall).
    chalkStroke(g, rnd, [[80, 60], [170, 56]], 7);
    chalkStroke(g, rnd, [[90, 60], [84, 104]], 6);
    chalkStroke(g, rnd, [[110, 60], [116, 104]], 6);
    chalkStroke(g, rnd, [[160, 58], [154, 104]], 6);
    chalkStroke(g, rnd, [[166, 58], [176, 104]], 6);
    g.strokeStyle = `${CHALK}0.8)`;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(192, 48, 14, 0, Math.PI * 2);
    g.stroke();
  } else if (kind === 'worn') {
    g.fillStyle = 'rgba(120,124,128,0.75)';
    g.beginPath();
    g.ellipse(CW / 2, 80, 100, 34, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(160,150,130,0.6)';
    for (let i = 0; i < 30; i++) g.fillRect(40 + rnd() * 170, 56 + rnd() * 50, 4 + rnd() * 10, 2 + rnd() * 3);
  }
  // Chalk is powdery: rub tiny specks out of it.
  if (kind.startsWith('chalk') || kind === 'drawing' || kind === 'doors' || kind === 'figure') {
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0,0,0,0.7)';
    for (let i = 0; i < 700; i++) g.fillRect(rnd() * CW, rnd() * CH, 1 + rnd() * 2, 1 + rnd() * 2);
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}

// --- The build --------------------------------------------------------------------------------------

// A box or cylinder painted one colour (the small things are one mesh, coloured piece by piece).
function tinted(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const col = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
}

export function createLowDown(kit, { io = {}, rng = Math.random } = {}) {
  const P = kit.part('lowDown');
  const rnd = seededRandom(Math.floor(num(typeof rng === 'function' ? rng() : 0.5, 0.5) * 1e6) + 1);
  const sound = (name) => io?.sound?.[name]?.();

  // The atlas: one cell for each picture that is not the same as another.
  const [canvas, g] = makeCanvas(COLS * CW, ROWS * CH);
  g.clearRect(0, 0, COLS * CW, ROWS * CH);
  const cells = new Map();
  for (const s of LOW_SPOTS) {
    if (!s.draw) continue;
    const mark = LOW_DOWN[s.id]?.mark || '';
    const key = `${s.draw}|${mark}`;
    if (cells.has(key)) continue;
    const i = cells.size;
    cells.set(key, i);
    drawCell(g, s.draw, mark, (i % COLS) * CW, Math.floor(i / COLS) * CH, rnd);
  }
  const atlas = toTexture(canvas);
  kit.mat('lowChalk', '#ffffff', { map: kit.keepTex(atlas), transparent: false, alphaTest: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  kit.mat('lowThings', '#ffffff', { vertexColors: true });

  // One flat drawing, on the ground or a wall, showing its own cell of the atlas.
  function decal(s) {
    const i = cells.get(`${s.draw}|${LOW_DOWN[s.id]?.mark || ''}`);
    const w = s.w;
    const h = w / 2;
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv;
    const u0 = (i % COLS) / COLS;
    const v1 = 1 - Math.floor(i / COLS) / ROWS;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) / COLS, v1 - (1 - uv.getY(k)) / ROWS);
    const [x, y, z] = s.at;
    if (s.face) geo.rotateY(Math.atan2(s.face[0], s.face[1]));
    else {
      geo.rotateX(-Math.PI / 2);
      if (s.point) geo.rotateY(Math.atan2(-s.point[1], s.point[0]));
      else if (s.up) geo.rotateY(Math.atan2(-s.up[0], -s.up[1]));
    }
    geo.translate(x, y, z);
    P.push('lowChalk', geo);
  }

  // The small objects: buttons in a row, a wristband, coins on their edges in a crack.
  const BUTTONS = ['#3b3a38', '#c9b48a', '#7a2f2a', '#2f4a6a', '#d9d4c4', '#5d6b45', '#8a6a3c'];
  function things(s) {
    const [x, y, z] = s.at;
    if (s.id === 'buttons') {
      BUTTONS.forEach((c, k) => P.push('lowThings', tinted(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 10).translate(x, y, z - k * 0.05), c)));
    } else if (s.id === 'wristband') {
      P.push('lowThings', tinted(new THREE.TorusGeometry(0.036, 0.008, 4, 16).rotateX(Math.PI / 2).translate(x, y - 0.02, z), '#d9dcd6'));
      P.push('lowThings', tinted(new THREE.BoxGeometry(0.03, 0.012, 0.02).translate(x + 0.036, y - 0.015, z), '#4d5157'));
    } else if (s.id === 'coins') {
      for (let k = 0; k < 3; k++) P.push('lowThings', tinted(new THREE.CylinderGeometry(0.012, 0.012, 0.002, 10).rotateX(Math.PI / 2).translate(x + k * 0.04, 0.012, z), '#b59a52'));
      P.push('lowThings', tinted(new THREE.BoxGeometry(0.2, 0.002, 0.01).translate(x + 0.04, 0.003, z), '#3f3e3a')); // the crack
    }
  }

  for (const s of LOW_SPOTS) (s.draw ? decal : things)(s);
  P.finish();

  // The wristband's light: a red point that blinks.
  const band = LOW_SPOTS.find((s) => s.id === 'wristband').at;
  const blink = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.008), new THREE.MeshBasicMaterial({ color: '#ff3b2f' }));
  blink.position.set(band[0] + 0.036, band[1] - 0.008, band[2]);
  blink.name = 'lowBlink';
  P.group.add(blink);

  // --- Reading them ---
  let day = 1;
  let memory = [];
  let reads = 0; // things read this life, for the first one noticed
  const baitToday = new Set(); // bait read today: noticed only once a day each

  const spots = LOW_SPOTS.map((s) => {
    const t = LOW_DOWN[s.id];
    const [x, y, z] = s.at;
    return {
      id: `low:${s.id}`,
      pos: new THREE.Vector3(x, Math.max(y, 0.02), z),
      radius: 1.7,
      minDot: 0.55,
      low: true,
      label: LOW_LABELS[t.label] || LOW_LABELS.chalk,
      use() {
        sound(t.sound || (t.bait || s.draw?.startsWith('stencil') ? 'paper' : 'rustle'));
        io?.read?.({ kind: 'look', title: t.title, lines: linesFor(s.id, day, memory) });
        if (reads++ === 0) io?.noticed?.('lowDown');
        if (s.id === TRAIL[TRAIL.length - 1]) io?.noticed?.('lowTrail');
        if (s.id === WRONG_TRAIL[WRONG_TRAIL.length - 1]) io?.noticed?.('lowLure');
        if (t.bait && !baitToday.has(s.id)) {
          baitToday.add(s.id);
          io?.suspect?.(8, 'lowBait');
        }
      },
    };
  });

  // A new day: the lines that change with it, and what this player has already lived through.
  function reset({ day: d = 1, memory: m = [] } = {}) {
    day = Math.max(1, Math.floor(num(d, 1)));
    memory = Array.isArray(m) ? m.filter((e) => typeof e === 'string') : [];
    baitToday.clear();
  }

  // Only the wristband moves: its light, for a moment every second or so, while anyone is near.
  let t = 0;
  function update(dt, player) {
    t += clamp(num(dt, 0), 0, 0.1);
    const p = player && player.position ? player.position : player;
    const near = p && Number.isFinite(p.x) && Math.abs(p.x - band[0]) < 30 && Math.abs(p.z - band[2]) < 30;
    blink.visible = Boolean(near) && t % 1.3 < 0.18;
  }

  reset({});
  return { part: P, group: P.group, spots, reset, update, atlas };
}
