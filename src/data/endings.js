import { SCREEN_TEXT } from './canon.js';

// The three endings (build brief, "Endings"). The canon ending uses Draft 3's screen text
// with only the two percentile numbers swapped for the player's real result.
//
// The report and walker endings are not in Draft 3. Their words come from the brief where
// it gives them ("HOUSEHOLD UNDER REVIEW", "You've walked enough. Rest.", "Day 1
// complete...") and reuse Draft 3 sentences where one fits. Lines marked NEW were written
// for the game and are the ones to check against the world bible.

export const ENDINGS = {
  exit: {
    // {daniel} and {theo} are replaced with ordinals such as 99TH and 71ST.
    screen: [
      SCREEN_TEXT.exitDaniel.replace('99TH', '{daniel}'),
      SCREEN_TEXT.exitTheo.replace('71ST', '{theo}'),
      SCREEN_TEXT.exitTrial,
    ],
  },

  report: {
    // Shown in the hallway after the player turns back on the clean eighth loop.
    after: [
      { kind: 'narration', text: 'Daniel turned them both around. His wristband dinged.' }, // Draft 3 sentences
      { kind: 'screen', text: 'EXIT 0' },
      { kind: 'narration', text: 'It looked exactly like failing.' }, // Draft 3 sentence
      { kind: 'narration', text: 'It took eight more loops to reach the door.' }, // NEW
    ],
    screen: [
      'DANIEL — {daniel} PERCENTILE.', // NEW (canon format, without TOP WALKER)
      'THEO — {theo} PERCENTILE. UNAUTHORIZED MATERIAL NOTED.', // NEW (canon format)
      'HOUSEHOLD UNDER REVIEW.', // brief
      SCREEN_TEXT.exitTrial, // one report does not move the error rate: still APPROVED
    ],
  },

  walker: {
    offer: "You've walked enough. Rest.", // brief
  },

  dayComplete: 'Day 1 complete. The hallway will be different tomorrow.', // brief
};

export function fillScreen(lines, values) {
  return lines.map((line) => line.replace(/\{(\w+)\}/g, (m, key) => (key in values ? values[key] : m)));
}
