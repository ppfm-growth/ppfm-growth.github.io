// "Como usar": the step-by-step guide, opened from the button at the top. Loaded only when asked for.
// Every claim here describes the app as it is. The three languages share one structure (tests/test_guide.mjs checks it); only the words differ.
const GO = ['#examples', '.grid-wrap', '.grid-wrap', '.list|#result', '.sum|#result', '.plot|#result', '.pts|.plot|#result', '.range|#result', '[data-view="fit"]|#result', '.detail|#result', '#dl', '#gen'];
const OPTIONAL = [0, 4, 7, 9, 11];

const pt = {
  title: 'Como usar o PPFM', close: 'Fechar', why: 'Por quê?', go: 'Ver na tela', optional: 'opcional',
  lead: 'O PPFM ajusta curvas de crescimento com uma, duas ou três fases e calcula as forças que delimitam cada fase. Siga as etapas na ordem apresentada: cada uma explica o que fazer e o motivo.',
  flow: [['Você informa', 'duas colunas: x (como a idade) e y (como o peso).'], ['O PPFM calcula', 'o ajuste de 8 modelos e a força de crescimento ao longo da curva.'], ['Você recebe', 'as fases do crescimento, com o início, o fim e a duração de cada uma.']],
  end: 'Os cálculos são feitos no navegador e os dados não são enviados. Eles ficam armazenados neste navegador e estarão disponíveis no próximo acesso.',
  phases: [
    ['Informe os dados', [
      ['Conheça o programa com um exemplo', ['Em Abrir um exemplo, selecione um conjunto de dados com uma, duas ou três fases.', 'O resultado é apresentado em seguida. O exemplo substitui os dados que estiverem na tabela.'], 'O exemplo mostra o formato dos dados e o tipo de resultado, antes de você informar os seus.'],
      ['Organize os dados em duas colunas', ['No Excel, coloque x na primeira coluna e y na segunda, com uma observação por linha.', 'São necessários pelo menos 7 pontos, com 4 valores diferentes de x. O limite é de 1000 pontos.', 'Inclua medidas do início ao fim do crescimento.'], 'Os modelos têm de 4 a 9 parâmetros, e os de duas e três fases são os que mais exigem pontos. Sem medidas no início e no fim, as fases correspondentes não ficam bem definidas.'],
      ['Cole os dados na tabela', ['Clique em Limpar para esvaziar a tabela.', 'Copie as duas colunas do Excel, clique na primeira célula e cole. Também é possível digitar os valores.', 'Se a primeira linha copiada tiver os nomes das colunas, eles passam a identificar os eixos do gráfico. Os nomes também podem ser digitados no alto da tabela.'], 'O cálculo é refeito a cada alteração. Não é necessário informar valores iniciais para os parâmetros, como exige o Solver do Excel.'],
    ]],
    ['Interprete o resultado', [
      ['Selecione o modelo', ['O Ranking de modelos apresenta os 3 melhores pelo AICc. O botão abaixo dele mostra os demais. Quanto menor o AICc, melhor.', 'Na coluna Dif., uma distância abaixo de 2 é pequena demais para preferir um dos dois modelos.', 'Duplo Richards e Dupla logística descrevem duas fases. Tripla logística descreve três. Os demais descrevem uma.', 'Clique em um modelo para ver a análise dele. Para sobrepor até dois outros, marque Comparar.'], 'O AICc considera a qualidade do ajuste e também o número de parâmetros. O número de fases do modelo precisa também fazer sentido para o animal ou a planta estudada.'],
      ['Experimente combinar curvas', ['Em Combinar curvas, clique em Encontrar melhor combinação. O programa testa todas as combinações de duas curvas, depois todas as de três, mostra a melhor de cada grupo e indica uma delas.', 'Se preferir, selecione uma curva para a 1ª fase e outra para a 2ª. A 3ª fase é opcional. Depois, clique em Combinar curvas.', 'A combinação entra no ranking e aparece no gráfico. Para sobrepor outro modelo, marque Comparar no ranking.', 'Leia o texto abaixo dos botões: ele informa se a combinação melhorou o ajuste.'], 'Quando o crescimento acelera, desacelera e acelera de novo, uma curva única não acompanha os dados. A combinação usa mais parâmetros, e por isso só compensa quando o AICc diminui. Entre tantas combinações, alguma pode se ajustar bem por acaso: prefira a que faz sentido para o animal ou a planta estudada.'],
      ['Leia o gráfico', ['Em cima, está a curva estimada com os seus dados. Embaixo, a força de crescimento.', 'As cores da faixa indicam as fases: latência, exponencial, quase linear, decaimento e saturação.', 'Quando o modelo tem mais de uma fase, utilize os botões acima do gráfico para ver a curva toda ou uma fase de cada vez.', 'Passe o cursor sobre o gráfico para ler os valores.'], 'A força de crescimento é positiva enquanto o crescimento acelera, nula na inflexão e negativa quando ele desacelera. Por isso, ela mostra a passagem de uma fase para outra.'],
      ['Escolha os pontos que aparecem', ['Em Pontos no gráfico, marque ou desmarque cada ponto, uma fase inteira ou todos.', 'F0 é o fim da latência, F1 é a força máxima, Fi é a inflexão, F2 é a força mínima, F3 é a saturação e F4 é a estabilidade.'], 'Os pontos delimitam as fases. O gráfico abre com todos marcados. Desmarcar alguns facilita a leitura quando eles ficam próximos.'],
      ['Altere o intervalo analisado', ['Em Intervalo analisado, informe o início e o fim de x.', 'Para retornar, clique em Usar o intervalo dos dados.'], 'Um intervalo maior mostra para onde a curva tende depois da última medida. Além dos dados, porém, a curva é uma extrapolação e deve ser interpretada com cautela.'],
      ['Confira a qualidade do ajuste', ['Clique em Ajuste, abaixo da equação.', 'Verifique os parâmetros, com o erro-padrão e o intervalo de 95%.', 'Observe o gráfico de Resíduos: os pontos devem estar espalhados ao acaso em torno do zero.', 'Leia os avisos. A palavra Cautela, no ranking de modelos, indica um ajuste que exige atenção.'], 'As fases e as forças são calculadas a partir da curva ajustada. Se a curva não representa bem os dados, elas também não são confiáveis.'],
      ['Consulte as tabelas de fases, energia e ação', ['Em Forças, abaixo da equação, estão os valores de cada ponto, a duração das fases e o aumento em cada uma.', 'Em Energia cinética e ação, mova o controle para calcular a ação até o valor de x desejado.', 'Em Grandezas mecânicas, selecione a grandeza e a massa.'], 'As tabelas trazem os valores exatos, necessários para o texto do trabalho e para a comparação entre grupos.'],
    ]],
    ['Utilize o resultado', [
      ['Baixe ou compartilhe', ['Clique em Baixar, no alto da página.', 'Selecione o gráfico em PNG ou SVG, a tabela para Excel ou o relatório para imprimir ou salvar em PDF.', 'Copiar link gera um endereço que abre o site com os seus dados.'], 'O gráfico já sai em alta resolução, para artigo. Com o link, outra pessoa confere a mesma análise sem receber arquivos. Como o link contém os dados, envie-o somente a quem pode vê-los.'],
      ['Gere dados de teste', ['Abaixo da tabela, clique em Gerar dados de teste.', 'Selecione o modelo e informe o intervalo de x, o número de pontos e a variação aleatória.', 'Para retornar, clique em Voltar aos dados anteriores.'], 'Com dados criados a partir de um modelo conhecido, é possível verificar se o programa identifica as fases. É um recurso útil no ensino e no planejamento do número de pontos do experimento.'],
    ]],
  ],
};
const en = {
  title: 'How to use PPFM', close: 'Close', why: 'Why?', go: 'Show on the page', optional: 'optional',
  lead: 'PPFM fits growth curves with one, two or three phases and calculates the forces that bound each phase. Follow the steps in order: each explains what to do and why.',
  flow: [['You enter', 'two columns: x (such as age) and y (such as weight).'], ['PPFM calculates', 'the fit of 8 models and the growth force along the curve.'], ['You receive', 'the phases of growth, with the start, end and duration of each one.']],
  end: 'All computing happens in the browser and the data are not sent anywhere. They are stored in this browser and will be available on your next visit.',
  phases: [
    ['Enter the data', [
      ['Explore the program with an example', ['Under Open an example, select a data set with one, two or three phases.', 'The result appears next. The example replaces the data in the table.'], 'The example shows the format of the data and the kind of result, before you enter your own.'],
      ['Arrange the data in two columns', ['In Excel, place x in the first column and y in the second, with one observation per row.', 'At least 7 points are needed, with 4 different values of x. The limit is 1000 points.', 'Include measurements from the start to the end of growth.'], 'The models have 4 to 9 parameters, and those with two and three phases need the most points. Without measurements at the start and at the end, the corresponding phases are not well defined.'],
      ['Paste the data into the table', ['Click Clear to empty the table.', 'Copy the two columns from Excel, click the first cell and paste. You can also type the values.', 'If the first copied row has the column names, they become the names of the chart axes. The names can also be typed at the top of the table.'], 'The calculation runs again at each change. There is no need to enter starting values for the parameters, as Excel Solver requires.'],
    ]],
    ['Interpret the result', [
      ['Select the model', ['The Model ranking shows the best 3 by AICc. The button below it shows the others. The lower the AICc, the better.', 'In the Diff. column, a distance below 2 is too small to prefer one of the two models.', 'Double Richards and Double logistic describe two phases. Triple logistic describes three. The others describe one.', 'Click a model to see its analysis. To overlay up to two others, tick Compare.'], 'AICc considers the goodness of fit and also the number of parameters. The number of phases of the model must also make sense for the animal or plant studied.'],
      ['Try combining curves', ['Under Combine curves, click Find the best combination. The program tests every combination of two curves, then every combination of three, shows the best of each group and suggests one of them.', 'If you prefer, select one curve for the 1st phase and another for the 2nd. The 3rd phase is optional. Then click Combine curves.', 'The combination joins the ranking and appears on the chart. To overlay another model, tick Compare in the ranking.', 'Read the text below the buttons: it tells whether the combination improved the fit.'], 'When growth accelerates, decelerates and accelerates again, a single curve does not follow the data. The combination uses more parameters, so it is only worthwhile when the AICc decreases. Among so many combinations, one may fit well by chance: prefer the one that makes sense for the animal or plant studied.'],
      ['Read the chart', ['At the top is the estimated curve with your data. Below it, the growth force.', 'The colours of the strip show the phases: lag, exponential, quasi-linear, decay and saturation.', 'When the model has more than one phase, use the buttons above the chart to see the whole curve or one phase at a time.', 'Move the pointer over the chart to read the values.'], 'The growth force is positive while growth accelerates, null at the inflection and negative when growth decelerates. For this reason, it shows the passage from one phase to the next.'],
      ['Choose the points shown', ['Under Points on the chart, tick or untick each point, a whole phase or all of them.', 'F0 is the end of the lag, F1 is the maximum force, Fi is the inflection, F2 is the minimum force, F3 is saturation and F4 is stability.'], 'The points bound the phases. The chart opens with all of them ticked. Unticking some makes it easier to read when they are close together.'],
      ['Change the range analysed', ['Under Range analysed, enter the start and the end of x.', 'To go back, click Use the range of the data.'], 'A wider range shows where the curve tends after the last measurement. Beyond the data, however, the curve is an extrapolation and must be interpreted with caution.'],
      ['Check the goodness of fit', ['Click Fit, below the equation.', 'Check the parameters, with their standard error and 95% interval.', 'Look at the Residuals chart: the points should be scattered at random around zero.', 'Read the warnings. The word Caution, in the model ranking, marks a fit that needs attention.'], 'The phases and forces are calculated from the fitted curve. If the curve does not represent the data well, they are not reliable either.'],
      ['Consult the tables of phases, energy and action', ['Under Forces, below the equation, are the values at each point, the duration of the phases and the increase in each one.', 'Under Kinetic energy and action, move the control to calculate the action up to the value of x you want.', 'Under Mechanical quantities, select the quantity and the mass.'], 'The tables give the exact values, needed for the text of the study and for comparing groups.'],
    ]],
    ['Use the result', [
      ['Download or share', ['Click Download, at the top of the page.', 'Select the chart as PNG or SVG, the table for Excel, or the report to print or save as PDF.', 'Copy link creates an address that opens the site with your data.'], 'The chart is saved in high resolution, ready for papers. With the link, another person can check the same analysis without receiving files. As the link contains the data, send it only to those who may see them.'],
      ['Generate test data', ['Below the table, click Generate test data.', 'Select the model and enter the range of x, the number of points and the random variation.', 'To go back, click Return to the previous data.'], 'With data created from a known model, it is possible to check whether the program identifies the phases. This is useful for teaching and for planning the number of points of an experiment.'],
    ]],
  ],
};
const es = {
  title: 'Cómo usar el PPFM', close: 'Cerrar', why: '¿Por qué?', go: 'Ver en la pantalla', optional: 'opcional',
  lead: 'El PPFM ajusta curvas de crecimiento con una, dos o tres fases y calcula las fuerzas que delimitan cada fase. Siga las etapas en el orden presentado: cada una explica qué hacer y el motivo.',
  flow: [['Usted informa', 'dos columnas: x (como la edad) e y (como el peso).'], ['El PPFM calcula', 'el ajuste de 8 modelos y la fuerza de crecimiento a lo largo de la curva.'], ['Usted recibe', 'las fases del crecimiento, con el inicio, el fin y la duración de cada una.']],
  end: 'Los cálculos se hacen en el navegador y los datos no se envían. Quedan almacenados en este navegador y estarán disponibles en el próximo acceso.',
  phases: [
    ['Informe los datos', [
      ['Conozca el programa con un ejemplo', ['En Abrir un ejemplo, seleccione un conjunto de datos con una, dos o tres fases.', 'El resultado se presenta a continuación. El ejemplo sustituye los datos que estén en la tabla.'], 'El ejemplo muestra el formato de los datos y el tipo de resultado, antes de informar los suyos.'],
      ['Organice los datos en dos columnas', ['En Excel, coloque x en la primera columna e y en la segunda, con una observación por fila.', 'Se necesitan al menos 7 puntos, con 4 valores diferentes de x. El límite es de 1000 puntos.', 'Incluya medidas desde el inicio hasta el fin del crecimiento.'], 'Los modelos tienen de 4 a 9 parámetros, y los de dos y tres fases son los que más puntos exigen. Sin medidas al inicio y al final, las fases correspondientes no quedan bien definidas.'],
      ['Pegue los datos en la tabla', ['Haga clic en Limpiar para vaciar la tabla.', 'Copie las dos columnas de Excel, haga clic en la primera celda y pegue. También es posible escribir los valores.', 'Si la primera fila copiada tiene los nombres de las columnas, estos pasan a identificar los ejes del gráfico. Los nombres también se pueden escribir en la parte superior de la tabla.'], 'El cálculo se rehace con cada cambio. No es necesario informar valores iniciales para los parámetros, como exige el Solver de Excel.'],
    ]],
    ['Interprete el resultado', [
      ['Seleccione el modelo', ['El Ranking de modelos presenta los 3 mejores por el AICc. El botón debajo de él muestra los demás. Cuanto menor el AICc, mejor.', 'En la columna Dif., una distancia por debajo de 2 es demasiado pequeña para preferir uno de los dos modelos.', 'Doble Richards y Doble logística describen dos fases. Triple logística describe tres. Los demás describen una.', 'Haga clic en un modelo para ver su análisis. Para superponer hasta otros dos, marque Comparar.'], 'El AICc considera la calidad del ajuste y también el número de parámetros. El número de fases del modelo también debe tener sentido para el animal o la planta estudiada.'],
      ['Pruebe combinar curvas', ['En Combinar curvas, haga clic en Encontrar la mejor combinación. El programa prueba todas las combinaciones de dos curvas, después todas las de tres, muestra la mejor de cada grupo e indica una de ellas.', 'Si lo prefiere, seleccione una curva para la 1.ª fase y otra para la 2.ª. La 3.ª fase es opcional. Después, haga clic en Combinar curvas.', 'La combinación entra en el ranking y aparece en el gráfico. Para superponer otro modelo, marque Comparar en el ranking.', 'Lea el texto debajo de los botones: indica si la combinación mejoró el ajuste.'], 'Cuando el crecimiento acelera, desacelera y vuelve a acelerar, una sola curva no acompaña los datos. La combinación usa más parámetros, y por eso solo compensa cuando el AICc disminuye. Entre tantas combinaciones, alguna puede ajustarse bien por azar: prefiera la que tenga sentido para el animal o la planta estudiada.'],
      ['Lea el gráfico', ['Arriba está la curva estimada con sus datos. Abajo, la fuerza de crecimiento.', 'Los colores de la franja indican las fases: latencia, exponencial, casi lineal, decaimiento y saturación.', 'Cuando el modelo tiene más de una fase, utilice los botones sobre el gráfico para ver la curva completa o una fase a la vez.', 'Pase el cursor sobre el gráfico para leer los valores.'], 'La fuerza de crecimiento es positiva mientras el crecimiento acelera, nula en la inflexión y negativa cuando desacelera. Por eso, muestra el paso de una fase a otra.'],
      ['Elija los puntos que se muestran', ['En Puntos en el gráfico, marque o desmarque cada punto, una fase entera o todos.', 'F0 es el fin de la latencia, F1 es la fuerza máxima, Fi es la inflexión, F2 es la fuerza mínima, F3 es la saturación y F4 es la estabilidad.'], 'Los puntos delimitan las fases. El gráfico se abre con todos marcados. Desmarcar algunos facilita la lectura cuando quedan próximos.'],
      ['Cambie el intervalo analizado', ['En Intervalo analizado, informe el inicio y el fin de x.', 'Para regresar, haga clic en Usar el intervalo de los datos.'], 'Un intervalo mayor muestra hacia dónde tiende la curva después de la última medida. Más allá de los datos, sin embargo, la curva es una extrapolación y debe interpretarse con cautela.'],
      ['Verifique la calidad del ajuste', ['Haga clic en Ajuste, debajo de la ecuación.', 'Verifique los parámetros, con el error estándar y el intervalo del 95%.', 'Observe el gráfico de Residuos: los puntos deben estar dispersos al azar alrededor del cero.', 'Lea los avisos. La palabra Cautela, en el ranking de modelos, indica un ajuste que exige atención.'], 'Las fases y las fuerzas se calculan a partir de la curva ajustada. Si la curva no representa bien los datos, tampoco son confiables.'],
      ['Consulte las tablas de fases, energía y acción', ['En Fuerzas, debajo de la ecuación, están los valores de cada punto, la duración de las fases y el aumento en cada una.', 'En Energía cinética y acción, mueva el control para calcular la acción hasta el valor de x deseado.', 'En Magnitudes mecánicas, seleccione la magnitud y la masa.'], 'Las tablas dan los valores exactos, necesarios para el texto del trabajo y para la comparación entre grupos.'],
    ]],
    ['Utilice el resultado', [
      ['Descargue o comparta', ['Haga clic en Descargar, en la parte superior de la página.', 'Seleccione el gráfico en PNG o SVG, la tabla para Excel o el informe para imprimir o guardar en PDF.', 'Copiar enlace genera una dirección que abre el sitio con sus datos.'], 'El gráfico se guarda en alta resolución, para artículos. Con el enlace, otra persona verifica el mismo análisis sin recibir archivos. Como el enlace contiene los datos, envíelo solo a quien pueda verlos.'],
      ['Genere datos de prueba', ['Debajo de la tabla, haga clic en Generar datos de prueba.', 'Seleccione el modelo e informe el intervalo de x, el número de puntos y la variación aleatoria.', 'Para regresar, haga clic en Volver a los datos anteriores.'], 'Con datos creados a partir de un modelo conocido, es posible verificar si el programa identifica las fases. Es un recurso útil en la enseñanza y en la planificación del número de puntos del experimento.'],
    ]],
  ],
};

export function guide(lang) {
  const g = { pt, en, es }[lang] ?? pt; let n = 0;
  return { ...g, phases: g.phases.map(([name, steps]) => ({ name, steps: steps.map(([title, todo, why]) => ({ title, do: todo, why, go: GO[n], optional: OPTIONAL.includes(n++) })) })) };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function open(...where) {
  const g = guide(...where);
  let box = document.querySelector('#guide');
  if (!box) {
    document.body.insertAdjacentHTML('beforeend', '<dialog class="guide" id="guide" aria-labelledby="g-title"></dialog>');
    box = document.querySelector('#guide');
    box.addEventListener('click', (e) => {
      if (e.target === box || e.target.closest('[data-close]')) return box.close();
      const go = e.target.closest('[data-go]'); if (go) { box.close(); spot(go.dataset.go); }
    });
  }
  box.innerHTML = `<div class="g-head"><h2 id="g-title">${esc(g.title)}</h2><button type="button" class="g-x" data-close aria-label="${esc(g.close)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>
    <div class="g-body" tabindex="0" role="region" aria-labelledby="g-title">
      <p class="g-lead">${esc(g.lead)}</p>
      <ol class="g-flow">${g.flow.map(([a, b]) => `<li><strong>${esc(a)}</strong> ${esc(b)}</li>`).join('')}</ol>
      ${g.phases.map((ph) => `<section class="g-phase"><h3>${esc(ph.name)}</h3><ol class="g-steps">${ph.steps.map((s) => `<li class="g-step">
        <h4>${esc(s.title)}${s.optional ? ` <span class="g-tag">${esc(g.optional)}</span>` : ''}</h4>
        <ul class="g-do">${s.do.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <p class="g-why"><strong>${esc(g.why)}</strong> ${esc(s.why)}</p>
        <button type="button" class="g-go" data-go="${esc(s.go).replace(/"/g, '&quot;')}">${esc(g.go)} <span aria-hidden="true">↗</span></button></li>`).join('')}</ol></section>`).join('')}
      <p class="g-end">${esc(g.end)}</p>
    </div>`;
  box.showModal(); box.querySelector('.g-body').scrollTop = 0;
}
function spot(go) { // point at the part of the page a step talks about; "|" separates the place from the one to use when it is not on the page
  const el = go.split('|').map((q) => document.querySelector(q)).find((e) => e?.getClientRects().length); if (!el) return;
  el.classList.remove('spot'); void el.offsetWidth; el.classList.add('spot'); setTimeout(() => el.classList.remove('spot'), 3200); // first the class: it keeps the place clear of the fixed header
  el.scrollIntoView({ block: el.offsetHeight > innerHeight * .8 ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
