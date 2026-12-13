// A conversation with one character: opens the text box, shows their greeting, and answers
// what the player types. `respond` returns the reply (a promise, so step 5 can ask a model
// first); when it fails or returns nothing the hand-written line is used at once.

export function createTalk({ talkBox, hud, dialogue, text, releaseMouse, captureMouse, respond, onOpen, onClose }) {
  let session = 0; // goes up every time a conversation opens or closes
  let current = null;

  function end() {
    if (!current) return;
    const was = current;
    current = null;
    session += 1;
    hud.setBandVisible(was.band);
    hud.setPrompt(was.prompt); // the world stood still, so what was in front still is
    captureMouse();
    if (onClose) onClose(was);
  }

  async function answer(mine, typed) {
    const { id, place, history, unlocked } = mine;
    history.push({ who: 'you', text: typed });
    const fallback = dialogue.reply(id, typed, { place });
    let reply = fallback;
    if (respond) {
      talkBox.setBusy(true);
      try {
        const got = await respond({ id, place, text: typed, history: history.slice(), unlocked, fallback });
        // The topic (for lore) is still the one the hand-written lines would have matched.
        if (got && typeof got.text === 'string' && got.text.trim()) reply = { text: got.text.trim(), group: fallback.group, ai: true };
      } catch {
        reply = fallback;
      }
      if (session !== mine.session) return; // the player left while we waited
      talkBox.setBusy(false);
    }
    history.push({ who: 'them', text: reply.text });
    talkBox.addLine({ who: 'them', text: reply.text });
    if (mine.onReply) mine.onReply(reply);
  }

  return {
    get current() {
      return current;
    },
    // Returns true if the conversation opened.
    open(id, { place = '', onReply = null, unlocked = [] } = {}) {
      if (current || talkBox.isOpen || !dialogue.has(id)) return false;
      session += 1;
      const mine = { id, place, history: [], unlocked, session, onReply, band: hud.bandVisible, prompt: hud.promptText };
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
      const hello = dialogue.greeting(id, { place });
      if (hello) {
        mine.history.push({ who: 'them', text: hello });
        talkBox.addLine({ who: 'them', text: hello });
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
