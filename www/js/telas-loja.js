// Telas da loja online: a faixa em Pedidos, Minha loja e os avisos de pagamento. Regras em loja.js, rede em sincronia.js.
import { dados, gravar } from './banco.js';
import * as L from './loja.js';
import { telefoneInteiro } from './pedidos.js';
import * as S from './sincronia.js';

/** c: apoio de tela que vem de app.js. Acrescenta telas em T e acoes em A. */
export function ligarLoja(c) {
  const { T, A, I, h, cru, tela, reais, miniP, miniK, avisar, perguntar, desenhar, vai, campoF, at, apontar } = c;
  const loja = () => dados.config.loja;
  const mudarLoja = (p) => gravar({ config: { loja: { ...loja(), ...p } } });
  const conjunto = () => ({ produtos: [...dados.produtos.values()].sort(c.porNome), kits: [...dados.kits.values()].sort(c.porNome), pedidos: [...dados.pedidos.values()] });
  const volta = h`<div class="topo"><button type="button" class="volta" data-a="voltar">${I.volta}Voltar</button></div>`;

  // conversa com a internet pode demorar: nao usa tentar(), que seguraria os outros botoes do aplicativo
  let falando = false;
  async function comRede(f) {
    if (falando) return avisar('Espere um instante.');
    falando = true;
    try { await f(); } catch (e) { console.error('loja:', e.message); avisar('Algo deu errado. Nada foi salvo.'); } finally { falando = false; }
  }
  const aqui = () => location.hash === '#/loja';

  // ---------- pagamentos ----------
  const pagamento = (p) => (p.loja ? L.pagamentoDo(dados.config.lojaSync?.pagos?.[p.loja.id], p) : null);
  const com = (g) => `com ${g.forma}`;
  const nomePago = (g) => ({ pago: `Pago ${com(g)}`, devolvido: 'Pagamento devolvido', contestado: 'Pagamento contestado' }[g.estado]);
  const selo = (p) => {
    const g = pagamento(p);
    if (!g) return '';
    const emParte = g.diferenca < 0;
    return h`<span class="selo ${g.aDevolver || g.estado !== 'pago' ? 'ruim' : emParte ? '' : 'bom'}">${g.aDevolver ? 'Pago: devolva o dinheiro' : emParte ? 'Pago só em parte' : nomePago(g)}</span>`;
  };
  function avisoPago(p) {
    const g = pagamento(p);
    if (!g) return '';
    const caixa = (cls, icone, forte, texto) => h`<div class="bilhete ${cls}">${icone}<div><b>${forte}</b> ${texto}</div></div>`;
    if (g.aDevolver) return caixa('ruim destaque', I.alerta, `${nomePago(g)}: ${reais(g.valor)}.`, `Este pedido foi ${p.estado === 'recusado' ? 'recusado' : 'cancelado'}. Devolva o dinheiro no Mercado Pago. O aplicativo não devolve sozinho.`);
    if (g.estado === 'devolvido') return caixa('amarelo', I.alerta, `Pagamento devolvido: ${reais(g.valor)}.`, 'O dinheiro voltou para a cliente.');
    if (g.estado === 'contestado') return caixa('ruim', I.alerta, `Pagamento contestado: ${reais(g.valor)}.`, 'A cliente reclamou da compra. Veja no Mercado Pago antes de entregar.');
    const emParte = g.diferenca < 0;
    const notas = [
      g.dobro && 'Foi pago mais de uma vez.',
      g.devolvidoEmParte > 0 && `Já foram devolvidos ${reais(g.devolvidoEmParte)}.`,
      g.diferenca > 0 && `Pagou ${reais(g.diferenca)} a mais, devolva no Mercado Pago.`,
      g.dobro && g.diferenca <= 0 && 'Confira no Mercado Pago.',
      emParte && p.estado === 'aprovado' && `Falta receber ${reais(-g.diferenca)}.`,
    ].filter(Boolean);
    const titulo = emParte ? `Pagou só ${reais(g.valor)} de ${reais(g.valor - g.diferenca)} ${com(g)}.` : `${nomePago(g)}: ${reais(g.valor)}.`;
    return caixa(notas.length || emParte ? 'amarelo' : 'verde', emParte ? I.alerta : I.certo, titulo, notas.join(' '));
  }
  // o que falta receber na entrega: null = ninguem pagou pela loja
  const falta = (p) => { const g = pagamento(p); return g?.estado === 'pago' ? { pago: g, falta: Math.max(0, -g.diferenca) } : null; };
  // frase para as perguntas de cancelar e recusar; '' se nao ha dinheiro para devolver
  const devolver = (p) => {
    const g = pagamento(p);
    return g?.estado === 'pago' ? `Este pedido já foi pago (${reais(g.valor)}). Devolva o dinheiro no Mercado Pago: o aplicativo não devolve sozinho.` : '';
  };

  // ---------- em Pedidos ----------
  function faixa() {
    const l = loja();
    if (!l) return h`<p><button type="button" class="bt txt liga" data-ir="loja">${I.loja}Loja online: ligar</button></p>`;
    if (S.estadoSync().recusada) return h`<button type="button" class="lojinha erro" data-ir="loja">${I.alerta}<span>A loja precisa ser ligada de novo</span>${I.seta}</button>`;
    return h`<button type="button" class="lojinha ${l.aberta ? '' : 'off'}" data-ir="loja">${I.loja}<span>Loja ${l.aberta ? 'aberta' : 'fechada'}</span><span class="ir">${l.aberta ? 'Mandar link' : 'Abrir'}${I.seta}</span></button>`;
  }
  // dinheiro de pedido cancelado nao pode passar despercebido
  const aDevolver = () => [...dados.pedidos.values()].filter((p) => pagamento(p)?.aDevolver).map((p) => h`<button type="button" class="bilhete ruim destaque" data-ir="pedido/${p.id}">${I.alerta}<span><b>Dinheiro para devolver.</b> ${p.nome} pagou um pedido que não vai acontecer.</span>${I.seta}</button>`);

  // ---------- Minha loja ----------
  function situacao() {
    if (S.estadoSync().recusada) return 'A loja não aceitou o código deste celular.';
    const { como, quando } = S.situacao;
    if (como === 'semRede') return 'Sem internet. As mudanças vão quando a internet voltar.';
    if (como === 'erro') return 'A loja não respondeu. O aplicativo tenta de novo sozinho.';
    if (quando) return `Loja atualizada ${c.diaNome(quando) === 'Hoje' ? 'hoje' : 'em ' + quando.toLocaleDateString('pt-BR')} às ${c.hora(quando)}.`;
    return como === 'enviando' ? 'Atualizando a loja...' : 'Ainda não atualizou.';
  }
  const chave = (id, marcada, rotulo, meio, atr = '') => h`<label class="chave">${meio}<input type="checkbox" role="switch" id="${id}" ${cru(marcada ? 'checked' : '')} aria-label="${rotulo}" ${cru(atr)}></label>`;
  function prateleira(l) {
    const itens = L.prateleira(conjunto()), ocultos = new Set(l.ocultos);
    if (!itens.length) return h`<p class="vazio">Cadastre um produto com preço para ele aparecer na loja.</p>`;
    const vis = itens.filter((i) => !i.motivo && !ocultos.has(i.x.id)).length;
    return h`<p><small>${vis} de ${itens.length} ${l.aberta ? 'aparecem agora' : 'vão aparecer quando a loja abrir'}. O que acaba some sozinho.</small></p>
      ${itens.map(({ t, x, preco, motivo }) => chave('ver-' + x.id, !ocultos.has(x.id), 'Mostrar na loja: ' + x.nome,
    h`${t === 'k' ? miniK(x) : miniP(x)}<span class="info"><b class="t">${x.nome}</b><small>${preco == null ? '' : reais(preco)}${preco != null && motivo ? ' · ' : ''}${motivo ? h`<span class="zero forte">Não aparece: ${L.MOTIVOS_FORA[motivo]}</span>` : ocultos.has(x.id) ? ' · escondido' : ''}</small></span>`, `data-ver="${x.id}"`))}`;
  }
  T.loja = () => {
    const l = loja();
    if (!l) {
      return h`<div class="pg">${volta}<h1>Minha loja</h1><p>Com a loja online, as clientes veem o que você tem e mandam o pedido pelo celular. Nada fica reservado sem você aprovar.</p>
        <form id="fl" autocomplete="off" novalidate><div class="campo-f"><label>Código de ligação<textarea class="caixa obs" name="codigo" rows="4" maxlength="400" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea></label><small>Copie o código de quem montou a sua loja e cole aqui. Ele começa com https.</small></div></form></div>`;
    }
    const link = L.linkDaLoja(l), msg = `Oi! Esta é a minha loja. Escolha o que quiser e me mande o pedido por aqui: ${link}`;
    return h`<div class="pg">${volta}<h1>Minha loja</h1>
      ${S.estadoSync().recusada ? h`<div class="bilhete ruim">${I.alerta}<div><b>A loja não aceita mais o código deste celular.</b> Desligue a loja aqui embaixo e ligue de novo com o código.</div></div>` : ''}
      <label class="chave grande ${l.aberta ? '' : 'off'}"><span class="info"><b class="t">${l.aberta ? 'Aberta' : 'Fechada'}</b>${l.aberta ? 'As clientes podem pedir' : 'Ninguém consegue pedir'}</span><input type="checkbox" role="switch" id="abrirLoja" ${cru(l.aberta ? 'checked' : '')} aria-label="Loja aberta"></label>
      <p><small id="situacaoLoja" role="status">${situacao()}</small></p>
      <h2>Link para mandar</h2><p class="link">${link}</p>
      <div class="bts"><button type="button" class="bt" data-a="copiarLink">${I.copiar}Copiar</button><a class="bt" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">${I.zap}Mandar no WhatsApp</a></div>
      <a class="bt cheio depois" target="_blank" rel="noopener" href="${link}">Ver como a cliente vê</a>
      <h2>Na loja aparece</h2>
      ${campoF('Nome da loja', at({ id: 'nomeLoja', maxlength: 60, value: l.nome }))}
      ${campoF('Seu nome', at({ id: 'nomeVende', maxlength: 40, value: l.vendedora }))}
      ${campoF('WhatsApp com DDD', at({ id: 'zapLoja', type: 'tel', inputmode: 'tel', maxlength: 20, value: l.whatsapp }), '(para a cliente chamar você)')}
      ${l.aberta && !l.whatsapp ? h`<p class="nota ruim">Escreva o seu WhatsApp: sem ele, a cliente não consegue falar com você.</p>` : ''}
      <h2>Retirada e entrega</h2><p><small>A cliente lê ao escolher como quer receber. Se deixar vazio, a loja diz que vocês combinam por conversa. Não escreva o endereço da sua casa nem os horários em que fica sozinha.</small></p>
      ${campoF('Sobre a retirada', at({ id: 'sobreRetirada', maxlength: 80, value: l.sobreRetirada || '', placeholder: 'Ex.: no Centro, em dias de semana' }), '(se quiser)')}
      ${campoF('Sobre a entrega', at({ id: 'sobreEntrega', maxlength: 80, value: l.sobreEntrega || '', placeholder: 'Ex.: entrego no Centro, com taxa combinada antes' }), '(se quiser)')}
      ${l.podePagar ? h`<h2>Pagamento</h2>${chave('pagarOnline', l.pagarOnline, 'Aceitar Pix e cartão', h`<span class="info"><b class="t">Aceitar Pix e cartão</b><small>A cliente só paga depois que você aprovar. O dinheiro cai no seu Mercado Pago.</small></span>`)}` : ''}
      <h2>O que aparece</h2>${prateleira(l)}
      <button type="button" class="bt txt cheio desligar" data-a="desligarLoja">Desligar a loja deste celular</button></div>`;
  };
  T.loja.base = () => (loja() ? '' : h`<button type="submit" form="fl" class="bt pri cheio">Ligar</button>`);

  // Tudo desta tela grava em fila: tocar numa chave tira o foco do campo, e as duas gravacoes chegam juntas.
  // Com tentar(), a segunda seria descartada e a chave mostraria o contrario do que vale.
  let fila = Promise.resolve();
  const naFila = (f) => (fila = fila.then(async () => {
    if (!loja()) return;
    try { await f(); } catch (e) { console.error(e); if (aqui()) desenhar(true); avisar(e.message || 'Algo deu errado. Nada foi salvo.'); }
  }));

  // campos de texto: grava ao sair de cada um (e ao sair da tela). true = tem campo errado
  function salvarCampos() {
    const l = loja(), campo = (id) => tela.querySelector('#' + id);
    if (!l || !campo('nomeLoja')) return false;
    const novo = {}, nome = campo('nomeLoja').value.trim(), vendedora = campo('nomeVende').value.trim(), zap = telefoneInteiro(campo('zapLoja').value);
    let erro = null;
    if (!nome) erro = ['#nomeLoja', 'Escreva o nome da loja.'];
    else if (nome !== l.nome) novo.nome = nome;
    if (!vendedora) erro = ['#nomeVende', 'Escreva o seu nome.'];
    else if (vendedora !== l.vendedora) novo.vendedora = vendedora;
    if (!zap && l.aberta) erro = ['#zapLoja', 'Com a loja aberta, o WhatsApp não pode ficar vazio.'];
    else if (zap && !/^[1-9]\d{9,10}$/.test(zap)) erro = ['#zapLoja', 'Escreva o WhatsApp com DDD, como 11 98888-7777.'];
    else if (zap !== l.whatsapp) novo.whatsapp = zap;
    for (const k of ['sobreRetirada', 'sobreEntrega']) { const v = campo(k).value.trim(); if (v !== (l[k] || '')) novo[k] = v; }
    if (erro) apontar(...erro);
    else tela.querySelectorAll('.errado').forEach((x) => x.classList.remove('errado'));
    if (Object.keys(novo).length) naFila(async () => { await mudarLoja(novo); if (!erro) avisar('Salvo.'); });
    return !!erro;
  }
  let conferido = false; // pergunta uma vez por visita se ja da para aceitar Pix e cartao
  T.loja.sair = () => { salvarCampos(); conferido = false; };

  async function abrirOuFechar(x) {
    const aberta = x.checked, semZap = () => { x.checked = false; apontar('#zapLoja', 'Antes de abrir, escreva o seu WhatsApp com DDD.'); };
    await fila; // o campo que ela acabou de preencher
    if (!loja() || !aqui()) return;
    if (aberta && salvarCampos()) { x.checked = false; return; }
    if (aberta && !loja().whatsapp) return semZap();
    if (aberta && !(await perguntar('Abrir a loja?', 'Quem tiver o link vê as peças com preço e pode fazer pedido.', 'Abrir a loja', 'Agora não'))) { desenhar(true); return; }
    naFila(async () => {
      if (aberta && !loja().whatsapp) return semZap();
      await mudarLoja({ aberta });
      if (aqui()) desenhar(true);
      avisar(aberta ? 'Loja aberta.' : 'Loja fechada. Os pedidos já feitos continuam aqui.');
    });
  }
  T.loja.depois = () => {
    const f = tela.querySelector('#fl');
    if (f) {
      f.onsubmit = (e) => {
        e.preventDefault();
        const codigo = f.codigo.value.trim();
        if (!codigo) return apontar('[name=codigo]', 'Cole o código de ligação.');
        comRede(async () => {
          avisar('Ligando...');
          try { await S.conectar(codigo); } catch (x) { return aqui() ? apontar('[name=codigo]', x.message) : avisar(x.message); }
          if (aqui()) { document.activeElement?.blur(); desenhar(); }
          avisar('Loja ligada. Ela começa fechada.');
        });
      };
      return;
    }
    const abre = tela.querySelector('#abrirLoja');
    if (!abre) return;
    if (!conferido) {
      conferido = true;
      S.conferirLoja().then((mudou) => { if (mudou && location.hash === '#/loja' && !tela.contains(document.activeElement)) desenhar(true); });
    }
    abre.onchange = () => abrirOuFechar(abre);
    for (const id of ['nomeLoja', 'nomeVende', 'zapLoja', 'sobreRetirada', 'sobreEntrega']) tela.querySelector('#' + id).onchange = salvarCampos;
    const pix = tela.querySelector('#pagarOnline');
    if (pix) pix.onchange = () => { const pagarOnline = pix.checked; naFila(async () => { await mudarLoja({ pagarOnline }); avisar(pagarOnline ? 'As clientes já podem pagar pela loja.' : 'Pagamento pela loja desligado.'); }); };
    for (const x of tela.querySelectorAll('[data-ver]')) {
      x.onchange = () => {
        const mostra = x.checked;
        naFila(async () => {
          const sem = loja().ocultos.filter((id) => id !== x.dataset.ver);
          await mudarLoja({ ocultos: mostra ? sem : [...sem, x.dataset.ver] });
          if (aqui()) desenhar(true);
        });
      };
    }
  };

  Object.assign(A, {
    async copiarLink() {
      const link = L.linkDaLoja(loja());
      try { await navigator.clipboard.writeText(link); return avisar('Link copiado.'); } catch { /* sem area de transferencia: seleciona o texto */ }
      getSelection().selectAllChildren(tela.querySelector('.link'));
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { /* fica selecionado */ }
      avisar(ok ? 'Link copiado.' : 'Link marcado. Segure o dedo nele e toque em Copiar.');
    },
    async desligarLoja() {
      if (!(await perguntar('Desligar a loja?', 'A loja fecha para as clientes e este celular para de receber pedidos. O estoque e os pedidos que já estão aqui continuam.', 'Desligar', 'Voltar', 'perigo'))) return;
      comRede(async () => {
        avisar('Desligando...');
        const fechou = await S.fecharNoServidor();
        if (!fechou && !(await perguntar('Não consegui fechar a loja', 'Sem falar com a loja, as clientes podem continuar vendo e pedindo. Melhor tentar de novo com internet.', 'Desligar assim mesmo', 'Voltar', 'perigo'))) return;
        await S.desligar();
        if (aqui()) vai('pedidos');
        avisar('Loja desligada.');
      });
    },
  });

  return {
    faixa, aDevolver, selo, avisoPago, falta, devolver, pagamento,
    linkDoPedido: S.linkDoPedido, linkDaPeca: S.linkDaPeca, linkDaLoja: () => (loja()?.aberta && !S.estadoSync().recusada ? L.linkDaLoja(loja()) : ''),
    atualizarSituacao() { const e = tela.querySelector('#situacaoLoja'); if (e && e.textContent !== situacao()) e.textContent = situacao(); },
  };
}
