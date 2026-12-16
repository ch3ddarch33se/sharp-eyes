import * as THREE from 'three';
import { makeCanvas, toTexture, FONT } from '../props/cityKit.js';
import { stepBall } from '../props/eastSide.js';
import { isWorkday } from '../../game/week.js';
import { PEOPLE } from '../props/people.js';
import * as W from '../../data/town/schoolSide.js';

// The ground south of the school (LOTS.schoolSide, x 38.5..89.5, z -12.5..13.5): the teachers' car
// park off Middle Road, a fenced playing field with two goals, a ball and a scoreboard that never
// lets anybody lose, the shed, a fountain that has stopped, and a paved corner by the road where
// three second graders skip after lunch next to a hopscotch that does not go 1 to 8.
//
//   x: 38.5   44.4                    58.8  63                                    89
//      | drive | car park (13 bays)     |pav | field (fence, track, goals)          |
//      |       | hedge  ...  hopscotch, rope | south path ......... shed           |
//   z -12.5 (school fence at -13) .................................... 13.5 (Middle Road)

const FIELD = { x0: 63, x1: 89, z0: -10.5, z1: 9.8 }; // the field's fence
const GOAL = { w: 3, h: 2, d: 0.9, west: 66.5, east: 85.5 };
const KIDS = { from: 12 * 60 + 15, to: 14 * 60 + 30, x0: 55.4, x1: 59.4, z: 8.4 };
const HOP = { x: 51.6, z: 7.6 }; // the middle of the hopscotch
const BALL_R = 0.12;

const cycle = (list) => {
  let i = 0;
  return () => list[i++ % list.length];
};

function scoreTexture() {
  const [c, g] = makeCanvas(512, 256);
  const tex = toTexture(c);
  const draw = (n) => {
    g.fillStyle = '#1d2422';
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = '#d9d4c3';
    g.lineWidth = 6;
    g.strokeRect(8, 8, 496, 240);
    g.fillStyle = '#d9d4c3';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 40px ${FONT}`;
    g.fillText(W.SIGNS.scoreHome, 128, 52);
    g.fillText(W.SIGNS.scoreAway, 384, 52);
    g.fillStyle = '#f1c84b';
    g.font = `bold 130px ${FONT}`;
    g.fillText(String(n), 128, 160);
    g.fillText(String(n), 384, 160);
    g.fillStyle = '#d9d4c3';
    g.fillRect(254, 90, 4, 130);
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

// Chalk on the paving: eight squares, 4 0 0 1 4 0 0 1, singles and pairs, and a half-moon at the top.
function hopscotchTexture() {
  const [c, g] = makeCanvas(256, 512);
  g.clearRect(0, 0, 256, 512);
  g.strokeStyle = 'rgba(250,248,240,1)';
  g.fillStyle = 'rgba(250,248,240,1)';
  g.lineWidth = 8;
  g.lineJoin = 'round';
  const s = 74; // a square
  const rows = [[0], [1], [2, 3], [4], [5, 6], [7]];
  let y = 512 - 18 - s;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const r of rows) {
    r.forEach((k, j) => {
      const x = r.length === 1 ? 128 - s / 2 : 128 - s + j * s;
      g.strokeRect(x + (k % 3) - 1, y, s, s);
      g.font = `bold 46px 'Chalkboard SE', 'Comic Sans MS', cursive`;
      g.fillText(W.HOPSCOTCH_NUMBERS[k], x + s / 2 + ((k * 7) % 5) - 2, y + s / 2 + 2);
    });
    y -= s;
  }
  g.beginPath();
  g.arc(128, y + s, s * 0.8, Math.PI, 0);
  g.stroke();
  // a stone on square 3, a scuffed patch on the first 4
  g.fillStyle = 'rgba(150,140,128,0.9)';
  g.beginPath();
  g.ellipse(100, 512 - 18 - s * 2.5, 9, 7, 0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(160,160,158,0.55)';
  g.fillRect(128 - s / 2 + 8, 512 - 18 - s + 10, s - 20, s - 26);
  return toTexture(c);
}

function textPlate(lines, w, h, { bg = '#f2f0ea', fg = '#2a2c30', size = 0.3 } = {}) {
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = fg;
  g.lineWidth = 4;
  g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((s, i) => {
    const px = Math.round(h * (i === 0 ? size : size * 0.62));
    g.font = `bold ${px}px ${FONT}`;
    while (g.measureText(s).width > w * 0.9 && g.font) {
      const n = parseInt(g.font.match(/(\d+)px/)[1], 10) - 2;
      g.font = `bold ${n}px ${FONT}`;
      if (n < 8) break;
    }
    g.fillText(s, w / 2, (h * (i + 0.75)) / (lines.length + 0.5));
  });
  return toTexture(c);
}

export function buildSchoolSide(kit, { io = {}, rng = Math.random, tools: T } = {}) {
  const P = kit.part('schoolSide');
  const spots = [];
  const minutes = () => (Number.isFinite(io.minutes?.()) ? io.minutes() : 720);
  const day = () => (Number.isFinite(io.day?.()) ? io.day() : 1);
  const say = (text, who = '') => text && io.say?.(text, who);

  // --- Ground ---------------------------------------------------------------------------------------
  T.flat(P, 'asphalt', '#62656a', 38.5, 58.8, -12.5, 3.6, 0.004); // the car park
  T.flat(P, 'asphalt', '#62656a', 40.2, 44.4, 3.6, 13.5, 0.004); // the drive in from Middle Road
  P.paving(44.4, 63, 3.6, 13.5); // the corner by the road
  P.paving(58.8, 63, -12.5, 3.6); // between the car park and the field
  P.paving(63, 89.5, -12.5, FIELD.z0); // the path behind the field, on to the coaches
  P.paving(63, 89.5, FIELD.z1, 13.5); // and in front of it
  T.flat(P, 'grass', '#7f9c68', 38.5, 40.2, 3.6, 13.5, 0.004);
  T.flat(P, 'grass', '#86a36d', FIELD.x0, FIELD.x1, FIELD.z0, FIELD.z1, 0.005);
  // worn patches in the goalmouths and down the middle
  const patch = (x, z, rx, rz, y) => T.put(P, 'dirt', '#9c8a6c', new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2).scale(rx, 1, rz).translate(x, y, z));
  for (const x of [GOAL.west + 1.1, GOAL.east - 1.1]) patch(x, 0, 1.3, 1.7, 0.007);
  patch(76, 0, 1.5, 0.8, 0.0065);

  // Car park: two rows of bays nose to nose across an aisle, numbered.
  const bays = [
    ...T.bays(P, { x: 40.4, z: -9.8, yaw: 0, n: 7, w: 2.4, l: 4.8 }),
    ...T.bays(P, { x: 58.8, z: 1.0, yaw: Math.PI, n: 6, w: 2.4, l: 4.8 }),
  ];
  // a kerb all round the edge that is not the way in
  T.wall(P, 38.65, -12.35, 38.65, 3.6, { h: 0.45, t: 0.22, kind: 'concrete', colour: '#bdbab2', cap: null });
  T.wall(P, 38.5, -12.4, 44.3, -12.4, { h: 0.9, t: 0.2, kind: 'concrete', colour: '#c4c1b8', cap: null });
  T.hedge(P, 44.6, 4.25, 58.4, 4.25, { h: 0.95, t: 0.6, seed: 11 });
  // The sign at the way in.
  T.rod(P, 'metal', '#6d7276', 0.04, 2.2, 39.4, 1.1, 12.6);
  P.sign(textPlate(W.SIGNS.carPark, 512, 256, { bg: '#2f4d66', fg: '#f2f0ea', size: 0.26 }), 1.1, 0.55, 39.4, 2.0, 12.66, 0);
  P.solid(39.34, 39.46, 12.54, 12.66);
  spots.push({
    id: 'school:carPark',
    pos: new THREE.Vector3(39.4, 2.0, 12.7),
    radius: 2.6,
    minDot: 0.75,
    label: W.LABELS.carPark,
    use: () => io.read?.({ kind: 'sign', title: W.CAR_PARK.title, lines: W.CAR_PARK.lines }),
  });
  // Bay numbers at the head of every bay.
  for (let i = 0; i < bays.length; i++) {
    const b = bays[i];
    const north = b.yaw === 0;
    T.box(P, 'concrete', '#c7c4bb', 1.6, 0.12, 0.2, b.x, 0.06, north ? -12.1 : 3.3);
  }
  for (const b of bays) T.flat(P, 'plain', '#d8d6cf', b.x - 0.25, b.x + 0.25, b.yaw === 0 ? -11.6 : 2.4, b.yaw === 0 ? -11.1 : 2.9, 0.013);
  // A lamp at the corner, an oil patch in bay 3, a trolley of marking left by the hedge.
  P.lamp(58.9, 4.6, Math.PI / 2);
  T.flat(P, 'plain', '#46484b', 45.4, 46.4, -10.6, -9.6, 0.011);
  T.drain(P, 50, -4.4);

  // --- The corner: hopscotch, skipping rope, a tree, a bin ---------------------------------------
  const hopMesh = P.sign(hopscotchTexture(), 1.25, 2.5, HOP.x, 0.014, HOP.z, 0, { transparent: true, depthWrite: false });
  hopMesh.rotation.set(-Math.PI / 2, 0, 0);
  hopMesh.name = 'schoolSide:hopscotch';
  T.tree(P, 47.8, 6.0, { kind: 'birch', h: 6.4, seed: 4 });
  T.tree(P, 39.35, 7.2, { kind: 'birch', h: 5.6, seed: 9 });
  T.bin(P, null, 44.9, 5.0, { colour: '#5d7a63' });
  // A bench for whoever is waiting for them, and the children's bags dropped in a heap.
  P.bench(55.0, 11.0, Math.PI);
  for (const [x, z, c] of [[58.3, 10.1, '#c0463a'], [58.7, 10.5, '#3a6a8a'], [58.2, 10.6, '#d8a021']]) {
    T.box(P, 'cloth', c, 0.32, 0.36, 0.2, x, 0.18, z);
    P.solid(x - 0.16, x + 0.16, z - 0.1, z + 0.1);
  }
  T.planter(P, null, 66.5, 13.05, { w: 2.0, d: 0.5, colours: ['#e8c547', '#f0ece0'] });
  T.planter(P, null, 76.0, 13.05, { w: 2.0, d: 0.5, colours: ['#d7607a', '#f0ece0'] });
  // Chalk scribbles by the hopscotch: a sun, a cat, a row of five ticks.
  const hopSpot = cycle(W.HOPSCOTCH);
  spots.push({
    id: 'school:hopscotch',
    pos: new THREE.Vector3(HOP.x, 0.05, HOP.z),
    radius: 2.5,
    minDot: 0.7,
    label: W.LABELS.hopscotch,
    use() {
      if (io.flag?.('read:interview')) {
        say(W.HOPSCOTCH_KNOWN);
        io.clue?.('bronze.number');
        io.number?.('4001');
      } else say(hopSpot());
    },
  });
  // The rope: a line between the two turners' hands, swinging round.
  const ROPE_N = 16;
  const ropeGeo = new THREE.BufferGeometry();
  const ropePos = new Float32Array(ROPE_N * 3);
  ropeGeo.setAttribute('position', new THREE.BufferAttribute(ropePos, 3));
  const rope = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: '#d0443a' }));
  rope.name = 'schoolSide:rope';
  rope.frustumCulled = false;
  rope.visible = false;
  const groups = [rope];
  const rhyme = cycle(W.RHYME);
  const shy = cycle(W.KIDS_SHY);
  const kidsHours = () => isWorkday(day()) && minutes() >= KIDS.from && minutes() < KIDS.to;
  const st = { t: 0, kids: false, shyT: 0 };
  spots.push({
    id: 'school:rhyme',
    pos: new THREE.Vector3((KIDS.x0 + KIDS.x1) / 2, 1.0, KIDS.z),
    radius: 3.4,
    minDot: 0.6,
    label: () => (kidsHours() ? W.LABELS.rhyme : ''),
    use() {
      const p = io.player;
      if (p && Math.hypot(p.x - (KIDS.x0 + KIDS.x1) / 2, p.z - KIDS.z) < 1.4) {
        st.shyT = 4;
        say(shy());
      } else say(rhyme(), W.SPEAKER.kids);
    },
  });

  // --- The playing field --------------------------------------------------------------------------
  const green = '#4f6b57';
  const F = FIELD;
  T.fence(P, F.x0, F.z0, F.x1, F.z0, { kind: 'rail', h: 1.1, colour: green });
  T.fence(P, F.x1, F.z0, F.x1, F.z1, { kind: 'rail', h: 1.1, colour: green });
  T.fence(P, F.x0, F.z1, 74.8, F.z1, { kind: 'rail', h: 1.1, colour: green });
  T.fence(P, 77.2, F.z1, F.x1, F.z1, { kind: 'rail', h: 1.1, colour: green });
  T.fence(P, F.x0, F.z0, F.x0, -1.2, { kind: 'rail', h: 1.1, colour: green });
  T.fence(P, F.x0, 1.2, F.x0, F.z1, { kind: 'rail', h: 1.1, colour: green });
  // White lines: halfway, the centre circle, the boxes, and a running track round it all.
  const line = (x0, x1, z0, z1) => T.flat(P, 'plain', '#eeede6', x0, x1, z0, z1, 0.009);
  line(75.96, 76.04, -6.5, 6.5);
  line(66.5, 85.5, -6.54, -6.46);
  line(66.5, 85.5, 6.46, 6.54);
  line(66.46, 66.54, -6.5, 6.5);
  line(85.46, 85.54, -6.5, 6.5);
  for (const [x, s] of [[66.5, 1], [85.5, -1]]) {
    line(Math.min(x, x + s * 3), Math.max(x, x + s * 3), -3.54, -3.46);
    line(Math.min(x, x + s * 3), Math.max(x, x + s * 3), 3.46, 3.54);
    line(x + s * 3 - 0.04, x + s * 3 + 0.04, -3.5, 3.5);
  }
  T.put(P, 'plain', '#eeede6', new THREE.RingGeometry(1.92, 2.0, 40).rotateX(-Math.PI / 2).translate(76, 0.009, 0));
  function track(x0, x1, z0, z1, r) {
    line(x0 + r, x1 - r, z0 - 0.05, z0 + 0.05);
    line(x0 + r, x1 - r, z1 - 0.05, z1 + 0.05);
    line(x0 - 0.05, x0 + 0.05, z0 + r, z1 - r);
    line(x1 - 0.05, x1 + 0.05, z0 + r, z1 - r);
    const corners = [[x1 - r, z0 + r, 0], [x0 + r, z0 + r, Math.PI / 2], [x0 + r, z1 - r, Math.PI], [x1 - r, z1 - r, Math.PI * 1.5]];
    for (const [cx, cz, a] of corners) T.put(P, 'plain', '#eeede6', new THREE.RingGeometry(r - 0.05, r + 0.05, 10, 1, a, Math.PI / 2).rotateX(-Math.PI / 2).translate(cx, 0.009, cz));
  }
  track(65.2, 86.8, -8.4, 7.7, 3);
  track(64.1, 87.9, -9.5, 8.8, 4.1);
  line(70.0, 70.1, 7.7, 8.8); // the start line, which is the finish line

  // Goals: a white frame, a net of thin bars, side nets the ball cannot pass.
  const ballWalls = [];
  // A box goal: posts and crossbar, back posts, a roof of bars overhead, and nets of thin bars
  // on the sides and the back. Nothing inside it, so a player can stand in the goalmouth.
  function goal(x, s) {
    const back = x - s * GOAL.d;
    const H = GOAL.h;
    const hw = GOAL.w / 2;
    for (const z of [-hw, hw]) {
      T.rod(P, 'metal', '#f2f0ea', 0.05, H, x, H / 2, z, null, 8);
      T.rod(P, 'metal', '#d8d8d2', 0.03, H, back, H / 2, z, null, 6);
      T.box(P, 'metal', '#d8d8d2', GOAL.d, 0.03, 0.03, (x + back) / 2, H, z);
      T.box(P, 'metal', '#d8d8d2', GOAL.d, 0.03, 0.03, (x + back) / 2, 0.02, z);
      for (let k = 1; k < 4; k++) T.box(P, 'metal', '#c9c9c2', 0.012, H, 0.012, x - s * GOAL.d * (k / 4), H / 2, z);
      for (let k = 1; k < 7; k++) T.box(P, 'metal', '#c9c9c2', GOAL.d, 0.012, 0.012, (x + back) / 2, (H * k) / 7, z);
      P.solid(Math.min(x, back) - 0.05, Math.max(x, back) + 0.05, z - 0.05, z + 0.05);
      ballWalls.push({ minX: Math.min(x, back) - 0.05, maxX: Math.max(x, back) + 0.05, minZ: z - 0.05, maxZ: z + 0.05 });
    }
    T.bar(P, 'metal', '#f2f0ea', 0.05, [x, H, -hw], [x, H, hw]);
    T.box(P, 'metal', '#d8d8d2', 0.03, 0.03, GOAL.w, back, H, 0);
    T.box(P, 'metal', '#d8d8d2', 0.03, 0.03, GOAL.w, back, 0.02, 0);
    for (let k = -6; k <= 6; k++) T.box(P, 'metal', '#c9c9c2', 0.012, H, 0.012, back, H / 2, (k * GOAL.w) / 13);
    for (let k = 1; k < 7; k++) T.box(P, 'metal', '#c9c9c2', 0.012, 0.012, GOAL.w, back, (H * k) / 7, 0);
    for (let k = 1; k < 4; k++) T.box(P, 'metal', '#c9c9c2', 0.012, 0.012, GOAL.w, x - s * GOAL.d * (k / 4), H, 0);
    P.solid(back - 0.05, back + 0.05, -hw, hw);
    ballWalls.push({ minX: back - 0.05, maxX: back + 0.05, minZ: -hw, maxZ: hw });
  }
  goal(GOAL.west, 1);
  goal(GOAL.east, -1);
  // A water bottle by the east goal, a cone, a glove on the fence.
  T.rod(P, 'plain', '#4f7fa8', 0.04, 0.22, 87.2, 0.11, 2.2, null, 8);
  T.put(P, 'plain', '#e07b2f', new THREE.ConeGeometry(0.13, 0.3, 8).translate(68.2, 0.15, -6.8));
  T.box(P, 'cloth', '#c25a4a', 0.1, 0.16, 0.05, F.x0, 1.2, -4.8);
  const glove = cycle(W.GLOVE);
  spots.push({ id: 'school:glove', pos: new THREE.Vector3(F.x0, 1.2, -4.8), radius: 1.8, minDot: 0.8, label: W.LABELS.glove, use: () => say(glove()) });
  const trackLine = cycle(W.TRACK);
  spots.push({ id: 'school:track', pos: new THREE.Vector3(70.05, 0.05, 8.25), radius: 2.4, minDot: 0.75, label: W.LABELS.track, use: () => say(trackLine()) });

  // The scoreboard on two posts behind the halfway line: both numbers always the same.
  const SB = { x: 76, z: -9.95, y: 2.65, w: 3.2, h: 1.6 };
  for (const s of [-1, 1]) {
    T.box(P, 'metal', '#3d4446', 0.1, SB.y + SB.h / 2, 0.1, SB.x + s * (SB.w / 2 + 0.05), (SB.y + SB.h / 2) / 2, SB.z);
    P.solid(SB.x + s * (SB.w / 2 + 0.05) - 0.05, SB.x + s * (SB.w / 2 + 0.05) + 0.05, SB.z - 0.05, SB.z + 0.05);
    ballWalls.push({ minX: SB.x + s * (SB.w / 2 + 0.05) - 0.05, maxX: SB.x + s * (SB.w / 2 + 0.05) + 0.05, minZ: SB.z - 0.05, maxZ: SB.z + 0.05 });
  }
  T.box(P, 'metal', '#2b3231', SB.w + 0.16, SB.h + 0.16, 0.08, SB.x, SB.y, SB.z - 0.05);
  T.box(P, 'metal', '#2b3231', SB.w + 0.3, 0.06, 0.3, SB.x, SB.y + SB.h / 2 + 0.1, SB.z);
  const board = scoreTexture();
  let score = 12;
  board.draw(score);
  P.sign(board.tex, SB.w, SB.h, SB.x, SB.y, SB.z + 0.002, 0, { basic: true, color: '#d8d8d8' }).name = 'schoolSide:scoreboard';
  const scoreLine = cycle(W.SCORE.lines);
  spots.push({
    id: 'school:score',
    pos: new THREE.Vector3(SB.x, SB.y, SB.z),
    radius: 7,
    minDot: 0.9,
    label: W.LABELS.score,
    use: () => io.read?.({ kind: 'sign', title: W.SCORE.title, lines: scoreLine().map((s) => s.replaceAll('{n}', String(score))) }),
  });

  // The shed by the south-east corner, its door on the west side.
  const shedM = kit.frame(85.2, 11.7, -Math.PI / 2); // front faces west
  T.box(P, 'wood', '#7d8f74', 3.0, 2.3, 3.6, 0, 1.15, -1.8, shedM);
  T.roof(P, shedM, { w: 3.0, d: 3.6, h: 2.3, kind: 'shed', rise: 0.5, colour: '#5b5f63', gable: '#7d8f74', gableKind: 'wood', trim: '#e7e2d3' });
  for (let i = -6; i <= 6; i++) T.box(P, 'wood', '#6e8066', 0.03, 2.3, 0.02, i * 0.23, 1.15, 0.005, shedM);
  P.solid(85.13, 88.8, 10.2, 13.2);
  P.footprint(85.2, 88.8, 10.2, 13.2);
  T.box(P, 'wood', '#5f6f57', 1.0, 2.0, 0.05, 0, 1.0, 0.03, shedM);
  T.box(P, 'metal', '#3d4144', 0.05, 0.16, 0.05, 0.38, 1.05, 0.07, shedM);
  T.signBoard(P, shedM, W.SIGNS.shed, { y: 2.12, w: 1.2, h: 0.24, bg: '#e7e2d3', fg: '#3d4a3a', px: 256 });
  const shed = cycle(W.SHED);
  spots.push({ id: 'school:shed', pos: kit.worldOf(shedM, 0, 1.2, 0.1), radius: 2.0, minDot: 0.75, label: W.LABELS.shed, use: () => {
    io.sound?.rattle?.();
    say(shed());
  } });

  // The drinking fountain by the field's gate.
  const FX = 61.9;
  const FZ = 1.8;
  T.box(P, 'stone', '#b8b2a5', 0.42, 0.9, 0.42, FX, 0.45, FZ);
  T.rod(P, 'stone', '#c9c3b6', 0.3, 0.1, FX, 0.95, FZ, null, 14, 0.24);
  T.rod(P, 'metal', '#8c9195', 0.025, 0.14, FX, 1.05, FZ, null, 6);
  T.box(P, 'metal', '#8c9195', 0.08, 0.08, 0.06, FX - 0.22, 0.78, FZ);
  P.solid(FX - 0.3, FX + 0.3, FZ - 0.3, FZ + 0.3);
  const fountain = cycle(W.FOUNTAIN);
  spots.push({ id: 'school:fountain', pos: new THREE.Vector3(FX, 1.0, FZ), radius: 1.8, minDot: 0.75, label: W.LABELS.fountain, use: () => {
    io.sound?.click?.();
    say(fountain());
  } });
  T.tree(P, 62.3, 12.6, { kind: 'round', h: 5.6, seed: 7 });
  T.tree(P, 71.0, 12.7, { kind: 'round', h: 5.2, seed: 8 });
  T.tree(P, 80.5, 12.7, { kind: 'pollard', h: 4.8, seed: 2 });
  T.tufts(P, F.x0 + 0.1, F.x1 - 0.1, F.z0 + 0.1, F.z0 + 0.8, { n: 60, seed: 5 });
  T.tufts(P, F.x0 + 0.1, F.x1 - 0.1, F.z1 - 0.8, F.z1 - 0.1, { n: 60, seed: 6 });

  // --- Where the player may go ---------------------------------------------------------------------
  P.walk(37.5, 70.5, -12.9, 14.5);
  P.walk(70.5, 90.5, -13.5, 14.5);

  // --- The ball -------------------------------------------------------------------------------------
  const ballTex = (() => {
    const [c, g] = makeCanvas(128, 64);
    g.fillStyle = '#f2f0ea';
    g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#2a2c30';
    for (let i = 0; i < 6; i++) g.fillRect(i * 22 + 4, (i % 2) * 28 + 6, 12, 14);
    return toTexture(c);
  })();
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 14, 10), kit.lambert('#ffffff', { map: kit.keepTex(ballTex) }));
  ballMesh.name = 'fieldBall';
  groups.push(ballMesh);
  const ball = { x: 76, z: 0, vx: 0, vz: 0, r: BALL_R };
  const bounds = { minX: F.x0 + 0.06 + BALL_R, maxX: F.x1 - 0.06 - BALL_R, minZ: F.z0 + 0.06 + BALL_R, maxZ: F.z1 - 0.06 - BALL_R };
  const ballPos = new THREE.Vector3(ball.x, BALL_R, ball.z);
  const pl = { x: 0, z: 0, vx: 0, vz: 0, ok: false };
  const stepOpts = { bounds, obstacles: ballWalls, player: null };
  const qa = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  const armed = { west: true, east: true };
  const goalLine = cycle(W.GOAL);
  let kickCool = 0;
  function kick(speed) {
    let dx = ball.x - pl.x;
    let dz = ball.z - pl.z;
    let d = Math.hypot(dx, dz);
    if (!pl.ok || d < 1e-3) {
      const a = (io.rng?.() ?? rng()) * Math.PI * 2;
      dx = Math.cos(a);
      dz = Math.sin(a);
      d = 1;
    }
    ball.vx = (dx / d) * speed;
    ball.vz = (dz / d) * speed;
    io.sound?.kick?.();
    kickCool = 0.4;
  }
  function scored() {
    score += 1;
    board.draw(score);
    io.sound?.chime?.();
    say(goalLine());
  }
  spots.push({
    id: 'school:ball',
    pos: ballPos,
    radius: 2.0,
    minDot: 0.7,
    label: W.LABELS.ball,
    use() {
      const p = io.player;
      if (p && Number.isFinite(p.x)) {
        pl.x = p.x;
        pl.z = p.z;
        pl.ok = true;
      }
      kick(6 + (io.rng?.() ?? rng()) * 2.5);
    },
  });

  // --- The three second graders -------------------------------------------------------------------
  const KX = (KIDS.x0 + KIDS.x1) / 2;
  const kids = [
    { id: 'schoolSide:kidA', look: 41, x: KIDS.x0, z: KIDS.z, yaw: -Math.PI / 2, job: 'turn' },
    { id: 'schoolSide:kidB', look: 47, x: KIDS.x1, z: KIDS.z, yaw: Math.PI / 2, job: 'turn' },
    { id: 'schoolSide:kidC', look: 53, x: KX, z: KIDS.z, yaw: Math.PI, job: 'jump' },
  ];
  const people = kids.map((k) => ({
    id: k.id,
    kind: 'skipper',
    opts: { ...PEOPLE.child(k.look) },
    character: 'secondGrader',
    role: 'child',
    place: 'schoolSide',
    errand: 'play',
    talk: true,
    box: null,
    carry: null,
    start(a) {
      if (!a.hidden) a.y = 0;
      k.a = a;
    },
    drive(a, dt, tl) {
      k.a = a;
      const want = kidsHours();
      if (a.hidden) {
        if (want && (!tl.inView(k.x, k.z, 0.2) || tl.distP(k.x, k.z) > 45)) tl.show(a, k.x, k.z, k.yaw);
        return;
      }
      if (!want) {
        a.y = 0;
        if (!tl.inView(a.x, a.z, 0.2) || tl.distP(a.x, a.z) > 45) tl.hide(a);
        return;
      }
      a.yawT = k.yaw;
      const turning = st.shyT <= 0;
      if (k.job === 'turn') {
        tl.raise(a, k.yaw < 0 ? 'R' : 'L', turning ? 0.45 + 0.18 * Math.sin(st.t * 10) : 0.3, turning ? 0.1 * Math.cos(st.t * 10) : 0);
      } else {
        a.y = turning ? Math.max(0, Math.sin(st.t * 10 - 1.2)) * 0.22 : 0;
        if (!turning) tl.lookAtPlayer(a, false);
      }
    },
  }));

  // --- Update ---------------------------------------------------------------------------------------
  let havePrev = false;
  function update(dt, player, now = {}) {
    dt = Math.min(0.1, Math.max(0, Number.isFinite(dt) ? dt : 0));
    st.t += dt;
    st.shyT -= dt;
    const ok = player && Number.isFinite(player.x) && Number.isFinite(player.z);
    if (ok && havePrev && dt > 0) {
      const vx = (player.x - pl.x) / dt;
      const vz = (player.z - pl.z) / dt;
      const fast = Math.hypot(vx, vz) > 12;
      pl.vx = fast ? 0 : vx;
      pl.vz = fast ? 0 : vz;
    } else {
      pl.vx = 0;
      pl.vz = 0;
    }
    if (ok) {
      pl.x = player.x;
      pl.z = player.z;
      pl.ok = true;
      havePrev = true;
    }
    const near = ok && Math.abs(pl.x - 64) < 60 && Math.abs(pl.z) < 60;
    // The rope, while the children are out and somebody is near enough to see it.
    const m = Number.isFinite(now.minutes) ? now.minutes : minutes();
    const d = Number.isFinite(now.day) ? now.day : day();
    st.kids = isWorkday(d) && m >= KIDS.from && m < KIDS.to;
    const shown = kids.every((k) => k.a ? !k.a.hidden : st.kids);
    rope.visible = near && st.kids && shown;
    if (rope.visible) {
      const th = st.shyT > 0 ? Math.PI : st.t * 10;
      const ax = KIDS.x0 + 0.32;
      const bx = KIDS.x1 - 0.32;
      for (let i = 0; i < ROPE_N; i++) {
        const u = i / (ROPE_N - 1);
        const r = Math.sin(Math.PI * u) * (st.shyT > 0 ? 0.85 : 0.95);
        ropePos[i * 3] = ax + (bx - ax) * u;
        ropePos[i * 3 + 1] = Math.max(0.015, 0.92 + Math.cos(th) * r);
        ropePos[i * 3 + 2] = KIDS.z + Math.sin(th) * r * 0.45;
      }
      ropeGeo.attributes.position.needsUpdate = true;
    }
    // The ball.
    kickCool -= dt;
    const moving = ball.vx !== 0 || ball.vz !== 0;
    if (!near && !moving) return;
    const ox = ball.x;
    const oz = ball.z;
    stepOpts.player = ok ? pl : null;
    const hit = stepBall(ball, dt, stepOpts);
    if (hit > 1.5 && kickCool <= 0) {
      io.sound?.kick?.();
      kickCool = 0.4;
    }
    // The net takes the pace off a ball going into it.
    const inNet = Math.abs(ball.z) < GOAL.w / 2 && ((ball.x < GOAL.west && ball.vx < 0) || (ball.x > GOAL.east && ball.vx > 0));
    if (inNet) {
      const k = Math.max(0, 1 - 10 * dt);
      ball.vx *= k;
      ball.vz *= k;
    }
    if (Math.hypot(ball.vx, ball.vz) < 0.02) {
      ball.vx = 0;
      ball.vz = 0;
    }
    const inMouth = Math.abs(ball.z) < GOAL.w / 2 - 0.05;
    if (armed.west && inMouth && ball.x < GOAL.west - BALL_R) {
      armed.west = false;
      scored();
    }
    if (armed.east && inMouth && ball.x > GOAL.east + BALL_R) {
      armed.east = false;
      scored();
    }
    if (ball.x > GOAL.west + 1.5) armed.west = true;
    if (ball.x < GOAL.east - 1.5) armed.east = true;
    const mx = ball.x - ox;
    const mz = ball.z - oz;
    const dd = Math.hypot(mx, mz);
    if (dd > 1e-5) {
      axis.set(mz / dd, 0, -mx / dd);
      qa.setFromAxisAngle(axis, dd / BALL_R);
      ballMesh.quaternion.premultiply(qa);
    }
    ballPos.set(ball.x, BALL_R, ball.z);
    ballMesh.position.copy(ballPos);
  }
  ballMesh.position.copy(ballPos);

  function reset({ fresh = false } = {}) {
    st.shyT = 0;
    if (fresh) {
      // Overnight the ball has been put back on the spot by somebody.
      ball.x = 76;
      ball.z = 0;
      ball.vx = 0;
      ball.vz = 0;
      armed.west = armed.east = true;
      ballPos.set(ball.x, BALL_R, ball.z);
      ballMesh.position.copy(ballPos);
    }
  }

  P.finish();
  return {
    parts: [P],
    groups,
    spots,
    people,
    bays: bays.map((b) => ({ x: b.x, z: b.z, yaw: b.yaw })),
    anchors: {
      'school:field': new THREE.Vector3(76, 1.6, 0),
      'school:playground': new THREE.Vector3(KX, 1.0, KIDS.z),
      'school:hopscotch': new THREE.Vector3(HOP.x, 0.1, HOP.z),
      'school:carPark': new THREE.Vector3(48, 1.0, -4.4),
    },
    paths: {
      nodes: {
        'schoolSide:a': { x: 42.3, z: 13.0 },
        'schoolSide:b': { x: 42.3, z: -4.4 },
        'schoolSide:c': { x: 60.6, z: -4.4 },
        'schoolSide:d': { x: 60.6, z: -11.6 },
        'schoolSide:e': { x: 89.0, z: -11.6 },
        'schoolSide:f': { x: 60.6, z: 11.2 },
        'schoolSide:g': { x: 84.0, z: 13.0 },
        'schoolSide:g1': { x: 84.0, z: 11.2 },
        'schoolSide:h': { x: 51.0, z: 13.0 },
      },
      edges: [
        ['schoolSide:a', 'schoolSide:b'], ['schoolSide:b', 'schoolSide:c'], ['schoolSide:c', 'schoolSide:d'], ['schoolSide:d', 'schoolSide:e'],
        ['schoolSide:c', 'schoolSide:f'], ['schoolSide:f', 'schoolSide:g1'], ['schoolSide:g1', 'schoolSide:g'], ['schoolSide:f', 'schoolSide:h'],
      ],
      joins: ['schoolSide:a', 'schoolSide:e', 'schoolSide:g', 'schoolSide:h'],
    },
    update,
    reset,
    ball,
    score: () => score,
  };
}
