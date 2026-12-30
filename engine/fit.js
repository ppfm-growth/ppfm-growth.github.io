import { MODELS, BY_ID, PHASES } from './models.js';
import { tTwoTail, tCrit, chi2Crit } from './stats.js';
const BAD = 1e300;

// Least squares by QR (Gram-Schmidt, twice). Returns the coefficients and the sum of squares, or null when the
// columns cannot be told apart. `tol` is the smallest accepted share of a column that the others do not explain.
export function qr(A, y, tol = 1e-9) {
  const n = y.length, m = A[0].length, s = [], R = [], Q = [], b = [], r = y.slice();
  let worst = 1;
  for (let j = 0; j < m; j++) {
    const v = new Array(n); let q = 0;
    for (let i = 0; i < n; i++) { v[i] = A[i][j]; q += v[i] * v[i]; }
    q = Math.sqrt(q); if (!(q > 1e-150) || q === Infinity) return null;
    s[j] = q; for (let i = 0; i < n; i++) v[i] /= q;
    R[j] = new Array(m).fill(0);
    for (let k2 = 0; k2 < 2; k2++) for (let k = 0; k < j; k++) {
      let d = 0; for (let i = 0; i < n; i++) d += Q[k][i] * v[i];
      R[k][j] += d; for (let i = 0; i < n; i++) v[i] -= d * Q[k][i];
    }
    q = 0; for (let i = 0; i < n; i++) q += v[i] * v[i];
    q = Math.sqrt(q); worst = Math.min(worst, q); if (!(q > tol)) return null;
    for (let i = 0; i < n; i++) v[i] /= q;
    R[j][j] = q; Q[j] = v;
    let d = 0; for (let i = 0; i < n; i++) d += v[i] * r[i];
    b[j] = d; for (let i = 0; i < n; i++) r[i] -= d * v[i];
  }
  const x = new Array(m);
  for (let j = m - 1; j >= 0; j--) { let t = b[j]; for (let k = j + 1; k < m; k++) t -= R[j][k] * x[k]; x[j] = t / R[j][j]; }
  let sse = 0; for (let i = 0; i < n; i++) sse += r[i] * r[i];
  return { sse, beta: x.map((v, j) => v / s[j]), R, s, worst };
}

// The sum of squares of qr(A, y) alone, for the search: the same operations in the same order, so the same number to the
// last bit, on columns that are reused from one trial to the next. `row` gives the columns at x. Null where qr would be, or a column is not finite.
// The residuals stay in `left` until the next trial.
const pool = []; let left = null;
function trial(row, X, y, tol = 1e-9) {
  const n = X.length; let m = 0;
  for (let i = 0; i < n; i++) {
    const a = row(X[i]);
    if (!i) for (m = a.length; pool.length <= m;) pool.push(new Float64Array(0));
    if (!i) for (let j = 0; j <= m; j++) if (pool[j].length < n) pool[j] = new Float64Array(n);
    for (let j = 0; j < m; j++) { const z = a[j]; if (z - z !== 0) return null; pool[j][i] = z; }
  }
  const r = pool[m]; for (let i = 0; i < n; i++) r[i] = y[i];
  let sse = 0;
  for (let j = 0; j < m; j++) {
    const v = pool[j]; let q = 0;
    for (let i = 0; i < n; i++) q += v[i] * v[i];
    q = Math.sqrt(q); if (!(q > 1e-150) || q === Infinity) return null;
    if (j) {
      let u = pool[0], d = 0; // each pass takes one column out of v and measures v against the next one
      for (let i = 0; i < n; i++) { const z = v[i] / q; v[i] = z; d += u[i] * z; }
      for (let s = 1; s < 2 * j; s++) { const w = pool[s % j]; let e = 0; for (let i = 0; i < n; i++) { const z = v[i] - d * u[i]; v[i] = z; e += w[i] * z; } u = w; d = e; }
      q = 0; for (let i = 0; i < n; i++) { const z = v[i] - d * u[i]; v[i] = z; q += z * z; }
    } else { const s = q; q = 0; for (let i = 0; i < n; i++) { const z = v[i] / s; v[i] = z; q += z * z; } }
    q = Math.sqrt(q); if (!(q > tol)) return null;
    let d = 0; for (let i = 0; i < n; i++) { const z = v[i] / q; v[i] = z; d += z * r[i]; }
    sse = 0; for (let i = 0; i < n; i++) { const z = r[i] - d * v[i]; r[i] = z; sse += z * z; }
  }
  left = r.length === n ? r : r.subarray(0, n); return sse;
}

// The same for a sum of curves (slots in models.js), where each curve makes one column out of its own share of theta. From one trial to the
// next most curves stay as they were: their columns are kept, and so is the work on the columns before the first that changed.
// Gives a function of theta, with the residuals of the last trial in `left`.
const KEEP = 4; // columns kept for each curve: that of the point being improved and those of the steps around it
function together(slots, X, y, tol = 1e-9) {
  const n = X.length, m = slots.length, use = new Array(m).fill(null), V = slots.map(() => new Float64Array(n)), R = slots.map(() => new Float64Array(n)), sums = new Array(m);
  const kept = slots.map(q => Array.from({ length: KEEP }, () => ({ at: new Array(q.np).fill(NaN), v: new Float64Array(n), ok: false }))), turn = new Array(m).fill(0);
  const column = (j, t) => {
    const { from, np, fill } = slots[j], K = kept[j];
    next: for (let i = 0; i < KEEP; i++) { const a = K[i].at; for (let k = 0; k < np; k++) if (a[k] !== t[from + k]) continue next; return K[i]; }
    let i = turn[j]; if (K[i] === use[j]) i = (i + 1) % KEEP; turn[j] = (i + 1) % KEEP;
    const c = K[i]; for (let k = 0; k < np; k++) c.at[k] = t[from + k]; c.ok = fill(X, c.v, t); return c;
  };
  const now = new Array(m);
  return t => {
    for (let j = 0; j < m; j++) if (!(now[j] = column(j, t)).ok) return null;
    let j = 0; while (j < m && use[j] === now[j]) j++;
    for (let k = j; k < m; k++) use[k] = null;
    for (; j < m; j++) {
      const a = now[j].v, v = V[j], r = R[j], p = j ? R[j - 1] : y; let q = 0;
      for (let i = 0; i < n; i++) { const z = a[i]; q += z * z; }
      q = Math.sqrt(q); if (!(q > 1e-150) || q === Infinity) return null;
      if (j) {
        let u = V[0], d = 0;
        for (let i = 0; i < n; i++) { const z = a[i] / q; v[i] = z; d += u[i] * z; }
        for (let s = 1; s < 2 * j; s++) { const w = V[s % j]; let e = 0; for (let i = 0; i < n; i++) { const z = v[i] - d * u[i]; v[i] = z; e += w[i] * z; } u = w; d = e; }
        q = 0; for (let i = 0; i < n; i++) { const z = v[i] - d * u[i]; v[i] = z; q += z * z; }
      } else { const s = q; q = 0; for (let i = 0; i < n; i++) { const z = a[i] / s; v[i] = z; q += z * z; } }
      q = Math.sqrt(q); if (!(q > tol)) return null;
      let d = 0; for (let i = 0; i < n; i++) { const z = v[i] / q; v[i] = z; d += z * p[i]; }
      let sse = 0; for (let i = 0; i < n; i++) { const z = p[i] - d * v[i]; r[i] = z; sse += z * z; }
      sums[j] = sse; use[j] = now[j];
    }
    left = R[m - 1]; return sums[m - 1];
  };
}

export function nelderMead(f, x0, step, iters = 1500) {
  const n = x0.length; let S = [x0, ...x0.map((_, i) => x0.map((v, j) => i === j ? v + step[j] : v))].map(x => [f(x), x]);
  let mark = null, since = 0, span = 1, whole = true; const c = new Array(n); // whole: every vertex is new, not only the last
  const at = (k, w) => { const x = new Array(n); for (let j = 0; j < n; j++) x[j] = c[j] + k * (w[j] - c[j]); return [f(x), x]; };
  for (let it = 0; it < iters; it++) {
    if (whole) { S.sort((a, b) => a[0] - b[0]); whole = false; }
    else { const v = S[n]; let i = n; while (i > 0 && S[i - 1][0] > v[0]) { S[i] = S[i - 1]; i--; } S[i] = v; } // only the last one changed: it goes where a sort would put it
    if (S[n][0] - S[0][0] <= 1e-14 * Math.abs(S[0][0]) && S[n][1].every((v, j) => Math.abs(v - S[0][1][j]) <= 1e-8 * (Math.abs(v) + 1e-8))) break;
    // At the limit of the arithmetic the simplex goes round the same positions for ever. Each step depends only on the one before,
    // so once a position comes back, the whole turns left to do are skipped: the answer is the one the last step would give.
    since++; if (mark && S.every((v, i) => v === mark[i] || (v[0] === mark[i][0] && v[1].every((u, j) => Object.is(u, mark[i][1][j]))))) { iters = it + (iters - it) % since; mark = null; span = Infinity; if (it === iters) break; } else if (since >= span) { mark = S.slice(); since = 0; span *= 2; }
    for (let j = 0; j < n; j++) { let t = 0; for (let i = 0; i < n; i++) t += S[i][1][j]; c[j] = t / n; }
    const w = S[n][1], r = at(-1, w);
    if (r[0] < S[0][0]) { const e = at(-2, w); S[n] = e[0] < r[0] ? e : r; }
    else if (r[0] < S[n - 1][0]) S[n] = r;
    else {
      const k = at(r[0] < S[n][0] ? -.5 : .5, w);
      if (k[0] < Math.min(r[0], S[n][0])) S[n] = k;
      else whole = true, S = S.map((v, i) => { if (!i) return v; const x = v[1].map((u, j) => (u + S[0][1][j]) / 2); return [f(x), x]; });
    }
  }
  return S.sort((a, b) => a[0] - b[0])[0];
}

// Levenberg-Marquardt on theta alone; `solve` gives the sum of squares left by the best linear coefficients for each theta, or null, with the residuals in `left`.
const room = k => ({ e: new Float64Array(k), o: new Float64Array(k) }); let desk = { n: 0, size: 0 }; // kept from one call to the next
export function marquardt(solve, t0, step, iters = 80) {
  let t = t0, sse = solve(t), mu = 1e-2; if (sse === null) return [BAD, t0];
  const n = t.length, size = left.length;
  if (desk.n !== n || desk.size !== size) desk = { n, size, ...room(size), J: t.map(() => new Float64Array(size)), A: t.map(() => new Float64Array(n)), M: t.map(() => new Float64Array(n + 1)), g: new Float64Array(n), d: new Float64Array(n) };
  const { J, A, M, g, d } = desk; let { e, o } = desk; // e: the residuals at t; o: those of the step tried
  e.set(left);
  for (let it = 0; it < iters && mu < 1e12; it++) {
    const u = t.slice();
    let all = true;
    for (let j = 0; j < n; j++) {
      let h = 1e-4 * step[j]; u[j] = t[j] + h; if (solve(u) === null) { u[j] = t[j] - h; h = -h; if (solve(u) === null) { all = false; break; } }
      u[j] = t[j]; const c = J[j], w = left; for (let i = 0; i < size; i++) c[i] = (w[i] - e[i]) / h;
    }
    if (!all) break;
    for (let a = 0; a < n; a++) { const p = J[a]; for (let b = a; b < n; b++) { const q = J[b]; let s = 0; for (let i = 0; i < size; i++) s += p[i] * q[i]; A[a][b] = A[b][a] = s; } let s = 0; for (let i = 0; i < size; i++) s += p[i] * e[i]; g[a] = s; }
    let moved = false;
    while (mu < 1e12) {
      for (let i = 0; i < n; i++) { const r = M[i], a = A[i]; for (let j = 0; j < n; j++) r[j] = a[j] + (i === j ? mu * (a[j] || 1e-30) : 0); r[n] = -g[i]; } // Gauss elimination
      for (let c = 0; c < n; c++) { let k = c; for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[k][c])) k = i; const w = M[c]; M[c] = M[k]; M[k] = w; for (let i = c + 1; i < n; i++) { const f = M[i][c] / M[c][c]; for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j]; } }
      for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * d[j]; d[i] = s / M[i][i]; }
      const v = new Array(n); let fine = true; for (let j = 0; j < n; j++) { v[j] = t[j] + Math.max(-4 * step[j], Math.min(4 * step[j], d[j])); if (!Number.isFinite(v[j])) fine = false; }
      const w = fine ? solve(v) : null;
      if (w !== null && w < sse) { moved = sse - w > 1e-13 * sse; t = v; sse = w; o.set(left); const z = e; e = o; o = z; mu = Math.max(mu / 8, 1e-12); break; }
      mu *= 5;
    }
    if (!moved) break;
  }
  return [sse, t];
}

export function context(data) {
  const xs = [...new Set(data.map(d => d[0]))].sort((a, b) => a - b), lo = xs[0], hi = xs.at(-1);
  const gaps = xs.slice(1).map((v, i) => v - xs[i]).sort((a, b) => a - b);
  return { lo, hi, L: hi - lo, mid: (lo + hi) / 2, gap: gaps[gaps.length >> 1], nx: xs.length, dip: dip(data, xs) };
}
// The stretch where the data fall before they grow, or null. Both the fall and the recovery must be at least 10% of the range of y, over
// 3 points or more: less than that is what a lag phase shows by chance.
function dip(data, xs) {
  const y = xs.map(x => { const v = data.filter(d => d[0] === x).map(d => d[1]); return v.reduce((a, b) => a + b, 0) / v.length; }), low = Math.min(...y), k = y.indexOf(low), some = .1 * (Math.max(...y) - low);
  if (!(some > 0) || k < 2 || y[0] - low < some || Math.max(...y.slice(k)) - low < some || Math.max(...y.slice(0, k)) - y[0] > some) return null;
  const gaps = xs.slice(1, k + 1).map((v, i) => v - xs[i]).sort((a, b) => a - b); return { lo: xs[0], hi: xs[k], L: xs[k] - xs[0], gap: gaps[gaps.length >> 1] };
}

// Derivative of the curve at x with respect to each parameter of the list `free`.
export const slopes = (f, p, free) => free.map(j => { const v = p[j], h = 6e-6 * (Math.abs(v) || 1e-3), q = p.slice(); q[j] = v + h; const u = f(q); q[j] = v - h; return (u - f(q)) / (2 * h); });

// Statistics of a curve with given parameters; also used in the tests with the parameters Excel found.
export function statistics(m, p, data) {
  const n = data.length, k = m.np + 1, df = n - m.np, mean = data.reduce((a, d) => a + d[1], 0) / n;
  const pred = data.map(d => m.f(d[0], p));
  const sse = data.reduce((a, d, i) => a + (d[1] - pred[i]) ** 2, 0), sst = data.reduce((a, d) => a + (d[1] - mean) ** 2, 0);
  const ll = n * Math.log(Math.max(sse, 1e-24 * sst) / n);
  const r = {
    p, n, np: m.np, df, sse, sst, pred, r2: 1 - sse / sst, r2adj: df > 0 ? 1 - (sse / df) / (sst / (n - 1)) : null,
    rmse: df > 0 ? Math.sqrt(sse / df) : null, bic: ll + k * Math.log(n),
    aicc: n - k - 1 > 0 ? ll + 2 * k + 2 * k * (k + 1) / (n - k - 1) : null, se: null, lo: null, hi: null, pv: null,
  };
  // The workbook's adequacy test: Qm = sum of residual^2 / predicted, against chi-square with n - np - 1 degrees of freedom (never more than n - 4). It only means something when every predicted value is positive.
  const dq = n - Math.max(m.np, 3) - 1; r.qm = data.reduce((a, d, i) => a + (d[1] - pred[i]) ** 2 / pred[i], 0); r.chi = dq > 0 ? chi2Crit(dq) : null;
  if (df > 0) {
    // A parameter the data cannot tell from another one (m.fixed) is left out and gets no standard error.
    const free = p.map((_, i) => i).filter(i => i !== m.fixed), J = data.map(d => free.map(j => { const v = p[j];
      const h = 6e-6 * (Math.abs(v) || 1e-3), q = p.slice(); q[j] = v + h; const u = m.f(d[0], q); q[j] = v - h; return (u - m.f(d[0], q)) / (2 * h);
    }));
    const Q = J.every(r2 => r2.every(Number.isFinite)) ? qr(J, new Array(n).fill(0), 1e-7) : null;
    if (Q) {
      const { R, s } = Q, np = free.length, inv = []; // inverse of R, one column at a time
      for (let c = 0; c < np; c++) { const v = new Array(np).fill(0); for (let i = c; i >= 0; i--) { let t = i === c ? 1 : 0; for (let q = i + 1; q <= c; q++) t -= R[i][q] * v[q]; v[i] = t / R[i][i]; } inv.push(v); }
      const tc = tCrit(df);
      r.se = p.map(() => null); free.forEach((j, i) => { r.se[j] = r.rmse * Math.hypot(...inv.map(v => v[i])) / s[i]; });
      const each = f => p.map((v, i) => r.se[i] === null ? null : f(v, r.se[i]));
      r.pv = each((v, e) => tTwoTail(v / e, df)); r.lo = each((v, e) => v - tc * e); r.hi = each((v, e) => v + tc * e);
      r.tc = tc; r.free = free; r.root = free.map((_, i) => inv.map(v => r.rmse * v[i] / s[i])); // root times its transpose is the covariance of the free parameters
    }
  }
  return r;
}

// Curves of a sum that cancel each other: one rises and another falls, both by more than the data ever change. The fit can
// look excellent, but the phases mean nothing. Such a solution is kept only when there is no other, and is flagged.
const opposed = (b, y) => Math.min(Math.max(...b), -Math.min(...b)) > Math.max(...y) - Math.min(...y);

// Every point of the grid, from the best to the worst (the first one first when equal), as [sum of squares, theta].
function every(V, cost) {
  let grid = [[]]; for (const v of V) grid = grid.flatMap(g => v[0].map(z => [...g, z]));
  return grid.map(t => [cost(t) ?? BAD, t]).filter(g => g[0] < BAD).sort((a, b) => a[0] - b[0]);
}
// The same for a sum of curves. Each curve has few columns in the grid, and the work on the first ones serves every combination with the
// next: the operations are those of together(), in the same order. The phases are in order, so a curve only goes with those centred after it.
// The points come one at a time, as most are never asked for.
function* survey(m, V, X, y, tol = 1e-9) {
  const n = X.length, K = m.slots.length, last = K - 1, at = new Array(V.length).fill(0), cost = [], who = [];
  const sets = m.slots.map(({ from, np, mid, fill }) => {
    let own = [[]]; for (let k = 0; k < np; k++) own = own.flatMap(g => V[from + k][0].map(z => [...g, z]));
    return own.map(p => {
      if (!p.every((z, k) => z >= V[from + k][1] && z <= V[from + k][2])) return null;
      const v = new Float64Array(n); p.forEach((z, k) => { at[from + k] = z; }); if (!fill(X, v, at)) return null;
      let q = 0; for (let i = 0; i < n; i++) q += v[i] * v[i]; q = Math.sqrt(q); if (!(q > 1e-150) || q === Infinity) return null;
      for (let i = 0; i < n; i++) v[i] /= q; return { p, v, mid: p[mid], first: 0 }; // first: what it has in common with the first column in use
    });
  });
  const Q = m.slots.map(() => new Float64Array(n)), R = m.slots.map(() => new Float64Array(n)), t = new Array(V.length).fill(0);
  const go = (j, code) => {
    const { from, np } = m.slots[j], S = sets[j], v = Q[j], r = R[j], p = j ? R[j - 1] : y, before = j ? t[m.slots[j - 1].from + m.slots[j - 1].mid] : -Infinity, u0 = Q[0];
    for (let a = 0; a < S.length; a++) {
      const c = S[a]; if (!c || !(before < c.mid)) continue;
      for (let k = 0; k < np; k++) t[from + k] = c.p[k];
      if (j === last && !m.ok(t)) continue;
      const w0 = c.v; let q = 0;
      if (!j) for (let i = 0; i < n; i++) { const z = w0[i]; v[i] = z; q += z * z; }
      else {
        let u = u0, d = 0, from0 = w0;
        if (j === 1) { for (let i = 0; i < n; i++) d += u[i] * w0[i]; } else d = c.first;
        for (let s = 1; s < 2 * j; s++) { const w = Q[s % j]; let e = 0; for (let i = 0; i < n; i++) { const z = from0[i] - d * u[i]; v[i] = z; e += w[i] * z; } u = w; d = e; from0 = v; }
        for (let i = 0; i < n; i++) { const z = from0[i] - d * u[i]; v[i] = z; q += z * z; }
      }
      q = Math.sqrt(q); if (!(q > tol)) continue;
      let d = 0; for (let i = 0; i < n; i++) { const z = v[i] / q; v[i] = z; d += z * p[i]; }
      if (j === last) { let sse = 0; for (let i = 0; i < n; i++) { const z = p[i] - d * v[i]; sse += z * z; } if (sse < BAD) { cost.push(sse); who.push(code * S.length + a); } continue; }
      for (let i = 0; i < n; i++) r[i] = p[i] - d * v[i];
      if (!j && K > 2) for (const c of sets[2]) if (c) { let e = 0; for (let i = 0; i < n; i++) e += v[i] * c.v[i]; c.first = e; }
      go(j + 1, code * S.length + a);
    }
  };
  go(0, 0);
  // a heap: the best on top
  const H = Uint32Array.from(cost, (_, i) => i), less = (a, b) => cost[a] < cost[b] || (cost[a] === cost[b] && a < b); let size = H.length;
  const sink = i => { const z = H[i]; for (;;) { let k = 2 * i + 1; if (k >= size) break; if (k + 1 < size && less(H[k + 1], H[k])) k++; if (!less(H[k], z)) break; H[i] = H[k]; i = k; } H[i] = z; };
  for (let i = (size >> 1) - 1; i >= 0; i--) sink(i);
  while (size) {
    const i = H[0]; H[0] = H[--size]; sink(0);
    const p = []; let code = who[i]; for (let j = last; j >= 0; j--) { const S = sets[j]; p.unshift(...S[code % S.length].p); code = Math.floor(code / S.length); }
    yield [cost[i], p];
  }
}

// reason: why the model was not fitted. flags: what the reader should know about the curve that was.
export function fit(m, data) {
  const c = context(data), n = data.length;
  if (m.minX !== undefined && c.lo < m.minX) return { id: m.id, reason: 'negative' };
  if (n <= m.np || c.nx < m.np) return { id: m.id, reason: 'few' };
  const y = data.map(d => d[1]), stride = Math.max(1, Math.floor(n / 150));
  const small = data.filter((_, i) => i % stride === 0 || i === n - 1), ySmall = small.map(d => d[1]), x = data.map(d => d[0]), xSmall = small.map(d => d[0]);
  let best = null;
  const book = m; for (const [m, s] of [...(book.signs ?? [1]).map(s => [book, s]), ...(book.dip && c.dip ? [[{ ...book, ...book.dip }, 1]] : [])]) {
    const V = m.vars(c, s);
    const sumOf = m.slots && new Map([xSmall, x].map((X, i) => [X, together(m.slots, X, i ? y : ySmall)]));
    const solve = (t, X, Y) => {
      for (let j = 0; j < t.length; j++) if (!(t[j] >= V[j][1] && t[j] <= V[j][2])) return null;
      if (m.ok && !m.ok(t)) return null;
      return sumOf ? sumOf.get(X)(t) : trial(m.phi(t, s, c), X, Y);
    };
    const step = V.map(v => (v[0].at(-1) - v[0][0]) / (v[0].length - 1) / 2), few = t => solve(t, xSmall, ySmall), all = t => solve(t, x, y);
    const chosen = []; // the best starts, kept apart from each other
    for (const g of m.slots ? survey(m, V, xSmall, ySmall) : every(V, few)) { if (chosen.length >= (m.sum ? 40 : V.length > 3 ? 16 : 8)) break; if (chosen.every(q => q[1].some((v, j) => Math.abs(v - g[1][j]) > 2.5 * step[j]))) chosen.push(g); }
    // Long data sets are searched on a sample; the best solutions are then finished on every point.
    const from = chosen.map(g => marquardt(few, g[1], step)).sort((a, b) => a[0] - b[0]).slice(0, m.sum ? 8 : 4);
    for (const [, t0] of from) {
      const a = marquardt(all, t0, step), b = nelderMead(t => solve(t, x, y) ?? BAD, a[1], step.map(v => v / 20), 500);
      if (!(b[0] < BAD) || (best && b[0] >= best.sse && !best.void)) continue;
      const beta = qr(x.map(m.phi(b[1], s, c)), y).beta, z = !!m.sum && opposed(beta, y);
      if (!best || (z === best.void ? b[0] < best.sse : best.void)) best = { sse: b[0], t: b[1], s, V, beta, void: z, out: m.out };
    }
  }
  if (!best) return { id: m.id, reason: 'fail' };
  const p = best.out(best.t, best.beta, best.s, c);
  if (!p.every(Number.isFinite)) return { id: m.id, reason: 'fail' };
  const r = { id: m.id, ...statistics(m, p, data), flags: [] };
  if (!Number.isFinite(r.sse) || r.sse > best.sse * 1.001 + 1e-9 * r.sst) return { id: m.id, reason: 'fail' };
  const near = best.t.some((v, j) => { const [, a, b] = best.V[j], e = 1e-3 * (b - a); return v - a < e || b - v < e; });
  if (near) r.flags.push('limit');
  if (r.df > 0 && !r.se) r.flags.push('singular');
  if (best.void) r.flags.push('cancel');
  if (m.sum && n < 2 * m.np) r.flags.push('thin');
  const ys = data.map(d => d[1]), a = Math.min(...ys), b = Math.max(...ys);
  for (let i = 0; i <= 400; i++) { const v = m.f(c.lo + c.L * i / 400, p); if (!Number.isFinite(v) || v > b + .35 * (b - a) || v < a - .35 * (b - a)) { if (n > 0 && Math.max(...r.pred) <= b + .3 * (b - a) && Math.min(...r.pred) >= a - .3 * (b - a)) r.flags.push('swing'); break; } }
  return r;
}

// Order by AICc. Models whose sum of squares coincides are the same curve written differently and share a place.
export function rank(results) {
  const ok = results.filter(r => !r.reason && r.aicc !== null).sort((a, b) => a.aicc - b.aicc || a.np - b.np), out = [];
  ok.forEach((r, i) => {
    const q = out[i - 1], same = q && q.np === r.np && Math.abs(q.sse - r.sse) <= 1e-6 * Math.max(r.sse, 1e-12 * r.sst);
    out.push({ ...r, place: same ? q.place : i + 1, delta: r.aicc - ok[0].aicc });
  });
  for (const r of out) r.twins = out.filter(q => q !== r && q.place === r.place).map(q => q.id);
  return { ranked: out, rest: results.filter(r => r.reason || r.aicc === null) };
}
// The best sum of two curves, the best of three and the one to suggest, out of all those tried. Fits with a warning (other than few
// points) are left out: among so many, some look good by chance or through curves that make no sense. The sum of three is suggested
// only when it is at least 2 units of AICc better: below that the simpler one wins. show: up to three for the list, those first.
export function choose(results) {
  const good = results.filter(r => !r.reason && r.aicc !== null && r.flags.every(f => f === 'thin')).sort((a, b) => a.aicc - b.aicc), best = k => good.find(r => PHASES(BY_ID[r.id]) === k), two = best(2), three = best(3);
  const first = two && three ? (two.aicc - three.aicc < 2 ? two : three) : two ?? three; return { first: first?.id, two: two?.id, three: three?.id, show: [...new Set([two, three, ...good])].filter(Boolean).slice(0, 3).map(r => r.id) };
}
export const fitAll = (data, done) => MODELS.map((m, i) => { const r = fit(m, data); done?.(i + 1, MODELS.length); return r; });
export { MODELS, BY_ID };
