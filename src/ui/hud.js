import './styles.css';
import { BAND_LINES } from '../data/days.js';

// All on-screen UI is plain DOM on top of the canvas: the wristband, hints, panels and
// the lights-out blink. Nothing here knows about game rules.

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

const plain = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// `keyLabel(action)` names the key that does something now (the player can change them).
export function createHud(root, { keyLabel = () => 'E' } = {}) {
  const blink = el('div', 'blink');
  const crosshair = el('div', 'crosshair');
  const hint = el('div', 'hint');
  const toast = el('div', 'toast');
  const band = el(
    'div',
    'band',
    `<div class="band-title"><span class="band-name">${BAND_LINES.title}</span><span class="band-clock"></span><span class="band-led"></span></div><div class="band-due"></div><div class="band-line"></div><div class="band-meter"><div class="band-meter-fill"></div></div>`,
  );
  const bandName = band.querySelector('.band-name');
  const bandDue = band.querySelector('.band-due');
  let dueShown = ''; // what the list says now, so that it is only drawn when it changes
  const bandLine = band.querySelector('.band-line');
  const bandClock = band.querySelector('.band-clock');
  const bandMeter = band.querySelector('.band-meter');
  const bandMeterFill = band.querySelector('.band-meter-fill');
  const dim = el('div', 'dim'); // the hallway's lights going low
  const objective = el('div', 'objective');
  let promptText = '';
  let promptKey = ''; // the key it names: the player may change it while it is up
  const prompt = el('div', 'prompt');
  const fade = el('div', 'fade');
  const centerText = el('div', 'center-text');
  const debug = el('div', 'debug');
  debug.style.display = 'none';
  root.append(dim, blink, crosshair, objective, prompt, hint, toast, band, fade, centerText, debug);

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
    // The band dings when an answer in the hallway was right, and only then.
    ding() {
      band.classList.add('ding');
      band.classList.remove('warn');
      hud.setBandLine(BAND_LINES.ding, 900);
      clearTimeout(dingTimer);
      dingTimer = setTimeout(() => band.classList.remove('ding'), 900);
    },
    setBandLine(text, clearAfterMs = 0) {
      bandLine.textContent = text || '';
      clearTimeout(bandTimer);
      if (clearAfterMs) {
        bandTimer = setTimeout(() => {
          bandLine.textContent = '';
          band.classList.remove('warn'); // a warning this line replaced must not stay lit
        }, clearAfterMs);
      }
    },
    setBandWarn(on) {
      band.classList.toggle('warn', !!on);
    },
    // The band blinks red with a message for a moment, then goes quiet again.
    bandWarn(text, ms = 2600) {
      band.classList.add('warn');
      hud.setBandLine(text);
      clearTimeout(bandTimer);
      bandTimer = setTimeout(() => {
        band.classList.remove('warn');
        bandLine.textContent = '';
      }, ms);
    },
    // The time outside, on the band. Red once you are late.
    setClock(text, late = false) {
      bandClock.textContent = text || '';
      bandClock.classList.toggle('late', !!late);
    },
    // The weekday on the band (its own name without one), and the clock beside it.
    setDay(text) {
      const t = text || BAND_LINES.title;
      if (bandName.textContent !== t) bandName.textContent = t;
    },
    // What is still to be done today, and the money: [{ text, at, late }]. Null: nothing.
    setDue(items, money = '') {
      const key = items ? `${money}|${items.map((i) => `${i.text}${i.at}${i.late}`).join('|')}` : '';
      if (key === dueShown) return;
      dueShown = key;
      bandDue.replaceChildren();
      if (!items) return;
      for (const i of items) {
        const row = el('div', i.late ? 'band-row late' : 'band-row');
        row.append(el('span', '', plain(i.text)), el('span', '', plain(i.at)));
        bandDue.append(row);
      }
      if (money) bandDue.append(el('div', 'band-money', plain(money)));
    },
    // The hesitation meter on the band, 0 to 1. Pass null to put it away.
    setMeter(level) {
      const on = level !== null && level !== undefined;
      bandMeter.classList.toggle('show', on);
      const v = on ? Math.max(0, Math.min(1, Number(level) || 0)) : 0;
      bandMeterFill.style.width = `${(v * 100).toFixed(1)}%`;
      bandMeter.classList.toggle('high', v > 0.7);
    },
    // Dim the whole view (0 to 1) without hiding the HUD.
    setDim(alpha) {
      dim.style.opacity = String(Math.max(0, Math.min(1, Number(alpha) || 0)));
    },
    // With nothing to say it fades out with its words still on it, not as an empty box.
    setObjective(text) {
      if (text) objective.textContent = text;
      objective.classList.toggle('show', !!text);
    },
    // "[E] do the thing" under the crosshair, with whichever key does it now.
    setPrompt(text) {
      const key = text ? keyLabel('use') : promptKey;
      if ((text || '') === promptText && key === promptKey) return;
      promptText = text || '';
      promptKey = key;
      if (text) prompt.innerHTML = `<kbd>${plain(key)}</kbd> ${plain(text)}`;
      prompt.classList.toggle('show', !!text);
      crosshair.classList.toggle('on', !!text); // the reticle opens on anything you can use
    },
    // The reticle on its own, for things that have no prompt text.
    setReticle(on) {
      crosshair.classList.toggle('on', !!on || !!promptText);
    },
    get promptText() {
      return promptText;
    },
    get bandVisible() {
      return band.style.visibility !== 'hidden';
    },
    // A flat colour over the whole view (white-out, fade to black).
    setFade(color, alpha) {
      fade.style.background = color;
      fade.style.opacity = String(Math.max(0, Math.min(1, alpha)));
    },
    // `card` is for a title on a black screen (pale capitals); otherwise dark text for a pale one.
    setCenterText(text, alpha = 1, { card = false } = {}) {
      centerText.textContent = text || '';
      centerText.style.opacity = text ? String(alpha) : '0';
      centerText.classList.toggle('card', !!card && !!text);
    },
    setBandVisible(on) {
      band.style.visibility = on ? '' : 'hidden';
    },
    setInGame(on) {
      const show = on ? '' : 'none';
      crosshair.style.display = show;
      band.style.display = show;
      hint.style.display = show;
      objective.style.display = show;
      prompt.style.display = show;
    },
    // Clear everything a walk may have left on screen.
    resetWalkUi() {
      clearTimeout(bandTimer);
      clearTimeout(dingTimer);
      band.classList.remove('warn', 'ding');
      bandLine.textContent = '';
      hud.setObjective('');
      hud.setPrompt('');
      hud.setFade('#000', 0);
      hud.setCenterText('');
      hud.setBlink(0);
      hud.setDim(0);
      hud.setClock('');
      hud.setDue(null);
      hud.setMeter(null);
      hud.setBandVisible(true);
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
    // focus: false leaves the buttons unfocused, so a key the player is still pressing
    // from the game cannot press one by accident.
    showPanel(name, { focus = true } = {}) {
      const p = panels.get(name);
      if (!p) return;
      p.classList.add('show');
      const first = p.querySelector('button');
      if (first && focus) first.focus({ preventScroll: true });
      else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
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

// One line that says how to play, with the keys as they are set now.
export function controlHint(bindings) {
  const k = (action) => `<kbd>${plain(bindings.label(action))}</kbd>`;
  return [
    'Mouse to look',
    `${k('forward')}${k('left')}${k('back')}${k('right')} to move`,
    `${k('run')} run`,
    `${k('crouch')} crawl`,
    `${k('jump')} jump`,
    `${k('use')} or click to use and talk`,
    `${k('use')} inventory`,
    `${k('map')} map`,
    `${k('notes')} notebook`,
    '<kbd>Esc</kbd> close or menu',
  ].join(' · ');
}
