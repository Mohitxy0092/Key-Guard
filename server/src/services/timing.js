/** Explainable feature extraction and normalized-distance scoring, no ML dependency. */
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const stdDev = (values, average) => Math.sqrt(mean(values.map((value) => (value - average) ** 2)));

/** Summarize repeated timings in one captured window to one value per key/pair. */
export function summarizeSample(payload) {
  return {
    dwellTimes: Object.fromEntries(Object.entries(payload.dwell).map(([key, values]) => [key, mean(values)])),
    flightTimes: Object.fromEntries(Object.entries(payload.flight).map(([key, values]) => [key, mean(values)]))
  };
}

/** Build per-feature mean and std from multiple enrollment repetitions. */
export function buildProfile(samples) {
  if (samples.length < 5) throw new Error('At least five enrollment samples are required');
  const aggregate = (property) => {
    const valuesByKey = new Map();
    for (const sample of samples) {
      const entries = sample[property] instanceof Map ? [...sample[property]] : Object.entries(sample[property]);
      for (const [key, value] of entries) {
        if (!Number.isFinite(value)) continue;
        if (!valuesByKey.has(key)) valuesByKey.set(key, []);
        valuesByKey.get(key).push(value);
      }
    }
    const means = {};
    const stds = {};
    for (const [key, values] of valuesByKey) {
      // Only stable features seen in a majority of repetitions enter the profile.
      if (values.length < Math.ceil(samples.length * 0.6)) continue;
      means[key] = mean(values);
      stds[key] = stdDev(values, means[key]);
    }
    return { means, stds };
  };
  const dwell = aggregate('dwellTimes');
  const flight = aggregate('flightTimes');
  return {
    meanDwell: dwell.means, stdDwell: dwell.stds,
    meanFlight: flight.means, stdFlight: flight.stds,
    sampleCount: samples.length
  };
}

function plain(value) {
  return value instanceof Map ? Object.fromEntries(value) : value || {};
}

/** RMS of standardized deviations. Higher distance => less similar typing. */
export function scoreSample(profile, sample) {
  const groups = [
    { current: plain(sample.dwellTimes), baseline: plain(profile.meanDwell), spread: plain(profile.stdDwell), floor: 25 },
    { current: plain(sample.flightTimes), baseline: plain(profile.meanFlight), spread: plain(profile.stdFlight), floor: 35 }
  ];
  let matchingDwell = 0;
  let matchingFlight = 0;
  let total = 0;
  const squared = [];
  groups.forEach(({ current, baseline, spread, floor }, groupIndex) => {
    const keys = Object.keys(current);
    total += keys.length;
    for (const key of keys) {
      if (!Object.hasOwn(baseline, key)) continue;
      const observed = current[key];
      const mu = baseline[key];
      const sd = spread[key];
      if (![observed, mu, sd].every(Number.isFinite)) continue;
      const normalized = Math.min(Math.abs(observed - mu) / Math.max(sd, floor), 8);
      squared.push(normalized ** 2);
      if (groupIndex === 0) matchingDwell++;
      else matchingFlight++;
    }
  });
  const matchedFeatures = squared.length;
  const coverage = total ? matchedFeatures / total : 0;
  // Never lock a user out based on weak / unrepresentative evidence.
  if (matchingDwell < 7 || matchingFlight < 5 || matchedFeatures < 12 || coverage < 0.25) {
    return { status: 'inconclusive', score: null, coverage, matchedFeatures };
  }
  return { status: 'scored', score: Math.sqrt(mean(squared)), coverage, matchedFeatures };
}

export function classifyRisk(result, { lowThreshold = 1.9, highThreshold = 3.3 } = {}) {
  if (result.status === 'inconclusive') return 'inconclusive';
  if (result.score < lowThreshold) return 'low';
  if (result.score < highThreshold) return 'medium';
  return 'high';
}

/** Biometric evaluation: FAR=impostors accepted / scored impostors; FRR=genuine rejected / scored genuine. */
export function calculateErrorRates(samples, thresholds = [1.2, 1.6, 1.9, 2.2, 2.6, 3.0, 3.3, 4.0]) {
  const scored = samples.filter((sample) => sample.status === 'scored' && Number.isFinite(sample.score));
  const genuine = scored.filter((sample) => sample.label === 'genuine');
  const impostors = scored.filter((sample) => sample.label === 'impostor');
  return thresholds.map((threshold) => {
    const falseAcceptance = impostors.filter((s) => s.score < threshold).length;
    const falseRejection = genuine.filter((s) => s.score >= threshold).length;
    return {
      threshold,
      far: impostors.length ? falseAcceptance / impostors.length : null,
      frr: genuine.length ? falseRejection / genuine.length : null,
      genuineCount: genuine.length,
      impostorCount: impostors.length,
      falseAcceptance,
      falseRejection
    };
  });
}
