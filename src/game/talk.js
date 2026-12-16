// A conversation with one character: opens the text box, shows their greeting, and answers
// what the player types. An odd line (homework, an insult, something dangerous or sad) gets a
// hand-written reaction at once and never reaches the model. For ordinary talk `respond` asks
// the model (a promise); when it fails or returns nothing, the hand-written reply is used.
//
// A reply can end the conversation: the person walks off ('leaves') or reports the player
// ('reports'). Then the line stays up long enough to read, the box closes by itself, and onAct
// hears about it once the box is gone and the mouse is back.

const ACTS = new Set(['', 'leaves', 'reports']);
const ENDS = new Set(['leaves', 'reports']);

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
        onAct({ id: was.id, place: was.place, act: was.ending.act, reason: was.ending.reason });
      } catch (err) {
        console.error('talk onAct', err);
      }
    }
  }

  // They have said their last word: no more typing, then the box closes by itself.
  function finish(mine, act, reason, last) {
    mine.ending = { act, reason };
    if (typeof talkBox.setInputEnabled === 'function') talkBox.setInputEnabled(false);
    mine.timer = setTimer(() => {
      mine.timer = null;
      if (current !== mine) return;
      talkBox.close();
      end();
    }, readingPause(last));
  }

  async function answer(mine, typed) {
    if (mine.ending || current !== mine) return; // they are already going
    const { id, place, history, unlocked } = mine;
    const before = history.slice(); // the conversation so far, without this line
    history.push({ who: 'you', text: typed });
    const odd = dialogue.reaction ? dialogue.reaction(id, typed, { place, history: before }) : null;
    const fallback = odd ? null : dialogue.reply(id, typed, { place });
    let reply = odd ? { text: odd.text, group: null, act: odd.act, reason: odd.reason } : null;
    if (!odd && respond) {
      talkBox.setBusy(true);
      try {
        const got = await respond({ id, place, text: typed, history: history.slice(), unlocked, fallback });
        if (got && typeof got.text === 'string' && got.text.trim()) {
          let act = ACTS.has(got.act) ? got.act : '';
          if (act === 'leaves' && dialogue.canLeave && !dialogue.canLeave(id)) act = '';
          // The topic (for lore) is still the one the hand-written lines would have matched.
          reply = { text: got.text.trim(), group: fallback.group, ai: true, act, reason: '' };
        }
      } catch {
        reply = null;
      }
      if (session !== mine.session) return; // the player left while we waited
      talkBox.setBusy(false);
    }
    if (!reply) reply = { ...fallback, act: '', reason: '' };
    history.push({ who: 'them', text: reply.text });
    talkBox.addLine({ who: 'them', text: reply.text });
    if (mine.onReply) mine.onReply(reply);
    if (ENDS.has(reply.act) && current === mine) finish(mine, reply.act, reply.reason || '', reply.text);
  }

  return {
    get current() {
      return current;
    },
    // Returns true if the conversation opened. `also` is something they say after the greeting.
    open(id, { place = '', onReply = null, unlocked = [], also = '' } = {}) {
      if (current || talkBox.isOpen || !dialogue.has(id)) return false;
      session += 1;
      const mine = {
        id, place, history: [], unlocked, session, onReply,
        band: hud.bandVisible, prompt: hud.promptText, ending: null, timer: null, act: '',
      };
      current = mine;
      hud.setPrompt('');
      hud.setHint('');
      hud.setBandVisible(false); // the text box sits where the band is
      releaseMouse();
      if (onOpen) onOpen(mine);
      talkBox.open({
        name: dialogue.name(id),
        placeholder: dialogue.hint(id) || text.placeholder,
        maxLength: 200,
        closeLabel: text.leave,
        onSend: (typed) => answer(mine, typed),
        onClose: end,
      });
      for (const line of [dialogue.greeting(id, { place }), also]) {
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
