// Run with: npm test   (Node ≥ 18, no browser needed)
import test from 'node:test';
import assert from 'node:assert/strict';
import { compute } from '../src/physics/physics.js';
import { MU0, E_CHARGE } from '../src/physics/constants.js';
import { loopField, loopFieldRZ, wireField } from '../src/physics/fields.js';
import { cross, dot, len } from '../src/physics/vec.js';
import { defaults, merge, MODE_PRESETS, switchMode, serialize, deserialize } from '../src/state.js';

const near = (a, b, rel = 1e-9) => assert.ok(Math.abs(a - b) <= rel * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
const nearVec = (a, b, tol = 1e-9) => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < tol, `${a} ≉ ${b}`));

function st(mode, patch = {}) {
  const s = defaults();
  s.mode = mode;
  merge(s, MODE_PRESETS[mode]);
  return merge(s, patch);
}

test('conductor: textbook case I +X, B +Y gives F +Z with F = ILB', () => {
  const r = compute(st('conductor'));
  near(r.vectors.F.mag, 5 * 0.5 * 0.2);
  nearVec(r.vectors.F.dir, [0, 0, 1]);
  near(r.theta.rad, Math.PI / 2);
});

test('conductor: F = ILB sinθ at arbitrary angle and matches |I L×B|', () => {
  const r = compute(st('conductor', { current: { dir: [1, 1, 0] }, field: { dir: [0, 1, 0], mag: 0.3 } }));
  near(r.vectors.F.mag, 5 * 0.5 * 0.3 * Math.sin(Math.PI / 4));
  nearVec(r.vectors.F.dir, [0, 0, 1]);
});

test('conductor: parallel and antiparallel give exactly zero force', () => {
  for (const d of [[0, 1, 0], [0, -1, 0]]) {
    const r = compute(st('conductor', { current: { dir: d } }));
    assert.equal(r.vectors.F.mag, 0);
    assert.equal(r.forceZero, true);
  }
});

test('particle: positive charge, v +X, B −Z → F +Y; negative charge reverses F only', () => {
  const p = compute(st('particle'));
  nearVec(p.vectors.F.dir, [0, 1, 0]);
  near(p.vectors.F.mag, E_CHARGE * 2e5 * 0.5);
  const n = compute(st('particle', { charge: { sign: -1 } }));
  nearVec(n.vectors.F.dir, [0, -1, 0]);
  // the right-hand rule (v × B) itself is unchanged by the sign of q
  nearVec(n.vectors.vxB.dir, p.vectors.vxB.dir);
  nearVec(n.hand.three.middle, p.hand.three.middle);
  assert.equal(n.hand.three.negative, true);
});

test('tiny SI magnitudes keep their direction (electron in a weak field)', () => {
  const r = compute(st('particle', { charge: { sign: -1, mag: E_CHARGE, mass: 9.109e-31 }, field: { mag: 1e-6, dir: [0, 1, 0] }, velocity: { mag: 10, dir: [0, 0, 1] } }));
  // v × B = z × y = −x; q < 0 → F = +x
  nearVec(r.vectors.F.dir, [1, 0, 0]);
  assert.equal(r.forceZero, false);
  const c = compute(st('conductor', { current: { mag: 1e-3 }, field: { mag: 1e-9 } }));
  nearVec(c.vectors.F.dir, [0, 0, 1]);
});

test('particle: radius and period', () => {
  const r = compute(st('particle'));
  near(r.motion.radius, (1.67262192369e-27 * 2e5) / (E_CHARGE * 0.5));
  near(r.motion.period, (2 * Math.PI * 1.67262192369e-27) / (E_CHARGE * 0.5));
});

test('particle: v parallel to B gives zero force', () => {
  const r = compute(st('particle', { velocity: { dir: [0, 0, 1] } }));
  assert.equal(r.vectors.F.mag, 0);
  assert.equal(r.forceZero, true);
});

test('wire: B = μ0 I / 2πr and direction Î × r̂ (I +Y, point +X → B −Z)', () => {
  const r = compute(st('wire'));
  const rm = 1.4 * 0.05;
  near(r.vectors.B.mag, (MU0 * 10) / (2 * Math.PI * rm));
  nearVec(r.vectors.B.dir, [0, 0, -1]);
  // the hand's middle finger target equals thumb × index
  nearVec(r.hand.three.middle, cross(r.hand.three.thumb, r.hand.three.index));
});

test('wire field helper agrees with the closed form', () => {
  const B = wireField([0.1, 0, 0], [0, 0, 0], [0, 1, 0], 4);
  near(len(B), (MU0 * 4) / (2 * Math.PI * 0.1));
  nearVec(B.map((x) => x / len(B)), [0, 0, -1]);
});

test('solenoid: B = μ0 n I along +axis for counter-clockwise current', () => {
  const r = compute(st('solenoid'));
  near(r.vectors.B.mag, MU0 * (60 / 0.2) * 2);
  nearVec(r.vectors.B.dir, [1, 0, 0]);
  const rev = compute(st('solenoid', { solenoid: { sense: -1 } }));
  nearVec(rev.vectors.B.dir, [-1, 0, 0]);
  // three-finger check on the coil: I × r̂ ∥ B
  const t = r.hand.three;
  nearVec(cross(t.thumb, t.index), t.middle, 1e-9);
});

test('loop: centre and on-axis field, and elliptic-integral solver agrees', () => {
  const r = compute(st('loop'));
  near(r.vectors.B.mag, (MU0 * 5) / (2 * 0.06));
  const [, Bz] = loopFieldRZ(0.06, 5, 0, 0.03);
  near(Bz, (MU0 * 5 * 0.06 ** 2) / (2 * Math.pow(0.06 ** 2 + 0.03 ** 2, 1.5)), 1e-9);
  // far field is a dipole: B_z(0, z) ≈ μ0 m / (2π z³)
  const z = 5, m = 5 * Math.PI * 0.06 ** 2;
  near(loopFieldRZ(0.06, 5, 0, z)[1], (MU0 * m) / (2 * Math.PI * z ** 3), 1e-4);
  // off-axis vector field is divergence-free (numerical check)
  const h = 1e-5, p = [0.03, 0.02, 0.01], c = [0, 0, 0], n = [0, 0, 1];
  let div = 0;
  for (let i = 0; i < 3; i++) {
    const a = [...p], b = [...p]; a[i] += h; b[i] -= h;
    div += (loopField(a, c, n, 0.06, 5)[i] - loopField(b, c, n, 0.06, 5)[i]) / (2 * h);
  }
  assert.ok((Math.abs(div) * 0.01) / len(loopField(p, c, n, 0.06, 5)) < 1e-5, `div B = ${div}`);
});

test('mode memory keeps each mode\'s own values', () => {
  const s = defaults();
  s.current.mag = 7;
  switchMode(s, 'wire');
  assert.equal(s.current.mag, 10);
  switchMode(s, 'conductor');
  assert.equal(s.current.mag, 7);
});

test('save / load round trip', () => {
  const s = defaults();
  s.field.mag = 0.123;
  const t = deserialize(serialize(s));
  assert.equal(t.field.mag, 0.123);
  assert.ok(dot([1, 0, 0], t.current.dir) > 0);
});
