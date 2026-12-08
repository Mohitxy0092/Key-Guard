/**
 * KeyGuard Mission Control — read-only research tools.
 * Nothing here authorizes a session, modifies server policy or sees typed characters.
 * The only inputs are score summaries produced by the existing /monitor/score endpoint.
 */
import { computeEvaluation, sanitiseLabRecord } from './behaviorLab.mjs';

const DECIDED = new Set(['low', 'medium', 'high']);
const maxNumber = (xs, fallback = 1) => xs.length ? Math.max(fallback, ...xs) : fallback;

export function researchPoints(history = []) {
  if (!Array.isArray(history)) return [];
  return history.map((r, index) => ({ ...sanitiseLabRecord(r), index }))
    .filter(r => Number.isFinite(r.score) && r.score >= 0 && DECIDED.has(r.riskLevel));
}

function mean(numbers) {
  return numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : null;
}

/** Returns a 95% Wilson *interval for this sample*, not proof of field accuracy. */
export function wilsonInterval(successes, trials, z = 1.96) {
  if (!Number.isInteger(trials) || trials <= 0 || !Number.isInteger(successes) || successes < 0 || successes > trials) return null;
  const p = successes / trials;
  const denom = 1 + z * z / trials;
  const center = (p + z * z / (2 * trials)) / denom;
  const radius = z * Math.sqrt(p * (1 - p) / trials + z * z / (4 * trials * trials)) / denom;
  return { low: Math.max(0, center - radius), high: Math.min(1, center + radius), n: trials };
}

/**
 * Actual observed scores, retrospective WHAT-IF classification only.
 * Acceptance policy: normalized distance < threshold => accepted.
 * An EER estimate is only computed when both groups exist.
 */
export function thresholdSweep(history = [], numberOfSteps = 50) {
  const observations = researchPoints(history).filter(r => r.truth === 'genuine' || r.truth === 'impostor');
  const genuine = observations.filter(r => r.truth === 'genuine');
  const guest = observations.filter(r => r.truth === 'impostor');
  const count = Math.min(100, Math.max(2, Math.floor(numberOfSteps)));
  const limit = Math.max(3, Math.ceil(maxNumber(observations.map(r => r.score), 0) * 10 + 5) / 10);
  const points = [];
  for (let index = 0; index <= count; index++) {
    const threshold = index * limit / count;
    const falseAccept = guest.filter(r => r.score < threshold).length;
    const falseReject = genuine.filter(r => r.score >= threshold).length;
    points.push({
      threshold,
      far: guest.length ? falseAccept / guest.length : null,
      frr: genuine.length ? falseReject / genuine.length : null,
      genuineCount: genuine.length,
      guestCount: guest.length
    });
  }
  const eligible = genuine.length > 0 && guest.length > 0;
  const near = eligible ? points.reduce((best, row) =>
    Math.abs(row.far - row.frr) < Math.abs(best.far - best.frr) ? row : best) : null;
  const evalAtCurrent = computeEvaluation(observations);
  return {
    points, limit, genuineCount: genuine.length, guestCount: guest.length,
    nearEqual: near ? { threshold: near.threshold, far: near.far, frr: near.frr, approximateEer: (near.far + near.frr) / 2 } : null,
    farInterval: wilsonInterval(evalAtCurrent.impostorAccepted, evalAtCurrent.impostorAccepted + evalAtCurrent.impostorRejected),
    frrInterval: wilsonInterval(evalAtCurrent.genuineRejected, evalAtCurrent.genuineAccepted + evalAtCurrent.genuineRejected)
  };
}

/** Distances from owner-labeled tests only. Client-side visual trend, NOT predictive auth. */
export function driftLens(history = []) {
  const genuine = researchPoints(history).filter(r => r.truth === 'genuine').slice(-8);
  if (genuine.length < 4) return { state: 'insufficient', count: genuine.length, delta: null };
  const middle = Math.floor(genuine.length / 2);
  const past = mean(genuine.slice(0, middle).map(r => r.score));
  const recent = mean(genuine.slice(middle).map(r => r.score));
  const delta = recent - past;
  return { state: delta > 0.35 ? 'rising' : delta < -0.35 ? 'falling' : 'steady',
    count: genuine.length, past, recent, delta };
}

/** Adaptive practice *text* only; server identity decisions never depend on this. */
export function selectChallengeMode(history = [], requestedMode = 'auto') {
  if (['anchor', 'mixed', 'explore'].includes(requestedMode)) return requestedMode;
  const recent = Array.isArray(history) ? history.slice(-2) : [];
  if (recent.some(r => r.riskLevel === 'inconclusive' || (Number.isFinite(r.coverage) && r.coverage < 0.25))) return 'anchor';
  if (recent.length === 2 && recent.every(r => r.riskLevel === 'low' && Number.isFinite(r.coverage) && r.coverage >= 0.5)) return 'explore';
  return 'mixed';
}

export function forgeChallenge(prompt, enrollmentPhrase, strategy) {
  const anchor = String(enrollmentPhrase || 'the quick brown fox jumps over the lazy dog')
    .trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
  const generated = String(prompt || '').trim();
  if (strategy === 'anchor') return `${anchor}. ${anchor}. ${generated}`;
  if (strategy === 'explore') return generated;
  return `${anchor}. ${generated}`;
}

/** Histogram from scaled waveform pulse HEIGHTS, not stored raw key timing. */
export function pulseHistogram(pulses = [], bins = 8) {
  const size = Math.min(20, Math.max(2, Math.floor(bins)));
  const output = Array(size).fill(0);
  for (const pulse of pulses) {
    if (!Number.isFinite(pulse)) continue;
    const index = Math.min(size - 1, Math.max(0, Math.floor((pulse / 101) * size)));
    output[index]++;
  }
  return output;
}

/** No raw keys, captured text or user contact information in receipt. */
export function buildForensicReceipt(history = [], subjectLabel = 'current account') {
  const records = (Array.isArray(history) ? history : []).map(sanitiseLabRecord);
  return {
    type: 'keyguard-research-receipt',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    scope: subjectLabel,
    disclaimer: 'Local, self-declared evaluation labels; not signed or verified biometric evidence.',
    decisions: records,
    evaluation: computeEvaluation(records),
    drift: driftLens(records),
    thresholdResearch: (() => {
      const near = thresholdSweep(records).nearEqual;
      return near ? { approximateEqualErrorRate: near.approximateEer, hypotheticalThreshold: near.threshold } : null;
    })()
  };
}
