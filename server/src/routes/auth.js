import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { User, Session, AuditEvent } from '../models/index.js';
import { config } from '../config/env.js';
import { requireSession } from '../middleware/auth.js';
import { parse, registerSchema, loginSchema, passwordSchema } from '../services/validation.js';
import { asyncRoute, fail } from '../utils/http.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many requests. Try again later.' } });

const cookieOptions = {
  httpOnly: true,
  secure: config.secureCookies,
  sameSite: 'strict',
  path: '/'
};
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role });

async function startSession(user, res) {
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const session = await Session.create({ userId: user.id, expiresAt });
  const token = jwt.sign({ sub: user.id, sid: session.id }, config.jwtSecret, {
    expiresIn: '8h', issuer: 'keyguard', audience: 'keyguard-web'
  });
  res.cookie(config.cookieName, token, { ...cookieOptions, expires: expiresAt });
  return session;
}

router.post('/register', authLimiter, asyncRoute(async (req, res) => {
  const { name, email, password } = parse(registerSchema, req.body);
  if (await User.exists({ email })) throw fail(409, 'This email is already registered');
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash });
  await startSession(user, res);
  await AuditEvent.create({ userId: user.id, type: 'register' });
  res.status(201).json({ user: publicUser(user) });
}));

router.post('/login', authLimiter, asyncRoute(async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw fail(401, 'Invalid email or password');
  }
  await startSession(user, res);
  await AuditEvent.create({ userId: user.id, type: 'login' });
  res.json({ user: publicUser(user) });
}));

router.get('/me', requireSession, (req, res) => res.json({
  user: publicUser(req.authUser),
  session: { stepUpRequired: req.sessionRecord.stepUpRequired, lastRisk: req.sessionRecord.lastRisk }
}));

router.post('/verify', authLimiter, requireSession, asyncRoute(async (req, res) => {
  const { password } = parse(passwordSchema, req.body);
  const user = await User.findById(req.authUser.id).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw fail(401, 'Incorrect password');
  req.sessionRecord.stepUpRequired = false;
  req.sessionRecord.consecutiveHigh = 0;
  req.sessionRecord.lastRisk = 'low';
  await req.sessionRecord.save();
  await AuditEvent.create({ userId: user.id, type: 'verify' });
  res.json({ message: 'Identity re-verified', session: { stepUpRequired: false, lastRisk: 'low' } });
}));

router.post('/logout', requireSession, asyncRoute(async (req, res) => {
  req.sessionRecord.revokedAt = new Date();
  await req.sessionRecord.save();
  await AuditEvent.create({ userId: req.authUser.id, type: 'logout' });
  res.clearCookie(config.cookieName, cookieOptions);
  res.json({ message: 'Signed out' });
}));

export default router;
