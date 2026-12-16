import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Fewer, bigger things to draw. The city is built in some seventy parts, and each part makes one
// mesh for every material in it: hundreds of small meshes of the same thirty materials, and each
// costs the computer about as much to start drawing as a big one. Once everything stands, the
// pieces of one material are joined across the parts: over the whole city where there is little
// of it (kerbs, lamps, signs), and by squares of TILE metres where there is much (so that what
// is behind the player, or beyond the haze, is still left out).
//
//   const joined = weldParts(parts, { leave: ['trolley'] });   the new part, for the scene
//
// Only what kit.part().finish() has merged is touched, in parts that stand still. `leave` names
// the parts that are moved or put away as a whole.

const LIGHT = 2500; // triangles of one material in the whole city: so few that it is one mesh
const TILE = 45; // metres

const IDENTITY = new THREE.Matrix4();
const still = (o) => {
  o.updateMatrix();
  return o.matrix.equals(IDENTITY);
};
const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const shapeOf = (g) => Object.keys(g.attributes).sort().map((k) => `${k}${g.attributes[k].itemSize}${g.attributes[k].array.constructor.name}`).join();

export function weldParts(parts, { leave = [], light = LIGHT, tile = TILE, name = 'joined' } = {}) {
  const piles = new Map();
  for (const p of parts) {
    const g = p.group;
    if (!g || leave.includes(p.name) || !g.visible || !still(g)) continue;
    for (const m of g.children) {
      if (!m.isMesh || !m.userData.merged || !m.visible || m.children.length || m.renderOrder || !still(m)) continue;
      if (Array.isArray(m.material) || m.material.transparent) continue; // those are drawn in order of distance
      const key = `${m.material.uuid}|${shapeOf(m.geometry)}`;
      if (!piles.has(key)) piles.set(key, []);
      piles.get(key).push(m);
    }
  }
  const groups = new Map();
  const groupAt = (at) => {
    if (!groups.has(at)) {
      const g = new THREE.Group();
      g.name = `city:${name}${at}`;
      groups.set(at, g);
    }
    return groups.get(at);
  };
  const middle = new THREE.Vector3();
  let before = 0;
  for (const pile of piles.values()) {
    before += pile.length;
    const all = pile.reduce((n, m) => n + triangles(m.geometry), 0);
    const tiles = new Map();
    for (const m of pile) {
      let at = '';
      if (all > light) {
        m.geometry.computeBoundingBox();
        m.geometry.boundingBox.getCenter(middle);
        at = `:${Math.floor(middle.x / tile)}:${Math.floor(middle.z / tile)}`;
      }
      if (!tiles.has(at)) tiles.set(at, []);
      tiles.get(at).push(m);
    }
    for (const [at, list] of tiles) {
      if (list.length < 2) continue;
      const geos = list.map((m) => m.geometry);
      const mixed = geos.some((g) => !g.index) && geos.some((g) => g.index);
      const geo = mergeGeometries(mixed ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos, false);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, list[0].material);
      mesh.name = `${name}:${list[0].name.split(':').slice(1).join(':')}`;
      mesh.userData.merged = true;
      for (const m of list) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      groupAt(at).add(mesh);
    }
  }
  const after = [...groups.values()].reduce((n, g) => n + g.children.length, 0);
  return { groups: [...groups.values()], before, after };
}

// What never moves need not be worked out again every frame. Their children may still move.
export function holdStill(groups) {
  for (const g of groups) {
    g.updateMatrix();
    g.matrixAutoUpdate = false;
    for (const m of g.children) {
      if (!m.isMesh || !m.userData.merged) continue;
      m.updateMatrix();
      m.matrixAutoUpdate = false;
    }
    g.updateMatrixWorld(true);
  }
}
