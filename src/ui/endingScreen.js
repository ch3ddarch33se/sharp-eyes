import './endingScreen.css';
import { endingCard, ENDING_SCREEN } from '../data/endings.js';

// The card after an ending: black, quiet, readable from the back of a room. The title, a few
// lines, which ending this is, a row of twelve small doors with the found ones lit, and two
// buttons. Mouse or keyboard: arrows or Tab move between the buttons, Enter / Space / E press.
//
//   show({ id, found, total, isNew, facts, onAgain, onTitle })
//     found   ending ids this player has seen (this one is counted either way)
//     total   how many there are (defaults to all of them)
//     isNew   true the first time this ending is seen
//   hide()

const LINE_STEP_MS = 900; // the lines come up one after another
const KEY_GRACE_MS = 900; // keys held from skipping the scene do not press a button
const PRESS = new Set(['Enter', 'NumpadEnter', 'Space', 'KeyE']);
const MOVE = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab']);

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

export function createEndingScreen(root) {
  let node = null;
  let buttons = [];
  let focus = 0;
  let shownAt = 0;
  let timers = [];
  let pressed = false;

  function clearTimers() {
    for (const t of timers) clearTimeout(t);
    timers = [];
  }

  function setFocus(i) {
    if (!buttons.length) return;
    focus = (i + buttons.length) % buttons.length;
    buttons[focus].focus({ preventScroll: true });
  }

  function press(fn) {
    if (pressed) return;
    pressed = true;
    if (typeof fn === 'function') fn();
  }

  function onKey(e) {
    if (!node) return;
    if (!PRESS.has(e.code) && !MOVE.has(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat || performance.now() - shownAt < KEY_GRACE_MS) return;
    if (MOVE.has(e.code)) {
      const back = e.code === 'ArrowLeft' || e.code === 'ArrowUp' || (e.code === 'Tab' && e.shiftKey);
      setFocus(focus + (back ? -1 : 1));
      return;
    }
    buttons[focus]?.click();
  }

  function hide() {
    clearTimers();
    window.removeEventListener('keydown', onKey, true);
    if (node) node.remove();
    node = null;
    buttons = [];
  }

  function show({ id, found = [], total, isNew = false, facts = {}, onAgain, onTitle } = {}) {
    hide();
    const card = endingCard({ id, found, facts });
    if (!card) return false;
    pressed = false;
    shownAt = performance.now();

    node = el('div', `ending-screen kind-${card.kind}`);
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-label', card.title);
    const box = el('div', 'ending-box');

    const head = el('div', 'ending-counter', card.counter);
    if (isNew) head.append(el('span', 'ending-new', ENDING_SCREEN.isNew));
    box.append(head);
    box.append(el('h1', 'ending-title', card.title));

    const list = el('div', 'ending-lines');
    card.lines.forEach((line, i) => {
      const row = el('p', 'ending-line', line);
      list.append(row);
      timers.push(setTimeout(() => row.classList.add('show'), 500 + i * LINE_STEP_MS));
    });
    box.append(list);

    // Twelve little doors; the found ones are lit, this one is open.
    const row = el('div', 'ending-doors');
    for (const d of card.doors) {
      const door = el('div', `ending-door kind-${d.kind}${d.lit ? ' lit' : ''}${d.current ? ' current' : ''}`);
      door.setAttribute('aria-hidden', 'true');
      if (!d.lit) door.textContent = ENDING_SCREEN.unknown;
      row.append(door);
    }
    box.append(row);
    const n = Number.isFinite(total) && total > 0 ? Math.round(total) : card.doors.length;
    box.append(el('div', 'ending-tally', ENDING_SCREEN.found.replace('{found}', card.doors.filter((d) => d.lit).length).replace('{total}', n)));

    const bar = el('div', 'ending-buttons');
    const again = el('button', 'ending-button', ENDING_SCREEN.again);
    const title = el('button', 'ending-button quiet', ENDING_SCREEN.title);
    for (const [b, fn] of [[again, onAgain], [title, onTitle]]) {
      b.type = 'button';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        press(fn);
      });
      b.addEventListener('mouseenter', () => setFocus(buttons.indexOf(b)));
      bar.append(b);
    }
    buttons = [again, title];
    box.append(bar);
    timers.push(setTimeout(() => bar.classList.add('show'), 500 + card.lines.length * LINE_STEP_MS));

    node.append(box);
    (root || document.body).append(node);
    window.addEventListener('keydown', onKey, true); // first, so the game never sees these keys
    setFocus(0);
    return true;
  }

  return {
    show,
    hide,
    get isOpen() {
      return node !== null;
    },
  };
}
