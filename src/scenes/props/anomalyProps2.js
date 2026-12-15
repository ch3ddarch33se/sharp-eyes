import * as THREE from 'three';
import { CORRIDOR } from './corridor.js';
import { makePerson } from './people.js';
import { makeKit, makeCanvas, canvasTexture, seededRandom, blobGeometry, onFloor } from './anomalyProps.js';

// More things an anomaly can add to the hallway: the second batch, after students found
// a light, a crooked frame and a hair too dull. Same rules as ./anomalyProps.js: built in
// the loop's own frame (x to the walker's right, z = -s), each builder returns
// { group, update?, dispose }, unlit, and seen plainly from ten metres away.
// Things that move many copies at once (eyes, cameras) are instanced: a few draw calls,
// and nothing is allocated while they move.

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const { W, H } = CORRIDOR;
const EYE_Y = 1.6; // where the player's eyes are, for things that look back
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const Z_AXIS = new THREE.Vector3(0, 0, 1);

// A group flat against a wall: what is built in it facing +z faces into the corridor,
// its +y is up and its +x runs along the wall (toward the far end on the left wall,
// toward the start on the right). `off` is how far out of the wall it stands.
function onWall(side, s, y, off = 0.004) {
  const g = new THREE.Group();
  g.position.set(side * (W / 2 - off), y, -s);
  g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  return g;
}
// How far along the wall's own +x the point at loop-local `ps` is from `s`.
const alongWall = (side, s, ps) => (side < 0 ? ps - s : s - ps);

// Flat things on a wall draw over it without flickering.
const decal = (extra = {}) => ({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, ...extra });

function instanced(kit, geo, mat, count, parent) {
  const m = new THREE.InstancedMesh(kit.geo(geo), mat, count);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  kit.geo(m); // InstancedMesh has its own dispose()
  parent.add(m);
  return m;
}

// Turns `cur` a little toward the player from `from`, keeping within `maxAngle` of the
// way it faces (`normal`), as a real eye or camera on a wall could. No allocations.
const _d = new THREE.Vector3();
const _t = new THREE.Vector3();
function aimToward(cur, from, normal, player, maxAngle, rate) {
  if (player) _d.set(player.x - from.x, EYE_Y - from.y, -player.s - from.z);
  else _d.copy(normal);
  if (_d.lengthSq() < 1e-8) _d.copy(normal);
  _d.normalize();
  const dot = _d.dot(normal);
  const cosMax = Math.cos(maxAngle);
  if (dot < cosMax) {
    _t.copy(_d).addScaledVector(normal, -dot);
    if (_t.lengthSq() < 1e-8) _d.copy(normal);
    else _d.copy(normal).multiplyScalar(cosMax).addScaledVector(_t.normalize(), Math.sin(maxAngle));
  }
  cur.lerp(_d, rate).normalize();
}

// --- fingers: long, pale, round the free edge of a door open a crack, at shoulder height.
// Built in the open leaf's pivot frame (anomalyFx.js openLeaf): the leaf's corridor face is
// at x = 0, its free edge at z = `edge`. setOut(k): 1 holding on, 0 gone back inside.
export function fingers(edge, y = 1.45) {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.set(0, y, edge);
  const skin = kit.mat('#ece6dc');
  const knuckle = kit.mat('#d4c8bb');
  const hand = new THREE.Group(); // scaled toward the edge to pull the fingers back in
  group.add(hand);
  // Four fingers lying on the face, pointing back from the edge (toward -z), and the
  // bend of each round the edge.
  const long = kit.geo(new THREE.CapsuleGeometry(0.013, 0.2, 3, 8).rotateX(Math.PI / 2));
  const bend = kit.geo(new THREE.BoxGeometry(0.075, 0.024, 0.026));
  for (const [dy, len] of [
    [0.06, 0.95],
    [0.02, 1.08],
    [-0.02, 1.02],
    [-0.058, 0.8],
  ]) {
    const f = kit.mesh(long, skin, hand, 0.016, dy, -0.115 * len);
    f.scale.set(1, 1, len);
    kit.mesh(bend, knuckle, hand, -0.022, dy, 0.012);
  }
  let out = 1;
  return {
    group,
    setOut(k) {
      out = clamp(k, 0, 1);
      hand.scale.z = Math.max(0.001, out);
      group.visible = out > 0.02;
    },
    get out() {
      return out;
    },
    dispose: kit.dispose,
  };
}

// --- posterMissing: where a poster was. A clean pale patch with a grimy outline, four
// screw holes and the torn corners still under their screws. On `side`, centred at `s`.
export function posterPatch(side, s) {
  const kit = makeKit();
  const group = onWall(side, s, 1.55);
  const grime = kit.mat('#6d685d', decal());
  const bar = (w, h, x, y) => kit.mesh(kit.geo(new THREE.PlaneGeometry(w, h)), grime, group, x, y, 0);
  bar(0.66, 0.04, 0, 0.42);
  bar(0.66, 0.04, 0, -0.42);
  bar(0.04, 0.8, -0.31, 0);
  bar(0.04, 0.8, 0.31, 0);
  kit.mesh(kit.geo(new THREE.PlaneGeometry(0.58, 0.8)), kit.mat('#fbfaf5', decal()), group, 0, 0, 0.001);
  // Torn corners: a triangle of the poster left under each screw, its torn edge dark.
  const paper = kit.mat('#e4d8b8', decal({ side: THREE.DoubleSide }));
  const torn = kit.mat('#3a332a', decal({ side: THREE.DoubleSide }));
  const hole = kit.mat('#0b0b0b', decal());
  const tri = (size) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(size, 0);
    shape.lineTo(size * 0.35, -size * 0.25);
    shape.lineTo(0, -size);
    shape.closePath();
    return kit.geo(new THREE.ShapeGeometry(shape));
  };
  const big = tri(0.15);
  const edge = tri(0.165);
  const dot = kit.geo(new THREE.CircleGeometry(0.014, 12));
  for (const [cx, cy] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const x = cx * 0.27;
    const y = cy * 0.37;
    const back = kit.mesh(edge, torn, group, cx * 0.3, cy * 0.4, 0.002);
    back.scale.set(-cx, cy, 1);
    const front = kit.mesh(big, paper, group, cx * 0.3, cy * 0.4, 0.003);
    front.scale.set(-cx, cy, 1);
    kit.mesh(dot, hole, group, x, y, 0.004);
  }
  return { group, dispose: kit.dispose };
}

// --- posterEyes: the poster's face is a pair of big eyes now, following the player and
// blinking together. Over the poster's picture (which anomalyFx.js hides), in its frame.
export function posterEyes(side, s) {
  const kit = makeKit();
  const group = onWall(side, s, 1.55, 0.033);
  const cream = kit.mat('#ece2c4');
  kit.mesh(kit.geo(new THREE.PlaneGeometry(0.52, 0.715)), cream, group);
  const white = kit.mat('#fbf8f0');
  const iris = kit.mat('#0a0a0a');
  const glint = kit.mat('#ffffff');
  const brow = kit.mat('#2c2723');
  const eyeGeo = kit.geo(new THREE.CircleGeometry(0.118, 32));
  const irisGeo = kit.geo(new THREE.CircleGeometry(0.068, 28));
  const glintGeo = kit.geo(new THREE.CircleGeometry(0.016, 12));
  // A lid hangs from the top of the eye and is drawn down over it to blink.
  const lidGeo = kit.geo(new THREE.PlaneGeometry(0.25, 0.25).translate(0, -0.125, 0));
  const EYE_UP = 0.05;
  const irises = [];
  const lids = [];
  for (const ex of [-0.13, 0.13]) {
    kit.mesh(eyeGeo, white, group, ex, EYE_UP, 0.002);
    const ir = kit.mesh(irisGeo, iris, group, ex, EYE_UP, 0.004);
    kit.mesh(glintGeo, glint, ir, 0.024, 0.026, 0.002);
    irises.push({ mesh: ir, x: ex });
    const lid = kit.mesh(lidGeo, cream, group, ex, EYE_UP + 0.125, 0.008);
    lid.scale.y = 0.001;
    lids.push(lid);
    const b = kit.box(0.17, 0.022, 0.004, brow, group, ex, EYE_UP + 0.175, 0.006);
    b.rotation.z = ex < 0 ? -0.12 : 0.12;
  }
  const rnd = seededRandom(5);
  let t = 0;
  let nextBlink = 1.5;
  const BLINK = 0.2;
  return {
    group,
    update(dt, player) {
      t += dt;
      if (t > nextBlink + BLINK) nextBlink = t + 2 + rnd() * 2.5;
      const k = t > nextBlink ? Math.sin((Math.PI * (t - nextBlink)) / BLINK) : 0;
      for (const lid of lids) lid.scale.y = Math.max(0.001, k);
      if (!player) return;
      const along = alongWall(side, s, player.s);
      const across = Math.max(0.2, Math.abs(side * (W / 2) - player.x));
      const dist = Math.hypot(along, across);
      for (const ir of irises) {
        ir.mesh.position.x = ir.x + (0.045 * along) / dist;
        ir.mesh.position.y = EYE_UP + clamp((0.04 * (EYE_Y - 1.55 - EYE_UP)) / dist, -0.03, 0.03);
      }
    },
    dispose: kit.dispose,
  };
}

// --- moreLights: a dozen extra ceiling lights crowded over two modules, at odd angles,
// some hanging by one end. Every one's lowest point stays above 2.05 m, clear of heads.
// `s` is the middle; they spread `spread` metres either way.
export function crowdedLightsLayout(s, spread = 3) {
  const rnd = seededRandom(7);
  const out = [];
  const LEN = 1.2;
  for (let i = 0; i < 12; i++) {
    const hanging = i % 3 === 1;
    const ps = s - spread + (2 * spread * i) / 11 + (rnd() - 0.5) * 0.3;
    if (hanging) {
      const yaw = (rnd() - 0.5) * 1.0;
      const tilt = 0.38 + rnd() * 0.17; // 22 to 32 degrees
      const x = (rnd() - 0.5) * 1.1;
      out.push({ hanging, x, s: ps, yaw, tilt, len: LEN });
    } else {
      const yaw = (rnd() - 0.5) * 2.6;
      const reach = (LEN / 2) * Math.abs(Math.sin(yaw)) + 0.16 * Math.abs(Math.cos(yaw));
      const x = (rnd() * 2 - 1) * (W / 2 - reach - 0.06);
      out.push({ hanging, x, s: ps, yaw, tilt: 0, len: LEN });
    }
  }
  return out;
}

export function crowdedLights(s, spread = 3) {
  const kit = makeKit();
  const group = new THREE.Group();
  const list = crowdedLightsLayout(s, spread);
  const housing = instanced(kit, new THREE.BoxGeometry(0.3, 0.05, 1.2), kit.mat('#a4a7aa'), list.length, group);
  const tube = instanced(kit, new THREE.BoxGeometry(0.24, 0.02, 1.1), kit.mat('#ffffff'), list.length, group);
  const holder = new THREE.Object3D();
  holder.rotation.order = 'YXZ';
  const centre = new THREE.Matrix4().makeTranslation(0, 0, 0.6);
  const under = new THREE.Matrix4().makeTranslation(0, -0.03, 0);
  const m = new THREE.Matrix4();
  list.forEach((f, i) => {
    if (f.hanging) {
      // Turned about its far end, which is still fixed to the ceiling; the near end drops.
      holder.position.set(f.x, H - 0.03, -f.s);
      holder.rotation.set(f.tilt, f.yaw, 0);
      holder.updateMatrix();
      m.copy(holder.matrix).multiply(centre);
    } else {
      holder.position.set(f.x, H - 0.055, -f.s);
      holder.rotation.set(0, f.yaw, 0);
      holder.updateMatrix();
      m.copy(holder.matrix);
    }
    housing.setMatrixAt(i, m);
    tube.setMatrixAt(i, m.multiply(under));
  });
  return { group, dispose: kit.dispose };
}

// --- floorPattern: the floor over `len` metres is a black and white checkerboard.
export function checkerFloor(s, len = 7) {
  const kit = makeKit();
  const group = new THREE.Group();
  const N = 16; // two squares of 8 texels each way
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const v = (x < 8) === (y < 8) ? 242 : 22;
      data.set([v, v, v, 255], (y * N + x) * 4);
    }
  }
  const tex = patternTexture(kit, data, N, W / 1.0, len / 1.0); // squares of 0.5 m
  kit.mesh(kit.geo(new THREE.PlaneGeometry(W, len).rotateX(-Math.PI / 2)), kit.mat('#ffffff', onFloor(0, { map: tex })), group, 0, 0.004, -s);
  return { group, dispose: kit.dispose };
}

function patternTexture(kit, data, n, repeatU, repeatV) {
  const tex = kit.tex(new THREE.DataTexture(data, n, n));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatU, repeatV);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// --- wallPattern: the wall tiles over `len` metres of one side laid in a dark green
// herringbone. Doors and posters stand out of the wall, so they stay in front of it.
// The herringbone of 2 x 1 bricks on a grid of cells: (x - y) mod 4 says which brick a
// cell belongs to, and the pattern repeats every four cells each way.
export function herringboneBrick(x, y) {
  const d = (((x - y) % 4) + 4) % 4;
  if (d === 0) return `h${x},${y}`;
  if (d === 1) return `h${x - 1},${y}`;
  if (d === 2) return `v${x},${y}`;
  return `v${x},${y + 1}`;
}

export function herringboneWall(side, s, len = 5) {
  const kit = makeKit();
  const CELL = 8;
  const N = CELL * 4;
  const data = new Uint8Array(N * N * 4);
  const greens = [
    [28, 74, 50],
    [34, 84, 58],
    [24, 66, 44],
    [31, 79, 55],
  ];
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const cx = Math.floor(px / CELL);
      const cy = Math.floor(py / CELL);
      const brick = herringboneBrick(cx, cy);
      // Grout where this cell meets a cell of another brick.
      const grout =
        (px % CELL === 0 && herringboneBrick(cx - 1, cy) !== brick) || (py % CELL === 0 && herringboneBrick(cx, cy - 1) !== brick);
      const hash = [...brick].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
      const c = grout ? [196, 206, 196] : greens[hash % greens.length];
      data.set([c[0], c[1], c[2], 255], (py * N + px) * 4);
    }
  }
  const TILE = 0.6; // metres per repeat: bricks of 30 by 15 cm
  const tall = H - 0.04;
  const tex = patternTexture(kit, data, N, len / TILE, tall / TILE);
  const group = onWall(side, s, 0.02 + tall / 2, 0.003);
  kit.mesh(kit.geo(new THREE.PlaneGeometry(len, tall)), kit.mat('#ffffff', decal({ map: tex })), group);
  return { group, dispose: kit.dispose };
}

// --- bloodDrip: blood running down the wall from the ceiling in streaks, drops swelling
// at the ends and falling into a small pool at the foot of the wall. On `side`, at `s`.
const STREAKS = [
  // along, width, where it ends (y)
  [-0.42, 0.05, 1.95],
  [-0.25, 0.04, 1.25],
  [-0.1, 0.07, 0.02],
  [0.05, 0.035, 1.6],
  [0.18, 0.06, 0.9],
  [0.33, 0.045, 0.02],
  [0.45, 0.03, 2.15],
];
const DRIPPING = [1, 3, 4]; // the streaks that end in a drop
export function bloodDrip(side, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  const wall = onWall(side, s, 0, 0.004);
  group.add(wall);
  const dark = kit.mat('#4e0507', decal());
  const red = kit.mat('#6d0a0d', decal());
  const top = H - 0.01;
  const strip = kit.geo(new THREE.PlaneGeometry(1, 1));
  const round = kit.geo(new THREE.CircleGeometry(1, 16));
  STREAKS.forEach(([along, w, end], i) => {
    const len = top - end;
    const m = kit.mesh(strip, i % 2 ? red : dark, wall, along, end + len / 2, 0);
    m.scale.set(w, len, 1);
    if (end > 0.1) kit.mesh(round, i % 2 ? red : dark, wall, along, end, 0.001).scale.set(w * 0.75, w * 0.95, 1);
  });
  // Where it comes from: a soaked band under the ceiling, and a stain on the ceiling.
  kit.mesh(strip, dark, wall, 0, H - 0.08, 0.0005).scale.set(1.05, 0.14, 1);
  const stain = kit.mesh(kit.geo(blobGeometry(0.3, 0.55, 1.3).rotateX(Math.PI)), kit.mat('#5a0709', onFloor(0)), group, side * (W / 2 - 0.42), H - 0.003, -s);
  stain.rotation.y = 0.1;
  // The small pool at the foot of the wall, under the drops.
  kit.mesh(kit.geo(blobGeometry(0.2, 0.42, 0.4)), kit.mat('#4a0608', onFloor(0)), group, side * (W / 2 - 0.27), 0.003, -s);
  kit.mesh(kit.geo(blobGeometry(0.13, 0.3, 1.9)), kit.mat('#6a0b0e', onFloor(1)), group, side * (W / 2 - 0.26), 0.0035, -s);
  // The drops. Each swells at the end of its streak, lets go, falls and is gone.
  const dropGeo = kit.geo(new THREE.SphereGeometry(0.022, 10, 8));
  const dropMat = kit.mat('#5e080b');
  const drops = DRIPPING.map((n, i) => {
    const [along, , end] = STREAKS[n];
    const mesh = kit.mesh(dropGeo, dropMat, wall, along, end, 0.024);
    return { mesh, end, period: 2.3 + i * 0.6, t: i * 0.9 };
  });
  const SWELL = 0.7; // of each period
  return {
    group,
    update(dt) {
      for (const d of drops) {
        d.t = (d.t + dt) % d.period;
        const u = d.t / d.period;
        if (u < SWELL) {
          const k = 0.35 + 0.65 * (u / SWELL);
          d.mesh.visible = true;
          d.mesh.scale.set(k, k * 1.2, k);
          d.mesh.position.y = d.end - 0.02 * k;
        } else {
          const tf = (u - SWELL) * d.period;
          const y = d.end - 0.02 - 4.9 * tf * tf;
          d.mesh.visible = y > 0.03;
          d.mesh.position.y = Math.max(0.03, y);
          d.mesh.scale.set(0.8, 1.4, 0.8);
        }
      }
    },
    dispose: kit.dispose,
  };
}

// --- eyes: two dozen glossy black eyes of different sizes on the left wall and up onto
// the ceiling, every one turning to follow the player, blinking in ones and twos.
// Where they are is pure numbers, so a test can check they keep inside the corridor.
export function wallEyesLayout(s, spread = 1.1) {
  const rnd = seededRandom(41);
  const eyes = [];
  const fits = (e) => eyes.every((o) => o.onWall !== e.onWall || Math.hypot(o.a - e.a, o.b - e.b) > o.r + e.r + 0.05);
  for (let tries = 0; tries < 2000 && eyes.length < 24; tries++) {
    const onWallNow = eyes.filter((e) => e.onWall).length < 16;
    const r = 0.05 + rnd() * 0.08;
    const along = s - spread + r + rnd() * (2 * spread - 2 * r);
    // On the wall: a = s, b = height. On the ceiling: a = s, b = x (kept off the wall,
    // where the corner camera may be, and off the middle, where the lights are).
    const e = onWallNow
      ? { onWall: true, a: along, b: 0.75 + rnd() * (2.45 - r - 0.75), r }
      : { onWall: false, a: along, b: -1.05 + rnd() * (0.65 - r), r };
    if (fits(e)) eyes.push(e);
  }
  return eyes.map((e) =>
    e.onWall
      ? { centre: new THREE.Vector3(-W / 2, e.b, -e.a), normal: new THREE.Vector3(1, 0, 0), r: e.r, s: e.a }
      : { centre: new THREE.Vector3(e.b, H, -e.a), normal: new THREE.Vector3(0, -1, 0), r: e.r, s: e.a },
  );
}

export function wallEyes(s) {
  const kit = makeKit();
  const group = new THREE.Group();
  const eyes = wallEyesLayout(s);
  const n = eyes.length;
  const half = kit.geo(new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2)); // bulges toward +z
  const disc = kit.geo(new THREE.CircleGeometry(1, 24));
  const socket = instanced(kit, disc, kit.mat('#3a2323', decal()), n, group);
  const white = instanced(kit, half, kit.mat('#ece7df'), n, group);
  const iris = instanced(kit, disc, kit.mat('#050505'), n, group);
  const glint = instanced(kit, disc, kit.mat('#ffffff'), n, group);
  const lid = instanced(kit, half, kit.mat('#c9ada0'), n, group);
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const looks = eyes.map((e) => e.normal.clone());
  const blink = new Float32Array(n); // seconds of blink left, per eye
  for (let i = 0; i < n; i++) {
    const e = eyes[i];
    q.setFromUnitVectors(Z_AXIS, e.normal);
    p.copy(e.centre).addScaledVector(e.normal, 0.002);
    socket.setMatrixAt(i, m.compose(p, q, sc.set(e.r * 1.3, e.r * 1.3, 1)));
    white.setMatrixAt(i, m.compose(e.centre, q, sc.set(e.r, e.r, e.r)));
  }
  const rnd = seededRandom(9);
  let nextBlink = 0.8;
  const BLINK = 0.18;
  function place(dt, player) {
    nextBlink -= dt;
    if (nextBlink <= 0) {
      // One eye, or two, at a time.
      const count = rnd() < 0.4 ? 2 : 1;
      for (let c = 0; c < count; c++) blink[Math.floor(rnd() * n)] = BLINK;
      nextBlink = 0.35 + rnd() * 1.1;
    }
    for (let i = 0; i < n; i++) {
      const e = eyes[i];
      const look = looks[i];
      aimToward(look, e.centre, e.normal, player, 0.78, Math.min(1, dt * 5));
      q.setFromUnitVectors(Z_AXIS, look);
      p.copy(e.centre).addScaledVector(look, e.r * 1.03);
      iris.setMatrixAt(i, m.compose(p, q, sc.set(e.r * 0.62, e.r * 0.62, 1)));
      p.copy(e.centre).addScaledVector(look, e.r * 1.06);
      _t.set(e.r * 0.22, e.r * 0.24, 0).applyQuaternion(q);
      glint.setMatrixAt(i, m.compose(p.add(_t), q, sc.set(e.r * 0.13, e.r * 0.13, 1)));
      blink[i] = Math.max(0, blink[i] - dt);
      const k = blink[i] > 0 ? 1.08 * e.r : 0.0001;
      q.setFromUnitVectors(Z_AXIS, e.normal);
      lid.setMatrixAt(i, m.compose(e.centre, q, sc.set(k, k, k)));
    }
    iris.instanceMatrix.needsUpdate = true;
    glint.instanceMatrix.needsUpdate = true;
    lid.instanceMatrix.needsUpdate = true;
  }
  place(0, null);
  socket.instanceMatrix.needsUpdate = true;
  white.instanceMatrix.needsUpdate = true;
  return { group, update: place, dispose: kit.dispose };
}

// --- cameras: nine security cameras in a bunch high on one wall, every one turned to the
// player, their red lights blinking together.
export function cameraBunchLayout(side, s) {
  const out = [];
  for (let i = 0; i < 9; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const jitter = ((i * 37) % 10) / 100 - 0.05;
    out.push({ s: s - 0.75 + col * 0.75 + jitter, y: 1.95 + row * 0.3 + jitter, x: side * (W / 2 - 0.2) });
  }
  return out;
}

export function cameraBunch(side, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  const list = cameraBunchLayout(side, s);
  const n = list.length;
  const dark = kit.mat('#2e3134');
  const arm = instanced(kit, new THREE.BoxGeometry(0.2, 0.04, 0.04), dark, n, group);
  const body = instanced(kit, new THREE.BoxGeometry(0.11, 0.1, 0.22), kit.mat('#d9dcdf'), n, group);
  const lens = instanced(kit, new THREE.CylinderGeometry(0.04, 0.04, 0.05, 14).rotateX(Math.PI / 2), kit.mat('#101214'), n, group);
  const led = instanced(kit, new THREE.SphereGeometry(0.014, 8, 6), kit.mat('#ff1a1a'), n, group);
  const normal = new THREE.Vector3(-side, 0, 0);
  const heads = list.map((c) => new THREE.Vector3(c.x, c.y, -c.s));
  const looks = list.map(() => normal.clone());
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const m = new THREE.Matrix4();
  list.forEach((c, i) => {
    arm.setMatrixAt(i, m.makeTranslation(side * (W / 2 - 0.1), c.y, -c.s));
  });
  arm.instanceMatrix.needsUpdate = true;
  let t = 0;
  function aim(dt, player) {
    t += dt;
    const on = t % 1.4 < 0.9 ? 1 : 0.0001;
    for (let i = 0; i < n; i++) {
      aimToward(looks[i], heads[i], normal, player, 1.35, Math.min(1, dt * 3));
      q.setFromUnitVectors(Z_AXIS, looks[i]);
      body.setMatrixAt(i, m.compose(heads[i], q, one));
      p.set(0, 0, 0.125).applyQuaternion(q).add(heads[i]);
      lens.setMatrixAt(i, m.compose(p, q, one));
      p.set(0.035, 0.035, 0.112).applyQuaternion(q).add(heads[i]);
      led.setMatrixAt(i, m.compose(p, q, _t.set(on, on, on)));
    }
    body.instanceMatrix.needsUpdate = true;
    lens.instanceMatrix.needsUpdate = true;
    led.instanceMatrix.needsUpdate = true;
  }
  aim(0, null);
  return { group, update: aim, dispose: kit.dispose };
}

// --- handprints: dark red handprints dragged along the wall at two heights, each with
// the smear it left behind it.
const PRINTS = [
  // along, height, tilt
  [-0.75, 1.02, 0.08],
  [-0.15, 1.08, -0.05],
  [0.45, 0.98, 0.12],
  [-0.45, 1.5, -0.1],
  [0.15, 1.46, 0.04],
  [0.75, 1.55, -0.06],
];
export function handprints(side, s) {
  const kit = makeKit();
  const [c, g] = makeCanvas(256, 128);
  g.fillStyle = 'rgba(92,8,10,0.92)';
  const oval = (x, y, rx, ry, rot = 0) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  };
  // The hand, fingers toward the right of the canvas.
  oval(176, 66, 30, 26); // palm
  oval(222, 40, 22, 7, -0.25);
  oval(229, 58, 25, 7, -0.05);
  oval(226, 76, 23, 7, 0.08);
  oval(214, 93, 18, 6.5, 0.25);
  oval(170, 100, 17, 7, 1.0); // thumb
  // The smear: streaks dragged back from the palm and the fingers, fading out.
  const fade = g.createLinearGradient(20, 0, 160, 0);
  fade.addColorStop(0, 'rgba(92,8,10,0)');
  fade.addColorStop(1, 'rgba(92,8,10,0.75)');
  g.fillStyle = fade;
  for (const [y, h] of [
    [38, 9],
    [54, 12],
    [70, 14],
    [87, 10],
  ]) {
    g.fillRect(24, y, 150, h);
  }
  const mat = kit.mat('#ffffff', decal({ map: canvasTexture(kit, c), transparent: true, depthWrite: false }));
  const plane = kit.geo(new THREE.PlaneGeometry(0.56, 0.28));
  const group = onWall(side, s, 0, 0.004);
  for (const [along, y, tilt] of PRINTS) {
    const m = kit.mesh(plane, mat, group, along, y, 0);
    m.rotation.z = tilt;
  }
  return { group, dispose: kit.dispose };
}

// --- floorHole: a ragged black hole in the floor, about 1.1 m across, with broken tile
// round its edge. Nothing at the bottom.
export function floorHole(x, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.set(x, 0, -s);
  kit.mesh(kit.geo(blobGeometry(0.58, 0.6, 2.4)), kit.mat('#4a4540', onFloor(0)), group, 0, 0.003, 0);
  kit.mesh(kit.geo(blobGeometry(0.52, 0.55, 2.4)), kit.mat('#120f0d', onFloor(1)), group, 0, 0.0035, 0);
  kit.mesh(kit.geo(blobGeometry(0.46, 0.5, 2.4)), kit.mat('#000000', onFloor(2)), group, 0, 0.004, 0);
  // Broken bits of tile at the edge, and cracks running out from it.
  const tile = kit.mat('#d9cfc9');
  const crack = kit.mat('#2a2522', onFloor(0));
  const bit = kit.geo(new THREE.BoxGeometry(0.09, 0.012, 0.06));
  const line = kit.geo(new THREE.PlaneGeometry(0.012, 1).rotateX(-Math.PI / 2));
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3;
    const r = 0.6 + (i % 3) * 0.04;
    const b = kit.mesh(bit, tile, group, Math.cos(a) * r * 0.9, 0.006, Math.sin(a) * r);
    b.rotation.y = a * 2;
    const len = 0.1 + (i % 3) * 0.04;
    const cr = kit.mesh(line, crack, group, Math.cos(a) * (0.58 + len / 2) * 0.92, 0.0032, Math.sin(a) * (0.6 + len / 2));
    cr.scale.z = len;
    cr.rotation.y = -a + Math.PI / 2;
  }
  return { group, dispose: kit.dispose };
}

// --- facingWall: people in grey shoulder to shoulder, faces to the left wall, perfectly
// still. Once the player has gone past, or comes within `notice` metres, their heads turn
// together to look. `spots` are their { x, s }.
export function facingWall(spots, notice = 1.5) {
  const group = new THREE.Group();
  const BODY = Math.PI / 2; // facing -x, the left wall
  const heights = [1.76, 1.82, 1.71];
  const people = spots.map((p, i) => {
    const person = makePerson({ height: heights[i % 3], coat: '#7c7f82', pants: '#45474a', hair: '#4a433d', longCoat: true, band: false, castShadow: false });
    person.group.position.set(p.x, 0, -p.s);
    person.group.rotation.y = BODY;
    person.setWalk(0, 0);
    person.setHeadPitch(0.08);
    group.add(person.group);
    return person;
  });
  const mid = spots[Math.floor(spots.length / 2)];
  const last = spots.reduce((m, p) => Math.max(m, p.s), -Infinity);
  let noticed = false;
  let yaw = 0;
  return {
    group,
    update(dt, player) {
      if (!player) return;
      if (!noticed) {
        noticed = player.s > last + 0.4;
        for (const p of spots) if (Math.hypot(player.x - p.x, player.s - p.s) < notice) noticed = true;
        if (!noticed) return;
      }
      const dx = player.x - mid.x;
      const dz = -player.s + mid.s;
      const want = clamp(wrapAngle(Math.atan2(-dx, -dz) - BODY), -1.3, 1.3);
      yaw += clamp(want - yaw, -0.9 * dt, 0.9 * dt);
      for (const person of people) person.setHeadYaw(yaw);
    },
    dispose() {
      people.forEach((p) => p.dispose()); // their materials; people share geometry for the page's lifetime
    },
  };
}

// --- caution: a yellow A-frame sign standing on the floor, warning about nothing.
// `lines` are its words, from src/data/anomalies.js.
export function cautionSign(x, s, lines) {
  const kit = makeKit();
  const group = new THREE.Group();
  group.position.set(x, 0, -s);
  const [c, g] = makeCanvas(256, 384);
  g.fillStyle = '#f2c318';
  g.fillRect(0, 0, 256, 384);
  g.strokeStyle = '#141414';
  g.lineWidth = 14;
  g.strokeRect(10, 10, 236, 364);
  // A warning triangle with an exclamation mark.
  g.beginPath();
  g.moveTo(128, 46);
  g.lineTo(196, 164);
  g.lineTo(60, 164);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 12;
  g.stroke();
  g.fillStyle = '#141414';
  g.fillRect(121, 86, 14, 46);
  g.fillRect(121, 140, 14, 14);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  (lines || []).forEach((text, i) => {
    g.font = i === 0 ? `900 52px ${FONT}` : `700 32px ${FONT}`;
    g.fillText(String(text), 128, 232 + i * 64, 220);
  });
  const face = kit.mat('#ffffff', { map: canvasTexture(kit, c) });
  const edge = kit.mat('#c79d10');
  const BOARD_H = 0.82;
  const LEAN = 0.2; // radians each board leans out from the top hinge
  const board = kit.geo(new THREE.BoxGeometry(0.52, BOARD_H, 0.02).translate(0, -BOARD_H / 2, 0));
  const topY = BOARD_H * Math.cos(LEAN) + 0.005;
  for (const dir of [1, -1]) {
    // dir 1 faces the start of the loop (the way the player comes); -1 the far end.
    const b = kit.mesh(board, [edge, edge, edge, edge, dir > 0 ? face : edge, dir > 0 ? edge : face], group, 0, topY, 0);
    b.rotation.x = -dir * LEAN; // its foot out toward the side it faces
  }
  kit.box(0.54, 0.04, 0.05, kit.mat('#141414'), group, 0, topY + 0.01, 0); // the hinge
  return { group, dispose: kit.dispose };
}
