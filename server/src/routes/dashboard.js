import { Router } from 'express';
import { AuditEvent, EvaluationSample, SessionRiskEvent, TypingProfile, User } from '../models/index.js';
import { requireSession, requireVerified, requireAdmin } from '../middleware/auth.js';
import { asyncRoute } from '../utils/http.js';
import { config } from '../config/env.js';

const router = Router();
router.use(requireSession, requireVerified);
router.get('/', asyncRoute(async (req, res) => {
  const [events, audit, eventCount, profile] = await Promise.all([
    SessionRiskEvent.find({ userId: req.authUser.id }).sort({ createdAt: -1 }).limit(80).lean(),
    AuditEvent.find({ userId: req.authUser.id }).sort({ createdAt: -1 }).limit(25).lean(),
    SessionRiskEvent.countDocuments({ userId: req.authUser.id }),
    TypingProfile.findOne({ userId: req.authUser.id }).select('sampleCount updatedAt')
  ]);
  const format = (event) => ({ id: String(event._id), date: event.createdAt,
    score: event.similarityScore, risk: event.riskLevel, action: event.actionTaken,
    coverage: event.coverage, matchedFeatures: event.matchedFeatures });
  res.json({
    monitoredWindows: eventCount,
    profile: profile ? { sampleCount: profile.sampleCount, updatedAt: profile.updatedAt } : null,
    sessionRisk: req.sessionRecord.lastRisk,
    thresholds: { low: config.lowThreshold, high: config.highThreshold },
    events: events.map(format),
    audit: audit.map((e) => ({ id: String(e._id), type: e.type, detail: e.detail, date: e.createdAt }))
  });
}));

router.get('/admin', requireAdmin, asyncRoute(async (req, res) => {
  const [users, profiles, samples, events] = await Promise.all([
    User.countDocuments(), TypingProfile.countDocuments(), EvaluationSample.countDocuments(),
    SessionRiskEvent.find().sort({ createdAt: -1 }).limit(40).populate('userId', 'name email').lean()
  ]);
  res.json({ users, profiles, evaluations: samples, events: events.map((e) => ({
    id: String(e._id), user: e.userId?.name || 'Deleted user', email: e.userId?.email || '',
    date: e.createdAt, risk: e.riskLevel, score: e.similarityScore, action: e.actionTaken
  })) });
}));
export default router;
