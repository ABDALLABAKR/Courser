import { motion, AnimatePresence } from 'framer-motion';
import type { GameState } from '../types';
import { TEAM_COLORS } from '../data/categories';
import { ENERGY_COST, ownedBy, standings } from '../game/reducer';
import { fmt, remaining } from '../game/timer';
import { useNow } from '../hooks/useNow';
import { dispatch } from '../game/store';

export function Logo({ size = 1 }: { size?: number }) {
  return (
    <div className="flex items-center gap-4 compact:gap-2 compact:![transform:none]" style={{ transform: `scale(${size})`, transformOrigin: 'left center' }}>
      <svg width="62" height="62" viewBox="-32 -32 64 64" className="shrink-0 compact:h-9 compact:w-9">
        <circle r="6" fill="#7dd3fc" />
        <g fill="none" strokeWidth="2.6">
          <ellipse rx="28" ry="10" stroke="#f87171" />
          <ellipse rx="28" ry="10" stroke="#60a5fa" transform="rotate(60)" />
          <ellipse rx="28" ry="10" stroke="#facc15" transform="rotate(-60)" />
        </g>
        <circle r="3.5" cx="28" cy="0" fill="#4ade80" />
      </svg>
      <div className="leading-none">
        <div className="font-display text-[40px] font-bold tracking-[0.12em] title-gradient compact:text-[22px]">PHYSICS CONQUEST</div>
        <div className="mt-1 font-display text-[17px] font-semibold tracking-[0.42em] text-sky-200/60 compact:text-[9px] compact:tracking-[0.3em]">THE BATTLE OF KNOWLEDGE</div>
      </div>
    </div>
  );
}

export function TopBar({ s, onTeacher, onFullscreen }: { s: GameState; onTeacher: () => void; onFullscreen: () => void }) {
  const now = useNow(250);
  const team = s.teams[s.currentTeam];
  const color = TEAM_COLORS[s.currentTeam];
  const isFinal = s.phase === 'final';
  const clock = s.mainClock;
  const rem = remaining(clock, now);
  const frac = clock.durationMs ? rem / clock.durationMs : 0;
  const round = Math.floor(s.regularTurns / 4) + 1;
  const every = s.settings.showdownEvery;
  const toShowdown = every > 0 ? every - (s.regularTurns % every) : null;
  const low = rem < 60_000;

  return (
    <div className="relative z-10 flex h-[110px] items-center justify-between px-8">
      <Logo />
      {/* Turn indicator */}
      <div className="absolute left-1/2 top-[12px] -translate-x-1/2">
        <AnimatePresence mode="wait">
          <motion.div
            key={isFinal ? `final-${s.currentTeam}` : `${s.currentTeam}-${s.inExtraTurn}`}
            initial={{ y: -20, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className="flex items-center gap-5 rounded-2xl px-8 py-2"
            style={{
              background: isFinal ? 'linear-gradient(90deg,#92400e,#d97706)' : `linear-gradient(90deg, ${color.dark}, ${color.main}cc)`,
              boxShadow: `0 0 40px ${isFinal ? 'rgba(245,158,11,.5)' : color.glow}`,
            }}
          >
            {isFinal ? (
              <div className="font-display text-[36px] font-bold uppercase leading-tight tracking-wider text-white">★ {s.tie ? 'Sudden death' : 'Golden question'} · {team.name}</div>
            ) : (
              <>
                <div className="h-5 w-5 rounded-full bg-white shadow-[0_0_14px_white] pulse-op" />
                <div className="font-display text-[36px] font-bold uppercase leading-tight tracking-wider text-white">{team.name}</div>
                <div className="font-display text-[22px] font-semibold uppercase tracking-[0.2em] text-white/80">{s.inExtraTurn ? 'Extra turn' : 'to play'}</div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="mt-2 text-center font-display text-[19px] font-semibold tracking-[0.18em] text-slate-300/80">
          {isFinal ? (s.tie ? 'TIED TEAMS ANSWER IN TURN' : `FINAL ROUND · ${s.goldenQueue.length} TEAM${s.goldenQueue.length === 1 ? '' : 'S'} STILL TO ANSWER`) : (
            <>ROUND {round} · TURN {s.regularTurns + 1}{toShowdown != null && <> · <span className="text-violet-300">STORM IN {toShowdown}</span></>}{s.endRequested && <span className="text-amber-300"> · FINAL ROUND</span>}</>
          )}
        </div>
      </div>
      {/* Clock + controls */}
      <div className="flex items-center gap-5">
        <div className="text-right">
          <div className="font-display text-[15px] font-semibold tracking-[0.25em] text-slate-400">{isFinal ? 'FINAL ROUND' : 'COMPETITION TIME'}</div>
          <div className={`font-mono text-[50px] font-bold leading-none tabular-nums ${low ? 'text-rose-400' : 'text-white'} ${s.paused ? 'opacity-50' : ''}`}>
            {fmt(rem)}
          </div>
          <div className="mt-1 h-1.5 w-[200px] overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${frac * 100}%`, background: low ? '#fb7185' : 'linear-gradient(90deg,#22d3ee,#a78bfa)' }} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <IconBtn label={s.paused ? 'Resume (Space)' : 'Pause (Space)'} onClick={() => dispatch({ type: s.paused ? 'RESUME' : 'PAUSE' })}>
            {s.paused ? '▶' : '❚❚'}
          </IconBtn>
          <IconBtn label="Teacher panel (T)" onClick={onTeacher}>☰</IconBtn>
          <IconBtn label="Sound (M)" onClick={() => dispatch({ type: 'TOGGLE_SOUND' })}>{s.settings.sound ? '🔊' : '🔇'}</IconBtn>
          <IconBtn label="Full screen (F)" onClick={onFullscreen}>⛶</IconBtn>
        </div>
      </div>
    </div>
  );
}

export function IconBtn({ children, label, onClick, active }: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`btn h-[42px] w-[42px] rounded-xl border text-[18px] ${active ? 'border-sky-300/60 bg-sky-400/20 text-sky-100' : 'border-white/15 bg-white/5 text-slate-200'}`}
    >
      {children}
    </button>
  );
}

export function EnergyMeter({ value, color }: { value: number; color: string }) {
  const segs = 10;
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-1 gap-[4px]">
        {Array.from({ length: segs }, (_, i) => {
          const on = i < Math.min(value, segs);
          return (
            <motion.div
              key={i}
              className="h-[16px] flex-1 rounded-[3px]"
              initial={false}
              animate={{ backgroundColor: on ? color : 'rgba(255,255,255,0.08)', boxShadow: on ? `0 0 10px ${color}` : '0 0 0 transparent' }}
              transition={{ duration: 0.35, delay: on ? i * 0.03 : 0 }}
            />
          );
        })}
      </div>
      <div className="w-[64px] text-right font-display text-[26px] font-bold leading-none text-amber-200">
        ⚡{value}
      </div>
    </div>
  );
}

export function TeamCards({ s }: { s: GameState }) {
  const order = standings(s);
  return (
    <div className="flex flex-col gap-3">
      {s.teams.map((t) => {
        const c = TEAM_COLORS[t.id];
        const rank = order.indexOf(t.id) + 1;
        const active = s.phase === 'playing' && s.currentTeam === t.id;
        const acc = t.attempted ? Math.round((t.correct / t.attempted) * 100) : 0;
        const chips: string[] = [];
        if (t.forceFields) chips.push(`⬡ Force Field ×${t.forceFields}`);
        if (t.secondChances) chips.push(`↻ 2nd Chance ×${t.secondChances}`);
        if (t.timeBonus) chips.push(`⧗ +${t.timeBonus}s`);
        if (t.extraTurns) chips.push(`» Extra Turn ×${t.extraTurns}`);
        return (
          <motion.div
            key={t.id}
            layout
            className="relative overflow-hidden rounded-2xl panel"
            animate={{
              borderColor: active ? c.main : 'rgba(125,160,255,0.16)',
              boxShadow: active ? `0 0 0 2px ${c.main}, 0 0 40px ${c.glow}` : '0 10px 40px rgba(0,0,0,0.35)',
              scale: active ? 1.015 : 1,
            }}
            style={{ height: 196 }}
          >
            <div className="absolute inset-y-0 left-0 w-[8px]" style={{ background: c.main }} />
            <div className="absolute -right-10 -top-16 h-44 w-44 rounded-full opacity-25 blur-2xl" style={{ background: c.main }} />
            <div className="relative flex h-full flex-col justify-between py-3.5 pl-7 pr-5">
              <div className="flex items-start justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <span className="rounded-md px-2 py-0.5 font-display text-[18px] font-bold" style={{ background: rank === 1 ? '#facc15' : 'rgba(255,255,255,.12)', color: rank === 1 ? '#1a1200' : '#e2e8f0' }}>
                      #{rank}
                    </span>
                    <span className="truncate font-display text-[30px] font-bold uppercase leading-none tracking-wide" style={{ color: c.light }}>{t.name}</span>
                  </div>
                  <div className="mt-1.5 font-display text-[19px] font-semibold text-slate-300">
                    ✓ {t.correct} correct <span className="text-slate-500">·</span> {acc}% <span className="text-slate-500">·</span> {t.hardCorrect} hard
                  </div>
                </div>
                <div className="text-right">
                  <motion.div key={ownedBy(s, t.id)} initial={{ scale: 1.5, color: '#fff' }} animate={{ scale: 1, color: c.light }} className="font-display text-[58px] font-bold leading-[0.9] tabular-nums">
                    {ownedBy(s, t.id)}
                  </motion.div>
                  <div className="font-display text-[14px] font-semibold tracking-[0.2em] text-slate-400">TERRITORIES</div>
                </div>
              </div>
              <EnergyMeter value={t.energy} color={c.main} />
              <div className="flex h-[30px] flex-wrap gap-2 overflow-hidden">
                {chips.length ? chips.map((x) => (
                  <span key={x} className="rounded-lg border border-white/15 bg-white/8 px-2.5 py-0.5 font-display text-[17px] font-semibold text-slate-100">{x}</span>
                )) : <span className="font-display text-[17px] text-slate-500">No power-ups yet</span>}
              </div>
            </div>
            {active && (
              <div className="absolute bottom-0 right-0 rounded-tl-xl px-3 py-0.5 font-display text-[15px] font-bold tracking-[0.2em] text-white" style={{ background: c.main }}>
                PLAYING
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

export function ActionBar({ s, hint }: { s: GameState; hint: string }) {
  const team = s.teams[s.currentTeam];
  const c = TEAM_COLORS[s.currentTeam];
  const st = s.stage;
  const selecting = st.kind === 'select' && s.phase === 'playing';
  const picking = st.kind === 'pick';
  return (
    <div className="panel flex h-[78px] items-center justify-between gap-4 rounded-2xl px-6">
      <div className="flex min-w-0 items-center gap-4">
        <div className="h-4 w-4 shrink-0 rounded-full" style={{ background: picking ? TEAM_COLORS[st.team].main : c.main, boxShadow: `0 0 14px ${c.main}` }} />
        <div className="truncate font-display text-[26px] font-semibold text-slate-100">{hint}</div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {selecting && (
          <>
            {team.forceFields > 0 && (
              <ActBtn onClick={() => dispatch({ type: 'USE_FORCE_FIELD', sid: s.stageId })}>⬡ Use Force Field</ActBtn>
            )}
            <ActBtn disabled={team.energy < ENERGY_COST.shield} onClick={() => dispatch({ type: 'BUY_SHIELD', sid: s.stageId })}>
              ⬡ Shield <Cost n={ENERGY_COST.shield} />
            </ActBtn>
            <ActBtn disabled={team.energy < ENERGY_COST.extraTurn || team.extraTurns > 0} onClick={() => dispatch({ type: 'BUY_EXTRA_TURN', sid: s.stageId })}>
              » Extra Turn <Cost n={ENERGY_COST.extraTurn} />
            </ActBtn>
          </>
        )}
        {picking && (
          <ActBtn onClick={() => dispatch({ type: 'SKIP_PICK', sid: s.stageId })}>{st.reason === 'shield' ? 'Cancel' : 'Skip'}</ActBtn>
        )}
      </div>
    </div>
  );
}

export const Cost = ({ n }: { n: number }) => <span className="rounded-md bg-amber-300/20 px-1.5 text-amber-200">⚡{n}</span>;

export function ActBtn({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick} className="btn h-[52px] border border-white/15 bg-white/8 px-5 font-display text-[21px] text-white">
      {children}
    </button>
  );
}
