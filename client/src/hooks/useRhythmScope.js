import { useCallback, useRef, useState } from 'react';
import { summarizeRhythm } from '../lib/behaviorLab.mjs';

/** Local visual telemetry, independent of the server's authentication decision.
 * Keys are used ONLY in an ephemeral Map to match keydown with keyup; they
 * are never persisted, exported, or included in history.
 */
export default function useRhythmScope() {
  const buffer = useRef({ down: new Map(), lastUp: null, dwell: [], flight: [], pulses: [] });
  const [view, setView] = useState({ pulses: [], observed: 0 });

  const onKeyDown = useCallback(event => {
    if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const b = buffer.current;
    const key = event.code || event.key;
    const now = performance.now();
    if (b.down.has(key)) return;
    if (b.lastUp != null && now - b.lastUp < 2000) b.flight.push(now - b.lastUp);
    b.down.set(key, now);
  }, []);

  const onKeyUp = useCallback(event => {
    const b = buffer.current;
    const key = event.code || event.key;
    const downAt = b.down.get(key);
    if (downAt == null) return;
    const now = performance.now();
    b.down.delete(key);
    const dwell = now - downAt;
    if (dwell >= 0 && dwell < 2000) {
      b.dwell.push(dwell);
      b.pulses.push(Math.max(10, Math.min(100, (dwell / 260) * 100)));
      setView({ pulses: b.pulses.slice(-36), observed: b.dwell.length });
    }
    b.lastUp = now;
  }, []);

  const snapshot = useCallback(() => {
    const b = buffer.current;
    return summarizeRhythm(b.dwell, b.flight, b.pulses);
  }, []);

  const clear = useCallback(() => {
    buffer.current = { down: new Map(), lastUp: null, dwell: [], flight: [], pulses: [] };
    setView({ pulses: [], observed: 0 });
  }, []);

  return { onKeyDown, onKeyUp, snapshot, clear, view };
}
