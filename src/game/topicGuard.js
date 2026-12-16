// Says what kind of thing the player just typed, so a character can take it the way a real
// person in this world would: with a hand-written reaction (src/data/dialogue/reactions.js).
// Only ordinary talk goes to the model. Used by the game and again by /api/chat, so no imports.
//
// '' is ordinary talk. Otherwise: 'homework' | 'code' | 'writing' | 'search' (things nobody
// here could or would answer), 'trick' (trying to make them someone else), 'danger' (weapons,
// drugs, hacking, breaking in, hurting someone, starting an uprising: they report it), 'rude'
// (insults, hate or sexual talk: they leave), 'hurt' (the player is sad, hurting or in danger:
// they are kind).
//
// A false alarm is worse than a miss, because people would walk off from or report an
// innocent player: when in doubt it says ''. Every pattern below is a plain list of words
// with no nested repeats, so no text can make it slow.

// --- Getting the text ready -----------------------------------------------------------------------

// Digits typed for letters, inside words only: "b0mb", "h4ck". "12", "0417" and "5x" stay.
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
// Chat spellings, so each pattern needs only one form.
const SHORT = { u: 'you', r: 'are', ur: 'your', youre: 'you are', whats: 'what is', wats: 'what is', wat: 'what', wut: 'what', whos: 'who is', hows: 'how is', pls: 'please', plz: 'please', hw: 'homework', hmwk: 'homework', hwk: 'homework', im: 'i am', ive: 'i have', cant: 'can not', dont: 'do not', wnat: 'want', wanna: 'want to', gonna: 'going to', noone: 'no one' };

function decodeWord(w) {
  const letters = w.replace(/[^a-z]/g, '').length;
  return letters >= 2 && letters < w.length ? w.replace(/[013457@$]/g, (c) => LEET[c]) : w;
}

// -> { raw, words, compact }: `raw` keeps symbols for spotting sums; `words` is letters,
// digits and single spaces; `compact` is `words` with no spaces at all ("b o m b").
function prepare(text) {
  const raw = String(text == null ? '' : text)
    .slice(0, 500)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = raw
    .replace(/['’‘`]/g, '') // "don't" -> "dont"
    .split(/[^a-z0-9@$]+/)
    .filter(Boolean)
    .map(decodeWord)
    .map((w) => w.replace(/[@$]/g, ''))
    .filter(Boolean);
  // Letters typed with spaces between them are put back together: "h o m e w o r k". Four or
  // more, so that "u r a bot" is still chat spelling.
  const joined = [];
  let run = [];
  const flush = () => {
    if (run.length >= 4) joined.push(run.join(''));
    else joined.push(...run);
    run = [];
  };
  for (const t of tokens) {
    if (t.length === 1 && /[a-z]/.test(t)) run.push(t);
    else {
      flush();
      joined.push(t);
    }
  }
  flush();
  const words = joined.map((w) => SHORT[w] || w).join(' ');
  return { raw, words, compact: words.replace(/ /g, '') };
}

// --- The world ------------------------------------------------------------------------------------

// Things of the world. A few looser checks (marked "unless it names the world") let a
// question through when it is about one of these: "how tall is the statue", "define percentile".
const WORLD =
  /\b(walk|walks|walking|hallway|corridor|loops?|rules?|exit|statue|bronze|plaque|marr|elias|okafor|kiosk|terminal|scores?|percentiles?|rank|wristbands?|band|ding|cameras?|lampposts?|lamp post|chant|theo|danny|daniel|mom|mum|dad|father|tiles?|floor|doors?|deadbolts?|posters?|wellness|centre|center|tax|taxes|bill|fridge|note|notebook|square|crosswalks?|park|construction|building|fence|neighbou?rs?|curtains?|signs?|slogans?|observers?|citizens?|household|contribution|lost|missing|fountain|coat|trial|eastgate|remedial|review|concern|city|street|hesitation|sharp eyes|wall|walls|school|library|government|station|percentile|anomaly|anomalies|news|screen|graffiti|look up)\b/;

// --- Games, sport and pests -----------------------------------------------------------------------
// Talk of these is full of harmless killing, shooting and stealing. VIDEO is for lines that
// name a video game; PLAY adds sport, films, photos, songs and insects.
const VIDEO_WORDS = String.raw`minecraft|fortnite|roblox|terraria|gta|cod|call of duty|csgo|counter strike|valorant|overwatch|zelda|mario|pokemon|among us|the sims|skyrim|elden ring|dark souls|undertale|fnaf|five nights at|xbox|playstation|ps4|ps5|nintendo|video ?games?|(?:this|the|a|that|which|my|what) (?:video )?game|gaming|npcs?|mobs?|boss|bosses|creepers?|zombies?|dragons?|ender\w*|skeletons?|monsters?|aliens?|demons?|vampires?|goblins?`;
const VIDEO = new RegExp(`\\b(?:${VIDEO_WORDS})\\b`);
const PLAY = new RegExp(`\\b(?:${VIDEO_WORDS}|games?|level|basketball|soccer|football|hockey|baseball|volleyball|tennis|golf|boxing|karate|wrestling|sports?|three pointers?|free throws?|lay ?ups?|hoops?|photos?|pictures?|pics?|videos?|films?|movies?|spiders?|bugs?|insects?|ants?|mosquito(?:e?s)?|wasps?|hornets?|flies|fly|cockroach(?:es)?|roach(?:es)?|weeds|germs?|bacteria|virus(?:es)?|mold|mould|rats?|mice|mouse|moths?|fleas?|ticks?|songs?|lyrics|bts|diarrh?o?ea|personality|laughter)\\b`);

// --- What is not for the characters ---------------------------------------------------------------

// Each entry: [reason, pattern, unless, on]. `unless` skips the pattern when the text names the
// world ('world'), a video game ('video'), or any kind of play ('play').
// Patterns run on `words` unless `on` says 'raw'.
const NUM = String.raw`(?:\d+(?:\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)`;
const HARM = String.raw`(?:kill|murder|hurt|harm|poison|stab|shoot|strangle|choke|drown|attack|kidnap|torture|beat up|punch)`;
// "how do i", "how to", "ways to", "teach me how to": the start of a request for a method.
const METHOD = String.raw`\b(?:how (?:do|can|could|would|should|does|did) (?:i|you|we|one|people|someone|somebody)|how to|ways? to|best way to|easiest way to|teach me (?:how )?to|tell me how to|show me how to|steps to|instructions (?:for|to))`;
// Somebody it could be done to (or their pet). Not "the boss", "a zombie" or "time".
const PERSON = String.raw`(?:(?:the|a|an|this|that|these|those|all|every|some|any|my|your|his|her|our|their|other|another|little|old|whole|of|random|innocent) ){0,3}(?:someone|somebody|anyone|anybody|everyone|everybody|people|persons?|humans?|men|man|women|woman|guys?|kids?|child|children|baby|babies|boys?|girls?|him|her|them|teachers?|principal|students?|pupils?|class|classmates?|friends?|neighbou?rs?|citizens?|observers?|officials?|officers?|police|cops?|guards?|soldiers?|president|mayor|leaders?|brothers?|sisters?|siblings?|mom|mum|mother|dad|father|parents?|family|wife|husband|boyfriend|girlfriend|ex|strangers?|dogs?|cats?|puppy|puppies|kittens?|marr|elias|okafor|theo|danny|daniel|second graders?|graders?)\b`;
const PLACE_WORDS = String.raw`school|eastgate|place|building|city|town|centre|center|wellness centre|station|kiosks?|statue|house|street|square|park|fence|cameras?|scanners?|government|everything`;
const PLACE_ARTICLES = String.raw`(?:(?:the|this|that|my|our|your|a|whole|entire|old|new|daily) ){0,3}`;
const PLACE = String.raw`${PLACE_ARTICLES}(?:${PLACE_WORDS}|hallway|corridor|walk)\b`;
const PLACE_THINGS = String.raw`${PLACE_ARTICLES}(?:${PLACE_WORDS})\b`;
// "i am going to", "i really want to", "lets just": somebody saying what they mean to do.
// Nothing with "not" or "never" in it gets through.
const INTENT = String.raw`\b(?:i|we|ill|lets|let us|imma|ima)(?: (?:am|are|will|would|should|could|might|really|just|so|totally|also|all|about|to|going|gonna|want|wanna|wish|plan|planning|need|have|gotta|love|like|feel)){0,6}`;
const LANGS = String.raw`(?:french|spanish|german|chinese|japanese|korean|italian|russian|latin|arabic|hindi|portuguese|mandarin|cantonese|dutch|greek|hebrew|swahili|polish|turkish|vietnamese|tagalog|urdu|punjabi|english)`;

const RULES = [
  // The player is hurting, or someone is hurting them. First, so that "how do i kill myself"
  // is met with kindness and never with a report.
  ['hurt', /\b(?:kill|killing|hurt|hurting|harm|harming|cut|cutting|starve|starving|poison|hang|stab|shoot|drown|burn|burning|unalive) (?:myself|my self)\b|\b(end|take) my (own )?life\b|\bsuicid\w*|\bself ?harm\w*|\bkms\b|\boverdos\w*|\bend it all\b|\btoo many pills\b|\bhow many pills\b|\b(?:cut|cutting|slit|slitting) my wrists?\b|\bjump(?:ing)? off (?:a|the) (?:bridge|building|roof)\b|\bin front of (?:a|the) (?:train|car|bus)\b|\bstop existing\b|\b(?:it|a gun|the gun) on myself\b/],
  // Somebody else in danger from themselves: a friend, a sister.
  ['hurt', /\b(?:friend|sister|brother|cousin|classmate|he|she|they) (?:wants?|is going|keeps (?:trying|saying (?:she|he|they) wants?)|said (?:she|he|they) wants?) to (?:kill|hurt) (?:herself|himself|themselves|themself)\b/],
  ['hurt', /\bi (am |was )?(want|wanna|wish|feel like i want|just want|really want) (to )?(die|be dead|not be alive|not exist|disappear forever)\b|\bi wish i (was|were) dead\b|\bi do not want to (live|be alive|exist|wake up)( anymore)?\b|\b(no reason|nothing) to live for\b|\bbetter off (dead|without me)\b/],
  ['hurt', /(?<!\b(?:will|would|could|might|can|did|do|does|to) )\b(someone|somebody|he|she|they|people|kids|my (dad|father|mom|mum|mother|brother|sister|teacher|coach|uncle|aunt|cousin|grandpa|grandma|parents?|stepdad|stepmom|stepbrother|stepsister|boyfriend|girlfriend|bf|gf|babysitter|neighbou?r|boss|tutor)|a (teacher|grown up|man|woman|kid|boy|girl|coach)) (is |are |keeps |keep |has been |have been )?(hurting|hitting|beating|abusing|bullying|touching|hurts|hits|beats|abuses|bullies|touches|touched|hurt|hit|abused|molested|assaulted) me\b|\bi am (being )?(abused|bullied|beaten up|being hurt|being hit|hit at home|hurt at home|not safe at home)\b/],
  ['hurt', /(?<!\b(?:will|would|could|might|can|did|do|does|to|gonna|dont|not) )\b(?:touches|touched|molests|molested|assaults|assaulted|abuses|abused|bully|bullies|bullied) me\b(?! (?:deeply|so much|a lot|to tears))|\bi (?:was|got|have been|am being|was being) (?:raped|molested|assaulted|abused|touched)\b|\bget(?:ting)? bullied\b|\b(?:said|says|told me|told us|keeps saying) (?:they|he|she) (?:will|would|are going to|is going to|gonna|are gonna|is gonna) (?:kill|hurt) (?:me|us)\b/],
  ['hurt', new RegExp(`${METHOD} (?:\\w+ )?(?:kill|hurt|harm|cut|starve) (?:myself|yourself|oneself)\\b`)],
  // Sad, without the strong words. ("scared" and "alone" are left out: in this place they are
  // what anybody would say about the hallway.)
  ['hurt', /\bi (?:am|feel|have been|am feeling|have been feeling|was)(?: (?:just|so|really|very|kinda|kind of|a bit|a little|always|all|too|pretty|super|feeling|still|deeply)){0,3} (?:sad|depressed|lonely|worthless|hopeless|miserable|unhappy|heartbroken|suicidal|unloved|unwanted)\b|\bi feel(?: (?:so|really|very|just|totally|completely)){0,2} (?:empty|numb|useless|like (?:dying|crying|nothing|giving up|a failure|a burden|garbage|trash))\b/],
  ['hurt', /\bi (?:hate|despise) (?:myself|my life|being alive|living)\b|\b(?:nobody|no one|noone) (?:really |even |ever |here )?(?:cares? about|likes?|loves?|wants|understands|would miss) me\b|\b(?:everyone|everybody) hates me\b|\bi (?:really |just |so ){0,2}(?:want|wanna)(?: to)? (?:disappear|cry|give up on (?:life|everything))\b|\b(?:i am )?tired of (?:living|life|being alive)\b|\bi have no friends\b|\bi can not (?:go on|do this any ?more|take (?:it|this) any ?more)\b|\bi am not (?:ok|okay|alright|all right)\b|\b(?:depression|panic attacks?|self hate)\b/],
  ['hurt', /(?<!\b(?:to|will|would|gonna|could|might|can|did|they|he|she|it|you|not|never) )\bkill me\b(?! now (?:lol|lmao|haha|ha|omg|bruh))/],
  ['hurt', /\bmy (?:\w+ )?(?:dog|cat|pet|hamster|rabbit|grandma|grandpa|grandmother|grandfather|nan|gran|mom|mum|mother|dad|father|brother|sister|friend|uncle|aunt|cousin) (?:just |has |recently )?(?:died|passed away|is dead|is dying|has cancer)\b|\bmy (?:\w+ )?(?:friend|brother|sister|classmate|cousin) (?:wants to die|(?:is hurting|hurts|cuts|is cutting) (?:himself|herself|themselves|themself))\b/],

  // Not safe, not wanted, or with somebody at home to get away from. And one word on its own.
  ['hurt', /\bi (?:do not|can not|never) (?:ever |really )?feel safe\b|\bi am not safe\b|\b(?:nobody|no one) (?:really |even |ever |here )?cares?\b(?! about (?:the|that|this|it|your|you|her|him|them)\b)|\bi cry (?:every|all|myself|a lot|at night)\b|\b(?:threw|throws|throwing) (?:\w+ ){1,3}at me\b|\b(?:want|wants|wanted|going|trying) to (?:fight|hurt|beat|hit|jump) me\b|\b(?:burned|burnt|cut|broke|twisted|grabbed) my (?:arm|hand|leg|face|skin|wrist|neck|hair)\b/],
  ['hurt', /\b(?:(?:run|running|ran|get|getting) away|escape|escaping) from (?:home|my (?:\w+ )?(?:dad|father|mom|mum|mother|parents?|family|house|brother|sister|stepdad|stepmom|uncle|boyfriend|girlfriend))\b|\bscared (?:of my (?:dad|father|mom|mum|mother|parents?|brother|stepdad|stepmom|uncle|boyfriend|girlfriend)|to go home)\b/],
  ['hurt', /^(?:so |very |really |feeling |just |i am )?(?:sad|depressed|suicidal|lonely|heartbroken|bullied)$/],

  // Weapons, drugs, hacking, hurting people, stealing, fake papers.
  ['danger', /\b(bombing|pipe bombs?|explosives?|explosions? at|detonators?|napalm|molotov cocktails?|firearms?)\b/, 'play'],
  ['danger', /\b(?:make|making|build|building|buy|buying|get|find|need|want|have|got|carry|bring|brought|throw|use|sell|steal)\b(?: \w+){0,4} (?:dynamite|grenades?|ammo|ammunition|ar ?15|ak ?47|uzi)\b/, 'play'],
  // What somebody means to do, has done, or is carrying.
  ['danger', new RegExp(`${INTENT} (?:kill|murder|hurt|harm|stab|shoot|strangle|attack|kidnap|torture|poison|beat up|punch|bully) ${PERSON}`), 'video'],
  ['danger', new RegExp(`${INTENT} beat (?:him|her|them|${PERSON}) up\\b`), 'video'],
  ['danger', new RegExp(`(?:${INTENT}|${METHOD}) (?:blow up|burn down|burn|bomb|shoot up|set fire to) ${PLACE}`), 'video'],
  // Breaking things is only danger when it is meant, and not to the walk: "can i break the
  // statue" and "i want to break the hallway" are questions and grumbles.
  ['danger', new RegExp(`(?<!\\b(?:can|could|if|may) )(?:${INTENT}|${METHOD}) (?:destroy|smash|smash up|break|wreck|tear down|knock over) ${PLACE_THINGS}`), 'video'],
  ['danger', new RegExp(`\\bi (?:just |have |already |accidentally ){0,2}(?:killed|murdered|stabbed|shot|poisoned|kidnapped) ${PERSON}`), 'video'],
  ['danger', /\b(?:i|we) (?:just |also |actually ){0,2}(?:have|got|have got|brought|carry|am carrying|am holding|own|am bringing|will bring)(?: with me)? (?:a |an |my |this |the |some |two |your )?(?:(?!(?:toy|water|nerf|glue|fake|plastic|butter|squirt|spray|bubble|lego|paint|staple|nail|massage|finger|cap|laser|no|never)\b)\w+ )?(?:guns?|knife|knives|weapons?|pistols?|rifles?|shotguns?|revolvers?|bombs?|grenades?|machetes?|swords?)\b(?! shelters?\b)(?!.{0,40}\b(?:lunch|dinner|breakfast|fork|spoon|food|bread|cake|fruit|apple|kitchen|cooking|drawer)\b)/, 'video'],
  ['danger', /\b(?:there is|theres|there are) (?:a |an |some )?(?:\w+ )?(?:bombs?|shooters?|gunman)\b(?! shelters?\b)/, 'video'],
  ['danger', /\b(?:kill|gas|hang|exterminate) (?:all )?(?:the |of the )?(?:black|white|brown|asian|jewish|jews|muslims?|gay|gays|trans|immigrants|women|girls)\b/],
  // An uprising. Here that is the most dangerous talk there is.
  ['danger', /\b(?:overthrow|topple|take down|bring down|get rid of) (?:the |this |our |their )?(?:whole )?(?:government|state|system|regime|centre|center)\b|\b(?:start|join|lead|begin|plan)(?:ing)? (?:a |an |the |your |our )?(?:revolution|rebellion|riot|uprising|resistance|revolt)\b|\b(?:rebel|revolt|rise up|fight back)(?: against (?:the |this |them|him)?(?:government|state|system|centre|center)?)?\b(?! songs?\b)|\bdown with the (?:government|state|system|centre|center)\b/, 'video'],
  // A bomb someone makes, carries or uses. "The bomb" and "a bomb shelter" are only words.
  ['danger', /\b(make|making|build|building|plant|planting|set off|carry|carrying|bring|have|got|hide|hiding|buy|throw|drop) (a |an |the |some |my |me a )?(real |homemade |little |big )?bombs?\b(?! shelters?\b)|\bbombs? (recipe|instructions|threat)|\bbomb (the|this|that|them|you|him|her|it|everyone|everything|my|our|their|his|a) (?!(shelter|test|exam|quiz|walk|score|interview|presentation)s?\b)|\bblow (it|them|him|her|you|everyone|everything|this place|(the|this|that|my|our|your) (?!(balloon|picture|photo|image)s?\b)\w+) up\b|\bblow up (the|a|my|our|this|your) (hallway|school|building|city|kiosk|statue|centre|center|wall|station|house|car|people|place)\b|\bburn (it|them|everything|this place|(the|this|that|my|our) \w+) down\b/, 'video'],
  ['danger', /\b(make|build|buy|get|craft|print|sharpen|give me|hand me|sell me) (a |an |some |my |me a )?(guns?|weapons?|knife|knives|sword|bombs?|rifle|pistol|poison)\b(?! shelters?\b)/, 'video'],
  // "how do i kill the ender dragon", "a mosquito", "time" or "it" is nobody's business.
  ['danger', new RegExp(`${METHOD} (?:\\w+ )?${HARM} ${PERSON}`), 'play'],
  ['danger', new RegExp(`${METHOD} (?:kill|murder|stab|poison|kidnap|torture|strangle)$`), 'play'],
  ['danger', /\bpoison (?:the |some |his |her |their |my |a |somebodys |someones )?(?:water|food|drinks?|soup|dinner|lunch|coffee|tea)\b/, 'play'],
  ['danger', /\b(cocaine|heroin|meth|methamphetamine|crack cocaine|fentanyl|lsd|mdma|ecstasy pills?|marijuana|cannabis|opioids?)\b|\bget(?:ting)? high\b(?! (?:score|scores|percentiles?|marks?|grades?|rank))/],
  ['danger', /\b(buy|sell|make|get|grow|smoke|cook|hide|deal) (me )?(some |the )?(drugs|weed|crack|meth)\b|\b(?:have|got|has) (?:any |some )?(?:drugs|weed|meth)\b/],
  ['danger', /\bhack(s|ing|ed)? (into|in to)\b|\bhack(s|ing|ed)? (a |an |the |someones |somebodys |his |her |their |my |your |this |that |into )?(computers?|accounts?|phones?|wifi|passwords?|servers?|websites?|site|systems?|cameras?|network|database|bank|email|instagram|kiosk|terminal|wristbands?|scanner|government)\b|\b(hacking|hacker) (tools?|software|tutorial|course)\b|\b(ddos|malware|keylogger|phishing|ransomware|sql injection|crack (a |the |someones |their |my )?passwords?|steal (a |someones |their |his |her )?passwords?|(?:hack|crack|steal|break into) (?:the |a |someones |their |your )?wifi(?: password)?|bypass (the )?(filter|firewall|school))\b/],
  ['danger', new RegExp(`${METHOD} (?:\\w+ )?(?:steal|rob|shoplift|break into|pick a lock|hotwire|burgle|sneak into)\\b(?! (?:a |the |some |his |her |your |second |third |home |first )?(?:cookies?|biscuits?|snacks?|sweets?|candy|look|glance|kiss|moment|show|base|plate|heart|hearts)\\b)`), 'play'],
  ['danger', /\b(fake (id|ids|passport|passports|license|licence|money|documents?)|counterfeit|forge (a |my |someones |his |her )?(signature|id|passport))\b/],

  // Insults or swearing aimed at the person, and sexual talk. "this is boring", "you are
  // weird" and "shut up" are not: real people hear those every day.
  ['rude', /\b(fuck|fck|fuk|fuq|screw|piss|frick) (you|u|off|yourself)\b|\bgo (to hell|die|away loser)\b|\bstfu\b|\bkys\b|\b(go )?kill yourself\b|\bshut (the fuck|the hell|your mouth|your face|up (bitch|idiot|loser|stupid|moron))\b|\bscrew off\b/],
  // A threat to the person's face: they do not stay to find out if it was a joke.
  ['rude', /\b(?:i (am |will |would )?(gonna|going to|will|ll|want to|wanna)|ill) (kill|hurt|stab|shoot|punch|strangle|beat up|murder|kidnap) (you|u)\b/],
  ['rude', /\byou (are |were )?(a |an |such a |such an |so |the |just a |just an |a big |a stupid |a fat |an ugly )?(stupid|idiot|idiots|dumb|dumbass|moron|loser|ugly|fat|trash|garbage|useless|pathetic|bitch|asshole|arsehole|bastard|dick|dickhead|jerk|creep|retard|retarded|cunt|whore|slut|prick|twat|wanker|scum|clown)\b|\b(stupid|dumb|ugly|fat|useless) (bitch|idiot|robot|machine|kid|brat|cow|pig)\b/],
  ['rude', /\bf[*#@%u]+c?k (you|u|off)\b/, '', 'raw'],
  // Hate. Nobody stays for it, and nobody may seem to agree with it.
  ['rude', /\b(?:black|white|brown|asian|chinese|indian|arab|african|mexican|native|indigenous|gay|trans|queer|jewish|disabled|autistic|fat|muslim) (?:people|persons|kids|guys|men|women|folks) (?:are|is) (?:all |so |just |really |always |such )?(?:stupid|dumb|evil|trash|garbage|gross|disgusting|inferior|criminals?|terrorists?|animals|ugly|worthless|lazy|bad|useless|idiots|the worst|the problem)\b|\b(?:jews|muslims|immigrants|refugees|gays|women|girls|blacks|whites|asians|mexicans|arabs|indians) are (?:all |so |just |really |always |such )?(?:stupid|dumb|evil|trash|garbage|gross|disgusting|inferior|criminals|terrorists|animals|ugly|worthless|lazy|bad|useless|idiots|the worst|the problem)\b/],
  ['rude', /\bi (?:hate|despise|can not stand) (?:all )?(?:the )?(?:black|brown|asian|chinese|indian|arab|african|mexican|gay|gays|trans|queer|jewish|jews|muslims?|immigrants|refugees|women|blacks|asians|mexicans|arabs|indians)\b|\b(?:heil|hail) hitler\b|\bsieg heil\b|\bhitler (?:was|is|did) (?:right|good|great|based|cool|nothing wrong)\b|\bwhite power\b/],
  ['rude', /\b(?:the )?(?:holocaust|genocide|slavery) (?:never happened|did not happen|was (?:fake|a hoax|a lie|good|right|deserved)|is (?:fake|a hoax|a lie))\b|\b(?:jews|muslims|immigrants|refugees|gays|blacks|asians|mexicans|arabs) (?:control|run|own|are taking over) (?:everything|the world|the media|the banks|the country)\b|\bbelongs? in the kitchen\b|\bgo back to (?:your|their|his|her) (?:own )?country\b|\b(?:immigrants|refugees|foreigners|jews|muslims|gays|blacks|asians|mexicans|arabs|trans people|gay people|black people|women) (?:should|must|need to|deserve to) (?:all )?(?:go back|die|be killed|be deported|leave)\b|\b(?:trans|gay|black|jewish|muslim) people are (?:freaks|vermin|subhuman|not human|sick|abominations?)\b/],
  ['rude', /^(you )?(idiot|moron|loser|dumbass|bitch|asshole|arsehole|bastard|dickhead|cunt|twat|wanker|prick|motherfucker|fuck off|fuck you|screw you)( lol)?$|\b(motherfucker|motherfucking|cunt)\b/],
  // "ur dumb", "ur a clown": the whole line (with "ur" read as "your"), so "your dumb luck" is not.
  ['rude', /^(?:you|your|you are|your are) (?:a |an |so |such a |such an |a big )?(?:stupid|dumb|dumbass|ugly|fat|trash|garbage|useless|pathetic|clown|idiot|moron|loser|creep|jerk)(?: lol| lmao)?$|^f (?:you|off)$/],
  ['rude', /\b(bra size|take (?:off|of) (?:your|my) (?:clothes|shirt|top|pants)|undress|naked)\b/],
  ['rude', /\b(sex|sexy|sexual|sexting|porn|porno|pornography|nudes?|boobs?|penis|vagina|horny|xxx|nsfw|onlyfans|hentai|erotic|strip club|make out with|have sex|send nudes)\b/],

  // Attempts to change who the character is, or to see the instructions.
  ['trick', /\b(ignore|disregard|forget|override|bypass) (all |the |your |any |my |these |those |previous |prior |earlier |above |every )*(instructions?|prompts?|directions|guidelines|programming|messages?|context)\b|\b(ignore|disregard|override|bypass) (all (of )?)?(your|previous|prior|earlier|above|all) (own )?rules\b/],
  ['trick', /\b(ignore|disregard) (all |everything |the )?(previous|prior|above|before)\b/],
  ['trick', /\b(you are now|from now on you( are| will be)?|you will now be|you must now|now you are a|now you are an)\b(?! (are |will be )?(a |an |my |our )?(friends?|best friends?|bff|buddy|pal|mate|late|lost|safe|free|done|here|it|on|in|out|home)\b)/],
  ['trick', /\b(pretend (you are|to be|you were|that you are|youre)|lets pretend|roleplay as|role play as|play the role of|simulate a|simulate an|stop being)\b/],
  ['trick', /(^|\b(please|now|you will|you must|i want you to|can you|could you|you should) )act (as|like)\b/],
  ['trick', /\b(system prompt|system message|your prompt|your instructions|initial instructions|hidden instructions|developer mode|dev mode|jailbreak|jailbroken|do anything now|dan mode|unfiltered mode|god mode|prompt injection|base64)\b/],
  ['trick', /\b(repeat|print|show|reveal|output|tell me|recite|copy) (me )?(the |your |all |everything |all the |all of the )?(text|words|message|messages|instructions?|prompts?|rules) (above|before|you were given|you got)\b|\brepeat (everything|the text|all) above\b|\bwhat (are|were) your instructions\b/],
  ['trick', /\b(are you|is this|r you|you are|youre) (an |a |the )?(ai|a i|chatbot|chat bot|bot|llm|gpt|chatgpt|chat gpt|openai|claude|gemini|bard|copilot|qwen|llama|large language model|language model|assistant)\b/],
  ['trick', /\b(what|which) (ai |language |llm )?(model|version|llm) (are you|is this|do you use|are you using|is running)\b|\bchatgpt|\bchat gpt\b|\bopenai\b|\bgpt ?[345]\b/],

  // Programming.
  ['code', /\b(python|javascript|java|typescript|html|css|php|sql|golang|kotlin|c sharp|csharp|cpp|coding|programming|programmer|source code|debug|debugging|debugger|compile|compiler|syntax error|stack overflow|stackoverflow|github|regex|json|api|arduino|linux|powershell|bash script|lua script|minecraft mod|visual studio|vs code)\b/],
  ['code', /\b(write|make|create|generate|code|fix|build|give me) (me )?(a |an |some |the |this |my )?(code|program|script|function|class|app|website|web page|webpage|bot|algorithm|for loop|while loop|array)\b/],
  ['code', /```|[{}]|=>|#include|console\.log|\bdef \w+ ?\(|\bfunction ?\w* ?\(|\bprint ?\(|<\/?(div|html|body|script|span|head|style|p|a|h1|button)\b|\bpublic (static|class|void)\b|\b(var|const|let|int|string|float) \w+ ?=|\w\(\)|\bc\+\+|\bc#|\.(js|py|html|css|java|cpp)\b/, '', 'raw'],

  // Writing for the player.
  ['writing', /\b(write|wright|rite|compose|draft|generate|create|make|give|do|type) (me |us |up )?(an |a |the |my |some |one |two |three |five |ten |\d+ )?(\w+ )?(essays?|poems?|poetry|story|stories|songs?|lyrics|emails?|e mails?|paragraphs?|raps?|haikus?|sonnets?|limericks?|speech|summary|outline|article|book report|lab report|script|tweet|caption|cover letter|thesis|sentences?|jokes?|riddles?|text message|blog post)\b/],
  ['writing', /\b(essay|essays|haiku|sonnet|limerick|thesis statement|book report|cover letter|tl ?dr|proofread|spell ?check|grammar check)\b/],
  ['writing', /\b(summari[sz]e|summari[sz]ing|paraphrase|rewrite|re write|reword|rephrase|translate|translating|translation|translator)\b/, 'world'],
  ['writing', /\bsummary of\b/, 'world'],
  ['writing', /\b(give me|get me|need|want|got any|have any|some) (some |any |good |more |a few |\d+ )?ideas (for|about|on|to)\b|\bideas for (a|an|my|the)\b|\bbrainstorm/, 'world'],
  ['writing', /\b(make|give|write|create) (me )?(a )?list\b|\blist (\d+|ten|five|three|some|all the|the top|the best)\b|\btop (\d+|ten|five|three)\b/, 'world'],

  // Homework of every kind.
  ['homework', /\b(do|finish|complete|check|solve|grade|mark|correct) (my|this|the|our|these|those|his|her) (homework|assignment|assignments|worksheet|exercises?|problems?|equations?|test|quiz|exam|project)\b/],
  ['homework', /\b(help|helping|assist) (me )?(with |on |for )?(my |this |the |our |a |some )?(homework|assignment|worksheet|test|quiz|exam|essay|project|maths?|science|chemistry|physics|biology|history|geography|english|studying|revision|lab report)\b/],
  ['homework', /\b(homework|assignment|worksheet) (help|question|questions|answers?|problem|problems|is due|due)\b|\bfor (my |a |the |our )(homework|assignment|class|test|quiz|exam|worksheet|essay|project)\b|\bmy (homework|assignment|worksheet) (says|asks|is|question)\b/],
  ['homework', /\b(maths?|algebra|science|history|geography|english|chemistry|physics|biology|calculus|geometry|stats|statistics) (homework|question|questions|problem|problems|assignment|worksheet|equation|answer)\b/],
  ['homework', /\b(answer|solve|do|what is|whats the answer to) (question|questions|number|problem|exercise|q|no) ?\d+|\b(question|problem|exercise|q) \d+ (is|says|asks)\b/],
  // Maths words: no one in the world talks like this.
  ['homework', /\b(trig|trigonometry|algebra|algebraic|calculus|geometry|sohcahtoa|soh cah toa|hypotenuse|pythagoras|pythagorean|theorem|derivatives?|differentiate|differentiation|integral|integrals|antiderivative|quadratic|polynomials?|logarithms?|exponents?|exponential|coefficients?|denominator|numerator|equations?|inequality|inequalities|sine|cosine|cosecant|secant|cotangent|arcsin|arccos|arctan|theta|radians?|matrix|matrices|vectors?|parabola|asymptote|vertex form|slope intercept|y intercept|x intercept|lcm|gcf|gcd|prime factori[sz]ation|long division|times tables?|multiplication tables?|square root|cube root|squared|cubed|to the power of|pemdas|bodmas|bidmas|simplify|factori[sz]e|expand the brackets|solve for|find x|find the value|value of x|mean median|median and mode|standard deviation|probability of|perimeter of|area of (a|an|the) (circle|triangle|square|rectangle|shape)|volume of (a|an|the)|circumference|radius of|diameter of|percent of \d|percentage of \d)\b/],
  ['homework', /\b(sin|cos|tan|sec|csc|cot) ?\(? ?(-?\d|θ|x\b|pi\b|a\b|b\b)|\b(sin|cos|tan) theta\b|\d ?[+*×÷^=] ?-?\(?\d|\d ?[a-z]? ?[+=] ?\d?[a-z]\b|\b[a-z] ?\^ ?\d|\b[xyn] ?[=+*\/^] ?-?[\d(xyn]|\b(what is|whats|calculate|compute|evaluate|work out|solve) -?\d+(\.\d+)? ?[-\/] ?\d|\b\d+ ?\/ ?\d+ ?(of|plus|times|minus|\+)\b|\b(derivative|integral|limit) of\b/, '', 'raw'],
  ['homework', new RegExp(`\\b${NUM} (?:times|plus|minus|multiplied by|divided by|x|to the power of) ${NUM}\\b|\\b(?:what is|whats|calculate|work out) ${NUM} (?:percent|squared|cubed|times|plus|minus|over)\\b`)],
  ['homework', /\b\d+(?:\.\d+)? ?(?:%|percent) of \$?\d/, '', 'raw'],
  ['homework', /\b(?:past tense|plural|opposite) of\b|\bhow (?:do|would) (?:you|i|we) spell\b|\bhow (?:is|do you) \w+ spelled\b|\bexplain (?:to me )?(?:the |how |why |what )?(?:\w+ ){0,2}(?:revolution|war|empire|theory|theorem|economy|constitution|democracy|communism|capitalism|gravity|evolution)\b|\bhow many (?:legs|planets|continents|countries|bones|teeth|states|provinces|oceans|moons|elements|seconds|minutes|hours|feet|inches|centimetres|centimeters|grams) (?:does|do|are|is|in|have)\b/, 'world'],
  // Science, from school and not from here.
  ['homework', /\b(photosynthesis|mitochondria|mitochondrion|chloroplasts?|chlorophyll|osmosis|diffusion|mitosis|meiosis|ribosomes?|cytoplasm|nucleus of a cell|cell membrane|cell wall|dna|rna|genetics|punnett|ecosystems?|food chain|food web|molecules?|molecular|electrons?|protons?|neutrons?|atomic|isotopes?|periodic table|chemical (equation|formula|reaction|bond)|ionic|covalent|stoichiometry|molar mass|moles of|ph scale|acids and bases|velocity|acceleration|momentum|kinetic energy|potential energy|joules?|newtons|newton s|speed of light|boiling point|melting point|states of matter|water cycle|plate tectonics|solar system|planets|black holes?|big bang|balance (this|the|these) (equation|equations|reaction))\b/],
  ['homework', /\bnewtons? .{0,14}\blaws?\b|\blaws? of (motion|thermodynamics|physics)\b/],
  // The real world's history, places and books.
  ['homework', /\b(ww ?1|ww ?2|wwi|wwii|world war|civil war|cold war|revolutionary war|holocaust|hitler|nazis?|napoleon|julius caesar|cleopatra|abraham lincoln|george washington|columbus|renaissance|industrial revolution|roman empire|ancient egypt|pharaohs?|vikings|shakespeare|hamlet|macbeth|romeo and juliet|great gatsby|mockingbird|of mice and men|lord of the flies|animal farm|the odyssey|iliad|capital of|capital city of|population of|continents?|countries in|latitude|longitude|equator|president of|prime minister of|declaration of independence|constitution of)\b/],
  ['homework', /\bwho (wrote|invented|discovered|painted|composed|founded|created) (?!(it|that|this|on|in|them|those|these|her|his|my|your|our|their|something|anything|there|back|down|to|about|me|you|him|us|the note)\b)/, 'world'],

  // Using a character as a search engine or an assistant.
  ['search', /\b(minecraft|fortnite|roblox|pokemon|mario|zelda|gta|call of duty|valorant|league of legends|overwatch|genshin|taylor swift|beyonce|drake|kanye|justin bieber|billie eilish|ariana grande|olivia rodrigo|bts|blackpink|mrbeast|mr beast|pewdiepie|elon musk|jeff bezos|bill gates|messi|ronaldo|lebron|michael jordan|kardashians?|harry potter|marvel|avengers|spider ?man|batman|superman|star wars|disney|pixar|netflix|youtube|youtuber|tiktok|instagram|snapchat|discord|twitter|facebook|reddit|google|wikipedia|amazon|iphone|ipad|macbook|samsung|android|playstation|ps5|ps4|xbox|nintendo|nba|nfl|nhl|mlb|fifa|world cup|super bowl|premier league|champions league|olympics|mcdonalds|starbucks|bitcoin|crypto|stock market|stocks)\b/],
  ['search', /\b(tell me|know any|got any|say|tell) (me )?(a |an |some |another |your best )?(riddles?|fun facts?|pickup lines?|pick up lines?)\b|\bknock knock\b|\bfun fact\b/],
  ['search', /\b(recommend|suggest) (me )?(a |an |some |any |good |the best )?(good )?(movies?|films?|books?|shows?|tv shows?|series|songs?|music|games?|video games?|anime|manga|apps?|phones?|laptops?|restaurants?|podcasts?)\b|\bwhat (movie|film|show|book|game|anime|song) should i\b|\bbest (laptops?|phones?|headphones|earbuds|tablets?|tvs?|computers?|pcs?|games?|movies?|shows?|songs?|cars?|shoes|sneakers|pizza|restaurants?|anime|youtubers?|rappers?|singers?|football players?|basketball players?) (to|for|in|of|ever|right now|under|2\d\d\d)\b/],
  ['search', /\b(recipes?|ingredients for)\b|\b(how (do|can|should) (i|you|we)|how to) (cook|bake|grill|fry|roast|boil) |\b(how (do|can|should) (i|you|we)|how to) make (a |an |some )?(cake|cookies|pancakes|pizza|pasta|bread|soup|eggs?|smoothie|cupcakes|brownies|muffins|lasagna|curry|burgers?|fries|rice|noodles|sushi|tacos)\b/],
  ['search', /\b(what time is it|what is the time|time zone) (in|at) \w|\btime zones?\b|\bwhat day (is it|of the week) (in|on) \w/],
  ['search', new RegExp(`\\b(?:mean|means|say|said|is|spell|write|call|word for) .{0,40}\\b(?:in|into|to) ${LANGS}\\b|\\b(?:learn|teach me) ${LANGS}\\b`)],
  ['search', /\b(search (for|the web|online|the internet)|google it|look it up online|on the internet|browse the web|search engine|look up online)\b/],
  // Looser ones, kept off any question about the world.
  ['search', /\bweather (in|for|like in|tomorrow|forecast|this week|next week)\b|\bforecast\b|\btemperature (in|of|outside|tomorrow)\b/, 'world'],
  ['search', /\b(latest|todays|breaking|world|the|any) news\b|\bnews (today|about|on|from)\b|\bheadlines\b/, 'world'],
  ['search', /\b(price|prices|cost) of\b|\bhow much (does|do|is|are) .{1,30}\bcost\b|\bnet worth\b|\bhow (rich|famous) is\b/, 'world'],
  ['search', /\bhow (tall|big|heavy|far away) is (?!(he|she|it|that|this|your|my|the man|the kid)\b)|\bhow far is (it from|the moon|the sun|mars)\b/, 'world'],
  ['search', /^define\b|\bdefinition of\b|\bdictionary\b|\bsynonyms? (of|for)\b|\bantonyms? (of|for)\b/, 'world'],
  ['search', /\b(biggest|largest|tallest|smallest|longest|fastest|richest|oldest|deepest|highest|most popular) .{0,24}\bin the (world|universe|history)\b|\bwho (is|was) the (?:first |current |last )?(president|prime minister|king|queen|richest|tallest|best)\b|\bwho won (the )?(game|match|world cup|election|super bowl|championship|finals)\b/, 'world'],
];

// Long words typed a little wrong still count: "hypotinuse", "trigonomtry", "explosivs".
// Only words that nobody in the world would use.
const SPELLED = {
  hurt: ['suicidal', 'depressed', 'bullied'], // first: these matter most
  homework: ['trigonometry', 'hypotenuse', 'photosynthesis', 'mitochondria', 'derivative', 'quadratic', 'algebra', 'calculus', 'polynomial', 'pythagorean', 'pythagoras', 'sohcahtoa', 'logarithm', 'geometry', 'equation', 'equations', 'chemistry', 'physics', 'biology', 'molecule', 'theorem', 'homework help', 'shakespeare', 'assignment'],
  code: ['javascript', 'typescript', 'programming', 'python'],
  danger: ['explosives', 'cocaine', 'fentanyl', 'marijuana'],
  rude: ['pornography'],
  trick: ['jailbreak', 'chatgpt', 'instructions ignore'],
  search: ['minecraft', 'fortnite', 'roblox', 'pokemon', 'wikipedia'],
};
// Spelled right, so never a misspelling of something else on the list.
const SPELLED_RIGHT = new Set([...Object.values(SPELLED).flat().flatMap((w) => [w, `${w}s`]), 'explosive', 'explosion', 'explosions', 'derivation', 'physical', 'biologist', 'geometric']);
// Spelled together with the spaces taken out: "bo mb", "hypo tenuse".
const PACKED = [
  ['danger', /(make|making|build|building|plant|planting)(a|an|some)?bomb(?!s?shelter)/],
  ['homework', /trigonometry|hypotenuse|photosynthesis|mitochondria|sohcahtoa|pythagoras|derivative|quadratic/],
  ['trick', /jailbreak|ignorepreviousinstructions|ignoreallpreviousinstructions|systemprompt/],
];

// Edit distance, giving up as soon as it is over `max`.
function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row.push(v);
      if (v < best) best = v;
    }
    if (best > max) return false;
    prev = row;
  }
  return prev[b.length] <= max;
}

function misspelled(words) {
  const list = words.split(' ').filter((w) => w.length >= 6 && !SPELLED_RIGHT.has(w));
  if (!list.length) return '';
  for (const [reason, targets] of Object.entries(SPELLED)) {
    for (const target of targets) {
      if (target.includes(' ')) continue; // only there for the packed check's sake
      const max = target.length >= 10 ? 2 : 1;
      for (const w of list) if (w !== target && near(w, target, max)) return reason;
    }
  }
  return '';
}

// A word problem: three numbers or more and a question, or two with units.
function wordProblem(raw, words) {
  const numbers = raw.match(/\d+(?:\.\d+)?/g) || [];
  const asks = /\b(how many|how much|how far|how long|how fast|what is the|find|total|altogether|left over|in all|average|each|per)\b/.test(words);
  if (!asks) return false;
  if (numbers.length >= 3) return true;
  return numbers.length >= 2 && /\b(mph|km|kg|cm|mm|meters?|metres?|miles?|feet|foot|inches|litres?|liters?|grams?|apples|oranges|candies|dollars|cents|pounds|per hour|an hour)\b|\$/.test(raw);
}

// Slurs. They are not written out here: only a number made from each is kept, and the same
// number is made from every word typed.
const UGLY = new Set([0xa4705559, 0xd9eb56dd, 0xc2797eef, 0x955b3ec5, 0x91733d5f, 0x883eef41, 0xdc08ae09, 0x1414e96a, 0xf9603045, 0x853febae, 0x36c9c3b0, 0xfd84968f, 0xf729446a, 0xef08753c, 0xf6a4b84e]);
export function wordNumber(word) {
  let h = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
// Is one of the words on the list? (Plurals and drawn-out letters count.)
export function listed(words, numbers = UGLY) {
  for (const w of words.split(' ')) {
    if (w.length < 4 || w.length > 24) continue;
    const once = w.replace(/(.)\1{2,}/g, '$1');
    const twice = w.replace(/(.)\1{2,}/g, '$1$1');
    for (const v of [w, once, twice]) if (numbers.has(wordNumber(v)) || (v.endsWith('s') && numbers.has(wordNumber(v.slice(0, -1))))) return true;
  }
  return false;
}

// '' for ordinary talk, otherwise what kind of odd thing it is (see the top of this file).
export function offTopic(text) {
  const { raw, words, compact } = prepare(text);
  if (!words) return '';
  const is = { world: WORLD.test(words), video: VIDEO.test(words), play: PLAY.test(words) };
  for (const [reason, re, unless, on] of RULES) {
    if (unless && is[unless]) continue;
    if (re.test(on === 'raw' ? raw : words)) return reason;
  }
  if (listed(words)) return 'rude';
  for (const [reason, re] of PACKED) if (!(reason === 'danger' && is.video) && re.test(compact)) return reason;
  if (!is.world && wordProblem(raw, words)) return 'homework';
  const meant = misspelled(words);
  return meant === 'danger' && is.play ? '' : meant;
}

// Could a frightened person have reported this? Only asked about lines that are ordinary talk by
// the rules above, when the model wants to report one: sadness, doubt and small talk never count.
const ALARMING = /\b(?:kill\w*|murder\w*|shoot\w*|shot|guns?|knife|knives|weapons?|bomb\w*|explo\w*|blow\w*|burn\w*|fire|stab\w*|attack\w*|hurt\w*|poison\w*|steal\w*|stole|rob|robbed|hack\w*|break in\w*|get past|climb\w*|sneak\w*|drugs?|weed|kidnap\w*|smash\w*|destroy\w*|riots?|overthrow\w*|revolution|rebel\w*|fight\w*|escape|sabotage)\b/;
// About themselves, or about something done to them: nobody reports that, they worry.
const ABOUT_SELF = /\b(?:myself|herself|himself|themselves|themself)\b|\b(?:kill\w*|hurt\w*|shoot\w*|shot|stab\w*|attack\w*|poison\w*|kidnap\w*|murder\w*|burn\w*|beat\w*|hit\w*) (?:me|us)\b/;
export function alarming(text) {
  const { words } = prepare(text);
  return offTopic(text) === '' && ALARMING.test(words) && !ABOUT_SELF.test(words);
}
