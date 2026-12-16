// The ground between the districts. Each district says where its own ground is, and where two of
// them did not quite meet you stopped at nothing: a wall nobody could see. These rectangles join
// them up (they may lie over each other and over walls: what is solid still stops you), and
// where what lies behind is not finished there is a fence to say so.
//
// How to find more: auditHitboxes().walls in tests/helpers/hitboxes.js, which tests/hitboxes.test.js
// now keeps at none.

const OPEN = [
  // minX, maxX, minZ, maxZ
  [-47.4, -37.9, -86.15, -78.05], // between the processing yard and the avenue
  [-57.6, -46.8, -95.15, -94.2],
  [-43.95, -37.9, -22.2, -12.5], // beside the station, along the avenue
  [-57.65, -44, -14, -13.3],
  [-57.45, -56.35, -14, -12.5], // the gaps in the station's hedge
  [-55.25, -54.65, -14, -12.5],
  [-50.1, -49.35, -14, -12.5],
  [-57.3, -46.8, -40.65, -38.8],
  [37.9, 43.95, -23.8, -12.9], // beside the school, along the avenue
  [62, 70.3, -13.65, -12.9],
  [89.9, 101, -40.65, -40.05],
  [99.9, 111.7, 53.6, 63.5], // the corner by the canal
  [99.9, 110.75, 52.8, 53.6],
  [-18.65, -14.45, -54.2, -52.3],
  [-4.5, 4.5, -81.65, -81.4], // at the doors of the walkway
  [27.3, 28.2, -154.2, -153.4],
];

const PAVED = [
  [-47.2, -38, -86.2, -78],
  [-41.5, -38, -22, -12.6],
  [38, 43.95, -23.5, -12.9],
];

const FENCES = [
  // x0, z0, x1, z1, how
  [-57.8, -60.66, -46.9, -60.66, { kind: 'board', h: 2.1, post: 2.2 }], // the back of the processing yard
  [-57.4, -40.75, -57.4, -38.95, { kind: 'board', h: 2.1, post: 1.8 }], // beside the station's north wall
  [54.3, -61.5, 61.6, -61.5, { kind: 'mesh', h: 2, post: 1.9 }], // the building site
  [61.75, -74.62, 65.95, -74.62, { kind: 'mesh', h: 2, post: 1.4 }],
  [53.6, -84.62, 55.95, -84.62, { kind: 'mesh', h: 2, post: 1.2 }],
];

export function buildOpenGround(kit, T) {
  const P = kit.part('openGround');
  for (const r of OPEN) P.walk(...r);
  for (const [x0, x1, z0, z1] of PAVED) P.paving(x0, x1, z0, z1, 0.002);
  for (const [x0, z0, x1, z1, how] of FENCES) T.fence(P, x0, z0, x1, z1, how);
  // The corner by the canal, which nobody had thought of: grass and two trees.
  T.flat(P, 'grass', '#9fb183', 100, 111.8, 53, 63.4, 0.004);
  T.tree(P, 104.2, 57.2, { h: 5.4, seed: 41 });
  T.tree(P, 108.6, 60.4, { h: 4.8, seed: 42 });
  P.finish();
  return { parts: [P] };
}
