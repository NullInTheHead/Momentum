const { dayKey, shift, weekOf, weeklyTarget, isScheduled } = require('./calendar');

function previousDue(day, frequency) {
  if (weeklyTarget(frequency)) return shift(day, -7);
  do {
    day = shift(day, -1);
  } while (!isScheduled(day, frequency));
  return day;
}

// Consecutive scheduled days, or completed Monday-Sunday targets for flexible habits.
// A still-open period can extend the run. It does not erase yesterday's progress.
function streak(days, today, frequency = 'daily') {
  const target = weeklyTarget(frequency);
  const periods = new Map();
  for (const day of new Set(days)) {
    if (day > today || !isScheduled(day, frequency)) continue;
    const period = target ? weekOf(day) : day;
    periods.set(period, (periods.get(period) || 0) + 1);
  }

  let end,
    run = 0,
    longest = 0;
  for (const period of [...periods.keys()].sort()) {
    if (periods.get(period) < target) continue;
    run = previousDue(period, frequency) === end ? run + 1 : 1;
    end = period;
    longest = Math.max(longest, run);
  }
  const now = target ? weekOf(today) : today;
  const stillOpen = end === now || end === previousDue(now, frequency);
  return { current: stillOpen ? run : 0, longest, unit: target ? 'weeks' : 'days' };
}

function calculateStreak(logs, today = dayKey(new Date()), frequency) {
  return streak(
    logs.map((log) => dayKey(new Date(log.log_date))),
    today,
    frequency,
  );
}

module.exports = { streak, calculateStreak };
