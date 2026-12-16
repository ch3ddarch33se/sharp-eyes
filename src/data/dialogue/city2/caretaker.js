// The caretaker of the old hospital, who sweeps a building nobody uses. Leaves the light on in ward
// four, and will not say why. Wants: the building to be for something again. Habit: sweeps while
// talking, and warns about wet floors that are not wet. Afraid of: the dark in ward four. Will only
// let slip, when asked about the light: somebody might come for something, and they'd want to see
// by the bed. (Points to ward four, clues 'bronze.interview' and 'bronze.record'.)
// All NEW.

export default {
  id: 'caretaker',
  name: 'Caretaker',
  role: 'worker',
  hint: 'Ask about the hospital, the wards, the light…', // NEW
  points: 'bronze.interview',
  greeting: [
    // NEW
    'Mind the floor, it\'s wet. It isn\'t. I say it anyway. Habit.',
    'Morning. Visiting hours ended a long time ago. Years. But hello.',
    'You\'re not a patient, are you? No. There aren\'t any. Hello.',
    'Good morning. I\'ve done the stairs. I do the stairs every morning. Nobody uses the stairs.',
    'Afternoon. Dust settles by two. I sweep it at three. We have an understanding, the dust and me.',
    'It\'s late for a hospital. Well. It\'s late for this one.',
  ],
  metAgain: ['Back again? I\'ve swept since. You can\'t tell, but I have.', 'You again. You\'re the only visitor this year. Twice.'], // NEW
  first: [
    {
      id: 'light',
      keywords: ['light', 'ward four', 'ward 4', 'lamp', 'bulb', 'switch', 'lit', 'why is it on'],
      lines: [
        // NEW
        'The light in four? I leave it on. Don\'t ask me why. I\'m asking you not to ask.',
        'Somebody might come looking for something in four, one day. They\'d want to see by the bed. That\'s all. That\'s nothing.',
        'I switch it off once a year to change the bulb. I do it fast. I don\'t like four in the dark.',
      ],
    },
    {
      id: 'hospital',
      keywords: ['hospital', 'ward', 'patient', 'nurse', 'records', 'building', 'sweep', 'broom', 'empty'],
      lines: [
        // NEW
        'Six wards, two floors, one broom. They closed it before I started. They still pay me to sweep it.',
        'The records room is open. Nothing in it but cabinets. I walk through it quickly. I don\'t sweep in there.',
        'People were looked after here, once. Some were kept. There\'s a difference. You learn it from the doors.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'I don\'t get news up here. Only dust.',
      'Nobody new has come here in years. If you mean is he here, no. Nobody is here.',
      'I\'m sorry. I don\'t know. That\'s an honest don\'t know.',
    ],
    curtains: [
      // NEW
      'The wards still have curtains round the beds. Nobody came to take them. Nobody remembers this place.',
      'I draw the curtains in ward two every evening. Habit. Somebody did it before me.',
      'Curtains, yes. Old green ones. They smell of a long time ago.',
    ],
    statue: [
      // NEW
      'The bronze man? I sweep under his feet on Sundays, sometimes, for the square. Very clean feet.',
      'Hero, it says. I never doubt a plaque. I\'ve read a lot of plaques.',
      'He\'s got a kind face. Somebody tidied it up.',
    ],
    greycoats: [
      // NEW
      'They came once, years ago, and took a lot of boxes. Very careful with them. Left one behind. Not on purpose, I think.',
      'They don\'t come any more. Nothing here they want. I hope.',
      'Grey coats. Like the porters used to wear. Nicer cloth.',
    ],
    wall: [
      // NEW
      'From the top floor you can see the wall. I don\'t go to the top floor much.',
      'The wall\'s like a hospital, in a way. It keeps people where they\'re put.',
      'Walls I know. I wash them. This one\'s too long for me.',
    ],
    leaving: [
      // NEW
      'Leave? I can\'t even leave this building. Who\'d sweep it?',
      'Patients used to ask me how to leave. I\'d point at the door. It was usually locked.',
      'I don\'t think about leaving. I think about the stairs.',
    ],
    walk: [
      // NEW
      'I do my walk at the school down the road. Then I come here and walk the real corridors. Mine have dust.',
      'These corridors are all different. Different doors, different smells. Good, that. Safer, my mother used to say.',
      'I don\'t like long corridors. Odd for a hospital man.',
    ],
    tiles: [
      // NEW
      'Our tiles are green. Hospital green. Nobody\'s come to change them. Nobody remembers we\'re here.',
      'Colour? I\'ve only ever cared if it\'s clean.',
      'The crosswalk out front came up red. I swept round it. Didn\'t seem my business.',
    ],
    percentile: [
      // NEW
      'Middling. I\'m slow in the walk. I check corners. Old habit from mopping.',
      'Score. Hm. Nobody scores a clean floor. Pity.',
      'I don\'t think about it. I think about mould.',
    ],
    money: [
      // NEW
      'They pay me to sweep an empty building. I don\'t ask why, in case they stop.',
      'Can\'t spare credits. Got a key ring with forty keys on. Not worth anything to anybody.',
      'Forty a shift, same as anyone. Quiet money.',
    ],
    food: [
      // NEW
      'Lunch in the old canteen. Just me and the tea urn. The urn doesn\'t work. I bring a flask.',
      'Carton. Same as yesterday. I eat it in the nurses\' room, for company.',
      'Hungry? I\'ve a biscuit in the porter\'s lodge. Bit old. Like the lodge.',
    ],
    family: [
      // NEW
      'My mother was a nurse here. That\'s why I took the job. To be near something of hers.',
      'Nobody at home. Just a cat that hates brooms.',
      'My mother used to say: some of the ones in here saw more than the ones out there.',
    ],
    friend: [
      // NEW
      'Friends? The pigeons in ward six. They\'ve got the run of the place.',
      'A building can be a friend. This one is. Creaky, but it listens.',
      'You can be a friend. Wipe your feet first.',
    ],
    love: [
      // NEW
      'Love? I love a clean corridor. That\'s my whole heart, gone.',
      'That\'s very kind. Mind the floor.',
      'I\'m too old and too dusty. Ask somebody shiny.',
    ],
    school: [
      // NEW
      'Children dare each other to touch the gate. I wave. They scream. Every week.',
      'At school we had a nurse. She was nice. Say hello to your nurse.',
      'Shouldn\'t you be at school? You\'ve come to an empty hospital instead. I won\'t ask why.',
    ],
    job: [
      // NEW
      'Caretaker. I take care of a building that nobody cares about. Somebody has to.',
      'Sweep, mop, check the locks, switch the light in four. Every day.',
      'They call it maintenance. I call it keeping it ready.',
    ],
    weather: [
      // NEW
      'Rain gets into the top floor. I put buckets out. Six buckets, six wards. Tidy.',
      'Cold in here even in summer. Hospitals keep the cold.',
      'Grey out. Grey in. Hospital grey.',
    ],
    jokes: [
      // NEW
      'Why did the broom get a bad score? It kept sweeping things under the rug. Hm. Not funny in here.',
      'A doctor told me laughter\'s the best medicine. Then they closed the hospital.',
      'What did the empty ward say to the caretaker? Nothing. That\'s the problem.',
    ],
    age: [
      // NEW
      'Fifty-seven. Thirty of those with this broom.',
      'Older than my broom. Younger than the building.',
      'Old enough to remember this place with patients in it. Just about.',
    ],
    bored: [
      // NEW
      'Bored? Try a hospital with no patients. You start talking to the radiators.',
      'Sweep something. It doesn\'t need to be dirty.',
      'Count the doors. Two hundred and twelve. I know because I was bored.',
    ],
    help: [
      // NEW
      'Help? Hold the dustpan.',
      'If you\'re looking for something here, don\'t go in four after dark without the light. That\'s my help.',
      'I can let you sit in the warm. I can\'t do much else.',
    ],
    name: [
      // NEW
      'Caretaker. It\'s on the door of my cupboard.',
      'Names in a hospital go on clipboards. I don\'t have a clipboard. I have a broom.',
      'Just the caretaker. That\'s what the porters called me. There aren\'t any porters now.',
    ],
    who: [
      // NEW
      'The caretaker of a hospital that closed before I started. Odd job. Steady.',
      'I sweep. Floors, stairs, wards. You\'re standing in my morning.',
      'The one who keeps the light on. Never mind that.',
    ],
    how: [
      // NEW
      'Dusty. Fine. Mind the floor.',
      'Creaking, like the stairs. We keep going.',
      'Well enough. Better when there\'s a voice in the building.',
    ],
    hello: [
      // NEW
      'Hello. Echo in here, isn\'t there. Hello, hello.',
      'Hello. Don\'t touch the rails, I\'ve just done them.',
      'Hello. You gave me a fright. Nobody comes in.',
    ],
    bye: [
      // NEW
      'Bye. Close the door, the dust gets out.',
      'Off you go. Mind the step at the gate.',
      'Goodbye. I\'ll leave the light on.',
    ],
  },
  generic: [
    // NEW
    'Mind the floor. Wet. It isn\'t. I said it again.',
    'Hear that? Pipes. Only pipes.',
    'Sorry, I was counting buckets.',
    'I wouldn\'t know. I know which windows stick.',
    'They left a whole box behind once. I put it back where it was. I didn\'t look. Much.',
    'Funny, isn\'t it. A hospital and nobody ill.',
    'I talk to the building. It doesn\'t answer. Neither do you, really.',
    'Say again? The echo ate it.',
    'Mother used to say the night ward told the truth. I never knew what she meant.',
    'Don\'t go up to the top floor. Not dangerous. Just sad.',
    'Dust gets everywhere. Even into stories.',
    'Hm. That\'s a question for a doctor. We haven\'t got one.',
  ],
  goodbye: [
    // NEW
    'Mind the gate, it sticks.',
    'Bye now. Wipe your feet outside, not in.',
    'Off you go. The light stays on.',
    'Take care. Come back in the daytime.',
    'Goodbye. Nice to hear a voice.',
  ],
  prompt: {
    listener: 'Somebody has come into the old hospital where you work. Nobody comes in. You do not know them.', // NEW
    voice:
      'You are the caretaker of the old hospital, in your fifties. It closed before you started, but you sweep it every day. Quiet, gentle, a bit odd from the solitude; you warn about wet floors that are not wet and talk while you sweep. Your mother was a nurse here. You are afraid of ward four in the dark. You leave the light on in ward four and you will not say why: you only ever let slip that somebody might come looking for something there one day and would want to see by the bed. You never say what is in the records room. You might say: "Mind the floor, it\'s wet. It isn\'t." "Some were looked after here. Some were kept."', // NEW
    knows: [
      'The hospital has six wards on two floors, and a records room with old cabinets that you walk through quickly and never sweep.', // NEW
      'Years ago two people in grey coats took away a lot of boxes and left one behind. You put it back without looking.', // NEW
    ],
  },
};
