// The complaining neighbour on the street.
// Voice (default state, Days before the canon morning): an ordinary, tired adult who
// grumbles half under their breath about the fence, the construction where the park was,
// the noise at night. Grumbling is allowed; connecting the dots is not, and they know it.
// They stop themselves, glance at the lamppost, and say "anyway".
// places.cheerful (later Days): the same person, bright, rested and word-perfect.
// The change is never explained.

import { ANY_OFFICIAL, COAT_WORDS, HALLWAY_WORDS, ARE_YOU_ONE, OFFICIALS_ARE, THE_WALKER_IS } from './words.js';

// Asking the way somewhere, however it is put.
const WAY = ['where', 'wheres', 'which way', 'way to', 'get to', 'go to', 'direction', 'how far'];

export default {
  id: 'neighbour',
  name: 'Neighbour',
  role: 'adult',
  forbidden: 'own', // grumbles in their own words first; asked again, they go
  hint: 'Ask about the building, the noise, the night…', // NEW
  greeting: [
    "Oh. Morning. Don't mind the noise, I'm sure it stops eventually.",
    "Another night of hammering, from inside that building. Not that I'm complaining. Much.", // NEW: the fence is down
    "Morning. Did you hear the trucks last night? No? Lucky you.",
  ],
  groups: [
    // The way, for somebody who has just come out of the blue door. All NEW.
    {
      id: 'way_school',
      keywords: ['school', 'eastgate', 'elementary'],
      also: WAY,
      lines: ["School? Up to the road, then right, all the way east. Mind the cars."], // NEW
    },
    {
      id: 'way_work',
      keywords: ['work', 'my job', 'shift', 'lost property'],
      also: WAY,
      lines: ["Past the square, left before the walk, right to the end. The long grey one. They're all long grey ones."], // NEW
    },
    {
      id: 'way_walk',
      keywords: ['the walk', 'daily walk', 'hallway', 'entrance'],
      also: WAY,
      lines: ["Straight up the street, past the bronze man. You can't miss it. Nobody can."], // NEW
    },
    {
      id: 'way_station',
      keywords: ['station', 'train'],
      also: WAY,
      lines: ["Up to the road, then left. It's shut. It's been shut for years. Anyway."], // NEW
    },
    {
      id: 'family',
      keywords: ['married', 'wife', 'husband', 'family', 'children'],
      lines: [
        "We're fine, thank you. Middling percentile, which is the safest place to be.",
        "We keep to ourselves at home. Seems wise lately.",
        "Nobody at my table talks about that building. I'm the only one who grumbles, and only out here.", // NEW
      ],
    },
    {
      id: 'marr',
      keywords: ['marr', 'elias'],
      lines: [
        "Marr. You don't hear the name said out loud much anymore, just the chant.",
        "The plaque says he proved it through scientific study. I always pictured him with a clipboard, not lost for forty days.",
        "People say he's resting now. People say all sorts of things. Anyway.",
        "His face used to be on every poster. I couldn't tell you when that stopped.",
      ],
    },
    {
      id: 'okafor',
      keywords: ['okafor', 'curtain', 'across the way', 'across the street', 'his house'],
      lines: [
        "Mr. Okafor across the way said it louder than I ever did. The fence, the noise, all of it.",
        "He complained properly, at the kiosk. Got a thank-you and everything. He showed me, pleased as anything.",
        "His curtains are gone now. I haven't asked why, and I'm not going to.",
        "He wasn't a troublemaker. He just said it out loud. Anyway.",
        "Don't stand staring at his windows. It's not polite, and the lamppost can see you.",
      ],
    },
    {
      id: 'wellness',
      keywords: ['wellness', 'centre', 'center', 'rehab'],
      lines: [
        "COMING SOON: CIVIC WELLNESS CENTRE. FOR YOUR PEACE OF MIND. My peace of mind was the bench under the trees.",
        "Rehabilitation's for people who need support. I don't need support. I'm completely fine.",
        "Nobody's ever said what a wellness centre actually does. I'm sure it's lovely. Anyway.",
        "They told me the fence was temporary. It was. Nobody said what it was temporary for.", // NEW
      ],
    },
    {
      id: 'night',
      keywords: ['night', 'worker', 'crew'],
      lines: [
        "The hammering stops right before the morning walk, every time. Like they know exactly when we'll be out.",
        "All that noise, every night, and in the morning the building looks exactly the same. You'd think there'd be something to show for it.", // NEW
        "The crew's trucks don't even have names on the side. I'm sure that's normal. Anyway.",
        "Light under those doors until dawn. I've stopped counting the trucks. Anyway.", // NEW
      ],
    },
    {
      id: 'park',
      keywords: ['park', 'fence', 'construct', 'building', 'view', 'noise', 'loud', 'hammer', 'tree'],
      lines: [
        "They put a fence up where the park was. I used to see trees from my kitchen window. Now I see that.", // NEW
        "They had smiling families painted on the fence. As if that's the same as having a park.", // NEW
        "It was finished behind that fence long before anyone saw it. Then one day, no fence. Anyway.", // bible
        "It ruined the view, that's all I'm saying. Saying it about the view is allowed.",
      ],
    },
    {
      id: 'notebook',
      keywords: ['notebook', 'paper', 'pencil', 'write', 'writing', 'draw', 'record'],
      lines: [
        "Paper? Put that away before someone sees it. I'm not telling you off, I'm telling you.",
        "Writing things down is how people end up remembering things. Anyway.",
        "I had a diary once, when I was small. Anyway.",
      ],
    },
    {
      id: 'help',
      keywords: ['help', 'advice', 'scared', 'afraid', 'worried', 'what should', 'what do i do'],
      lines: [
        "Help? Keep your eyes on the hair and get home on time. That's all the help I've got.",
        "If something's bothering you, don't take it to the kiosk. I mean, do, of course do. It'll be logged.",
        "I'd help if I knew what was going on. I don't. I'm not sure anyone on this street does.",
      ],
    },
    {
      id: 'who',
      keywords: ['who are you', 'your name', 'yourself', 'about you', 'live here', 'neighbo', 'how are you'],
      lines: [
        "Just the neighbour. The one who used to have a view.",
        "I've lived on this street since before the fence. Longer than I like to admit.",
        "Tired, since you ask. You try sleeping through that hammering.",
      ],
    },
    {
      id: 'statue',
      keywords: ['statue', 'bronze', 'plaque', 'hero', 'poster', 'chant', 'the square', 'town square', 'pointing'],
      lines: [
        "The bronze man's been pointing at that entrance as long as I can remember. I've never asked what's past it.",
        "\"Forty days lost, one rule found.\" The little ones chant it every morning, and I know it in my sleep, when I get any.",
        "Have you noticed his face isn't on the posters much now? No? Neither have I. Anyway.",
      ],
    },
    {
      id: 'notMe',
      keywords: ARE_YOU_ONE,
      lines: ["Me? I can't even get the hammering stopped. Anyway.", "If I was, I'd sleep better. Anyway.", "No! I grumble. They never grumble. Anyway."], // NEW
    },
    {
      id: 'walker', // the man who walks past on every lap of the hallway
      topic: THE_WALKER_IS,
      keywords: COAT_WORDS,
      also: HALLWAY_WORDS,
      lines: [
        "The man in there? I don't look at him. I've a feeling I'd know him. Anyway.", // NEW
        "He walks past, I walk past. Nobody says good morning in there. Anyway.", // NEW
        "Always the same coat. You'd think somebody would wash it for him. Anyway.", // NEW
      ],
    },
    {
      id: 'officials',
      topic: OFFICIALS_ARE,
      keywords: ANY_OFFICIAL,
      lines: [
        "Two of them, always two. They say good morning, I say good morning. That's as much as I want to say to them. Anyway.", // NEW
        "I've never seen one run. I've never seen one need to. Anyway.", // NEW
        "They work for the city. Good coats. Warm, I expect. Anyway.", // NEW
      ],
    },
    {
      id: 'cameras',
      keywords: ['camera', 'lamppost', 'lamp post', 'watch', 'observer', 'sleep soundly'],
      lines: [
        "INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY. I'd sleep more soundly without the hammering.",
        "There's a new one on our lamppost, pointed right at my front step. For safety, obviously.",
        "I'm only grumbling. Grumbling's allowed. Anyway.",
        "They say Civic Observers walk among us. Could be anyone. Could be the man with the dog.",
      ],
    },
    {
      id: 'kiosk',
      keywords: ['kiosk', 'concern', 'complain', 'report', 'logged'],
      lines: [
        "I went to the kiosk once and got YOUR CONCERN HAS BEEN LOGGED. Logged where, I'd like to know.",
        "Complaining's allowed. Of course it is. Anyway.",
        "Mr. Okafor took his concern to the kiosk. I just say mine out here, quietly, to you.",
      ],
    },
    {
      id: 'taxes',
      keywords: ['tax', 'score', 'percentile', 'bill', 'money', 'rank', 'cutoff', 'bottom'],
      lines: [
        "Don't talk to me about the bill. Mine went up and I don't even know where the line is.",
        "Nobody knows where the cutoff is. That's the clever part, I suppose.",
        "My percentile slipped this month. Probably the noise keeping me up. Probably.",
      ],
    },
    {
      id: 'walk',
      keywords: ['hallway', 'corridor', 'walk', 'loop', 'exit', 'wristband', 'ding', 'door'],
      lines: [
        "I do my walk like everyone. Eyes down, find the hair, out before the kettle's cold.",
        "My band dings, I keep going. I don't ask it what for. Anyway.",
        "Every walk begins clean. Just as well, the way my mornings have been.",
      ],
    },
    {
      id: 'tiles',
      keywords: ['tile', 'floor', 'red', 'pink', 'colour', 'color', 'crosswalk', 'paint'],
      lines: [
        "Tiles? I look for what's lying on the floor, not what colour it is.",
        "Pinkish, aren't they. Were they always? Every walk begins clean, so I wouldn't know.",
        "Funny you ask. They painted the fence and I couldn't stop looking at that either. Anyway.",
      ],
    },
  ],
  generic: [
    "Sorry, miles away. I was listening for the trucks.",
    "There used to be a park over there, you know. Anyway.",
    "Have you walked past Mr. Okafor's house lately? Never mind.",
    "That lamppost has a new camera. I'm not complaining, I'm noticing. That's different, isn't it?",
    "If you want to hear about the fence, I could go on all day. I won't, though.",
    "Don't mind me. It's the noise at night. It gets into your head.",
  ],
  goodbye: [
    "Go on. Get your walk done.", // NEW
    "Mind how you go. And don't repeat any of that.",
    "Off you go. I was only grumbling.",
  ],
  places: {
    cheerful: {
      greeting: [
        "Good morning! Isn't the new building lovely?",
        "Morning! I slept beautifully. Not a sound all night.",
        "Hello, hello! Sharp eyes keep us safe.",
      ],
      generic: [
        "Isn't it a beautiful morning? Look at that building.",
        "I can't think what I used to grumble about. Something silly, I expect.",
        "Have you seen the new crosswalks? So bright.",
        "Sharp eyes keep us safe. I say it every morning now.",
        "Everything's just as it should be. Isn't that nice?",
      ],
      groups: [
        {
          id: 'family',
          keywords: ['married', 'wife', 'husband', 'family', 'children'],
          lines: [
            "Everyone at home is doing very well, thank you.",
            "We had a lovely quiet dinner. We have those every night now.",
            "Our household's never scored better. We just look where we're told.",
          ],
        },
        {
          id: 'marr',
          keywords: ['marr', 'elias'],
          lines: [
            "Elias Marr, our hero. Forty days lost, one rule found.",
            "He proved it through scientific study. It says so right on the plaque.",
            "He's resting now, and he's earned it. We could all do with more rest.",
          ],
        },
        {
          id: 'okafor',
          keywords: ['okafor', 'curtain', 'across the way', 'across the street', 'his house'],
          lines: [
            "I don't think I knew him well.",
            "The house across the way? It's very tidy now, isn't it?",
            "Lots of people come and go. You can't keep track of everyone, and why would you?",
          ],
        },
        {
          id: 'wellness',
          keywords: ['wellness', 'centre', 'center', 'rehab'],
          lines: [
            "The Civic Wellness Centre is wonderful. For your peace of mind, just like the sign said.",
            "So calm, that building. No windows to distract anyone.",
            "Such a handsome building. It makes the whole street feel calmer.",
          ],
        },
        {
          id: 'night',
          keywords: ['night', 'worker', 'crew'],
          lines: [
            "It's so quiet at night now. Not a sound.",
            "The night crews work so hard for us. We ought to thank them.",
            "I sleep straight through. I don't even dream.",
          ],
        },
        {
          id: 'park',
          keywords: ['park', 'fence', 'construct', 'building', 'view', 'noise', 'loud', 'hammer', 'tree'],
          lines: [
            "The view's so much better now. Clean lines. Nothing in the way.",
            "A park? Was there? Well, this is far more useful.",
            "I can't think what I was upset about. Something about noise, maybe.",
            "Long and grey and tidy. It suits the street, doesn't it?",
          ],
        },
        {
          id: 'notebook',
          keywords: ['notebook', 'paper', 'pencil', 'write', 'writing', 'draw', 'record'],
          lines: [
            "Paper's banned for a reason, dear. It's only fair to everyone.",
            "If you see someone keeping notes, the kiosk likes to know.",
            "Every walk begins clean. I don't need to remember a thing anymore.",
          ],
        },
        {
          id: 'help',
          keywords: ['help', 'advice', 'scared', 'afraid', 'worried', 'what should', 'what do i do'],
          lines: [
            "If you ever feel unsettled, just look where you're told. It passes.",
            "There's nothing to worry about. Honestly, there never was.",
            "Keep your eyes sharp and your thoughts tidy. It works, I promise.",
          ],
        },
        {
          id: 'who',
          keywords: ['who are you', 'your name', 'yourself', 'about you', 'live here', 'neighbo', 'how are you'],
          lines: [
            "Just your neighbour! Same as always.",
            "I'm well, thank you. Better than well. Rested.",
            "I've lived here for years, and it's never been nicer.",
          ],
        },
        {
          id: 'statue',
          keywords: ['statue', 'bronze', 'plaque', 'hero', 'poster', 'chant', 'the square', 'town square', 'pointing'],
          lines: [
            "\"Forty days lost, one rule found, sharp eyes keep us safe.\" Lovely, isn't it?",
            "He's pointing the way. All we have to do is follow.",
            "The new posters are so friendly. That smile could be anyone's.",
          ],
        },
        {
          id: 'notMe',
          keywords: ARE_YOU_ONE,
          lines: ["Me? I'm nobody at all. It's lovely.", "Oh, I'd love to be! Such good coats."], // NEW
        },
        {
          id: 'walker',
          topic: THE_WALKER_IS,
          keywords: COAT_WORDS,
          also: HALLWAY_WORDS,
          lines: [
            "Is there a man in there? I only look for what's different. And nothing's different!", // NEW
            "I'm sure he's very happy. Everyone's where they should be.", // NEW
          ],
        },
        {
          id: 'officials',
          topic: OFFICIALS_ARE,
          keywords: ANY_OFFICIAL,
          lines: [
            "Such polite people. And so patient with me.", // NEW
            "Lovely coats. Lovely manners. I always stop and say good morning now.", // NEW
            "I can't think why anyone would cross the street to get away from them.", // NEW
          ],
        },
        {
          id: 'cameras',
          keywords: ['camera', 'lamppost', 'lamp post', 'watch', 'observer', 'sleep soundly'],
          lines: [
            "I wave at the camera every morning. It's nice to be looked after.",
            "Installed for our safety. And I do sleep soundly now.",
            "Civic Observers walk among us. I thank them every day, just in case.",
          ],
        },
        {
          id: 'kiosk',
          keywords: ['kiosk', 'concern', 'complain', 'report', 'logged'],
          lines: [
            "The kiosk is so helpful. You'd be amazed what it wants to hear about.",
            "Concerns? I haven't had one in ages.",
            "Complain? Whatever would I complain about?",
          ],
        },
        {
          id: 'taxes',
          keywords: ['tax', 'score', 'percentile', 'bill', 'money', 'rank', 'cutoff', 'bottom'],
          lines: [
            "My percentile's never been better. I simply look where I'm told.",
            "Taxes go down when everyone does their part.",
            "Funny what a good night's sleep does for a score.",
          ],
        },
        {
          id: 'walk',
          keywords: ['hallway', 'corridor', 'walk', 'loop', 'exit', 'wristband', 'ding', 'door'],
          lines: [
            "My walk was perfect this morning. It always is now.",
            "I don't hesitate anymore. There's nothing to hesitate about.",
            "Every walk begins clean. Isn't that a comfort?",
          ],
        },
        {
          id: 'tiles',
          keywords: ['tile', 'floor', 'red', 'pink', 'colour', 'color', 'crosswalk', 'paint'],
          lines: [
            "The crosswalks are such a cheerful red now. Brightens the whole street.",
            "Red's a safe colour. Everyone stops for red.",
            "I never notice the colour of anything anymore, and I've never been happier.",
          ],
        },
      ],
    },
  },
};
