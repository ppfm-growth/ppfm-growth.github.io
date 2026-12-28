// "1.234,5", "1,234.5", "0,6" and "0.6" are all accepted. In English (en), "1,234" is one thousand and so on; in Portuguese and Spanish it is 1.234.
const THOUSANDS = /^[+-]?[1-9]\d{0,2}(,\d{3})+$/;
export function number(s, en = false) {
  s = String(s).trim().replace(/[\s\u00a0]/g, '').replace('−', '-'); if (!s) return NaN;
  const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = s.split(',').length === 2 && !(en && THOUSANDS.test(s)) ? s.replace(',', '.') : s.replace(/,/g, '');
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN;
}
// Three columns or more with this separator: as many cells in every row, and numbers in all of them but the first.
const several = (lines, sep) => { const g = lines.map(l => l.trim().split(sep)), n = g[0].length; return lines.length > 1 && n > 2 && g.every(r => r.length === n) && g.slice(1).every(r => r.every(c => !c.trim() || !Number.isNaN(number(c)))); };
// Pasted text -> rows of cells. Columns are split by tab, then semicolon, then spaces, then comma.
export function cells(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').filter(l => l.trim()), all = re => lines.filter(l => re.test(l.trim())).length > lines.length / 2;
  const sep = all(/\t/) ? '\t' : all(/;/) ? ';' : all(/^\S+\s+\S+$/) ? /\s+/ : all(/^[^,]+,[^,]+$/) && !all(/^-?\d+,\d+$/) ? ',' : all(/^-?\d+,\d+$/) && lines.length > 1 ? null : several(lines, /\s+/) ? /\s+/ : several(lines, /,/) && !all(/\t/) ? ',' : '\t';
  const edge = sep === '\t' && !lines.every(l => /^\s*\t/.test(l)) ? l => l.replace(/\s+$/, '') : l => l.trim(); // a blank first cell keeps its column, unless the whole column is blank
  return lines.map(l => sep === null ? [l.trim()] : edge(l).split(sep).map(c => c.trim()));
}
// A cell typed in one language, written for another: "2,50" <-> "2.50". The value never changes.
export function rewrite(s, from, to) {
  const v = number(s, from), marks = s.match(/[.,]/g)?.length ?? 0, mark = to ? '.' : ',';
  if (from === to || !marks || Number.isNaN(v)) return s;
  return marks === 1 && !(from && THOUSANDS.test(s.trim())) ? s.replace(/[.,]/, mark) : String(v).replace('.', mark);
}
// Cells pasted into the English page from a sheet with decimal commas: one "0,6" shows that "1,234" beside it is 1.234 too.
export const pasted = (g, en) => en && g.flat().some(c => /^[+-]?\d+,\d+$/.test(c) && !THOUSANDS.test(c)) ? g.map(r => r.map(c => rewrite(c, false, true))) : g;
