require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';

const config = {
  isProd,
  port: Number(process.env.PORT) || 8080,
  // Comma-separated list of allowed web origins (CORS + Socket.IO).
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',').map((origin) => origin.trim()).filter(Boolean),
  mongoUri: process.env.MONGO_URI || (isProd ? '' : 'mongodb://127.0.0.1:27017/kaamsetu'),
  jwtSecret: process.env.JWT_SECRET || (isProd ? '' : 'dev-only-secret-change-me'),
  cookie: {
    secure: isProd || process.env.COOKIE_SECURE === 'true',
    // Use "none" (with HTTPS) when the web app and API live on different sites.
    sameSite: (process.env.COOKIE_SAMESITE || 'lax').toLowerCase(),
  },
  dispatch: {
    offerTtlMs: Number(process.env.OFFER_TTL_MS) || 25_000, // how long a worker has to respond
    searchWindowMs: Number(process.env.SEARCH_WINDOW_MS) || 120_000, // give up after this long
    waveSize: Number(process.env.DISPATCH_WAVE_SIZE) || 3, // workers pinged per wave
    radiusKm: Number(process.env.MATCH_RADIUS_KM) || 10,
    retryDelayMs: 6_000,
  },
  workerOfflineGraceMs: 20_000,
};

if (!config.jwtSecret) throw new Error('JWT_SECRET must be set in production');
if (!config.mongoUri) throw new Error('MONGO_URI must be set in production');

module.exports = config;
