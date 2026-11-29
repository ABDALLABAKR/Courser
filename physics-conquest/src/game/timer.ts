import type { Timer } from '../types';

export const newTimer = (seconds: number, now: number, running = true): Timer => ({
  durationMs: seconds * 1000,
  accumulatedMs: 0,
  startedAt: running ? now : null,
});

export const elapsed = (t: Timer, now: number) => t.accumulatedMs + (t.startedAt != null ? now - t.startedAt : 0);
export const remaining = (t: Timer, now: number) => Math.max(0, t.durationMs - elapsed(t, now));
export const pauseTimer = (t: Timer, now: number): Timer =>
  t.startedAt == null ? t : { ...t, accumulatedMs: elapsed(t, now), startedAt: null };
export const resumeTimer = (t: Timer, now: number): Timer => (t.startedAt != null ? t : { ...t, startedAt: now });
export const idleTimer = (): Timer => ({ durationMs: 0, accumulatedMs: 0, startedAt: null });

export function fmt(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
