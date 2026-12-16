import * as THREE from 'three';
import { useRadialFog } from './radialFog.js';
import { createFrameWatch } from './frameWatch.js';

// Renderer plus the graphics quality switch.
// high: device pixel ratio (capped at 2), shadows on.
// low:  reduced resolution, no shadows. Switches on by itself if the frame rate stays low.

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

const QUALITY = {
  high: { pixelRatio: () => Math.min(window.devicePixelRatio || 1, 2), shadows: true },
  low: { pixelRatio: () => Math.min(window.devicePixelRatio || 1, 1) * 0.7, shadows: false },
};

export function createRenderer(canvas, { quality = 'high', onQualityChange } = {}) {
  useRadialFog(); // before any material is compiled
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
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
    quality,
    auto: true,
    grade: null, // the city's colour grade (see GRADE above); null is neutral
    onQuality(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setQuality(name, { byAuto = false } = {}) {
      if (!QUALITY[name]) return;
      if (!byAuto) api.auto = false; // a manual choice turns the automatic switch off
      api.quality = name;
      const q = QUALITY[name];
      renderer.shadowMap.enabled = q.shadows;
      renderer.shadowMap.needsUpdate = true;
      resize();
      listeners.forEach((fn) => fn(name, { byAuto }));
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
    // Call once per frame with the real frame time. Returns true if it just dropped to low.
    watchFrameRate(dt) {
      if (!api.auto || api.quality === 'low' || !watch.frame(dt)) return false;
      api.setQuality('low', { byAuto: true });
      return true;
    },
  };

  const watch = createFrameWatch();

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(QUALITY[api.quality].pixelRatio()); // zoom or a new display changes it
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  api.setQuality(quality, { byAuto: true });
  return api;
}
