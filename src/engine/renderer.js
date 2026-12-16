import * as THREE from 'three';
import { useRadialFog } from './radialFog.js';
import { stepsFor, chipOf, firstStep, createPace } from './pace.js';

// Renderer plus the graphics quality switch.
// high: shadows and fine surfaces; low: neither, and fewer things far away.
// On 'auto' the number of pixels and then the quality follow what the computer can keep up with
// (pace.js), and where that ended up is remembered for the next time.

// The city's colour grade, read by every material that src/scenes/props/surfaces.js has dressed.
// Neutral values change nothing, and nothing else reads them: the hallway stays exactly as it is.
export const GRADE = {
  uGradeExposure: { value: 1 },
  uGradeContrast: { value: 1 },
  uGradeWarmth: { value: 0 },
};

// view.grade = { exposure, contrast, warmth } or null (neutral).
export function applyGrade(grade, uniforms = GRADE) {
  const num = (v, def) => (typeof v === 'number' && Number.isFinite(v) ? v : def);
  uniforms.uGradeExposure.value = grade ? num(grade.exposure, 1) : 1;
  uniforms.uGradeContrast.value = grade ? num(grade.contrast, 1) : 1;
  uniforms.uGradeWarmth.value = grade ? num(grade.warmth, 0) : 0;
  return uniforms;
}

const PACE_KEY = 'sharpEyes.pace.v1';
const pixelRatio = () => window.devicePixelRatio || 1;

// What draws the picture, asked of a context of its own: smoothing edges is chosen when the real
// one is made, and is the one thing that cannot be changed afterwards.
function askChip() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}

function recall() {
  try {
    const v = JSON.parse(localStorage.getItem(PACE_KEY));
    return v && typeof v.quality === 'string' && v.ratio > 0 ? v : null;
  } catch {
    return null;
  }
}
function remember(v) {
  try {
    localStorage.setItem(PACE_KEY, JSON.stringify(v));
  } catch {
    // private window: it is found out again next time
  }
}

export function createRenderer(canvas, { onQualityChange } = {}) {
  useRadialFog(); // before any material is compiled
  const chip = chipOf(askChip());
  // On a fine screen a weak chip spends more on smooth edges than on everything else.
  const antialias = chip !== 'none' && !(chip === 'weak' && pixelRatio() >= 1.5);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias, powerPreference: 'high-performance' });
  } catch {
    // Some machines refuse the first request; a plain context is better than none.
    // If this throws too, main.js shows a message instead of a black page.
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  }
  renderer.shadowMap.type = THREE.PCFShadowMap; // (three.js no longer has the soft kind, and used this in its place)

  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 80);
  camera.rotation.order = 'YXZ';

  const listeners = new Set();
  if (onQualityChange) listeners.add(onQualityChange);

  const api = {
    renderer,
    camera,
    quality: '',
    ratio: 1,
    chip,
    auto: true,
    grade: null, // the city's colour grade (see GRADE above); null is neutral
    onQuality(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    // 'high' or 'low' as the player has chosen it, or 'auto'.
    setQuality(name) {
      if (name === 'auto') {
        api.auto = true;
        const steps = stepsFor(pixelRatio(), window.innerWidth, window.innerHeight);
        const was = recall();
        const known = was ? steps.findIndex((s) => s.quality === was.quality && s.ratio <= was.ratio + 0.05) : -1;
        pace = createPace(steps, { at: known >= 0 ? known : firstStep(steps, chip) });
        apply(pace.now);
      } else if (name === 'high' || name === 'low') {
        api.auto = false;
        pace = null;
        apply({ quality: name, ratio: name === 'high' ? Math.min(pixelRatio(), 2) : Math.min(pixelRatio(), 1) * 0.8 });
      }
    },
    render(scene) {
      // Always draw to the screen. If a frame is ever cut off part way (an error thrown
      // while the shadows are being drawn), three.js is left pointing at the shadow map,
      // and every later frame would be drawn into it: people vanish, for good.
      renderer.setRenderTarget(null);
      // A scene whose sun shadow is redrawn only now and then (src/scenes/props/sunShadow.js)
      // says so; every other scene keeps redrawing its shadows every frame, as before.
      renderer.shadowMap.autoUpdate = !(scene.userData && scene.userData.shadowOnDemand);
      applyGrade(api.grade);
      renderer.render(scene, camera);
    },
    // Call once per frame with the real frame time, while something is being played.
    watchFrameRate(dt) {
      if (!api.auto || !pace || !pace.frame(dt)) return false;
      apply(pace.now, { byAuto: true });
      remember(pace.now);
      return true;
    },
    // Get a scene ready before it is first shown: its shaders are built in the background, and
    // then it is drawn once, under whatever is drawn next, so that its shapes and pictures are
    // with the graphics chip already. Resolves when that is done.
    async warm(scene) {
      try {
        if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
        const put = [];
        scene.traverse((o) => {
          if (o.isMesh && o.frustumCulled) {
            o.frustumCulled = false;
            put.push(o);
          }
        });
        const { x, y, z } = camera.position;
        api.render(scene);
        camera.position.set(x, y, z);
        for (const o of put) o.frustumCulled = true;
      } catch {
        // then it is slower the first time, as it always was
      }
    },
  };

  let pace = null;
  function apply({ quality, ratio }, { byAuto = false } = {}) {
    const changed = quality !== api.quality;
    api.quality = quality;
    api.ratio = ratio;
    if (changed) {
      renderer.shadowMap.enabled = quality === 'high';
      renderer.shadowMap.needsUpdate = true;
    }
    resize();
    if (changed) listeners.forEach((fn) => fn(quality, { byAuto }));
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(api.ratio, pixelRatio())); // another screen may have fewer
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  api.setQuality('auto');
  return api;
}
