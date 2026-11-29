import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import type { GameState } from '../types';
import { TEAM_COLORS } from '../data/categories';
import { GameMap } from './GameMap';
import { dispatch } from '../game/store';
import { exportResults, resultsRows } from '../game/io';

function Confetti({ colors }: { colors: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    const W = (c.width = 1920);
    const H = (c.height = 1080);
    type P = { x: number; y: number; vx: number; vy: number; r: number; w: number; h: number; c: string; s: number };
    const parts: P[] = [];
    const burst = (x: number, n: number) => {
      for (let i = 0; i < n; i++)
        parts.push({
          x, y: H + 10, vx: (Math.random() - 0.5) * 16, vy: -(16 + Math.random() * 18), r: Math.random() * Math.PI,
          w: 8 + Math.random() * 10, h: 12 + Math.random() * 14, c: colors[i % colors.length], s: (Math.random() - 0.5) * 0.3,
        });
    };
    const rain = () => {
      for (let i = 0; i < 6; i++)
        parts.push({ x: Math.random() * W, y: -20, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, r: 0, w: 8 + Math.random() * 8, h: 12 + Math.random() * 10, c: colors[i % colors.length], s: (Math.random() - 0.5) * 0.25 });
    };
    burst(300, 140); burst(1620, 140);
    const t2 = setTimeout(() => { burst(960, 200); }, 700);
    let frame = 0;
    let raf = 0;
    const loop = () => {
      frame++;
      if (frame < 60 * 14 && frame % 4 === 0) rain();
      ctx.clearRect(0, 0, W, H);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vy += 0.35; p.vx *= 0.99; p.vy = Math.min(p.vy, 6 + (p.w % 3));
        p.x += p.vx + Math.sin(frame / 20 + i) * 0.8; p.y += p.vy; p.r += p.s;
        if (p.y > H + 40) { parts.splice(i, 1); continue; }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, Math.cos(frame / 8 + i));
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => { cancelAnimationFrame(raf); clearTimeout(t2); };
  }, [colors]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 z-20 h-full w-full" />;
}

function Trophy({ color }: { color: string }) {
  return (
    <motion.svg viewBox="0 0 200 220" className="h-[260px] w-[240px]" initial={{ y: 80, scale: 0.4, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 80, damping: 10, delay: 0.3 }}>
      <defs>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff7c2" />
          <stop offset="40%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="shine" x1="0" x2="1">
          <stop offset="0" stopColor="rgba(255,255,255,0)" />
          <stop offset="0.5" stopColor="rgba(255,255,255,0.85)" />
          <stop offset="1" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <clipPath id="cup"><path d="M50 20 H150 V70 Q150 130 100 140 Q50 130 50 70 Z" /></clipPath>
      </defs>
      <circle cx="100" cy="80" r="95" fill={color} opacity="0.18" />
      <path d="M50 35 H22 Q18 85 62 100" fill="none" stroke="url(#gold)" strokeWidth="10" />
      <path d="M150 35 H178 Q182 85 138 100" fill="none" stroke="url(#gold)" strokeWidth="10" />
      <path d="M50 20 H150 V70 Q150 130 100 140 Q50 130 50 70 Z" fill="url(#gold)" />
      <g clipPath="url(#cup)">
        <motion.rect y="0" width="40" height="160" fill="url(#shine)" initial={{ x: -60 }} animate={{ x: 220 }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.5, delay: 1 }} transform="skewX(-20)" />
      </g>
      <rect x="88" y="138" width="24" height="30" fill="url(#gold)" />
      <rect x="60" y="166" width="80" height="16" rx="4" fill="url(#gold)" />
      <rect x="48" y="182" width="104" height="26" rx="6" fill="#1e293b" stroke="url(#gold)" strokeWidth="3" />
      <path d="M100 40 l8 17 18 2 -13 12 4 18 -17 -9 -17 9 4 -18 -13 -12 18 -2 z" fill="#fff8" />
    </motion.svg>
  );
}

export function VictoryScreen({ s }: { s: GameState }) {
  const w = s.winner ?? s.ranking[0];
  const c = TEAM_COLORS[w];
  const rows = resultsRows(s);
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ background: `radial-gradient(1200px 800px at 50% 10%, ${c.main}40, #050a1c 65%)` }}>
      <Confetti colors={[c.main, c.light, '#facc15', '#ffffff', '#a78bfa']} />
      {/* rays */}
      <motion.div className="absolute left-1/2 top-[220px] h-[1600px] w-[1600px] -translate-x-1/2 -translate-y-1/2 opacity-30"
        style={{ background: `repeating-conic-gradient(from 0deg, ${c.main}55 0deg 6deg, transparent 6deg 18deg)`, maskImage: 'radial-gradient(circle, black 10%, transparent 60%)' }}
        animate={{ rotate: 360 }} transition={{ duration: 90, repeat: Infinity, ease: 'linear' }} />
      <div className="relative z-10 flex h-full flex-col items-center px-14 pt-6">
        <Trophy color={c.main} />
        <motion.div initial={{ opacity: 0, letterSpacing: '1em' }} animate={{ opacity: 1, letterSpacing: '0.45em' }} transition={{ delay: 0.8, duration: 1 }} className="font-display text-[30px] font-semibold text-amber-200">
          CHAMPIONS OF PHYSICS CONQUEST
        </motion.div>
        <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', delay: 1.1, stiffness: 120 }}
          className="font-display text-[110px] font-bold uppercase leading-none" style={{ color: c.light, textShadow: `0 0 50px ${c.main}` }}>
          {s.teams[w].name}
        </motion.div>

        <div className="mt-6 flex w-full flex-1 gap-8 pb-8">
          <motion.div initial={{ x: -80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 1.6 }} className="panel w-[720px] shrink-0 overflow-hidden rounded-3xl">
            <div className="px-6 pt-4 font-display text-[22px] font-semibold tracking-[0.25em] text-slate-400">FINAL MAP</div>
            <div className="h-[440px] p-3"><GameMap state={s} mode={{ neutral: [], attack: [], pick: [], teamColor: null }} selected={null} interactive={false} showLabels={false} compact /></div>
          </motion.div>
          <motion.div initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 1.8 }} className="panel flex flex-1 flex-col rounded-3xl p-6">
            <div className="grid grid-cols-[96px_1fr_150px_120px_210px_90px] gap-3 px-3 font-display text-[19px] font-semibold tracking-[0.15em] text-slate-400">
              <div>RANK</div><div>TEAM</div><div className="text-right">TERRITORIES</div><div className="text-right">CORRECT</div><div>ACCURACY</div><div className="text-right">HARD ✓</div>
            </div>
            <div className="mt-2 flex flex-col gap-2.5">
              {rows.map((r, i) => {
                const id = s.ranking[i];
                const tc = TEAM_COLORS[id];
                return (
                  <motion.div key={id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2 + i * 0.15 }}
                    className="grid grid-cols-[96px_1fr_150px_120px_210px_90px] items-center gap-3 rounded-2xl px-3 py-3"
                    style={{ background: i === 0 ? `linear-gradient(90deg, ${tc.main}44, transparent)` : 'rgba(255,255,255,0.03)', border: `1px solid ${i === 0 ? tc.main : 'rgba(255,255,255,0.06)'}` }}>
                    <div className="font-display text-[44px] font-bold" style={{ color: i === 0 ? '#facc15' : '#cbd5e1' }}>{['1st', '2nd', '3rd', '4th'][i]}</div>
                    <div className="truncate font-display text-[34px] font-bold uppercase" style={{ color: tc.light }}>{r.team}</div>
                    <div className="text-right font-display text-[46px] font-bold text-white">{r.territories}</div>
                    <div className="text-right font-display text-[38px] font-semibold text-slate-200">{r.correct}<span className="text-[24px] text-slate-500">/{r.attempted}</span></div>
                    <div className="flex items-center gap-3">
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/10">
                        <motion.div className="h-full rounded-full" style={{ background: tc.main }} initial={{ width: 0 }} animate={{ width: `${r.accuracy}%` }} transition={{ delay: 2.3 + i * 0.15, duration: 1 }} />
                      </div>
                      <span className="w-[64px] text-right font-display text-[28px] font-bold text-white">{r.accuracy}%</span>
                    </div>
                    <div className="text-right font-display text-[34px] font-semibold text-slate-200">{r.hardCorrect}</div>
                  </motion.div>
                );
              })}
            </div>
            <div className="mt-auto flex items-center gap-3 pt-4">
              <span className="text-[19px] text-slate-400">{s.regularTurns} turns · {s.showdownsHeld} showdowns</span>
              <button onClick={() => exportResults(s, 'csv')} className="btn ml-auto rounded-xl border border-white/15 bg-white/5 px-5 py-3 font-display text-[22px] text-white">⇩ Export CSV</button>
              <button onClick={() => exportResults(s, 'json')} className="btn rounded-xl border border-white/15 bg-white/5 px-5 py-3 font-display text-[22px] text-white">⇩ Export JSON</button>
              <button onClick={() => confirm('Start a new competition? Current results will be cleared (export them first).') && dispatch({ type: 'NEW_GAME_SAME_SETTINGS' })} className="btn rounded-xl bg-sky-500 px-6 py-3 font-display text-[22px] font-bold text-white">New competition</button>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
