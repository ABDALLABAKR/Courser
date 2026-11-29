import { useSyncExternalStore } from 'react';
import type { GameState } from '../types';
import { createInitialState, reduce, DEFAULT_SETTINGS, type Action } from './reducer';
import { getQuestions } from './library';
import { CATEGORY_IDS } from '../data/categories';

/**
 * Single game store shared by every open window (smartboard display + optional teacher console).
 * State is persisted to localStorage after every action and broadcast to other windows.
 */
const KEY = 'physics-conquest.game.v1';
const HISTORY_KEY = 'physics-conquest.history.v1';
const MAX_HISTORY = 40;

/** Actions that should not create an undo point. */
const NOT_UNDOABLE = new Set<Action['type']>([
  'MAIN_TIME_UP', 'TOGGLE_SOUND', 'PAUSE', 'RESUME', 'REVEAL', 'TOGGLE_MAP_EDIT', 'SET_SETTINGS',
]);

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('physics-conquest-game') : null;

function load(): { state: GameState; history: GameState[] } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const state = JSON.parse(raw) as GameState;
      if (state.v === 1 && state.territories?.length) {
        const settings = { ...DEFAULT_SETTINGS, ...state.settings };
        // Category list changed between versions: keep only categories that still exist.
        const cats = (settings.enabledCategories ?? []).filter((c) => CATEGORY_IDS.has(c));
        settings.enabledCategories = cats.length ? cats : DEFAULT_SETTINGS.enabledCategories;
        const history = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as GameState[];
        let restored: GameState = { ...createInitialState(settings), ...state, settings };
        // Saves from older versions had questions without answer options: return to territory selection.
        const KINDS = ['select', 'question', 'pick', 'reward', 'offerSecondChance', 'intro', 'result'];
        const MODES = ['claim', 'attack', 'defend', 'storm', 'golden', 'tiebreak'];
        const stg = restored.stage as { kind: string; mode?: string; options?: unknown };
        const stale = !KINDS.includes(stg.kind) || (stg.kind === 'question' && (!Array.isArray(stg.options) || !MODES.includes(stg.mode ?? '')));
        if (stale || !['endTurn', 'select', 'goldenNext'].includes(restored.afterQueue)) {
          restored = {
            ...restored, stage: { kind: 'select' }, stageId: restored.stageId + 1, afterQueue: 'endTurn', queue: [],
            phase: restored.phase === 'final' ? 'playing' : restored.phase,
          };
        }
        // Saves made with a smaller map: start a fresh game rather than mixing maps.
        if (restored.territories.length !== createInitialState(settings).territories.length) {
          return { state: createInitialState(settings), history: [] };
        }
        return { state: restored, history: stale ? [] : Array.isArray(history) ? history.filter((h) => h.territories?.length === restored.territories.length) : [] };
      }
    }
  } catch { /* corrupted save → fresh game */ }
  return { state: createInitialState(), history: [] };
}

let { state, history } = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // history is the large part — drop it if storage is tight
    history = history.slice(-5);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch { /* give up silently */ }
  }
}

function set(next: GameState, nextHistory = history) {
  state = next;
  history = nextHistory;
  persist();
  channel?.postMessage({ state, history });
  emit();
}

channel?.addEventListener('message', (e: MessageEvent<{ state: GameState; history: GameState[] }>) => {
  state = e.data.state;
  history = e.data.history;
  emit();
});

// Fallback sync for browsers/origins without BroadcastChannel (e.g. some file:// setups).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      const next = JSON.parse(e.newValue) as GameState;
      if (JSON.stringify(next) === JSON.stringify(state)) return;
      state = next;
      history = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
      emit();
    } catch { /* ignore */ }
  });
}

export function dispatch(action: Action) {
  const next = reduce(state, action, { now: Date.now(), questions: getQuestions() });
  if (next === state) return;
  if (NOT_UNDOABLE.has(action.type) || action.type === 'RESET') {
    set(next, action.type === 'RESET' || action.type === 'NEW_GAME_SAME_SETTINGS' ? [] : history);
  } else {
    set(next, [...history, stripForHistory(state)].slice(-MAX_HISTORY));
  }
}

const stripForHistory = (s: GameState): GameState => ({ ...s, log: s.log.slice(0, 20), fx: { id: 0, sounds: [] } });

export const canUndo = () => history.length > 0;

export function undo() {
  if (!history.length) return;
  const prev = history[history.length - 1];
  const now = Date.now();
  // Keep the global clocks and pause state; restart a restored question's timer from full.
  let restored: GameState = {
    ...prev,
    mainClock: state.mainClock,
    finalClock: state.finalClock,
    setupClock: state.setupClock,
    paused: state.paused,
    pausedAt: state.pausedAt,
    settings: { ...prev.settings, sound: state.settings.sound },
    fx: { id: Math.random(), sounds: ['undo'] },
    toast: { id: Math.random(), text: 'Last action undone', tone: 'info', team: null },
    stageId: state.stageId + 1,
  };
  if (restored.stage.kind === 'question') {
    restored = {
      ...restored,
      stage: { ...restored.stage, timer: { ...restored.stage.timer, accumulatedMs: 0, startedAt: state.paused ? null : now } },
    };
  }
  set(restored, history.slice(0, -1));
}

export const getState = () => state;

export function useGame(): GameState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
}

export function useCanUndo(): boolean {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => history.length > 0);
}
