// Avisa o CSS quando a tela troca, sem mexer no app: <html data-vai="frente|volta|aba"> por 400 ms.
// Redesenho na mesma tela (mudar quantidade, filtro) nao marca nada, entao nada se repete a toa.
{
  const ABAS = ['inicio', 'produtos', 'vendas', 'clientes', 'historico'];
  const rota = () => location.hash.slice(2) || 'inicio', raiz = document.documentElement;
  let antes = null, pilha = [], relogio;
  new MutationObserver(() => {
    const r = rota();
    if (r === antes) return;
    const volta = pilha.at(-2) === r;
    if (antes !== null) raiz.dataset.vai = ABAS.includes(r) && ABAS.includes(antes.split('/')[0]) ? 'aba' : volta ? 'volta' : 'frente';
    // venda ou entrada concluida: sai da movimentacao para o inicio
    if (antes === 'movimento' && r === 'inicio') raiz.dataset.vai = 'pronto';
    if (volta) pilha.pop(); else if (ABAS.includes(r)) pilha = [r]; else pilha.push(r);
    antes = r;
    clearTimeout(relogio);
    relogio = setTimeout(() => delete raiz.dataset.vai, 700);
  }).observe(document.getElementById('tela'), { childList: true });
}
