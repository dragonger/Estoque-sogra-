// Telas de pedidos e reservas. As regras ficam em pedidos.js; aqui so tela e gravacao.
import { vigiar } from './campos.js';
import * as N from './nucleo.js';
import * as P from './pedidos.js';
import { mensagemDoPedido, perguntaSeQuer } from './mensagens.js';
import { numeroZap, primeiroNome } from './clientes.js';
import { pedidoJaApagado } from './loja.js';
import { dados, gravar } from './banco.js';

export const pedidos = () => [...dados.pedidos.values()];
const pedido = (id) => dados.pedidos.get(id);
const primeiro = (p) => primeiroNome(p.nome);
const MOTIVOS = [P.PECA_ACABOU, 'Não consigo entregar', 'Não consegui falar com a pessoa', 'A pessoa desistiu'];
const RECEBER = { entregar: 'entregar', retirar: 'vai retirar' };

/** c: apoio de tela que vem de app.js. Acrescenta telas em T e acoes em A. */
export function ligarPedidos(c) {
  const { T, A, I, h, cru, esc, tela, reais, plural, produto, kit, cliente, miniP, miniK, miniDe, conteudoKit, dataHora, diaNome, hora, loja, avisar, perguntar, folha, tentar, desenhar, vai, troca, chip, chipOk, campoF, at, passo } = c;
  const ctx = () => ({ pedidos: pedidos(), produtoPorId: produto, kitPorId: kit });
  let aba = 'novos', escolha = null;
  let outroDia = null; // pedido com o campo de data aberto
  const guardar = { obs: '', entrega: 'retirar', telefone: '' };

  const quando = (d) => `${diaNome(d)}, ${hora(d)}`;
  const diaMes = (d) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const vao = (p) => (['aprovado', 'entregue', 'cancelado'].includes(p.estado) ? p.itens.filter((i) => i.qtdAprovada) : p.itens);
  const qtdDe = (i) => i.qtdAprovada ?? i.qtd;
  const contar = (l) => plural(l.reduce((s, i) => s + qtdDe(i), 0), 'item', 'itens');
  const mini = (i) => (i.kitId ? (kit(i.kitId) ? miniK(kit(i.kitId)) : miniP({ id: i.kitId, nome: i.nome })) : miniDe(i.produtoId, i.nome));
  const vencida = (p) => P.reservaVencida(p);
  const daquiA = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return P.diaDe(d); };
  // "quinta, 08/01"
  const semanaDia = (dia) => { const d = P.dataDoDia(dia); return `${d.toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0]}, ${diaMes(d)}`; };
  const nomeDia = (dia) => (dia < daquiA(0) ? `Era para ${diaMes(P.dataDoDia(dia))}` : dia === daquiA(0) ? 'Hoje' : dia === daquiA(1) ? 'Amanhã' : semanaDia(dia));
  const faltaNoEstoque = () => new Set(P.conflitos(pedidos(), produto).map((x) => x.id));
  const comFalta = (p, faltam) => p.estado === 'aprovado' && p.fechado.itens.some((i) => faltam.has(i.produtoId));
  const linhaIt = (i, q, extra = '') => h`<div class="it centro">${mini(i)}<div class="info"><b class="t">${q > 1 ? q + ' ' : ''}${i.nome}</b>${i.kitId && kit(i.kitId) ? h`<small>${conteudoKit(kit(i.kitId))}</small>` : ''}${extra}</div>${i.preco == null ? '' : h`<span class="dir">${reais(i.preco * q)}</span>`}</div>`;
  const bilhete = (icone, forte, texto, cls = '') => h`<div class="bilhete ${cls}">${icone}<div><b>${forte}</b> ${texto}</div></div>`;
  const ordem = (a, b) => b.criado.localeCompare(a.criado);

  const SELO = { recusado: 'Recusado', cancelado: 'Reserva cancelada' };
  function cartao(p, faltam) {
    const l = vao(p), total = P.totalPedido(p);
    const falta = p.estado === 'aprovado' && loja().falta(p)?.falta;
    const selos = [
      p.estado === 'aprovado' && p.dia && h`<span class="selo">${nomeDia(p.dia)}</span>`,
      falta ? h`<span class="selo">Falta ${reais(falta)}</span>` : loja().selo(p),
      p.estado === 'aprovado' && p.loja && p.avisar && numeroZap(p.telefone) && h`<span class="selo">Falta avisar</span>`,
      p.estado === 'novo' && P.daParaAtender(p, ctx()).some((n, k) => n < p.itens[k].qtd) && h`<span class="selo ruim">Falta peça para este pedido</span>`,
      comFalta(p, faltam) && h`<span class="selo ruim">Falta peça no estoque</span>`,
      vencida(p) && h`<span class="selo">Guardado desde ${diaMes(new Date(new Date(p.reservaAte) - P.DIAS_RESERVA * 864e5))}</span>`,
      SELO[p.estado] && h`<span class="selo">${SELO[p.estado]}</span>`,
    ].filter(Boolean);
    return h`<button type="button" class="cart ${p.estado}" data-ir="pedido/${p.id}"><span class="l1"><b>${p.nome}</b>${I.seta}</span><small>${quando(p.criado)} · ${contar(l)} · ${RECEBER[p.entrega]}${p.loja ? ' · pela loja' : ''}</small><span class="minis">${l.slice(0, 3).map(mini)}${l.length > 3 ? h`<b>+${l.length - 3}</b>` : ''}${total ? h`<span class="preco">${reais(total)}</span>` : ''}</span>${selos}</button>`;
  }
  const grupo = (titulo, l, faltam) => (l.length ? h`<h2>${titulo}</h2>${l.map((p) => cartao(p, faltam))}` : '');

  T.pedidos = () => {
    const todos = pedidos().sort(ordem), de = (...e) => todos.filter((p) => e.includes(p.estado)), faltam = faltaNoEstoque();
    const novos = de('novo').reverse(), res = P.porDia(de('aprovado').reverse()), fim = de('entregue'), nao = de('recusado', 'cancelado');
    const corpo = {
      novos: novos.length ? novos.map((p) => cartao(p, faltam)) : h`<p class="vazio">Nenhum pedido novo.${dados.config.loja?.aberta ? ' Quando alguém pedir pela loja, aparece aqui.' : todos.length ? '' : ' Quando alguém pedir uma peça para buscar ou receber depois, anote aqui. A peça fica guardada e só vira venda na entrega.'}</p>`,
      reservados: res.length ? h`${grupo('Separar e entregar', res, faltam)}` : h`<p class="vazio">Nada reservado agora.</p>`,
      entregues: fim.length || nao.length ? h`${grupo('Entregues', fim, faltam)}${grupo('Não deram certo', nao, faltam)}` : h`<p class="vazio">Nenhuma entrega ainda.</p>`,
    }[aba];
    const abas = [['novos', 'Novos', novos.length], ['reservados', 'Reservados', res.length], ['entregues', 'Entregues', 0]];
    return h`<div class="pg"><h1>Pedidos</h1>${loja().faixa()}${loja().aDevolver()}<div class="seg depois">${abas.map(([k, n, q]) => chip(k === aba, `data-a="abaPedidos" data-c="${k}"`, h`${n}${q ? h`<span class="n">${q}</span>` : ''}`))}</div>${corpo}</div>`;
  };
  T.pedidos.base = () => h`<button class="bt pri cheio" data-a="anotarPedido">${I.mais}Anotar pedido</button>`;

  // um botao de WhatsApp por pedido, so com telefone valido
  const botaoZap = (p) => {
    if (!numeroZap(p.telefone)) return '';
    const l = dados.config.loja, s = dados.config.lojaSync, link = loja().linkDoPedido(p), pagamento = loja().pagamento(p), pergunta = perguntaSeQuer(p, pagamento);
    const texto = mensagemDoPedido(p, { pagamento, link, pagarNoLink: !!(l?.pix || (l?.pagarOnline && l.podePagar)) });
    const nome = p.estado === 'novo' ? 'Chamar no WhatsApp' : pergunta ? 'Perguntar se ainda quer' : 'Mandar a resposta';
    // pedido que a loja ja apagou, ou codigo recusado: o link nao vai chegar, entao nao promete
    const espera = l && p.loja && p.estado !== 'novo' && !pergunta && !link && !s?.recusada && !s?.apagados?.[p.id] && !pedidoJaApagado(p);
    return h`<a class="bt cheio depois" target="_blank" rel="noopener" ${cru(p.estado === 'aprovado' && p.avisar ? `data-a="avisou" data-id="${esc(p.id)}"` : '')} href="https://wa.me/${numeroZap(p.telefone)}?text=${encodeURIComponent(texto)}">${I.zap}${nome}</a>${espera ? h`<p class="depois"><small>O link do pedido entra na mensagem quando a loja atualizar.</small></p>` : ''}`;
  };
  const queDia = (p) => {
    const hoje = daquiA(0), amanha = daquiA(1), outro = p.dia && p.dia !== hoje && p.dia !== amanha, campo = outro || outroDia === p.id;
    const um = (dia, nome) => chipOk(p.dia === dia, `data-a="marcarDia" data-id="${esc(p.id)}" data-c="${dia}"`, nome);
    return h`<h2>Que dia? <small>(se quiser)</small></h2><p><small>${numeroZap(p.telefone) ? 'Se marcar, o dia vai na mensagem do WhatsApp. Se já mandou, mande de novo.' : 'Fica anotado aqui.'}</small></p>
      <div class="chips depois">${um(hoje, 'Hoje')}${um(amanha, 'Amanhã')}${chipOk(outro, `data-a="outroDia" data-id="${esc(p.id)}"`, outro ? nomeDia(p.dia) : 'Outro dia')}</div>
      ${campo ? campoF('Escolha o dia', at({ id: 'diaPedido', type: 'date', min: hoje, max: daquiA(60), value: outro ? p.dia : '' })) : ''}
      ${p.dia ? h`<button type="button" class="bt txt" data-a="marcarDia" data-id="${p.id}">Apagar o dia</button>` : ''}`;
  };
  // o que veio diferente da loja: ela precisa saber antes de reservar
  const avisoLoja = (p) => (p.estado !== 'novo' || !p.loja ? '' : h`${p.loja.antes ? bilhete(I.sino, `Na loja este pedido aparece como ${p.loja.antes === 'entregue' ? 'entregue' : 'reservado'}.`, 'Isso acontece depois de recuperar um backup. Confira antes de reservar.', 'amarelo') : ''}${p.itens.length < p.loja.itens ? bilhete(I.sino, 'Veio um item com defeito.', 'Confirme o pedido com a cliente.', 'amarelo') : ''}`);
  function prazo(p) {
    const passou = P.passouDoPrazo(p), dia = P.diaPassaDoPrazo(p), ate = diaMes(p.reservaAte), fim = P.novoPrazo(p);
    if (!passou && !dia) return bilhete(I.sacola, `Guardado para ${primeiro(p)} até ${ate}.`, 'Só vira venda quando você confirmar a entrega.');
    const longe = P.diaDe(fim) === p.dia; // 7 dias nao bastam: guarda ate o dia combinado
    return h`${vencida(p) ? bilhete(I.sino, 'Passou do prazo.', `Estava guardado até ${ate}. A reserva continua até você decidir.`, 'amarelo')
      : dia ? bilhete(I.sino, 'O dia passa do prazo.', `${passou ? 'Estava' : 'Está'} guardado até ${ate}. Guarde por mais dias.`, 'amarelo')
        : bilhete(I.sacola, `Guardado para ${primeiro(p)}.`, 'Só vira venda quando você confirmar a entrega.')}${vencida(p) || dia
      ? h`<button class="bt cheio depois" data-a="renovarPedido" data-id="${p.id}">${longe ? `Guardar até ${diaMes(fim)}` : `Guardar por mais ${P.DIAS_RESERVA} dias`}</button>` : ''}`;
  }
  T.pedido = (id) => {
    const p = pedido(id);
    if (!p) return T.sumiu();
    const caixa = (corpo) => h`<div class="pg"><div class="topo"><button type="button" class="volta" data-a="voltar">${I.volta}Voltar</button></div><h1>${p.nome}</h1>
      <p><small>Pedido ${p.loja ? h`${p.loja.numero} pela loja` : p.codigo} · ${quando(p.criado)}</small></p><p>${p.telefone ? h`${P.formatarTelefone(p.telefone)} · ` : ''}<b>${p.entrega === 'entregar' ? 'Quer receber' : 'Vai retirar'}</b></p>
      ${p.obs ? h`<div class="bilhete amarelo"><div>“${p.obs}”</div></div>` : ''}${loja().avisoPago(p)}${avisoLoja(p)}${corpo}${p.loja ? loja().botaoAcesso(p.telefone, p.nome) : ''}</div>`;
    if (p.estado === 'novo') {
      const da = P.daParaAtender(p, ctx()), falta = da.some((n, k) => n < p.itens[k].qtd), zero = da.every((n) => !n);
      const est = (i, k) => (da[k] < i.qtd ? h`<span class="zero forte">${da[k] ? `Só dá para guardar ${da[k]}` : 'Não tem livre'}</span>` : h`<small>Tem livre</small>`);
      return caixa(h`${falta ? bilhete(I.sino, zero ? 'Não tem peça livre para este pedido.' : 'Falta peça.', 'Já está guardada para outra pessoa ou acabou.', 'ruim') : ''}
        <h2>Itens</h2>${p.itens.map((i, k) => linhaIt(i, i.qtd, est(i, k)))}<p class="depois"><small>Ao reservar, as peças ficam guardadas. O estoque só baixa na entrega.</small></p>${botaoZap(p)}`);
    }
    const itens = h`<h2>Itens</h2>${vao(p).map((i) => linhaIt(i, qtdDe(i)))}`;
    const fora = p.itens.filter((i) => i.qtdAprovada != null && i.qtdAprovada < i.qtd);
    const foraH = fora.length ? h`<h2>Ficou de fora</h2>${fora.map((i) => linhaIt({ ...i, preco: null }, i.qtd - i.qtdAprovada))}` : '';
    if (p.estado === 'aprovado') {
      return caixa(h`${comFalta(p, faltaNoEstoque()) ? bilhete(I.sino, 'Falta peça no estoque.', 'Alguma saiu depois da reserva. Corrija a quantidade do produto ou cancele esta reserva.', 'ruim') : ''}
        ${prazo(p)}${loja().botaoRecebi(p)}${botaoZap(p)}${queDia(p)}${itens}${foraH}`);
    }
    const frase = { entregue: 'Entregue. Já está nas suas vendas.', recusado: 'Você recusou este pedido.', cancelado: 'Você cancelou a reserva.' }[p.estado];
    return caixa(h`<div class="bilhete"><div><b>${frase}</b>${p.motivo ? h`<br>${p.motivo}` : ''}</div></div>${p.estado === 'entregue' ? '' : botaoZap(p)}${itens}${foraH}${p.estado === 'entregue' ? h`<button class="bt cheio depois" data-a="desfazerEntrega" data-id="${id}">Desfazer entrega</button>` : ''}`);
  };
  T.pedido.depois = (id) => {
    const x = tela.querySelector('#diaPedido');
    if (x) x.onchange = () => (x.validity.valid ? mudarDia(id, x.value || null) : avisar('Escolha de hoje em diante, até um ano.'));
  };
  T.pedido.sair = () => { outroDia = null; };
  T.pedido.base = (id) => {
    const p = pedido(id);
    if (!p || !['novo', 'aprovado'].includes(p.estado)) return '';
    const total = (t) => h`<div class="total"><span>${t}</span><strong>${reais(P.totalPedido(p))}</strong></div>`;
    const pg = loja().falta(p);
    if (p.estado === 'aprovado') return h`${!pg ? total('Vai receber') : pg.falta ? h`<div class="total"><span>Falta receber</span><strong>${reais(pg.falta)}</strong></div>` : total('Já pago')}<button class="bt pri cheio" data-a="entregarPedido" data-id="${id}">Confirmar entrega</button><button class="bt txt cheio" data-a="cancelarPedido" data-id="${id}">Cancelar reserva</button>`;
    const da = P.daParaAtender(p, ctx());
    if (da.every((n) => !n)) return h`${total('Total')}<button class="bt pri cheio" data-a="recusarPedido" data-id="${id}">Recusar pedido</button>`;
    if (da.some((n, k) => n < p.itens[k].qtd)) return h`${total('Total')}<button class="bt pri cheio" data-ir="escolher/${id}">Escolher o que reservar</button><button class="bt txt cheio" data-a="recusarPedido" data-id="${id}">Recusar pedido</button>`;
    return h`${total('Total')}<button class="bt pri cheio" data-a="aprovarPedido" data-id="${id}">Reservar tudo</button><div class="bts depois"><button class="bt" data-ir="escolher/${id}">Escolher itens</button><button class="bt txt" data-a="recusarPedido" data-id="${id}">Recusar</button></div>`;
  };

  // aprovar so uma parte
  const doEscolher = (id) => {
    const p = pedido(id), da = P.daParaAtender(p, ctx());
    if (escolha?.id !== id) escolha = { id, q: [...da] };
    escolha.q = escolha.q.map((q, k) => Math.min(q, da[k]));
    return { p, da, q: escolha.q };
  };
  T.escolher = (id) => {
    if (pedido(id)?.estado !== 'novo') return T.pedido(id);
    const { p, da, q } = doEscolher(id);
    return h`<div class="pg"><div class="topo"><button type="button" class="volta" data-a="voltar">${I.volta}Pedido</button></div><h1>O que você vai guardar?</h1>
      ${p.itens.map((i, k) => h`<div class="it centro"><label class="marcar"><input type="checkbox" id="marca${k}" data-k="${k}" ${cru(q[k] ? 'checked' : '')} ${cru(da[k] ? '' : 'disabled')}>${mini(i)}<span class="info"><b class="t">${i.nome}</b><small>${i.preco == null ? 'Sem preço' : reais(i.preco)}${i.qtd > 1 ? ` · pediu ${i.qtd}` : ''}</small>${da[k] < i.qtd ? h`<span class="zero forte">${da[k] ? `Só dá para guardar ${da[k]}` : 'Não tem livre'}</span>` : ''}</span></label>${i.qtd > 1 && q[k] ? h`<div class="linha2 direita">${passo(`data-a="escolherQtd" data-k="${k}" data-d="-1"`, `data-a="escolherQtd" data-k="${k}" data-d="1"`, h`<b>${q[k]}</b>`, i.nome)}</div>` : ''}</div>`)}</div>`;
  };
  T.escolher.base = (id) => {
    if (pedido(id)?.estado !== 'novo') return T.pedido.base(id);
    const { p, q } = doEscolher(id), n = q.reduce((a, b) => a + b, 0);
    return h`<div class="total"><span>${n} de ${plural(p.itens.reduce((s, i) => s + i.qtd, 0), 'item', 'itens')}</span><strong>${reais(p.itens.reduce((s, i, k) => s + (i.preco || 0) * q[k], 0))}</strong></div><button class="bt pri cheio" data-a="reservarEscolha" data-id="${id}">${n ? `Reservar ${plural(n, 'item', 'itens')}` : 'Marque pelo menos um'}</button>`;
  };
  T.escolher.depois = () => {
    for (const x of tela.querySelectorAll('.marcar input')) x.onchange = () => { escolha.q[x.dataset.k] = x.checked ? P.daParaAtender(pedido(escolha.id), ctx())[x.dataset.k] : 0; desenhar(true); };
  };
  T.escolher.sair = () => { escolha = null; };

  // ---------- da sacola para o pedido ----------
  const semPeca = () => {
    const { itens } = N.abrirKits(c.rasc().itens, kit, produto);
    return P.emFalta(itens, P.reservas(pedidos()), produto);
  };
  T.guardar = () => {
    const r = c.rasc();
    if (!r.itens.length || r.motivo !== 'venda' || r.itens.some((i) => !i.kitId && !produto(i.produtoId))) return T.movimento();
    const falta = semPeca(), cli = cliente(r.clienteId);
    return h`<div class="pg"><div class="topo"><button type="button" class="volta" data-a="voltar">${I.volta}Sacola</button></div><h1>Guardar para quem?</h1>
      <div class="depois">${c.quemChips()}</div>
      ${cli?.telefone ? h`<p class="depois">Telefone: ${P.formatarTelefone(cli.telefone)}</p>` : campoF('Telefone', at({ id: 'telPedido', 'data-campo': 'telefone', type: 'tel', inputmode: 'tel', maxlength: 30, value: guardar.telefone }), '(se quiser, para o WhatsApp)')}
      <h2>Como vai receber?</h2><div class="chips">${chipOk(guardar.entrega === 'retirar', 'data-a="comoRecebe" data-c="retirar"', 'Vem buscar')}${chipOk(guardar.entrega === 'entregar', 'data-a="comoRecebe" data-c="entregar"', 'Eu entrego')}</div>
      <div class="campo-f"><label>Observação <small>(se tiver)</small><textarea class="caixa obs" id="obsPedido" maxlength="300">${guardar.obs}</textarea></label></div>
      ${falta.length ? h`<p class="nota ruim">Não dá para reservar agora. ${falta.map((f) => `${f.produto.nome}: livre ${f.livre}, pedido ${f.qtd}.`).join(' ')} Você pode só anotar e reservar quando chegar.</p>` : h`<p class="nota">As peças ficam guardadas por ${P.DIAS_RESERVA} dias. O estoque só baixa quando você confirmar a entrega.</p>`}</div>`;
  };
  T.guardar.base = () => {
    const r = c.rasc();
    if (!r.itens.length || r.motivo !== 'venda' || r.itens.some((i) => !i.kitId && !produto(i.produtoId))) return T.movimento.base();
    return semPeca().length ? h`<button class="bt pri cheio" data-a="criarPedido">Só anotar o pedido</button>`
      : h`<button class="bt pri cheio" data-a="criarPedido" data-c="reservar">Reservar ${plural(r.itens.reduce((s, i) => s + i.qtd, 0), 'item', 'itens')}</button><button class="bt txt cheio" data-a="criarPedido">Só anotar, sem reservar</button>`;
  };
  T.guardar.depois = () => {
    const o = tela.querySelector('#obsPedido'), t = tela.querySelector('#telPedido');
    if (o) o.oninput = () => { guardar.obs = o.value; };
    if (t) {
      t.oninput = () => { guardar.telefone = t.value; };
      vigiar(t.closest('.pg'), [['#telPedido', (c) => P.dicaTelefone(c.value), 'dica']]);
    }
  };
  const limparGuardar = () => Object.assign(guardar, { obs: '', entrega: 'retirar', telefone: '' });

  // grava o pedido mudado e mostra
  const salvar = (p, recado) => tentar(async () => { await gravar({ pedidos: [p()] }); recado(); });
  const reservar = (id, qs) => salvar(() => P.aprovar(pedido(id), ctx(), qs), () => {
    aba = 'reservados';
    if (location.hash.startsWith('#/escolher')) c.voltar(); else desenhar();
    avisar(`Reservado para ${primeiro(pedido(id))}.`);
  });
  const mudarDia = (id, dia) => salvar(() => P.marcarDia(pedido(id), dia), () => { outroDia = null; desenhar(true); avisar(dia ? 'Dia anotado.' : 'Dia apagado.'); });
  Object.assign(A, {
    marcarDia: (d) => mudarDia(d.id, d.c || null),
    avisou: (d) => salvar(() => P.avisou(pedido(d.id)), () => desenhar(true)),
    outroDia(d) { outroDia = d.id; desenhar(true); tela.querySelector('#diaPedido')?.focus(); },
    abaPedidos: (d) => { aba = d.c; desenhar(true); },
    async anotarPedido() {
      if (!(await c.garantirVenda())) return;
      vai(c.rasc().itens.length ? 'movimento' : 'inicio');
      avisar(c.rasc().itens.length ? 'Confira a sacola e toque em “Guardar para depois”.' : 'Toque nos produtos, abra a sacola e toque em “Guardar para depois”.');
    },
    guardarPedido() {
      if (c.rasc().perguntarTipo) return c.apontar('.escolha', 'Escolha se é entrada ou saída.');
      if (c.rasc().itens.some((i) => !i.kitId && !produto(i.produtoId))) return c.apontar('.item-falta', 'Falta dizer qual é o produto marcado.');
      vai('guardar');
    },
    comoRecebe: (d) => { guardar.entrega = d.c; desenhar(true); },
    criarPedido: (d) => tentar(async () => {
      const r = c.rasc(), cn = r.clienteNovo;
      if (cn?.opcoes?.length) return c.apontar('.escolheCliente', 'Escolha qual é o cliente.');
      let cli = cliente(r.clienteId);
      if (!cli && !cn) return c.apontar('.escolheCliente', 'Escolha para quem é o pedido.');
      const tel = P.formatarTelefone(guardar.telefone), g = { clientes: [] };
      if (cn) cli = { id: N.novoId(), nome: cn.nome, telefone: '', obs: '' };
      if (tel && !cli.telefone) cli = { ...cli, telefone: tel };
      if (cn || tel) g.clientes.push(cli);
      let p = P.criarPedido({ nome: cli.nome, telefone: cli.telefone, clienteId: cli.id, obs: guardar.obs, entrega: guardar.entrega,
        itens: r.itens.map((i) => ({ ...(i.kitId ? { kitId: i.kitId } : { produtoId: i.produtoId }), qtd: i.qtd, preco: i.valor ?? null })) }, ctx());
      if (d.c === 'reservar') p = P.aprovar(p, ctx());
      await gravar({ ...g, pedidos: [p] });
      limparGuardar();
      c.esvaziar();
      aba = p.estado === 'novo' ? 'novos' : 'reservados';
      history.replaceState({ de: 'guardar' }, '', '#/pedido/' + p.id);
      desenhar();
      avisar(p.estado === 'novo' ? 'Pedido anotado.' : `Reservado para ${primeiro(p)}.`);
    }),
    aprovarPedido: (d) => reservar(d.id),
    reservarEscolha: (d) => { if (!escolha.q.some(Boolean)) return avisar('Marque pelo menos um item, ou recuse o pedido.'); reservar(d.id, escolha.q); },
    escolherQtd(d) {
      const { da, q } = doEscolher(escolha.id), n = q[d.k] + Number(d.d);
      if (n > da[d.k]) return avisar('Não dá para guardar mais que isso.');
      q[d.k] = Math.max(0, n);
      desenhar(true);
    },
    async recusarPedido(d) {
      const v = await folha(h`<h2>Por que não deu?</h2><p>Fica anotado só para você. A cliente não vê.</p><div class="pilha">${MOTIVOS.map((m) => h`<button class="bt" data-v="${m}">${m}</button>`)}<button class="bt" data-v="-">Outro motivo</button></div>`);
      const dev = v && loja().devolver(pedido(d.id));
      if (dev && !(await perguntar('Recusar um pedido pago?', dev, 'Recusar mesmo assim', 'Voltar', 'perigo'))) return;
      if (v) salvar(() => P.recusar(pedido(d.id), v === '-' ? '' : v, ctx()), () => { aba = 'novos'; desenhar(); avisar('Pedido recusado.'); });
    },
    async cancelarPedido(d) {
      const p = pedido(d.id), dev = loja().devolver(p), livres = 'As peças ficam livres para vender de novo.';
      // a cliente pode ter pago na chave sem ela ter marcado ainda
      const talvez = !dev && loja().podeTerPix(p);
      const texto = talvez ? `Antes, veja no aplicativo do banco se a ${primeiro(p)} já pagou por Pix. Se pagou, volte e toque em “Recebi o Pix”: assim o aplicativo lembra você de devolver. ${livres}` : dev ? `${dev} ${livres}` : livres;
      if (await perguntar('Cancelar a reserva?', texto, talvez ? 'Não pagou, cancelar' : 'Sim, cancelar', talvez ? 'Voltar' : 'Não, manter', 'perigo'))
        salvar(() => P.cancelar(pedido(d.id)), () => { desenhar(); avisar('Reserva cancelada. As peças estão livres.'); });
    },
    async recebiPix(d) {
      const p = pedido(d.id);
      if (!(await perguntar(`Entrou ${reais(P.totalPedido(p))} da ${primeiro(p)} no seu banco?`, `Pedido ${p.loja.numero}. Abra o aplicativo do banco e procure este Pix no extrato. Foto do comprovante não é prova.`, 'Sim, entrou', 'Ainda não'))) return;
      salvar(() => P.receberPix(pedido(d.id)), () => { desenhar(true); avisar('Pix marcado como recebido.', 'Desfazer', () => A.desfazerPix(d)); });
    },
    desfazerPix: (d) => salvar(() => P.desfazerPix(pedido(d.id)), () => { desenhar(true); avisar('Pix desmarcado.'); }),
    async marqueiErrado(d) {
      const nome = primeiro(pedido(d.id));
      if (await perguntar(`O Pix da ${nome} não entrou?`, `O pedido volta a ficar sem pagamento e a ${nome} vê o código para pagar. Isto não devolve dinheiro.`, 'Não entrou, desmarcar', 'Voltar')) A.desfazerPix(d);
    },
    async devolviPix(d) {
      const p = pedido(d.id);
      if (!(await perguntar(`Devolveu ${reais(P.pixComEla(p))} para ${primeiro(p)}?`, 'Devolva pelo Pix, no aplicativo do seu banco, e só depois confirme.', 'Sim, devolvi', 'Ainda não'))) return;
      salvar(() => P.devolverPix(pedido(d.id)), () => { desenhar(true); avisar('Anotado: dinheiro devolvido.', 'Desfazer', () => salvar(() => P.devolverPix(pedido(d.id), true), () => desenhar(true))); });
    },
    renovarPedido: (d) => salvar(() => P.renovar(pedido(d.id)), () => { desenhar(true); avisar(`Guardado até ${diaMes(pedido(d.id).reservaAte)}.`); }),
    async entregarPedido(d) {
      const p = pedido(d.id);
      const pg = loja().falta(p), jaPago = !pg ? '' : pg.falta ? ` Já foram pagos ${reais(pg.pago.valor)}: falta receber ${reais(pg.falta)}.` : pg.pago.direto && !pg.pago.mp ? ' O Pix já está marcado como recebido.' : ' Já foi pago pela loja.';
      const receber = P.totalPedido(p) > 0 && (pg ? pg.falta > 0 : loja().pagamento(p)?.estado !== 'contestado');
      if (!(await perguntar(`Entregou para ${primeiro(p)}?`, `Vai virar uma venda de ${reais(P.totalPedido(p))} e as peças saem do estoque.${jaPago}${receber ? ' Se for Pix, veja se o dinheiro entrou. Foto do comprovante não é prova.' : ''}`, 'Sim, entreguei', 'Ainda não'))) return;
      tentar(async () => {
        // antes das perguntas: se faltar peca, avisa ja
        let r = P.entregar(p, cliente(p.clienteId) || { id: null, nome: p.nome }, produto), clientes = [];
        if (receber) {
          r = await c.contas().naEntrega(p, r, pg ? pg.falta : P.totalPedido(p));
          if (!r) return;
          clientes = r.clientes;
        }
        await gravar({ pedidos: [r.pedido], operacoes: [r.operacao], produtos: r.produtos, clientes });
        if (r.fiado) c.contas().salvouFiado();
        aba = 'entregues';
        c.festejar(r.operacao.id);
      });
    },
    desfazerEntrega: (d) => A.desfazerVenda({ id: pedido(d.id).operacaoId }),
  });
  return {
    novos: () => pedidos().filter((p) => p.estado === 'novo').length,
    comProblema: () => { const f = faltaNoEstoque(); return pedidos().filter((p) => comFalta(p, f)).length; },
    vencidas: () => P.vencidas(pedidos()).length,
    abrirReservados: () => { aba = 'reservados'; },
    abrirNovos: () => { aba = 'novos'; },
    doCliente: (id) => { const l = pedidos().filter((p) => p.clienteId === id && ['novo', 'aprovado'].includes(p.estado)).sort(ordem); return l.length ? h`<h2>Pedidos em aberto</h2>${l.map((p) => cartao(p, faltaNoEstoque()))}` : ''; },
  };
}
