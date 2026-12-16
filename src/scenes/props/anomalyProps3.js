import * as THREE from 'three';
import { CORRIDOR } from './corridor.js';
import { makeKit, makeCanvas, canvasTexture } from './anomalyProps.js';

// The things in the hallway that can reach you. Built like the other props (anomalyProps.js):
// each returns { group, dispose, ... }. Nothing is shown hurting anybody: they reach, and the
// lights go (src/scenes/walk.js).

const { H } = CORRIDOR;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const PALE = '#e6dfd4';
const JOINT = '#cbbfb1';

// --- crawler: long and thin, flat against the ceiling, face down, arms out ahead. Its head is
// the only part that moves until it lets go. setDrop(k): 0 holding on, 1 hanging by its feet
// with its face where yours is.
export function crawler(x, s) {
  const kit = makeKit();
  const group = new THREE.Group();
  const top = H - 0.02;
  group.position.set(x, top, -s);
  const skin = kit.mat('#cfc8bd'); // close to the ceiling's own colour
  const dark = kit.mat('#8f877c');
  const black = kit.mat('#050505');
  const bone = (r, len) => kit.geo(new THREE.CapsuleGeometry(r, len, 3, 8).rotateX(Math.PI / 2));
  // Hangs from its hips when it lets go: everything above them turns about this point.
  const trunk = new THREE.Group();
  trunk.position.set(0, -0.09, -0.35);
  group.add(trunk);
  const body = kit.mesh(bone(0.09, 0.62), skin, trunk, 0, 0, 0.38);
  body.scale.set(1.25, 0.75, 1);
  for (let i = 0; i < 5; i++) kit.mesh(kit.geo(new THREE.BoxGeometry(0.2, 0.012, 0.018)), dark, trunk, 0, -0.068, 0.22 + i * 0.1);
  const head = new THREE.Group();
  head.position.set(0, -0.03, 0.83);
  trunk.add(head);
  kit.mesh(kit.geo(new THREE.SphereGeometry(0.115, 14, 10)), skin, head).scale.set(0.82, 0.8, 1.15);
  const eye = kit.geo(new THREE.SphereGeometry(0.026, 10, 8));
  for (const side of [-1, 1]) kit.mesh(eye, black, head, side * 0.042, -0.068, 0.05);
  kit.mesh(kit.geo(new THREE.BoxGeometry(0.05, 0.012, 0.012)), black, head, 0, -0.085, -0.03);
  const limb = (parent, side, z, out, fore, upper, lower) => {
    const a = new THREE.Group();
    a.position.set(side * 0.09, 0.02, z);
    a.rotation.y = side * out;
    parent.add(a);
    kit.mesh(bone(0.026, upper), skin, a, 0, 0, upper / 2);
    const b = new THREE.Group();
    b.position.set(0, 0, upper);
    b.rotation.y = side * fore;
    a.add(b);
    kit.mesh(kit.geo(new THREE.SphereGeometry(0.034, 8, 6)), dark, b);
    kit.mesh(bone(0.02, lower), skin, b, 0, 0, lower / 2);
    for (const f of [-0.35, -0.1, 0.15, 0.4]) {
      const finger = kit.mesh(bone(0.008, 0.13), skin, b, Math.sin(f) * 0.07, 0.01, lower + 0.07);
      finger.rotation.y = f;
    }
    return a;
  };
  const arms = [limb(trunk, -1, 0.66, 0.9, -1.0, 0.36, 0.4), limb(trunk, 1, 0.66, 0.9, -1.0, 0.36, 0.4)];
  limb(group, -1, -0.38, 2.2, 0.9, 0.36, 0.36).position.y = -0.07;
  limb(group, 1, -0.38, 2.2, 0.9, 0.36, 0.36).position.y = -0.07;
  let t = 0;
  let drop = 0;
  return {
    group,
    // It follows whoever is coming with its head, very slowly.
    update(dt, player) {
      t += dt;
      if (!player || drop > 0) return;
      const want = clamp(Math.atan2(player.x - x, s - player.s + 0.3), -0.9, 0.9);
      head.rotation.y += clamp(want - head.rotation.y, -0.5 * dt, 0.5 * dt);
      trunk.position.y = -0.09 - 0.006 * Math.sin(t * 1.4); // breathing
    },
    setDrop(k) {
      drop = clamp(k, 0, 1);
      const e = drop * drop;
      trunk.rotation.x = e * 1.45; // hanging down from the hips
      head.rotation.x = -e * 1.45; // and its face comes up to yours
      for (const [i, a] of arms.entries()) a.rotation.y = (i ? 1 : -1) * (0.9 - e * 0.75);
    },
    dispose: kit.dispose,
  };
}

// --- reach: two arms, much too long, out of a dark doorway. In the open leaf's door group:
// +x is into the corridor. setOut(k): 0 inside, 1 a little past the middle of the corridor.
export function reach() {
  const kit = makeKit();
  const group = new THREE.Group();
  const skin = kit.mat(PALE);
  const joint = kit.mat(JOINT);
  const len = 1.5;
  const arm = kit.geo(new THREE.CapsuleGeometry(0.036, len, 3, 8).rotateZ(Math.PI / 2).translate(-len / 2, 0, 0));
  const finger = kit.geo(new THREE.CapsuleGeometry(0.011, 0.17, 3, 6).rotateZ(Math.PI / 2).translate(0.1, 0, 0));
  const palm = kit.geo(new THREE.BoxGeometry(0.11, 0.035, 0.1));
  const hands = [
    [1.45, 0.16],
    [1.05, -0.14],
  ].map(([y, z], i) => {
    const h = new THREE.Group();
    h.position.set(0, y, z);
    group.add(h);
    kit.mesh(arm, skin, h);
    kit.mesh(palm, joint, h, 0.04, 0, 0);
    [-0.42, -0.14, 0.14, 0.42].forEach((a, n) => {
      const f = kit.mesh(finger, skin, h, 0.09, 0, a * 0.1);
      f.rotation.y = -a;
      f.scale.x = n === 1 || n === 2 ? 1.15 : 0.95;
    });
    h.rotation.z = i ? 0.12 : -0.12;
    return h;
  });
  group.visible = false;
  return {
    group,
    setOut(k) {
      const e = clamp(k, 0, 1);
      group.visible = e > 0.01;
      for (const [i, h] of hands.entries()) h.position.x = -0.1 + e * (1.25 + i * 0.15);
    },
    dispose: kit.dispose,
  };
}

// --- stepsBehind: wet prints left on the floor one at a time by somebody who is not there.
// put(x, s, heading, right) sets down the next one; the oldest is picked up again.
export function printTrail(count = 26) {
  const kit = makeKit();
  const group = new THREE.Group();
  const [c, g] = makeCanvas(64, 128);
  g.fillStyle = 'rgba(52,40,36,0.62)';
  const oval = (x, y, rx, ry) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  oval(34, 102, 14, 19);
  oval(38, 78, 11, 20);
  oval(30, 54, 19, 18);
  for (const [x, y, r] of [[18, 24, 8], [30, 18, 6], [40, 20, 5], [48, 25, 5], [54, 33, 4]]) oval(x, y, r, r + 1);
  const mat = kit.mat('#ffffff', {
    map: canvasTexture(kit, c),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const foot = kit.geo(new THREE.PlaneGeometry(0.12, 0.25));
  const prints = Array.from({ length: count }, () => {
    const m = kit.mesh(foot, mat, group);
    m.rotation.order = 'YXZ';
    m.visible = false;
    return m;
  });
  let next = 0;
  return {
    group,
    put(x, s, forward, right) {
      const m = prints[next % count];
      next += 1;
      m.visible = true;
      m.scale.x = right ? 1 : -1;
      m.position.set(clamp(x + (right ? 0.1 : -0.1), -1.35, 1.35), 0.004, -s);
      m.rotation.set(-Math.PI / 2, forward ? 0 : Math.PI, 0);
    },
    dispose: kit.dispose,
  };
}
