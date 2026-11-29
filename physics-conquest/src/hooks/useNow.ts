import { useEffect, useState } from 'react';

/** Re-renders the caller every `ms` milliseconds and returns the current time. */
export function useNow(ms = 250, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, active]);
  return active ? now : now;
}
