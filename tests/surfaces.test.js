import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { COLOURS, createCityKit } from '../src/scenes/props/cityKit.js';
import { dress, dressKit, kindOf, makePicture, patchShader, noiseTexture, SURFACE_KINDS } from '../src/scenes/props/surfaces.js';
import { GRADE, applyGrade } from '../src/engine/renderer.js';
import { createSunShadow, createBlobs } from '../src/scenes/props/sunShadow.js';

const lambertShader = () => ({
  uniforms: {},
  vertexShader: THREE.ShaderLib.lambert.vertexShader,
  fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
});

test('every material of the kit is given a kind, and the important ones the right one', () => {
  for (const key of Object.keys(COLOURS)) {
    if (key === 'void' || key === 'interior') continue; // dark insides stay as they are
    assert.ok(SURFACE_KINDS.includes(kindOf(key)), `${key}: ${kindOf(key)}`);
  }
  assert.equal(kindOf('wall'), 'plaster');
  assert.equal(kindOf('asphalt'), 'asphalt');
  assert.equal(kindOf('paving'), 'paving');
  assert.equal(kindOf('glass'), 'glass');
  assert.equal(kindOf('grass'), 'grass');
  assert.equal(kindOf('market:brick'), 'brick');
  assert.equal(kindOf('oldQuarterRoofTiles'), 'roof');
  assert.equal(kindOf('void'), '');
});

test('dressing keeps the authors\' colours and maps, and makes few programs', () => {
  const kit = createCityKit({ lampText: 'X' });
  kit.mat('quarterBrick', '#a0705a');
  const before = Object.fromEntries(Object.entries(kit.mats).map(([k, m]) => [k, m.color.getHex()]));
  const d = dressKit(kit, { quality: 'high' });
  assert.equal(d.kinds.wall, 'plaster');
  assert.equal(d.kinds.quarterBrick, 'brick');
  const keys = new Set();
  for (const [k, m] of Object.entries(kit.mats)) {
    assert.equal(m.color.getHex(), before[k], k);
    if (m.userData.dress) keys.add(m.customProgramCacheKey());
  }
  assert.ok(kit.mats.paving.map, 'the paving keeps its own picture');
  assert.ok(keys.size <= 14, `${keys.size} programs`);
  // Again: nothing is done twice; low quality changes the programs, not the colours.
  dressKit(kit);
  d.setQuality('low');
  assert.match(kit.mats.wall.customProgramCacheKey(), /low/);
  assert.equal(kit.mats.wall.color.getHex(), before.wall);
});

test('the shader patch finds every place it needs in three.js\'s own shader', () => {
  for (const kind of SURFACE_KINDS) {
    const s = patchShader(lambertShader(), { kind, quality: 'high' });
    assert.match(s.vertexShader, /vDressPos = \( modelMatrix \* dressP \)\.xyz/);
    assert.match(s.vertexShader, /instanceMatrix \* dressP/, 'people and cars (instanced) keep working');
    assert.match(s.fragmentShader, /uniform sampler2D dressNoise/);
    assert.match(s.fragmentShader, /vec3 dressN = normalize/);
    assert.match(s.fragmentShader, /totalEmissiveRadiance \+= dressGlow/);
    assert.match(s.fragmentShader, /dressShadow\( directionalShadowMap\[ i \]/);
    assert.match(s.fragmentShader, /gl_FragColor\.rgb \*= uGradeExposure/);
    assert.ok(s.fragmentShader.indexOf('uGradeExposure;') < s.fragmentShader.indexOf('#include <fog_fragment>'), 'graded before the fog');
    assert.equal(s.uniforms.uGradeExposure, GRADE.uGradeExposure, 'one shared grade');
    const looks = (s.fragmentShader.match(/texture2D\( dress/g) || []).length;
    assert.ok(looks <= 2, `${kind}: ${looks} lookups`);
  }
  const low = patchShader(lambertShader(), { kind: 'plaster', quality: 'low' });
  assert.doesNotMatch(low.fragmentShader, /#define DRESS_DETAIL/);
  assert.match(patchShader(lambertShader(), { kind: 'glass', quality: 'high' }).fragmentShader, /#define DRESS_GLASS/);
});

test('the pictures change detail, not brightness: each averages close to no change', () => {
  for (const kind of SURFACE_KINDS) {
    const m = new THREE.MeshLambertMaterial();
    dress(m, kind);
    const s = patchShader(lambertShader(), { kind, quality: 'high' });
    const tex = s.uniforms.dressMap && s.uniforms.dressMap.value;
    if (!tex) continue;
    const { data, width, height } = tex.image;
    assert.ok(width <= 512 && height <= 512, kind);
    assert.ok(tex.generateMipmaps && tex.minFilter === THREE.LinearMipmapLinearFilter && tex.anisotropy >= 4, `${kind}: mipmaps`);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
    const mean = (sum / (data.length / 4)) / 128;
    assert.ok(mean > 0.93 && mean < 1.07, `${kind}: mean ${mean.toFixed(3)}`);
  }
  assert.equal(noiseTexture(), noiseTexture(), 'one noise picture for everybody');
  const p = makePicture(4, 1, () => [1, 2, 0]);
  assert.deepEqual([...p.slice(0, 4)], [128, 255, 0, 255]);
});

test('dress leaves other kinds of material alone', () => {
  assert.equal(dress(new THREE.MeshBasicMaterial(), 'plaster'), false);
  assert.equal(dress(new THREE.MeshLambertMaterial(), 'nonsense'), false);
  const inst = new THREE.MeshLambertMaterial({ vertexColors: true });
  assert.equal(dress(inst, 'plain'), true);
  assert.equal(inst.vertexColors, true);
});

test('a missing grade is exactly neutral', () => {
  const u = applyGrade({ exposure: 1.1, contrast: 1.05, warmth: 0.3 });
  assert.equal(u.uGradeExposure.value, 1.1);
  applyGrade(null);
  assert.equal(GRADE.uGradeExposure.value, 1);
  assert.equal(GRADE.uGradeContrast.value, 1);
  assert.equal(GRADE.uGradeWarmth.value, 0);
  applyGrade({ exposure: NaN });
  assert.equal(GRADE.uGradeExposure.value, 1);
});

test('the sun\'s shadow is drawn again only after the player has gone some way or the sun has moved', () => {
  const renderer = { shadowMap: { enabled: true, needsUpdate: false } };
  const sun = new THREE.DirectionalLight('#fff', 1);
  sun.position.set(-30, 60, 20);
  const sh = createSunShadow(renderer, sun);
  const dir0 = sun.position.clone().normalize();
  assert.equal(sh.update(0, 0), true);
  assert.equal(sun.castShadow, true);
  assert.equal(renderer.shadowMap.needsUpdate, true);
  const lit = sun.position.clone().sub(sun.target.position).normalize();
  assert.ok(lit.distanceTo(dir0) < 1e-6, 'the light still comes from the same way');
  renderer.shadowMap.needsUpdate = false;
  for (let x = 0; x < 7; x += 0.5) assert.equal(sh.update(x, 0), false, `at ${x}`);
  assert.equal(renderer.shadowMap.needsUpdate, false);
  assert.equal(sh.update(9, 0), true);
  // Texel-snapped: two nearby places give the same centre, seen from the sun.
  sun.position.set(-30, 60, 20); // the city sets a new hour
  sun.position.set(-29, 60, 21);
  assert.equal(sh.update(9, 0), true, 'the sun moved');
  // Low quality: no shadow, and the light goes back to the city's own way.
  renderer.shadowMap.enabled = false;
  sh.update(9, 0);
  assert.equal(sun.castShadow, false);
  assert.equal(sun.target.position.length(), 0);
  assert.ok(sun.position.clone().normalize().distanceTo(new THREE.Vector3(-29, 60, 21).normalize()) < 1e-6);
});

test('only dressed things cast and catch the sun\'s shadow; the scene asks for it on demand', () => {
  const scene = new THREE.Scene();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
  dress(wall.material, 'plaster');
  const person = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
  const crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(), wall.material, 3);
  scene.add(wall, person, crowd);
  const sh = createSunShadow({ shadowMap: { enabled: true } }, new THREE.DirectionalLight());
  sh.enlist(scene);
  assert.equal(scene.userData.shadowOnDemand, true);
  assert.equal(wall.castShadow && wall.receiveShadow, true);
  assert.equal(person.castShadow, false);
  assert.equal(crowd.castShadow, false);
});

test('blobs: one instanced mesh, as many drawn as committed', () => {
  const b = createBlobs({ max: 10 });
  assert.ok(b.mesh.isInstancedMesh);
  b.set(0, 1, 2, 0.5, 1);
  b.set(1, 3, 4, 0.4, 0.5);
  b.set(99, 0, 0); // ignored
  b.commit(2);
  assert.equal(b.mesh.count, 2);
  const m = new THREE.Matrix4();
  b.mesh.getMatrixAt(1, m);
  const p = new THREE.Vector3().setFromMatrixPosition(m);
  assert.deepEqual([p.x, p.z], [3, 4]);
  assert.ok(p.y > 0.01 && p.y < 0.05);
  assert.equal(b.mesh.material.depthWrite, false);
  b.commit(50);
  assert.equal(b.mesh.count, 10);
});
