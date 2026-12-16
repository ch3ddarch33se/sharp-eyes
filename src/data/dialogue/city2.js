// The people of the bigger city who can be talked to, besides the old ones in index.js. Each one's
// lines are in city2/<id>.js; city2/topics.js turns them into the shape src/game/dialogue.js reads.
// Nobody out here gives a name. Each knows one small true thing and says it sideways.
//
//   CITY_CHARACTERS  id -> character, for createDialogue({ ...CHARACTERS, ...CITY_CHARACTERS })
//   CITY_PROMPTS     id -> { listener, voice, knows, places?, machine? }, like CHARACTER_PROMPTS
//   CITY_VOICES      id -> the topics whose hand-written lines the model may see, like VOICE_SAMPLES
//   CITY_MACHINES    ids that cannot walk away from a conversation (a voice on a telephone)
//   CITY_CLUES       id -> { group: clue id }: when a reply answers that group, write that clue
//   cityClueFor(id, group) -> the clue id, or ''
//   STRANGER_KINDS   the places of 'stranger': which of the voices on a telephone box line this is

import grocer from './city2/grocer.js';
import cafe from './city2/cafe.js';
import barber from './city2/barber.js';
import wife from './city2/wife.js';
import gardener from './city2/gardener.js';
import bargee from './city2/bargee.js';
import guard from './city2/guard.js';
import caretaker from './city2/caretaker.js';
import foreman from './city2/foreman.js';
import clerk from './city2/clerk.js';
import operator from './city2/operator.js';
import stranger from './city2/stranger.js';
import raver from './city2/raver.js';
import dealer from './city2/dealer.js';
import { build } from './city2/topics.js';

const SPECS = [grocer, cafe, barber, wife, gardener, bargee, guard, caretaker, foreman, clerk, operator, stranger, raver, dealer];

export const CITY_CHARACTERS = Object.fromEntries(SPECS.map((s) => [s.id, build(s)]));
export const CITY_PROMPTS = Object.fromEntries(SPECS.map((s) => [s.id, s.prompt]));

// Small talk and the place they work, never the topic that holds their one thing: the model is not
// handed it before the player has asked the right way.
const SMALL = ['who', 'how', 'job', 'weather', 'food', 'walk', 'help', 'family'];
export const CITY_VOICES = Object.fromEntries(
  SPECS.map((s) => {
    const own = (s.first || []).map((g) => g.id).filter((id) => !(s.clue && s.clue[id]));
    return [s.id, [...own.slice(-1), ...SMALL.filter((t) => s.topics[t])]];
  }),
);

export const CITY_MACHINES = ['operator', 'stranger'];

export const CITY_CLUES = Object.fromEntries(SPECS.filter((s) => s.clue).map((s) => [s.id, { ...s.clue }]));

export function cityClueFor(id, group) {
  const mine = CITY_CLUES[id];
  return (mine && group && Object.hasOwn(mine, group) && mine[group]) || '';
}

export const STRANGER_KINDS = Object.keys(stranger.places);
