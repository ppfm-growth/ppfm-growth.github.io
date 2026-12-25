export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const r1 = v => Math.round(v * 10) / 10;
// The colours of the author's charts: red curve, green force, one colour for each point; a shape for each growth phase.
export const RED = '#c00000', GREEN = '#00813a', BLUE = '#0064ad';
export const POINT = { F0: '#ed7d31', F1: '#0070c0', Fi: '#7030a0', F2: '#ffc000', F3: '#00b050', F4: '#7f7f7f' };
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
const dots = (points, s, r = 5) => points.map(p => `<circle class="c-dot" cx="${r1(s.sx(p[0]))}" cy="${r1(s.sy(p[1]))}" r="${r}"/>`).join('');

// Fit view. o: points, main, others [{id, f}], cmp [{f, color, dash}], xName, yName, num, W, H, label
export function mainChart(o) {
  const { W, H } = o, m = { l: 66, r: 16, t: 30, b: 52 }, s = scales(o.points, [o.main, ...o.cmp.map(c => c.f)], W, H, m);
  return { s, m, svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}"><defs><clipPath id="area"><rect x="${m.l}" y="${m.t - 8}" width="${W - m.l - m.r}" height="${H - m.t - m.b + 8}"/></clipPath></defs>${axes(s, W, H, m, o)}
    <text class="c-name" x="${m.l}" y="14">${esc(o.yName)}</text><text class="c-name" text-anchor="end" x="${W - m.r}" y="${H - 6}">${esc(o.xName)}</text>
    <g clip-path="url(#area)" fill="none" stroke-linecap="round">${o.others.map(c => `<path class="c-faint" data-id="${c.id}" d="${path(c.f, s)}"/>`).join('')}${o.cmp.map(c => `<path d="${path(c.f, s)}" stroke="${c.color}" stroke-width="2.25" stroke-dasharray="${c.dash}"/>`).join('')}<path class="c-pen" d="${path(o.main, s)}"/></g>
    ${dots(o.points, s, o.points.length > 150 ? 3 : 4.5)}<g class="cross"></g><rect class="c-hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></svg>` };
}
// Forces view: the curve with the points, the strip of growth phases and, on the same x axis, the growth force.
// Also o: r (engine/forces.js), short {kind: name}, force (name of the lower axis). Presentation attributes only, so that
// the same drawing serves the page (paper = false) and the downloaded figure (paper = true).
export function forceChart(o, paper = false) {
  const { W, H, r } = o, F = `font-family="${paper ? 'Arial, Helvetica, sans-serif' : 'Libre Franklin, Segoe UI, sans-serif'}"`, fs = paper ? 16 : 13, ink = paper ? '#000' : '#15202b', soft = paper ? '#000' : '#465564', rule = paper ? 'none' : '#dfe3e7';
  const m = { l: paper ? 92 : 70, r: 18, t: paper ? (o.cmp.length ? 56 : 26) : 30, b: 0 }, strip = r.stretches ? 24 : 0, gap = 16, over = paper ? gap : 34, foot = paper ? 58 : 48, free = H - m.t - strip - gap - over - foot, h1 = Math.round(free * .66), yA = m.t + h1, yB = yA + (strip && gap + strip) + over, yC = H - foot;
  const s = scales(o.points, [o.main, ...o.cmp.map(c => c.f)], W, yA, m, r.lo, r.hi), G = r.G.filter((q, i) => (i % 8 === 0 || i < 8) && q.g !== null), g = [...G, ...(r.points ?? [])].map(q => q.g ?? 0), [g0, g1] = range(Math.min(0, ...g), Math.max(0, ...g), .12), sg = v => yC - (v - g0) / (g1 - g0) * (yC - yB);
  const P = r.points ?? [], T = (x, y, t, a = 'middle', more = '') => `<text ${F} font-size="${fs}" fill="${soft}" text-anchor="${a}" x="${r1(x)}" y="${r1(y)}" ${more}>${esc(t)}</text>`;
  const X = ticks(s.x0, s.x1, Math.max(3, Math.round((W - m.l) / 95))), Y = ticks(s.y0, s.y1, Math.max(3, Math.round(h1 / 62))), Z = ticks(g0, g1, 3), right = W - m.r;
  const grid = (V, f) => V.map(v => `<path d="M${m.l} ${r1(f(v))}H${right}" stroke="${rule}"/>${paper ? `<path d="M${m.l} ${r1(f(v))}h-6" stroke="#000" stroke-width="1.2"/>` : ''}${T(m.l - 10, f(v) + fs * .35, o.num(v), 'end')}`).join('');
  // labels: on the outer side of the curve (left of it while it rises), in the first place that no other label takes
  const kept = [], tags = P.map(q => {
    const x = s.sx(q.x), y = s.sy(q.y), w = fs * (q.id.length * .3 + .7), end = x > right - 26, at = (dx, dy) => ({ lx: x + dx, ly: Math.max(y + dy, 12), l: x + dx - (dx < 0 ? w : 0) });
    const spots = end ? [at(-6, -10), at(-6, 19), at(-6, 19 + fs)] : [at(-10, -10), at(10, 19), at(10, 19 + fs), at(-10, -10 - fs)], p = spots.find(a => !kept.some(b => Math.abs(a.l - b.l) < w + 2 && Math.abs(a.ly - b.ly) < fs)) ?? spots[0]; kept.push(p);
    return `<text ${F} font-size="${fs}" font-weight="700" fill="${ink}" stroke="#fff" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round" text-anchor="${p.lx > x ? 'start' : 'end'}" x="${r1(p.lx)}" y="${r1(p.ly)}">${q.id}</text>`;
  }).join('');
  const bands = (r.stretches ?? []).map(q => { const a = s.sx(q.a.x), b = s.sx(q.b.x), n = o.short[q.kind], fits = n.length * fs * .56 + 8 < b - a; return `<rect x="${r1(a)}" y="${yA + gap}" width="${r1(b - a)}" height="${strip}" fill="${BAND[q.kind]}" stroke="#fff" stroke-width="1.5"/>${fits ? `<text ${F} font-size="${fs - 1}" fill="#15202b" text-anchor="middle" x="${r1((a + b) / 2)}" y="${yA + gap + strip / 2 + fs * .33}">${esc(n)}</text>` : ''}`; }).join('');
  const line = (d, c, w, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>`, id = paper ? 'p' : 'fc';
  let at = m.l; const leg = paper && o.cmp.length ? [{ name: o.name, color: RED, dash: '' }, ...o.cmp].map(c => { const x = at; at += 66 + c.name.length * fs * .56; return line(`M${r1(x)} 24h32`, c.color, 2.4, c.dash) + T(x + 40, 29.5, c.name, 'start'); }).join('') : ''; // above the plot, where no curve passes
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" ${paper ? `width="${W}" height="${H}" ` : ''}viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}"><defs><clipPath id="${id}"><rect x="${m.l}" y="${m.t - 6}" width="${right - m.l}" height="${h1 + 6}"/></clipPath></defs>${paper ? `<rect width="${W}" height="${H}" fill="#fff"/>` : ''}
${grid(Y, s.sy)}${grid(Z, sg)}<path d="M${m.l} ${r1(sg(0))}H${right}" stroke="${ink}"/><path d="M${m.l} ${yA}H${right}M${m.l} ${yC}H${right}${paper ? `M${m.l} ${m.t}V${yA}M${m.l} ${yB}V${yC}` : ''}" stroke="${ink}" stroke-width="${paper ? 1.3 : 1}" fill="none"/>${X.map(v => `<path d="M${r1(s.sx(v))} ${yC}v5" stroke="${ink}"/>${T(s.sx(v), yC + fs + 8, o.num(v))}`).join('')}
${P.map(q => `<path d="M${r1(s.sx(q.x))} ${r1(s.sy(q.y))}V${r1(sg(q.g ?? 0))}" stroke="${paper ? '#777' : '#9aa5b1'}" stroke-width="1" stroke-dasharray="3 4"/>`).join('')}${bands}
<g clip-path="url(#${id})">${o.points.map(p => `<circle cx="${r1(s.sx(p[0]))}" cy="${r1(s.sy(p[1]))}" r="${o.points.length > 150 ? 2.5 : 3.6}" fill="#fff" stroke="${ink}" stroke-width="1.3"/>`).join('')}${o.cmp.map(c => line(path(c.f, s), c.color, 2.25, c.dash)).join('')}<g class="reveal">${line(path(o.main, s), RED, 3)}</g></g>
<g class="reveal">${line(G.map((q, i) => (i ? 'L' : 'M') + r1(s.sx(q.x)) + ' ' + r1(sg(q.g))).join(''), GREEN, 2.5)}</g>${P.map(q => mark(q.id, q.k, s.sx(q.x), sg(q.g ?? 0), 4.2)).join('')}${P.map(q => mark(q.id, q.k, s.sx(q.x), s.sy(q.y))).join('')}${tags}
${paper ? T(24, (m.t + yA) / 2, o.yName, 'middle', `transform="rotate(-90 24 ${r1((m.t + yA) / 2)})"`) + T(24, (yB + yC) / 2, o.force, 'middle', `transform="rotate(-90 24 ${r1((yB + yC) / 2)})"`) + T((m.l + right) / 2, H - 10, o.xName) : `<text class="c-name" x="${m.l}" y="14" style="fill:${RED}">${esc(o.yName)}</text><text class="c-name" text-anchor="end" x="${right}" y="${H - 4}">${esc(o.xName)}</text><text class="c-name" x="${m.l}" y="${yB - 9}" stroke="#fff" stroke-width="5" paint-order="stroke" style="fill:${GREEN}">${esc(o.force)}</text>`}${leg}<g class="cross"></g>${paper ? '' : `<rect class="c-hit" x="${m.l}" y="${m.t}" width="${right - m.l}" height="${yC - m.t}"/>`}</svg>`;
  return { s, m: { ...m, b: foot }, sg, yB, yC, svg };
}
export function residChart(o) {
  const { W, H } = o, m = { l: 66, r: 16, t: 14, b: 30 }, s = scales(o.points, [], W, H, m), M = Math.max(...o.points.map(p => Math.abs(p[1]))) * 1.12 || 1;
  s.y0 = -M; s.y1 = M; s.sy = v => H - m.b - (v + M) / (2 * M) * (H - m.t - m.b); const z = r1(s.sy(0));
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}">${axes(s, W, H, m, { ...o, ny: 5 })}<line class="c-axis" x1="${m.l}" x2="${W - m.r}" y1="${z}" y2="${z}"/>${o.points.map(p => `<line class="c-cross" x1="${r1(s.sx(p[0]))}" x2="${r1(s.sx(p[0]))}" y1="${z}" y2="${r1(s.sy(p[1]))}"/>`).join('')}${dots(o.points, s, 4)}</svg>`;
}
// Chart of the fit for a paper: thin uniform lines, Arial, no grid.
export function paperChart(o) {
  const W = 800, H = 560, m = { l: 88, r: 24, t: 24, b: 70 }, s = scales(o.points, [o.main, ...o.cmp.map(c => c.f)], W, H, m), F = 'font-family="Arial, Helvetica, sans-serif"';
  const tx = ticks(s.x0, s.x1, 7), ty = ticks(s.y0, s.y1, 6), L = [{ n: o.name, c: RED, d: '' }, ...o.cmp.map(c => ({ n: c.name, c: c.color, d: c.dash }))];
  const line = (f, c, d) => `<path d="${path(f, s)}" fill="none" stroke="${c}" stroke-width="2.4" stroke-dasharray="${d}" clip-path="url(#p)"/>`, y0 = H - m.b;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><clipPath id="p"><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></clipPath></defs><rect width="${W}" height="${H}" fill="#fff"/>
<g stroke="#000" stroke-width="1.3"><path d="M${m.l} ${m.t}V${y0}H${W - m.r}" fill="none"/>${ty.map(v => `<path d="M${m.l} ${r1(s.sy(v))}h-6"/>`).join('')}${tx.map(v => `<path d="M${r1(s.sx(v))} ${y0}v6"/>`).join('')}</g>
<g ${F} font-size="17" fill="#000">${ty.map(v => `<text text-anchor="end" x="${m.l - 11}" y="${r1(s.sy(v)) + 6}">${esc(o.num(v))}</text>`).join('')}${tx.map(v => `<text text-anchor="middle" x="${r1(s.sx(v))}" y="${y0 + 25}">${esc(o.num(v))}</text>`).join('')}
<text text-anchor="middle" font-size="19" x="${(m.l + W - m.r) / 2}" y="${H - 14}">${esc(o.xName)}</text><text text-anchor="middle" font-size="19" transform="translate(24 ${(m.t + y0) / 2}) rotate(-90)">${esc(o.yName)}</text>${L.length > 1 ? L.map((l, i) => `<path d="M${m.l + 18} ${m.t + 14 + i * 25}h34" stroke="${l.c}" stroke-width="2.4" stroke-dasharray="${l.d}"/><text x="${m.l + 62}" y="${m.t + 20 + i * 25}">${esc(l.n)}</text>`).join('') : ''}</g>
${o.cmp.map(c => line(c.f, c.color, c.dash)).join('')}${line(o.main, RED, '')}${o.points.map(p => `<circle cx="${r1(s.sx(p[0]))}" cy="${r1(s.sy(p[1]))}" r="4.5" fill="#000" stroke="#fff"/>`).join('')}</svg>`;
}

// One quantity along x. o: id, main [[x, y]], cmp [{P, color, dash}], refs [{x, label}], lo, hi, num, label, W, H, color,
// scale (the values that set the y axis, when the most extreme ones are to be left out), fill (shade the area under the curve up to this x), dot [x, y]
const line = (P, s) => { let d = '', on = false; const far = 3 * (s.y1 - s.y0); for (const [x, y] of P) { const ok = y !== null && Number.isFinite(y) && Math.abs(y - (s.y0 + s.y1) / 2) < far; if (ok) d += (on ? 'L' : 'M') + r1(s.sx(x)) + ' ' + r1(s.sy(y)); on = ok; } return d; };
export function lineChart(o) {
  const { W, H } = o, m = { l: 70, r: 18, t: o.refs.length ? 22 : 10, b: 28 }, ys = o.main.map(p => p[1]).filter(v => v !== null && Number.isFinite(v)).sort((a, b) => a - b), V = o.scale ?? [ys[0], ys.at(-1)], more = o.scale ? [] : o.cmp.flatMap(c => c.P.map(p => p[1])).filter(v => v !== null && Number.isFinite(v)), room = (ys.at(-1) - ys[0]) * .5;
  const seen = [...V, ...more.filter(v => v > ys[0] - room && v < ys.at(-1) + room)], [x0, x1] = range(o.lo, o.hi, .03), [y0, y1] = range(Math.min(0, ...seen), Math.max(0, ...seen), .07);
  const s = { x0, x1, y0, y1, sx: v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r), sy: v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b) }, z = r1(s.sy(0));
  const area = o.fill === undefined ? '' : (() => { const P = o.main.filter(p => p[1] !== null && p[0] <= o.fill + 1e-9 * (o.hi - o.lo)); return P.length > 1 ? `<path class="c-area" d="M${r1(s.sx(P[0][0]))} ${z}${P.map(p => `L${r1(s.sx(p[0]))} ${r1(s.sy(p[1]))}`).join('')}V${z}Z"/><line class="c-cut" x1="${r1(s.sx(P.at(-1)[0]))}" x2="${r1(s.sx(P.at(-1)[0]))}" y1="${m.t}" y2="${H - m.b}"/>` : ''; })();
  return { s, m, svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}"><defs><clipPath id="clip-${o.id}"><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></clipPath></defs>${axes(s, W, H, m, { ...o, ny: 4 })}<line class="c-axis" x1="${m.l}" x2="${W - m.r}" y1="${z}" y2="${z}"/>${o.refs.map(q => { const x = r1(s.sx(q.x)); return `<line class="c-ref" x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}"/><text class="c-text" text-anchor="middle" x="${x}" y="${m.t - 7}">${esc(q.label)}</text>`; }).join('')}
    <g clip-path="url(#clip-${o.id})" fill="none" stroke-linecap="round" stroke-linejoin="round">${area}${o.cmp.map(c => `<path d="${line(c.P, s)}" stroke="${c.color}" stroke-width="2.25" stroke-dasharray="${c.dash}"/>`).join('')}<path d="${line(o.main, s)}" stroke="${o.color}" stroke-width="2.75"/></g>${o.dot ? `<circle cx="${r1(s.sx(o.dot[0]))}" cy="${r1(s.sy(o.dot[1]))}" r="5" fill="#fff" stroke="${o.color}" stroke-width="2.5"/>` : ''}<g class="cross"></g><rect class="c-hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></svg>` };
}
