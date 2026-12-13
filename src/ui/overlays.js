import './overlays.css';

// "Close look" pictures shown over the 3D view during story moments: the notebook of
// coloured squares and the framed poster. Everything is drawn once onto canvases.

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const INK = '#1d1d1b';
const PALE = 'rgba(40,40,40,0.34)';
const FADE_MS = 350;

// Seeded PRNG so the hand-coloured wobble is the same every time.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// '#rgb' or '#rrggbb' to [r, g, b]; anything else falls back.
function parseHex(hex, fallback) {
  if (typeof hex !== 'string') return fallback;
  let h = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, (c) => c + c);
  if (!/^[0-9a-f]{6}$/i.test(h)) return fallback;
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
}

const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function makeCanvas(w, h, className) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  if (className) c.className = className;
  return [c, c.getContext('2d')];
}

// One pencil-crayon square: a soft fill, diagonal strokes in a slightly deeper shade,
// and a light graphite outline so even the white one shows.
function crayonSquare(g, cx, cy, size, rgb, rand) {
  const s = size * (0.94 + rand() * 0.08);
  g.save();
  g.translate(cx + (rand() - 0.5) * size * 0.06, cy + (rand() - 0.5) * size * 0.06);
  g.rotate((rand() - 0.5) * 0.09);
  const h = s / 2;
  g.fillStyle = css(rgb, 0.92);
  g.fillRect(-h, -h, s, s);
  g.beginPath();
  g.rect(-h, -h, s, s);
  g.clip();
  g.strokeStyle = css(mix(rgb, [60, 50, 45], 0.07), 0.35);
  g.lineWidth = Math.max(1, s * 0.035);
  const step = s * 0.09;
  for (let d = -s; d < s; d += step) {
    const j = (rand() - 0.5) * step * 0.5;
    g.beginPath();
    g.moveTo(-h + d + j, h);
    g.lineTo(h + d + j, -h);
    g.stroke();
  }
  g.restore();
  g.save();
  g.translate(cx, cy);
  g.rotate((rand() - 0.5) * 0.09);
  g.strokeStyle = 'rgba(90,88,84,0.55)';
  g.lineWidth = Math.max(1, s * 0.025);
  g.strokeRect(-h, -h, s, s);
  g.restore();
}

function drawNotebook(count, from, to) {
  const W = 900;
  const H = 1160;
  const [c, g] = makeCanvas(W, H, 'ov-page');
  g.fillStyle = '#f6f3ea';
  g.fillRect(0, 0, W, H);
  // Faint blue-grey ruling and a grey margin line (kept off the reserved colours).
  g.strokeStyle = 'rgba(120,140,160,0.35)';
  g.lineWidth = 2;
  for (let y = 120; y < H; y += 40) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  g.strokeStyle = 'rgba(110,110,120,0.4)';
  g.beginPath();
  g.moveTo(96, 0);
  g.lineTo(96, H);
  g.stroke();
  const cols = 10;
  const rows = Math.ceil(count / cols);
  const cell = Math.min(72, (W - 170) / cols, (H - 220) / rows);
  const x0 = 130 + cell / 2;
  const y0 = 150 + cell / 2;
  const rand = seeded(1958);
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 1;
    const x = x0 + (i % cols) * cell;
    const y = y0 + Math.floor(i / cols) * cell;
    crayonSquare(g, x, y, cell * 0.78, mix(from, to, t), rand);
  }
  return c;
}

// The last square held flat against the floor it was coloured to match.
function drawFloor(to) {
  const W = 900;
  const H = 680;
  const [c, g] = makeCanvas(W, H, 'ov-floor');
  g.fillStyle = '#7c7265';
  g.fillRect(0, 0, W, H);
  const tile = 170;
  const grout = 5;
  g.fillStyle = css(to);
  for (let y = -60; y < H; y += tile) {
    for (let x = -40; x < W; x += tile) g.fillRect(x + grout / 2, y + grout / 2, tile - grout, tile - grout);
  }
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.35)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 8;
  g.fillStyle = css(to);
  // A shadow-casting rect kept smaller than the crayon square so only the shadow shows.
  g.fillRect(W / 2 - 130, H / 2 - 130, 260, 260);
  g.restore();
  crayonSquare(g, W / 2, H / 2, 300, to, seeded(7));
  return c;
}

// Poster at three times the in-game texture's 256x352. 'print' is the poster as on the
// wall (small words pale); 'ink' is only the small words in full ink, faded in on top.
function drawPoster(mode) {
  const S = 3;
  const W = 256 * S;
  const H = 352 * S;
  const [c, g] = makeCanvas(W, H, mode === 'ink' ? 'ov-ink' : '');
  g.scale(S, S);
  g.textBaseline = 'alphabetic';
  if (mode !== 'ink') {
    g.fillStyle = '#efece4';
    g.fillRect(0, 0, 256, 352);
    // Head and shoulders: smooth, plain, no features beyond dots and a smile.
    const head = g.createRadialGradient(112, 88, 10, 128, 104, 66);
    head.addColorStop(0, '#e2ddd1');
    head.addColorStop(1, '#d3ccbe');
    g.fillStyle = head;
    g.beginPath();
    g.arc(128, 104, 64, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c9c2b3';
    g.beginPath();
    g.ellipse(128, 196, 92, 42, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = '#3b3a37';
    g.beginPath();
    g.arc(104, 94, 6, 0, Math.PI * 2);
    g.arc(152, 94, 6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#3b3a37';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(128, 108, 34, Math.PI * 0.18, Math.PI * 0.82);
    g.stroke();
    g.fillStyle = '#efece4';
    g.fillRect(0, 196, 256, 156);
  }
  // WATCH and ING share a baseline so they read as one word.
  g.font = `900 46px ${FONT}`;
  const wWatch = g.measureText('WATCH').width;
  g.font = `600 15px ${FONT}`;
  const wIng = g.measureText('ING').width;
  const x0 = (256 - wWatch - wIng - 2) / 2;
  const base = 256;
  g.fillStyle = mode === 'ink' ? INK : PALE;
  g.textAlign = 'left';
  g.fillText('WE ARE', x0 + 2, base - 38);
  g.fillText('ING', x0 + wWatch + 2, base);
  if (mode !== 'ink') {
    g.fillStyle = INK;
    g.font = `900 46px ${FONT}`;
    g.fillText('WATCH', x0, base);
    g.textAlign = 'center';
    g.fillText('FOR', 128, 298);
    g.fillText('DANGER', 128, 340);
  }
  return c;
}

export function createOverlays(root) {
  let layer = null;
  let open = false;
  let raf = 0;
  let removeTimer = 0;

  function clear() {
    cancelAnimationFrame(raf);
    clearTimeout(removeTimer);
    raf = 0;
    if (layer) layer.remove();
    layer = null;
    open = false;
  }

  // Replace whatever is showing and fade the new layer in on the next frame.
  function mount(className, children, onShown) {
    clear();
    layer = document.createElement('div');
    layer.className = `ov-layer ${className}`;
    layer.append(...children);
    // First in the UI root, so the HUD, captions, pause panel and menus all draw over it.
    if (root && root.prepend) root.prepend(layer);
    open = true;
    const shown = layer;
    raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        raf = 0;
        shown.classList.add('show');
        if (onShown) onShown();
      });
    });
  }

  return {
    showNotebook({ squares = 58, from = '#ffffff', to = '#e9b9b0', stage = 'grid' } = {}) {
      const n = Math.max(1, Math.min(120, Math.round(Number(squares)) || 58));
      const a = parseHex(from, [255, 255, 255]);
      const b = parseHex(to, [233, 185, 176]);
      const page = drawNotebook(n, a, b);
      if (stage === 'match') mount('ov-match', [page, drawFloor(b)]);
      else mount('ov-grid', [page]);
    },
    showPoster({ highlight = false } = {}) {
      const frame = document.createElement('div');
      frame.className = 'ov-frame';
      const ink = drawPoster('ink');
      frame.append(drawPoster('print'), ink);
      mount('ov-poster', [frame], highlight ? () => ink.classList.add('on') : null);
    },
    hide() {
      if (!layer) return;
      open = false;
      cancelAnimationFrame(raf);
      raf = 0;
      layer.classList.remove('show');
      clearTimeout(removeTimer);
      removeTimer = setTimeout(clear, FADE_MS);
    },
    get isOpen() {
      return open;
    },
  };
}
