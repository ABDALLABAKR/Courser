import { describe, it, expect } from 'vitest';
import { createInitialState, reduce, validTargets, ownedBy, type Action, DEFAULT_SETTINGS, standings } from '../src/game/reducer';
import { BUILT_IN_QUESTIONS } from '../src/data/questions';
import { WORLD, TERRITORY_COUNT } from '../src/game/mapgen';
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
const answerOf = (s: GameState) => {
  if (s.stage.kind !== 'question') throw new Error(`not a question: ${s.stage.kind}`);
  const id = s.stage.questionId;
  return BUILT_IN_QUESTIONS.find((q) => q.id === id)!.answer;
};
const wrongOf = (s: GameState) => {
  if (s.stage.kind !== 'question') throw new Error('not a question');
  return s.stage.options.find((o) => o !== answerOf(s))!;
};
/** The team on the current question taps an answer, then Continue is pressed. */
const answer = (s: GameState, right: boolean) => {
  if (s.stage.kind !== 'question') throw new Error(`not a question: ${s.stage.kind}`);
  const team = s.stage.team;
  s = run(s, (x) => ({ type: 'ANSWER', team, choice: right ? answerOf(x) : wrongOf(x), sid: x.stageId }));
  return run(s, (x) => ({ type: 'CONTINUE', sid: x.stageId }));
};

describe('question bank', () => {
  it('has 100+ questions over all categories and difficulties with unique ids and options', () => {
    expect(BUILT_IN_QUESTIONS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(BUILT_IN_QUESTIONS.map((q) => q.id)).size).toBe(BUILT_IN_QUESTIONS.length);
    for (const q of BUILT_IN_QUESTIONS) {
      expect(q.options!.length).toBeGreaterThanOrEqual(2);
      expect(q.options).toContain(q.answer);
      expect(new Set(q.options).size).toBe(q.options!.length);
    }
  });
});

describe('map', () => {
  it('has 60 territories with all three difficulty tiers, easier near home', () => {
    expect(WORLD.territories).toHaveLength(TERRITORY_COUNT);
    expect(TERRITORY_COUNT).toBe(60);
    const tiers = new Set(WORLD.territories.map((t) => t.difficulty));
    expect(tiers).toEqual(new Set(['easy', 'moderate', 'hard']));
    for (const c of WORLD.corners) {
      for (const n of WORLD.territories[c.capital].neighbors) expect(WORLD.territories[n].difficulty).not.toBe('hard');
    }
  });
});

describe('game flow', () => {
  it('starts with 2 territories per team and the rest neutral', () => {
    const s = started();
    for (let t = 0; t < 4; t++) expect(ownedBy(s, t)).toBe(2);
    expect(s.territories.filter((t) => t.owner == null)).toHaveLength(TERRITORY_COUNT - 8);
  });

  it('picks the difficulty automatically from the territory and claims on a right answer', () => {
    let s = started();
    const target = validTargets(s, 0).neutral.find((id) => !s.territories[id].special)!;
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'question', mode: 'claim', difficulty: WORLD.territories[target].difficulty });
    s = answer(s, true);
    expect(s.territories[target].owner).toBe(0);
    expect(s.teams[0].correct).toBe(1);
  });

  it('leaves the territory neutral on a wrong answer and on time-out', () => {
    let s = started();
    const target = validTargets(s, 0).neutral[0];
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
    s = answer(s, false);
    expect(s.territories[target].owner).toBeNull();
    expect(s.currentTeam).toBe(1);
    const t2 = validTargets(s, 1).neutral[0];
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: t2, sid: x.stageId }));
    expect(run(s, (x) => ({ type: 'TIME_UP', sid: x.stageId }))).toBe(s); // time still left
    now += 120_000;
    s = run(s, (x) => ({ type: 'TIME_UP', sid: x.stageId }));
    s = run(s, (x) => ({ type: 'CONTINUE', sid: x.stageId }));
    expect(s.territories[t2].owner).toBeNull();
    expect(s.currentTeam).toBe(2);
  });

  it('ignores duplicate clicks', () => {
    let s = started();
    const target = validTargets(s, 0).neutral[0];
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
    const sid = s.stageId;
    s = run(s, (x) => ({ type: 'ANSWER', team: 0, choice: answerOf(x), sid }));
    expect(run(s, (x) => ({ type: 'ANSWER', team: 0, choice: answerOf(x), sid }))).toBe(s);
  });

  it('protects capitals and rejects non-bordering territories', () => {
    let s = started();
    const far = WORLD.corners[3].capital;
    const before = s.stageId;
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: far, sid: x.stageId }));
    expect(s.stage.kind).toBe('select');
    expect(s.stageId).toBe(before);
    const cap = WORLD.corners[1].capital;
    const nb = WORLD.territories[cap].neighbors.find((n) => s.territories[n].owner == null)!;
    s = run(s, { type: 'SET_OWNER', id: nb, owner: 0 });
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: cap, sid: x.stageId }));
    expect(s.stage.kind).toBe('select');
    expect(s.toast?.text).toMatch(/capital/);
  });
});

describe('attacks (turn-based, no speed)', () => {
  function attackSetup() {
    let s = started();
    const victim = WORLD.corners[1].second;
    const nb = WORLD.territories[victim].neighbors.find((n) => s.territories[n].owner == null)!;
    s = run(s, { type: 'SET_OWNER', id: nb, owner: 0 });
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: victim, sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'question', mode: 'attack', team: 0, defender: 1 });
    return { s, victim };
  }

  it('fails immediately when the attacker is wrong', () => {
    let { s, victim } = attackSetup();
    s = answer(s, false);
    expect(s.territories[victim].owner).toBe(1);
    expect(s.stage.kind).toBe('select');
    expect(s.currentTeam).toBe(1);
  });

  it('gives the defender a question; a right defence keeps the territory', () => {
    let { s, victim } = attackSetup();
    s = answer(s, true);
    expect(s.stage).toMatchObject({ kind: 'question', mode: 'defend', team: 1, defender: 0 });
    s = answer(s, true);
    expect(s.territories[victim].owner).toBe(1);
    expect(s.teams[0].correct).toBe(1);
    expect(s.teams[1].correct).toBe(1);
  });

  it('captures the territory when the defender misses', () => {
    let { s, victim } = attackSetup();
    s = answer(s, true);
    s = answer(s, false);
    expect(s.territories[victim].owner).toBe(0);
  });
});

describe('misconception storm', () => {
  it('hits the leading team every 8 turns; a wrong answer turns the territory neutral', () => {
    let s = started();
    // make Green the clear leader
    const extra = validTargets(s, 2).neutral.slice(0, 2);
    for (const id of extra) s = run(s, { type: 'SET_OWNER', id, owner: 2 });
    expect(standings(s)[0]).toBe(2);
    for (let i = 0; i < 8; i++) s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'intro', variant: 'storm', team: 2 });
    if (s.stage.kind !== 'intro') throw new Error();
    const hit = s.stage.territory!;
    expect(s.territories[hit].owner).toBe(2);
    expect(s.territories[hit].capital).toBe(false);
    s = run(s, (x) => ({ type: 'DISMISS', sid: x.stageId }));
    expect(s.stage).toMatchObject({ kind: 'question', mode: 'storm', team: 2, target: hit });
    s = answer(s, false);
    expect(s.territories[hit].owner).toBeNull();
    expect(s.stage.kind).toBe('select');
    expect(s.currentTeam).toBe(0);
  });

  it('a right answer keeps the territory and gives energy', () => {
    let s = started();
    s = run(s, { type: 'TRIGGER_STORM' });
    if (s.stage.kind !== 'intro') throw new Error();
    const { team, territory } = s.stage;
    s = run(s, (x) => ({ type: 'DISMISS', sid: x.stageId }));
    s = answer(s, true);
    expect(s.territories[territory!].owner).toBe(team);
    expect(s.teams[team!].energy).toBe(2);
  });
});

describe('ending', () => {
  it('finishes the round, then each team (trailing first) gets a Golden Question', () => {
    let s = started();
    s = run(s, { type: 'SET_OWNER', id: validTargets(s, 3).neutral[0], owner: 3 }); // yellow leads
    s = run(s, { type: 'SET_OWNER', id: validTargets(s, 3).neutral[0], owner: 3 });
    s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId }));
    s = run(s, { type: 'MAIN_TIME_UP' });
    expect(s.phase).toBe('playing');
    for (let i = 0; i < 3; i++) s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId }));
    expect(s.phase).toBe('final');
    expect(new Set(s.turnsByTeam).size).toBe(1);
    expect(s.stage).toMatchObject({ kind: 'intro', variant: 'final' });
    expect(s.goldenQueue[3]).toBe(3); // the leader answers last
    s = run(s, (x) => ({ type: 'DISMISS', sid: x.stageId }));
    const order: number[] = [];
    for (let i = 0; i < 4; i++) {
      if (s.stage.kind !== 'question') throw new Error(`expected question, got ${s.stage.kind}`);
      expect(s.stage.mode).toBe('golden');
      order.push(s.stage.team);
      const right = s.stage.team === 0; // only Red gets theirs right
      s = answer(s, right);
      if (right) {
        expect(s.stage).toMatchObject({ kind: 'pick', reason: 'golden', team: 0 });
        const pick = s.territories.findIndex((t) => t.owner == null && !t.special);
        s = run(s, (x) => ({ type: 'PICK', id: pick, sid: x.stageId }));
      }
    }
    expect(order[3]).toBe(3);
    expect(s.phase).toBe('results');
    expect(s.winner).toBe(3);
  });

  it('breaks a full tie with sudden-death questions answered in turn', () => {
    let s = started();
    s = run(s, { type: 'END_GAME' });
    expect(s.stage).toMatchObject({ kind: 'intro', variant: 'tiebreak' });
    s = run(s, (x) => ({ type: 'DISMISS', sid: x.stageId }));
    // round 1: only Blue (team 1) and Yellow (team 3) are right
    for (let i = 0; i < 4; i++) {
      if (s.stage.kind !== 'question') throw new Error();
      expect(s.stage.mode).toBe('tiebreak');
      s = answer(s, s.stage.team === 1 || s.stage.team === 3);
    }
    expect(s.tie?.alive).toEqual([1, 3]);
    // round 2: Blue right, Yellow wrong → Blue wins
    for (let i = 0; i < 2; i++) {
      if (s.stage.kind !== 'question') throw new Error();
      s = answer(s, s.stage.team === 1);
    }
    expect(s.phase).toBe('results');
    expect(s.winner).toBe(1);
    expect(s.ranking[0]).toBe(1);
  });
});

describe('questions', () => {
  it('never repeats a question within a competition', () => {
    let s = started();
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const target = validTargets(s, s.currentTeam).neutral[0];
      if (target == null) break;
      s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
      if (s.stage.kind !== 'question') break;
      expect(seen.has(s.stage.questionId)).toBe(false);
      seen.add(s.stage.questionId);
      s = answer(s, false);
      if (s.stage.kind === 'offerSecondChance') s = run(s, (x) => ({ type: 'SECOND_CHANCE', accept: false, sid: x.stageId }));
      if (s.stage.kind === 'intro') s = run(s, (x) => ({ type: 'SKIP_TURN', sid: x.stageId }));
    }
    expect(seen.size).toBeGreaterThan(30);
  });

  it('pauses and resumes the question timer', () => {
    let s = started();
    const target = validTargets(s, 0).neutral[0];
    s = run(s, (x) => ({ type: 'SELECT_TERRITORY', id: target, sid: x.stageId }));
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
