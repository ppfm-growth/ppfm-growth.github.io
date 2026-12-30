// The "Forces" view: texts, tables, small charts and the table for Excel of the force analysis.
import { lineChart, mark, esc, BLUE, GREEN } from './chart.js';
import { FORCEREF } from './text.js';
import { quantity, actionTo, QUANTITIES } from '../engine/forces.js';

// c: { r (engine/forces.js), T (texts), name, X, Y (axis names), cmp [{r, name, color, dash}], q, mass, cut, fmt, pct, num, lo, hi, ref }
const part = (h, body) => `<div class="part"><h3>${h}</h3>${body}</div>`;
export const table = (head, rows, cls = '') => { // explicit roles: on a phone the rows become grids and would lose them
  const tr = (c, k = '') => `<tr role="row" class="${k}" style="--n:${head.length - 1}">${c}</tr>`;
  return `<div class="scroll"><table class="t gt ${cls}" role="table"><thead role="rowgroup">${tr(head.map((h, i) => `<th role="columnheader" scope="col"${i ? '' : ' class="l"'}>${h}</th>`).join(''))}</thead><tbody role="rowgroup">${rows.map(r => r.length === 1 ? tr(`<th role="rowheader" scope="rowgroup" class="l" colspan="${head.length}">${r[0]}</th>`, 'group') : tr(r.map((v, i) => i ? `<td role="cell">${v}</td>` : `<th role="rowheader" scope="row" class="l">${v}</th>`).join(''))).join('')}</tbody></table></div>`;
};
const figure = (id, name, note = '') => `<figure class="gc" data-k="${id}"><div class="ct"><h4>${name}</h4><p></p></div>${note ? `<p class="small">${note}</p>` : ''}<div class="gplot"></div></figure>`;
export const glyph = (id, k) => `<svg class="glyph" viewBox="0 0 16 16" aria-hidden="true">${mark(id, k, 8, 8, 5.4)}</svg>`;
const stats = L => `<dl class="stats">${L.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
export const bare = id => id.replace(/′/g, '');
const star = q => q.edge ? ' *' : '', pr = k => '′'.repeat(k);
const DIM = { force: 'ML/T²', momentum: 'ML/T', energy: 'ML²/T²', power: 'ML²/T³', work: 'ML²/T²', impulse: 'ML/T', dec: '1/L' };
const DIMNEW = { force: 'ML/T³', momentum: 'ML/T²', energy: 'ML²/T³', power: 'ML²/T⁴', work: 'ML²/T³', impulse: 'ML/T²' }; // the new mass is a rate, M/T
export const NAMES = [...QUANTITIES, 'dec'];
const dims = s => s.replace(/([MLT])/g, '<i>$1</i>');
const title = c => c.q === 'dec' ? c.T.q.dec : c.T.named[c.q]?.[c.mass] ?? `${c.T.q[c.q]}, ${c.T.massname.toLowerCase()} ${c.T.mass[c.mass].toLowerCase()}`;

export const lead = c => { // the sentence above the chart
  const { r, T, fmt, pct } = c, X = esc(c.X); if (!r) return T.bad; if (!r.sets) return T.none;
  const s = r.sets, l = r.stretches.filter(q => q.kind === 'linear'), all = r.G.at(-1).y - r.G[0].y;
  return s.length === 1 && !r.multi ? `${T.one(fmt(s[0].Fi.x), fmt(s[0].Fi.y), fmt(s[0].Fi.v), X, esc(c.Y))} ${T.linear(fmt(l[0].a.x), fmt(l[0].b.x), pct(l[0].dy / all), X)}` : (falls(r) ? T.falls(s.map(q => [q.rise < 0, fmt(q.Fi.x)]), X) : T.many(s.length, s.map(q => fmt(q.Fi.x)), X)) + (r.partial ? ' ' + T.partial : '');
};
function points(c) {
  const { r, T, fmt, pct } = c, rows = []; let k = -1;
  for (const q of r.points) { if (r.multi && q.k !== k) { k = q.k; rows.push([T.nth[k]]); } rows.push([`${glyph(q.id, q.k)}<b>${q.id}</b> ${T[bare(q.id)]}${star(q)}`, fmt(q.x), fmt(q.y), bare(q.id) === 'Fi' && !r.multi ? '0' : fmt(q.g)]); }
  return part(T.h.points, `<p class="small">${T.pointsd(esc(c.X), fmt(r.h))}</p>${table([T.point, esc(c.X), esc(c.Y), T.force], rows)}${r.points.some(q => q.edge) ? `<p class="small">${T.edge}</p>` : ''}<p class="small">${r.sets.at(-1).rise < 0 && !r.asymptote ? T.fade(fmt(r.F4.y)) : r.sets.at(-1).rise < 0 ? T.settle(fmt(r.asymptote), fmt(r.F4.y)) : T.asym(fmt(r.asymptote), fmt(r.F4.y), pct(r.F4.y / r.asymptote))}</p>`);
}
const falls = r => r.sets.some(s => s.rise < 0); // shares of the increase mean nothing when part of the curve falls
const stageName = (c, q) => (c.r.sets[q.k].rise < 0 && c.T.fall[q.kind] || c.T.kind[q.kind]) + (c.r.multi ? `, ${c.T.nth[q.k]}` : '');
function stages(c) {
  const { r, T, fmt, pct } = c, all = r.G.at(-1).y - r.G[0].y;
  return part(T.h.stages, table([T.stage, T.span(esc(c.X)), T.dx, ...(falls(r) ? [T.change(esc(c.Y))] : [T.gain(esc(c.Y)), T.part])], r.stretches.map(q => [`<i class="sw ${q.kind}"></i>${stageName(c, q)}`, `${fmt(q.a.x)} ${T.to} ${fmt(q.b.x)}`, fmt(q.dx), fmt(q.dy), ...(falls(r) ? [] : [pct(q.dy / all)])])));
}
function gains(c) {
  const { r, T, fmt, pct } = c, g = r.gain, name = q => q.id === 'start' ? T.start : q.id === 'a' ? T.asymptote : `${glyph(q.id, 0)}<b>${q.id}</b> ${T[q.id]}`;
  return part(T.h.gain, `<p class="small">${T.gaind}</p>` + table([T.point, esc(c.Y), T.v, T.since, T.part], g.map((q, i) => [name(q), fmt(q.y), q.id === 'a' ? '' : fmt(q.v), i ? fmt(q.gain) : '', i ? pct(q.part) : ''])) + `<p class="small">${T.half(pct(g[1].part + g[2].part), pct(g[3].part + g[4].part))}</p>`);
}
export function actionPart(c) { // redrawn when the cut moves
  const { r, T, fmt, pct } = c, A = actionTo(r, c.cut), X = esc(c.X);
  const ok = Number.isFinite(r.action);
  return (ok ? '' : `<p class="small">${T.noaction}</p>`) + stats([...(ok ? [[T.action, `<b>${fmt(A.action)}</b>`], [T.actionp, pct(A.action / r.action)]] : []), [T.asum, fmt(A.sum)], [T.upto(esc(c.Y)), fmt(A.y)], [T.kemax, `${fmt(r.ke.ke)}<span>${T.at(fmt(r.ke.x), fmt(r.ke.y), X, esc(c.Y))}</span>`], ...(ok && r.up && r.down ? [[T.plus, fmt(r.up)], [T.minus, fmt(r.down)]] : [])]);
}
export function mechPart(c) {
  const { r, T, fmt } = c, P = c.q === 'dec' ? null : quantity(r, c.q, c.mass).filter(p => p[1] !== null), hi = P?.reduce((a, b) => b[1] > a[1] ? b : a), lo = P?.reduce((a, b) => b[1] < a[1] ? b : a), at = p => `${fmt(p[1])}<span>${esc(c.X)} = ${fmt(p[0])}</span>`;
  const seg = (key, list, now, names, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(k => `<button type="button" data-${key}="${k}" aria-pressed="${k === now}">${names[k]}</button>`).join('')}</div>`;
  return `<div class="picks">${seg('q', NAMES, c.q, T.q, T.qname)}${c.q === 'dec' ? '' : `<div class="mass"><span>${T.massname}</span>${seg('mass', ['m', 'n', 'e'], c.mass, T.mass, T.massname)}</div>`}</div>${figure('mech', title(c), T.def[c.q])}${stats([...(P ? [[T.qmax, at(hi)], [T.qmin, at(lo)]] : []), [T.unit, `<span class="dim">${dims(c.mass === 'n' && DIMNEW[c.q] || DIM[c.q])}</span>`]])}`;
}
const chain = T => { const D = ['L', 'L/T', 'L/T²', 'ML/T²', 'ML²/T²', 'ML²/T'], by = ['÷ T', '÷ T', '× M', '× L', '× T']; return `<div class="chain"><h4>${T.chain}</h4><ol>${T.links.map((n, i) => `<li>${i ? `<span class="by">${dims(by[i - 1])}</span>` : ''}<span class="link-n"><b>${n}</b><span class="dim">${dims(D[i])}</span></span></li>`).join('')}</ol><p class="small">${T.chaind}</p></div>`; };

export function forcesPart(c) {
  const { r, T, fmt, pct } = c, refs = `<div class="refs"><h3>${c.ref}</h3>${[...c.refs, ...FORCEREF].map(q => `<p>${esc(q)}</p>`).join('')}</div>`; if (!r) return refs;
  const X = esc(c.X), Y = esc(c.Y), rows = r.sets?.flatMap((s, k) => [...(r.multi ? [[T.nth[k]]] : []), ...['P1', 'Pi', 'P2'].map(id => { const q = id === 'Pi' ? s.Fi : s[id]; return [`<b>${id}${pr(k)}</b> ${T[id]}`, fmt(q.x), fmt(q.y), fmt(q.v), id === 'Pi' && !r.multi ? '0' : fmt(q.a)]; })]);
  return (r.sets ? points(c) + stages(c) + (r.multi ? '' : gains(c)) : '')
    + part(T.h.va, (c.cmp.length ? '<ul class="legend"></ul>' : '') + figure('v', T.v) + figure('a', T.a) + (rows ? table([T.point, X, Y, T.v, T.a], rows) : '') + stats([[T.vmax, fmt(r.multi || !r.sets ? r.fast.v : r.sets[0].Fi.v)], [T.vmean, fmt(r.mean)], ...(r.share ? [[T.share, pct(r.share)]] : [])]))
    + part(T.h.action, `<p class="small">${T.actiond(X)}</p>${figure('ke', T.ke)}<label class="cut" for="cut"><span>${T.cut(X)} <output id="cut-x">${fmt(c.cut)}</output></span><input type="range" id="cut" min="0" max="3000" step="10" value="${Math.round((c.cut - r.G[0].x) / r.h)}" aria-valuetext="${X} = ${fmt(c.cut).replace(/<[^>]+>/g, '')}"></label><div id="action">${actionPart(c)}</div>`)
    + part(T.h.mech, `<p class="small">${T.mechd(X)}</p><div id="mech">${mechPart(c)}</div>${chain(T)}`) + refs;
}
const PLAIN = { v: 'v', a: 'a', ke: 'ke' };
const all = (c, r, id) => id === 'mech' && c.q !== 'dec' ? quantity(r, c.q, c.mass) : r.G.map(q => [q.x, q[id === 'mech' ? 'dec' : PLAIN[id]]]);
const moving = r => { const top = Math.max(...r.G.map(q => Math.abs(q.v))); return r.G.filter(q => q.dec !== null && Math.abs(q.v) > .02 * top).map(q => q.dec); }; // −a/v² has no limit where growth stops
const thin = P => P.filter((_, i) => i % 10 === 0 || i === 1);
export function drawForces(root, c, only) {
  if (!c.r) return; const r = c.r, list = [];
  for (const e of root.querySelectorAll('.gc')) {
    const id = e.dataset.k, box = e.querySelector('.gplot'); if (only && id !== only) { if (box.chart) list.push(box.chart); continue; }
    const P = all(c, r, id), refs = id === 'ke' || !r.sets ? [] : r.sets.flatMap((s, k) => (id === 'mech' ? [['F1', s.F1], ['Fi', s.Fi], ['F2', s.F2]] : [['P1', s.P1], ['Pi', s.Fi], ['P2', s.P2]]).map(([n, q]) => ({ x: q.x, label: n + pr(k) }))), W = Math.max(320, Math.min(1000, box.clientWidth || 700)), kept = [];
    for (const q of refs) { const px = (q.x - c.lo) / (c.hi - c.lo) * W; kept.push({ x: q.x, label: kept.some(z => z.label && Math.abs(z.px - px) < 24) ? '' : q.label, px }); } // no label on top of another
    const o = lineChart({ id, main: thin(P), cmp: id === 'ke' ? [] : c.cmp.filter(q => q.r).map(q => ({ ...q, P: thin(all(c, q.r, id)) })), lo: c.lo, hi: c.hi, scale: id === 'mech' && c.q === 'dec' ? moving(r) : undefined, refs: kept, fill: id === 'ke' ? c.cut : undefined, dot: id === 'ke' ? [r.ke.x, r.ke.ke] : null, color: id === 'mech' && c.mass === 'n' && c.q !== 'dec' ? GREEN : BLUE, num: c.num, label: c.T.chart(id === 'mech' ? title(c) : c.T[id], c.name), W, H: 190 });
    box.innerHTML = o.svg; box.chart = { ...o, P, svg: box.firstChild, out: e.querySelector('.ct p') }; list.push(box.chart);
  }
  const off = () => list.forEach(q => { q.svg.querySelector('.cross').innerHTML = ''; q.out.innerHTML = ''; }), G = r.G;
  for (const q of list) { // one reading for all the charts at the same x
    q.svg.onpointerleave = off;
    q.svg.onpointermove = e => {
      const b = q.svg.getBoundingClientRect(), { s, m } = q, [, , W, H] = q.svg.getAttribute('viewBox').split(' ').map(Number), x = s.x0 + ((e.clientX - b.left) * W / b.width - m.l) / (W - m.l - m.r) * (s.x1 - s.x0), i = Math.max(0, Math.min(G.length - 1, Math.round((x - G[0].x) / r.h)));
      list.forEach(z => { const v = z.P[i][1], X = z.s.sx(z.P[i][0]), y = v === null ? NaN : z.s.sy(v); z.out.innerHTML = `${esc(c.X)} = ${c.fmt(z.P[i][0])}: <b>${c.fmt(v)}</b>`; z.svg.querySelector('.cross').innerHTML = `<line class="c-cross" x1="${X}" x2="${X}" y1="${m.t}" y2="${H - z.m.b}"/>${y >= z.m.t && y <= H - z.m.b ? `<circle cx="${X}" cy="${y}" r="4.5" fill="#fff" stroke="${BLUE}" stroke-width="2.5"/>` : ''}`; });
    };
  }
}
export function forceRows(c) { // for the CSV: everything on the page, then the full columns of the workbook
  const { r, T, X, Y } = c, out = [[c.name], []], mk = q => q.edge ? '*' : null;
  if (r.sets) {
    out.push([T.h.points, '', X, Y, T.force], ...r.points.map(q => [q.id, T[bare(q.id)], q.x, q.y, q.g, mk(q)]), [T.asymptote, '', '', r.asymptote], []);
    const sum = r.G.at(-1).y - r.G[0].y; out.push([T.h.stages, T.from, T.till, T.dx, ...(falls(r) ? [T.change(Y)] : [T.gain(Y), T.part])], ...r.stretches.map(q => [stageName(c, q), q.a.x, q.b.x, q.dx, q.dy, ...(falls(r) ? [] : [q.dy / sum * 100])]), []);
    if (!r.multi) out.push([T.h.gain, Y, T.v, T.since, T.part], ...r.gain.map((q, i) => [q.id === 'start' ? T.start : q.id === 'a' ? T.asymptote : q.id, q.y, q.v, i ? q.gain : null, i ? q.part * 100 : null]), []);
    out.push([T.h.va, '', X, Y, T.v, T.a], ...r.sets.flatMap((s, k) => [['P1' + pr(k), T.P1, s.P1], ['Pi' + pr(k), T.Pi, s.Fi], ['P2' + pr(k), T.P2, s.P2]].map(([a, b, q]) => [a, b, q.x, q.y, q.v, q.a])), []);
  }
  const A = actionTo(r, c.cut), num = v => Number.isFinite(v) ? v : null;
  out.push([T.vmax, r.multi || !r.sets ? r.fast.v : r.sets[0].Fi.v], [T.vmean, r.mean], ...(r.share ? [[T.share, r.share]] : []), [T.kemax, r.ke.ke, X, r.ke.x, Y, r.ke.y], [`${T.cut(X)} ${c.plain(c.cut)}`, num(A.action)], [T.action, num(r.action)], [T.asum, r.sum], ...(r.up && r.down ? [[T.plus, r.up], [T.minus, r.down]] : []), []);
  const cols = QUANTITIES.flatMap(q => ['m', 'n', 'e'].map(m => [T.named[q]?.[m] ?? `${T.q[q]} (${T.massname.toLowerCase()}: ${T.mass[m].toLowerCase()})`, quantity(r, q, m)]));
  out.push([X, Y, T.v, T.a, T.q.dec, T.action, T.asum, T.gstep, ...cols.map(q => q[0])], ...r.G.map((q, i) => [q.x, q.y, q.v, q.a, q.dec, num(q.action), q.sum, q.gs, ...cols.map(z => z[1][i][1])]));
  return out;
}
