import * as THREE from 'three';
import { CORRIDOR } from './corridor.js';

// Shows and hides planted anomalies on the one corridor segment.
// What exists and where is data (src/data/anomalies.js); this file only knows how each
// `type` looks. Every effect returns an `off()` that restores the baseline exactly.

const deg = (d) => (d * Math.PI) / 180;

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

const TYPES = {
  hair(corridor, a) {
    const door = corridor.doors[a.door - 1];
    const hair = questionMarkHair();
    hair.position.set(-CORRIDOR.W / 2 + 0.5, 0.006, -(door.s + 0.35));
    hair.rotation.y = 0.5;
    corridor.group.add(hair);
    return () => {
      corridor.group.remove(hair);
      hair.geometry.dispose();
      hair.material.dispose();
    };
  },

  crookedFrame(corridor, a) {
    const poster = corridor.posters[a.poster - 1];
    poster.group.rotation.x = deg(a.degrees);
    return () => {
      poster.group.rotation.x = 0;
    };
  },

  looseHandle(corridor, a) {
    const door = corridor.doors[a.door - 1];
    door.leverPivot.rotation.x = -deg(38);
    return () => {
      door.leverPivot.rotation.x = 0;
    };
  },

  lightOut(corridor, a) {
    const light = corridor.lights[a.light - 1];
    const lit = light.mesh.material.color.getHex();
    light.mesh.material.color.set('#55585b');
    // Shade the module under the dead light.
    const { W, H, M } = CORRIDOR;
    const shadeMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.26, depthWrite: false });
    const shade = new THREE.Group();
    const onFloor = new THREE.Mesh(new THREE.PlaneGeometry(W, M).rotateX(-Math.PI / 2), shadeMat);
    onFloor.position.set(0, 0.004, 0);
    const onLeft = new THREE.Mesh(new THREE.PlaneGeometry(M, H).rotateY(Math.PI / 2), shadeMat);
    onLeft.position.set(-W / 2 + 0.1, H / 2, 0);
    const onRight = new THREE.Mesh(new THREE.PlaneGeometry(M, H).rotateY(-Math.PI / 2), shadeMat);
    onRight.position.set(W / 2 - 0.05, H / 2, 0);
    const onCeiling = new THREE.Mesh(new THREE.PlaneGeometry(W, M).rotateX(Math.PI / 2), shadeMat);
    onCeiling.position.set(0, H - 0.06, 0);
    shade.add(onFloor, onLeft, onRight, onCeiling);
    shade.position.z = -light.s;
    corridor.group.add(shade);
    return () => {
      light.mesh.material.color.setHex(lit);
      corridor.group.remove(shade);
      shade.children.forEach((m) => m.geometry.dispose());
      shadeMat.dispose();
    };
  },

  cameraDroop(corridor, a) {
    const cam = corridor.cameras[a.camera - 1];
    cam.head.rotation.x = 1.45;
    return () => {
      cam.head.rotation.x = cam.restPitch;
    };
  },

  falseExit(corridor) {
    corridor.setFalseExit(true);
    return () => corridor.setFalseExit(false);
  },
};

// Where each anomaly is, in world space, so Daniel can notice it and Theo can point at it.
const WHERE = {
  hair: (c, a) => [-CORRIDOR.W / 2 + 0.5, 0.02, -(c.doors[a.door - 1].s + 0.35)],
  looseHandle: (c, a) => [-CORRIDOR.W / 2 + 0.09, 1.0, -(c.doors[a.door - 1].s - 0.3)],
  crookedFrame: (c, a) => [CORRIDOR.W / 2 - 0.03, 1.55, -c.posters[a.poster - 1].s],
  lightOut: (c, a) => [0, CORRIDOR.H - 0.05, -c.lights[a.light - 1].s],
  cameraDroop: (c, a) => [c.cameras[a.camera - 1].group.position.x, CORRIDOR.H - 0.2, -c.cameras[a.camera - 1].s],
  falseExit: () => [CORRIDOR.W / 2, 1.2, -(CORRIDOR.FALSE_EXIT.s0 + CORRIDOR.FALSE_EXIT.s1) / 2],
};

// Which part of the corridor each type points at, so bad data is caught before play.
const TARGETS = {
  hair: ['door', 'doors'],
  looseHandle: ['door', 'doors'],
  crookedFrame: ['poster', 'posters'],
  lightOut: ['light', 'lights'],
  cameraDroop: ['camera', 'cameras'],
};

export function createAnomalyFx(corridor, anomaliesById) {
  let off = null;
  let currentId = null;
  const position = new THREE.Vector3();

  // True if this anomaly id exists, its type is known and it points at a real door, poster...
  function canShow(id) {
    const a = anomaliesById[id];
    if (!a || !TYPES[a.type]) return false;
    const target = TARGETS[a.type];
    if (!target) return true;
    const n = a[target[0]];
    return Number.isInteger(n) && n >= 1 && n <= corridor[target[1]].length;
  }

  return {
    get current() {
      return currentId;
    },
    canShow,
    // World position of the anomaly now showing, or null on a clean loop.
    get position() {
      if (!currentId) return null;
      const a = anomaliesById[currentId];
      const where = WHERE[a.type];
      if (!where) return null;
      const [x, y, z] = where(corridor, a);
      return position.set(x, y, z);
    },
    // Pass an anomaly id, or null for a clean loop. Returns true if something is now showing.
    set(id) {
      if (off) {
        try {
          off();
        } catch {
          /* keep going: a failed cleanup must not stop the walk */
        }
      }
      off = null;
      currentId = null;
      if (!id || !canShow(id)) return false;
      try {
        off = TYPES[anomaliesById[id].type](corridor, anomaliesById[id]);
        currentId = id;
        return true;
      } catch {
        off = null;
        return false;
      }
    },
    types: Object.keys(TYPES),
  };
}
