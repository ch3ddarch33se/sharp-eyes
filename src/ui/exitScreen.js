import './exitScreen.css';

// The results terminal the exit door slides open onto. Lines type on one at a time;
// the caller builds the text, this only paces and shows it.

const LINE_MS = 900;
const TICK_MS = 30;
const TYPE_MS = 450; // each line finishes typing well before the next starts
const KEYS = new Set(['Enter', 'NumpadEnter', 'Space', 'KeyE']);

export function createExitScreen(root) {
  let node = null;
  let rows = [];
  let lines = [];
  let footerText = '';
  let label = 'CONTINUE';
  let onDone = null;
  let timer = 0;
  let index = 0; // line being typed
  let elapsed = 0; // ms since that line started
  let finished = false;
  let continued = false;

  function clearTimer() {
    clearInterval(timer);
    timer = 0;
  }

  function finish() {
    if (finished) return;
    finished = true;
    clearTimer();
    for (let i = 0; i < rows.length; i++) rows[i].textContent = lines[i];
    const tail = document.createElement('div');
    tail.className = 'exit-tail';
    if (footerText) {
      const foot = document.createElement('div');
      foot.className = 'exit-footer';
      foot.textContent = footerText;
      tail.append(foot);
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'exit-button';
    btn.textContent = label;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      proceed();
    });
    tail.append(btn);
    node.append(tail);
    btn.focus({ preventScroll: true });
  }

  function proceed() {
    if (!finished) return finish();
    if (continued) return;
    continued = true;
    const cb = onDone;
    if (typeof cb === 'function') cb();
  }

  function tick() {
    elapsed += TICK_MS;
    const text = lines[index];
    const shown = Math.min(text.length, Math.ceil((elapsed / TYPE_MS) * text.length));
    rows[index].textContent = text.slice(0, shown);
    rows[index].classList.add('typing');
    if (elapsed < LINE_MS && !(index === lines.length - 1 && shown >= text.length)) return;
    rows[index].textContent = text;
    rows[index].classList.remove('typing');
    index += 1;
    elapsed = 0;
    if (index >= lines.length) finish();
  }

  function onKey(e) {
    if (!node || !KEYS.has(e.code) || e.repeat) return;
    e.preventDefault();
    e.stopPropagation();
    proceed();
  }

  function hide() {
    clearTimer();
    window.removeEventListener('keydown', onKey, true);
    if (node) node.remove();
    node = null;
    rows = [];
  }

  function show({ lines: newLines, footer = '', buttonLabel = 'CONTINUE', onContinue } = {}) {
    hide();
    lines = Array.isArray(newLines) ? newLines.map((l) => String(l ?? '')) : [];
    footerText = String(footer ?? '');
    label = String(buttonLabel ?? 'CONTINUE');
    onDone = onContinue;
    index = 0;
    elapsed = 0;
    finished = false;
    continued = false;

    node = document.createElement('div');
    node.className = 'exit-screen';
    const body = document.createElement('div');
    body.className = 'exit-lines';
    rows = lines.map(() => {
      const row = document.createElement('div');
      row.className = 'exit-line';
      body.append(row);
      return row;
    });
    node.append(body);
    node.addEventListener('click', proceed);
    (root || document.body).append(node);
    // Capture phase so the game's own key handlers never see these presses.
    window.addEventListener('keydown', onKey, true);
    if (lines.length) timer = setInterval(tick, TICK_MS);
    else finish();
  }

  return {
    show,
    hide,
    get isOpen() {
      return node !== null;
    },
  };
}
