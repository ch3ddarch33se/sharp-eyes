import { createVehicles, vehicleSize } from '../props/vehicles.js';
import { PLATES, TRAFFIC_LABELS, HANDLE_PARKED } from '../../data/traffic.js';
import * as THREE from 'three';

// Where the cars are while everybody is at work: standing in the car parks. Each has its own
// time to arrive and to leave, the same every working day, and comes or goes only while the
// player cannot see it. `blocked(ax, az, bx, bz)`: whether a building is in between.

const AWAY = 1e6; // where a wall goes that is not there now
const KINDS = ['small', 'estate', 'saloon', 'small', 'estate', 'pickup', 'small', 'saloon', 'van'];
const PAINT = ['#e4dcc0', '#a9c0cc', '#b5c4a5', '#a3a7a8', '#8a7058', '#c9b48e', '#9fa9a3', '#d8d4c8', '#7d8a6a'];
// How many of its bays are taken on a working day, and how many always.
const USE = { staffCarPark: [0.87, 0.07], schoolSide: [0.77, 0], stationYard: [0.6, 0.2], hospital: [0.34, 0.17] };
const ARRIVE = [430, 520]; // minutes after midnight: before work,
const LEAVE = [1002, 1085]; // and after it
const FAR = 190; // nobody sees this far
const CLOSE = 16; // and this near, one would be heard

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

export function createCarParks(kit, { bays = [], blocked = null, io = null } = {}) {
  const P = kit.part('carParks');
  const cars = [];
  const lots = [];
  for (const id of new Set(bays.map((b) => b.district))) {
    const mine = bays.filter((b) => b.district === id);
    const [work, always] = USE[id] || [0.5, 0.1];
    const order = mine.map((_, i) => i).sort((a, b) => hash(a + cars.length) - hash(b + cars.length));
    const list = [];
    order.slice(0, Math.round(mine.length * work)).forEach((i, k) => {
      const b = mine[i];
      const n = cars.length;
      const type = KINDS[n % KINDS.length];
      const size = vehicleSize(type);
      const along = Math.abs(Math.sin(b.yaw)) > 0.5;
      const hx = (along ? size.L : size.W) / 2;
      const hz = (along ? size.W : size.L) / 2;
      P.solid(b.x - hx, b.x + hx, b.z - hz, b.z + hz);
      const wall = P.colliders[P.colliders.length - 1];
      const car = {
        x: b.x, z: b.z, yaw: b.yaw + (n % 4 === 1 ? Math.PI : 0), type, wall, box: { ...wall }, local: list.length,
        stays: k < Math.round(mine.length * always), from: ARRIVE[0] + hash(n + 3) * (ARRIVE[1] - ARRIVE[0]), to: LEAVE[0] + hash(n + 9) * (LEAVE[1] - LEAVE[0]), here: true,
      };
      cars.push(car);
      list.push({ id: `${id}${k}`, type, colour: PAINT[(n * 4 + 1) % PAINT.length], plate: PLATES[(n * 5 + 2) % PLATES.length], driver: false, parked: true });
      car.lot = lots.length;
    });
    const V = createVehicles(kit, list);
    V.group.name = `carPark:${id}`;
    lots.push({ id, V, dirty: true });
  }
  P.finish();

  const state = { x: 0, z: 0, yaw: 0, steer: 0, roll: 0, brake: 0, indicate: 0, night: false, door: 0, window: 0, shown: true, driver: false };
  function show(car, here) {
    car.here = here;
    Object.assign(car.wall, here ? car.box : { minX: AWAY, maxX: AWAY, minZ: AWAY, maxZ: AWAY });
    state.x = car.x;
    state.z = car.z;
    state.yaw = car.yaw;
    state.shown = here;
    lots[car.lot].V.set(car.local, state);
    lots[car.lot].dirty = true;
  }
  const commit = () => {
    for (const l of lots) if (l.dirty) {
      l.V.commit(0);
      l.dirty = false;
    }
  };
  const wanted = (car, minutes, day) => car.stays || ((day - 1) % 7 < 5 && minutes > car.from && minutes < car.to);
  function unseen(car, p) {
    const dx = car.x - p.x;
    const dz = car.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > FAR) return true;
    if (d < CLOSE) return false;
    if (-Math.sin(p.yaw || 0) * dx - Math.cos(p.yaw || 0) * dz < -0.2 * d) return true; // behind their back
    return !!blocked && blocked(p.x, p.z, car.x, car.z);
  }

  let next = 0;
  let wait = 0;
  for (const c of cars) show(c, true); // the drawing knows how big each car park is
  commit();

  // Every one of them can be tried, and broken into (src/game/robbery.js).
  const spots = [];
  const rob = io?.rob;
  if (rob) cars.forEach((car, i) => {
    const id = `bay${i}`;
    const at = new THREE.Vector3(car.x, 0.95, car.z);
    const locked = () => {
      io.sound?.rattle?.();
      io.say?.(HANDLE_PARKED[(i * 5 + 1) % HANDLE_PARKED.length]);
    };
    spots.push({ id: `car:${id}`, pos: at, radius: 2.9, minDot: 0.72, label: () => rob.label(id, TRAFFIC_LABELS.handle), use: () => rob.use(id, at, locked, { reach: 3.4 }), enabled: () => car.here });
  });

  return {
    part: P,
    spots,
    groups: lots.map((l) => l.V.group),
    cars,
    // A few cars a second are looked at: nobody is in a hurry.
    update(dt, player, now) {
      wait += dt;
      if (wait < 0.1 || !cars.length || !player) return;
      wait = 0;
      for (let i = 0; i < 4; i++) {
        const c = cars[next++ % cars.length];
        const here = wanted(c, now.minutes, now.day);
        if (here !== c.here && unseen(c, player)) show(c, here);
      }
      commit();
    },
    reset({ minutes = 480, day = 1 } = {}) {
      for (const c of cars) show(c, wanted(c, minutes, day));
      commit();
    },
  };
}
