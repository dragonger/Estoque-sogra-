// Venda para pagar depois: as perguntas, a conta na ficha, "A receber" e os lembretes. Regras em contas.js.
import * as C from './contas.js';
import * as N from './nucleo.js';
import * as P from './pedidos.js';
import { linkZap, primeiroNome } from './clientes.js';
import { gravar, aoGravar } from './banco.js';

const NA_FICHA = 8;
const ATRASO_LEMBRETES = 400;

/** d: apoio de tela que vem de app.js. Acrescenta a tela "A receber" em T e as acoes em A. */
export function ligarContas(d) {
  const { T, A, I, h, cru, $, dados, clientes, cliente, reais, inicial, linha, topo, at, DIN, folha, avisar, tentar, desenhar, vai, sair, rota, pedirCliente, nativo, atualizar } = d;

  const nomeDe = (c) => primeiroNome(c.nome);
  const conta = (c) => C.contaDe(c, dados.operacoes);
  const devendo = () => C.devedoras(clientes(), dados.operacoes);
  const paraCobrar = () => devendo().filter((x) => x.situacao === 'hoje' || x.situacao === 'atrasada');
  const total = (l) => l.reduce((s, x) => s + x.saldo, 0);
  const diaMes = (dia) => C.dataDoDia(dia).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  // "Segunda, 11/01"
  const porExtenso = (dia) => {
    const s = C.dataDoDia(dia).toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0];
    return `${s.charAt(0).toUpperCase()}${s.slice(1)}, ${diaMes(dia)}`;
  };
  const naFicha = (x) => ({ hoje: 'Combinado para hoje', atrasada: x.combinado && `Atrasada desde ${diaMes(x.combinado)}`, futura: x.combinado && `Combinado para ${diaMes(x.combinado)}`, semDia: 'Sem dia combinado' })[x.situacao];
  const naLista = (x) => ({ hoje: 'Paga hoje', atrasada: x.combinado && `Atrasada desde ${diaMes(x.combinado)}`, futura: x.combinado && `Paga em ${diaMes(x.combinado)}`, semDia: 'Sem dia combinado' })[x.situacao];

  // ---------- escolher o dia (venda, pagamento e "mudar o dia") ----------
  const chipDia = (valor, nome, on) => h`<button type="button" class="tipo ${on ? 'on' : ''}" aria-pressed="${String(on)}" data-dia="${valor}">${I.certo}<span>${nome}</span></button>`;
  // ja: o dia que ela ja tinha combinado, se ainda vale; vem marcado
  function campoDia(ja, rotulo) {
    return h`<div class="dias">${rotulo ? h`<p class="rot">${rotulo}</p>` : ''}<div class="chips" role="group" aria-label="Dia de pagar">
      ${ja ? chipDia(ja, `Dia ${diaMes(ja)}, já combinado`, true) : ''}${[7, 15, 30].map((n) => chipDia(C.daquiA(n), `Em ${n} dias`, false))}${chipDia('outro', 'Escolher dia', false)}</div>
      <div class="campo-f" hidden><label>Escolha o dia<input class="caixa" ${cru(at({ type: 'date', min: C.diaISO() }))}></label></div>
      <p class="extenso" aria-live="polite">${ja ? porExtenso(ja) : ''}</p></div>`;
  }
  function ligarDia(el, ja) {
    const bloco = $('.dias', el), data = $('input[type=date]', bloco), extenso = $('.extenso', bloco);
    let marcado = ja || null;
    const valor = () => (marcado === 'outro' ? data.value || null : marcado);
    const mostrar = () => { const v = valor(); extenso.textContent = v && (marcado !== 'outro' || data.validity.valid) ? porExtenso(v) : ''; };
    bloco.addEventListener('click', (e) => {
      const b = e.target.closest('[data-dia]');
      if (!b) return;
      marcado = b.dataset.dia;
      bloco.querySelectorAll('[data-dia]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      data.closest('.campo-f').hidden = marcado !== 'outro';
      mostrar();
      erro(el, '');
      if (marcado === 'outro') data.focus();
    });
    data.oninput = () => { mostrar(); erro(el, ''); };
    return valor;
  }
  const jaCombinado = (c, depoisDeHoje) => {
    const x = conta(c), hoje = C.diaISO();
    return x.combinado && (depoisDeHoje ? x.combinado > hoje : x.combinado >= hoje) ? x.combinado : null;
  };

  // o erro aparece junto do campo que causou, sem fechar a folha
  const lugarErro = (onde) => h`<p class="erro-tipo" role="alert" data-erro="${onde}"></p>`;
  function erro(el, texto) {
    const onde = /\bdia\b/i.test(texto) ? 'dia' : 'valor';
    el.querySelectorAll('[data-erro]').forEach((p) => { p.textContent = p.dataset.erro === onde ? texto : ''; });
    if (texto) $(`[data-erro="${onde}"]`, el)?.scrollIntoView({ block: 'nearest' });
  }
  const campoValor = (rotulo, dica) => h`<div class="campo-f"><label>${rotulo}${dica ? h` <small>${dica}</small>` : ''}<input class="caixa valor" autocomplete="off" ${cru(at(DIN))}></label></div>`;
  const aoEnviar = (el, fim, f) => {
    $('form', el).onsubmit = (e) => {
      e.preventDefault();
      try { fim(f()); } catch (x) { erro(el, x.message); }
    };
  };

  // ---------- "Pago a vista?" ----------
  function folhaDia(operacao, c, valor) {
    const ja = jaCombinado(c, false), { saldo } = conta(c), antes = Math.max(0, saldo), credito = Math.max(0, -saldo);
    const fica = () => Math.max(0, valor - jaDeu - credito);
    let jaDeu = 0;
    return folha(h`<h2>Quando a ${nomeDe(c)} vai pagar?</h2><form novalidate>
      ${credito ? h`<p class="forte">Ela tem ${reais(credito)} de crédito.</p>` : ''}
      <div class="proximo" ${cru(fica() ? '' : 'hidden')}>${campoDia(ja)}${lugarErro('dia')}</div>
      ${campoValor('Já deu uma parte?', '(se deu)')}
      <p class="fica">Fica devendo <b>${reais(fica())}</b></p>
      ${antes ? h`<p class="total-devido">Com o que já devia: <b>${reais(antes + valor)}</b></p>` : ''}
      ${lugarErro('valor')}
      <button class="bt pri cheio depois">Concluir venda</button></form>`, (el, fim) => {
      const dia = ligarDia(el, ja), campo = $('.valor', el);
      campo.oninput = () => {
        jaDeu = N.lerDinheiro(campo.value) || 0;
        $('.fica b', el).textContent = reais(fica());
        $('.proximo', el).hidden = !fica();
        const t = $('.total-devido b', el);
        if (t) t.textContent = reais(antes + fica());
        erro(el, '');
      };
      aoEnviar(el, fim, () => C.venderNaConta(operacao, c, { total: valor, jaDeu, combinado: dia(), saldo }));
    });
  }
  // devolve null se ela fechou, { pago: true }, ou { operacao, cliente } que ficaram para depois
  async function comoPagou(operacao, valor, c, quem, voltarPara = 'Voltar para a venda') {
    const v = await folha(h`<h2>Pago à vista?</h2><p class="valorao">${reais(valor)}</p>${c ? h`<p>Venda para ${c.nome}</p>` : ''}
      <div class="pilha"><button type="button" class="bt pri" data-v="sim">Sim, já pagou</button><button type="button" class="bt" data-v="nao">Não, vai pagar depois</button><button type="button" class="bt txt" data-v="">${voltarPara}</button></div>`);
    if (!v) return null;
    if (v === 'sim') return { pago: true };
    const quemPaga = await quem();
    return quemPaga ? folhaDia(operacao, quemPaga, valor) : null;
  }
  async function escolhida() {
    const v = await pedirCliente('Quem vai pagar depois?');
    if (!v) return null;
    return v.id ? cliente(v.id) : { id: N.novoId(), nome: v.nome, telefone: '', obs: '' };
  }

  // ---------- devolucao de quem deve ----------
  async function folhaDevolucao(operacao, c, saldo, valor) {
    const tira = Math.min(saldo, valor);
    const v = await folha(h`<h2>Descontar da conta da ${nomeDe(c)}?</h2><p>Ela deve ${reais(saldo)}.</p>
      <div class="pilha"><button type="button" class="bt pri" data-v="sim">Descontar ${reais(tira)}</button><button type="button" class="bt" data-v="nao">Não descontar</button></div>`);
    if (!v) return null;
    return v === 'nao' ? {} : { ...C.descontarDevolucao(operacao, c, saldo, valor), valor: tira };
  }

  /** Depois das conferencias e antes de gravar. Muda o que vai ser gravado em g.
   * Devolve null se ela desistiu, ou { cliente, recado, fiado }. */
  async function antesDeGravar(g, c) {
    const op = g.operacoes.at(-1), valor = N.totalOperacao(op);
    if (!(valor > 0)) return { cliente: c };
    if (op.motivo === 'venda') {
      const r = await comoPagou(op, valor, c, async () => c || escolhida());
      if (!r) return null;
      if (r.pago) return { cliente: c };
      g.operacoes[g.operacoes.length - 1] = r.operacao;
      g.clientes = [r.cliente];
      return { cliente: r.cliente, fiado: true };
    }
    const saldo = c && op.motivo === 'devolucao_cliente' ? conta(c).saldo : 0;
    if (!(saldo > 0)) return { cliente: c };
    const r = await folhaDevolucao(op, c, saldo, valor);
    if (!r) return null;
    if (!r.operacao) return { cliente: c };
    g.operacoes[g.operacoes.length - 1] = r.operacao;
    g.clientes = [r.cliente];
    return { cliente: r.cliente, recado: ` ${reais(r.valor)} ${r.valor === 100 ? 'saiu' : 'saíram'} da conta da ${nomeDe(r.cliente)}.` };
  }

  /** Entrega de pedido com valor a receber. entrega: o que P.entregar devolveu. null se ela desistiu. */
  async function naEntrega(pedido, entrega, valor) {
    const ligada = cliente(pedido.clienteId);
    const nova = (nome) => ({ id: N.novoId(), nome, telefone: pedido.telefone || '', obs: '' });
    // nome ou telefone igual ao de alguem: ela escolhe, para a conta nao se dividir em duas fichas
    const quem = async () => {
      const achada = ligada || P.acharCliente(pedido.telefone, clientes());
      if (achada) return achada;
      const fone = P.chaveTelefone(pedido.telefone), nome = N.semAcento(pedido.nome);
      if (!clientes().some((c) => (fone && P.chaveTelefone(c.telefone) === fone) || N.semAcento(c.nome) === nome)) return nova(pedido.nome);
      const v = await pedirCliente('Quem vai pagar depois?');
      return v && (v.id ? cliente(v.id) : nova(v.nome));
    };
    const r = await comoPagou(entrega.operacao, valor, ligada || { nome: pedido.nome }, quem, 'Voltar');
    if (!r) return null;
    if (r.pago) return { ...entrega, clientes: [] };
    return { ...entrega, operacao: r.operacao, pedido: { ...entrega.pedido, clienteId: r.cliente.id }, clientes: [r.cliente], fiado: true };
  }

  // a permissao so e pedida depois da primeira venda para pagar depois neste celular (o backup nao leva a marca)
  async function salvouFiado() {
    if (localStorage.pediuAvisos || !devendo().length) return;
    localStorage.pediuAvisos = '1';
    await nativo.pedirAvisos?.();
    programar();
  }

  // ---------- venda feita, ver a movimentacao, desfazer, apagar ----------
  const saldoDe = (o) => { const c = cliente(o.clienteId); return c ? conta(c).saldo : o.naConta; };
  const resto = (o) => C.restoDaCompra(o.naConta, saldoDe(o));
  function frasefeito(o) {
    if (!(o.naConta > 0)) return '';
    const c = cliente(o.clienteId), saldo = saldoDe(o);
    if (saldo < o.naConta) return h`<p class="forte">${resto(o) ? `Com o crédito que tinha, ${nomeDe(c)} ficou devendo ${reais(resto(o))}${o.combinado ? `, para ${diaMes(o.combinado)}` : ''}.` : `O valor saiu do crédito da ${nomeDe(c)}.`}</p>`;
    return h`<p class="forte">${reais(o.naConta)} ficaram na conta da ${primeiroNome(o.clienteNome)}${o.combinado ? `, para ${diaMes(o.combinado)}` : ''}.</p>`;
  }
  const noDetalhe = (o) => (o.naConta > 0 ? h`<p class="forte depois">Ficou para pagar depois: ${reais(o.naConta)}</p>` : o.naConta < 0 ? h`<p class="forte depois">Descontado da conta: ${reais(-o.naConta)}</p>` : '');
  function textoDesfazer(o) {
    const c = o && cliente(o.clienteId);
    if (!c || !o.naConta) return '';
    if (o.naConta < 0) return ` Volta para a conta da ${nomeDe(c)}: ${reais(-o.naConta)}.`;
    const fica = conta(c).saldo - o.naConta;
    return ` Sai da conta da ${nomeDe(c)}: ${reais(o.naConta)}.${fica < 0 ? ` Ela fica com ${reais(-fica)} de crédito.` : ''}`;
  }
  const aoDesfazer = (o) => [C.aoDesfazer(o, cliente(o.clienteId), dados.operacoes)].filter(Boolean);
  function naoApaga(id) {
    const c = cliente(id), saldo = c ? conta(c).saldo : 0;
    if (saldo < 0) return `A ${nomeDe(c)} tem ${reais(-saldo)} de crédito. Devolva o dinheiro e anote na ficha antes de apagar.`;
    return saldo > 0 ? `A ${nomeDe(c)} ainda deve ${reais(saldo)}. Registre o pagamento antes de apagar.` : '';
  }

  // ---------- ficha ----------
  let toda = null; // cliente com a conta inteira aberta
  const deve = (id) => { const c = cliente(id); return !!c && conta(c).saldo > 0; };
  function ficha(c) {
    const x = conta(c), sit = C.situacao(x), nome = nomeDe(c);
    if (!x.lances.length) return '';
    const l = toda === c.id ? x.lances : x.lances.slice(0, NA_FICHA);
    const lance = (v) => {
      const pag = v.tipo === 'pagamento' || v.tipo === 'devolvido';
      return h`<button type="button" class="lance" ${cru(pag ? at({ 'data-a': 'verPagamento', 'data-id': v.id, 'data-c': c.id }) : at({ 'data-a': 'verOp', 'data-id': v.id }))}><span>${{ compra: 'Compra', devolucao: 'Devolução', pagamento: 'Pagamento', devolvido: 'Dinheiro devolvido' }[v.tipo]}<small>${v.data ? d.diaCurto(v.data) : ''}</small></span><b class="${v.valor < 0 ? 'entrou' : ''}">${v.valor < 0 ? '− ' : ''}${reais(Math.abs(v.valor))}</b></button>`;
    };
    return h`${x.saldo > 0 ? h`<div class="pendente"><h2>Pagamento pendente</h2><p class="valorao">${reais(x.saldo)}</p><p class="forte">${naFicha({ ...x, situacao: sit })}</p>
        <button type="button" class="bt pri cheio" data-a="addPagamento" data-id="${c.id}">Adicionar pagamento</button>
        <div class="bts"><a class="bt" target="_blank" rel="noopener" href="${linkZap(c.telefone, C.textoCobrar(c.nome, x))}">${I.zap}Cobrar no WhatsApp</a><button type="button" class="bt" data-a="mudarDia" data-id="${c.id}">Mudar o dia</button></div></div>`
      : x.saldo < 0 ? h`<p class="nota">${nome} tem ${reais(-x.saldo)} de crédito.</p><button type="button" class="bt cheio depois" data-a="devolverCredito" data-id="${c.id}">Devolvi o dinheiro</button>` : ''}
      <h2 class="titulo-conta">Conta da ${nome}</h2><div class="lances">${l.map(lance)}</div>
      ${x.lances.length > NA_FICHA && toda !== c.id ? h`<button type="button" class="bt txt cheio" data-a="contaToda" data-id="${c.id}">Ver a conta toda</button>` : ''}
      <div class="conta"><div class="fim"><span>${x.saldo < 0 ? 'Crédito' : 'Falta'}</span><b>${reais(Math.abs(x.saldo))}</b></div></div>`;
  }

  // ---------- listas e faixas ----------
  const linhaDevedora = (x) => linha(`data-ir="${d.esc('cliente/' + x.cliente.id)}"`, inicial(x.cliente), x.cliente.nome, h`<span class="deve ${x.situacao}">${naLista(x)}</span>`, h`<span class="fim">${reais(x.saldo)}</span>`);
  /** Map id -> linha "Paga em 11/01 · R$ 300,00" para a lista de clientes. */
  const naListaDeClientes = () => new Map(devendo().map((x) => [x.cliente.id, h`<small class="deve ${x.situacao}">${naLista(x)} · ${reais(x.saldo)}</small>`]));
  const aviso = (ir, texto) => h`<button type="button" class="aviso" data-ir="${ir}">${I.sino}<span>${texto}</span><b>Ver</b></button>`;
  const faixaClientes = () => { const l = devendo(); return l.length ? aviso('receber', `A receber: ${reais(total(l))}`) : ''; };
  function faixaVender() {
    const l = paraCobrar();
    if (!l.length) return '';
    if (l.length > 1) return aviso('receber', `${l.length} clientes para cobrar`);
    const [x] = l, nome = nomeDe(x.cliente);
    return aviso('cliente/' + x.cliente.id, x.situacao === 'hoje' ? `Hoje a ${nome} combinou de pagar` : `O pagamento da ${nome} está atrasado`);
  }
  const emAvisos = () => { const l = paraCobrar(); return l.length ? h`<h2>Para receber</h2>${l.map(linhaDevedora)}` : ''; };
  function noResultado() {
    const l = devendo();
    return l.length ? aviso('receber', `Ainda falta receber ${reais(total(l))} de ${l.length} ${l.length === 1 ? 'cliente' : 'clientes'}.`) : '';
  }

  T.receber = () => {
    const l = devendo();
    return h`<div class="pg">${topo('A receber')}
      <p class="nota amarela" id="semAvisos" hidden>Os avisos do dia de pagar estão desligados neste celular. <button type="button" class="bt cheio depois" data-a="ligarAvisos">Ligar avisos</button></p>
      ${l.length ? h`<p class="valorao">${reais(total(l))}</p>${l.map(linhaDevedora)}` : h`<p class="vazio">Ninguém devendo agora.</p>`}</div>`;
  };
  T.receber.depois = async () => {
    const livre = await nativo.avisosLiberados?.();
    const p = $('#semAvisos');
    if (p && livre === false) p.hidden = false;
  };

  // ---------- acoes ----------
  const gravarCliente = (c, depois) => tentar(async () => { await gravar({ clientes: [c] }); desenhar(true); depois(); });

  A.ligarAvisos = async () => {
    localStorage.pediuAvisos = '1';
    if (await nativo.pedirAvisos?.()) { programar(); atualizar(['receber', 'loja']); avisar('Avisos ligados.'); } else avisar('Para ligar: Configurações › Aplicativos › Meu Estoque › Notificações.');
  };
  A.devolverCredito = async ({ id }) => {
    const c = cliente(id), saldo = c ? conta(c).saldo : 0;
    if (!(saldo < 0)) return;
    const v = await folha(h`<h2>Devolveu ${reais(-saldo)} para a ${nomeDe(c)}?</h2><p>O crédito sai da conta.</p>
      <div class="pilha"><button type="button" class="bt pri" data-v="sim">Sim, devolvi</button><button type="button" class="bt" data-v="">Voltar</button></div>`);
    if (!v) return;
    const r = C.devolverCredito(c, saldo);
    gravarCliente(r.cliente, () => avisar('Crédito devolvido.', 'Desfazer', () => desfazerPagamento(id, r.pagamento.id)));
  };
  A.contaToda = ({ id }) => { toda = id; desenhar(true); };
  A.addPagamento = async ({ id }) => {
    const c = cliente(id);
    if (!c) return;
    const { saldo } = conta(c), nome = nomeDe(c), ja = jaCombinado(c, true);
    let valor = null;
    const r = await folha(h`<h2>Quanto a ${nome} pagou?</h2><p>Ela deve ${reais(saldo)}.</p><form novalidate>
      <input class="caixa valor depois" autocomplete="off" aria-label="Quanto ela pagou" ${cru(at(DIN))}>
      <button type="button" class="bt cheio depois tudo">Pagou tudo: ${reais(saldo)}</button>
      <p class="fica" aria-live="polite"></p>${lugarErro('valor')}
      <div class="proximo">${campoDia(ja, 'Próximo dia de pagar')}${lugarErro('dia')}</div>
      <button class="bt pri cheio depois">Salvar pagamento</button></form>`, (el, fim) => {
      const dia = ligarDia(el, ja), campo = $('.valor', el);
      const mudou = () => {
        valor = N.lerDinheiro(campo.value);
        $('.fica', el).textContent = valor > 0 && valor < saldo ? `Ainda vai faltar ${reais(saldo - valor)}` : '';
        $('.proximo', el).hidden = valor >= saldo;
        erro(el, '');
      };
      campo.oninput = mudou;
      $('.tudo', el).onclick = () => { campo.value = N.dinheiroCampo(saldo); mudou(); };
      aoEnviar(el, fim, () => C.receber(c, saldo, valor, dia()));
    });
    if (!r) return;
    const falta = saldo - r.pagamento.valor;
    gravarCliente(r.cliente, () => avisar(falta ? `${nome} pagou ${reais(r.pagamento.valor)}. Falta ${reais(falta)}.` : `${nome} pagou tudo.`, 'Desfazer', () => desfazerPagamento(id, r.pagamento.id)));
  };
  function desfazerPagamento(id, pagamento) {
    tentar(async () => {
      await gravar({ clientes: [C.desfazerPagamento(cliente(id), pagamento, dados.operacoes)] });
      desenhar(true);
      avisar('Desfeito.');
    });
  }
  A.verPagamento = async ({ id, c }) => {
    const v = cliente(c) && conta(cliente(c)).lances.find((x) => (x.tipo === 'pagamento' || x.tipo === 'devolvido') && x.id === id);
    if (!v) return;
    const volta = v.tipo === 'devolvido';
    const r = await folha(h`<h2>${volta ? 'Dinheiro devolvido' : 'Pagamento'}</h2><p class="valorao">${reais(Math.abs(v.valor))}</p><p>${nomeDe(cliente(c))} ${volta ? 'recebeu de volta' : 'pagou'}${v.data ? ' em ' + d.diaCurto(v.data) : ''}.</p>
      <div class="pilha"><button type="button" class="bt perigo" data-v="d">${volta ? 'Desfazer a devolução' : 'Desfazer este pagamento'}</button><button type="button" class="bt" data-v="">Fechar</button></div>`);
    if (r === 'd') desfazerPagamento(c, id);
  };
  A.mudarDia = async ({ id }) => {
    const c = cliente(id);
    if (!c) return;
    const ja = jaCombinado(c, false);
    const r = await folha(h`<h2>Quando a ${nomeDe(c)} vai pagar?</h2><form novalidate>${campoDia(ja)}${lugarErro('dia')}<button class="bt pri cheio depois">Salvar o dia</button></form>`, (el, fim) => {
      const dia = ligarDia(el, ja);
      aoEnviar(el, fim, () => C.mudarDia(c, dia()));
    });
    if (r) gravarCliente(r, () => avisar(`Dia combinado: ${porExtenso(r.conta.combinado)}.`));
  };

  // ---------- lembretes e virada do dia ----------
  let espera;
  function programar() {
    clearTimeout(espera);
    espera = setTimeout(() => nativo.programarLembretes?.(C.lembretes(clientes(), dados.operacoes)), ATRASO_LEMBRETES);
  }
  // restaurar um backup avisa com {}
  aoGravar((g) => { if (!Object.keys(g).length || g.clientes?.length || g.operacoes?.length || g.apagarClientes?.length) programar(); });

  let dia = C.diaISO();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    // voltando das configuracoes, a mensagem de bloqueio some
    if (rota() === 'receber' || rota() === 'loja') atualizar([rota()]);
    if (C.diaISO() === dia) return;
    dia = C.diaISO();
    programar();
    atualizar(['inicio', 'clientes', 'cliente', 'receber', 'avisos', 'vendas']);
  });

  /** Depois que os dados abriram. */
  function iniciar() {
    programar();
    nativo.aoTocarAviso?.((r) => {
      if (!/^(receber|pedidos|cliente\/[^/?#]+)$/.test(r)) return;
      d.fecharFolha();
      // o aviso de pedido novo abre na aba Novos, mesmo que ela ja esteja em Pedidos
      if (r === 'pedidos') { d.abrirNovos(); if (rota() === r) return desenhar(true); }
      sair(() => vai(r));
    });
  }

  return {
    antesDeGravar, naEntrega, salvouFiado, frasefeito, resto, noDetalhe, textoDesfazer, aoDesfazer, naoApaga, deve, ficha,
    naListaDeClientes, faixaClientes, faixaVender, emAvisos, temParaCobrar: () => paraCobrar().length, noResultado, iniciar,
  };
}
