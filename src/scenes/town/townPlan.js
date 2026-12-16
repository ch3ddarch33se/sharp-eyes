// The plan of the bigger city: numbers only. The middle (home, the square, the entrance, the
// school, the old station, Processing, the gap in the wall) is in ../props/cityPlan.js and stays
// where it always was; this is everything that has grown around it.
// Metres. North is -Z, +X is east.
//
//   x:   -109          -33     0     33           95   112
//   z:
//  -205  ======================== the wall =====|
//        works yard      Dept of Works          |
//  -159  +-- upper road --+----------------+    |
//        | New Rows       | old hospital   | blank
//        |                |                | stones
//  -109  +-- back road ---+----------------+    |
//        | staff   Proc-  | entrance       |    |
//        | car park essing| THE WALK       |    |
//   -73  |     ===========+==== north road +=== THE GAP
//        |                | square         |    |______________
//   -27  |     STATION ===+==== south road +=== SCHOOL  | terminus
//        | station yard   | home           | car park   |  GATE ==|
//    19  +-- middle road -+----------------+------------+         |
//        | Old Quarter    | market         | allotments |         |
//    59  +-- lower road --+----------------+------------+         |
//        ~~~~~~~~~~~~~~~~~~~ the canal ~~~~~~~~~~~~~~~~~~~~~~~~~~~~
//    84         | the low bank: old houses, a fair, a market |
//   146         ======= the old railway on its arches ========

export const HALF = 3; // half of every road: two lanes of three metres
export const PAVE = 2.5; // the pavement on both sides of every road
export const EDGE_OF = HALF + PAVE; // from the middle of a road to the house fronts

// Every road, old and new. `axis` is the way it runs, `c` its middle line, `a` and `b` its ends
// (the middle of the junction there, or where it stops). `old`: built in ../props/city.js.
export const ROADS = [
  { id: 'lower', axis: 'x', c: 59, a: -109, b: 95 },
  { id: 'middle', axis: 'x', c: 19, a: -109, b: 95 },
  { id: 'south', axis: 'x', c: -27, a: -44, b: 44, old: true },
  { id: 'north', axis: 'x', c: -73, a: -46, b: 55, old: true },
  { id: 'back', axis: 'x', c: -109, a: -109, b: 33 },
  { id: 'upper', axis: 'x', c: -159, a: -109, b: 33 },
  { id: 'farWest', axis: 'z', c: -109, a: 59, b: -159 },
  { id: 'west', axis: 'z', c: -33, a: 59, b: -159 },
  { id: 'east', axis: 'z', c: 33, a: 59, b: -159 },
  { id: 'farEast', axis: 'z', c: 95, a: 59, b: -34 },
  { id: 'gate', axis: 'x', c: -23, a: 95, b: 111 },
];
// The stretches of the two avenues that are there already, between the south and the north road.
export const OLD_AVENUE = { z0: -30, z1: -70 };

// What street signs and the map call them. Plain words, like everything here.
export const ROAD_NAMES = {
  lower: 'Lower Road', middle: 'Middle Road', south: 'South Road', north: 'North Road', back: 'Back Road',
  upper: 'Upper Road', farWest: 'Far Street', west: 'West Avenue', east: 'East Avenue', farEast: 'Gate Street', gate: 'East Gate',
};

// The ground between the pavements: one entry for each district, with the side its way in is on.
// { x0, x1, z0, z1 }, x0 < x1 and z0 > z1 (from south to north), like everything in the plan.
export const LOTS = {
  southBank: { x0: -75, x1: 56, z0: 154, z1: 84.5 }, // over the canal (inside the canal's own plot as far as z 105)
  cut: { x0: 11.5, x1: 19.5, z0: 13.5, z1: -21.5 }, // the passage beside the block you live in
  market: { x0: -27.5, x1: 27.5, z0: 53.5, z1: 24.5 },
  oldQuarter: { x0: -103.5, x1: -38.5, z0: 53.5, z1: 24.5 },
  allotments: { x0: 38.5, x1: 89.5, z0: 53.5, z1: 24.5 },
  canal: { x0: -125, x1: 112, z0: 105, z1: 64.5 },
  schoolSide: { x0: 38.5, x1: 89.5, z0: 13.5, z1: -12.5 }, // south of the schoolyard
  terminus: { x0: 70.5, x1: 89.5, z0: -12.5, z1: -40.5 }, // behind the school
  gate: { x0: 100.5, x1: 112, z0: 53.5, z1: -40.5 }, // the strip along the wall
  stationYard: { x0: -103.5, x1: -38.5, z0: 13.5, z1: -12.5 },
  sidings: { x0: -103.5, x1: -80.5, z0: -12.5, z1: -41 }, // behind the old station
  staffCarPark: { x0: -103.5, x1: -77, z0: -41, z1: -103.5 }, // behind Processing
  serviceYard: { x0: -19.5, x1: 19.5, z0: -92.5, z1: -103.5 }, // behind the entrance to the walk
  newRows: { x0: -103.5, x1: -38.5, z0: -114.5, z1: -153.5 },
  hospital: { x0: -27.5, x1: 27.5, z0: -114.5, z1: -153.5 },
  stones: { x0: 38.5, x1: 65.5, z0: -103.5, z1: -153.5 },
  works: { x0: -103.5, x1: -38.5, z0: -164.5, z1: -203 },
  department: { x0: -27.5, x1: 27.5, z0: -164.5, z1: -203 },
};

// The wall at the city's edge, corner to corner, and the other edges of the world.
export const WALL_LINE = [
  [112, 168], [112, -41], [66, -41], [66, -205], [-125, -205],
];
export const WALL_HEIGHT = 12;
export const WORLD = { x0: -125, x1: 112, z0: 168, z1: -205 }; // nobody goes beyond this

// Where the city bus stops, in the order it calls there (it only ever goes one way round).
// The pole stands here; `yaw` is the way somebody waiting looks (at the road).
export const BUS_STOPS = [
  { id: 'home', name: 'Home Street', x: 18.5, z: -23.1, yaw: 0, old: true }, // only a pole: the pavement there is older
  { id: 'school', name: 'School', x: 62, z: 22.9, yaw: 0 },
  { id: 'allotments', name: 'Allotments', x: 70, z: 55.1, yaw: Math.PI },
  { id: 'market', name: 'Market', x: 8, z: 55.1, yaw: Math.PI },
  { id: 'oldQuarter', name: 'Old Quarter', x: -70, z: 55.1, yaw: Math.PI },
  { id: 'stationYard', name: 'Station Yard', x: -105.1, z: 2, yaw: Math.PI / 2 },
  { id: 'processing', name: 'Processing', x: -105.1, z: -70, yaw: Math.PI / 2 },
  { id: 'newRows', name: 'New Rows', x: -105.1, z: -134, yaw: Math.PI / 2 },
  { id: 'works', name: 'Upper Road', x: -72, z: -155.1, yaw: 0 },
  { id: 'walk', name: 'Daily Walk', x: -36.9, z: -98, yaw: -Math.PI / 2 },
];
// The middle line of the bus's lane, corner to corner (right-hand traffic: 1.5 m to the right of
// the middle of each road), starting west of the Home Street stop.
export const BUS_LANE = [
  [-34.5, -25.5], [31.5, -25.5], [31.5, 20.5], [93.5, 20.5], [93.5, 57.5],
  [-107.5, 57.5], [-107.5, -157.5], [-34.5, -157.5],
];

// Places to park: { id, rect, n }. The bays themselves are laid out by each district.
export const CAR_PARKS = ['staffCarPark', 'schoolSide', 'stationYard', 'market', 'hospital'];

// Racks of city bicycles, beside a pavement. `yaw`: the way a bicycle in the rack points.
export const BIKE_RACKS = [
  { id: 'home', name: 'Home Street', x: 7.6, z: -22.1, yaw: Math.PI, n: 5 },
  { id: 'school', name: 'School', x: 47, z: 12.4, yaw: 0, n: 5 },
  { id: 'market', name: 'Market', x: -14, z: 52.4, yaw: 0, n: 6 },
  { id: 'allotments', name: 'Allotments', x: 46, z: 52.4, yaw: 0, n: 4 },
  { id: 'stationYard', name: 'Station Yard', x: -102.4, z: 8, yaw: Math.PI / 2, n: 5 },
  { id: 'processing', name: 'Processing', x: -102.4, z: -64, yaw: Math.PI / 2, n: 6 },
  { id: 'newRows', name: 'New Rows', x: -60, z: -115.6, yaw: 0, n: 5 },
  { id: 'hospital', name: 'Old hospital', x: -16, z: -115.6, yaw: 0, n: 4 },
  { id: 'gate', name: 'East Gate', x: 88.4, z: -18, yaw: -Math.PI / 2, n: 4 },
];

// Telephone boxes: the one in the square is old (../props/cityToys.js). `rotY` is the way the
// open front faces, as for a house front.
export const PHONES = [
  { id: 'square', name: 'the square', x: 7.5, z: -51.5, rotY: 0, old: true },
  { id: 'market', name: 'the market', x: 24, z: 26.4, rotY: Math.PI },
  { id: 'oldQuarter', name: 'the Old Quarter', x: -41.5, z: 51.6, rotY: 0 },
  { id: 'stationYard', name: 'the station yard', x: -42, z: 10.6, rotY: 0 },
  { id: 'gate', name: 'the East Gate', x: 102, z: -28.5, rotY: -Math.PI / 2 },
  { id: 'hospital', name: 'the old hospital', x: 24.6, z: -116.4, rotY: 0 },
  { id: 'newRows', name: 'New Rows', x: -100.6, z: -116.4, rotY: 0 },
];

// Where a road meets another one: [{ x, z, arms: { n, s, e, w } }], worked out from ROADS.
export function junctions(roads = ROADS) {
  const out = [];
  for (const p of roads.filter((r) => r.axis === 'x')) {
    for (const q of roads.filter((r) => r.axis === 'z')) {
      const px0 = Math.min(p.a, p.b);
      const px1 = Math.max(p.a, p.b);
      const qz0 = Math.min(q.a, q.b);
      const qz1 = Math.max(q.a, q.b);
      if (q.c < px0 - 0.5 || q.c > px1 + 0.5 || p.c < qz0 - 0.5 || p.c > qz1 + 0.5) continue;
      out.push({
        x: q.c,
        z: p.c,
        roads: [p.id, q.id],
        arms: { w: px0 < q.c - EDGE_OF, e: px1 > q.c + EDGE_OF, n: qz0 < p.c - EDGE_OF, s: qz1 > p.c + EDGE_OF },
      });
    }
  }
  return out;
}

// Which district a point is in: an id from LOTS, or ''.
export function lotAt(x, z) {
  for (const [id, r] of Object.entries(LOTS)) if (x >= r.x0 && x <= r.x1 && z <= r.z0 && z >= r.z1) return id;
  return '';
}
