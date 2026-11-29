import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { GameState } from '../types';
import { TEAM_COLORS } from '../data/categories';
import { pickCandidates, validTargets } from '../game/reducer';
import { WORLD } from '../game/mapgen';
import { dispatch } from '../game/store';
import { GameMap, type MapMode } from './GameMap';
import { ActionBar, TeamCards, TopBar } from './Hud';
import { DifficultyPicker, PausedOverlay, QuestionOverlay, RewardReveal, SecondChanceOffer, ShowdownIntro, Toast } from './Overlays';

const PICK_TEXT: Record<string, string> = {
  hardBonus: 'Hard question bonus! Capture one more neutral territory connected to it',
  doubleCapture: 'Double Capture! Choose one more adjacent neutral territory',
  showdown: 'Showdown winner! Choose ANY neutral territory on the map',
  final: 'Final showdown winner! Choose a territory to claim',
  shield: 'Choose one of your territories to protect for one round',
};

export function GameScreen({ s, onTeacher, onMapEdit, onFullscreen }: { s: GameState; onTeacher: () => void; onMapEdit: (id: number) => void; onFullscreen: () => void }) {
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
        hint: v.neutral.length || v.attack.length ? `${team}: choose a highlighted territory to claim${v.attack.length ? ' or ⚔ challenge' : ''}` : `${team} has no available targets — teacher may skip the turn`,
      };
    }
    if (s.phase === 'final') return { mode: none, hint: 'Final Physics Showdown in progress' };
    return { mode: none, hint: 'Question in progress…' };
  }, [s, st]);

  const selected = st.kind === 'difficulty' ? st.target : st.kind === 'question' && st.target != null ? st.target : null;

  const onClick = (id: number) => {
    if (s.mapEdit) return onMapEdit(id);
    if (st.kind === 'select') dispatch({ type: 'SELECT_TERRITORY', id, sid: s.stageId });
    else if (st.kind === 'pick') dispatch({ type: 'PICK', id, sid: s.stageId });
  };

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
      <Toast s={s} />
      <AnimatePresence>
        {st.kind === 'difficulty' && <DifficultyPicker key="d" s={s} />}
        {st.kind === 'question' && <QuestionOverlay key="q" s={s} />}
        {st.kind === 'reward' && <RewardReveal key="r" s={s} />}
        {st.kind === 'showdownIntro' && <ShowdownIntro key="sh" s={s} />}
        {st.kind === 'offerSecondChance' && <SecondChanceOffer key="sc" s={s} />}
        {s.paused && <PausedOverlay key="p" s={s} />}
      </AnimatePresence>
    </div>
  );
}

function Legend() {
  return (
    <div className="pointer-events-none absolute bottom-4 left-4 flex gap-4 rounded-xl bg-black/45 px-4 py-2 font-display text-[17px] font-semibold text-slate-300 backdrop-blur">
      <span>♛ Capital (protected)</span>
      <span className="text-amber-200">◇ Special territory</span>
      <span className="text-rose-300">⚔ Can be challenged</span>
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
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="panel rounded-3xl p-8" onClick={(e) => e.stopPropagation()}>
        <div className="font-display text-[22px] tracking-[0.2em] text-slate-400">SET OWNER</div>
        <div className="font-display text-[44px] font-bold text-white">{t.name}</div>
        <div className="mt-6 flex gap-3">
          {[null, 0, 1, 2, 3].map((o) => (
            <button key={String(o)} onClick={() => { dispatch({ type: 'SET_OWNER', id, owner: o }); onClose(); }}
              className="btn rounded-xl px-6 py-4 font-display text-[26px] font-bold text-white" style={{ background: o == null ? '#334155' : TEAM_COLORS[o].main }}>
              {o == null ? 'Neutral' : TEAM_COLORS[o].name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
