import { it, expect } from 'vitest';
import { createInitialState, reduce, validTargets, pickCandidates, type Action, DEFAULT_SETTINGS } from '../src/game/reducer';
import { BUILT_IN_QUESTIONS } from '../src/data/questions';
import { mulberry32 } from '../src/game/rng';


// Plays hundreds of complete random games and checks the rules never break or get stuck.
it('simulates 300 full random games without crashes or stuck states', () => {
  const problems: string[] = [];
  const stats = { results: 0, steps: 0, ties: 0, storms: 0, goldens: 0, attacks: 0, defends: 0, repeats: 0, maxSteps: 0 };
  for (let g = 0; g < 300; g++) {
    const rand = mulberry32(1000 + g);
    let now = 1_000_000;
    const ctx = () => ({ now, questions: BUILT_IN_QUESTIONS, rand });
    let s = createInitialState(DEFAULT_SETTINGS);
    const run = (a: Action) => { s = reduce(s, a, ctx()); };
    run({ type: 'GO_INSTRUCTIONS' });
    run({ type: 'START_GAME' });
    const seen = new Set<string>();
    let steps = 0;
    const endAt = 10 + Math.floor(rand() * 60); // turns before time runs out
    while (s.phase !== 'results' && steps < 3000) {
      steps++;
      now += 1000;
      const st = s.stage;
      const sid = s.stageId;
      const before = s;
      if (s.phase === 'playing' && s.regularTurns >= endAt && !s.endRequested) { run({ type: 'MAIN_TIME_UP' }); continue; }
      switch (st.kind) {
        case 'select': {
          const v = validTargets(s, s.currentTeam);
          const all = [...v.neutral, ...v.attack];
          if (!all.length || rand() < 0.03) { run({ type: 'SKIP_TURN', sid }); break; }
          if (rand() < 0.05 && s.teams[s.currentTeam].energy >= 4) { run({ type: 'BUY_SHIELD', sid }); break; }
          run({ type: 'SELECT_TERRITORY', id: all[Math.floor(rand() * all.length)], sid });
          break;
        }
        case 'question': {
          if (st.step === 'answering') {
            if (seen.has(st.questionId) && s.usedQuestions.length > 1) stats.repeats++;
            seen.add(st.questionId);
            if (st.mode === 'storm') stats.storms++;
            if (st.mode === 'golden') stats.goldens++;
            if (st.mode === 'attack') stats.attacks++;
            if (st.mode === 'defend') stats.defends++;
            if (rand() < 0.1) { now += 200_000; run({ type: 'TIME_UP', sid }); }
            else run({ type: 'ANSWER', team: st.team, choice: st.options[Math.floor(rand() * st.options.length)], sid });
          } else run({ type: 'CONTINUE', sid });
          break;
        }
        case 'pick': {
          const c = pickCandidates(s, st.reason, st.team, st.anchor);
          if (!c.length || rand() < 0.1) run({ type: 'SKIP_PICK', sid });
          else run({ type: 'PICK', id: c[Math.floor(rand() * c.length)], sid });
          break;
        }
        case 'reward': case 'intro': case 'result':
          if (st.kind === 'intro' && st.variant === 'tiebreak') stats.ties++;
          run({ type: 'DISMISS', sid }); break;
        case 'offerSecondChance':
          run({ type: 'SECOND_CHANCE', accept: rand() < 0.5, sid }); break;
      }
      if (s === before) { problems.push(`game ${g}: stuck at ${st.kind} ${'mode' in st ? st.mode : ''} phase ${s.phase}`); break; }
      // invariants
      const caps = s.territories.filter((t) => t.capital);
      if (caps.length !== 4 || caps.some((t) => t.owner == null)) problems.push(`game ${g}: capital lost`);
      for (let t = 0; t < 4; t++) if (!s.territories.some((x) => x.owner === t)) problems.push(`game ${g}: team ${t} eliminated`);
      if (s.teams.some((t) => t.energy < 0 || t.forceFields < 0 || t.correct > t.attempted)) problems.push(`game ${g}: bad team stats ${JSON.stringify(s.teams)}`);
    }
    if (s.phase !== 'results') problems.push(`game ${g}: did not finish (${steps} steps, phase ${s.phase}, stage ${s.stage.kind})`);
    else { stats.results++; if (new Set(s.turnsByTeam).size !== 1) problems.push(`game ${g}: unequal turns ${s.turnsByTeam}`); if (s.winner !== s.ranking[0]) problems.push(`game ${g}: winner/ranking mismatch`); }
    stats.steps += steps; stats.maxSteps = Math.max(stats.maxSteps, steps);
    if (problems.length > 10) break;
  }
  expect(problems).toEqual([]);
  expect(stats.results).toBe(300);
  expect(stats.repeats).toBe(0);
});
