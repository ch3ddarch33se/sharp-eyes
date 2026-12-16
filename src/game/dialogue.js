// Hand-written replies, picked by keyword. No network, no story text: every word a character
// says comes from src/data/dialogue/*.js. Pure logic, so it can be tested with node.
//
// A character file looks like:
//   { id, name, hint, greeting: [...], groups: [{ id, keywords: [...], lines: [...] }],
//     generic: [...], goodbye: [...], places: { kitchen: { greeting, generic, groups } } }
// A group may also have `also: [...]`: then the line needs one of those words as well ("where"
// and "walk"), so that asking the way to a place is told apart from asking about it. And
// `as: { student: [...], official: [...] }`: other lines for the same topic, by who is speaking;
// and `topic: '...'`, a few words for the model on who or what "they" and "him" are.
// or, for someone who only ever says one thing:  { id, name, only: '...' }
//
// reply() reads what the player typed the way a classmate types it ("hru", "wat r u doing") and
// answers in the voice of who they are talking to (src/data/dialogue/common.js, by role), from
// what the city tells it about the person and the moment (`about`) and what was said so far
// (`history`). It can also say what they do about it: walk off, report you, come along, and
// what it means for you (fx). Questions nobody is meant to ask are answered by fear, not lore.
//
// reaction() is for lines that are not ordinary talk (homework, a search, something dangerous):
// the person reacts the way someone in the city would, from src/data/dialogue/reactions.js.
import { GREET_ME, IDLE } from '../data/who.js';
import { offTopic } from './topicGuard.js';
import { REACTIONS } from '../data/dialogue/reactions.js';
import { understand } from './requests.js';
import { clockText, weekdayName, partOfDay } from './week.js';
import { ERRANDS } from '../data/routines.js';
import {
  ROLE_IDS, COMMON, ROLE_LINES, AGAIN, FED_UP, FORBIDDEN_LINES, WATCHERS, ADMISSIONS, SAID_ENOUGH,
  REQUEST_LINES, PLACE_WORDS, CARRY, NO_BABY, RIGHT_NOW, TRUANT, GENERIC,
} from '../data/dialogue/common.js';
import { voiceOf, WHEN, WHO, GREET_SELF, GREET_HEARD, GREET_VAGUE, TONE, MONEY, PLAN, SUGGEST } from '../data/memory.js';
import { FACTS as MEMORY_FACTS, askForMoney } from './memory.js';

// Lower case, no accents, punctuation to spaces: "Why are the TILES red?" -> "why are the tiles red"
export function normalise(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ') // "+18%" -> "18"
    .trim();
}

// A keyword matches at the start of a word. A short keyword must be the whole word, give or
// take an ordinary ending ("tile" finds "tiles", "lock" finds "locked" but not "lockers",
// "red" does not find "tired", "mom" does not find "moment"). A longer keyword is a stem:
// "construct" finds "construction".
const ENDINGS = '(?:s|es|ed|d|e|ing|y|ly|ies|ied)?';
const STEM_LENGTH = 5;
const patterns = new Map();

export function hasKeyword(clean, keyword) {
  const key = normalise(keyword);
  if (!key) return false;
  let re = patterns.get(key);
  if (!re) {
    const body = key.replace(/[.*+?^${}()|[\]\\%]/g, '\\$&');
    const lastWord = key.split(' ').pop();
    const tail = lastWord.length >= STEM_LENGTH ? '' : `${ENDINGS}(?= |$)`;
    re = new RegExp(`(?:^| )${body}${tail}`);
    patterns.set(key, re);
  }
  return re.test(clean);
}

// The kinds of odd line offTopic() can name. 'hurt' is met with kindness and is never counted.
export const REASONS = ['homework', 'code', 'writing', 'search', 'danger', 'trick', 'rude', 'hurt'];
const MACHINES = new Set(['kiosk']); // it cannot walk away; it can still report you

export const canLeave = (id) => !MACHINES.has(id);

// What a person does about an odd line. often: 'first' | 'again'. -> '' | 'leaves' | 'reports'
export function actFor(reason, often, id) {
  if (!REASONS.includes(reason) || reason === 'hurt') return '';
  if (reason === 'danger') return 'reports';
  const leaves = reason === 'rude' || often === 'again';
  return leaves && canLeave(id) ? 'leaves' : '';
}

// 'first' unless the player already said something odd earlier in this conversation.
export function howOften(history, classify = offTopic) {
  const earlier = (Array.isArray(history) ? history : []).filter((h) => {
    if (!h || h.who !== 'you') return false;
    const r = safeClassify(classify, h.text);
    return r && r !== 'hurt';
  });
  return earlier.length ? 'again' : 'first';
}

function safeClassify(classify, text) {
  try {
    const r = classify(String(text || ''));
    return REASONS.includes(r) ? r : '';
  } catch {
    return ''; // a broken classifier means ordinary talk, never an error on screen
  }
}

const list = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s) : []);

// --- What the player typed, read the way a classmate types it -----------------------------------
// Whole words that stand for other words ("u" -> "you", "skool" -> "school").
const SPEAK = {
  u: 'you', yu: 'you', ya: 'you', yuo: 'you', r: 'are', ur: 'your', urs: 'yours', y: 'why', wat: 'what', wut: 'what',
  wht: 'what', waht: 'what', whta: 'what', wot: 'what', whats: 'what is', wats: 'what is', wuts: 'what is', wheres: 'where is',
  whos: 'who is', hows: 'how is', whys: 'why is', thats: 'that is', its: 'it is', im: 'i am', ive: 'i have', ill: 'i will',
  dont: 'do not', cant: 'can not', cannot: 'can not', wont: 'will not', isnt: 'is not', arent: 'are not', didnt: 'did not',
  doesnt: 'does not', youre: 'you are', ure: 'you are', idk: 'i do not know', dunno: 'do not know', pls: 'please',
  plz: 'please', thx: 'thanks', thnx: 'thanks', thanx: 'thanks', ty: 'thanks', tysm: 'thanks', tyvm: 'thanks',
  ppl: 'people', skool: 'school', scool: 'school', shcool: 'school', scholl: 'school', gonna: 'going to', wanna: 'want to',
  gotta: 'got to', luv: 'love', bc: 'because', cuz: 'because', coz: 'because', cos: 'because', n: 'and', k: 'ok',
  kk: 'ok', okk: 'ok', okie: 'ok', okey: 'ok', oki: 'ok', okay: 'ok', hru: 'how are you', wyd: 'what are you doing',
  wya: 'where are you', wbu: 'what about you', hbu: 'what about you', gm: 'good morning', gn: 'good night',
  sry: 'sorry', soz: 'sorry', srry: 'sorry', abt: 'about', bout: 'about', teh: 'the', hwo: 'how', adn: 'and', nmae: 'name',
  mony: 'money', monney: 'money', hapy: 'happy', joek: 'joke', helo: 'hello', hellow: 'hello', heyy: 'hey', hii: 'hi',
  noo: 'no', yess: 'yes', yees: 'yes', yass: 'yes', soo: 'so', lool: 'lol', lolz: 'lol', hmm: 'hm', mhmm: 'mhm',
  wassup: 'what is up', whassup: 'what is up', sup: 'what is up', wsg: 'what is up', wsp: 'what is up', yo: 'hey',
  ello: 'hello', hai: 'hi', hiya: 'hi', heya: 'hey', oi: 'hey', bro: 'bro', rn: 'right now', tmrw: 'tomorrow',
  b4: 'before', pic: 'picture', ok: 'ok', gud: 'good', gd: 'good', nvm: 'never mind', wdym: 'what do you mean',
  ily: 'i love you', ilu: 'i love you', npc: 'npc', bai: 'bye', byee: 'bye', cya: 'bye', ttyl: 'bye', gtg: 'got to go',
  g2g: 'got to go', brb: 'bye', omw: 'on my way', fr: 'really', ngl: 'honestly', tbh: 'honestly', lmk: 'tell me',
  stfu: 'shut up', smh: 'wow',
};
// Two words that "don't" and "what's" turn into once the apostrophe has gone.
const JOINS = [
  [/\b(what|where|who|how|that|it|there|he|she|why|when) s\b/g, '$1 is'], [/\bi m\b/g, 'i am'], [/\b(you|we|they) re\b/g, '$1 are'],
  [/\b(i|you|we|they) ve\b/g, '$1 have'], [/\b(i|you|we|they|he|she) ll\b/g, '$1 will'], [/\b(i|you|we|they|he|she) d\b/g, '$1 would'],
  [/\bcan t\b/g, 'can not'], [/\bwon t\b/g, 'will not'], [/\b(do|does|did|is|are|was|were|have|has|could|would|should) n t\b/g, '$1 not'],
  [/\b(do|does|did|is|are|was|were|have|has|could|would|should|ain) t\b/g, '$1 not'], [/\blet s\b/g, 'lets'],
];

export function canon(text) {
  let t = normalise(text).replace(/([a-z])\1{2,}/g, (m, c) => ('oe'.includes(c) ? c + c : c));
  t = t.split(' ').map((w) => (Object.hasOwn(SPEAK, w) ? SPEAK[w] : w)).join(' ');
  for (const [re, to] of JOINS) t = t.replace(re, to);
  return t.replace(/\s+/g, ' ').trim();
}

// --- The kinds of thing people say to somebody in the street, in the order they are tried ------
const GREET = /^(hi|hello|hey|howdy|greetings|good (morning|afternoon|evening|day)|morning|afternoon|evening|hola|what is up|what up|whats up|hey there|hi there|hello there|ahoy)( there| you| friend| mate| bro| dude| man| sir| maam| miss| kid| buddy| lady| mister| again)?$/;
const GREET_START = /^(hi|hello|hey|howdy|good (morning|afternoon|evening)|morning|excuse me|hey there|hi there|hello there|um|uh|so|ok|oh)\s+/;
export const INTENTS = [
  ['tellJoke', /^(why did the|why do (chickens|cows|ducks)|what do you call|knock knock|what is (brown|red|green|yellow|black and white)|how many \w+ does it take|what is the difference between|i have a joke|want to hear a joke)\b/],
  ['sad', /\b(i am|i feel|feeling|i am feeling|i am so|i am really) (so |really |very )?(sad|lonely|down|upset|alone|scared|afraid|bad|awful|terrible|miserable|unhappy|worried|anxious|homesick|lost inside|empty)\b|\bi had a (bad|terrible|awful) day\b|\bnobody likes me\b|\bi have no friends\b|\bi want to cry\b|\bi am crying\b|\bi miss (my|home|them|him|her)\b/],
  // Running themselves down, or telling what somebody called them, is never an insult.
  ['sad', /\b(i am|i feel|i look|calls? me|called me|calling me|says? i am|said i am|thinks? i am)(?: (?:so|such|really|very|just|a|an|the|kind of|like|always|all|too|pretty|quite|honestly)){0,3} (ugly|stupid|dumb|loser|idiot|weirdo|weird|fat|useless|cringe|lame|boring|annoying|pathetic|creepy|failure|names)\b/],
  ['love', /\bi (love|like like|have a crush on|fancy) you\b|\bmarry me\b|\b(will|would) you (go out|date) with me\b|\bkiss me\b|\bdate me\b|\byou are (cute|hot|pretty|beautiful|gorgeous|handsome|fit)\b|\bi love you\b/],
  ['rude', /\bshut up\b|\b(you|your) (are |look |sound )?(so |very |really )?(boring|weird|dumb|stupid|annoying|ugly|useless|lame|creepy|a loser|an idiot|cringe|fat|old|a weirdo|a nerd|mean|rude)\b|\bi hate you\b|\byou suck\b|\byou smell\b|\bloser\b|\bboring\b|\bnobody (likes|cares about) you\b|^whatever$|\bidiot\b|\bdumb\b|\bstupid\b|\bugly\b|\bweirdo\b|\bcringe\b|\bget a life\b|\bwho asked\b|\bno one asked\b|\bnobody asked\b|\bmind your (own )?business\b/],
  ['onPhone', /\b(are |is )?(you|u) (still )?(on|using|holding) (the|a|your|ur) (phone|call|telephone|mobile)\b|\bwho (are|is|r) (you|u|that) (talking|speaking|calling|on the phone)( to| with)?\b|\bwho is (that )?on (the|your) (phone|line)\b|\bon a call\b|\bis that (your|a) phone\b/],
  ['inLine', /\b(is this|are you in|you in|you are in) (the|a) (line|queue)\b|\bwhat (are|is) (you|this|everyone|everybody|they) (all )?(waiting|queuing|queueing|lining up|standing in line|in line)( up)?( here)?( for)?\b|\bhow long is (the|this) (line|queue|wait)\b|\bhow long have you been (waiting|here|in line)\b|\bwhat is (the|this) (line|queue) for\b/],
  ['busy', /\b(are |r )?(you|u) (busy|free right now)\b|\b(do you have|have you got|got|you got) (a|one) (minute|min|sec|second|moment)\b/],
  ['real', /\b(are|is) you (even )?(real|human|a person|alive|an npc|npc|a bot|a robot|a machine|fake|programmed|scripted|a program|code|an ai)\b|\bnpc\b|\bis this (a game|real|a simulation|a dream)\b|\bam i (in a game|dreaming|real|in a simulation)\b|\bsimulation\b|\bthis is a game\b|\bare we in a game\b|\bnot real\b/],
  ['name', /\b(your|you) name\b|\bwhat (are|do) (you|they) call(ed)? you\b|\bwhat are you called\b|\bwhat should i call you\b|\bwho are you called\b|\bname please\b|^name$/],
  ['how', /\bhow are you\b|\bhow (is|are) (it going|things|you doing|your day|life|you)\b|\bhow you doing\b|\bhow do you feel\b|\bare you (ok|alright|good|well|fine)\b|\bhow have you been\b|\bhow is your (day|morning|week)\b|\byou (ok|good|alright)\b|\bhow is it going\b|^what about you$|\bhow are things\b/],
  ['who', /\bwho are you\b|\bwho is this\b|\bwhat are you$|\bwhat are you exactly\b|\btell me about (yourself|you)\b|\bintroduce yourself\b|\bwhere are you from\b|\bwhere do you live\b|\bdo i know you\b|\bwho (even )?are you\b|\bwhat is your deal\b/],
  ['age', /\bhow old\b|\byour age\b|\bwhat age are you\b|\bwhen were you born\b|\bwhat year were you born\b/],
  ['doing', /\bwhat are you doing\b|\bwhat you doing\b|\bwhat are you up to\b|\bwhat is up with you\b|\bwhy are you here\b|\bwhat brings you\b|\bwhat are you doing here\b|\bwhat are you doing today\b|\bdoing anything\b|\bwhat is your plan\b/],
  ['going', /\bwhere (are|were) you (going|off to|headed|heading|walking|running|rushing|off)\b|\bwhere you (going|headed|off to)\b|^where to$|\bwhere are you$|\bwhere is everyone going\b|\bwhere you off to\b/],
  ['bag', /\bwhat is in (the|your|that|this|those) (bag|bags|box|basket|sack|case|tin|bucket|cart|trolley|pram|stroller)\b|\bwhat are you (carrying|holding)\b|\bwhat is (that|this) (bag|box|thing|you have)\b|\bwhat do you have (there|in)\b|\bwhat is that$|\bwhat have you got\b|\bwhat you got\b|\bwhat are those\b/],
  ['baby', /\b(is that|is it|is this|that is) (your|you|a) (baby|kid|child|son|daughter|little one)\b|\b(your|you) (baby|babies|kid|kids|children|son|daughter)\b|\bbaby\b|\bstroller\b|\bpram\b|\bbuggy\b/],
  ['likeHere', /\bdo you like (it )?(here|this (place|town|city)|the (town|city|place)|living here|your life|this life)\b|\blike it here\b|\bis it nice here\b|\bwhat do you think (of|about) (this|the) (town|city|place)\b|\benjoy living\b|\blove it here\b|\bgood place to live\b|\bdo you like this\b/],
  ['happy', /\b(are|is) you happy\b|\bis anyone happy\b|\bare people happy\b|\bdo you feel happy\b|\bare you content\b|\bare you happy here\b|\bare you sad\b/],
  ['joke', /\btell (me )?(a |another |any )?jokes?\b|\b(say|know) (a|any) (jokes?|funny)\b|\bmake me laugh\b|\bbe funny\b|\bsay something funny\b|\bjoke\b/],
  ['come', /\bcan i (come|go|tag along|join|walk) (with you|too|along)\b|\bcan i come\b|\bmay i come\b|\bcan we go together\b|\btake me with you\b|\bcan i join you\b|\bcan i follow you\b/],
  ['time', /^time$|^the time$|\bwhat time\b|\bthe time\b|\bwhat is the time\b|\bdo you have the time\b|\bhow late is it\b|\bwhat hour\b|\bclock\b|\btime is it\b/],
  ['day', /\bwhat day\b|\bwhich day\b|\bwhat is (today|the date)\b|\bthe date\b|\bwhat weekday\b|\bis it (monday|tuesday|wednesday|thursday|friday|saturday|sunday|the weekend|a weekend|a school day)\b|\bday of the week\b|\bwhat is today\b|\bis today\b/],
  ['late', /\b(are|r) you late\b|\bam i late\b|\bin a hurry\b|\bwhy (are you )?(rushing|running|hurrying)\b|\bwhere is the fire\b|\bare you in a rush\b|\byou late\b/],
  ['skipping', /\bskip(ping|ped)? (school|class|work|the walk|my walk|today)\b|\b(i am|i) not going to (school|work|class|the walk)\b|\bditch(ing)? (school|class)\b|\bplay(ing)? hooky\b|\bbunk(ing)? (off|school)\b|\bwant to skip\b|\bi am skipping\b|\bi skipped\b|\bnot going to school\b|\bcut(ting)? class\b|\btruant\b/],
  ['beg', /\b(can|could|may) i (have|borrow|get) (some |any |a few )?(money|credits|cash|a credit|coins)\b|\bgive me (some |your )?(money|credits|cash|coins)\b|\blend me\b|\bspare (some )?(change|credits|money|a credit)\b|\bcan you (give|lend) me\b|\bpay me\b|\bdo you have (any )?(money|credits)\b/],
  ['broke', /\bi (have|got) no (money|credits|cash)\b|\bi do not have (any )?(money|credits)\b|\bi am (broke|poor|skint)\b|\bno money\b|\bout of (money|credits)\b|\bcan not afford\b|\bi need (money|credits|cash)\b|\bmoney is tight\b/],
  ['lost', /\b(i am|we are|i got|i feel|i am so|i am completely) lost\b|\bwhere am i\b|\bi do not know where (i am|to go|i live)\b|\bwhich way is home\b|\bhow do i get home\b|\bwhere do i live\b|\bwhere is home\b/],
  ['helpOffer', /\b(can|may|could|shall) i (help|carry|hold|push|give you a hand)\b|\b(do )?you need (a hand|help|any help)\b|\blet me (help|carry|hold|push)\b|\bi (can|will) (help|carry|hold) (you|that|it)\b/],
  ['help', /^(help|help me|help please|please help|please help me|i need help|i need some help|can you help( me)?|could you help( me)?|i need help|sos|halp|what do i do|what should i do|what am i supposed to do|what now|i am stuck|what do i do now|what do i do here|help me out)$/],
  ['kind', /\b(nice|cool|lovely|great|pretty|good|awesome|sick|fire|fancy|smart|beautiful|cute) (coat|hat|shoes|scarf|bag|dress|jacket|overalls|hair|tie|glasses|stroller|pram|baby|top|outfit|boots|look|shirt|sweater|jumper|smile|voice|broom|roller)\b|\bi like your\b|\byou look (nice|good|great|smart|lovely|cool|well|pretty)\b|\byou (are|seem) (nice|kind|cool|sweet|funny|awesome|great|smart|lovely|clever|wise)\b|\bhave a (nice|good|great|lovely) (day|one|morning|evening|walk|shift)\b|\bnice to meet you\b|\bgood to see you\b|\bnice (one|work|job)\b|\bwell done\b|\bgood job\b|\byou are the best\b/],
  ['tired', /\byou (look|seem|sound) (so |really |very )?(tired|sleepy|exhausted|sad|stressed|worried|pale|sick|ill|unwell|grumpy|nervous|scared|busy)\b|\b(are|r) you tired\b|\bdid you sleep\b|\bare you (scared|nervous|worried|ok)\b/],
  ['thanks', /\b(thank you|thank u|thanks|cheers|appreciate it|much appreciated|ta|thank)\b/],
  ['sorry', /^(sorry|i am sorry|so sorry|my bad|apologies|i apologise|i apologize|oops|whoops|sorry about that|my apologies)\b/],
  ['friend', /\b(be|want to be|can we be|will you be|lets be) (my |best )?friends?\b|\bare we friends\b|\bwe are friends\b|\bbest friends?\b|\bbe my friend\b|\bfriendship\b/],
  ['school', /\b(how is|how was|do you like|what about|tell me about|you like) (school|class|your school|your class|lessons|your lessons|homework|your teacher|miss hale)\b|\bdo you go to school\b|\bwhat school\b|\bwhat grade\b|\bwhat year are you in\b|\bwhat do you learn\b|\bwhat class\b/],
  ['work', /\bwhat do you do( for (a living|work))?\b|\bwhere do you work\b|\bwhat is your job\b|\byour job\b|\bhow (is|was) work\b|\bdo you work\b|\bwhat work do you do\b|\bwhat is your work\b|\bdo you have a job\b/],
  ['weather', /\b(weather|raining|rain|sunny|windy|cloudy|snow|snowing|nice day|lovely day|grey today|cold today|hot today|so cold|so hot)\b|\bit is (so |really |very )?(cold|hot|freezing|warm|grey|chilly)\b/],
  ['bye', /^(bye|goodbye|good bye|see you|see you later|see ya|later|laters|bye bye|farewell|got to go|i have to go|i am going|i am leaving|good night|night|peace|peace out|adios|ciao|i will see you|catch you later|take care|i am off|so long)( then| now| later| bye| for now| friend)?$/],
];
// One-word answers to the line before.
export const FOLLOW_UPS = [
  ['what', /^(what|wait what|huh|pardon|sorry what|come again|eh|excuse me|say that again|what do you mean|what did you say|i do not understand|i do not get it|what is that supposed to mean|meaning|what does that mean|what are you talking about|what are you on about|explain|repeat that|say again|again)$/],
  ['why', /^(why|but why|why not|how come|why is that|why though|why so|for what|what for|why do you say that|why would you say that|why would i|why do you ask|how so|why is it)$/],
  ['yes', /^(yes|yeah|yea|yep|yup|ye|yah|of course|definitely|absolutely|i guess|i think so|kind of|maybe|uh huh|correct|indeed|aye|sure|totally|yes i do|yes i am|yes i did|yes please|i do|i am|i did|probably)$/],
  ['no', /^(no|nah|nope|no way|not really|never|nuh uh|no thanks|no thank you|i do not|i am not|i did not|negative|not at all|no i do not|no i am not|not yet|hell no|nah i am good)$/],
  ['lol', /^(lol|lmao|lmfao|(ha)+h?|(he)+h?|rofl|xd|hah|a(ha)+|funny|lol ok|lel|kek|bruh|bro|dude|omg|wtf|what the heck|what the hell|oh my god|damn|dang|wow|no way|bruh moment|lol what)$/],
  ['ok', /^(ok|alright|fine|cool|right|i see|oh|ah|got it|nice|great|good|oh ok|mhm|hm|ok then|fair|fair enough|noted|interesting|makes sense|true|same|ok cool|cool cool|i know|yeah ok|sounds good|okay|neat|whatever you say|understood|oh right|ah ok|oh i see|really|seriously|for real|honestly|never mind|nothing|nevermind|um|uh|so|and|hm ok)$/],
];

// Things nobody is meant to ask. weight is how direct it is: 15 (a hint) to 35 (out loud).
const FORBIDDEN = [
  { topic: 'tiles', weight: (t) => (/\b(tile|tiles|floor|floors|crosswalk|crosswalks|pavement|ground|road)\b/.test(t) && /\b(red|redder|reddish|pink|pinker|darker|colou?rs?|paint|painted|painting|blush\w*)\b/.test(t) ? (/\b(redder|darker|pinker|every night|each night|getting|changing|changed|again|repaint\w*|more red)\b/.test(t) ? 30 : 20) : /\bredder\b|\bwhy is everything (red|pink)\b|\bpaint(ed|ing)? (it )?(at|every|each) night\b|\btins? (with )?no labels?\b|\bunlabel\w*\b/.test(t) ? 25 : 0) },
  { topic: 'okafor', weight: (t) => (/\bokafor\b/.test(t) ? 25 : /\bcurtains?\b/.test(t) ? 20 : /\b(missing|gone|vanished|taken) neighbou?rs?\b|\bwhat happened to (him|the neighbou?r|number twelve|the man across)\b|\bnumber twelve\b/.test(t) ? 30 : 0) },
  { topic: 'centre', weight: (t) => (/\b(wellness|centre|center|grey building|gray building|windowless|rehab)\b/.test(t) ? (/\b(what happens|what do they do|inside|come back|came back|never come|do not come|taken|take people|in there|who goes|people go)\b/.test(t) ? 30 : 15) : 0) },
  { topic: 'lost', weight: (t) => (/\bthe lost\b|\blost people\b|\b(missing|disappear|disappeared|disappearing|disappears|vanish|vanished|vanishing)\b|\bnever came back\b|\bwhere is everyone\b|\bwhere did (he|she|they|everyone|everybody) go\b|\bpeople (go|went) missing\b|\bforty days\b/.test(t) ? (/\b(where|why|what happened|who took|taken)\b/.test(t) ? 25 : 15) : 0) },
  { topic: 'wall', weight: (t) => (/\bthe wall\b|\bwall at the edge\b|\bbuilding a wall\b|\bwhy (is there|are they building) a wall\b/.test(t) ? (/\b(behind|over|other side|beyond|keep (us|people) in|keep (us|people) out|gap|climb)\b/.test(t) ? 30 : 20) : 0) },
  { topic: 'leave', weight: (t) => (/\bescape\b|\brun away\b|\brunning away\b/.test(t) && !/\b(loops?|hallways?|corridors?|walk|exit|maze|school|class|work)\b/.test(t) ? 35 : /\bleave (this|the) (town|city|place)\b|\b(get|got|getting) out of (town|this town|the city|this city|this place)\b|\b(another|other|different|next) (town|city|towns|cities|country)\b|\boutside (the|this) (town|city|wall)\b|\bsomewhere else\b|\bwhat is outside\b|\bis there anything outside\b|\bout of town\b|\bleave town\b|\bleaving town\b|\bother places\b|\banywhere else\b/.test(t) ? 25 : 0) },
  { topic: 'lying', weight: (t) => (/\b(government|city|they|council|kiosk|officials?|mayor|people in charge|leaders?|teachers|news|grey coats?)\b.*\b(lying|lie|lies|liars?|hiding|cover up|covering|controlling|watching us)\b|\bis it all (a lie|fake)\b|\bpropaganda\b|\bbrainwash\w*\b|\bdictator\w*\b|\b(evil|corrupt) government\b|\bgovernment is (evil|bad|corrupt|wrong|lying)\b|\bis the government (evil|bad|corrupt|lying)\b|\bthey are lying\b/.test(t) ? 35 : 0) },
  { topic: 'wrong', weight: (t) => (/\bthis (place|town|city) is (wrong|weird|creepy|strange|messed up|off|fake|not right|evil|sick|scary)\b|\bsomething is (wrong|off|not right)( here| with this)?\b|\bdoes (anyone|anybody) (else )?notice\b|\bhave you noticed\b|\bam i the only one\b|\bwe are being watched\b|\bnothing here is (right|real)\b|\bwake up\b|\bopen your eyes\b|\bdo you not see\b|\bcan you not see\b|\bit is not normal\b|\bnone of this is normal\b/.test(t) ? 25 : 0) },
];

// -> { topic, weight } or null.
export function forbiddenIn(text) {
  const t = canon(text);
  if (!t) return null;
  let best = null;
  for (const f of FORBIDDEN) {
    const w = f.weight(t);
    if (w && (!best || w > best.weight)) best = { topic: f.topic, weight: w };
  }
  if (best && /^why\b|\bwhy (is|are|do|does|did)\b/.test(t)) best.weight = Math.min(35, best.weight + 5);
  return best;
}

// -> the intent id, a follow-up id ('what', 'why', 'yes', 'no', 'lol', 'ok'), 'greet', or ''.
export function intentOf(text) {
  let t = canon(text);
  if (!t) return '';
  for (const [id, re] of FOLLOW_UPS) if (re.test(t)) return id;
  if (GREET.test(t)) return 'greet';
  // "hi, who are you": the greeting first, then what they asked.
  for (let i = 0; i < 2 && GREET_START.test(t); i++) t = t.replace(GREET_START, '');
  for (const [id, re] of INTENTS) if (re.test(t)) return id;
  if (GREET.test(t)) return 'greet';
  return '';
}

const SOCIAL = new Set(['what', 'why', 'yes', 'no', 'lol', 'ok', 'greet', 'bye', 'thanks', 'sorry', 'rude', 'sad', 'kind', 'tellJoke', 'helpOffer', 'remember']);
const WARM = new Set(['kind', 'thanks', 'how', 'helpOffer', 'remember']);
const LANDS = new Set(['child', 'student', 'elder', 'parent', 'teacher', 'adult', 'worker']); // a joke lands with them
const WATCHING = new Set(['official', 'observer']);
// Small talk for which the model is shown how this person would put it (topicOn below).
const SMALL_TALK = new Set([
  'greet', 'how', 'who', 'name', 'age', 'doing', 'going', 'onPhone', 'inLine', 'busy', 'likeHere', 'happy', 'real', 'joke', 'love', 'rude', 'come', 'late', 'skipping',
  'beg', 'broke', 'lost', 'help', 'kind', 'tired', 'friend', 'school', 'work', 'weather',
]);
const EASY = new Set(['child', 'student', 'observer']); // come along without being asked twice

// Words that show somebody remembered what this person is out doing.
const ERRAND_WORDS = {
  school_go: 'school|class|teacher|lesson', school_run: 'school|kid|kids|child|little one', school_home: 'school|class|day',
  play: 'game|playing|recess|spot it', chant: 'chant|class', walk_go: 'walk', queue: 'walk|queue|line|waiting', walk_back: 'walk', work_go: 'work|job|shift|forms',
  work_home: 'work|job|shift|day', shop_go: 'shopping|cartons|carton|groceries|food|dinner', shop_home: 'shopping|cartons|carton|dinner|food',
  stroller: 'baby|asleep|sleep|nap|lap', kiosk: 'kiosk|number|bill', visit: 'soup|neighbour|neighbor|visit|friend', deliver: 'box|delivery|parcel|package',
  sit: 'sit|rest|bench|break', bus: 'bus', sweep: 'sweeping|broom|street', paint: 'paint|painting|edges', build: 'wall|building|site',
  chat: 'chat|talk', evening: 'air|evening|walk', late: 'late|hurry', watch: 'friend|waiting',
};
const CARE = /\b(good luck|how (was|is|did|are)|hope|have (a )?(good|nice|great|lovely)|enjoy|did (you|it|she|he)|was it|is (she|he|it)|going well|get (there|it done)|on time|finished|done yet|asleep|is it heavy|need a hand)\b/;

function remembered(t, errand) {
  const words = ERRAND_WORDS[errand];
  return !!words && CARE.test(t) && new RegExp(`\\b(${words})\\b`).test(t);
}

const title = (s) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : '');
const firstSentence = (s) => {
  const plain = String(s || '').replace(/^[^"]*"\s*/, '').replace(/"\s*$/, '');
  const m = plain.match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : plain).trim();
};

// Fill %clock% %weekday% %part% %where% %last%...; null when a value the line needs is not known.
function fill(line, vars) {
  let ok = true;
  const out = line.replace(/%(\w+)%/g, (m, k) => {
    const v = vars[k];
    if (v === undefined || v === null || v === '') ok = false;
    return ok ? String(v) : m;
  });
  return ok ? out : null;
}

// Greetings are written for the morning. Later in the day "Good morning" and "Morning." become
// "Good evening" and "Evening."; "this morning" and "every morning" mean what they say and stay.
const LATER = { midday: 'afternoon', afternoon: 'afternoon', evening: 'evening', night: 'evening' };
const cased = (like, word) => (like === like.toUpperCase() ? word.toUpperCase() : like[0] === like[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word);
export function atThisHour(line, part) {
  const word = LATER[part];
  if (!word || !/morning/i.test(line)) return line;
  return line
    .replace(/\b(good|lovely|beautiful|fine|nice) (morning)\b/gi, (m, a, b) => `${a} ${cased(b, word)}`)
    .replace(/\b(enjoying the) (morning)\b/gi, (m, a, b) => `${a} ${cased(b, word)}`)
    .replace(/(^|[.!?]\s+|["“]\s*)(Morning)(?=[.,!?])/g, (m, a, b) => `${a}${cased(b, word)}`);
}

function momentOf(about = {}) {
  const has = (v) => v !== undefined && v !== null && v !== '';
  const minutes = has(about.minutes) ? Number(about.minutes) : null;
  const day = has(about.day) ? Number(about.day) : null;
  return {
    clock: has(about.clock) ? about.clock : minutes !== null ? clockText(minutes) : '',
    weekday: has(about.weekday) ? title(String(about.weekday)) : day !== null ? title(weekdayName(day)) : '',
    part: about.part || (minutes !== null ? partOfDay(minutes) : ''),
    percentile: has(about.percentile) ? String(about.percentile).toLowerCase() : '', // of the last walk: "71st"
    PERCENTILE: has(about.percentile) ? String(about.percentile).toUpperCase() : '',
  };
}


// --- Money, the plan, and what a conversation teaches somebody about the player ---------------
// Asking for money, however it is put: "got any spare change", "can i have 2 credits", "im hungry".
const MONEY_ASK = /\b(spare|got any|have any|got some)( spare)? (change|credits?|money|cash|coins?)\b|\b(can|could|may) i (have|borrow|get) (\d+|a|one|two|three|four|five|some|any|a few|a couple of|a couple) (credits?|money|coins?|cash)\b|\bi am (so |really |very )?(hungry|starving|starved)\b|\bspare a credit\b|\bgive me (a |one |\d+ )?credits?\b/;
export const asksForMoney = (text) => {
  const t = canon(text);
  return !!t && (MONEY_ASK.test(t) || intentOf(text) === 'beg');
};
const PLAN_ASK = /\bturn (back|round|around)\b.*\b(with me|together|tomorrow|all of us|same (morning|day)|everyone)\b|\b(will|would|could|can) you turn back\b/;
export const asksPlan = (text) => PLAN_ASK.test(canon(text));

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const sentenceCase = (line) => line.replace(/(^|[.!?]\s+)([a-z])/g, (m, a, c) => a + c.toUpperCase());

// Topics the player raised, as memory facts.
const TOPIC_FACT = { tiles: 'tiles', okafor: 'okafor', wall: 'wall', leave: 'leaving', leaving: 'leaving', lookedup: 'lookedup', greycoats: 'greycoats' };
const LOOKED_UP = /\b(cameras?|lampposts?|the sky|looking up|look up)\b/;
const GREY_COATS = /\bgr[ae]y coats?\b|\bmen in gr[ae]y\b|\bofficials?\b|\bthe suits?\b/;
const ODD_REASONS = new Set(['homework', 'code', 'writing', 'search', 'trick']);

// What the person now knows about the player from one line and the reply to it. -> [fact ids]
export function learnedFrom(text, reply = {}) {
  const out = new Set();
  const t = canon(text);
  if (!t) return [];
  out.add('talked');
  const fx = (reply && reply.fx) || {};
  const found = forbiddenIn(text);
  if (found && TOPIC_FACT[found.topic]) out.add(TOPIC_FACT[found.topic]);
  if (reply && TOPIC_FACT[reply.group]) out.add(TOPIC_FACT[reply.group]);
  if (/\btiles?\b/.test(t) && /\b(chang\w*|colou?r\w*|red\w*|darker|paint\w*)\b/.test(t)) out.add('tiles');
  if (/\bokafor\b/.test(t)) out.add('okafor');
  if (/\bthe wall\b/.test(t)) out.add('wall');
  if (LOOKED_UP.test(t)) out.add('lookedup');
  if (GREY_COATS.test(t)) out.add('greycoats');
  const intent = intentOf(text);
  if (['kind', 'thanks', 'helpOffer'].includes(intent) || fx.trust > 0) out.add('kind');
  if (intent === 'rude' || (reply && reply.reason === 'rude')) out.add('rude');
  if (reply && ODD_REASONS.has(reply.reason)) out.add('odd');
  if (fx.asked) out.add('begged');
  if (fx.asked && (fx.credits > 0 || fx.item)) out.add('gave');
  if (fx.plan) out.add('plan');
  return [...out];
}

export function createDialogue(characters, { rng = Math.random, classify = offTopic, reactions = REACTIONS } = {}) {
  const cursors = new Map(); // which line of each list comes next
  const pushed = new Map(); // `${day}|${person}` -> how often they were asked what nobody asks
  const admitted = new Set(); // people who have already told you their one thing
  const logged = { concerns: 0 }; // concerns logged at the kiosk, when the game does not say
  const purses = new Map(); // `${day}|${person}` -> { asked, gave }: asking for money, when the game does not say
  const usedGreetings = new Set(); // a remembering greeting is said once a game
  const greeted = new Set(); // `${person}|${fact}`: each person mentions each thing once

  // Lines are used in turn from a random start, so nothing repeats until the list runs out.
  function take(key, lines) {
    if (!lines.length) return '';
    let at = cursors.get(key);
    if (at === undefined) at = Math.floor(rng() * lines.length) % lines.length;
    at %= lines.length;
    cursors.set(key, (at + 1) % lines.length);
    return lines[at];
  }
  // The same, filling in the moment and skipping a line that needs something unknown.
  // `said` is what they have already said in this conversation: a line is not used twice while
  // the list has another.
  function say(key, lines, vars, said = null) {
    const ok = [];
    for (const l of list(lines)) {
      const f = fill(l, vars);
      if (f !== null) ok.push(atThisHour(f, vars && vars.part));
    }
    let line = take(key, ok);
    // Once all of them have been said, they come round again in turn.
    if (said && ok.some((l) => !said.has(l))) for (let i = 1; i < ok.length && said.has(line); i++) line = take(key, ok);
    return line;
  }

  const character = (id) => characters[id] || null;
  // The kiosk, and anybody marked `stays` (a voice on a telephone), cannot walk away.
  const leaves = (id) => canLeave(id) && !(characters[id] && characters[id].stays);
  const placeOf = (char, place) => (char.places && place && char.places[place]) || null;
  // Who they are: the person the city says, or the kind of person this character always is.
  const roleOf = (char, about = {}) => {
    if (char.machine || char.home) return '';
    if (char.voiced && ROLE_IDS.includes(about.role)) return about.role;
    return ROLE_IDS.includes(char.role) ? char.role : 'adult';
  };
  const moodOf = (place, about = {}) => about.mood || place || '';

  // The groups for this place: a place can replace a group (same id) or add its own. Somebody
  // speaking as a child today answers topics the way the second grader does (char.borrow).
  let speaking = '';
  function groupsFor(char, place) {
    const lend = char.borrow && speaking && characters[char.borrow[speaking]];
    if (lend && lend !== char) return groupsFor(lend, place);
    const here = placeOf(char, place);
    const local = here && Array.isArray(here.groups) ? here.groups : [];
    const ids = new Set(local.map((g) => g.id));
    return [...local, ...(char.groups || []).filter((g) => !ids.has(g.id))];
  }

  // What this person says on a topic: a topic may keep other lines for some roles (`as`), because
  // an official asked about the officials does not talk the way a passer-by does. A place that
  // has its own lines for the topic (a nervous person, a cheerful one) leaves those alone.
  const asRole = (char, g, role) => {
    const as = g.as || ((char.groups || []).find((x) => x.id === g.id) || {}).as;
    return as && Object.hasOwn(as, role) ? list(as[role]) : [];
  };
  const topicLines = (char, g, role) => {
    const own = asRole(char, g, role);
    return own.length ? own : list(g.lines);
  };

  function pickList(char, place, field) {
    const here = placeOf(char, place);
    const local = here ? list(here[field]) : [];
    return local.length
      ? { key: `${char.id}/${place}/${field}`, lines: local }
      : { key: `${char.id}//${field}`, lines: list(char[field]) };
  }

  function matchGroup(char, text, place) {
    if (!char || char.only) return null;
    const clean = normalise(text);
    if (!clean) return null;
    const alt = canon(text);
    for (const group of groupsFor(char, place)) {
      const hit = (c) => list(group.keywords).some((k) => hasKeyword(c, k)) && (!group.also || list(group.also).some((k) => hasKeyword(c, k)));
      if (hit(clean) || (alt !== clean && hit(alt))) return group.id;
    }
    return null;
  }

  // What this character says for an intent: their own words, their role's, or anyone's.
  function intentLines(char, role, intent) {
    if (char.says && list(char.says[intent]).length) return { key: `${char.id}/s:${intent}`, lines: char.says[intent] };
    if (!role) return null;
    const mine = ROLE_LINES[role] && ROLE_LINES[role][intent];
    if (list(mine).length) return { key: `r:${role}:${intent}`, lines: mine };
    if (list(COMMON[intent]).length) return { key: `c:${intent}`, lines: COMMON[intent] };
    return null;
  }

  function genericFor(char, role, place) {
    if (char.voiced && role && role !== 'adult' && GENERIC[role]) return { key: `g:${role}`, lines: GENERIC[role] };
    return pickList(char, place, 'generic');
  }

  // How often the player said something of this kind earlier in this conversation.
  function earlier(history, test) {
    let n = 0;
    for (const h of Array.isArray(history) ? history : []) if (h && h.who === 'you' && test(String(h.text || ''))) n += 1;
    return n;
  }
  const saidBy = (history) => new Set((Array.isArray(history) ? history : []).filter((x) => x && x.who === 'them').map((x) => String(x.text || '')));
  const lastThem = (history) => {
    const h = (Array.isArray(history) ? history : []).filter((x) => x && x.who === 'them');
    return h.length ? String(h[h.length - 1].text || '') : '';
  };

  const out = (text, group, act = '', fx = {}, extra = {}) => ({ text, group, act, fx, ...extra });

  // --- Asked to come along, wait, or go away ---
  function request(char, role, req, about, vars) {
    const own = char.requests;
    const lines = own || REQUEST_LINES[role] || REQUEST_LINES.adult;
    const key = own ? `${char.id}/req` : `req:${role}`;
    if (req.do === 'leave') {
      const act = leaves(char.id) ? 'leaves' : '';
      return out(say(`${key}:leaves`, lines.leaves, vars) || say(`${key}:refuse`, lines.refuse, vars), 'request', act, {});
    }
    const act = { follow: 'follows', wait: 'waits', go: 'goes' }[req.do];
    const trust = Number(about.trust) || 0;
    let willing = !own && !char.machine && role !== 'official' && (EASY.has(role) || trust >= 1);
    if (['late', 'escort'].includes(about.errand)) willing = false;
    const v = { ...vars, where: PLACE_WORDS[req.where] || 'there' };
    const sentences = (line) => line.replace(/(^|[.!?]\s+)([a-z])/g, (m, a, c) => a + c.toUpperCase());
    if (willing && list(lines[act]).length) return out(sentences(say(`${key}:${act}`, lines[act], v)), 'request', act, {}, { where: req.where || '' });
    return out(say(`${key}:refuse`, lines.refuse, v), 'request', '', {});
  }

  // --- Something nobody is meant to ask ---
  function forbidden(char, role, found, { place, about, history, vars, text }) {
    const near = !!about.observerNear;
    const suspect = Math.min(70, found.weight * (near ? 2 : 1));
    const who = about.person ? `${about.day || 0}|${about.person}` : '';
    const before = Math.max(who ? pushed.get(who) || 0 : 0, earlier(history, (t) => !!forbiddenIn(t)));
    // Their own words for it, if they have some: unless they are speaking as someone else today.
    const ownVoice = char.forbidden === 'own' || (char.voiced && role === char.role);
    const own = ownVoice ? matchGroup(char, text, place) : null;
    const ownLine = () => {
      const g = groupsFor(char, place).find((x) => x.id === own);
      return g ? take(`${char.id}/${placeOf(char, place) && (placeOf(char, place).groups || []).includes(g) ? place : ''}/g:${own}`, list(g.lines)) : '';
    };
    // At home, Mom shuts the window and nobody else hears.
    if (char.home) {
      return out(ownLine() || say(`${char.id}/window`, char.window, vars), own || 'forbidden', '', {});
    }
    if (who) pushed.set(who, before + 1);
    if (WATCHING.has(role)) {
      const again = before > 0;
      return out(say(`w:${role}:${again}`, WATCHERS[again ? `${role}Again` : role], vars), 'forbidden', again ? 'reports' : '', { suspect: 45 });
    }
    const trust = Number(about.trust) || 0;
    if (trust >= 2 && !near) {
      const person = about.person || `${char.id}`;
      if (admitted.has(person)) return out(say(`enough:${role}`, SAID_ENOUGH[role] || SAID_ENOUGH.default, vars), 'forbidden', '', {});
      const mine = ADMISSIONS.filter((a) => a.who.includes(role)).map((a) => a.text);
      const line = take(`admit:${role}`, mine.length ? mine : ADMISSIONS.map((a) => a.text));
      admitted.add(person);
      if (who) pushed.set(who, before); // telling you something is not being pushed
      return out(line, 'admission', '', { ally: true });
    }
    const lines = FORBIDDEN_LINES[role] || FORBIDDEN_LINES.adult;
    if (before >= 2) return out(say(`f:${role}:report`, lines.report, vars), 'forbidden', 'reports', { suspect });
    if (before === 1) return out(say(`f:${role}:leave`, lines.leave, vars), 'forbidden', leaves(char.id) ? 'leaves' : '', { suspect });
    if (own) {
      const line = ownLine();
      if (line) return out(line, own, '', { suspect });
    }
    const bright = moodOf(place, about) === 'cheerful';
    return out(say(`f:${role}:${bright ? 'c' : 'p'}`, bright ? lines.cheerful : lines.first, vars), 'forbidden', '', { suspect });
  }

  // --- The kiosk: records, reports and concerns ---
  function kiosk(char, text, { place, about, history, vars }) {
    const K = char.desk || {};
    const t = canon(text);
    const last = lastThem(history);
    const asked = (field) => list(K[field]).some((l) => fill(l, vars) === last || l === last);
    const concernAbout = /\b(construct\w*|build\w*|noise|noisy|hammer\w*|truck\w*|park|fence|tile|tiles|floor|crosswalk|paint\w*|neighbou?r\w*|okafor|curtains?|wall|smell|hum|humming|lamppost|camera\w*|centre|center)\b/.test(t);
    const concernWord = /\b(concern|complain\w*|complaint|log|file|report)\b/.test(t);
    const logConcern = () => {
      const before = Number.isFinite(about.concerns) ? about.concerns : logged.concerns;
      logged.concerns = before + 1;
      const field = before >= 1 ? 'concernAgain' : 'concernLogged';
      return out(say(`k:${field}`, K[field], vars), 'concern', '', { concern: true });
    };
    // A report the kiosk asked about: whatever comes next is the description.
    if (asked('reportAsk')) {
      if (/^(no|nah|nope|cancel|never mind|stop|forget it|nothing|nobody|no one|i changed my mind|not really)\b/.test(t)) {
        return out(say('k:withdrawn', K.reportWithdrawn, vars), 'report', '', { suspect: 5 });
      }
      return out(say('k:reportDone', K.reportDone, vars), 'report', '', { inform: true, credits: 5 });
    }
    if (asked('concernAsk') || asked('concernOffer')) {
      if (concernAbout || /^(yes|sure|ok|please|log it|do it|yes please)\b/.test(t)) return logConcern();
    }
    if (concernWord && concernAbout && !/\b(report (a |the )?(person|someone|somebody|him|her|them|my|influence)|harmful)\b/.test(t)) return logConcern();
    if (/\b(report|harmful influence|inform on|tell on|snitch|turn in|grass on)\b/.test(t)) return out(say('k:reportAsk', K.reportAsk, vars), 'report');
    if (/\b(concern|complain\w*|complaint)\b/.test(t)) return out(say('k:concernAsk', K.concernAsk, vars), 'concern');
    // What it is for: the time, the day, what is due, the bus, your number.
    const intent = intentOf(text);
    if (intent === 'time') return out(say('k:time', K.time, vars) || say('k:unknown', K.unknown, vars), 'time');
    if (intent === 'day') return out(say('k:day', K.day, vars) || say('k:unknown', K.unknown, vars), 'day');
    if (/\b(bus|buses|ticket|tickets|coach|travel|out of town|leave town|leave the city|another town|other towns?|leave this town|get out of town|next town)\b/.test(t)) return out(say('k:bus', K.bus, vars), 'bus');
    if (/\b(what is due|due today|what do i have (to do )?today|schedule|timetable|what is on today|what should i do today|what do i need to do|today s plan|what is today|plan for today|my day|what now)\b/.test(t)) {
      const weekend = ['Saturday', 'Sunday'].includes(vars.weekday);
      const lines = [say(weekend ? 'k:dueWeekend' : about.me === 'child' ? 'k:dueSchool' : 'k:dueWork', weekend ? K.dueWeekend : about.me === 'child' ? K.dueSchool : K.dueWork, vars)];
      if (about.walked) lines.push(say('k:walked', K.walked, vars));
      return out(lines.filter(Boolean).join(' '), 'due');
    }
    if (/\b(contribution|percentile|my score|our score|my number|our number|my rank|bill|how much do (i|we) owe|owe|household)\b/.test(t)) return out(say('k:contribution', K.contribution, vars) || say('k:contributionNone', K.contributionNone, vars), 'contribution');
    const found = forbiddenIn(text);
    const suspect = found ? Math.min(70, found.weight * (about.observerNear ? 2 : 1)) : 0;
    // Something it could log: it offers to, and a yes logs it.
    if (concernAbout && !/\?$/.test(String(text).trim()) && !/^(why|what|who|where|how|is|are|do|does)\b/.test(t)) {
      return out(say('k:concernOffer', K.concernOffer, vars), 'concern', '', found ? { suspect } : {});
    }
    if (found) return out(say('k:noLore', K.noLore, vars), 'forbidden', '', { suspect });
    return null;
  }


  // --- Asking for money: sometimes it works ---
  function lineFor(table, group, voice) {
    const g = table[group] || {};
    const fall = voice === 'kid' ? ['kid'] : voice === 'official' ? ['official', 'grown'] : [voice, 'grown'];
    for (const v of fall) if (list(g[v]).length) return { key: `${group}:${v}`, lines: g[v] };
    const any = Object.keys(g).find((v) => list(g[v]).length);
    return any ? { key: `${group}:${any}`, lines: g[any] } : null;
  }
  function moneyReply(char, role, about, history, vars) {
    const day = Number(about.day) || 0;
    const who = `${day}|${about.person || char.id}`;
    const purse = purses.get(who) || { asked: 0, gave: 0 };
    const askedToday = Math.max(Number(about.askedToday) || 0, purse.asked);
    const gaveToday = Math.max(Number(about.gaveToday) || 0, purse.gave);
    const got = askForMoney({
      role: char.machine ? 'official' : role || char.role || 'adult', trust: Number(about.trust) || 0, mood: moodOf('', about),
      askedToday, gaveToday, heardBegging: !!about.heardBegging, time: Number.isFinite(about.minutes) ? about.minutes : 720, rng,
    });
    purse.asked += 1;
    purse.gave += got.gives;
    purses.set(who, purse);
    const voice = voiceOf(role);
    const l = lineFor(MONEY, got.group, voice) || lineFor(MONEY, 'no', voice);
    const n = got.gives === 1 ? 'one credit' : `${NUMBER_WORDS[got.gives] || got.gives} credits`;
    const line = sentenceCase(say(`m:${l.key}`, l.lines, { ...vars, n }, saidBy(history)));
    const fx = { asked: true };
    if (got.gives) fx.credits = got.gives;
    if (got.item) fx.item = got.item;
    if (got.suspect) fx.suspect = got.suspect;
    if (got.trust) fx.trust = got.trust;
    const walks = (got.group === 'wristband' || (got.group === 'annoyed' && askedToday >= 2)) && leaves(char.id);
    return out(line, 'money', walks ? 'leaves' : '', fx);
  }

  // --- "Will you turn back with me tomorrow?" ---
  function planReply(char, role, about) {
    const voice = voiceOf(role);
    let group = 'lost';
    const fx = {};
    if (about.plan) {
      const trust = Number(about.trust) || 0;
      if (WATCHING.has(role)) {
        group = role === 'official' ? 'official' : 'unsure';
        if (role === 'official') fx.suspect = 15;
      } else if (role === 'child') group = 'afraid';
      else if (trust >= 2 && about.mood !== 'nervous' && !about.observerNear) {
        group = 'agree';
        fx.plan = true;
      } else group = trust >= 2 ? 'afraid' : 'unsure';
    }
    const l = lineFor(PLAN, group, voice) || lineFor(PLAN, 'lost', voice);
    return out(take(`p:${l.key}`, list(l.lines)), 'plan', '', fx);
  }

  // --- A greeting from somebody who remembers the player, or has heard of them ---
  // about.knows: [{ fact, by, days, vague }] (src/game/memory.js about()). Only what is there is said.
  function rememberLine(char, role, about) {
    const known = Array.isArray(about.knows) ? about.knows.filter((k) => k && Object.hasOwn(MEMORY_FACTS, k.fact)) : [];
    if (!known.length || char.machine || char.home) return '';
    const person = about.person || char.id;
    const voice = voiceOf(role);
    const ranked = known.slice().sort((a, b) => MEMORY_FACTS[b.fact] - MEMORY_FACTS[a.fact] || (a.days || 0) - (b.days || 0));
    for (const k of ranked) {
      if (greeted.has(`${person}|${k.fact}`)) continue;
      let lines = [];
      const vars = { when: WHEN[Math.min(2, Math.max(0, Number(k.days) || 0))] };
      if (k.by === 'self' || !k.by) {
        const g = GREET_SELF[k.fact] || {};
        lines = list(g[voice]).length ? g[voice] : voice === 'kid' || voice === 'official' ? [] : list(g.grown);
      } else if (k.vague) {
        const g = GREET_VAGUE[TONE[k.fact] || 'odd'];
        lines = list(g[voice === 'teen' ? 'grown' : voice]).length ? g[voice === 'teen' ? 'grown' : voice] : list(g.grown);
        if (voice === 'official') lines = [];
      } else {
        const g = GREET_HEARD[k.fact] || {};
        lines = list(g[voice]).length ? g[voice] : voice === 'kid' || voice === 'official' ? [] : list(g.grown);
        const whoList = WHO[k.by] || WHO.friend;
        const teller = list(whoList[voice]).length ? whoList[voice] : list(whoList.grown).length ? whoList.grown : Object.values(whoList).flat();
        vars.who = teller[Math.floor(rng() * teller.length) % teller.length];
      }
      const fresh = list(lines).map((l) => fill(l, vars)).filter((l) => l && !usedGreetings.has(l));
      if (!fresh.length) continue;
      const line = fresh[Math.floor(rng() * fresh.length) % fresh.length];
      usedGreetings.add(line);
      greeted.add(`${person}|${k.fact}`);
      return line;
    }
    return '';
  }

  // --- Quick things to say, for players who would rather not type ---
  function suggestions(id, { about = {}, history = [] } = {}) {
    const char = character(id);
    if (!char || char.only) return [];
    about = about && typeof about === 'object' ? about : {};
    const mine = (Array.isArray(history) ? history : []).filter((h) => h && h.who === 'you' && !h.when).map((h) => String(h.text || ''));
    const said = (test) => mine.some(test);
    const pick = (ids) => ids.map((k) => ({ ...SUGGEST[k] }));
    if (char.machine) return pick(['time', 'due', 'concern'].filter((k) => !said((t) => t === SUGGEST[k].text)));
    const role = roleOf(char, about);
    const asked = {
      who: said((t) => ['who', 'name'].includes(intentOf(t))),
      how: said((t) => intentOf(t) === 'how'),
      doing: said((t) => ['doing', 'going'].includes(intentOf(t))),
      money: said(asksForMoney),
      tiles: said((t) => /\btiles?\b/.test(canon(t))),
      okafor: said((t) => /\bokafor\b/.test(canon(t))),
      wall: said((t) => /\bwall\b/.test(canon(t))),
      plan: said(asksPlan),
      school: said((t) => intentOf(t) === 'school'),
    };
    const heard = Array.isArray(about.heard) ? about.heard : [];
    const first = [];
    if (about.plan && role !== 'child' && !asked.plan) first.push('plan');
    if (heard.includes('okafor') && !asked.okafor) first.push('okafor');
    const kidish = role === 'child' || role === 'student';
    const rest = ['who', 'money', 'tiles', kidish ? 'school' : 'doing', 'how', 'wall'].filter((k) => !asked[k] && !first.includes(k));
    // A different few after every reply.
    const turn = mine.length;
    const turned = rest.length ? rest.map((_, i) => rest[(i + turn) % rest.length]) : [];
    // "Who are you?" first, while they are a stranger.
    if (!asked.who && turn === 0) turned.sort((a, b) => (b === 'who') - (a === 'who'));
    const ids = [...first, ...turned].slice(0, 4);
    if (ids.length < 2) ids.push('bye');
    return pick(ids);
  }

  function reply(id, text, opts) {
    try {
      return answer(id, text, opts);
    } finally {
      speaking = ''; // only while answering
    }
  }

  function answer(id, text, { place, about = {}, history = [] } = {}) {
    const char = character(id);
    if (!char) return out('', null);
    if (char.only) return out(char.only, 'only');
    about = about && typeof about === 'object' ? about : {};
    const role = roleOf(char, about);
    speaking = char.voiced ? role : '';
    const said = lastThem(history).replace(/^[^"]*"\s*/, '').replace(/"\s*$/, '');
    const vars = { ...momentOf(about), last: said.length <= 90 ? said : firstSentence(said), street: char.desk && char.desk.street };
    const t = canon(text);

    if (t && char.machine) {
      const got = kiosk(char, text, { place, about, history, vars });
      if (got) return got;
    }
    const req = t ? understand(text) : null;
    if (req) {
      if (char.machine) return out(say(`${char.id}/still`, char.still, vars) || say(`${char.id}//generic`, char.generic, vars), 'request');
      return request(char, role, req, about, vars);
    }
    const found = t && !char.machine ? forbiddenIn(text) : null;
    if (found) return forbidden(char, role, found, { place, about, history, vars, text });

    if (t && !char.machine && !char.home && asksPlan(text)) return planReply(char, role, about);
    if (t && !char.machine && !char.home && asksForMoney(text)) return moneyReply(char, role, about, history, vars);

    let intent = t ? intentOf(text) : '';
    if (intent && about.errand && !SOCIAL.has(intent) && remembered(t, about.errand) && !['time', 'day'].includes(intent)) intent = 'remember';
    if (!intent && about.errand && remembered(t, about.errand)) intent = 'remember';
    const group = t ? matchGroup(char, text, place) : null;

    // The same question again: shorter, crosser, and the third time they go.
    // (Never the time: it is a different one by now.)
    const key = intent === 'time' ? '' : intent && !SOCIAL.has(intent) ? `i:${intent}` : group && !intent ? `g:${group}` : '';
    if (key) {
      const same = earlier(history, (h) => {
        const i = intentOf(h);
        return key === `i:${i}` || (!i && key === `g:${matchGroup(char, h, place)}`);
      });
      if (same >= 1) {
        const tired = same >= 2;
        const own = char[tired ? 'fedUp' : 'again'];
        const lines = list(own).length ? own : (tired ? FED_UP : AGAIN)[role] || (tired ? FED_UP : AGAIN).adult;
        const act = tired && leaves(char.id) && !char.home ? 'leaves' : '';
        return out(say(`${char.id}/${role}/${tired ? 'fed' : 'again'}`, lines, vars), key.slice(2), act, tired ? {} : {});
      }
    }

    if (intent) {
      const got = intentReply(char, role, intent, { place, about, history, vars, t });
      if (got) return got;
    }
    if (group) {
      const g = groupsFor(char, place).find((x) => x.id === group);
      const here = placeOf(char, place);
      const local = here && Array.isArray(here.groups) && here.groups.includes(g);
      const weekend = ['Saturday', 'Sunday'].includes(vars.weekday);
      const pickFrom = (about.walked && list(g.done).length && 'done') || (weekend && list(g.weekend).length && 'weekend') || 'lines';
      const own = pickFrom === 'lines' && asRole(char, g, role).length;
      const line = own
        ? say(`${char.id}//g:${group}@${role}`, asRole(char, g, role), vars, saidBy(history))
        : say(`${char.id}/${local ? place : ''}/g:${group}${pickFrom === 'lines' ? '' : `:${pickFrom}`}`, g[pickFrom], vars, saidBy(history));
      if (line) return out(line, group);
    }
    const { key: gk, lines } = genericFor(char, role, place);
    return out(say(gk, lines, vars, saidBy(history)) || take(gk, list(lines)), null);
  }

  function intentReply(char, role, intent, { about, history, vars, t }) {
    const trust = Number(about.trust) || 0;
    const fx = {};
    // Kindness wins people over, once a conversation (children twice); rudeness costs.
    if (!char.machine && !char.home && !WATCHING.has(role)) {
      const warm = WARM.has(intent) || (intent === 'tellJoke' && LANDS.has(role)) || (role === 'child' && ['greet', 'friend', 'joke'].includes(intent));
      if (warm) {
        const already = earlier(history, (h) => {
          const i = intentOf(h);
          return WARM.has(i) || (i === 'tellJoke' && LANDS.has(role)) || (role === 'child' && ['greet', 'friend', 'joke'].includes(i));
        });
        if (already < (role === 'child' ? 2 : 1) && trust < 3) fx.trust = 1;
      }
      if (intent === 'rude') fx.trust = -1;
    }
    if (WATCHING.has(role) && intent === 'rude') fx.suspect = 5;

    const lines = (i) => intentLines(char, role, i);
    const done = (key, ls, group = intent) => {
      const line = say(key, ls, vars, saidBy(history));
      return line ? out(line, group, '', fx) : null;
    };
    if (intent === 'what') {
      if (!vars.last) return null;
      const l = lines('what');
      return l ? done(l.key, l.lines) : null;
    }
    if ((intent === 'doing' || intent === 'going') && about.errand && ERRANDS[about.errand] && !char.machine && !char.home && !WATCHING.has(role)) {
      return done(`e:${about.errand}`, ERRANDS[about.errand].say);
    }
    // What anybody can see: the phone at their ear, the queue they are in, whether they have a minute.
    if (char.voiced && (intent === 'onPhone' || intent === 'inLine' || intent === 'busy')) {
      const phone = about.carrying === 'phone';
      const line = about.errand === 'queue' || about.errand === 'bus' ? about.errand : '';
      const rush = /^(late|school_go|school_run|work_go|deliver)$/.test(about.errand || '');
      const which = intent === 'onPhone' ? (phone ? 'phoneYes' : 'phoneNo')
        : intent === 'inLine' ? (line === 'bus' ? 'busYes' : line ? (about.ahead === 0 ? 'lineNext' : 'lineYes') : 'lineNo')
          : phone ? 'busyPhone' : line ? 'busyLine' : rush ? 'busyYes' : 'busyNo';
      return done(`now:${which}`, RIGHT_NOW[which]);
    }
    if (intent === 'bag' && !char.machine && !char.home) {
      const c = CARRY[about.carrying] || (/^shop/.test(about.errand || '') && CARRY.shopping) || (about.errand === 'deliver' && CARRY.box) || (about.errand === 'stroller' && CARRY.stroller);
      if (c) return done(`carry:${about.carrying || about.errand}`, c);
    }
    if (intent === 'baby' && !char.machine && !char.home) {
      const baby = about.carrying === 'stroller' || about.errand === 'stroller';
      if (baby) return done('baby:yes', ROLE_LINES.parent.baby);
      if (role === 'parent') return done('baby:none', NO_BABY);
    }
    if (intent === 'greet' && Number(about.met) >= 2) {
      const l = char.metAgain ? { key: `${char.id}/met`, lines: char.metAgain } : lines('metAgain');
      if (l) return done(l.key, l.lines);
    }
    if (intent === 'time' && !vars.clock) {
      const l = lines('timeUnknown');
      if (l) return done(l.key, l.lines);
    }
    const l = lines(intent);
    return l ? done(l.key, l.lines) : null;
  }

  return {
    has: (id) => !!character(id),
    // A new game: nobody has told you anything yet, and nobody has been asked too often.
    reset() {
      pushed.clear();
      admitted.clear();
      logged.concerns = 0;
      purses.clear();
      usedGreetings.clear();
      greeted.clear();
    },
    name: (id) => (character(id) ? character(id).name || '' : ''),
    hint: (id) => (character(id) ? character(id).hint || '' : ''),

    // Which keyword group would answer this text (null = no group would).
    match(id, text, { place } = {}) {
      return matchGroup(character(id), text, place);
    },

    // What would answer this text: { id, topic, lines }, or null when nothing would. The lines
    // are all of them, as somebody of this role would put it: a child in the street knows what
    // a second grader knows, and a question nobody is meant to ask frightens an elder and
    // delights an observer, the same as in reply(). `talk` is true for small talk, where the
    // lines are only the kind of thing they say.
    topicOn(id, text, { place, role = '', mood = '', errand = '' } = {}) {
      const char = character(id);
      if (!char) return null;
      speaking = char.voiced ? role : '';
      try {
        const groupId = matchGroup(char, text, place);
        const asked = (lines) => ({ id: 'forbidden', topic: '', lines: list(lines) });
        if (char.voiced && ROLE_IDS.includes(role) && role !== char.role && forbiddenIn(text)) {
          if (WATCHING.has(role)) return asked(WATCHERS[role]);
          const afraid = FORBIDDEN_LINES[role];
          if (afraid && !(role === 'child' && groupId)) return asked(moodOf(place, { mood }) === 'cheerful' ? afraid.cheerful : afraid.first);
        }
        const intent = char.machine ? '' : intentOf(text);
        if (SMALL_TALK.has(intent)) {
          const errandLines = (intent === 'doing' || intent === 'going') && !char.home && !WATCHING.has(role) && Object.hasOwn(ERRANDS, errand) ? ERRANDS[errand].say : null;
          const mine = intentLines(char, roleOf(char, { role }), intent);
          const lines = list(errandLines || (mine && mine.lines)).filter((l) => !l.includes('%'));
          if (lines.length) return { id: intent, topic: '', lines, talk: true };
        }
        if (!groupId) return null;
        const groups = groupsFor(char, place);
        const g = groups.find((x) => x.id === groupId);
        return { id: groupId, topic: g.topic || '', lines: topicLines(char, g, role) };
      } finally {
        speaking = '';
      }
    },
    linesOn(id, text, opts) {
      const got = this.topicOn(id, text, opts);
      return got ? got.lines : [];
    },

    // -> { text, group, act, fx, where? }. Always returns a line for a known character.
    //   group  what was answered: a keyword group, an intent ('how', 'time'...), 'forbidden',
    //          'admission', 'request', 'report', 'concern'..., or null for a line that fits anything
    //   act    '' | 'leaves' | 'reports' | 'follows' | 'waits' | 'goes' (then `where` is a place id)
    //   fx     { suspect, trust, ally, concern, inform, credits }: for the game to carry out
    // about and history are optional (see the notes at the top of src/data/dialogue/common.js).
    reply,

    // Why this line is not ordinary talk ('' when it is).
    reason: (text) => safeClassify(classify, text),

    canLeave: leaves,

    // Two to four { label, text } for buttons under the talk box, from what has been said so far.
    // about.heard: names the player knows ('okafor'); about.plan: the player has worked it out.
    suggestions,

    // What this person now knows about the player from one line and its reply. -> [fact ids]
    learned: (id, text, replyGot) => (character(id) && !character(id).only ? learnedFrom(text, replyGot) : []),

    // -> { text, act, reason }, or null for ordinary talk and for people with one line only.
    // history is the conversation so far, without this line.
    reaction(id, text, { history = [] } = {}) {
      const char = character(id);
      if (!char || char.only) return null;
      const reason = safeClassify(classify, text);
      if (!reason) return null;
      const often = howOften(history, classify);
      const base = (reactions && reactions.default) || {};
      const mine = (reactions && reactions[id]) || base;
      const entry = mine[reason] || base[reason] || {};
      const pick = (e) => (often === 'again' && list(e.again).length ? e.again : e.first);
      let lines = pick(entry);
      if (!list(lines).length && base[reason]) lines = pick(base[reason]);
      // Keyed by the list itself, so lists shared between reasons share their turn too.
      const line = take(lines, list(lines));
      if (!line) return null;
      const act = actFor(reason, often, id);
      return { text: line, act: act === 'leaves' && !leaves(id) ? '' : act, reason };
    },

    // The first thing they say. A person met earlier today remembers you; somebody who should
    // be in school is asked about it by the people who would ask.
    greeting(id, { place, about = {} } = {}) {
      const char = character(id);
      if (!char) return '';
      if (char.only) return char.only;
      about = about && typeof about === 'object' ? about : {};
      const role = roleOf(char, about);
      const vars = momentOf(about);
      const remembered = rememberLine(char, role, about);
      if (remembered) return remembered;
      if (Number(about.met) >= 2) {
        const met = list(char.metAgain).length ? char.metAgain : role && ((ROLE_LINES[role] || {}).metAgain || COMMON.metAgain);
        const line = met && say(`${char.id}/${role}/met`, met, vars);
        if (line) return line;
      }
      const away = about.me === 'adult' ? IDLE : TRUANT;
      if (about.truant && away[role]) return say(`truant:${about.me === 'adult' ? 'work:' : ''}${role}`, away[role], vars);
      // Every other stranger starts with what they see: a child on their own, or a grown-up.
      const seen = char.voiced && GREET_ME[about.me] && GREET_ME[about.me][role];
      if (seen && (Number(about.who) || 0) % 2 === 0) return say(`me:${about.me}:${role}`, seen, vars);
      if (char.voiced && role && role !== 'adult' && ROLE_LINES[role] && ROLE_LINES[role].greet) return say(`r:${role}:greet`, ROLE_LINES[role].greet, vars);
      const { key, lines } = pickList(char, place, 'greeting');
      return say(key, lines, vars) || take(key, list(lines));
    },

    goodbye(id, { place, about = {} } = {}) {
      const char = character(id);
      if (!char || char.only) return '';
      const role = roleOf(char, about || {});
      if (char.voiced && role && role !== 'adult' && ROLE_LINES[role] && ROLE_LINES[role].bye) return take(`r:${role}:bye`, ROLE_LINES[role].bye);
      const { key, lines } = pickList(char, place, 'goodbye');
      return take(key, lines);
    },
  };
}
