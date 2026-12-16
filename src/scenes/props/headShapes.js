import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The shapes of a head, shared by the people in the hallway (people.js) and the crowd on
// the street (crowd.js), so both have the same faces. All are laid out on a unit head: a
// ball of radius 0.5 round the origin, looking down -Z. Scale them by the head's size.

// --- Helpers for the shapes below -------------------------------------------------------------
// Every shape carries a vertex colour: soft shading baked in (darker under the arms, at a hem,
// inside a collar, under the chin), multiplied by each person's own colour when drawn.

// Give a geometry a plain colour (or a function of position), and drop what the people never use.
export function paint(g, f = 1) {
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
export const merged = (parts) => {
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
export function tube(rings, { n = 10, p = 2.6, top = null, bottom = null, side = null } = {}) {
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
  const ball = new THREE.SphereGeometry(0.5, 18, 14);
  const p = ball.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * jaw(p.getY(i)));
  paint(ball, (x, y, z) => {
    let k = 1 - 0.22 * smooth(-0.2, -0.5, y); // under the chin
    if (z < 0 && y > -0.05 && y < 0.12 && Math.abs(x) > 0.08 && Math.abs(x) < 0.3) k *= 0.93; // under the brow
    return k;
  });
  ball.computeVertexNormals();
  // A little colour in the cheeks.
  const cheeks = [-1, 1].map((s) => {
    const g = new THREE.CircleGeometry(0.5, 14).scale(0.16, 0.12, 1).rotateY(Math.PI).translate(s * 0.25, -0.09, 0);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) at.setZ(i, faceZ(at.getX(i), at.getY(i)) - 0.003);
    g.computeVertexNormals();
    return paint(g, (x, y) => (Math.hypot((x - s * 0.25) / 0.08, (y + 0.09) / 0.06) < 0.5 ? [1, 0.84, 0.8] : [1, 1, 1]));
  });
  const neck = paint(new THREE.CylinderGeometry(0.2, 0.25, 0.5, 12, 1, true).translate(0, -0.56, 0.03), (x, y) => (y > -0.45 ? 0.72 : 0.86));
  const nz = faceZ(0, -0.06);
  const nose = paint(new THREE.SphereGeometry(0.5, 10, 7).scale(0.1, 0.17, 0.11).rotateX(-0.25).translate(0, -0.06, nz + 0.005), (x, y) => (y < -0.1 ? 0.84 : 1));
  const lz = faceZ(0, -0.205);
  const lips = paint(new THREE.SphereGeometry(0.5, 10, 4).scale(0.15, 0.05, 0.05).translate(0, -0.235, lz + 0.012), [0.94, 0.76, 0.73]);
  const ears = [-1, 1].map((s) =>
    paint(new THREE.SphereGeometry(0.5, 9, 6).scale(0.08, 0.2, 0.14).rotateZ(-s * 0.12).translate(s * 0.49, -0.04, 0.03), (x) => (Math.abs(x) > 0.5 ? 0.95 : 0.78)),
  );
  return merged([ball, neck, nose, lips, ...cheeks, ...ears]);
})();

// The face: open eyes with a coloured iris and a glint of light in each, soft eyebrows and the
// beginning of a smile, as one mesh. Drawn in white: the colours are its own (the skin round it
// is the head's). Each piece is a flat shape standing `out` in front of the skin.
// (They follow the curve of the face, so they look right from the side as well.)
function laid(g, x, y, c, out) {
  g.rotateY(Math.PI).translate(x, y, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, faceZ(p.getX(i), p.getY(i)) - out);
  return paint(g, c);
}
const oval = (w, h, x, y, c, out, n = 14) => laid(new THREE.CircleGeometry(0.5, n).scale(w, h, 1), x, y, c, out);
// Part of a ring: w across and h high, thickest `t`; up: an eyebrow, down: a smile.
function arc(w, h, t, x, y, c, out, down = false, tilt = 0) {
  const n = 8;
  const shape = new THREE.Shape();
  const at = (k, d) => [(k - 0.5) * w, (down ? -1 : 1) * (Math.sin(k * Math.PI) * h + d * t * (0.45 + 0.55 * Math.sin(k * Math.PI)))];
  for (let i = 0; i <= n; i++) shape[i ? 'lineTo' : 'moveTo'](...at(i / n, 0.5));
  for (let i = n; i >= 0; i--) shape.lineTo(...at(i / n, -0.5));
  const g = new THREE.ShapeGeometry(shape).toNonIndexed();
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return laid(g.rotateZ(tilt), x, y, c, out);
}
export const FACE = (() => {
  const parts = [];
  for (const s of [-1, 1]) {
    const x = s * 0.168;
    parts.push(
      oval(0.142, 0.1, x, 0.03, [0.93, 0.92, 0.89], 0.01, 16), // white
      oval(0.084, 0.088, x - s * 0.004, 0.028, [0.3, 0.2, 0.13], 0.014, 14), // iris
      oval(0.046, 0.05, x - s * 0.004, 0.028, [0.05, 0.04, 0.04], 0.017, 10), // pupil
      oval(0.022, 0.024, x - s * 0.004 - 0.016, 0.046, [1, 1, 1], 0.02, 8), // glint
      arc(0.156, 0.044, 0.018, x, 0.04, [0.15, 0.11, 0.1], 0.021), // lashes
      arc(0.17, 0.03, 0.028, x + s * 0.008, 0.125, [0.24, 0.18, 0.15], 0.016, false, s * 0.08), // brow
    );
  }
  parts.push(arc(0.2, 0.036, 0.022, 0, -0.178, [0.42, 0.21, 0.19], 0.02, true));
  return merged(parts);
})();

// --- The body --------------------------------------------------------------------------------
// All of these fill a unit box round the origin, like the boxes they replace, so every size and
// place in people.js and crowd.js still fits.

// What is worn on top: rounded, a little narrower at the waist, the hem a little out, sloping
// shoulders and a neck opening. Darker under the arms, at the hem and inside the collar.
export const TORSO = tube(
  [
    { y: -0.5, a: 0.475, b: 0.47, c: 0.74 },
    { y: -0.46, a: 0.475, b: 0.475, c: 0.9 },
    { y: -0.28, a: 0.465, b: 0.475 },
    { y: -0.08, a: 0.44, b: 0.45, c: 0.98 },
    { y: 0.12, a: 0.465, b: 0.485 },
    { y: 0.28, a: 0.49, b: 0.5 },
    { y: 0.38, a: 0.5, b: 0.48 },
    { y: 0.44, a: 0.49, b: 0.43 },
    { y: 0.48, a: 0.43, b: 0.38 },
    { y: 0.5, a: 0.32, b: 0.34 },
  ],
  {
    n: 16,
    p: 2.5,
    top: { cap: 0.45, dome: 0 }, // nobody sees up inside a coat: no bottom
    side: (cx, sz, y) => 1 - 0.18 * Math.abs(cx) ** 4 * smooth(-0.1, 0.2, y) * (1 - smooth(0.36, 0.48, y)),
  },
);

// A sleeve: round shoulder on top, the elbow a little back, narrower at the cuff, the cuff darker.
export const LIMB = tube(
  [
    { y: -0.5, a: 0.4, b: 0.42, c: 0.72 },
    { y: -0.455, a: 0.42, b: 0.44, c: 0.92 },
    { y: -0.24, a: 0.43, b: 0.46, z: 0.07 },
    { y: -0.02, a: 0.46, b: 0.48, z: 0.13, c: 0.96 },
    { y: 0.16, a: 0.49, b: 0.5, z: 0.08 },
    { y: 0.34, a: 0.54, b: 0.53, z: 0.01 },
    { y: 0.45, a: 0.49, b: 0.49 },
    { y: 0.51, a: 0.35, b: 0.36 },
    { y: 0.54, a: 0.18, b: 0.18 },
  ],
  { n: 12, p: 2.1, top: { cap: 1, dome: 0.01 } }, // the hand fills the cuff
);

// A trouser leg (or a stocking): full at the hip, the knee, a calf behind, narrow at the ankle.
export const LEG = tube(
  [
    { y: -0.5, a: 0.36, b: 0.38, c: 0.7 },
    { y: -0.46, a: 0.37, b: 0.39, c: 0.94 },
    { y: -0.24, a: 0.41, b: 0.44, z: 0.06 },
    { y: -0.03, a: 0.41, b: 0.43, z: -0.02, c: 0.97 },
    { y: 0.18, a: 0.46, b: 0.48, z: -0.02 },
    { y: 0.36, a: 0.5, b: 0.5 },
    { y: 0.5, a: 0.5, b: 0.5, c: 0.78 },
  ],
  { n: 12, p: 2.25 }, // open: the top is inside the clothes, the bottom in the shoe
);

// A hand: a rounded palm, fingers curled a little forward, and a thumb in front.
export const HAND = merged([
  tube(
    [
      { y: -0.46, a: 0.24, b: 0.2, z: -0.1 },
      { y: -0.3, a: 0.38, b: 0.28, z: -0.06 },
      { y: -0.05, a: 0.45, b: 0.36 },
      { y: 0.2, a: 0.44, b: 0.4 },
      { y: 0.5, a: 0.33, b: 0.36, c: 0.82 },
    ],
    { n: 9, p: 2.2, bottom: { cap: 1, dome: 0.05, z: -0.02 } }, // the wrist is in the sleeve
  ),
  paint(new THREE.SphereGeometry(0.5, 8, 5).scale(0.26, 0.5, 0.26).rotateX(0.45).translate(0, 0.02, -0.38), 0.95),
]);

// What sits on a head, all from one shape: the crown of a hat, the dome of a cap or a knitted
// one, and (flattened) a brim or a peak.
export const HATSHAPE = tube(
  [
    { y: -0.5, a: 0.5, b: 0.5, c: 0.78 },
    { y: -0.4, a: 0.5, b: 0.5 },
    { y: 0, a: 0.49, b: 0.49 },
    { y: 0.26, a: 0.44, b: 0.44 },
    { y: 0.42, a: 0.33, b: 0.33 },
  ],
  { n: 16, p: 2, top: { cap: 1, dome: 0.08 }, bottom: { cap: 0.6, dome: 0 } },
);

// A box with rounded upright edges, for collars, straps, a hood, a bib: unit size like BOX.
export const RBOX = tube(
  [
    { y: -0.5, a: 0.5, b: 0.5, c: 0.85 },
    { y: 0.5, a: 0.5, b: 0.5 },
  ],
  { n: 16, p: 3, top: { cap: 1, dome: 0 }, bottom: { cap: 0.7, dome: 0 } },
);

// A shoe: a darker sole, a rounded toe in front (-Z), the upper lower and further back.
export const SHOE = tube(
  [
    { y: -0.5, a: 0.46, b: 0.5, c: 0.55 },
    { y: -0.14, a: 0.49, b: 0.51, c: 0.55 },
    { y: -0.08, a: 0.47, b: 0.49 },
    { y: 0.2, a: 0.44, b: 0.42, z: 0.06 },
    { y: 0.5, a: 0.38, b: 0.26, z: 0.2 },
  ],
  { n: 12, p: 2.2, top: { cap: 0.7, dome: 0.04, z: 0.06 } },
);

// A head of hair: a cap over the skull whose edge runs from high on the forehead, down past
// the ears, to the nape. The last ring turns in under the edge, so it has no open rim.
export const HAIR = (() => {
  const AROUND = 20;
  const DOWN = 6;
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

// A rounded lump of size (w, h, d) centred at (x, y, z), for merging into one shape below.
const lump = (w, h, d, x, y, z) => paint(new THREE.SphereGeometry(0.5, 10, 7).scale(w, h, d).translate(x, y, z), 0.92);
const rim = (w, h, d, x, y, z) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), 0.92);

// A short beard and moustache on the unit head, leaving the mouth showing between them.
export const BEARD = merged([
  (() => {
    // The lower part of a ball a little bigger than the head, from ear to ear, below the mouth.
    const g = new THREE.SphereGeometry(0.532, 26, 22);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * jaw(p.getY(i)) * 0.99);
    const worn = (i) => p.getZ(i) < 0.07 && p.getY(i) < -0.25 + 0.95 * Math.max(0, Math.abs(p.getX(i)) - 0.2);
    const keep = [];
    for (let i = 0; i < g.index.count; i += 3) {
      const t = [0, 1, 2].map((k) => g.index.getX(i + k));
      if (t.every(worn)) keep.push(...t);
    }
    g.setIndex(keep);
    g.computeVertexNormals();
    return paint(g, (x, y) => 0.86 + 0.12 * smooth(-0.5, 0, y));
  })(),
  lump(0.15, 0.05, 0.06, -0.062, -0.135, -0.475), // moustache
  lump(0.15, 0.05, 0.06, 0.062, -0.135, -0.475),
]);

// Thin round frames, a bridge, and the arms back to the ears.
export const GLASSES = merged(
  [-1, 1].flatMap((s) => [
    paint(new THREE.TorusGeometry(0.1, 0.012, 5, 18).translate(s * 0.17, 0.035, -0.5), 0.92),
    rim(0.17, 0.022, 0.022, s * 0.355, 0.06, -0.49),
    rim(0.022, 0.022, 0.34, s * 0.445, 0.06, -0.32),
  ]).concat([rim(0.1, 0.02, 0.02, 0, 0.06, -0.5)]),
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
  { n: 18, p: 2.1, top: { cap: 0.5, dome: 0 }, bottom: { cap: 0.35, dome: 0 } },
);

// Round things: a ball, flower heads, a bundle in a stroller, shopping sticking out of a bag.
export const ROUND = new THREE.SphereGeometry(0.5, 12, 9);

// A wheel, unit across, its axle along X.
export const WHEEL = new THREE.CylinderGeometry(0.5, 0.5, 1, 18).rotateZ(Math.PI / 2);
