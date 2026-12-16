// A small drawing for each thing that can be carried (ids from src/data/items.js), made for the
// game. Flat shapes on a 32 by 32 square.

const svg = (body) => `<svg viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
const r = (x, y, w, h, fill, rx = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const c = (x, y, q, fill) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${fill}"/>`;
const p = (d, fill, stroke = '', w = 0) => `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
const l = (d, stroke, w = 1.6) => p(d, 'none', stroke, w);
const cup = (body, band) => svg(p('M9 10h14l-2 17H11z', body) + r(8, 8, 16, 3, '#f4efe2') + p('M9.8 15h12.4l-.6 5H10.4z', band));
const paper = (head, ink) => svg(r(6, 5, 20, 23, '#f3efe3') + r(8, 7, 16, 4, head) + l('M9 15h14M9 18h14M9 21h9', ink, 1.2) + r(19, 20, 5, 5, '#c9c3b2'));

export const ITEM_ART = {
  bun: svg(p('M4 20c0-8 6-12 12-12s12 4 12 12c0 3-2 4-12 4S4 23 4 20z', '#c98b45') + p('M7 17c1-4 4-6 8-6', 'none', '#e8b878', 2)),
  apple: svg(p('M16 11c-5-4-11 0-10 8 1 6 5 9 10 7 5 2 9-1 10-7 1-8-5-12-10-8z', '#b8382c') + l('M16 11c0-3 1-5 3-6', '#5b4330', 2) + p('M19 8c3-2 5-1 6 0-2 2-4 2-6 0z', '#6f9a4f')),
  tea: cup('#e9e2d0', '#8a5a34'),
  newspaper: paper('#2b2b29', '#8d8a80'),
  parcel: svg(r(5, 9, 22, 17, '#b58a58') + l('M16 9v17M5 17h22', '#efe3c2', 1.6) + l('M16 9c-3-5-6-2-3 0M16 9c3-5 6-2 3 0', '#efe3c2', 1.4)),
  paperCup: cup('#f4efe2', '#ded7c4'),
  torch: svg(p('M11 4h10l-2 7h-6z', '#f6e27a') + r(12, 11, 8, 17, '#4b5358', 2) + r(14.5, 15, 3, 4, '#c8422e')),
  chalk: svg(p('M7 23L21 7l4 3-14 16z', '#f7f5ee') + p('M21 7l4 3 1-3-3-2z', '#d9d5c8')),
  redPaint: svg(r(8, 10, 16, 17, '#8d9498') + r(7, 8, 18, 4, '#b6bcbf') + p('M9 12h14v4c-2 3-4-1-5 3s-3 0-4-2-4 1-5-2z', '#b3261e')),
  hairRibbon: svg(p('M16 15L5 9v12zM16 15l11-6v12z', '#d7607a') + c(16, 15, 3, '#b2456e') + l('M15 18l-3 8M17 18l3 8', '#d7607a', 2.4)),
  seeds: svg(r(8, 5, 16, 23, '#d8c79c') + p('M16 22c-5-3-5-8 0-12 5 4 5 9 0 12z', '#5f8251') + l('M16 22v-9', '#e6efd9', 1)),
  wateringCan: svg(p('M9 12h12v14H9z', '#5f8a94') + l('M21 18l6-7M9 14c-6 0-5 9 0 9', '#5f8a94', 2.4) + p('M25 8l5 3-2 2-5-3z', '#86aab2')),
  busPass: svg(r(4, 9, 24, 15, '#2f6f8f', 2) + r(4, 12, 24, 3, '#f5c518', 0) + l('M8 19h9', '#e6eef1', 1.6) + c(23, 20, 2, '#101416')),
  key8: svg(c(10, 12, 5, '#c9a24a') + c(10, 12, 2, '#2b3034') + l('M14 15l11 11M21 22l3-3M24 25l2-2', '#c9a24a', 2.6) + r(3, 20, 9, 7, '#efe3c2') + l('M7.5 22v3', '#2b2b29', 1.4)),
  tinLabel: svg(r(5, 9, 22, 14, '#efe9da') + l('M8 13h10M8 16h13', '#777368', 1.3) + r(18, 18, 7, 3, '#c9c3b2')),
  bracelet: svg(`<ellipse cx="16" cy="17" rx="11" ry="7" fill="none" stroke="#f2f0ea" stroke-width="4"/>` + r(11, 21, 10, 5, '#9fc3cf')),
  sealedBox: svg(r(5, 10, 22, 16, '#8a7357') + l('M16 10v16M5 18h22', '#d9c9a6', 1.6) + c(16, 18, 3.6, '#9c2b24')),
  soap: svg(r(5, 12, 22, 12, '#e7eef0', 5) + l('M11 18h10', '#b7c6cb', 1.6) + c(24, 9, 2, '#cfe0e6') + c(20, 7, 1.3, '#cfe0e6')),
  pencil: svg(p('M6 26l2-6L22 6l4 4L12 24z', '#e0a92e') + p('M6 26l2-6 4 4z', '#f0dcb4') + p('M6 26l1-3 2 2z', '#222')),
  matches: svg(r(5, 12, 20, 14, '#b4452f') + r(7, 14, 16, 6, '#f0e6cf') + l('M20 11l6-7', '#e6d2a4', 1.8) + c(26.4, 3.8, 1.8, '#b3261e')),
  calmTablet: svg(r(5, 8, 22, 17, '#cfd5d6', 2) + [10, 16, 22].map((x) => c(x, 13, 2.6, '#f6f0df') + c(x, 20, 2.6, '#f6f0df')).join('')),
  quietTea: cup('#f0d98a', '#c9b87a'),
  softGlasses: svg(c(10, 17, 5.4, '#f3d38c') + c(22, 17, 5.4, '#f3d38c') + l('M4.6 16L3 12M27.4 16l1.6-4M15.4 16c.4-1 .8-1 1.2 0', '#5b4a2c', 1.6) + `<g fill="none" stroke="#5b4a2c" stroke-width="1.4"><circle cx="10" cy="17" r="5.4"/><circle cx="22" cy="17" r="5.4"/></g>`),
  softPlugs: svg(p('M6 22c0-8 2-12 5-12s5 4 5 12z', '#f0b8a8') + p('M17 24c0-8 2-12 5-12s5 4 5 12z', '#e6a494')),
  goodNews: paper('#f5c518', '#b9a24a'),
  fineBadge: svg(c(16, 16, 11, '#f5c518') + c(12, 14, 1.5, '#1b1b19') + c(20, 14, 1.5, '#1b1b19') + l('M10.5 18.5c3 4 8 4 11 0', '#1b1b19', 1.8)),
  thanksCard: svg(r(4, 8, 24, 17, '#fbf7ee') + l('M4 8l12 10L28 8', '#d9c9a6', 1.6) + c(16, 18, 3, '#f5c518')),
  bedVoice: svg(r(7, 5, 18, 22, '#e8dfc9', 3) + c(16, 18, 6, '#8f8467') + c(16, 18, 2, '#5b533e') + c(16, 9, 1.4, '#7bbf6a')),
  firstObserver: svg(c(16, 9, 5, '#f0cdb0') + p('M8 27c0-9 4-12 8-12s8 3 8 12z', '#7c8388') + c(14, 9, 1.1, '#111') + c(18, 9, 1.1, '#111') + r(18, 18, 7, 8, '#f6f0df') + l('M20 21h3M20 23h3', '#8d8a80', 0.9)),
  goodSweet: svg(c(16, 16, 6, '#f5d33a') + p('M10 16L4 11v10zM22 16l6-5v10z', '#f0e6a0') + l('M13 14c1-2 3-2 4-1', '#fff7c9', 1.4)),
};
