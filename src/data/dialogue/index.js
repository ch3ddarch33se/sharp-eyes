// Every character the player can type to, and the lines they fall back on.
// Check these files against the world bible: all of a character's words live in their file.
import theo from './theo.js';
import secondGrader from './secondGrader.js';
import kiosk from './kiosk.js';
import neighbour from './neighbour.js';
import mom from './mom.js';
import suitMan from './suitMan.js';
import citizen from './citizen.js';

export const CHARACTERS = { theo, secondGrader, kiosk, neighbour, mom, suitMan, citizen };

// The keyword groups the brief asks every character to answer.
export const REQUIRED_GROUPS = ['tiles', 'notebook', 'okafor', 'marr', 'taxes', 'cameras', 'help', 'who'];
