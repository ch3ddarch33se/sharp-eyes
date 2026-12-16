import * as THREE from 'three';

// What is worth drawing from where the player stands. A part of the city further off than the
// haze is not drawn at all, and a small thing (a sign, a kettle) not from further than anybody
// could make it out. Behind the player the camera leaves things out by itself.
//
//   const sight = createSight(groups);   each group: one part of the city, with its meshes in it
//   sight.look(x, z, far);               a few times a second; `far` is where the haze is whole
//
// Something wider than WIDE is the ground under everything, and always there. What moves is
// followed; whether a thing is there at all (`visible` of a mesh) stays its owner's business.

const WIDE = 300; // metres
const SMALL = 4; // things smaller than this are left out sooner:
const FROM = 26; // drawn up to this far off,
const PER = 30; // and this much further for every metre of their size

export function createSight(groups) {
  const all = [];
  const box = new THREE.Box3();
  for (const g of groups) {
    if (!g) continue;
    g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g);
    if (b.isEmpty()) continue;
    const small = [];
    for (const m of g.children) {
      if (!m.isMesh || m.isInstancedMesh) continue;
      box.setFromObject(m);
      const r = box.isEmpty() ? 0 : box.min.distanceTo(box.max) / 2;
      if (r > 0 && r < SMALL) small.push({ m, x: (box.min.x + box.max.x) / 2 - m.position.x, z: (box.min.z + box.max.z) / 2 - m.position.z, d2: (FROM + r * PER) ** 2 });
    }
    all.push({ g, b, small, keep: b.max.x - b.min.x > WIDE || b.max.z - b.min.z > WIDE, px: g.position.x, pz: g.position.z });
  }

  return {
    look(x, z, far) {
      let n = 0;
      for (const s of all) {
        const ox = s.g.position.x - s.px;
        const oz = s.g.position.z - s.pz;
        const dx = Math.max(s.b.min.x + ox - x, 0, x - s.b.max.x - ox);
        const dz = Math.max(s.b.min.z + oz - z, 0, z - s.b.max.z - oz);
        const near = s.keep || dx * dx + dz * dz < far * far;
        s.g.layers.mask = near ? 1 : 0;
        for (const o of s.small) {
          const show = near && (o.x + o.m.position.x + ox - x) ** 2 + (o.z + o.m.position.z + oz - z) ** 2 < o.d2;
          o.m.layers.mask = show ? 1 : 0;
          if (show) n += 1;
        }
        // A group's own layers do not hide its children: the big ones are put away one by one.
        if (s.was !== near) {
          s.was = near;
          for (const m of s.g.children) if (!s.small.some((o) => o.m === m)) m.traverse((k) => { k.layers.mask = near ? 1 : 0; });
        }
      }
      return n;
    },
  };
}
