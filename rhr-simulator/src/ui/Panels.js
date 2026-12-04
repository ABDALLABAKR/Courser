// Control panels (lil-gui). Every control reads and writes the shared state through
// small getter/setter proxies, so values changed elsewhere (keyframes, loading a
// file, the timeline) show up in the panel and nothing is duplicated.
//
// The panel is rebuilt when the mode changes so that each mode only shows the
// controls that apply to it.
import GUI from 'lil-gui';
import { LIMITS, FINGERS, openPose, relaxedPose } from '../hand/HandRig.js';
import { MODES } from '../modes/modes.js';
import { toAngles, fromAngles, unit, len, anyPerp, dot, perp, scale, add } from '../physics/vec.js';
import { E_CHARGE, M_PROTON, M_ELECTRON } from '../physics/constants.js';

const AXES = { '+X': [1, 0, 0], '−X': [-1, 0, 0], '+Y': [0, 1, 0], '−Y': [0, -1, 0], '+Z': [0, 0, 1], '−Z': [0, 0, -1] };
const DEG = 180 / Math.PI;

const prop = (get, set) => { const o = {}; Object.defineProperty(o, 'v', { get, set, enumerable: true }); return o; };
const btn = (fn) => ({ v: fn });

function axisName(d) {
  const u = unit(d);
  if (!u) return 'Custom';
  for (const [n, a] of Object.entries(AXES)) if (dot(u, a) > 0.99999) return n;
  return 'Custom';
}

function sciText(x) {
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(x)));
  return e >= -3 && e < 5 ? String(+x.toPrecision(6)) : x.toExponential(4).replace('e+', 'e');
}

const PARTICLES = {
  proton: { sign: 1, mag: E_CHARGE, mass: M_PROTON },
  electron: { sign: -1, mag: E_CHARGE, mass: M_ELECTRON },
  positron: { sign: 1, mag: E_CHARGE, mass: M_ELECTRON },
  alpha: { sign: 1, mag: 2 * E_CHARGE, mass: 6.6446573357e-27 },
  'antiproton': { sign: -1, mag: E_CHARGE, mass: M_PROTON },
};

export class Panels {
  constructor(host, app) {
    this.host = host;
    this.app = app;
    this.openState = { Hand: false, 'Electric current': true, 'Magnetic field': true, 'Magnetic force': true, 'Charged particle': true };
    this.cache = new WeakMap();
    this.build();
  }

  get s() { return this.app.state; }

  changed() { this.app.changed(); }

  /* ------------------------------------------------------------------ helpers */

  num(f, label, get, set, min, max, step, onChange) {
    const c = f.add(prop(get, (v) => { set(v); onChange?.(v); this.changed(); }), 'v', min, max, step).name(label);
    return c;
  }

  sci(f, label, get, set) {
    return f.add(prop(() => sciText(get()), (t) => {
      const x = parseFloat(String(t).replace('×10^', 'e').replace(/\s/g, ''));
      if (Number.isFinite(x)) { set(x); this.changed(); }
    }), 'v').name(label);
  }

  bool(f, label, get, set) { return f.add(prop(get, (v) => { set(v); this.changed(); }), 'v').name(label); }

  pick(f, label, options, get, set) { return f.add(prop(get, (v) => { set(v); this.changed(); }), 'v', options).name(label); }

  color(f, label, get, set) { return f.addColor(prop(get, (v) => { set(v); this.changed(); }), 'v').name(label); }

  button(f, label, fn) { return f.add(btn(() => { fn(); this.changed(); this.refresh(true); }), 'v').name(label); }

  folder(parent, title, open) {
    const f = parent.addFolder(title);
    const key = title;
    const want = this.openState[key] ?? open ?? false;
    if (!want) f.close();
    f.onOpenClose((ff) => { if (ff === f) this.openState[key] = !f._closed; });
    return f;
  }

  /**
   * Magnitude, direction presets, components, spherical angles and a reverse button
   * for a vector quantity stored as { mag, dir }.
   */
  vector(f, sym, unitName, getObj, { min = 0, max = 10, step = 0.01, sciMag = false, compRange } = {}) {
    const o = () => getObj();
    if (sciMag) this.sci(f, `|${sym}| (${unitName})`, () => o().mag, (v) => { o().mag = Math.abs(v); });
    else this.num(f, `|${sym}| (${unitName})`, () => o().mag, (v) => { o().mag = v; }, min, max, step);
    this.pick(f, 'Direction', [...Object.keys(AXES), 'Custom'], () => axisName(o().dir), (n) => { if (AXES[n]) o().dir = [...AXES[n]]; });
    const comps = ['x', 'y', 'z'];
    const R = compRange ?? max;
    comps.forEach((c, i) => {
      const get = () => o().mag * ((unit(o().dir) || [1, 0, 0])[i]);
      const set = (val) => {
        const V = scale(unit(o().dir) || [1, 0, 0], o().mag);
        V[i] = val;
        const m = len(V);
        if (m > 1e-30) { o().mag = m; o().dir = scale(V, 1 / m); }
      };
      if (sciMag) this.sci(f, `${sym}${c} (${unitName})`, get, set);
      else this.num(f, `${sym}${c} (${unitName})`, get, set, -R, R, step);
    });
    this.num(f, 'Azimuth φ (°)', () => toAngles(o().dir).az, (v) => { o().dir = fromAngles(v, toAngles(o().dir).el); }, -180, 180, 1);
    this.num(f, 'Elevation (°)', () => toAngles(o().dir).el, (v) => { o().dir = fromAngles(toAngles(o().dir).az, v); }, -90, 90, 1);
    this.button(f, `Reverse ${sym}`, () => { o().dir = o().dir.map((x) => -x || 0); });
  }

  /** Style controls for one arrow (requirement: colour, length, thickness, head, position, label, visibility, opacity). */
  arrowStyle(parent, key, title) {
    const f = this.folder(parent, title, false);
    const st = () => this.s.vectors[key];
    this.bool(f, 'Visible', () => st().visible, (v) => { st().visible = v; });
    this.color(f, 'Colour', () => st().color, (v) => { st().color = v; });
    this.num(f, 'Length', () => st().length, (v) => { st().length = v; }, 0.2, 6, 0.05);
    this.bool(f, 'Length ∝ magnitude', () => st().scaleWithMagnitude, (v) => { st().scaleWithMagnitude = v; });
    this.sci(f, 'Reference magnitude', () => st().refMagnitude, (v) => { st().refMagnitude = Math.abs(v) || 1; });
    this.num(f, 'Thickness', () => st().thickness, (v) => { st().thickness = v; }, 0.005, 0.2, 0.001);
    this.num(f, 'Arrowhead size', () => st().headSize, (v) => { st().headSize = v; }, 0.2, 3, 0.05);
    ['x', 'y', 'z'].forEach((c, i) => this.num(f, `Offset ${c}`, () => st().offset[i], (v) => { st().offset[i] = v; }, -5, 5, 0.01));
    this.bool(f, 'Label', () => st().label, (v) => { st().label = v; });
    this.num(f, 'Label size', () => st().labelSize, (v) => { st().labelSize = v; }, 0.1, 1.2, 0.01);
    this.num(f, 'Opacity', () => st().opacity, (v) => { st().opacity = v; }, 0, 1, 0.01);
    return f;
  }

  /** Set the angle between `a` (fixed) and `b` (rotated in their common plane). */
  static setAngle(a, b, deg) {
    const ua = unit(a) || [1, 0, 0];
    let p = unit(perp(b, ua));
    if (!p) p = anyPerp(ua);
    const t = deg / DEG;
    return add(scale(ua, Math.cos(t)), scale(p, Math.sin(t)));
  }

  /* ------------------------------------------------------------------ build */

  build() {
    if (this.gui) { this.gui.destroy(); }
    const gui = new GUI({ container: this.host, title: 'Controls', width: 330 });
    this.gui = gui;
    const s = this.s;
    const mode = s.mode;
    const uses = (g) => MODES[mode].groups.includes(g);

    this.buildHand(gui);
    if (mode !== 'particle') this.buildCurrent(gui, mode);
    this.buildField(gui, mode);
    if (uses('force')) this.buildForce(gui, mode);
    if (mode === 'particle') this.buildParticle(gui);
    if (mode === 'wire' || mode === 'conductor') this.buildConductor(gui, mode);
    if (mode === 'solenoid' || mode === 'loop') this.buildCoil(gui, mode);
    this.buildAnimation(gui);
    this.buildCamera(gui);
    this.buildAppearance(gui);
    this.buildExport(gui);
    this.refresh(true);
  }

  buildHand(gui) {
    const f = this.folder(gui, 'Hand', false);
    const H = () => this.s.hand;
    this.bool(f, 'Show hand', () => H().visible, (v) => { H().visible = v; });
    this.pick(f, 'Positioning', { Automatic: 'auto', Manual: 'manual' }, () => H().control, (v) => {
      if (v === 'manual' && H().control !== 'manual') this.app.handToManual();
      H().control = v;
      this.build();
    });
    this.pick(f, 'Rule', { 'Mode default': 'auto', 'Three-finger rule (F = I L × B, F = q v × B)': 'three', 'Grip / curl rule': 'grip' }, () => H().rule, (v) => { H().rule = v; });
    this.num(f, 'Size', () => H().scale, (v) => { H().scale = v; }, 3, 30, 0.1);
    this.button(f, 'Turn hand toward current view', () => this.app.faceCamera());
    this.num(f, 'Motion smoothing', () => H().smoothing, (v) => { H().smoothing = v; }, 0, 20, 0.1);
    if (H().control === 'auto') {
      ['x', 'y', 'z'].forEach((c, i) => this.num(f, `Offset ${c}`, () => H().offset[i], (v) => { H().offset[i] = v; }, -4, 4, 0.01));
      this.num(f, 'Grip: roll about axis (°)', () => H().gripRoll, (v) => { H().gripRoll = v; }, -180, 180, 1);
      this.num(f, 'Grip: position along axis', () => H().gripAlong, (v) => { H().gripAlong = v; }, -4, 4, 0.01);
    }
    const look = this.folder(f, 'Skin & material', false);
    this.color(look, 'Skin tint', () => H().tint, (v) => { H().tint = v; });
    this.num(look, 'Roughness', () => H().roughness, (v) => { H().roughness = v; }, 0, 1, 0.01);
    this.num(look, 'Skin detail (normal map)', () => H().normalStrength, (v) => { H().normalStrength = v; }, 0, 2, 0.01);
    this.num(look, 'Sheen', () => H().sheen, (v) => { H().sheen = v; }, 0, 1, 0.01);
    this.num(look, 'Opacity', () => H().opacity, (v) => { H().opacity = v; }, 0, 1, 0.01);

    if (H().control === 'manual') {
      const m = this.folder(f, 'Manual placement', true);
      this.button(m, 'Copy automatic pose', () => { this.app.handToManual(true); });
      ['X', 'Y', 'Z'].forEach((c, i) => this.num(m, `Rotate about ${c} (°)`, () => H().rotation[i], (v) => { H().rotation[i] = v; }, -180, 180, 0.5));
      ['x', 'y', 'z'].forEach((c, i) => this.num(m, `Position ${c}`, () => H().position[i], (v) => { H().position[i] = v; }, -8, 8, 0.01));
      this.button(m, 'Pose: open hand', () => { H().pose = openPose(); });
      this.button(m, 'Pose: relaxed', () => { H().pose = relaxedPose(); });
      this.button(m, 'Pose: fist', () => {
        const p = openPose();
        p.thumb = { abd: 30, opp: 45, roll: 20, mcp: 35, ip: 40 };
        FINGERS.forEach((k) => Object.assign(p[k], { mcp: 85, pip: 100, dip: 60 }));
        H().pose = p;
      });
      const P = () => { if (!H().pose) H().pose = relaxedPose(); return H().pose; };
      const names = { flex: 'Flexion', dev: 'Deviation', abd: 'Abduction', opp: 'Opposition', roll: 'Roll', mcp: 'Knuckle (MCP)', pip: 'Middle joint (PIP)', dip: 'Tip joint (DIP)', ip: 'Tip joint (IP)', spread: 'Spread' };
      const joints = [['wrist', 'Wrist', LIMITS.wrist], ['thumb', 'Thumb', LIMITS.thumb], ...FINGERS.map((k) => [k, k[0].toUpperCase() + k.slice(1) + ' finger', LIMITS.finger])];
      for (const [k, title, lim] of joints) {
        const jf = this.folder(m, title, false);
        for (const [j, [lo, hi]] of Object.entries(lim)) {
          this.num(jf, `${names[j]} (°)`, () => P()[k][j], (v) => { P()[k][j] = v; }, lo, hi, 0.5);
        }
      }
    }
  }

  buildCurrent(gui, mode) {
    const f = this.folder(gui, 'Electric current', true);
    const C = () => this.s.current;
    if (mode === 'wire' || mode === 'conductor') {
      this.vector(f, 'I', 'A', C, { min: 0, max: 50, step: 0.1 });
    } else {
      const K = () => this.s[mode];
      this.num(f, '|I| (A)', () => K().current, (v) => { K().current = v; }, 0, 50, 0.1);
      this.pick(f, 'Winding sense', { 'Counter-clockwise about axis': 1, 'Clockwise about axis': -1 }, () => K().sense, (v) => { K().sense = +v; });
      this.button(f, 'Reverse I', () => { K().sense = -K().sense; });
    }
    const fl = this.folder(f, 'Current flow display', false);
    this.bool(fl, 'Conventional current (+)', () => C().flow, (v) => { C().flow = v; });
    this.bool(fl, 'Electron flow (−)', () => C().electronFlow, (v) => { C().electronFlow = v; });
    this.num(fl, 'Flow speed', () => C().flowSpeed, (v) => { C().flowSpeed = v; }, 0, 4, 0.05);
    this.num(fl, 'Carrier density', () => C().flowDensity, (v) => { C().flowDensity = v; }, 0.2, 3, 0.05);
    this.arrowStyle(f, 'I', 'Vector I style');
    if (mode === 'wire' || mode === 'solenoid' || mode === 'loop') this.arrowStyle(f, 'r', 'Vector r style');
  }

  buildField(gui, mode) {
    const f = this.folder(gui, 'Magnetic field', true);
    const Fd = () => this.s.field;
    const uniform = mode === 'conductor' || mode === 'particle';
    if (uniform) {
      this.vector(f, 'B', 'T', Fd, { min: 0, max: 2, step: 0.001 });
    } else {
      this.app.readout(f, 'B (computed)', () => this.app.res?.summary ?? '');
      const rev = mode === 'wire' ? () => { this.s.current.dir = this.s.current.dir.map((x) => -x || 0); } : () => { this.s[mode].sense *= -1; };
      this.button(f, 'Reverse B (reverses the current)', rev);
    }
    const l = this.folder(f, 'Field lines', false);
    this.bool(l, 'Show field lines', () => Fd().showLines, (v) => { Fd().showLines = v; });
    this.num(l, 'Line density', () => Fd().density, (v) => { Fd().density = v; }, 1, 10, 1);
    this.color(l, 'Line colour', () => Fd().lineColor, (v) => { Fd().lineColor = v; });
    this.num(l, 'Line thickness', () => Fd().lineThickness, (v) => { Fd().lineThickness = v; }, 0.003, 0.06, 0.001);
    this.num(l, 'Line opacity', () => Fd().lineOpacity, (v) => { Fd().lineOpacity = v; }, 0.05, 1, 0.01);
    this.bool(l, 'Direction indicators', () => Fd().indicators, (v) => { Fd().indicators = v; });
    this.num(l, 'Indicator speed', () => Fd().indicatorSpeed, (v) => { Fd().indicatorSpeed = v; }, 0, 4, 0.05);
    this.num(l, 'Indicator size', () => Fd().indicatorSize, (v) => { Fd().indicatorSize = v; }, 0.3, 3, 0.05);
    if (uniform) {
      this.pick(l, '× / • symbols', { 'Automatic (B along view axis)': 'auto', Always: 'always', Never: 'never' }, () => Fd().symbols, (v) => { Fd().symbols = v; });
      this.num(l, 'Symbol size', () => Fd().symbolSize, (v) => { Fd().symbolSize = v; }, 0.08, 0.6, 0.01);
    }
    const sc = mode === 'particle' ? null : mode;
    if (sc) this.num(f, 'Scene scale (m per unit)', () => this.s.scale[sc], (v) => { this.s.scale[sc] = v; }, 0.005, 1, 0.005);
    this.arrowStyle(f, 'B', 'Vector B style');
  }

  buildForce(gui, mode) {
    const f = this.folder(gui, 'Magnetic force', true);
    this.app.readout(f, 'Result', () => this.app.res?.summary ?? '');
    const a = mode === 'conductor' ? 'current' : 'velocity';
    const sym = mode === 'conductor' ? 'I' : 'v';
    // θ between the first vector and B. Conductor: B is rotated; particle: v is rotated.
    this.num(f, `θ between ${sym} and B (°)`, () => {
      const A = unit(this.s[a].dir), B = unit(this.s.field.dir);
      return A && B ? Math.acos(Math.max(-1, Math.min(1, dot(A, B)))) * DEG : 0;
    }, (deg) => {
      if (mode === 'conductor') this.s.field.dir = Panels.setAngle(this.s.current.dir, this.s.field.dir, deg);
      else this.s.velocity.dir = Panels.setAngle(this.s.field.dir, this.s.velocity.dir, deg);
    }, 0, 180, 0.5);
    this.arrowStyle(f, 'F', 'Vector F style');
    if (mode === 'particle') this.arrowStyle(f, 'vxB', 'Vector v × B style');
    const am = this.folder(f, 'Angle θ marker', false);
    const A = () => this.s.angle;
    this.bool(am, 'Visible', () => A().visible, (v) => { A().visible = v; });
    this.num(am, 'Radius', () => A().radius, (v) => { A().radius = v; }, 0.2, 3, 0.01);
    this.color(am, 'Colour', () => A().color, (v) => { A().color = v; });
    this.num(am, 'Thickness', () => A().thickness, (v) => { A().thickness = v; }, 0.004, 0.08, 0.001);
    this.bool(am, 'Label', () => A().label, (v) => { A().label = v; });
    this.num(am, 'Label size', () => A().labelSize, (v) => { A().labelSize = v; }, 0.1, 1, 0.01);
  }

  buildParticle(gui) {
    const f = this.folder(gui, 'Charged particle', true);
    const Q = () => this.s.charge;
    this.pick(f, 'Particle', { Proton: 'proton', Electron: 'electron', Positron: 'positron', 'Alpha particle': 'alpha', Antiproton: 'antiproton', Custom: 'custom' }, () => Q().preset, (v) => {
      Q().preset = v;
      if (PARTICLES[v]) Object.assign(Q(), PARTICLES[v]);
    });
    this.pick(f, 'Charge sign', { 'Positive (+)': 1, 'Negative (−)': -1 }, () => Q().sign, (v) => { Q().sign = +v; Q().preset = 'custom'; });
    this.sci(f, '|q| (C)', () => Q().mag, (v) => { Q().mag = Math.abs(v); Q().preset = 'custom'; });
    this.sci(f, 'Mass m (kg)', () => Q().mass, (v) => { Q().mass = Math.abs(v) || M_PROTON; Q().preset = 'custom'; });
    const vf = this.folder(f, 'Velocity v', true);
    this.vector(vf, 'v', 'm/s', () => this.s.velocity, { sciMag: true });
    this.num(vf, 'log₁₀ |v| (m/s)', () => Math.log10(Math.max(1e-6, this.s.velocity.mag)), (v) => { this.s.velocity.mag = +Math.pow(10, v).toPrecision(3); }, 0, 8.4, 0.01);
    const an = this.folder(f, 'Motion display', false);
    this.num(an, 'Animation speed', () => Q().animSpeed, (v) => { Q().animSpeed = v; }, 0, 4, 0.05);
    this.num(an, 'Drawn orbit radius', () => Q().visualRadius, (v) => { Q().visualRadius = v; }, 0.4, 4, 0.05);
    this.num(an, 'Particle size', () => Q().radius, (v) => { Q().radius = v; }, 0.04, 0.5, 0.01);
    this.bool(an, 'Trail', () => Q().trail, (v) => { Q().trail = v; });
    this.bool(an, 'Show v(t) and F(t) on particle', () => Q().showInstant, (v) => { Q().showInstant = v; });
    ['x', 'y', 'z'].forEach((c, i) => this.num(an, `Start ${c}`, () => this.s.particle.origin[i], (v) => { this.s.particle.origin[i] = v; this.app.resetParticle(); }, -4, 4, 0.01));
    this.button(an, 'Restart motion', () => this.app.resetParticle());
    this.arrowStyle(f, 'v', 'Vector v style');
  }

  buildConductor(gui, mode) {
    const f = this.folder(gui, 'Conductor', false);
    const K = () => this.s.conductor;
    if (mode === 'conductor') this.num(f, 'Length L (m)', () => K().length, (v) => { K().length = v; }, 0.02, 2, 0.01);
    this.num(f, 'Thickness (mm)', () => K().thicknessMM, (v) => { K().thicknessMM = v; }, 0.5, 40, 0.5);
    ['x', 'y', 'z'].forEach((c, i) => this.num(f, `Position ${c}`, () => K().pos[i], (v) => { K().pos[i] = v; }, -4, 4, 0.01));
    this.pick(f, 'Orientation (= current direction)', [...Object.keys(AXES), 'Custom'], () => axisName(this.s.current.dir), (n) => { if (AXES[n]) this.s.current.dir = [...AXES[n]]; });
    this.num(f, 'Orientation azimuth (°)', () => toAngles(this.s.current.dir).az, (v) => { this.s.current.dir = fromAngles(v, toAngles(this.s.current.dir).el); }, -180, 180, 1);
    this.num(f, 'Orientation elevation (°)', () => toAngles(this.s.current.dir).el, (v) => { this.s.current.dir = fromAngles(toAngles(this.s.current.dir).az, v); }, -90, 90, 1);
    this.color(f, 'Colour', () => K().color, (v) => { K().color = v; });
    if (mode === 'wire') {
      const p = this.folder(f, 'Field point P', true);
      ['x', 'y', 'z'].forEach((c, i) => this.num(p, `P ${c}`, () => this.s.probe.pos[i], (v) => { this.s.probe.pos[i] = v; }, -5, 5, 0.01));
      this.bool(p, 'Show point P', () => this.s.probe.visible, (v) => { this.s.probe.visible = v; });
    }
  }

  buildCoil(gui, mode) {
    const f = this.folder(gui, mode === 'solenoid' ? 'Solenoid' : 'Solenoid / current loop', true);
    const K = () => this.s[mode];
    if (mode === 'solenoid') {
      this.num(f, 'Turns N', () => K().turns, (v) => { K().turns = Math.round(v); }, 1, 300, 1);
      this.num(f, 'Length (m)', () => K().length, (v) => { K().length = v; }, 0.01, 1, 0.005);
    }
    this.num(f, 'Radius (m)', () => K().radius, (v) => { K().radius = v; }, 0.005, mode === 'solenoid' ? 0.2 : 0.3, 0.001);
    this.num(f, 'Current I (A)', () => K().current, (v) => { K().current = v; }, 0, 50, 0.1);
    this.pick(f, 'Axis', [...Object.keys(AXES), 'Custom'], () => axisName(K().axis), (n) => { if (AXES[n]) K().axis = [...AXES[n]]; });
    this.num(f, 'Axis azimuth (°)', () => toAngles(K().axis).az, (v) => { K().axis = fromAngles(v, toAngles(K().axis).el); }, -180, 180, 1);
    this.num(f, 'Axis elevation (°)', () => toAngles(K().axis).el, (v) => { K().axis = fromAngles(toAngles(K().axis).az, v); }, -90, 90, 1);
    this.num(f, 'Wire thickness (mm)', () => K().wireMM, (v) => { K().wireMM = v; }, 0.5, 20, 0.5);
    ['x', 'y', 'z'].forEach((c, i) => this.num(f, `Position ${c}`, () => K().pos[i], (v) => { K().pos[i] = v; }, -4, 4, 0.01));
    if (mode === 'loop') this.num(f, 'Field point on axis z (m)', () => K().probeZ, (v) => { K().probeZ = v; }, -0.3, 0.3, 0.001);
    this.color(f, 'Colour', () => K().color, (v) => { K().color = v; });
  }

  buildAnimation(gui) {
    const f = this.folder(gui, 'Animation', false);
    const A = () => this.s.anim;
    const app = this.app;
    this.button(f, 'Play / pause (Space)', () => app.togglePlay());
    this.button(f, 'Restart (R)', () => app.restart());
    this.num(f, 'Speed', () => A().speed, (v) => { A().speed = v; }, 0, 4, 0.05);
    this.num(f, 'Duration (s)', () => A().duration, (v) => { A().duration = v; }, 2, 120, 0.5);
    this.bool(f, 'Loop', () => A().loop, (v) => { A().loop = v; });
    this.bool(f, 'Freeze frame', () => app.timeline.frozen, (v) => { app.setFrozen(v); });
    const st = this.folder(f, 'Step-by-step', false);
    this.bool(st, 'Step-by-step mode', () => this.s.steps.active, (v) => { app.setSteps(v); });
    this.button(st, 'Next step (→)', () => app.step(1));
    this.button(st, 'Previous step (←)', () => app.step(-1));
    const kf = this.folder(f, 'Keyframes', false);
    this.bool(kf, 'Use keyframes', () => A().keyframesEnabled, (v) => { A().keyframesEnabled = v; });
    this.button(kf, 'Add keyframe at playhead (K)', () => app.addKeyframe());
    this.button(kf, 'Update selected keyframe', () => app.updateKeyframe());
    this.button(kf, 'Delete selected keyframe', () => app.deleteKeyframe());
    this.num(kf, 'Selected keyframe time (s)', () => app.selectedKeyframe()?.t ?? 0, (v) => { const i = app.timeline.selected; if (i >= 0) app.timeline.moveKeyframe(i, v); }, 0, 120, 0.05);
    this.button(kf, 'Delete all keyframes', () => { A().keyframes.length = 0; app.timeline.selected = -1; });
    const sq = this.folder(f, 'Sequence (when each object appears)', false);
    const labels = { source: 'Source / particle', current: 'Current', field: 'Field lines', bvec: 'B vector', probe: 'Point P', velocity: 'Velocity v', angle: 'Angle θ', hand: 'Hand', force: 'Force F', vxB: 'v × B', particleMotion: 'Particle motion', labels: 'Labels' };
    for (const [g, q] of Object.entries(A().seq)) {
      if (g !== 'labels' && !MODES[this.s.mode].groups.includes(g)) continue;
      const gf = this.folder(sq, labels[g] ?? g, false);
      const Q = () => this.s.anim.seq[g];
      if (q.appear !== undefined) {
        this.num(gf, 'Appears at (s)', () => Q().appear, (v) => { Q().appear = v; }, 0, 60, 0.05);
        this.num(gf, 'Fade-in (s)', () => Q().fade, (v) => { Q().fade = v; }, 0, 5, 0.05);
      }
      if (q.start !== undefined) this.num(gf, 'Animation starts (s)', () => Q().start, (v) => { Q().start = v; }, 0, 60, 0.05);
      if (q.poseTime !== undefined) this.num(gf, 'Pose transition (s)', () => Q().poseTime, (v) => { Q().poseTime = v; }, 0.1, 8, 0.05);
    }
    this.button(sq, 'Show everything immediately', () => {
      for (const q of Object.values(A().seq)) { if (q.appear !== undefined) q.appear = 0; if (q.start !== undefined) q.start = 0; }
    });
  }

  buildCamera(gui) {
    const f = this.folder(gui, 'Camera', false);
    const C = () => this.s.camera;
    const app = this.app;
    this.pick(f, 'Projection', { Perspective: 'perspective', Orthographic: 'orthographic' }, () => C().projection, (v) => { C().projection = v; app.stage.setProjection(v, C().fov); });
    this.num(f, 'Field of view (°)', () => C().fov, (v) => { C().fov = v; app.stage.setProjection(C().projection, v); }, 10, 90, 1);
    this.num(f, 'Transition time (s)', () => C().transition, (v) => { C().transition = v; }, 0, 4, 0.05);
    const views = this.folder(f, 'Views', true);
    const VN = { front: 'Front', back: 'Back', top: 'Top', bottom: 'Bottom', left: 'Left side', right: 'Right side', iso: 'Three-quarter' };
    for (const [k, n] of Object.entries(VN)) this.button(views, n, () => app.stage.viewPreset(k, undefined, C().transition));
    this.button(views, 'Mode default view', () => app.modeView());
    const cu = this.folder(f, 'Custom angle', false);
    const ca = this.customCam ??= { az: 35, el: 25, dist: 11 };
    cu.add(ca, 'az', -180, 180, 1).name('Azimuth (°)');
    cu.add(ca, 'el', -89, 89, 1).name('Elevation (°)');
    cu.add(ca, 'dist', 2, 40, 0.1).name('Distance');
    this.button(cu, 'Go to angle', () => app.stage.viewAngles(ca.az, ca.el, ca.dist, C().transition));
    this.bool(f, 'Auto-rotate (360°)', () => C().autoRotate, (v) => { C().autoRotate = v; });
    this.num(f, 'Auto-rotate speed', () => C().autoRotateSpeed, (v) => { C().autoRotateSpeed = v; }, -6, 6, 0.1);
    const sv = this.folder(f, 'Saved views', false);
    this.button(sv, 'Save current view', () => {
      const n = C().saved.length + 1;
      C().saved.push({ name: `View ${n}`, ...app.stage.getCameraState(), projection: C().projection });
      this.build();
    });
    C().saved.forEach((v, i) => {
      const vf = this.folder(sv, v.name, false);
      vf.add(v, 'name').name('Name').onFinishChange(() => vf.title(v.name));
      this.button(vf, 'Restore', () => { if (v.projection && v.projection !== C().projection) { C().projection = v.projection; app.stage.setProjection(v.projection, C().fov); } app.stage.flyTo(v, C().transition); });
      this.button(vf, 'Overwrite with current', () => Object.assign(v, app.stage.getCameraState()));
      this.button(vf, 'Delete', () => { C().saved.splice(i, 1); this.build(); });
    });
  }

  buildAppearance(gui) {
    const f = this.folder(gui, 'Appearance', false);
    const A = () => this.s.appearance;
    this.pick(f, 'Background', { White: 'white', Black: 'black', 'Green screen': 'green', 'Light grey': 'light', 'Dark blue': 'dark', Transparent: 'transparent', Custom: 'custom' }, () => A().background, (v) => { A().background = v; });
    this.color(f, 'Custom background', () => A().customBg, (v) => { A().customBg = v; A().background = 'custom'; });
    this.pick(f, 'Frame aspect', { 'Fill window': 'free', '16:9 (landscape)': '16:9', '9:16 (vertical)': '9:16', '1:1 (square)': '1:1' }, () => A().aspect, (v) => { A().aspect = v; });
    this.bool(f, 'Grid', () => A().grid, (v) => { A().grid = v; });
    this.bool(f, 'Axes', () => A().axes, (v) => { A().axes = v; });
    this.bool(f, 'Axis labels', () => A().axisLabels, (v) => { A().axisLabels = v; });
    this.pick(f, 'Label colour', { Automatic: 'auto', Dark: '#111827', White: '#ffffff' }, () => A().labelColor, (v) => { A().labelColor = v; });
    this.bool(f, 'Caption', () => A().caption, (v) => { A().caption = v; });
    const li = this.folder(f, 'Lighting & shadows', false);
    this.num(li, 'Ambient light', () => A().ambient, (v) => { A().ambient = v; }, 0, 3, 0.01);
    this.num(li, 'Key light', () => A().key, (v) => { A().key = v; }, 0, 6, 0.01);
    this.num(li, 'Key light azimuth (°)', () => A().keyAz, (v) => { A().keyAz = v; }, -180, 180, 1);
    this.num(li, 'Key light elevation (°)', () => A().keyEl, (v) => { A().keyEl = v; }, 5, 90, 1);
    this.num(li, 'Exposure', () => A().exposure, (v) => { A().exposure = v; }, 0.2, 2.5, 0.01);
    this.bool(li, 'Shadows', () => A().shadows, (v) => { A().shadows = v; });
    this.bool(li, 'Ground shadow', () => A().ground, (v) => { A().ground = v; });
    const inf = this.folder(f, 'Information panel', false);
    const I = () => A().info;
    this.bool(inf, 'Show panel', () => I().show, (v) => { I().show = v; });
    const cats = { given: 'Given values', angle: 'Angle', equation: 'Equations', substitution: 'Substitutions', result: 'Results', direction: 'Directions', notes: 'Notes' };
    for (const [k, n] of Object.entries(cats)) this.bool(inf, n, () => I()[k], (v) => { I()[k] = v; });
    this.button(inf, 'Show all hidden lines', () => { I().hidden.length = 0; });
    this.button(f, 'Hide interface (H)', () => this.app.setHideUI(true));
    this.button(f, 'Presentation mode (F)', () => this.app.presentation());
  }

  buildExport(gui) {
    const f = this.folder(gui, 'Export', false);
    const E = () => this.s.export;
    const app = this.app;
    const res = { 'Current window': 'current', '720p': '720', '1080p (Full HD)': '1080', '1440p': '1440', '4K (2160p)': '4k' };
    this.pick(f, 'Resolution', res, () => E().resolution, (v) => { E().resolution = v; });
    this.pick(f, 'Aspect ratio', { '16:9': '16:9', '9:16 (vertical)': '9:16', '1:1': '1:1', 'Match window': 'free' }, () => this.s.appearance.aspect === 'free' ? 'free' : this.s.appearance.aspect, (v) => { this.s.appearance.aspect = v; });
    this.app.readout(f, 'Output size', () => app.exportSizeText());
    this.bool(f, 'Transparent PNG', () => E().transparent, (v) => { E().transparent = v; });
    this.button(f, 'Save PNG image (P)', () => app.screenshot());
    const vf = this.folder(f, 'Video', true);
    this.num(vf, 'Frame rate', () => E().fps, (v) => { E().fps = v; }, 24, 60, 1);
    this.num(vf, 'Bit rate (Mbit/s)', () => E().bitrate, (v) => { E().bitrate = v; }, 2, 80, 1);
    this.bool(vf, 'Record the timeline from 0 (stops at the end)', () => E().recordTimeline, (v) => { E().recordTimeline = v; });
    this.recBtn = this.button(vf, app.recorder.active ? 'Stop recording' : 'Start recording', () => app.toggleRecording());
    const cf = this.folder(f, 'Configuration', true);
    this.button(cf, 'Save configuration (.json)', () => app.saveConfig());
    this.button(cf, 'Load configuration…', () => app.loadConfig());
    this.button(cf, 'Reset this mode’s values', () => app.resetModeValues());
    this.button(cf, 'Reset everything', () => app.resetAll());
  }

  /* ------------------------------------------------------------------ sync */

  /** Update displayed values that changed outside the panel (cheap: skips closed folders). */
  refresh(all = false) {
    if (!this.gui) return;
    const active = document.activeElement;
    for (const c of this.gui.controllersRecursive()) {
      if (!all && c.parent._closed) continue;
      if (active && c.domElement.contains(active)) continue;
      let v;
      try { v = c.getValue(); } catch { continue; }
      const key = typeof v === 'object' ? JSON.stringify(v) : v;
      if (this.cache.get(c) !== key || all) { this.cache.set(c, key); c.updateDisplay(); }
    }
    if (this.recBtn) this.recBtn.name(this.app.recorder.active ? `Stop recording (${this.app.recorder.elapsed.toFixed(1)} s)` : 'Start recording');
  }
}
