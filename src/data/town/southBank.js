// The words over the canal (src/scenes/town/southBank.js) and in the passage by South Road
// (src/scenes/town/cut.js). Everything here is NEW: to review. No lampposts stand over there, so
// nothing is printed about it and nobody in an office has ever said its name.

export const CUT = {
  seller: 'Somebody in a long coat', // NEW
  calls: [
    'Psst. No. Don\'t look like that. Look like you\'re lost.', // NEW
    'I\'ve got something you\'ll wish you hadn\'t bought.', // NEW
    'Two credits and a short walk.', // NEW
  ],
  counter: [
    'Four hundred and three. Four hundred and four.', // NEW
    'Fed it. They fed it, and it stayed. Four hundred and nine.', // NEW (bible: bait corridors)
    'You\'re in my light. You\'re in my wall.', // NEW
    'Seven hundred and... was that a duck?', // NEW
  ],
  bins: { label: 'Look in the bins', lines: ['Cartons, flattened, all the same way up.', 'A left shoe. You look for the right one for longer than you meant to.'] }, // NEW
  wall: { label: 'Read the wall', title: 'On the wall', lines: ['THEY COUNT US EVERY MORNING', 'WHO COUNTS THEM', '(underneath, smaller, in chalk:)', 'me. 712'] }, // NEW
  puddle: { label: 'Look in the puddle', lines: ['Sky, two roofs, and you, the wrong way up. It has not rained this week.', 'It is still there. Nobody has told it to dry.'] }, // NEW
};

export const BANK = {
  pump: { label: 'Work the pump', lines: ['Three dry coughs, and then water, so cold it tastes of nails.', 'It runs for a while after you have stopped.'] }, // NEW
  crateCalls: [
    'IT CAME BY ITSELF! THEY ONLY LEFT THE DOOR OPEN!', // NEW (bible)
    'SIXTY DAYS! THEN IT\'S YOUR KITCHEN!', // NEW (bible: trials)
    'SOUP IS A FREEDOM!', // NEW
    'ASK THEM WHO THE MADMAN WAS!', // NEW (bible)
    'DUCKS, MY FRIENDS! DUCKS HAVE NEVER BEEN ASKED!', // NEW
    'IF WE ALL GO WRONG TOGETHER, IT ISN\'T WRONG, IT\'S A NUMBER!', // NEW (bible: the error rate)
  ],
  fireCalls: ['There\'s room on the sofa. There\'s always room on the sofa.', 'They\'ll be along.', 'I kept the light on in the ward, you know. Nobody asked me to.'], // NEW
  bridgeCalls: ['There it goes. Same leaf.', 'You won\'t find a lamppost over there. I\'ve looked.'], // NEW
  hooksLook: { label: 'Look at the hooks', lines: ['A row of coat hooks, outside, by a blue door.', 'One umbrella. The rest are waiting.'] }, // NEW
  cinema: {
    board: ['NOW SHOW NG', 'N TH NG'], // NEW
    name: 'PICTURE HOUSE', // NEW
    label: 'Look through the doors', // NEW
    lines: ['Rows of seats, all facing the same way, and a screen that somebody has painted over.', 'On the mat inside, a drift of tickets. ADMIT ONE. ADMIT ONE. ADMIT ONE.'], // NEW
  },
  horse: { label: 'Look at the horse', lines: ['Its paint is coming off in scales. It has been smiling at the same place for years.', 'You push. It does not turn. Somewhere underneath, something nearly does.'] }, // NEW
  arch: {
    home: { label: 'Look inside', lines: ['A bed, made. A shelf of jars, and every jar has a different lid.', 'A calendar with the days crossed off. The crosses stop in spring and start again in autumn.'] }, // NEW
    shop: { label: 'Look at the bench', lines: ['Wristbands, a dozen of them, with their backs off.', 'One of them is still blinking. HESITATION NOTED. HESITATION NOTED.'] }, // NEW (bible: the band; "HESITATION NOTED")
    nine: { label: 'Listen at the shutter', lines: ['Somebody on the other side is listening too.', 'A very small click, like a pen.'] }, // NEW
    four: { label: 'Look at the bricks', lines: ['Bricks. Damp ones. One of them is not quite in line.'] }, // NEW
    posters: { label: 'Read what is left of the posters', title: 'On the bricked-up arch', lines: ['LOOK UP!', 'MIND YOUR SURROUNDINGS', '(pasted over, then scratched through)', 'EVERY WALK BEGINS CLEAN'] }, // bible: the two slogans
  },
  panels: { label: 'Look at the stacks', lines: ['Grey slabs, in stacks, with straw between them. They have the same joints as the wall.', 'There are a great many more than the edge of the city needs.'] }, // NEW
  boat: { label: 'Look under the boat', lines: ['A rowing boat, upside down, with a name on it: RETURN TO SENDER.', 'Under it, somebody\'s good shoes, polished.'] }, // NEW
  kids: ['Not it!', 'You\'re in goal! You\'re always in goal!', 'That was in. That was IN.', 'My gran says don\'t go past the arches.', 'You\'re from over the water, aren\'t you? You\'ve got the shoes.'], // NEW
  residents: ['We don\'t get lampposts. We don\'t ask for lampposts.', 'Over the water they\'ve all the same door, I heard.', 'It floods. That\'s why they leave us be.', 'You\'ll want to be back before they put the bridge on the list.'], // NEW
  market: {
    closed: 'A cloth over the counter, and a stone on the cloth. It opens when it gets dark.', // NEW
    poor: 'You turn your pockets out. They wait, politely, and then they do not.', // NEW
    stalls: [
      { id: 'soup', sign: 'SOUP', label: 'Buy something hot', good: 'tea', price: 2, says: ['"It isn\'t soup. It\'s tea. The sign came with the stall."', '"Drink it here. I count the cups."'] }, // NEW
      { id: 'lights', sign: 'LIGHT', label: 'Buy matches', good: 'matches', price: 1, says: ['"Good for eleven goes. Don\'t light one where a lamppost can see it."', '"I don\'t sell bulbs. Bulbs are registered."'] }, // NEW
      { id: 'odd', sign: 'ONE OF EACH', label: 'Look at the table', good: '', price: 0, says: ['Doorknobs, a fork, a music box, a left glove. No two things on it are alike. The person behind it watches your face, not your hands.', '"You can\'t buy them. You can come and look at them. That\'s what I charge for, normally."'] }, // NEW
      { id: 'chalk', sign: 'CHALK', label: 'Buy chalk', good: 'chalk', price: 2, says: ['"Any wall you like, over here."', '"White. I used to do colours. People got ideas."'] }, // NEW
    ],
  },
  signs: { bridge: ['LOW BANK', 'LIABLE TO FLOODING', 'NO PUBLIC LIGHTING'], lane: 'BRIDGE LANE' }, // NEW
};
