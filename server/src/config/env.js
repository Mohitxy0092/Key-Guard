import 'dotenv/config';

const rawSecret = process.env.JWT_SECRET || '';
if (rawSecret.length < 32 || rawSecret.startsWith('replace_with_')) {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Set JWT_SECRET in server/.env to a random secret of 32+ characters.');
  }
}
const low = Number(process.env.LOW_RISK_THRESHOLD || 1.9);
const high = Number(process.env.HIGH_RISK_THRESHOLD || 3.3);
if (!(low > 0 && high > low)) throw new Error('Require 0 < LOW_RISK_THRESHOLD < HIGH_RISK_THRESHOLD');

export const config = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/keyguard',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: rawSecret,
  secureCookies: process.env.NODE_ENV === 'production',
  lowThreshold: low,
  highThreshold: high,
  cookieName: 'keyguard_session'
};
