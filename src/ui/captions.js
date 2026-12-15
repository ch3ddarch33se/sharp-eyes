import './captions.css';

// Captions: the story's words at the bottom of the screen.
//
// Two ways to show a line:
//   caption(line)        plays while the player keeps walking; lines queue up.
//   say(lines, done)     a scene: the caller freezes movement, lines advance with
//                        E / click / Enter / Space, or by themselves after reading time.
//
// A "line" is { text, kind, speaker } as stored in the data files. Text is shown exactly
// as given; nothing here edits words.

const READ_BASE = 0.8; // seconds
const READ_PER_CHAR = 0.05; // about 240 words a minute
const HELD_EXTRA = 1.15; // a held line waits a little longer before it moves on by itself
const HURRY_PER_CHAR = 0.045; // the fastest a story line may go when more are waiting
const MIN_SHOWN = 0.35; // a line cannot be skipped faster than this

const readTime = (text) => Math.max(2.0, READ_BASE + text.length * READ_PER_CHAR);

export function createCaptions(root, { keyLabel = () => 'E' } = {}) {
  const box = document.createElement('div');
  box.className = 'cap';
  box.innerHTML = '<div class="cap-speaker"></div><div class="cap-text"></div><div class="cap-next"></div>';
  root.append(box);
  const speakerEl = box.querySelector('.cap-speaker');
  const textEl = box.querySelector('.cap-text');
  const nextEl = box.querySelector('.cap-next');

  const queue = []; // { line, blocking, done }
  let current = null;
  let shownFor = 0;
  let duration = 0;
  const lineListeners = [];

  function show(item) {
    current = item;
    shownFor = 0;
    duration = readTime(item.line.text) * (item.blocking ? HELD_EXTRA : 1);
    const { text, kind = 'narration', speaker = '' } = item.line;
    box.className = `cap show ${kind}${item.blocking ? ' blocking' : ''}`;
    speakerEl.textContent = kind === 'dialogue' ? speaker.toUpperCase() : '';
    textEl.textContent = text;
    nextEl.textContent = `${keyLabel('use')} ▸`;
    for (const fn of lineListeners) fn(item.line);
  }

  function next() {
    const finished = current;
    current = null;
    if (queue.length) show(queue.shift());
    else box.className = 'cap';
    if (finished && finished.done) finished.done();
  }

  const api = {
    // Called once for every line as it appears (used to record which lines were shown).
    onLine(fn) {
      if (typeof fn === 'function') lineListeners.push(fn);
    },
    // `urgent` lines (something the player is looking at right now) jump the queue of
    // walking captions; the line on screen is cut short rather than dropped.
    caption(line, { urgent = false } = {}) {
      if (!line || !line.text) return;
      const item = { line, blocking: false };
      if (urgent) {
        let at = 0;
        while (at < queue.length && queue[at].urgent) at += 1;
        item.urgent = true;
        queue.splice(at, 0, item);
        if (current && !current.blocking) duration = Math.min(duration, Math.max(shownFor + 0.2, 1.3));
      } else {
        queue.push(item);
      }
      if (!current) show(queue.shift());
    },
    // Show lines one after another; `done` runs when the last one is dismissed.
    say(lines, done) {
      const list = [].concat(lines).filter((l) => l && l.text);
      if (!list.length) {
        if (done) done();
        return;
      }
      list.forEach((line, i) => queue.push({ line, blocking: true, done: i === list.length - 1 ? done : null }));
      if (!current) show(queue.shift());
    },
    // Player pressed E / click / Enter / Space. Returns true if a line was dismissed.
    advance() {
      if (!current || !current.blocking || shownFor < MIN_SHOWN) return false;
      next();
      return true;
    },
    // Is this line on screen or waiting its turn?
    has(id) {
      return !!id && ((current && current.line.id === id) || queue.some((q) => q.line.id === id));
    },
    get busy() {
      return !!current || queue.length > 0;
    },
    get blocking() {
      return !!(current && current.blocking) || queue.some((q) => q.blocking);
    },
    update(dt) {
      if (!current) return;
      shownFor += dt;
      // Walking captions hurry up when more are waiting, so the words keep pace with the walk.
      // A story line still gets time to be read; only hints step aside quickly.
      let limit = duration;
      if (!current.blocking && queue.length) {
        const least = current.line.kind === 'hint' ? 1.9 : Math.max(1.9, current.line.text.length * HURRY_PER_CHAR);
        limit = Math.min(duration, least);
      }
      if (shownFor >= limit) next();
    },
    clear() {
      queue.length = 0;
      current = null;
      box.className = 'cap';
    },
  };
  return api;
}
