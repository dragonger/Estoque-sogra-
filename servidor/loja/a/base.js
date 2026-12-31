// O que as telas dividem: formato, servidor, o que fica guardado no aparelho e a pintura.
import { desenhoDe, dentroKit } from './desenhos.js';
import { I } from './icones.js';

export const slug = location.pathname.split('/').filter(Boolean)[0] || '';
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const R = (c) => ((Number(c) || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const ID_PEDIDO = /^[0-9a-f]{32}$/;
export const MAX = 20;

/** So os digitos, sem o 55 do pais (se sobra numero inteiro: DDD 55 existe) e sem o zero antes do DDD. */
export const digitosFone = (t) => String(t ?? '').replace(/\D/g, '').replace(/^0+/, '').replace(/^55(?=0*[1-9]{2}(9\d{8}|[2-5]\d{7})$)/, '').replace(/^0+/, '');
// celular (9 e mais 8) ou fixo (2 a 5 e mais 7). Numero cortado nao passa
export const foneVale = (n) => /^[1-9]{2}(9\d{8}|[2-5]\d{7})$/.test(n);

/** Object.hasOwn nao existe em iPhone antigo. */
export const tem = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

const texto = (v) => (typeof v === 'string' ? v : '');
const inteiro = (v, padrao = 0) => (Number.isInteger(v) ? v : padrao);
const lista = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
export { texto, inteiro, lista };

/* ---------- servidor ---------- */
export async function api(caminho, corpo, metodo, parar) {
  let r, v = null;
  // AbortSignal.timeout so existe do Safari 16 em diante
  const corte = new AbortController(), cortar = () => corte.abort(), prazo = setTimeout(cortar, 20000);
  if (parar?.aborted) cortar(); else parar?.addEventListener('abort', cortar);
  try {
    try {
    r = await fetch(caminho, { method: metodo || (corpo ? 'POST' : 'GET'), headers: corpo ? { 'content-type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined, cache: 'no-store', signal: corte.signal });
    } catch { throw { codigo: 'rede' }; }
    try { v = await r.json(); } catch { /* resposta sem JSON vira erro do servidor */ }
  } finally { clearTimeout(prazo); parar?.removeEventListener('abort', cortar); }
  if (!r.ok || !v || typeof v !== 'object') throw { status: r.status, codigo: texto(v?.erro) || 'servidor', da: v?.da };
  return v;
}

/* ---------- guardado no aparelho ---------- */
const CHAVE = `loja:${slug}`;
let memoria = null;
function limpo(g) {
  const o = g && typeof g === 'object' ? g : {}, d = o.dados && typeof o.dados === 'object' ? o.dados : {};
  const zap = (v) => (/^\d{10,11}$/.test(v) ? v : '');
  // fone: o telefone do pedido. Com conta ligada, so aparecem os do numero dela
  const pedido = (p) => p && ID_PEDIDO.test(p.id) ? { id: p.id, numero: inteiro(p.numero), criado: texto(p.criado), fone: zap(p.fone) } : null;
  const ref = (r) => typeof r === 'string' && /^[pk]:.{1,60}$/.test(r);
  const mapa = (v, serve) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([r, x]) => ref(r) && serve(x)).slice(0, 200));
  return {
    sacola: lista(o.sacola).filter((l) => (l.t === 'p' || l.t === 'k') && typeof l.id === 'string' && l.id && inteiro(l.qtd) > 0).slice(0, 40)
      .map((l) => ({ t: l.t, id: l.id, qtd: Math.min(l.qtd, MAX), preco: inteiro(l.preco), nome: texto(l.nome), tipo: texto(l.tipo), desenho: texto(l.desenho) })),
    dados: { nome: texto(d.nome), zap: digitosFone(texto(d.zap)).slice(0, 20), entrega: ['retirar', 'entregar'].includes(d.entrega) ? d.entrega : '', obs: texto(d.obs).slice(0, 300) },
    meus: lista(o.meus).map(pedido).filter(Boolean).slice(0, 30),
    chave: ID_PEDIDO.test(o.chave) ? o.chave : '',
    assinatura: texto(o.assinatura),
    ultimo: pedido(o.ultimo),
    // conta: so um aviso de que este aparelho tem uma; o que vale e o cookie, que a pagina nao ve
    conta: o.conta === true,
    // o numero da ultima conta deste aparelho; sair ou apagar limpa
    dono: zap(o.dono),
    favoritos: [...new Set(Array.isArray(o.favoritos) ? o.favoritos.filter(ref) : [])].slice(-100),
    // de qual conta e cada favorito; sem dono, foi marcado por quem estava sem conta
    favDe: mapa(o.favDe, (v) => !!zap(v)),
    // coracao tocado que o servidor ainda nao confirmou: ref -> guardar (true) ou tirar (false)
    favMuda: mapa(o.favMuda, (v) => typeof v === 'boolean'),
    semConvite: (Array.isArray(o.semConvite) ? o.semConvite.filter((id) => ID_PEDIDO.test(id)) : []).slice(-30),
  };
}
function ler() {
  try { return limpo(JSON.parse(localStorage.getItem(CHAVE))); } catch { return limpo(memoria); }
}
/** Aparelho sem nada desta loja: pode ser a primeira vez, ou a memoria foi limpa e o cookie ficou. */
export const NOVO = (() => { try { return localStorage.getItem(CHAVE) === null; } catch { return false; } })();
export const G = ler();
/** O numero da conta como esta guardado agora: outra aba pode ter trocado. */
export const donoGuardado = () => { try { const v = localStorage.getItem(CHAVE); return v === null ? G.dono : JSON.parse(v).dono || ''; } catch { return G.dono; } };
/** Os pedidos deste aparelho que podem aparecer: com conta, so os do numero dela. */
export const meusVisiveis = () => (G.conta ? G.meus.filter((m) => G.dono && m.fone === G.dono) : G.meus);
export function salvar() {
  memoria = JSON.parse(JSON.stringify(G));
  try { localStorage.setItem(CHAVE, JSON.stringify(G)); } catch { /* segue na memoria */ }
}
export const reler = () => Object.assign(G, ler());
export const eChaveDaLoja = (k) => k === CHAVE;

/* ---------- desenhos e fotos ---------- */
const CAMPO = { Perfumes: 'var(--ceu)', Cremes: 'var(--agua)', Maquiagem: 'var(--coral)', Semijoias: 'var(--gema)', Joias: 'var(--cobalto)', Kits: 'var(--pistache)' };
const CORES = ['var(--ceu)', 'var(--gema)', 'var(--agua)', 'var(--coral)', 'var(--pistache)'];
const soma = (t) => [...String(t)].reduce((s, c) => s + c.charCodeAt(0), 0);
export const corTipo = (t) => (tem(CAMPO, t) ? CAMPO[t] : t ? CORES[soma(t) % CORES.length] : 'var(--pistache)');
export const corDe = (x) => (x.t === 'k' ? 'var(--pistache)' : corTipo(x.tipo));

export const fotosRuins = new Set();
const urlFoto = (hash) => (typeof hash === 'string' && /^[0-9a-f]{64}$/.test(hash) && !fotosRuins.has(hash) ? `/v1/lojas/${encodeURIComponent(slug)}/fotos/${hash}` : '');
const paraDesenho = (p) => ({ id: texto(p.id) || 'x', nome: texto(p.nome), desenho: texto(p.desenho) || 'caixa', tipo: texto(p.tipo), fotoSrc: urlFoto(p.foto) });
const svg = (d) => `<svg viewBox="0 0 120 120" aria-hidden="true">${d}</svg>`;
/** O desenho fica por baixo; a foto, quando carrega, cobre tudo. Se falhar, sobra o desenho. */
export function figura(x, lazy = true) {
  const desenho = svg(x.t === 'k' && lista(x.itens).length ? dentroKit(x.itens.map(paraDesenho)) : desenhoDe(paraDesenho(x)));
  const src = urlFoto(x.foto);
  return src ? `${desenho}<img src="${src}" data-foto="${x.foto}" alt="" width="240" height="240" decoding="async"${lazy ? ' loading="lazy"' : ''}>` : desenho;
}
// a proporcao de cada foto ja vista: a pagina da peca reserva o lugar certo antes de pintar
const proporcoes = new Map();
export const temFoto = (x) => !!urlFoto(x.foto);
export const proporcao = (x) => proporcoes.get(x.foto) || 1;
export function fotoCarregou(img) {
  img.parentElement.classList.add('com-foto');
  if (!img.naturalWidth || !img.naturalHeight || proporcoes.has(img.dataset.foto)) return;
  proporcoes.set(img.dataset.foto, +(img.naturalWidth / img.naturalHeight).toFixed(4));
  if (img.closest('.des')) pintar();
}
export const mini = (x) => `<span class="mini" style="--c:${corDe(x)}">${figura(x)}</span>`;

/* ---------- pedacos ---------- */
export const volta = (r, t = 'Voltar') => `<div class="topo"><a class="volta" href="#${r}">${I.volta}${t}</a></div>`;
export const toldo = () => `<svg class="toldo" width="100%" height="62" aria-hidden="true"><defs><pattern id="toldo" width="72" height="62" patternUnits="userSpaceOnUse"><path class="t1" d="M0 0h36v44a18 18 0 0 1-36 0z"/><path class="t2" d="M36 0h36v44a18 18 0 0 1-36 0z"/></pattern></defs><rect width="100%" height="62" fill="url(#toldo)"/></svg>`;
export const temZap = () => /^[1-9]\d{9,10}$/.test(S.loja?.whatsapp || '');
export const zapLink = (numero, msg) => `https://wa.me/${/^[1-9]\d{9,10}$/.test(numero) ? '55' + numero : ''}?text=${encodeURIComponent(msg)}`;
export const botaoZap = (numero, msg, rotulo, classe = '') => `<a class="bt cheio ${classe}" target="_blank" rel="noopener" href="${esc(zapLink(numero, msg))}">${I.zap}${esc(rotulo)}</a>`;
/** Direito de desistir (CDC, art. 49, e Decreto 7.962/2013). Para defeito os prazos sao outros: a loja nao da numero. */
export const desistir = () => `<p class="dica">Você pode desistir em até 7 dias depois de receber, e o dinheiro volta. É só falar com a ${esc(V())}${temZap() ? ' pelo WhatsApp' : ''}. Em caso de defeito, valem os prazos do Código de Defesa do Consumidor.</p>`;
export const SO_PECAS = 'O pagamento pela internet é só das peças.';
export const bilhete = (h, classe = '', icone = '', extra = '') => `<div class="bilhete ${classe}"${extra}>${icone}<div>${h}</div></div>`;

export function quando(iso) {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return '';
  const dia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((dia(new Date()) - dia(d)) / 864e5);
  return (n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })) + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
/** (11) 98765-4321. Comprido demais para ser daqui fica so em digitos: nunca cortar. */
export const fone = (t) => { const n = digitosFone(t); return n.length <= 2 || n.length > 11 ? n : `(${n.slice(0, 2)}) ` + (n.length <= 6 ? n.slice(2) : n.length <= 10 ? `${n.slice(2, 6)}-${n.slice(6)}` : `${n.slice(2, 7)}-${n.slice(7)}`); };

/** As formas cinzas de cada tela moram em pagina.html: aparecem antes deste arquivo chegar. */
// a forma da vitrine que veio na pagina: vale se o esqueleto.js nao chegou a guardar
const DE_CARA = document.querySelector('#tela [data-esq="inicio"]')?.outerHTML || '';
export const esqueleto = (nome) => document.getElementById(`esq-${nome}`)?.innerHTML || (nome === 'inicio' ? DE_CARA : '');

/* ---------- a loja que veio do servidor ---------- */
export const S = { loja: null, erroLoja: '', lidoEm: 0, falta: {}, idsConta: new Set() };
export const V = () => S.loja?.vendedora || 'vendedora';
export const nomeLoja = () => S.loja?.nome || document.querySelector('meta[property="og:title"]')?.content || 'Loja';
export const refDe = (l) => `${l.t}:${l.id}`;
export const peca = (ref) => S.loja?.itens.find((i) => refDe(i) === ref);

export async function carregarLoja() {
  try {
    const v = await api(`/v1/lojas/${encodeURIComponent(slug)}`);
    const modelo = (i) => { const id = texto(i.modelo?.id), nome = texto(i.modelo?.nome); return i.t !== 'k' && id && nome && texto(i.opcao) ? { modelo: { id, nome }, opcao: i.opcao } : {}; };
    const item = (i) => ({ t: i.t === 'k' ? 'k' : 'p', id: texto(i.id), nome: texto(i.nome), marca: texto(i.marca), tipo: texto(i.tipo), desenho: texto(i.desenho), foto: texto(i.foto), qtd: inteiro(i.qtd, 1), preco: inteiro(i.preco), resta: [1, 2, 3].includes(i.resta) ? i.resta : null, itens: lista(i.itens).map(item), detalhes: texto(i.detalhes).trim(), ...modelo(i) });
    S.loja = { nome: texto(v.nome), vendedora: texto(v.vendedora), whatsapp: texto(v.whatsapp).replace(/\D/g, ''), aberta: v.aberta === true, pagamento: v.pagamento === true, pixDireto: v.pixDireto === true, sobreRetirada: texto(v.sobreRetirada).trim(), sobreEntrega: texto(v.sobreEntrega).trim(), itens: lista(v.itens).map(item) };
    S.erroLoja = ''; S.falta = {}; S.lidoEm = Date.now();
    return true;
  } catch (e) { S.erroLoja = e.codigo; return false; }
}

/* ---------- pintura: so troca o que mudou, sem perder foco nem rolagem ---------- */
const $ = (s) => document.querySelector(s);
let tela, pe, rotas, ultimaRota = null, ultimoHtml = '', some, dito = 0, doInicio = [0, 0];
const onde = (el) => el.closest?.('[data-onde]')?.dataset.onde || '';
const chaveFoco = (el) => !el || el === document.body ? '' : (onde(el) ? `${onde(el)}|` : '') + chaveSimples(el);
const chaveSimples = (el) => el.id ? `#${el.id}` : el.dataset?.a ? `a:${el.dataset.a}:${el.dataset.ref || ''}` : el.name ? `n:${el.name}:${el.value}` : el.getAttribute?.('href') ? `h:${el.getAttribute('href')}` : el.tagName === 'H1' ? 'h1' : '';
const focaveis = () => [...document.querySelectorAll('#app a, #app button, #app input, #app textarea, #app summary, #app h1[tabindex], #app h2[tabindex]')];
const acharFoco = (k) => k && focaveis().find((el) => chaveFoco(el) === k);
/** O que a pessoa tocou fica no mesmo lugar, mesmo que algo apareca ou suma acima. */
export function semPular(el, fn) {
  const chave = chaveFoco(el), antes = el.getBoundingClientRect().top;
  fn();
  const novo = acharFoco(chave);
  if (!novo) return false;
  tela.scrollTop += novo.getBoundingClientRect().top - antes;
  novo.focus({ preventScroll: true });
  return true;
}
/** Algo chegou depois (a conta): se ela ja rolou a tela, o que esta olhando nao sai do lugar. */
export function manterLugar(fn) {
  if (!tela || tela.scrollTop < 5) return fn();
  const q = tela.getBoundingClientRect(), naTela = (l) => l.find((el) => { const c = el.getBoundingClientRect(); return tela.contains(el) && c.top >= q.top && c.top < q.bottom; });
  const todos = focaveis(), el = naTela(todos.filter((e) => e.closest('.grade') && !e.closest('[data-onde]'))) || naTela(todos);
  if (!el) return fn();
  const chave = chaveFoco(el), antes = el.getBoundingClientRect().top;
  fn();
  const novo = acharFoco(chave);
  if (novo) tela.scrollTop += novo.getBoundingClientRect().top - antes;
}
const trilhos = () => Object.fromEntries([...tela.querySelectorAll('.trilho')].map((t) => [t.parentElement.dataset.onde, t.scrollLeft]));
const rolarTrilhos = (v) => { for (const t of tela.querySelectorAll('.trilho')) t.scrollLeft = v[t.parentElement.dataset.onde] || 0; };

export function rota() {
  let h = location.hash.slice(1).split('?')[0];
  try { h = decodeURIComponent(h); } catch { h = 'nada'; }
  const i = h.indexOf('/');
  return i < 0 ? [h || 'inicio', ''] : [h.slice(0, i), h.slice(i + 1)];
}
/** Troca o conteudo sem jogar fora as fotos ja carregadas: criar outra igual faz a tela piscar. */
export function trocar(el, h) {
  const prontas = [...el.querySelectorAll('img[data-foto]')].filter((i) => i.complete && i.naturalWidth);
  el.innerHTML = h;
  for (const nova of el.querySelectorAll('img[data-foto]')) {
    const i = prontas.findIndex((p) => p.dataset.foto === nova.dataset.foto);
    if (i < 0) continue;
    nova.parentElement.classList.add('com-foto');
    nova.replaceWith(prontas.splice(i, 1)[0]);
  }
}
export function pintar() {
  const [nome, arg] = rota(), id = `${nome}/${arg}`, mesma = id === ultimaRota;
  const v = (tem(rotas, nome) ? rotas[nome] : rotas.nada)(arg);
  const html = v.h + '\u0000' + (v.pe || '');
  document.title = v.titulo;
  if (mesma && html === ultimoHtml) return;
  const f = document.activeElement, foco = mesma ? chaveFoco(f) : '', sel = foco && typeof f.selectionStart === 'number' ? [f.selectionStart, f.selectionEnd] : null;
  const topo = tela.scrollTop, peTopo = pe.scrollTop, chips = tela.querySelector('.tipos')?.scrollLeft, lados = trilhos();
  // so ao sair do inicio: a volta cai no mesmo ponto da lista
  if (!mesma && ultimaRota === 'inicio/') doInicio = [topo, chips || 0, lados];
  // o mesmo esqueleto ja na tela fica: trocar recomecaria a espera e o "demorando"
  if (v.esq && tela.querySelector(`[data-esq="${v.esq}"]`)) { if (v.topo) tela.querySelector('.topo').outerHTML = v.topo; } else trocar(tela, v.h);
  pe.innerHTML = v.pe || ''; pe.hidden = !v.pe;
  const primeira = ultimaRota === null;
  ultimaRota = id; ultimoHtml = html;
  if (mesma) {
    tela.scrollTop = topo; pe.scrollTop = peTopo;
    const t = tela.querySelector('.tipos'); if (t && chips) t.scrollLeft = chips;
    rolarTrilhos(lados);
    if (foco) {
      const ref = foco.split('|').pop().split(':').slice(2).join(':');
      if (foco === 'h1') { const h = tela.querySelector('h1'); if (h) h.tabIndex = -1; }
      const alvo = acharFoco(foco) || acharFoco(`a:mais:${ref}`) || acharFoco(`a:por:${ref}`) || tela;
      alvo.focus({ preventScroll: true });
      if (sel && alvo.setSelectionRange) try { alvo.setSelectionRange(...sel); } catch { /* alguns tipos de campo nao deixam */ }
    }
  } else {
    if (Date.now() - dito > 300) $('#recado').classList.remove('on');
    tela.scrollTop = nome === 'inicio' ? doInicio[0] : 0; pe.scrollTop = 0;
    if (nome === 'inicio') rolarTrilhos(doInicio[2] || {});
    const c = tela.querySelector('.tipos'); if (c) c.scrollLeft = doInicio[1];
    const t = tela.querySelector('h1');
    if (t && !primeira && nome !== 'inicio') { t.tabIndex = -1; t.focus({ preventScroll: true }); } else if (!primeira) tela.focus({ preventScroll: true });
  }
}
/** Quem escreveu direto num pedaco da tela avisa, para a proxima pintura conferir de novo. */
export const sujar = () => { ultimoHtml = ''; };
export const montar = (r) => { tela = $('#tela'); pe = $('#pe'); rotas = r; };
/** Outra opcao da mesma peca: nao entra no historico (voltar volta a lista) e o botao tocado fica no lugar. */
export function trocarRota(r, chave) {
  const alto = () => acharFoco(chave)?.getBoundingClientRect().top || 0, antes = alto();
  history.replaceState(null, '', '#' + r);
  ultimaRota = rota().join('/');
  $('#recado').classList.remove('on');
  pintar();
  tela.scrollTop += alto() - antes;
}
export const ir = (r) => { if (location.hash === '#' + r) pintar(); else location.hash = r; };
export function dizer(t) {
  const c = $('#recado');
  c.firstElementChild.textContent = t; c.classList.add('on'); dito = Date.now();
  clearTimeout(some); some = setTimeout(() => c.classList.remove('on'), 4000);
}
