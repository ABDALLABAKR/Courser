import { describe, it, expect } from 'vitest';
import { createInitialState, reduce, validTargets, ownedBy, type Action, DEFAULT_SETTINGS } from '../src/game/reducer';
import { BUILT_IN_QUESTIONS } from '../src/data/questions';
import { WORLD } from '../src/game/mapgen';
import type { GameState } from '../src/types';

let now = 1_000_000;
const ctx = () => ({ now, questions: BUILT_IN_QUESTIONS });
const run = (s: GameState, a: Action | ((s: GameState) => Action)) => reduce(s, typeof a === 'function' ? a(s) : a, ctx());

function started(): GameState {
  let s = createInitialState(DEFAULT_SETTINGS);
  s = run(s, { type: 'GO_INSTRUCTIONS' });
  s = run(s, { type: 'START_GAME' });
  return s;
}

describe('question bank', () => {
  it('has 100+ questions over all categories and difficulties with unique ids', () => {
    expect(BUILT_IN_QUESTIONS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(BUILT_IN_QUESTIONS.map((q) => q.id)).size).toBe(BUILT_IN_QUESTIONS.length);
    for (const q of BUILT_IN_QUESTIONS) {
      if (q.type === 'mc' || q.type === 'tf') expect(q.options).toContain(q.answer);
    }
  });
});

describe('game flow', () => {
  it('starts with 2 territories per team and 32 neutral', () => {
    const s = started();
    for (let t = 0; t < 4; t++) expect(ownedBy(s, t)).toBe(2);
    expect(s.territories.filter((t) => t.owner == null)).toHaveLength(32);
    expect(s.phase).toBe('playing');
  });

  it('claims a neutral territory on a correct answer and passes the turn', () => {
    let s = started();
    const target = validTargets(s, 0).neutral.find((id) => !s.territories[id].special)!;
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
    expect(s.stage.kind).toBe('difficulty');
    s = run(s, (x) => ({ type: 'CHOOSE_DIFFICULTY', difficulty: 'moderate', sid: x.stageId }));
    expect(s.stage.kind).toBe('question');
    const sid = s.stageId;
    s = run(s, { type: 'MARK', correct: true, sid });
    expect(s.territories[target].owner).toBe(0);
    expect(s.teams[0].energy).toBe(1);
    expect(s.teams[0].correct).toBe(1);
    expect(s.currentTeam).toBe(1);
    // duplicate click with the stale stage id is ignored
    const again = run(s, { type: 'MARK', correct: true, sid });
    expect(again).toBe(s);
  });

  it('leaves territory neutral on a wrong answer', () => {
    let s = started();
    const target = validTargets(s, 0).neutral[0];
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
    s = run(s, (x) => ({ type: 'CHOOSE_DIFFICULTY', difficulty: 'easy', sid: x.stageId }));
    s = run(s, (x) => ({ type: 'MARK', correct: false, sid: x.stageId }));
    expect(s.territories[target].owner).toBeNull();
    expect(s.currentTeam).toBe(1);
    expect(s.teams[0].attempted).toBe(1);
  });

  it('protects capitals and rejects non-bordering territories', () => {
    let s = started();
    const far = WORLD.corners[3].capital;
    const before = s.stageId;
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: far, sid: x.stageId }));
    expect(s.stage.kind).toBe('select');
    expect(s.stageId).toBe(before);
    // make Blue's capital border Red's land and try to attack it
    const cap = WORLD.corners[1].capital;
    const nb = WORLD.territories[cap].neighbors.find((n) => s.territories[n].owner == null)!;
    s = run(s, { type: 'SET_OWNER', id: nb, owner: 0 });
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: cap, sid: x.stageId }));
    expect(s.stage.kind).toBe('select');
    expect(s.toast?.text).toMatch(/capital/);
  });

  it('runs a challenge where the challenger wins', () => {
    let s = started();
    const victim = WORLD.corners[1].second;
    const nb = WORLD.territories[victim].neighbors.find((n) => s.territories[n].owner == null)!;
    s = run(s, { type: 'SET_OWNER', id: nb, owner: 0 });
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: victim, sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'difficulty', challenge: true });
    s = run(s, (x) => ({ type: 'CHOOSE_DIFFICULTY', difficulty: 'hard', sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'question', mode: 'challenge', defender: 1 });
    s = run(s, (x) => ({ type: 'CHALLENGE_RESULT', winner: 'challenger', sid: x.stageId }));
    expect(s.territories[victim].owner).toBe(0);
    expect(s.teams[0].hardCorrect).toBe(1);
  });

  it('triggers a Physics Showdown after 8 turns and gives the winner a free pick', () => {
    let s = started();
    for (let i = 0; i < 8; i++) s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'showdownIntro', final: false });
    s = run(s, (x) => ({ type: 'DISMISS', sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'question', mode: 'showdown' });
    s = run(s, (x) => ({ type: 'GROUP_RESULT', team: 2, sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'pick', reason: 'showdown', team: 2 });
    const neutral = s.territories.findIndex((t) => t.owner == null && !t.special);
    s = run(s, (x) => ({ type: 'PICK', id: neutral, sid: x.stageId }));
    expect(s.territories[neutral].owner).toBe(2);
    expect(s.stage.kind).toBe('select');
    expect(s.currentTeam).toBe(0);
  });

  it('finishes the round when main time is up, then runs the final and declares a winner', () => {
    let s = started();
    s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId })); // team 1 now
    s = run(s, { type: 'MAIN_TIME_UP' });
    expect(s.phase).toBe('playing');
    s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId }));
    s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId }));
    s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId }));
    expect(s.phase).toBe('final');
    expect(new Set(s.turnsByTeam).size).toBe(1);
    s = run(s, (x) => ({ type: 'DISMISS', sid: x.stageId }));
    s = run(s, (x) => ({ type: 'GROUP_RESULT', team: 3, sid: x.stageId }));
    const neutral = s.territories.findIndex((t) => t.owner == null && !t.special);
    s = run(s, (x) => ({ type: 'PICK', id: neutral, sid: x.stageId }));
    s = run(s, { type: 'FINAL_TIME_UP' });
    s = run(s, (x) => ({ type: 'GROUP_RESULT', team: null, sid: x.stageId }));
    expect(s.phase).toBe('results');
    expect(s.winner).toBe(3);
  });

  it('uses a tie-breaker when teams are fully tied', () => {
    let s = started();
    s = run(s, { type: 'END_GAME' });
    expect(s.phase).toBe('final');
    expect(s.stage).toMatchObject({ kind: 'question', mode: 'tiebreak' });
    s = run(s, (x) => ({ type: 'GROUP_RESULT', team: 1, sid: x.stageId }));
    expect(s.phase).toBe('results');
    expect(s.winner).toBe(1);
    expect(s.ranking[0]).toBe(1);
  });

  it('never repeats a question within a competition', () => {
    let s = started();
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const target = validTargets(s, s.currentTeam).neutral[0];
      if (target == null) break;
      s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
      s = run(s, (x) => ({ type: 'CHOOSE_DIFFICULTY', difficulty: 'easy', sid: x.stageId }));
      if (s.stage.kind !== 'question') break;
      expect(seen.has(s.stage.questionId)).toBe(false);
      seen.add(s.stage.questionId);
      s = run(s, (x) => ({ type: 'MARK', correct: false, sid: x.stageId }));
      if (s.stage.kind !== 'select') s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId }));
    }
    expect(seen.size).toBeGreaterThan(30);
  });

  it('pauses and resumes the question timer', () => {
    let s = started();
    const target = validTargets(s, 0).neutral[0];
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
    s = run(s, (x) => ({ type: 'CHOOSE_DIFFICULTY', difficulty: 'easy', sid: x.stageId }));
    now += 5000;
    s = run(s, { type: 'PAUSE' });
    if (s.stage.kind !== 'question') throw new Error();
    expect(s.stage.timer.accumulatedMs).toBe(5000);
    expect(s.stage.timer.startedAt).toBeNull();
    now += 60000;
    s = run(s, { type: 'RESUME' });
    if (s.stage.kind !== 'question') throw new Error();
    expect(s.stage.timer.startedAt).toBe(now);
  });
});

describe('automatic marking', () => {
  const answerOf = (s: GameState) => {
    if (s.stage.kind !== 'question') throw new Error('not a question');
    return BUILT_IN_QUESTIONS.find((q) => q.id === (s.stage as { questionId: string }).questionId)!.answer;
  };
  const wrongOf = (s: GameState) => {
    if (s.stage.kind !== 'question') throw new Error('not a question');
    return s.stage.options.find((o) => o !== answerOf(s))!;
  };

  it('every built-in question has its answer among 2+ unique options', () => {
    for (const q of BUILT_IN_QUESTIONS) {
      expect(q.options!.length).toBeGreaterThanOrEqual(2);
      expect(q.options).toContain(q.answer);
      expect(new Set(q.options).size).toBe(q.options!.length);
    }
  });

  it('claims the territory when the team taps the right option', () => {
    let s = started();
    const target = validTargets(s, 0).neutral.find((id) => !s.territories[id].special)!;
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
    s = run(s, (x) => ({ type: 'CHOOSE_DIFFICULTY', difficulty: 'easy', sid: x.stageId }));
    s = run(s, (x) => ({ type: 'ANSWER', team: 0, choice: answerOf(x), sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'question', step: 'result' });
    expect(s.territories[target].owner).toBeNull(); // shown first, applied on Continue
    s = run(s, (x) => ({ type: 'CONTINUE', sid: x.stageId }));
    expect(s.territories[target].owner).toBe(0);
    expect(s.teams[0].correct).toBe(1);
    expect(s.currentTeam).toBe(1);
  });

  it('leaves it neutral on a wrong tap, and on time-out', () => {
    let s = started();
    const target = validTargets(s, 0).neutral[0];
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
    s = run(s, (x) => ({ type: 'CHOOSE_DIFFICULTY', difficulty: 'easy', sid: x.stageId }));
    s = run(s, (x) => ({ type: 'ANSWER', team: 0, choice: wrongOf(x), sid: x.stageId }));
    s = run(s, (x) => ({ type: 'CONTINUE', sid: x.stageId }));
    expect(s.territories[target].owner).toBeNull();
    expect(s.teams[0].attempted).toBe(1);
    // Blue times out
    const t2 = validTargets(s, 1).neutral[0];
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: t2, sid: x.stageId }));
    s = run(s, (x) => ({ type: 'CHOOSE_DIFFICULTY', difficulty: 'easy', sid: x.stageId }));
    const early = run(s, (x) => ({ type: 'TIME_UP', sid: x.stageId }));
    expect(early).toBe(s); // ignored while time remains
    now += 60_000;
    s = run(s, (x) => ({ type: 'TIME_UP', sid: x.stageId }));
    expect(s.stage).toMatchObject({ step: 'result' });
    s = run(s, (x) => ({ type: 'CONTINUE', sid: x.stageId }));
    expect(s.territories[t2].owner).toBeNull();
    expect(s.currentTeam).toBe(2);
  });

  it('gives a showdown to the fastest correct team', () => {
    let s = started();
    s = run(s, { type: 'TRIGGER_SHOWDOWN' });
    s = run(s, (x) => ({ type: 'DISMISS', sid: x.stageId }));
    s = run(s, (x) => ({ type: 'ANSWER', team: 2, choice: wrongOf(x), sid: x.stageId }));
    now += 2000;
    s = run(s, (x) => ({ type: 'ANSWER', team: 3, choice: answerOf(x), sid: x.stageId }));
    now += 2000;
    s = run(s, (x) => ({ type: 'ANSWER', team: 1, choice: answerOf(x), sid: x.stageId }));
    // duplicate answer from the same team is ignored
    expect(run(s, (x) => ({ type: 'ANSWER', team: 1, choice: answerOf(x), sid: x.stageId }))).toBe(s);
    expect(s.stage).toMatchObject({ step: 'answering' });
    s = run(s, (x) => ({ type: 'ANSWER', team: 0, choice: wrongOf(x), sid: x.stageId }));
    expect(s.stage).toMatchObject({ step: 'result' });
    s = run(s, (x) => ({ type: 'CONTINUE', sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'pick', reason: 'showdown', team: 3 });
    expect(s.teams[1].correct).toBe(1); // still credited for a correct answer
    expect(s.teams[2].correct).toBe(0);
  });

  it('lets the defender keep a challenged territory when only they are right', () => {
    let s = started();
    const victim = WORLD.corners[1].second;
    const nb = WORLD.territories[victim].neighbors.find((n) => s.territories[n].owner == null)!;
    s = run(s, { type: 'SET_OWNER', id: nb, owner: 0 });
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: victim, sid: x.stageId }));
    s = run(s, (x) => ({ type: 'CHOOSE_DIFFICULTY', difficulty: 'moderate', sid: x.stageId }));
    s = run(s, (x) => ({ type: 'ANSWER', team: 0, choice: wrongOf(x), sid: x.stageId }));
    s = run(s, (x) => ({ type: 'ANSWER', team: 1, choice: answerOf(x), sid: x.stageId }));
    s = run(s, (x) => ({ type: 'CONTINUE', sid: x.stageId }));
    expect(s.territories[victim].owner).toBe(1);
    expect(s.teams[1].correct).toBe(1);
  });
});
