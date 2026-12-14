import * as THREE from 'three';

// Fog by distance from the eye, not by depth along the view direction.
//
// Three.js measures fog along the camera's forward axis, so something off to one side is
// less fogged than the same thing straight ahead, and the fog shifts as you turn your
// head. The hallway depends on nothing being visible beyond a fixed distance, whichever
// way the player looks, so the built-in shader pieces are replaced once, before any
// material is compiled. Distance is worked out per pixel: a long wall is two triangles,
// and distance does not interpolate across them the way depth does.

let patched = false;

export function useRadialFog() {
  if (patched) return;
  patched = true;
  const chunk = THREE.ShaderChunk;
  chunk.fog_pars_vertex = `
#ifdef USE_FOG
	varying vec3 vFogPosition;
#endif
`;
  chunk.fog_vertex = `
#ifdef USE_FOG
	vFogPosition = mvPosition.xyz;
#endif
`;
  chunk.fog_pars_fragment = `
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying vec3 vFogPosition;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif
`;
  chunk.fog_fragment = `
#ifdef USE_FOG
	float fogDistance = length( vFogPosition );
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogDistance * fogDistance );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, fogDistance );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;
}
