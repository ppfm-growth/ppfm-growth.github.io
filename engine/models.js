// The 8 models of the PPFM workbook (those with `sheet`) and, after them, the ones added on the site. The parameters of the first keep the workbook's order (columns H, I, J... of row 8).
//
//   j(x, p)       the curve and its first two derivatives, [y, velocity, acceleration], worked out by hand
//   phases(p)     one entry per growth phase: centre (x of the inflection), level (y where the phase ends), rise
// For the fit, every model is linear in its amplitudes; only the other parameters (theta) are searched:
//   vars(c, s)    for each theta: [grid, lowest, highest]; c describes the data (see context() in fit.js)
//   phi(t, s)(x)  columns that multiply the linear coefficients; what depends on theta alone is worked out once, before the points
//   out(t, b, s)  theta + linear coefficients -> the workbook's parameters
//   slots         of a sum: for each curve, its share of theta (from, np), which of those is the inflection (mid) and fill(X, v, t),
//                 which writes its column of phi at every X into v; false when one is not finite
//   to(p)         level the curve tends to as x grows, where it is not the same as that of the last phase
//   signs         variants of the curve (rising or falling) searched separately
//   dip           the same curve with a first phase that falls (negative rate), for data that start by falling and then grow, such as
//                 a tumour after treatment. Searched only when context() finds such a fall: any other data give what they always gave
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
// The same two, a whole column at a time.
const riseAll = (X, v, k, b) => { for (let i = 0; i < X.length; i++) { const z = 1 / (1 + exp(-k * (X[i] - b))); if (z - z !== 0) return false; v[i] = z; } return true; };
const bendAll = (X, v, b, c, d) => {
  const B = b - 1, flat = abs(B) < 1e-7;
  for (let i = 0; i < X.length; i++) { const q = exp(-c * (X[i] - d)), z = 1 + B * q <= 0 ? NaN : exp(flat ? -q : -log1p(B * q) / B); if (z - z !== 0) return false; v[i] = z; }
  return true;
};
// a [1 - q/3]^3, q = e^(-c(x-d)): it leaves zero at a definite x, with the first two derivatives also zero there.
const bertalanffy = (x, A, c, d) => { const q = exp(-c * (x - d)), u = 1 - q / 3; return u > 0 ? [A * u * u * u, A * c * q * u * u, A * c * c * q * u * (q - 1)] : [0, 0, 0]; };
const cubed = (c, d) => x => { const u = 1 - exp(-c * (x - d)) / 3; return u > 0 ? u * u * u : 0; };
const cubedAll = (X, v, c, d) => { for (let i = 0; i < X.length; i++) { const u = 1 - exp(-c * (X[i] - d)) / 3; v[i] = u > 0 ? u * u * u : 0; } return true; };
// A z / (1 + z), z = (cx)^b: the generalised Michaelis-Menten curve from zero.
const menten = (x, A, [b, c]) => {
  if (x === 0) return [0, b > 1 ? 0 : b === 1 ? A * c : Infinity, b > 2 ? 0 : b === 2 ? 2 * A * c * c : b === 1 ? -2 * A * c * c : Infinity];
  const z = pow(c * x, b), s = 1 / (1 + 1 / z), r = 1 / (1 + z), v = A * s * r * b / x; return jet(A * s, v, v * (b * (r - s) - 1) / x);
};
const bow = b => pow((b - 1) / (b + 1), 1 / b); // its inflection, in units of 1/c
const lift = (b, [y, v, a]) => [b + y, v, a];
const sum = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const single = (centre, level) => p => [{ centre: centre(p), level: level(p), rise: 1 }];
// With a negative rate the first curve goes from a, its height before x, down to zero: `from` is that height.
const turned = (rate, a, A, L) => rate < 0 ? step([[L[0][0], 0], [L[1][0], A - a]]).map((s, i) => i ? s : { ...s, rise: a > 0 ? -1 : 1, from: a }) : step(L);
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
    phases: ([a, , c, d, A, , , D]) => turned(c, a, A, [[d, a], [D, A]]),
    vars: c => { const b = [lg(1.05, 5, 3), log(.05), log(30)], k = rateIn(c, 5), d = placeIn(c, 8); return [b, k, d, b, k, d]; },
    ok: t => t[2] < t[5],
    slots: [0, 3].map(o => ({ from: o, np: 3, mid: 2, fill: (X, v, t) => bendAll(X, v, exp(t[o]), exp(t[o + 1]), t[o + 2]) })),
    phi: ([b, r, d, B, R, D]) => { const y = bend(exp(b), exp(r), d), z = bend(exp(B), exp(R), D); return x => [y(x), z(x)]; },
    out: ([b, r, d, B, R, D], [a, A]) => [a, exp(b), exp(r), d, a + A, exp(B), exp(R), D] },
  { id: 'dl', sheet: 'Double Logistic DL', np: 6,
    j: (x, [a, b, k, A, B, K]) => sum(logistic(x, a, k, b), logistic(x, A - a, K, B)),
    phases: ([a, b, k, A, B]) => turned(k, a, A, [[b, a], [B, A]]),
    vars: c => { const k = rateIn(c, 6), b = placeIn(c, 10); return [b, k, b, k]; },
    ok: t => t[0] < t[2],
    slots: [0, 2].map(o => ({ from: o, np: 2, mid: 0, fill: (X, v, t) => riseAll(X, v, exp(t[o + 1]), t[o]) })),
    phi: ([b, r, B, R]) => { const y = rise(exp(r), b), z = rise(exp(R), B); return x => [y(x), z(x)]; },
    out: ([b, r, B, R], [a, A]) => [a, b, exp(r), a + A, B, exp(R)] },
  // As in the workbook the third amplitude is a'' - a' - a, so the curve ends at a'' - a.
  { id: 'tl', sheet: 'Triple Logistic TL', np: 9,
    j: (x, [a, b, k, A, B, K, Z, D, Q]) => sum(sum(logistic(x, a, k, b), logistic(x, A - a, K, B)), logistic(x, Z - A - a, Q, D)),
    phases: ([a, b, , A, B, , Z, D]) => step([[b, a], [B, A], [D, Z - a]]),
    vars: c => { const k = rateIn(c, 4), b = placeIn(c, 8); return [b, k, b, k, b, k]; },
    ok: t => t[0] < t[2] && t[2] < t[4],
    slots: [0, 2, 4].map(o => ({ from: o, np: 2, mid: 0, fill: (X, v, t) => riseAll(X, v, exp(t[o + 1]), t[o]) })),
    phi: ([b, r, B, R, D, Q]) => { const y = rise(exp(r), b), z = rise(exp(R), B), w = rise(exp(Q), D); return x => [y(x), z(x), w(x)]; },
    out: ([b, r, B, R, D, Q], [a, A, Z]) => [a, b, exp(r), a + A, B, exp(R), Z + 2 * a + A, D, exp(Q)] },
];
// The falling variants: the first phase is searched within the fall (c.dip), with a spacing between points of its own.
Object.assign(LIST.find(m => m.id === 'dr'), { dip: {
  vars: c => { const b = [lg(1.05, 5, 3), log(.05), log(30)]; return [b, rateIn(c.dip, 5), placeIn(c.dip, 6), b, rateIn(c, 5), placeIn(c, 8)]; },
  slots: [0, 3].map(o => ({ from: o, np: 3, mid: 2, fill: (X, v, t) => bendAll(X, v, exp(t[o]), o ? exp(t[o + 1]) : -exp(t[o + 1]), t[o + 2]) })),
  phi: ([b, r, d, B, R, D]) => { const y = bend(exp(b), -exp(r), d), z = bend(exp(B), exp(R), D); return x => [y(x), z(x)]; },
  out: ([b, r, d, B, R, D], [a, A]) => [a, exp(b), -exp(r), d, a + A, exp(B), exp(R), D] } });
Object.assign(LIST.find(m => m.id === 'dl'), { dip: {
  vars: c => [placeIn(c.dip, 6), rateIn(c.dip, 6), placeIn(c, 10), rateIn(c, 6)],
  slots: [0, 2].map(o => ({ from: o, np: 2, mid: 0, fill: (X, v, t) => riseAll(X, v, o ? exp(t[o + 1]) : -exp(t[o + 1]), t[o]) })),
  phi: ([b, r, B, R]) => { const y = rise(-exp(r), b), z = rise(exp(R), B); return x => [y(x), z(x)]; },
  out: ([b, r, B, R], [a, A]) => [a, b, -exp(r), a + A, B, exp(R)] } });
// Models that are not in the workbook. go, lo and vb start from zero, like Richards; g4, l4 and mm have a lower level of their own; br has no
// inflection; wo and di rise to a peak and fall, so they have two phases.
const sig = c => [rate(c, 8), place(c, 9)], rises = (centre1, peak, centre2) => p => [{ centre: centre1(p), level: peak(p), rise: 1 }, { centre: centre2(p), level: 0, rise: -1 }];
LIST.push(
  { id: 'go', np: 3, signs: [1, -1], j: (x, [a, c, d]) => richards(x, a, 1, c, d), phases: single(p => p[2], p => p[0]), vars: sig,
    phi: ([r, d], s) => { const y = bend(1, s * exp(r), d); return x => [y(x)]; }, out: ([r, d], [a], s) => [a, s * exp(r), d] },
  { id: 'lo', np: 3, signs: [1, -1], j: (x, [a, c, d]) => logistic(x, a, c, d), phases: single(p => p[2], p => p[0]), vars: sig,
    phi: ([r, d], s) => { const y = rise(s * exp(r), d); return x => [y(x)]; }, out: ([r, d], [a], s) => [a, s * exp(r), d] },
  { id: 'vb', np: 3, signs: [1, -1], j: (x, [a, c, d]) => bertalanffy(x, a, c, d), phases: single(p => p[2], p => p[0]), vars: sig,
    phi: ([r, d], s) => { const y = cubed(s * exp(r), d); return x => [y(x)]; }, out: ([r, d], [a], s) => [a, s * exp(r), d] },
  { id: 'g4', np: 4, signs: [1, -1], j: (x, [a, b, c, d]) => lift(b, richards(x, a, 1, c, d)), phases: single(p => p[3], p => p[0] + p[1]), vars: sig,
    phi: ([r, d], s) => { const y = bend(1, s * exp(r), d); return x => [1, y(x)]; }, out: ([r, d], [b, a], s) => [a, b, s * exp(r), d] },
  { id: 'l4', np: 4, j: (x, [a, b, c, d]) => lift(b, logistic(x, a, c, d)), phases: single(p => p[3], p => p[0] + p[1]), vars: sig,
    phi: ([r, d]) => { const y = rise(exp(r), d); return x => [1, y(x)]; }, out: ([r, d], [b, a]) => [a, b, exp(r), d] },
  { id: 'mm', np: 4, minX: 0, j: (x, [a, b, c, d]) => lift(b, menten(x, a - b, [c, 1 / d])), phases: single(([, , c, d]) => c > 1 ? d * bow(c) : NaN, p => p[0]),
    vars: c => [[lg(c.hi / 20, c.hi * 2, 10), log(c.hi / 1e3), log(c.hi * 1e3)], [lin(.7, 8, 10), .05, 60]],
    phi: ([k, c]) => { const K = exp(k); return x => { const z = pow(x / K, c), s = z === Infinity ? 1 : z / (1 + z); return [s, 1 - s]; }; }, out: ([k, c], [a, b]) => [a, b, c, exp(k)] },
  { id: 'br', np: 3, j: (x, [a, b, c]) => { const e = a * b * exp(-c * x); return [a - e, c * e, -c * c * e]; }, phases: single(() => NaN, p => p[0]),
    vars: c => [[lg(.1 / c.L, 30 / c.L, 14), log(1e-3 / c.L), log(1e3 / c.L)]], phi: ([r], s, c) => { const k = exp(r); return x => [1, exp(-k * (x - c.lo))]; }, out: ([r], [a, B], s, c) => { const k = exp(r); return [a, -B / a * exp(k * c.lo), k]; } },
  // Determinate growth: it ends at x = f, when y reaches a, and stays there.
  { id: 'be', np: 3, minX: 0, phases: single(p => p[1], p => p[0]), j: (x, [a, d, f]) => {
      if (x >= f) return [a, 0, 0]; const g = f - d, n = f / g; if (x === 0) return [0, 0, n > 2 ? 0 : NaN];
      const w = pow(x / f, n), v = a * (2 * f - d) * (f - x) * w / (g * g * x); return jet(a * (1 + (f - x) / g) * w, v, v * (d / (g * x) - 1 / (f - x))); },
    vars: c => [[lin(c.lo + .6 * c.L, c.hi + c.L, 9), c.lo + .3 * c.L, c.hi + 4 * c.L], [lin(.15, .9, 9), .01, .99]],
    phi: ([f, k]) => { const g = f * (1 - k), n = 1 / (1 - k); return x => [x >= f ? 1 : (1 + (f - x) / g) * pow(x / f, n)]; }, out: ([f, k], [a]) => [a, k * f, f] },
  { id: 'wo', np: 3, minX: 0, to: () => 0, phases: rises(([, b, c]) => b > 1 ? (b - Math.sqrt(b)) / c : NaN, ([a, b, c]) => a * pow(b / c, b) * exp(-b), ([, b, c]) => (b + Math.sqrt(b)) / c),
    j: (x, [a, b, c]) => { if (x === 0) return [0, b > 1 ? 0 : b === 1 ? a : Infinity, b > 2 ? 0 : b === 2 ? 2 * a : b === 1 ? -2 * a * c : Infinity]; const y = a * exp(b * log(x) - c * x), u = b / x - c; return jet(y, y * u, y * (u * u - b / (x * x))); },
    vars: c => [[lg(.05, 12, 12), log(1e-3), log(60)], [lg(.1 / c.hi, 40 / c.hi, 14), log(1e-3 / c.hi), log(200 / c.hi)]],
    phi: ([b, r], s, c) => { const B = exp(b), k = exp(r); return x => [x === 0 ? 0 : exp(B * log(x / c.hi) - k * (x - c.hi))]; }, out: ([b, r], [A], s, c) => { const B = exp(b), k = exp(r); return [A * exp(k * c.hi - B * log(c.hi)), B, k]; } },
  // Growth at a rate b that wanes (c) and losses at a constant rate d. Searched by the x of the peak, log(b/d)/c.
  { id: 'di', np: 4, to: () => 0, ...(() => {
      const turn = s => ([, b, c, d]) => -log((2 * d + c + s * Math.sqrt(c * c + 4 * c * d)) / (2 * b)) / c, peak = ([a, b, c, d]) => a * exp((b - d) / c - d / c * log(b / d));
      return { phases: rises(turn(1), peak, turn(-1)) }; })(),
    j: (x, [a, b, c, d]) => { const e = b * exp(-c * x), y = a * exp((b - e) / c - d * x), u = e - d; return jet(y, y * u, y * (u * u - c * e)); },
    vars: c => [[lg(.5 / c.L, 40 / c.L, 8), log(1e-2 / c.L), log(500 / c.L)], [lin(c.lo + .05 * c.L, c.hi + .3 * c.L, 9), c.lo - .5 * c.L, c.hi + 3 * c.L], [lg(.02 / c.L, 8 / c.L, 7), log(1e-3 / c.L), log(100 / c.L)]],
    phi: ([r, m, l]) => { const c = exp(r), d = exp(l); return x => [exp(d / c * (1 - exp(-c * (x - m))) - d * (x - m))]; }, // 1 at the peak
    out: ([r, m, l], [A]) => { const c = exp(r), d = exp(l), b = d * exp(c * m); return [A * exp((d - b) / c + d * m), b, c, d]; } },
);
const whole = m => ({ ...m, f: (x, p) => m.j(x, p)[0] });
export const MODELS = LIST.map(whole), BOOK8 = MODELS.filter(m => m.sheet).map(m => m.id);

// Sums of two or three curves chosen by the person, not in the workbook. a is the y where the 1st phase ends, a' where the 2nd
// ends and so on, up to the upper asymptote; the curves are fitted together. Every curve of a sum has a rate c; those with an inflection
// parameter call it d and those with a shape call it b. Parameters after the amplitude:
//   fill    phi for a whole column: t from place o on
//   np      how many there are                            j(x, A, q)   the curve with amplitude A, as j() above
//   centre  x of the inflection                           vars, phi    the grid (coarser in a sum of three) and the curve alone, for the search; theta starts with that x
const weibull = (x, A, [b, c]) => {
  if (x === 0) return [0, b > 1 ? 0 : b === 1 ? A * c : Infinity, b > 2 || b === 1 ? 0 : b === 2 ? 2 * A * c * c : Infinity];
  const w = pow(c * x, b), v = A * exp(-w) * w * b / x; return [-A * Math.expm1(-w), v, v === 0 ? 0 : v * (b - 1 - b * w) / x];
};
const inflection = (b, c) => pow((b - 1) / b, 1 / b) / c;
const grid = (c, three) => [placeIn(c, three ? 8 : 10), rateIn(c, three ? 4 : 6)];
export const CURVES = {
  go: { np: 2, j: (x, A, [c, d]) => richards(x, A, 1, c, d), centre: q => q[1], vars: grid, phi: ([d, r]) => bend(1, exp(r), d), fill: (X, v, t, o) => bendAll(X, v, 1, exp(t[o + 1]), t[o]), out: ([d, r]) => [exp(r), d] },
  lo: { np: 2, j: (x, A, [c, d]) => logistic(x, A, c, d), centre: q => q[1], vars: grid, phi: ([d, r]) => rise(exp(r), d), fill: (X, v, t, o) => riseAll(X, v, exp(t[o + 1]), t[o]), out: ([d, r]) => [exp(r), d] },
  ri: { np: 3, j: (x, A, [b, c, d]) => richards(x, A, b, c, d), centre: q => q[2], vars: (c, three) => [...grid(c, three), [three ? [log(1.05), log(2.5)] : [log(1.05), log(2), log(5)], log(.05), log(30)]], phi: ([d, r, b]) => bend(exp(b), exp(r), d), fill: (X, v, t, o) => bendAll(X, v, exp(t[o + 2]), exp(t[o + 1]), t[o]), out: ([d, r, b]) => [exp(b), exp(r), d] },
  // Searched by the inflection and a rate comparable to that of the others: shape = 1 + rate * inflection, always with an inflection.
  vb: { np: 2, j: (x, A, [c, d]) => bertalanffy(x, A, c, d), centre: q => q[1], vars: grid, phi: ([d, r]) => cubed(exp(r), d), fill: (X, v, t, o) => cubedAll(X, v, exp(t[o + 1]), t[o]), out: ([d, r]) => [exp(r), d] },
  we: { np: 2, minX: 0, j: weibull, centre: ([b, c]) => b > 1 ? inflection(b, c) : NaN, vars: grid, phi: ([d, r]) => { const b = 1 + exp(r) * d, k = inflection(b, d); return x => -Math.expm1(-pow(x * k, b)); },
    fill: (X, v, t, o) => { const b = 1 + exp(t[o + 1]) * t[o], k = inflection(b, t[o]); for (let i = 0; i < X.length; i++) { const z = -Math.expm1(-pow(X[i] * k, b)); if (z - z !== 0) return false; v[i] = z; } return true; }, out: ([d, r]) => { const b = 1 + exp(r) * d; return [b, inflection(b, d)]; } },
  // Also by the inflection and a rate: shape = sqrt(1 + (rate * inflection)^2), which has always an inflection.
  mm: { np: 2, minX: 0, j: menten, centre: ([b, c]) => b > 1 ? bow(b) / c : NaN, vars: grid, phi: ([d, r]) => { const b = Math.hypot(1, exp(r) * d), k = bow(b) / d; return x => 1 / (1 + pow(x * k, -b)); },
    fill: (X, v, t, o) => { const b = Math.hypot(1, exp(t[o + 1]) * t[o]), k = bow(b) / t[o]; for (let i = 0; i < X.length; i++) { const z = 1 / (1 + pow(X[i] * k, -b)); if (z - z !== 0) return false; v[i] = z; } return true; }, out: ([d, r]) => { const b = Math.hypot(1, exp(r) * d); return [b, bow(b) / d]; } },
};
const combine = ids => {
  const C = ids.map(k => CURVES[k]), three = ids.length === 3, [P, Q, Z] = C, from = n => C.map((_, i) => C.slice(0, i).reduce((t, q) => t + q.np + n, 0)); // where each curve starts
  const at = from(1), th = from(0), args = p => C.map((q, i) => p.slice(at[i] + 1, at[i] + 1 + q.np)), size = (p, i) => i ? p[at[i]] - p[at[i - 1]] : p[0], own = t => C.map((q, i) => t.slice(th[i], th[i] + q.np));
  return whole({ id: `sum${ids.join('')}`, sum: ids, np: at.at(-1) + C.at(-1).np + 1, minX: C.find(q => q.minX !== undefined)?.minX,
    parts: p => { const A = args(p); return C.map((q, i) => x => q.j(x, size(p, i), A[i])[0]); },
    j: (x, p) => { const A = args(p); return C.map((q, i) => q.j(x, size(p, i), A[i])).reduce(sum); },
    phases: p => { const A = args(p); return step(C.map((q, i) => [q.centre(A[i]), p[at[i]]])); },
    vars: c => C.flatMap(q => q.vars(c, three)),
    ok: t => th.every((k, i) => (!i || t[th[i - 1]] < t[k]) && ((ids[i] !== 'we' && ids[i] !== 'mm') || t[k] > 0)),
    slots: C.map((q, i) => ({ from: th[i], np: q.np, mid: 0, fill: (X, v, t) => q.fill(X, v, t, th[i]) })),
    phi: t => { const T = own(t), y = P.phi(T[0]), z = Q.phi(T[1]); if (!three) return x => [y(x), z(x)]; const w = Z.phi(T[2]); return x => [y(x), z(x), w(x)]; },
    out: (t, b) => { let level = 0; return own(t).flatMap((u, i) => [level = i ? level + b[i] : b[0], ...C[i].out(u)]); } });
};
// Three of the sums are models of the workbook: those keep their place there.
const BOOK = { lolo: 'dl', riri: 'dr', lololo: 'tl' };
export const sumId = (...ids) => BOOK[ids.join('')] ?? `sum${ids.join('')}`;
const K = Object.keys(CURVES), PAIRS = K.flatMap(a => K.map(b => [a, b])), TRIPLES = PAIRS.flatMap(q => K.map(c => [...q, c]));
export const SUMS = [...PAIRS, ...TRIPLES].filter(q => sumId(...q).startsWith('sum')).map(combine);
export const BY_ID = Object.fromEntries([...MODELS, ...SUMS].map(m => [m.id, m]));
BY_ID.dl.parts = ([a, b, k, A, B, K]) => [x => logistic(x, a, k, b)[0], x => logistic(x, A - a, K, B)[0]];
BY_ID.dr.parts = ([a, b, c, d, A, B, C, D]) => [x => richards(x, a, b, c, d)[0], x => richards(x, A - a, B, C, D)[0]];
BY_ID.tl.parts = ([a, b, k, A, B, K, Z, D, Q]) => [x => logistic(x, a, k, b)[0], x => logistic(x, A - a, K, B)[0], x => logistic(x, Z - A - a, Q, D)[0]];
export const PHASES = m => m.parts ? m.sum?.length ?? (m.id === 'tl' ? 3 : 2) : 1;
// Groups of models for the ranking.
const FALL = ['wo', 'di'];
export const USES = { all: () => true, one: m => !m.parts && !FALL.includes(m.id), more: m => !!m.parts, fall: m => FALL.includes(m.id), book: m => !!m.sheet };
