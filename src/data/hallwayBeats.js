// The scripted walk: what happens on each loop of the canon morning (build brief,
// "Hallway beats"). Keyed by loop number. Words come from src/data/canon.js by id, so
// nothing here restates the story; this file only says when each line plays.
//
// anomaly        id from anomalies.js, or none for a clean loop
// events         things that happen during the loop:
//   at: 12        when the player has walked this many metres into the loop
//   when: ...     'notice' (Daniel is near the anomaly and facing it, or turns back),
//                 'walkerNear', 'turn' (the player turns round to go back)
//   orTurn: true  an `at` event that also fires if the player turns back first
//   caption       a line shown while the player keeps walking
//   scene         steps played with the player held in place:
//                   { say: id }        a line the player reads and dismisses
//                   { caption: id }    a line that does not wait
//                   { fx: name, arg }  something the hallway does (see FX in hallway.js)
//                   { wait: seconds }
// afterCorrect   lines that must have been shown once the loop is passed correctly; any the
//                player has not seen yet play right after the lights blink, in this order.

export const HALLWAY_BEATS = {
  0: {
    objective: 'loopZero',
    events: [
      { at: 0, scene: [{ say: 'h0a' }, { say: 'h0b' }] }, // a breath at the door, then walk
      { at: 4.5, caption: 'h0d' },
      { when: 'walkerNear', caption: 'h0e' },
      { at: 13.5, caption: 'h0f' },
      { at: 19, caption: 'h0g' },
    ],
    afterCorrect: ['h0a', 'h0b', 'h0d', 'h0e', 'h0f', 'h0g', 'h0c'],
  },

  1: {
    anomaly: 'hair',
    objective: 'decide',
    events: [{ when: 'notice', caption: 'h1a' }],
    afterCorrect: ['h1a', 'h1b', 'h1c'],
  },

  2: {
    events: [
      { at: 5, scene: [{ fx: 'theoLook', arg: 'wander' }, { caption: 'h2b' }], hold: false },
      { at: 13, scene: [{ fx: 'theoBand' }, { caption: 'h2c' }], hold: false },
    ],
    afterCorrect: ['h2b', 'h2c', 'h2a'],
  },

  3: {
    anomaly: 'crookedFrame',
    aimTheo: { line: 'h3a' }, // the player must aim Theo at the frame before turning back
    events: [{ when: 'turn', caption: 'h3b' }],
    afterCorrect: ['h3a', 'h3b'],
  },

  4: {
    events: [
      {
        at: 12.6, // halfway
        scene: [
          { fx: 'theoStop' },
          { fx: 'theoLook', arg: 'floor' },
          { fx: 'lookAt', arg: 'theo' },
          { say: 'h4a' },
          { say: 'h4b' },
          { say: 'h4c' },
          { fx: 'notebook', arg: 'grid' },
          { say: 'h4d' },
          { fx: 'notebook', arg: 'match' },
          { say: 'h4e' },
          { fx: 'overlayHide' },
          { say: 'h4f' },
          { fx: 'theoGo' },
          { fx: 'theoLook', arg: null },
          { fx: 'noLookDown' },
          { fx: 'lookAt', arg: 'forward' },
          { caption: 'h4g' },
        ],
      },
    ],
    afterCorrect: ['h4a', 'h4b', 'h4c', 'h4d', 'h4e', 'h4f', 'h4g'],
  },

  5: {
    anomaly: 'looseHandle',
    events: [
      { when: 'notice', caption: 'h5a' },
      { when: 'turn', scene: [{ caption: 'h5b' }, { caption: 'h5c' }, { caption: 'h5d' }], hold: false },
    ],
    afterCorrect: ['h5a', 'h5b', 'h5c', 'h5d'],
  },

  6: {
    events: [
      {
        when: 'walkerNear',
        scene: [
          { fx: 'walkerPause' },
          { fx: 'theoLook', arg: 'walker' },
          { fx: 'lookAt', arg: 'walker' },
          { say: 'h6a' },
          { say: 'h6b' },
          { say: 'h6c' },
          { say: 'h6d' },
          { fx: 'walkerGo' },
          { say: 'h6e' },
          { fx: 'theoLook', arg: null },
          { fx: 'lookAt', arg: 'forward' },
        ],
      },
    ],
    afterCorrect: ['h6a', 'h6b', 'h6c', 'h6d', 'h6e'],
  },

  7: {
    events: [
      {
        at: 10.6, // beside the fourth poster
        scene: [
          { fx: 'poster', arg: false },
          { wait: 0.9 },
          { fx: 'poster', arg: true },
          { say: 'h7a' },
          { say: 'h7b' },
          { fx: 'overlayHide' },
        ],
      },
      { at: 16.4, caption: 'h7c' }, // the patched wall between the fifth and sixth doors
    ],
    afterCorrect: ['h7a', 'h7b', 'h7c'],
  },

  8: {
    choice: true,
    events: [
      { at: 0.3, caption: 'h8a' },
      {
        at: 9,
        orTurn: true,
        scene: [
          { fx: 'tilesRed' },
          { say: 'h8b' },
          { say: 'h8c' },
          { say: 'h8d' },
          { say: 'h8e' },
          { fx: 'bandHesitation' },
          { say: 'h8f' },
          { say: 'h8g' },
          { fx: 'choiceOpen' },
        ],
      },
    ],
    forwardLine: 'h8h', // shown when the player commits to walking on
  },
};

// Tuning for the walk. Numbers only; no story text.
export const WALK_RULES = {
  hesitationSeconds: 7, // standing still this long makes the band blink HESITATION NOTED
  falseExitAfterResets: 5, // "many resets": the next loop offers the false exit
  falseExitAfterChoiceSeconds: 25, // "long hesitation" at the loop-eight choice
  tileRed: '#c3271c', // red like a stop sign (how the tiles look once Daniel sees them)
  notebookSquares: 58, // dozens, one for every walk
};
