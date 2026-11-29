export type Difficulty = 'easy' | 'moderate' | 'hard';
export type QuestionType = 'mc' | 'tf' | 'short' | 'calc';

/** Sections of Grade 11 Physics (Mr. Wrya Jaleel Hatim) covered by the game. */
export type CategoryId =
  | 'motion' // 1-1 Displacement and Velocity
  | 'acceleration' // 1-2 Acceleration
  | 'freefall' // 1-3 Falling Objects
  | 'vectors' // 2-1 Introduction to Vectors
  | 'vectorops' // 2-2 Vector Operations
  | 'force' // 3-1 Changes in Motion
  | 'firstlaw' // 3-2 Newton's First Law
  | 'laws' // 3-3 Newton's Second and Third Laws
  | 'everyday'; // 3-4 Everyday Forces

export interface Question {
  id: string;
  text: string; // supports $inline$ and $$display$$ KaTeX
  category: CategoryId;
  difficulty: Difficulty;
  type: QuestionType;
  options?: string[]; // for mc / tf
  answer: string; // for mc: the exact option text (or letter A-D)
  explanation?: string;
  image?: string; // URL or data: URL
  timeLimit?: number; // seconds, overrides difficulty default
  custom?: boolean;
}

export type SpecialType =
  | 'doubleCapture'
  | 'forceField'
  | 'timeBonus'
  | 'energyBoost'
  | 'secondChance'
  | 'extraTurn'
  | 'mystery';

export interface Territory {
  id: number;
  name: string;
  path: string; // SVG path
  cx: number;
  cy: number;
  neighbors: number[];
  area: number;
  difficulty: Difficulty; // fixed question difficulty for this territory
}

export interface TerritoryState {
  owner: number | null;
  special: SpecialType | null;
  specialClaimed: boolean;
  capital: boolean;
  shieldUntil: number | null; // regular-turn count at which the shield expires
}

export interface Team {
  id: number;
  name: string;
  correct: number;
  attempted: number;
  hardCorrect: number;
  energy: number;
  forceFields: number;
  secondChances: number;
  timeBonus: number; // seconds added to next question
  extraTurns: number;
}

export interface Timer {
  durationMs: number;
  accumulatedMs: number;
  startedAt: number | null; // null = paused / stopped
}

/**
 * claim: take a neutral territory · attack: answer to attack an enemy territory · defend: the defender's answer
 * storm: answer to save a territory from a Misconception Storm · golden: final-round Golden Question · tiebreak: sudden death
 */
export type QuestionMode = 'claim' | 'attack' | 'defend' | 'storm' | 'golden' | 'tiebreak';

export interface QuestionStage {
  kind: 'question';
  mode: QuestionMode;
  team: number; // the team answering
  defender: number | null; // the other team in an attack/defence (attack: the defender; defend: the attacker)
  target: number | null;
  difficulty: Difficulty;
  questionId: string;
  timer: Timer;
  revealed: boolean;
  secondChanceUsed: boolean;
  options: string[]; // answer options in the (shuffled) order shown
  order: number[]; // the team answering (always one team)
  answers: { team: number; choice: string | null; ms: number }[];
  step: 'answering' | 'result';
}

export type PickReason = 'hardBonus' | 'doubleCapture' | 'golden' | 'shield';

export type Stage =
  | { kind: 'select' }
  | QuestionStage
  | { kind: 'pick'; reason: PickReason; team: number; anchor: number | null; source: 'powerup' | 'energy' | null }
  | { kind: 'reward'; team: number; territory: number; special: SpecialType; mysteryResult?: SpecialType }
  | { kind: 'offerSecondChance'; team: number; previous: QuestionStage }
  | { kind: 'intro'; variant: 'storm' | 'final' | 'tiebreak'; team: number | null; territory: number | null }
  | { kind: 'result'; text: string; sub?: string; tone: 'good' | 'bad' | 'neutral'; team: number | null };

export type Phase = 'setup' | 'instructions' | 'playing' | 'final' | 'results';

export interface Settings {
  teamNames: string[];
  enabledCategories: CategoryId[];
  sound: boolean;
  mainMinutes: number;
  setupMinutes: number;
  finalMinutes: number;
  showdownEvery: number;
  times: Record<Difficulty, number>;
  specialCount: number;
}

export interface LogEntry {
  t: number;
  text: string;
  team: number | null;
}

export interface GameState {
  v: 1;
  phase: Phase;
  settings: Settings;
  teams: Team[];
  territories: TerritoryState[];
  currentTeam: number;
  regularTurns: number; // completed regular turns
  turnsByTeam: number[];
  inExtraTurn: boolean;
  stage: Stage;
  stageId: number;
  usedQuestions: string[];
  paused: boolean;
  pausedAt: number | null;
  setupClock: Timer;
  mainClock: Timer;
  finalClock: Timer;
  endRequested: boolean; // main time over → finish the round
  stormsHeld: number;
  goldenQueue: number[]; // teams still to answer their Golden Question
  tie: { alive: number[]; queue: number[]; right: number[] } | null;
  winner: number | null;
  ranking: number[];
  log: LogEntry[];
  mapEdit: boolean;
  lastCapture: { id: number; at: number; team: number } | null;
  queue: Stage[];
  afterQueue: 'endTurn' | 'select' | 'goldenNext';
  toast: { id: number; text: string; tone: 'good' | 'bad' | 'neutral' | 'info'; team: number | null } | null;
  fx: { id: number; sounds: string[] };
}
