import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSessionPolicy } from '../src/services/policy.js';

test('inconclusive windows never trigger forced action', () => {
  assert.deepEqual(decideSessionPolicy('inconclusive', { consecutiveHigh: 1 }),
    { consecutiveHigh: 1, stepUpRequired: false, actionTaken: 'wait', revoke: false });
});
test('medium risk requires password re-verification', () => {
  const policy = decideSessionPolicy('medium');
  assert.equal(policy.stepUpRequired, true);
  assert.equal(policy.actionTaken, 'verify');
});
test('two consecutive high-risk windows revoke the session', () => {
  const first = decideSessionPolicy('high');
  assert.equal(first.actionTaken, 'log');
  assert.equal(first.revoke, false);
  const second = decideSessionPolicy('high', first);
  assert.equal(second.actionTaken, 'logout');
  assert.equal(second.revoke, true);
});
test('low risk resets the high-risk streak', () => {
  const policy = decideSessionPolicy('low', { consecutiveHigh: 1 });
  assert.equal(policy.consecutiveHigh, 0);
});
