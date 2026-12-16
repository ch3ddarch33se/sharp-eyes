// Every word the traffic and the bus say: what is on the cars, what drivers answer, the bus
// and its ticket machine, and (at the end) the hours they keep. Used by src/scenes/props/traffic.js
// and src/game/traffic.js.
//
// Every line here is NEW (written for the game, not from the story documents). Nobody gives
// you a lift, and nobody says why in a way that adds up. Nothing says the cars go round and round.

export const TRAFFIC_LABELS = {
  lift: 'Ask for a lift', // NEW
  handle: 'Try the handle', // NEW
  look: 'Look inside', // NEW
  board: 'Get on', // NEW
  ticket: 'Buy a ticket (60 credits)', // NEW
  ticketHave: 'Read the ticket machine', // NEW
};

export const TRAFFIC_SPEAKERS = {
  driver: 'The driver', // NEW
  busDriver: 'The bus driver', // NEW
  machine: 'Ticket machine', // NEW
};

// Number plates: letters and numbers that repeat. One a vehicle, the same every day.
export const PLATES = [
  'ABA 1212', 'KLK 4040', 'MNM 2323', 'TOT 7070', 'BEB 5151', 'DID 3030', 'RUR 6161', 'SAS 8080', // NEW
  'NAN 9090', 'LOL 2020', 'PIP 1414', 'GAG 6060', 'CIVIC 1', 'BUS 0000', 'XEX 3131', 'WOW 7171', // NEW
  'ODO 5050', 'ENE 2828', 'HAH 4141', 'YAY 9393', // NEW
];

// The window comes down. Somebody standing in the road, after the horn.
export const BLOCKED_LINES = [
  'You are standing in the road. It is a very good road.', // NEW
  'I can wait. I am very good at waiting.', // NEW
  'Are you lost? Nobody is lost here.', // NEW
  'The pavement is just there. It was built for you.', // NEW
  'I am not in a hurry. I am never in a hurry.', // NEW
  'Please step aside. I have to keep going round.', // NEW
  'Lovely morning to stand in a road.', // NEW
  'I will remember your face. I remember all of them.', // NEW
];
// Still there after the horn and the window: the driver writes something down.
export const BLOCKED_NOTED = [
  'The driver writes something on a little pad, then smiles at you.', // NEW
  'The driver speaks into a handset. Too quietly to hear.', // NEW
  'The driver reads your face slowly, like a number plate.', // NEW
];
// What the horn sounds like, written down.
export const HORN_TEXT = ['Two short, polite notes on the horn.', 'A long, patient note on the horn.']; // NEW

// "Ask for a lift": a reason each time, all slightly different, all slightly wrong.
export const LIFT_LINES = [
  'Sorry. I only go round.', // NEW
  'I am going the same way as yesterday. You would not like it.', // NEW
  'There is no seat for you. There is a seat, but it is not for you.', // NEW
  'Where would we go? Every road comes back here.', // NEW
  'I would, but the car knows how many people are in it.', // NEW
  'Not today. Ask again tomorrow. I will say the same.', // NEW
  'I am not allowed passengers who want to get out.', // NEW
  'My shift ends where it starts. You would be bored.', // NEW
  'You can walk. Walking is good for you. Everybody says so.', // NEW
  'I took someone once. I still think about it.', // NEW
];
// "Try the handle" on a car with somebody in it.
export const HANDLE_DRIVER = [
  'Locked. The driver looks at the handle, then at you.', // NEW
  'Locked. The driver taps the glass twice and points at the pavement.', // NEW
  'Locked. All the locks go down a second time, to be sure.', // NEW
  'The handle does nothing. The driver keeps both hands on the wheel.', // NEW
  'Locked. Somewhere inside the dashboard, a soft click.', // NEW
];
// "Try the handle" on a parked car.
export const HANDLE_PARKED = [
  'Locked.', // NEW
  'Locked. The handle is warm, as if someone just let go of it.', // NEW
  'Locked. The car makes a quiet sound, like a cough held in.', // NEW
  'It opens a little, then the lock wins.', // NEW
  'Locked. A sticker on the glass says THANK YOU FOR NOT TRYING.', // NEW
  'Locked. Behind you, a curtain moves.', // NEW
];
// "Look inside" a parked car.
export const LOOK_PARKED = [
  'Clean seats. A map of the town on the passenger seat, folded at the town.', // NEW
  'Nothing inside. Not a coin, not a crumb. The mileage reads 000000.', // NEW
  'A child\'s shoe on the back seat. Just the one.', // NEW
  'Two suitcases, packed and strapped, and a layer of dust on both.', // NEW
  'The keys are in it. The steering wheel has a padlock on it.', // NEW
  'A clipboard on the dashboard. Your street is on it.', // NEW
  'The seats are covered in plastic. Nobody has ever sat in them.', // NEW
  'A road atlas, open. Every page past the first is blank.', // NEW
];
// "Look inside" a car with somebody in it.
export const LOOK_DRIVER = [
  'The driver looks straight ahead. So does the passenger, who is a coat.', // NEW
  'A small dent in the door, the same as last time.', // NEW
  'The driver is humming the walk music. The radio is off.', // NEW
  'A thermos, a map, and the same driver as before.', // NEW
  'The fuel gauge points at full. It does not move.', // NEW
  'The back seat is full of identical grey cartons.', // NEW
];

// --- The bus ---
export const BUS_SIGN = 'OUT OF TOWN'; // NEW
// "Get on" without a ticket.
export const BUS_NO_TICKET = [
  'Ticket.', // NEW
  'No ticket, no seat. The machine is just behind you.', // NEW
  'Everyone has a ticket. Everyone who gets on.', // NEW
  'I cannot take credits. Only the machine can take credits.', // NEW
  'Sorry. Rules. They are very old rules.', // NEW
];
// "Get on" without a ticket, when this player has taken the bus before (an ending already seen).
export const BUS_KNOWS_YOU = [
  'You again. Did you enjoy it last time?', // NEW
  'I remember you. You sat at the front and looked out.', // NEW
  'Back for another go? It goes the same way.', // NEW
  'You looked so hopeful last time. Ticket, please.', // NEW
];
// The doors close and it pulls away without you.
export const BUS_LEAVES = [
  'The doors hiss shut. The passengers do not look round.', // NEW
  'The bus pulls away. Every passenger faces the front.', // NEW
  'The doors close. The sign still says OUT OF TOWN.', // NEW
];
// Getting on with a ticket: said as you board, just before the bus takes you.
export const BUS_BOARD = 'The driver punches your ticket without looking at it.'; // NEW

// The ticket machine.
export const TICKET_SIGN = 'TICKETS'; // NEW
export const TICKET_BOUGHT = [
  'A ticket slides out. ONE WAY. The word ONE has been stamped twice.', // NEW
];
export const TICKET_SHORT = 'Not enough credits. A ticket is 60. You have {credits}.'; // NEW
export const TICKET_SHORT_UNKNOWN = 'Not enough credits. A ticket is 60.'; // NEW
export const TICKET_ALREADY = [
  'You already have a ticket. The machine will not sell you two.', // NEW
  'ONE TICKET PER CITIZEN. YOU HAVE YOURS.', // NEW
  'The machine shows your ticket number back to you. It is a small number.', // NEW
];

// --- When the vehicles are out (no words: numbers read by src/game/traffic.js) ---
// Minutes after midnight. `cars`: the share of the ordinary cars on the roads, [minute, share]
// points with straight lines between. `parked`: the share of the kerb spaces taken. The vehicles
// with a job: [from, to] spans when they are out, or [from, to, on, off] for now and then (out
// `on` minutes in every `on + off`).
export const TRAFFIC_HOURS = {
  workday: {
    // To work from seven, gone by ten past nine; one at lunch; home from twenty to five until
    // half past six; then the last of them, and none after eight.
    cars: [[0, 0], [400, 0], [420, 0.7], [435, 1], [535, 1], [545, 0.25], [550, 0], [715, 0], [720, 0.12], [775, 0.12], [780, 0], [1000, 0], [1010, 0.7], [1020, 1], [1100, 1], [1110, 0.45], [1150, 0.15], [1200, 0], [1440, 0]],
    parked: [[0, 1], [420, 1], [480, 0.6], [550, 0.25], [990, 0.25], [1080, 0.7], [1140, 1], [1440, 1]],
    sweeper: [[360, 600]],
    delivery: [[600, 960]],
    black: [[1200, 1320, 12, 28], [1320, 360]],
    bus: [[330, 1350]],
  },
  weekend: {
    cars: [[0, 0], [620, 0], [640, 0.3], [750, 0.3], [765, 0.1], [840, 0.1], [855, 0.35], [1020, 0.35], [1040, 0], [1440, 0]],
    parked: [[0, 1], [600, 1], [660, 0.75], [1050, 0.75], [1110, 1], [1440, 1]],
    sweeper: [[420, 540]],
    delivery: [],
    black: [[1200, 1320, 12, 28], [1320, 360]],
    bus: [[360, 1320]],
  },
};
