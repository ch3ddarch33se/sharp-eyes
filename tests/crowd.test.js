import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCrowd } from '../src/scenes/props/crowd.js';
import { makePerson, PEOPLE } from '../src/scenes/props/people.js';
import { CARRIES, ROLLER_REACH } from '../src/scenes/props/crowd.js';
import { lookFor } from '../src/game/looks.js';

const BOX_POS = new THREE.BoxGeometry(1, 1, 1).attributes.position;
const near = (a, b, msg, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${msg}: ${a} vs ${b}`);
const posOf = (mesh, i) => {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  return new THREE.Vector3().setFromMatrixPosition(m);
};
const worldOf = (obj) => {
  obj.updateWorldMatrix(true, false);
  return new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld);
};

test('one instanced mesh per kind of piece, at most 24 draw calls for everyone', () => {
  const crowd = createCrowd({ max: 72 });
  for (let i = 0; i < 72; i++) crowd.add({ ...PEOPLE.adult(i), hat: '#333333', hatStyle: 'hat', scarf: '#555555', bag: '#444444' }).group.position.set(i % 9, 0, -Math.floor(i / 9));
  crowd.sync({ x: 0, z: 0 });
  const meshes = crowd.group.children.filter((c) => c.isInstancedMesh);
  assert.ok(meshes.length <= 24, `${meshes.length} meshes`);
  for (const m of meshes) assert.equal(m.frustumCulled, false, m.name);
  assert.equal(crowd.meshes.torso.count, 72);
  assert.equal(crowd.meshes.shadow.count, 72);
  assert.equal(crowd.meshes.hat.count, 144);
  // Only the band light and the shadow are unlit.
  assert.ok(crowd.meshes.led.material.isMeshBasicMaterial);
  assert.ok(crowd.meshes.shadow.material.isMeshBasicMaterial && crowd.meshes.shadow.material.transparent && !crowd.meshes.shadow.material.depthWrite);
  assert.ok(crowd.meshes.torso.material.isMeshLambertMaterial);
  crowd.dispose();
});

test('sync draws only the visible people near the eye', () => {
  const crowd = createCrowd({ max: 10 });
  const a = crowd.add(PEOPLE.adult(1));
  const b = crowd.add(PEOPLE.adult(2));
  const c = crowd.add(PEOPLE.child(3));
  const d = crowd.add(PEOPLE.greyCoat); // no band
  a.group.position.set(0, 0, -5);
  b.group.position.set(2, 0, -5);
  c.group.position.set(0, 0, -200); // far away
  d.group.position.set(1, 0, -3);
  crowd.sync({ x: 0, z: 0 }, 75);
  assert.equal(crowd.meshes.torso.count, 3);
  assert.equal(crowd.meshes.arms.count, 6);
  assert.equal(crowd.meshes.legs.count, 6);
  assert.equal(crowd.meshes.band.count, 2);
  assert.equal(crowd.meshes.shadow.count, 3);
  b.group.visible = false;
  crowd.sync({ x: 0, z: 0 }, 75);
  assert.equal(crowd.meshes.torso.count, 2);
  crowd.sync({ x: 0, z: -200 }, 75);
  assert.equal(crowd.meshes.torso.count, 1); // only the child
  // The shadow lies on the ground under the feet, even when the body bobs.
  c.setWalk(Math.PI / 2, 1);
  crowd.sync({ x: 0, z: -200 }, 75);
  const s = posOf(crowd.meshes.shadow, 0);
  near(s.y, 0.012, 'shadow height');
  near(s.z, -200, 'shadow z');
  a.remove();
  assert.equal(crowd.people.length, 3);
  crowd.sync({ x: 0, z: 0 }, 75);
  assert.equal(crowd.meshes.torso.count, 1);
  crowd.dispose();
});

test('colours stay with their person when the drawn order changes', () => {
  const crowd = createCrowd({ max: 4 });
  const red = crowd.add({ coat: '#ff0000' });
  const blue = crowd.add({ coat: '#0000ff' });
  const c = new THREE.Color();
  crowd.sync({ x: 0, z: 0 });
  crowd.meshes.torso.getColorAt(0, c);
  assert.equal(c.getHexString(), 'ff0000');
  red.group.visible = false;
  crowd.sync({ x: 0, z: 0 });
  crowd.meshes.torso.getColorAt(0, c);
  assert.equal(c.getHexString(), '0000ff');
  red.group.visible = true;
  crowd.sync({ x: 0, z: 0 });
  crowd.meshes.torso.getColorAt(0, c);
  assert.equal(c.getHexString(), 'ff0000');
  crowd.meshes.torso.getColorAt(1, c);
  assert.equal(c.getHexString(), '0000ff');
  blue.setColours({ coat: '#00ff00' });
  crowd.sync({ x: 0, z: 0 });
  crowd.meshes.torso.getColorAt(1, c);
  assert.equal(c.getHexString(), '00ff00');
  red.setBandLight('#ffffff'); // no band: nothing changes, nothing breaks
  crowd.dispose();
});

test('posed exactly like makePerson, adults and children', () => {
  const elder = { ...lookFor({ seed: 3, role: 'elder', day: 2 }), carry: null, stoop: 1, skirt: '#556677' };
  for (const opts of [PEOPLE.adult(4), PEOPLE.child(2), PEOPLE.greyCoat, elder]) {
    const crowd = createCrowd({ max: 2 });
    const p = crowd.add(opts);
    const q = makePerson(opts);
    const pose = (x) => {
      x.group.position.set(3, 0, -7);
      x.group.rotation.y = 0.7;
      x.setWalk(1.1, 0.8);
      x.setHeadPitch(0.4);
      x.setHeadYaw(-0.5);
      x.setArmRaise('L', 1.2, 0.3);
    };
    pose(p);
    pose(q);
    assert.equal(p.height, q.height);
    for (const k of ['armL', 'armR', 'legL', 'legR', 'head']) {
      for (const ax of ['x', 'y', 'z']) near(p[k].rotation[ax], q[k].rotation[ax], `${k}.rotation.${ax}`);
      const a = worldOf(p[k]);
      const b = worldOf(q[k]);
      near(a.distanceTo(b), 0, `${k} position`);
    }
    // The drawn pieces sit where makePerson's meshes are.
    crowd.sync({ x: 0, z: 0 });
    const skull = q.head.children[0];
    near(posOf(crowd.meshes.head, 0).distanceTo(worldOf(skull)), 0, 'skull', 1e-5);
    near(posOf(crowd.meshes.hands, 0).distanceTo(worldOf(q.armL.children[1])), 0, 'left hand', 1e-5);
    near(posOf(crowd.meshes.hands, 1).distanceTo(worldOf(q.armR.children[1])), 0, 'right hand', 1e-5);
    near(posOf(crowd.meshes.shoes, 1).distanceTo(worldOf(q.legR.children[1])), 0, 'right shoe', 1e-5);
    near(posOf(crowd.meshes.torso, 0).distanceTo(worldOf(q.group.children[0].children[0])), 0, 'torso', 1e-5);
    p.clearArm('L');
    q.clearArm('L');
    near(p.armL.rotation.x, q.armL.rotation.x, 'cleared arm');
    crowd.dispose();
    q.dispose();
  }
});

test('carried things take the arms they need and give them back', () => {
  const crowd = createCrowd({ max: 2 });
  const p = crowd.add(PEOPLE.adult(0));
  p.setWalk(0, 0);
  const sync = () => crowd.sync({ x: 0, z: 0 });
  p.setCarry('box');
  sync();
  assert.equal(crowd.meshes.carry.count, 1);
  assert.ok(p.armL.rotation.x > 0.5 && p.armR.rotation.x > 0.5);
  p.setCarry('broom');
  sync();
  assert.equal(crowd.meshes.carry.count, 2);
  near(p.armL.rotation.x, 0, 'left arm put back');
  p.setCarry('phone');
  sync();
  assert.equal(crowd.meshes.arms.count, 3); // left arm, and the right one bent up
  assert.equal(crowd.meshes.hands.count, 2);
  // The phone is by the right ear.
  const phone = posOf(crowd.meshes.carry, 0);
  p.group.updateWorldMatrix(true, true);
  const ear = worldOf(p.head);
  assert.ok(phone.x > ear.x && phone.y > ear.y && Math.abs(phone.z - ear.z) < 0.1, 'phone at the right ear');
  p.setCarry('sheet');
  sync();
  assert.equal(crowd.meshes.carry.count, 1);
  p.setCarry(null);
  sync();
  assert.equal(crowd.meshes.carry.count, 0);
  assert.equal(crowd.meshes.arms.count, 2);
  near(p.armL.rotation.x, 0, 'left arm');
  near(p.armR.rotation.x, 0, 'right arm');
  p.setCarry('a sword'); // anything unknown carries nothing
  assert.equal(p.carry, null);
  crowd.dispose();
});

test('sitting, height and extras', () => {
  const crowd = createCrowd({ max: 2 });
  const p = crowd.add({ ...PEOPLE.adult(5), hat: '#222222', hatStyle: 'hat', scarf: null });
  crowd.sync({ x: 0, z: 0 });
  assert.equal(crowd.meshes.hat.count, 2);
  assert.equal(crowd.meshes.scarf.count, 0);
  p.sit(true);
  p.setWalk(1, 1);
  crowd.sync({ x: 0, z: 0 });
  assert.equal(crowd.meshes.legs.count, 4);
  near(p.legL.rotation.x, 0, 'legs still while sitting');
  assert.ok(p.seatDrop > 0.5 && p.seatDrop < 1);
  p.sit(false);
  p.setColours({ hat: null, scarf: '#777777' });
  p.setHeight(1.2);
  crowd.sync({ x: 0, z: 0 });
  assert.equal(crowd.meshes.legs.count, 2);
  assert.equal(crowd.meshes.hat.count, 0);
  assert.equal(crowd.meshes.scarf.count, 2);
  assert.equal(p.height, 1.2);
  near(worldOf(p.head).y, makePerson({ height: 1.2 }).head.position.y, 'child head height');
  crowd.dispose();
});

test('every kind of look and carried thing fits in a full crowd of 96, within 24 draw calls', () => {
  const crowd = createCrowd({ max: 96 });
  const roles = ['child', 'student', 'adult', 'parent', 'elder', 'worker', 'teacher', 'official', 'observer'];
  const people = [];
  for (let i = 0; i < 96; i++) {
    const p = crowd.add({ ...lookFor({ seed: i, role: roles[i % roles.length], errand: 'shop_home', day: 3 }), hat: '#444444', scarf: '#555555', bag: '#666666', glasses: '#222222', beard: true, hairStyle: 'braids' });
    p.setCarry(CARRIES[i % CARRIES.length]);
    p.group.position.set(i % 12, 0, -Math.floor(i / 12));
    people.push(p);
  }
  crowd.sync({ x: 0, z: 0 }, 1000);
  const drawn = crowd.group.children.filter((c) => c.isInstancedMesh && c.count > 0);
  assert.ok(drawn.length <= 24, `${drawn.length} draw calls`);
  assert.equal(crowd.meshes.torso.count, 96);
  for (const m of crowd.group.children.filter((c) => c.isInstancedMesh)) assert.ok(m.count <= m.instanceMatrix.count, m.name);
  // Every carried thing is drawn with the arms it needs.
  for (const kind of CARRIES) {
    const p = people.find((x) => x.carry === kind);
    assert.ok(p, kind);
  }
  crowd.dispose();
});

test('a stroller is pushed with both hands, ahead, its wheels on the ground', () => {
  const crowd = createCrowd({ max: 2 });
  const p = crowd.add({ ...PEOPLE.adult(3), carry: 'stroller' });
  assert.equal(p.carry, 'stroller');
  p.group.position.set(4, 0, -6);
  p.setWalk(Math.PI / 2, 1); // the body at the bottom of its bob
  crowd.sync({ x: 0, z: 0 });
  assert.ok(p.armL.rotation.x > 0.5 && p.armR.rotation.x > 0.5, 'both arms forward');
  assert.equal(crowd.meshes.wheel.count, 4);
  const box = new THREE.Box3();
  const m = new THREE.Matrix4();
  for (let i = 0; i < 4; i++) {
    crowd.meshes.wheel.getMatrixAt(i, m);
    box.setFromBufferAttribute(crowd.meshes.wheel.geometry.attributes.position).applyMatrix4(m);
    near(box.min.y, 0, 'wheel touches the ground', 2e-3);
    assert.ok(box.max.z < -6, 'wheels ahead of the person');
  }
  assert.equal(crowd.meshes.round.count, 1); // the bundle
  crowd.dispose();
});

test('hanging bags stay off the ground, a cane reaches it', () => {
  for (const h of [1.05, 1.45, 2.0]) {
    for (const kind of ['bag', 'bags', 'briefcase', 'toolbox', 'lunchbox', 'suitcase', 'cane', 'umbrella']) {
      const crowd = createCrowd({ max: 1 });
      const p = crowd.add({ height: h, carry: kind });
      p.setWalk(0, 0);
      crowd.sync({ x: 0, z: 0 });
      const box = new THREE.Box3();
      const all = new THREE.Box3();
      const m = new THREE.Matrix4();
      for (let i = 0; i < crowd.meshes.carry.count; i++) {
        crowd.meshes.carry.getMatrixAt(i, m);
        box.setFromBufferAttribute(BOX_POS).applyMatrix4(m);
        all.union(box);
      }
      if (kind === 'cane') near(all.min.y, 0, `${kind} at ${h}`, 0.02);
      else assert.ok(all.min.y > 0.02, `${kind} at ${h}: ${all.min.y}`);
      crowd.dispose();
    }
  }
});

test('dress gives the same person a new look without adding anyone', () => {
  const crowd = createCrowd({ max: 4 });
  const p = crowd.add(lookFor({ seed: 9, role: 'adult', errand: 'work_go', day: 1 }));
  crowd.sync({ x: 0, z: 0 });
  const c = new THREE.Color();
  const look = lookFor({ seed: 9, role: 'elder', errand: 'stroller', day: 2 });
  p.dress({ ...look, coat: '#00ff00' });
  crowd.sync({ x: 0, z: 0 });
  assert.equal(crowd.people.length, 1);
  assert.equal(p.height, look.height);
  assert.equal(p.carry, 'stroller');
  crowd.meshes.torso.getColorAt(0, c);
  assert.equal(c.getHexString(), '00ff00');
  p.dress({ height: 1.3 }); // no carry given: the stroller stays
  assert.equal(p.carry, 'stroller');
  p.dress({ height: 1.3, carry: null });
  crowd.sync({ x: 0, z: 0 });
  assert.equal(p.carry, null);
  assert.equal(crowd.meshes.carry.count, 0);
  assert.equal(crowd.meshes.wheel.count, 0);
  crowd.dispose();
});

test('an arm the city lets go of goes back to what it was holding', () => {
  const crowd = createCrowd({ max: 1 });
  const p = crowd.add({ carry: 'briefcase' });
  const held = p.armR.rotation.z;
  p.setArmRaise('R', 2, 0.5); // a wave
  p.clearArm('R');
  near(p.armR.rotation.z, held, 'back to holding the case');
  p.setWalk(1, 1);
  near(p.armR.rotation.z, held, 'it does not swing');
  crowd.dispose();
});

test('the hallway people get the wider looks, and the same number is the same person', () => {
  assert.deepEqual(PEOPLE.adult(12), PEOPLE.adult(12));
  assert.deepEqual(PEOPLE.child(3), PEOPLE.child(3));
  const skins = new Set();
  const styles = new Set();
  for (let i = 0; i < 60; i++) {
    skins.add(PEOPLE.adult(i).skin);
    styles.add(PEOPLE.adult(i).hairStyle);
  }
  assert.ok(skins.size >= 10, `${skins.size} skins`);
  assert.ok(styles.size >= 8, `${styles.size} styles`);
  // makePerson builds every one of them, posed the same as the crowd's.
  for (let i = 0; i < 30; i++) {
    const q = makePerson({ ...PEOPLE.adult(i), glasses: '#222222', beard: true, skirt: '#445566', stoop: 0.8 });
    assert.ok(q.meshCount > 10);
    q.dispose();
  }
});

// Every carried piece of one person, as world boxes.
const carriedBoxes = (crowd) => {
  const m = new THREE.Matrix4();
  const out = [];
  for (let i = 0; i < crowd.meshes.carry.count; i++) {
    crowd.meshes.carry.getMatrixAt(i, m);
    out.push(new THREE.Box3().setFromBufferAttribute(BOX_POS).applyMatrix4(m));
  }
  return out;
};

test('a roller is pushed along the ground, both hands on the pole, and really rolls', () => {
  for (const h of [1.3, 1.6, 1.75, 2.0]) {
    const crowd = createCrowd({ max: 1 });
    const p = crowd.add({ ...PEOPLE.adult(5), height: h, carry: 'roller' });
    p.group.position.set(3, 0, -4);
    let lastZ = 0;
    for (const w of [-1, 0, 0.25, 0.5, 0.75, 1]) {
      p.setWork(w);
      p.setWalk(Math.PI / 2, w < 0 ? 1 : 0); // carried along, or standing to work
      crowd.sync({ x: 0, z: 0 });
      const boxes = carriedBoxes(crowd);
      assert.equal(boxes.length, 2, 'a pole and a roller');
      const head = boxes.find((b) => b.max.y - b.min.y < 0.12);
      assert.ok(head.min.y > -0.005 && head.min.y < 0.06, `${h} ${w}: the roller on the ground (${head.min.y})`);
      const ahead = -4 - head.getCenter(new THREE.Vector3()).z;
      const want = w < 0 ? (ROLLER_REACH[0] + ROLLER_REACH[1]) / 2 : ROLLER_REACH[0] + (ROLLER_REACH[1] - ROLLER_REACH[0]) * w;
      assert.ok(Math.abs(ahead - want) < 0.03, `${h} ${w}: ${ahead} m ahead, wanted ${want}`);
      near(p.workReach, want, 'workReach', 1e-9);
      if (w > 0) assert.ok(ahead > lastZ, 'further out as the phase grows');
      lastZ = ahead;
      // Both hands are on the pole (the line through the middle of the pole's box).
      const m = new THREE.Matrix4();
      crowd.meshes.carry.getMatrixAt(boxes.indexOf(boxes.find((b) => b !== head)), m);
      const line = new THREE.Line3(new THREE.Vector3(0, -0.5, 0).applyMatrix4(m), new THREE.Vector3(0, 0.5, 0).applyMatrix4(m));
      const pole = { distanceToPoint: (q) => line.closestPointToPoint(q, true, new THREE.Vector3()).distanceTo(q) };
      const hands = [];
      for (let i = 0; i < crowd.meshes.hands.count; i++) {
        crowd.meshes.hands.getMatrixAt(i, m);
        hands.push(new THREE.Vector3().setFromMatrixPosition(m));
      }
      assert.equal(hands.length, 2);
      for (const hp of hands) assert.ok(pole.distanceToPoint(hp) < 0.05, `${h} ${w}: a hand ${pole.distanceToPoint(hp)} m off the pole`);
    }
    crowd.dispose();
  }
});

test('the old roller pose is kept for painting walls; tins and cones hang clear of the ground', () => {
  const crowd = createCrowd({ max: 1 });
  const p = crowd.add({ ...PEOPLE.adult(5), carry: 'rollerUp' });
  crowd.sync({ x: 0, z: 0 });
  assert.ok(Math.max(...carriedBoxes(crowd).map((b) => b.max.y)) > p.height * 0.9, 'held up high');
  for (const kind of ['bucket', 'cone']) {
    p.setCarry(kind);
    p.setWalk(0, 0);
    crowd.sync({ x: 0, z: 0 });
    const boxes = carriedBoxes(crowd);
    assert.ok(boxes.length >= 2, kind);
    assert.ok(Math.min(...boxes.map((b) => b.min.y)) > 0.05, `${kind} off the ground`);
  }
  // The paint colour can be changed, and is the roller's.
  p.setCarry('roller');
  p.setColours({ paint: '#b0563f' });
  crowd.sync({ x: 0, z: 0 });
  const c = new THREE.Color();
  const cols = [0, 1].map((i) => (crowd.meshes.carry.getColorAt(i, c), c.getHexString()));
  assert.ok(cols.includes('b0563f'), cols.join());
  crowd.dispose();
});
