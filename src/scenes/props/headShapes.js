import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The shapes of a head, shared by the people in the hallway (people.js) and the crowd on
// the street (crowd.js), so both have the same faces. All are laid out on a unit head: a
// ball of radius 0.5 round the origin, looking down -Z. Scale them by the head's size.

export const HEAD = new THREE.SphereGeometry(0.5, 12, 10);

// Two eyes and a straight mouth, as one mesh.
export const FACE = (() => {
  const parts = [
    new THREE.BoxGeometry(0.09, 0.11, 0.06).translate(-0.17, 0.04, -0.455),
    new THREE.BoxGeometry(0.09, 0.11, 0.06).translate(0.17, 0.04, -0.455),
    new THREE.BoxGeometry(0.17, 0.026, 0.05).translate(0, -0.19, -0.445),
  ];
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
})();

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
  return g;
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
const block = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const merged = (parts) => {
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
};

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

// A skirt, or the lower half of a dress: a square tube a little wider at the hem than at the
// waist. Unit height, centred; the waist is 0.8 wide and deep, the hem 1.
export const SKIRT = new THREE.CylinderGeometry(0.8 * Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4);

// Round things: a ball, flower heads, a bundle in a stroller, shopping sticking out of a bag.
export const ROUND = new THREE.SphereGeometry(0.5, 8, 6);

// A wheel, unit across, its axle along X.
export const WHEEL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2);
