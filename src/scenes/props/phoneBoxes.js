import * as THREE from 'three';
import { makeCanvas, toTexture, fitFont, clamp } from './cityKit.js';
import { BOX_NUMBERS, incoming, isNight } from '../../game/phones.js';
import { PHONE_UI, BOX_SIGN, BOX_WRITING } from '../../data/phones.js';

// The telephone boxes out in the city: old ones, dark green, glazed with thin bars (no glass, so
// nothing transparent is drawn), a shelf, a telephone with a round dial, the box's own number on a
// plate, and a card or two on the back wall with a number written on it.
//
// Now and then the nearest box rings, while the player is within about 25 m; picking it up hands
// the call to the receiver (src/ui/phone.js) through io.phone. The square's box is older and is
// built in cityToys.js: here it only rings.
//
// createPhoneBoxes(kit, { boxes, io, rng, busy }) -> { parts, spots, anchors, update, reset, ringAt, ringing }

const W = 1.0; // the box is 1 m square, 2.75 m to the top of its roof
const H = W / 2;
const RING_NEAR = 25; // metres: a box only starts to ring for somebody this close
const HEAR = 45; // and can be heard this far
const RING_FOR = 22; // seconds before it gives up
const RING_EVERY = 3; // seconds from one double ring to the next
const MEAN_DAY = 210; // game minutes between rings, on average, by day
const MEAN_NIGHT = 120; // and after dark

// The atlas: one 512 px canvas for every sign, plate and card of every box.
const ATLAS = 512;
const CROWN = { x: 0, y: 0, w: 512, h: 64 };
const plateAt = (i) => ({ x: (i % 4) * 128, y: 64 + Math.floor(i / 4) * 48, w: 128, h: 48 });
const cardAt = (i) => ({ x: (i % 5) * 102, y: 160 + Math.floor(i / 5) * 128, w: 100, h: 126 });
const ORDER = Object.keys(BOX_NUMBERS);

function drawAtlas() {
  const [c, g] = makeCanvas(ATLAS, ATLAS);
  g.fillStyle = '#20382f';
  g.fillRect(0, 0, ATLAS, ATLAS);
  // The crown: cream letters on a lit panel, like the old boxes.
  g.fillStyle = '#efe7cf';
  g.fillRect(CROWN.x + 4, CROWN.y + 6, CROWN.w - 8, CROWN.h - 12);
  g.fillStyle = '#1e2a25';
  fitFont(g, BOX_SIGN, 40, CROWN.w - 60);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(BOX_SIGN, CROWN.w / 2, CROWN.h / 2 + 2);
  // The plates: white enamel, black numbers.
  ORDER.forEach((id, i) => {
    const r = plateAt(i);
    g.fillStyle = '#f4f3ee';
    g.fillRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
    g.strokeStyle = '#2a2c30';
    g.lineWidth = 3;
    g.strokeRect(r.x + 7, r.y + 7, r.w - 14, r.h - 14);
    g.fillStyle = '#1b1d20';
    fitFont(g, BOX_NUMBERS[id], 28, r.w - 30);
    g.fillText(BOX_NUMBERS[id], r.x + r.w / 2, r.y + r.h / 2 + 1);
  });
  // The cards: torn paper, a few words in a hurried hand.
  let k = 0;
  const cards = {};
  for (const id of ORDER) {
    cards[id] = [];
    for (const w of BOX_WRITING[id] || []) {
      const r = cardAt(k++);
      cards[id].push(r);
      const tint = ['#f1ecd9', '#e9e4cf', '#f4f1e6', '#e2dccb'][k % 4];
      g.fillStyle = tint;
      g.beginPath();
      g.moveTo(r.x + 4, r.y + 6);
      // A torn top edge.
      for (let x = 4; x <= r.w - 4; x += 8) g.lineTo(r.x + x, r.y + 4 + ((x * 7 + k * 3) % 9));
      g.lineTo(r.x + r.w - 4, r.y + r.h - 4);
      g.lineTo(r.x + 4, r.y + r.h - 6);
      g.closePath();
      g.fill();
      g.fillStyle = '#c9b9a0'; // a strip of old tape
      g.fillRect(r.x + r.w / 2 - 16, r.y + 2, 32, 10);
      g.fillStyle = k % 2 ? '#263a72' : '#2b2b2b';
      g.textAlign = 'center';
      const lines = w.card || [];
      const lh = Math.min(30, (r.h - 30) / Math.max(1, lines.length));
      lines.forEach((line, j) => {
        fitFont(g, line, Math.floor(lh * 0.9), r.w - 14, /\d/.test(line) ? 'bold' : 'italic');
        g.fillText(line, r.x + r.w / 2, r.y + 26 + lh * (j + 0.5));
      });
    }
  }
  return { texture: toTexture(c), cards };
}

// A plane facing local +Z that shows one rectangle of the atlas.
function atlasPlane(w, h, r) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  const u0 = r.x / ATLAS;
  const u1 = (r.x + r.w) / ATLAS;
  const v1 = 1 - r.y / ATLAS;
  const v0 = 1 - (r.y + r.h) / ATLAS;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  return g;
}

// How loud a ring is at this distance: 1 close by, nothing past HEAR.
export function ringLevel(d) {
  if (!(d >= 0)) return 0;
  const k = clamp(1 - d / HEAR, 0, 1);
  return k * k;
}

// The chance that a quiet box starts ringing in a step of `dm` game minutes.
export const ringChance = (dm, minutes) => clamp(dm / (isNight(minutes) || minutes < 360 || minutes >= 1230 ? MEAN_NIGHT : MEAN_DAY), 0, 1);

export function createPhoneBoxes(kit, { boxes = [], io = {}, rng = null, busy = () => false } = {}) {
  const rand = typeof rng === 'function' ? rng : typeof io.rng === 'function' ? io.rng : Math.random;
  const sound = () => io.sound || {};
  const { frame, worldOf } = kit;
  kit.mat('phoneGreen', '#2f5446');
  kit.mat('phoneCream', '#e8e0c6');
  const { texture, cards } = drawAtlas();
  kit.keepTex?.(texture);
  kit.mat('phoneAtlas', '#ffffff', { map: texture });

  const parts = [];
  const spots = [];
  const anchors = {};
  const places = []; // { id, name, x, z }

  for (const b of boxes) {
    places.push({ id: b.id, name: b.name, x: b.x, z: b.z });
    anchors[`phone:${b.id}`] = new THREE.Vector3(b.x, 1.4, b.z);
    if (b.old) {
      // The square's box stands in cityToys.js. It is only on offer here while it rings.
      spots.push({
        id: `phone:${b.id}`, pos: new THREE.Vector3(b.x, 1.45, b.z), radius: 2.4, minDot: 0.7,
        label: () => (state.id === b.id ? PHONE_UI.answer : ''),
        use: () => pickUp(b),
      });
      continue;
    }
    const P = kit.part(`phone:${b.id}`);
    const m = frame(b.x, b.z, b.rotY || 0);
    buildBox(P, m, b);
    P.solid(...rect(m, -H, H, -H, H));
    P.finish();
    parts.push(P);

    spots.push({
      id: `phone:${b.id}`, pos: worldOf(m, -0.05, 1.42, -0.3), radius: 2.4, minDot: 0.7,
      label: () => (state.id === b.id ? PHONE_UI.answer : PHONE_UI.pickUp),
      use: () => pickUp(b),
    });
    (BOX_WRITING[b.id] || []).forEach((w, i) => {
      const at = CARD_SPOTS[i] || CARD_SPOTS[0];
      spots.push({
        id: `phone:${b.id}:card${i}`, pos: worldOf(m, at.x, at.y, -0.43), radius: 2.0, minDot: 0.9,
        label: PHONE_UI.readCard,
        use: () => {
          sound().paper?.();
          io.number?.(w.number);
          io.read?.({ kind: 'note', title: '', lines: w.read });
        },
      });
    });
  }

  // A rectangle given in a box's own frame, as world { minX, maxX, minZ, maxZ } arguments.
  function rect(m, x0, x1, z0, z1) {
    const a = worldOf(m, x0, 0, z0);
    const c = worldOf(m, x1, 0, z1);
    return [Math.min(a.x, c.x), Math.max(a.x, c.x), Math.min(a.z, c.z), Math.max(a.z, c.z)];
  }

  function buildBox(P, m, b) {
    const { box } = P;
    const side = (k) => new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeRotationY((k * Math.PI) / 2));
    box('darkConcrete', W + 0.12, 0.08, W + 0.12, 0, 0.04, 0, m); // the step it stands on
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box('phoneGreen', 0.1, 2.44, 0.1, sx * (H - 0.05), 1.3, sz * (H - 0.05), m);
    box('phoneGreen', W + 0.1, 0.1, W + 0.1, 0, 2.57, 0, m); // roof
    box('phoneGreen', W - 0.06, 0.08, W - 0.06, 0, 2.66, 0, m);
    box('phoneGreen', 0.46, 0.06, 0.46, 0, 2.73, 0, m);
    // Four sides: 0 the front (the door), 1 the right, 2 the back, 3 the left, as seen from outside.
    for (let k = 0; k < 4; k++) {
      const s = side(k === 0 ? 0 : k === 1 ? 1 : k === 2 ? 2 : 3);
      // The crown: a sign band on every side.
      P.push('phoneAtlas', atlasPlane(W - 0.2, 0.14, CROWN).translate(0, 2.4, H + 0.004).applyMatrix4(s));
      box('phoneGreen', W - 0.2, 0.05, 0.06, 0, 2.3, H - 0.03, s); // frieze rail under it
      box('phoneGreen', W - 0.2, 0.05, 0.06, 0, 2.5, H - 0.03, s);
      if (k === 2) {
        box('phoneGreen', W - 0.2, 2.2, 0.04, 0, 1.18, H - 0.03, s); // the back is closed
        continue;
      }
      box('phoneGreen', W - 0.2, 0.7, 0.04, 0, 0.43, H - 0.03, s); // kick panel
      box('phoneGreen', W - 0.2, 0.05, 0.06, 0, 0.8, H - 0.03, s); // bottom rail of the glazing
      for (const x of [-0.135, 0.135]) box('phoneGreen', 0.018, 1.48, 0.024, x, 1.54, H - 0.03, s);
      for (let r = 1; r <= 6; r++) box('phoneGreen', W - 0.2, 0.018, 0.024, 0, 0.8 + r * 0.214, H - 0.03, s);
      if (k === 0) {
        box('camera', 0.025, 0.14, 0.035, 0.33, 1.15, H + 0.005, s); // door handle
        box('phoneGreen', 0.04, 2.2, 0.06, -0.39, 1.18, H - 0.02, s); // the hinge side of the door
      }
    }
    // Inside, against the back wall.
    P.plane('phoneCream', W - 0.2, 1.6, 0, 1.5, -H + 0.055, m);
    box('metal', 0.72, 0.035, 0.26, 0, 0.95, -H + 0.19, m); // shelf
    box('phoneCream', 0.22, 0.05, 0.17, 0.22, 0.995, -H + 0.17, m); // the directory
    box('metal', 0.2, 0.22, 0.12, 0, 1.13, -H + 0.12, m); // coin box
    box('camera', 0.26, 0.34, 0.14, 0, 1.45, -H + 0.13, m); // the telephone
    const dial = new THREE.CylinderGeometry(0.075, 0.075, 0.016, 20).rotateX(Math.PI / 2).translate(0.02, 1.47, -H + 0.208);
    P.push('phoneCream', dial.applyMatrix4(m));
    const hub = new THREE.CylinderGeometry(0.028, 0.028, 0.02, 12).rotateX(Math.PI / 2).translate(0.02, 1.47, -H + 0.216);
    P.push('camera', hub.applyMatrix4(m));
    box('metal', 0.06, 0.03, 0.07, -0.16, 1.6, -H + 0.13, m); // the hook
    if (b.id === 'hospital') {
      // Off the hook: the receiver hangs on its cord below the shelf.
      box('camera', 0.012, 0.42, 0.012, -0.2, 1.2, -H + 0.25, m);
      box('camera', 0.05, 0.22, 0.05, -0.2, 0.88, -H + 0.25, m);
      box('camera', 0.07, 0.05, 0.07, -0.2, 0.99, -H + 0.25, m);
      box('camera', 0.07, 0.05, 0.07, -0.2, 0.77, -H + 0.25, m);
    } else {
      box('camera', 0.05, 0.22, 0.05, -0.17, 1.44, -H + 0.16, m); // the receiver on its hook
      box('camera', 0.07, 0.05, 0.07, -0.17, 1.56, -H + 0.17, m);
      box('camera', 0.07, 0.05, 0.07, -0.17, 1.32, -H + 0.17, m);
      box('camera', 0.012, 0.3, 0.012, -0.12, 1.2, -H + 0.12, m); // its cord
    }
    // The box's own number, and what somebody has stuck to the wall.
    const i = Math.max(0, ORDER.indexOf(b.id));
    P.push('phoneAtlas', atlasPlane(0.16, 0.06, plateAt(i)).translate(0, 1.71, -H + 0.062).applyMatrix4(m));
    (cards[b.id] || []).forEach((r, j) => {
      const at = CARD_SPOTS[j] || CARD_SPOTS[0];
      const g = atlasPlane(0.16, 0.2, r).rotateZ(at.tilt).translate(at.x, at.y, -H + 0.064 + j * 0.002);
      P.push('phoneAtlas', g.applyMatrix4(m));
    });
  }

  // --- Ringing ---
  const state = { id: '', t: 0, next: 0, lastMinutes: null };

  function stopRing() {
    state.id = '';
    state.t = 0;
  }

  function startRing(id) {
    if (state.id) return false;
    state.id = id;
    state.t = 0;
    state.next = 0;
    return true;
  }

  function pickUp(b) {
    const ctx = { minutes: io.minutes?.() ?? 0, day: io.day?.() ?? 1, rng: rand, box: b.id };
    const name = b.name || '';
    if (state.id === b.id) {
      stopRing();
      sound().pickUp?.();
      io.phone?.(b.id, { name, number: BOX_NUMBERS[b.id], incoming: incoming(ctx) });
      return;
    }
    sound().pickUp?.();
    io.phone?.(b.id, { name, number: BOX_NUMBERS[b.id], incoming: null });
  }

  const dist = (p, player) => Math.hypot(p.x - player.x, p.z - player.z);

  return {
    parts,
    spots,
    anchors,
    // now = { minutes, day }. Cheap: one distance per box.
    update(dt, player, now) {
      if (!player) return;
      const minutes = now?.minutes ?? 0;
      let dm = state.lastMinutes === null ? 0 : (minutes - state.lastMinutes + 1440) % 1440;
      if (dm > 60) dm = 0; // a sleep or a wait: no rings piled up
      state.lastMinutes = minutes;
      if (state.id) {
        state.t += dt;
        const p = places.find((q) => q.id === state.id);
        if (!p || state.t > RING_FOR) return stopRing();
        if (state.t >= state.next) {
          state.next += RING_EVERY;
          const l = ringLevel(dist(p, player));
          if (l > 0) sound().streetRing?.(l);
        }
        return;
      }
      if (dm <= 0 || busy()) return;
      let near = null;
      let nd = RING_NEAR;
      for (const p of places) {
        const d = dist(p, player);
        if (d < nd) {
          nd = d;
          near = p;
        }
      }
      if (near && rand() < ringChance(dm, minutes)) startRing(near.id);
    },
    reset() {
      stopRing();
      state.lastMinutes = null;
    },
    // Make a box ring now (if none is ringing). -> whether it started
    ringAt(id) {
      if (!places.some((p) => p.id === id)) return false;
      return startRing(id);
    },
    stop: stopRing,
    get ringing() {
      return state.id;
    },
  };
}

// Where the cards hang on the back wall, in the box's frame (right of the telephone).
const CARD_SPOTS = [
  { x: 0.27, y: 1.3, tilt: 0.06 },
  { x: 0.28, y: 1.72, tilt: -0.08 },
];
