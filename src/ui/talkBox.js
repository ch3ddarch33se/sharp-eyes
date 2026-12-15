import './talkBox.css';

// The box where the player types to a character. Words come from the caller and the
// player; nothing here writes story text. All dynamic text goes in with textContent.

const SHOWN_LINES = 6;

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

export function createTalkBox(root) {
  // Built once; open() attaches it, close() detaches it.
  const panel = el('div', 'tb');
  const head = el('div', 'tb-head');
  const nameTag = el('div', 'tb-name');
  const closeBtn = el('button', 'tb-btn tb-close');
  closeBtn.type = 'button';
  head.append(nameTag, closeBtn);
  const log = el('div', 'tb-log');
  const busyLine = el('div', 'tb-line tb-busy', '…');
  const row = el('div', 'tb-row');
  const input = el('input', 'tb-input');
  input.type = 'text';
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  const counter = el('div', 'tb-count');
  const sayBtn = el('button', 'tb-btn tb-say', 'SAY');
  sayBtn.type = 'button';
  row.append(input, counter, sayBtn);
  panel.append(head, log, row);

  let open = false;
  let busy = false;
  let name = '';
  let maxLength = 200;
  let onSend = null;
  let onClose = null;
  let lines = [];

  function updateCounter() {
    counter.textContent = `${String(input.value || '').length} / ${maxLength}`;
  }

  function updateSendable() {
    sayBtn.disabled = busy;
    panel.classList.toggle('busy', busy);
  }

  // Only the last few lines are kept in the DOM; the busy "…" sits after them.
  function render() {
    lines = lines.slice(-SHOWN_LINES);
    const nodes = lines.map(({ who, tag, text }) => {
      const line = el('div', `tb-line ${who === 'you' ? 'tb-you' : 'tb-them'}`);
      if (who !== 'you' && tag) line.append(el('span', 'tb-who', tag));
      line.append(el('span', 'tb-text', text));
      return line;
    });
    if (busy) nodes.push(busyLine);
    log.replaceChildren(...nodes);
    log.scrollTop = log.scrollHeight || 0;
  }

  function send() {
    if (!open || busy) return;
    const text = String(input.value || '').trim();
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
    if (isEscape(e)) {
      e.preventDefault();
      leave();
    } else if ((e.key === 'Enter' || e.code === 'NumpadEnter') && e.target === input) {
      e.preventDefault();
      send();
    }
  }

  // Keys outside the box (e.g. focus fell back to the canvas): swallow the game's keys.
  function onWindowKey(e) {
    if (!open) return;
    if (e.target && typeof panel.contains === 'function' && panel.contains(e.target)) return;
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

  function close() {
    if (!open) return;
    open = false;
    busy = false;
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
        lines = [];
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
      lines.push({ who: mine ? 'you' : 'them', tag: mine ? '' : str(lineName) || name, text: body });
      render();
    },
    setBusy(flag) {
      busy = !!flag && open;
      updateSendable();
      render();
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
  };
}
