// A conta da cliente: opcional, sem senha. Guardar, entrar, favoritos, prateleiras e "Minha conta".
import { I } from './icones.js';
import { S, G, V, slug, api, esc, R, texto, inteiro, lista, ID_PEDIDO, peca, mini, volta, bilhete, botaoZap, temZap, quando, fone, foneVale, nomeLoja, desistir, salvar, pintar, ir, dizer, semPular, sujar, manterLugar, donoGuardado, meusVisiveis } from './base.js';
import { situacao, registro, comFoto } from './pedido.js';
import { paraVoce, comprarDeNovo, favoritas, deNovo, tipoDe, refDe, unir } from './gosto.js';

const URL_CONTA = `/v1/lojas/${encodeURIComponent(slug)}`;
const MAX_FAVORITOS = 100;
let conta = null;        // o que o servidor contou; some ao fechar a pagina
let falhou = false, abrindo = null, leitura = null, versao = 0, fila = Promise.resolve();
let salvando = false, ocupado = '', erros = {}, rascunho = null, pergunta = '', recem = '', saiu = false, naoApagou = false;
let acesso = null;       // o link de entrada: o codigo fica so aqui, nunca guardado
let avisoSacola = null;

const primeiro = () => conta?.nome.trim().split(/\s+/)[0] || '';
export const temConta = () => G.conta;

function arrumar(v) {
  return {
    nome: texto(v.nome), telefone: texto(v.telefone).replace(/\D/g, ''), confirmada: v.confirmada === true,
    entrega: ['retirar', 'entregar'].includes(v.entrega) ? v.entrega : '',
    gostos: (Array.isArray(v.gostos) ? v.gostos : []).filter((g) => typeof g === 'string' && g).slice(0, 12),
    favoritos: (Array.isArray(v.favoritos) ? v.favoritos : []).filter((r) => typeof r === 'string').slice(0, MAX_FAVORITOS),
    pedidos: lista(v.pedidos).filter((p) => ID_PEDIDO.test(p.id)).map((p) => ({
      id: p.id, numero: inteiro(p.numero), criado: texto(p.criado), estado: texto(p.estado), total: inteiro(p.total), pago: p.pago === true,
      itens: lista(p.itens).map((i) => ({ t: i.t === 'k' ? 'k' : 'p', id: texto(i.id), nome: texto(i.nome), tipo: texto(i.tipo), desenho: texto(i.desenho), qtd: inteiro(i.qtd, 1), aprovada: Number.isInteger(i.aprovada) ? i.aprovada : null, preco: inteiro(i.preco) })),
    })),
  };
}
const comMudancas = (favoritos) => unir(favoritos.filter((r) => G.favMuda[r] !== false), Object.keys(G.favMuda).filter((r) => G.favMuda[r]), MAX_FAVORITOS);

function receber(v) {
  const nova = arrumar(v), t = nova.telefone;
  // outra conta neste celular: nada da anterior passa para esta
  if (G.dono && G.dono !== t) {
    G.favMuda = {}; rascunho = null; pergunta = ''; recem = ''; G.ultimo = null; G.chave = G.assinatura = '';
    G.dados = { nome: '', zap: '', entrega: '', obs: '' };
  }
  conta = nova;
  S.idsConta = new Set(conta.pedidos.map((p) => p.id));
  G.conta = true; G.dono = t; falhou = false; saiu = false; naoApagou = false;
  G.favoritos = G.favoritos.filter((r) => !G.favDe[r] || G.favDe[r] === t);
  // marcado por quem estava sem conta: sobe junto
  for (const r of G.favoritos) if (!G.favDe[r] && !conta.favoritos.includes(r)) G.favMuda[r] = true;
  G.favoritos = comMudancas(conta.favoritos);
  G.favDe = Object.fromEntries(G.favoritos.map((r) => [r, t]));
  // o pedido ja vem preenchido; o que ela escreveu neste celular nao e trocado
  G.dados.nome ||= conta.nome; G.dados.zap ||= conta.telefone; G.dados.entrega ||= conta.entrega;
  salvar();
  if (Object.keys(G.favMuda).length) mandarFavoritos();
}
function largar() { conta = null; S.idsConta = new Set(); rascunho = null; pergunta = ''; recem = ''; }
/** O aparelho deixa de estar ligado a conta, sem perder sacola nem favoritos. */
function desligar(aviso = true) {
  if (G.conta && aviso) saiu = true;
  largar(); G.conta = false;
  salvar();
}

/** Le a conta. Falha do servidor nunca atrapalha a loja: so a tela da conta mostra. */
export function carregarConta() {
  // criando ou entrando: a resposta de agora e a que vale
  if (ocupado === 'criar' || ocupado === 'entrar') return Promise.resolve();
  if (abrindo) return abrindo;
  const c = leitura = new AbortController();
  setTimeout(() => c.abort(), 20000);
  const esta = abrindo = (async () => {
    const antes = versao;
    try {
      const v = await api(`${URL_CONTA}/conta`, undefined, undefined, c.signal);
      if (antes === versao) receber(v);
    } catch (e) {
      // resposta velha nao desliga uma conta mais nova
      if (antes === versao) { if (e.status === 401) desligar(); else falhou = true; }
    }
    if (abrindo === esta) abrindo = null;
    manterLugar(pintar);
  })();
  return abrindo;
}
/** Criar ou entrar nao espera a leitura: com a rede pendurada seriam 20 s. Cancelada, ela nao mexe na tela nem no cookie. */
function pararLeitura() { versao++; leitura?.abort(); abrindo = null; }
/** Outra aba mexeu: se trocou de conta, esta tela le de novo antes de qualquer coisa. */
export function outraAba() {
  if (!G.conta) return largar();
  if (conta?.telefone === G.dono) return;
  largar(); versao++; abrindo = null;
  carregarConta();
}
const MUDOU = 'Este celular mudou de conta. Confira e tente de novo.';
const NAO_SALVOU = 'Não salvou. Confira a internet e tente de novo.';
const CHEIA = `A conta já tem ${MAX_FAVORITOS} favoritos. Tire um para guardar outro.`;

/**
 * Manda uma mudanca, uma de cada vez. true: o servidor confirmou. false: nao salvou.
 * null: a conta do aparelho ja e outra (ou saiu), entao nada foi mandado.
 */
function mandar(corpo, depois) {
  versao++;
  const minha = versao, para = G.dono;
  const feito = fila.then(async () => {
    if (!G.conta) return null;
    if (donoGuardado() !== para) { dizer(MUDOU); return null; }
    try {
      const v = await api(`${URL_CONTA}/conta`, corpo(), 'PUT');
      depois?.(v);
      if (minha === versao || v.telefone !== para) receber(v);
      return true;
    } catch (e) {
      if (e.status === 401) { desligar(); return null; }
      return false;
    }
  });
  fila = feito.catch(() => {});
  return feito;
}
/** So as mudancas vao (guardar e tirar): dois aparelhos nao apagam o que o outro fez. */
function mandarFavoritos() {
  let indo = {}, fora = false;
  const feito = mandar(() => {
    indo = { ...G.favMuda };
    const de = (v) => Object.keys(indo).filter((r) => indo[r] === v).slice(0, MAX_FAVORITOS);
    return { favoritar: de(true), desfavoritar: de(false) };
  }, (v) => {
    const la = Array.isArray(v.favoritos) ? v.favoritos : [];
    for (const [r, sim] of Object.entries(indo)) {
      if (G.favMuda[r] !== sim) continue;
      delete G.favMuda[r];
      // lista cheia no servidor: a tela segue a conta
      if (sim && !la.includes(r)) { fora = true; G.favoritos = G.favoritos.filter((x) => x !== r); delete G.favDe[r]; }
    }
    salvar();
  });
  feito.then(() => { pintar(); if (fora) dizer(CHEIA); });
  return feito.then((ok) => (ok && fora ? 'cheia' : ok));
}

/* ---------- favoritos ---------- */
/** O coracao vale para o modelo inteiro: cores e tamanhos contam juntos. */
const irmas = (x) => (x.modelo ? (S.loja?.itens || []).filter((i) => i.modelo?.id === x.modelo.id).map(refDe) : [refDe(x)]);
const ehFavorito = (x) => irmas(x).some((r) => G.favoritos.includes(r));
export function coracao(x, comNome = false) {
  const sim = ehFavorito(x), nome = x.modelo && irmas(x).length > 1 ? x.modelo.nome : x.nome;
  return `<button type="button" class="coracao${comNome ? ' escrito' : ''}" aria-pressed="${sim}" aria-label="${comNome ? 'Favorito. ' : ''}Guardar nos favoritos: ${esc(nome)}" data-a="favorito" data-ref="${esc(refDe(x))}">${sim ? I.coracao : I.coracaoVazio}${comNome ? '<span>Favorito</span>' : ''}</button>`;
}
async function favorito(ref, botao) {
  const x = peca(ref);
  if (!x) return;
  const tirar = ehFavorito(x), todas = irmas(x);
  if (!tirar && G.favoritos.length >= MAX_FAVORITOS) return dizer(`Você já tem ${MAX_FAVORITOS} favoritos. Tire um para guardar outro.`);
  const mudadas = tirar ? todas.filter((r) => G.favoritos.includes(r)) : [ref];
  // se o cartao sair da fileira, o foco vai para o vizinho ou para o titulo
  const onde = botao.closest('[data-onde]')?.dataset.onde, li = botao.closest('li');
  const vizinhos = [li?.nextElementSibling, li?.previousElementSibling].map((n) => n?.querySelector('.coracao')?.dataset.ref).filter(Boolean);
  const marco = () => document.querySelector('#tela .todas'), antes = marco()?.getBoundingClientRect().top;
  const ficou = semPular(botao, () => {
    G.favoritos = tirar ? G.favoritos.filter((r) => !todas.includes(r)) : [...G.favoritos, ref];
    for (const r of mudadas) {
      if (tirar || !G.conta) delete G.favDe[r]; else G.favDe[r] = G.dono;
      if (G.conta) G.favMuda[r] = !tirar;
    }
    salvar(); pintar();
  });
  if (!ficou && onde) {
    const faixa = document.querySelector(`#tela [data-onde="${onde}"]`);
    const alvo = vizinhos.map((r) => faixa?.querySelector(`.coracao[data-ref="${CSS.escape(r)}"]`)).find(Boolean)
      || faixa?.querySelector('h2') || marco() || document.querySelector('#tela h1');
    // a grade fica onde estava
    if (marco() && antes !== undefined) document.querySelector('#tela').scrollTop += marco().getBoundingClientRect().top - antes;
    if (alvo?.tagName === 'H1') alvo.tabIndex = -1;
    alvo?.focus({ preventScroll: true });
  }
  const sim = tirar ? `${x.nome}: tirado dos favoritos.` : `${x.nome}: guardado nos favoritos.`;
  if (!G.conta) return dizer(sim);
  const ok = await mandarFavoritos();
  if (ok === true) dizer(sim); else if (ok === false) dizer('Ficou só neste celular. A conta recebe quando a internet voltar.');
}

/* ---------- pedidos: os da conta e os deste aparelho, sem repetir ---------- */
function todosPedidos() {
  const daConta = conta?.pedidos || [];
  const doAparelho = meusVisiveis().filter((m) => !S.idsConta.has(m.id)).map((m) => {
    const reg = registro(m.id), d = reg?.d;
    return d ? { ...d, id: m.id, pago: d.pagamento.estado === 'pago' } : { ...m, estado: reg?.erro === 'pedido' ? 'apagado' : '', itens: [], falha: !!reg };
  });
  return [...daConta, ...doAparelho].sort((a, b) => String(b.criado).localeCompare(String(a.criado)));
}
const andando = (p) => p.estado === 'novo' || p.estado === 'aprovado' || p.estado === '';
const nomeDe = (p) => (p.estado === 'apagado' ? 'Pedido antigo, já apagado' : p.estado ? situacao({ motivo: '', ...p })[0] : p.falha ? 'Sem atualizar agora' : 'Atualizando…');

function cartao(p, repetir) {
  return `<li class="ped" data-onde="ped-${p.id}"><a class="cart" href="#pedido/${p.id}"><span class="l1"><b>${esc(nomeDe(p))}</b>${I.volta}</span><small>Pedido ${p.numero}${p.criado ? ' · ' + esc(quando(p.criado)) : ''}${p.pago ? ' · Pago' : ''}</small>${p.itens.length ? `<span class="minis">${p.itens.slice(0, 3).map((i) => mini(comFoto(i))).join('')}<span class="preco">${R(p.total)}</span></span>` : ''}</a>${repetir && p.itens.length && S.loja?.aberta ? `<button type="button" class="bt cheio" data-a="deNovo" data-ref="${p.id}" aria-label="Pedir de novo: pedido ${p.numero}">${I.sacola}Pedir de novo</button>` : ''}</li>`;
}
function listas(h = 'h2') {
  const todos = todosPedidos(), vao = todos.filter(andando), foram = todos.filter((p) => !andando(p));
  if (!todos.length) return `<${h}>Pedidos</${h}><p class="nada">Você ainda não tem pedido.</p>`;
  return (vao.length ? `<${h}>Em andamento</${h}><ul>${vao.map((p) => cartao(p, false)).join('')}</ul>` : '')
    + (foram.length ? `<${h}>Pedidos anteriores</${h}><ul>${foram.map((p) => cartao(p, true)).join('')}</ul>` : '');
}
export const temPedidos = () => meusVisiveis().length > 0 || !!conta?.pedidos.length;
export const telaMeusConta = () => ({ titulo: 'Meus pedidos · ' + nomeLoja(), h: `<div class="pg">${volta('inicio', 'Loja')}<h1>Meus pedidos</h1>${!conta ? avisoConta() : ''}${conta || meusVisiveis().length ? listas() : ''}</div>` });

/* ---------- inicio ---------- */
/** Sem conta: atalhos sobre o toldo, para nao empurrar as pecas. */
export const alto = () => `<nav class="alto" aria-label="Sua conta">${G.favoritos.length ? `<a class="fav" href="#favoritos">${I.coracao}<span>Favoritos</span></a>` : ''}<a href="#entrar">${I.pessoa}<span>Entrar<span class="mais-texto"> ou criar conta</span></span></a></nav>`;
export const oi = () => (conta ? `<p class="oi">Oi, ${esc(primeiro())}!</p>` : '');
/** Com conta: "Oi" na linha do botao, e os pedidos em andamento com o "Ver todos" ao lado. */
export function saudacao() {
  const vao = todosPedidos().filter((p) => p.estado === 'novo' || p.estado === 'aprovado');
  return `<div class="ola">${oi()}<nav class="alto" aria-label="Sua conta"><a href="#conta">${I.pessoa}<span>Minha conta</span></a></nav></div>${vao.length ? `<div class="andamento"><div>${vao.slice(0, 2).map((p) => `<a class="meu" href="#pedido/${p.id}">${I.relogio}<span>${esc(nomeDe(p))}<small>Pedido ${p.numero}</small></span><b>Ver</b></a>`).join('')}</div><a class="todos" href="#pedidos" aria-label="Ver todos os pedidos">Ver todos</a></div>` : ''}`;
}
/** So com a conta aberta. `tile` desenha o cartao da peca, igual ao da grade. */
export function prateleiras(tile) {
  if (!conta || !G.conta) return '';
  const itens = S.loja.itens, pedidos = conta.pedidos;
  const faixa = (id, titulo, l, mais = '') => (l.length ? `<section class="prateleira" data-onde="${id}" aria-labelledby="h-${id}"><div class="cab"><h2 id="h-${id}" tabindex="-1">${titulo}</h2>${mais}</div><ul class="trilho">${l.map((x) => tile(x, true)).join('')}</ul></section>` : '');
  const h = faixa('voce', 'Para você', paraVoce(itens, { pedidos, favoritos: G.favoritos, gostos: conta.gostos }))
    + faixa('denovo', 'Comprar de novo', comprarDeNovo(itens, pedidos))
    + faixa('favs', 'Seus favoritos', favoritas(itens, G.favoritos), '<a href="#favoritos" aria-label="Ver todos os favoritos">Ver todos</a>');
  return h && `${h}<h2 class="todas" id="h-todas" tabindex="-1">Todas as peças</h2>`;
}

/* ---------- pedacos das telas ---------- */
/** Os prazos sao os de servidor/CONTRATO.md, com as excecoes de verdade. */
export const privacidade = () => `<p class="dica privacidade"><b>Privacidade:</b> a ${esc(V())} vê os seus pedidos. Cada pedido fica guardado por até 1 ano (com pagamento em aberto, pode ser mais). A conta é apagada depois de 1 ano sem uso. Se você apagar a conta, seu nome, gostos e favoritos somem na hora. Os pedidos saem em até 90 dias depois da última mudança neles; com pagamento em aberto ou outra conta com este número, demoram mais.</p>`;
const zapPedir = (msg, rotulo, classe = '') => (temZap() ? botaoZap(S.loja.whatsapp, msg, rotulo, classe) : '');
const avisoConta = () => (falhou ? `${bilhete('<b>Não deu para abrir sua conta agora.</b> A loja continua funcionando.', 'amarelo', I.alerta, ' role="alert"')}<div class="pilha acoes"><button type="button" class="bt pri cheio" data-a="reabrirConta">Tentar de novo</button><a class="bt cheio" href="#inicio">Ir para a loja</a></div>` : `<div class="esq" data-esq="corpo"><p class="vh" role="status">Abrindo sua conta…</p>${CORPO}${demora()}</div>`);
const CORPO = '<div aria-hidden="true"><i class="osso esq-titulo"></i><i class="osso esq-cartao"></i><i class="osso esq-cartao"></i><i class="osso esq-botao"></i></div>';
/** O mesmo aviso de demora dos outros esqueletos. */
const demora = () => document.querySelector('#esq-pedido').content.querySelector('.demora').outerHTML;
/** Demorou: pergunta de novo sem cancelar a pergunta que ja foi. */
export function tentarContaDeNovo() { abrindo = null; falhou = false; return carregarConta(); }
/** O aviso de um campo desta tela, posto ou tirado por quem confere os campos. */
export function erroDoCampo(k, msg) {
  if (erros.geral && erros.geral === erros[k] && !msg) { delete erros.geral; document.querySelector('#tela [role=alert]')?.remove(); }
  if (msg) erros[k] = msg; else delete erros[k];
}
const erroDe = (k) => (erros[k] ? `<p class="erro" id="e-${k}">${erros[k]}</p>` : '');
const invalido = (k) => (erros[k] ? ` aria-invalid="true" aria-describedby="e-${k}"` : '');
const falha = () => (erros.geral ? bilhete(erros.geral, 'ruim', I.alerta, ' role="alert"') : '');

/** O convite depois do pedido. */
export function convite(u) {
  if (G.conta) return recem === u.id && conta ? `<section class="convite" tabindex="-1" aria-labelledby="h-conv"><h2 id="h-conv">Conta criada. Oi, ${esc(primeiro())}!</h2><p>Seus pedidos ficam guardados nela.</p><a class="bt cheio" href="#conta">Ver minha conta</a></section>` : '';
  if (G.semConvite.includes(u.id)) return '';
  return `<section class="convite" aria-labelledby="h-conv"><h2 id="h-conv">Quer guardar seus pedidos?</h2><p>Com a conta, a loja lembra de você e do que você gosta. Não tem senha.</p>${falha()}
    <button type="button" class="bt cheio forte" data-a="criarAgora"${ocupado === 'criar' ? ' aria-disabled="true"' : ''}>${ocupado === 'criar' ? 'Criando…' : 'Criar minha conta'}</button><button type="button" class="bt txt cheio" data-a="agoraNao" data-ref="${u.id}">Agora não</button>${privacidade()}</section>`;
}

/* ---------- criar e entrar ---------- */
const FALHAS = () => ({ rede: '<b>Sem internet.</b> Confira a conexão e toque de novo.', muitos: '<b>Foram muitas tentativas.</b> Tente de novo daqui a uma hora.' });
const NAO_DEU = '<b>Não deu certo agora.</b> Toque de novo daqui a pouco.';

async function criar(onde) {
  if (ocupado) return;
  const nome = G.dados.nome.trim(), zap = G.dados.zap;
  erros = {};
  if (!nome) erros.nome = 'Escreva seu nome.';
  if (!foneVale(zap)) erros.zap = 'Confira o número. Precisa do DDD e do telefone.';
  if (erros.nome || erros.zap) {
    if (onde !== 'entrar') return ir('entrar');   // falta um dado: a tela de criar tem os campos
    pintar(); document.querySelector('input[aria-invalid=true]')?.focus(); return;
  }
  ocupado = 'criar'; pintar();
  // uma leitura no meio do caminho nao pode apagar o cookie novo
  pararLeitura();
  try {
    const v = await api(`${URL_CONTA}/conta`, { nome, telefone: zap, pedidos: G.meus.slice(0, 30).map((m) => m.id) });
    versao++; receber(v);
    if (G.dados.entrega && !conta.entrega) { const entrega = G.dados.entrega; conta.entrega = entrega; mandar(() => ({ entrega })).then((ok) => { if (ok === false && conta) conta.entrega = ''; }); }
    recem = G.ultimo?.id || '';   // o quadro do convite recebe o foco e ja diz que deu certo
  } catch (e) {
    // este celular ja tinha conta nesta loja
    if (e.codigo === 'ligada') { G.conta = true; salvar(); ocupado = ''; await carregarConta(); recem = G.ultimo?.id || ''; }
    else if (e.codigo === 'telefone') { erros.zap = 'Confira o número. Precisa do DDD e do telefone.'; erros.geral = erros.zap; }
    else erros.geral = FALHAS()[e.codigo] || NAO_DEU;
  }
  ocupado = '';
  if (onde === 'entrar' && G.conta) return ir('conta');
  pintar();
  if (onde !== 'entrar') document.querySelector('.convite[tabindex]')?.focus();
}

/** O link chegou: guarda o codigo, tira do endereco e pergunta de quem e. Nada e gasto sem um toque. */
export function abrirLink(codigo) {
  // a mesma tentativa ao tocar de novo: se a resposta se perder, o link ainda vale para este celular
  const tentativa = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  acesso = { codigo, tentativa, fase: 'vendo', nome: '', telefone: '' };
  history.replaceState(null, '', location.pathname + '#entrar');
  verLink();
}
async function verLink() {
  const a = acesso;
  a.fase = 'vendo'; pintar();
  try {
    if (!/^[0-9a-f]{64}$/.test(a.codigo)) throw { codigo: 'acesso' };
    const v = await api(`${URL_CONTA}/entrar/ver`, { codigo: a.codigo });
    Object.assign(a, { fase: 'pronto', nome: texto(v.nome).trim(), telefone: texto(v.telefone) });
  } catch (e) { a.fase = e.codigo === 'acesso' ? 'vencido' : 'falhou'; a.erro = e.codigo; }
  if (acesso === a) { pintar(); document.querySelector('#tela h1')?.focus(); }
}
async function usarLink() {
  const a = acesso;
  if (!a || ocupado) return;
  ocupado = 'entrar'; a.falha = ''; pintar();
  pararLeitura();
  try {
    // direto no /entrar: o /entrar/ver ja responde 404 para codigo usado
    const v = await api(`${URL_CONTA}/entrar`, { codigo: a.codigo, tentativa: a.tentativa });
    // o que ficou escrito aqui pode ser de outra pessoa: o pedido sairia com o nome e o WhatsApp dela
    if (G.dados.zap !== v.telefone) G.dados = { nome: '', zap: '', entrega: '', obs: '' };
    versao++; receber(v);
    acesso = null; ocupado = '';
    ir('inicio');
    dizer(`Pronto, ${primeiro()}. Você entrou na sua conta.`);
    return;
  } catch (e) {
    if (e.codigo === 'acesso') a.fase = 'vencido';
    else a.falha = FALHAS()[e.codigo] || NAO_DEU;
  }
  ocupado = '';
  if (G.conta && !conta) carregarConta(); // a leitura foi cancelada ali em cima
  pintar();
}
export const esquecerLink = () => { acesso = null; };

function telaLink() {
  const a = acesso, v = esc(V()), titulo = 'Entrar · ' + nomeLoja(), pg = (h) => ({ titulo, h: `<div class="pg">${volta('inicio', 'Loja')}${h}</div>` });
  if (a.fase === 'vendo') return pg('<h1>Entrar na conta</h1><p class="nada" role="status">Conferindo o link…</p>');
  if (a.fase === 'recusado') return pg(`<h1>Tudo bem, ninguém entrou</h1><p class="solto">Este link não era para você? Apague a mensagem e avise a ${v}.</p><div class="pilha acoes">${zapPedir(`Oi, ${V()}! Recebi um link de entrada da loja que não é meu.`, `Avisar a ${V()}`)}<a class="bt pri cheio" href="#inicio">Ir para a loja</a></div>`);
  if (a.fase === 'vencido') return pg(`<h1>Este link não vale mais</h1><p class="solto">Cada link vale por 7 dias e só funciona uma vez. Peça outro à ${v}.</p><div class="pilha acoes">${zapPedir(`Oi, ${V()}! Pode me mandar outro link de entrada da loja?`, 'Pedir outro link', 'pri')}<a class="bt cheio" href="${G.conta ? '#conta' : '#inicio'}">${G.conta ? 'Ver minha conta' : 'Ir para a loja'}</a></div>`);
  if (a.fase === 'falhou') return pg(`<h1>Não deu para conferir o link</h1><p class="solto">${a.erro === 'rede' ? 'Confira a internet.' : a.erro === 'muitos' ? 'Foram muitas tentativas. Espere uma hora.' : 'Tente de novo daqui a pouco.'} O link continua valendo.</p><div class="pilha acoes"><button type="button" class="bt pri cheio" data-a="reverLink">Tentar de novo</button></div>`);
  return pg(`<h1>${a.nome ? `Entrar como ${esc(a.nome.split(/\s+/)[0])}?` : 'Entrar na sua conta?'}</h1><p class="numero">WhatsApp ${esc(a.telefone)}</p>${a.falha ? bilhete(a.falha, 'ruim', I.alerta, ' role="alert"') : ''}<div class="pilha acoes"><button type="button" class="bt pri cheio" data-a="usarLink"${ocupado === 'entrar' ? ' aria-disabled="true"' : ''}>${ocupado === 'entrar' ? 'Entrando…' : 'Entrar'}</button><button type="button" class="bt cheio" data-a="naoSouEu">Não sou eu</button></div><p class="dica solto">Ao entrar, os seus pedidos aparecem neste celular. A ${v} também vê os pedidos.</p><details class="ler"><summary>Ler sobre privacidade</summary>${privacidade()}</details>`);
}

export function telaEntrar() {
  if (acesso) return telaLink();
  if (G.conta) return telaConta();
  const v = esc(V()), d = G.dados;
  return { titulo: 'Entrar ou criar conta · ' + nomeLoja(), h: `<div class="pg">${volta('inicio', 'Loja')}<h1>Entrar na sua conta</h1>
    ${naoApagou ? bilhete(`<b>Este celular já não estava na conta. Ela não foi apagada.</b> Para apagar, entre de novo: peça à ${v} o seu link.`, 'ruim', I.alerta, ' role="alert"') : ''}
    ${saiu && !naoApagou ? bilhete('<b>Este celular saiu da conta.</b> Sua sacola e seus favoritos continuam aqui.', 'amarelo', I.alerta) : ''}
    <p class="solto">A loja não tem senha. Para entrar neste celular, peça à ${v} o seu link: ele chega no seu WhatsApp.</p>
    <div class="pilha acoes">${zapPedir(`Oi, ${V()}! Quero entrar na minha conta da loja neste celular.`, `Pedir o link à ${V()}`, 'pri')}</div>
    <h2>Criar conta</h2><p>É a sua primeira vez? Basta o nome e o WhatsApp.</p>${falha()}
    <form data-form="criar" novalidate><div class="cp"><label for="nome">Seu nome</label><input class="cx" id="nome" data-d="nome" autocomplete="name" maxlength="60" value="${esc(d.nome)}"${invalido('nome')}>${erroDe('nome')}</div>
    <div class="cp"><label for="zap">Seu WhatsApp, com DDD</label><input class="cx" id="zap" data-d="zap" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="(11) 90000-0000" value="${esc(fone(d.zap))}"${invalido('zap')}>${erroDe('zap')}</div>
    <div class="acoes"><button type="submit" class="bt cheio forte" data-a="criarConta"${ocupado === 'criar' ? ' aria-disabled="true"' : ''}>${ocupado === 'criar' ? 'Criando…' : 'Criar conta'}</button></div></form>${privacidade()}</div>` };
}

/* ---------- minha conta ---------- */
export function telaConta() {
  if (!G.conta) return telaEntrar();
  const titulo = 'Minha conta · ' + nomeLoja(), v = esc(V());
  const topo = `${volta('inicio', 'Loja')}<h1>Minha conta</h1>`;
  if (!conta) return { titulo, h: `<div class="pg">${topo}${avisoConta()}</div>` };
  const tipos = [...new Set([...(S.loja?.itens || []).map(tipoDe).filter(Boolean)])];
  const nome = rascunho ?? conta.nome;
  const perguntas = {
    sair: ['Sair deste celular?', `Seus pedidos somem deste celular. Para voltar, peça à ${v} o seu link de entrada.`, 'Sair', 'sairMesmo', 'Continuar na conta'],
    apagar: ['Apagar sua conta?', `Seu nome, gostos e favoritos somem na hora. Os pedidos saem em até 90 dias depois da última mudança neles. Se houver pagamento em aberto ou outra conta com este número, demoram mais.`, 'Apagar minha conta', 'apagarMesmo', 'Manter a conta'],
  };
  const q = perguntas[pergunta];
  return { titulo, h: `<div class="pg">${topo}
    ${listas()}
    <p class="acoes"><a class="bt cheio" href="#favoritos">${I.coracao}Seus favoritos</a></p>
    ${tipos.length ? `<h2 id="h-gostos">Do que você gosta?</h2><p class="dica">O que você marcar aparece em Para você.</p><div class="ops" role="group" aria-labelledby="h-gostos">${tipos.map((t) => { const on = conta.gostos.includes(t); return `<button type="button" class="tipo${on ? ' on' : ''}" aria-pressed="${on}" data-a="gosto" data-ref="${esc(t)}">${on ? I.certo : ''}${esc(t)}</button>`; }).join('')}</div>` : ''}
    <fieldset class="cp"><legend>Como você prefere receber?</legend><div class="opcoes">${[['retirar', 'Vou retirar'], ['entregar', 'Quero receber']].map(([k, t]) => `<label class="op"><input type="radio" name="crec" value="${k}"${conta.entrega === k ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
    <form data-form="nome" novalidate><div class="cp"><label for="cnome">Seu nome</label><input class="cx" id="cnome" autocomplete="name" maxlength="60" value="${esc(nome)}"${invalido('cnome')}>${erroDe('cnome')}</div><button type="submit" class="bt cheio junto" data-a="salvarNome"${salvando ? ' aria-disabled="true"' : ''}>${salvando ? 'Salvando…' : 'Salvar o nome'}</button></form>
    <p class="cp"><b>Seu WhatsApp</b><br>${esc(fone(conta.telefone))}</p>
    ${conta.confirmada ? '' : `<div class="outro"><p><b>Usa outro celular?</b> Peça à ${v} o seu link de entrada.</p>${zapPedir(`Oi, ${V()}! Pode me mandar o link de entrada da minha conta da loja?`, `Pedir o link à ${V()}`)}</div>`}
    <div class="fim">${q ? `<section class="pergunta" aria-labelledby="h-perg"><h2 id="h-perg" tabindex="-1">${q[0]}</h2><p>${q[1]}</p><div class="pilha acoes"><button type="button" class="bt cheio" data-a="desistirPergunta">${q[4]}</button><button type="button" class="bt cheio perigo" data-a="${q[3]}"${ocupado ? ' aria-disabled="true"' : ''}>${ocupado === 'fim' ? (pergunta === 'sair' ? 'Saindo…' : 'Apagando…') : q[2]}</button></div></section>`
    : `<div class="pilha"><button type="button" class="bt cheio" data-a="perguntar" data-ref="sair">Sair deste celular</button><button type="button" class="bt txt cheio" data-a="perguntar" data-ref="apagar">Apagar minha conta</button></div>`}</div>
    ${privacidade()}</div>` };
}

async function encerrar(metodo, caminho, aoSair, aviso) {
  if (ocupado || !conta) return;
  // nunca mexer na conta que nao e a da tela
  if (donoGuardado() !== conta.telefone) { dizer(MUDOU); return outraAba(); }
  ocupado = 'fim'; pintar();
  try {
    await fila;
    await api(`${URL_CONTA}${caminho}`, {}, metodo);
  } catch (e) {
    // sem resposta do servidor o celular continua ligado: fingir que saiu enganaria
    if (e.status !== 401) { ocupado = ''; pintar(); dizer(e.codigo === 'rede' ? 'Sem internet. Nada mudou.' : 'Não deu certo agora. Nada mudou.'); return; }
    // ja estava fora: nada foi apagado, e ela precisa saber
    if (metodo === 'DELETE') { ocupado = ''; versao++; desligar(false); naoApagou = true; ir('entrar'); return; }
  }
  ocupado = ''; versao++;
  aoSair(G.dono);
  G.dono = ''; G.favMuda = {};
  desligar(false);
  ir('inicio');
  dizer(aviso);
}
/** Os favoritos da conta saem do aparelho. */
function tirarFavoritosDe(t) {
  G.favoritos = G.favoritos.filter((r) => G.favDe[r] !== t);
  G.favDe = Object.fromEntries(Object.entries(G.favDe).filter(([, de]) => de !== t));
}

/* ---------- favoritos e sacola ---------- */
export function telaFavoritos(tile) {
  const achadas = favoritas(S.loja.itens, G.favoritos, MAX_FAVORITOS), vistas = new Set(achadas.flatMap(irmas)), fora = G.favoritos.filter((r) => !vistas.has(r) && !peca(r)).length;
  return { titulo: 'Seus favoritos · ' + nomeLoja(), h: `<div class="pg" data-onde="lista">${volta('inicio', 'Loja')}<h1>Seus favoritos</h1>
    ${achadas.length ? `<ul class="grade">${achadas.map((x) => tile(x)).join('')}</ul>` : `<div class="vazio"><p>${G.favoritos.length ? 'O que você guardou não está à venda agora.' : 'Toque no coração de uma peça para guardar aqui.'}</p><a class="bt pri" href="#inicio">Ver as peças</a></div>`}
    ${achadas.length && fora ? `<p class="dica solto">${fora === 1 ? '1 peça guardada não está' : `${fora} peças guardadas não estão`} à venda agora.</p>` : ''}
    ${G.conta ? '' : `<p class="dica solto">Os favoritos ficam neste celular. <a href="#entrar">Entrar ou criar conta</a> para guardar.</p>`}</div>` };
}

export function avisoDaSacola() {
  const a = avisoSacola;
  if (!a) return '';
  const fora = a.faltou.filter((f) => !f.da).map((f) => f.nome), pouco = a.faltou.filter((f) => f.da);
  return bilhete(a.faltou.length ? `<b>Nem tudo do pedido ${a.numero} está disponível.</b>${fora.length ? `<p>Não tem agora: ${esc(fora.join(', '))}.</p>` : ''}${pouco.map((f) => `<p>${esc(f.nome)}: só dá para pedir ${f.da}.</p>`).join('')}` : `<b>Pronto.</b> O pedido ${a.numero} está na sacola. Confira os preços de hoje.`, a.faltou.length ? 'amarelo' : '', '', ' role="status"');
}
export const esquecerAviso = () => { avisoSacola = null; };

/** Trocou de tela: perguntas e erros ficam para tras. */
export function sairDaTela(nome) { erros = {}; pergunta = ''; rascunho = null; if (nome !== 'entrar') naoApagou = false; }
export function escreveuNome(v) { rascunho = v; if (erros.cnome) { delete erros.cnome; pintar(); } }
export async function escolheuEntrega(v) {
  if (!conta) return;
  const era = conta.entrega;
  conta.entrega = v;
  const ok = await mandar(() => ({ entrega: v }));
  if (ok) { G.dados.entrega = v; salvar(); dizer('Salvo.'); }
  else if (ok === false && conta) { conta.entrega = era; dizer(NAO_SALVOU); }
  // a tela pode sair igual a de antes: pinta assim mesmo, para a marca voltar
  sujar(); pintar();
}
export async function salvarNome() {
  if (!conta || ocupado || salvando) return;
  const nome = (rascunho ?? conta.nome).trim();
  if (!nome) { erros.cnome = 'Escreva seu nome.'; pintar(); document.querySelector('#cnome')?.focus(); return; }
  rascunho = nome;
  salvando = true; pintar();
  try { await gravarNome(nome); } finally { salvando = false; pintar(); }
}
async function gravarNome(nome) {
  // antes de escrever, confere se a conta do aparelho ainda e a desta tela
  const tela = conta.telefone;
  try {
    const v = await api(`${URL_CONTA}/conta`);
    if (texto(v.telefone) !== tela) { versao++; receber(v); pintar(); return dizer(MUDOU); }
  } catch (e) {
    if (e.status === 401) { desligar(); return pintar(); }
    return dizer(NAO_SALVOU);
  }
  const ok = await mandar(() => ({ nome }));
  if (ok) { rascunho = null; G.dados.nome = nome; if (conta) conta.nome = nome; salvar(); dizer('Nome salvo.'); }
  else if (ok === false) dizer(NAO_SALVOU);
  pintar();
}

export function acoesConta({ maximo }) {
  return {
    favorito,
    criarAgora: () => criar('enviado'),
    criarConta: () => criar('entrar'),
    agoraNao: (id) => { G.semConvite.push(id); salvar(); erros = {}; pintar(); document.querySelector('#tela').focus({ preventScroll: true }); },
    usarLink, reverLink: verLink,
    naoSouEu: () => { acesso.fase = 'recusado'; acesso.codigo = ''; pintar(); document.querySelector('#tela h1')?.focus(); },
    reabrirConta: () => { falhou = false; pintar(); carregarConta(); },
    salvarNome,
    gosto: async (t) => {
      if (!conta) return;
      const tem = conta.gostos.includes(t);
      if (!tem && conta.gostos.length >= 12) return dizer('Dá para escolher até 12.');
      const sem = (l) => l.filter((g) => g !== t), gostos = conta.gostos = tem ? sem(conta.gostos) : [...conta.gostos, t];
      pintar();
      const ok = await mandar(() => ({ gostos }));
      if (ok) dizer(tem ? `${t}: desmarcado.` : `${t}: marcado.`);
      else if (ok === false && conta) { conta.gostos = tem ? [...sem(conta.gostos), t] : sem(conta.gostos); dizer(NAO_SALVOU); }
      pintar();
    },
    perguntar: (q) => { pergunta = q; pintar(); const h = document.querySelector('#h-perg'); h?.focus(); h?.parentElement.scrollIntoView({ block: 'nearest' }); },
    desistirPergunta: () => { const q = pergunta; pergunta = ''; pintar(); document.querySelector(`[data-a=perguntar][data-ref=${q}]`)?.focus(); },
    sairMesmo: () => encerrar('POST', '/conta/sair', (t) => {
      const daConta = S.idsConta;
      G.meus = G.meus.filter((m) => !daConta.has(m.id) && m.fone !== t);
      tirarFavoritosDe(t);
      G.dados = { nome: '', zap: '', entrega: '', obs: '' };
      G.ultimo = null; G.chave = G.assinatura = '';
    }, 'Você saiu da conta neste celular.'),
    apagarMesmo: () => encerrar('DELETE', '/conta', (t) => { tirarFavoritosDe(t); G.dados = { nome: '', zap: '', entrega: '', obs: '' }; }, 'Sua conta foi apagada.'),
    deNovo: (id) => {
      const p = todosPedidos().find((x) => x.id === id);
      if (!p || !S.loja?.aberta) return;
      const r = deNovo(p, G.sacola, S.loja.itens, maximo);
      if (!r.postas) return dizer(`O que estava no pedido ${p.numero} não está disponível agora.`);
      G.sacola = r.sacola; salvar();
      avisoSacola = { numero: p.numero, faltou: r.faltou };
      ir('sacola');
    },
  };
}
