import * as THREE from 'three';
import { DOOR, FONT, makeCanvas, toTexture, fitFont, wrapLines, seededRandom } from '../props/cityKit.js';

// What the districts round the middle are built of, on top of cityKit.js. Everything here is drawn
// with a handful of materials whose colours are in the geometry, so a street of twenty differently
// coloured houses is still one draw call for its walls.
//
//   const T = createTownKit(kit);          P is a part from kit.part(name); m is kit.frame(x, z, rotY)
//
//   T.box(P, kind, colour, w, h, d, x, y, z, m)     a box by its size and centre, in the frame m
//   T.put(P, kind, colour, geometry, m)             any geometry of your own, in one colour
//   T.flat(P, kind, colour, x0, x1, z0, z1, y)      a patch of ground in world coordinates
//        kinds: plaster brick stone concrete wood metal roof cloth curtain leaf grass dirt asphalt plain
//        lit glow ('lit' is for indoors: it keeps some light of its own; 'glow' is a lamp or a screen;
//        'curtain' glows a little in the evening, like every curtain in the city)
//   T.solid(P, m, x0, x1, z0, z1)                   a collider given in the frame m
//   T.walk(P, m, x0, x1, z0, z1)                    ground for the player, given in the frame m
//
//   T.house(P, m, {...})        a whole house: see HOUSE below for what it can be told
//   T.room(P, m, {...})         a room with a doorway that the player can walk into (ROOM below)
//   T.storeys(P, m, {...})      house floors without a door, to put on top of a room (y0)
//   T.roof(P, m, {...})         flat, gable (ridge along the front), gableFront, shed
//   T.chimney  T.awning  T.signBoard(P, m, text, {...})  T.wallLamp
//   T.fence(P, x0, z0, x1, z1, { kind: 'rail'|'picket'|'board'|'mesh', h, colour, solid })
//   T.wall(P, x0, z0, x1, z1, { h, t, kind, colour, cap })      T.hedge(P, x0, z0, x1, z1, { h, t })
//   T.tree(P, x, z, { kind: 'round'|'poplar'|'apple'|'pollard'|'bare'|'birch', h, seed })
//   T.bush  T.tufts(P, x0, x1, z0, z1, { n })  T.flowers(P, x0, x1, z0, z1, { n, colours })
//   T.bays(P, { x, z, yaw, n, w, l }) -> [{ x, z, yaw }]         painted parking spaces, side by side
//   T.bin T.bollard T.planter T.crate T.barrel T.sack T.table T.chair T.stool T.counter T.shelf
//   T.cupboard T.board T.shelter T.postbox T.drain T.puddle T.pallet T.ladder
//   T.text(lines, {...}) -> texture     T.hand(lines, {...}) -> texture (handwriting)
//   T.setNight(k)                       0 by day, 1 at night: how much the 'lit' and 'glow' kinds shine
//
// Fences, walls, hedges run straight along x or z. Whatever somebody would bump into comes with its
// own collider, exactly as big as it looks (pass solid: false to leave it out).

export const KINDS = ['plaster', 'brick', 'stone', 'concrete', 'wood', 'metal', 'roof', 'cloth', 'curtain', 'leaf', 'grass', 'dirt', 'asphalt', 'plain', 'lit', 'glow'];
export const keyOf = (kind) => `t:${KINDS.includes(kind) ? kind : 'plain'}`;

// Colours the Old Quarter is painted in, the shutters that go with them, and roofs.
export const OLD_WALLS = ['#d9a15f', '#c9775a', '#8fa97f', '#7f9fb5', '#d8b64c', '#c98f9a', '#e3cfa4', '#a9b7a0', '#b5654a', '#93869f'];
export const OLD_TRIMS = ['#4f6b57', '#6b4a3a', '#2f4d66', '#7c2f2c', '#f0e6cf', '#3f4a46', '#8a6a2f'];
export const OLD_DOORS = ['#2f5d50', '#a63a2c', '#1f4e79', '#d8a021', '#5b3a6b', '#1d6a72', '#7b4a22', '#b2456e'];
export const OLD_ROOFS = ['#9b5a43', '#86503f', '#7a6a5e', '#a5654a'];
export const WHITE = '#f2f0ea';

const tmpColor = new THREE.Color();
const one = new THREE.Vector3(1, 1, 1);

// One colour for a whole geometry; `fn(y, i)` may shade it up or down (1 is as it is).
export function tint(geo, colour, fn = null) {
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  tmpColor.set(colour);
  for (let i = 0; i < n; i++) {
    const k = fn ? fn(geo.attributes.position.getY(i), i) : 1;
    a[i * 3] = tmpColor.r * k;
    a[i * 3 + 1] = tmpColor.g * k;
    a[i * 3 + 2] = tmpColor.b * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

export function createTownKit(kit) {
  for (const kind of KINDS) {
    const extra = { vertexColors: true };
    if (kind === 'lit') extra.emissive = new THREE.Color('#57524a');
    if (kind === 'glow') extra.emissive = new THREE.Color('#8f866e');
    kit.mat(keyOf(kind), '#ffffff', extra);
  }
  kit.mat('t:glass', '#46525d');
  kit.mat('t:dark', '#101215');
  const lit = kit.mats[keyOf('lit')];
  const glow = kit.mats[keyOf('glow')];
  let meshKey = '';

  // --- The basics ---------------------------------------------------------------------------------

  function put(P, kind, colour, geo, m = null, shade = null) {
    tint(geo, colour, shade);
    if (m) geo.applyMatrix4(m);
    return P.push(keyOf(kind), geo);
  }
  const box = (P, kind, colour, w, h, d, x, y, z, m = null) => put(P, kind, colour, new THREE.BoxGeometry(w, h, d).translate(x, y, z), m);
  // A box by its corners instead.
  const slab = (P, kind, colour, x0, x1, y0, y1, z0, z1, m = null) =>
    box(P, kind, colour, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, m);
  const plane = (P, kind, colour, w, h, x, y, z, m = null) => put(P, kind, colour, new THREE.PlaneGeometry(w, h).translate(x, y, z), m);
  const flat = (P, kind, colour, x0, x1, z0, z1, y = 0.004) =>
    put(P, kind, colour, new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2));
  const rod = (P, kind, colour, r, h, x, y, z, m = null, sides = 8, r2 = r) =>
    put(P, kind, colour, new THREE.CylinderGeometry(r2, r, h, sides).translate(x, y, z), m);
  // A round bar between two points.
  function bar(P, kind, colour, r, from, to, m = null, sides = 6) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const len = a.distanceTo(b) || 0.001;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    const g = new THREE.CylinderGeometry(r, r, len, sides).applyMatrix4(new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), q, one));
    return put(P, kind, colour, g, m);
  }
  const at = (m, x, y, z) => (m ? kit.worldOf(m, x, y, z) : new THREE.Vector3(x, y, z));
  function solid(P, m, x0, x1, z0, z1) {
    const a = at(m, x0, 0, z0);
    const b = at(m, x1, 0, z1);
    P.solid(a.x, b.x, a.z, b.z);
  }
  function walk(P, m, x0, x1, z0, z1) {
    const a = at(m, x0, 0, z0);
    const b = at(m, x1, 0, z1);
    P.walk(a.x, b.x, a.z, b.z);
  }
  function footprint(P, m, x0, x1, z0, z1) {
    const a = at(m, x0, 0, z0);
    const b = at(m, x1, 0, z1);
    P.footprint(a.x, b.x, a.z, b.z);
  }

  // --- A wall with holes in it ---------------------------------------------------------------------
  // In the frame m, in the plane z, from x0 to x1 and y0 to y1, facing +Z (or -Z with back: true).
  // holes: [{ x0, x1, y0, y1 }]. reveal: how deep the sides of the holes go back (0: none).
  function holedWall(P, m, { x0, x1, y0, y1, z = 0, holes = [], kind = 'plaster', colour = WHITE, reveal = 0.14, revealColour = colour, back = false, split = null }) {
    const xs = [x0, x1];
    const ys = [y0, y1];
    if (split && split.y > y0 && split.y < y1) ys.push(split.y);
    for (const h of holes) {
      xs.push(Math.max(x0, h.x0), Math.min(x1, h.x1));
      ys.push(Math.max(y0, h.y0), Math.min(y1, h.y1));
    }
    const uniq = (list) => [...new Set(list.map((v) => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b);
    const X = uniq(xs);
    const Y = uniq(ys);
    const inHole = (x, y) => holes.some((h) => x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1);
    for (let j = 0; j < Y.length - 1; j++) {
      const yc = (Y[j] + Y[j + 1]) / 2;
      let from = null;
      const c = split && yc < split.y ? split.below || colour : split && split.above ? split.above : colour;
      const emit = (a, b) => {
        const g = new THREE.PlaneGeometry(b - a, Y[j + 1] - Y[j]);
        if (back) g.rotateY(Math.PI);
        put(P, kind, c, g.translate((a + b) / 2, yc, z), m);
      };
      for (let i = 0; i < X.length - 1; i++) {
        const open = inHole((X[i] + X[i + 1]) / 2, yc);
        if (!open && from === null) from = X[i];
        if (open && from !== null) {
          emit(from, X[i]);
          from = null;
        }
      }
      if (from !== null) emit(from, X[X.length - 1]);
    }
    if (!(reveal > 0)) return;
    const s = back ? -1 : 1;
    for (const h of holes) {
      const w = h.x1 - h.x0;
      const hh = h.y1 - h.y0;
      const xc = (h.x0 + h.x1) / 2;
      const yc = (h.y0 + h.y1) / 2;
      const zc = z - (s * reveal) / 2;
      put(P, kind, revealColour, new THREE.PlaneGeometry(reveal, hh).rotateY(Math.PI / 2).translate(h.x0, yc, zc), m, () => 0.86);
      put(P, kind, revealColour, new THREE.PlaneGeometry(reveal, hh).rotateY(-Math.PI / 2).translate(h.x1, yc, zc), m, () => 0.86);
      put(P, kind, revealColour, new THREE.PlaneGeometry(w, reveal).rotateX(Math.PI / 2).translate(xc, h.y1, zc), m, () => 0.74);
      if (h.y0 > y0 + 0.01) put(P, kind, revealColour, new THREE.PlaneGeometry(w, reveal).rotateX(-Math.PI / 2).translate(xc, h.y0, zc), m);
    }
  }

  // What stands in a window's hole: glass set back, frame, bars, curtains, a sill; shutters and a box
  // of flowers outside. x, y: the middle of the hole.
  function windowIn(P, m, x, y, w, h, { z = 0, frame = '#e9e6dd', bars = 1, curtain = null, shutters = null, sill = frame, flowers = null, dark = false, closed = false, litUp = false, room = 1 } = {}) {
    const zg = z - 0.12; // (room: how wide a shutter may be, so that it does not hang over the corner)
    if (litUp) plane(P, 'glow', '#f2d9a0', w, h, x, y, zg, m);
    else P.plane(dark ? 't:dark' : 't:glass', w, h, x, y, zg, m);
    const t = 0.06;
    for (const s of [-1, 1]) box(P, 'wood', frame, t, h, 0.05, x + s * (w / 2 - t / 2), y, zg + 0.03, m);
    for (const s of [-1, 1]) box(P, 'wood', frame, w, t, 0.05, x, y + s * (h / 2 - t / 2), zg + 0.03, m);
    if (bars >= 1) box(P, 'wood', frame, 0.035, h, 0.04, x, y, zg + 0.025, m);
    if (bars >= 2) for (const s of [-1, 1]) box(P, 'wood', frame, w, 0.03, 0.035, x, y + (s * h) / 6, zg + 0.024, m);
    if (curtain && !dark) {
      const cw = closed ? w * 0.5 : w * 0.27;
      for (const s of [-1, 1]) plane(P, 'curtain', curtain, cw, h - 0.08, x + s * (w / 2 - cw / 2), y, zg + 0.006, m);
      plane(P, 'curtain', curtain, w, 0.14, x, y + h / 2 - 0.1, zg + 0.008, m);
    }
    if (sill) box(P, 'stone', sill, w + 0.2, 0.07, 0.2, x, y - h / 2 - 0.035, z + 0.06, m);
    if (shutters) {
      const sw = Math.min(w * 0.5, room);
      for (const s of [-1, 1]) {
        const sx = x + s * (w / 2 + sw / 2 + 0.03);
        box(P, 'wood', shutters, sw, h + 0.04, 0.045, sx, y, z + 0.035, m);
        for (const dy of [-0.26, 0.26]) box(P, 'wood', tone(shutters, 0.84), sw - 0.12, h * 0.4, 0.02, sx, y + dy * h, z + 0.06, m);
      }
    }
    if (flowers) {
      box(P, 'wood', '#7b5a3c', w, 0.16, 0.18, x, y - h / 2 + 0.06, z + 0.14, m);
      const rnd = seededRandom(Math.round(x * 97 + y * 31) + 5);
      for (let i = 0; i < 7; i++) {
        const fx = x - w / 2 + 0.08 + rnd() * (w - 0.16);
        put(P, 'leaf', '#5f8251', new THREE.IcosahedronGeometry(0.07 + rnd() * 0.04, 0).translate(fx, y - h / 2 + 0.17 + rnd() * 0.05, z + 0.14), m);
        put(P, 'leaf', flowers[i % flowers.length], new THREE.IcosahedronGeometry(0.035 + rnd() * 0.02, 0).translate(fx + 0.02, y - h / 2 + 0.25 + rnd() * 0.06, z + 0.16 + rnd() * 0.05), m);
      }
    }
  }
  function tone(colour, k) {
    return `#${new THREE.Color(colour).multiplyScalar(k).getHexString()}`;
  }

  // --- Houses -------------------------------------------------------------------------------------
  // HOUSE: { w 6, d 8, floors 2, floorH 3, wall, kind 'plaster', trim, plinth (colour of the foot, or
  //   null), cols 3 (windows a floor), win [1.0, 1.35], door { col 0, color, id, empty } or null,
  //   curtain, shutters, bars, flowers, dark (no curtains, nobody lives there), closed (curtains drawn),
  //   roof 'flat'|'gable'|'gableFront'|'shed'|'none', roofColour, rise, chimney 0..2, band (a line
  //   between the floors), half { y, below, above } (a painter's line across the front),
  //   back true (windows at the back too), solid true, step true }
  // -> { h (to the eaves), top, doorX }
  function house(P, m, opt = {}) {
    const o = { w: 6, d: 8, floors: 2, floorH: 3, solid: true, door: {}, ...opt };
    const got = storeys(P, m, { ...o, y0: 0 });
    footprint(P, m, -o.w / 2, o.w / 2, 0, -o.d);
    if (o.solid) solid(P, m, -o.w / 2, o.w / 2, -o.d, 0);
    return got;
  }

  // Floors of a house from height y0 up: with a door when y0 is 0 and `door` is given.
  function storeys(P, m, {
    w = 6, d = 8, floors = 2, floorH = 3, y0 = 0, wall = WHITE, kind = 'plaster', trim = '#d6d4ce', plinth = '#c9c6bd', cols = 3, win = [1.0, 1.35], door = null,
    curtain = '#ece5d6', shutters = null, bars = 1, flowers = null, dark = false, closed = false, roof = 'flat', roofColour = '#b8bbbe', rise = 1.7, chimney = 0, band = null,
    half = null, back = false, sill = trim, litUp = null,
  } = {}) {
    const h = y0 + floors * floorH + 0.35;
    const gap = w / cols;
    const colX = (i) => -w / 2 + gap * (i + 0.5);
    const doorCol = door ? (Number.isInteger(door.col) ? door.col : 0) : -1;
    const doorX = door ? (typeof door.x === 'number' ? door.x : colX(doorCol)) : 0;
    const top = DOOR.sill + DOOR.h;
    const holes = [];
    const wins = [];
    for (let f = 0; f < floors; f++) {
      const y = y0 + f * floorH + 1.62;
      for (let i = 0; i < cols; i++) {
        if (f === 0 && y0 === 0 && i === doorCol) continue;
        const x = colX(i);
        const [ww, wh] = [Math.min(win[0], gap - 0.34), win[1] * (f === floors - 1 && floors > 2 ? 0.86 : 1)];
        holes.push({ x0: x - ww / 2, x1: x + ww / 2, y0: y - wh / 2, y1: y + wh / 2 });
        wins.push([x, y, ww, wh, f, i]);
      }
    }
    const withDoor = door && y0 === 0;
    const wallHoles = withDoor ? [...holes, { x0: doorX - DOOR.w / 2, x1: doorX + DOOR.w / 2, y0: 0, y1: top, door: true }] : holes;
    holedWall(P, m, { x0: -w / 2, x1: w / 2, y0, y1: h, holes: wallHoles.filter((x) => !x.door).concat(withDoor ? [wallHoles[wallHoles.length - 1]] : []), kind, colour: wall, split: half, reveal: 0.14 });
    // The other three sides.
    const side = (sx) => put(P, kind, wall, new THREE.PlaneGeometry(d, h - y0).rotateY((sx * Math.PI) / 2).translate((sx * w) / 2, y0 + (h - y0) / 2, -d / 2), m);
    side(-1);
    side(1);
    const rearHoles = back ? holes : [];
    holedWall(P, m, { x0: -w / 2, x1: w / 2, y0, y1: h, z: -d, holes: rearHoles, kind, colour: wall, back: true, reveal: back ? 0.1 : 0 });
    if (back) for (const [x, y, ww, wh] of wins) P.push(dark ? 't:dark' : 't:glass', new THREE.PlaneGeometry(ww, wh).rotateY(Math.PI).translate(x, y, -d + 0.1).applyMatrix4(m));
    for (const [x, y, ww, wh, f, i] of wins) {
      windowIn(P, m, x, y, ww, wh, {
        room: (gap - ww) / 2 - 0.05, frame: trim, bars, curtain: typeof curtain === 'function' ? curtain(f, i) : curtain, shutters, sill, dark, closed, litUp: typeof litUp === 'function' ? litUp(f, i) : !!litUp,
        flowers: flowers && f > 0 && (i + f) % 2 === 0 ? flowers : null,
      });
    }
    if (withDoor) {
      const D = DOOR;
      P.plane('void', D.w, D.h, doorX, D.sill + D.h / 2, -D.depth + 0.01, m);
      for (const s of [-1, 1]) {
        const g = new THREE.PlaneGeometry(D.depth - 0.02, D.h).rotateY((-s * Math.PI) / 2).translate(doorX + s * (D.w / 2 - 0.005), D.sill + D.h / 2, -D.depth / 2);
        P.push('void', g.applyMatrix4(m));
      }
      P.push('void', new THREE.PlaneGeometry(D.w, D.depth - 0.02).rotateX(Math.PI / 2).translate(doorX, top - 0.005, -D.depth / 2).applyMatrix4(m));
      P.push('void', new THREE.PlaneGeometry(D.w, D.depth - 0.02).rotateX(-Math.PI / 2).translate(doorX, D.sill + 0.005, -D.depth / 2).applyMatrix4(m));
      P.doorAt(m, doorX, { id: door.id || '', color: door.color || '', empty: !!door.empty });
    }
    if (plinth && y0 === 0) {
      const strip = (a, b) => b - a > 0.05 && box(P, 'stone', plinth, b - a, 0.42, 0.06, (a + b) / 2, 0.21, 0.03, m);
      if (withDoor) {
        strip(-w / 2, doorX - DOOR.w / 2 - 0.12);
        strip(doorX + DOOR.w / 2 + 0.12, w / 2);
      } else strip(-w / 2, w / 2);
    }
    if (band) for (let f = 1; f < floors; f++) box(P, 'stone', band, w, 0.12, 0.06, 0, y0 + f * floorH + 0.15, 0.03, m);
    const r = roof === 'none' ? { top: h } : roofOn(P, m, { w, d, h, kind: roof, colour: roofColour, rise, gable: wall, gableKind: kind, trim });
    for (let i = 0; i < chimney; i++) chimneyOn(P, m, { x: (i ? -1 : 1) * (w / 2 - 0.8), z: -d * (i ? 0.62 : 0.42), y: h, h: (roof === 'flat' ? 0.9 : rise + 0.7) });
    return { h, top: r.top, doorX };
  }

  // A roof on walls that end at height h.
  function roofOn(P, m, { w, d, h, kind = 'flat', colour = '#b8bbbe', rise = 1.7, gable = WHITE, gableKind = 'plaster', trim = '#d6d4ce', over = 0.28 }) {
    if (kind === 'flat') {
      box(P, 'stone', trim, w + 0.06, 0.22, 0.2, 0, h - 0.05, 0.05, m);
      box(P, 'stone', trim, w + 0.02, 0.1, d + 0.02, 0, h + 0.02, -d / 2, m);
      box(P, 'roof', colour, w - 0.4, 0.14, d - 0.4, 0, h + 0.1, -d / 2, m);
      return { top: h + 0.17 };
    }
    if (kind === 'shed') {
      const len = Math.hypot(d + over * 2, rise);
      const g = new THREE.BoxGeometry(w + over * 2, 0.1, len).rotateX(Math.atan2(rise, d + over * 2)).translate(0, h + rise / 2 + 0.05, -d / 2);
      put(P, 'roof', colour, g, m);
      for (const s of [-1, 1]) {
        const tri = new THREE.BufferGeometry();
        const x = (s * w) / 2;
        const pts = s > 0 ? [x, h, 0, x, h, -d, x, h + rise, 0] : [x, h, 0, x, h + rise, 0, x, h, -d];
        flatTriangle(tri, pts);
        put(P, gableKind, gable, tri, m);
      }
      plane(P, gableKind, gable, w, rise, 0, h + rise / 2, 0, m);
      return { top: h + rise };
    }
    // Two slopes and two gable ends. 'gable': the ridge runs along the front; 'gableFront': front to back.
    const along = kind !== 'gableFront';
    const span = along ? d : w;
    const len = along ? w : d;
    const half = span / 2 + over;
    const slope = Math.hypot(half, rise * (half / (span / 2)));
    const ang = Math.atan2(rise, span / 2);
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(len + over * 2, 0.1, slope);
      g.rotateX(s * ang).translate(0, h + rise - (Math.sin(ang) * slope) / 2 + 0.05, (s * Math.cos(ang) * slope) / 2);
      if (!along) g.rotateY(Math.PI / 2);
      g.translate(0, 0, -d / 2);
      put(P, 'roof', colour, g, m, (y) => 0.94 + 0.06 * Math.min(1, (y - h) / rise));
      const e = new THREE.BoxGeometry(len + over * 2, 0.12, 0.06).translate(0, h + rise - Math.sin(ang) * slope + 0.02, s * Math.cos(ang) * slope);
      if (!along) e.rotateY(Math.PI / 2);
      put(P, 'stone', trim, e.translate(0, 0, -d / 2), m);
    }
    const ridge = new THREE.BoxGeometry(len + over * 2, 0.09, 0.22).translate(0, h + rise + 0.08, 0);
    if (!along) ridge.rotateY(Math.PI / 2);
    put(P, 'roof', tone(colour, 0.82), ridge.translate(0, 0, -d / 2), m);
    for (const s of [-1, 1]) {
      const tri = new THREE.BufferGeometry();
      if (along) {
        const x = (s * w) / 2;
        flatTriangle(tri, s > 0 ? [x, h, 0, x, h, -d, x, h + rise, -d / 2] : [x, h, -d, x, h, 0, x, h + rise, -d / 2]);
      } else {
        const z = s > 0 ? 0 : -d;
        flatTriangle(tri, s > 0 ? [-w / 2, h, z, w / 2, h, z, 0, h + rise, z] : [w / 2, h, z, -w / 2, h, z, 0, h + rise, z]);
      }
      put(P, gableKind, gable, tri, m);
    }
    return { top: h + rise };
  }
  // A triangle as geometry that merges with boxes (position, normal, uv, index).
  function flatTriangle(g, pts) {
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pts), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
    g.setIndex([0, 1, 2]);
    g.computeVertexNormals();
    return g;
  }
  function chimneyOn(P, m, { x = 0, z = -3, y = 6, h = 2, colour = '#9a7a66' } = {}) {
    box(P, 'brick', colour, 0.62, h, 0.5, x, y + h / 2, z, m);
    box(P, 'stone', '#b8b2a6', 0.74, 0.1, 0.62, x, y + h + 0.05, z, m);
    for (const s of [-0.15, 0.15]) rod(P, 'roof', '#a8664c', 0.09, 0.34, x + s, y + h + 0.26, z, m, 8, 0.075);
  }

  // --- A room to walk into --------------------------------------------------------------------------
  // ROOM: { w 6, d 6, h 3, t 0.2 (how thick the walls are), doorX 0, doorW 1.3, doorH 2.25, windows
  //   [{ x, w, y (middle), h }] in the front, wall/kind (outside), inside (colour of the walls in there),
  //   floor, floorKind, ceiling, plinth, backDoor { x, w } (a way through), roof as for a house or 'none' }
  // The room lies behind the front (local -Z). The player walks in through the doorway: no door leaf.
  // -> { inside: { x0, x1, z0, z1 } in the frame m }
  function room(P, m, {
    w = 6, d = 6, h = 3, t = 0.2, doorX = 0, doorW = 1.3, doorH = 2.25, windows = [], wall = WHITE, kind = 'plaster', inside = '#e9e3d3', floor = '#a88f6d', floorKind = 'wood', ceiling = '#efece2',
    trim = '#d6d4ce', plinth = '#c9c6bd', backDoor = null, roof = 'flat', roofColour = '#b8bbbe', rise = 1.5, glass = true, bars = 1, chimney = 0,
  } = {}) {
    const doorHole = { x0: doorX - doorW / 2, x1: doorX + doorW / 2, y0: 0, y1: doorH };
    const holes = windows.map((q) => ({ x0: q.x - q.w / 2, x1: q.x + q.w / 2, y0: q.y - q.h / 2, y1: q.y + q.h / 2 }));
    holedWall(P, m, { x0: -w / 2, x1: w / 2, y0: 0, y1: h, holes: [...holes, doorHole], kind, colour: wall, reveal: t });
    holedWall(P, m, { x0: -w / 2 + t, x1: w / 2 - t, y0: 0, y1: h, z: -t, holes: [...holes, doorHole], kind: 'lit', colour: inside, reveal: 0, back: true });
    const backHole = backDoor ? [{ x0: backDoor.x - backDoor.w / 2, x1: backDoor.x + backDoor.w / 2, y0: 0, y1: doorH }] : [];
    holedWall(P, m, { x0: -w / 2, x1: w / 2, y0: 0, y1: h, z: -d, holes: backHole, kind, colour: wall, reveal: backDoor ? t : 0, back: true });
    holedWall(P, m, { x0: -w / 2 + t, x1: w / 2 - t, y0: 0, y1: h, z: -d + t, holes: backHole, kind: 'lit', colour: inside, reveal: 0 });
    for (const s of [-1, 1]) {
      put(P, kind, wall, new THREE.PlaneGeometry(d, h).rotateY((s * Math.PI) / 2).translate((s * w) / 2, h / 2, -d / 2), m);
      put(P, 'lit', inside, new THREE.PlaneGeometry(d - t * 2, h).rotateY((-s * Math.PI) / 2).translate(s * (w / 2 - t), h / 2, -d / 2), m, () => 0.95);
    }
    put(P, 'lit', ceiling, new THREE.PlaneGeometry(w - t * 2, d - t * 2).rotateX(Math.PI / 2).translate(0, h - 0.02, -d / 2), m);
    put(P, floorKind, floor, new THREE.PlaneGeometry(w - t * 2, d - t).rotateX(-Math.PI / 2).translate(0, 0.012, -d / 2 + t / 2), m);
    for (const q of windows) {
      if (glass) windowBars(P, m, q, trim, bars, t);
    }
    // The frame round the doorway.
    for (const s of [-1, 1]) box(P, 'wood', trim, 0.1, doorH + 0.1, t + 0.06, doorX + s * (doorW / 2 + 0.05), (doorH + 0.1) / 2, -t / 2, m);
    box(P, 'wood', trim, doorW + 0.2, 0.1, t + 0.06, doorX, doorH + 0.05, -t / 2, m);
    if (plinth) {
      for (const [a, b] of [[-w / 2, doorX - doorW / 2 - 0.1], [doorX + doorW / 2 + 0.1, w / 2]]) if (b - a > 0.05) box(P, 'stone', plinth, b - a, 0.3, 0.05, (a + b) / 2, 0.15, 0.025, m);
    }
    // Colliders: the walls, with the doorways left open.
    const front = (z0, z1, gaps) => {
      let from = -w / 2;
      for (const g of [...gaps].sort((p, q) => p.x0 - q.x0)) {
        if (g.x0 - from > 0.01) solid(P, m, from, g.x0, z0, z1);
        from = g.x1;
      }
      if (w / 2 - from > 0.01) solid(P, m, from, w / 2, z0, z1);
    };
    front(-t, 0, [doorHole]);
    front(-d, -d + t, backHole);
    solid(P, m, -w / 2, -w / 2 + t, -d, 0);
    solid(P, m, w / 2 - t, w / 2, -d, 0);
    const ra = at(m, -w / 2, 0, 0);
    const rb = at(m, w / 2, 0, -d);
    (kit.rooms || (kit.rooms = [])).push({ minX: Math.min(ra.x, rb.x), maxX: Math.max(ra.x, rb.x), minZ: Math.min(ra.z, rb.z), maxZ: Math.max(ra.z, rb.z) }); // for the map
    walk(P, m, -w / 2 + t, w / 2 - t, -d + t, -t);
    walk(P, m, doorHole.x0, doorHole.x1, -t - 0.6, 0.8);
    if (backDoor) walk(P, m, backHole[0].x0, backHole[0].x1, -d - 0.8, -d + t + 0.6);
    let top = h;
    if (roof !== 'none') top = roofOn(P, m, { w, d, h, kind: roof, colour: roofColour, rise, gable: wall, gableKind: kind, trim }).top;
    for (let i = 0; i < chimney; i++) chimneyOn(P, m, { x: (i ? -1 : 1) * (w / 2 - 0.8), z: -d * 0.42, y: h, h: roof === 'flat' ? 0.9 : rise + 0.7 });
    return { top, inside: { x0: -w / 2 + t, x1: w / 2 - t, z0: -t, z1: -d + t } };
  }
  // A window that can be seen through: only its frame and bars, no glass to pay for.
  function windowBars(P, m, q, frame, bars, t) {
    const f = 0.07;
    for (const s of [-1, 1]) box(P, 'wood', frame, f, q.h, 0.06, q.x + s * (q.w / 2 - f / 2), q.y, -t / 2, m);
    for (const s of [-1, 1]) box(P, 'wood', frame, q.w, f, 0.06, q.x, q.y + s * (q.h / 2 - f / 2), -t / 2, m);
    for (let i = 1; i <= bars; i++) box(P, 'wood', frame, 0.04, q.h, 0.04, q.x - q.w / 2 + (q.w * i) / (bars + 1), q.y, -t / 2, m);
    box(P, 'stone', frame, q.w + 0.16, 0.06, t + 0.14, q.x, q.y - q.h / 2 - 0.03, -t / 2 + 0.05, m);
  }

  // --- On a front ------------------------------------------------------------------------------------

  // A cloth roof over a shop window, striped in two colours.
  function awning(P, m, { x = 0, w = 3, y = 2.75, depth = 1.0, drop = 0.42, colours = ['#b8493a', '#efe6d2'], stripes = 0 } = {}) {
    const n = stripes || Math.max(3, Math.round(w / 0.4));
    const ang = Math.atan2(drop, depth);
    const len = Math.hypot(depth, drop);
    for (let i = 0; i < n; i++) {
      const sw = w / n;
      const sx = x - w / 2 + sw * (i + 0.5);
      put(P, 'cloth', colours[i % colours.length], new THREE.BoxGeometry(sw, 0.02, len).rotateX(ang).translate(sx, y - drop / 2, depth / 2), m);
      put(P, 'cloth', colours[i % colours.length], new THREE.BoxGeometry(sw, 0.16, 0.015).translate(sx, y - drop - 0.07, depth), m);
    }
    for (const s of [-1, 1]) bar(P, 'metal', '#5d6165', 0.012, [x + s * (w / 2 - 0.04), y - 0.7, 0], [x + s * (w / 2 - 0.04), y - drop, depth - 0.03], m);
  }
  // A painted name board on a front; returns the mesh.
  function signBoard(P, m, lines, { x = 0, y = 3, w = 3, h = 0.5, bg = '#2f4d45', fg = '#f0e6cf', font, border = true, z = 0.06, px = 512, weight } = {}) {
    const p = at(m, x, y, z);
    const out = new THREE.Vector3(0, 0, 1).transformDirection(m);
    const tex = text(lines, { w: px, h: Math.max(32, Math.round((px * h) / w)), bg, fg, font, border, weight });
    box(P, 'wood', tone(bg || '#777777', 0.7), w + 0.06, h + 0.06, 0.05, x, y, z - 0.03, m);
    return P.sign(tex, w, h, p.x, p.y, p.z, Math.atan2(out.x, out.z));
  }
  function wallLamp(P, m, { x = 0, y = 2.6, colour = '#2f3234' } = {}) {
    bar(P, 'metal', colour, 0.015, [x, y, 0], [x, y + 0.12, 0.3], m);
    put(P, 'metal', colour, new THREE.ConeGeometry(0.15, 0.12, 8).translate(x, y + 0.08, 0.32), m);
    put(P, 'glow', '#f6e3b4', new THREE.SphereGeometry(0.06, 8, 6).translate(x, y, 0.32), m);
  }

  // --- Outside -----------------------------------------------------------------------------------------

  const lineOf = (x0, z0, x1, z1) => {
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const a = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const b = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    return { alongX, a, b, c: alongX ? z0 : x0, len: b - a, put: (s, t) => (alongX ? [s, z0 + t] : [x0 + t, s]) };
  };
  const solidLine = (P, L, t) => (L.alongX ? P.solid(L.a, L.b, L.c - t / 2, L.c + t / 2) : P.solid(L.c - t / 2, L.c + t / 2, L.a, L.b));

  // A run of fence along x or z. 'mesh' can be seen through, 'rail' nearly.
  function fence(P, x0, z0, x1, z1, { kind = 'rail', h = 1.2, colour = '', solid: hard = true, post = 2.4, gap = 0.16 } = {}) {
    const L = lineOf(x0, z0, x1, z1);
    if (L.len < 0.05) return;
    const c = colour || { rail: '#4b5054', picket: '#e6e0d2', board: '#a89274', mesh: '#8b9094' }[kind];
    const wide = (key, w, hh, d, s, y, t) => {
      const [x, z] = L.put(s, t);
      return L.alongX ? box(P, key, c, w, hh, d, x, y, z) : box(P, key, c, d, hh, w, x, y, z);
    };
    const mat = kind === 'picket' || kind === 'board' ? 'wood' : 'metal';
    const n = Math.max(1, Math.round(L.len / post));
    const t = kind === 'board' ? 0.06 : 0.07;
    for (let i = 0; i <= n; i++) wide(mat, t, h + 0.06, t, Math.max(L.a + t / 2, Math.min(L.b - t / 2, L.a + (L.len * i) / n)), (h + 0.06) / 2, 0);
    const mid = (L.a + L.b) / 2;
    if (kind === 'rail') {
      wide(mat, L.len, 0.04, 0.03, mid, h - 0.06, 0);
      wide(mat, L.len, 0.04, 0.03, mid, 0.14, 0);
      const k = Math.floor(L.len / gap);
      for (let i = 1; i < k; i++) {
        const [x, z] = L.put(L.a + (L.len * i) / k, 0);
        put(P, mat, c, new THREE.CylinderGeometry(0.011, 0.011, h - 0.2, 4, 1, true).translate(x, h / 2 + 0.04, z));
      }
    } else if (kind === 'picket') {
      for (const y of [0.3, h - 0.25]) wide(mat, L.len, 0.07, 0.03, mid, y, 0);
      const k = Math.max(2, Math.round(L.len / 0.16));
      for (let i = 0; i < k; i++) wide(mat, 0.085, h - 0.06, 0.018, L.a + (L.len * (i + 0.5)) / k, h / 2, 0.025);
    } else if (kind === 'board') {
      const k = Math.max(1, Math.round(L.len / 0.22));
      for (let i = 0; i < k; i++) {
        const [x, z] = L.put(L.a + (L.len * (i + 0.5)) / k, 0);
        const g = L.alongX ? new THREE.BoxGeometry(L.len / k - 0.012, h, 0.025) : new THREE.BoxGeometry(0.025, h, L.len / k - 0.012);
        const q = 0.92 + ((i * 7) % 5) * 0.03;
        put(P, mat, c, g.translate(x, h / 2, z), null, () => q);
      }
    } else {
      wide(mat, L.len, 0.04, 0.04, mid, h, 0);
      const g = new THREE.PlaneGeometry(L.len, h - 0.05);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * L.len) / 0.5, (uv.getY(i) * h) / 0.5);
      if (!L.alongX) g.rotateY(Math.PI / 2);
      const [x, z] = L.put(mid, 0);
      P.push(meshFence(), g.translate(x, h / 2, z));
    }
    if (hard) solidLine(P, L, t);
  }
  // Wire netting: a small picture with holes in it, cut out sharply.
  function meshFence() {
    if (meshKey) return meshKey;
    const [c, g] = makeCanvas(64, 64);
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = '#9aa0a4';
    g.lineWidth = 3;
    for (let i = -64; i <= 64; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 64, 64);
      g.moveTo(i + 64, 0);
      g.lineTo(i, 64);
      g.stroke();
    }
    meshKey = 't:netting';
    kit.mat(meshKey, '#ffffff', { map: kit.keepTex(toTexture(c, true)), alphaTest: 0.35, side: THREE.DoubleSide });
    return meshKey;
  }

  // A garden or yard wall along x or z, with a flat cap.
  function wallRun(P, x0, z0, x1, z1, { h = 1.6, t = 0.22, kind = 'brick', colour = '#b98b72', cap = '#c9c3b6', solid: hard = true, pier = 0 } = {}) {
    const L = lineOf(x0, z0, x1, z1);
    if (L.len < 0.02) return;
    const mid = (L.a + L.b) / 2;
    const [x, z] = L.put(mid, 0);
    const b = (key, c, len, hh, tt, y, px = x, pz = z) => (L.alongX ? box(P, key, c, len, hh, tt, px, y, pz) : box(P, key, c, tt, hh, len, px, y, pz));
    b(kind, colour, L.len, h, t, h / 2);
    if (cap) b('stone', cap, L.len + 0.04, 0.08, t + 0.1, h + 0.04);
    if (pier) {
      const n = Math.max(1, Math.round(L.len / pier));
      for (let i = 0; i <= n; i++) {
        const [px, pz] = L.put(Math.max(L.a + 0.18, Math.min(L.b - 0.18, L.a + (L.len * i) / n)), 0);
        b(kind, colour, 0.36, h + 0.16, t + 0.14, (h + 0.16) / 2, px, pz);
        b('stone', cap || colour, 0.44, 0.07, t + 0.22, h + 0.2, px, pz);
      }
    }
    if (hard) solidLine(P, L, t);
  }
  function hedge(P, x0, z0, x1, z1, { h = 1.1, t = 0.7, colour = '#5f7f52', seed = 3, solid: hard = true } = {}) {
    const L = lineOf(x0, z0, x1, z1);
    if (L.len < 0.2) return;
    const n = Math.max(1, Math.round(L.len / 0.7));
    const g = new THREE.BoxGeometry(L.len, h, t, n, 2, 1);
    const p = g.attributes.position;
    const key = (i) => `${Math.round(p.getX(i) * 50)}|${Math.round(p.getY(i) * 50)}|${Math.round(p.getZ(i) * 50)}`;
    const moved = new Map();
    const rnd = seededRandom(seed + Math.round(L.a * 13 + L.c * 7));
    for (let i = 0; i < p.count; i++) {
      const k = key(i);
      if (!moved.has(k)) moved.set(k, [(rnd() - 0.5) * 0.12, p.getY(i) > 0 ? (rnd() - 0.4) * 0.16 : 0, (rnd() - 0.5) * 0.1]);
      const [dx, dy, dz] = moved.get(k);
      const end = Math.abs(Math.abs(p.getX(i)) - L.len / 2) < 0.01;
      p.setXYZ(i, p.getX(i) + (end ? 0 : dx), p.getY(i) + dy, p.getZ(i) * (1 - Math.abs(dz)));
    }
    g.computeVertexNormals();
    if (!L.alongX) g.rotateY(Math.PI / 2);
    const [x, z] = L.put((L.a + L.b) / 2, 0);
    put(P, 'leaf', colour, g.translate(x, h / 2, z), null, (y, i) => 0.68 + 0.34 * Math.min(1, y / h) + ((i * 37) % 11) * 0.008);
    if (hard) solidLine(P, L, t * 0.94);
  }

  // Trees: a trunk with its own small collider, and a crown well above the player's head.
  const GREENS = ['#6f9160', '#7b9a64', '#648556', '#84a06a'];
  function blob(P, colour, r, x, y, z, rnd, squash = 0.86) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position;
    const seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = `${Math.round(p.getX(i) * 40)}|${Math.round(p.getY(i) * 40)}|${Math.round(p.getZ(i) * 40)}`;
      if (!seen.has(k)) seen.set(k, 0.86 + rnd() * 0.26);
      const f = seen.get(k);
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * squash, p.getZ(i) * f);
    }
    leafy(g, r, squash, rnd);
    put(P, 'leaf', colour, g, new THREE.Matrix4().makeTranslation(x, y, z), (yy, i) => 0.72 + 0.3 * ((yy / r + 1) / 2) + ((Math.floor(i / 3) * 29) % 7) * (i < p.count ? 0.01 : 0.035));
  }
  // Leaves standing out all over a round crown, so its edge is leaves and not a ball.
  const LEAF = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function leafy(g, r, squash, rnd) {
    const n = Math.round(18 + Math.min(1.2, r) * 26);
    const was = { position: g.attributes.position, normal: g.attributes.normal, uv: g.attributes.uv };
    const from = was.position.count;
    const out = {};
    for (const k of Object.keys(was)) {
      out[k] = new Float32Array((from + n * 3) * was[k].itemSize);
      out[k].set(was[k].array);
    }
    const [o, u, v, t] = LEAF;
    for (let i = 0; i < n; i++) {
      const e = Math.asin(rnd() * 1.75 - 0.8 > 1 ? 1 : Math.max(-0.9, rnd() * 1.8 - 0.85));
      const a = rnd() * Math.PI * 2;
      o.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      u.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(o).normalize();
      v.crossVectors(o, u).addScaledVector(o, 0.5 + rnd() * 0.5).normalize();
      const size = r * (0.2 + rnd() * 0.14);
      [[-0.5, 0], [0.5, 0], [0, 1.25]].forEach(([p, q], c) => {
        t.copy(o).multiplyScalar(r * 0.95).addScaledVector(u, p * size).addScaledVector(v, q * size);
        const j = (from + i * 3 + c) * 3;
        out.position.set([t.x, t.y * squash, t.z], j);
        out.normal.set([o.x, o.y, o.z], j);
      });
    }
    for (const k of Object.keys(was)) g.setAttribute(k, new THREE.BufferAttribute(out[k], was[k].itemSize));
  }
  function tree(P, x, z, { kind = 'round', h = 5.2, seed = 1, colour = '', solid: hard = true } = {}) {
    const rnd = seededRandom(seed * 977 + Math.round(x * 31 + z * 17) + 11);
    for (let i = 0; i < 3; i++) rnd();
    const green = colour || GREENS[Math.floor(rnd() * GREENS.length) % GREENS.length];
    const bark = kind === 'birch' ? '#dcd8cd' : '#6f5a46';
    const r = kind === 'poplar' ? 0.13 : kind === 'apple' ? 0.12 : 0.16;
    const trunkH = kind === 'apple' ? h * 0.42 : kind === 'poplar' ? h * 0.3 : h * 0.5;
    put(P, 'wood', bark, new THREE.CylinderGeometry(r * 0.7, r * 1.15, trunkH, 7).translate(x, trunkH / 2, z), null, (y) => 0.8 + 0.2 * Math.min(1, y / 1.2));
    if (hard) P.solid(x - r, x + r, z - r, z + r);
    const limb = (a, len, up, from) => {
      const tip = [x + Math.cos(a) * len, from + up, z + Math.sin(a) * len];
      bar(P, 'wood', bark, r * 0.36, [x, from, z], tip, null, 5);
      if (kind !== 'bare') return;
      for (const s of [-1, 1]) {
        const b = a + s * (0.5 + rnd() * 0.5);
        const k = 0.45 + rnd() * 0.3;
        const root = [x + (tip[0] - x) * k, from + up * k, z + (tip[2] - z) * k];
        bar(P, 'wood', bark, r * 0.17, root, [root[0] + Math.cos(b) * len * 0.55, root[1] + up * (0.5 + rnd() * 0.4), root[2] + Math.sin(b) * len * 0.55], null, 4);
      }
    };
    const n = kind === 'bare' ? 7 : 3;
    const a0 = rnd() * 6.3;
    for (let i = 0; i < n; i++) limb(a0 + (i * 6.28) / n + rnd() * 0.4, h * (kind === 'bare' ? 0.2 + rnd() * 0.14 : 0.2), h * (kind === 'bare' ? 0.26 + rnd() * 0.2 : 0.2), trunkH * (0.8 + rnd() * 0.18));
    if (kind === 'bare') return;
    if (kind === 'poplar') {
      for (let i = 0; i < 4; i++) blob(P, green, h * (0.15 - i * 0.02), x + (rnd() - 0.5) * 0.2, trunkH + h * (0.08 + i * 0.17), z + (rnd() - 0.5) * 0.2, rnd, 1.5);
      return;
    }
    if (kind === 'pollard') {
      for (let i = 0; i < 4; i++) blob(P, green, h * 0.11, x + Math.cos(a0 + i * 1.57) * h * 0.13, trunkH + h * 0.16, z + Math.sin(a0 + i * 1.57) * h * 0.13, rnd, 0.9);
      return;
    }
    const R = h * (kind === 'apple' ? 0.25 : 0.24);
    const cy = trunkH + R * 0.75;
    blob(P, green, R, x, cy + R * 0.3, z, rnd);
    for (let i = 0; i < 4; i++) {
      const a = a0 + i * 1.57 + rnd() * 0.5;
      blob(P, green, R * (0.62 + rnd() * 0.16), x + Math.cos(a) * R * 0.72, cy + (rnd() - 0.4) * R * 0.5, z + Math.sin(a) * R * 0.72, rnd);
    }
    if (kind === 'apple') {
      for (let i = 0; i < 22; i++) {
        const a = rnd() * 6.3;
        const e = rnd() * 0.9 - 0.55;
        const out = R * (1.28 - Math.abs(e) * 0.3);
        put(P, 'plain', rnd() < 0.7 ? '#b8382c' : '#c9a63a', new THREE.IcosahedronGeometry(0.06, 0).translate(x + Math.cos(a) * out, cy + e * R, z + Math.sin(a) * out));
      }
    }
  }
  function bush(P, x, z, { r = 0.5, colour = '#668a57', seed = 1, solid: hard = true } = {}) {
    const rnd = seededRandom(seed * 331 + Math.round(x * 17 + z * 29) + 7);
    blob(P, colour, r, x, r * 0.72, z, rnd, 0.82);
    blob(P, colour, r * 0.7, x + r * 0.6 * (rnd() - 0.5), r * 0.5, z + r * 0.8 * (rnd() - 0.5), rnd, 0.8);
    if (hard) P.solid(x - r * 0.8, x + r * 0.8, z - r * 0.8, z + r * 0.8);
  }
  function tufts(P, x0, x1, z0, z1, { n = 40, colour = '#6f8f5e', h = 0.16, seed = 1 } = {}) {
    const rnd = seededRandom(seed * 71 + Math.round(x0 * 13 + z0 * 7) + 3);
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * rnd();
      const z = z0 + (z1 - z0) * rnd();
      const k = 0.6 + rnd() * 0.8;
      const g = new THREE.ConeGeometry(0.05 * k, h * k, 3, 1, true).rotateZ((rnd() - 0.5) * 0.6).rotateY(rnd() * 6).translate(x, (h * k) / 2, z);
      put(P, 'grass', colour, g, null, (y) => 0.75 + (y / h) * 0.35);
    }
  }
  function flowers(P, x0, x1, z0, z1, { n = 24, colours = ['#d7607a', '#e8c547', '#f0ece0', '#8f6fb0'], h = 0.28, seed = 1 } = {}) {
    const rnd = seededRandom(seed * 53 + Math.round(x0 * 19 + z0 * 23) + 9);
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * rnd();
      const z = z0 + (z1 - z0) * rnd();
      const k = h * (0.7 + rnd() * 0.6);
      put(P, 'leaf', '#587a4b', new THREE.ConeGeometry(0.05, k, 3, 1, true).translate(x, k / 2, z));
      put(P, 'leaf', colours[Math.floor(rnd() * colours.length) % colours.length], new THREE.IcosahedronGeometry(0.045 + rnd() * 0.02, 0).translate(x, k + 0.02, z));
    }
  }

  // Painted parking spaces side by side, starting at (x, z). yaw: the way the parked cars point
  // (0 is north); the row runs to the right of that. -> the middle of each space.
  function bays(P, { x, z, yaw = 0, n = 4, w = 2.3, l = 4.5, colour = '#e6e6e0' } = {}) {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
    const out = [];
    for (let i = 0; i <= n; i++) put(P, 'plain', colour, new THREE.PlaneGeometry(0.09, l).rotateX(-Math.PI / 2).translate(i * w, 0.012, 0), m);
    put(P, 'plain', colour, new THREE.PlaneGeometry(n * w + 0.09, 0.09).rotateX(-Math.PI / 2).translate((n * w) / 2, 0.012, -l / 2), m);
    for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3((i + 0.5) * w, 0, 0).applyMatrix4(m);
      out.push({ x: p.x, z: p.z, yaw });
    }
    return out;
  }

  // --- Things ------------------------------------------------------------------------------------------
  // Small things take (P, m, x, z, {...}) in the frame m (or null for world coordinates). `y` lifts them
  // onto a table; a thing that stands on the ground has a collider.

  function bin(P, m, x, z, { colour = '#7d8286', h = 0.95 } = {}) {
    rod(P, 'metal', colour, 0.25, h, x, h / 2, z, m, 12, 0.27);
    rod(P, 'metal', '#5b5f63', 0.29, 0.07, x, h + 0.03, z, m, 12);
    solid(P, m, x - 0.26, x + 0.26, z - 0.26, z + 0.26);
  }
  function bollard(P, m, x, z, { colour = '#cfcdc6', h = 0.85 } = {}) {
    rod(P, 'metal', colour, 0.08, h, x, h / 2, z, m, 10, 0.07);
    put(P, 'metal', colour, new THREE.SphereGeometry(0.08, 10, 6).translate(x, h, z), m);
    solid(P, m, x - 0.08, x + 0.08, z - 0.08, z + 0.08);
  }
  function planter(P, m, x, z, { w = 1.2, d = 0.5, h = 0.5, colour = '#a98a66', colours, n = 14 } = {}) {
    box(P, 'wood', colour, w, h, d, x, h / 2, z, m);
    box(P, 'dirt', '#5b4a3a', w - 0.1, 0.04, d - 0.1, x, h + 0.005, z, m);
    const rnd = seededRandom(Math.round(x * 41 + z * 59) + 13);
    const list = colours || ['#d7607a', '#e8c547', '#f0ece0'];
    for (let i = 0; i < n; i++) {
      const px = x + (rnd() - 0.5) * (w - 0.2);
      const pz = z + (rnd() - 0.5) * (d - 0.16);
      const k = 0.14 + rnd() * 0.14;
      put(P, 'leaf', '#5c7f4d', new THREE.ConeGeometry(0.07, k, 4, 1, true).translate(px, h + k / 2, pz), m);
      if (list.length) put(P, 'leaf', list[i % list.length], new THREE.IcosahedronGeometry(0.045, 0).translate(px, h + k + 0.02, pz), m);
    }
    solid(P, m, x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  }
  function crate(P, m, x, z, { w = 0.6, h = 0.34, d = 0.42, y = 0, colour = '#b4946a', fill = null, hard = y === 0 } = {}) {
    const t = 0.02;
    box(P, 'wood', tone(colour, 0.8), w - 0.02, 0.02, d - 0.02, x, y + 0.02, z, m);
    for (const s of [-1, 1]) {
      for (const k of [0.22, 0.72]) {
        box(P, 'wood', colour, w, h * 0.36, t, x, y + h * k, z + (s * d) / 2, m);
        box(P, 'wood', colour, t, h * 0.36, d, x + (s * w) / 2, y + h * k, z, m);
      }
    }
    if (fill) {
      const rnd = seededRandom(Math.round(x * 71 + z * 37 + y * 11) + 3);
      const list = Array.isArray(fill) ? fill : [fill];
      for (let i = 0; i < 12; i++) {
        put(P, 'plain', list[i % list.length], new THREE.IcosahedronGeometry(0.075, 1).translate(x + (((i % 4) + 0.5) / 4 - 0.5) * (w - 0.1), y + h - 0.05 + rnd() * 0.03, z + ((Math.floor(i / 4) + 0.5) / 3 - 0.5) * (d - 0.08)), m);
      }
    }
    if (hard) solid(P, m, x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  }
  function barrel(P, m, x, z, { r = 0.3, h = 0.85, colour = '#8a6a47', y = 0 } = {}) {
    rod(P, 'wood', colour, r * 0.88, h / 2, x, y + h / 4, z, m, 12, r);
    rod(P, 'wood', colour, r, h / 2, x, y + (h * 3) / 4, z, m, 12, r * 0.88);
    for (const k of [0.2, 0.8]) rod(P, 'metal', '#5b5f63', r * 0.97, 0.05, x, y + h * k, z, m, 12);
    if (y === 0) solid(P, m, x - r * 0.95, x + r * 0.95, z - r * 0.95, z + r * 0.95);
  }
  function sack(P, m, x, z, { y = 0, colour = '#c8b692', r = 0.3 } = {}) {
    put(P, 'cloth', colour, new THREE.SphereGeometry(r, 9, 7).scale(1, 0.72, 0.8).translate(x, y + r * 0.66, z), m);
    if (y === 0) solid(P, m, x - r * 0.9, x + r * 0.9, z - r * 0.72, z + r * 0.72);
  }
  function table(P, m, x, z, { w = 1.2, d = 0.7, h = 0.74, colour = '#b08d62', round = false, hard = true } = {}) {
    if (round) {
      rod(P, 'wood', colour, w / 2, 0.04, x, h, z, m, 16);
      rod(P, 'metal', '#4b5054', 0.035, h, x, h / 2, z, m, 8);
      rod(P, 'metal', '#4b5054', 0.22, 0.03, x, 0.02, z, m, 12);
      if (hard) solid(P, m, x - w * 0.42, x + w * 0.42, z - w * 0.42, z + w * 0.42);
      return;
    }
    box(P, 'wood', colour, w, 0.05, d, x, h, z, m);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(P, 'wood', tone(colour, 0.85), 0.06, h, 0.06, x + sx * (w / 2 - 0.06), h / 2, z + sz * (d / 2 - 0.06), m);
    if (hard) solid(P, m, x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  }
  // `turn`: which way somebody sitting on it looks, in the frame m (0 is +Z, as a house front).
  function chair(P, m, x, z, { colour = '#a67f55', turn = 0, hard = true } = {}) {
    const c = (m ? m.clone() : new THREE.Matrix4()).multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z));
    box(P, 'wood', colour, 0.4, 0.04, 0.4, 0, 0.45, 0, c);
    box(P, 'wood', colour, 0.4, 0.4, 0.03, 0, 0.72, -0.19, c);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(P, 'wood', tone(colour, 0.85), 0.035, 0.45, 0.035, sx * 0.17, 0.225, sz * 0.17, c);
    if (hard) solid(P, m, x - 0.2, x + 0.2, z - 0.2, z + 0.2);
  }
  function stool(P, m, x, z, { colour = '#a67f55', h = 0.5 } = {}) {
    rod(P, 'wood', colour, 0.17, 0.04, x, h, z, m, 12);
    for (let i = 0; i < 3; i++) bar(P, 'wood', tone(colour, 0.85), 0.016, [x + Math.cos(i * 2.1) * 0.16, 0, z + Math.sin(i * 2.1) * 0.16], [x + Math.cos(i * 2.1) * 0.09, h, z + Math.sin(i * 2.1) * 0.09], m);
    solid(P, m, x - 0.15, x + 0.15, z - 0.15, z + 0.15);
  }
  // A shop counter along local x, the customer on its +Z side.
  function counter(P, m, x0, x1, z, { d = 0.6, h = 1.0, colour = '#9b7a54', top = '#d9d2c2' } = {}) {
    slab(P, 'wood', colour, x0, x1, 0, h - 0.05, z - d, z, m);
    slab(P, 'stone', top, x0 - 0.04, x1 + 0.04, h - 0.05, h, z - d - 0.04, z + 0.06, m);
    const n = Math.max(1, Math.round((x1 - x0) / 0.9));
    for (let i = 0; i < n; i++) {
      const w = (x1 - x0) / n;
      box(P, 'wood', tone(colour, 0.86), w - 0.16, h * 0.6, 0.02, x0 + w * (i + 0.5), h * 0.46, z + 0.008, m);
    }
    solid(P, m, x0 - 0.04, x1 + 0.04, z - d - 0.04, z + 0.06);
  }
  // Shelves against a wall: local x from x0 to x1, the back at z, the front toward +Z. goods: colours
  // of what stands on them (tins, jars, books), or null for empty ones.
  function shelf(P, m, x0, x1, z, { h = 2, d = 0.32, rows = 4, colour = '#a88a62', goods = null, kind = 'tins', back = true, seed = 1, gap = 0.1 } = {}) {
    const mid = (x0 + x1) / 2;
    const w = x1 - x0;
    if (back) box(P, 'wood', tone(colour, 0.7), w, h, 0.02, mid, h / 2, z + 0.012, m);
    for (const x of [x0 + 0.02, x1 - 0.02]) box(P, 'wood', colour, 0.04, h, d, x, h / 2, z + d / 2, m);
    const rnd = seededRandom(seed * 137 + Math.round(x0 * 11) + 1);
    for (let r = 0; r <= rows; r++) {
      const y = 0.08 + ((h - 0.1) * r) / rows;
      box(P, 'wood', colour, w, 0.03, d, mid, y, z + d / 2, m);
      if (!goods || r === rows) continue;
      let x = x0 + 0.1;
      const space = (h - 0.1) / rows - 0.06;
      while (x < x1 - 0.1) {
        const c = goods[Math.floor(rnd() * goods.length) % goods.length];
        if (kind === 'books') {
          const bw = 0.03 + rnd() * 0.03;
          const bh = space * (0.66 + rnd() * 0.3);
          box(P, 'plain', c, bw, bh, d * 0.62, x + bw / 2, y + 0.015 + bh / 2, z + d * 0.42, m);
          x += bw + 0.004 + (rnd() < 0.08 ? 0.12 : 0);
        } else if (kind === 'boxes') {
          const bw = 0.16 + rnd() * 0.12;
          const bh = space * (0.5 + rnd() * 0.4);
          box(P, 'plain', c, bw, bh, d * 0.7, x + bw / 2, y + 0.015 + bh / 2, z + d * 0.5, m);
          x += bw + gap * 0.6;
        } else {
          const tr = 0.055;
          const th = Math.min(space * 0.75, 0.16);
          put(P, 'plain', c, new THREE.CylinderGeometry(tr, tr, th, 8).translate(x + tr, y + 0.015 + th / 2, z + d * 0.55), m);
          x += tr * 2 + gap * 0.5;
        }
      }
    }
    solid(P, m, x0, x1, z, z + d);
  }
  function cupboard(P, m, x, z, { w = 0.9, h = 1.9, d = 0.45, colour = '#8f9498', doors = 2, kind = 'metal' } = {}) {
    box(P, kind, colour, w, h, d, x, h / 2, z - d / 2, m);
    for (let i = 0; i < doors; i++) {
      const dw = w / doors;
      const dx = x - w / 2 + dw * (i + 0.5);
      box(P, kind, tone(colour, 1.07), dw - 0.04, h - 0.1, 0.02, dx, h / 2, z + 0.008, m);
      box(P, 'metal', '#4b5054', 0.02, 0.12, 0.03, dx + (i % 2 ? -1 : 1) * (dw / 2 - 0.07), h * 0.52, z + 0.03, m);
    }
    solid(P, m, x - w / 2, x + w / 2, z - d, z + 0.02);
  }
  // A notice board on two legs, or (legs: false) on a wall. Put your own pictures on it with P.sign.
  function board(P, m, x, z, { w = 1.8, h = 1.1, y = 1.5, legs = true, colour = '#7b5f42', cork = '#c4a67c', roof = false } = {}) {
    box(P, 'wood', colour, w + 0.14, h + 0.14, 0.06, x, y, z - 0.04, m);
    plane(P, 'cloth', cork, w, h, x, y, z - 0.004, m);
    if (legs) {
      for (const s of [-1, 1]) box(P, 'wood', colour, 0.09, y + h / 2 + 0.1, 0.09, x + s * (w / 2 + 0.06), (y + h / 2 + 0.1) / 2, z - 0.06, m);
      solid(P, m, x - w / 2 - 0.11, x + w / 2 + 0.11, z - 0.11, z);
    }
    if (roof) put(P, 'roof', '#7a6a5e', new THREE.BoxGeometry(w + 0.4, 0.05, 0.42).rotateX(0.25).translate(x, y + h / 2 + 0.2, z - 0.02), m);
  }
  // A bus shelter: back wall, one side, a roof and a bench. The front (+Z) is open.
  function shelter(P, m, { w = 2.6, d = 1.1, h = 2.35, colour = '#8d9498' } = {}) {
    box(P, 'metal', colour, w + 0.2, 0.08, d + 0.35, 0, h, -d / 2 + 0.1, m);
    for (const s of [-1, 1]) {
      box(P, 'metal', colour, 0.07, h, 0.07, (s * w) / 2, h / 2, -d + 0.04, m);
      box(P, 'metal', colour, 0.07, h, 0.07, (s * w) / 2, h / 2, -0.04, m);
    }
    box(P, 'metal', tone(colour, 1.12), w, 0.9, 0.04, 0, 0.55, -d + 0.04, m);
    for (const y of [1.25, 1.75, 2.2]) box(P, 'metal', colour, w, 0.03, 0.03, 0, y, -d + 0.04, m);
    box(P, 'wood', '#b9a27c', w - 0.07, 0.05, 0.36, 0, 0.46, -d + 0.28, m); // post to post, as long as its collider
    solid(P, m, -w / 2 - 0.035, w / 2 + 0.035, -d, -d + 0.46);
    for (const s of [-1, 1]) solid(P, m, (s * w) / 2 - 0.035, (s * w) / 2 + 0.035, -0.08, 0);
  }
  function postbox(P, m, x, z, { colour = '#a63a2c' } = {}) {
    rod(P, 'metal', colour, 0.2, 1.25, x, 0.62, z, m, 14);
    rod(P, 'metal', tone(colour, 0.85), 0.23, 0.08, x, 1.29, z, m, 14);
    put(P, 'metal', colour, new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).translate(x, 1.32, z), m);
    box(P, 'plain', '#16181b', 0.2, 0.035, 0.02, x, 1.08, z + 0.195, m);
    solid(P, m, x - 0.2, x + 0.2, z - 0.2, z + 0.2);
  }
  function drain(P, x, z, { w = 0.5, d = 0.32 } = {}) {
    flat(P, 'metal', '#5a5e61', x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.0125);
    for (let i = 0; i < 5; i++) flat(P, 'plain', '#1d1f21', x - w / 2 + 0.05 + i * ((w - 0.1) / 5), x - w / 2 + 0.05 + i * ((w - 0.1) / 5) + 0.04, z - d / 2 + 0.04, z + d / 2 - 0.04, 0.0135);
  }
  function pallet(P, m, x, z, { y = 0, w = 1.1, d = 0.9, colour = '#b59a74', hard = y === 0 } = {}) {
    for (let i = 0; i < 6; i++) box(P, 'wood', colour, w, 0.02, d / 6 - 0.03, x, y + 0.13, z - d / 2 + (d / 6) * (i + 0.5), m);
    for (const s of [-1, 0, 1]) box(P, 'wood', tone(colour, 0.85), 0.09, 0.11, d, x + s * (w / 2 - 0.06), y + 0.06, z, m);
    if (hard) solid(P, m, x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  }
  // A ladder leaning back against a wall at local z, standing `out` metres from it.
  function ladder(P, m, x, z, { h = 3, out = 0.7, colour = '#b8a17c' } = {}) {
    for (const s of [-0.2, 0.2]) bar(P, 'wood', colour, 0.025, [x + s, 0, z + out], [x + s, h, z + 0.05], m);
    for (let i = 1; i < h / 0.3; i++) {
      const k = (i * 0.3) / h;
      bar(P, 'wood', colour, 0.015, [x - 0.2, h * k, z + out + (0.05 - out) * k], [x + 0.2, h * k, z + out + (0.05 - out) * k], m);
    }
    // From the foot to where it is at head height (it leans back over the top of the collider).
    solid(P, m, x - 0.23, x + 0.23, z + out - (out - 0.05) * Math.min(1, 1.6 / h), z + out + 0.03);
  }

  // --- Words ---------------------------------------------------------------------------------------------

  // Printed words on a plate. lines: a string (fitted on one line, or wrapped with wrap: true) or a list;
  // the first line is the biggest unless even: true.
  function text(lines, { w = 512, h = 128, bg = '#f4f3ee', fg = '#2a2c30', font = FONT, weight = 'bold', border = true, even = false, wrap = false, pad = 0.07, align = 'center', size = 0 } = {}) {
    const [c, g] = makeCanvas(w, h);
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
    } else g.clearRect(0, 0, w, h);
    if (border) {
      g.strokeStyle = fg;
      g.globalAlpha = 0.35;
      g.lineWidth = Math.max(2, h * 0.02);
      g.strokeRect(g.lineWidth * 2, g.lineWidth * 2, w - g.lineWidth * 4, h - g.lineWidth * 4);
      g.globalAlpha = 1;
    }
    let list = (Array.isArray(lines) ? lines : [lines]).map((s) => String(s == null ? '' : s));
    const inner = w * (1 - pad * 2);
    if (wrap) {
      g.font = `${weight} ${size || Math.round(h * 0.16)}px ${font}`;
      list = list.flatMap((s) => (s ? wrapLines(g, s, inner, 12) : ['']));
    }
    const rows = list.length || 1;
    const unit = (h * (1 - pad * 2)) / (even || wrap ? rows : rows + 0.6);
    g.fillStyle = fg;
    g.textAlign = align;
    g.textBaseline = 'middle';
    let y = h * pad;
    list.forEach((s, i) => {
      const rh = !even && !wrap && i === 0 && rows > 1 ? unit * 1.6 : unit;
      if (s) {
        if (font === FONT) fitFont(g, s, Math.min(size || 999, Math.floor(rh * 0.74)), inner, weight);
        else {
          let px = Math.min(size || 999, Math.floor(rh * 0.74));
          for (; px > 8; px -= 2) {
            g.font = `${weight} ${px}px ${font}`;
            const q = g.measureText(s);
            if (!q || !(q.width > inner)) break;
          }
        }
        g.fillText(s, align === 'center' ? w / 2 : w * pad, y + rh / 2);
      }
      y += rh;
    });
    return toTexture(c);
  }
  // Handwriting: slightly uneven, on paper, a wall (bg: null) or a card.
  const HAND = "'Bradley Hand', 'Segoe Print', 'Chalkboard SE', 'Comic Sans MS', cursive";
  function hand(lines, { w = 512, h = 256, bg = '#f3ecd8', fg = '#2b3a55', size = 34, pad = 0.08, seed = 1, lineHeight = 1.3, tape = false } = {}) {
    const [c, g] = makeCanvas(w, h);
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
    } else g.clearRect(0, 0, w, h);
    if (tape) {
      g.fillStyle = 'rgba(214,200,150,0.75)';
      g.fillRect(w * 0.4, 0, w * 0.2, h * 0.07);
    }
    const rnd = seededRandom(seed * 91 + 5);
    g.fillStyle = fg;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = `${size}px ${HAND}`;
    const list = (Array.isArray(lines) ? lines : [lines]).flatMap((s) => (s ? wrapLines(g, String(s), w * (1 - pad * 2), 12) : ['']));
    let y = h * pad + size;
    for (const s of list) {
      g.save();
      g.translate(w * pad + (rnd() - 0.5) * 6, y + (rnd() - 0.5) * 3);
      g.rotate((rnd() - 0.5) * 0.02);
      g.fillText(s, 0, 0);
      g.restore();
      y += size * lineHeight;
    }
    return toTexture(c);
  }

  return {
    kit, WHITE, OLD_WALLS, OLD_TRIMS, OLD_DOORS, OLD_ROOFS, HAND,
    put, box, slab, plane, flat, rod, bar, solid, walk, footprint, tone,
    holedWall, windowIn, house, storeys, roof: roofOn, chimney: chimneyOn, room, awning, signBoard, wallLamp,
    fence, wall: wallRun, hedge, tree, bush, blob, tufts, flowers, bays,
    bin, bollard, planter, crate, barrel, sack, table, chair, stool, counter, shelf, cupboard, board, shelter, postbox, drain, pallet, ladder,
    text, hand,
    // How bright rooms, lamps and lit windows are: 0 by day, 1 at night.
    setNight(k) {
      lit.emissive.setScalar(0).lerp(tmpColor.set('#8a8172'), 0.32 + 0.4 * k);
      glow.emissive.setScalar(0).lerp(tmpColor.set('#ffe7b0'), 0.25 + 0.6 * k);
    },
  };
}
