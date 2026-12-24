// The tour is a closed fixture. No network calls, passwords, profile edits or real contacts.
import { dayOf, stepDay, frequencyOpen } from './dates';

export const demoUser = { id: 1, user_id: 1, name: 'Alex Rivera', username: 'alex', demo: true };
const friends = [
  { user_id: 2, name: 'Maya Chen', username: 'maya' },
  { user_id: 3, name: 'Sam Ellis', username: 'sam' },
];
const key = 'momentum.tour.1';
function read() {
  try {
    const value = JSON.parse(sessionStorage.getItem(key));
    return Array.isArray(value?.habits) && Array.isArray(value?.logs) ? value : null;
  } catch {
    return null;
  }
}
let state = read();
function save() {
  try {
    if (state) sessionStorage.setItem(key, JSON.stringify(state));
    else sessionStorage.removeItem(key);
  } catch {
    // Private browsers can block storage. The current tab still works in memory.
  }
}
export const demoActive = () => Boolean(state);
export function endDemo() {
  state = null;
  save();
}

export function startDemo() {
  const today = dayOf();
  const habits = [
    ['Morning walk', 'Twenty minutes outside', '07:30'],
    ['Drink water', 'Refill my bottle twice', '10:00'],
    ['Read a chapter', 'Make a note of one idea', '18:30'],
    ['Stretch', 'Ten minutes on the mat', '20:00'],
    ['Journal', 'Three lines before bed', null],
  ].map(([name, goal, daily_deadline], index) => ({
    name,
    goal,
    daily_deadline,
    frequency: 'daily',
    habit_id: index + 1,
    user_id: 1,
    status: 'active',
    created_at: stepDay(today, -89) + 'T08:00:00',
  }));
  const partner = {
    ...habits[2],
    habit_id: 6,
    user_id: 2,
    partnerHabit: true,
    goal: null,
    daily_deadline: null,
  };
  state = {
    habits: [...habits, partner],
    logs: [],
    links: [{ id: 1, habit_id: 6, owner_id: 2, partner_id: 1 }],
    friends: [...friends],
    seq: 100,
  };
  for (let age = 0; age < 90; age++) {
    for (const h of habits) {
      if (
        age === 0
          ? h.habit_id > 2
          : (age + 3 * h.habit_id) % (6 + h.habit_id) === 0 || (age > 6 && age % 9 === 0)
      )
        continue;
      state.logs.push({
        log_id: ++state.seq,
        habit_id: h.habit_id,
        log_date: stepDay(today, -age),
        points_awarded: 10,
      });
    }
  }
  save();
}

const entries = (id) =>
  state.logs.filter((l) => l.habit_id === id).sort((a, b) => b.log_date.localeCompare(a.log_date));
const own = () => state.habits.filter((h) => h.user_id === 1);
function get(id) {
  const h = state.habits.find((h) => h.habit_id === Number(id));
  if (!h || (h.partnerHabit && !state.links.some((l) => l.habit_id === h.habit_id)))
    throw new Error('This sample habit is unavailable.');
  return h;
}
function monday(date) {
  return stepDay(date, -((new Date(date + 'T12:00:00').getDay() + 6) % 7));
}
function previousPeriod(date, frequency, target) {
  if (target) return stepDay(date, -7);
  do date = stepDay(date, -1);
  while (!frequencyOpen(frequency, date));
  return date;
}

function decorated(h) {
  const today = dayOf();
  const rows = entries(h.habit_id);
  const todayLog = rows.find((l) => l.log_date === today);
  const weekTarget = parseInt(h.frequency, 10) || 0;
  const weekCount = rows.filter((l) => l.log_date >= monday(today)).length;
  const dueToday =
    h.status === 'active' &&
    frequencyOpen(h.frequency, today) &&
    (!weekTarget || weekCount - Number(!!todayLog) < weekTarget);
  const periods = new Map();
  for (const log of rows) {
    if (!frequencyOpen(h.frequency, log.log_date)) continue;
    const period = weekTarget ? monday(log.log_date) : log.log_date;
    periods.set(period, (periods.get(period) || 0) + 1);
  }
  let last,
    current = 0,
    longest = 0;
  for (const period of [...periods.keys()].sort()) {
    if (periods.get(period) < weekTarget) continue;
    current = previousPeriod(period, h.frequency, weekTarget) === last ? current + 1 : 1;
    longest = Math.max(longest, current);
    last = period;
  }
  const now = weekTarget ? monday(today) : today;
  if (last !== now && last !== previousPeriod(now, h.frequency, weekTarget)) current = 0;
  return {
    ...h,
    weekTarget,
    weekCount,
    dueToday,
    todayCompleted: !!todayLog,
    todayLogId: todayLog?.log_id,
    current,
    longest,
    unit: weekTarget ? 'weeks' : 'days',
    totalCheckIns: rows.length,
    lastCompletion: rows[0]?.log_date,
  };
}
const active = () =>
  own()
    .filter((h) => h.status === 'active')
    .map(decorated);
function dates() {
  const counts = new Map();
  for (const entry of state.logs) counts.set(entry.log_date, (counts.get(entry.log_date) || 0) + 1);
  return counts;
}
function removeLinks(id) {
  state.links = state.links.filter((l) => l.habit_id !== id);
}
function demoOnly() {
  throw new Error('Sign in to connect with real people. This tour uses sample partners.');
}
function share(habitId, partnerId) {
  if (state.links.some((l) => l.habit_id === habitId && l.partner_id === partnerId))
    throw new Error('Already shared.');
  state.links.push({ id: ++state.seq, habit_id: habitId, owner_id: 1, partner_id: partnerId });
  save();
}

export const demoApi = {
  habits: () => own().map(decorated),
  summary: () => {
    const due = active().filter((h) => h.dueToday);
    const done = due.filter((h) => h.todayCompleted).length;
    const counts = dates();
    let currentStreak = 0,
      longestStreak = 0,
      last;
    for (const date of [...counts.keys()].sort()) {
      currentStreak = stepDay(date, -1) === last ? currentStreak + 1 : 1;
      longestStreak = Math.max(currentStreak, longestStreak);
      last = date;
    }
    if (!last || last < stepDay(dayOf(), -1)) currentStreak = 0;
    const score = state.logs.length * 10 + (due.length && done === due.length ? 50 : 0);
    return {
      today: dayOf(),
      todayDueCount: due.length,
      todayCompletedCount: done,
      currentStreak,
      longestStreak,
      totalCheckIns: state.logs.length,
      score,
      level: 1 + Math.floor(score / 1000),
    };
  },
  history: (months = 12) => {
    const counts = dates();
    const today = dayOf();
    const from = new Date();
    from.setDate(1);
    from.setMonth(from.getMonth() - months + 1);
    const dailyData = [];
    for (let date = dayOf(from); date <= today; date = stepDay(date, 1))
      dailyData.push({ date, count: counts.get(date) || 0 });
    return { today, dailyData };
  },
  stats: () => {
    const performance = active().map((h) => {
      const checked = new Set(entries(h.habit_id).map((l) => l.log_date));
      let totalCompleted = 0,
        totalPossible = 0,
        completions = 0,
        weekDone = 0,
        weekPossible = 0;
      for (let n = 29; n >= 0; n--) {
        const date = stepDay(dayOf(), -n);
        if (date < h.created_at.slice(0, 10) || !frequencyOpen(h.frequency, date)) continue;
        if (monday(date) === date) {
          weekDone = 0;
          weekPossible = 0;
        }
        if (!h.weekTarget || weekPossible < h.weekTarget) totalPossible++;
        weekPossible++;
        if (checked.has(date)) {
          completions++;
          if (!h.weekTarget || weekDone < h.weekTarget) totalCompleted++;
          weekDone++;
        }
      }
      return {
        ...h,
        completions,
        totalCompleted,
        totalPossible,
        completionRate: totalPossible ? Math.round((100 * totalCompleted) / totalPossible) : 0,
      };
    });
    const totalPossible = performance.reduce((sum, h) => sum + h.totalPossible, 0);
    const totalCompleted = performance.reduce((sum, h) => sum + h.totalCompleted, 0);
    return {
      performance,
      totalCompleted,
      totalPossible,
      completed: totalPossible ? Math.round((100 * totalCompleted) / totalPossible) : 0,
    };
  },
  detail: (id) => decorated(get(id)),
  create: (data) => {
    const habit = {
      ...data,
      user_id: 1,
      habit_id: ++state.seq,
      created_at: dayOf() + 'T12:00:00',
      status: 'active',
    };
    state.habits.push(habit);
    save();
    return habit;
  },
  edit: (id, data) => {
    Object.assign(get(id), data);
    save();
  },
  archive: (id, status) => {
    get(id).status = status;
    removeLinks(Number(id));
    save();
  },
  remove: (id) => {
    state.habits = state.habits.filter((h) => h.habit_id !== Number(id));
    state.logs = state.logs.filter((l) => l.habit_id !== Number(id));
    removeLinks(Number(id));
    save();
  },
  check: (id, day = dayOf()) => {
    const habit = get(id);
    if (!frequencyOpen(habit.frequency, day)) throw new Error('This is a rest day for this habit.');
    if (day > dayOf() || day < habit.created_at.slice(0, 10))
      throw new Error('Choose a date within the habit’s lifetime.');
    if (entries(Number(id)).some((l) => l.log_date === day))
      throw new Error('Already checked in for that day.');
    state.logs.push({
      log_id: ++state.seq,
      habit_id: Number(id),
      log_date: day,
      points_awarded: 10,
    });
    save();
  },
  logs: (id, page = 1) => {
    const logs = entries(Number(id));
    return {
      logs: logs.slice((page - 1) * 10, page * 10),
      pagination: { page, totalPages: Math.ceil(logs.length / 10), total: logs.length },
    };
  },
  undo: (id, logId) => {
    state.logs = state.logs.filter((l) => l.habit_id !== Number(id) || l.log_id !== logId);
    save();
  },
  friends: () => state.friends,
  pod: () =>
    state.friends.map((f) => ({
      ...f,
      totalHabits: state.links.filter((l) => l.owner_id === f.user_id).length,
      completedHabits: state.links.filter((l) => l.owner_id === f.user_id).length,
    })),
  requests: () => ({ requests: [], outgoing: [] }),
  search: demoOnly,
  invite: demoOnly,
  unfriend: (id) => {
    state.friends = state.friends.filter((f) => f.user_id !== id);
    state.links = state.links.filter((l) => l.partner_id !== id && l.owner_id !== id);
    save();
  },
  shared: () =>
    state.links.map((link) => {
      const habit = decorated(get(link.habit_id));
      const user = (id) => (id === 1 ? demoUser : state.friends.find((f) => f.user_id === id));
      return {
        ...link,
        habit,
        partner: user(link.partner_id),
        owner: user(link.owner_id),
        completed_today: link.owner_id === 1 ? habit.todayCompleted : true,
        streak: link.owner_id === 1 ? habit.current : 7,
        unit: habit.unit,
      };
    }),
  share,
  revoke: (id) => {
    state.links = state.links.filter((l) => l.id !== id);
    save();
  },
  overlaps: (id) =>
    state.links
      .filter((l) => l.owner_id === id)
      .flatMap((l) =>
        active()
          .filter((h) => h.name === get(l.habit_id).name)
          .map((h) => ({
            name: h.name,
            user_habit_id: h.habit_id,
            friend_habit_id: l.habit_id,
            paired: state.links.some((s) => s.habit_id === h.habit_id && s.partner_id === id),
          })),
      ),
  buddy: (mine, _theirs, id) => share(mine, id),
};
