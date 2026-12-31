// Several treatments side by side: the kinetic energy of each one, the action (area under it) and the statistical test between them.
// Loaded only when the table has two treatments or more. h, the host (js/app.js): the groups with their points and the helpers of the page.
import { MODELS, BY_ID } from '../engine/models.js';
import { forces } from '../engine/forces.js';
import { actionError, plots, compare, interval } from '../engine/compare.js';
import { actionsChart, esc } from './chart.js';
import { FORCE } from './text.js';

const THESIS = 'https://hdl.handle.net/11449/251758'; // Cassiano (2023), in the repository of Unesp
const TODAY = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll(' de ', ' ').replace('mai.', 'maio'); // as in js/citar.js
const REFS = [`CASSIANO, R. P. O que há de novo para aferir o processo de crescimento? 2023. Tese (Doutorado), Universidade Estadual Paulista, Araçatuba, 2023. Disponível em: <a href="${THESIS}" rel="noopener">${THESIS}</a>. Acesso em: ${TODAY}.`, 'WELCH, B. L. On the comparison of several mean values: an alternative approach. Biometrika, v. 38, n. 3/4, p. 330-336, 1951.', 'HOLM, S. A simple sequentially rejective multiple test procedure. Scandinavian Journal of Statistics, v. 6, n. 2, p. 65-70, 1979.'];
const TEXT = {
  pt: {
    h: 'Comparação das ações', sim: 'Dados simulados a partir das curvas de Cassiano (2023), para demonstração.', real: 'Pesos reais de Cassiano (2023): 28 boxes de cada sexo, com as quatro dietas reunidas.', simn: 'Dados simulados', busy: 'Ajustando as curvas de cada tratamento', fail: 'O cálculo da comparação não terminou. Recarregue a página.',
    few: 'Para comparar as ações, pelo menos dois tratamentos precisam ter 7 pontos ou mais, com 4 valores diferentes de x.', none: 'Nenhum modelo se ajusta a todos os tratamentos. Confira os dados ou acrescente medidas.', apart: X => `Os tratamentos não têm um intervalo de ${X} em comum. Informe o intervalo a comparar.`,
    two: (a, b) => `A ação de ${a} é maior que a de ${b}`, same2: (a, b) => `As ações de ${a} e ${b} não diferem estatisticamente`, more: 'As ações diferem entre os tratamentos', same: 'As ações dos tratamentos não diferem estatisticamente', only: 'Ação de cada tratamento',
    by: (d, p) => `A diferença é de ${d} (p ${p}).`, p: p => `Teste de Welch: p ${p}.`, top: a => `A maior ação é a de ${a}`, all: ', que difere de todos os demais.', but: l => `, que não difere de ${l}.`, some: 'Na comparação entre pares, porém, há tratamentos que diferem.', nopair: 'Na comparação entre pares, com o ajuste de Holm, nenhum par difere.', and: ' e ',
    model: 'Modelo', each: 'Um para cada tratamento', eachd: l => `Modelo de cada tratamento: ${l}.`, given: 'Neste exemplo, o modelo de cada tratamento já vem escolhido, para acompanhar todas as fases dos pontos. Outro pode ser selecionado em Modelo.', eachh: 'Cada tratamento usa o modelo mais indicado para os seus pontos: o de menor AICc, sem aviso no ajuste, entre os da planilha e as combinações da lista.', auto: m => `Automático (${m})`, range: 'Intervalo comparado', from: 'De', till: 'a', reset: 'Usar o intervalo em comum', beyond: 'Parte do intervalo está além dos dados de algum tratamento, onde a curva é uma extrapolação.', bad: 'O início do intervalo precisa ser menor que o fim.',
    ke: 'Energia cinética', chart: 'Energia cinética de cada tratamento. A área sob a curva é a ação.', key: 'A área sob cada curva é a ação do tratamento. O ponto marca a energia cinética máxima.',
    treat: 'Tratamento', n: 'Repetições', action: 'Ação', se: 'Erro-padrão', ci: 'Intervalo de 95%', part: '% da maior', max: 'Energia máxima', at: (X, x) => `em ${X} = ${x}`, letters: 'Ações seguidas da mesma letra não diferem a 5%.',
    pairs: 'Diferença entre os pares', pair: 'Par', dif: 'Diferença', difp: 'Diferença (%)', t: 't', df: 'GL', pv: 'p (Holm)', vs: 'menos', letter: 'Letra', test: 'Teste de Welch', f: 'F', df1: 'GL 1', df2: 'GL 2', p0: 'p',
    infinite: 'Neste intervalo, a velocidade não tem limite em alguma das curvas e a ação é infinita. Inicie o intervalo depois desse ponto.', nose: 'Os dados não permitem calcular o erro-padrão da ação em todos os tratamentos. As ações são apresentadas sem o teste estatístico.',
    single: 'Há uma coluna por tratamento. O teste usa apenas o erro do ajuste das curvas e não inclui a variação entre animais ou parcelas. Para concluir sobre os tratamentos, informe as repetições: uma coluna para cada parcela, com o mesmo nome.', mixed: 'Para o teste usar a variação entre as repetições, cada tratamento precisa de pelo menos duas colunas com o mesmo nome e pontos suficientes. Por enquanto, os pontos de cada tratamento foram reunidos em uma só curva, e o teste usa apenas o erro do ajuste.',
    left: l => `Sem pontos suficientes para a comparação: ${l}.`, warn: l => `Há aviso no ajuste deste modelo em: ${l}. Interprete com cautela.`,
    how: 'Como a comparação é feita', rep: 'O mesmo modelo é ajustado a cada repetição, e cada uma fornece a sua ação. A ação do tratamento é a média das repetições, e o erro-padrão vem da variação entre elas. A curva do gráfico é a média das curvas das repetições.', one: 'O mesmo modelo é ajustado aos pontos de cada tratamento. O erro-padrão da ação é obtido a partir da matriz de covariâncias dos parâmetros (método delta).', welch: 'O teste de Welch compara as ações sem supor variâncias iguais entre os tratamentos. As diferenças entre os pares são testadas pelo t de Welch, com o ajuste de Holm para comparações múltiplas.', choice: 'No modo automático, é usado o modelo com a menor soma de AICc entre os da planilha e as combinações da lista que se ajustam a todos os tratamentos. As curvas acrescentadas ao site podem ser selecionadas em Modelo.', refs: 'Referências',
    png: 'Gráfico em PNG', csv: 'Tabela para Excel', file: 'ppfm-comparacao-das-acoes',
    over: { h: 'Tratamentos sobrepostos', d: m => `As curvas são do modelo ${m}, o mesmo para todos. Para usar outro, altere Modelo, na comparação acima.`, what: 'O que mostrar', y: 'Curva de crescimento', pts: 'Os pontos são os dados, e as linhas são as curvas estimadas.', mean: 'Cada linha é a média das curvas das repetições.', few: l => `Sem curva, por falta de pontos suficientes: ${l}.`, label: n => `${n} de todos os tratamentos, no mesmo gráfico`, file: 'ppfm-tratamentos-sobrepostos', data: 'Dados' },
  },
  en: {
    h: 'Comparison of actions', sim: 'Data simulated from the curves of Cassiano (2023), for demonstration.', real: 'Actual weights from Cassiano (2023): 28 pens of each sex, the four diets pooled.', simn: 'Simulated data', busy: 'Fitting the curves of each treatment', fail: 'The calculation of the comparison did not finish. Reload the page.',
    few: 'To compare actions, at least two treatments need 7 points or more, with 4 different values of x.', none: 'No model fits all the treatments. Check the data or add measurements.', apart: X => `The treatments have no range of ${X} in common. Enter the range to compare.`,
    two: (a, b) => `The action of ${a} is greater than that of ${b}`, same2: (a, b) => `The actions of ${a} and ${b} do not differ statistically`, more: 'The actions differ between treatments', same: 'The actions of the treatments do not differ statistically', only: 'Action of each treatment',
    by: (d, p) => `The difference is ${d} (p ${p}).`, p: p => `Welch's test: p ${p}.`, top: a => `The greatest action is that of ${a}`, all: ', which differs from all the others.', but: l => `, which does not differ from ${l}.`, some: 'In the comparison of pairs, however, some treatments differ.', nopair: "In the comparison of pairs, with Holm's adjustment, no pair differs.", and: ' and ',
    model: 'Model', each: 'One for each treatment', eachd: l => `Model of each treatment: ${l}.`, given: 'In this example, the model of each treatment is already chosen, to follow all the phases of the points. Another one can be selected under Model.', eachh: 'Each treatment uses the model best suited to its own points: the one with the lowest AICc, without a warning about the fit, among those of the workbook and the combinations in the list.', auto: m => `Automatic (${m})`, range: 'Range compared', from: 'From', till: 'to', reset: 'Use the range in common', beyond: 'Part of the range is beyond the data of some treatment, where the curve is an extrapolation.', bad: 'The start of the range must be lower than the end.',
    ke: 'Kinetic energy', chart: 'Kinetic energy of each treatment. The area under the curve is the action.', key: 'The area under each curve is the action of the treatment. The dot marks the maximum kinetic energy.',
    treat: 'Treatment', n: 'Replicates', action: 'Action', se: 'Standard error', ci: '95% interval', part: '% of the greatest', max: 'Maximum energy', at: (X, x) => `at ${X} = ${x}`, letters: 'Actions followed by the same letter do not differ at 5%.',
    pairs: 'Difference between pairs', pair: 'Pair', dif: 'Difference', difp: 'Difference (%)', t: 't', df: 'DF', pv: 'p (Holm)', vs: 'minus', letter: 'Letter', test: "Welch's test", f: 'F', df1: 'DF 1', df2: 'DF 2', p0: 'p',
    infinite: 'In this range, the velocity of one of the curves has no limit and the action is infinite. Start the range after that point.', nose: 'The data do not allow the standard error of the action to be calculated in all treatments. The actions are shown without the statistical test.',
    single: 'There is one column per treatment. The test uses only the error of the curve fit and does not include the variation between animals or plots. To draw conclusions about the treatments, enter the replicates: one column for each plot, with the same name.', mixed: 'For the test to use the variation between replicates, each treatment needs at least two columns with the same name and enough points. For now, the points of each treatment were joined in a single curve, and the test uses only the error of the fit.',
    left: l => `Without enough points for the comparison: ${l}.`, warn: l => `There is a warning about the fit of this model in: ${l}. Interpret with caution.`,
    how: 'How the comparison is made', rep: 'The same model is fitted to each replicate, and each one gives its own action. The action of the treatment is the mean of the replicates, and the standard error comes from the variation between them. The curve on the chart is the mean of the curves of the replicates.', one: 'The same model is fitted to the points of each treatment. The standard error of the action is obtained from the covariance matrix of the parameters (delta method).', welch: "Welch's test compares the actions without assuming equal variances between treatments. The differences between pairs are tested by Welch's t, with Holm's adjustment for multiple comparisons.", choice: 'In automatic mode, the model used is the one with the lowest sum of AICc among those of the workbook and the combinations in the list that fit all the treatments. The curves added on the site can be selected under Model.', refs: 'References',
    png: 'Chart as PNG', csv: 'Table for Excel', file: 'ppfm-comparison-of-actions',
    over: { h: 'Treatments overlaid', d: m => `The curves are those of the ${m} model, the same for all. To use another one, change Model, in the comparison above.`, what: 'What to show', y: 'Growth curve', pts: 'The points are the data, and the lines are the estimated curves.', mean: 'Each line is the mean of the curves of the replicates.', few: l => `No curve, for lack of enough points: ${l}.`, label: n => `${n} of all the treatments, on the same chart`, file: 'ppfm-treatments-overlaid', data: 'Data' },
  },
  es: {
    h: 'Comparación de las acciones', sim: 'Datos simulados a partir de las curvas de Cassiano (2023), para demostración.', real: 'Pesos reales de Cassiano (2023): 28 corrales de cada sexo, con las cuatro dietas reunidas.', simn: 'Datos simulados', busy: 'Ajustando las curvas de cada tratamiento', fail: 'El cálculo de la comparación no terminó. Recargue la página.',
    few: 'Para comparar las acciones, al menos dos tratamientos deben tener 7 puntos o más, con 4 valores diferentes de x.', none: 'Ningún modelo se ajusta a todos los tratamientos. Revise los datos o agregue medidas.', apart: X => `Los tratamientos no tienen un intervalo de ${X} en común. Informe el intervalo que desea comparar.`,
    two: (a, b) => `La acción de ${a} es mayor que la de ${b}`, same2: (a, b) => `Las acciones de ${a} y ${b} no difieren estadísticamente`, more: 'Las acciones difieren entre los tratamientos', same: 'Las acciones de los tratamientos no difieren estadísticamente', only: 'Acción de cada tratamiento',
    by: (d, p) => `La diferencia es del ${d} (p ${p}).`, p: p => `Prueba de Welch: p ${p}.`, top: a => `La mayor acción es la de ${a}`, all: ', que difiere de todos los demás.', but: l => `, que no difiere de ${l}.`, some: 'En la comparación entre pares, sin embargo, hay tratamientos que difieren.', nopair: 'En la comparación entre pares, con el ajuste de Holm, ningún par difiere.', and: ' y ',
    model: 'Modelo', each: 'Uno para cada tratamiento', eachd: l => `Modelo de cada tratamiento: ${l}.`, given: 'En este ejemplo, el modelo de cada tratamiento ya está elegido, para seguir todas las fases de los puntos. Se puede seleccionar otro en Modelo.', eachh: 'Cada tratamiento usa el modelo más indicado para sus puntos: el de menor AICc, sin aviso en el ajuste, entre los de la planilla y las combinaciones de la lista.', auto: m => `Automático (${m})`, range: 'Intervalo comparado', from: 'De', till: 'a', reset: 'Usar el intervalo en común', beyond: 'Parte del intervalo está más allá de los datos de algún tratamiento, donde la curva es una extrapolación.', bad: 'El inicio del intervalo debe ser menor que el fin.',
    ke: 'Energía cinética', chart: 'Energía cinética de cada tratamiento. El área bajo la curva es la acción.', key: 'El área bajo cada curva es la acción del tratamiento. El punto marca la energía cinética máxima.',
    treat: 'Tratamiento', n: 'Repeticiones', action: 'Acción', se: 'Error estándar', ci: 'Intervalo del 95%', part: '% de la mayor', max: 'Energía máxima', at: (X, x) => `en ${X} = ${x}`, letters: 'Las acciones seguidas de la misma letra no difieren al 5%.',
    pairs: 'Diferencia entre los pares', pair: 'Par', dif: 'Diferencia', difp: 'Diferencia (%)', t: 't', df: 'GL', pv: 'p (Holm)', vs: 'menos', letter: 'Letra', test: 'Prueba de Welch', f: 'F', df1: 'GL 1', df2: 'GL 2', p0: 'p',
    infinite: 'En este intervalo, la velocidad no tiene límite en alguna de las curvas y la acción es infinita. Inicie el intervalo después de ese punto.', nose: 'Los datos no permiten calcular el error estándar de la acción en todos los tratamientos. Las acciones se presentan sin la prueba estadística.',
    single: 'Hay una columna por tratamiento. La prueba usa solo el error del ajuste de las curvas y no incluye la variación entre animales o parcelas. Para concluir sobre los tratamientos, informe las repeticiones: una columna para cada parcela, con el mismo nombre.', mixed: 'Para que la prueba use la variación entre las repeticiones, cada tratamiento necesita al menos dos columnas con el mismo nombre y puntos suficientes. Por ahora, los puntos de cada tratamiento se reunieron en una sola curva, y la prueba usa solo el error del ajuste.',
    left: l => `Sin puntos suficientes para la comparación: ${l}.`, warn: l => `Hay un aviso en el ajuste de este modelo en: ${l}. Interprete con cautela.`,
    how: 'Cómo se hace la comparación', rep: 'El mismo modelo se ajusta a cada repetición, y cada una proporciona su acción. La acción del tratamiento es la media de las repeticiones, y el error estándar proviene de la variación entre ellas. La curva del gráfico es la media de las curvas de las repeticiones.', one: 'El mismo modelo se ajusta a los puntos de cada tratamiento. El error estándar de la acción se obtiene a partir de la matriz de covarianzas de los parámetros (método delta).', welch: 'La prueba de Welch compara las acciones sin suponer varianzas iguales entre los tratamientos. Las diferencias entre los pares se prueban con la t de Welch, con el ajuste de Holm para comparaciones múltiples.', choice: 'En el modo automático, se usa el modelo con la menor suma de AICc entre los de la planilla y las combinaciones de la lista que se ajustan a todos los tratamientos. Las curvas agregadas al sitio se pueden seleccionar en Modelo.', refs: 'Referencias',
    png: 'Gráfico en PNG', csv: 'Tabla para Excel', file: 'ppfm-comparacion-de-las-acciones',
    over: { h: 'Tratamientos superpuestos', d: m => `Las curvas son del modelo ${m}, el mismo para todos. Para usar otro, cambie Modelo, en la comparación de arriba.`, what: 'Qué mostrar', y: 'Curva de crecimiento', pts: 'Los puntos son los datos, y las líneas son las curvas estimadas.', mean: 'Cada línea es la media de las curvas de las repeticiones.', few: l => `Sin curva, por falta de puntos suficientes: ${l}.`, label: n => `${n} de todos los tratamientos, en el mismo gráfico`, file: 'ppfm-tratamientos-superpuestos', data: 'Datos' },
  },
};

const EACH = 'each', C = { model: null, lo: null, hi: null }; // what the person chose; null: automatic. model: one for all the treatments, or EACH, the best of each one
let h, job = 0, crew = [], R = null, note = '', said = '', shown = 'y', ready = false; // R: the last comparison; said: why there is none; shown: the quantity in the chart of all the treatments; ready: the frame of the section is on the page
export const reset = () => { C.model = C.lo = C.hi = null; };
export function hide() { job++; R = null; ready = false; if (h) { h.el.hidden = true; h.el.innerHTML = ''; } }
const T = () => TEXT[h.lang], $ = s => h.el.querySelector(s), list = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + T().and + L.at(-1);

/* fits: one model and one set of points at a time in each worker; those already made are not repeated */
function fitAll(jobs, mine) {
  const queue = jobs.map(([id, P]) => ({ id, P, into: h.fits(P) })).filter(q => !q.into.has(q.id)), all = queue.length; let left = all; if (!all) return Promise.resolve();
  if (crew.busy) { crew.forEach(w => w.terminate()); crew = []; } // another run was under way
  const need = Math.max(1, Math.min(all, 8, (navigator.hardwareConcurrency || 4) - 1)); while (crew.length < need) crew.push(new Worker(new URL('../engine/worker.js', import.meta.url), { type: 'module' })); crew.busy = true; const team = crew;
  return new Promise((yes, no) => {
    const stop = () => { team.forEach(w => w.terminate()); if (crew === team) crew = []; no(new Error('fit')); };
    const next = w => { const q = queue.shift(); if (!q) return; w.onerror = stop; w.onmessage = ({ data }) => { if (data.error) return stop(); q.into.set(q.id, data.r); if (mine === job) { const m = $('.meter i'); if (m) m.style.transform = `scaleX(${1 - (left - 1) / all})`; } if (!--left) { team.busy = false; return yes(); } next(w); }; w.postMessage({ job: mine, id: q.id, points: q.P }); };
    team.forEach(next);
  });
}
const enough = P => P.length >= 7 && new Set(P.map(p => p[0])).size >= 4 && P.some(p => p[1] !== P[0][1]), doubtful = r => r.flags.some(f => f !== 'thin');
const own8 = id => !!(BY_ID[id].sheet || BY_ID[id].sum); // a model of the workbook or a combination chosen by the person
const fitted = (id, P) => { const r = h.fits(P).get(id); return r && !r.reason ? r : null; };

export async function show(host) {
  h = host; const mine = ++job; h.el.hidden = false; h.el.classList.add('busy'); if (!ready) { note = ''; frame(); }
  try {
    const use = h.groups.filter(g => enough(g.points)), left = h.groups.filter(g => !use.includes(g)).map(g => g.name); if (use.length < 2) return say(T().few);
    const ids = [...MODELS.map(m => m.id), ...h.sums]; await fitAll(use.flatMap(g => ids.map(id => [id, g.points])), mine); if (mine !== job) return;
    const sum = id => use.reduce((a, g) => a + fitted(id, g.points).aicc, 0), clean = id => use.every(g => !doubtful(fitted(id, g.points)));
    const able = ids.filter(id => use.every(g => fitted(id, g.points)?.aicc != null)).sort((a, b) => clean(b) - clean(a) || sum(a) - sum(b)); if (!able.length) return say(T().none);
    const first = able.some(own8) ? able.filter(own8) : able; // the automatic choice is made among the workbook models and the combinations; the others can be selected
    // With repeated plots in every treatment, the model has to fit each one of them; the best that does is the one used.
    if (h.own) C.model ??= EACH; // the example of the paper opens with a model for each treatment; '' is the automatic one, chosen by the person
    const own = C.model === EACH ? await models(use, ids, mine) : null; if (mine !== job) return;
    let auto = first[0], id = able.includes(C.model) ? C.model : null, rep = use.every(g => g.plots.length > 1); const each = use.flatMap(g => g.plots);
    if (rep) {
      const holds = async q => { await fitAll(each.map(P => [q, P]), mine); return each.every(P => fitted(q, P)); };
      auto = null; for (const q of first) { if (await holds(q)) { auto = q; break; } if (mine !== job) return; }
      if (mine !== job) return; if (!auto || (id && !await holds(id))) { rep = false; auto = first[0]; } if (mine !== job) return;
    }
    if (own) rep = own.rep;
    R = { use, left, few: h.groups.filter(g => !use.includes(g)), able, auto, ids: own?.ids ?? use.map(() => id ?? auto), own: !!own, given: !!own?.given, rep, partial: !rep && use.some(g => g.plots.length > 1) }; measure(); draw();
  } catch { if (mine === job) say(T().fail); } finally { if (mine === job) { h.el.classList.remove('busy'); h.done(); } }
}
async function models(use, ids, mine) { // the best model of each treatment, the soundest first; with repeated plots, the best that fits each plot
  if (h.own && use.length === h.own.length && use.every((g, i) => fitted(h.own[i], g.points)?.aicc != null)) return { ids: h.own, rep: false, given: true }; // an example of a paper brings its models
  const best = use.map(g => ids.filter(q => own8(q) && fitted(q, g.points)?.aicc != null).map(q => [q, fitted(q, g.points)]).sort(([, a], [, b]) => doubtful(a) - doubtful(b) || a.aicc - b.aicc).map(([q]) => q));
  if (use.every(g => g.plots.length > 1)) {
    const L = []; for (const [i, g] of use.entries()) for (const q of best[i]) { await fitAll(g.plots.map(P => [q, P]), mine); if (mine !== job) return null; if (g.plots.every(P => fitted(q, P))) { L[i] = q; break; } }
    if (use.every((_, i) => L[i])) return { ids: L, rep: true };
  }
  return { ids: best.map(L => L[0]), rep: false };
}
const modelNames = () => R.own ? R.use.map((g, i) => `${g.name}, ${h.name(R.ids[i])}`).join('; ') : h.name(R.ids[0]);
const shared = () => [Math.max(...R.use.map(g => Math.min(...g.points.map(p => p[0])))), Math.min(...R.use.map(g => Math.max(...g.points.map(p => p[0]))))];
const same = (a, b, L) => Math.abs(a - b) < 1e-7 * L;
function measure() { // the actions over the range and the test between them
  const [a, b] = shared(), lo = R.lo = C.lo ?? a, hi = R.hi = C.hi ?? b, N = 400; R.list = null; R.test = null; R.fits ??= R.use.map((g, i) => (R.rep ? g.plots : [g.points]).map(P => fitted(R.ids[i], P))); if (!(lo < hi)) return;
  const energy = (m, p) => Array.from({ length: N + 1 }, (_, i) => { const x = lo + (hi - lo) * i / N, [y, v] = m.j(x, p), k = y * v * Math.abs(v) / 2; return [x, Number.isFinite(k) ? k : null]; });
  R.list = R.use.map((g, i) => {
    const m = BY_ID[R.ids[i]], fits = R.fits[i], F = fits.map(r => forces(m, r.p, lo, hi)), act = F.map(f => f?.action ?? NaN);
    const S = R.rep ? plots(act) : { mean: act[0], se: actionError(m, fits[0], g.points, lo, hi), df: fits[0].df, n: 1 }, E = fits.map(r => energy(m, r.p)), P = E[0].map(([x], i) => { const v = E.map(e => e[i][1]); return [x, v.includes(null) ? null : v.reduce((s, k) => s + k, 0) / v.length]; });
    return { ...g, ...S, act, P, dot: F.length === 1 && F[0] ? [F[0].ke.x, F[0].ke.ke] : P.reduce((s, q) => q[1] !== null && !(q[1] <= s[1]) ? q : s, [lo, NaN]), care: fits.some(doubtful) };
  });
  R.test = compare(R.list); if (R.test) R.list.forEach((q, i) => { q.letter = R.test.letters[i]; }); R.top = Math.max(...R.list.map(q => q.mean));
}

/* page */
function frame() { h.el.innerHTML = `<p class="kicker">${T().h}</p><h1>${T().busy}</h1><div class="meter"><i style="transform:scaleX(0)"></i></div><div class="skel"><i style="height:420px"></i></div>`; ready = true; said = ''; overlay(); }
function say(text) { R = null; ready = false; said = text; overlay(); h.el.innerHTML = `<p class="kicker">${T().h}</p><p class="lead">${text}</p>`; }
const pt = p => { const s = h.pval(p); return s.startsWith('<') ? s : `= ${s}`; }, better = (a, b) => b.mean > 0 ? (a.mean / b.mean - 1) : null;
function verdict() {
  const t = T(), L = [...R.list].sort((a, b) => b.mean - a.mean), q = R.test; if (!q) return [t.only, ''];
  const n = L.map(g => esc(g.name)), differ = q.pairs.some(z => z.p < .05), yes = q.p < .05;
  if (L.length === 2) { const d = better(L[0], L[1]); return yes ? [t.two(...n), t.by(d === null ? h.fmt(L[0].mean - L[1].mean) : h.pct(d), pt(q.p))] : [t.same2(...n), t.p(pt(q.p))]; }
  if (!yes) return [t.same, t.p(pt(q.p)) + (differ ? ' ' + t.some : '')];
  const alike = L.slice(1).filter(g => [...g.letter].some(c => L[0].letter.includes(c))).map(g => esc(g.name)); return [t.more, `${t.p(pt(q.p))} ${!differ ? t.nopair : t.top(n[0]) + (alike.length ? t.but(list(alike)) : t.all)}`];
}
const cell = (label, v) => `<td data-l="${esc(label)}"><span>${v}</span></td>`, swatch = q => `<svg class="key" viewBox="0 0 28 10" aria-hidden="true"><path d="M2 5h24" fill="none" stroke="${q.color}" stroke-width="3" stroke-dasharray="${q.dash}"/></svg>`;
export function draw() {
  if (!R) return; const t = T(), X = esc(h.X), [a, b] = shared(), focus = document.activeElement?.id, own = C.lo !== null || C.hi !== null, [head, lead] = R.list ? verdict() : [t.only, ''], finite = R.list?.every(q => Number.isFinite(q.mean));
  const nums = R.list ? R.use.some(g => { const xs = g.points.map(p => p[0]); return R.lo < Math.min(...xs) - 1e-9 || R.hi > Math.max(...xs) + 1e-9; }) : false, value = v => esc(h.cellText(+v.toPrecision(8))), care = R.list?.filter(q => q.care).map(q => esc(q.name)) ?? [];
  const warn = [R.left.length && t.left(list(R.left.map(esc))), !R.list ? t.apart(X) : !finite ? t.infinite : !R.test ? t.nose : !R.rep ? (R.partial ? t.mixed : t.single) : '', care.length && t.warn(list(care))].filter(Boolean);
  ready = true;
  h.el.innerHTML = `<p class="kicker">${t.h}</p><h1>${head}</h1>${lead || h.sim || h.real ? `<p class="lead">${lead}${h.sim || h.real ? ` <b>${(h.sim ? t.sim : t.real).replace('Cassiano (2023)', `<a href="${THESIS}" rel="noopener">$&</a>`)}</b>` : ''}</p>` : ''}${h.from}
  <div class="cpick"><label class="field"><span>${t.model}</span><select id="c-model"><option value="">${esc(t.auto(h.name(R.auto)))}</option><option value="${EACH}"${R.own ? ' selected' : ''}>${t.each}</option>${R.able.map(id => `<option value="${id}"${id === C.model ? ' selected' : ''}>${esc(h.name(id))}</option>`).join('')}</select></label>
  <fieldset><legend>${t.range} (${X})</legend><div><label>${t.from} <input id="c-lo" inputmode="decimal" autocomplete="off" value="${value(R.lo)}"></label><label>${t.till} <input id="c-hi" inputmode="decimal" autocomplete="off" value="${value(R.hi)}"></label></div></fieldset>${own ? `<button type="button" class="link" id="c-reset">${t.reset}</button>` : ''}<p class="small" role="status">${note || (nums ? t.beyond : '')}</p></div>${R.own ? `<p class="small">${esc(t.eachd(modelNames()))}</p>` : ''}
  ${finite ? `<div class="aplot"></div><ul class="legend">${R.list.map(q => `<li>${swatch(q)}${esc(q.name)}</li>`).join('')}</ul><p class="small akey">${t.key}</p>` : ''}
  ${R.list && finite ? `<table class="t cmp"><thead><tr><th scope="col" class="l">${t.treat}</th>${R.rep ? `<th scope="col">${t.n}</th>` : ''}<th scope="col">${t.action}</th><th scope="col">${t.se}</th><th scope="col">${t.ci}</th><th scope="col">${t.part}</th><th scope="col">${t.max}</th></tr></thead><tbody>${R.list.map(q => { const [u, v] = interval(q); return `<tr><th scope="row" class="l">${swatch(q)}${esc(q.name)}</th>${R.rep ? cell(t.n, q.n) : ''}${cell(t.action, `<b>${h.fmt(q.mean)}</b>${q.letter ? ` <b class="let">${q.letter}</b>` : ''}`)}${cell(t.se, h.fmt(q.se, 3))}${cell(t.ci, Number.isFinite(u) ? `${h.fmt(u)} ; ${h.fmt(v)}` : '')}${cell(t.part, R.top > 0 ? h.pct(q.mean / R.top) : '')}${cell(t.max, `${h.fmt(q.dot[1])}<small>${t.at(X, h.fmt(q.dot[0]))}</small>`)}</tr>`; }).join('')}</tbody></table>${R.test ? `<p class="small">${t.letters}</p>` : ''}` : ''}
  ${warn.map(w => `<p class="warn">${w}</p>`).join('')}
  ${R.test ? pairs(t) : ''}
  <details class="how"><summary>${t.how}</summary><p>${R.own ? `${R.given ? t.given : t.eachh} ${R.rep ? t.rep : t.one.slice(t.one.indexOf('. ') + 2)} ${t.welch}` : `${R.rep ? t.rep : t.one} ${t.welch} ${t.choice}`}</p><div class="refs"><h3>${t.refs}</h3>${REFS.map(r => `<p>${r}</p>`).join('')}</div></details>
  ${finite ? `<p class="cout"><button type="button" class="btn ghost" id="c-png">${t.png}</button><button type="button" class="btn ghost" id="c-csv">${t.csv}</button></p>` : ''}`;
  note = ''; if (finite) paint($('.aplot'), R.list, drawing); overlay(); if (focus?.startsWith('c-')) ($(`#${focus}`) ?? $('#c-hi'))?.focus({ preventScroll: true });
  h.el.onclick = click; h.el.onchange = change; h.el.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('#c-lo, #c-hi')) e.target.blur(); };
}
function pairs(t) { // the greater action first in each pair
  const L = R.list, rows = R.test.pairs.map(q => q.d < 0 ? { ...q, i: q.j, j: q.i, d: -q.d, t: -q.t } : q).sort((a, b) => L[b.i].mean - L[a.i].mean || L[b.j].mean - L[a.j].mean);
  const body = `<table class="t cmp"><thead><tr><th scope="col" class="l">${t.pair}</th><th scope="col">${t.dif}</th><th scope="col">${t.difp}</th><th scope="col">${t.t}</th><th scope="col">${t.df}</th><th scope="col">${t.pv}</th></tr></thead><tbody>${rows.map(q => { const d = better(L[q.i], L[q.j]); return `<tr><th scope="row" class="l">${esc(L[q.i].name)} ${t.vs} ${esc(L[q.j].name)}</th>${cell(t.dif, h.fmt(q.d))}${cell(t.difp, d === null ? '' : h.pct(d))}${cell(t.t, h.fixed(q.t, 2))}${cell(t.df, h.fixed(q.df, 1))}${cell(t.pv, q.p < .05 ? `<b>${h.pval(q.p)}</b>` : h.pval(q.p))}</tr>`; }).join('')}</tbody></table>`;
  return `<details class="pairs"${rows.length <= 6 ? ' open' : ''}><summary>${t.pairs}</summary>${body}</details>`;
}
const drawing = (W, H, paper) => actionsChart({ list: R.list, lo: R.lo, hi: R.hi, xName: h.X, yName: T().ke, num: h.num, label: T().chart, note: h.sim ? T().simn : '', W, H }, paper);
function paint(box, list, drawing) { // list: with the same values of x in every P
  const W = Math.max(320, Math.min(1100, box.clientWidth || 760)), H = Math.round(Math.max(300, Math.min(440, W * .5))), { svg, s, m } = drawing(W, H); box.innerHTML = svg + '<div class="tip"></div>';
  const pic = box.querySelector('svg'), tip = box.querySelector('.tip'), cross = box.querySelector('.cross');
  pic.onpointerleave = () => { tip.classList.remove('on'); cross.innerHTML = ''; };
  pic.onpointermove = e => {
    const b = pic.getBoundingClientRect(), k = b.width / W, x = s.x0 + ((e.clientX - b.left) / k - m.l) / (W - m.l - m.r) * (s.x1 - s.x0), P = list[0].P, N = P.length - 1, i = Math.max(0, Math.min(N, Math.round((x - P[0][0]) / (P[N][0] - P[0][0]) * N))), at = P[i][0], u = s.sx(at), here = list.filter(q => q.P[i][1] !== null);
    cross.innerHTML = `<line class="c-cross" x1="${u}" x2="${u}" y1="${m.t}" y2="${H - m.b}"/>` + here.map(q => `<circle cx="${u}" cy="${s.sy(q.P[i][1])}" r="4.5" fill="#fff" stroke="${q.color}" stroke-width="2.5"/>`).join('');
    tip.innerHTML = `${esc(h.X)}: <b>${h.fmt(at)}</b>${here.map(q => `<br><i style="background:${q.color}"></i>${esc(q.name)}: <b>${h.fmt(q.P[i][1])}</b>`).join('')}`; h.place(tip, u * k, (e.clientY - b.top), b);
  };
}

/* all the treatments on one chart, in place of the analysis of one of them (h.over: where it goes, or null while one is analysed) */
const QTY = ['y', 'v', 'a', 'g'], VALUE = { v: (m, x, p) => m.j(x, p)[1], a: (m, x, p) => m.j(x, p)[2], g: (m, x, p) => { const [, v, a] = m.j(x, p); return v * a; }, y: (m, x, p) => m.f(x, p) }; // g: growth force
const qname = k => ({ y: T().over.y, v: FORCE[h.lang].v, a: FORCE[h.lang].a, g: FORCE[h.lang].gforce })[k];
function layers(k) { // each curve over the range of its own data, or over the one the person chose for the comparison
  const own = (C.lo !== null || C.hi !== null) && R.lo < R.hi, N = 400, ends = g => { const xs = g.points.map(p => p[0]); return own ? [R.lo, R.hi] : [Math.min(...xs), Math.max(...xs)]; };
  const all = [...R.use, ...(k === 'y' ? R.few : [])], E = all.map(ends), lo = Math.min(...E.map(e => e[0])), hi = Math.max(...E.map(e => e[1])), eps = 1e-9 * (hi - lo), scale = k === 'y' ? [] : [0];
  const list = all.map((g, i) => {
    const [a, b] = E[i], m = BY_ID[R.ids[i]], fits = R.fits[i] ?? [], at = x => { if (!fits.length || x < a - eps || x > b + eps) return null; const v = fits.reduce((s, r) => s + VALUE[k](m, x, r.p), 0) / fits.length; return Number.isFinite(v) ? v : null; };
    const P = Array.from({ length: N + 1 }, (_, j) => { const x = lo + (hi - lo) * j / N; return [x, at(x)]; }), pts = k === 'y' ? g.points.filter(p => p[0] >= a - eps && p[0] <= b + eps) : [];
    const V = P.filter(p => p[1] !== null && (k === 'y' || p[0] > a + .02 * (b - a))).map(p => p[1]); scale.push(...V, ...pts.map(p => p[1])); // some curves start with no limit to the velocity: the first stretch does not set the axis
    return { ...g, P, pts, bare: !fits.length }; // bare: points only
  });
  return { list, lo, hi, scale };
}
const picture = (W, H, paper) => { const D = layers(shown); return actionsChart({ ...D, xName: h.X, yName: shown === 'y' ? h.Y : qname(shown), num: h.num, label: T().over.label(qname(shown)), note: h.sim ? T().simn : '', W, H }, paper); };
export const drawn = () => !!R, overFile = () => T().over.file, overFigure = () => picture(1000, 620, true).svg;
export function overRows() { // for Excel: the data and, along x, every quantity of each treatment
  const D = QTY.map(k => [k, layers(k).list.filter(q => R.use.some(g => g.name === q.name))]), all = [...R.use, ...R.few];
  return [[T().over.h, modelNames()], [], [h.X, ...D.flatMap(([k, L]) => L.map(q => `${qname(k)}: ${q.name}`))], ...D[0][1][0].P.map(([x], i) => [x, ...D.flatMap(([, L]) => L.map(q => q.P[i][1]))]), [], [T().over.data], [T().treat, h.X, h.Y], ...all.flatMap(g => g.points.map(p => [g.name, ...p]))];
}
export function overlay() {
  const el = h?.over(); if (!el) return; const t = T(), O = t.over;
  if (!R) { el.innerHTML = `<h2>${O.h}</h2>${said ? `<p class="lead">${said}</p>` : '<div class="skel"><i style="height:420px"></i></div>'}`; return; }
  const D = layers(shown), focus = document.activeElement?.dataset.ov;
  el.innerHTML = `<h2>${O.h}</h2><p class="lead">${R.own ? esc(t.eachd(modelNames())) : O.d(esc(h.name(R.ids[0])))}</p><div class="seg" role="group" aria-label="${O.what}">${QTY.map(k => `<button type="button" data-ov="${k}" aria-pressed="${k === shown}">${qname(k)}</button>`).join('')}</div>
  <div class="aplot"></div><ul class="legend">${D.list.map(q => `<li>${q.bare ? `<svg class="key" viewBox="0 0 28 10" aria-hidden="true"><circle cx="14" cy="5" r="4" fill="${q.color}"/></svg>` : swatch(q)}${esc(q.name)}</li>`).join('')}</ul><p class="small akey">${[shown === 'y' && O.pts, R.rep && O.mean, shown === 'y' && R.few.length && O.few(list(R.few.map(g => esc(g.name))))].filter(Boolean).join(' ')}</p>
  <p class="cout"><button type="button" class="btn ghost" data-out="png">${t.png}</button><button type="button" class="btn ghost" data-out="csv">${t.csv}</button></p>`;
  paint(el.querySelector('.aplot'), D.list, picture); if (focus) el.querySelector(`[data-ov="${focus}"]`)?.focus({ preventScroll: true });
  el.onclick = e => { const { ov, out } = e.target.dataset; if (ov) { shown = ov; overlay(); } if (out === 'png') h.save.png(overFigure(), `${O.file}.png`); if (out === 'csv') h.save.csv(overRows(), `${O.file}.csv`); };
}
function click(e) {
  if (e.target.id === 'c-reset') { C.lo = C.hi = null; measure(); draw(); $('#c-lo').focus({ preventScroll: true }); }
  if (e.target.id === 'c-png') h.save.png(drawing(1000, 620, true).svg, `${T().file}.png`);
  if (e.target.id === 'c-csv') h.save.csv(rows(), `${T().file}.csv`);
}
function change(e) {
  if (e.target.id === 'c-model') { C.model = e.target.value; return show(h); }
  if (!e.target.matches('#c-lo, #c-hi')) return; const lo = h.number($('#c-lo').value), hi = h.number($('#c-hi').value), [a, b] = shared(), L = Math.abs(b - a) || 1;
  if (!(lo < hi)) { $('.cpick .small').textContent = T().bad; return; }
  C.lo = same(lo, a, L) ? null : lo; C.hi = same(hi, b, L) ? null : hi; measure(); draw();
}
export const table = () => R?.list ? rows() : null;
function rows() { // the table for Excel: the comparison, the action of each plot and the curves of the chart
  const t = T(), L = R.list, q = R.test;
  return [[t.h, modelNames()], [`${t.range} (${h.X})`, R.lo, R.hi], [], [t.treat, t.n, t.action, t.se, t.df, `${t.ci} (1)`, `${t.ci} (2)`, t.letter, t.part, t.max, h.X], ...L.map(g => { const [u, v] = interval(g), ok = Number.isFinite(u); return [g.name, R.rep ? g.n : null, g.mean, g.se, g.df, ok ? u : null, ok ? v : null, g.letter, R.top > 0 ? g.mean / R.top * 100 : null, g.dot[1], g.dot[0]]; }), [],
    ...(q ? [[t.test, t.f, t.df1, t.df2, t.p0], ['', q.F, q.df1, q.df2, q.p], [], [t.pair, t.dif, t.se, t.t, t.df, t.p0, t.pv], ...q.pairs.map(z => [`${L[z.i].name} ${t.vs} ${L[z.j].name}`, z.d, z.se, z.t, z.df, z.raw, z.p]), []] : []),
    ...(R.rep ? [[t.treat, ...Array.from({ length: Math.max(...L.map(g => g.act.length)) }, (_, i) => `${t.n} ${i + 1}`)], ...L.map(g => [g.name, ...g.act]), []] : []), [`${t.ke}`], [h.X, ...L.map(g => g.name)], ...L[0].P.map((p, i) => [p[0], ...L.map(g => g.P[i][1])])];
}
