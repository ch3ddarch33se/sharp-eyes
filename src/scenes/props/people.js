import * as THREE from 'three';
import { lookFor } from '../../game/looks.js';
import { HEAD, FACE, HAIR, HAIR_STYLES, BEARD, GLASSES, SKIRT, TORSO, LIMB, HAND, LEG, SHOE } from './headShapes.js';

// Low-poly people: Theo, the man in the grey coat, and the citizens on the street.
// Every person is a handful of scaled unit shapes (headShapes.js: a rounded torso, sleeves,
// legs, hands, shoes, a head), so all of them share geometry and only own their materials.
//
// Facing: a person looks down -Z, their left is -X, origin on the floor between the feet.
// Rotation signs (worked out once, used everywhere below):
//   rotation.x > 0 on a limb hanging down (-Y) swings it forward (-Z)
//   rotation.x > 0 on the head tips the face up, so pitch is applied negated
//   rotation.y > 0 turns -Z toward -X, i.e. to the person's left
//   rotation.z > 0 on a hanging limb moves it toward +X (the person's right)

// --- Shared geometry, kept for the lifetime of the page ---
const BOX = new THREE.BoxGeometry(1, 1, 1);
const LED_OFF = '#23282c';
// For the shapes with shading baked into their vertex colours (headShapes.js).
const shaded = (color) => new THREE.MeshLambertMaterial({ color, vertexColors: true });

function num(v, def) {
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Accept 0x123456 or '#123456'; anything else falls back to the default.
function colour(v, def) {
  return isColour(v) ? v : def;
}
const isColour = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '');

// What is worn on top decides how far down the torso goes and how wide it is. A skirt or a
// dress adds a SKIRT below; 'long' is the long coat, shoulders to knees.
const TOPS = ['coat', 'raincoat', 'long', 'jacket', 'sweater', 'hoodie', 'dress', 'overalls', 'uniform', 'shirt'];
// An old-style `longCoat` still wins, either way, so { ...look, longCoat: true } works.
export function topOf(o) {
  const top = TOPS.includes(o.top) ? o.top : 'shirt';
  if (o.longCoat === true) return 'long';
  if (o.longCoat === false && top === 'long') return 'coat';
  return top;
}

// Proportions as fractions of height, shared with the crowd (crowd.js) so both build exactly
// the same body. Children get a bigger head and shorter legs; build 0..1 runs from slight to
// broad (0.5 is the old, middle size); stoop 0..1 leans an old back forward from the hips.
export function bodySizes(o = {}) {
  const H = clamp(num(o.height, 1.75), 0.8, 2.3);
  const child = H < 1.5;
  const b = clamp(num(o.build, 0.5), 0, 1) - 0.5;
  const wide = 1 + b * 0.24;
  const thick = 1 + b * 0.16;
  const headH = H * (child ? 0.16 : 0.13);
  const hipY = H * (child ? 0.44 : 0.48);
  const neck = H * 0.03;
  const torsoH = H - hipY - neck - headH;
  const torsoW = H * (child ? 0.235 : 0.25) * wide;
  const torsoD = H * 0.12 * thick;
  const armT = H * 0.055 * thick;
  const armLen = H * (child ? 0.31 : 0.33);
  const shoeH = H * 0.035;
  const lean = clamp(num(o.stoop, 0), 0, 1) * 0.16;
  const d = {
    H,
    child,
    headH,
    headW: headH * 0.84,
    headD: headH * 0.94,
    hipY,
    neck,
    torsoH,
    torsoW,
    torsoD,
    armT,
    armLen,
    handLen: H * 0.06,
    legW: H * 0.075 * thick,
    legD: H * 0.08 * thick,
    shoeH,
    shoeL: H * 0.15,
    legLen: hipY - shoeH,
    shoulderY: hipY + torsoH - armT * 0.5,
    shoulderX: torsoW / 2 + armT * 0.28, // the sleeve sits into the shoulder
    hipX: torsoW / 4,
    headY: neck + headH / 2,
    lean,
    cos: Math.cos(lean),
    sin: Math.sin(lean),
  };
  return d;
}

// Where a point fixed to the torso goes when the torso leans forward about the hips.
export function leaned(d, y, z = 0) {
  const r = y - d.hipY;
  return [d.hipY + r * d.cos - z * d.sin, -r * d.sin + z * d.cos];
}

// The torso box for what is worn on top: [width, height, depth, centre y].
export function torsoBox(d, top) {
  const top0 = d.hipY + d.torsoH;
  let low = d.hipY;
  let w = 1;
  let dd = 1;
  if (top === 'long') {
    low = d.H * 0.28;
    w = 1.04;
    dd = 1.2;
  } else if (top === 'coat' || top === 'raincoat') {
    low = d.hipY - d.H * 0.09;
    w = 1.03;
    dd = 1.1;
  } else if (top === 'jacket') {
    low = d.hipY - d.H * 0.03;
    w = 1.02;
    dd = 1.05;
  }
  return [d.torsoW * w, top0 - low, d.torsoD * dd, (top0 + low) / 2];
}

// The skirt, if any: [waist width, length, waist depth, centre y], or null.
export function skirtBox(d, top, skirt) {
  if (top !== 'dress' && !skirt) return null;
  const waist = d.hipY + d.H * 0.02;
  const hem = d.H * (top === 'dress' ? 0.27 : 0.3);
  return [d.torsoW * 1.25, waist - hem, d.torsoD * 1.7, (waist + hem) / 2];
}

// How far the legs swing: less inside a long coat or a skirt, so they stay under it.
export const strideOf = (top, skirt) => (top === 'long' || top === 'dress' || skirt ? 0.3 : 0.45);

export function makePerson(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const d = bodySizes(o);
  const { H, headH, headW, headD, hipY, torsoH, torsoW, torsoD, armT, armLen, handLen, legW, legD, shoeH, shoeL, legLen, shoulderY, shoulderX, hipX, headY } = d;
  const castShadow = o.castShadow !== false;
  const top = topOf(o);
  const skirt = isColour(o.skirt) ? o.skirt : null;
  const hasBand = !!o.band;
  const face = o.face === 'none' ? 'none' : 'eyes';
  const style = HAIR_STYLES[o.hairStyle] || HAIR_STYLES.short;

  const mats = {
    coat: shaded(colour(o.coat, '#6b7178')),
    pants: shaded(colour(o.pants, '#3e4146')),
    skin: shaded(colour(o.skin, '#bfa594')),
    hair: shaded(colour(o.hair, '#3a332e')),
    shoes: shaded(colour(o.shoes, '#2b2d30')),
    eyes: shaded('#ffffff'), // the face has its own colours
  };
  if (skirt) mats.skirt = shaded(skirt);
  if (isColour(o.glasses)) mats.glasses = new THREE.MeshLambertMaterial({ color: o.glasses });
  if (hasBand) {
    mats.band = new THREE.MeshLambertMaterial({ color: '#1f2326' });
    mats.led = new THREE.MeshBasicMaterial({ color: LED_OFF });
  }

  let meshCount = 0;
  function box(mat, sx, sy, sz, x, y, z, parent, geo = BOX) {
    const m = new THREE.Mesh(geo, mat);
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

  // The torso, leaning forward about the hips if they stoop; the head and shoulders go with it.
  const [tw, th, td, ty] = torsoBox(d, top);
  const [cy, cz] = leaned(d, ty);
  const torso = box(mats.coat, tw, th, td, 0, cy, cz, body, TORSO);
  torso.rotation.x = -d.lean;
  const sk = skirtBox(d, top, skirt);
  if (sk) box(skirt ? mats.skirt : mats.coat, sk[0], sk[1], sk[2], 0, sk[3], 0, body).geometry = SKIRT;

  // --- Head, pivoting at the neck ---
  const head = new THREE.Group();
  const [ny, nz] = leaned(d, hipY + torsoH);
  head.position.set(0, ny, nz);
  head.rotation.order = 'YXZ'; // turn first, then nod, like a real neck
  body.add(head);
  const onHead = (geo, mat, sx, sy, sz, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    head.add(m);
    meshCount++;
    return m;
  };
  onHead(HEAD, mats.skin, headW, headH, headD, 0, headY, 0);
  for (const { size, at } of style) {
    onHead(HAIR, mats.hair, headW * size[0], headH * size[1], headD * size[2], headW * at[0], headY + headH * at[1], headD * at[2]);
  }
  if (face === 'eyes') onHead(FACE, mats.eyes, headW, headH, headD, 0, headY, 0);
  if (o.beard) onHead(BEARD, mats.hair, headW, headH, headD, 0, headY, 0);
  if (mats.glasses) onHead(GLASSES, mats.glasses, headW, headH, headD, 0, headY, 0).castShadow = false;

  // --- Arms, pivoting at the shoulders ---
  function makeArm(side) {
    const arm = new THREE.Group();
    const [ay, az] = leaned(d, shoulderY);
    arm.position.set(side * shoulderX, ay, az);
    body.add(arm);
    box(mats.coat, armT, armLen, armT * 1.05, 0, -armLen / 2, 0, arm, LIMB);
    box(mats.skin, armT * 0.8, handLen, armT * 0.9, 0, -armLen - handLen / 2, 0, arm, HAND);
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
    box(mats.pants, legW, legLen, legD, 0, -legLen / 2, 0, leg, LEG);
    box(mats.shoes, legW * 0.95, shoeH, shoeL, 0, -legLen - shoeH / 2, -shoeL * 0.22, leg, SHOE);
    return leg;
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // --- Posing ---
  const override = { L: false, R: false };
  let walkArmL = 0;
  let walkArmR = 0;
  const swingLeg = strideOf(top, skirt);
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

function idx(i) {
  return Math.abs(Math.floor(num(i, 0)));
}

// A citizen by number, from the same looks as the street (src/game/looks.js), always as they
// are on a Monday so the same number is always exactly the same person. Empty-handed: whoever
// uses them gives them something to carry.
function citizen(n, role) {
  const look = lookFor({ seed: (role === 'child' ? 70001 : 50021) + n * 131, role, day: 1 });
  delete look.carry;
  delete look.bright;
  look.band = true;
  return look;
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
    return citizen(idx(i), 'adult');
  },
  child(i) {
    return citizen(idx(i), 'child');
  },
};
