const { dayKey, shift, dueOn, civilDay, isScheduled } = require('../../utils/calendar');
const { HttpError, requireFound } = require('../../utils/errors');
const { locked } = require('../../config/database');
const { accessible } = require('../habits/services');

const POINTS = 10;
const BONUS = 50;
function levelFor(score) {
  return 1 + Math.floor(score / 1000);
}

async function syncScore(tx, userId) {
  const totals = await tx.habitLog.aggregate({
    where: { user_id: userId },
    _sum: { points_awarded: true },
  });
  const total_score = totals._sum.points_awarded || 0;
  const data = { total_score, level: levelFor(total_score) };
  await tx.userScore.upsert({
    where: { user_id: userId },
    create: { user_id: userId, ...data },
    update: data,
  });
}

function dateWindow(day) {
  return { gte: new Date(day), lt: new Date(shift(day, 1)) };
}

// The bonus is attached to one completion. Undoing the day cannot leave an
// orphan bonus or accumulate a second bonus on a later check-in.
async function reconcileBonus(tx, userId, day, zone) {
  const { weekOf } = require('../../utils/calendar');
  const habits = await tx.habit.findMany({ where: { user_id: userId, status: 'active' } });
  const logs = await tx.habitLog.findMany({
    where: {
      user_id: userId,
      log_date: { gte: new Date(weekOf(day)), lt: new Date(shift(day, 1)) },
    },
    orderBy: { log_id: 'asc' },
  });
  const todays = logs.filter((log) => dayKey(log.log_date) === day);
  const daysById = new Map(habits.map((h) => [h.habit_id, []]));
  for (const log of logs) daysById.get(log.habit_id)?.push(dayKey(log.log_date));
  const due = habits.filter(
    (h) => civilDay(h.created_at, zone) <= day && dueOn(h.frequency, daysById.get(h.habit_id), day),
  );
  const completed = new Set(todays.map((l) => l.habit_id));
  const perfect = due.length > 0 && due.every((h) => completed.has(h.habit_id));
  const recipient = perfect && todays.find((log) => log.habit_id === due[0].habit_id);
  for (const log of todays) {
    const points = log.log_id === recipient?.log_id ? POINTS + BONUS : POINTS;
    if (log.points_awarded !== points)
      await tx.habitLog.update({ where: { log_id: log.log_id }, data: { points_awarded: points } });
  }
  await syncScore(tx, userId);
}

async function addLog(db, req, habitId, day) {
  const { userId, today, zone } = req;
  if (day > today) throw new HttpError(400, 'Future check-ins are not allowed.');
  return locked(db, [userId], async (tx) => {
    const habit = await accessible(tx, userId, habitId);
    if (habit.status !== 'active')
      throw new HttpError(409, 'Restore the habit before checking in.');
    if (day < civilDay(habit.created_at, zone))
      throw new HttpError(400, 'Choose a day after the habit started.');
    if (!isScheduled(day, habit.frequency))
      throw new HttpError(400, 'This is a rest day for this habit.');
    const existing = await tx.habitLog.findFirst({
      where: { user_id: userId, habit_id: habitId, log_date: dateWindow(day) },
    });
    if (existing) throw new HttpError(409, 'Already checked in for that day.');
    const log = await tx.habitLog.create({
      data: {
        habit_id: habitId,
        user_id: userId,
        log_date: new Date(day),
        completed_at: new Date(),
        points_awarded: POINTS,
      },
    });
    await reconcileBonus(tx, userId, day, zone);
    return tx.habitLog.findUniqueOrThrow({ where: { log_id: log.log_id } });
  });
}

async function removeLog(db, req, habitId, logId) {
  return locked(db, [req.userId], async (tx) => {
    await accessible(tx, req.userId, habitId);
    const log = requireFound(
      await tx.habitLog.findFirst({
        where: { log_id: logId, user_id: req.userId, habit_id: habitId },
      }),
    );
    await tx.habitLog.delete({ where: { log_id: logId } });
    await reconcileBonus(tx, req.userId, dayKey(log.log_date), req.zone);
  });
}

module.exports = { addLog, removeLog, syncScore, levelFor };
