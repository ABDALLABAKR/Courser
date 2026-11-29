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
  showdownEvery: 8, // turns between Misconception Storms
  times: { easy: 15, moderate: 30, hard: 45 },
  specialCount: 10,
};

export const ENERGY_COST = { time: 2, replace: 3, shield: 4, extraTurn: 5 } as const;
export const STORM_ENERGY = 2;
const SPECIAL_POOL: SpecialType[] = [
  'doubleCapture', 'forceField', 'timeBonus', 'energyBoost', 'secondChance', 'extraTurn', 'mystery', 'mystery',
  'timeBonus', 'energyBoost', 'secondChance', 'forceField',
];
const MYSTERY_POOL: SpecialType[] = ['doubleCapture', 'forceField', 'timeBonus', 'energyBoost', 'secondChance', 'extraTurn'];

export const SPECIAL_INFO: Record<SpecialType, { title: string; text: string; icon: string }> = {
  doubleCapture: { title: 'Double Capture', text: 'Capture one additional adjacent neutral territory now!', icon: '⧉' },
  forceField: { title: 'Force Field', text: 'Gain a Force Field: protect one territory from attacks and storms for one round.', icon: '⬡' },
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
  | { type: 'MARK'; correct: boolean; sid: number } // teacher override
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
  | { type: 'START_FINAL' }
  | { type: 'END_GAME' }
  | { type: 'TOGGLE_SOUND' }
  | { type: 'TOGGLE_MAP_EDIT' }
  | { type: 'TRIGGER_STORM' }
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
    stormsHeld: 0,
    goldenQueue: [],
    tie: null,
    winner: null,
    ranking: [0, 1, 2, 3],
    log: [],
    mapEdit: false,
    lastCapture: null,
    queue: [],
    afterQueue: 'endTurn',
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
/** The question difficulty of a territory is fixed by its position on the map. */
export const territoryDifficulty = (id: number): Difficulty => WORLD.territories[id].difficulty;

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
    case 'golden': {
      // Golden Question: any neutral territory; if none are left, any unprotected enemy territory.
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

function displayOptions(q: Question, ctx: Ctx): string[] {
  const opts = q.options ?? [];
  if (q.type === 'tf') return opts;
  return shuffle(opts, ctx.rand ?? Math.random);
}

/** Was the team's tapped answer correct? */
export function answeredCorrectly(st: QuestionStage, answer: string): boolean {
  return st.answers.some((a) => a.choice === answer);
}

function finishAnswering(s: GameState, st: QuestionStage, now: number, answers: QuestionStage['answers'], ctx: Ctx): GameState {
  const all = st.order.map((t) => answers.find((a) => a.team === t) ?? { team: t, choice: null, ms: elapsed(st.timer, now) });
  const next: QuestionStage = { ...st, answers: all, step: 'result', revealed: true, timer: pauseTimer(st.timer, now) };
  const q = ctx.questions.find((x) => x.id === st.questionId);
  const right = q ? all.some((a) => a.choice === q.answer) : false;
  return sound(setStage(s, next), right ? 'correct' : 'wrong');
}

function questionSeconds(s: GameState, q: Question): number {
  if (q.timeLimit && q.timeLimit > 0) return q.timeLimit;
  return s.settings.times[q.difficulty];
}

function startQuestion(
  s: GameState, ctx: Ctx, mode: QuestionMode, difficulty: Difficulty,
  opts: { team: number; defender?: number | null; target?: number | null; secondChanceUsed?: boolean; exclude?: string[] },
): GameState {
  const drawn = drawQuestion(s, ctx, difficulty, opts.exclude);
  let n = drawn.s;
  if (!drawn.q) return toast(n, 'No questions available — enable more categories or add questions.', 'bad');
  let secs = questionSeconds(n, drawn.q);
  if (mode === 'claim' || mode === 'attack' || mode === 'defend') {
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
    options: displayOptions(drawn.q, ctx),
    order: [opts.team],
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
    case 'goldenNext': return nextGolden(n, ctx);
    default: return endTurn(n, ctx);
  }
}

function endTurn(s: GameState, ctx: Ctx): GameState {
  let n: GameState = { ...s, queue: [], afterQueue: 'endTurn' };
  const cur = n.currentTeam;
  // Count the turn that just ended first (extra turns are bonus turns and never count),
  // so every team always gets the same number of regular turns.
  if (!n.inExtraTurn) {
    const regularTurns = n.regularTurns + 1;
    n = { ...n, regularTurns, turnsByTeam: n.turnsByTeam.map((v, i) => (i === cur ? v + 1 : v)) };
    n = { ...n, territories: n.territories.map((t) => (t.shieldUntil != null && t.shieldUntil <= regularTurns ? { ...t, shieldUntil: null } : t)) };
  }
  if (n.teams[cur].extraTurns > 0) {
    n = updTeam(n, cur, (t) => ({ extraTurns: t.extraTurns - 1 }));
    n = { ...n, inExtraTurn: true };
    n = log(n, `${teamName(n, cur)} plays an extra turn`, cur);
    n = toast(n, `${teamName(n, cur)} — EXTRA TURN!`, 'info', cur);
    return sound(setStage(n, { kind: 'select' }), 'powerup');
  }
  const regularTurns = n.regularTurns;
  n = { ...n, inExtraTurn: false };
  const next = (cur + 1) % 4;
  if (next === 0 && n.endRequested) return startFinal(n, ctx);
  n = { ...n, currentTeam: next };
  if (n.settings.showdownEvery > 0 && regularTurns > 0 && regularTurns % n.settings.showdownEvery === 0) {
    return startStorm(n, ctx);
  }
  return sound(setStage(n, { kind: 'select' }), 'turn');
}

/* ───── Misconception Storm: strikes the leading team; answer correctly or lose a territory ───── */

export function stormTarget(s: GameState, ctx: Ctx): { team: number; territory: number } | null {
  const rand = ctx.rand ?? Math.random;
  for (const team of standings(s)) {
    const mine = s.territories
      .map((t, id) => ({ t, id }))
      .filter(({ t, id }) => t.owner === team && !t.capital && !isShielded(s, id))
      .map(({ id }) => id);
    if (!mine.length) continue;
    // prefer border territories (next to land that isn't theirs)
    const exposed = mine.filter((id) => WORLD.territories[id].neighbors.some((nb) => s.territories[nb].owner !== team));
    const pool = exposed.length ? exposed : mine;
    return { team, territory: pool[Math.floor(rand() * pool.length)] };
  }
  return null;
}

function startStorm(s: GameState, ctx: Ctx): GameState {
  const target = stormTarget(s, ctx);
  if (!target) return sound(setStage(s, { kind: 'select' }), 'turn');
  let n = { ...s, stormsHeld: s.stormsHeld + 1 };
  n = log(n, `A Misconception Storm strikes ${teamName(n, target.team)} at ${tName(target.territory)}!`, target.team);
  return sound(setStage(n, { kind: 'intro', variant: 'storm', team: target.team, territory: target.territory }), 'showdown');
}

/* ───── Final round: one Golden Question per team, trailing team first ───── */

function startFinal(s: GameState, ctx: Ctx): GameState {
  const order = [...standings(s)].reverse(); // fewest territories answers first
  let n: GameState = { ...s, phase: 'final', queue: [], afterQueue: 'goldenNext', endRequested: true, goldenQueue: order };
  n = { ...n, mainClock: pauseTimer(n.mainClock, ctx.now) };
  n = log(n, 'FINAL ROUND: Golden Questions!');
  return sound(setStage(n, { kind: 'intro', variant: 'final', team: null, territory: null }), 'showdown');
}

function nextGolden(s: GameState, ctx: Ctx): GameState {
  if (!s.goldenQueue.length) return finishGame(s, ctx);
  const [team, ...rest] = s.goldenQueue;
  const n: GameState = { ...s, goldenQueue: rest, currentTeam: team, afterQueue: 'goldenNext' };
  return startQuestion(toast(n, `${teamName(n, team)}: your Golden Question!`, 'info', team), ctx, 'golden', 'hard', { team });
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
  let n: GameState = { ...s, mainClock: pauseTimer(s.mainClock, ctx.now), queue: [], goldenQueue: [] };
  if (tied.length > 1) {
    n = { ...n, phase: 'final', ranking: order, tie: { alive: tied, queue: [...tied], right: [] } };
    n = log(n, `Tie between ${tied.map((i) => teamName(n, i)).join(' & ')} — sudden-death questions!`);
    return sound(setStage(n, { kind: 'intro', variant: 'tiebreak', team: null, territory: null }), 'showdown');
  }
  return declareWinner(n, order[0], order);
}

function declareWinner(s: GameState, w: number, order: number[]): GameState {
  let n: GameState = { ...s, phase: 'results', winner: w, ranking: [w, ...order.filter((i) => i !== w)], tie: null };
  n = log(n, `${teamName(n, w)} wins the competition!`, w);
  return sound(setStage(n, { kind: 'select' }), 'victory');
}

/** Sudden death: tied teams answer in turn; a team that misses drops out unless every team misses. */
function nextTie(s: GameState, ctx: Ctx): GameState {
  const tie = s.tie;
  if (!tie) return finishGame(s, ctx);
  if (!tie.queue.length) {
    if (tie.right.length === 1) return declareWinner(s, tie.right[0], standings(s));
    const alive = tie.right.length ? tie.right : tie.alive; // everybody missed → same teams again
    const n = toast({ ...s, tie: { alive, queue: [...alive], right: [] } }, tie.right.length ? 'Still tied — another round!' : 'Nobody got it — another round!', 'info');
    return nextTie(n, ctx);
  }
  const [team, ...rest] = tie.queue;
  const n: GameState = { ...s, tie: { ...tie, queue: rest }, currentTeam: team };
  return startQuestion(n, ctx, 'tiebreak', 'hard', { team });
}

/* ───── resolving an answered question ───── */

function credit(s: GameState, team: number, difficulty: Difficulty, energy: number): GameState {
  return updTeam(s, team, (t) => ({
    correct: t.correct + 1,
    hardCorrect: t.hardCorrect + (difficulty === 'hard' ? 1 : 0),
    energy: t.energy + energy,
  }));
}

function resolve(s: GameState, st: QuestionStage, correct: boolean, ctx: Ctx): GameState {
  const team = st.team;
  const info = DIFFICULTY_INFO[st.difficulty];
  let n = updTeam(s, team, (t) => ({ attempted: t.attempted + 1 }));

  switch (st.mode) {
    case 'claim': {
      if (correct) {
        n = credit(n, team, st.difficulty, info.energy);
        n = { ...n, queue: [], afterQueue: 'endTurn' };
        n = capture(n, st.target!, team, ctx);
        if (st.difficulty === 'hard')
          n = { ...n, queue: [...n.queue, { kind: 'pick', reason: 'hardBonus', team, anchor: st.target, source: null }] };
        n = toast(n, `Correct! ${teamName(n, team)} captured ${tName(st.target!)}${info.energy ? ` (+${info.energy} energy)` : ''}`, 'good', team);
        return advance(sound(n, 'capture'), ctx);
      }
      if (n.teams[team].secondChances > 0 && !st.secondChanceUsed) {
        return setStage(n, { kind: 'offerSecondChance', team, previous: st });
      }
      n = log(n, `${teamName(n, team)} missed — ${tName(st.target!)} stays neutral`, team);
      n = toast(n, `Incorrect — ${tName(st.target!)} remains neutral.`, 'bad', team);
      return endTurn({ ...n, queue: [] }, ctx);
    }
    case 'attack': {
      const defender = st.defender!;
      if (!correct) {
        n = log(n, `${teamName(n, team)}'s attack on ${tName(st.target!)} failed`, team);
        n = toast(n, `Attack failed — ${tName(st.target!)} stays with ${teamName(n, defender)}.`, 'bad', team);
        return endTurn({ ...n, queue: [] }, ctx);
      }
      n = credit(n, team, st.difficulty, info.energy);
      n = toast(n, `Correct! Now ${teamName(n, defender)} must defend ${tName(st.target!)}.`, 'info', defender);
      return startQuestion({ ...n, afterQueue: 'endTurn' }, ctx, 'defend', st.difficulty, {
        team: defender, defender: team, target: st.target, exclude: [st.questionId],
      });
    }
    case 'defend': {
      const attacker = st.defender!;
      n = { ...n, queue: [], afterQueue: 'endTurn' };
      if (correct) {
        n = credit(n, team, st.difficulty, info.energy);
        n = log(n, `${teamName(n, team)} defended ${tName(st.target!)}`, team);
        n = sound(toast(n, `${teamName(n, team)} defended ${tName(st.target!)}!`, 'info', team), 'defend');
        return endTurn(n, ctx);
      }
      n = capture(n, st.target!, attacker, ctx);
      n = toast(n, `${teamName(n, attacker)} conquered ${tName(st.target!)}!`, 'good', attacker);
      return advance(n, ctx);
    }
    case 'storm': {
      n = { ...n, queue: [], afterQueue: 'select' };
      if (correct) {
        n = credit(n, team, st.difficulty, STORM_ENERGY);
        n = log(n, `${teamName(n, team)} cleared the misconception and kept ${tName(st.target!)}`, team);
        n = sound(toast(n, `Storm repelled! ${teamName(n, team)} keeps ${tName(st.target!)} (+${STORM_ENERGY} energy).`, 'good', team), 'defend');
      } else {
        n = updTerr(n, st.target!, { owner: null, shieldUntil: null });
        n = log(n, `The storm swept ${tName(st.target!)} away from ${teamName(n, team)}`, team);
        n = toast(n, `${tName(st.target!)} is lost to the storm and becomes neutral.`, 'bad', team);
      }
      return advance(n, ctx);
    }
    case 'golden': {
      n = { ...n, queue: [], afterQueue: 'goldenNext' };
      if (correct) {
        n = credit(n, team, st.difficulty, 0);
        if (pickCandidates(n, 'golden', team, null).length) {
          n = { ...n, queue: [{ kind: 'pick', reason: 'golden', team, anchor: null, source: null }] };
          n = toast(n, `Golden! ${teamName(n, team)} may claim any ${n.territories.some((t) => t.owner == null) ? 'neutral' : 'unprotected enemy'} territory.`, 'good', team);
        }
      } else {
        n = toast(n, `${teamName(n, team)} missed the Golden Question.`, 'bad', team);
      }
      return advance(n, ctx);
    }
    case 'tiebreak': {
      if (correct) n = credit(n, team, st.difficulty, 0);
      const tie = n.tie;
      if (tie && correct) n = { ...n, tie: { ...tie, right: [...tie.right, team] } };
      return nextTie(n, ctx);
    }
  }
}

function pauseAll(s: GameState, now: number): GameState {
  const stage = s.stage.kind === 'question' ? { ...s.stage, timer: pauseTimer(s.stage.timer, now) } : s.stage;
  return { ...s, paused: true, pausedAt: now, stage, mainClock: pauseTimer(s.mainClock, now), setupClock: pauseTimer(s.setupClock, now) };
}
function resumeAll(s: GameState, now: number): GameState {
  const stage = s.stage.kind === 'question' && s.stage.step === 'answering' ? { ...s.stage, timer: resumeTimer(s.stage.timer, now) } : s.stage;
  const run = (t: GameState['mainClock'], active: boolean) => (active && t.durationMs > 0 ? resumeTimer(t, now) : t);
  return {
    ...s, paused: false, pausedAt: null, stage,
    setupClock: run(s.setupClock, s.phase === 'instructions'),
    mainClock: run(s.mainClock, s.phase === 'playing'),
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
      // The difficulty is set automatically by the territory's position on the map.
      const n = { ...s, afterQueue: 'endTurn' as const };
      return startQuestion(n, ctx, t.owner != null ? 'attack' : 'claim', territoryDifficulty(a.id), {
        team, defender: t.owner, target: a.id,
      });
    }
    case 'CANCEL':
      if (st.kind === 'pick' && st.reason === 'shield') return setStage(s, { kind: 'select' });
      return s;

    case 'MARK': {
      // Teacher override: mark the current question without waiting for a tap.
      if (st.kind !== 'question') return s;
      return resolve(s, st, a.correct, ctx);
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

    case 'ANSWER': {
      if (st.kind !== 'question' || st.step !== 'answering' || s.paused) return s;
      if (!st.order.includes(a.team) || st.answers.some((x) => x.team === a.team) || !st.options.includes(a.choice)) return s;
      if (remaining(st.timer, now) <= 0) return s;
      const answers = [...st.answers, { team: a.team, choice: a.choice, ms: elapsed(st.timer, now) }];
      return finishAnswering(s, st, now, answers, ctx);
    }
    case 'TIME_UP': {
      if (st.kind !== 'question' || st.step !== 'answering' || remaining(st.timer, now) > 0) return s;
      return finishAnswering(s, st, now, st.answers, ctx);
    }
    case 'CONTINUE': {
      if (st.kind !== 'question' || st.step !== 'result') return s;
      const q = ctx.questions.find((x) => x.id === st.questionId);
      return resolve(s, st, q ? answeredCorrectly(st, q.answer) : false, ctx);
    }
    case 'REVEAL':
      if (st.kind !== 'question') return s;
      return sound(setStage(s, { ...st, revealed: a.show }), a.show ? 'reveal' : 'click');
    case 'ADD_TIME': {
      if (st.kind !== 'question' || st.step !== 'answering') return s;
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
      if (st.kind !== 'question' || st.step !== 'answering') return s;
      let n = s;
      if (a.paid) {
        if (s.teams[st.team].energy < ENERGY_COST.replace) return toast(s, 'Not enough energy.', 'bad', st.team);
        n = updTeam(n, st.team, (t) => ({ energy: t.energy - ENERGY_COST.replace }));
        n = log(n, `${teamName(n, st.team)} spent ${ENERGY_COST.replace} energy to replace a question`, st.team);
      }
      return redraw(n, st, ctx, st.difficulty);
    }
    case 'CHANGE_DIFFICULTY': {
      if (st.kind !== 'question' || st.step !== 'answering') return s;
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
      if (st.kind === 'intro') {
        if (st.variant === 'final') return nextGolden(s, ctx);
        if (st.variant === 'tiebreak') return nextTie(s, ctx);
        if (st.team == null || st.territory == null || s.territories[st.territory].owner !== st.team) return setStage(s, { kind: 'select' });
        return startQuestion({ ...s, afterQueue: 'select' }, ctx, 'storm', 'moderate', { team: st.team, target: st.territory });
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
      // At the very start of a round (team 1, nothing in progress) go straight to the final round.
      if (n.currentTeam === 0 && st.kind === 'select' && !n.inExtraTurn) return startFinal(n, ctx);
      return sound(toast(n, 'Time is up! Finishing this round…', 'info'), 'timeup');
    }
    case 'START_FINAL':
      // Same as the clock running out: finish the current round first so every team has equal turns.
      if (s.phase !== 'playing' || s.endRequested) return s;
      return reduceInner(s, { type: 'MAIN_TIME_UP' }, ctx);
    case 'TRIGGER_STORM':
      if (s.phase !== 'playing' || st.kind !== 'select') return s;
      return startStorm(s, ctx);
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
  const secs = questionSeconds(drawn.s, drawn.q);
  const n = setStage(drawn.s, {
    ...st, questionId: drawn.q.id, difficulty: drawn.q.difficulty, revealed: false, timer: newTimer(secs, ctx.now, !s.paused),
    options: displayOptions(drawn.q, ctx), answers: [], step: 'answering',
  });
  return sound(toast(n, 'New question!', 'info', st.team), 'question');
}
