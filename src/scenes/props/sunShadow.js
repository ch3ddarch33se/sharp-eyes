import * as THREE from 'three';

// Real shadows from the sun, for high quality only. The shadow map covers `size` metres round
// the player and is drawn again only when the player has gone `step` metres or the sun has
// moved: a normal frame costs nothing extra to draw. The map is lined up with its own texels,
// so the shadows do not crawl when it moves. Shadows are soft and grey, never black, and fade
// out toward the map's edge (src/scenes/props/surfaces.js does the fading).
//
// The city sets sun.position as the direction to the sun (its target at the middle of the
// world); update() remembers that direction and moves the light and its target with the player.

export function createSunShadow(renderer, sun, { size = 70, map = 2048, step = 8, strength = 0.8, radius = 3.5 } = {}) {
  const shadow = sun.shadow;
  shadow.mapSize.set(map, map);
  const cam = shadow.camera;
  cam.left = -size / 2;
  cam.right = size / 2;
  cam.top = size / 2;
  cam.bottom = -size / 2;
  cam.near = 1;
  cam.far = 220;
  cam.updateProjectionMatrix();
  shadow.bias = -0.0004;
  shadow.normalBias = 0.035;
  shadow.radius = radius;
  shadow.intensity = strength;
  sun.castShadow = false;

  const dir = new THREE.Vector3().copy(sun.position).normalize();
  const wrote = new THREE.Vector3(NaN, 0, 0); // where update() last put the light
  const centre = new THREE.Vector3(1e9, 0, 0);
  const at = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const lastDir = new THREE.Vector3();
  const texel = size / map;
  let on = false;

  const api = {
    // Mark what casts and catches shadows: the meshes made of dressed materials (see
    // surfaces.js), which is the city's own stone, plaster, trees and lampposts. People and
    // cars are not dressed and get blobs instead (the map is not redrawn as they walk).
    // Call once with the scene after the city is built and dressed (again for anything added).
    enlist(root) {
      if (root.isScene) root.userData.shadowOnDemand = true;
      root.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        const kind = m && !m.transparent && m.userData && m.userData.dress && m.userData.dress.kind;
        if (!kind || kind === 'plain') return;
        o.receiveShadow = true;
        o.castShadow = kind !== 'glass' && kind !== 'paint';
      });
      api.refresh();
    },
    // Draw the map again on the next frame (after something large has moved or appeared).
    refresh() {
      centre.set(1e9, 0, 0);
    },
    // Each frame, after the city has set the light for the hour.
    update(x, z) {
      const want = renderer.shadowMap.enabled;
      if (want !== on) {
        on = want;
        sun.castShadow = want;
        if (want) api.refresh();
      }
      if (!sun.position.equals(wrote)) dir.copy(sun.position).normalize(); // the city has set a new hour
      if (!on) {
        // Back to the city's own way: a direction, aimed at the middle of the world.
        if (wrote.x === wrote.x) {
          sun.position.copy(dir).multiplyScalar(60);
          sun.target.position.set(0, 0, 0);
          sun.target.updateMatrixWorld();
          wrote.set(NaN, 0, 0);
        }
        return false;
      }
      const moved = Math.hypot(x - centre.x, z - centre.z) > step;
      const turned = lastDir.dot(dir) < 0.99985; // about a degree
      if (!moved && !turned) {
        sun.position.copy(wrote); // the city has set the hour again: keep to the place the map was drawn from
        return false;
      }
      // Snap the middle of the map to whole texels, seen from the sun.
      right.set(0, 1, 0).cross(dir);
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      right.normalize();
      up.copy(dir).cross(right).normalize();
      at.set(x, 0, z);
      const r = Math.round(at.dot(right) / texel) * texel;
      const u = Math.round(at.dot(up) / texel) * texel;
      const d = at.dot(dir);
      centre.copy(right).multiplyScalar(r).addScaledVector(up, u).addScaledVector(dir, d);
      sun.target.position.copy(centre);
      sun.target.updateMatrixWorld();
      sun.position.copy(centre).addScaledVector(dir, 110);
      wrote.copy(sun.position);
      lastDir.copy(dir);
      renderer.shadowMap.needsUpdate = true;
      return true;
    },
    dispose() {
      sun.castShadow = false;
      if (shadow.map) shadow.map.dispose();
    },
  };
  return api;
}

// A soft round shadow under each person and car: one instanced mesh lying just above the ground.
// set(i, x, z, radius, strength 0..1), then commit(n) with how many are in use this frame.
export function createBlobs({ max = 160, y = 0.028 } = {}) {
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const strength = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  strength.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('blobStrength', strength);
  const material = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float blobStrength;
      varying vec2 vXY;
      varying float vK;
      void main() {
        vXY = position.xz;
        vec4 p = modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
        vK = blobStrength * ( 1.0 - smoothstep( 30.0, 50.0, length( p.xyz ) ) );
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vXY;
      varying float vK;
      void main() {
        float r = dot( vXY, vXY );
        float a = ( 1.0 - smoothstep( 0.15, 1.0, r ) ) * vK;
        if ( a < 0.004 ) discard;
        gl_FragColor = vec4( 0.0, 0.0, 0.0, a * 0.42 );
      }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.InstancedMesh(geo, material, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = 'blobs';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  const m = new THREE.Matrix4();
  return {
    mesh,
    set(i, x, z, radius = 0.45, k = 1) {
      if (i < 0 || i >= max) return;
      m.makeScale(radius, 1, radius).setPosition(x, y, z);
      mesh.setMatrixAt(i, m);
      strength.array[i] = Math.max(0, Math.min(1, k));
    },
    commit(n) {
      mesh.count = Math.max(0, Math.min(max, n));
      mesh.instanceMatrix.needsUpdate = true;
      strength.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      material.dispose();
    },
  };
}
