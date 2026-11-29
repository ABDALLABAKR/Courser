import { useState } from 'react';
import type { Difficulty, GameState } from '../types';
import { CATEGORY_NAME, DIFFICULTY_INFO, TEAM_COLORS } from '../data/categories';
import { dispatch, undo, useCanUndo } from '../game/store';
import { getQuestion } from '../game/library';
import { copyText, exportResults, resultsCSV } from '../game/io';
import { WORLD } from '../game/mapgen';
import { RichText } from './RichText';
import { askConfirm } from './ConfirmHost';
import { fmt, remaining } from '../game/timer';
import { useNow } from '../hooks/useNow';

export const SHORTCUTS: [string, string][] = [
  ['Space', 'Pause / resume'],
  ['C / X', 'Mark correct / incorrect'],
  ['1 – 4', 'Pick winner (challenge: 1 challenger, 2 defender)'],
  ['0', 'No winner'],
  ['R', 'Reveal / hide answer'],
  ['N', 'Replace question (free)'],
  ['+', 'Add 15 seconds (free)'],
  ['Enter', 'Continue / reveal showdown'],
  ['Esc', 'Cancel selection / close panels'],
  ['Ctrl+Z or U', 'Undo last action'],
  ['M', 'Mute / unmute'],
  ['F', 'Full-screen presentation'],
  ['T', 'Toggle teacher panel'],
  ['E', 'Question editor'],
  ['?', 'Shortcut help'],
];

const B = ({ children, onClick, tone = 'default', disabled, title }: { children: React.ReactNode; onClick: () => void; tone?: 'default' | 'good' | 'bad' | 'warn' | 'primary'; disabled?: boolean; title?: string }) => {
  const cls = {
    default: 'bg-white/8 border-white/15 text-slate-100',
    good: 'bg-emerald-500/90 border-emerald-300/40 text-white',
    bad: 'bg-rose-500/90 border-rose-300/40 text-white',
    warn: 'bg-amber-500/20 border-amber-300/50 text-amber-100',
    primary: 'bg-sky-500/90 border-sky-300/40 text-white',
  }[tone];
  return (
    <button title={title} disabled={disabled} onClick={onClick} className={`btn rounded-lg border px-3 py-2 text-[14px] ${cls}`}>
      {children}
    </button>
  );
};

const Section = ({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) => (
  <section className="border-b border-white/10 px-5 py-4">
    <div className="mb-3 flex items-center justify-between">
      <h3 className="font-display text-[15px] font-bold tracking-[0.22em] text-slate-400">{title}</h3>
      {right}
    </div>
    {children}
  </section>
);

export function TeacherControls({ s, consoleMode, onEditor, onClose, onFullscreen }: {
  s: GameState; consoleMode?: boolean; onEditor: () => void; onClose?: () => void; onFullscreen?: () => void;
}) {
  const canUndo = useCanUndo();
  const now = useNow(500);
  const [peek, setPeek] = useState(false);
  const [editTerr, setEditTerr] = useState<number>(0);
  const [showLog, setShowLog] = useState(false);
  const st = s.stage;
  const q = st.kind === 'question' ? getQuestion(st.questionId) : undefined;
  const sid = s.stageId;
  const live = s.phase === 'playing' || s.phase === 'final';
  const showAnswer = consoleMode || peek;

  const status = (() => {
    if (s.phase === 'setup') return 'Setting up teams & categories';
    if (s.phase === 'instructions') return `Instructions · ${fmt(remaining(s.setupClock, now))} left`;
    if (s.phase === 'results') return `Finished — ${s.winner != null ? s.teams[s.winner].name : ''} wins`;
    const clock = s.phase === 'final' ? s.finalClock : s.mainClock;
    return `${s.phase === 'final' ? 'Final showdown' : `${s.teams[s.currentTeam].name}'s turn`} · ${fmt(remaining(clock, now))} left${s.paused ? ' · PAUSED' : ''}`;
  })();

  return (
    <div className="flex h-full flex-col text-slate-100">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <div className="font-display text-[22px] font-bold tracking-[0.14em] text-white">TEACHER CONTROL PANEL</div>
          <div className="text-[13px] text-slate-400">{status}</div>
        </div>
        {onClose && <button onClick={onClose} className="btn h-9 w-9 rounded-lg bg-white/10 text-[18px]" aria-label="Close teacher panel">✕</button>}
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto">
        <Section title="GAME">
          <div className="flex flex-wrap gap-2">
            {s.phase === 'setup' && <B tone="primary" onClick={() => dispatch({ type: 'GO_INSTRUCTIONS' })}>Continue to instructions</B>}
            {s.phase === 'instructions' && <B tone="good" onClick={() => dispatch({ type: 'START_GAME' })}>▶ Start game</B>}
            {live && (s.paused
              ? <B tone="good" onClick={() => dispatch({ type: 'RESUME' })}>▶ Resume</B>
              : <B tone="warn" onClick={() => dispatch({ type: 'PAUSE' })}>❚❚ Pause</B>)}
            <B disabled={!canUndo} onClick={undo} title="Ctrl+Z">↶ Undo last action</B>
            {s.phase === 'playing' && <B onClick={() => dispatch({ type: 'SKIP_TURN', sid })}>⏭ Skip / end turn</B>}
            {s.phase === 'playing' && st.kind === 'select' && <B onClick={() => dispatch({ type: 'TRIGGER_SHOWDOWN' })}>✦ Showdown now</B>}
            {s.phase === 'playing' && <B onClick={() => void askConfirm('Start the FINAL showdown now?', { ok: 'Start final' }).then((ok) => ok && dispatch({ type: 'START_FINAL' }))}>⚡ Start final showdown</B>}
            {live && <B tone="bad" onClick={() => void askConfirm('End the competition now and show results?', { ok: 'End competition', danger: true }).then((ok) => ok && dispatch({ type: 'END_GAME' }))}>■ End competition</B>}
            <B onClick={() => dispatch({ type: 'TOGGLE_SOUND' })}>{s.settings.sound ? '🔊 Sound on' : '🔇 Sound off'}</B>
            {onFullscreen && <B onClick={onFullscreen}>⛶ Full screen</B>}
            {!consoleMode && <B onClick={() => window.open(`${location.pathname}#teacher`, 'pc-teacher', 'width=560,height=900')}>⧉ Open teacher console window</B>}
            <B tone="bad" onClick={() => void askConfirm('Reset the whole game? All progress will be lost.', { ok: 'Reset', danger: true }).then((ok) => ok && dispatch({ type: 'RESET' }))}>⟲ Reset game</B>
          </div>
        </Section>

        {st.kind === 'question' && (
          <Section title="CURRENT QUESTION" right={<span className="text-[12px]" style={{ color: DIFFICULTY_INFO[st.difficulty].color }}>{DIFFICULTY_INFO[st.difficulty].label} · {q ? CATEGORY_NAME[q.category] : ''}</span>}>
            {q && <div className="text-[15px] leading-snug text-slate-200"><RichText text={q.text} /></div>}
            <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3">
              {showAnswer && q ? (
                <>
                  <div className="text-[12px] font-bold tracking-widest text-emerald-300">ANSWER</div>
                  <div className="text-[16px] font-semibold"><RichText text={q.answer} /></div>
                  {q.explanation && <div className="mt-1 text-[13px] text-emerald-50/80"><RichText text={q.explanation} /></div>}
                </>
              ) : (
                <button
                  className="btn w-full py-1 text-[14px] text-emerald-200"
                  onPointerDown={() => setPeek(true)} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)}
                >
                  👁 Hold to peek at the answer (only you)
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {st.mode === 'claim' && <>
                <B tone="good" onClick={() => dispatch({ type: 'MARK', correct: true, sid })}>✓ Correct</B>
                <B tone="bad" onClick={() => dispatch({ type: 'MARK', correct: false, sid })}>✗ Incorrect</B>
              </>}
              {st.mode === 'challenge' && <>
                <B tone="good" onClick={() => dispatch({ type: 'CHALLENGE_RESULT', winner: 'challenger', sid })}>⚔ {s.teams[st.team].name} wins</B>
                <B tone="primary" onClick={() => dispatch({ type: 'CHALLENGE_RESULT', winner: 'defender', sid })}>🛡 {s.teams[st.defender!].name} defends</B>
                <B onClick={() => dispatch({ type: 'CHALLENGE_RESULT', winner: 'none', sid })}>Neither</B>
              </>}
              {(st.mode === 'showdown' || st.mode === 'final' || st.mode === 'tiebreak') && <>
                {(st.mode === 'tiebreak' ? st.contenders ?? [] : [0, 1, 2, 3]).map((i) => (
                  <button key={i} onClick={() => dispatch({ type: 'GROUP_RESULT', team: i, sid })} className="btn rounded-lg px-3 py-2 text-[14px] font-semibold text-white" style={{ background: TEAM_COLORS[i].main }}>{s.teams[i].name}</button>
                ))}
                <B onClick={() => dispatch({ type: 'GROUP_RESULT', team: null, sid })}>No winner</B>
              </>}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <B onClick={() => dispatch({ type: 'REVEAL', show: !st.revealed })}>{st.revealed ? 'Hide answer on screen' : 'Reveal answer on screen'}</B>
              <B onClick={() => dispatch({ type: 'REPLACE_QUESTION', paid: false, sid })}>↻ Replace question</B>
              <B onClick={() => dispatch({ type: 'ADD_TIME', paid: false, sid })}>+15 s</B>
            </div>
            {st.mode !== 'tiebreak' && (
              <div className="mt-2 flex items-center gap-2 text-[13px] text-slate-400">
                Change difficulty:
                {(['easy', 'moderate', 'hard'] as Difficulty[]).map((d) => (
                  <button key={d} disabled={d === st.difficulty} onClick={() => dispatch({ type: 'CHANGE_DIFFICULTY', difficulty: d, sid })}
                    className="btn rounded-md border px-2 py-1 text-[13px]" style={{ borderColor: DIFFICULTY_INFO[d].color, color: DIFFICULTY_INFO[d].color }}>
                    {DIFFICULTY_INFO[d].label}
                  </button>
                ))}
              </div>
            )}
          </Section>
        )}

        {(st.kind === 'reward' || st.kind === 'showdownIntro' || st.kind === 'pick' || st.kind === 'difficulty' || st.kind === 'offerSecondChance') && live && (
          <Section title="CURRENT STEP">
            <div className="flex flex-wrap gap-2">
              {(st.kind === 'reward' || st.kind === 'showdownIntro') && <B tone="primary" onClick={() => dispatch({ type: 'DISMISS', sid })}>Continue ▶</B>}
              {st.kind === 'pick' && <B onClick={() => dispatch({ type: 'SKIP_PICK', sid })}>Skip this pick</B>}
              {st.kind === 'difficulty' && (['easy', 'moderate', 'hard'] as Difficulty[]).map((d) => (
                <B key={d} onClick={() => dispatch({ type: 'CHOOSE_DIFFICULTY', difficulty: d, sid })}>{DIFFICULTY_INFO[d].label}</B>
              ))}
              {st.kind === 'difficulty' && <B onClick={() => dispatch({ type: 'CANCEL', sid })}>Cancel</B>}
              {st.kind === 'offerSecondChance' && <>
                <B tone="primary" onClick={() => dispatch({ type: 'SECOND_CHANCE', accept: true, sid })}>Use second chance</B>
                <B onClick={() => dispatch({ type: 'SECOND_CHANCE', accept: false, sid })}>Decline</B>
              </>}
            </div>
          </Section>
        )}

        <Section title="TEAMS">
          <div className="flex flex-col gap-3">
            {s.teams.map((t) => (
              <div key={t.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3" style={{ borderLeft: `4px solid ${TEAM_COLORS[t.id].main}` }}>
                <input
                  value={t.name}
                  maxLength={22}
                  onChange={(e) => dispatch({ type: 'SET_TEAM_NAME', team: t.id, name: e.target.value })}
                  className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-1 text-[15px] font-semibold outline-none focus:border-sky-400"
                />
                <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
                  <Adj label={`⚡ Energy ${t.energy}`} onMinus={() => dispatch({ type: 'ADJUST_ENERGY', team: t.id, delta: -1 })} onPlus={() => dispatch({ type: 'ADJUST_ENERGY', team: t.id, delta: 1 })} />
                  <Adj label={`⬡ Force field ${t.forceFields}`} onMinus={() => dispatch({ type: 'ADJUST_POWERUP', team: t.id, key: 'forceFields', delta: -1 })} onPlus={() => dispatch({ type: 'ADJUST_POWERUP', team: t.id, key: 'forceFields', delta: 1 })} />
                  <Adj label={`↻ 2nd chance ${t.secondChances}`} onMinus={() => dispatch({ type: 'ADJUST_POWERUP', team: t.id, key: 'secondChances', delta: -1 })} onPlus={() => dispatch({ type: 'ADJUST_POWERUP', team: t.id, key: 'secondChances', delta: 1 })} />
                  <Adj label={`» Extra turn ${t.extraTurns}`} onMinus={() => dispatch({ type: 'ADJUST_POWERUP', team: t.id, key: 'extraTurns', delta: -1 })} onPlus={() => dispatch({ type: 'ADJUST_POWERUP', team: t.id, key: 'extraTurns', delta: 1 })} />
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="MAP OWNERSHIP">
          {!consoleMode && (
            <B tone={s.mapEdit ? 'warn' : 'default'} onClick={() => dispatch({ type: 'TOGGLE_MAP_EDIT' })}>
              {s.mapEdit ? '✓ Map edit ON — click territories on the map' : '✎ Edit ownership by clicking the map'}
            </B>
          )}
          <div className="mt-3 flex items-center gap-2">
            <select value={editTerr} onChange={(e) => setEditTerr(Number(e.target.value))} className="min-w-0 flex-1 rounded-md border border-white/15 bg-[#0b1330] px-2 py-1.5 text-[14px]">
              {[...WORLD.territories].sort((a, b) => a.name.localeCompare(b.name)).map((t) => (
                <option key={t.id} value={t.id}>{t.name} — {s.territories[t.id].owner == null ? 'neutral' : s.teams[s.territories[t.id].owner!].name}{s.territories[t.id].capital ? ' (capital)' : ''}</option>
              ))}
            </select>
          </div>
          <div className="mt-2 flex gap-1.5">
            {[null, 0, 1, 2, 3].map((o) => (
              <button key={String(o)} onClick={() => dispatch({ type: 'SET_OWNER', id: editTerr, owner: o })} className="btn flex-1 rounded-md py-1.5 text-[13px] font-semibold text-white" style={{ background: o == null ? '#334155' : TEAM_COLORS[o].main }}>
                {o == null ? 'Neutral' : TEAM_COLORS[o].name}
              </button>
            ))}
          </div>
        </Section>

        <Section title="QUESTIONS & RESULTS">
          <div className="flex flex-wrap gap-2">
            <B tone="primary" onClick={onEditor}>✎ Question editor / import</B>
            <B onClick={() => exportResults(s, 'csv')}>⇩ Results CSV</B>
            <B onClick={() => exportResults(s, 'json')}>⇩ Results JSON</B>
            <B onClick={() => void copyText(resultsCSV(s))}>⧉ Copy results</B>
          </div>
        </Section>

        <Section title="EVENT LOG" right={<button className="text-[12px] text-sky-300" onClick={() => setShowLog((v) => !v)}>{showLog ? 'hide' : 'show'}</button>}>
          {showLog && (
            <div className="flex max-h-[260px] flex-col gap-1 overflow-y-auto text-[13px] scroll-thin">
              {s.log.length === 0 && <span className="text-slate-500">No events yet.</span>}
              {s.log.map((l, i) => (
                <div key={i} style={{ color: l.team != null ? TEAM_COLORS[l.team].light : '#cbd5e1' }}>
                  <span className="text-slate-500">{new Date(l.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span> {l.text}
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="KEYBOARD SHORTCUTS">
          <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
            {SHORTCUTS.map(([k, v]) => (
              <div key={k} className="contents"><span className="kbd justify-self-start">{k}</span><span className="text-slate-300">{v}</span></div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}

function Adj({ label, onMinus, onPlus }: { label: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <div className="flex items-center justify-between gap-1">
      <span className="truncate text-slate-300">{label}</span>
      <span className="flex gap-1">
        <button onClick={onMinus} className="btn h-6 w-6 rounded bg-white/10 text-[14px]">−</button>
        <button onClick={onPlus} className="btn h-6 w-6 rounded bg-white/10 text-[14px]">+</button>
      </span>
    </div>
  );
}
