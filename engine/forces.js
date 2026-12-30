// Force analysis of a fitted curve, with the definitions and the grid of the PPFM workbook (3000 steps over the range).
//   mass:  total m = y;  new = velocity, the mass added per unit of x;  existing m1 = m - (y_i - y_(i-1))
//   force = mass x acceleration. The one of the new mass is the "ontogenetic growth force", from which the points come:
//   F1 maximum, Fi inflection (no force), F2 minimum, one set per growth phase; F3 end of the phase; F0 end of the lag;
//   F4 end of the curve, close to the asymptote. F0 and the last F3 are where the third difference of that force peaks.
//   The workbook takes as new mass the increase over one step, m2 = y_i - y_(i-1), so its growth force (here `gs`) grows with
//   the step and with the range. Growth force = velocity x acceleration does not; times the step it gives the workbook's.
//   action = integral of the kinetic energy over x, from the start of the range. It does not depend on the step.
//   sum = the action as the workbook has it: the kinetic energy added over the grid, which grows with the number of steps.
const N = 3000;
const START = new Set(['wb', 'ri', 'gl', 'g5', 'r5']); // tables that start at the first x, as do the models added on the site; the multiphase ones start one step later

// Area under f from a to b: Gauss-Legendre with 3 points, exact up to the 5th degree.
const gauss = (f, a, b) => { const c = (a + b) / 2, d = (b - a) / 2, z = d * Math.sqrt(.6); return d * (5 * f(c - z) + 8 * f(c) + 5 * f(c + z)) / 9; };
// The same where the velocity has no limit at a: there f follows a power of x - a, and the area is infinite if the power is -1 or less.
const opening = (f, a, b) => { const d = (b - a) * 1e-6, k = Math.log2(f(a + 2 * d) / f(a + d)); if (!(k > -.999)) return f(a + d) * Infinity; let s = f(a + d) * d / (k + 1); for (let l = d; l < b - a;) { const n = Math.min(l * 2, b - a); s += gauss(f, a + l, a + n); l = n; } return s; };

export function forces(m, p, lo, hi) {
  const h = (hi - lo) / N, from = START.has(m.id) || (!m.sheet && !m.sum) ? 0 : 1, sets = m.phases(p), multi = sets.length > 1;
  const G = Array.from({ length: N + 1 }, (_, i) => { const x = lo + h * (i + from), [y, v, a] = m.j(x, p); return { x, y, v, a }; });
  if (!G.every((q, i) => Number.isFinite(q.y) && (i === 0 || Number.isFinite(q.v + q.a)))) return null;
  if (!Number.isFinite(G[0].v + G[0].a)) G[0].v = G[0].a = null;
  let sum = 0;
  const sign = v => v < 0 ? -1 : 1; // the energy is negative where the curve falls, in every model (the one-phase sheets of the workbook leave it positive)
  G.forEach((q, i) => {
    q.dy = i ? q.y - G[i - 1].y : null; q.g = i ? q.v * q.a : null; q.gs = i ? q.dy * q.a : null; q.dec = q.v ? -q.a / q.v ** 2 : null;
    q.ke = q.v === null ? 0 : q.y * q.v ** 2 / 2 * sign(q.v); q.sum = sum += q.ke;
  });
  const energy = x => { const [y, v] = m.j(x, p); return y * v ** 2 / 2 * sign(v); };
  let up = 0, down = 0, x0 = lo;
  G.forEach((q, i) => { // up to hi: the grid of the multiphase models goes one step beyond it
    const x1 = i === N ? hi : Math.min(q.x, hi);
    if (x1 > x0) { const A = x0 === lo && !Number.isFinite(energy(lo)) ? opening(energy, x0, x1) : gauss(energy, x0, x1); if (A < 0) down += A; else up += A; x0 = x1; }
    q.action = up + down;
  });
  const top = (k, a = 0, b = N, s = 1) => { let j = -1; for (let i = a; i <= b; i++) if (G[i][k] !== null && Number.isFinite(G[i][k]) && (j < 0 || s * G[i][k] > s * G[j][k])) j = i; return j; };
  const upTo = x => Math.max(0, Math.min(N, Math.floor((x - G[0].x) / h + 1e-9))); // last grid point not beyond x
  const ke = G[up > 0 ? top('ke') : top('ke', 0, N, -1)], fast = G[top('v')];
  const r = { G, h, lo, hi, multi, ke, fast, up, down, action: up + down, sum, mean: m.id === 'ri' ? p[0] * p[2] / (2 * (p[1] + 1)) : G.reduce((t, q) => t + (q.v ?? 0), 0) / (N + 1), asymptote: sets.at(-1).level, sets: null };
  if (!multi) {
    const i = top('v'); if (i <= 1 || i >= N - 1 || !(G[i - 1].a > 0 && G[i + 1].a < 0)) return r; // fastest at an end or falling: no inflection to analyse
    if (sets[0].centre === null || m.id === 'gl' || m.id === 'r5') sets[0].centre = G[i].x; // these sheets take the row of the highest velocity
  } else if (sets[0].rise < 0 && !sets[0].from) return r; // falling below zero; a first phase that falls from a height of its own is analysed
  // third difference centred at i (the workbook uses the force at i ... i + 3, one and a half steps ahead)
  const third = (a, b) => { let j = -1, w = -Infinity; for (let i = Math.max(a, 3); i <= Math.min(b, N - 2); i++) { const d = G[i + 2].g - 2 * G[i + 1].g + 2 * G[i - 1].g - G[i - 2].g; if (d > w) { w = d; j = i; } } return j; };
  const pt = (i, edge = false) => ({ i, x: G[i].x, y: G[i].y, v: G[i].v, a: G[i].a, g: G[i].g, edge });
  const out = []; let a = 0;
  for (let k = 0; k < sets.length; k++) {
    const s = sets[k], n = sets[k + 1], c = upTo(s.centre), last = !n; let end = N;
    if (!(s.centre > G[a].x && s.centre < G[N].x)) { r.partial = true; break; }
    if (n) {
      const z = Math.max(c + 1, upTo(n.centre)); // where this phase gives way to the next one
      if (s.rise === n.rise) { end = c; while (end < N && s.rise * (s.level - G[end + 1].y) >= 0) end++; } else end = top('y', c, z, s.rise);
      if (end <= c + 1 || end >= z) { r.partial = true; end = z; }
    }
    // A phase that starts right at its own inflection, because the one before runs up to it, has no stretch before it: its F1 is there, at the edge.
    const or = i => i < 0 ? c : i, up = or(top('g', Math.max(a + (k ? 1 : 0), 1), c)), dn = top('g', c + 1 > N ? N : c + 1, end, -1), q = { rise: s.rise, start: a };
    q.F1 = pt(up, up <= a + 1); q.F2 = pt(dn, dn >= end); q.Fi = multi ? pt(c) : { ...pt(c), x: s.centre, y: m.f(s.centre, p), v: m.j(s.centre, p)[1], g: 0 };
    q.P1 = pt(or(top('a', Math.max(a, G[0].a === null ? 1 : 0), c, s.rise))); q.P2 = pt(top('a', c, end, -s.rise));
    if (last) { const j = third(dn + 1, N); if (j > 0) q.F3 = pt(j, j <= dn + 1 || j >= N - 3); } else q.F3 = pt(end);
    out.push(q); a = end;
  }
  if (!out.length) return r;
  const f0 = third(1, out[0].F1.i - 1);
  r.F0 = f0 > 0 ? pt(f0, f0 <= 3) : null; r.F4 = pt(N); r.sets = out;
  if (!multi) r.share = out[0].Fi.y / r.asymptote;
  // What the curve gains between one point and the next. A single phase is measured up to the asymptote, as in the workbook.
  const mark = (k, id) => id + '′'.repeat(k), P = [{ id: 'start', ...pt(0) }];
  out.forEach((q, k) => { for (const id of ['F1', 'Fi', 'F2']) P.push({ id: mark(k, id), ...q[id] }); if (k < out.length - 1) P.push({ id: mark(k, 'F3'), ...q.F3 }); });
  P.push(multi ? { id: 'end', ...pt(N) } : { id: 'a', x: null, y: r.asymptote, v: 0 });
  const all = P.at(-1).y - P[0].y; r.gain = P.map((q, i) => ({ ...q, gain: i ? q.y - P[i - 1].y : 0, part: i ? (q.y - P[i - 1].y) / all : 0 }));
  // The stretches of growth, in order, and all the points under the names of the workbook.
  r.points = [...(r.F0 ? [{ id: 'F0', k: 0, ...r.F0 }] : []), ...out.flatMap((q, k) => ['F1', 'Fi', 'F2', 'F3'].filter(id => q[id]).map(id => ({ id: mark(k, id), k, ...q[id] }))), { id: mark(out.length - 1, 'F4'), k: out.length - 1, ...r.F4 }];
  const B = [], add = (kind, k, a, b) => { if (a && b && b.i > a.i) B.push({ kind, k, a, b, dx: b.x - a.x, dy: b.y - a.y }); };
  add('lag', 0, pt(0), r.F0); out.forEach((q, k) => { add('exp', k, k ? out[k - 1].F3 : r.F0 ?? pt(0), q.F1); add('linear', k, q.F1, q.F2); add('decay', k, q.F2, q.F3 ?? r.F4); }); if (out.at(-1).F3) add('sat', out.length - 1, out.at(-1).F3, r.F4);
  r.stretches = B;
  return r;
}

// The mechanical quantities of the workbook for a mass: 'm' total, 'n' new (per unit of x), 'e' existing.
//   d: distance, y less the first y; the impulse uses the x counted from zero
export const QUANTITIES = ['force', 'momentum', 'energy', 'power', 'work', 'impulse'];
export function quantity(r, k, mass = 'm') {
  const y0 = r.G[0].y;
  return r.G.map((q, i) => {
    if (!i || q.a === null) return [q.x, null];
    const M = mass === 'm' ? q.y : mass === 'n' ? q.v : q.y - q.dy;
    return [q.x, M * { force: q.a, momentum: q.v, energy: q.v ** 2 / 2, power: q.a * q.v, work: q.a * (q.y - y0), impulse: q.a * q.x }[k]];
  });
}
// Action up to x, and the sum of the workbook up to the same point.
export function actionTo(r, x) { const i = Math.max(0, Math.min(N, Math.floor((x - r.G[0].x) / r.h + 1e-6))), q = r.G[i]; return { x: q.x, y: q.y, i, action: q.action, sum: q.sum }; }
