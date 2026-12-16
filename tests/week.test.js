import test from 'node:test';
import assert from 'node:assert/strict';
import { WEEKDAYS, weekday, weekdayName, isWorkday, weekNumber, clockText, partOfDay, darkness, HOURS } from '../src/game/week.js';

test('day 1 is a Monday, and the week goes round', () => {
  assert.equal(weekdayName(1), 'MONDAY');
  assert.equal(weekdayName(7), 'SUNDAY');
  assert.equal(weekdayName(8), 'MONDAY');
  assert.equal(weekNumber(7), 1);
  assert.equal(weekNumber(8), 2);
  assert.equal(WEEKDAYS.length, 7);
  assert.equal(weekday('nonsense'), 0);
});

test('school and work are Monday to Friday', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(isWorkday), [true, true, true, true, true, false, false, true]);
});

test('the clock reads as a clock, whatever it is given', () => {
  assert.equal(clockText(HOURS.wake), '07:00');
  assert.equal(clockText(545.9), '09:05');
  assert.equal(clockText(1440 + 61), '01:01');
  assert.equal(clockText(-30), '23:30');
  assert.equal(clockText(undefined), '00:00');
});

test('parts of the day and the dark', () => {
  assert.equal(partOfDay(HOURS.wake), 'morning');
  assert.equal(partOfDay(12 * 60), 'midday');
  assert.equal(partOfDay(16 * 60), 'afternoon');
  assert.equal(partOfDay(20 * 60), 'evening');
  assert.equal(partOfDay(23 * 60), 'night');
  assert.equal(darkness(12 * 60), 0);
  assert.equal(darkness(23 * 60), 1);
  assert.equal(darkness(2 * 60), 1);
  let last = darkness(HOURS.dusk);
  for (let m = HOURS.dusk; m <= HOURS.dark; m += 5) {
    assert.ok(darkness(m) >= last);
    last = darkness(m);
  }
  for (let m = 0; m < 1440; m += 7) assert.ok(darkness(m) >= 0 && darkness(m) <= 1);
});
