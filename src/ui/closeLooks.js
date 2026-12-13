import './closeLooks.css';

// "Close look" pictures over the 3D view: a drawing handed in by the caller (a sheet of
// paper and the like), or two floor-tile swatches side by side so a colour change that
// is invisible step by step becomes obvious. The layer never takes input.

const FADE_MS = 350;
const FROM_DEFAULT = '#ffffff';
const TO_DEFAULT = '#c3271c';

// Accept only '#rgb' / '#rrggbb'; anything else falls back.
function cleanHex(hex, fallback) {
  if (typeof hex !== 'string') return fallback;
  let h = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, (c) => c + c);
  return /^[0-9a-f]{6}$/i.test(h) ? `#${h.toLowerCase()}` : fallback;
}

function finite(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

// Two frames later, so the starting opacity is painted before the transition begins.
// Falls back to a timer where requestAnimationFrame is missing.
function nextFrames(fn) {
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (f) => setTimeout(f, 16);
  const ids = { a: 0, b: 0 };
  ids.a = raf(() => {
    ids.b = raf(fn);
  });
  return ids;
}

function cancelFrames(ids) {
  if (!ids) return;
  const cancel = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout;
  cancel(ids.a);
  cancel(ids.b);
}

// A small patch of 3 x 3 square tiles with thin grout, drawn once.
function drawTiles(color) {
  const c = document.createElement('canvas');
  const tiles = 3;
  const tile = 120;
  const grout = 4;
  const size = tiles * tile;
  c.width = size;
  c.height = size;
  c.className = 'cl-swatch';
  const g = c.getContext ? c.getContext('2d') : null;
  if (!g) return c;
  g.fillStyle = '#8d877d';
  g.fillRect(0, 0, size, size);
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const px = x * tile + grout / 2;
      const py = y * tile + grout / 2;
      g.fillStyle = color;
      g.fillRect(px, py, tile - grout, tile - grout);
      // A faint top-left sheen so the tiles read as glazed, without changing the colour.
      const sheen = g.createLinearGradient(px, py, px + tile, py + tile);
      sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.05)');
      g.fillStyle = sheen;
      g.fillRect(px, py, tile - grout, tile - grout);
    }
  }
  return c;
}

function swatch(color, label, side) {
  const fig = document.createElement('div');
  fig.className = `cl-tile ${side}`;
  const cap = document.createElement('div');
  cap.className = 'cl-label';
  cap.textContent = typeof label === 'string' ? label : '';
  fig.append(drawTiles(color), cap);
  return fig;
}

export function createCloseLooks(root) {
  let layer = null;
  let open = false;
  let frames = null;
  let removeTimer = 0;

  function clear() {
    cancelFrames(frames);
    frames = null;
    clearTimeout(removeTimer);
    removeTimer = 0;
    if (layer) layer.remove();
    layer = null;
    open = false;
  }

  // Replace whatever is showing and fade the new layer in.
  function mount(className, children) {
    clear();
    layer = document.createElement('div');
    layer.className = `cl-layer ${className}`;
    layer.append(...children);
    if (root && typeof root.append === 'function') root.append(layer);
    open = true;
    const shown = layer;
    frames = nextFrames(() => {
      frames = null;
      shown.classList.add('show');
    });
  }

  return {
    showPicture(options) {
      try {
        const { canvas, maxWidth = 520, tilt = -1.5 } = options && typeof options === 'object' ? options : {};
        if (!canvas || typeof canvas !== 'object' || canvas.nodeType !== 1) {
          clear();
          return;
        }
        const w = Math.max(40, finite(maxWidth, 520));
        const t = Math.max(-20, Math.min(20, finite(tilt, -1.5)));
        if (canvas.classList) canvas.classList.add('cl-picture');
        canvas.style.maxWidth = `min(${w}px, 92vw)`;
        canvas.style.transform = `rotate(${t}deg)`;
        mount('cl-pic', [canvas]);
      } catch (err) {
        console.error('closeLooks.showPicture', err);
      }
    },
    showTileCompare(options) {
      try {
        const { from, to, labelFrom = '', labelTo = '' } = options && typeof options === 'object' ? options : {};
        const a = cleanHex(from, FROM_DEFAULT);
        const b = cleanHex(to, TO_DEFAULT);
        const pair = document.createElement('div');
        pair.className = 'cl-pair';
        pair.append(swatch(a, labelFrom, 'cl-left'), swatch(b, labelTo, 'cl-right'));
        mount('cl-compare', [pair]);
      } catch (err) {
        console.error('closeLooks.showTileCompare', err);
      }
    },
    hide() {
      if (!layer) return;
      open = false;
      cancelFrames(frames);
      frames = null;
      layer.classList.remove('show');
      clearTimeout(removeTimer);
      removeTimer = setTimeout(clear, FADE_MS);
    },
    get isOpen() {
      return open;
    },
  };
}
