const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const Sentry = require('@sentry/node');

const dsn = (process.env.SENTRY_DSN || '').trim();

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'production',
    tracesSampleRate: 0.2,
    sendDefaultPii: false,
  });
}

module.exports = Sentry;
