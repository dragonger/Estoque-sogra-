// Tela da lista de compras. Regras em reposicao.js. As marcas ficam so no celular (localStorage).
import { listaDeCompras, porMarca, textoDaLista } from './reposicao.js';

const PERIODOS = [[15, '15 dias'], [30, '1 mês'], [60, '2 meses']];
const MAIOR = 60; // quem sai da lista ate no maior periodo perde a marca

/** d: apoio de tela que vem de app.js. Acrescenta a tela em T e acoes em A. */
export function ligarCompras(d) {
  const { T, A, I, h, cru, esc, tela, reais, plural, produto, kit, produtos, pedidos, operacoes, miniP, passo, chip, topo, avisar, desenhar, tentar, gravar, N } = d;

  const ler = (chave, padrao) => { try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; } };
  const guardar = (chave, v) => { try { localStorage.setItem(chave, JSON.stringify(v)); } catch { /* sem espaco: vale ate fechar */ } };
  let dias = ler('comprasDias', 30);
  if (!PERIODOS.some(([n]) => n === dias)) dias = 30;
  // { id: { m: marcado, q: quantidade, so quando ela mexeu, s: a sugestao naquela hora } }
  let marcas = ler('compras', {});
  if (typeof marcas !== 'object' || Array.isArray(marcas)) marcas = {};

  const prontas = new Map(); // vale so ate o fim do toque atual
  const lista = (n = dias) => {
    if (!prontas.size) queueMicrotask(() => prontas.clear());
    if (!prontas.has(n)) prontas.set(n, calcular(n));
    return prontas.get(n);
  };
  const calcular = (n) => listaDeCompras({ produtos: produtos(), operacoes: operacoes(), pedidos: pedidos(), kitPorId: kit, produtoPorId: produto, dias: n });
  const marcado = (i) => !!marcas[i.produto.id]?.m;
  const quanto = (i) => { const { q, s } = marcas[i.produto.id] || {}; return Number.isInteger(q) && q > 0 && s === i.sugestao ? q : i.sugestao; };
  const marcados = () => lista().filter(marcado).map((i) => ({ ...i, qtd: quanto(i) }));
  const mudar = (id, novo) => { marcas[id] = { ...marcas[id], ...novo }; guardar('compras', marcas); };

  function podar(todos) {
    const ficam = new Set(todos.map((i) => i.produto.id));
    const sairam = Object.keys(marcas).filter((id) => !ficam.has(id));
    for (const id of sairam) delete marcas[id];
    if (sairam.length) guardar('compras', marcas);
  }

  function porque(i) {
    const tem = i.tem ? `Tem ${i.tem}.` : 'Acabou.';
    const vencido = i.tem < N.estoque(i.produto) ? ' Há peças vencidas.' : '';
    const pediram = i.pediram ? ' Pediram e não tinha.' : '';
    if (i.motivo === 'pedido') return `${i.falta === 1 ? 'Falta' : 'Faltam'} ${i.falta} para pedidos.${vencido}${pediram}`;
    const emPedido = i.comprometido ? ` ${plural(i.comprometido, 'já está em pedido', 'já estão em pedidos')}.` : '';
    if (i.motivo === 'pediram') return `${tem}${vencido}${emPedido}${pediram}`;
    return `${tem}${vencido}${emPedido}${pediram} ${i.base === 'vendas' ? `Vende cerca de ${i.porMes} por mês.` : 'Ainda há poucas vendas para calcular.'}`;
  }

  function item(i) {
    const p = i.produto, on = marcado(i), q = quanto(i), id = esc(p.id);
    return h`<div class="compra"><label class="marcar"><input type="checkbox" id="compra-${p.id}" data-compra="${p.id}" ${cru(on ? 'checked' : '')}>${miniP(p)}<span class="info"><b class="t">${p.nome}</b><small>${porque(i)}</small>${on ? '' : h`<small class="forte">Comprar ${q}</small>`}</span></label>${on
      ? h`<div class="linha2"><span class="forte">Comprar</span>${passo(`data-a="compraMenos" data-id="${id}"`, `data-a="compraMais" data-id="${id}"`, h`<b>${q}</b>`, p.nome)}</div>`
      : i.motivo === 'pedido' ? '' : h`<div class="linha2"><button type="button" class="bt txt nao-repor" data-a="naoRepor" data-id="${p.id}" aria-label="Não vou repor ${p.nome}">Não vou repor</button></div>`}</div>`;
  }

  T.compras = () => {
    const todos = lista(MAIOR), itens = lista();
    podar(todos);
    const cabeca = h`<div class="pg">${topo('Lista de compras')}`;
    if (!todos.length) return h`${cabeca}<p class="vazio">Nada para comprar agora.</p><p>Quando um produto começar a acabar, ele aparece aqui.</p></div>`;
    const periodo = h`<h2 id="durar">Comprar para durar</h2><div class="seg" role="group" aria-labelledby="durar">${PERIODOS.map(([n, nome]) => chip(n === dias, `data-a="compraDias" data-c="${n}"`, nome))}</div>`;
    if (!itens.length) return h`${cabeca}${periodo}<p class="vazio">Nada para comprar agora.</p><p>Escolha um tempo maior para ver o que vai faltar depois.</p></div>`;
    return h`${cabeca}${periodo}
      <div class="bts compra-todos"><button type="button" class="bt" data-a="compraTudo">Marcar tudo</button><button type="button" class="bt" data-a="compraNada">Desmarcar tudo</button></div>
      ${porMarca(itens).map(([marca, doGrupo]) => h`<h2>${marca}</h2>${doGrupo.map(item)}`)}</div>`;
  };

  T.compras.base = () => {
    if (!lista().length) return '';
    const m = marcados();
    if (!m.length) return h`<p class="vazio">Marque o que vai comprar para copiar ou mandar a lista.</p>`;
    const semCusto = m.filter((i) => i.produto.custo == null).length;
    const custo = m.reduce((s, i) => s + (i.produto.custo ?? 0) * i.qtd, 0);
    const fora = semCusto ? `, sem contar ${plural(semCusto, 'produto', 'produtos')} sem custo` : '';
    return h`<p class="compra-custo">${semCusto < m.length ? h`Vai custar cerca de <b>${reais(custo)}</b>${fora}.` : 'Sem custo gravado para fazer a conta.'}</p>
      <div class="bts"><button type="button" class="bt" data-a="compraCopiar">${I.copiar}Copiar</button><a class="bt pri" aria-label="Mandar no WhatsApp" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(textoDaLista(m))}">${I.zap}WhatsApp</a></div>`;
  };

  T.compras.depois = () => {
    for (const x of tela.querySelectorAll('[data-compra]')) x.onchange = () => { mudar(x.dataset.compra, { m: x.checked }); desenhar(true); };
  };

  const somar = (id, n) => {
    const i = lista().find((x) => x.produto.id === id);
    if (!i) return;
    mudar(id, { q: Math.min(999, Math.max(1, quanto(i) + n)), s: i.sugestao });
    desenhar(true);
  };
  const marcarTudo = (m) => { for (const i of lista()) marcas[i.produto.id] = { ...marcas[i.produto.id], m }; guardar('compras', marcas); desenhar(true); };

  // copia sem a area de transferencia moderna (WebView antiga)
  function copiarVelho(texto) {
    const a = document.createElement('textarea');
    a.value = texto;
    a.readOnly = true;
    a.className = 'oculto';
    document.body.append(a);
    a.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* avisa abaixo */ }
    a.remove();
    return ok;
  }

  Object.assign(A, {
    compraDias({ c }) { dias = Number(c); guardar('comprasDias', dias); desenhar(true); },
    compraMais({ id }) { somar(id, 1); },
    compraMenos({ id }) { somar(id, -1); },
    naoRepor({ id }) {
      const mudarProduto = (semRepor) => tentar(async () => { await gravar({ produtos: [{ ...produto(id), semRepor }] }); prontas.clear(); desenhar(true); });
      return mudarProduto(true).then(() => { if (produto(id)?.semRepor) avisar('Saiu da lista de compras.', 'Desfazer', () => mudarProduto(false)); });
    },
    compraTudo() { marcarTudo(true); },
    compraNada() { marcarTudo(false); },
    async compraCopiar(_, botao) {
      const texto = textoDaLista(marcados());
      try { await navigator.clipboard.writeText(texto); return avisar('Lista copiada.'); } catch { /* tenta do jeito antigo */ }
      const ok = copiarVelho(texto);
      botao?.focus();
      avisar(ok ? 'Lista copiada.' : 'Não consegui copiar. Use o botão do WhatsApp.');
    },
  });

  return { quantos: () => lista().length };
}
