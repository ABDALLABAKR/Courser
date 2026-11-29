import type { CategoryId, Difficulty } from '../types';

export const CATEGORIES: { id: CategoryId; name: string; icon: string; section: string }[] = [
  { id: 'motion', name: 'Displacement & Velocity', icon: 'Δx', section: '1-1' },
  { id: 'acceleration', name: 'Acceleration', icon: 'a', section: '1-2' },
  { id: 'freefall', name: 'Falling Objects', icon: 'g', section: '1-3' },
  { id: 'vectors', name: 'Introduction to Vectors', icon: '→', section: '2-1' },
  { id: 'vectorops', name: 'Vector Operations', icon: '⊕', section: '2-2' },
  { id: 'force', name: 'Changes in Motion', icon: 'F', section: '3-1' },
  { id: 'firstlaw', name: "Newton's First Law", icon: 'I', section: '3-2' },
  { id: 'laws', name: "Newton's 2nd & 3rd Laws", icon: 'ma', section: '3-3' },
  { id: 'everyday', name: 'Everyday Forces', icon: 'μ', section: '3-4' },
];

export const CATEGORY_IDS = new Set<string>(CATEGORIES.map((c) => c.id));

export const CATEGORY_NAME = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.name])) as Record<CategoryId, string>;

export const DIFFICULTY_INFO: Record<Difficulty, { label: string; color: string; reward: string; energy: number }> = {
  easy: { label: 'Easy', color: '#34d399', reward: 'Capture 1 territory', energy: 0 },
  moderate: { label: 'Moderate', color: '#fbbf24', reward: 'Capture 1 territory + 1 energy', energy: 1 },
  hard: { label: 'Hard', color: '#f87171', reward: 'Capture up to 2 connected territories + 2 energy', energy: 2 },
};

export const TEAM_COLORS = [
  { name: 'Red', main: '#ef4444', light: '#fca5a5', dark: '#7f1d1d', glow: 'rgba(239,68,68,0.6)' },
  { name: 'Blue', main: '#3b82f6', light: '#93c5fd', dark: '#1e3a8a', glow: 'rgba(59,130,246,0.6)' },
  { name: 'Green', main: '#22c55e', light: '#86efac', dark: '#14532d', glow: 'rgba(34,197,94,0.6)' },
  { name: 'Yellow', main: '#eab308', light: '#fde047', dark: '#713f12', glow: 'rgba(234,179,8,0.6)' },
];
