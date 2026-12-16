import { createTownKit } from './townKit.js';
import { BUS_STOPS } from './townPlan.js';
import { buildStreets, buildEdge } from './streets.js';
import { buildFill } from './blocks.js';
import { buildMarket } from './market.js';
import { buildOldQuarter } from './oldQuarter.js';
import { buildAllotments } from './allotments.js';
import { buildSchoolSide } from './schoolSide.js';
import { buildTerminus, buildGate } from './eastGate.js';
import { buildStationYard, buildSidings } from './stationYard.js';
import { buildStaffCarPark } from './staffCarPark.js';
import { buildOpenGround } from './openGround.js';
import { createCarParks } from './carParks.js';
import { createCityBus } from './cityBus.js';
import { buildHospital } from './hospital.js';
import { buildServiceYard } from './nightDoor.js';
import { buildCanal } from './canal.js';
import { buildNewRows } from './newRows.js';
import { buildStones } from './stones.js';
import { buildWorks } from './worksYard.js';
import { buildDepartment } from './department.js';
import { buildGreens } from './greens.js';
import { buildCut } from './cut.js';
import { buildSouthBank } from './southBank.js';
import { buildVendors } from './vendors.js';

// Everything that has grown round the middle of the city (../props/): the streets, the houses
// between, the wall, and the districts, each from a file of its own. This file only puts them
// together. (What is too far away to be seen is left out by ./sight.js.)
//
//   const town = createTown(kit, { io, rng });
//     .parts .groups .spots .anchors .people .paths .bays .districts   as in each district
//     .update(dt, player, now)   .reset(today)   .setNight(k)

export const DISTRICTS = [
  ['market', buildMarket],
  ['oldQuarter', buildOldQuarter],
  ['allotments', buildAllotments],
  ['canal', buildCanal],
  ['schoolSide', buildSchoolSide],
  ['terminus', buildTerminus],
  ['gate', buildGate],
  ['stationYard', buildStationYard],
  ['sidings', buildSidings],
  ['staffCarPark', buildStaffCarPark],
  ['hospital', buildHospital],
  ['serviceYard', buildServiceYard],
  ['newRows', buildNewRows],
  ['stones', buildStones],
  ['works', buildWorks],
  ['department', buildDepartment],
  ['greens', buildGreens],
  ['cut', buildCut],
  ['southBank', buildSouthBank],
  ['vendors', buildVendors],
];

export function createTown(kit, { io, rng = Math.random, only = null } = {}) {
  const T = createTownKit(kit);
  const parts = [];
  const groups = [];
  const spots = [];
  const people = [];
  const bays = [];
  const anchors = {};
  const paths = { nodes: {}, edges: [], joins: [] };
  const districts = [];

  for (const made of [buildStreets(kit, T), buildEdge(kit, T), buildFill(kit, T)]) {
    parts.push(...made.parts);
    Object.assign(anchors, made.anchors || {});
  }
  for (const [id, build] of DISTRICTS) {
    if (only && !only.includes(id)) continue;
    // One district that fails to build must not take the city with it.
    let d = null;
    try {
      d = build(kit, { io, rng, tools: T });
    } catch (err) {
      console.error(`district ${id}`, err);
      continue;
    }
    districts.push({ id, ...d });
    parts.push(...(d.parts || []));
    groups.push(...(d.groups || []));
    spots.push(...(d.spots || []));
    people.push(...(d.people || []));
    for (const b of d.bays || []) bays.push({ ...b, district: id });
    Object.assign(anchors, d.anchors || {});
    if (d.paths) {
      Object.assign(paths.nodes, d.paths.nodes);
      paths.edges.push(...d.paths.edges);
      paths.joins.push(...(d.paths.joins || []));
    }
  }
  if (!only) {
    parts.push(...buildOpenGround(kit, T).parts);
    // The cars of the people at work, and the bus that calls at every pole.
    const carParks = createCarParks(kit, { bays, blocked: io.blocked, io });
    spots.push(...carParks.spots);
    parts.push(carParks.part);
    groups.push(...carParks.groups);
    districts.push({ id: 'carParks', ...carParks });
    const at = (id) => anchors[`bus:${id}`];
    spots.push(...createCityBus({ io, poles: Object.fromEntries(BUS_STOPS.filter((q) => at(q.id)).map((q) => [q.id, at(q.id)])) }).spots);
  }

  return {
    tools: T,
    parts,
    groups,
    spots,
    people,
    bays,
    anchors,
    paths,
    districts,
    setNight: (k) => T.setNight(k),
    update(dt, player, now) {
      for (const d of districts) if (d.update) d.update(dt, player, now);
    },
    reset(today) {
      for (const d of districts) if (d.reset) d.reset(today);
    },
  };
}
