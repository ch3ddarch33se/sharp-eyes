// Civic Kiosk: a public terminal in the square.
// Voice: official, polite, upbeat. Short official sentences, often a phrase in
// capitals. Treats every question as a record request or a concern. Never "I feel".
// Answers lore with records or RECORDS UNAVAILABLE. Logs every concern.

// Asking the way somewhere, however it is put.
const WAY = ['where', 'wheres', 'which way', 'way to', 'get to', 'go to', 'find', 'direction', 'how far'];

export default {
  id: 'kiosk',
  name: 'Civic Kiosk',
  hint: 'Ask about the walk, your score, the statue, the lost…',
  greeting: [
    'WELCOME, CITIZEN. Civic records and services are available. Sharp eyes keep us safe.',
    'GOOD MORNING. Your Daily Walk begins soon. How may this terminal assist you?',
    'WELCOME. Every walk begins clean. Please state your request or your concern.',
  ],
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
      keywords: ['the walk', 'daily walk', 'hallway', 'exit', 'entrance', 'scanner'],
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
      id: 'way_home',
      keywords: ['my home', 'my house', 'my door', 'way home', 'residence', 'blue door'],
      also: WAY,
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
        'RECORD FOUND: CONCERN FILED BY OKAFOR, LAST MONTH. SUBJECT: CONSTRUCTION BY THE PARK. STATUS: LOGGED.',
        'Citizen Okafor submitted one concern regarding construction by the park. Reply issued: THANK YOU. YOUR CONCERN HAS BEEN LOGGED. No further entries are public.',
        'CONCERN RECORD: OKAFOR. SUBJECT: CONSTRUCTION BY THE PARK. Would you like to log a concern of your own?',
        'Household changes are private. Curtains are not a civic record. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
      ],
    },
    {
      id: 'trial',
      keywords: ['trial', '0417', 'approv', 'error rate'],
      lines: [
        'Trial records are not available to the public. Every approved improvement is for your safety.',
        'TRIAL RECORDS: RECORDS UNAVAILABLE. Thank you for your interest in civic safety.',
        'Questions about trials have been noted. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
      ],
    },
    {
      id: 'statue',
      keywords: ['statue', 'bronze', 'hero', 'founder', 'first one', 'chant', 'forty'],
      lines: [
        'The bronze man was the first one out. Forty days lost. One rule found.',
        'STATUE PLAQUE: he proved through scientific study that the hallway has one rule. He points toward the hallway entrance.',
        'The hero is CURRENTLY RESTING. Further personal details: RECORDS UNAVAILABLE.',
        'Second graders recite the chant every morning. Forty days lost. One rule found. Sharp eyes keep us safe.',
      ],
    },
    {
      id: 'lost',
      keywords: ['lost', 'missing', 'disappear', 'vanish', 'gone'],
      lines: [
        'LOST, YEARS 1–40: RECORDS UNAVAILABLE.',
        'Names of the lost: RECORDS UNAVAILABLE. Today, no citizen is lost. Every walk begins clean.',
        'Missing persons are not a current civic category. Would you like to log a concern?',
        'RECORD REQUEST: THE LOST. RESULT: RECORDS UNAVAILABLE. THANK YOU FOR YOUR PATIENCE.',
      ],
    },
    {
      id: 'fear',
      keywords: ['scared', 'afraid', 'frighten', 'worried', 'nervous'],
      lines: [
        'There is nothing to fear. No crime, no accidents. Sharp eyes keep us safe.',
        'Nervous walkers are reminded: memorize loop zero, and watch the exit sign.',
        'Worry has been noted. THANK YOU. YOUR CONCERN HAS BEEN LOGGED. Support is available at the Civic Wellness Centre.',
      ],
    },
    {
      id: 'tiles',
      keywords: ['tile', 'floor', 'red', 'pink', 'colour', 'color', 'crosswalk', 'paint'],
      lines: [
        'All surfaces are maintained to standard. No change is on record. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
        'Surface colour is approved and unchanged. Every walk begins clean.',
        'Crosswalk surfaces are maintained for your safety. Reports of colour differences are logged as concerns.',
        'Memory of colour is not a civic record. Please focus on the details of today\'s walk.',
      ],
    },
    {
      id: 'notebook',
      keywords: ['notebook', 'paper', 'pencil', 'crayon', 'journal', 'diary', 'drawing'],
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
      keywords: ['camera', 'lamppost', 'surveil', 'spy', 'privacy'],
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
        'CIVIC WELLNESS CENTRE. FOR YOUR PEACE OF MIND.',
        'Citizens who need support receive it at the Civic Wellness Centre. Many return refreshed.',
        'The park site has been improved. Previous site records: RECORDS UNAVAILABLE.',
        'Visiting hours and residents: RECORDS UNAVAILABLE. Thank you for caring about civic wellness.',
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
        'REPORT A HARMFUL INFLUENCE: reports are anonymous and welcome. Keeping records and spreading doubt are harmful influences.',
        'CIVIC OBSERVERS WALK AMONG YOU. THANK THEM FOR YOUR SAFETY.',
        'In the hallway, turning back is how you report. Outside, this terminal accepts reports at any hour.',
        'Your report helps keep the city spotless. Would you like to name a harmful influence?',
      ],
    },
    {
      id: 'score',
      keywords: ['score', 'percentile', 'rank', 'grade', 'result'],
      lines: [
        'Scores are percentiles within your age group. Your exit screen shows yours after every walk.',
        'Your percentile is set at the exit. The wristband records your turns, your time and your hesitation.',
        'The cutoff is not published. Please do your best every morning.',
        'Low percentiles may be offered support. Improvement is always noted.',
      ],
    },
    {
      id: 'taxes',
      keywords: ['tax', 'bill', 'money', 'contribution', 'household', 'family'],
      lines: [
        'Household contribution follows the household average percentile. Every member counts.',
        'Your monthly bill shows each member\'s contribution. Higher percentiles mean lower taxes.',
        'Questions about your bill are logged. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
        'Remedial pairs are available for low-scoring children. Ask a high-scoring family member to teach them where to look.',
      ],
    },
    {
      id: 'walk',
      keywords: ['walk', 'hallway', 'loop', 'rule', 'exit', 'wristband', 'band', 'ding'],
      lines: [
        'THE DAILY WALK: everyone six and older, every morning, about eight minutes. Scan your wristband, leave your bag in a locker.',
        'Memorize loop zero. Something different: turn back. Same: keep walking. Eight right gets you out.',
        'A wrong choice resets the counter to zero. The wristband dings for every right choice. Watch the exit sign.',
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
        'THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
        'Concerns are welcome. THANK YOU. YOUR CONCERN HAS BEEN LOGGED. Would you like to log another?',
        'Your concern has been added to your record. Every walk begins clean.',
        'Doubt is natural on a long morning. THANK YOU. YOUR CONCERN HAS BEEN LOGGED.',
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
