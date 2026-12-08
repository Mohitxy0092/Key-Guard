import { useCallback, useEffect, useRef, useState } from 'react';
import { reserveNextPracticePrompt } from '../lib/practicePrompt.mjs';

/**
 * A fresh exercise on first entry, after each completed test, or after login changes.
 * userId: logged-in user's unique database ID; do not pass their password/email.
 * enrollmentPhrase: actual enrollment sentence from the existing app, if available.
 */
export function useFreshPracticePrompt(userId, enrollmentPhrase) {
  const key = String(userId || 'guest');
  const phrase = String(enrollmentPhrase || 'the quick brown fox jumps over the lazy dog');
  const lastIdentity = useRef({ key, phrase });
  const [current, setCurrent] = useState(() => reserveNextPracticePrompt(key, phrase));

  // Switch to the correct user's independent sequence when a new user logs in.
  useEffect(() => {
    if (lastIdentity.current.key !== key || lastIdentity.current.phrase !== phrase) {
      lastIdentity.current = { key, phrase };
      setCurrent(reserveNextPracticePrompt(key, phrase));
    }
  }, [key, phrase]);

  const nextTest = useCallback(() => {
    const next = reserveNextPracticePrompt(key, phrase);
    setCurrent(next);
    return next;
  }, [key, phrase]);

  return { ...current, nextTest };
}
