const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testDatabaseUrl } = require('../src/scripts/test-database');

test('test migration cannot fall back to a production or redirected database', () => {
  const url = 'postgresql://127.0.0.1:5433/momentum_test';
  assert.equal(testDatabaseUrl({ TEST_DATABASE_URL: url }), url);
  for (const env of [
    { DATABASE_URL: url },
    { TEST_DATABASE_URL: url, NODE_ENV: 'production' },
    { TEST_DATABASE_URL: url, RENDER: 'true' },
    { TEST_DATABASE_URL: url.replace('127.0.0.1', 'db.example.test') },
    { TEST_DATABASE_URL: url.replace('momentum_test', 'momentum') },
    { TEST_DATABASE_URL: url + '?host=db.example.test' },
    { TEST_DATABASE_URL: url + '#fragment' },
    { TEST_DATABASE_URL: url.replace('postgresql:', 'mysql:') },
    { TEST_DATABASE_URL: 'bad-value' },
  ])
    assert.throws(() => testDatabaseUrl(env), /isolated loopback/);
});
