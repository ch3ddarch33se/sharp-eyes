import * as THREE from 'three';
import { useRadialFog } from './radialFog.js';

// Renderer plus the graphics quality switch.
// high: device pixel ratio (capped at 2), shadows on.
// low:  reduced resolution, no shadows. Switches on by itself if the frame rate stays low.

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
      renderer.render(scene, camera);
    },
    // Call once per frame with the real frame time. Returns true if it just dropped to low.
    watchFrameRate(dt) {
      if (!api.auto || api.quality === 'low') return false;
      if (dt > 0.25) return false; // a hidden or throttled tab, not a slow machine
      slowTime = dt > 1 / 28 ? slowTime + dt : Math.max(0, slowTime - dt * 2);
      watched += dt;
      if (watched < 1.5) {
        slowTime = 0; // let shaders compile and textures upload first
        return false;
      }
      if (slowTime > 2.5) {
        api.setQuality('low', { byAuto: true });
        return true;
      }
      return false;
    },
  };

  let slowTime = 0;
  let watched = 0;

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
