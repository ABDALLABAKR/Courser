import { motion } from 'framer-motion';
import type { CategoryId, Difficulty, GameState, Settings } from '../types';
import { CATEGORIES, DIFFICULTY_INFO, TEAM_COLORS } from '../data/categories';
import { dispatch } from '../game/store';
import { useQuestions } from '../game/library';
import { Logo } from './Hud';
import { unlockAudio } from '../game/sound';
import { fmt, remaining } from '../game/timer';
import { useNow } from '../hooks/useNow';

const set = (settings: Partial<Settings>) => dispatch({ type: 'SET_SETTINGS', settings });

export function SetupScreen({ s, onEditor }: { s: GameState; onEditor: () => void }) {
  const questions = useQuestions();
  const st = s.settings;
  const enabled = new Set(st.enabledCategories);
  const count = (c: CategoryId, d?: Difficulty) => questions.filter((q) => q.category === c && (!d || q.difficulty === d)).length;
  const totalEnabled = questions.filter((q) => enabled.has(q.category)).length;
  const toggle = (c: CategoryId) => {
    const next = enabled.has(c) ? st.enabledCategories.filter((x) => x !== c) : [...st.enabledCategories, c];
    if (next.length) set({ enabledCategories: next });
  };
  const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(v) || min)));

  return (
    <div className="relative h-full w-full bg-lab grid-lines compact:h-auto compact:min-h-full">
      <FloatingFormulas />
      <div className="relative flex h-full flex-col px-16 py-10 compact:h-auto compact:px-4 compact:pb-[max(20px,env(safe-area-inset-bottom))] compact:pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <Logo size={1.25} />
          <div className="text-right font-display text-[22px] font-semibold tracking-[0.25em] text-slate-400 compact:hidden">GRADE 11 PHYSICS · CHAPTERS 1–3</div>
        </div>

        <div className="mt-10 grid flex-1 grid-cols-[1fr_1.25fr_1fr] gap-8 compact:mt-5 compact:grid-cols-1 compact:gap-4">
          {/* Teams */}
          <section className="panel flex flex-col rounded-3xl p-8 compact:rounded-2xl compact:p-4">
            <H>Teams</H>
            <div className="mt-6 flex flex-col gap-5 compact:mt-3 compact:gap-3">
              {st.teamNames.map((n, i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="h-[64px] w-[14px] rounded-full compact:h-[48px] compact:w-[8px]" style={{ background: TEAM_COLORS[i].main, boxShadow: `0 0 16px ${TEAM_COLORS[i].glow}` }} />
                  <div className="flex-1">
                    <div className="font-display text-[16px] font-semibold tracking-[0.25em] text-slate-400 compact:text-[11px]">{TEAM_COLORS[i].name.toUpperCase()} · CORNER {['NW', 'NE', 'SW', 'SE'][i]}</div>
                    <input
                      value={n}
                      maxLength={22}
                      onChange={(e) => set({ teamNames: st.teamNames.map((x, j) => (j === i ? e.target.value : x)) })}
                      onBlur={(e) => !e.target.value.trim() && set({ teamNames: st.teamNames.map((x, j) => (j === i ? `${TEAM_COLORS[i].name} Team` : x)) })}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 font-display text-[30px] font-bold text-white outline-none focus:border-sky-400 compact:px-3 compact:py-1.5 compact:text-[20px]"
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-auto pt-6 text-[19px] leading-relaxed text-slate-400 compact:pt-3 compact:text-[14px]">
              Each team starts with two territories in its own corner, including a protected capital. Turn order: Red → Blue → Green → Yellow.
            </p>
          </section>

          {/* Categories */}
          <section className="panel flex flex-col rounded-3xl p-8 compact:rounded-2xl compact:p-4">
            <div className="flex items-baseline justify-between">
              <H>Question categories</H>
              <span className="font-display text-[20px] text-slate-400 compact:text-[13px]">{totalEnabled} questions active</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 compact:mt-3 compact:grid-cols-1 compact:gap-2">
              {CATEGORIES.map((c) => {
                const on = enabled.has(c.id);
                return (
                  <button key={c.id} onClick={() => toggle(c.id)} className={`btn !justify-start rounded-2xl border-2 px-4 py-3 text-left ${on ? 'border-sky-400/70 bg-sky-400/10' : 'border-white/10 bg-white/[0.02] opacity-60'}`}>
                    <span className={`flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl font-mono text-[18px] font-bold ${on ? 'bg-sky-400 text-sky-950' : 'bg-white/10 text-slate-300'}`}>{c.icon}</span>
                    <span className="min-w-0">
                      <span className="block font-display text-[22px] font-bold leading-tight text-white compact:text-[17px]"><span className="mr-1.5 font-mono text-[16px] text-sky-300/80">{c.section}</span>{c.name}</span>
                      <span className="block font-mono text-[15px] text-slate-400">
                        {(['easy', 'moderate', 'hard'] as Difficulty[]).map((d) => (
                          <span key={d} style={{ color: DIFFICULTY_INFO[d].color }} className="mr-2">{d[0].toUpperCase()}{count(c.id, d)}</span>
                        ))}
                      </span>
                    </span>
                    <span className="ml-auto text-[26px]">{on ? '✓' : ''}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-auto flex gap-3 pt-5 compact:flex-wrap compact:pt-3">
              <button onClick={() => set({ enabledCategories: CATEGORIES.map((c) => c.id) })} className="btn rounded-xl border border-white/15 px-5 py-2.5 font-display text-[20px] text-slate-200 compact:text-[15px]">Select all</button>
              <button onClick={onEditor} className="btn ml-auto rounded-xl border border-sky-400/50 bg-sky-400/10 px-5 py-2.5 font-display text-[20px] font-semibold text-sky-100">✎ Question editor & import</button>
            </div>
          </section>

          {/* Settings */}
          <section className="panel flex flex-col rounded-3xl p-8 compact:rounded-2xl compact:p-4">
            <H>Session</H>
            <div className="mt-5 flex flex-col gap-4 compact:mt-3 compact:gap-3">
              <Row label="Setup & instructions (min)"><NumIn value={st.setupMinutes} onChange={(v) => set({ setupMinutes: num(v, 1, 15) })} /></Row>
              <Row label="Main competition (min)"><NumIn value={st.mainMinutes} onChange={(v) => set({ mainMinutes: num(v, 1, 90) })} /></Row>
              <Row label="Misconception Storm every … turns"><NumIn value={st.showdownEvery} onChange={(v) => set({ showdownEvery: num(v, 0, 40) })} /></Row>
              <Row label="Special territories"><NumIn value={st.specialCount} onChange={(v) => set({ specialCount: num(v, 0, 12) })} /></Row>
              <div className="mt-1 font-display text-[18px] font-semibold tracking-[0.2em] text-slate-400 compact:text-[12px]">QUESTION TIMERS (SECONDS)</div>
              <div className="grid grid-cols-3 gap-3">
                {(['easy', 'moderate', 'hard'] as Difficulty[]).map((d) => (
                  <label key={d} className="rounded-xl border border-white/10 bg-black/20 p-3 text-center">
                    <div className="font-display text-[20px] font-bold compact:text-[15px]" style={{ color: DIFFICULTY_INFO[d].color }}>{DIFFICULTY_INFO[d].label}</div>
                    <NumIn value={st.times[d]} onChange={(v) => set({ times: { ...st.times, [d]: num(v, 5, 300) } })} />
                  </label>
                ))}
              </div>
              <Row label="Sound effects">
                <button onClick={() => dispatch({ type: 'TOGGLE_SOUND' })} className={`btn w-[110px] rounded-xl py-2 font-display text-[22px] font-bold ${st.sound ? 'bg-emerald-500 text-emerald-950' : 'bg-white/10 text-slate-300'}`}>
                  {st.sound ? 'ON' : 'OFF'}
                </button>
              </Row>
            </div>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => { unlockAudio(); dispatch({ type: 'GO_INSTRUCTIONS' }); }}
              className="mt-auto rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 py-5 font-display text-[36px] font-bold tracking-wider text-white compact:mt-5 compact:py-3 compact:text-[24px] shadow-[0_0_50px_rgba(99,102,241,0.55)]"
            >
              CONTINUE →
            </motion.button>
          </section>
        </div>
      </div>
    </div>
  );
}

const H = ({ children }: { children: React.ReactNode }) => (
  <h2 className="font-display text-[34px] font-bold uppercase tracking-[0.12em] text-white compact:text-[22px]">{children}</h2>
);
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-[21px] text-slate-200 compact:text-[15px]">{label}</span>
    {children}
  </div>
);
function NumIn({ value, onChange }: { value: number; onChange: (v: string) => void }) {
  return (
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-[110px] rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center font-mono text-[24px] text-white outline-none focus:border-sky-400 compact:w-[76px] compact:py-1.5 compact:text-[17px]"
    />
  );
}

export function FloatingFormulas() {
  const items = ['F = ma', 'p = mv', 'E = ½mv²', 'P = W/t', 'ρ = m/V', 'v = u + at', 'P = F/A', 'W = Fd', 'Eₚ = mgh', 'F = kx', 's = ut + ½at²', 'v² = u² + 2as'];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {items.map((t, i) => (
        <div
          key={t}
          className="float-y absolute font-mono italic text-sky-200/[0.07]"
          style={{ left: `${(i * 37) % 92}%`, top: `${(i * 53) % 88 + 4}%`, fontSize: 28 + ((i * 13) % 40), animationDelay: `${i * 0.7}s` }}
        >
          {t}
        </div>
      ))}
    </div>
  );
}

export function InstructionsScreen({ s }: { s: GameState }) {
  const now = useNow(500);
  const rem = remaining(s.setupClock, now);
  const rules = [
    { icon: '◎', title: 'Expand', text: 'On your turn pick a territory bordering yours and tap your answer. It is marked instantly: correct claims the territory, wrong leaves it neutral.' },
    { icon: '⚔', title: 'Challenge', text: 'Attack a rival\'s border territory: answer correctly, then the defenders get their own question. If they miss, the territory is yours. Capitals are protected.' },
    { icon: '⚡', title: 'Difficulty & Energy', text: 'Each territory has a fixed difficulty: ● easy near home, ●● moderate, ●●● hard in the centre. Moderate: +1 energy. Hard: +2 energy and a bonus territory. Spend energy on time, new questions, shields or extra turns.' },
    { icon: '?', title: 'Special Territories', text: 'Glowing ◇ territories hide rewards: Double Capture, Force Field, Time Bonus, Energy Boost, Second Chance, Extra Turn or a Mystery.' },
    { icon: '⛈', title: 'Misconception Storm', text: `Every ${s.settings.showdownEvery} turns a storm hits the leading team. They answer one question: right = keep the territory +2 energy, wrong = it turns neutral.` },
    { icon: '♛', title: 'Golden Finish', text: 'When time is up, each team gets one Golden Question to claim any territory. Most territories wins; ties go to most correct answers, then sudden death.' },
  ];
  return (
    <div className="relative h-full w-full bg-lab grid-lines compact:h-auto compact:min-h-full">
      <FloatingFormulas />
      <div className="relative flex h-full flex-col px-16 py-10 compact:h-auto compact:px-4 compact:pb-[max(20px,env(safe-area-inset-bottom))] compact:pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <Logo size={1.1} />
          <div className="text-right">
            <div className="font-display text-[18px] font-semibold tracking-[0.25em] text-slate-400 compact:text-[10px]">SETUP & INSTRUCTIONS</div>
            <div className={`font-mono text-[56px] font-bold leading-none compact:text-[28px] ${rem === 0 ? 'text-amber-300 pulse-op' : 'text-white'}`}>{fmt(rem)}</div>
          </div>
        </div>
        <div className="mt-6 flex gap-4 compact:mt-4 compact:grid compact:grid-cols-2 compact:gap-2">
          {s.teams.map((t) => (
            <motion.div key={t.id} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: t.id * 0.1 }} className="flex flex-1 items-center gap-4 rounded-2xl px-6 py-4 compact:gap-2 compact:rounded-xl compact:px-3 compact:py-2" style={{ background: `linear-gradient(90deg, ${TEAM_COLORS[t.id].dark}, transparent)`, border: `1px solid ${TEAM_COLORS[t.id].main}66` }}>
              <div className="h-10 w-10 rounded-full compact:h-5 compact:w-5 compact:shrink-0" style={{ background: TEAM_COLORS[t.id].main, boxShadow: `0 0 20px ${TEAM_COLORS[t.id].glow}` }} />
              <div className="font-display text-[34px] font-bold uppercase text-white compact:truncate compact:text-[16px]">{t.name}</div>
            </motion.div>
          ))}
        </div>
        <div className="mt-8 grid flex-1 grid-cols-3 gap-6 compact:mt-4 compact:grid-cols-1 compact:gap-3">
          {rules.map((r, i) => (
            <motion.div key={r.title} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 + i * 0.08 }} className="panel rounded-3xl p-8 compact:rounded-2xl compact:p-4">
              <div className="flex items-center gap-4">
                <div className="flex h-[64px] w-[64px] items-center justify-center rounded-2xl bg-sky-400/15 font-display text-[38px] font-bold text-sky-200 compact:h-10 compact:w-10 compact:rounded-xl compact:text-[22px]">{r.icon}</div>
                <div className="font-display text-[40px] font-bold text-white compact:text-[22px]">{r.title}</div>
              </div>
              <p className="mt-4 text-[25px] leading-snug text-slate-200 compact:mt-2 compact:text-[15px]">{r.text}</p>
            </motion.div>
          ))}
        </div>
        <div className="mt-8 flex items-center justify-between compact:mt-5 compact:flex-col-reverse compact:items-stretch compact:gap-3">
          <button onClick={() => dispatch({ type: 'BACK_TO_SETUP' })} className="btn rounded-xl border border-white/15 px-6 py-3 font-display text-[24px] text-slate-200 compact:text-[16px]">← Back to setup</button>
          <div className="text-[22px] text-slate-400 compact:text-center compact:text-[13px]">Timeline: {s.settings.mainMinutes} min competition · Golden Question round · results</div>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            animate={{ boxShadow: ['0 0 30px rgba(16,185,129,0.4)', '0 0 70px rgba(16,185,129,0.8)', '0 0 30px rgba(16,185,129,0.4)'] }}
            transition={{ duration: 2, repeat: Infinity }}
            onClick={() => { unlockAudio(); dispatch({ type: 'START_GAME' }); }}
            className="rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-14 py-5 font-display text-[40px] font-bold tracking-wider text-white compact:px-4 compact:py-3 compact:text-[24px]"
          >
            ▶ BEGIN COMPETITION
          </motion.button>
        </div>
      </div>
    </div>
  );
}
