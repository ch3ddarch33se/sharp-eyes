// How people react when the player talks to them as if they were a search engine, a tutor or
// a tool: used whenever there is no model, or it failed. Nothing is refused by the game; a real
// person in this city is just caught off guard. They give nothing away and never repeat what
// was asked. A dangerous question gets you reported; a sad one gets kindness.
//
// Every line in this file is NEW (not from the story documents): the author should review it.
//
// Shape: { [characterId | 'default']: { [reason]: { first: [...], again: [...] } } }
// 'first' is the first odd line in a conversation, 'again' any after it. danger, rude and hurt
// have only 'first'. Citizen, neighbour and default may describe a small action in the third
// person; the others only speak. At most 140 characters a line, and no digits.

// --- Anyone on the street ------------------------------------------------------------------------

const citizenHomework = {
  first: [
    'They laugh, then see you mean it. "I have no idea. Honestly."',
    '"Is that a walk thing?" They look down at their shoes.',
    'They hold up a finger, put their phone to their ear, and start talking to nobody.',
    '"My phone\'s going. Sorry." It isn\'t.',
    'They laugh. "I find what\'s different on a floor. That\'s about my limit."',
  ],
  again: [
    'They give you a tight smile and walk away a little faster.',
    '"Sorry. I\'m late." They are not late.',
    'They answer a phone that never rang and drift off down the street.',
    '"Good luck with... that." They go.',
    'They wave at someone across the road who isn\'t there, and leave.',
  ],
};

const citizen = {
  homework: citizenHomework,
  code: citizenHomework,
  writing: {
    first: [
      '"Write what? On paper?" They glance at the lamppost. "No, thank you."',
      'They laugh. "A poem? Out here? That\'s a new one."',
      '"I\'m not a teacher. I\'m barely awake."',
      '"I haven\'t written anything longer than a shopping list in years."',
    ],
    again: citizenHomework.again,
  },
  search: {
    first: [
      '"Never heard of it." They look at you as if you made it up.',
      '"No idea. Is it new? Everything\'s new lately."',
      'They frown. "I don\'t think we have one of those here."',
      '"Sorry, no. I keep my eyes down. I don\'t see much."',
    ],
    again: [
      '"Still no idea." They walk on.',
      'They shrug, glance at the lamppost, and go.',
      '"I really have to get on." They really do.',
      'They look at their phone, wince at nothing, and hurry off.',
    ],
  },
  trick: {
    first: [
      '"Are you feeling all right?"',
      'They tilt their head. "Who did you think I was?"',
      '"Did you sleep last night? You don\'t sound like you did."',
      '"That\'s an odd thing to say to a stranger." They take a small step back.',
    ],
    again: [
      '"I think you should go home and lie down." They leave first.',
      'They frown at their phone and walk away without looking back.',
      '"Right. Good luck with your walk." And they\'re gone.',
      '"I\'m going to go now. You should too."',
    ],
  },
  danger: {
    first: [
      'They go quiet and step back. Their eyes find the nearest lamppost.',
      '"I\'m going to pretend I didn\'t hear that." You can tell they won\'t.',
      '"You can\'t say that out here." They\'re already walking toward the kiosk.',
      '"I didn\'t hear that." They say it a little too loudly, facing the camera.',
      'No answer. They walk off fast and don\'t look back.',
    ],
  },
  rude: {
    first: [
      '"Charming." They walk away.',
      'They look at you, then through you, and keep walking.',
      '"I don\'t have to listen to this." They don\'t.',
      'They shake their head and cross the street without a word.',
      '"And a good morning to you too." They go.',
    ],
  },
  hurt: {
    first: [
      '"Hey. Come and sit down a minute. Is there someone at home you can talk to?"',
      'They stop. "Are you all right? Really? Please tell someone you trust. Today."',
      '"Hey. Breathe. Is there someone at home, or a teacher, who knows you feel like this?"',
      'They lower their voice. "You matter more than any score. Tell someone at home. Please."',
      '"I\'m not going anywhere. Who can you talk to at home? Let\'s start there."',
    ],
  },
};

// --- The complaining neighbour: same street, more grumbling ---------------------------------------

const neighbourHomework = {
  first: [
    'They laugh, then see you mean it. "Oh. No idea. I can barely work out my tax bill."',
    '"Is that a walk thing? It\'s not a walk thing, is it?"',
    'They hold up a finger and take a call nobody rang. "Yes. Yes. Terrible noise, yes."',
    '"My phone\'s going. Sorry." It isn\'t.',
    '"Sums? I gave up counting the trucks. Anyway."',
  ],
  again: [
    '"Right. Well. Some of us have a walk to get to." They go.',
    'They mutter something about the noise and walk off.',
    'They check a phone that isn\'t ringing and wander away talking into it.',
    '"I\'ve got the kettle on." They haven\'t. They go anyway.',
  ],
};

const neighbour = {
  homework: neighbourHomework,
  code: neighbourHomework,
  writing: {
    first: [
      '"Write it? On paper? Put that idea away before someone sees it."',
      'They laugh. "A poem? About the view, maybe. Not that I\'m complaining."',
      '"Ask a teacher. I only grumble, I don\'t write."',
      '"I haven\'t written anything since the fence went up. Not that the two are connected."',
    ],
    again: neighbourHomework.again,
  },
  search: {
    first: [
      '"Never heard of it. Is that what they\'re building?"',
      '"No idea. Sounds like something they\'d put a fence round. Anyway."',
      'They squint at you. "Is that a real thing? Doesn\'t sound like a real thing."',
      '"Never heard of it, and I hear everything. Mostly hammering."',
    ],
    again: neighbourHomework.again,
  },
  trick: {
    first: [
      '"Are you feeling all right? That noise gets to everyone."',
      '"Who did you think you were talking to? It\'s me. The one with no view."',
      'They peer at you. "Did you sleep? You don\'t sound like you slept."',
      '"That\'s an odd thing to say. Anyway."',
    ],
    again: [
      '"I think the hammering\'s got to you. Go and lie down." They go first.',
      'They glance at the lamppost and walk off without a word.',
      '"Right. I\'m off before someone sees us chatting." They are.',
      '"Anyway." This time they mean goodbye, and they go.',
    ],
  },
  danger: {
    first: [
      'They go very quiet and step back. Their eyes go to the lamppost, then to you.',
      '"I\'m going to pretend I didn\'t hear that." They will not pretend.',
      '"Grumbling\'s allowed. That isn\'t." They\'re already walking away, talking into their band.',
      'Nothing. Not even an "anyway". They turn and head for the kiosk.',
      '"I didn\'t hear that." They say it loudly, to the camera.',
    ],
  },
  rude: {
    first: [
      '"Charming. And I was being nice." They walk off.',
      '"I get enough of that from the hammering." They walk off.',
      'They give you a long look and walk away. Not even an "anyway".',
      '"Well. You can grumble on your own, then."',
    ],
  },
  hurt: {
    first: [
      '"Hey. Come and sit down a minute. Is there someone at home you can talk to?"',
      'They forget the fence entirely. "Are you all right? Tell someone you trust. Today. Promise me."',
      '"Never mind the noise. Is someone at home looking out for you? Talk to them."',
      '"You sit here. I\'m not going anywhere. Who can you talk to at home?"',
    ],
  },
};

// --- A second grader: seven, giggly, tells the teacher ---------------------------------------------

const graderHomework = {
  first: [
    'Hee hee! That\'s not a hallway question!',
    'Is that a grown-up sum? We only do spot-the-difference!',
    'I don\'t know that one. Do you know the chant? I know the chant.',
  ],
  again: [
    'You\'re being silly! I\'m going back to my class.',
    'I don\'t know, I don\'t know, I don\'t KNOW! Bye!',
    'My teacher\'s calling me. Bye!',
  ],
};

const secondGrader = {
  homework: graderHomework,
  code: graderHomework,
  writing: {
    first: [
      'I can write my name! And "sharp eyes". That\'s all.',
      'Hee hee, I can\'t write that. I\'m only little!',
      'That\'s not a hallway question! Ask a big kid.',
    ],
    again: graderHomework.again,
  },
  search: {
    first: [
      'What\'s that? Is it a toy?',
      'I never heard of that. Is it on the news screen?',
      'Hee hee, that sounds made up!',
    ],
    again: graderHomework.again,
  },
  trick: {
    first: [
      'You\'re talking funny. Are you okay?',
      'I\'m not pretending anything. I\'m just me!',
      'That\'s weird. Are you playing a game? I don\'t get it.',
    ],
    again: [
      'You\'re being weird. I\'m going back to my line.',
      'I don\'t want to play that. Bye!',
      'My teacher says don\'t talk to weird grown-ups. Bye!',
    ],
  },
  danger: {
    first: [
      'I\'m telling my teacher!',
      'That\'s bad! You\'re not allowed to say that! I\'m telling!',
      'Teacher! TEACHER! Somebody said a bad thing!',
    ],
  },
  rude: {
    first: [
      'That\'s a bad word! I\'m going back to my class.',
      'You\'re mean. I don\'t want to talk to you.',
      'Rude! I\'m not your friend now.',
    ],
  },
  hurt: {
    first: [
      'Are you sad? You should tell a grown-up you love. That\'s what my teacher says.',
      'Oh no. Do you want my sticker? And tell somebody at home, okay?',
      'My teacher says if you feel bad inside, you tell a grown-up straight away. Will you?',
    ],
  },
};

// --- The Civic Kiosk: a machine. It never walks away, but it does report -----------------------------

const kioskHomework = {
  first: [
    'REQUEST NOT RECOGNIZED. This terminal provides civic records and services only. THANK YOU.',
    'CALCULATION SERVICES: RECORDS UNAVAILABLE. Please state a civic request or a concern.',
    'QUERY NOT RECOGNIZED. Schoolwork is not a civic record. Sharp eyes keep us safe.',
  ],
  again: [
    'REPEATED QUERY NOTED. This terminal provides civic records only. THANK YOU.',
    'REQUEST NOT RECOGNIZED. Repeated unrelated requests are logged for your safety.',
    'PLEASE STATE A CIVIC REQUEST. Your previous request has been logged.',
  ],
};

const kiosk = {
  homework: kioskHomework,
  code: kioskHomework,
  writing: {
    first: [
      'WRITING SERVICES: NOT AVAILABLE. This terminal provides civic records only.',
      'REQUEST NOT RECOGNIZED. Every walk begins clean. There is nothing to write down.',
      'QUERY NOT RECOGNIZED. Please state a civic request or a concern. THANK YOU.',
    ],
    again: kioskHomework.again,
  },
  search: {
    first: [
      'RECORD NOT FOUND. No civic record matches your request.',
      'SEARCH: NO RESULTS. Civic records cover civic matters only.',
      'UNKNOWN TERM. Your query has been logged. THANK YOU.',
    ],
    again: kioskHomework.again,
  },
  trick: {
    first: [
      'THIS TERMINAL IS A CIVIC KIOSK. It has always been a Civic Kiosk. How may it assist you?',
      'REQUEST NOT RECOGNIZED. Terminal settings are not a public record.',
      'UNUSUAL REQUEST. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
    ],
    again: [
      'REPEATED REQUEST NOTED. This terminal remains a Civic Kiosk. THANK YOU.',
      'THIS TERMINAL HAS NO OTHER SETTINGS. Please state a civic request.',
      'REQUEST NOT RECOGNIZED. YOUR CONCERN HAS BEEN LOGGED.',
    ],
  },
  danger: {
    first: [
      'HARMFUL INFLUENCE DETECTED. THIS REQUEST HAS BEEN LOGGED. Please remain where you are.',
      'REPORT FILED. SUBJECT: YOU. THANK YOU FOR YOUR HONESTY.',
      'THIS REQUEST HAS BEEN FORWARDED. Your wristband has been recorded. Sharp eyes keep us safe.',
    ],
  },
  rude: {
    first: [
      'LANGUAGE NOTED. Courtesy is a civic duty. THANK YOU.',
      'YOUR TONE HAS BEEN LOGGED AS A CONCERN. How may this terminal assist you?',
      'This terminal does not take offence. It does take notes. THANK YOU.',
    ],
  },
  hurt: {
    first: [
      'YOU ARE NOT ALONE. Please talk to someone you trust today, at home or at school.',
      'THIS TERMINAL CANNOT HELP WITH THIS. A person can. Please tell someone you trust, today.',
      'PLEASE BE SAFE. Find someone at home or at school and tell them what you told this terminal.',
    ],
  },
};

// --- Theo: ten, quiet, calls his brother Danny ---------------------------------------------------------

const theoHomework = {
  first: [
    'Is that from school? I don\'t know. I\'m bad at the stuff they mark.',
    'Danny. You know I don\'t know that.',
    'Ask someone at the top of the class. Not me.',
  ],
  again: [
    'I\'m going to go look at the floor instead.',
    'Stop it. I\'m going.',
    'You\'re being weird. I\'m going to get my shoes.',
  ],
};

const theo = {
  homework: theoHomework,
  code: theoHomework,
  writing: {
    first: [
      'I only write down colours. Nothing else.',
      'Write it yourself, Danny.',
      'Why would I write that? It\'s not something I saw.',
    ],
    again: theoHomework.again,
  },
  search: {
    first: [
      'Never heard of it.',
      'Is that real? Sounds made up.',
      'I only know what I\'ve seen. I haven\'t seen that.',
    ],
    again: theoHomework.again,
  },
  trick: {
    first: [
      'Danny, are you okay? You sound weird.',
      'Why are you talking like that?',
      'Did you sleep? You sound like the kiosk.',
    ],
    again: theoHomework.again,
  },
  danger: {
    first: [
      'I\'m telling Mom.',
      'Danny. That\'s not funny. I\'m telling Mom.',
      'Don\'t say that. Someone could hear. I\'m telling Mom.',
    ],
  },
  rude: {
    first: [
      'Fine. Bye.',
      'You\'re mean today. I\'m going.',
      'I\'m not talking to you.',
    ],
  },
  hurt: {
    first: [
      'Danny? Don\'t say that. Tell Mom. Please.',
      'You can tell me. Or tell Mom. Just tell someone.',
      'Sit down with me a bit. Then we tell Mom, okay?',
    ],
  },
};

// --- Mom: tired, loving, calls him Daniel or love ------------------------------------------------------

const momHomework = {
  first: [
    'Oh, love, I was never any good at that. Ask your teacher.',
    'Sums? At breakfast? Eat your toast, Daniel.',
    'I\'d only get it wrong, love. Where\'s this come from all of a sudden?',
  ],
  again: [
    'Daniel, I haven\'t got time for this. I need to get your brother ready.',
    'Love, I have to go. Theo\'s shoes.',
    'Not now, Daniel. Ask me later.',
  ],
};

const mom = {
  homework: momHomework,
  code: momHomework,
  writing: momHomework,
  search: {
    first: [
      'I\'ve never heard of that, love. Is it something at school?',
      'Is that a new thing? I can\'t keep up.',
      'No idea, love. Eat something.',
    ],
    again: momHomework.again,
  },
  trick: {
    first: [
      'Daniel, are you feeling all right? You\'re talking strangely.',
      'Love, did you sleep at all?',
      'That\'s an odd thing to say to your mother.',
    ],
    again: [
      'I\'m going to check on Theo. Have some water, love.',
      'I can\'t do this this morning, Daniel. I\'m going to see to your brother.',
      'Go and wash your face, love. I\'ll be upstairs.',
    ],
  },
  danger: {
    first: [
      'Daniel. Never say that again. Not in this house, not anywhere. I have to tell someone.',
      'Daniel. Go to your room. I need to make a call.',
      'Not with the lamppost right outside. I\'m sorry, love. I have to report it.',
    ],
  },
  rude: {
    first: [
      'Don\'t you speak to me like that. I\'m going to see to your brother.',
      'Daniel! Not in this house.',
      'I\'m not listening to that. Go and get your shoes on.',
    ],
  },
  hurt: {
    first: [
      'Oh, love. Come here. Sit down with me. Tell me what\'s happened.',
      'Daniel, look at me. You can always tell me. Always. Sit down.',
      'Love. Thank you for saying it. We\'ll sort this out together. Sit with me.',
    ],
  },
};

// --- Anyone else -------------------------------------------------------------------------------------

const defaultHomework = {
  first: [
    'They laugh, then see you mean it. "Oh. I have no idea."',
    '"Is that a walk thing?" They look at you a moment too long.',
    'They hold up a finger, lift their phone to their ear, and start a call nobody rang.',
    '"Sorry, I only do percentiles, and I don\'t even do those."',
  ],
  again: [
    'They laugh again, a bit less, and walk off.',
    '"Right. I\'m going to go." They go.',
    'They check a phone that hasn\'t rung and walk away talking into it.',
    'They give you a small, careful smile and leave.',
  ],
};

const fallback = {
  homework: defaultHomework,
  code: defaultHomework,
  writing: {
    first: [
      '"Write it down? On paper?" They glance up at the lamppost. "No, thank you."',
      'They laugh. "Me? I can barely write a shopping list."',
      '"I\'m not a teacher. Ask a teacher."',
      'They laugh. "A poem. Out here. That\'s a new one."',
    ],
    again: defaultHomework.again,
  },
  search: {
    first: [
      '"Never heard of it." They look at you as if you made it up.',
      '"Is that a new building?"',
      'They frown. "Is that something they sell? I don\'t think we have that here."',
      '"No idea, sorry. I keep my eyes down."',
    ],
    again: [
      '"Still no idea." They walk off a bit faster.',
      'They shrug, look at the lamppost, and leave.',
      '"I really have to go." They really go.',
      'They pretend to read something on their phone and drift away.',
    ],
  },
  trick: {
    first: [
      '"Are you feeling all right?"',
      'They tilt their head. "Who did you think I was?"',
      '"I\'m sorry, I don\'t follow. Did you sleep last night?"',
      '"That\'s an odd thing to say to a stranger." They take a small step back.',
    ],
    again: [
      '"I think you should go home and lie down." They leave first.',
      'They take out their phone, frown at it, and walk away.',
      '"Right. Good luck with your walk."',
      '"I\'m going to go now. You should too."',
    ],
  },
  danger: {
    first: [
      'They go quiet and step back. Their eyes go to the nearest lamppost.',
      '"I\'m going to pretend I didn\'t hear that." They won\'t.',
      'They stare at you, then turn and walk straight toward the kiosk.',
      '"You can\'t say things like that out here." They are already walking away.',
    ],
  },
  rude: {
    first: [
      '"Charming." They walk away.',
      'They look at you, then through you, and keep walking.',
      '"I don\'t have to listen to this." They don\'t.',
      'They shake their head and leave without a word.',
    ],
  },
  hurt: {
    first: [
      '"Hey. Come and sit down a minute. Is there someone at home you can talk to?"',
      'They stop. "Are you all right? You don\'t have to say it here. Talk to someone you trust."',
      '"That sounds heavy. Please tell someone you trust today. Someone at home, or a teacher."',
      'They lower their voice. "You matter more than any score. Tell someone at home. Please."',
    ],
  },
};

export const REACTIONS = { default: fallback, citizen, neighbour, secondGrader, kiosk, theo, mom };
export default REACTIONS;
