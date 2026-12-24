require('dotenv').config({ quiet: true });

function configuration(env = process.env) {
  const production = env.NODE_ENV === 'production' || env.RENDER === 'true';
  const origins =
    env.CORS_ORIGINS?.split(',')
      .map((item) => item.trim())
      .filter(Boolean) || [];
  const defaults = production
    ? ['https://momentum-pearl.vercel.app']
    : [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:4173',
        'http://127.0.0.1:4173',
      ];
  return {
    port: Number(env.PORT || 5000),
    origins: new Set([...defaults, ...origins]),
    production,
    secret: env.JWT_SECRET || '',
    proxyHops: env.RENDER === 'true' ? 1 : 0,
    sessionSeconds: 3600,
  };
}

module.exports = { configuration };
