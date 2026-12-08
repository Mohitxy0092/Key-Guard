// KeyGuard dynamic, per-user practice prompt generator.
// This module only creates display text. It never reads passwords,
// stores typed content, or makes network requests.

const OPENERS = [
  'Type with a comfortable pace',
  'Keep your hands relaxed while typing',
  'Try to maintain your natural typing rhythm',
  'Use a steady and familiar typing speed',
  'Focus on accuracy rather than speed',
  'Practice a smooth sequence of keystrokes',
  'Take your time and type normally',
  'Notice how your typing pattern changes',
  'Keep your typing style consistent',
  'Read the words before you begin typing',
  'Use your usual keyboard and posture',
  'Complete this short practice challenge',
  'Type clearly without rushing',
  'Let your usual typing rhythm guide you',
  'Start slowly and maintain a steady pace'
];

const MIDDLES = [
  'secure sessions depend on how you type',
  'a quick brown fox jumps over the lazy dog',
  'the typing rhythm gives a useful security signal',
  'the keyboard records the timing of each key',
  'every person has a slightly different typing rhythm',
  'your normal pattern can help protect a session',
  'the browser can measure key press duration',
  'a secure account needs careful session checks',
  'typing speed may change during the day',
  'the user should be able to type in peace',
  'the system compares a sample with a profile',
  'the test uses ordinary words and sentences',
  'the keyboard events help estimate typing time',
  'the profile records natural timing variations',
  'the application checks session risk over time'
];

const ENDINGS = [
  'Finish the sentence before starting a new test.',
  'Small variations in timing are completely normal.',
  'The next challenge will have different words.',
  'This exercise uses ordinary keyboard input.',
  'A useful score needs enough matching key patterns.',
  'The system should not react to too little evidence.',
  'Your typing content does not need to be stored.',
  'Try typing as you usually would at your desk.',
  'The test measures rhythm rather than spelling.',
  'Take a short pause before the next challenge.',
  'The system evaluates typing timing statistics.',
  'A single unusual sample may be inconclusive.',
  'This practice is an optional security exercise.',
  'Keep the process comfortable and straightforward.',
  'The next challenge begins with fresh practice text.'
];

export const UNIQUE_PROMPTS_PER_USER = OPENERS.length * MIDDLES.length * ENDINGS.length;

// 32-bit FNV-1a. Used only for variation, NEVER for authentication/security.
function hashUser(userId) {
  const input = String(userId || 'guest');
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Generates a unique text per user for the first 3,375 tests, per user. */
export function makePracticePrompt(userId, testNumber, enrollmentPhrase = 'the quick brown fox jumps over the lazy dog') {
  if (!Number.isSafeInteger(testNumber) || testNumber < 1) {
    throw new RangeError('testNumber must be a positive safe integer');
  }
  // The odd step is coprime to 3375, so all 3375 combinations are visited
  // before repeating. The user hash shifts the starting combination.
  const index = ((hashUser(userId) % UNIQUE_PROMPTS_PER_USER) + (testNumber - 1) * 31) % UNIQUE_PROMPTS_PER_USER;
  const a = index % OPENERS.length;
  const b = Math.floor(index / OPENERS.length) % MIDDLES.length;
  const c = Math.floor(index / (OPENERS.length * MIDDLES.length)) % ENDINGS.length;
  const cleanedEnrollment = String(enrollmentPhrase || '').trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
  // Shared enrollment text increases key/key-pair overlap across tests.
  const anchor = cleanedEnrollment || 'the quick brown fox jumps over the lazy dog';
  // Rotate the anchor's position so each test visually changes throughout.
  const leading = `${OPENERS[a]}. ${MIDDLES[b]}.`;
  return index % 2 === 0
    ? `${anchor}. ${leading} ${ENDINGS[c]}`
    : `${leading} ${anchor}. ${ENDINGS[c]}`;
}

// Local browser persistence: counter is isolated by user ID in this browser.
// For *cross-device* numbering, assign testNumber on the backend instead.
const memoryCounters = new Map();
function keyFor(userId) { return `keyguard:practice-test:${encodeURIComponent(String(userId || 'guest'))}`; }

export function reserveNextPracticePrompt(userId, enrollmentPhrase) {
  const key = keyFor(userId);
  let previous = memoryCounters.get(key) || 0;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = Number(window.localStorage.getItem(key));
      if (Number.isSafeInteger(stored) && stored >= 0) previous = Math.max(previous, stored);
    }
  } catch { /* Private mode: continue using in-memory state. */ }
  const testNumber = previous + 1;
  memoryCounters.set(key, testNumber);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, String(testNumber));
    }
  } catch { /* No persistent storage available. */ }
  return { testNumber, prompt: makePracticePrompt(userId, testNumber, enrollmentPhrase) };
}
