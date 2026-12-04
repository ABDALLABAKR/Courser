// Number formatting for KaTeX: 3 significant figures, scientific notation outside 0.01 … 10⁴.

export function fmtTex(x, sig = 3) {
  if (!Number.isFinite(x)) return '\\infty';
  if (x === 0) return '0';
  const ax = Math.abs(x);
  const e = Math.floor(Math.log10(ax));
  if (e >= -2 && e < 4) {
    // fixed notation with `sig` significant figures, no trailing exponent
    const decimals = Math.max(0, sig - 1 - e);
    return (x < 0 ? '-' : '') + ax.toFixed(Math.min(decimals, 10));
  }
  const m = ax / Math.pow(10, e);
  let ms = m.toFixed(sig - 1);
  let ee = e;
  if (parseFloat(ms) >= 10) { ms = (m / 10).toFixed(sig - 1); ee += 1; }
  return `${x < 0 ? '-' : ''}${ms}\\times10^{${ee}}`;
}

export function unitTex(u) {
  return `\\mathrm{${u.replace('/', '/').replace('·', '\\cdot ')}}`;
}

/** Plain-text number for labels in the 3D scene. */
export function fmtText(x, sig = 3) {
  if (!Number.isFinite(x)) return '∞';
  if (x === 0) return '0';
  const ax = Math.abs(x);
  const e = Math.floor(Math.log10(ax));
  if (e >= -2 && e < 4) return x.toFixed(Math.max(0, sig - 1 - e));
  const sup = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const m = (ax / Math.pow(10, e)).toFixed(sig - 1);
  return `${x < 0 ? '−' : ''}${m}×10${String(e).split('').map((c) => sup[c]).join('')}`;
}
