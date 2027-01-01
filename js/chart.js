export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const r1 = v => Math.round(v * 10) / 10;
// The colours of the author's charts: red curve, green force, one colour for each point; a shape for each growth phase.
export const RED = '#c00000', GREEN = '#00813a', BLUE = '#0064ad';
export const POINT = { F0: '#ed7d31', F1: '#0070c0', Fi: '#7030a0', F2: '#ffc000', F3: '#00b050', F4: '#7f7f7f' };
// Several treatments: a colour each and, from the sixth on, a dash too. Checked for colour blindness.
export const SERIES = Array.from({ length: 10 }, (_, i) => ({ color: ['#0064ad', '#d9730d', '#7030a0', '#1a9850', '#c2185b'][i % 5], dash: i < 5 ? '' : '9 5' }));
export const KINDS = ['lag', 'exp', 'linear', 'decay', 'sat'];
export const PART = ['#d98200', '#1c86d1', '#6a2c9c']; // the curves of a combination, told apart by the usual kinds of colour blindness too
const BAND = { lag: '#ececec', exp: '#d6e8f7', linear: '#e7dcf1', decay: '#fdeebf', sat: '#d3efdd' };
const base = id => id.replace(/′/g, '');
export function mark(id, k, x, y, r = 6, extra = '') {
  const a = `fill="${POINT[base(id)]}" stroke="#15202b" stroke-width="1.4" stroke-linejoin="round" ${extra}`; x = r1(x); y = r1(y);
  if (k === 1) return `<path d="M${x} ${r1(y - r * 1.2)}L${r1(x + r * 1.15)} ${r1(y + r * .85)}H${r1(x - r * 1.15)}Z" ${a}/>`;
  if (k === 2) return `<rect x="${r1(x - r * .9)}" y="${r1(y - r * .9)}" width="${r1(r * 1.8)}" height="${r1(r * 1.8)}" ${a}/>`;
  return `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`;
}
export function ticks(a, b, n) {
  const raw = (b - a) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(m => m * p >= raw * .999) * p, out = [];
  for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-9; v += s) out.push(+v.toPrecision(12));
  return out;
}
const range = (a, b, pad) => { const d = (b - a) || Math.abs(a) || 1; return [a - d * pad, b + d * pad]; };

export function scales(points, curves, W, H, m, lo = Infinity, hi = -Infinity) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]), a = Math.min(...ys), b = Math.max(...ys), room = (b - a) * .3; lo = Math.min(lo, ...xs); hi = Math.max(hi, ...xs);
  const N = 320, X = Array.from({ length: N + 1 }, (_, i) => lo + (hi - lo) * i / N);
  const seen = curves.flatMap(f => X.map(f)).filter(v => Number.isFinite(v) && v > a - room && v < b + room);
  const [x0, x1] = range(lo, hi, .03); let [y0, y1] = range(Math.min(a, ...seen), Math.max(b, ...seen), .06);
  if (a >= 0 && y0 < 0) y0 = 0; // no negative axis for quantities that never go below zero
  return { X, x0, x1, y0, y1, sx: v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r), sy: v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b) };
}
export function path(f, s) { // breaks the line where the curve leaves the plot by far
  let d = '', on = false;
  for (const x of s.X) { const y = f(x), ok = Number.isFinite(y) && Math.abs(y - (s.y0 + s.y1) / 2) < 3 * (s.y1 - s.y0); if (ok) d += (on ? 'L' : 'M') + r1(s.sx(x)) + ' ' + r1(s.sy(y)); on = ok; }
  return d;
}
const axes = (s, W, H, m, o) => {
  const tx = ticks(s.x0, s.x1, Math.max(3, Math.round((W - m.l) / 95))), ty = ticks(s.y0, s.y1, o.ny || Math.max(3, Math.round(H / 75)));
  return ty.map(v => `<line class="c-grid" x1="${m.l}" x2="${W - m.r}" y1="${r1(s.sy(v))}" y2="${r1(s.sy(v))}"/><text class="c-text" text-anchor="end" x="${m.l - 9}" y="${r1(s.sy(v)) + 4.5}">${esc(o.num(v))}</text>`).join('')
    + (o.nox ? '' : tx.map(v => `<line class="c-axis" x1="${r1(s.sx(v))}" x2="${r1(s.sx(v))}" y1="${H - m.b}" y2="${H - m.b + 5}"/><text class="c-text" text-anchor="middle" x="${r1(s.sx(v))}" y="${H - m.b + 21}">${esc(o.num(v))}</text>`).join(''))
    + `<line class="c-axis" x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}"/>`;
};
// Bands around the curve: [{ lo, hi, kind }], functions of x. The part far outside the plot is cut at a fixed distance, so the area stays closed.
function ribbon(b, s) {
  const far = 3 * (s.y1 - s.y0), y = v => r1(s.sy(Math.max(s.y0 - far, Math.min(s.y1 + far, v)))), P = s.X.map(x => [r1(s.sx(x)), b.lo(x), b.hi(x)]).filter(p => Number.isFinite(p[1]) && Number.isFinite(p[2])); if (P.length < 2) return ['', ''];
  const up = P.map(p => `${p[0]} ${y(p[2])}`), down = P.map(p => `${p[0]} ${y(p[1])}`); return [`M${up.join('L')}L${down.slice().reverse().join('L')}Z`, `M${up.join('L')}M${down.join('L')}`];
}
const edges = L => L.flatMap(b => [b.lo, b.hi]), TINT = { ci: '#f2c4c4', pi: '#fbecec', pj: '#dbe8f4' };
// The name of the goal goes along its line, above or below it, in the first place clear of the curves, the points and the vertical lines; the faint curves of the other models may be crossed when there is no other place.
// size: of the letters; keep: the box of the legend, [left, top, right, bottom].
function room(o, s, W, H, m, size, keep) {
  const y = s.sy(o.goal.y), w = .6 * size * o.goal.label.length, X = v => s.x0 + (v - m.l) / (W - m.r - m.l) * (s.x1 - s.x0), P = [...o.points, ...o.out, ...(o.dot ? [o.dot] : [])].map(p => [s.sx(p[0]), s.sy(p[1])]), V = o.refs.map(q => s.sx(q.x)), pens = [o.main, ...o.cmp.map(c => c.f)];
  const clear = (a, top, low, F) => { const b = a + w; if (top < m.t || low > H - m.b || (keep && a < keep[2] && b > keep[0] && top < keep[3] && low > keep[1]) || P.some(p => p[0] > a - 8 && p[0] < b + 8 && p[1] > top - 8 && p[1] < low + 8) || V.some(v => v > a - 5 && v < b + 5)) return false;
    let was = null; for (let v = a - 4; v <= b + 4; v += 3) { const now = F.map(f => s.sy(f(X(v)))); if (now.some((z, i) => Number.isFinite(z) && Math.min(z, was?.[i] ?? z) < low + 4 && Math.max(z, was?.[i] ?? z) > top - 4)) return false; was = now; } return true; };
  for (const F of [[...pens, ...(o.others ?? []).map(c => c.f)], pens]) for (let a = m.l + 8; a + w <= W - m.r - 4; a += 8) for (const base of [y - 7, y + size + 4]) if (clear(a, base - .8 * size, base + .2 * size, F)) return [a, base];
  return [m.l + 8, y - 7];
}
const target = (o, s, W, H, m, size, text, keep) => { if (!o.goal || o.goal.y < s.y0 || o.goal.y > s.y1) return ''; const [x, y] = room(o, s, W, H, m, size, keep); return `<path d="M${m.l} ${r1(s.sy(o.goal.y))}H${W - m.r}" fill="none" stroke="${GREEN}" stroke-width="1.8" stroke-dasharray="2 4"/><text ${text} fill="${GREEN}" x="${r1(x)}" y="${r1(y)}">${esc(o.goal.label)}</text>`; };
// Projection (o.to): the curve is solid up to the end of the data and dashed after it; the goal is a horizontal line. draw(d, dash) gives the line, in the style of each chart.
const halves = (o, s, draw) => o.to === undefined ? draw(path(o.main, s), '') : draw(path(x => x <= o.end ? o.main(x) : NaN, s), '') + draw(path(x => x >= o.end - (s.X[1] - s.X[0]) && x <= o.to ? o.main(x) : NaN, s), '9 7'), spot = (o, s) => o.dot ? `<circle cx="${r1(s.sx(o.dot[0]))}" cy="${r1(s.sy(o.dot[1]))}" r="5.5" fill="#fff" stroke="${RED}" stroke-width="2.5"/>` : '';
const marks = (list, s, W, H, m) => list.filter(q => q.x >= s.x0 && q.x <= s.x1).map(q => { const x = r1(s.sx(q.x)), end = x + 10 + 7.2 * q.label.length > W - m.r; return `<line class="c-ref" x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}"/><text class="c-text" x="${x + (end ? -6 : 6)}" text-anchor="${end ? 'end' : 'start'}" y="${H - m.b - 8}">${esc(q.label)}</text>`; }).join('');
const holes = (points, s) => points.map(p => { const x = r1(s.sx(p[0])), y = r1(s.sy(p[1])); return `<path class="c-out" d="M${x - 4} ${y - 4}l8 8m0 -8l-8 8" fill="none" stroke="#465564" stroke-width="2"/>`; }).join(''); // a cross for the points left out of the fit
const dots = (points, s, r = 5) => points.map(p => `<circle class="c-dot" cx="${r1(s.sx(p[0]))}" cy="${r1(s.sy(p[1]))}" r="${r}"/>`).join('');

// Fit view. o: points, out (left out of the fit), bands, refs [{x, label}], main, others [{id, f}], cmp [{f, color, dash}], xName, yName, num, W, H, label
export function mainChart(o) {
  const { W, H } = o, m = { l: 66, r: 16, t: 30, b: 52 }, s = scales([...o.points, ...o.out, ...(o.frame ?? [])], [o.main, ...o.cmp.map(c => c.f), ...edges(o.bands)], W, H, m);
  return { s, m, svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}"><defs><clipPath id="area"><rect x="${m.l}" y="${m.t - 8}" width="${W - m.l - m.r}" height="${H - m.t - m.b + 8}"/></clipPath></defs>${axes(s, W, H, m, o)}
    <text class="c-name" x="${m.l}" y="14">${esc(o.yName)}</text><text class="c-name" text-anchor="end" x="${W - m.r}" y="${H - 6}">${esc(o.xName)}</text>
    <g clip-path="url(#area)">${o.bands.map(b => { const [a, l] = ribbon(b, s); return `<path d="${a}" fill="${TINT[b.kind]}"/>${b.kind === 'pi' ? `<path class="c-edge" d="${l}"/>` : ''}`; }).join('')}${marks(o.refs, s, W, H, m)}</g><g clip-path="url(#area)" fill="none" stroke-linecap="round">${o.others.map(c => `<path class="c-faint" data-id="${c.id}" d="${path(c.f, s)}"/>`).join('')}${o.cmp.map(c => `<path d="${path(c.f, s)}" stroke="${c.color}" stroke-width="2.25" stroke-dasharray="${c.dash}"/>`).join('')}${halves(o, s, (d, dash) => `<path class="c-pen" d="${d}"${dash ? ` style="stroke-dasharray:${dash}"` : ''}/>`)}</g>${target(o, s, W, H, m, 13, 'class="c-goal"')}
    ${spot(o, s)}${dots(o.points, s, o.points.length > 150 ? 3 : 4.5)}${holes(o.out, s)}<g class="cross"></g><rect class="c-hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></svg>` };
}
// Forces view: the curve with the points, a strip with the stretches of growth and, on the same x axis, the growth force.
// Also o: r (engine/forces.js), short {kind: name}, nth [name of each phase], force (name of the lower axis), zoom (one phase
// alone, or null). Presentation attributes only: the same drawing serves the page and the downloaded figure (paper = true).
const wide = (c, fs) => 66 + c.name.length * fs * .56, wrap = (L, W, fs) => { const out = []; let at = Infinity; for (const c of L) { const w = wide(c, fs); if (at + w > W) { out.push([]); at = 0; } out.at(-1).push(c); at += w; } return out; };
export function forceChart(o, paper = false) {
  const { W, H, r } = o, F = `font-family="${paper ? 'Arial, Helvetica, sans-serif' : 'Libre Franklin, Segoe UI, sans-serif'}"`, fs = paper ? 16 : 13, ink = paper ? '#000' : '#15202b', soft = paper ? '#000' : '#465564', rule = '#e3e7eb';
  const set = r.sets?.[o.zoom], many = r.multi && r.sets, a0 = set && o.zoom ? r.sets[o.zoom - 1].F3.x : r.lo, b0 = set?.F3 && o.zoom < r.sets.length - 1 ? set.F3.x : r.G.at(-1).x, inside = x => x >= a0 - 1e-9 && x <= b0 + 1e-9;
  const rows = paper && o.cmp.length ? wrap([{ name: o.name, color: RED, dash: '' }, ...o.cmp], W - 110, fs) : [], top = rows.length ? 6 + 28 * rows.length : 0, // the names of the curves, in as many lines as they need
     strip = r.stretches ? 10 : 0, gap = 12, over = paper ? 26 : 38, keys = paper && r.points ? 58 : 0, foot = (paper ? 58 : 48) + keys, m = { l: paper ? 92 : 70, r: 18, t: top + (paper ? 20 : 26) + (many ? 32 : 0), b: 0 };
  const free = H - m.t - strip - gap - over - foot, h1 = Math.round(free * .64), yA = m.t + h1, yB = yA + (strip && gap + strip) + over, yC = H - foot, right = W - m.r;
  const data = o.points.filter(p => inside(p[0])), seen = r.G.filter(q => inside(q.x)), s = scales([...data, [seen[0].x, seen[0].y], [seen.at(-1).x, seen.at(-1).y]], [o.main, ...o.cmp.map(c => c.f)], W, yA, m, a0, b0);
  const all = (r.points ?? []).filter(q => inside(q.x)), P = o.pts ? all.filter(q => o.pts.has(q.id)) : all, G = seen.filter((q, i) => (i % (set ? 2 : 8) === 0 || i < 8) && q.g !== null), g = [...(set ? all.filter(q => q.k === o.zoom) : [...G, ...all])].map(q => q.g ?? 0), [g0, g1] = range(Math.min(0, ...g), Math.max(0, ...g), .14), sg = v => yC - (v - g0) / (g1 - g0) * (yC - yB);
  const T = (x, y, t, a = 'middle', more = '') => `<text ${F} font-size="${fs}" fill="${soft}" text-anchor="${a}" x="${r1(x)}" y="${r1(y)}" ${more}>${esc(t)}</text>`, line = (d, c, w, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>`;
  const X = ticks(s.x0, s.x1, Math.max(3, Math.round((W - m.l) / 95))), Y = ticks(s.y0, s.y1, Math.max(3, Math.round(h1 / 75))), Z = ticks(g0, g1, 3);
  if (paper) m.l = Math.max(m.l, 38 + Math.max(...[...Y, ...Z].map(v => o.num(v).length)) * fs * .56); // room for long numbers beside the name of the axis
  const grid = (V, f) => V.map(v => `${paper ? `<path d="M${m.l} ${r1(f(v))}h-6" stroke="#000" stroke-width="1.2"/>` : `<path d="M${m.l} ${r1(f(v))}H${right}" stroke="${rule}"/>`}${T(m.l - 10, f(v) + fs * .35, o.num(v), 'end')}`).join('');
  // Several phases: a line only where one gives way to the next, and its name above. One phase: a line at each point.
  const cuts = many ? r.sets.slice(0, -1).map(q => q.F3.x) : P.map(q => q.x), walls = cuts.filter(x => x > a0 && x < b0).map(x => `<path d="M${r1(s.sx(x))} ${many ? m.t - 28 : m.t}V${yC}" stroke="${many ? '#b4bec8' : rule}" stroke-width="1.2"/>`).join('');
  const heads = many && (!set || paper) ? r.sets.map((q, k) => { const a = Math.max(a0, k ? r.sets[k - 1].F3.x : r.lo), b = Math.min(b0, k < r.sets.length - 1 ? q.F3.x : b0), n = o.nth[k], w = s.sx(b) - s.sx(a); return b > a && w > n.length * fs * .56 ? T((s.sx(a) + s.sx(b)) / 2, m.t - 18, n, 'middle', 'font-weight="600"') : ''; }).join('') : '';
  // A label goes beside its point, where it touches no other label, point or curve; without room it is left out (the key names the colours).
  const kept = [], dotsAt = P.map(q => [s.sx(q.x), s.sy(q.y)]), curves = [o.main, ...o.cmp.map(c => c.f)], order = ['Fi', 'F1', 'F2', 'F0', 'F3', 'F4'];
  const clear = (b, w) => curves.every(f => { const v = [0, .2, .4, .6, .8, 1].map(k => s.sy(f(s.x0 + (b.l + k * w - m.l) / (right - m.l) * (s.x1 - s.x0)))); return v.every(y => !(y > b.t - 1)) || v.every(y => !(y < b.t + fs + 1)); }); // the whole label on one side of each curve
  const far = (b, w, [u, v]) => Math.hypot(Math.max(b.l - u, 0, u - b.l - w), Math.max(b.t - v, 0, v - b.t - fs)), own = (b, w, x, y) => dotsAt.every(d => Math.hypot(d[0] - x, d[1] - y) < 4 || far(b, w, d) > far(b, w, [x, y]) + 4); // a label is clearly closer to its own point than to any other
  const tags = [...P].sort((a, b) => order.indexOf(base(a.id)) - order.indexOf(base(b.id))).map(q => {
    const x = s.sx(q.x), y = s.sy(q.y), w = fs * (q.id.length * .3 + .7), at = (l, t) => ({ l: x + l, t: y + t }); // left and top of the label
    const p = [at(-9 - w, -9 - fs), at(-12 - w, -fs / 2), at(9, 7), at(12, -fs / 2), at(-w / 2, -13 - fs)].find(b => b.l > m.l - 2 && b.l + w < W && b.t > m.t - 15 && clear(b, w) && own(b, w, x, y) && b.t + fs < yA + 2 && !kept.some(c => b.l < c.l + c.w + 3 && c.l < b.l + w + 3 && Math.abs(b.t - c.t) < fs + 1) && !dotsAt.some(([u, v]) => u > b.l - 6 && u < b.l + w + 6 && v > b.t - 6 && v < b.t + fs + 5));
    if (!p) return ''; kept.push({ ...p, w });
    return `<text ${F} font-size="${fs}" font-weight="700" fill="${ink}" stroke="#fff" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round" x="${r1(p.l)}" y="${r1(p.t + fs * .86)}">${q.id}</text>`;
  }).join('');
  const bands = (r.stretches ?? []).map(q => [Math.max(a0, q.a.x), Math.min(b0, q.b.x), q.kind]).filter(q => q[1] > q[0]).map(([a, b, kind]) => `<rect x="${r1(s.sx(a))}" y="${yA + gap}" width="${r1(s.sx(b) - s.sx(a))}" height="${strip}" fill="${BAND[kind]}" stroke="#fff" stroke-width="1.5"/>`).join('');
  const leg = rows.map((L, i) => { let at = m.l; const y = 24 + 28 * i; return L.map(c => { const x = at; at += wide(c, fs); return line(`M${r1(x)} ${y}h32`, c.color, 2.4, c.dash) + T(x + 40, y + 5.5, c.name, 'start'); }).join(''); }).join(''); // above the plot, where no curve passes
  const row = (L, y, w, draw) => { let x = m.l; return L.map(q => { const u = x; x += w(q); return draw(q, u, y); }).join(''); }; // key of the figure: points, then stretches
  const key = keys ? row(Object.keys(POINT).filter(id => P.some(q => base(q.id) === id)), H - 36, () => 62, (id, x, y) => mark(id, 0, x + 6, y, 6) + T(x + 18, y + 5.5, id, 'start')) + row(KINDS.filter(k => r.stretches.some(q => q.kind === k)), H - 12, k => 46 + o.short[k].length * fs * .54, (k, x, y) => `<rect x="${r1(x)}" y="${y - 7}" width="14" height="14" fill="${BAND[k]}" stroke="#8a96a3" stroke-width=".8"/>` + T(x + 21, y + 5.5, o.short[k], 'start')) : '';
  const id = paper ? 'p' : 'fc', clip = (n, y, h) => `<clipPath id="${id}${n}"><rect x="${m.l}" y="${r1(y)}" width="${right - m.l}" height="${r1(h)}"/></clipPath>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" ${paper ? `width="${W}" height="${H}" ` : ''}viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}${set ? `, ${esc(o.nth[o.zoom])}` : ''}"><defs>${clip(1, m.t - 6, h1 + 8)}${clip(2, yB - 2, yC - yB + 3)}</defs>${paper ? `<rect width="${W}" height="${H}" fill="#fff"/>` : ''}
${walls}${grid(Y, s.sy)}${grid(Z, sg)}<path d="M${m.l} ${r1(sg(0))}H${right}" stroke="${ink}"/><path d="M${m.l} ${yA}H${right}M${m.l} ${yC}H${right}${paper ? `M${m.l} ${m.t}V${yA}M${m.l} ${yB}V${yC}` : ''}" stroke="${ink}" stroke-width="${paper ? 1.3 : 1}" fill="none"/>${X.map(v => `<path d="M${r1(s.sx(v))} ${yC}v5" stroke="${ink}"/>${T(s.sx(v), yC + fs + 8, o.num(v))}`).join('')}${heads}${bands}
${data.map(p => `<circle cx="${r1(s.sx(p[0]))}" cy="${r1(s.sy(p[1]))}" r="${o.points.length > 150 ? 2 : 3.2}" fill="#fff" stroke="#6d7a87" stroke-width="1.2"/>`).join('')}<g clip-path="url(#${id}1)">${holes(o.out.filter(p => inside(p[0])), s)}${o.cmp.map(c => line(path(c.f, s), c.color, 2, c.dash)).join('')}<g class="reveal">${line(path(o.main, s), RED, 2.5)}</g></g>
<g clip-path="url(#${id}2)"><g class="reveal">${line(G.map((q, i) => (i ? 'L' : 'M') + r1(s.sx(q.x)) + ' ' + r1(Math.max(-9999, Math.min(9999, sg(q.g))))).join(''), GREEN, 2.25)}</g></g>${P.filter(q => !set || q.k === o.zoom).map(q => mark(q.id, q.k, s.sx(q.x), sg(q.g ?? 0), 4)).join('')}${P.map(q => mark(q.id, q.k, s.sx(q.x), s.sy(q.y), 5.2)).join('')}${tags}
${paper ? T(24, (m.t + yA) / 2, o.yName, 'middle', `transform="rotate(-90 24 ${r1((m.t + yA) / 2)})"`) + T(24, (yB + yC) / 2, o.force, 'middle', `transform="rotate(-90 24 ${r1((yB + yC) / 2)})"`) + T((m.l + right) / 2, yC + 48, o.xName) : `<text class="c-name" x="${m.l}" y="14" style="fill:${RED}">${esc(o.yName)}</text><text class="c-name" text-anchor="end" x="${right}" y="${H - 4}">${esc(o.xName)}</text><text class="c-name" x="${m.l}" y="${yB - 11}" stroke="#fff" stroke-width="5" paint-order="stroke" style="fill:${GREEN}">${esc(o.force)}</text>`}${leg}${key}<g class="cross"></g>${paper ? '' : `<rect class="c-hit" x="${m.l}" y="${m.t}" width="${right - m.l}" height="${yC - m.t}"/>`}</svg>`;
  return { s, m: { ...m, b: foot }, sg, yB, yC, svg, all };
}
// What each curve of a combination adds to the total: the total, one dashed line for each curve and the inflections on the total.
// o: parts [{f, name, color, dash}], total (its name), marks [{x, y, label}], lo, hi, ends [short name of each curve]; the rest as in the charts above. Also for the downloaded figure.
export function partsChart(o, paper = false) {
  const { W, H } = o, F = `font-family="${paper ? 'Arial, Helvetica, sans-serif' : 'Libre Franklin, Segoe UI, sans-serif'}"`, fs = paper ? 16 : 13, ink = paper ? '#000' : '#15202b', soft = paper ? '#000' : '#465564';
  const rows = paper ? wrap([{ name: o.total, color: RED, dash: '' }, ...o.parts, ...o.cmp], W - 110, fs) : [], m = { l: paper ? 92 : 66, r: 18, t: (rows.length ? 6 + 28 * rows.length : 0) + (paper ? 20 : 30), b: paper ? 62 : 52 };
  const V = o.parts.flatMap(c => Array.from({ length: 161 }, (_, i) => c.f(o.lo + (o.hi - o.lo) * i / 160))).filter(Number.isFinite), low = Math.min(0, ...V), high = Math.max(0, ...V);
  const s = scales([...o.points, [o.lo, low], [o.hi, high]], [o.main, ...o.cmp.map(c => c.f)], W, H, m, o.lo, o.hi);
  if (s.y0 > -.04 * s.y1) s.y0 = -.04 * s.y1; s.sy = v => H - m.b - (v - s.y0) / (s.y1 - s.y0) * (H - m.t - m.b); // room under zero, where the curves of the later phases start
  const T = (x, y, t, a = 'middle', more = `fill="${soft}"`) => `<text ${F} font-size="${fs}" text-anchor="${a}" x="${r1(x)}" y="${r1(y)}" ${more}>${esc(t)}</text>`, halo = `fill="${ink}" font-weight="600" stroke="#fff" stroke-width="4" paint-order="stroke" stroke-linejoin="round"`;
  const line = (d, c, w, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>`, right = W - m.r, yB = H - m.b;
  const X = ticks(s.x0, s.x1, Math.max(3, Math.round((W - m.l) / 95))), Y = ticks(s.y0, s.y1, Math.max(3, Math.round(H / 75)));
  if (paper) m.l = Math.max(m.l, 38 + Math.max(...Y.map(v => o.num(v).length)) * fs * .56);
  // Names: the inflections above their points, on the side the curve does not pass, the curves at their right end; one that would cover another is left out (the key has them all).
  const kept = [], tag = (x, y, t, a) => { const w = t.length * fs * .58, l = a === 'end' ? x - w : x; if (l < m.l || l + w > W || kept.some(c => l < c.l + c.w + 4 && c.l < l + w + 4 && Math.abs(c.y - y) < fs + 2)) return ''; kept.push({ l, w, y }); return T(x, y, t, a, halo); };
  const marks = o.marks.map(q => { const x = s.sx(q.x), y = s.sy(q.y); return { dot: `<circle cx="${r1(x)}" cy="${r1(y)}" r="5" fill="${RED}" stroke="#fff" stroke-width="2"/>`, name: (o.main(q.x + (o.hi - o.lo) / 200) < q.y ? tag(x + 10, y - 8, q.label, 'start') : tag(x - 10, y - 8, q.label, 'end')) || tag(x + 11, y + fs + 4, q.label, 'start') }; });
  const total = s.sy(o.main(o.hi)), ends = o.parts.map((c, i) => { const y = s.sy(c.f(o.hi)); return !Number.isFinite(y) || (y - 8 > total - 4 && y - 8 - fs < total + 4) ? '' : tag(s.sx(o.hi), y - 8, o.ends[i], 'end'); }).join('');
  const leg = rows.map((L, i) => { let at = m.l; const y = 24 + 28 * i; return L.map(c => { const x = at; at += wide(c, fs); return line(`M${r1(x)} ${y}h32`, c.color, 2.4, c.dash) + T(x + 40, y + 5.5, c.name, 'start'); }).join(''); }).join(''), id = paper ? 'pp' : 'pc';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" ${paper ? `width="${W}" height="${H}" ` : ''}viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}"><defs><clipPath id="${id}"><rect x="${m.l}" y="${m.t - 8}" width="${right - m.l}" height="${yB - m.t + 8}"/></clipPath></defs>${paper ? `<rect width="${W}" height="${H}" fill="#fff"/>` : ''}
${Y.map(v => `${paper ? `<path d="M${m.l} ${r1(s.sy(v))}h-6" stroke="#000" stroke-width="1.2"/>` : `<path d="M${m.l} ${r1(s.sy(v))}H${right}" stroke="#e3e7eb"/>`}${T(m.l - 10, s.sy(v) + fs * .35, o.num(v), 'end')}`).join('')}${X.map(v => `<path d="M${r1(s.sx(v))} ${yB}v5" stroke="${ink}"/>${T(s.sx(v), yB + fs + 8, o.num(v))}`).join('')}<path d="M${m.l} ${r1(s.sy(0))}H${right}" stroke="#8a96a3"/><path d="M${m.l} ${yB}H${right}${paper ? `M${m.l} ${m.t}V${yB}` : ''}" stroke="${ink}" stroke-width="${paper ? 1.3 : 1}" fill="none"/>
${o.points.map(p => `<circle cx="${r1(s.sx(p[0]))}" cy="${r1(s.sy(p[1]))}" r="${o.points.length > 150 ? 2 : 3.2}" fill="#fff" stroke="#6d7a87" stroke-width="1.2"/>`).join('')}<g clip-path="url(#${id})">${o.cmp.map(c => line(path(c.f, s), c.color, 2, c.dash)).join('')}<g class="reveal">${line(path(o.main, s), RED, 2.75)}</g>${o.parts.map(c => line(path(c.f, s), c.color, 2.4, c.dash)).join('')}</g>${marks.map(q => q.dot).join('')}${marks.map(q => q.name).join('')}${ends}
${paper ? T(24, (m.t + yB) / 2, o.yName, 'middle', `fill="#000" transform="rotate(-90 24 ${r1((m.t + yB) / 2)})"`) + T((m.l + right) / 2, H - 12, o.xName) : `<text class="c-name" x="${m.l}" y="14">${esc(o.yName)}</text><text class="c-name" text-anchor="end" x="${right}" y="${H - 6}">${esc(o.xName)}</text>`}${leg}<g class="cross"></g>${paper ? '' : `<rect class="c-hit" x="${m.l}" y="${m.t}" width="${right - m.l}" height="${yB - m.t}"/>`}</svg>`;
  return { s, m, yB, svg };
}
export function residChart(o) {
  const { W, H } = o, m = { l: 66, r: 16, t: 14, b: 30 }, s = scales(o.points, [], W, H, m), M = Math.max(...o.points.map(p => Math.abs(p[1]))) * 1.12 || 1;
  s.y0 = -M; s.y1 = M; s.sy = v => H - m.b - (v + M) / (2 * M) * (H - m.t - m.b); const z = r1(s.sy(0));
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}">${axes(s, W, H, m, { ...o, ny: 5 })}<line class="c-axis" x1="${m.l}" x2="${W - m.r}" y1="${z}" y2="${z}"/>${o.points.map(p => `<line class="c-cross" x1="${r1(s.sx(p[0]))}" x2="${r1(s.sx(p[0]))}" y1="${z}" y2="${r1(s.sy(p[1]))}"/>`).join('')}${dots(o.points, s, 4)}</svg>`;
}
// Chart of the fit for a paper: thin uniform lines, Arial, no grid.
export function paperChart(o) {
  const W = 800, H = 560, m = { l: 88, r: 24, t: 24, b: 70 }, s = scales([...o.points, ...o.out, ...(o.frame ?? [])], [o.main, ...o.cmp.map(c => c.f), ...edges(o.bands)], W, H, m), F = 'font-family="Arial, Helvetica, sans-serif"';
  const tx = ticks(s.x0, s.x1, 7), ty = ticks(s.y0, s.y1, 6), L = [{ n: o.name, c: RED, d: '' }, ...(o.line ? [{ n: o.line, c: RED, d: '9 7' }] : []), ...o.cmp.map(c => ({ n: c.name, c: c.color, d: c.dash ?? '' })), ...o.bands.map(b => ({ n: b.name, b: b.kind }))];
  // The legend goes in the corner with the fewest points and the least curve under it; top left when they are equal.
  const lw = L.length > 1 ? 70 + 8.6 * Math.max(...L.map(l => String(l.n).length)) : 0, lh = L.length > 1 ? 25 * L.length + 4 : 0, under = ([a, b]) => { const hit = (x, y) => x > a - 6 && x < a + lw + 6 && y > b - 6 && y < b + lh + 6; let n = o.points.concat(o.out, o.dot ? [o.dot] : []).filter(q => hit(s.sx(q[0]), s.sy(q[1]))).length * 5 + o.refs.filter(q => s.sx(q.x) > a && s.sx(q.x) < a + lw).length * 5; if (o.goal && s.sy(o.goal.y) > b - 6 && s.sy(o.goal.y) < b + lh + 6) n += 20; for (const x of s.X) for (const f of [o.main, ...o.cmp.map(c => c.f)]) if (hit(s.sx(x), s.sy(f(x)))) n++; return n; };
  const [lx, ly] = [[m.l + 18, m.t + 4], [W - m.r - lw - 6, m.t + 4], [W - m.r - lw - 6, H - m.b - lh - 8], [m.l + 18, H - m.b - lh - 8]].map(c => [c, under(c)]).reduce((a, b) => b[1] < a[1] ? b : a)[0];
  const line = (f, c, d) => `<path d="${path(f, s)}" fill="none" stroke="${c}" stroke-width="2.4" stroke-dasharray="${d}" clip-path="url(#p)"/>`, y0 = H - m.b;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><clipPath id="p"><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></clipPath></defs><rect width="${W}" height="${H}" fill="#fff"/>${o.bands.map(b => { const [a, l] = ribbon(b, s); return `<g clip-path="url(#p)"><path d="${a}" fill="${TINT[b.kind]}"/>${b.kind === 'pi' ? `<path d="${l}" fill="none" stroke="#c98a8a" stroke-width="1.2" stroke-dasharray="5 4"/>` : ''}</g>`; }).join('')}
<g stroke="#000" stroke-width="1.3"><path d="M${m.l} ${m.t}V${y0}H${W - m.r}" fill="none"/>${ty.map(v => `<path d="M${m.l} ${r1(s.sy(v))}h-6"/>`).join('')}${tx.map(v => `<path d="M${r1(s.sx(v))} ${y0}v6"/>`).join('')}</g>
<g ${F} font-size="17" fill="#000">${ty.map(v => `<text text-anchor="end" x="${m.l - 11}" y="${r1(s.sy(v)) + 6}">${esc(o.num(v))}</text>`).join('')}${tx.map(v => `<text text-anchor="middle" x="${r1(s.sx(v))}" y="${y0 + 25}">${esc(o.num(v))}</text>`).join('')}
<text text-anchor="middle" font-size="19" x="${(m.l + W - m.r) / 2}" y="${H - 14}">${esc(o.xName)}</text><text text-anchor="middle" font-size="19" transform="translate(24 ${(m.t + y0) / 2}) rotate(-90)">${esc(o.yName)}</text>${L.length > 1 ? L.map((l, i) => `${l.b ? `<rect x="${lx}" y="${ly + 3 + i * 25}" width="34" height="14" fill="${TINT[l.b]}"${l.b === 'pi' ? ' stroke="#c98a8a" stroke-dasharray="5 4"' : ''}/>` : `<path d="M${lx} ${ly + 10 + i * 25}h34" stroke="${l.c}" stroke-width="2.4" stroke-dasharray="${l.d}"/>`}<text x="${lx + 44}" y="${ly + 16 + i * 25}">${esc(l.n)}</text>`).join('') : ''}</g>
${o.cmp.map(c => line(c.f, c.color, c.dash)).join('')}${halves(o, s, (d, dash) => `<path d="${d}" fill="none" stroke="${RED}" stroke-width="2.4" stroke-dasharray="${dash}" clip-path="url(#p)"/>`)}${target(o, s, W, H, m, 16, `${F} font-size="16"`, L.length > 1 && [lx - 10, ly - 10, lx + lw, ly + lh])}${o.to === undefined ? '' : o.refs.map(q => `<path d="M${r1(s.sx(q.x))} ${m.t}V${y0}" stroke="#7a8794" stroke-width="1.2"/>`).join('')}${spot(o, s)}${o.points.map(p => `<circle cx="${r1(s.sx(p[0]))}" cy="${r1(s.sy(p[1]))}" r="4.5" fill="#000" stroke="#fff"/>`).join('')}${holes(o.out, s)}</svg>`;
}

// One quantity along x. o: id, main [[x, y]], cmp [{P, color, dash}], refs [{x, label}], lo, hi, num, label, W, H, color,
// scale (the values that set the y axis, when the most extreme ones are to be left out), fill (shade the areas under and, lighter, over the curve up to this x), dot [x, y]
const line = (P, s) => { let d = '', on = false; const far = 3 * (s.y1 - s.y0); for (const [x, y] of P) { const ok = y !== null && Number.isFinite(y) && Math.abs(y - (s.y0 + s.y1) / 2) < far; if (ok) d += (on ? 'L' : 'M') + r1(s.sx(x)) + ' ' + r1(s.sy(y)); on = ok; } return d; };
export function lineChart(o) {
  const { W, H } = o, m = { l: 70, r: 18, t: o.refs.length ? 22 : 10, b: 28 }, ys = o.main.map(p => p[1]).filter(v => v !== null && Number.isFinite(v)).sort((a, b) => a - b), V = o.scale ?? [ys[0], ys.at(-1)], more = o.scale ? [] : o.cmp.flatMap(c => c.P.map(p => p[1])).filter(v => v !== null && Number.isFinite(v)), room = (ys.at(-1) - ys[0]) * .5;
  const seen = [...V, ...more.filter(v => v > ys[0] - room && v < ys.at(-1) + room)], [x0, x1] = range(o.lo, o.hi, .03), [y0, y1] = range(Math.min(0, ...seen), Math.max(0, ...seen), .07);
  const s = { x0, x1, y0, y1, sx: v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r), sy: v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b) }, z = r1(s.sy(0));
  const area = o.fill === undefined ? '' : (() => { const P = o.main.filter(p => p[1] !== null && p[0] <= o.fill + 1e-9 * (o.hi - o.lo)); const L = P.map(p => r1(s.sx(p[0]))); return P.length > 1 ? `<path class="c-over" d="M${L[0]} ${m.t}${P.map((p, i) => `L${L[i]} ${r1(s.sy(Math.max(0, p[1])))}`).join('')}V${m.t}Z"/><path class="c-area" d="M${r1(s.sx(P[0][0]))} ${z}${P.map(p => `L${r1(s.sx(p[0]))} ${r1(s.sy(p[1]))}`).join('')}V${z}Z"/><line class="c-cut" x1="${r1(s.sx(P.at(-1)[0]))}" x2="${r1(s.sx(P.at(-1)[0]))}" y1="${m.t}" y2="${H - m.b}"/>` : ''; })();
  return { s, m, svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}"><defs><clipPath id="clip-${o.id}"><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></clipPath></defs>${axes(s, W, H, m, { ...o, ny: 4 })}<line class="c-axis" x1="${m.l}" x2="${W - m.r}" y1="${z}" y2="${z}"/>${o.refs.map(q => { const x = r1(s.sx(q.x)); return `<line class="c-ref" x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}"/><text class="c-text" text-anchor="middle" x="${x}" y="${m.t - 7}">${esc(q.label)}</text>`; }).join('')}
    <g clip-path="url(#clip-${o.id})" fill="none" stroke-linecap="round" stroke-linejoin="round">${area}${o.cmp.map(c => `<path d="${line(c.P, s)}" stroke="${c.color}" stroke-width="2.25" stroke-dasharray="${c.dash}"/>`).join('')}<path d="${line(o.main, s)}" stroke="${o.color}" stroke-width="2.75"/></g>${o.dot ? `<circle cx="${r1(s.sx(o.dot[0]))}" cy="${r1(s.sy(o.dot[1]))}" r="5" fill="#fff" stroke="${o.color}" stroke-width="2.5"/>` : ''}<g class="cross"></g><rect class="c-hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></svg>` };
}

// Rate by period: a bar for the mean increase of each period, as wide as the period, and below, on the same x axis, the relative rate along the curve. Two axes of their own, never one over the other.
// o: bars [{ a, b, v, out (beyond the data) }], rel [[x, y or null]], lo, hi, names [of the two axes], xName, num, pct, label, top (text of the highest bar), W, H. Presentation attributes only, for the page and for the downloaded figure (paper = true).
export function rateChart(o, paper = false) {
  const { W, H } = o, F = `font-family="${paper ? 'Arial, Helvetica, sans-serif' : 'Libre Franklin, Segoe UI, sans-serif'}"`, fs = paper ? 16 : 13, ink = paper ? '#000' : '#15202b', soft = paper ? '#000' : '#465564', rule = '#e3e7eb', right = W - 18, foot = paper ? 62 : 48, head = fs + 16, R = o.rel.filter(p => p[1] !== null), two = R.length > 1;
  const lower = head + 12, free = H - foot - head - (two ? lower : 0), h1 = Math.round(free * (two ? .6 : 1)), yA = head + h1, yB = yA + lower, yC = two ? H - foot : yA, [x0, x1] = range(o.lo, o.hi, .01), V = o.bars.map(q => q.v);
  const [a0, a1] = [Math.min(0, ...V), Math.max(0, ...V)], pad = (a1 - a0 || 1) * .1, y0 = a0 < 0 ? a0 - pad : 0, y1 = a1 > 0 ? a1 + pad * 1.4 : 0, L = R.map(p => p[1]), [b0, b1] = two ? [Math.min(0, ...L) * 1.08, Math.max(0, ...L) * 1.08 || 1] : [0, 1];
  const Y = ticks(y0, y1, Math.max(4, Math.round(h1 / 42))), Z = ticks(b0, b1, 3), left = Math.max(paper ? 70 : 56, 20 + Math.max(...Y.map(v => o.num(v).length), ...(two ? Z.map(v => o.pct(v).length) : [])) * fs * .58), sx = v => left + (v - x0) / (x1 - x0) * (right - left), sy = v => yA - (v - y0) / (y1 - y0) * h1, sz = v => yC - (v - b0) / (b1 - b0) * (yC - yB);
  const T = (x, y, t, a = 'middle', more = '') => `<text ${F} font-size="${fs}" fill="${soft}" text-anchor="${a}" x="${r1(x)}" y="${r1(y)}" ${more}>${esc(t)}</text>`, grid = (L, f, n) => L.map(v => `<path d="M${left} ${r1(f(v))}H${right}" stroke="${rule}"/>${T(left - 9, f(v) + fs * .35, n(v), 'end')}`).join(''), name = (t, y) => T(left, y, t, 'start', `font-weight="600" style="fill:${ink}"`);
  const best = o.bars.reduce((a, q) => q.v > a.v ? q : a, o.bars[0]), bar = q => {
    const u = sx(q.a), v = sx(q.b), g = v - u > 7 ? 1 : v - u > 3 ? .5 : 0, w = Math.max(.6, v - u - 2 * g), z = sy(0), e = sy(q.v), r = Math.min(4, w / 2, Math.abs(z - e)), k = q.v < 0 ? 1 : -1, l = u + g;
    return `<path d="M${r1(l)} ${r1(z)}V${r1(e - k * r)}Q${r1(l)} ${r1(e)} ${r1(l + r)} ${r1(e)}H${r1(l + w - r)}Q${r1(l + w)} ${r1(e)} ${r1(l + w)} ${r1(e - k * r)}V${r1(z)}Z" fill="${BLUE}"${q.out ? ' fill-opacity=".4"' : ''}/>`;
  };
  let d = '', on = false; for (const [x, y] of o.rel) { if (y !== null) d += `${on ? 'L' : 'M'}${r1(sx(x))} ${r1(sz(y))}`; on = y !== null; }
  const X = ticks(x0, x1, Math.max(3, Math.round((W - left) / 95))).filter(v => v >= x0 && v <= x1);
  return { sx, left, right, top: head, yA, yC, x0, x1, svg: `<svg ${paper ? `xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" ` : ''}viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}">${paper ? `<rect width="${W}" height="${H}" fill="#fff"/>` : ''}${name(o.names[0], fs + 1)}${grid(Y, sy, o.num)}<g class="hot"></g>${o.bars.map(bar).join('')}<path d="M${left} ${r1(sy(0))}H${right}" stroke="${ink}"/>${best?.v > 0 ? T(Math.max(left + o.top.length * fs * .3, Math.min(right - o.top.length * fs * .3, sx((best.a + best.b) / 2))), sy(best.v) - 6, o.top, 'middle', `font-weight="600" style="fill:${ink}"`) : ''}
    ${two ? `${name(o.names[1], yA + fs + 15)}${grid(Z, sz, o.pct)}<path d="M${left} ${r1(sz(0))}H${right}" stroke="${ink}"/><path d="${d}" fill="none" stroke="${GREEN}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"/>` : ''}${X.map(v => `<path d="M${r1(sx(v))} ${yC}v5" stroke="${ink}"/>${T(sx(v), yC + fs + 8, o.num(v))}`).join('')}${T(right, H - 6, o.xName, 'end', `font-weight="600" style="fill:${ink}"`)}<g class="cross"></g>${paper ? '' : `<rect class="c-hit" x="${left}" y="${head}" width="${right - left}" height="${yC - head}"/>`}</svg>` };
}

// Kinetic energy of several treatments, with the area under each curve, which is its action. o: list [{ name, color, dash, P [[x, y]], dot [x, y] }],
// lo, hi, xName, yName, num, label, W, H. Presentation attributes only, for the page and for the downloaded figure (paper = true).
// With scale (the values that set the y axis) the curves are only laid over one another, with the points of each one (pts), and no area.
export function actionsChart(o, paper = false) {
  const { W, H, list } = o, F = `font-family="${paper ? 'Arial, Helvetica, sans-serif' : 'Libre Franklin, Segoe UI, sans-serif'}"`, fs = paper ? 16 : 13, ink = paper ? '#000' : '#15202b', soft = paper ? '#000' : '#465564';
  const rows = paper ? wrap(list, W - 110, fs) : [], top = rows.length ? 10 + 28 * rows.length : 0, V = list.flatMap(q => q.P.map(p => p[1])).filter(v => v !== null && Number.isFinite(v)), [x0, x1] = range(o.lo, o.hi, .02), low = o.scale && Math.min(...o.scale), [y0, y1] = o.scale ? range(low, Math.max(...o.scale), .06).map(v => low >= 0 ? Math.max(0, v) : v) : [Math.min(0, ...V) * 1.08, Math.max(0, ...V) * 1.12 || 1];
  const m = { l: 0, r: 18, t: top + (paper ? 18 : 28), b: paper ? 62 : 48 }, X = ticks(x0, x1, Math.max(3, Math.round(W / 95))), Y = ticks(y0, y1, Math.max(3, Math.round((H - m.t - m.b) / 70)));
  m.l = Math.max(paper ? 92 : 52, (paper ? 40 : 14) + Math.max(...Y.map(v => o.num(v).length)) * fs * .58);
  const s = { x0, x1, y0, y1, sx: v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r), sy: v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b) }, z = r1(s.sy(Math.max(y0, Math.min(y1, 0)))), right = W - m.r, yC = H - m.b;
  const T = (x, y, t, a = 'middle', more = '') => `<text ${F} font-size="${fs}" fill="${soft}" text-anchor="${a}" x="${r1(x)}" y="${r1(y)}" ${more}>${esc(t)}</text>`, kept = [];
  const tags = list.length > 4 || o.scale ? '' : [...list].sort((a, b) => b.dot[1] - a.dot[1]).map(q => { // the name beside the highest point, where it touches no other name, no curve and not the axis
    const x = s.sx(q.dot[0]), y = s.sy(q.dot[1]), w = q.name.length * fs * .6, free = b => b.l > m.l && b.l + w < W && b.t + fs < yC && !kept.some(k => b.l < k.l + k.w + 4 && k.l < b.l + w + 4 && Math.abs(b.t - k.t) < fs + 3) && list.every(k => { const v = k.P.filter(p => p[1] !== null && s.sx(p[0]) > b.l - 3 && s.sx(p[0]) < b.l + w + 3).map(p => s.sy(p[1])); return v.every(u => u > b.t + fs + 1) || v.every(u => u < b.t - 2); });
    const at = [{ l: x - w / 2, t: y - fs - 9 }, { l: x - w - 12, t: y - fs - 6 }, { l: x + 12, t: y - fs - 6 }, { l: x - w / 2, t: y + 10 }].find(free); if (!at) return ''; kept.push({ ...at, w });
    return `<text ${F} font-size="${fs}" font-weight="600" fill="${ink}" stroke="#fff" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round" x="${r1(at.l)}" y="${r1(at.t + fs * .86)}">${esc(q.name)}</text>`;
  }).join('');
  const spots = q => (q.pts ?? []).map(p => `<circle cx="${r1(s.sx(p[0]))}" cy="${r1(s.sy(p[1]))}" r="${q.pts.length > 150 ? 2.5 : 4}" ${q.dash ? `fill="#fff" stroke="${q.color}" stroke-width="1.6"` : `fill="${q.color}" fill-opacity=".6" stroke="#fff"`}/>`).join(''); // from the sixth treatment on, hollow
  const area = q => { const P = q.P.filter(p => p[1] !== null); return P.length > 1 ? `<path d="M${r1(s.sx(P[0][0]))} ${z}${P.map(p => `L${r1(s.sx(p[0]))} ${r1(s.sy(p[1]))}`).join('')}V${z}Z" fill="${q.color}" fill-opacity="${list.length > 4 ? .07 : .13}"/>` : ''; };
  const leg = rows.map((L, i) => { let at = m.l; const y = 20 + 28 * i; return L.map(c => { const x = at; at += wide(c, fs); return `${c.bare ? `<circle cx="${r1(x + 16)}" cy="${y}" r="4.5" fill="${c.color}"/>` : `<path d="M${r1(x)} ${y}h32" stroke="${c.color}" stroke-width="2.6" stroke-dasharray="${c.dash}"/>`}${T(x + 40, y + 5.5, c.name, 'start')}`; }).join(''); }).join('');
  return { s, m, svg: `<svg xmlns="http://www.w3.org/2000/svg" ${paper ? `width="${W}" height="${H}" ` : ''}viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}">${paper ? `<rect width="${W}" height="${H}" fill="#fff"/>` : ''}${leg}
${Y.map(v => `${paper ? `<path d="M${r1(m.l)} ${r1(s.sy(v))}h-6" stroke="#000" stroke-width="1.2"/>` : `<path d="M${r1(m.l)} ${r1(s.sy(v))}H${right}" stroke="#e3e7eb"/>`}${T(m.l - 10, s.sy(v) + fs * .35, o.num(v), 'end')}`).join('')}${X.map(v => `<path d="M${r1(s.sx(v))} ${yC}v5" stroke="${ink}"/>${T(s.sx(v), yC + fs + 8, o.num(v))}`).join('')}
${o.scale ? `<clipPath id="clip-over"><rect x="${r1(m.l)}" y="${m.t}" width="${r1(right - m.l)}" height="${yC - m.t}"/></clipPath>${list.map(spots).join('')}<g clip-path="url(#clip-over)">` : list.map(area).join('')}${list.map(q => `<path d="${line(q.P, s)}" fill="none" stroke="${q.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${q.dash}"/>`).join('')}${o.scale ? '</g>' : ''}
<path d="M${r1(m.l)} ${z}H${right}M${r1(m.l)} ${yC}H${right}${paper ? `M${r1(m.l)} ${m.t}V${yC}` : ''}" stroke="${ink}" fill="none"/>${list.filter(q => q.dot).map(q => `<circle cx="${r1(s.sx(q.dot[0]))}" cy="${r1(s.sy(q.dot[1]))}" r="4.5" fill="${q.color}" stroke="#fff" stroke-width="2"/>`).join('')}${tags}
${paper ? T(22, (m.t + yC) / 2, o.yName, 'middle', `transform="rotate(-90 22 ${r1((m.t + yC) / 2)})"`) + T((m.l + right) / 2, H - 12, o.xName) + (o.note ? T(right, 25.5, o.note, 'end') : '') : `<text class="c-name" x="0" y="14">${esc(o.yName)}</text><text class="c-name" text-anchor="end" x="${right}" y="${H - 5}">${esc(o.xName)}</text>`}<g class="cross"></g>${paper ? '' : `<rect class="c-hit" x="${r1(m.l)}" y="${m.t}" width="${r1(right - m.l)}" height="${yC - m.t}"/>`}</svg>` };
}
