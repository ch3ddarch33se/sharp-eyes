// What a day asks of you: school, the Daily Walk and work, with the clock, the money and what
// happens when you are not where you should be. Opening hours are in src/game/week.js and the
// rules in src/game/life.js; only the words are here. Every line is NEW unless it says
// otherwise: these are the ones to review.

// On the band: what is still to be done today, and by when.
export const DUE = {
  school: 'SCHOOL', // NEW
  walk: 'DAILY WALK', // the brief's name for it
  work: 'WORK', // NEW
  money: '{credits} CREDITS', // NEW
};

// In at the door of the school or of work, and out again hours later. `days` is Monday to
// Friday: the one thing you remember of it.
export const DUTY = {
  school: {
    done: 'SCHOOL IS DONE.', // NEW
    days: [
      'Counting. Everybody got the same answer.', // NEW
      'Spelling. The word was REGULAR.', // NEW
      'History. It was a short lesson.', // NEW
      'Art. You all painted the same tree.', // NEW
      'A test. One question: did you notice anything?', // NEW
    ],
    late: 'They read your name out twice.', // NEW
    no: {
      weekend: 'Locked. The lights are on in every classroom.', // NEW
      done: 'School is done for today. The door says thank you.', // NEW
      early: 'Doors open at 07:30. Somebody is already standing inside.', // NEW
      closed: 'The doors shut at 12:00. You can hear them reading names.', // NEW
    },
  },
  work: {
    done: 'WORK IS DONE.', // NEW
    days: [
      'Gloves to the left. Glasses to the right.', // NEW
      'Forty umbrellas. None of them wet.', // NEW
      'Small shoes today. You did not count them.', // NEW
      'Keys. Nobody ever comes to ask for keys.', // NEW
      'A coat with one blue button. You put it on the pile.', // NEW
    ],
    late: 'Late. They paid you for what was left.', // NEW
    paid: '+{pay} CREDITS', // NEW
    no: {
      weekend: 'No shift at the weekend. The machine is running anyway.', // NEW
      done: 'You have done your shift. The piles are higher again.', // NEW
      early: 'Evening shift: doors at 14:30.', // NEW
      closed: 'The shift began without you.', // NEW
      fired: 'Your card does not open this door any more.', // NEW
    },
  },
};

// What the band says when something comes due while you are out. (At home it is Mom, the
// telephone or the front door: src/data/home.js.)
export const CALLED = {
  school1: 'MOM: shoes. school. now please', // NEW
  school2: 'MOM: it is QUARTER TO NINE', // NEW
  schoolMissed: 'ABSENCE NOTED. YOUR HOUSEHOLD HAS BEEN TOLD.', // NEW
  walk1: 'DAILY WALK: DUE NOW', // NEW
  walk2: 'DAILY WALK: STILL DUE', // NEW
  walk3: 'PLEASE REMAIN WHERE YOU ARE', // NEW
  walkMissed: 'NO WALK TODAY. THIS HAS BEEN NOTED.', // NEW
  work1: 'YOUR SHIFT HAS BEGUN', // NEW
  workMissed: 'SHIFT MISSED. NOT PAID.', // NEW
  dusk: 'LAMPS ON. HOME SOON.', // NEW
  curfew: 'CURFEW. GOOD NIGHT.', // NEW
};

// 16:00 and still no walk: they come and walk you there.
export const ESCORT = {
  coming: 'Two people in grey coats are reading a list. They look up at the same time.', // NEW
  text: 'They walk one on each side of you.\nNobody says a word.\nAt the door, one of them straightens your collar.', // NEW
};

// At the post by the walk's door, after 20:00.
export const WALK_CLOSED = 'CLOSED. PLEASE BE EARLIER TOMORROW.'; // NEW

// The band, as the city takes more of an interest (suspicion in src/game/life.js).
export const WATCHED = {
  some: 'THANK YOU FOR YOUR INTEREST.', // NEW
  closely: 'YOU ARE INTERESTED IN A LOT OF THINGS.', // NEW
};

// Somebody has told you that they have noticed too (src/game/dialogue.js decides when).
export const ALLIES = {
  one: 'They have noticed too. That makes {count}.', // NEW
  enough: 'They lean close. “The square. If you look up, we will.”', // NEW (the last one needed)
};
// Half past one at night, wherever you are.
export const BLACKOUT = 'You sat down for a moment.'; // NEW

// The second missed shift.
export const FIRED = 'YOUR SHIFT HAS BEEN GIVEN TO SOMEBODY ELSE.'; // NEW

// Under the line on the morning's bill.
export const BILL_COST = {
  taken: '{cost} CREDITS TAKEN. {left} LEFT.', // NEW
  short: 'i paid the rest. please go to work', // NEW (Mom's hand, when there was not enough)
};

// The first words outside, once. Not in-world.
export const FIRST_STEPS = 'School and the Daily Walk are both due at 09:00. Or go and see what happens if you don’t.'; // NEW
