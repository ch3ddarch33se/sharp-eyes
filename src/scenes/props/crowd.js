import * as THREE from 'three';
import { HEAD, FACE, HAIR, HAIR_STYLES } from './headShapes.js';

// A whole street of people for a handful of draw calls. Every person is the same set of
// light Object3D joints as makePerson (people.js): group > body > head, arms, legs, posed
// with exactly the same numbers and signs, so they look and move like the people in the
// hallway. But nothing is drawn by the joints: each kind of piece (every torso, every head,
// every shoe...) is one InstancedMesh for the whole crowd, and sync() writes where each
// piece is once a frame, after everyone has moved. 72 people cost 15 draw calls.
//
// Facing: a person looks down -Z, their left is -X, origin on the floor between the feet.
// The crowd's group must stay at the origin: pieces are written in world space.

const BOX = new THREE.BoxGeometry(1, 1, 1);
const DISC = new THREE.CircleGeometry(0.5, 16).rotateX(-Math.PI / 2);

// Each kind of piece, its shape, and how many one person can show at once.
// The long coat is a torso of another size, so it shares the torso's draw call.
const KINDS = {
  torso: { geo: BOX, each: 1 },
  head: { geo: HEAD, each: 1 },
  hair: { geo: HAIR, each: 2 }, // the cap, and for some a length down the neck or a bun
  eyes: { geo: FACE, each: 1 },
  arms: { geo: BOX, each: 3 }, // two arms, or one arm and a bent one holding a phone
  hands: { geo: BOX, each: 2 },
  legs: { geo: BOX, each: 4 }, // two legs, or two thighs and two shins when sitting
  shoes: { geo: BOX, each: 2 },
  band: { geo: BOX, each: 1 },
  led: { geo: BOX, each: 1, basic: true },
  scarf: { geo: BOX, each: 2 },
  hat: { geo: BOX, each: 2 },
  bag: { geo: BOX, each: 1 },
  carry: { geo: BOX, each: 2 },
  shadow: { geo: DISC, each: 1, shadow: true },
};
const KIND_NAMES = Object.keys(KINDS);

const LED_OFF = '#23282c';
// The things people carry keep their own colours.
const THING = {
  phone: new THREE.Color('#1b1d20'),
  box: new THREE.Color('#b59a72'),
  wood: new THREE.Color('#8a7356'),
  straw: new THREE.Color('#c9b27a'),
  pole: new THREE.Color('#8a8e92'),
  paint: new THREE.Color('#ebeae4'),
  paper: new THREE.Color('#e6e3da'),
};
const CARRIES = ['phone', 'box', 'broom', 'roller', 'sheet'];

function num(v, def) {
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
const isColour = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '');

// Scratch objects for laying pieces out (not used per frame).
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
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
    else mat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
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
  const st = {
    H: clamp(num(o.height, 1.75), 0.8, 2.3),
    longCoat: !!o.longCoat,
    band: !!o.band,
    eyes: o.face !== 'none',
    hat: isColour(o.hat),
    scarf: isColour(o.scarf),
    bag: isColour(o.bag),
    hairStyle: o.hairStyle,
    carry: null,
    sitting: false,
  };
  const col = (v, def) => new THREE.Color(isColour(v) ? v : def);
  const pal = {
    coat: col(o.coat, '#6b7178'),
    pants: col(o.pants, '#3e4146'),
    skin: col(o.skin, '#bfa594'),
    hair: col(o.hair, '#3a332e'),
    shoes: col(o.shoes, '#2b2d30'),
    eyes: col(null, '#1c1e20'),
    band: col(null, '#1f2326'),
    led: col(null, LED_OFF),
    scarf: col(o.scarf, '#7a6f64'),
    hat: col(o.hat, '#4a4d52'),
    bag: col(o.bag, '#5a5650'),
  };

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
  const P = {
    torso: piece('torso', body, pal.coat),
    skull: piece('head', head, pal.skin),
    hair: piece('hair', head, pal.hair),
    hairMore: piece('hair', head, pal.hair),
    eyes: piece('eyes', head, pal.eyes),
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
    brim: piece('hat', head, pal.hat),
    crown: piece('hat', head, pal.hat),
    bag: piece('bag', body, pal.bag),
    // The right arm bent up to the ear, for the phone.
    bentUpper: piece('arms', body, pal.coat),
    bentFore: piece('arms', body, pal.coat),
    earHand: piece('hands', body, pal.skin),
    phone: piece('carry', body, THING.phone),
    box: piece('carry', body, THING.box),
    broom: piece('carry', body, THING.wood),
    broomHead: piece('carry', body, THING.straw),
    roller: piece('carry', body, THING.pole),
    rollerHead: piece('carry', body, THING.paint),
    sheet: piece('carry', body, THING.paper),
  };

  let d = {}; // proportions, worked out by layout()

  const boxAt = (pc, sx, sy, sz, x, y, z) => pc.local.makeScale(sx, sy, sz).setPosition(x, y, z);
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

  // Proportions as fractions of height, exactly as makePerson; children get a bigger head.
  function layout() {
    const H = st.H;
    const child = H < 1.5;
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
    const headY = neck + headH / 2;
    d = { H, headH, headW, headD, hipY, neck, torsoH, torsoW, torsoD, armT, armLen, handLen, legW, legD, shoeH, shoeL, legLen, shoulderY, shoulderX, headY };

    const front = st.longCoat ? torsoD * 0.6 : torsoD / 2; // the front face of the torso
    if (st.longCoat) {
      const kneeY = H * 0.28;
      const top = hipY + torsoH;
      boxAt(P.torso, torsoW * 1.04, top - kneeY, torsoD * 1.2, 0, (top + kneeY) / 2, 0);
    } else {
      boxAt(P.torso, torsoW, torsoH, torsoD, 0, hipY + torsoH / 2, 0);
    }

    head.position.set(0, hipY + torsoH, 0);
    boxAt(P.skull, headW, headH, headD, 0, headY, 0);
    boxAt(P.hair, headW, headH, headD, 0, headY, 0);
    const more = HAIR_STYLES[st.hairStyle];
    if (more) boxAt(P.hairMore, headW * more.size[0], headH * more.size[1], headD * more.size[2], headW * more.at[0], headY + headH * more.at[1], headD * more.at[2]);
    P.hairMore.on = !!more && !(st.hat && st.hairStyle === 'bun');
    boxAt(P.eyes, headW, headH, headD, 0, headY, 0);
    P.eyes.on = st.eyes;

    armL.position.set(-shoulderX, shoulderY, 0);
    armR.position.set(shoulderX, shoulderY, 0);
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
        boxAt(leg, legW, legD, thighL + legD / 2, 0, 0, -thighL / 2);
        boxAt(shin, legW, shinL, legD, 0, -shinL / 2, -thighL);
        boxAt(shoe, legW * 0.95, shoeH, shoeL, 0, -shinL - shoeH / 2, -thighL - shoeL * 0.22);
      } else {
        boxAt(leg, legW, legLen, legD, 0, -legLen / 2, 0);
        boxAt(shoe, legW * 0.95, shoeH, shoeL, 0, -legLen - shoeH / 2, -shoeL * 0.22);
      }
      shin.on = st.sitting;
    }

    // Scarf: a band round the neck and one end hanging down the front.
    boxAt(P.scarf, torsoW * 0.62, H * 0.045, torsoD * 1.3, 0, hipY + torsoH + neck * 0.2, 0);
    boxAt(P.scarfTail, torsoW * 0.17, torsoH * 0.36, H * 0.012, torsoW * 0.16, hipY + torsoH * 0.78, -front - H * 0.008);
    P.scarf.on = P.scarfTail.on = st.scarf;
    // Hat: a brim and a crown, sitting on the hair.
    boxAt(P.brim, headW * 1.3, headH * 0.06, headD * 1.3, 0, headY + headH * 0.42, 0);
    boxAt(P.crown, headW * 0.92, headH * 0.38, headD * 0.92, 0, headY + headH * 0.62, 0);
    P.brim.on = P.crown.on = st.hat;
    // Bag: a satchel worn on the back, clear of the swinging arms.
    boxAt(P.bag, torsoW * 0.78, torsoH * 0.55, H * 0.07, 0, hipY + torsoH * 0.5, front + H * 0.035);
    P.bag.on = st.bag;

    layoutCarry();
  }

  // --- What is in their hands ---
  const carryArms = { L: false, R: false };
  function raise(side, forward, out) {
    person.setArmRaise(side, forward, out);
    carryArms[side] = true;
  }
  function layoutCarry() {
    for (const k of ['bentUpper', 'bentFore', 'earHand', 'phone', 'box', 'broom', 'broomHead', 'roller', 'rollerHead', 'sheet']) P[k].on = false;
    P.upperR.on = P.handR.on = true;
    for (const side of ['L', 'R']) {
      if (carryArms[side]) {
        carryArms[side] = false;
        person.clearArm(side);
      }
    }
    const { H, armT, armLen, handLen, headW, headH, headD, shoulderX, shoulderY, hipY, torsoH, neck } = d;
    const hand = new THREE.Vector3();
    const other = new THREE.Vector3();
    switch (st.carry) {
      case 'phone': {
        // The right arm folds up so the hand holds the phone to the right ear.
        P.upperR.on = P.handR.on = false;
        const sh = new THREE.Vector3(shoulderX, shoulderY, 0);
        const elbow = new THREE.Vector3(shoulderX + armT, shoulderY - armLen * 0.3, -armLen * 0.38);
        const ear = new THREE.Vector3(headW / 2 + armT * 0.45, hipY + torsoH + neck + headH * 0.45, -headD * 0.05);
        segment(P.bentUpper, sh, elbow, armT, armT * 1.05);
        segment(P.bentFore, elbow, ear, armT * 0.95, armT);
        boxAt(P.earHand, armT * 0.8, handLen, armT * 0.9, ear.x, ear.y, ear.z);
        boxAt(P.phone, H * 0.008, H * 0.07, H * 0.036, headW / 2 + H * 0.004, ear.y + H * 0.01, -headD * 0.12);
        P.bentUpper.on = P.bentFore.on = P.earHand.on = P.phone.on = true;
        break;
      }
      case 'box': {
        raise('L', 0.85, -0.12);
        raise('R', 0.85, -0.12);
        handAt(hand, 'R', 0.85, -0.12);
        const w = Math.max(H * 0.12, hand.x * 2 - armT * 0.7);
        boxAt(P.box, w, H * 0.17, H * 0.17, 0, hand.y + H * 0.04, hand.z + H * 0.02);
        P.box.on = true;
        break;
      }
      case 'broom': {
        // Pushed along: the head on the ground ahead, the pole up through the right hand.
        raise('R', 0.45, 0.08);
        handAt(hand, 'R', 0.45, 0.08);
        const foot = new THREE.Vector3(hand.x, H * 0.03, hand.z - H * 0.32);
        const top = other.subVectors(hand, foot).normalize().multiplyScalar(H * 0.22).add(hand);
        segment(P.broom, foot, top, H * 0.018, H * 0.018);
        boxAt(P.broomHead, H * 0.22, H * 0.05, H * 0.07, foot.x, foot.y, foot.z);
        P.broom.on = P.broomHead.on = true;
        break;
      }
      case 'roller': {
        // Held up, ready for a wall: the roller at the top of the pole.
        raise('R', 0.9, 0.05);
        handAt(hand, 'R', 0.9, 0.05);
        const low = new THREE.Vector3(hand.x, hand.y - H * 0.1, hand.z + H * 0.04);
        const top = other.set(hand.x, hand.y + H * 0.5, hand.z - H * 0.3);
        segment(P.roller, low, top, H * 0.016, H * 0.016);
        boxAt(P.rollerHead, H * 0.15, H * 0.045, H * 0.045, top.x, top.y, top.z);
        P.roller.on = P.rollerHead.on = true;
        break;
      }
      case 'sheet': {
        // An open newspaper held up in front, at chest height.
        raise('L', 1.15, 0.12);
        raise('R', 1.15, 0.12);
        handAt(hand, 'R', 1.15, 0.12);
        boxAt(P.sheet, Math.max(H * 0.3, hand.x * 2 + armT), H * 0.22, H * 0.006, 0, hand.y + H * 0.06, hand.z - armT * 0.5);
        P.sheet.on = true;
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
  const swingLeg = 0.45;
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
      if (!st.band) return;
      if (color === null || color === undefined || color === false) pal.led.set(LED_OFF);
      else if (isColour(color)) pal.led.set(color);
      else return;
      person.ver++;
    },
    // null | 'phone' | 'box' | 'broom' | 'roller' | 'sheet'. It takes the arms it needs
    // and gives them back on null.
    setCarry(kind) {
      st.carry = CARRIES.includes(kind) ? kind : null;
      layoutCarry();
    },
    get carry() {
      return st.carry;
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
    setColours(c = {}) {
      if (!c || typeof c !== 'object') return;
      for (const k of ['coat', 'pants', 'hair', 'skin', 'shoes', 'scarf', 'hat', 'bag']) {
        if (!(k in c)) continue;
        if (isColour(c[k])) pal[k].set(c[k]);
        if (k === 'scarf' || k === 'hat' || k === 'bag') st[k] = isColour(c[k]); // null takes it off
      }
      person.ver++;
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
  return person;
}
