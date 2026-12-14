// Words the game itself shows that are NOT from Draft 3: rules, hints, prompts and
// credits. Kept apart from canon.js so story text and helper text never get mixed up.

// The three rules, exactly as the build brief gives them (title screen and wristband).
export const RULES = [
  'Memorize loop zero. Something different: turn back. Same: keep walking.',
  'Turning back on a clean loop is how you report. It looks exactly like failing.',
  "Your score is your family's taxes.",
];

export const OBJECTIVES = {
  // Before and after the hallway
  kitchenBill: 'Look at the bill on the fridge.',
  kitchenLeave: 'Leave for the morning walk: go to the door.',
  listen: 'Daniel explains the walk. Press E for the next line.',
  street: 'Walk Theo to the hallway entrance, at the end of the street.',
  scan: 'Scan your wristband at the post by the students\' door.',
  enter: "Go to the students' door.",
  outside: '',
  // In the hallway
  loopZero: 'Loop zero. Memorize it, then walk on round the far corner.',
  decide: 'Something different from loop zero: turn back. Same: keep walking.',
  aimed: 'Theo has seen it. Turn back.',
  helpAnomaly: 'Theo sees something different. Turn back.',
  helpClean: 'Theo sees nothing different. Keep walking.',
  choice: 'Keep walking, or turn back.',
  exit: 'EXIT 8. Walk out.',
};

export const PROMPTS = {
  aimTheo: 'Aim Theo at the crooked frame',
  continue: 'continue',
  bill: 'Look at the bill',
  door: 'Leave for the morning walk',
  talkTheo: 'Talk to Theo',
  talkKid: 'Talk to a second grader',
  kiosk: 'Use the Civic Kiosk',
  scan: 'Scan wristbands',
  takeHand: "Take Theo's hand",
};

// Small helper captions in the game's own voice (shown in a plain style, not as story).
export const HINTS = {
  billFirst: 'The tax bill is still on the fridge.',
  scanFirst: 'Scan your wristband first: the post beside the door.',
  answerTheo: 'Type what you tell him.',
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

// Words on signs and screens that Draft 3 does not give. Kept as plain as possible.
export const SIGNS = {
  kiosk: 'CIVIC KIOSK', // the brief's name for it
  entrance: 'DAILY WALK', // the brief's name for the walk
  studentsDoor: 'STUDENTS', // NEW
  adultsDoor: 'ADULTS', // NEW
  scanned: 'SCANNED', // NEW (wristband, at the entrance)
  day1: 'DAY 1', // the tile comparison after the ending
  today: 'TODAY',
};

// The typed answer to Theo's question, outside.
export const ASK = {
  question: '"Why are the tiles red?"', // his words from Draft 3, shown above the text box
  placeholder: 'Type what you tell him…',
  skip: 'Say nothing',
};

// The box for typing to a character. Each character's own placeholder is in their file.
export const TALK = {
  placeholder: 'Type what you say…',
  leave: 'Leave',
};

export const MENU = {
  playAgain: 'PLAY AGAIN',
  tryAgain: 'WALK AGAIN',
  title: 'TITLE SCREEN',
  resume: 'CLICK TO PLAY',
  clickToPlay: 'Click to play',
  paused: 'PAUSED',
  lowGraphics: 'Low graphics mode switched on to keep things smooth.',
  fault: 'Something went wrong and the game had to stop.',
  reload: 'START AGAIN',
};
