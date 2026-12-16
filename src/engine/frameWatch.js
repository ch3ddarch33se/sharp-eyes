// Says when a machine is too slow for the high graphics setting. Pure: frame times in, one
// "yes" out, so it can be tested without a screen.
//
// Judged on the average and not frame by frame: at 25 frames a second a 60 Hz screen shows
// some frames for 33 ms and some for 50, and counting only the long ones misses it. A steady
// 30 is left alone, because that is what browsers do on purpose to save a battery.

const LIMIT = 1 / 28; // seconds a frame, on average
const PATIENCE = 2.5; // seconds of that before anything changes
const SETTLE = 1.5; // the first moments do not count: shaders compile, textures upload

export function createFrameWatch() {
  let slow = 0;
  let watched = 0;
  let average = 1 / 60;
  return {
    get average() {
      return average;
    },
    // Call once per frame with the real frame time. True when it is time to do less.
    frame(dt) {
      if (!(dt > 0) || dt > 0.25) return false; // a hidden or throttled tab, not a slow machine
      watched += dt;
      if (watched < SETTLE) return false;
      average += (dt - average) * Math.min(1, dt * 1.5);
      slow = average > LIMIT ? slow + dt : Math.max(0, slow - dt);
      if (slow <= PATIENCE) return false;
      slow = 0;
      return true;
    },
  };
}
