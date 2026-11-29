import type { CategoryId, Difficulty } from '../types';

export const CATEGORIES: { id: CategoryId; name: string; icon: string }[] = [
  { id: 'units', name: 'Physical Quantities & Units', icon: '⟦SI⟧' },
  { id: 'vectors', name: 'Scalars & Vectors', icon: '→' },
  { id: 'kinematics', name: 'Motion & Kinematics', icon: 'v' },
  { id: 'newton', name: "Newton's Laws", icon: 'F' },
  { id: 'forces', name: 'Forces & Friction', icon: 'μ' },
  { id: 'energy', name: 'Work & Energy', icon: 'E' },
  { id: 'power', name: 'Power', icon: 'P' },
  { id: 'momentum', name: 'Momentum', icon: 'p' },
  { id: 'pressure', name: 'Pressure', icon: 'Pa' },
  { id: 'density', name: 'Density', icon: 'ρ' },
];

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
