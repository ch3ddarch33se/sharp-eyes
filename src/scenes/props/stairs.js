import * as THREE from 'three';
import { exitSignCanvas } from '../../engine/textures.js';
import { CORRIDOR } from './corridor.js';

// The way out, as in The Exit 8: after the right answer at EXIT 8, just round the corner
// the main corridor ends in a wall with a wide opening under a yellow EXIT sign, and
// beyond it a broad flight of steps goes up toward white daylight.
//
// Built in loop-local terms, like the anomalies: x to the walker's right, z = -s, s metres
// from the start of the lap. The scene puts the group in its loop frame, which turns it
// round for a lap walked the other way. Nothing here is cut by the corridor's clipping
// plane: the stairwell is a closed tube of its own, and the plane removes the corridor
// beyond the wall (its ceiling would otherwise cut straight through the stairwell).
//
// The numbers are CORRIDOR.STAIRS. stairsPlan() gives them as distances along the lap,
// for the scene and the tests:
//   wall    s of the wall and its opening
//   first   s where the first step begins (after the bottom landing)
//   top     s where the last step ends and the top landing begins, `height` up
//   end     s of the daylight at the far end of the top landing

export function stairsPlan(st = CORRIDOR.STAIRS) {
  const first = st.s + st.landing;
  const top = first + st.steps * st.run;
  return { ...st, wall: st.s, first, top, end: top + st.top, height: st.steps * st.rise, slope: st.rise / st.run };
}

// How high the floor of the stairwell is, `s` metres along the lap: a smooth ramp through
// the middle of each tread, so the eye climbs evenly instead of jolting step by step.
export function stairsHeight(s, plan = stairsPlan()) {
  if (!(s > plan.first - plan.run / 2)) return 0;
  return Math.min(plan.height, plan.rise * ((s - plan.first) / plan.run + 0.5));
}

// The line the side walls stand on: through the back corner of every tread, so each wall
// meets every tread and the part below a tread is hidden under it.
function wallBase(s, plan) {
  return Math.max(0, Math.min(plan.height, (s - plan.first) * plan.slope));
}

// Quads in loop-local [x, y, s] into one geometry. Each quad is four corners, bottom left,
// bottom right, top right, top left as seen from the side that shows, with a [u, v] each.
function quads(list) {
  const pos = [];
  const uv = [];
  const index = [];
  for (const { corners, uvs } of list) {
    const base = pos.length / 3;
    corners.forEach(([x, y, s]) => pos.push(x, y, -s));
    uvs.forEach(([u, v]) => uv.push(u, v));
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  return geo;
}

// `maps` are the corridor's own textures ({ wall, floor, ceiling }), so the stairwell is
// tiled like the corridor. Any can be missing.
export function buildStairs({ maps = {} } = {}) {
  const { W, H, M } = CORRIDOR;
  const plan = stairsPlan();
  const hw = plan.half;
  const group = new THREE.Group();
  group.name = 'stairs';
  const mat = (opts) => new THREE.MeshBasicMaterial(opts);
  const wallMat = mat({ map: maps.wall || null, color: maps.wall ? '#ffffff' : '#ecedea' });
  const frontMat = mat({ map: maps.wall || null, color: maps.wall ? '#ffffff' : '#ecedea', side: THREE.DoubleSide });
  const floorMat = mat({ map: maps.floor || null, color: CORRIDOR.TILE_BASELINE });
  const riserMat = mat({ color: '#b7b4b0' }); // darker than the treads, so the steps read as steps
  const ceilMat = mat({ map: maps.ceiling || null });
  const day = mat({ color: '#ffffff' });

  // --- The wall across the corridor, with the opening. Seen from the corridor; its band
  // over the opening shows from both sides.
  const front = [];
  const wallQuad = (x0, x1, y0, y1) =>
    front.push({
      corners: [
        [x0, y0, plan.wall],
        [x1, y0, plan.wall],
        [x1, y1, plan.wall],
        [x0, y1, plan.wall],
      ],
      uvs: [
        [(x0 + W / 2) / M, y0 / H],
        [(x1 + W / 2) / M, y0 / H],
        [(x1 + W / 2) / M, y1 / H],
        [(x0 + W / 2) / M, y1 / H],
      ],
    });
  wallQuad(-W / 2, -hw, 0, H);
  wallQuad(hw, W / 2, 0, H);
  wallQuad(-hw, hw, plan.open, H);
  group.add(new THREE.Mesh(quads(front), frontMat));

  // --- Floor: the bottom landing, the treads and the top landing; and the risers.
  const flat = (s0, s1, y, uvOf) => ({
    corners: [
      [-hw, y, s0],
      [hw, y, s0],
      [hw, y, s1],
      [-hw, y, s1],
    ],
    uvs: [
      uvOf(-hw, s0),
      uvOf(hw, s0),
      uvOf(hw, s1),
      uvOf(-hw, s1),
    ],
  });
  const tileUV = (x, s) => [(x + W / 2) / W, s / M];
  const floors = [flat(plan.wall, plan.first, 0, tileUV)];
  const risers = [];
  for (let i = 0; i < plan.steps; i++) {
    const s0 = plan.first + i * plan.run;
    const y0 = i * plan.rise;
    const y1 = y0 + plan.rise;
    floors.push(flat(s0, s0 + plan.run, y1, tileUV));
    risers.push({
      corners: [
        [-hw, y0, s0],
        [hw, y0, s0],
        [hw, y1, s0],
        [-hw, y1, s0],
      ],
      uvs: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    });
  }
  floors.push(flat(plan.top, plan.end, plan.height, tileUV));
  group.add(new THREE.Mesh(quads(floors), floorMat), new THREE.Mesh(quads(risers), riserMat));

  // --- Side walls and ceiling: a tube H high above the line of the treads, in three
  // stretches (bottom landing, the flight, top landing). The wall texture's baseboard
  // follows the steps up. Over the top landing the ceiling is daylight.
  const stretches = [plan.wall, plan.first, plan.top, plan.end];
  const sides = [];
  const ceil = [];
  const lid = [];
  for (let k = 0; k < 3; k++) {
    const a = stretches[k];
    const b = stretches[k + 1];
    const ya = wallBase(a, plan);
    const yb = wallBase(b, plan);
    for (const side of [-1, 1]) {
      // Facing the middle. Seen from inside, the left wall's left end is the nearer one and
      // the right wall's is the farther one (as in shellWalls() of the corridor).
      const [s0, s1, y0, y1] = side < 0 ? [a, b, ya, yb] : [b, a, yb, ya];
      sides.push({
        corners: [
          [side * hw, y0, s0],
          [side * hw, y1, s1],
          [side * hw, y1 + H, s1],
          [side * hw, y0 + H, s0],
        ],
        uvs: [
          [s0 / M, 0],
          [s1 / M, 0],
          [s1 / M, 1],
          [s0 / M, 1],
        ],
      });
    }
    // Seen from below: corners go round the other way.
    (k === 2 ? lid : ceil).push({
      corners: [
        [-hw, ya + H, a],
        [-hw, yb + H, b],
        [hw, yb + H, b],
        [hw, ya + H, a],
      ],
      uvs: [
        [0, a / M],
        [0, b / M],
        [(2 * hw) / W, b / M],
        [(2 * hw) / W, a / M],
      ],
    });
  }
  // The daylight at the end of the top landing.
  lid.push({
    corners: [
      [-hw, plan.height, plan.end],
      [hw, plan.height, plan.end],
      [hw, plan.height + H, plan.end],
      [-hw, plan.height + H, plan.end],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  });
  group.add(new THREE.Mesh(quads(sides), wallMat), new THREE.Mesh(quads(ceil), ceilMat), new THREE.Mesh(quads(lid), day));

  // --- Handrails, one on each wall, a hand's height above the steps.
  const railLen = Math.hypot(plan.top - plan.first, plan.height);
  const railGeo = new THREE.BoxGeometry(0.06, 0.06, railLen);
  const railMat = mat({ color: '#8f9498' });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(side * (hw - 0.07), plan.height / 2 + 0.95, -(plan.first + plan.top) / 2);
    rail.rotation.x = Math.atan2(plan.height, plan.top - plan.first); // the far end up
    group.add(rail);
  }

  // --- The yellow sign over the opening: EXIT 8, its arrow pointing up.
  const signTex = new THREE.CanvasTexture(exitSignCanvas(8));
  signTex.colorSpace = THREE.SRGBColorSpace;
  const yellow = mat({ color: '#f2c318' });
  const face = mat({ map: signTex });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 0.04), [yellow, yellow, yellow, yellow, face, yellow]);
  sign.position.set(0, (plan.open + H) / 2, -(plan.wall - 0.03));
  group.add(sign);

  group.visible = false;
  return {
    group,
    plan,
    floorMat,
    // The height of the floor `s` metres along the lap (0 before the steps).
    heightAt: (s) => stairsHeight(s, plan),
  };
}
