// The old woman behind the green door in the Old Quarter, and the voice on 4060. Very old, sharp and
// warm. Her husband went to work in a grey coat and a red scarf a lifetime ago and did not come home;
// she talks about him in the present tense. Wants: him home for his tea. Habit: offers biscuits,
// and says "he" as if he were in the next room. Afraid of: her green door being matched, because
// then he would walk past it. Will only say when asked about the scarf or the hospital: somebody
// from the hospital came once and asked her about the scarf, and a man they had locked up had
// already described it, down to the dropped stitch (clue 'bronze.wife': group 'scarf').
// All NEW.

export default {
  id: 'wife',
  name: 'Old woman',
  role: 'elder',
  hint: 'Ask about him, the scarf, the door…', // NEW
  clue: { scarf: 'bronze.wife' },
  skip: ['they take him'], // "him" is always her husband here
  greeting: [
    // NEW
    'Oh. I thought you were him. Come in, or don\'t. Mind the mat, he hates a muddy mat.',
    'Good morning. You\'re not the post. The post doesn\'t come any more. Biscuit?',
    'Yes? I\'m listening. I\'m always listening for the door.',
    'Hello, dear. I\'m sitting by the window. He likes to see a light on when he turns the corner.',
    'It\'s getting dark. He\'ll be late. He\'s always late, that man.',
    'Somebody knocking on a green door. That hasn\'t happened in a while.',
  ],
  metAgain: ['You came back. People don\'t, usually. I\'ll put the kettle on.', 'Oh, it\'s you. Not him. You. That\'s nice too.'], // NEW
  first: [
    {
      id: 'scarf',
      keywords: ['scarf', 'red scarf', 'hospital', 'stitch', 'madman', 'doctor', 'knitted', 'knit'],
      lines: [
        // NEW
        'The scarf. I knitted it and dropped a stitch near the end. Years later a woman from the hospital knew about that stitch. A patient of hers had seen it.',
        'A young woman from the hospital came, years ago. Asked me to describe it. Then she told me the stitch before I could. A patient had told her.',
        'They had a man locked up in that hospital for seeing things. He saw my husband\'s scarf. Down to the stitch. So he wasn\'t seeing things, was he.',
        'I don\'t say this to people. A man in the hospital described his scarf, stitch and all. They\'d locked him up for seeing things. He wasn\'t.',
      ],
    },
    {
      id: 'husband',
      keywords: ['husband', 'him', 'is he', 'he is', 'his coat', 'his grey coat', 'missing man', 'missing person', 'notice', 'come home'],
      lines: [
        // NEW
        'He works at the depot across the river. He takes the long way. He likes the tunnels, the silly man.',
        'He has a grey coat and a red scarf, and he always walks with his hands behind his back, like a man inspecting things.',
        'I put a new notice up every spring. Half at the station, half here. He\'s not very good at noticing notices. But somebody might.',
        'He went to work on a Tuesday. He\'s been on his way home ever since. I keep his slippers by the stove.',
      ],
    },
    {
      id: 'door',
      keywords: ['door', 'green door', 'green', 'matched', 'old quarter', 'house'],
      lines: [
        // NEW
        'They want to make my door the same as the others. I said, then how will he know which one is his?',
        'Green. He painted it the week we married. I\'ve had it done every year since, same green. They sent a letter.',
        'If they paint it grey I\'ll paint it back. I\'m old. What are they going to do, give me a bad score?',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'Another one gone, is it. They always go on a weekday. Have you noticed? Never a Sunday.',
      'I don\'t know your neighbours, dear. I know the feeling, though.',
      'Somebody waiting for him? Then he\'s not gone, is he. Not while somebody\'s waiting.',
    ],
    curtains: [
      // NEW
      'I keep my curtains open. He needs to see the lamp.',
      'They took the curtains down in the Rows. Like they\'ve got nothing to hide. Everyone\'s got something.',
      'Lace. My mother made them. Fifty years of sun and they\'re still here. So am I.',
    ],
    statue: [
      // NEW
      'Oh, him. He was a skinny thing once. Now look at him, all bronze and important.',
      'He points at the walk. Everybody walks past. I always thought that was the sad part.',
      'I don\'t mind the bronze man. I think he\'s sorry. You can tell by the shoulders.',
    ],
    greycoats: [
      // NEW
      'They\'re very polite. So was the first lot. Politeness has never once brought anybody home.',
      'Grey coats? My husband has a grey coat. Not like theirs. His has a button missing.',
      'They come by and look at my door. I wave. It confuses them.',
    ],
    wall: [
      // NEW
      'A wall. At my age you\'ve seen them put up a lot of things. They\'ve never taken one down.',
      'He won\'t come home over a wall. He\'ll come by the street, like a gentleman.',
      'Walls keep things in, dear. Don\'t let anybody tell you the other one.',
    ],
    leaving: [
      // NEW
      'Leave? Not till he\'s home. Then we\'ll see.',
      'I left once. On a train, to the seaside, the summer before. It was very windy. I\'d go again.',
      'You go if you can, dear. Somebody has to stay and keep the lamp on, and that\'s me.',
    ],
    walk: [
      // NEW
      'I do mine at home now, on a screen. They put a camera on the shelf to watch me watch. I knit through it.',
      'The walk. In my day there was no walk. There was just walking, and sometimes people didn\'t come back from it.',
      'Look at the faces, dear. They say not to. Look anyway. Somebody might be waiting to be seen.',
    ],
    tiles: [
      // NEW
      'Colour? My eyes aren\'t what they were. But I know green. My door is green.',
      'Everything gets a little more like everything else. I\'ve watched it for sixty years. You don\'t see it in a week.',
      'He liked the old station. Every tile different. He said you could never get lost in a place like that.',
    ],
    percentile: [
      // NEW
      'They put the old ones in a pool, for scores. A pool! At my age.',
      'My percentile? I knit. The knitting doesn\'t care.',
      'He was never any good at tests. Brilliant at people. They don\'t score that.',
    ],
    money: [
      // NEW
      'I\'ve got a jar. It\'s for his birthday. I won\'t touch it, but here, have a biscuit instead.',
      'Money\'s never been the trouble, dear. Time is the trouble.',
      'If you\'re short, the cafe at the market will feed you. Tell her you know the green door.',
    ],
    food: [
      // NEW
      'Biscuit? They\'re his favourite. I buy them every week in case.',
      'I make soup for two. I always have. Tomorrow I\'ll heat the other bowl up.',
      'Sit down and eat something. You\'ve got that hungry look young people get from walking.',
    ],
    family: [
      // NEW
      'Just us two. We wanted children. Then he got held up.',
      'My sister had the house next door. It\'s grey now. Somebody else lives there and says good morning.',
      'He\'s my family. He\'s just late.',
    ],
    friend: [
      // NEW
      'The cafe lady\'s sister sends her greetings through the wall. That\'s a friend, at my age.',
      'Friends are people who remember the same things you do. I\'ve run a bit short.',
      'You could be a friend. Come back Thursday. I make scones Thursdays.',
    ],
    love: [
      // NEW
      'Love? He asked me to dance by stepping on my foot. Then he said sorry for forty years.',
      'Oh, you\'re sweet. Save it for somebody who\'ll wait up for you.',
      'Love is keeping the lamp on, dear. That\'s all it is in the end.',
    ],
    school: [
      // NEW
      'I taught infants, once. They knew every colour in the box. Now there\'s a smaller box.',
      'School is where they tell you what to look at. Home is where you look anyway.',
      'Are you missing school to sit with an old woman? Well. I won\'t tell.',
    ],
    job: [
      // NEW
      'I wait. It\'s full time.',
      'I knit. I keep the lamp. I write the notice again every spring. Busy, really.',
      'I was a teacher. Then I was a wife who waits. The second one doesn\'t retire.',
    ],
    weather: [
      // NEW
      'Cold. He\'ll have the scarf on, at least.',
      'Rain on the window. I like it. Sounds like somebody coming up the path.',
      'Grey sky. It was blue the day he left. I remember because I thought, he won\'t need the scarf.',
    ],
    jokes: [
      // NEW
      'He tells the jokes. He\'ll tell you one when he\'s back. They\'re terrible. You\'ll love them.',
      'What do you call an old woman who waits sixty years? Patient. Ha. That\'s mine, I made it up.',
      'Jokes? At my age everything\'s a bit funny. Especially the forms.',
    ],
    age: [
      // NEW
      'Eighty-eight. Eighty-nine at Christmas. He\'s a year older, but he won\'t look it.',
      'Older than the walk, dear. Older than the slogans.',
      'Old enough to say what I like. Young enough to still bother.',
    ],
    bored: [
      // NEW
      'Bored? Try waiting. You learn to make it interesting. I count cars. There are fewer now.',
      'I\'ll teach you to knit. Nothing boring about dropping a stitch, believe me.',
      'Young people get bored. Old people get tidy. I\'ve tidied everything twice.',
    ],
    help: [
      // NEW
      'Help? Look at people, dear. Properly. That\'s the only help I\'ve ever needed from anybody.',
      'If you\'re frightened, find somebody to be frightened with. It\'s half the size then.',
      'I can\'t help much. I can listen. I\'m very good at listening, I\'ve had practice.',
    ],
    name: [
      // NEW
      'Names? He calls me "love". That\'s the only name I need answering to.',
      'I\'m the green door. Everybody round here knows the green door.',
      'Old woman will do. It\'s accurate.',
    ],
    who: [
      // NEW
      'Just an old woman waiting for her husband. Don\'t look so sorry. It\'s a job like any other.',
      'I live behind the green door. I\'ve lived behind it all my married life.',
      'The one who keeps a lamp on. You\'ll have seen it from the street.',
    ],
    how: [
      // NEW
      'Old. Fine. Waiting. In that order.',
      'Better for a visitor. Sit, you\'re making the room look untidy.',
      'My hands ache and my head\'s clear. I\'ll take that trade.',
    ],
    hello: [
      // NEW
      'Hello, dear. You\'re letting the warm out.',
      'Hello. Don\'t stand on the step like a salesman.',
      'Hello, hello. You have a kind face. I still look at faces.',
    ],
    bye: [
      // NEW
      'Off you go. Come back when you like.',
      'Bye, dear. If you see a man in a red scarf, tell him his soup\'s on.',
      'Goodbye. Close the gate, it swings.',
    ],
  },
  says: {
    sad: [
      // NEW
      'Oh, dear heart. Come and sit. It doesn\'t have to make sense to be heavy. Who do you have at home?',
      'Sad is allowed in this house. Have a biscuit and tell me. I\'m not going anywhere.',
    ],
  },
  generic: [
    // NEW
    'Sorry, dear, I was listening for the gate.',
    'He\'d like you. He likes people who ask things.',
    'Speak up, I\'ve one good ear and it\'s pointed at the door.',
    'I don\'t know about that. I know about soup and scarves and waiting.',
    'Did you hear that? No. Just the wind.',
    'Have another biscuit. They\'re going soft.',
    'Sixty years I\'ve kept this lamp. The bulb\'s new. The lamp\'s not.',
    'You young people talk so fast. He does too. Did.',
    'When he\'s back I\'ll introduce you. He\'ll tell you a terrible joke.',
    'I keep his chair turned to the window. So he can see himself coming.',
    'Funny, isn\'t it, how a city can forget a person. I haven\'t.',
    'My hands are cold. Pass me that blanket, would you? The red one.',
  ],
  goodbye: [
    // NEW
    'Mind the step.',
    'Goodbye, dear. Thank you for knocking.',
    'Come back Thursday. Scones.',
    'Off you go. I\'ll leave the lamp on.',
    'Bye now. Look at faces.',
  ],
  places: {
    phone: {
      greeting: [
        // NEW
        'Hello? Is that you? Oh. No. Hello.',
        'Four-oh-six-oh. Yes? Speak up, dear, it\'s a bad line. It\'s always been a bad line.',
        'Hello. I\'m here. I\'m always here. Who is it?',
        'You\'ve rung an old woman at a strange hour. That\'s alright. I don\'t sleep much.',
      ],
      generic: [
        // NEW
        'The line crackles. He used to say it was the river under the wires.',
        'Still there, dear? I can hear you breathing. That\'s fine. I like to hear somebody.',
        'You could come round. The green door in the Old Quarter. You can\'t miss it.',
        'Nobody rings this number. I keep it for him.',
      ],
      goodbye: [
        // NEW
        'Ring again. Nobody does.',
        'Bye, dear. I\'ll keep the line free.',
      ],
    },
  },
  prompt: {
    listener: 'A young stranger has knocked at your green door, or rung your telephone. You do not know them, and you are glad of them.', // NEW
    voice:
      'You are a very old woman, eighty-eight, behind the green door in the Old Quarter. Sharp, warm, funny, unhurried. You offer biscuits. Your husband went to work in a grey coat and a red scarf when you were young and did not come home; you always talk about him in the present tense, as if he were late. You are afraid they will paint your green door grey and he will walk past it. You never say what happened to him, never name anyone, and never explain the walk. You might say: "He\'s been on his way home ever since." "Look at faces, dear. They say not to. Look anyway."', // NEW
    knows: [
      'Every spring you put up a notice for him: half at the old station, half in the Old Quarter. Your number is 4060.', // NEW
      'Long ago a young woman from the hospital came and asked you to describe his scarf. You knitted it and dropped a stitch near the end. She already knew about the stitch: a patient who was locked up for seeing things had described it. So he was not seeing things. You say this only if they ask about the scarf or the hospital, slowly, as something you do not tell people. You never say who the patient was.', // NEW
      'The city wants to match your green door to the others. You have repainted it green every year.', // NEW
    ],
    places: {
      phone: 'You are on the telephone, late, in your chair by the window. The line crackles. You like hearing a voice.', // NEW
    },
  },
};
