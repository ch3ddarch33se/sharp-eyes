import './reader.css';

// A close-up of anything the player reads in the world: a note, a notice, a plaque.
// Drawn in CSS only; the words always go in through textContent. The only input it
// takes itself is a click or tap anywhere, which closes it; keys are the caller's job.

const KINDS = ['note', 'paper', 'old', 'plaque', 'poster', 'screen', 'sign', 'wall', 'look'];
// The click that opened it must not also close it.
const CLICK_GRACE_MS = 200;

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}

function addLines(parent, lines, className) {
  for (const line of [].concat(lines)) {
    if (line == null) continue;
    // An empty string is a gap between paragraphs.
    parent.append(String(line) === '' ? el('div', 'rd-gap') : el('p', className, line));
  }
}

function build(item) {
  const kind = KINDS.includes(item.kind) ? item.kind : 'paper';
  const obj = el('div', `rd-obj rd-${kind}`);
  if (item.canvas && item.canvas.nodeName === 'CANVAS') {
    obj.classList.add('rd-has-canvas');
    item.canvas.classList.add('rd-canvas');
    obj.append(item.canvas);
  } else {
    // The scroller sits inside the object so long text scrolls without losing the look.
    const body = el('div', 'rd-body');
    if (item.title) body.append(el('h2', 'rd-title', item.title));
    if (item.lines) addLines(body, item.lines, 'rd-line');
    if (item.small && item.small.length) {
      const small = el('div', 'rd-small');
      addLines(small, item.small, 'rd-small-line');
      body.append(small);
    }
    obj.append(body);
  }
  return obj;
}

export function createReader(root) {
  let layer = null;
  let current = null;
  let openedAt = 0;

  function onClick() {
    if (now() - openedAt < CLICK_GRACE_MS) return;
    close();
  }

  // Takes the layer down and hands back the item it showed, without calling anything.
  function unmount() {
    const was = current;
    if (layer) {
      layer.removeEventListener('click', onClick);
      layer.remove();
    }
    layer = null;
    current = null;
    return was;
  }

  function finish(was) {
    if (was && typeof was.onClose === 'function') was.onClose();
  }

  function close() {
    finish(unmount());
  }

  function open(item) {
    if (!item) return;
    // The old item's onClose runs before the new one is up, so a close() from inside it
    // cannot take the new item down.
    finish(unmount());
    // The old onClose may itself have opened something: replace that too, or its layer
    // would be left on screen with nothing pointing at it.
    if (layer) finish(unmount());
    current = item;
    openedAt = now();
    layer = el('div', 'rd-layer');
    layer.append(build(item));
    layer.append(el('div', 'rd-keys', `${item.keys || 'Esc'} to close`));
    layer.addEventListener('click', onClick);
    if (root && root.append) root.append(layer);
  }

  return {
    open,
    close,
    get isOpen() {
      return current !== null;
    },
    get item() {
      return current;
    },
  };
}
