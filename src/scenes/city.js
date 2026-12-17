import * as THREE from 'three';
import { createMover, slipPast } from '../engine/collision.js';
import { createRectGrid } from '../engine/rectGrid.js';
import { createWayfinder } from '../engine/wayfinder.js';
import { createCityKit, createCameras, createLampLight } from './props/cityKit.js';
import { buildCentre, buildBlocks, CITY } from './props/city.js';
import { buildEast } from './props/eastSide.js';
import { buildWest } from './props/westSide.js';
import { createCityDoors } from './props/cityDoors.js';
import { buildToys } from './props/cityToys.js';
import { createLowDown } from './props/lowDown.js';
import { createTraffic } from './props/traffic.js';
import { createPainters, cityCrossings } from './props/painters.js';
import { createAnimals } from './props/animals.js';
import { createBrothers } from './props/brothers.js';
import { createCrowd } from './props/crowd.js';
import { cityRoutes } from './props/cityRoutes.js';
import { createCityLife } from './props/cityLife.js';
import { createPhoneBoxes } from './props/phoneBoxes.js';
import { createBikes } from './props/bikes.js';
import { dressKit } from './props/surfaces.js';
import { createSky } from './props/sky.js';
import { createSunShadow, createBlobs } from './props/sunShadow.js';
import { createTown } from './town/town.js';
import { createSight } from './town/sight.js';
import { weldParts, holdStill } from './town/weld.js';
import { createAmbience } from './town/ambience.js';
import { crossings as townCrossings } from './town/streets.js';
import { PHONES, BIKE_RACKS, lotAt } from './town/townPlan.js';
import { createInteractables, createStepper, clamp, smooth } from './sceneKit.js';
import { talkPlace } from '../game/talkPlace.js';
import { HOURS, darkness } from '../game/week.js';
import { ALLIES_NEEDED } from '../game/life.js';
import { createBegging, EYE as BEG_EYE } from '../game/begging.js';
import { createBag } from '../game/bag.js';
import { createRobbery } from '../game/robbery.js';
import { TRAFFIC_SPEAKERS } from '../data/traffic.js';
import { linkCast, KEEPERS } from '../game/memory.js';
import { overheard, smallTalk } from '../data/memory.js';
import { BEGGING } from '../data/begging.js';
import { BUMPED } from '../data/bikes.js';
import { LOT_TOAST, nearPlace } from '../data/map.js';
import { ALL_CHARACTERS } from '../data/dialogue/index.js';
import { CITY_CHARACTERS } from '../data/dialogue/city2.js';
import { SCREEN_TEXT } from '../data/canon.js';
import { SIGNS } from '../data/uiText.js';
import { CITIZEN, BAND_LINES } from '../data/days.js';
import { THINGS, THING, PLACES, WORLD_SIGNS, CITY_HINTS, STREET_LINES, REPORTED } from '../data/world.js';
import { ESCORT, WALK_CLOSED } from '../data/duties.js';
import { ROLES } from '../data/routines.js';

// The city: one open place, no order to anything. You come out of your front door and go
// where you like. The Daily Walk is at the far end of the street, whenever you want it.
//
//   start({ from: 'home' | 'walk' | 'school' | 'work', day, walked, fresh })
//   events: 'walk'      through the students' door: the hallway
//           'home'      in at your own front door
//           'taken'     the two people in grey coats have caught up with you
//           'escorted'  the same two, but only to walk you to the Daily Walk
//           'lost'      you got away from them
//
// The middle of the city is in src/scenes/props/ (city, eastSide, westSide, cityDoors, cityToys),
// everything round it in src/scenes/town/, the people in cityLife, and every word in src/data/.
// This file joins them to the player. What a place may do to the player is the `io` below.

const SKY = '#dfe6ea';
const RED = '#b0563f'; // the crosswalks, once the trial is approved
const PERSON_ROOM = 0.6; // metres between the player's middle and anybody else's
const ANIMAL_ROOM = 0.42;
const SEAT_EYE = 1.12;
const GRADE = { exposure: 1, contrast: 1.06, warmth: 0.25 }; // the city's colours, a little warmer
// Parts that are moved or put away as a whole, by the district they belong to.
const MOVING_PARTS = ['nightDoorLeaf', 'nightDoorList', 'nightDoorVent', 'nightDoorStrip', 'hospitalChair', 'hospitalDoor', 'toyBits', 'lowDown', 'traffic'];
// How far the haze lets anybody see, and where it begins: [near, far], by graphics quality.
const HAZE = { high: [55, 185], low: [32, 112] };

const NOTHING = Object.freeze([]);
const FREE = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]; // where room to stand is looked for
const KEPT = Object.keys(CITY_CHARACTERS); // the people with a place and lines of their own
const HEARD_FROM = 7.5; // metres: from here you can hear what two people say to each other
// Two of the market's bicycles that have gone astray (the odd job 'bikes').
const STRAYS = [{ x: -70, z: 22.4, yaw: 1.2 }, { x: 60, z: 15.4, yaw: -0.4 }];

// The poster's words, one per line where it fits: a short word joins the next one.
function posterLines(sentence) {
  const words = String(sentence || '').toUpperCase().split(/\s+/).filter(Boolean);
  const lines = [];
  for (let i = 0; i < words.length; i++) {
    if (words[i].length <= 2 && i + 1 < words.length) {
      lines.push(`${words[i]} ${words[i + 1]}`);
      i += 1;
    } else lines.push(words[i]);
  }
  return lines;
}

// Does the straight line from a to b (on the ground) pass through a building? Buildings are
// taken a little smaller than they are, so that things on their walls can be seen.
const SKIN = 0.3;
export function throughBuilding(ax, az, bx, bz, blocks) {
  const dx = bx - ax;
  const dz = bz - az;
  for (const r of blocks) {
    let t0 = 0;
    let t1 = 1;
    let hit = true;
    for (let axis = 0; axis < 2 && hit; axis++) {
      const p = axis ? az : ax;
      const d = axis ? dz : dx;
      const lo = (axis ? r.minZ : r.minX) + SKIN;
      const hi = (axis ? r.maxZ : r.maxX) - SKIN;
      if (Math.abs(d) < 1e-9) {
        if (p <= lo || p >= hi) hit = false;
      } else {
        const a = (lo - p) / d;
        const b = (hi - p) / d;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
        if (t0 >= t1) hit = false;
      }
    }
    if (hit) return true;
  }
  return false;
}

// What a place may ask of the notebook, the bag and the telephone when there are none (the tests
// run the city without them): it remembers flags and what it is given, and nothing else happens.
function withoutThings(me) {
  const flags = new Map();
  const no = () => false;
  return {
    flag(name, value) {
      if (value === undefined) return flags.get(name);
      if (value === null) flags.delete(name);
      else flags.set(name, value);
      return value;
    },
    wait({ then } = {}) {
      then?.();
      return true;
    },
    bag: createBag(),
    earn: (n) => me?.earn(n),
    status: () => ({}),
    jobAt: () => '',
    leadAt: () => '',
    leadState: () => 'new',
    agreed: () => 0,
    clue: no, number: no, choose: no, remember: no, phone: no, doJob: no, jobs: no, leadUse: no, leadStart: no, leadShop: no,
  };
}

const WHEELS = [-0.65, 0, 0.65]; // where a bicycle is, along it

export function createCity(ctx) {
  const { view, controls, hud, captions, sound } = ctx;
  const rng = ctx.rng || Math.random;
  const me = ctx.life || null; // the player's day, clock and money (src/game/life.js)
  const minutes = () => (me ? me.minutes : 8 * 60);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, ...HAZE.high); // haze over the far blocks, never near anyone
  const hemi = new THREE.HemisphereLight('#ffffff', '#c9c9c4', 2.2);
  const sun = new THREE.DirectionalLight('#ffffff', 1.0);
  sun.position.set(-30, 60, 20);
  scene.add(hemi, sun);

  // --- What things in the city may do to the player ---
  const seat = { on: false, x: 0, z: 0, eye: SEAT_EYE };
  let carried = null; // in the bus or in somebody's car: see io.ride
  const things = ctx.things || null; // the notebook, the bag, the telephone, the jobs (src/ui/things.js)
  const io = {
    ...(things ? things.io : withoutThings(me)),
    say(text, speaker = '') {
      if (text) captions.caption({ kind: speaker ? 'dialogue' : 'hint', speaker, text }, { urgent: true });
    },
    read: (item) => ctx.read(item),
    talk: (character, { place = '', name } = {}) => ctx.talkTo(character, { place: placeOf(character, place), name, about: aboutThem(character) }),
    sit({ x, z, yaw }) {
      seat.on = true;
      seat.eye = SEAT_EYE;
      seat.x = controls.x;
      seat.z = controls.z;
      controls.setPose({ x, z, yaw, pitch: 0 });
      controls.canMove = false;
      controls.stop();
    },
    // Put the player somewhere else between two frames. A very small move keeps their stride.
    place({ x = controls.x, z = controls.z, yaw } = {}) {
      if (yaw === undefined || Math.abs(yaw - controls.yaw) < 1e-6) {
        const far = Math.hypot(x - controls.x, z - controls.z) > 1;
        controls.shift(x - controls.x, z - controls.z);
        if (far) controls.stop();
      } else {
        controls.stop();
        controls.setPose({ x, z, yaw });
      }
      player.x = controls.x;
      player.z = controls.z;
      steps.reset();
    },
    shift: (dx, dz) => {
      controls.shift(dx, dz);
      player.x = controls.x;
      player.z = controls.z;
      steps.reset();
    },
    // Carried along by something that moves (the bus, somebody's car). `pose()` is asked every frame
    // where the seat is, { x, z, yaw, eye }, and the player turns with it but looks where they like.
    // Meanwhile the use key does `use`, and `label()` says what that is. -> whether they are in
    ride({ pose, label = () => '', use = () => {} } = {}) {
      if (leaving || carried || !pose) return false;
      if (seat.on) stand();
      if (bikes.riding) bikes.getOff();
      const p = pose();
      if (!p) return false;
      carried = { pose, label, use, yaw: p.yaw };
      controls.stop();
      controls.canMove = false;
      controls.setPose({ x: p.x, z: p.z, yaw: p.yaw, pitch: 0 });
      controls.eye = p.eye;
      return true;
    },
    // Out again, standing here.
    alight({ x = controls.x, z = controls.z, yaw = controls.yaw } = {}) {
      if (!carried) return false;
      carried = null;
      controls.canMove = true;
      controls.eye = 1.6;
      controls.stop();
      controls.setPose({ x, z, yaw });
      steps.reset();
      hud.setPrompt('');
      return true;
    },
    get player() {
      return player;
    },
    people: () => life.people, // each { x, z, kind, hidden, ... }
    // Room to stand: nothing solid, no car, no cart.
    blocked: (ax, az, bx, bz) => through(ax, az, bx, bz), // a building in between
    free(x, z, r = 0.3) {
      const out = Math.max(0, r - 0.3);
      for (const [dx, dz] of FREE) if (!mover.allowed(x + dx * out, z + dz * out)) return false;
      return !(traffic.inside(x, z) > 0) && !(painters && painters.solidAt(x, z) > 0);
    },
    // You have ridden into somebody.
    bumped(who) {
      if (!who) return;
      io.say(BUMPED[Math.floor(rng() * BUMPED.length) % BUMPED.length], nameOf(who));
      io.remember?.(who.key, 'bikehit');
      ctx.suspect?.(6, 'bicycle');
    },
    ringBox: (id) => phoneBoxes.ringAt(id),
    ringing: () => phoneBoxes.ringing,
    sound,
    keys: ctx.keyLabel || null,
    noticed: (id) => ctx.notice(id),
    rng,
    // The day, the money and the trouble (src/main.js carries these out).
    minutes,
    day: () => day,
    credits: () => (me ? me.credits : 0),
    spend: (n) => !!me && me.spend(n),
    allies: () => (me ? me.allies.length : 0),
    suspect: (n, why) => ctx.suspect?.(n, why),
    duty: (what) => ctx.duty?.(what),
    ending: (id) => ctx.ending?.(id),
    leave: (how) => ctx.ending?.(how), // 'bus', 'under' and 'lost' are the names of their endings
    memory: () => ctx.memory?.() || [], // the endings seen in earlier lives
    objective: (text) => ctx.objective?.(text),
    doorFree: (i) => doors.canPass(i), // a resident may come out of it, in plain sight
  };

  // --- The place ---
  const kit = createCityKit({ lampText: SCREEN_TEXT.lamppost });
  const centre = buildCentre(kit, {
    text: {
      wellness: SCREEN_TEXT.wellness,
      kiosk: SIGNS.kiosk,
      entrance: SIGNS.entrance,
      studentsDoor: SIGNS.studentsDoor,
      adultsDoor: SIGNS.adultsDoor,
      poster: posterLines(SCREEN_TEXT.neverTrust),
    },
    things: THING,
  });
  const blocks = buildBlocks(kit, { things: THING });
  const east = buildEast(kit, { things: THING, signs: WORLD_SIGNS, io, rng });
  const west = buildWest(kit, { things: THING, signs: WORLD_SIGNS, io, rng });
  const built = [centre.part, ...blocks.parts, ...east.parts, ...west.parts];
  const seats = built.flatMap((p) => p.seats || []);
  const toys = buildToys(kit, { things: THING, io, rng, seats });
  const lowDown = createLowDown(kit, { io, rng }); // what people leave where nobody looks
  // The rest of the city, the telephone boxes and the bicycles.
  io.rob = createRobbery({
    rng, cameras: kit.lampHeads,
    io: Object.assign(Object.create(io), {
      people: () => life.people, nameOf: (p) => nameOf(p), driverName: TRAFFIC_SPEAKERS.driver,
      robbed: () => ctx.robbed?.(),
      // However little they thought of you before: somebody is coming now.
      report(band) {
        ctx.suspect?.(100, 'car');
        if (!report) reported();
        report.band = band;
      },
    }),
  });
  const town = createTown(kit, { io, rng });
  const phoneBoxes = createPhoneBoxes(kit, { boxes: PHONES, io, rng, busy: () => !!ctx.busy?.() });
  const bikes = createBikes(kit, { racks: BIKE_RACKS, io, rng, controls });
  const parts = [...built, toys.part, lowDown.part, ...town.parts, ...phoneBoxes.parts, ...bikes.parts];
  let animals = null; // dogs, cats and pigeons; the same
  let painters = null; // the two who paint the crossings; made below, once there is a crowd
  // The cars and the bus. (The people are made further down; nobody asks for them before that.)
  const traffic = createTraffic(kit, {
    io, rng, people: () => life.people, parts,
    bays: town.bays, // where the cars of the people at work stand by day
    closed: () => (painters ? painters.closed : NOTHING), // the half of a crossing that is wet
    things: (put) => {
      if (painters) {
        for (const c of painters.cones) put(c.x, c.z);
        if (painters.sign.on) put(painters.sign.x, painters.sign.z);
        if (painters.cart.on) put(painters.cart.x, painters.cart.z);
      }
      for (const b of bikes.left()) for (const q of WHEELS) put(b.x - Math.sin(b.yaw) * q, b.z - Math.cos(b.yaw) * q, b);
      // The bicycle under you has a front and a back, too.
      if (bikes.riding) for (const q of WHEELS) put(player.x - Math.sin(player.yaw) * q, player.z - Math.cos(player.yaw) * q, null, true);
    },
    shove: (b, x, z, lean) => bikes.shove(b, x, z, lean),
    blocked: (ax, az, bx, bz) => through(ax, az, bx, bz), // a building between two places
  });
  for (const p of parts) scene.add(p.group);
  scene.add(traffic.group);
  if (toys.group) scene.add(toys.group);
  for (const g of [...town.groups, ...bikes.groups]) scene.add(g);
  const A = { ...town.anchors, ...phoneBoxes.anchors, ...centre.anchors, ...blocks.anchors, ...east.anchors, ...west.anchors };
  // Where you stand when school or work lets you out: a step from the door, your back to it.
  const staffDoor = west.spots.find((s) => s.id === 'west:staffDoor');
  A.schoolSpawn = { x: A.schoolDoor.x - 1.5, z: A.schoolDoor.z, yaw: Math.PI / 2 };
  A.workSpawn = { x: staffDoor.pos.x + 1.5, z: staffDoor.pos.z, yaw: -Math.PI / 2 };

  const doors = createCityDoors(kit, { io, rng, extra: [{ id: 'wellness', pos: A.wellnessDoor }] });
  scene.add(doors.group);
  const cameras = createCameras(kit.lampHeads);
  scene.add(cameras.group);
  const lampLight = createLampLight(kit.lamps);
  scene.add(lampLight.mesh);

  // --- Where the player may walk ---
  const walkable = parts.flatMap((p) => p.walkable);
  const colliders = parts.flatMap((p) => p.colliders);
  const mover = createMover({ walkable, colliders, radius: 0.3 });
  // Every building, sorted by where it stands: the ones a line of sight might cross.
  const buildings = createRectGrid(kit.blocks, 16);
  const onTheWay = [];
  const through = (ax, az, bx, bz) =>
    throughBuilding(ax, az, bx, bz, buildings.near(Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz), onTheWay));

  // --- The people ---
  const crowd = createCrowd({ max: 200 });
  scene.add(crowd.group);
  const brothers = createBrothers({
    crowd,
    door: A.exitSpawn,
    say: ({ speaker, text }) => captions.caption({ kind: 'dialogue', speaker, text }),
    quiet: () => !captions.busy && !ctx.talking() && !ctx.busy(),
  });
  const life = createCityLife({
    crowd,
    routes: cityRoutes(),
    anchors: A,
    lampHeads: kit.lampHeads,
    clear: (ax, az, bx, bz) => !through(ax, az, bx, bz),
    // How deep inside a car, the bus or a parked van, or the painters' cart and cones.
    solid: (x, z) => Math.max(traffic.inside(x, z), painters ? painters.solidAt(x, z) : 0, brothers.solidAt(x, z), bikes.solidAt(x, z), animals ? animals.solidAt(x, z) : 0),
    road: (x, z) => traffic.inRoad(x, z),
    swept: (x, z) => traffic.sweeps(x, z),
    way: createWayfinder({ open: mover.allowed }),
    io,
    rng,
    day: 1,
    doors: kit.doors,
  });
  life.on('door', ({ door, open } = {}) => {
    if (open) doors.pass(door);
  });
  painters = createPainters(kit, { life, crossings: cityCrossings(), rng, io, colour: '#f2f2ee' });
  scene.add(painters.group);
  animals = createAnimals({ life, open: mover.allowed, sound, say: io.say, rng });
  scene.add(animals.group);
  // The people who belong to a district: the grocer, the guard, whoever sleeps in the carriage.
  const keepers = {};
  for (const p of town.people) {
    const a = life.adopt(p);
    if (KEEPERS.includes(p.character) && !keepers[p.character]) keepers[p.character] = a.key;
  }
  // Who knows whom, so that what one of them sees the others hear about (src/game/memory.js).
  const minds = ctx.minds || null;
  if (minds) {
    linkCast(minds, life.debug.walkers.map((a) => ({ ...a.res, key: a.key })), { keepers });
    for (const p of life.people) if (p.role && !minds.role(p.key)) minds.role(p.key, p.role);
  }

  function constrain(x, z, px, pz) {
    if (carried) return { x: px, z: pz };
    let p = mover.constrain(x, z, px, pz);
    const car = traffic.block(p.x, p.z, px, pz);
    if (car) p = mover.constrain(car.x, car.z, px, pz);
    // The painters' cart and cones: slide along them.
    const was = painters.solidAt(px, pz) + 1e-3;
    if (painters.solidAt(p.x, p.z) > was) {
      if (painters.solidAt(p.x, pz) <= was) p = mover.constrain(p.x, pz, px, pz);
      else p = mover.constrain(px, painters.solidAt(px, p.z) <= was ? p.z : pz, px, pz);
    }
    const round = slipPast(p.x, p.z, px, pz, shown(), PERSON_ROOM);
    if (round) p = mover.constrain(round.x, round.z, px, pz);
    const past = slipPast(p.x, p.z, px, pz, animals.near, ANIMAL_ROOM);
    return past ? mover.constrain(past.x, past.z, px, pz) : p;
  }
  // Everybody who can be bumped into.
  const nearby = [];
  function shown() {
    nearby.length = 0;
    for (const q of life.people) {
      if (q.person.group.visible && Math.abs(q.x - controls.x) < 2 && Math.abs(q.z - controls.z) < 2) nearby.push(q);
    }
    if (brothers.here) nearby.push(...brothers.people);
    return nearby;
  }

  // --- Things to use -----------------------------------------------------------------------------
  const eyeAt = view.camera.position;
  const items = createInteractables({
    view,
    hud,
    // On a bicycle there is nothing to do but ride it, or put it away.
    clear: (it) => (!bikes.riding || it.riding || it.id.startsWith('bikes:')) && (it.through || !through(eyeAt.x, eyeAt.z, it.pos.x, it.pos.z)),
  });
  // In a street that does not end, the steps come back a moment late.
  const echoes = town.districts.filter((d) => 'echo' in d);
  const steps = createStepper(controls, () => {
    if (!bikes.riding) sound.footstep(echoes.some((d) => d.echo) ? { echo: true } : undefined);
  });
  const listeners = { walk: new Set(), home: new Set(), taken: new Set(), escorted: new Set(), lost: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  // Today's state.
  let day = 1;
  let walked = false;
  let seenAt = 0; // what time it was when the player was last out here
  let escorting = false; // the two in grey coats have only come to fetch you for the walk
  let slow = 0; // counts up to the next of the checks that need not run every frame
  let doorTarget = 0; // the students' door
  let doorOpen = 0;
  let adultOpen = 0;
  let homeTarget = 0; // your own front door
  let homeOpen = 0;
  let leaving = false; // on the way through a door: nothing else happens
  let talkingTo = null; // the key of the person in conversation, or 'kiosk'
  let report = null; // { t, stage }: what happens after somebody reports you
  let alert = 0; // seconds for which every camera watches
  let lookUpSeen = false;
  let lookingUp = 0; // seconds spent looking up in the square, once there are enough of you
  let mood = '';
  let goneToday = []; // keys of the people who are not there any more
  const seen = new Set(); // places walked into today
  let lot = ''; // the district the player is in

  const point = (v) => (v && v.isVector3 ? v : new THREE.Vector3(v.x, v.y ?? 1.4, v.z));
  const lampSign = new THREE.Vector3(0, -50, 0); // the nearest lamppost's sign
  const crossing = new THREE.Vector3(0, -50, 0); // and the nearest crosswalk

  // How near, and how straight at it, the player must be for each thing to notice.
  const REACH = {
    lamppost: { pos: lampSign, radius: 2.3, minDot: 0.9 },
    plaque: { pos: A.statuePlaque, radius: 3, minDot: 0.82 },
    news: { pos: A.news, radius: 15, minDot: 0.95, through: true },
    vigilance: { pos: A.flyer, radius: 2.2, minDot: 0.85, from: () => controls.x > A.flyer.x }, // it is on the kiosk's back
    okafor: { pos: A.okaforWindow, radius: 2.8, minDot: 0.86 },
    wellness: { pos: A.wellnessSign, radius: 8.5, minDot: 0.9, through: true },
    fence: { pos: A.fence, radius: 3.6, minDot: 0.8 },
    trust: { pos: A.poster, radius: 2.8, minDot: 0.85 },
    entrance: { pos: A.entrancePlaque, radius: 2.6, minDot: 0.85 },
    observers: { pos: A.observers, radius: 2.8, minDot: 0.85 },
    station: { pos: A.station, radius: 9, minDot: 0.9, through: true },
    missing: { pos: A.missing, radius: 2.8, minDot: 0.82 },
    lookup: { pos: A.lookup, radius: 4.5, minDot: 0.82 },
    crazy: { pos: A.crazy, radius: 4.5, minDot: 0.82 },
    processing: { pos: A.processing, radius: 13, minDot: 0.82, through: true },
    wall: { pos: A.wall, radius: 13, minDot: 0.7, through: true },
    practice: { pos: A.practice, radius: 4.5, minDot: 0.75 },
    crosswalk: { pos: crossing, radius: 2.9, minDot: 0.8 },
  };
  for (const thing of THINGS) {
    const at = REACH[thing.id];
    if (!at || !at.pos) continue;
    items.add({
      id: `thing:${thing.id}`,
      ...at,
      pos: point(at.pos),
      label: thing.label,
      enabled: () => !leaving && (thing.when !== 'after' || walked || day > 1) && (!at.from || at.from()),
      use() {
        ctx.notice(thing.id);
        ctx.read({ kind: thing.kind, title: thing.title, lines: thing.lines, small: thing.small });
      },
    });
  }

  // Your own front door.
  items.add({
    id: 'home',
    pos: A.homeDoor,
    radius: 2.4,
    minDot: 0.75,
    label: CITY_HINTS.goInside,
    use() {
      leaving = true;
      homeTarget = 1;
      sound.creak?.();
      emit('home');
    },
  });

  // The Daily Walk: scan, and the door opens.
  items.add({
    id: 'scanner',
    pos: A.scanner,
    radius: 2.3,
    minDot: 0.72,
    label: CITY_HINTS.scanLabel,
    enabled: () => doorTarget === 0,
    use: scan,
  });
  items.add({
    id: 'entrance',
    pos: point(A.entranceDoor),
    radius: 3,
    minDot: 0.78,
    label: () => (doorTarget ? CITY_HINTS.doorOpen : CITY_HINTS.tryDoor),
    use() {
      if (doorTarget) enterWalk();
      else {
        sound.rattle?.();
        io.say(CITY_HINTS.scanFirst);
      }
    },
  });

  // The kiosk answers anything, out loud.
  items.add({
    id: 'kiosk',
    pos: point(A.kioskScreen),
    radius: 2.5,
    minDot: 0.75,
    bonus: 0.1, // whoever is waiting beside it
    enabled: () => controls.x < A.flyer.x, // from the front: a flyer hangs on its back
    label: CITY_HINTS.kiosk,
    use() {
      // The first time after somebody reported you, it has something to add.
      const also = ctx.reports() > 0 && !kioskTold ? REPORTED.kiosk.replace('{number}', CITIZEN.number) : '';
      if (!ctx.talkTo('kiosk', { place: talkPlace({ character: 'kiosk', walked }), also, about: aboutThem('kiosk') })) return;
      talkingTo = 'kiosk';
      if (also) kioskTold = true;
    },
  });
  let kioskTold = false;

  for (const spot of [
    ...east.spots, ...west.spots, ...toys.spots, ...doors.spots, ...lowDown.spots, ...traffic.spots, ...painters.spots,
    ...town.spots, ...phoneBoxes.spots, ...bikes.spots, ...animals.spots,
  ]) items.add(spot);
  // Nobody sits down on top of somebody.
  const taken = (at) => life.people.some((p) => p.sitting && p.person.group.visible && Math.hypot(p.x - at.x, p.z - at.z) < 0.7);
  for (const spot of toys.spots) if (spot.id.startsWith('bench')) spot.enabled = () => !taken(spot.pos);

  // Everybody can be spoken to, by what they are: nobody out here gives a name.
  const roleOf = (p) => (ROLES[p.role] || ROLES.adult).label;
  const nameOf = (p) => p.called || (KEEPERS.includes(p.character) && ALL_CHARACTERS[p.character]?.name) || roleOf(p);
  // Where a conversation is, as the character knows it: the people of the new districts have
  // places of their own (src/data/dialogue/city2.js) or none.
  function placeOf(character, mood = '', atSchool = false) {
    const c = ALL_CHARACTERS[character];
    if (!c || !KEPT.includes(character)) return talkPlace({ character, mood, atSchool, walked, day });
    return c.places && c.places[mood] ? mood : '';
  }
  for (const p of life.people) {
    items.add({
      id: `person:${p.key}`,
      pos: p.eye,
      radius: 2.7,
      minDot: 0.82,
      bonus: 0.06, // a person standing in front of a door is who you meant
      label: () => (p.label() ? CITY_HINTS.talkTo.replace('{who}', nameOf(p).toLowerCase()) : ''),
      enabled: () => p.person.group.visible,
      use() {
        life.talkStart(p.key);
        talkingTo = p.key;
        const place = placeOf(p.character, p.place, p.kind === 'yard');
        if (!ctx.talkTo(p.character, { place, about: aboutThem(p.key), name: nameOf(p) })) talkEnded({ act: '' });
      },
    });
  }

  // --- The odd jobs that happen out here (the districts have the others) ---
  const jobSpot = (id, pos, more = {}) =>
    items.add({ id: `city:${id}`, pos, radius: 2.6, minDot: 0.55, bonus: 0.12, label: () => io.jobAt?.(id) || '', use: () => io.doJob?.(id), ...more });
  jobSpot('job:queue', new THREE.Vector3(A.kioskStand.x - 0.3, 1.2, A.kioskStand.z + 1.5));
  const cartAt = new THREE.Vector3(0, -50, 0); // the painters' cart, while it is out
  jobSpot('job:tinsTo', cartAt);
  const marketRack = BIKE_RACKS.find((r) => r.id === 'market');
  jobSpot('job:bikes', new THREE.Vector3(marketRack.x, 0.9, marketRack.z), {
    radius: 5,
    minDot: -1,
    riding: true,
    through: true,
    label: () => (bikes.rideKind === 'city' && io.jobAt?.('job:bikes')) || '',
    use() {
      if (bikes.shelve('market')) io.doJob('job:bikes');
    },
  });
  things?.onFlag((name, value) => {
    if (name === 'job' && value === 'bikes') bikes.stray('market', STRAYS.filter((at) => mover.allowed(at.x, at.z)));
  });

  // --- Sitting on the pavement with a paper cup ---
  const begging = createBegging({ rng });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.034, 0.1, 12).translate(0, 0.05, 0), new THREE.MeshLambertMaterial({ color: '#f1efe8' }));
  cup.visible = false;
  scene.add(cup);
  const cupAt = new THREE.Vector3(0, -50, 0);
  items.add({
    id: 'cup',
    pos: cupAt,
    radius: 2,
    minDot: -1,
    bonus: -2, // whatever else there is comes first
    low: true, // once you are down there
    through: true,
    label: () => (io.bag?.has('paperCup') && !traffic.inRoad(controls.x, controls.z) ? BEGGING.label : ''),
    use: sitWithCup,
  });
  function sitWithCup() {
    seat.on = true;
    seat.eye = BEG_EYE;
    seat.x = controls.x;
    seat.z = controls.z;
    controls.canMove = false;
    controls.stop();
    const inSquare = controls.z < CITY.SQUARE.z0 + 6 && controls.z > CITY.SQUARE.z1 - 6 && Math.abs(controls.x) < 14;
    begging.start(minutes(), { place: inSquare ? 'square' : '', me: ctx.life?.role });
    cup.position.set(controls.x - Math.sin(controls.yaw) * 0.75, 0, controls.z - Math.cos(controls.yaw) * 0.75);
    cup.visible = true;
    io.say(BEGGING.sit);
  }
  const passers = [];
  function updateCup(dt) {
    passers.length = 0;
    for (const p of life.people) {
      if (p.hidden) continue;
      const dist = Math.hypot(p.x - controls.x, p.z - controls.z);
      if (dist < 9) passers.push({ person: p.key, role: p.role, dist, trust: (me ? me.trustOf(p.key) : 0) / 3, heard: !!minds && minds.has(p.key, 'begged') });
    }
    const e = begging.update(dt, { passers, minutes: minutes(), day });
    if (!e) return;
    if (e.line) io.say(e.line);
    if (e.credits) {
      io.earn?.(e.credits);
      sound.coins?.(e.credits);
    }
    if (e.item) io.bag?.add(e.item);
    if (e.person && e.fact) io.remember?.(e.person, e.fact);
    if (e.suspicion) ctx.suspect?.(e.suspicion, 'cup');
    if (e.kind === 'official') stand();
  }

  // --- What people who know each other say in passing ---
  // Whoever passes somebody they know tells them the news: what the player did this morning is
  // known three streets away by the evening. Close by, it can be heard.
  let gossipIn = 0;
  const told = new Map(); // pair -> the time they last spoke
  function gossip(dt) {
    gossipIn -= dt;
    if (!minds || gossipIn > 0) return;
    gossipIn = 0.8;
    const now = minutes();
    const out = life.people.filter((p) => !p.hidden);
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      for (let j = i + 1; j < out.length; j++) {
        const b = out[j];
        if (Math.abs(a.x - b.x) > 2.2 || Math.abs(a.z - b.z) > 2.2 || !minds.kindOf(a.key, b.key)) continue;
        const pair = `${a.key} ${b.key}`;
        if (now - (told.get(pair) ?? -1e9) < 45) continue;
        told.set(pair, now);
        chat(a, b, now);
      }
    }
  }
  function chat(a, b, now) {
    const news = minds.meet(a.key, b.key, { day, minutes: now });
    const near = Math.min(Math.hypot(a.x - controls.x, a.z - controls.z), Math.hypot(b.x - controls.x, b.z - controls.z));
    if (near > HEARD_FROM || ctx.talking() || captions.busy || ctx.busy()) return;
    if (news) {
      const teller = news.teller === a.key ? a : b;
      const { text } = overheard({ fact: news.fact, teller: teller.role, vague: news.vague, rng });
      if (text) captions.caption({ kind: 'dialogue', speaker: nameOf(teller), text });
      return;
    }
    if (rng() > 0.5) return;
    const { first, answer } = smallTalk({ rng });
    captions.caption({ kind: 'dialogue', speaker: nameOf(a), text: first });
    captions.caption({ kind: 'dialogue', speaker: nameOf(b), text: answer });
  }

  // Who this is, what they are out for, how well they know you, and what time it is.
  function aboutThem(key) {
    const who = life.about?.(key) || { person: key };
    const { x = controls.x, z = controls.z, ...rest } = who;
    const on = controls.riding ? 'bike' : controls.crouching ? 'crawl' : '';
    return { ...rest, at: nearPlace(x, z), on, ...(ctx.moment ? ctx.moment(who.person || key) : {}), ...(ctx.topics ? ctx.topics() : {}) };
  }

  // The conversation is over. `act` is how it ended: '' (you left it), 'leaves', 'reports',
  // or something they have agreed to do: 'follows', 'waits', 'goes' (`where`).
  function talkEnded({ act = '', where = '' } = {}) {
    const who = talkingTo;
    talkingTo = null;
    if (who && who !== 'kiosk') {
      const willing = act === 'follows' || act === 'waits' || act === 'goes';
      life.talkEnd(who, willing ? '' : act);
      if (willing) life.obey?.(who, act, { place: where });
    }
    if (act === 'reports') reported();
  }

  // --- The walk's door ---
  function scan() {
    if (minutes() >= HOURS.walkCloses) {
      sound.blip?.();
      hud.setBandLine(WALK_CLOSED, 4200);
      return;
    }
    doorTarget = 1;
    centre.setScannerLight('#35d07f');
    sound.blip?.();
    sound.doorSlide?.();
    hud.setBandLine(walked ? CITY_HINTS.extraWalk : SIGNS.scanned, 3200);
  }
  function enterWalk() {
    if (leaving) return;
    leaving = true;
    report = null;
    life.callOff();
    emit('walk');
  }

  // --- Being reported ------------------------------------------------------------------------------
  // The band, then the cameras, then everyone looking, then two people in grey coats who are in
  // no hurry. Nothing is hidden from the player, and there is time to walk away.
  function reported() {
    ctx.reported();
    if (!report) report = { t: 0, stage: 0 };
  }
  const REPORT_STEPS = [
    [1.2, () => {
      alert = 40;
      sound.notice?.();
      hud.bandWarn(report.band || REPORTED.band[0], 4200);
    }],
    [2.6, () => life.alarm(1)],
    [6.0, () => {
      sound.chime?.();
      hud.bandWarn(REPORTED.band[1], 5200);
    }],
    [9.0, () => life.alarm(2)],
  ];
  function updateReport(dt) {
    alert = Math.max(0, alert - dt);
    if (!report) return;
    report.t += dt;
    while (report.stage < REPORT_STEPS.length && report.t >= REPORT_STEPS[report.stage][0]) {
      REPORT_STEPS[report.stage][1]();
      report.stage += 1;
    }
  }
  // 16:00 and no walk yet: the same two, straight away, only to take you there.
  function fetch() {
    if (leaving || report || life.officials.state === 'coming' || walked) return;
    escorting = true;
    life.alarm(2);
  }
  life.on('coming', () => {
    alert = escorting ? 20 : 60;
    io.say(escorting ? ESCORT.coming : REPORTED.hint);
  });
  life.on('lost', () => {
    report = null;
    alert = 0;
    escorting = false;
    io.say(REPORTED.lost);
    emit('lost');
  });
  life.on('caught', () => {
    if (leaving) return;
    leaving = true;
    const how = escorting && !report ? 'escorted' : 'taken';
    report = null;
    alert = 0;
    escorting = false;
    controls.stop();
    emit(how);
  });

  // --- What people say to each other, when the player is close enough to hear ---
  life.on('say', ({ text, speaker } = {}) => {
    if (!text || ctx.talking() || captions.busy) return;
    captions.caption({ kind: speaker ? 'dialogue' : 'narration', speaker: speaker || '', text });
  });
  life.on('adultDoor', (open) => {
    adultOpen = clamp(Number(open) || 0, 0, 1);
  });

  // --- Each visit ------------------------------------------------------------------------------------
  let started = false;
  function start({ from = 'home', day: d = 1, walked: w = false, fresh = true } = {}) {
    started = true;
    day = d;
    walked = !!w;
    leaving = false;
    talkingTo = null;
    seat.on = false;
    carried = null;
    endCup();
    view.grade = GRADE;
    report = null; // whatever was said before you went indoors is over
    io.rob.reset(d);
    alert = 0;
    escorting = false;
    lookingUp = 0;
    doorTarget = 0;
    doorOpen = 0;
    centre.setDoorOpen('students', 0);
    centre.setScannerLight(null);
    const stripes = walked || day > 1 ? RED : '#f2f2ee';
    kit.setCrosswalkColor(stripes);
    painters.setColour(stripes);
    const now = minutes();
    const today = { day, minutes: now, memory: io.memory() };
    const informed = me ? me.informed : [];
    if (fresh) {
      kioskTold = false;
      lookUpSeen = false;
      seen.clear();
      // Whoever you told the kiosk about: the house stands empty, all of it.
      doors.reset({
        day,
        minutes: now,
        seed: Math.floor(rng() * 1e9),
        lived: life.lived,
        gone: informed.map((key) => life.doorOf(key)).filter((i) => i >= 0),
      });
      toys.reset(today);
      east.reset(today);
      west.reset(today);
      lowDown.reset(today);
      town.reset({ ...today, fresh: true });
      phoneBoxes.reset(today);
      bikes.reset(today);
      told.clear();
      if (day === 1) traffic.reset({ ...today, ticket: false });
      else traffic.reset(today);
      const gone = [...informed, ...doors.emptied().flatMap((i) => life.livingAt(i))];
      painters.start({ ...today, walked });
      life.start({ ...today, walked, gone });
      goneToday = gone;
    } else if (now - seenAt > 12) {
      town.reset({ ...today, fresh: false });
      painters.start({ ...today, walked });
      life.start({ ...today, walked, gone: goneToday }); // hours have gone by: other people are out now
    }
    seenAt = now;
    brothers.start({ day, walked, fresh: fresh || from === 'walk' });
    // Out of your own door: it swings shut behind you.
    homeOpen = from === 'home' ? 1 : 0;
    homeTarget = homeOpen;
    doors.openHome(homeOpen);
    const s = { walk: A.exitSpawn, school: A.schoolSpawn, work: A.workSpawn }[from] || A.spawn;
    controls.frozen = false;
    controls.canMove = true;
    controls.eye = 1.6;
    controls.minPitch = -1.3;
    controls.speed = 3.0;
    controls.setPose({ x: s.x, z: s.z, yaw: s.yaw ?? 0, pitch: 0 });
    steps.reset();
    hud.resetWalkUi();
    hud.setBandVisible(true);
    sound.setAmbience('outside');
    mood = '';
    lot = '';
    syncPlayer();
    updateSlow(0);
    settle();
  }
  // Out of the city, through whatever door: the bicycle stays, the colours are the city's own.
  function leave() {
    ambience.stop();
    if (bikes.riding) bikes.getOff();
    if (carried) io.alight();
    endCup();
    view.grade = null;
  }

  // The doors behind the player, the light and the crowd, as they are at this moment.
  function settle() {
    updateLight();
    crowd.sync(controls);
  }

  const player = { x: 0, z: 0, yaw: 0, pitch: 0, eyeY: 1.6, moving: false, speed: 0, crouched: false, riding: false, carried: false };
  function syncPlayer() {
    player.x = controls.x;
    player.z = controls.z;
    player.yaw = controls.yaw;
    player.pitch = controls.pitch;
    player.eyeY = view.camera.position.y;
    player.moving = controls.moving;
    player.speed = Math.hypot(controls.velocity.x, controls.velocity.z);
    player.crouched = view.camera.position.y < 1.1;
    player.riding = bikes.riding;
    player.carried = !!carried;
  }
  const hourNow = { minutes: 0, day: 1 };
  const watched = new THREE.Vector3();
  const ambience = createAmbience({ sound });
  const heard = { x: 0, z: 0, yaw: 0, minutes: 0, riding: false };

  function update(dt) {
    seenAt = minutes();
    hourNow.minutes = seenAt;
    hourNow.day = day;
    syncPlayer();

    captions.update(dt);
    steps.update();
    if (seat.on) updateSeat(dt);

    life.update(dt, player);
    painters.update(dt, player, hourNow.minutes);
    brothers.update(dt, player);
    crowd.sync(player);
    animals.update(dt, player, hourNow);
    cameras.update(dt, watched.set(player.x, controls.eye, player.z), alert > 0);
    doors.update(dt, player);
    toys.update(dt, player);
    east.update(dt, player);
    west.update(dt, player);
    lowDown.update(dt, player);
    traffic.update(dt, player, hourNow);
    if (!leaving) io.rob.update(dt, player);
    if (carried) updateCarried();
    town.update(dt, player, hourNow);
    phoneBoxes.update(dt, player, hourNow);
    bikes.update(dt, player, hourNow);
    if (begging.on) updateCup(dt);
    heard.x = player.x;
    heard.z = player.z;
    heard.yaw = player.yaw;
    heard.minutes = seenAt;
    heard.riding = player.riding;
    ambience.update(dt, heard);
    gossip(dt);
    updateReport(dt);
    sky.update(dt, view.camera);
    sunShadow.update(controls.x, controls.z);
    updateBlobs();

    doorOpen += (doorTarget - doorOpen) * Math.min(1, dt * 3.2);
    centre.setDoorOpen('students', smooth(clamp(doorOpen, 0, 1)));
    centre.setDoorOpen('adults', adultOpen);
    if (homeTarget && !leaving && Math.hypot(player.x, player.z - CITY.HOME_Z) > 2.2) {
      homeTarget = 0;
      sound.doorShut?.();
    }
    if (homeOpen !== homeTarget) {
      homeOpen = homeTarget > homeOpen ? Math.min(1, homeOpen + dt * 2.4) : Math.max(0, homeOpen - dt * 1.6);
      doors.openHome(smooth(homeOpen));
    }
    // Walking up to the open doorway is enough: no key needed.
    const E = CITY.PLAZA.z1;
    if (doorOpen > 0.8 && !leaving && player.z < E + 0.85 && Math.abs(player.x - CITY.STUDENTS_X) < 0.6) enterWalk();

    slow += dt;
    if (slow > 0.2) {
      updateSlow(slow);
      slow = 0;
    }
    if (controls.eye > 0.9 && view.camera.position.y < 1.0) cupAt.set(controls.x - Math.sin(controls.yaw) * 0.8, 0.3, controls.z - Math.cos(controls.yaw) * 0.8);
    else cupAt.set(0, -50, 0);
    items.update(!leaving && !ctx.busy() && !seat.on && !carried);
    if (carried) hud.setPrompt(ctx.busy() ? '' : carried.label() || '');
    else if (seat.on) hud.setPrompt(begging.on || cup.visible ? BEGGING.stopLabel : CITY_HINTS.stand);
  }

  // In something that moves: where its seat is now, turned as far as it has turned.
  function updateCarried() {
    const p = carried.pose();
    if (!p) return void io.alight();
    const turn = Math.atan2(Math.sin(p.yaw - carried.yaw), Math.cos(p.yaw - carried.yaw));
    carried.yaw = p.yaw;
    controls.setPose({ x: p.x, z: p.z, yaw: controls.yaw + turn });
    controls.eye = p.eye;
    syncPlayer();
  }
  // Sitting: any step stands you up again, where you were.
  function updateSeat(dt) {
    controls.eye += (seat.eye - controls.eye) * Math.min(1, dt * 6);
    const move = ['forward', 'back', 'left', 'right', 'jump'].some((a) => controls.held(a));
    if (move && controls.eye < seat.eye + 0.2) stand();
  }
  function endCup() {
    if (begging.on) begging.stop();
    cup.visible = false;
  }
  function stand() {
    if (cup.visible) io.say(BEGGING.stand);
    endCup();
    seat.on = false;
    controls.eye = 1.6;
    controls.canMove = true;
    controls.setPose({ x: seat.x, z: seat.z });
    hud.setPrompt('');
  }

  function nearest(list, into, y) {
    let best = Infinity;
    for (const v of list) {
      const d = (v.x - controls.x) ** 2 + (v.z - controls.z) ** 2;
      if (d < best) {
        best = d;
        into.set(v.x, y ?? v.y, v.z);
      }
    }
  }
  const CROSSINGS = [
    A.crosswalk1,
    A.crosswalk2,
    ...[-1, 1].flatMap((s) => [
      { x: s * 28.65, z: -27 },
      { x: s * 28.65, z: -73 },
      { x: s * 33, z: -31.2 },
      { x: s * 33, z: -68.8 },
    ]),
    ...townCrossings(),
  ];

  // Things that change slowly: where you are, what you can hear there, the light.
  function updateSlow(dt) {
    nearest(kit.lampSigns, lampSign);
    nearest(CROSSINGS, crossing, 0);
    for (const p of PLACES) {
      const a = p.area;
      if (p.quiet || seen.has(p.id) || controls.x < a.minX || controls.x > a.maxX || controls.z < a.minZ || controls.z > a.maxZ) continue;
      seen.add(p.id);
      ctx.placeSeen(p.id);
      hud.toast(p.name, 2600);
    }
    const here = lotAt(controls.x, controls.z);
    if (here !== lot) {
      lot = here;
      if (here) {
        ctx.beenTo?.(here);
        if (LOT_TOAST[here] && !seen.has(`lot:${here}`)) hud.toast(LOT_TOAST[here], 2600);
        seen.add(`lot:${here}`);
      }
    }
    const haze = HAZE[view.quality === 'low' ? 'low' : 'high'];
    scene.fog.near = haze[0];
    scene.fog.far = haze[1];
    sight.look(controls.x, controls.z, haze[1]);
    const cart = painters.cart;
    if (cart && cart.on && !cart.held) cartAt.set(cart.x, 0.8, cart.z);
    else cartAt.set(0, -50, 0);
    // LOOK UP, says the wall. There is a camera exactly there.
    if (!lookUpSeen && controls.pitch > 0.55 && Math.hypot(controls.x - A.lookup.x, controls.z - A.lookup.z) < 4.5) {
      lookUpSeen = true;
      alert = Math.max(alert, 8);
      hud.bandWarn(BAND_LINES.hesitation);
      io.say(STREET_LINES.lookedUp);
    }
    // Enough of you have noticed. In the square, somebody has to look up first.
    const S = CITY.SQUARE;
    const inSquare = controls.z < S.z0 && controls.z > S.z1 && Math.abs(controls.x) < 12;
    lookingUp = me && me.allies.length >= ALLIES_NEEDED && inSquare && controls.pitch > 0.6 && !leaving ? lookingUp + dt : 0;
    if (lookingUp > 1.2) {
      lookingUp = 0;
      io.ending('lookup');
    }
    updateSound();
    updateLight();
  }

  function updateSound() {
    const wind = clamp(east.wind(player) || 0, 0, 1);
    const l = west.layers(player);
    sound.setLayer?.('wind', wind);
    sound.setLayer?.('hum', clamp(l.hum || 0, 0, 1));
    sound.setLayer?.('station', clamp(l.station || 0, 0, 1));
    sound.setChant(ctx.talking() ? life.chant * 0.35 : life.chant);
    const hunted = life.officials.state === 'coming';
    const inSquare = controls.z < CITY.SQUARE.z0 + 3 && controls.z > CITY.SQUARE.z1 - 3 && Math.abs(controls.x) < 12;
    const next = hunted ? 'alarm' : wind > 0.4 ? 'edge' : l.station > 0.35 || l.hum > 0.5 ? 'station' : inSquare ? 'square' : 'street';
    if (next !== mood) {
      mood = next;
      sound.setMusic?.(next, { seconds: hunted ? 1.2 : 4 });
    }
  }

  // The light of the hour: a white morning, a warm afternoon, a long dusk, and then the lamps.
  const hour = (h) => h * 60;
  const LIGHTS = [
    [hour(0), '#1f2634', '#8fa3c8', '#23272f', 0.85, 0.16, -30, 55],
    [hour(5), '#1f2634', '#8fa3c8', '#23272f', 0.85, 0.16, -30, 55],
    [hour(6.5), '#d8cfca', '#ffe0bd', '#b7b0a8', 1.75, 0.8, -60, 26],
    [hour(8), '#dfe6ea', '#ffffff', '#c9c9c4', 2.2, 1.0, -30, 60],
    [hour(12), '#e3e9ea', '#ffffff', '#cdccc6', 2.25, 1.1, 0, 68],
    [hour(16), '#e9e2d2', '#ffe9c4', '#cfc5b4', 2.05, 1.15, 28, 44],
    [hour(18.4), '#e2bf98', '#ffb27c', '#a8988a', 1.6, 1.0, 46, 20],
    [hour(19.6), '#8c7d95', '#e2916f', '#6d6876', 1.2, 0.5, 58, 10],
    [hour(20.6), '#232a3a', '#8fa3c8', '#282d37', 0.9, 0.18, -30, 55],
    [hour(26), '#1f2634', '#8fa3c8', '#23272f', 0.85, 0.16, -30, 55],
  ].map(([at, sky, sunColour, ground, hemiLevel, level, x, y]) => ({
    at, sky: new THREE.Color(sky), sun: new THREE.Color(sunColour), ground: new THREE.Color(ground), hemi: hemiLevel, level, x, y,
  }));
  const WINDOW_LIGHT = new THREE.Color('#f0b865');
  const LAMP_DAY = new THREE.Color('#6a6860');
  const LAMP_NIGHT = new THREE.Color('#fff0cc');
  function updateLight() {
    const now = minutes();
    let i = 1;
    while (i < LIGHTS.length - 1 && LIGHTS[i].at < now) i += 1;
    const a = LIGHTS[i - 1];
    const b = LIGHTS[i];
    const k = smooth(clamp((now - a.at) / (b.at - a.at), 0, 1));
    scene.background.lerpColors(a.sky, b.sky, k);
    scene.fog.color.copy(scene.background);
    hemi.groundColor.lerpColors(a.ground, b.ground, k);
    hemi.intensity = a.hemi + (b.hemi - a.hemi) * k;
    sun.color.lerpColors(a.sun, b.sun, k);
    sun.intensity = a.level + (b.level - a.level) * k;
    sun.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 20);
    const dark = darkness(now);
    lampLight.set(dark);
    town.setNight(dark);
    sky.set({ horizon: scene.fog.color, sun: sun.position, sunColor: sun.color, night: dark, clouds: 0.45 });
    // With real shadows the sun does more of the work and the sky less.
    if (view.renderer?.shadowMap?.enabled) {
      hemi.intensity *= 0.8;
      sun.intensity *= 1.6;
    }
    kit.mats.lamp.emissive.lerpColors(LAMP_DAY, LAMP_NIGHT, dark);
    // Curtains lit from inside, until curfew.
    const home = clamp((now - HOURS.bedtime) / 60, 0, 1) * (1 - 0.85 * clamp((now - HOURS.curfew - 15) / 25, 0, 1));
    kit.mats.curtain.emissive.copy(WINDOW_LIGHT).multiplyScalar(home * 0.75);
  }

  // --- How it looks: stone and plaster instead of flat colours, a sky, shadows ---
  const dressing = dressKit(kit, { quality: view.quality || 'high' });
  view.onQuality?.((q) => dressing.setQuality(q));
  const sky = createSky({ far: 200 });
  const sunShadow = createSunShadow(view.renderer || { shadowMap: {} }, sun);
  const blobs = createBlobs({ max: 160 });
  scene.add(sky.mesh, blobs.mesh);
  const joined = weldParts(parts, { leave: MOVING_PARTS });
  for (const g of joined.groups) scene.add(g);
  holdStill([...parts.filter((p) => !MOVING_PARTS.includes(p.name)).map((p) => p.group), ...joined.groups]);
  scene.matrixAutoUpdate = false;
  sunShadow.enlist(scene);
  const sight = createSight([...parts.map((p) => p.group), ...joined.groups, ...town.groups]);
  function updateBlobs() {
    let n = 0;
    for (const p of life.people) {
      if (p.hidden || n >= 140 || Math.abs(p.x - controls.x) > 50 || Math.abs(p.z - controls.z) > 50) continue;
      blobs.set(n++, p.x, p.z, 0.38, 1);
    }
    if (brothers.here) for (const p of brothers.people) blobs.set(n++, p.x, p.z, 0.38, 1);
    blobs.commit(n);
  }

  return {
    name: 'city',
    scene,
    far: 200, // the haze has hidden everything by then
    start,
    // Ready to be seen before anybody goes there: everything drawn once, out of sight.
    async prepare(view) {
      if (started) return;
      updateLight();
      sunShadow.update(0, CITY.HOME_Z);
      sight.look(0, 0, 1e6);
      await view.warm(scene);
    },
    joined,
    update,
    leave,
    constrain,
    interact() {
      if (leaving) return false;
      if (carried) {
        carried.use();
        return true;
      }
      if (seat.on) {
        stand();
        return true;
      }
      return items.interact();
    },
    talk: () => false,
    talkEnded,
    on(name, fn) {
      listeners[name].add(fn);
      return () => listeners[name].delete(fn);
    },
    // For the map: the buildings, where you are, and what this player has seen of the city.
    map(known, { been = new Set(), phones = [], dueNow = '' } = {}) {
      syncPlayer();
      return {
        footprints: [...kit.blocks, ...(kit.rooms || [])],
        places: PLACES.map((p) => ({ id: p.id, name: p.map || p.name, x: p.x, z: p.z, seen: known.has(p.id), due: p.id === dueNow })),
        me: { x: player.x, z: player.z, yaw: player.yaw },
        been,
        phones: PHONES.map((p) => ({ id: p.id, x: p.x, z: p.z, found: phones.includes(p.id) })),
        bikes: bikes.bikes.filter((b) => b.state === 'loose').map((b) => ({ x: b.x, z: b.z })),
      };
    },
    life,
    brothers,
    crowd,
    cameras,
    doors,
    traffic,
    painters,
    animals,
    town,
    phoneBoxes,
    bikes,
    begging,
    sunShadow,
    io,
    kit,
    parts,
    items,
    get things() {
      return items.all;
    },
    mover,
    anchors: A,
    reported,
    fetch,
    // Whether the two who are coming only want to take you to your walk.
    get escorting() {
      return escorting;
    },
    minutes,
    get talkingTo() {
      return talkingTo;
    },
  };
}
