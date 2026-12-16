import * as THREE from 'three';
import { createMover, slipPast } from '../engine/collision.js';
import { createWayfinder } from '../engine/wayfinder.js';
import { createCityKit, createCameras } from './props/cityKit.js';
import { buildCentre, buildBlocks, CITY } from './props/city.js';
import { buildEast } from './props/eastSide.js';
import { buildWest } from './props/westSide.js';
import { createCityDoors } from './props/cityDoors.js';
import { buildToys } from './props/cityToys.js';
import { createCrowd } from './props/crowd.js';
import { cityRoutes } from './props/cityRoutes.js';
import { createCityLife } from './props/cityLife.js';
import { createInteractables, createStepper, clamp, smooth } from './sceneKit.js';
import { talkPlace } from '../game/talkPlace.js';
import { SCREEN_TEXT } from '../data/canon.js';
import { SIGNS } from '../data/uiText.js';
import { CITIZEN, BAND_LINES } from '../data/days.js';
import { THINGS, THING, PLACES, WORLD_SIGNS, CITY_HINTS, STREET_LINES, REPORTED, TAKEN } from '../data/world.js';

// The city: one open place, no order to anything. You come out of your front door and go
// where you like. The Daily Walk is at the far end of the street, whenever you want it.
//
//   start({ from: 'home' | 'walk', day, walked, fresh })
//   events: 'walk'   through the students' door: the hallway
//           'home'   in at your own front door
//           'taken'  the two people in grey coats have caught up with you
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
  const parts = [...built, toys.part];
  for (const p of parts) scene.add(p.group);
  if (toys.group) scene.add(toys.group);
  const A = { ...centre.anchors, ...blocks.anchors, ...east.anchors, ...west.anchors };

  const doors = createCityDoors(kit, { io, rng, extra: [{ id: 'wellness', pos: A.wellnessDoor }] });
  scene.add(doors.group);
  const cameras = createCameras(kit.lampHeads);
  scene.add(cameras.group);

  // --- Where the player may walk ---
  const walkable = parts.flatMap((p) => p.walkable);
  const colliders = parts.flatMap((p) => p.colliders);
  const mover = createMover({ walkable, colliders, radius: 0.3 });

  // --- The people ---
  const crowd = createCrowd({ max: 72 });
  scene.add(crowd.group);
  const life = createCityLife({
    crowd,
    routes: cityRoutes(),
    anchors: A,
    lampHeads: kit.lampHeads,
    clear: (ax, az, bx, bz) => !throughBuilding(ax, az, bx, bz, kit.blocks),
    way: createWayfinder({ open: mover.allowed }),
    io,
    rng,
    day: 1,
  });

  function constrain(x, z, px, pz) {
    const p = mover.constrain(x, z, px, pz);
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
  const listeners = { walk: new Set(), home: new Set(), taken: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  // Today's state.
  let day = 1;
  let walked = false;
  let t = 0; // seconds spent outside today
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
  let mood = '';
  let restedLine = 0; // seconds until you say how nice the Centre was
  const seen = new Set(); // places walked into today

  const point = (v) => (v && v.isVector3 ? v : new THREE.Vector3(v.x, v.y ?? 1.4, v.z));
  const lampSign = new THREE.Vector3(0, -50, 0); // the nearest lamppost's sign
  const crossing = new THREE.Vector3(0, -50, 0); // and the nearest crosswalk

  // How near, and how straight at it, the player must be for each thing to notice.
  const REACH = {
    lamppost: { pos: lampSign, radius: 2.3, minDot: 0.9 },
    plaque: { pos: A.statuePlaque, radius: 3, minDot: 0.82 },
    news: { pos: A.news, radius: 15, minDot: 0.95, through: true },
    vigilance: { pos: A.flyer, radius: 2.2, minDot: 0.85 },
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
      enabled: () => !leaving && (thing.when !== 'after' || walked || day > 1),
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
    label: CITY_HINTS.kiosk,
    use() {
      // The first time after somebody reported you, it has something to add.
      const also = ctx.reports() > 0 && !kioskTold ? REPORTED.kiosk.replace('{number}', CITIZEN.number) : '';
      if (!ctx.talkTo('kiosk', { place: talkPlace({ character: 'kiosk', walked }), also })) return;
      talkingTo = 'kiosk';
      if (also) kioskTold = true;
    },
  });
  let kioskTold = false;

  for (const spot of [...east.spots, ...west.spots, ...toys.spots, ...doors.spots]) items.add(spot);
  // Nobody sits down on top of somebody.
  const taken = (at) => life.people.some((p) => p.sitting && p.person.group.visible && Math.hypot(p.x - at.x, p.z - at.z) < 0.7);
  for (const spot of toys.spots) if (spot.id.startsWith('bench')) spot.enabled = () => !taken(spot.pos);

  // Everybody can be spoken to.
  for (const p of life.people) {
    items.add({
      id: `person:${p.key}`,
      pos: p.eye,
      radius: 2.7,
      minDot: 0.82,
      bonus: 0.06, // a person standing in front of a door is who you meant
      label: p.label,
      enabled: () => p.person.group.visible,
      use() {
        life.talkStart(p.key);
        talkingTo = p.key;
        const place = talkPlace({ character: p.character, mood: p.place, atSchool: p.kind === 'yard', walked, day });
        if (!ctx.talkTo(p.character, { place })) talkEnded({ act: '' });
      },
    });
  }

  // The conversation is over. `act` is how it ended: '', 'leaves' or 'reports'.
  function talkEnded({ act = '' } = {}) {
    const who = talkingTo;
    talkingTo = null;
    if (who && who !== 'kiosk') life.talkEnd(who, act);
    if (act === 'reports') reported();
  }

  // --- The walk's door ---
  function scan() {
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
  life.on('coming', () => {
    alert = 60;
    io.say(REPORTED.hint);
  });
  life.on('lost', () => {
    report = null;
    alert = 0;
    io.say(REPORTED.lost);
  });
  life.on('caught', () => {
    if (leaving) return;
    leaving = true;
    report = null;
    alert = 0;
    controls.stop();
    emit('taken');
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
  function start({ from = 'home', day: d = 1, walked: w = false, fresh = true, rested: r = false } = {}) {
    day = d;
    walked = !!w;
    leaving = false;
    talkingTo = null;
    seat.on = false;
    report = null; // whatever was said before you went indoors is over
    alert = 0;
    doorTarget = 0;
    doorOpen = 0;
    centre.setDoorOpen('students', 0);
    centre.setScannerLight(null);
    kit.setCrosswalkColor(walked || day > 1 ? RED : '#f2f2ee');
    if (fresh) {
      t = 0;
      kioskTold = false;
      lookUpSeen = false;
      restedLine = r ? 3 : 0;
      seen.clear();
      const seed = Math.floor(rng() * 1e9);
      life.start({ day, walked });
      doors.reset({ day, seed });
      toys.reset({ day });
      east.reset({ day });
      west.reset({ day });
    }
    // Out of your own door: it swings shut behind you.
    homeOpen = from === 'home' ? 1 : 0;
    homeTarget = homeOpen;
    doors.openHome(homeOpen);
    const s = from === 'walk' ? A.exitSpawn : A.spawn;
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
  const watched = new THREE.Vector3();

  function update(dt) {
    t += dt;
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
    crowd.sync(player);
    cameras.update(dt, watched.set(player.x, controls.eye, player.z), alert > 0);
    doors.update(dt, player);
    toys.update(dt, player);
    east.update(dt, player);
    west.update(dt, player);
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
    // After a night at the Centre, the only thing you can think of to say.
    if (restedLine > 0 && (restedLine -= dt) <= 0) io.say(TAKEN.back, CITY_HINTS.you);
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
    updateSound();
    updateLight();
    void dt;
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

  // The day goes by slowly: a white morning, a warm afternoon, and after ten minutes or so an
  // evening that nobody has to go home for.
  const MORNING = { sky: new THREE.Color('#dfe6ea'), sun: new THREE.Color('#ffffff'), ground: new THREE.Color('#c9c9c4'), hemi: 2.2, level: 1.0 };
  const AFTERNOON = { sky: new THREE.Color('#e9e2d2'), sun: new THREE.Color('#ffe9c4'), ground: new THREE.Color('#cfc5b4'), hemi: 2.05, level: 1.15 };
  const EVENING = { sky: new THREE.Color('#b9a9b4'), sun: new THREE.Color('#ffb98a'), ground: new THREE.Color('#8f8794'), hemi: 1.45, level: 0.75 };
  function updateLight() {
    const p = clamp((t + (walked ? 150 : 0)) / 600, 0, 1) * 2; // 0 morning, 1 afternoon, 2 evening
    const a = p < 1 ? MORNING : AFTERNOON;
    const b = p < 1 ? AFTERNOON : EVENING;
    const k = p < 1 ? p : p - 1;
    scene.background.lerpColors(a.sky, b.sky, k);
    scene.fog.color.copy(scene.background);
    hemi.groundColor.lerpColors(a.ground, b.ground, k);
    hemi.intensity = a.hemi + (b.hemi - a.hemi) * k;
    sun.color.lerpColors(a.sun, b.sun, k);
    sun.intensity = a.level + (b.level - a.level) * k;
    sun.position.set(-30 + 70 * (p / 2), 60 - 35 * (p / 2), 20);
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
        places: PLACES.filter((p) => p.id === 'home' || p.id === 'walk' || known.has(p.id)).map(({ name, x, z }) => ({ name, x, z, known: true })),
        player,
      };
    },
    life,
    crowd,
    cameras,
    doors,
    kit,
    parts,
    items,
    mover,
    anchors: A,
    reported,
    get talkingTo() {
      return talkingTo;
    },
  };
}
