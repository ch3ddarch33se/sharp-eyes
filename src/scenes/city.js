import * as THREE from 'three';
import { createMover, slipPast } from '../engine/collision.js';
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
import { createCrowd } from './props/crowd.js';
import { cityRoutes } from './props/cityRoutes.js';
import { createCityLife } from './props/cityLife.js';
import { createInteractables, createStepper, clamp, smooth } from './sceneKit.js';
import { talkPlace } from '../game/talkPlace.js';
import { HOURS, darkness } from '../game/week.js';
import { ALLIES_NEEDED } from '../game/life.js';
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
// The place itself is in src/scenes/props/ (city, eastSide, westSide, cityDoors, cityToys),
// the people in cityLife, and every word in src/data/. This file joins them to the player.

const SKY = '#dfe6ea';
const RED = '#b0563f'; // the crosswalks, once the trial is approved
const PERSON_ROOM = 0.6; // metres between the player's middle and anybody else's
const SEAT_EYE = 1.12;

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

export function createCity(ctx) {
  const { view, controls, hud, captions, sound } = ctx;
  const rng = ctx.rng || Math.random;
  const me = ctx.life || null; // the player's day, clock and money (src/game/life.js)
  const minutes = () => (me ? me.minutes : 8 * 60);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 60, 190); // haze over the far blocks, never near anyone
  const hemi = new THREE.HemisphereLight('#ffffff', '#c9c9c4', 2.2);
  const sun = new THREE.DirectionalLight('#ffffff', 1.0);
  sun.position.set(-30, 60, 20);
  scene.add(hemi, sun);

  // --- What things in the city may do to the player ---
  const seat = { on: false, x: 0, z: 0 };
  const io = {
    say(text, speaker = '') {
      if (text) captions.caption({ kind: speaker ? 'dialogue' : 'hint', speaker, text }, { urgent: true });
    },
    read: (item) => ctx.read(item),
    talk: (character, { place = '' } = {}) => ctx.talkTo(character, { place: talkPlace({ character, mood: place, walked, day }) }),
    sit({ x, z, yaw }) {
      seat.on = true;
      seat.x = controls.x;
      seat.z = controls.z;
      controls.setPose({ x, z, yaw, pitch: 0 });
      controls.canMove = false;
      controls.stop();
    },
    sound,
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
    memory: () => ctx.memory?.() || [],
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
  const parts = [...built, toys.part, lowDown.part];
  // The cars and the bus. (The people are made further down; nobody asks for them before that.)
  const traffic = createTraffic(kit, { io, rng, people: () => life.people, parts });
  for (const p of parts) scene.add(p.group);
  scene.add(traffic.group);
  if (toys.group) scene.add(toys.group);
  const A = { ...centre.anchors, ...blocks.anchors, ...east.anchors, ...west.anchors };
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

  // --- The people ---
  const crowd = createCrowd({ max: 96 });
  scene.add(crowd.group);
  let painters = null; // the two who paint the crossings; made below, once there is a crowd
  const life = createCityLife({
    crowd,
    routes: cityRoutes(),
    anchors: A,
    lampHeads: kit.lampHeads,
    clear: (ax, az, bx, bz) => !throughBuilding(ax, az, bx, bz, kit.blocks),
    // How deep inside a car, the bus or a parked van, or the painters' cart and cones.
    solid: (x, z) => Math.max(traffic.inside(x, z), painters ? painters.solidAt(x, z) : 0),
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

  function constrain(x, z, px, pz) {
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
    return round ? mover.constrain(round.x, round.z, px, pz) : p;
  }
  // Everybody who can be bumped into.
  const nearby = [];
  function shown() {
    nearby.length = 0;
    for (const q of life.people) {
      if (q.person.group.visible && Math.abs(q.x - controls.x) < 2 && Math.abs(q.z - controls.z) < 2) nearby.push(q);
    }
    return nearby;
  }

  // --- Things to use -----------------------------------------------------------------------------
  const eyeAt = view.camera.position;
  const items = createInteractables({
    view,
    hud,
    clear: (it) => it.through || !throughBuilding(eyeAt.x, eyeAt.z, it.pos.x, it.pos.z, kit.blocks),
  });
  const steps = createStepper(controls, () => sound.footstep());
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

  for (const spot of [...east.spots, ...west.spots, ...toys.spots, ...doors.spots, ...lowDown.spots, ...traffic.spots, ...painters.spots]) items.add(spot);
  // Nobody sits down on top of somebody.
  const taken = (at) => life.people.some((p) => p.sitting && p.person.group.visible && Math.hypot(p.x - at.x, p.z - at.z) < 0.7);
  for (const spot of toys.spots) if (spot.id.startsWith('bench')) spot.enabled = () => !taken(spot.pos);

  // Everybody can be spoken to, by what they are: nobody out here gives a name.
  const roleOf = (p) => (ROLES[p.role] || ROLES.adult).label;
  for (const p of life.people) {
    items.add({
      id: `person:${p.key}`,
      pos: p.eye,
      radius: 2.7,
      minDot: 0.82,
      bonus: 0.06, // a person standing in front of a door is who you meant
      label: () => (p.label() ? CITY_HINTS.talkTo.replace('{who}', roleOf(p).toLowerCase()) : ''),
      enabled: () => p.person.group.visible,
      use() {
        life.talkStart(p.key);
        talkingTo = p.key;
        const place = talkPlace({ character: p.character, mood: p.place, atSchool: p.kind === 'yard', walked, day });
        if (!ctx.talkTo(p.character, { place, about: aboutThem(p.key), name: roleOf(p) })) talkEnded({ act: '' });
      },
    });
  }

  // Who this is, what they are out for, how well they know you, and what time it is.
  function aboutThem(key) {
    const who = life.about?.(key) || { person: key };
    return { ...who, ...(ctx.moment ? ctx.moment(who.person || key) : {}) };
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
      hud.bandWarn(REPORTED.band[0], 4200);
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
  function start({ from = 'home', day: d = 1, walked: w = false, fresh = true } = {}) {
    day = d;
    walked = !!w;
    leaving = false;
    talkingTo = null;
    seat.on = false;
    report = null; // whatever was said before you went indoors is over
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
      if (day === 1) traffic.reset({ ...today, ticket: false });
      else traffic.reset(today);
      const gone = [...informed, ...doors.emptied().flatMap((i) => life.livingAt(i))];
      painters.start({ ...today, walked });
      life.start({ ...today, walked, gone });
      goneToday = gone;
    } else if (now - seenAt > 12) {
      painters.start({ ...today, walked });
      life.start({ ...today, walked, gone: goneToday }); // hours have gone by: other people are out now
    }
    seenAt = now;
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
    updateSlow(0);
    settle();
  }

  // The doors behind the player, the light and the crowd, as they are at this moment.
  function settle() {
    updateLight();
    crowd.sync(controls);
  }

  const player = { x: 0, z: 0, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  const hourNow = { minutes: 0 };
  const watched = new THREE.Vector3();

  function update(dt) {
    seenAt = minutes();
    hourNow.minutes = seenAt;
    player.x = controls.x;
    player.z = controls.z;
    player.yaw = controls.yaw;
    player.eyeY = controls.eye;
    player.moving = controls.moving;
    player.speed = Math.hypot(controls.velocity.x, controls.velocity.z);

    captions.update(dt);
    steps.update();
    if (seat.on) updateSeat(dt);

    life.update(dt, player);
    painters.update(dt, player, hourNow.minutes);
    crowd.sync(player);
    cameras.update(dt, watched.set(player.x, controls.eye, player.z), alert > 0);
    doors.update(dt, player);
    toys.update(dt, player);
    east.update(dt, player);
    west.update(dt, player);
    lowDown.update(dt, player);
    traffic.update(dt, player, hourNow);
    updateReport(dt);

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
    items.update(!leaving && !ctx.busy() && !seat.on);
    if (seat.on) hud.setPrompt(CITY_HINTS.stand);
  }

  // Sitting: any step stands you up again, where you were.
  function updateSeat(dt) {
    controls.eye += (SEAT_EYE - controls.eye) * Math.min(1, dt * 6);
    const move = ['forward', 'back', 'left', 'right', 'jump'].some((a) => controls.held(a));
    if (move && controls.eye < SEAT_EYE + 0.2) stand();
  }
  function stand() {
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
    kit.mats.lamp.emissive.lerpColors(LAMP_DAY, LAMP_NIGHT, dark);
    // Curtains lit from inside, until curfew.
    const home = clamp((now - HOURS.bedtime) / 60, 0, 1) * (1 - 0.85 * clamp((now - HOURS.curfew - 15) / 25, 0, 1));
    kit.mats.curtain.emissive.copy(WINDOW_LIGHT).multiplyScalar(home * 0.75);
  }

  return {
    name: 'city',
    scene,
    far: 200, // the haze has hidden everything by 190
    start,
    update,
    constrain,
    interact() {
      if (leaving) return false;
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
    // For the map: the streets, the buildings, and the places this player has been to.
    map(known) {
      return {
        walkable,
        blocks: kit.blocks,
        // Where you are expected today is on the map from the start; the rest once you have been there.
        places: PLACES.filter((p) => p.due || known.has(p.id)).map((p) => ({ name: p.map || p.name, x: p.x, z: p.z, known: true })),
        player,
      };
    },
    life,
    crowd,
    cameras,
    doors,
    traffic,
    painters,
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
