import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AxiosError } from 'axios';
import api from '../src/api/axios.js';

test('a temporary read timeout can recover with the original filters', async () => {
  let attempts = 0;
  const response = await api.get('/habits', {
    params: { page: 3 },
    adapter: async (config) => {
      assert.equal(config.params.page, 3);
      assert.equal(config.timeout, 15000);
      attempts++;
      if (attempts === 1) throw new AxiosError('Timeout', 'ECONNABORTED', config);
      return { data: { success: true, habits: [] }, status: 200, config };
    },
  });
  assert.equal(attempts, 2);
  assert.deepEqual(response.habits, []);
});

test('only transient reads retry, at most once', async () => {
  for (const [method, url, status, expected] of [
    ['get', '/user/summary', 503, 2],
    ['get', '/user/summary', 429, 1],
    ['get', '/user/summary', 403, 1],
    ['get', '/auth/me', 502, 1],
    ['post', '/habits/1/logs', 504, 1],
    ['delete', '/user/account', 503, 1],
  ]) {
    let attempts = 0;
    const adapter = async (config) => {
      attempts++;
      throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, {
        status,
        data: {},
      });
    };
    await assert.rejects(api.request({ method, url, adapter }), { status });
    assert.equal(attempts, expected);
  }
});
