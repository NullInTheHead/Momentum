const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const request = require('supertest');
const sharp = require('sharp');

const { testDatabaseUrl } = require('../../src/scripts/test-database');
process.env.DATABASE_URL = testDatabaseUrl();
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.NODE_ENV = 'test';
const { createApp } = require('../../src/app');
const { prisma } = require('../../src/config/database');
const { dayKey, shift } = require('../../src/utils/calendar');
const { deleteAccount } = require('../../src/api/user/services');
const app = createApp();
const password = randomBytes(16).toString('hex');
const ids = new Set();

function client() {
  return request.agent(app).set('X-Momentum', '1').set('X-Time-Zone', 'UTC');
}
async function participant() {
  const agent = client();
  const username = 'u_' + randomBytes(7).toString('hex');
  const email = username + '@example.test';
  const response = await agent
    .post('/api/auth/signup')
    .send({ username, email, password })
    .expect(201);
  const user = response.body.user;
  ids.add(user.user_id);
  assert.equal(user.email, email);
  assert.ok(!('password' in user));
  return { agent, user, cookie: response.headers['set-cookie'][0].split(';')[0] };
}
async function habit(account, name = 'Walk') {
  const result = await account.agent
    .post('/api/habits')
    .send({ name, frequency: 'daily', daily_deadline: '09:00', goal: 'private target' })
    .expect(201);
  return result.body.habit.habit_id;
}
async function connect(a, b) {
  const request = await a.agent
    .post('/api/friends/request')
    .send({ friendUsername: b.user.username })
    .expect(201);
  const id = request.body.friendship.id;
  await b.agent.post('/api/friends/accept/' + id).expect(200);
}
before(async () => {
  await request(app).get('/ready').expect(200);
});
after(async () => {
  try {
    for (const id of ids) await deleteAccount(prisma, id);
  } finally {
    await prisma.$disconnect();
  }
});

test('signup, session recovery, logout replay, login and profile verification', async () => {
  const { agent, user, cookie } = await participant();
  assert.equal((await agent.get('/api/auth/me').expect(200)).body.user.user_id, user.user_id);
  await agent.post('/api/auth/logout').expect(200);
  await agent.get('/api/auth/me').expect(401);
  await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401);
  await agent
    .post('/api/auth/login')
    .send({ email: user.email, password: 'incorrect' })
    .expect(401);
  const login = await agent
    .post('/auth/login')
    .send({ email: user.email.toUpperCase(), password })
    .expect(200);
  assert.ok(!('token' in login.body));
  assert.match(login.headers['set-cookie'][0], /HttpOnly/);
  await agent.put('/api/user/profile').send({ role: 'ADMIN' }).expect(400);
  await agent.put('/api/user/profile').send({ email: 'new@example.test' }).expect(403);
  const profile = await agent
    .put('/api/user/profile')
    .send({ name: 'Sky', email: 'new' + user.email, currentPassword: password })
    .expect(200);
  assert.equal(profile.body.user.name, 'Sky');
  assert.equal((await agent.get('/api/auth/me')).body.user.email, 'new' + user.email);
  await agent
    .post('/api/user/profile/upload-picture')
    .attach('profilePicture', Buffer.from('invalid'), 'bad.jpg')
    .expect(400);
  const image = await sharp({
    create: { width: 30, height: 30, channels: 3, background: '#ffaacc' },
  })
    .png()
    .toBuffer();
  const output = await agent
    .post('/api/user/profile/upload-picture')
    .attach('profilePicture', image, 'valid.png')
    .expect(200);
  assert.match(output.body.profile_picture_url, /^data:image\/jpeg;base64,/);
  await agent.put('/api/user/profile').send({ profile_picture_url: null }).expect(200);
  await agent.delete('/api/user/account').send({ currentPassword: 'wrong' }).expect(403);
});

test('validation, paging, editing, archive and calendar boundaries', async () => {
  const a = await participant();
  const api = a.agent;
  await api.post('/api/habits').send({ name: '', frequency: 'daily' }).expect(400);
  await api.post('/api/habits').send({ name: 'Walk', frequency: 'sometimes' }).expect(400);
  await api
    .post('/api/habits')
    .send({ name: 'Walk', frequency: 'daily', daily_deadline: '24:75' })
    .expect(400);
  await api.get('/api/habits?sortBy=password').expect(400);
  await api.get('/api/habits?page=-3').expect(400);
  await api.get('/api/habits/xyz').expect(400);
  await api.get('/api/habits').set('X-Time-Zone', 'fake').expect(400);
  const id = await habit(a);
  const path = '/api/habits/' + id;
  const update = await api.put(path).send({ name: 'Stretch' }).expect(200);
  assert.equal(update.body.habit.goal, 'private target');
  assert.equal((await api.get('/api/habits?search=sTre&limit=1')).body.pagination.total, 1);
  assert.equal((await api.get('/api/habits?search=%25')).body.pagination.total, 0);
  assert.equal((await api.get('/api/habits?search=_')).body.pagination.total, 0);
  await api.put(path).send({ goal: null, daily_deadline: null }).expect(200);
  for (const day of [
    '2026-02-30',
    '2025-05-01T03:30:00Z',
    shift(dayKey(new Date()), 1),
    shift(dayKey(new Date()), -1),
  ])
    await api
      .post(path + '/logs')
      .send({ log_date: day })
      .expect(400);
  await api
    .patch(path + '/archive')
    .send({ status: 'archived' })
    .expect(200);
  await api
    .post(path + '/logs')
    .send({})
    .expect(409);
  await api
    .patch(path + '/archive')
    .send({ status: 'active' })
    .expect(200);
  await api.delete(path).expect(200);
  await api.get(path).expect(404);
});

test('simultaneous check-ins credit once and undo reverses a full-day bonus', async () => {
  const a = await participant();
  const first = await habit(a);
  const second = await habit(a, 'Read');
  const path = '/api/habits/' + first + '/logs';
  const attempts = await Promise.all([a.agent.post(path).send({}), a.agent.post(path).send({})]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 409]);
  const initial = attempts.find((r) => r.status === 201).body.log;
  const summary = async () => (await a.agent.get('/api/user/summary').expect(200)).body;
  assert.equal((await summary()).score, 10);
  await a.agent
    .post('/api/habits/' + second + '/logs')
    .send({})
    .expect(201);
  assert.equal((await summary()).score, 70);
  assert.equal((await summary()).todayCompletion, 100);
  assert.equal((await a.agent.get('/api/user/stats')).body.completed, 100);
  assert.equal((await a.agent.get('/api/user/history')).body.dailyData.at(-1).count, 2);
  await a.agent.delete('/api/habits/' + second + '/logs/' + initial.log_id).expect(404);
  await a.agent.delete(path + '/' + initial.log_id).expect(200);
  assert.equal((await summary()).score, 10);
  await a.agent.post(path).send({}).expect(201);
  assert.equal((await summary()).score, 70);
  assert.equal((await a.agent.get(path + '?page=1&limit=1')).body.pagination.total, 1);
  const saved = await prisma.userScore.findUnique({ where: { user_id: a.user.id } });
  assert.equal(saved.total_score, 70);
});

test('consent, private progress, separate check-ins, revocation and cross-account protection', async () => {
  const a = await participant(),
    b = await participant(),
    stranger = await participant();
  const habitId = await habit(a),
    otherId = await habit(b);
  const partnerId = b.user.id;
  const path = '/api/habits/' + habitId;
  await a.agent.post('/api/shared').send({ habitId, partnerId }).expect(404);
  const pending = await a.agent
    .post('/api/friends/request')
    .send({ friendUsername: b.user.username })
    .expect(201);
  const accept = '/api/friends/accept/' + pending.body.friendship.id;
  await a.agent.post(accept).expect(404);
  await stranger.agent.post(accept).expect(404);
  await b.agent.post('/api/friends/request').send({ friendUsername: a.user.username }).expect(409);
  await b.agent.post(accept).expect(200);
  const friend = (await a.agent.get('/api/friends')).body.friends[0];
  assert.ok(!('email' in friend || 'password' in friend));
  const overlaps = '/api/friends/' + b.user.id + '/overlapping-habits';
  assert.deepEqual((await a.agent.get(overlaps)).body.overlapping_habits, []);
  const pair = { userHabitId: habitId, friendHabitId: otherId, friendId: partnerId };
  await a.agent.post('/api/shared/create-buddy').send(pair).expect(404);
  await b.agent
    .post('/api/shared/share')
    .send({ habitId: otherId, partnerId: a.user.id })
    .expect(201);
  assert.equal((await a.agent.get(overlaps)).body.overlapping_habits[0].friend_habit_id, otherId);
  await a.agent.post('/api/shared/create-buddy').send(pair).expect(201);
  const link = (await a.agent.get('/api/shared')).body.sharedHabits.find(
    (h) => h.habit_id === habitId,
  );
  await a.agent.post('/api/shared').send({ habitId, partnerId }).expect(409);
  await stranger.agent.delete('/api/shared/remove-buddy/' + link.id).expect(404);
  await stranger.agent.get(path).expect(404);
  await stranger.agent
    .post(path + '/logs')
    .send({})
    .expect(404);
  await b.agent.put(path).send({ name: 'owned' }).expect(404);
  await b.agent.delete(path).expect(404);
  assert.ok(!('goal' in (await b.agent.get(path)).body.habit));
  await a.agent
    .post(path + '/logs')
    .send({})
    .expect(201);
  assert.equal((await b.agent.get(path + '/logs')).body.logs.length, 0);
  await b.agent
    .post(path + '/logs')
    .send({})
    .expect(201);
  const partnerLog = (await b.agent.get(path + '/logs')).body.logs[0];
  await a.agent.delete(path + '/logs/' + partnerLog.log_id).expect(404);
  assert.equal(
    (await a.agent.get('/api/shared/buddy-progress/' + habitId)).body.completed_today,
    false,
  );
  await b.agent
    .post('/api/habits/' + otherId + '/logs')
    .send({})
    .expect(201);
  assert.equal(
    (await a.agent.get('/api/shared/buddy-progress/' + habitId)).body.completed_today,
    true,
  );
  await a.agent.delete('/api/shared/' + habitId + '/' + partnerId).expect(200);
  await b.agent.get(path + '/logs').expect(404);
  assert.equal((await a.agent.get('/api/shared')).body.sharedHabits.length, 1);
  await a.agent.delete('/api/friends/' + partnerId).expect(200);
  assert.deepEqual((await a.agent.get('/api/shared')).body.sharedHabits, []);
  assert.equal((await b.agent.get('/api/habits/' + otherId)).body.habit.is_shared, false);
});

test('archive revokes access and account deletion cleans dependent rows transactionally', async () => {
  const a = await participant(),
    b = await participant();
  await connect(a, b);
  const habitId = await habit(a),
    partnerId = b.user.id;
  const path = '/api/habits/' + habitId;
  await a.agent.post('/api/shared').send({ habitId, partnerId }).expect(201);
  await a.agent
    .patch(path + '/archive')
    .send({ status: 'archived' })
    .expect(200);
  await b.agent.get(path).expect(404);
  await a.agent
    .patch(path + '/archive')
    .send({ status: 'active' })
    .expect(200);
  await b.agent.get(path).expect(404);
  await a.agent.post('/api/shared').send({ habitId, partnerId }).expect(201);
  await b.agent
    .post(path + '/logs')
    .send({})
    .expect(201);
  await a.agent.delete('/api/user/account').send({ currentPassword: password }).expect(200);
  ids.delete(a.user.id);
  await a.agent.get('/api/auth/me').expect(401);
  assert.equal((await b.agent.get('/api/user/summary')).body.score, 0);
  assert.deepEqual((await b.agent.get('/api/friends')).body.friends, []);
});

test('PostgreSQL rejects an invented owner, reversed friendship and duplicate calendar day', async () => {
  const a = await participant();
  const b = await participant();
  const c = await participant();
  const habit_id = await habit(a);
  await connect(a, b);
  await assert.rejects(
    prisma.sharedHabit.create({ data: { habit_id, owner_id: c.user.id, partner_id: b.user.id } }),
    { code: 'P2003' },
  );
  await assert.rejects(
    prisma.friendship.create({ data: { user_id: b.user.id, friend_id: a.user.id } }),
    { code: 'P2002' },
  );
  const data = { habit_id, user_id: a.user.id, log_date: new Date('2026-01-01T00:00:00Z') };
  await prisma.habitLog.create({ data });
  await assert.rejects(
    prisma.habitLog.create({ data: { ...data, log_date: new Date('2026-01-01T23:59:59Z') } }),
    { code: 'P2002' },
  );
});

test('registration and partner lookup preserve case-normalized identity', async () => {
  const a = await participant();
  const b = await participant();
  const upper = a.user.username.toUpperCase();
  await client()
    .post('/api/auth/signup')
    .send({
      username: upper,
      email: 'second' + a.user.email,
      password,
    })
    .expect(409);
  await client()
    .post('/api/auth/signup')
    .send({
      username: 'second' + a.user.username,
      email: a.user.email.toUpperCase(),
      password,
    })
    .expect(409);
  const result = await b.agent.post('/api/friends/search').send({ username: upper }).expect(200);
  assert.deepEqual(
    result.body.users.map((u) => u.user_id),
    [a.user.id],
  );
});
