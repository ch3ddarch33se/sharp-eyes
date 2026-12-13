// Words the game itself shows that are NOT from Draft 3: rules, hints, prompts and
// credits. Kept apart from canon.js so story text and helper text never get mixed up.

// The three rules, exactly as the build brief gives them (title screen and wristband).
export const RULES = [
  'Memorize loop zero. Something different: turn back. Same: keep walking.',
  'Turning back on a clean loop is how you report. It looks exactly like failing.',
  "Your score is your family's taxes.",
];

export const OBJECTIVES = {
  loopZero: 'Loop zero. Memorize it, then walk to the far end.',
  decide: 'Something different from loop zero: turn back. Same: keep walking.',
  aimed: 'Theo has seen it. Turn back.',
  helpAnomaly: 'Theo sees something different. Turn back.',
  helpClean: 'Theo sees nothing different. Keep walking.',
  choice: 'Keep walking, or turn back.',
};

export const PROMPTS = {
  aimTheo: 'Aim Theo at the crooked frame',
  continue: 'continue',
};

// Small helper captions in the game's own voice (shown in a plain style, not as story).
export const HINTS = {
  firstReset: 'EXIT 0. That was the wrong choice: the counter went back to zero.',
  theoNotSeen: "Theo hasn't seen it yet. Look at the crooked frame on the wall and press E.",
  theoPoints: 'Theo tugs your hand. He is looking at something.',
  theoClean: 'Theo looks down the hallway and keeps walking.',
};

// The loop-eight choice, built from the rules above.
export const CHOICE = {
  forward: { label: 'Keep walking', note: 'A clean loop. Your score is safe.' },
  back: { label: 'Turn back', note: RULES[1] },
  reminder: RULES[2],
};

// Lowered into the band when the lights blink.
export const BAND = {
  ding: 'DING',
  theoTag: "THEO'S BAND",
};
