import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSky, skyTop } from '../src/scenes/props/sky.js';
import { SURFACE_SKY } from '../src/scenes/props/surfaces.js';

test('the sky is one cheap draw call that follows the eye', () => {
  const sky = createSky({ far: 200 });
  assert.ok(sky.mesh.isMesh);
  assert.equal(sky.mesh.frustumCulled, false);
  assert.equal(sky.mesh.material.depthWrite, false);
  assert.equal(sky.mesh.material.fog, false);
  const looks = (sky.mesh.material.fragmentShader.match(/texture2D\(/g) || []).length;
  assert.ok(looks <= 3, `${looks} texture lookups`);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(12, 1.6, -40);
  sky.update(1 / 60, camera);
  assert.deepEqual(sky.mesh.position.toArray(), [12, 1.6, -40]);
  const d0 = sky.uniforms.drift.value;
  sky.update(10, camera);
  assert.ok(sky.uniforms.drift.value > d0, 'the clouds drift');
  assert.ok(sky.mesh.geometry.parameters.radius < 200, 'inside the far plane');
});

test('the horizon is exactly the fog\'s colour, and the windows see the sky', () => {
  const sky = createSky();
  const fog = new THREE.Fog('#e2bf98', 60, 190);
  sky.set({ horizon: fog.color, sun: new THREE.Vector3(46, 20, 20), sunColor: '#ffb27c', clouds: 2, night: -1 });
  assert.equal(sky.uniforms.horizon.value.getHex(), fog.color.getHex());
  assert.equal(sky.uniforms.clouds.value, 1);
  assert.equal(sky.uniforms.night.value, 0);
  assert.ok(Math.abs(sky.uniforms.sunDir.value.length() - 1) < 1e-6);
  const top = skyTop(fog.color);
  assert.equal(sky.uniforms.top.value.getHex(), top.getHex(), 'a deeper top when none is given');
  assert.ok(top.b >= top.r * 0.9, 'the top is bluer than the horizon');
  assert.ok(SURFACE_SKY.value.r > 0, 'windows reflect it');
  sky.set({ horizon: '#232a3a', top: '#0d1220', night: 1 });
  assert.equal(sky.uniforms.top.value.getHex(), new THREE.Color('#0d1220').getHex());
});
