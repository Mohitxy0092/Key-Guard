import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeSample, buildProfile, scoreSample, classifyRisk, calculateErrorRates } from '../src/services/timing.js';

const dwell = Object.fromEntries('ABCDEFGHIJKL'.split('').map((key, i) => [`Key${key}`, 70 + i * 2]));
const flight = Object.fromEntries('ABCDEFGH'.split('').map((key, i) => [`Key${key}~Key${'BCDEFGHI'[i]}`, 95 + i * 3]));
const sample = (delta = 0) => ({ dwellTimes: Object.fromEntries(Object.entries(dwell).map(([k,v]) => [k, v + delta])),
  flightTimes: Object.fromEntries(Object.entries(flight).map(([k,v]) => [k, v + delta])) });
const profile = buildProfile([sample(-4), sample(-2), sample(0), sample(2), sample(4)]);

test('summarizes multiple observed timings by mean', () => {
  assert.deepEqual(summarizeSample({ dwell: { KeyA: [40, 60] }, flight: { 'KeyA~KeyB': [100, 120] } }),
    { dwellTimes: { KeyA: 50 }, flightTimes: { 'KeyA~KeyB': 110 } });
});
test('profile contains mean and standard deviation', () => {
  assert.equal(profile.meanDwell.KeyA, 70);
  assert.ok(profile.stdDwell.KeyA > 0);
  assert.equal(profile.sampleCount, 5);
});
test('same typist scores close to zero', () => {
  const result = scoreSample(profile, sample(0));
  assert.equal(result.status, 'scored');
  assert.equal(result.score, 0);
  assert.equal(classifyRisk(result), 'low');
});
test('different timing causes higher risk', () => {
  const result = scoreSample(profile, sample(160));
  assert.ok(result.score > 3.3);
  assert.equal(classifyRisk(result), 'high');
});
test('missing overlaps default to inconclusive', () => {
  const result = scoreSample(profile, { dwellTimes: { KeyZ: 30 }, flightTimes: {} });
  assert.equal(result.status, 'inconclusive');
  assert.equal(classifyRisk(result), 'inconclusive');
});
test('FAR and FRR use known labels and exclude inconclusive samples', () => {
  const [result] = calculateErrorRates([
    { label: 'genuine', status: 'scored', score: 1 },
    { label: 'genuine', status: 'scored', score: 3 },
    { label: 'impostor', status: 'scored', score: 1.5 },
    { label: 'impostor', status: 'scored', score: 4 },
    { label: 'genuine', status: 'inconclusive', score: null }
  ], [2]);
  assert.equal(result.far, 0.5);
  assert.equal(result.frr, 0.5);
  assert.equal(result.genuineCount, 2);
});
