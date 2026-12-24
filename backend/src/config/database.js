const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function readiness(db, deadline = 3500) {
  // Check the model columns the application actually reads. SELECT 1 alone
  // would pass on a brand-new database without Momentum's migrations.
  let timeout;
  try {
    return await Promise.race([
      db
        .$transaction([
          db.users.findFirst({ select: { user_id: true, role: true, profile_picture_url: true } }),
          db.habit.findFirst({ select: { goal: true, daily_deadline: true } }),
          db.habitLog.findFirst({ select: { log_date: true } }),
          db.sharedHabit.findFirst({ select: { id: true } }),
          db.friendship.findFirst({ select: { id: true } }),
          db.userScore.findFirst({ select: { id: true } }),
        ])
        .then(() => true),
      new Promise((resolve) => {
        timeout = setTimeout(() => resolve(false), deadline);
      }),
    ]);
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

// Race-prone operations lock the relevant users in one order. Retry only
// conflicts for transactions that contain database work exclusively.
async function locked(db, ids, operation) {
  const keys = [...new Set(ids)].sort((a, b) => a - b);
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(
        async (tx) => {
          for (const key of keys) {
            const rows =
              await tx.$queryRaw`SELECT user_id FROM users WHERE user_id = ${key} FOR UPDATE`;
            if (!rows.length) {
              const { HttpError } = require('../utils/errors');
              throw new HttpError(404, 'Account unavailable.');
            }
          }
          return operation(tx);
        },
        { isolationLevel: 'Serializable', timeout: 12000 },
      );
    } catch (e) {
      if (e.code !== 'P2034' || attempt >= 2) throw e;
    }
  }
}

module.exports = { prisma, readiness, locked };
