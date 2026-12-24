import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayOf, stepDay, frequencyOpen, priority, plural } from '../src/utils/dates.js';

test('calendar keys do not change when daylight savings starts or years roll over', () => {
  assert.equal(dayOf(new Date(2026, 0, 2, 0, 1)), '2026-01-02');
  assert.equal(stepDay('2026-01-01', -1), '2025-12-31');
  assert.equal(stepDay('2026-03-08', 1), '2026-03-09');
  assert.equal(frequencyOpen('weekdays', '2026-03-08'), false);
  assert.equal(frequencyOpen('weekends', '2026-03-08'), true);
  assert.equal(plural(1, 'days'), '1 day');
});
test('unfinished habits come first, ordered by clock time, then completed habits', () => {
  const habits = [
    { name: 'Done', todayCompleted: true, daily_deadline: '08:00' },
    { name: 'No deadline', todayCompleted: false },
    { name: 'First', todayCompleted: false, daily_deadline: '09:30' },
  ];
  assert.deepEqual(
    priority(habits).map((h) => h.name),
    ['First', 'No deadline', 'Done'],
  );
  assert.equal(habits[0].name, 'Done');
});
