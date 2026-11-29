import { memo, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { WORLD, MAP_W, MAP_H } from '../game/mapgen';
import { TEAM_COLORS } from '../data/categories';
import type { GameState } from '../types';
import { isShielded } from '../game/reducer';

const NEUTRAL = '#1c2747';
const NEUTRAL_HOVER = '#2a3a66';

export type MapMode = { neutral: number[]; attack: number[]; pick: number[]; teamColor: string | null };

interface Props {
  state: GameState;
  mode: MapMode;
  selected: number | null;
  onClick?: (id: number) => void;
  interactive?: boolean;
  showLabels?: boolean;
  compact?: boolean;
}

const FORMULAS = [
  { t: 'F = ma', x: 40, y: 30 }, { t: 'p = mv', x: 1250, y: 28 }, { t: 'W = Fd', x: 20, y: 885 },
  { t: 'ρ = m / V', x: 1240, y: 888 }, { t: 'P = F / A', x: 640, y: 22 }, { t: 'Eₖ = ½mv²', x: 600, y: 892 },
];

export const GameMap = memo(function GameMap({ state, mode, selected, onClick, interactive = true, showLabels = true, compact }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const neutralSet = new Set(mode.neutral);
  const attackSet = new Set(mode.attack);
  const pickSet = new Set(mode.pick);
  const cap = state.lastCapture;
  const [burst, setBurst] = useState<{ id: number; team: number; key: number } | null>(null);

  useEffect(() => {
    if (cap && Date.now() - cap.at < 4000) {
      setBurst({ id: cap.id, team: cap.team, key: cap.at });
      const t = setTimeout(() => setBurst(null), 2200);
      return () => clearTimeout(t);
    }
  }, [cap?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="h-full w-full" style={{ display: 'block' }}>
      <defs>
        <radialGradient id="ocean" cx="50%" cy="45%" r="75%">
          <stop offset="0%" stopColor="#0b1a42" />
          <stop offset="70%" stopColor="#060f2b" />
          <stop offset="100%" stopColor="#040a1e" />
        </radialGradient>
        <pattern id="oceanGrid" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M50 0H0V50" fill="none" stroke="rgba(125,211,252,0.06)" strokeWidth="1" />
        </pattern>
        <pattern id="topo" width="140" height="140" patternUnits="userSpaceOnUse">
          <path d="M0 30 Q35 10 70 30 T140 30 M0 70 Q35 50 70 70 T140 70 M0 110 Q35 90 70 110 T140 110" fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="1.2" />
        </pattern>
        <pattern id="shieldHatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill="rgba(125,211,252,0.06)" />
          <line x1="0" y1="0" x2="0" y2="14" stroke="rgba(186,230,253,0.55)" strokeWidth="3" />
        </pattern>
        <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="softGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
        <filter id="textShadow" x="-20%" y="-50%" width="140%" height="200%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodColor="#000" floodOpacity="0.85" />
        </filter>
        <linearGradient id="landShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.25)" />
        </linearGradient>
        <clipPath id="landClip"><path d={WORLD.coast} /></clipPath>
      </defs>

      {/* Ocean */}
      <rect width={MAP_W} height={MAP_H} fill="url(#ocean)" />
      <rect width={MAP_W} height={MAP_H} fill="url(#oceanGrid)" />
      {!compact && (
        <g opacity="0.5">
          {[150, 300, 450, 600, 750].map((y) => (
            <path key={y} d={`M0 ${y} Q ${MAP_W / 2} ${y + (y - 450) * 0.12} ${MAP_W} ${y}`} fill="none" stroke="rgba(125,211,252,0.07)" strokeDasharray="4 8" />
          ))}
          {FORMULAS.map((f) => (
            <text key={f.t} x={f.x} y={f.y} fill="rgba(148,197,255,0.22)" fontFamily="JetBrains Mono Variable, monospace" fontSize="20" fontStyle="italic">{f.t}</text>
          ))}
          <Compass x={MAP_W - 70} y={MAP_H - 120} />
        </g>
      )}

      {/* Coast glow */}
      <path d={WORLD.coast} fill="none" stroke="rgba(56,189,248,0.35)" strokeWidth="26" filter="url(#softGlow)" />
      <path d={WORLD.coast} fill="#0d1733" stroke="rgba(125,211,252,0.55)" strokeWidth="3" />

      {/* Territories */}
      <g>
        {WORLD.territories.map((t) => {
          const ts = state.territories[t.id];
          const color = ts.owner != null ? TEAM_COLORS[ts.owner].main : hover === t.id && interactive ? NEUTRAL_HOVER : NEUTRAL;
          const clickable = interactive && !!onClick;
          return (
            <motion.path
              key={t.id}
              d={t.path}
              initial={false}
              animate={{ fill: color, fillOpacity: ts.owner != null ? (hover === t.id ? 1 : 0.86) : 1 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              stroke="#081027"
              strokeWidth={2.5}
              strokeLinejoin="round"
              style={{ cursor: clickable ? 'pointer' : 'default' }}
              onPointerEnter={() => setHover(t.id)}
              onPointerLeave={() => setHover((h) => (h === t.id ? null : h))}
              onClick={clickable ? () => onClick!(t.id) : undefined}
            />
          );
        })}
      </g>
      {/* Terrain texture & shading (non-interactive) */}
      <g clipPath="url(#landClip)" pointerEvents="none">
        <rect width={MAP_W} height={MAP_H} fill="url(#topo)" />
        <rect width={MAP_W} height={MAP_H} fill="url(#landShade)" opacity="0.6" />
      </g>

      {/* Shields */}
      <g pointerEvents="none">
        {WORLD.territories.map((t) =>
          isShielded(state, t.id) ? <path key={t.id} d={t.path} fill="url(#shieldHatch)" stroke="#bae6fd" strokeWidth="3" strokeDasharray="10 6" /> : null,
        )}
      </g>

      {/* Highlights for valid targets */}
      <g pointerEvents="none">
        {WORLD.territories.map((t) => {
          const isN = neutralSet.has(t.id) || pickSet.has(t.id);
          const isA = attackSet.has(t.id);
          if (!isN && !isA) return null;
          return (
            <path
              key={t.id}
              d={t.path}
              fill={isA ? 'rgba(248,113,113,0.10)' : 'rgba(255,255,255,0.07)'}
              stroke={isA ? '#fda4af' : mode.teamColor ?? '#e2e8f0'}
              strokeWidth={isA ? 4 : 3.5}
              strokeDasharray="12 8"
              className="dash-anim pulse-op"
            />
          );
        })}
      </g>

      {/* Selected glow */}
      {selected != null && (
        <g pointerEvents="none">
          <path d={WORLD.territories[selected].path} fill="rgba(255,255,255,0.18)" stroke="#fff" strokeWidth="6" filter="url(#glow)" className="pulse-op" />
        </g>
      )}

      {/* Labels & icons */}
      <g pointerEvents="none">
        {WORLD.territories.map((t) => {
          const ts = state.territories[t.id];
          const showSpecial = ts.special && !ts.specialClaimed;
          return (
            <g key={t.id} transform={`translate(${t.cx},${t.cy})`}>
              {ts.capital && <Capital color={TEAM_COLORS[ts.owner!].light} />}
              {showSpecial && <SpecialMarker />}
              {isShielded(state, t.id) && <ShieldIcon />}
              {attackSet.has(t.id) && <Swords />}
              {showLabels && !compact && (
                <text
                  y={ts.capital || showSpecial ? 28 : -6}
                  textAnchor="middle"
                  fontFamily="Rajdhani, sans-serif"
                  fontWeight={700}
                  fontSize={15}
                  letterSpacing="0.4"
                  fill={ts.owner != null ? '#fff' : 'rgba(203,213,225,0.85)'}
                  filter="url(#textShadow)"
                >
                  {splitName(t.name).map((line, i) => (
                    <tspan key={i} x={0} dy={i === 0 ? 0 : 15}>{line.toUpperCase()}</tspan>
                  ))}
                </text>
              )}
              {!ts.capital && <DifficultyDots level={t.difficulty} y={ts.capital || showSpecial ? (showLabels && !compact ? 55 : 22) : showLabels && !compact ? 22 : 0} />}
            </g>
          );
        })}
      </g>

      {/* Capture burst */}
      <AnimatePresence>
        {burst && (
          <g key={burst.key} pointerEvents="none">
            {[0, 0.25, 0.5].map((d) => (
              <motion.circle
                key={d}
                cx={WORLD.territories[burst.id].cx}
                cy={WORLD.territories[burst.id].cy}
                fill="none"
                stroke={TEAM_COLORS[burst.team].light}
                strokeWidth={6}
                initial={{ r: 10, opacity: 0.95 }}
                animate={{ r: 170, opacity: 0 }}
                transition={{ duration: 1.4, delay: d, ease: 'easeOut' }}
              />
            ))}
            <motion.path
              d={WORLD.territories[burst.id].path}
              fill="#fff"
              initial={{ opacity: 0.85 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 1.1 }}
            />
          </g>
        )}
      </AnimatePresence>
    </svg>
  );
});

const splitName = (n: string) => {
  const i = n.indexOf(' ');
  return i < 0 ? [n] : [n.slice(0, i), n.slice(i + 1)];
};

const DOT_COLOR = { easy: '#34d399', moderate: '#fbbf24', hard: '#f87171' } as const;
/** ● easy, ●● moderate, ●●● hard — the question difficulty of this territory. */
function DifficultyDots({ level, y }: { level: 'easy' | 'moderate' | 'hard'; y: number }) {
  const n = level === 'easy' ? 1 : level === 'moderate' ? 2 : 3;
  return (
    <g transform={`translate(0,${y})`}>
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={(i - (n - 1) / 2) * 12} cy={0} r={4.5} fill={DOT_COLOR[level]} stroke="rgba(0,0,0,0.6)" strokeWidth={1.5} />
      ))}
    </g>
  );
}

function Capital({ color }: { color: string }) {
  return (
    <g transform="translate(0,-8)">
      <circle r="20" fill="rgba(4,8,22,0.75)" stroke={color} strokeWidth="2.5" />
      <path d="M-11 6 L-13 -7 L-6 -1 L0 -11 L6 -1 L13 -7 L11 6 Z" fill={color} />
    </g>
  );
}
function SpecialMarker() {
  return (
    <g transform="translate(0,-8)">
      <rect x="-15" y="-15" width="30" height="30" transform="rotate(45)" fill="rgba(250,204,21,0.15)" stroke="#fde68a" strokeWidth="2.5" className="pulse-op" />
      <text y="7" textAnchor="middle" fontFamily="Rajdhani" fontWeight={700} fontSize="22" fill="#fde68a">?</text>
    </g>
  );
}
function ShieldIcon() {
  return (
    <g transform="translate(30,-30)">
      <path d="M0 -16 L14 -9 L14 3 Q14 13 0 18 Q-14 13 -14 3 L-14 -9 Z" fill="#0c4a6e" stroke="#bae6fd" strokeWidth="2.5" />
      <path d="M-6 0 L-1 5 L7 -5" fill="none" stroke="#bae6fd" strokeWidth="2.5" />
    </g>
  );
}
function Swords() {
  return (
    <g transform="translate(-30,-30)" stroke="#fecdd3" strokeWidth="3" strokeLinecap="round">
      <circle r="17" fill="rgba(127,29,29,0.85)" stroke="#fda4af" strokeWidth="2" />
      <line x1="-8" y1="-8" x2="8" y2="8" />
      <line x1="8" y1="-8" x2="-8" y2="8" />
    </g>
  );
}
function Compass({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x},${y})`} stroke="rgba(148,197,255,0.5)" fill="none">
      <circle r="46" strokeDasharray="3 5" />
      <circle r="30" />
      <path d="M0 -56 L8 0 L0 56 L-8 0 Z" fill="rgba(148,197,255,0.25)" />
      <path d="M-56 0 L0 -6 L56 0 L0 6 Z" fill="rgba(148,197,255,0.12)" />
      <text y="-62" textAnchor="middle" fill="rgba(148,197,255,0.7)" stroke="none" fontFamily="Rajdhani" fontWeight={700} fontSize="18">N</text>
    </g>
  );
}
