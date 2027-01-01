import { BY_ID, MODELS, SUMS, CURVES, PHASES, USES, sumId } from '../engine/models.js';
import { rank, choose, context } from '../engine/fit.js';
import { forces } from '../engine/forces.js';
import { valueAt, inflections, reach, stages, schedule, stepFor } from '../engine/calc.js';
import { projector, goal, sound, bigger } from '../engine/project.js';
import { slips, units, suspects, gaps, dates, serials, dateOf } from '../engine/check.js';
import { PROJ, CHECK, projPart, drawProj, projSheet, brief, within, per } from './projview.js';
import { CALC, FORM, calcPart, drawCalc, calcSheets, rateData, refs as calcRefs } from './calcview.js';
import { generate } from '../engine/generate.js';
import { TEXT, UI, LANGS, FORCE, CURVE, meaning } from './text.js';
import { EXAMPLES, SOURCE } from './examples.js';
import { rateChart, mainChart, forceChart, residChart, paperChart, partsChart, esc, RED, GREEN, KINDS, PART, SERIES } from './chart.js';
import { forcesPart, actionPart, mechPart, drawForces, forceRows, lead, glyph, bare } from './forcesview.js';
import { mathml } from './mathml.js';
import { number as parse, rewrite, pasted, cells } from './parse.js';

const $ = s => document.querySelector(s), MAX = 1000, MIN = 7, KEY = 'ppfm-data', MAXY = 60, MAXG = 10; // rows, points for a fit, columns of y and treatments
const CMP = [{ color: '#15202b', dash: '9 6' }, { color: '#6d7a87', dash: '2 6' }];
const S = { lang: 'pt', rows: [], x: '', names: [''], on: 0, all: true, at: 0, groups: [], sel: null, cmp: [], res: null, points: [], state: 'empty', done: 0, bad: 0, over: false, view: 'forces', q: 'force', mass: 'n', lo: null, hi: null, cut: null, zoom: null, pts: {}, split: false, more: false, gen: null,
  sums: [], pair: ['go', '', ''], tried: null, want: null, raw: null, fitted: null, note: '', found: null,
  where: [], out: [], use: 'all', band: { ci: false, pi: false }, calc: FORM(),
  unit: { x: '', y: '' }, day0: null, proj: { at: '', aim: '' } }; // the units typed; the date of x = 0, as Excel counts it, when the dates were converted; the target point and the goal of the projection
// where: [row, column] of each point of S.points; out: the points left out of the fit, [x, y, row, column]; use: the group of models in the list; band: the 95% bands on the chart; calc: what was typed under "Calculate" // sums of curves: those in the list, the curves in the boxes (the 2nd and the 3rd may be empty), the last one tried, the one to open when ready; every fit and the points they are from; the search for the best sum (the one it suggests, the best of two, the best of three and how many of each were tried)
const t = () => UI[S.lang], li = () => LANGS.indexOf(S.lang), name = id => TEXT[id].n[li()];
// Each column of y is a treatment; columns with the same name are repeated plots of it. on: a column of the treatment analysed; all: every treatment on one chart, in its place, as the page opens; at: the last one the person was in.
const label = j => S.names[j].trim() || (S.names.length > 1 ? `y${j + 1}` : 'y'), many = () => S.groups.length > 1, over = () => S.all && many(), blank = () => Array(S.names.length + 1).fill('');
const axis = k => k === 'y' ? label(S.on) : S[k].trim() || k, locale = () => ({ pt: 'pt-BR', en: 'en-US', es: 'es' })[S.lang];

const formats = {}, format = (k, o) => formats[locale() + k] ??= new Intl.NumberFormat(locale(), o); // building a number format is slow and the tables show thousands of numbers: keep each one
function fmt(v, d = 4) { // d significant digits; very large or small numbers in powers of ten
  if (v === null || v === undefined || !Number.isFinite(v)) return '';
  const a = Math.abs(v);
  if (a && (a < 1e-3 || a >= 1e7)) { const [m, e] = v.toExponential(d - 1).split('e'); return `${format('f' + (d - 1), { maximumFractionDigits: d - 1 }).format(Number(m))} × 10<sup>${Number(e)}</sup>`.replace(/-/g, '−'); }
  const n = a >= 1e4 ? 0 : 1; return (a >= 10 ** (d - 1) ? format('f' + n, { maximumFractionDigits: n }) : format('s' + d, { maximumSignificantDigits: d })).format(v).replace('-', '−');
}
const fixed = (v, n) => v === null ? '' : format('n' + n, { minimumFractionDigits: n, maximumFractionDigits: n }).format(v).replace('-', '−');
const tick = v => Math.abs(v) >= 1e6 || (v && Math.abs(v) < 1e-4) ? v.toExponential().replace('e+', 'e').replace('.', S.lang === 'en' ? '.' : ',').replace(/-/g, '−') : format('f8', { maximumFractionDigits: 8 }).format(v).replace('-', '−');
const pval = p => p < 1e-4 ? '< ' + (.0001).toLocaleString(locale(), { maximumFractionDigits: 4 }) : fixed(p, 4);
const r2 = v => fixed(v, v > .999 ? 6 : 4); // near 1, four decimals would hide the differences
const en = () => S.lang === 'en', number = s => parse(s, en());
const cellText = v => String(v).replace('.', S.lang === 'en' ? '.' : ',');

/* data table */
// A cell of y left out of the fit stays in the table: r.off[column] is true.
const gone = (r, j) => !!r.off?.[j], filled = r => r.map((_, j) => j).filter(j => j && r[j].trim()), whole = r => { const L = filled(r); return !!L.length && L.every(j => gone(r, j)); }, dup = r => Object.assign(r.slice(), { off: r.off?.slice() });
const cut = (r, at, del, ...add) => { if (r.off) { while (r.off.length < r.length) r.off.push(false); r.off.splice(at, del, ...add.map(() => false)); } r.splice(at, del, ...add); };
const rowHTML = (r, i) => `<tr${whole(r) ? ' class="off"' : ''}><th scope="row"><button type="button" tabindex="-1" data-off="${i}" aria-pressed="${whole(r)}" aria-label="${esc(t().offrow(i + 1))}">${i + 1}</button></th>${r.map((_, j) => `<td><input inputmode="decimal" autocomplete="off" data-r="${i}" data-c="${j}" aria-label="${esc(j ? label(j - 1) : axis('x'))}, ${t().row} ${i + 1}" value="${esc(r[j])}"${gone(r, j) ? ' class="off"' : ''}${r[j].trim() && Number.isNaN(number(r[j])) ? ' aria-invalid="true"' : ''}></td>`).join('')}</tr>`;
const headHTML = (n, j) => `<th scope="col"><input data-y="${j}" maxlength="40" autocomplete="off" value="${esc(n)}" placeholder="${S.names.length > 1 ? `y${j + 1}` : 'y'}" aria-label="${esc(t().yname)}${S.names.length > 1 ? ` ${j + 1}` : ''}">${S.names.length > 1 ? `<button type="button" data-drop="${j}" aria-label="${esc(t().dropy(label(j)))}" title="${esc(t().dropy(label(j)))}">×</button>` : ''}</th>`;
function drawHead() {
  const K = S.names.length, tr = $('.grid thead tr'); [...tr.children].slice(2).forEach(e => e.remove()); tr.insertAdjacentHTML('beforeend', S.names.map(headHTML).join(''));
  $('.grid').classList.toggle('many', K > 1); widths(); $('.shell').classList.toggle('wide', K > 1); $('#rep').hidden = K < 2; $('#addy').disabled = $('#rep').disabled = K >= MAXY; tint();
}
function widths() { // wide enough for the names, within reason
  const paper = study(S.gen), need = (n, more, least = 76) => Math.max(least, Math.min(180, Math.ceil(n.length * (innerWidth < 900 ? 9.6 : 8.4)) + more)), L = S.names.length > 1 ? [34, paper ? need(S.x, 18, 60) : need(S.x, 20), ...S.names.map(n => S.names.length > 2 ? need(n, 40, 82) : need(n, paper ? 36 : 39))] : []; const slim = !L.length && paper; // the paper's: short values of x, and both treatments in view
  [...$('.grid thead').rows[0].cells].forEach((c, i) => { c.style.width = L.length ? `${L[i]}px` : slim && i === 1 ? `${need(S.x, 16, 84)}px` : ''; }); $('.grid').style.width = L.length ? `max(100%, ${L.reduce((a, b) => a + b, 0)}px)` : '';
}
function tint() { S.names.forEach((_, j) => { const g = many() ? S.groups.findIndex(q => q.cols.includes(j)) : -1; $('.grid thead').rows[0].cells[j + 2].style.setProperty('--c', g < 0 ? 'transparent' : SERIES[g].color); }); } // the colour of the treatment in the comparison
function drawRows() {
  while (S.rows.length < 12 || (S.rows.length < MAX && S.rows.at(-1).some(c => c.trim()))) S.rows.push(blank());
  $('#rows').innerHTML = S.rows.map(rowHTML).join('');
}
const places = (cols, off) => S.rows.flatMap((r, i) => { const a = number(r[0]); return cols.filter(j => gone(r, j + 1) === off).map(j => [a, number(r[j + 1]), i, j + 1]).filter(p => p.every(Number.isFinite)); });
const points = cols => places(cols, false).map(p => [p[0], p[1]]);
function read() {
  const L = new Map(); S.names.forEach((n, j) => { const k = n.trim().toLowerCase() || j; L.has(k) ? L.get(k).push(j) : L.set(k, [j]); });
  S.groups = [...L.values()].map(cols => ({ cols, name: label(cols[0]), points: points(cols) })).filter(g => g.points.length); if (S.groups.length > MAXG) { S.groups.length = MAXG; S.over = 'y'; }
  if (many() && !S.groups.some(g => g.cols.includes(S.on))) S.on = S.groups[0].cols[0];
  const mine = [...L.values()].find(c => c.includes(S.on)), P = points(mine); S.where = places(mine, false).map(p => [p[2], p[3]]); S.out = places(mine, true); S.points = JSON.stringify(P) === JSON.stringify(S.points) ? S.points : P; // the same array when only another treatment changed
  S.bad = S.rows.filter(r => r.some(c => c.trim()) && (!Number.isFinite(number(r[0])) || !r.slice(1).some(c => c.trim()) || r.slice(1).some(c => c.trim() && Number.isNaN(number(c))))).length;
}
function count() {
  const T = t(), all = S.groups.reduce((n, g) => n + g.points.length, 0), away = places(S.names.map((_, j) => j), true).length;
  $('#count').innerHTML = `<b>${many() ? T.countg(S.groups.length, all) : T.count(all)}</b>${S.bad ? ' ' + T.badcells(S.bad) : ''}${S.over ? ' ' + (S.over === 'y' ? T.overy(MAXG, MAXY) : T.over) : ''}${away ? ` ${T.outn(away)} <button type="button" class="link" id="keepall">${T.keepall}</button>` : ''}`; drawCheck();
}
// What the check of the data found (engine/check.js). Those of the fitted curve only when it belongs to the points on the page.
let found = [];
function inspect() {
  const C = CHECK[S.lang], X = S.rows.map(r => r[0].trim()).filter(Boolean), out = [], day = v => new Intl.DateTimeFormat(locale(), { timeZone: 'UTC' }).format(dateOf(v)), texts = X.length > 2 && dates(X, en()), nums = X.map(number);
  if (texts) out.push({ text: C.dates, days: true }); else if (serials(nums)) out.push({ text: C.serials(day(Math.min(...nums)), day(Math.max(...nums))), days: true });
  const V = S.groups.map(g => places(g.cols, false)), times = f => tick(f >= 1 ? f : Math.round(1 / f)), told = new Set(), where = p => C.line(p[2] + 1, S.names.length > 1 ? esc(label(p[3] - 1)) : '');
  for (const q of units(V.map(P => P.map(p => [p[0], p[1]])))) { told.add(q.c); out.push({ text: C.unit(esc(S.groups[q.c].name), times(q.by), q.by > 1) }); }
  V.forEach((P, c) => { if (!told.has(c)) for (const q of slips(P)) { const p = P[q.i]; told.add(`${p[2]},${p[3]}`); out.push({ text: C.slip(where(p), esc(S.rows[p[2]][p[3]].trim()), times(q.by), q.by > 1), cell: [p[2], p[3]] }); } });
  if (S.state === 'ok' && S.fitted === S.points) for (const q of suspects(S.res.ranked, S.points)) { const [i, j] = S.where[q.i]; if (!told.has(`${i},${j}`)) out.push({ text: C.stray(where([0, 0, i, j]), esc(S.rows[i][j].trim()), fmt(Math.abs(q.e), 3), q.e > 0), cell: [i, j] }); }
  const seen = new Set(); S.groups.forEach((q, c) => { for (const g of gaps([...V[c], ...places(q.cols, true)])) { const k = `${g.a} ${g.b}`; if (!seen.has(k)) { seen.add(k); out.push({ text: C.gap(esc(axis('x')), fmt(g.a), fmt(g.b)) }); } } });
  return out;
}
const FEW = 6;
function drawCheck() {
  found = S.groups.length ? inspect() : S.rows.filter(r => r[0].trim()).length > 2 ? inspect() : []; const C = CHECK[S.lang], el = $('#check'), busy = S.state === 'busy';
  el.innerHTML = found.length ? `<h3>${C.h}</h3><ul>${found.slice(0, FEW).map(q => `<li>${q.text}${q.days ? ` <button type="button" class="link" data-days="1">${C.days}</button>` : ''}${q.cell ? ` <span><button type="button" class="link" data-see="${q.cell}">${C.see}</button> <button type="button" class="link" data-out="${q.cell}">${C.out}</button></span>` : ''}</li>`).join('')}</ul>${found.length > FEW ? `<p>${C.more(found.length - FEW)}</p>` : ''}` : !busy && S.state === 'ok' && S.fitted === S.points ? `<p>${C.ok}</p>` : '';
}
function toDays() { // the dates of x become days since the first one; the date itself is kept, for the projection
  const I = S.rows.flatMap((r, i) => r[0].trim() ? [i] : []), X = I.map(i => S.rows[i][0]), D = dates(X, en()) ?? X.map(number); if (!D.every(Number.isFinite)) return;
  const old = snap(), first = Math.min(...D), C = CHECK[S.lang]; I.forEach((i, k) => { S.rows[i][0] = cellText(+(D[k] - first).toFixed(6)); }); S.day0 = Math.floor(first);
  if (/^(x|data|datas|date|dates|fecha|fechas|dia|day|d[ií]a)?$/i.test(S.x.trim())) { S.x = C.dayname; $('#xname').value = S.x; } S.sel = S.lo = S.hi = S.cut = null; S.proj.at = ''; widths(); drawRows(); changed(0); undo = old; toast(C.converted(day(0)), 5000);
}
const day = x => new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' }).format(dateOf(S.day0 + x));
// Leaves a point out of the fit, or brings it back: one cell, or the whole row when no column is given. The data stay in the table.
function toggle(i, j) {
  const r = S.rows[i], L = j ? [j] : filled(r); if (!L.length) return; const off = !L.every(k => gone(r, k)); r.off ??= r.map(() => false); L.forEach(k => { r.off[k] = off; }); undo = null;
  const tr = $('#rows').rows[i], all = whole(r); tr.classList.toggle('off', all); tr.querySelector('button').setAttribute('aria-pressed', all); L.forEach(k => tr.querySelector(`[data-c="${k}"]`).classList.toggle('off', off)); changed(0, true);
}
// Rows with something in them, and the [row, column] of the cells left out, for storage and for the link.
const kept = () => { const rows = S.rows.filter(r => r.some(c => c.trim())), f = rows.flatMap((r, i) => filled(r).filter(j => gone(r, j)).map(j => [i, j])); return { rows, f: f.length ? f : undefined }; };
let timer, source = null;
function changed(delay = 200, fresh = false) {
  if (!fresh && (study(S.gen) || S.gen === 'thesis')) S.gen = null; // data that were changed are no longer those of the paper or of the thesis
  read(); count(); tint(); clearTimeout(timer); keep();
  timer = setTimeout(() => { if (!fresh && S.names.length > 1 && S.fitted === S.points && S.state === 'ok' && !fitting) { render(); together(); } else run(); }, delay);
}
function keep() { try { localStorage.setItem(KEY, JSON.stringify({ l: S.lang, x: S.x, y: S.names.length > 1 ? S.names : S.names[0], o: S.on, i: S.all ? undefined : 1, g: S.gen, s: S.sums, u: S.use, e: extras(), ...kept() })); } catch { /* private mode: the data stay on the page only */ } }
const study = g => typeof g === 'string' && Object.hasOwn(SOURCE, g); // an example of the paper
const extras = () => { const e = { ...(S.unit.x && { x: S.unit.x }), ...(S.unit.y && { y: S.unit.y }), ...(S.day0 !== null && { o: S.day0 }), ...(S.proj.at && { a: S.proj.at }), ...(S.proj.aim && { m: S.proj.aim }) }; return Object.keys(e).length ? e : undefined; };
function restore(e) { const text = v => typeof v === 'string' ? v.slice(0, 16) : ''; S.unit = { x: text(e?.x), y: text(e?.y) }; S.day0 = Number.isFinite(e?.o) ? e.o : null; S.proj = { at: text(e?.a), aim: text(e?.m) }; for (const k of ['x', 'y']) $(`#unit-${k}`).value = S.unit[k]; }
const snap = () => [S.rows.map(dup), S.x, S.names.slice(), S.gen, S.sums, S.on, S.all, extras()];
function load(rows, x = '', y = '', g = null, sums = [], on = 0, all = true, more = undefined) { // y: the name of the column, or the list of them
  S.sums = [...new Set([...sums, g])].filter(id => BY_ID[id]?.sum); S.tried = S.sums.at(-1) ?? null; S.want = S.found = null; S.note = '';
  S.gen = TEXT[g] || g === 'thesis' || g === 'sim' || study(g) ? g : null; source = null; $('#ungen').hidden = true;
  S.names = [y].flat().slice(0, MAXY).map(n => String(n ?? '')); if (!S.names.length) S.names = ['']; S.on = S.names[on] === undefined ? 0 : +on; S.at = S.on; S.all = all; compared?.reset();
  S.over = rows.length > MAX; S.rows = rows.slice(0, MAX).map(r => Object.assign(blank().map((_, j) => String(r[j] ?? '')), { off: r.off?.slice() })); S.x = x; S.sel = null; S.cmp = []; S.lo = S.hi = S.cut = S.zoom = null; S.pts = {}; S.split = false; S.calc = { ...FORM(), part: S.calc.part, base: S.calc.base };
  restore(more); $('#xname').value = x; drawHead(); drawRows(); changed(0, true);
}

/* fitting, in a few workers side by side, one model at a time each; typing again discards the run in progress */
const SLOW = ['dr', 'tl', 'g5', 'dl', 'r5'], rankOf = id => (SLOW.indexOf(id) + 1) || 99, ORDER = MODELS.map(m => m.id).sort((a, b) => rankOf(a) - rankOf(b)); // the longest first, so no worker is left alone with one at the end
const CORES = (navigator.hardwareConcurrency || 4) - 1, crewOf = n => Math.max(1, Math.min(n, CORES)), hand = () => new Worker(new URL('../engine/worker.js', import.meta.url), { type: 'module' }), hire = () => Array.from({ length: crewOf(4) }, hand);
const grow = () => { while (crew.length < crewOf(8)) crew.push(hand()); }; // for the sums, which are many
let crew = hire(), fitting = false, job = 0;
const cache = new Map(), fits = P => { const k = JSON.stringify(P); if (!cache.has(k)) { if (cache.size > 300) cache.clear(); cache.set(k, new Map()); } return cache.get(k); }; // fits already made for these points, shared with the comparison of treatments
const renew = () => { crew.forEach(w => w.terminate()); crew = hire(); fitting = false; ahead = null; };
// With the result on the screen, the sums are tried in the background, so that the answer is there when the person asks for the best one.
// ahead: that run, { queue, left, many, want }; want: what the person has asked for meanwhile, the best sum (true) or one of them (its id).
const LONG = 150; let ahead = null, soon; // with more points than this, or on a small processor, it would take too long: only when asked
function later() { clearTimeout(soon); if (S.points.length <= LONG && CORES > 2) soon = setTimeout(() => { if (!fitting && !ahead && S.state === 'ok' && S.fitted === S.points && !document.hidden) tryAhead(); }, 250); }
function tryAhead() {
  const queue = tests().filter(id => !S.raw.has(id)), P = S.points, raw = S.raw; if (!queue.length) return;
  const mine = ahead = { queue, left: queue.length, many: queue.length, want: null }; job++; grow();
  const next = w => { if (queue.length) w.postMessage({ job, id: queue.shift(), points: P }); };
  const fail = () => { if (mine !== ahead) return; const { want } = mine; renew(); if (want) want === true ? run(tests().filter(id => !raw.has(id)), true) : addSum(); };
  for (const w of crew) {
    w.onerror = fail;
    w.onmessage = ({ data }) => {
      if (mine !== ahead) return; if (data.error) return fail();
      raw.set(data.id, data.r); next(w); if (!--mine.left) ahead = null;
      if (mine.want === data.id) { mine.want = null; addSum(); } else if (mine.want === true) { if (mine.left) progress(1 - mine.left / mine.many); else bestSums(); }
    };
    next(w);
  }
}
const progress = v => { S.done = v; const m = $('.meter i'); if (m) m.style.transform = `scaleX(${v})`; };
function run(only, search = false) { // only: ids of sums to fit and add to the fits already made; search: to choose the best of them
  const P = S.points, nx = new Set(P.map(p => p[0])).size; clearTimeout(soon); if (fitting || ahead) renew(); job++; if (search) grow();
  if (!P.length || P.length < MIN || nx < 4) { S.state = P.length ? 'few' : 'empty'; S.res = null; render(); return together(); }
  if (P.every(p => p[1] === P[0][1])) { S.state = 'flat'; S.res = null; render(); return together(); }
  const mine = job, raw = new Map(only ? S.raw : fits(P)), queue = only?.slice() ?? [...S.sums, ...ORDER].filter(id => !raw.has(id)), total = queue.length; let left = total; fitting = true; S.done = 0;
  if (only) drawSum(true, search && total); else { S.found = null; S.state = 'busy'; S.res ? $('#result').classList.add('busy') : render(); }
  const next = w => { if (queue.length) w.postMessage({ job, id: queue.shift(), points: P }); };
  const fail = () => { if (mine === job && fitting) { renew(); S.want = null; if (only) { if (!search) S.sums = S.sums.filter(id => !only.includes(id)); S.tried = null; S.note = t().sum.fail; keep(); return drawSum(); } S.state = 'fail'; S.res = null; render(); together(); } };
  const end = () => {
    fitting = false;
    S.raw = raw; S.fitted = P; for (const [id, r] of raw) fits(P).set(id, r); if (search) return bestSums(); order(); S.state = S.res.ranked.length ? 'ok' : 'fail';
    if (S.want && get(S.want)) open(S.want); S.want = null; only ? refresh(true) : render(true); together();
  };
  const got = (w, data) => {
    if (mine !== job || !fitting) return;
    if (data.error) return fail();
    raw.set(data.id, data.r); next(w);
    --left ? progress(1 - left / total) : end();
  };
  if (!total) return end();
  for (const w of crew) { w.onerror = fail; w.onmessage = e => got(w, e.data); next(w); }
}

/* several treatments: their actions side by side (js/compare.js, loaded when needed) and the choice of the one analysed below */
let compared = null, withSums = ''; // the combinations it was made with
const SAVE = { png: (svg, n) => savePng(svg, n), csv: (rows, n) => save(new Blob([csvText(rows)], { type: 'text/csv;charset=utf-8' }), n) };
function together() { // after the result of the treatment on the page; the sums are tried in the background only when it is done
  if (!many()) { compared?.hide(); return later(); } withSums = S.sums.join();
  const go = m => { compared = m; if (many()) m.show({ el: $('#compare'), lang: S.lang, X: axis('x'), Y: study(S.gen) ? t().study[S.gen].y : t().y, sim: S.gen === 'sim', real: S.gen === 'thesis', from: origin(), own: paperIds(), groups: S.groups.map((g, i) => ({ ...g, ...SERIES[i], plots: g.cols.map(j => points([j])).filter(p => p.length) })), sums: S.sums, fits, name, fmt, plain, fixed, pct, pval, num: tick, number, cellText, place, save: SAVE, over: () => over() ? $('.over') : null, done: () => { saves(); later(); } }); };
  compared ? go(compared) : import('./compare.js').then(go);
}
const each = () => many() ? `<div class="each"><h2>${t().each}</h2><div class="seg" role="group" aria-label="${t().each}"><button type="button" data-all="1" aria-pressed="${S.all}">${t().all}</button>${S.groups.map((g, i) => `<button type="button" data-on="${i}" aria-pressed="${!S.all && g.cols.includes(S.on)}"><i style="background:${SERIES[i].color}"></i>${esc(g.name)}</button>`).join('')}</div></div><div class="over"></div>` : '';
const saves = () => { $('#dl').disabled = over() ? !compared?.drawn() : S.state !== 'ok' && !(S.state === 'busy' && S.res); };
function overlaid(yes) { // all the treatments on one chart, or back to one of them; what is out of view stays in the page and is drawn again for its width
  S.all = yes; $('#one').classList.toggle('all', over()); document.querySelectorAll('.each button').forEach(b => b.setAttribute('aria-pressed', b.dataset.all ? yes : !yes && S.groups[b.dataset.on].cols.includes(S.on)));
  menu(); saves(); keep(); if (yes) compared?.overlay(); else if (S.res && S.state !== 'fail') { drawChart(); drawDetail(); drawBrief(); }
}
function turn(i) { // another treatment on the page below the comparison; the model, the range and the view stay
  const g = S.groups[i], was = S.all; if (!g) return; if (was) overlaid(false); if (g.cols.includes(S.on)) return; S.on = g.cols[0]; const ids = paperIds(); if (ids) S.sel = ids[i]; S.zoom = S.want = S.tried = null; S.note = ''; read(); keep(); clearTimeout(timer); run(); $(`[data-on="${i}"]`)?.focus({ preventScroll: true });
}

/* sums of two or three curves: fitted when asked for, they join the list as any other model */
function order() { // the list, with the sums chosen so far
  const pickOf = u => rank([...MODELS.map(m => m.id), ...S.sums].filter(id => USES[u](BY_ID[id])).map(id => S.raw.get(id))); S.res = pickOf(S.use); if (!S.res.ranked.length && S.use !== 'all') { S.use = 'all'; S.res = pickOf('all'); } // a group with nothing to show gives way to the whole list
  const has = id => S.res.ranked.some(r => r.id === id);
  if (!has(S.sel)) S.sel = leader()?.id; S.cmp = S.cmp.filter(c => c !== S.sel && has(c));
}
function setUse(u) { S.use = u; S.sel = null; S.more = false; order(); S.zoom = null; S.pts = {}; if (S.use !== u) toast(t().usen, 5000); keep(); refresh(); $('#use').focus({ preventScroll: true }); }
const room = id => { if (!USES[S.use](BY_ID[id])) S.use = 'all'; }; // the combination asked for has to be in the list
const alone = () => S.pair.filter(Boolean).length < 2, chosen = () => sumId(...S.pair.filter(Boolean)), phasesOf = id => PHASES(BY_ID[id]), simpler = id => S.res.ranked.find(r => phasesOf(r.id) < phasesOf(id)); // the best model with fewer phases, which the sum is to improve on
function open(id) { S.sel = id; S.zoom = null; S.pts = {}; S.cmp = []; } // the curve alone on the chart: comparing is up to the boxes of the list
const needs = id => BY_ID[id].np + 3; // fewest points for the AICc
function addSum() {
  if (alone()) { S.note = t().sum.two; return drawSum(); } // one curve is not a sum
  const id = chosen(), had = !BY_ID[id].sum || S.sums.includes(id); S.tried = id; S.note = ''; room(id);
  if (had && !fitting && S.fitted === S.points) { if (get(id)) open(id); return refresh(true); }
  if (!had && S.raw?.has(id) && !fitting && S.fitted === S.points) { S.sums.push(id); keep(); order(); if (get(id)) open(id); return refresh(true); } // already fitted in a search
  if (!had && ahead && S.fitted === S.points && tests().includes(id)) { const q = ahead.queue, i = q.indexOf(id); if (i > 0) q.unshift(...q.splice(i, 1)); ahead.want = id; S.want = null; return drawSum(true); } // next in line
  if (!had) S.sums.push(id); S.want = id; keep(); if (S.fitted === S.points && !fitting) return run([id]);
  clearTimeout(timer); run();
}
// Every sum the data allow, tried at once; those worth showing join the list (choose() in engine/fit.js).
const tests = () => [...MODELS.filter(m => PHASES(m) > 1), ...SUMS].filter(m => needs(m.id) <= S.points.length && !(m.minX !== undefined && S.points.some(p => p[0] < m.minX))).map(m => m.id);
function searchSums() {
  S.note = ''; if (S.fitted !== S.points || fitting) return; // the data have just changed and are being fitted
  if (ahead) { ahead.want = true; drawSum(true, ahead.many); return progress(1 - ahead.left / ahead.many); }
  const left = tests().filter(id => !S.raw.has(id)); left.length ? run(left, true) : bestSums();
}
function bestSums() { // the sums of the workbook take part too: they are in the list already
  const all = tests(), { first, two, three, show } = choose(all.map(id => S.raw.get(id))), of = k => all.filter(id => phasesOf(id) === k).length;
  S.sums = [...new Set([...S.sums, ...show.filter(id => BY_ID[id].sum)])]; S.found = { id: first, two, three, n2: of(2), n3: of(3) }; S.tried = first ?? null; if (first) room(first); keep(); order(); if (first) open(first); refresh(true);
}
function foundText() { // the best of two, the best of three and why one of them is suggested
  const T = t().sum, { id, two, three, n2, n3 } = S.found, line = (k, q, n) => `<span><b>${T.bestof[k]}</b> ${q ? T.among(name(q), fixed(S.raw.get(q).aicc, 1), n) : n ? T.nogood(n) : T.short}</span>`, d = two && three && S.raw.get(two).aicc - S.raw.get(three).aicc;
  return line(0, two, n2) + line(1, three, n3) + (two && three ? `<span><b>${T.pick(name(id))}</b> ${T[id === three ? 'why3' : d > 0 ? 'why2' : 'why2b'](fixed(Math.abs(d), 1))}</span>` : '');
}
function dropSums() { S.sums = []; S.tried = S.found = null; S.note = ''; S.zoom = null; S.pts = {}; keep(); order(); refresh(); $('#sum-go').focus({ preventScroll: true }); }
function verdict() { // did it improve the result? By the AICc, which discounts the extra parameters, against the best model with fewer phases
  const T = t().sum, id = S.tried; if (S.note) return S.note; if (S.found && !S.found.id && !id) return foundText() + T.nofind; if (!id) return '';
  const r = get(id), one = simpler(id), first = S.res.ranked[0]; if (!r) { const q = S.res.rest.find(z => z.id === id); return q ? T.out(name(id), t().reason[q.reason ?? 'n']) : ''; }
  if (r.flags.includes('cancel')) return `${T.void(name(id))} ${t().flag.cancel}`;
  const d = one && one.aicc - r.aicc, k = d >= 2 ? 'yes' : d > -2 ? 'close' : 'no';
  return [S.found?.id === id ? foundText() : '', one ? T[k](name(id), name(one.id), fixed(Math.abs(d), 1), T.base[phasesOf(one.id) - 1]) : '', r.place === 1 ? (k === 'yes' ? T.first : '') : k === 'no' && first.id === one?.id ? '' : T.place(r.place, name(first.id)), r.flags.length ? T.warn : '', S.found?.id === id && k === 'yes' && d < 10 ? T.chance : ''].filter(Boolean).join(' ');
}
function sumBox() {
  const T = t().sum, choose = i => `<label class="field"><span>${FORCE[S.lang].nth[i]}</span><select data-pair="${i}">${i ? `<option value="">${T.none}</option>` : ''}${Object.keys(CURVES).map(k => `<option value="${k}"${S.pair[i] === k ? ' selected' : ''}>${CURVE[k].n[li()]}</option>`).join('')}</select></label>`;
  return `<h2>${T.h}</h2><div class="best"><p class="hint">${T.alld}</p><button type="button" class="btn" id="sum-all">${T.all}</button></div><div class="own"><p class="hint">${T.d}</p><div class="trio">${choose(0)}${choose(1)}${choose(2)}</div><button type="button" class="btn ghost" id="sum-go">${T.go}</button></div><p id="sum-say" role="status"></p><button type="button" class="link" id="sum-drop">${T.drop}</button>`;
}
function drawSum(busy = false, many = 0) { // what changes in the box: the boxes and the button stay, and so does the focus
  const T = t().sum, k = needs(alone() ? 'dl' : chosen()), n = S.points.length, short = n < k;
  $('#sum-go').disabled = short; $('#sum-go').setAttribute('aria-busy', busy); $('#sum-all').disabled = n < needs('dl'); $('#sum-all').setAttribute('aria-busy', busy); $('#sum-say').innerHTML = busy ? (many ? `${T.testing}<span class="meter"><i style="transform:scaleX(0)"></i></span>` : T.busy) : short ? T.need(k, n) : verdict(); $('#sum-drop').hidden = !S.sums.length || busy;
}
function refresh(first) { // the parts of the result that a new list changes, without moving the page
  $('#one .head').innerHTML = headline(); drawList(); drawRange(); drawChart(first); showDetail(); drawCheck(); drawBrief(); if (first) $('#sum-say').scrollIntoView({ block: 'nearest' }); // the answer may be below the fold of the list
  if (many() && S.sums.join() !== withSums) together();
}
function drawList() { $('.ranking .list').innerHTML = rankTable(); drawSum(); }

/* result */
const get = id => S.res.ranked.find(r => r.id === id), curve = r => x => BY_ID[r.id].f(x, r.p);
const sym = tex => `<span class="sym">${mathml(tex)}</span>`;
// The first of the ranking, unless it is a poor fit with a warning and a sound one that explains far more is less than 2 units of AICc behind (a flat curve through data that rise and fall).
const leader = () => { const [a] = S.res.ranked; return a?.flags.length && S.res.ranked.find(r => r.delta < 2 && !r.flags.length && r.r2adj - a.r2adj > .3) || a; };
const origin = () => { if (!study(S.gen)) return ''; const q = t().study[S.gen], a = `<a href="https://doi.org/${SOURCE[S.gen][1]}" rel="noopener">${SOURCE[S.gen][0]}</a>`; return `<p class="small src">${q.from ? q.from(a) : t().from(q.d, a, q.free)}</p>`; };
const paperIds = () => { const ids = study(S.gen) && EXAMPLES.find(e => e[0] === S.gen)[2]; return Array.isArray(ids) && ids.length === S.groups.length ? ids : null; }; // the model of each treatment in an example of a paper
function headline() {
  const [a, ...rest] = S.res.ranked, twin = rest.find(r => r.place === 1), next = rest.find(r => r.place !== 1), d = next && fixed(next.delta, 1);
  const h = many() ? 'h2' : 'h1'; // the comparison has the main heading
  const f = leader(); if (f !== a) return `<${h}>${t().fair(name(f.id))}</${h}><p class="lead">${t().faird(name(a.id), fixed(f.delta, 1), fixed(a.r2adj, 2), fixed(f.r2adj, 2))}</p>${many() ? '' : origin()}`;
  return `<${h}>${twin ? t().tie(name(a.id), name(twin.id)) : t().best(name(a.id))}</${h}><p class="lead">${TEXT[S.gen] ? `<b>${t().genlead(name(S.gen))}</b> ` : ''}${next ? (next.delta < 2 ? t().close(name(next.id), d) : t().lead(name(next.id), d)) : ''}${S.use === 'all' ? '' : ` ${t().group}`}${S.out.length ? ` <b>${t().outn(S.out.length)}</b>` : ''}</p>${many() ? '' : origin()}`;
}
const done = new WeakMap(); // force analysis of each fitted model over the current range, worked out when it is first needed
const span = () => { const xs = S.points.map(p => p[0]); return [S.lo ?? Math.min(...xs), S.hi ?? Math.max(...xs)]; };
const analyse = r => { const [lo, hi] = span(), k = `${lo} ${hi}`; if (done.get(r)?.k !== k) done.set(r, { k, v: forces(BY_ID[r.id], r.p, lo, hi) }); return done.get(r).v; };
// The projection of the curve on the page. The trial with the last points hidden runs in a worker of its own, once for each set of points.
const trials = new WeakMap(), TO = .25, FAR = 2; let prober = null, probing = null; // trials: the result, or null when there are too few points
function probe() {
  const P = S.points; if (trials.has(P) || probing === P) return; prober?.terminate(); probing = P; prober = new Worker(new URL('../engine/trial.js', import.meta.url), { type: 'module' });
  const end = test => { trials.set(P, test ?? null); prober?.terminate(); prober = probing = null; if (P === S.points && S.state === 'ok') { drawBrief(); if (S.view === 'proj') { drawChart(); drawProj($('.detail'), projCtx()); } } };
  prober.onmessage = ({ data }) => end(data.test); prober.onerror = () => end(null); prober.postMessage({ points: P });
}
const ux = () => S.unit.x.trim() || within(S.x), uy = () => S.unit.y.trim() || within(S.names[S.on]) || (study(S.gen) ? within(t().study[S.gen].y) : S.gen === 'thesis' ? 'g' : '');
const showX = x => (ux() ? `${fmt(x)} ${esc(ux())}` : `${esc(axis('x'))} = ${fmt(x)}`) + (S.day0 === null ? '' : ` (${day(x)})`); // "20 anos", or "x = 20" without a unit
let last = {};
// The target point and the goal: "4.508" in Portuguese and Spanish may be 4508, as the page itself writes it.
function sized(s, L) {
  const v = number(s); if (en() || !/^[+-]?[1-9]\d{0,2}(\.\d{3})+$/.test(s.trim())) return v; const big = Number(s.trim().replace(/\./g, ''));
  return bigger(v, big, L) ? big : v;
}
function projection() {
  const r = get(S.sel), P = S.points, test = trials.get(P), { at: typed, aim: wish } = S.proj, key = [S.lang, typed, wish, S.day0, S.x, ux()].join('|'); if (last.r === r && last.P === P && last.test === test && last.key === key && last.res === S.res) return last.v;
  const T = PROJ[S.lang], m = BY_ID[r.id], c = context(P), end = c.hi, nice = stepFor(c.L) >= 2 ? 1 : stepFor(c.L) / 10, usual = +(Math.ceil((end + TO * c.L) / nice - 1e-9) * nice).toPrecision(10), when = typed.trim() && S.day0 !== null ? dates([typed], en()) : null;
  const own = !!typed.trim(), at = !own ? usual : when ? when[0] - S.day0 : sized(typed, P.map(p => p[0])), bad = Number.isNaN(at) ? T.nan : at <= end ? T.early(showX(end)) : at > end + FAR * c.L * 1.000001 ? T.far(showX(end + FAR * c.L)) : '', v = { usual, own, bad, end, test, ready: test !== undefined };
  if (!bad) {
    const go = projector(r, S.res.ranked, P, test, end), aim = wish.trim() ? sized(wish, P.map(p => p[1])) : null, R = reach(m, r, c, .95, 'max'), stage = stages(m, r.p, c), Q = P.slice().sort((a, b) => a[0] - b[0]);
    Object.assign(v, { at, go, now: go(at), aim, badaim: Number.isNaN(aim), goal: aim === null || Number.isNaN(aim) ? null : goal(r, go, Q, c, end, aim, at), level: R.plateau ? R.end : null, growing: ['up', 'slow'].includes(stage(end).kind) && stage(end).share > .5, long: at - end > c.L, rows: schedule(m, r.p, end, at, stepFor((at - end) * 1.6)).map(q => go(q.x)),
      others: sound(S.res.ranked, P).filter(q => q !== r && q.aicc - S.res.ranked[0].aicc <= 4) });
  }
  last = { r, P, test, key, res: S.res, v }; return v;
}
const projCtx = () => ({ T: PROJ[S.lang], X: axis('x'), Y: axis('y'), form: S.proj, p: projection(), fmt, pct, show: showX, name, ux: ux(), uy: uy(), rate: per(uy(), ux()), dated: S.day0 !== null, day });
function drawBrief() {
  const el = $('#one .brief'); if (!el) return; if (S.state !== 'ok' || over()) { el.innerHTML = ''; return; } probe();
  const r = get(S.sel), m = BY_ID[r.id], c = context(S.points), q = stages(m, r.p, c)(c.hi), I = inflections(m, r, c.lo, c.hi), infl = I.filter(z => z.v > 0).sort((a, b) => b.v - a.v)[0] ?? I[0] ?? null, R = reach(m, r, c, .95, 'max'), last = m.f(c.hi, r.p), level = R.plateau && R.end > 0 && last <= R.end ? R.end : null;
  el.innerHTML = brief(projCtx(), { stage: q.kind, share: q.share, infl, level, got: last / level, x95: R.at.find(z => z.x > c.hi)?.x ?? null }, found.length);
  for (const [k, v] of [['x', within(S.x)], ['y', uy()]]) $(`#unit-${k}`).placeholder = v;
}
const pct = v => fixed(v * 100, 1) + (S.lang === 'es' ? '\u00a0%' : '%');
const plain = v => fmt(v).replace(/ × 10<sup>(.*?)<\/sup>/, 'e$1');
function ctx() {
  const m = get(S.sel), r = analyse(m), [lo, hi] = span(), end = r && Math.min(r.G.at(-1).x, hi), cut = r && S.cut !== null ? Math.max(r.G[0].x, Math.min(S.cut, end)) : end;
  return { r, T: FORCE[S.lang], ref: t().ref, refs: TEXT[m.id].r, name: name(m.id), X: axis('x'), Y: axis('y'), q: S.q, mass: S.mass, cut, fmt, plain, pct, num: tick, lo, hi, cmp: S.cmp.map((id, i) => ({ r: analyse(get(id)), name: name(id), ...CMP[i] })) };
}
function calcCtx() { const r = get(S.sel); return { m: BY_ID[r.id], r, data: S.points, range: context(S.points), span: span(), form: S.calc, T: CALC[S.lang], lang: S.lang, X: axis('x'), Y: axis('y'), fmt, pct, number, cellText, P: PROJ[S.lang], rate: per(uy(), ux()), ux: ux(), num: tick, plain, place, several: many() }; }
// the 95% bands ticked below the chart, the wider one first
const bands = r => !r.root ? [] : ['pi', 'ci'].filter(k => S.band[k]).map(k => { const m = BY_ID[r.id], seen = new Map(), at = x => { if (!seen.has(x)) { const v = valueAt(m, r, x), w = k === 'ci' ? v.mean : v.one; seen.set(x, w === null ? [NaN, NaN] : [v.y - w, v.y + w]); } return seen.get(x); }; return { kind: k, name: t()[k + '95'], lo: x => at(x)[0], hi: x => at(x)[1] }; });
const chartBox = () => { const w = $('.plot')?.clientWidth || 760, W = Math.max(340, Math.min(1000, w)); return { W, H: Math.round(S.view === 'forces' ? Math.max(460, Math.min(680, W * .84)) : Math.max(300, Math.min(560, W * .64))) }; };
const chartData = () => {
  const r = get(S.sel); if (S.view === 'proj') return projData(r);
  return { points: S.points, out: S.out, bands: S.view === 'forces' ? [] : bands(r), refs: S.view === 'calc' ? calcRefs(calcCtx()) : [], main: curve(r), name: name(r.id), cmp: S.cmp.map((id, i) => ({ f: curve(get(id)), name: name(id), ...CMP[i] })), xName: axis('x'), yName: axis('y'), num: tick };
};
function projData(r) {
  const T = PROJ[S.lang], p = projection(), base = { points: S.points, out: S.out, bands: [], refs: [], main: curve(r), name: name(r.id), cmp: [], xName: axis('x'), yName: axis('y'), num: tick }; if (p.bad) return base;
  const q = p.now, w = p.ready && q.w !== null ? q.w : 0, ys = S.points.map(z => z[1]), a = Math.min(...ys), b = Math.max(...ys), most = .5 * (b - a), seen = new Map(), at = x => { if (!seen.has(x)) { const z = p.go(x); seen.set(x, [z.from, z.to]); } return seen.get(x); };
  return { ...base, end: p.end, to: p.at, dot: [p.at, q.y], goal: p.goal ? { y: p.aim, label: `${T.goal}: ${plain(p.aim)}` } : null, refs: [{ x: p.at, label: S.day0 === null ? tick(+p.at.toPrecision(6)) : day(p.at) }],
    frame: [[p.at, q.y], [p.at, Math.max(w ? q.from : q.y, Math.min(a, q.y) - most)], [p.at, Math.min(q.y + w, Math.max(b, q.y) + most)], ...(p.goal && Math.abs(p.aim - (a + b) / 2) < 2 * (b - a) ? [[p.end, p.aim]] : [])],
    bands: w ? [{ kind: 'pj', name: T.range, lo: x => x < p.end ? NaN : at(x)[0], hi: x => x < p.end ? NaN : at(x)[1] }] : [], good: p.others.map(z => ({ id: z.id, f: curve(z) })), line: T.line };
}
// Points on the chart: all of them at first. The boxes below the chart change it, for each view.
const view = () => analyse(get(S.sel)).multi ? S.zoom : null, picked = () => S.pts[view() ?? 'whole'] ?? new Set((analyse(get(S.sel)).points ?? []).map(q => q.id));
const forceData = () => { const T = FORCE[S.lang]; return { ...chartData(), pts: picked(), r: analyse(get(S.sel)), short: T.short, nth: T.nth, zoom: view(), force: T.gforce, label: T.main(name(S.sel)) }; };
// What each curve of a combination adds to the total: a chart of its own, only when asked for with the button beside the chart.
const WORKBOOK = { dl: ['lo', 'lo'], dr: ['ri', 'ri'], tl: ['lo', 'lo', 'lo'] }, DASH = ['8 6', '3 6', '12 5 3 5']; // the combinations that are models of the workbook
const splits = () => S.split && phasesOf(S.sel) > 1;
function partsData() {
  const r = get(S.sel), m = BY_ID[r.id], T = t().parts, nth = FORCE[S.lang].nth, [lo, hi] = span(), P = analyse(r)?.sets ?? [];
  return { ...chartData(), parts: m.parts(r.p).map((f, i) => ({ f, name: `${nth[i]}: ${CURVE[(m.sum ?? WORKBOOK[m.id])[i]].n[li()]}`, color: PART[i], dash: DASH[i] })), ends: nth, total: T.total, marks: P.map((q, i) => ({ x: q.Fi.x, y: q.Fi.y, label: T.infl(i + 1) })), lo, hi, label: T.label(name(r.id)) };
}
const shareOf = (v, y, top) => Math.abs(y) > 1e-6 * top ? pct(v / y) : ''; // no share where the total is still practically zero
function sharesTable(d) { // at the end of the range
  const T = t().parts, y = d.main(d.hi), V = d.parts.map(c => c.f(d.hi)); if (![y, ...V].every(Number.isFinite)) return '';
  return `<h3>${T.h(`${esc(d.xName)} = ${fmt(d.hi)}`)}</h3><table class="t"><thead><tr><th scope="col" class="l">${T.curve}</th><th scope="col">${esc(d.yName)}</th><th scope="col">${T.share}</th></tr></thead><tbody>${d.parts.map((c, i) => `<tr><th scope="row" class="l">${c.name}</th><td>${fmt(V[i])}</td><td>${shareOf(V[i], y, 1)}</td></tr>`).join('')}<tr class="sum-row"><th scope="row" class="l">${T.total}</th><td>${fmt(y)}</td><td>${shareOf(y, y, 1)}</td></tr></tbody></table><p class="small">${V.some(v => v < 0) ? T.minus : T.note}</p>`;
}
function partsRows() { // for Excel: the total and each curve along the range
  const T = t().parts, d = partsData(), n = 100; return [[], [T.title, name(S.sel)], [d.xName, T.total, ...d.parts.map(c => c.name)], ...Array.from({ length: n + 1 }, (_, i) => { const x = i === n ? d.hi : d.lo + (d.hi - d.lo) * i / n; return [x, d.main(x), ...d.parts.map(c => c.f(x))].map(v => Number.isFinite(v) ? v : null); })];
}
const showing = () => S.view === 'forces' && !!analyse(get(S.sel)); // the forces chart can be drawn
function drawChart(first) {
  const r = get(S.sel), c = chartData(), D = splits() ? partsData() : null, F = !D && showing(), out = D ? partsChart({ ...D, ...chartBox() }) : F ? forceChart({ ...forceData(), ...chartBox() }) : mainChart({ ...c, ...chartBox(), others: c.good ?? (S.view === 'proj' ? [] : S.res.ranked.filter(q => q.id !== S.sel && !S.cmp.includes(q.id)).map(q => ({ id: q.id, f: curve(q) }))), label: (S.view === 'proj' ? PROJ[S.lang] : t()).chart(name(r.id)) });
  $('.plot').innerHTML = out.svg + '<div class="tip"></div>'; $('.plot').classList.toggle('draw', !!first);
  drawZoom(F); drawPicks(F ? out.all : []); $('.plot + .legend').innerHTML = D ? legend({ name: D.total, cmp: [...D.parts, ...D.cmp] }) : F ? forceKey(c) : S.view === 'proj' ? projKey(c) : legend(c, true); $('.range').hidden = S.view === 'fit' || S.view === 'proj'; drawBands(!D && !F && S.view !== 'proj', r);
  const b = $('#split'); b.hidden = phasesOf(S.sel) < 2; b.textContent = t().parts[D ? 'hide' : 'show']; $('.shares').hidden = !D; $('.shares').innerHTML = D ? sharesTable(D) : '';
  D ? hoverParts(out, D) : F ? hoverForces(out) : S.view === 'proj' ? hoverProj(out.s, out.m) : hover(out.s, out.m, r);
}
function drawBands(on, r) {
  const el = $('.bands'); el.hidden = !on || S.view === 'forces'; if (el.hidden) return;
  el.innerHTML = ['ci', 'pi'].map(k => `<label><input type="checkbox" data-band="${k}"${S.band[k] ? ' checked' : ''}${r.root ? '' : ' disabled'}><i class="${k}"></i>${t()[k + '95']}</label>`).join('') + (r.root ? S.band.ci || S.band.pi ? `<p class="small">${t().bandd}</p>` : '' : `<p class="small">${t().noband}</p>`);
}
// Several phases: the whole curve or one phase alone. The points crowd together and the force of the later phases is far smaller.
function drawZoom(F) {
  const r = F && analyse(get(S.sel)), T = FORCE[S.lang], on = r?.multi && r.sets?.length > 1; $('.zoom').hidden = !on; if (!on) return;
  $('.zoom').innerHTML = `<div class="seg" role="group" aria-label="${T.stage}">${[T.whole, ...T.nth.slice(0, r.sets.length)].map((n, i) => `<button type="button" data-zoom="${i}" aria-pressed="${i === (S.zoom ?? -1) + 1}">${n}</button>`).join('')}</div>`;
}
let onChart = []; // the points of the view
function drawPicks(all) { // one box for each point, which is also the key of its colour: the name comes the first time a colour appears
  onChart = all; const T = FORCE[S.lang], on = all.length ? picked() : null, named = new Set(), rows = [...new Set(all.map(q => q.k))], phases = view() === null && rows.length > 1; $('.pts').hidden = !all.length; if (!all.length) return;
  const box = (key, ids, text) => `<label><input type="checkbox" data-pts="${key}" ${ids.every(i => on.has(i)) ? 'checked' : ''}>${text}</label>`, item = q => { const b = bare(q.id), n = named.has(b) ? '' : ` ${T[b]}`; named.add(b); return box(q.id, [q.id], `${glyph(q.id, q.k)}<span><b>${q.id}</b>${n}</span>`); };
  $('.pts').innerHTML = `<legend>${T.pts}</legend>${box('all', all.map(q => q.id), T.all)}` + (phases ? rows.map(k => { const p = all.filter(q => q.k === k); return `<div role="group" aria-label="${T.nth[k]}">${box(k, p.map(q => q.id), `<b>${T.nth[k]}</b>`)}<div>${p.map(item).join('')}</div></div>`; }).join('') : `<div><div>${all.map(item).join('')}</div></div>`);
  for (const e of $('.pts').querySelectorAll('input')) { const ids = group(e.dataset.pts); e.indeterminate = !e.checked && ids.some(i => on.has(i)); }
}
const group = key => onChart.filter(q => key === 'all' || key === String(q.k) || key === q.id).map(q => q.id); // every point, those of a phase or one
function togglePoints(key, yes) {
  const on = new Set(picked()); for (const id of group(key)) yes ? on.add(id) : on.delete(id);
  S.pts[view() ?? 'whole'] = on; drawChart(); $(`[data-pts="${key}"]`).focus({ preventScroll: true });
}
function forceKey(c) { // the curves only when there is more than one; then what the colours of the strip mean
  const r = analyse(get(S.sel)), T = FORCE[S.lang]; const lines = c.cmp.length; if (!r.sets) return (lines ? legend(c) : '') + crossKey();
  return (lines ? `${legend(c)}<li class="br"></li>` : '') + KINDS.filter(k => r.stretches.some(q => q.kind === k)).map(k => `<li><i class="sw ${k}"></i>${T.short[k]}</li>`).join('') + crossKey();
}
const crossKey = () => S.out.length ? `<li><svg viewBox="0 0 28 10" aria-hidden="true"><path d="M10 1l8 8m0 -8l-8 8" fill="none" stroke="#465564" stroke-width="2"/></svg>${t().left}</li>` : '';
function legend(c, others) {
  const key = (st, n) => `<li><svg viewBox="0 0 28 10" aria-hidden="true"><path d="M2 5h24" fill="none" stroke-linecap="round" ${st}/></svg>${esc(n)}</li>`;
  return key(`stroke="${RED}" stroke-width="3"`, c.name) + c.cmp.map(q => key(`stroke="${q.color}" stroke-width="2.25" stroke-dasharray="${q.dash}"`, q.name)).join('') + (others ? key('stroke="var(--faint)" stroke-width="1.5"', t().others) + crossKey() : '');
}
function projKey(c) {
  const T = PROJ[S.lang], key = (d, n) => `<li><svg viewBox="0 0 28 10" aria-hidden="true">${d}</svg>${esc(n)}</li>`, line = (c, w, d = '') => `<path d="M2 5h24" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${d}"/>`; if (!c.to) return legend(c);
  return key(line(RED, 3), c.name) + key(line(RED, 3, '6 4'), T.line) + (c.bands.length ? key('<path d="M0 0h28v10H0z" fill="#dbe8f4"/>', T.range) : '') + (c.good.length ? key(line('var(--faint)', 1.5), T.good) : '') + crossKey();
}
function hoverProj(s, m) { // at any x: the curve within the data, and the projection with its range after them
  const svg = $('.plot svg'), tip = $('.tip'), cross = svg.querySelector('.cross'), [, , W, H] = svg.getAttribute('viewBox').split(' ').map(Number), p = projection(), f = curve(get(S.sel)), lo = Math.min(...S.points.map(q => q[0])); if (p.bad) return;
  svg.onpointerleave = () => { tip.classList.remove('on'); cross.innerHTML = ''; };
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect(), k = b.width / W, x = Math.max(lo, Math.min(p.at, s.x0 + ((e.clientX - b.left) / k - m.l) / (W - m.l - m.r) * (s.x1 - s.x0))), q = x > p.end ? p.go(x) : { y: f(x), w: null }, X = s.sx(x), Y = s.sy(q.y); if (!Number.isFinite(q.y)) return svg.onpointerleave();
    cross.innerHTML = `<line class="c-cross" x1="${X}" x2="${X}" y1="${m.t}" y2="${H - m.b}"/><circle cx="${X}" cy="${Y}" r="5" fill="#fff" stroke="${RED}" stroke-width="2.5"/>`;
    tip.innerHTML = `${showX(x)}<br>${esc(axis('y'))}: <b>${fmt(q.y)}</b>${p.ready && q.w !== null ? `<br>${PROJ[S.lang].range}: <b>${fmt(q.from)} ; ${fmt(q.to)}</b>` : ''}`; place(tip, X * k, Y * k, b);
  };
}
function drawDetail() {
  if (S.view === 'fit') return drawResid(); if (S.view === 'calc') return drawCalc($('.detail'), calcCtx()); if (S.view === 'proj') return drawProj($('.detail'), projCtx());
  const l = $('.detail .legend'); if (l) l.innerHTML = legend(chartData()).replace(RED, 'var(--blue)'); drawForces($('.detail'), ctx());
}
function showDetail() { $('.detail').innerHTML = detail(); drawDetail(); }
function drawResid() {
  const r = get(S.sel), e = $('.rplot'); e.innerHTML = residChart({ points: S.points.map((p, i) => [p[0], p[1] - r.pred[i]]), W: Math.max(320, Math.min(1000, e.clientWidth || 700)), H: 230, num: tick, label: t().resid });
}
const place = (tip, x, y, b) => { tip.classList.add('on'); const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${x + 14 + w > b.width ? x - 14 - w : x + 14}px, ${Math.max(0, Math.min(y - h / 2, b.height - h))}px)`; };
function hoverForces({ s, m, sg, yB, yC }) {
  const svg = $('.plot svg'), tip = $('.tip'), cross = svg.querySelector('.cross'), r = analyse(get(S.sel)), T = FORCE[S.lang], W = svg.viewBox.baseVal.width;
  svg.onpointerleave = () => { tip.classList.remove('on'); cross.innerHTML = ''; };
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect(), k = b.width / W, x = s.x0 + ((e.clientX - b.left) / k - m.l) / (W - m.l - m.r) * (s.x1 - s.x0), q = r.G[Math.max(0, Math.min(r.G.length - 1, Math.round((x - r.G[0].x) / r.h)))], X = s.sx(q.x), Y = s.sy(q.y);
    cross.innerHTML = `<line class="c-cross" x1="${X}" x2="${X}" y1="${m.t}" y2="${yC}"/><circle cx="${X}" cy="${Y}" r="4.5" fill="#fff" stroke="${RED}" stroke-width="2.5"/>${q.g === null || sg(q.g) < yB || sg(q.g) > yC ? '' : `<circle cx="${X}" cy="${sg(q.g)}" r="4.5" fill="#fff" stroke="${GREEN}" stroke-width="2.5"/>`}`;
    tip.innerHTML = `${esc(axis('x'))}: <b>${fmt(q.x)}</b><br>${esc(axis('y'))}: <b>${fmt(q.y)}</b><br>${T.v}: <b>${fmt(q.v)}</b><br>${T.gforce}: <b>${fmt(q.g)}</b>`; place(tip, X * k, Y * k, b);
  };
}
function hoverParts({ s, m, yB }, d) { // at any x: the total and what each curve adds to it
  const svg = $('.plot svg'), tip = $('.tip'), cross = svg.querySelector('.cross'), W = svg.viewBox.baseVal.width, top = Math.max(...S.points.map(p => Math.abs(p[1])));
  svg.onpointerleave = () => { tip.classList.remove('on'); cross.innerHTML = ''; };
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect(), k = b.width / W, x = Math.max(d.lo, Math.min(d.hi, s.x0 + ((e.clientX - b.left) / k - m.l) / (W - m.l - m.r) * (s.x1 - s.x0))), y = d.main(x), X = s.sx(x), V = d.parts.map(c => c.f(x)), dot = (v, c) => Number.isFinite(v) ? `<circle cx="${X}" cy="${s.sy(v)}" r="4.5" fill="#fff" stroke="${c}" stroke-width="2.5"/>` : ''; if (!Number.isFinite(y)) return svg.onpointerleave();
    cross.innerHTML = `<line class="c-cross" x1="${X}" x2="${X}" y1="${m.t}" y2="${yB}"/>${V.map((v, i) => dot(v, PART[i])).join('')}${dot(y, RED)}`;
    tip.innerHTML = `${esc(d.xName)}: <b>${fmt(x)}</b><br>${d.total}: <b>${fmt(y)}</b>${d.parts.map((c, i) => { const p = shareOf(V[i], y, top); return `<br><i style="background:${PART[i]}"></i>${c.name}: <b>${fmt(V[i])}</b>${p && ` (${p})`}`; }).join('')}`; place(tip, X * k, s.sy(y) * k, b);
  };
}
function hover(s, m, r) {
  const svg = $('.plot svg'), tip = $('.tip'), cross = svg.querySelector('.cross'), [, , W, H] = svg.getAttribute('viewBox').split(' ').map(Number);
  const all = [...S.points.map((p, i) => [...p, ...S.where[i]]), ...S.out], off = () => { tip.classList.remove('on'); cross.innerHTML = ''; near = null; svg.style.cursor = ''; }; let near = null; // the point under the pointer: a click leaves it out, or brings it back
  svg.onpointerleave = off; svg.onclick = () => { if (near) toggle(near[2], near[3]); };
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect(), k = b.width / W, mx = (e.clientX - b.left) / k, my = (e.clientY - b.top) / k; let best = 0, bd = 1e9;
    all.forEach((p, i) => { const d = Math.abs(s.sx(p[0]) - mx) + .15 * Math.abs(s.sy(p[1]) - my); if (d < bd) { bd = d; best = i; } });
    const p = all[best], away = best >= S.points.length, yhat = away ? BY_ID[r.id].f(p[0], r.p) : r.pred[best], x = s.sx(p[0]), y = s.sy(yhat);
    near = e.pointerType === 'mouse' && Math.hypot(x - mx, s.sy(p[1]) - my) < 14 ? p : null; svg.style.cursor = near ? 'pointer' : '';
    cross.innerHTML = `<line class="c-cross" x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}"/><circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="${RED}" stroke-width="2.5"/>`;
    tip.innerHTML = `${esc(axis('x'))}: <b>${fmt(p[0])}</b><br>${t().obs}: <b>${fmt(p[1])}</b><br>${t().pred}: <b>${fmt(yhat)}</b>${near ? `<br>${away ? t().tapput : t().taptake}` : away ? `<br>${t().left}` : ''}`; place(tip, x * k, y * k, b);
  };
}
const TOP = 3; // the list opens with the best ones; the others stay in the page for the printed report
function rankTable() {
  const T = t(), full = S.cmp.length >= CMP.length, n = S.res.ranked.length, extra = n > TOP, away = extra && !S.more;
  return `<div class="rank-head"><h2>${T.models}</h2><label class="field"><span>${T.use}</span><select id="use">${Object.keys(USES).map(k => `<option value="${k}"${k === S.use ? ' selected' : ''}>${T.uses[k]} (${[...MODELS.map(m => m.id), ...S.sums].filter(id => USES[k](BY_ID[id])).length})</option>`).join('')}</select></label><p>${T.order}. ${T.cmphelp}</p></div><div class="scroll"><table class="t rank"><thead><tr><th scope="col"><span class="sr">#</span></th><th scope="col" class="l">${T.model}</th><th scope="col" class="opt2">${T.r2a}</th><th scope="col" class="opt">${T.aicc}</th><th scope="col">${T.delta}</th><th scope="col">${T.cmp}</th></tr></thead><tbody>${S.res.ranked.map(r => {
    const on = r.id === S.sel, ck = S.cmp.includes(r.id);
    return `<tr data-id="${r.id}" aria-selected="${on}"${away && r.place > TOP && !on && !ck ? ' class="away"' : ''}><td>${r.place}</td><th scope="row" class="l"><button type="button" aria-pressed="${on}">${name(r.id)}${r.flags.length ? `<span class="note">${T.care}</span>` : ''}</button></th><td class="opt2">${fixed(r.r2adj, 4)}</td><td class="opt">${fixed(r.aicc, 1)}</td><td>${r.delta ? fixed(r.delta, 1) : '0'}</td><td><input type="checkbox" aria-label="${esc(T.cmpone(name(r.id)))}"${ck ? ' checked' : ''}${on || (full && !ck) ? ' disabled' : ''}></td></tr>`;
  }).join('')}</tbody></table></div>${extra ? `<button type="button" class="link" id="more" aria-expanded="${S.more}">${S.more ? T.less(TOP) : T.more(n)}</button>` : ''}${S.res.rest.length ? `<details class="all${away ? ' away' : ''}"><summary>${T.out} (${S.res.rest.length})</summary><ul>${S.res.rest.map(r => `<li><b>${name(r.id)}</b>: ${T.reason[r.reason ?? 'n']}</li>`).join('')}</ul></details>` : ''}`;
}
function detail() {
  const T = t(), r = get(S.sel), x = TEXT[r.id], l = li(), num = (v, d) => `<td>${fmt(v, d)}</td>`, tiny = 1e-6 * Math.max(...S.points.map(p => Math.abs(p[1]))); // below this a residual is rounding, shown as 0
  return `<h2>${name(r.id)}</h2><p>${x.d[l]}${r.twins.length ? ' ' + T.twin(r.twins.map(name).join(', ')) : ''}</p>${r.flags.map(f => `<p class="warn">${T.flag[f]}</p>`).join('')}
  <div class="eq"><div class="scroll" tabindex="0" role="region" aria-label="y, ${name(r.id)}">${mathml(x.tex, true)}</div><button type="button" class="btn ghost" id="latex">${T.latex}</button></div>
  <div class="seg main" role="group" aria-label="${FORCE[S.lang].view}">${['forces', 'calc', 'proj', 'fit'].map(v => `<button type="button" data-view="${v}" aria-pressed="${v === S.view}">${v === 'calc' ? CALC[S.lang].tab : v === 'proj' ? PROJ[S.lang].tab : FORCE[S.lang][v]}</button>`).join('')}</div>
  ${S.view === 'forces' ? forcesPart(ctx()) : S.view === 'calc' ? calcPart(calcCtx()) : S.view === 'proj' ? projPart(projCtx()) : fitPart(r, x, l, num, tiny)}`;
}
function fitPart(r, x, l, num, tiny) {
  const T = t(), q = r.chi === null ? null : r.pred.every(v => v > 0) ? (r.qm <= r.chi ? 'yes' : 'no') : 'na';
  return `<div class="part"><h3>${T.params}</h3><div class="scroll"><table class="t pars" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col" class="l">${T.par}</th><th role="columnheader" scope="col">${T.est}</th><th role="columnheader" scope="col">${T.se}</th><th role="columnheader" scope="col">${T.ci}</th><th role="columnheader" scope="col">${T.pv}</th></tr></thead><tbody role="rowgroup">${x.p.map((p, i) => `<tr role="row"><th role="rowheader" scope="row" class="l par"><span>${sym(p[0])}<span>${meaning(r.id, r.p, i)[l]}</span></span></th><td role="cell"><b>${fmt(r.p[i], 5)}</b></td>${r.se?.[i] === null ? `<td role="cell">${FORCE[S.lang].fixed}</td><td role="cell"></td><td role="cell"></td>` : r.se ? `<td role="cell">${fmt(r.se[i], 3)}</td><td role="cell">${fmt(r.lo[i])} ; ${fmt(r.hi[i])}</td><td role="cell">${pval(r.pv[i])}</td>` : '<td role="cell"></td><td role="cell"></td><td role="cell"></td>'}</tr>`).join('')}</tbody></table></div></div>
  <div class="part"><h3>${T.stats}</h3><dl class="stats">${[['r2adj', r2(r.r2adj)], ['r2', r2(r.r2)], ['rmse', fmt(r.rmse)], ['sse', fmt(r.sse)], ['aicc', fixed(r.aicc, 2)], ['bic', fixed(r.bic, 2)], ['n', r.n], ['np', r.np], ['qm', fmt(r.qm)], ['chi', fmt(r.chi)]].map(([k, v]) => `<div><dt>${T.st[k]}</dt><dd>${v}</dd></div>`).join('')}</dl>${q ? `<p class="small">${T.qm[q]}</p>` : ''}</div>
  <figure class="part"><h3>${T.resid}</h3><div class="rplot"></div><figcaption class="small">${T.residd}</figcaption></figure>
  <div class="part"><h3>${T.table}</h3><div class="obs" tabindex="0" role="region" aria-label="${T.table}"><table class="t"><thead><tr><th scope="col">${esc(axis('x'))}</th><th scope="col">${T.obs}</th><th scope="col">${T.pred}</th><th scope="col">${T.res}</th><th scope="col"><span class="sr">${T.state}</span></th></tr></thead><tbody>${[...S.points.map((p, i) => [p, r.pred[i], S.where[i], false]), ...S.out.map(p => [p, BY_ID[r.id].f(p[0], r.p), [p[2], p[3]], true])].map(([p, v, at, off]) => `<tr${off ? ' class="off"' : ''}>${num(p[0])}${num(p[1])}${num(v)}${num(Math.abs(p[1] - v) < tiny ? 0 : p[1] - v, 3)}<td><button type="button" class="link" data-cell="${at}" aria-label="${esc((off ? T.putone : T.takeone)(tick(p[0])))}">${off ? T.put : T.take}</button></td></tr>`).join('')}</tbody></table></div></div>
  ${x.r.length ? `<div class="refs"><h3>${T.ref}</h3>${x.r.map(q => `<p>${esc(q)}</p>`).join('')}</div>` : ''}`;
}
function render(first) {
  const el = $('#one'), T = t(), h = many() ? 'h2' : 'h1'; $('#result').classList.remove('busy'); if (!many()) compared?.hide(); $('#gen').disabled = !(source ?? S).res; el.classList.toggle('all', over()); saves(); menu();
  const say = (title, p) => { el.innerHTML = `${each()}<div class="blank"><${h}>${title}</${h}><p>${p}</p></div>`; };
  if (S.res && S.state !== 'fail') {
    el.innerHTML = `${each()}<div class="head">${headline()}</div><div class="brief" role="group" aria-label="${PROJ[S.lang].brief}"></div><div class="top"><figure><p class="lead2"></p><div class="views"><div class="zoom" hidden></div><button type="button" class="btn ghost" id="split" hidden></button></div><div class="plot"></div><ul class="legend"></ul><div class="bands" hidden></div><div class="shares" hidden></div><fieldset class="pts" hidden></fieldset><div class="range"></div></figure><div class="ranking"><section class="sum" aria-label="${T.sum.h}">${sumBox()}</section><div class="list">${rankTable()}</div></div><section class="detail">${detail()}</section></div>`; drawSum(); drawRange(); drawChart(first); drawDetail(); drawCheck(); drawBrief();
  } else if (S.state === 'busy') el.innerHTML = `${each()}<div aria-busy="true"><${h}>${T.working}</${h}><div class="meter"><i style="transform:scaleX(0)"></i></div><div class="top skel"><i style="height:420px"></i><i style="height:420px"></i></div></div>`;
  else if (S.state === 'few') say(T.few, T.fewd(S.points.length)); else if (S.state === 'flat') say(T.flat, T.flatd); else if (S.state === 'fail') say(T.fail, T.faild); else say(T.empty, T.emptyd);
  if (over()) compared?.overlay();
}
// The range of the analysis: that of the data, unless the person extends or shortens it (the workbook's "%" cells).
function drawRange(bad = '') {
  const T = FORCE[S.lang], [lo, hi] = span(), xs = S.points.map(p => p[0]), own = S.lo !== null || S.hi !== null, id = document.activeElement?.id;
  $('.lead2').innerHTML = S.view === 'forces' ? (S.sel === leader().id ? '' : `<b>${name(S.sel)}.</b> `) + lead(ctx()) : ''; $('.lead2').hidden = S.view !== 'forces';
  $('.range').innerHTML = `<fieldset><legend>${T.range} (${esc(axis('x'))})</legend><span><label>${T.from} <input id="r-lo" inputmode="decimal" autocomplete="off" value="${esc(cellText(+lo.toPrecision(8)))}"></label><label>${T.till} <input id="r-hi" inputmode="decimal" autocomplete="off" value="${esc(cellText(+hi.toPrecision(8)))}"></label></span>${own ? `<button type="button" class="link" id="r-reset">${T.reset}</button>` : ''}</fieldset><p class="small" role="status">${bad || (lo < Math.min(...xs) || hi > Math.max(...xs) ? T.beyond : '')}</p>`;
  if (id?.startsWith('r-')) ($(`#${id}`) ?? $('#r-hi')).focus({ preventScroll: true });
}
function setRange() {
  const lo = number($('#r-lo').value), hi = number($('#r-hi').value), xs = S.points.map(p => p[0]), a = Math.min(...xs), b = Math.max(...xs), same = (u, v) => Math.abs(u - v) < 1e-7 * (b - a);
  if (!(lo < hi)) { $('.range .small').textContent = FORCE[S.lang].badrange; return; }
  S.lo = same(lo, a) ? null : lo; S.hi = same(hi, b) ? null : hi; S.cut = null; drawRange(); drawChart(); showDetail();
}
function pick(id) { // keeps the page where it is and the focus on the chosen row
  if (id === S.sel) return; S.sel = id; if (BY_ID[id].sum || S.found?.id === id) { S.tried = id; S.note = ''; } S.zoom = null; S.cmp = S.cmp.filter(c => c !== id);
  drawList(); drawRange(); drawChart(); showDetail(); drawBrief(); $(`tr[data-id=${id}] button`).focus({ preventScroll: true });
}

/* output */
const toast = (m, ms = 2600) => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); };
const copy = s => navigator.clipboard.writeText(s).then(() => toast(t().copied), () => toast(t().nocopy));
function save(blob, file) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const file = () => over() ? compared.overFile() : `ppfm-${S.sel}${splits() ? '-' + t().parts.file : showing() ? '-' + { pt: 'forcas', en: 'forces', es: 'fuerzas' }[S.lang] : ''}`;
const figure = () => over() ? compared.overFigure() : splits() ? partsChart({ ...partsData(), W: 900, H: 640 }, true).svg : showing() ? forceChart({ ...forceData(), W: 900, H: 780 }, true).svg : paperChart(chartData());
function savePng(svg, to) {
  const img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  img.onload = () => { const c = document.createElement('canvas'); c.width = 3200; c.height = Math.round(3200 * img.height / img.width); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(b => save(b, to)); };
  img.src = url;
}
function csvText(rows) { // semicolon and decimal comma in Portuguese and Spanish, as Excel expects there
  const en = S.lang === 'en', q = v => v === null || v === undefined ? '' : typeof v === 'number' ? (en ? String(v) : String(v).replace('.', ',')) : `"${(/^[=+\-@]/.test(v) ? "'" : '') + v.replace(/"/g, '""')}"`;
  return '\ufeff' + rows.map(a => a.map(q).join(en ? ',' : ';')).join('\r\n');
}
function csv() {
  if (over()) return csvText(compared.overRows());
  const T = t(), r = get(S.sel), l = li(), plain = s => s.replace(/[_{}]/g, '');
  const rows = showing() ? forceRows(ctx()) : [['#', T.model, T.st.np, T.st.r2, T.st.r2adj, T.st.sse, T.st.rmse, T.st.aicc, T.delta, T.st.bic, T.st.qm, T.st.chi], ...S.res.ranked.map(m => [m.place, name(m.id), m.np, m.r2, m.r2adj, m.sse, m.rmse, m.aicc, m.delta, m.bic, m.qm, m.chi]), [],
    [T.model, T.par, '', T.est, T.se, `${T.ci} (1)`, `${T.ci} (2)`, T.pv], ...S.res.ranked.flatMap(m => TEXT[m.id].p.map((p, i) => [name(m.id), plain(p[0]), meaning(m.id, m.p, i)[l], m.p[i], m.se?.[i], m.lo?.[i], m.hi?.[i], m.pv?.[i]])), [],
    [name(r.id)], [axis('x'), axis('y'), T.pred, T.res], ...S.points.map((p, i) => [p[0], p[1], r.pred[i], p[1] - r.pred[i]])];
  if (splits()) rows.push(...partsRows());
  return csvText(rows);
}
// Excel file with everything in sheets: numbers as numbers, whatever the language of Excel.
async function xlsx() {
  const T = t(), N = T.names, r = get(S.sel), m = BY_ID[r.id], l = li(), X = axis('x'), Y = axis('y'), strip = s => s.replace(/[_{}]/g, ''), lim = (v, w) => w === null ? [null, null] : [v - w, v + w], ci = k => [`${k} (1)`, `${k} (2)`], [lo, hi] = span(), C = calcSheets(calcCtx(), name(r.id)), test = many() ? compared?.table() : null, ok = v => Number.isFinite(v) ? v : null;
  const sheets = [
    { name: N.data, rows: [[X, Y, `${T.pred} (${name(r.id)})`, T.res, T.state], ...S.points.map((p, i) => [p[0], p[1], r.pred[i], p[1] - r.pred[i], T.isin]), ...S.out.map(p => [p[0], p[1], null, null, T.left])] },
    ...(S.names.length > 1 ? [{ name: N.table, rows: [[X, ...S.names.map((_, j) => label(j))], ...S.rows.filter(q => q.some(c => c.trim())).map(q => q.map((c, j) => gone(q, j) ? `(${c})` : Number.isFinite(number(c)) ? number(c) : c))] }] : []),
    ...(test ? [{ name: N.compare, rows: test, heads: [0] }] : []),
    { name: N.models, rows: [['#', T.model, T.st.np, T.st.r2, T.st.r2adj, T.st.sse, T.st.rmse, T.st.aicc, T.delta, T.st.bic, T.st.qm, T.st.chi], ...S.res.ranked.map(q => [q.place, name(q.id), q.np, q.r2, q.r2adj, q.sse, q.rmse, q.aicc, q.delta, q.bic, q.qm, q.chi])] },
    { name: N.pars, rows: [[T.model, T.par, '', T.est, T.se, ...ci(T.ci), T.pv], ...S.res.ranked.flatMap(q => TEXT[q.id].p.map((p, i) => [name(q.id), strip(p[0]), meaning(q.id, q.p, i)[l], q.p[i], q.se?.[i], q.lo?.[i], q.hi?.[i], q.pv?.[i]]))] },
    { name: N.curve, rows: [[X, `${Y} (${name(r.id)})`, ...ci(T.ci95), ...ci(T.pi95)], ...Array.from({ length: 201 }, (_, i) => { const v = valueAt(m, r, lo + (hi - lo) * i / 200); return [v.x, ok(v.y), ...lim(v.y, v.mean), ...lim(v.y, v.one)]; })] },
    { name: N.growth, ...C.table }, { name: N.calc, ...C.calc }, ...(projection().bad ? [] : [{ name: PROJ[S.lang].to, ...projSheet(projCtx()) }]), ...(analyse(r) ? [{ name: N.forces, rows: forceRows(ctx()), heads: [0] }] : []),
  ];
  save(await (await import('./planilha.js')).write(sheets), `ppfm-${S.sel}.xlsx`);
}
const b64 = { enc: s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec: s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))) };
const ACTIONS = {
  png: () => savePng(figure(), `${file()}.png`), svg: () => save(new Blob([figure()], { type: 'image/svg+xml' }), `${file()}.svg`), csv: () => save(new Blob([csv()], { type: 'text/csv;charset=utf-8' }), over() || showing() ? `${file()}.csv` : 'ppfm.csv'), print: () => window.print(),
  xlsx, link: () => copy(`${location.origin}${location.pathname}?lang=${S.lang}#d=${b64.enc(JSON.stringify({ x: S.x, y: S.names.length > 1 ? S.names : S.names[0], g: S.gen ?? undefined, s: S.sums.length ? S.sums : undefined, u: S.use === 'all' ? undefined : S.use, e: extras(), ...(S.names.length > 1 || kept().f ? { o: S.on, i: S.all ? undefined : 1, f: kept().f, r: kept().rows.map(r => r.map(c => Number.isFinite(number(c)) ? number(c) : null)) } : { p: S.points.flat() }) }))}`),
};

/* language and events */
function setLang(l, redraw = true) {
  const was = en(); S.lang = l; for (const rows of [S.rows, source?.back[0], undo?.[0]]) rows?.forEach(r => r.forEach((c, j) => { r[j] = rewrite(c, was, en()); })); for (const k of ['at', 'aim']) if (!Number.isNaN(parse(S.proj[k], was))) S.proj[k] = rewrite(S.proj[k], was, en()); // the numbers already in the table change their decimal mark too
  try { localStorage.setItem('ppfm-lang', l); } catch { /* not kept in private mode */ }
  const T = t(); document.documentElement.lang = locale(); document.title = T.title; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = e.dataset.t.split('.').reduce((o, k) => o[k], T); });
  $('#langs').setAttribute('aria-label', T.lang); document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l)); $('#dl').textContent = T.dl; $('#a11y').href = 'acessibilidade.html' + (l === 'pt' ? '' : '#' + l);
  $('#xname').placeholder = 'x'; $('#xname').setAttribute('aria-label', T.xname); for (const k of ['x', 'y']) { $(`#unit-${k}`).setAttribute('aria-label', PROJ[l]['u' + k]); } $('#units legend').textContent = PROJ[l].units;
  const ex = $('#examples').value; $('#examples').innerHTML = `<option value="">${T.choose}</option>` + EXAMPLES.map(([k, d], i) => study(k) ? '' : `<option value="${i}">${k === 'thesis' ? T.sexes : T.sheet(k, d.length)}</option>`).join('') + `<optgroup label="${T.paper}">${EXAMPLES.map(([k], i) => study(k) ? `<option value="${i}">${T.study[k].n}</option>` : '').join('')}</optgroup>`; $('#examples').value = ex;
  menu();
  if (redraw) { drawHead(); drawRows(); count(); render(); if (many() && compared) together(); }
}
function menu() { const T = t(), G = over() ? { csvd: T.alld } : S.view === 'forces' ? { pngd: FORCE[S.lang].pngd, csvd: FORCE[S.lang].csvd } : {}; if (!over() && S.res && splits()) G.pngd = t().parts.pngd; $('#menu').innerHTML = ['png', 'svg', 'xlsx', 'csv', 'print', 'link'].map(k => `<button type="button" data-do="${k}"><b>${T[k]}</b><span>${G[k + 'd'] ?? T[k + 'd']}</span></button>`).join(''); }
const openExample = i => { const [k, d, id, names] = EXAMPLES[i], T = t(); load(d.map(p => p.map(cellText)), ...(study(k) ? [T.study[k].x, T.study[k].g ?? T.study[k].y, k] : names ? [T.age, names.map(n => T.sex[n]), k] : [])); S.sel = [id].flat()[0]; }; // opens on the model of the author's sheet
$('#langs').onclick = e => { const l = e.target.dataset.lang; if (l) setLang(l); };
$('#examples').onchange = e => { if (e.target.value) openExample(+e.target.value); };
$('#clear').onclick = () => { const old = snap(); $('#examples').value = ''; load([]); $('#rows input').focus(); undo = old; };
/* a file from the computer: straight to the table when it has only two columns of numbers, otherwise the person chooses them */
let sheets = [], fileName = '';
const typed = v => typeof v === 'number' ? cellText(v) : String(v ?? '');
function take(rows, a, L) { // a: the column of x; L: those of y
  const num = v => typeof v === 'number', from = rows.findIndex(r => num(r[a.i]) && L.some(q => num(r[q.i]))), d = from < 0 ? [] : rows.slice(from).map(r => [a, ...L].map(q => typed(r[q.i]))).filter(r => r.some(c => c.trim()));
  $('#examples').value = ''; undo = null; load(d, a.name.slice(0, 40), L.map(q => q.name.slice(0, 40))); toast(t().file.got(d.length, fileName));
}
function dated(rows) { // a column of dates written as text: in the number Excel uses for them, so that it can be x
  const w = Math.max(0, ...rows.map(r => r.length)), out = rows.map(r => r.slice());
  for (let c = 0; c < w; c++) { const I = rows.flatMap((r, i) => typeof r[c] === 'string' && dates([r[c]]) ? [i] : []), D = I.length > 2 && dates(I.map(i => rows[i][c]), en()); if (D) I.forEach((i, k) => { out[i][c] = D[k]; }); }
  return out;
}
async function showSheet(i, first) {
  const T = t().file, { columns } = await import('./planilha.js'), rows = dated(await sheets[i].rows()), cols = columns(rows), from = cols.length > 2 && rows.filter(r => typeof r[cols[0].i] === 'number').every((r, k) => r[cols[0].i] === k + 1) && !cols[0].name ? 1 : 0; // a first column with no name that only numbers the rows is not x
  if (first && sheets.length === 1 && cols.length === 2) return take(rows, cols[0], [cols[1]]);
  const say = c => `${esc(c.name || T.col(c.letter))} (${c.name ? c.letter + ', ' : ''}${T.n(c.n)})`;
  $('#file-sheet').innerHTML = sheets.map((s, k) => `<option value="${k}"${k === i ? ' selected' : ''}>${esc(s.name)}</option>`).join(''); $('#file-sheet').parentElement.hidden = sheets.length < 2;
  $('#file-x').innerHTML = cols.map((c, k) => `<option value="${k}"${k === from ? ' selected' : ''}>${say(c)}</option>`).join(''); $('#file-y').innerHTML = cols.map((c, k) => `<label><input type="checkbox" value="${k}"${k === from + 1 ? ' checked' : ''}>${say(c)}</label>`).join('');
  const ok = cols.length > 1; $('#file-cols').hidden = !ok; $('#file-bad').textContent = ok ? '' : T.none; showSheet.now = { rows, cols }; fileReady(); if (!$('#file-box').open) $('#file-box').showModal();
}
const chosenY = () => [...$('#file-y').querySelectorAll('input:checked:not(:disabled)')].map(e => showSheet.now.cols[e.value]);
function fileReady() { for (const e of $('#file-y').querySelectorAll('input')) e.disabled = e.value === $('#file-x').value; $('#file-go').disabled = $('#file-cols').hidden || !chosenY().length; } // the column of x cannot be a y too
async function openFile(f) {
  if (!f) return; fileName = f.name;
  try {
    const F = await import('./planilha.js'); sheets = await F.open(f, parse); let at = 0;
    for (let i = 0; i < Math.min(sheets.length, 30); i++) if (F.columns(dated(await sheets[i].rows())).length > 1) { at = i; break; } // the first sheet with data
    if (!sheets.length) throw Error('empty'); await showSheet(at, true);
  } catch (e) { toast(t().file[e.message === 'xls' ? 'xls' : 'bad'], 6000); }
}
$('#open').onclick = () => $('#file').click();
$('#file').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
$('#file-sheet').onchange = e => showSheet(+e.target.value);
$('#file-cols').onchange = fileReady;
$('#file-all').onclick = () => { $('#file-y').querySelectorAll('input').forEach((e, k) => { e.checked = k < MAXY; }); fileReady(); };
$('#file-no').onclick = () => $('#file-box').close();
$('#file-box form').onsubmit = () => { const { rows, cols } = showSheet.now, L = chosenY(); if (L.length) take(rows, cols[$('#file-x').value], L.slice(0, MAXY)); };
const pane = $('.data'); pane.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); pane.classList.add('drop'); } }); pane.addEventListener('dragleave', e => { if (!pane.contains(e.relatedTarget)) pane.classList.remove('drop'); });
pane.addEventListener('drop', e => { pane.classList.remove('drop'); if (e.dataTransfer.files[0]) { e.preventDefault(); openFile(e.dataTransfer.files[0]); } });
/* test data: drawn from a fitted model; the fit and the data they came from are kept, to draw again or go back */
$('#gen').onclick = () => {
  const { res, sel, points } = source ?? S, xs = points.map(p => p[0]);
  $('#gen-model').innerHTML = res.ranked.map(r => `<option value="${r.id}"${r.id === sel ? ' selected' : ''}>${name(r.id)}</option>`).join('');
  $('#gen-lo').value = cellText(source?.lo ?? Math.min(...xs)); $('#gen-hi').value = cellText(source?.hi ?? Math.max(...xs)); $('#gen-bad').textContent = ''; $('#gen-box').showModal();
};
$('#gen-no').onclick = () => $('#gen-box').close();
$('#gen-box form').onsubmit = e => {
  const from = source ?? { res: S.res, points: S.points, back: snap() }, id = $('#gen-model').value, [lo, hi, n, noise] = ['lo', 'hi', 'n', 'noise'].map(k => number($(`#gen-${k}`).value)), r = from.res.ranked.find(q => q.id === id);
  const bad = !(hi > lo) ? 'range' : !(Number.isInteger(n) && n >= MIN && n <= MAX) ? 'n' : !(noise >= 0 && noise <= 100) ? 'noise' : null, pts = bad ? [] : generate(curve(r), lo, hi, n, noise);
  if (bad || pts.length < MIN) { e.preventDefault(); $('#gen-bad').textContent = t().genbad[bad ?? 'none']; return $(`#gen-${{ range: 'hi', none: 'lo' }[bad ?? 'none'] ?? bad}`).focus(); }
  $('#examples').value = ''; undo = null; load(pts.map(p => p.map(cellText)), S.x, S.names[S.on], id); source = { ...from, sel: id, lo, hi }; $('#ungen').hidden = false;
};
$('#ungen').onclick = () => { load(...source.back); $('#gen').focus(); };
let undo = null; // Ctrl+Z right after clearing brings the data back
document.addEventListener('keydown', e => { if (undo && (e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); const u = undo; undo = null; load(...u); } });
$('#menu').onclick = e => { const b = e.target.closest('[data-do]'); if (b) { $('#menu').hidePopover(); ACTIONS[b.dataset.do](); } };
const renamed = () => { if (S.state === 'ok') { drawRange(); drawChart(); showDetail(); drawBrief(); } };
$('#units').oninput = e => { const k = e.target.dataset.unit; S.unit[k] = e.target.value; keep(); if (S.state === 'ok') { showDetail(); drawBrief(); } };
$('#check').onclick = e => {
  const { see, out, days } = e.target.dataset; if (days) return toDays(); if (out) { toggle(...out.split(',').map(Number)); return $('#count').scrollIntoView({ block: 'nearest' }); } if (!see) return;
  const [i, j] = see.split(','), cell = $(`#rows input[data-r="${i}"][data-c="${j}"]`); cell?.scrollIntoView({ block: 'center', inline: 'nearest' }); cell?.focus({ preventScroll: true }); cell?.select();
};
$('#xname').oninput = e => { S.x = e.target.value; renamed(); }; $('#xname').onchange = () => { keep(); widths(); if (many()) together(); };
const head = $('.grid thead');
head.addEventListener('input', e => { const j = e.target.dataset.y; if (j) { S.names[j] = e.target.value; undo = null; if (+j === S.on) renamed(); } });
head.addEventListener('change', e => { const j = e.target.dataset.y; if (j) { S.over = false; widths(); drawRows(); changed(0); } }); // the name decides which columns are the same treatment
head.addEventListener('click', e => { const j = e.target.dataset.drop; if (j) dropColumn(+j); });
$('.grid').addEventListener('focusin', e => { const { c, y } = e.target.dataset; if (y) S.at = +y; else if (c > 0) S.at = c - 1; });
function addColumn(at, value) { // at: its place
  undo = null; S.names.splice(at, 0, value); S.rows.forEach(r => cut(r, at + 1, 0, '')); if (S.on >= at) S.on++; S.at = at; drawHead(); drawRows(); changed(0); const i = $(`[data-y="${at}"]`); i.focus(); i.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function dropColumn(j) {
  const old = snap(); S.over = false; S.names.splice(j, 1); S.rows.forEach(r => cut(r, j + 1, 1)); if (S.on > j || S.on >= S.names.length) S.on = Math.max(0, S.on - 1); S.at = Math.min(j, S.names.length - 1); drawHead(); drawRows(); changed(0); undo = old; $(`[data-y="${S.at}"]`).focus();
}
$('#addy').onclick = () => addColumn(S.names.length, '');
$('#rep').onclick = () => { // one more plot of the treatment the person was in
  const k = label(S.at), same = S.names.flatMap((_, j) => label(j).toLowerCase() === k.toLowerCase() ? [j] : []); same.forEach(j => { S.names[j] ||= k; }); addColumn(same.at(-1) + 1, S.names[S.at]); $(`#rows input[data-r="0"][data-c="${S.at + 1}"]`).focus();
};
$('#rows').addEventListener('click', e => { const i = e.target.dataset.off; if (i !== undefined) toggle(+i); });
$('#count').onclick = e => { if (e.target.id !== 'keepall') return; S.rows.forEach(r => { delete r.off; }); drawRows(); changed(0, true); };
$('#rows').addEventListener('input', e => {
  const { r, c } = e.target.dataset, v = e.target.value; undo = null; S.rows[r][c] = v; S.over = false;
  v.trim() && Number.isNaN(number(v)) ? e.target.setAttribute('aria-invalid', 'true') : e.target.removeAttribute('aria-invalid');
  if (+r === S.rows.length - 1 && S.rows.length < MAX) { S.rows.push(blank()); $('#rows').insertAdjacentHTML('beforeend', rowHTML(S.rows.at(-1), S.rows.length - 1)); }
  changed();
});
$('#rows').addEventListener('keydown', e => {
  const d = { Enter: 1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
  const n = $(`#rows input[data-r="${+e.target.dataset.r + d}"][data-c="${e.target.dataset.c}"]`); if (n) { e.preventDefault(); n.focus(); n.select(); }
});
document.querySelector('.grid').addEventListener('paste', e => {
  const g = pasted(cells(e.clipboardData.getData('text')), en()); if (g.length < 2 && (g[0]?.length ?? 0) < 2) return;
  e.preventDefault(); undo = null;
  const r = +(e.target.dataset.r ?? 0), wide = g.some(q => q.length > 1), text = v => !!v && Number.isNaN(number(v)), first = g[0]; let c = +(e.target.dataset.c ?? (e.target.dataset.y === undefined ? 0 : +e.target.dataset.y + 1));
  if (wide && c < 2) c = 0; // the whole table; from the 2nd y on, the columns go where they are pasted
  const names = g.length > 1 && (first.every(text) || (first.length > 2 && (text(first[0]) || (!first[0] && first.some(text))))) ? g.shift() : null; // treatments may be named by numbers, such as doses
  if (wide && !c && r === 0) { S.rows = []; S.names = ['']; S.on = S.at = 0; S.all = true; S.gen = source = S.sel = S.lo = S.hi = S.cut = S.zoom = S.tried = S.want = S.found = null; S.cmp = []; S.sums = []; S.note = ''; S.pts = {}; S.split = false; restore(); $('#ungen').hidden = true; compared?.reset(); } // a full paste at the top replaces what was there
  const width = Math.max(...g.map(q => q.reduce((n, v, j) => v ? j + 1 : n, 1)), wide ? 2 : 1), K = Math.min(MAXY, Math.max(S.names.length, c + width - 1)); S.over = r + g.length > MAX || (c + width - 1 > MAXY && 'y');
  while (S.names.length < K) S.names.push(''); S.rows.forEach(q => { while (q.length <= K) q.push(''); });
  if (names) { if (!c) S.x = names[0]; for (let j = Math.max(1, c); j <= K && j < c + width; j++) S.names[j - 1] = names[j - c] || (j > Math.max(1, c) ? S.names[j - 2] : ''); $('#xname').value = S.x; } // a blank name after another one: cells merged in Excel over the plots of a treatment
  g.slice(0, MAX - r).forEach((q, i) => { const k = r + i; while (S.rows.length <= k) S.rows.push(blank()); for (let j = 0; j < width && c + j <= K; j++) { S.rows[k][c + j] = q[j] ?? ''; if (S.rows[k].off) S.rows[k].off[c + j] = false; } });
  $('#examples').value = ''; drawHead(); drawRows(); changed(0);
});
$('#result').addEventListener('click', e => {
  if (e.target.id === 'to-check') { $('#check').scrollIntoView({ block: 'center' }); return $('#check button')?.focus({ preventScroll: true }); }
  if (e.target.id === 'rate-png') return savePng(rateChart({ ...rateData(calcCtx()), W: 900, H: 640 }, true).svg, `ppfm-${CALC[S.lang].ratef}.png`);
  if (e.target.id === 'latex') return copy(TEXT[S.sel].tex.replace(/′/g, "'").replace(/″/g, "''"));
  if (e.target.id === 'r-reset') { S.lo = S.hi = S.cut = null; drawRange(); drawChart(); showDetail(); return $('#r-hi').focus({ preventScroll: true }); }
  if (e.target.id === 'sum-go') { if (e.target.getAttribute('aria-busy') !== 'true') addSum(); return; }
  if (e.target.id === 'sum-all') { if (e.target.getAttribute('aria-busy') !== 'true') searchSums(); return; }
  if (e.target.id === 'more') { S.more = !S.more; $('.ranking .list').innerHTML = rankTable(); return $('#more').focus({ preventScroll: true }); }
  if (e.target.id === 'split') { S.split = !S.split; menu(); return drawChart(true); }
  if (e.target.id === 'sum-drop') return dropSums();
  if (e.target.dataset.cell) return toggle(...e.target.dataset.cell.split(',').map(Number));
  const { view, q, mass, zoom, pts, on, all } = e.target.closest('button, input')?.dataset ?? {};
  if (all) return overlaid(true);
  if (on) return turn(+on);
  if (pts) return togglePoints(pts, e.target.checked);
  if (zoom) { S.zoom = +zoom ? +zoom - 1 : null; drawChart(); return $(`[data-zoom="${zoom}"]`).focus({ preventScroll: true }); }
  if (view) { if (view !== S.view) { S.view = view; menu(); drawRange(); drawChart(); showDetail(); $(`[data-view=${view}]`).focus({ preventScroll: true }); } return; }
  if (q || mass) { if (q) S.q = q; else S.mass = mass; const c = ctx(); $('#mech').innerHTML = mechPart(c); drawForces($('.detail'), c, 'mech'); return $(q ? `[data-q=${q}]` : `[data-mass=${mass}]`).focus({ preventScroll: true }); }
  const tr = e.target.closest('.rank tbody tr'); if (!tr) return;
  if (e.target.type === 'checkbox') { const id = tr.dataset.id; S.cmp = e.target.checked ? [...S.cmp, id] : S.cmp.filter(c => c !== id); $('.ranking .list').innerHTML = rankTable(); drawChart(); if (S.view === 'forces') showDetail(); $(`tr[data-id=${id}] input`).focus({ preventScroll: true }); }
  else if (e.target.cellIndex !== 5) pick(tr.dataset.id);
});
$('#result').addEventListener('input', e => { const k = e.target.dataset.calc; if (k && k !== 'base') { S.calc[k] = e.target.value; drawCalc($('.detail'), calcCtx()); if (k === 'part') drawChart(); } });
$('#result').addEventListener('input', e => { const k = e.target.dataset.proj; if (k) { S.proj[k] = e.target.value; keep(); drawProj($('.detail'), projCtx()); drawChart(); drawBrief(); } });
$('#result').addEventListener('input', e => { // how far the action is added
  if (e.target.id !== 'cut') return; const r = analyse(get(S.sel)), i = +e.target.value; S.cut = i >= 3000 ? null : r.G[i].x;
  const c = ctx(); $('#cut-x').innerHTML = fmt(c.cut); e.target.setAttribute('aria-valuetext', `${c.X} = ${plain(c.cut)}`); $('#action').innerHTML = actionPart(c); drawForces($('.detail'), c, 'ke');
});
$('#result').addEventListener('change', e => { const i = e.target.dataset.pair; if (i) { S.pair[i] = e.target.value; S.note = ''; drawSum(); } if (e.target.id === 'r-lo' || e.target.id === 'r-hi') setRange();
  const { band, calc } = e.target.dataset; if (e.target.id === 'use') setUse(e.target.value); if (band) { S.band[band] = e.target.checked; drawChart(); $(`[data-band=${band}]`).focus({ preventScroll: true }); } if (calc === 'base') { S.calc.base = e.target.value; drawCalc($('.detail'), calcCtx()); drawChart(); } });
$('#result').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id?.startsWith('r-') && e.target.tagName === 'INPUT') e.target.blur(); });
const heat = (e, on) => { const id = e.target.closest?.('.rank tbody tr')?.dataset.id, p = id && document.querySelector(`.c-faint[data-id=${id}]`); if (p) p.classList.toggle('hot', on); };
$('#result').addEventListener('pointerover', e => heat(e, true)); $('#result').addEventListener('pointerout', e => heat(e, false));
$('#result').addEventListener('focusin', e => heat(e, true)); $('#result').addEventListener('focusout', e => heat(e, false));
let width = innerWidth; addEventListener('resize', () => { if (innerWidth !== width && S.res) { width = innerWidth; drawChart(); drawDetail(); if (many()) compared?.draw(); } });

/* "Como usar": the step-by-step guide, loaded when asked for */
$('#howto')?.addEventListener('click', () => import('./guide.js').then(g => g.open(S.lang)));

/* start: shared link, then the last data on this device, then an example */
const saved = k => { try { return localStorage.getItem(k); } catch { return null; } };
const ask = new URLSearchParams(location.search).get('lang') ?? saved('ppfm-lang') ?? navigator.language.slice(0, 2);
setLang(LANGS.includes(ask) ? ask : 'en', false);
let start = null; const back = (rows, d) => { if (USES[d.u]) S.use = d.u; for (const [i, j] of Array.isArray(d.f) ? d.f : []) if (rows[i]) (rows[i].off ??= rows[i].map(() => false))[j] = true; return rows; }; // the group of models and the cells left out of the fit
try {
  if (location.hash.startsWith('#d=')) { const d = JSON.parse(b64.dec(location.hash.slice(3))), p = d.p?.map(Number), y = Array.isArray(d.y) ? d.y : String(d.y ?? ''), R = d.r ? d.r.map(r => r.map(v => v === null ? '' : Number(v))) : p.every(Number.isFinite) && Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i], p[2 * i + 1]]); if (R && !R.flat().some(Number.isNaN)) start = [back(R.map(r => r.map(cellText)), d), String(d.x ?? ''), y, d.g, d.s, d.o, !d.i, d.e]; history.replaceState(null, '', location.pathname + location.search); }
  else { const d = JSON.parse(saved(KEY)); if (d?.rows?.length) start = [back(d.rows.map(r => r.map(c => rewrite(String(c ?? ''), d.l === 'en', en()))), d), d.x, d.y, d.g, d.s, d.o, !d.i, d.e]; }
} catch { /* broken link or storage: open the example */ }
if (start) load(...start); else { $('#examples').value = '0'; openExample(0); }
