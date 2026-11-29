/** Synthesised sound effects (Web Audio) — no audio files, fully offline. */
let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.18, slideTo?: number) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(start: number, dur: number, vol = 0.12, freq = 1200) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

const chord = (notes: number[], start: number, dur: number, type: OscillatorType = 'triangle', vol = 0.1) =>
  notes.forEach((n) => tone(n, start, dur, type, vol));

const SOUNDS: Record<string, () => void> = {
  click: () => tone(660, 0, 0.06, 'square', 0.05),
  select: () => { tone(520, 0, 0.08, 'triangle', 0.12); tone(780, 0.06, 0.12, 'triangle', 0.12); },
  deny: () => { tone(180, 0, 0.15, 'square', 0.08); tone(140, 0.1, 0.2, 'square', 0.08); },
  question: () => { tone(392, 0, 0.12, 'sine', 0.14); tone(587, 0.1, 0.25, 'sine', 0.14); },
  challenge: () => { tone(220, 0, 0.18, 'sawtooth', 0.08); tone(330, 0.15, 0.18, 'sawtooth', 0.08); tone(440, 0.3, 0.35, 'sawtooth', 0.09); },
  correct: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.3, 'triangle', 0.14)); },
  wrong: () => { tone(330, 0, 0.25, 'sawtooth', 0.1, 220); tone(220, 0.22, 0.4, 'sawtooth', 0.1, 140); },
  capture: () => { noise(0.25, 0.35, 0.08, 800); tone(196, 0.25, 0.5, 'sine', 0.2, 392); },
  turn: () => { tone(440, 0, 0.1, 'sine', 0.08); tone(660, 0.08, 0.15, 'sine', 0.08); },
  powerup: () => { [400, 600, 800, 1000, 1300].forEach((f, i) => tone(f, i * 0.05, 0.18, 'square', 0.05)); },
  shield: () => { tone(300, 0, 0.6, 'sine', 0.14, 900); tone(450, 0.05, 0.6, 'triangle', 0.06, 1200); },
  defend: () => { chord([262, 330, 392], 0, 0.4, 'square', 0.05); },
  reveal: () => { tone(880, 0, 0.1, 'sine', 0.1); tone(1320, 0.08, 0.3, 'sine', 0.1); },
  tick: () => tone(1000, 0, 0.05, 'square', 0.06),
  timeup: () => { tone(880, 0, 0.2, 'square', 0.1); tone(660, 0.22, 0.2, 'square', 0.1); tone(440, 0.44, 0.5, 'square', 0.1); },
  showdown: () => {
    noise(0, 0.6, 0.15, 200);
    chord([110, 165, 220], 0, 0.8, 'sawtooth', 0.06);
    chord([147, 220, 294], 0.7, 0.8, 'sawtooth', 0.06);
    chord([196, 294, 392, 587], 1.4, 1.4, 'sawtooth', 0.06);
  },
  start: () => { chord([262, 330, 392], 0, 0.3); chord([349, 440, 523], 0.3, 0.3); chord([392, 494, 587, 784], 0.6, 0.9); },
  victory: () => {
    const m = [523, 523, 523, 659, 784, 659, 784, 1047];
    const d = [0, 0.15, 0.3, 0.45, 0.75, 1.0, 1.15, 1.45];
    m.forEach((f, i) => tone(f, d[i], i === m.length - 1 ? 1.2 : 0.22, 'triangle', 0.15));
    chord([262, 330, 392, 523], 1.45, 1.6, 'sawtooth', 0.04);
  },
  pause: () => tone(440, 0, 0.2, 'sine', 0.1, 220),
  resume: () => tone(220, 0, 0.2, 'sine', 0.1, 440),
  undo: () => tone(700, 0, 0.15, 'sine', 0.08, 350),
};

export function play(name: string) {
  try {
    SOUNDS[name]?.();
  } catch { /* audio unavailable */ }
}

export function unlockAudio() {
  ac();
}
