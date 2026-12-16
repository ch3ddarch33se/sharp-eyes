import * as THREE from 'three';
import { HATSHAPE, HEAD, FACE, HAIR, HAIR_STYLES, BEARD, GLASSES, SKIRT, ROUND, WHEEL, TORSO, LIMB, HAND, LEG, SHOE, RBOX } from './headShapes.js';
import { bodySizes, leaned, torsoBox, skirtBox, strideOf, topOf } from './people.js';

// A whole street of people for a handful of draw calls. Every person is the same set of
// light Object3D joints as makePerson (people.js): group > body > head, arms, legs, posed
// with exactly the same numbers and signs, so they look and move like the people in the
// hallway. But nothing is drawn by the joints: each kind of piece (every torso, every head,
// every shoe...) is one InstancedMesh for the whole crowd, and sync() writes where each
// piece is once a frame, after everyone has moved. The whole crowd costs at most 21 draw calls.
//
// Facing: a person looks down -Z, their left is -X, origin on the floor between the feet.
// The crowd's group must stay at the origin: pieces are written in world space.

const BOX = new THREE.BoxGeometry(1, 1, 1);
const DISC = new THREE.CircleGeometry(0.5, 16).rotateX(-Math.PI / 2);

// Each kind of piece, its shape, and how many one person can show at once.
// The long coat is a torso of another size, so it shares the torso's draw call.
const KINDS = {
  torso: { geo: TORSO, each: 1 },
  skirt: { geo: SKIRT, each: 1 }, // a skirt, or the lower half of a dress
  head: { geo: HEAD, each: 1 },
  hair: { geo: HAIR, each: 3 }, // the cap and up to two more: a length, a bun, braids, a headscarf
  eyes: { geo: FACE, each: 1 },
  beard: { geo: BEARD, each: 1 },
  glasses: { geo: GLASSES, each: 1 },
  arms: { geo: LIMB, each: 3 }, // two arms, or one arm and a bent one holding something
  hands: { geo: HAND, each: 2 },
  legs: { geo: LEG, each: 4 }, // two legs, or two thighs and two shins when sitting
  shoes: { geo: SHOE, each: 2 },
  band: { geo: BOX, each: 1 },
  led: { geo: BOX, each: 1, basic: true },
  scarf: { geo: RBOX, each: 2 },
  hat: { geo: HATSHAPE, each: 2 },
  bag: { geo: RBOX, each: 3 }, // a backpack and its two straps
  trim: { geo: RBOX, each: 4 }, // collars, a badge, an overall's bib and straps, a hood
  carry: { geo: BOX, each: 8 }, // whatever is in the hands, a stroller at most
  round: { geo: ROUND, each: 3 }, // a ball, flower heads, a bundle, shopping
  wheel: { geo: WHEEL, each: 4 },
  shadow: { geo: DISC, each: 1, shadow: true },
};
const KIND_NAMES = Object.keys(KINDS);

const LED_OFF = '#23282c';
// Colours of things that are the same for everybody.
const THING = {
  phone: new THREE.Color('#1b1d20'),
  box: new THREE.Color('#b59a72'),
  wood: new THREE.Color('#8a7356'),
  stick: new THREE.Color('#5a4a3a'),
  straw: new THREE.Color('#c9b27a'),
  pole: new THREE.Color('#8a8e92'),
  paint: new THREE.Color('#ebeae4'),
  paper: new THREE.Color('#e6e3da'),
  kraft: new THREE.Color('#c8b48c'),
  shirt: new THREE.Color('#d8d6cf'),
  dark: new THREE.Color('#2e3033'),
  greens: new THREE.Color('#6f7d55'),
  bread: new THREE.Color('#b89a68'),
  blanket: new THREE.Color('#d9d4c4'),
  rubber: new THREE.Color('#222426'),
  bloomA: new THREE.Color('#d9c35a'),
  bloomB: new THREE.Color('#e8e4da'),
  bloomC: new THREE.Color('#9a8fb8'),
  tin: new THREE.Color('#9a9c9a'),
  cone: new THREE.Color('#d8642c'),
  coneBand: new THREE.Color('#ecebe6'),
};
// Everything a person can carry. Old ones first; the rest came with the bigger city.
export const CARRIES = ['phone', 'box', 'broom', 'roller', 'sheet', 'bag', 'bags', 'briefcase', 'backpack', 'stroller', 'cup', 'umbrella', 'cane', 'clipboard', 'book', 'flowers', 'toolbox', 'lunchbox', 'ball', 'suitcase'];
// Things only given by hand (the painters, the ending scenes), never by a look on the street.
export const WORK_CARRIES = ['rollerUp', 'bucket', 'cone'];
const canCarry = (k) => CARRIES.includes(k) || WORK_CARRIES.includes(k);
// How far ahead of the feet a roller on the ground is, at work phase 0 and 1 (metres).
export const ROLLER_REACH = [0.55, 1.15];
const HAT_STYLES = ['hat', 'cap', 'beanie'];

function num(v, def) {
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
const isColour = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '');

// Scratch objects for laying pieces out (not used per frame).
const _a = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);

export function createCrowd({ max = 72 } = {}) {
  const cap = Math.max(1, Math.floor(num(max, 72)));
  const group = new THREE.Group();
  group.name = 'crowd';

  const meshes = {};
  const slotPiece = {}; // which piece each instance slot showed last, so colours follow people
  const slotVer = {};
  const used = {}; // how many slots were drawn last time
  const white = new THREE.Color('#ffffff');
  for (const k of KIND_NAMES) {
    const spec = KINDS[k];
    let mat;
    if (spec.shadow) mat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18, depthWrite: false });
    else if (spec.basic) mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    else mat = new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: !!spec.geo.attributes.color }); // shading baked into the shapes
    const mesh = new THREE.InstancedMesh(spec.geo, mat, cap * spec.each);
    mesh.name = `crowd:${k}`;
    mesh.frustumCulled = false; // spread over the whole street
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (!spec.shadow) {
      mesh.setColorAt(0, white); // make the colour buffer now, not mid-game
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    if (spec.shadow) mesh.renderOrder = -1; // under the people, never over them
    group.add(mesh);
    meshes[k] = mesh;
    slotPiece[k] = new Array(cap * spec.each).fill(null);
    slotVer[k] = new Int32Array(cap * spec.each).fill(-1);
    used[k] = 0;
  }

  // sync() puts together whoever is to be seen; the renderer need not go through everybody again.
  group.updateMatrixWorld(true);
  group.updateMatrixWorld = () => {};

  const people = [];

  function add(opts = {}) {
    const person = makeCrowdPerson(opts && typeof opts === 'object' ? opts : {});
    group.add(person.group);
    person.remove = () => {
      const i = people.indexOf(person);
      if (i >= 0) people.splice(i, 1);
      person.group.removeFromParent();
    };
    person.dispose = person.remove;
    people.push(person);
    return person;
  }

  // Per-frame scratch.
  const m = new THREE.Matrix4();
  const cursor = {};
  for (const k of KIND_NAMES) cursor[k] = 0;

  function sync(eye, far = 75) {
    for (const k of KIND_NAMES) cursor[k] = 0;
    const ex = eye ? num(eye.x, 0) : 0;
    const ez = eye ? num(eye.z, 0) : 0;
    const far2 = num(far, 75) ** 2;
    let drawn = 0;
    for (let n = 0; n < people.length && drawn < cap; n++) {
      const p = people[n];
      if (!p.group.visible) continue;
      // Somebody too far off to be drawn need not be put together.
      if (p.group.parent === group) {
        const fx = p.group.position.x - ex;
        const fz = p.group.position.z - ez;
        if (fx * fx + fz * fz > far2) continue;
      }
      p.group.updateWorldMatrix(true, true);
      const w = p.group.matrixWorld.elements;
      const dx = w[12] - ex;
      const dz = w[14] - ez;
      if (dx * dx + dz * dz > far2) continue;
      drawn++;
      const pieces = p.pieces;
      for (let i = 0; i < pieces.length; i++) {
        const pc = pieces[i];
        if (!pc.on) continue;
        const k = pc.kind;
        const slot = cursor[k]++;
        m.multiplyMatrices(pc.node.matrixWorld, pc.local);
        meshes[k].setMatrixAt(slot, m);
        if (slotPiece[k][slot] !== pc || slotVer[k][slot] !== p.ver) {
          slotPiece[k][slot] = pc;
          slotVer[k][slot] = p.ver;
          meshes[k].setColorAt(slot, pc.color);
          meshes[k].instanceColor.needsUpdate = true;
        }
      }
      // A soft round shadow on the ground, under the feet, whatever the body is doing.
      const r = p.height * 0.34;
      m.makeScale(r, 1, r).setPosition(w[12], 0.012, w[14]);
      meshes.shadow.setMatrixAt(cursor.shadow++, m);
    }
    for (const k of KIND_NAMES) {
      const mesh = meshes[k];
      if (cursor[k] || used[k]) mesh.instanceMatrix.needsUpdate = true;
      mesh.count = cursor[k];
      used[k] = cursor[k];
    }
  }

  return {
    group,
    meshes,
    people,
    add,
    sync,
    dispose() {
      for (const p of people.slice()) p.remove();
      for (const k of KIND_NAMES) {
        meshes[k].material.dispose();
        meshes[k].dispose();
      }
    },
  };
}

// --- One person: joints, pieces and posing ---------------------------------------------------------

function makeCrowdPerson(o) {
  const st = { band: !!o.band, carry: null, sitting: false, work: -1 };
  const pal = {
    coat: new THREE.Color(),
    pants: new THREE.Color(),
    skin: new THREE.Color(),
    hair: new THREE.Color(),
    shoes: new THREE.Color(),
    eyes: new THREE.Color('#ffffff'), // the face has its own colours
    band: new THREE.Color('#1f2326'),
    led: new THREE.Color(LED_OFF),
    scarf: new THREE.Color(),
    hat: new THREE.Color(),
    bag: new THREE.Color(),
    skirt: new THREE.Color(),
    glasses: new THREE.Color(),
    badge: new THREE.Color(),
    gear: new THREE.Color(),
    paint: new THREE.Color(),
  };
  const setCol = (k, v, def) => pal[k].set(isColour(v) ? v : def);

  // Everything about the look, from one options object: used when made and by dress().
  function apply(v) {
    st.H = clamp(num(v.height, 1.75), 0.8, 2.3);
    st.build = num(v.build, 0.5);
    st.stoop = num(v.stoop, 0);
    st.top = topOf(v);
    st.eyes = v.face !== 'none';
    st.hairStyle = HAIR_STYLES[v.hairStyle] ? v.hairStyle : 'short';
    st.beard = !!v.beard;
    st.hatStyle = HAT_STYLES.includes(v.hatStyle) ? v.hatStyle : 'hat';
    for (const k of ['hat', 'scarf', 'bag', 'skirt', 'glasses', 'badge']) st[k] = isColour(v[k]);
    setCol('coat', v.coat, '#6b7178');
    setCol('pants', v.pants, '#3e4146');
    setCol('skin', v.skin, '#bfa594');
    setCol('hair', v.hair, '#3a332e');
    setCol('shoes', v.shoes, '#2b2d30');
    setCol('scarf', v.scarf, '#7a6f64');
    setCol('hat', v.hat, '#4a4d52');
    setCol('bag', v.bag, '#5a5650');
    setCol('skirt', v.skirt, '#4b5361');
    setCol('glasses', v.glasses, '#1f2124');
    setCol('badge', v.badge, '#3f6fa0');
    setCol('gear', v.gear, '#5a5650');
    setCol('paint', v.paint, '#ebeae4');
    if ('band' in v) st.band = !!v.band;
  }
  apply(o);

  // --- Joints, the same tree as makePerson's ---
  const group = new THREE.Group();
  group.name = 'person';
  const body = new THREE.Group();
  group.add(body);
  const head = new THREE.Group();
  head.rotation.order = 'YXZ'; // turn first, then nod, like a real neck
  body.add(head);
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  body.add(armL, armR, legL, legR);

  const pieces = [];
  const piece = (kind, node, color) => {
    const pc = { kind, node, color, local: new THREE.Matrix4(), on: true };
    pieces.push(pc);
    return pc;
  };
  const many = (n, kind, node, color) => Array.from({ length: n }, () => piece(kind, node, color));
  const P = {
    torso: piece('torso', body, pal.coat),
    skirt: piece('skirt', body, pal.skirt),
    skull: piece('head', head, pal.skin),
    hair: many(3, 'hair', head, pal.hair),
    eyes: piece('eyes', head, pal.eyes),
    beard: piece('beard', head, pal.hair),
    glasses: piece('glasses', head, pal.glasses),
    upperL: piece('arms', armL, pal.coat),
    handL: piece('hands', armL, pal.skin),
    upperR: piece('arms', armR, pal.coat),
    handR: piece('hands', armR, pal.skin),
    band: piece('band', armL, pal.band),
    led: piece('led', armL, pal.led),
    legL: piece('legs', legL, pal.pants),
    legR: piece('legs', legR, pal.pants),
    shinL: piece('legs', legL, pal.pants),
    shinR: piece('legs', legR, pal.pants),
    shoeL: piece('shoes', legL, pal.shoes),
    shoeR: piece('shoes', legR, pal.shoes),
    scarf: piece('scarf', body, pal.scarf),
    scarfTail: piece('scarf', body, pal.scarf),
    hatA: piece('hat', head, pal.hat),
    hatB: piece('hat', head, pal.hat),
    pack: piece('bag', body, pal.bag),
    straps: many(2, 'bag', body, pal.bag),
    trim: many(4, 'trim', body, pal.coat),
    // The right arm bent at the elbow: to the ear for a phone, in front for a cup or flowers.
    bentUpper: piece('arms', body, pal.coat),
    bentFore: piece('arms', body, pal.coat),
    bentHand: piece('hands', body, pal.skin),
    carry: many(8, 'carry', body, THING.box),
    round: many(3, 'round', body, THING.paper),
    wheel: many(4, 'wheel', group, THING.rubber),
  };

  let d = {}; // proportions, worked out by layout()
  let front = 0; // how far forward the front of the torso is

  const boxAt = (pc, sx, sy, sz, x, y, z) => pc.local.makeScale(sx, sy, sz).setPosition(x, y, z);
  // A box fixed to the torso, which leans forward with a stoop, about the hips.
  const onTorso = (pc, sx, sy, sz, x, y, z) => {
    const [ly, lz] = leaned(d, y, z);
    pc.local.compose(_a.set(x, ly, lz), _q.setFromEuler(_e.set(-d.lean, 0, 0)), _s.set(sx, sy, sz));
  };
  // A box tilted about X (positive leans its top back).
  const tilted = (pc, sx, sy, sz, x, y, z, rx) => pc.local.compose(_a.set(x, y, z), _q.setFromEuler(_e.set(rx, 0, 0)), _s.set(sx, sy, sz));
  // A box of thickness t x u running from a to b (body space).
  const segment = (pc, a, b, t, u) => {
    _s.subVectors(b, a);
    const len = _s.length();
    _q.setFromUnitVectors(UP, _s.normalize());
    pc.local.compose(_a.addVectors(a, b).multiplyScalar(0.5), _q, _s.set(t, len, u));
  };
  // Where the middle of a hand is, in body space, for an arm raised (forward, out).
  const handAt = (out, side, forward, outward) => {
    _e.set(forward, 0, side === 'L' ? -outward : outward);
    _m.makeRotationFromEuler(_e);
    return out.set(0, -d.armLen - d.handLen / 2, 0).applyMatrix4(_m).add(side === 'L' ? armL.position : armR.position);
  };

  function layout() {
    d = bodySizes({ height: st.H, build: st.build, stoop: st.stoop });
    const { H, headH, headW, headD, hipY, neck, torsoH, torsoW, torsoD, armT, armLen, handLen, legW, legD, shoeH, shoeL, legLen, shoulderY, shoulderX, hipX, headY } = d;

    const [tw, th, td, ty] = torsoBox(d, st.top);
    onTorso(P.torso, tw, th, td, 0, ty, 0);
    front = td / 2;
    const sk = skirtBox(d, st.top, st.skirt);
    if (sk) boxAt(P.skirt, sk[0], sk[1], sk[2], 0, sk[3], 0);
    P.skirt.on = !!sk;
    P.skirt.color = st.skirt ? pal.skirt : pal.coat;

    const [ny, nz] = leaned(d, hipY + torsoH);
    head.position.set(0, ny, nz);
    boxAt(P.skull, headW, headH, headD, 0, headY, 0);
    const style = HAIR_STYLES[st.hairStyle];
    for (let i = 0; i < P.hair.length; i++) {
      const pc = P.hair[i];
      const s = style[i];
      // A bun would poke through a hat.
      pc.on = !!s && !(st.hat && st.hairStyle === 'bun' && i > 0);
      if (s) boxAt(pc, headW * s.size[0], headH * s.size[1], headD * s.size[2], headW * s.at[0], headY + headH * s.at[1], headD * s.at[2]);
    }
    boxAt(P.eyes, headW, headH, headD, 0, headY, 0);
    P.eyes.on = st.eyes;
    boxAt(P.beard, headW, headH, headD, 0, headY, 0);
    P.beard.on = st.beard;
    boxAt(P.glasses, headW, headH, headD, 0, headY, 0);
    P.glasses.on = st.glasses;

    const [ay, az] = leaned(d, shoulderY);
    armL.position.set(-shoulderX, ay, az);
    armR.position.set(shoulderX, ay, az);
    for (const [upper, hand] of [[P.upperL, P.handL], [P.upperR, P.handR]]) {
      boxAt(upper, armT, armLen, armT * 1.05, 0, -armLen / 2, 0);
      boxAt(hand, armT * 0.8, handLen, armT * 0.9, 0, -armLen - handLen / 2, 0);
    }
    const bandW = armT * 1.18;
    const bandH = H * 0.03;
    boxAt(P.band, bandW, bandH, bandW, 0, -armLen + bandH * 0.4, 0);
    const s = H * 0.012;
    boxAt(P.led, s, s, s * 1.4, -bandW / 2 - s * 0.3, -armLen + bandH * 0.4, 0);
    P.band.on = P.led.on = st.band;

    legL.position.set(-hipX, hipY, 0);
    legR.position.set(hipX, hipY, 0);
    // Sitting: the thigh lies forward from the hip and a shin hangs from the knee.
    const thighL = legLen * 0.5;
    const shinL = legLen * 0.62;
    for (const [leg, shin, shoe] of [[P.legL, P.shinL, P.shoeL], [P.legR, P.shinR, P.shoeR]]) {
      if (st.sitting) {
        // The leg's shape lies forward: its hip end at the back.
        leg.local.compose(_a.set(0, 0, -thighL / 2), _q.setFromEuler(_e.set(Math.PI / 2, 0, 0)), _s.set(legW, thighL + legD / 2, legD));
        boxAt(shin, legW, shinL, legD, 0, -shinL / 2, -thighL);
        boxAt(shoe, legW * 0.95, shoeH, shoeL, 0, -shinL - shoeH / 2, -thighL - shoeL * 0.22);
      } else {
        boxAt(leg, legW, legLen, legD, 0, -legLen / 2, 0);
        boxAt(shoe, legW * 0.95, shoeH, shoeL, 0, -legLen - shoeH / 2, -shoeL * 0.22);
      }
      shin.on = st.sitting;
    }
    // A skirt sitting down would stand out like a box: it folds into the lap instead.
    if (st.sitting && sk) boxAt(P.skirt, sk[0], legD * 1.4, thighL * 1.1, 0, hipY, -thighL * 0.45);

    // Scarf: a band round the neck and one end hanging down the front.
    onTorso(P.scarf, torsoW * 0.62, H * 0.045, torsoD * 1.3, 0, hipY + torsoH + neck * 0.2, 0);
    onTorso(P.scarfTail, torsoW * 0.17, torsoH * 0.36, H * 0.012, torsoW * 0.16, hipY + torsoH * 0.78, -front - H * 0.008);
    P.scarf.on = P.scarfTail.on = st.scarf;

    // Hats sit on the hair: a brimmed hat, a cap with its peak forward, or a knitted beanie.
    P.hatA.on = P.hatB.on = st.hat;
    if (st.hatStyle === 'cap') {
      boxAt(P.hatA, headW * 1.17, headH * 0.46, headD * 1.17, 0, headY + headH * 0.4, 0);
      boxAt(P.hatB, headW * 0.86, headH * 0.05, headD * 0.8, 0, headY + headH * 0.21, -headD * 0.5);
    } else if (st.hatStyle === 'beanie') {
      boxAt(P.hatA, headW * 1.18, headH * 0.54, headD * 1.18, 0, headY + headH * 0.38, 0);
      P.hatB.on = false;
    } else {
      boxAt(P.hatA, headW * 1.62, headH * 0.07, headD * 1.56, 0, headY + headH * 0.3, 0);
      boxAt(P.hatB, headW * 1.14, headH * 0.46, headD * 1.12, 0, headY + headH * 0.5, 0);
    }

    // Backpack: worn on the back, clear of the swinging arms, its straps over the chest.
    onTorso(P.pack, torsoW * 0.78, torsoH * 0.55, H * 0.07, 0, hipY + torsoH * 0.5, front + H * 0.035);
    for (let i = 0; i < 2; i++) onTorso(P.straps[i], torsoW * 0.12, torsoH * 0.5, H * 0.01, (i ? 1 : -1) * torsoW * 0.27, hipY + torsoH * 0.72, -front - H * 0.005);
    const packOn = st.bag || st.carry === 'backpack';
    P.pack.on = P.straps[0].on = P.straps[1].on = packOn;
    P.pack.color = P.straps[0].color = P.straps[1].color = st.bag ? pal.bag : pal.gear;

    layoutTrim();
    layoutCarry();
    person.ver++;
  }

  // --- The small things that tell one top from another ---
  function layoutTrim() {
    const { H, hipY, torsoH, torsoW, torsoD } = d;
    for (const pc of P.trim) pc.on = false;
    let n = 0;
    const trim = (color, sx, sy, sz, x, y, z) => {
      const pc = P.trim[n++];
      pc.on = true;
      pc.color = color;
      onTorso(pc, sx, sy, sz, x, y, z);
    };
    const neckY = hipY + torsoH;
    const collar = (color, wide) => trim(color, torsoW * wide, H * 0.04, torsoD * 0.86, 0, neckY + H * 0.002, 0);
    const hood = (color) => trim(color, torsoW * 0.66, H * 0.075, torsoD * 0.5, 0, neckY - H * 0.012, front + torsoD * 0.12);
    switch (st.top) {
      case 'uniform':
        collar(THING.shirt, 0.5);
        if (st.badge) trim(pal.badge, H * 0.04, H * 0.04, H * 0.008, -torsoW * 0.25, hipY + torsoH * 0.78, -front - H * 0.004);
        break;
      case 'overalls':
        trim(pal.pants, torsoW * 0.66, torsoH * 0.5, H * 0.01, 0, hipY + torsoH * 0.25, -front - H * 0.005);
        for (const sx of [-1, 1]) trim(pal.pants, torsoW * 0.12, torsoH * 0.52, H * 0.01, sx * torsoW * 0.26, hipY + torsoH * 0.74, -front - H * 0.005);
        break;
      case 'hoodie':
        hood(pal.coat);
        for (const sx of [-1, 1]) trim(THING.shirt, H * 0.007, torsoH * 0.2, H * 0.007, sx * torsoW * 0.1, neckY - torsoH * 0.13, -front - H * 0.004);
        break;
      case 'raincoat':
        hood(pal.coat);
        collar(pal.coat, 0.62);
        break;
      case 'jacket':
        collar(pal.coat, 0.6);
        trim(THING.dark, H * 0.008, torsoH * 0.88, H * 0.006, 0, hipY + torsoH * 0.46 - H * 0.015, -front - H * 0.003);
        break;
      case 'coat':
      case 'long':
        collar(pal.coat, 0.62);
        break;
      case 'dress':
        trim(THING.dark, torsoW * 1.02, H * 0.022, torsoD * 1.04, 0, hipY + H * 0.03, 0);
        break;
      default:
        break;
    }
  }

  // --- What is in their hands ---
  // The arms a carried thing holds still, so clearArm can give them back to it.
  const held = { L: null, R: null };
  function raise(side, forward, out) {
    if (held[side]) {
      held[side][0] = forward;
      held[side][1] = out;
    } else held[side] = [forward, out];
    person.setArmRaise(side, forward, out);
  }
  // The right arm bent at the elbow, the hand at a point in body space.
  function bend(elbow, hand) {
    const { armT, handLen, shoulderX } = d;
    P.upperR.on = P.handR.on = false;
    const sh = _b2.set(shoulderX, armR.position.y, armR.position.z);
    // Drawn from the far end back, so the sleeve's shoulder and cuff are the right way round.
    segment(P.bentUpper, elbow, sh, armT, armT * 1.05);
    segment(P.bentFore, hand, elbow, armT * 0.95, armT);
    boxAt(P.bentHand, armT * 0.8, handLen, armT * 0.9, hand.x, hand.y, hand.z);
    P.bentUpper.on = P.bentFore.on = P.bentHand.on = true;
  }
  let nc = 0;
  let nr = 0;
  let nw = 0;
  // Take the next free carried piece and give it a colour and a place.
  const thing = (color, node = body) => {
    const pc = P.carry[nc++];
    pc.on = true;
    pc.color = color;
    pc.node = node;
    return pc;
  };
  const ball = (color, sx, sy, sz, x, y, z, node = body) => {
    const pc = P.round[nr++];
    pc.on = true;
    pc.color = color;
    pc.node = node;
    boxAt(pc, sx, sy, sz, x, y, z);
    return pc;
  };
  const wheel = (r, t, x, z) => {
    const pc = P.wheel[nw++];
    pc.on = true;
    boxAt(pc, t, r * 2, r * 2, x, r, z);
  };

  // Something hanging from one hand by a handle: a bag, a briefcase, a case. The arm hangs a
  // little out from the side and stops swinging; the thing hangs straight down from the grip.
  function hang(side, color, w, h, dz, out = 0.1, handle = true) {
    raise(side, 0.04, out);
    const hand = handAt(_h, side, 0.04, out);
    const grip = hand.y - d.handLen * 0.25;
    const sx = side === 'L' ? -1 : 1;
    const y = grip - d.H * 0.025 - h / 2;
    boxAt(thing(color), w, h, dz, hand.x + sx * d.H * 0.006, y, hand.z);
    if (handle) boxAt(thing(THING.dark), d.H * 0.012, d.H * 0.03, dz * 0.4, hand.x, grip - d.H * 0.012, hand.z);
    return y + h / 2; // the top of it
  }

  // The roller pushed along the ground: its head on the ground ahead of the feet, the pole
  // up through the left hand (straight arm) and the right (bent, higher up the pole). `work`
  // 0..1 moves the head from ROLLER_REACH[0] to [1] ahead and leans the body into it; below 0
  // it is just carried along, at the middle. Drawn from the feet, so the head stays down.
  let rollPole = null;
  let rollHead = null;
  function poseRoller() {
    const { H, armT } = d;
    const w = st.work;
    const k = w < 0 ? 0.5 : clamp(w, 0, 1);
    const reach = ROLLER_REACH[0] + (ROLLER_REACH[1] - ROLLER_REACH[0]) * k;
    body.rotation.x = -(w < 0 ? 0.03 : 0.05 + 0.1 * k);
    body.updateMatrix();
    const fL = 0.42 + 0.55 * k;
    raise('L', fL, -0.36);
    const r = H * 0.026; // the roller's radius
    // The left hand, in the person's own (feet) space, and the head ahead of it on the ground.
    const lh = handAt(_h, 'L', fL, -0.36).applyMatrix4(body.matrix);
    const tip = _o.set(lh.x * 0.6, r, -reach);
    const dir = _e2.subVectors(lh, tip).normalize();
    // The right hand further up the same pole, then the top of the pole.
    const rh = _r2.copy(lh).addScaledVector(dir, H * 0.2);
    segment(rollPole, tip, _t2.copy(rh).addScaledVector(dir, H * 0.08), H * 0.016, H * 0.016);
    boxAt(rollHead, H * 0.15, r * 2, r * 2, tip.x, tip.y, tip.z);
    // The bent right arm reaches it: the hand in body space, the elbow out and down.
    rh.applyMatrix4(_mi.copy(body.matrix).invert());
    const elbow = _t2.set(d.shoulderX + armT * 0.6, (armR.position.y + rh.y) / 2 - armT, (armR.position.z + rh.z) / 2 + armT * 0.6);
    bend(elbow, rh);
  }

  function layoutCarry() {
    for (const list of [P.carry, P.round, P.wheel]) for (const pc of list) pc.on = false;
    P.bentUpper.on = P.bentFore.on = P.bentHand.on = false;
    body.rotation.x = 0;
    rollPole = rollHead = null;
    P.upperR.on = P.handR.on = true;
    nc = nr = nw = 0;
    for (const side of ['L', 'R']) {
      if (held[side]) {
        held[side] = null;
        person.clearArm(side);
      }
    }
    const { H, armT, armLen, headW, headH, headD, shoulderX, torsoW, torsoD, neck } = d;
    const hand = _h;
    const other = _o;
    switch (st.carry) {
      case 'phone': {
        // The right arm folds up so the hand holds the phone to the right ear.
        const elbow = _e2.set(shoulderX + armT, armR.position.y - armLen * 0.3, armR.position.z - armLen * 0.38);
        const ear = hand.set(headW / 2 + armT * 0.45, head.position.y + neck + headH * 0.45, head.position.z - headD * 0.05);
        bend(elbow, ear);
        boxAt(thing(THING.phone), H * 0.008, H * 0.07, H * 0.036, headW / 2 + H * 0.004, ear.y + H * 0.01, head.position.z - headD * 0.12);
        break;
      }
      case 'cup': {
        // Elbow by the side, forearm forward, a paper cup with a lid in the hand.
        const elbow = _e2.set(shoulderX + armT * 0.1, armR.position.y - armLen * 0.55, armR.position.z + armT * 0.3);
        hand.set(shoulderX - armT * 0.3, elbow.y + armLen * 0.06, elbow.z - armLen * 0.5);
        bend(elbow, hand);
        boxAt(thing(THING.paper), H * 0.034, H * 0.055, H * 0.034, hand.x, hand.y + H * 0.012, hand.z - armT * 0.55);
        boxAt(thing(THING.dark), H * 0.037, H * 0.008, H * 0.037, hand.x, hand.y + H * 0.043, hand.z - armT * 0.55);
        break;
      }
      case 'flowers': {
        // Held upright in front, in a paper cone, three flowers looking out of it.
        const elbow = _e2.set(shoulderX + armT * 0.15, armR.position.y - armLen * 0.6, armR.position.z + armT * 0.2);
        hand.set(shoulderX - armT * 0.6, elbow.y + armLen * 0.02, elbow.z - armLen * 0.45);
        bend(elbow, hand);
        const top = hand.y + H * 0.1;
        boxAt(thing(THING.paper), H * 0.05, H * 0.13, H * 0.05, hand.x, hand.y + H * 0.035, hand.z);
        boxAt(thing(THING.greens), H * 0.04, H * 0.04, H * 0.04, hand.x, top, hand.z);
        ball(THING.bloomA, H * 0.04, H * 0.035, H * 0.04, hand.x - H * 0.018, top + H * 0.025, hand.z - H * 0.01);
        ball(THING.bloomB, H * 0.04, H * 0.035, H * 0.04, hand.x + H * 0.02, top + H * 0.02, hand.z + H * 0.008);
        ball(THING.bloomC, H * 0.038, H * 0.034, H * 0.038, hand.x, top + H * 0.04, hand.z - H * 0.02);
        break;
      }
      case 'clipboard': {
        // Held against the chest by the right arm, the board tipped back towards them.
        const elbow = _e2.set(shoulderX + armT * 0.15, armR.position.y - armLen * 0.62, armR.position.z + armT * 0.1);
        hand.set(torsoW * 0.12, elbow.y + armLen * 0.18, armR.position.z - torsoD / 2 - H * 0.06);
        bend(elbow, hand);
        const z = hand.z - H * 0.01;
        tilted(thing(THING.wood), H * 0.13, H * 0.17, H * 0.008, hand.x - H * 0.03, hand.y + H * 0.06, z, 0.3);
        tilted(thing(THING.paper), H * 0.11, H * 0.13, H * 0.006, hand.x - H * 0.03, hand.y + H * 0.055, z - H * 0.006, 0.3);
        break;
      }
      case 'box': {
        raise('L', 0.85, -0.12);
        raise('R', 0.85, -0.12);
        handAt(hand, 'R', 0.85, -0.12);
        const w = Math.max(H * 0.12, hand.x * 2 - armT * 0.7);
        boxAt(thing(THING.box), w, H * 0.17, H * 0.17, 0, hand.y + H * 0.04, hand.z + H * 0.02);
        break;
      }
      case 'broom': {
        // Pushed along: the head on the ground ahead, the pole up through the right hand.
        raise('R', 0.45, 0.08);
        handAt(hand, 'R', 0.45, 0.08);
        const foot = _e2.set(hand.x, H * 0.03, hand.z - H * 0.32);
        const top = other.subVectors(hand, foot).normalize().multiplyScalar(H * 0.22).add(hand);
        segment(thing(THING.wood), foot, top, H * 0.018, H * 0.018);
        boxAt(thing(THING.straw), H * 0.22, H * 0.05, H * 0.07, foot.x, foot.y, foot.z);
        break;
      }
      case 'roller': {
        rollPole = thing(THING.pole, group);
        rollHead = thing(pal.paint, group);
        poseRoller();
        break;
      }
      case 'bucket': {
        // A paint tin by its handle, the paint showing at the top.
        const top = hang('R', THING.tin, H * 0.11, H * 0.12, H * 0.11, 0.13);
        handAt(hand, 'R', 0.04, 0.13);
        boxAt(thing(pal.paint), H * 0.1, H * 0.006, H * 0.1, hand.x + H * 0.006, top - H * 0.004, hand.z);
        break;
      }
      case 'cone': {
        // A traffic cone carried by its top: base, two tapering pieces and a white band.
        raise('R', 0.06, 0.16);
        handAt(hand, 'R', 0.06, 0.16);
        const x = hand.x + H * 0.01;
        const top = hand.y - d.handLen * 0.2;
        boxAt(thing(THING.cone), H * 0.045, H * 0.07, H * 0.045, x, top - H * 0.035, hand.z);
        boxAt(thing(THING.coneBand), H * 0.07, H * 0.04, H * 0.07, x, top - H * 0.09, hand.z);
        boxAt(thing(THING.cone), H * 0.095, H * 0.09, H * 0.095, x, top - H * 0.155, hand.z);
        boxAt(thing(THING.cone), H * 0.16, H * 0.016, H * 0.16, x, top - H * 0.208, hand.z);
        break;
      }
      case 'rollerUp': {
        // Held up, ready for a wall: the roller at the top of the pole.
        raise('R', 0.9, 0.05);
        handAt(hand, 'R', 0.9, 0.05);
        const low = _e2.set(hand.x, hand.y - H * 0.1, hand.z + H * 0.04);
        const top = other.set(hand.x, hand.y + H * 0.5, hand.z - H * 0.3);
        segment(thing(THING.pole), low, top, H * 0.016, H * 0.016);
        boxAt(thing(pal.paint), H * 0.15, H * 0.045, H * 0.045, top.x, top.y, top.z);
        break;
      }
      case 'sheet': {
        // An open newspaper held up in front, at chest height.
        raise('L', 1.15, 0.12);
        raise('R', 1.15, 0.12);
        handAt(hand, 'R', 1.15, 0.12);
        boxAt(thing(THING.paper), Math.max(H * 0.3, hand.x * 2 + armT), H * 0.22, H * 0.006, 0, hand.y + H * 0.06, hand.z - armT * 0.5);
        break;
      }
      case 'bags':
      case 'bag': {
        // Paper shopping bags with something green or a loaf showing at the top.
        for (const side of st.carry === 'bags' ? ['L', 'R'] : ['R']) {
          const top = hang(side, side === 'L' ? THING.kraft : pal.gear, H * 0.075, H * 0.17, H * 0.15, 0.12, false);
          handAt(hand, side, 0.04, 0.12);
          ball(side === 'L' ? THING.bread : THING.greens, H * 0.06, H * 0.05, H * 0.1, hand.x + (side === 'L' ? -1 : 1) * H * 0.006, top, hand.z + H * 0.01);
        }
        break;
      }
      case 'briefcase':
        hang('R', pal.gear, H * 0.05, H * 0.15, H * 0.22, 0.08);
        break;
      case 'toolbox':
        hang('R', pal.gear, H * 0.1, H * 0.1, H * 0.24, 0.14);
        break;
      case 'lunchbox':
        hang('R', pal.gear, H * 0.06, H * 0.08, H * 0.12, 0.1);
        break;
      case 'suitcase':
        hang('R', pal.gear, H * 0.1, H * 0.28, H * 0.2, 0.17);
        break;
      case 'book': {
        // A book held at the side by its spine.
        raise('L', 0.06, 0.08);
        handAt(hand, 'L', 0.06, 0.08);
        boxAt(thing(pal.gear), H * 0.03, H * 0.14, H * 0.1, hand.x, hand.y - H * 0.03, hand.z - H * 0.01);
        break;
      }
      case 'ball': {
        // A ball held against the hip.
        raise('L', 0.12, 0.25);
        handAt(hand, 'L', 0.12, 0.25);
        ball(pal.gear, H * 0.12, H * 0.12, H * 0.12, hand.x + H * 0.05, hand.y + H * 0.01, hand.z);
        break;
      }
      case 'umbrella': {
        // Rolled up, hanging from the right hand, its tip just off the ground ahead.
        raise('R', 0.1, 0.06);
        handAt(hand, 'R', 0.1, 0.06);
        const tip = _e2.set(hand.x + H * 0.015, H * 0.03, hand.z - H * 0.1);
        segment(thing(THING.dark), tip, hand, H * 0.012, H * 0.012);
        const a = other.lerpVectors(tip, hand, 0.12);
        const b = _b2.lerpVectors(tip, hand, 0.78);
        segment(thing(pal.gear), a, b, H * 0.035, H * 0.035);
        boxAt(thing(THING.dark), H * 0.015, H * 0.045, H * 0.04, hand.x, hand.y + H * 0.03, hand.z + H * 0.012);
        break;
      }
      case 'cane': {
        // A walking stick from the right hand to the ground, a little ahead.
        raise('R', 0.3, 0.08);
        handAt(hand, 'R', 0.3, 0.08);
        const foot = _e2.set(hand.x + H * 0.01, 0, hand.z - H * 0.05);
        segment(thing(THING.stick), foot, other.set(hand.x, hand.y + H * 0.02, hand.z), H * 0.016, H * 0.016);
        boxAt(thing(THING.stick), H * 0.018, H * 0.018, H * 0.07, hand.x, hand.y + H * 0.03, hand.z - H * 0.02);
        break;
      }
      case 'stroller': {
        // Pushed with both hands, ahead of them; drawn from the feet, not the bobbing body, so
        // its wheels stay on the ground.
        raise('L', 0.72, -0.08);
        raise('R', 0.72, -0.08);
        handAt(hand, 'R', 0.72, -0.08);
        const g = group;
        const hy = hand.y;
        const hz = hand.z - armT * 0.3;
        const w = H * 0.22;
        const len = H * 0.32;
        const bz = hz - H * 0.13 - len / 2; // the middle of the basket
        const by = H * 0.28; // its bottom
        const bh = H * 0.12;
        const r = H * 0.05;
        boxAt(thing(pal.gear, g), hand.x * 2 + armT, H * 0.022, H * 0.022, 0, hy, hz); // handle
        for (const sx of [-1, 1]) {
          // Push bars from the handle down to the back of the basket.
          segment(thing(THING.dark, g), _e2.set(sx * w * 0.42, hy, hz), other.set(sx * w * 0.42, by + bh * 0.8, bz + len / 2), H * 0.016, H * 0.016);
        }
        boxAt(thing(pal.gear, g), w, bh, len, 0, by + bh / 2, bz); // basket
        // Hood over the back half, tipped forward a little.
        tilted(thing(pal.gear, g), w * 1.04, H * 0.13, len * 0.5, 0, by + bh + H * 0.06, bz + len * 0.24, -0.25);
        // Axles from the basket down to the wheels, front and back.
        boxAt(thing(THING.dark, g), w * 0.9, by - r, H * 0.018, 0, (by + r) / 2, bz - len * 0.38);
        boxAt(thing(THING.dark, g), w * 0.9, by - r, H * 0.018, 0, (by + r) / 2, bz + len * 0.38);
        for (const z of [bz - len * 0.38, bz + len * 0.38]) for (const sx of [-1, 1]) wheel(r, H * 0.025, sx * w * 0.47, z);
        // A bundle under a blanket, looking out from under the hood.
        ball(THING.blanket, w * 0.66, H * 0.07, len * 0.5, 0, by + bh, bz - len * 0.06, g);
        break;
      }
      default:
        break;
    }
  }

  // --- Posing: the same as makePerson, line for line ---
  const override = { L: false, R: false };
  let walkArmL = 0;
  let walkArmR = 0;
  const swingArm = 0.32;

  const person = {
    group,
    height: st.H,
    head,
    armL,
    armR,
    legL,
    legR,
    meshCount: 0, // drawn by the crowd
    pieces,
    ver: 0, // goes up whenever a colour changes
    get seatDrop() {
      // How far the underside of the thighs is above the feet when sitting:
      // group.position.y = seatTop - person.seatDrop.
      return d.hipY - d.legD / 2;
    },
    setHeadPitch(rad) {
      head.rotation.x = -clamp(num(rad, 0), -1.1, 1.1);
    },
    setHeadYaw(rad) {
      head.rotation.y = clamp(num(rad, 0), -1.3, 1.3);
    },
    setWalk(phase, amount = 1) {
      const p = num(phase, 0);
      const a = clamp(num(amount, 1), 0, 1);
      const s = Math.sin(p);
      if (!st.sitting) {
        const swingLeg = strideOf(st.top, st.skirt);
        legL.rotation.x = s * swingLeg * a;
        legR.rotation.x = -s * swingLeg * a;
      }
      walkArmL = -s * swingArm * a;
      walkArmR = s * swingArm * a;
      if (!override.L) armL.rotation.set(walkArmL, 0, 0);
      if (!override.R) armR.rotation.set(walkArmR, 0, 0);
      body.position.y = st.sitting ? 0 : -Math.abs(s) * st.H * 0.012 * a;
    },
    setArmRaise(side, forward, out) {
      const arm = side === 'L' ? armL : side === 'R' ? armR : null;
      if (!arm) return;
      const f = clamp(num(forward, 0), -1.2, 3.0);
      const w = clamp(num(out, 0), -0.5, 1.6);
      override[side] = true;
      arm.rotation.set(f, 0, side === 'L' ? -w : w);
    },
    // An arm let go goes back to swinging, or back to holding what it carries.
    clearArm(side) {
      if (side !== 'L' && side !== 'R') return;
      const h = held[side];
      if (h) {
        person.setArmRaise(side, h[0], h[1]);
        return;
      }
      override[side] = false;
      if (side === 'L') armL.rotation.set(walkArmL, 0, 0);
      else armR.rotation.set(walkArmR, 0, 0);
    },
    setBandLight(color) {
      if (!st.band) return;
      if (color === null || color === undefined || color === false) pal.led.set(LED_OFF);
      else if (isColour(color)) pal.led.set(color);
      else return;
      person.ver++;
    },
    // One of CARRIES, or null. It takes the arms it needs and gives them back on null.
    setCarry(kind) {
      st.carry = canCarry(kind) ? kind : null;
      layout();
    },
    get carry() {
      return st.carry;
    },
    // Painting with the 'roller': phase 0..1 is how far ahead the roller is (ROLLER_REACH);
    // anything else (or null) is carrying it. Cheap enough for every frame: no colours change.
    setWork(phase) {
      st.work = typeof phase === 'number' && Number.isFinite(phase) ? clamp(phase, -1, 1) : -1;
      if (st.carry === 'roller' && rollPole) poseRoller();
    },
    // How far ahead of the feet the roller is now (metres), 0 without one on the ground.
    get workReach() {
      if (st.carry !== 'roller') return 0;
      const k = st.work < 0 ? 0.5 : clamp(st.work, 0, 1);
      return ROLLER_REACH[0] + (ROLLER_REACH[1] - ROLLER_REACH[0]) * k;
    },
    sit(on) {
      st.sitting = !!on;
      if (st.sitting) {
        legL.rotation.set(0, 0, 0);
        legR.rotation.set(0, 0, 0);
        body.position.y = 0;
      }
      layout();
    },
    // Another look on the same person, for a new day: every option crowd.add() takes. What is
    // left out goes back to its default, except the band, and the carry, which is only changed
    // if `carry` is given.
    dress(opts = {}) {
      const v = opts && typeof opts === 'object' ? opts : {};
      apply(v);
      person.height = st.H;
      if ('carry' in v) st.carry = canCarry(v.carry) ? v.carry : null;
      layout();
    },
    setColours(c = {}) {
      if (!c || typeof c !== 'object') return;
      for (const k of ['coat', 'pants', 'hair', 'skin', 'shoes', 'scarf', 'hat', 'bag', 'skirt', 'glasses', 'badge', 'gear', 'paint']) {
        if (!(k in c)) continue;
        if (isColour(c[k])) pal[k].set(c[k]);
        if (k in st && typeof st[k] === 'boolean' && k !== 'band') st[k] = isColour(c[k]); // null takes it off
      }
      layout();
    },
    setHeight(h) {
      st.H = clamp(num(h, st.H), 0.8, 2.3);
      person.height = st.H;
      layout();
    },
    remove() {}, // replaced by the crowd
    dispose() {},
  };

  layout();
  if (canCarry(o.carry)) person.setCarry(o.carry);
  return person;
}

// More scratch for laying out what is carried.
const _h = new THREE.Vector3();
const _o = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _b2 = new THREE.Vector3();
const _t2 = new THREE.Vector3();
const _r2 = new THREE.Vector3();
const _mi = new THREE.Matrix4();
