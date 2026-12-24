const { dayKey, civilDay, percent, dueOn, shift, performance } = require('../../utils/calendar');
const { streak } = require('../../utils/streakCalculator');
const { levelFor, syncScore } = require('../logs/services');
const { locked } = require('../../config/database');
const { updateSharedFlag } = require('../habits/services');

async function activity(db, { userId, zone, today }) {
  const [habits, logs] = await db.$transaction([
    db.habit.findMany({ where: { user_id: userId, status: 'active' }, orderBy: { name: 'asc' } }),
    db.habitLog.findMany({
      where: { user_id: userId },
      select: { habit_id: true, log_date: true, points_awarded: true },
    }),
  ]);
  const dates = new Map(habits.map((h) => [h.habit_id, new Set()]));
  const counts = new Map();
  let score = 0;
  for (const log of logs) {
    const day = dayKey(log.log_date);
    dates.get(log.habit_id)?.add(day);
    counts.set(day, (counts.get(day) || 0) + 1);
    score += log.points_awarded;
  }
  const active = habits.map((h) => ({
    ...h,
    days: [...dates.get(h.habit_id)],
    started: civilDay(h.created_at, zone),
  }));
  return { active, counts, score, today };
}

function summary({ active, counts, score, today }) {
  const { current, longest } = streak([...counts.keys()], today);
  const due = active.filter((h) => dueOn(h.frequency, h.days, today));
  const done = due.filter((h) => h.days.includes(today)).length;
  return {
    today,
    score,
    level: levelFor(score),
    currentStreak: current,
    longestStreak: longest,
    todayCompletion: percent(done, due.length),
    activeHabitsCount: active.length,
    todayCompletedCount: done,
    todayDueCount: due.length,
    totalCheckIns: [...counts.values()].reduce((sum, n) => sum + n, 0),
  };
}

function history({ active, counts, today }, months) {
  const start = new Date(today);
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() - months + 1);
  const dailyData = [];
  for (let date = dayKey(start); date <= today; date = shift(date, 1)) {
    const due = active.filter((h) => h.started <= date && dueOn(h.frequency, h.days, date));
    const completed = due.filter((h) => h.days.includes(date)).length;
    dailyData.push({
      date,
      count: counts.get(date) || 0,
      completed,
      total: due.length,
      completionRate: percent(completed, due.length),
    });
  }
  return { today, dailyData };
}

function statistics({ active, today }) {
  const start = shift(today, -29);
  const rows = active.map((h) => {
    const from = h.started > start ? h.started : start;
    const actual = h.days.filter((day) => day >= from && day <= today).length;
    return {
      habit_id: h.habit_id,
      name: h.name,
      completions: actual,
      ...streak(h.days, today, h.frequency),
      ...performance(h, h.days, from, today),
    };
  });
  const totalPossible = rows.reduce((sum, h) => sum + h.totalPossible, 0);
  const totalCompleted = rows.reduce((sum, h) => sum + h.totalCompleted, 0);
  const completed = percent(totalCompleted, totalPossible);
  return {
    today,
    totalPossible,
    totalCompleted,
    completed,
    missed: totalPossible ? 100 - completed : 0,
    performance: rows,
  };
}

async function deleteAccount(db, userId) {
  return locked(db, [userId], async (tx) => {
    const owned = await tx.habit.findMany({
      where: { user_id: userId },
      select: { habit_id: true },
    });
    const ids = owned.map((h) => h.habit_id);
    const shares = await tx.sharedHabit.findMany({
      where: { partner_id: userId },
      select: { habit_id: true },
    });
    const dependents = await tx.habitLog.findMany({
      where: { habit_id: { in: ids }, user_id: { not: userId } },
      distinct: ['user_id'],
      select: { user_id: true },
    });
    await tx.sharedHabit.deleteMany({
      where: { OR: [{ owner_id: userId }, { partner_id: userId }, { habit_id: { in: ids } }] },
    });
    for (const link of shares) await updateSharedFlag(tx, link.habit_id);
    await tx.friendship.deleteMany({ where: { OR: [{ friend_id: userId }, { user_id: userId }] } });
    await tx.habitLog.deleteMany({
      where: { OR: [{ user_id: userId }, { habit_id: { in: ids } }] },
    });
    for (const other of dependents) await syncScore(tx, other.user_id);
    await tx.habit.deleteMany({ where: { user_id: userId } });
    await tx.userBadge.deleteMany({ where: { user_id: userId } });
    await tx.userScore.deleteMany({ where: { user_id: userId } });
    await tx.users.delete({ where: { user_id: userId } });
  });
}
module.exports = { activity, summary, history, statistics, deleteAccount };
