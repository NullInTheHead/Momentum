const { test } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { randomBytes } = require('node:crypto');
const { configuration } = require('../src/config');
const { createApp } = require('../src/app');
const { readiness } = require('../src/config/database');

const users = {
  findFirst() {},
  findUnique() {
    return null;
  },
};
const failingDb = {
  users,
  habit: users,
  habitLog: users,
  sharedHabit: users,
  friendship: users,
  userScore: users,
  $transaction() {
    throw new Error('database credentials must never reach responses');
  },
};
const config = configuration({
  NODE_ENV: 'production',
  JWT_SECRET: randomBytes(32).toString('hex'),
});
const app = createApp(failingDb, config);

test('unavailable storage leaves liveness up and readiness closed', async () => {
  await request(app).get('/live').expect(200, { status: 'alive' });
  for (const route of ['/ready', '/health', '/api/health']) {
    const response = await request(app).get(route).expect(503);
    assert.deepEqual(response.body, {
      success: false,
      database: 'unavailable',
      status: 'unavailable',
    });
  }
  assert.equal(
    await readiness({ ...failingDb, $transaction: () => new Promise(() => {}) }, 15),
    false,
  );
});

test('credentialed cross-origin policy requires a known origin and a write header', async () => {
  await request(app)
    .post('/api/auth/login')
    .set('Origin', 'https://example.org')
    .set('X-Momentum', '1')
    .expect(403);
  await request(app)
    .post('/api/auth/logout')
    .set('Origin', 'https://momentum-pearl.vercel.app')
    .expect(403);
  const result = await request(app)
    .post('/api/auth/logout')
    .set('Origin', 'https://momentum-pearl.vercel.app')
    .set('X-Momentum', '1')
    .expect(200);
  assert.equal(result.headers['access-control-allow-origin'], 'https://momentum-pearl.vercel.app');
  assert.match(result.headers['set-cookie'][0], /Secure/);
  assert.match(result.headers['set-cookie'][0], /HttpOnly/);
  await request(app).get('/api/habits').set('Cookie', 'jwt=broken').expect(401);
});
