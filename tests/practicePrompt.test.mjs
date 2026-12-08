import test from 'node:test';
import assert from 'node:assert/strict';
import { makePracticePrompt, UNIQUE_PROMPTS_PER_USER } from '../client/src/lib/practicePrompt.mjs';

test('fresh prompt for every test within available combinations', () => {
  const prompts = new Set();
  for (let i = 1; i <= UNIQUE_PROMPTS_PER_USER; i++) {
    const prompt = makePracticePrompt('user-abc', i);
    assert.equal(prompts.has(prompt), false, `Repeated at test ${i}`);
    prompts.add(prompt);
  }
  assert.equal(prompts.size, UNIQUE_PROMPTS_PER_USER);
});

test('user-specific variation', () => {
  assert.notEqual(makePracticePrompt('alice-id', 1), makePracticePrompt('bob-id', 1));
});

test('every prompt includes enrollment text to preserve feature overlap', () => {
  const phrase = 'secure sessions depend on how you type';
  for (let i = 1; i <= 50; i++) {
    assert.ok(makePracticePrompt('any-id', i, phrase).includes(phrase));
  }
});

test('invalid test counters are rejected', () => {
  assert.throws(() => makePracticePrompt('user', 0), RangeError);
});
