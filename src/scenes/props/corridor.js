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
import { createChain } from '../../game/chain.js';

// The corridor: a chain of identical cells laid out like a staircase seen from above.
// Each cell is a straight corridor of 7 modules (3.6 m each) running north, then a short
// cross passage (the "bar") at its far end that turns right, runs east, and turns left
// again into the start of the next cell's straight corridor. So walking it you meet real
// corners: go up the corridor, turn right, a few steps, turn left, and you are at the
// start of a corridor exactly like the one you just left. There is no fog: the corners
// and the walls hide everything beyond them.
//
// "s" is the distance north; in world space z = -s, and x is east. Cell k sits at
// (k * TX, 0, -k * TW). Within a cell (cell-local x and s):
//
//   main     x in [-W/2, W/2], s in [0, L]: the loop the player walks
//   bar      x in [-W/2, W/2 + D + W], s in [L, L + W]: its west square is the corner at
//            the end of this main corridor, its east square the corner at the start of
//            the next one (which carries on north from s = L + W at x = D + W)
//
// The pattern of the main corridor is the same walked in either direction (turn it half a
// turn about the middle of the main corridor, s = L/2, and it lands on itself, as
// src/game/chain.js says of the whole chain). That is what lets a loop begin facing either
// way and still be "the same hallway": see src/game/loopSpace.js.
//
// The shape itself (TX, TW, and where the floor is) comes from src/game/chain.js, which the
// game uses for collision and line of sight; shellWalls() below lists the walls drawn here
// so a test can check the two agree.
//
//   walls    each module has a door or a poster on each wall (PATTERN below)
//   lights   ceiling, one per module, and three along each bar
//   cameras  ceiling corners at the module boundaries, never at the ends
//   signs    the yellow EXIT sign, one module in from either end of every main corridor,
//            so there is always one just ahead when a loop begins, whichever way it is walked
//
// Three cells are built: cell 0, where the game is played, in full; and enough of the
// cells either side (their shells, and the two modules nearest cell 0) to fill every view.

export const CORRIDOR = {
  W: 3.0,
  H: 2.8,
  M: 3.6,
  N: 7,
  D: 6, // length of the bar between its two corner squares
  SIGN_S: 3.6,
  SIGN_HALF: 0.65, // half the width of the EXIT sign's board
  WALL_MARGIN: 0.36, // how close to a wall the middle of a person can come
  ARM: 0.3, // metres past the line where the level changes before turning back counts (src/game/loopSpace.js)
  // The way out, after the right answer at EXIT 8 (as in The Exit 8): just round the corner
  // the main corridor is closed by a wall, `s` metres along the lap, with an opening `half`
  // each side of the middle and `open` metres high, and beyond it a flight of `steps` steps
  // up (`rise` and `run` each) between a bottom landing `landing` deep and a top landing
  // `top` deep, ending in daylight. The wall must be deeper than can be seen from a line
  // (chain.seenDepth + 0.3). Built by src/scenes/props/stairs.js.
  STAIRS: { s: 3.1, half: 1.1, open: 2.4, steps: 15, rise: 0.17, run: 0.3, landing: 0.6, top: 2.2 },
  // What hangs on the left wall of each module, start to end: D door, P poster.
  // The right wall is the same list read backwards, which is what makes the corridor
  // look the same in both directions.
  PATTERN: ['D', 'P', 'D', 'D', 'P', 'D', 'P'],
  // Which wall the camera at each module boundary is on (-1 left, 1 right, 0 none).
  // Boundary k and boundary N - k are always on opposite walls, for the same reason.
  CAMERA_SIDES: [0, 1, -1, 1, -1, 1, -1],
  // The false exit, when the hallway offers it: an opening in the wall on the walker's
  // left, this far along the loop. Its light reaches `spill` metres along the corridor
  // either side of the opening; `deep` is how far into it someone can step.
  FALSE_EXIT: { s0: 17.45, s1: 18.55, h: 2.15, side: -1, spill: 0.8, deep: 0.6 },
  TILE_BASELINE: '#f5dfda', // faint pinkish warmth, the colour of a healing scrape
};
CORRIDOR.L = CORRIDOR.M * CORRIDOR.N;
{
  const chain = createChain({ L: CORRIDOR.L, W: CORRIDOR.W, D: CORRIDOR.D });
  CORRIDOR.TX = chain.TX; // how far east each cell is from the one before
  CORRIDOR.TW = chain.TW; // and how far north
}

// The four full-height wall runs of one cell, in cell-local [x, s] (s is metres north).
// `from` and `to` are the wall's left and right ends as seen from inside the corridor, so
// each wall faces the side on your right as you go from `from` to `to`. buildCorridor()
// builds its walls from this list; tests/corridorShell.test.js checks it against the floor
// of src/game/chain.js.
export function shellWalls() {
  const { W, D, L } = CORRIDOR;
  return [
    // The main corridor's left wall, facing east; it runs on past the end of the main
    // corridor as the bar's west end.
    { name: 'left', from: [-W / 2, 0], to: [-W / 2, L + W] },
    // Its right wall, facing west; it starts back at s = -W, as the east end of the
    // previous cell's bar.
    { name: 'right', from: [W / 2, L], to: [W / 2, -W] },
    // The bar's north wall, facing south, and its south wall, facing north.
    { name: 'barNorth', from: [-W / 2, L + W], to: [W / 2 + D, L + W] },
    { name: 'barSouth', from: [W / 2 + D + W, L], to: [W / 2, L] },
  ];
}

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
const NO_CUT = 1e5; // a cut this far off cuts nothing

// A flat four-cornered piece. `corners` are [x, y, s] in cell-local terms, given
// anticlockwise as seen from the side that shows (bottom left, bottom right, top right,
// top left); `uvs` are the texture coordinates at each.
function quad(corners, uvs) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([x, y, s]) => [x, y, -s]), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeBoundingSphere();
  return geo;
}

export function buildCorridor() {
  const { W, H, M, N, D, L, TX, TW, SIGN_S } = CORRIDOR;
  const group = new THREE.Group();
  group.name = 'corridor';

  // --- Shared shell materials. Every texture repeats, and every piece takes its texture
  // coordinates from where it is (in modules), so the pieces line up invisibly.
  const floorTex = floorTexture();
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  const floorMat = basic({ map: floorTex, color: CORRIDOR.TILE_BASELINE });
  const ceilTex = ceilingTexture();
  ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping;
  const ceilMat = basic({ map: ceilTex });
  const wallTex = wallTexture();
  wallTex.wrapS = THREE.RepeatWrapping;
  const wallMat = basic({ map: wallTex });

  // Floors and ceilings. In the main corridor u runs across it and v along it, one module
  // per unit. In the bar it is turned a quarter: u runs across the bar (north) and v along
  // it (east), offset so the bar's three lights sit over the middle of a light pool.
  const barX0 = -W / 2;
  const barX1 = W / 2 + D + W;
  const barV = (x) => (x + W / 2 - 0.6) / M;
  function flat(x0, s0, x1, s1, y, uv, up) {
    const c = [
      [x0, y, s0],
      [x1, y, s0],
      [x1, y, s1],
      [x0, y, s1],
    ];
    const order = up ? [0, 1, 2, 3] : [0, 3, 2, 1]; // seen from below, the winding flips
    return quad(
      order.map((i) => c[i]),
      order.map((i) => uv(c[i][0], c[i][2])),
    );
  }
  const mainUV = (x, s) => [(x + W / 2) / W, s / M];
  const barUV = (x, s) => [(s - L) / W, barV(x)];
  // The ceiling's panels are not square (0.75 m across the corridor, 0.9 m along it), so
  // over the bar they are not turned: the lines that run north carry on at the same 0.75 m
  // spacing as in both main corridors, and four rows of panels span the bar exactly.
  const barCeilUV = (x, s) => [(x + W / 2) / W, (s - L) / W];
  const shellGeo = {
    mainFloor: flat(-W / 2, 0, W / 2, L, 0, mainUV, true),
    mainCeil: flat(-W / 2, 0, W / 2, L, H, mainUV, false),
    barFloor: flat(barX0, L, barX1, L + W, 0, barUV, true),
    barCeil: flat(barX0, L, barX1, L + W, H, barCeilUV, false),
  };

  // Walls. A wall is given by its two ends at floor level as seen from inside the corridor
  // (left end, right end) and the height it spans; `along` gives the texture's u at each
  // end, in metres.
  function wall([xa, sa], [xb, sb], alongA, alongB, y0 = 0, y1 = H) {
    return quad(
      [
        [xa, y0, sa],
        [xb, y0, sb],
        [xb, y1, sb],
        [xa, y1, sa],
      ],
      [
        [alongA / M, y0 / H],
        [alongB / M, y0 / H],
        [alongB / M, y1 / H],
        [alongA / M, y1 / H],
      ],
    );
  }
  // The walls of one cell, from shellWalls(). "Along" is s on the main corridor's left and
  // right walls, and x + W/2 - 0.6 on the bar's walls (so the texture lines up with the
  // bar's lights). `runWall` builds the part of a run between two of its points, given in
  // the run's own order (from its `from` end toward its `to` end).
  const runs = Object.fromEntries(shellWalls().map((r) => [r.name, r]));
  const runAlong = (run, [x, s]) => (run.name === 'left' || run.name === 'right' ? s : x + W / 2 - 0.6);
  const runWall = (run, a, b, y0, y1) => wall(a, b, runAlong(run, a), runAlong(run, b), y0, y1);
  // A point on one of the main corridor's side walls, `s` metres north.
  const onSide = (run, s) => [run.from[0], s];
  shellGeo.barNorth = runWall(runs.barNorth, runs.barNorth.from, runs.barNorth.to);
  shellGeo.barSouth = runWall(runs.barSouth, runs.barSouth.from, runs.barSouth.to);
  shellGeo.leftFull = runWall(runs.left, runs.left.from, runs.left.to);
  shellGeo.rightFull = runWall(runs.right, runs.right.from, runs.right.to);

  const ceilingLightY = H - 0.025;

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

  // EXIT signs: one display (one canvas), so they always agree, and the count changes on
  // all of them at once.
  const signCanvas = exitSignCanvas(0);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 4;
  const signYellow = basic({ color: '#f2c318' });
  const signFace = basic({ map: signTex });
  const signMats = [signYellow, signYellow, signYellow, signYellow, signFace, signFace];
  const signGeo = new THREE.BoxGeometry(CORRIDOR.SIGN_HALF * 2, 0.4, 0.05);
  const rodGeo = new THREE.BoxGeometry(0.02, 0.26, 0.02);
  const rodMat = basic({ color: '#3a3d40' });

  // Deadbolt on the outside and a narrow slot at eye level: on every door, in every cell.
  // One set of instanced meshes in the corridor's own frame, so each is placed with its
  // cell's offset.
  const doorsPerRepeat = CORRIDOR.PATTERN.filter((t) => t === 'D').length * 2;
  const doorCount = doorsPerRepeat * 3;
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
  function addHardware(cell, s, side) {
    const x = cell.k * TX + (side * W) / 2;
    const z = -cell.k * TW - s;
    const at = (dx, y, dz) => place.makeTranslation(x - side * dx, y, z - side * dz);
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

  function makeDoor(cell, s, side) {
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
    cell.group.add(g);
    addHardware(cell, s, side);
    return { group: g, leaf, handle, leverPivot, s, side };
  }

  function makeLight(cell, s) {
    const mesh = new THREE.Mesh(lightGeo, lightMat);
    mesh.position.set(0, ceilingLightY, -s);
    cell.group.add(mesh);
    return { mesh, s };
  }

  function makePoster(cell, s, side) {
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
    cell.group.add(hook);
    return { group: hook, picture, s, side };
  }

  function makeCamera(cell, s, side) {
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
    cell.group.add(g);
    return { group: g, head, restPitch: 0.38, s, side };
  }

  function makeSign(cell, s) {
    const g = new THREE.Group();
    g.position.set(0, H, -s);
    const board = new THREE.Mesh(signGeo, signMats);
    board.position.y = -0.46;
    const rodA = new THREE.Mesh(rodGeo, rodMat);
    rodA.position.set(-0.5, -0.13, 0);
    const rodB = rodA.clone();
    rodB.position.x = 0.5;
    g.add(board, rodA, rodB);
    cell.group.add(g);
  }

  // The false exit opens in the wall on the walker's left. Walking up the corridor that
  // is the left wall; walking down it, the right wall at the mirrored place. Only cell 0
  // has the opening; the walls of the other cells are plain.
  const FX = CORRIDOR.FALSE_EXIT;
  const fxUp = { s0: FX.s0, s1: FX.s1 }; // on the left wall
  const fxDown = { s0: L - FX.s1, s1: L - FX.s0 }; // on the right wall
  let plugUp = null;
  let plugDown = null;

  function buildShell(cell) {
    const add = (geo, mat) => {
      const mesh = new THREE.Mesh(geo, mat);
      cell.group.add(mesh);
      return mesh;
    };
    add(shellGeo.mainFloor, floorMat);
    add(shellGeo.barFloor, floorMat);
    add(shellGeo.mainCeil, ceilMat);
    add(shellGeo.barCeil, ceilMat);
    add(shellGeo.barNorth, wallMat);
    add(shellGeo.barSouth, wallMat);
    if (cell.k === 0) {
      // Each side wall split round the false exit: the run up to the opening, the run on
      // from it, the lintel over it and the plug that fills it while it is shut. `a` and
      // `b` are the opening's ends in the run's own order.
      const split = (run, a, b) => {
        const pa = onSide(run, a);
        const pb = onSide(run, b);
        add(runWall(run, run.from, pa), wallMat);
        add(runWall(run, pb, run.to), wallMat);
        add(runWall(run, pa, pb, FX.h, H), wallMat);
        return add(runWall(run, pa, pb, 0, FX.h), wallMat);
      };
      plugUp = split(runs.left, fxUp.s0, fxUp.s1); // the left run goes north
      plugDown = split(runs.right, fxDown.s1, fxDown.s0); // the right run goes south
    } else {
      add(shellGeo.leftFull, wallMat);
      add(shellGeo.rightFull, wallMat);
    }
    // Three lights along the bar, turned to lie along it.
    for (const x of [0.9, 4.5, 8.1]) {
      const mesh = new THREE.Mesh(lightGeo, lightMat);
      mesh.position.set(x, ceilingLightY, -(L + W / 2));
      mesh.rotation.y = Math.PI / 2;
      cell.group.add(mesh);
    }
    makeSign(cell, SIGN_S);
    makeSign(cell, L - SIGN_S);
  }

  // The props of a cell's main corridor: modules m0..m1 (inclusive) and the cameras at
  // boundaries b0..b1. Only cell 0's go into the lists the game uses.
  function buildProps(cell, m0, m1, b0, b1) {
    const mine = cell.k === 0;
    for (let k = m0; k <= m1; k++) {
      const centre = k * M + M / 2;
      for (const side of [-1, 1]) {
        const type = side < 0 ? CORRIDOR.PATTERN[k] : CORRIDOR.PATTERN[N - 1 - k];
        if (type === 'D') {
          const door = makeDoor(cell, centre, side);
          if (mine) doors.push(door);
        } else {
          const poster = makePoster(cell, centre, side);
          if (mine) posters.push(poster);
        }
      }
      const light = makeLight(cell, centre);
      if (mine) {
        // Lights in the loop being walked get their own material so one can go dark.
        light.mesh.material = lightMat.clone();
        lights.push(light);
      }
    }
    for (let b = b0; b <= b1; b++) {
      const camSide = CORRIDOR.CAMERA_SIDES[b];
      if (!camSide) continue;
      const cam = makeCamera(cell, b * M, camSide);
      if (mine) cameras.push(cam);
    }
  }

  const cells = {};
  for (const k of [-1, 0, 1]) {
    const cg = new THREE.Group();
    cg.name = `corridor-cell-${k}`;
    cg.position.set(k * TX, 0, -k * TW);
    group.add(cg);
    const cell = { k, group: cg };
    cells[k] = cell;
    buildShell(cell);
  }
  buildProps(cells[0], 0, N - 1, 0, N - 1);
  buildProps(cells[1], 0, 1, 0, 2);
  buildProps(cells[-1], N - 2, N - 1, N - 2, N - 1);
  hardware.bolt.count = hardware.bar.count = hardware.slotFrame.count = hardware.slot.count = doorIndex;
  Object.values(hardware).forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  });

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
      new THREE.PlaneGeometry(2.4, width + 2 * FX.spill).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#fff1b8', transparent: true, opacity: 0.38, depthWrite: false }),
    );
    spill.position.set(x0 - 1.2, 0.006, 0);
    g.add(sideA, sideB, sky, lid, trimTop, trimA, trimB, spill);
    g.visible = false;
    cells[0].group.add(g);
    return g;
  }
  const exitUp = makeFalseExit(); // left wall, for a loop walked up the corridor
  exitUp.rotation.y = Math.PI;
  exitUp.position.z = -(fxUp.s0 + fxUp.s1) / 2;
  const exitDown = makeFalseExit(); // right wall, for a loop walked down it
  exitDown.position.z = -(fxDown.s0 + fxDown.s1) / 2;
  let falseExitDir = 0;

  // Shadows from the people fall on this invisible sheet just above the tiles. The scene
  // moves it to follow the player.
  // Everything in the corridor can be cut away beyond one plane across the main corridor:
  // on the lap with the stairs, all of it past the stair wall, so that neither its ceiling
  // nor anything further on shows inside the stairwell. The plane is always there (so no
  // shader changes when it is used) and normally lies far off, where it cuts nothing. It
  // needs renderer.localClippingEnabled, which the scene turns on.
  const cut = new THREE.Plane(new THREE.Vector3(0, 0, 1), NO_CUT);
  const cutPlanes = [cut];

  const shadowSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.22 }),
  );
  shadowSheet.position.y = 0.008;
  shadowSheet.receiveShadow = true;
  group.add(shadowSheet);

  const tileColor = new THREE.Color(CORRIDOR.TILE_BASELINE);

  group.traverse((o) => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.clippingPlanes = cutPlanes;
  });

  return {
    group,
    doors,
    posters,
    lights,
    cameras,
    floorMat,
    shadowSheet,
    // The textures, so the stairwell can be tiled like the corridor.
    maps: { wall: wallTex, floor: floorTex, ceiling: ceilTex },
    // Cut away everything farther than world w = `w`, seen from a player for whom w grows
    // that way when `dir` is 1 (or shrinks, when -1). `dir` 0 takes the cut away.
    cutAt(w, dir = 0) {
      if (!dir || !Number.isFinite(w)) {
        cut.normal.set(0, 0, 1);
        cut.constant = NO_CUT;
        return;
      }
      // Kept where dir * (w' - w) <= 0, that is dir * z + dir * w >= 0 (z = -w').
      cut.normal.set(0, 0, dir > 0 ? 1 : -1);
      cut.constant = (dir > 0 ? 1 : -1) * w;
    },
    get cut() {
      return cut;
    },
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
