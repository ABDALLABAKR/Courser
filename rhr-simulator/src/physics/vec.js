// Minimal 3-vector helpers on plain arrays [x, y, z].
// Kept framework-free so the physics can be unit-tested in Node.

export const v3 = (x = 0, y = 0, z = 0) => [x, y, z];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Right-handed cross product a × b. */
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const EPS = 1e-12;

/** Unit vector; returns null for a zero vector so callers must handle "undefined direction". */
export function unit(a) {
  const l = len(a);
  return l < EPS ? null : [a[0] / l, a[1] / l, a[2] / l];
}

/** Angle between two vectors in radians (0..π). Returns null if either is zero. */
export function angleBetween(a, b) {
  const ua = unit(a), ub = unit(b);
  if (!ua || !ub) return null;
  return Math.acos(Math.max(-1, Math.min(1, dot(ua, ub))));
}

/** Component of a perpendicular to unit axis n. */
export const perp = (a, n) => sub(a, scale(n, dot(a, n)));

/** Any unit vector perpendicular to unit n (stable choice). */
export function anyPerp(n) {
  const t = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  return unit(cross(n, t));
}

/** Rodrigues rotation of v about unit axis k by angle a. */
export function rotate(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const kxv = cross(k, v), kdv = dot(k, v);
  return [
    v[0] * c + kxv[0] * s + k[0] * kdv * (1 - c),
    v[1] * c + kxv[1] * s + k[1] * kdv * (1 - c),
    v[2] * c + kxv[2] * s + k[2] * kdv * (1 - c),
  ];
}

const DEG = 180 / Math.PI;
/**
 * Spherical angles used throughout the UI:
 *  azimuth φ  – measured in the X–Y plane from +X toward +Y (−180…180°)
 *  elevation  – measured from the X–Y plane toward +Z (−90…90°)
 */
export function toAngles(d) {
  const u = unit(d) || [1, 0, 0];
  return { az: Math.atan2(u[1], u[0]) * DEG, el: Math.asin(Math.max(-1, Math.min(1, u[2]))) * DEG };
}
export function fromAngles(azDeg, elDeg) {
  const a = azDeg / DEG, e = elDeg / DEG;
  return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)];
}

/** Human-readable direction: "+X", "−Z" or rounded components. */
export function dirName(d, tol = 1e-6) {
  const u = unit(d);
  if (!u) return 'undefined';
  const names = [['+X', [1, 0, 0]], ['−X', [-1, 0, 0]], ['+Y', [0, 1, 0]], ['−Y', [0, -1, 0]], ['+Z', [0, 0, 1]], ['−Z', [0, 0, -1]]];
  for (const [n, a] of names) if (1 - dot(u, a) < tol) return n;
  return `(${u.map((c) => (Math.abs(c) < 5e-4 ? '0' : c.toFixed(3))).join(', ')})`;
}
