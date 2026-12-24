const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function readiness(db, deadline = 6000) {
  // PostgreSQL resolves column names and SELECT privileges even with LIMIT 0.
  // This checks the deployed schema in one round trip without reading user data.
  let timeout;
  try {
    return await Promise.race([
      db.$queryRaw`
        SELECT u.user_id, u.role::text, u.profile_picture_url, h.goal, h.daily_deadline,
               l.log_date, s.id AS shared_id, f.id AS friendship_id, sc.id AS score_id,
               b.badge_id, ub.id AS user_badge_id
        FROM users u, "Habit" h, "HabitLog" l, "SharedHabit" s,
             "Friendship" f, "UserScore" sc, "Badge" b, "UserBadge" ub
        LIMIT 0
      `.then(() => true),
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
