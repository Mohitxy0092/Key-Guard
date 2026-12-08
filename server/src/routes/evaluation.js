import { Router } from 'express';
import { EvaluationSample, TypingProfile } from '../models/index.js';
import { requireSession, requireVerified } from '../middleware/auth.js';
import { parse, timingSchema } from '../services/validation.js';
import { calculateErrorRates, scoreSample, summarizeSample } from '../services/timing.js';
import { asyncRoute, fail } from '../utils/http.js';
import { config } from '../config/env.js';

const router = Router();
router.use(requireSession, requireVerified);

router.post('/sample', asyncRoute(async (req, res) => {
  const { label, consent, ...timing } = req.body || {};
  if (!['genuine', 'impostor'].includes(label) || consent !== true) throw fail(400, 'Select a known label and explicitly consent');
  const profile = await TypingProfile.findOne({ userId: req.authUser.id });
  if (!profile) throw fail(409, 'Complete enrollment first');
  const sample = summarizeSample(parse(timingSchema, timing));
  const result = scoreSample(profile, sample);
  await EvaluationSample.create({ userId: req.authUser.id, label, score: result.score,
    status: result.status, coverage: result.coverage, matchedFeatures: result.matchedFeatures });
  res.status(201).json({ ...result, label, saved: true });
}));

router.get('/metrics', asyncRoute(async (req, res) => {
  const samples = await EvaluationSample.find({ userId: req.authUser.id })
    .select('label score status -_id').lean();
  const thresholds = [...new Set([1.2, 1.6, 1.9, 2.2, 2.6, 3.0, 3.3, 4.0, config.lowThreshold, config.highThreshold])].sort((a, b) => a - b);
  const rates = calculateErrorRates(samples, thresholds);
  res.json({ total: samples.length, scored: samples.filter((item) => item.status === 'scored').length,
    inconclusive: samples.filter((item) => item.status === 'inconclusive').length,
    rates, activeAcceptanceThreshold: config.lowThreshold, note: 'Results use volunteer-provided ground-truth labels; inconclusive samples are excluded from FAR and FRR denominators.' });
}));

export default router;
