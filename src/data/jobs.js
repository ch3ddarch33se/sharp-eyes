// Odd jobs, from the board. Each one takes a minute or three and pays a little; what it is
// really for is taking the player somewhere they have not been. Everything here is NEW.
//
//   title     on the board
//   note      the small print under it on the board (where, and anything odd)
//   pay       credits, paid when the last step is done
//   took      the caption when it is taken ({door}, {row} for the parcel)
//   gives     items put in the bag when it is taken; `takes` come out when it is done or dropped
//   order     'any': the steps may be done in any order (otherwise one after another)
//   steps     { spot, label, line }: the spot id to use (the districts and the lead put it in the
//             world), the prompt on that spot, and the caption when it is done.
//             `from`: not before this time (minutes after midnight), `early` the caption if so;
//             `until`: and not after this one, `late` the caption.
//             `needs`: an item that must be in the bag, `needLine` the caption if not.
//             `wait`: { minutes, text } the clock moves on (io.wait) before the caption.
//             `choose`: the step is answered from a list (see JOB_COUNT).
//   done      the caption when it is finished and paid

export const JOBS = [
  {
    id: 'parcel',
    title: 'Parcel to New Rows', // NEW
    note: 'One parcel. The number is on it.', // NEW
    pay: 10,
    gives: ['parcel'],
    takes: ['parcel'],
    took: 'The parcel says: No. {door}. Nothing else.', // NEW
    steps: [
      {
        spot: 'job:parcel',
        label: 'Deliver the parcel', // NEW
        wrongDoor: 'The number on the door is not the number on the parcel.', // NEW
        wrongRow: 'They look at the parcel, then at you. "Wrong {door}. There is another one."', // NEW
      },
    ],
    done: 'A hand takes the parcel through a gap in the door. "We were told it was coming." Ten credits on the step.', // NEW
  },
  {
    id: 'letter',
    title: 'Letter for the old hospital', // NEW
    note: 'For the caretaker. By hand, not by post.', // NEW
    pay: 8,
    took: 'A sealed envelope. It has been sealed twice.', // NEW
    steps: [{ spot: 'job:letter', label: 'Hand over the letter' }], // NEW
    done: 'The caretaker reads it, folds it very small and puts it in a pocket. "Tell them yes."', // NEW
  },
  {
    id: 'tins',
    title: "Carry tins for the painters", // NEW
    note: 'From the paint store in the works yard to the cart.', // NEW
    pay: 12,
    took: 'Ask at the paint store in the works yard. They know.', // NEW
    steps: [
      { spot: 'job:tinsFrom', label: 'Pick up the tins', line: 'Four tins, heavier than they look. Each has a number on the lid.' }, // NEW
      { spot: 'job:tinsTo', label: 'Put the tins on the cart', early: 'Nothing to put down yet. The tins are in the works yard.' }, // NEW
    ],
    done: 'The painter counts the tins twice and pays you exactly.', // NEW
  },
  {
    id: 'plots',
    title: 'Water three plots', // NEW
    note: 'The allotments. Can provided. Bring it back.', // NEW
    pay: 9,
    gives: ['wateringCan'],
    takes: ['wateringCan'],
    order: 'any',
    took: 'A watering can, and three plot numbers chalked on it.', // NEW
    steps: [
      { spot: 'job:plot1', label: 'Water the plot', needs: 'wateringCan', needLine: 'You need the watering can.', line: 'One plot. The soil drinks it at once.' }, // NEW
      { spot: 'job:plot2', label: 'Water the plot', needs: 'wateringCan', needLine: 'You need the watering can.', line: 'Two. Something small is coming up in rows.' }, // NEW
      { spot: 'job:plot3', label: 'Water the plot', needs: 'wateringCan', needLine: 'You need the watering can.', line: 'Three. The can is light now.' }, // NEW
    ],
    done: 'Three plots watered. The can goes back on its hook, and the credits are in a jar beside it.', // NEW
  },
  {
    id: 'count',
    title: 'Count lit windows', // NEW
    note: 'New Rows, FIRST ROW. After seven in the evening, before lights out.', // NEW
    pay: 14,
    took: 'A printed card: FIRST ROW. WINDOWS LIT AFTER 19:00. ROUND TO THE NEAREST WINDOW.', // NEW
    steps: [
      {
        spot: 'job:count',
        label: 'Count the lit windows', // NEW
        from: 19 * 60,
        early: 'The card says after seven. It is not after seven.', // NEW
        until: 21 * 60 + 30,
        late: 'Lights out was at half past nine. There is nothing left to count.', // NEW
        choose: true,
      },
    ],
    done: 'The card is taken, stamped and filed. Fourteen credits.', // NEW
    wrong: 'The card is taken and stamped without being read. Seven credits.', // NEW
  },
  {
    id: 'bikes',
    title: 'Return two bicycles', // NEW
    note: 'Two strays. Back to the rack at the market.', // NEW
    pay: 8,
    took: 'Two of the market bicycles have gone astray: one in the station yard, one by the school. The rack wants them back.', // NEW
    steps: [
      { spot: 'job:bikes', label: 'Put the bicycle in the rack', line: 'One back in the rack. The other is still out there.' }, // NEW
      { spot: 'job:bikes', label: 'Put the bicycle in the rack' }, // NEW
    ],
    done: 'Both bicycles back where they belong. The rack is full again, which pleases somebody.', // NEW
  },
  {
    id: 'queue',
    title: 'Hold a place in the queue', // NEW
    note: 'At the kiosk. Half an hour. Do not lose the place.', // NEW
    pay: 6,
    took: 'Somebody needs to be in the queue at the kiosk, and would rather it was not them.', // NEW
    steps: [
      {
        spot: 'job:queue',
        label: 'Hold the place', // NEW
        wait: { minutes: 30, text: 'You stand in the queue. Nobody talks. The queue does not move.' }, // NEW
      },
    ],
    done: 'Somebody takes your place without a word and presses six credits into your hand.', // NEW
  },
  {
    id: 'sweep',
    title: 'Sweep the platform', // NEW
    note: 'The old station. Broom by the door.', // NEW
    pay: 7,
    took: 'The old station. Nobody uses the platform, but it is swept every week.', // NEW
    steps: [
      {
        spot: 'job:sweep',
        label: 'Sweep the platform', // NEW
        wait: { minutes: 20, text: 'You sweep the whole platform. Under the dust the tiles are not all the same colour.' }, // NEW
      },
    ],
    done: 'Swept. Seven credits are waiting in an envelope on the bench.', // NEW
  },
];

// The board itself, when it is opened as a list (io.choose).
export const JOB_BOARD = {
  title: 'ODD JOBS', // NEW
  lines: ['Paid on completion. One at a time.'], // NEW
  pay: '{pay} credits', // NEW
  taken: 'Yours', // NEW: the one the player has
  done: 'Done today', // NEW
  busy: 'Finish yours first', // NEW
  none: 'Nothing today. Try tomorrow.', // NEW
  drop: 'Give up the job', // NEW
  dropped: 'You give up the job. Nobody seems surprised.', // NEW
};

// The count, answered from three numbers.
export const JOB_COUNT = {
  title: 'WINDOWS LIT AFTER 19:00', // NEW
  lines: ['How many?'], // NEW
};
