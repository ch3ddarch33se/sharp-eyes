// The things in the street that the player can use: a telephone box, a meal machine, a
// suggestion box, a notice board, a bus stop, a scale and a coin viewer, and the benches.
// Drawn and wired in src/scenes/props/cityToys.js.
//
// Every line here is NEW (written for the game, not from the story documents) unless a comment
// says otherwise: the author should review them. Short, dry, plain, a little wrong. Nothing in
// them explains the city; they only sit in it.
//
// {steps} is the number of steps the player has taken today, {next} the one after it, {kg} a
// weight, {day} the day. Lists are picked from at random, never the same one twice running.

// --- What each thing offers when you look at it ---
export const TOY_LABELS = {
  phone: 'Pick up the phone', // NEW
  vending: 'Choose a meal', // NEW
  suggestion: 'Post a suggestion', // NEW
  notices: 'Read the notices', // NEW
  timetable: 'Read the timetable', // NEW
  bell: 'Ring for the bus', // NEW
  scale: 'Step on the scale', // NEW
  viewer: 'Look through the viewer', // NEW
  sit: 'Sit down', // NEW
};

// --- Words printed on the things themselves ---
export const TOY_SIGNS = {
  phone: 'TELEPHONE', // NEW
  vending: 'CIVIC MEALS', // NEW
  suggestion: 'SUGGESTIONS', // NEW
  notices: 'NOTICES', // NEW
  bus: 'BUS STOP', // NEW
  timetable: 'TIMETABLE', // NEW
  scale: 'KNOW YOUR WEIGHT', // NEW
  viewer: 'VIEWER', // NEW
};

// Who is speaking, for the line at the bottom of the screen.
export const TOY_SPEAKERS = {
  woman: 'A woman', // NEW
  voice: 'The phone', // NEW
  you: 'You', // NEW
  machine: 'Meal machine', // NEW
  box: 'Suggestion box', // NEW
  bus: 'Bus stop', // NEW
  scale: 'Scale', // NEW
};

// --- The telephone box ---
// It rings now and then when you are near. Each call is a few lines; `at` is seconds after you
// pick up, `who` a key of TOY_SPEAKERS ('' is narration).
export const PHONE_CALLS = [
  [
    { at: 0, who: 'woman', text: '{steps}.' }, // NEW
    { at: 1.8, who: 'woman', text: '{next}.' }, // NEW
    { at: 3.8, who: '', text: 'She is counting your steps. She has not missed one.' }, // NEW
  ],
  [
    { at: 0, who: '', text: 'Breathing on the line. Slow and even.' }, // NEW
    { at: 2.2, who: '', text: 'You hold your breath. So does it.' }, // NEW
    { at: 4.4, who: '', text: 'It waits for you to go first.' }, // NEW
  ],
  [
    { at: 0, who: 'voice', text: 'Good morning! One question. Are you happy?' }, // NEW
    { at: 2.4, who: 'voice', text: 'Thank you. Everybody gave the same answer.' }, // NEW
  ],
  [
    { at: 0, who: 'you', text: 'Hello?' }, // NEW
    { at: 1.0, who: 'voice', text: 'Hello?' }, // NEW
    { at: 2.6, who: '', text: 'It is your voice. It is one second late.' }, // NEW
  ],
  [
    { at: 0, who: '', text: 'Silence. A long one.' }, // NEW
    { at: 2.6, who: 'voice', text: 'Installed for your safety.' }, // Draft 3 (the lamppost sign, read aloud)
    { at: 4.2, who: 'voice', text: 'Sleep soundly.' }, // Draft 3
  ],
  [
    { at: 0, who: 'voice', text: 'Is this the house with the blue door?' }, // NEW
    { at: 2.2, who: 'voice', text: 'Sorry. Wrong number. Right street.' }, // NEW
  ],
  [
    { at: 0, who: 'voice', text: 'This is a reminder.' }, // NEW
    { at: 1.8, who: 'voice', text: 'That was the reminder. Have a safe day.' }, // NEW
  ],
  [
    { at: 0, who: '', text: 'Far away, children chanting.' }, // NEW
    { at: 2.0, who: 'voice', text: 'Forty days lost. One rule found.' }, // Draft 3 (the chant)
    { at: 4.0, who: '', text: 'Then someone hangs up for them.' }, // NEW
  ],
];

// Picking it up when it is not ringing.
export const PHONE_DEAD = [
  'Dead line.', // NEW
  'A dial tone, a little too high.', // NEW
  'Nothing. Then, very far away, somebody else puts their phone down.', // NEW
  'No tone. The receiver is warm.', // NEW
  'A recorded voice: "This telephone receives calls only."', // NEW
  'Someone breathing, very faintly. Then the tone.', // NEW
  'The tone stops while you listen, and starts again when you hang up.', // NEW
];

// --- The meal machine ---
// There is only one meal. It is a grey carton.
export const VENDING_LINES = [
  'Whirr. Clunk. A grey carton. The label says LASAGNE.', // NEW
  'Whirr. Clunk. A grey carton. The label says BIRTHDAY CAKE.', // NEW
  'Whirr. Clunk. A grey carton. The label says FRESH GARDEN SALAD.', // NEW
  'Whirr. Clunk. A grey carton. The label says LIKE YOUR MOTHER MADE.', // NEW
  'Whirr. Clunk. A grey carton. The label says SAME AS YESTERDAY.', // NEW
  'Whirr. Clunk. A grey carton. The label says YOUR FAVOURITE.', // NEW
  'Whirr. Clunk. A grey carton. The label says BREAKFAST, LUNCH AND DINNER.', // NEW
  'Whirr. Clunk. A grey carton. The label says MEAL.', // NEW
  'Whirr. Clunk. A grey carton. The label says NEW!', // NEW
];

// --- The suggestion box ---
// First what you hear, then what it says.
export const SUGGESTION_SOUNDS = [
  'You post a blank card. A short shredding noise.', // NEW
  'You post a blank card. It is shredded before it lands.', // NEW
  'You post a blank card. Something inside hums, then stops.', // NEW
];
export const SUGGESTION_THANKS = [
  'THANK YOU. YOUR SUGGESTION HAS BEEN LOGGED.', // NEW (after the kiosk's reply in the bible: "YOUR CONCERN HAS BEEN LOGGED")
  'THANK YOU. WHAT A WONDERFUL SUGGESTION.', // NEW
  'THANK YOU. WE HAD ALREADY THOUGHT OF THAT.', // NEW
  'THANK YOU. SUGGESTIONS ARE UP FOUR PERCENT THIS WEEK.', // NEW
  'THANK YOU. PLEASE DO NOT SUGGEST IT AGAIN.', // NEW
  'THANK YOU. YOUR HANDWRITING HAS BEEN KEPT.', // NEW
  'THANK YOU. NOBODY ELSE WILL READ IT.', // NEW
];

// --- The notice board ---
// One notice each time you look. `days` lists the days it is up (missing: every day).
export const NOTICES = [
  { title: 'TODAY', lines: ['Another {weekday} of the Daily Walk.', 'Every walk begins clean.'] }, // NEW, then bible (the slogan)
  { title: 'FOUND', lines: ['One glove. Left.', 'The owner may collect it at the Wellness Centre.'] }, // NEW
  { title: 'ROOM TO LET', lines: ['Furnished. Curtains included.', 'The last tenant no longer needs it.'] }, // NEW
  { title: 'BOOK CLUB', lines: ['This month: the Civic Handbook, chapter one.', 'Next month: chapter one.'] }, // NEW
  { title: 'CHOIR CANCELLED', lines: ['Please go on singing at home.', 'Quietly.'] }, // NEW
  { title: 'WELL DONE, STREET B', lines: ['No incidents this week.', 'No incidents any week.'] }, // NEW
  { title: 'FOR SALE', lines: ['One telescope, hardly used.', 'Has seen enough.'] }, // NEW
  { title: 'CAT MISSING', lines: ['Grey. Answers to nothing.', 'If seen, please report him at any kiosk.'] }, // NEW
  { title: 'A REMINDER', lines: ['Gatherings of more than three', 'are a lovely idea, and not allowed.'] }, // NEW
  { title: 'WELCOME', lines: ['To everybody new on the street.', 'There is nobody new on the street.'], days: [1] }, // NEW
  { title: 'THANK YOU', lines: ['To whoever left the flowers.', 'They have been removed for you.'], days: [2] }, // NEW
  { title: 'NO NOTICES TODAY', lines: ['Please continue to read this one.'], days: [3] }, // NEW
];
export const NOTICE_FOOTERS = [
  'Notices are taken down after seven days.', // NEW
  'All notices are approved.', // NEW
  'Please do not pin anything over this notice.', // NEW
  'This board is cleaned every night.', // NEW
  'Read once. Then walk on.', // NEW
  'Handwritten notices are not accepted.', // NEW
];

// --- The bus stop ---
// The timetable: every route goes OUT OF TOWN, and every bus is on time. (The bus does come:
// src/scenes/props/traffic.js.)
export const BUS_ROUTES = ['1  OUT OF TOWN', '2  OUT OF TOWN (VIA THE SQUARE)', '3  OUT OF TOWN (EXPRESS)', '4  OUT OF TOWN (STOPPING)', '5  OUT OF TOWN (LAST)']; // NEW
export const BUS_STATUS = ['ON TIME', 'ON TIME', 'DUE', 'DUE {time}', 'EVERY FEW MINUTES', 'ARRIVING']; // NEW
export const BUS_TIMES = ['06:52', '06:58', '07:04', '07:11', '07:16', '07:23', '07:29']; // NEW
export const BUS_FOOTERS = [
  'Buses run on time. So do you.', // NEW
  'Tickets from the machine only. 60 credits.', // NEW
  'Please face the front for the whole journey.', // NEW
  'Every bus comes back.', // NEW
  'The next bus is the one after this one.', // NEW
  'Sit, and keep your eyes on the road.', // NEW
];
export const BUS_BELL = [
  'Ding. The driver has been told you are waiting.', // NEW
  'Ding. Your bus is already on its way round.', // NEW
  'Ding. Thank you for waiting. Please continue.', // NEW
  'Ding. Somewhere, a bus slows down a little.', // NEW
  'Ding. Your place in the queue is first, and also last.', // NEW
  'Ding. Please do not ring again. It has been heard.', // NEW
];

// --- The scale ---
// It says your weight (a little different each time), then something kind.
export const SCALE_WEIGHT = [
  '{kg} kilograms.', // NEW
  'You weigh {kg} kilograms.', // NEW
  '{kg} kilograms. Recorded.', // NEW
];
export const SCALE_KIND = [
  'Perfectly average. Well done.', // NEW
  'Exactly what we expected.', // NEW
  'Your neighbours weigh the same. Isn\'t that nice?', // NEW
  'You are well within the band.', // NEW
  'Lighter than yesterday. Or heavier. Either is fine.', // NEW
  'A healthy citizen is a happy citizen.', // NEW
  'Your posture has been noted. Kindly.', // NEW
];

// --- The coin viewer at the edge of the square ---
// It is pointed at a window across the way and will not turn.
export const VIEWER_TITLE = 'THROUGH THE VIEWER'; // NEW
export const VIEWER_VIEWS = [
  ['A kitchen. A man eats from a grey carton.', 'He does not look up.'], // NEW
  ['An empty room. One chair, turned to face the window.'], // NEW
  ['Somebody in the window is looking back at you', 'through a viewer of their own.'], // NEW
  ['A family on a sofa, watching the news.', 'Nobody has moved since you started looking.'], // NEW
  ['A calendar on the wall.', 'Every day is crossed out, including tomorrow.'], // NEW
  ['A woman ironing the same shirt.', 'She has been ironing it a while.'], // NEW
  ['The curtains are closed.', 'A hand on the inside is holding them shut.'], // NEW
  ['The window is painted on the wall.', 'It is a very good painting.'], // NEW
];
export const VIEWER_SMALL = [
  'The coin comes back.', // NEW
  'The viewer will not turn.', // NEW
  'Time is up. It was not much time.', // NEW
];
