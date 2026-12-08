import test from 'node:test';
import assert from 'node:assert/strict';
import { timingSchema, registerSchema } from '../src/services/validation.js';

test('rejects prototype-polluting and unexpected feature names', () => {
  const result = timingSchema.safeParse({ keyCount: 50, dwell: { '$set': [50] }, flight: { 'KeyA~KeyB': [20] } });
  assert.equal(result.success, false);
});
test('rejects short windows and negative dwell', () => {
  const result = timingSchema.safeParse({ keyCount: 5, dwell: { KeyA: [-1] }, flight: {} });
  assert.equal(result.success, false);
});
test('requires strong registration passwords', () => {
  assert.equal(registerSchema.safeParse({ name: 'Lee', email: 'lee@example.com', password: 'short' }).success, false);
});
