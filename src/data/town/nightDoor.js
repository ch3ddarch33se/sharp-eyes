// The service yard behind the entrance to the Daily Walk, and the night door in it.
// Every line here is NEW (bible: Mr. Okafor was sent into the hallway; the government decides who goes in).

export const NIGHT_DOOR = {
  sign: ['SERVICE YARD', 'STAFF ONLY. THANK YOU.'], // NEW
  shutter: 'DELIVERIES 06:00 - 07:00', // NEW
  keepClear: 'KEEP CLEAR', // NEW (painted on the ground in front of the door)
  lostBox: 'LOST PROPERTY', // NEW
  door: {
    label: 'The steel door', // NEW
    day: [
      'A steel door. No handle on this side. No keyhole. Just door.', // NEW
      'You knock. The door is thicker than your knock.', // NEW
      'Somebody has written a number on the frame in pencil, small: 8181.', // NEW (the Department of Works night desk)
      'The step in front of it is worn in the middle. Lots of people, one way.', // NEW
    ],
    number: '8181',
    night: [
      'The lamp over the door buzzes. The door does not.', // NEW
      'Warm air comes from under the door, and a smell of floor polish.', // NEW
      'You put your ear to it. Footsteps, a long way in, going away. Then the same footsteps, going away again.', // NEW
    ],
  },
  list: {
    label: 'Read the clipboard', // NEW
    title: 'On a clipboard, on a nail', // NEW
    lines: [
      'IN', // NEW
      '21:40   ADAIR', // NEW
      '22:05   BELL', // NEW
      '22:30   PRZYBYL', // NEW
      '22:50   OKAFOR', // NEW
      '23:15   ', // NEW
    ],
    small: 'Two columns: a time, and a name. The heading says IN. There is no column for OUT.', // NEW
    again: [
      'The page under it is the same, a week ago. Different names. Same heading.', // NEW
      'The next time on the list has no name beside it yet.', // NEW
      'The pen is on a string. The string is long enough to write, and not long enough to take.', // NEW
    ],
  },
  bins: [
    'Shredded paper. A great deal of it. Shredded very small.', // NEW
    'Paper cups, all the same, stacked inside each other, all the way down.', // NEW
    'Empty, and washed. Who washes a bin?', // NEW
    'Wristband straps, cut through, a whole bag of them.', // NEW
  ],
  hide: {
    label: 'Wait behind the bins', // NEW
    day: ['You crouch behind the bins. Nobody comes. A pigeon looks at you as if you are the strange one.', 'You wait. A van does not arrive. Deliveries are at six.', 'You wait. The vent breathes. You start breathing with it, and stop.'], // NEW
    night: 'You crouch behind the bins and wait. Your knees have opinions.', // NEW
    nothing: ['You wait. Nobody comes tonight. Or nobody yet.', 'Nothing. Only the vent, in and out.'], // NEW
  },
  vent: {
    label: 'Hold a hand to the vent', // NEW
    lines: [
      'Warm air. Then it stops. Then cold air, going the other way.', // NEW
      'It breathes in. You hold your breath without meaning to.', // NEW
      'It smells of nothing at all, which is a hard smell to make.', // NEW
      'The paper strip tied to the grille lifts, and falls, and lifts. Slower than a person. Not much slower.', // NEW
    ],
  },
  coats: {
    label: 'Look at the coats', // NEW
    lines: [
      'Grey coats on hangers, in a cage. Numbers on the hangers: 33, 34, 35, 36, 37, 38, 39. Hanger 40 is empty.', // NEW
      'They are clean and pressed and smell of the same nothing as the vent.', // NEW
      'No wristbands on any of the sleeves. Little marks on the cuffs where there used to be.', // NEW
      'A pair of slippers under each coat. Under the empty hanger, no slippers.', // NEW
    ],
  },
  lost: {
    label: 'Look in the box', // NEW
    lines: [
      'LOST PROPERTY. Single gloves, all of them left hands.', // NEW
      'A pair of glasses, folded, the lenses cleaned. Waiting to be worn.', // NEW
      'A red hair ribbon, tied in a bow round nothing.', // NEW
      'A lunch box. Empty, washed and dried. Somebody is keeping it nice for somebody.', // NEW
    ],
    ribbon: 'Take the red ribbon', // NEW
    took: 'You take the ribbon. The box seems no emptier.', // NEW
  },
  bike: {
    label: 'The staff bicycle', // NEW
    lines: [
      'A heavy black bicycle. Locked. The lock is newer than the bicycle.', // NEW
      'You ring the bell. Inside the building, somebody says "Mm?" and then nothing.', // NEW
      'A sticker on the mudguard: I BRAKE FOR NOTHING. It has been peeled half off by somebody who disagreed.', // NEW
    ],
  },
  chair: ['A plastic chair and a mug of cold tea. Somebody takes their break out here, facing the wall.', 'The mug says WORLD\'S OKAYEST UNCLE. The tea has a skin on it.', 'Cigarette-shaped marks on the ground, but no cigarettes. Swept.'], // NEW
  pallets: ['Pallets, stacked. One is stamped CIVIC GOODS - THIS WAY UP. It is the wrong way up.', 'Under the pallets, a single grey slipper.', 'Splinters. You learn nothing, and you have a splinter.'], // NEW
  // What the player hears when the people at the door have seen them (nothing is said; this is a caption of a sound).
  watched: 'They stop, and wait, and look at you. Nobody says anything at all.', // NEW
  // What the player is offered at the things that have no label of their own above.
  labels: {
    bins: 'Lift a lid', // NEW
    chair: 'Look at the chair', // NEW
    pallets: 'Look at the pallets', // NEW
  },
};
