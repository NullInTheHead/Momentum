const DAY = 86_400_000;
const frequencies = ['daily', 'weekdays', 'weekends', '3x per week', '5x per week'];

// A stored midnight is a calendar key, never a timestamp to display in local time.
function dayKey(value) {
  return value.toISOString().slice(0, 10);
}

function civilDay(value, zone = 'UTC') {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value);
}

function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && dayKey(date) === value;
}

function shift(day, count) {
  return dayKey(new Date(Date.parse(day) + count * DAY));
}

function weekOf(day) {
  return shift(day, -((new Date(day).getUTCDay() + 6) % 7));
}

function weeklyTarget(frequency) {
  if (frequency === '3x per week') return 3;
  if (frequency === '5x per week') return 5;
  return 0;
}

function isScheduled(day, frequency) {
  const weekday = new Date(day).getUTCDay();
  const weekend = weekday === 0 || weekday === 6;
  if (frequency === 'weekdays') return !weekend;
  if (frequency === 'weekends') return weekend;
  return true;
}

function daysInWeek(days, day) {
  const monday = weekOf(day);
  return days.filter((key) => key >= monday && key <= day).length;
}

function dueOn(frequency, days, day) {
  const target = weeklyTarget(frequency);
  if (!target) return isScheduled(day, frequency);
  const doneEarlier = daysInWeek(days, day) - Number(days.includes(day));
  return doneEarlier < target;
}

// Count partial Monday-Sunday windows only up to the number of elapsed eligible days.
// Extra check-ins never inflate a target beyond 100%.
function performance(habit, days, from, through) {
  const target = weeklyTarget(habit.frequency);
  const completed = new Set(days);
  let possible = 0,
    met = 0,
    inWeek = 0,
    weekMet = 0;
  for (let day = from; day <= through; day = shift(day, 1)) {
    if (!isScheduled(day, habit.frequency)) continue;
    if (new Date(day).getUTCDay() === 1) {
      inWeek = 0;
      weekMet = 0;
    }
    if (!target || inWeek < target) possible++;
    inWeek++;
    if (completed.has(day) && (!target || weekMet < target)) {
      met++;
      weekMet++;
    }
  }
  return { totalPossible: possible, totalCompleted: met, completionRate: percent(met, possible) };
}

function percent(done, possible) {
  return possible ? Math.round((done * 100) / possible) : 0;
}

module.exports = {
  dayKey,
  civilDay,
  validDay,
  shift,
  weekOf,
  weeklyTarget,
  isScheduled,
  daysInWeek,
  dueOn,
  performance,
  percent,
  frequencies,
};
