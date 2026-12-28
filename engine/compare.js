// Comparison of the action (area under the kinetic energy) between treatments.
//   With repeated plots, each one has its own curve and its own action: the mean of a treatment has the standard error s / √r, with r - 1 degrees of freedom.
//   Without them, the standard error comes from the fit of the curve (delta method), with n - np degrees of freedom.
// Either way the variances may differ, as they do when animals grow: Welch's test for all of them, then Welch's t for each pair, with Holm's adjustment.
import { forces } from './forces.js';
import { qr } from './fit.js';
import { tTwoTail, tCrit, fTail } from './stats.js';

// Area alone, without the grid of forces(): 400 stretches of Gauss-Legendre with 3 points. For the derivatives of the action.
export function area(m, p, lo, hi) {
  const ke = x => { const [y, v] = m.j(x, p); return y * v * Math.abs(v) / 2; };
  if (!Number.isFinite(ke(lo))) return forces(m, p, lo, hi)?.action ?? NaN;
  const n = 400, h = (hi - lo) / n, z = h / 2 * Math.sqrt(.6); let s = 0;
  for (let i = 0; i < n; i++) { const c = lo + h * (i + .5); s += 5 * ke(c - z) + 8 * ke(c) + 5 * ke(c + z); }
  return s * h / 18;
}
// Standard error of the action of a fitted curve: gradient over the parameters and the covariance of the fit. r: a result of fit(). null when the data cannot tell the parameters apart.
export function actionError(m, r, data, lo, hi) {
  if (!(r.df > 0)) return null;
  const p = r.p, free = p.map((_, i) => i).filter(i => i !== m.fixed), slope = (f, j) => { const h = 6e-6 * (Math.abs(p[j]) || 1e-3), q = p.slice(); q[j] = p[j] + h; const u = f(q); q[j] = p[j] - h; return (u - f(q)) / (2 * h); };
  const J = data.map(d => free.map(j => slope(q => m.f(d[0], q), j))), g = free.map(j => slope(q => area(m, q, lo, hi), j));
  if (![...J.flat(), ...g].every(Number.isFinite)) return null;
  const Q = qr(J, new Array(data.length).fill(0), 1e-7); if (!Q) return null;
  const z = []; g.forEach((v, i) => { let t = v / Q.s[i]; for (let k = 0; k < i; k++) t -= Q.R[k][i] * z[k]; z[i] = t / Q.R[i][i]; }); // R'z = g
  const se = r.rmse * Math.hypot(...z); return Number.isFinite(se) ? se : null;
}
// Mean and standard error of the actions of the repeated plots.
export function plots(L) { const n = L.length, mean = L.reduce((a, v) => a + v, 0) / n; return { mean, se: Math.sqrt(L.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1) / n), df: n - 1, n }; }

// T: [{ mean, se, df }]. Welch's F for all, every pair with the p of Holm, and the letters: treatments that share one do not differ at 5%.
export function compare(T, alpha = .05) {
  const k = T.length; if (k < 2 || !T.every(q => Number.isFinite(q.mean) && q.se > 1e-12 * Math.abs(q.mean) && q.df > 0)) return null;
  const w = T.map(q => 1 / q.se ** 2), W = w.reduce((a, v) => a + v, 0), centre = T.reduce((a, q, i) => a + w[i] * q.mean, 0) / W, L = T.reduce((a, q, i) => a + (1 - w[i] / W) ** 2 / q.df, 0);
  const F = T.reduce((a, q, i) => a + w[i] * (q.mean - centre) ** 2, 0) / (k - 1) / (1 + 2 * (k - 2) / (k * k - 1) * L), df1 = k - 1, df2 = (k * k - 1) / (3 * L);
  const pairs = []; for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
    const a = T[i].se ** 2, b = T[j].se ** 2, se = Math.sqrt(a + b), df = (a + b) ** 2 / (a * a / T[i].df + b * b / T[j].df), d = T[i].mean - T[j].mean; pairs.push({ i, j, d, se, df, t: d / se, raw: tTwoTail(d / se, df) });
  }
  let top = 0; [...pairs].sort((a, b) => a.raw - b.raw).forEach((q, n) => { q.p = top = Math.max(top, Math.min(1, q.raw * (pairs.length - n))); });
  return { F, df1, df2, p: fTail(F, df1, df2), pairs, letters: letters(T.map(q => q.mean), (i, j) => pairs.find(q => q.i === Math.min(i, j) && q.j === Math.max(i, j)).p < alpha) };
}
// Compact letters: a set is split in two whenever it holds a pair that differs, and sets inside another one are dropped.
export function letters(means, differ) {
  const k = means.length; let S = [new Set(means.keys())];
  for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) if (differ(i, j)) {
    S = S.flatMap(s => s.has(i) && s.has(j) ? [new Set([...s].filter(v => v !== i)), new Set([...s].filter(v => v !== j))] : [s]);
    S = S.filter((s, a) => !S.some((z, b) => a !== b && [...s].every(v => z.has(v)) && (z.size > s.size || b < a)));
  }
  const best = s => Math.max(...[...s].map(i => means[i])), least = s => Math.min(...[...s].map(i => means[i])); S.sort((a, b) => best(b) - best(a) || least(b) - least(a));
  return means.map((_, i) => S.map((s, n) => s.has(i) ? String.fromCharCode(97 + n) : '').join(''));
}
export const interval = q => { const e = q.se > 0 && q.df > 0 ? tCrit(q.df) * q.se : NaN; return [q.mean - e, q.mean + e]; };
