import * as THREE from 'three';
import { GRADE } from '../../engine/renderer.js';

// What the city's surfaces are made of: fine plaster, paving slabs, asphalt, grass...
//
// The city's pieces have no texture coordinates worth using (they are merged boxes and planes),
// so the detail is laid on by world position: each material keeps its own colour (some are
// changed while the game runs) and is multiplied by a small tiling picture, projected along
// whichever axis the surface faces most. One shader patch for every kind, one program per kind.
//
// A picture's pixels are multipliers around 1 (128 is "no change"), so the authors' colours
// stay theirs. Detail fades out by 60 m, so the far blocks never shimmer; a large soft noise
// (stains, patches) stays, so nothing looks like wallpaper.

// --- Pictures made in code -------------------------------------------------------------------------

function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Smooth noise that wraps every `period` cells: a lattice of random values, eased between.
function lattice(period, seed) {
  const rnd = random(seed);
  const v = new Float32Array(period * period);
  for (let i = 0; i < v.length; i++) v[i] = rnd();
  const at = (x, y) => v[(((y % period) + period) % period) * period + (((x % period) + period) % period)];
  const ease = (t) => t * t * (3 - 2 * t);
  // u, v in 0..1 across the whole picture.
  return (u, w) => {
    const x = u * period;
    const y = w * period;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = ease(x - x0);
    const fy = ease(y - y0);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return a + (b - a) * fy; // 0..1
  };
}

// A picture of `size` pixels: paint(x, y, rnd) returns [r, g, b] multipliers (1 = no change).
export function makePicture(size, seed, paint) {
  const data = new Uint8Array(size * size * 4);
  const rnd = random(seed);
  const to = (m) => Math.max(0, Math.min(255, Math.round(m * 128)));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = paint(x, y, rnd);
      const i = (y * size + x) * 4;
      data[i] = to(c[0]);
      data[i + 1] = to(c[1]);
      data[i + 2] = to(c[2]);
      data[i + 3] = 255;
    }
  }
  return data;
}

function texture(data, size) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8; // three keeps it within what the graphics card allows
  t.colorSpace = THREE.NoColorSpace; // numbers, not colours
  t.needsUpdate = true;
  return t;
}

const grey = (m) => [m, m, m];

// Each kind: how many metres one picture covers, and the picture.
const PICTURES = {
  // Fine grain, faint streaks running down, a few soft blotches.
  plaster: [2.5, 256, () => {
    const fine = lattice(64, 11);
    const streak = lattice(40, 12);
    const blot = lattice(6, 13);
    return makePicture(256, 1, (x, y, r) => {
      const u = x / 256;
      const v = y / 256;
      const s = Math.max(0, streak(u, v * 0.08) - 0.5) * 0.16;
      return grey(1 + (fine(u, v) - 0.5) * 0.07 + (r() - 0.5) * 0.05 - s + (blot(u, v) - 0.5) * 0.06);
    });
  }],
  // Bricks in running bond with pale mortar, each brick a little different.
  brick: [2, 512, () => {
    const fine = lattice(96, 21);
    const tone = random(22);
    const tones = Array.from({ length: 32 * 9 }, () => [0.86 + tone() * 0.26, tone() * 0.08 - 0.04]);
    return makePicture(512, 2, (x, y, r) => {
      const row = Math.floor(y / 16);
      const xx = (x + (row % 2) * 32) % 512;
      const col = Math.floor(xx / 64);
      const mortar = y % 16 < 3 || xx % 64 < 3;
      if (mortar) return grey(1.22 + (r() - 0.5) * 0.08);
      const [t, red] = tones[row * 9 + col];
      const g = t + (fine(x / 512, y / 512) - 0.5) * 0.1 + (r() - 0.5) * 0.06;
      return [g * (1 + red), g, g * (1 - red)];
    });
  }],
  // Concrete blocks, 40 by 20 cm.
  block: [1.6, 256, () => {
    const fine = lattice(48, 31);
    const tone = random(32);
    const tones = Array.from({ length: 8 * 5 }, () => 0.93 + tone() * 0.12);
    return makePicture(256, 3, (x, y, r) => {
      const row = Math.floor(y / 32);
      const xx = (x + (row % 2) * 32) % 256;
      if (y % 32 < 2 || xx % 64 < 2) return grey(0.84);
      return grey(tones[row * 5 + Math.floor(xx / 64)] + (fine(x / 256, y / 256) - 0.5) * 0.08 + (r() - 0.5) * 0.07);
    });
  }],
  // Dressed stone: long blocks in courses, fine joints, a grain.
  stone: [2, 256, () => {
    const fine = lattice(48, 41);
    const tone = random(42);
    const tones = Array.from({ length: 8 * 5 }, () => 0.92 + tone() * 0.14);
    return makePicture(256, 4, (x, y, r) => {
      const row = Math.floor(y / 32);
      const xx = (x + (row % 3) * 37) % 256;
      if (y % 32 < 2 || xx % 64 < 2) return grey(0.82);
      return grey(tones[row * 5 + Math.floor(xx / 64)] + (fine(x / 256, y / 256) - 0.5) * 0.1 + (r() - 0.5) * 0.05);
    });
  }],
  // Cast concrete: a seam every 1.5 m, tie holes, faint runs below the seams.
  concrete: [3, 256, () => {
    const fine = lattice(64, 51);
    const run = lattice(48, 52);
    return makePicture(256, 5, (x, y, r) => {
      const u = x / 256;
      const v = y / 256;
      if (y < 2 || x % 128 < 2) return grey(0.86);
      const hole = [[32, 64], [96, 64], [160, 64], [224, 64], [32, 192], [96, 192], [160, 192], [224, 192]].some(([hx, hy]) => (x - hx) ** 2 + (y - hy) ** 2 < 5);
      if (hole) return grey(0.8);
      const below = 1 - ((y % 128) / 128); // runs under each seam, fading downward
      const drip = Math.max(0, run(u, v * 0.06) - 0.6) * below * 0.25;
      return grey(1 + (fine(u, v) - 0.5) * 0.07 + (r() - 0.5) * 0.06 - drip);
    });
  }],
  // Asphalt: coarse grain, a patch, cracks.
  asphalt: [3, 256, () => {
    const fine = lattice(64, 61);
    const big = lattice(4, 62);
    const crack = new Uint8Array(256 * 256);
    const rc = random(63);
    for (let k = 0; k < 4; k++) {
      let x = rc() * 256;
      let y = rc() * 256;
      let a = rc() * Math.PI * 2;
      for (let s = 0; s < 70; s++) {
        a += (rc() - 0.5) * 0.9;
        x += Math.cos(a) * 1.4;
        y += Math.sin(a) * 1.4;
        crack[((Math.round(y) & 255) << 8) | (Math.round(x) & 255)] = 1;
      }
    }
    return makePicture(256, 6, (x, y, r) => {
      const u = x / 256;
      const v = y / 256;
      if (crack[(y << 8) | x]) return grey(0.72);
      const patch = x > 150 && x < 226 && y > 30 && y < 92 ? (x < 152 || x > 223 || y < 32 || y > 89 ? 0.85 : 1.06) : 1;
      const speck = r();
      return grey(patch * (1 + (fine(u, v) - 0.5) * 0.12 + (big(u, v) - 0.5) * 0.08 + (speck > 0.93 ? 0.22 : speck < 0.05 ? -0.15 : (speck - 0.5) * 0.08)));
    });
  }],
  // Square slabs (0.5 m, lined up with the kit's own paving), each a little lighter or darker.
  paving: [2, 256, () => {
    const fine = lattice(64, 71);
    const tone = random(72);
    const tones = Array.from({ length: 16 }, () => 0.95 + tone() * 0.09);
    return makePicture(256, 7, (x, y, r) => {
      if (x % 64 < 2 || y % 64 < 2) return grey(0.8);
      const t = tones[Math.floor(y / 64) * 4 + Math.floor(x / 64)];
      const edge = x % 64 < 4 || y % 64 < 4 || x % 64 > 61 || y % 64 > 61 ? 0.97 : 1;
      return grey(t * edge * (1 + (fine(x / 256, y / 256) - 0.5) * 0.05 + (r() - 0.5) * 0.05));
    });
  }],
  // Grass seen from above: blades, lighter and yellower in places, dark clumps.
  grass: [1.5, 256, () => {
    const patch = lattice(6, 81);
    const fine = lattice(48, 82);
    const blades = new Float32Array(256 * 256);
    const rb = random(83);
    for (let k = 0; k < 5200; k++) {
      const x = rb() * 256;
      const y = rb() * 256;
      const a = rb() * Math.PI;
      const tone = (rb() - 0.4) * 0.5;
      for (let s = 0; s < 6; s++) blades[((Math.round(y + Math.sin(a) * s) & 255) << 8) | (Math.round(x + Math.cos(a) * s) & 255)] = tone;
    }
    return makePicture(256, 8, (x, y) => {
      const u = x / 256;
      const v = y / 256;
      const dry = Math.max(0, patch(u, v) - 0.55) * 0.6;
      const g = 1 + blades[(y << 8) | x] * 0.75 + (fine(u, v) - 0.5) * 0.22;
      return [g * (1 + dry * 0.6), g * (1 + dry * 0.25), g * (1 - dry * 0.3)];
    });
  }],
  // Bare earth: grain and small pale stones.
  dirt: [1.5, 256, () => {
    const fine = lattice(64, 91);
    const big = lattice(8, 92);
    return makePicture(256, 9, (x, y, r) => {
      const s = r();
      return grey(1 + (fine(x / 256, y / 256) - 0.5) * 0.14 + (big(x / 256, y / 256) - 0.5) * 0.1 + (s > 0.985 ? 0.3 : (s - 0.5) * 0.1));
    });
  }],
  // Boards with a grain along them.
  wood: [1.2, 256, () => {
    const grain = lattice(32, 101);
    const tone = random(102);
    const tones = Array.from({ length: 8 }, () => 0.92 + tone() * 0.14);
    return makePicture(256, 10, (x, y, r) => {
      if (y % 32 < 2) return grey(0.72);
      const g = grain((x / 256) * 0.12, y / 256);
      return grey(tones[Math.floor(y / 32)] * (1 + (g - 0.5) * 0.22 + (r() - 0.5) * 0.04));
    });
  }],
  // Painted metal: faintly brushed, a few dull marks.
  metal: [1.5, 256, () => {
    const brush = lattice(64, 111);
    const mark = lattice(5, 112);
    return makePicture(256, 11, (x, y, r) => grey(1 + (brush((x / 256) * 0.05, y / 256) - 0.5) * 0.06 + (mark(x / 256, y / 256) - 0.5) * 0.08 + (r() - 0.5) * 0.03));
  }],
  // Roof tiles: rows with a shadow under each, a little moss-dark here and there.
  roof: [2, 256, () => {
    const fine = lattice(48, 121);
    const tone = random(122);
    const tones = Array.from({ length: 16 * 12 }, () => 0.92 + tone() * 0.14);
    return makePicture(256, 12, (x, y, r) => {
      const row = Math.floor(y / 16);
      const xx = (x + (row % 2) * 11) % 256;
      const inRow = (y % 16) / 16;
      const shade = 0.88 + 0.2 * inRow;
      return grey(shade * tones[row * 12 + Math.floor(xx / 22)] * (1 + (fine(x / 256, y / 256) - 0.5) * 0.08 + (r() - 0.5) * 0.04));
    });
  }],
  // Road paint, worn: specks of the asphalt showing through.
  paint: [2, 256, () => {
    const wear = lattice(32, 131);
    return makePicture(256, 13, (x, y, r) => {
      const w = wear(x / 256, y / 256);
      return grey(r() < Math.max(0, w - 0.45) * 0.9 ? 0.72 : 1 - (w - 0.5) * 0.08);
    });
  }],
};

// How strongly each kind is dressed. macro: the large soft noise. ao: darker at the foot of walls.
const KINDS = {
  plaster: { macro: 0.06, ao: 0.22 },
  brick: { macro: 0.06, ao: 0.18 },
  block: { macro: 0.06, ao: 0.18 },
  stone: { macro: 0.06, ao: 0.2 },
  concrete: { macro: 0.08, ao: 0.2 },
  asphalt: { macro: 0.1, ao: 0 },
  paving: { macro: 0.06, ao: 0.12 },
  grass: { macro: 0.14, ao: 0 },
  dirt: { macro: 0.1, ao: 0 },
  wood: { macro: 0.05, ao: 0.12 },
  metal: { macro: 0.04, ao: 0.1 },
  roof: { macro: 0.07, ao: 0 },
  paint: { macro: 0.05, ao: 0 },
  glass: { macro: 0, ao: 0 },
  plain: { macro: 0, ao: 0 }, // only the grade (for people and cars, if wanted)
};

export const SURFACE_KINDS = Object.keys(KINDS);

// The kit's own materials, and a guess from the name for everybody else's.
const BY_NAME = {
  wall: 'plaster', trim: 'plaster', kiosk: 'plaster', farwall: 'plaster', backdrop: 'plaster', curtain: 'plain', signPlate: 'plain',
  paintYellow: 'plaster', paintBlue: 'plaster', paintGreen: 'plaster', paintOrange: 'plaster', paintCream: 'plaster',
  roof: 'roof', glass: 'glass', ground: 'paving', paving: 'paving', oldTile: 'plain',
  kerb: 'stone', stone: 'stone', plaque: 'metal', bronze: 'metal',
  concrete: 'concrete', darkConcrete: 'concrete', grey: 'concrete', bollard: 'concrete',
  asphalt: 'asphalt', paint: 'paint', midline: 'paint', stripes: 'paint',
  metal: 'metal', door: 'metal', locker: 'metal', camera: 'metal', reader: 'metal', slideDoor: 'metal', lamp: 'metal',
  bench: 'wood', wood: 'wood', bark: 'wood', grass: 'grass', dirt: 'dirt',
};
const GUESSES = [
  [/glass|window|pane/i, 'glass'],
  [/brick/i, 'brick'],
  [/block|cinder/i, 'block'],
  [/roof|tile|slate/i, 'roof'],
  [/asphalt|tarmac|road/i, 'asphalt'],
  [/pav|slab|flag/i, 'paving'],
  [/grass|lawn|hedge|leaf|leaves|bush/i, 'grass'],
  [/dirt|earth|soil|mud|gravel|path/i, 'dirt'],
  [/wood|plank|board|fence|bench|bark|crate|door/i, 'wood'],
  [/metal|steel|iron|rail|pole|post|sign|bin|shutter/i, 'metal'],
  [/stone|kerb|curb|granite|statue/i, 'stone'],
  [/concrete|cement|grey|gray/i, 'concrete'],
  [/wall|plaster|house|front|render/i, 'plaster'],
];

// The kind of surface a material of this name is, or '' (left as it is).
export function kindOf(name) {
  const key = String(name || '');
  if (BY_NAME[key]) return BY_NAME[key];
  const last = key.split(/[:._-]/).pop();
  if (BY_NAME[last]) return BY_NAME[last];
  for (const [re, kind] of GUESSES) if (re.test(key)) return kind;
  return '';
}

// --- The shared pieces ---------------------------------------------------------------------------

const made = {};
function pictureOf(kind) {
  if (!PICTURES[kind]) return null;
  if (!made[kind]) {
    const [, size, paint] = PICTURES[kind];
    made[kind] = texture(paint(), size);
  }
  return made[kind];
}

// Soft noise that tiles, four sizes in its four channels; the sky uses it too.
let noise = null;
export function noiseTexture() {
  if (noise) return noise;
  const size = 256;
  const layers = [lattice(4, 201), lattice(9, 202), lattice(24, 203), lattice(64, 204)];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      for (let c = 0; c < 4; c++) data[i + c] = Math.round(layers[c](x / size, y / size) * 255);
    }
  }
  noise = texture(data, size);
  return noise;
}

// The sky's colour, for the windows to reflect (linear, as three.js keeps colours).
export const SURFACE_SKY = { value: new THREE.Color('#dfe6ea') };

// --- The shader patch ----------------------------------------------------------------------------

const VERTEX_PARS = /* glsl */ `
varying vec3 vDressPos;
varying vec3 vDressNormal;
`;
const VERTEX = /* glsl */ `
	vec4 dressP = vec4( transformed, 1.0 );
	vec3 dressN = objectNormal;
	#ifdef USE_BATCHING
		dressP = batchingMatrix * dressP;
		dressN = mat3( batchingMatrix ) * dressN;
	#endif
	#ifdef USE_INSTANCING
		dressP = instanceMatrix * dressP;
		dressN = mat3( instanceMatrix ) * dressN;
	#endif
	vDressPos = ( modelMatrix * dressP ).xyz;
	vDressNormal = mat3( modelMatrix ) * dressN;
`;
const FRAGMENT_PARS = /* glsl */ `
varying vec3 vDressPos;
varying vec3 vDressNormal;
uniform sampler2D dressNoise;
uniform vec3 dressSky;
uniform float uGradeExposure;
uniform float uGradeContrast;
uniform float uGradeWarmth;
#ifdef DRESS_DETAIL
	uniform sampler2D dressMap;
#endif
`;
// Shadows fade out toward the edge of the sun's shadow map, instead of stopping at a line.
const SHADOW_PARS = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
		float dressShadow( sampler2DShadow m, vec2 s, float k, float b, float r, vec4 c ) {
	#else
		float dressShadow( sampler2D m, vec2 s, float k, float b, float r, vec4 c ) {
	#endif
		vec2 p = c.xy / c.w;
		vec2 e = smoothstep( 0.0, 0.15, p ) * ( 1.0 - smoothstep( 0.85, 1.0, p ) );
		return mix( 1.0, getShadow( m, s, k, b, r, c ), e.x * e.y );
	}
#endif
`;
const SURFACE = /* glsl */ `
	vec3 dressN = normalize( vDressNormal );
	vec3 dressA = abs( dressN );
	bool dressUp = dressA.y > max( dressA.x, dressA.z );
	vec2 dressUV = dressUp ? vDressPos.xz : ( dressA.x > dressA.z ? vDressPos.zy : vDressPos.xy );
	float dressDist = length( vDressPos - cameraPosition );
	#if DRESS_MACRO > 0
		vec4 dressBig = texture2D( dressNoise, dressUV * 0.071 );
		diffuseColor.rgb *= 1.0 + ( ( dressBig.r - 0.5 ) + ( dressBig.b - 0.5 ) * 0.6 ) * float( DRESS_MACRO ) * 0.01;
	#endif
	#ifdef DRESS_DETAIL
		vec3 dressTex = texture2D( dressMap, dressUV * DRESS_SCALE ).rgb * 2.0;
		diffuseColor.rgb *= mix( vec3( 1.0 ), dressTex, 1.0 - smoothstep( 22.0, 60.0, dressDist ) );
	#endif
	#if DRESS_AO > 0
		// Walls are a little darker at their foot, where the light from the sky cannot reach.
		float dressWall = 1.0 - smoothstep( 0.3, 0.6, dressA.y );
		diffuseColor.rgb *= 1.0 - dressWall * float( DRESS_AO ) * 0.01 * ( 1.0 - smoothstep( 0.0, 0.6, vDressPos.y ) );
	#endif
	vec3 dressGlow = vec3( 0.0 );
	#ifdef DRESS_GLASS
		// The sky in the glass: more of it at a glancing angle, a little different in every window.
		vec3 dressV = normalize( cameraPosition - vDressPos );
		float dressF = 1.0 - max( dot( dressV, dressN ), 0.0 );
		vec2 dressCell = floor( vec2( dressUV.x / 1.9, vDressPos.y / 3.0 ) );
		float dressH = fract( sin( dot( dressCell, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
		float dressR = clamp( 0.16 + 0.6 * dressF * dressF + 0.14 * dressH, 0.0, 0.85 );
		float dressUpR = clamp( reflect( - dressV, dressN ).y * 0.6 + 0.6, 0.35, 1.0 );
		dressGlow = dressSky * dressR * dressUpR * 0.9;
		diffuseColor.rgb *= ( 1.0 - dressR ) * ( 0.85 + 0.3 * dressH );
	#endif
`;
const GRADE_CODE = /* glsl */ `
	gl_FragColor.rgb *= uGradeExposure;
	gl_FragColor.rgb = ( gl_FragColor.rgb - 0.5 ) * uGradeContrast + 0.5;
	gl_FragColor.rgb *= vec3( 1.0 + 0.07 * uGradeWarmth, 1.0 + 0.015 * uGradeWarmth, 1.0 - 0.07 * uGradeWarmth );
	gl_FragColor.rgb = max( gl_FragColor.rgb, 0.0 );
`;

// Write the patch into a MeshLambertMaterial's shader. Exported for the tests.
export function patchShader(shader, { kind, quality }) {
  const k = KINDS[kind] || KINDS.plain;
  const detail = quality !== 'low' && PICTURES[kind];
  const defines = [
    `#define DRESS_MACRO ${Math.round(k.macro * 100)}`,
    `#define DRESS_AO ${Math.round(k.ao * 100)}`,
    detail ? `#define DRESS_DETAIL\n#define DRESS_SCALE ${(1 / PICTURES[kind][0]).toFixed(5)}` : '',
    kind === 'glass' ? '#define DRESS_GLASS' : '',
  ].join('\n');
  shader.uniforms.dressNoise = { value: noiseTexture() };
  shader.uniforms.dressSky = SURFACE_SKY;
  shader.uniforms.uGradeExposure = GRADE.uGradeExposure;
  shader.uniforms.uGradeContrast = GRADE.uGradeContrast;
  shader.uniforms.uGradeWarmth = GRADE.uGradeWarmth;
  if (detail) shader.uniforms.dressMap = { value: pictureOf(kind) };

  const lights = THREE.ShaderChunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap\[ i \]/g, 'dressShadow( directionalShadowMap[ i ]');
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
    .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${VERTEX}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `${defines}\n#include <common>\n${FRAGMENT_PARS}`)
    .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${SHADOW_PARS}`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${SURFACE}`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += dressGlow;')
    .replace('#include <lights_fragment_begin>', lights)
    .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>\n${GRADE_CODE}`);
  return shader;
}

function onBeforeCompile(shader) {
  patchShader(shader, this.userData.dress);
}
function customProgramCacheKey() {
  const d = this.userData.dress;
  return `dress:${d.kind}:${d.quality === 'low' ? 'low' : 'high'}`;
}

// Dress one material as `kind` (see SURFACE_KINDS). Its colour, map and everything else stay.
export function dress(material, kind, { quality = 'high' } = {}) {
  if (!material || !KINDS[kind] || !(material.isMeshLambertMaterial || material.isMeshPhongMaterial)) return false;
  material.userData.dress = { kind, quality };
  material.onBeforeCompile = onBeforeCompile;
  material.customProgramCacheKey = customProgramCacheKey;
  material.needsUpdate = true;
  return true;
}

// Dress every material of the kit whose kind can be told from its name. Call it again after
// more materials are made (it leaves the ones it has already done). Returns
// { kinds: { name: kind }, setQuality(q) }; setQuality recompiles them (a short pause, once).
export function dressKit(kit, { quality = 'high' } = {}) {
  const kinds = {};
  let now = quality;
  const all = () => Object.entries((kit && kit.mats) || {});
  const run = () => {
    for (const [name, m] of all()) {
      if (m.userData && m.userData.dress) {
        kinds[name] = m.userData.dress.kind;
        continue;
      }
      const kind = kindOf(name);
      if (kind && dress(m, kind, { quality: now })) kinds[name] = kind;
    }
  };
  run();
  return {
    kinds,
    again: run,
    setQuality(q) {
      now = q === 'low' ? 'low' : 'high';
      for (const [, m] of all()) {
        if (!m.userData || !m.userData.dress || m.userData.dress.quality === now) continue;
        m.userData.dress.quality = now;
        m.needsUpdate = true;
      }
    },
  };
}
