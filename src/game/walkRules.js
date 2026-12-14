// The numbers behind the morning walk: the hesitation meter, the clock, the hallway's
// offer, and how a walk becomes a percentile and a line on the tax bill.
// Pure functions and small state machines, tested with `npm test`. The values they are
// given live in src/data/days.js.

const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// The hesitation meter on the wristband. Standing still fills it; walking empties it.
// When it fills the band notes a hesitation and the meter starts again.
export function createHesitation({ fillSeconds = 5, drainSeconds = 7, restSeconds = 1.5 } = {}) {
  const fill = 1 / Math.max(0.1, num(fillSeconds, 5));
  const drain = 1 / Math.max(0.1, num(drainSeconds, 7));
  let level = 0;
  let count = 0;
  let rest = 0; // a short pause after a hesitation is noted, so two cannot land at once

  function note() {
    count += 1;
    level = 0;
    rest = restSeconds;
    return true;
  }

  return {
    get level() {
      return level;
    },
    get count() {
      return count;
    },
    // Call every frame. Returns true on the frame a hesitation is noted.
    update(dt, { moving = false, active = true } = {}) {
      const step = clamp(num(dt), 0, 0.25);
      if (rest > 0) {
        rest = Math.max(0, rest - step);
        return false;
      }
      if (!active) {
        level = Math.max(0, level - drain * step);
        return false;
      }
      level = moving ? Math.max(0, level - drain * step) : level + fill * step;
      return level >= 1 ? note() : false;
    },
    // A sudden jump (looking a walker in the face). Returns true if that noted a hesitation.
    spike(amount) {
      if (rest > 0) return false;
      level += Math.max(0, num(amount));
      return level >= 1 ? note() : false;
    },
    reset() {
      level = 0;
      count = 0;
      rest = 0;
    },
  };
}

// The time outside after walking `loops` loops, as HH:MM, and how late that is.
export function clockAfter(loops, { startMinutes = 460, bellMinutes = 480, minutesPerLoop = 1 } = {}) {
  const n = Math.max(0, Math.floor(num(loops)));
  const now = num(startMinutes, 460) + n * num(minutesPerLoop, 1);
  const wrapped = ((Math.round(now) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  const late = Math.max(0, Math.round(now - num(bellMinutes, 480)));
  return { text: `${hh}:${mm}`, lateMinutes: late, late: late > 0 };
}

// How likely the hallway is to offer a false exit on the next loop.
export function falseExitChance({ resets = 0, hesitations = 0 } = {}, rule = {}) {
  const r = Math.max(0, Math.floor(num(resets)));
  const h = Math.max(0, Math.floor(num(hesitations)));
  const afterResets = num(rule.afterResets, Infinity);
  const afterHesitations = num(rule.afterHesitations, Infinity);
  if (r < afterResets && h < afterHesitations) return 0;
  const p = num(rule.base) + num(rule.perReset) * r + num(rule.perHesitation) * h;
  return clamp(p, 0, num(rule.most, 1));
}

// A walk as a percentile, 1 to 99.
export function walkPercentile({ resets = 0, hesitations = 0, lateMinutes = 0 } = {}, scoring = {}) {
  const count = (v) => Math.max(0, Math.floor(num(v)));
  const raw =
    num(scoring.best, 99) -
    num(scoring.perReset, 8) * count(resets) -
    num(scoring.perHesitation, 4) * count(hesitations) -
    num(scoring.perLateMinute, 2) * count(lateMinutes);
  return clamp(Math.round(raw), num(scoring.worst, 1), num(scoring.best, 99));
}

// The household contribution, in percent, for a percentile. The scale is pinned to the
// one figure Draft 3 gives (71st percentile: +18%); a perfect walk pays almost nothing.
export function contributionPercent(percentile, scoring = {}) {
  const at = scoring.contributionAt || { percentile: 71, percent: 18 };
  const p = clamp(num(percentile, 99), 1, 99);
  const perPoint = num(at.percent, 18) / Math.max(1, 100 - num(at.percentile, 71));
  return Math.max(0, Math.round((100 - p) * perPoint));
}

// "+18" / "+0": the bill always prints a sign.
export function signed(n) {
  const v = Math.round(num(n));
  return v < 0 ? `${v}` : `+${v}`;
}

export function fill(template, values) {
  return String(template).replace(/\{(\w+)\}/g, (m, key) => (key in values ? String(values[key]) : m));
}

// The lines of the exit screen for one walk, top to bottom.
export function exitScreenLines({ percentile, ordinal, hesitations = 0, lateMinutes = 0, carryingNotes = false, number, trialLine }, lines) {
  const out = [fill(lines.citizen, { number, percentile: ordinal || percentile })];
  if (hesitations > 0) out.push(lines.hesitation);
  if (lateMinutes > 0) out.push(fill(lines.late, { minutes: lateMinutes }));
  if (carryingNotes) out.push(lines.notes);
  if (trialLine) out.push(trialLine);
  return out;
}

// Which note is on the bill at home, given how the walk went.
// `notes` is a list of { when, text }; the first that applies wins.
export function familyNote({ percent = 0, hesitations = 0, lateMinutes = 0 } = {}, notes = [], rules = {}) {
  const tests = {
    late: lateMinutes > 0,
    high: percent >= num(rules.highPercent, 12),
    hesitation: hesitations > 0,
    low: percent <= num(rules.lowPercent, 3),
    otherwise: true,
  };
  const hit = notes.find((n) => n && tests[n.when]);
  return hit ? hit.text : '';
}
