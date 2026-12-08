import { useCallback, useRef, useState } from 'react';

/** Dedicated, opt-in input capture. No global listeners; no password capture; no typed text sent. */
const VALID_CODE = /^(Key[A-Z]|Digit[0-9]|Space|Comma|Period|Slash|Semicolon|Quote|Minus|Equal|BracketLeft|BracketRight|Backquote)$/;
const empty = () => ({ downs: new Map(), lastUp: null, dwell: {}, flight: {}, count: 0 });
const add = (collection, key, value) => {
  if (!collection[key]) collection[key] = [];
  collection[key].push(Number(value.toFixed(2)));
};

export default function useKeystrokeCapture() {
  const current = useRef(empty());
  const [count, setCount] = useState(0);
  const onKeyDown = useCallback((event) => {
    const code = event.code;
    if (!VALID_CODE.test(code) || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const store = current.current;
    if (store.downs.has(code)) return;
    const at = performance.now();
    if (store.lastUp) {
      const flight = at - store.lastUp.at;
      if (flight >= -250 && flight <= 1500) add(store.flight, `${store.lastUp.code}~${code}`, flight);
    }
    store.downs.set(code, at);
    store.count++;
    setCount(store.count);
  }, []);
  const onKeyUp = useCallback((event) => {
    const code = event.code;
    const store = current.current;
    if (!store.downs.has(code)) return;
    const at = performance.now();
    const dwell = at - store.downs.get(code);
    store.downs.delete(code);
    if (dwell >= 0 && dwell <= 1500) add(store.dwell, code, dwell);
    store.lastUp = { code, at };
  }, []);
  const snapshot = useCallback(() => {
    const s = current.current;
    return { dwell: structuredClone(s.dwell), flight: structuredClone(s.flight), keyCount: s.count };
  }, []);
  const clear = useCallback(() => { current.current = empty(); setCount(0); }, []);
  const getCount = useCallback(() => current.current.count, []);
  return { onKeyDown, onKeyUp, snapshot, clear, count, getCount };
}
