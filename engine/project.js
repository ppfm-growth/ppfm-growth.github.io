// Projection beyond the data. The prediction interval of a single curve is far too narrow there: it takes the curve as the true one. So the range shown has three parts:
//   the error of the curve itself (delta method), what the other good curves say (weights of Akaike) and how far the projection missed when the last points of these same data were hidden.
import { fitAll, rank } from './fit.js';
import { BY_ID, USES } from './models.js';
import { valueAt, whereIs } from './calc.js';
const { abs, exp, max, min, sqrt, hypot } = Math;
const mean = L => L.reduce((a, b) => a + b, 0) / L.length;

// The data already fall from their highest value, by more than 10% of the range of y: only then a curve that rises and falls may take part. The highest of the last three values, not their mean: in data that still speed up, the mean is far below the last one.
export const falling = P => { const M = new Map(); P.forEach(([x, y]) => { M.has(x) ? M.get(x).push(y) : M.set(x, [y]); }); const y = [...M].sort((a, b) => a[0] - b[0]).map(q => mean(q[1])), top = max(...y); return top - max(...y.slice(-3)) > .1 * (top - min(...y)); };
export const sound = (L, P) => { const f = falling(P); return L.filter(r => r.root && !r.flags.length && (f || !USES.fall(BY_ID[r.id]))); };

// Hides the last part of the measurements. null when what is left is too little for a fit.
export function hide(P, part) {
  const xs = [...new Set(P.map(p => p[0]))].sort((a, b) => a - b), k = max(2, Math.round(xs.length * part)), at = xs[xs.length - k - 1], kept = P.filter(p => p[0] <= at);
  return xs.length - k >= 5 && kept.length >= 7 ? { kept, last: P.filter(p => p[0] > at), at, end: xs.at(-1) } : null;
}
// Hides the last 15, 25, 35 and 45% in turn, fits again and compares. rate: the largest error per unit of x; show: the trial with the last 25%, or the nearest to it.
export function trial(P) {
  let rate = 0, n = 0, show = null; const seen = new Set();
  for (const part of [.25, .15, .35, .45]) {
    const h = hide(P, part); if (!h || seen.has(h.at)) continue; seen.add(h.at); const r = sound(rank(fitAll(h.kept)).ranked, h.kept)[0]; if (!r) continue;
    const rows = h.last.map(([x, y]) => { const v = BY_ID[r.id].f(x, r.p); return { x, y, v, e: v - y }; }); if (!rows.every(q => Number.isFinite(q.v))) continue;
    n++; rate = max(rate, max(...rows.map(q => abs(q.e))) / (h.end - h.at)); show ??= { id: r.id, at: h.at, rows };
  }
  return n ? { rate, n, show } : null;
}
// r: the curve of the projection; L: every ranked fit; test: a result of trial() or null; end: the last x of the data. -> x => { x, y, w (half-width, null when it cannot be told), from and to (the range, never below zero when no measurement is), lo, hi (lowest and highest of the good curves) }
export function projector(r, L, P, test, end) {
  const m = BY_ID[r.id], best = L[0]?.aicc ?? r.aicc, G = [...new Set([r, ...sound(L, P).filter(q => q.aicc - best <= 10)])], low = min(...G.map(q => q.aicc)), w = G.map(q => exp((low - q.aicc) / 2)), W = w.reduce((a, b) => a + b, 0), floor = P.every(p => p[1] >= 0) ? 0 : -Infinity;
  return x => {
    const y = m.f(x, r.p); if (!r.root) return { x, y, w: null, from: y, to: y, lo: y, hi: y }; let s = 0, lo = y, hi = y;
    G.forEach((q, i) => { const v = q === r ? y : BY_ID[q.id].f(x, q.p), one = valueAt(BY_ID[q.id], q, x).one; if (!Number.isFinite(v) || one === null) return; s += w[i] / W * ((one / q.tc) ** 2 + (v - y) ** 2); if (q.aicc - low <= 4 || q === r) { lo = min(lo, v); hi = max(hi, v); } });
    const e = hypot(r.tc * sqrt(s), (test?.rate ?? 0) * max(0, x - end)); const w1 = Number.isFinite(e) ? e : null; return { x, y, w: w1, from: max(floor, y - w1), to: y + w1, lo, hi };
  };
}
// The goal: y to be reached, by x = by. P: the data, in order of x. up: the goal is reached by growing; false when it is below the end of data that fall (a tumour under treatment).
// state: 'ahead' or 'late' when the whole range is on one side of the goal at that x; otherwise 'near', with the side of the curve itself.
export function goal(r, project, P, data, end, aim, by) {
  const last = P.at(-1)[1], up = aim >= last || (last >= P[0][1] && !falling(P)), q = project(by), side = (q.y - aim) * (up ? 1 : -1), meets = whereIs(BY_ID[r.id], r, data, aim), met = meets.find(z => z.x > end) ?? meets[0] ?? null;
  return { up, ...q, side, state: q.w === null ? null : abs(side) <= q.w ? 'near' : side > 0 ? 'ahead' : 'late', met: met && { x: met.x, done: met.x <= end } };
}
// "4.508" typed in Portuguese or Spanish: is it 4508 (big) or 4.508 (v)? The one nearer in size to the largest of the data, L.
export const bigger = (v, big, L) => { const hi = max(...L.map(abs)), far = z => abs(Math.log(abs(z) / hi)); return Number.isNaN(v) || far(big) < far(v); };
