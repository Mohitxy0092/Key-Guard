import test from 'node:test';
import assert from 'node:assert/strict';
import { computeEvaluation, exportLabCsv, addLabRecord, summarizeRhythm, simulateThreshold, LAB_LIMIT } from '../client/src/lib/behaviorLab.mjs';

test('calculates FAR and FRR from voluntarily labeled real decisions', () => {
  const r = computeEvaluation([
    { truth: 'genuine', riskLevel: 'low' },
    { truth: 'genuine', riskLevel: 'medium' },
    { truth: 'impostor', riskLevel: 'low' },
    { truth: 'impostor', riskLevel: 'high' }
  ]);
  assert.equal(r.far, 0.5);
  assert.equal(r.frr, 0.5);
  assert.equal(r.decided, 4);
});

test('does not treat inconclusive windows as correct or incorrect decisions', () => {
  const r = computeEvaluation([
    { truth: 'genuine', riskLevel: 'inconclusive' },
    { truth: 'impostor', riskLevel: 'inconclusive' }
  ]);
  assert.equal(r.inconclusive, 2);
  assert.equal(r.decided, 0);
  assert.equal(r.far, null);
  assert.equal(r.frr, null);
});

test('export omits arbitrary typed characters and fields', () => {
  const r = addLabRecord([], {
    at: '2026-12-08T00:00:00.000Z', truth: 'genuine', riskLevel: 'low', score: 1.2,
    typedText: 'extremely private contents', keyEvents: ['q','w'], arbitrary: '=HYPERLINK("bad")'
  });
  const csv = exportLabCsv(r);
  assert(!csv.includes('extremely private'));
  assert(!csv.includes('HYPERLINK'));
  assert(!csv.includes('keyEvents'));
  assert(csv.includes('1.2'));
});

test('limits stored summary records', () => {
  let records=[];
  for(let i=0;i<LAB_LIMIT + 30;i++) records=addLabRecord(records,{score:i,riskLevel:'low',truth:'genuine'});
  assert.equal(records.length, LAB_LIMIT);
  assert.equal(records[0].score, 30);
});

test('summarizes local rhythm without retaining identifiers', () => {
  const r = summarizeRhythm([100, 120, 80], [12, 20], [34, 40]);
  assert.equal(r.meanDwell,100);
  assert.equal(r.meanFlight,16);
  assert.equal(r.observed,3);
  assert.deepEqual(r.pulses,[34,40]);
});

test('threshold sandbox changes only retrospective decisions, not records', () => {
  const records = [
    { truth: 'genuine', riskLevel: 'low', score: 0.8 },
    { truth: 'genuine', riskLevel: 'medium', score: 1.8 },
    { truth: 'impostor', riskLevel: 'high', score: 2.4 },
    { truth: 'impostor', riskLevel: 'inconclusive', score: 0.5 }
  ];
  const strict = simulateThreshold(records, 1.0);
  const loose = simulateThreshold(records, 3.0);
  assert.equal(strict.frr, 0.5);
  assert.equal(strict.far, 0);
  assert.equal(loose.frr, 0);
  assert.equal(loose.far, 1);
  assert.equal(loose.decided, 3);
  assert.equal(records[1].riskLevel, 'medium'); // original decisions preserved
});
