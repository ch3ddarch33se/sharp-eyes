// A stand-in for the browser's canvas, so that scenery can be built (not looked at) in Node.
// Import this before anything that draws a texture while it is being made.
const gradient = { addColorStop() {} };

function context(canvas) {
  const known = {
    canvas,
    measureText: (s) => ({ width: String(s).length * 10 }),
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    createPattern: () => null,
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  };
  return new Proxy(known, {
    get: (t, k) => (k in t ? t[k] : () => {}),
    set: (t, k, v) => {
      t[k] = v;
      return true;
    },
  });
}

function element(tag) {
  const el = {
    tagName: String(tag).toUpperCase(),
    nodeType: 1,
    width: 300,
    height: 150,
    style: {},
    dataset: {},
    children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    append(...nodes) {
      el.children.push(...nodes);
    },
    remove() {},
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    getAttribute: () => null,
  };
  let ctx = null;
  el.getContext = () => (ctx ||= context(el));
  return el;
}

if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement: element, createElementNS: (_, tag) => element(tag), addEventListener() {}, removeEventListener() {} };
}
