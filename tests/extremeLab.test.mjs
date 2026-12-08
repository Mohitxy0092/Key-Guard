import test from 'node:test';
import assert from 'node:assert/strict';
import { researchPoints, wilsonInterval, thresholdSweep, driftLens,
  selectChallengeMode, forgeChallenge, pulseHistogram, buildForensicReceipt } from '../client/src/lib/extremeLab.mjs';

const cases = [
  {at:'2026-12-01', truth:'genuine',score:.6,coverage:.8, riskLevel:'low'},
  {at:'2026-12-02', truth:'genuine',score:1.2,coverage:.7, riskLevel:'low'},
  {at:'2026-12-03', truth:'impostor',score:3.4,coverage:.6,riskLevel:'high'},
  {at:'2026-12-04', truth:'impostor',score:4.6,coverage:.9,riskLevel:'high'},
];
test('research points use actual scored windows, ignoring inconclusive and invalid',()=>{
  const got=researchPoints([...cases, {riskLevel:'inconclusive',score:3},{riskLevel:'low',score:NaN}]);
  assert.equal(got.length,4); assert.equal(got[0].index,0);
});
test('Wilson interval handles small n, empty and complete success',()=>{
  assert.equal(wilsonInterval(0,0),null);
  assert.equal(wilsonInterval(10,4),null);
  const interval=wilsonInterval(0,3);
  assert.equal(interval.low,0);assert(interval.high>0);
  const complete=wilsonInterval(3,3);
  assert.equal(complete.high,1);assert(complete.low<1);
});
test('FAR FRR curve and hypothetical EER are based on scored declared cases',()=>{
  const sweep=thresholdSweep(cases,50);
  assert.equal(sweep.genuineCount,2);assert.equal(sweep.guestCount,2);
  assert.equal(sweep.points[0].far,0);assert.equal(sweep.points[0].frr,1);
  const last=sweep.points.at(-1);assert.equal(last.far,1);assert.equal(last.frr,0);
  assert.equal(sweep.nearEqual.approximateEer,0);
  assert.equal(thresholdSweep(cases.filter(r=>r.truth==='genuine')).nearEqual,null);
});
test('drift trend works only for owner-labeled scored windows',()=>{
  assert.equal(driftLens(cases).state,'insufficient');
  const owner=[.6,.5,.9,1.0,1.5,1.8].map(score=>({truth:'genuine',riskLevel:'low',score}));
  assert.equal(driftLens(owner).state,'rising');
  owner.push({truth:'impostor',riskLevel:'high',score:90});
  assert.equal(driftLens(owner).state,'rising');
});
test('challenge auto mode reacts to insufficient features and relaxes after confident samples',()=>{
  assert.equal(selectChallengeMode([{riskLevel:'inconclusive'}]),'anchor');
  assert.equal(selectChallengeMode([{riskLevel:'low',coverage:.8},{riskLevel:'low',coverage:.8}]),'explore');
  assert.equal(selectChallengeMode([]),'mixed');
  assert.equal(selectChallengeMode([],'anchor'),'anchor');
  assert(forgeChallenge('fresh text','enrollment anchor','anchor').includes('enrollment anchor. enrollment anchor.'));
});
test('spectrum never includes keys or words',()=>{
  assert.deepEqual(pulseHistogram([0,20,50,99,NaN],4),[2,1,0,1]);
});
test('forensic receipt exports derived data only',()=>{
  const receipt=buildForensicReceipt([{...cases[0],typedText:'private-password',keyEvents:[{key:'x'}]}]);
  const serialized=JSON.stringify(receipt);
  assert(!serialized.includes('private-password'));
  assert(!serialized.includes('keyEvents'));
  assert.equal(receipt.decisions.length,1);
  assert.equal(receipt.type,'keyguard-research-receipt');
});
