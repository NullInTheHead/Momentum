const { Router } = require('express');
const { username, body, validateParams } = require('../../middleware/validation');
const { publicProfile } = require('../../middleware/auth');
const { HttpError, requireFound } = require('../../utils/errors');
const { locked } = require('../../config/database');
const { pair, accepted, updateSharedFlag, withProgress } = require('../habits/services');
const { acceptedFriends, overlaps, sharedProgress } = require('../shared/services');

module.exports = function friendsRoutes(db) {
  const router = Router();
  router.post('/search', async (req, res) => {
    const input = body(req, { username: username.required() });
    const users = await db.users.findMany({
      where: { username: input.username, user_id: { not: req.userId } },
      select: publicProfile,
    });
    res.json({ success: true, users });
  });
  router.post('/request', async (req, res) => {
    const { friendUsername } = body(req, { friendUsername: username.required() });
    const other = requireFound(
      await db.users.findUnique({ where: { username: friendUsername }, select: { user_id: true } }),
    );
    const peer = other.user_id;
    if (peer === req.userId) throw new HttpError(400, 'You cannot invite yourself.');
    const friendship = await locked(db, [req.userId, peer], async (tx) => {
      const previous = await tx.friendship.findFirst({ where: pair(req.userId, peer) });
      if (previous) throw new HttpError(409, 'Already friends or awaiting a response.');
      return tx.friendship.create({
        data: { user_id: req.userId, friend_id: peer, status: 'PENDING' },
      });
    });
    res.status(201).json({ success: true, friendship });
  });
  router.get('/requests', async (req, res) => {
    const pending = await db.friendship.findMany({
      where: { status: 'PENDING', OR: [{ friend_id: req.userId }, { user_id: req.userId }] },
      include: { user: { select: publicProfile }, friend: { select: publicProfile } },
      orderBy: { created_at: 'desc' },
    });
    res.json({
      success: true,
      requests: pending.filter((f) => f.friend_id === req.userId),
      outgoing: pending.filter((f) => f.user_id === req.userId),
    });
  });
  router.post('/accept/:friendshipId', async (req, res) => {
    const { friendshipId } = validateParams(req);
    const result = await db.friendship.updateMany({
      where: { id: friendshipId, friend_id: req.userId, status: 'PENDING' },
      data: { status: 'ACCEPTED' },
    });
    requireFound(result.count);
    res.json({ success: true });
  });
  router.delete('/reject/:friendshipId', async (req, res) => {
    const { friendshipId } = validateParams(req);
    const result = await db.friendship.deleteMany({
      where: {
        id: friendshipId,
        status: 'PENDING',
        OR: [{ friend_id: req.userId }, { user_id: req.userId }],
      },
    });
    requireFound(result.count);
    res.json({ success: true });
  });
  router.get('/', async (req, res) =>
    res.json({ success: true, friends: await acceptedFriends(db, req.userId) }),
  );
  router.get('/:friendId/overlapping-habits', async (req, res) => {
    const { friendId } = validateParams(req);
    res.json({ success: true, overlapping_habits: await overlaps(db, req.userId, friendId) });
  });
  router.get('/pod', async (req, res) => {
    const habits = await db.habit.findMany({ where: { user_id: req.userId, status: 'active' } });
    const mine = await withProgress(db, req.userId, habits, req.today);
    const friends = await acceptedFriends(db, req.userId);
    const shared = await sharedProgress(db, req.userId, req.today);
    const podMembers = friends.map((friend) => {
      const rows = shared.filter((r) => r.owner_id === friend.user_id);
      return {
        ...friend,
        totalHabits: rows.length,
        completedHabits: rows.filter((r) => r.completed_today).length,
      };
    });
    res.json({
      success: true,
      podMembers,
      userProgress: {
        totalHabits: mine.length,
        completedHabits: mine.filter((h) => h.todayCompleted).length,
      },
    });
  });
  router.delete('/:friendId', async (req, res) => {
    const { friendId } = validateParams(req);
    await locked(db, [req.userId, friendId], async (tx) => {
      await accepted(tx, req.userId, friendId);
      const where = {
        OR: [
          { owner_id: req.userId, partner_id: friendId },
          { owner_id: friendId, partner_id: req.userId },
        ],
      };
      const links = await tx.sharedHabit.findMany({ where, select: { habit_id: true } });
      await tx.sharedHabit.deleteMany({ where });
      await tx.friendship.deleteMany({ where: pair(req.userId, friendId) });
      for (const link of links) await updateSharedFlag(tx, link.habit_id);
    });
    res.json({ success: true });
  });
  return router;
};
