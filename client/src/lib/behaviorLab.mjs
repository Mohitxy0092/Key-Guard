/**
 * Session-only evaluation helpers for KeyGuard's Identity Defense Lab.
 * This module never handles typed characters or key identifiers.
 * Truth labels are assigned manually and are NOT verified biometric ground truth.
 */
export const LAB_LIMIT = 80;
export const DECIDED_RISKS = new Set(['low', 'medium', 'high']);

const safeInt = value => Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
const safeNumber = value => Number.isFinite(value) ? Number(value) : null;

export function summarizeRhythm(dwellTimes = [], flightTimes = [], pulseHeights = []) {
  const dwell = dwellTimes.filter(x => Number.isFinite(x) && x >= 0 && x < 2000);
  const flight = flightTimes.filter(x => Number.isFinite(x) && Math.abs(x) < 2000);
  const avg = xs => xs.length ? xs.reduce((sum, v) => sum + v, 0) / xs.length : null;
  const meanDwell = avg(dwell);
  const meanFlight = avg(flight);
  const deviation = meanDwell == null ? null : Math.sqrt(
    dwell.reduce((sum, value) => sum + (value - meanDwell) ** 2, 0) / dwell.length
  );
  return {
    meanDwell: meanDwell == null ? null : Math.round(meanDwell),
    meanFlight: meanFlight == null ? null : Math.round(meanFlight),
    dwellVariability: deviation == null ? null : Math.round(deviation),
    observed: dwell.length,
    pulses: pulseHeights.slice(-36).map(x => Math.max(10, Math.min(100, Math.round(x))))
  };
}

/** Count the four outcomes using only decisions from the real /monitor/score API. */
export function computeEvaluation(records = []) {
  const output = {
    genuineAccepted: 0,
    genuineRejected: 0,
    impostorAccepted: 0,
    impostorRejected: 0,
    inconclusive: 0,
    unlabeled: 0,
    total: records.length,
    decided: 0,
    far: null,
    frr: null
  };
  for (const r of records) {
    if (r.truth !== 'genuine' && r.truth !== 'impostor') { output.unlabeled++; continue; }
    if (!DECIDED_RISKS.has(r.riskLevel)) { output.inconclusive++; continue; }
    output.decided++;
    const rejected = r.riskLevel !== 'low';
    if (r.truth === 'genuine') {
      if (rejected) output.genuineRejected++; else output.genuineAccepted++;
    } else {
      if (rejected) output.impostorRejected++; else output.impostorAccepted++;
    }
  }
  const impostor = output.impostorAccepted + output.impostorRejected;
  const genuine = output.genuineAccepted + output.genuineRejected;
  output.far = impostor ? output.impostorAccepted / impostor : null;
  output.frr = genuine ? output.genuineRejected / genuine : null;
  return output;
}

/**
 * Retrospective research-only threshold sandbox.
 * It never changes the server policy or makes a live identity decision.
 * Only scored/decided, labeled windows with finite normalized distances are used.
 */
export function simulateThreshold(records = [], threshold = 2.0) {
  if (!Number.isFinite(threshold) || threshold < 0) throw new RangeError('Threshold must be a nonnegative finite number');
  return computeEvaluation(records
    .filter(r => DECIDED_RISKS.has(r.riskLevel) && Number.isFinite(r.score))
    .map(r => ({ truth: r.truth, riskLevel: r.score < threshold ? 'low' : 'high' })));
}

/** Store only derived, non-textual result data; reject arbitrary free-text fields. */
export function sanitiseLabRecord(raw) {
  const risks = new Set(['low', 'medium', 'high', 'inconclusive']);
  const truth = raw?.truth === 'impostor' ? 'impostor' : raw?.truth === 'genuine' ? 'genuine' : 'unlabeled';
  const riskLevel = risks.has(raw?.riskLevel) ? raw.riskLevel : 'inconclusive';
  const actionTaken = typeof raw?.actionTaken === 'string' && /^[a-z_\-]{1,30}$/i.test(raw.actionTaken)
    ? raw.actionTaken : 'unknown';
  const date = typeof raw?.at === 'string' && !Number.isNaN(Date.parse(raw.at))
    ? new Date(raw.at).toISOString() : new Date().toISOString();
  return {
    at: date,
    truth,
    riskLevel,
    actionTaken,
    score: safeNumber(raw?.score),
    coverage: safeNumber(raw?.coverage),
    matchedFeatures: safeInt(raw?.matchedFeatures)
  };
}

export function addLabRecord(records = [], record) {
  return [...records.slice(-LAB_LIMIT + 1), sanitiseLabRecord(record)];
}

export function exportLabCsv(records = []) {
  const rows = [
    ['timestamp_utc','declared_typist','risk_level','policy_action','normalized_distance','feature_coverage','matched_features']
  ];
  for (const record of records) {
    const r = sanitiseLabRecord(record);
    rows.push([
      r.at, r.truth, r.riskLevel, r.actionTaken,
      r.score == null ? '' : r.score,
      r.coverage == null ? '' : r.coverage,
      r.matchedFeatures
    ]);
  }
  return rows.map(row => row.join(',')).join('\n') + '\n';
}
