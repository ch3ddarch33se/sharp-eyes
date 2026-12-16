import * as THREE from 'three';
import { makePerson, PEOPLE } from './people.js';

// The people who are ever inside (or at) the flat: Mom in the kitchen, and whoever knocks.
// Pure scenery and movement; what they say lives in src/data/home.js and home.js says it.

const TURN = 2.4; // radians a second Mom turns her body toward where she wants to face
const STEP_SPEED = 0.7; // metres a second when she crosses the kitchen
const R = 0.24; // how much floor she takes up, for the player's collisions

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Mom: a plain warm adult, never named. She stays at the sink or by the table, now and then
// crosses between them, and turns to look at you when you are in the kitchen.
//   spots    { sink: {x,z,yaw}, table: {x,z,yaw} }
//   rng      for when she moves; deterministic in tests
export function createMom({ spots, rng = Math.random } = {}) {
  const person = makePerson({
    height: 1.66,
    coat: '#8c7465', // a cardigan, the only warm colour in the flat
    pants: '#4a4b47',
    skin: '#b59481',
    hair: '#4a3f36',
    hairStyle: 'bun',
    shoes: '#38352f',
    band: true,
    castShadow: false,
  });
  const group = person.group;
  group.name = 'home-mom';
  group.rotation.order = 'YXZ';
  // Her share of the floor, read live by the player's collisions; far away while she is out.
  const collider = { minX: 99, maxX: 99, minZ: 99, maxZ: 99 };
  const head = new THREE.Vector3(); // where to look to talk to her

  let here = false;
  let spot = 'sink';
  let from = null; // walking: { x, z } where she set off
  let walkT = 0;
  let walkLen = 0;
  let wait = 6; // seconds until she thinks about moving
  let t = 0;
  let yaw = 0;

  function place(name) {
    spot = spots[name] ? name : 'sink';
    const s = spots[spot];
    from = null;
    group.position.set(s.x, 0, s.z);
    yaw = s.yaw;
    group.rotation.y = yaw;
    person.setWalk(0, 0);
    fit();
  }
  function fit() {
    const p = group.position;
    collider.minX = here ? p.x - R : 99;
    collider.maxX = here ? p.x + R : 99;
    collider.minZ = here ? p.z - R : 99;
    collider.maxZ = here ? p.z + R : 99;
    head.set(p.x, here ? person.height * 0.88 : -50, p.z);
  }
  function setHere(on, at = 'sink') {
    here = !!on;
    group.visible = here;
    wait = 5 + rng() * 6;
    place(at);
  }

  // Turn the body (and a little more, the head) toward an angle.
  function face(target, dt, headToo) {
    const d = wrap(target - yaw);
    const stepA = Math.min(Math.abs(d), TURN * dt);
    yaw = wrap(yaw + Math.sign(d) * stepA);
    group.rotation.y = yaw;
    person.setHeadYaw(headToo ? Math.max(-0.6, Math.min(0.6, wrap(target - yaw))) : 0);
  }

  // `player` is { x, z, eye }; `talking` turns her to you whatever else she was doing.
  function update(dt, player, talking) {
    if (!here) return;
    t += dt;
    const p = group.position;
    if (from) {
      // Crossing the kitchen, in a straight line (nothing stands between her two places).
      const s = spots[spot];
      walkT = Math.min(walkLen, walkT + dt * STEP_SPEED);
      const k = walkLen > 0 ? walkT / walkLen : 1;
      p.x = from.x + (s.x - from.x) * k;
      p.z = from.z + (s.z - from.z) * k;
      face(Math.atan2(-(s.x - from.x), -(s.z - from.z)), dt, false);
      person.setWalk(t * 7, 1);
      if (walkT >= walkLen) {
        from = null;
        person.setWalk(0, 0);
        wait = 8 + rng() * 10;
      }
      fit();
      return;
    }
    const dx = player.x - p.x;
    const dz = player.z - p.z;
    const near = dx * dx + dz * dz < 20 && player.x < 0; // in the kitchen with her
    if (talking || near) face(Math.atan2(-dx, -dz), dt, true);
    else face(spots[spot].yaw, dt * 0.5, false);
    // Breathing, a weight shift: a few centimetres, never still.
    person.setHeadPitch(near ? Math.atan2(1.45 - (player.eye || 1.6), Math.hypot(dx, dz) + 0.01) * 0.6 : 0.15);
    group.rotation.z = Math.sin(t * 0.9) * 0.012;
    // At the sink her hands are busy.
    if (spot === 'sink' && !near && !talking) {
      person.setArmRaise('L', 0.6 + Math.sin(t * 2.1) * 0.08, 0.1);
      person.setArmRaise('R', 0.6 + Math.sin(t * 2.1 + 1.3) * 0.08, 0.1);
    } else {
      person.clearArm('L');
      person.clearArm('R');
    }
    wait -= dt;
    // She only moves when you are not right in her way, and never in the middle of a talk.
    if (wait <= 0 && !talking) {
      const to = spot === 'sink' ? 'table' : 'sink';
      const s = spots[to];
      const pdx = player.x - (p.x + s.x) / 2;
      const pdz = player.z - (p.z + s.z) / 2;
      if (pdx * pdx + pdz * pdz > 1.2) {
        from = { x: p.x, z: p.z };
        walkLen = Math.hypot(s.x - p.x, s.z - p.z);
        walkT = 0;
        spot = to;
        person.clearArm('L');
        person.clearArm('R');
      } else wait = 3;
    }
    fit();
  }

  return {
    group,
    person,
    collider,
    head,
    setHere,
    place,
    update,
    get here() {
      return here;
    },
    get spot() {
      return spot;
    },
    get walking() {
      return !!from;
    },
  };
}

// Whoever knocks. People are made the first time they are needed and then kept.
//   'neighbour'  a smiling neighbour       'observer'  a Civic Observer with a clipboard
//   'colleague'  the one they bring along  'grey1', 'grey2'  the two officials in grey coats
const LOOKS = {
  neighbour: () => ({ ...PEOPLE.adult(4), coat: '#77746c', castShadow: false }),
  observer: () => ({ ...PEOPLE.adult(9), coat: '#5d6670', longCoat: true, castShadow: false }),
  colleague: () => ({ ...PEOPLE.adult(13), coat: '#555b63', castShadow: false }),
  grey1: () => ({ ...PEOPLE.greyCoat, castShadow: false }),
  grey2: () => ({ ...PEOPLE.greyCoat, height: 1.84, hair: '#3a332e', castShadow: false }),
};
// Who stands on the step for each visitor, left to right as seen from inside.
export const AT_THE_DOOR = {
  neighbour: ['neighbour'],
  observer: ['observer'],
  neighbourPair: ['neighbour', 'colleague'],
  observerPair: ['observer', 'colleague'],
  officials: ['grey1', 'grey2'],
};

export function createVisitors({ step }) {
  const group = new THREE.Group();
  group.name = 'home-visitors';
  const made = {};
  let shown = [];
  let aside = -1; // seconds into stepping out of the doorway, or -1
  let t = 0;

  function get(key) {
    if (made[key]) return made[key];
    const p = makePerson(LOOKS[key]());
    p.group.rotation.y = Math.PI; // facing into the flat
    if (key === 'observer') {
      // The clipboard, held in front.
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.015), new THREE.MeshLambertMaterial({ color: '#e8e4d8' }));
      board.position.set(0, -p.height * 0.31, -0.06);
      board.rotation.x = -0.9;
      p.armR.add(board);
      p.setArmRaise('R', 0.9, 0.05);
    }
    p.group.visible = false;
    group.add(p.group);
    made[key] = p;
    return p;
  }

  // Put somebody on the step. `who` is a key of AT_THE_DOOR.
  function show(who) {
    hide();
    shown = (AT_THE_DOOR[who] || AT_THE_DOOR.neighbour).map(get);
    const n = shown.length;
    shown.forEach((p, i) => {
      p.group.visible = true;
      p.group.position.set(step.x + (n > 1 ? (i - (n - 1) / 2) * 0.62 : 0), 0, step.z - (n > 1 ? 0.1 : 0));
      p.setHeadYaw(0);
    });
    aside = -1;
  }
  function hide() {
    for (const p of shown) p.group.visible = false;
    shown = [];
    aside = -1;
  }
  // They step aside, out of the doorway, to let you past.
  function stepAside() {
    if (shown.length) aside = 0;
  }
  function update(dt, player) {
    if (!shown.length) return;
    t += dt;
    for (let i = 0; i < shown.length; i++) {
      const p = shown[i];
      p.group.rotation.z = Math.sin(t * 1.1 + i) * 0.01;
      const dx = player.x - p.group.position.x;
      const dz = player.z - p.group.position.z;
      p.setHeadYaw(wrap(Math.atan2(-dx, -dz) - Math.PI));
    }
    if (aside < 0) return;
    aside += dt;
    const k = Math.min(1, aside / 1.1);
    const n = shown.length;
    shown.forEach((p, i) => {
      const side = n > 1 ? (i === 0 ? -1 : 1) : 1;
      const base = step.x + (n > 1 ? (i - (n - 1) / 2) * 0.62 : 0);
      p.group.position.x = base + side * 1.0 * k;
      p.setWalk(aside * 7, k < 1 ? 1 : 0);
    });
    if (k >= 1) hide();
  }

  return {
    group,
    show,
    hide,
    stepAside,
    update,
    get shown() {
      return shown.length;
    },
    get people() {
      return shown;
    },
  };
}
