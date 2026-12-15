import { FONT, makeCanvas, toTexture, fitFont, wrapLines, seededRandom } from './cityKit.js';

// The printed things on the walls of the middle of the city: the news screen, the flyer on the
// kiosk, the bronze plaques, the spray paint and the poster of identical people. Every word is
// passed in (it lives in src/data/); these only draw. Each returns a THREE texture.

const listOf = (v) => (Array.isArray(v) ? v.map((s) => (typeof s === 'string' ? s : '')) : []);
const textOf = (v) => (typeof v === 'string' ? v : '');

// Lines that fit maxW: each is wrapped, and a single word too long for the line is shrunk to fit
// rather than cut. '' lines stay as gaps. Returns [{ text, px }].
function layLines(g, lines, size, maxW, weight = 'bold', most = 8) {
  const out = [];
  for (const line of listOf(lines)) {
    if (out.length >= most) break;
    if (!line.trim()) {
      out.push({ text: '', px: size });
      continue;
    }
    g.font = `${weight} ${size}px ${FONT}`;
    for (const piece of wrapLines(g, line, maxW, most - out.length)) {
      const px = fitFont(g, piece, size, maxW, weight);
      out.push({ text: piece, px });
    }
  }
  return out;
}

// Draw laid-out lines centred on x, from y, line height in multiples of each line's size.
function drawLines(g, laid, x, y, { weight = 'bold', gap = 1.25, align = 'center' } = {}) {
  g.textAlign = align;
  g.textBaseline = 'top';
  let at = y;
  for (const { text, px } of laid) {
    if (text) {
      g.font = `${weight} ${px}px ${FONT}`;
      g.fillText(text, x, at);
    }
    at += px * gap;
  }
  return at;
}

const height = (laid, gap = 1.25) => laid.reduce((s, l) => s + l.px * gap, 0);

// layLines, made smaller until the block is no taller than `room`.
function layBlock(g, lines, size, maxW, room, { weight = 'bold', most = 8, gap = 1.25 } = {}) {
  let px = size;
  let laid = layLines(g, lines, px, maxW, weight, most);
  while (height(laid, gap) > room && px > 14) {
    px -= 4;
    laid = layLines(g, lines, px, maxW, weight, most);
  }
  return laid;
}

// A blank person from the waist up, facing out: a round head and rounded shoulders.
function silhouette(g, cx, top, size) {
  const r = size * 0.22;
  g.beginPath();
  g.arc(cx, top + r, r, 0, Math.PI * 2);
  g.fill();
  const sw = size * 0.46;
  const sy = top + r * 2 + size * 0.05;
  g.beginPath();
  g.moveTo(cx - sw, top + size);
  g.quadraticCurveTo(cx - sw, sy, cx, sy);
  g.quadraticCurveTo(cx + sw, sy, cx + sw, top + size);
  g.closePath();
  g.fill();
}

// --- The news screen ---------------------------------------------------------------------------------
// 2:1, dark blue-grey, a thin civic header bar, big calm white type, and a presenter with no face
// who is smiling anyway.
export function newsTexture(title, lines) {
  const w = 1024;
  const h = 512;
  const [c, g] = makeCanvas(w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#34404c');
  grad.addColorStop(1, '#232b33');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // Header bar.
  const bar = 58;
  g.fillStyle = '#dfe6ea';
  g.fillRect(0, 0, w, bar);
  g.fillStyle = '#6f8fa6';
  g.fillRect(0, bar, w, 5);
  const t = textOf(title);
  if (t) {
    fitFont(g, t, 36, w * 0.6);
    g.fillStyle = '#26313a';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(t, 28, bar / 2 + 1);
  }
  // A small round seal at the right of the bar (no words: the city's mark).
  g.strokeStyle = '#26313a';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(w - 40, bar / 2, 17, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(w - 40, bar / 2, 6, 0, Math.PI * 2);
  g.stroke();

  // The presenter, on the right, in a paler panel.
  const px = w * 0.78;
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fillRect(w * 0.62, bar + 5, w * 0.38, h - bar - 5);
  g.fillStyle = '#9fb0bd';
  silhouette(g, px, bar + 70, 360);
  // The smile: a thin curve where a face would be.
  g.strokeStyle = '#34404c';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(px, bar + 70 + 80, 34, 0.2 * Math.PI, 0.8 * Math.PI);
  g.stroke();

  // The words, left, white and calm.
  g.fillStyle = '#f4f6f7';
  const maxW = w * 0.56;
  const laid = layBlock(g, lines, 50, maxW, h - bar - 60, { most: 6, gap: 1.35 });
  const top = bar + (h - bar - height(laid, 1.35)) / 2;
  drawLines(g, laid, 36, Math.max(bar + 20, top), { gap: 1.35, align: 'left' });
  // A thin ticker strip at the bottom, empty: nothing else to report.
  g.fillStyle = '#6f8fa6';
  g.fillRect(0, h - 26, w, 26);
  return toTexture(c);
}

// --- A flyer ----------------------------------------------------------------------------------------
// A4-ish, white paper, a bold title, the lines, the bottom-right corner curled up.
export function flyerTexture(thing) {
  const w = 440;
  const h = 600;
  const [c, g] = makeCanvas(w, h);
  const curl = 70;
  g.clearRect(0, 0, w, h);
  // The paper, with the corner missing where it curls.
  g.fillStyle = '#f7f6f1';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w, 0);
  g.lineTo(w, h - curl);
  g.lineTo(w - curl, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();
  // The curl: the back of the paper, a shade darker, with a shadow under it.
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath();
  g.moveTo(w, h - curl);
  g.lineTo(w - curl - 6, h - curl + 4);
  g.lineTo(w - curl, h);
  g.closePath();
  g.fill();
  g.fillStyle = '#d9d6cc';
  g.beginPath();
  g.moveTo(w, h - curl);
  g.quadraticCurveTo(w - curl * 0.7, h - curl * 0.75, w - curl, h);
  g.lineTo(w - curl * 0.85, h - curl * 0.85);
  g.closePath();
  g.fill();
  // Tape at the top.
  g.fillStyle = 'rgba(230,226,200,0.75)';
  g.fillRect(w / 2 - 50, -4, 100, 26);

  const thingIn = thing && typeof thing === 'object' ? thing : {};
  const title = textOf(thingIn.title);
  g.fillStyle = '#2a2c30';
  let y = 56;
  if (title) {
    const laid = layLines(g, [title], 48, w * 0.84, 'bold', 2);
    y = drawLines(g, laid, w / 2, y, { gap: 1.15 });
  }
  g.fillStyle = '#5b6f80';
  g.fillRect(w * 0.15, y + 10, w * 0.7, 4);
  y += 40;
  g.fillStyle = '#34373c';
  const laid = layBlock(g, thingIn.lines, 30, w * 0.8, h - y - curl - 10, { weight: 'normal', most: 9, gap: 1.35 });
  drawLines(g, laid, w / 2, y, { weight: 'normal', gap: 1.35 });
  return toTexture(c);
}

// --- A bronze plaque --------------------------------------------------------------------------------
// Engraved: the letters a little lighter than the metal, with a dark shadow above-left, as if cut in.
export function plaqueTexture(lines) {
  const w = 560;
  const h = 300;
  const [c, g] = makeCanvas(w, h);
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#8f6e45');
  grad.addColorStop(0.5, '#7d5e3a');
  grad.addColorStop(1, '#6a4e30');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // A raised rim.
  g.strokeStyle = '#a5845a';
  g.lineWidth = 8;
  g.strokeRect(10, 10, w - 20, h - 20);
  g.strokeStyle = '#4d3820';
  g.lineWidth = 2;
  g.strokeRect(17, 17, w - 34, h - 34);

  const laid = layBlock(g, lines, 40, w * 0.82, h - 60, { most: 6, gap: 1.3 });
  const top = (h - height(laid, 1.3)) / 2;
  g.fillStyle = '#3e2c18';
  drawLines(g, laid, w / 2 - 2, top - 2, { gap: 1.3 });
  g.fillStyle = '#c4a57a';
  drawLines(g, laid, w / 2, top, { gap: 1.3 });
  return toTexture(c);
}

// --- Spray paint ------------------------------------------------------------------------------------
// Transparent, dark, uneven letters with drips. Big and thick so it reads from 15 m.
export function graffitiTexture(lines, { seed = 1 } = {}) {
  const w = 1024;
  const h = 512;
  const [c, g] = makeCanvas(w, h);
  g.clearRect(0, 0, w, h);
  const rnd = seededRandom(Number.isFinite(seed) ? seed : 1);
  const laid = layBlock(g, lines, 150, w * 0.9, h - 30, { most: 3, gap: 1.1 });
  const lh = 1.1;
  let y = Math.max(10, (h - height(laid, lh)) / 2);
  g.textAlign = 'center';
  g.textBaseline = 'top';
  for (const { text, px } of laid) {
    if (text) {
      g.font = `bold ${px}px ${FONT}`;
      // Each letter on its own, a little up or down, a little turned: done in a hurry.
      const m = g.measureText(text);
      const tw = m && typeof m.width === 'number' ? m.width : 0;
      let x = w / 2 - tw / 2;
      for (const ch of text) {
        const cw = g.measureText(ch);
        const chw = cw && typeof cw.width === 'number' ? cw.width : px * 0.5;
        g.save();
        g.translate(x + chw / 2, y + (rnd() - 0.5) * px * 0.12);
        g.rotate((rnd() - 0.5) * 0.12);
        // A soft overspray, then the letter.
        g.fillStyle = 'rgba(25,25,28,0.25)';
        g.fillText(ch, 2, 3);
        g.fillStyle = 'rgba(20,20,22,0.92)';
        g.fillText(ch, 0, 0);
        g.restore();
        // Now and then a drip runs down from the bottom of a letter.
        if (ch.trim() && rnd() < 0.35) {
          const dx = x + chw * (0.3 + rnd() * 0.4);
          const len = px * (0.2 + rnd() * 0.5);
          g.fillStyle = 'rgba(20,20,22,0.85)';
          g.fillRect(dx, y + px * 0.8, 4, len);
          g.beginPath();
          g.arc(dx + 2, y + px * 0.8 + len, 4, 0, Math.PI * 2);
          g.fill();
        }
        x += chw;
      }
    }
    y += px * lh;
  }
  return toTexture(c);
}

// --- The poster of people who are all the same ------------------------------------------------------
// Portrait 0.78 x 1.1. A row of identical blank people facing away; one of them has turned round
// and is looking at you. The lines below.
export function observersTexture(lines) {
  const w = 546;
  const h = 770;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#eeece6';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#d4dbe0';
  g.fillRect(24, 24, w - 48, h * 0.55);

  // Five people, backs to us: same grey, same size.
  const n = 5;
  const size = 120;
  const step = (w - 80) / n;
  const top = h * 0.55 - size + 24;
  const watcher = 3;
  for (let i = 0; i < n; i++) {
    const cx = 40 + step * (i + 0.5);
    g.fillStyle = '#5c646b';
    silhouette(g, cx, top, size);
    if (i === watcher) {
      // This one has turned: two small eyes.
      const ey = top + size * 0.2;
      g.fillStyle = '#f4f4f0';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(cx + s * 9, ey, 5, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#16181b';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(cx + s * 9, ey + 1, 2.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // A second, smaller row behind: more of the same.
  g.globalAlpha = 0.45;
  for (let i = 0; i < 7; i++) {
    g.fillStyle = '#7b848b';
    silhouette(g, 40 + ((w - 80) / 7) * (i + 0.5), top - 70, 70);
  }
  g.globalAlpha = 1;

  g.fillStyle = '#26292d';
  const y0 = h * 0.55 + 24 + 30;
  const room = h - y0 - 30;
  const laid = layBlock(g, lines, 44, w * 0.84, room, { most: 6 });
  const used = height(laid, 1.25);
  drawLines(g, laid, w / 2, y0 + Math.max(0, (room - used) / 2), { gap: 1.25 });
  return toTexture(c);
}
