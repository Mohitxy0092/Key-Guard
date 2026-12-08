import { Router } from 'express';
import { TypingProfile, SessionRiskEvent } from '../models/index.js';
import { requireSession, requireVerified } from '../middleware/auth.js';
import { config } from '../config/env.js';
import { parse, timingSchema } from '../services/validation.js';
import { summarizeSample, scoreSample, classifyRisk } from '../services/timing.js';
import { asyncRoute, fail } from '../utils/http.js';
import { decideSessionPolicy } from '../services/policy.js';

const router = Router();
router.post('/score', requireSession, requireVerified, asyncRoute(async (req, res) => {
  const profile = await TypingProfile.findOne({ userId: req.authUser.id });
  if (!profile) throw fail(409, 'Finish enrollment before monitoring');
  const sample = summarizeSample(parse(timingSchema, req.body));
  const result = scoreSample(profile, sample);
  const riskLevel = classifyRisk(result, { lowThreshold: config.lowThreshold, highThreshold: config.highThreshold });
  const session = req.sessionRecord;
  const policy = decideSessionPolicy(riskLevel, session);
  session.consecutiveHigh = policy.consecutiveHigh;
  session.stepUpRequired = policy.stepUpRequired;
  if (policy.revoke) session.revokedAt = new Date();
  if (riskLevel !== 'inconclusive') session.lastRisk = riskLevel;
  const actionTaken = policy.actionTaken;
  await session.save();
  await SessionRiskEvent.create({
    userId: req.authUser.id, sessionId: session.id, similarityScore: result.score,
    riskLevel, actionTaken, matchedFeatures: result.matchedFeatures, coverage: result.coverage
  });
  res.json({ ...result, riskLevel, actionTaken, stepUpRequired: session.stepUpRequired });
}));
export default router;
