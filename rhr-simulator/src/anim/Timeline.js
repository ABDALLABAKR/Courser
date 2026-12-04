// Master clock, object reveal schedule, animation start times, step-by-step mode
// and keyframes.
//
//  Pause        – stops the clock and every motion; the camera stays interactive.
//  Freeze frame – holds the exact current frame (no updates at all, camera locked);
//                 while recording this produces a held frame in the video.
import { MODES, stepGroups } from '../modes/modes.js';
import { unit } from '../physics/vec.js';

const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** Quantities that keyframes capture. type: num | dir | vec | cam */
export const ANIMATABLE = [
  ['current.mag', 'num', 'Current I'], ['current.dir', 'dir', 'Current direction'],
  ['field.mag', 'num', 'Field B'], ['field.dir', 'dir', 'Field direction'],
  ['velocity.mag', 'num', 'Speed v'], ['velocity.dir', 'dir', 'Velocity direction'],
  ['conductor.length', 'num', 'Conductor length'], ['probe.pos', 'vec', 'Probe point'],
  ['solenoid.current', 'num', 'Solenoid current'], ['loop.current', 'num', 'Loop current'], ['loop.probeZ', 'num', 'Loop probe z'],
  ['hand.scale', 'num', 'Hand size'], ['hand.offset', 'vec', 'Hand offset'], ['hand.gripRoll', 'num', 'Grip roll'],
  ['hand.rotation', 'vec', 'Manual hand rotation'], ['hand.position', 'vec', 'Manual hand position'],
  ['camera', 'cam', 'Camera'],
];

const get = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
const set = (o, path, v) => { const ks = path.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };

function slerpDir(a, b, t) {
  const ua = unit(a) || [1, 0, 0], ub = unit(b) || [1, 0, 0];
  let d = ua[0] * ub[0] + ua[1] * ub[1] + ua[2] * ub[2];
  d = Math.max(-1, Math.min(1, d));
  if (d > 0.9999) return ua.map((x, i) => x + (ub[i] - x) * t);
  if (d < -0.9999) { // opposite: rotate through a perpendicular
    const p = Math.abs(ua[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const k = unit([ua[1] * p[2] - ua[2] * p[1], ua[2] * p[0] - ua[0] * p[2], ua[0] * p[1] - ua[1] * p[0]]);
    const ang = Math.PI * t;
    return ua.map((x, i) => x * Math.cos(ang) + k[i] * Math.sin(ang));
  }
  const th = Math.acos(d), s = Math.sin(th);
  const wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return ua.map((x, i) => x * wa + ub[i] * wb);
}

export class Timeline {
  constructor(state, stage) {
    this.state = state;
    this.stage = stage;
    this.frozen = false;
    this.stepFade = {};
    this.selected = -1;
  }

  get t() { return this.state.anim.time; }
  set t(v) { this.state.anim.time = v; }

  tick(dt) {
    const A = this.state.anim;
    if (!A.playing || this.frozen) return 0;
    const d = dt * A.speed;
    if (this.state.steps.active) return d;           // steps drive the reveal, the clock is free-running for motion
    this.t += d;
    if (this.t > A.duration) {
      if (A.loop) { this.t = 0; this.onLoop?.(); } else { this.t = A.duration; A.playing = false; this.onEnd?.(); }
    }
    return d;
  }

  /** Visibility factor of a scene group (0..1). */
  fade(group, dt) {
    const s = this.state;
    const used = MODES[s.mode].groups.includes(group);
    if (!used && group !== 'labels') return 0;
    if (s.steps.active) {
      const on = stepGroups(s.mode, s.steps.index).has(group) || group === 'labels';
      const cur = this.stepFade[group] ?? 0;
      const nxt = cur + ((on ? 1 : 0) - cur) * Math.min(1, dt * 4);
      this.stepFade[group] = nxt;
      return nxt;
    }
    const q = s.anim.seq[group];
    if (!q || q.appear === undefined) return 1;
    return smooth((this.t - q.appear) / Math.max(0.001, q.fade));
  }

  /** Has the animation of a group begun (current flow, field arrows, particle)? */
  started(group) {
    const s = this.state;
    if (s.steps.active) return group === 'particleMotion' ? stepGroups(s.mode, s.steps.index).has('particleMotion') || !MODES[s.mode].groups.includes('particleMotion') : true;
    const q = s.anim.seq[group];
    return !q || q.start === undefined || this.t >= q.start;
  }

  /** 0 → relaxed hand, 1 → right-hand-rule pose. */
  handBlend(dt) {
    const s = this.state;
    if (s.steps.active) {
      const on = stepGroups(s.mode, s.steps.index).has('hand');
      const cur = this.stepFade.handPose ?? 0;
      const target = on ? 1 : 0;
      this.stepFade.handPose = cur + (target - cur) * Math.min(1, dt * 2.5);
      return smooth(this.stepFade.handPose);
    }
    const q = s.anim.seq.hand;
    return smooth((this.t - q.start) / Math.max(0.01, q.poseTime));
  }

  /* ------------------------------------------------------------ steps */

  setStep(i) {
    const n = MODES[this.state.mode].steps.length;
    this.state.steps.index = Math.max(0, Math.min(n - 1, i));
  }

  /* ------------------------------------------------------------ keyframes */

  capture(include) {
    const values = {};
    for (const [path, type] of ANIMATABLE) {
      if (include && !include.includes(path)) continue;
      values[path] = type === 'cam' ? this.stage.getCameraState() : JSON.parse(JSON.stringify(get(this.state, path)));
    }
    return values;
  }

  addKeyframe(t = this.t, include) {
    const K = this.state.anim.keyframes;
    const existing = K.findIndex((k) => Math.abs(k.t - t) < 0.05);
    const kf = { t: +t.toFixed(3), values: this.capture(include) };
    if (existing >= 0) K[existing] = kf; else K.push(kf);
    K.sort((a, b) => a.t - b.t);
    this.selected = K.indexOf(kf);
    return kf;
  }

  removeKeyframe(i) {
    this.state.anim.keyframes.splice(i, 1);
    this.selected = -1;
  }

  moveKeyframe(i, t) {
    const K = this.state.anim.keyframes;
    const k = K[i];
    k.t = Math.max(0, Math.min(this.state.anim.duration, +t.toFixed(3)));
    K.sort((a, b) => a.t - b.t);
    this.selected = K.indexOf(k);
  }

  /** Write interpolated keyframe values into the state for time t. */
  applyKeyframes(t = this.t) {
    const A = this.state.anim;
    const K = A.keyframes;
    if (!A.keyframesEnabled || K.length === 0) return false;
    let i = K.findIndex((k) => k.t > t);
    let a, b, f;
    if (i === -1) { a = b = K[K.length - 1]; f = 0; }
    else if (i === 0) { a = b = K[0]; f = 0; }
    else { a = K[i - 1]; b = K[i]; f = smooth((t - a.t) / Math.max(1e-6, b.t - a.t)); }
    for (const [path, type] of ANIMATABLE) {
      const va = a.values[path], vb = b.values[path];
      if (va === undefined || vb === undefined) continue;
      if (type === 'num') set(this.state, path, va + (vb - va) * f);
      else if (type === 'vec') set(this.state, path, va.map((x, k) => x + (vb[k] - x) * f));
      else if (type === 'dir') set(this.state, path, slerpDir(va, vb, f));
      else if (type === 'cam' && !this.stage.tween) {
        const lerp = (p, q) => p.map((x, k) => x + (q[k] - x) * f);
        this.stage.flyTo({ pos: lerp(va.pos, vb.pos), target: lerp(va.target, vb.target), up: lerp(va.up, vb.up), zoom: va.zoom + (vb.zoom - va.zoom) * f }, 0);
      }
    }
    return true;
  }
}
