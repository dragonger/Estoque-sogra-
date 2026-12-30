// Antes de tudo: a tela pedida ja em cinza. Arquivo a parte porque a politica de seguranca nao aceita script na pagina.
(() => {
  const tela = document.getElementById('tela'), vitrine = document.createElement('template');
  vitrine.id = 'esq-inicio'; vitrine.innerHTML = tela.innerHTML; document.body.append(vitrine);
  const [rota] = location.hash.slice(1).split(/[/?]/);
  try { if (JSON.parse(localStorage.getItem('loja:' + location.pathname.split('/')[1])).conta) document.body.classList.add('tem-conta'); } catch { /* sem nada guardado */ }
  const forma = document.getElementById('esq-' + ({ pedidos: 'conta', entrar: 'conta' }[rota] || rota));
  if (forma && rota !== 'inicio') tela.innerHTML = forma.innerHTML;
  // o programa da loja nao chegou: tentar de novo e abrir a pagina outra vez
  addEventListener('error', (e) => { if (e.target.type === 'module') document.body.classList.add('sem-js'); }, true);
  document.addEventListener('click', (e) => { if (document.body.classList.contains('sem-js') && e.target.closest('[data-a=demorou]')) location.reload(); });
})();
