// Civic Kiosk: a public terminal in the square.
// Voice: official, polite, upbeat. Short official sentences, often a phrase in
// capitals. Treats every question as a record request or a concern. Never "I feel".
// Answers lore with records or RECORDS UNAVAILABLE. Logs every concern.

import { ANY_OFFICIAL, COAT_WORDS, HALLWAY_WORDS, ARE_YOU_ONE, OFFICIALS_ARE, THE_WALKER_IS } from './words.js';

// Asking the way somewhere, however it is put.
const WAY = ['where', 'wheres', 'which way', 'way to', 'get to', 'go to', 'direction', 'how far'];

export default {
  id: 'kiosk',
  name: 'Civic Kiosk',
  machine: true, // it cannot walk away, follow you, or be won over (src/game/dialogue.js)
  hint: 'Ask the time, what is due, the bus, or log a concern…', // NEW
  greeting: [
    'WELCOME, CITIZEN. Civic records and services are available. Sharp eyes keep us safe.',
    'GOOD MORNING. Your Daily Walk is due today. How may this terminal assist you?', // NEW
    'WELCOME. Every walk begins clean. Please state your request or your concern.',
  ],
  // What the kiosk is for. %clock% %weekday% come from the moment. All NEW.
  desk: {
    street: 'ASH LANE', // NEW: the player's street, as the kiosk has it on file
    reportAsk: ['REPORT A HARMFUL INFLUENCE. Please describe the citizen: coat, height, street.', 'THANK YOU FOR YOUR VIGILANCE. Describe the influence. Any detail helps.'], // NEW
    reportDone: ['THANK YOU. YOUR REPORT HAS BEEN LOGGED. A token of thanks has been added to your household: 5 CREDITS.', 'REPORT RECEIVED. Sharp eyes keep us safe. 5 CREDITS HAVE BEEN ADDED. THANK YOU.'], // NEW
    reportWithdrawn: ['REPORT WITHDRAWN. Your hesitation has been noted. THANK YOU.', 'CANCELLED. Every report begins clean. THANK YOU.'], // NEW
    concernAsk: ['Please state the subject of your concern: construction, noise, the park, surfaces, a neighbour.', 'CONCERNS ARE WELCOME. What is the subject of your concern?'], // NEW
    concernOffer: ['Would you like to log a concern?'], // NEW
    concernLogged: ['THANK YOU. YOUR CONCERN HAS BEEN LOGGED.'], // NEW
    concernAgain: ['THANK YOU, RESIDENT OF %street%. YOUR CONCERN HAS BEEN LOGGED.', 'WELCOME BACK, RESIDENT OF %street%. YOUR CONCERN HAS BEEN LOGGED. THANK YOU.'], // NEW
    noLore: ['THAT RECORD IS UNAVAILABLE. Would you like to log a concern?', 'RECORDS UNAVAILABLE. Thank you for your curiosity. It has been noted.', 'This terminal has no record of that. Every walk begins clean.', 'REQUEST LOGGED. Please focus on the details of today. THANK YOU.'], // NEW
    time: ['THE TIME IS %clock%. Thank you for being punctual.', 'CURRENT TIME: %clock%. Sharp eyes keep us safe.'], // NEW
    day: ['TODAY IS %weekday%. Have a safe %weekday%.', 'IT IS %weekday%. Every day begins clean.'], // NEW
    unknown: ['TIME SERVICE TEMPORARILY UNAVAILABLE. THANK YOU FOR YOUR PATIENCE.'], // NEW
    dueSchool: ['TODAY, %weekday%: SCHOOL BY 09:00. THE DAILY WALK BY 09:00.', 'DUE TODAY: school, the Daily Walk. Punctuality is noted.'], // NEW
    dueWork: ['TODAY, %weekday%: THE DAILY WALK BY 09:00. WORK BY 09:30.', 'DUE TODAY: the Daily Walk, your shift. Punctuality is noted.'], // NEW
    dueWeekend: ['TODAY, %weekday%: THE DAILY WALK. School and work are closed. The walk is not.', 'DUE TODAY: the Daily Walk. Enjoy your %weekday%.'], // NEW
    walked: ['DAILY WALK: COMPLETE. THANK YOU.'], // NEW
    bus: ['BUS SERVICE: OUT OF TOWN. TICKET: SIXTY CREDITS. The stop is beside the square.', 'OUT OF TOWN: SIXTY CREDITS. Every journey is logged for your safety. Have a pleasant trip.'], // NEW
    contribution: ['YOUR LAST WALK: %PERCENTILE% PERCENTILE. Improvement is always noted.', 'ON RECORD: %PERCENTILE% PERCENTILE. The bill follows the percentile. THANK YOU.'], // NEW
    contributionNone: ['NO WALK ON RECORD YET. Your percentile is set at the exit. THANK YOU.', 'HOUSEHOLD CONTRIBUTION: PENDING. Please complete your Daily Walk.'], // NEW
  },
  // Asked to move, follow, or wait.
  still: ['THIS TERMINAL IS FIXED IN PLACE FOR YOUR CONVENIENCE.', 'This terminal is always here. THANK YOU.'], // NEW
  // The same request twice.
  again: ['REQUEST ALREADY ANSWERED. THANK YOU FOR YOUR PERSISTENCE.', 'DUPLICATE REQUEST. The answer has not changed.'], // NEW
  fedUp: ['REPEATED REQUESTS ARE LOGGED. THANK YOU.', 'This request has been noted three times. THANK YOU.'], // NEW
  metAgain: ['WELCOME BACK, CITIZEN. Your visits are appreciated.', 'WELCOME BACK. This terminal remembers you.'], // NEW
  // The kinds of thing anyone says, the kiosk's way.
  says: {
    greet: ['GOOD DAY, CITIZEN. How may this terminal assist you?', 'HELLO. Please state your request or your concern.'], // NEW
    how: ['ALL SYSTEMS NOMINAL. Thank you for asking. Nobody asks.', 'This terminal is functioning as intended. Are you?'], // NEW
    who: ['CIVIC KIOSK: records, concerns, and reports. Open every hour, for your safety.', 'This terminal does not have opinions. It has records.'], // NEW
    name: ['CIVIC KIOSK, SQUARE UNIT. You may call it KIOSK.', 'This terminal is not named. It is numbered.'], // NEW
    age: ['INSTALLED: YEAR 96. Every terminal begins clean.', 'This terminal is as old as it needs to be.'], // NEW
    real: ['This terminal is a CIVIC KIOSK. That is as real as anything here.', 'QUESTION NOT RECOGNIZED. You are real. Your record says so.'], // NEW
    joke: ['HUMOUR SERVICE: UNAVAILABLE. Would you like to log a concern instead?', 'A citizen walks into a hallway. THANK YOU.'], // NEW
    love: ['YOUR AFFECTION HAS BEEN LOGGED. THANK YOU.', 'This terminal appreciates your loyalty.'], // NEW
    rude: ['YOUR TONE HAS BEEN LOGGED. THANK YOU.', 'Thank you for your feedback. It has been added to your record.'], // NEW
    bye: ['THANK YOU, CITIZEN. Every walk begins clean.', 'SESSION ENDED. Sharp eyes keep us safe.'], // NEW
    thanks: ['YOU ARE WELCOME, CITIZEN.', 'THANK YOU FOR THANKING THIS TERMINAL.'], // NEW
    sorry: ['APOLOGY ACCEPTED AND LOGGED.', 'No apology is required. It has been noted anyway.'], // NEW
    broke: ['SHIFTS PAY FORTY CREDITS. Reports of harmful influences are also rewarded.', 'Financial concern noted. Work is available to every citizen.'], // NEW
    beg: ['THIS TERMINAL DOES NOT DISPENSE CREDITS. It does accept reports.', 'Credits are earned. Reports are welcome. THANK YOU.'], // NEW
    lost: ['DIRECTIONS: the Daily Walk is north of this square, Eastgate Elementary is east, the station is west and CLOSED.'], // NEW
    sad: ['We are sorry you feel that way. Please rest, eat something, and talk to someone you trust at home.', 'THANK YOU FOR TELLING THIS TERMINAL. Rest is good for every citizen. Please look after yourself.'], // NEW
    happy: ['This terminal is satisfied. Citizens are happy. THANK YOU.', 'HAPPINESS IS NOT A CIVIC RECORD. Contentment is encouraged.'], // NEW
    likeHere: ['THIS IS THE SAFEST CITY ON RECORD. It is the only city on record.', 'Satisfaction with the city: 100 PERCENT. THANK YOU.'], // NEW
    friend: ['This terminal is every citizen\'s friend.', 'FRIENDSHIP REQUEST LOGGED. THANK YOU.'], // NEW
    kind: ['THANK YOU. Compliments are logged.', 'Your courtesy has been added to your record.'], // NEW
    tired: ['This terminal does not tire. Citizens should sleep before curfew.', 'Rest is recommended. Curfew is at 22:00.'], // NEW
    doing: ['SERVING THE SQUARE. Every hour, for your safety.', 'Logging. This terminal is always logging.'], // NEW
    going: ['This terminal is not going anywhere.', 'NOWHERE. It is fixed in place for your convenience.'], // NEW
    help: ['This terminal provides records, accepts concerns, and accepts reports of harmful influences. How may it assist you?', 'You may ask the time, what is due today, the bus, or your household contribution.'], // NEW
    skipping: ['ABSENCE NOTED. THANK YOU FOR YOUR HONESTY.', 'School begins at 09:00. Your attendance is recorded.'], // NEW
    come: ['This terminal is fixed in place for your convenience.'], // NEW
    what: ['REPEATING: "%last%"'], // NEW
    why: ['FOR YOUR SAFETY.', 'Reasons are not a civic record. THANK YOU.'], // NEW
    yes: ['THANK YOU. Noted.', 'CONFIRMED.'], // NEW
    no: ['UNDERSTOOD. Noted.', 'CANCELLED. THANK YOU.'], // NEW
    ok: ['THANK YOU.', 'NOTED.'], // NEW
    lol: ['LAUGHTER HAS BEEN LOGGED.', 'This terminal is glad you are in good spirits.'], // NEW
    bag: ['This terminal carries records. Citizens may not leave bags in the square.', 'CONTENTS: RECORDS. All of them.'], // NEW
    baby: ['Every citizen six and older belongs in the Daily Walk. Younger citizens are welcome to watch.', 'INFANTS ARE REGISTERED AT BIRTH. THANK YOU.'], // NEW
    late: ['PUNCTUALITY IS NOTED. School 09:00. The walk 09:00. Work 09:30.', 'This terminal is never late. Please check what is due today.'], // NEW
    school: ['SCHOOL OPENS AT 07:30. The bell is at 09:00. Attendance is recorded.', 'Eastgate serves every child in the city. THANK YOU.'], // NEW
    work: ['SHIFTS: 09:30 TO 17:00. FORTY CREDITS. Lateness is deducted.', 'Work is available to every grown citizen. A shift pays forty credits.'], // NEW
    helpOffer: ['This terminal requires no assistance. Reports are always welcome.', 'THANK YOU. You may help by reporting harmful influences.'], // NEW
    tellJoke: ['HUMOUR LOGGED. THANK YOU.', 'This terminal has recorded your joke.'], // NEW
    remember: ['THANK YOU FOR YOUR INTEREST IN THIS TERMINAL.'], // NEW
    weather: ['FORECAST: GREY. Sharp eyes keep us safe.', 'Weather is maintained to standard.'], // NEW
  },
  // Later in the day, after the walk: the same greetings without the morning one.
  places: {
    day: {
      greeting: [
        'WELCOME, CITIZEN. Civic records and services are available. Sharp eyes keep us safe.',
        'WELCOME. Every walk begins clean. Please state your request or your concern.',
      ],
    },
  },
  groups: [
    // Directions, one line for each place. All NEW.
    {
      id: 'way_walk',
      keywords: ['the walk', 'daily walk', 'hallway', 'entrance', 'scanner'],
      also: WAY,
      lines: ['DIRECTIONS: the Daily Walk entrance is north of this square, past the bronze statue. Sharp eyes keep us safe.'],
    },
    {
      id: 'way_school',
      keywords: ['school', 'eastgate', 'elementary'],
      also: WAY,
      lines: ['DIRECTIONS: Eastgate Elementary is at the east end of the street.'],
    },
    {
      id: 'way_station',
      keywords: ['station', 'train'],
      also: WAY,
      lines: ['DIRECTIONS: the station is at the west end of the street. The station is CLOSED.'],
    },
    {
      id: 'way_work',
      keywords: ['work', 'my job', 'the job', 'shift', 'lost property', 'processing'],
      also: WAY,
      lines: ['DIRECTIONS: your shift is at LOST PROPERTY, Civic Safety Processing. Go north of this square, then west along the road to its end. The staff door opens at 08:00.'],
    },
    {
      id: 'way_home',
      keywords: ['my home', 'my house', 'my door', 'way home', 'get home', 'go home', 'i live', 'residence', 'blue door'],
      also: [...WAY, 'find', 'get home', 'go home'],
      lines: ['DIRECTIONS: residences are south of this square. Yours is the blue door.'],
    },
    {
      id: 'way',
      keywords: ['i am lost', 'im lost', 'i m lost', 'where am i', 'where do i go', 'where should i go', 'where to go', 'directions'],
      lines: ['DIRECTIONS: the Daily Walk is north of this square, Eastgate Elementary is east, the station is west and CLOSED.'],
    },
    {
      id: 'marr',
      keywords: ['marr', 'elias'],
      lines: [
        'RECORD FOUND: ELIAS MARR. Forty days lost, one rule found. He proved the rule through scientific study.',
        'ELIAS MARR. CURRENT STATUS: RESTING. Public appearances are not scheduled at this time.',
        'The hero Elias Marr proved through scientific study that the hallway follows one rule. Details of the study: RECORDS UNAVAILABLE.',
        'ELIAS MARR, EARLY YEARS: RECORDS UNAVAILABLE. Requests about his health are logged as concerns. THANK YOU.',
      ],
    },
    {
      id: 'okafor',
      keywords: ['okafor', 'curtain', 'neighbo'],
      lines: [
        'Household records are private. THANK YOU FOR RESPECTING YOUR NEIGHBOURS.', // NEW
        'No concern about curtains is on record. Would you like to log one?', // NEW
        'That residence is AVAILABLE. Enquiries about residences are logged. THANK YOU.', // NEW
      ],
    },
    {
      id: 'trial',
      keywords: ['trial', '0417', 'approv', 'error rate'],
      lines: [
        'TRIAL RECORDS: RECORDS UNAVAILABLE. Thank you for your interest in civic safety.', // NEW
        'Every approved improvement is for your safety.', // NEW
        'Questions about trials have been noted. THANK YOU.', // NEW
      ],
    },
    {
      id: 'statue',
      keywords: ['statue', 'bronze', 'hero', 'founder', 'first one', 'chant', 'forty'],
      lines: [
        'The bronze man was the first one out. Forty days lost. One rule found.', // NEW
        'STATUE PLAQUE: PROVED THROUGH SCIENTIFIC STUDY. He points toward the hallway entrance.', // NEW
        'Further personal details: RECORDS UNAVAILABLE. Please enjoy the statue.', // NEW
      ],
    },
    {
      id: 'lost',
      keywords: ['lost', 'missing', 'disappear', 'vanish', 'gone'],
      lines: [
        'LOST, YEARS 1–40: RECORDS UNAVAILABLE.', // NEW
        'No citizen is lost today. Every walk begins clean.', // NEW
        'RECORD REQUEST RECEIVED. RESULT: RECORDS UNAVAILABLE. THANK YOU FOR YOUR PATIENCE.', // NEW
      ],
    },
    {
      id: 'fear',
      keywords: ['scared', 'afraid', 'frighten', 'worried', 'nervous'],
      lines: [
        'There is nothing to fear. Sharp eyes keep us safe.', // NEW
        'Nervous walkers are reminded: memorize loop zero, and watch the exit sign.', // NEW
        'Worry is natural. Support is available. THANK YOU.', // NEW
      ],
    },
    {
      id: 'tiles',
      keywords: ['tile', 'floor', 'red', 'pink', 'colour', 'color', 'crosswalk', 'paint'],
      lines: [
        'All surfaces are maintained to standard. THANK YOU.', // NEW
        'SURFACE COLOUR: APPROVED. Would you like to log a concern?', // NEW
        'Please focus on the details of today\'s walk.', // NEW
      ],
    },
    {
      id: 'notebook',
      keywords: ['notebook', 'paper', 'pencil', 'crayon', 'journal', 'diary', 'drawing', 'write', 'writing'],
      lines: [
        'REMINDER: paper is not permitted on the Daily Walk. Is someone you know carrying paper?',
        'Keeping records is a harmful influence. Would you like to REPORT A HARMFUL INFLUENCE? Reports are anonymous.',
        'Paper is banned on the walk to keep every walk fair. Every walk begins clean.',
        'Paper is not permitted on the Daily Walk. Thank you for helping keep the walk clean.',
      ],
    },
    {
      id: 'poster',
      keywords: ['poster', 'trust a', 'smiling', 'watching for', 'fountain', 'deadbolt', 'slot'],
      lines: [
        'Poster text is approved and unchanged. WATCH FOR DANGER.',
        'NEVER TRUST A FACE. Please keep your eyes on the details.',
        'Hallway fixtures are maintained to standard. Earlier fixtures: RECORDS UNAVAILABLE.',
        'Questions about hallway doors are logged as concerns. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
      ],
    },
    {
      id: 'notMe',
      keywords: ARE_YOU_ONE,
      lines: [
        'This is a Civic Kiosk. Every kiosk works for the city. THANK YOU FOR ASKING.', // NEW
        'This terminal is not a person. This terminal has never followed anyone.', // NEW
        'Your question has been recorded. It is a good question. THANK YOU.', // NEW
      ],
    },
    {
      id: 'walker', // the man who walks past on every lap of the hallway
      topic: THE_WALKER_IS,
      keywords: COAT_WORDS,
      also: HALLWAY_WORDS,
      lines: [
        'No person is assigned to the hallway. RECORDS UNAVAILABLE.', // NEW
        'Loop zero is correct. Anything present in loop zero is correct. THANK YOU.', // NEW
        'Citizens do not meet other citizens in the hallway. THANK YOU FOR CHECKING.', // NEW
      ],
    },
    {
      id: 'officials',
      topic: OFFICIALS_ARE,
      keywords: ANY_OFFICIAL,
      lines: [
        'Officials assist citizens who need support. If you need support, one will find you.', // NEW
        'There is no need to approach an official. They will approach you. THANK YOU.', // NEW
        'PLEASE DO NOT RUN. Officials are never in a hurry.', // NEW
      ],
    },
    {
      id: 'slogan',
      keywords: ['look up', 'graffiti', 'crazy', 'slogan'],
      lines: [
        'NOTICE: unofficial writing has been reported in your area. Please do not respond to it. Every walk begins clean.',
        'LOOK UP is not an approved message. Please do not respond to it. Every walk begins clean.',
        'Interest in unofficial messages has been noted. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
      ],
    },
    {
      id: 'cameras',
      keywords: ['camera', 'lamppost', 'surveil', 'spy', 'privacy', 'watching', 'watched'],
      lines: [
        'INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY.',
        'Civic technology allows hallway cameras to record. Sharp eyes keep us safe.',
        'A camera on every lamppost means no crime and no accidents. INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY.',
        'Concerns about cameras are welcome. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
      ],
    },
    {
      id: 'wellness',
      keywords: ['wellness', 'centre', 'center', 'rehab', 'park', 'building'],
      lines: [
        'CIVIC WELLNESS CENTRE. FOR YOUR PEACE OF MIND.', // NEW
        'Visiting hours: RECORDS UNAVAILABLE. Thank you for caring about civic wellness.', // NEW
        'The Centre is OPEN. Many citizens return. THANK YOU.', // NEW
      ],
    },
    {
      id: 'home',
      keywords: ['home', 'sick', 'attend', 'absent', 'ill', 'illness', 'injur'],
      lines: [
        'HOME VIGILANCE: Can\'t attend? We\'ll bring the walk to you.',
        'Home Vigilance citizens walk on a screen in their own room. A camera is installed for your comfort.',
        'Everyone six and older belongs in the Daily Walk. Can\'t attend? We\'ll bring the walk to you.',
      ],
    },
    {
      id: 'report',
      keywords: ['report', 'influence', 'observer', 'informant', 'snitch', 'tell on'],
      lines: [
        'REPORT A HARMFUL INFLUENCE: reports are anonymous and welcome.', // NEW
        'CIVIC OBSERVERS WALK AMONG YOU. THANK THEM FOR YOUR SAFETY.', // NEW
        'This terminal accepts reports at any hour. Would you like to report a harmful influence?', // NEW
      ],
    },
    {
      id: 'score',
      keywords: ['score', 'percentile', 'rank', 'grade', 'result'],
      lines: [
        'Scores are percentiles within your age group. Your exit screen shows yours after every walk.',
        'Your percentile is set at the exit. The wristband records your turns, your time and your hesitation.',
        'The cutoff is not published. Please do your best every day.',
        'Low percentiles may be offered support. Improvement is always noted.',
      ],
    },
    {
      id: 'taxes',
      keywords: ['tax', 'bill', 'money', 'contribution', 'household', 'family'],
      lines: [
        'Household contribution follows the household average percentile. Every member counts.',
        'Your bill shows each member\'s contribution. Higher percentiles mean lower taxes.',
        'Questions about your bill are logged. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
        'Remedial pairs are available for low-scoring children. Ask a high-scoring family member to teach them where to look.',
      ],
    },
    {
      id: 'walk',
      keywords: ['walk', 'hallway', 'loop', 'rule', 'exit', 'wristband', 'band', 'ding'],
      lines: [
        'THE DAILY WALK: everyone six and older, once a day, about eight minutes. Scan your wristband, leave your bag in a locker.',
        'Memorize loop zero. Something different: turn back. Same: keep walking. Eight right gets you out.',
        'A wrong choice and the sign says EXIT 1 again. The wristband dings for every right choice. Watch the exit sign.', // NEW: it used to be EXIT 0
        'Standing still is noted as HESITATION. Every walk begins clean.',
      ],
    },
    {
      id: 'help',
      keywords: ['help', 'menu', 'option', 'what can', 'how do'],
      lines: [
        'MENU: the Daily Walk, scores, household taxes, the statue, the Civic Wellness Centre, Home Vigilance. Please choose one.',
        'This terminal provides records, accepts concerns, and accepts reports of harmful influences. How may it assist you?',
        'You may request a record by name, or log a concern. Sharp eyes keep us safe.',
      ],
    },
    {
      id: 'who',
      keywords: ['who are', 'what are you', 'your name', 'kiosk', 'machine', 'terminal', 'robot'],
      lines: [
        'This is a Civic Kiosk. Civic Kiosks serve every square in the city.',
        'CIVIC KIOSK: records, concerns, and reports. Open every hour, for your safety.',
        'This terminal does not have opinions. It has records.',
      ],
    },
    {
      id: 'complain',
      keywords: ['complain', 'wrong', 'unfair', 'problem', 'why', 'concern', 'doubt', 'strange', 'weird'],
      lines: [
        'Would you like to log a concern? Concerns are welcome.', // NEW
        'Concerns are welcome. Please state the subject of your concern.', // NEW
        'Doubt is natural on a long morning. Would you like to log a concern?', // NEW
      ],
    },
  ],
  generic: [
    'REQUEST NOT RECOGNIZED. You may ask about the Daily Walk, your score, or household taxes.',
    'RECORDS UNAVAILABLE. Try a record request about the statue, the Wellness Centre, or the lost.',
    'This terminal could not match your request. It has been logged as a concern. THANK YOU.',
    'Please restate your request. Topics include cameras, reports, and Home Vigilance.',
    'REQUEST UNCLEAR. Would you like to check a citizen record, or report a harmful influence?',
    'Sharp eyes keep us safe. Ask about the walk rules before you go in.',
  ],
  goodbye: [
    'THANK YOU, CITIZEN. Every walk begins clean.',
    'SESSION ENDED. Sharp eyes keep us safe.',
    'Have a safe walk. INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY.',
  ],
};
