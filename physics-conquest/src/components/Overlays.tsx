import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { GameState, QuestionStage } from '../types';
import { CATEGORY_NAME, DIFFICULTY_INFO, TEAM_COLORS } from '../data/categories';
import { ENERGY_COST, SPECIAL_INFO } from '../game/reducer';
import { WORLD } from '../game/mapgen';
import { dispatch } from '../game/store';
import { getQuestion } from '../game/library';
import { useNow } from '../hooks/useNow';
import { useGuard } from '../hooks/useGuard';
import { fmt, remaining } from '../game/timer';
import { RichText } from './RichText';
import { Cost } from './Hud';
import { play } from '../game/sound';

const backdrop = 'absolute inset-0 z-30 flex items-center justify-center bg-[#02050f]/75 backdrop-blur-md compact:fixed compact:items-start compact:overflow-y-auto compact:px-3 compact:pt-[max(12px,env(safe-area-inset-top))] compact:pb-[max(16px,env(safe-area-inset-bottom))]';

/* ───────────── timer ring ───────────── */
function TimerRing({ st, paused, sid }: { st: QuestionStage; paused: boolean; sid: number }) {
  const now = useNow(100);
  const rem = remaining(st.timer, now);
  const frac = st.timer.durationMs ? rem / st.timer.durationMs : 0;
  const secs = Math.ceil(rem / 1000);
  const lastTick = useRef<number | null>(null);
  const doneFor = useRef<string | null>(null);
  const key = `${st.questionId}-${st.timer.durationMs}`;
  useEffect(() => {
    if (paused) return;
    if (rem > 0 && secs <= 5 && lastTick.current !== secs) {
      lastTick.current = secs;
      window.dispatchEvent(new CustomEvent('pc-sound', { detail: 'tick' }));
    }
    if (rem <= 0 && doneFor.current !== key && st.step === 'answering') {
      doneFor.current = key;
      window.dispatchEvent(new CustomEvent('pc-sound', { detail: 'timeup' }));
      dispatch({ type: 'TIME_UP', sid });
    }
  }, [secs, rem, paused, key, st.step, sid]);
  const R = 82;
  const C = 2 * Math.PI * R;
  const color = frac > 0.5 ? '#34d399' : frac > 0.25 ? '#fbbf24' : '#f43f5e';
  return (
    <div className="relative h-[200px] w-[200px] shrink-0 compact:h-[84px] compact:w-[84px]">
      <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
        <circle cx="100" cy="100" r={R} stroke="rgba(255,255,255,0.08)" strokeWidth="14" fill="none" />
        <circle cx="100" cy="100" r={R} stroke={color} strokeWidth="14" fill="none" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={{ transition: 'stroke-dashoffset .1s linear, stroke .3s', filter: `drop-shadow(0 0 10px ${color})` }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {st.step === 'result' ? (
          <div className="font-display text-[54px] font-bold text-slate-300 compact:text-[22px]">✓</div>
        ) : rem > 0 ? (
          <motion.div key={secs <= 5 ? secs : 'n'} initial={{ scale: secs <= 5 ? 1.4 : 1 }} animate={{ scale: 1 }} className="font-mono text-[64px] font-bold leading-none tabular-nums compact:text-[30px]" style={{ color }}>
            {secs}
          </motion.div>
        ) : (
          <motion.div initial={{ scale: 2, rotate: -12 }} animate={{ scale: 1, rotate: -6 }} className="font-display text-[54px] font-bold text-rose-400 compact:text-[22px]">TIME!</motion.div>
        )}
        <div className="font-display text-[16px] tracking-[0.3em] text-slate-400 compact:text-[8px]">{paused ? 'PAUSED' : st.step === 'result' ? 'DONE' : 'SECONDS'}</div>
      </div>
    </div>
  );
}

/* ───────────── question overlay ───────────── */
const MODE_LABEL: Record<QuestionStage['mode'], string> = {
  claim: 'CLAIM', attack: 'ATTACK', defend: 'DEFENCE', storm: 'MISCONCEPTION STORM', golden: 'GOLDEN QUESTION', tiebreak: 'SUDDEN DEATH',
};

export function QuestionOverlay({ s }: { s: GameState }) {
  const guard = useGuard();
  if (s.stage.kind !== 'question') return null;
  const st = s.stage;
  const q = getQuestion(st.questionId);
  const team = s.teams[st.team];
  const c = TEAM_COLORS[st.team];
  const other = st.defender != null ? s.teams[st.defender] : null;
  const oc = st.defender != null ? TEAM_COLORS[st.defender] : null;
  const diff = DIFFICULTY_INFO[st.difficulty];
  const sid = s.stageId;
  const answering = st.step === 'answering';
  const result = st.step === 'result';
  const place = st.target != null ? WORLD.territories[st.target].name : '';
  const myChoice = st.answers[0]?.choice ?? null;
  const right = result && q ? myChoice === q.answer : false;
  const G = <A extends unknown[]>(fn: (...a: A) => void) => guard(fn, 500);

  let header: React.ReactNode;
  switch (st.mode) {
    case 'claim': header = <><span style={{ color: c.light }}>{team.name}</span> · Claim {place}</>; break;
    case 'attack': header = <><span style={{ color: c.light }}>{team.name}</span> <span className="text-slate-400">⚔ attacks</span> <span style={{ color: oc!.light }}>{other!.name}</span> · {place}</>; break;
    case 'defend': header = <><span style={{ color: c.light }}>{team.name}</span> <span className="text-slate-400">🛡 defends</span> {place} <span className="text-slate-400">from</span> <span style={{ color: oc!.light }}>{other!.name}</span></>; break;
    case 'storm': header = <><span className="text-violet-300">⛈ STORM</span> · <span style={{ color: c.light }}>{team.name}</span> must save {place}</>; break;
    case 'golden': header = <><span className="text-amber-300">★ GOLDEN QUESTION</span> · <span style={{ color: c.light }}>{team.name}</span></>; break;
    case 'tiebreak': header = <><span className="text-amber-300">SUDDEN DEATH</span> · <span style={{ color: c.light }}>{team.name}</span></>; break;
  }
  const stakes: Record<QuestionStage['mode'], string> = {
    claim: `Correct: capture ${place}${diff.energy ? ` + ${diff.energy} energy` : ''}${st.difficulty === 'hard' ? ' + a bonus territory' : ''}.`,
    attack: `Correct: ${other?.name} must then answer to defend. Wrong: the attack fails.`,
    defend: `Correct: you keep ${place}. Wrong: ${other?.name} takes it.`,
    storm: `Correct: keep ${place} + ${2} energy. Wrong: it becomes neutral.`,
    golden: 'Correct: claim any neutral territory on the map.',
    tiebreak: 'Answer correctly to stay in the tie-breaker.',
  };

  let headline = '';
  if (result) {
    switch (st.mode) {
      case 'claim': headline = right ? `Correct! ${team.name} captures ${place}` : `${myChoice == null ? "Time's up" : 'Wrong answer'} — ${place} stays neutral`; break;
      case 'attack': headline = right ? `Correct! Now ${other!.name} must defend ${place}` : `${myChoice == null ? "Time's up" : 'Wrong answer'} — the attack fails`; break;
      case 'defend': headline = right ? `${team.name} defends ${place}!` : `${other!.name} conquers ${place}!`; break;
      case 'storm': headline = right ? `Storm repelled! ${team.name} keeps ${place}` : `${place} is lost to the storm`; break;
      case 'golden': headline = right ? `Golden! ${team.name} may claim a territory` : 'Missed the Golden Question'; break;
      case 'tiebreak': headline = right ? `Correct — ${team.name} stays in!` : `Wrong — ${team.name} may drop out`; break;
    }
  }
  const tone = !result ? 'neutral' : right ? 'good' : 'bad';
  const accent = st.mode === 'storm' ? '#8b5cf6' : st.mode === 'golden' || st.mode === 'tiebreak' ? '#f59e0b' : c.main;
  const longText = (q?.text.length ?? 0) > 170;

  return (
    <motion.div className={backdrop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        key={st.questionId + st.mode}
        initial={{ scale: 0.92, y: 40, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 20 }}
        className="relative flex h-[960px] w-[1800px] flex-col overflow-hidden rounded-[28px] panel compact:my-auto compact:h-auto compact:w-full compact:rounded-2xl"
        style={{ boxShadow: `0 0 0 2px ${accent}88, 0 0 80px ${accent}55` }}
      >
        <div className="absolute inset-x-0 top-0 h-[6px]" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />
        {/* Header */}
        <div className="flex items-start justify-between gap-8 px-14 pt-10 compact:gap-3 compact:px-4 compact:pt-4">
          <div className="min-w-0">
            <div className="font-display text-[34px] font-bold uppercase tracking-wide text-white compact:text-[16px]">{header}</div>
            <div className="mt-3 flex flex-wrap items-center gap-3 compact:mt-2 compact:gap-1.5">
              <span className="rounded-lg px-3 py-1 font-display text-[22px] font-bold compact:px-2 compact:py-0.5 compact:text-[12px]" style={{ background: diff.color + '26', color: diff.color, border: `1px solid ${diff.color}66` }}>
                {diff.label.toUpperCase()}
              </span>
              {q && <span className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 font-display text-[22px] font-semibold text-slate-200 compact:px-2 compact:py-0.5 compact:text-[12px]">{CATEGORY_NAME[q.category]}</span>}
              {st.secondChanceUsed && <span className="rounded-lg bg-sky-500/20 px-3 py-1 font-display text-[22px] font-semibold text-sky-200 compact:px-2 compact:py-0.5 compact:text-[12px]">↻ SECOND CHANCE</span>}
              <span className="font-display text-[22px] text-slate-300 compact:w-full compact:text-[12px]">{stakes[st.mode]}</span>
            </div>
          </div>
          <TimerRing st={st} paused={s.paused} sid={sid} />
        </div>

        {/* Body */}
        <div className="scroll-thin flex min-h-0 flex-1 gap-10 overflow-y-auto px-14 pb-4 pt-2 compact:flex-col compact:gap-4 compact:overflow-visible compact:px-4">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className={`${longText ? 'text-[40px]' : 'text-[50px]'} font-medium leading-[1.25] text-white compact:text-[20px]`}>
              {q ? <RichText text={q.text} /> : 'Question not found — the teacher can replace it.'}
            </div>
            <div className={`mt-7 grid gap-5 ${st.options.length <= 2 ? 'grid-cols-2' : 'grid-cols-2 compact:grid-cols-1'} compact:mt-4 compact:gap-2`}>
              {st.options.map((o, i) => {
                const isRight = result && q && o === q.answer;
                const isMineWrong = result && myChoice === o && !isRight;
                const enabled = answering && !s.paused;
                return (
                  <motion.button
                    key={o}
                    disabled={!enabled}
                    onClick={G(() => dispatch({ type: 'ANSWER', team: st.team, choice: o, sid }))}
                    whileTap={enabled ? { scale: 0.97 } : undefined}
                    animate={{ scale: isRight ? 1.02 : 1, opacity: result && !isRight && !isMineWrong ? 0.45 : 1 }}
                    className="flex items-center gap-5 rounded-2xl border-2 px-6 py-4 text-left disabled:cursor-default compact:gap-3 compact:rounded-xl compact:px-3 compact:py-2.5"
                    style={{
                      borderColor: isRight ? '#34d399' : isMineWrong ? '#f43f5e' : enabled ? accent + 'aa' : 'rgba(255,255,255,0.14)',
                      background: isRight ? 'rgba(52,211,153,0.16)' : isMineWrong ? 'rgba(244,63,94,0.16)' : 'rgba(255,255,255,0.04)',
                    }}
                  >
                    <span className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-xl font-display text-[34px] font-bold compact:h-9 compact:w-9 compact:rounded-lg compact:text-[18px]"
                      style={{ background: isRight ? '#34d399' : isMineWrong ? '#f43f5e' : accent + '33', color: isRight ? '#022c22' : '#fff' }}>
                      {isRight ? '✓' : isMineWrong ? '✗' : String.fromCharCode(65 + i)}
                    </span>
                    <span className="min-w-0 flex-1 text-[34px] leading-tight text-white compact:text-[17px]"><RichText text={o} /></span>
                  </motion.button>
                );
              })}
            </div>

            <AnimatePresence>
              {result && q && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-6 rounded-2xl border-2 px-7 py-4 compact:mt-4 compact:px-4 compact:py-3"
                  style={{ borderColor: tone === 'good' ? '#34d399aa' : '#f43f5eaa', background: tone === 'good' ? 'rgba(16,185,129,0.12)' : 'rgba(244,63,94,0.12)' }}>
                  <div className="font-display text-[38px] font-bold leading-tight text-white compact:text-[20px]">{headline}</div>
                  {q.explanation && <div className="mt-2 text-[24px] text-slate-200 compact:text-[14px]"><RichText text={q.explanation} /></div>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {q?.image && (
            <div className="flex w-[480px] shrink-0 items-start justify-center compact:w-full">
              <img src={q.image} alt="Question diagram" className="max-h-[480px] max-w-full rounded-2xl border border-white/15 bg-white object-contain p-2 compact:max-h-[240px]" />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex min-h-[100px] items-center justify-between gap-6 border-t border-white/10 bg-black/20 px-14 py-5 compact:min-h-0 compact:flex-wrap compact:gap-2 compact:px-4 compact:py-3">
          <div className="flex items-center gap-3 compact:flex-wrap compact:gap-2">
            {answering && (st.mode === 'claim' || st.mode === 'attack' || st.mode === 'defend') && (
              <>
                <span className="whitespace-nowrap font-display text-[24px] font-bold text-amber-200 compact:text-[17px]" title={`${team.name} energy`}>⚡{team.energy}</span>
                <QBtn disabled={team.energy < ENERGY_COST.time} onClick={G(() => dispatch({ type: 'ADD_TIME', paid: true, sid }))}>+15 s <Cost n={ENERGY_COST.time} /></QBtn>
                <QBtn disabled={team.energy < ENERGY_COST.replace} onClick={G(() => dispatch({ type: 'REPLACE_QUESTION', paid: true, sid }))}>New question <Cost n={ENERGY_COST.replace} /></QBtn>
              </>
            )}
            {answering && <span className="font-display text-[22px] text-slate-400 compact:text-[13px]">{MODE_LABEL[st.mode]} · tap your answer</span>}
          </div>
          {result && (
            <BigBtn color={tone === 'bad' ? '#475569' : accent} onClick={G(() => dispatch({ type: 'CONTINUE', sid }))}>Continue ▶ <span className="kbd">Enter</span></BigBtn>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

function QBtn({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick} className="btn h-[60px] whitespace-nowrap border border-white/15 bg-white/8 px-4 font-display text-[22px] text-white compact:h-10 compact:px-3 compact:text-[15px]">
      {children}
    </button>
  );
}
export function BigBtn({ children, onClick, color }: { children: React.ReactNode; onClick: () => void; color: string }) {
  return (
    <button onClick={onClick} className="btn h-[76px] max-w-[460px] whitespace-nowrap px-6 font-display text-[27px] font-bold text-white compact:h-12 compact:max-w-none compact:flex-1 compact:px-3 compact:text-[16px]" style={{ background: `linear-gradient(180deg, ${color}, ${color}bb)`, boxShadow: `0 8px 30px ${color}55` }}>
      {children}
    </button>
  );
}

/* ───────────── special reward reveal ───────────── */
export function RewardReveal({ s }: { s: GameState }) {
  if (s.stage.kind !== 'reward') return null;
  const { team, territory, special, mysteryResult } = s.stage;
  const c = TEAM_COLORS[team];
  const info = SPECIAL_INFO[special];
  const result = mysteryResult ? SPECIAL_INFO[mysteryResult] : null;
  return (
    <motion.div className={backdrop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="flex flex-col items-center compact:my-auto compact:w-full" style={{ perspective: 1200 }}>
        <div className="mb-6 font-display text-[28px] font-semibold tracking-[0.3em] text-amber-200 compact:mb-3 compact:text-center compact:text-[13px]">SPECIAL TERRITORY · {WORLD.territories[territory].name.toUpperCase()}</div>
        <motion.div
          initial={{ rotateY: 180, scale: 0.6 }}
          animate={{ rotateY: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 90, damping: 12 }}
          className="relative flex w-[820px] flex-col items-center rounded-[32px] border-2 px-16 py-14 text-center compact:w-full compact:rounded-2xl compact:px-5 compact:py-7"
          style={{ borderColor: '#fde68a', background: `radial-gradient(circle at 50% 0%, ${c.main}55, #0b1330 70%)`, boxShadow: '0 0 120px rgba(250,204,21,0.35)' }}
        >
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1, rotate: [0, -10, 10, 0] }} transition={{ delay: 0.4 }} className="flex h-[150px] w-[150px] items-center justify-center rounded-full border-4 border-amber-200 compact:h-20 compact:w-20 compact:text-[44px] bg-amber-300/15 font-display text-[90px] font-bold text-amber-100">
            {info.icon}
          </motion.div>
          <div className="mt-6 font-display text-[70px] font-bold leading-none text-white compact:mt-4 compact:text-[32px]">{info.title}</div>
          {result ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }} className="mt-5">
              <div className="font-display text-[30px] text-slate-300 compact:text-[16px]">The mystery reveals…</div>
              <div className="mt-1 font-display text-[54px] font-bold text-amber-200 compact:text-[26px]">{result.icon} {result.title}</div>
              <div className="mt-2 text-[28px] text-slate-200 compact:text-[15px]">{result.text}</div>
            </motion.div>
          ) : (
            <div className="mt-5 text-[32px] leading-snug text-slate-200 compact:text-[17px]">{info.text}</div>
          )}
          <div className="mt-6 font-display text-[28px] font-semibold compact:mt-4 compact:text-[16px]" style={{ color: c.light }}>Awarded to {s.teams[team].name}</div>
        </motion.div>
        <button onClick={() => dispatch({ type: 'DISMISS', sid: s.stageId })} className="btn mt-8 rounded-2xl bg-amber-300 px-12 py-4 font-display text-[30px] font-bold text-amber-950 compact:mt-5 compact:px-8 compact:py-3 compact:text-[20px]">
          Continue <span className="kbd !text-amber-900">Enter</span>
        </button>
      </div>
    </motion.div>
  );
}

/* ───────────── event intros: storm, final round, sudden death ───────────── */
export function EventIntro({ s }: { s: GameState }) {
  if (s.stage.kind !== 'intro') return null;
  const st = s.stage;
  const storm = st.variant === 'storm';
  const team = st.team != null ? s.teams[st.team] : null;
  const tc = st.team != null ? TEAM_COLORS[st.team] : null;
  const glow = storm ? 'rgba(139,92,246,0.55)' : 'rgba(245,158,11,0.5)';
  const eyebrow = storm ? `STORM ${s.stormsHeld}` : st.variant === 'final' ? 'TIME IS UP' : 'IT’S A TIE';
  const title = storm ? <>MISCONCEPTION<br />STORM</> : st.variant === 'final' ? <>FINAL ROUND<br />GOLDEN QUESTIONS</> : <>SUDDEN<br />DEATH</>;
  let text: React.ReactNode;
  if (storm && team && st.territory != null) {
    text = <>A storm of misconceptions hits the leading team, <b style={{ color: tc!.light }}>{team.name}</b>, at <b className="text-white">{WORLD.territories[st.territory].name}</b>. Answer correctly to keep it and earn +2 energy — answer wrong and it becomes neutral.</>;
  } else if (st.variant === 'final') {
    const order = s.goldenQueue.map((i) => s.teams[i].name).join(' → ');
    text = <>Each team gets <b className="text-white">one Golden Question</b>. Answer it correctly to claim <b className="text-white">any neutral territory</b> on the map. The team with the fewest territories goes first: {order}.</>;
  } else {
    const names = (s.tie?.alive ?? []).map((i) => s.teams[i].name).join(' & ');
    text = <><b className="text-white">{names}</b> are tied. Each answers a question in turn; a team that misses drops out, until only one team is right.</>;
  }
  return (
    <motion.div className="absolute inset-0 z-30 flex items-center justify-center overflow-hidden bg-[#05010f]/90 compact:fixed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {Array.from({ length: 14 }, (_, i) => (
        <motion.div
          key={i}
          className="absolute left-1/2 top-1/2 h-[3px] w-[1400px] origin-left"
          style={{ rotate: `${(360 / 14) * i}deg`, background: `linear-gradient(90deg, ${glow}, transparent)` }}
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: [0, 1, 0.35] }}
          transition={{ duration: 1.2, delay: 0.04 * i }}
        />
      ))}
      <motion.div className="absolute h-[900px] w-[900px] rounded-full" style={{ background: `radial-gradient(circle, ${glow}, transparent 65%)` }} animate={{ scale: [0.8, 1.1, 0.95] }} transition={{ duration: 2.4, repeat: Infinity, repeatType: 'mirror' }} />
      {storm && (
        <>
          <motion.svg viewBox="0 0 200 400" className="absolute left-[200px] top-[80px] h-[500px] compact:hidden" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0, 1, 0] }} transition={{ duration: 1.2, delay: 0.3 }}>
            <path d="M120 0 L60 180 L110 180 L40 400 L160 140 L105 140 L150 0 Z" fill="#c4b5fd" />
          </motion.svg>
          <motion.svg viewBox="0 0 200 400" className="absolute right-[220px] top-[380px] h-[460px] compact:hidden" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0, 1, 0] }} transition={{ duration: 1.2, delay: 0.6 }}>
            <path d="M120 0 L60 180 L110 180 L40 400 L160 140 L105 140 L150 0 Z" fill="#93c5fd" />
          </motion.svg>
        </>
      )}
      <div className="relative text-center compact:px-4">
        <motion.div initial={{ opacity: 0, letterSpacing: '1em' }} animate={{ opacity: 1, letterSpacing: '0.5em' }} transition={{ duration: 1 }} className={`font-display text-[34px] font-semibold compact:text-[14px] ${storm ? 'text-violet-200' : 'text-amber-200'}`}>
          {eyebrow}
        </motion.div>
        <motion.div
          initial={{ scale: 3, opacity: 0, filter: 'blur(20px)' }}
          animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
          transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.3 }}
          className="font-display text-[130px] font-bold leading-[0.95] text-white compact:text-[44px]"
          style={{ textShadow: `0 0 40px ${glow}, 0 0 100px ${glow}` }}
        >
          {title}
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }} className="mx-auto mt-8 max-w-[1150px] text-[32px] leading-snug text-slate-200 compact:mt-4 compact:text-[16px]">
          {text}
        </motion.div>
        <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }} onClick={() => dispatch({ type: 'DISMISS', sid: s.stageId })}
          className={`btn mt-12 rounded-2xl px-14 py-5 font-display text-[36px] font-bold text-white compact:mt-6 compact:px-6 compact:py-3 compact:text-[20px] ${storm ? 'bg-gradient-to-r from-violet-500 to-indigo-500' : 'bg-gradient-to-r from-amber-500 to-orange-500'}`}
          style={{ boxShadow: `0 0 60px ${glow}` }}>
          {storm ? 'Face the storm' : 'Start'} <span className="kbd">Enter</span>
        </motion.button>
      </div>
    </motion.div>
  );
}

/* ───────────── second chance ───────────── */
export function SecondChanceOffer({ s }: { s: GameState }) {
  const guard = useGuard();
  if (s.stage.kind !== 'offerSecondChance') return null;
  const team = s.teams[s.stage.team];
  return (
    <motion.div className={backdrop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div initial={{ scale: 0.85 }} animate={{ scale: 1 }} className="w-[1000px] rounded-3xl panel p-14 text-center compact:my-auto compact:w-full compact:rounded-2xl compact:p-6">
        <div className="font-display text-[110px] leading-none text-sky-300 compact:text-[56px]">↻</div>
        <div className="mt-2 font-display text-[64px] font-bold text-white compact:text-[30px]">Incorrect… but!</div>
        <div className="mt-3 text-[32px] text-slate-200 compact:text-[16px]">{team.name} has a <b className="text-sky-300">Second Chance</b> ({team.secondChances} left). Use it to try a new question?</div>
        <div className="mt-10 flex justify-center gap-6 compact:mt-5 compact:flex-col compact:gap-2">
          <BigBtn color="#475569" onClick={guard(() => dispatch({ type: 'SECOND_CHANCE', accept: false, sid: s.stageId }))}>No, end turn</BigBtn>
          <BigBtn color="#0ea5e9" onClick={guard(() => dispatch({ type: 'SECOND_CHANCE', accept: true, sid: s.stageId }))}>Use Second Chance <span className="kbd">Enter</span></BigBtn>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ───────────── toast ───────────── */
export function Toast({ s }: { s: GameState }) {
  const t = s.toast;
  const [visible, setVisible] = useToastVisible(t?.id);
  const color = t?.team != null ? TEAM_COLORS[t.team].main : t?.tone === 'good' ? '#10b981' : t?.tone === 'bad' ? '#ef4444' : '#38bdf8';
  return (
    <div className="pointer-events-none absolute left-1/2 top-[124px] z-[25] -translate-x-1/2 compact:fixed compact:top-auto compact:bottom-[max(14px,env(safe-area-inset-bottom,0px))] compact:w-[calc(100%-24px)] compact:max-w-[560px]">
      <AnimatePresence>
        {t && visible && (
          <motion.div
            key={t.id}
            initial={{ y: -30, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -20, opacity: 0 }}
            onClick={() => setVisible(false)}
            className="glass flex items-center gap-4 whitespace-nowrap rounded-2xl px-8 py-4 compact:gap-2 compact:whitespace-normal compact:rounded-xl compact:px-4 compact:py-2"
            style={{ borderColor: color, boxShadow: `0 0 40px ${color}55` }}
          >
            <span className="text-[30px] compact:text-[16px]">{t.tone === 'good' ? '✦' : t.tone === 'bad' ? '✕' : '◆'}</span>
            <span className="font-display text-[32px] font-bold text-white compact:text-[16px] compact:leading-tight">{t.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function useToastVisible(id: number | undefined): [boolean, (v: boolean) => void] {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (id == null) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 3800);
    return () => clearTimeout(t);
  }, [id]);
  return [visible, setVisible];
}

/* ───────────── paused ───────────── */
export function PausedOverlay({ s }: { s: GameState }) {
  const now = useNow(1000, s.paused);
  if (!s.paused) return null;
  return (
    <motion.div className="absolute inset-0 z-50 flex items-center justify-center bg-[#02050f]/80 backdrop-blur-lg compact:fixed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="text-center">
        <div className="font-display text-[170px] font-bold leading-none tracking-[0.15em] text-white text-glow compact:text-[60px]">PAUSED</div>
        <div className="mt-2 font-mono text-[30px] text-slate-400 compact:text-[15px]">paused for {fmt(s.pausedAt ? now - s.pausedAt : 0)}</div>
        <button onClick={() => { play('click'); dispatch({ type: 'RESUME' }); }} className="btn mt-10 rounded-2xl bg-sky-500 px-14 py-5 font-display text-[36px] font-bold text-white compact:mt-6 compact:px-8 compact:py-3 compact:text-[20px]">
          ▶ Resume <span className="kbd">Space</span>
        </button>
      </div>
    </motion.div>
  );
}
