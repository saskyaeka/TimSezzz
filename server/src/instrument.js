import * as Sentry from "@sentry/node";

Sentry.init({
  dsn: "https://9298fdf03ddda778fe752690d4089df5@o4512640583139328.ingest.us.sentry.io/4512640599261184",
});
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const Sentry = require('@sentry/node');

const dsn = (process.env.SENTRY_DSN || '').trim();

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.2 : 1.0,
    sendDefaultPii: false,
  });
}

module.exports = Sentry;
