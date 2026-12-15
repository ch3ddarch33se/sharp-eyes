// Pure maths for the city map, kept apart from the drawing so Node can test it.
// World: +X is east (right on the map), -Z is north (up on the map).

// Fits a world rectangle into a width x height picture with `pad` pixels on every side,
// keeping proportions and centring whatever space is left over.
export function mapTransform({ minX, maxX, minZ, maxZ }, width, height, pad = 0) {
  const spanX = Math.max(maxX - minX, 1e-6);
  const spanZ = Math.max(maxZ - minZ, 1e-6);
  const innerW = Math.max(width - pad * 2, 1);
  const innerH = Math.max(height - pad * 2, 1);
  const scale = Math.min(innerW / spanX, innerH / spanZ);
  const offX = (width - spanX * scale) / 2;
  const offY = (height - spanZ * scale) / 2;
  return {
    x: (worldX) => offX + (worldX - minX) * scale,
    y: (worldZ) => offY + (worldZ - minZ) * scale,
    scale,
  };
}

// The smallest rectangle holding every given rectangle and point; a plain square
// around the origin when there is nothing at all, so the map never divides by zero.
export function mapBounds(rects = [], points = []) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const r of rects) {
    if (!r) continue;
    minX = Math.min(minX, r.minX);
    maxX = Math.max(maxX, r.maxX);
    minZ = Math.min(minZ, r.minZ);
    maxZ = Math.max(maxZ, r.maxZ);
  }
  for (const p of points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minZ)) return { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
  return { minX, maxX, minZ, maxZ };
}

// Which way the player's arrow points on the map, as a unit step in map pixels.
// Yaw 0 faces -Z (up); positive yaw turns left, the same as the camera.
export function arrowDir(yaw) {
  const a = Number(yaw) || 0;
  return { dx: -Math.sin(a), dy: -Math.cos(a) };
}

function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function inside(r, bounds) {
  return r.x >= bounds.minX && r.y >= bounds.minY && r.x + r.w <= bounds.maxX && r.y + r.h <= bounds.maxY;
}

const SIDES = ['right', 'left', 'above', 'below'];

// Places one text label beside each point without labels overlapping each other, any
// point's own dot, or the edge of the sheet. Tries right, left, above, below in that
// order; an item that fits nowhere gets null and is drawn without its words.
// items: [{ x, y, text, gap? }] in pixels; measure(text) -> { w, h };
// bounds: { minX, minY, maxX, maxY }. Earlier items win, so pass the important ones first.
export function labelSpots(items, measure, bounds) {
  const placed = [];
  const dots = items.map((it) => {
    const g = it.gap ?? 6;
    return { x: it.x - g / 2, y: it.y - g / 2, w: g, h: g };
  });
  return items.map((it, i) => {
    const { w, h } = measure(it.text);
    const g = it.gap ?? 6;
    const spots = {
      right: { x: it.x + g, y: it.y - h / 2 },
      left: { x: it.x - g - w, y: it.y - h / 2 },
      above: { x: it.x - w / 2, y: it.y - g - h },
      below: { x: it.x - w / 2, y: it.y + g },
    };
    for (const side of SIDES) {
      const r = { x: spots[side].x, y: spots[side].y, w, h };
      if (!inside(r, bounds)) continue;
      if (placed.some((p) => overlaps(r, p))) continue;
      if (dots.some((d, j) => j !== i && overlaps(r, d))) continue;
      const spot = { ...r, side };
      placed.push(spot);
      return spot;
    }
    return null;
  });
}
