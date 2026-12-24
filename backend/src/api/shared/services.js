const { accepted, owned, updateSharedFlag } = require('../habits/services');
const { publicProfile } = require('../../middleware/auth');
const { HttpError, requireFound } = require('../../utils/errors');
const { locked } = require('../../config/database');
const { dayKey } = require('../../utils/calendar');
const { streak } = require('../../utils/streakCalculator');

function otherId(link, userId) {
  return link.owner_id === userId ? link.partner_id : link.owner_id;
}
async function acceptedFriends(tx, userId) {
  const rows = await tx.friendship.findMany({
    where: { status: 'ACCEPTED', OR: [{ user_id: userId }, { friend_id: userId }] },
    include: { user: { select: publicProfile }, friend: { select: publicProfile } },
    orderBy: { id: 'desc' },
  });
  return rows.map((f) => ({ ...(f.user_id === userId ? f.friend : f.user), friendship_id: f.id }));
}

// Return only explicitly shared habits. Treat stale links and rows whose claimed
// owner does not own the habit as unusable, including rows from earlier versions.
async function visibleLinks(tx, userId) {
  const friends = await acceptedFriends(tx, userId);
  const allowed = new Set(friends.map((f) => f.user_id));
  const rows = await tx.sharedHabit.findMany({
    where: { OR: [{ owner_id: userId }, { partner_id: userId }] },
    include: {
      habit: {
        select: { habit_id: true, name: true, frequency: true, user_id: true, status: true },
      },
      owner: { select: publicProfile },
      partner: { select: publicProfile },
    },
    orderBy: { id: 'desc' },
  });
  return rows.filter(
    (link) =>
      allowed.has(otherId(link, userId)) &&
      link.habit.user_id === link.owner_id &&
      link.habit.status === 'active',
  );
}

async function sharedProgress(tx, userId, today) {
  const rows = await visibleLinks(tx, userId);
  if (!rows.length) return [];
  const logs = await tx.habitLog.findMany({
    where: { OR: rows.map((r) => ({ habit_id: r.habit_id, user_id: r.owner_id })) },
    select: { habit_id: true, log_date: true },
    orderBy: { log_date: 'desc' },
  });
  const byHabit = new Map(rows.map((r) => [r.habit_id, []]));
  for (const log of logs) byHabit.get(log.habit_id).push(dayKey(log.log_date));
  return rows.map((r) => {
    const days = byHabit.get(r.habit_id);
    const { current, unit } = streak(days, today, r.habit.frequency);
    return {
      ...r,
      streak: current,
      unit,
      last_completion: days[0] || null,
      completed_today: days.includes(today),
    };
  });
}

async function overlaps(tx, userId, friendId) {
  await accepted(tx, userId, friendId);
  const mine = await tx.habit.findMany({
    where: { user_id: userId, status: 'active' },
    select: { name: true, habit_id: true },
  });
  const links = await visibleLinks(tx, userId);
  const incoming = links.filter((l) => l.owner_id === friendId);
  const shared = new Set(links.filter((l) => l.partner_id === friendId).map((l) => l.habit_id));
  return incoming.flatMap((link) =>
    mine
      .filter((h) => h.name.toLowerCase() === link.habit.name.toLowerCase())
      .map((h) => ({
        name: h.name,
        user_habit_id: h.habit_id,
        friend_habit_id: link.habit_id,
        paired: shared.has(h.habit_id),
      })),
  );
}

async function share(db, userId, habitId, partnerId, reciprocalId) {
  if (userId === partnerId) throw new HttpError(400, 'Choose a friend.');
  return locked(db, [userId, partnerId], async (tx) => {
    await accepted(tx, userId, partnerId);
    const habit = await owned(tx, userId, habitId);
    if (habit.status !== 'active') throw new HttpError(409, 'Restore this habit before sharing.');
    if (reciprocalId) {
      const matches = await overlaps(tx, userId, partnerId);
      requireFound(
        matches.find((m) => m.user_habit_id === habitId && m.friend_habit_id === reciprocalId),
        'Your friend needs to share their matching habit first.',
      );
    }
    const link = await tx.sharedHabit.create({
      data: { habit_id: habitId, owner_id: userId, partner_id: partnerId },
    });
    await updateSharedFlag(tx, habitId);
    return link;
  });
}

async function revoke(db, userId, scope) {
  return locked(db, [userId], async (tx) => {
    const link = requireFound(
      await tx.sharedHabit.findFirst({
        where: { ...scope, OR: [{ owner_id: userId }, { partner_id: userId }] },
      }),
    );
    await tx.sharedHabit.delete({ where: { id: link.id } });
    await updateSharedFlag(tx, link.habit_id);
  });
}

module.exports = { acceptedFriends, visibleLinks, sharedProgress, overlaps, share, revoke };
