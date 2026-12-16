import * as THREE from 'three';
import { makeCanvas, toTexture, fitFont, seededRandom } from '../props/cityKit.js';
import { PEOPLE } from '../props/people.js';
import { weekNumber, isWorkday } from '../../game/week.js';
import { STONES_TEXT as S } from '../../data/town/stones.js';

// The stones: a memorial garden nobody explains, against the city wall. A low wall, gravel, rows of
// identical polished stones, all blank; RECORDS UNAVAILABLE at the gate. Fresh flowers on one stone
// every morning (another one at weekends). An old man polishes them and knows how many there are:
// one more than last week. A bench faces the wall. Behind the hedge, one stone lies on its face.
//
//   x 38.5 (East Avenue) .. 65.5 (the city wall at 66), z -153.5 .. -103.5. The gate is in the
//   west wall at z -128; an aisle runs from it to the bench. Six rows of stones, x 44 .. 59.

const X0 = 38.5;
const X1 = 65.5;
const Z0 = -103.5; // south
const Z1 = -153.5; // north
const GATE_Z = -128;
const COLS = [44, 47, 50, 53, 56, 59];
const SLOTS = [-143.5, -140.5, -137.5, -134.5, -131.5, -124.5, -121.5, -118.5, -115.5, -112.5, -109.5];
const BASE = 60; // stones there were before the first week
const HEDGE_Z = -147.5;

export function buildStones(kit, { io, rng = Math.random, tools: T }) {
  const P = kit.part('stones');
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const spots = [];
  const groups = [];

  // Every slot, in the order the stones came: the last place of each row is kept for the new ones.
  const slots = [];
  for (const x of COLS) for (let s = 0; s < SLOTS.length - 1; s++) slots.push({ x, z: SLOTS[s] });
  for (const x of COLS) slots.push({ x, z: SLOTS[SLOTS.length - 1] });
  const MAX = slots.length; // 66

  // --- Ground, wall, hedge ---------------------------------------------------------------------------
  T.flat(P, 'dirt', '#cdc9c0', X0 + 0.3, X1 - 0.3, HEDGE_Z + 0.4, Z0 - 0.3, 0.006);
  T.flat(P, 'grass', '#6f8a5c', X0 + 0.3, X1 - 0.3, Z1 + 0.3, HEDGE_Z + 0.4, 0.006);
  T.tufts(P, X0 + 0.6, X1 - 0.6, Z1 + 0.5, HEDGE_Z - 0.5, { n: 220, colour: '#6f8a5c', h: 0.14, seed: 3 });
  // The aisle from the gate to the bench: flat slabs.
  for (let x = X0 + 0.3; x < 63.4; x += 1.0) T.flat(P, 'stone', (Math.round(x) % 2 ? '#b9b5ac' : '#c1bdb4'), x + 0.04, x + 0.96, GATE_Z - 0.9, GATE_Z + 0.9, 0.01);
  const WALL = { h: 0.8, t: 0.3, kind: 'stone', colour: '#a8a399', cap: '#bdb8ae' };
  T.wall(P, X0 + 0.15, Z1 + 0.15, X1 - 0.15, Z1 + 0.15, WALL);
  T.wall(P, X0 + 0.15, Z0 - 0.15, X1 - 0.15, Z0 - 0.15, WALL);
  T.wall(P, X1 - 0.15, Z1 + 0.3, X1 - 0.15, Z0 - 0.3, WALL);
  T.wall(P, X0 + 0.15, Z1 + 0.3, X0 + 0.15, GATE_Z - 1.2, WALL);
  T.wall(P, X0 + 0.15, GATE_Z + 1.2, X0 + 0.15, Z0 - 0.3, WALL);
  for (const z of [GATE_Z - 1.45, GATE_Z + 1.45]) {
    T.box(P, 'stone', '#a8a399', 0.5, 1.3, 0.5, X0 + 0.15, 0.65, z);
    T.box(P, 'stone', '#bdb8ae', 0.62, 0.08, 0.62, X0 + 0.15, 1.34, z);
    P.solid(X0 - 0.1, X0 + 0.4, z - 0.25, z + 0.25);
  }
  T.hedge(P, X0 + 0.3, HEDGE_Z, 62.4, HEDGE_Z, { h: 1.35, t: 0.8, colour: '#56744a' });
  T.tree(P, 63.6, -150.6, { kind: 'birch', h: 6.2, seed: 2 });
  T.tree(P, 41.2, -106.4, { kind: 'birch', h: 5.4, seed: 5 });
  // The plaque, on the wall beside the gate.
  const plaqueTex = plaqueTexture();
  P.sign(plaqueTex, 0.62, 0.31, X0 - 0.005, 0.5, GATE_Z - 2.3, -Math.PI / 2);
  T.box(P, 'metal', '#6e5032', 0.06, 0.35, 0.66, X0 + 0.02, 0.5, GATE_Z - 2.3);

  // --- The stones ---------------------------------------------------------------------------------------
  kit.mats['stones:polish'] = kit.mats['stones:polish'] || new THREE.MeshPhongMaterial({ color: '#3d4044', specular: '#9aa0a6', shininess: 70 });
  const stoneGeo = () => {
    // A slab with a slightly wider cap: the same for every one.
    const a = new THREE.BoxGeometry(0.14, 0.8, 0.56).translate(0, 0.26 + 0.4, 0);
    const b = new THREE.BoxGeometry(0.17, 0.05, 0.6).translate(0, 1.085, 0);
    return mergeBoxes(a, b);
  };
  slots.forEach((s, i) => {
    T.box(P, 'stone', '#9d988e', 0.42, 0.26, 0.74, s.x, 0.13, s.z);
    P.solid(s.x - 0.21, s.x + 0.21, s.z - 0.37, s.z + 0.37);
    if (i < BASE) P.push('stones:polish', stoneGeo().translate(s.x, 0, s.z));
  });
  // The new ones, one a week.
  const extra = new THREE.InstancedMesh(stoneGeo(), kit.mats['stones:polish'], MAX - BASE);
  extra.name = 'stones:new';
  const mm = new THREE.Matrix4();
  for (let i = BASE; i < MAX; i++) extra.setMatrixAt(i - BASE, mm.makeTranslation(slots[i].x, 0, slots[i].z));
  extra.count = 1;
  groups.push(extra);

  // Darker gravel under each row, poplars along the north and south walls.
  for (const x of COLS) {
    T.flat(P, 'dirt', '#b3aea4', x - 0.55, x + 0.55, -145, GATE_Z - 1.3, 0.008);
    T.flat(P, 'dirt', '#b3aea4', x - 0.55, x + 0.55, GATE_Z + 1.3, -108.2, 0.008);
  }
  for (const x of [43, 49, 55, 61]) T.tree(P, x, -105.0, { kind: 'round', h: 7, seed: 7, colour: '#56704b' });
  // The old man's things, by the gate: a tap on a post, a bucket, a cloth folded on the wall.
  T.box(P, 'metal', '#5a5e61', 0.08, 0.9, 0.08, X0 + 0.55, 0.45, GATE_Z + 2.0);
  T.box(P, 'metal', '#8f9396', 0.04, 0.04, 0.16, X0 + 0.55, 0.82, GATE_Z + 1.9);
  P.solid(X0 + 0.5, X0 + 0.6, GATE_Z + 1.95, GATE_Z + 2.05);
  T.flat(P, 'dirt', '#a39d92', X0 + 0.35, X0 + 0.9, GATE_Z + 1.6, GATE_Z + 2.0, 0.009);
  T.rod(P, 'metal', '#7d8286', 0.15, 0.3, X0 + 0.75, 0.15, GATE_Z + 2.45, null, 10, 0.17);
  P.solid(X0 + 0.58, X0 + 0.92, GATE_Z + 2.28, GATE_Z + 2.62);
  T.box(P, 'cloth', '#e8e2d2', 0.22, 0.04, 0.3, X0 + 0.15, 0.86, GATE_Z + 3.2);
  // The bench, facing the wall of the city.
  P.bench(62.7, GATE_Z, Math.PI / 2);

  // Behind the hedge, in the long grass: a stone on its face.
  const FACE = { x: 51.2, z: -150.9 };
  T.put(P, 'stone', '#6b6d6f', new THREE.BoxGeometry(0.58, 0.14, 0.84).rotateY(0.32).rotateZ(0.05).translate(FACE.x, 0.07, FACE.z));

  // --- Flowers and chalk (they move) ------------------------------------------------------------------
  const bunch = flowers(9, 0x1);
  const single = flowers(1, 0x2);
  groups.push(bunch, single);
  const chalk = chalkText();
  groups.push(chalk.mesh);

  // --- Walkable ground ------------------------------------------------------------------------------------
  P.walk(X0 + 0.3, X1 - 0.3, Z1 + 0.3, Z0 - 0.3);
  P.walk(X0 - 1, X0 + 0.6, GATE_Z - 1.2, GATE_Z + 1.2);

  // --- What there is to do --------------------------------------------------------------------------------
  const st = { day: 1, minutes: 600, n: BASE + 1, flowerAt: 0, chalk: null, singleAt: -1, singleDay: 0, lines: {}, near: 0, pol: { stage: 'off', route: [], k: 0, t: 0, said: -1 } };
  const turn = (key, list) => {
    const i = st.lines[key] || 0;
    st.lines[key] = i + 1;
    return list[i % list.length];
  };
  const after = (key, list) => {
    const s = turn(key, list);
    if (s) io.say?.(s, '');
  };
  const stoneSpot = { id: 'stones:stone', pos: v3(slots[0].x - 0.1, 0.75, slots[0].z), radius: 2.0, minDot: 0.75 };
  stoneSpot.label = () => (io.bag?.has?.('chalk') && !(st.chalk && st.chalk.k === st.near) ? S.write.label : S.stone.label);
  stoneSpot.use = () => {
    const k = st.near;
    if (st.chalk && st.chalk.k === k) {
      io.say(S.stone.written, '');
      return;
    }
    if (st.singleAt === k && st.singleDay === st.day) {
      io.say(S.stone.washed, '');
      return;
    }
    if (!io.bag?.has?.('chalk')) {
      io.say(turn('stone', S.stone.lines), '');
      return;
    }
    io.choose({
      title: S.write.title,
      lines: S.write.lines.slice(),
      options: S.write.options.map((o) => ({ id: o.id, label: o.label })),
      onPick(id) {
        const o = S.write.options.find((q) => q.id === id);
        if (!o) return;
        io.say(S.write.done[o.id], '');
        if (!o.text) return;
        st.chalk = { k, day: st.day, text: o.text };
        chalk.put(slots[k], o.text);
        io.sound?.rustle?.();
        if (o.id === 'okafor') io.remember?.('stones', 'okafor');
      },
    });
  };
  spots.push(stoneSpot);
  const flowerPos = v3(0, 0.3, 0);
  spots.push({ id: 'stones:flowers', pos: flowerPos, radius: 2.2, minDot: 0.75, label: S.flowers.label, use: () => io.say(turn('flowers', S.flowers.lines), '') });
  spots.push({
    id: 'stones:plaque',
    pos: v3(X0 - 0.01, 0.5, GATE_Z - 2.3),
    radius: 2.2,
    minDot: 0.75,
    label: S.plaque.label,
    use: () => io.read({ kind: 'plaque', title: S.plaque.title, lines: S.plaque.lines.slice(), onClose: () => after('plaque', S.plaque.after) }),
  });
  spots.push({ id: 'stones:bench', pos: v3(62.7, 0.6, GATE_Z), radius: 2.0, minDot: 0.6, label: S.bench.label, use: () => io.say(turn('bench', S.bench.lines), '') });
  spots.push({
    id: 'stones:face',
    pos: v3(FACE.x, 0.15, FACE.z),
    radius: 1.6,
    minDot: 0.6,
    low: true,
    label: S.face.label,
    use: () => io.read({ kind: 'look', title: '', canvas: strokes(), lines: S.face.lines.slice(), onClose: () => after('face', S.face.after) }),
  });

  // --- The old man with the cloth -------------------------------------------------------------------------
  const OUT = { x: X0 - 1.3, z: GATE_Z };
  const lane = (x) => x - 1.5;
  const people = [
    {
      id: 'stones:polisher',
      kind: 'guest',
      opts: { ...PEOPLE.adult(141), hair: '#d2cec6', coat: '#4b5056', height: 1.66, stoop: 0.45 },
      character: 'citizen',
      role: 'adult',
      place: 'stones',
      errand: 'polish',
      talk: true,
      start() {
        st.pol.stage = 'off';
        st.pol.route = [];
      },
      drive(a, dt, t) {
        const pol = st.pol;
        const m = ((t.minutes % 1440) + 1440) % 1440;
        const hours = m >= 7 * 60 + 30 && m < 10 * 60 + 30;
        pol.t += dt;
        if (a.hidden) {
          if (!hours) return;
          if (t.inView(OUT.x, OUT.z, 0.3) && t.distP(OUT.x, OUT.z) < 45) return;
          t.show(a, OUT.x, OUT.z, -Math.PI / 2);
          pol.k = (Math.floor(m) * 7) % st.n;
          pol.route = routeTo(a.x, a.z, pol.k);
          pol.stage = 'in';
          return;
        }
        if (!hours && pol.stage !== 'out') {
          pol.stage = 'out';
          pol.route = [{ x: lane(nearCol(a.x)), z: a.z }, { x: lane(nearCol(a.x)), z: GATE_Z }, { x: X0 + 0.8, z: GATE_Z }, OUT];
        }
        if (pol.route.length) {
          const w = pol.route[0];
          if (t.moveTo(a, w.x, w.z, 0.85, dt)) pol.route.shift();
          if (!pol.route.length) {
            if (pol.stage === 'in') {
              pol.stage = 'polish';
              pol.t = 0;
            }
          }
          return;
        }
        if (pol.stage === 'out') {
          if (!t.inView(a.x, a.z, 0.3) || t.distP(a.x, a.z) > 30) {
            t.hide(a);
            pol.stage = 'off';
          }
          return;
        }
        // Polishing: one stone at a time, slowly, then the next.
        const s = slots[pol.k];
        t.lookAt(a, s.x, 0.8, s.z, true);
        t.raise(a, 'R', 0.62 + 0.12 * Math.sin(pol.t * 3.2), 0.08 * Math.sin(pol.t * 1.6));
        if (pol.said !== pol.k && t.distP(a.x, a.z) < 5) {
          const line = fill(turn('polisher', S.polisher.lines));
          if (t.say(a, line, '')) pol.said = pol.k;
        }
        if (pol.t > 24) {
          pol.k = (pol.k + 1) % st.n;
          pol.route = routeTo(a.x, a.z, pol.k);
          pol.stage = 'in';
        }
      },
    },
  ];
  const nearCol = (x) => COLS.reduce((b, c) => (Math.abs(c - x) < Math.abs(b - x) ? c : b), COLS[0]);
  function routeTo(x, z, k) {
    const s = slots[k];
    const here = x < COLS[0] - 1 ? X0 + 1.2 : lane(nearCol(x + 1.5));
    return [{ x: here, z }, { x: here, z: GATE_Z }, { x: lane(s.x), z: GATE_Z }, { x: lane(s.x), z: s.z }, { x: s.x - 0.62, z: s.z }];
  }
  function fill(line) {
    const word = (v) => S.numbers[v] || String(v);
    const big = word(st.n);
    return line
      .replace('{n}', big)
      .replace('{N}', big.charAt(0).toUpperCase() + big.slice(1))
      .replace('{m1}', word(st.n - 1))
      .replace('{m2}', word(st.n - 2))
      .replace('{last}', word(st.n - 1));
  }

  // --- Each morning ---------------------------------------------------------------------------------------
  function reset({ day = 1, minutes = 480 } = {}) {
    const newDay = day !== st.day;
    st.day = day;
    st.minutes = minutes;
    st.n = Math.min(MAX, BASE + weekNumber(day));
    extra.count = st.n - BASE;
    // Weekdays one stone, weekends another.
    st.flowerAt = isWorkday(day) ? 17 : (23 + 11 * day) % BASE === 17 ? 40 : (23 + 11 * day) % BASE;
    placeFlowers(bunch, slots[st.flowerAt], 0);
    flowerPos.set(slots[st.flowerAt].x - 0.4, 0.3, slots[st.flowerAt].z);
    if (newDay && st.chalk) {
      st.singleAt = st.chalk.k;
      st.singleDay = day;
      st.chalk = null;
      chalk.hide();
    }
    single.visible = st.singleAt >= 0 && st.singleDay === day && st.singleAt !== st.flowerAt;
    placeFlowers(single, slots[Math.max(0, st.singleAt)], 1);
  }
  reset({ day: 1 });
  st.day = 0; // the first reset of the game is a new day too

  function update(dt, player) {
    if (player.x < X0 - 60 || player.x > X1 + 60 || player.z < Z1 - 60 || player.z > Z0 + 60) return;
    // The stone nearest the player is the one that can be looked at.
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < st.n; i++) {
      const d = (slots[i].x - player.x) ** 2 + (slots[i].z - player.z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    st.near = best;
    stoneSpot.pos.set(slots[best].x - 0.08, 0.72, slots[best].z);
  }

  P.finish();
  return {
    parts: [P],
    groups,
    spots,
    people,
    anchors: { 'stones:gate': v3(X0 + 1, 0, GATE_Z), 'stones:bench': v3(62.7, 0, GATE_Z), 'stones:face': v3(FACE.x, 0, FACE.z) },
    paths: {
      nodes: { stonesGate: { x: X0 - 0.6, z: GATE_Z }, stonesIn: { x: X0 + 1.5, z: GATE_Z }, stonesAisle: { x: 61.2, z: GATE_Z } },
      edges: [['stonesGate', 'stonesIn'], ['stonesIn', 'stonesAisle']],
      joins: ['stonesGate'],
    },
    update,
    reset,
    get count() {
      return st.n;
    },
  };

  // ======================================================================================================

  function flowers(n, seed) {
    const rnd = seededRandom(seed * 77 + 5);
    const geos = [];
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * 6.28 + rnd() * 0.4;
      const r = n > 1 ? 0.05 + rnd() * 0.05 : 0;
      const len = 0.34 + rnd() * 0.1;
      const stem = new THREE.CylinderGeometry(0.006, 0.006, len, 4).rotateZ(Math.PI / 2 - 0.08).translate(Math.cos(a) * r, 0.03, Math.sin(a) * r);
      const head = new THREE.IcosahedronGeometry(0.035, 0).translate(-len / 2 - 0.01 + Math.cos(a) * r, 0.04, Math.sin(a) * r);
      geos.push(stem, head);
    }
    const g = new THREE.Group();
    const stems = mergeColoured(geos, (i) => (i % 2 ? '#f4f2ea' : '#55744a'));
    const mesh = new THREE.Mesh(stems, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.name = `stones:flowers${n}`;
    g.add(mesh);
    g.name = `stones:flowers${n}`;
    return g;
  }
  function placeFlowers(g, s, k) {
    g.position.set(s.x - 0.42 - k * 0.05, 0.005, s.z + (k ? 0.05 : -0.05));
    g.rotation.y = k ? 0.3 : -0.15;
  }
  function chalkText() {
    const [c, g] = makeCanvas(256, 128);
    const tex = kit.keepTex(toTexture(c));
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false }));
    mesh.name = 'stones:chalk';
    mesh.rotation.y = -Math.PI / 2;
    mesh.position.set(slots[0].x - 0.075, 0.82, slots[0].z);
    mesh.visible = false;
    return {
      mesh,
      put(s, text) {
        g.clearRect(0, 0, 256, 128);
        g.fillStyle = 'rgba(240,238,228,0.9)';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `bold 44px 'Bradley Hand', 'Segoe Print', 'Chalkboard SE', cursive`;
        fitFont(g, text, 46, 220, 'bold');
        g.save();
        g.translate(128, 66);
        g.rotate((rng() - 0.5) * 0.08);
        g.fillText(text, 0, 0);
        g.restore();
        tex.needsUpdate = true;
        mesh.position.set(s.x - 0.075, 0.82, s.z);
        mesh.visible = true;
      },
      hide() {
        mesh.visible = false;
      },
    };
  }
}

function mergeBoxes(a, b) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const x = a.attributes[k];
    const y = b.attributes[k];
    const arr = new Float32Array(x.array.length + y.array.length);
    arr.set(x.array, 0);
    arr.set(y.array, x.array.length);
    g.setAttribute(k, new THREE.BufferAttribute(arr, x.itemSize));
  }
  const n = a.attributes.position.count;
  g.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + n)]);
  return g;
}

// Geometries merged into one, each one coloured by colourOf(index).
function mergeColoured(list, colourOf) {
  const parts = list.map((g, i) => {
    const q = g.index ? g.toNonIndexed() : g;
    const n = q.attributes.position.count;
    const c = new THREE.Color(colourOf(i));
    const a = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) a.set([c.r, c.g, c.b], k * 3);
    return { p: q.attributes.position.array, n: q.attributes.normal.array, c: a };
  });
  const len = parts.reduce((s, p) => s + p.p.length, 0);
  const P = new Float32Array(len);
  const N = new Float32Array(len);
  const C = new Float32Array(len);
  let o = 0;
  for (const p of parts) {
    P.set(p.p, o);
    N.set(p.n, o);
    C.set(p.c, o);
    o += p.p.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return g;
}

function plaqueTexture() {
  const [c, g] = makeCanvas(256, 128);
  g.fillStyle = '#6e5032';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#a07c50';
  g.lineWidth = 4;
  g.strokeRect(8, 8, 240, 112);
  g.fillStyle = '#e2cfa6';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const [a, b] = S.plaque.title.split(' ');
  fitFont(g, a, 40, 220, 'bold');
  g.fillText(a, 128, 46);
  fitFont(g, b, 40, 220, 'bold');
  g.fillText(b, 128, 88);
  return toTexture(c);
}

// The underside of the stone on its face: 41 short strokes, scratched in rows.
function strokes() {
  const [c, g] = makeCanvas(512, 340);
  g.fillStyle = '#5f6163';
  g.fillRect(0, 0, 512, 340);
  const rnd = seededRandom(41);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.04 + rnd() * 0.05})`;
    g.fillRect(rnd() * 512, rnd() * 340, 2 + rnd() * 6, 2 + rnd() * 6);
  }
  g.strokeStyle = 'rgba(214,212,204,0.85)';
  g.lineWidth = 3.5;
  g.lineCap = 'round';
  for (let i = 0; i < 41; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = 66 + col * 40 + (rnd() - 0.5) * 6;
    const y = 54 + row * 66 + (rnd() - 0.5) * 6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 8, y + 38 + (rnd() - 0.5) * 6);
    g.stroke();
  }
  return c;
}
