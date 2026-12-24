const { Router } = require('express');
const { Joi, body, query, pagination, validateParams } = require('../../middleware/validation');
const { validDay } = require('../../utils/calendar');
const { accessible } = require('../habits/services');
const { addLog, removeLog } = require('./services');

module.exports = function logRoutes(db) {
  const router = Router();
  router.post('/:habitId/logs', async (req, res) => {
    const { habitId } = validateParams(req);
    const input = body(req, {
      log_date: Joi.string()
        .custom((value, h) => (validDay(value) ? value : h.error('any.invalid')))
        .messages({ 'any.invalid': 'Enter a valid date in YYYY-MM-DD format.' }),
    });
    const log = await addLog(db, req, habitId, input.log_date || req.today);
    res.status(201).json({ success: true, log });
  });
  router.get('/:habitId/logs', async (req, res) => {
    const { habitId } = validateParams(req);
    const { page, limit } = query(req, pagination);
    await accessible(db, req.userId, habitId);
    const where = { habit_id: habitId, user_id: req.userId };
    const [logs, total] = await db.$transaction([
      db.habitLog.findMany({
        where,
        orderBy: { log_date: 'desc' },
        take: limit,
        skip: (page - 1) * limit,
      }),
      db.habitLog.count({ where }),
    ]);
    res.json({
      success: true,
      logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  });
  router.delete('/:habitId/logs/:logId', async (req, res) => {
    const { habitId, logId } = validateParams(req);
    await removeLog(db, req, habitId, logId);
    res.json({ success: true });
  });
  return router;
};
