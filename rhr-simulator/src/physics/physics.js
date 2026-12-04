// Physics engine: computes every quantity the scene, hand and information panel show.
// Pure functions of the simulation state — no Three.js — so it can be unit-tested.
import { MU0 } from './constants.js';
import { add, angleBetween, cross, dirName, dot, len, perp, scale, sub, unit } from './vec.js';
import { fmtTex, unitTex } from './format.js';

const DEG = 180 / Math.PI;
const PAR_TOL = 1e-9; // |sin θ| below this is treated as exactly parallel

/** Unit vector of the user's direction input; defaults to +X if the user entered 0,0,0. */
export const dirOf = (d) => unit(d) || [1, 0, 0];

/** Thin wrapper so every result row has the same shape. */
const row = (id, group, label, tex) => ({ id, group, label, tex });

function vecTex(v, u) {
  return `\\left(${v.map((c) => fmtTex(Math.abs(c) < 1e-300 ? 0 : c)).join(',\\;')}\\right)\\,${unitTex(u)}`;
}
const dirTex = (d) => {
  const n = dirName(d);
  return n.startsWith('(') ? `\\left(${unit(d).map((c) => fmtTex(c, 3)).join(',\\;')}\\right)` : `\\text{${n.replace('−', '-')}}`;
};

/* ------------------------------------------------------------------ modes */

export function computeWire(s) {
  const I = s.current.mag;
  const u = dirOf(s.current.dir);
  const mpu = s.scale.wire;
  const c = s.conductor.pos;
  const P = s.probe.pos;
  const rvec = perp(sub(P, c), u);              // scene units, ⟂ wire
  const foot = sub(P, rvec);
  const r_m = len(rvec) * mpu;
  const rhat = unit(rvec);
  const res = base('wire');
  res.origin = foot;
  if (!rhat) {
    res.warnings.push('The probe point lies on the wire: B is undefined there (r = 0). Move the probe.');
  }
  const Bmag = rhat ? (MU0 * I) / (2 * Math.PI * r_m) : 0;
  const Bhat = rhat ? unit(cross(u, rhat)) : null;
  res.vectors.I = { dir: u, mag: I, origin: foot, unit: 'A' };
  res.vectors.r = { dir: rhat || [1, 0, 0], mag: r_m, origin: foot, unit: 'm', lengthScene: len(rvec) };
  res.vectors.B = { dir: Bhat || [1, 0, 0], mag: Bmag, origin: P, unit: 'T', zero: !Bhat || Bmag === 0 };
  res.theta = rhat ? { a: 'I', b: 'r', rad: Math.PI / 2, origin: foot } : null;
  res.hand = {
    three: rhat ? { thumb: u, index: rhat, middle: Bhat, anchor: foot, names: ['I', 'r̂', 'B'] } : null,
    grip: { axis: u, center: add(c, scale(u, s.hand.gripAlong)), curl: 'B' },
  };
  res.rows.push(
    row('given-I', 'given', 'Current', `I = ${fmtTex(I)}\\,\\mathrm{A}`),
    row('given-r', 'given', 'Distance', `r = ${fmtTex(r_m)}\\,\\mathrm{m}`),
    row('eq-B', 'equation', 'Field of a long straight wire', `B = \\dfrac{\\mu_0 I}{2\\pi r}`),
    row('sub-B', 'substitution', 'Substitution', `B = \\dfrac{(4\\pi\\times10^{-7}\\,\\mathrm{T\\,m/A})(${fmtTex(I)}\\,\\mathrm{A})}{2\\pi\\,(${fmtTex(r_m)}\\,\\mathrm{m})}`),
    row('res-B', 'result', 'Result', `B = ${fmtTex(Bmag)}\\,\\mathrm{T}`),
    row('eq-dir', 'equation', 'Direction rule', `\\hat{B} = \\hat{I}\\times\\hat{r}`),
    row('dir-I', 'direction', 'Current direction', `\\hat{I} = ${dirTex(u)}`),
    row('dir-r', 'direction', 'Wire → point', rhat ? `\\hat{r} = ${dirTex(rhat)}` : `\\hat r\\ \\text{undefined}`),
    row('dir-B', 'direction', 'Field direction', Bhat ? `\\hat{B} = ${dirTex(Bhat)}` : `\\vec B\\ \\text{undefined}`),
    row('angle', 'angle', 'Angle', `\\theta_{I,r} = 90^\\circ`),
  );
  res.summary = Bhat ? `B = ${fmtPlain(Bmag)} T toward ${dirName(Bhat)}` : 'B undefined at r = 0';
  return res;
}

export function computeConductor(s) {
  const I = s.current.mag;
  const u = dirOf(s.current.dir);
  const L = s.conductor.length;
  const Bm = s.field.mag;
  const b = dirOf(s.field.dir);
  const Lvec = scale(u, L);
  const Bvec = scale(b, Bm);
  const F = scale(cross(Lvec, Bvec), I);              // F = I (L × B)
  const th = angleBetween(u, b);
  const sin = Math.sin(th);
  const Fmag = I * L * Bm * Math.abs(sin);            // F = I L B sin θ
  const parallel = Math.abs(sin) < PAR_TOL;
  // direction from the dimensionless unit vectors (robust for tiny SI magnitudes)
  const Fhat = parallel || Fmag === 0 ? null : unit(cross(u, b));
  const o = s.conductor.pos;
  const res = base('conductor');
  res.origin = o;
  res.vectors.I = { dir: u, mag: I, origin: o, unit: 'A' };
  res.vectors.B = { dir: b, mag: Bm, origin: o, unit: 'T' };
  res.vectors.F = { dir: Fhat || [0, 1, 0], mag: Fhat ? Fmag : 0, origin: o, unit: 'N', zero: !Fhat };
  res.theta = { a: 'I', b: 'B', rad: th, origin: o };
  res.forceZero = !Fhat;
  const IxB = unit(cross(u, b));
  res.hand = {
    three: { thumb: u, index: b, middle: IxB, anchor: o, names: ['I', 'B', 'F'], parallel },
    grip: { axis: u, center: add(o, scale(u, s.hand.gripAlong)), curl: 'B of the conductor' },
  };
  res.rows.push(
    row('given-I', 'given', 'Current', `I = ${fmtTex(I)}\\,\\mathrm{A}`),
    row('given-L', 'given', 'Length', `L = ${fmtTex(L)}\\,\\mathrm{m}`),
    row('given-B', 'given', 'Magnetic field', `B = ${fmtTex(Bm)}\\,\\mathrm{T}`),
    row('given-theta', 'angle', 'Angle between L and B', `\\theta = ${fmtTex(th * DEG, 4)}^\\circ`),
    row('eq-F', 'equation', 'Vector equation', `\\vec F = I\\,(\\vec L\\times\\vec B)`),
    row('eq-Fmag', 'equation', 'Magnitude', `F = I L B \\sin\\theta`),
    row('sub-F', 'substitution', 'Substitution', `F = (${fmtTex(I)}\\,\\mathrm{A})(${fmtTex(L)}\\,\\mathrm{m})(${fmtTex(Bm)}\\,\\mathrm{T})\\sin ${fmtTex(th * DEG, 4)}^\\circ`),
    row('res-F', 'result', 'Result', `F = ${fmtTex(Fmag)}\\,\\mathrm{N}`),
    row('res-Fvec', 'result', 'Force vector', `\\vec F = ${vecTex(F, 'N')}`),
    row('dir-I', 'direction', 'Current direction', `\\hat I = ${dirTex(u)}`),
    row('dir-B', 'direction', 'Field direction', `\\hat B = ${dirTex(b)}`),
    row('dir-F', 'direction', 'Force direction', Fhat ? `\\hat F = ${dirTex(Fhat)}` : `\\vec F = \\vec 0\\ \\ (\\vec L \\parallel \\vec B)`),
  );
  if (!Fhat) res.notes.push('L and B are parallel or antiparallel (sin θ = 0), so there is no magnetic force.');
  res.summary = Fhat ? `F = ${fmtPlain(Fmag)} N toward ${dirName(Fhat)}` : 'F = 0 (L ∥ B)';
  return res;
}

export function computeParticle(s) {
  const q = s.charge.sign * s.charge.mag;
  const m = s.charge.mass;
  const v = s.velocity.mag;
  const vh = dirOf(s.velocity.dir);
  const Bm = s.field.mag;
  const b = dirOf(s.field.dir);
  const vvec = scale(vh, v), Bvec = scale(b, Bm);
  const vxB = cross(vvec, Bvec);
  const F = scale(vxB, q);                            // F = q (v × B)
  const th = angleBetween(vh, b);
  const sin = Math.sin(th);
  const Fmag = Math.abs(q) * v * Bm * Math.abs(sin);  // F = |q| v B sin θ
  const parallel = Math.abs(sin) < PAR_TOL;
  // directions from the dimensionless unit vectors: forces of ~1e-14 N must not vanish numerically
  const vxBhat = parallel ? null : unit(cross(vh, b));
  const Fhat = !vxBhat || Fmag === 0 ? null : scale(vxBhat, Math.sign(q));
  const o = s.particle.origin;
  const res = base('particle');
  res.origin = o;
  res.vectors.v = { dir: vh, mag: v, origin: o, unit: 'm/s' };
  res.vectors.B = { dir: b, mag: Bm, origin: o, unit: 'T' };
  res.vectors.F = { dir: Fhat || [0, 1, 0], mag: Fhat ? Fmag : 0, origin: o, unit: 'N', zero: !Fhat };
  res.vectors.vxB = { dir: vxBhat || [0, 1, 0], mag: len(vxB), origin: o, unit: 'T·m/s', zero: !vxBhat };
  res.theta = { a: 'v', b: 'B', rad: th, origin: o };
  res.forceZero = !Fhat;
  const qa = Math.abs(q);
  const vperp = v * Math.abs(sin), vpar = v * Math.cos(th);
  const radius = qa > 0 && Bm > 0 ? (m * vperp) / (qa * Bm) : Infinity;
  const period = qa > 0 && Bm > 0 ? (2 * Math.PI * m) / (qa * Bm) : Infinity;
  res.motion = { q, m, radius, period, pitch: vpar * period, omega: (qa * Bm) / m, vperp, vpar };
  res.hand = {
    three: { thumb: vh, index: b, middle: unit(cross(vh, b)), anchor: o, names: ['v', 'B', 'v×B'], parallel, negative: q < 0 },
    grip: null,
  };
  const qTex = `${q < 0 ? '-' : '+'}${fmtTex(Math.abs(q))}`;
  res.rows.push(
    row('given-q', 'given', 'Charge', `q = ${qTex}\\,\\mathrm{C}`),
    row('given-m', 'given', 'Mass', `m = ${fmtTex(m)}\\,\\mathrm{kg}`),
    row('given-v', 'given', 'Speed', `v = ${fmtTex(v)}\\,\\mathrm{m/s}`),
    row('given-B', 'given', 'Magnetic field', `B = ${fmtTex(Bm)}\\,\\mathrm{T}`),
    row('given-theta', 'angle', 'Angle between v and B', `\\theta = ${fmtTex(th * DEG, 4)}^\\circ`),
    row('eq-F', 'equation', 'Vector equation', `\\vec F = q\\,(\\vec v\\times\\vec B)`),
    row('eq-Fmag', 'equation', 'Magnitude', `F = |q|\\,v B \\sin\\theta`),
    row('sub-F', 'substitution', 'Substitution', `F = (${fmtTex(Math.abs(q))}\\,\\mathrm{C})(${fmtTex(v)}\\,\\mathrm{m/s})(${fmtTex(Bm)}\\,\\mathrm{T})\\sin ${fmtTex(th * DEG, 4)}^\\circ`),
    row('res-F', 'result', 'Result', `F = ${fmtTex(Fmag)}\\,\\mathrm{N}`),
    row('res-Fvec', 'result', 'Force vector', `\\vec F = ${vecTex(F, 'N')}`),
    row('dir-v', 'direction', 'Velocity direction', `\\hat v = ${dirTex(vh)}`),
    row('dir-B', 'direction', 'Field direction', `\\hat B = ${dirTex(b)}`),
    row('dir-vxB', 'direction', 'Right-hand rule (middle finger)', vxBhat ? `\\widehat{v\\times B} = ${dirTex(vxBhat)}` : `\\vec v\\times\\vec B = \\vec 0`),
    row('dir-F', 'direction', 'Force direction', Fhat ? `\\hat F = ${dirTex(Fhat)}${q < 0 ? '\\ \\ (\\text{opposite to } \\vec v\\times\\vec B \\text{ since } q<0)' : ''}` : `\\vec F = \\vec 0`),
    row('eq-r', 'equation', 'Radius of the circular motion', `r = \\dfrac{m v_\\perp}{|q| B}`),
    row('res-r', 'result', 'Radius', Number.isFinite(radius) ? `r = ${fmtTex(radius)}\\,\\mathrm{m}` : `r \\to \\infty`),
    row('res-T', 'result', 'Period', Number.isFinite(period) ? `T = \\dfrac{2\\pi m}{|q|B} = ${fmtTex(period)}\\,\\mathrm{s}` : `T \\to \\infty`),
  );
  if (parallel) res.notes.push('v is parallel or antiparallel to B (sin θ = 0): no magnetic force, so the particle moves in a straight line.');
  if (q < 0 && Fhat) res.notes.push('The charge is negative: the force points opposite to the middle finger (v × B).');
  if (q === 0) res.notes.push('q = 0: a neutral particle feels no magnetic force.');
  res.summary = Fhat ? `F = ${fmtPlain(Fmag)} N toward ${dirName(Fhat)}` : 'F = 0';
  return res;
}

export function computeSolenoid(s) {
  const S = s.solenoid;
  const a = dirOf(S.axis);
  const sense = S.sense >= 0 ? 1 : -1;
  const n = S.turns / S.length;
  const B = MU0 * n * S.current;                       // ideal long solenoid
  const half = S.length / 2;
  const Bfinite = MU0 * n * S.current * (half / Math.hypot(half, S.radius)); // exact on-axis centre value
  const Bhat = scale(a, sense);
  const mpu = s.scale.solenoid;
  const c = S.pos;
  const res = base('solenoid');
  res.origin = c;
  // a point on the front of a turn: current tangent there, r̂ points toward the axis
  const front = frontBasis(a, s.view);
  const pt = add(c, scale(front.e1, S.radius / mpu));
  const tangent = scale(cross(a, front.e1), sense);
  res.vectors.B = { dir: Bhat, mag: B, origin: c, unit: 'T' };
  res.vectors.I = { dir: tangent, mag: S.current, origin: pt, unit: 'A' };
  res.vectors.r = { dir: scale(front.e1, -1), mag: S.radius, origin: pt, unit: 'm', lengthScene: S.radius / mpu };
  res.hand = {
    three: { thumb: tangent, index: scale(front.e1, -1), middle: Bhat, anchor: pt, names: ['I', 'r̂', 'B'] },
    grip: { axis: Bhat, center: add(c, scale(Bhat, S.length / mpu / 2 + 1.5 + s.hand.gripAlong)), curl: 'I' },
  };
  res.rows.push(
    row('given-N', 'given', 'Number of turns', `N = ${S.turns}`),
    row('given-l', 'given', 'Length', `\\ell = ${fmtTex(S.length)}\\,\\mathrm{m}`),
    row('given-R', 'given', 'Radius', `R = ${fmtTex(S.radius)}\\,\\mathrm{m}`),
    row('given-I', 'given', 'Current', `I = ${fmtTex(S.current)}\\,\\mathrm{A}`),
    row('eq-n', 'equation', 'Turns per metre', `n = \\dfrac{N}{\\ell} = ${fmtTex(n)}\\,\\mathrm{m^{-1}}`),
    row('eq-B', 'equation', 'Ideal long solenoid', `B = \\mu_0 n I`),
    row('sub-B', 'substitution', 'Substitution', `B = (4\\pi\\times10^{-7}\\,\\mathrm{T\\,m/A})(${fmtTex(n)}\\,\\mathrm{m^{-1}})(${fmtTex(S.current)}\\,\\mathrm{A})`),
    row('res-B', 'result', 'Result', `B = ${fmtTex(B)}\\,\\mathrm{T}`),
    row('res-Bfinite', 'result', 'Exact centre value (finite length)', `B_0 = \\mu_0 n I\\,\\dfrac{\\ell/2}{\\sqrt{(\\ell/2)^2+R^2}} = ${fmtTex(Bfinite)}\\,\\mathrm{T}`),
    row('dir-B', 'direction', 'Field inside', `\\hat B = ${dirTex(Bhat)}`),
    row('dir-sense', 'direction', 'Current sense', `\\text{${sense > 0 ? 'counter-clockwise' : 'clockwise'} seen from the } ${dirTex(a)} \\text{ end}`),
  );
  if (S.length / S.radius < 5) res.notes.push(`ℓ/R = ${(S.length / S.radius).toFixed(1)}: the solenoid is short, so μ₀nI is only an approximation (see the exact centre value).`);
  res.summary = `B = ${fmtPlain(B)} T toward ${dirName(Bhat)}`;
  return res;
}

export function computeLoop(s) {
  const Lp = s.loop;
  const a = dirOf(Lp.axis);
  const sense = Lp.sense >= 0 ? 1 : -1;
  const R = Lp.radius, I = Lp.current, z = Lp.probeZ;
  const Bc = (MU0 * I) / (2 * R);
  const Bz = (MU0 * I * R * R) / (2 * Math.pow(R * R + z * z, 1.5));
  const Bhat = scale(a, sense);
  const mpu = s.scale.loop;
  const c = Lp.pos;
  const res = base('loop');
  res.origin = c;
  const front = frontBasis(a, s.view);
  const pt = add(c, scale(front.e1, R / mpu));
  const tangent = scale(cross(a, front.e1), sense);
  const probe = add(c, scale(a, z / mpu));
  res.vectors.B = { dir: Bhat, mag: Bz, origin: probe, unit: 'T' };
  res.vectors.I = { dir: tangent, mag: I, origin: pt, unit: 'A' };
  res.vectors.r = { dir: scale(front.e1, -1), mag: R, origin: pt, unit: 'm', lengthScene: R / mpu };
  res.hand = {
    three: { thumb: tangent, index: scale(front.e1, -1), middle: Bhat, anchor: pt, names: ['I', 'r̂', 'B'] },
    grip: { axis: Bhat, center: add(c, scale(Bhat, s.hand.gripAlong)), curl: 'I' },
  };
  res.rows.push(
    row('given-R', 'given', 'Loop radius', `R = ${fmtTex(R)}\\,\\mathrm{m}`),
    row('given-I', 'given', 'Current', `I = ${fmtTex(I)}\\,\\mathrm{A}`),
    row('eq-Bc', 'equation', 'Field at the centre', `B_0 = \\dfrac{\\mu_0 I}{2R}`),
    row('sub-Bc', 'substitution', 'Substitution', `B_0 = \\dfrac{(4\\pi\\times10^{-7}\\,\\mathrm{T\\,m/A})(${fmtTex(I)}\\,\\mathrm{A})}{2\\,(${fmtTex(R)}\\,\\mathrm{m})}`),
    row('res-Bc', 'result', 'Result', `B_0 = ${fmtTex(Bc)}\\,\\mathrm{T}`),
    row('eq-Bz', 'equation', 'On the axis at distance z', `B(z) = \\dfrac{\\mu_0 I R^2}{2\\,(R^2+z^2)^{3/2}}`),
    row('res-Bz', 'result', 'At the probe', `B(${fmtTex(z)}\\,\\mathrm{m}) = ${fmtTex(Bz)}\\,\\mathrm{T}`),
    row('dir-B', 'direction', 'Field on the axis', `\\hat B = ${dirTex(Bhat)}`),
    row('dir-sense', 'direction', 'Current sense', `\\text{${sense > 0 ? 'counter-clockwise' : 'clockwise'} seen from the } ${dirTex(a)} \\text{ side}`),
  );
  res.summary = `B₀ = ${fmtPlain(Bc)} T toward ${dirName(Bhat)}`;
  return res;
}

/* ------------------------------------------------------------------ helpers */

function base(mode) {
  return { mode, vectors: {}, theta: null, rows: [], notes: [], warnings: [], hand: {}, forceZero: false };
}

/**
 * Orthonormal basis (e1, e2) of the plane ⟂ axis a, with e1 chosen to face the
 * viewer when a view direction is known, so markers on coils are visible.
 */
export function frontBasis(a, view) {
  const toward = view && view.toCamera ? view.toCamera : [0.35, 0.25, 1];
  let e1 = unit(perp(toward, a));
  if (!e1) e1 = unit(perp([1, 0, 0], a)) || unit(perp([0, 1, 0], a));
  return { e1, e2: cross(a, e1) };
}

function fmtPlain(x) {
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(x)));
  return e >= -2 && e < 4 ? x.toPrecision(3) : x.toExponential(2);
}

export const COMPUTE = {
  wire: computeWire,
  conductor: computeConductor,
  particle: computeParticle,
  solenoid: computeSolenoid,
  loop: computeLoop,
};

export function compute(state) {
  const fn = COMPUTE[state.mode];
  if (!fn) throw new Error(`unknown mode ${state.mode}`);
  return fn(state);
}

export { dot };
