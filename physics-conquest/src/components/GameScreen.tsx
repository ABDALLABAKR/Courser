import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { GameState } from '../types';
import { TEAM_COLORS } from '../data/categories';
import { pickCandidates, validTargets } from '../game/reducer';
import { WORLD } from '../game/mapgen';
import { dispatch } from '../game/store';
import { GameMap, type MapMode } from './GameMap';
import { ActionBar, Cost, TeamCards, TopBar } from './Hud';
import { ENERGY_COST, ownedBy, standings } from '../game/reducer';
import { fmt, remaining } from '../game/timer';
import { useNow } from '../hooks/useNow';
import { EventIntro, PausedOverlay, QuestionOverlay, RewardReveal, SecondChanceOffer, Toast } from './Overlays';

const PICK_TEXT: Record<string, string> = {
  hardBonus: 'Hard question bonus! Capture one more neutral territory connected to it',
  doubleCapture: 'Double Capture! Choose one more adjacent neutral territory',
  golden: 'Golden Question answered! Choose any territory to claim',
  shield: 'Choose one of your territories to protect for one round',
};

function useMapMode(s: GameState) {
  const st = s.stage;
  const { mode, hint } = useMemo(() => {
    const none: MapMode = { neutral: [], attack: [], pick: [], teamColor: null };
    if (s.mapEdit) return { mode: none, hint: 'MAP EDIT MODE — click any territory to change its owner' };
    if (st.kind === 'pick') {
      const pick = pickCandidates(s, st.reason, st.team, st.anchor);
      return { mode: { ...none, pick, teamColor: TEAM_COLORS[st.team].light }, hint: `${s.teams[st.team].name}: ${PICK_TEXT[st.reason]}` };
    }
    if (st.kind === 'select' && s.phase === 'playing') {
      const v = validTargets(s, s.currentTeam);
      const team = s.teams[s.currentTeam].name;
      return {
        mode: { neutral: v.neutral, attack: v.attack, pick: [], teamColor: TEAM_COLORS[s.currentTeam].light },
        hint: v.neutral.length || v.attack.length ? `${team}: choose a highlighted territory to claim${v.attack.length ? ' or ⚔ attack' : ''}` : `${team} has no available targets — teacher may skip the turn`,
      };
    }
    if (s.phase === 'final') return { mode: none, hint: s.tie ? 'Sudden-death tie-breaker in progress' : 'Final round: Golden Questions' };
    return { mode: none, hint: 'Question in progress…' };
  }, [s, st]);
  const selected = st.kind === 'question' && st.target != null ? st.target : st.kind === 'intro' ? st.territory : null;
  const onClick = (id: number, onMapEdit: (id: number) => void) => {
    if (s.mapEdit) return onMapEdit(id);
    if (st.kind === 'select') dispatch({ type: 'SELECT_TERRITORY', id, sid: s.stageId });
    else if (st.kind === 'pick') dispatch({ type: 'PICK', id, sid: s.stageId });
  };
  return { mode, hint, selected, onClick };
}

export function GameScreen({ s, onTeacher, onMapEdit, onFullscreen }: { s: GameState; onTeacher: () => void; onMapEdit: (id: number) => void; onFullscreen: () => void }) {
  const { mode, hint, selected, onClick: click } = useMapMode(s);
  const onClick = (id: number) => click(id, onMapEdit);

  return (
    <div className="relative h-full w-full bg-lab">
      <TopBar s={s} onTeacher={onTeacher} onFullscreen={onFullscreen} />
      <div className="flex gap-6 px-6" style={{ height: 1080 - 110 - 20 }}>
        <div className="flex w-[1338px] shrink-0 flex-col gap-3">
          <div className="relative h-[856px] overflow-hidden rounded-3xl border border-sky-300/15 shadow-[0_20px_80px_rgba(0,0,0,0.5)]">
            <GameMap state={s} mode={mode} selected={selected} onClick={onClick} interactive={!s.paused} />
            {s.mapEdit && <div className="pointer-events-none absolute inset-0 rounded-3xl border-4 border-dashed border-amber-300/70" />}
            <Legend />
          </div>
          <ActionBar s={s} hint={hint} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <TeamCards s={s} />
          <RecentLog s={s} />
        </div>
      </div>
      <GameOverlays s={s} />
    </div>
  );
}

function GameOverlays({ s }: { s: GameState }) {
  const st = s.stage;
  return (
    <>
      <Toast s={s} />
      <AnimatePresence>
        {st.kind === 'question' && <QuestionOverlay key="q" s={s} />}
        {st.kind === 'reward' && <RewardReveal key="r" s={s} />}
        {st.kind === 'intro' && <EventIntro key="in" s={s} />}
        {st.kind === 'offerSecondChance' && <SecondChanceOffer key="sc" s={s} />}
        {s.paused && <PausedOverlay key="p" s={s} />}
      </AnimatePresence>
    </>
  );
}

function Legend() {
  return (
    <div className="pointer-events-none absolute bottom-4 left-4 flex gap-4 rounded-xl bg-black/45 px-4 py-2 font-display text-[17px] font-semibold text-slate-300 backdrop-blur">
      <span><span className="text-emerald-400">●</span> easy <span className="text-amber-400">●●</span> moderate <span className="text-rose-400">●●●</span> hard</span>
      <span>♛ Capital</span>
      <span className="text-amber-200">◇ Special</span>
      <span className="text-rose-300">⚔ Attack</span>
      <span className="text-sky-200">⬡ Shielded</span>
    </div>
  );
}

function RecentLog({ s }: { s: GameState }) {
  return (
    <div className="panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl px-5 py-3">
      <div className="font-display text-[15px] font-semibold tracking-[0.25em] text-slate-400">BATTLE LOG</div>
      <div className="mt-1 flex flex-col gap-1 overflow-hidden">
        <AnimatePresence initial={false}>
          {s.log.slice(0, 3).map((l) => (
            <motion.div key={l.t + l.text} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="truncate font-display text-[19px] font-semibold" style={{ color: l.team != null ? TEAM_COLORS[l.team].light : '#cbd5e1' }}>
              ▸ {l.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function OwnerPopover({ id, onClose }: { id: number; onClose: () => void }) {
  const t = WORLD.territories[id];
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 compact:fixed compact:p-3" onClick={onClose}>
      <div className="panel rounded-3xl p-8 compact:w-full compact:rounded-2xl compact:p-5" onClick={(e) => e.stopPropagation()}>
        <div className="font-display text-[22px] tracking-[0.2em] text-slate-400">SET OWNER</div>
        <div className="font-display text-[44px] font-bold text-white compact:text-[26px]">{t.name}</div>
        <div className="mt-6 flex gap-3 compact:mt-4 compact:flex-wrap compact:gap-2">
          {[null, 0, 1, 2, 3].map((o) => (
            <button key={String(o)} onClick={() => { dispatch({ type: 'SET_OWNER', id, owner: o }); onClose(); }}
              className="btn rounded-xl px-6 py-4 font-display text-[26px] font-bold text-white compact:flex-1 compact:px-3 compact:py-2.5 compact:text-[17px]" style={{ background: o == null ? '#334155' : TEAM_COLORS[o].main }}>
              {o == null ? 'Neutral' : TEAM_COLORS[o].name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── phone layout ───────────────────────── */

export function MobileGameScreen({ s, onTeacher, onMapEdit }: { s: GameState; onTeacher: () => void; onMapEdit: (id: number) => void }) {
  const { mode, hint, selected, onClick } = useMapMode(s);
  const [zoom, setZoom] = useState(false);
  return (
    <div className="flex min-h-full flex-col bg-lab">
      <MobileTopBar s={s} onTeacher={onTeacher} />
      <div className="flex flex-1 flex-col gap-3 px-3 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 landscape:flex-row">
        <div className="flex min-w-0 flex-col gap-2 landscape:w-[58%]">
          <div className={`relative overflow-auto rounded-2xl border border-sky-300/15 ${zoom ? 'max-h-[62vh] landscape:max-h-[70vh]' : ''}`}>
            <div className="aspect-[14/9]" style={{ width: zoom ? '230%' : '100%' }}>
              <GameMap state={s} mode={mode} selected={selected} onClick={(id) => onClick(id, onMapEdit)} interactive={!s.paused} showLabels={zoom} compact={!zoom} />
            </div>
            {s.mapEdit && <div className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-dashed border-amber-300/70" />}
          </div>
          <div className="flex items-center justify-between gap-2 text-[12px] text-slate-400">
            <span className="min-w-0 truncate"><span className="text-emerald-400">●</span> easy <span className="text-amber-400">●●</span> mod. <span className="text-rose-400">●●●</span> hard · <span className="text-amber-200">◇ special</span></span>
            <button onClick={() => setZoom((z) => !z)} className="btn shrink-0 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-[13px] text-white">
              {zoom ? '⤡ Fit map' : '⤢ Zoom & names'}
            </button>
          </div>
          <MobileActions s={s} hint={hint} />
        </div>
        <div className="flex min-w-0 flex-col gap-2 landscape:flex-1">
          <MobileTeams s={s} />
          {s.log.length > 0 && (
            <div className="panel rounded-xl px-3 py-2 text-[13px]">
              {s.log.slice(0, 3).map((l) => (
                <div key={l.t + l.text} className="truncate font-semibold" style={{ color: l.team != null ? TEAM_COLORS[l.team].light : '#cbd5e1' }}>▸ {l.text}</div>
              ))}
            </div>
          )}
        </div>
      </div>
      <GameOverlays s={s} />
    </div>
  );
}

function MobileTopBar({ s, onTeacher }: { s: GameState; onTeacher: () => void }) {
  const now = useNow(500);
  const isFinal = s.phase === 'final';
  const rem = remaining(s.mainClock, now);
  const c = TEAM_COLORS[s.currentTeam];
  const every = s.settings.showdownEvery;
  const toShowdown = every > 0 ? every - (s.regularTurns % every) : null;
  return (
    <div className="sticky top-0 z-20 border-b border-white/10 bg-[#050a1c]/92 pt-[env(safe-area-inset-top,0px)] backdrop-blur">
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-1.5" style={{ background: isFinal ? 'linear-gradient(90deg,#92400e,#d97706)' : `linear-gradient(90deg, ${c.dark}, ${c.main}bb)` }}>
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-white pulse-op" />
          <span className="min-w-0 truncate font-display text-[19px] font-bold uppercase leading-tight text-white">
            {isFinal ? `★ ${s.tie ? 'Sudden death' : 'Final round'} · ${s.teams[s.currentTeam].name}` : s.teams[s.currentTeam].name}
          </span>
        </div>
        <div className="text-right leading-none">
          <div className={`font-mono text-[22px] font-bold tabular-nums ${rem < 60_000 ? 'text-rose-400' : 'text-white'}`}>{fmt(rem)}</div>
          <div className="mt-0.5 text-[10px] tracking-wider text-slate-400">
            {isFinal ? 'FINAL' : `R${Math.floor(s.regularTurns / 4) + 1} · T${s.regularTurns + 1}${toShowdown != null ? ` · ⛈${toShowdown}` : ''}`}
          </div>
        </div>
        <button aria-label={s.paused ? 'Resume' : 'Pause'} onClick={() => dispatch({ type: s.paused ? 'RESUME' : 'PAUSE' })} className="btn h-10 w-10 shrink-0 rounded-xl border border-white/15 bg-white/5 text-white">{s.paused ? '▶' : '❚❚'}</button>
        <button aria-label="Teacher panel" onClick={onTeacher} className="btn h-10 w-10 shrink-0 rounded-xl border border-white/15 bg-white/5 text-white">☰</button>
      </div>
      {s.endRequested && !isFinal && <div className="bg-amber-500/15 px-3 py-1 text-center text-[12px] font-semibold text-amber-200">Time is up: finish this round, then the Golden Questions begin</div>}
    </div>
  );
}

function MobileActions({ s, hint }: { s: GameState; hint: string }) {
  const st = s.stage;
  const team = s.teams[s.currentTeam];
  const selecting = st.kind === 'select' && s.phase === 'playing';
  const picking = st.kind === 'pick';
  return (
    <div className="panel flex flex-col gap-2 rounded-xl p-3">
      <div className="text-[15px] font-semibold leading-snug text-slate-100">{hint}</div>
      {(selecting || picking) && (
        <div className="flex flex-wrap gap-2">
          {selecting && team.forceFields > 0 && <MBtn onClick={() => dispatch({ type: 'USE_FORCE_FIELD', sid: s.stageId })}>⬡ Use Force Field</MBtn>}
          {selecting && <MBtn disabled={team.energy < ENERGY_COST.shield} onClick={() => dispatch({ type: 'BUY_SHIELD', sid: s.stageId })}>⬡ Shield <Cost n={ENERGY_COST.shield} /></MBtn>}
          {selecting && <MBtn disabled={team.energy < ENERGY_COST.extraTurn || team.extraTurns > 0} onClick={() => dispatch({ type: 'BUY_EXTRA_TURN', sid: s.stageId })}>» Extra turn <Cost n={ENERGY_COST.extraTurn} /></MBtn>}
          {picking && <MBtn onClick={() => dispatch({ type: 'SKIP_PICK', sid: s.stageId })}>{st.reason === 'shield' ? 'Cancel' : 'Skip'}</MBtn>}
        </div>
      )}
    </div>
  );
}

function MBtn({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button disabled={disabled} onClick={onClick} className="btn rounded-lg border border-white/15 bg-white/8 px-3 py-2 text-[14px] text-white">{children}</button>;
}

function MobileTeams({ s }: { s: GameState }) {
  const order = standings(s);
  return (
    <div className="grid grid-cols-2 gap-2">
      {s.teams.map((t) => {
        const c = TEAM_COLORS[t.id];
        const active = s.phase === 'playing' && s.currentTeam === t.id;
        const rank = order.indexOf(t.id) + 1;
        const chips = [t.forceFields && `⬡${t.forceFields}`, t.secondChances && `↻${t.secondChances}`, t.timeBonus && `⧗+${t.timeBonus}s`, t.extraTurns && `»${t.extraTurns}`].filter(Boolean) as string[];
        return (
          <div key={t.id} className="panel relative overflow-hidden rounded-xl py-2 pl-3.5 pr-2.5"
            style={{ boxShadow: active ? `0 0 0 2px ${c.main}, 0 0 20px ${c.glow}` : undefined }}>
            <div className="absolute inset-y-0 left-0 w-[5px]" style={{ background: c.main }} />
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0">
                <div className="truncate font-display text-[16px] font-bold uppercase leading-tight" style={{ color: c.light }}>
                  <span className="mr-1 text-[12px] text-slate-400">#{rank}</span>{t.name}
                </div>
                <div className="text-[12px] text-slate-300">✓{t.correct}/{t.attempted} · <span className="text-amber-200">⚡{t.energy}</span></div>
              </div>
              <div className="font-display text-[30px] font-bold leading-none tabular-nums" style={{ color: c.light }}>{ownedBy(s, t.id)}</div>
            </div>
            <div className="mt-1.5 flex gap-[2px]">
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} className="h-[5px] flex-1 rounded-[1px]" style={{ background: i < Math.min(t.energy, 10) ? c.main : 'rgba(255,255,255,0.08)' }} />
              ))}
            </div>
            <div className="mt-1 h-[16px] truncate text-[11px] text-slate-300">{chips.length ? chips.join('  ') : active ? 'Playing now' : ''}</div>
          </div>
        );
      })}
    </div>
  );
}
