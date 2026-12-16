import './notebook.css';
import { NOTEBOOK } from '../data/clues.js';
import { NOTE_TEXT } from '../data/items.js';

// The notebook: five pages of what the player has found, with tabs down the side. The pages
// are worked out by src/game/notebook.js (buildNotebook); this only draws them. Words always
// go in through textContent. It takes its own keys while open (1-5, arrows, Page Up/Down);
// Esc is the caller's, who calls close(). A click outside the book closes it too.

const CLICK_GRACE_MS = 200;
const PAGE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];
const PAD_KEYS = ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5'];
const LINE_PX = 48; // one press of an arrow key

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}

// One entry of a page, as elements.
// `mark` is the key of the entry to mark as new; the marked element is handed to `onMark`.
function entryNode(e, mark, onMark) {
  if (e.kind === 'question') {
    const box = el('section', 'nb-q');
    box.append(el('h3', 'nb-ask', e.ask));
    const ul = el('ul', 'nb-notes');
    for (const n of e.notes) {
      const li = el('li', n.plan ? 'nb-note nb-plan' : 'nb-note', n.text);
      if (n.key === mark) onMark(li);
      ul.append(li);
    }
    box.append(ul);
    box.append(el('p', e.done ? 'nb-tail nb-done' : 'nb-tail', e.tail));
    return box;
  }
  if (e.kind === 'number') {
    const box = el('div', 'nb-num');
    box.append(el('div', 'nb-digits', e.digits));
    if (e.name) box.append(el('div', 'nb-numname', e.name));
    return box;
  }
  if (e.kind === 'person') {
    const box = el('div', 'nb-item nb-person');
    box.append(el('h4', 'nb-name', e.name));
    const ul = el('ul', 'nb-facts');
    for (const f of e.facts) ul.append(el('li', 'nb-fact', f));
    box.append(ul);
    return box;
  }
  if (e.kind === 'item') {
    const box = el('div', 'nb-item nb-thing');
    const h = el('h4', 'nb-name', e.name);
    if (e.count) h.append(el('span', 'nb-count', ` ${e.count}`));
    box.append(h);
    if (e.note) box.append(el('p', 'nb-text', e.note));
    return box;
  }
  const box = el('div', 'nb-item');
  if (e.name) box.append(el('h4', 'nb-name', e.name));
  if (e.text) box.append(el('p', 'nb-text', e.text));
  return box;
}

export function createNotebook(root) {
  let layer = null;
  let body = null;
  let tabs = [];
  let heading = null;
  let pages = [];
  let page = 0;
  let current = null;
  let openedAt = 0;
  // The newest entry of each page is marked once: the first time it is shown.
  const marked = new Set();
  let markedNow = new Set();

  function draw() {
    if (!layer) return;
    const p = pages[page];
    tabs.forEach((t, i) => {
      t.className = i === page ? 'nb-tab nb-on' : 'nb-tab';
      t.setAttribute('aria-selected', i === page ? 'true' : 'false');
    });
    heading.textContent = p ? p.tab : '';
    const nodes = [];
    if (p && p.head) nodes.push(el('p', 'nb-head-line', p.head));
    let fresh = null;
    if (!p || !p.entries.length) nodes.push(el('p', 'nb-empty', p ? p.empty : NOTEBOOK.empty));
    else {
      const markKey = p.newest && (!marked.has(p.newest) || markedNow.has(p.newest)) ? p.newest : '';
      if (markKey) markedNow.add(markKey);
      // The mark goes on the note itself when it is a clue under a question.
      const onMark = (target) => {
        target.classList.add('nb-new');
        // Beside the name when there is one, else at the end of the line.
        const name = target.children && target.children[0];
        const at = name && name.classList && name.classList.contains('nb-name') ? name : target;
        at.append(el('span', 'nb-mark', NOTE_TEXT.isNew));
        fresh = target;
      };
      for (const e of p.entries) {
        const node = entryNode(e, markKey, onMark);
        if (e.key === markKey) onMark(node);
        nodes.push(node);
      }
    }
    body.replaceChildren(...nodes);
    body.scrollTop = 0;
    // Bring the newest into sight on a long page.
    if (fresh && typeof fresh.scrollIntoView === 'function') {
      try {
        fresh.scrollIntoView({ block: 'nearest' });
      } catch {
        // an old browser: the top of the page will do
      }
    }
  }

  function setPage(i) {
    if (!pages.length) return;
    const n = ((i % pages.length) + pages.length) % pages.length;
    if (n === page && layer) return;
    page = n;
    draw();
  }

  function scrollBy(px) {
    if (body) body.scrollTop = Math.max(0, (body.scrollTop || 0) + px);
  }

  function onKey(e) {
    if (!current || e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    let i = PAGE_KEYS.indexOf(code);
    if (i < 0) i = PAD_KEYS.indexOf(code);
    let handled = true;
    if (i >= 0) setPage(i);
    else if (code === 'ArrowRight' || code === 'KeyD') setPage(page + 1);
    else if (code === 'ArrowLeft' || code === 'KeyA') setPage(page - 1);
    else if (code === 'ArrowDown' || code === 'KeyS') scrollBy(LINE_PX);
    else if (code === 'ArrowUp' || code === 'KeyW') scrollBy(-LINE_PX);
    else if (code === 'PageDown' || code === 'Space') scrollBy((body && body.clientHeight) * 0.85 || 300);
    else if (code === 'PageUp') scrollBy(-((body && body.clientHeight) * 0.85 || 300));
    else if (code === 'Home') scrollBy(-1e6);
    else if (code === 'End') scrollBy(1e6);
    else handled = false;
    if (!handled) return;
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
  }

  function onLayerClick(e) {
    if (now() - openedAt < CLICK_GRACE_MS) return;
    if (e && e.target === layer) close();
  }

  function unmount() {
    const was = current;
    if (layer) {
      layer.remove();
      if (typeof window !== 'undefined') window.removeEventListener('keydown', onKey, true);
    }
    for (const k of markedNow) marked.add(k);
    markedNow = new Set();
    layer = null;
    body = null;
    tabs = [];
    current = null;
    return was;
  }

  function finish(was) {
    if (was && typeof was.onClose === 'function') was.onClose();
  }

  function close() {
    finish(unmount());
  }

  function open(opts = {}) {
    finish(unmount());
    if (layer) finish(unmount());
    current = opts;
    pages = Array.isArray(opts.data) ? opts.data : [];
    const want = typeof opts.page === 'number' ? opts.page : pages.findIndex((p) => p.id === opts.page);
    page = want >= 0 && want < pages.length ? want : 0;
    openedAt = now();

    layer = el('div', 'nb-layer');
    const book = el('div', 'nb-book');
    const sheet = el('div', 'nb-sheet');
    const head = el('div', 'nb-head');
    head.append(el('span', 'nb-title', NOTEBOOK.title));
    heading = el('h2', 'nb-pagename', '');
    head.append(heading);
    sheet.append(head);
    body = el('div', 'nb-body');
    sheet.append(body);
    const foot = el('div', 'nb-foot');
    foot.append(el('span', '', NOTE_TEXT.pages));
    foot.append(el('span', '', `${opts.keys || 'Esc'}`));
    sheet.append(foot);
    book.append(sheet);

    const strip = el('div', 'nb-tabs');
    strip.setAttribute('role', 'tablist');
    tabs = pages.map((p, i) => {
      const t = el('button', 'nb-tab');
      t.setAttribute('role', 'tab');
      t.append(el('span', 'nb-tabkey', String(i + 1)));
      t.append(el('span', 'nb-tabname', p.tab));
      t.addEventListener('click', (ev) => {
        ev.stopPropagation?.();
        setPage(i);
      });
      strip.append(t);
      return t;
    });
    book.append(strip);
    layer.append(book);
    layer.addEventListener('click', onLayerClick);
    if (root && root.append) root.append(layer);
    if (typeof window !== 'undefined') window.addEventListener('keydown', onKey, true);
    draw();
  }

  return {
    open,
    close,
    setPage,
    get page() {
      return pages[page] ? pages[page].id : '';
    },
    get isOpen() {
      return current !== null;
    },
  };
}
