// A conversation with one character: opens the text box, shows their greeting, and answers
// what the player types. An odd line (homework, an insult, something dangerous or sad) gets a
// hand-written reaction at once and never reaches the model. For ordinary talk `respond` asks
// the model (a promise); when it fails or returns nothing, the hand-written reply is used.
//
// A reply can end the conversation: the person walks off ('leaves'), reports the player
// ('reports'), comes along ('follows'), waits where they are ('waits') or sets off somewhere
// ('goes', to `where`). Then the line stays up long enough to read, the box closes by itself,
// and onAct hears about it once the box is gone and the mouse is back.
//
// `about` (what the city knows about the person: role, errand, trust...) goes to every
// hand-written line and to the model. A reply is { text, group, act, where, fx, ai, reason }:
// the hand-written engine's `fx` and `group` always count, so they work without a model; the
// model's act is used only when the hand-written reply has none. onReply hears every reply at
// once (apply `fx` there); onAct hears how it ended.
//
// Memory (optional, src/game/memory.js): with `memory`, the person's earlier words and what they
// know or heard about the player are added to `about` when the box opens (the caller's own fields
// win), the last lines of earlier conversations are shown faintly and carry on, and when the box
// closes the person learns what this conversation taught them. onLearned(person, facts) hears it
// either way. Earlier lines are marked `when` ('today' | 'yesterday' | 'before').
import { EARLIER } from '../data/memory.js';

const ACTS = new Set(['', 'leaves', 'reports', 'follows', 'waits', 'goes']);
const ENDS = new Set(['leaves', 'reports', 'follows', 'waits', 'goes']);
const fxOf = (r) => (r && r.fx && typeof r.fx === 'object' ? r.fx : null);

// Where the game has settled the matter, its own words are used and no model is asked: somebody
// agrees to something or walks off, tells you the one thing they know, the kiosk files a report,
// or it is a plain fact that the model would only get wrong (the time, the bus, what is due,
// what they have in their hands).
const FACTS = new Set(['time', 'day', 'report', 'concern', 'due', 'bus', 'contribution', 'bag', 'baby', 'money', 'plan']);
function settled(reply) {
  const fx = reply.fx || {};
  return !!(reply.act || fx.ally || fx.inform || fx.concern || FACTS.has(reply.group));
}

// Long enough to read the last line, never long enough to feel stuck.
export const readingPause = (text) => Math.min(5000, 1200 + 45 * String(text || '').length);

export function createTalk({
  talkBox,
  hud,
  dialogue,
  text,
  releaseMouse,
  captureMouse,
  respond,
  onOpen,
  onClose,
  onAct,
  onLearned = null,
  memory = null,
  now = null, // what time it is, and what goes with it: asked again for every answer
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (t) => clearTimeout(t),
}) {
  let session = 0; // goes up every time a conversation opens or closes
  let current = null;

  function end() {
    if (!current) return;
    const was = current;
    current = null;
    session += 1;
    if (was.timer !== null) clearTimer(was.timer);
    was.timer = null;
    hud.setBandVisible(was.band);
    hud.setPrompt(was.prompt); // the world stood still, so what was in front still is
    captureMouse();
    was.act = was.ending ? was.ending.act : ''; // so the game can skip the usual goodbye
    learnt(was);
    if (onClose) onClose(was);
    if (was.ending && onAct) {
      try {
        const { act, reason, where, fx } = was.ending;
        onAct({ id: was.id, place: was.place, act, where, about: was.about, fx, reason });
      } catch (err) {
        console.error('talk onAct', err);
      }
    }
  }

  // What they now know about the player, kept and passed on.
  function learnt(was) {
    const who = (was.about && was.about.person) || was.id;
    const facts = [...was.learned];
    const when = { day: was.about && Number.isFinite(was.about.day) ? was.about.day : undefined, minutes: was.about && Number.isFinite(was.about.minutes) ? was.about.minutes : 0 };
    try {
      if (memory) {
        for (const f of facts) memory.learn(who, f, when);
        memory.keepHistory(who, was.history, when.day === undefined ? {} : { day: when.day });
      }
      if (facts.length && (was.onLearned || onLearned)) (was.onLearned || onLearned)(who, facts);
    } catch (err) {
      console.error('talk onLearned', err);
    }
  }

  // The clock goes on while somebody types: what they are told about the hour is the hour it is
  // now, not the one at which the conversation began.
  function refresh(mine) {
    const fresh = now ? now() : null;
    if (fresh) mine.about = { ...(mine.about || {}), ...fresh };
  }

  function suggest(mine) {
    if (typeof talkBox.setSuggestions !== 'function') return;
    const list = mine.ending || !dialogue.suggestions ? [] : dialogue.suggestions(mine.id, { about: mine.about || {}, history: mine.history, place: mine.place });
    talkBox.setSuggestions(Array.isArray(list) ? list : []);
  }

  // They have said their last word: no more typing, then the box closes by itself.
  function finish(mine, reply) {
    const { act, reason = '', where = '', text: last } = reply;
    mine.ending = { act, reason, where, fx: fxOf(reply) };
    if (typeof talkBox.setInputEnabled === 'function') talkBox.setInputEnabled(false);
    if (typeof talkBox.setSuggestions === 'function') talkBox.setSuggestions([]);
    mine.timer = setTimer(() => {
      mine.timer = null;
      if (current !== mine) return;
      mine.byItself = true; // nobody pressed anything: an Esc that comes now was meant for the box
      talkBox.close();
      end();
    }, readingPause(last));
  }

  async function answer(mine, typed) {
    if (mine.ending || current !== mine) return; // they are already going
    refresh(mine);
    const { id, place, history, unlocked, about } = mine;
    // The conversation so far, without this line; of earlier talks only today's count here.
    const before = history.filter((h) => !h.when || h.when === 'today');
    history.push({ who: 'you', text: typed });
    const odd = dialogue.reaction ? dialogue.reaction(id, typed, { place, history: before, about }) : null;
    const fallback = odd ? null : handWritten(dialogue.reply(id, typed, { place, about, history: before }));
    let reply = odd ? { text: odd.text, group: null, act: ACTS.has(odd.act) ? odd.act : '', where: '', fx: fxOf(odd), reason: odd.reason || '' } : null;
    if (!odd && respond && !settled(fallback)) {
      talkBox.setBusy(true);
      try {
        const got = await respond({ id, place, text: typed, history: history.slice(), unlocked, fallback, about });
        if (got && typeof got.text === 'string' && got.text.trim()) reply = merged(id, fallback, got);
      } catch {
        reply = null;
      }
      if (session !== mine.session) return; // the player left while we waited
      talkBox.setBusy(false);
    }
    if (!reply) reply = fallback;
    if (dialogue.learned) for (const f of dialogue.learned(id, typed, reply) || []) mine.learned.add(f);
    const fxNow = fxOf(reply);
    if (memory && fxNow && fxNow.asked) {
      const who = (about && about.person) || id;
      const day = about && Number.isFinite(about.day) ? about.day : undefined;
      memory.askedMoney(who, day);
      if (fxNow.credits > 0) memory.gave(who, day, fxNow.credits);
    }
    history.push({ who: 'them', text: reply.text });
    talkBox.addLine({ who: 'them', text: reply.text });
    if (mine.onReply) {
      try {
        mine.onReply(reply);
      } catch (err) {
        console.error('talk onReply', err);
      }
    }
    if (ENDS.has(reply.act) && current === mine) finish(mine, reply);
    else if (current === mine) suggest(mine);
  }

  // The hand-written reply in the shape every reply has.
  function handWritten(r) {
    const act = r && ACTS.has(r.act) ? r.act : '';
    return {
      text: (r && r.text) || '',
      group: (r && r.group) || null,
      act,
      where: act === 'goes' && r && typeof r.where === 'string' ? r.where : '',
      fx: fxOf(r),
      reason: '',
    };
  }

  // The model's words, with the hand-written reply's topic and effects. Its act counts only
  // when the hand-written reply has none, and the kiosk never walks anywhere.
  function merged(id, fallback, got) {
    let act = fallback.act;
    let where = fallback.where;
    if (!act) {
      act = ACTS.has(got.act) ? got.act : '';
      where = act === 'goes' && typeof got.place === 'string' ? got.place : '';
      if (act === 'goes' && !where) act = '';
      const walks = act === 'leaves' || act === 'follows' || act === 'waits' || act === 'goes';
      if (walks && dialogue.canLeave && !dialogue.canLeave(id)) {
        act = '';
        where = '';
      }
    }
    // The topic (for lore) is still the one the hand-written lines would have matched.
    return { text: got.text.trim(), group: fallback.group, act, where, fx: fallback.fx, ai: true, reason: '' };
  }

  return {
    get current() {
      return current;
    },
    // Returns true if the conversation opened. `also` is something they say after the greeting.
    // `name` is who they are to the player, where one character speaks for many people.
    open(id, { place = '', onReply = null, unlocked = [], also = '', about = null, name = '', onLearned: learned = null } = {}) {
      if (current || talkBox.isOpen || !dialogue.has(id)) return false;
      session += 1;
      // What memory has on them: earlier words, what they know, money asked today.
      const person = (about && about.person) || '';
      if (memory && person) {
        try {
          const mem = memory.about(person, about && Number.isFinite(about.day) ? { day: about.day } : {});
          about = { ...mem, ...about };
        } catch (err) {
          console.error('talk memory', err);
        }
      }
      const earlierLines = (about && Array.isArray(about.earlier) ? about.earlier : [])
        .filter((l) => l && typeof l.text === 'string' && l.text)
        .slice(-4)
        .map((l) => ({ who: l.who === 'you' ? 'you' : 'them', text: l.text, when: EARLIER[l.when] ? l.when : 'before' }));
      const mine = {
        id, place, history: earlierLines.slice(), unlocked, session, onReply, about, name: name || dialogue.name(id),
        band: hud.bandVisible, prompt: hud.promptText, ending: null, timer: null, act: '', byItself: false,
        learned: new Set(), onLearned: learned,
      };
      current = mine;
      hud.setPrompt('');
      hud.setHint('');
      hud.setBandVisible(false); // the text box sits where the band is
      releaseMouse();
      if (onOpen) onOpen(mine);
      talkBox.open({
        name: mine.name,
        placeholder: dialogue.hint(id) || text.placeholder,
        maxLength: 200,
        closeLabel: text.leave,
        onSend: (typed) => answer(mine, typed),
        onClose: end,
        suggestions: dialogue.suggestions ? dialogue.suggestions(id, { about: about || {}, history: [], place }) : [],
      });
      // The last words of an earlier talk, faint, so it is plain they carry on.
      let mark = '';
      for (const l of earlierLines) {
        const label = EARLIER[l.when] || '';
        talkBox.addLine({ who: l.who, text: l.text, old: true, instant: true, label: label !== mark ? label : '' });
        mark = label;
      }
      for (const line of [dialogue.greeting(id, { place, about: about || undefined }), also]) {
        if (!line) continue;
        mine.history.push({ who: 'them', text: line });
        talkBox.addLine({ who: 'them', text: line });
      }
      return true;
    },
    // Somebody has said something to the player outside a conversation: called up the stairs, or
    // on the telephone. They know they said it. In the middle of talking to them it is simply the
    // next line, and true comes back: it needs no caption.
    said(person, line, { day } = {}) {
      const words = String(line || '').trim();
      if (!person || !words) return false;
      if (current && !current.ending && ((current.about && current.about.person) || current.id) === person) {
        current.history.push({ who: 'them', text: words });
        talkBox.addLine({ who: 'them', text: words });
        return true;
      }
      memory?.keepHistory(person, [{ who: 'them', text: words }], Number.isFinite(day) ? { day } : {});
      return false;
    },
    close() {
      if (!current) return;
      talkBox.close();
      end();
    },
  };
}
