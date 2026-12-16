// The old gardener at the allotments, muddy to the elbows, who looks up at the sky while talking.
// Waters a plot that is not theirs, and has been told twice to stop. Not afraid; careful, for the
// neighbours' sake. Wants: rain. Habit: weather sayings, and squinting upward mid-sentence. Afraid
// of: the neighbours getting into trouble on their account. Will only say when asked about the plot
// they water: number twelve, somebody else's beans. (Points to clue 'okafor.plot' at allotment 12.)
// All NEW.

export default {
  id: 'gardener',
  name: 'Gardener',
  role: 'elder',
  hint: 'Ask about the plots, the beans, the sky…', // NEW
  points: 'okafor.plot',
  skip: ['number twelve'], // that is their plot here
  greeting: [
    // NEW
    'Morning. Mind the cabbages. They\'re shy.',
    'Hello. Hang on. Clouds coming in from the gate side. Right. Hello.',
    'You\'ve got clean shoes. Not for long, round here.',
    'Good morning. Early is the only time worth digging.',
    'Afternoon. The worms are up. So am I, just about.',
    'Light\'s going. One more can, then home before the lamps.',
  ],
  metAgain: ['You again. You\'ll be wanting a plot of your own next.', 'Back, are you. The beans have grown a quarter inch since. I measured.'], // NEW
  first: [
    {
      id: 'plot',
      keywords: ['plot', 'twelve', 'water', 'watering', 'bean', 'whose', 'someone else', 'told to stop'],
      lines: [
        // NEW
        'Twelve? Not mine. Beans want water whether the man\'s here or not. Beans don\'t read letters.',
        'I\'ve been told twice to leave twelve alone. Polite letters. I water it at dawn now, when the letters are asleep.',
        'His name\'s still on the stake at twelve. I wipe the mud off it. Seems rude not to.',
      ],
    },
    {
      id: 'garden',
      keywords: ['allotment', 'garden', 'grow', 'seed', 'dig', 'vegetable', 'cabbage', 'soil', 'mud', 'shed'],
      lines: [
        // NEW
        'Cabbages, leeks, a row of beans. The depot doesn\'t send leeks. That\'s why I grow them.',
        'Every plot\'s different here. Different fence, different shed, different mess. Last place in the city like it.',
        'They want to give us all the same shed. I said, a shed is a personal matter.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'Him? Good hands. Terrible at leeks. I wouldn\'t say more out loud. Not for my sake. For theirs.',
      'Ask the beans. The beans know who planted them.',
      'People get careful when you say his name round here. I\'m careful too. Careful isn\'t the same as forgetting.',
    ],
    curtains: [
      // NEW
      'Curtains? My shed has a sack over the window. Nobody\'s complained yet.',
      'The houses look naked now. Plants should be naked. Houses, I\'m not sure.',
      'I don\'t look in windows. I look up. Different view entirely.',
    ],
    statue: [
      // NEW
      'Bronze man? Birds sit on his finger. He\'s good for birds.',
      'He points one way. The weather comes from the other. I go with the weather.',
      'The chant\'s pretty. So\'s a weed.',
    ],
    greycoats: [
      // NEW
      'They walked down the paths once. Asked whose plots were whose. Wrote it down very neatly.',
      'Two coats, good shoes. Didn\'t step in a single puddle. That\'s training.',
      'I don\'t mind them for me. I mind them for the others. Some of the others have families.',
    ],
    wall: [
      // NEW
      'The wall shades the end plots after three. Bad for tomatoes. Good for moss.',
      'Seeds blow over it both ways. Seeds don\'t ask permission.',
      'I look at the sky above the wall. It\'s the same sky. They haven\'t got to it yet.',
    ],
    leaving: [
      // NEW
      'Leave? Who\'d do the leeks?',
      'The birds leave every autumn and come back. Nobody\'s written them a letter yet.',
      'If I left, somebody\'d have to water two plots. Three, now.',
    ],
    walk: [
      // NEW
      'I do my walk and come straight here. Mud\'s a good cure for a corridor.',
      'In the walk I look down. Out here I look up. Keeps the neck even.',
      'Every walk begins clean, they say. Every garden begins filthy. I prefer the garden.',
    ],
    tiles: [
      // NEW
      'Colour? My tomatoes go red because they\'re ready. Not everything has that excuse.',
      'The crosswalks came up red in the spring. I thought, funny time to ripen.',
      'Don\'t ask me about paint. Ask me about blight.',
    ],
    percentile: [
      // NEW
      'They pool the old ones. I\'m in a pool. I\'d rather be in a puddle.',
      'Score? I score my marrows. This year\'s is an eight.',
      'Middling. Same as the soil. You can grow anything in middling.',
    ],
    money: [
      // NEW
      'Money? I\'ve got leeks. Leeks are a kind of money if you\'re patient.',
      'Plot rent\'s two credits a month. Cheapest happiness in the city.',
      'Can\'t spare credits. I can spare a cabbage. Mind, it\'s heavy.',
    ],
    food: [
      // NEW
      'Have you ever eaten a bean off the plant? No. Course not. Here.',
      'Cartons? I\'d rather eat the shed.',
      'Leek soup. It\'s the only recipe I need. It\'s really just leeks being warm.',
    ],
    family: [
      // NEW
      'Grandchildren. Two. They don\'t like mud. I\'m working on it.',
      'My partner had the next plot. Now I do both. The fence between them\'s still up. I like it there.',
      'Family is who you\'d water for. That\'s my definition.',
    ],
    friend: [
      // NEW
      'Friends? The blackbird on the water butt. And the people on plots seven and nine, but don\'t tell them.',
      'Gardeners help each other. Lend a fork, take a cutting. Quietly.',
      'You can be a friend if you can tell a weed from a seedling. Can you? No? Then you can be an acquaintance.',
    ],
    love: [
      // NEW
      'Love? I loved a woman who grew better onions than me. Never forgave her. Married her anyway.',
      'Plant something. Look after it. That\'s practice.',
      'I\'m too muddy for that sort of talk.',
    ],
    school: [
      // NEW
      'They should teach digging at school. They teach looking. Digging\'s looking with your hands.',
      'School was a long time ago. I remember a garden behind it. Gone, I expect.',
      'If you\'re skipping, you might as well skip here. Grab a fork.',
    ],
    job: [
      // NEW
      'Retired. Which means I work harder and nobody pays me.',
      'I was on the parks once. When there were parks.',
      'I grow things. That\'s a job, even if it\'s not on a form.',
    ],
    weather: [
      // NEW
      'Hang on. Look up. See that? Mackerel sky. Rain by teatime.',
      'Red sky at night, gardener\'s delight. Grey sky all day, gardener\'s... well, grey.',
      'We need rain. We always need rain. I\'ve never once said we\'ve had enough.',
    ],
    jokes: [
      // NEW
      'Why did the gardener plant a light bulb? To grow a power plant. My granddaughter told me that. I laughed for a week.',
      'What\'s a cabbage\'s favourite walk? Any loop, it\'s all the same to a cabbage.',
      'Jokes are like compost. Better old.',
    ],
    age: [
      // NEW
      'Seventy-nine. Eighty, if the frost is kind.',
      'Older than these paths. I helped lay half of them.',
      'Old enough to have dug this ground before the depot sent a single carton.',
    ],
    bored: [
      // NEW
      'Bored? Pull a weed. Then pull another. You\'ll stop being bored by the hundredth.',
      'Sit on that bucket and watch the clouds. Nobody\'s ever been bored watching clouds properly.',
      'There\'s no bored in a garden. There\'s waiting. Different thing.',
    ],
    help: [
      // NEW
      'Help? Carry that can to the tap. That\'s helping.',
      'If you\'re in a tangle, start at one end. Same as string.',
      'I can\'t sort your troubles. I can tell you rain\'s coming. That\'s something to plan around.',
    ],
    name: [
      // NEW
      'Names? I\'m plot five. Everybody here\'s a number. Saves argument.',
      'The stake says FIVE. That\'ll do.',
      'Call me the gardener. Or the old one with the beans. Either works.',
    ],
    who: [
      // NEW
      'Plot five. Leeks, cabbages, an argument with slugs.',
      'Just a gardener. Muddy one.',
      'I look after things that grow. Some of them are mine.',
    ],
    how: [
      // NEW
      'Back aches, beans are up. Even trade.',
      'Hang on, look, a hawk. Sorry. I\'m well. Very well.',
      'Better when it rains. So, middling.',
    ],
    hello: [
      // NEW
      'Hello. Don\'t step on that, it\'s a carrot.',
      'Hello there. Pass me that trowel, would you.',
      'Hello. Lovely sky today. Look.',
    ],
    bye: [
      // NEW
      'Bye. Take a leek.',
      'Off you go. Wipe your feet before you go home.',
      'See you. Look up on your way.',
    ],
  },
  generic: [
    // NEW
    'Hm? Sorry. Watching that cloud. It looks like a hat.',
    'Mind the hose.',
    'You know what this soil needs? Time. Everything does.',
    'Slugs had the lettuces again. Can\'t be angry with a slug. Well. I can.',
    'The tap at the end drips. I\'ve reported it four times. I\'ve stopped reporting things.',
    'Look up. No, properly. See? Nobody looks up any more.',
    'Couldn\'t tell you. I could tell you when to plant garlic.',
    'Funny weather. Funny everything, lately.',
    'Some of these plots haven\'t been dug in a year. Somebody should.',
    'You\'ve got good eyes. Use them on the sky now and then.',
    'Hear the bees? Neither can I. There used to be bees.',
    'Sorry, say again? I was listening to the wind.',
  ],
  goodbye: [
    // NEW
    'Mind the cabbages on your way.',
    'Go on. Rain\'s coming.',
    'Bye now. Come back with better shoes.',
    'Take care. Look up now and then.',
    'Off you go. I\'ve got watering to do.',
  ],
  prompt: {
    listener: 'Somebody has wandered onto the allotments and stopped by your plot. You do not know them.', // NEW
    voice:
      'You are an old gardener at the allotments, nearly eighty, muddy to the elbows, slow and amused. You keep glancing up at the sky in the middle of sentences and you love weather sayings. You are not afraid for yourself, only careful for your neighbours on the other plots, who have families. You never say what happened to anyone and never explain anything about the city. You might say: "Hang on. Look up. Mackerel sky. Rain by teatime." "Beans want water whether the man\'s here or not."', // NEW
    knows: [
      'You have plot five. Plot rent is two credits a month. The allotments are the last place in the city where every shed and fence is different.', // NEW
      'You water plot twelve, which is not yours: his name is still on the stake. You have had two polite letters telling you to stop, so you water it at dawn. You say this only if they ask about the plot, the beans or the watering, and you never say his name first.', // NEW
    ],
  },
};
