import * as THREE from 'three';
import {
  floorTexture,
  wallTexture,
  ceilingTexture,
  doorTexture,
  posterTexture,
  exitSignCanvas,
  drawExitSign,
} from '../../engine/textures.js';
import { POSTER_PARTS } from '../../data/canon.js';

// The corridor: one pattern of 7 modules (3.6 m each) repeated without end, running off
// into the dark both ways. "s" is the distance along it; in world space it runs along -Z,
// so z = -s. The loop the player walks is always the repeat at s = 0..L.
//
// The pattern is the same walked in either direction (turn it half a turn about the start
// of a repeat and it lands on itself). That is what lets a loop begin facing either way
// and still be "the same hallway": see src/game/loopSpace.js.
//
//   walls    each module has a door or a poster on each wall (PATTERN below)
//   lights   ceiling, one per module
//   cameras  ceiling corners at the module boundaries, never at the seam
//   signs    the yellow EXIT sign, a few metres either side of every seam, so there is
//            always one just ahead when a loop begins, whichever way it is walked

export const CORRIDOR = {
  W: 3.0,
  H: 2.8,
  M: 3.6,
  N: 7,
  EXT: 8,
  SIGN_S: 6,
  // What hangs on the left wall of each module, start to end: D door, P poster.
  // The right wall is the same list read backwards, which is what makes the corridor
  // look the same in both directions.
  PATTERN: ['D', 'P', 'D', 'D', 'P', 'D', 'P'],
  // Which wall the camera at each module boundary is on (-1 left, 1 right, 0 none).
  // Boundary k and boundary N - k are always on opposite walls, for the same reason.
  CAMERA_SIDES: [0, 1, -1, 1, -1, 1, -1],
  // The false exit, when the hallway offers it: an opening in the wall on the walker's
  // left, this far along the loop.
  FALSE_EXIT: { s0: 17.45, s1: 18.55, h: 2.15, side: -1 },
  TILE_BASELINE: '#f5dfda', // faint pinkish warmth, the colour of a healing scrape
};
CORRIDOR.L = CORRIDOR.M * CORRIDOR.N;

// Where everything in one loop is, as someone walking it meets it: no 3D, just numbers.
// `dir` is 1 walking up the corridor, -1 walking down it. Each item has its distance `s`
// from the start of the loop, its `side` (-1 on the walker's left, 1 on their right) and
// `at`, the module or boundary it belongs to in the corridor's own numbering.
// The corridor is built so that both directions give exactly the same list.
export function corridorLayout(dir = 1) {
  const { M, N, L, PATTERN, CAMERA_SIDES } = CORRIDOR;
  const out = { dir, doors: [], posters: [], lights: [], cameras: [] };
  const local = (s, side, at) => ({ s: dir > 0 ? s : L - s, side: side * dir || 0, at, wall: side });
  for (let k = 0; k < N; k++) {
    const centre = k * M + M / 2;
    for (const side of [-1, 1]) {
      const type = side < 0 ? PATTERN[k] : PATTERN[N - 1 - k];
      (type === 'D' ? out.doors : out.posters).push(local(centre, side, k));
    }
    out.lights.push(local(centre, 0, k));
    if (CAMERA_SIDES[k]) out.cameras.push(local(k * M, CAMERA_SIDES[k], k));
  }
  const order = (a, b) => a.s - b.s || a.side - b.side;
  for (const key of ['doors', 'posters', 'lights', 'cameras']) out[key].sort(order);
  return out;
}

const basic = (opts) => new THREE.MeshBasicMaterial(opts);

export function buildCorridor() {
  const { W, H, M, N, EXT, L, SIGN_S } = CORRIDOR;
  const group = new THREE.Group();
  group.name = 'corridor';
  const modules = N + EXT * 2;
  const total = modules * M;
  const midS = (N * M) / 2; // the long planes are centred on the looping segment

  // --- Shell: four long planes with repeating one-module textures ---
  const floorMat = basic({ map: floorTexture({ repeatY: modules }), color: CORRIDOR.TILE_BASELINE });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, total).rotateX(-Math.PI / 2), floorMat);
  floor.position.set(0, 0, -midS);
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W, total).rotateX(Math.PI / 2),
    basic({ map: ceilingTexture({ repeatY: modules }) }),
  );
  ceiling.position.set(0, H, -midS);
  group.add(ceiling);

  // Walls are built from pieces whose texture coordinates come from their place in the
  // corridor, so pieces line up invisibly and one piece can be swapped for an opening.
  const wallTex = wallTexture();
  wallTex.wrapS = THREE.RepeatWrapping;
  const wallMat = basic({ map: wallTex });
  const sMin = -EXT * M;
  const sMax = (N + EXT) * M;
  function wallPiece(side, s0, s1, y0 = 0, y1 = H) {
    const geo = new THREE.PlaneGeometry(s1 - s0, y1 - y0);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const along = side < 0 ? s0 + uv.getX(i) * (s1 - s0) : s1 - uv.getX(i) * (s1 - s0);
      uv.setXY(i, along / M, (y0 + uv.getY(i) * (y1 - y0)) / H);
    }
    geo.rotateY(side < 0 ? Math.PI / 2 : -Math.PI / 2);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.set((side * W) / 2, (y0 + y1) / 2, -(s0 + s1) / 2);
    group.add(mesh);
    return mesh;
  }
  // The false exit opens in the wall on the walker's left. Walking up the corridor that
  // is the left wall; walking down it, the right wall at the mirrored place.
  const FX = CORRIDOR.FALSE_EXIT;
  const fxUp = { s0: FX.s0, s1: FX.s1 }; // on the left wall
  const fxDown = { s0: L - FX.s1, s1: L - FX.s0 }; // on the right wall
  wallPiece(-1, sMin, fxUp.s0);
  wallPiece(-1, fxUp.s1, sMax);
  wallPiece(-1, fxUp.s0, fxUp.s1, FX.h, H);
  const plugUp = wallPiece(-1, fxUp.s0, fxUp.s1, 0, FX.h);
  wallPiece(1, sMin, fxDown.s0);
  wallPiece(1, fxDown.s1, sMax);
  wallPiece(1, fxDown.s0, fxDown.s1, FX.h, H);
  const plugDown = wallPiece(1, fxDown.s0, fxDown.s1, 0, FX.h);

  // --- Shared materials and geometry for the repeated props ---
  const doorTex = doorTexture();
  const doorPlain = basic({ color: '#868b8f' });
  const doorFace = basic({ map: doorTex });
  const doorMats = [doorFace, doorPlain, doorPlain, doorPlain, doorPlain, doorPlain];
  const doorGeo = new THREE.BoxGeometry(0.05, 2.05, 0.92);
  const frameGeo = new THREE.BoxGeometry(0.03, 2.15, 1.04);
  const frameMat = basic({ color: '#666b70' });
  const metalMat = basic({ color: '#c9ccce' });
  const roseGeo = new THREE.BoxGeometry(0.02, 0.07, 0.07);
  const leverGeo = new THREE.BoxGeometry(0.028, 0.028, 0.15);

  const lightGeo = new THREE.BoxGeometry(0.32, 0.05, 1.5);
  const lightMat = basic({ color: '#ffffff' });

  const posterTex = posterTexture({ words: POSTER_PARTS });
  const posterMat = basic({ map: posterTex });
  const posterFrameGeo = new THREE.BoxGeometry(0.03, 0.8, 0.6);
  const posterFrameMat = basic({ color: '#2b2c2e' });
  const posterGeo = new THREE.PlaneGeometry(0.52, 0.715).rotateY(-Math.PI / 2);

  const camDark = basic({ color: '#2f3336' });
  const camLens = basic({ color: '#0c0d0e' });
  const camMountGeo = new THREE.BoxGeometry(0.05, 0.12, 0.05);
  const camBodyGeo = new THREE.BoxGeometry(0.1, 0.1, 0.24);
  const camLensGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12).rotateX(Math.PI / 2);

  // Deadbolt on the outside and a narrow slot at eye level: on every door.
  const doorsPerRepeat = CORRIDOR.PATTERN.filter((t) => t === 'D').length * 2;
  const doorCount = Math.ceil((N + EXT * 2) / N + 1) * doorsPerRepeat;
  const boltGeo = new THREE.BoxGeometry(0.035, 0.07, 0.13);
  const boltBarGeo = new THREE.BoxGeometry(0.02, 0.025, 0.09);
  const slotFrameGeo = new THREE.BoxGeometry(0.012, 0.085, 0.36);
  const slotGeo = new THREE.BoxGeometry(0.014, 0.04, 0.31);
  const steel = basic({ color: '#dfe2e4' });
  const hardware = {
    bolt: new THREE.InstancedMesh(boltGeo, steel, doorCount),
    bar: new THREE.InstancedMesh(boltBarGeo, steel, doorCount),
    slotFrame: new THREE.InstancedMesh(slotFrameGeo, basic({ color: '#7b8084' }), doorCount),
    slot: new THREE.InstancedMesh(slotGeo, basic({ color: '#0d0e10' }), doorCount),
  };
  let doorIndex = 0;
  const place = new THREE.Matrix4();
  // `side` is the wall (-1 left, 1 right). A door on the right wall is the left-wall door
  // turned half a turn, so everything on it is mirrored in both x and z.
  function addHardware(s, side) {
    const x = (side * W) / 2;
    const at = (dx, y, dz) => place.makeTranslation(x - side * dx, y, -s - side * dz);
    hardware.bolt.setMatrixAt(doorIndex, at(0.082, 1.2, 0.34));
    hardware.bar.setMatrixAt(doorIndex, at(0.075, 1.2, 0.45)); // reaches onto the frame
    hardware.slotFrame.setMatrixAt(doorIndex, at(0.068, 1.56, 0));
    hardware.slot.setMatrixAt(doorIndex, at(0.07, 1.56, 0));
    doorIndex += 1;
  }
  Object.values(hardware).forEach((m) => group.add(m));

  const doors = [];
  const posters = [];
  const lights = [];
  const cameras = [];

  function makeDoor(s, side) {
    const g = new THREE.Group();
    g.position.set((side * W) / 2, 0, -s);
    g.rotation.y = side > 0 ? Math.PI : 0;
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.set(0.015, 1.075, 0);
    const leaf = new THREE.Mesh(doorGeo, doorMats);
    leaf.position.set(0.04, 1.025, 0);
    // Handle: the lever turns about the axis that points out of the door.
    const handle = new THREE.Group();
    handle.position.set(0.085, 1.0, 0.32);
    const rose = new THREE.Mesh(roseGeo, metalMat);
    rose.position.set(-0.012, 0, 0);
    const lever = new THREE.Mesh(leverGeo, metalMat);
    lever.position.set(0.01, 0, -0.06);
    const leverPivot = new THREE.Group();
    leverPivot.add(lever);
    handle.add(rose, leverPivot);
    g.add(frame, leaf, handle);
    group.add(g);
    addHardware(s, side);
    return { group: g, leaf, handle, leverPivot, s, side };
  }

  function makeLight(s) {
    const mesh = new THREE.Mesh(lightGeo, lightMat);
    mesh.position.set(0, H - 0.025, -s);
    group.add(mesh);
    return { mesh, s };
  }

  function makePoster(s, side) {
    // The group origin is the hook, so tilting it swings the frame like a real one.
    // Built for the right wall; a half turn puts the same thing on the left.
    const hook = new THREE.Group();
    hook.rotation.order = 'YXZ';
    hook.position.set((side * W) / 2, 1.97, -s);
    hook.rotation.y = side > 0 ? 0 : Math.PI;
    const frame = new THREE.Mesh(posterFrameGeo, posterFrameMat);
    frame.position.set(-0.015, -0.42, 0);
    const picture = new THREE.Mesh(posterGeo, posterMat);
    picture.position.set(-0.031, -0.42, 0);
    hook.add(frame, picture);
    group.add(hook);
    return { group: hook, picture, s, side };
  }

  function makeCamera(s, side) {
    const g = new THREE.Group();
    g.position.set(side * (W / 2 - 0.1), H - 0.06, -s);
    const mount = new THREE.Mesh(camMountGeo, camDark);
    const head = new THREE.Group();
    head.position.set(0, -0.1, 0);
    const body = new THREE.Mesh(camBodyGeo, camDark);
    const lens = new THREE.Mesh(camLensGeo, camLens);
    lens.position.set(0, 0, 0.13);
    head.add(body, lens);
    // Aim along the corridor at whoever is walking toward it, and slightly inward. The
    // ones on the right wall watch people coming up the corridor; the ones on the left,
    // turned half a turn, watch people coming down it.
    g.rotation.y = side > 0 ? 0 : Math.PI;
    head.rotation.order = 'YXZ';
    head.rotation.set(0.38, -0.42, 0);
    g.add(mount, head);
    group.add(g);
    return { group: g, head, restPitch: 0.38, s, side };
  }

  for (let i = -EXT; i < N + EXT; i++) {
    const inLoop = i >= 0 && i < N;
    const centre = i * M + M / 2;
    // Everything must repeat exactly every N modules, or the loop seam would show.
    const k = ((i % N) + N) % N;
    for (const side of [-1, 1]) {
      const type = side < 0 ? CORRIDOR.PATTERN[k] : CORRIDOR.PATTERN[N - 1 - k];
      if (type === 'D') {
        const door = makeDoor(centre, side);
        if (inLoop) doors.push(door);
      } else {
        const poster = makePoster(centre, side);
        if (inLoop) posters.push(poster);
      }
    }
    const camSide = CORRIDOR.CAMERA_SIDES[k];
    if (camSide) {
      const cam = makeCamera(i * M, camSide);
      if (inLoop) cameras.push(cam);
    }
    if (inLoop) {
      // Lights in the looping segment get their own material so one can go dark.
      const light = makeLight(centre);
      light.mesh.material = lightMat.clone();
      lights.push(light);
    } else {
      makeLight(centre);
    }
  }
  hardware.bolt.count = hardware.bar.count = hardware.slotFrame.count = hardware.slot.count = doorIndex;

  // --- EXIT signs: either side of every seam, readable from both sides. They are one
  // display (one canvas), so they always agree, and the count changes as you cross the line.
  const signCanvas = exitSignCanvas(0);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 4;
  const signYellow = basic({ color: '#f2c318' });
  const signFace = basic({ map: signTex });
  const signMats = [signYellow, signYellow, signYellow, signYellow, signFace, signFace];
  const signGeo = new THREE.BoxGeometry(1.3, 0.4, 0.05);
  const rodGeo = new THREE.BoxGeometry(0.02, 0.26, 0.02);
  const rodMat = basic({ color: '#3a3d40' });
  const signAt = [];
  for (let n = -1; n <= 2; n++) signAt.push(n * L - SIGN_S, n * L + SIGN_S);
  for (const s of signAt) {
    if (s < sMin + 2 || s > sMax - 2) continue;
    const g = new THREE.Group();
    g.position.set(0, H, -s);
    const board = new THREE.Mesh(signGeo, signMats);
    board.position.y = -0.46;
    const rodA = new THREE.Mesh(rodGeo, rodMat);
    rodA.position.set(-0.5, -0.13, 0);
    const rodB = rodA.clone();
    rodB.position.x = 0.5;
    g.add(board, rodA, rodB);
    group.add(g);
  }

  // --- The false exit: a staircase up into daylight, behind the wall. Hidden until the
  // hallway offers it. Warm light, the only warm thing in the corridor.
  // Built once on the +x wall around z = 0, then placed for either direction of travel.
  function makeFalseExit() {
    const g = new THREE.Group();
    const width = FX.s1 - FX.s0;
    const x0 = W / 2;
    const day = basic({ color: '#fffbe8' });
    const warmWall = basic({ color: '#efe5c6' });
    // Risers are darker than treads so the steps read as steps from across the corridor.
    const riser = basic({ color: '#bfb38c' });
    const tread = basic({ color: '#fff8df' });
    const landing = new THREE.Mesh(new THREE.PlaneGeometry(0.3, width).rotateX(-Math.PI / 2), tread);
    landing.position.set(x0 + 0.15, 0.002, 0);
    g.add(landing);
    for (let i = 0; i < 9; i++) {
      const h = 0.17 * (i + 1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, width), [riser, riser, tread, riser, riser, riser]);
      step.position.set(x0 + 0.3 + 0.3 * i + 0.15, h / 2, 0);
      g.add(step);
    }
    const depth = 3.2;
    const sideA = new THREE.Mesh(new THREE.PlaneGeometry(depth, 3.6), warmWall);
    sideA.position.set(x0 + depth / 2, 1.8, width / 2);
    sideA.rotation.y = Math.PI;
    const sideB = new THREE.Mesh(new THREE.PlaneGeometry(depth, 3.6), warmWall);
    sideB.position.set(x0 + depth / 2, 1.8, -width / 2);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(width, 3.6).rotateY(-Math.PI / 2), day);
    sky.position.set(x0 + depth, 1.8, 0);
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(depth, width).rotateX(Math.PI / 2), day);
    lid.position.set(x0 + depth / 2, 3.6, 0);
    const trimMat = basic({ color: '#bdb69c' });
    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, width + 0.12), trimMat);
    trimTop.position.set(x0 - 0.01, FX.h + 0.035, 0);
    const trimA = new THREE.Mesh(new THREE.BoxGeometry(0.06, FX.h, 0.06), trimMat);
    trimA.position.set(x0 - 0.01, FX.h / 2, width / 2 + 0.03);
    const trimB = trimA.clone();
    trimB.position.z = -width / 2 - 0.03;
    // Daylight spilling onto the corridor floor and the opposite wall.
    const spill = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, width + 1.6).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#fff1b8', transparent: true, opacity: 0.38, depthWrite: false }),
    );
    spill.position.set(x0 - 1.2, 0.006, 0);
    g.add(sideA, sideB, sky, lid, trimTop, trimA, trimB, spill);
    g.visible = false;
    group.add(g);
    return g;
  }
  const exitUp = makeFalseExit(); // left wall, for a loop walked up the corridor
  exitUp.rotation.y = Math.PI;
  exitUp.position.z = -(fxUp.s0 + fxUp.s1) / 2;
  const exitDown = makeFalseExit(); // right wall, for a loop walked down it
  exitDown.position.z = -(fxDown.s0 + fxDown.s1) / 2;
  let falseExitDir = 0;

  // Shadows from the people fall on this invisible sheet just above the tiles.
  const shadowSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(W, 18).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.22 }),
  );
  shadowSheet.position.y = 0.008;
  shadowSheet.receiveShadow = true;
  group.add(shadowSheet);

  const tileColor = new THREE.Color(CORRIDOR.TILE_BASELINE);

  return {
    group,
    doors,
    posters,
    lights,
    cameras,
    floorMat,
    shadowSheet,
    get falseExitOpen() {
      return falseExitDir !== 0;
    },
    // Offer the staircase up into daylight to a loop walked in direction `dir` (1 up the
    // corridor, -1 down it), or withdraw it (0).
    setFalseExit(dir) {
      falseExitDir = dir > 0 ? 1 : dir < 0 ? -1 : 0;
      exitUp.visible = falseExitDir > 0;
      plugUp.visible = falseExitDir <= 0;
      exitDown.visible = falseExitDir < 0;
      plugDown.visible = falseExitDir >= 0;
    },
    // The loop's doors, posters, lights and cameras as the walker meets them: numbered
    // from the start of the loop in the direction of travel, each with its distance `s`
    // along the loop and its `side` (-1 on the walker's left, 1 on their right).
    view(dir = 1) {
      const layout = corridorLayout(dir);
      const attach = (items, built) =>
        items.map((it) => ({ ...built.find((b) => Math.abs(b.s - (dir > 0 ? it.s : L - it.s)) < 1e-6 && (b.side || 0) === it.wall), ...it }));
      return {
        dir,
        doors: attach(layout.doors, doors),
        posters: attach(layout.posters, posters),
        lights: attach(layout.lights, lights),
        cameras: attach(layout.cameras, cameras),
      };
    },
    setExitCount(n) {
      drawExitSign(signCanvas, n);
      signTex.needsUpdate = true;
    },
    // Tile colour is a tint over the white tile texture.
    setTileColor(color) {
      tileColor.set(color);
      floorMat.color.copy(tileColor);
    },
    dispose() {
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    },
  };
}
