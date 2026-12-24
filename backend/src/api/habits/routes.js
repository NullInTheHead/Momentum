const { Router } = require('express');
const {
  body,
  query,
  validateParams,
  Joi,
  pagination,
  validate,
  name,
} = require('../../middleware/validation');
const { frequencies } = require('../../utils/calendar');
const { locked } = require('../../config/database');
const { owned, accessible, withProgress } = require('./services');
const { syncScore } = require('../logs/services');

const fields = {
  name,
  frequency: Joi.string().valid(...frequencies),
  daily_deadline: Joi.string()
    .pattern(/^([01]\d|2[0-3]):[0-5]\d$/)
    .allow('', null)
    .empty('')
    .default(null),
  goal: Joi.string().trim().max(191).allow('', null).empty('').default(null),
};
const status = Joi.string().valid('active', 'archived');

module.exports = function habitRoutes(db) {
  const router = Router();
  router.get('/', async (req, res) => {
    const {
      page,
      limit,
      search,
      status: filter,
      sortBy,
      sortOrder,
    } = query(req, {
      ...pagination,
      status,
      search: Joi.string().trim().max(100).allow(''),
      sortBy: Joi.string()
        .valid('created_at', 'updated_at', 'name', 'daily_deadline')
        .default('created_at'),
      sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
    });
    const where = {
      user_id: req.userId,
      ...(filter && { status: filter }),
      // PostgreSQL uses ILIKE for insensitive search. Treat wildcards as literal input.
      ...(search && { name: { contains: search.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' } }),
    };
    const [rows, total] = await db.$transaction([
      db.habit.findMany({
        where,
        orderBy: [{ [sortBy]: sortOrder }, { habit_id: 'desc' }],
        take: limit,
        skip: (page - 1) * limit,
      }),
      db.habit.count({ where }),
    ]);
    const habits = await withProgress(db, req.userId, rows, req.today);
    res.json({
      success: true,
      habits,
      today: req.today,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  });
  router.post('/', async (req, res) => {
    const data = body(req, {
      ...fields,
      name: name.required(),
      frequency: fields.frequency.required(),
    });
    const habit = await locked(db, [req.userId], (tx) =>
      tx.habit.create({ data: { ...data, user_id: req.userId, status: 'active' } }),
    );
    res.status(201).json({ success: true, habit });
  });
  router.get('/:id', async (req, res) => {
    const { id } = validateParams(req);
    const record = await accessible(db, req.userId, id);
    const [habit] = await withProgress(db, req.userId, [record], req.today);
    res.json({ success: true, habit, today: req.today });
  });
  router.put('/:id', async (req, res) => {
    const { id } = validateParams(req);
    const input = validate(
      req.body,
      Joi.object(fields).min(1).required().prefs({ noDefaults: true }),
    );
    const data = { ...input };
    for (const key of ['daily_deadline', 'goal']) if (req.body[key] === '') data[key] = null;
    const habit = await locked(db, [req.userId], async (tx) => {
      await owned(tx, req.userId, id);
      return tx.habit.update({ where: { habit_id: id }, data });
    });
    res.json({ success: true, habit });
  });
  router.patch('/:id/archive', async (req, res) => {
    const { id } = validateParams(req);
    const input = body(req, { status: status.required() });
    const habit = await locked(db, [req.userId], async (tx) => {
      await owned(tx, req.userId, id);
      if (input.status === 'archived') await tx.sharedHabit.deleteMany({ where: { habit_id: id } });
      return tx.habit.update({
        where: { habit_id: id },
        data: { ...input, ...(input.status === 'archived' && { is_shared: false }) },
      });
    });
    res.json({ success: true, habit });
  });
  router.delete('/:id', async (req, res) => {
    const { id } = validateParams(req);
    await locked(db, [req.userId], async (tx) => {
      await owned(tx, req.userId, id);
      const people = await tx.habitLog.findMany({
        where: { habit_id: id },
        distinct: ['user_id'],
        select: { user_id: true },
      });
      await tx.sharedHabit.deleteMany({ where: { habit_id: id } });
      await tx.habitLog.deleteMany({ where: { habit_id: id } });
      await tx.habit.delete({ where: { habit_id: id } });
      for (const person of people) await syncScore(tx, person.user_id);
    });
    res.json({ success: true });
  });
  return router;
};
