// "Como citar": the references (the site and the author's workbook) follow ABNT NBR 6023:2025. Fills in the access date (today)
// where there is an address, and copies the text, titles in bold.
// The same file is used in PPFR, PPM, PPFM, PPO and ClickDieta. The second list (#artigos, the author's publications) is optional.
const L = {
  pt: ['Como citar', 'Copiar citações', 'Citações copiadas.', 'Selecione o texto acima e copie.', 'Publicações sobre o PPFM', 'Copiar publicações', 'Publicações copiadas.'],
  en: ['How to cite', 'Copy citations', 'Citations copied.', 'Select the text above and copy it.', 'Publications on PPFM', 'Copy publications', 'Publications copied.'],
  es: ['Cómo citar', 'Copiar citas', 'Citas copiadas.', 'Seleccione el texto de arriba y cópielo.', 'Publicaciones sobre el PPFM', 'Copiar publicaciones', 'Publicaciones copiadas.'],
};
const MONTHS = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
const $ = (id) => document.getElementById(id), root = document.documentElement;
const words = () => L[root.lang.slice(0, 2)] ?? L.pt;
const d = new Date();

// title, copy and done: positions of the texts in L
function list(box, button, said, heading, title, copy, done) {
  if (!box) return;
  const refs = [...box.querySelectorAll('p')];
  for (const p of refs) if (p.querySelector('a')) p.append(` Acesso em: ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}.`);

  const label = () => { button.textContent = words()[copy]; said.textContent = ''; if (heading) heading.textContent = words()[title]; };
  label(); button.hidden = false;
  new MutationObserver(label).observe(root, { attributeFilter: ['lang'] });

  button.addEventListener('click', async () => {
    const text = refs.map((p) => p.textContent.trim()).join('\n\n');
    const html = refs.map((p) => `<p>${p.innerHTML.replace(/<\/?a\b[^>]*>/g, '').trim()}</p>`).join('');
    const blob = (s, type) => new Blob([s], { type });
    try {
      if (window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob(text, 'text/plain'), 'text/html': blob(html, 'text/html') })]);
      else await navigator.clipboard.writeText(text);
      said.textContent = words()[done];
    } catch { getSelection().selectAllChildren(box); said.textContent = words()[3]; }
  });
}
list($('citacao'), $('citar'), $('citar-ok'), $('citar-t'), 0, 1, 2);
list($('artigos'), $('citar-artigos'), $('citar-artigos-ok'), $('artigos-t'), 4, 5, 6);
