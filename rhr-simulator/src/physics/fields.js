// Exact magnetostatic fields used for field-line tracing.
import { MU0 } from './constants.js';
import { add, cross, dot, scale, sub, unit, len, anyPerp } from './vec.js';

/** Complete elliptic integrals K(m), E(m) (parameter m = k²) by the AGM method. */
export function ellipKE(m) {
  if (m >= 1) m = 1 - 1e-15;
  let a = 1, b = Math.sqrt(1 - m), c = Math.sqrt(m);
  let sum = 0.5 * c * c, p = 1;
  for (let i = 0; i < 30 && Math.abs(c) > 1e-15; i++) {
    const an = (a + b) / 2, bn = Math.sqrt(a * b);
    c = (a - b) / 2;
    p *= 2;
    sum += p * 0.5 * c * c;
    a = an; b = bn;
  }
  const K = Math.PI / (2 * a);
  return { K, E: K * (1 - sum) };
}

/**
 * Field of a circular loop of radius a (m) carrying current I (A), centred at the
 * origin in the x–y plane, current counter-clockwise seen from +z (so B at the
 * centre points along +z). Returns [Bρ, Bz] in tesla at cylindrical (ρ, z) (m).
 */
export function loopFieldRZ(a, I, rho, z) {
  const C = (MU0 * I) / (2 * Math.PI);
  const ap = (a + rho) ** 2 + z * z;
  const am = (a - rho) ** 2 + z * z;
  if (am < 1e-18) return [0, 0]; // on the wire itself
  const m = (4 * a * rho) / ap;
  const { K, E } = ellipKE(m);
  const sq = Math.sqrt(ap);
  const Bz = (C / sq) * (K + ((a * a - rho * rho - z * z) / am) * E);
  const Brho = rho < 1e-12 ? 0 : ((C * z) / (rho * sq)) * (-K + ((a * a + rho * rho + z * z) / am) * E);
  return [Brho, Bz];
}

/**
 * B (tesla, vector) at point p from a loop with centre c, unit axis n, radius a and
 * current I whose sense is counter-clockwise about +n.
 */
export function loopField(p, c, n, a, I) {
  const r = sub(p, c);
  const z = dot(r, n);
  const radial = sub(r, scale(n, z));
  const rho = len(radial);
  const [Br, Bz] = loopFieldRZ(a, I, rho, z);
  const e = rho > 1e-12 ? scale(radial, 1 / rho) : anyPerp(n);
  return add(scale(e, Br), scale(n, Bz));
}

/** Field of an infinite straight wire through point c along unit u carrying I. */
export function wireField(p, c, u, I) {
  const r = sub(p, c);
  const rp = sub(r, scale(u, dot(r, u)));
  const d = len(rp);
  if (d < 1e-12) return [0, 0, 0];
  const mag = (MU0 * I) / (2 * Math.PI * d);
  return scale(unit(cross(u, rp)), mag);
}

/**
 * Trace one field line by RK4 on the unit field direction.
 * field(p) -> B vector. Stops on leaving `bound` (box half-size), on closing back
 * onto the start, or after maxSteps. Returns an array of points.
 */
export function traceLine(field, start, { step = 0.02, maxSteps = 1500, bound = 5, dir = 1, closeTol } = {}) {
  const pts = [start];
  let p = start;
  const f = (q) => { const b = unit(field(q)); return b ? scale(b, dir) : null; };
  const tol = closeTol ?? step * 1.5;
  for (let i = 0; i < maxSteps; i++) {
    const k1 = f(p); if (!k1) break;
    const k2 = f(add(p, scale(k1, step / 2))); if (!k2) break;
    const k3 = f(add(p, scale(k2, step / 2))); if (!k3) break;
    const k4 = f(add(p, scale(k3, step))); if (!k4) break;
    const d = scale(add(add(k1, scale(k2, 2)), add(scale(k3, 2), k4)), step / 6);
    p = add(p, d);
    pts.push(p);
    if (Math.abs(p[0]) > bound || Math.abs(p[1]) > bound || Math.abs(p[2]) > bound) break;
    if (i > 20 && len(sub(p, start)) < tol) { pts.push(start); pts.closed = true; break; }
  }
  return pts;
}
