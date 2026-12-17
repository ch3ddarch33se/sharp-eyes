import { PEOPLE } from './people.js';
import { TILES } from '../../data/dialogue/theo.js';

// Daniel and Theo, on the first day only: they came out of the hallway just before the player
// and are standing to one side of the door. They say their two lines once, and stay there.

const ROOM = 0.5; // nobody stands nearer to them than this
const HEARD = 7; // metres
const WAIT = 1.5; // seconds outside before Theo asks: the picture has just faded in

const towards = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);

export function createBrothers({ crowd, door, say, quiet = () => true }) {
  // Ahead of the door and to one side, out of the way of whoever comes out next.
  const theo = { x: door.x - 1.3, z: door.z + 3.5 };
  const daniel = { x: door.x - 2.05, z: door.z + 3.2 };
  const both = [theo, daniel];
  theo.person = crowd.add(PEOPLE.theo);
  daniel.person = crowd.add(PEOPLE.daniel);
  theo.yaw = towards(theo, daniel);
  daniel.yaw = towards(daniel, theo);
  for (const b of both) {
    b.hidden = true;
    b.person.group.position.set(b.x, 0, b.z);
    b.person.group.rotation.y = b.yaw;
    b.person.group.visible = false;
  }
  let here = false;
  let said = 0; // how many of their lines; each waits for the one before to be read
  let out = 0;

  return {
    people: both,
    get here() {
      return here;
    },
    // The player is outside: `walked` when today's walk is behind them.
    start({ day = 1, walked = false, fresh = false } = {}) {
      if (fresh) said = 0;
      here = day === 1 && !!walked;
      out = 0;
      for (const b of both) {
        b.hidden = !here;
        b.person.group.visible = here;
      }
    },
    update(dt, player) {
      if (!here || said >= TILES.length) return;
      out += dt;
      if (out < WAIT || !quiet()) return;
      if (!said && Math.hypot(player.x - theo.x, player.z - theo.z) > HEARD) return;
      say(TILES[said]);
      said += 1;
    },
    // How deep inside one of them a point is, for everybody else who walks here.
    solidAt: (x, z) => (here ? Math.max(0, ...both.map((b) => ROOM - Math.hypot(x - b.x, z - b.z))) : 0),
  };
}
