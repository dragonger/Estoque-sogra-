// Transições e efeitos das opções 4 a 6, sem mexer no app: este arquivo só observa a tela e os toques.
// <html data-vai="frente|volta|aba|pronto"> fica por 700 ms depois de uma troca de tela; o desenho do
// movimento é de cada tema (tema-N.css). Redesenho na mesma tela (quantidade, filtro) não marca nada.
// Nada aqui segura o toque: o que flutua tem pointer-events:none, e "reduzir movimento" desliga tudo.
{
  const ABAS = ['inicio', 'produtos', 'vendas', 'clientes', 'historico'];
  const raiz = document.documentElement, tela = document.getElementById('tela');
  const barra = document.getElementById('barra'), folha = document.getElementById('folha');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const rota = () => location.hash.slice(2) || 'inicio';
  const itens = () => { try { return JSON.parse(localStorage.rascunho || '{}').itens || []; } catch { return []; } };
  const quem = (i) => i.produtoId || i.kitId || i.frase;
  const marcar = (e, classe) => { e.classList.remove(classe); void e.offsetWidth; e.classList.add(classe); };

  let antes = null, ordem = 0, relogio, pelaBarra = false, confirmou = false, toque = null, total = null;

  // ---------- o que a pessoa tocou (antes de o app agir) ----------
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    pelaBarra = barra.contains(b);
    if (!folha.contains(b)) confirmou = b.dataset.a === 'confirmar';
    const mini = b.querySelector('.mini');
    const recente = toque && Date.now() - toque.hora < 15000 ? toque : null;
    toque = {
      hora: Date.now(), acao: b.dataset.a, itens: itens(),
      de: (mini || b).getBoundingClientRect(),
      // "Vender ou tirar" não tem desenho: leva o do produto escolhido na folha anterior
      desenho: mini?.cloneNode(true) || (folha.contains(b) ? recente?.desenho : null),
    };
  }, true);

  // anel do Escanear (só o tema Petróleo desenha)
  document.addEventListener('pointerdown', (e) => {
    const p = e.target.closest('.principal');
    if (p) marcar(p, 'pulsa');
  });

  // ---------- o desenho do produto voa para a lista da venda ----------
  function voar(alvo, desenho, de) {
    const para = alvo.querySelector('.mini');
    if (!para) return;
    const a = para.getBoundingClientRect();
    const c = (desenho || para).cloneNode(true);
    const tema = getComputedStyle(raiz);
    const ms = parseFloat(tema.getPropertyValue('--voo-ms')) || 300;
    // começa centrado no que foi tocado e termina no lugar; se o item está fora da tela, para na beirada
    const x = de.left + de.width / 2 - a.width / 2, y = de.top + de.height / 2 - a.height / 2;
    const fimY = Math.min(Math.max(a.top, 56), innerHeight - barra.offsetHeight - a.height);
    c.classList.add('voo');
    c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, { left: x + 'px', top: y + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.append(c);
    const dx = a.left - x, dy = fimY - y;
    c.animate([
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${dx * .45}px,${dy * .5 - (parseFloat(tema.getPropertyValue('--voo-arco')) || 0)}px) scale(1.25)`, offset: .45 },
      { transform: `translate(${dx}px,${dy}px) scale(1)` },
    ], { duration: ms, easing: tema.getPropertyValue('--voo-curva').trim() || 'ease-out' }).onfinish = () => c.remove();
    setTimeout(() => c.remove(), ms + 200);
    para.animate([{ opacity: 0 }, { opacity: 0, offset: .85 }, { opacity: 1 }], { duration: ms });
  }

  const bater = () => { const t = tela.querySelector('#total'); if (t) marcar(t, 'mudou'); };
  // preço ou quantidade digitados: o total reage quando o campo é confirmado
  tela.addEventListener('change', (e) => {
    if (!e.target.matches('.iv,.iq')) return;
    const t = tela.querySelector('#total');
    if (t && t.textContent !== total) { total = t.textContent; if (!calmo.matches) bater(); }
  });

  function naVenda() {
    const agora = itens(), texto = tela.querySelector('#total')?.textContent ?? null;
    let novo = -1;
    if (toque && Date.now() - toque.hora < 15000 && !['qtd', 'entender', 'itemSeparar', 'itemTirar', 'tipo'].includes(toque.acao)) {
      const era = toque.itens;
      novo = agora.findIndex((i, k) => !era[k] || quem(era[k]) !== quem(i) || era[k].qtd < i.qtd);
    }
    const alvo = novo >= 0 ? tela.querySelectorAll('.item')[novo] : null;
    if (!calmo.matches) {
      if (alvo) { voar(alvo, toque.desenho, toque.de); marcar(alvo, 'novo'); }
      if (texto && (alvo || (total && texto !== total))) bater();
    }
    if (alvo) toque = null; // cada escolha voa uma vez
    total = texto;
  }

  // ---------- venda ou entrada concluída ----------
  function concluir() {
    const f = document.createElement('div');
    f.className = 'feito';
    f.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<span><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span>';
    document.body.append(f);
    setTimeout(() => f.remove(), 620);
  }

  // ---------- troca de tela ----------
  new MutationObserver(() => {
    const r = rota();
    // cada entrada do histórico ganha um número: número menor que o da tela anterior = voltou
    let n = history.state?.n;
    const voltou = n != null && n < ordem;
    if (n == null) history.replaceState({ n: n = ordem + 1 }, '');
    ordem = n;
    if (r !== antes && antes !== null) {
      let vai = voltou ? 'volta' : 'frente';
      if (ABAS.includes(r)) vai = ABAS.includes(antes) || pelaBarra ? 'aba' : 'volta';
      // só conta como concluída quando ela tocou em confirmar e o rascunho ficou vazio
      if (antes === 'movimento' && r === 'inicio' && confirmou && !itens().length) vai = 'pronto';
      if (r === 'movimento') naVenda(); // antes de marcar: as posições ainda não estão deslocadas
      delete raiz.dataset.vai;
      void raiz.offsetWidth;
      raiz.dataset.vai = vai;
      if (ABAS.includes(r) && !calmo.matches) barra.querySelector('.sim')?.classList.add('entrou');
      if (vai === 'pronto') { total = null; confirmou = false; if (!calmo.matches) concluir(); }
      clearTimeout(relogio);
      relogio = setTimeout(() => delete raiz.dataset.vai, 700);
    } else if (r === 'movimento') naVenda();
    antes = r;
    pelaBarra = false;
  }).observe(tela, { childList: true });

  // ---------- a folha desce ao fechar (o app já a escondeu; desce uma cópia que não recebe toque) ----------
  new MutationObserver((mudancas) => {
    if (!folha.hidden || calmo.matches) return;
    const saiu = mudancas.flatMap((m) => [...m.removedNodes]).find((x) => x.nodeType === 1);
    if (!saiu) return;
    const copia = document.createElement('div');
    copia.id = 'folha';
    copia.className = 'saindo';
    copia.inert = true;
    copia.setAttribute('aria-hidden', 'true');
    saiu.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    copia.append(saiu);
    document.body.append(copia);
    setTimeout(() => copia.remove(), 200);
  }).observe(folha, { childList: true });
}
