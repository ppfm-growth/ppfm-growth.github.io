// Values read from a fitted curve, each with its 95% interval (delta method: the covariance of the parameters carried to the value).
import { slopes } from './fit.js';
import { area, actionError } from './compare.js';
const { abs, max, hypot, sqrt } = Math;

// Half-width of the 95% interval of a quantity whose derivatives with respect to the free parameters are g; null when it cannot be told.
const half = (r, g) => { let t = 0; for (let c = 0; c < g.length; c++) { let q = 0; for (let i = 0; i < g.length; i++) q += g[i] * r.root[i][c]; t += q * q; } const e = r.tc * sqrt(t); return Number.isFinite(e) ? e : null; };
const grad = (r, f) => slopes(f, r.p, r.free);

// The curve at x: mean = half-width of the confidence interval of the curve; one = the same for a new observation (prediction).
export function valueAt(m, r, x) {
  const y = m.f(x, r.p), mean = r.root ? half(r, grad(r, p => m.f(x, p))) : null; return { x, y, mean, one: mean === null ? null : hypot(mean, r.tc * r.rmse) };
}

// Every x in [a, b] where g changes sign. Jumps through infinity are not crossings.
export function crossings(g, a, b, n = 2000) {
  const out = []; let u = a, gu = g(a); if (gu === 0) out.push(a);
  for (let i = 1; i <= n; i++) {
    const v = a + (b - a) * i / n, gv = g(v);
    if (gv === 0) { if (gu !== 0) out.push(v); }
    else if (gu * gv < 0) { let p = u, q = v; for (let k = 0; k < 80; k++) { const c = (p + q) / 2; g(c) * gu > 0 ? p = c : q = c; } const x = (p + q) / 2; if (abs(g(x)) <= abs(gu) + abs(gv)) out.push(x); }
    u = v; gu = gv;
  }
  return out;
}

// c: { lo, hi, L } of the data. Highest (s = 1) or lowest (s = -1) point of the curve inside the data.
export function extreme(m, r, c, s = 1) {
  const f = x => s * m.f(x, r.p), N = 2000, at = i => c.lo + c.L * i / N; let best = 0, top = -Infinity;
  for (let i = 0; i <= N; i++) { const v = f(at(i)); if (v > top) { top = v; best = i; } }
  let a = at(max(best - 1, 0)), b = at(Math.min(best + 1, N));
  for (let k = 0; k < 90; k++) { const u = a + (b - a) * .381966, v = b - (b - a) * .381966; f(u) >= f(v) ? b = v : a = u; }
  let x = (a + b) / 2; const edge = x - c.lo < 1e-6 * c.L || c.hi - x < 1e-6 * c.L; if (edge) x = x - c.lo < c.hi - x ? c.lo : c.hi;
  const [y, , bend] = m.j(x, r.p); // at the top the velocity is zero for any parameters: dx/dp = -(d velocity/dp) / acceleration
  return { x, y, edge, se: edge || !r.root ? null : half(r, grad(r, p => m.j(x, p)[1]).map(v => -v / bend)) };
}

// Inflections where the curve is fastest, rising or falling: the acceleration changes sign there, so dx/dp = -(d acceleration/dp) / slope of the acceleration.
export function inflections(m, r, lo, hi) {
  const L = hi - lo, h = 1e-5 * L, fast = max(...Array.from({ length: 201 }, (_, i) => abs(m.j(lo + L * i / 200, r.p)[1])).filter(Number.isFinite));
  return crossings(x => m.j(x, r.p)[2], lo, hi).filter(x => x - h > lo && x + h < hi).flatMap(x => {
    const [y, v] = m.j(x, r.p), a = m.j(x - h, r.p)[2], b = m.j(x + h, r.p)[2], up = Math.sign(v); if (!(abs(v) > 1e-6 * fast) || !(up * a > 0 && up * b < 0)) return [];
    return [{ x, y, v, se: r.root ? half(r, grad(r, p => m.j(x, p)[2]).map(q => -q * 2 * h / (b - a))) : null }];
  });
}

// The level the curve tends to as x grows, as a function of the parameters, or null when there is none.
function plateau(m, p, c) {
  const [u, v] = [c.hi + 1e9 * c.L, c.hi + 1e11 * c.L].map(x => q => m.f(x, q)), a = u(p), b = v(p); return Number.isFinite(a) && Number.isFinite(b) && abs(a - b) <= 1e-6 * max(abs(a), abs(b), 1e-300) ? v : null;
}
// Interval of x where the curve meets `level(p)`: dx/dp = (d level/dp - d curve/dp) / velocity.
function meet(m, r, c, x, level) {
  const [y, v] = m.j(x, r.p), out = x > c.hi + 1e-9 * c.L; return { x, y, out, se: !r.root || !v ? null : half(r, grad(r, p => level(p) - m.f(x, p)).map(q => q / v)) };
}
const REACH = 2; // looks this many times the range of the data beyond its end
// x values where the curve is equal to y.
export const whereIs = (m, r, c, y) => crossings(x => m.f(x, r.p) - y, c.lo, c.hi + REACH * c.L, 6000).map(x => meet(m, r, c, x, () => y));

// x where the curve reaches `part` of its highest value (base 'max') or of its whole change since the start of the data (base 'gain').
// The highest value is the plateau, when the curve rises to one, or the maximum inside the data.
export function reach(m, r, c, part, base) {
  const flat = plateau(m, r.p, c), y0 = p => m.f(c.lo, p), hi = extreme(m, r, c, 1), lo = extreme(m, r, c, -1), at = q => p => m.f(q.x, p), v = flat ? flat(r.p) : NaN;
  const top = v > hi.y - 1e-9 * abs(hi.y) ? flat : at(hi), low = v < lo.y + 1e-9 * abs(lo.y) ? flat : at(lo), start = y0(r.p);
  const down = base === 'gain' && start - low(r.p) > top(r.p) - start, end = down ? low : top;
  const level = base === 'gain' ? p => y0(p) + part * (end(p) - y0(p)) : p => part * end(p), y = level(r.p);
  return { y, end: end(r.p), plateau: end === flat, down, at: crossings(x => m.f(x, r.p) - y, c.lo, c.hi + REACH * c.L, 6000).map(x => meet(m, r, c, x, level)) };
}

// Action between two values of x.
export function actionIn(m, r, data, a, b) { const se = r.root ? actionError(m, r, data, a, b) : null; return { a, b, value: area(m, r.p, a, b), se: se === null ? null : r.tc * se }; }

// The curve at lo, at every multiple of step after it and at hi, with what is gained since the previous one. rgr: velocity as a share of y; action: added up from lo.
export const ROWS = 400;
export function schedule(m, p, lo, hi, step) {
  const k = Math.floor(lo / step + 1e-9), n = Math.min(ROWS, Math.max(0, Math.floor(hi / step + 1e-9) - k)), xs = [lo, ...Array.from({ length: n }, (_, i) => +((k + 1 + i) * step).toPrecision(12))]; if (n < ROWS && hi - xs.at(-1) > 1e-9 * (hi - lo)) xs.push(hi);
  let sum = 0; return xs.map((x, i) => { const [y, v, a] = m.j(x, p), gain = i ? y - m.f(xs[i - 1], p) : null; if (i) sum += area(m, p, xs[i - 1], x, 60); return { x, y, gain, mean: i ? gain / (x - xs[i - 1]) : null, v, rgr: v / y, a, g: v * a, action: sum }; });
}
// About ten rows, by a round number.
export function stepFor(L) { const raw = L / 10, k = 10 ** Math.floor(Math.log10(raw)); return +([1, 2, 5, 10].find(s => s * k >= raw * .999) * k).toPrecision(6); }
// What the curve is doing at x, by its velocity and acceleration: 'lag' and 'flat' below 5% of the highest speed within the data, before and after it; 'fall', 'up' and 'slow'.
export function stages(m, p, c) {
  let top = 0, at = c.lo; for (let i = 0; i <= 400; i++) { const x = c.lo + c.L * i / 400, v = abs(m.j(x, p)[1]); if (Number.isFinite(v) && v > top) { top = v; at = x; } }
  return x => { const [, v, a] = m.j(x, p); return { share: top ? abs(v) / top : 0, kind: !(abs(v) >= .05 * top) ? x < at ? 'lag' : 'flat' : v < 0 ? 'fall' : a > 0 ? 'up' : 'slow' }; };
}
