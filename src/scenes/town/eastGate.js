import * as THREE from 'three';
import { makeCanvas, toTexture, FONT, seededRandom } from '../props/cityKit.js';
import { PEOPLE } from '../props/people.js';
import * as W from '../../data/town/eastGate.js';

// Two places by the East Gate.
//
// buildTerminus: the coach terminus behind the school (LOTS.terminus, x 70.5..89.5, z -40.5..-12.5).
//   A low glazed hall against the school's back wall (x 70.8..77.4, z -33..-18) with its front to
//   the east: seats bolted in rows facing the departures board, a ticket window, a vending machine,
//   left-luggage lockers. A platform under a canopy, then two grey coaches nose-in in their bays.
//   Every coach leaves from here and arrives here.
// buildGate: the strip along the wall (LOTS.gate, x 100.5..112, z -40.5..53.5). North of the gate
//   road (z -23): a waiting area, the guard's booth, the barrier, the gate itself (x 111.4..112).
//   South of it: a gravel path along the wall to z 53 with what people have left by it.
//
// The wall itself (x 112, and z -41 behind the terminus) is the lead's: this assumes its inner face
// is at x 111.4 and z -40.5, and puts a low footing along it.

const cycle = (list) => {
  let i = 0;
  return () => list[i++ % list.length];
};
const LAST = 19 * 60; // the last coach
const OPENS = 6 * 60;

function plate(lines, w, h, { bg = '#f2f0ea', fg = '#24262a', first = 0.3, rest = 0.62, border = true, font = FONT } = {}) {
  const [c, g] = makeCanvas(w, h);
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
  } else g.clearRect(0, 0, w, h);
  if (border) {
    g.strokeStyle = fg;
    g.lineWidth = Math.max(3, h * 0.015);
    g.strokeRect(g.lineWidth * 2, g.lineWidth * 2, w - g.lineWidth * 4, h - g.lineWidth * 4);
  }
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((s, i) => {
    let px = Math.round(h * first * (i === 0 ? 1 : rest));
    g.font = `bold ${px}px ${font}`;
    while (px > 8 && g.measureText(s).width > w * 0.88) {
      px -= 2;
      g.font = `bold ${px}px ${font}`;
    }
    g.fillText(s, w / 2, (h * (i + 0.5)) / n);
  });
  return toTexture(c);
}

// --- The coach terminus --------------------------------------------------------------------------------

function boardTexture() {
  const [c, g] = makeCanvas(1024, 384);
  g.fillStyle = '#121416';
  g.fillRect(0, 0, 1024, 384);
  g.fillStyle = '#f0b43c';
  g.textBaseline = 'middle';
  g.font = `bold 38px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(W.BOARD.title, 30, 36);
  const cols = [30, 190, 700, 840];
  g.font = `bold 24px ${FONT}`;
  g.fillStyle = '#9a8a62';
  W.BOARD.head.forEach((s, i) => g.fillText(s, cols[i], 82));
  g.font = `bold 34px ${FONT}`;
  W.BOARD.rows.forEach((r, j) => {
    g.fillStyle = j === W.BOARD.rows.length - 1 ? '#f6d68a' : '#f0b43c';
    r.forEach((s, i) => g.fillText(s, cols[i], 128 + j * 44));
  });
  g.fillStyle = '#9a8a62';
  g.font = `bold 22px ${FONT}`;
  g.fillText(W.BOARD.arrivals, 30, 356);
  return toTexture(c);
}

// A coach, nose to the west, in the frame of its middle (local -Z forward, +X its right side).
function coach(T, P, kit, x, z) {
  const m = kit.frame(x, z, Math.PI / 2);
  const L = 9;
  const Wd = 2.5;
  const body = '#8f9599';
  T.box(P, 'metal', body, Wd, 2.75, L, 0, 0.45 + 1.375, 0, m);
  T.box(P, 'metal', '#a3a8ab', Wd - 0.1, 0.12, L - 0.2, 0, 3.26, 0, m); // roof
  T.box(P, 'metal', '#3a3e42', Wd - 0.06, 0.35, L - 0.3, 0, 0.42, 0, m); // skirt
  for (const s of [-1, 1]) {
    T.put(P, 'plain', '#2b3136', new THREE.PlaneGeometry(L - 1.4, 1.0).rotateY((s * Math.PI) / 2).translate(s * (Wd / 2 + 0.006), 2.25, 0.35), m);
    T.box(P, 'metal', '#6f7579', 0.02, 0.08, L - 0.2, s * (Wd / 2 + 0.01), 1.4, 0, m); // a stripe
    for (const wz of [-2.85, 2.7]) {
      T.put(P, 'plain', '#1c1e20', new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14).rotateZ(Math.PI / 2).translate(s * (Wd / 2 - 0.12), 0.5, wz), m);
      T.put(P, 'metal', '#a9adb0', new THREE.CylinderGeometry(0.24, 0.24, 0.02, 10).rotateZ(Math.PI / 2).translate(s * (Wd / 2 + 0.035), 0.5, wz), m);
    }
  }
  T.put(P, 'plain', '#2b3136', new THREE.PlaneGeometry(Wd - 0.2, 1.35).rotateY(Math.PI).translate(0, 2.2, -L / 2 - 0.006), m); // windscreen
  T.put(P, 'glow', '#d9c98f', new THREE.PlaneGeometry(1.7, 0.26).rotateY(Math.PI).translate(0, 3.0, -L / 2 - 0.008), m); // destination blind
  T.box(P, 'metal', '#5d6266', Wd, 0.25, 0.12, 0, 0.6, -L / 2 - 0.04, m); // bumper
  T.box(P, 'metal', '#5d6266', Wd, 0.25, 0.12, 0, 0.6, L / 2 + 0.04, m);
  T.put(P, 'plain', '#2b3136', new THREE.PlaneGeometry(1.1, 0.6).translate(0, 2.4, L / 2 + 0.006), m); // rear window
  T.put(P, 'glow', '#e8e2cf', new THREE.PlaneGeometry(0.3, 0.14).rotateY(Math.PI).translate(-0.85, 0.95, -L / 2 - 0.008), m);
  T.put(P, 'glow', '#e8e2cf', new THREE.PlaneGeometry(0.3, 0.14).rotateY(Math.PI).translate(0.85, 0.95, -L / 2 - 0.008), m);
  for (const s of [-1, 1]) T.put(P, 'glow', '#b8352c', new THREE.PlaneGeometry(0.22, 0.32).translate(s * 0.95, 1.0, L / 2 + 0.105), m); // rear lights
  // The door, on the right at the front; mirrors on stalks.
  T.box(P, 'plain', '#2f3438', 0.03, 2.35, 0.95, Wd / 2 + 0.01, 1.62, -3.55, m);
  T.box(P, 'metal', '#5d6266', 0.03, 0.04, 0.95, Wd / 2 + 0.03, 1.62, -3.55, m);
  for (const s of [-1, 1]) {
    T.bar(P, 'metal', '#3a3e42', 0.025, [s * Wd * 0.5, 2.9, -L / 2], [s * (Wd * 0.5 + 0.25), 2.7, -L / 2 - 0.35], m);
    T.box(P, 'metal', '#3a3e42', 0.08, 0.32, 0.16, s * (Wd * 0.5 + 0.26), 2.45, -L / 2 - 0.38, m);
  }
  P.solid(x - L / 2 - 0.1, x + L / 2 + 0.1, z - Wd / 2 - 0.04, z + Wd / 2 + 0.04);
  return { m, door: kit.worldOf(m, Wd / 2 + 0.05, 1.5, -3.55) };
}

export function buildTerminus(kit, { io = {}, rng = Math.random, tools: T } = {}) {
  const P = kit.part('terminus');
  const spots = [];
  const minutes = () => (Number.isFinite(io.minutes?.()) ? io.minutes() : 720);
  const say = (text, who = '') => text && io.say?.(text, who);
  const S = W.TERMINUS_SIGNS;
  const LB = W.TERMINUS_LABELS;

  // Ground: platform, the coaches' apron, a forecourt by the road.
  P.paving(70.5, 80.45, -40.2, -12.5);
  T.flat(P, 'asphalt', '#5c5f63', 80.45, 89.5, -40.2, -21.3, 0.004);
  P.paving(80.45, 89.5, -21.3, -12.5);
  T.box(P, 'stone', '#cfcbc0', 0.16, 0.12, 27.7, 80.45, 0.06, -26.35); // the platform's edge
  T.flat(P, 'plain', '#d9b341', 79.86, 80.0, -40.2, -12.5, 0.011); // keep behind the yellow line
  const bays = T.bays(P, { x: 84.95, z: -21.5, yaw: Math.PI / 2, n: 2, w: 4.2, l: 9.1 });
  T.flat(P, 'plain', '#3f4246', 86.5, 88.0, -24.6, -22.6, 0.0105); // oil under the engines
  T.flat(P, 'plain', '#3f4246', 86.6, 87.9, -28.9, -26.8, 0.0105);
  // A low footing along the wall behind, with weeds.
  T.box(P, 'concrete', '#a9a69e', 19, 0.32, 0.3, 80, 0.16, -40.35);
  P.solid(70.5, 89.5, -40.5, -40.2);
  T.tufts(P, 70.8, 89.3, -40.15, -39.6, { n: 70, seed: 21 });
  T.tufts(P, 80.6, 89.3, -40.1, -38.0, { n: 30, seed: 22, colour: '#7b8f62' });
  // A fence on the school's side where the hall does not reach.
  T.fence(P, 70.7, -40.2, 70.7, -33.15, { kind: 'board', h: 1.8, colour: '#9a9488' });
  T.fence(P, 70.7, -17.85, 70.7, -12.6, { kind: 'board', h: 1.8, colour: '#9a9488' });

  // --- The hall ---
  const hm = kit.frame(77.4, -25.5, Math.PI / 2); // local x runs north (-Z), local -z runs west
  T.room(P, hm, {
    w: 15, d: 6.6, h: 3.3, t: 0.2, doorX: 0, doorW: 1.8, doorH: 2.4,
    windows: [{ x: -4.5, w: 4.6, y: 1.6, h: 2.2 }, { x: 4.5, w: 4.6, y: 1.6, h: 2.2 }],
    wall: '#bfc4c4', kind: 'concrete', inside: '#e4e3dc', floor: '#b9b5ab', floorKind: 'stone', ceiling: '#ecebe5',
    trim: '#7c8488', plinth: '#8d9294', roof: 'flat', roofColour: '#8a8f92', bars: 3,
  });
  P.solid(77.4, 77.53, -32.38, -27.62); // the outside sills of the two big windows
  P.solid(77.4, 77.53, -23.38, -18.62);
  // The canopy over the platform.
  T.box(P, 'metal', '#7c8488', 3.0, 0.14, 15.8, 78.9, 3.08, -25.5);
  T.box(P, 'metal', '#5f676b', 0.08, 0.32, 15.8, 80.38, 3.0, -25.5);
  for (const z of [-33.1, -28.0, -23.0, -17.9]) {
    T.box(P, 'metal', '#5f676b', 0.1, 3.0, 0.1, 80.2, 1.5, z);
    P.solid(80.15, 80.25, z - 0.05, z + 0.05);
  }
  P.sign(plate([S.hall], 512, 64, { bg: '#2c3438', fg: '#e8e6de', border: false, first: 0.6 }), 4.6, 0.3, 80.43, 3.0, -25.5, Math.PI / 2).name = 'terminus:name';
  for (const [b, label] of [[bays[0], S.bayA], [bays[1], S.bayB]]) {
    P.sign(plate([label], 256, 96, { bg: '#e8e6de', fg: '#2c3438', first: 0.55 }), 0.6, 0.22, 80.12, 2.6, b.z, Math.PI / 2).name = `terminus:${label}`;
  }

  // Seats in four blocks, bolted to the floor, all facing the board on the back wall.
  for (const x of [73.2, 75.0]) {
    for (const [z0, z1] of [[-31.7, -26.9], [-24.1, -19.3]]) {
      const n = Math.round((z1 - z0) / 0.6);
      for (let i = 0; i < n; i++) {
        const z = z0 + (i + 0.5) * ((z1 - z0) / n);
        T.box(P, 'plain', '#5d7686', 0.44, 0.05, 0.5, x, 0.45, z);
        T.box(P, 'plain', '#5d7686', 0.04, 0.42, 0.5, x + 0.21, 0.7, z);
      }
      T.box(P, 'metal', '#4a4f53', 0.08, 0.06, z1 - z0, x, 0.4, (z0 + z1) / 2);
      for (const z of [z0 + 0.1, z1 - 0.1]) T.box(P, 'metal', '#4a4f53', 0.36, 0.4, 0.05, x, 0.2, z);
      P.solid(x - 0.23, x + 0.24, z0, z1);
    }
  }
  // Strip lights down the ceiling.
  for (const x of [72.6, 75.6]) for (const z of [-30.5, -25.5, -20.5]) T.box(P, 'glow', '#f4f1e6', 0.25, 0.05, 2.2, x, 3.25, z);
  // A newspaper left on a seat; a paper cup under one.
  T.box(P, 'plain', '#e6e2d6', 0.3, 0.015, 0.4, 73.2, 0.48, -21.4);
  T.rod(P, 'plain', '#efece2', 0.035, 0.1, 75.1, 0.05, -29.9, null, 8);
  // The departures board, high on the back wall.
  T.box(P, 'metal', '#2a2d30', 0.12, 1.2, 3.1, 71.06, 2.45, -25.5);
  P.sign(boardTexture(), 2.85, 1.07, 71.125, 2.45, -25.5, Math.PI / 2, { basic: true, color: '#e8e8e8' }).name = 'terminus:board';
  const boardLine = cycle(W.BOARD.read);
  spots.push({
    id: 'terminus:board',
    pos: new THREE.Vector3(71.15, 2.45, -25.5),
    radius: 4.8,
    minDot: 0.82,
    label: LB.board,
    use() {
      io.read?.({ kind: 'screen', title: W.BOARD.title, lines: [...W.BOARD.rows.map((r) => r.filter(Boolean).join('   ')), W.BOARD.arrivals, '', boardLine()] });
      io.clue?.('leave.coach');
    },
  });
  // The seats.
  const seat = cycle(W.SEATS);
  spots.push({
    id: 'terminus:seats',
    pos: new THREE.Vector3(74.1, 0.7, -25.5),
    radius: 2.2,
    minDot: 0.6,
    label: LB.seats,
    use() {
      const s = seat();
      io.wait?.({ text: s.text, minutes: s.minutes });
    },
  });

  // The ticket window, boxed into the north-west corner.
  const TW = { x0: 71.0, x1: 74.2, z0: -32.8, z1: -31.4 };
  T.box(P, 'wood', '#7d6c58', TW.x1 - TW.x0, 1.05, 0.5, (TW.x0 + TW.x1) / 2, 0.525, TW.z1 - 0.25);
  T.box(P, 'stone', '#d6d1c4', TW.x1 - TW.x0 + 0.04, 0.05, 0.62, (TW.x0 + TW.x1) / 2, 1.07, TW.z1 - 0.28);
  T.box(P, 'lit', '#cfd3d0', 0.1, 3.1, TW.z1 - TW.z0, TW.x1 - 0.05, 1.55, (TW.z0 + TW.z1) / 2); // the side wall
  T.box(P, 'lit', '#cfd3d0', TW.x1 - TW.x0, 1.05, 0.08, (TW.x0 + TW.x1) / 2, 2.6, TW.z1 - 0.04); // above the glass
  for (const x of [TW.x0 + 0.05, 72.6, TW.x1 - 0.1]) T.box(P, 'wood', '#5c4d3d', 0.06, 1.0, 0.06, x, 1.6, TW.z1 - 0.04);
  T.put(P, 'glass', '#5a6670', new THREE.PlaneGeometry(TW.x1 - TW.x0 - 0.2, 0.98).translate((TW.x0 + TW.x1) / 2, 1.6, TW.z1 - 0.06));
  T.box(P, 'cloth', '#aa9a78', 1.3, 0.55, 0.02, 72.0, 1.83, TW.z1 - 0.08); // a blind, half down
  T.box(P, 'metal', '#c4a24a', 0.08, 0.05, 0.08, 73.4, 1.12, TW.z1 - 0.1); // the bell
  P.sign(plate([S.tickets], 256, 64, { bg: '#2c3438', fg: '#e8e6de', border: false, first: 0.6 }), 1.1, 0.27, 72.6, 2.6, TW.z1 + 0.005, 0).name = 'terminus:tickets';
  P.solid(TW.x0, TW.x1, TW.z0, TW.z1);
  const bell = cycle(W.TICKETS.bell);
  spots.push({
    id: 'terminus:ticket',
    pos: new THREE.Vector3(72.6, 1.4, TW.z1),
    radius: 2.2,
    minDot: 0.7,
    label: LB.ticket,
    use() {
      const m = minutes();
      if (m < OPENS || m >= LAST + 30) {
        say(W.TICKETS.closed);
        return;
      }
      if (io.flag?.('coach:ticket')) {
        say(W.TICKETS.again);
        return;
      }
      say(bell());
      io.sound?.ring?.();
      const credits = Number(io.credits?.() ?? 0);
      const off = m >= LAST ? W.TICKETS.gone : credits < 60 ? W.TICKETS.short : '';
      io.choose?.({
        title: W.TICKETS.title,
        lines: W.TICKETS.lines,
        options: [
          { id: 'seat', label: W.TICKETS.seat, note: W.TICKETS.seatNote, off },
          { id: 'none', label: W.TICKETS.none },
        ],
        onPick(id) {
          if (id !== 'seat') return;
          if (minutes() >= LAST || !io.spend?.(60)) return;
          io.flag?.('coach:ticket', true);
          io.sound?.paper?.();
          say(W.TICKETS.bought[0]);
        },
      });
    },
  });

  // The vending machine and the lockers along the south wall.
  T.box(P, 'metal', '#8a2f2b', 0.95, 1.85, 0.75, 71.85, 0.925, -18.6);
  T.put(P, 'glow', '#e9e2c8', new THREE.PlaneGeometry(0.6, 1.0).rotateY(Math.PI).translate(71.75, 1.15, -18.98));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) T.box(P, 'plain', ['#c89a5a', '#d6c9a6', '#b8a07a'][(r + c) % 3], 0.14, 0.12, 0.04, 71.57 + c * 0.18, 0.78 + r * 0.25, -19.0);
  T.box(P, 'plain', '#2a2c30', 0.18, 0.08, 0.03, 71.82, 0.35, -18.99);
  for (const [i, y] of [[0, 1.25], [1, 1.05]]) T.box(P, 'plain', i ? '#3a6a8a' : '#c0463a', 0.08, 0.08, 0.03, 72.18, y, -18.99);
  P.solid(71.35, 72.35, -18.98, -18.2);
  T.put(P, 'plain', '#dbd2b8', new THREE.PlaneGeometry(0.5, 0.12).rotateY(Math.PI).translate(71.75, 1.72, -18.985));
  const lm = kit.frame(75.1, -18.65, Math.PI); // the lockers' front faces north
  for (let i = 0; i < 4; i++) {
    T.cupboard(P, lm, -1.35 + i * 0.9, 0, { w: 0.9, h: 1.9, d: 0.45, colour: '#9aa3a6', doors: 2 });
    for (const y of [0.64, 1.27]) T.box(P, 'metal', '#7c8487', 0.86, 0.02, 0.03, -1.35 + i * 0.9, y, 0.02, lm);
  }
  P.sign(plate([S.lockers], 256, 48, { bg: '#e8e6de', fg: '#2c3438', border: false, first: 0.6 }), 1.2, 0.22, 75.1, 2.1, -18.66, Math.PI).name = 'terminus:lockers';
  const vend = cycle(W.VENDING.got);
  spots.push({
    id: 'terminus:vending',
    pos: new THREE.Vector3(71.85, 1.2, -19.0),
    radius: 2.0,
    minDot: 0.7,
    label: LB.vending,
    use() {
      const short = Number(io.credits?.() ?? 0) < 1 ? W.VENDING.short : '';
      io.choose?.({
        title: W.VENDING.title,
        lines: W.VENDING.lines,
        options: [
          { id: 'a', label: W.VENDING.a, note: W.VENDING.note, off: short },
          { id: 'b', label: W.VENDING.b, note: W.VENDING.note, off: short },
        ],
        onPick(id) {
          if (!id) return;
          if (!io.spend?.(1)) {
            say(W.VENDING.none);
            return;
          }
          io.bag?.add?.('bun');
          io.sound?.click?.();
          say(vend());
        },
      });
    },
  });
  const locker = cycle(W.LOCKERS);
  spots.push({ id: 'terminus:lockers', pos: new THREE.Vector3(75.1, 1.2, -18.7), radius: 2.0, minDot: 0.6, label: LB.lockers, use: () => {
    io.sound?.rattle?.();
    say(locker());
  } });

  // The timetable on the front wall, south of the door.
  T.box(P, 'wood', '#5c4d3d', 0.04, 0.9, 0.7, 77.42, 1.5, -27.05);
  P.sign(plate([W.TIMETABLE.title, ...W.TIMETABLE.lines], 256, 320, { first: 0.13, rest: 0.6 }), 0.62, 0.8, 77.45, 1.5, -27.05, Math.PI / 2).name = 'terminus:timetable';
  P.solid(77.4, 77.47, -27.4, -26.7);
  spots.push({ id: 'terminus:timetable', pos: new THREE.Vector3(77.45, 1.5, -27.05), radius: 2.0, minDot: 0.75, label: LB.timetable, use: () => io.read?.({ kind: 'paper', title: W.TIMETABLE.title, lines: W.TIMETABLE.lines }) });

  // The coaches.
  const c1 = coach(T, P, kit, bays[0].x, bays[0].z);
  const c2 = coach(T, P, kit, bays[1].x, bays[1].z);
  const noTicket = cycle(W.COACH.noTicket);
  const other = cycle(W.COACH.other);
  spots.push({
    id: 'terminus:coach',
    pos: c1.door,
    radius: 2.2,
    minDot: 0.7,
    label: () => (io.flag?.('coach:ticket') && minutes() < LAST ? W.COACH.board : W.COACH.look),
    use() {
      if (io.flag?.('coach:ticket')) {
        if (minutes() < LAST) {
          io.sound?.doorShut?.();
          io.ending?.('bus');
        } else say(W.COACH.late);
        return;
      }
      say(noTicket());
    },
  });
  spots.push({ id: 'terminus:coach2', pos: c2.door, radius: 2.2, minDot: 0.7, label: W.COACH.look, use: () => say(other()) });

  // Outside: a bench facing the coaches, bins, a tree by the school.
  P.bench(78.5, -36.6, Math.PI / 2);
  T.bin(P, null, 77.9, -34.3);
  T.bin(P, null, 79.4, -16.3);
  T.tree(P, 72.4, -14.8, { kind: 'round', h: 5.4, seed: 31 });
  T.planter(P, null, 74.0, -38.6, { w: 1.6, d: 0.6, colours: ['#e8c547'] });
  P.lamp(79.7, -38.8, Math.PI / 2);

  P.walk(70.5, 90.5, -40.2, -11.5);
  P.finish();
  return {
    parts: [P],
    spots,
    bays: [],
    anchors: {
      'terminus:hall': new THREE.Vector3(74.1, 1.6, -25.5),
      'terminus:board': new THREE.Vector3(71.15, 2.3, -25.5),
      'terminus:coach': c1.door.clone(),
      'terminus:ticket': new THREE.Vector3(72.6, 1.4, TW.z1),
    },
    paths: {
      nodes: {
        'terminus:a': { x: 89.0, z: -15.0 },
        'terminus:b': { x: 78.8, z: -15.0 },
        'terminus:c': { x: 78.8, z: -25.5 },
        'terminus:d': { x: 76.0, z: -25.5 },
        'terminus:e': { x: 79.4, z: -34.6 },
        'terminus:f': { x: 78.8, z: -12.8 },
      },
      edges: [['terminus:a', 'terminus:b'], ['terminus:b', 'terminus:c'], ['terminus:c', 'terminus:d'], ['terminus:c', 'terminus:e'], ['terminus:b', 'terminus:f']],
      joins: ['terminus:a', 'terminus:f'],
    },
    update() {},
    reset() {},
    coaches: [{ x: bays[0].x, z: bays[0].z, yaw: Math.PI / 2 }, { x: bays[1].x, z: bays[1].z, yaw: Math.PI / 2 }],
  };
}

// --- The East Gate --------------------------------------------------------------------------------------

function chalkTexture() {
  const [c, g] = makeCanvas(512, 256);
  g.clearRect(0, 0, 512, 256);
  const rnd = seededRandom(17);
  g.strokeStyle = 'rgba(240,238,228,0.85)';
  g.lineCap = 'round';
  let x = 14;
  let y = 230;
  for (let k = 0; k < 92; k++) {
    g.lineWidth = 2.5 + rnd();
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(x + i * 6 + rnd() * 2, y);
      g.lineTo(x + i * 6 + rnd() * 3, y - 24);
      g.stroke();
    }
    if (k < 91) {
      g.beginPath();
      g.moveTo(x - 3, y - 4);
      g.lineTo(x + 24, y - 20);
      g.stroke();
    } else {
      // the last one: begun and rubbed out
      g.globalAlpha = 0.25;
      g.beginPath();
      g.moveTo(x - 3, y - 4);
      g.lineTo(x + 10, y - 12);
      g.stroke();
      g.globalAlpha = 1;
    }
    x += 40 + rnd() * 6;
    if (x > 480) {
      x = 14 + rnd() * 10;
      y -= 32 + (y < 120 ? 6 : 0);
    }
  }
  return toTexture(c);
}

function leaversTexture() {
  const [c, g] = makeCanvas(512, 384);
  g.fillStyle = '#2f4d45';
  g.fillRect(0, 0, 512, 384);
  g.strokeStyle = '#d9c98f';
  g.lineWidth = 8;
  g.strokeRect(12, 12, 488, 360);
  g.fillStyle = '#f0e6cf';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const [a, n, b] = W.GATE_SIGNS.leavers;
  g.font = `bold 44px ${FONT}`;
  g.fillText(a, 256, 70);
  g.font = `bold 170px ${FONT}`;
  g.fillText(n, 256, 200);
  g.font = `bold 40px ${FONT}`;
  g.fillText(b, 256, 320);
  return toTexture(c);
}

export function buildGate(kit, { io = {}, rng = Math.random, tools: T } = {}) {
  const P = kit.part('gate');
  const spots = [];
  const minutes = () => (Number.isFinite(io.minutes?.()) ? io.minutes() : 720);
  const say = (text, who = '') => text && io.say?.(text, who);
  const S = W.GATE_SIGNS;
  const LB = W.GATE_LABELS;
  const FOOT = 111.05; // the front of the footing along the wall
  const FACE = 111.4; // where the wall's face is taken to be

  // --- Ground ---
  P.paving(100.5, 108.6, -40.2, -28.5); // the waiting area
  P.paving(100.5, 108.4, -17.5, -13.4); // the corner south of the road
  T.flat(P, 'concrete', '#a7a59f', 108.6, FOOT, -40.2, -28.5, 0.004); // the apron in front of the gate
  T.flat(P, 'concrete', '#a7a59f', 108.4, FOOT, -17.5, -13.4, 0.004);
  T.flat(P, 'grass', '#879870', 100.5, FOOT, -13.4, 53.2, 0.004);
  T.flat(P, 'dirt', '#b5a98f', 107.4, 109.8, -13.4, 52.6, 0.006); // the path along the wall
  T.flat(P, 'stone', '#8e8a82', 100.5, FOOT, 7.3, 9.5, 0.007); // cobbles of the old tram line
  for (const z of [7.7, 9.1]) T.box(P, 'metal', '#a2a39f', FOOT - 100.5, 0.035, 0.07, (100.5 + FOOT) / 2, 0.02, z);
  for (let x = 101; x < FOOT; x += 0.7) T.flat(P, 'stone', '#7f7b74', x, x + 0.05, 7.3, 9.5, 0.0075);
  // The footing along the wall, but not across the gate.
  T.box(P, 'concrete', '#9e9b94', FACE - FOOT, 0.34, -28.7 + 40.2, (FOOT + FACE) / 2, 0.17, (-40.2 - 28.7) / 2);
  T.box(P, 'concrete', '#9e9b94', FACE - FOOT, 0.34, 53.2 + 17.3, (FOOT + FACE) / 2, 0.17, (53.2 - 17.3) / 2);
  P.solid(FOOT, FACE, -40.2, -28.7);
  P.solid(FOOT, FACE, -17.3, 53.2);
  T.box(P, 'concrete', '#9e9b94', 108.6 - 100.5, 0.3, 0.3, (100.5 + 108.6) / 2, 0.15, -40.35);
  P.solid(100.5, 108.6, -40.5, -40.2);
  T.tufts(P, FOOT - 0.6, FOOT - 0.02, -13.2, 53, { n: 260, seed: 41, h: 0.18 });
  T.tufts(P, 100.6, 101.4, -13.2, 53, { n: 90, seed: 42, colour: '#7b8f62' });
  T.tufts(P, 100.6, FOOT, 7.3, 9.5, { n: 40, seed: 43, h: 0.1 });
  T.tufts(P, 101, 108.5, -40.1, -39.7, { n: 40, seed: 44 });

  // --- The gate: two steel leaves taller than the wall, a small door in one, always shut ---
  const G = { z0: -27.5, z1: -18.5, h: 13.8 };
  for (const [z0, z1] of [[-28.7, G.z0], [G.z1, -17.3]]) {
    T.box(P, 'concrete', '#b3b0a8', 112 - 111.0, 14.6, z1 - z0, 111.5, 7.3, (z0 + z1) / 2);
    P.solid(111.0, 112, z0, z1);
  }
  T.box(P, 'concrete', '#b3b0a8', 1.0, 0.8, 11.4, 111.5, 14.2, -23);
  T.box(P, 'metal', '#5f656a', 0.5, G.h, G.z1 - G.z0, 111.65, G.h / 2, -23);
  for (let y = 1.2; y < G.h; y += 1.2) T.box(P, 'metal', '#6c7277', 0.06, 0.12, G.z1 - G.z0, 111.38, y, -23);
  T.box(P, 'metal', '#3f4448', 0.07, G.h, 0.06, 111.37, G.h / 2, -23);
  for (const s of [-1, 1]) for (const y of [1.5, 6.5, 11.5]) T.box(P, 'metal', '#4a4f53', 0.14, 0.7, 0.3, 111.34, y, -23 + s * 4.3);
  // the small door: a frame cut into the south leaf, a plate where a handle would be
  T.box(P, 'metal', '#3f4448', 0.07, 2.2, 0.05, 111.35, 1.1, -21.9);
  T.box(P, 'metal', '#3f4448', 0.07, 2.2, 0.05, 111.35, 1.1, -20.8);
  T.box(P, 'metal', '#3f4448', 0.07, 0.05, 1.15, 111.35, 2.2, -21.35);
  T.box(P, 'metal', '#7a8085', 0.03, 0.4, 0.12, 111.34, 1.05, -21.0);
  P.solid(111.38, 111.9, G.z0, G.z1);
  P.sign(plate([S.gate], 512, 64, { bg: '#2a2d30', fg: '#e8e6de', border: false, first: 0.62 }), 5.0, 0.62, 110.99, 14.2, -23, -Math.PI / 2).name = 'gate:name';
  const gateLook = cycle(W.GATE_LOOK);
  spots.push({ id: 'gate:gate', pos: new THREE.Vector3(111.35, 2.6, -23), radius: 6.5, minDot: 0.8, label: LB.gate, use: () => say(gateLook()) });

  // --- The barrier, the booth and the fences that close the apron ---
  T.box(P, 'metal', '#d8b13c', 0.32, 1.1, 0.32, 108.4, 0.55, -28.75);
  T.box(P, 'metal', '#2a2c30', 0.4, 0.3, 0.5, 108.4, 1.0, -29.15); // the counterweight
  P.solid(108.24, 108.56, -29.4, -28.59);
  const ARM = { z0: -28.6, z1: -17.7, y: 0.98 };
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const a = ARM.z0 + ((ARM.z1 - ARM.z0) * i) / segs;
    const b = ARM.z0 + ((ARM.z1 - ARM.z0) * (i + 1)) / segs;
    T.box(P, 'metal', i % 2 ? '#f1efe8' : '#b8352c', 0.09, 0.1, b - a, 108.4, ARM.y, (a + b) / 2);
  }
  T.box(P, 'metal', '#d8b13c', 0.1, 0.94, 0.1, 108.4, 0.47, -17.6);
  P.solid(108.35, 108.45, ARM.z0, -17.55);
  T.flat(P, 'plain', '#e0bd3c', 104.85, 105.0, -28.5, -17.5, 0.0125); // the line to wait behind, mostly worn
  for (let z = -28.2; z < -17.5; z += 1.1) T.flat(P, 'plain', '#6b6e70', 104.83, 105.02, z, z + 0.45, 0.013);

  // The booth: half walls, a band of open windows, a flat roof. The guard stands inside.
  const B = { x0: 106.2, x1: 108.6, z0: -31.9, z1: -29.1, h: 2.6 };
  const bw = B.x1 - B.x0;
  const bd = B.z1 - B.z0;
  const bx = (B.x0 + B.x1) / 2;
  const bz = (B.z0 + B.z1) / 2;
  T.box(P, 'plaster', '#d5d6d1', bw, 1.0, 0.12, bx, 0.5, B.z1 - 0.06);
  T.box(P, 'plaster', '#d5d6d1', 0.12, 1.0, bd, B.x0 + 0.06, 0.5, bz);
  T.box(P, 'plaster', '#d5d6d1', bw, B.h, 0.12, bx, B.h / 2, B.z0 + 0.06);
  T.box(P, 'plaster', '#d5d6d1', 0.12, B.h, bd, B.x1 - 0.06, B.h / 2, bz);
  for (const [x, z] of [[B.x0 + 0.06, B.z1 - 0.06], [bx, B.z1 - 0.06], [B.x0 + 0.06, bz]]) T.box(P, 'metal', '#4b5054', 0.09, B.h - 1.0, 0.09, x, 1.0 + (B.h - 1.0) / 2, z);
  T.box(P, 'metal', '#4b5054', bw, 0.1, 0.14, bx, 2.25, B.z1 - 0.06);
  T.box(P, 'metal', '#4b5054', 0.14, 0.1, bd, B.x0 + 0.06, 2.25, bz);
  T.box(P, 'stone', '#c8c3b6', bw + 0.1, 0.05, 0.3, bx, 1.02, B.z1 - 0.1);
  T.box(P, 'roof', '#5b5f63', bw + 0.6, 0.14, bd + 0.6, bx, B.h + 0.07, bz);
  T.box(P, 'lit', '#e9e4d2', bw - 0.24, 0.02, bd - 0.24, bx, B.h - 0.03, bz);
  T.box(P, 'wood', '#8d7354', 1.6, 0.05, 0.5, bx, 1.0, B.z0 + 0.4); // a desk
  T.box(P, 'plain', '#efece2', 0.3, 0.012, 0.22, bx - 0.3, 1.035, B.z0 + 0.4); // the form
  T.box(P, 'lit', '#3f4448', 0.6, 0.12, 0.02, bx + 0.3, 2.05, B.z0 + 0.13); // a clock that never shows from outside
  P.solid(B.x0, B.x1, B.z0, B.z1 + 0.06);
  P.footprint(B.x0, B.x1, B.z0, B.z1);
  spots.push({
    id: 'gate:guard',
    pos: new THREE.Vector3(bx, 1.55, B.z1),
    radius: 2.4,
    minDot: 0.6,
    label: LB.guard,
    use: () => io.talk?.('guard', { place: 'gate', name: W.SPEAKER.guard }),
  });
  T.fence(P, 108.6, -40.2, 108.6, B.z0, { kind: 'mesh', h: 2.2 });
  T.fence(P, 108.4, -17.5, 108.4, -13.4, { kind: 'mesh', h: 2.2 });
  T.fence(P, 108.4, -13.4, FOOT, -13.4, { kind: 'mesh', h: 2.2 });

  // --- The waiting area ---
  // PERMITS sign on two legs, facing the road.
  const PS = { x: 104.8, z: -31.2 };
  for (const s of [-1, 1]) T.box(P, 'metal', '#4b5054', 0.08, 2.3, 0.08, PS.x + s * 1.02, 1.15, PS.z - 0.04);
  T.box(P, 'metal', '#4b5054', 2.12, 1.1, 0.04, PS.x, 1.75, PS.z - 0.06);
  P.sign(plate(S.permit, 1024, 512, { bg: '#f2f0ea', fg: '#1f2a44', first: 0.17, rest: 1 }), 2.0, 1.0, PS.x, 1.75, PS.z - 0.035, 0).name = 'gate:permit';
  P.solid(PS.x - 1.08, PS.x + 1.08, PS.z - 0.1, PS.z - 0.02);
  spots.push({
    id: 'gate:permit',
    pos: new THREE.Vector3(PS.x, 1.75, PS.z - 0.03),
    radius: 3.2,
    minDot: 0.75,
    label: LB.permit,
    use() {
      io.read?.({ kind: 'sign', title: W.PERMIT.title, lines: W.PERMIT.lines });
      io.clue?.('leave.permit');
    },
  });
  // LEAVERS THIS YEAR, facing the street.
  const LV = { x: 101.2, z: -34.5 };
  for (const s of [-1, 1]) T.box(P, 'wood', '#5c4d3d', 0.09, 2.5, 0.09, LV.x + 0.05, 1.25, LV.z + s * 0.86);
  T.box(P, 'wood', '#5c4d3d', 0.05, 1.32, 1.72, LV.x + 0.04, 1.8, LV.z);
  P.sign(leaversTexture(), 1.6, 1.2, LV.x + 0.012, 1.8, LV.z, -Math.PI / 2).name = 'gate:leavers';
  P.solid(LV.x - 0.01, LV.x + 0.1, LV.z - 0.91, LV.z + 0.91);
  const leavers = cycle(W.LEAVERS.lines);
  spots.push({ id: 'gate:leavers', pos: new THREE.Vector3(LV.x, 1.8, LV.z), radius: 3.0, minDot: 0.75, label: LB.leavers, use: () => io.read?.({ kind: 'sign', title: W.LEAVERS.title, lines: leavers() }) });
  // The umbrella rack beside the booth.
  const UR = { x: 105.9, z: -33.3 };
  T.box(P, 'metal', '#4b5054', 1.3, 0.05, 0.3, UR.x, 0.75, UR.z);
  T.box(P, 'metal', '#4b5054', 1.3, 0.05, 0.3, UR.x, 0.08, UR.z);
  for (const s of [-1, 1]) T.box(P, 'metal', '#4b5054', 0.05, 0.8, 0.3, UR.x + s * 0.63, 0.4, UR.z);
  for (let i = 0; i < 9; i++) {
    const x = UR.x - 0.56 + i * 0.14;
    if (i === 5) continue; // one hook empty
    T.put(P, 'cloth', '#5d6266', new THREE.ConeGeometry(0.045, 0.82, 6).rotateX(Math.PI).translate(x, 0.5, UR.z));
    T.bar(P, 'wood', '#3d3a36', 0.012, [x, 0.9, UR.z], [x + 0.06, 0.98, UR.z], null, 4);
  }
  T.rod(P, 'metal', '#c9c4b5', 0.012, 0.02, UR.x - 0.56 + 5 * 0.14, 0.76, UR.z, null, 6);
  P.solid(UR.x - 0.66, UR.x + 0.66, UR.z - 0.15, UR.z + 0.15);
  P.sign(plate([S.umbrellas], 256, 48, { first: 0.6, border: false }), 0.6, 0.11, UR.x, 0.62, UR.z + 0.16, 0).name = 'gate:umbrellaTag';
  const umb = cycle(W.UMBRELLAS);
  spots.push({ id: 'gate:umbrellas', pos: new THREE.Vector3(UR.x, 0.8, UR.z), radius: 2.0, minDot: 0.7, label: LB.umbrellas, use: () => say(umb()) });
  // A row of suitcases against the wall, handles up, all facing the gate.
  const rnd = seededRandom(5);
  const CASES = ['#6b5a48', '#5b6066', '#7a4a3a', '#4f5a52', '#8a7a62', '#3f4552'];
  let cx = 101.3;
  for (let i = 0; i < 11; i++) {
    const w = 0.42 + rnd() * 0.3;
    const h = 0.45 + rnd() * 0.3;
    const d = 0.2 + rnd() * 0.08;
    const c = CASES[i % CASES.length];
    T.box(P, 'cloth', c, w, h, d, cx + w / 2, h / 2, -39.75);
    T.box(P, 'plain', '#2b2c2e', 0.16, 0.04, 0.04, cx + w / 2, h + 0.04, -39.75);
    if (i % 3 === 1) T.box(P, 'plain', '#efe6cf', 0.06, 0.09, 0.005, cx + w / 2 + 0.1, h - 0.06, -39.75 + d / 2 + 0.003);
    cx += w + 0.08;
  }
  P.solid(101.3, cx - 0.08, -39.9, -39.6);
  const cases = cycle(W.CASES);
  spots.push({ id: 'gate:cases', pos: new THREE.Vector3((101.3 + cx) / 2, 0.6, -39.6), radius: 2.4, minDot: 0.6, label: LB.cases, use: () => say(cases()) });
  P.bench(104.2, -36.0, Math.PI / 2);
  P.lamp(100.9, -37.8, -Math.PI / 2);
  // Waiting behind the line.
  const line = cycle(W.LINE);
  spots.push({
    id: 'gate:line',
    pos: new THREE.Vector3(104.93, 0.05, -22.5),
    radius: 2.4,
    minDot: 0.6,
    label: LB.line,
    use() {
      const s = line();
      io.wait?.({ text: s.text, minutes: s.minutes });
    },
  });

  // --- The path along the wall, southward ---
  // the ladder that is a metre too short (the wall is 12 m)
  {
    const lm = kit.frame(FACE - 0.05, -4, -Math.PI / 2); // local +z points west, away from the wall
    const out = 2.6;
    const top = 11;
    for (const sx of [-0.21, 0.21]) T.bar(P, 'wood', '#a88f68', 0.03, [sx, 0, out], [sx, top, 0.05], lm);
    for (let y = 0.3; y < top; y += 0.3) {
      const k = y / top;
      T.bar(P, 'wood', '#a88f68', 0.018, [-0.21, y, out + (0.05 - out) * k], [0.21, y, out + (0.05 - out) * k], lm, 5);
    }
    // only the foot, as high as a person, is in the way
    P.solid(FACE - 0.05 - out - 0.03, FACE - 0.05 - out + (1.7 / top) * (out - 0.05) + 0.03, -4.24, -3.76);
  }
  T.flat(P, 'dirt', '#9c8f74', 108.3, 109.4, -4.6, -3.4, 0.0065);
  const ladder = cycle(W.LADDER);
  spots.push({ id: 'gate:ladder', pos: new THREE.Vector3(109.6, 1.4, -4), radius: 2.2, minDot: 0.6, label: LB.ladder, use: () => say(ladder()) });
  const rails = cycle(W.RAILS);
  spots.push({ id: 'gate:rails', pos: new THREE.Vector3(106, 0.05, 8.4), radius: 2.4, minDot: 0.6, label: LB.rails, use: () => say(rails()) });
  // rain barrels, a tin cup, a paper boat
  for (const z of [15.2, 16.1]) T.barrel(P, null, 110.55, z, { r: 0.36, h: 0.95, colour: '#5b6a70' });
  T.put(P, 'plain', '#3e5560', new THREE.CircleGeometry(0.31, 14).rotateX(-Math.PI / 2).translate(110.55, 0.93, 15.2));
  T.box(P, 'plain', '#efe9d8', 0.1, 0.05, 0.05, 110.55, 0.96, 15.2);
  T.rod(P, 'metal', '#9aa0a4', 0.04, 0.08, 110.18, 0.82, 16.1, null, 8);
  const barrels = cycle(W.BARRELS);
  spots.push({ id: 'gate:barrels', pos: new THREE.Vector3(110.55, 0.95, 15.2), radius: 1.9, minDot: 0.6, label: LB.barrels, use: () => say(barrels()) });
  // where people put their ear: a patch rubbed smooth, worn grass below
  T.put(P, 'stone', '#b9b6ae', new THREE.CircleGeometry(0.16, 12).rotateY(-Math.PI / 2).translate(FACE - 0.012, 1.55, 20.5), null, () => 1);
  T.flat(P, 'dirt', '#a3967b', FOOT - 0.9, FOOT, 19.9, 21.1, 0.0065);
  let earAt = -999;
  spots.push({
    id: 'gate:ear',
    pos: new THREE.Vector3(FACE - 0.02, 1.55, 20.5),
    radius: 1.7,
    minDot: 0.6,
    label: LB.ear,
    use() {
      const m = minutes();
      if (Math.abs(m - earAt) < 60) {
        say(W.EAR.after);
        earAt = -999;
        return;
      }
      earAt = m;
      const h = m / 60;
      say(h >= 5 && h < 11 ? W.EAR.morning : h >= 11 && h < 20 ? W.EAR.day : W.EAR.night);
    },
  });
  // the chalk marks, counting
  P.sign(chalkTexture(), 3.0, 1.5, FACE - 0.01, 1.25, 25.5, -Math.PI / 2, { transparent: true, depthWrite: false }).name = 'gate:chalk';
  T.box(P, 'plain', '#efece2', 0.05, 0.02, 0.02, FOOT - 0.12, 0.35, 24.6); // a stub of chalk on the footing
  const chalk = cycle(W.CHALK);
  spots.push({ id: 'gate:chalk', pos: new THREE.Vector3(FACE - 0.02, 1.25, 25.5), radius: 2.5, minDot: 0.6, label: LB.chalk, use: () => say(chalk()) });
  // the newer panel
  T.box(P, 'concrete', '#d9d7d0', 0.1, 12, 4.0, FACE - 0.05, 6, 40);
  for (const z of [38.0, 42.0]) T.box(P, 'concrete', '#7d7b75', 0.11, 12, 0.05, FACE - 0.05, 6, z);
  P.sign(plate([S.newPanel], 256, 48, { bg: null, fg: '#55585b', border: false, first: 0.6 }), 0.9, 0.17, FACE - 0.102, 1.7, 40, -Math.PI / 2, { transparent: true }).name = 'gate:panel';
  P.solid(FACE - 0.1, FACE, 38, 42);
  const panel = cycle(W.PANEL);
  spots.push({ id: 'gate:panel', pos: new THREE.Vector3(FACE - 0.1, 1.6, 40), radius: 2.4, minDot: 0.6, label: LB.panel, use: () => say(panel()) });
  // two benches facing the wall
  const bench = cycle(W.BENCH);
  for (const [i, z] of [[1, 29], [2, 47]]) {
    P.bench(106.6, z, Math.PI / 2);
    spots.push({
      id: `gate:bench${i}`,
      pos: new THREE.Vector3(106.6, 0.6, z),
      radius: 1.8,
      minDot: 0.5,
      label: LB.bench,
      use() {
        const s = bench();
        io.wait?.({ text: s.text, minutes: s.minutes });
      },
    });
  }
  // flowers in the long grass, the stump of an old tram pole
  T.flowers(P, 102.5, 106.5, -10, 50, { n: 160, seed: 61, h: 0.09, colours: ['#e8c547', '#f0ece0', '#c98fd0'] });
  T.tufts(P, 101.2, 107, -12, 52, { n: 260, seed: 62, h: 0.18, colour: '#76905d' });
  T.rod(P, 'metal', '#4a5052', 0.11, 3.2, 101.3, 1.6, 6.5, null, 10, 0.14);
  T.box(P, 'metal', '#4a5052', 1.6, 0.08, 0.08, 102.1, 3.1, 6.5);
  P.solid(101.16, 101.44, 6.36, 6.64);
  T.bin(P, null, 106.6, 31.4, { colour: '#5d6266' });
  // poplars along the street side, the end of the path
  for (const [z, s] of [[-9, 1], [13, 2], [34, 3], [51, 4]]) T.tree(P, 102.0, z, { kind: 'poplar', h: 12, seed: s + 50 });
  T.fence(P, 100.5, 53.25, FOOT, 53.25, { kind: 'rail', h: 1.1 });
  T.rod(P, 'metal', '#5f656a', 0.04, 2.15, 108.6, 1.075, 52.85, null, 8);
  P.solid(108.56, 108.64, 52.81, 52.89);
  P.sign(plate([S.pathEnd], 256, 96, { bg: '#f2f0ea', fg: '#2a2c30', first: 0.45 }), 0.8, 0.3, 108.6, 1.98, 52.81, Math.PI).name = 'gate:end';
  const pathEnd = cycle(W.PATH_END);
  spots.push({ id: 'gate:end', pos: new THREE.Vector3(108.6, 1.98, 52.8), radius: 2.4, minDot: 0.7, label: LB.end, use: () => say(pathEnd()) });

  // --- Where the player may go ---
  P.walk(99.5, 108.6, -40.2, -28.5);
  P.walk(99.5, 108.35, -28.5, -17.5); // the end of the road up to the barrier (the lead's too)
  P.walk(99.5, 108.4, -17.5, -13.4);
  P.walk(99.5, FOOT, -13.4, 53.2);

  // --- The guards: one by day, one by night, changed at six, always the same kind of face ---
  const POST = { x: bx, z: bz + 0.3, yaw: Math.PI };
  const look = { ...PEOPLE.adult(118), coat: '#4f5860', pants: '#33373b' };
  const shift = (from, to) => (m) => (from < to ? m >= from && m < to : m >= from || m < to);
  const guards = [
    { id: 'gate:guardDay', on: shift(360, 1080), opts: look },
    { id: 'gate:guardNight', on: shift(1080, 360), opts: { ...look, hair: '#3b332c' } },
  ];
  const people = guards.map((g) => ({
    id: g.id,
    kind: 'guard',
    opts: g.opts,
    character: 'guard',
    role: 'worker',
    place: 'gate',
    errand: 'guard',
    talk: true,
    box: null,
    carry: null,
    start() {},
    drive(a, dt, tl) {
      const m = Number.isFinite(tl.minutes) ? tl.minutes : minutes();
      const unseen = !tl.inView(POST.x, POST.z, 0.2) || tl.distP(POST.x, POST.z) > 45;
      if (a.hidden) {
        if (g.on(m) && unseen) tl.show(a, POST.x, POST.z, POST.yaw);
        return;
      }
      if (!g.on(m) && unseen) {
        tl.hide(a);
        return;
      }
      a.yawT = POST.yaw;
      if (tl.distP(a.x, a.z) < 7) tl.lookAtPlayer(a, false);
    },
  }));

  P.finish();
  return {
    parts: [P],
    spots,
    people,
    anchors: {
      'gate:gate': new THREE.Vector3(111.3, 2, -23),
      'gate:booth': new THREE.Vector3(bx, 1.6, bz),
      'gate:line': new THREE.Vector3(104.9, 0, -22.5),
      'gate:path': new THREE.Vector3(108.6, 1.6, 20),
      'gate:ear': new THREE.Vector3(FACE, 1.55, 20.5),
    },
    paths: {
      nodes: {
        'gate:a': { x: 101.0, z: -14.5 },
        'gate:b': { x: 108.0, z: -12.5 },
        'gate:c': { x: 108.0, z: 6.0 },
        'gate:d': { x: 101.0, z: 30.5 },
        'gate:e': { x: 108.0, z: 30.5 },
        'gate:f': { x: 108.0, z: 52.0 },
        'gate:n1': { x: 100.9, z: -30.4 },
        'gate:n2': { x: 105.3, z: -30.4 },
      },
      edges: [['gate:a', 'gate:b'], ['gate:b', 'gate:c'], ['gate:c', 'gate:e'], ['gate:e', 'gate:f'], ['gate:d', 'gate:e'], ['gate:n1', 'gate:n2']],
      joins: ['gate:a', 'gate:d', 'gate:n1'],
    },
    update() {},
    reset() {},
  };
}
