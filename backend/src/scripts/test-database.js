const { execFileSync } = require('node:child_process');

function testDatabaseUrl(env = process.env) {
  let url;
  try {
    url = new URL(env.TEST_DATABASE_URL);
  } catch {
    // Do not echo a malformed URL. It may contain a password.
  }
  if (
    url?.protocol !== 'postgresql:' ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.pathname !== '/momentum_test' ||
    url.search ||
    url.hash ||
    env.NODE_ENV === 'production' ||
    env.RENDER === 'true'
  ) {
    throw new Error(
      'Use an isolated loopback PostgreSQL TEST_DATABASE_URL ending in /momentum_test.',
    );
  }
  return url.href;
}

// Explicitly override any development DATABASE_URL before Prisma reads .env.
if (require.main === module) {
  const url = testDatabaseUrl();
  execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'migrate'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'inherit',
  });
}
module.exports = { testDatabaseUrl };
