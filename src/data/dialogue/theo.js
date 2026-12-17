// Theo, 10. Daniel's little brother; he calls him "Danny".
// Voice: quiet, ten, stubborn. Short sentences. Talks only about what he has
// noticed (the floor, the ceiling, the corners, faces), never about what anyone
// is doing or why. Not sad about his score. Leaves a question hanging.

// What the two of them say outside the hallway on the first day: the end of the story.
export const TILES = [
  { speaker: 'Theo', text: 'Danny, why are the tiles red?' },
  { speaker: 'Daniel', text: 'Don\'t worry about the tiles. Just focus on the hair.' },
];

export default {
  id: 'theo',
  name: 'Theo',
  hint: 'Ask about the tiles, his notebook, the bill, the walk…',
  greeting: [
    'Danny. You keep looking at the hairs. I keep looking at everything else.',
    'What. I\'m listening. I just look at stuff while I listen.',
    'Hi. Did you see the floor today? Really see it?',
  ],
  groups: [
    {
      id: 'marr',
      keywords: ['marr', 'elias'],
      lines: [
        'That\'s the bronze man\'s name, right? I only ever heard it in kindergarten.',
        'Forty days lost. If I was lost for forty days, I\'d keep a notebook too.',
        'The chant doesn\'t say his name. Just what he found. Don\'t you think that\'s weird?',
        'The poster face used to look a bit like him, I think. Now it doesn\'t look like anybody.',
      ],
    },
    {
      id: 'okafor',
      keywords: ['okafor', 'neighbo', 'curtain'],
      lines: [
        'Mr. Okafor complained about something last month. Then the curtains went.',
        'You can see right through his front window now. Where did he go, Danny?',
        'He used to say good morning really loud. I haven\'t heard it in a while.',
        'He was upset about something. I don\'t remember what, just that he was loud about it.',
      ],
    },
    {
      id: 'notebook',
      keywords: ['notebook', 'squares', 'crayon', 'pencil', 'sock', 'paper', 'drawing', 'book', 'write', 'writing', 'wrote'],
      lines: [
        'One square for every walk. The colour of the floor that day. That\'s all it is.',
        'Don\'t tell anyone where I keep it, okay?',
        'Next to each other, no two look different.',
        'I know paper\'s not allowed. That\'s why it\'s small enough for a sock.',
        'I colour it at the table after. You have to remember the floor all the way home.',
      ],
    },
    {
      id: 'statue',
      keywords: ['statue', 'bronze', 'pointing', 'chant', 'hero', 'forty days'],
      lines: [
        'The bronze man points at the hallway entrance. Every day, the same way.',
        'The second graders chant under him. Forty days lost. One rule found. I used to say it too.',
        'He\'s pointing at the entrance. Or he\'s pointing the way back. Depends where you\'re standing.',
        'Nobody looks at his face. They just look where he points.',
      ],
    },
    {
      id: 'coat',
      keywords: ['grey coat', 'gray coat', 'coat', 'walker', 'the man', 'that man', 'his face', 'stranger'],
      lines: [
        'The man in the grey coat walks the other way. Every loop. Eyes on the floor.',
        'He\'s in loop zero, so he doesn\'t count. You said memorize all of it. I did.',
        'He walks like somebody I know. I just never get to see his face.',
        'Never trust a face. That\'s what they say in class. But what if you know the face?',
      ],
    },
    {
      id: 'fountain',
      keywords: ['fountain', 'drink', 'water', 'thirst'],
      lines: [
        'Count to the fifth door. Then look at the wall after it.',
        'Where do fountains go, Danny?',
        'Nobody talks about it. So I stopped asking.',
      ],
    },
    {
      id: 'doors',
      keywords: ['door', 'deadbolt', 'bolt', 'lock', 'slot'],
      lines: [
        'Look at the doors, Danny. Not the handles.',
        'Our front door at home locks on the inside. Look which side theirs lock on.',
        'The doors never open. So what are they for?',
      ],
    },
    {
      id: 'crosswalk',
      keywords: ['crosswalk', 'crossing', 'paint', 'outside', 'stripe', 'street', 'city'],
      lines: [
        'I look at the crosswalk every day. If it changes, I\'ll notice before you.',
        'Some mornings it smells like fresh paint outside. I never see anybody painting, though.',
        'Outside is supposed to be the safe part. Cameras, signs, clean streets.',
        'Everything outside is starting to look the same. Same lampposts, same cameras. Like the hallway.',
      ],
    },
    {
      id: 'poster',
      keywords: ['poster', 'face', 'smil', 'watch', 'three words', 'five words'],
      lines: [
        'Read the whole poster, Danny. Not just the big words.',
        'Everybody reads WATCH FOR DANGER. There\'s more on it. It\'s just smaller.',
        'The face is smiling at nobody. I looked at it for a whole loop once.',
        'Who is the face? Nobody ever says.',
      ],
    },
    {
      id: 'dad',
      keywords: ['dad', 'father', 'papa', 'hook', 'charger'],
      lines: [
        'There are four hooks by the door. And three wristband chargers. I counted twice.',
        'I asked Mom about Dad once. She started talking about the bill.',
        'I don\'t know, Danny. You\'re older. Don\'t you remember anything?',
        'Every time I ask, Mom finds something else to talk about. So I just count the hooks.',
      ],
    },
    {
      id: 'mom',
      keywords: ['mom', 'mother', 'the note', 'her note', 'talk to him'],
      lines: [
        'Mom wrote talk to him. So you\'re talking to me. Is that what this is?',
        'She does the bills at night when she thinks we\'re asleep. I\'m not asleep.',
        'Don\'t tell Mom about the notebook. Okay? Promise.',
        'She looks tired in the mornings. More tired than last month.',
      ],
    },
    {
      id: 'taxes',
      keywords: ['tax', 'bill', 'fridge', 'money', 'eighteen', '18', 'contribution', 'household'],
      lines: [
        'Mom circled my name in red pen. Plus eighteen percent. That\'s me.',
        'It\'s on the fridge. I read it every morning while I eat my cereal.',
        'If I do better, will Mom take it off the fridge?',
        'The bill counts all of us together. So my score costs you too, right?',
      ],
    },
    {
      id: 'score',
      keywords: ['score', 'lowest', 'percentile', 'eastgate', 'elementary', 'rank', 'worst', 'last place', 'remedial'],
      lines: [
        'Lowest at Eastgate Elementary. Somebody has to be.',
        'A percentile means everybody\'s in a line and I\'m at the end. You can see a lot from the end of the line.',
        'I catch enough hairs. I just look at the other stuff too.',
        'My teacher says I look at the wrong things. The ceiling, the corners, the floor. Who decided they\'re wrong?',
      ],
    },
    {
      id: 'cameras',
      keywords: ['camera', 'lamppost', 'safety', 'sleep sound', 'record', 'surveil'],
      lines: [
        'One on every lamppost. INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY.',
        'The cameras in the hallway corners never move. I watched one for a whole loop.',
        'If the cameras see everything, why do they need our wristbands?',
        'I wave at the lamppost ones sometimes. I don\'t know who\'s looking.',
      ],
    },
    {
      id: 'help',
      keywords: ['help', 'stuck', 'hint', 'what do i do', 'how do i', 'advice'],
      lines: [
        'Memorize loop zero. If something\'s different, turn back. If it\'s the same, keep walking.',
        'Look for the loose little things. A hair. A frame. A handle.',
        'Watch the exit sign, not the band. The band dings no matter what.',
        'I can point if you want. I\'m good at looking. Just not at the right things, they say.',
      ],
    },
    {
      id: 'fear',
      keywords: ['scared', 'afraid', 'nervous', 'worried', 'are you ok', 'are you okay'],
      lines: [
        'Not of the loops. I just don\'t like the doors.',
        'A little. Not of getting it wrong. Of you getting it wrong because of me.',
        'Are you? You never look scared. You never look at anything else, either.',
      ],
    },
    {
      id: 'tiles',
      keywords: ['tile', 'floor', 'red', 'pink', 'colour', 'color'],
      lines: [
        'Look at them, Danny. Not for hairs. Just at the colour.',
        'They never change between loops. So they never count. Right?',
        'Pinkish is what you call it when you only look at one day.',
        'I keep track of the floor. One square at a time.',
        'What colour would you say they are? Say it out loud.',
      ],
    },
    {
      id: 'walk',
      keywords: ['walk', 'loop', 'rule', 'exit', 'hallway', 'corridor', 'turn back', 'hair', 'frame', 'handle', 'ding', 'band', 'hesitat', 'clean'],
      lines: [
        'Loop zero, memorize. Different, turn back. Same, keep walking. I know, Danny.',
        'Eight right and we\'re out. One wrong and we\'re back to zero.',
        'The band dings every time you turn. Even when you\'re wrong. So what\'s the ding for?',
        'Our footsteps come back half a second late. Did you ever notice that?',
        'Every walk begins clean. So where does yesterday go?',
      ],
    },
    {
      id: 'who',
      keywords: ['who are you', 'your name', 'yourself', 'about you', 'how old', 'theo'],
      lines: [
        'It\'s me. Theo. Your brother. You\'re being weird, Danny.',
        'I\'m ten. I\'m the lowest at Eastgate. I like pencil crayons.',
        'I\'m the one who looks at the ceiling. You\'re the one who looks at hairs.',
      ],
    },
  ],
  generic: [
    'Have you ever looked at the floor, Danny? Not for hairs. Just at it.',
    'Ask me about my squares. I\'ll show you. Only you.',
    'Mom circled my name on the bill. Did you see?',
    'Mr. Okafor\'s curtains are gone. Did you notice that, or just me?',
    'There are four hooks by the door. Do you know why?',
    'I don\'t know. But I know what I saw.',
  ],
  goodbye: [
    'Okay. I\'ll keep looking.',
    'Okay, Danny. Remember what the floor looks like today.',
    'Okay. Tell me if you see it too.',
  ],
  places: {
    kitchen: {
      greeting: [
        'I\'m not doing anything. It\'s just squares.',
        'Mom left the bill on the fridge again. She circled my name.',
        'Are we going now? Let me finish this square first.',
      ],
      generic: [
        'Look at the fridge, Danny. Mom circled me.',
        'I\'m colouring yesterday\'s square. Want to see the first one?',
        'Four hooks by the door. Three chargers on the counter. Count them.',
        'Mom wrote talk to him. Are you going to?',
        'I need to finish this before we walk. It goes in my sock after.',
      ],
      goodbye: [
        'Fine. I\'ll be here. Writing.',
        'Okay. Let me finish this square.',
      ],
    },
    street: {
      greeting: [
        'Forget yesterday. Okay. I heard you.',
        'Loop zero, memorize. Eight right, we\'re out. I got it, Danny.',
        'We go past the Okafor house. The curtains are still gone.',
      ],
      generic: [
        'Look at the cameras. One on every lamppost.',
        'The bronze man is pointing again. He always points the same way.',
        'How do you forget yesterday on purpose?',
        'Mr. Okafor complained about something. Do you remember what?',
        'I check the crosswalk every morning. Do you?',
      ],
    },
    hallway: {
      greeting: [
        'Danny. Look at the doors. Not the handles.',
        'Shh. Listen. Our footsteps come back half a second late.',
        'Danny. Count to the fifth door. Then look at the wall after it.',
      ],
      generic: [
        'Every door is the same, Danny. Look at one properly.',
        'Read the whole poster. Not just the big words.',
        'Look up, Danny. The cameras in the corners never move.',
        'The man in the grey coat. Look at his wrists.',
        'Look down, Danny. Not for hairs. At the colour.',
      ],
    },
  },
};
