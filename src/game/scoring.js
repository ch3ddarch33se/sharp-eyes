// End-of-walk scores. Pure numbers so the story beats can be tested without a browser.

// Bad input (NaN, Infinity, negatives, strings) counts as nothing happened.
function count(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function clamp(n) {
  return Math.max(1, Math.min(99, Math.round(n)));
}

// A perfect walk is fixed by the story at Daniel 99, Theo 71.
export function computeScore(opts) {
  // Destructure inside so computeScore(null) does not throw.
  const { resets = 0, hesitations = 0, walkSeconds = 0, reported = false } = opts || {};
  const r = Math.floor(count(resets));
  const h = Math.floor(count(hesitations));
  const s = count(walkSeconds);
  let raw = 99 - 9 * r - 3 * Math.max(0, h - 1) - Math.floor(Math.max(0, s - 300) / 20);
  if (reported === true) raw -= 25;
  const daniel = clamp(raw);
  const theo = clamp(daniel - (reported === true ? 55 : 28));
  return { daniel, theo };
}

export function ordinal(n) {
  const v = Math.floor(count(n));
  const mod100 = v % 100;
  let suffix = 'TH';
  if (mod100 < 11 || mod100 > 13) {
    const mod10 = v % 10;
    if (mod10 === 1) suffix = 'ST';
    else if (mod10 === 2) suffix = 'ND';
    else if (mod10 === 3) suffix = 'RD';
  }
  return `${v}${suffix}`;
}
