import type {
  Difficulty, GameState, PickReason, Question, QuestionMode, QuestionStage, Settings, SpecialType, Stage, Team,
  TerritoryState,
} from '../types';
import { WORLD } from './mapgen';
import { CATEGORIES, DIFFICULTY_INFO } from '../data/categories';
import { shuffle } from './rng';
import { elapsed, idleTimer, newTimer, pauseTimer, remaining, resumeTimer } from './timer';

export const DEFAULT_SETTINGS: Settings = {
  teamNames: ['Red Team', 'Blue Team', 'Green Team', 'Yellow Team'],
  enabledCategories: CATEGORIES.map((c) => c.id),
  sound: true,
  mainMinutes: 30,
  setupMinutes: 5,
  finalMinutes: 3,
  showdownEvery: 8,
  times: { easy: 15, moderate: 30, hard: 45 },
  specialCount: 8,
};

export const ENERGY_COST = { time: 2, replace: 3, shield: 4, extraTurn: 5 } as const;
export const SHOWDOWN_TIME = 60;
const SPECIAL_POOL: SpecialType[] = [
  'doubleCapture', 'forceField', 'timeBonus', 'energyBoost', 'secondChance', 'extraTurn', 'mystery', 'mystery',
  'timeBonus', 'energyBoost', 'secondChance', 'forceField',
];
const MYSTERY_POOL: SpecialType[] = ['doubleCapture', 'forceField', 'timeBonus', 'energyBoost', 'secondChance', 'extraTurn'];

export const SPECIAL_INFO: Record<SpecialType, { title: string; text: string; icon: string }> = {
  doubleCapture: { title: 'Double Capture', text: 'Capture one additional adjacent neutral territory now!', icon: '⧉' },
  forceField: { title: 'Force Field', text: 'Gain a Force Field: protect one territory from attack for one round.', icon: '⬡' },
  timeBonus: { title: 'Time Bonus', text: '+15 seconds on your next question.', icon: '⧗' },
  energyBoost: { title: 'Energy Boost', text: '+3 energy points!', icon: '⚡' },
  secondChance: { title: 'Second Chance', text: 'Gain a Second Chance: retry with a new question after a wrong answer.', icon: '↻' },
  extraTurn: { title: 'Extra Turn', text: 'Play an additional turn immediately after this one!', icon: '»' },
  mystery: { title: 'Mystery Territory', text: 'A random power-up is revealed…', icon: '?' },
};

export type Action =
  | { type: 'SET_SETTINGS'; settings: Partial<Settings> }
  | { type: 'GO_INSTRUCTIONS' }
  | { type: 'BACK_TO_SETUP' }
  | { type: 'START_GAME' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'SELECT_TERRITORY'; id: number; sid: number }
  | { type: 'CANCEL'; sid: number }
  | { type: 'CHOOSE_DIFFICULTY'; difficulty: Difficulty; sid: number }
  | { type: 'MARK'; correct: boolean; sid: number }
  | { type: 'CHALLENGE_RESULT'; winner: 'challenger' | 'defender' | 'none'; sid: number }
  | { type: 'GROUP_RESULT'; team: number | null; sid: number }
  | { type: 'ANSWER'; team: number; choice: string; sid: number }
  | { type: 'TIME_UP'; sid: number }
  | { type: 'CONTINUE'; sid: number }
  | { type: 'REVEAL'; show: boolean }
  | { type: 'REPLACE_QUESTION'; paid: boolean; sid: number }
  | { type: 'CHANGE_DIFFICULTY'; difficulty: Difficulty; sid: number }
  | { type: 'ADD_TIME'; paid: boolean; sid: number }
  | { type: 'SECOND_CHANCE'; accept: boolean; sid: number }
  | { type: 'PICK'; id: number; sid: number }
  | { type: 'SKIP_PICK'; sid: number }
  | { type: 'DISMISS'; sid: number }
  | { type: 'BUY_SHIELD'; sid: number }
  | { type: 'USE_FORCE_FIELD'; sid: number }
  | { type: 'BUY_EXTRA_TURN'; sid: number }
  | { type: 'SKIP_TURN'; sid: number }
  | { type: 'SET_OWNER'; id: number; owner: number | null }
  | { type: 'ADJUST_ENERGY'; team: number; delta: number }
  | { type: 'ADJUST_POWERUP'; team: number; key: 'forceFields' | 'secondChances' | 'extraTurns'; delta: number }
  | { type: 'SET_TEAM_NAME'; team: number; name: string }
  | { type: 'MAIN_TIME_UP' }
  | { type: 'FINAL_TIME_UP' }
  | { type: 'START_FINAL' }
  | { type: 'END_GAME' }
  | { type: 'TOGGLE_SOUND' }
  | { type: 'TOGGLE_MAP_EDIT' }
  | { type: 'TRIGGER_SHOWDOWN' }
  | { type: 'RESET' }
  | { type: 'NEW_GAME_SAME_SETTINGS' };

export interface Ctx {
  now: number;
  questions: Question[];
  rand?: () => number;
}

/* ───────────────────────── helpers ───────────────────────── */

const newTeam = (id: number, name: string): Team => ({
  id, name, correct: 0, attempted: 0, hardCorrect: 0, energy: 0, forceFields: 0, secondChances: 0, timeBonus: 0, extraTurns: 0,
});

export function createInitialState(settings: Settings = DEFAULT_SETTINGS): GameState {
  return {
    v: 1,
    phase: 'setup',
    settings,
    teams: settings.teamNames.map((n, i) => newTeam(i, n)),
    territories: freshTerritories(0, Math.random),
    currentTeam: 0,
    regularTurns: 0,
    turnsByTeam: [0, 0, 0, 0],
    inExtraTurn: false,
    stage: { kind: 'select' },
    stageId: 1,
    usedQuestions: [],
    paused: false,
    pausedAt: null,
    setupClock: idleTimer(),
    mainClock: idleTimer(),
    finalClock: idleTimer(),
    endRequested: false,
    showdownsHeld: 0,
    pendingShowdown: false,
    winner: null,
    ranking: [0, 1, 2, 3],
    log: [],
    mapEdit: false,
    lastCapture: null,
    queue: [],
    afterQueue: 'endTurn',
    finalOver: false,
    toast: null,
    fx: { id: 0, sounds: [] },
  };
}

export function freshTerritories(specialCount: number, rand: () => number): TerritoryState[] {
  const t: TerritoryState[] = WORLD.territories.map(() => ({
    owner: null, special: null, specialClaimed: false, capital: false, shieldUntil: null,
  }));
  const start = new Set<number>();
  WORLD.corners.forEach((c, team) => {
    t[c.capital] = { ...t[c.capital], owner: team, capital: true };
    t[c.second] = { ...t[c.second], owner: team };
    start.add(c.capital).add(c.second);
  });
  // Specials never sit directly next to a starting territory, so nobody gets a lucky first turn.
  const nearStart = new Set<number>();
  for (const id of start) for (const n of WORLD.territories[id].neighbors) nearStart.add(n);
  let candidates = shuffle(WORLD.territories.map((x) => x.id).filter((id) => !start.has(id) && !nearStart.has(id)), rand);
  if (candidates.length < specialCount)
    candidates = candidates.concat(shuffle(WORLD.territories.map((x) => x.id).filter((id) => !start.has(id) && !candidates.includes(id)), rand));
  const kinds = shuffle(SPECIAL_POOL.slice(0, Math.min(specialCount, SPECIAL_POOL.length)), rand);
  kinds.forEach((k, i) => {
    t[candidates[i]] = { ...t[candidates[i]], special: k };
  });
  return t;
}

const teamName = (s: GameState, i: number | null) => (i == null ? 'Nobody' : s.teams[i].name);
const tName = (id: number) => WORLD.territories[id].name;

function log(s: GameState, text: string, team: number | null = null): GameState {
  return { ...s, log: [{ t: Date.now(), text, team }, ...s.log].slice(0, 80) };
}
function toast(s: GameState, text: string, tone: 'good' | 'bad' | 'neutral' | 'info', team: number | null = null): GameState {
  return { ...s, toast: { id: Math.random(), text, tone, team } };
}
let pendingSounds: string[] = [];
function sound(s: GameState, ...sounds: string[]): GameState {
  pendingSounds.push(...sounds);
  return s;
}
function setStage(s: GameState, stage: Stage): GameState {
  return { ...s, stage, stageId: s.stageId + 1 };
}
function updTeam(s: GameState, i: number, f: (t: Team) => Partial<Team>): GameState {
  return { ...s, teams: s.teams.map((t) => (t.id === i ? { ...t, ...f(t) } : t)) };
}
function updTerr(s: GameState, id: number, patch: Partial<TerritoryState>): GameState {
  return { ...s, territories: s.territories.map((t, i) => (i === id ? { ...t, ...patch } : t)) };
}

export const ownedBy = (s: GameState, team: number) => s.territories.filter((t) => t.owner === team).length;
export const isShielded = (s: GameState, id: number) => {
  const t = s.territories[id];
  return t.shieldUntil != null && t.shieldUntil > s.regularTurns;
};
export const borders = (s: GameState, id: number, team: number) =>
  WORLD.territories[id].neighbors.some((n) => s.territories[n].owner === team);

/** Territories the current team may target this turn. */
export function validTargets(s: GameState, team: number): { neutral: number[]; attack: number[] } {
  const neutral: number[] = [];
  const attack: number[] = [];
  s.territories.forEach((t, id) => {
    if (t.owner === team || !borders(s, id, team)) return;
    if (t.owner == null) neutral.push(id);
    else if (!t.capital && !isShielded(s, id)) attack.push(id);
  });
  return { neutral, attack };
}

export function pickCandidates(s: GameState, reason: PickReason, team: number, anchor: number | null): number[] {
  const ids = s.territories.map((_, i) => i);
  switch (reason) {
    case 'hardBonus':
      return anchor == null ? [] : WORLD.territories[anchor].neighbors.filter((n) => s.territories[n].owner == null);
    case 'doubleCapture':
      return ids.filter((i) => s.territories[i].owner == null && borders(s, i, team));
    case 'showdown':
      return ids.filter((i) => s.territories[i].owner == null);
    case 'final': {
      const neutral = ids.filter((i) => s.territories[i].owner == null);
      if (neutral.length) return neutral;
      return ids.filter((i) => {
        const t = s.territories[i];
        return t.owner != null && t.owner !== team && !t.capital && !isShielded(s, i);
      });
    }
    case 'shield':
      return ids.filter((i) => s.territories[i].owner === team && !isShielded(s, i));
  }
}

/** Draw an unused question, preferring the requested difficulty in enabled categories. */
export function drawQuestion(s: GameState, ctx: Ctx, difficulty: Difficulty, exclude: string[] = []): { q: Question | null; s: GameState } {
  const rand = ctx.rand ?? Math.random;
  const enabled = new Set(s.settings.enabledCategories);
  const used = new Set([...s.usedQuestions, ...exclude]);
  const inCats = ctx.questions.filter((q) => enabled.has(q.category) && isAutoMarkable(q));
  const pools = [
    inCats.filter((q) => q.difficulty === difficulty && !used.has(q.id)),
    inCats.filter((q) => !used.has(q.id) && q.difficulty === (difficulty === 'easy' ? 'moderate' : difficulty === 'hard' ? 'moderate' : 'easy')),
    inCats.filter((q) => !used.has(q.id)),
  ];
  let pool = pools.find((p) => p.length) ?? [];
  let next = s;
  if (!pool.length) {
    // Bank exhausted → allow repeats (but never the excluded/current one), and say so.
    pool = inCats.filter((q) => q.difficulty === difficulty && !exclude.includes(q.id));
    if (!pool.length) pool = inCats.filter((q) => !exclude.includes(q.id));
    if (!pool.length) pool = inCats;
    next = log({ ...s, usedQuestions: [] }, 'Question bank exhausted — questions may now repeat.');
  }
  if (!pool.length) return { q: null, s: next };
  // Balance categories: choose a category first, then a question in it.
  const cats = [...new Set(pool.map((q) => q.category))];
  const cat = cats[Math.floor(rand() * cats.length)];
  const inCat = pool.filter((q) => q.category === cat);
  const q = inCat[Math.floor(rand() * inCat.length)];
  return { q, s: { ...next, usedQuestions: [...next.usedQuestions, q.id] } };
}

/** A question can be marked automatically when the correct answer is one of at least two options. */
export const isAutoMarkable = (q: Question) => (q.options?.length ?? 0) >= 2 && q.options!.includes(q.answer);

function answerOrder(mode: QuestionMode, team: number, defender: number | null, contenders?: number[]): number[] {
  if (mode === 'claim') return [team];
  if (mode === 'challenge') return defender != null ? [team, defender] : [team];
  if (mode === 'tiebreak') return contenders ?? [];
  return [0, 1, 2, 3];
}

function displayOptions(q: Question, ctx: Ctx): string[] {
  const opts = q.options ?? [];
  if (q.type === 'tf') return opts;
  return shuffle(opts, ctx.rand ?? Math.random);
}

/** Who won, computed from the teams' tapped answers. Fastest correct answer wins multi-team questions. */
export function autoOutcome(st: QuestionStage, answer: string): { correct: number[]; winner: number | null } {
  const right = st.answers.filter((a) => a.choice === answer).sort((a, b) => a.ms - b.ms);
  const correct = right.map((a) => a.team);
  if (st.mode === 'challenge') {
    // tie on time goes to the defender
    if (!right.length) return { correct, winner: null };
    if (right.length > 1 && right[0].ms === right[1].ms) return { correct, winner: st.defender };
    return { correct, winner: right[0].team };
  }
  return { correct, winner: right.length ? right[0].team : null };
}

function finishAnswering(s: GameState, st: QuestionStage, now: number, answers = st.answers, ctx?: Ctx): GameState {
  const all = st.order.map((t) => answers.find((a) => a.team === t) ?? { team: t, choice: null, ms: elapsed(st.timer, now) });
  const next: QuestionStage = { ...st, answers: all, step: 'result', revealed: true, timer: pauseTimer(st.timer, now) };
  const q = ctx?.questions.find((x) => x.id === st.questionId);
  const anyRight = q ? all.some((a) => a.choice === q.answer) : false;
  return sound(setStage(s, next), st.mode === 'claim' ? (anyRight ? 'correct' : 'wrong') : 'reveal');
}

function questionSeconds(s: GameState, q: Question, mode: QuestionMode): number {
  if (q.timeLimit && q.timeLimit > 0) return q.timeLimit;
  if (mode === 'showdown' || mode === 'final' || mode === 'tiebreak') return Math.max(SHOWDOWN_TIME, s.settings.times[q.difficulty]);
  return s.settings.times[q.difficulty];
}

function startQuestion(
  s: GameState, ctx: Ctx, mode: QuestionMode, difficulty: Difficulty,
  opts: { team: number; defender?: number | null; target?: number | null; secondChanceUsed?: boolean; contenders?: number[]; exclude?: string[] },
): GameState {
  const drawn = drawQuestion(s, ctx, difficulty, opts.exclude);
  let n = drawn.s;
  if (!drawn.q) return toast(n, 'No questions available — enable more categories or add questions.', 'bad');
  let secs = questionSeconds(n, drawn.q, mode);
  if (mode === 'claim' || mode === 'challenge') {
    const bonus = n.teams[opts.team].timeBonus;
    if (bonus) {
      secs += bonus;
      n = updTeam(n, opts.team, () => ({ timeBonus: 0 }));
    }
  }
  const stage: QuestionStage = {
    kind: 'question',
    mode,
    team: opts.team,
    defender: opts.defender ?? null,
    target: opts.target ?? null,
    difficulty: drawn.q.difficulty,
    questionId: drawn.q.id,
    timer: newTimer(secs, ctx.now, !n.paused),
    revealed: false,
    secondChanceUsed: opts.secondChanceUsed ?? false,
    contenders: opts.contenders,
    options: displayOptions(drawn.q, ctx),
    order: answerOrder(mode, opts.team, opts.defender ?? null, opts.contenders),
    answers: [],
    step: 'answering',
  };
  return sound(setStage(n, stage), mode === 'claim' ? 'question' : 'challenge');
}

/** Gives the territory to a team, revealing any special reward. */
function capture(s: GameState, id: number, team: number, ctx: Ctx): GameState {
  const prev = s.territories[id].owner;
  let n = updTerr(s, id, { owner: team, shieldUntil: null });
  n = { ...n, lastCapture: { id, at: ctx.now, team } };
  n = log(n, prev == null ? `${teamName(n, team)} captured ${tName(id)}` : `${teamName(n, team)} took ${tName(id)} from ${teamName(n, prev)}`, team);
  n = sound(n, 'capture');
  const t = n.territories[id];
  if (t.special && !t.specialClaimed) {
    n = updTerr(n, id, { specialClaimed: true });
    let effect: SpecialType = t.special;
    let mysteryResult: SpecialType | undefined;
    if (effect === 'mystery') {
      const rand = ctx.rand ?? Math.random;
      mysteryResult = MYSTERY_POOL[Math.floor(rand() * MYSTERY_POOL.length)];
      effect = mysteryResult;
    }
    const extra: Stage[] = [];
    switch (effect) {
      case 'forceField': n = updTeam(n, team, (x) => ({ forceFields: x.forceFields + 1 })); break;
      case 'timeBonus': n = updTeam(n, team, (x) => ({ timeBonus: x.timeBonus + 15 })); break;
      case 'energyBoost': n = updTeam(n, team, (x) => ({ energy: x.energy + 3 })); break;
      case 'secondChance': n = updTeam(n, team, (x) => ({ secondChances: x.secondChances + 1 })); break;
      case 'extraTurn': n = updTeam(n, team, (x) => ({ extraTurns: x.extraTurns + 1 })); break;
      case 'doubleCapture': extra.push({ kind: 'pick', reason: 'doubleCapture', team, anchor: null, source: null }); break;
    }
    n = log(n, `${teamName(n, team)} unlocked ${SPECIAL_INFO[t.special].title}${mysteryResult ? ` → ${SPECIAL_INFO[mysteryResult].title}` : ''}`, team);
    n = { ...n, queue: [{ kind: 'reward', team, territory: id, special: t.special, mysteryResult }, ...extra, ...n.queue] };
  }
  return n;
}

function advance(s: GameState, ctx: Ctx): GameState {
  let n = s;
  while (n.queue.length) {
    const [head, ...rest] = n.queue;
    n = { ...n, queue: rest };
    if (head.kind === 'pick' && pickCandidates(n, head.reason, head.team, head.anchor).length === 0) continue;
    return setStage(n, head);
  }
  switch (n.afterQueue) {
    case 'select': return setStage(n, { kind: 'select' });
    case 'finalNext': return nextFinal(n, ctx);
    default: return endTurn(n, ctx);
  }
}

function endTurn(s: GameState, ctx: Ctx): GameState {
  let n: GameState = { ...s, queue: [], afterQueue: 'endTurn' };
  const cur = n.currentTeam;
  if (n.teams[cur].extraTurns > 0) {
    n = updTeam(n, cur, (t) => ({ extraTurns: t.extraTurns - 1 }));
    n = { ...n, inExtraTurn: true };
    n = log(n, `${teamName(n, cur)} plays an extra turn`, cur);
    n = toast(n, `${teamName(n, cur)} — EXTRA TURN!`, 'info', cur);
    return sound(setStage(n, { kind: 'select' }), 'powerup');
  }
  const regularTurns = n.inExtraTurn ? n.regularTurns : n.regularTurns + 1;
  const turnsByTeam = n.inExtraTurn ? n.turnsByTeam : n.turnsByTeam.map((v, i) => (i === cur ? v + 1 : v));
  n = { ...n, regularTurns, turnsByTeam, inExtraTurn: false };
  // expire shields
  n = { ...n, territories: n.territories.map((t) => (t.shieldUntil != null && t.shieldUntil <= regularTurns ? { ...t, shieldUntil: null } : t)) };
  const next = (cur + 1) % 4;
  if (next === 0 && n.endRequested) return startFinal(n, ctx);
  n = { ...n, currentTeam: next };
  if (n.settings.showdownEvery > 0 && regularTurns > 0 && regularTurns % n.settings.showdownEvery === 0) {
    return sound(setStage(n, { kind: 'showdownIntro', final: false }), 'showdown');
  }
  return sound(setStage(n, { kind: 'select' }), 'turn');
}

function startFinal(s: GameState, ctx: Ctx): GameState {
  let n: GameState = { ...s, phase: 'final', queue: [], afterQueue: 'finalNext', finalOver: false, endRequested: true };
  n = { ...n, mainClock: pauseTimer(n.mainClock, ctx.now), finalClock: newTimer(n.settings.finalMinutes * 60, ctx.now, !n.paused) };
  n = log(n, 'FINAL PHYSICS SHOWDOWN begins!');
  return sound(setStage(n, { kind: 'showdownIntro', final: true }), 'showdown');
}

function nextFinal(s: GameState, ctx: Ctx): GameState {
  if (s.finalOver || remaining(s.finalClock, ctx.now) <= 0) return finishGame(s, ctx);
  return startQuestion({ ...s, afterQueue: 'finalNext' }, ctx, 'final', 'hard', { team: s.currentTeam });
}

export function standings(s: GameState): number[] {
  return [0, 1, 2, 3].sort((a, b) => {
    const ta = s.teams[a], tb = s.teams[b];
    return ownedBy(s, b) - ownedBy(s, a) || tb.correct - ta.correct || tb.hardCorrect - ta.hardCorrect || a - b;
  });
}

function finishGame(s: GameState, ctx: Ctx): GameState {
  const order = standings(s);
  const key = (i: number) => [ownedBy(s, i), s.teams[i].correct, s.teams[i].hardCorrect].join('|');
  const tied = order.filter((i) => key(i) === key(order[0]));
  let n: GameState = {
    ...s,
    mainClock: pauseTimer(s.mainClock, ctx.now),
    finalClock: pauseTimer(s.finalClock, ctx.now),
    queue: [],
  };
  if (tied.length > 1) {
    n = { ...n, phase: 'final', ranking: order };
    n = log(n, `Tie between ${tied.map((i) => teamName(n, i)).join(' & ')} — tie-breaker question!`);
    return startQuestion(n, ctx, 'tiebreak', 'hard', { team: tied[0], contenders: tied });
  }
  n = { ...n, phase: 'results', ranking: order, winner: order[0] };
  n = log(n, `${teamName(n, order[0])} wins the competition!`, order[0]);
  return sound(setStage(n, { kind: 'select' }), 'victory');
}

function pauseAll(s: GameState, now: number): GameState {
  const stage = s.stage.kind === 'question' ? { ...s.stage, timer: pauseTimer(s.stage.timer, now) } : s.stage;
  return {
    ...s, paused: true, pausedAt: now, stage,
    mainClock: pauseTimer(s.mainClock, now), finalClock: pauseTimer(s.finalClock, now), setupClock: pauseTimer(s.setupClock, now),
  };
}
function resumeAll(s: GameState, now: number): GameState {
  const stage = s.stage.kind === 'question' ? { ...s.stage, timer: resumeTimer(s.stage.timer, now) } : s.stage;
  const run = (t: GameState['mainClock'], active: boolean) => (active && t.durationMs > 0 ? resumeTimer(t, now) : t);
  return {
    ...s, paused: false, pausedAt: null, stage,
    setupClock: run(s.setupClock, s.phase === 'instructions'),
    mainClock: run(s.mainClock, s.phase === 'playing'),
    finalClock: run(s.finalClock, s.phase === 'final'),
  };
}

/* ───────────────────────── reducer ───────────────────────── */

/** Reducer entry point: also collects the sound effects triggered by this action. */
export function reduce(s: GameState, a: Action, ctx: Ctx): GameState {
  pendingSounds = [];
  const next = reduceInner(s, a, ctx);
  if (!pendingSounds.length) return next;
  return { ...next, fx: { id: Math.random(), sounds: [...new Set(pendingSounds)] } };
}

function reduceInner(s: GameState, a: Action, ctx: Ctx): GameState {
  // Every stage-specific action carries the stage id it was issued for; stale/duplicate clicks are ignored.
  if ('sid' in a && a.sid !== s.stageId) return s;
  const st = s.stage;
  const now = ctx.now;

  switch (a.type) {
    case 'SET_SETTINGS': {
      const settings = { ...s.settings, ...a.settings };
      const teams = s.teams.map((t, i) => ({ ...t, name: settings.teamNames[i] ?? t.name }));
      return { ...s, settings, teams };
    }
    case 'GO_INSTRUCTIONS': {
      if (s.phase !== 'setup') return s;
      const base = createInitialState(s.settings);
      const territories = freshTerritories(s.settings.specialCount, ctx.rand ?? Math.random);
      return { ...base, phase: 'instructions', territories, setupClock: newTimer(s.settings.setupMinutes * 60, now) };
    }
    case 'BACK_TO_SETUP':
      if (s.phase !== 'instructions') return s;
      return { ...s, phase: 'setup', setupClock: idleTimer(), paused: false };
    case 'START_GAME': {
      if (s.phase !== 'instructions') return s;
      let n: GameState = {
        ...s, phase: 'playing', paused: false, pausedAt: null,
        setupClock: pauseTimer(s.setupClock, now),
        mainClock: newTimer(s.settings.mainMinutes * 60, now), currentTeam: 0,
      };
      n = log(n, 'The competition has begun!');
      n = toast(n, `${teamName(n, 0)} — your move!`, 'info', 0);
      return sound(setStage(n, { kind: 'select' }), 'start');
    }
    case 'PAUSE':
      if (s.paused || s.phase === 'setup' || s.phase === 'results') return s;
      return sound(pauseAll(s, now), 'pause');
    case 'RESUME':
      if (!s.paused) return s;
      return sound(resumeAll(s, now), 'resume');

    case 'SELECT_TERRITORY': {
      if (s.phase !== 'playing' || s.paused || st.kind !== 'select' || s.mapEdit) return s;
      const team = s.currentTeam;
      const t = s.territories[a.id];
      if (t.owner === team) return toast(s, `${tName(a.id)} already belongs to ${teamName(s, team)}.`, 'neutral', team);
      if (!borders(s, a.id, team)) return sound(toast(s, `${tName(a.id)} does not border your territory.`, 'bad', team), 'deny');
      if (t.owner != null) {
        if (t.capital) return sound(toast(s, `${tName(a.id)} is ${teamName(s, t.owner)}'s protected capital.`, 'bad', team), 'deny');
        if (isShielded(s, a.id)) return sound(toast(s, `${tName(a.id)} is protected by a force field this round.`, 'bad', team), 'deny');
      }
      return sound(setStage(s, { kind: 'difficulty', target: a.id, challenge: t.owner != null }), 'select');
    }
    case 'CANCEL':
      if (st.kind === 'difficulty' || (st.kind === 'pick' && st.reason === 'shield')) return setStage(s, { kind: 'select' });
      return s;
    case 'CHOOSE_DIFFICULTY': {
      if (st.kind !== 'difficulty' || s.paused) return s;
      const defender = s.territories[st.target].owner;
      const n = { ...s, afterQueue: 'endTurn' as const };
      return startQuestion(n, ctx, st.challenge ? 'challenge' : 'claim', a.difficulty, {
        team: s.currentTeam, defender: st.challenge ? defender : null, target: st.target,
      });
    }

    case 'MARK': {
      if (st.kind !== 'question' || st.mode !== 'claim' || st.target == null) return s;
      const team = st.team;
      let n = updTeam(s, team, (t) => ({ attempted: t.attempted + 1 }));
      if (a.correct) {
        const info = DIFFICULTY_INFO[st.difficulty];
        n = updTeam(n, team, (t) => ({
          correct: t.correct + 1,
          hardCorrect: t.hardCorrect + (st.difficulty === 'hard' ? 1 : 0),
          energy: t.energy + info.energy,
        }));
        n = { ...n, queue: [], afterQueue: 'endTurn' };
        n = capture(n, st.target, team, ctx);
        if (st.difficulty === 'hard')
          n = { ...n, queue: [...n.queue, { kind: 'pick', reason: 'hardBonus', team, anchor: st.target, source: null }] };
        n = toast(n, `Correct! ${teamName(n, team)} captured ${tName(st.target)}${info.energy ? ` (+${info.energy} energy)` : ''}`, 'good', team);
        n = sound(n, 'correct', 'capture');
        return advance(n, ctx);
      }
      if (n.teams[team].secondChances > 0 && !st.secondChanceUsed) {
        return sound(setStage(n, { kind: 'offerSecondChance', team, previous: st }), 'wrong');
      }
      n = log(n, `${teamName(n, team)} missed — ${tName(st.target)} stays neutral`, team);
      n = toast(n, `Incorrect — ${tName(st.target)} remains neutral.`, 'bad', team);
      n = sound(n, 'wrong');
      return endTurn({ ...n, queue: [] }, ctx);
    }
    case 'SECOND_CHANCE': {
      if (st.kind !== 'offerSecondChance') return s;
      const prev = st.previous;
      if (!a.accept) {
        let n = toast(s, `Incorrect — ${tName(prev.target!)} remains neutral.`, 'bad', st.team);
        n = log(n, `${teamName(n, st.team)} missed — ${tName(prev.target!)} stays neutral`, st.team);
        return endTurn(n, ctx);
      }
      let n = updTeam(s, st.team, (t) => ({ secondChances: t.secondChances - 1 }));
      n = log(n, `${teamName(n, st.team)} used a Second Chance`, st.team);
      return startQuestion(n, ctx, 'claim', prev.difficulty, {
        team: st.team, target: prev.target, secondChanceUsed: true, exclude: [prev.questionId],
      });
    }
    case 'CHALLENGE_RESULT': {
      if (st.kind !== 'question' || st.mode !== 'challenge' || st.target == null || st.defender == null) return s;
      const info = DIFFICULTY_INFO[st.difficulty];
      let n = updTeam(s, st.team, (t) => ({ attempted: t.attempted + 1 }));
      n = updTeam(n, st.defender, (t) => ({ attempted: t.attempted + 1 }));
      const reward = (x: GameState, i: number) =>
        updTeam(x, i, (t) => ({ correct: t.correct + 1, hardCorrect: t.hardCorrect + (st.difficulty === 'hard' ? 1 : 0), energy: t.energy + info.energy }));
      n = { ...n, queue: [], afterQueue: 'endTurn' };
      if (a.winner === 'challenger') {
        n = reward(n, st.team);
        n = capture(n, st.target, st.team, ctx);
        n = sound(toast(n, `${teamName(n, st.team)} conquered ${tName(st.target)}!`, 'good', st.team), 'correct', 'capture');
        return advance(n, ctx);
      }
      if (a.winner === 'defender') {
        n = reward(n, st.defender);
        n = log(n, `${teamName(n, st.defender)} defended ${tName(st.target)}`, st.defender);
        n = sound(toast(n, `${teamName(n, st.defender)} defended ${tName(st.target)}!`, 'info', st.defender), 'defend');
        return endTurn(n, ctx);
      }
      n = log(n, `No winner — ${tName(st.target)} stays with ${teamName(n, st.defender)}`);
      n = sound(toast(n, `Nobody answered correctly — ownership unchanged.`, 'neutral'), 'wrong');
      return endTurn(n, ctx);
    }
    case 'GROUP_RESULT': {
      if (st.kind !== 'question' || !['showdown', 'final', 'tiebreak'].includes(st.mode)) return s;
      const contenders = st.mode === 'tiebreak' ? st.contenders ?? [] : [0, 1, 2, 3];
      if (a.team != null && !contenders.includes(a.team)) return s;
      let n: GameState = { ...s, teams: s.teams.map((t) => (contenders.includes(t.id) ? { ...t, attempted: t.attempted + 1 } : t)) };
      if (st.mode === 'tiebreak') {
        if (a.team == null) {
          n = toast(n, 'No winner — another tie-breaker question!', 'neutral');
          return startQuestion(n, ctx, 'tiebreak', 'hard', { team: st.team, contenders });
        }
        const w = a.team;
        n = updTeam(n, w, (t) => ({ correct: t.correct + 1, hardCorrect: t.hardCorrect + 1 }));
        const ranking = [w, ...standings(n).filter((i) => i !== w)];
        n = { ...n, phase: 'results', winner: w, ranking };
        n = log(n, `${teamName(n, w)} wins the tie-breaker and the competition!`, w);
        return sound(setStage(n, { kind: 'select' }), 'victory');
      }
      const afterQueue = st.mode === 'final' ? 'finalNext' : 'select';
      n = { ...n, queue: [], afterQueue };
      if (st.mode === 'showdown') n = { ...n, showdownsHeld: n.showdownsHeld + 1 };
      if (a.team == null) {
        n = sound(toast(n, 'No team answered correctly.', 'neutral'), 'wrong');
        return advance(n, ctx);
      }
      const w = a.team;
      n = updTeam(n, w, (t) => ({ correct: t.correct + 1, hardCorrect: t.hardCorrect + 1, energy: t.energy + 1 }));
      const reason: PickReason = st.mode === 'final' ? 'final' : 'showdown';
      if (pickCandidates(n, reason, w, null).length) {
        n = { ...n, queue: [{ kind: 'pick', reason, team: w, anchor: null, source: null }] };
        n = toast(n, `${teamName(n, w)} wins the showdown! Choose any ${reason === 'final' && !n.territories.some((t) => t.owner == null) ? 'enemy' : 'neutral'} territory.`, 'good', w);
      } else {
        n = updTeam(n, w, (t) => ({ energy: t.energy + 2 }));
        n = toast(n, `${teamName(n, w)} wins! No territory left to claim — +2 energy instead.`, 'good', w);
      }
      n = log(n, `${teamName(n, w)} won the ${st.mode === 'final' ? 'final ' : ''}showdown`, w);
      return sound(advance(n, ctx), 'correct');
    }

    case 'ANSWER': {
      if (st.kind !== 'question' || st.step !== 'answering' || s.paused) return s;
      if (!st.order.includes(a.team) || st.answers.some((x) => x.team === a.team) || !st.options.includes(a.choice)) return s;
      if (remaining(st.timer, now) <= 0) return s;
      const answers = [...st.answers, { team: a.team, choice: a.choice, ms: elapsed(st.timer, now) }];
      if (answers.length >= st.order.length) return finishAnswering(s, st, now, answers, ctx);
      return sound(setStage(s, { ...st, answers }), 'click');
    }
    case 'TIME_UP': {
      if (st.kind !== 'question' || st.step !== 'answering' || remaining(st.timer, now) > 0) return s;
      return finishAnswering(s, st, now, st.answers, ctx);
    }
    case 'CONTINUE': {
      if (st.kind !== 'question' || st.step !== 'result') return s;
      const q = ctx.questions.find((x) => x.id === st.questionId);
      const { correct, winner } = autoOutcome(st, q?.answer ?? '\u0000');
      let n: GameState;
      if (st.mode === 'claim') n = reduceInner(s, { type: 'MARK', correct: correct.length > 0, sid: s.stageId }, ctx);
      else if (st.mode === 'challenge')
        n = reduceInner(s, { type: 'CHALLENGE_RESULT', winner: winner == null ? 'none' : winner === st.team ? 'challenger' : 'defender', sid: s.stageId }, ctx);
      else n = reduceInner(s, { type: 'GROUP_RESULT', team: winner, sid: s.stageId }, ctx);
      // Every other team that answered correctly still gets credit in the statistics.
      for (const t of correct) {
        if (t === winner || st.mode === 'claim') continue;
        n = updTeam(n, t, (x) => ({ correct: x.correct + 1, hardCorrect: x.hardCorrect + (st.difficulty === 'hard' ? 1 : 0) }));
      }
      return n;
    }
    case 'REVEAL':
      if (st.kind !== 'question') return s;
      return sound(setStage(s, { ...st, revealed: a.show }), a.show ? 'reveal' : 'click');
    case 'ADD_TIME': {
      if (st.kind !== 'question') return s;
      let n = s;
      if (a.paid) {
        if (s.teams[st.team].energy < ENERGY_COST.time) return toast(s, 'Not enough energy.', 'bad', st.team);
        n = updTeam(n, st.team, (t) => ({ energy: t.energy - ENERGY_COST.time }));
        n = log(n, `${teamName(n, st.team)} spent ${ENERGY_COST.time} energy on +15 s`, st.team);
      }
      n = setStage(n, { ...st, timer: { ...st.timer, durationMs: st.timer.durationMs + 15000 } });
      return sound(toast(n, '+15 seconds!', 'info', st.team), 'powerup');
    }
    case 'REPLACE_QUESTION': {
      if (st.kind !== 'question') return s;
      let n = s;
      if (a.paid) {
        if (s.teams[st.team].energy < ENERGY_COST.replace) return toast(s, 'Not enough energy.', 'bad', st.team);
        n = updTeam(n, st.team, (t) => ({ energy: t.energy - ENERGY_COST.replace }));
        n = log(n, `${teamName(n, st.team)} spent ${ENERGY_COST.replace} energy to replace a question`, st.team);
      }
      return redraw(n, st, ctx, st.difficulty);
    }
    case 'CHANGE_DIFFICULTY': {
      if (st.kind !== 'question' || st.mode === 'tiebreak') return s;
      return redraw(s, st, ctx, a.difficulty);
    }

    case 'PICK': {
      if (st.kind !== 'pick' || s.paused) return s;
      if (!pickCandidates(s, st.reason, st.team, st.anchor).includes(a.id))
        return sound(toast(s, 'That territory cannot be chosen.', 'bad', st.team), 'deny');
      if (st.reason === 'shield') {
        let n = s;
        if (st.source === 'energy') n = updTeam(n, st.team, (t) => ({ energy: t.energy - ENERGY_COST.shield }));
        else n = updTeam(n, st.team, (t) => ({ forceFields: t.forceFields - 1 }));
        n = updTerr(n, a.id, { shieldUntil: n.regularTurns + 4 });
        n = log(n, `${teamName(n, st.team)} shielded ${tName(a.id)}`, st.team);
        n = toast(n, `${tName(a.id)} is protected for one round.`, 'info', st.team);
        return sound(setStage(n, { kind: 'select' }), 'shield');
      }
      const n = capture(s, a.id, st.team, ctx);
      return advance(n, ctx);
    }
    case 'SKIP_PICK':
      if (st.kind !== 'pick') return s;
      if (st.reason === 'shield') return setStage(s, { kind: 'select' });
      return advance(s, ctx);
    case 'DISMISS': {
      if (st.kind === 'reward' || st.kind === 'result') return advance(s, ctx);
      if (st.kind === 'showdownIntro') {
        if (st.final) return nextFinal(s, ctx);
        return startQuestion({ ...s, afterQueue: 'select' }, ctx, 'showdown', 'hard', { team: s.currentTeam });
      }
      return s;
    }
    case 'BUY_SHIELD': {
      if (st.kind !== 'select' || s.phase !== 'playing') return s;
      if (s.teams[s.currentTeam].energy < ENERGY_COST.shield) return toast(s, 'Not enough energy.', 'bad', s.currentTeam);
      return setStage(s, { kind: 'pick', reason: 'shield', team: s.currentTeam, anchor: null, source: 'energy' });
    }
    case 'USE_FORCE_FIELD': {
      if (st.kind !== 'select' || s.phase !== 'playing' || s.teams[s.currentTeam].forceFields < 1) return s;
      return setStage(s, { kind: 'pick', reason: 'shield', team: s.currentTeam, anchor: null, source: 'powerup' });
    }
    case 'BUY_EXTRA_TURN': {
      if (st.kind !== 'select' || s.phase !== 'playing') return s;
      const t = s.teams[s.currentTeam];
      if (t.energy < ENERGY_COST.extraTurn) return toast(s, 'Not enough energy.', 'bad', t.id);
      if (t.extraTurns > 0) return toast(s, 'An extra turn is already queued.', 'neutral', t.id);
      let n = updTeam(s, t.id, (x) => ({ energy: x.energy - ENERGY_COST.extraTurn, extraTurns: x.extraTurns + 1 }));
      n = log(n, `${t.name} bought an extra turn`, t.id);
      return sound(toast(n, `${t.name} will play an extra turn after this one!`, 'info', t.id), 'powerup');
    }
    case 'SKIP_TURN': {
      if (s.phase !== 'playing') return s;
      const n = log(s, `${teamName(s, s.currentTeam)}'s turn was skipped`);
      return endTurn({ ...n, queue: [] }, ctx);
    }

    case 'SET_OWNER': {
      const t = s.territories[a.id];
      if (t.capital) return toast(s, 'Capitals cannot change owner.', 'bad');
      let n = updTerr(s, a.id, { owner: a.owner, shieldUntil: null, specialClaimed: t.specialClaimed || a.owner != null });
      n = log(n, `Teacher set ${tName(a.id)} → ${teamName(n, a.owner)}`);
      return n;
    }
    case 'ADJUST_ENERGY':
      return updTeam(s, a.team, (t) => ({ energy: Math.max(0, t.energy + a.delta) }));
    case 'ADJUST_POWERUP':
      return updTeam(s, a.team, (t) => ({ [a.key]: Math.max(0, t[a.key] + a.delta) }));
    case 'SET_TEAM_NAME': {
      const teamNames = s.settings.teamNames.map((x, i) => (i === a.team ? a.name : x));
      return { ...s, settings: { ...s.settings, teamNames }, teams: s.teams.map((t) => (t.id === a.team ? { ...t, name: a.name } : t)) };
    }

    case 'MAIN_TIME_UP': {
      if (s.phase !== 'playing' || s.endRequested) return s;
      let n: GameState = { ...s, endRequested: true };
      n = log(n, 'Main competition time is up — finishing the round so every team gets equal turns.');
      // If we're at the very start of a round (team 1, nothing in progress) go straight to the final.
      if (n.currentTeam === 0 && st.kind === 'select' && !n.inExtraTurn) return startFinal(n, ctx);
      return sound(toast(n, 'Time is up! Finishing this round…', 'info'), 'timeup');
    }
    case 'FINAL_TIME_UP':
      if (s.phase !== 'final' || s.finalOver) return s;
      return { ...log(s, 'Final showdown time is over.'), finalOver: true };
    case 'START_FINAL':
      if (s.phase !== 'playing') return s;
      return startFinal(s, ctx);
    case 'TRIGGER_SHOWDOWN':
      if (s.phase !== 'playing' || st.kind !== 'select') return s;
      return sound(setStage(s, { kind: 'showdownIntro', final: false }), 'showdown');
    case 'END_GAME':
      if (s.phase === 'setup' || s.phase === 'results') return s;
      return finishGame(s, ctx);
    case 'TOGGLE_SOUND':
      return { ...s, settings: { ...s.settings, sound: !s.settings.sound } };
    case 'TOGGLE_MAP_EDIT':
      return { ...s, mapEdit: !s.mapEdit };
    case 'RESET':
      return createInitialState(s.settings);
    case 'NEW_GAME_SAME_SETTINGS':
      return createInitialState(s.settings);
  }
  return s;
}

function redraw(s: GameState, st: QuestionStage, ctx: Ctx, difficulty: Difficulty): GameState {
  const drawn = drawQuestion(s, ctx, difficulty, [st.questionId]);
  if (!drawn.q) return toast(s, 'No other question available.', 'bad');
  const secs = questionSeconds(drawn.s, drawn.q, st.mode);
  const n = setStage(drawn.s, {
    ...st, questionId: drawn.q.id, difficulty: drawn.q.difficulty, revealed: false, timer: newTimer(secs, ctx.now, !s.paused),
    options: displayOptions(drawn.q, ctx), answers: [], step: 'answering',
  });
  return sound(toast(n, 'New question!', 'info', st.team), 'question');
}
