// O teclado encolhe a tela (MainActivity cuida disso no Android). Aqui o campo escolhido sobe para ficar a vista.
const FOLGA = 12;
const escreve = (e) => !!e?.matches?.('textarea,input:not([type=file],[type=checkbox],[type=radio])');

export function ligarTeclado(barra) {
  const raiz = document.documentElement;
  let cheia = innerHeight, largura = innerWidth, aberto = false;

  function mostrar() {
    const e = document.activeElement;
    if (!aberto || !escreve(e)) return;
    const dlg = e.closest('[role=dialog]');
    const area = dlg?.getBoundingClientRect(), b = barra.getBoundingClientRect();
    const topo = (area ? Math.max(0, area.top) : 0) + FOLGA;
    const fim = (area ? Math.min(innerHeight, area.bottom) : b.height ? Math.min(innerHeight, b.top) : innerHeight) - FOLGA;
    const campo = e.getBoundingClientRect();
    // com o nome do campo junto, quando cabe
    const rotulo = Math.min(campo.top, (e.closest('.campo-f,label') || e).getBoundingClientRect().top);
    const cima = campo.bottom - rotulo <= fim - topo ? rotulo : campo.top;
    const anda = cima < topo ? cima - topo : campo.bottom > fim ? Math.min(campo.bottom - fim, cima - topo) : 0;
    if (anda) (dlg || window).scrollBy(0, anda);
  }

  let espera;
  // duas vezes: ja, e depois que o teclado e a rolagem do proprio Android param
  const agendar = () => { requestAnimationFrame(mostrar); clearTimeout(espera); espera = setTimeout(mostrar, 150); };

  addEventListener('resize', () => {
    // sem campo escolhido, a tela menor e tela dividida ou celular deitado, nao teclado
    if (innerWidth !== largura || innerHeight > cheia || !escreve(document.activeElement)) { cheia = innerHeight; largura = innerWidth; }
    aberto = innerHeight < cheia - 120;
    raiz.classList.toggle('teclado', aberto);
    if (aberto) agendar();
  });
  document.addEventListener('focusin', () => { if (aberto) agendar(); });
}
