import { useCallback, useRef } from 'react';

/** Wraps a handler so rapid double-clicks/taps only fire once per `ms`. */
export function useGuard() {
  const last = useRef(0);
  return useCallback(<A extends unknown[]>(fn: (...a: A) => void, ms = 450) => (...args: A) => {
    const t = Date.now();
    if (t - last.current < ms) return;
    last.current = t;
    fn(...args);
  }, []);
}
