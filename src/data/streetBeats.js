// What plays where outside the hallway (build brief, "Scenes"). Words come from
// src/data/canon.js by id; this file only says when each line plays.
//
// Scene steps (played in order):
//   { say: id | [ids] }   lines the player reads and dismisses
//   { caption: id }        a line that does not wait
//   { fx: name, arg }      something the street does (see the fx list in scenes/street.js)
//   { wait: seconds }
// Walk beats fire in story order, each waiting for the one before it:
//   z: -29        when the player has walked this far down the street
//   near: 'kids'  when the player comes within `within` metres of the chanting children
//   after: 4      this many seconds after the scene starts
//   needsTalk     only once Daniel has finished explaining the rules

import { WALK_RULES } from './hallwayBeats.js';

export const STREET_BEATS = {
  // "It's not hard," he said on the way to the morning walk. The player may walk the home
  // street while Daniel explains, but the pair waits at the kerb until he has finished.
  opening: [
    { fx: 'objective', arg: 'listen' },
    { fx: 'speed', arg: 'talk' },
    { say: ['r1a', 'r1b', 'r1c', 'r1d', 'r2a', 'r2b'] },
    { fx: 'lookAt', arg: 'theo' },
    { say: 'r3' },
    { fx: 'lookAt', arg: 'ahead' },
    { fx: 'speed', arg: 'walk' },
    { fx: 'objective', arg: 'street' },
    { fx: 'talkDone' },
  ],
  walk: [
    { z: -4, needsTalk: true, caption: 'r4' }, // lampposts and their signs
    { z: -29, scene: [{ fx: 'lookAt', arg: 'statue' }, { caption: 'r5a' }], hold: false }, // entering the square
    { near: 'kids', within: 7, z: -41, scene: [{ caption: 'r5b' }, { caption: 'r5c' }], hold: false },
    { z: -54, scene: [{ fx: 'lookAt', arg: 'okafor' }, { caption: 'r6' }], hold: false }, // the Okafor house
    { z: -74.5, scene: [{ caption: 'e1' }, { fx: 'objective', arg: 'scan' }], hold: false }, // the entrance
  ],
  // Taking Theo's hand at the students' door.
  enter: [{ fx: 'doorOpen' }, { say: 'e2' }, { fx: 'finish', arg: 'enter' }],
};

// After the exit screen (the canon ending).
export const OUTSIDE_BEATS = {
  opening: [{ fx: 'lookAt', arg: 'crosswalk' }, { say: 'o1' }],
  walk: [
    {
      z: -79.4, // a couple of steps out of the door
      after: 7,
      scene: [
        { fx: 'lookAt', arg: 'wellness' },
        { say: 'o2' },
        { say: 'o3' },
        { fx: 'theoStop' },
        { fx: 'lookAt', arg: 'theo' },
        { fx: 'notebook', arg: 'grid' },
        { say: 'o4' },
        { fx: 'ask' }, // the player types an answer to Theo
      ],
    },
  ],
  // Whatever the player typed, the story's last lines play.
  afterAnswer: [{ fx: 'notebook', arg: null }, { fx: 'theoStop', arg: false }, { caption: 'o5' }, { fx: 'walk', arg: 'steer' }],
  paths: {
    // Across the red crosswalk, under the cameras, toward the bronze man.
    steer: {
      speed: 1.3,
      points: [
        { x: 0, z: -76.5 },
        { x: 0, z: -69 },
        { x: 0, z: -63 },
      ],
      then: [{ say: 'o6' }, { fx: 'finish', arg: 'tiles' }],
    },
  },
};

// After reporting: "Ends at the Wellness Centre doors" (build brief, "Endings").
export const REPORT_BEATS = {
  band: 'HOUSEHOLD UNDER REVIEW.', // the brief's words for this ending
  opening: [
    { fx: 'band', arg: 'HOUSEHOLD UNDER REVIEW.' },
    { fx: 'lookAt', arg: 'wellness' },
    { say: 'o2' }, // a Draft 3 sentence
    { fx: 'walk', arg: 'toCentre' },
  ],
  paths: {
    toCentre: {
      speed: 1.25,
      points: [
        { x: 0, z: -76.5 },
        { x: 0, z: -68.5 },
        { x: -2.5, z: -66 },
      ],
      then: [{ wait: 0.8 }, { fx: 'finish', arg: 'doors' }],
    },
  },
};

// Numbers and colours only; no story text.
export const STREET_RULES = {
  crosswalkMorning: '#f2f2ee',
  crosswalkAfter: '#b0563f', // a soft, rusty red
  tileDay1: '#ffffff', // the first square in Theo's notebook
  tileNow: WALK_RULES.tileRed, // the tiles as they really are
  notebookSquares: WALK_RULES.notebookSquares,
  tileCompareSeconds: 7, // the Day 1 / today comparison stays this long unless dismissed
};
