// The staff car park behind Processing (src/scenes/town/staffCarPark.js). Every word that can be
// read or heard there. Lists are used in order, one more each time.

// --- Signs -----------------------------------------------------------------------------------------
export const SIGN_ENTRANCE = ['STAFF CAR PARK', 'CIVIC SAFETY PROCESSING']; // NEW
export const SIGN_BAYS = 'RESERVED'; // NEW: painted in every bay, all thirty
export const SIGN_SHELTER = ['SMOKING SHELTER']; // NEW
export const SIGN_HUT = 'ATTENDANT'; // NEW
export const SIGN_MACHINE = ['PAY HERE', 'NO CHANGE GIVEN']; // NEW
export const SIGN_GATE = ['STAFF ENTRANCE', 'BANDS TO THE READER']; // NEW
export const SIGN_SKIP = 'CONFIDENTIAL WASTE'; // NEW
export const SIGN_SLOW = 'SLOW'; // NEW: painted on the aisles
export const SIGN_PATH = 'NO PUBLIC RIGHT OF WAY'; // NEW: on the fence by the back path

// --- Things to use ------------------------------------------------------------------------------
export const LABELS = {
  ticket: 'Take a ticket', // NEW
  barrier: 'Wave at the barrier', // NEW
  logbook: 'Read the logbook', // NEW
  screen: 'Look at the screen', // NEW
  shelter: 'Stand in the shelter', // NEW
  shelterWith: 'Stand with them', // NEW
  trees: 'Look at the trees', // NEW
  page: 'Take a page', // NEW
  windows: 'Look up at the windows', // NEW
  reader: 'Touch the reader', // NEW
  hole: 'Crawl through', // NEW
  mug: 'Look at the mug', // NEW
};

export const TICKET = [
  { kind: 'screen', title: 'PAY HERE', lines: ['YOU HAVE BEEN PARKED FOR 0 MINUTES.', 'TO PAY: 0.00', 'THANK YOU.'] }, // NEW
  { kind: 'screen', title: 'PAY HERE', lines: ['YOU HAVE BEEN PARKED FOR 0 MINUTES.', 'YOU HAVE NOT BEEN PARKED.', 'THANK YOU FOR YOUR PATIENCE.'] }, // NEW
  { kind: 'screen', title: 'PAY HERE', lines: ['YOU HAVE BEEN PARKED FOR 0 MINUTES.', 'PLEASE STAY AS LONG AS YOU LIKE.', 'YOU WILL BE CHARGED FOR NONE OF IT.'] }, // NEW
  { kind: 'screen', title: 'PAY HERE', lines: ['YOU HAVE BEEN PARKED FOR 0 MINUTES.', 'IS THAT RIGHT?', 'PRESS ANY BUTTON IF IT IS RIGHT.', 'There are no buttons.'] }, // NEW
];

export const BARRIER = [
  'The barrier lifts for you. It would have anyway.', // NEW
  'It lifts. It comes down. It does not need you for any of it.', // NEW
  'Up. Down. The barrier waves back, in its way.', // NEW
];

export const LOGBOOK = [
  { kind: 'paper', title: 'ATTENDANT\'S LOG', lines: ['06:00 ALL PRESENT', '07:00 ALL PRESENT', '08:00 ALL PRESENT', 'Every line in the same handwriting. The pen is still here, cap on.'] }, // NEW
  { kind: 'paper', title: 'ATTENDANT\'S LOG', lines: ['An older page: 06:00 cold. 07:00 the van again. 08:00 nobody in bay 14 today.', 'Then, from one day to the next: ALL PRESENT.'] }, // NEW
  { kind: 'paper', title: 'ATTENDANT\'S LOG', lines: ['The last page is filled in to the end of next month.', 'ALL PRESENT, ALL PRESENT, ALL PRESENT.'] }, // NEW
];
export const SCREEN = [
  'A small screen shows the car park from above. Thirty grey cars. In bay 14 there is one more.', // NEW
  'The screen shows the hut, from outside. There is somebody standing in it, looking at a screen. You wave. They do not.', // NEW
  'The screen shows the car park. It is a minute behind. You watch yourself come in.', // NEW
];
export const MUG = [
  'A mug of tea, full, with a skin on it. The handle faces the door, for whoever comes in.', // NEW
  'The tea is still there. It has not gone down at all.', // NEW
  'A mug that says WORLD\'S MOST ATTENTIVE. It is very clean on the outside.', // NEW
];

export const SHELTER_EMPTY = [
  'A smoking shelter. Not one cigarette end on the ground. Not one.', // NEW
  'A sign on the post: BREAKS: 11 MINUTES.', // NEW
  'The bench is dry even when it rains. Nobody sits on it.', // NEW
];
export const SHELTER_WAIT = { text: 'You stand with them for eleven minutes. Nobody smokes. Nobody talks. At the end of it they all go in together, as if somebody had called them.', minutes: 11 }; // NEW
export const SMOKERS_SPEAKER = 'Somebody on a break'; // NEW
export const SMOKERS = [
  'Lovely day for it.', // NEW
  'Nine minutes left.', // NEW
  'We don\'t smoke. It\'s just what the shelter is called.', // NEW
  'Back in in a minute. Well. In six.', // NEW
];

export const TREES = [
  'A row of trees. You look from one to the next. The same branch, the same knot, the same bird-shaped gap.', // NEW
  'Each tree has a little tag on a wire: SPECIMEN 1. They all say SPECIMEN 1.', // NEW
  'The wind moves them all the same way at the same moment.', // NEW
];

// The skip behind the building: what is left of the old library.
export const PAGES = [
  { kind: 'old', title: 'A page, spine cut', lines: ['"Everybody in the village knew the way to the sea, and so nobody ever wrote it down."'] }, // NEW (made up)
  { kind: 'old', title: 'A page, spine cut', lines: ['"She counted the doors in her street, and on Tuesday there was one more."'] }, // NEW (made up)
  { kind: 'old', title: 'A page, spine cut', lines: ['"The map was right in every detail, which is how they knew it was not of this town."'] }, // NEW (made up)
  { kind: 'old', title: 'A page, spine cut', lines: ['"Look up, said his grandmother; the sky is the only thing they have not managed to tidy."'] }, // NEW (made up)
];
export const PAGES_SHRED = 'Under the books, shredded paper, fine as hay. Every strip has a little of a word on it.'; // NEW

export const WINDOWS = [
  'Every window lit. Behind each one somebody sits at a desk. Then, all at once, every one of them stands up.', // NEW
  'They stand for a moment, all facing the same way. Then they sit down again, all at once.', // NEW
  'You look up. Somebody in a window looks down at you. Then everybody does.', // NEW
];

export const READER = [
  'The reader blinks red. It does not know you. It sounds sorry about it.', // NEW
  'Red. A small voice inside it says: SEE YOU TOMORROW.', // NEW
  'Red again. Somebody has scratched LOOK UP on the plastic, and somebody has scratched it out.', // NEW
];
export const HOLE_IN = 'You crawl through the hole under the fence. The other side is all weeds and rails.'; // NEW
export const HOLE_OUT = 'You crawl back into the car park. The grey cars have not moved.'; // NEW
