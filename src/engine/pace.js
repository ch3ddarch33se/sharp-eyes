// How much to draw, so that the picture keeps moving. Pure: frame times in, a step out, so it can
// be tested without a screen.
//
// A step is { quality, ratio }: 'high' has shadows and the fine surfaces, 'low' has neither, and
// `ratio` is how many pixels are drawn for each one of the page's. On most computers that lag it
// is the pixels: a MacBook's screen has four for each one of the page. So the steps first draw
// fewer of them, which is hard to see, and only then take the shadows away.

const RATIOS = { high: [2, 1.6, 1.3, 1], low: [1.3, 1, 0.8, 0.64, 0.5] };
export const MOST_PIXELS = 4.2e6; // never more than this many by itself: a 5K screen has fifteen million

export function stepsFor(dpr = 1, width = 1280, height = 720) {
  const cap = Math.min(Math.max(0.5, dpr), Math.max(1, Math.sqrt(MOST_PIXELS / Math.max(1, width * height))));
  const steps = [];
  for (const quality of ['high', 'low']) {
    let last = Infinity;
    for (const r of RATIOS[quality]) {
      const ratio = Math.round(Math.min(r, cap) * 100) / 100;
      if (ratio > last * 0.92) continue; // as good as the one before
      steps.push({ quality, ratio });
      last = ratio;
    }
  }
  return steps;
}

// What the graphics chip calls itself, if the browser says: 'none' (it is all done by the
// processor), 'weak' (built into an older laptop) or '' (good enough, or not known).
export function chipOf(name = '') {
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) return 'none';
  if (/\barc\b|apple m\d|apple gpu|geforce|radeon (rx|pro)|quadro|rtx|gtx/i.test(name)) return '';
  if (/intel|\bu?hd graphics|iris|mali|adreno|powervr|videocore|radeon.*(graphics|r\d|hd)/i.test(name)) return 'weak';
  return '';
}

// Where to begin on a computer not seen before.
export function firstStep(steps, chip = '') {
  if (chip === 'none') return steps.length - 1;
  if (chip === 'weak') return Math.max(0, steps.findIndex((s) => s.quality === 'low'));
  return 0;
}

const SLOW = 1 / 50; // seconds a frame, on average: slower than this can be felt
const CRAWL = 1 / 26; // and this is two steps' worth
const SMOOTH = 1 / 57;
const LOOK = 1; // seconds looked at together
const SETTLE = 1.5; // after a start or a change: shaders compile, textures upload
const CLIMB = 25; // seconds of smooth running before one step up is tried, once each
const GAIN = 0.94; // a step down that does not bring the time under this share of it did nothing

export function createPace(steps, { at = 0 } = {}) {
  let step = Math.max(0, Math.min(steps.length - 1, at));
  let settle = SETTLE;
  let time = 0;
  let frames = 0;
  let longest = 0;
  let crawling = 0; // very long frames in a row
  let slow = 0; // looks in a row that were too slow
  let smooth = 0; // seconds
  let ceiling = 0; // the best step worth trying
  let average = 1 / 60;
  let before = 0; // the average the last step down was meant to cure, 0 when there was none
  let from = step; // where the stepping down began
  let useless = 0; // steps down in a row that did nothing
  let given = false; // it is not us: the browser or the battery holds the frames back

  function go(to) {
    step = Math.max(0, Math.min(steps.length - 1, to));
    settle = SETTLE;
    time = frames = longest = slow = smooth = 0;
    return true;
  }

  return {
    steps,
    get step() {
      return step;
    },
    get now() {
      return steps[step];
    },
    get average() {
      return average;
    },
    get settled() {
      return given;
    },
    // Call once per frame with the real frame time. True when `now` has changed.
    frame(dt) {
      if (!(dt > 0) || dt > 4) return false;
      // One very long frame is a tab that was hidden. One after another is a computer that can
      // hardly draw this at all: straight to the least there is.
      if (dt > 0.4) {
        crawling += 1;
        if (crawling < 4 || step === steps.length - 1) return false;
        crawling = 0;
        ceiling = step + 1;
        return go(steps.length - 1);
      }
      crawling = 0;
      if (settle > 0) {
        settle -= dt;
        return false;
      }
      time += dt;
      frames += 1;
      longest = Math.max(longest, dt);
      if (time < LOOK) return false;
      // One hitch in a second is a hitch; the rest says how fast this computer is.
      average = frames > 4 ? (time - longest) / (frames - 1) : time / frames;
      time = frames = longest = 0;
      if (given) return false;
      if (average > SLOW) {
        smooth = 0;
        slow += 1;
        if (slow < 2) return false;
        useless = before && average > before * GAIN ? useless + 1 : 0;
        if (before === 0) from = step;
        // A steady 30 that nothing changes is what browsers do on purpose to save a battery.
        if (useless >= 2 && Math.abs(average - 1 / 30) < 0.0012) {
          given = true;
          before = 0;
          return go(from);
        }
        if (step === steps.length - 1) {
          slow = 0;
          return false;
        }
        before = average;
        ceiling = step + 1;
        // Fewer pixels did not help: then it is the number of things, and 'low' has fewer.
        const low = steps.findIndex((s) => s.quality === 'low');
        if (useless && step < low) return go(low);
        return go(step + (average > CRAWL ? 2 : 1));
      }
      slow = 0;
      before = 0;
      useless = 0;
      smooth = average < SMOOTH ? smooth + LOOK : 0;
      if (smooth < CLIMB || step <= ceiling || steps[step - 1].quality !== steps[step].quality) return false;
      return go(step - 1);
    },
  };
}
