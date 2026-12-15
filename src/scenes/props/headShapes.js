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

// Ways to wear it. Each is the cap again, at another size: how big and where, as fractions
// of the head's width, height and depth. 'short' is only the cap itself.
export const HAIR_STYLES = {
  short: null,
  long: { size: [1.02, 1.42, 0.86], at: [0, -0.24, 0.2] }, // down the back of the neck
  bun: { size: [0.44, 0.4, 0.44], at: [0, 0.4, 0.5] },
};
