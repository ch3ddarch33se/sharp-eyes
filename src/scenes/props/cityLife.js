import * as THREE from 'three';
import { PEOPLE } from './people.js';
import * as L from '../../data/streetLife.js';

// Everybody in the street: what they are doing, and what they do about the player.
// Nothing here is a story. People walk the pavements, stand and chat, sit, queue, paint, play
// tag and chant, and a few small strange things happen each morning in a different order.
//
// Conventions (see cityPlan.js): metres, north is -Z, yaw 0 faces -Z and grows toward -X.
// A person at rotation.y = yaw faces (-sin yaw, -cos yaw).
//
// Cost: no allocation in update(); path searches only when someone sets off.

const TAU = Math.PI * 2;
const PLAYER_GAP = 0.75; // player radius 0.3 + person 0.35 + a little air
const PEER_GAP = 0.55;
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

export function createCityLife({ crowd, routes, anchors = {}, lampHeads = [], clear = () => true, way = OPEN_GROUND, io = {}, rng = Math.random, day = 1 } = {}) {
  const R = typeof rng === 'function' ? rng : Math.random;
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
  const P = { x: 0, z: 0, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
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
      blockedByPlayer: false,
      speedWant: rand(1.0, 1.5),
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
    a.wait = 0;
    a.freeze = 0;
    a.stare = 0;
  }
  function recolour(a, coat) {
    a.person.setColours?.({ coat });
  }

  // --- Moving ------------------------------------------------------------------------------------
  // May a step to (nx, nz) be taken? Never closer into the player, never into someone else
  // (unless squeezing past after a long wait).
  function canStep(a, nx, nz, ignoreOthers) {
    const pd = (nx - P.x) ** 2 + (nz - P.z) ** 2;
    if (pd < PLAYER_GAP * PLAYER_GAP && pd <= (a.x - P.x) ** 2 + (a.z - P.z) ** 2) {
      a.blockedByPlayer = true;
      return false;
    }
    if (ignoreOthers) return true;
    for (let i = 0; i < people.length; i++) {
      const o = people[i];
      if (o === a || o.hidden) continue;
      const d = (nx - o.x) ** 2 + (nz - o.z) ** 2;
      if (d < PEER_GAP * PEER_GAP && d < (a.x - o.x) ** 2 + (a.z - o.z) ** 2) return false;
    }
    return true;
  }

  // Straight to a point (for people who keep to their own patch of pavement).
  function moveTo(a, tx, tz, speed, dt, ignoreOthers = false) {
    const dx = tx - a.x;
    const dz = tz - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.06) {
      a.v = 0;
      return true;
    }
    const s = Math.min(d, speed * dt);
    let nx = a.x + (dx / d) * s;
    let nz = a.z + (dz / d) * s;
    if (a.box) {
      nx = clamp(nx, a.box.minX, a.box.maxX);
      nz = clamp(nz, a.box.minZ, a.box.maxZ);
    }
    a.blockedByPlayer = false;
    if (canStep(a, nx, nz, ignoreOthers || a.squeeze > 0)) {
      a.x = nx;
      a.z = nz;
      a.v = speed;
      a.wait = 0;
      a.yawT = faceYaw(dx, dz);
    } else {
      a.v = 0;
      a.wait += dt;
      squeezeAfterWait(a);
    }
    return false;
  }
  // Stuck behind somebody (not the player) for a while: squeeze past for a moment.
  function squeezeAfterWait(a) {
    if (a.wait > 2.5 && !a.blockedByPlayer) {
      a.squeeze = 1.5;
      a.wait = 0;
    }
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
  }
  let RX = 0;
  let RZ = 0;
  // Where someone is at distance u along their current segment, with their side offset.
  function routePos(a, u) {
    const f = Math.max(0, Math.min(1, u / FADE, (a.len - u) / FADE));
    const o = a.off * f;
    RX = a.ax + a.dx * u - a.dz * o; // their right of travel is (-dz, dx)
    RZ = a.az + a.dz * u + a.dx * o;
  }
  function atNode(a, id) {
    a.path = [id];
    a.seg = 0;
    a.u = 0;
    a.len = 1;
    a.x = N[id].x;
    a.z = N[id].z;
  }
  function endNode(a) {
    return a.path.length ? a.path[a.path.length - 1] : routes.near(a.x, a.z);
  }
  // Set off for a node along the routes. Keeps going along the current segment first.
  function goTo(a, dest) {
    if (a.path.length >= 2 && a.seg < a.path.length - 1) {
      const from = a.path[a.seg];
      const next = a.path[a.seg + 1];
      const rest = routes.path(next, dest);
      if (!rest.length) return false;
      a.path = [from, ...rest];
      a.seg = 0;
      setSeg(a);
      return true;
    }
    const at = endNode(a);
    const p = routes.path(at, dest);
    if (!p.length) return false;
    a.path = p.length === 1 ? [at] : p;
    a.seg = 0;
    a.u = 0;
    if (a.path.length >= 2) setSeg(a);
    return true;
  }
  function onRoute(a) {
    return a.path.length >= 2 && a.seg < a.path.length - 1;
  }

  // One step along the route. Returns true once the end of the path is reached.
  function routeMove(a, speed, dt, ignoreOthers = false) {
    if (!onRoute(a)) {
      a.v = 0;
      return true;
    }
    a.off += clamp((a.aside > 0 ? SIDE : a.lane) - a.off, -0.5 * dt, 0.5 * dt);
    if (a.aside > 0) a.aside -= dt;
    const seg0 = a.seg;
    const u0 = a.u;
    let u = a.u + speed * dt;
    while (u >= a.len && a.seg < a.path.length - 2) {
      u -= a.len;
      a.seg++;
      setSeg(a);
    }
    if (u > a.len) u = a.len;
    routePos(a, u);
    a.blockedByPlayer = false;
    if (canStep(a, RX, RZ, ignoreOthers || a.squeeze > 0)) {
      a.u = u;
      a.yawT = faceYaw(RX - a.x, RZ - a.z);
      a.x = RX;
      a.z = RZ;
      a.v = speed;
      a.wait = 0;
    } else {
      if (a.seg !== seg0) {
        a.seg = seg0;
        setSeg(a);
      }
      a.u = u0;
      a.v = 0;
      a.wait += dt;
      a.aside = 2; // step to their own right; someone coming the other way does the same
      squeezeAfterWait(a);
      // Somebody standing in the way for long: turn round and go back the way they came.
      if (a.blockedByPlayer && a.wait > 4) turnBack(a);
    }
    if (a.seg >= a.path.length - 2 && a.u >= a.len - 1e-4) {
      a.path = [a.path[a.path.length - 1]];
      a.seg = 0;
      a.u = 0;
      return true;
    }
    return false;
  }
  function turnBack(a) {
    const from = a.path[a.seg];
    const next = a.path[a.seg + 1];
    a.path = [next, from];
    a.seg = 0;
    a.u = Math.max(0, a.len - a.u);
    a.lane = -a.lane;
    setSeg(a);
    a.wait = 0;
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
  // The node whose distance from the player is nearest to d metres.
  function nodeAt(d) {
    let best = nodeIds[0];
    let bd = Infinity;
    for (const n of nodeIds) {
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

  const walkers = [];
  for (let i = 0; i < 16; i++) walkers.push(add('walker', PEOPLE.adult(i + 20)));

  const standers = [];
  for (let i = 0; i < 10; i++) standers.push(add('group', PEOPLE.adult(i + 40)));
  const neighbour = add('neighbour', PEOPLE.adult(7), { character: 'neighbour', place: 'nervous' });

  const sitters = [];
  for (let i = 0; i < 3; i++) sitters.push(add('sitter', PEOPLE.adult(i + 52), { carry: i === 0 ? 'sheet' : null }));

  const QUEUE_BOX = { minX: -12, maxX: 12, minZ: -83, maxZ: -76.2 };
  const queue = [];
  for (let i = 0; i < 4; i++) queue.push(add('queue', PEOPLE.adult(i + 60), { box: QUEUE_BOX }));

  // On the south road's zebra, either side of the middle line; the broom between the kiosk
  // row and the square's middle row, off every route line.
  const ROLL_A = { minX: -2.4, maxX: -1.3, minZ: -27.6, maxZ: -27.0 };
  const ROLL_B = { minX: 1.3, maxX: 2.4, minZ: -26.6, maxZ: -26.0 };
  const SWEEP = { minX: 1.6, maxX: 3.8, minZ: -41.3, maxZ: -40.7 };
  const workers = [
    add('worker', { ...PEOPLE.adult(70), ...PALE }, { box: ROLL_A, carry: 'roller' }),
    add('worker', { ...PEOPLE.adult(71), ...PALE }, { box: ROLL_B, carry: 'roller' }),
    add('worker', { ...PEOPLE.adult(72), ...PALE }, { box: SWEEP, carry: 'broom' }),
  ];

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
  const walkable = nodeIds.filter((n) => !/door/.test(n));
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
    const frozen = teacher.freeze > 0;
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
    const chanting = cls.mode === 'chant' && !frozen;
    const d = Math.hypot(P.x - S.x, P.z - (S.z + 4));
    const want = chanting ? clamp(1 - (d - 3) / 32, 0, 1) : 0;
    cls.out += (want - cls.out) * Math.min(1, dt * 3);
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

  // --- Walkers -----------------------------------------------------------------------------------
  const WALK_ACTS = ['window', 'band', 'camera', 'stand', 'window'];

  function walkerSetOff(a) {
    const list = a.local || nodeIds;
    for (let i = 0; i < 4; i++) {
      const dest = pickOf(list);
      if (dest !== endNode(a) && goTo(a, dest)) {
        a.task = 'go';
        return;
      }
    }
    a.task = 'stand';
    a.taskT = 3;
  }

  function updateWalker(a, dt) {
    a.mood = a.hurry > 0 ? 'hurrying' : 'busy';
    if (a.task === 'go') {
      const sp = a.hurry > 0 ? Math.min(2.4, a.speedWant * 1.7) : a.speedWant;
      if (routeMove(a, sp, dt)) {
        a.task = a.hurry > 0 ? 'go' : endNode(a) === 'sq.kiosk' ? 'kiosk' : pickOf(WALK_ACTS);
        a.taskT = rand(2.5, 6);
        if (a.task === 'window') a.yawT = a.yaw + (R() < 0.5 ? 1.4 : -1.4);
        if (a.hurry > 0) walkerSetOff(a);
      }
      // Glance at the player, then look away.
      const d = distP(a.x, a.z);
      if (d < 4 && a.glanceCd <= 0) {
        a.glanceT = 1.0;
        a.glanceCd = 7;
      }
      if (a.glanceT > 0) lookAtPlayer(a, false);
      else if (a.glanceCd > 5) a.hpT = 0.4;
      return;
    }
    a.v = 0;
    a.taskT -= dt;
    switch (a.task) {
      case 'band':
        raise(a, 'L', 1.4, -0.3);
        a.hpT = 0.6;
        a.hyT = 0.25;
        break;
      case 'camera': {
        const i = a.lampI >= 0 ? a.lampI : (a.lampI = nearestLamp(a));
        // Up at the camera for a second, then quickly down again.
        if (a.taskT > 2 && i >= 0) lookAt(a, lampHeads[i].x, lampHeads[i].y, lampHeads[i].z, false);
        else a.hpT = 0.5;
        break;
      }
      case 'window':
        a.hpT = -0.05;
        break;
      case 'kiosk':
        lookAt(a, KIOSK.x, 1.5, KIOSK.z);
        raise(a, 'R', 1.2, 0);
        break;
      default:
        a.hpT = 0.25;
        if (distP(a.x, a.z) < 4) lookAtPlayer(a, false);
    }
    if (a.taskT <= 0) {
      a.lampI = -1;
      walkerSetOff(a);
    }
  }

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
      if (a.talking || a.freeze > 0 || a.stare > 0 || a.reportT > 0 || a.turnAway > 0) continue;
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
    if (front.freeze <= 0 && front.stare <= 0 && !front.talking) q.t -= dt;
    q.since += dt;
    if (q.doorT > 0) {
      q.doorT -= dt;
      if (q.doorT <= 0) emit('adultDoor', 0);
    }
    // The person at the front goes in.
    if (q.t <= 0 && !q.inside && !front.talking && !front.hidden) {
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
      } else if (q.insideT > 4) {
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
      if (a.talking || a.freeze > 0 || a.stare > 0 || a.reportT > 0 || a.turnAway > 0) continue;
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

  function updateWorker(a, dt) {
    a.mood = 'working';
    const b = a.box;
    if (a.carryK === 'broom') {
      if (moveTo(a, a.tx, a.tz, 0.35, dt)) a.tx = a.tx < (b.minX + b.maxX) / 2 ? b.maxX : b.minX;
      raise(a, 'L', 0.7 + Math.sin(time * 3) * 0.25, 0.1);
      raise(a, 'R', 0.6 + Math.sin(time * 3) * 0.25, -0.1);
      a.hpT = 0.6;
    } else {
      // Rolling paint over the crossing, back and forth, bent over it.
      if (moveTo(a, a.tx, a.tz, 0.3, dt)) a.tx = a.tx < (b.minX + b.maxX) / 2 ? b.maxX : b.minX;
      raise(a, 'L', 0.9, 0.05);
      raise(a, 'R', 0.9, 0.05);
      a.hpT = 0.85;
    }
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
      if (k.talking || k.freeze > 0 || k.stare > 0 || k.reportT > 0 || k.turnAway > 0) continue;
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
    a.onArrive = () => hide(a);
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
        const near = doors.filter((d) => distP(d.x, d.z) < 45);
        const d = pickOf(near.length ? near : doors);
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
        if (!inView(wx, wz) || distP(wx, wz) > 22) {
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
        if (st.sent < 2 && ev.t > 4 + st.sent * 1.3) {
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
  function seek(a, x, z, dt) {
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
    if (moveTo(a, a.trail[0].x, a.trail[0].z, 2.0, dt, true)) a.trail.shift();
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
      if (best <= 1.2 && way.straight(bx, bz, P.x, P.z, 0.6)) {
        officials.state = 'caught';
        for (const a of officers) a.v = 0;
        emit('caught', { x: bx, z: bz });
        return;
      }
      off.farT = best > 38 ? off.farT + dt : 0;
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
  }
  function leave(a) {
    a.away = 90;
    a.mood = 'away';
    if (a.kind === 'walker' && a.path.length) {
      a.hurry = 20;
      const n = farthestFromPlayer(a.local || nodeIds);
      if (goTo(a, n)) a.task = 'go';
    } else {
      a.turnAway = 20; // people who keep to their place turn their back instead
    }
  }

  // --- A new morning -----------------------------------------------------------------------------
  function start({ day: d = day, walked = false } = {}) {
    day = d;
    time = 0;
    lastSay = -99;
    for (const a of people) {
      a.talking = false;
      a.away = a.hurry = a.reportT = a.turnAway = a.freeze = a.stare = a.glanceT = 0;
      a.chimeTurner = false;
      a.afterReport = false;
      a.y = 0;
      a.hy = a.hyT = a.hp = a.hpT = 0;
      a.wait = 0;
      a.squeeze = 0;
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
    // Event people wait out of sight.
    for (const a of [...extras, scarfMan, ...followers, ...officers]) {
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

    // Walkers: each on a random stretch of pavement, minding their own part of town.
    const middle = walkable.filter((n) => Math.abs(N[n].x) < 15);
    const placed = [];
    for (const a of walkers) {
      a.coat = a.coat || '#6b7178';
      recolour(a, a.coat);
      a.sameState = 0;
      a.speedWant = rand(1.0, 1.5);
      a.lane = rand(-0.15, 0.15);
      for (let tries = 0; tries < 20; tries++) {
        const home = pickOf(R() < 0.65 && middle.length ? middle : walkable);
        const nb = routes.neighbours(home);
        if (!nb.length) continue;
        const to = pickOf(nb);
        a.path = [home, to];
        a.seg = 0;
        setSeg(a);
        a.u = rand(0, a.len);
        a.off = a.lane;
        routePos(a, a.u);
        const clash = AVOID.some((p) => Math.hypot(RX - p.x, RZ - p.z) < 4) || placed.some((p) => Math.hypot(RX - p.x, RZ - p.z) < 1.2);
        if (clash && tries < 19) continue;
        show(a, RX, RZ, faceYaw(a.dx, a.dz));
        a.local = nodesNear(home, 40).filter((n) => !/door/.test(n));
        a.task = 'go';
        placed.push({ x: RX, z: RZ });
        break;
      }
    }

    // Groups: four of the spots, two or three people at each.
    groups.length = 0;
    const spots = groupSpots.slice().sort(() => R() - 0.5).slice(0, 4);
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

    // Workers.
    for (const a of workers) {
      const b = a.box;
      show(a, rand(b.minX, b.maxX), (b.minZ + b.maxZ) / 2, -Math.PI / 2);
      a.tx = R() < 0.5 ? b.minX : b.maxX;
      a.tz = a.z;
      a.taskT = rand(4, 10);
      a.place = '';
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
    } else if (a.turnAway > 0 && !a.routed) {
      a.v = 0;
      a.mood = 'away';
      if (!a.sitting) a.yawT = faceYaw(a.x - P.x, a.z - P.z);
      a.hpT = 0.5;
    } else {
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

  function update(dt, player) {
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
    if (player) {
      if (Number.isFinite(player.x)) P.x = player.x;
      if (Number.isFinite(player.z)) P.z = player.z;
      if (Number.isFinite(player.yaw)) P.yaw = player.yaw;
      if (Number.isFinite(player.eyeY)) P.eyeY = player.eyeY;
      P.moving = !!player.moving;
      P.speed = Number.isFinite(player.speed) ? player.speed : 0;
    }
    time += dt;
    updateClass(dt);
    for (const a of people) if (!a.hidden) updateAgent(a, dt);
    for (const g of groups) updateGroup(g, dt);
    updateQueue(dt);
    updateYard(dt);
    updateOfficials(dt);
    updateEvents(dt);
    for (const a of people) {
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
    get chant() {
      return cls.out;
    },
    // For tests and the debug panel.
    debug: { ev, cls, groups, queue, kids, walkers, yard, officers, inView },
  };
}
