// Telephones: the boxes in the street, what is written in them, and everybody who answers.
// The rules (which number, which hour, which flag) are in src/game/phones.js; only words here.
// Every line is NEW: these are the ones for the author to review.
//
// A call is a set of nodes: { say: [lines], who: 'label', options: [{ say, to }], clue, suspect,
// flags: [[name, value]], talk, sound }. A node with no options ends the call when its lines are
// done (or hands over to `talk`). Lines in brackets are what you hear, not words.

// --- The box and the receiver ---
export const PHONE_UI = {
  title: 'TELEPHONE', // NEW
  pickUp: 'Pick up the receiver', // NEW
  answer: 'Answer the telephone', // NEW
  readCard: 'Read what is written', // NEW
  hangUp: 'Hang up', // NEW
  again: 'Dial again', // NEW
  hint: 'Number keys dial. Backspace clears. Esc hangs up.', // NEW
  you: 'YOU', // NEW
  status: {
    dial: 'DIAL TONE', // NEW
    ringing: 'RINGING', // NEW
    talk: 'CONNECTED', // NEW
    engaged: 'ENGAGED', // NEW
    over: 'LINE CLOSED', // NEW
  },
  engaged: 'Engaged. It is the box you are standing in.', // NEW
  noAnswer: 'Nobody answers. It goes on ringing without you.', // NEW
  over: 'The line goes quiet.', // NEW
  farBox: '(Somewhere down the street, a telephone box starts to ring.)', // NEW
};

// The plate in every box.
export const BOX_SIGN = 'TELEPHONE'; // NEW
export const BOX_PLATE = 'THIS TELEPHONE: {number}'; // NEW

// How the notebook writes a box's own number down.
export const BOX_IN_NOTEBOOK = 'The telephone box at {place}'; // NEW

// What is written on the back wall of each box: one number each, as a pointer. `card` is what
// is drawn (a few short words), `read` what the close-up says. The square's box is older and
// has its own words (src/data/cityToys.js).
export const BOX_WRITING = {
  market: [
    { number: '0417', card: ['COMMENTS?', '0417'], read: ['A printed card, mostly torn away.', '...YOUR COMMENTS ON ANY NEW SURF...', '0417', 'Under it, in biro: has anybody ever?'] }, // NEW
    { number: '1111', card: ['1111', 'if your', 'watch stops'], read: ['Scratched into the paint with a key:', '1111 IF YOUR WATCH STOPS'] }, // NEW
  ],
  oldQuarter: [
    { number: '2217', card: ['MR O.', '2217'], read: ['A small card in careful handwriting, gone soft with damp.', 'MR O. 2217', 'Somebody has crossed it out and then, later, written it again.'] }, // NEW
    { number: '7300', card: ['OFFICE', '7300', 'cough first'], read: ['In pencil, at the height of a child:', 'SCHOOL OFFICE 7300. COUGH FIRST.'] }, // NEW
  ],
  stationYard: [
    { number: '9040', card: ['9040'], read: ['Four numbers, written over and over in the same place until the pencil went through the card:', '9040', 'Underneath, smaller: it rings for ever. let it.'] }, // NEW
    { number: '6142', card: ['6142', 'she always', 'answers'], read: ['In neat blue ink:', '6142. SHE ALWAYS ANSWERS.', 'It is your number. You do not know the handwriting.'] }, // NEW
  ],
  gate: [
    { number: '5505', card: ["YOU'RE NOT", 'CRAZY', '5505'], read: ['A sticker, printed in two colours, very professional.', "YOU'RE NOT CRAZY. 5505", 'Somebody has scratched one word beside it: DON\'T.', 'You cannot tell whether that means don\'t call, or don\'t worry.'] }, // NEW
    { number: '0000', card: ['OPERATOR', '0000'], read: ['An enamel plate, older than the box:', 'FOR THE OPERATOR, DIAL 0000.', 'FOR EVERYTHING ELSE, DIAL CAREFULLY.'] }, // NEW
  ],
  hospital: [
    { number: '8181', card: ['WORKS', 'NIGHTS', '8181'], read: ['A strip torn from a timesheet, tucked behind the coin box:', 'WORKS - NIGHTS - 8181', 'Somebody has drawn a small cup of tea next to it.'] }, // NEW
  ],
  newRows: [
    { number: '2020', card: ['SEE SOMETHING?', 'SAY SOMEONE.', '2020'], read: ['A clean sticker, the only clean thing in the box:', 'SEE SOMETHING? SAY SOMEONE. 2020', 'There is one on every box in New Rows. This one is straight.'] }, // NEW
  ],
};

// --- Numbers ---
export const CALLS = {
  operator: {
    who: 'OPERATOR', // NEW
    nodes: { start: { say: ['Operator.'], talk: 'operator' } }, // NEW
  },

  clock: {
    who: 'THE SPEAKING CLOCK', // NEW
    day: 'At the third stroke, the time will be {time} precisely.', // NEW
    late: 'At the third stroke, the time will be {time}. You should be at home.', // NEW
    after: '(Beep. Beep. Beep.)', // NEW
  },

  report: {
    who: 'CIVIC LINE', // NEW
    nodes: {
      start: {
        say: ['Civic line. See something? Say someone.', 'To report a neighbour, press 1. A colleague, press 2. A member of your household, press 3. To report yourself, press 4.'], // NEW
        options: [
          { say: 'A neighbour', to: 'neighbour' }, // NEW
          { say: 'A colleague', to: 'colleague' }, // NEW
          { say: 'Somebody at home', to: 'household' }, // NEW
          { say: 'Myself', to: 'self' }, // NEW
        ],
      },
      neighbour: { say: ['Thank you. Please hold the receiver toward your neighbour.', '(A short tone.)', 'Thank you. Your report has been received. There is no need to tell them.'] }, // NEW
      colleague: { say: ['Thank you. Your report has been sent to your place of work.', 'Your colleague will be thanked for their patience.'] }, // NEW
      household: { say: ['Thank you. Your address has been confirmed.', 'Please be at home this evening. There is no need to mention this call to anybody at home.'] }, // NEW
      self: { say: ['You have chosen to report yourself.', 'That is very brave. It has been noted.', 'Please stay where you are, or go where you were going. Either is fine.'], suspect: 40 }, // NEW
    },
  },

  colour: {
    who: 'SURFACE COMMENTS', // NEW
    nodes: {
      start: {
        say: ['Comments on the new surface colour.', 'You are caller number one.', 'Please give your comment after the tone. (Tone.)'], // NEW
        clue: 'colour.call',
        options: [
          { say: 'I have a comment.', to: 'redder' }, // NEW
          { say: 'It looks fine to me.', to: 'same' }, // NEW
          { say: 'What new surface colour?', to: 'what' }, // NEW
        ],
      },
      redder: { say: ['Thank you.', 'Your comment has been logged.', 'It has been logged with great politeness. Somebody may wish to thank you in person.'], flags: [['said0417', 'redder']] }, // NEW
      same: { say: ['Thank you. That is what everybody says.', 'Nobody has said it to us before. But it is what everybody says.'] }, // NEW
      what: { say: ['Exactly.', 'Thank you for your comment.'] }, // NEW
    },
  },

  okafor: {
    who: 'RECORDING', // NEW
    nodes: {
      start: { say: ['(Three rising tones.)', 'The number you have dialled has never been in service.', 'Please do not try again.'], clue: 'okafor.phone', sound: 'farRing' }, // NEW
    },
  },

  wife: {
    who: 'AN OLD WOMAN', // NEW
    nodes: { start: { say: ['(It is picked up at once, as if somebody was sitting beside it.)', 'Is it you?'], talk: 'wife' } }, // NEW
  },

  bait: {
    who: 'A KIND VOICE', // NEW
    nodes: {
      start: {
        say: ['(It is answered before it rings.)', "Hello. You're not crazy.", 'You noticed something. Of course you did. People like us always do.', 'Before anything else: your name, and your street?'], // NEW
        clue: 'okafor.bait',
        options: [
          { say: 'Give your name and your street.', to: 'give' }, // NEW
          { say: 'Who is this?', to: 'who' }, // NEW
          { say: 'Say nothing.', to: 'quiet' }, // NEW
        ],
      },
      who: {
        say: ['Friends. People who look up.', "We can't say more on an open line. You understand. Your name and your street, and then we can talk properly."], // NEW
        options: [
          { say: 'Give your name and your street.', to: 'give' }, // NEW
          { say: 'Why do you need my street?', to: 'why' }, // NEW
          { say: 'Say nothing.', to: 'quiet' }, // NEW
        ],
      },
      why: {
        say: ["So we can come to you, of course. It isn't safe to meet in the square.", "Nobody is listening. We checked."], // NEW
        options: [
          { say: 'Give your name and your street.', to: 'give' }, // NEW
          { say: 'Say nothing.', to: 'quiet' }, // NEW
        ],
      },
      give: { say: ['Thank you. Write nothing down. We will find you.', 'Thursday is a good day. Wear something warm.'], suspect: 45 }, // NEW
      quiet: { say: ["Take your time. We're always here.", 'Everybody calls back.'] }, // NEW
    },
  },

  // Your own number, when you live alone.
  nobody: { who: 'YOUR NUMBER', say: ['(It is picked up on the second ring.)', '(Somebody breathes in, as if to say your name.)', '(They put it down very gently.)'] }, // NEW
  school: {
    grown: { say: ['Eastgate Elementary, the office. Every child counts.', 'There is no child at your address.', '(You did not give an address.)'] }, // NEW
    who: 'EASTGATE ELEMENTARY', // NEW
    closed: { say: ['You have reached Eastgate Elementary.', 'The office is closed. If you are calling about an absence, you are absent.'] }, // NEW
    nodes: {
      start: {
        say: ['Eastgate Elementary, the office. Every child counts.', 'How can I help?'], // NEW
        options: [
          { say: 'I am calling in sick.', to: 'sick' }, // NEW
          { say: 'Is my teacher there?', to: 'teacher' }, // NEW
          { say: 'Sorry. Wrong number.', to: 'wrong' }, // NEW
        ],
      },
      sick: { say: ['Name? ... Thank you. You do sound ill.', 'Get well soon. Somebody will come round at four to see how you are.'] }, // NEW
      sickAgain: { say: ['You were ill on {sickDay}.', 'You are ill a great deal. That has been noted, kindly.', 'Get well soon.'], suspect: 15 }, // NEW
      teacher: { say: ['The teachers are in class. They are always in class.', 'Shall I say who called? No? I will say who called.'] }, // NEW
      wrong: { say: ['Nobody rings us by mistake.', 'We will put it down as a mistake.'] }, // NEW
    },
  },

  works: {
    who: 'NIGHT DESK', // NEW
    day: { say: ['DEPARTMENT OF WORKS. THE NIGHT DESK OPENS AT NINE.', 'DAYTIME ENQUIRIES ARE NOT TAKEN AT NIGHT.'] }, // NEW
    nodes: {
      start: {
        say: ['Works. Night desk.', '(A kettle clicks off.)', 'Sorry. Nobody rings this number. I keep it plugged in for the company.'], // NEW
        options: [
          { say: 'What do you do at night?', to: 'work' }, // NEW
          { say: 'Is anybody else there?', to: 'alone' }, // NEW
          { say: 'Sorry. Wrong number.', to: 'wrong' }, // NEW
        ],
      },
      work: {
        say: ['Tonight? Tiles. Tomorrow night, tiles. A little at a time, so nobody trips.', 'I am not supposed to say that. Nobody ever rings, so I have had no practice not saying it.'], // NEW
        options: [
          { say: 'Which tiles?', to: 'which' }, // NEW
          { say: 'Is anybody else there?', to: 'alone' }, // NEW
          { say: 'Goodnight.', to: 'bye' }, // NEW
        ],
      },
      which: {
        say: ['The ones you walk on.', 'Do not worry about it. Every walk begins clean.'], // NEW
        options: [
          { say: 'Is anybody else there?', to: 'alone' }, // NEW
          { say: 'Goodnight.', to: 'bye' }, // NEW
        ],
      },
      alone: {
        say: ['There is the van. Two men in it. They do not talk.', 'You want the door behind the walk. Everybody does, at night.', 'It is locked. I would say it is locked.'], // NEW
        options: [
          { say: 'What is behind it?', to: 'behind' }, // NEW
          { say: 'Goodnight.', to: 'bye' }, // NEW
        ],
      },
      behind: { say: ['A list, on a board. And the stairs down. I do not go down.', 'I have said too much again. That is twice this year. I think the other time was also you.'] }, // NEW
      wrong: { say: ['Nobody dials this by mistake.', 'That is all right. Goodnight.'] }, // NEW
      bye: { say: ['Goodnight. Lock your door.', 'Not because of us.'] }, // NEW
    },
  },

  // Sold out of the case in the passage (src/data/leads.js). Bible: the names of the lost are on no
  // memorial; ask, and it is RECORDS UNAVAILABLE.
  missing: {
    who: 'MISSING PERSONS', // NEW
    nodes: {
      start: {
        say: ['Thank you for calling Missing Persons.', 'There are no missing persons.', 'If you are calling about a missing person, there has been a mistake, and it is yours.'], // NEW
        options: [
          { say: 'I would like to report one.', to: 'report' }, // NEW
          { say: 'How many calls do you get?', to: 'calls' }, // NEW
          { say: 'What if I am the missing person?', to: 'me' }, // NEW
        ],
      },
      report: { say: ['Certainly. Please spell the name.', '(Typing. It goes on for longer than the name.)', 'There is nobody by that name. There never was. Are you sure you are well?'] }, // NEW
      calls: { say: ['None.', '(Behind the voice, a great many telephones are ringing.)'] }, // NEW
      me: { say: ['Then please stay on the line.', '(Music. It is the music from the walk.)'] }, // NEW
    },
  },

  hospital: {
    who: 'THE OLD HOSPITAL', // NEW
    nodes: {
      start: { say: ['(Somebody lifts it. Breathing, a long way from the receiver.)', '(A trolley goes past. Nobody says anything.)', 'He does not take calls.'] }, // NEW
    },
  },

  // Never printed anywhere. He never gives a name.
  old: {
    who: 'A VERY OLD VOICE', // NEW
    nodes: {
      start: {
        say: ['(A long breath. A clock ticking somewhere behind it.)', 'Is it still up? In the square.', 'Which way am I pointing?'], // NEW
        clue: 'bronze.call',
        options: [
          { say: 'At the door of the walk.', to: 'door' }, // NEW
          { say: 'At the people going past.', to: 'past' }, // NEW
          { say: 'I do not know. I never looked.', to: 'never' }, // NEW
        ],
      },
      door: {
        say: ['Still that way, then.', 'I held my arm up because they asked me to. They decided where it was pointing afterwards.'], // NEW
        options: [
          { say: 'Who are you?', to: 'who' }, // NEW
          { say: 'What should I do?', to: 'do' }, // NEW
          { say: 'Goodbye.', to: 'bye' }, // NEW
        ],
      },
      past: {
        say: ['They always did walk past. I think that was the idea.', 'Not my idea.'], // NEW
        options: [
          { say: 'Who are you?', to: 'who' }, // NEW
          { say: 'What should I do?', to: 'do' }, // NEW
          { say: 'Goodbye.', to: 'bye' }, // NEW
        ],
      },
      never: {
        say: ['No. Nobody does.', 'That was the first thing anybody ever taught you, before they taught you the other thing.'], // NEW
        options: [
          { say: 'Who are you?', to: 'who' }, // NEW
          { say: 'What should I do?', to: 'do' }, // NEW
          { say: 'Goodbye.', to: 'bye' }, // NEW
        ],
      },
      who: {
        say: ['You have my number. That is more than most.', 'Ask me something else. They bring the tea at ten, and then I am not allowed.'], // NEW
        options: [
          { say: 'What did you tell them?', to: 'told' }, // NEW
          { say: 'What should I do?', to: 'do' }, // NEW
          { say: 'Goodbye.', to: 'bye' }, // NEW
        ],
      },
      told: {
        say: ['Two things. How to get out. And why it works.', 'They wrote one of them down.', 'You can guess which.'], // NEW
        options: [
          { say: 'Why does it work?', to: 'why' }, // NEW
          { say: 'What should I do?', to: 'do' }, // NEW
          { say: 'Goodbye.', to: 'bye' }, // NEW
        ],
      },
      why: {
        say: ['(He laughs, or coughs.)', 'I said it once. They did not believe it then, and they believe it far too much now.'], // NEW
        options: [
          { say: 'What should I do?', to: 'do' }, // NEW
          { say: 'Goodbye.', to: 'bye' }, // NEW
        ],
      },
      do: {
        say: ['If something is different, you turn back. Every child knows that one.', 'And if it is different a little every day, and nobody will say so...', 'Then turn back. But not by yourself.'], // NEW
        clue: 'one.alone',
      },
      bye: { say: ['Mind your surroundings.', '(The line stays open for a while. Then it does not.)'] }, // NEW
    },
  },
};

// 6142: home. Mom picks the opening by the hour and by what has been missed; the rest is shared.
export const MOM = {
  who: 'MOM', // NEW
  open: {
    morning: ['Hello? ... Oh. It is you.', 'You only just left. Is something wrong?'], // NEW
    school: ['Why are you not at school?', 'Where are you calling from? Is that the street?'], // NEW
    missed: ['They rang. They said absence noted, the household has been told.', 'I am the household.'], // NEW
    afternoon: ['Hi, love. Are you on your way home? Have you done your walk?'], // NEW
    walkMissed: ['A letter came about your walk.', 'It came before you had even missed it.'], // NEW
    evening: ["Dinner's nearly ready. Don't be long, it's getting dark."], // NEW
    night: ["Where are you? It's past curfew.", "Don't tell me. Don't say it on the telephone. Just come home."], // NEW
  },
  options: {
    fine: 'Just checking in.', // NEW
    ill: 'Can you tell school I am ill?', // NEW
    dad: 'Is Dad there?', // NEW
  },
  nodes: {
    fine: { say: ["That's nice. That's... thank you.", "Don't call from the street too often. People listen."] }, // NEW
    ill: { say: ['Are you ill?', '(A long pause.)', "All right. I'll ring them. Once. Then you come straight home and stay in, where people can see you staying in."] }, // NEW
    illAgain: { say: ['No. Not again.', 'They wrote it down last time. They write everything down.'] }, // NEW
    illLate: { say: ["It's too late for that. They already wrote it down.", 'Come home.'] }, // NEW
    illNoSchool: { say: ["There's no school to be ill for, love.", 'Are you all right?'] }, // NEW
    dad: { say: ['(She is quiet for a moment.)', "Have you eaten? There's bread. Don't forget your band."] }, // NEW
  },
};

// 7501-7507, the other boxes: mostly it rings out. Now and then somebody passing picks up.
export const PASSERS = [
  ['Hello? ... This is a telephone box.', 'I was just walking past. Do you want me to tell somebody something? No? All right.'], // NEW
  ['(A child, breathing hard from running.)', 'I got it first!', '(The receiver is left swinging.)'], // NEW
  ['Yes?', 'No, I do not work here. Nobody works here. It is a box.'], // NEW
  ['(Somebody picks up and listens for a long time.)', '(They put it down very gently, as if you were asleep.)'], // NEW
  ['Is this the bus?', 'Sorry. I thought it might be the bus.'], // NEW
  ['Hello, this is the market. Well, it is next to the market.', 'Pears are cheap today, if that helps.'], // NEW
];

// When a box rings and the player answers it, and it is not the stranger.
export const INCOMING = [
  { who: 'A VOICE', nodes: { start: { say: ['Oh. Somebody answered.', 'Nobody ever answers. Sorry. I did not plan anything to say.'] } } }, // NEW
  { who: 'A RECORDING', nodes: { start: { say: ['This is a courtesy call.', 'You are near a telephone. Thank you for being near a telephone.'] } } }, // NEW
  {
    who: 'A MAN', // NEW
    nodes: {
      start: {
        say: ['Is she there? The woman with the blue coat?'], // NEW
        options: [
          { say: 'There is nobody here.', to: 'nobody' }, // NEW
          { say: 'Yes.', to: 'yes' }, // NEW
        ],
      },
      nobody: { say: ['There never is. I will try the next box.'] }, // NEW
      yes: { say: ['(A long silence.)', 'No, there is not. I can hear there is not.'] }, // NEW
    },
  },
  { who: 'A CHILD', nodes: { start: { say: ['Are you the box by the market?', 'I am the box by the station. Hello, box.'] } } }, // NEW
  { who: 'NOBODY', nodes: { start: { say: ['(Wind. The same wind you can hear, a second later.)'] } } }, // NEW
  {
    who: 'A TIRED WOMAN', // NEW
    nodes: {
      start: {
        say: ['Can you see the statue from there?'], // NEW
        options: [
          { say: 'Yes.', to: 'yes' }, // NEW
          { say: 'No.', to: 'no' }, // NEW
        ],
      },
      yes: { say: ['Which way is it pointing today?', 'Never mind. Never mind. It is always the same way.'] }, // NEW
      no: { say: ['Lucky.'] }, // NEW
    },
  },
  { who: 'AN ANNOUNCEMENT', nodes: { start: { say: ['This box has been selected for a survey.', 'Question one: are you alone? Thank you. That is the only question.'] } } }, // NEW
  { who: 'A VOICE', nodes: { start: { say: ['Seven, three, four, nine, nine, nine...', '(The numbers go on, slowly, for longer than you can listen.)'] } } }, // NEW
];

// Every other number. Never the same one twice running. `ring` is roughly how long it rings first;
// `none: true` rings and rings and nobody comes.
export const WRONG = [
  { who: 'A SLEEPY MAN', say: ['(A long time ringing.)', 'Mm? ... It is the middle of the... is it? It feels like it.'] }, // NEW
  { who: 'A SHOP', say: ['You have reached the shop. The shop is closed.', 'The shop has always been closed. Please do not come to the shop.'] }, // NEW
  { who: 'A CHILD', say: ['Hello! Mum is in the bath. I am not allowed to answer the phone.', '(Click.)'] }, // NEW
  { who: 'A RECORDING', say: ['This is a recording of a recording.', '(Fainter:) This is a recording.', '(Fainter still:) ...recording.'] }, // NEW
  {
    who: 'A MAN', // NEW
    say: ['Oh, thank goodness. Keep talking. Please do not stop talking.', 'It is very quiet here. It is getting quieter.'], // NEW
    options: [
      { say: 'Are you all right?', to: 'ok' }, // NEW
      { say: 'Sorry. Wrong number.', to: 'sorry' }, // NEW
    ],
    nodes: {
      ok: { say: ['Yes. Yes, now I am. Just keep the line open a little.', '(He breathes. You breathe. That seems to be enough.)'] }, // NEW
      sorry: { say: ['That is all right. Thank you for the three seconds.'] }, // NEW
    },
  },
  { who: 'A WOMAN', say: ['Pemberton residence. No, it is not. I just like saying it.'] }, // NEW
  { who: 'AN OLD MAN', say: ['Is that you, Harold? It is not Harold.', 'Nobody is Harold any more.'] }, // NEW
  { who: 'A MACHINE', say: ['(A long, high whistle that changes key, twice, and stops.)'] }, // NEW
  { who: 'A BAKERY', say: ['Bakery. We are out of bread.', 'We are always out of bread by the time anybody rings.'] }, // NEW
  { who: 'A TEENAGER', say: ['Who is this? How did you get this number?', 'Oh. By pressing it. Fair.'] }, // NEW
  { none: true }, // NEW (rings and rings)
  { who: 'A DOG', say: ['(A dog barks twice, delighted, close to the receiver. Then it is put down.)'] }, // NEW
  { who: 'A RECORDING', say: ['The number you have dialled is correct.', 'Please hang up and dial it again, correctly.'] }, // NEW
  { who: 'A WOMAN', say: ['Sorry, I can not talk. I am in the walk.', '(Laughter.) Joking. Nobody can ring you in there.'] }, // NEW
  { who: 'A HAIRDRESSER', say: ['Salon. We have one style this season.', 'It suits everybody. That is the point of it.'] }, // NEW
  { who: 'A MAN, EATING', say: ['Mm-hm. Mm. Yes. No. Mm.', '(He hangs up, satisfied.)'] }, // NEW
  { none: true }, // NEW (rings and rings)
  { who: 'TWO PEOPLE', say: ['You get it. No, you get it.', '(Neither of them gets it. The receiver is lying on a table.)'] }, // NEW
  { who: 'A GRANDMOTHER', say: ['Is that my grandson? You sound taller.', 'Well, come round anyway. I made too much.'] }, // NEW
  { who: 'A RECORDING', say: ['Thank you for holding.', 'You are number one in the queue. You have always been number one in the queue.'] }, // NEW
  { who: 'A WAITER', say: ['Table for one? We only have tables for one.'] }, // NEW
  { who: 'A MAN', say: ['If this is about the hedge, I have cut the hedge.', 'I have cut the hedge to the regulation height. Goodbye.'] }, // NEW
  { who: 'A QUIET HOUSE', say: ['(It is answered. A clock. A tap dripping. A radio in another room, reading the weather.)', '(Nobody comes.)'] }, // NEW
  { who: 'A CHILD', say: ['What is your favourite colour? Mine is the new one.', '(Click.)'] }, // NEW
  { who: 'A WOMAN', say: ['Wrong number. I can tell from the way you are breathing.'] }, // NEW
  { who: 'A RECORDING', say: ['Welcome to the weather line. Today, the weather is the same.', 'Tomorrow, the weather is also the same. Goodbye.'] }, // NEW
  { who: 'A MAN', say: ['Speaking.', '...', 'Speaking.', '(That is all he does.)'] }, // NEW
  { who: 'A LIBRARY', say: ['Library. Shh.', '(Click.)'] }, // NEW
  { who: 'AN OLD WOMAN', say: ['I knew you would ring. I did not know who you would be. Hello.', 'Go on, then. Off you go.'] }, // NEW
  { who: 'A BUS DEPOT', say: ['Depot. If you are asking where the bus is, the bus is coming.', 'The bus is always coming.'] }, // NEW
];
