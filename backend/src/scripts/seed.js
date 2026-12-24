// This fixture only inserts a new account. It never resets an existing one.
const { randomBytes } = require('node:crypto');
const bcrypt = require('bcryptjs');
require('../config');
const { prisma } = require('../config/database');
const { shift, dayKey } = require('../utils/calendar');
const { syncScore } = require('../api/logs/services');

async function main() {
  const target = new URL(process.env.DATABASE_URL);
  if (
    !['127.0.0.1', 'localhost'].includes(target.hostname) ||
    target.protocol !== 'postgresql:' ||
    !['/momentum_demo', '/momentum_test'].includes(target.pathname) ||
    target.search ||
    target.hash ||
    process.env.RENDER === 'true' ||
    process.env.NODE_ENV === 'production'
  ) {
    throw new Error('Seed only an isolated local momentum_demo or momentum_test database.');
  }
  const chosen = process.env.DEMO_PASSWORD;
  if (!chosen || chosen.length < 12 || Buffer.byteLength(chosen) > 72)
    throw new Error('Set DEMO_PASSWORD to 12–72 bytes.');
  const password = await bcrypt.hash(chosen, 12);
  const username = 'explorer_' + randomBytes(4).toString('hex');
  const email = username + '@example.test';
  const today = dayKey(new Date());
  await prisma.$transaction(async (tx) => {
    const { user_id } = await tx.users.create({
      data: { email, password, username, name: 'Alex' },
    });
    const examples = [
      ['Morning walk', 'Twenty quiet minutes', '08:30'],
      ['Read a chapter', 'Keep a notebook nearby', '21:00'],
      ['Drink water', 'Fill a bottle before lunch', null],
    ];
    for (const [index, [name, goal, daily_deadline]] of examples.entries()) {
      const { habit_id } = await tx.habit.create({
        data: {
          user_id,
          name,
          goal,
          daily_deadline,
          frequency: 'daily',
          created_at: new Date(shift(today, -30)),
        },
      });
      const data = [];
      for (let n = 0; n < 30; n++) {
        if ((n === 0 && index > 0) || (n + index) % 7 === 3) continue;
        const log_date = new Date(shift(today, -n));
        data.push({ habit_id, user_id, log_date, completed_at: log_date, points_awarded: 10 });
      }
      await tx.habitLog.createMany({ data });
    }
    await syncScore(tx, user_id);
  });
  console.log('Created local example:', email);
}
main()
  .catch((error) => {
    console.error(error.code || (error.name === 'Error' ? error.message : 'Seed failed.'));
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
