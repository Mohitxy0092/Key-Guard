import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { TypingSample, TypingProfile, EvaluationSample, SessionRiskEvent, AuditEvent, User } from '../models/index.js';
import { requireSession, requireVerified } from '../middleware/auth.js';
import { parse, timingSchema, passwordSchema } from '../services/validation.js';
import { summarizeSample, buildProfile } from '../services/timing.js';
import { asyncRoute, fail } from '../utils/http.js';

const router = Router();
router.use(requireSession);

router.get('/', asyncRoute(async (req, res) => {
  const profile = await TypingProfile.findOne({ userId: req.authUser.id });
  const collected = await TypingSample.countDocuments({ userId: req.authUser.id, context: 'enrollment' });
  res.json({ enrolled: Boolean(profile), collected: profile ? profile.sampleCount : collected,
    required: 5, updatedAt: profile?.updatedAt || null,
    featureCount: profile ? profile.meanDwell.size + profile.meanFlight.size : 0 });
}));

router.post('/enroll', requireVerified, asyncRoute(async (req, res) => {
  const userId = req.authUser.id;
  if (await TypingProfile.exists({ userId })) throw fail(409, 'Profile already enrolled. Reset it before enrolling again.');
  if (req.body?.consent !== true) throw fail(400, 'Explicit enrollment consent is required');
  const { consent, ...timing } = req.body;
  const sample = summarizeSample(parse(timingSchema, timing));
  const prior = await TypingSample.find({ userId, context: 'enrollment' }).sort({ createdAt: 1 });
  if (prior.length >= 5) throw fail(409, 'Enrollment is being processed. Refresh the page.');
  await TypingSample.create({ userId, ...sample, keyCount: req.body.keyCount,
    context: 'enrollment', expiresAt: new Date(Date.now() + 30 * 86400_000) });
  const all = await TypingSample.find({ userId, context: 'enrollment' }).sort({ createdAt: 1 }).limit(5);
  if (all.length < 5) return res.status(201).json({ enrolled: false, collected: all.length, required: 5 });
  const profile = buildProfile(all);
  if (Object.keys(profile.meanDwell).length < 7 || Object.keys(profile.meanFlight).length < 5) {
    await TypingSample.deleteMany({ userId, context: 'enrollment' });
    throw fail(422, 'Not enough reliable timing features. Please enroll again using the full phrase.');
  }
  await TypingProfile.findOneAndUpdate({ userId }, { $set: profile }, { upsert: true, new: true, setDefaultsOnInsert: true });
  return res.status(201).json({ enrolled: true, collected: 5, required: 5 });
}));

router.post('/reset', requireVerified, asyncRoute(async (req, res) => {
  const { password } = parse(passwordSchema, req.body);
  const user = await User.findById(req.authUser.id).select('+passwordHash');
  if (!(await bcrypt.compare(password, user.passwordHash))) throw fail(401, 'Incorrect password');
  await Promise.all([
    TypingSample.deleteMany({ userId: user.id }),
    TypingProfile.deleteMany({ userId: user.id }),
    SessionRiskEvent.deleteMany({ userId: user.id }),
    EvaluationSample.deleteMany({ userId: user.id })
  ]);
  req.sessionRecord.consecutiveHigh = 0;
  req.sessionRecord.lastRisk = 'none';
  await req.sessionRecord.save();
  await AuditEvent.create({ userId: user.id, type: 'profile_reset', detail: 'Behavioral profile and related research data erased' });
  res.json({ message: 'Behavioral profile, enrollment samples, risk events, and evaluations erased' });
}));

export default router;
