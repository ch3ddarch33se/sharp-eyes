import * as THREE from 'three';
import { DOOR, FONT, makeCanvas, toTexture, fitFont, wrapLines, seededRandom } from '../props/cityKit.js';
import { ROWS_TEXT as T_ } from '../../data/town/newRows.js';
import { createLoopStreet, LOOP } from '../../game/loopStreet.js';

// New Rows: the model estate, what the whole city will be one day. Two streets closed to cars, one
// grey house repeated, the same lawn, the same young tree, the same bench, a lamp every 6.5 m.
// Doors 1 to 14 on both streets. After dark, alone, the first row does not end (../../game/loopStreet.js).
//
//   z  -153.3  backs of row A (to Upper Road)
//      -147.8  row A fronts, facing south; lawn
//      -146.4..-142.4  FIRST ROW (middle -144.4)
//      -141.0  row B fronts, facing north; row C backs against row B's
//      -130.0  row C fronts, facing south; lawn
//      -128.6..-124.6  SECOND ROW (middle -126.6)
//      -123.2  row D fronts, facing north; -117.7 their backs, a strip of grass to Back Road
//   x: seven houses a row, centres -92 + 6.5 k; the ends are beds, a green (west), the site
//      office and the show house (east).

const P6 = LOOP.period; // 6.5: one house, one lamp, one tree
const HW = 6.5;
const HD = 5.5;
const hx = (k) => -92 + P6 * k;
const ROWS = [
  { id: 'A', street: 1, front: -147.8, rotY: 0, odd: true },
  { id: 'B', street: 1, front: -141.0, rotY: Math.PI, odd: false },
  { id: 'C', street: 2, front: -130.0, rotY: 0, odd: true },
  { id: 'D', street: 2, front: -123.2, rotY: Math.PI, odd: false },
];
const STREET_Z = { 1: -144.4, 2: -126.6 };
const LAWN = 1.4;
const X0 = -103.5;
const X1 = -38.5;
const RUN0 = hx(0) - HW / 2; // -95.25: where the houses begin
const RUN1 = hx(6) + HW / 2; // -49.75

const GREY = '#9c9fa1';
const TRIM = '#c7c9ca';
const ROOF = '#5b5f63';
const DOOR_C = '#5d6468';
const GRASS = ['#7d9a69', '#86a372'];
const HOUSE = {
  w: HW, d: HD, floors: 2, floorH: 3, wall: GREY, kind: 'plaster', trim: TRIM, plinth: '#7f8285', cols: 2, win: [1.2, 1.4],
  curtain: '#e4e2dc', bars: 1, roof: 'gable', roofColour: ROOF, rise: 2.0, chimney: 1, band: '#b2b4b5', back: false,
};

export function buildNewRows(kit, { io, rng = Math.random, tools: T }) {
  const P = kit.part('newRows');
  const spots = [];
  const groups = [];
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // --- One picture for every number, label and plate (one draw call) -------------------------
  const atlas = makeAtlas();
  kit.mat('rows:atlas', '#ffffff', { map: kit.keepTex(atlas.tex) });
  // A plate from the atlas, w x h metres, its middle at (x, y, z) in the frame m, facing local +Z.
  function plate(name, w, h, x, y, z, m, turn = 0) {
    const r = atlas.rects[name];
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (r.x + uv.getX(i) * r.w) / atlas.W, 1 - (r.y + (1 - uv.getY(i)) * r.h) / atlas.H);
    if (turn) g.rotateY(turn);
    g.translate(x, y, z);
    if (m) g.applyMatrix4(m);
    return P.push('rows:atlas', g);
  }

  // --- The houses -------------------------------------------------------------------------------
  const doors = []; // { street, n, row, pos, x, z }
  const litSlots = { north: [], south: [] }; // matrices of windows that can be lit
  for (const row of ROWS) {
    for (let k = 0; k < 7; k++) {
      const m = kit.frame(hx(k), row.front, row.rotY);
      const got = T.house(P, m, { ...HOUSE, door: { col: 0, id: 'newRows:door' } });
      const dx = got.doorX;
      const n = row.odd ? 1 + 2 * k : 2 + 2 * k;
      // Our own door leaf: knocking here is New Rows' own business, not the city's door stories.
      T.box(P, 'wood', DOOR_C, DOOR.w - 0.02, DOOR.h, 0.05, dx, DOOR.sill + DOOR.h / 2, -0.07, m);
      for (const y of [0.55, 1.15, 1.75]) T.box(P, 'wood', '#565c60', DOOR.w - 0.24, 0.02, 0.02, dx, DOOR.sill + y, -0.04, m);
      T.box(P, 'metal', '#c9c3b2', 0.05, 0.05, 0.06, dx + 0.38, 1.05, -0.02, m);
      T.box(P, 'plain', '#2b2e31', 0.3, 0.04, 0.02, dx, 0.95, -0.04, m);
      plate(`n${n}`, 0.26, 0.13, dx + 0.82, 1.75, 0.012, m);
      T.wallLamp(P, m, { x: dx - 0.8, y: 2.45, colour: '#3c4043' });
      // The same two milk bottles on every step, a downpipe between every two houses.
      for (const bx of [0.28, 0.4]) {
        T.rod(P, 'plain', '#f3f2ec', 0.035, 0.2, dx + bx, DOOR.sill + 0.1, 0.22, m, 6);
        T.rod(P, 'metal', '#c9a33c', 0.024, 0.02, dx + bx, DOOR.sill + 0.21, 0.22, m, 6);
      }
      T.solid(P, m, dx + 0.24, dx + 0.44, 0.18, 0.26);
      T.rod(P, 'metal', '#4c5053', 0.045, 6.3, HW / 2 - 0.08, 3.15, 0.07, m, 6);
      const at = kit.worldOf(m, dx, 1.3, 0.55);
      doors.push({ street: row.street, n, row: row.id, pos: at });
      // Windows that may be lit in the evening: ground floor right, both upstairs.
      const slot = (x, y) => new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(x, y, -0.115));
      if (row.street === 1) litSlots.north.push(slot(HW / 4, 1.62), slot(-HW / 4, 4.62), slot(HW / 4, 4.62));
      else litSlots.south.push(slot(-HW / 4, 4.62));
      // The garden: the same lawn, mown in stripes, a path to the door, edging.
      const z0 = row.front;
      const s = row.rotY ? -1 : 1; // +1: the lawn lies south of the front
      const z1 = z0 + s * LAWN;
      const xa = hx(k) - HW / 2;
      for (let i = 0; i < 10; i++) {
        const a = xa + (HW * i) / 10;
        T.flat(P, 'grass', GRASS[i % 2], a, a + HW / 10, Math.min(z0, z1), Math.max(z0, z1), 0.006);
      }
      const doorWX = kit.worldOf(m, dx, 0, 0).x;
      P.paving(doorWX - 0.55, doorWX + 0.55, Math.min(z0, z1), Math.max(z0, z1), 0.009);
      T.box(P, 'stone', '#b8b9b7', HW, 0.07, 0.1, hx(k), 0.035, z1 - s * 0.05);
      // The same young tree, the same singing stone, the same bench.
      const tx = hx(k) + (s > 0 ? 1.2 : -2.6);
      youngTree(tx, (z0 + z1) / 2);
      if (s > 0) speakerStone(hx(k) + 2.4, (z0 + z1) / 2 + 0.1);
      else P.bench(hx(k) - 0.7, z0 - 0.62, Math.PI);
    }
  }
  // These doors are New Rows' own (see the knock below), not the city's: take them off its list.
  for (let i = kit.doors.length - 1; i >= 0; i--) if (kit.doors[i].id === 'newRows:door') kit.doors.splice(i, 1);

  // --- The streets: paving, the same lamp every 6.5 m, bollards at the ends --------------------
  const lampPos = [];
  for (const street of [1, 2]) {
    const zc = STREET_Z[street];
    P.paving(X0, X1, zc - 2, zc + 2);
    for (let j = 0; j <= 7; j++) lamp(RUN0 + P6 * j, zc - 2.25, street);
    for (const x of [X0 + 0.9, X1 - 0.9]) for (const dz of [-1.6, -0.8, 0.8, 1.6]) T.bollard(P, null, x, zc + dz, { colour: '#b9bbbd', h: 0.8 });
    // The lawn strips at the ends of the rows run on to the beds.
    for (const [a, b] of [[X0, RUN0], [RUN1, X1]]) {
      for (const [p, q] of street === 1 ? [[-147.8, -146.4], [-142.4, -141.0]] : [[-130, -128.6], [-124.6, -123.2]]) T.flat(P, 'grass', GRASS[0], a, b, p, q, 0.006);
    }
    P.walk(X0 - 1, X1 + 1, street === 1 ? -147.8 : -130, street === 1 ? -141.0 : -123.2);
  }

  // --- The beds at the ends of the rows, with the estate's name ---------------------------------
  bed(X0, RUN0, -153.3, -147.8, { name: 'FIRST ROW', nameZ: -147.8, face: 0, west: true });
  bed(RUN1, X1, -153.3, -147.8, { name: 'FIRST ROW', nameZ: -147.8, face: 0, east: true });
  bed(X0, RUN0, -123.2, -117.7, { name: 'SECOND ROW', nameZ: -123.2, face: Math.PI, west: true });
  bed(RUN1, X1, -123.2, -117.7, { name: 'SECOND ROW', nameZ: -123.2, face: Math.PI, east: true });
  bed(-43.25, X1, -141, -130, { east: true });

  // --- The green at the west end, between the two rows ------------------------------------------
  for (let i = 0; i < 8; i++) T.flat(P, 'grass', GRASS[i % 2], X0 + (i * (RUN0 - X0)) / 8, X0 + ((i + 1) * (RUN0 - X0)) / 8, -141, -130, 0.006);
  P.paving(-101.6, -100.4, -141, -130, 0.009);
  P.walk(X0 - 1, RUN0, -141, -130);
  youngTree(-97.5, -138.5);
  youngTree(-97.5, -132.5);
  speakerStone(-98.6, -135.5);
  // The residents' board, facing the path.
  const bm = kit.frame(-102.6, -135.5, Math.PI / 2);
  T.board(P, bm, 0, 0, { w: 1.3, h: 1.0, y: 1.45, colour: '#5d6164', cork: '#d9d6cc' });
  plate('notices', 1.16, 0.88, 0, 1.45, 0.012, bm);

  // --- The back strip, along Back Road ----------------------------------------------------------
  T.flat(P, 'grass', GRASS[0], X0, X1, -117.7, -114.5, 0.005);
  P.walk(X0 - 1, X1 + 1, -117.7, -113.5);

  // --- The site office, at the east end of the first row -----------------------------------------
  const om = kit.frame(hx(7), -141.0, Math.PI); // front to the north
  T.box(P, 'metal', '#c9cbc7', HW, 2.7, 2.6, 0, 1.55, -1.3, om);
  T.box(P, 'metal', '#8a8e90', HW + 0.1, 0.12, 2.7, 0, 2.95, -1.3, om);
  T.box(P, 'metal', '#6d7174', HW - 0.2, 0.2, 2.4, 0, 0.1, -1.3, om);
  for (const x of [-2.3, 1.6]) {
    P.plane('t:glass', 1.4, 0.9, x, 1.75, 0.005, om);
    T.box(P, 'metal', '#7d8184', 1.5, 0.06, 0.06, x, 1.27, 0.03, om);
  }
  T.box(P, 'wood', '#8f9497', 0.9, 2.0, 0.04, 2.75, 1.2, 0.02, om);
  P.plane('t:glass', 0.5, 0.5, 2.75, 1.75, 0.045, om);
  plate('office', 1.1, 0.28, -2.3, 2.5, 0.01, om);
  plate('lightsOut', 1.1, 0.28, 1.6, 2.5, 0.01, om);
  const posterTex = posterTexture();
  const pp = kit.worldOf(om, -0.35, 1.65, 0.015);
  P.sign(posterTex, 1.6, 2.1, pp.x, pp.y, pp.z, Math.PI);
  T.solid(P, om, -HW / 2, HW / 2, -2.6, 0.06);
  T.footprint(P, om, -HW / 2, HW / 2, 0, -2.6);
  // Behind it, up to the show house: a block of hedge.
  T.hedge(P, RUN1 + 0.1, -136.95, -43.35, -136.95, { h: 1.3, t: 2.6, colour: '#5f7f52' });

  // --- The show house: the same house, open, everything labelled --------------------------------
  const sm = kit.frame(hx(7), -130.0, 0);
  T.room(P, sm, {
    w: HW, d: HD, h: 3, t: 0.2, doorX: -HW / 4, doorW: 1.1, doorH: 2.2, windows: [{ x: HW / 4, w: 1.2, y: 1.62, h: 1.4 }],
    wall: GREY, inside: '#ecebe6', floor: '#b8b2a6', floorKind: 'wood', ceiling: '#f1f0ec', trim: TRIM, plinth: '#7f8285', roof: 'none',
  });
  T.storeys(P, sm, { ...HOUSE, y0: 3, floors: 1, door: null });
  const showSpots = furnish(sm);
  // The board on the lawn in front.
  const sb = kit.frame(hx(7) + 1.4, -129.15, 0);
  for (const s of [-0.62, 0.62]) T.box(P, 'wood', '#3f4447', 0.06, 1.3, 0.06, s, 0.65, -0.03, sb);
  T.box(P, 'wood', '#3f4447', 1.3, 0.66, 0.04, 0, 1.05, -0.03, sb);
  plate('showSign', 1.2, 0.6, 0, 1.05, -0.005, sb);
  T.solid(P, sb, -0.66, 0.66, -0.07, 0.01);
  for (let i = 0; i < 10; i++) {
    const a = hx(7) - HW / 2 + (HW * i) / 10;
    T.flat(P, 'grass', GRASS[i % 2], a, a + HW / 10, -130, -128.6, 0.006);
  }

  // --- Things that move or light up (each one draw call) -----------------------------------------
  const lit = litWindows(litSlots);
  const lamps = lampLights(lampPos);
  const ends = endPlanes();
  const mark = chalkMark();
  groups.push(lit.mesh, lamps.heads, lamps.pools, ends.group, mark.mesh);

  // --- Spots ------------------------------------------------------------------------------------
  const st = { knocks: 0, lastStreet: 0, lastN: 0, odd: Math.floor(rng() * doors.length), oddDone: false, day: 1, lit: -1, markDay: 0, marked: false, birds: 0, lines: {} };
  const turn = (key, list) => {
    const i = st.lines[key] || 0;
    st.lines[key] = i + 1;
    return list[i % list.length];
  };
  // Lines that start with an empty one: the first time the read says enough.
  const after = (key, list) => {
    const s = turn(key, list);
    if (s) io.say?.(s, '');
  };
  doors.forEach((d, i) => {
    const jid = `job:parcel:${d.street}:${d.n}`;
    spots.push({
      id: `newRows:door:${d.street}:${d.n}`,
      pos: d.pos,
      radius: 2.2,
      minDot: 0.8,
      label: () => io.jobAt?.(jid) || T_.knock.label,
      use() {
        if (io.jobAt?.(jid)) {
          io.doJob?.(jid);
          return;
        }
        io.sound?.knock?.();
        if (i === st.odd && !st.oddDone) {
          st.oddDone = true;
          io.say(T_.knock.odd, T_.knock.oddWho);
          return;
        }
        const who = st.lastN === d.n && st.lastStreet && st.lastStreet !== d.street ? T_.knock.otherStreet : T_.knock.who[Math.min(st.knocks, T_.knock.who.length - 1)];
        st.knocks += 1;
        st.lastN = d.n;
        st.lastStreet = d.street;
        io.say(T_.knock.line, who);
      },
    });
  });
  spots.push({
    id: 'newRows:count',
    pos: v3(-72.5, 3.2, -144.4),
    radius: 4,
    minDot: 0.5,
    label: () => io.jobAt?.('job:count') || '',
    use: () => io.doJob?.('job:count'),
  });
  const speak = (id, x, z) =>
    spots.push({ id, pos: v3(x, 0.3, z), radius: 2.2, minDot: 0.8, label: T_.speaker.label, use: () => io.say(turn('speaker', T_.speaker.lines), '') });
  speak('newRows:speaker', hx(3) + 2.4, -147.0);
  speak('newRows:speakerGreen', -98.6, -135.5);
  spots.push({
    id: 'newRows:board',
    pos: kit.worldOf(bm, 0, 1.45, 0),
    radius: 2.4,
    minDot: 0.75,
    label: T_.board.label,
    use() {
      io.read({ kind: 'paper', title: T_.board.title, lines: T_.board.lines.slice(), onClose: () => after('board', T_.board.after) });
    },
  });
  spots.push({
    id: 'newRows:poster',
    pos: pp.clone(),
    radius: 2.6,
    minDot: 0.75,
    label: T_.poster.label,
    use() {
      io.read({ kind: 'poster', title: T_.poster.title, lines: T_.poster.lines.slice(), onClose: () => after('poster', T_.poster.after) });
    },
  });
  spots.push({
    id: 'newRows:officeDoor',
    pos: kit.worldOf(om, 2.75, 1.4, 0.1),
    radius: 2.2,
    minDot: 0.8,
    label: T_.officeDoor.label,
    use() {
      io.sound?.rattle?.();
      io.say(turn('office', T_.officeDoor.lines), '');
    },
  });
  for (const s of showSpots) spots.push(s);
  // A mark of your own on the first row: wherever you are, on the wall you face.
  const markPos = v3(-72.5, 1.35, -147.8);
  spots.push({
    id: 'newRows:mark',
    pos: markPos,
    radius: 4.2,
    minDot: 0.6,
    label: () => (io.bag?.has?.('chalk') && !st.marked ? T_.mark.label : ''),
    use() {
      if (!io.bag?.has?.('chalk') || st.marked) return;
      st.marked = true;
      st.markDay = st.day;
      mark.put(markPos.x, markPos.z);
      loop.mark();
      io.sound?.rustle?.();
      io.say(turn('mark', T_.mark.lines), '');
    },
  });

  // --- The endless street ------------------------------------------------------------------------
  const loop = createLoopStreet({ cx: hx(3), zc: STREET_Z[1], x0: X0 - 1, x1: X1 + 1 });
  let lastR = null;

  function pickLit(day) {
    const r = seededRandom(day * 7919 + 17);
    const n = 5 + Math.floor(r() * 9);
    const order = litSlots.north.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    lit.set(order.slice(0, n));
    return n;
  }
  let litN = pickLit(1);

  function update(dt, player, now = {}) {
    const minutes = Number.isFinite(now.minutes) ? now.minutes : io.minutes?.() || 600;
    const day = now.day || st.day;
    if (day !== st.day) {
      st.day = day;
      litN = pickLit(day);
    }
    const px = player.x;
    const pz = player.z;
    const away = px < X0 - 60 || px > X1 + 60 || pz < -153.5 - 60 || pz > -114.5 + 60;
    const m = ((minutes % 1440) + 1440) % 1440;
    // Lit windows: from dusk until lights out at half past nine.
    const on = m >= 18 * 60 + 30 && m < 21 * 60 + 30;
    const n = on ? litN : 0;
    if (n !== st.lit) {
      st.lit = n;
      lit.mesh.count = on ? litSlots.south.length + litN : 0;
      lit.mesh.visible = on;
      io.flag?.('rows:lit', n);
    }
    if (away) return;
    // The loop: only on the first row.
    let alone = true;
    const list = io.people?.();
    if (Array.isArray(list)) {
      for (const q of list) {
        const qx = q.x ?? q.position?.x;
        const qz = q.z ?? q.position?.z;
        if (Number.isFinite(qx) && Math.hypot(qx - px, qz - pz) < LOOP.near) alone = false;
      }
    }
    const riding = !!(player.riding || io.player?.riding);
    const r = loop.update(dt, { x: px, z: pz, minutes, alone, riding });
    lastR = r;
    if (r.shift) io.shift?.(r.shift, 0);
    if (r.clue) io.clue?.('same.rows');
    if (r.wait) io.wait?.({ text: '', minutes: Math.max(0, Math.min(r.wait, 1528 - minutes)) });
    ends.update(dt, px, r.closed);
    const night = m >= 19 * 60 + 15 || m < 6 * 60 + 45;
    lamps.set(night, px, r.dark, r.dir);
    // The mark: on the wall the player faces, at the height of a hand.
    const onFirst = Math.abs(pz - STREET_Z[1]) < 3.4 && px > X0 && px < X1;
    if (onFirst && !st.marked) {
      markPos.x = Math.max(RUN0 + 0.4, Math.min(RUN1 - 0.4, px));
      markPos.z = Math.cos(player.yaw || 0) > 0 ? -147.8 + 0.02 : -141.0 - 0.02;
    }
    // Birdsong from the stones, day and night alike, anywhere in the estate.
    st.birds -= dt;
    if (st.birds <= 0 && px > X0 - 2 && px < X1 + 2 && pz > -154 && pz < -114) {
      st.birds = 0.25;
      io.sound?.birds?.(0.45);
    }
  }

  function reset({ day = 1, fresh = true } = {}) {
    if (day !== st.day) {
      st.day = day;
      litN = pickLit(day);
    }
    st.lit = -1;
    if (fresh || st.markDay !== day) {
      if (st.marked && st.markDay !== day) {
        st.marked = false;
        mark.hide();
      }
      loop.morning();
      ends.reset();
    }
  }

  P.finish();
  const paths = {
    nodes: {
      newRowsN0: { x: X0 - 0.4, z: STREET_Z[1] }, newRowsN1: { x: -101, z: STREET_Z[1] }, newRowsN2: { x: hx(3), z: STREET_Z[1] }, newRowsN3: { x: X1 + 0.4, z: STREET_Z[1] },
      newRowsS0: { x: X0 - 0.4, z: STREET_Z[2] }, newRowsS1: { x: -101, z: STREET_Z[2] }, newRowsS2: { x: hx(3), z: STREET_Z[2] }, newRowsS3: { x: X1 + 0.4, z: STREET_Z[2] },
    },
    edges: [['newRowsN0', 'newRowsN1'], ['newRowsN1', 'newRowsN2'], ['newRowsN2', 'newRowsN3'], ['newRowsS0', 'newRowsS1'], ['newRowsS1', 'newRowsS2'], ['newRowsS2', 'newRowsS3'], ['newRowsN1', 'newRowsS1']],
    joins: ['newRowsN0', 'newRowsN3', 'newRowsS0', 'newRowsS3'],
  };
  return {
    parts: [P],
    groups,
    spots,
    paths,
    anchors: Object.fromEntries([
      ...doors.map((d) => [`newRows:door:${d.street}:${d.n}`, d.pos.clone()]),
      ['newRows:firstRow', v3(hx(3), 0, STREET_Z[1])],
      ['newRows:secondRow', v3(hx(3), 0, STREET_Z[2])],
      ['newRows:showHouse', kit.worldOf(sm, 0, 0, -2.5)],
      ['newRows:office', kit.worldOf(om, 0, 0, 1)],
    ]),
    update,
    reset,
    loop,
    // While true, the player's own footsteps come back half a second late (sound.footstep({ echo: true })).
    get echo() {
      return !!(lastR && lastR.echo);
    },
  };

  // ==============================================================================================

  function youngTree(x, z) {
    T.rod(P, 'wood', '#7a6a58', 0.045, 2.2, x, 1.1, z, null, 6, 0.035);
    T.box(P, 'wood', '#b49a74', 0.04, 1.5, 0.04, x + 0.09, 0.75, z, null);
    T.box(P, 'wood', '#3d4245', 0.13, 0.04, 0.06, x + 0.045, 1.2, z, null);
    T.put(P, 'leaf', '#7a9866', new THREE.IcosahedronGeometry(0.72, 1).scale(1, 1.22, 1).translate(x, 2.75, z), null, (y) => 0.8 + 0.25 * Math.min(1, Math.max(0, (y - 2.0) / 1.6)));
    P.solid(x - 0.06, x + 0.12, z - 0.06, z + 0.06);
  }
  function speakerStone(x, z) {
    T.put(P, 'stone', '#8d9092', new THREE.DodecahedronGeometry(0.3, 0).scale(1.2, 0.62, 0.95).translate(x, 0.16, z));
    P.solid(x - 0.34, x + 0.34, z - 0.27, z + 0.27);
  }
  function lamp(x, z, street) {
    T.rod(P, 'metal', '#55595d', 0.05, 4.3, x, 2.15, z, null, 8, 0.07);
    T.rod(P, 'metal', '#55595d', 0.26, 0.1, x, 4.36, z, null, 12, 0.2);
    T.rod(P, 'metal', '#6c7074', 0.11, 0.3, x, 0.15, z, null, 8);
    P.solid(x - 0.11, x + 0.11, z - 0.11, z + 0.11);
    lampPos.push({ x, z, street });
  }
  function bed(x0, x1, z0, z1, { name = '', nameZ = 0, face = 0, west = false, east = false } = {}) {
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    T.box(P, 'stone', '#b4b6b4', w, 0.45, d, cx, 0.225, cz);
    T.box(P, 'stone', '#c9cac7', w + 0.04, 0.05, d + 0.04, cx, 0.47, cz);
    T.flat(P, 'dirt', '#5c5248', x0 + 0.15, x1 - 0.15, z0 + 0.15, z1 - 0.15, 0.5);
    const along = w >= d;
    if (along) T.hedge(P, x0 + 0.5, cz, x1 - 0.5, cz, { h: 1.25, t: d - 0.9, solid: false, colour: '#5d7d50' });
    else T.hedge(P, cx, z0 + 0.5, cx, z1 - 0.5, { h: 1.25, t: w - 0.9, solid: false, colour: '#5d7d50' });
    P.solid(x0, x1, z0, z1);
    P.footprint(x0, x1, z0, z1);
    if (name) {
      const m = kit.frame(west ? x0 + 2.2 : x1 - 2.2, nameZ, face);
      plate(name === 'FIRST ROW' ? 'row1' : 'row2', 1.5, 0.375, 0, 0.27, 0.012, m);
    }
    // The estate's name, on a stone at the corner facing the avenue.
    const sx = west ? x0 + 0.2 : x1 - 0.2;
    const m = kit.frame(sx, cz, west ? -Math.PI / 2 : Math.PI / 2);
    T.box(P, 'stone', '#4f5356', 2.4, 0.9, 0.25, 0, 0.95, -0.125, m);
    plate('estate', 2.2, 0.55, 0, 0.98, 0.006, m);
  }

  // The show house's one room. Returns its spots.
  function furnish(m) {
    const L = (name, w, x, y, z, turnY = 0) => plate(name, w, w / 2, x, y, z, m, turnY);
    // Rug, table, three chairs, a cup.
    const rug = new THREE.PlaneGeometry(2.4, 1.8).rotateX(-Math.PI / 2).translate(0.9, 0.016, -3.2);
    T.put(P, 'cloth', '#aaa59b', rug, m);
    T.table(P, m, 0.9, -3.2, { w: 1.2, d: 0.7, colour: '#b6a07c' });
    T.chair(P, m, 0.5, -2.55, { colour: '#b6a07c', turn: Math.PI });
    T.chair(P, m, 1.3, -2.55, { colour: '#b6a07c', turn: Math.PI });
    T.chair(P, m, 0.9, -3.85, { colour: '#b6a07c', turn: 0 });
    T.rod(P, 'plain', '#f1efe8', 0.045, 0.09, 0.6, 0.79, -3.3, m, 10);
    // The visitors' book, open.
    T.box(P, 'plain', '#f4f1e6', 0.34, 0.02, 0.24, 1.2, 0.78, -3.2, m);
    // The sofa against the west wall, a lamp beside it.
    T.box(P, 'cloth', '#878b90', 0.85, 0.42, 2.0, -2.55, 0.21, -3.0, m);
    T.box(P, 'cloth', '#7c8085', 0.2, 0.5, 2.0, -2.88, 0.66, -3.0, m);
    for (const s of [-1, 1]) T.box(P, 'cloth', '#7c8085', 0.85, 0.28, 0.18, -2.55, 0.56, -3.0 + s * 0.91, m);
    T.solid(P, m, -2.98, -2.12, -4.0, -2.0);
    T.rod(P, 'metal', '#3d4245', 0.02, 1.5, -2.7, 0.75, -1.5, m, 6);
    T.rod(P, 'cloth', '#efe7d4', 0.22, 0.32, -2.7, 1.62, -1.5, m, 12, 0.16);
    T.rod(P, 'metal', '#3d4245', 0.16, 0.03, -2.7, 0.015, -1.5, m, 10);
    T.solid(P, m, -2.9, -2.5, -1.7, -1.3);
    // Books on a shelf on the back wall, a plant, a clock, the picture.
    T.shelf(P, m, -1.9, -0.4, -5.3, { h: 1.7, d: 0.3, rows: 3, colour: '#b6a07c', goods: ['#6d7a86', '#8a8e93', '#a4a8ab', '#5d6670'], kind: 'books', seed: 4 });
    T.rod(P, 'plain', '#cfcac0', 0.2, 0.42, 2.6, 0.21, -4.85, m, 10, 0.16);
    T.put(P, 'leaf', '#6f8f5e', new THREE.IcosahedronGeometry(0.34, 1).scale(1, 1.3, 1).translate(2.6, 0.82, -4.85), m);
    T.solid(P, m, 2.3, 2.9, -5.15, -4.55);
    T.rod(P, 'plain', '#f6f5f0', 0.24, 0.04, 0, 0, 0, new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0.4, 2.2, -5.28)), 20);
    T.box(P, 'wood', '#3d3a36', 1.1, 0.8, 0.04, 1.75, 1.75, -5.28, m);
    plate('family', 0.96, 0.66, 1.75, 1.75, -5.255, m);
    // Labels on everything.
    L('TABLE.', 0.2, 0.9, 0.66, -2.84);
    L('CHAIR.', 0.16, 0.5, 0.62, -2.33);
    L('CHAIR.', 0.16, 1.3, 0.62, -2.33);
    L('CHAIR.', 0.16, 0.9, 0.62, -4.065, Math.PI);
    L('CUP.', 0.12, 0.6, 0.79, -3.24);
    L('SOFA.', 0.22, -2.77, 0.7, -3.0, Math.PI / 2);
    L('LAMP.', 0.16, -2.7, 1.05, -1.47);
    L('BOOKS.', 0.2, -1.15, 1.76, -4.99);
    L('PLANT.', 0.16, 2.6, 0.3, -4.63);
    L('CLOCK.', 0.18, 0.4, 1.86, -5.27);
    L('FAMILY.', 0.24, 1.75, 1.22, -5.27);
    L('RUG.', 0.16, 1.9, 0.07, -2.32);
    L('WINDOW.', 0.24, HW / 4, 0.78, -0.21, Math.PI);
    L('HOME.', 0.3, -HW / 4, 2.45, -0.21, Math.PI);
    L('WALL.', 0.2, 3.04, 1.5, -2.5, -Math.PI / 2);
    L('DOOR.', 0.2, -HW / 4 - 0.95, 1.5, -0.21, Math.PI);
    const w = (x, y, z) => kit.worldOf(m, x, y, z);
    const look = (key, o) => () => {
      io.read({ kind: 'look', title: o.title, lines: o.lines.slice(), onClose: () => after(key, o.after) });
    };
    return [
      { id: 'newRows:family', pos: w(1.75, 1.75, -5.25), radius: 2.4, minDot: 0.8, label: T_.show.family.label, use: look('family', T_.show.family) },
      { id: 'newRows:book', pos: w(1.2, 0.8, -3.2), radius: 1.9, minDot: 0.8, label: T_.show.book.label, use: () => io.read({ kind: 'paper', title: T_.show.book.title, lines: T_.show.book.lines.slice(), onClose: () => after('book', T_.show.book.after) }) },
      { id: 'newRows:clock', pos: w(0.4, 2.2, -5.25), radius: 2.6, minDot: 0.85, label: T_.show.clock.label, use: () => io.say(turn('clock', T_.show.clock.lines), '') },
      { id: 'newRows:view', pos: w(HW / 4, 1.62, -0.1), radius: 2.0, minDot: 0.85, label: T_.show.view.label, use: () => io.say(turn('view', T_.show.view.lines), '') },
    ];
  }

  // Windows lit in the evening: one instanced quad each, behind the curtains.
  function litWindows(slots) {
    const all = [...slots.south, ...slots.north];
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.2, 1.4), new THREE.MeshBasicMaterial({ color: '#f1d59a' }), all.length);
    mesh.name = 'newRows:litWindows';
    for (let i = 0; i < slots.south.length; i++) mesh.setMatrixAt(i, slots.south[i]);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    return {
      mesh,
      set(indexes) {
        indexes.forEach((k, i) => mesh.setMatrixAt(slots.south.length + i, slots.north[k]));
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  }

  // The lamps' heads and the light they throw, each lamp on or off by itself.
  function lampLights(list) {
    const n = list.length;
    const heads = new THREE.InstancedMesh(new THREE.CircleGeometry(0.19, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n);
    heads.name = 'newRows:lampHeads';
    const [c, g] = makeCanvas(128, 128);
    const fade = g.createRadialGradient(64, 64, 2, 64, 64, 63);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    const pools = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: kit.keepTex(toTexture(c)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      n,
    );
    pools.name = 'newRows:lampPools';
    const mm = new THREE.Matrix4();
    list.forEach((p, i) => {
      heads.setMatrixAt(i, mm.makeTranslation(p.x, 4.305, p.z));
      pools.setMatrixAt(i, mm.makeTranslation(p.x, 0.03, p.z + 1.2));
    });
    const ON = new THREE.Color('#fff3d2');
    const OFF = new THREE.Color('#3b3e41');
    const POOL = new THREE.Color('#5c5038');
    const DARK = new THREE.Color('#000000');
    const was = new Int8Array(n).fill(-1);
    function set(night, px, dark, dir) {
      let changed = false;
      for (let i = 0; i < n; i++) {
        const p = list[i];
        const out = p.street === 1 && dark !== Infinity && (p.x - px) * (dir || 1) < -dark;
        const v = night && !out ? 1 : 0;
        if (was[i] === v) continue;
        was[i] = v;
        changed = true;
        heads.setColorAt(i, v ? ON : OFF);
        pools.setColorAt(i, v ? POOL : DARK);
        if (!v && night && out) io.sound?.click?.();
      }
      if (changed) {
        heads.instanceColor.needsUpdate = true;
        pools.instanceColor.needsUpdate = true;
      }
      pools.visible = night;
    }
    set(false, 0, Infinity, 1);
    return { heads, pools, set };
  }

  // Two plain dark planes that close the far view of the first row while it holds: they keep
  // their distance from the player, so the end never comes nearer. Seen only from inside.
  function endPlanes() {
    const R = 19.5;
    const a = new THREE.PlaneGeometry(44, 40).rotateY(-Math.PI / 2).translate(R, 20, 0);
    const b = new THREE.PlaneGeometry(44, 40).rotateY(Math.PI / 2).translate(-R, 20, 0);
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array([...a.attributes.position.array, ...b.attributes.position.array]);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex([...a.index.array, ...[...b.index.array].map((k) => k + 4)]);
    const mat = new THREE.MeshBasicMaterial({ color: '#1b2130', fog: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'newRows:endDark';
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (r, scene) => {
      if (scene && scene.fog) mat.color.copy(scene.fog.color);
    };
    const group = new THREE.Group();
    group.name = 'newRows:ends';
    group.add(mesh);
    group.visible = false;
    group.position.set(hx(3), 0, STREET_Z[1]);
    let d = 40;
    return {
      group,
      update(dt, px, closed) {
        const target = closed ? R : 40;
        if (closed && !group.visible) d = 34;
        d += Math.sign(target - d) * Math.min(Math.abs(target - d), dt * 5);
        group.visible = d < 39;
        group.position.x = px;
        group.scale.x = d / R;
      },
      reset() {
        d = 40;
        group.visible = false;
      },
    };
  }

  // The chalk mark: one small picture, put on the wall where it was made.
  function chalkMark() {
    const [c, g] = makeCanvas(128, 128);
    g.clearRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(245,244,236,0.92)';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(30, 34);
    g.lineTo(96, 98);
    g.moveTo(98, 30);
    g.lineTo(28, 94);
    g.stroke();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshLambertMaterial({ map: kit.keepTex(toTexture(c)), transparent: true, depthWrite: false }));
    mesh.name = 'newRows:chalk';
    mesh.position.set(-72.5, 1.35, -147.78);
    mesh.visible = false;
    return {
      mesh,
      put(x, z) {
        const north = z < STREET_Z[1];
        mesh.position.set(x, 1.35, north ? -147.8 + 0.02 : -141.0 - 0.02);
        mesh.rotation.set(0, north ? 0 : Math.PI, (rng() - 0.5) * 0.4);
        mesh.visible = true;
      },
      hide() {
        mesh.visible = false;
      },
    };
  }
}

// Numbers 1 to 14, the show house's labels, plates and signs, all on one canvas.
function makeAtlas() {
  const W = 1024;
  const H = 512;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = '#9a9d9f';
  g.fillRect(0, 0, W, H);
  const rects = {};
  let x = 0;
  let y = 0;
  let rowH = 0;
  function cell(name, w, h, draw) {
    if (x + w > W) {
      x = 0;
      y += rowH;
      rowH = 0;
    }
    rects[name] = { x, y, w, h };
    g.save();
    g.translate(x, y);
    draw(w, h);
    g.restore();
    x += w;
    rowH = Math.max(rowH, h);
  }
  const plateOf = (text, { bg, fg, border = true, weight = 'bold', size = 0.62 }) => (w, h) => {
    g.fillStyle = bg;
    g.fillRect(2, 2, w - 4, h - 4);
    if (border) {
      g.strokeStyle = fg;
      g.lineWidth = 3;
      g.strokeRect(7, 7, w - 14, h - 14);
    }
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fitFont(g, text, Math.floor(h * size), w * 0.84, weight);
    g.fillText(text, w / 2, h / 2 + 2);
  };
  for (let n = 1; n <= 14; n++) cell(`n${n}`, 64, 32, plateOf(String(n), { bg: '#3b4043', fg: '#eeeeea', border: false }));
  for (const t of T_.show.labels) cell(t, 128, 64, plateOf(t, { bg: '#fbfaf6', fg: '#1d1f21', border: false, size: 0.42 }));
  cell('row1', 256, 64, plateOf(T_.streets[0], { bg: '#3b4043', fg: '#eeeeea' }));
  cell('row2', 256, 64, plateOf(T_.streets[1], { bg: '#3b4043', fg: '#eeeeea' }));
  cell('estate', 256, 64, plateOf(T_.estate, { bg: '#4f5356', fg: '#f2f1ec', border: false }));
  cell('office', 256, 64, plateOf(T_.office[0], { bg: '#f2f1ec', fg: '#3b4043' }));
  cell('lightsOut', 256, 64, plateOf(T_.office[1], { bg: '#f2f1ec', fg: '#3b4043' }));
  cell('showSign', 256, 128, (w, h) => {
    g.fillStyle = '#f2f1ec';
    g.fillRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#3b4043';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fitFont(g, T_.show.sign[0], 46, w * 0.86, 'bold');
    g.fillText(T_.show.sign[0], w / 2, h * 0.38);
    fitFont(g, T_.show.sign[1], 22, w * 0.86, 'normal');
    g.fillText(T_.show.sign[1], w / 2, h * 0.74);
  });
  // The residents' notices: four sheets, four pins each.
  cell('notices', 256, 192, (w, h) => {
    g.fillStyle = '#d9d6cc';
    g.fillRect(0, 0, w, h);
    T_.board.lines.forEach((s, i) => {
      const px = (i % 2) * 128 + 8;
      const py = Math.floor(i / 2) * 96 + 8;
      g.fillStyle = '#f7f6f1';
      g.fillRect(px, py, 112, 80);
      g.fillStyle = '#8a3b34';
      for (const [ax, ay] of [[4, 4], [106, 4], [4, 74], [106, 74]]) g.fillRect(px + ax, py + ay, 3, 3);
      g.fillStyle = '#26292c';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.font = `bold 12px ${FONT}`;
      wrapLines(g, s, 98, 5).forEach((line, k) => g.fillText(line, px + 7, py + 10 + k * 14));
    });
  });
  // FAMILY: a picture of a room like this one, with nobody in it.
  cell('family', 192, 132, (w, h) => {
    g.fillStyle = '#e9e6de';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d2cfc6';
    g.fillRect(0, h * 0.72, w, h * 0.28);
    g.fillStyle = '#8a8e93';
    g.fillRect(w * 0.08, h * 0.5, w * 0.36, h * 0.24);
    g.fillRect(w * 0.08, h * 0.4, w * 0.36, h * 0.12);
    g.fillStyle = '#b9c4cc';
    g.fillRect(w * 0.56, h * 0.16, w * 0.28, h * 0.34);
    g.fillStyle = '#b6a07c';
    g.fillRect(w * 0.55, h * 0.6, w * 0.3, h * 0.05);
    g.fillRect(w * 0.58, h * 0.65, w * 0.02, h * 0.14);
    g.fillRect(w * 0.8, h * 0.65, w * 0.02, h * 0.14);
    g.fillStyle = '#efe7d4';
    g.fillRect(w * 0.46, h * 0.22, w * 0.06, h * 0.08);
  });
  return { tex: toTexture(c), rects, W, H };
}

function posterTexture() {
  const [c, g] = makeCanvas(384, 512);
  g.fillStyle = '#f3f1ea';
  g.fillRect(0, 0, 384, 512);
  // The photograph: this street, a lamp, a tree, a house, the same again.
  g.fillStyle = '#cfd7dc';
  g.fillRect(24, 24, 336, 250);
  g.fillStyle = '#9c9fa1';
  for (let i = 0; i < 6; i++) {
    const s = 1 - i * 0.15;
    const w = 70 * s;
    g.fillRect(24 + i * 44, 270 - 120 * s, w, 120 * s);
    g.fillStyle = '#5b5f63';
    g.beginPath();
    g.moveTo(24 + i * 44, 270 - 120 * s);
    g.lineTo(24 + i * 44 + w / 2, 270 - 150 * s);
    g.lineTo(24 + i * 44 + w, 270 - 120 * s);
    g.fill();
    g.fillStyle = '#9c9fa1';
  }
  g.fillStyle = '#7d9a69';
  g.fillRect(24, 250, 336, 24);
  g.fillStyle = '#2b2e31';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const words = T_.poster.title.split(' ');
  const lines = [words.slice(0, 2).join(' '), words.slice(2).join(' ')];
  lines.forEach((s, i) => {
    fitFont(g, s, 54, 330, 'bold');
    g.fillText(s, 192, 330 + i * 58);
  });
  g.font = `16px ${FONT}`;
  g.fillText(T_.poster.lines[0], 192, 470);
  return toTexture(c);
}
