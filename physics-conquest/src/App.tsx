import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { dispatch, getState, undo, useGame } from './game/store';
import { play, unlockAudio } from './game/sound';
import { remaining } from './game/timer';
import { ScaledStage } from './components/ScaledStage';
import { InstructionsScreen, SetupScreen } from './components/SetupScreen';
import { GameScreen, MobileGameScreen, OwnerPopover } from './components/GameScreen';
import { ConfirmHost } from './components/ConfirmHost';
import { VictoryScreen } from './components/VictoryScreen';
import { SHORTCUTS, TeacherControls } from './components/TeacherPanel';
import { QuestionEditor } from './components/QuestionEditor';
import type { GameState } from './types';

const isTeacherRoute = () => location.hash.replace('#', '').startsWith('teacher');

/** Phones (and narrow tablets) get a scrolling single-column layout instead of the 1920×1080 board. */
function detectCompact() {
  const h = location.hash.replace('#', '');
  if (h === 'phone') return true;
  if (h === 'board') return false;
  return window.innerWidth < 900 || window.innerHeight < 500;
}
function useCompact() {
  const [c, setC] = useState(detectCompact);
  useEffect(() => {
    const f = () => setC(detectCompact());
    window.addEventListener('resize', f);
    window.addEventListener('hashchange', f);
    return () => { window.removeEventListener('resize', f); window.removeEventListener('hashchange', f); };
  }, []);
  return c;
}

export default function App() {
  const [teacher, setTeacher] = useState(isTeacherRoute);
  useEffect(() => {
    const f = () => setTeacher(isTeacherRoute());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  useClockWatch();
  return (
    <>
      {teacher ? <TeacherConsole /> : <Display />}
      <ConfirmHost />
    </>
  );
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}

/** Detects when the global clocks run out (idempotent across windows). */
function useClockWatch() {
  useEffect(() => {
    const id = setInterval(() => {
      const s = getState();
      if (s.paused) return;
      const now = Date.now();
      if (s.phase === 'playing' && !s.endRequested && s.mainClock.durationMs > 0 && remaining(s.mainClock, now) <= 0) dispatch({ type: 'MAIN_TIME_UP' });
    }, 500);
    return () => clearInterval(id);
  }, []);
}

/** Plays the sound effects the reducer attached to the latest state (only on the display window). */
function useSoundFx(s: GameState) {
  const last = useRef(s.fx.id);
  useEffect(() => {
    if (s.fx.id === last.current) return;
    last.current = s.fx.id;
    if (s.settings.sound) s.fx.sounds.forEach((n, i) => setTimeout(() => play(n), i * 120));
  }, [s.fx, s.settings.sound]);
  useEffect(() => {
    const h = (e: Event) => getState().settings.sound && play((e as CustomEvent<string>).detail);
    window.addEventListener('pc-sound', h);
    return () => window.removeEventListener('pc-sound', h);
  }, []);
}

/** Keeps a smartboard / laptop screen awake while a game is running (where the browser allows it). */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    const request = () => {
      (navigator as Navigator & { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
        .request('screen')
        .then((l) => { if (cancelled) void l.release(); else lock = l; })
        .catch(() => {});
    };
    request();
    const onVisible = () => document.visibilityState === 'visible' && request();
    document.addEventListener('visibilitychange', onVisible);
    return () => { cancelled = true; document.removeEventListener('visibilitychange', onVisible); void lock?.release().catch(() => {}); };
  }, [active]);
}

function Display() {
  const s = useGame();
  useWakeLock(s.phase !== 'setup' && s.phase !== 'results');
  const [panel, setPanel] = useState(false);
  const [editor, setEditor] = useState(false);
  const [help, setHelp] = useState(false);
  const [ownerFor, setOwnerFor] = useState<number | null>(null);
  const compact = useCompact();
  useSoundFx(s);
  useHotkeys({ setPanel, setEditor, setHelp, editor, help, ownerFor, setOwnerFor });

  useEffect(() => {
    const u = () => unlockAudio();
    // Clicked buttons lose focus so Space/Enter shortcuts never "re-click" them.
    const blur = (e: MouseEvent) => (e.target as HTMLElement)?.closest?.('button') && (document.activeElement as HTMLElement | null)?.blur?.();
    window.addEventListener('pointerdown', u, { once: true });
    window.addEventListener('click', blur);
    return () => { window.removeEventListener('pointerdown', u); window.removeEventListener('click', blur); };
  }, []);

  const screens = (
    <AnimatePresence mode="wait">
      <motion.div key={s.phase === 'final' ? 'playing' : s.phase} className={compact ? 'relative min-h-full' : 'absolute inset-0'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
        {s.phase === 'setup' && <SetupScreen s={s} onEditor={() => setEditor(true)} />}
        {s.phase === 'instructions' && <InstructionsScreen s={s} />}
        {(s.phase === 'playing' || s.phase === 'final') && (compact
          ? <MobileGameScreen s={s} onTeacher={() => setPanel((v) => !v)} onMapEdit={setOwnerFor} />
          : <GameScreen s={s} onTeacher={() => setPanel((v) => !v)} onMapEdit={setOwnerFor} onFullscreen={toggleFullscreen} />)}
        {s.phase === 'results' && <VictoryScreen s={s} />}
      </motion.div>
    </AnimatePresence>
  );

  return (
    <>
      {compact ? (
        <div className="compact fixed inset-0 overflow-y-auto overflow-x-hidden bg-[#050a1c]">
          {screens}
          {ownerFor != null && <OwnerPopover id={ownerFor} onClose={() => setOwnerFor(null)} />}
        </div>
      ) : (
        <ScaledStage>
          {screens}
          {ownerFor != null && <OwnerPopover id={ownerFor} onClose={() => setOwnerFor(null)} />}
        </ScaledStage>
      )}

      {/* floating corner controls (always reachable) */}
      {s.phase !== 'playing' && s.phase !== 'final' && (
        <div className="fixed right-[max(12px,env(safe-area-inset-right,0px))] top-[max(12px,env(safe-area-inset-top,0px))] z-[60] flex gap-2">
          <CornerBtn label="Teacher panel (T)" onClick={() => setPanel((v) => !v)}>☰</CornerBtn>
        </div>
      )}
      {!compact && s.phase !== 'playing' && s.phase !== 'final' && (
        <div className="fixed bottom-[max(12px,env(safe-area-inset-bottom,0px))] right-[max(12px,env(safe-area-inset-right,0px))] z-[60] flex gap-2 opacity-60 hover:opacity-100">
          <CornerBtn label="Sound (M)" onClick={() => dispatch({ type: 'TOGGLE_SOUND' })}>{s.settings.sound ? '🔊' : '🔇'}</CornerBtn>
          <CornerBtn label="Full screen (F)" onClick={toggleFullscreen}>⛶</CornerBtn>
          <CornerBtn label="Shortcuts (?)" onClick={() => setHelp(true)}>?</CornerBtn>
        </div>
      )}

      <AnimatePresence>
        {panel && (
          <motion.aside
            key="panel"
            initial={{ x: 480 }}
            animate={{ x: 0 }}
            exit={{ x: 480 }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
            className="fixed bottom-0 right-0 top-0 z-[80] w-[440px] max-w-full border-l border-white/15 bg-[#070d22]/97 pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)] shadow-2xl backdrop-blur"
          >
            <TeacherControls s={s} onEditor={() => setEditor(true)} onClose={() => setPanel(false)} onFullscreen={toggleFullscreen} />
          </motion.aside>
        )}
      </AnimatePresence>
      {editor && <QuestionEditor onClose={() => setEditor(false)} />}
      {help && <HelpModal onClose={() => setHelp(false)} />}
    </>
  );
}

function CornerBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button title={label} aria-label={label} onClick={onClick} className="btn h-10 w-10 rounded-xl border border-white/15 bg-[#0b1330]/90 text-[17px] text-white">
      {children}
    </button>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-[560px] rounded-2xl border border-white/15 bg-[#081028] p-6 text-slate-100" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <div className="font-display text-[24px] font-bold tracking-[0.1em]">KEYBOARD SHORTCUTS</div>
          <button onClick={onClose} className="btn h-9 w-9 rounded-lg bg-white/10" aria-label="Close">✕</button>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
          {SHORTCUTS.map(([k, v]) => (
            <div key={k} className="contents"><span className="kbd justify-self-start">{k}</span><span>{v}</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TeacherConsole() {
  const s = useGame();
  const [editor, setEditor] = useState(false);
  useEffect(() => { document.title = 'Teacher Console — Physics Conquest'; }, []);
  useEffect(() => {
    document.body.style.overflow = 'auto';
    return () => { document.body.style.overflow = ''; };
  }, []);
  return (
    <div className="min-h-full bg-[#070d22]">
      <div className="mx-auto h-screen max-w-[640px]">
        <TeacherControls s={s} consoleMode onEditor={() => setEditor(true)} />
      </div>
      {editor && <QuestionEditor onClose={() => setEditor(false)} />}
    </div>
  );
}

/* ───────────── keyboard shortcuts ───────────── */
function useHotkeys(o: {
  setPanel: (f: (v: boolean) => boolean) => void; setEditor: (v: boolean) => void; setHelp: (v: boolean) => void;
  editor: boolean; help: boolean; ownerFor: number | null; setOwnerFor: (v: number | null) => void;
}) {
  const lastKey = useRef(0);
  const handler = useCallback((e: KeyboardEvent) => {
    const tgt = e.target as HTMLElement;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT' || tgt.isContentEditable)) return;
    if (o.editor) { if (e.key === 'Escape') o.setEditor(false); return; }
    if (e.repeat) return;
    // guard against accidental double key presses
    const t = Date.now();
    if (t - lastKey.current < 250) return;
    lastKey.current = t;

    const s = getState();
    const st = s.stage;
    const sid = s.stageId;
    const k = e.key.toLowerCase();
    const live = s.phase === 'playing' || s.phase === 'final';

    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    switch (k) {
      case ' ':
        e.preventDefault();
        if (live) dispatch({ type: s.paused ? 'RESUME' : 'PAUSE' });
        return;
      case 'escape':
        if (o.help) return o.setHelp(false);
        if (o.ownerFor != null) return o.setOwnerFor(null);
        if (st.kind === 'pick' && st.reason === 'shield') return dispatch({ type: 'CANCEL', sid });
        if (s.mapEdit) return dispatch({ type: 'TOGGLE_MAP_EDIT' });
        o.setPanel(() => false);
        return;
      case 't': o.setPanel((v) => !v); return;
      case 'e': if (!live || st.kind === 'select') o.setEditor(true); return;
      case 'f': toggleFullscreen(); return;
      case 'm': dispatch({ type: 'TOGGLE_SOUND' }); return;
      case 'u': undo(); return;
      case '?': case '/': case 'h': o.setHelp(true); return;
    }
    if (s.paused) return;
    if (st.kind === 'question') {
      if (st.step === 'result') {
        if (k === 'enter') dispatch({ type: 'CONTINUE', sid });
        return;
      }
      if (k === 'n') return dispatch({ type: 'REPLACE_QUESTION', paid: false, sid });
      if (k === '+' || k === '=') return dispatch({ type: 'ADD_TIME', paid: false, sid });
      // single-team questions: A–D or 1–4 answers directly
      if (st.order.length === 1) {
        const idx = 'abcdef'.indexOf(k) >= 0 ? 'abcdef'.indexOf(k) : ['1', '2', '3', '4', '5', '6'].indexOf(k);
        if (idx >= 0 && st.options[idx]) return dispatch({ type: 'ANSWER', team: st.order[0], choice: st.options[idx], sid });
      }
      return;
    }
    if (k === 'enter') {
      if (st.kind === 'reward' || st.kind === 'intro') dispatch({ type: 'DISMISS', sid });
      else if (st.kind === 'offerSecondChance') dispatch({ type: 'SECOND_CHANCE', accept: true, sid });
    }
  }, [o]);
  useEffect(() => {
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handler]);
}
