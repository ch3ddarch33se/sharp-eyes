// Mom, in the kitchen (and on Days mode mornings). The player is her older son Daniel.
// Voice: tired, loving, scared of the tax bill. Calls him Daniel or "love". Proud of his score
// and leans on it; frightened for Theo. Never says a word against the walk and gently corrects
// the boys when they come close. Changes the subject about the past or the father, every time.

export default {
  id: 'mom',
  name: 'Mom',
  hint: 'Ask about the bill, Theo, the walk, the park…',
  greeting: [
    "Morning, love. There's toast if you want it, and please make sure your brother eats something.",
    "Daniel. You're up early. Did you see the note I left on the fridge?",
    "Oh, good, you're here. Keep your voice down, love, Theo's still getting his shoes on.",
  ],
  groups: [
    {
      id: 'marr',
      keywords: ['marr', 'elias'],
      lines: [
        "Elias Marr. Forty days lost, one rule found, you used to sing it in the bath. Why are you asking about him now?",
        "He was very brave, and we're all very grateful. I haven't seen his face on a poster in a while, have you?",
        "Proved through scientific study. That's what the plaque says, love, and that's enough for breakfast.",
        "I saw him once on the news screen when I was a girl, waving. He doesn't wave anymore, I suppose he's resting.",
      ],
    },
    {
      id: 'okafor',
      keywords: ['okafor', 'neighbo', 'curtain', 'grey coat', 'gray coat'],
      lines: [
        "Mr. Okafor. He always waved when I took the bins out. Eat your toast, love.",
        "He had a lot of opinions about the construction, that's all I know. Some people can't let a thing go.",
        "The curtains are gone, yes. I'm sure there's a reason. Please don't stop and stare at the house on your way past.",
        "We don't talk about other people's business in this kitchen. Did you remember your wristband?",
      ],
    },
    {
      id: 'dad',
      keywords: ['dad', 'father', 'husband', 'hook', 'charger'],
      lines: [
        "Have you had breakfast? You can't walk on an empty stomach, love.",
        "Your shoes are by the door. The left lace is coming undone again.",
        "Look at the time. You two will be late if you stand here asking me things.",
        "Is it going to rain, do you think? Take the umbrella, the blue one.",
        "There's one piece of toast left and your brother hasn't touched his. Make sure he eats it.",
      ],
    },
    {
      id: 'notebook',
      keywords: ['notebook', 'paper', 'pencil', 'crayon', 'drawing', 'sock'],
      lines: [
        "Is he writing in that thing again? Paper isn't allowed on the walk, love, you know that.",
        "I don't want to know what's in it. I just want it to stay at home where it belongs.",
        "He colours a little square every day, I've seen him at the table. What does he think he's keeping track of?",
        "If you see it in his sock, take it out before the entrance. Please, Daniel. For me.",
      ],
    },
    {
      id: 'review',
      keywords: ['review', 'report'],
      lines: [
        "It's only a review, love. They look at the numbers, they see we're a good family, and it's over.",
        "It isn't your fault. It isn't. Just walk well today, that's all anyone needs.",
        "They sent a second letter. I put it in the drawer so your brother wouldn't see it.",
        "Did something happen in the hallway yesterday? You don't have to tell me. I just need to know if it'll happen again.",
      ],
    },
    {
      id: 'score',
      keywords: ['score', 'percentile', 'grade', 'rank', 'top walker'],
      lines: [
        "Top walker in grade eleven. I tell everyone at work, I can't help it.",
        "Your score holds this house up, love. I know that's a lot to carry.",
        "If you can get your brother anywhere near yours, it would change everything. Can you?",
        "They put your name on the board at school again, didn't they? Your brother never mentions his.",
      ],
    },
    {
      id: 'bill',
      keywords: ['bill', 'fridge', 'contribution', 'eighteen', '18', 'percent', 'money', 'circle'],
      lines: [
        "Eighteen percent, Daniel. On top of everything else. I circled it so I'd stop pretending I hadn't seen it.",
        "I wrote talk to him, and then I couldn't. I thought maybe it would sound better from you.",
        "Don't look at it too long, it doesn't change. Just help him bring the line down.",
        "The full breakdown's on the back, if you want to see it. I'd rather you didn't.",
      ],
    },
    {
      id: 'taxes',
      keywords: ['tax'],
      lines: [
        "The household's average sets the bill, love, you know how it works. Yours keeps us afloat.",
        "We'll manage. We always manage. I just don't know how many more months of this we can manage.",
        "If it goes up again, I'll take extra shifts. Don't tell your brother I said that.",
      ],
    },
    {
      id: 'past',
      keywords: ['before', 'used to', 'remember', 'old days', 'history', 'when you were', 'fountain', 'growing up'],
      lines: [
        "That was a long time ago. Are your shoes on?",
        "I don't really think about before, love. Today's enough to be going on with.",
        "Things were different, that's all. Every walk begins clean, isn't that what you tell your brother?",
        "A fountain? You were always thirsty as a little boy, I'll give you that. Now drink your juice.",
      ],
    },
    {
      id: 'worry',
      keywords: ['scared', 'afraid', 'worr', 'tired', 'how are you', 'sad', 'upset', 'cry'],
      lines: [
        "I'm fine, love. Just tired. The bill kept me up again.",
        "Worried? Every mother worries. Mine worried about me, and look, I turned out fine.",
        "Don't you start worrying too. One of us has to sleep at night.",
        "I'm not scared. I'm careful. There's a difference, isn't there?",
      ],
    },
    {
      id: 'tiles',
      keywords: ['tile', 'floor', 'red', 'pink', 'colour', 'color', 'crosswalk'],
      lines: [
        "The tiles? They're tiles, love. They're the same as they always are.",
        "Is that something your brother said? He looks at all the wrong things, that's what his teacher says.",
        "I don't know what colour they are, Daniel, I keep my eyes on what I'm supposed to. Why, what colour do you think they are?",
        "Every walk begins clean, love. Whatever the floor was yesterday doesn't matter.",
      ],
    },
    {
      id: 'theo',
      keywords: ['theo', 'brother'],
      lines: [
        "He's not lazy, whatever they say at school. He just looks at things differently. That's what frightens me.",
        "Hold his hand the whole way, Daniel. Don't let go, not once.",
        "He asked me last night what happens to people with the lowest score. I told him to go to sleep.",
        "He's ten. He's still my baby, whatever his percentile is. Just bring him home.",
      ],
    },
    {
      id: 'statue',
      keywords: ['statue', 'bronze', 'chant', 'square', 'poster', 'face'],
      lines: [
        "The bronze man in the square? Forty days lost, one rule found. We all owe him our safety.",
        "Never trust a face, love. You learned that before you could tie your shoes.",
        "The posters are for our safety. I don't look at them much, I've got enough to look at.",
      ],
    },
    {
      id: 'park',
      keywords: ['park', 'building', 'fence', 'wellness', 'centre', 'center', 'construction'],
      lines: [
        "The new building. It's for our peace of mind, that's what the sign said.",
        "There was a fence there for ages with families painted on it. Smiling families. I don't know when they took it down.",
        "We used to take you to the park on Sundays. Anyway. You'll be late.",
        "Don't ever give anyone a reason to send you there. Do you hear me, Daniel?",
      ],
    },
    {
      id: 'cameras',
      keywords: ['camera', 'watch', 'lamppost', 'observer', 'kiosk', 'record'],
      lines: [
        "Installed for your safety. Sleep soundly. I'd sleep better if the bill were smaller, but there you go.",
        "The cameras are there so nothing bad happens. Nothing bad happens, does it?",
        "Keep your voice down near the kiosk, love. Not because of anything. Just keep it down.",
        "There's one outside the kitchen window now. I've started closing the blind when I make tea, I don't know why.",
      ],
    },
    {
      id: 'walk',
      keywords: ['walk', 'hallway', 'loop', 'exit', 'wristband', 'corridor'],
      lines: [
        "Memorize loop zero, turn back if it's different, keep walking if it's the same. You know it better than I do.",
        "Every walk begins clean, love. Don't carry yesterday into it.",
        "Mine took forever this week. The band dings and dings and I still can't tell if I'm doing it right.",
        "It keeps us safe, Daniel. Don't you go thinking otherwise, not even for a joke.",
      ],
    },
    {
      id: 'help',
      keywords: ['help', 'advice', 'what should', 'what do i do', 'tell me'],
      lines: [
        "Help your brother look where he's meant to look. That's all I'm asking.",
        "Eat something, hold his hand, and come straight home after. That's my advice.",
        "If you see something wrong, turn back. If you're not sure, don't make a fuss about it. Can you do that for me?",
      ],
    },
    {
      id: 'who',
      keywords: ['who are you', 'your name', 'who is this', 'mom', 'mum', 'mother'],
      lines: [
        "I'm your mother, Daniel. Did you sleep at all last night?",
        "Who am I? The one who signs the tax forms, love. Now eat.",
        "Your mom. Tired, a bit grey, still here. Are you feeling alright?",
      ],
    },
  ],
  generic: [
    "Sorry, love, I wasn't listening. Did you look at the bill on the fridge?",
    "Mm. Have you talked to your brother yet? About the walk, I mean.",
    "I don't know about that. What I know is your score, and I'm very proud of it.",
    "Ask me later, love. Is Theo writing in that notebook again?",
    "That's a strange thing to ask at breakfast. Are you worried about today's walk?",
    "Let's not. Tell me about the hallway this morning instead, was it quick?",
  ],
  goodbye: [
    "Hold his hand the whole way. And come straight home.",
    "Go on, love. Sharp eyes. Every walk begins clean.",
  ],
  places: {
    review: {
      greeting: [
        "Daniel. Sit down a minute, love. Another letter came about the review.",
        "Morning. I didn't sleep. Don't look at the fridge, I've taken the note down.",
        "There you are. Just walk well today, that's all. Both of you.",
      ],
      generic: [
        "It's not your fault, love. It's not. Is it?",
        "I can't think about that today. Did you tell your brother to leave the notebook at home?",
        "They say a review is just routine. Do you think it's just routine?",
        "Please walk forward on the clean ones, Daniel. Whatever you see. Can you promise me that?",
        "Someone may come by to look at the house this week. Keep your room tidy, and keep your voice down.",
      ],
    },
  },
};
