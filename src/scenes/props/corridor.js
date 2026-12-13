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

  const wallMat = basic({ map: wallTexture({ repeatX: modules }) });
  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(total, H).rotateY(Math.PI / 2), wallMat);
  leftWall.position.set(-W / 2, H / 2, -midS);
  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(total, H).rotateY(-Math.PI / 2), wallMat);
  rightWall.position.set(W / 2, H / 2, -midS);
  group.add(leftWall, rightWall);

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

  const tileColor = new THREE.Color(CORRIDOR.TILE_BASELINE);

  return {
    group,
    doors,
    posters,
    lights,
    cameras,
    floorMat,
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
