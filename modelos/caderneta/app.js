import { semear } from '../atual/js/semear.js';
import * as N from '../atual/js/nucleo.js';
import { dados, abrir, gravar, foto, exportar, restaurar } from '../atual/js/banco.js';
import { entender } from '../atual/js/ditado.js';
import * as nativo from '../atual/js/nativo.js';

// ---------- apoio de tela ----------
const $ = (s, r = document) => r.querySelector(s);
const tela = $('#tela'), folhaEl = $('#folha'), avisoEl = $('#aviso'), barra = $('#barra'), peEl = $('#pe'), tiraEl = $('#tira');
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

class Pronto { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const val = (v) => (v == null || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Pronto ? v.s : esc(v));
const h = (t, ...v) => new Pronto(t.reduce((s, x, i) => s + val(v[i - 1]) + x));

const IC = {
  hoje: '<path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 3v18M11 8h5M11 12h5"/>',
  produtos: '<path d="M7 9h10v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2zM9 9V6h6v3M10 3h4v3M7 14h10"/>',
  clientes: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"/>',
  contas: '<path d="M5 6h8M9 2v8M15 8h5M4 14h16M7 19h10"/>',
  volta: '<path d="M15 5l-7 7 7 7"/>', frente: '<path d="M9 5l7 7-7 7"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', ok: '<path d="M4 13l5 5L20 6"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',
  codigo: '<path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4M7 8v8M10.5 8v8M14 8v8M17 8v8"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.5" r="3.5"/>',
  imagem: '<path d="M4 4h16v16H4zM4 17l5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="8.5" r="1.5"/>',
  alerta: '<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>',
  lapis: '<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const ic = (n, t = 24) => new Pronto(`<svg class="ic" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`);

/* carimbos: uma tinta chapada, contorno escuro e hachura de xilogravura */
const CORES = { p1:'#e98f7a', p2:'#4f8fb5', p3:'#d9a32b', p4:'#c4332b', p5:'#d9a32b', p6:'#d9a32b', p7:'#b5763c', p8:'#e2788a', p9:'#8fa9b5', p10:'#3f8f8a', p11:'#e0b84a', p12:'#3b5f9e', k1:'#c4463c', k2:'#2f7d5b' };
const T0 = '#14261f';
const PALETA = ['#e98f7a', '#4f8fb5', '#d9a32b', '#c4332b', '#b5763c', '#3f8f8a', '#3b5f9e', '#2f7d5b'];
function carimbo(x) {
  const tipo = x.itens ? 'kit' : N.tipoDesenho(x), n = String(x.nome || '').toLowerCase();
  const semente = [...String(x.id || n)].reduce((s, l) => s + l.charCodeAt(0), 0);
  const c = CORES[x.id] || PALETA[semente % PALETA.length];
  const o = `stroke="${T0}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
  const h = (d) => `<path d="${d}" stroke="${T0}" stroke-width="1.3" stroke-linecap="round" fill="none"/>`;
  const br = (d) => `<path d="${d}" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
  let g;
  if (tipo === 'creme' && /hidratante/.test(n)) g = `<path ${o} fill="${c}" d="M19 27c0-4 4-6 8-6h10c4 0 8 2 8 6v28c0 2-2 3-4 3H23c-2 0-4-1-4-3z"/><path ${o} fill="#fff" d="M28 21v-6h8v6M30 15V8h-9v4h9"/><path ${o} fill="#fff" d="M19 34h26v15H19z"/>${h('M24 40h16M27 44h10M40 25l3 3M40 29l3 3M40 53l3 3M37 53l5 4')}${br('M23 28v4M23 52v2')}`;
  else if (tipo === 'creme' && /facial/.test(n)) g = `<path ${o} fill="${c}" d="M11 33h42v18c0 5-4 7-9 7H20c-5 0-9-2-9-7z"/><path ${o} fill="#fff" d="M14 22h36c2 0 3 1 3 3v8H11v-8c0-2 1-3 3-3z"/>${h('M17 23v9M22 23v9M42 23v9M47 23v9M44 39l6 6M44 45l6 6M41 49l5 5')}<circle ${o} cx="30" cy="45" r="7" fill="#fff"/><path d="M33 41a5 5 0 1 0 0 8a4 4 0 0 1 0-8z" fill="${T0}"/>${br('M16 37v12')}`;
  else if (tipo === 'creme') g = `<path ${o} fill="${c}" d="M17 8h30l-4 40H21z"/><path ${o} fill="#fff" d="M21 48h22v10H21z"/>${h('M17 12h30M19 8v4M23 8v4M27 8v4M31 8v4M35 8v4M39 8v4M43 8v4M26 49v8M31 49v8M36 49v8M39 18l4 3M38 23l4 3M38 28l3 3')}<path ${o} fill="#fff" d="M32 21c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12z"/>${br('M22 17l2 24')}`;
  else if (tipo === 'perfume' && /feminino/.test(n)) g = `<path ${o} fill="${c}" d="M32 22c12 0 20 9 20 19s-9 17-20 17-20-7-20-17 8-19 20-19z"/><path ${o} fill="#fff" d="M28 15h8v7h-8z"/><path ${o} fill="#d9a32b" d="M32 3l8 6-8 6-8-6z"/>${h('M44 34l4 5M41 38l7 8M39 43l7 8M36 48l6 6')}<path ${o} fill="#fff" d="M23 35h15v11H23z"/>${h('M26 39h9M28 42h5')}${br('M18 42c0-5 2-9 5-11')}`;
  else if (tipo === 'perfume') g = `<path ${o} fill="${c}" d="M14 24h36v32c0 1-1 2-2 2H16c-1 0-2-1-2-2z"/><path ${o} fill="#fff" d="M25 17h14v7H25z"/><path ${o} fill="#3a4a44" d="M22 6h20v11H22z"/>${h('M42 28l5 5M39 29l8 8M39 45l8 8M40 51l5 5')}<path ${o} fill="#fff" d="M20 33h18v17H20z"/>${h('M23 38h12M23 42h12M23 46h7')}${br('M18 29v24')}`;
  else if (tipo === 'colar' && /pulseira/.test(n)) g = `<ellipse cx="32" cy="27" rx="23" ry="16" fill="none" stroke="${T0}" stroke-width="6.5"/><ellipse cx="32" cy="27" rx="23" ry="16" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="5 1.5"/><path ${o} fill="#c4463c" d="M17 40c4-3 7 2 0 9-7-7-4-12 0-9z"/><circle ${o} cx="32" cy="50" r="6" fill="#fff"/><path ${o} fill="#d9a32b" d="M47 40l2 4 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z"/>`;
  else if (tipo === 'colar') g = `<path d="M9 5c2 22 14 34 23 34S53 27 55 5" fill="none" stroke="${T0}" stroke-width="5"/><path d="M9 5c2 22 14 34 23 34S53 27 55 5" fill="none" stroke="${c}" stroke-width="2.2" stroke-dasharray="4 2"/>` + (/coração/.test(n) ? `<path ${o} fill="#c4463c" d="M32 59c-9-6-13-10-13-15 0-7 10-9 13-2 3-7 13-5 13 2 0 5-4 9-13 15z"/>${br('M23 44c0-2 2-4 4-3')}${h('M38 50l4-4M35 54l6-6')}` : `<path ${o} fill="#fff" d="M32 39l11 9-11 13-11-13z"/><path ${o} fill="#cfe6f5" d="M26 48l6-5 6 5-6 8z"/>${h('M10 46l5 2M54 46l-5 2M12 57l5-3M52 57l-5-3')}`);
  else if (tipo === 'brinco') g = `<g fill="none"><circle cx="19" cy="38" r="13" stroke="${T0}" stroke-width="9"/><circle cx="19" cy="38" r="13" stroke="${c}" stroke-width="4.5"/><circle cx="45" cy="38" r="13" stroke="${T0}" stroke-width="9"/><circle cx="45" cy="38" r="13" stroke="${c}" stroke-width="4.5"/></g><path ${o} fill="none" d="M19 25V13c0-6 8-6 8 0M45 25V13c0-6 8-6 8 0"/>${br('M10.5 35c1-4 3-6 5-7M36.5 35c1-4 3-6 5-7')}${h('M8 58h22M34 58h22')}`;
  else if (tipo === 'anel') g = `<circle cx="32" cy="41" r="17" fill="none" stroke="${T0}" stroke-width="10"/><circle cx="32" cy="41" r="17" fill="none" stroke="${c}" stroke-width="5.5"/><path ${o} fill="#cfe6f5" d="M24 14l5-7h6l5 7-8 11z"/>${h('M24 14h16M29 7l-1 7 4 11 4-11-1-7M13 9l5 3M51 9l-5 3M11 18h6M53 18h-6')}${br('M20 37c1-4 3-6 6-8')}`;
  else if (tipo === 'batom' && /rímel/.test(n)) g = `<g transform="rotate(20 32 32)"><path ${o} fill="${c}" d="M15 26h15v32H15z"/><path ${o} fill="#fff" d="M17 19h11v7H17z"/><path ${o} fill="${c}" d="M39 4h11v24H39z"/><path ${o} fill="none" d="M44.5 28v26"/>${h('M39 34l11 3M39 39l11 3M39 44l11 3M39 49l11 3M26 30v24')}${br('M19 31v12M43 8v12')}</g>`;
  else if (tipo === 'batom') g = `<path ${o} fill="${c}" d="M24 30V16l16-10v24z"/><path ${o} fill="#d9a32b" d="M21 30h22v9H21z"/><path ${o} fill="#3a4a44" d="M18 39h28v19H18z"/>${h('M26 30v9M31 30v9M36 9v19M33 11v18')}${br('M23 43v11M28 19v8')}`;
  else if (tipo === 'caixa') g = `<path ${o} fill="${c}" d="M11 22l21-11 21 11v27L32 60 11 49z"/><path ${o} fill="#fff" d="M11 22l21 11 21-11-21-11z"/>${h('M32 33v27M44 34l6 8M40 40l8 11')}${br('M16 31v14')}`;
  else g = `<path ${o} fill="${c}" d="M10 28h44v30H10z"/><path ${o} fill="${c}" d="M7 19h50v11H7z"/><path ${o} fill="#fff" d="M27 19h10v39H27z"/><path ${o} fill="#fff" d="M32 19C25 2 9 8 17 16c3 3 9 3 15 3zM32 19C39 2 55 8 47 16c-3 3-9 3-15 3z"/>${h('M41 34l12 12M41 42l12 12M46 31l7 7M13 34v18M17 34v10M7 30h50')}`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${g}${h('M10 60h44M18 62.5h20')}</svg>`;
}
let tempoAviso;
function avisar(t) {
  avisoEl.textContent = t;
  avisoEl.classList.add('ve');
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => { avisoEl.classList.remove('ve'); avisoEl.textContent = ''; }, 4200);
}

// A tela e redesenhada inteira; isto devolve o foco ao mesmo controle (teclado e TalkBack).
const areas = () => [tela, peEl];
const marcaDoFoco = () => { const e = document.activeElement; return e && areas().some((a) => a.contains(e)) ? { ...e.dataset, idEl: e.id } : null; };
function focar(m) {
  if (!m || (!m.idEl && !m.a && !m.ir && !m.k)) return;
  const e = areas().flatMap((a) => [...a.querySelectorAll('button,input,select,textarea')]).find((x) => (m.idEl ? x.id === m.idEl : ['a', 'ir', 'k', 'd', 'id', 'c', 't'].every((k) => x.dataset[k] === m[k])));
  e?.focus({ preventScroll: true });
}
addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharFolha?.(null); });
function apontar(seletor, texto) {
  avisar(texto);
  const e = tela.querySelector(seletor);
  if (!e) return;
  tela.querySelectorAll('.errado').forEach((x) => x.classList.remove('errado'));
  e.classList.add('errado');
  e.scrollIntoView({ block: 'center' });
}

// Folha que sobe de baixo. Devolve o valor escolhido, ou null se fechou.
let fecharFolha = null;
const travar = (sim) => { tela.inert = barra.inert = peEl.inert = tiraEl.inert = sim; document.documentElement.classList.toggle('travado', sim); };
// a folha que sai vira um retrato sem toque, para nao atrasar o proximo
function descer() {
  if (semMovimento.matches || !folhaEl.firstElementChild) return;
  const s = folhaEl.cloneNode(true);
  s.removeAttribute('id');
  s.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  s.classList.add('saindo');
  s.inert = true;
  document.body.append(s);
  setTimeout(() => s.remove(), 190);
}
function folha(conteudo, ligar) {
  fecharFolha?.(null);
  const antes = marcaDoFoco();
  return new Promise((ok) => {
    folhaEl.innerHTML = `<div class="gaveta" role="dialog" aria-modal="true" aria-labelledby="tituloFolha" tabindex="-1">${conteudo}</div>`;
    $('h2', folhaEl)?.setAttribute('id', 'tituloFolha');
    travar(true);
    folhaEl.hidden = false;
    avisoEl.classList.remove('ve');
    const fim = (v) => { if (fecharFolha !== fim) return; fecharFolha = null; descer(); folhaEl.hidden = true; folhaEl.innerHTML = ''; travar(false); focar(antes); ok(v); };
    fecharFolha = fim;
    folhaEl.onclick = (e) => {
      if (e.target === folhaEl) return fim(null);
      const b = e.target.closest('[data-v]');
      if (b) fim(b.dataset.v || null);
    };
    folhaEl.firstElementChild.focus({ preventScroll: true });
    ligar?.(folhaEl.firstElementChild, fim);
  });
}
const perguntar = (titulo, texto, sim, nao = 'Voltar', classe = '') =>
  folha(h`<h2>${titulo}</h2><p>${texto}</p><div class="pilha"><button class="btn forte ${classe}" data-v="sim">${sim}</button><button class="btn" data-v="">${nao}</button></div>`)
    .then((v) => v === 'sim');

const produto = (id) => dados.produtos.get(id);
const cliente = (id) => dados.clientes.get(id);
const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
const produtos = () => [...dados.produtos.values()].sort(porNome);
const kit = (id) => dados.kits.get(id);
const kits = () => [...dados.kits.values()].sort(porNome);
const dentro = (k) => k.itens.filter((i) => produto(i.produtoId));
const conteudoKit = (k) => dentro(k).map((i) => `${i.qtd}\u00a0${produto(i.produtoId).nome}`).join(', '); // numero nao se separa do nome
const nomeLinha = (l) => (l.itens && !/^kit\b/i.test(l.nome) ? 'Kit ' + l.nome : l.nome);
const clientes = () => [...dados.clientes.values()].sort(porNome);
const comCodigo = (c) => produtos().filter((p) => p.codigos?.includes(c));
const dataHora = (d) => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const pecas = (n) => `${n} ${n === 1 ? 'peça' : 'peças'}`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const data = (d, o) => new Date(d).toLocaleDateString('pt-BR', o);
const outroAno = (d) => new Date(d).getFullYear() !== new Date().getFullYear();
const diaCurto = (d) => data(d, { day: '2-digit', month: '2-digit', year: outroAno(d) ? '2-digit' : undefined });
function diaNome(d) {
  const ontem = new Date();
  ontem.setDate(ontem.getDate() - 1);
  if (new Date(d).toDateString() === new Date().toDateString()) return 'Hoje';
  if (new Date(d).toDateString() === ontem.toDateString()) return 'Ontem';
  return maiuscula(data(d, { weekday: 'long', day: 'numeric', month: 'long', year: outroAno(d) ? 'numeric' : undefined }));
}

const vai = (r) => { if (location.hash === '#/' + r) desenhar(); else location.hash = '#/' + r; };
const troca = (r) => { history.replaceState(null, '', '#/' + r); desenhar(); };
window.voltarApp = () => {
  if (fecharFolha) { fecharFolha(null); return true; }
  if (['', '#/', '#/inicio'].includes(location.hash)) return false;
  voltar();
  return true;
};
const TELAS_BASE = ['inicio', 'produtos', 'clientes', 'contas'];
function voltar() {
  const [r] = location.hash.slice(2).split('/');
  if (TELAS_BASE.includes(r)) troca('inicio');
  else if (history.length > 1) history.back();
  else troca('inicio');
}

const mini = (p) => new Pronto(p.temFoto ? `<img class="mini" data-foto="${esc(p.id)}" alt="">` : `<span class="mini">${carimbo(p)}</span>`);
// o que vale dizer sobre o estoque de um produto
function situacao(p) {
  const n = N.estoque(p), v = N.avisos([p]).vencendo[0];
  return h`${!n ? h`<span class="alerta">Acabou</span>` : p.minimo > 0 && n <= p.minimo ? h`<span class="alerta">Só tem ${n}, está acabando</span>` : h`<span class="suave">Tem ${n}</span>`}${v ? h`<span class="alerta">${v.dias < 0 ? 'Venceu em' : 'Vence em'} ${mesExtenso(v.validade)}</span>` : ''}`;
}
const linhaProduto = (p, atr = 'data-ir="produto/' + p.id + '"') => h`<button class="linha" ${new Pronto(atr)}>${mini(p)}<span class="meio"><span class="nome">${p.nome}</span>${situacao(p)}</span><span class="fim">${p.preco != null ? N.dinheiro(p.preco) : 'Sem preço'}</span></button>`;
const miniKit = (k) => new Pronto(`<span class="mini">${carimbo(k || { id: '', nome: '', itens: [] })}</span>`);
const linhaKit = (k, atr = 'data-ir="kit/' + k.id + '"') => {
  const preco = N.precoKit(k, produto), da = N.disponivelKit(k, produto);
  return h`<button class="linha" ${new Pronto(atr)}>${miniKit(k)}<span class="meio"><span class="nome">${k.nome}</span><span class="suave">${plural(dentro(k).reduce((s, i) => s + i.qtd, 0), 'produto', 'produtos')}</span><span class="${da ? 'suave' : 'alerta'}">Dá para montar ${da}</span></span><span class="fim">${preco != null ? N.dinheiro(preco) : 'Sem preço'}</span></button>`;
};

async function carregarFotos(raiz) {
  for (const i of raiz.querySelectorAll('img[data-foto]')) {
    const f = await foto(i.dataset.foto);
    if (f) i.src = f;
  }
}

function filtrar(lista, texto, campos) {
  const t = N.semAcento(texto).split(/\s+/).filter(Boolean);
  return t.length ? lista.filter((x) => { const c = N.semAcento(campos(x)); return t.every((p) => c.includes(p)); }) : lista;
}
const camposProduto = (p) => [p.nome, p.marca, p.categoria, ...(p.codigos || []), ...(p.apelidos || [])].join(' ');
const camposKit = (k) => [k.nome, ...(k.apelidos || []), ...dentro(k).map((i) => produto(i.produtoId).nome)].join(' ');
// ---------- movimentacao em andamento (guardada, para nao perder se o app fechar) ----------
const VAZIO = () => ({ tipo: 'saida', motivo: 'venda', clienteId: null, clienteNovo: null, itens: [] });
let rasc = VAZIO();
try { rasc = { ...VAZIO(), ...JSON.parse(localStorage.rascunho || '{}') }; } catch { /* rascunho estragado: comeca vazio */ }
const guardarRasc = () => { localStorage.rascunho = JSON.stringify(rasc); };
// devolucao de cliente devolve o preco de venda; as outras entradas valem o custo
const valorPadrao = (p) => (['venda', 'devolucao_cliente'].includes(rasc.motivo) ? p.preco : rasc.tipo === 'entrada' ? p.custo : null) ?? null;
const valorKit = (k) => (['venda', 'devolucao_cliente'].includes(rasc.motivo) ? N.precoKit(k, produto) : null);
function porItem(p, qtd = 1, valor = null) {
  const igual = rasc.itens.find((i) => i.produtoId === p.id && !i.validade && valor == null);
  if (igual) igual.qtd += qtd;
  else rasc.itens.push({ produtoId: p.id, qtd, valor: valor ?? valorPadrao(p), validade: null });
  guardarRasc();
}
// troca o item de kit pelos produtos soltos (Mudar produtos, e sempre na compra: reposicao e por produto)
function separarKit(item) {
  rasc.itens.splice(rasc.itens.indexOf(item), 1);
  for (const x of dentro(kit(item.kitId))) porItem(produto(x.produtoId), x.qtd * item.qtd);
  guardarRasc();
}
const separarNaCompra = () => { if (rasc.motivo === 'compra') rasc.itens.filter((i) => i.kitId && kit(i.kitId)).forEach(separarKit); };
function porKit(k, qtd = 1) {
  const igual = rasc.itens.find((i) => i.kitId === k.id && !i.valorDito);
  if (igual) igual.qtd += qtd;
  else rasc.itens.push({ kitId: k.id, qtd, valor: valorKit(k) });
  separarNaCompra();
  guardarRasc();
}
const porEscolha = (x) => (kit(x.id) ? porKit(x) : porItem(x));
// um kit apagado nao pode ficar no rascunho
function limparRasc() {
  const antes = rasc.itens.length;
  rasc.itens = rasc.itens.filter((i) => !i.kitId || kit(i.kitId));
  if (rasc.itens.length !== antes) guardarRasc();
}
function mudarMotivo(m) {
  rasc.motivo = m;
  rasc.tipo = N.MOTIVOS[m].tipo;
  for (const i of rasc.itens) {
    if (i.valorDito) continue;
    if (i.kitId) { if (kit(i.kitId)) i.valor = valorKit(kit(i.kitId)); } else if (produto(i.produtoId)) i.valor = valorPadrao(produto(i.produtoId));
  }
  if (!['venda', 'devolucao_cliente'].includes(m)) rasc.clienteId = rasc.clienteNovo = null;
  separarNaCompra();
  guardarRasc();
}

// ---------- escanear ----------
const CAMERA_BLOQUEADA = 'A câmera está bloqueada. Libere em Configurações › Aplicativos › Meu Estoque › Permissões.';
async function lerCodigo() {
  let c;
  try { c = await nativo.escanear(); } catch (e) {
    avisar(e.message === 'permissao' ? CAMERA_BLOQUEADA : 'Não consegui abrir a câmera.');
    c = undefined;
  }
  if (c === undefined) c = await folha(h`<h2>Digite o código</h2><form><input class="campo" name="c" inputmode="numeric" autocomplete="off" aria-label="Código de barras"><p></p><button class="btn">Continuar</button></form>`,
    (el, fim) => { $('form', el).onsubmit = (e) => { e.preventDefault(); fim(e.target.c.value.trim() || null); }; $('input', el).focus(); });
  return c ? N.normalizarCodigo(c) : null;
}
// codigo -> produto. Etiqueta de joia pode repetir o codigo em pecas diferentes: nesse caso pergunta.
async function produtoDoCodigo(c) {
  const achados = comCodigo(c);
  if (achados.length === 1) return achados[0];
  if (achados.length > 1) {
    const id = await folha(h`<h2>Qual destes?</h2><p>Esse código está em mais de um produto.</p><div class="lista">${achados.map((p) => linhaProduto(p, `data-v="${p.id}"`))}</div>`, carregarFotos);
    return id ? produto(id) : null;
  }
  const v = await folha(h`<h2>Produto ainda não cadastrado</h2><p class="suave">Código ${c}</p><div class="pilha"><button class="btn" data-v="novo">Cadastrar este produto</button><button class="btn sec" data-v="ligar">É um produto que já tenho</button></div>`);
  if (v === 'novo') { vai('novo/' + encodeURIComponent(c)); return null; }
  if (v === 'ligar') {
    const p = await escolherProduto('De qual produto é este código?');
    if (!p) return null;
    const novo = { ...p, codigos: [...(p.codigos || []), c] };
    await gravar({ produtos: [novo] });
    avisar('Código guardado neste produto.');
    return novo;
  }
  return null;
}

function escolherProduto(titulo, comKits) {
  return folha(h`<h2>${titulo}</h2><input class="campo busca" type="search" placeholder="Nome, marca ou código" aria-label="Buscar produto"><div class="lista"></div>`, (el, fim) => {
    const pinta = () => {
      const busca = $('input', el).value;
      const l = [...(comKits ? filtrar(kits(), busca, camposKit) : []), ...filtrar(produtos(), busca, camposProduto)].slice(0, 60);
      $('.lista', el).innerHTML = l.length ? l.map((x) => (kit(x.id) ? linhaKit : linhaProduto)(x, `data-v="${x.id}"`)).join('') : '<p class="vazio">Nenhum produto com esse nome.</p>';
      carregarFotos(el);
    };
    $('input', el).oninput = pinta;
    pinta();
  }).then((id) => (id ? produto(id) || kit(id) : null));
}
async function escolherCliente() {
  const v = await folha(h`<h2>Quem é o cliente?</h2><input class="campo busca" type="search" placeholder="Nome do cliente" aria-label="Buscar cliente"><div class="lista"></div>`, (el) => {
    const pinta = () => {
      const t = $('input', el).value.trim();
      const l = filtrar(clientes(), t, (c) => c.nome).slice(0, 60);
      const existe = l.some((c) => N.semAcento(c.nome) === N.semAcento(t));
      $('.lista', el).innerHTML = l.map((c) => h`<button class="linha" data-v="id:${c.id}"><span class="mini">${letra(c.nome)}</span><span class="nome">${c.nome}</span></button>`).join('')
        + (t && !existe ? h`<button class="linha" data-v="novo:${t}"><span class="mini">+</span><span class="nome">Cadastrar “${t}”</span></button>` : '')
        || '<p class="vazio">Escreva o nome para cadastrar o primeiro cliente.</p>';
    };
    $('input', el).oninput = pinta;
    pinta();
  });
  if (!v) return false;
  if (v.startsWith('id:')) { rasc.clienteId = v.slice(3); rasc.clienteNovo = null; } else { rasc.clienteNovo = { nome: v.slice(5), opcoes: [] }; rasc.clienteId = null; }
  guardarRasc();
  return true;
}

const mesExtenso = (v) => new Date(+v.slice(0, 4), +v.slice(5, 7) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const letra = (n) => esc(n.trim().charAt(0).toUpperCase());
const primeiroNome = (n) => n.trim().split(' ')[0];
const curtoNome = (n) => (n.length > 22 ? primeiroNome(n) : n);

// ---------- pecas de tela ----------
const voltarBtn = h`<button class="voltar" data-a="voltar">${ic('volta')}Voltar</button>`;
const cab = (titulo, sub = '', extra = '', volta = true) => h`${volta ? voltarBtn : ''}<h1>${titulo}</h1>${sub ? h`<p class="sub">${sub}</p>` : ''}${extra}`;
const passos = (n) => h`<div class="passos" aria-hidden="true">${[1, 2, 3].map((i) => h`<i class="${i <= n ? 'on' : ''}"></i>`)}</div>`;
const alterna = (acao, l, atual) => h`<div class="troca">${l.map(([k, n]) => h`<button aria-pressed="${String(k === atual)}" data-a="${acao}" data-c="${k}">${n}</button>`)}</div>`;
const fichas = (acao, l, atual) => h`<div class="filtros">${l.map(([k, n]) => h`<button aria-pressed="${String(k === atual)}" data-a="${acao}" data-c="${k}">${n}</button>`)}</div>`;
const secao = (t) => h`<h2 class="secao">${t}</h2>`;
const somaLinha = (rot, v, id = '') => h`<div class="soma"><div><b>${rot}</b><span class="val" id="${id}">${v}</span></div></div>`;
const dl = (l) => h`<dl>${l.filter(Boolean).map(([n, v, c = '']) => h`<div><dt>${n}</dt><dd class="${c}">${v}</dd></div>`)}</dl>`;
const ligacao = (rot, attrs, cls = '') => h`<button class="link ${cls}" ${new Pronto(attrs)}>${rot}</button>`;
const busca = (id, ph, rot, valor) => h`<div class="busca">${ic('lupa')}<input id="${id}" type="search" placeholder="${ph}" aria-label="${rot}" value="${valor}"></div>`;
const vazio = (t) => h`<p class="vazio">${t}</p>`;

// carimbo do primeiro produto (ou kit) de uma movimentacao
function miniOp(o) {
  const l = N.linhasOperacao(o)[0];
  if (l.itens) return miniKit({ id: o.kits?.[o.itens[0].kit]?.id || '', nome: l.nome, itens: [] });
  return mini(produto(o.itens[0].produtoId) || { id: o.itens[0].produtoId, nome: l.nome });
}
// uma anotacao na pauta
function anotacao(o, { cls = '', semNome = false, hora = false, dentroKit = false } = {}) {
  const linhas = N.linhasOperacao(o), v = N.totalOperacao(o), pecasOp = o.itens.reduce((s, i) => s + i.qtd, 0);
  const texto = linhas.map((l) => `${l.qtd > 1 ? l.qtd + ' × ' : ''}${nomeLinha(l)}`);
  const titulo = texto.length > 3 ? `${texto.slice(0, 2).join(', ')} e mais ${texto.length - 2}` : texto.join(', ');
  const nomeMot = N.MOTIVOS[o.motivo].nome;
  const det = o.motivo === 'venda' ? (semNome ? 'venda' : o.clienteNome ? `para ${o.clienteNome}` : 'sem cliente') : nomeMot + (o.clienteNome && !semNome ? `, ${o.clienteNome}` : '');
  const valor = o.motivo === 'venda' && v ? N.dinheiro(v) : `${o.tipo === 'entrada' ? 'entrou' : 'saiu'} ${pecasOp}`;
  const kitsOp = dentroKit ? linhas.filter((l) => l.itens) : [];
  return h`<button class="anot ${cls} ${o.desfeita ? 'riscada' : ''}" data-a="verOp" data-id="${o.id}">${miniOp(o)}<span class="c"><span class="tx">${titulo}</span><span class="duas"><span class="det ${o.motivo === 'perda' ? 'alerta' : ''}">${det}${o.desfeita ? h`. <b>Desfeita</b>` : ''}${hora ? ', ' + new Date(o.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}</span><span class="val">${valor}</span></span>${kitsOp.map((l) => h`<span class="det">Dentro: ${l.itens.map((x) => `${x.qtd} ${x.nome}`).join(', ')}</span>`)}</span></button>`;
}
const vendidoEm = (ops) => ops.filter((o) => o.motivo === 'venda' && !o.desfeita).reduce((s, o) => s + N.totalOperacao(o), 0);

// ---------- estado da anotacao guardada e da venda em passos ----------
let recem = null, animarRecem = false, tempoTira; // movimentacao acabada de guardar
let perguntado = false; // ja respondeu "Para quem?"
function anotada(op) {
  recem = op.id;
  animarRecem = true;
  perguntado = false;
  clearTimeout(tempoTira);
  tempoTira = setTimeout(() => { tiraEl.innerHTML = ''; }, 12000);
}

const T = {};

// ---------- hoje ----------
T.inicio = () => {
  const ps = produtos(), a = N.avisos(ps), agora = new Date();
  const ult = dados.config.ultimoBackup;
  const dias = ult ? Math.floor((Date.now() - new Date(ult)) / 864e5) : null;
  const ops = dados.operacoes.filter((o) => new Date(o.data).toDateString() === agora.toDateString() && o.motivo !== 'cadastro' && !(o.id !== recem && o.motivo === 'ajuste_mais')).reverse();
  const nova = ops.find((o) => o.id === recem);
  if (nova) ops.push(...ops.splice(ops.indexOf(nova), 1));
  const nAv = [a.baixos.length && plural(a.baixos.length, 'produto acabando', 'produtos acabando'), a.vencendo.length && `${a.vencendo.length} vencendo ou ${a.vencendo.length === 1 ? 'vencido' : 'vencidos'}`].filter(Boolean).join(', ');
  const rascNome = rasc.motivo === 'compra' ? 'Chegada não terminada' : rasc.motivo === 'venda' ? 'Venda não terminada' : 'Anotação não terminada';
  const recado = (atr, icone, corpo, cls = '') => h`<button class="bilhete ${cls}" ${new Pronto(atr)}>${ic(icone)}<span>${corpo}</span>${ic('frente', 20)}</button>`;
  const dia = data(agora, { weekday: 'long' });
  return {
    aba: 'inicio',
    capa: h`<div class="linha-capa"><h1>${maiuscula(dia)},<br>${data(agora, { day: 'numeric', month: 'long' })}</h1><button class="seta" data-a="ontem" aria-label="Ver o dia de ontem">${ic('volta', 20)}Ontem</button></div>`,
    meio: h`${!nova && rasc.itens.length ? recado('data-ir="movimento"', 'lapis', h`<b>${rascNome}</b><br>${plural(rasc.itens.length, 'item', 'itens')}. Toque para continuar.`) : ''}
      ${!nova && nAv ? recado('data-ir="avisos"', 'alerta', nAv, 'urgente') : ''}
      ${!nova && ps.length && (dias == null || dias >= 7) ? recado('data-ir="mais"', 'alerta', dias == null ? 'Faça a primeira cópia de segurança' : `Faça uma cópia: já são ${dias} dias`) : ''}
      <div class="folha dia">${ops.length ? ops.map((o) => anotacao(o, { cls: o === nova && animarRecem ? 'nova escreve' : o === nova ? 'nova' : '' })) : h`<p class="cabeca">Nada anotado hoje ainda.</p>`}${somaLinha('Soma de hoje', N.dinheiro(vendidoEm(ops)), 'somaHoje')}</div>
      <div class="bloco depoisSoma"><button class="link" data-ir="historico">Ver dias anteriores</button>${nova && !nova.desfeita ? h`<svg class="carimbo-ok ${animarRecem ? 'bate' : ''}" viewBox="0 0 120 120" role="img" aria-label="Anotado"><g fill="none" stroke="#1c6b4a"><circle cx="60" cy="60" r="56" stroke-width="4"/><circle cx="60" cy="60" r="48" stroke-width="1.5"/><path d="M42 44l13 13 25-28" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g><text x="60" y="87" text-anchor="middle" font-family="Bitter,serif" font-weight="800" font-size="21" fill="#1c6b4a">Anotado</text></svg>` : ''}</div>`,
    pe: h`<button class="btn forte" data-a="novaVenda">${ic('lapis')}Anotar venda</button><div class="par"><button class="btn" data-a="chegou">Chegou mercadoria</button><button class="btn" data-ir="mais">Outras anotações</button></div>`,
  };
};
T.inicio.depois = () => {
  const op = recem && dados.operacoes.find((o) => o.id === recem);
  if (!op || op.desfeita) { tiraEl.innerHTML = ''; return; }
  if (!animarRecem && !tiraEl.innerHTML) return;
  const novaHoje = animarRecem;
  animarRecem = false;
  const v = N.totalOperacao(op);
  const texto = op.motivo === 'venda' ? h`Venda de <b>${N.dinheiro(v)}</b> anotada${op.clienteNome ? ' para ' + primeiroNome(op.clienteNome) : ''}.` : op.motivo === 'compra' ? 'Entrada salva.' : 'Movimentação salva.';
  tiraEl.innerHTML = h`<div class="tira"><span>${texto}</span><button data-a="desfazerRecem">Desfazer</button></div>`;
  // a linha nova, a soma e o carimbo precisam aparecer acima da tira
  if (novaHoje) requestAnimationFrame(() => {
    const c = $('.carimbo-ok');
    if (!c) return;
    const sobra = c.getBoundingClientRect().bottom - (innerHeight - peEl.offsetHeight - barra.offsetHeight - tiraEl.firstElementChild?.offsetHeight - 8);
    if (sobra > 0) scrollBy(0, Math.min(sobra, $('.anot.nova').getBoundingClientRect().top - 8));
  });
};
T.inicio.sair = () => { tiraEl.innerHTML = ''; recem = null; };

// ---------- venda, passo 1 ----------
let buscaVenda = '';
const noRasc = (id) => rasc.itens.filter((i) => (i.kitId || i.produtoId) === id).reduce((s, i) => s + i.qtd, 0);
const totalRasc = () => rasc.itens.reduce((s, i) => s + (i.valor || 0) * i.qtd, 0);
const pecasRasc = () => rasc.itens.reduce((s, i) => s + i.qtd, 0);
const passo = (q, attrs) => h`<div class="passo"><button type="button" data-a="menos" ${new Pronto(attrs)} aria-label="Tirar um">${ic('menos')}</button><output>${q}</output><button type="button" data-a="mais" ${new Pronto(attrs)} aria-label="Pôr mais um">${ic('mais')}</button></div>`;
function ficha(x) {
  const ek = !!x.itens, q = noRasc(x.id), preco = ek ? N.precoKit(x, produto) : x.preco;
  const n = ek ? N.disponivelKit(x, produto) : N.estoque(x);
  return h`<div class="prod${q ? ' sel' : ''}" data-p="${x.id}"><button class="toca" data-a="pegar" data-id="${x.id}">${ek ? miniKit(x) : mini(x)}<b>${x.nome}</b><span class="val">${preco != null ? N.dinheiro(preco) : 'Sem preço'}</span><small class="${n <= (ek ? 0 : 1) || q > n ? 'alerta' : ''}">${ek ? (n ? 'Dá para montar ' + n : 'Falta produto') : n === 1 ? 'Só tem 1' : n ? 'Tem ' + n : 'Acabou'}</small></button>${q ? passo(q, `data-id="${x.id}"`) : ''}</div>`;
}
function gradesVenda() {
  const ps = produtos(), grade = (l) => h`<div class="grade">${l.map(ficha)}</div>`;
  if (buscaVenda.trim()) {
    const l = [...filtrar(kits(), buscaVenda, camposKit), ...filtrar(ps, buscaVenda, camposProduto)];
    return l.length ? grade(l) : vazio('Nenhum produto com esse nome.');
  }
  const saem = N.painel(ps, clientes(), dados.operacoes, { tipo: 'tudo' }).produtos.sort((a, b) => b.qtd - a.qtd).map((x) => produto(x.id)).filter(Boolean);
  const top = [...saem, ...ps.filter((p) => !saem.includes(p))].slice(0, 6), resto = ps.filter((p) => !top.includes(p));
  return h`${top.length ? h`${secao('Os que mais saem')}${grade(top)}` : ''}${dados.kits.size ? h`${secao('Kits')}${grade(kits())}` : ''}${resto.length ? h`${secao('Outros produtos')}${grade(resto)}` : ''}`;
}
const peVenda = () => h`<div class="total"><span id="nItens">${plural(pecasRasc(), 'item', 'itens')}</span><span class="val" id="totalVenda">${N.dinheiro(totalRasc())}</span></div><button class="btn forte" data-a="continuar">Continuar</button>`;
T.venda = () => {
  if (!rasc.itens.length) { perguntado = false; rasc.perguntarTipo = false; mudarMotivo('venda'); }
  return {
    aba: 'inicio',
    capa: cab('O que você vendeu?', 'Passo 1 de 3. Pode marcar vários.', passos(1)),
    meio: h`<div class="bloco"><div class="par"><button class="btn" data-a="scanVenda">${ic('codigo')}Escanear</button><button class="btn" data-ir="ditar">${ic('mic')}Falar</button></div>${busca('buscaVenda', 'Procurar pelo nome', 'Procurar produto', buscaVenda)}</div>
      <div id="grades">${gradesVenda()}</div>
      <div class="bloco"><button class="btn" data-ir="novo">${ic('mais')}Cadastrar produto novo</button><button class="btn" data-a="montarNaVenda">${ic('mais')}Montar um kit novo</button></div>`,
    pe: peVenda(),
  };
};
T.venda.depois = () => {
  $('#buscaVenda').oninput = (e) => { buscaVenda = e.target.value; $('#grades').innerHTML = gradesVenda(); carregarFotos(tela); };
};
// so a ficha tocada e o rodape mudam
function repintaVenda(id) {
  for (const f of tela.querySelectorAll(`.prod[data-p="${CSS.escape(id)}"]`)) {
    const foco = f.contains(document.activeElement) ? document.activeElement.dataset.a : null;
    const t = document.createElement('template');
    t.innerHTML = ficha(kit(id) || produto(id));
    const novo = t.content.firstElementChild;
    f.replaceWith(novo);
    carregarFotos(novo);
    if (foco) (novo.querySelector(`[data-a="${foco}"]`) || novo.querySelector('.toca')).focus({ preventScroll: true });
  }
  peEl.innerHTML = peVenda();
}

// o desenho do produto escolhido voa ate o total
function voar(origem) {
  const alvo = $('#totalVenda') || $('#total');
  if (!origem || !alvo || semMovimento.matches) return;
  const a = origem.getBoundingClientRect(), b = alvo.getBoundingClientRect(), v = origem.cloneNode(true);
  v.removeAttribute('data-foto');
  v.classList.add('voa');
  v.setAttribute('aria-hidden', 'true');
  Object.assign(v.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
  document.body.append(v);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  v.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: .35 }], { duration: 300, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => { v.remove(); pulsar(); };
}
function pulsar() {
  const e = $('#totalVenda') || $('#total');
  if (e && !semMovimento.matches) e.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
}

// ---------- venda, passo 2 ----------
let quemVolta = false, buscaQuem = '';
function seguir() {
  if (quemVolta) { quemVolta = false; history.back(); } else vai('movimento');
}
T.quem = () => {
  const cn = rasc.clienteNovo;
  const nome = (c) => {
    const x = comprasDeTodos().get(c.id);
    return h`<button class="nome-g" data-a="escolheu" data-id="${c.id}" aria-pressed="${String(rasc.clienteId === c.id)}"><span class="t"><b>${c.nome}</b><small>${x ? `${N.dinheiro(x.total)} em ${plural(x.compras, 'compra', 'compras')}` : 'Nenhuma compra ainda'}</small></span>${ic(rasc.clienteId === c.id ? 'ok' : 'frente')}</button>`;
  };
  return {
    aba: 'inicio',
    capa: cab('Para quem?', 'Passo 2 de 3. Toque no nome.', passos(2)),
    meio: h`${cn?.opcoes?.length ? h`<div class="bloco"><p class="alerta">Você disse “${cn.nome}”. Qual cliente é?</p></div>${cn.opcoes.filter(cliente).map((id) => nome(cliente(id)))}<div class="bloco"><button class="btn" data-a="clienteDito">Cadastrar “${cn.nome}” como nova</button></div>` : cn ? h`<div class="bloco"><p>Cliente nova: <b>${cn.nome}</b>. Será cadastrada ao guardar.</p></div>` : ''}
      ${dados.clientes.size ? h`<div class="bloco">${busca('buscaQuem', 'Nome da cliente', 'Procurar cliente', buscaQuem)}</div><div id="nomes"></div>` : h`<div class="bloco">${vazio('Nenhuma cliente ainda. Toque em “Cliente nova”.')}</div>`}`,
    pe: h`<button class="btn forte" data-a="semCliente">Sem anotar cliente</button><button class="btn" data-a="clienteNova">${ic('mais')}Cliente nova</button>`,
    nome,
  };
};
T.quem.depois = (_, q) => {
  const c = $('#buscaQuem');
  if (!c) return;
  const pinta = () => { const l = filtrar(clientes(), buscaQuem, (x) => x.nome); $('#nomes').innerHTML = l.length ? h`${l.map(q.nome)}` : vazio('Nenhuma cliente com esse nome.'); };
  c.oninput = () => { buscaQuem = c.value; pinta(); };
  pinta();
};

// ---------- venda, passo 3, e as outras movimentacoes ----------
const TITULOS = { compra: 'Chegou mercadoria', uso: 'Usei para mim', perda: 'Perdeu ou quebrou', devolucao: 'Devolvi ao fornecedor', devolucao_cliente: 'Cliente devolveu' };
const comValorAgora = () => ['venda', 'compra', 'devolucao_cliente'].includes(rasc.motivo);
const faltaEstoque = () => {
  if (rasc.tipo !== 'saida') return false;
  try { return !!N.faltas(N.abrirKits(rasc.itens.filter((i) => i.kitId ? kit(i.kitId) : produto(i.produtoId)), kit, produto).itens, produto).length; } catch { return false; }
};
const rotuloConfirmar = () => (rasc.tipo === 'entrada' ? 'Guardar entrada' : faltaEstoque() ? 'Guardar mesmo assim' : 'Guardar');
function valorDaLinha(i) { return i.valor == null ? '' : N.dinheiro(i.valor * i.qtd); }
function avisoDaLinha(i) {
  if (rasc.tipo !== 'saida') return '';
  if (i.kitId) { const da = N.disponivelKit(kit(i.kitId), produto); return i.qtd > da ? `Só dá para montar ${da}.` : ''; }
  const tem = N.estoque(produto(i.produtoId));
  return i.qtd > tem ? (tem ? `Só tem ${tem} no estoque.` : 'Acabou no estoque.') : '';
}
function itemMov(i, k, comValor) {
  const tirar = (nome) => h`<button type="button" class="link perigo" data-a="itemTirar" data-k="${k}" aria-label="Remover ${nome}">Tirar</button>`;
  const q = i.kitId ? kit(i.kitId) : null, p = q ? null : produto(i.produtoId);
  if (!q && !p) return h`<div class="anot falta item"><span class="mini">${ic('alerta', 32)}</span><div class="c"><span class="tx">${i.opcoes?.length ? 'Qual produto é?' : 'Não achei este produto'}</span><span class="det">Você disse: “${i.frase || ''}”</span>
    ${i.opcoes?.length ? h`<div class="opcoesItem">${i.opcoes.filter((id) => produto(id) || kit(id)).map((id) => (kit(id) ? linhaKit : linhaProduto)(kit(id) || produto(id), `data-a="itemEscolher" data-k="${k}" data-id="${id}"`))}</div>` : ''}
    <div class="par"><button class="btn" data-a="itemProcurar" data-k="${k}">Procurar</button><button class="btn" data-a="itemCadastrar" data-k="${k}">Cadastrar</button></div>${tirar(i.frase || 'item')}</div></div>`;
  const nome = (q || p).nome, rot = q ? 'kit R$' : rasc.motivo === 'compra' ? 'custo R$' : 'cada R$', aviso = avisoDaLinha(i);
  return h`<div class="anot item">${q ? miniKit(q) : mini(p)}<div class="c"><span class="tx">${nome}</span><span class="det">${q ? conteudoKit(q) : [p.marca, `tem ${N.estoque(p)} no estoque`].filter(Boolean).join(', ')}</span>
    <div class="ajuste"><div class="passo"><button type="button" data-a="qtd" data-k="${k}" data-d="-1" aria-label="Diminuir">${ic('menos')}</button><input data-k="${k}" class="iq" inputmode="numeric" value="${i.qtd}" aria-label="Quantidade de ${nome}"><button type="button" data-a="qtd" data-k="${k}" data-d="1" aria-label="Aumentar">${ic('mais')}</button></div>
    ${comValor ? h`<label class="preco">${rot}<input class="iv" data-k="${k}" inputmode="decimal" value="${N.dinheiroCampo(i.valor)}" placeholder="0,00" aria-label="${rot} de ${nome}"></label>` : ''}</div>
    ${rasc.tipo === 'entrada' && p ? h`<label class="preco">Validade (se tiver)<input class="ival" data-k="${k}" type="month" value="${i.validade || ''}"></label>` : ''}
    <div class="duas"><span class="alerta" data-av="${k}">${aviso}</span></div>
    <div class="duas"><span class="links">${q ? h`<button class="link" data-a="itemSeparar" data-k="${k}">Mudar produtos</button>` : ''}${tirar(nome)}</span><span class="val" data-vl="${k}">${comValor ? valorDaLinha(i) : ''}</span></div></div></div>`;
}
T.movimento = () => {
  const venda = rasc.motivo === 'venda' && !rasc.perguntarTipo;
  const motivos = Object.entries(N.MOTIVOS).filter(([, x]) => x.tipo === rasc.tipo && !x.interno);
  const comCliente = ['venda', 'devolucao_cliente'].includes(rasc.motivo);
  const comValor = comValorAgora();
  const c = cliente(rasc.clienteId), cn = rasc.clienteNovo;
  const sim = (t) => String(rasc.tipo === t && !rasc.perguntarTipo);
  const quem = !comCliente ? '' : h`<div class="cabeca quem escolheCliente"><span>${rasc.motivo === 'venda' ? 'Para' : 'De'} <b class="tx">${c?.nome || cn?.nome || 'ninguém anotado'}</b>${cn ? h`<span class="det">${cn.opcoes?.length ? 'Qual cliente é? Toque em Trocar' : 'Cliente nova: será cadastrada ao guardar'}</span>` : ''}</span><button class="link" data-a="cliente" id="bCliente">${c || cn ? 'Trocar' : 'Escolher'}</button></div>`;
  return {
    aba: 'inicio',
    capa: venda ? cab('Está certo?', 'Passo 3 de 3. Pode mudar o que quiser.', passos(3))
      : cab(rasc.perguntarTipo ? 'Entrou ou saiu?' : TITULOS[rasc.motivo], 'Confira antes de guardar.'),
    meio: h`${venda ? '' : h`<div class="bloco">${rasc.perguntarTipo ? h`<p class="alerta">Você não disse se é entrada ou saída. Escolha abaixo.</p>` : ''}<div class="troca clara escolha"><button aria-pressed="${sim('saida')}" data-a="tipo" data-t="venda">Saída</button><button aria-pressed="${sim('entrada')}" data-a="tipo" data-t="compra">Entrada</button></div><label class="rot">Motivo<select class="campo" id="motivo">${motivos.map(([k, x]) => h`<option value="${k}" ${new Pronto(k === rasc.motivo ? 'selected' : '')}>${x.nome}</option>`)}</select></label></div>`}
      <div class="folha conf">${quem}
      ${rasc.itens.length ? rasc.itens.map((i, k) => itemMov(i, k, comValor)) : h`<p class="cabeca">Adicione um produto.</p>`}
      ${comValor ? somaLinha('Total', N.dinheiro(totalRasc()), 'total') : ''}</div>
      ${venda ? h`<div class="bloco links"><button class="link" data-a="maisProduto">${ic('mais')}Mais um produto</button><button class="link perigo" data-a="descartar">Descartar</button><button class="link" data-a="naoVenda">Não foi venda?</button></div>`
      : h`<div class="bloco"><div class="par"><button class="btn" data-a="itemScan">${ic('codigo')}Escanear</button><button class="btn" data-a="itemNome">${ic('lupa')}Por nome</button>${rasc.motivo === 'compra' ? h`<button class="btn" data-ir="ditar">${ic('mic')}Falar</button>` : h`<button class="btn" data-a="itemKit">Kit</button>`}</div><div class="links"><button class="link perigo" data-a="descartar">Descartar</button></div></div>`}`,
    pe: rasc.itens.length ? h`<button class="btn forte" data-a="confirmar" id="bConfirmar">${ic('ok')}${rotuloConfirmar()}</button>` : '',
  };
};
function totalizar() {
  const t = $('#total');
  if (t) t.textContent = N.dinheiro(totalRasc());
  rasc.itens.forEach((i, k) => {
    const v = $(`[data-vl="${k}"]`), a = $(`[data-av="${k}"]`);
    if (v && comValorAgora()) v.textContent = valorDaLinha(i);
    if (a && (i.kitId || produto(i.produtoId))) a.textContent = avisoDaLinha(i);
  });
  const b = $('#bConfirmar');
  if (b) b.innerHTML = h`${ic('ok')}${rotuloConfirmar()}`;
  guardarRasc();
}
T.movimento.depois = () => {
  if ($('#motivo')) $('#motivo').onchange = (e) => { mudarMotivo(e.target.value); desenhar(true); };
  for (const c of tela.querySelectorAll('.iq')) {
    c.onfocus = () => c.select();
    c.oninput = () => { const n = parseInt(c.value.replace(/\D/g, '')); if (n > 0) { rasc.itens[c.dataset.k].qtd = Math.min(n, 99999); totalizar(); } };
    c.onblur = () => { c.value = rasc.itens[c.dataset.k]?.qtd ?? ''; };
  }
  for (const c of tela.querySelectorAll('.iv')) c.oninput = () => { const i = rasc.itens[c.dataset.k]; i.valor = N.lerDinheiro(c.value); i.valorDito = true; totalizar(); };
  for (const c of tela.querySelectorAll('.ival')) c.onchange = () => { rasc.itens[c.dataset.k].validade = c.value || null; guardarRasc(); };
};


// ---------- dias anteriores ----------
let filtroH = '', limiteH = 50;
T.historico = () => {
  const l = dados.operacoes.filter((o) => !filtroH || (filtroH === 'venda' ? o.motivo === 'venda' : o.tipo === filtroH));
  const dias = new Map();
  for (const o of l.slice(0, limiteH)) { const k = new Date(o.data).toDateString(); dias.set(k, [...(dias.get(k) || []), o]); }
  return {
    aba: 'inicio',
    capa: cab('Dias anteriores', 'Toque numa anotação para ver ou desfazer', alterna('filtroH', [['', 'Tudo'], ['venda', 'Vendas'], ['saida', 'Saídas'], ['entrada', 'Entradas']], filtroH)),
    meio: h`${l.length ? [...dias].map(([k, ops]) => {
      const total = vendidoEm(l.filter((o) => new Date(o.data).toDateString() === k));
      return h`<h2 class="secao" data-dia="${k}">${diaNome(ops[0].data)}</h2><div class="folha">${ops.map((o) => anotacao(o, { dentroKit: true }))}${total ? somaLinha('Vendido', N.dinheiro(total)) : ''}</div>`;
    }) : h`<div class="bloco">${vazio('Nada por aqui ainda.')}</div>`}${l.length > limiteH ? h`<div class="bloco"><button class="btn" data-a="maisH">Mostrar mais</button></div>` : ''}`,
  };
};

// ---------- outras anotacoes e copia de seguranca ----------
T.mais = () => {
  const op = (acao, m, nome, det, desenho, icone) => h`<button class="linha" data-a="${acao}" data-c="${m}">${new Pronto(`<span class="mini">${icone ? ic(icone, 40) : carimbo(desenho)}</span>`)}<span class="meio"><span class="nome">${nome}</span><span class="suave">${det}</span></span>${ic('frente')}</button>`;
  const d = (id, nome, itens) => ({ id, nome, itens });
  const ult = dados.config.ultimoBackup, dias = ult ? Math.floor((Date.now() - new Date(ult)) / 864e5) : null;
  return {
    aba: 'inicio',
    capa: cab('Outras anotações', 'Para o que não é venda'),
    meio: h`${secao('Saiu sem vender')}${op('anotar', 'uso', 'Usei para mim', 'Não desconta do lucro', d('p4', 'batom'))}${op('anotar', 'perda', 'Perdeu ou quebrou', 'Entra na conta como perda', d('p7', 'hidratante'))}${op('anotar', 'devolucao', 'Devolvi ao fornecedor', 'Sai do estoque', d('p2', 'perfume'))}
      ${secao('Voltou ou contei')}${op('anotar', 'devolucao_cliente', 'Cliente devolveu', 'Com o nome dela e o preço', d('p3', 'colar'))}${op('contei', '', 'Contei errado', 'Acertar a quantidade', d('p6', 'anel'))}${op('anotar', 'falar', 'Falar ou escrever', 'Diga o que aconteceu', d('', '', null), 'mic')}
      ${secao('Backup e ajuda')}<div class="bloco"><p>Seus dados ficam só neste celular. Guarde uma cópia no Google Drive ou mande para alguém da família pelo WhatsApp.</p>
      <p>Última cópia de segurança: <b>${!ult ? 'nenhuma ainda' : dias < 1 ? 'hoje' : dias === 1 ? 'há 1 dia' : `há ${dias} dias`}</b>.${ult ? h`<span class="det">${dataHora(ult)}</span>` : ''}</p>
      <button class="btn forte" data-a="backup">Fazer cópia agora</button>
      <label class="btn arquivo">Recuperar cópia<input type="file" id="arqB" class="oculto"></label>
      ${dados.config.antes ? h`<button class="btn" data-a="desfazerRestauro">Desfazer a volta</button>` : ''}
      <button class="link" data-a="ajudaVoz">Ajuda para falar sem internet</button></div>`,
  };
};
T.mais.depois = () => {
  $('#arqB').onchange = async (e) => {
    const a = e.target.files[0];
    e.target.value = '';
    if (!a) return;
    let b;
    try { b = N.validarBackup(JSON.parse(await a.text())); } catch (x) { return avisar(x instanceof SyntaxError ? 'Este arquivo não é um backup do Meu Estoque.' : x.message); }
    if (!(await perguntar('Recuperar este backup?', `Ele é de ${dataHora(b.data)} e tem ${b.produtos.length} ${b.produtos.length === 1 ? 'produto' : 'produtos'} e ${b.clientes.length} ${b.clientes.length === 1 ? 'cliente' : 'clientes'}. O que está no aplicativo agora será trocado por ele.`, 'Recuperar'))) return;
    tentar(async () => {
      const antes = await exportar();
      await gravar({ config: { antes } });
      await restaurar(b);
      rasc = VAZIO(); guardarRasc();
      avisar('Backup recuperado.');
      desenhar();
    });
  };
};


T.avisos = () => {
  const a = N.avisos(produtos());
  return {
    aba: 'inicio',
    capa: cab('Avisos', 'O que pede atenção'),
    meio: h`${a.vencendo.length ? h`${secao('Validade')}${a.vencendo.map((v) => h`<button class="linha" data-ir="produto/${v.produto.id}">${mini(v.produto)}<span class="meio"><span class="nome">${v.produto.nome}</span><span class="alerta">${v.dias < 0 ? 'Venceu em' : 'Vence em'} ${mesExtenso(v.validade)}</span></span><span class="fim">${pecas(v.qtd)}</span></button>`)}` : ''}
      ${a.baixos.length ? h`${secao('Acabando')}${a.baixos.map((p) => linhaProduto(p))}` : ''}
      ${!a.vencendo.length && !a.baixos.length ? h`<div class="bloco">${vazio('Tudo certo por aqui.')}</div>` : ''}`,
  };
};

// ---------- produtos ----------
let filtroP = { t: '', c: '', kits: false };
T.produtos = () => {
  const cats = [...new Set(produtos().map((p) => p.categoria).filter(Boolean))].sort();
  if (filtroP.c && !cats.includes(filtroP.c)) filtroP.c = '';
  const k = filtroP.kits;
  return {
    aba: 'produtos',
    capa: cab('Produtos', k ? plural(dados.kits.size, 'kit montado', 'kits montados') : `${plural(dados.produtos.size, 'produto', 'produtos')} no seu estoque`, alterna('verKits', [['', 'Produtos'], ['k', 'Kits']], k ? 'k' : ''), false),
    meio: h`<div class="bloco">${busca('busca', k ? 'Nome do kit' : 'Nome, marca ou código', k ? 'Procurar kit' : 'Procurar produto', filtroP.t)}${!k && cats.length ? fichas('cat', [['', 'Todos'], ...cats.map((c) => [c, c])], filtroP.c) : ''}</div><div id="res" class="lista"></div>`,
    pe: k ? h`<button class="btn forte" data-ir="kitEditar/novo">${ic('mais')}Montar um kit</button>`
      : h`<div class="par"><button class="btn forte maior" data-ir="novo">${ic('mais')}Cadastrar</button><button class="btn" data-a="escanear">${ic('codigo')}Escanear</button></div>`,
  };
};
T.produtos.depois = () => {
  const pinta = () => {
    const l = filtroP.kits ? filtrar(kits(), filtroP.t, camposKit).map((x) => linhaKit(x))
      : filtrar(produtos().filter((p) => !filtroP.c || p.categoria === filtroP.c), filtroP.t, camposProduto).map((p) => linhaProduto(p));
    $('#res').innerHTML = l.length ? h`${l}` : h`<div class="bloco">${vazio(filtroP.kits ? (dados.kits.size ? 'Nenhum kit encontrado.' : 'Nenhum kit ainda.') : dados.produtos.size ? 'Nenhum produto encontrado.' : 'Nenhum produto ainda. Toque em “Cadastrar”.')}</div>`;
    carregarFotos(tela);
  };
  $('#busca').oninput = (e) => { filtroP.t = e.target.value; pinta(); };
  pinta();
};

const sumiu = () => ({ aba: 'produtos', capa: cab('Não encontrado'), meio: h`<div class="bloco"><p>Este registro foi apagado.</p></div>` });
T.produto = (id) => {
  const p = produto(id);
  if (!p) return sumiu();
  const ops = dados.operacoes.filter((o) => o.itens.some((i) => i.produtoId === id)).slice(0, 10);
  const n = N.estoque(p);
  return {
    aba: 'produtos',
    capa: cab(p.nome, [p.marca, p.categoria].filter(Boolean).join(', ') || 'Sem marca'),
    meio: h`<div class="retrato">${p.temFoto ? h`<img class="capa" data-foto="${id}" alt="Foto de ${p.nome}">` : mini(p)}</div>
      <div class="bloco">${dl([['Preço de venda', p.preco == null ? 'Sem preço' : N.dinheiro(p.preco)], ['Custo', p.custo == null ? 'Sem custo' : N.dinheiro(p.custo)], ['No estoque', pecas(n), n ? '' : 'alerta'],
        ...p.lotes.filter((l) => l.validade).map((l) => { const d = N.diasAteVencer(l.validade); return [`${d < 0 ? 'Venceram' : 'Vencem'} em ${mesExtenso(l.validade)}`, pecas(l.qtd), d > 60 ? '' : 'alerta']; }),
        p.lotes.some((l) => l.validade) && p.lotes.some((l) => !l.validade) && ['Sem validade informada', pecas(p.lotes.find((l) => !l.validade).qtd)],
        ['Avisar quando sobrar', p.minimo || 'não avisar'], p.apelidos?.length && ['Apelido no ditado', p.apelidos.join(', ')], ['Códigos', p.codigos?.length ? p.codigos.join(', ') : 'nenhum']])}
      <div class="par"><button class="btn" data-a="acertar" data-id="${id}">Corrigir quantidade</button><button class="btn" data-ir="editar/${id}">${ic('lapis')}Editar produto</button></div>
      <div class="par"><button class="btn" data-a="ligarCodigo" data-id="${id}">Adicionar código</button><button class="btn" data-a="semVender" data-id="${id}">Saiu sem vender</button></div></div>
      ${ops.length ? h`${secao('Últimas movimentações')}<div class="folha">${ops.map((o) => anotacao(o))}</div>` : ''}
      <div class="bloco"><button class="link perigo" data-a="apagarProduto" data-id="${id}">Apagar produto</button></div>`,
    pe: h`<div class="par"><button class="btn forte" data-a="sairCom" data-id="${id}">Vender este</button><button class="btn forte vazada" data-a="entrarCom" data-id="${id}">Dar entrada</button></div>`,
  };
};

// destino do cadastro quando ele foi aberto no meio de uma movimentacao: indice do item
let voltaItem = null;
let fotoNova; // undefined = nao mexeu, null = tirou
// kit sendo montado (so na memoria) e se o cadastro de produto foi aberto por ele
let rascKit = null, voltaKit = false;
const novoRascKit = (id, daVenda = false) => {
  const k = kit(id);
  return { id, daVenda, nome: k?.nome || '', preco: N.dinheiroCampo(k?.preco), itens: (k ? dentro(k) : []).map((i) => ({ ...i })) };
};
function juntarNoKit(p) {
  const igual = rascKit.itens.find((i) => i.produtoId === p.id);
  if (igual) igual.qtd++;
  else rascKit.itens.push({ produtoId: p.id, qtd: 1 });
}
// devolve o produto a quem abriu o cadastro (kit ou item da movimentacao); false se ninguem abriu
function devolverProduto(p) {
  if (voltaKit && rascKit) {
    voltaKit = false;
    juntarNoKit(p);
    history.back();
    return true;
  }
  const i = voltaItem != null && rasc.itens[voltaItem];
  if (!i) return false;
  Object.assign(i, { produtoId: p.id, valor: i.valor ?? valorPadrao(p), frase: null, opcoes: null });
  voltaItem = null;
  guardarRasc();
  troca('movimento');
  return true;
}
// codigo que ja e de outro produto: true = usar tambem neste; false = voltou ou foi para o outro
async function usarRepetido(c, outros) {
  const v = await folha(h`<h2>Esse código já está cadastrado</h2><p class="suave">Código ${c}</p><div class="lista">${outros.map((p) => linhaProduto(p, `data-v="${p.id}"`))}</div><p></p><div class="pilha"><button class="btn" data-v="usar">Usar também neste produto</button><button class="btn sec" data-v="">Voltar</button></div>`, carregarFotos);
  if (v === 'usar') return true;
  if (v && !devolverProduto(produto(v))) troca('produto/' + v);
  return false;
}
function formProduto(p, codigo) {
  fotoNova = undefined;
  const novo = !p.id;
  const marcas = [...new Set(produtos().map((x) => x.marca).filter(Boolean))].sort();
  const cats = [...new Set(['Joias', 'Semijoias', 'Perfumes', 'Cremes', 'Maquiagem', ...produtos().map((x) => x.categoria).filter(Boolean)])];
  const comQtd = novo && !(voltaItem != null && rasc.tipo === 'entrada');
  const rot = (t, campo) => h`<label class="rot">${t}${campo}</label>`;
  return {
    aba: 'produtos',
    capa: cab(novo ? 'Produto novo' : 'Editar produto', 'Só o nome é obrigatório'),
    meio: h`<form id="fp" class="bloco" autocomplete="off">
    <button type="button" class="btn" id="lerCod">${ic('codigo')}Escanear o código</button>
    ${rot('Código de barras (se tiver)', h`<input class="campo" id="codigos" name="codigos" value="${(p.codigos || (codigo ? [codigo] : [])).join(', ')}">`)}
    <div class="retrato"><img class="capa" id="previa" alt="Foto do produto" ${new Pronto(p.temFoto ? `data-foto="${esc(p.id)}"` : 'hidden')}>${new Pronto(`<span class="mini" id="desenho" ${p.temFoto ? 'hidden' : ''}>${carimbo(p)}</span>`)}</div>
    <div class="par"><label class="btn arquivo">${ic('camera')}<span id="rotCamera">${p.temFoto ? 'Tirar outra' : 'Tirar foto'}</span><input type="file" accept="image/*" capture="environment" id="arqCamera" class="oculto"></label><label class="btn arquivo">${ic('imagem')}Galeria<input type="file" accept="image/*" id="arqFoto" class="oculto"></label></div>
    <button type="button" class="link" id="tirarFoto" ${new Pronto(p.temFoto ? '' : 'hidden')}>Remover foto</button>
    ${rot('Nome', h`<input class="campo" name="nome" required maxlength="120" value="${p.nome || ''}" placeholder="Ex.: Creme para mãos">`)}
    <p class="alerta" id="parecido" aria-live="polite"></p>
    ${rot('Marca', h`<input class="campo" name="marca" list="marcas" maxlength="60" value="${p.marca || ''}" placeholder="Ex.: Avon">`)}
    <datalist id="marcas">${marcas.map((m) => h`<option value="${m}">`)}</datalist>
    ${rot('Tipo', h`<input class="campo" name="categoria" list="cats" maxlength="60" value="${p.categoria || ''}" placeholder="Ex.: Cremes">`)}
    <datalist id="cats">${cats.map((m) => h`<option value="${m}">`)}</datalist>
    <div class="par campos">${rot('Preço de venda', h`<input class="campo" name="preco" inputmode="decimal" value="${N.dinheiroCampo(p.preco)}" placeholder="0,00">`)}${rot('Seu custo', h`<input class="campo" name="custo" inputmode="decimal" value="${N.dinheiroCampo(p.custo)}" placeholder="0,00">`)}</div>
    ${comQtd ? h`<div class="par campos">${rot('Quantidade', h`<input class="campo" name="qtd" type="number" inputmode="numeric" min="0" step="1" value="1">`)}${rot('Validade (se tiver)', h`<input class="campo" name="validade" type="month">`)}</div>` : ''}
    ${rot('Avisar quando sobrar (0 = não avisar)', h`<input class="campo" name="minimo" type="number" inputmode="numeric" min="0" step="1" value="${p.minimo ?? 1}">`)}
    ${rot('Apelido, como você fala', h`<input class="campo" name="apelidos" value="${(p.apelidos || []).join(', ')}" placeholder="Ex.: creminho">`)}
    ${novo ? '' : h`<button type="button" class="link perigo" data-a="apagarProduto" data-id="${p.id}">Apagar produto</button>`}
  </form>`,
    pe: h`<button class="btn forte" form="fp">${ic('ok')}Guardar produto</button>`,
  };
}
let prefill = '';
T.novo = (codigo) => formProduto({ nome: prefill }, codigo ? decodeURIComponent(codigo) : '');
T.editar = (id) => (produto(id) ? formProduto(produto(id)) : sumiu());
T.novo.depois = T.editar.depois = (id) => {
  const f = $('#fp');
  if (!f) return;
  const atual = location.hash.startsWith('#/editar/') ? produto(id) : null;
  const lista = (t) => [...new Set(t.split(',').map((x) => x.trim()).filter(Boolean))];
  // codigos repetidos que pedem confirmacao: nem os que ja eram deste produto, nem os ja aceitos
  const aceitos = new Set(atual?.codigos || []);
  const podeUsar = async (c) => {
    const outros = aceitos.has(c) ? [] : comCodigo(c).filter((x) => x.id !== atual?.id);
    if (outros.length && !(await usarRepetido(c, outros))) return false;
    aceitos.add(c);
    return true;
  };
  $('#lerCod').onclick = async () => {
    const c = await lerCodigo();
    if (!c || !f.isConnected) return;
    const campo = f.elements.codigos;
    if (lista(campo.value).map(N.normalizarCodigo).includes(c)) return avisar('Esse código já está aqui.');
    if (await podeUsar(c)) campo.value = [...lista(campo.value), c].join(', ');
  };
  for (const s of ['#arqCamera', '#arqFoto']) $(s).onchange = async (e) => {
    const a = e.target.files[0];
    if (!a) return;
    try {
      fotoNova = await reduzir(a);
      $('#previa').src = fotoNova;
      $('#previa').hidden = $('#tirarFoto').hidden = false;
      $('#rotCamera').textContent = 'Tirar outra';
    } catch { avisar('Não consegui abrir essa foto.'); }
    e.target.value = ''; // deixa escolher a mesma foto de novo
  };
  // sem permissao o Android so fecha o pedido, sem explicar
  $('#arqCamera').oncancel = async () => { if (!(await nativo.cameraLiberada())) avisar(CAMERA_BLOQUEADA); };
  $('#tirarFoto').onclick = () => { fotoNova = null; $('#previa').hidden = $('#tirarFoto').hidden = true; $('#rotCamera').textContent = 'Tirar foto'; };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const nome = v.nome.trim();
    if (!nome) return apontar('[name=nome]', 'Escreva o nome do produto.');
    const codigos = [...new Set(lista(v.codigos).map(N.normalizarCodigo))];
    for (const c of codigos) if (!(await podeUsar(c))) return;
    const p = {
      lotes: [], criado: new Date().toISOString(), ...atual, id: atual?.id || N.novoId(), nome,
      marca: v.marca.trim(), categoria: v.categoria.trim(), preco: N.lerDinheiro(v.preco), custo: N.lerDinheiro(v.custo),
      minimo: Math.max(0, parseInt(v.minimo) || 0), codigos, apelidos: lista(v.apelidos),
    };
    const igual = !atual && produtos().find((x) => N.semAcento(x.nome) === N.semAcento(nome) && N.semAcento(x.marca) === N.semAcento(p.marca));
    if (igual && !(await perguntar('Já existe um produto assim', `“${igual.nome}” já está cadastrado. Quer criar outro mesmo assim?`, 'Criar outro'))) return;
    if (fotoNova !== undefined) p.temFoto = !!fotoNova;
    const g = { produtos: [p], fotos: fotoNova === undefined ? {} : { [p.id]: fotoNova } };
    const qtd = parseInt(v.qtd) || 0;
    if (qtd > 0) {
      const r = N.aplicar({ motivo: 'cadastro', itens: [{ produtoId: p.id, qtd, valor: p.custo, validade: v.validade || null }] }, () => p);
      g.produtos = r.produtos;
      g.operacoes = [r.operacao];
    }
    await tentar(async () => {
      await gravar(g);
      avisar(atual ? 'Alterações salvas.' : 'Produto cadastrado.');
      if (devolverProduto(p)) return;
      if (atual) voltar();
      else troca('produto/' + p.id);
    });
  };
};

async function reduzir(arq) {
  const url = URL.createObjectURL(arq);
  try {
    const i = new Image();
    i.src = url;
    await i.decode();
    const k = Math.min(1, 640 / Math.max(i.naturalWidth, i.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(i.naturalWidth * k);
    c.height = Math.round(i.naturalHeight * k);
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } finally { URL.revokeObjectURL(url); }
}

// desenho que muda conforme o nome, e aviso de nome parecido
function acompanharNome(id) {
  const f = $('#fp');
  if (!f) return;
  const olha = () => {
    const nome = f.elements.nome.value, d = $('#desenho');
    d.innerHTML = carimbo({ id: id || nome, nome, categoria: f.elements.categoria.value });
    d.hidden = !$('#previa').hidden;
    const chave = N.semAcento(nome).split(/\s+/).slice(0, 2).join(' ');
    const x = chave.includes(' ') && produtos().find((p) => p.id !== id && N.semAcento(p.nome).split(/\s+/).slice(0, 2).join(' ') === chave);
    $('#parecido').textContent = x ? `Parecido com “${x.nome}”. Confira antes de guardar.` : '';
  };
  f.addEventListener('input', olha);
  new MutationObserver(() => { $('#desenho').hidden = !$('#previa').hidden; }).observe($('#previa'), { attributes: true });
}
const depoisForm = T.novo.depois;
T.novo.depois = T.editar.depois = (id) => { depoisForm(id); acompanharNome(location.hash.startsWith('#/editar/') ? id : null); };

// ---------- kits ----------
T.kit = (id) => {
  const k = kit(id);
  if (!k) return sumiu();
  const preco = N.precoKit(k, produto), { preco: soma, custo } = N.somaKit(k.itens, produto), da = N.disponivelKit(k, produto);
  const faltam = da ? [] : dentro(k).filter((i) => N.estoque(produto(i.produtoId)) < i.qtd).map((i) => produto(i.produtoId).nome);
  const nProd = dentro(k).reduce((s, i) => s + i.qtd, 0);
  return {
    aba: 'produtos',
    capa: cab(k.nome, `${plural(nProd, 'produto', 'produtos')} por um preço só`),
    meio: h`<div class="retrato">${miniKit(k)}</div>
      ${secao('O que vem dentro')}${dentro(k).map((i) => { const p = produto(i.produtoId), n = N.estoque(p); return h`<button class="linha" data-ir="produto/${p.id}">${mini(p)}<span class="meio"><span class="nome">${i.qtd} × ${p.nome}</span><span class="${n < i.qtd || n <= 1 ? 'alerta' : 'suave'}">${n === 1 ? 'Só tem 1' : n ? 'Tem ' + n : 'Acabou'}</span></span>${ic('frente')}</button>`; })}
      <div class="bloco">${faltam.length ? h`<p class="alerta">Para montar, falta no estoque: ${faltam.join(', ')}.</p>` : ''}
      ${dl([['Preço do kit', h`<label class="preco">R$<input id="precoKit" inputmode="decimal" value="${N.dinheiroCampo(preco)}" placeholder="0,00" aria-label="Preço do kit"></label>`], soma != null && ['Separado daria', N.dinheiro(soma)], custo != null && ['Custo por kit', N.dinheiro(custo)],
        custo != null && preco != null && [preco < custo ? 'Prejuízo por kit' : 'Você ganha', N.dinheiro(Math.abs(preco - custo)), preco < custo ? 'alerta' : ''], ['Dá para montar', da, da ? '' : 'alerta']])}
      <p class="det">Os produtos continuam soltos no estoque.</p>
      <div class="par"><button class="btn" data-a="kitPorScan" data-id="${id}">${ic('codigo')}Pôr escaneando</button><button class="btn" data-ir="kitEditar/${id}">${ic('lapis')}Editar kit</button></div>
      <button class="link perigo" data-a="apagarKit" data-id="${id}">Apagar kit</button></div>`,
    pe: h`<button class="btn forte" data-a="venderKit" data-id="${id}">Vender este kit</button>`,
  };
};
T.kit.depois = (id) => {
  const c = $('#precoKit');
  if (c) c.onchange = () => tentar(async () => { await gravar({ kits: [{ ...kit(id), preco: N.lerDinheiro(c.value) }] }); avisar('Alterações salvas.'); desenhar(true); });
};

// quanto da comprando separado e o lucro; so informa, o preco e escolha dela
function textoContaKit() {
  if (!rascKit.itens.length) return 'Deixe o preço vazio para usar a soma dos produtos.';
  const { preco: soma, custo } = N.somaKit(rascKit.itens, produto), digitado = N.lerDinheiro(rascKit.preco);
  const valor = digitado ?? soma;
  const lucro = custo == null || valor == null ? '' : ` ${valor < custo ? 'Prejuízo' : 'Seu lucro'}: ${N.dinheiro(Math.abs(valor - custo))}.`;
  if (digitado != null) return ((soma == null ? '' : `Separados: ${N.dinheiro(soma)}.`) + lucro).trim();
  return soma == null ? 'Há produto sem preço. Escreva o preço do kit.' : `Vazio, o kit sai pela soma dos produtos: ${N.dinheiro(soma)}.${lucro}`;
}
T.kitEditar = (id) => {
  if (id !== 'novo' && !kit(id)) return sumiu();
  if (rascKit?.id !== id) rascKit = novoRascKit(id);
  const itens = rascKit.itens.map((i, k) => {
    const p = produto(i.produtoId);
    return h`<div class="linha">${mini(p)}<span class="meio"><span class="nome">${p.nome}</span><span class="suave">${p.preco == null ? 'Sem preço' : N.dinheiro(p.preco) + ' cada'}</span><span class="ajuste"><span class="passo"><button type="button" data-a="kitQtd" data-k="${k}" data-d="-1" aria-label="Diminuir">${ic('menos')}</button><input data-k="${k}" class="kq" inputmode="numeric" value="${i.qtd}" aria-label="Quantidade de ${p.nome}"><button type="button" data-a="kitQtd" data-k="${k}" data-d="1" aria-label="Aumentar">${ic('mais')}</button></span><button type="button" class="link perigo" data-a="kitTirar" data-k="${k}" aria-label="Remover ${p.nome}">Tirar</button></span></span></div>`;
  });
  return {
    aba: 'produtos',
    capa: cab(id === 'novo' ? 'Kit novo' : 'Editar kit', 'Junte produtos num preço só'),
    meio: h`<form id="fk" autocomplete="off">
      <div class="bloco"><label class="rot">Nome do kit<input class="campo" name="nome" maxlength="80" value="${rascKit.nome}" placeholder="Ex.: Dia das Mães"></label></div>
      ${secao('O que vem dentro')}<div id="itensKit">${itens.length ? itens : h`<div class="bloco">${vazio('Escaneie ou procure pelo nome o que vai no kit.')}</div>`}</div>
      <div class="bloco"><div class="par"><button type="button" class="btn" data-a="kitScan">${ic('codigo')}Escanear</button><button type="button" class="btn" data-a="kitNome">${ic('lupa')}Por nome</button></div>
      <label class="rot">Preço do kit<input class="campo" name="preco" inputmode="decimal" value="${rascKit.preco}" placeholder="0,00" aria-describedby="contaKit"></label>
      <p class="det" id="contaKit" aria-live="polite">${textoContaKit()}</p>
      ${id === 'novo' ? '' : h`<button type="button" class="link perigo" data-a="apagarKit" data-id="${id}">Apagar kit</button>`}</div></form>`,
    pe: h`<button class="btn forte" form="fk">${ic('ok')}Guardar kit</button>`,
  };
};
T.kitEditar.depois = () => {
  const f = $('#fk');
  if (!f) return;
  const conta = () => { $('#contaKit').textContent = textoContaKit(); };
  f.elements.nome.oninput = (e) => { rascKit.nome = e.target.value; };
  f.elements.preco.oninput = (e) => { rascKit.preco = e.target.value; conta(); };
  for (const c of tela.querySelectorAll('.kq')) {
    c.onfocus = () => c.select();
    c.oninput = () => { const n = parseInt(c.value.replace(/\D/g, '')); if (n > 0) { rascKit.itens[c.dataset.k].qtd = Math.min(n, 99999); conta(); } };
    c.onblur = () => { c.value = rascKit?.itens[c.dataset.k]?.qtd ?? ''; };
  }
  f.onsubmit = async (e) => {
    e.preventDefault();
    const r = rascKit, atual = kit(r.id), nome = r.nome.trim();
    if (!nome) return apontar('[name=nome]', 'Escreva o nome do kit.');
    if (!r.itens.length) return apontar('#itensKit', 'Adicione pelo menos um produto.');
    const mesmo = (x) => N.semAcento(x.nome) === N.semAcento(nome);
    const igual = !(atual && mesmo(atual)) && kits().find((x) => x.id !== atual?.id && mesmo(x));
    if (igual && !(await perguntar('Já existe um kit com esse nome', `“${igual.nome}” já está cadastrado. Quer salvar outro com o mesmo nome?`, 'Salvar assim'))) return;
    const k = { apelidos: [], ...atual, id: atual?.id || N.novoId(), nome, preco: N.lerDinheiro(r.preco), itens: r.itens.map((i) => ({ produtoId: i.produtoId, qtd: i.qtd })) };
    await tentar(async () => {
      await gravar({ kits: [k] });
      if (r.daVenda) { porKit(k); history.back(); avisar('Kit salvo e já na venda.'); return; }
      avisar(atual ? 'Alterações salvas.' : 'Kit salvo.');
      if (atual) voltar();
      else troca('kit/' + k.id);
    });
  };
};
function montarKit() {
  rascKit = novoRascKit('novo', true);
  vai('kitEditar/novo');
}


// ---------- ditar ----------
let escuta = null, fraseAtual = '';
T.ditar = () => ({
  aba: 'inicio',
  capa: cab('Falar ou escrever', 'Você confere tudo antes de guardar.'),
  meio: h`<div class="bloco">${nativo.temVoz() ? h`<div class="fala"><button class="mic" id="mic" aria-label="Falar">${ic('mic', 36)}</button><p id="estado" role="status"><b>Toque para falar</b></p></div>` : ''}
    <label class="rot">${nativo.temVoz() ? 'Ou escreva aqui' : 'Escreva o que aconteceu'}<textarea class="campo" id="frase" maxlength="500" rows="3" placeholder="Ex.: 2 cremes para mãos da Avon para a Maria">${fraseAtual}</textarea></label></div>
    ${secao('Exemplos')}<div class="bloco"><p class="det">“Vendi 2 batons e 1 colar para a Joana”<br>“Chegaram 10 cremes para mãos”<br>“Vendi um anel por 80 reais para a Maria”<br>“Quebrou um perfume”</p></div>`,
  pe: h`<button class="btn forte" data-a="entender">Continuar</button>`,
});
T.ditar.depois = () => {
  const mic = $('#mic'), cx = $('#frase');
  cx.oninput = () => { fraseAtual = cx.value; };
  if (!mic) return;
  const parado = (t = 'Toque para falar') => { escuta = null; mic.classList.remove('ouvindo'); $('#estado').textContent = t; };
  mic.onclick = async () => {
    if (escuta === 'ligando') return;
    if (escuta) { const e = escuta; escuta = 'ligando'; $('#estado').textContent = 'Entendendo…'; await e.parar(); parado(); if (cx.value.trim()) A.entender(); return; }
    escuta = 'ligando';
    const antes = cx.value.trim();
    $('#estado').textContent = 'Ligando o microfone…';
    const e = await nativo.ouvir({
      aoTexto: (t) => { if (!cx.isConnected) return; cx.value = fraseAtual = [antes, t].filter(Boolean).join(' '); },
      aoEstado: (pronto) => { if (!mic.isConnected) return; mic.classList.toggle('ouvindo', pronto); if (escuta) $('#estado').textContent = pronto ? 'Pode falar. Toque quando terminar.' : 'Aguarde um instante…'; },
      aoErro: (m) => { if (mic.isConnected) parado(); avisar(m); },
    });
    if (!mic.isConnected) { e?.cancelar(); escuta = null; } else if (e && escuta) escuta = e; else parado();
  };
};
T.ditar.sair = () => { if (escuta?.cancelar) escuta.cancelar(); escuta = null; };


// ---------- clientes ----------
let filtroC = '', aberta; // aberta: undefined = a primeira da lista
const comprasDeTodos = () => new Map(N.painel(produtos(), clientes(), dados.operacoes, { tipo: 'tudo' }).clientes.map((c) => [c.id, c]));
T.clientes = () => ({
  aba: 'clientes',
  capa: cab('Clientes', 'Toque no nome para ver as compras', '', false),
  meio: h`${dados.clientes.size ? h`<div class="bloco">${busca('busca', 'Nome ou telefone', 'Procurar cliente', filtroC)}</div>` : ''}<div id="res"></div>`,
  pe: h`<button class="btn" data-ir="clienteEditar/novo">${ic('mais')}Cliente nova</button>`,
});
function pintaClientes() {
  const compras = comprasDeTodos(), l = filtrar(clientes(), filtroC, (c) => c.nome + ' ' + (c.telefone || ''));
  if (aberta === undefined) aberta = l[0]?.id || null;
  $('#res').innerHTML = l.length ? h`${l.map((c) => {
    const x = compras.get(c.id), sim = c.id === aberta;
    const botao = h`<button class="nome-g" data-a="abrir" data-id="${c.id}" aria-expanded="${String(sim)}"><span class="t"><b>${c.nome}</b><small>${x ? `${N.dinheiro(x.total)} em ${plural(x.compras, 'compra', 'compras')}` : 'Nenhuma compra ainda'}</small></span>${sim ? '' : ic('frente')}</button>`;
    return sim ? h`<div class="aberta">${botao}${c.telefone ? h`<p>Telefone: <b>${c.telefone}</b></p>` : ''}${c.obs ? h`<p class="det">${c.obs}</p>` : ''}
      <button class="btn forte" data-a="venderPara" data-id="${c.id}">${ic('lapis')}Vender para ${curtoNome(primeiroNome(c.nome))}</button><div class="links"><button class="link" data-ir="cliente/${c.id}">Ver compras</button><button class="link" data-ir="clienteEditar/${c.id}">Editar</button><button class="link perigo" data-a="apagarCliente" data-id="${c.id}">Apagar</button></div></div>` : botao;
  })}` : h`<div class="bloco">${vazio(dados.clientes.size ? 'Nenhum cliente encontrado.' : 'Nenhum cliente ainda.')}</div>`;
}
T.clientes.depois = () => {
  const b = $('#busca');
  if (b) b.oninput = () => { filtroC = b.value; pintaClientes(); };
  pintaClientes();
};
T.cliente = (id) => {
  const c = cliente(id);
  if (!c) return sumiu();
  const ops = dados.operacoes.filter((o) => o.clienteId === id);
  const soma = comprasDeTodos().get(id);
  return {
    aba: 'clientes',
    capa: cab(c.nome, soma ? `${N.dinheiro(soma.total)} em ${plural(soma.compras, 'compra', 'compras')}` : 'Nenhuma compra ainda'),
    meio: h`<div class="bloco">${dl([['Já comprou', N.dinheiro(soma?.total || 0)], ['Compras', soma?.compras || 0], c.telefone && ['Telefone', c.telefone]])}${c.obs ? h`<p class="det">${c.obs}</p>` : ''}<button class="btn" data-ir="clienteEditar/${id}">${ic('lapis')}Editar</button></div>
      ${secao('Compras')}${ops.length ? h`<div class="folha">${ops.map((o) => anotacao({ ...o }, { semNome: true, hora: false }))}</div>` : h`<div class="bloco">${vazio('Nenhuma compra ainda.')}</div>`}`,
    pe: h`<button class="btn forte" data-a="venderPara" data-id="${id}">${ic('lapis')}Vender para ${primeiroNome(c.nome)}</button>`,
  };
};
T.clienteEditar = (id) => {
  const c = id === 'novo' ? {} : cliente(id);
  if (!c) return sumiu();
  return {
    aba: 'clientes',
    capa: cab(c.id ? 'Editar cliente' : 'Cliente nova', 'Só o nome é obrigatório'),
    meio: h`<form id="fc" class="bloco" autocomplete="off">
      <label class="rot">Nome<input class="campo" name="nome" required maxlength="80" value="${c.nome || ''}"></label>
      <label class="rot">Telefone<input class="campo" name="telefone" type="tel" maxlength="30" value="${c.telefone || ''}"></label>
      <label class="rot">Observação<textarea class="campo" name="obs" maxlength="500" rows="3">${c.obs || ''}</textarea></label>
      ${c.id ? h`<button type="button" class="link perigo" data-a="apagarCliente" data-id="${c.id}">Apagar cliente</button>` : ''}</form>`,
    pe: h`<button class="btn forte" form="fc">${ic('ok')}Guardar cliente</button>`,
  };
};
T.clienteEditar.depois = (id) => {
  const f = $('#fc');
  if (f) f.onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const nome = v.nome.trim();
    if (!nome) return apontar('[name=nome]', 'Escreva o nome do cliente.');
    const velho = cliente(id);
    const c = { ...velho, id: velho?.id || N.novoId(), nome, telefone: v.telefone.trim(), obs: v.obs.trim() };
    tentar(async () => { await gravar({ clientes: [c] }); avisar('Cliente salvo.'); aberta = c.id; velho ? voltar() : troca('cliente/' + c.id); });
  };
};

// ---------- contas ----------
// o que ela escolheu fica guardado enquanto o app esta aberto; ref null = periodo atual
const visao = { tipo: 'mes', ref: null, ordem: 'qtd', todosP: false, todosC: false };
const mesDe = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
function refVisao() {
  const hoje = mesDe(new Date()), primeiro = mesDe(N.primeiraData(dados.operacoes) || hoje);
  const r = mesDe(visao.ref || hoje);
  return { ref: r > hoje ? hoje : r < primeiro ? primeiro : r, hoje, primeiro };
}
const painelVisao = () => N.painel(produtos(), clientes(), dados.operacoes, { tipo: visao.tipo, ref: refVisao().ref });
const curto = (c) => (c >= 100000 ? (c / 100000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : String(Math.round(c / 100)));
const menos = (c) => (c < 0 ? '+ ' : '− ') + N.dinheiro(Math.abs(c));
function fraseComparacao(p) {
  const c = p.comparacao;
  if (!c) return '';
  const alvo = c.incompleto ? 'até ' + data(c.ate, { day: 'numeric', month: 'long', year: p.tipo === 'ano' ? 'numeric' : undefined })
    : 'em ' + (p.tipo === 'ano' ? c.ini.getFullYear() : data(c.ini, { month: 'long', year: c.ini.getFullYear() !== p.ini.getFullYear() ? 'numeric' : undefined }));
  return h`<p>${c.lucro ? `${N.dinheiro(Math.abs(c.lucro))} de lucro a ${c.lucro > 0 ? 'mais' : 'menos'} que ${alvo}.` : `O mesmo lucro que ${alvo}.`}</p>`;
}

const nomeMes = (d) => maiuscula(data(d, { month: 'long', year: outroAno(d) ? 'numeric' : undefined }));
const verTodos = (qual, total) => (total > 5 ? h`<div class="bloco"><button class="link" data-a="todos" data-c="${qual}">${visao[qual] ? 'Ver só os 5 primeiros' : `Ver todos (${total})`}</button></div>` : '');
function mudaPeriodo() {
  const { ref, hoje, primeiro } = refVisao(), ano = visao.tipo === 'ano';
  if (visao.tipo === 'tudo') return '';
  const nome = (d) => (ano ? d.getFullYear() : nomeMes(d));
  const vizinho = (n) => (ano ? new Date(ref.getFullYear() + n, ref.getMonth(), 1) : new Date(ref.getFullYear(), ref.getMonth() + n, 1));
  const antes = ano ? ref.getFullYear() > primeiro.getFullYear() : ref > primeiro;
  const depois = ano ? ref.getFullYear() < hoje.getFullYear() : ref < hoje;
  return h`<div class="bloco links">${antes ? h`<button class="link" data-a="passo" data-d="-1">${ic('volta', 20)}${nome(vizinho(-1))}</button>` : ''}${depois ? h`<button class="link" data-a="passo" data-d="1">${nome(vizinho(1))}${ic('frente', 20)}</button>` : ''}${antes || depois ? h`<button class="link" data-a="outro">${ano ? 'Ver outro ano' : 'Ver outro mês'}</button>` : ''}</div>`;
}
function conta(p) {
  const { ref } = refVisao();
  const quando = p.tipo === 'mes' ? 'em ' + data(ref, { month: 'long', year: outroAno(ref) ? 'numeric' : undefined }) : p.tipo === 'ano' ? 'em ' + ref.getFullYear() : 'até agora';
  const usou = p.usoProprio ? h`<p>Você usou ${N.dinheiro(p.usoProprio)} em produtos para você. Isso não entra na conta.</p>` : '';
  if (!p.vendas && !p.receita && !p.custo && !p.perdas) return h`<div class="bloco"><p class="frase">Nenhuma venda ${quando}.</p>${usou}</div>${mudaPeriodo()}`;
  const ln = (s, r, v, cls = '') => h`<div class="p ${cls}"><span class="s" aria-hidden="true">${s}</span><span class="c"><b>${r}</b><span class="val">${v}</span></span></div>`;
  return h`<div class="bloco"><p class="frase">${maiuscula(quando)} ${p.lucro < 0 ? `faltaram ${N.dinheiro(-p.lucro)}.` : `sobraram ${N.dinheiro(p.lucro)} para você.`}</p>${fraseComparacao(p)}</div>
    <div class="folha conta">${ln('', 'Vendi', N.dinheiro(p.receita))}${ln(p.custo < 0 ? '+' : '−', 'O que custou', N.dinheiro(Math.abs(p.custo)))}${p.perdas ? ln('−', 'Perdas', N.dinheiro(p.perdas)) : ''}${ln('=', p.lucro < 0 ? 'Prejuízo' : 'Sobrou', N.dinheiro(Math.abs(p.lucro)), 'res')}</div>
    ${mudaPeriodo()}<div class="bloco">${p.vendas ? h`<p class="det">${plural(p.vendas, 'venda', 'vendas')}, em média ${N.dinheiro(p.media)} cada.</p>` : ''}${usou}</div>`;
}
function avisosConta(p) {
  const aviso = (lista, campo, texto) => (lista.length ? h`<div class="bloco"><p class="alerta">${texto(lista.length)}</p><button class="link" data-a="faltam" data-c="${campo}">Ver quais são</button></div>` : '');
  return h`${aviso(p.semCusto.produtos, 'semCusto', (n) => `Falta o custo de ${plural(n, 'produto', 'produtos')}, então a sobra real é menor.`)}
    ${aviso(p.semPreco.produtos, 'semPreco', (n) => `${plural(n, 'produto foi vendido', 'produtos foram vendidos')} sem preço, então o valor vendido está incompleto.`)}`;
}
function grafico() {
  if (visao.tipo === 'tudo') return '';
  const { ref, hoje, primeiro } = refVisao(), ano = visao.tipo === 'ano';
  const limite = new Date(hoje.getFullYear(), hoje.getMonth() - 5, 1);
  const fim = ref < limite ? ref : hoje;
  const meses = ano ? Array.from({ length: 12 }, (_, i) => new Date(ref.getFullYear(), i, 1))
    : Array.from({ length: 6 }, (_, i) => new Date(fim.getFullYear(), fim.getMonth() - 5 + i, 1));
  const serie = N.serieMensal(produtos(), dados.operacoes, meses), maior = Math.max(1, ...serie.map((x) => x.receita));
  return h`${secao('Vendido mês a mês, em reais')}<div class="meses">${serie.map(({ mes, receita }) => {
    const sim = !ano && +mes === +ref;
    return h`<button aria-pressed="${String(sim)}" data-a="barra" data-c="${mes.getFullYear()}-${mes.getMonth()}" aria-label="${maiuscula(data(mes, { month: 'long', year: 'numeric' }))}: ${N.dinheiro(receita)}" ${new Pronto(mes > hoje || mes < primeiro ? 'disabled' : '')}><span>${receita > 0 ? curto(receita) : ''}</span><i style="height:${receita > 0 ? Math.max(3, Math.round((receita / maior) * 90)) : 0}px"></i><span>${data(mes, { month: 'short' }).replace('.', '')}</span></button>`;
  })}</div>`;
}
const linhaRank = (ir, desenho, nome, detalhe, valor, parte) => {
  const c = h`${desenho}<span class="meio"><span class="nome">${nome}</span><span class="suave">${detalhe}</span>${parte == null ? '' : h`<span class="barrinha"><i style="width:${Math.round(parte * 100)}%"></i></span>`}</span><span class="fim">${valor}</span>`;
  return ir ? h`<button class="linha" data-ir="${ir}">${c}</button>` : h`<div class="linha">${c}</div>`;
};
const miniDe = (id, nome) => mini(produto(id) || { id, nome });
const lucroTexto = (l) => (l == null ? 'sem custo' : `${l < 0 ? 'prejuízo' : 'lucro'} ${N.dinheiro(Math.abs(l))}`);
function rankings(p) {
  const porLucro = visao.ordem === 'lucro';
  const l = [...p.produtos].sort((a, b) => (porLucro ? (a.lucro == null) - (b.lucro == null) || b.lucro - a.lucro : b.qtd - a.qtd || b.receita - a.receita));
  const maior = Math.max(1, ...l.map((x) => (porLucro ? x.lucro || 0 : x.qtd)));
  const ks = [...(p.kits || [])].sort((a, b) => b.qtd - a.qtd || b.receita - a.receita);
  const sem = p.semCliente > 0 ? h`<div class="bloco"><p class="det">${N.dinheiro(p.semCliente)} em vendas sem cliente anotada.</p></div>` : '';
  const ps = produtos(), r = N.resumo(ps, dados.operacoes), semC = ps.filter((x) => N.estoque(x) && x.custo == null).length;
  return h`${l.length ? h`${secao('Mais vendidos')}<div class="bloco">${fichas('ordem', [['qtd', 'Por quantidade'], ['lucro', 'Por lucro']], visao.ordem)}</div>${(visao.todosP ? l : l.slice(0, 5)).map((x) => linhaRank(produto(x.id) && 'produto/' + x.id, miniDe(x.id, x.nome), x.nome,
      porLucro ? plural(x.qtd, 'vendido', 'vendidos') : lucroTexto(x.lucro), porLucro ? (x.lucro == null ? 'sem custo' : N.dinheiro(x.lucro)) : `${x.qtd} un.`, porLucro && x.lucro == null ? null : Math.max(0, (porLucro ? x.lucro || 0 : x.qtd) / maior)))}${verTodos('todosP', l.length)}` : ''}
    ${ks.length ? h`${secao('Kits mais vendidos')}${ks.slice(0, 5).map((x) => linhaRank(kit(x.id) && 'kit/' + x.id, miniKit(kit(x.id) || { id: x.id, nome: x.nome, itens: [] }), x.nome, lucroTexto(x.lucro), `${x.qtd} un.`, Math.max(0, x.qtd / Math.max(1, ks[0].qtd))))}` : ''}
    ${p.clientes.length || sem ? h`${secao('Quem mais comprou')}${(visao.todosC ? p.clientes : p.clientes.slice(0, 5)).map((c) => {
      const dentroL = h`<span class="t"><b>${c.nome}</b><small>${N.dinheiro(c.total)} em ${plural(c.compras, 'compra', 'compras')}, última ${diaCurto(c.ultima)}</small></span>`;
      return cliente(c.id) ? h`<button class="nome-g" data-ir="cliente/${c.id}">${dentroL}${ic('frente')}</button>` : h`<div class="nome-g">${dentroL}</div>`;
    })}${verTodos('todosC', p.clientes.length)}${sem}` : ''}
    ${p.parados.length ? h`${secao('Parados há mais de 2 meses')}${p.parados.slice(0, 5).map((x) => linhaRank('produto/' + x.produto.id, mini(x.produto), x.produto.nome, `há ${x.dias} dias, tem ${x.qtd}`, x.valor == null ? 'sem custo' : N.dinheiro(x.valor)))}` : ''}
    ${ps.length ? h`${secao('No estoque agora')}<div class="bloco">${dl([['Peças', r.pecas], ['Quanto custaram', N.dinheiro(r.custo)], ['Valem para venda', N.dinheiro(r.venda)]])}${semC ? h`<p class="det">O custo não conta ${plural(semC, 'produto que está', 'produtos que estão')} sem custo.</p>` : ''}</div>` : ''}`;
}
T.contas = () => {
  const p = painelVisao(), { ref } = refVisao();
  const tem = dados.operacoes.some((o) => o.motivo === 'venda' && !o.desfeita);
  const titulo = !tem || visao.tipo === 'tudo' ? (tem ? 'Contas de tudo' : 'Contas') : visao.tipo === 'ano' ? 'Contas de ' + ref.getFullYear() : 'Contas de ' + data(ref, { month: 'long', year: outroAno(ref) ? 'numeric' : undefined });
  return {
    aba: 'contas',
    capa: cab(titulo, tem ? plural(p.vendas, 'venda', 'vendas') : 'Nenhuma venda ainda', tem ? alterna('per', [['mes', 'Mês'], ['ano', 'Ano'], ['tudo', 'Tudo']], visao.tipo) : '', false),
    meio: tem ? h`${conta(p)}${avisosConta(p)}${grafico()}${rankings(p)}`
      : h`<div class="bloco"><p>Depois da primeira venda, aqui aparecem o que você vendeu, o lucro, os produtos que mais saem e quem mais compra.</p><button class="btn forte" data-a="novaVenda">Registrar uma venda</button></div>${rankings(p)}`,
  };
};

// ---------- acoes ----------
async function comecar(p, motivo) {
  if (rasc.itens.length && rasc.motivo !== motivo) {
    if (!(await perguntar('Há uma movimentação não terminada', 'Quer descartar a anterior e começar esta?', 'Descartar e começar'))) return;
    rasc = VAZIO();
    guardarRasc();
  }
  if (!rasc.itens.length) { perguntado = false; rasc.perguntarTipo = false; mudarMotivo(motivo); }
  if (p) porEscolha(p);
  buscaVenda = '';
  vai(motivo === 'venda' ? 'venda' : 'movimento');
}
// ---------- acoes ----------
let ocupado = false;
async function tentar(f) {
  if (ocupado) return;
  ocupado = true;
  try { await f(); } catch (e) { console.error(e); avisar(e.message || 'Algo deu errado. Nada foi salvo.'); } finally { ocupado = false; }
}
const A = {
  voltar,
  async escanear() {
    const c = await lerCodigo();
    const p = c && (await produtoDoCodigo(c));
    if (p) A.opcoes(p);
  },
  async opcoes(p) {
    const v = await folha(h`<h2>${p.nome}</h2><p class="suave">${[p.marca, p.preco != null && N.dinheiro(p.preco), `tem ${N.estoque(p)} no estoque`].filter(Boolean).join(' · ')}</p><div class="pilha"><button class="btn" data-v="s">Vender ou tirar</button><button class="btn verde" data-v="e">Dar entrada</button><button class="btn sec" data-v="v">Ver produto</button></div>`);
    if (v === 's') comecar(p, 'venda');
    if (v === 'e') comecar(p, 'compra');
    if (v === 'v') vai('produto/' + p.id);
  },
  async buscarCodigo() {
    const c = await lerCodigo();
    const p = c && (await produtoDoCodigo(c));
    if (p) vai('produto/' + p.id);
  },
  async porNome() {
    if (!dados.produtos.size) { avisar('Cadastre o primeiro produto.'); return vai('novo'); }
    const p = await escolherProduto('Qual produto?', true);
    if (p) (kit(p.id) ? A.opcoesKit : A.opcoes)(p);
  },
  async opcoesKit(k) {
    const preco = N.precoKit(k, produto);
    const v = await folha(h`<h2>${k.nome}</h2><p class="suave">${[preco != null && N.dinheiro(preco), `dá para montar ${N.disponivelKit(k, produto)}`].filter(Boolean).join(' · ')}</p><div class="pilha"><button class="btn" data-v="s">Vender este kit</button><button class="btn sec" data-v="v">Ver kit</button></div>`);
    if (v === 's') comecar(k, 'venda');
    if (v === 'v') vai('kit/' + k.id);
  },
  venderKit: (d) => comecar(kit(d.id), 'venda'),
  async itemKit() {
    if (!dados.kits.size) return montarKit();
    const v = await folha(h`<h2>Qual kit?</h2><div class="lista">${kits().map((k) => linhaKit(k, `data-v="${k.id}"`))}</div><p></p><button class="btn sec" data-v="novo">Montar novo kit</button>`);
    if (v === 'novo') montarKit();
    else if (v) { porKit(kit(v)); desenhar(true); avisar(`${kit(v).nome} adicionado.`); }
  },
  itemSeparar(d) {
    const comValor = ['venda', 'devolucao_cliente'].includes(rasc.motivo);
    separarKit(rasc.itens[d.k]);
    desenhar(true);
    avisar('Produtos do kit separados.' + (comValor ? ' O preço voltou ao normal de cada um.' : ''));
  },
  async kitScan() {
    const c = await lerCodigo();
    if (!c || !rascKit) return;
    voltaKit = true; // se ela for cadastrar o produto, volta para este kit
    const p = await produtoDoCodigo(c);
    if (!p) { if (!location.hash.startsWith('#/novo')) voltaKit = false; return; }
    voltaKit = false;
    juntarNoKit(p);
    desenhar(true);
    avisar(`${p.nome} no kit.`);
  },
  async kitNome() { const p = await escolherProduto('Qual produto?'); if (p && rascKit) { juntarNoKit(p); desenhar(true); } },
  kitTirar: (d) => { rascKit.itens.splice(d.k, 1); desenhar(true); },
  kitQtd: (d) => { const i = rascKit.itens[d.k]; i.qtd = Math.max(1, i.qtd + Number(d.d)); desenhar(true); },
  async apagarKit(d) {
    const k = kit(d.id);
    if (!(await perguntar('Apagar este kit?', `“${k.nome}” sai da lista. Os produtos continuam no estoque e o histórico continua.`, 'Apagar', 'Voltar', 'perigo'))) return;
    tentar(async () => { await gravar({ apagarKits: [k.id] }); limparRasc(); avisar('Kit apagado.'); troca('produtos'); });
  },
  sairCom: (d) => comecar(produto(d.id), 'venda'),
  entrarCom: (d) => comecar(produto(d.id), 'compra'),
  async venderPara(d) {
    if (rasc.itens.length && !(await perguntar('Há uma movimentação não terminada', 'Quer descartar a anterior e começar esta?', 'Descartar e começar'))) return;
    rasc = VAZIO(); rasc.clienteId = d.id; guardarRasc(); vai('movimento');
  },
  verVendas() { visao.tipo = 'mes'; visao.ref = null; troca('vendas'); },
  novaVenda: () => comecar(null, 'venda'),
  per: (d) => { visao.tipo = d.c; desenhar(true); },
  passo(d) {
    const { ref } = refVisao(), n = Number(d.d);
    visao.ref = visao.tipo === 'ano' ? new Date(ref.getFullYear() + n, ref.getMonth(), 1) : new Date(ref.getFullYear(), ref.getMonth() + n, 1);
    desenhar(true);
  },
  barra(d) {
    const [a, m] = d.c.split('-').map(Number);
    visao.tipo = 'mes';
    visao.ref = new Date(a, m, 1);
    desenhar(true);
  },
  ordem: (d) => { visao.ordem = d.c; desenhar(true); },
  todos: (d) => { visao[d.c] = !visao[d.c]; desenhar(true); },
  async faltam(d) {
    const custo = d.c === 'semCusto';
    const id = await folha(h`<h2>${custo ? 'Produtos sem custo' : 'Vendidos sem preço'}</h2>
      <p>${custo ? 'Toque no produto e preencha “Quanto custou para você”.' : 'Para corrigir a conta, desfaça a venda em Dias anteriores e registre de novo com o preço. Toque no produto para guardar o preço para as próximas.'}</p>
      <div class="lista">${painelVisao()[d.c].produtos.map((x) => (produto(x.id) ? linhaProduto(produto(x.id), `data-v="${x.id}"`) : h`<div class="linha">${miniDe(x.id, x.nome)}<span class="meio"><span class="nome">${x.nome}</span><span class="suave menor">Produto apagado</span></span></div>`))}</div>
      <p></p><button class="btn sec" data-v="">Fechar</button>`, carregarFotos);
    if (id) vai('editar/' + id);
  },
  cat: (d) => { filtroP.c = d.c; filtroP.kits = false; desenhar(true); },
  catKits: () => { filtroP.c = ''; filtroP.kits = true; desenhar(true); },
  filtroH: (d) => { filtroH = d.c; limiteH = 50; desenhar(true); },
  maisH: () => { limiteH += 50; desenhar(true); },
  tipo: (d) => { rasc.perguntarTipo = false; mudarMotivo(d.t); desenhar(true); },
  async cliente() {
    const cn = rasc.clienteNovo;
    if (cn?.opcoes?.length) {
      const v = await folha(h`<h2>Qual cliente é?</h2><p>Você disse: “${cn.nome}”</p><div class="lista">${cn.opcoes.filter(cliente).map((id) => h`<button class="linha" data-v="${id}"><span class="mini">${letra(cliente(id).nome)}</span><span class="nome">${cliente(id).nome}</span></button>`)}</div><p></p><div class="pilha"><button class="btn sec" data-v="novo">Cadastrar “${cn.nome}” como novo</button><button class="btn sec" data-v="outro">Procurar outro</button></div>`);
      if (!v) return;
      if (v === 'novo') cn.opcoes = [];
      else if (v === 'outro') { if (!(await escolherCliente())) return; } else { rasc.clienteId = v; rasc.clienteNovo = null; }
      guardarRasc();
    } else {
      if (rasc.clienteId || cn) {
        const v = await folha(h`<h2>Cliente</h2><div class="pilha"><button class="btn" data-v="t">Trocar cliente</button><button class="btn sec" data-v="s">Deixar sem cliente</button></div>`);
        if (!v) return;
        if (v === 's') { rasc.clienteId = rasc.clienteNovo = null; guardarRasc(); return desenhar(true); }
      }
      if (!(await escolherCliente())) return;
    }
    desenhar(true);
  },
  async itemScan() {
    const c = await lerCodigo();
    if (!c) return;
    if (!comCodigo(c).length) { rasc.itens.push({ produtoId: null, qtd: 1, valor: null, frase: 'código ' + c, codigo: c, opcoes: [] }); guardarRasc(); return desenhar(true); }
    const p = await produtoDoCodigo(c);
    if (p) { porItem(p); desenhar(true); avisar(`${p.nome} adicionado.`); }
  },
  async itemNome() { const p = await escolherProduto('Qual produto?', true); if (p) { porEscolha(p); desenhar(true); } },
  itemTirar: (d) => { rasc.itens.splice(d.k, 1); guardarRasc(); desenhar(true); },
  qtd: (d) => { const i = rasc.itens[d.k]; i.qtd = Math.max(1, i.qtd + Number(d.d)); guardarRasc(); desenhar(true); },
  async itemEscolher(d, veioDaBusca) {
    const i = rasc.itens[d.k], p = produto(d.id), k = kit(d.id);
    const apelidos = (x) => [...new Set([...(x.apelidos || []), i.frase.toLowerCase()])].slice(-8);
    if (k) {
      if (veioDaBusca && i.frase && !i.opcoes?.length) await gravar({ kits: [{ ...k, apelidos: apelidos(k) }] });
      rasc.itens[d.k] = { kitId: k.id, qtd: i.qtd, valor: i.valorDito ? i.valor : valorKit(k), valorDito: i.valorDito };
      separarNaCompra();
      guardarRasc();
      return desenhar(true);
    }
    // aprende: na proxima vez que ela falar assim, ja reconhece (ou guarda o codigo novo)
    if (i.codigo) await gravar({ produtos: [{ ...p, codigos: [...new Set([...(p.codigos || []), i.codigo])] }] });
    else if (veioDaBusca && i.frase && !i.opcoes?.length) await gravar({ produtos: [{ ...p, apelidos: apelidos(p) }] });
    Object.assign(i, { produtoId: p.id, valor: i.valor ?? valorPadrao(p), frase: null, opcoes: null, codigo: null });
    guardarRasc();
    desenhar(true);
  },
  // codigo lido e de um produto, nunca de um kit
  async itemProcurar(d) { const p = await escolherProduto('Qual produto?', !rasc.itens[d.k].codigo); if (p) await A.itemEscolher({ k: d.k, id: p.id }, true); },
  itemCadastrar(d) {
    const i = rasc.itens[d.k];
    voltaItem = Number(d.k);
    prefill = i.codigo ? '' : i.frase || '';
    vai('novo' + (i.codigo ? '/' + encodeURIComponent(i.codigo) : ''));
  },
  async descartar() { if (await perguntar('Descartar?', 'O que você preencheu aqui não será salvo.', 'Descartar', 'Voltar', 'perigo')) { rasc = VAZIO(); guardarRasc(); troca('inicio'); } },
  async entender() {
    const frase = $('#frase').value.trim();
    if (!frase) return avisar('Fale ou escreva o que aconteceu.');
    const r = entender(frase, [...produtos(), ...kits()], clientes());
    if (!r.itens.length) return avisar('Não entendi o produto. Tente: “2 cremes para a Maria”.');
    if (rasc.itens.length) {
      if (!(await perguntar('Há uma movimentação não terminada', 'Quer descartar a anterior e usar o que você falou agora?', 'Descartar e usar esta'))) return;
    }
    rasc = VAZIO();
    rasc.perguntarTipo = !r.tipo;
    mudarMotivo(r.motivo || 'venda');
    if (r.cliente) r.cliente.certo ? (rasc.clienteId = r.cliente.certo.id) : (rasc.clienteNovo = { nome: r.cliente.nome, opcoes: r.cliente.opcoes.map((c) => c.id) });
    rasc.itens = r.itens.map((i) => (i.produto && kit(i.produto.id)
      ? { kitId: i.produto.id, qtd: i.qtd, valor: i.valor ?? valorKit(i.produto), valorDito: i.valor != null }
      : {
        produtoId: i.produto?.id || null, qtd: i.qtd, valor: i.valor ?? (i.produto ? valorPadrao(i.produto) : null), valorDito: i.valor != null, validade: null,
        frase: i.produto ? null : i.nome, opcoes: i.produto ? null : i.opcoes.map((p) => p.id),
      }));
    separarNaCompra();
    guardarRasc();
    fraseAtual = '';
    troca('movimento');
  },
  confirmar: () => tentar(async () => {
    if (rasc.perguntarTipo) return apontar('.escolha', 'Escolha se é entrada ou saída.');
    limparRasc();
    if (!rasc.itens.length) return desenhar(true);
    if (rasc.itens.some((i) => !i.kitId && !produto(i.produtoId))) return apontar('.item.falta', 'Falta dizer qual é o produto marcado.');
    if (rasc.clienteNovo?.opcoes?.length) return apontar('.escolheCliente', 'Escolha qual é o cliente.');
    const { itens, kits: vendidos } = N.abrirKits(rasc.itens, kit, produto);
    const g = { produtos: [], operacoes: [], clientes: [] };
    const mudados = new Map();
    const pegar = (id) => mudados.get(id) || produto(id);
    const juntar = (r) => { r.produtos.forEach((p) => mudados.set(p.id, p)); g.operacoes.push(r.operacao); };
    if (rasc.tipo === 'saida') {
      const f = N.faltas(itens, produto);
      if (f.length) {
        const ok = await perguntar('O estoque não bate', f.map((x) => `${x.produto.nome}: o aplicativo diz ${x.tem}, mas você está tirando ${x.qtd}.`).join(' ') + ' Se você tem as peças em mãos, pode acertar o estoque e continuar.', 'Acertar e continuar');
        if (!ok) return;
        juntar(N.aplicar({ motivo: 'ajuste_mais', data: new Date(Date.now() - 1).toISOString(), itens: f.map((x) => ({ produtoId: x.produto.id, qtd: x.falta })) }, pegar));
      }
    }
    let c = cliente(rasc.clienteId);
    if (rasc.clienteNovo) { c = { id: N.novoId(), nome: rasc.clienteNovo.nome, telefone: '', obs: '' }; g.clientes.push(c); }
    juntar(N.aplicar({ motivo: rasc.motivo, cliente: c, itens, kits: vendidos }, pegar));
    g.produtos = [...mudados.values()];
    await gravar(g);
    anotada(g.operacoes.at(-1));
    rasc = VAZIO();
    guardarRasc();
    troca('inicio');
  }),
  async verOp(d) {
    const o = dados.operacoes.find((x) => x.id === d.id), v = N.totalOperacao(o);
    const r = await folha(h`<h2>${N.MOTIVOS[o.motivo].nome}</h2><p class="suave">${dataHora(o.data)}${o.clienteNome ? ' · ' + o.clienteNome : ''}</p>
      <div class="lista">${N.linhasOperacao(o).map((i) => h`<div class="linha"><span class="meio"><span class="nome">${nomeLinha(i)}</span><span class="suave menor">${i.qtd}${i.valor != null ? ' × ' + N.dinheiro(i.valor) : ' un.'}</span>${i.itens ? h`<span class="suave menor">Dentro: ${i.itens.map((x) => `${x.qtd} ${x.nome}`).join(', ')}</span>` : ''}</span>${i.valor != null ? h`<span class="forte">${N.dinheiro(i.valor * i.qtd)}</span>` : ''}</div>`)}</div>
      ${v ? h`<div class="total"><span>Total</span><span>${N.dinheiro(v)}</span></div>` : h`<p></p>`}
      <div class="pilha">${o.desfeita ? h`<p class="suave">Desfeita em ${dataHora(o.desfeita)}.</p>` : h`<button class="btn perigo" data-v="d">Desfazer esta movimentação</button>`}<button class="btn sec" data-v="">Fechar</button></div>`);
    if (r !== 'd' || !(await perguntar('Desfazer?', o.tipo === 'saida' ? 'As peças voltam para o estoque.' : 'As peças que entraram serão retiradas do estoque.', 'Desfazer', 'Voltar', 'perigo'))) return;
    tentar(async () => { const x = N.desfazer(o, produto); await gravar({ produtos: x.produtos, operacoes: [x.operacao] }); avisar('Movimentação desfeita.'); desenhar(true); });
  },
  async acertar(d) {
    const p = produto(d.id), tem = N.estoque(p);
    const v = await folha(h`<h2>Quantos você tem de verdade?</h2><p class="suave">O aplicativo diz ${tem}.</p><form><input class="campo" name="q" type="number" inputmode="numeric" min="0" step="1" required value="${tem}" aria-label="Quantidade contada"><p></p><button class="btn">Salvar</button></form>`,
      (el, fim) => { $('form', el).onsubmit = (e) => { e.preventDefault(); fim(e.target.q.value); }; });
    if (v == null) return;
    const dif = Math.max(0, parseInt(v) || 0) - tem;
    if (!dif) return;
    tentar(async () => {
      const r = N.aplicar({ motivo: dif > 0 ? 'ajuste_mais' : 'ajuste_menos', itens: [{ produtoId: p.id, qtd: Math.abs(dif) }] }, produto);
      await gravar({ produtos: r.produtos, operacoes: [r.operacao] });
      avisar('Quantidade corrigida.');
      desenhar(true);
    });
  },
  async ligarCodigo(d) {
    const c = await lerCodigo(), p = produto(d.id);
    if (!c) return;
    if (p.codigos?.includes(c)) return avisar('Este código já está neste produto.');
    const outros = comCodigo(c);
    if (outros.length && !(await perguntar('Código repetido', `Este código já está em “${outros[0].nome}”. Se usar nos dois, o aplicativo vai perguntar qual é na hora de escanear.`, 'Usar nos dois'))) return;
    tentar(async () => { await gravar({ produtos: [{ ...p, codigos: [...(p.codigos || []), c] }] }); avisar('Código adicionado.'); desenhar(true); });
  },
  async apagarProduto(d) {
    const p = produto(d.id);
    const nos = kits().filter((k) => k.itens.some((i) => i.produtoId === p.id));
    const mudados = nos.map((k) => ({ ...k, itens: k.itens.filter((i) => i.produtoId !== p.id) }));
    const vazios = mudados.filter((k) => !k.itens.length);
    const juntos = (l) => l.map((k) => `“${k.nome}”`).join(', ').replace(/, ([^,]*)$/, ' e $1');
    const aviso = (nos.length ? ` Ele sai também ${nos.length === 1 ? 'do kit' : 'dos kits'} ${juntos(nos)}.` : '')
      + (vazios.length ? ` ${vazios.length === 1 ? 'O kit' : 'Os kits'} ${juntos(vazios)} ${vazios.length === 1 ? 'fica vazio e será apagado' : 'ficam vazios e serão apagados'}.` : '');
    if (!(await perguntar('Apagar este produto?', `“${p.nome}” sai da lista${N.estoque(p) ? `, com ${pecas(N.estoque(p))} no estoque` : ''}. O histórico continua, mas não dá para recuperar o produto.${aviso}`, 'Apagar', 'Voltar', 'perigo'))) return;
    tentar(async () => {
      await gravar({ apagarProdutos: [p.id], kits: mudados.filter((k) => k.itens.length), apagarKits: vazios.map((k) => k.id) });
      rasc.itens = rasc.itens.filter((i) => i.produtoId !== p.id);
      limparRasc();
      for (const i of rasc.itens) if (i.kitId && !i.valorDito) i.valor = valorKit(kit(i.kitId));
      guardarRasc();
      avisar('Produto apagado.');
      troca('produtos');
    });
  },
  async apagarCliente(d) {
    if (!(await perguntar('Apagar este cliente?', 'As vendas feitas continuam no histórico.', 'Apagar', 'Voltar', 'perigo'))) return;
    tentar(async () => { await gravar({ apagarClientes: [d.id] }); if (rasc.clienteId === d.id) rasc.clienteId = null; guardarRasc(); avisar('Cliente apagado.'); troca('clientes'); });
  },
  backup: () => tentar(async () => {
    const b = await exportar();
    const d = new Date();
    const dia = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
    await nativo.guardarArquivo(`meu-estoque-${dia}.json`, JSON.stringify(b));
    await gravar({ config: { ultimoBackup: d.toISOString() } });
    desenhar(true);
  }),
  async desfazerRestauro() {
    if (!(await perguntar('Voltar ao que era antes?', 'Os dados de antes da recuperação voltam, e os de agora serão trocados.', 'Voltar ao que era'))) return;
    tentar(async () => { await restaurar(dados.config.antes); await gravar({ config: { antes: null } }); rasc = VAZIO(); guardarRasc(); avisar('Pronto, voltou ao que era antes.'); desenhar(); });
  },
};


// ---------- acoes so da caderneta ----------
const clienteOriginal = A.cliente, descartarOriginal = A.descartar;
Object.assign(A, {
  descartar: async () => { await descartarOriginal(); if (!rasc.itens.length) perguntado = false; },
  chegou: () => comecar(null, 'compra'),
  anotar: (d) => { if (d.c === 'falar') return vai('ditar'); comecar(null, d.c); },
  async contei() { const p = await escolherProduto('Qual produto você contou?'); if (p) await A.acertar({ id: p.id }); },
  async semVender(d) {
    const m = await folha(h`<h2>Saiu como?</h2><div class="pilha"><button class="btn" data-v="uso">Usei para mim</button><button class="btn" data-v="perda">Perdeu ou quebrou</button><button class="btn" data-v="devolucao">Devolvi ao fornecedor</button><button class="btn" data-v="">Voltar</button></div>`);
    if (m) comecar(produto(d.id), m);
  },
  async naoVenda() {
    const m = await folha(h`<h2>O que foi então?</h2><div class="pilha">${Object.entries(N.MOTIVOS).filter(([k, x]) => !x.interno && k !== 'venda').map(([k, x]) => h`<button class="btn" data-v="${k}">${x.nome}</button>`)}<button class="btn" data-v="">Voltar</button></div>`);
    if (m) { mudarMotivo(m); desenhar(true); }
  },
  ontem() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    if (!dados.operacoes.some((o) => new Date(o.data).toDateString() === d.toDateString())) return avisar('Nada anotado ontem.');
    filtroH = '';
    vai('historico');
  },
  filtroH: (d) => { filtroH = d.c; limiteH = 50; desenhar(true); },
  async desfazerRecem() {
    const o = dados.operacoes.find((x) => x.id === recem);
    if (!o || o.desfeita) return;
    tentar(async () => { const x = N.desfazer(o, produto); await gravar({ produtos: x.produtos, operacoes: [x.operacao] }); tiraEl.innerHTML = ''; avisar('Movimentação desfeita.'); desenhar(true); });
  },
  ajudaVoz: () => folha(h`<h2>Voz sem internet</h2><p>Para falar sem internet, o Android precisa ter o português do Brasil baixado. Na maioria dos celulares fica em <b>Configurações › Sistema › Idiomas › Reconhecimento de voz no dispositivo</b>. O caminho pode mudar conforme o aparelho.</p><p class="det">Escanear, buscar, escrever a frase e guardar funcionam sem internet.</p><button class="btn" data-v="">Fechar</button>`),
  // passo 1: pegar, mais e menos
  pegar(d, el) {
    const x = kit(d.id) || produto(d.id), origem = el.querySelector('.mini');
    const copia = origem?.getBoundingClientRect();
    porEscolha(x);
    repintaVenda(d.id);
    if (copia) voar($(`.prod[data-p="${CSS.escape(d.id)}"] .mini`));
  },
  mais(d, el) { A.pegar(d, el.closest('.prod')); },
  menos(d) {
    const i = [...rasc.itens].reverse().find((x) => (x.kitId || x.produtoId) === d.id);
    if (!i) return;
    if (--i.qtd <= 0) rasc.itens.splice(rasc.itens.indexOf(i), 1);
    guardarRasc();
    repintaVenda(d.id);
    pulsar();
  },
  qtd(d) {
    const i = rasc.itens[d.k];
    i.qtd = Math.max(1, i.qtd + Number(d.d));
    $(`.iq[data-k="${d.k}"]`).value = i.qtd;
    totalizar();
    pulsar();
  },
  async scanVenda() {
    const c = await lerCodigo();
    if (!c) return;
    let p;
    if (comCodigo(c).length) p = await produtoDoCodigo(c);
    else {
      const v = await folha(h`<h2>Produto ainda não cadastrado</h2><p class="suave">Código ${c}</p><div class="pilha"><button class="btn forte" data-v="novo">Cadastrar este produto</button><button class="btn" data-v="ligar">É um produto que já tenho</button><button class="btn" data-v="">Cancelar</button></div>`);
      if (v === 'novo') {
        rasc.itens.push({ produtoId: null, qtd: 1, valor: null, frase: 'código ' + c, codigo: c, opcoes: [] });
        guardarRasc();
        return A.itemCadastrar({ k: rasc.itens.length - 1 });
      }
      if (v !== 'ligar') return;
      p = await escolherProduto('De qual produto é este código?');
      if (!p) return;
      p = { ...p, codigos: [...(p.codigos || []), c] };
      await gravar({ produtos: [p] });
    }
    if (!p) return;
    porItem(p);
    repintaVenda(p.id);
    voar($(`.prod[data-p="${CSS.escape(p.id)}"] .mini`));
    avisar(`${p.nome} adicionado.`);
  },
  montarNaVenda: () => montarKit(),
  continuar() {
    if (!rasc.itens.length) return avisar('Adicione um produto.');
    if (doPasso3) { doPasso3 = false; return history.back(); }
    vai(rasc.clienteId || rasc.clienteNovo || perguntado ? 'movimento' : 'quem');
  },
  maisProduto() { doPasso3 = true; buscaVenda = ''; vai('venda'); },
  escolheu(d) { rasc.clienteId = d.id; rasc.clienteNovo = null; perguntado = true; guardarRasc(); seguir(); },
  semCliente() { rasc.clienteId = rasc.clienteNovo = null; perguntado = true; guardarRasc(); seguir(); },
  clienteDito() { rasc.clienteNovo.opcoes = []; perguntado = true; guardarRasc(); seguir(); },
  async clienteNova() {
    const nome = await folha(h`<h2>Cliente nova</h2><form><label class="rot">Nome<input class="campo" name="n" maxlength="80" autocomplete="off"></label><button class="btn forte">Continuar</button></form>`,
      (el, fim) => { $('form', el).onsubmit = (e) => { e.preventDefault(); const t = e.target.n.value.trim(); if (t) fim(t); else avisar('Escreva o nome do cliente.'); }; $('input', el).focus(); });
    if (!nome) return;
    const ja = clientes().find((c) => N.semAcento(c.nome) === N.semAcento(nome));
    rasc.clienteId = ja?.id || null;
    rasc.clienteNovo = ja ? null : { nome, opcoes: [] };
    perguntado = true;
    guardarRasc();
    seguir();
  },
  async cliente() {
    if (rasc.clienteNovo?.opcoes?.length) return clienteOriginal();
    if (rasc.motivo === 'venda') { quemVolta = true; buscaQuem = ''; return vai('quem'); }
    return clienteOriginal();
  },
  async venderPara(d) {
    if (rasc.itens.length && !(await perguntar('Há uma movimentação não terminada', 'Quer descartar a anterior e começar esta?', 'Descartar e começar'))) return;
    rasc = VAZIO(); rasc.clienteId = d.id; perguntado = true; guardarRasc(); buscaVenda = ''; vai('venda');
  },
  abrir(d) { aberta = aberta === d.id ? null : d.id; pintaClientes(); $(`[data-a="abrir"][data-id="${CSS.escape(d.id)}"]`)?.focus({ preventScroll: true }); },
  verKits: (d) => { filtroP.kits = !!d.c; filtroP.t = ''; desenhar(true); },
  cat: (d) => { filtroP.c = d.c; desenhar(true); },
  async kitPorScan(d) { rascKit = novoRascKit(d.id); vai('kitEditar/' + d.id); A.kitScan(); },
  async outro() {
    const { ref, hoje, primeiro } = refVisao(), ano = visao.tipo === 'ano', l = [];
    for (let d = new Date(hoje.getFullYear(), ano ? 0 : hoje.getMonth(), 1); ano ? d.getFullYear() >= primeiro.getFullYear() : d >= primeiro; d = ano ? new Date(d.getFullYear() - 1, 0, 1) : new Date(d.getFullYear(), d.getMonth() - 1, 1)) l.push(d);
    const v = await folha(h`<h2>${ano ? 'Qual ano?' : 'Qual mês?'}</h2><div class="pilha">${l.map((d) => h`<button class="btn" data-v="${d.getFullYear()}-${d.getMonth()}">${ano ? d.getFullYear() : maiuscula(data(d, { month: 'long', year: 'numeric' }))}</button>`)}</div>`);
    if (!v) return;
    const [a, m] = v.split('-').map(Number);
    visao.ref = new Date(a, ano ? ref.getMonth() : m, 1);
    desenhar(true);
  },
});
let doPasso3 = false;

// ---------- desenho ----------
const ABAS = ['inicio', 'produtos', 'clientes', 'contas'];
let telaAtual = null, rotaAntes = null, pilha = [], relogioAnda;
function ajustarBarra() {
  peEl.classList.remove('solto');
  const alto = peEl.offsetHeight + barra.offsetHeight > innerHeight * 0.42;
  peEl.classList.toggle('solto', alto);
  const r = document.documentElement.style;
  r.setProperty('--nav', barra.offsetHeight + 'px');
  r.setProperty('--baixo', (barra.offsetHeight + (alto ? 0 : peEl.offsetHeight)) + 'px');
}
addEventListener('resize', ajustarBarra);
function desenhar(manter) {
  const rota = location.hash.slice(2) || 'inicio';
  const [r, ...ar] = rota.split('/');
  const nome = Object.hasOwn(T, r) ? r : 'inicio';
  const f = T[nome];
  if (telaAtual !== f) telaAtual?.sair?.();
  telaAtual = f;
  if (r !== 'novo') { voltaItem = null; prefill = ''; voltaKit = false; }
  if (r !== 'kitEditar' && !voltaKit) rascKit = null; // saiu da montagem: descarta
  if (r !== 'venda' && r !== 'quem' && r !== 'novo' && r !== 'ditar' && r !== 'kitEditar') doPasso3 = false;
  if (r !== 'quem') quemVolta = r === 'movimento' ? false : quemVolta;
  limparRasc();
  const y = scrollY, foco = manter === true ? marcaDoFoco() : null;
  const q = f(...ar);
  tela.innerHTML = `<header>${q.capa}</header><div class="corpo">${q.meio}</div>`;
  peEl.innerHTML = q.pe || '';
  barra.innerHTML = [['inicio', 'hoje', 'Hoje'], ['produtos', 'produtos', 'Produtos'], ['clientes', 'clientes', 'Clientes'], ['contas', 'contas', 'Contas']]
    .map(([k, i, n]) => h`<button data-aba="${k}" ${new Pronto(k === q.aba ? 'aria-current="page"' : '')}>${ic(i)}<span>${n}</span></button>`).join('');
  if (nome === 'quem') f.depois(ar[0], q); else f.depois?.(...ar);
  carregarFotos(tela);
  ajustarBarra();
  if (rota !== rotaAntes) {
    const volta = pilha.at(-2) === rota;
    if (rotaAntes !== null) {
      tela.dataset.anda = ABAS.includes(r) && ABAS.includes(rotaAntes.split('/')[0]) ? 'aba' : volta ? 'volta' : 'frente';
      clearTimeout(relogioAnda);
      relogioAnda = setTimeout(() => delete tela.dataset.anda, 260);
    }
    if (volta) pilha.pop(); else if (ABAS.includes(r)) pilha = [rota]; else pilha.push(rota);
    rotaAntes = rota;
  }
  scrollTo(0, manter === true ? y : 0);
  focar(foco);
  if (nome === 'historico' && !manter) {
    const d = new Date(); d.setDate(d.getDate() - 1);
    if (viOntem) { viOntem = false; $(`[data-dia="${d.toDateString()}"]`)?.scrollIntoView(); }
  }
}
let viOntem = false;
addEventListener('hashchange', () => { fecharFolha?.(null); desenhar(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ir],[data-a],[data-aba]');
  if (!b || e.target.closest('.fundo')) return;
  if (b.dataset.aba) return b.dataset.aba === (location.hash.slice(2) || 'inicio') ? scrollTo(0, 0) : troca(b.dataset.aba);
  if (b.dataset.ir) return vai(b.dataset.ir);
  if (b.dataset.a === 'ontem') viOntem = true;
  A[b.dataset.a]?.({ ...b.dataset }, b);
});

abrir().then(semear).then(desenhar).catch((e) => {
  console.error(e);
  tela.innerHTML = '<div class="bloco"><h2>Não consegui abrir os dados</h2><p>Feche o aplicativo e abra de novo. Se continuar, veja se o celular está sem espaço. Não desinstale o aplicativo: isso apaga os dados.</p></div>';
});
