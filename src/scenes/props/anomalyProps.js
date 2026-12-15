import * as THREE from 'three';
import { exitSignCanvas } from '../../engine/textures.js';
import { CORRIDOR } from './corridor.js';

// The things an anomaly can add to the hallway, built to be seen from ten metres away.
// Each builder makes one thing in the loop's own frame (x to the walker's right, z = -s,
// the player walking toward -z), and returns { group, update?, dispose }:
//   update(dt, player)  player is { x, s } in loop-local terms, or null
//   dispose()           frees everything the builder made (and nothing it borrowed)
// Like the corridor everything is unlit: form comes from hand-picked shades, not lights.
// Anything that draws on a canvas does so inside its builder, so this file imports in Node.

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const { W, H } = CORRIDOR;
const deg = (d) => (d * Math.PI) / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Keeps a list of what a builder made, so one call frees it all.
export function makeKit() {
  const made = [];
  const keep = (thing) => {
    made.push(thing);
    return thing;
  };
  const kit = {
    geo: keep,
    tex: keep,
    mat(color, extra = {}) {
      return keep(new THREE.MeshBasicMaterial({ color, ...extra }));
    },
    // A mesh added to `parent` at (x, y, z).
    mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    },
    box(w, h, d, mat, parent, x, y, z) {
      return kit.mesh(keep(new THREE.BoxGeometry(w, h, d)), mat, parent, x, y, z);
    },
    dispose() {
      made.forEach((t) => t.dispose());
      made.length = 0;
    },
  };
  return kit;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function canvasTexture(kit, canvas) {
  const t = kit.tex(new THREE.CanvasTexture(canvas));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Same small noise as the textures, so painted things look the same on every run.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// The yaw that turns something built facing +z toward the player.
function yawToward(x, s, player) {
  return Math.atan2(player.x - x, s - player.s);
}

// A flat blob lying on the floor, `rx` across and `rz` along, with a ragged edge.
export function blobGeometry(rx, rz, phase) {
  const shape = new THREE.Shape();
  const n = 48;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + 0.13 * Math.sin(3 * a + phase) + 0.08 * Math.sin(5 * a + 2 * phase) + 0.05 * Math.sin(8 * a + 1);
    const x = Math.cos(a) * rx * r;
    const y = Math.sin(a) * rz * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

// Layers flat on the floor draw in order without flickering into each other.
export const onFloor = (layer, extra = {}) => ({
  polygonOffset: true,
  polygonOffsetFactor: -1 - layer,
  polygonOffsetUnits: -2 - 2 * layer,
  ...extra,
});

// --- bloodPool: dark, glossy, about 1.1 m across and 1.5 m along, with drops beside it.
export function bloodPool(x, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.set(x, 0, -s);
  kit.mesh(kit.geo(blobGeometry(0.55, 0.75, 0.7)), kit.mat('#3f0507', onFloor(0)), group, 0, 0.003, 0);
  kit.mesh(kit.geo(blobGeometry(0.47, 0.66, 0.7)), kit.mat('#5c080b', onFloor(1)), group, 0.01, 0.0034, 0.01);
  kit.mesh(kit.geo(blobGeometry(0.3, 0.42, 2.1)), kit.mat('#6f0d10', onFloor(2)), group, 0.06, 0.0038, -0.05);
  // The gloss: a soft light reflected in it, brightest in the middle.
  const glow = kit.mat('#f0b4b4', onFloor(3, { transparent: true, opacity: 0.22, depthWrite: false }));
  const core = kit.mat('#ffe6e6', onFloor(4, { transparent: true, opacity: 0.4, depthWrite: false }));
  const round = kit.geo(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2));
  const hiA = kit.mesh(round, glow, group, -0.12, 0.0042, 0.12);
  hiA.scale.set(0.2, 1, 0.34);
  hiA.rotation.y = 0.5;
  const hiB = kit.mesh(round, core, group, -0.13, 0.0046, 0.13);
  hiB.scale.set(0.08, 1, 0.16);
  hiB.rotation.y = 0.5;
  // Drops, most of them to the side nearer the middle of the corridor.
  const drop = kit.mat('#4a070a', onFloor(0));
  for (const [dx, dz, r] of [
    [0.62, -0.3, 0.05],
    [0.7, -0.05, 0.035],
    [0.58, 0.38, 0.045],
    [0.4, 0.82, 0.04],
    [0.15, 0.92, 0.03],
    [-0.35, -0.88, 0.035],
  ]) {
    const d = kit.mesh(round, drop, group, dx, 0.003, dz);
    d.scale.set(r, 1, r * 1.2);
  }
  return { group, dispose: kit.dispose };
}

// --- penny: copper, 11 cm across, propped a little off the floor, with a star-shaped
// glint every couple of seconds that turns to face the player.
export function penny(x, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.set(x, 0, -s);
  const coin = kit.mesh(
    kit.geo(new THREE.CylinderGeometry(0.055, 0.055, 0.008, 28)),
    [kit.mat('#7a461f'), kit.mat('#c97f40'), kit.mat('#5e3516')],
    group,
    0,
    0.014,
    0,
  );
  coin.rotation.set(0.12, 0, 0.08); // resting on something small, so it catches the eye
  kit.mesh(kit.geo(new THREE.CircleGeometry(0.04, 24).rotateX(-Math.PI / 2)), kit.mat('#dd9655'), coin, 0, 0.0042, 0);
  // A four-pointed star.
  const star = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 4;
    const r = i % 2 ? 0.022 : 0.13;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const glintMat = kit.mat('#fffbe8', { transparent: true, depthWrite: false });
  const glint = new THREE.Group();
  glint.position.set(0, 0.135, 0); // high enough that its lower point stays above the floor
  const flash = kit.mesh(kit.geo(new THREE.ShapeGeometry(star)), glintMat, glint);
  glint.visible = false;
  group.add(glint);
  let t = 0;
  const PERIOD = 2.2;
  const FLASH = 0.45;
  return {
    group,
    update(dt, player) {
      t = (t + dt) % PERIOD;
      const k = t < FLASH ? Math.sin((Math.PI * t) / FLASH) : 0;
      glint.visible = k > 0.01;
      flash.scale.setScalar(Math.max(0.01, k));
      flash.rotation.z = t * 1.5;
      glintMat.opacity = k;
      if (player) glint.rotation.y = yawToward(x, s, player);
    },
    dispose: kit.dispose,
  };
}

// --- threeSigns: three extra EXIT signs hanging one behind another, each lower and more
// tilted than the one before. Pure numbers, so a test can check nobody walks into them.
const SIGN_HANGS = [
  { ds: -3, low: 2.3, roll: deg(3) },
  { ds: 0, low: 2.16, roll: deg(8) },
  { ds: 3, low: 2.06, roll: deg(13.5) },
];
export function threeSignsLayout(s) {
  const half = CORRIDOR.SIGN_HALF;
  return SIGN_HANGS.map(({ ds, low, roll }) => {
    const reach = 0.2 * Math.cos(roll) + half * Math.sin(roll); // centre to a corner, up or down
    return { s: s + ds, y: low + reach, roll, low, high: low + 2 * reach };
  });
}

export function threeSigns(s) {
  const kit = makeKit();
  const group = new THREE.Group();
  const tex = canvasTexture(kit, exitSignCanvas(8));
  const yellow = kit.mat('#f2c318');
  const face = kit.mat('#ffffff', { map: tex });
  const mats = [yellow, yellow, yellow, yellow, face, face];
  const board = kit.geo(new THREE.BoxGeometry(CORRIDOR.SIGN_HALF * 2, 0.4, 0.05));
  const rod = kit.geo(new THREE.BoxGeometry(0.02, 1, 0.02));
  const rodMat = kit.mat('#3a3d40');
  for (const hang of threeSignsLayout(s)) {
    const g = new THREE.Group();
    g.position.z = -hang.s;
    const b = kit.mesh(board, mats, g, 0, hang.y, 0);
    b.rotation.z = hang.roll;
    // Each rod runs from the ceiling to a top corner of the tilted board.
    for (const side of [-1, 1]) {
      const cx = side * 0.5 * Math.cos(hang.roll) - 0.2 * Math.sin(hang.roll);
      const cy = hang.y + side * 0.5 * Math.sin(hang.roll) + 0.2 * Math.cos(hang.roll);
      const r = kit.mesh(rod, rodMat, g, cx, (H + cy) / 2, 0);
      r.scale.y = H - cy;
    }
    group.add(g);
  }
  return { group, dispose: kit.dispose };
}

// --- chair: plain wood, seat toward the player, back toward the far end.
export function chair(x, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.set(x, 0, -s);
  const top = kit.mat('#b27d48');
  const edge = kit.mat('#8a5c32');
  const leg = kit.mat('#6c4526');
  const back = kit.mat('#7f532d');
  const seatMats = [edge, edge, top, leg, edge, edge];
  kit.mesh(kit.geo(new THREE.BoxGeometry(0.46, 0.045, 0.44)), seatMats, group, 0, 0.46, 0);
  const legGeo = kit.geo(new THREE.BoxGeometry(0.04, 0.44, 0.04));
  for (const lx of [-0.2, 0.2]) {
    for (const lz of [-0.19, 0.19]) kit.mesh(legGeo, leg, group, lx, 0.22, lz);
    kit.box(0.04, 0.48, 0.04, back, group, lx, 0.72, -0.19); // back posts
  }
  for (const y of [0.64, 0.77, 0.9]) kit.box(0.44, 0.06, 0.025, back, group, 0, y, -0.19);
  kit.box(0.4, 0.035, 0.03, leg, group, 0, 0.16, 0.19); // rail between the front legs
  return { group, dispose: kit.dispose };
}

// --- balloon: big and cream, the poster's plain face on it, on a string. Bobs slowly and
// always turns its face to the player.
export function balloon(x, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  const [c, g] = makeCanvas(256, 128);
  g.fillStyle = '#ece2c4';
  g.fillRect(0, 0, 256, 128);
  // Shade it as if lit from the front: the face (u = 0.25, facing +z) is the brightest.
  const lit = g.createRadialGradient(56, 48, 4, 64, 60, 96);
  lit.addColorStop(0, 'rgba(255,252,240,1)');
  lit.addColorStop(0.5, 'rgba(250,244,224,0.5)');
  lit.addColorStop(1, 'rgba(250,244,224,0)');
  g.fillStyle = lit;
  g.fillRect(0, 0, 256, 128);
  const dark = g.createRadialGradient(64, 64, 40, 64, 64, 150);
  dark.addColorStop(0, 'rgba(120,100,60,0)');
  dark.addColorStop(1, 'rgba(120,100,60,0.45)');
  g.fillStyle = dark;
  g.fillRect(0, 0, 256, 128);
  // The poster's face: two dots and a smile.
  g.fillStyle = '#3b3a37';
  g.beginPath();
  g.arc(50, 58, 3.6, 0, Math.PI * 2);
  g.arc(78, 58, 3.6, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3b3a37';
  g.lineWidth = 3.5;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(64, 64, 19, Math.PI * 0.18, Math.PI * 0.82);
  g.stroke();
  const skin = kit.mat('#ffffff', { map: canvasTexture(kit, c) });
  const body = kit.mesh(kit.geo(new THREE.SphereGeometry(0.3, 24, 16)), skin, group);
  body.scale.set(1, 1.18, 1);
  const knot = kit.mat('#cfc3a0');
  kit.mesh(kit.geo(new THREE.ConeGeometry(0.035, 0.05, 10)), knot, group, 0, -0.37, 0);
  const string = kit.geo(new THREE.CylinderGeometry(0.004, 0.004, 1.1, 5).translate(0, -0.55, 0));
  kit.mesh(string, kit.mat('#c9c4b6'), group, 0, -0.39, 0);
  const baseY = 1.75;
  group.position.set(x, baseY, -s);
  let t = 0;
  return {
    group,
    update(dt, player) {
      t += dt;
      group.position.y = baseY + 0.07 * Math.sin(t * 1.1);
      group.rotation.z = 0.04 * Math.sin(t * 0.7);
      if (player) group.rotation.y = yawToward(x, s, player);
    },
    dispose: kit.dispose,
  };
}

// --- teddy: about 55 cm, sitting against the left wall, facing across the corridor. Its
// head turns to follow the player.
export function teddy(x, s) {
  const kit = makeKit();
  const group = new THREE.Group(); // built facing +z, then turned to face +x
  const fur = kit.mat('#7b5132');
  const furDark = kit.mat('#5f3d24');
  const furLight = kit.mat('#b98f62');
  const black = kit.mat('#141210');
  const ball = kit.geo(new THREE.SphereGeometry(1, 16, 12));
  const blob = (mat, parent, px, py, pz, sx, sy, sz) => {
    const m = kit.mesh(ball, mat, parent, px, py, pz);
    m.scale.set(sx, sy, sz);
    return m;
  };
  blob(fur, group, 0, 0.18, 0, 0.15, 0.17, 0.13); // body
  blob(furLight, group, 0, 0.16, 0.085, 0.09, 0.1, 0.05); // tummy
  for (const side of [-1, 1]) {
    blob(furDark, group, side * 0.085, 0.06, 0.12, 0.06, 0.055, 0.1); // legs out in front
    blob(furLight, group, side * 0.085, 0.06, 0.215, 0.045, 0.045, 0.015); // foot pads
    const arm = blob(furDark, group, side * 0.15, 0.2, 0.04, 0.045, 0.09, 0.045);
    arm.rotation.z = side * 0.5;
  }
  const head = new THREE.Group();
  head.position.set(0, 0.36, 0.01);
  group.add(head);
  blob(fur, head, 0, 0.02, 0, 0.115, 0.105, 0.105);
  blob(furLight, head, 0, -0.01, 0.085, 0.05, 0.04, 0.04); // muzzle
  blob(black, head, 0, 0.012, 0.122, 0.018, 0.013, 0.01); // nose
  for (const side of [-1, 1]) {
    blob(furDark, head, side * 0.08, 0.11, -0.01, 0.042, 0.042, 0.022); // ears
    blob(furLight, head, side * 0.08, 0.11, 0.008, 0.024, 0.024, 0.01);
    blob(black, head, side * 0.042, 0.045, 0.092, 0.014, 0.016, 0.01); // eyes
  }
  const FACING = Math.PI / 2; // +z turned to +x: across the corridor
  group.position.set(x, 0, -s);
  group.rotation.y = FACING;
  return {
    group,
    update(dt, player) {
      if (!player) return;
      const want = clamp(wrapAngle(yawToward(x, s, player) - FACING), -1.3, 1.3);
      head.rotation.y += clamp(want - head.rotation.y, -1.2 * dt, 1.2 * dt);
    },
    dispose: kit.dispose,
  };
}

// --- suitcase: old brown leather, standing on end, its wide side to the player.
export function suitcase(x, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.set(x, 0, -s);
  const side = kit.mat('#55361d');
  const front = kit.mat('#6d4627');
  const top = kit.mat('#80583a');
  const strap = kit.mat('#3c2615');
  const brass = kit.mat('#c4a04a');
  const corner = kit.mat('#33210f');
  const w = 0.62;
  const h = 0.74;
  const d = 0.24;
  const y0 = 0.025;
  kit.mesh(kit.geo(new THREE.BoxGeometry(w, h, d)), [side, side, top, side, front, front], group, 0, y0 + h / 2, 0);
  const strapGeo = kit.geo(new THREE.BoxGeometry(0.05, h + 0.01, d + 0.01));
  for (const sx of [-0.18, 0.18]) {
    kit.mesh(strapGeo, strap, group, sx, y0 + h / 2, 0);
    kit.box(0.07, 0.05, 0.02, brass, group, sx, y0 + h * 0.62, d / 2 + 0.01); // buckles
  }
  const cap = kit.geo(new THREE.BoxGeometry(0.07, 0.07, d + 0.012));
  for (const cx of [-1, 1]) {
    for (const cy of [0, 1]) kit.mesh(cap, corner, group, cx * (w / 2 - 0.03), y0 + 0.03 + cy * (h - 0.06), 0);
  }
  // Handle on top, and the two latches beside it.
  kit.box(0.2, 0.03, 0.04, strap, group, 0, y0 + h + 0.06, 0);
  kit.box(0.03, 0.06, 0.035, strap, group, -0.1, y0 + h + 0.03, 0);
  kit.box(0.03, 0.06, 0.035, strap, group, 0.1, y0 + h + 0.03, 0);
  for (const lx of [-0.24, 0.24]) kit.box(0.05, 0.04, 0.03, brass, group, lx, y0 + h - 0.05, d / 2 + 0.01);
  for (const fx of [-0.22, 0.22]) kit.box(0.05, y0, 0.05, corner, group, fx, y0 / 2, 0);
  return { group, dispose: kit.dispose };
}

// --- plant: a tall potted plant, about 1.5 m, against the left wall.
export function plant(x, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.set(x, 0, -s);
  const pot = kit.mat('#a3572f');
  const potDark = kit.mat('#7d3f20');
  const soil = kit.mat('#33251a');
  kit.mesh(kit.geo(new THREE.CylinderGeometry(0.22, 0.17, 0.42, 18)), [pot, soil, potDark], group, 0, 0.21, 0);
  kit.mesh(kit.geo(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 18)), [kit.mat('#b8673b'), soil, potDark], group, 0, 0.42, 0);
  kit.mesh(kit.geo(new THREE.CylinderGeometry(0.018, 0.025, 0.95, 6)), kit.mat('#5a4630'), group, 0, 0.9, 0);
  const greens = ['#2f5f2f', '#3f7a3a', '#4f8f45', '#5d9c4f'].map((c) => kit.mat(c));
  const lump = kit.geo(new THREE.IcosahedronGeometry(1, 1));
  for (const [px, py, pz, r, k] of [
    [0.02, 0.82, 0.02, 0.24, 0],
    [0.1, 1.02, 0.08, 0.23, 1],
    [-0.08, 1.14, -0.06, 0.21, 0],
    [0.06, 1.3, 0.02, 0.19, 2],
    [-0.03, 1.45, 0.04, 0.12, 3],
  ]) {
    kit.mesh(lump, greens[k], group, px, py, pz).scale.setScalar(r);
  }
  // Long leaves sticking out of the bush, toward the corridor and along it.
  for (const [yaw, py, tilt, k] of [
    [0.2, 0.75, 0.5, 1],
    [1.3, 0.92, 0.4, 2],
    [-1.1, 0.95, 0.45, 3],
    [0.8, 1.2, 0.6, 3],
    [-0.5, 1.25, 0.55, 1],
    [1.9, 0.85, 0.4, 2], // along the wall, not into it
    [-1.9, 1.1, 0.5, 2],
  ]) {
    const leaf = new THREE.Group();
    leaf.position.set(0, py, 0);
    leaf.rotation.set(0, yaw + Math.PI / 2, 0); // yaw 0 points into the corridor (+x)
    const blade = kit.mesh(lump, greens[k], leaf, 0, 0, 0.3);
    blade.scale.set(0.07, 0.02, 0.2);
    blade.rotation.x = -tilt;
    group.add(leaf);
  }
  return { group, dispose: kit.dispose };
}

// --- clock: 70 cm across, on the right wall facing into the corridor, its hands running
// backwards fast. No numbers, only marks.
export function wallClock(s) {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.set(W / 2, 1.95, -s);
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#f4f1e8';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#1b1b1a';
  g.lineCap = 'butt';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const big = i % 5 === 0;
    const r0 = big ? 98 : 110;
    g.lineWidth = big ? 9 : 3;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    g.lineTo(128 + Math.cos(a) * 122, 128 + Math.sin(a) * 122);
    g.stroke();
  }
  // The body's axis runs out of the wall (x); its face looks along -x.
  kit.mesh(kit.geo(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 32).rotateZ(Math.PI / 2)), kit.mat('#2b2c2e'), group, -0.03, 0, 0);
  const face = kit.geo(new THREE.CircleGeometry(0.32, 32).rotateY(-Math.PI / 2));
  kit.mesh(face, kit.mat('#ffffff', { map: canvasTexture(kit, c) }), group, -0.0605, 0, 0);
  const handMat = kit.mat('#151515');
  // A hand points up (+y) from its pivot; turning the pivot by +angle about x moves it
  // clockwise as seen from the corridor.
  const hand = (len, width, out) => {
    const pivot = new THREE.Group();
    pivot.position.x = -out;
    kit.mesh(kit.geo(new THREE.BoxGeometry(0.008, len, width).translate(0, len / 2 - 0.03, 0)), handMat, pivot);
    group.add(pivot);
    return pivot;
  };
  const hour = hand(0.19, 0.03, 0.068);
  const minute = hand(0.29, 0.018, 0.074);
  kit.mesh(kit.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12).rotateZ(Math.PI / 2)), handMat, group, -0.078, 0, 0);
  let t = 0;
  return {
    group,
    update(dt) {
      t += dt;
      // Backwards: one turn of the minute hand every five seconds.
      const turns = -t / 5;
      minute.rotation.x = deg(60) + turns * Math.PI * 2;
      hour.rotation.x = deg(300) + (turns / 12) * Math.PI * 2;
    },
    dispose: kit.dispose,
  };
}

// --- footprints: dark, wet, bare. Down the corridor, over to the left wall, up it, and
// stopping just under the ceiling. `s` is the middle of the trail.
export function footprintTrail(s) {
  const steps = [];
  // On the floor: x drifts from the middle to the left wall.
  const floorFrom = s - 3.2;
  const floorTo = s + 2.5;
  const n = 10;
  const xAt = (u) => -0.05 - 1.1 * u * u;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const ps = floorFrom + (floorTo - floorFrom) * u;
    const du = 0.01;
    const dx = xAt(Math.min(1, u + du)) - xAt(Math.max(0, u - du));
    const ds = (floorTo - floorFrom) * 2 * du;
    const len = Math.hypot(dx, ds);
    const right = i % 2 === 1;
    const off = (right ? 1 : -1) * 0.09;
    // To the walker's right of the way it walks: (ds, -dx).
    steps.push({ wall: false, right, x: xAt(u) + (off * ds) / len, s: ps - (off * dx) / len, heading: Math.atan2(-dx, ds) });
  }
  // Up the wall.
  for (let i = 0; i < 6; i++) {
    const right = i % 2 === 1;
    steps.push({ wall: true, right, x: -W / 2, s: s + 2.85 + (right ? 0.09 : -0.09) + i * 0.02, y: 0.35 + i * 0.42 });
  }
  return steps;
}

export function footprints(s) {
  const kit = makeKit();
  const group = new THREE.Group();
  // One right foot, toes up the canvas; a left foot is the same, mirrored.
  const [c, g] = makeCanvas(64, 128);
  g.fillStyle = 'rgba(38,24,20,0.9)';
  const oval = (x, y, rx, ry) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  oval(34, 102, 14, 19); // heel
  oval(38, 78, 11, 20); // outer edge of the arch
  oval(30, 54, 19, 18); // ball
  oval(18, 24, 8, 10); // big toe, on the inside
  oval(30, 18, 5.5, 6.5);
  oval(40, 20, 5, 6);
  oval(48, 25, 4.5, 5.5);
  oval(54, 33, 4, 5);
  const tex = canvasTexture(kit, c);
  const mat = kit.mat('#ffffff', {
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const foot = kit.geo(new THREE.PlaneGeometry(0.12, 0.25));
  for (const step of footprintTrail(s)) {
    const m = kit.mesh(foot, mat, group);
    m.scale.x = step.right ? 1 : -1;
    m.rotation.order = 'YXZ';
    if (step.wall) {
      m.position.set(step.x + 0.004, step.y, -step.s);
      m.rotation.set(0, Math.PI / 2, step.right ? -0.06 : 0.06); // flat on the wall, toes up
    } else {
      m.position.set(step.x, 0.004, -step.s);
      m.rotation.set(-Math.PI / 2, step.heading, 0); // flat on the floor, toes ahead
    }
  }
  return { group, dispose: kit.dispose };
}

// --- lookUp: LOOK UP in rough black paint on the left wall, about 1.5 m wide, running.
export function lookUpPaint(s) {
  const kit = makeKit();
  const [c, g] = makeCanvas(512, 256);
  const rnd = seededRandom(23);
  g.fillStyle = '#141312';
  g.font = `900 132px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.save();
  g.translate(256, 160);
  g.rotate(-0.025);
  // A few passes, a little off each time, give it a brushed, uneven edge.
  for (let i = 0; i < 6; i++) {
    g.globalAlpha = 0.45;
    g.fillText('LOOK UP', (rnd() - 0.5) * 6, (rnd() - 0.5) * 6, 488);
  }
  g.globalAlpha = 1;
  g.fillText('LOOK UP', 0, 0, 480);
  g.restore();
  // Runs: from the bottom of the paint, straight down.
  const px = g.getImageData(0, 0, 512, 256).data;
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(24 + rnd() * 464);
    let y = 250;
    while (y > 60 && px[(y * 512 + x) * 4 + 3] < 140) y -= 1;
    if (y <= 60) continue;
    const len = 12 + rnd() * 62;
    const wide = 2.5 + rnd() * 3;
    g.fillRect(x - wide / 2, y - 4, wide, len);
    g.beginPath();
    g.arc(x, y + len - 4, wide * 0.75, 0, Math.PI * 2);
    g.fill();
  }
  const mat = kit.mat('#ffffff', { map: canvasTexture(kit, c), transparent: true, depthWrite: false });
  // Faces +x, into the corridor; the canvas's right runs toward the far end, so it reads.
  const geo = kit.geo(new THREE.PlaneGeometry(1.5, 0.75).rotateY(Math.PI / 2));
  const group = new THREE.Group();
  kit.mesh(geo, mat, group, -W / 2 + 0.004, 1.35, -s);
  return { group, dispose: kit.dispose };
}

// --- ceilingHole: one ceiling panel gone. A black hole, a cable hanging out of it, and the
// panel lying broken on the floor below. `x` and `s` are the middle of the missing panel
// (panels are 0.75 m across and 0.9 m along).
export function ceilingHole(x, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  const hole = kit.geo(new THREE.PlaneGeometry(0.75, 0.9).rotateX(Math.PI / 2)); // faces down
  kit.mesh(hole, kit.mat('#050505'), group, x, H - 0.003, -s);
  const cable = new THREE.Group();
  cable.position.set(x + 0.2, H, -(s - 0.25));
  kit.mesh(kit.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.95, 6).translate(0, -0.475, 0)), kit.mat('#1c1c1c'), cable);
  kit.box(0.02, 0.04, 0.02, kit.mat('#b06a2a'), cable, 0, -0.96, 0); // bare end
  group.add(cable);
  const face = kit.mat('#e4e4e1');
  const edge = kit.mat('#a9a9a5');
  const under = kit.mat('#c9c9c4');
  const panelMats = [edge, edge, face, under, edge, edge];
  for (const [w, d, px, pz, yaw, tilt] of [
    [0.46, 0.52, x - 0.28, s + 0.05, 0.35, 0],
    [0.32, 0.36, x + 0.12, s + 0.42, -0.5, 0.1],
    [0.18, 0.2, x - 0.02, s - 0.3, 1.1, 0],
  ]) {
    const piece = kit.mesh(kit.geo(new THREE.BoxGeometry(w, 0.018, d)), panelMats, group, px, 0.009 + tilt * 0.12, -pz);
    piece.rotation.set(0, yaw, tilt);
  }
  const crumb = kit.geo(new THREE.BoxGeometry(0.04, 0.015, 0.03));
  for (const [cx, cz] of [
    [0.25, 0.1],
    [-0.45, -0.2],
    [0.05, 0.75],
    [-0.15, -0.55],
  ]) {
    kit.mesh(crumb, face, group, x + cx, 0.008, -(s + cz)).rotation.y = cx * 7;
  }
  let t = 0;
  return {
    group,
    update(dt) {
      t += dt;
      cable.rotation.x = 0.05 * Math.sin(t * 0.9);
      cable.rotation.z = 0.04 * Math.sin(t * 0.6 + 1);
    },
    dispose: kit.dispose,
  };
}

// --- darkStretch: shade over a stretch of corridor `len` long, centred at `s`, so it
// reads as dark (or, given a colour, tinted: redLights). The wall pieces stand clear of
// door handles; only cameras stand out.
export function darkShade(s, len, opacity = 0.62, color = '#000000') {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.z = -s;
  const mat = kit.mat(color, { transparent: true, opacity, depthWrite: false });
  kit.mesh(kit.geo(new THREE.PlaneGeometry(W, len).rotateX(-Math.PI / 2)), mat, group, 0, 0.005, 0);
  kit.mesh(kit.geo(new THREE.PlaneGeometry(W, len).rotateX(Math.PI / 2)), mat, group, 0, H - 0.06, 0);
  kit.mesh(kit.geo(new THREE.PlaneGeometry(len, H).rotateY(Math.PI / 2)), mat, group, -W / 2 + 0.13, H / 2, 0);
  kit.mesh(kit.geo(new THREE.PlaneGeometry(len, H).rotateY(-Math.PI / 2)), mat, group, W / 2 - 0.13, H / 2, 0);
  return { group, dispose: kit.dispose };
}

// --- tinyDoor's deadbolt and slot, which the corridor's doors have as separate pieces.
// In a door's own frame (+x out of the wall, +z toward the start of the loop).
export function doorHardware(parent) {
  const kit = makeKit();
  const steel = kit.mat('#dfe2e4');
  kit.box(0.035, 0.07, 0.13, steel, parent, 0.082, 1.2, 0.34);
  kit.box(0.02, 0.025, 0.09, steel, parent, 0.075, 1.2, 0.45);
  kit.box(0.012, 0.085, 0.36, kit.mat('#7b8084'), parent, 0.068, 1.56, 0);
  kit.box(0.014, 0.04, 0.31, kit.mat('#0d0e10'), parent, 0.07, 1.56, 0);
  return { dispose: kit.dispose };
}

// --- hangingCamera: the camera's head off its mount, hanging on its cable at eye height
// and swinging slowly, with a red light on. Built in the camera group's own frame, from a
// copy of its head (which shares the corridor's geometry and materials).
export function hangingCamera(head, len = 1.03) {
  const kit = makeKit();
  const pivot = new THREE.Group();
  pivot.position.y = -0.06; // the bottom of the mount
  const OFF_WALL = 0.1; // its own +x is toward the wall: the camera hangs this far off it
  const cableLen = Math.hypot(len, OFF_WALL);
  const cable = kit.mesh(kit.geo(new THREE.CylinderGeometry(0.007, 0.007, cableLen, 6).translate(0, -cableLen / 2, 0)), kit.mat('#1a1b1c'), pivot);
  cable.rotation.z = -Math.atan2(OFF_WALL, len); // slanting from the mount out to the camera
  const cam = head.clone();
  cam.position.set(-OFF_WALL, -len - 0.05, 0);
  cam.rotation.set(0.55, -0.9, 0.2); // dangling, pointing down the corridor and at the floor
  cam.visible = true;
  pivot.add(cam);
  const red = kit.mesh(kit.geo(new THREE.SphereGeometry(0.02, 10, 8)), kit.mat('#ff1a1a'), cam, 0.035, 0.04, 0.09);
  let t = 0;
  return {
    pivot,
    update(dt) {
      t += dt;
      pivot.rotation.x = 0.28 * Math.sin(t * 1.25);
      pivot.rotation.z = 0.04 * Math.sin(t * 0.8 + 0.5);
      red.visible = t % 1.2 < 0.8;
    },
    dispose: kit.dispose,
  };
}

// --- openDoor: the black behind a door that stands open, in the door's own frame.
export function doorVoid(parent) {
  const kit = makeKit();
  const mesh = kit.box(0.006, 2.05, 0.92, kit.mat('#000000'), parent, 0.033, 1.025, 0);
  return { mesh, dispose: kit.dispose };
}

// --- blueDoor: bright blue materials for a door leaf, keeping its pressed panels.
export function blueLeafMaterials(faceMap) {
  const kit = makeKit();
  const face = kit.mat('#ffffff', { map: faceMap || null });
  // The panel texture is mid grey, so the tint is pushed past 1 to come out bright blue.
  if (faceMap) face.color.setRGB(0.1, 0.85, 3.4);
  else face.color.set('#2f86ff');
  const edge = kit.mat('#1d55c4');
  return { mats: [face, edge, edge, edge, edge, edge], dispose: kit.dispose };
}
