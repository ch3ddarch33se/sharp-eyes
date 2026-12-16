import { lookFor } from '../../game/looks.js';
import { cycler } from './allotments.js';

// Somebody who belongs to one spot: there between certain hours, coming and going only when nobody is
// looking, turning to you when you are near, and now and then saying something to no one in particular.
//
//   people.push(stander({ id, x, z, yaw, hours: [from, to], character, place, role, look, opts, calls, every, near, faces }))
//   hours past midnight are written over 1440 (a stall open until one: [960, 1500])
//   `faces: false`: goes on looking where they look (somebody counting a wall)

export const within = (m, [a, b]) => (m >= a && m < b) || (m + 1440 >= a && m + 1440 < b);

export function stander({ id, x, z, yaw = 0, hours = [0, 1440], character = 'citizen', place = '', role = 'adult', look = 1, opts = {}, calls = null, speaker = '', every = 34, near = 9, faces = true, talk = true, errand = 'stall' }) {
  const says = calls ? cycler(calls) : null;
  let wait = 3;
  return {
    id,
    kind: 'keeper',
    opts: { ...lookFor({ seed: look, role }), carry: undefined, ...opts },
    character,
    role,
    place,
    errand,
    talk,
    carry: null,
    called: speaker, // what the game calls them, instead of what they are
    start() {
      wait = 3;
    },
    drive(a, dt, tl) {
      const on = within(tl.minutes, hours);
      const seen = tl.inView(x, z, 0.4) && tl.distP(x, z) < 32;
      if (on && a.hidden && !seen) tl.show(a, x, z, yaw);
      if (!on && !a.hidden && !seen) tl.hide(a);
      if (a.hidden) return;
      const d = tl.distP(a.x, a.z);
      if (faces && d < 4) tl.lookAtPlayer(a, false);
      else a.yawT = yaw;
      wait -= dt;
      if (says && wait < 0 && d < near) {
        wait = every * (0.8 + Math.random() * 0.5);
        tl.say(a, says(), speaker);
      }
    },
  };
}

// Somebody who goes to and fro along a line, or (`roam`: a box) wherever they like inside it.
export function stroller({ id, from, to, roam = null, hours = [480, 1260], character = 'citizen', place = '', role = 'adult', look = 1, opts = {}, speed = 1.1, rest = 4, calls = null, every = 26, errand = 'walk' }) {
  const says = calls ? cycler(calls) : null;
  let goal = null;
  let wait = 0;
  let quiet = 6;
  let side = 0;
  const next = () => {
    if (roam) return { x: roam[0] + Math.random() * (roam[1] - roam[0]), z: roam[2] + Math.random() * (roam[3] - roam[2]) };
    side = 1 - side;
    return side ? to : from;
  };
  return {
    id,
    kind: 'guest',
    opts: { ...lookFor({ seed: look, role }), carry: undefined, ...opts },
    character,
    role,
    place,
    errand,
    talk: true,
    carry: null,
    start() {
      goal = null;
      wait = 0;
    },
    drive(a, dt, tl) {
      const on = within(tl.minutes, hours);
      if (a.hidden) {
        const p = roam ? next() : from;
        if (on && !(tl.inView(p.x, p.z, 0.4) && tl.distP(p.x, p.z) < 34)) tl.show(a, p.x, p.z, 0);
        return;
      }
      if (!on && !(tl.inView(a.x, a.z, 0.3) && tl.distP(a.x, a.z) < 34)) return void tl.hide(a);
      wait -= dt;
      if (!goal && wait <= 0) goal = next();
      if (goal && tl.moveTo(a, goal.x, goal.z, speed, dt)) {
        goal = null;
        wait = rest * (0.5 + Math.random());
      }
      quiet -= dt;
      if (says && quiet < 0 && tl.distP(a.x, a.z) < 8) {
        quiet = every * (0.7 + Math.random() * 0.6);
        tl.say(a, says(), '');
      }
    },
  };
}
