export function dayOf(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return [year, month, day].join('-');
}

export function displayDay(key, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  return new Date(key.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', options);
}
export function stepDay(key, amount) {
  const date = new Date(key + 'T12:00:00');
  date.setDate(date.getDate() + amount);
  return dayOf(date);
}
export function formatFrequency(value) {
  return (
    {
      daily: 'Daily',
      weekdays: 'Weekdays',
      weekends: 'Weekends',
      '3x per week': '3× a week',
      '5x per week': '5× a week',
    }[value] || value
  );
}
export function frequencyOpen(frequency, day) {
  const weekend = [0, 6].includes(new Date(day + 'T12:00:00').getDay());
  return frequency === 'weekdays' ? !weekend : frequency === 'weekends' ? weekend : true;
}
export function plural(n, unit) {
  return n + ' ' + (n === 1 ? unit.replace(/s$/, '') : unit);
}
export function initials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n.slice(0, 1).toUpperCase())
    .join('');
}
export function priority(habits) {
  return [...habits].sort(
    (a, b) =>
      Number(a.todayCompleted) - Number(b.todayCompleted) ||
      (a.daily_deadline || '99').localeCompare(b.daily_deadline || '99') ||
      a.name.localeCompare(b.name),
  );
}
