import * as THREE from 'three';

// Every texture in the game is drawn here on a canvas at load time.
// Nothing is downloaded, so the game works offline and needs no asset credits.

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(canvas, { repeatX = 1, repeatY = 1 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  }
  return t;
}

// Small deterministic noise so textures look the same on every run.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Floor: one corridor module (tilesX by tilesY tiles) with the light pool baked in.
// Drawn near-white; the material colour tints it (that is how the tiles get redder).
export function floorTexture({ tilesX = 5, tilesY = 6, repeatY = 1 } = {}) {
  const px = 64;
  const [c, g] = makeCanvas(tilesX * px, tilesY * px);
  const rnd = seededRandom(11);
  for (let y = 0; y < tilesY; y++) {
    for (let x = 0; x < tilesX; x++) {
      const v = 238 + Math.floor(rnd() * 12);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x * px, y * px, px, px);
    }
  }
  g.strokeStyle = 'rgba(120,112,108,0.55)';
  g.lineWidth = 2;
  for (let x = 0; x <= tilesX; x++) {
    g.beginPath();
    g.moveTo(x * px, 0);
    g.lineTo(x * px, c.height);
    g.stroke();
  }
  for (let y = 0; y <= tilesY; y++) {
    g.beginPath();
    g.moveTo(0, y * px);
    g.lineTo(c.width, y * px);
    g.stroke();
  }
  // Light pool: brightest under the fixture at the middle of the module.
  g.globalCompositeOperation = 'multiply';
  const along = g.createLinearGradient(0, 0, 0, c.height);
  along.addColorStop(0, 'rgb(196,198,202)');
  along.addColorStop(0.5, 'rgb(255,255,255)');
  along.addColorStop(1, 'rgb(196,198,202)');
  g.fillStyle = along;
  g.fillRect(0, 0, c.width, c.height);
  const across = g.createLinearGradient(0, 0, c.width, 0);
  across.addColorStop(0, 'rgb(205,206,210)');
  across.addColorStop(0.18, 'rgb(255,255,255)');
  across.addColorStop(0.82, 'rgb(255,255,255)');
  across.addColorStop(1, 'rgb(205,206,210)');
  g.fillStyle = across;
  g.fillRect(0, 0, c.width, c.height);
  return toTexture(c, { repeatX: 1, repeatY });
}

// Wall: one module wide. White paint, a grey baseboard, light falling off toward the floor.
export function wallTexture({ repeatX = 1 } = {}) {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#f1f1ee';
  g.fillRect(0, 0, 256, 256);
  const rnd = seededRandom(5);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(0,0,0,${rnd() * 0.018})`;
    g.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  g.globalCompositeOperation = 'multiply';
  const down = g.createLinearGradient(0, 0, 0, 256);
  down.addColorStop(0, 'rgb(255,255,255)');
  down.addColorStop(0.55, 'rgb(236,238,240)');
  down.addColorStop(1, 'rgb(198,201,206)');
  g.fillStyle = down;
  g.fillRect(0, 0, 256, 256);
  const side = g.createLinearGradient(0, 0, 256, 0);
  side.addColorStop(0, 'rgb(214,216,220)');
  side.addColorStop(0.5, 'rgb(255,255,255)');
  side.addColorStop(1, 'rgb(214,216,220)');
  g.fillStyle = side;
  g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#8a8e92';
  g.fillRect(0, 246, 256, 10); // baseboard
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(0, 244, 256, 2);
  return toTexture(c, { repeatX, repeatY: 1 });
}

// Ceiling: off-white panels.
export function ceilingTexture({ repeatY = 1 } = {}) {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#e4e4e1';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(110,112,116,0.5)';
  g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    g.beginPath();
    g.moveTo(i * 64, 0);
    g.lineTo(i * 64, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i * 64);
    g.lineTo(256, i * 64);
    g.stroke();
  }
  g.globalCompositeOperation = 'multiply';
  const along = g.createLinearGradient(0, 0, 0, 256);
  along.addColorStop(0, 'rgb(205,207,211)');
  along.addColorStop(0.5, 'rgb(255,255,255)');
  along.addColorStop(1, 'rgb(205,207,211)');
  g.fillStyle = along;
  g.fillRect(0, 0, 256, 256);
  return toTexture(c, { repeatX: 1, repeatY });
}

// Door face: flat grey with a pressed panel so it does not read as a blank rectangle.
export function doorTexture() {
  const [c, g] = makeCanvas(128, 256);
  const grad = g.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, '#8b9094');
  grad.addColorStop(0.5, '#9a9fa3');
  grad.addColorStop(1, '#868b8f');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 256);
  g.strokeStyle = 'rgba(40,44,48,0.45)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 125, 253);
  g.strokeStyle = 'rgba(40,44,48,0.25)';
  g.lineWidth = 2;
  g.strokeRect(16, 18, 96, 92);
  g.strokeRect(16, 128, 96, 110);
  return toTexture(c);
}

// The yellow EXIT sign.
export function drawExitSign(canvas, count) {
  const g = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  g.fillStyle = '#f2c318';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#17140a';
  g.lineWidth = 8;
  g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#17140a';
  // Arrow pointing ahead.
  g.beginPath();
  const ax = 78;
  const ay = h / 2;
  g.moveTo(ax, ay - 46);
  g.lineTo(ax + 40, ay + 6);
  g.lineTo(ax + 15, ay + 6);
  g.lineTo(ax + 15, ay + 46);
  g.lineTo(ax - 15, ay + 46);
  g.lineTo(ax - 15, ay + 6);
  g.lineTo(ax - 40, ay + 6);
  g.closePath();
  g.fill();
  g.font = `800 104px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(`EXIT ${count}`, 150, h / 2 + 6);
}

export function exitSignCanvas(count = 0) {
  const [c] = makeCanvas(512, 160);
  drawExitSign(c, count);
  return c;
}

// The poster. Three big words, WATCH FOR DANGER, are what anyone reads at a glance.
// It has always had five: "WE ARE" and "ING" are printed small and pale.
// `words` is { big: [three words], faint: [two scraps] }, from the data files.
export function posterTexture({ face = 'smile', words = { big: [], faint: [] } } = {}) {
  const [c, g] = makeCanvas(256, 352);
  g.fillStyle = '#efece4';
  g.fillRect(0, 0, 256, 352);
  // Face.
  g.fillStyle = '#d9d3c6';
  g.beginPath();
  g.arc(128, 104, 64, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c9c2b3';
  g.beginPath();
  g.ellipse(128, 196, 92, 42, 0, Math.PI, 0);
  g.fill();
  if (face === 'smile') {
    g.fillStyle = '#3b3a37';
    g.beginPath();
    g.arc(104, 94, 6, 0, Math.PI * 2);
    g.arc(152, 94, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = '#3b3a37';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(128, 108, 34, Math.PI * 0.18, Math.PI * 0.82);
  g.stroke();
  // Words.
  g.fillStyle = '#efece4';
  g.fillRect(0, 196, 256, 156);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(40,40,40,0.34)';
  g.font = `600 15px ${FONT}`;
  const big = words.big || [];
  const faint = words.faint || [];
  g.fillText(faint[0] || '', 52, 214);
  g.fillStyle = '#1d1d1b';
  g.font = `900 46px ${FONT}`;
  g.fillText(big[0] || '', 118, 240);
  g.fillStyle = 'rgba(40,40,40,0.34)';
  g.font = `600 15px ${FONT}`;
  g.fillText(faint[1] || '', 222, 252);
  g.fillStyle = '#1d1d1b';
  g.font = `900 46px ${FONT}`;
  g.fillText(big[1] || '', 128, 284);
  g.fillText(big[2] || '', 128, 326);
  return toTexture(c);
}

// A plain slogan poster: a blank face and a few words, one per line. The words are given
// by the caller (they come from the data files).
export function sloganTexture(words = []) {
  const [c, g] = makeCanvas(256, 352);
  g.fillStyle = '#efece4';
  g.fillRect(0, 0, 256, 352);
  // A face with nothing on it.
  g.fillStyle = '#d9d3c6';
  g.beginPath();
  g.arc(128, 96, 58, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c9c2b3';
  g.beginPath();
  g.ellipse(128, 184, 86, 40, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#efece4';
  g.fillRect(0, 184, 256, 168);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#1d1d1b';
  const lines = words.slice(0, 4);
  const size = lines.length > 3 ? 34 : 42;
  g.font = `900 ${size}px ${FONT}`;
  const top = 268 - ((lines.length - 1) * (size + 4)) / 2;
  lines.forEach((w, i) => g.fillText(String(w), 128, top + i * (size + 4), 236));
  g.strokeStyle = '#2b2c2e';
  g.lineWidth = 10;
  g.strokeRect(0, 0, 256, 352);
  return toTexture(c);
}
