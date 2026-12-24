const { requireFound } = require('../../utils/errors');
const { dayKey, dueOn, daysInWeek, weeklyTarget } = require('../../utils/calendar');
const { streak } = require('../../utils/streakCalculator');

function pair(a, b) {
  return {
    OR: [
      { user_id: a, friend_id: b },
      { user_id: b, friend_id: a },
    ],
  };
}

async function accepted(tx, a, b) {
  return requireFound(
    await tx.friendship.findFirst({ where: { ...pair(a, b), status: 'ACCEPTED' } }),
    'Friendship unavailable.',
  );
}

async function owned(tx, userId, habitId) {
  return requireFound(
    await tx.habit.findFirst({ where: { habit_id: habitId, user_id: userId } }),
    'Habit unavailable.',
  );
}

async function accessible(tx, userId, habitId) {
  const habit = requireFound(
    await tx.habit.findUnique({ where: { habit_id: habitId } }),
    'Habit unavailable.',
  );
  if (habit.user_id === userId) return habit;
  const link = await tx.sharedHabit.findFirst({
    where: { habit_id: habitId, owner_id: habit.user_id, partner_id: userId },
  });
  requireFound(link && habit.status === 'active', 'Habit unavailable.');
  await accepted(tx, userId, habit.user_id);
  // Owners' goals and personal deadlines stay private, even for partners.
  const { habit_id, user_id, name, frequency, status, created_at } = habit;
  return { habit_id, user_id, name, frequency, status, created_at, partnerHabit: true };
}

async function logsByHabit(tx, userId, ids) {
  const byId = new Map(ids.map((id) => [id, []]));
  if (!ids.length) return byId;
  const rows = await tx.habitLog.findMany({
    where: { user_id: userId, habit_id: { in: ids } },
    select: { log_id: true, habit_id: true, log_date: true },
    orderBy: { log_date: 'desc' },
  });
  for (const row of rows) byId.get(row.habit_id).push(row);
  return byId;
}

function progress(habit, logs, today) {
  const days = [...new Set(logs.map((log) => dayKey(log.log_date)))];
  const todayLog = logs.find((log) => dayKey(log.log_date) === today);
  return {
    ...habit,
    ...streak(days, today, habit.frequency),
    todayCompleted: Boolean(todayLog),
    todayLogId: todayLog?.log_id ?? null,
    dueToday: habit.status === 'active' && dueOn(habit.frequency, days, today),
    weekCount: daysInWeek(days, today),
    weekTarget: weeklyTarget(habit.frequency),
    lastCompletion: days[0] ?? null,
    totalCheckIns: days.length,
  };
}

async function withProgress(tx, userId, habits, today) {
  const grouped = await logsByHabit(
    tx,
    userId,
    habits.map((h) => h.habit_id),
  );
  return habits.map((habit) => progress(habit, grouped.get(habit.habit_id), today));
}

async function updateSharedFlag(tx, habitId) {
  const count = await tx.sharedHabit.count({ where: { habit_id: habitId } });
  await tx.habit.updateMany({ where: { habit_id: habitId }, data: { is_shared: count > 0 } });
}

module.exports = {
  pair,
  accepted,
  owned,
  accessible,
  logsByHabit,
  progress,
  withProgress,
  updateSharedFlag,
};
