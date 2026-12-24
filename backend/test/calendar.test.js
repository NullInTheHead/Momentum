const test = require('node:test');
const assert = require('node:assert/strict');
const { streak } = require('../src/utils/streakCalculator');
const { shift, validDay, civilDay, weekOf, dueOn, performance } = require('../src/utils/calendar');

test('calendar keys round-trip and ignore daylight-saving jumps', () => {
  assert.equal(validDay('2024-02-29'), true);
  for (const bad of ['2025-02-29', '2025-02-30', '2025-13-01', '2025-1-02', '', null])
    assert.equal(validDay(bad), false);
  assert.equal(shift('2026-03-08', 1), '2026-03-09');
  assert.equal(weekOf('2026-01-01'), '2025-12-29');
  const time = new Date('2026-01-01T19:30:00Z');
  assert.equal(civilDay(time, 'Asia/Kolkata'), '2026-01-02');
  assert.equal(civilDay(time, 'America/Chicago'), '2026-01-01');
});

test('streaks handle old runs, duplicates, arbitrary order and an open day', () => {
  const days = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-06', '2026-03-05', '2026-03-05'];
  assert.deepEqual(streak(days, '2026-03-07'), { current: 2, longest: 3, unit: 'days' });
  assert.equal(streak(days, '2026-03-08').current, 0);
  assert.equal(streak(days, '2026-03-03').current, 3);
  assert.equal(streak([], '2026-03-03').current, 0);
});

test('rest days do not break a scheduled streak', () => {
  assert.equal(streak(['2026-03-06', '2026-03-09'], '2026-03-09', 'weekdays').current, 2);
  assert.equal(streak(['2026-03-08'], '2026-03-13', 'weekends').current, 1);
  assert.equal(dueOn('weekends', [], '2026-03-13'), false);
});

test('weekly runs count met weeks and cap excess completions', () => {
  const days = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-11'];
  const frequency = '3x per week';
  assert.deepEqual(streak(days, '2026-03-11', frequency), {
    current: 1,
    longest: 1,
    unit: 'weeks',
  });
  assert.equal(streak(days, '2026-03-16', frequency).current, 0);
  assert.equal(dueOn(frequency, days, '2026-03-04'), true);
  assert.equal(dueOn(frequency, days, '2026-03-05'), false);
  assert.deepEqual(performance({ frequency }, days, '2026-03-02', '2026-03-10'), {
    totalCompleted: 3,
    totalPossible: 5,
    completionRate: 60,
  });
});
