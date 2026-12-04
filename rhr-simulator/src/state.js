// Single source of truth for the simulation. Everything the UI edits lives here,
// so a configuration can be saved, loaded and keyframed as plain JSON.
import { E_CHARGE, M_PROTON } from './physics/constants.js';

export const VERSION = 1;

const arrow = (color, length, extra = {}) => ({
  color, length, scaleWithMagnitude: false, refMagnitude: 1,
  thickness: 0.045, headSize: 1, offset: [0, 0, 0],
  label: true, labelSize: 0.34, visible: true, opacity: 1, ...extra,
});

/** Physics quantities that each mode remembers separately. */
export const PHYSICS_KEYS = ['current', 'field', 'velocity', 'charge', 'conductor', 'probe', 'solenoid', 'loop', 'particle'];

export const MODE_PRESETS = {
  wire: {
    current: { mag: 10, dir: [0, 1, 0] },
    conductor: { length: 1, thicknessMM: 6, pos: [0, 0, 0] },
    probe: { pos: [1.4, 0, 0] },
  },
  conductor: {
    current: { mag: 5, dir: [1, 0, 0] },
    field: { mag: 0.2, dir: [0, 1, 0] },
    conductor: { length: 0.5, thicknessMM: 8, pos: [0, 0, 0] },
  },
  particle: {
    field: { mag: 0.5, dir: [0, 0, -1] },
    velocity: { mag: 2e5, dir: [1, 0, 0] },
    charge: { sign: 1, mag: E_CHARGE, mass: M_PROTON, preset: 'proton' },
    particle: { origin: [0, 0, 0] },
  },
  solenoid: {
    solenoid: { turns: 60, length: 0.2, radius: 0.03, current: 2, axis: [1, 0, 0], sense: 1, pos: [0, 0, 0], wireMM: 3 },
  },
  loop: {
    loop: { radius: 0.06, current: 5, axis: [0, 1, 0], sense: 1, pos: [0, 0, 0], probeZ: 0, wireMM: 5 },
  },
};

export function defaults() {
  return {
    version: VERSION,
    mode: 'conductor',
    current: { mag: 5, dir: [1, 0, 0], flow: true, electronFlow: false, flowSpeed: 1, flowDensity: 1 },
    field: {
      mag: 0.2, dir: [0, 1, 0],
      showLines: true, density: 5, lineColor: '#2563eb', lineThickness: 0.012, lineOpacity: 0.55,
      indicators: true, indicatorSpeed: 1, indicatorSize: 1, symbols: 'auto', symbolSize: 0.22,
    },
    velocity: { mag: 2e5, dir: [1, 0, 0] },
    charge: { sign: 1, mag: E_CHARGE, mass: M_PROTON, preset: 'proton', visualRadius: 1.6, animSpeed: 1, trail: true, showInstant: true, radius: 0.13 },
    particle: { origin: [0, 0, 0] },
    conductor: { length: 0.5, thicknessMM: 8, pos: [0, 0, 0], color: '#c27c4e' },
    probe: { pos: [1.4, 0, 0], visible: true },
    solenoid: { turns: 60, length: 0.2, radius: 0.03, current: 2, axis: [1, 0, 0], sense: 1, pos: [0, 0, 0], wireMM: 3, color: '#c27c4e' },
    loop: { radius: 0.06, current: 5, axis: [0, 1, 0], sense: 1, pos: [0, 0, 0], probeZ: 0, wireMM: 5, color: '#c27c4e' },
    // metres represented by one scene unit, per mode
    scale: { wire: 0.05, conductor: 0.1, solenoid: 0.05, loop: 0.04 },
    view: { toCamera: [0.5, 0.35, 1] }, // kept up to date from the camera (not saved as a setting)
    hand: {
      visible: true, control: 'auto', rule: 'auto', scale: 11, offset: [0, 0, 0],
      rotation: [0, 0, 0], position: [0, 0, 0], gripRoll: 0, gripAlong: -0.6, smoothing: 7,
      tint: '#ffffff', roughness: 0.62, normalStrength: 1, sheen: 0.35, opacity: 1,
      pose: null, // manual joint angles (filled from the rig's default pose)
    },
    vectors: {
      I: arrow('#dc2626', 2.4),
      B: arrow('#2563eb', 2.2),
      F: arrow('#16a34a', 2.2),
      v: arrow('#f97316', 2.2),
      r: arrow('#64748b', 1, { thickness: 0.022, labelSize: 0.28 }),
      vxB: arrow('#16a34a', 1.6, { visible: false, opacity: 0.35, thickness: 0.03 }),
    },
    angle: { visible: true, radius: 0.75, color: '#7c3aed', thickness: 0.018, labelSize: 0.3, label: true },
    anim: {
      playing: true, speed: 1, duration: 12, loop: true, time: 0,
      keyframesEnabled: true, keyframes: [], transition: 6,
      seq: {
        source: { appear: 0, fade: 0.6 },
        current: { appear: 0.6, fade: 0.6, start: 1 },
        field: { appear: 2, fade: 0.8, start: 2.6 },
        bvec: { appear: 2.4, fade: 0.6 },
        probe: { appear: 1.6, fade: 0.6 },
        velocity: { appear: 1.2, fade: 0.6 },
        angle: { appear: 3.6, fade: 0.6 },
        hand: { appear: 4.4, fade: 0.8, start: 4.8, poseTime: 2 },
        force: { appear: 7.2, fade: 0.6 },
        particleMotion: { start: 8.4 },
        labels: { appear: 0.6, fade: 0.6 },
      },
    },
    steps: { active: false, index: 0 },
    camera: { projection: 'perspective', fov: 38, transition: 0.9, autoRotate: false, autoRotateSpeed: 0.6, saved: [] },
    appearance: {
      background: 'white', customBg: '#f4f6fb', grid: true, axes: true, axisLabels: true, aspect: 'free',
      ambient: 0.75, key: 2.2, keyAz: 35, keyEl: 55, shadows: true, ground: true, exposure: 1,
      labelColor: 'auto', fontScale: 1,
      info: { show: true, given: true, equation: true, substitution: true, result: true, direction: true, angle: true, notes: true, hidden: [] },
      caption: true,
    },
    export: { resolution: '1080', transparent: false, fps: 60, bitrate: 16, recordTimeline: true, format: 'auto' },
    modeMemory: {},
  };
}

/** Deep merge used when loading saved files or applying presets (arrays replace). */
export function merge(target, src) {
  for (const k of Object.keys(src)) {
    const v = src[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object' && !Array.isArray(target[k])) {
      merge(target[k], v);
    } else {
      target[k] = Array.isArray(v) ? JSON.parse(JSON.stringify(v)) : v;
    }
  }
  return target;
}

export const clone = (o) => JSON.parse(JSON.stringify(o));

/** Switch mode, remembering each mode's own physical quantities. */
export function switchMode(state, mode) {
  if (mode === state.mode) return;
  const snap = {};
  for (const k of PHYSICS_KEYS) snap[k] = clone(state[k]);
  state.modeMemory[state.mode] = snap;
  state.mode = mode;
  if (state.modeMemory[mode]) merge(state, state.modeMemory[mode]);
  else merge(state, MODE_PRESETS[mode]);
}

export function resetMode(state) {
  delete state.modeMemory[state.mode];
  merge(state, MODE_PRESETS[state.mode]);
}

export function serialize(state) {
  const s = clone(state);
  delete s.view;
  return JSON.stringify({ app: 'rhr-simulator', ...s }, null, 2);
}

export function deserialize(text) {
  const data = JSON.parse(text);
  if (data.app !== 'rhr-simulator') throw new Error('This file is not a right-hand rule simulator configuration.');
  const s = defaults();
  delete data.app;
  merge(s, data);
  return s;
}
