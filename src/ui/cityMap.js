import './cityMap.css';
import { mapTransform, mapBounds, arrowDir, labelSpots } from '../game/mapMath.js';

// A top-down map of the walkable city, drawn like an official civic map on one canvas.
// Like the reader, the only input it takes itself is a click or tap, which closes it.

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const SHEET = '#f4f1e8';
const GROUND = '#dcd6c8';
const STREET = '#fcfaf4';
const BLOCK = '#aaa396';
const INK = '#1f1f1d';
const ACCENT = '#f2c318';
const HERE = '#c3271c';
const CLICK_GRACE_MS = 200;
// Grid spacing in world units: the first one that leaves at least this many pixels.
const GRID_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500];
const GRID_MIN_PX = 18;

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function finite(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function rectList(list) {
  return (Array.isArray(list) ? list : []).filter(
    (r) => r && [r.minX, r.maxX, r.minZ, r.maxZ].every((v) => Number.isFinite(Number(v))),
  );
}

function pointList(list) {
  return (Array.isArray(list) ? list : []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z));
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function createCityMap(root, { title } = {}) {
  let layer = null;
  let canvas = null;
  let data = null;
  let openedAt = 0;

  function uiScale() {
    const px = root && typeof getComputedStyle === 'function' ? parseFloat(getComputedStyle(root).fontSize) : 16;
    return Number.isFinite(px) && px > 0 ? px / 16 : 1;
  }

  function draw() {
    if (!canvas || !data) return;
    const s = uiScale();
    const em = 16 * s;
    // Leave room round the sheet and for the quiet line under it.
    const cssW = Math.max(200, Math.min(window.innerWidth - 2 * em, 1100 * s));
    const cssH = Math.max(160, Math.min(window.innerHeight - 5 * em, 820 * s));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    // Setting a canvas's size throws its memory away and makes a new one, so only do it
    // when the size really changed: update() redraws every frame while the map is open.
    const pxW = Math.round(cssW * dpr);
    const pxH = Math.round(cssH * dpr);
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    }
    const g = canvas.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    // The sheet and its heading.
    g.fillStyle = SHEET;
    g.fillRect(0, 0, cssW, cssH);
    const m = Math.round(14 * s);
    const headH = Math.round(36 * s);
    g.fillStyle = INK;
    g.font = `800 ${Math.round(20 * s)}px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(String(title || 'Map').toUpperCase(), m, m + headH / 2);

    // North mark at the right of the heading, out of the map itself, so it never hides
    // the player's arrow or a label.
    const nx = cssW - m - 8 * s;
    const ny = m + headH / 2 - 10 * s;
    g.beginPath();
    g.moveTo(nx, ny);
    g.lineTo(nx + 7 * s, ny + 20 * s);
    g.lineTo(nx, ny + 15 * s);
    g.lineTo(nx - 7 * s, ny + 20 * s);
    g.closePath();
    g.fill();
    g.font = `800 ${Math.round(14 * s)}px ${FONT}`;
    g.textAlign = 'right';
    g.fillText('N', nx - 11 * s, m + headH / 2);
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.strokeRect(m / 2, m / 2, cssW - m, cssH - m);

    const area = { x: m, y: m + headH, w: cssW - 2 * m, h: cssH - headH - 2 * m };
    g.fillStyle = GROUND;
    g.fillRect(area.x, area.y, area.w, area.h);

    const walkable = rectList(data.walkable);
    const blocks = rectList(data.blocks);
    const places = pointList(data.places);
    const marks = pointList(data.marks);
    const player = data.player && Number.isFinite(data.player.x) && Number.isFinite(data.player.z) ? data.player : null;
    const bounds = mapBounds(walkable.length ? walkable : blocks, [...places, ...marks, ...(player ? [player] : [])]);
    const t = mapTransform(bounds, area.w, area.h, Math.round(26 * s));
    const X = (wx) => area.x + t.x(wx);
    const Y = (wz) => area.y + t.y(wz);

    g.save();
    g.beginPath();
    g.rect(area.x, area.y, area.w, area.h);
    g.clip();

    // Fine grid on whole world units, so it stays put as the player moves.
    const step = GRID_STEPS.find((u) => u * t.scale >= GRID_MIN_PX * s) || GRID_STEPS[GRID_STEPS.length - 1];
    g.strokeStyle = 'rgba(60, 70, 80, 0.13)';
    g.lineWidth = 1;
    g.beginPath();
    const wx0 = bounds.minX - (area.w / t.scale);
    const wx1 = bounds.maxX + (area.w / t.scale);
    const wz0 = bounds.minZ - (area.h / t.scale);
    const wz1 = bounds.maxZ + (area.h / t.scale);
    for (let u = Math.ceil(wx0 / step) * step; u <= wx1; u += step) {
      const px = Math.round(X(u)) + 0.5;
      g.moveTo(px, area.y);
      g.lineTo(px, area.y + area.h);
    }
    for (let u = Math.ceil(wz0 / step) * step; u <= wz1; u += step) {
      const py = Math.round(Y(u)) + 0.5;
      g.moveTo(area.x, py);
      g.lineTo(area.x + area.w, py);
    }
    g.stroke();

    const fillRects = (list, fill, stroke) => {
      g.fillStyle = fill;
      g.strokeStyle = stroke;
      g.lineWidth = 1;
      for (const r of list) {
        const x = X(r.minX);
        const y = Y(r.minZ);
        g.fillRect(x, y, X(r.maxX) - x, Y(r.maxZ) - y);
      }
      if (!stroke) return;
      for (const r of list) {
        const x = X(r.minX);
        const y = Y(r.minZ);
        g.strokeRect(x, y, X(r.maxX) - x, Y(r.maxZ) - y);
      }
    };
    fillRects(blocks, BLOCK, 'rgba(60, 55, 45, 0.45)');
    fillRects(walkable, STREET, null);

    // Places: a dot when known, a small "?" when not.
    const dotR = 4.5 * s;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const p of places) {
      if (p.known) {
        g.fillStyle = INK;
        g.beginPath();
        g.arc(X(p.x), Y(p.z), dotR, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillStyle = 'rgba(31, 31, 29, 0.55)';
        g.font = `700 ${Math.round(14 * s)}px ${FONT}`;
        g.fillText('?', X(p.x), Y(p.z));
      }
    }
    for (const p of marks) {
      g.fillStyle = ACCENT;
      g.strokeStyle = INK;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(X(p.x), Y(p.z), dotR * 1.4, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // The player: a solid arrow with a white edge so it reads on any colour.
    if (player) {
      const { dx, dy } = arrowDir(player.yaw);
      const cx = X(player.x);
      const cy = Y(player.z);
      const len = 12 * s;
      const half = 7.5 * s;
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
    }

    // Labels, most important first so they get the best spots.
    const labelFont = `700 ${Math.round(12.5 * s)}px ${FONT}`;
    g.font = labelFont;
    const padX = 5 * s;
    const boxH = Math.round(19 * s);
    const items = [];
    if (player) items.push({ x: X(player.x), y: Y(player.z), text: 'YOU ARE HERE', gap: 15 * s, style: 'here' });
    for (const p of marks) items.push({ x: X(p.x), y: Y(p.z), text: String(p.name || ''), gap: 10 * s, style: 'mark' });
    for (const p of places) {
      if (p.known) items.push({ x: X(p.x), y: Y(p.z), text: String(p.name || ''), gap: 8 * s, style: 'place' });
    }
    const named = items.filter((it) => it.text);
    const spots = labelSpots(named, (text) => ({ w: g.measureText(text).width + padX * 2, h: boxH }), {
      minX: area.x + 2,
      minY: area.y + 2,
      maxX: area.x + area.w - 2,
      maxY: area.y + area.h - 2,
    });
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    named.forEach((it, i) => {
      const r = spots[i];
      if (!r) return;
      const fill = it.style === 'mark' ? ACCENT : it.style === 'here' ? HERE : 'rgba(252, 250, 244, 0.92)';
      roundRect(g, r.x, r.y, r.w, r.h, 3 * s);
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = it.style === 'place' ? 'rgba(31, 31, 29, 0.35)' : INK;
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = it.style === 'here' ? '#fff' : INK;
      g.fillText(it.text, r.x + r.w / 2, r.y + r.h / 2 + 0.5);
    });
    g.restore();

    g.strokeStyle = INK;
    g.lineWidth = 1.5;
    g.strokeRect(area.x, area.y, area.w, area.h);
  }

  function onClick() {
    if (now() - openedAt < CLICK_GRACE_MS) return;
    close();
  }

  function onResize() {
    draw();
  }

  function close() {
    if (!layer) return;
    const was = data;
    layer.removeEventListener('click', onClick);
    window.removeEventListener('resize', onResize);
    layer.remove();
    layer = null;
    canvas = null;
    data = null;
    if (was && typeof was.onClose === 'function') was.onClose();
  }

  function open(next = {}) {
    close();
    // The old onClose may itself have opened something: that is replaced too.
    if (layer) close();
    data = { ...next };
    openedAt = now();
    layer = document.createElement('div');
    layer.className = 'cm-layer';
    canvas = document.createElement('canvas');
    canvas.className = 'cm-sheet';
    const keys = document.createElement('div');
    keys.className = 'cm-keys';
    keys.textContent = `${next.keys || 'Esc'} to close`;
    layer.append(canvas, keys);
    layer.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);
    if (root && root.append) root.append(layer);
    draw();
  }

  return {
    open,
    close,
    get isOpen() {
      return layer !== null;
    },
    update(player) {
      if (!layer || !data || !player) return;
      data.player = { x: finite(player.x), z: finite(player.z), yaw: finite(player.yaw) };
      draw();
    },
  };
}
