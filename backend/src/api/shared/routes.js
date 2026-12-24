const { Router } = require('express');
const { body, id, validateParams, query } = require('../../middleware/validation');
const { requireFound, HttpError } = require('../../utils/errors');
const { share, revoke, sharedProgress } = require('./services');

module.exports = function sharedRoutes(db) {
  const router = Router();
  router.get('/', async (req, res) => {
    const sharedHabits = await sharedProgress(db, req.userId, req.today);
    res.json({ success: true, sharedHabits });
  });
  router.post(['/', '/share'], async (req, res) => {
    const { habitId, partnerId } = body(req, { habitId: id, partnerId: id });
    const sharedHabit = await share(db, req.userId, habitId, partnerId);
    res.status(201).json({ success: true, sharedHabit });
  });
  router.post('/create-buddy', async (req, res) => {
    const { userHabitId, friendHabitId, friendId } = body(req, {
      userHabitId: id,
      friendHabitId: id,
      friendId: id,
    });
    const link = await share(db, req.userId, userHabitId, friendId, friendHabitId);
    res.status(201).json({ success: true, sharedHabits: [link] });
  });
  router.get('/buddy-progress/:habitId', async (req, res) => {
    const { habitId } = validateParams(req);
    const { partnerId, friendHabitId } = query(req, {
      partnerId: id.optional(),
      friendHabitId: id.optional(),
    });
    const all = await sharedProgress(db, req.userId, req.today);
    const mine = all.filter(
      (l) =>
        l.habit_id === habitId &&
        l.owner_id === req.userId &&
        (!partnerId || l.partner_id === partnerId),
    );
    const matches = all.filter(
      (other) =>
        other.partner_id === req.userId &&
        (!friendHabitId || other.habit_id === friendHabitId) &&
        mine.some(
          (link) =>
            link.partner_id === other.owner_id &&
            link.habit.name.toLowerCase() === other.habit.name.toLowerCase(),
        ),
    );
    if (matches.length > 1) throw new HttpError(409, 'Specify the partner and matching habit.');
    const link = requireFound(matches[0], 'No mutually shared habit.');
    res.json({
      success: true,
      partner: link.owner,
      streak: link.streak,
      unit: link.unit,
      last_completion: link.last_completion,
      completed_today: link.completed_today,
    });
  });
  router.delete('/remove-buddy/:sharedHabitId', async (req, res) => {
    const { sharedHabitId } = validateParams(req);
    await revoke(db, req.userId, { id: sharedHabitId });
    res.json({ success: true });
  });
  router.delete(['/unshare/:habitId/:partnerId', '/:habitId/:partnerId'], async (req, res) => {
    const { habitId, partnerId } = validateParams(req);
    await revoke(db, req.userId, { habit_id: habitId, partner_id: partnerId });
    res.json({ success: true });
  });
  return router;
};
