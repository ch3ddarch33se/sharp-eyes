import './styles.css';

// All on-screen UI is plain DOM on top of the canvas: the wristband, hints, panels and
// the lights-out blink. Nothing here knows about game rules.

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

export function createHud(root) {
  const blink = el('div', 'blink');
  const crosshair = el('div', 'crosshair');
  const hint = el('div', 'hint');
  const toast = el('div', 'toast');
  const band = el(
    'div',
    'band',
    '<div class="band-title"><span>CIVIC BAND</span><span class="band-led"></span></div><div class="band-line"></div>',
  );
  const bandLine = band.querySelector('.band-line');
  const debug = el('div', 'debug');
  debug.style.display = 'none';
  root.append(blink, crosshair, hint, toast, band, debug);

  const panels = new Map();
  let toastTimer = 0;
  let dingTimer = 0;
  let bandTimer = 0;

  const hud = {
    root,
    setBlink(darkness) {
      blink.style.opacity = String(Math.max(0, Math.min(1, darkness)));
    },
    setHint(html) {
      hint.innerHTML = html || '';
      hint.style.opacity = html ? '1' : '0';
    },
    toast(text, ms = 3200) {
      toast.textContent = text;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
    },
    // The band dings on every turn, right or wrong.
    ding() {
      band.classList.add('ding');
      hud.setBandLine('DING', 900);
      clearTimeout(dingTimer);
      dingTimer = setTimeout(() => band.classList.remove('ding'), 900);
    },
    setBandLine(text, clearAfterMs = 0) {
      bandLine.textContent = text || '';
      clearTimeout(bandTimer);
      if (clearAfterMs) bandTimer = setTimeout(() => (bandLine.textContent = ''), clearAfterMs);
    },
    setBandWarn(on) {
      band.classList.toggle('warn', !!on);
    },
    setInGame(on) {
      const show = on ? '' : 'none';
      crosshair.style.display = show;
      band.style.display = show;
      hint.style.display = show;
    },
    // Panels: named full-screen overlays with a title, body text and buttons.
    panel(name, { title = '', body = '', buttons = [] } = {}) {
      let p = panels.get(name);
      if (!p) {
        p = el('div', 'panel');
        p.dataset.panel = name;
        root.append(p);
        panels.set(name, p);
      }
      p.innerHTML = '';
      const box = el('div', 'panel-box');
      if (title) box.append(el('h1', '', title));
      for (const line of [].concat(body)) box.append(el('p', '', line));
      buttons.forEach(({ label, onClick, ghost }) => {
        const b = el('button', ghost ? 'btn ghost' : 'btn', label);
        b.type = 'button';
        b.addEventListener('click', onClick);
        box.append(b);
      });
      p.append(box);
      return p;
    },
    showPanel(name) {
      const p = panels.get(name);
      if (!p) return;
      p.classList.add('show');
      const first = p.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    },
    hidePanel(name) {
      const p = panels.get(name);
      if (p) p.classList.remove('show');
    },
    isPanelOpen(name) {
      const p = panels.get(name);
      return !!p && p.classList.contains('show');
    },
    setDebug(text) {
      debug.style.display = text ? '' : 'none';
      debug.textContent = text || '';
    },
  };

  hud.setInGame(false);
  return hud;
}

export const CONTROL_HINT =
  '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows to move · mouse to look · <kbd>E</kbd> interact · <kbd>Esc</kbd> pause';
