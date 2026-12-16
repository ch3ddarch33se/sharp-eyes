import * as THREE from 'three';
import { cycler, makeAtlas, plate } from './allotments.js';
import { stander, within } from './stander.js';
import { VENDORS, VENDOR_TEXT as W } from '../../data/vendors.js';
import { ITEMS } from '../../data/items.js';

// The Civic Comfort carts (src/data/vendors.js): five of them, on the pavements of the middle of
// the city, all alike. A yellow and cream handcart with a round awning, and somebody kind.

const YELLOW = '#f0c419';
const CREAM = '#f6f0df';

export function buildVendors(kit, { io, tools: T } = {}) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const say = (text, who = '') => text && io?.say?.(text, who);
  const minutes = () => (io?.minutes ? io.minutes() : 600);
  const spots = [];
  const people = [];
  const parts = [];
  const A = makeAtlas(kit, 'comfort', 512);
  const brand = A.cell(300, 40, (g, w, h) => plate(g, w, h, [`${W.brand} · ${W.approved}`], { bg: CREAM, fg: '#6d5a12', border: CREAM }));

  VENDORS.forEach((v, n) => {
    const P = kit.part(`comfort:${v.id}`);
    parts.push(P);
    const m = kit.frame(v.x, v.z, v.yaw);
    // The cart: a box on two wheels, a counter with a lip, a handle at the back.
    T.box(P, 'wood', CREAM, 2.1, 0.62, 0.78, 0, 0.6, 0, m);
    T.box(P, 'wood', YELLOW, 2.12, 0.1, 0.8, 0, 0.34, 0, m);
    T.box(P, 'wood', YELLOW, 2.24, 0.06, 0.92, 0, 0.94, 0, m);
    for (const s of [-0.72, 0.72]) {
      T.put(P, 'metal', '#4b5054', new THREE.CylinderGeometry(0.28, 0.28, 0.07, 18).rotateX(Math.PI / 2).translate(s, 0.28, 0.43), m);
      T.put(P, 'metal', YELLOW, new THREE.CylinderGeometry(0.09, 0.09, 0.09, 12).rotateX(Math.PI / 2).translate(s, 0.28, 0.44), m);
    }
    T.solid(P, m, -1.12, 1.12, -0.46, 0.48);
    // A round awning on one pole, in slices.
    T.rod(P, 'metal', '#8f9599', 0.03, 1.6, 0, 1.72, -0.2, m, 8);
    const slices = 12;
    for (let k = 0; k < slices; k++) {
      const a = (k / slices) * Math.PI * 2;
      const g = new THREE.ConeGeometry(1.35, 0.42, 3, 1, true, a, (Math.PI * 2) / slices).translate(0, 2.6, -0.1);
      const under = g.clone(); // its underside, which is what somebody standing at the counter sees
      T.put(P, 'cloth', k % 2 ? CREAM : YELLOW, g, m);
      const ix = under.index.array;
      for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
      under.computeVertexNormals();
      T.put(P, 'cloth', k % 2 ? '#e2dac4' : '#d9b015', under, m);
      const q = a + Math.PI / slices;
      const flap = new THREE.BoxGeometry(0.7, 0.16, 0.015).rotateY(q).translate(Math.sin(q) * 1.31, 2.33, Math.cos(q) * 1.31 - 0.1);
      T.put(P, 'cloth', k % 2 ? YELLOW : CREAM, flap, m);
    }
    T.put(P, 'metal', YELLOW, new THREE.SphereGeometry(0.06, 10, 8).translate(0, 2.84, -0.1), m);
    // The sign, and whose it is.
    const sign = A.cell(300, 76, (g, w, h) => plate(g, w, h, [v.sign], { bg: YELLOW, fg: '#1b1b19', border: '#1b1b19' }));
    A.plane(P, sign, 1.5, 0.38, 0, 0.66, 0.4, m);
    A.plane(P, brand, 1.2, 0.16, 0, 1.9, -0.12, m);
    T.box(P, 'wood', CREAM, 1.26, 0.2, 0.02, 0, 1.9, -0.14, m);
    // What is for sale, in straight lines.
    const tint = ['#f3ead2', '#f0d98a', '#e8c6b8'][n % 3];
    for (let k = 0; k < 5; k++) {
      T.put(P, 'plain', tint, new THREE.CylinderGeometry(0.055, 0.055, 0.15, 12).translate(-0.9 + k * 0.16, 1.045, 0.14), m);
      T.put(P, 'plain', YELLOW, new THREE.CylinderGeometry(0.057, 0.057, 0.03, 12).translate(-0.9 + k * 0.16, 1.13, 0.14), m);
      T.box(P, 'plain', k % 2 ? CREAM : tint, 0.13, 0.09, 0.1, 0.2 + k * 0.17, 1.015, 0.16, m);
    }
    T.put(P, 'metal', '#b08d3c', new THREE.SphereGeometry(0.055, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.97, 0.24), m); // the bell

    const open = () => within(minutes(), v.hours);
    const back = kit.worldOf(m, 0, 0, -0.95);
    people.push(
      stander({
        id: `comfort:${v.id}`, x: back.x, z: back.z, yaw: v.yaw + Math.PI, hours: v.hours, character: 'citizen', role: n % 2 ? 'elder' : 'adult', look: 5200 + n * 37,
        opts: { coat: v.coat, hat: YELLOW, band: true }, errand: 'vendor', place: 'cart', speaker: W.seller, calls: v.calls, every: 24, near: 7,
      }),
    );
    const thanks = cycler(v.bought);
    const p = kit.worldOf(m, 0, 1.05, 0.2);
    spots.push({
      id: `comfort:${v.id}`,
      pos: V(p.x, p.y, p.z),
      radius: 2.6,
      minDot: 0.6,
      bonus: 0.2,
      label: () => (open() ? W.label : ''),
      use() {
        if (!open()) return say(W.shut);
        const cash = io?.credits?.() ?? 0;
        io?.choose?.({
          title: v.title,
          lines: v.lines,
          options: v.goods.map((id) => ({
            id,
            label: ITEMS[id].name,
            detail: ITEMS[id].note,
            note: W.price.replace('{n}', String(ITEMS[id].price)),
            off: !ITEMS[id].many && io?.bag?.has?.(id) ? W.have : cash < ITEMS[id].price ? W.poor : '',
          })),
          onPick(id) {
            if (!id || !io?.spend?.(ITEMS[id].price)) return;
            io?.bag?.add?.(id, 1);
            io?.sound?.coins?.();
            say(thanks(), W.seller);
          },
        });
        return undefined;
      },
    });
  });
  for (const P of parts) P.finish();
  return { parts, spots, people };
}
