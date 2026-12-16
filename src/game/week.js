// The calendar and the clock, shared by everything that asks what day it is or what time.
// Pure, tested with `npm test`.
//
//   day       1, 2, 3... since the game began. Day 1 is a Monday.
//   minutes   minutes after midnight, with fractions: 7.5 hours is 450.

export const WEEKDAYS = Object.freeze(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']);

const whole = (day) => Math.max(1, Math.floor(Number(day)) || 1);

// 0 for Monday to 6 for Sunday.
export const weekday = (day) => (whole(day) - 1) % 7;
export const weekdayName = (day) => WEEKDAYS[weekday(day)];
// Monday to Friday: school for a child, work for an adult. The Daily Walk is every day of the week.
export const isWorkday = (day) => weekday(day) < 5;
export const weekNumber = (day) => Math.floor((whole(day) - 1) / 7) + 1;

// How fast the day goes by while somebody is playing: a minute every two seconds.
export const MINUTES_PER_SECOND = 0.5;

const at = (h, m = 0) => h * 60 + m;

// When things happen. Minutes after midnight.
export const HOURS = Object.freeze({
  wake: at(7), // you wake up
  walkBell: at(9), // a walk that ends after this is late
  walkCloses: at(20), // the door does not open after this
  schoolOpens: at(7, 30),
  schoolBell: at(9), // after this you are late
  schoolCloses: at(12), // after this there is no point
  schoolDone: at(14, 30), // when it lets you out
  workOpens: at(8),
  workBell: at(9, 30),
  workCloses: at(13),
  workDone: at(17),
  dusk: at(19),
  dark: at(20, 30),
  curfew: at(22), // nobody should be outside
  bedtime: at(18), // from here on, sleep lasts until morning
  latestNap: at(14), // a nap begun in the morning never lasts past this
});

// '07:05'. Any number at all: it goes round the clock.
export function clockText(minutes) {
  const n = ((Math.floor(Number(minutes) || 0) % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

// 'night' | 'morning' | 'midday' | 'afternoon' | 'evening'
export function partOfDay(minutes) {
  const n = ((Number(minutes) || 0) % 1440 + 1440) % 1440;
  if (n < at(6) || n >= HOURS.curfew) return 'night';
  if (n < at(11, 30)) return 'morning';
  if (n < at(14)) return 'midday';
  if (n < at(18)) return 'afternoon';
  return 'evening';
}

// How dark it is outside: 0 in daylight, 1 at night, easing through dawn and dusk.
export function darkness(minutes) {
  const n = ((Number(minutes) || 0) % 1440 + 1440) % 1440;
  const ease = (t) => t * t * (3 - 2 * t);
  if (n < at(5)) return 1;
  if (n < at(6, 45)) return 1 - ease((n - at(5)) / (at(6, 45) - at(5)));
  if (n < HOURS.dusk) return 0;
  if (n < HOURS.dark) return ease((n - HOURS.dusk) / (HOURS.dark - HOURS.dusk));
  return 1;
}
