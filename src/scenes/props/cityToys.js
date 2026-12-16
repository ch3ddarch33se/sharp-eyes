import * as THREE from 'three';
import { CITY } from './cityPlan.js';
import { signTexture, clamp } from './cityKit.js';
import { weekdayName } from '../../game/week.js';
import {
  TOY_LABELS, TOY_SIGNS, TOY_SPEAKERS, PHONE_CALLS, PHONE_DEAD, VENDING_LINES, SUGGESTION_SOUNDS,
  SUGGESTION_THANKS, NOTICES, NOTICE_FOOTERS, BUS_ROUTES, BUS_STATUS, BUS_TIMES, BUS_FOOTERS, BUS_BELL,
  SCALE_WEIGHT, SCALE_KIND, VIEWER_TITLE, VIEWER_VIEWS, VIEWER_SMALL,
} from '../../data/cityToys.js';

// Things in the street the player can use. Each is small and gives a different answer most
// times: a telephone box that rings when you are near, a meal machine, a suggestion box, a
// notice board, a bus stop with a bell (the bus itself is in traffic.js), a scale and a coin viewer, and every bench.
// (The drinking fountain was left out on purpose: in the story the fountain is gone, and its
// absence belongs to the hallway.)
//
// Every word comes from src/data/cityToys.js. Static pieces go in one part; the phone's light
// is the only moving bit.

// Where each thing stands: its footprint (the solid) and the way its front faces (rotY, as
// for a house front). Kept against a wall or at a kerb, clear of doors, zebras and signs.
const SQ = CITY.SQUARE;
export const TOY_PLACES = {
  // The north-east corner of the square, against the blank side of the first house on street B.
  phone: { x: 7.5, z: SQ.z1 + 0.5, rotY: 0, w: 1.0, d: 1.0, name: 'the square' },
  // The east side of the square, between two ground-floor windows.
  vending: { x: SQ.x1 - 0.45, z: -39, rotY: -Math.PI / 2, w: 0.9, d: 0.75 },
  // The west side of the square, across from it.
  suggestion: { x: SQ.x0 + 0.2, z: -39, rotY: Math.PI / 2, w: 0.5, d: 0.4 },
  // The north-west corner of the square, on the end wall of the Wellness Centre.
  notices: { x: -7.5, z: SQ.z1 + 0.08, rotY: 0, w: 1.7, d: 0.16 },
  // The south pavement of the south road, west of home street: the sign in the line of the
  // lampposts (0.9 m in from the kerb, so the walkers' path at z -23.6 passes it), the bench
  // against the houses.
  busPole: { x: -17.2, z: CITY.CROSS1.z0 + 0.9, rotY: Math.PI, w: 0.14, d: 0.14 },
  busBench: { x: -18.9, z: CITY.SOUTH_FRONT - 0.5, rotY: Math.PI },
  // The plaza, against the entrance wall, east of the crack.
  scale: { x: 8.6, z: CITY.PLAZA.z1 + 0.35, rotY: 0, w: 0.7, d: 0.7 },
  // The south edge of the square at the kerb, looking north-east at a window across the way.
  viewer: { x: -8.5, z: SQ.z0 - 0.5, rotY: 0, w: 0.4, d: 0.4 },
};

// The ground each thing takes up, for colliders and for the tests.
export function toyFootprint(p) {
  const s = Math.abs(Math.sin(p.rotY || 0)) > 0.5;
  const hx = (s ? p.d : p.w) / 2;
  const hz = (s ? p.w : p.d) / 2;
  return { minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz };
}

// A picker that never gives the same item twice running.
function picker(list, rng) {
  let last = -1;
  return () => {
    if (!list.length) return undefined;
    let i = Math.floor(rng() * list.length) % list.length;
    if (list.length > 1 && i === last) i = (i + 1 + Math.floor(rng() * (list.length - 1))) % list.length;
    last = i;
    return list[i];
  };
}

const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

const RING_NEAR = 18; // metres: the phone only rings for someone this close
const RING_FOR = 14; // seconds before it gives up
const STEP = 0.75; // metres a step

// `things` is accepted for the lead's convenience; nothing here needs it yet.
export function buildToys(kit, { io = {}, rng = null, seats = [] } = {}) {
  const rand = typeof rng === 'function' ? rng : typeof io.rng === 'function' ? io.rng : Math.random;
  const sound = () => io.sound || {};
  const say = (text, who = '') => io.say?.(text, who ? TOY_SPEAKERS[who] || '' : '');

  const P = kit.part('toys');
  const { box, plane } = P;
  const { frame, worldOf } = kit;
  const group = new THREE.Group();
  group.name = 'city:toyBits';
  kit.mat('toyBody', '#7d8a8c');
  kit.mat('toyPale', '#e4e2dc');
  kit.mat('toyCork', '#b59b74');
  kit.mat('toyPaper', '#f6f5ef');
  const signOn = (text, w, h, m, x, y, z, cw = 512, ch = 112) => {
    if (!text) return null;
    const at = worldOf(m, x, y, z);
    const out = new THREE.Vector3(0, 0, 1).transformDirection(m);
    return P.sign(signTexture(text, cw, ch), w, h, at.x, at.y, at.z, Math.atan2(out.x, out.z));
  };
  const solidOf = (p) => {
    const f = toyFootprint(p);
    P.solid(f.minX, f.maxX, f.minZ, f.maxZ);
  };
  // A collider given in a thing's own frame: x0..x1 along its front, z0..z1 out from it.
  const solidIn = (m, x0, x1, z0, z1) => {
    const a = worldOf(m, x0, 0, z0);
    const b = worldOf(m, x1, 0, z1);
    P.solid(a.x, b.x, a.z, b.z);
  };
  const spots = [];
  const spot = (id, pos, label, use, extra = {}) => spots.push({ id, pos, radius: 2.4, minDot: 0.7, label, use, ...extra });

  // A little scheduler for lines that come a moment later. Filled on use, drained per frame.
  const pending = [];
  let clock = 0;
  const later = (secs, fn) => pending.push({ t: clock + secs, fn });

  // --- The telephone box ---
  const T = TOY_PLACES.phone;
  const tm = frame(T.x, T.z, T.rotY);
  for (const sx of [-0.45, 0.45]) for (const sz of [-0.45, 0.45]) box('toyBody', 0.1, 2.4, 0.1, sx, 1.2, sz, tm);
  box('toyBody', 1.06, 0.16, 1.06, 0, 2.48, 0, tm);
  box('toyBody', 0.9, 2.3, 0.04, 0, 1.15, -0.47, tm); // back
  for (const sx of [-0.47, 0.47]) {
    const g = new THREE.PlaneGeometry(0.82, 1.5).rotateY(Math.PI / 2).translate(sx, 1.35, 0);
    P.push('glass', g.applyMatrix4(tm));
  }
  box('toyBody', 0.9, 0.7, 0.04, 0, 0.35, 0.45, tm); // a low kick panel; the front is open above it
  box('camera', 0.2, 0.3, 0.1, 0, 1.45, -0.42, tm); // the telephone
  box('camera', 0.06, 0.24, 0.06, -0.14, 1.45, -0.38, tm); // its receiver
  signOn(TOY_SIGNS.phone, 0.9, 0.16, tm, 0, 2.3, 0.53, 512, 90);
  solidOf(T);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#5a5d60' });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.16), lampMat);
  lamp.position.copy(worldOf(tm, 0, 2.61, 0));
  lamp.name = 'phoneLight';
  group.add(lamp);
  const LIGHT_OFF = new THREE.Color('#5a5d60');
  const LIGHT_ON = new THREE.Color('#fff2b0');

  const phone = { ringing: false, ringT: 0, wait: 8 + rand() * 12, level: 0, busy: 0 };
  let walked = 0;
  let lastX = NaN;
  let lastZ = NaN;
  const nextCall = picker(PHONE_CALLS, rand);
  const nextDead = picker(PHONE_DEAD, rand);
  const stopRing = () => {
    phone.ringing = false;
    phone.ringT = 0;
    phone.wait = 25 + rand() * 30;
    if (phone.level > 0) sound().ring?.(0);
    phone.level = 0;
    lampMat.color.copy(LIGHT_OFF);
  };
  // In the whole game the box is one of the city's seven, with a number and a dial
  // (./phoneBoxes.js); it rings with them, and answering it is their business.
  const cityLine = typeof io.phone === 'function';
  spot('phone', worldOf(tm, 0, 1.45, -0.2), () => (phone.busy > clock || (cityLine && io.ringing?.() === 'square') ? '' : TOY_LABELS.phone), () => {
    if (cityLine) return void io.phone('square', { name: TOY_PLACES.phone.name });
    if (phone.busy > clock) return;
    sound().phoneUp?.();
    if (phone.ringing) {
      stopRing();
      const steps = Math.max(1, Math.round(walked / STEP));
      const call = nextCall();
      let end = 0;
      for (const line of call) {
        const text = fill(line.text, { steps, next: steps + 1 });
        later(line.at, () => say(text, line.who));
        end = Math.max(end, line.at);
      }
      phone.busy = clock + end + 1.2;
    } else {
      const text = nextDead();
      later(0.4, () => say(text));
      phone.busy = clock + 1;
    }
  });

  // --- The meal machine ---
  const V = TOY_PLACES.vending;
  const vm = frame(V.x, V.z, V.rotY);
  const vf = V.d / 2; // its front face
  box('toyPale', V.w, 1.85, V.d, 0, 0.925, 0, vm);
  box('glass', 0.55, 0.9, 0.02, -0.1, 1.25, vf + 0.01, vm);
  box('camera', 0.4, 0.14, 0.03, -0.1, 0.32, vf + 0.01, vm); // the slot
  box('toyBody', 0.16, 0.5, 0.03, 0.32, 1.2, vf + 0.01, vm); // buttons
  signOn(TOY_SIGNS.vending, 0.8, 0.16, vm, 0, 1.72, vf + 0.005, 512, 100);
  solidOf(V);
  const nextMeal = picker(VENDING_LINES, rand);
  spot('vending', worldOf(vm, 0, 1.15, 0), TOY_LABELS.vending, () => {
    sound().click?.();
    later(0.7, () => sound().thud?.());
    const text = nextMeal();
    later(0.9, () => say(text, 'machine'));
  });

  // --- The suggestion box ---
  const S = TOY_PLACES.suggestion;
  const sm = frame(S.x, S.z, S.rotY);
  box('toyBody', 0.08, 1.0, 0.08, 0, 0.5, 0, sm);
  box('toyBody', S.w, 0.5, S.d, 0, 1.25, 0, sm);
  box('camera', 0.3, 0.03, 0.02, 0, 1.38, S.d / 2 + 0.005, sm); // the slot
  signOn(TOY_SIGNS.suggestion, 0.44, 0.1, sm, 0, 1.18, S.d / 2 + 0.012, 512, 116);
  solidOf(S);
  const nextShred = picker(SUGGESTION_SOUNDS, rand);
  const nextThanks = picker(SUGGESTION_THANKS, rand);
  spot('suggestion', worldOf(sm, 0, 1.3, 0.2), TOY_LABELS.suggestion, () => {
    sound().paper?.();
    const a = nextShred();
    const b = nextThanks();
    say(a);
    later(1.6, () => say(b, 'box'));
  });

  // --- The notice board ---
  const N = TOY_PLACES.notices;
  const nm = frame(N.x, N.z, N.rotY);
  box('wood', N.w, 1.2, 0.08, 0, 1.55, -0.04, nm);
  plane('toyCork', N.w - 0.12, 1.08, 0, 1.55, 0.002, nm);
  // Paper notices pinned up at slight angles.
  for (const [x, y, w, h] of [[-0.55, 1.75, 0.34, 0.44], [-0.1, 1.7, 0.3, 0.38], [0.35, 1.78, 0.36, 0.3], [-0.35, 1.25, 0.3, 0.3], [0.2, 1.3, 0.42, 0.32]]) {
    plane('toyPaper', w, h, x, y, 0.006, nm);
  }
  signOn(TOY_SIGNS.notices, 0.6, 0.13, nm, 0, 2.25, 0.01, 512, 110);
  solidIn(nm, -N.w / 2, N.w / 2, -0.08, 0.01);
  const notice = { day: 1, last: -1 };
  const nextFooter = picker(NOTICE_FOOTERS, rand);
  const noticeToday = () => {
    const up = [];
    for (let i = 0; i < NOTICES.length; i++) {
      const days = NOTICES[i].days;
      if (!days || days.includes(notice.day)) up.push(i);
    }
    return up;
  };
  spot('notices', worldOf(nm, 0, 1.55, 0.05), TOY_LABELS.notices, () => {
    const up = noticeToday();
    if (!up.length) return;
    let i = up[Math.floor(rand() * up.length) % up.length];
    if (i === notice.last && up.length > 1) i = up[(up.indexOf(i) + 1) % up.length];
    notice.last = i;
    const n = NOTICES[i];
    const name = weekdayName(notice.day);
    const vars = { day: notice.day, weekday: name.charAt(0) + name.slice(1).toLowerCase() };
    sound().paper?.();
    io.read?.({ kind: 'paper', title: fill(n.title, vars), lines: n.lines.map((l) => fill(l, vars)), small: [nextFooter()] });
  });

  // --- The bus stop ---
  const B = TOY_PLACES.busPole;
  const bm = frame(B.x, B.z, B.rotY); // local +Z faces -Z: the road. The pavement side is local -Z.
  box('metal', 0.08, 2.6, 0.08, 0, 1.3, 0, bm);
  // The flag at the top, readable along the pavement from both ways.
  box('toyBody', 0.03, 0.34, 0.5, 0, 2.45, 0, bm);
  for (const s of [-1, 1]) {
    const at = worldOf(bm, s * 0.02, 2.45, 0);
    const out = new THREE.Vector3(s, 0, 0).transformDirection(bm);
    P.sign(signTexture(TOY_SIGNS.bus, 512, 300), 0.46, 0.27, at.x, at.y, at.z, Math.atan2(out.x, out.z));
  }
  // The timetable faces the pavement; the bell push hangs off a bracket to one side.
  const back = new THREE.Matrix4().makeRotationY(Math.PI).premultiply(bm);
  box('toyPale', 0.5, 0.7, 0.03, 0, 1.45, 0.06, back);
  signOn(TOY_SIGNS.timetable, 0.44, 0.09, back, 0, 1.73, 0.08, 512, 104);
  for (let r = 0; r < 5; r++) box('camera', 0.38, 0.025, 0.005, 0, 1.6 - r * 0.08, 0.077, back);
  box('metal', 0.5, 0.04, 0.04, 0.3, 1.0, 0, back);
  box('toyBody', 0.1, 0.14, 0.08, 0.55, 1.0, 0, back);
  box('paintOrange', 0.05, 0.05, 0.02, 0.55, 1.0, 0.045, back);
  solidIn(back, -0.25, 0.25, -0.07, 0.08); // the pole and the timetable
  solidIn(back, 0.25, 0.6, -0.04, 0.05); // the bracket and the bell push
  const BB = TOY_PLACES.busBench;
  P.bench(BB.x, BB.z, BB.rotY);
  const nextBusFoot = picker(BUS_FOOTERS, rand);
  const nextBell = picker(BUS_BELL, rand);
  spot('timetable', worldOf(back, 0, 1.45, 0.1), TOY_LABELS.timetable, () => {
    const lines = BUS_ROUTES.map((route) => {
      const status = BUS_STATUS[Math.floor(rand() * BUS_STATUS.length) % BUS_STATUS.length];
      const time = BUS_TIMES[Math.floor(rand() * BUS_TIMES.length) % BUS_TIMES.length];
      return `${route}  ...  ${fill(status, { time })}`;
    });
    io.read?.({ kind: 'sign', title: TOY_SIGNS.timetable, lines, small: [nextBusFoot()] });
  }, { minDot: 0.85 });
  spot('bell', worldOf(back, 0.55, 1.0, 0.06), TOY_LABELS.bell, () => {
    sound().chime?.();
    const text = nextBell();
    later(0.5, () => say(text, 'bus'));
  }, { minDot: 0.85, radius: 2.0 });

  // --- The scale ---
  const C = TOY_PLACES.scale;
  const cm = frame(C.x, C.z, C.rotY);
  box('metal', C.w, 0.1, C.d, 0, 0.05, 0, cm);
  box('toyPale', 0.18, 1.3, 0.16, 0, 0.75, -C.d / 2 + 0.1, cm);
  box('toyPale', 0.42, 0.42, 0.1, 0, 1.45, -C.d / 2 + 0.1, cm);
  const dial = new THREE.CircleGeometry(0.16, 20).translate(0, 1.45, -C.d / 2 + 0.152);
  P.push('toyPaper', dial.applyMatrix4(cm));
  box('camera', 0.02, 0.12, 0.005, 0.03, 1.48, -C.d / 2 + 0.156, cm); // the needle
  signOn(TOY_SIGNS.scale, 0.42, 0.09, cm, 0, 1.75, -C.d / 2 + 0.16, 512, 110);
  solidIn(cm, -0.21, 0.21, -C.d / 2, -C.d / 2 + 0.18); // the plate itself is low enough to step on
  let kg = 62 + Math.floor(rand() * 16);
  const nextWeigh = picker(SCALE_WEIGHT, rand);
  const nextKind = picker(SCALE_KIND, rand);
  spot('scale', worldOf(cm, 0, 1.0, 0), TOY_LABELS.scale, () => {
    sound().click?.();
    // Never quite the same number twice.
    kg = clamp(kg + (rand() < 0.5 ? -1 : 1) * (0.2 + rand() * 1.4), 45, 110);
    const a = fill(nextWeigh(), { kg: kg.toFixed(1) });
    const b = nextKind();
    later(0.6, () => say(a, 'scale'));
    later(2.4, () => say(b, 'scale'));
  });

  // --- The coin viewer ---
  const W = TOY_PLACES.viewer;
  box('metal', 0.36, 0.06, 0.36, W.x, 0.03, W.z);
  box('metal', 0.1, 1.15, 0.1, W.x, 0.6, W.z);
  // The head points north-east, at an upper window on the far side of the square.
  const aim = new THREE.Vector3(SQ.x1 - W.x, 4.5 - 1.3, -41 - W.z).normalize();
  const head = new THREE.Matrix4().lookAt(new THREE.Vector3(), aim, new THREE.Vector3(0, 1, 0)).setPosition(W.x, 1.3, W.z);
  box('toyBody', 0.24, 0.24, 0.5, 0, 0, 0, head);
  // lookAt turns local -Z toward the window: the lens is at -Z, the eyepiece at +Z.
  box('camera', 0.14, 0.14, 0.06, 0, 0, 0.27, head);
  box('camera', 0.18, 0.18, 0.04, 0, 0, -0.27, head);
  signOn(TOY_SIGNS.viewer, 0.2, 0.05, frame(W.x, W.z, 0), 0, 0.95, 0.055, 512, 128);
  // The head sticks out on the slant: one collider for each quarter of it, the post inside all.
  for (const [z0, z1] of [[-0.29, -0.145], [-0.145, 0], [0, 0.15], [0.15, 0.3]]) {
    let x0 = W.x - 0.05, x1 = W.x + 0.05, zz0 = W.z - 0.05, zz1 = W.z + 0.05;
    for (const x of [-0.12, 0.12]) for (const y of [-0.12, 0.12]) for (const z of [z0, z1]) {
      const v = worldOf(head, x, y, z);
      x0 = Math.min(x0, v.x);
      x1 = Math.max(x1, v.x);
      zz0 = Math.min(zz0, v.z);
      zz1 = Math.max(zz1, v.z);
    }
    P.solid(x0, x1, zz0, zz1);
  }
  const nextView = picker(VIEWER_VIEWS, rand);
  const nextViewSmall = picker(VIEWER_SMALL, rand);
  spot('viewer', new THREE.Vector3(W.x, 1.3, W.z), TOY_LABELS.viewer, () => {
    sound().click?.();
    io.read?.({ kind: 'look', title: VIEWER_TITLE, lines: nextView().slice(), small: [nextViewSmall()] });
  });

  // --- Benches: every seat given, and the bus stop's ---
  const allSeats = [];
  for (const s of [...(Array.isArray(seats) ? seats : []), ...P.seats]) {
    if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.z)) continue;
    if (allSeats.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 0.3)) continue;
    allSeats.push({ x: s.x, z: s.z, yaw: Number.isFinite(s.yaw) ? s.yaw : 0 });
  }
  allSeats.forEach((seat, i) => {
    spot(`bench${i}`, new THREE.Vector3(seat.x, 0.6, seat.z), TOY_LABELS.sit, () => io.sit?.(seat), { radius: 2.0 });
  });

  P.finish();

  return {
    part: P,
    group,
    spots,
    update(dt, player) {
      const step = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      clock += step;
      // Lines that were waiting.
      for (let i = 0; i < pending.length; ) {
        if (pending[i].t <= clock) {
          const fn = pending[i].fn;
          pending.splice(i, 1);
          fn();
        } else i++;
      }
      const px = player ? (player.position ? player.position.x : player.x) : NaN;
      const pz = player ? (player.position ? player.position.z : player.z) : NaN;
      if (!Number.isFinite(px) || !Number.isFinite(pz)) return;
      // Steps, for the woman who counts them. A jump (a new day, a door) is not a step.
      if (Number.isFinite(lastX)) {
        const d = Math.hypot(px - lastX, pz - lastZ);
        if (d < 2) walked += d;
      }
      lastX = px;
      lastZ = pz;
      // The phone: it rings now and then, but only for somebody near.
      const dist = Math.hypot(px - T.x, pz - T.z);
      if (phone.ringing) {
        phone.ringT += step;
        if (phone.ringT > RING_FOR || dist > RING_NEAR + 6) {
          stopRing();
          return;
        }
        const level = clamp(1 - dist / RING_NEAR, 0.05, 1);
        if (Math.abs(level - phone.level) > 0.02) {
          phone.level = level;
          sound().ring?.(level);
        }
        lampMat.color.copy(Math.floor(phone.ringT * 3) % 2 ? LIGHT_ON : LIGHT_OFF);
      } else if (cityLine) {
        lampMat.color.copy(io.ringing?.() === 'square' && Math.floor(clock * 3) % 2 ? LIGHT_ON : LIGHT_OFF);
      } else if (dist < RING_NEAR && phone.busy <= clock) {
        phone.wait -= step;
        if (phone.wait <= 0) {
          phone.ringing = true;
          phone.ringT = 0;
          phone.level = 0;
        }
      }
    },
    reset({ day } = {}) {
      notice.day = Number.isFinite(day) ? day : 1;
      notice.last = -1;
      pending.length = 0;
      walked = 0;
      lastX = NaN;
      lastZ = NaN;
      phone.busy = 0;
      stopRing();
      phone.wait = 8 + rand() * 12;
    },
  };
}
