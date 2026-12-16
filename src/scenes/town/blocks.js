import * as THREE from 'three';
import { seededRandom } from '../props/cityKit.js';
import { OLD_WALLS, OLD_ROOFS, OLD_TRIMS, OLD_DOORS, WHITE } from './townKit.js';

// The houses on ground that belongs to no district (townPlan.js LOTS): round the block where you
// live, along both avenues, behind Processing, and the tall flats down the far side of Far Street.
// The nearer to the middle, the whiter: further out some still have their colours above the line
// the painters have got to.

// What a house looks like, by the kind of street it stands in. -> options for T.house.
const STYLES = {
  // Renewed: all the same, on purpose.
  white: () => ({ floors: 3, wall: WHITE, trim: '#d6d4ce', roof: 'flat', win: [1.05, 1.4] }),
  // On its way: the paint has reached the first floor.
  turning: (rnd, i) => {
    const wall = OLD_WALLS[Math.floor(rnd() * OLD_WALLS.length) % OLD_WALLS.length];
    return {
      floors: 2 + (rnd() < 0.5 ? 1 : 0), floorH: 2.9, wall, trim: '#e4dcc8', half: { y: i % 2 ? 3.15 : 6.1, below: WHITE }, roof: rnd() < 0.6 ? 'gable' : 'flat',
      roofColour: OLD_ROOFS[Math.floor(rnd() * OLD_ROOFS.length) % OLD_ROOFS.length], chimney: rnd() < 0.6 ? 1 : 0, shutters: rnd() < 0.35 ? OLD_TRIMS[Math.floor(rnd() * OLD_TRIMS.length) % OLD_TRIMS.length] : null, bars: 2,
    };
  },
  // Not yet.
  old: (rnd) => ({
    floors: 2 + (rnd() < 0.5 ? 1 : 0), floorH: 2.75 + rnd() * 0.2, wall: OLD_WALLS[Math.floor(rnd() * OLD_WALLS.length) % OLD_WALLS.length], trim: '#efe6d2', roof: rnd() < 0.5 ? 'gable' : 'gableFront', rise: 1.6 + rnd() * 0.7,
    roofColour: OLD_ROOFS[Math.floor(rnd() * OLD_ROOFS.length) % OLD_ROOFS.length], chimney: 1, shutters: OLD_TRIMS[Math.floor(rnd() * OLD_TRIMS.length) % OLD_TRIMS.length], bars: 2, flowers: ['#d7607a', '#e8c547', '#f0ece0'],
    door: { color: OLD_DOORS[Math.floor(rnd() * OLD_DOORS.length) % OLD_DOORS.length] },
  }),
  // Offices that belong to Processing: no curtains, small windows.
  office: () => ({ floors: 3, wall: '#c3c4c2', kind: 'concrete', trim: '#a9acad', roof: 'flat', win: [0.8, 0.9], curtain: null, bars: 0, plinth: '#9b9e9f' }),
};

// A row of houses along x (axis 'x', the front line at z = at) or along z (at x = at), from one place
// to another, facing `face` (a front's rotY). They share the length evenly, about `w` metres each.
export function houseRow(P, T, kit, { axis, at, from, to, face, style = 'white', w = 7, d = 8, seed = 1, doors = true, ...more }) {
  const rnd = seededRandom(seed * 991 + 17);
  for (let i = 0; i < 3; i++) rnd();
  const lo = Math.min(from, to);
  const len = Math.abs(to - from);
  const n = Math.max(1, Math.round(len / w));
  const hw = len / n;
  for (let i = 0; i < n; i++) {
    const v = lo + hw * (i + 0.5);
    const m = axis === 'x' ? kit.frame(v, at, face) : kit.frame(at, v, face);
    const s = STYLES[style](rnd, i);
    const cols = hw >= 9 ? 4 : hw >= 5.4 ? 3 : 2;
    T.house(P, m, { w: hw, d, cols, door: doors ? { col: cols === 3 ? 1 : 0, ...(s.door || {}) } : null, ...s, ...(doors ? {} : { door: null }), ...more });
  }
}

const S = 0; // facing south, north, east, west
const N = Math.PI;
const E = Math.PI / 2;
const W = -Math.PI / 2;

export function buildFill(kit, T) {
  const parts = [];
  const anchors = {};
  const part = (name) => {
    const P = kit.part(name);
    parts.push(P);
    return P;
  };

  // --- Round the block you live in ---
  const home = part('homeBlock');
  for (const s of [-1, 1]) {
    houseRow(home, T, kit, { axis: 'x', at: 13.5, from: s > 0 ? 19.5 : -11.5, to: s * 27.5, face: S, style: 'turning', w: 8, seed: 4 + s });
    houseRow(home, T, kit, { axis: 'z', at: s * 27.5, from: -13.5, to: 5.5, face: s > 0 ? E : W, style: 'white', w: 6.3, seed: 7 + s });
  }
  // The garden behind your house: a hedge, two trees, a washing line nobody uses any more.
  T.flat(home, 'grass', '#8fae7c', -11.5, 11.5, 9.5, 13.5, 0.004);
  home.paving(-0.75, 0.75, 13.5, 9.55, 0.006);
  for (const s of [-1, 1]) {
    T.hedge(home, s * 0.95, 13.25, s * 11.4, 13.25, { h: 1.15, t: 0.5, seed: 5 + s });
    T.flowers(home, s * 1.4, s * 4.4, 12.2, 12.8, { n: 14, seed: 3 + s });
  }
  T.tree(home, -8.4, 11.3, { kind: 'apple', h: 3.9, seed: 2 });
  T.tree(home, 8.8, 11.2, { kind: 'birch', h: 5.6, seed: 4 });
  for (const x of [-5.4, -2.6]) {
    T.rod(home, 'metal', '#8b9094', 0.03, 1.9, x, 0.95, 11.2, null, 6);
    home.solid(x - 0.04, x + 0.04, 11.16, 11.24);
  }
  for (const z of [11.14, 11.26]) T.bar(home, 'plain', '#e9e6dd', 0.006, [-5.4, 1.84, z], [-2.6, 1.84, z], null, 4);
  const cloth = [['#7f9fb5', 0.5], ['#e9e6dd', 0.8], ['#e9e6dd', 0.55], ['#c9775a', 0.4]];
  let cx = -5.2;
  for (const [c, w] of cloth) {
    T.put(home, 'cloth', c, new THREE.BoxGeometry(w, 0.62, 0.015).translate(cx + w / 2, 1.5, 11.14));
    cx += w + 0.1;
  }
  home.bench(4.6, 10.2, S);
  home.walk(-11.2, 11.2, 9.95, 13.0);
  home.walk(-0.75, 0.75, 12.5, 14.6);
  anchors.garden = new THREE.Vector3(-4, 1.4, 11.2);

  // --- North of the entrance: behind the fronts of the north road ---
  const north = part('northBlock');
  for (const s of [-1, 1]) {
    houseRow(north, T, kit, { axis: 'z', at: s * 27.5, from: -86.5, to: -95.5, face: s > 0 ? E : W, style: 'white', w: 9, seed: 11 });
    houseRow(north, T, kit, { axis: 'x', at: -103.5, from: s * 19.5, to: s * 27.5, face: N, style: 'white', w: 8, seed: 13 });
    T.slab(north, 'plaster', '#dedcd5', s * 12, s * 19.5, 0, 6, -86.4, -92.4); // blind walls nobody is meant to look at
  }

  // --- The far sides of the two avenues, between the north road and Back Road ---
  const eastA = part('eastAvenueNorth');
  houseRow(eastA, T, kit, { axis: 'z', at: 38.5, from: -86.5, to: -103.5, face: W, style: 'white', w: 5.7, seed: 17 });
  T.slab(eastA, 'concrete', '#b2b1ac', 46.5, 66, 0, 4.2, -103.35, -103.1);
  eastA.solid(46.5, 66, -103.35, -103.1);
  const westA = part('westAvenueNorth');
  houseRow(westA, T, kit, { axis: 'z', at: -38.5, from: -86.5, to: -103.5, face: E, style: 'white', w: 5.7, seed: 19 });
  houseRow(westA, T, kit, { axis: 'x', at: -103.5, from: -46.5, to: -77, face: N, style: 'office', w: 7.6, seed: 23 });

  // --- Where the avenues and Far Street run out, north of Upper Road ---
  const ends = part('roadEnds');
  const hoarding = (x0, x1, z) => {
    T.slab(ends, 'wood', '#eceae3', x0, x1, 0, 3, z - 0.12, z);
    for (let x = x0 + 0.1; x < x1; x += 2.4) T.slab(ends, 'wood', '#cfccc3', x, x + 0.09, 0, 3.05, z, z + 0.03);
    ends.solid(x0, x1, z - 0.12, z + 0.03);
  };
  hoarding(-38.5, -27.5, -164.6);
  hoarding(27.5, 38.5, -164.6);
  hoarding(-114.5, -103.5, -164.6);
  T.slab(ends, 'plaster', '#dedcd5', 38.5, 39, 0, 4.2, -164.6, -153.5);
  ends.solid(38.5, 39, -164.6, -153.5);
  const words = T.text(['THIS STREET WILL CONTINUE.'], { w: 1024, h: 110, bg: null, fg: '#3c4650', border: false }); // NEW
  for (const x of [-33, 33, -109]) ends.sign(words, 7, 0.75, x, 1.9, -164.6 + 0.035, 0, { transparent: true, depthWrite: false });

  // --- The flats along Far Street: the same block, over and over ---
  const len = (64.5 + 164.5) / 18;
  for (let g = 0; g < 4; g++) {
    const P = part(`flats${g}`);
    for (let i = 0; i < 18; i++) {
      if (Math.floor((i * 4) / 18) !== g) continue;
      const z = 64.5 - len * (i + 0.5);
      const m = kit.frame(-114.5, z, E);
      T.storeys(P, m, { w: len, d: 10, floors: 4, floorH: 2.9, cols: 4, win: [1.1, 1.3], wall: i % 2 ? '#e6e4dd' : '#dfddd6', trim: '#cfcdc6', bars: 0, door: i % 3 === 1 ? { col: 1 } : null, curtain: '#ece5d6', roof: 'flat', plinth: '#bdbab1' });
      P.footprint(-114.5, -124.5, z - len / 2, z + len / 2);
      P.solid(-124.5, -114.5, z - len / 2, z + len / 2);
      T.box(P, 'stone', '#cfcdc6', 0.35, 11.9, 0.16, -len / 2 + 0.18, 5.95, 0.08, m); // a pillar where two blocks meet
    }
  }

  for (const P of parts) P.finish();
  return { parts, anchors };
}
