// The crossing painters (src/scenes/props/painters.js): a crew of two who repaint one zebra
// crossing in the morning and another in the afternoon on working days. Every word they say
// or that can be read on their things.

export const SPEAKER = 'Painter'; // NEW

// Their fold-out sign, both faces.
export const SIGN_TOP = 'WET PAINT'; // NEW
export const SIGN_SMALL = 'SURFACE WORKS'; // NEW

// The tins on the cart, read up close. {batch} is the batch number, a little different every
// week; the trial's number is always in front of it.
export const TIN_LABEL = 'Read the tin'; // NEW
export const TIN_BATCH = '0417/{week}'; // NEW (0417: the trial's number)
export const TIN_TEXT = [
  'SURFACE COLOUR {batch}. Stir well. Do not thin.', // NEW
  'SURFACE COLOUR {batch}. Two coats. Same colour both times.', // NEW
  'On the bottom of the tin: RETURN EMPTIES TO LEVEL -2.', // NEW
  'SURFACE COLOUR {batch}. Batch checked. Colour as instructed.', // NEW
];

// When the player walks through the wet paint.
export const WET_LINES = [
  'Oi! That\'s wet!', // NEW
  'Lovely. Now you\'re a crossing too.', // NEW
  'Don\'t worry. I\'ll just do that bit again. And again.', // NEW
  'You\'ll be leaving footprints till Thursday.', // NEW
  'The cones. They\'re orange for a reason.', // NEW
  'Walk it off. Not here, though.', // NEW
  'That\'s the third one today. Is it a game?', // NEW
];

// When the player stands near them while they work.
export const NEAR_LINES = [
  'Mind the edges, they\'re still wet.', // NEW
  'Nearly done. We\'re always nearly done.', // NEW
  'Same crossing as last month. Same colour, they say.', // NEW
  'Check the number on the tin, they tell us. Every tin. Every time.', // NEW
  'New tin every week. Looks the same to me. Not to them.', // NEW
  'Days up here. Nights downstairs. Different brushes.', // NEW
  'Lunch is at twelve. That\'s the best line I paint all day.', // NEW
  'You can watch. Everybody watches. Nobody asks.', // NEW
  'Long strokes. Short ones leave stripes in the stripes.', // NEW
  'Stand back a bit, will you? You\'re in my light.', // NEW
];

// To each other, when the player is close enough to hear.
export const CREW_LINES = [
  'Pass the tray.', // NEW
  'Your turn on the roller.', // NEW
  'Did you check the number?', // NEW
  'Checked it. Same as the sheet.', // NEW
  'That one\'s a bit thin. Go over it.', // NEW
  'Cones next.', // NEW
];

// When the player stands in their way with the cart.
export const EXCUSE_LINES = [
  'Mind your feet. Cart coming through.', // NEW
  'Excuse me. It doesn\'t steer.', // NEW
  'If you could just... thank you.', // NEW
];
