import { useSyncExternalStore } from 'react';
import type { Question } from '../types';
import { BUILT_IN_QUESTIONS } from '../data/questions';
import { CATEGORY_IDS } from '../data/categories';

/** Teacher-editable question library: built-ins + custom questions + edits + deletions, kept in localStorage. */
interface LibraryData {
  custom: Question[];
  overrides: Record<string, Question>;
  deleted: string[];
}

const KEY = 'physics-conquest.library.v1';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('physics-conquest-library') : null;

function load(): LibraryData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { custom: [], overrides: {}, deleted: [], ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { custom: [], overrides: {}, deleted: [] };
}

let data: LibraryData = typeof localStorage !== 'undefined' ? load() : { custom: [], overrides: {}, deleted: [] };
let merged: Question[] = compute();
const listeners = new Set<() => void>();

function compute(): Question[] {
  const deleted = new Set(data.deleted);
  // Edits saved for older built-in questions (or custom questions in categories that no longer exist) are ignored.
  const builtIns = BUILT_IN_QUESTIONS.filter((q) => !deleted.has(q.id)).map((q) => {
    const o = data.overrides[q.id];
    return o && CATEGORY_IDS.has(o.category) ? o : q;
  });
  return [...builtIns, ...data.custom.filter((q) => !deleted.has(q.id) && CATEGORY_IDS.has(q.category))];
}

function commit(next: LibraryData, broadcast = true) {
  data = next;
  merged = compute();
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    console.warn('Could not save — browser storage is full. Try using smaller images.');
  }
  if (broadcast) channel?.postMessage('changed');
  listeners.forEach((l) => l());
}

channel?.addEventListener('message', () => {
  data = load();
  merged = compute();
  listeners.forEach((l) => l());
});

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    data = load();
    merged = compute();
    listeners.forEach((l) => l());
  });
}

export const getQuestions = () => merged;
export const getQuestion = (id: string) => merged.find((q) => q.id === id) ?? BUILT_IN_QUESTIONS.find((q) => q.id === id) ?? data.custom.find((q) => q.id === id);

export function useQuestions(): Question[] {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => merged,
  );
}

const isBuiltIn = (id: string) => BUILT_IN_QUESTIONS.some((q) => q.id === id);

export function saveQuestion(q: Question) {
  if (isBuiltIn(q.id)) {
    commit({ ...data, overrides: { ...data.overrides, [q.id]: q } });
  } else {
    const exists = data.custom.some((c) => c.id === q.id);
    commit({ ...data, custom: exists ? data.custom.map((c) => (c.id === q.id ? q : c)) : [...data.custom, { ...q, custom: true }] });
  }
}

export function deleteQuestion(id: string) {
  if (isBuiltIn(id)) commit({ ...data, deleted: [...new Set([...data.deleted, id])] });
  else commit({ ...data, custom: data.custom.filter((c) => c.id !== id) });
}

export function importQuestions(qs: Question[]): number {
  const custom = [...data.custom];
  for (const q of qs) custom.push({ ...q, id: newId(), custom: true });
  commit({ ...data, custom });
  return qs.length;
}

export function restoreBuiltIns() {
  commit({ ...data, overrides: {}, deleted: data.deleted.filter((id) => !isBuiltIn(id)) });
}

export function exportLibrary(): Question[] {
  return merged;
}

export const newId = () => `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
