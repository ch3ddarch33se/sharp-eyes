// The street plan: numbers only, so it can be tested and drawn on the map.
// Metres. North is -Z (the way you face when you leave home), +X is east.
//
//                 the wall of the entrance (z -82)
//   PROCESSING ===== north road (z -70 to -76) =================== THE EDGE (the city wall)
//              |  backyard  centre  street B   |             |
//          west avenue        the square          east avenue
//              |                               |             |
//   STATION ======== south road (z -24 to -30) =================== SCHOOL
//                        home street
//                            home (z 1.5)

export const CITY = {
  PAVE_HALF: 3.5, // pavement x from -3.5 to 3.5 on both middle streets
  PAVE: 2.5, // how wide the pavement is beside every road
  HOUSE_LEN: 6,
  HOUSE_H: 6.4,
  HOUSE_D: 8,
  HOME_Z: 1.5,
  HOME_STREET: { z0: 0, z1: -24 },
  CROSS1: { z0: -24, z1: -30 }, // the south road
  SQUARE: { z0: -30, z1: -52, x0: -11, x1: 11 },
  STREET_B: { z0: -52, z1: -70 },
  CROSS2: { z0: -70, z1: -76 }, // the north road
  PLAZA: { z0: -76, z1: -82, x0: -12, x1: 12 },
  ENTRANCE_H: 5,
  ZEBRA_HALF: 2.5,
  STATUE: { x: -4.5, z: -41, plinthH: 1.2, h: 3.2 },
  KIOSK: { x: 7, z: -38, h: 2 },
  NEWS: { z: -45.5, y: 5.1, w: 5, h: 2.5 }, // on the east side of the square
  OKAFOR_Z: -61,
  WELLNESS_X: -4.1, // grey building face; grass strip from here to -3.5
  WELLNESS_BACK: -14.1,
  WELLNESS_H: 7,
  WELLNESS_DOOR_Z: -66,
  STUDENTS_X: -2.2,
  ADULTS_X: 2.2,
  DOOR_W: 1.4,
  DOOR_H: 2.3,
  SCANNER: { x: -3.4, z: -81 },
  LOCKERS: { x0: -9, x1: -5 },
  LAMP_X: 3.0, // on the two streets without a road
  LAMP_KERB: 0.3, // beside a road: this far from its edge, right behind the kerb
  LAMP_SIGN_Y: 2.3,
  MARGIN: 0.45, // how far the player is kept from walls

  // --- The avenues and what is at the end of each road ---
  AVE: { x0: 30, x1: 36 }, // both avenues, east as written, west mirrored
  AVE_FRONTS: { inner: 27.5, outer: 38.5 }, // house fronts on either side of an avenue
  SOUTH_FRONT: -21.5, // house fronts along the south side of the south road, beyond x 11.5
  NORTH_ROAD_S: -67.5, // fronts along the south side of the north road, beyond x 11.5
  NORTH_ROAD_N: -78.5, // fronts along its north side, beyond x 12
  OUTER_START: -39.5, // the outer side of each avenue begins here; south of it is open ground
  BLOCK_H: 9.4,

  SCHOOL: { x0: 41, x1: 70, z0: -13, z1: -39.5, front: 62 }, // the school's front faces -X
  EDGE: { x0: 54, x1: 68, z0: -61, z1: -85, wall: 66 }, // the city wall stands along x 66
  STATION: { x0: -41, x1: -80, z0: -13, z1: -39.5, front: -58 }, // faces +X
  PROCESSING: { x0: -40, x1: -76, z0: -60, z1: -95, front: -58 }, // faces +X
  BACKYARD: { x0: -27.5, x1: -14.1, z0: -53.5, z1: -70 }, // behind the Wellness Centre
};
