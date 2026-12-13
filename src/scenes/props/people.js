import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Low-poly people: Theo, the man in the grey coat, and the citizens on the street.
// Every person is a handful of scaled unit boxes plus one squashed sphere for the head,
// so all of them share three geometries and only own their materials.
//
// Facing: a person looks down -Z, their left is -X, origin on the floor between the feet.
// Rotation signs (worked out once, used everywhere below):
//   rotation.x > 0 on a limb hanging down (-Y) swings it forward (-Z)
//   rotation.x > 0 on the head tips the face up, so pitch is applied negated
//   rotation.y > 0 turns -Z toward -X, i.e. to the person's left
//   rotation.z > 0 on a hanging limb moves it toward +X (the person's right)

// --- Shared geometry, kept for the lifetime of the page ---
const BOX = new THREE.BoxGeometry(1, 1, 1);
const HEAD = new THREE.SphereGeometry(0.5, 10, 8);
// Both eyes as one mesh, laid out on a unit head (radius 0.5) and scaled with it.
const EYES = (() => {
  const l = new THREE.BoxGeometry(0.09, 0.11, 0.06).translate(-0.17, 0.05, -0.455);
  const r = new THREE.BoxGeometry(0.09, 0.11, 0.06).translate(0.17, 0.05, -0.455);
  const g = mergeGeometries([l, r]);
  l.dispose();
  r.dispose();
  return g;
})();

const LED_OFF = '#23282c';

function num(v, def) {
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Accept 0x123456 or '#123456'; anything else falls back to the default.
function colour(v, def) {
  return typeof v === 'number' || typeof v === 'string' ? v : def;
}

export function makePerson(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const H = clamp(num(o.height, 1.75), 0.8, 2.3);
  const child = H < 1.5;
  const castShadow = o.castShadow !== false;
  const longCoat = !!o.longCoat;
  const hasBand = !!o.band;
  const face = o.face === 'none' ? 'none' : 'eyes';

  const mats = {
    coat: new THREE.MeshLambertMaterial({ color: colour(o.coat, '#6b7178') }),
    pants: new THREE.MeshLambertMaterial({ color: colour(o.pants, '#3e4146') }),
    skin: new THREE.MeshLambertMaterial({ color: colour(o.skin, '#bfa594') }),
    hair: new THREE.MeshLambertMaterial({ color: colour(o.hair, '#3a332e') }),
    shoes: new THREE.MeshLambertMaterial({ color: colour(o.shoes, '#2b2d30') }),
    eyes: new THREE.MeshLambertMaterial({ color: '#1c1e20' }),
  };
  if (hasBand) {
    mats.band = new THREE.MeshLambertMaterial({ color: '#1f2326' });
    mats.led = new THREE.MeshBasicMaterial({ color: LED_OFF });
  }

  // --- Proportions as fractions of height; children get a bigger head and shorter legs ---
  const headH = H * (child ? 0.16 : 0.13);
  const headW = headH * 0.84;
  const headD = headH * 0.94;
  const hipY = H * (child ? 0.44 : 0.48);
  const neck = H * 0.03;
  const torsoH = H - hipY - neck - headH;
  const torsoW = H * (child ? 0.235 : 0.25);
  const torsoD = H * 0.12;
  const armT = H * 0.055;
  const armLen = H * (child ? 0.31 : 0.33);
  const handLen = H * 0.06;
  const legW = H * 0.075;
  const legD = H * 0.08;
  const shoeH = H * 0.035;
  const shoeL = H * 0.15;
  const legLen = hipY - shoeH;
  const shoulderY = hipY + torsoH - armT * 0.5;
  const shoulderX = torsoW / 2 + armT / 2;
  const hipX = torsoW / 4;

  let meshCount = 0;
  function box(mat, sx, sy, sz, x, y, z, parent) {
    const m = new THREE.Mesh(BOX, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    parent.add(m);
    meshCount++;
    return m;
  }

  const group = new THREE.Group();
  group.name = 'person';
  // Everything hangs off "body" so the walk bob never fights the caller's group.position.
  const body = new THREE.Group();
  group.add(body);

  if (longCoat) {
    // One straight box from shoulders to knees keeps the mesh budget; it is a little deeper
    // than a plain torso so the swinging thighs stay hidden inside it.
    const kneeY = H * 0.28;
    const top = hipY + torsoH;
    box(mats.coat, torsoW * 1.04, top - kneeY, torsoD * 1.2, 0, (top + kneeY) / 2, 0, body);
  } else {
    box(mats.coat, torsoW, torsoH, torsoD, 0, hipY + torsoH / 2, 0, body);
  }

  // --- Head, pivoting at the neck ---
  const head = new THREE.Group();
  head.position.set(0, hipY + torsoH, 0);
  head.rotation.order = 'YXZ'; // turn first, then nod, like a real neck
  body.add(head);
  const headY = neck + headH / 2;
  const skull = new THREE.Mesh(HEAD, mats.skin);
  skull.scale.set(headW, headH, headD);
  skull.position.y = headY;
  skull.castShadow = castShadow;
  head.add(skull);
  meshCount++;
  box(mats.hair, headW * 1.06, headH * 0.45, headD * 1.06, 0, headY + headH * 0.3, headD * 0.03, head);
  if (face === 'eyes') {
    const eyes = new THREE.Mesh(EYES, mats.eyes);
    eyes.scale.set(headW, headH, headD);
    eyes.position.y = headY;
    eyes.castShadow = castShadow;
    head.add(eyes);
    meshCount++;
  }

  // --- Arms, pivoting at the shoulders ---
  function makeArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * shoulderX, shoulderY, 0);
    body.add(arm);
    box(mats.coat, armT, armLen, armT * 1.05, 0, -armLen / 2, 0, arm);
    box(mats.skin, armT * 0.8, handLen, armT * 0.9, 0, -armLen - handLen / 2, 0, arm);
    return arm;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  let led = null;
  if (hasBand) {
    const bandW = armT * 1.18;
    const bandH = H * 0.03;
    box(mats.band, bandW, bandH, bandW, 0, -armLen + bandH * 0.4, 0, armL);
    // LED on the outer side of the left wrist, where someone beside them would see it.
    const s = H * 0.012;
    led = box(mats.led, s, s, s * 1.4, -bandW / 2 - s * 0.3, -armLen + bandH * 0.4, 0, armL);
    led.castShadow = false; // too small to matter, and a glowing thing should not cast
  }

  // --- Legs, pivoting at the hips; shoes sit a little forward of the shin ---
  function makeLeg(side) {
    const leg = new THREE.Group();
    leg.position.set(side * hipX, hipY, 0);
    body.add(leg);
    box(mats.pants, legW, legLen, legD, 0, -legLen / 2, 0, leg);
    box(mats.shoes, legW * 0.95, shoeH, shoeL, 0, -legLen - shoeH / 2, -shoeL * 0.22, leg);
    return leg;
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // --- Posing ---
  const override = { L: false, R: false };
  let walkArmL = 0;
  let walkArmR = 0;
  const swingLeg = 0.45;
  const swingArm = 0.32;
  const bob = H * 0.012;

  const person = {
    group,
    height: H,
    head,
    armL,
    armR,
    legL,
    legR,
    meshCount,
    setHeadPitch(rad) {
      // Positive means looking down, which is a negative X rotation for a -Z face.
      head.rotation.x = -clamp(num(rad, 0), -1.1, 1.1);
    },
    setHeadYaw(rad) {
      head.rotation.y = clamp(num(rad, 0), -1.3, 1.3);
    },
    setWalk(phase, amount = 1) {
      const p = num(phase, 0);
      const a = clamp(num(amount, 1), 0, 1);
      const s = Math.sin(p);
      // Left leg forward at phase PI/2, with the right arm forward to balance it.
      legL.rotation.x = s * swingLeg * a;
      legR.rotation.x = -s * swingLeg * a;
      walkArmL = -s * swingArm * a;
      walkArmR = s * swingArm * a;
      if (!override.L) armL.rotation.set(walkArmL, 0, 0);
      if (!override.R) armR.rotation.set(walkArmR, 0, 0);
      // Lowest when the legs are spread, highest as they pass each other.
      body.position.y = -Math.abs(s) * bob * a;
    },
    setArmRaise(side, forward, out) {
      const arm = side === 'L' ? armL : side === 'R' ? armR : null;
      if (!arm) return;
      const f = clamp(num(forward, 0), -1.2, 3.0);
      const w = clamp(num(out, 0), -0.5, 1.6);
      override[side] = true;
      // Outward is -X for the left arm and +X for the right.
      arm.rotation.set(f, 0, side === 'L' ? -w : w);
    },
    clearArm(side) {
      if (side === 'L') {
        override.L = false;
        armL.rotation.set(walkArmL, 0, 0);
      } else if (side === 'R') {
        override.R = false;
        armR.rotation.set(walkArmR, 0, 0);
      }
    },
    setBandLight(color) {
      if (!led) return;
      if (color === null || color === undefined || color === false) {
        mats.led.color.set(LED_OFF);
      } else if (typeof color === 'string' || typeof color === 'number') {
        mats.led.color.set(color);
      }
    },
    dispose() {
      for (const key in mats) mats[key].dispose();
    },
  };
  return person;
}

// --- Presets: plain option objects for makePerson ---

// Muted, desaturated palettes for the citizens; nothing warm enough to read as red or orange.
const COATS = ['#6b7178', '#5d6670', '#646a60', '#77746c', '#555b63', '#6e6a73', '#5a5f58', '#7a7e80', '#4f5660'];
const PANTS = ['#3e4146', '#45474a', '#383c42', '#4a4b47', '#34373b', '#50524f'];
const SKINS = ['#bfa594', '#a88a74', '#8a6d58', '#cbb6a6', '#6f5748', '#b09684'];
const HAIRS = ['#3a332e', '#2a2725', '#5b5148', '#6e675f', '#1f1e1d', '#4a3f36', '#8a8580'];
const SHOES = ['#2b2d30', '#38352f', '#25282b', '#3d3f42'];

function idx(i) {
  return Math.abs(Math.floor(num(i, 0)));
}

// Different strides per list so neighbouring citizens do not repeat whole outfits.
function pick(list, n, stride) {
  return list[(n * stride + (n >> 2)) % list.length];
}

export const PEOPLE = {
  theo: {
    height: 1.38,
    coat: '#5f7489',
    pants: '#383c42',
    hair: '#3f3129',
    skin: '#c4ab99',
    band: true,
  },
  daniel: {
    height: 1.76,
    coat: '#56605a',
    pants: '#3d4044',
    hair: '#2f2a26',
    band: true,
  },
  greyCoat: {
    height: 1.78,
    coat: '#7c7f82',
    pants: '#45474a',
    hair: '#6b6259',
    longCoat: true,
    band: false,
  },
  adult(i) {
    const n = idx(i);
    return {
      height: 1.6 + ((n * 37) % 27) / 100,
      coat: pick(COATS, n, 5),
      pants: pick(PANTS, n, 7),
      skin: pick(SKINS, n, 5),
      hair: pick(HAIRS, n, 3),
      shoes: pick(SHOES, n, 3),
      longCoat: n % 3 === 0,
      band: true,
    };
  },
  child(i) {
    const n = idx(i);
    return {
      height: 1.12 + ((n * 23) % 31) / 100,
      coat: pick(COATS, n, 4),
      pants: pick(PANTS, n, 5),
      skin: pick(SKINS, n, 7),
      hair: pick(HAIRS, n, 2),
      shoes: pick(SHOES, n, 5),
      band: true,
    };
  },
};
