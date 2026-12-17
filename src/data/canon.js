// Draft 3, the canon story, cut into caption-sized pieces. Nothing here is paraphrased:
// tests/canon.test.js rebuilds the whole of Draft 3 from these pieces, in this order, and
// fails if a single character differs from docs/build-brief.md.
//
// kind:    'narration' | 'dialogue' | 'screen' (text that appears on a sign, band or screen)
// speaker: who is talking, for the small name tag on dialogue captions
//
// The exit-screen percentiles (x2, x3) are the only text the game may alter: it swaps in
// the player's real numbers (see src/game/scoring.js).

export const CANON_LINES = [
  // --- Kitchen ---
  { id: 'k1', scene: 'kitchen', kind: 'narration', text: 'The tax bill was still on the fridge. Someone had circled one line in red pen: THEO\'S SCORE - HOUSEHOLD TAX: +18%. Underneath, in his mother\'s handwriting: talk to him.' },
  { id: 'k2', scene: 'kitchen', kind: 'narration', text: 'So Daniel signed them up as a remedial pair. Top walker in grade eleven, teaching his little brother where to look.' },

  // --- Street and square ---
  { id: 'r1a', scene: 'street', kind: 'dialogue', speaker: 'daniel', text: '"It\'s not hard," he said on the way to school.' },
  { id: 'r1b', scene: 'street', kind: 'dialogue', speaker: 'daniel', text: '"First time through is loop zero. Memorize it. After that, every loop is either exactly the same or something\'s different.' },
  { id: 'r1c', scene: 'street', kind: 'dialogue', speaker: 'daniel', text: 'Different, you turn back to report. Same, keep walking. Identify one incorrectly and you\'re back to zero. Get eight right and it\'s a success.' },
  { id: 'r1d', scene: 'street', kind: 'dialogue', speaker: 'daniel', text: 'The wristband dings whenever you\'re right. Watch the exit sign."' },
  { id: 'r2a', scene: 'street', kind: 'dialogue', speaker: 'daniel', text: 'He patted Theo\'s shoulder. "In a pair, my turns count as yours. Your hesitations are still yours.' },
  { id: 'r2b', scene: 'street', kind: 'dialogue', speaker: 'daniel', text: 'Just hold on and don\'t mess it up. And forget yesterday. Every walk begins clean."' },
  { id: 'r3', scene: 'street', kind: 'narration', text: 'Theo was ten and had the lowest score at Eastgate Elementary. He didn\'t answer. He was writing in his notebook again, the one he wasn\'t supposed to have.' },
  { id: 'r3b', scene: 'street', kind: 'dialogue', speaker: 'theo', text: '"The Okafors\' curtains are gone," he said finally.' },
  { id: 'r4', scene: 'street', kind: 'narration', text: 'The city was spotless. A camera on every lamppost: INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY.' },
  { id: 'r5a', scene: 'street', kind: 'narration', text: 'In the square, a bronze man, the first to walk out, pointed toward the hallway entrance while second graders chanted,' },
  { id: 'r5b', scene: 'street', kind: 'dialogue', speaker: 'second graders', text: '"Forty days lost. One rule found. Sharp eyes keep us safe."' },
  { id: 'r5c', scene: 'street', kind: 'narration', text: 'Daniel mouthed along. Everyone did.' },
  { id: 'r5d', scene: 'street', kind: 'narration', text: 'The actual hero could sometimes be seen from his windows but hadn\'t given a speech in years.' },
  { id: 'r6', scene: 'street', kind: 'narration', text: 'They passed the Okafor house. Bare windows. Mr. Okafor had complained about something last month. Daniel couldn\'t remember what.' },

  // --- Entrance ---
  { id: 'e1', scene: 'entrance', kind: 'narration', text: 'They reached the entrance under Eastgate. Every neighbourhood had one just like it, built over something older. Everyone walked it every morning, before class or work.' },
  { id: 'e2', scene: 'entrance', kind: 'narration', text: 'They scanned their wristbands, left their bags in the lockers, and held hands. Adults filed into the next door, eyes already on the floor. Their own door sealed behind them.' },

  // --- Hallway, loop zero ---
  { id: 'h0a', scene: 'hallway', kind: 'narration', text: 'The cold came first. Then the smell, which was no smell at all.' },
  { id: 'h0b', scene: 'hallway', kind: 'narration', text: 'White walls. Grey doors, identical, one after another. Fluorescent lights buzzing overhead.' },
  { id: 'h0c', scene: 'hallway', kind: 'narration', text: 'The corridor ran straight, no corners, and still it brought them back past the same third door. Their footsteps came back half a second late.' },
  { id: 'h0d', scene: 'hallway', kind: 'narration', text: 'Posters every few metres. A smiling face above three big words, WATCH FOR DANGER. Cameras in every corner.' },
  { id: 'h0e', scene: 'hallway', kind: 'narration', text: 'A man in a grey coat passed them going the other way, eyes on the floor.' },
  { id: 'h0f', scene: 'hallway', kind: 'narration', text: 'The tiles had a faint pinkish warmth, the colour of a healing scrape.' },
  { id: 'h0g', scene: 'hallway', kind: 'narration', text: 'A yellow sign at the far end: EXIT 0. Loop zero. Daniel made Theo memorize all of it.' },

  // --- Loop one ---
  { id: 'h1a', scene: 'hallway', kind: 'narration', text: 'Loop one: a hair near the third door, curled like a question mark.' },
  { id: 'h1b', scene: 'hallway', kind: 'narration', text: 'Daniel turned them both around. His wristband dinged. It always dinged. EXIT 1.' },
  { id: 'h1c', scene: 'hallway', kind: 'dialogue', speaker: 'daniel', text: '"See?"' },

  // --- Loop two ---
  { id: 'h2a', scene: 'hallway', kind: 'narration', text: 'Loop two: nothing. Forward. EXIT 2. Ding.' },
  { id: 'h2b', scene: 'hallway', kind: 'narration', text: 'Theo kept looking at the wrong things. The ceiling. The corners. The floor.' },
  { id: 'h2c', scene: 'hallway', kind: 'narration', text: 'His wristband blinked red. HESITATION NOTED.' },

  // --- Loop three ---
  { id: 'h3a', scene: 'hallway', kind: 'narration', text: 'On loop three, Daniel took Theo\'s chin and aimed it at a frame hanging two degrees crooked.' },
  { id: 'h3b', scene: 'hallway', kind: 'narration', text: 'He made Theo be the one to turn back.' },

  // --- Loop four ---
  { id: 'h4a', scene: 'hallway', kind: 'dialogue', speaker: 'theo', text: 'Halfway through loop four, Theo stopped. "The tiles are red."' },
  { id: 'h4b', scene: 'hallway', kind: 'dialogue', speaker: 'daniel', text: 'Daniel looked. Pinkish. Same as loop zero. "They\'re not different."' },
  { id: 'h4b2', scene: 'hallway', kind: 'narration', text: 'His wristband buzzed. HESITATION NOTED.' },
  { id: 'h4c', scene: 'hallway', kind: 'dialogue', speaker: 'theo', text: '"Not from loop zero." Theo pulled the notebook from his sock.' },
  { id: 'h4d', scene: 'hallway', kind: 'narration', text: 'Squares of pencil crayon, dozens of them, one for every walk. Next to each other, no two looked different. The first was white.' },
  { id: 'h4e', scene: 'hallway', kind: 'narration', text: 'He held the last one against the floor. It matched.' },
  { id: 'h4f', scene: 'hallway', kind: 'dialogue', speaker: 'daniel', text: '"That doesn\'t count," Daniel said. "Every walk begins clean."' },
  { id: 'h4g', scene: 'hallway', kind: 'narration', text: 'He started walking. He didn\'t look down.' },

  // --- Loop five ---
  { id: 'h5a', scene: 'hallway', kind: 'narration', text: 'On loop five, he caught a loose handle out of habit.' },
  { id: 'h5c', scene: 'hallway', kind: 'narration', text: 'The door beside it had a deadbolt. On the outside.' },
  { id: 'h5d', scene: 'hallway', kind: 'narration', text: 'He noticed a narrow slot at eye level. He looked around. Every door had one.' },

  // --- Loop six ---
  { id: 'h6a', scene: 'hallway', kind: 'narration', text: 'On loop six, the man in the grey coat passed again, the same way he did every loop.' },
  { id: 'h6b', scene: 'hallway', kind: 'narration', text: 'This time Theo looked at his face. Theo\'s hand tightened.' },
  { id: 'h6c', scene: 'hallway', kind: 'dialogue', speaker: 'theo', text: '"That\'s Mr. Okafor."' },
  { id: 'h6d', scene: 'hallway', kind: 'dialogue', speaker: 'daniel', text: '"Never trust a face," Daniel said. It came out automatically, the way it did in class.' },
  { id: 'h6e', scene: 'hallway', kind: 'narration', text: 'The man didn\'t look up.' },

  // --- Loop seven ---
  { id: 'h7a', scene: 'hallway', kind: 'narration', text: 'On loop seven, Daniel read the poster properly for the first time. WE ARE WATCHING FOR DANGER. Five words. Had it always been five?' },
  { id: 'h7b', scene: 'hallway', kind: 'narration', text: 'The face above wasn\'t the man from the statue. When did it change?' },
  { id: 'h7c', scene: 'hallway', kind: 'narration', text: 'There used to be a drinking fountain between the fifth and sixth doors. He remembered standing on his toes to reach it. Now there was only wall.' },

  // --- Loop eight ---
  { id: 'h8a', scene: 'hallway', kind: 'narration', text: 'Loop eight. Clean. No hair. No crooked frame.' },
  { id: 'h8b', scene: 'hallway', kind: 'narration', text: 'Daniel stopped anyway. The tiles were red like a stop sign. They hadn\'t changed since loop zero.' },
  { id: 'h8c', scene: 'hallway', kind: 'narration', text: 'He had.' },
  { id: 'h8f', scene: 'hallway', kind: 'narration', text: 'His wristband buzzed again. HESITATION NOTED.' },
  { id: 'h8d', scene: 'hallway', kind: 'narration', text: 'If you see something wrong, turn back.' },
  { id: 'h8e', scene: 'hallway', kind: 'narration', text: 'On a clean loop, turning back reset the counter. It looked exactly like failing. It looked like the lowest score at Eastgate Elementary.' },
  { id: 'h8g', scene: 'hallway', kind: 'narration', text: 'Theo\'s score was in Daniel\'s hands. He thought of the circle on the tax bill. The Okafor curtains. The grey coat. His wrist buzzed again. Eleven seconds.' },
  { id: 'h8h', scene: 'hallway', kind: 'narration', text: 'Daniel walked forward. Ding.' },

  // --- Exit screen ---
  { id: 'x1', scene: 'exit', kind: 'narration', text: 'EXIT 8. The door slid open and revealed a room with a screen on a podium.' },
  { id: 'x2', scene: 'exit', kind: 'screen', text: 'DANIEL - 94TH PERCENTILE. TOP WALKER STATUS: REMOVED. HESITATION NOTED.' },
  { id: 'x3', scene: 'exit', kind: 'screen', text: 'THEO - 71ST PERCENTILE. EXTREME IMPROVEMENT. REPEAT UNAUTHORIZED MATERIAL. HESITATION NOTED.' },
  { id: 'x5', scene: 'exit', kind: 'screen', text: 'RESULTS SHARED: HOUSEHOLD TAX OFFICE.' },
  { id: 'x4', scene: 'exit', kind: 'screen', text: 'TRIAL 0417. SURFACE COLOUR. ERROR RATE UNCHANGED. APPROVED.' },

  // --- Outside ---
  { id: 'o1', scene: 'outside', kind: 'narration', text: 'Outside, the crosswalks were a soft, rusty red. They smelled faintly of paint.' },
  { id: 'o2', scene: 'outside', kind: 'narration', text: 'Where the park used to be stood a long grey building with no windows. CIVIC WELLNESS CENTRE.' },
  { id: 'o3', scene: 'outside', kind: 'narration', text: 'He must have walked past it all week. He remembered, now, what Mr. Okafor had complained about.' },
  { id: 'o4', scene: 'outside', kind: 'dialogue', speaker: 'theo', text: 'Theo opened his notebook. "Danny," he said quietly. "Why are the tiles red?"' },
  { id: 'o5', scene: 'outside', kind: 'narration', text: 'Daniel closed the notebook and put a hand on his brother\'s shoulder. He steered him across the red crosswalk, under the cameras, past the bronze man pointing the way back.' },
  { id: 'o6', scene: 'outside', kind: 'dialogue', speaker: 'daniel', text: '"Don\'t worry about the tiles," he said. "Just focus on the hair."' },
];

export const CANON = Object.fromEntries(CANON_LINES.map((l) => [l.id, l]));

// Text that Draft 3 shows on signs, bands, posters and screens, exactly as it appears there.
export const SCREEN_TEXT = {
  taxLine: 'THEO\'S SCORE - HOUSEHOLD TAX: +18%',
  momNote: 'talk to him',
  lamppost: 'INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY.',
  chant: 'Forty days lost. One rule found. Sharp eyes keep us safe.',
  poster: 'WATCH FOR DANGER',
  posterFull: 'WE ARE WATCHING FOR DANGER',
  hesitation: 'HESITATION NOTED',
  exitSign: (n) => `EXIT ${n}`,
  wellness: 'CIVIC WELLNESS CENTRE',
  exitDaniel: 'DANIEL - 94TH PERCENTILE. TOP WALKER STATUS: REMOVED. HESITATION NOTED.',
  exitTheo: 'THEO - 71ST PERCENTILE. EXTREME IMPROVEMENT. REPEAT UNAUTHORIZED MATERIAL. HESITATION NOTED.',
  exitTrial: 'TRIAL 0417. SURFACE COLOUR. ERROR RATE UNCHANGED. APPROVED.',
  // Two sayings from Draft 3's dialogue that the redesign places in the world as slogans.
  neverTrust: 'Never trust a face',
  beginsClean: 'Every walk begins clean',
};

// How the hallway poster prints SCREEN_TEXT.posterFull: three words large (they read as
// SCREEN_TEXT.poster), and the rest so faint that you only read it if you look properly.
export const POSTER_PARTS = { big: ['WATCH', 'FOR', 'DANGER'], faint: ['WE ARE', 'ING'] };
