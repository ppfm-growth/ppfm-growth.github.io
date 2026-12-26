// The 8 models of the PPFM workbook. Parameters keep the workbook's order (columns H, I, J... of row 8).
//
//   j(x, p)       the curve and its first two derivatives, [y, velocity, acceleration], worked out by hand
//   phases(p)     one entry per growth phase: centre (x of the inflection), level (y where the phase ends), rise
// For the fit, every model is linear in its amplitudes; only the other parameters (theta) are searched:
//   vars(c, s)    for each theta: [grid, lowest, highest]; c describes the data (see context() in fit.js)
//   phi(t, s)(x)  columns that multiply the linear coefficients; what depends on theta alone is worked out once, before the points
//   out(t, b, s)  theta + linear coefficients -> the workbook's parameters
//   signs         variants of the curve (rising or falling) searched separately
const { exp, log, log1p, max, abs } = Math, pow = Math.pow;
export const lin = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const lg = (a, b, n) => lin(log(a), log(b), n);
const rate = (c, n) => [lg(.05 / c.L, 60 / c.L, n), log(1e-3 / c.L), log(1e3 / c.L)];
const place = (c, n, a = .5, b = .5) => [lin(c.lo - a * c.L, c.hi + b * c.L, n), c.lo - 3 * c.L, c.hi + 3 * c.L];
// In a sum of phases, a phase centred far outside the data or steeper than the gap between points is not supported by them.
const placeIn = (c, n) => [lin(c.lo + .02 * c.L, c.hi - .02 * c.L, n), c.lo - .3 * c.L, c.hi + .3 * c.L];
const rateIn = (c, n) => [lg(3 / c.L, Math.min(60 / c.L, 4 / c.gap), n), log(.5 / c.L), log(8 / c.gap)];

const jet = (y, v, a) => [y, y === 0 || v === 0 ? 0 : v, y === 0 || v === 0 ? 0 : a];
const logistic = (x, A, k, b) => { const e = exp(-k * (x - b)), s = 1 / (1 + e), r = 1 / (1 + 1 / e); return jet(A * s, A * k * s * r, A * k * k * s * r * (r - s)); };
// a [1 + (b-1) q]^(1/(1-b)), q = e^(-c(x-d)); at b = 1 it is the Gompertz curve
const richards = (x, a, b, c, d) => {
  const q = exp(-c * (x - d)), B = b - 1, u = 1 + B * q; if (u <= 0) return [NaN, NaN, NaN];
  const y = a * exp(abs(B) < 1e-7 ? -q : -log1p(B * q) / B), w = 1 / (1 / q + B), v = y * c * w;
  return jet(y, v, v * c * (b * w - 1));
};
// The curves alone, with amplitude 1, for the search: the y of logistic() and richards().
const rise = (k, b) => x => 1 / (1 + exp(-k * (x - b)));
const bend = (b, c, d) => { const B = b - 1, flat = abs(B) < 1e-7; return x => { const q = exp(-c * (x - d)); return 1 + B * q <= 0 ? NaN : exp(flat ? -q : -log1p(B * q) / B); }; };
const sum = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const single = (centre, level) => p => [{ centre: centre(p), level: level(p), rise: 1 }];
const step = (list) => list.map(([centre, level], i) => ({ centre, level, rise: level >= (i ? list[i - 1][1] : 0) ? 1 : -1 }));

const LIST = [
  { id: 'wb', sheet: 'Weibull', np: 4, minX: 0,
    j: (x, [a, b, c, d]) => {
      const w = pow(c * x, d), e = (a - b) * exp(-w); if (x === 0) return [b, d > 1 ? 0 : d === 1 ? e * c : Infinity, d > 2 || d === 1 ? 0 : d === 2 ? 2 * e * c * c : Infinity];
      const v = e * w * d / x; return [a - e, v, v === 0 ? 0 : v * (d - 1 - d * w) / x];
    },
    phases: single(([, , c, d]) => d > 1 ? pow((d - 1) / d, 1 / d) / c : NaN, p => p[0]),
    vars: c => [[lg(c.hi / 20, c.hi * 2, 10), log(c.hi / 1e3), log(c.hi * 1e3)], [lin(.5, 8, 10), .05, 60]],
    phi: ([a, k]) => { const A = exp(a); return x => { const e = exp(-pow(x / A, k)); return [1 - e, e]; }; },
    out: ([a, k], [A, B]) => [A, B, exp(-a), k] },
  { id: 'ri', sheet: 'Richards', np: 4, signs: [1, -1],
    j: (x, [a, b, c, d]) => richards(x, a, b, c, d),
    phases: single(p => p[3], p => p[0]),
    vars: c => [[[.01, .4, .8, 1.3, 2, 4], -20, 60], rate(c, 8), place(c, 9)],
    phi: ([b, r, d], s) => { const y = bend(b, s * exp(r), d); return x => [y(x)]; },
    out: ([b, r, d], [a], s) => [a, b, s * exp(r), d] },
  // b and d act only through b e^(cd): the data give one of them for each value of the other. d is therefore set at the
  // lowest x ("input of minimum growth" in the workbook) and the curve is the same whatever the choice.
  { id: 'gl', sheet: 'GeneralLogistic5', np: 5, signs: [1, -1], fixed: 3,
    j: (x, [a, b, c, d, f]) => { const q = b * exp(-c * (x - d)), y = a * exp(-f * log1p(q)), w = 1 / (1 / q + 1), v = y * f * c * w; return jet(y, v, v * c * ((f + 1) * w - 1)); },
    phases: single(([, b, c, d, f]) => d + log(b * f) / c, p => p[0]),
    vars: c => [rate(c, 8), place(c, 9), [lg(.05, 20, 7), log(1e-3), log(300)]],
    phi: ([r, m, f], s) => { const F = -exp(f), k = -s * exp(r); return x => [exp(F * log1p(exp(k * (x - m))))]; },
    out: ([r, m, f], [a], s, c) => { const k = s * exp(r); return [a, exp(k * (m - c.lo)), k, c.lo, exp(f)]; } },
  { id: 'g5', sheet: 'General5Par', np: 5, minX: 0, signs: [1, -1],
    j: (x, [a, b, c, d, f]) => {
      const z = pow(x / d, b), E = exp(-c * (z - 1) / b), U = 1 + f * E; if (!(U > 0)) return [NaN, NaN, NaN];
      const y = a * exp(abs(f) < 1e-7 ? -E : -log1p(f * E) / f); if (x === 0) return [y, b > 1 ? 0 : NaN, b > 2 ? 0 : NaN];
      const g = c * z / x, w = 1 / (1 / E + f), v = y * w * g; return jet(y, v, v * ((1 + f) * g * w - g + (b - 1) / x));
    },
    phases: single(() => null, p => p[0]), // no closed form: the grid gives the point of maximum velocity
    vars: c => [[[.6, 1, 1.7, 3, 5, 8], .05, 60], [lg(.05, 20, 8), log(1e-3), log(500)], [lin(c.lo + .1 * c.L, c.hi, 7), 1e-3 * c.hi, c.hi + 3 * c.L], [[-.9, -.6, -.2, .3, 1, 3], -.99999, 60]],
    phi: ([b, r, d, f], s) => { const k = -s * exp(r), flat = abs(f) < 1e-7; return x => { const E = exp(k * (pow(x / d, b) - 1) / b); return [1 + f * E > 0 ? exp(flat ? -E : -log1p(f * E) / f) : NaN]; }; },
    out: ([b, r, d, f], [a], s) => [a, b, s * exp(r), d, f] },
  // Richards with its own lower asymptote, in the form approved by the author.
  { id: 'r5', sheet: 'Richards5', np: 5, signs: [1, -1],
    j: (x, [a, b, c, d, f]) => { const q = exp(-c * (x - d)), z = a * exp(-log1p(f * q) / f), w = 1 / (1 / q + f), v = z * c * w; return [b + z, v || 0, v ? v * c * ((1 + f) * w - 1) : 0]; },
    phases: single(p => p[3], p => p[0] + p[1]),
    vars: c => [rate(c, 8), place(c, 9), [lg(.05, 20, 6), log(1e-3), log(200)]],
    phi: ([r, d, f], s) => { const k = s * exp(r), F = exp(f); return x => [1, exp(-log1p(exp(f - k * (x - d))) / F)]; },
    out: ([r, d, f], [b, a], s) => [a, b, s * exp(r), d, exp(f)] },
  { id: 'dr', sheet: 'Double Richards DR', np: 8,
    j: (x, [a, b, c, d, A, B, C, D]) => sum(richards(x, a, b, c, d), richards(x, A - a, B, C, D)),
    phases: ([a, , , d, A, , , D]) => step([[d, a], [D, A]]),
    vars: c => { const b = [lg(1.05, 5, 3), log(.05), log(30)], k = rateIn(c, 5), d = placeIn(c, 8); return [b, k, d, b, k, d]; },
    ok: t => t[2] < t[5],
    phi: ([b, r, d, B, R, D]) => { const y = bend(exp(b), exp(r), d), z = bend(exp(B), exp(R), D); return x => [y(x), z(x)]; },
    out: ([b, r, d, B, R, D], [a, A]) => [a, exp(b), exp(r), d, a + A, exp(B), exp(R), D] },
  { id: 'dl', sheet: 'Double Logistic DL', np: 6,
    j: (x, [a, b, k, A, B, K]) => sum(logistic(x, a, k, b), logistic(x, A - a, K, B)),
    phases: ([a, b, , A, B]) => step([[b, a], [B, A]]),
    vars: c => { const k = rateIn(c, 6), b = placeIn(c, 10); return [b, k, b, k]; },
    ok: t => t[0] < t[2],
    phi: ([b, r, B, R]) => { const y = rise(exp(r), b), z = rise(exp(R), B); return x => [y(x), z(x)]; },
    out: ([b, r, B, R], [a, A]) => [a, b, exp(r), a + A, B, exp(R)] },
  // As in the workbook the third amplitude is a'' - a' - a, so the curve ends at a'' - a.
  { id: 'tl', sheet: 'Triple Logistic TL', np: 9,
    j: (x, [a, b, k, A, B, K, Z, D, Q]) => sum(sum(logistic(x, a, k, b), logistic(x, A - a, K, B)), logistic(x, Z - A - a, Q, D)),
    phases: ([a, b, , A, B, , Z, D]) => step([[b, a], [B, A], [D, Z - a]]),
    vars: c => { const k = rateIn(c, 4), b = placeIn(c, 8); return [b, k, b, k, b, k]; },
    ok: t => t[0] < t[2] && t[2] < t[4],
    phi: ([b, r, B, R, D, Q]) => { const y = rise(exp(r), b), z = rise(exp(R), B), w = rise(exp(Q), D); return x => [y(x), z(x), w(x)]; },
    out: ([b, r, B, R, D, Q], [a, A, Z]) => [a, b, exp(r), a + A, B, exp(R), Z + 2 * a + A, D, exp(Q)] },
];
const whole = m => ({ ...m, f: (x, p) => m.j(x, p)[0] });
export const MODELS = LIST.map(whole);

// Sums of two curves chosen by the person, not in the workbook. As in its double models, a is the y where the 1st phase ends and
// a' the upper asymptote; both curves are fitted together. Every curve of a sum has a rate c; those with an inflection
// parameter call it d and those with a shape call it b. Parameters after the amplitude:
//   np      how many there are                            j(x, A, q)   the curve with amplitude A, as j() above
//   centre  x of the inflection                           vars, phi    the grid and the curve alone, for the search; theta starts with that x
const weibull = (x, A, [b, c]) => {
  if (x === 0) return [0, b > 1 ? 0 : b === 1 ? A * c : Infinity, b > 2 || b === 1 ? 0 : b === 2 ? 2 * A * c * c : Infinity];
  const w = pow(c * x, b), v = A * exp(-w) * w * b / x; return [-A * Math.expm1(-w), v, v === 0 ? 0 : v * (b - 1 - b * w) / x];
};
const inflection = (b, c) => pow((b - 1) / b, 1 / b) / c;
export const CURVES = {
  go: { np: 2, j: (x, A, [c, d]) => richards(x, A, 1, c, d), centre: q => q[1], vars: c => [placeIn(c, 10), rateIn(c, 6)], phi: ([d, r]) => bend(1, exp(r), d), out: ([d, r]) => [exp(r), d] },
  lo: { np: 2, j: (x, A, [c, d]) => logistic(x, A, c, d), centre: q => q[1], vars: c => [placeIn(c, 10), rateIn(c, 6)], phi: ([d, r]) => rise(exp(r), d), out: ([d, r]) => [exp(r), d] },
  ri: { np: 3, j: (x, A, [b, c, d]) => richards(x, A, b, c, d), centre: q => q[2], vars: c => [placeIn(c, 10), rateIn(c, 6), [[log(1.05), log(2), log(5)], log(.05), log(30)]], phi: ([d, r, b]) => bend(exp(b), exp(r), d), out: ([d, r, b]) => [exp(b), exp(r), d] },
  // Searched by the inflection and a rate comparable to that of the others: shape = 1 + rate * inflection, always with an inflection.
  we: { np: 2, minX: 0, j: weibull, centre: ([b, c]) => b > 1 ? inflection(b, c) : NaN, vars: c => [placeIn(c, 10), rateIn(c, 6)], phi: ([d, r]) => { const b = 1 + exp(r) * d, k = inflection(b, d); return x => -Math.expm1(-pow(x * k, b)); }, out: ([d, r]) => { const b = 1 + exp(r) * d; return [b, inflection(b, d)]; } },
};
const pair = (one, two) => {
  const P = CURVES[one], Q = CURVES[two], n = P.np + 1, cut = P.np === 3 ? 3 : 2, split = p => [p[0], p.slice(1, n), p[n], p.slice(n + 1)];
  const parts = p => { const [a, u, A, v] = split(p); return [x => P.j(x, a, u)[0], x => Q.j(x, A - a, v)[0]]; };
  return whole({ id: `sum${one}${two}`, sum: [one, two], np: n + Q.np + 1, minX: P.minX ?? Q.minX, parts,
    j: (x, p) => { const [a, u, A, v] = split(p); return sum(P.j(x, a, u), Q.j(x, A - a, v)); },
    phases: p => { const [a, u, A, v] = split(p); return step([[P.centre(u), a], [Q.centre(v), A]]); },
    vars: c => [...P.vars(c), ...Q.vars(c)],
    ok: t => t[0] < t[cut] && (one !== 'we' || t[0] > 0) && (two !== 'we' || t[cut] > 0),
    phi: t => { const y = P.phi(t.slice(0, cut)), z = Q.phi(t.slice(cut)); return x => [y(x), z(x)]; },
    out: (t, [a, A]) => [a, ...P.out(t.slice(0, cut)), a + A, ...Q.out(t.slice(cut))] });
};
// Two of the pairs are models of the workbook: those keep their place there.
export const sumId = (one, two) => one === 'lo' && two === 'lo' ? 'dl' : one === 'ri' && two === 'ri' ? 'dr' : `sum${one}${two}`;
export const SUMS = Object.keys(CURVES).flatMap(a => Object.keys(CURVES).filter(b => sumId(a, b).startsWith('sum')).map(b => pair(a, b)));
export const BY_ID = Object.fromEntries([...MODELS, ...SUMS].map(m => [m.id, m]));
BY_ID.dl.parts = ([a, b, k, A, B, K]) => [x => logistic(x, a, k, b)[0], x => logistic(x, A - a, K, B)[0]];
BY_ID.dr.parts = ([a, b, c, d, A, B, C, D]) => [x => richards(x, a, b, c, d)[0], x => richards(x, A - a, B, C, D)[0]];
export const PHASES = m => m.id === 'tl' ? 3 : m.parts ? 2 : 1;
