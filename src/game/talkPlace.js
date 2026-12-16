// Where a conversation is happening, as the characters know it: one of the places in
// src/data/dialogue/prompts.js (PLACE_NOTES), which also picks their hand-written lines.
//   mood      how a person on the street is today
//   atSchool  in the school yard, not under the statue
//   walked    the player has done today's walk
//   day       the neighbour is a different person from day 3 on. Nobody explains it.

export const MOODS = ['nervous', 'proud', 'cheerful'];
export const NEIGHBOUR_CHANGES = 3;

export function talkPlace({ character, mood = '', atSchool = false, walked = false, day = 1 } = {}) {
  if (character === 'parent' || character === 'mom') return 'kitchen';
  if (character === 'neighbour') return day >= NEIGHBOUR_CHANGES ? 'cheerful' : 'block';
  if (character === 'citizen') return MOODS.includes(mood) ? mood : 'block';
  if (atSchool) return 'school';
  return walked ? 'day' : 'square';
}
