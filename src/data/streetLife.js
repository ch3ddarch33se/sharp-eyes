import { SCREEN_TEXT } from './canon.js';

// What people in the street say where the player can overhear them (src/scenes/props/cityLife.js).
// Nobody says these to the player: they are said near the player, to each other.
// Every line is NEW (written for the game, to review) unless it says otherwise.
// Voice: polite, tired, a little wrong. Nobody explains anything. Nobody names the bronze man.

// Who the line at the bottom of the screen says is speaking.
export const SPEAKERS = {
  class: 'second graders', // Draft 3 (the chant's speaker)
  child: 'Second grader', // NEW
  teacher: 'Teacher', // NEW
  citizen: 'Citizen', // NEW
  worker: 'Worker', // NEW
  counter: 'Man with a clipboard', // NEW
};

// The chant under the statue.
export const CHANT = SCREEN_TEXT.chant; // Draft 3

// The class between chants, to each other.
export const KID_LINES = [
  'My band went green twice yesterday.', // NEW
  'Mine blinked. Blinking is good, I think.', // NEW
  'He is pointing at the door. He always points at the door.', // NEW
  'I said it loudest. Miss heard.', // NEW
  'My brother does the big walk. He never turns round.', // NEW
  'Don\'t look at the camera. Look at it with sharp eyes.', // NEW
  'I can say it backwards. Safe us keep eyes sharp.', // NEW
  'When I\'m big I\'ll be top percentile.', // NEW
  'There was a hair on my desk and I told.', // NEW
  'Is it forty days or forty-one?', // NEW
];

// The teacher, to the class.
export const TEACHER_LINES = {
  start: 'Line up, please. All together this time.', // NEW
  end: 'Lovely. Nearly together. Five minutes.', // NEW
  chatter: [
    'Not so close to the plinth, please.', // NEW
    'Hands down. We don\'t point at people.', // NEW
    'Eyes where they should be, everyone.', // NEW
  ],
};

// Little groups on the pavement, to each other. They stop when the player comes close.
export const GROUP_LINES = [
  'Lovely morning. Same as yesterday.', // NEW
  'She came back from the Centre ever so rested.', // NEW (bible: the Wellness Centre)
  'Ninety-first, she told me. Ninety-first.', // NEW (bible: percentiles)
  'I keep my eyes down and I sleep soundly.', // NEW (Draft 3: SLEEP SOUNDLY)
  'Have you done your walk yet? I\'m doing mine after this.', // NEW
  'They painted the crossing again. Redder, I think.', // NEW (Draft 3: the red crosswalks; bible: a shade redder)
  'Is it Tuesday? It feels like a Tuesday.', // NEW
  'Our street has a new camera. Very reassuring.', // NEW (Draft 3: cameras on lampposts)
  'He used to live at the end. No, the other end.', // NEW
  'I don\'t mind the cameras. I\'ve nothing to hide.', // NEW
];

// The workers, when the player passes.
export const WORKER_LINES = [
  'Fresh coat. Same colour.', // NEW
  'Mind the paint. It never quite dries.', // NEW
  'Third time this week.', // NEW
];

// THE CHIME: if the player keeps walking while everyone stands still.
export const CHIME_LINES = [
  'You didn\'t stop.', // NEW
  'Everyone stops for the chime.', // NEW
];

// THE MOVERS: the person who watches them from across the street.
export const MOVERS_LINES = [
  'I didn\'t see whose house it was.', // NEW
  'Nobody lived there. I\'m nearly sure.', // NEW
];

// THE COUNT: windows, counted out loud. A different number every time.
export const COUNT_NUMBERS = ['Forty-one', 'Thirty-eight', 'Forty-four', 'Forty', 'Thirty-nine', 'Forty-three']; // NEW
export const countLine = (n) => `${n} windows.`; // NEW
export const COUNT_AGAIN = 'No. Again.'; // NEW

// When somebody notices what the player is doing (src/scenes/props/cityLife.js, react()).
// Said near the player, half to them. Polite, a little too interested.
export const REACT_LINES = {
  crawl: [
    'Did you drop something?', // NEW
    'Are you looking for something down there?', // NEW
    'Up you get. The pavement is for walking.', // NEW
    'There\'s nothing down there. They clean it every night.', // NEW
  ],
  run: [
    'Careful!', // NEW
    'Is something the matter?', // NEW
    'Nobody runs here. It worries people.', // NEW
  ],
  road: [
    'The crossing is just there.', // NEW
    'You\'re in the road, love.', // NEW
    'Off the road, please. Somebody will see.', // NEW
  ],
  close: [
    'Can I help you?', // NEW
    'You\'re standing very close.', // NEW
    'Do I know you? I feel I should know you.', // NEW
  ],
};

// When somebody who walked along with the player goes back to their own day.
export const FOLLOW_DONE = [
  'Well. This is me. Mind how you go.', // NEW
  'I should get on. People will wonder.', // NEW
  'That\'s far enough for me. Good luck with it.', // NEW
];
