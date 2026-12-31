// A loja que a cliente abre pelo link: vitrine, sacola, dados e envio.
import { I, cenaPresente } from './icones.js';
import { S, G, NOVO, V, MAX, ID_PEDIDO, slug, esc, R, api, salvar, reler, eChaveDaLoja, carregarLoja, nomeLoja, refDe, peca, figura, mini, corDe, fotosRuins, volta, toldo, bilhete, botaoZap, zapLink, temZap, temFoto, proporcao, fotoCarregou, desistir, SO_PECAS, tem, fone, digitosFone, foneVale, esqueleto, pintar, trocar, trocarRota, sujar, montar, rota, ir, dizer } from './base.js';
import { telaPedido, telaMeus, seguir, voltouAVer, buscar, buscarMeus, situacao, ativo, acoesPagamento, digitouEmail, soltarCartao, conferirEmail, botaoSugestao, emailDo, esquecer } from './pedido.js';
import * as C from './conta.js';

const filtro = { q: '', tipo: 'Tudo' };
let erros = {}, enviando = false, falha = null, mudouPreco = false;
let seguidas = 0; // falhas de envio sem resposta, uma atras da outra
const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- sacola ---------- */
const linha = (ref) => G.sacola.find((l) => refDe(l) === ref);
/** Quanto ainda da para pedir desta peca. O servidor e quem decide; aqui so o que ele ja contou. */
const maximo = (ref) => { const x = peca(ref); return x ? Math.min(x.resta ?? MAX, S.falta[ref] ?? MAX, MAX) : 0; };
const linhas = () => G.sacola.map((l) => { const x = peca(refDe(l)), da = Math.min(l.qtd, maximo(refDe(l))); return { ...l, x, da }; });
const temFalta = () => linhas().some((l) => l.da < l.qtd);
const temPreco = () => linhas().some((l) => l.x && l.x.preco !== l.preco);
const total = () => linhas().reduce((s, l) => s + (l.x ? l.x.preco * l.da : 0), 0);

function mudar(ref, n) {
  let l = linha(ref);
  const x = peca(ref), nome = x?.nome || l?.nome || 'Peça';
  if (n > 0) {
    if ((l?.qtd || 0) >= maximo(ref)) return dizer(!maximo(ref) ? 'Esta peça acabou.' : maximo(ref) === MAX ? `Dá para pedir até ${MAX} de cada.` : `É tudo o que a ${V()} tem agora.`);
    if (!l && G.sacola.length >= 40) return dizer('A sacola já tem 40 peças diferentes. Envie este pedido primeiro.');
    if (l) l.qtd++;
    else { G.sacola.push({ t: x.t, id: x.id, qtd: 1, preco: x.preco, nome: x.nome, tipo: x.tipo, desenho: x.desenho }); dizer(`${nome}: na sacola.`); }
  } else if (l && --l.qtd <= 0) { G.sacola = G.sacola.filter((y) => y !== l); dizer(`${nome}: tirado da sacola.`); }
  falha = null;
  salvar(); pintar();
}

/* ---------- pedacos ---------- */
const poucas = (x) => x.resta === 1 ? (x.t === 'k' ? 'Último kit' : 'Última peça') : x.resta ? `Só ${x.resta}` : '';
const passo = (ref, nome) => { const l = linha(ref), fim = l.qtd >= maximo(ref); return `<div class="passo" role="group" aria-label="Quantidade: ${esc(nome)}"><button type="button" data-a="menos" data-ref="${esc(ref)}" aria-label="Tirar um: ${esc(nome)}">${I.menos}</button><b>${l.qtd}<span class="vh"> na sacola</span></b><button type="button" class="mais" data-a="mais" data-ref="${esc(ref)}" aria-label="Pôr mais um: ${esc(nome)}"${fim ? ' aria-disabled="true"' : ''}>${I.mais}</button></div>`; };
const linkItem = (x) => `#item/${x.t}:${encodeURIComponent(x.id)}`;
const barra = () => {
  const n = G.sacola.reduce((s, l) => s + l.qtd, 0);
  return n ? `<a class="sacola-bar" href="#sacola"><span class="q"><small>${n} ${n === 1 ? 'item' : 'itens'} na sacola</small><strong>${R(total())}</strong></span><span class="ver">${I.sacola}Ver sacola</span></a>` : '';
};
const conteudo = (k) => k.itens.map((i) => (i.qtd > 1 ? i.qtd + ' ' : '') + i.nome).join(', ');

/** As cores e tamanhos deste modelo que estao a venda, contando esta. */
const opcoesDe = (x) => (x.modelo ? S.loja.itens.filter((i) => i.modelo?.id === x.modelo.id) : []);
function tileModelo(x, ops) {
  const menor = Math.min(...ops.map((o) => o.preco)), varia = ops.some((o) => o.preco !== menor), n = ops.reduce((s, o) => s + (linha(refDe(o))?.qtd || 0), 0), nome = esc(x.modelo.nome);
  return `<li class="item modelo${n ? ' tem-na-sacola' : ''}"><a href="${linkItem(x)}"><span class="campo" style="--c:${corDe(x)}">${figura(x)}</span><span class="nome">${nome}</span><span class="preco">${varia ? '<small>a partir de </small>' : ''}${R(menor)}</span><span class="tem">${ops.length} opções${n ? ` · ${n} na sacola` : ''}</span></a><div class="sobre"><a class="por" href="${linkItem(x)}" aria-label="Escolher a opção: ${nome}">${I.volta}</a></div>${C.coracao(x)}</li>`;
}
function tile(x, curto = false) {
  const ops = opcoesDe(x);
  if (ops.length > 1) return tileModelo(x, ops);
  const ref = refDe(x), l = linha(ref), pouco = poucas(x);
  if (x.t === 'k' && !curto) return `<li class="item largo${l ? ' dentro' : ''}"><a href="${linkItem(x)}"><span class="campo">${figura(x)}</span><span class="txtk"><span class="nome">${esc(x.nome)}</span><span class="contem">${esc(conteudo(x))}</span><span class="preco">${R(x.preco)}</span>${pouco ? `<span class="tem">${pouco}</span>` : ''}</span></a><div class="pk">${l ? passo(ref, x.nome) : `<button type="button" class="bt" data-a="por" data-ref="${esc(ref)}" aria-label="Pôr na sacola: ${esc(x.nome)}">${I.sacola}Pôr na sacola</button>`}</div>${C.coracao(x)}</li>`;
  return `<li class="item${l ? ' dentro' : ''}"><a href="${linkItem(x)}"><span class="campo" style="--c:${corDe(x)}">${figura(x)}</span><span class="nome">${esc(x.nome)}</span><span class="preco">${R(x.preco)}</span>${pouco ? `<span class="tem pouco">${pouco}</span>` : ''}</a><div class="sobre">${l ? passo(ref, x.nome) : `<button type="button" class="por" data-a="por" data-ref="${esc(ref)}" aria-label="Pôr na sacola: ${esc(x.nome)}">${I.mais}</button>`}</div>${C.coracao(x)}</li>`;
}
const tipoDe = (x) => (x.t === 'k' ? 'Kits' : x.tipo);
function resultado() {
  const q = sem(filtro.q).split(/\s+/).filter(Boolean);
  const achados = S.loja.itens.filter((x) => q.every((w) => sem([x.nome, x.marca, tipoDe(x), x.t === 'k' ? conteudo(x) : ''].join(' ')).includes(w)));
  const doTipo = achados.filter((x) => filtro.tipo === 'Tudo' || tipoDe(x) === filtro.tipo), outros = !doTipo.length && q.length && achados.length;
  // um cartao por modelo, no lugar da primeira opcao que casou com a busca: e nela que ele abre
  const vistos = new Set();
  const r = (outros ? achados : doTipo).filter((x) => !x.modelo || !vistos.has(x.modelo.id) && vistos.add(x.modelo.id))
    .sort((a, b) => (b.t === 'k') - (a.t === 'k'));
  // as prateleiras da conta so no comeco: buscando ou num tipo, so o que ela pediu
  const prat = !q.length && filtro.tipo === 'Tudo' ? C.prateleiras(tile) : '';
  return r.length ? `${outros ? '<p class="outros" role="status"><b>Achamos em outros tipos</b></p>' : ''}${prat}<p class="vh" role="status">${r.length} ${r.length === 1 ? 'peça' : 'peças'}</p><ul class="grade">${r.map((x) => tile(x)).join('')}</ul>` : `<div class="vazio" role="status"><h2>Nada por aqui</h2><p>Tente outra palavra ou veja tudo.</p><button type="button" class="bt" data-a="limpar">Ver todas as peças</button></div>`;
}

/* ---------- telas ---------- */
const fechada = () => ({ titulo: nomeLoja() + ' · fechada', h: `<div class="fechada">${toldo()}<div class="fachada"><h1>${esc(nomeLoja())}</h1><div class="situ" style="--c:var(--cinza)">${C.temConta() ? C.oi() : ''}<h2>Fechada no momento</h2><p>A ${esc(V())} não está recebendo pedidos agora. Volte a abrir este link mais tarde.</p>${G.sacola.length ? '<p>Sua sacola continua guardada neste celular.</p>' : ''}${C.temPedidos() ? '<p><b>Pedidos que você já fez continuam valendo.</b></p>' : ''}</div><div class="pilha acoes">${C.temConta() || G.meus.length ? `<a class="bt cheio" href="#pedidos">${I.recibo}${C.temConta() ? 'Meus pedidos' : 'Ver meus pedidos'}</a>` : ''}${botaoZap(S.loja.whatsapp, `Oi, ${V()}! Quando a loja abre?`, `Falar com a ${V()}`)}<a class="bt txt cheio" href="${C.temConta() ? '#conta' : '#entrar'}">${I.pessoa}${C.temConta() ? 'Minha conta' : 'Entrar ou criar conta'}</a></div></div></div>` });

function semLoja() {
  const e = S.erroLoja;
  if (!e) {
    // cada tela espera com as formas dela
    const [r] = rota(), esq = ['item', 'sacola', 'dados', 'favoritos'].includes(r) ? r : 'inicio';
    return { titulo: nomeLoja(), h: esqueleto(esq), esq, pe: ['item', 'sacola', 'dados'].includes(r) ? '<div class="osso esq-botao" aria-hidden="true"></div>' : '' };
  }
  const [t, s] = e === 'rede' ? ['Sem internet', 'Confira a conexão. Sua sacola continua guardada.'] : e === 'loja' ? ['Loja não encontrada', 'Confira se o link está completo.'] : ['A loja não respondeu', 'Tente de novo daqui a pouco. Sua sacola continua guardada.'];
  return { titulo: t, h: `<div class="pg"><div class="vazio"><h1>${t}</h1><p>${s}</p><button type="button" class="bt pri" data-a="recarregar">Tentar de novo</button>${G.meus.length ? '<p><a class="bt" href="#pedidos">Meus pedidos</a></p>' : ''}</div></div>` };
}
const precisaDaLoja = (fn) => (a) => (!S.loja ? semLoja() : S.loja.aberta ? fn(a) : fechada());
const naoAchou = () => ({ titulo: 'Não encontrado · ' + nomeLoja(), h: `<div class="pg">${volta('inicio', 'Loja')}<div class="vazio"><h1>Não encontramos isto</h1><p>O link pode estar incompleto.</p><a class="bt pri" href="#inicio">Ir para a loja</a></div></div>` });

const inicio = precisaDaLoja(() => {
  const tipos = ['Tudo', ...new Set(S.loja.itens.map(tipoDe).filter(Boolean))];
  if (!tipos.includes(filtro.tipo)) filtro.tipo = 'Tudo';
  const com = C.temConta(), d = !com && ativo(), tem = S.loja.itens.length;
  return { titulo: nomeLoja(), pe: barra(), h: `${toldo()}<div class="fachada${com ? ' com-conta' : ''}">${com ? '' : C.alto()}<h1>${esc(nomeLoja())}</h1>${com ? C.saudacao() : `<p>Escolha aqui. A ${esc(V())} confirma e combina com você.</p>`}
    ${d ? `<a class="meu" href="#pedido/${esc(d.id)}">${I.relogio}<span>${esc(situacao(d)[0])}</span><b>Ver</b></a>` : ''}
    ${tem ? `<div class="busca">${I.lupa}<input id="q" type="search" value="${esc(filtro.q)}" placeholder="Buscar" aria-label="Buscar peça" autocomplete="off" enterkeyhint="search"></div>
    <div class="tipos" role="group" aria-label="Tipo de produto">${tipos.map((t) => `<button type="button" class="tipo${t === filtro.tipo ? ' on' : ''}" aria-pressed="${t === filtro.tipo}" data-a="tipo" data-ref="${esc(t)}" style="--c:${t === 'Tudo' ? 'transparent' : corDe({ t: t === 'Kits' ? 'k' : 'p', tipo: t })}">${t === 'Tudo' ? '' : '<i></i>'}${esc(t)}</button>`).join('')}</div>
    <div id="res">${resultado()}</div>` : bilhete('<b>Hoje não tem peça pronta.</b> Volte a olhar outro dia.')}
    ${bilhete(`<b>Você só paga depois que a ${esc(V())} confirmar.</b> ${S.loja.pagamento ? 'Por Pix, cartão ou direto com ela, na entrega.' : S.loja.pixDireto ? 'Por Pix ou direto com ela, na entrega.' : 'O pagamento é direto com ela, na entrega.'}`)}
    ${C.temPedidos() ? '<div class="rodape"><a href="#pedidos">Meus pedidos</a></div>' : ''}</div>` };
});

const modeloDe = new Map(); // peca ja vista -> modelo: se ela acabar com a pagina aberta, ainda da para oferecer as outras cores
const botoesOpcao = (ops, atual, titulo) => `<div class="ops" role="group" aria-labelledby="h-ops"><b id="h-ops">${titulo}</b>${ops.map((o) => `<button type="button" class="tipo${o === atual ? ' on' : ''}"${atual ? ` aria-pressed="${o === atual}"` : ''} data-a="opcao" data-ref="${esc(refDe(o))}">${esc(o.opcao)}</button>`).join('')}</div>`;
const item = precisaDaLoja((ref) => {
  const x = peca(ref);
  if (x?.modelo) modeloDe.set(ref, x.modelo);
  const resta = !x && modeloDe.has(ref) ? opcoesDe({ modelo: modeloDe.get(ref) }) : [];
  if (!x) return /^[pk]:./.test(ref) ? { titulo: 'Acabou · ' + nomeLoja(), pe: '<a class="bt pri cheio" href="#inicio">Ver outras peças</a>', h: `<div class="pg">${volta('inicio', 'Peças')}<div class="vazio"><h1>Esta peça não está mais disponível</h1><p>${resta.length ? `De ${esc(modeloDe.get(ref).nome)}, ainda tem:` : 'Quem sabe outra?'}</p>${resta.length ? botoesOpcao(resta, null, 'Outras opções') : ''}</div></div>` } : naoAchou();
  const l = linha(ref), k = x.t === 'k', pouco = poucas(x), todas = opcoesDe(x), ops = todas.length > 1 ? todas : [];
  // com opcoes o quadro da foto nao muda de tamanho, para os botoes ficarem parados ao trocar
  const des = ops.some(temFoto) ? ' foto fixa' : temFoto(x) ? ' foto' : '';
  return { titulo: `${x.nome} · ${nomeLoja()}`, pe: `<div class="linhape">${l ? passo(ref, x.nome) + '<a class="bt pri" href="#sacola">Ver sacola</a>' : `<button type="button" class="bt pri" data-a="por" data-ref="${esc(ref)}">${I.sacola}Pôr na sacola</button>`}</div>`,
    h: `<div class="pg"><div class="ficha" style="--c:${corDe(x)}"><div class="topo"><a class="volta" href="#inicio">${I.volta}Peças</a>${C.coracao(x, true)}</div><div class="des${des}"${des ? ` style="--p:${proporcao(x)}"` : ''}>${figura(x, false)}</div></div><h1>${esc(x.nome)}</h1>${k || !(x.marca || x.tipo) ? '' : `<p><small>${esc([x.marca, x.tipo].filter(Boolean).join(' · '))}</small></p>`}
    <p class="precao">${R(x.preco)}</p>
    ${ops.length ? botoesOpcao(ops, x, 'Escolha a opção') : ''}
    ${pouco ? `<p><b class="pouco">${pouco}</b></p>` : ''}${x.detalhes ? `<p class="detalhes">${esc(x.detalhes)}</p>` : ''}
    ${k ? `<h2>O que vem no kit</h2><ul>${x.itens.map((c) => `<li class="it centro">${mini({ ...c, t: 'p' })}<div class="info"><b class="t">${c.qtd > 1 ? c.qtd + ' ' : ''}${esc(c.nome)}</b><small>${esc(c.marca)}</small></div></li>`).join('')}</ul>` : ''}
    ${bilhete(`Está com a ${esc(V())}. Você retira ou ela entrega, como combinarem.`)}
    ${temZap() ? botaoZap(S.loja.whatsapp, `Oi, ${V()}! Quero saber mais sobre: ${x.nome}.`, `Perguntar sobre ${k ? 'este kit' : 'esta'}`, 'txt') : ''}</div>` };
});

const sacola = precisaDaLoja(() => {
  if (!G.sacola.length) return { titulo: 'Sacola · ' + nomeLoja(), h: `<div class="pg">${volta('inicio', 'Peças')}<h1>Sua sacola</h1><div class="vazio"><p>Ainda não tem nada aqui.</p><a class="bt pri" href="#inicio">Ver as peças</a></div></div>` };
  const ls = linhas(), falta = temFalta(), preco = temPreco();
  const botao = falta ? '<button type="button" class="bt pri cheio" data-a="tirarFalta">Tirar o que acabou</button>'
    : preco ? '<button type="button" class="bt pri cheio" data-a="aceitarPreco">Vi o preço novo. Continuar</button>'
      : '<a class="bt pri cheio" href="#dados">Continuar</a>';
  return { titulo: 'Sacola · ' + nomeLoja(), pe: `<div class="total"><span>Total</span><strong>${R(total())}</strong></div>${botao}`,
    h: `<div class="pg">${volta('inicio', 'Escolher mais')}<h1>Sua sacola</h1>
    ${C.avisoDaSacola()}
    ${falta ? bilhete(`<b>Acabou enquanto você escolhia.</b> Veja abaixo quanto ainda dá para pedir.`, 'ruim', I.alerta, ' role="alert"') : ''}
    ${preco || mudouPreco ? bilhete(preco ? '<b>O preço mudou.</b> Confira os valores antes de continuar.' : '<b>O preço mudou.</b> Confira o total e continue.', 'amarelo', I.alerta, ' role="alert"') : ''}
    <ul>${ls.map((l) => { const x = l.x || l, ref = refDe(l); return `<li class="it">${mini(x)}<div class="info"><b class="t">${esc(x.nome)}</b>${l.x && l.t === 'k' ? `<small>${esc(conteudo(l.x))}</small>` : ''}${l.da < l.qtd ? `<span class="fica">${l.da ? `Agora só dá para pedir ${l.da}` : 'Acabou'}</span>` : ''}${l.x && l.x.preco !== l.preco ? `<span class="fica">Era ${R(l.preco)}, agora é ${R(l.x.preco)} cada</span>` : ''}<div class="linha2${l.da ? '' : ' saiu'}">${l.da ? passo(ref, x.nome) : `<button type="button" class="bt" data-a="tirar" data-ref="${esc(ref)}" aria-label="Tirar ${esc(x.nome)}">Tirar</button>${temZap() ? `<a class="bt txt" target="_blank" rel="noopener" href="${esc(zapLink(S.loja.whatsapp, `Oi, ${V()}! Vi que ${x.nome} saiu da loja. Você ainda tem ou vai ter?`))}" aria-label="Perguntar à ${esc(V())} no WhatsApp: ${esc(x.nome)}">${I.zap}Perguntar</a>` : ''}`}${l.da ? `<span class="preco">${R(l.x.preco * l.da)}</span>` : ''}</div></div></li>`; }).join('')}</ul></div>` };
});

/** O pedido escrito para a conversa, quando a loja nao recebe. O link tem limite: recado e lista encurtam. */
function pedidoEscrito() {
  const d = G.dados, ls = linhas(), cabe = (t, n) => encodeURIComponent(t).length <= n;
  // emoji cortado ao meio derruba o encodeURIComponent
  const limpa = (t) => [...String(t)].filter((c) => c.length > 1 || !/[\ud800-\udfff]/.test(c)).join('').replace(/\s+/g, ' ').trim();
  let obs = [...limpa(d.obs)];
  if (!cabe(obs.join(''), 900)) { while (!cabe(obs.join(''), 890)) obs.pop(); obs.push('...'); }
  obs = obs.join('');
  const nome = limpa(d.nome), entrega = d.entrega === 'entregar';
  const texto = (n) => {
    const fora = ls.slice(n).reduce((s, l) => s + l.qtd, 0);
    const lista = ls.slice(0, n).map((l) => `${l.qtd}x ${limpa(l.x?.nome || l.nome)}`).join(', ') + (fora ? ` e mais ${fora} ${fora === 1 ? 'peça' : 'peças'}` : '');
    return `Oi! Tentei pedir pela loja e deu erro. Meu pedido: ${lista}, total ${entrega ? 'das peças ' : ''}${R(total())}${d.entrega ? (entrega ? ', quero receber' : ', vou retirar') : ''}.${nome ? ` Meu nome é ${nome}.` : ''}${obs ? ` Recado: ${obs}${/[.!?]$/.test(obs) ? '' : '.'}` : ''} Se ele já chegou aí pela loja, vale o de lá.`;
  };
  let n = ls.length;
  while (n > 1 && !cabe(texto(n), 1900)) n--;
  return texto(n);
}
function caixaFalha() {
  if (!falha) return '';
  const t = {
    rede: '<b>Sem internet.</b> Nada se perdeu. Quando a conexão voltar, toque em enviar de novo.',
    muitos: `<b>Não deu para receber seu pedido agora.</b> Tente mais tarde${temZap() ? ` ou chame a ${esc(V())} no WhatsApp` : ''}.`,
    dados: `<b>A loja não aceitou o pedido.</b> Confira seus dados. Se continuar, fale com a ${esc(V())}.`,
    preco: '<b>O preço mudou.</b> Confira a sacola.',
    servidor: '<b>A loja não respondeu.</b> Nada se perdeu. Tente de novo daqui a pouco.',
  };
  // na segunda sem resposta, ou quando insistir nao resolve, o pedido vai pronto pela conversa
  const insistiu = seguidas > 1 && (falha === 'rede' || falha === 'servidor');
  const zap = temZap() && (insistiu || falha === 'muitos') ? botaoZap(S.loja.whatsapp, pedidoEscrito(), insistiu ? 'Mandar meu pedido pelo WhatsApp' : `Falar com a ${V()}`)
    : falha === 'dados' ? botaoZap(S.loja.whatsapp, `Oi, ${V()}! Não consegui enviar o pedido pela loja.`, `Falar com a ${V()}`) : '';
  return bilhete((t[falha] || t.servidor) + (insistiu && zap ? ' Ou mande seu pedido pelo WhatsApp, no botão abaixo.' : ''), 'ruim', I.alerta, ' role="alert" id="falha"') + (zap ? `<p id="falha-zap">${zap}</p>` : '');
}

let lendo = false;
const rotTotal = () => (G.dados.entrega === 'entregar' ? 'Total das peças' : 'Total');
const dados = precisaDaLoja(() => {
  if (!G.sacola.length || temFalta() || temPreco()) return sacola();
  const d = G.dados, v = esc(V());
  const e = (k) => (erros[k] ? `<p class="erro" id="e-${k}">${erros[k]}</p>` : ''), inv = (k) => (erros[k] ? ` aria-invalid="true" aria-describedby="e-${k}"` : '');
  const n = G.sacola.reduce((s, l) => s + l.qtd, 0);
  return { titulo: 'Seus dados · ' + nomeLoja(), pe: `<p class="resumo"><span>${n} ${n === 1 ? 'peça' : 'peças'}</span><span><span id="rot-total">${rotTotal()}</span> <strong>${R(total())}</strong></span></p><button type="submit" form="dadosForm" class="bt pri cheio" data-a="enviar"${enviando ? ' aria-disabled="true"' : ''}>${enviando ? 'Enviando…' : `Enviar pedido para a ${v}`}</button>`,
    h: `<div class="pg">${volta('sacola', 'Sacola')}<h1>Para quem é o pedido?</h1>${caixaFalha()}<form id="dadosForm" data-form="dados" novalidate>
    <div class="cp"><label for="nome">Seu nome</label><input class="cx" id="nome" data-d="nome" autocomplete="name" maxlength="60" value="${esc(d.nome)}"${inv('nome')}>${e('nome')}</div>
    <div class="cp"><label for="zap">Seu WhatsApp, com DDD</label><input class="cx" id="zap" data-d="zap" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="(11) 90000-0000" value="${esc(fone(d.zap))}"${inv('zap')}>${e('zap')}</div>
    <fieldset class="cp"${inv('entrega')}><legend>Como você quer receber?</legend><div class="opcoes"><label class="op"><input type="radio" name="ent" value="retirar"${d.entrega === 'retirar' ? ' checked' : ''}><span>Vou retirar<small>${esc(S.loja.sobreRetirada) || `O lugar e a hora a ${v} combina com você`}</small></span></label><label class="op"><input type="radio" name="ent" value="entregar"${d.entrega === 'entregar' ? ' checked' : ''}><span>Quero receber<small>${esc(S.loja.sobreEntrega) || 'O endereço vocês combinam pelo WhatsApp'}</small></span></label></div>${S.loja.pagamento || S.loja.pixDireto ? `<p class="dica" id="so-pecas"${d.entrega === 'entregar' ? '' : ' hidden'}>${SO_PECAS}</p>` : ''}${e('entrega')}</fieldset>
    <div class="cp"><label for="obs">Quer dizer alguma coisa? (se quiser)</label><textarea class="cx" id="obs" data-d="obs" maxlength="300" placeholder="Ex.: é para presente">${esc(d.obs)}</textarea></div>
    <p class="dica privacidade"><b>Privacidade:</b> seu nome e WhatsApp vão só para a ${v}, para cuidar do pedido.</p><details class="ler"${lendo ? ' open' : ''}><summary id="ler-priv">Ler sobre privacidade</summary>${C.temConta() ? C.privacidade() : '<p class="dica privacidade">Depois são apagados: 30 dias após o fim do pedido, ou no máximo 90 dias se ele ficar parado. Se este número tiver conta na loja, o pedido fica até 1 ano. Com pagamento em aberto, pode ficar mais.</p>'}</details></form>
    ${bilhete(`<b>Você não paga nada agora.</b> Só depois que a ${v} confirmar o pedido.`)}${desistir()}</div>` };
});

function enviado() {
  const u = G.ultimo;
  if (!u) return telaMeus();
  const v = esc(V()), zap = /^[1-9]\d{9,10}$/.test(S.loja?.whatsapp || '') ? S.loja.whatsapp : '';
  const msg = `Oi, ${V()}! Fiz o pedido ${u.numero} na sua loja. Para acompanhar: ${location.origin}/${slug}#pedido/${u.id}`;
  return { titulo: 'Pedido enviado · ' + nomeLoja(), h: `<div class="feito"><div class="cena">${cenaPresente()}</div><div class="papel"><h1>Pedido enviado</h1><p class="numero">Pedido ${u.numero}</p><p><b>Falta a ${v} confirmar.</b> As peças ainda não estão reservadas.</p><p><b>Nada foi pago.</b></p>
    <div class="pilha acoes">${zap ? `<a class="bt pri cheio" target="_blank" rel="noopener" href="${esc(zapLink(zap, msg))}">${I.zap}Avisar a ${v} no WhatsApp</a>` : ''}<a class="bt cheio${zap ? '' : ' pri'}" href="#pedido/${u.id}">Acompanhar pedido</a><a class="bt cheio" href="#inicio">Voltar para a loja</a></div>${C.convite(u)}</div></div>` };
}

/* ---------- envio ---------- */
const sorteio = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function enviar() {
  if (enviando) return;
  const d = G.dados;
  erros = {}; falha = null;
  if (!d.nome.trim()) erros.nome = 'Escreva seu nome.';
  if (!foneVale(d.zap)) erros.zap = 'Confira o número. Precisa do DDD e do telefone.';
  if (!d.entrega) erros.entrega = 'Escolha uma das duas opções.';
  if (Object.keys(erros).length) { pintar(); focarErro(); return; }
  if (temFalta() || temPreco()) return ir('sacola');
  const itens = G.sacola.map((l) => ({ t: l.t, id: l.id, qtd: l.qtd, preco: l.preco }));
  const corpo = { nome: d.nome.trim(), telefone: d.zap, entrega: d.entrega, obs: d.obs.trim(), itens };
  // a mesma chave ao reenviar o mesmo pedido, para nao duplicar; mudou o pedido, chave nova
  const assinatura = JSON.stringify(corpo);
  if (!G.chave || G.assinatura !== assinatura) { G.chave = sorteio(); G.assinatura = assinatura; }
  salvar();
  enviando = true; pintar();
  try {
    const r = await api(`/v1/lojas/${encodeURIComponent(slug)}/pedidos`, { chave: G.chave, ...corpo });
    if (!ID_PEDIDO.test(r.id) || !Number.isInteger(r.numero)) throw { codigo: 'servidor' };
    seguidas = 0;
    G.ultimo = { id: r.id, numero: r.numero, criado: new Date().toISOString(), fone: corpo.telefone };
    G.meus = [G.ultimo, ...G.meus.filter((p) => p.id !== r.id)];
    // tira so o que foi enviado: o que entrou na sacola durante o envio fica
    for (const i of itens) { const l = linha(refDe(i)); if (l) l.qtd -= i.qtd; }
    G.sacola = G.sacola.filter((l) => l.qtd > 0);
    G.dados.obs = ''; G.chave = G.assinatura = ''; mudouPreco = false;
    salvar(); enviando = false; ir('enviado');
    carregarLoja().then(pintar);
    if (C.temConta()) C.carregarConta();
    return;
  } catch (e) {
    enviando = false;
    if (e.codigo === 'falta') {
      seguidas = 0;
      await carregarLoja();
      const da = e.da && typeof e.da === 'object' ? e.da : {};
      for (const i of itens) { const n = tem(da, refDe(i)) ? da[refDe(i)] : null; if (Number.isInteger(n) && n < i.qtd) S.falta[refDe(i)] = Math.max(0, n); }
      return ir('sacola');
    }
    if (e.codigo === 'preco') {
      mudouPreco = await carregarLoja();
      if (mudouPreco) { seguidas = 0; return ir('sacola'); }
      falha = 'preco';
    } else if (e.codigo === 'fechada') { if (!await carregarLoja()) falha = 'servidor'; }
    else if (e.codigo === 'telefone') erros.zap = 'Confira o número. Precisa do DDD e do telefone.';
    else falha = ['rede', 'muitos', 'dados'].includes(e.codigo) ? e.codigo : 'servidor';
    seguidas = falha === 'rede' || falha === 'servidor' ? seguidas + 1 : 0;
  }
  pintar();
  if (erros.zap) focarErro(); else for (const q of ['#falha', '#falha-zap']) document.querySelector(q)?.scrollIntoView({ block: 'nearest' });
}
const focarErro = () => document.querySelector('input[aria-invalid=true], [aria-invalid=true] input')?.focus();

/* ---------- acoes ---------- */
const acoes = {
  por: (ref) => mudar(ref, 1), mais: (ref) => mudar(ref, 1), menos: (ref) => mudar(ref, -1),
  tirar: (ref) => { G.sacola = G.sacola.filter((l) => refDe(l) !== ref); salvar(); pintar(); },
  tirarFalta: () => {
    G.sacola = linhas().filter((l) => l.da).map(({ x, da, ...l }) => ({ ...l, qtd: da }));
    salvar(); pintar(); dizer('Sacola atualizada.');
  },
  aceitarPreco: () => { for (const l of G.sacola) l.preco = peca(refDe(l))?.preco ?? l.preco; mudouPreco = false; salvar(); ir('dados'); },
  opcao: (ref) => trocarRota(linkItem(peca(ref)).slice(1), `a:opcao:${ref}`),
  tipo: (t) => { filtro.tipo = t; pintar(); },
  limpar: () => { filtro.q = ''; filtro.tipo = 'Tudo'; pintar(); },
  recarregar: async () => { S.erroLoja = ''; pintar(); await carregarLoja(); pintar(); },
  rever: async (id) => { esquecer(id); pintar(); await buscar(id); pintar(); },
  // passou de 8 s: pergunta de novo, sem cancelar o que ja esta a caminho
  demorou: async (_, b) => {
    b.textContent = 'Tentando…'; b.setAttribute('aria-disabled', 'true');
    const [nome, arg] = rota();
    const indo = [];
    if (nome === 'pedido') indo.push(buscar(arg));
    else {
      if (!S.loja) indo.push(carregarLoja());
      if (['conta', 'pedidos', 'entrar'].includes(nome)) indo.push(C.tentarContaDeNovo());
    }
    // cada resposta redesenha, para o "Tentando…" nao ficar preso esperando a outra
    await Promise.all(indo.map((p) => p.then(() => { sujar(); pintar(); })));
  },
  enviar,
  ...acoesPagamento,
  ...C.acoesConta({ maximo }),
};

/* ---------- liga tudo ---------- */
montar({ inicio, item, sacola, dados, enviado, pedido: telaPedido, nada: naoAchou,
  pedidos: () => (C.temConta() ? C.telaMeusConta() : telaMeus()),
  conta: C.telaConta, entrar: C.telaEntrar, favoritos: precisaDaLoja(() => C.telaFavoritos(tile)) });

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  e.preventDefault();
  if (tem(acoes, b.dataset.a)) acoes[b.dataset.a](b.dataset.ref, b);
});
// Enter no teclado do celular vale o mesmo que o botao
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.dataset;
  if (f.form === 'dados') enviar(); else if (f.form === 'pix') acoes.gerarPix(f.ref);
  else if (f.form === 'criar') acoes.criarConta(); else if (f.form === 'nome') C.salvarNome();
});
document.addEventListener('input', (e) => {
  const x = e.target;
  if (x.id === 'q') { filtro.q = x.value; trocar(document.querySelector('#res'), resultado()); sujar(); }
  else if (x.id === 'cnome') C.escreveuNome(x.value);
  else if (x.name === 'crec') C.escolheuEntrega(x.value);
  else if (x.id === 'email') digitouEmail(x.closest('form').dataset.ref, x.value);
  else if (x.dataset.d === 'zap') {
    // o teclado do Android compoe: tambem e digitacao. Apagando nunca arruma, senao o cursor vai para o fim
    const n = digitosFone(x.value), apagou = /^delete/.test(e.inputType || ''), digitou = e.inputType === 'insertCompositionText' || e.inputType === 'insertText' && (e.data?.length ?? 0) < 2;
    // colar e preencher sozinho: numero inteiro ja sai arrumado. Digitando, so no fim, e nao enquanto comeca por + ou 0
    const arrumar = !apagou && (!digitou && foneVale(n) || x.selectionStart === x.value.length && !/^\s*[+0]/.test(x.value) && n.length <= 11);
    if (arrumar) x.value = fone(x.value);
    G.dados.zap = n.slice(0, 20); salvar();
  } else if (x.dataset.d) { G.dados[x.dataset.d] = x.value; salvar(); }
  else if (x.name === 'ent') {
    G.dados.entrega = x.value; salvar();
    const s = document.querySelector('#so-pecas'), t = document.querySelector('#rot-total');
    if (s) s.hidden = x.value !== 'entregar';
    if (t) t.textContent = rotTotal();
    sujar();
  }
  // mudou depois da falha: a mensagem pronta vai com o que esta na tela
  const z = falha !== 'dados' && document.querySelector('#falha-zap a');
  if (z) z.href = zapLink(S.loja.whatsapp, pedidoEscrito());
  corrigiu(x);
});

// a tela redesenha sozinha: o texto que ela abriu continua aberto
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.ler')) lendo = e.target.open; }, true);

/* ---------- aviso ao sair do campo ---------- */
const ERRO_ZAP = 'Confira o número. Precisa do DDD e do telefone.';
/** Poe ou tira o aviso debaixo do campo sem redesenhar a tela: o foco e o teclado ficam onde estao. */
function marcar(x, chave, msg, extra = '') {
  const cp = x.closest('.cp'), id = `e-${chave}`;
  if ((cp.querySelector(`#${id}`)?.textContent || '') !== msg) {
    cp.querySelector(`#${id}`)?.remove();
    if (msg) { x.insertAdjacentHTML('afterend', `<p class="erro" id="${id}" role="status"></p>`); x.nextElementSibling.textContent = msg; }
    sujar();
  }
  if (msg) x.setAttribute('aria-invalid', 'true'); else x.removeAttribute('aria-invalid');
  const ids = [msg && id, extra].filter(Boolean).join(' ');
  if (ids) x.setAttribute('aria-describedby', ids); else x.removeAttribute('aria-describedby');
}
function marcarEmail(x, erro, sugestao) {
  const ref = x.closest('form').dataset.ref, estado = emailDo(ref), velha = x.closest('.cp').querySelector('#s-email');
  estado.erroEmail = erro; estado.sugestao = sugestao;
  if (velha?.textContent !== (sugestao ? `Usar ${sugestao}` : undefined)) {
    velha?.remove();
    x.insertAdjacentHTML('afterend', botaoSugestao(ref, sugestao));
    sujar();
  }
  marcar(x, 'email', erro, 'd-email');
}
const guardaErro = (x, chave, msg) => {
  if (x.closest('form')?.dataset.form === 'criar') C.erroDoCampo(chave, msg);
  else if (msg) erros[chave] = msg; else delete erros[chave];
};
/** Digitando: o aviso some assim que o que esta no campo passa a valer. */
function corrigiu(x) {
  if (x.id === 'email') {
    const estado = emailDo(x.closest('form').dataset.ref), c = conferirEmail(x.value);
    if (estado.erroEmail || estado.sugestao) marcarEmail(x, c.erro && estado.erroEmail, c.sugestao === estado.sugestao ? c.sugestao : '');
    return;
  }
  if (x.name === 'ent') {
    delete erros.entrega;
    const f = x.closest('fieldset');
    f?.removeAttribute('aria-invalid'); f?.removeAttribute('aria-describedby');
    if (document.querySelector('#e-entrega')) { document.querySelector('#e-entrega').remove(); sujar(); }
    return;
  }
  const chave = x.dataset.d;
  if (!chave || !x.hasAttribute('aria-invalid')) return;
  if (chave === 'zap' ? !foneVale(digitosFone(x.value)) : !x.value.trim()) return;
  guardaErro(x, chave, '');
  marcar(x, chave, '');
}
function saiuDoCampo(x, onde) {
  // a tela mudou, foi redesenhada, ou ela voltou ao campo (ou so trocou de aplicativo)
  if (!x.isConnected || document.activeElement === x || location.hash !== onde || !x.value.trim()) return;
  if (x.id === 'email') {
    if (emailDo(x.closest('form').dataset.ref).etapa !== 'email') return;
    const c = conferirEmail(x.value);
    return marcarEmail(x, c.erro, c.sugestao);
  }
  const n = digitosFone(x.value);
  if (foneVale(n)) { x.value = fone(n); return; }
  guardaErro(x, 'zap', ERRO_ZAP);
  marcar(x, 'zap', ERRO_ZAP);
}
// com o dedo num botao o aviso espera o toque acabar: se a linha aparecer antes, o botao foge
let apertando = false, esperando = [];
document.addEventListener('mousedown', () => { apertando = true; }, true);
document.addEventListener('mouseup', () => { apertando = false; const l = esperando; esperando = []; setTimeout(() => l.forEach((f) => f())); }, true);
document.addEventListener('focusout', (e) => {
  const x = e.target;
  if (x.id !== 'email' && x.dataset?.d !== 'zap') return;
  const onde = location.hash, f = () => saiuDoCampo(x, onde);
  if (apertando) esperando.push(f); else setTimeout(f);
});
// sem isto o iPhone nao mostra o :active
document.addEventListener('touchstart', () => {}, { passive: true });
// foto que carrega cobre o desenho; foto que falha sai da frente
document.addEventListener('load', (e) => { if (e.target.dataset?.foto) fotoCarregou(e.target); }, true);
document.addEventListener('error', (e) => {
  const x = e.target, hash = x.dataset?.foto || /\/fotos\/([0-9a-f]{64})$/.exec(x.getAttribute?.('href') || '')?.[1];
  if (!hash || fotosRuins.has(hash)) return;
  fotosRuins.add(hash); sujar(); pintar();
}, true);

let telaAntes = '';
async function aoMudarDeTela() {
  let [nome, arg] = rota();
  if (nome === 'entrar' && arg) { C.abrirLink(arg); arg = ''; }
  else if (nome !== 'entrar') C.esquecerLink();
  if (nome !== telaAntes) C.sairDaTela(nome);
  if (nome !== 'sacola') C.esquecerAviso();
  telaAntes = nome;
  seguir(nome === 'pedido' ? arg : '');
  if (nome !== 'sacola' && nome !== 'dados') mudouPreco = false;
  if (nome !== 'dados') { falha = null; erros = {}; }
  pintar();
  // sem o aviso neste celular, so pergunta quem abre a tela da conta: o cookie pode ter sobrevivido a uma limpeza
  if (nome === 'conta' || nome === 'entrar' ? true : C.temConta() && ['inicio', 'pedidos', 'favoritos', 'enviado', 'dados'].includes(nome)) C.carregarConta();
  if (nome === 'pedidos' || nome === 'inicio' || nome === 'conta') buscarMeus(nome === 'inicio' ? (C.temConta() ? 3 : 1) : 10);
  if (S.loja && Date.now() - S.lidoEm > 30000 && ['inicio', 'item', 'sacola', 'dados'].includes(nome) && !enviando) { await carregarLoja(); pintar(); }
}
/** O Mercado Pago devolve a cliente com parametros no endereco. Saem daqui sem serem lidos: quem diz se foi pago e o servidor. */
function limparEndereco() {
  if (location.search || location.hash.includes('?')) history.replaceState(null, '', location.pathname + location.hash.split('?')[0]);
}
addEventListener('hashchange', () => { limparEndereco(); aoMudarDeTela(); });
addEventListener('storage', (e) => { if (eChaveDaLoja(e.key)) { reler(); C.outraAba(); pintar(); } });
addEventListener('pageshow', (e) => { if (e.persisted) { soltarCartao(); pintar(); } });
addEventListener('online', async () => { await carregarLoja(); pintar(); voltouAVer(); });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  voltouAVer();
  if (C.temConta()) C.carregarConta();
  if (Date.now() - S.lidoEm > 30000 && !enviando) { await carregarLoja(); pintar(); }
});

document.body.classList.add('viva');
limparEndereco();
// aparelho sem nada guardado pergunta uma vez: o cookie pode ter sobrevivido a uma limpeza
if (NOVO || C.temConta()) C.carregarConta();
aoMudarDeTela();
carregarLoja().then(pintar);
