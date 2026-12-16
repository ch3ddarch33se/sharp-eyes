import * as THREE from 'three';
import { PEOPLE } from './people.js';
import * as L from '../../data/streetLife.js';
import { ROLES } from '../../data/routines.js';
import { lookFor } from '../../game/looks.js';
import { HOURS, MINUTES_PER_SECOND } from '../../game/week.js';
import { makeCast, planDay, observersFor, whereAt, present, nightPatrol, groupCount, TRAVEL, NEAR, mix } from '../../game/schedule.js';
import { createSteer, smooth, TURN } from '../../game/steer.js';

// Everybody in the street: what they are doing, and what they do about the player.
// Nothing here is a story. People walk the pavements, stand and chat, sit, queue, paint, play
// tag and chant, and a few small strange things happen each morning in a different order.
//
// Conventions (see cityPlan.js): metres, north is -Z, yaw 0 faces -Z and grows toward -X.
// A person at rotation.y = yaw faces (-sin yaw, -cos yaw).
//
// Cost: no allocation in update(); path searches only when someone sets off, at most two a frame.
//
// Walking (src/game/steer.js): everybody looks a few seconds ahead and bends their way early round
// the player and each other, keeping to the side they chose. Routed people follow a point a few
// metres on along their footpath and may leave the line by up to LEAVE metres where it is open.
//
// The townspeople (kind 'walker') live by src/game/schedule.js: each has a role, a house and a
// plan for the day, comes out of a front door, walks the footpaths to school, work, the walk, the
// cartons or the square, and goes in through another door. They appear and vanish only in a
// doorway or where the player cannot see. The clock is io.minutes() (08:00 if there is none).

const TAU = Math.PI * 2;
const PLAYER_GAP = 1.25; // how far they pass the player, middle to middle, where there is room
const PLAYER_RUN_GAP = 1.4;
const PLAYER_HARD = 0.9; // never nearer than this by their own step
const PEER_GAP = 0.68;
const PEER_HARD = 0.45;
const BODY = 0.48; // two people are never nearer than this, middle to middle (the children a little)
const ESCAPE = 0.3; // this deep inside a car's outline (with its margin), they step out first
const SLOW_STEP = 0.45; // m/s: as fast as anybody steps back or aside without turning
const LEAVE = 1.6; // how far off their footpath line people may go round somebody
const FULL = 25; // full steering this near the player (or in view); cheaper further off
const HEAR = 7; // overheard lines only within this distance
const SAY_GAP = 5; // never more than one overheard line every 5 s
const SIDE = 0.3; // largest side offset from a route line
const FADE = 1.5; // offsets fade to nothing this close to a node, so corners stay smooth
const BEAT = 0.45; // the chant's beat (s); 10 beats a line and 2 of rest
const LINE_T = BEAT * 12;

const PALE = { coat: '#d9d6cc', pants: '#c9c4b8', hat: '#e4e1d8' };
const SCARF_RED = '#9e2b25';
const SAME_COAT = '#3f4d63';
const GREY_HAT = '#5d5f61';

const wrap = (a) => {
  a = (a + Math.PI) % TAU;
  return (a < 0 ? a + TAU : a) - Math.PI;
};
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const faceYaw = (dx, dz) => Math.atan2(-dx, -dz);

// `clear(ax, az, bx, bz)` says whether one can be seen from the other (no building in between);
// `way` is how to get there on foot (src/engine/wayfinder.js).
const OPEN_GROUND = { straight: () => true, path: (ax, az, x, z) => [{ x, z }] };

// When nobody passes kit.doors: the front doors along home street and street B (cityKit.js).
const DEFAULT_DOORS = [
  ...[-4.9, -10.9, -16.9, -22.9].flatMap((z) => [
    { x: -3.5, z, rotY: Math.PI / 2 },
    { x: 3.5, z, rotY: -Math.PI / 2 },
  ]),
  { x: 3.5, z: -56.9, rotY: -Math.PI / 2 },
  { x: 3.5, z: -68.9, rotY: -Math.PI / 2 },
];
const MAX_SEARCHES = 2; // path searches a frame
const NOW_DEFAULT = 480;

// `doors`: the city's front doors (kit.doors: { x, z, rotY, id, empty }); the townspeople live
// behind the ordinary ones. `townSeed` fixes who lives where (the same every day).
export function createCityLife({ crowd, routes, anchors = {}, lampHeads = [], clear = () => true, solid = () => 0, road = () => false, swept = () => false, way = OPEN_GROUND, io = {}, rng = Math.random, day = 1, doors = DEFAULT_DOORS, townSeed = 7, residents = 52 } = {}) {
  // A stream of chances of its own, seeded once from `rng`: however many this file uses, the
  // chances everybody else draws from `rng` stay the same.
  let seedS = Math.floor((typeof rng === 'function' ? rng : Math.random)() * 4294967296) >>> 0;
  const R = () => {
    seedS = (seedS + 0x6d2b79f5) >>> 0;
    let t = seedS;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rand = (a, b) => a + (b - a) * R();
  const pickOf = (list) => list[Math.floor(R() * list.length) % list.length];
  const N = routes.nodes;
  const nodeIds = Object.keys(N);
  const sound = io.sound || {};

  // --- Listeners -----------------------------------------------------------------------------------
  const listeners = {};
  function on(name, fn) {
    (listeners[name] ||= []).push(fn);
    return () => {
      const l = listeners[name];
      const i = l.indexOf(fn);
      if (i >= 0) l.splice(i, 1);
    };
  }
  function emit(name, data) {
    const l = listeners[name];
    if (l) for (const fn of l) fn(data);
  }

  // --- The player, as last seen ------------------------------------------------------------------
  // (vx, vz: how fast they really go, worked out from where they were last frame)
  const P = { x: 0, z: 0, yaw: 0, eyeY: 1.6, moving: false, speed: 0, vx: 0, vz: 0, seen: false };
  let time = 0;
  let lastSay = -99;

  function distP(x, z) {
    return Math.hypot(x - P.x, z - P.z);
  }
  // Roughly inside what the player can see (a wide cone, so things never pop at the edges).
  function inView(x, z, cos = 0.35) {
    const dx = x - P.x;
    const dz = z - P.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.5) return true;
    if (d > 95) return false;
    return (dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / d > cos;
  }
  function overhear(a, text, speaker) {
    if (!text || a.hidden || time - lastSay < SAY_GAP || distP(a.x, a.z) > HEAR) return false;
    lastSay = time;
    emit('say', { text, speaker, x: a.x, z: a.z });
    return true;
  }

  // --- People ------------------------------------------------------------------------------------
  const people = [];
  let serial = 0;

  function add(kind, opts, { character = 'citizen', place = '', talk = true, box = null, carry = null } = {}) {
    const person = crowd.add({ castShadow: false, ...opts });
    const a = {
      n: people.length,
      key: `${kind}${serial++}`,
      kind,
      person,
      character,
      place,
      x: 0,
      z: 0,
      y: 0,
      eye: new THREE.Vector3(),
      radius: 0.35,
      mood: 'calm',
      talkable: talk,
      box, // { minX, maxX, minZ, maxZ } for people who keep to one place
      coat: opts.coat,
      label: null,
      // motion
      yaw: 0,
      yawT: 0,
      turnRate: 5,
      v: 0,
      phase: R() * TAU,
      walkAmt: -1,
      path: [],
      seg: 0,
      u: 0,
      len: 1,
      ax: 0,
      az: 0,
      dx: 0,
      dz: -1,
      off: 0,
      lane: rand(-0.15, 0.15),
      offT: 0,
      aside: 0,
      wait: 0,
      squeeze: 0,
      blockedByCar: false,
      behind: null, // who was in the way, last time somebody was
      tight: false, // walking inside somebody else
      byCar: 0, // seconds kept waiting by a car
      dodge: 0, // metres to the side (their right), to get round somebody or a stopped car
      look: 0, // seconds until they look for a way round again
      k0: 1, // does the side offset shrink to nothing at the start of this stretch, and its end?
      k1: 1,
      e0: 1, // the same, as it is now: it changes slowly
      e1: 1,
      resume: null, // turned back from somebody in the way: { dest, skip }
      blockedByPlayer: false,
      speedWant: rand(1.0, 1.5),
      vx: 0, // velocity on the ground (m/s), as really moved
      vz: 0,
      stepped: false, // moved this frame
      pass: 0, // the side the player is being passed on (steer.js), 0 while nobody is in the way
      yld: 0, // standing about and the player walks at them: 1 a step aside, 2 back again
      yldT: 0,
      yx: 0, // where they stood before the step aside, and where they step to
      yz: 0,
      ytx: 0,
      ytz: 0,
      carW: false, // kept waiting by a car: may go wider round it
      narrow: false, // no room beside the footpath line just ahead
      free: false, // on a short straight leg off the route lines (out of a door)
      // head
      hy: 0,
      hp: 0,
      hyT: 0,
      hpT: 0,
      // arms: raised this frame / last frame
      useL: false,
      useR: false,
      usedL: false,
      usedR: false,
      carryK: null,
      sitting: false,
      // states over the top of whatever they are doing
      hidden: false,
      talking: false,
      away: 0,
      hurry: 0,
      reportT: 0,
      turnAway: 0,
      freeze: 0,
      lampI: -1,
      stare: 0,
      glanceT: 0,
      glanceCd: rand(0, 3),
      vanishWhenUnseen: false,
      // behaviour state, used by each kind as it likes
      task: '',
      taskT: 0,
      tx: 0,
      tz: 0,
      local: null,
      onArrive: null,
    };
    a.label = () => (!a.hidden && a.talkable && !a.talking && a.away <= 0 && a.reportT <= 0 && a.freeze <= 0 ? 'Talk' : '');
    setCarry(a, carry);
    people.push(a);
    return a;
  }

  function setCarry(a, kind) {
    if (a.carryK === kind) return;
    a.carryK = kind;
    a.person.setCarry?.(kind);
  }
  function raise(a, side, f, o) {
    a.person.setArmRaise(side, f, o);
    if (side === 'L') a.useL = true;
    else a.useR = true;
  }
  function hide(a) {
    a.hidden = true;
    a.person.group.visible = false;
    a.vanishWhenUnseen = false;
    a.onArrive = null;
    a.free = false;
  }
  function show(a, x, z, yaw) {
    a.hidden = false;
    a.person.group.visible = true;
    a.x = x;
    a.z = z;
    a.y = 0;
    a.yaw = a.yawT = yaw;
    a.v = 0;
    a.vx = a.vz = a.wx = a.wz = 0;
    a.wait = 0;
    a.freeze = 0;
    a.stare = 0;
  }
  function recolour(a, coat) {
    a.person.setColours?.({ coat });
  }

  // --- Moving ------------------------------------------------------------------------------------
  const steer = createSteer();
  const ME = { x: 0, z: 0, vx: 0, vz: 0, gx: 0, gz: -1, speed: 0, side: 0, dt: 0.05, horizon: 3 };
  const PICK = { vx: 0, vz: 0, side: 0, dmin: Infinity, free: true };
  const SM = { vx: 0, vz: 0 };
  // What okMove() checks for the person being moved: set before each steer.solve().
  const MV = { a: null, dt: 0.05, route: false, ground: true, open: true, straight: false, here: 0, inRoad: false, lat: 0, car: false, far: Infinity };
  let LX = 0; // the nearest point of the route line, left by lineDist()
  let LZ = 0;
  // Can somebody stand here (no wall, bench, fence or lamppost)?
  const openAt = (x, z) => way.straight(x - 0.001, z, x, z);
  const chasing = () => officials.state === 'coming' || officials.state === 'caught';

  // How far round the player somebody goes (middle to middle); 0: they come right up to them.
  function playerGap(a) {
    if (a.kind === 'official') return chasing() || patrol.on ? 0 : PLAYER_GAP;
    if (a.doing === 'follow') return 1.0; // a step behind and to the side, never under their feet
    return P.speed > 3.7 ? PLAYER_RUN_GAP : PLAYER_GAP;
  }

  // Distance from (x, z) to the route line near where `a` is: this stretch, the next and the last.
  function lineDist(a, x, z) {
    const u = clamp((x - a.ax) * a.dx + (z - a.az) * a.dz, 0, a.len);
    LX = a.ax + a.dx * u;
    LZ = a.az + a.dz * u;
    let best = Math.hypot(x - LX, z - LZ);
    for (let k = -1; k <= 1; k += 2) {
      const A = N[a.path[a.seg + (k < 0 ? -1 : 1)]];
      const B = N[a.path[a.seg + (k < 0 ? 0 : 2)]];
      if (!A || !B) continue;
      const ex = B.x - A.x;
      const ez = B.z - A.z;
      const t = clamp(((x - A.x) * ex + (z - A.z) * ez) / (ex * ex + ez * ez || 1e-9), 0, 1);
      const qx = A.x + ex * t;
      const qz = A.z + ez * t;
      const d = Math.hypot(x - qx, z - qz);
      if (d < best) {
        best = d;
        LX = qx;
        LZ = qz;
      }
    }
    return best;
  }

  // May the person in MV take velocity (vx, vz)? Looks half a metre or so ahead.
  function okMove(vx, vz) {
    const a = MV.a;
    const sp = Math.hypot(vx, vz);
    if (sp < 1e-6) return true;
    // In a doorway, or squeezed somewhere that is not open ground: straight on or not at all.
    if (MV.straight && (vx * ME.gx + vz * ME.gz) / sp < 0.97) return false;
    const look = Math.max(0.05, Math.min(Math.max(0.55, sp * 0.5), MV.far)); // (not past the end of their way)
    const px = a.x + (vx / sp) * look;
    const pz = a.z + (vz / sp) * look;
    // Nor into the side of a car or the bus. (After a good while of waiting, anything is better
    // than a street that never moves again.)
    if (a.byCar < (a.kind === 'official' ? 2 : 20)) {
      if (solid(px, pz) > MV.here + 1e-4 || solid(a.x + vx * MV.dt, a.z + vz * MV.dt) > MV.here + 1e-4) {
        MV.car = true;
        return false;
      }
    }
    let lat = 0;
    if (MV.route) {
      lat = lineDist(a, px, pz);
      if (lat > (a.carW ? 2 * LEAVE : LEAVE) && lat > MV.lat) return false;
      // Into the road only where the footpath itself crosses it, close to the line.
      if (road(px, pz)) {
        const lineInRoad = road(LX, LZ);
        const room = a.carW ? 0.9 + Math.abs(a.dodge) : 0.6; // round a car that stays, no wider
        if (lat > room && lat > MV.lat + 0.01) return false;
        if (!MV.inRoad) {
          if (!lineInRoad && !a.carW) return false;
          if (a.kind !== 'official' && !a.carW && a.byCar < 20 && !clearAcross(a, a.u)) {
            MV.car = true;
            return false;
          }
        }
      }
    }
    if (MV.ground && !(MV.route && lat < 0.3)) {
      if (!openAt(px, pz)) return false;
      // and nothing thin (a lamppost, a bollard) between here and there
      if (MV.open) {
        const ux = vx / sp;
        const uz = vz / sp;
        if (!openAt(a.x + ux * look * 0.5, a.z + uz * look * 0.5)) return false;
        const q = Math.min(0.2, look);
        if (!openAt(a.x + ux * q, a.z + uz * q)) return false;
      }
    }
    return true;
  }

  // Everybody near `a`, for steer.js.
  function gatherPeers(a) {
    for (let i = 0; i < people.length; i++) {
      const o = people[i];
      if (o === a || o.hidden) continue;
      const dx = o.x - a.x;
      const dz = o.z - a.z;
      if (dx * dx + dz * dz > 36) continue;
      if (o === a.mateA || o.mateA === a) steer.add(o.x, o.z, o.vx, o.vz, 0.5, 0.3, 0.35);
      else steer.add(o.x, o.z, o.vx, o.vz, o.sitting ? 0.6 : PEER_GAP, o.v > 0.1 ? 0.6 : 0.8, PEER_HARD);
    }
  }

  // One step for `a`, wanting to go in unit direction (gx, gz) at `speed`, round the player (pg:
  // the gap to keep, 0 none) and, if `peers`, everybody else. MV must be set. Moves them, and
  // sets their velocity, speed (legs) and the way they face.
  function steerStep(a, gx, gz, speed, dt, pg, peers) {
    const dP = distP(a.x, a.z);
    ME.x = a.x;
    ME.z = a.z;
    ME.vx = a.vx;
    ME.vz = a.vz;
    ME.gx = gx;
    ME.gz = gz;
    ME.speed = speed;
    ME.dt = dt;
    // The side chosen holds while the player is near and ahead; then it is forgotten.
    if (dP > 8 || (P.x - a.x) * gx + (P.z - a.z) * gz < -1.5) a.pass = 0;
    ME.side = a.pass;
    MV.car = false;
    if (MV.here > ESCAPE && escapeCar(a)) {
      // Caught inside a car's outline (it stopped on them, or they were put there): out the
      // shortest way first, whatever the footpath says.
      PICK.vx = EX * 0.9;
      PICK.vz = EZ * 0.9;
    } else if (dP < FULL || inView(a.x, a.z, 0.2)) {
      steer.clear();
      if (pg > 0 && P.seen) steer.add(P.x, P.z, P.vx, P.vz, pg, 1.5, Math.min(PLAYER_HARD, pg), true);
      if (peers) gatherPeers(a);
      steer.solve(ME, okMove, PICK);
      a.pass = PICK.side;
    } else {
      // Far off and out of sight: straight on, if that may be taken; nobody else is looked at.
      PICK.vx = gx * speed;
      PICK.vz = gz * speed;
      if (!okMove(PICK.vx, PICK.vz)) {
        steer.clear();
        steer.solve(ME, okMove, PICK);
      }
    }
    // The choice may flick between two near headings from one frame to the next: what they aim
    // for follows it a little behind, so the body does not wobble.
    if (a.wx === undefined || MV.here > ESCAPE) {
      a.wx = PICK.vx;
      a.wz = PICK.vz;
    } else {
      const kw = Math.min(1, dt * 8);
      a.wx += (PICK.vx - a.wx) * kw;
      a.wz += (PICK.vz - a.wz) * kw;
    }
    smooth(a.vx, a.vz, a.wx, a.wz, dt, SM);
    let vx = SM.vx;
    let vz = SM.vz;
    // Whatever the smoothing left: never nearer the player than PLAYER_HARD by their own step...
    if (pg > 0 && dP < PLAYER_HARD + 0.5) {
      const nd = Math.hypot(a.x + vx * dt - P.x, a.z + vz * dt - P.z);
      if (nd < Math.min(PLAYER_HARD, pg) && nd < dP) {
        const ux = (P.x - a.x) / (dP || 1);
        const uz = (P.z - a.z) / (dP || 1);
        const toward = vx * ux + vz * uz;
        if (toward > 0) {
          vx -= ux * toward;
          vz -= uz * toward;
        }
      }
    }
    // ... and never into a car.
    if ((vx || vz) && a.byCar < (a.kind === 'official' ? 2 : 20) && solid(a.x + vx * dt, a.z + vz * dt) > MV.here + 1e-4) {
      // Along its side, then, or not at all.
      if (!(solid(a.x + vx * dt, a.z) > MV.here + 1e-4)) vz = 0;
      else if (!(solid(a.x, a.z + vz * dt) > MV.here + 1e-4)) vx = 0;
      else vx = vz = 0;
    }
    // ... nor into a wall (the footpath line itself is always good ground).
    if ((vx || vz) && MV.ground && !openAt(a.x + vx * dt, a.z + vz * dt) && openAt(a.x, a.z) && !(MV.route && lineDist(a, a.x + vx * dt, a.z + vz * dt) < 0.3)) {
      if (openAt(a.x + vx * dt, a.z)) vz = 0;
      else if (openAt(a.x, a.z + vz * dt)) vx = 0;
      else vx = vz = 0;
    }
    let nx = a.x + vx * dt;
    let nz = a.z + vz * dt;
    if (a.box) {
      nx = clamp(nx, a.box.minX, a.box.maxX);
      nz = clamp(nz, a.box.minZ, a.box.maxZ);
    }
    // The slides along walls and cars and the box may have turned the step toward the player:
    // checked once more on the step as it will be taken.
    if (pg > 0 && dP < PLAYER_HARD + 0.5) {
      const hp = Math.min(PLAYER_HARD, pg);
      const nd = Math.hypot(nx - P.x, nz - P.z);
      if (nd < hp && nd < dP) {
        nx = a.x;
        nz = a.z;
      }
    }
    // Nobody walks briskly backwards or sideways: until the body has come round, a slow step.
    const sx = nx - a.x;
    const sz = nz - a.z;
    const sd = Math.hypot(sx, sz);
    if (dt > 0 && sd > SLOW_STEP * dt) {
      const fb = (-Math.sin(a.yaw) * sx - Math.cos(a.yaw) * sz) / sd;
      const most = fb >= 0.7 ? Infinity : Math.max(SLOW_STEP * dt, sd * clamp(fb + 0.3, 0, 1));
      if (sd > most) {
        nx = a.x + (sx / sd) * most;
        nz = a.z + (sz / sd) * most;
      }
    }
    a.vx = (nx - a.x) / (dt || 1);
    a.vz = (nz - a.z) / (dt || 1);
    a.x = nx;
    a.z = nz;
    a.v = Math.hypot(a.vx, a.vz);
    a.stepped = true;
    // Facing where they mean to go, if they mean to walk on; a short slow step back or aside is
    // taken without turning round (but not for long).
    const wsp = Math.hypot(a.wx, a.wz);
    if (wsp > 0.6) {
      a.yawT = faceYaw(a.wx, a.wz);
      a.turnRate = TURN;
      a.sideT = 0;
    } else if (a.v > 0.25) {
      const fw = (-Math.sin(a.yaw) * a.vx - Math.cos(a.yaw) * a.vz) / a.v;
      a.sideT = fw > 0.5 ? 0 : (a.sideT || 0) + dt;
      if (fw > 0.5 || a.sideT > 0.6) {
        a.yawT = faceYaw(a.vx, a.vz);
        a.turnRate = TURN;
      }
    }
  }

  // Whatever everybody's own steps came to: two bodies are never in the same place. Each gives a
  // little, the one standing less than the one walking, and slips by on the right.
  const close = [];
  function nudge(a, dx, dz, dt) {
    const x = a.x + dx;
    const z = a.z + dz;
    if (a.box && (x < a.box.minX || x > a.box.maxX || z < a.box.minZ || z > a.box.maxZ)) return;
    if (!openAt(x, z) && openAt(a.x, a.z)) return;
    if (solid(x, z) > solid(a.x, a.z) + 1e-4) return;
    if (road(x, z) && !road(a.x, a.z)) return; // not off the kerb
    if (P.seen && Math.hypot(x - P.x, z - P.z) < Math.min(PLAYER_HARD, distP(a.x, a.z))) return;
    a.x = x;
    a.z = z;
    a.gaveX = (a.gaveX || 0) + dx;
    a.gaveZ = (a.gaveZ || 0) + dz;
  }
  // (Whoever is busy getting out of the player's way, or has come for them, is given way to.)
  const gives = (a) => (a.sitting || a.talking || a.kind === 'wall' ? 0 : a.kind === 'official' ? 0.05 : (a.v > 0.05 ? 1 : 0.4) * (distP(a.x, a.z) < 1.8 ? 0.1 : 1));
  function keepApart(dt) {
    if (!(dt > 0)) return;
    close.length = 0;
    for (const a of people) if (!a.hidden && distP(a.x, a.z) < FULL + 12) close.push(a);
    for (let i = 0; i < close.length; i++) {
      const a = close[i];
      for (let j = i + 1; j < close.length; j++) {
        const b = close[j];
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        if (dx > BODY || dx < -BODY || dz > BODY || dz < -BODY) continue;
        let d = Math.hypot(dx, dz);
        const room = a.role === 'child' && b.role === 'child' ? 0.4 : BODY;
        if (d >= room) continue;
        if (a.kind === 'official' && b.kind === 'official') continue; // always side by side
        const wa = gives(a);
        const wb = gives(b);
        if (!(wa + wb)) continue;
        if (d < 1e-3) {
          dx = Math.sin(i);
          dz = Math.cos(i);
          d = 1;
        }
        const by = Math.min(room - Math.min(d, room), 2.6 * dt) / (wa + wb);
        // Out, and a little round: two who meet head on pass each other.
        const ux = (dx - 0.5 * dz) / d;
        const uz = (dz + 0.5 * dx) / d;
        nudge(a, -ux * by * wa, -uz * by * wa, dt);
        nudge(b, ux * by * wb, uz * by * wb, dt);
      }
    }
  }

  // The shortest way out of a car's outline, on open ground: left in EX, EZ (unit). false: none.
  let EX = 0;
  let EZ = 0;
  function escapeCar(a) {
    let best = MV.here;
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * TAU;
      const ux = Math.sin(ang);
      const uz = Math.cos(ang);
      const d = solid(a.x + ux * 0.4, a.z + uz * 0.4);
      if (d < best - 1e-3 && openAt(a.x + ux * 0.4, a.z + uz * 0.4)) {
        best = d;
        EX = ux;
        EZ = uz;
      }
    }
    return best < MV.here;
  }

  // Straight to a point (for people who keep to their own patch of pavement), round the player
  // and others. true once there. `pass`: a point on the way, not slowed down for.
  function moveTo(a, tx, tz, speed, dt, ignoreOthers = false, pass = false) {
    const dx = tx - a.x;
    const dz = tz - a.z;
    const d = Math.hypot(dx, dz);
    if (d < (pass ? 0.2 : 0.06)) {
      if (!pass) a.v = 0;
      return true;
    }
    MV.a = a;
    MV.dt = dt;
    MV.route = false;
    MV.far = d;
    MV.here = solid(a.x, a.z);
    MV.inRoad = false;
    MV.open = openAt(a.x, a.z);
    MV.ground = !a.box && MV.open && openAt(tx, tz);
    MV.straight = !a.box && !MV.ground;
    const want = pass ? speed : Math.min(speed, 0.15 + 1.8 * d);
    steerStep(a, dx / d, dz / d, want, dt, playerGap(a), !ignoreOthers && a.squeeze <= 0 && !a.box);
    a.blockedByCar = MV.car;
    if (a.v < 0.05 && d > 0.1) {
      a.wait += dt;
      if (MV.car) a.byCar += dt;
    } else if (a.v > 0.2) {
      a.wait = 0;
      if (a.byCar > 0) a.byCar -= dt * 0.5;
    }
    return false;
  }

  function setSeg(a) {
    const A = N[a.path[a.seg]];
    const B = N[a.path[a.seg + 1]] || A;
    a.ax = A.x;
    a.az = A.z;
    const dx = B.x - A.x;
    const dz = B.z - A.z;
    a.len = Math.hypot(dx, dz) || 1e-6;
    a.dx = dx / a.len;
    a.dz = dz / a.len;
    a.k0 = straightOn(a.path, a.seg) ? 0 : 1;
    a.k1 = straightOn(a.path, a.seg + 1) ? 0 : 1;
  }
  // Does the way run straight on through place j of a path?
  function straightOn(path, j) {
    const A = N[path[j - 1]];
    const B = N[path[j]];
    const C = N[path[j + 1]];
    if (!A || !B || !C) return false;
    const ux = B.x - A.x;
    const uz = B.z - A.z;
    const vx = C.x - B.x;
    const vz = C.z - B.z;
    return ux * vx + uz * vz > 0.999 * Math.hypot(ux, uz) * Math.hypot(vx, vz);
  }
  let RX = 0;
  let RZ = 0;
  // Where someone is at distance u along their current segment, with their side offset. At a
  // corner the offset shrinks to nothing, so that the turn is smooth; straight on, it stays.
  function routePos(a, u) {
    const f = Math.min(1 - a.e0 * (1 - clamp(u / FADE, 0, 1)), 1 - a.e1 * (1 - clamp((a.len - u) / FADE, 0, 1)));
    const o = a.off * f;
    RX = a.ax + a.dx * u - a.dz * o; // their right of travel is (-dz, dx)
    RZ = a.az + a.dz * u + a.dx * o;
  }
  function atNode(a, id) {
    a.resume = null;
    a.dodge = 0;
    a.e0 = 1;
    a.e1 = 0;
    a.path = [id];
    a.seg = 0;
    a.u = 0;
    a.len = 1;
    // Somebody in sight who has just walked up to it stays where their feet are (no hop: the
    // next way out of here starts from where they stand).
    if (a.hidden || Math.hypot(a.x - N[id].x, a.z - N[id].z) > 0.6) {
      a.x = N[id].x;
      a.z = N[id].z;
    }
  }
  function endNode(a) {
    return a.path.length ? a.path[a.path.length - 1] : routes.near(a.x, a.z);
  }
  // Set off for a node along the routes. Keeps going along the current segment first. `skip`:
  // a node to stay away from.
  function goTo(a, dest, skip = '') {
    a.resume = null;
    if (a.path.length >= 2 && a.seg < a.path.length - 1) {
      const from = a.path[a.seg];
      const next = a.path[a.seg + 1];
      const rest = routes.path(next, dest, skip);
      if (!rest.length) return false;
      a.path = [from, ...rest];
      a.seg = 0;
      setSeg(a);
      return true;
    }
    const at = endNode(a);
    const p = routes.path(at, dest, skip);
    if (!p.length) return false;
    a.path = p.length === 1 ? [at] : p;
    a.seg = 0;
    a.u = 0;
    a.e0 = 1;
    a.e1 = 0;
    if (a.path.length >= 2) {
      setSeg(a);
      // They may be standing a step off the corner, having just gone round somebody: from there.
      const rx = a.x - a.ax;
      const rz = a.z - a.az;
      const r = rx * rx + rz * rz;
      if (!a.hidden && r > 1e-4 && r < 6) {
        a.u = rx * a.dx + rz * a.dz;
        a.off = rz * a.dx - rx * a.dz;
        a.e0 = 0;
      }
    }
    return true;
  }
  function onRoute(a) {
    return a.path.length >= 2 && a.seg < a.path.length - 1;
  }

  // Where along their stretch they are now, and on to the next stretch once they are round the
  // corner (or nearly at its end).
  function track(a) {
    for (;;) {
      const u = (a.x - a.ax) * a.dx + (a.z - a.az) * a.dz;
      a.u = clamp(u, 0, a.len);
      if (a.seg >= a.path.length - 2) return;
      let next = u >= a.len - 0.3;
      if (!next && u > a.len - 3) {
        const B = N[a.path[a.seg + 1]];
        const C = N[a.path[a.seg + 2]];
        const ex = C.x - B.x;
        const ez = C.z - B.z;
        const l = Math.hypot(ex, ez) || 1e-6;
        const u2 = ((a.x - B.x) * ex + (a.z - B.z) * ez) / l;
        const l2 = Math.abs((a.x - B.x) * ez - (a.z - B.z) * ex) / l;
        next = u2 > 0 && l2 <= Math.abs((a.x - a.ax) * a.dz - (a.z - a.az) * a.dx);
      }
      if (!next) return;
      a.seg++;
      a.e0 = a.e1;
      a.e1 = 0;
      setSeg(a);
    }
  }
  let CX = 0;
  let CZ = 0;
  // The point s metres on from the start of their present stretch, off the line by `off` to their
  // right (less at corners and at the end, so turns stay smooth). Leaves it in CX, CZ.
  function wayPoint(a, s, off) {
    let seg = a.seg;
    let A = N[a.path[seg]];
    let B = N[a.path[seg + 1]];
    let len = a.len;
    let dx = a.dx;
    let dz = a.dz;
    while (s > len && seg < a.path.length - 2) {
      s -= len;
      seg++;
      A = B;
      B = N[a.path[seg + 1]];
      len = Math.hypot(B.x - A.x, B.z - A.z) || 1e-6;
      dx = (B.x - A.x) / len;
      dz = (B.z - A.z) / len;
    }
    s = clamp(s, 0, len);
    if (off) {
      let f = 1;
      if (seg >= a.path.length - 2 || !straightOn(a.path, seg + 1)) f = Math.min(f, (len - s) / FADE);
      if (seg > 0 && !straightOn(a.path, seg)) f = Math.min(f, s / FADE);
      off *= clamp(f, 0, 1);
    }
    CX = A.x + dx * s - dz * off;
    CZ = A.z + dz * s + dx * off;
  }
  // How far on along their way the road begins (Infinity: not within `far` metres).
  function roadAhead(a, far) {
    for (let s = 0.25; s <= far; s += 0.25) {
      wayPoint(a, a.u + s, 0);
      if (road(CX, CZ)) return s;
    }
    return Infinity;
  }

  // Is somebody just ahead of `a` (going (gx, gz)) waiting too?
  function waitingAhead(a, gx, gz) {
    for (const o of people) {
      if (o === a || o.hidden) continue;
      const dx = o.x - a.x;
      const dz = o.z - a.z;
      if (dx * dx + dz * dz >= 2.25 || dx * gx + dz * gz <= 0 || o.v >= 0.1 || !(o.wait > 0.3 || o.sitting || !o.routed)) continue;
      // Somebody facing them, waiting for them to move, is not a queue to wait in: they would
      // wait for each other for ever.
      if (o.routed && o.wait > 0.3 && -Math.sin(o.yaw) * dx + -Math.cos(o.yaw) * dz < -0.5 * Math.hypot(dx, dz)) continue;
      return true;
    }
    return false;
  }
  // A car that is not going anywhere stands on their way: how far to the side (their right, metres)
  // a way runs past it, the nearer side first; 0: none.
  function carDetour(a) {
    for (let k = 1; k <= 6; k++) {
      for (let side = -1; side <= 1; side += 2) {
        const off = a.lane + side * k * 0.5;
        let open = true;
        for (let s = 0; s <= 6 && open; s += 0.4) {
          wayPoint(a, a.u + s, off);
          open = solid(CX, CZ) <= 0 && openAt(CX, CZ);
          // with room for a person either side
          for (let e = -0.45; e <= 0.45 && open; e += 0.9) {
            wayPoint(a, a.u + s, off + e);
            open = solid(CX, CZ) <= 0;
          }
        }
        if (open) return off - a.lane || 0.01;
      }
    }
    return 0;
  }

  // Is their own line clear of cars for the next few metres?
  function lineFree(a) {
    for (let s = 0; s <= 4; s += 0.4) {
      wayPoint(a, a.u + s, a.lane);
      if (solid(CX, CZ) > 0) return false;
    }
    return true;
  }

  // One step along the route. Returns true once the end of the path is reached.
  function routeMove(a, speed, dt, ignoreOthers = false) {
    if (!onRoute(a)) {
      a.v = 0;
      return true;
    }
    track(a);
    const last = a.seg >= a.path.length - 2;
    const E = N[a.path[a.seg + 1]];
    const toEnd = last ? Math.hypot(E.x - a.x, E.z - a.z) : Infinity;
    if (last && (toEnd < 0.1 || (a.u >= a.len - 0.02 && toEnd < 0.8))) {
      a.path = [a.path[a.path.length - 1]];
      a.seg = 0;
      a.u = 0;
      a.dodge = 0;
      a.carW = false;
      // Back at the last corner only because the way was blocked: round by another way if there
      // is one, else the same way again. This is not where they were going.
      if (a.resume) {
        const { dest, skip } = a.resume;
        if (dest !== a.path[0] && (goTo(a, dest, skip) || goTo(a, dest))) return false;
        a.resume = null;
      }
      return true;
    }
    if (a.aside > 0) a.aside -= dt;
    if (!a.carW) a.dodge = 0;
    else if ((a.look -= dt) <= 0) {
      a.look = 0.5;
      if (!a.dodge) a.dodge = carDetour(a);
      else if (lineFree(a)) {
        // Past it: back to their own side of the footpath.
        a.dodge = 0;
        a.carW = false;
        a.byCar = 0;
      }
    }
    // Aim for a point a little way on along their own side of the footpath (on the line itself
    // where there is no room beside it, or the one they walk with has found none).
    const ahead = a.u + clamp(speed * 1.3, 1.2, 2.2);
    const side = a.lane + (a.aside > 0 ? SIDE : 0);
    wayPoint(a, ahead, side + a.dodge);
    a.narrow = side !== 0 && !openAt(CX, CZ);
    if (a.narrow || (a.mateA && a.mateA.narrow)) wayPoint(a, ahead, a.dodge);
    let gx = CX - a.x;
    let gz = CZ - a.z;
    const gd = Math.hypot(gx, gz);
    if (gd < 1e-6) {
      gx = a.dx;
      gz = a.dz;
    } else {
      gx /= gd;
      gz /= gd;
    }
    let sp = last ? Math.min(speed, 0.2 + 1.6 * toEnd) : speed;
    // Running, and the way bends: slower round the corner, not wide of it.
    if (a.v > 1.6) {
      const c = (a.vx * gx + a.vz * gz) / a.v;
      if (c < 0.95) sp = Math.min(sp, Math.max(1.4, a.v * (0.4 + 0.6 * c)));
    }
    MV.a = a;
    MV.dt = dt;
    MV.route = true;
    MV.far = toEnd;
    MV.here = solid(a.x, a.z);
    MV.inRoad = road(a.x, a.z);
    MV.lat = lineDist(a, a.x, a.z);
    MV.ground = true;
    MV.open = openAt(a.x, a.z);
    MV.straight = false;
    // At the kerb, until the car on the line across has gone by.
    let kerb = false;
    if (a.kind !== 'official' && !MV.inRoad && a.byCar < 20 && !a.carW) {
      const k = roadAhead(a, 1.5);
      if (k < Infinity && !clearAcross(a, a.u)) {
        kerb = true;
        sp = Math.min(sp, Math.max(0, (k - 0.4) * 1.5));
        if (sp < 0.15) sp = 0;
      }
    }
    const pg = playerGap(a);
    steerStep(a, gx, gz, sp, dt, pg, !ignoreOthers && a.squeeze <= 0);
    if (a.v < 0.05 && speed > 0.1) {
      a.wait += dt;
      a.blockedByCar = MV.car || kerb;
      const pd = distP(a.x, a.z);
      a.blockedByPlayer = pg > 0 && pd < 3 && (P.x - a.x) * gx + (P.z - a.z) * gz > 0;
      if (a.blockedByCar) a.byCar += dt;
      if (a.byCar > 3) a.carW = true; // a car that is not going anywhere: round it
      // Behind somebody else for long: squeeze past for a moment (but wait with somebody who is
      // waiting themselves, at the kerb or for the player, unless it goes on and on).
      if (!a.blockedByCar && !a.blockedByPlayer && a.wait > 2.5 && (a.wait > 10 || !waitingAhead(a, gx, gz))) {
        a.squeeze = 1.5;
        a.wait = 0;
      }
      // No way round, for long: back the way they came.
      // (A player pressing on against a wall is not going anywhere either.)
      if ((a.blockedByPlayer && P.vx * P.vx + P.vz * P.vz < 0.16 && a.wait > 4) || (a.blockedByCar && !kerb && a.wait > (MV.inRoad ? 4 : 10))) turnBack(a);
    } else if (a.v > 0.3) {
      a.wait = 0;
      if (a.byCar > 0) a.byCar -= dt * 0.5;
      else a.carW = false;
    }
    return false;
  }
  // About to step off the kerb: is there no car on their way, as far as it is in the road?
  function clearAcross(a, u) {
    let seg = a.seg;
    let A = N[a.path[seg]];
    let len = a.len;
    let dx = a.dx;
    let dz = a.dz;
    let off = a.off;
    let on = false;
    for (let s = 0; s < 9; s += 0.5) {
      u += 0.5;
      while (u > len) {
        u -= len;
        seg++;
        A = N[a.path[seg]];
        const B = N[a.path[seg + 1]];
        if (!B) return true;
        len = Math.hypot(B.x - A.x, B.z - A.z) || 1e-6;
        dx = (B.x - A.x) / len;
        dz = (B.z - A.z) / len;
        if (dx * a.dx + dz * a.dz < 0.99) off = 0; // round a corner
      }
      const x = A.x + dx * u - dz * off;
      const z = A.z + dz * u + dx * off;
      if (!road(x, z)) {
        if (on) break;
        continue;
      }
      on = true;
      if (solid(x, z)) return false;
    }
    return true;
  }
  const distTo = (a, p) => Math.hypot(a.x - p.x, a.z - p.z);
  function turnBack(a) {
    const from = a.path[a.seg];
    const next = a.path[a.seg + 1];
    // Turned back twice on the same stretch: still the first place they were going to.
    const dest = a.resume ? a.resume.dest : a.path[a.path.length - 1];
    a.wait = 0;
    if (a.u < 0.1) {
      // Still at the corner: another way from here, or the same one again.
      a.path = [from];
      a.seg = 0;
      a.u = 0;
      a.dodge = 0;
      if (goTo(a, dest, next) || goTo(a, dest)) return;
    }
    a.resume = { dest, skip: next };
    a.path = [next, from];
    a.seg = 0;
    a.u = Math.max(0, a.len - a.u);
    a.lane = -a.lane;
    a.off = -a.off; // the same spot, seen from the other way
    a.dodge = 0;
    a.aside = 0;
    [a.e0, a.e1] = [a.e1, a.e0];
    setSeg(a);
  }

  // Nodes not too far from a node, for people who keep to one part of town.
  function nodesNear(id, far) {
    const c = N[id];
    const out = nodeIds.filter((n) => Math.hypot(N[n].x - c.x, N[n].z - c.z) <= far);
    return out.length ? out : nodeIds;
  }
  function farthestFromPlayer(list) {
    let best = list[0];
    let bd = -1;
    for (const n of list) {
      const d = distP(N[n].x, N[n].z);
      if (d > bd) {
        bd = d;
        best = n;
      }
    }
    return best;
  }
  // Is anybody but `who` standing at a node, or on their way to stand there?
  function standsAt(id, who) {
    for (const w of walkers) if (w !== who && !w.hidden && w.path.length && w.path[w.path.length - 1] === id) return true;
    return false;
  }
  // Nobody stands about in the road, nor on a corner the bus cuts, nor where somebody else does.
  const standing = new Set(nodeIds.filter((n) => !road(N[n].x, N[n].z) && !swept(N[n].x, N[n].z)));
  const mayStand = (id, who) => standing.has(id) && !(who && standsAt(id, who));
  // The node whose distance from the player is nearest to d metres. `who` (optional): not one
  // where somebody else is standing, or on their way to stand.
  function nodeAt(d, who = null) {
    let best = nodeIds[0];
    let bd = Infinity;
    for (const n of nodeIds) {
      if (!mayStand(n, who)) continue;
      const e = Math.abs(distP(N[n].x, N[n].z) - d);
      if (e < bd) {
        bd = e;
        best = n;
      }
    }
    return best;
  }
  // A node between lo and hi metres from the player, out of their sight.
  function hiddenNode(lo, hi) {
    const ok = nodeIds.filter((n) => {
      const d = distP(N[n].x, N[n].z);
      return d >= lo && d <= hi && !inView(N[n].x, N[n].z, 0.2);
    });
    return ok.length ? pickOf(ok) : null;
  }
  // Somewhere with a building in between, when everything else lies in front of the player.
  function behindNode(lo, hi) {
    const ok = nodeIds.filter((n) => {
      const d = distP(N[n].x, N[n].z);
      return d >= lo && d <= hi && !clear(N[n].x, N[n].z, P.x, P.z);
    });
    return ok.length ? pickOf(ok) : null;
  }

  // --- Looking -----------------------------------------------------------------------------------
  function eyeY(a) {
    return a.y + a.person.height * 0.93;
  }
  // Head toward a point; the body turns too if the head alone cannot get there.
  function lookAt(a, tx, ty, tz, turnBody = true) {
    const dx = tx - a.x;
    const dz = tz - a.z;
    const want = faceYaw(dx, dz);
    const rel = wrap(want - a.yaw);
    if (turnBody && Math.abs(rel) > 1.1) a.yawT = want;
    a.hyT = clamp(rel, -1.2, 1.2);
    a.hpT = clamp(Math.atan2(eyeY(a) - ty, Math.hypot(dx, dz) || 0.01), -1.0, 1.0);
  }
  function lookAtPlayer(a, turnBody = true) {
    lookAt(a, P.x, P.eyeY, P.z, turnBody);
  }
  function nearestLamp(a) {
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < lampHeads.length; i++) {
      const d = (lampHeads[i].x - a.x) ** 2 + (lampHeads[i].z - a.z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  // --- Who is there ------------------------------------------------------------------------------
  const S = { x: -4.5, z: -41 }; // the statue (CITY.STATUE)
  const KIOSK = { x: 7, z: -38 }; // CITY.KIOSK
  const CLASS_BOX = { minX: -7, maxX: -2, minZ: -39, maxZ: -35.4 };
  const kids = [];
  for (let i = 0; i < 9; i++) {
    const k = add('kid', PEOPLE.child(i * 3 + 1), { character: 'secondGrader', box: CLASS_BOX });
    const front = i < 5;
    k.rx = front ? -5.9 + i * 0.7 : -5.55 + (i - 5) * 0.7;
    k.rz = front ? -36.3 : -37.1;
    k.lag = rand(0, 0.12);
    kids.push(k);
  }
  const teacher = add('teacher', { ...PEOPLE.adult(11), longCoat: true }, { place: 'proud', box: CLASS_BOX });

  // --- The townspeople's houses and places -------------------------------------------------------
  // A place is where a walk along the footpaths ends: a node of the net, then (for a door) a few
  // steps off it into the doorway, where they go out of sight.
  const notDoorNode = nodeIds.filter((n) => !/door|gate|site/.test(n));
  function nearOf(list, x, z) {
    let best = list[0];
    let bd = Infinity;
    for (const n of list) {
      const d = (N[n].x - x) ** 2 + (N[n].z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = n;
      }
    }
    return best;
  }
  const houses = [];
  for (const [i, d] of doors.entries()) {
    if (!d || d.empty || d.id === 'home' || !Number.isFinite(d.x) || !Number.isFinite(d.z)) continue;
    const ox = Math.sin(d.rotY || 0);
    const oz = Math.cos(d.rotY || 0);
    const outX = d.x + ox * 0.5;
    const outZ = d.z + oz * 0.5;
    const node = nearOf(notDoorNode, outX, outZ);
    if (!node || Math.hypot(N[node].x - outX, N[node].z - outZ) > 7.5 || !way.straight(outX, outZ, N[node].x, N[node].z)) continue;
    houses.push({ node, x: d.x, z: d.z, steps: [{ x: outX, z: outZ }, { x: d.x - ox * 0.3, z: d.z - oz * 0.3 }], indoor: true, door: i });
  }
  // The order in which the houses fill up: four on the home street, then all over the city, and
  // the rest of the home street last. The houses left over are the odd doors (doorPlan.js).
  const onHomeStreet = (h) => Math.abs(h.x) < 4 && h.z < -3 && h.z > -24;
  const first = new Set(houses.filter(onHomeStreet).slice(2, 2 + NEAR));
  const turn = (h) => (first.has(h) ? 0 : onHomeStreet(h) ? 2 : 1) + mix(townSeed, h.door, 5) * 0.99;
  houses.sort((p, q) => turn(p) - turn(q));
  if (!houses.length) houses.push({ node: notDoorNode[0], x: N[notDoorNode[0]].x, z: N[notDoorNode[0]].z, steps: [], indoor: true, door: 0 });
  const nodeOr = (id, x, z) => (N[id] ? id : nearOf(nodeIds, x, z));
  const ADULT_DOOR = anchors.adultDoor || { x: 2.2, z: -82 };
  const PLACE = {
    school: { node: nodeOr('door.school', 61, -26), steps: [{ x: 61.75, z: -26 }], indoor: true },
    work: { node: nodeOr('door.work', -54, -73), steps: [{ x: -54.9, z: -73 }], indoor: true },
    station: { node: nodeOr('door.station', -57, -27), steps: [{ x: -57.7, z: -27 }], indoor: true },
    // The entrance and the cartons: past the queue on its east side, into the adults' door.
    walk: { node: nodeOr('plaza.e2.2', 2.2, -77.6), steps: [{ x: 3.1, z: -79.4 }, { x: ADULT_DOOR.x + 0.5, z: ADULT_DOOR.z - 0.3 }], indoor: true, adultDoor: true },
    wall: { node: nodeOr('wall.site', 59, -73), steps: [], indoor: false },
    kiosk: { node: nodeOr('sq.kiosk', 5.6, -38), steps: [], indoor: false },
    bus: { node: nodeOr('w.forecourt', -50, -27), steps: [], indoor: false },
    square: { node: nodeOr('sq.m.b', 0, -44), steps: [], indoor: false },
    loop: { node: nodeOr('sq.w.top', -9.9, -29.8), steps: [], indoor: false },
    park: { node: nodeOr('b.m1', 0, -60), steps: [], indoor: false },
    player: { node: '', steps: [], indoor: false },
  };
  // The market, at one stall or another.
  const STALLS = ['market.c2', 'market.me', 'market.c1', 'market.mm'].filter((id) => N[id]);
  PLACE.shop = { node: STALLS[0] || PLACE.square.node, nodes: STALLS, steps: [], indoor: false };
  const CD = anchors.wellnessDoor;
  PLACE.centre = CD ? { node: nearOf(nodeIds, CD.x, CD.z), steps: [{ x: CD.x, z: CD.z }], indoor: true } : PLACE.work;
  PLACE.home = null; // each person's own house
  // The stroller's lap round the square.
  const LOOP = ['sq.w.top', 'sq.w.bottom', 'sq.e.bottom', 'sq.e.top'].filter((n) => N[n]);
  // Where people stand about in the square, two by two: off the route lines and clear of the
  // statue, the class, the kiosk and the benches.
  const SQUARE_SPOTS = [];
  for (const id of nodeIds) {
    if (!/^sq\./.test(id)) continue;
    for (const [dx, dz] of [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]]) {
      const x = N[id].x + dx;
      const z = N[id].z + dz;
      if (x < -10 || x > 10 || z > -30.6 || z < -51) continue;
      if (x > -8 && x < -1 && z < -34.5 && z > -42.5) continue; // the class and the statue
      if (Math.hypot(x - 7, z + 38) < 1.6 || Math.abs(z + 47) < 1.2) continue; // the kiosk, the benches
      SQUARE_SPOTS.push({ x, z, node: id, taken: null });
    }
  }
  // One at the kiosk, and the line behind them, clear of the way past.
  const KIOSK_LINE = [0, 1, 2, 3].map((i) => ({ x: KIOSK.x - 1.4 - i * 0.75, z: KIOSK.z + i * 0.65, taken: null }));

  // --- The townspeople ---------------------------------------------------------------------------
  const cast = makeCast({ seed: townSeed, houses: houses.length, count: residents });
  const walkers = [];
  const byRes = [];
  for (const r of cast) {
    const kid = r.role === 'child';
    const base = kid ? PEOPLE.child(r.id * 3 + 50) : PEOPLE.adult(r.id + 100);
    const look = lookFor({ seed: townSeed * 1000 + r.id, role: r.role, day });
    const a = add('walker', { ...base, ...look, ...(r.role === 'worker' ? PALE : null) }, { character: kid ? 'secondGrader' : 'citizen' });
    a.res = r;
    a.role = r.role;
    a.coat = r.role === 'worker' ? PALE.coat : look.coat || base.coat;
    a.house = houses[r.home % houses.length];
    a.plan = [];
    a.li = 0;
    a.leg = null;
    a.doing = 'in'; // in | out | go | there | back | enter | follow | wait | rejoin | homeSoon
    a.inPlace = a.house;
    a.phaseOff = R() * 10;
    a.seenT = 0;
    a.side = 1;
    a.target = null; // the place they are walking to
    a.steps = null; // the free steps left, into or out of a doorway
    a.si = 0;
    a.mateA = null;
    a.spot = null;
    a.trail = [];
    a.think = 0;
    walkers.push(a);
    byRes[r.id] = a;
  }

  const standers = [];
  for (let i = 0; i < 10; i++) standers.push(add('group', PEOPLE.adult(i + 40)));
  const neighbour = add('neighbour', PEOPLE.adult(7), { character: 'neighbour', place: 'nervous' });

  const sitters = [];
  for (let i = 0; i < 3; i++) sitters.push(add('sitter', PEOPLE.adult(i + 52), { carry: i === 0 ? 'sheet' : null }));

  const QUEUE_BOX = { minX: -12, maxX: 12, minZ: -83, maxZ: -76.2 };
  const queue = [];
  for (let i = 0; i < 4; i++) queue.push(add('queue', PEOPLE.adult(i + 60), { box: QUEUE_BOX }));

  // The man with the broom, between the kiosk row and the square's middle row, off every route
  // line. (The painters are somebody else's: they come through adopt().)
  const SWEEP = { minX: 1.6, maxX: 3.8, minZ: -41.3, maxZ: -40.7 };
  const workers = [add('worker', { ...PEOPLE.adult(72), ...PALE }, { box: SWEEP, carry: 'broom' })];

  const YARD = { minX: 46.5, maxX: 59.5, minZ: -35.5, maxZ: -16.5 };
  const yard = [];
  for (let i = 0; i < 4; i++) yard.push(add('yard', PEOPLE.child(i * 5 + 30), { character: 'secondGrader', box: YARD }));

  const wallFacer = add('wall', { ...PEOPLE.adult(77), longCoat: false }, { talk: false });

  // Kept out of sight until an event needs them.
  const extras = [];
  for (let i = 0; i < 4; i++) extras.push(add('extra', PEOPLE.adult(i + 80)));
  const scarfMan = add('scarf', { ...PEOPLE.greyCoat, scarf: SCARF_RED }, { talk: false });
  const followers = [0, 1].map((i) => add('follower', { ...PEOPLE.greyCoat, hat: GREY_HAT, hair: i ? '#3a332e' : '#6b6259' }, { talk: false }));
  const officers = [0, 1].map((i) => add('official', { ...PEOPLE.greyCoat, hat: GREY_HAT, height: 1.8 + i * 0.04 }, { talk: false }));

  const RUNNERS = [extras[3], ...followers]; // the runner event's people (made once, not every frame)

  const ROUTED = new Set(['walker', 'extra', 'scarf', 'follower', 'official']);
  for (const a of people) a.routed = ROUTED.has(a.kind);
  // Everybody's role (src/data/routines.js), for conversations and the model's instructions.
  const ROLE_OF = { kid: 'child', yard: 'child', teacher: 'teacher', sitter: 'elder', worker: 'worker', follower: 'official', official: 'official' };
  for (const a of people) if (!a.role) a.role = ROLE_OF[a.kind] || 'adult';
  const ERRAND_OF = { kid: 'chant', yard: 'play', teacher: 'chant', sitter: 'sit', queue: 'queue', group: 'chat', neighbour: 'watch', wall: 'sit' };

  // --- Places --------------------------------------------------------------------------------------
  // Group spots, off the route lines' middles and away from doors and benches.
  // (Each is checked against the real route lines below, and dropped if too close.)
  const GROUP_SPOTS = [
    { x: -5.5, z: -31.8, n: 3 },
    { x: 5.5, z: -31.8, n: 2 },
    { x: 6.6, z: -41.3, n: 2 },
    { x: -5.0, z: -47.6, n: 3 },
    { x: 8.5, z: -80.3, n: 3 },
  ];
  const BENCHES = [
    { x: -8.5, z: -47 },
    { x: 5.5, z: -47 },
    { x: 8.5, z: -47 },
  ];
  const WALL_SPOTS = [
    { x: -3.0, z: -19.5, yaw: Math.PI / 2 },
    { x: 3.0, z: -12.5, yaw: -Math.PI / 2 },
    { x: -3.0, z: -9.0, yaw: Math.PI / 2 },
  ];
  const DOOR = anchors.adultDoor || { x: 2.2, z: -82 };
  const QX = DOOR.x;
  const QZ = DOOR.z + 0.9; // the front of the queue
  const QUEUE_IN = [
    { x: 11.2, z: -77.0 },
    { x: QX, z: -76.6 },
  ];
  const AVOID = [anchors.spawn || { x: 0, z: -0.4 }, anchors.exitSpawn || { x: -2.2, z: -80.6 }];

  function edgeDist(x, z) {
    let best = Infinity;
    for (const [a, b] of routes.edges) {
      const A = N[a];
      const B = N[b];
      if (!A || !B) continue;
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const l2 = dx * dx + dz * dz || 1e-9;
      const t = clamp(((x - A.x) * dx + (z - A.z) * dz) / l2, 0, 1);
      best = Math.min(best, Math.hypot(x - A.x - dx * t, z - A.z - dz * t));
    }
    return best;
  }
  const groupSpots = GROUP_SPOTS.filter((g) => edgeDist(g.x, g.z) > 1.3);

  // --- The class ---------------------------------------------------------------------------------
  const cls = { mode: 'chant', t: 0, dur: 0, line: -1, waveCd: 0, sayCd: 4, out: 0, saidAt: -99 };
  const CHAT_SPOTS = [
    { x: -6.3, z: -38.3 },
    { x: -6.3, z: -36.0 },
    { x: -2.7, z: -38.3 },
    { x: -2.7, z: -36.0 },
  ];
  const KID_ACTS = ['talk', 'talk', 'whisper', 'hop', 'point', 'listen'];

  function classChat() {
    cls.mode = 'chat';
    cls.t = 0;
    cls.dur = rand(30, 45);
    const spots = CHAT_SPOTS.slice().sort(() => R() - 0.5);
    for (let i = 0; i < 8; i++) {
      const k = kids[i];
      const s = spots[i >> 1];
      const side = i % 2 ? 1 : -1;
      k.tx = s.x + side * 0.38;
      k.tz = s.z + rand(-0.1, 0.1);
      k.partner = kids[i ^ 1];
      k.task = 'talk';
      k.taskT = rand(0.5, 3);
    }
    const lone = kids[8];
    lone.tx = -4.5;
    lone.tz = -38.6;
    lone.partner = null;
    lone.task = 'sky';
    lone.taskT = rand(2, 4);
  }
  function classGather() {
    cls.mode = 'gather';
    cls.t = 0;
    for (const k of kids) {
      k.tx = k.rx;
      k.tz = k.rz;
    }
  }
  function classChant(t = 0) {
    cls.mode = 'chant';
    cls.t = t;
    cls.line = Math.floor(t / LINE_T) - 1;
    cls.lines = Math.floor(rand(3, 5));
    for (const k of kids) {
      k.tx = k.rx;
      k.tz = k.rz;
    }
  }
  // 0..1: how hard someone is pushed on this beat of the chant (0 during the rest).
  function pulse(t) {
    const b = t / BEAT;
    if (b % 12 >= 10) return 0;
    const p = b - Math.floor(b);
    return p < 0.35 ? Math.sin((p / 0.35) * Math.PI) : 0;
  }

  function updateClass(dt) {
    cls.t += dt;
    cls.waveCd -= dt;
    cls.sayCd -= dt;
    const frozen = teacher.freeze > 0 || teacher.hidden || !!teacher.shift;
    if (!frozen) {
      if (cls.mode === 'chant') {
        const line = Math.floor(cls.t / LINE_T);
        if (line !== cls.line) {
          cls.line = line;
          // The words once in a while; the sound of it (chant) says the rest.
          if (line < cls.lines && time - cls.saidAt > 25 && overhear(kids[4], L.CHANT, L.SPEAKERS.class)) cls.saidAt = time;
        }
        if (line >= cls.lines) {
          overhear(teacher, L.TEACHER_LINES.end, L.SPEAKERS.teacher);
          classChat();
        }
      } else if (cls.mode === 'chat') {
        if (cls.sayCd <= 0) {
          cls.sayCd = rand(6, 10);
          const who = R() < 0.2 ? teacher : pickOf(kids);
          if (who === teacher) overhear(teacher, pickOf(L.TEACHER_LINES.chatter), L.SPEAKERS.teacher);
          else overhear(who, pickOf(L.KID_LINES), L.SPEAKERS.child);
        }
        if (cls.t > cls.dur) {
          overhear(teacher, L.TEACHER_LINES.start, L.SPEAKERS.teacher);
          classGather();
        }
      } else if (cls.mode === 'gather') {
        let all = true;
        for (const k of kids) if (Math.hypot(k.x - k.rx, k.z - k.rz) > 0.1) all = false;
        if (all || cls.t > 10) classChant(0);
      }
    }
    const chanting = cls.mode === 'chant' && !frozen && !teacher.hidden;
    const d = Math.hypot(P.x - S.x, P.z - (S.z + 4));
    const want = chanting ? clamp(1 - (d - 3) / 32, 0, 1) : 0;
    cls.out += (want - cls.out) * Math.min(1, dt * 3);
    if (cls.out < 1e-4) cls.out = 0;
  }

  function updateKid(k, dt) {
    k.mood = cls.mode === 'chant' ? 'chanting' : 'chatting';
    if (cls.mode !== 'chant' || Math.hypot(k.x - k.tx, k.z - k.tz) > 0.06) {
      if (!moveTo(k, k.tx, k.tz, cls.mode === 'gather' ? 1.2 : 0.9, dt) && k.v > 0) return;
    }
    if (cls.mode === 'gather') {
      k.yawT = Math.PI;
      return;
    }
    if (cls.mode === 'chant') {
      // Facing out of the square, toward whoever is walking up; arms and a bounce on the beat.
      k.yawT = Math.PI;
      const p = pulse(cls.t - k.lag);
      raise(k, 'L', 0.15 + p * 0.55, 0.12);
      raise(k, 'R', 0.15 + p * 0.55, 0.12);
      k.y = p * 0.05;
      k.hpT = -0.1 - p * 0.12;
      k.hyT = 0;
      return;
    }
    // Chatter.
    k.y = 0;
    k.taskT -= dt;
    if (k.taskT <= 0) {
      k.taskT = rand(1.5, 4);
      const near = distP(k.x, k.z) < 9;
      if (near && cls.waveCd <= 0 && R() < 0.35) {
        k.task = 'wave';
        cls.waveCd = 20;
        k.taskT = 2.5;
      } else if (!k.partner) {
        k.task = pickOf(['sky', 'spin', 'hop', 'sky']);
      } else {
        k.task = pickOf(KID_ACTS);
      }
      if (k.task === 'spin') k.taskT = 1.2;
    }
    const pt = k.partner;
    if (pt) k.yawT = faceYaw(pt.x - k.x, pt.z - k.z);
    switch (k.task) {
      case 'talk':
        raise(k, 'R', 0.5 + Math.sin(time * 6 + k.lag * 40) * 0.25, 0.25);
        k.hpT = 0.1 + Math.sin(time * 3 + k.lag * 30) * 0.08;
        k.hyT = 0;
        break;
      case 'whisper':
        raise(k, 'R', 2.3, 0.55); // a hand up beside the mouth
        k.hyT = 0.3;
        k.hpT = 0.2;
        break;
      case 'hop':
        k.y = Math.abs(Math.sin(time * 9 + k.lag * 20)) * 0.14;
        break;
      case 'point':
        k.yawT = faceYaw(S.x - k.x, S.z - k.z);
        raise(k, 'R', 2.5, 0.1);
        k.hpT = -0.6;
        k.hyT = 0;
        break;
      case 'sky':
        k.hpT = -0.95;
        k.hyT = 0.2;
        break;
      case 'spin':
        k.yawT = k.yaw + 2;
        k.turnRate = 7;
        break;
      case 'wave':
        lookAtPlayer(k);
        k.yawT = faceYaw(P.x - k.x, P.z - k.z);
        raise(k, 'R', 2.7, 0.35 + Math.sin(time * 12) * 0.3);
        break;
      default:
        k.hpT = 0.05;
        k.hyT = 0;
    }
    if (k.task !== 'spin') k.turnRate = 5;
  }

  function updateTeacher(dt) {
    const a = teacher;
    moveTo(a, -4.5, -35.5, 1.0, dt);
    if (a.v > 0) return;
    if (cls.mode === 'chant') {
      a.yawT = 0; // facing the class
      const p = Math.sin((cls.t / BEAT) * Math.PI);
      raise(a, 'R', 1.3 + p * 0.45, 0.2);
      a.hpT = 0.15;
      a.hyT = 0;
    } else {
      a.yawT = 0;
      a.hyT = Math.sin(time * 0.4) * 0.9;
      a.hpT = 0.2;
    }
  }

  // --- The townspeople ---------------------------------------------------------------------------
  let now = NOW_DEFAULT; // the clock: minutes after midnight
  let searches = MAX_SEARCHES; // path searches left this frame
  let watchers = [];
  const goneKeys = new Set();
  const WALK_ACTS = ['window', 'band', 'camera', 'stand', 'window'];
  const CARRY_OF = { shop_home: 'box', deliver: 'box', work_go: 'sheet', kiosk: 'sheet' };

  function search(a, dest) {
    if (searches <= 0) return false;
    searches--;
    return goTo(a, dest);
  }
  // The node a walk to `pl` ends at. The observers' place is wherever the player is.
  function nodeFor(pl, a = null) {
    if (pl === PLACE.player) return nodeAt(rand(7, 11), a);
    return pl.nodes && pl.nodes.length && a ? pl.nodes[a.n % pl.nodes.length] : pl.node;
  }
  // Where a person comes out of (or goes into) a place: the last of its steps is the doorway.
  const doorwayOf = (pl) => (pl.steps.length ? pl.steps[pl.steps.length - 1] : N[pl.node]);
  const outsideOf = (pl) => (pl.steps.length ? pl.steps[0] : N[pl.node]);
  // Nobody appears where the player could see it happen.
  // `late`: minutes they have been kept waiting; after a while only a straight look stops them.
  function canAppear(pl, late = 0) {
    const o = outsideOf(pl);
    const d = distP(o.x, o.z);
    if (d < 3) return false;
    if (d > 4 && pl.door !== undefined && io.doorFree?.(pl.door)) return true; // it opens for them
    if (late > 20 && (d > 10 || !inView(o.x, o.z, 0.8))) return true;
    // Far off, a figure stepping out of a dark doorway is just somebody leaving the house
    // (the 'door' event lets the city swing the door for them).
    return d > 18 || !inView(o.x, o.z, 0.2) || !clear(o.x, o.z, P.x, P.z);
  }
  function doorEvent(a, pl, open) {
    if (pl.adultDoor) {
      emit('adultDoor', 1);
      q.doorT = 2.2;
    } else if (pl.door !== undefined) emit('door', { door: pl.door, x: pl.x, z: pl.z, open, key: a.key });
  }
  function dressFor(a, errand) {
    a.errand = errand;
    const look = lookFor({ seed: townSeed * 1000 + a.res.id, role: a.res.role, errand, day });
    if (a.res.role !== 'worker') a.person.dress?.(look);
    setCarry(a, CARRY_OF[errand] || null);
  }
  function speedFor(a, leg) {
    const s = leg && leg.speed ? leg.speed : a.res.speed;
    return a.role === 'observer' ? Math.min(1.05, s) : s;
  }

  // Out of the doorway of `from`, on the way to `to`. false: not now (seen, or no search left).
  function setOff(a, from, to, errand, next, speed, late = 0) {
    if (!canAppear(from, late) || searches <= 0) return false;
    const dest = nodeFor(to, a);
    if (!dest) return false;
    atNode(a, from.node);
    if (dest !== from.node && !search(a, dest)) return false;
    const dw = doorwayOf(from);
    show(a, dw.x, dw.z, 0);
    a.hidden = false;
    a.target = to;
    a.next = next;
    a.speedWant = speed;
    a.doing = 'out';
    a.free = true;
    a.box = null;
    a.steps = from.steps;
    a.si = from.steps.length - 2; // walk the steps backwards, out of the doorway
    a.stepsBack = true;
    // While the door opens; and a family comes out one after the other, not all at once.
    const after = (from.freeAt || 0) - time;
    a.hold = Math.max(from.door !== undefined ? 0.5 : 0, after < 8 ? after : 0); // (more: yesterday's)
    from.freeAt = time + a.hold + 0.8;
    a.hurry = errand === 'late' ? 999 : 0;
    dressFor(a, errand);
    doorEvent(a, from, 1);
    return true;
  }
  // Walk the free steps (into a doorway, or out of one to the node). true when done.
  function walkSteps(a, dt, speed) {
    for (;;) {
      const out = a.stepsBack;
      if (out ? a.si < -1 : a.si >= a.steps.length) return true;
      const p = out && a.si === -1 ? N[a.path[0]] : a.steps[a.si];
      if (!moveTo(a, p.x, p.z, speed, dt, true, out || a.si < a.steps.length - 1)) return false;
      a.si += out ? -1 : 1;
      dt = 0;
    }
  }
  function arrive(a) {
    const pl = a.target;
    // The door of the walk does not open after eight: home again.
    if (a.doing !== 'back' && pl === PLACE.walk && now >= HOURS.walkCloses - 3) return goHome(a);
    if (a.doing === 'back' || pl.indoor) {
      // Turning round at once at the school gate: the child goes in, the parent home.
      if (a.doing === 'go' && a.leg && a.leg.errand === 'school_run') {
        // Or straight on to work, if that is next.
        const l = a.plan[a.li];
        const to = l && l.errand === 'work_go' ? PLACE[l.to] : null;
        if (!to || !search(a, to.node)) return goHome(a);
        a.leg = l;
        a.li++;
        a.speedWant = speedFor(a, l);
        dressFor(a, l.errand);
        a.target = to;
        return undefined;
      }
      a.doing = 'enter';
      doorEvent(a, a.target, 1); // it is opened for them, or by them
      a.free = true;
      a.steps = pl.steps;
      a.si = 0;
      a.stepsBack = false;
      return;
    }
    a.doing = 'there';
    a.task = '';
    a.taskT = 0;
    a.leaveAt = a.leg && a.leg.until ? a.leg.until : now + 8;
    if (pl === PLACE.square || pl === PLACE.park) takeSpot(a);
    if (pl === PLACE.kiosk) joinLine(a);
  }
  // The end of the line at the kiosk, if they are nearly there and somebody is at it.
  function reachedLine(a) {
    if (a.target !== PLACE.kiosk || !KIOSK_LINE[0].taken || a.seg !== a.path.length - 2 || a.len - a.u > 3) return false;
    a.path = [a.path[a.seg]]; // which is where they go back to afterwards
    a.seg = 0;
    a.u = 0;
    return true;
  }
  function joinLine(a) {
    const s = KIOSK_LINE.find((k) => !k.taken);
    if (!s) return;
    s.taken = a;
    a.spot = s;
    a.free = true;
    a.task = 'toSpot';
  }
  function takeSpot(a) {
    let best = null;
    let bd = Infinity;
    for (const s of SQUARE_SPOTS) {
      if (s.taken) continue;
      const d = Math.hypot(s.x - a.x, s.z - a.z) + R() * 6;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (!best) return;
    best.taken = a;
    a.spot = best;
    a.free = true;
    a.task = 'toSpot';
  }
  function freeSpot(a) {
    if (a.spot) a.spot.taken = null;
    a.spot = null;
  }
  function goneIn(a) {
    const pl = a.target;
    doorEvent(a, pl, 0);
    hide(a);
    freeSpot(a);
    a.mateA = null;
    a.doing = 'in';
    a.inPlace = pl;
    if (pl === a.house) a.leg = null;
    else a.leaveAt = a.leg && a.leg.until ? a.leg.until : now + 10;
  }
  // From wherever they are on the footpaths, home.
  function goHome(a) {
    freeSpot(a);
    if (!search(a, a.house.node)) {
      a.doing = 'homeSoon'; // tried with no search left this frame: again next frame
      return false;
    }
    a.doing = 'back';
    a.target = a.house;
    a.free = false;
    a.box = null;
    if (a.leg) dressFor(a, a.leg.back);
    return true;
  }

  // Every half second, for the people indoors: is it time to come out?
  function due(a) {
    if (a.doing !== 'in' || a.gone) return;
    if (a.inPlace === a.house) {
      let l = a.plan[a.li];
      // A whole outing missed while nobody could come out: skip it.
      while (l && now > Math.max(l.at, l.until) + TRAVEL) l = a.plan[++a.li];
      if (!l || now < l.at) return;
      const m = l.mate >= 0 ? byRes[l.mate] : null;
      if (m && !m.gone && now < l.at + 20) {
        if (m.hidden && m.inPlace === a.house && m.leg !== l) {
          const ml = m.plan[m.li];
          if (ml && ml.at <= now && ml.to === l.to) return; // they go first
        }
      }
      const to = l.to === 'home' ? a.house : PLACE[l.to] || PLACE.square;
      if (!setOff(a, a.house, to, l.errand, 'go', speedFor(a, l), now - l.at)) return;
      a.leg = l;
      a.li++;
      walkBeside(a, m, to);
    } else if (now >= a.leaveAt) {
      const m = a.leg && a.leg.backMate >= 0 ? byRes[a.leg.backMate] : null;
      if (m && !m.gone && m.hidden && m.inPlace === a.inPlace && now < a.leaveAt + 15) return;
      if (!setOff(a, a.inPlace, a.house, a.leg ? a.leg.back : 'evening', 'back', speedFor(a, a.leg), now - a.leaveAt)) return;
      walkBeside(a, m, a.house);
    }
  }
  // Side by side with whoever they go with, if that person has just set off the same way.
  function walkBeside(a, m, to) {
    a.mateA = null;
    if (!m || m.gone || m.hidden || Math.hypot(m.x - a.x, m.z - a.z) > 8) return;
    if (m.target !== to && !(to === a.house && m.target === m.house && m.house === a.house)) return;
    pairWith(a, m);
    a.speedWant = m.speedWant;
  }
  // Beside `m`; or, if somebody already walks beside them, a step behind on their side (three
  // abreast do not fit on a pavement).
  function pairWith(a, m) {
    a.mateA = m;
    a.file = walkers.some((o) => o !== a && o.mateA === m && !o.hidden);
    if (a.file) a.lane = m.lane;
    else {
      a.lane = m.lane > 0 ? -0.25 : 0.25;
      m.lane = -a.lane;
    }
  }

  // Walking with somebody: keep level with them.
  function besideSpeed(a, sp) {
    const m = a.mateA;
    if (!m || m.hidden || m.gone || (m.doing !== a.doing && m.doing !== 'out')) {
      a.mateA = null;
      return sp;
    }
    const dx = m.x - a.x;
    const dz = m.z - a.z;
    // Parted (somebody was in the way, and they went round, or one turned back): each on their
    // own from here.
    if (dx * dx + dz * dz > 36 || (onRoute(m) && onRoute(a) && m.dx * a.dx + m.dz * a.dz < -0.3)) {
      a.mateA = null;
      return sp;
    }
    const ahead = dx * -Math.sin(a.yaw) + dz * -Math.cos(a.yaw);
    // Too narrow for two side by side: one behind the other.
    const behind = (a.narrow || m.narrow ? 1.0 : 0) + (a.file ? 1.0 : 0);
    return clamp(m.v + (ahead - behind) * 0.8, 0, Math.max(sp, m.speedWant) * 1.4);
  }

  function updateWalker(a, dt) {
    const observer = a.role === 'observer';
    a.mood = a.hurry > 0 && !observer ? 'hurrying' : a.doing === 'there' ? 'idle' : 'busy';
    const sp = a.hurry > 0 && !observer ? Math.max(2.3, a.speedWant) : a.speedWant;
    switch (a.doing) {
      case 'out':
        if (a.hold > 0) {
          a.hold -= dt;
          a.v = 0;
          break;
        }
        if (walkSteps(a, dt, Math.min(sp, 1.2))) {
          a.free = false;
          a.doing = a.next;
          a.steps = null;
        }
        break;
      case 'go':
      case 'back':
        if (routeMove(a, besideSpeed(a, sp), dt) || (a.doing === 'go' && reachedLine(a))) {
          arrive(a);
          // Straight on into the doorway, without a stop on the corner first.
          if (a.doing === 'enter' && walkSteps(a, dt, Math.min(sp, 1.1))) goneIn(a);
        }
        glance(a);
        break;
      case 'homeSoon':
        a.v = 0;
        goHome(a);
        break;
      case 'enter':
        if (walkSteps(a, dt, Math.min(sp, 1.1))) goneIn(a);
        break;
      case 'there':
        updateThere(a, dt);
        break;
      case 'follow':
        updateFollow(a, dt);
        break;
      case 'wait':
        a.v = 0;
        a.taskT -= dt;
        a.hyT = Math.sin(time * 0.5 + a.phaseOff) * 0.8;
        if (distP(a.x, a.z) < 5) lookAtPlayer(a, false);
        if (a.taskT <= 0) rejoin(a);
        break;
      case 'rejoin':
        updateRejoin(a, dt);
        break;
      default:
        a.v = 0;
    }
  }
  // Glance at the player, then look away.
  function glance(a) {
    const d = distP(a.x, a.z);
    if (d < 4 && a.glanceCd <= 0) {
      a.glanceT = 1.0;
      a.glanceCd = 7;
    }
    if (a.glanceT > 0) lookAtPlayer(a, false);
    else if (a.glanceCd > 5) a.hpT = 0.4;
  }

  // At a place in the open: chatting in the square, the stroller's laps, the kiosk, the wall,
  // or (the observers) somewhere near the player.
  function updateThere(a, dt) {
    if (now >= a.leaveAt && a.task !== 'toNode') {
      if (a.free) {
        a.task = 'toNode';
        a.tx = N[endNode(a)].x;
        a.tz = N[endNode(a)].z;
        if (a.target === PLACE.kiosk) freeSpot(a); // next, please
      } else {
        goHome(a);
        return;
      }
    }
    const pl = a.target;
    if (a.task === 'toNode') {
      if (moveTo(a, a.tx, a.tz, a.speedWant, dt)) {
        a.free = false;
        atNode(a, endNode(a));
        goHome(a);
      }
      return;
    }
    if (a.task === 'toSpot' && a.spot) {
      if (moveTo(a, a.spot.x, a.spot.z, a.speedWant, dt) || a.wait > 4) a.task = 'stand';
      return;
    }
    if (pl === PLACE.loop) {
      // On to the next corner of the lap (no search needed), without a stop at this one.
      for (let k = 0; k < 2; k++) {
        if (!onRoute(a)) goTo(a, LOOP[(LOOP.indexOf(endNode(a)) + 1) % LOOP.length]);
        if (!routeMove(a, a.speedWant, dt)) break;
      }
      a.hpT = 0.45; // eyes on the stroller
      return;
    }
    if (pl === PLACE.player) return updateWatch(a, dt);
    a.v = 0;
    a.taskT -= dt;
    if (pl === PLACE.kiosk) {
      const i = KIOSK_LINE.indexOf(a.spot);
      if (i > 0 && !KIOSK_LINE[i - 1].taken) {
        freeSpot(a);
        joinLine(a); // a step up
        return;
      }
      lookAt(a, KIOSK.x, 1.5, KIOSK.z);
      if (i <= 0) raise(a, 'R', 1.2, 0);
    } else if (pl === PLACE.wall) {
      a.yawT = -Math.PI / 2;
      raise(a, 'L', 1.1 + Math.sin(time * 2 + a.phaseOff) * 0.3, 0.1);
      raise(a, 'R', 1.1 + Math.sin(time * 2 + a.phaseOff) * 0.3, -0.1);
      a.hpT = 0.3;
    } else {
      // Standing in the square: with whoever is at the next spot, or watching the day go by.
      let near = null;
      for (const o of walkers) {
        if (o === a || o.hidden || o.doing !== 'there' || !o.spot) continue;
        if (Math.hypot(o.x - a.x, o.z - a.z) < 1.9) {
          near = o;
          break;
        }
      }
      if (a.role === 'child') {
        a.y = a.task === 'hop' ? Math.abs(Math.sin(time * 9 + a.phaseOff)) * 0.14 : 0;
        if (a.taskT <= 0) {
          a.task = pickOf(['hop', 'stand', 'spin', 'stand']);
          a.taskT = rand(1.5, 4);
        }
        if (a.task === 'spin') a.yawT = a.yaw + 2;
      } else if (near) {
        a.yawT = faceYaw(near.x - a.x, near.z - a.z);
        if (Math.sin(time * 0.7 + a.phaseOff) > 0.2) raise(a, 'R', 0.55 + Math.sin(time * 5 + a.phaseOff) * 0.3, 0.3);
        a.hyT = Math.sin(time * 0.9 + a.phaseOff) * 0.3;
      } else {
        if (a.taskT <= 0) {
          a.task = pickOf(WALK_ACTS);
          a.taskT = rand(3, 7);
          a.lampI = -1;
        }
        if (a.task === 'band') {
          raise(a, 'L', 1.4, -0.3);
          a.hpT = 0.6;
        } else if (a.task === 'camera') {
          const i = a.lampI >= 0 ? a.lampI : (a.lampI = nearestLamp(a));
          if (a.taskT > 2 && i >= 0) lookAt(a, lampHeads[i].x, lampHeads[i].y, lampHeads[i].z, false);
          else a.hpT = 0.5;
        } else {
          a.hyT = Math.sin(time * 0.3 + a.phaseOff) * 0.8;
          if (distP(a.x, a.z) < 4) lookAtPlayer(a, false);
        }
      }
    }
  }

  // The observers: never far from the player, never in a hurry, and when the player looks
  // straight at them they look away, a moment too late.
  function updateWatch(a, dt) {
    const d = distP(a.x, a.z);
    if (onRoute(a)) {
      // Somebody is standing where they were going: another place, then.
      if (a.seg === a.path.length - 2 && a.len - a.u < 2 && standsAt(endNode(a), a)) search(a, nodeAt(rand(7, 10), a));
      // Near enough: stop at the end of this stretch.
      if (!routeMove(a, a.speedWant, dt) && d < 7 && a.path.length > a.seg + 2 && mayStand(a.path[a.seg + 1], a)) a.path.length = a.seg + 2;
      return;
    }
    a.v = 0;
    a.taskT -= dt;
    if ((d > 15 || d < 3) && a.taskT <= 0) {
      a.taskT = 4;
      const n = nodeAt(rand(7, 10), a);
      if (n !== endNode(a)) search(a, n);
      return;
    }
    const dx = a.x - P.x;
    const dz = a.z - P.z;
    const seen = (dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / (d || 1) > 0.96 && d < 14;
    a.seenT = seen ? a.seenT + dt : Math.max(0, a.seenT - dt);
    if (a.seenT > 0.7) {
      // Too late: caught looking, so now the shop window is very interesting.
      a.hyT = 1.1;
      a.hpT = 0.35;
      a.seenT = Math.min(a.seenT, 3);
    } else lookAtPlayer(a, true);
  }

  // --- Doing what they were asked --------------------------------------------------------------
  function updateFollow(a, dt) {
    a.taskT -= dt;
    const d = distP(a.x, a.z);
    if (a.taskT <= 0 || d > 25) {
      overhear(a, pickOf(L.FOLLOW_DONE), speakerOf(a));
      rejoin(a);
      return;
    }
    // A step behind the player and to one side.
    const fx = -Math.sin(P.yaw);
    const fz = -Math.cos(P.yaw);
    const tx = P.x - fx * 1.4 - fz * 0.8 * a.side;
    const tz = P.z - fz * 1.4 + fx * 0.8 * a.side;
    if (Math.hypot(tx - a.x, tz - a.z) < 0.5) {
      a.v = 0;
      a.yawT = P.yaw;
      lookAtPlayer(a, false);
      return;
    }
    seek(a, tx, tz, dt, clamp(P.speed + 0.4, 1.2, 3.4));
  }
  // Back to the nearest corner on foot, then on with the day from there.
  function rejoin(a) {
    a.doing = 'rejoin';
    a.free = true;
    a.box = null;
    a.trail = [];
    a.think = 0;
    a.via = routes.near(a.x, a.z);
  }
  function updateRejoin(a, dt) {
    let n = N[a.via];
    if (distP(n.x, n.z) < 1.4) {
      // The player is standing on it: the next one along will do.
      const other = routes.neighbours(a.via).filter((id) => distP(N[id].x, N[id].z) >= 1.4);
      if (other.length) {
        a.via = other.reduce((b, id) => (Math.hypot(N[id].x - a.x, N[id].z - a.z) < Math.hypot(N[b].x - a.x, N[b].z - a.z) ? id : b));
        n = N[a.via];
      }
    }
    seek(a, n.x, n.z, dt, a.speedWant);
    if (Math.hypot(n.x - a.x, n.z - a.z) > 0.4) return;
    atNode(a, a.via);
    a.free = false;
    const l = a.leg;
    const to = a.goTo || (l && l.until > now && a.target !== a.house ? a.target : null);
    a.goTo = null;
    if (to && to !== a.house && search(a, nodeFor(to, a))) {
      a.target = to;
      a.doing = 'go';
    } else if (!goHome(a)) a.doing = 'homeSoon';
  }

  // Places by the names src/game/requests.js knows them by. The Centre stands where the park was.
  const GO_PLACES = {
    school: 'school', square: 'square', home: 'home', walk: 'walk', station: 'station', wall: 'wall', kiosk: 'kiosk', bus: 'bus',
    work: 'work', park: 'park', centre: 'park', bench: 'square', statue: 'square',
  };
  // After a conversation: 'follows', 'waits' or 'goes' (to place). true if they do it.
  function obey(key, act, { place = '' } = {}) {
    const a = byKey(key);
    if (!a || a.hidden) return false;
    a.talking = false;
    if (act === 'waits') {
      if (a.kind !== 'walker') return true; // they were staying where they are anyway
      a.doing = 'wait';
      a.taskT = 60;
      a.v = 0;
      freeSpot(a);
      a.free = true;
      return true;
    }
    if (a.kind !== 'walker') return false; // the class, the queue and the rest keep to their place
    if (act === 'follows') {
      freeSpot(a);
      a.doing = 'follow';
      a.taskT = 90;
      a.free = true;
      a.box = null;
      a.trail = [];
      a.think = 0;
      a.hurry = 0;
      a.side = R() < 0.5 ? 1 : -1;
      return true;
    }
    if (act === 'goes') {
      const id = GO_PLACES[place] || 'home';
      freeSpot(a);
      rejoin(a);
      if (id !== 'home') {
        a.goTo = PLACE[id];
        a.leg = { to: id, errand: a.errand, at: now, until: now + (PLACE[id].indoor ? 20 : 10), back: 'evening', mate: -1 };
      }
      return true;
    }
    return false;
  }
  const speakerOf = (a) => (ROLES[a.role] || ROLES.adult).label;

  // --- Groups, the neighbour, sitters, the queue, workers, the yard, the wall ----------------------
  const groups = [];

  function updateGroup(g, dt) {
    const near = Math.hypot(P.x - g.x, P.z - g.z);
    if (near < 3) g.quiet = true;
    else if (near > 4.5) g.quiet = false;
    g.t -= dt;
    if (g.t <= 0) {
      g.t = rand(2, 4);
      g.speaker = (g.speaker + 1 + Math.floor(R() * (g.members.length - 1))) % g.members.length;
    }
    if (!g.quiet) {
      g.sayT -= dt;
      if (g.sayT <= 0) {
        g.sayT = rand(7, 12);
        overhear(g.members[g.speaker], pickOf(L.GROUP_LINES), L.SPEAKERS.citizen);
      }
    }
    for (let i = 0; i < g.members.length; i++) {
      const a = g.members[i];
      if (heldUp(a) || a.yld) continue;
      a.mood = g.quiet ? 'quiet' : 'chatting';
      moveTo(a, a.tx, a.tz, 0.8, dt);
      if (a.v > 0) continue;
      a.yawT = faceYaw(g.x - a.x, g.z - a.z);
      if (g.quiet) {
        lookAtPlayer(a);
        continue;
      }
      const s = g.members[g.speaker];
      if (s === a) {
        raise(a, 'R', 0.55 + Math.sin(time * 5 + i) * 0.3, 0.3 + Math.sin(time * 3.3) * 0.15);
        a.hpT = 0.05;
        a.hyT = Math.sin(time * 0.9 + i) * 0.4;
      } else {
        lookAt(a, s.x, eyeY(s), s.z, false);
      }
    }
  }

  function updateNeighbour(a, dt) {
    a.mood = 'nervous';
    moveTo(a, a.tx, a.tz, 0.9, dt);
    if (a.v > 0) return;
    a.yawT = a.baseYaw;
    a.taskT -= dt;
    const d = distP(a.x, a.z);
    if (d < 8 && a.taskT > 0.6) lookAtPlayer(a, false);
    else {
      raise(a, 'L', 1.4, -0.3); // checks the band instead
      a.hpT = 0.6;
    }
    if (a.taskT <= 0) a.taskT = rand(1.5, 3.5);
  }

  function updateSitter(a) {
    a.mood = 'sitting';
    a.v = 0;
    if (a.carryK === 'sheet') {
      // The newspaper turns, slowly, to follow the player.
      const want = faceYaw(P.x - a.x, P.z - a.z);
      const d = distP(a.x, a.z);
      a.yawT = d < 16 ? Math.PI + clamp(wrap(want - Math.PI), -0.9, 0.9) : Math.PI;
      a.turnRate = 0.6;
      a.hpT = 0.25;
      return;
    }
    a.yawT = Math.PI;
    a.hyT = Math.sin(time * 0.3 + a.phase) * 0.8;
    a.hpT = 0.2;
    if (distP(a.x, a.z) < 5) lookAtPlayer(a, false);
  }

  const q = { t: 10, inside: null, insideT: 0, doorT: 0, since: 99 };
  function updateQueue(dt) {
    const front = queue[0];
    if (front.freeze <= 0 && front.stare <= 0 && !front.talking && !front.shift) q.t -= dt;
    q.since += dt;
    if (q.doorT > 0) {
      q.doorT -= dt;
      if (q.doorT <= 0) emit('adultDoor', 0);
    }
    // The person at the front goes in.
    if (q.t <= 0 && !q.inside && !front.talking && !front.hidden && !front.shift) {
      q.inside = front;
      q.insideT = 0;
      queue.shift();
      queue.push(front);
      front.task = 'in';
      q.since = 0;
      emit('adultDoor', 1);
      q.doorT = 2.2;
      sound.click?.();
    }
    if (q.inside) {
      const a = q.inside;
      q.insideT += dt;
      if (a.task === 'in') {
        if (moveTo(a, QX, DOOR.z - 0.4, 0.9, dt, true) || q.insideT > 5) {
          hide(a);
          a.task = 'out';
          q.insideT = 0;
        }
      } else if (q.insideT > 4 && present('queue', day, now)) {
        // Someone new joins the back, coming from somewhere the player is not looking.
        const p = QUEUE_IN.find((s) => !inView(s.x, s.z));
        if (p) {
          show(a, p.x, p.z, Math.PI);
          a.task = 'join';
          q.inside = null;
          q.t = rand(12, 20);
        }
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const a = queue[i];
      if (a.hidden || a === q.inside) continue;
      if (heldUp(a) || a.yld) continue;
      a.mood = 'queueing';
      // Shuffling forward one by one: the ones further back start a little later.
      if (q.since > 1 + i * 0.6 || a.task === 'join') moveTo(a, QX, QZ + i * 0.8, 0.6, dt);
      else a.v = 0;
      if (a.task === 'join' && Math.hypot(a.x - QX, a.z - QZ - i * 0.8) < 0.1) a.task = '';
      if (a.v === 0) {
        a.yawT = 0;
        a.hpT = 0.35;
        a.hyT = Math.sin(time * 0.25 + i) * 0.3;
      }
    }
  }

  // Sweeping: a step on with each stroke, the broom swung side to side over the ground in front
  // (the whole body turns a little with it; the broom is held in the right hand, the left lower down).
  function updateWorker(a, dt) {
    a.mood = 'working';
    const b = a.box;
    const stroke = time * 2.4 + a.phaseW;
    const push = Math.sin(stroke);
    if (moveTo(a, a.tx, a.tz, 0.2 + 0.35 * Math.max(0, push), dt)) a.tx = a.tx < (b.minX + b.maxX) / 2 ? b.maxX : b.minX;
    a.yawT = faceYaw(a.tx - a.x || 1e-3, 0) + Math.cos(stroke) * 0.32;
    a.turnRate = TURN;
    raise(a, 'L', 0.5, -0.25);
    a.hpT = 0.6;
    a.hyT = 0;
    a.taskT -= dt;
    if (a.taskT <= 0) {
      a.taskT = rand(8, 14);
      if (distP(a.x, a.z) < 5) overhear(a, pickOf(L.WORKER_LINES), L.SPEAKERS.worker);
    }
  }

  const tag = { it: 0, freeze: 0 };
  function updateYard(dt) {
    tag.freeze -= dt;
    const it = yard[tag.it];
    for (let i = 0; i < yard.length; i++) {
      const k = yard[i];
      if (heldUp(k)) continue;
      k.mood = 'playing';
      if (k === it) {
        if (tag.freeze > 0) {
          k.v = 0;
          k.hpT = 0.3;
          raise(k, 'R', 2.6, 0.2);
          continue;
        }
        let best = null;
        let bd = Infinity;
        for (const o of yard) {
          if (o === k) continue;
          const d = Math.hypot(o.x - k.x, o.z - k.z);
          if (d < bd) {
            bd = d;
            best = o;
          }
        }
        if (best) {
          moveTo(k, best.x, best.z, 2.6, dt, true);
          if (bd < 0.75 && best.talking === false) {
            tag.it = yard.indexOf(best);
            tag.freeze = 1.5;
          }
        }
      } else {
        const dx = k.x - it.x;
        const dz = k.z - it.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 5 && tag.freeze <= 0) {
          k.tx = clamp(k.x + (dx / d) * 3 + rand(-1, 1), YARD.minX, YARD.maxX);
          k.tz = clamp(k.z + (dz / d) * 3 + rand(-1, 1), YARD.minZ, YARD.maxZ);
          moveTo(k, k.tx, k.tz, 2.3, dt);
        } else if (moveTo(k, k.tx, k.tz, 1.1, dt) || k.wait > 1) {
          k.tx = rand(YARD.minX, YARD.maxX);
          k.tz = rand(YARD.minZ, YARD.maxZ);
          k.wait = 0;
        }
      }
      k.hpT = 0;
      k.hyT = 0;
    }
  }

  // --- Events ------------------------------------------------------------------------------------
  const ev = { list: [], i: 0, nextAt: 0, cur: null, id: '', t: 0, st: {} };

  function finishRoute(a) {
    let more = 6;
    a.onArrive = () => {
      const seen = inView(a.x, a.z, 0.2) && distP(a.x, a.z) < 60 && clear(a.x, a.z, P.x, P.z);
      const n = seen && more-- > 0 ? hiddenNode(14, 60) || behindNode(12, 60) : null;
      if (!n || n === endNode(a) || !goTo(a, n)) return hide(a);
      // Still in plain sight: on round a corner, and gone as soon as nobody is looking.
      a.vanishWhenUnseen = true;
      a.task = 'route';
      const next = a.onArrive0;
      a.onArrive = next;
      return undefined;
    };
    a.onArrive0 = a.onArrive;
  }
  // The person goes through the player's part of town: from start, past the player, and on.
  function pathPast(a, start, speed) {
    const pn = routes.near(P.x, P.z);
    const p1 = routes.path(start, pn);
    const beyond = nodesNear(pn, 32).filter((n) => Math.hypot(N[n].x - N[start].x, N[n].z - N[start].z) > 18);
    if (p1.length < 2 || !beyond.length) return false;
    const p2 = routes.path(pn, pickOf(beyond));
    if (p2.length < 2) return false;
    atNode(a, start);
    a.box = null;
    a.place = '';
    setCarry(a, null);
    a.path = p1.concat(p2.slice(1));
    a.seg = 0;
    a.u = 0;
    setSeg(a);
    a.speedWant = speed;
    a.task = 'route';
    finishRoute(a);
    return true;
  }
  function stopRoute(a) {
    a.task = 'stand';
    a.onArrive = null;
  }

  const EVENTS = {
    chime: {
      start() {
        sound.chime?.();
        everyoneStops(8);
        ev.st = { moving: 0, turner: null, said: false };
        return true;
      },
      update(dt) {
        const st = ev.st;
        if (P.moving) st.moving += dt;
        if (!st.turner && st.moving > 1.5) {
          let best = null;
          let bd = 12;
          for (const a of people) {
            if (a.hidden || a.freeze <= 0 || a.kind === 'wall') continue;
            const d = distP(a.x, a.z);
            if (d < bd) {
              bd = d;
              best = a;
            }
          }
          if (best) {
            st.turner = best;
            st.turnAt = ev.t;
            best.chimeTurner = true;
          }
        }
        if (st.turner && !st.said && ev.t - st.turnAt > 2) {
          st.said = true;
          const kid = st.turner.character === 'secondGrader';
          overhear(st.turner, pickOf(L.CHIME_LINES), kid ? L.SPEAKERS.child : L.SPEAKERS.citizen);
        }
        if (ev.t >= 8.2) {
          if (st.turner) st.turner.chimeTurner = false;
          return true;
        }
        return false;
      },
    },
    movers: {
      start() {
        const doors = [
          // In front of real front doors (kit.doors: x 3.5, z -10.9 / -16.9 / -22.9 / -56.9), inside the lampposts (x 2.8)
          { x: -2.55, z: -10.9 },
          { x: 2.55, z: -16.9 },
          { x: -2.55, z: -22.9 },
          { x: 2.55, z: -56.9 },
        ];
        // Never out of thin air in front of the player: where they are not looking, for now.
        const near = doors.filter((d) => distP(d.x, d.z) < 45 && distP(d.x, d.z) > 7 && !inView(d.x, d.z, 0.2));
        if (!near.length) return false;
        const d = pickOf(near);
        const [m1, m2, w] = extras;
        if (!m1.hidden || !m2.hidden || !w.hidden) return false;
        const away = farthestFromPlayer(nodesNear(routes.near(d.x, d.z), 40));
        ev.st = { d, movers: [m1, m2], watcher: null, said: false, away };
        [m1, m2].forEach((m, i) => {
          show(m, d.x, d.z + i * 0.7, d.x < 0 ? -Math.PI / 2 : Math.PI / 2);
          m.free = true;
          m.task = 'out';
          m.taskT = i * 1.4; // the second one a moment later
          m.away = 30;
          setCarry(m, 'box');
        });
        // Somebody across the street watches, if they can arrive unseen.
        const wx = d.x < 0 ? 2.95 : -2.95;
        const wz = d.z + 1.5;
        if (!inView(wx, wz, 0.2)) {
          show(w, wx, wz, faceYaw(d.x - wx, 0));
          w.task = 'watch';
          w.place = 'nervous';
          w.box = { minX: wx - 0.5, maxX: wx + 0.5, minZ: wz - 0.5, maxZ: wz + 0.5 };
          ev.st.watcher = w;
        }
        return true;
      },
      update(dt) {
        const st = ev.st;
        for (const m of st.movers) {
          if (m.hidden) continue;
          if (m.task === 'out') {
            m.taskT -= dt;
            if (m.taskT > 0) continue;
            const n = routes.near(m.x, m.z);
            if (moveTo(m, N[n].x, N[n].z, 1.1, dt)) {
              m.free = false;
              atNode(m, n);
              if (goTo(m, st.away)) {
                m.task = 'route';
                m.speedWant = 1.1;
                finishRoute(m);
              } else hide(m);
            }
          } else if (m.task === 'route' && !inView(m.x, m.z) && distP(m.x, m.z) > 25) hide(m);
        }
        const w = st.watcher;
        if (w && !w.hidden) {
          const m = st.movers.find((x) => !x.hidden);
          if (m) lookAt(w, m.x, eyeY(m), m.z);
          if (!st.said && distP(w.x, w.z) < HEAR) st.said = overhear(w, pickOf(L.MOVERS_LINES), L.SPEAKERS.citizen);
        }
        const done = st.movers.every((m) => m.hidden) || ev.t > 90;
        if (done) {
          for (const m of st.movers) if (!m.hidden) m.vanishWhenUnseen = true;
          if (w && !w.hidden) w.vanishWhenUnseen = true;
        }
        return done;
      },
    },
    scarf: {
      start() {
        const n = hiddenNode(25, 45) || hiddenNode(25, 60);
        if (!n) return false;
        const a = scarfMan;
        if (!a.hidden) return false;
        show(a, N[n].x, N[n].z, 0);
        atNode(a, n);
        a.task = 'watch';
        ev.st = { seen: false, leaving: false };
        return true;
      },
      update() {
        const a = scarfMan;
        const st = ev.st;
        const seen = inView(a.x, a.z);
        if (seen) st.seen = true;
        if (!st.leaving && distP(a.x, a.z) < 14) {
          st.leaving = true;
          const n = farthestFromPlayer(nodesNear(endNode(a), 30));
          if (goTo(a, n)) {
            a.task = 'route';
            a.speedWant = 1.2;
            a.onArrive = () => {
              a.task = 'watch';
            };
          }
        }
        if ((st.seen || st.leaving || ev.t > 70) && !seen) {
          hide(a);
          return true;
        }
        if (ev.t > 120) {
          a.vanishWhenUnseen = true;
          return true;
        }
        return false;
      },
    },
    runner: {
      start() {
        const n = hiddenNode(15, 30);
        const a = extras[3];
        if (!n || !a.hidden || !followers.every((f) => f.hidden) || !pathPast(a, n, 4.0)) return false;
        show(a, N[n].x, N[n].z, 0);
        a.away = 60;
        ev.st = { start: n, path: a.path.slice(), sent: 0 };
        return true;
      },
      update() {
        const st = ev.st;
        // Two in grey coats follow, not hurrying.
        if (st.sent < 2 && ev.t > 4 + st.sent * 1.3 && !inView(N[st.start].x, N[st.start].z, 0.2)) {
          const f = followers[st.sent];
          show(f, N[st.start].x, N[st.start].z, 0);
          atNode(f, st.start);
          f.path = st.path.slice();
          f.seg = 0;
          setSeg(f);
          f.speedWant = 1.5;
          f.task = 'route';
          finishRoute(f);
          st.sent++;
        }
        const done = st.sent === 2 && RUNNERS.every((a) => a.hidden);
        if (ev.t > 90) {
          for (const a of RUNNERS) if (!a.hidden) a.vanishWhenUnseen = true;
          return true;
        }
        return done;
      },
    },
    repeat: {
      start() {
        const n = hiddenNode(14, 26);
        const a = extras[3];
        if (!n || !a.hidden || !pathPast(a, n, 1.3)) return false;
        show(a, N[n].x, N[n].z, 0);
        ev.st = { start: n, pass: 1 };
        return true;
      },
      update() {
        const a = extras[3];
        const st = ev.st;
        if (a.hidden && st.pass === 1) {
          // Again, the same way, once the start is out of sight.
          const s = N[st.start];
          if (!inView(s.x, s.z, 0.2) && distP(s.x, s.z) > 10 && pathPast(a, st.start, 1.3)) {
            show(a, s.x, s.z, 0);
            st.pass = 2;
          }
        }
        if (a.hidden && st.pass === 2) return true;
        if (ev.t > 100) {
          a.vanishWhenUnseen = true;
          return true;
        }
        return false;
      },
    },
    same: {
      start() {
        ev.st = { next: 0 };
        for (const a of walkers) a.sameState = 0;
        return true;
      },
      update() {
        const st = ev.st;
        if (ev.t < st.next) return false;
        st.next = ev.t + 0.5;
        const on = ev.t < 30;
        let left = 0;
        for (const a of walkers) {
          // Only changed while nobody is looking.
          if (on && a.sameState === 0 && !inView(a.x, a.z, 0.2)) {
            recolour(a, SAME_COAT);
            a.sameState = 1;
          } else if (!on && a.sameState === 1) {
            if (!inView(a.x, a.z, 0.2) || ev.t > 90) {
              recolour(a, a.coat);
              a.sameState = 0;
            } else left++;
          }
        }
        return !on && left === 0;
      },
    },
    count: {
      start() {
        const spots = [
          { x: -8.0, z: -40.8, yaw: Math.PI / 2 },
          { x: -2.95, z: -10, yaw: -Math.PI / 2 },
          { x: 2.95, z: -18.5, yaw: Math.PI / 2 }, // not -20: a lamppost stands there
          { x: 8.0, z: -35.5, yaw: -Math.PI / 2 },
        ].filter((s) => !inView(s.x, s.z) && distP(s.x, s.z) > 8);
        if (!spots.length || !extras[3].hidden) return false;
        spots.sort((a, b) => distP(a.x, a.z) - distP(b.x, b.z));
        const s = spots[0];
        const a = extras[3];
        show(a, s.x, s.z, s.yaw);
        a.box = { minX: s.x - 0.3, maxX: s.x + 0.3, minZ: s.z - 0.3, maxZ: s.z + 0.3 };
        a.task = 'count';
        a.taskT = 2;
        a.place = 'proud';
        a.baseYaw = s.yaw;
        setCarry(a, 'sheet');
        return true;
      },
      update(dt) {
        const a = extras[3];
        a.taskT -= dt;
        if (a.taskT <= 0) {
          a.taskT = 4.5;
          const line = R() < 0.2 ? L.COUNT_AGAIN : L.countLine(pickOf(L.COUNT_NUMBERS));
          overhear(a, line, L.SPEAKERS.counter);
        }
        if (ev.t > 45) {
          a.vanishWhenUnseen = true;
          return true;
        }
        return false;
      },
    },
  };

  function updateEvents(dt) {
    if (ev.cur) {
      ev.t += dt;
      if (ev.cur.update(dt)) {
        emit('event', { id: ev.id, phase: 'end' });
        ev.cur = null;
        ev.nextAt = time + rand(45, 80);
      }
      return;
    }
    if (ev.i >= ev.list.length || time < ev.nextAt) return;
    if (!present('events', day, now)) return; // the small strange things happen by day
    if (people.some((a) => a.talking) || officials.state === 'coming' || officials.state === 'caught') return;
    const id = ev.list[ev.i];
    if (!EVENTS[id].start()) {
      ev.nextAt = time + 3; // nowhere unseen to do it from just now; try again shortly
      return;
    }
    ev.i++;
    ev.cur = EVENTS[id];
    ev.id = id;
    ev.t = 0;
    emit('event', { id, phase: 'start' });
  }

  // Event people: following a route, standing to watch, or counting.
  function updateActor(a, dt) {
    if (a.task === 'route') {
      if (routeMove(a, a.speedWant, dt, a.speedWant > 3)) {
        a.task = 'stand';
        const f = a.onArrive;
        a.onArrive = null;
        f?.(a);
      }
      return;
    }
    if (a.task === 'out') return; // driven by the movers event
    a.v = 0;
    if (a.task === 'watch' && a.kind === 'scarf') {
      a.yawT = faceYaw(P.x - a.x, P.z - a.z);
      lookAtPlayer(a);
    } else if (a.task === 'count') {
      a.yawT = a.baseYaw;
      a.hyT = Math.sin(time * 0.5) * 0.7;
      a.hpT = -0.45 + Math.sin(time * 0.9) * 0.15;
    }
  }

  // --- The officials -----------------------------------------------------------------------------
  const officials = { state: 'none', x: 0, z: 0, distance: Infinity };
  const off = { farT: 0, repath: 0, target: '' };

  // The corner they walk to: the nearest one the player can be seen from, or simply the nearest
  // in the few nooks that cannot be seen from any corner.
  function cornerByPlayer() {
    const nearest = routes.near(P.x, P.z);
    if (clear(N[nearest].x, N[nearest].z, P.x, P.z)) return nearest;
    let best = '';
    let bestD = 25;
    for (const id of nodeIds) {
      const d = distP(N[id].x, N[id].z);
      if (d >= bestD || !clear(N[id].x, N[id].z, P.x, P.z)) continue;
      best = id;
      bestD = d;
    }
    return best || nearest;
  }

  // Walks up to (x, z), round anything in between. -> true when there (or as near as can be).
  function seek(a, x, z, dt, speed = 2.0) {
    a.think -= dt;
    if (a.think <= 0) {
      a.think = 0.3;
      if (way.straight(a.x, a.z, x, z, 0.7)) a.trail = [{ x, z }];
      else if (!a.trail.length || Math.hypot(x - a.toX, z - a.toZ) > 0.8) a.trail = way.path(a.x, a.z, x, z) || [];
      a.toX = x;
      a.toZ = z;
    }
    if (!a.trail.length) {
      a.v = 0;
      return true;
    }
    if (moveTo(a, a.trail[0].x, a.trail[0].z, speed, dt, true, a.trail.length > 1)) a.trail.shift();
    return false;
  }

  function sendOfficials() {
    // Out of sight if possible; otherwise about 34 m off. Never the farthest point of town: from
    // there they could not arrive before off.farT gave up, and a player standing still was 'lost'.
    const n = hiddenNode(28, 60) || nodeAt(34);
    const pn = cornerByPlayer();
    officers.forEach((a, i) => {
      show(a, N[n].x, N[n].z, 0);
      atNode(a, n);
      a.free = false;
      a.via = '';
      a.trail = [];
      a.think = 0;
      a.task = 'chase';
      a.speedWant = 2.0;
      a.lane = i ? 0.25 : -0.25;
      goTo(a, pn);
    });
    off.farT = 0;
    off.repath = 1.5;
    off.target = pn;
    officials.state = 'coming';
    emit('coming', { x: N[n].x, z: N[n].z });
  }

  function updateOfficials(dt) {
    if (officials.state === 'none') return;
    let best = Infinity;
    let bx = 0;
    let bz = 0;
    for (const a of officers) {
      if (a.hidden) continue;
      const d = distP(a.x, a.z);
      if (d < best) {
        best = d;
        bx = a.x;
        bz = a.z;
      }
    }
    officials.distance = best;
    officials.x = bx;
    officials.z = bz;
    if (officials.state === 'coming') {
      off.repath -= dt;
      const to = cornerByPlayer();
      if (off.repath <= 0 && to !== off.target) {
        off.repath = 1.5;
        off.target = to;
        for (const a of officers) if (!a.free && !a.via) goTo(a, to);
      }
      const pn = off.target;
      for (const a of officers) {
        a.mood = 'calm';
        if (a.via) {
          // Back to the nearest corner, on foot, and along the streets from there.
          seek(a, N[a.via].x, N[a.via].z, dt);
          if (Math.hypot(N[a.via].x - a.x, N[a.via].z - a.z) < 0.5) {
            atNode(a, a.via);
            a.via = '';
            goTo(a, pn);
          }
        } else if (a.free) {
          // The last part, off the streets and up to the player.
          const d = distP(a.x, a.z);
          if (d > 6 && pn !== a.from) {
            // The player has gone on to somewhere else.
            a.free = false;
            a.think = 0;
            a.via = routes.near(a.x, a.z);
          } else if (d > 1.0) seek(a, P.x, P.z, dt);
          else a.v = 0;
        } else if (routeMove(a, 2.0, dt, true) && endNode(a) === pn) {
          a.free = true;
          a.from = pn;
          a.trail = [];
          a.think = 0;
        }
        lookAtPlayer(a, false);
      }
      // Near enough, and not through a wall.
      // (1.0: in a gap in a fence the last metre to the player may not count as open ground.)
      if (best <= 1.2 && way.straight(bx, bz, P.x, P.z, 1.0)) {
        officials.state = 'caught';
        for (const a of officers) a.v = 0;
        emit('caught', { x: bx, z: bz });
        return;
      }
      // Lost by getting away from them, not by standing still far off.
      off.farT = best > 38 ? off.farT + (P.moving ? dt : dt * 0.3) : 0;
      if (off.farT > 25) {
        officials.state = 'lost';
        emit('lost', {});
        for (const a of officers) {
          a.free = false;
          a.via = '';
          atNode(a, routes.near(a.x, a.z));
          goTo(a, farthestFromPlayer(nodesNear(endNode(a), 50)));
          a.task = 'leave';
        }
      }
    } else if (officials.state === 'caught') {
      for (const a of officers) {
        a.v = 0;
        a.yawT = faceYaw(P.x - a.x, P.z - a.z);
        lookAtPlayer(a);
      }
    } else if (officials.state === 'lost') {
      let gone = true;
      for (const a of officers) {
        if (a.hidden) continue;
        gone = false;
        routeMove(a, 1.6, dt, true);
        if (!inView(a.x, a.z) && distP(a.x, a.z) > 30) hide(a);
      }
      if (gone) officials.state = 'none';
    }
  }

  function callOff() {
    for (const a of officers) {
      hide(a);
      a.free = false;
      a.via = '';
    }
    officials.state = 'none';
    officials.distance = Infinity;
    off.farT = 0;
  }

  // --- Making way ---------------------------------------------------------------------------------
  // Talking, frozen, staring, reporting or turned away: their own business waits.
  const heldUp = (a) => a.talking || a.freeze > 0 || a.stare > 0 || a.reportT > 0 || a.turnAway > 0 || !!a.shift;
  // Somebody standing about who would step out of the player's way (sitting people stay put).
  function standsAbout(a) {
    if (a.sitting || a.v > 0.1) return false;
    if (a.kind === 'walker') return (a.doing === 'there' && !onRoute(a) && a.task !== 'toNode' && a.task !== 'toSpot') || a.doing === 'wait';
    return a.kind === 'group' || a.kind === 'queue' || a.kind === 'neighbour' || a.kind === 'kid' || a.kind === 'teacher';
  }
  // Is anybody but `a` within sqrt(r2) metres of (x, z)?
  function someoneAt(x, z, a, r2 = 0.36) {
    for (const o of people) if (o !== a && !o.hidden && (o.x - x) ** 2 + (o.z - z) ** 2 < r2) return true;
    return false;
  }
  // Is the player about to walk into `a`? 1: walking at them; 2: standing much too close.
  function playerComing(a) {
    const rx = a.x - P.x;
    const rz = a.z - P.z;
    const d = Math.hypot(rx, rz);
    if (d > 4.5) return 0;
    const vv = P.vx * P.vx + P.vz * P.vz;
    if (vv < 0.16) return d < 0.85 ? 2 : 0;
    let t = (rx * P.vx + rz * P.vz) / vv;
    if (t <= 0) return 0;
    if (t > 1.5) t = 1.5;
    return Math.hypot(rx - P.vx * t, rz - P.vz * t) < 0.95 ? 1 : 0;
  }
  // The player walks at somebody standing about: a small step aside (or back), a look at them,
  // and back to their place once the player has gone by. true while this has them.
  function updateYield(a, dt) {
    if (!a.yld) {
      if (!standsAbout(a)) return false;
      const c = playerComing(a);
      if (!c) return false;
      let sx;
      let sz;
      if (c === 1) {
        // Aside, off the player's line, on the side they are already on.
        const s = Math.hypot(P.vx, P.vz);
        sx = -P.vz / s;
        sz = P.vx / s;
        if ((a.x - P.x) * sx + (a.z - P.z) * sz < 0) {
          sx = -sx;
          sz = -sz;
        }
        sx *= 0.65;
        sz *= 0.65;
      } else {
        const d = distP(a.x, a.z) || 1;
        sx = ((a.x - P.x) / d) * (1.15 - d);
        sz = ((a.z - P.z) / d) * (1.15 - d);
      }
      let found = false;
      for (let k = 0; k < 2 && !found; k++) {
        const f = k ? -1 : 1;
        let tx = a.x + sx * f;
        let tz = a.z + sz * f;
        if (a.box) {
          tx = clamp(tx, a.box.minX, a.box.maxX);
          tz = clamp(tz, a.box.minZ, a.box.maxZ);
        }
        if (Math.hypot(tx - a.x, tz - a.z) < 0.2 || !openAt(tx, tz) || solid(tx, tz) > 0 || road(tx, tz) !== road(a.x, a.z) || someoneAt(tx, tz, a)) continue;
        if (c === 1 && distP(tx, tz) < distP(a.x, a.z) - 0.05 && k) continue;
        a.ytx = tx;
        a.ytz = tz;
        found = true;
      }
      if (!found) return false;
      a.yx = a.x;
      a.yz = a.z;
      a.yld = 1;
      a.yldT = 0;
    }
    a.yldT += dt;
    // The player has come to a stop right beside them: a step back from where they stand now.
    if (a.yldT > 0.5 && distP(a.x, a.z) < 0.85 && playerComing(a) === 2) {
      const d = distP(a.x, a.z) || 1;
      let tx = a.x + ((a.x - P.x) / d) * (1.15 - d);
      let tz = a.z + ((a.z - P.z) / d) * (1.15 - d);
      if (a.box) {
        tx = clamp(tx, a.box.minX, a.box.maxX);
        tz = clamp(tz, a.box.minZ, a.box.maxZ);
      }
      // (never back into the road, nor onto somebody)
      if (openAt(tx, tz) && solid(tx, tz) <= 0 && (road(a.x, a.z) || !road(tx, tz)) && !someoneAt(tx, tz, a)) {
        a.ytx = tx;
        a.ytz = tz;
        a.yld = 1;
        a.yldT = 0;
      }
    }
    if (a.yld === 1) {
      moveTo(a, a.ytx, a.ytz, 1.1, dt);
      lookAtPlayer(a, a.v < 0.1);
      const d = distP(a.x, a.z);
      const going = (a.x - P.x) * P.vx + (a.z - P.z) * P.vz < 0;
      if ((a.yldT > 1.2 && (d > 2 || (going && d > 1.4))) || a.yldT > 12) {
        a.yld = 2;
        a.yldT = 0;
      }
    } else {
      if (moveTo(a, a.yx, a.yz, 0.8, dt) || a.yldT > 15) a.yld = 0;
      if (distP(a.x, a.z) < 4) lookAtPlayer(a, false);
    }
    return true;
  }

  // --- Other people's people ------------------------------------------------------------------------
  // adopt(): somebody whose day another module writes (`drive`), who otherwise is like everybody
  // else here: talked to, frozen by the chime, staring, reporting, walking off.
  const adopted = [];
  const tools = {
    player: P,
    time: 0,
    minutes: NOW_DEFAULT,
    day,
    moveTo: (a, x, z, speed, dt) => moveTo(a, x, z, speed, dt),
    seek: (a, x, z, dt, speed = 2.0) => seek(a, x, z, dt, speed),
    lookAt,
    lookAtPlayer,
    raise,
    setCarry,
    say: (a, text, speaker) => overhear(a, text, speaker),
    show,
    hide,
    inView,
    distP,
    clear,
  };
  function adopt({ kind = 'guest', opts = {}, character = 'citizen', role = 'adult', place = '', errand = '', talk = true, box = null, carry = null, drive = null, start: begin = null, called = '' } = {}) {
    const a = add(kind, opts || {}, { character, place, talk, box, carry });
    a.role = role;
    a.errand = errand;
    a.adopted = { drive, start: begin };
    a.called = called;
    a.trail = [];
    a.think = 0;
    hide(a);
    adopted.push(a);
    return a;
  }
  // Told to go away: they walk off, away from the player, and are gone once out of sight.
  function walkOff(a, dt) {
    a.mood = 'away';
    if (!a.offSet) {
      a.offSet = true;
      const d = distP(a.x, a.z) || 1;
      const ux = (a.x - P.x) / d;
      const uz = (a.z - P.z) / d;
      a.tx = a.x;
      a.tz = a.z;
      // The farthest open point up to 12 m off, roughly away from the player.
      for (let k = 0; k < 7; k++) {
        const r = [0, 0.5, -0.5, 1, -1, 1.5, -1.5][k];
        const vx = ux * Math.cos(r) - uz * Math.sin(r);
        const vz = uz * Math.cos(r) + ux * Math.sin(r);
        let m = 0;
        while (m < 12 && openAt(a.x + vx * (m + 0.5), a.z + vz * (m + 0.5))) m += 0.5;
        if (m > Math.hypot(a.tx - a.x, a.tz - a.z)) {
          a.tx = a.x + vx * m;
          a.tz = a.z + vz * m;
        }
      }
    }
    const there = moveTo(a, a.tx, a.tz, 1.3, dt, false);
    if ((there || a.turnAway < 12) && (!inView(a.x, a.z, 0.2) || distP(a.x, a.z) > 14 || !clear(a.x, a.z, P.x, P.z))) {
      hide(a);
      a.turnAway = 0;
      a.offSet = false;
    }
  }

  // --- Things the lead calls -------------------------------------------------------------------
  // People who do not join in when the whole street stops or stares.
  const APART = new Set(['official', 'wall', 'scarf', 'follower']);
  function everyoneStops(seconds = 8) {
    for (const a of people) {
      if (a.hidden || APART.has(a.kind)) continue;
      a.freeze = seconds;
      a.lampI = nearestLamp(a);
    }
  }

  function alarm(level = 1) {
    for (const a of people) {
      if (a.hidden || APART.has(a.kind)) continue;
      if (distP(a.x, a.z) < 14) a.stare = 5;
    }
    if (level >= 2 && officials.state !== 'coming' && officials.state !== 'caught') sendOfficials();
  }

  const byKey = (key) => people.find((a) => a.key === key);
  function talkStart(key) {
    const a = byKey(key);
    if (!a) return;
    a.talking = true;
    a.v = 0;
  }
  function talkEnd(key, act = '') {
    const a = byKey(key);
    if (!a) return;
    a.talking = false;
    if (act === 'reports') {
      a.reportT = 2.6;
      a.afterReport = true;
    } else if (act === 'leaves') leave(a);
    else if (act === 'follows' || act === 'waits' || act === 'goes') obey(key, act);
  }
  function leave(a) {
    a.away = 90;
    a.mood = 'away';
    if (a.kind === 'walker' && a.role !== 'observer') {
      // Home, quickly, the long way round if need be.
      a.hurry = 20;
      if (a.doing === 'go' || a.doing === 'back' || a.doing === 'there') {
        if (a.free) rejoin(a);
        else if (!goHome(a)) a.doing = 'homeSoon';
      } else if (a.doing === 'follow' || a.doing === 'wait') rejoin(a);
    } else {
      a.turnAway = 20; // people who keep to their place turn their back instead
      a.offSet = false; // (other people's people walk off: walkOff)
    }
  }

  // --- The day going by ---------------------------------------------------------------------------
  function clock() {
    const m = io.minutes?.();
    return Number.isFinite(m) ? m : NOW_DEFAULT;
  }

  // The man with the broom works 06:30 to 11:00 and 13:00 to 16:00 on working days (the painters'
  // days in schedule.js).
  function sweeping(d, m) {
    const n = ((m % 1440) + 1440) % 1440;
    return present('painters', d, 720) && ((n >= 390 && n < 660) || (n >= 780 && n < 960));
  }
  // Who of the people who keep to one place is there at this hour. They come and go only where
  // the player cannot see (or all at once, on a new morning: `cut`).
  const FIXED = [
    { kind: 'class', list: [...kids, teacher], x: S.x, z: -37 },
    { kind: 'yard', list: yard, x: 53, z: -26 },
    { kind: 'queue', list: queue, x: QX, z: QZ },
    { kind: 'sweeper', list: workers, x: 2.7, z: -41, when: sweeping },
    { kind: 'groups', list: standers, x: 0, z: -40 },
    { kind: 'sitters', list: sitters, x: 0, z: -47 },
    { kind: 'neighbour', list: [neighbour], x: 2.95, z: -7 },
    { kind: 'wall', list: [wallFacer], x: 0, z: -14 },
  ];
  // They come and go on foot, like everybody else: the class from the school and back to it, the
  // rest from work or from a house nearby. (Far off, or round a corner, nobody need walk it.)
  function gateOf(kind, a) {
    if (kind === 'class' || kind === 'yard') return PLACE.school;
    if (kind === 'sweeper') return PLACE.work;
    if (kind === 'groups' && day % 7 && day % 7 < 6 && now < 16 * 60) return a.n % 3 ? PLACE.work : PLACE.centre;
    const close = houses.filter((h) => !a.home0 || Math.hypot(h.x - a.home0.x, h.z - a.home0.z) < 70);
    if (kind === 'neighbour') return close.reduce((b, h) => (Math.hypot(h.x - a.home0.x, h.z - a.home0.z) < Math.hypot(b.x - a.home0.x, b.z - a.home0.z) ? h : b), close[0] || houses[0]);
    return close.length ? close[a.n % close.length] : houses[a.n % houses.length];
  }
  function beginShift(a, pl, coming, wait) {
    a.shift = { pl, coming, wait, t: 0, step: coming ? 'door' : 'free', si: 0, box: a.box, sat: a.sitting, node: coming ? pl.node : routes.near(a.x, a.z) };
    a.box = null;
    a.sitting = false;
    a.y = 0;
  }
  function endShift(a, there) {
    const s = a.shift;
    a.shift = null;
    a.box = s.box;
    a.sitting = s.sat;
    a.path = [];
    if (!there) return hide(a);
    a.y = a.home0.y;
    a.yawT = a.home0.yaw;
    a.task = '';
    return undefined;
  }
  function updateShift(a, dt) {
    const s = a.shift;
    const pace = a.role === 'child' || a.kind === 'kid' || a.kind === 'yard' ? 1.2 : 1.15;
    a.mood = 'busy';
    if (s.wait > 0) {
      s.wait -= dt;
      a.v = 0;
      return;
    }
    s.t += dt;
    // Held up for good somewhere: nobody is looking, so never mind.
    if (s.t > 200 && !inView(a.x, a.z, 0.2)) return void endShift(a, s.coming);
    if (s.step === 'door' || s.step === 'free') {
      const n = N[s.node];
      if (!moveTo(a, n.x, n.z, pace, dt, s.step === 'door', true)) return;
      atNode(a, s.node);
      if (searches <= 0) return;
      searches -= 1;
      goTo(a, s.coming ? routes.near(a.home0.x, a.home0.z) : s.pl.node);
      s.step = 'route';
    } else if (s.step === 'route') {
      if (onRoute(a) && !routeMove(a, pace, dt)) return;
      s.step = s.coming ? 'spot' : 'in';
      if (!s.coming) doorEvent(a, s.pl, 1);
    } else if (s.step === 'spot') {
      if (moveTo(a, a.home0.x, a.home0.z, pace, dt) || s.t > 190) endShift(a, true);
    } else {
      const p = s.pl.steps[s.si];
      if (p && !moveTo(a, p.x, p.z, pace, dt, true)) return;
      s.si += 1;
      if (s.si < s.pl.steps.length) return;
      doorEvent(a, s.pl, 0);
      endShift(a, false);
    }
  }
  function presence(cut = false) {
    for (const f of FIXED) {
      let first = false;
      f.list.forEach((a, i) => {
        if (!a.today || a.talking || a.reportT > 0) return;
        if (a.shift && !cut) return;
        if (a.shift) endShift(a, a.shift.coming);
        const who = f.kind === 'groups' ? groups.indexOf(a.group) : 0;
        const want = f.when ? f.when(day, now) : present(f.kind, day, now, who);
        const away = (x, z) => cut || distP(x, z) > 60 || (distP(x, z) > 12 && !clear(x, z, P.x, P.z));
        if (!want && !a.hidden) {
          if (f.kind === 'queue' && q.inside === a) q.inside = null;
          if (away(a.x, a.z)) hide(a);
          else beginShift(a, gateOf(f.kind, a), false, i * 0.7);
        } else if (want && a.hidden) {
          if (f.kind === 'queue') {
            a.task = '';
            q.inside = null;
          }
          if (away(a.home0.x, a.home0.z)) {
            show(a, a.home0.x, a.home0.z, a.home0.yaw);
            a.y = a.home0.y;
          } else {
            const pl = gateOf(f.kind, a);
            if (!canAppear(pl)) return;
            const dw = doorwayOf(pl);
            show(a, dw.x, dw.z, 0);
            doorEvent(a, pl, 1);
            beginShift(a, pl, true, i * 0.9);
          }
          first = true;
        }
      });
      if (first && f.kind === 'class') classChant(0);
    }
  }

  // Everybody in the town where their plan puts them at this moment: a new morning, or the
  // player coming back out after a while indoors.
  function placeAll() {
    watchers = observersFor(cast, day, townSeed);
    for (const s of SQUARE_SPOTS) s.taken = null;
    for (const a of walkers) {
      hide(a);
      a.gone = goneKeys.has(a.key);
      a.role = watchers.includes(a.res.id) ? 'observer' : a.res.role;
      a.plan = planDay(a.res, day, { seed: townSeed, cast, watchers });
      a.leg = null;
      a.li = 0;
      a.mateA = null;
      a.spot = null;
      a.doing = 'in';
      a.inPlace = a.house;
      a.free = false;
      a.box = null;
      a.hurry = 0;
      a.lane = rand(-0.15, 0.15);
      a.coat = a.res.role === 'worker' ? PALE.coat : a.coat;
      a.sameState = 0;
      recolour(a, a.coat);
      if (a.gone) continue;
      const w = whereAt(a.plan, now);
      a.li = a.plan.findIndex((l) => l.at > now);
      if (a.li < 0) a.li = a.plan.length;
      dressFor(a, w === 'home' ? 'evening' : w.phase === 'back' ? w.leg.back : w.leg.errand);
      if (w === 'home') continue;
      const l = w.leg;
      a.leg = l;
      a.li = a.plan.indexOf(l) + 1;
      const to = PLACE[l.to] || PLACE.square;
      a.speedWant = speedFor(a, l);
      const arriveAt = l.at + TRAVEL;
      if (w.phase === 'there') {
        if (to.indoor) {
          a.inPlace = to;
          a.leaveAt = l.until ? Math.max(l.until, arriveAt) : arriveAt + 8;
          continue;
        }
        const n = to === PLACE.player ? nodeAt(rand(8, 12), a) : to.node;
        put(a, n, n, 0);
        a.target = to;
        a.doing = 'there';
        a.leaveAt = l.until || now + 5;
        a.task = '';
        if (to === PLACE.square || to === PLACE.park) {
          takeSpot(a);
        } else if (to === PLACE.kiosk) joinLine(a);
        if (a.spot) {
          a.x = a.spot.x;
          a.z = a.spot.z;
          a.task = 'stand';
        }
        continue;
      }
      // On the way: as far along as they would have walked by now.
      const from = w.phase === 'going' ? a.house : to;
      const dest = w.phase === 'going' ? to : a.house;
      const leftAt = w.phase === 'going' ? l.at : Math.max(l.until || 0, arriveAt);
      const metres = ((now - leftAt) / MINUTES_PER_SECOND) * a.speedWant;
      if (!put(a, from.node || nodeAt(rand(8, 12), a), dest.node || nodeAt(rand(8, 12), a), metres)) continue;
      a.target = dest;
      a.doing = w.phase === 'going' ? 'go' : 'back';
    }
    // Side by side, those who set off together.
    for (const a of walkers) {
      if (a.hidden || !a.leg) continue;
      const id = a.doing === 'back' ? a.leg.backMate : a.leg.mate;
      const m = id >= 0 ? byRes[id] : null;
      if (m && !m.hidden && m.target === a.target && m.path.join() === a.path.join()) {
        pairWith(a, m);
        a.seg = m.seg;
        a.u = a.file ? Math.max(0, m.u - 1.0) : m.u;
        setSeg(a);
        a.off = a.lane;
        routePos(a, a.u);
        a.x = RX;
        a.z = RZ;
      }
    }
  }
  // Put somebody `metres` along the way from node a to node b. false if they would already be
  // there, or would stand on the player's doorstep.
  function put(a, from, to, metres) {
    const p = routes.path(from, to);
    if (!p.length) return false;
    a.path = p.length === 1 ? [from] : p;
    a.seg = 0;
    a.u = 0;
    if (p.length < 2) {
      show(a, N[from].x, N[from].z, 0);
      return true;
    }
    setSeg(a);
    let m = Math.max(0, metres);
    // Not on top of somebody already there: a step or two further on.
    for (let k = 0; k < 4 && someoneAt(N[from].x + a.dx * m, N[from].z + a.dz * m, a, 0.5); k++) m += 0.9;
    while (m > a.len && a.seg < a.path.length - 2) {
      m -= a.len;
      a.seg++;
      setSeg(a);
    }
    if (m >= a.len) return false;
    a.u = m;
    a.off = a.lane;
    routePos(a, a.u);
    // Nor in the road (a car may be put there next) or inside a car: on to the kerb beyond.
    while ((road(RX, RZ) || solid(RX, RZ) > 0) && a.u < a.len - 0.5) {
      a.u = Math.min(a.u + 0.5, a.len - 0.5);
      routePos(a, a.u);
    }
    if (road(RX, RZ) || solid(RX, RZ) > 0) return false;
    if (AVOID.some((s) => Math.hypot(RX - s.x, RZ - s.z) < 3)) return false;
    show(a, RX, RZ, faceYaw(a.dx, a.dz));
    return true;
  }

  // --- How they take the player --------------------------------------------------------------------
  // On the road, running, crawling, or standing much too close: somebody notices, and does what
  // anybody would. One remark at most every few seconds.
  const rx = { t: 0, said: -99, closeT: 0, onRoad: false };
  function onRoad(x, z) {
    const ax = Math.abs(x);
    if (ax > 2.7 && ax < 46 && ((z < -24.4 && z > -29.6) || (z < -70.4 && z > -75.6))) return true;
    return ax > 30.4 && ax < 35.6 && z < -30.4 && z > -69.6;
  }
  function react(dt) {
    rx.t -= dt;
    if (rx.t > 0) return;
    rx.t = 0.3;
    const crawling = P.eyeY < 1.0;
    const running = P.speed > 3.7;
    const road = onRoad(P.x, P.z);
    rx.closeT = P.moving ? 0 : rx.closeT + 0.3;
    let best = null;
    let bd = 9;
    for (const a of people) {
      if (a.hidden || a.talking || a.kind === 'official' || a.kind === 'follower' || a.kind === 'wall' || a.kind === 'scarf') continue;
      const d = distP(a.x, a.z);
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
    if (!best) return;
    const a = best;
    const sayOK = time - rx.said > 9;
    let line = null;
    if (crawling && bd < 4) {
      a.glanceT = 2;
      if (a.kind === 'walker' && a.v > 0) a.aside = 2;
      a.hpT = 0.9;
      line = L.REACT_LINES.crawl;
    } else if (running && bd < 3.5) {
      a.aside = 2; // a step out of the way
      a.glanceT = 1.2;
      if (R() < 0.4) line = L.REACT_LINES.run;
    } else if (road && bd < 9 && clear(a.x, a.z, P.x, P.z)) {
      a.glanceT = 1.5;
      if (!rx.onRoad) line = L.REACT_LINES.road;
    } else if (rx.closeT > 3 && bd < 1.3 && a.v === 0) {
      a.glanceT = 2;
      if (a.box === null && a.kind === 'walker' && a.doing === 'there') a.aside = 2;
      line = L.REACT_LINES.close;
      rx.closeT = -6;
    }
    rx.onRoad = road;
    if (line && sayOK && overhear(a, pickOf(line), speakerOf(a))) rx.said = time;
    if (a.glanceT > 0 && a.kind !== 'walker' && !a.sitting) lookAtPlayer(a, false);
  }

  // --- After curfew ------------------------------------------------------------------------------
  // Two officials walk the streets; if they see the player, they come for them.
  const patrol = { on: false, t: 0 };
  function updatePatrol(dt) {
    const night = nightPatrol(now);
    if (!patrol.on) {
      if (!night || officials.state !== 'none') return;
      const n = hiddenNode(25, 70) || nodeAt(40);
      officers.forEach((a, i) => {
        show(a, N[n].x, N[n].z, 0);
        atNode(a, n);
        a.free = false;
        a.via = '';
        a.trail = [];
        a.task = 'patrol';
        a.lane = i ? 0.28 : -0.28;
        a.mateA = i ? officers[0] : null;
      });
      patrol.on = true;
      patrol.t = 0;
      return;
    }
    if (officials.state !== 'none') return; // coming for the player: updateOfficials does it
    const [a, b] = officers;
    if (a.hidden && b.hidden) {
      patrol.on = false; // called off, or gone home after losing the player
      return;
    }
    if (!night) {
      for (const o of officers) o.vanishWhenUnseen = true;
      if (a.hidden && b.hidden) patrol.on = false;
    }
    for (const o of officers) {
      if (o.hidden) continue;
      o.mood = 'calm';
      if (!onRoute(o)) {
        if (o === a) search(o, pickOf(nodesNear(routes.near(P.x, P.z), 45)));
        else {
          atNode(o, endNode(o));
          search(o, endNode(a));
        }
      }
      routeMove(o, o === b ? besideSpeed(o, 1.3) || 0.6 : 1.25, dt, true);
      // In plain sight, not too far, and looking this way.
      const d = distP(o.x, o.z);
      const facing = ((P.x - o.x) * -Math.sin(o.yaw) + (P.z - o.z) * -Math.cos(o.yaw)) / (d || 1);
      if (night && d < 16 && facing > 0.2 && clear(o.x, o.z, P.x, P.z)) {
        chase();
        return;
      }
    }
  }
  function chase() {
    const pn = cornerByPlayer();
    for (const o of officers) {
      o.vanishWhenUnseen = false;
      o.mateA = null;
      if (o.hidden) continue;
      o.task = 'chase';
      if (!onRoute(o)) {
        // From where they are: no jump to the nearest corner.
        const at = endNode(o);
        if (distTo(o, N[at]) > 2.4) atNode(o, at);
        else o.path = [at];
      }
      goTo(o, pn);
    }
    off.farT = 0;
    off.repath = 1.5;
    off.target = pn;
    officials.state = 'coming';
    emit('coming', { x: officers[0].x, z: officers[0].z, night: true });
  }

  // --- What the city and the conversations ask -----------------------------------------------------
  // An observer, or an official, within 9 m of (x, z) with nothing in between: their key, or ''.
  function observerNear(x, z, not = null) {
    for (const a of people) {
      if (a.hidden || a === not) continue;
      if (a.role !== 'observer' && a.role !== 'official') continue;
      if (Math.hypot(a.x - x, a.z - z) <= 9 && clear(a.x, a.z, x, z)) return a.key;
    }
    return '';
  }
  // What a conversation knows about the person: see "What a conversation knows" in the plan.
  function about(key) {
    const a = byKey(key);
    if (!a) return null;
    const role = a.role || 'adult';
    return {
      person: a.key,
      role,
      label: (ROLES[role] || ROLES.adult).label,
      errand: a.kind === 'walker' || a.adopted ? a.errand || '' : ERRAND_OF[a.kind] || '',
      carrying: a.carryK || '',
      act: a.sitting ? 'sit' : a.kind === 'walker' && ['go', 'back', 'homeSoon', 'rejoin'].includes(a.doing) ? 'walk' : 'stand',
      to: a.kind !== 'walker' ? '' : a.doing === 'go' && a.leg ? a.leg.to : ['back', 'homeSoon'].includes(a.doing) ? 'home' : '',
      ahead: a.kind === 'queue' ? Math.max(0, queue.indexOf(a)) : undefined, // how many are in front
      x: a.x,
      z: a.z,
      mood: a.mood || '',
      observerNear: !!observerNear(a.x, a.z, a),
    };
  }

  // Which doors somebody lives behind (their places in `doors`), and who lives behind one.
  const lived = [...new Set(walkers.map((a) => a.house.door))];
  const livingAt = (door) => walkers.filter((a) => a.house.door === door).map((a) => a.key);
  const doorOf = (key) => {
    const a = byKey(key);
    return a && a.house ? a.house.door : -1;
  };

  // --- A new morning -----------------------------------------------------------------------------
  // `gone`: keys of people the player informed on; they are not seen again, and whoever walked
  // with them walks alone. `memory`: endings this player has already seen (not used here yet).
  function start({ day: d = day, walked = false, gone = [] } = {}) {
    day = d;
    time = 0;
    lastSay = -99;
    goneKeys.clear();
    for (const k of gone || []) goneKeys.add(k);
    now = clock();
    patrol.on = false;
    for (const a of people) {
      if (a.shift) {
        a.box = a.shift.box;
        a.sitting = a.shift.sat;
        a.shift = null;
      }
      a.talking = false;
      a.away = a.hurry = a.reportT = a.turnAway = a.freeze = a.stare = a.glanceT = 0;
      a.chimeTurner = false;
      a.afterReport = false;
      a.y = 0;
      a.hy = a.hyT = a.hp = a.hpT = 0;
      a.wait = 0;
      a.squeeze = 0;
      a.vx = a.vz = 0;
      a.pass = 0;
      a.yld = 0;
      a.byCar = 0;
      a.carW = false;
      a.turnRate = 5;
      a.vanishWhenUnseen = false;
      a.onArrive = null;
      a.free = false;
      a.task = '';
      a.lampI = -1;
      if (a.sitting) {
        a.person.sit?.(false);
        a.sitting = false;
      }
    }
    // Event people (and other people's people) wait out of sight.
    for (const a of [...extras, scarfMan, ...followers, ...officers, ...adopted]) {
      hide(a);
      setCarry(a, null);
      a.box = null;
      a.place = '';
    }
    officials.state = 'none';
    officials.distance = Infinity;

    // The class: chanting or chattering, somewhere in the middle of it.
    for (const k of kids) {
      show(k, k.rx, k.rz, Math.PI);
      k.box = CLASS_BOX;
    }
    show(teacher, -4.5, -35.5, 0);
    if (R() < 0.5) {
      classChant(rand(0, LINE_T * 2));
    } else {
      classChat();
      cls.t = rand(0, 15);
      for (const k of kids) {
        k.x = k.tx;
        k.z = k.tz;
      }
    }
    cls.out = 0;
    cls.saidAt = -99;

    // Groups: four of the spots, two or three people at each.
    groups.length = 0;
    const spots = groupSpots.slice().sort(() => R() - 0.5).slice(0, groupCount(day) + 1);
    let si = 0;
    for (const s of spots) {
      const g = { x: s.x, z: s.z, members: [], quiet: false, speaker: 0, t: rand(1, 3), sayT: rand(2, 6) };
      for (let i = 0; i < s.n && si < standers.length; i++, si++) {
        const a = standers[si];
        const ang = (i / s.n) * TAU + rand(-0.2, 0.2);
        a.tx = s.x + Math.sin(ang) * 0.6;
        a.tz = s.z + Math.cos(ang) * 0.6;
        a.box = { minX: s.x - 1.2, maxX: s.x + 1.2, minZ: s.z - 1.2, maxZ: s.z + 1.2 };
        a.place = R() < 0.25 ? pickOf(['nervous', 'proud', 'cheerful']) : '';
        show(a, a.tx, a.tz, faceYaw(s.x - a.tx, s.z - a.tz));
        a.group = g;
        g.members.push(a);
      }
      if (g.members.length) groups.push(g);
    }
    for (; si < standers.length; si++) {
      hide(standers[si]);
      standers[si].group = null;
    }

    // The neighbour, near home, in the morning and after.
    const nz = walked ? rand(-11.3, -8) : rand(-7, -4.7); // clear of the lampposts at z -4 and -12
    neighbour.tx = 2.95; // against the house fronts, beside the east pavement line
    neighbour.tz = nz;
    neighbour.box = { minX: 2.5, maxX: 3.05, minZ: nz - 1, maxZ: nz + 1 };
    neighbour.baseYaw = Math.PI / 2; // facing across the street
    neighbour.taskT = 2;
    show(neighbour, 2.95, nz, Math.PI / 2);

    // Sitters: two or three benches taken.
    const nSit = R() < 0.5 ? 2 : 3;
    const benches = BENCHES.slice().sort(() => R() - 0.5);
    sitters.forEach((a, i) => {
      if (i >= nSit && a.carryK !== 'sheet') {
        hide(a);
        return;
      }
      const b = benches[Math.min(i, benches.length - 1)];
      a.box = { minX: b.x - 0.6, maxX: b.x + 0.6, minZ: b.z - 0.4, maxZ: b.z + 0.4 };
      show(a, b.x + rand(-0.4, 0.4), b.z - 0.1, Math.PI);
      a.person.sit?.(true);
      a.sitting = true;
      const drop = a.person.seatDrop;
      a.y = 0.45 - (Number.isFinite(drop) ? drop : a.person.height * 0.46);
      a.phase = R() * 10;
    });

    // The queue.
    q.t = rand(4, 12);
    q.inside = null;
    q.doorT = 0;
    q.since = 99;
    queue.forEach((a, i) => show(a, QX, QZ + i * 0.8, 0));

    // The man with the broom.
    for (const a of workers) {
      const b = a.box;
      show(a, rand(b.minX, b.maxX), (b.minZ + b.maxZ) / 2, -Math.PI / 2);
      a.tx = R() < 0.5 ? b.minX : b.maxX;
      a.tz = a.z;
      a.taskT = rand(4, 10);
      a.place = '';
      a.phaseW = R() * TAU;
    }

    // The yard.
    yard.forEach((k) => {
      show(k, rand(YARD.minX, YARD.maxX), rand(YARD.minZ, YARD.maxZ), 0);
      k.tx = k.x;
      k.tz = k.z;
    });
    tag.it = Math.floor(R() * yard.length);
    tag.freeze = 2;

    // The person facing the wall.
    const w = pickOf(WALL_SPOTS);
    wallFacer.box = { minX: w.x - 0.1, maxX: w.x + 0.1, minZ: w.z - 0.1, maxZ: w.z + 0.1 };
    show(wallFacer, w.x, w.z, w.yaw);

    // Where each of the people who keep to one place stands today, then who is there at this hour.
    for (const a of people) {
      a.today = !a.hidden && a.kind !== 'walker';
      if (a.today) a.home0 = { x: a.x, z: a.z, yaw: a.yaw, y: a.y };
    }
    // The class comes back in its rows, whatever it was doing this morning.
    for (const k of kids) k.home0 = { x: k.rx, z: k.rz, yaw: Math.PI, y: 0 };
    presence(true);
    placeAll();

    // Other people's people, now that everybody else is in place.
    tools.time = time;
    tools.minutes = now;
    tools.day = day;
    for (const a of adopted) {
      a.yld = 0;
      a.offSet = false;
      a.adopted.start?.(a, { day, minutes: now, walked });
    }

    // Events: two or three, in a random order.
    const ids = Object.keys(EVENTS).sort(() => R() - 0.5);
    ev.list = ids.slice(0, R() < 0.5 ? 2 : 3);
    ev.i = 0;
    ev.cur = null;
    ev.nextAt = rand(25, 45);

    for (const a of people) writePose(a, 0);
  }

  // --- Every frame -------------------------------------------------------------------------------
  function updateAgent(a, dt) {
    a.useL = a.useR = false;
    a.hyT = 0;
    a.hpT = a.kind === 'walker' ? 0.15 : 0.1;
    if (a.glanceT > 0) a.glanceT -= dt;
    if (a.glanceCd > 0) a.glanceCd -= dt;
    if (a.away > 0) a.away -= dt;
    if (a.hurry > 0) a.hurry -= dt;
    if (a.turnAway > 0) a.turnAway -= dt;
    if (a.stare > 0) a.stare -= dt;
    if (a.freeze > 0) a.freeze -= dt;
    if (a.squeeze > 0) a.squeeze -= dt;

    if (a.yld && heldUp(a)) a.yld = 0;
    if (a.talking) {
      a.v = 0;
      a.mood = 'talking';
      if (!a.sitting) a.yawT = faceYaw(P.x - a.x, P.z - a.z);
      lookAtPlayer(a, false);
    } else if (a.reportT > 0) {
      // Step back, lift the wristband to the mouth, then hurry off.
      a.reportT -= dt;
      a.mood = 'reporting';
      if (!a.routed && !a.sitting && a.box) {
        const dx = a.x - P.x;
        const dz = a.z - P.z;
        const d = Math.hypot(dx, dz) || 1;
        moveTo(a, a.x + (dx / d) * 0.3, a.z + (dz / d) * 0.3, 0.5, dt);
      }
      a.v = 0;
      a.yawT = faceYaw(a.x - P.x, a.z - P.z) + 0.6;
      raise(a, 'L', 2.2, 0.6);
      a.person.setBandLight(Math.sin(time * 10) > 0 ? '#e0a040' : null);
      a.hpT = 0.3;
      if (a.reportT <= 0) {
        a.person.setBandLight(null);
        leave(a);
      }
    } else if (a.freeze > 0) {
      a.v = 0;
      a.mood = 'still';
      if (a.chimeTurner) {
        a.turnRate = 0.8; // slowly
        a.yawT = faceYaw(P.x - a.x, P.z - a.z);
        lookAtPlayer(a, false);
      } else if (a.lampI >= 0) {
        const h = lampHeads[a.lampI];
        lookAt(a, h.x, h.y, h.z, !a.sitting);
      } else a.hpT = -0.6;
      if (a.kind === 'kid') a.y = 0;
    } else if (a.stare > 0) {
      a.v = 0;
      a.mood = 'staring';
      if (!a.sitting) a.yawT = faceYaw(P.x - a.x, P.z - a.z);
      lookAtPlayer(a, false);
    } else if (a.turnAway > 0 && a.adopted) {
      walkOff(a, dt);
    } else if (a.turnAway > 0 && !a.routed) {
      a.v = 0;
      a.mood = 'away';
      if (!a.sitting) a.yawT = faceYaw(a.x - P.x, a.z - P.z);
      a.hpT = 0.5;
    } else if (a.shift) {
      updateShift(a, dt);
    } else if (!updateYield(a, dt)) {
      switch (a.kind) {
        case 'kid':
          updateKid(a, dt);
          break;
        case 'teacher':
          updateTeacher(dt);
          break;
        case 'walker':
          updateWalker(a, dt);
          break;
        case 'neighbour':
          updateNeighbour(a, dt);
          break;
        case 'sitter':
          updateSitter(a);
          break;
        case 'worker':
          updateWorker(a, dt);
          break;
        case 'wall':
          a.v = 0;
          a.mood = 'still';
          a.hpT = 0;
          break;
        case 'extra':
        case 'scarf':
        case 'follower':
          updateActor(a, dt);
          break;
        default:
          // groups, queue, yard and officials are driven together below
          break;
      }
    }
    if (a.vanishWhenUnseen && !inView(a.x, a.z) && distP(a.x, a.z) > 12) hide(a);
  }

  // Write position, turn, head, arms and walk onto the model.
  function writePose(a, dt) {
    const p = a.person;
    const d = a.yawT - a.yaw;
    const w = wrap(d);
    const s = a.turnRate * dt;
    a.yaw = wrap(a.yaw + (Math.abs(w) <= s || dt === 0 ? w : Math.sign(w) * s));
    const k = dt === 0 ? 1 : Math.min(1, dt * 6);
    a.hy += (a.hyT - a.hy) * k;
    a.hp += (a.hpT - a.hp) * k;
    p.setHeadYaw(a.hy);
    p.setHeadPitch(a.hp);
    if (a.usedL && !a.useL) p.clearArm('L');
    if (a.usedR && !a.useR) p.clearArm('R');
    a.usedL = a.useL;
    a.usedR = a.useR;
    if (a.v > 0.01) {
      a.phase = (a.phase + dt * a.v * (a.v > 3 ? 3.6 : 3.2) * (1.7 / p.height)) % TAU;
      p.setWalk(a.phase, Math.min(1, a.v / 1.1));
      a.walkAmt = 1;
    } else if (a.walkAmt !== 0) {
      p.setWalk(0, 0);
      a.walkAmt = 0;
    }
    p.group.position.set(a.x, a.y, a.z);
    p.group.rotation.y = a.yaw;
    a.eye.set(a.x, eyeY(a), a.z);
  }

  const tick = { hidden: 0, presence: 0 };
  function update(dt, player) {
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
    if (player) {
      const px = P.x;
      const pz = P.z;
      if (Number.isFinite(player.x)) P.x = player.x;
      if (Number.isFinite(player.z)) P.z = player.z;
      // How fast the player really goes (a jump, as through a door, is not walking).
      let vx = dt > 0 && P.seen ? (P.x - px) / dt : 0;
      let vz = dt > 0 && P.seen ? (P.z - pz) / dt : 0;
      if (vx * vx + vz * vz > 64) vx = vz = 0;
      const k = Math.min(1, dt * 12);
      P.vx += (vx - P.vx) * k;
      P.vz += (vz - P.vz) * k;
      P.seen = true;
      if (Number.isFinite(player.yaw)) P.yaw = player.yaw;
      if (Number.isFinite(player.eyeY)) P.eyeY = player.eyeY;
      P.moving = !!player.moving;
      P.speed = Number.isFinite(player.speed) ? player.speed : 0;
    }
    time += dt;
    searches = MAX_SEARCHES;
    const m = clock();
    // Back out after a while indoors: everybody is wherever the day has taken them.
    if (Math.abs(m - now) > 10) {
      now = m;
      presence(true);
      placeAll();
    }
    now = m;
    tick.hidden -= dt;
    if (tick.hidden <= 0) {
      tick.hidden = 0.5;
      for (const a of walkers) if (a.hidden) due(a);
    }
    tick.presence -= dt;
    if (tick.presence <= 0) {
      tick.presence = 2;
      presence(false);
    }
    react(dt);
    updatePatrol(dt);
    updateClass(dt);
    for (const a of people) if (!a.hidden) updateAgent(a, dt);
    tools.time = time;
    tools.minutes = now;
    tools.day = day;
    for (const a of adopted) if (a.adopted.drive && !heldUp(a)) a.adopted.drive(a, dt, tools);
    for (const g of groups) updateGroup(g, dt);
    updateQueue(dt);
    updateYard(dt);
    updateOfficials(dt);
    updateEvents(dt);
    keepApart(dt);
    for (const a of people) {
      // Not moved this frame: standing.
      if (!a.stepped) {
        // The velocity they had fades (it is what the next step is smoothed from).
        const sv = Math.hypot(a.vx, a.vz);
        const kv = sv > 0 ? Math.max(0, sv - 3 * dt) / sv : 0;
        a.vx *= kv;
        a.vz *= kv;
        a.wx = a.vx;
        a.wz = a.vz;
        a.v = 0;
      }
      if (a.gaveX || a.gaveZ) {
        // The legs go with the ground, pushed or not.
        if (dt > 0) a.v = Math.hypot((a.stepped ? a.vx : 0) + a.gaveX / dt, (a.stepped ? a.vz : 0) + a.gaveZ / dt);
        a.gaveX = a.gaveZ = 0;
      }
      a.stepped = false;
      if (a.hidden) continue;
      if (!Number.isFinite(a.x) || !Number.isFinite(a.z)) {
        // Never expected; a person who somehow lost their place goes home quietly.
        hide(a);
        continue;
      }
      writePose(a, dt);
    }
  }

  start({ day, walked: false });

  return {
    people,
    start,
    update,
    talkStart,
    talkEnd,
    everyoneStops,
    alarm,
    officials,
    callOff,
    on,
    about,
    obey,
    observerNear: (x, z) => observerNear(x, z),
    adopt,
    lived,
    livingAt,
    doorOf,
    get chant() {
      return cls.out;
    },
    // For tests and the debug panel.
    debug: { ev, cls, groups, queue, kids, walkers, yard, officers, inView, patrol, houses, PLACE, setSeg, get now() { return now; } },
  };
}
