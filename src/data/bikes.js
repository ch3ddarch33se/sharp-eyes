// The city bicycles: what the racks say, what taking one says, and what the wristband says
// about a journey afterwards. Drawn and wired in src/scenes/props/bikes.js.
//
// Every line here is NEW (written for the game, not from the story documents): the author should
// review them. Dry, polite, a little too interested.
//
// In the journey lines {from} and {to} are the names of the racks nearest the start and the end
// (from BIKE_RACKS in src/scenes/town/townPlan.js, in capitals), {min} the minutes it took.

export const BIKE_LABELS = {
  take: 'Take a bicycle (2 credits)', // NEW
  takeFree: 'Take a bicycle', // NEW (already paid for today)
  takeAgain: 'Take the bicycle', // NEW (one you left standing)
  takeOld: 'Take the old bicycle', // NEW
  getOff: 'Get off', // NEW
  readSign: 'Read the sign', // NEW
};

export const BIKE_PRICE = 2;

// The small sign on a post at every rack.
export const RACK_SIGN = 'CITY BICYCLES. 2 CREDITS. YOUR JOURNEY IS RECORDED FOR YOUR CONVENIENCE.'; // NEW
export const RACK_SIGN_TITLE = 'CITY BICYCLES'; // NEW
export const RACK_SIGN_LINES = [
  '2 CREDITS. VALID UNTIL MIDNIGHT.', // NEW
  'YOUR JOURNEY IS RECORDED FOR YOUR CONVENIENCE.', // NEW
  'PLEASE RETURN EVERY BICYCLE TO ANY RACK. BICYCLES NOT RETURNED ARE RETURNED.', // NEW
];

// When the player has not got 2 credits. One of these, at random.
export const BIKE_REFUSED = [
  'The lock stays shut. The little screen says 2 CREDITS, and then, kindly, NOT TODAY.', // NEW
  'The rack beeps twice. Not enough credits. The bicycle seems to understand.', // NEW
];

// Paying: the lock lets go.
export const BIKE_PAID = 'The lock lets go with a click. 2 credits. The rest of the day is free.'; // NEW

// Who speaks the journey lines in the caption.
export const WRISTBAND = 'Wristband'; // NEW

// Said after getting off a city bicycle (at most once every few minutes).
export const JOURNEY_LINES = [
  'JOURNEY RECORDED: {from} TO {to}. {min} MINUTES. THIS IS LONGER THAN MOST.', // NEW
  'JOURNEY RECORDED: {from} TO {to}. {min} MINUTES. THANK YOU FOR CYCLING.', // NEW
  'JOURNEY RECORDED: {from} TO {to}. {min} MINUTES. MOST PEOPLE GO STRAIGHT THERE.', // NEW
  'JOURNEY RECORDED: {from} TO {to}. {min} MINUTES. AN INTERESTING ROUTE.', // NEW
  'JOURNEY RECORDED: {from} TO {to}. {min} MINUTES. NOTED.', // NEW
];
// When the journey started and ended at the same rack.
export const JOURNEY_ROUND = [
  'JOURNEY RECORDED: {from} TO {to}. {min} MINUTES. YOU HAVE ARRIVED WHERE YOU STARTED.', // NEW
  'JOURNEY RECORDED: {from} TO {from}. {min} MINUTES. A ROUND TRIP. FOR EXERCISE, WE ASSUME.', // NEW
];
// Under a minute.
export const JOURNEY_SHORT = 'JOURNEY RECORDED: {from} TO {to}. UNDER A MINUTE. WALKING IS ALSO FREE.'; // NEW

// The old green bicycle: no plate, no lock, no record.
export const OLD_BIKE_FIRST = 'No lock. No number. Somebody oiled the chain not long ago.'; // NEW

// The first time on a bicycle: what it can do. {forward} {jump} and the rest are the keys.
export const BIKE_HOW = '{forward} to pedal, {back} to brake. {jump} to jump. Hold {wheelie} for a wheelie, or {crouch} to skid. {bell} rings the bell.'; // NEW

// The wristband, when the front wheel has been in the air for a while (now and then, not always).
export const ONE_WHEEL = [
  'A BICYCLE HAS TWO WHEELS. BOTH ARE PROVIDED FOR YOUR USE.', // NEW
  'YOUR FRONT WHEEL HAS LEFT THE ROAD. THIS HAS BEEN NOTED.', // NEW
  'PLEASE RETURN THE FRONT WHEEL TO THE GROUND. THANK YOU FOR YOUR BALANCE.', // NEW
];

// What somebody says when you ride into them. Nobody is hurt.
export const BUMPED = [
  'Oi! There is a bell on that thing.', // NEW
  'Mind where you are going. Everybody else does.', // NEW
  'I am fine. I am fine. It only looked sore.', // NEW
  'That goes on your record, you know. Not mine. Yours.', // NEW
  'Slow down. There is nowhere to be in a hurry to.', // NEW
];
