import * as THREE from 'three';
import { CITY as C } from '../props/cityPlan.js';
import { seededRandom } from '../props/cityKit.js';

// Green things in the middle of the city: trees in stone tubs in the square, a clipped tree
// between each two lampposts along the avenues, and pots of flowers beside some front doors.
// All of them stand clear of the footpaths' lines (src/scenes/props/cityRoutes.js).

const FLOWERS = [['#d7607a', '#f0ece0', '#e58ba0'], ['#e8c547', '#f0ece0', '#e2914f'], ['#8f6fb0', '#f0ece0', '#b9a1d6'], ['#d9573f', '#f2d27a', '#f0ece0']];
const TUBS = [
  { x: 5.1, z: -35.5, w: 3.4, d: 0.9, tree: 1 },
  { x: 2.75, z: -48.3, w: 1.2, d: 1.2, tree: 1 },
  { x: -2.75, z: -48.3, w: 1.2, d: 1.2, tree: 1 },
  { x: -7.7, z: -41.2, w: 1.1, d: 1.1, tree: 1 },
];

export function buildGreens(kit, { tools: T }) {
  const rnd = seededRandom(4127);
  const parts = [];

  // A clipped street tree: a clean stem, and an egg of leaves above everybody's heads.
  function clipped(P, x, z, y = 0, h = 4.2) {
    const stem = h * 0.5;
    T.rod(P, 'wood', '#7a6450', 0.085, stem + 0.3, x, y + (stem + 0.3) / 2, z, null, 9, 0.06);
    for (const [dy, r] of [[0.42, 0.66], [1.0, 0.74], [1.55, 0.52]]) T.blob(P, '#6f9160', r, x + (rnd() - 0.5) * 0.12, y + stem + dy, z + (rnd() - 0.5) * 0.12, rnd, 0.95);
  }
  function bed(P, x, z, w, d, y, seed) {
    const list = FLOWERS[seed % FLOWERS.length];
    const n = Math.round(w * d * 22);
    for (let i = 0; i < n; i++) {
      const fx = x + (rnd() - 0.5) * (w - 0.16);
      const fz = z + (rnd() - 0.5) * (d - 0.16);
      const k = 0.14 + rnd() * 0.16;
      T.put(P, 'leaf', '#5f8550', new THREE.ConeGeometry(0.075, k, 5, 1, true).translate(fx, y + k / 2, fz));
      if (i % 3) T.put(P, 'leaf', list[i % list.length], new THREE.SphereGeometry(0.042 + rnd() * 0.016, 6, 4).scale(1, 0.7, 1).translate(fx, y + k + 0.02, fz));
    }
  }

  const square = kit.part('greensSquare');
  TUBS.forEach((t, i) => {
    const { x, z, w, d } = t;
    const h = 0.5;
    T.box(square, 'stone', '#cfc8ba', w, h, d, x, h / 2, z);
    T.box(square, 'stone', '#ddd7ca', w + 0.1, 0.07, d + 0.1, x, h + 0.02, z);
    T.box(square, 'dirt', '#5b4a3a', w - 0.12, 0.03, d - 0.12, x, h + 0.05, z);
    square.solid(x - w / 2 - 0.05, x + w / 2 + 0.05, z - d / 2 - 0.05, z + d / 2 + 0.05);
    bed(square, x, z, w, d, h + 0.06, i);
    if (t.tree) clipped(square, x, z, h, 3.9);
  });
  parts.push(square);

  // Along the avenues, between the lampposts, each in a square of earth with an iron edge.
  const K = C.LAMP_KERB;
  for (const s of [1, -1]) {
    const P = kit.part(s > 0 ? 'greensEast' : 'greensWest');
    const rows = [
      ...[-43, -50, -57, -64].map((z) => [s * (C.AVE.x0 - K - 0.1), z]),
      ...[-43, -50, -57, -63.5].map((z) => [s * (C.AVE.x1 + K + 0.1), z]),
    ];
    for (const [x, z] of rows) {
      T.flat(P, 'metal', '#6d7175', x - 0.4, x + 0.4, z - 0.4, z + 0.4, 0.008);
      T.flat(P, 'dirt', '#6b5845', x - 0.34, x + 0.34, z - 0.34, z + 0.34, 0.012);
      clipped(P, x, z);
      P.solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1);
    }
    parts.push(P);
  }

  // Pots beside front doors, one household in three.
  const pots = kit.part('greensPots');
  kit.doors.forEach((d, i) => {
    if (d.id || d.empty || (i * 7) % 3) return;
    const ox = Math.sin(d.rotY);
    const oz = Math.cos(d.rotY);
    for (const side of i % 2 ? [-1, 1] : [1]) {
      const x = d.x + ox * 0.24 + oz * side * 0.92;
      const z = d.z + oz * 0.24 - ox * side * 0.92;
      T.rod(pots, 'plain', '#b5714f', 0.12, 0.3, x, 0.15, z, null, 12, 0.17);
      T.rod(pots, 'plain', '#c27f5b', 0.185, 0.05, x, 0.3, z, null, 12);
      T.blob(pots, '#668a57', 0.2, x, 0.42, z, rnd, 0.8);
      const list = FLOWERS[i % FLOWERS.length];
      for (let k = 0; k < 8; k++) T.put(pots, 'leaf', list[k % 3], new THREE.SphereGeometry(0.036, 6, 4).translate(x + (rnd() - 0.5) * 0.3, 0.5 + rnd() * 0.1, z + (rnd() - 0.5) * 0.3));
      pots.solid(x - 0.16, x + 0.16, z - 0.16, z + 0.16);
    }
  });
  parts.push(pots);
  for (const P of parts) P.finish();
  return { parts };
}
