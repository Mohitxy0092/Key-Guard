import jwt from 'jsonwebtoken';
import { User, Session } from '../models/index.js';
import { config } from '../config/env.js';
import { asyncRoute, fail } from '../utils/http.js';

export const requireSession = asyncRoute(async (req, res, next) => {
  const token = req.cookies?.[config.cookieName];
  if (!token) throw fail(401, 'Please sign in again');
  let claims;
  try {
    claims = jwt.verify(token, config.jwtSecret, { issuer: 'keyguard', audience: 'keyguard-web' });
  } catch {
    throw fail(401, 'Your session has expired');
  }
  const [session, user] = await Promise.all([
    Session.findById(claims.sid), User.findById(claims.sub)
  ]);
  if (!session || !user || String(session.userId) !== String(user.id) || session.revokedAt || session.expiresAt <= new Date()) {
    throw fail(401, 'Your session is no longer active');
  }
  req.sessionRecord = session;
  req.authUser = user;
  next();
});

export function requireVerified(req, res, next) {
  if (req.sessionRecord.stepUpRequired) return next(fail(428, 'Password re-verification required'));
  next();
}

export function requireAdmin(req, res, next) {
  if (req.authUser.role !== 'admin') return next(fail(403, 'Administrator access required'));
  next();
}
