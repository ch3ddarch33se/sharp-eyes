// Every word of the Department of Works (src/scenes/town/department.js). All NEW, written for the game:
// to review, except where a line says it comes from the brief or the bible. Papers are dry and true;
// nothing here says what any of it means. Lists are shown in order, one more each time, then round again.

export const SIGNS = {
  name: 'DEPARTMENT OF WORKS', // NEW
  plinth: ['DEPARTMENT OF WORKS', 'CHANGES · TRIALS · RECORDS'], // NEW
  hours: ['OPEN 8 - 6', 'PLEASE TAKE A NUMBER'], // NEW
  serving: ['NOW SERVING', '0002'], // NEW
  reception: 'RECEPTION', // NEW
  staff: 'STAFF ONLY', // NEW
  post: 'INTERNAL POST', // NEW
  chartTitle: 'ERROR RATE · TRIAL 0417 · DAYS 1-60', // NEW
  model: 'THE CITY · COMPLETE', // NEW
};

export const SPEAKER = {
  clerk: 'Clerk', // NEW
  night: 'Night clerk', // NEW
};

export const LABELS = {
  plinth: 'Read the stone', // NEW
  ticket: 'Take a ticket', // NEW
  forms: 'Ask for a form', // NEW
  reply: 'Ask about your form', // NEW
  post: 'Put something in the tube', // NEW
  inner: 'Go through the door', // NEW
  innerNight: 'Try the door', // NEW
  side: 'Try the side door', // NEW
  tin: 'Look at the tin', // NEW
  drawers: 'Pull out a card', // NEW
  bottom: 'Open the bottom drawer', // NEW
  blotter: 'Lift the blotter', // NEW
  chart: 'Look at the chart', // NEW
  phone: 'Look at the telephone', // NEW
  model: 'Look at the model', // NEW
  little: 'Look closely at the little people', // NEW
  margin: 'Read the pencil on the frame', // NEW
  plant: 'Touch the plant', // NEW
  leave: 'Let yourself out', // NEW
};

export const LINES = {
  plinth: [
    'DEPARTMENT OF WORKS. CHANGES · TRIALS · RECORDS. The letters are cut very cleanly.', // NEW
    'The stone is new. There are no names on it, not even the architect\'s.', // NEW
    'Someone has polished it today. You can see yourself in the O of WORKS.', // NEW
  ],
  // The ticket machine always gives the same number.
  ticket: [
    'Your number: 0418. NOW SERVING: 0002.', // NEW
    'Another ticket. 0418.', // NEW
    '0418. The machine seems sure.', // NEW
    'You put the tickets in your pocket. All of them say 0418.', // NEW
  ],
  formsTitle: 'Forms', // NEW
  formsLines: ['The clerk slides three forms across, face up, and a pen on a chain.'], // NEW
  forms: [
    { id: 'concern', label: 'Form C12: A concern about a change', note: 'One box. It is very small.' }, // NEW (brief: Okafor filed a concern)
    { id: 'keep', label: 'Form K3: A request to keep something as it is', note: 'Please state what, and why it should be different from everything else.' }, // NEW
    { id: 'thanks', label: 'Form T1: A note of thanks', note: 'The box for this one is large.' }, // NEW
  ],
  filed: {
    concern: 'You write it down and hand it in. The clerk stamps it without reading it. "Thank you. You\'ll hear tomorrow."', // NEW
    keep: 'You hand it in. The clerk stamps it twice. "Tomorrow. Probably."', // NEW
    thanks: 'The clerk reads it, smiles, and stamps it. "That\'s nice. We don\'t get many."', // NEW
  },
  formsNone: 'The clerk looks at the clock. "We\'re closed. Forms are by day."', // NEW
  waiting: 'The clerk taps the stamp. "Yours is with us. Tomorrow morning."', // NEW
  replyTitle: 'A reply, in a window envelope', // NEW
  reply: ['RECEIVED.', 'THANK YOU.', 'NO ACTION IS REQUIRED.'], // NEW (as the brief asked)
  replySay: ['"There you are."', '"Another one for you. Same as before, I expect."', '"They are always very quick."'], // NEW
  post: [
    'You drop it in. THUNK. It is gone, faster than you could change your mind.', // NEW
    'THUNK. Somewhere in the walls, a long sigh of air.', // NEW
    'THUNK. A capsule comes back a moment later. Empty. Somebody has opened it.', // NEW
  ],
  postNothing: [
    'The tube breathes in, politely. It wants something.', // NEW
    'You put your hand near the hole. It pulls at your sleeve.', // NEW
    'A paper slip on the brass: ALL THINGS RECEIVED.', // NEW
  ],
  inner: [
    'The clerk is up before you reach the handle. "Staff only, I\'m afraid. Do take a form."', // NEW
    '"Through there? Just offices. Very dull. I promise."', // NEW
    '"I\'ll have to ask you to sit down. Then I\'ll have to ask you again."', // NEW
  ],
  innerNight: ['Locked. From this side, anyway.', 'The handle does not move. Behind the glass in it, a faint light.', 'Locked.'], // NEW
  side: ['Locked. A sticker: THIS DOOR IS ALARMED. The sticker is old.', 'Locked. There is a scrape on the step where something has held it open before.', 'Locked. By day, everything is.'], // NEW
  tin: [
    'A paint tin, holding the door open. 0417/60. It is very red.', // NEW
    'Someone has used the last tin as a doorstop. It is the right weight for it.', // NEW
    'The lid is crusted shut. Nobody will need this colour again for a long time.', // NEW
  ],
  // The cards in the drawers, pulled one after another. Every one ends the same way.
  cards: [
    { title: 'TRIAL 0395 · ARMRESTS, PUBLIC BENCHES', lines: ['DURATION: 60 DAYS.', 'NOTICED (HESITATION LOGGED): 41%.', 'SAID SO (TURNED BACK ON A CLEAN LOOP): 0.3%.', 'ERROR RATE UNCHANGED. APPROVED.'] }, // NEW
    { title: 'TRIAL 0402 · NAMES ON DOORS, REMOVED', lines: ['DURATION: 60 DAYS.', 'NOTICED (HESITATION LOGGED): 58%.', 'SAID SO (TURNED BACK ON A CLEAN LOOP): 0.6%.', 'ERROR RATE UNCHANGED. APPROVED.'] }, // NEW
    { title: 'TRIAL 0409 · DRINKING FOUNTAIN, REMOVED', lines: ['DURATION: 60 DAYS.', 'NOTICED (HESITATION LOGGED): 71%.', 'SAID SO (TURNED BACK ON A CLEAN LOOP): 0.4%.', 'ERROR RATE UNCHANGED. APPROVED.'] }, // NEW (brief: the fountain)
    { title: 'TRIAL 0412 · CURTAINS, RESIDENTIAL', lines: ['DURATION: 60 DAYS.', 'NOTICED (HESITATION LOGGED): 33%.', 'SAID SO (TURNED BACK ON A CLEAN LOOP): 0.1%.', 'ERROR RATE UNCHANGED. APPROVED.'] }, // NEW (brief: the Okafor curtains)
    { title: 'TRIAL 0413 · DEADBOLTS, OUTSIDE, AND SLOTS', lines: ['DURATION: 60 DAYS.', 'NOTICED (HESITATION LOGGED): 66%.', 'SAID SO (TURNED BACK ON A CLEAN LOOP): 0.9%.', 'ERROR RATE UNCHANGED. APPROVED.'] }, // NEW (brief: the cell doors)
    { title: 'TRIAL 0417 · SURFACE COLOUR', lines: ['DURATION: 60 DAYS. ONE SHADE A NIGHT.', 'NOTICED (HESITATION LOGGED): 4%.', 'SAID SO (TURNED BACK ON A CLEAN LOOP): 0.2%.', 'ERROR RATE UNCHANGED. APPROVED.'] }, // Draft 3, then NEW
  ],
  cardsDone: ['The drawer goes back to the first card. There are hundreds behind it. You read the ends: APPROVED, APPROVED, APPROVED.', 'You look for one that says anything else. Your fingers get tired first.'], // NEW
  bottom: [
    { title: 'TRIAL 0418 · DIRECTION OF THE STATUE', lines: ['DURATION: 60 DAYS.', 'START: ON APPROVAL OF 0417.', 'NOTICED: -', 'SAID SO: -'] }, // NEW
    { title: 'TRIAL 0419', lines: ['', '(blank)', ''] }, // NEW
    { title: 'TRIAL 0419', lines: ['Still blank. A faint dent in the card, as if somebody wrote on a card above it and pressed hard.'] }, // NEW
  ],
  blotterSay: ['Under the blotter, a typed sheet, flat and very straight.', 'The memo is still there. Nobody has moved it.', 'You put the blotter back exactly as it was. Exactly.'], // NEW
  memo: { title: 'MEMO · TO ALL TRIAL DESKS · RE: 0417', lines: ['OBJECTIVE: CONFIRM NON-REPORTING UNDER STANDARD INCENTIVES.', '', 'Circulate. Do not file.'] }, // bible ("OBJECTIVE: ..."), then NEW
  chart: { title: 'ERROR RATE · TRIAL 0417 · DAYS 1-60', lines: ['A line across sixty days. It does not go up. It does not go down.', 'Pinned beside it, a yellow sheet:', 'IF THE ERROR RATE RISES BY FIVE PERCENT, WITHDRAW THE CHANGE.', 'Under it, in pencil: has never happened'] }, // NEW (bible: a trial is judged by the error rate)
  chartAgain: ['The line is still flat. You check with your thumb.', 'Five percent. You try to picture five people in every hundred, on one morning.', 'has never happened. The pencil is soft. It could be rubbed out.'], // NEW
  phone: [
    'A black telephone. On the dial, a typed card: NIGHT DESK 8181.', // NEW
    'A ring of tea on the desk beside it, and a list: tea at the hour, every hour.', // NEW
    'The receiver is warm.', // NEW
  ],
  model: [
    'A white model of the city, finished. It is one long street. It has no corners. Every house is the same.', // NEW
    'Tiny people on the pavements, hundreds of them, all facing the same way.', // NEW
    'You walk round the table. From the other end it looks exactly the same.', // NEW
  ],
  little: [
    'One of the little people is looking up.', // NEW
    'His face is painted a slightly different white. Or the light is different there.', // NEW
    'He is still looking up. You look up too. Just a ceiling.', // NEW
  ],
  margin: { title: 'Pencil, on the frame of the model', lines: ['it comes where everything is the same.', 'so we decide where.'] }, // NEW (clue same.margin)
  plant: ['Plastic. Dusted.', 'Still plastic.', 'The soil is plastic too.'], // NEW
  // The night clerk, the first time they find the player inside, and after.
  seenFirst: ['"Oh! Oh, goodness. I, er. I didn\'t see you. I\'m going to look at this form now. Very closely."', '"You\'re not here. I\'m making tea. I\'m not here either."'], // NEW
  seenAgain: ['"I\'m sorry. I have to write this one down. It\'s the rules."', '"Again? I really do have to log it. I\'m so sorry."', '"Please go home. I\'ve written it down."'], // NEW
  day: 'Clerk', // NEW
};
