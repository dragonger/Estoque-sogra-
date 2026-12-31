// Telas da loja online: a faixa em Pedidos, Minha loja e os avisos de pagamento. Regras em loja.js, rede em sincronia.js.
import { dados } from './banco.js';
import * as L from './loja.js';
import { chaveTelefone, formatarTelefone, numeroBrasileiro, pixComEla, telefoneInteiro, totalPedido } from './pedidos.js';
import { depoisDoToque, limparErrados } from './campos.js';
import { linkZap, primeiroNome } from './clientes.js';
import { textoAcesso } from './mensagens.js';
import * as S from './sincronia.js';
import * as X from './pix.js';
import * as nativo from './nativo.js';

/** c: apoio de tela que vem de app.js. Acrescenta telas em T e acoes em A. */
export function ligarLoja(c) {
  const { T, A, I, h, cru, tela, reais, miniP, miniK, avisar, perguntar, folha, desenhar, vai, campoF, at, apontar } = c;
  const loja = () => dados.config.loja;
  const { mudarLoja } = S;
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

  // ---------- conta da cliente ----------
  let pedindoAcesso = false; // um toque so: cada link novo cancela o anterior
  const rotuloAcesso = () => (pedindoAcesso ? 'Preparando o link...' : 'Mandar acesso da loja');
  const botaoAcesso = (telefone, nome) => (loja() && chaveTelefone(telefone)
    ? h`<button type="button" class="bt cheio depois" data-a="mandarAcesso" data-t="${telefone}" data-c="${nome}" ${cru(pedindoAcesso ? 'disabled' : '')}>${rotuloAcesso()}</button>` : '');
  const mostrarPedindo = () => { for (const b of tela.querySelectorAll('[data-a=mandarAcesso]')) {
    b.disabled = pedindoAcesso; b.textContent = rotuloAcesso();
    // desativado perde o foco: devolve para o teclado e o TalkBack
    if (!pedindoAcesso && document.activeElement === document.body) b.focus({ preventScroll: true });
  } };
  // a janela do WhatsApp aberta depois da espera seria bloqueada: o link so vai num toque dela
  A.mandarAcesso = async ({ t: telefone, c: nome }) => {
    if (pedindoAcesso) return;
    const onde = location.hash;
    let url;
    pedindoAcesso = true;
    mostrarPedindo();
    try { url = await S.pedirAcesso(telefone, nome); } catch (e) { return avisar(e.message); } finally { pedindoAcesso = false; mostrarPedindo(); }
    // saiu da tela ou abriu outra pergunta: nao atravessa na frente
    if (location.hash !== onde || document.querySelector('#folha:not([hidden])')) return;
    const quem = primeiroNome(nome);
    folha(h`<h2>Link pronto</h2><p>O WhatsApp abre na conversa com ${quem}, com a mensagem escrita. É só enviar.</p><p><small>O link vale por 7 dias e só funciona uma vez.</small></p>
      <div class="pilha"><a class="bt pri" target="_blank" rel="noopener" href="${linkZap(telefone, textoAcesso(nome, url))}">${I.zap}Abrir o WhatsApp</a><button type="button" class="bt txt" data-v="">Fechar</button></div>`,
    (el, fim) => { el.querySelector('a').onclick = () => setTimeout(fim, 0); });
  };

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
  // por onde o dinheiro volta: depende de por onde veio
  const BANCO = 'pelo Pix, no aplicativo do seu banco';
  const onde = (g) => (!g.direto ? 'no Mercado Pago' : g.mp ? `no Mercado Pago e ${BANCO}` : BANCO);
  const pixBt = (acao, p, texto, classe = '') => h`<button type="button" class="bt cheio depois ${classe}" data-a="${acao}" data-id="${p.id}">${texto}</button>`;
  // o que ela pode mudar no Pix que marcou
  const botoesPix = (p, g) => (!p.pixRecebido ? '' : g.aDevolver && g.direto ? pixBt('devolviPix', p, 'Já devolvi')
    : p.estado !== 'entregue' && g.direto ? pixBt('marqueiErrado', p, 'Marquei errado: o Pix não entrou', 'txt') : '');
  // com a chave cadastrada, pedido da loja que ninguem pagou pode ter Pix a caminho
  const podeTerPix = (p) => {
    const g = pagamento(p);
    return !!loja()?.pix && !!p.loja && (!g || g.estado === 'devolvido') && !(pixComEla(p) > 0) && totalPedido(p) > 0;
  };
  /** O botao de marcar o Pix, num pedido aprovado. */
  const botaoRecebi = (p) => (p.estado !== 'aprovado' || !podeTerPix(p) ? ''
    : h`<p class="depois"><b>Pix ainda não marcado.</b> Quando o dinheiro aparecer no seu banco, toque aqui embaixo.</p><button type="button" class="bt cheio depois" data-a="recebiPix" data-id="${p.id}">Recebi o Pix</button>`);
  function avisoPago(p) {
    const g = pagamento(p);
    return g ? h`${bilhetePago(p, g)}${botoesPix(p, g)}` : '';
  }
  function bilhetePago(p, g) {
    const caixa = (cls, icone, forte, texto) => h`<div class="bilhete ${cls}">${icone}<div><b>${forte}</b> ${texto}</div></div>`;
    if (g.aDevolver && g.estado === 'contestado') return caixa('ruim destaque', I.alerta, `Devolva o Pix: ${reais(pixComEla(p))}.`, `Este pedido foi ${p.estado === 'recusado' ? 'recusado' : 'cancelado'}. Devolva ${BANCO}. O cartão está contestado: não devolva por fora, veja no Mercado Pago.`);
    if (g.soDireto) return caixa('verde', I.certo, `Você devolveu ${reais(g.valor)}.`, 'Não falta nada.');
    if (g.aDevolver) return caixa('ruim destaque', I.alerta, `${nomePago(g)}: ${reais(g.valor)}.`, `Este pedido foi ${p.estado === 'recusado' ? 'recusado' : 'cancelado'}. Devolva o dinheiro ${onde(g)}. O aplicativo não devolve sozinho.`);
    if (g.estado === 'devolvido') return caixa('amarelo', I.alerta, `Pagamento devolvido: ${reais(g.valor)}.`, 'O dinheiro voltou para a cliente.');
    if (g.estado === 'contestado') return caixa('ruim', I.alerta, `Pagamento contestado: ${reais(g.valor)}.`, 'A cliente reclamou da compra. Veja no Mercado Pago antes de entregar.');
    const emParte = g.diferenca < 0;
    const notas = [
      g.dobro && 'Foi pago mais de uma vez.',
      g.devolvidoEmParte > 0 && `Já foram devolvidos ${reais(g.devolvidoEmParte)}.`,
      g.diferenca > 0 && `Pagou ${reais(g.diferenca)} a mais, devolva ${onde(g)}.`,
      g.dobro && g.diferenca <= 0 && (g.direto ? 'Confira no Mercado Pago e no seu banco.' : 'Confira no Mercado Pago.'),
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
    if (g?.estado === 'contestado' && g.direto) return `Este pedido tem um Pix que você recebeu (${reais(pixComEla(p))}). Devolva ${BANCO}: o aplicativo não devolve sozinho.`;
    return g?.estado === 'pago' ? `Este pedido já foi pago (${reais(g.valor)}). Devolva o dinheiro ${onde(g)}: o aplicativo não devolve sozinho.` : '';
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
    // sem foto primeiro; a ordem nao olha a chave, para a linha nao pular quando ela toca
    const nuas = new Set(L.semFoto(l, conjunto())), nua = (i) => i.t === 'p' && !i.motivo && !i.x.temFoto;
    itens.sort((a, b) => nua(b) - nua(a));
    return h`<p><small>${vis} de ${itens.length} ${l.aberta ? 'aparecem agora' : 'vão aparecer quando a loja abrir'}. O que acaba some sozinho.</small></p>
      ${itens.map(({ t, x, preco, motivo }) => chave('ver-' + x.id, !ocultos.has(x.id), 'Mostrar na loja: ' + x.nome,
    h`${t === 'k' ? miniK(x) : miniP(x)}<span class="info"><b class="t">${x.nome}</b><small>${preco == null ? '' : reais(preco)}${preco != null && motivo ? ' · ' : ''}${motivo ? h`<span class="zero forte">Não aparece: ${L.MOTIVOS_FORA[motivo]}</span>` : ocultos.has(x.id) ? ' · escondido' : nuas.has(x.id) ? ' · Sem foto' : ''}</small></span>`, `data-ver="${x.id}"`))}`;
  }
  // o que ela escreveu e ainda nao salvou: a tela redesenha sozinha e sair da tela nao pode apagar
  let rascPix = null;
  const TECLADO = { celular: { type: 'tel', inputmode: 'tel', placeholder: '11 98888-7777' }, cpf: { type: 'text', inputmode: 'numeric', placeholder: '000.000.000-00' }, cnpj: { type: 'text', inputmode: 'numeric', placeholder: '00.000.000/0000-00' }, email: { type: 'email', inputmode: 'email', placeholder: 'nome@exemplo.com' }, aleatoria: { type: 'text', inputmode: 'text', placeholder: 'Cole a chave aqui' } };
  const doPix = () => {
    const p = loja().pix;
    return { ...salvo(), ...rascPix };
  };
  const salvo = () => {
    const p = loja()?.pix;
    return { tipo: p?.tipo || '', chave: p ? X.formatarChave(p.tipo, p.chave) : '', nome: p?.nome || '', cidade: p?.cidade || '' };
  };
  // so o tipo escolhido, sem nada escrito, nao e mudanca
  const pendente = () => {
    if (!rascPix || !loja()) return false;
    const s = salvo();
    return (!!loja().pix || !!(rascPix.chave || rascPix.nome || rascPix.cidade)) && Object.keys(s).some((k) => rascPix[k] !== s[k]);
  };
  function pixDireto(l) {
    const v = doPix();
    return h`<div class="pix"><h3>Pix direto para você</h3><p><small>A cliente paga na sua chave, sem taxa, depois que você aprovar. Você confere no banco e toca em “Recebi o Pix”.</small></p>
      ${l.pix ? h`<p class="nota">Chave salva: <b class="chave-pix">${X.formatarChave(l.pix.tipo, l.pix.chave)}</b></p>` : ''}
      <form id="fpix" autocomplete="off" novalidate><p class="rot depois">Tipo da chave</p><div class="chips tiposPix" role="group" aria-label="Tipo da chave">${Object.entries(X.TIPOS_PIX).map(([k, n]) => h`<button type="button" class="tipo ${v.tipo === k ? 'on' : ''}" aria-pressed="${String(v.tipo === k)}" data-pixtipo="${k}">${n}</button>`)}</div>
      ${campoF('Chave Pix', at({ id: 'pixChave', maxlength: 80, value: v.chave, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', ...TECLADO[v.tipo] }))}
      ${campoF('Seu nome como aparece no banco', at({ id: 'pixNome', maxlength: 60, value: v.nome }), '(a cliente confere antes de pagar)')}
      ${campoF('Cidade', at({ id: 'pixCidade', maxlength: 40, value: v.cidade }))}
      <p class="depois forte" id="pixPendente" ${cru(pendente() ? '' : 'hidden')}>Ainda não salvo.</p>
      <button class="bt pri cheio depois">Salvar a chave</button></form>
      ${l.pix ? h`<button type="button" class="bt txt cheio" data-a="tirarPix">Tirar a chave</button>` : ''}</div>`;
  }
  // o erro fica junto do campo que causou, e o foco vai para la
  function limparErroPix() {
    tela.querySelector('#erroPix')?.remove();
    for (const x of tela.querySelectorAll('#fpix [aria-invalid]')) { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); }
  }
  function erroPix(seletor, texto, quieto) {
    limparErroPix();
    const alvo = tela.querySelector(seletor), campo = alvo.matches('input') ? alvo : alvo.querySelector('button');
    const p = document.createElement('p');
    Object.assign(p, { id: 'erroPix', className: 'erro-tipo', textContent: texto });
    p.setAttribute('role', 'alert');
    alvo.after(p);
    campo.setAttribute('aria-invalid', 'true');
    campo.setAttribute('aria-describedby', 'erroPix');
    if (quieto) return; // ao sair do campo: sem roubar o foco nem rolar
    campo.focus({ preventScroll: true });
    p.scrollIntoView({ block: 'center' });
  }
  // so diz que salvou quando a loja confirmou; a tela nao fica esperando a rede
  async function contarPix(sim, nao) {
    await Promise.race([S.sincronizar(), new Promise((ok) => setTimeout(ok, 4000))]);
    avisar(S.pixNaLoja() ? sim : nao);
  }
  const mudarPix = (pix, sim, nao) => naFila(async () => {
    await mudarLoja({ pix });
    rascPix = null;
    if (aqui()) desenhar(true);
    contarPix(sim, nao);
  });
  function salvarPix() {
    const v = Object.fromEntries(['Chave', 'Nome', 'Cidade'].map((k) => [k.toLowerCase(), tela.querySelector('#pix' + k).value]));
    const tipo = tela.querySelector('[data-pixtipo].on')?.dataset.pixtipo;
    if (!tipo) return erroPix('.tiposPix', 'Escolha o tipo da chave.');
    let chave;
    try { chave = X.normalizarChave(tipo, v.chave); } catch (e) { return erroPix('#pixChave', e.message); }
    const nome = X.nomePix(v.nome), cidade = X.semAcentoPix(v.cidade, X.MAX_CIDADE);
    if (!nome) return erroPix('#pixNome', 'Escreva o seu nome como aparece no banco.');
    if (!cidade) return erroPix('#pixCidade', 'Escreva a sua cidade.');
    limparErroPix();
    document.activeElement?.blur();
    perguntar('O dinheiro vai para esta chave. Está certa?', h`<b class="chave-pix">${X.TIPOS_PIX[tipo]}: ${X.formatarChave(tipo, chave)}</b><br>Nome: ${nome}<br>Cidade: ${cidade}`, 'Sim, está certa', 'Voltar e corrigir').then((sim) => {
      if (sim) mudarPix({ tipo, chave, nome, cidade }, 'Chave Pix salva.', 'Chave salva neste celular. As clientes só veem a mudança quando a loja atualizar.');
    });
  }
  function ligarPix() {
    const f = tela.querySelector('#fpix'), chave = f.querySelector('#pixChave');
    const anotar = () => {
      limparErroPix();
      rascPix = { tipo: f.querySelector('[data-pixtipo].on')?.dataset.pixtipo || '', chave: chave.value, nome: f.querySelector('#pixNome').value, cidade: f.querySelector('#pixCidade').value };
      f.querySelector('#pixPendente').hidden = !pendente();
    };
    f.oninput = anotar;
    // ao sair da chave ja confere, sem esperar o Salvar
    chave.onblur = (e) => e.relatedTarget?.matches('[data-pixtipo]') || depoisDoToque(() => { // trocando o tipo, o erro do tipo novo nao aparece na hora
      const tipo = f.querySelector('[data-pixtipo].on')?.dataset.pixtipo;
      if (!chave.isConnected || !tipo || !chave.value.trim() || document.activeElement === chave || f.querySelector('#erroPix')) return;
      try { X.normalizarChave(tipo, chave.value); } catch (e) { erroPix('#pixChave', e.message, true); }
    });
    f.onsubmit = (e) => { e.preventDefault(); salvarPix(); };
    for (const b of f.querySelectorAll('[data-pixtipo]')) {
      b.onclick = () => {
        for (const x of f.querySelectorAll('[data-pixtipo]')) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }
        for (const [k, v] of Object.entries(TECLADO[b.dataset.pixtipo])) chave.setAttribute(k, v);
        anotar();
      };
    }
  }

  // com a chave recusada, o codigo novo vai direto aqui: nao precisa desligar antes
  const campoCodigo = (rotulo, dica) => h`<div class="campo-f"><label>${rotulo}<textarea class="caixa obs" name="codigo" rows="4" maxlength="400" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea></label><small>${dica}</small></div>`;
  T.loja = () => {
    const l = loja();
    if (!l) {
      return h`<div class="pg">${volta}<h1>Minha loja</h1><p>Com a loja online, as clientes veem o que você tem e mandam o pedido pelo celular. Nada fica reservado sem você aprovar.</p>
        <form id="fl" autocomplete="off" novalidate>${campoCodigo('Código de ligação', 'Copie o código de quem montou a sua loja e cole aqui. Ele começa com https.')}</form></div>`;
    }
    const link = L.linkDaLoja(l), msg = `Oi! Esta é a minha loja. Escolha o que quiser e me mande o pedido pela loja: ${link}`;
    // o link segue mandavel: so avisa o que a cliente vai encontrar
    const antes = S.estadoSync().recusada ? '' : !l.aberta ? 'A loja está fechada. Abra antes de mandar.' : L.montarVitrine(l, conjunto()).itens.length ? '' : 'Nenhuma peça aparece ainda.';
    return h`<div class="pg">${volta}<h1>Minha loja</h1>
      ${S.estadoSync().recusada ? h`<div class="bilhete ruim">${I.alerta}<div><b>A loja não aceita mais o código deste celular.</b> Peça um código novo para quem montou a sua loja e cole aqui. O link das clientes continua o mesmo.</div></div>
      <form id="fnovo" autocomplete="off" novalidate>${campoCodigo('Código novo', 'Ele começa com https.')}<button class="bt pri cheio depois">Ligar de novo</button></form>` : ''}
      ${S.estadoSync().recusada ? h`<div class="chave grande off"><span class="info"><b class="t">Loja sem ligação</b>Os pedidos não chegam neste celular. Cole o código novo aqui em cima.</span></div>`
    : h`<label class="chave grande ${l.aberta ? '' : 'off'}"><span class="info"><b class="t">${l.aberta ? 'Aberta' : 'Fechada'}</b>${l.aberta ? 'As clientes podem pedir' : 'Ninguém consegue pedir'}</span><input type="checkbox" role="switch" id="abrirLoja" ${cru(l.aberta ? 'checked' : '')} aria-label="Loja aberta"></label>`}
      <p><small id="situacaoLoja" role="status">${situacao()}</small></p>
      <p class="nota amarela" id="semAvisosLoja" hidden>Os avisos de pedido novo estão desligados neste celular. <button type="button" class="bt cheio depois" data-a="ligarAvisos">Ligar avisos</button></p>
      <p id="comAvisos" hidden><small>Com o aplicativo fechado, o celular avisa quando chegar pedido. O aviso pode demorar uns 15 minutos ou mais.</small></p>
      <h2>Link para mandar</h2><p class="link">${link}</p>
      ${antes ? h`<p class="nota amarela" id="antesDeMandar">${antes}</p>` : ''}
      <div class="bts ${antes ? 'depois' : ''}"><button type="button" class="bt" data-a="copiarLink">${I.copiar}Copiar</button><a class="bt" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">${I.zap}Mandar no WhatsApp</a></div>
      <a class="bt cheio depois" target="_blank" rel="noopener" href="${link}">Ver como a cliente vê</a>
      <h2>Na loja aparece</h2>
      ${campoF('Nome da loja', at({ id: 'nomeLoja', maxlength: 60, value: l.nome }))}
      ${campoF('Seu nome', at({ id: 'nomeVende', maxlength: 40, value: l.vendedora }))}
      ${campoF('WhatsApp com DDD', at({ id: 'zapLoja', 'data-campo': 'telefone', type: 'tel', inputmode: 'tel', maxlength: 30, value: formatarTelefone(l.whatsapp) }), '(para a cliente chamar você)')}
      ${l.aberta && !l.whatsapp ? h`<p class="nota ruim">Escreva o seu WhatsApp: sem ele, a cliente não consegue falar com você.</p>` : ''}
      <h2>Retirada e entrega</h2><p><small>A cliente lê ao escolher como quer receber. Se deixar vazio, a loja diz que vocês combinam por conversa. Não escreva o endereço da sua casa nem os horários em que fica sozinha.</small></p>
      ${campoF('Sobre a retirada', at({ id: 'sobreRetirada', maxlength: 80, value: l.sobreRetirada || '', placeholder: 'Ex.: no Centro, em dias de semana' }), '(se quiser)')}
      ${campoF('Sobre a entrega', at({ id: 'sobreEntrega', maxlength: 80, value: l.sobreEntrega || '', placeholder: 'Ex.: entrego no Centro, com taxa combinada antes' }), '(se quiser)')}
      <h2>Pagamento</h2>${l.podePagar ? chave('pagarOnline', l.pagarOnline, l.pix ? 'Aceitar cartão' : 'Aceitar Pix e cartão', h`<span class="info"><b class="t">${l.pix ? 'Aceitar cartão' : 'Aceitar Pix e cartão'}</b><small>A cliente só paga depois que você aprovar. ${l.pix ? 'Com a sua chave Pix cadastrada, só o cartão passa pelo Mercado Pago.' : 'O dinheiro cai no seu Mercado Pago.'}</small></span>`) : ''}
      ${pixDireto(l)}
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
    const novo = {}, nome = campo('nomeLoja').value.trim(), vendedora = campo('nomeVende').value.trim(), escrito = campo('zapLoja').value.trim(), zap = telefoneInteiro(escrito);
    let erro = null;
    if (!nome) erro = ['#nomeLoja', 'Escreva o nome da loja.'];
    else if (nome !== l.nome) novo.nome = nome;
    if (!vendedora) erro = ['#nomeVende', 'Escreva o seu nome.'];
    else if (vendedora !== l.vendedora) novo.vendedora = vendedora;
    if (!zap && l.aberta) erro = ['#zapLoja', 'Com a loja aberta, o WhatsApp não pode ficar vazio.'];
    // o que ja estava salvo nao e recusado; o novo tem de ser um telefone daqui
    else if (escrito && zap !== l.whatsapp && !numeroBrasileiro(escrito)) erro = ['#zapLoja', 'Escreva o WhatsApp com DDD, como 11 98888-7777.'];
    else if (zap !== l.whatsapp) novo.whatsapp = zap;
    for (const k of ['sobreRetirada', 'sobreEntrega']) { const v = campo(k).value.trim(); if (v !== (l[k] || '')) novo[k] = v; }
    // o recado empurraria o que ela esta tocando: espera o toque acabar
    if (erro) depoisDoToque(() => apontar(...erro));
    else limparErrados(tela);
    if (Object.keys(novo).length) naFila(async () => { await mudarLoja(novo); if (!erro) avisar('Salvo.'); });
    return !!erro;
  }
  let conferido = false; // pergunta uma vez por visita se ja da para aceitar Pix e cartao
  T.loja.sair = () => {
    const faltaPix = pendente();
    salvarCampos();
    conferido = false;
    // depois das gravacoes dos outros campos, para o "Salvo." nao cobrir
    if (faltaPix) naFila(() => avisar('A chave Pix não foi salva. Volte e toque em “Salvar a chave”.'));
  };

  async function abrirOuFechar(x) {
    const aberta = x.checked, semZap = () => { x.checked = false; apontar('#zapLoja', 'Antes de abrir, escreva o seu WhatsApp com DDD.'); };
    await fila; // o campo que ela acabou de preencher
    if (!loja() || !aqui()) return;
    if (aberta && salvarCampos()) { x.checked = false; return; }
    if (aberta && !loja().whatsapp) return semZap();
    const nuas = aberta ? L.semFoto(loja(), conjunto()).length : 0;
    const recado = nuas ? ` ${nuas === 1 ? '1 peça vai aparecer' : `${nuas} peças vão aparecer`} sem foto, só com desenho. ${nuas === 1 ? 'Ela fica' : 'Elas ficam'} depois das que têm foto.` : '';
    if (aberta && !(await perguntar('Abrir a loja?', 'Quem tiver o link vê as peças com preço e pode fazer pedido.' + recado, 'Abrir a loja', 'Agora não'))) { desenhar(true); return; }
    await naFila(async () => {
      if (aberta && !loja().whatsapp) return semZap();
      await mudarLoja({ aberta });
      if (aqui()) desenhar(true);
      avisar(aberta ? 'Loja aberta.' : 'Loja fechada. Os pedidos já feitos continuam aqui.');
    });
    // para avisar de pedido com o aplicativo fechado
    if (!aberta || !loja()?.aberta) return;
    localStorage.pediuAvisos = '1';
    await nativo.pedirAvisos();
    mostrarAvisos();
  }
  async function mostrarAvisos() {
    const livre = await nativo.avisosLiberados(), sem = tela.querySelector('#semAvisosLoja'), com = tela.querySelector('#comAvisos');
    if (!sem || !com || livre === null) return; // null: no computador nao ha notificacao
    const aberta = !!loja()?.aberta && !S.estadoSync().recusada;
    sem.hidden = !aberta || livre;
    com.hidden = !aberta || !livre;
  }
  T.loja.depois = () => {
    const f = tela.querySelector('#fl') || tela.querySelector('#fnovo');
    if (f) {
      f.onsubmit = (e) => {
        e.preventDefault();
        const codigo = f.codigo.value.trim();
        if (!codigo) return apontar('[name=codigo]', f.id === 'fnovo' ? 'Cole o código novo.' : 'Cole o código de ligação.');
        comRede(async () => {
          avisar('Ligando...');
          await fila; // o que ela acabou de mudar fica
          let r;
          try { r = await S.conectar(codigo); } catch (x) { return aqui() ? apontar('[name=codigo]', x.message) : avisar(x.message); }
          if (!r.mesma) rascPix = null;
          if (aqui()) { document.activeElement?.blur(); desenhar(); }
          avisar(r.mesma ? 'Loja ligada de novo.' : 'Loja ligada. Ela começa fechada.');
        });
      };
    }
    const abre = tela.querySelector('#abrirLoja');
    if (!tela.querySelector('#nomeLoja')) return;
    if (!conferido) {
      conferido = true;
      S.conferirLoja().then((mudou) => { if (mudou && location.hash === '#/loja' && !tela.contains(document.activeElement)) desenhar(true); });
    }
    if (abre) abre.onchange = () => abrirOuFechar(abre);
    for (const id of ['nomeLoja', 'nomeVende', 'zapLoja', 'sobreRetirada', 'sobreEntrega']) tela.querySelector('#' + id).onchange = salvarCampos;
    ligarPix();
    mostrarAvisos();
    const pix = tela.querySelector('#pagarOnline');
    if (pix) pix.onchange = () => { const pagarOnline = pix.checked; naFila(async () => { await mudarLoja({ pagarOnline }); avisar(pagarOnline ? (loja().pix ? 'As clientes já podem pagar com cartão.' : 'As clientes já podem pagar pela loja.') : (loja().pix ? 'Cartão desligado.' : 'Pagamento pela loja desligado.')); }); };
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
    async tirarPix() {
      if (!(await perguntar('Tirar a chave?', 'As clientes deixam de ver o Pix. Quem já copiou o código ainda pode pagar.', 'Tirar a chave', 'Voltar', 'perigo'))) return;
      mudarPix(null, 'Chave Pix tirada.', 'Chave tirada deste celular. As clientes ainda podem ver o Pix até a loja atualizar.');
    },
    async desligarLoja() {
      if (!(await perguntar('Desligar a loja?', 'A loja fecha para as clientes e este celular para de receber pedidos. O estoque e os pedidos que já estão aqui continuam.', 'Desligar', 'Voltar', 'perigo'))) return;
      comRede(async () => {
        avisar('Desligando...');
        const fechou = await S.fecharNoServidor();
        if (!fechou && !(await perguntar('Não consegui fechar a loja', 'Sem falar com a loja, as clientes podem continuar vendo e pedindo. Melhor tentar de novo com internet.', 'Desligar assim mesmo', 'Voltar', 'perigo'))) return;
        await S.desligar();
        rascPix = null;
        if (aqui()) vai('pedidos');
        avisar('Loja desligada.');
      });
    },
  });

  return {
    faixa, aDevolver, botaoAcesso, selo, avisoPago, botaoRecebi, podeTerPix, falta, devolver, pagamento,
    linkDoPedido: S.linkDoPedido, linkDaPeca: S.linkDaPeca, linkDaLoja: () => (loja()?.aberta && !S.estadoSync().recusada ? L.linkDaLoja(loja()) : ''),
    atualizarSituacao() { const e = tela.querySelector('#situacaoLoja'); if (e && e.textContent !== situacao()) e.textContent = situacao(); },
  };
}
