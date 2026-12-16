import './talkBox.css';

// The box where the player types to a character. Words come from the caller and the
// player; nothing here writes story text. All dynamic text goes in with textContent.
//
// It should feel like talking: while they think, a small "..." breathes; their reply then
// comes out letter by letter, quickly, and any key (or a click on the log) shows the rest.
//
// Under the input, two to four small buttons with things to say (suggestions: [{ label, text }]),
// for players who would rather not type: a click, or keys 1 to 4 while the input is empty, says
// it. Lines from an earlier talk come in faint (`old: true`), under a small `label`.

const SHOWN_LINES = 6;
export const MS_PER_LETTER = 14; // about seventy letters a second: quick, but you see it come
const TICK_MS = 30;

// How many letters of a line are showing after `ms`.
export function lettersShown(ms, length) {
  if (!(ms > 0)) return 0;
  return Math.min(length, Math.floor(ms / MS_PER_LETTER) + 1);
}

// Keys the game listens for: kept from it while the box is open.
const GAME_CODES = new Set([
  'Enter', 'NumpadEnter', 'Space', 'KeyE', 'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape',
]);
const GAME_KEYS = new Set([
  'Enter', ' ', 'Spacebar', 'e', 'E', 'w', 'W', 'a', 'A', 's', 'S', 'd', 'D',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape', 'Esc',
]);

const isEscape = (e) => e.key === 'Escape' || e.key === 'Esc' || e.code === 'Escape';
const str = (v, fallback = '') => (typeof v === 'string' ? v : fallback);

function safeCall(fn, arg) {
  if (typeof fn !== 'function') return;
  try {
    fn(arg);
  } catch (err) {
    console.error('talkBox callback', err);
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createTalkBox(root, { now = () => Date.now(), every = (fn, ms) => setInterval(fn, ms), stop = (t) => clearInterval(t) } = {}) {
  // Built once; open() attaches it, close() detaches it.
  const panel = el('div', 'tb');
  const head = el('div', 'tb-head');
  const nameTag = el('div', 'tb-name');
  const closeBtn = el('button', 'tb-btn tb-close');
  closeBtn.type = 'button';
  head.append(nameTag, closeBtn);
  const log = el('div', 'tb-log');
  // Three dots that breathe one after another (talkBox.css).
  const busyLine = el('div', 'tb-line tb-busy');
  for (let i = 0; i < 3; i++) busyLine.append(el('span', 'tb-dot', '.'));
  const row = el('div', 'tb-row');
  const input = el('input', 'tb-input');
  input.type = 'text';
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  const counter = el('div', 'tb-count');
  const sayBtn = el('button', 'tb-btn tb-say', 'SAY');
  sayBtn.type = 'button';
  row.append(input, counter, sayBtn);
  const quick = el('div', 'tb-quick');
  panel.append(head, log, row, quick);

  let open = false;
  let busy = false;
  let name = '';
  let maxLength = 200;
  let onSend = null;
  let onClose = null;
  let lines = [];
  // The line being typed out: { entry, shown (its text node), rest (the hidden span), started },
  // and the timer that types it.
  let typing = null;
  let typer = null;
  let suggestions = [];

  // The quick buttons: numbered, so keys 1 to 4 say them.
  function renderQuick() {
    const nodes = suggestions.map((sg, i) => {
      const b = el('button', 'tb-chip');
      b.type = 'button';
      b.append(el('span', 'tb-key', String(i + 1)), document.createTextNode(sg.label));
      b.addEventListener('click', () => sendText(sg.text));
      return b;
    });
    quick.replaceChildren(...nodes);
    quick.classList.toggle('off', !nodes.length);
  }

  function setSuggestions(list) {
    suggestions = (Array.isArray(list) ? list : [])
      .filter((sg) => sg && typeof sg.label === 'string' && sg.label && typeof sg.text === 'string' && sg.text)
      .slice(0, 4)
      .map((sg) => ({ label: sg.label.slice(0, 40), text: sg.text.slice(0, maxLength) }));
    renderQuick();
  }

  function updateCounter() {
    counter.textContent = `${String(input.value || '').length} / ${maxLength}`;
  }

  function updateSendable() {
    sayBtn.disabled = busy;
    panel.classList.toggle('busy', busy);
  }

  // Only the last few lines are kept in the DOM; the busy "..." sits after them. The line being
  // typed has its letters still to come in a hidden span, so the box does not grow as it types.
  function render() {
    lines = lines.slice(-SHOWN_LINES);
    if (typing && !lines.includes(typing.entry)) typing = null;
    const nodes = lines.map((entry) => {
      const { who, tag, text, old, label } = entry;
      const line = el('div', `tb-line ${who === 'you' ? 'tb-you' : 'tb-them'}${old ? ' tb-old' : ''}`);
      if (label) line.prepend(el('div', 'tb-mark', label));
      if (who !== 'you' && tag) line.append(el('span', 'tb-who', tag));
      if (typing && typing.entry === entry) {
        const at = lettersShown(now() - typing.started, text.length);
        typing.shown = document.createTextNode(text.slice(0, at));
        typing.rest = el('span', 'tb-ghost', text.slice(at));
        const span = el('span', 'tb-text');
        span.append(typing.shown, typing.rest);
        line.append(span);
      } else {
        line.append(el('span', 'tb-text', text));
      }
      return line;
    });
    if (busy) nodes.push(busyLine);
    log.replaceChildren(...nodes);
    log.scrollTop = log.scrollHeight || 0;
  }

  // One step of typing: only the two spans of the typed line change.
  function type() {
    if (!typing) return stopTyping();
    const { text } = typing.entry;
    const at = lettersShown(now() - typing.started, text.length);
    if (typing.shown) {
      typing.shown.textContent = text.slice(0, at);
      typing.rest.textContent = text.slice(at);
    }
    if (at >= text.length) finishTyping();
  }

  function stopTyping() {
    if (typer !== null) stop(typer);
    typer = null;
  }

  // Show the whole line now (any key, a click, the next line, or the box closing).
  function finishTyping() {
    stopTyping();
    if (!typing) return;
    const { shown, rest, entry } = typing;
    typing = null;
    if (shown) {
      shown.textContent = entry.text;
      rest.textContent = '';
    }
  }

  function send() {
    sendText(String(input.value || ''));
  }

  function sendText(raw) {
    if (!open || busy || input.disabled) return;
    const text = String(raw || '').trim();
    if (!text) return;
    input.value = '';
    updateCounter();
    lines.push({ who: 'you', tag: '', text });
    render();
    safeCall(onSend, text);
    // Clicking SAY moves the focus to the button: bring it back so the next words land in the box.
    if (open && typeof input.focus === 'function') input.focus({ preventScroll: true });
  }

  function leave() {
    const done = onClose;
    close();
    safeCall(done);
  }

  // Keys inside the box: handle ours, and never let any reach the game.
  function onPanelKey(e) {
    e.stopPropagation();
    if (e.type !== 'keydown') return;
    if (typing) finishTyping(); // any key shows the rest of their line
    if (isEscape(e)) {
      e.preventDefault();
      leave();
    } else if ((e.key === 'Enter' || e.code === 'NumpadEnter') && e.target === input) {
      e.preventDefault();
      send();
    } else if (/^[1-4]$/.test(e.key) && e.target === input && !String(input.value || '') && suggestions[Number(e.key) - 1]) {
      e.preventDefault(); // a number in an empty box is a quick answer, not the start of a line
      sendText(suggestions[Number(e.key) - 1].text);
    }
  }

  // Keys outside the box (e.g. focus fell back to the canvas): swallow the game's keys.
  function onWindowKey(e) {
    if (!open) return;
    if (e.target && typeof panel.contains === 'function' && panel.contains(e.target)) return;
    if (typing) finishTyping();
    if (!GAME_CODES.has(e.code) && !GAME_KEYS.has(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (isEscape(e)) leave();
  }

  panel.addEventListener('keydown', onPanelKey);
  panel.addEventListener('keyup', onPanelKey);
  input.addEventListener('input', updateCounter);
  sayBtn.addEventListener('click', send);
  closeBtn.addEventListener('click', leave);
  log.addEventListener('click', () => finishTyping());

  function close() {
    if (!open) return;
    open = false;
    busy = false;
    finishTyping();
    onSend = null;
    onClose = null;
    if (typeof window !== 'undefined') window.removeEventListener('keydown', onWindowKey, true);
    if (typeof input.blur === 'function') input.blur();
    panel.remove();
  }

  return {
    open(options) {
      try {
        const o = options && typeof options === 'object' ? options : {};
        const wasOpen = open;
        name = str(o.name);
        const n = Math.round(Number(o.maxLength));
        maxLength = Number.isFinite(n) && n > 0 ? Math.min(n, 2000) : 200;
        onSend = typeof o.onSend === 'function' ? o.onSend : null;
        onClose = typeof o.onClose === 'function' ? o.onClose : null;
        busy = false;
        finishTyping();
        lines = [];
        setSuggestions(o.suggestions);
        nameTag.textContent = name;
        closeBtn.textContent = str(o.closeLabel, 'Leave') || 'Leave';
        input.placeholder = str(o.placeholder, 'Type what you say…');
        input.maxLength = maxLength;
        input.value = '';
        row.classList.remove('off');
        input.disabled = false;
        updateCounter();
        updateSendable();
        render();
        open = true;
        if (!wasOpen) {
          if (root && typeof root.append === 'function') root.append(panel);
          if (typeof window !== 'undefined') window.addEventListener('keydown', onWindowKey, true);
        }
        try {
          input.focus({ preventScroll: true });
        } catch {
          input.focus();
        }
      } catch (err) {
        console.error('talkBox.open', err);
      }
    },
    addLine(line) {
      const { who, name: lineName, text } = line && typeof line === 'object' ? line : {};
      const body = str(text);
      if (!body) return;
      const mine = who === 'you';
      const old = !!(line && line.old);
      const entry = { who: mine ? 'you' : 'them', tag: mine || old ? '' : str(lineName) || name, text: body, old, label: str(line && line.label) };
      finishTyping(); // a new line: the one before is shown whole
      lines.push(entry);
      // Their lines are typed out; the player's own appear at once. `instant` skips the typing.
      if (!mine && open && !(line && line.instant)) {
        typing = { entry, shown: null, rest: null, started: now() };
        typer = every(type, TICK_MS);
      }
      render();
    },
    setBusy(flag) {
      busy = !!flag && open;
      updateSendable();
      render();
    },
    setSuggestions,
    get suggestions() {
      return suggestions.slice();
    },
    setInputEnabled(flag) {
      const on = flag !== false;
      row.classList.toggle('off', !on);
      input.disabled = !on; // they have walked away: nothing more can be said
      sayBtn.disabled = !on || busy;
      if (on && open) input.focus();
    },
    close,
    get isOpen() {
      return open;
    },
    // Whether a reply is still being typed out.
    get typing() {
      return !!typing;
    },
    finishTyping,
  };
}
