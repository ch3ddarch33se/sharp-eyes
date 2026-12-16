import * as THREE from 'three';
import { cycler } from './allotments.js';
import { LOTS } from './townPlan.js';
import { stander, within } from './stander.js';
import { CUT } from '../../data/town/southBank.js';
import { CASE } from '../../data/leads.js';

// The cut: a passage between the backs of the houses, from South Road to Middle Road, a few steps from
// the player's own door (LOTS.cut, x 11.5..19.5, z 13.5..-21.5). There are no lampposts in it. On the
// way through: lean-tos, bins, washing, a puddle, somebody with a case, and somebody counting the wall.

const L = LOTS.cut;
const SELLER = { x: 18.4, z: -1.6, yaw: Math.PI / 2, hours: [420, 1400] };

export function buildCut(kit, { io, tools: T } = {}) {
  const P = kit.part('cut');
  const spots = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const say = (text, who = '') => text && io?.say?.(text, who);
  const minutes = () => (io?.minutes ? io.minutes() : 600);
  const here = () => within(minutes(), SELLER.hours);
  const block = (kind, colour, x0, x1, z0, z1, h, y = 0) => {
    T.box(P, kind, colour, x1 - x0, h, z1 - z0, (x0 + x1) / 2, y + h / 2, (z0 + z1) / 2);
    if (y === 0) P.solid(x0, x1, z0, z1);
  };

  // Ground: old setts, darker along the gutter, and the backs of the houses in dirty brick.
  T.flat(P, 'stone', '#77726a', L.x0, L.x1, L.z1, L.z0, 0.006);
  T.flat(P, 'stone', '#5f5b55', 15.1, 15.7, L.z1 + 0.6, L.z0 - 0.6, 0.009);
  P.walk(L.x0, L.x1, L.z1 - 1, L.z0 + 1);
  T.box(P, 'brick', '#80604f', 0.05, 6.2, 31, L.x0 + 0.025, 3.1, -6);
  T.box(P, 'brick', '#8a6a58', 0.05, 6.2, 35, L.x1 - 0.025, 3.1, -4);
  block('brick', '#7a5c4d', L.x0, L.x0 + 0.22, 9.5, 13.28, 2.7); // the garden behind your house
  for (const [x, z] of [[L.x0 + 0.12, -12.4], [L.x0 + 0.12, 0.8], [L.x1 - 0.12, -15.2], [L.x1 - 0.12, 4.6]]) T.bar(P, 'metal', '#4b5054', 0.045, [x, 0, z], [x, 6, z], null, 6);

  // The two ends: a brick wall with a gap in it, and a lintel over the gap.
  for (const z of [L.z1 + 0.01, L.z0 - 0.23]) {
    block('brick', '#8d6b58', L.x0, 14.4, z, z + 0.22, 3.1);
    block('brick', '#8d6b58', 16.6, L.x1, z, z + 0.22, 3.1);
    block('stone', '#a79c8a', 14.2, 16.8, z - 0.03, z + 0.25, 0.28, 2.6);
    block('brick', '#8d6b58', 14.4, 16.6, z, z + 0.22, 0.22, 2.88);
  }
  // Lean-tos on alternate sides, so that nobody can see from one end to the other.
  const leanTo = (x0, x1, z0, z1, colour, east) => {
    block('wood', colour, x0, x1, z0, z1, 2.3);
    const g = new THREE.BoxGeometry(x1 - x0 + 0.1, 0.06, z1 - z0 + 0.1).rotateZ(east ? 0.1 : -0.1).translate((x0 + x1) / 2, 2.46, (z0 + z1) / 2);
    T.put(P, 'metal', '#6f6a62', g);
    const face = east ? x0 - 0.02 : x1 + 0.02;
    T.box(P, 'wood', T.tone(colour, 0.72), 0.03, 1.9, 0.95, face, 0.96, (z0 + z1) / 2);
    T.box(P, 'metal', '#3a3d40', 0.05, 0.05, 0.16, face, 1.0, (z0 + z1) / 2 + 0.34);
  };
  leanTo(L.x0 + 0.05, 14.1, -18.6, -14.4, '#6f6250', false);
  leanTo(16.2, L.x1 - 0.05, -11.8, -8.2, '#5d6a62', true);
  block('brick', '#86654f', L.x0 + 0.05, 16.0, -5.4, -5.18, 2.4);
  leanTo(L.x0 + 0.05, 13.9, 1.2, 4.4, '#75604c', false);

  // What stands about.
  const m0 = kit.frame(0, 0, 0);
  for (const [x, z, c] of [[12.1, -13.6, '#59615a'], [12.8, -13.5, '#6b6f72'], [18.9, -7.4, '#59615a']]) T.bin(P, m0, x, z, { colour: c });
  T.crate(P, m0, 18.9, -13.0, {});
  T.crate(P, m0, 18.85, -13.0, { y: 0.34, colour: '#a08358' });
  T.barrel(P, m0, 12.0, 5.2, {});
  T.pallet(P, m0, 18.8, 8.6, { hard: false });
  T.crate(P, m0, 18.85, 8.6, { y: 0.14, w: 0.7, h: 0.5, d: 0.5, hard: true });
  T.bush(P, 18.9, 12.4, { r: 0.45, seed: 8 });
  for (const [z, y, n] of [[-16.4, 4.4, 1], [-3.4, 4.1, 2], [6.8, 4.5, 3]]) {
    T.bar(P, 'metal', '#ddd8cc', 0.006, [L.x0, y, z], [L.x1, y, z], null, 4);
    for (let k = 0; k < 7; k++) {
      const w = 0.35 + ((k * 7 + n * 3) % 5) * 0.08;
      const h = 0.45 + ((k * 5 + n) % 4) * 0.12;
      T.box(P, 'cloth', ['#8fa3b0', '#d8d2c4', '#a5846c', '#6f7f74', '#c9b88a'][(k + n) % 5], w, h, 0.012, L.x0 + 0.9 + k * 1.0, y - h / 2 - 0.03, z);
    }
  }
  T.wallLamp(P, kit.frame(L.x1 - 0.06, -3.0, -Math.PI / 2), { y: 2.9 });
  T.wallLamp(P, kit.frame(L.x0 + 0.06, 7.4, Math.PI / 2), { y: 2.9 });
  const puddle = new THREE.CircleGeometry(0.85, 18).rotateX(-Math.PI / 2).scale(1, 1, 0.62).translate(15.2, 0.011, -1.8);
  T.put(P, 'plain', '#93a7b4', puddle);

  // The writing on the wall, where somebody counts.
  const chalk = T.text([CUT.wall.lines[0], CUT.wall.lines[1]], { w: 512, h: 128, bg: '#80604f', fg: '#e8e2d4', font: T.HAND, border: false, weight: 'normal' });
  P.sign(chalk, 2.6, 0.65, L.x0 + 0.07, 1.75, 7.6, Math.PI / 2);

  // The case, open on a crate.
  T.crate(P, m0, 18.5, -0.5, { w: 0.7, h: 0.55, d: 0.5, colour: '#8a6f4f' });
  T.box(P, 'cloth', '#3a3533', 0.62, 0.1, 0.4, 18.5, 0.6, -0.5);
  T.box(P, 'cloth', '#7c2f2c', 0.56, 0.012, 0.34, 18.5, 0.655, -0.5);
  T.box(P, 'cloth', '#3a3533', 0.62, 0.4, 0.05, 18.5, 0.84, -0.27);
  for (let k = 0; k < 6; k++) T.box(P, 'plain', ['#e9e2cf', '#d9cfae', '#efe9dc'][k % 3], 0.13, 0.008, 0.09, 18.32 + (k % 3) * 0.18, 0.666, -0.58 + Math.floor(k / 3) * 0.15);
  spots.push({
    id: 'cut:case',
    pos: V(18.4, 0.75, -0.5),
    radius: 2.4,
    minDot: 0.6,
    bonus: 0.1,
    label: CASE.label,
    use() {
      if (!here()) return say(CASE.shut);
      io?.leadUse?.('lead:case');
      io?.leadShop?.('cut');
    },
  });
  for (const [id, w, x, y, z, low] of [['bins', CUT.bins, 12.4, 0.8, -13.5], ['puddle', CUT.puddle, 15.2, 0.05, -1.8, true]]) {
    const line = cycler(w.lines);
    spots.push({ id: `cut:${id}`, pos: V(x, y, z), radius: 2.2, minDot: 0.7, low: !!low, label: w.label, use: () => say(line()) });
  }
  spots.push({ id: 'cut:wall', pos: V(L.x0 + 0.1, 1.7, 7.6), radius: 2.4, minDot: 0.65, label: CUT.wall.label, use: () => io?.read?.({ kind: 'wall', title: CUT.wall.title, lines: CUT.wall.lines }) });
  P.finish();

  const people = [
    stander({ id: 'cut:seller', ...SELLER, character: 'dealer', place: 'cut', look: 4107, opts: { coat: '#3b3a36', longCoat: true, hat: '#2c2b29', pants: '#2f3234', band: false }, calls: CUT.calls, speaker: CUT.seller, every: 40, near: 7 }),
    stander({ id: 'cut:counter', x: 12.3, z: 8.9, yaw: Math.PI / 2, hours: [400, 1200], character: 'raver', place: 'bricks', role: 'elder', look: 4131, opts: { coat: '#7d5a3c', hat: '#58705f', band: false }, calls: CUT.counter, every: 22, near: 7, faces: false }),
  ];
  return { parts: [P], spots, people, anchors: { cut: V(15.5, 0, -19), cutSeller: V(SELLER.x, 0, SELLER.z) } };
}
