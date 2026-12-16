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

const ACTS = new Set(['', 'leaves', 'reports', 'follows', 'waits', 'goes']);
const ENDS = new Set(['leaves', 'reports', 'follows', 'waits', 'goes']);
const fxOf = (r) => (r && r.fx && typeof r.fx === 'object' ? r.fx : null);

// Where the game has settled the matter, its own words are used and no model is asked: somebody
// agrees to something or walks off, tells you the one thing they know, the kiosk files a report,
// or it is a plain fact that the model would only get wrong (the time, the bus, what is due,
// what they have in their hands).
const FACTS = new Set(['time', 'day', 'report', 'concern', 'due', 'bus', 'contribution', 'bag', 'baby']);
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

  // They have said their last word: no more typing, then the box closes by itself.
  function finish(mine, reply) {
    const { act, reason = '', where = '', text: last } = reply;
    mine.ending = { act, reason, where, fx: fxOf(reply) };
    if (typeof talkBox.setInputEnabled === 'function') talkBox.setInputEnabled(false);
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
    const { id, place, history, unlocked, about } = mine;
    const before = history.slice(); // the conversation so far, without this line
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
    open(id, { place = '', onReply = null, unlocked = [], also = '', about = null, name = '' } = {}) {
      if (current || talkBox.isOpen || !dialogue.has(id)) return false;
      session += 1;
      const mine = {
        id, place, history: [], unlocked, session, onReply, about, name: name || dialogue.name(id),
        band: hud.bandVisible, prompt: hud.promptText, ending: null, timer: null, act: '', byItself: false,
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
      });
      for (const line of [dialogue.greeting(id, { place, about }), also]) {
        if (!line) continue;
        mine.history.push({ who: 'them', text: line });
        talkBox.addLine({ who: 'them', text: line });
      }
      return true;
    },
    close() {
      if (!current) return;
      talkBox.close();
      end();
    },
  };
}
