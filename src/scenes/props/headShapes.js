import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The shapes of a head, shared by the people in the hallway (people.js) and the crowd on
// the street (crowd.js), so both have the same faces. All are laid out on a unit head: a
// ball of radius 0.5 round the origin, looking down -Z. Scale them by the head's size.

// --- Helpers for the shapes below -------------------------------------------------------------
// Every shape carries a vertex colour: soft shading baked in (darker under the arms, at a hem,
// inside a collar, under the chin), multiplied by each person's own colour when drawn.

// Give a geometry a plain colour (or a function of position), and drop what the people never use.
function paint(g, f = 1) {
  g.deleteAttribute('uv');
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = typeof f === 'function' ? f(p.getX(i), p.getY(i), p.getZ(i)) : f;
    const [r, gg, b] = Array.isArray(c) ? c : [c, c, c];
    col[i * 3] = r;
    col[i * 3 + 1] = gg;
    col[i * 3 + 2] = b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const merged = (parts) => {
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
};
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// A closed tube of rings round the Y axis. Each ring: { y, a (half width), b (half depth),
// z (moves it forward/back), c (shade) }. Rings are rounded squares (p: 2 round, higher squarer).
// Caps close the ends: a centre point raised by `dome` above the end ring, in shade `cap`.
function tube(rings, { n = 10, p = 2.6, top = null, bottom = null, side = null } = {}) {
  const pos = [];
  const col = [];
  const idx = [];
  const ring = (r) => {
    const start = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const cx = Math.cos(t);
      const sz = Math.sin(t);
      const x = r.a * Math.sign(cx) * Math.abs(cx) ** (2 / p);
      const z = r.b * Math.sign(sz) * Math.abs(sz) ** (2 / p) + (r.z || 0);
      pos.push(x, r.y, z);
      const k = (r.c ?? 1) * (side ? side(cx, sz, r.y) : 1);
      col.push(k, k, k);
    }
    return start;
  };
  const starts = rings.map(ring);
  for (let j = 0; j + 1 < starts.length; j++) {
    const a0 = starts[j];
    const b0 = starts[j + 1];
    for (let i = 0; i < n; i++) {
      const i1 = (i + 1) % n;
      idx.push(a0 + i, b0 + i1, a0 + i1, a0 + i, b0 + i, b0 + i1);
    }
  }
  // Ends: rings[0] is the lowest. The cap ring is a copy, so the edge stays crisp.
  const cap = (r, spec, up) => {
    const s = ring({ ...r, c: spec.c ?? r.c });
    const c = pos.length / 3;
    pos.push(spec.x || 0, r.y + (up ? 1 : -1) * (spec.dome || 0), (r.z || 0) + (spec.z || 0));
    col.push(spec.cap ?? 1, spec.cap ?? 1, spec.cap ?? 1);
    for (let i = 0; i < n; i++) {
      const i1 = (i + 1) % n;
      if (up) idx.push(s + i, c, s + i1);
      else idx.push(s + i, s + i1, c);
    }
  };
  if (bottom) cap(rings[0], bottom, false);
  if (top) cap(rings[rings.length - 1], top, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// --- The head --------------------------------------------------------------------------------
// A ball a little narrower at the jaw, with a neck below it (down to where the collar is), a
// nose, ears and a darker line of lips. The neck is shaded where the chin shades it.
const jaw = (y) => (y < 0 ? 1 - 0.1 * Math.min(1, -y / 0.5) ** 1.5 : 1);
// Where the front of the head is at (x, y): features are laid on it.
export function faceZ(x, y) {
  const x0 = x / jaw(y);
  return -Math.sqrt(Math.max(0, 0.25 - x0 * x0 - y * y));
}
export const HEAD = (() => {
  const ball = new THREE.SphereGeometry(0.5, 12, 10);
  const p = ball.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * jaw(p.getY(i)));
  paint(ball, (x, y, z) => {
    let k = 1 - 0.22 * smooth(-0.2, -0.5, y); // under the chin
    if (z < 0 && y > -0.05 && y < 0.12 && Math.abs(x) > 0.08 && Math.abs(x) < 0.3) k *= 0.93; // under the brow
    return k;
  });
  ball.computeVertexNormals();
  const neck = paint(new THREE.CylinderGeometry(0.2, 0.235, 0.5, 8, 1, true).translate(0, -0.56, 0.03), (x, y) => (y > -0.45 ? 0.72 : 0.86));
  const nz = faceZ(0, -0.06);
  const nose = paint(new THREE.SphereGeometry(0.5, 6, 4).scale(0.085, 0.19, 0.1).rotateX(-0.25).translate(0, -0.06, nz + 0.005), (x, y) => (y < -0.1 ? 0.84 : 1));
  const lz = faceZ(0, -0.205);
  const lips = paint(new THREE.SphereGeometry(0.5, 6, 3).scale(0.15, 0.045, 0.05).translate(0, -0.205, lz + 0.006), [0.84, 0.66, 0.63]);
  const ears = [-1, 1].map((s) =>
    paint(new THREE.SphereGeometry(0.5, 6, 3).scale(0.07, 0.2, 0.13).rotateZ(-s * 0.12).translate(s * 0.49, -0.04, 0.03), (x) => (Math.abs(x) > 0.5 ? 0.95 : 0.78)),
  );
  return merged([ball, neck, nose, lips, ...ears]);
})();

// The face: whites of the eyes with a dark iris, a line of lashes, eyebrows and a mouth, as one
// mesh. Drawn in white: the colours are its own (the skin round it is the head's).
// Each piece is a flat card standing `out` in front of the skin (it is only ever seen from in front).
const onFace = (w, h, d, x, y, c, out = 0.006, tilt = 0) =>
  paint(new THREE.PlaneGeometry(w, h).rotateY(Math.PI).rotateZ(tilt).translate(x, y, Math.min(faceZ(x - w / 2, y), faceZ(x + w / 2, y), faceZ(x, y + h / 2), faceZ(x, y - h / 2)) - out), c);
export const FACE = (() => {
  const parts = [];
  for (const s of [-1, 1]) {
    const x = s * 0.165;
    parts.push(
      onFace(0.12, 0.06, 0.03, x, 0.03, [0.82, 0.8, 0.77], 0.01), // white
      onFace(0.068, 0.062, 0.02, x + s * 0.003, 0.029, [0.13, 0.1, 0.09], 0.014), // iris
      onFace(0.13, 0.016, 0.02, x, 0.064, [0.11, 0.09, 0.08], 0.018, s * 0.08), // lashes
      onFace(0.15, 0.028, 0.03, x + s * 0.008, 0.135, [0.2, 0.16, 0.14], 0.016, s * -0.1), // brow
    );
  }
  parts.push(
    onFace(0.1, 0.016, 0.02, 0, -0.19, [0.24, 0.15, 0.14], 0.016), // mouth
    onFace(0.04, 0.014, 0.02, -0.065, -0.183, [0.24, 0.15, 0.14], 0.014, -0.3),
    onFace(0.04, 0.014, 0.02, 0.065, -0.183, [0.24, 0.15, 0.14], 0.014, 0.3),
  );
  return merged(parts);
})();

// --- The body --------------------------------------------------------------------------------
// All of these fill a unit box round the origin, like the boxes they replace, so every size and
// place in people.js and crowd.js still fits.

// What is worn on top: rounded, a little narrower at the waist, the hem a little out, sloping
// shoulders and a neck opening. Darker under the arms, at the hem and inside the collar.
export const TORSO = tube(
  [
    { y: -0.5, a: 0.475, b: 0.48, c: 0.74 },
    { y: -0.46, a: 0.47, b: 0.475, c: 0.9 },
    { y: -0.15, a: 0.45, b: 0.455 },
    { y: 0.26, a: 0.5, b: 0.5 },
    { y: 0.42, a: 0.5, b: 0.48 },
    { y: 0.48, a: 0.46, b: 0.43 },
    { y: 0.5, a: 0.38, b: 0.36 },
  ],
  {
    n: 10,
    p: 3,
    top: { cap: 0.45, dome: 0 }, // nobody sees up inside a coat: no bottom
    side: (cx, sz, y) => 1 - 0.2 * Math.abs(cx) ** 4 * smooth(-0.1, 0.2, y) * (1 - smooth(0.36, 0.48, y)),
  },
);

// A sleeve: round shoulder on top, a little narrower at the cuff, the cuff darker.
export const LIMB = tube(
  [
    { y: -0.5, a: 0.43, b: 0.45, c: 0.72 },
    { y: -0.45, a: 0.45, b: 0.47, c: 0.92 },
    { y: -0.05, a: 0.46, b: 0.48 },
    { y: 0.34, a: 0.5, b: 0.5 },
    { y: 0.47, a: 0.46, b: 0.46 },
    { y: 0.53, a: 0.33, b: 0.33 },
  ],
  { n: 8, p: 2.4, top: { cap: 1, dome: 0.025 } }, // the hand fills the cuff
);

// A trouser leg (or a stocking): full at the hip, narrower at the knee and ankle.
export const LEG = tube(
  [
    { y: -0.5, a: 0.37, b: 0.4, c: 0.7 },
    { y: -0.45, a: 0.38, b: 0.41, c: 0.94 },
    { y: -0.05, a: 0.42, b: 0.44 },
    { y: 0.32, a: 0.5, b: 0.5 },
    { y: 0.5, a: 0.5, b: 0.5, c: 0.78 },
  ],
  { n: 8, p: 2.6 }, // open: the top is inside the clothes, the bottom in the shoe
);

// A hand: a rounded palm and fingers, and a thumb in front.
export const HAND = merged([
  tube(
    [
      { y: -0.42, a: 0.32, b: 0.26, z: 0.03 },
      { y: -0.15, a: 0.45, b: 0.36, z: 0.02 },
      { y: 0.2, a: 0.46, b: 0.42 },
      { y: 0.5, a: 0.36, b: 0.38, c: 0.82 },
    ],
    { n: 6, p: 2.4, bottom: { cap: 1, dome: 0.08 } }, // the wrist is in the sleeve
  ),
  paint(new THREE.SphereGeometry(0.5, 5, 3).scale(0.3, 0.55, 0.3).rotateX(0.3).translate(0, 0.0, -0.36), 0.95),
]);

// A box with rounded upright edges, for collars, straps, a hood, a bib: unit size like BOX.
export const RBOX = tube(
  [
    { y: -0.5, a: 0.5, b: 0.5, c: 0.85 },
    { y: 0.5, a: 0.5, b: 0.5 },
  ],
  { n: 8, p: 3.2, top: { cap: 1, dome: 0 }, bottom: { cap: 0.7, dome: 0 } },
);

// A shoe: a darker sole, a rounded toe in front (-Z), the upper lower and further back.
export const SHOE = tube(
  [
    { y: -0.5, a: 0.47, b: 0.5, c: 0.55 },
    { y: -0.12, a: 0.5, b: 0.5, c: 0.55 },
    { y: -0.05, a: 0.48, b: 0.49 },
    { y: 0.5, a: 0.38, b: 0.3, z: 0.18 },
  ],
  { n: 8, p: 2.2, top: { cap: 0.7, dome: 0.04, z: 0.06 } },
);

// A head of hair: a cap over the skull whose edge runs from high on the forehead, down past
// the ears, to the nape. The last ring turns in under the edge, so it has no open rim.
export const HAIR = (() => {
  const AROUND = 14;
  const DOWN = 5;
  const R = 0.545;
  const edge = (z) => 0.05 - 0.55 * z; // how high the hairline is, front (-z) to back (+z)
  const position = [0, R * 1.03, 0];
  const index = [];
  for (let a = 0; a < AROUND; a++) {
    const phi = (a / AROUND) * Math.PI * 2;
    const sx = Math.sin(phi);
    const sz = Math.cos(phi);
    // Where this meridian meets the hairline.
    let lo = 0;
    let hi = Math.PI;
    for (let i = 0; i < 30; i++) {
      const t = (lo + hi) / 2;
      if (R * Math.cos(t) > edge(R * Math.sin(t) * sz)) lo = t;
      else hi = t;
    }
    for (let d = 1; d <= DOWN + 1; d++) {
      const under = d > DOWN;
      const t = under ? lo + 0.03 : (lo * d) / DOWN;
      const r = under ? 0.46 : R * (1 + 0.03 * Math.cos(t));
      position.push(r * Math.sin(t) * sx, r * Math.cos(t), r * Math.sin(t) * sz);
    }
  }
  const at = (a, d) => (d === 0 ? 0 : 1 + (a % AROUND) * (DOWN + 1) + (d - 1));
  for (let a = 0; a < AROUND; a++) {
    index.push(at(a, 0), at(a, 1), at(a + 1, 1));
    for (let d = 1; d <= DOWN; d++) {
      index.push(at(a, d), at(a, d + 1), at(a + 1, d + 1));
      index.push(at(a, d), at(a + 1, d + 1), at(a + 1, d));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // A sheen on the crown, darker towards the edge, darkest where it turns under.
  return paint(g, (x, y, z) => (Math.hypot(x, y, z) < 0.5 ? 0.5 : 0.72 + 0.34 * smooth(-0.3, 0.5, y)));
})();

// Ways to wear it: each style is a list of caps, the cap above at another size: how big and
// where, as fractions of the head's width, height and depth. The first is the cap on the skull;
// the others add length, volume or a tail. At most three pieces, the crowd has room for three.
// 'headscarf' is a style too, worn in the scarf's colour instead of the hair's.
const CAP = { size: [1, 1, 1], at: [0, 0, 0] };
export const HAIR_STYLES = {
  short: [CAP],
  buzz: [{ size: [0.96, 0.94, 0.96], at: [0, -0.01, 0.005] }],
  curls: [{ size: [1.1, 1.08, 1.08], at: [0, 0.04, 0.02] }, { size: [0.9, 0.6, 0.86], at: [0, 0.16, 0.04] }],
  afro: [{ size: [1.34, 1.3, 1.3], at: [0, 0.1, 0.06] }],
  long: [CAP, { size: [1.02, 1.42, 0.86], at: [0, -0.24, 0.2] }], // down the back of the neck
  bob: [CAP, { size: [1.1, 1.0, 0.98], at: [0, -0.15, 0.12] }],
  ponytail: [CAP, { size: [0.3, 0.7, 0.32], at: [0, -0.14, 0.56] }],
  bun: [CAP, { size: [0.44, 0.4, 0.44], at: [0, 0.4, 0.5] }],
  braids: [CAP, { size: [0.2, 1.2, 0.2], at: [-0.27, -0.46, 0.34] }, { size: [0.2, 1.2, 0.2], at: [0.27, -0.46, 0.34] }],
  bald: [],
  headscarf: [{ size: [1.13, 1.1, 1.12], at: [0, 0.005, 0.03] }, { size: [1.14, 1.3, 1.0], at: [0, -0.22, 0.14] }],
};

// A box of size (w, h, d) centred at (x, y, z), for merging into one shape below.
const block = (w, h, d, x, y, z) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), 0.92);

// A short beard and moustache on the unit head, leaving the mouth showing between them.
export const BEARD = merged([
  block(0.46, 0.2, 0.24, 0, -0.37, -0.29), // chin
  block(0.13, 0.36, 0.3, -0.33, -0.2, -0.17), // along the jaw
  block(0.13, 0.36, 0.3, 0.33, -0.2, -0.17),
  block(0.26, 0.05, 0.06, 0, -0.135, -0.46), // moustache
]);

// Thin square frames round both eyes, a bridge, and the arms back to the ears.
export const GLASSES = merged(
  [-1, 1].flatMap((s) => [
    block(0.21, 0.026, 0.026, s * 0.17, 0.12, -0.5),
    block(0.21, 0.026, 0.026, s * 0.17, -0.04, -0.5),
    block(0.026, 0.16, 0.026, s * 0.065, 0.04, -0.5),
    block(0.026, 0.16, 0.026, s * 0.275, 0.04, -0.5),
    block(0.17, 0.024, 0.024, s * 0.36, 0.1, -0.5),
    block(0.024, 0.024, 0.34, s * 0.445, 0.1, -0.33),
  ]).concat([block(0.11, 0.022, 0.022, 0, 0.08, -0.5)]),
);

// A skirt, or the lower half of a dress: a round tube flaring to the hem, which is darker.
// Unit height, centred; the waist is 0.8 wide and deep, the hem 1.
export const SKIRT = tube(
  [
    { y: -0.5, a: 0.5, b: 0.5, c: 0.76 },
    { y: -0.44, a: 0.49, b: 0.49, c: 0.95 },
    { y: 0.2, a: 0.43, b: 0.43 },
    { y: 0.5, a: 0.4, b: 0.4, c: 0.82 },
  ],
  { n: 12, p: 2.2, top: { cap: 0.5, dome: 0 }, bottom: { cap: 0.35, dome: 0 } },
);

// Round things: a ball, flower heads, a bundle in a stroller, shopping sticking out of a bag.
export const ROUND = new THREE.SphereGeometry(0.5, 8, 6);

// A wheel, unit across, its axle along X.
export const WHEEL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2);
