import * as THREE from 'three';
import { noiseTexture, SURFACE_SKY } from './surfaces.js';

// The sky over the city: one dome that follows the eye. A gradient from the horizon (always
// exactly the fog's colour, so the far blocks melt into it) up to the top, slow soft clouds,
// a pale sun with a glow, and at night stars and a moon (the night "sun" is the moon).
// One draw call; two looks at one small noise picture.

const VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
	vDir = position;
	vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
	gl_Position = p.xyww; // on the far plane, whatever the dome's size
	gl_Position.z = p.w * 0.99999;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 top;
uniform vec3 horizon;
uniform vec3 ground;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform float clouds;
uniform float night;
uniform float drift;
uniform sampler2D noise;
varying vec3 vDir;

void main() {
	vec3 d = normalize( vDir );
	float h = d.y;
	// The gradient: the horizon band is the fog's colour, exactly, up to a few degrees.
	vec3 col = mix( horizon, top, pow( smoothstep( 0.02, 0.75, h ), 0.75 ) );
	col = mix( col, ground, smoothstep( 0.0, -0.25, h ) );
	float above = smoothstep( 0.02, 0.2, h );

	// Clouds, laid on a flat ceiling far above: two looks at the noise picture, drifting.
	vec2 c = d.xz / ( h + 0.15 );
	vec4 n1 = texture2D( noise, c * 0.09 + vec2( drift, drift * 0.3 ) );
	vec4 n2 = texture2D( noise, c * 0.31 + vec2( drift * 1.7, - drift * 0.4 ) );
	float shape = n1.g * 0.62 + n1.b * 0.23 + n2.b * 0.15;
	float cover = smoothstep( 0.78 - clouds * 0.42, 1.02 - clouds * 0.3, shape ) * above;
	vec3 lit = mix( vec3( 1.0 ), sunColor, 0.35 ) * mix( 1.0, 0.25, night );
	vec3 cloudCol = mix( lit, horizon * 0.92, 0.35 + 0.35 * ( n2.g - 0.5 ) );
	float s = max( dot( d, sunDir ), 0.0 );

	// Stars, where it is dark and clear: one in a few hundred small cells of the sky, a point in it.
	vec2 sc = vec2( atan( d.x, d.z ), d.y / ( 1.0 + abs( d.y ) * 0.4 ) ) * 260.0;
	vec2 cell = floor( sc );
	float sh = fract( sin( dot( cell, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
	vec2 sp = vec2( fract( sh * 13.7 ), fract( sh * 71.3 ) ) * 0.6 + 0.2;
	float star = step( 0.994, sh ) * ( 1.0 - smoothstep( 0.05, 0.22, length( fract( sc ) - sp ) ) ) * ( 0.5 + 0.5 * fract( sh * 531.0 ) );
	col += vec3( 0.9, 0.92, 1.0 ) * star * night * above * ( 1.0 - cover ) * 0.9;

	// The sun by day, the moon by night: a pale disc and a soft glow round it.
	float disc = smoothstep( mix( 0.99975, 0.99984, night ), mix( 0.99988, 0.99989, night ), s );
	vec3 discCol = mix( vec3( 1.0, 0.99, 0.94 ), vec3( 0.86, 0.88, 0.92 ), night );
	float glow = ( pow( s, 900.0 ) * 0.3 + pow( s, 30.0 ) * 0.12 ) * mix( 1.0, 0.25, night );
	col += sunColor * glow * above;
	col = mix( col, discCol, disc * above * ( 1.0 - cover * 0.85 ) );
	col = mix( col, cloudCol + sunColor * glow * 0.6, cover * 0.85 );

	// A little noise against banding in the long smooth gradients.
	col += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 255.0;
	gl_FragColor = vec4( col, 1.0 );
	#include <colorspace_fragment>
}
`;

const toLinearColor = (v, fallback) => (v && v.isColor ? v : new THREE.Color(v || fallback));

export function createSky({ far = 200 } = {}) {
  const uniforms = {
    top: { value: new THREE.Color('#b9cbd8') },
    horizon: { value: new THREE.Color('#dfe6ea') },
    ground: { value: new THREE.Color('#d8d6cf') },
    sunDir: { value: new THREE.Vector3(-0.4, 0.8, 0.3).normalize() },
    sunColor: { value: new THREE.Color('#ffffff') },
    clouds: { value: 0.45 },
    night: { value: 0 },
    drift: { value: 0 },
    noise: { value: noiseTexture() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(far * 0.5, 32, 16), material);
  mesh.name = 'sky';
  mesh.frustumCulled = false;
  mesh.renderOrder = 100; // after everything solid, so only the open sky is painted
  const tmp = new THREE.Vector3();

  return {
    mesh,
    uniforms,
    // top, horizon (= the fog's colour), ground: colours; sun: the direction to the sun (or the
    // moon at night) from anywhere; clouds 0..1; night 0..1. Leave out what does not change.
    set({ top, horizon, ground, sun, sunColor, clouds, night } = {}) {
      if (horizon) uniforms.horizon.value.copy(toLinearColor(horizon));
      if (top) uniforms.top.value.copy(toLinearColor(top));
      else if (horizon) uniforms.top.value.copy(skyTop(uniforms.horizon.value, uniforms.night.value));
      if (ground) uniforms.ground.value.copy(toLinearColor(ground));
      if (sun && sun.lengthSq() > 0) uniforms.sunDir.value.copy(tmp.copy(sun).normalize());
      if (sunColor) uniforms.sunColor.value.copy(toLinearColor(sunColor));
      if (typeof clouds === 'number') uniforms.clouds.value = Math.max(0, Math.min(1, clouds));
      if (typeof night === 'number') uniforms.night.value = Math.max(0, Math.min(1, night));
      SURFACE_SKY.value.copy(uniforms.horizon.value).lerp(uniforms.top.value, 0.5); // what the windows reflect
    },
    update(dt, camera) {
      uniforms.drift.value = (uniforms.drift.value + dt * 0.0035) % 64;
      if (camera) mesh.position.copy(camera.position);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

// A deeper, bluer version of the horizon for the top of the sky, when none is given.
const BLUE = new THREE.Color('#8faac8');
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
export function skyTop(horizon, night = 0) {
  const blue = BLUE.clone().multiplyScalar((lum(horizon) / lum(BLUE)) * (0.82 - 0.2 * night));
  return new THREE.Color().copy(horizon).lerp(blue, 0.65);
}
