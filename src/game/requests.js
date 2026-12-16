// What the player asks somebody to do: come along, wait, go somewhere, or go away.
// Pure, tested with `npm test`.
//
//   understand('follow me')                 -> { do: 'follow', where: '' }
//   understand('meet me at the square')     -> { do: 'go', where: 'square' }
//   understand('where is the school')       -> null (a question, not a request)
//
// Only the start of a line counts ("please", "hey", "can you" may come first), so that
// "how do I go to the school" or "I want to go home" is never taken as an order.

// A place as somebody might type it -> the id the crowd knows (src/data/dialogue/common.js PLACE_WORDS).
const PLACES = [
  ['home', /^(home|back home|your home|my (house|home|place)|my door|the blue door|bed)\b/],
  ['school', /^(the )?(school|skool|eastgate|elementary|class)\b/],
  ['square', /^(the )?(town )?square\b/],
  ['kiosk', /^(the )?kiosk\b/],
  ['walk', /^(the )?(daily )?(walk|hallway|corridor|entrance)\b/],
  ['station', /^(the )?(old )?(station|train)\b/],
  ['park', /^(the )?park\b/],
  ['work', /^(work|your work|the office|your job)\b/],
  ['centre', /^(the )?(wellness )?(centre|center)\b/],
  ['bench', /^(the |a )?bench\b/],
  ['statue', /^(the )?(statue|bronze man)\b/],
  ['wall', /^(the )?wall\b/],
];

// Words that may come before the request itself.
const LEAD = /^(?:(?:hey|hi|oi|ok|okay|please|pls|plz|so|now|just|come on|can you|can u|could you|will you|would you|i need you to|i want you to|you|u|should|need to|must|better|lets|let s)\s+)*/;

const RULES = [
  { do: 'leave', re: /^(leave me alone|leave me|go away|get away from me|stop following me|stop talking to me|back off|buzz off|get lost|scram|shoo|leave now|go bother someone else)\b/ },
  { do: 'follow', re: /^(follow me|come with me|come along|walk with me|come on with me|come here|stick with me|tag along|keep up with me|stay with me|go with me|follow$|lets go|let s go)\b/ },
  { do: 'wait', re: /^(wait here|wait for me|wait there|wait right here|stay here|stay there|stay put|stay$|dont move|don t move|do not move|hold on here|wait$|wait a (sec|second|minute|moment) here)\b/ },
];

const clean = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function placeIn(rest) {
  for (const [id, re] of PLACES) if (re.test(rest)) return id;
  return '';
}

// -> { do: 'follow'|'wait'|'go'|'leave', where } or null.
export function understand(text) {
  const line = clean(text);
  if (!line) return null;
  if (/^(?:ok |okay |come on )?(?:lets go|let s go|come on|cmon|c mon)$/.test(line)) return { do: 'follow', where: '' };
  const body = line.replace(LEAD, '');
  if (!body) return null;
  // "go home", "go to the school", "head to the square", "meet me at the kiosk"
  let m = body.match(/^(?:go|head|run|get|walk|go back|get back|hurry)\s+(?:on\s+)?(?:(?:to|over to|down to|up to|back to|into)\s+)?(.*)$/);
  if (m && !/^(away|lost|on)\b/.test(m[1])) {
    const where = placeIn(m[1]);
    if (where) return { do: 'go', where };
  }
  m = body.match(/^(?:meet me|see you|find me|wait for me)\s+(?:at|in|by|near|outside)\s+(.*)$/);
  if (m) {
    const where = placeIn(m[1]);
    if (where) return { do: 'go', where };
  }
  for (const rule of RULES) {
    if (!rule.re.test(body)) continue;
    // "wait, what?" is not a request to wait.
    if (rule.do === 'wait' && /^(wait|stay)\s+(what|why|who|how|huh|really|is|are|do|does|you|u|i)\b/.test(body)) return null;
    return { do: rule.do, where: '' };
  }
  return null;
}
