import { CITY } from './cityPlan.js';
import { createRoutes } from '../../game/routes.js';

// The city's footpaths: the middle of every pavement, the zebra crossings and the plaza,
// as one net that people on the street walk along. Built from the CITY numbers in the same
// way city.js lays the pavements out, so a walker always stays on ground the player could
// stand on (tests/routes.test.js walks every edge with the player's own mover).
//
// Ids say where a point is: 'home.w3' is the third point down the west side of home street,
// 'e.sRoadS.20' is the south pavement of the south road at x = 20 on the east side.
// Keep clear of: lampposts (pavement edges), benches (z -47), the statue and the class of
// second graders in front of it (x -7..-2, z -35..-39), the kiosk (7, -38).

export function cityRoutes() {
  const C = CITY;
  const nodes = {};
  const edges = [];
  const add = (id, x, z) => {
    nodes[id] = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
    return id;
  };
  // Join each id to the next.
  const line = (...ids) => {
    for (let i = 1; i < ids.length; i++) edges.push([ids[i - 1], ids[i]]);
  };

  const side = 2.2; // the two pavement lines of a middle street, clear of the lampposts at 3.0
  const sRoad = (C.CROSS1.z0 + C.CROSS1.z1) / 2;
  const nRoad = (C.CROSS2.z0 + C.CROSS2.z1) / 2;

  // --- Home street: three lines (west side, middle, east side), joined across every few metres.
  const homeZ = [-1, -6, -12, -18, -23];
  const cols = { w: -side, m: 0, e: side };
  for (const [c, x] of Object.entries(cols)) {
    line(...homeZ.map((z, i) => add(`home.${c}${i}`, x, z)));
  }
  homeZ.forEach((_, i) => line(`home.w${i}`, `home.m${i}`, `home.e${i}`));
  line(add('home.door', 0, C.HOME_Z - 0.9), 'home.m0');

  // --- The square: three lines north to south, crossings where nothing stands in the way.
  const SQ = C.SQUARE;
  const ring = SQ.x1 - 1.1; // inside the lampposts (10.4, at the kerb and at the far end) and past the bench ends (9.45)
  const sqZ = { top: SQ.z0 - 1.1, a: -33.5, kiosk: C.KIOSK.z, b: -44, bottom: SQ.z1 + 1.5 };
  for (const [c, x] of Object.entries({ w: -ring, m: 0, e: ring })) {
    line(...Object.entries(sqZ).map(([k, z]) => add(`sq.${c}.${k}`, x, z)));
  }
  for (const k of ['top', 'a', 'b', 'bottom']) line(`sq.w.${k}`, `sq.m.${k}`, `sq.e.${k}`);
  // The kiosk row only reaches the kiosk: west of the middle stand the children and the statue,
  // east of the stand is the kiosk itself.
  line('sq.m.kiosk', add('sq.kiosk', C.KIOSK.x - 1.4, C.KIOSK.z)); // where you stand to use it
  // The middle zebra on the south road.
  line('home.m4', add('sRoad.zebra', 0, sRoad), 'sq.m.top');
  // Street B's side lines start at the bottom of the square.
  line('sq.w.bottom', add('sq.bw', -side, sqZ.bottom), 'sq.m.bottom', add('sq.be', side, sqZ.bottom), 'sq.e.bottom');

  // --- Street B, then the middle zebra on the north road and the plaza.
  const bZ = [-54, -60, -66, -69];
  for (const [c, x] of Object.entries(cols)) {
    line(...bZ.map((z, i) => add(`b.${c}${i}`, x, z)));
  }
  bZ.forEach((_, i) => line(`b.w${i}`, `b.m${i}`, `b.e${i}`));
  line('sq.bw', 'b.w0');
  line('sq.m.bottom', 'b.m0');
  line('sq.be', 'b.e0');
  const plazaZ = C.PLAZA.z0 - 1.6; // the north road's north pavement runs on across the plaza
  line('b.m3', add('nRoad.zebra', 0, nRoad), add('plaza.0', 0, plazaZ));
  // The two doors of the entrance.
  line(add('plaza.w2.2', C.STUDENTS_X, plazaZ), add('door.students', C.STUDENTS_X, C.PLAZA.z1 + 1.8));
  line(add('plaza.e2.2', C.ADULTS_X, plazaZ), add('door.adults', C.ADULTS_X, C.PLAZA.z1 + 1.8));

  // --- Both sides of the city, mirrored.
  const A = C.AVE;
  const innerX = C.AVE_FRONTS.inner + 1.2; // inner avenue pavement, clear of its lamps
  const outerX = C.AVE_FRONTS.outer - 1.25; // outer pavement, clear of its lamps and bench
  const midAve = (A.x0 + A.x1) / 2;
  const sRoadS = C.SOUTH_FRONT - 1.4; // south pavement of the south road, between the houses and the lamps
  const sBeside = C.CROSS1.z0 + 0.6; // the same pavement beside home street, clear of its last lamps
  const sRoadN = C.CROSS1.z1 - 0.6; // north pavement of the south road
  const nRoadS = C.CROSS2.z0 + 1.25; // south pavement of the north road
  const xEnd = 41; // as far out as the pavements go here
  const nEnd = 45;

  for (const s of [1, -1]) {
    const p = s > 0 ? 'e' : 'w';
    const X = (x) => s * x;
    const id = (name, x) => `${p}.${name}.${x}`;

    // South road, south side: past the ends of home street's houses.
    line(
      `home.${p}4`,
      add(id('sRoadS', 2.2), X(side), sBeside),
      add(id('sRoadS', 7), X(7), sBeside),
      add(id('sRoadS', 12), X(12), sBeside),
      ...[14, 20, 28.7, midAve, outerX, xEnd].map((x) => add(id('sRoadS', x), X(x), sRoadS)),
    );

    // Down the inner pavement to the market, past the last houses and over the side street.
    line(
      id('sRoadS', 28.7),
      ...[-14, 2, 14.6].map((z) => add(id('down', z), X(28.3), z)),
      ...(s > 0 ? [add('e.down.23.6', 28.3, 23.6), add('market.ne', 21.5, 25.9)] : [add('w.side', -5, 14.6)]),
      s > 0 ? add('market.n2', 4, 25.9) : add('market.n1', -3, 25.9),
      s > 0 ? add('market.c2', 4, 33) : add('market.c1', -3, 33),
      s > 0 ? add('market.me', 5, 40.5) : add('market.mm', -5, 40.5),
    );

    // South road, north side: the square's corner, and on across the avenue's zebra to the open
    // ground beyond.
    line(
      `sq.${p}.top`,
      add(id('sRoadN', 11), X(11.8), sRoadN - 0.5), // well clear of the lamppost at the square's corner
      add(id('sRoadN', 20), X(20), sRoadN),
      ...[22, innerX, midAve, outerX, xEnd].map((x) => add(id('sRoadN', x), X(x), sRoadN)),
    );
    line(id('sRoadN', xEnd), add(id('open', xEnd), X(xEnd - 1), C.OUTER_START + 1.5));
    // Over the south road beside the avenue, and along the middle zebra's side lines.
    line(id('sRoadS', 28.7), id('sRoadN', innerX));

    // The avenue's two pavements, north to the north road's far pavement.
    const aveZ = [-38, -44, -50, -56, -62];
    line(id('sRoadN', innerX), ...aveZ.map((z) => add(id('aveIn', z), X(innerX), z)), add(id('nRoadS', innerX), X(innerX), nRoadS));
    line(id('sRoadN', outerX), ...aveZ.map((z) => add(id('aveOut', z), X(outerX), z)), add(id('nRoadS', outerX), X(outerX), nRoadS));

    // North road, south side, from street B: past its last house, or past the Wellness Centre
    // and the open ground behind it.
    const gutterEnd = s > 0 ? 12.5 : C.AVE_FRONTS.inner + 0.4;
    line(`b.${p}3`, add(id('nGutter', 2.2), X(side), nRoadS), add(id('nGutter', gutterEnd), X(gutterEnd), nRoadS));
    if (s > 0) {
      line(id('nGutter', gutterEnd), add(id('nRoadS', 14), X(14), nRoadS), add(id('nRoadS', 20), X(20), nRoadS), id('nRoadS', innerX));
    } else {
      line(id('nGutter', gutterEnd), id('nRoadS', innerX));
    }
    line(id('nRoadS', innerX), add(id('nRoadS', midAve), X(midAve), nRoadS), id('nRoadS', outerX), add(id('nRoadS', xEnd), X(xEnd), nRoadS), add(id('nRoadS', nEnd), X(nEnd), nRoadS));

    // North road, north side, out from the plaza.
    line(
      'plaza.0',
      `plaza.${p}2.2`,
      ...[6, 11, 20, innerX, midAve, outerX, xEnd, nEnd].map((x) => add(id('nRoadN', x), X(x), plazaZ)),
    );
    // Over the north road beside the avenue, and down the avenue's far pavement.
    line(id('nRoadS', innerX), id('nRoadN', innerX));
    line(id('nRoadS', outerX), id('nRoadN', outerX));

    // Out past the end of the south road: the school (east) and the station (west), both doors
    // facing the city at z -27, and on the north road the processing building (west) and the
    // building site by the wall (east).
    const gate = add(`${p}.gate`, X(44.5), -27);
    line(id('sRoadN', xEnd), gate);
    line(id('sRoadS', xEnd), gate);
    if (s > 0) {
      line(gate, add('e.yard', 53, -27), add('door.school', 61.2, -26));
      line(id('nRoadS', nEnd), add('e.site', 52, -71), add('wall.site', 59.5, -73));
    } else {
      line(gate, add('w.forecourt', -50, -27), add('door.station', -56.8, -27));
      line(id('nRoadS', nEnd), add('w.portico', -49.5, -71.5), add('door.work', -54.2, -73));
    }
  }
  line('market.n1', 'market.n2');
  line('market.c1', 'market.c2');
  line('market.mm', 'market.me');
  return createRoutes({ nodes, edges });
}
