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

// One straight corridor segment, plus plain copies of its modules running off into the
// haze at both ends so it never appears to end. "s" is the distance walked from the start
// of the loop; in world space the corridor runs along -Z, so z = -s.
//
// Layout of the looping segment (7 modules of 3.6 m):
//   doors    left wall, one per module, numbered 1-7 from the start
//   posters  right wall, one per module, numbered 1-7, each hanging from a hook
//   lights   ceiling, one per module
//   cameras  ceiling corners at each module boundary, alternating sides
//   sign     the yellow EXIT sign, hanging a few metres in

export const CORRIDOR = {
  W: 3.0,
  H: 2.8,
  M: 3.6,
  N: 7,
  EXT: 8,
  SIGN_S: 4.4,
  FOUNTAIN_S: 18, // left wall, between the fifth and sixth doors
  FALSE_EXIT: { s0: 13.0, s1: 14.1, h: 2.15 }, // opening in the right wall, when offered
  TILE_BASELINE: '#f5dfda', // faint pinkish warmth, the colour of a healing scrape
};
CORRIDOR.L = CORRIDOR.M * CORRIDOR.N;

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
  wallPiece(-1, sMin, sMax);
  const FX = CORRIDOR.FALSE_EXIT;
  wallPiece(1, sMin, FX.s0);
  wallPiece(1, FX.s1, sMax);
  wallPiece(1, FX.s0, FX.s1, FX.h, H);
  const exitPlug = wallPiece(1, FX.s0, FX.s1, 0, FX.h); // the wall where the false exit opens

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
  const lightMat = basic({ color: '#ffffff', fog: false });

  const posterTex = posterTexture();
  const posterMat = basic({ map: posterTex });
  const posterFrameGeo = new THREE.BoxGeometry(0.03, 0.8, 0.6);
  const posterFrameMat = basic({ color: '#2b2c2e' });
  const posterGeo = new THREE.PlaneGeometry(0.52, 0.715).rotateY(-Math.PI / 2);

  const camDark = basic({ color: '#2f3336' });
  const camLens = basic({ color: '#0c0d0e' });
  const camMountGeo = new THREE.BoxGeometry(0.05, 0.12, 0.05);
  const camBodyGeo = new THREE.BoxGeometry(0.1, 0.1, 0.24);
  const camLensGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12).rotateX(Math.PI / 2);

  // Deadbolt on the outside and a narrow slot at eye level: on every door, from loop zero.
  const doorCount = N + EXT * 2;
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
  function addHardware(s) {
    const x = -W / 2;
    hardware.bolt.setMatrixAt(doorIndex, place.makeTranslation(x + 0.082, 1.2, -s + 0.34));
    hardware.bar.setMatrixAt(doorIndex, place.makeTranslation(x + 0.075, 1.2, -s + 0.45)); // reaches onto the frame
    hardware.slotFrame.setMatrixAt(doorIndex, place.makeTranslation(x + 0.068, 1.56, -s));
    hardware.slot.setMatrixAt(doorIndex, place.makeTranslation(x + 0.07, 1.56, -s));
    doorIndex += 1;
  }
  Object.values(hardware).forEach((m) => group.add(m));

  const doors = [];
  const posters = [];
  const lights = [];
  const cameras = [];

  function makeDoor(s) {
    const g = new THREE.Group();
    g.position.set(-W / 2, 0, -s);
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
    addHardware(s);
    return { group: g, leaf, handle, leverPivot, s };
  }

  function makeLight(s) {
    const mesh = new THREE.Mesh(lightGeo, lightMat);
    mesh.position.set(0, H - 0.025, -s);
    group.add(mesh);
    return { mesh, s };
  }

  function makePoster(s) {
    // The group origin is the hook, so tilting it swings the frame like a real one.
    const hook = new THREE.Group();
    hook.position.set(W / 2, 1.97, -s);
    const frame = new THREE.Mesh(posterFrameGeo, posterFrameMat);
    frame.position.set(-0.015, -0.42, 0);
    const picture = new THREE.Mesh(posterGeo, posterMat);
    picture.position.set(-0.031, -0.42, 0);
    hook.add(frame, picture);
    group.add(hook);
    return { group: hook, picture, s };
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
    // Aim back down the corridor at whoever is walking toward it, and slightly inward.
    head.rotation.order = 'YXZ';
    head.rotation.set(0.38, -side * 0.42, 0);
    g.add(mount, head);
    group.add(g);
    return { group: g, head, restPitch: 0.38, s, side };
  }

  for (let i = -EXT; i < N + EXT; i++) {
    const inLoop = i >= 0 && i < N;
    const centre = i * M + M / 2;
    const door = makeDoor(centre);
    const poster = makePoster(centre);
    // Everything must repeat exactly every N modules, or the loop seam would show.
    const k = ((i % N) + N) % N;
    const cam = makeCamera(i * M, k % 2 === 0 ? 1 : -1);
    if (inLoop) {
      // Lights in the looping segment get their own material so one can go dark.
      const light = makeLight(centre);
      light.mesh.material = lightMat.clone();
      lights.push(light);
      doors.push(door);
      posters.push(poster);
      cameras.push(cam);
    } else {
      makeLight(centre);
    }
  }

  // --- EXIT sign: one in the loop, and a copy one loop ahead and one behind so the far
  // end of the corridor always shows it. All three share a canvas, so they always agree.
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
  for (const s of [SIGN_S - L, SIGN_S, SIGN_S + L]) {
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

  // --- Where the drinking fountain used to be: a patch of newer paint. Built in. ---
  // Newer paint: a shade cleaner than the wall around it, easy to walk past.
  const patchMat = basic({ color: '#ffffff', transparent: true, opacity: 0.34, depthWrite: false });
  const patchEdge = basic({ color: '#8f9396', transparent: true, opacity: 0.3, depthWrite: false });
  for (const s of [CORRIDOR.FOUNTAIN_S - L, CORRIDOR.FOUNTAIN_S, CORRIDOR.FOUNTAIN_S + L]) {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.08).rotateY(Math.PI / 2), patchEdge);
    edge.position.set(-W / 2 + 0.004, 0.86, -s);
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 1.04).rotateY(Math.PI / 2), patchMat);
    patch.position.set(-W / 2 + 0.007, 0.86, -s);
    group.add(edge, patch);
  }

  // --- The false exit: a staircase up into daylight, behind the right wall. Hidden until
  // the hallway offers it. Warm light, the only warm thing in the corridor.
  const falseExit = new THREE.Group();
  falseExit.visible = false;
  {
    const width = FX.s1 - FX.s0;
    const midFx = (FX.s0 + FX.s1) / 2;
    const x0 = W / 2;
    const day = basic({ color: '#fffbe8', fog: false });
    const warmWall = basic({ color: '#efe5c6', fog: false });
    // Risers are darker than treads so the steps read as steps from across the corridor.
    const riser = basic({ color: '#bfb38c', fog: false });
    const tread = basic({ color: '#fff8df', fog: false });
    const landing = new THREE.Mesh(new THREE.PlaneGeometry(0.3, width).rotateX(-Math.PI / 2), tread);
    landing.position.set(x0 + 0.15, 0.002, -midFx);
    falseExit.add(landing);
    for (let i = 0; i < 9; i++) {
      const h = 0.17 * (i + 1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, width), [riser, riser, tread, riser, riser, riser]);
      step.position.set(x0 + 0.3 + 0.3 * i + 0.15, h / 2, -midFx);
      falseExit.add(step);
    }
    const depth = 3.2;
    const sideA = new THREE.Mesh(new THREE.PlaneGeometry(depth, 3.6), warmWall);
    sideA.position.set(x0 + depth / 2, 1.8, -FX.s0); // faces +s ... seen from inside
    sideA.rotation.y = Math.PI;
    const sideB = new THREE.Mesh(new THREE.PlaneGeometry(depth, 3.6), warmWall);
    sideB.position.set(x0 + depth / 2, 1.8, -FX.s1);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(width, 3.6).rotateY(-Math.PI / 2), day);
    sky.position.set(x0 + depth, 1.8, -midFx);
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(depth, width).rotateX(Math.PI / 2), day);
    lid.position.set(x0 + depth / 2, 3.6, -midFx);
    const trimMat = basic({ color: '#bdb69c' });
    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, width + 0.12), trimMat);
    trimTop.position.set(x0 - 0.01, FX.h + 0.035, -midFx);
    const trimA = new THREE.Mesh(new THREE.BoxGeometry(0.06, FX.h, 0.06), trimMat);
    trimA.position.set(x0 - 0.01, FX.h / 2, -FX.s0 + 0.03);
    const trimB = trimA.clone();
    trimB.position.z = -FX.s1 - 0.03;
    // Daylight spilling onto the corridor floor and the opposite wall.
    const spill = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, width + 1.6).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#fff1b8', transparent: true, opacity: 0.38, depthWrite: false, fog: false }),
    );
    spill.position.set(x0 - 1.2, 0.006, -midFx);
    falseExit.add(sideA, sideB, sky, lid, trimTop, trimA, trimB, spill);
  }
  group.add(falseExit);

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
      return falseExit.visible;
    },
    // Offer (or withdraw) the staircase up into daylight.
    setFalseExit(open) {
      falseExit.visible = !!open;
      exitPlug.visible = !open;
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
