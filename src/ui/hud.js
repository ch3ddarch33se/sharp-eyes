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

export function createHud(root) {
  const blink = el('div', 'blink');
  const crosshair = el('div', 'crosshair');
  const clickToPlay = el('div', 'click-to-play');
  const hint = el('div', 'hint');
  const toast = el('div', 'toast');
  const band = el(
    'div',
    'band',
    `<div class="band-title"><span>${BAND_LINES.title}</span><span class="band-clock"></span><span class="band-led"></span></div><div class="band-line"></div><div class="band-meter"><div class="band-meter-fill"></div></div>`,
  );
  const bandLine = band.querySelector('.band-line');
  const bandClock = band.querySelector('.band-clock');
  const bandMeter = band.querySelector('.band-meter');
  const bandMeterFill = band.querySelector('.band-meter-fill');
  const dim = el('div', 'dim'); // the hallway's lights going low
  const theoBand = el('div', 'band-theo');
  band.append(theoBand);
  const objective = el('div', 'objective');
  let promptText = '';
  const prompt = el('div', 'prompt');
  const choice = el('div', 'choice');
  const fade = el('div', 'fade');
  const centerText = el('div', 'center-text');
  const debug = el('div', 'debug');
  debug.style.display = 'none';
  root.append(dim, blink, crosshair, objective, prompt, choice, hint, toast, band, fade, centerText, clickToPlay, debug);

  const panels = new Map();
  let toastTimer = 0;
  let dingTimer = 0;
  let bandTimer = 0;
  let theoTimer = 0;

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
    // A second, smaller line for Theo's band (his hesitations are his own).
    theoBand(text, ms = 3200) {
      theoBand.textContent = text || '';
      theoBand.classList.toggle('show', !!text);
      clearTimeout(theoTimer);
      if (text && ms) theoTimer = setTimeout(() => theoBand.classList.remove('show'), ms);
    },
    // The time outside, on the band. Red once you are late.
    setClock(text, late = false) {
      bandClock.textContent = text || '';
      bandClock.classList.toggle('late', !!late);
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
    setObjective(text) {
      objective.textContent = text || '';
      objective.classList.toggle('show', !!text);
    },
    // "[E] do the thing" under the crosshair.
    setPrompt(text) {
      promptText = text || '';
      prompt.innerHTML = text ? `<kbd>E</kbd> ${text}` : '';
      prompt.classList.toggle('show', !!text);
      crosshair.classList.toggle('on', !!text); // the reticle opens on anything you can use
    },
    // The reticle on its own, for things that have no prompt text.
    setReticle(on) {
      crosshair.classList.toggle('on', !!on || !!promptText);
    },
    // "Click to play": shown while the game is running but the mouse is not captured.
    setClickToPlay(text) {
      clickToPlay.textContent = text || '';
      clickToPlay.classList.toggle('show', !!text);
    },
    get promptText() {
      return promptText;
    },
    get bandVisible() {
      return band.style.visibility !== 'hidden';
    },
    // The loop-eight choice: two ways to walk, shown side by side. Pass null to hide.
    setChoice(opts) {
      choice.classList.toggle('show', !!opts);
      if (!opts) return;
      choice.innerHTML = '';
      for (const side of [opts.back, opts.forward]) {
        const card = el('div', 'choice-card');
        card.append(el('div', 'choice-label', side.label), el('div', 'choice-note', side.note));
        choice.append(card);
      }
      if (opts.reminder) choice.append(el('div', 'choice-reminder', opts.reminder));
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
      if (!on) clickToPlay.classList.remove('show');
      band.style.display = show;
      hint.style.display = show;
      objective.style.display = show;
      prompt.style.display = show;
      choice.style.display = show;
    },
    // Clear everything a walk may have left on screen.
    resetWalkUi() {
      clearTimeout(bandTimer);
      clearTimeout(theoTimer);
      clearTimeout(dingTimer);
      band.classList.remove('warn', 'ding');
      bandLine.textContent = '';
      theoBand.classList.remove('show');
      hud.setObjective('');
      hud.setPrompt('');
      hud.setChoice(null);
      hud.setFade('#000', 0);
      hud.setCenterText('');
      hud.setBlink(0);
      hud.setDim(0);
      hud.setClock('');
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

export const CONTROL_HINT =
  'Mouse to look · <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows to move · <kbd>Shift</kbd> faster outside · <kbd>E</kbd> or click to use · <kbd>Enter</kbd> talk · <kbd>Esc</kbd> pause';
