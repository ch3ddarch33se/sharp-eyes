import * as THREE from 'three';
import { CORRIDOR, corridorLayout } from './corridor.js';

// Shows and hides planted anomalies in the loop being walked.
// What exists and where is data (src/data/anomalies.js); this file only knows how each
// `type` looks. Every effect returns an `off()` that restores the baseline exactly, and may
// return an `ease(k)` as well: something that happens in front of the player (an event)
// is eased into place over a moment (k from 0 to 1) rather than snapped.
//
// Everything is placed in loop-local terms: `view` is the corridor as the walker meets it
// (doors, posters, lights and cameras numbered from the start of the loop, each with its
// distance `s` and its `side`), and `frame` is a group whose coordinates are the loop's
// own (x to the walker's right, z = -s). So an anomaly "near the third door" is near the
// third door whichever way the loop is being walked.

const deg = (d) => (d * Math.PI) / 180;
const EASE_SECONDS = 1.5;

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
    const poster = view.posters[a.poster - 1];
    return {
      ease(k) {
        poster.group.rotation.x = deg(a.degrees) * k;
      },
      off() {
        poster.group.rotation.x = 0;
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
};

// Where each anomaly is, in loop-local terms: [x, y, s].
const WHERE = {
  hair: (v, a) => [wallX(v.doors[a.door - 1].side, 0.5), 0.02, v.doors[a.door - 1].s + 0.35],
  looseHandle: (v, a) => [wallX(v.doors[a.door - 1].side, 0.09), 1.0, v.doors[a.door - 1].s - 0.3],
  crookedFrame: (v, a) => [wallX(v.posters[a.poster - 1].side, 0.03), 1.55, v.posters[a.poster - 1].s],
  lightOut: (v, a) => [0, CORRIDOR.H - 0.05, v.lights[a.light - 1].s],
  cameraDroop: (v, a) => [wallX(v.cameras[a.camera - 1].side, 0.1), CORRIDOR.H - 0.2, v.cameras[a.camera - 1].s],
  falseExit: () => [wallX(CORRIDOR.FALSE_EXIT.side, 0), 1.2, (CORRIDOR.FALSE_EXIT.s0 + CORRIDOR.FALSE_EXIT.s1) / 2],
};

// Which part of the corridor each type points at, so bad data is caught before play.
const TARGETS = {
  hair: ['door', 'doors'],
  looseHandle: ['door', 'doors'],
  crookedFrame: ['poster', 'posters'],
  lightOut: ['light', 'lights'],
  cameraDroop: ['camera', 'cameras'],
};

// Where an anomaly sits in the loop, from its data alone (no scene needed): { x, y, s },
// or null if the data points at something the corridor does not have.
export function anomalyPlace(a, layout = corridorLayout(1)) {
  const where = a && WHERE[a.type];
  if (!where) return null;
  try {
    const [x, y, s] = where(layout, a);
    return Number.isFinite(s) ? { x, y, s } : null;
  } catch {
    return null;
  }
}

export function createAnomalyFx(corridor, anomaliesById) {
  let off = null;
  let ease = null;
  let easeT = 1; // 0..1 through easing the current anomaly into place
  let currentId = null;
  let shown = null; // { view, frame } the current anomaly was placed in
  const position = new THREE.Vector3();
  const counts = corridorLayout(1);

  // True if this anomaly id exists, its type is known and it points at a real door, poster...
  function canShow(id) {
    const a = anomaliesById[id];
    if (!a || !TYPES[a.type]) return false;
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
    // Call every frame: eases the current anomaly into place.
    update(dt) {
      if (!ease || easeT >= 1) return;
      easeT = Math.min(1, easeT + dt / EASE_SECONDS);
      ease(easeT * easeT * (3 - 2 * easeT));
    },
    // True once the current anomaly is fully in place.
    get settled() {
      return easeT >= 1;
    },
    types: Object.keys(TYPES),
  };
}
