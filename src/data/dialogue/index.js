// Every character the player can type to, and the lines they fall back on.
// Check these files against the world bible: all of a character's words live in their file.
import theo from './theo.js';
import secondGrader from './secondGrader.js';
import kiosk from './kiosk.js';
import neighbour from './neighbour.js';
import mom from './mom.js';
import suitMan from './suitMan.js';
import citizen from './citizen.js';
import parent from './parent.js';
import { CITY_CHARACTERS, CITY_MACHINES } from './city2.js';

// theo and mom are from the first version and no longer met in the city; `parent` is Mom now.
export const CHARACTERS = { theo, secondGrader, kiosk, neighbour, mom, suitMan, citizen, parent };

// The people of the bigger city (grocer, cafe, barber, wife...) and everybody else. `stays`: cannot
// walk away from a conversation (a telephone, a desk behind glass).
export const ALL_CHARACTERS = {
  ...CHARACTERS,
  ...Object.fromEntries(Object.entries(CITY_CHARACTERS).map(([id, c]) => [id, CITY_MACHINES.includes(id) ? { ...c, id, stays: true } : { ...c, id }])),
};

// The keyword groups the brief asks every character to answer.
export const REQUIRED_GROUPS = ['tiles', 'notebook', 'okafor', 'marr', 'taxes', 'cameras', 'help', 'who'];
