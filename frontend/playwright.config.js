import process from 'node:process';
import { randomBytes } from 'node:crypto';
import { defineConfig } from '@playwright/test';

const target = new URL(process.env.TEST_DATABASE_URL || 'about:blank');
if (
  target.protocol !== 'postgresql:' ||
  !['127.0.0.1', 'localhost'].includes(target.hostname) ||
  target.pathname !== '/momentum_test' ||
  target.search ||
  target.hash ||
  process.env.RENDER === 'true' ||
  process.env.NODE_ENV === 'production'
) {
  throw new Error('Use a dedicated local TEST_DATABASE_URL ending in /momentum_test.');
}
const client = 'http://127.0.0.1:46172';
const server = 'http://127.0.0.1:46171';
const executablePath = process.env.CHROME_EXECUTABLE;

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  expect: { timeout: 8000 },
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: client,
    actionTimeout: 10000,
    timezoneId: 'Asia/Kolkata',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: [
    {
      command: 'node src/server.js',
      cwd: '../backend',
      url: server + '/ready',
      reuseExistingServer: false,
      env: {
        DATABASE_URL: target.href,
        JWT_SECRET: randomBytes(40).toString('hex'),
        NODE_ENV: 'test',
        PORT: '46171',
        CORS_ORIGINS: client,
        RENDER: 'false',
      },
    },
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 46172 --strictPort',
      url: client,
      env: { MOMENTUM_API: server },
      reuseExistingServer: false,
    },
  ],
});
