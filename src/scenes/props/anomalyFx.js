import * as THREE from 'three';
import { CORRIDOR, corridorLayout } from './corridor.js';
import * as PROPS from './anomalyProps.js';
import * as MORE from './anomalyProps2.js';
import * as LETHAL from './anomalyProps3.js';
import { makePerson, PEOPLE } from './people.js';

// Shows and hides planted anomalies in the loop being walked.
// What exists and where is data (src/data/anomalies.js); this file only knows how each
// `type` looks. Every effect returns an `off()` that restores the baseline exactly, and may
// return an `ease(k)` as well: something that happens in front of the player (an event)
// is eased into place over a moment (k from 0 to 1) rather than snapped. It may also return
//   update(dt, player)  called every frame while it shows; player is loop-local { x, s } or null
//   solids              [{ x, s, r }] loop-local circles nobody can walk through
//   caught()            the id of an ending (src/data/endings.js) once it has got the player,
//                       until then ''; and take(k), k 0..1, what it does with them
// The things added to the corridor are built in ./anomalyProps.js and ./anomalyProps2.js.
// Entries of type 'walker' (the man in the grey coat, changed) are not shown here:
// src/scenes/walk.js sets him off. canShow() is false for them and set() ignores them.
//
// Everything is placed in loop-local terms: `view` is the corridor as the walker meets it
// (doors, posters, lights and cameras numbered from the start of the loop, each with its
// distance `s` and its `side`), and `frame` is a group whose coordinates are the loop's
// own (x to the walker's right, z = -s). So an anomaly "near the third door" is near the
// third door whichever way the loop is being walked.

const deg = (d) => (d * Math.PI) / 180;
const EASE_SECONDS = 1.5;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function questionMarkHair() {
  // A single hair lying on the floor, curled like a question mark. About 14 cm long.
  const pts = [
    [-0.02, 0.06],
    [0.0, 0.085],
    [0.03, 0.08],
    [0.045, 0.055],
    [0.03, 0.03],
    [0.008, 0.012],
    [0.004, -0.015],
    [0.006, -0.045],
  ].map(([x, z]) => new THREE.Vector3(x, 0, -z));
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 40, 0.0042, 5, false);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#17120f' }));
}

const wallX = (side, inset) => side * (CORRIDOR.W / 2 - inset);

const TYPES = {
  hair({ view, frame }, a) {
    const door = view.doors[a.door - 1];
    const hair = questionMarkHair();
    hair.position.set(wallX(door.side, 0.5), 0.006, -(door.s + 0.35));
    hair.rotation.y = 0.5;
    hair.material.transparent = true;
    frame.add(hair);
    return {
      ease(k) {
        hair.material.opacity = k;
      },
      off() {
        frame.remove(hair);
        hair.geometry.dispose();
        hair.material.dispose();
      },
    };
  },

  crookedFrame({ view }, a) {
    // It hangs by one top corner, so the far side drops: turn about that corner, and move
    // the hook so the corner stays where it was.
    const poster = view.posters[a.poster - 1];
    const hook = poster.group;
    const base = hook.position.clone();
    const corner = new THREE.Vector3(0, -0.02, -0.3 * Math.sign(a.degrees || 1));
    const turned = new THREE.Vector3();
    const tilt = (angle) => {
      hook.rotation.x = angle;
      turned.copy(corner).applyAxisAngle(X_AXIS, angle);
      turned.subVectors(corner, turned).applyAxisAngle(Y_AXIS, hook.rotation.y);
      hook.position.copy(base).add(turned);
    };
    return {
      ease(k) {
        tilt(deg(a.degrees) * k);
      },
      off() {
        hook.rotation.x = 0;
        hook.position.copy(base);
      },
    };
  },

  looseHandle({ view }, a) {
    const door = view.doors[a.door - 1];
    return {
      ease(k) {
        door.leverPivot.rotation.x = -deg(38) * k;
      },
      off() {
        door.leverPivot.rotation.x = 0;
      },
    };
  },

  lightOut({ view, frame }, a) {
    const light = view.lights[a.light - 1];
    const lit = light.mesh.material.color.getHex();
    light.mesh.material.color.set('#55585b');
    // Shade the module under the dead light.
    const { W, H, M } = CORRIDOR;
    const shadeMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false });
    const shade = new THREE.Group();
    const onFloor = new THREE.Mesh(new THREE.PlaneGeometry(W, M).rotateX(-Math.PI / 2), shadeMat);
    onFloor.position.set(0, 0.004, 0);
    const onLeft = new THREE.Mesh(new THREE.PlaneGeometry(M, H).rotateY(Math.PI / 2), shadeMat);
    onLeft.position.set(-W / 2 + 0.1, H / 2, 0);
    const onRight = new THREE.Mesh(new THREE.PlaneGeometry(M, H).rotateY(-Math.PI / 2), shadeMat);
    onRight.position.set(W / 2 - 0.1, H / 2, 0);
    const onCeiling = new THREE.Mesh(new THREE.PlaneGeometry(W, M).rotateX(Math.PI / 2), shadeMat);
    onCeiling.position.set(0, H - 0.06, 0);
    shade.add(onFloor, onLeft, onRight, onCeiling);
    shade.position.z = -light.s;
    frame.add(shade);
    return () => {
      light.mesh.material.color.setHex(lit);
      frame.remove(shade);
      shade.children.forEach((m) => m.geometry.dispose());
      shadeMat.dispose();
    };
  },

  cameraDroop({ view }, a) {
    const cam = view.cameras[a.camera - 1];
    return {
      ease(k) {
        cam.head.rotation.x = cam.restPitch + (1.45 - cam.restPitch) * k;
      },
      off() {
        cam.head.rotation.x = cam.restPitch;
      },
    };
  },

  falseExit({ view, corridor }) {
    corridor.setFalseExit(view.dir);
    return () => corridor.setFalseExit(0);
  },

  // --- Things added to the loop, in its frame. ---
  bloodPool: (ctx, a) => added(ctx, a, PROPS.bloodPool(a.x, a.s)),
  penny: (ctx, a) => added(ctx, a, PROPS.penny(a.x, a.s)),
  threeSigns: (ctx, a) => added(ctx, a, PROPS.threeSigns(a.s)),
  chair: (ctx, a) => added(ctx, a, PROPS.chair(a.x, a.s)),
  balloon: (ctx, a) => added(ctx, a, PROPS.balloon(a.x, a.s)),
  teddy: (ctx, a) => added(ctx, a, PROPS.teddy(a.x, a.s)),
  suitcase: (ctx, a) => added(ctx, a, PROPS.suitcase(a.x, a.s)),
  plant: (ctx, a) => added(ctx, a, PROPS.plant(a.x, a.s)),
  clock: (ctx, a) => added(ctx, a, PROPS.wallClock(a.s)),
  footprints: (ctx, a) => added(ctx, a, PROPS.footprints(a.s)),
  lookUp: (ctx, a) => added(ctx, a, PROPS.lookUpPaint(a.s)),
  ceilingHole: (ctx, a) => added(ctx, a, PROPS.ceilingHole(a.x, a.s)),
  moreLights: (ctx, a) => added(ctx, a, MORE.crowdedLights(a.s, a.spread)),
  floorPattern: (ctx, a) => added(ctx, a, MORE.checkerFloor(a.s, a.len)),
  wallPattern: (ctx, a) => added(ctx, a, MORE.herringboneWall(a.side, a.s, a.len)),
  bloodDrip: (ctx, a) => added(ctx, a, MORE.bloodDrip(a.side, a.s)),
  eyes: (ctx, a) => added(ctx, a, MORE.wallEyes(a.s)),
  cameras: (ctx, a) => added(ctx, a, MORE.cameraBunch(a.side, a.s)),
  handprints: (ctx, a) => added(ctx, a, MORE.handprints(a.side, a.s)),
  floorHole(ctx, a) {
    // As deep as it looks.
    let got = false;
    return {
      ...added(ctx, a, MORE.floorHole(a.x, a.s)),
      update(dt, p) {
        if (p && Math.hypot(p.x - a.x, p.s - a.s) < EDGE) got = true;
      },
      caught: () => (got ? 'fell' : ''),
      at: () => ({ x: a.x, s: a.s }),
    };
  },
  facingWall: (ctx, a) => added(ctx, a, MORE.facingWall(facingSpots(a), a.notice)),
  caution: (ctx, a) => added(ctx, a, MORE.cautionSign(a.x, a.s, a.lines)),

  tinyDoor(ctx, a) {
    // A copy of a real door (sharing its geometry and materials), shrunk, on the left wall.
    // Its frame faces +x like any door on the left wall.
    const copy = ctx.view.doors[0].group.clone();
    copy.position.set(-CORRIDOR.W / 2, 0, -a.s);
    copy.rotation.set(0, 0, 0);
    copy.scale.setScalar(a.height / 2.15);
    const hardware = PROPS.doorHardware(copy);
    ctx.frame.add(copy);
    return {
      off() {
        ctx.frame.remove(copy);
        hardware.dispose();
      },
      solids: anomalySolids(a),
    };
  },

  child({ frame }, a) {
    // Face to the left wall, perfectly still. Close enough, and the head slowly turns.
    const person = makePerson(PEOPLE.child(a.look || 0));
    const BODY = Math.PI / 2; // facing -x, the left wall
    person.group.position.set(a.x, 0, -a.s);
    person.group.rotation.y = BODY;
    person.setWalk(0, 0);
    person.setHeadPitch(0.15);
    frame.add(person.group);
    let noticed = false;
    let yaw = 0;
    return {
      update(dt, player) {
        if (!player) return;
        const dx = player.x - a.x;
        const dz = -player.s + a.s;
        if (!noticed && Math.hypot(dx, dz) < a.notice) noticed = true;
        if (!noticed) return;
        // A person faces -z turned by their yaw; this yaw would face the player.
        const want = clamp(wrapAngle(Math.atan2(-dx, -dz) - BODY), -1.3, 1.3);
        yaw += clamp(want - yaw, -0.45 * dt, 0.45 * dt);
        person.setHeadYaw(yaw);
        person.setHeadPitch(0.15 * (1 - Math.abs(yaw) / 1.3));
      },
      off() {
        frame.remove(person.group);
        person.dispose(); // its materials; people share their geometry for the page's lifetime
      },
      solids: anomalySolids(a),
    };
  },

  // --- Changes to the corridor's own things, taken from the view. ---
  blueDoor({ view }, a) {
    const leaf = view.doors[a.door - 1].leaf;
    const was = leaf.material;
    const blue = PROPS.blueLeafMaterials(Array.isArray(was) ? was[0].map : null);
    leaf.material = blue.mats;
    return () => {
      leaf.material = was;
      blue.dispose();
    };
  },

  openDoor(ctx, a) {
    const leaf = openLeaf(ctx, a);
    return { off: leaf.off, solids: anomalySolids(a, ctx.view) };
  },

  doorAjar(ctx, a) {
    // Open a hand's width, and still moving a little, as if somebody had just let go.
    const leaf = openLeaf(ctx, a);
    let t = 0;
    return {
      update(dt) {
        t += dt;
        leaf.pivot.rotation.y = deg(a.degrees + 2.5 * Math.sin(t * 1.3) * (0.6 + 0.4 * Math.sin(t * 0.37)));
      },
      off: leaf.off,
      solids: anomalySolids(a, ctx.view),
    };
  },

  fingers(ctx, a) {
    // Open a crack, and fingers round its edge. They slip back inside when the player comes
    // within `notice` metres. Come within REACH of the gap and the door opens. (Along the far
    // wall nobody is within reach.)
    const leaf = openLeaf(ctx, a);
    const hand = MORE.fingers(LEAF.width, a.y);
    leaf.pivot.add(hand.group);
    const door = doorOf(ctx.view, a);
    const arms = LETHAL.reach(); // put in the doorway only when they are needed
    const at = { x: wallX(door.side, 0.2), s: door.s - LEAF.half };
    let going = false;
    let got = false;
    return {
      update(dt, player) {
        const far = player ? Math.hypot(player.x - at.x, player.s - at.s) : Infinity;
        if (far < a.notice) going = true;
        if (far < REACH) got = true;
        if (going && hand.out > 0) hand.setOut(hand.out - dt / 0.35);
      },
      caught: () => (got ? 'handed' : ''),
      take(k) {
        if (!arms.group.parent) door.group.add(arms.group);
        hand.setOut(0);
        leaf.pivot.rotation.y = deg(a.degrees + (85 - a.degrees) * Math.min(1, k * 4));
        arms.setOut(k < 0.2 ? 0 : k < 0.5 ? (k - 0.2) / 0.3 : 1 - (k - 0.5) * 1.6); // out, and back with you
      },
      at: () => ({ x: door.side * (CORRIDOR.W / 2 + 0.2), s: door.s }),
      off() {
        leaf.pivot.remove(hand.group);
        door.group.remove(arms.group);
        hand.dispose();
        arms.dispose();
        leaf.off();
      },
    };
  },

  // Nothing to look at but the prints: the sound of somebody a few metres behind, a moment
  // after each of your own steps. Every step you take further in, they are a little nearer;
  // stand still and they come on. Turn back and they stop.
  stepsBehind({ frame }, a) {
    const trail = LETHAL.printTrail();
    frame.add(trail.group);
    let gap = STEPS.far;
    let deepest = a.from;
    let walked = 0; // since their last step
    let wait = -1; // seconds to their next step
    let still = 0;
    let right = false;
    let last = null;
    let got = false;
    let heard = [];
    const step = (p) => {
      right = !right;
      const s = p.s - gap;
      if (s > 0.3) trail.put(p.x * 0.8, s, true, right);
      heard.push(clamp(1 - gap / (STEPS.far + 1), 0.15, 1));
    };
    return {
      update(dt, p) {
        if (!p || got) return;
        const on = last ? p.s - last.s : 0;
        last = { ...p };
        if (Math.abs(p.x) > CORRIDOR.W / 2 || Math.abs(on) > 1) return; // round a corner, or moved by the hallway
        if (wait >= 0) {
          wait -= dt;
          if (wait < 0) step(p);
        }
        if (p.s < deepest - STEPS.giveUp) return; // on the way back out: they let you
        if (p.s > deepest) {
          gap -= (p.s - deepest) * STEPS.gain;
          deepest = p.s;
        }
        if (deepest <= a.from) return;
        if (on > 0.0005) {
          still = 0;
          walked += on;
          if (walked > STEPS.stride) {
            walked = 0;
            wait = 0.22;
          }
        } else {
          still += dt;
          if (still > 0.6) {
            still = 0;
            gap -= STEPS.creep;
            step(p);
          }
        }
        if (gap < 0.45) got = true;
      },
      caught: () => (got ? 'instep' : ''),
      at: () => (last ? { x: last.x, s: last.s - 2 } : null),
      // The steps since the last time it was asked: how near each was, 0..1.
      sounds() {
        const out = heard;
        heard = [];
        return out;
      },
      off() {
        frame.remove(trail.group);
        trail.dispose();
      },
    };
  },

  crawler(ctx, a) {
    const thing = LETHAL.crawler(a.x, a.s);
    const made = added(ctx, a, thing);
    let got = false;
    const look = made.update;
    made.update = (dt, p) => {
      look(dt, p);
      if (p && Math.abs(p.x) < CORRIDOR.W / 2 && Math.abs(p.s - (a.s - 0.35)) < 0.75) got = true;
    };
    made.caught = () => (got ? 'overhead' : '');
    made.take = (k) => thing.setDrop(Math.min(1, k * 3));
    made.at = () => ({ x: a.x, s: a.s, up: true });
    return made;
  },

  // --- Whole things about the corridor that are not as they were at EXIT 0 ---
  handleGone({ view }, a) {
    const door = view.doors[a.door - 1];
    door.handle.visible = false;
    return () => {
      door.handle.visible = true;
    };
  },
  handleOther({ view }, a) {
    const { handle } = view.doors[a.door - 1];
    const z = handle.position.z;
    handle.position.z = -z;
    handle.scale.z = -1;
    return () => {
      handle.position.z = z;
      handle.scale.z = 1;
    };
  },
  posterFlip({ view }, a) {
    const { picture } = view.posters[a.poster - 1];
    picture.rotation.x = Math.PI;
    return () => {
      picture.rotation.x = 0;
    };
  },
  posterEmpty({ view }, a) {
    const { picture } = view.posters[a.poster - 1];
    picture.visible = false;
    return () => {
      picture.visible = true;
    };
  },
  frameLow({ view }, a) {
    const { group } = view.posters[a.poster - 1];
    const y = group.position.y;
    group.position.y = y - a.drop;
    return () => {
      group.position.y = y;
    };
  },
  cameraWall({ view }, a) {
    const { head } = view.cameras[a.camera - 1];
    const y = head.rotation.y;
    head.rotation.y = y - 1.75;
    return () => {
      head.rotation.y = y;
    };
  },
  cameraGone({ view }, a) {
    const { group } = view.cameras[a.camera - 1];
    group.visible = false;
    return () => {
      group.visible = true;
    };
  },

  posterMissing({ view, frame }, a) {
    const poster = view.posters[a.poster - 1];
    const patch = MORE.posterPatch(poster.side, poster.s);
    poster.group.visible = false;
    frame.add(patch.group);
    return () => {
      frame.remove(patch.group);
      patch.dispose();
      poster.group.visible = true;
    };
  },

  posterEyes(ctx, a) {
    const poster = ctx.view.posters[a.poster - 1];
    poster.picture.visible = false;
    const made = added(ctx, a, MORE.posterEyes(poster.side, poster.s));
    const off = made.off;
    made.off = () => {
      off();
      poster.picture.visible = true;
    };
    return made;
  },

  redLights({ view, frame }, a) {
    // Three lights in a row glowing deep red, and their three modules tinted with them.
    const lights = [a.light - 1, a.light, a.light + 1].map((n) => view.lights[n - 1]);
    const lit = lights.map((l) => l.mesh.material.color.getHex());
    lights.forEach((l) => l.mesh.material.color.set('#ff1d12'));
    const tint = PROPS.darkShade(view.lights[a.light - 1].s, CORRIDOR.M * 3, 0.5, '#a00606');
    frame.add(tint.group);
    return () => {
      lights.forEach((l, i) => l.mesh.material.color.setHex(lit[i]));
      frame.remove(tint.group);
      tint.dispose();
    };
  },

  sidewaysDoor(ctx, a) {
    // A copy of a real door turned a quarter about the wall's normal: its height runs
    // along the wall, from s - 1.075 to s + 1.075, and its middle is at `y`.
    const copy = ctx.view.doors[0].group.clone();
    copy.rotation.set(-Math.PI / 2, 0, 0);
    copy.scale.setScalar(1);
    copy.position.set(-CORRIDOR.W / 2, a.y, -(a.s - DOOR_MID));
    const hardware = PROPS.doorHardware(copy);
    ctx.frame.add(copy);
    return () => {
      ctx.frame.remove(copy);
      hardware.dispose();
    };
  },

  manyPosters({ view, frame }, a) {
    // The same poster nine times, three by three, on the right wall. The copies share the
    // corridor's geometry and materials, so there is nothing of theirs to free.
    const copies = [];
    for (let row = 0; row < 3; row++) {
      for (let col = -1; col <= 1; col++) {
        const hook = view.posters[0].group.clone();
        hook.rotation.set(0, 0, 0); // built for the right wall
        hook.scale.set(1, 1, 1);
        hook.visible = true;
        hook.position.set(CORRIDOR.W / 2, MANY_POSTERS.top - row * MANY_POSTERS.rowStep, -(a.s + col * MANY_POSTERS.colStep));
        frame.add(hook);
        copies.push(hook);
      }
    }
    return () => copies.forEach((h) => frame.remove(h));
  },

  giantPoster({ view }, a) {
    // Scaled up and down the wall (not out of it) so the frame runs floor to ceiling.
    const hook = view.posters[a.poster - 1].group;
    const y = hook.position.y;
    const k = (CORRIDOR.H - 0.04) / POSTER.h;
    hook.scale.set(1, k, k);
    hook.position.y = 0.02 + (POSTER.top + POSTER.h) * k;
    return () => {
      hook.scale.set(1, 1, 1);
      hook.position.y = y;
    };
  },

  hangingCamera({ view }, a) {
    const cam = view.cameras[a.camera - 1];
    const hang = PROPS.hangingCamera(cam.head);
    cam.head.visible = false;
    cam.group.add(hang.pivot);
    return {
      update: hang.update,
      solids: anomalySolids(a, view),
      off() {
        cam.group.remove(hang.pivot);
        cam.head.visible = true;
        hang.dispose();
      },
    };
  },

  darkStretch({ view, frame }, a) {
    // Three lights in a row out, and their three modules in shade.
    const lights = [a.light - 1, a.light, a.light + 1].map((n) => view.lights[n - 1]);
    const lit = lights.map((l) => l.mesh.material.color.getHex());
    lights.forEach((l) => l.mesh.material.color.set('#4a4d50'));
    const shade = PROPS.darkShade(view.lights[a.light - 1].s, CORRIDOR.M * 3);
    frame.add(shade.group);
    return () => {
      lights.forEach((l, i) => l.mesh.material.color.setHex(lit[i]));
      frame.remove(shade.group);
      shade.dispose();
    };
  },
};

// The door leaf, as corridor.js builds it: how far its corridor face stands out of the
// wall, its thickness, and half its width.
// How near the gap of a door with fingers round it is near enough.
const REACH = 1.32;
// How near the middle of the hole your feet have to be.
const EDGE = 0.46;
// Somebody behind you: metres at first, how much nearer for each metre you go on, and for each
// step they take while you stand; how far they let you come back before they give up.
const STEPS = { far: 4.6, gain: 0.27, creep: 0.5, stride: 1.15, giveUp: 0.5 };
const LEAF = { out: 0.065, thick: 0.05, half: 0.46, width: 0.92 };
// The poster frame hangs from its hook: its top this far below the hook, and its height.
const POSTER = { top: 0.02, h: 0.8 };
// Where a door's middle is above the floor (its frame is 2.15 m tall).
const DOOR_MID = 1.075;
// manyPosters: hook heights from the top row down, and the step between columns.
const MANY_POSTERS = { top: 2.75, rowStep: 0.85, colStep: 0.75 };
// facingWall: where each of the three stands, from the data's middle one.
const facingSpots = (a) => [-1, 0, 1].map((k) => ({ x: a.x, s: a.s + k * 0.52 }));

// Swing a door's leaf open `a.degrees` into the corridor on its far hinge, with black
// behind it. In the door's own frame +x points into the corridor and +z toward the start
// of the loop, whichever wall it is on. Returns { pivot, off }: turn the pivot about y to
// move the leaf; things added to the pivot move with it.
function openLeaf({ view, corridor }, a) {
  const door = view.doors[a.door - 1];
  const pivot = new THREE.Group();
  pivot.position.set(LEAF.out, 0, -LEAF.half);
  pivot.rotation.y = deg(a.degrees); // turns +z (along the wall, toward the start) toward +x
  const leaf = new THREE.Mesh(door.leaf.geometry, door.leaf.material);
  leaf.position.set(-LEAF.thick / 2, door.leaf.position.y, LEAF.half);
  const handle = door.handle.clone();
  handle.position.set(door.handle.position.x - LEAF.out, door.handle.position.y, door.handle.position.z + LEAF.half);
  pivot.add(leaf, handle);
  door.group.add(pivot);
  door.leaf.visible = false;
  door.handle.visible = false;
  const black = PROPS.doorVoid(door.group);
  const restoreHardware = hideDoorHardware(corridor, door);
  return {
    pivot,
    off() {
      door.group.remove(pivot, black.mesh);
      door.leaf.visible = true;
      door.handle.visible = true;
      black.dispose();
      restoreHardware();
    },
  };
}

// Something built by ./anomalyProps.js, added to the loop's frame.
function added({ frame }, a, prop) {
  frame.add(prop.group);
  return {
    update: prop.update,
    off() {
      frame.remove(prop.group);
      prop.dispose();
    },
    solids: anomalySolids(a),
  };
}

// The corridor's deadbolts and slots are one set of instanced meshes, not part of each door.
// Hide the ones on this door (they would float in the air with it open); returns the undo.
function hideDoorHardware(corridor, door) {
  const at = door.group.position;
  const hidden = [];
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const mesh of corridor.group.children) {
    if (!mesh.isInstancedMesh) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      if (Math.abs(p.x - at.x) > 0.2 || Math.abs(p.z - at.z) > 0.6) continue;
      hidden.push({ mesh, i, matrix: m.clone() });
      mesh.setMatrixAt(i, none);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return () => {
    for (const h of hidden) {
      h.mesh.setMatrixAt(h.i, h.matrix);
      h.mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

// Where each anomaly is, in loop-local terms: [x, y, s, half], where `half` is half its
// extent along the loop (0.6 if not given). Things added to the loop carry x and s in their
// data; changes to the corridor's own things take them from the layout.
const doorOf = (v, a) => v.doors[a.door - 1];
const placed = (y, half) => (v, a) => [a.x ?? 0, y, a.s, half];
const WHERE = {
  hair: (v, a) => [wallX(doorOf(v, a).side, 0.5), 0.02, doorOf(v, a).s + 0.35],
  looseHandle: (v, a) => [wallX(doorOf(v, a).side, 0.09), 1.0, doorOf(v, a).s - 0.3],
  // Hanging by a corner, the frame's bottom swings out past its own width.
  crookedFrame: (v, a) => [wallX(v.posters[a.poster - 1].side, 0.03), 1.55, v.posters[a.poster - 1].s, 0.7],
  lightOut: (v, a) => [0, CORRIDOR.H - 0.05, v.lights[a.light - 1].s],
  cameraDroop: (v, a) => [wallX(v.cameras[a.camera - 1].side, 0.1), CORRIDOR.H - 0.2, v.cameras[a.camera - 1].s],
  falseExit: () => [wallX(CORRIDOR.FALSE_EXIT.side, 0), 1.2, (CORRIDOR.FALSE_EXIT.s0 + CORRIDOR.FALSE_EXIT.s1) / 2],
  bloodPool: placed(0, 1.0),
  penny: placed(0.02, 0.3),
  threeSigns: (v, a) => [0, 2.4, a.s, 3.1],
  chair: placed(0.45, 0.4),
  balloon: placed(1.75, 0.5),
  teddy: placed(0.25, 0.4),
  suitcase: placed(0.4, 0.4),
  plant: placed(0.8, 0.5),
  clock: (v, a) => [wallX(1, 0.05), 1.95, a.s, 0.4],
  footprints: (v, a) => [-0.6, 0.5, a.s, 3.4],
  lookUp: (v, a) => [wallX(-1, 0), 1.35, a.s, 0.8],
  ceilingHole: (v, a) => [a.x, CORRIDOR.H, a.s + 0.15, 0.8],
  tinyDoor: (v, a) => [wallX(-1, 0), 0.3, a.s, 0.3],
  child: placed(1.1, 0.4),
  blueDoor: (v, a) => [wallX(doorOf(v, a).side, 0.05), 1.0, doorOf(v, a).s],
  openDoor: (v, a) => [wallX(doorOf(v, a).side, 0.5), 1.0, doorOf(v, a).s],
  giantPoster: (v, a) => [wallX(v.posters[a.poster - 1].side, 0.03), 1.4, v.posters[a.poster - 1].s, 1.1],
  hangingCamera: (v, a) => [wallX(v.cameras[a.camera - 1].side, 0.1), 1.6, v.cameras[a.camera - 1].s, 0.5],
  darkStretch: threeLights,
  redLights: threeLights,
  doorAjar: (v, a) => [wallX(doorOf(v, a).side, 0.3), 1.0, doorOf(v, a).s],
  fingers: (v, a) => [wallX(doorOf(v, a).side, 0.15), a.y, doorOf(v, a).s],
  posterMissing: (v, a) => [wallX(v.posters[a.poster - 1].side, 0.01), 1.55, v.posters[a.poster - 1].s, 0.45],
  posterEyes: (v, a) => [wallX(v.posters[a.poster - 1].side, 0.04), 1.6, v.posters[a.poster - 1].s, 0.45],
  // The hanging ones reach back toward the start by up to their length.
  moreLights: (v, a) => [0, CORRIDOR.H - 0.3, a.s, (a.spread ?? 3) + 1.6],
  floorPattern: (v, a) => [0, 0, a.s, (a.len ?? 7) / 2],
  wallPattern: (v, a) => [wallX(a.side, 0), 1.4, a.s, (a.len ?? 5) / 2],
  bloodDrip: (v, a) => [wallX(a.side, 0.05), 1.6, a.s, 0.8],
  eyes: (v, a) => [wallX(-1, 0.1), 1.8, a.s, 1.15],
  cameras: (v, a) => [wallX(a.side, 0.2), 2.3, a.s, 1.1],
  handprints: (v, a) => [wallX(a.side, 0), 1.25, a.s, 1.15],
  floorHole: placed(0, 0.85),
  stepsBehind: placed(0, 1),
  crawler: placed(CORRIDOR.H - 0.1, 1.25),
  handleGone: (v, a) => [wallX(doorOf(v, a).side, 0.09), 1.0, doorOf(v, a).s - 0.3],
  handleOther: (v, a) => [wallX(doorOf(v, a).side, 0.09), 1.0, doorOf(v, a).s],
  posterFlip: (v, a) => [wallX(v.posters[a.poster - 1].side, 0.03), 1.55, v.posters[a.poster - 1].s],
  posterEmpty: (v, a) => WHERE.posterFlip(v, a),
  frameLow: (v, a) => [wallX(v.posters[a.poster - 1].side, 0.03), 1.55 - a.drop, v.posters[a.poster - 1].s],
  cameraWall: (v, a) => WHERE.cameraDroop(v, a),
  cameraGone: (v, a) => WHERE.cameraDroop(v, a),
  facingWall: placed(1.6, 0.52 + 0.4),
  sidewaysDoor: (v, a) => [wallX(-1, 0), a.y, a.s, 1.15],
  caution: placed(0.5, 0.4),
  manyPosters: (v, a) => [wallX(1, 0.03), 1.6, a.s, MANY_POSTERS.colStep + 0.35],
};

// The light `a.light` and one either side; their three modules.
function threeLights(v, a) {
  const mid = v.lights[a.light - 1];
  if (!v.lights[a.light - 2] || !v.lights[a.light]) throw new Error('needs a light either side');
  return [0, CORRIDOR.H - 0.05, mid.s, (CORRIDOR.M * 3) / 2];
}

// Which part of the corridor each type points at, so bad data is caught before play.
const TARGETS = {
  hair: ['door', 'doors'],
  looseHandle: ['door', 'doors'],
  crookedFrame: ['poster', 'posters'],
  lightOut: ['light', 'lights'],
  cameraDroop: ['camera', 'cameras'],
  blueDoor: ['door', 'doors'],
  openDoor: ['door', 'doors'],
  giantPoster: ['poster', 'posters'],
  hangingCamera: ['camera', 'cameras'],
  darkStretch: ['light', 'lights'],
  redLights: ['light', 'lights'],
  doorAjar: ['door', 'doors'],
  fingers: ['door', 'doors'],
  posterMissing: ['poster', 'posters'],
  posterEyes: ['poster', 'posters'],
  handleGone: ['door', 'doors'],
  handleOther: ['door', 'doors'],
  posterFlip: ['poster', 'posters'],
  posterEmpty: ['poster', 'posters'],
  frameLow: ['poster', 'posters'],
  cameraWall: ['camera', 'cameras'],
  cameraGone: ['camera', 'cameras'],
};

// What nobody can walk through, as loop-local circles { x, s, r }. From data alone.
const SOLIDS = {
  chair: (v, a) => [{ x: a.x, s: a.s, r: 0.33 }],
  balloon: (v, a) => [{ x: a.x, s: a.s, r: 0.32 }],
  teddy: (v, a) => [{ x: a.x, s: a.s, r: 0.25 }],
  suitcase: (v, a) => [{ x: a.x, s: a.s, r: 0.36 }],
  plant: (v, a) => [{ x: a.x, s: a.s, r: 0.32 }],
  child: (v, a) => [{ x: a.x, s: a.s, r: 0.25 }],
  facingWall: (v, a) => facingSpots(a).map((p) => ({ ...p, r: 0.27 })),
  caution: (v, a) => [{ x: a.x, s: a.s, r: 0.34 }],
  doorAjar: (v, a) => SOLIDS.openDoor(v, a),
  // At eye height a step off the wall: without this it would swing through the player's face.
  hangingCamera(v, a) {
    const cam = v.cameras[a.camera - 1];
    return [{ x: cam.side * (CORRIDOR.W / 2 - 0.25), s: cam.s, r: 0.2 }];
  },
  openDoor(v, a) {
    // Circles along the open leaf, from the hinge (at the far side of the doorway) out.
    const d = doorOf(v, a);
    const turn = deg(a.degrees);
    return [0.22, 0.55, 0.88].map((t) => {
      const out = LEAF.out + t * LEAF.width * Math.sin(turn);
      return { x: d.side * (CORRIDOR.W / 2 - out), s: d.s + LEAF.half - t * LEAF.width * Math.cos(turn), r: 0.17 };
    });
  },
};

// Where an anomaly sits in the loop, from its data alone (no scene needed): { x, y, s, half },
// or null if the data points at something the corridor does not have.
export function anomalyPlace(a, layout = corridorLayout(1)) {
  const where = a && WHERE[a.type];
  if (!where) return null;
  try {
    const [x, y, s, half = 0.6] = where(layout, a);
    return Number.isFinite(s) && Number.isFinite(half) ? { x, y, s, half } : null;
  } catch {
    return null;
  }
}

// What of it nobody can walk through: [{ x, s, r }] in loop-local terms (often none).
export function anomalySolids(a, layout = corridorLayout(1)) {
  const solids = a && SOLIDS[a.type];
  return solids ? solids(layout, a) : [];
}

export function createAnomalyFx(corridor, anomaliesById) {
  let off = null;
  let ease = null;
  let tick = null; // the current anomaly's own update(dt, player), if it moves
  let solids = [];
  let one = null; // what the current anomaly's builder returned, if it can do more than show
  let easeT = 1; // 0..1 through easing the current anomaly into place
  let currentId = null;
  let shown = null; // { view, frame } the current anomaly was placed in
  const position = new THREE.Vector3();
  const counts = corridorLayout(1);

  // True if this anomaly id exists, its type is known and it points at a real door, poster...
  function canShow(id) {
    const a = anomaliesById[id];
    if (!a || !TYPES[a.type]) return false;
    if (!anomalyPlace(a, counts)) return false;
    const target = TARGETS[a.type];
    if (!target) return true;
    const n = a[target[0]];
    return Number.isInteger(n) && n >= 1 && n <= counts[target[1]].length;
  }

  function clear() {
    if (off) {
      try {
        off();
      } catch {
        /* keep going: a failed cleanup must not stop the walk */
      }
    }
    off = null;
    ease = null;
    tick = null;
    solids = [];
    one = null;
    easeT = 1;
    currentId = null;
    shown = null;
  }

  return {
    get current() {
      return currentId;
    },
    canShow,
    // Where the anomaly now showing is: loop-local { x, y, s }, or null on a clean loop.
    get local() {
      if (!currentId || !shown) return null;
      const a = anomaliesById[currentId];
      const where = WHERE[a.type];
      if (!where) return null;
      const [x, y, s] = where(shown.view, a);
      return { x, y, s };
    },
    // The same in world space.
    get position() {
      const l = this.local;
      if (!l) return null;
      return shown.frame.localToWorld(position.set(l.x, l.y, -l.s));
    },
    // Show an anomaly (or pass null for a clean loop) in a loop walked in direction `dir`.
    // `frame` is the group holding that loop's own things. Returns true if something shows.
    // `instant` puts it fully in place at once (for things put in place out of sight, as
    // every loop's anomaly is, and for tests).
    set(id, { dir = 1, frame, instant = false } = {}) {
      clear();
      if (!id || !canShow(id) || !frame) return false;
      const view = corridor.view(dir);
      try {
        const made = TYPES[anomaliesById[id].type]({ view, frame, corridor }, anomaliesById[id]);
        off = typeof made === 'function' ? made : made.off;
        ease = typeof made === 'function' ? null : made.ease || null;
        tick = typeof made === 'function' ? null : made.update || null;
        one = typeof made === 'function' ? null : made;
        solids = (one && one.solids) || [];
        easeT = ease && !instant ? 0 : 1;
        if (ease) ease(easeT);
        currentId = id;
        shown = { view, frame };
        frame.updateMatrixWorld(true);
        return true;
      } catch {
        clear();
        return false;
      }
    },
    // Call every frame: eases the current anomaly into place, and moves whatever in it
    // moves. `player` is loop-local { x, s }; without it things that watch the player wait.
    update(dt, player) {
      if (!Number.isFinite(dt)) dt = 0;
      if (ease && easeT < 1) {
        easeT = Math.min(1, easeT + dt / EASE_SECONDS);
        ease(easeT * easeT * (3 - 2 * easeT));
      }
      if (!tick) return;
      const p = player && Number.isFinite(player.x) && Number.isFinite(player.s) ? player : null;
      try {
        tick(dt, p);
      } catch {
        tick = null; // a broken effect stands still rather than stop the walk
      }
    },
    // The ending it has for the player once it has got them, or ''.
    get caught() {
      return one && one.caught ? one.caught() : '';
    },
    // Where it has them by then: loop-local { x, s, up }.
    get grip() {
      return one && one.at ? one.at() : null;
    },
    take(k) {
      if (one && one.take) one.take(k);
    },
    // Steps that are not the player's, since it was last asked: how near each was, 0..1.
    steps: () => (one && one.sounds ? one.sounds() : []),
    // What of the current anomaly nobody can walk through: [{ x, s, r }], loop-local.
    get solids() {
      return solids;
    },
    // True once the current anomaly is fully in place.
    get settled() {
      return easeT >= 1;
    },
    types: Object.keys(TYPES),
  };
}
