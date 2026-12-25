import { semear } from '../atual/js/semear.js';
import * as N from '../atual/js/nucleo.js';
import { dados, abrir, gravar, foto, exportar, restaurar } from '../atual/js/banco.js';
import { entender } from '../atual/js/ditado.js';
import * as nativo from '../atual/js/nativo.js';
import { IC, formas, tinta } from './desenhos.js';

// ---------- apoio de tela ----------
const $ = (s, r = document) => r.querySelector(s);
const tela = $('#tela'), folhaEl = $('#folha'), avisoEl = $('#aviso'), barra = $('#barra');

class Pronto { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const val = (v) => (v == null || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Pronto ? v.s : esc(v));
const h = (t, ...v) => new Pronto(t.reduce((s, x, i) => s + val(v[i - 1]) + x));


const ic = (n) => new Pronto(`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`);
const parado = matchMedia('(prefers-reduced-motion: reduce)');
const anima = (el, quadros, opcoes) => (el && !parado.matches ? el.animate(quadros, { easing: 'cubic-bezier(.16,1,.3,1)', duration: 240, ...opcoes }) : null);

function porAviso() {
  // no balcao os botoes ficam embaixo: o aviso sobe para cima da prateleira, que nao se toca
  const pr = $('.prateleira', tela);
  avisoEl.style.bottom = `${pr ? Math.max(8, innerHeight - pr.getBoundingClientRect().bottom + 4) : barra.offsetHeight + ($('.total', tela)?.offsetHeight || 0) + 8}px`;
}
// aviso curto embaixo; com "desfazer" ganha o botao e dura mais
let tempoAviso;
function avisar(t, desfazer) {
  const some = () => { avisoEl.classList.remove('ve'); avisoEl.textContent = ''; };
  avisoEl.textContent = t;
  if (desfazer) {
    const b = document.createElement('button');
    b.textContent = 'Desfazer';
    b.onclick = () => { some(); desfazer(); };
    avisoEl.append(b);
  }
  porAviso();
  avisoEl.classList.add('ve');
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(some, desfazer ? 7000 : 4200);
}


// A tela e redesenhada inteira; isto devolve o foco ao mesmo controle (teclado e TalkBack).
const marcaDoFoco = () => { const e = document.activeElement; return e && tela.contains(e) ? { ...e.dataset, idEl: e.id } : null; };
function focar(m) {
  if (!m || (!m.idEl && !m.a && !m.ir && !m.k)) return;
  const e = [...tela.querySelectorAll('button,input,select,textarea')].find((x) => (m.idEl ? x.id === m.idEl : ['a', 'ir', 'k', 'd', 'id', 'c', 't'].every((k) => x.dataset[k] === m[k])));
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
function folha(conteudo, ligar) {
  fecharFolha?.(null);
  const antes = marcaDoFoco();
  return new Promise((ok) => {
    folhaEl.innerHTML = `<div class="folha" role="dialog" aria-modal="true" aria-labelledby="tituloFolha" tabindex="-1">${conteudo}</div>`;
    const t = $('h2', folhaEl);
    if (t) {
      t.id = 'tituloFolha';
      const cab = document.createElement('header');
      t.before(cab);
      cab.append(t);
      cab.insertAdjacentHTML('beforeend', `<button class="redondo" data-v="" aria-label="Fechar">${ic('x')}</button>`);
    }
    tela.inert = barra.inert = true;
    folhaEl.hidden = false;
    avisoEl.classList.remove('ve');
    anima(folhaEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
    anima(folhaEl.firstElementChild, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 280 });
    const fim = (v) => {
      if (fecharFolha !== fim) return;
      fecharFolha = null;
      descer();
      folhaEl.hidden = true; folhaEl.innerHTML = ''; tela.inert = barra.inert = false; focar(antes); ok(v);
    };
    fecharFolha = fim;
    folhaEl.onclick = (e) => {
      if (e.target === folhaEl) return fim(null);
      const b = e.target.closest('[data-v]');
      if (!b) return;
      origem = desenhoEm(b);
      fim(b.dataset.v || null);
    };
    folhaEl.firstElementChild.focus({ preventScroll: true });
    ligar?.(folhaEl.firstElementChild, fim);
  });
}
// a folha desce numa copia que nao recebe toque: a tela de baixo ja responde
function descer() {
  if (parado.matches) return;
  const copia = folhaEl.cloneNode(true);
  copia.removeAttribute('id');
  copia.className = 'veu saindo';
  copia.inert = true;
  document.body.append(copia);
  anima(copia, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
  const a = anima(copia.firstElementChild, [{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => copia.remove(), a ? 220 : 0);
}

// ---------- o produto cai na venda ----------
let origem = null, chegou = null;
const desenhoEm = (el) => { const d = el.querySelector('.d'); return d ? { r: d.getBoundingClientRect(), no: d.cloneNode(true) } : null; };
const ultimoDe = (id) => [...rasc.itens].reverse().find((i) => i.produtoId === id || i.kitId === id);
// chamado depois de por algo na lista: redesenha com o item em destaque
function entrou(item) {
  destaque = item;
  chegou = item;
  desenhar(true);
}
function cair() {
  const alvo = $('.destaque .d', tela) || $('.total .v', tela);
  if (!alvo || parado.matches) { origem = null; return; }
  const b = alvo.getBoundingClientRect();
  if (!origem) { anima(alvo, [{ transform: 'translateY(-36px) scale(1.15)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280 }); return; }
  const { r, no } = origem;
  origem = null;
  const voo = document.createElement('div');
  voo.className = 'voo';
  Object.assign(voo.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  voo.append(no);
  document.body.append(voo);
  alvo.style.opacity = 0;
  const dx = b.left + b.width / 2 - (r.left + r.width / 2), dy = b.top + b.height / 2 - (r.top + r.height / 2);
  anima(voo, [{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(${Math.min(b.width / r.width, 2.4)})` }], { duration: 300, fill: 'forwards' });
  setTimeout(() => { voo.remove(); alvo.style.opacity = ''; }, 300);
}

const perguntar = (titulo, texto, sim, nao = 'Voltar', classe = '') =>
  folha(h`<h2>${titulo}</h2><p>${texto}</p><div class="pilha"><button class="btn ${classe}" data-v="sim">${sim}</button><button class="btn sec" data-v="">${nao}</button></div>`)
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

const TELAS_BASE = ['inicio', 'produtos', 'caixa'];
function voltar() {
  const [r] = location.hash.slice(2).split('/');
  if (TELAS_BASE.includes(r) || r === 'concluida') troca('inicio');
  else if (history.length > 1) history.back();
  else troca('inicio');
}

const topo = (titulo, extra = '', volta = true) => h`<header class="cab">${volta ? h`<button class="redondo" data-a="voltar" aria-label="Voltar">${ic('voltar')}</button>` : ''}<h1>${titulo}</h1>${extra}</header>`;
const corpo = (conteudo, pe = '', cls = '') => h`<div class="corpo ${cls}">${conteudo}</div>${pe}`;
const rodape = (conteudo, cls = '') => h`<div class="total rodape ${cls}">${conteudo}</div>`;
const redondo = (icone, nome, atr) => h`<button class="redondo" aria-label="${nome}" ${new Pronto(atr)}>${ic(icone)}</button>`;
const des = (p, cls = 'd', traco) => new Pronto(p.temFoto
  ? `<img class="${cls} foto" data-foto="${esc(p.id)}" alt="">`
  : `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${formas({ id: p.id, nome: p.nome || '', desenho: p.desenho || N.tipoDesenho(p) }, traco)}</svg>`);
const desKit = (cls = 'd') => des({ id: 'kit', nome: '', desenho: 'kit' }, cls);
const mini = (p) => des(p);
const iniciais = (nome, cls = '') => {
  const t = String(nome || '?').trim().split(/\s+/).filter((w) => !/^(da|das|de|do|dos)$/i.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  return h`<span class="iniciais i${[...String(nome)].length % 3} ${cls}" aria-hidden="true">${t}</span>`;
};
const alerta = (conteudo, cls = '', icone = 'alerta') => h`<div class="alerta ${cls}">${ic(icone)}<div>${conteudo}</div></div>`;
const chip = (rotulo, sim, atr, icone) => h`<button type="button" class="chip ${sim ? 'on' : ''}" aria-pressed="${String(!!sim)}" ${new Pronto(atr)}>${icone ? ic(icone) : ''}${rotulo}</button>`;
const reais = (v) => (v == null ? 'Sem preço' : N.dinheiro(v));
// linha de escolha: nas folhas o "+" mostra que o toque poe na lista
const linhaProduto = (p, atr = 'data-ir="produto/' + p.id + '"') => h`<button class="linha" ${new Pronto(atr)}>${des(p)}<span class="meio"><span class="nome">${p.nome}</span><span class="suave menor">${[p.marca, p.preco != null && N.dinheiro(p.preco)].filter(Boolean).join(' · ')}</span><span class="menor ${N.estoque(p) ? 'suave' : 'zero'}">tem ${N.estoque(p)}</span></span>${atr.startsWith('data-v') ? h`<span class="redondo mais" aria-hidden="true">${ic('mais')}</span>` : ''}</button>`;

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

const miniKit = () => desKit();
const linhaKit = (k, atr = 'data-ir="kit/' + k.id + '"') => {
  const preco = N.precoKit(k, produto), da = N.disponivelKit(k, produto);
  return h`<button class="linha" ${new Pronto(atr)}>${desKit()}<span class="meio"><span class="nome">${k.nome}</span><span class="suave menor">${preco != null ? N.dinheiro(preco) : 'Sem preço'}</span><span class="menor ${da ? 'suave' : 'zero'}">dá para montar ${da}</span></span>${atr.startsWith('data-v') ? h`<span class="redondo mais" aria-hidden="true">${ic('mais')}</span>` : ''}</button>`;
};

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
      $('.lista', el).innerHTML = l.map((c) => h`<button class="linha" data-v="id:${c.id}">${iniciais(c.nome)}<span class="nome">${c.nome}</span></button>`).join('')
        + (t && !existe ? h`<button class="linha" data-v="novo:${t}"><span class="iniciais i0" aria-hidden="true">+</span><span class="nome">Cadastrar “${t}”</span></button>` : '')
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

// ---------- balcao ----------
const T = {};
const vendasDeHoje = () => dados.operacoes.filter((o) => o.motivo === 'venda' && !o.desfeita && new Date(o.data).toDateString() === new Date().toDateString());
const totalRasc = () => rasc.itens.reduce((s, i) => s + (i.valor || 0) * i.qtd, 0);
const pecasRasc = () => rasc.itens.reduce((s, i) => s + i.qtd, 0);

// quatro frascos e joias dos produtos dela, para a prateleira da tela inicial
function mostruario(ps) {
  const livres = ps.filter((p) => !p.temFoto), usados = new Set();
  return ['creme', 'perfume', 'colar', 'perfume'].map((tipo) => {
    const p = livres.find((x) => !usados.has(x.id) && N.tipoDesenho(x) === tipo) || livres.find((x) => !usados.has(x.id));
    if (p) usados.add(p.id);
    return p;
  }).filter(Boolean);
}
T.inicio = () => {
  const ps = produtos(), a = N.avisos(ps), v = vendasDeHoje();
  const ult = dados.config.ultimoBackup;
  const dias = ult ? Math.floor((Date.now() - new Date(ult)) / 864e5) : null;
  const recados = [
    a.vencendo.length && `${a.vencendo.length} ${a.vencendo.length === 1 ? 'vencido ou vencendo' : 'vencidos ou vencendo'}`,
    a.baixos.length && `${a.baixos.length} acabando`,
    ps.length && (dias == null || dias >= 7) && (dias == null ? 'faça o primeiro backup' : `faça backup, já são ${dias} dias`),
  ].filter(Boolean);
  const andamento = !rasc.itens.length ? '' : h`<button class="bt branco andamento" data-ir="movimento"><span>Continuar ${rasc.motivo === 'venda' ? 'a venda' : rasc.tipo === 'entrada' ? 'a entrada' : 'a saída'}: ${plural(pecasRasc(), 'item', 'itens')}</span>${rasc.motivo === 'venda' ? h`<span class="v">${N.dinheiro(totalRasc())}</span>` : ''}</button>`;
  return corpo(h`
  <div class="topo-marca"><div class="filete"><svg viewBox="0 0 18 16" fill="currentColor" aria-hidden="true"><path d="M9 0c1.6 5 4 7 9 8-5 1-7.4 3-9 8-1.6-5-4-7-9-8 5-1 7.4-3 9-8z"/></svg></div><h1>Meu Estoque</h1><div class="filete"></div></div>
  <button class="hoje" data-ir="historico"><span>${v.length ? `Hoje você vendeu, em ${plural(v.length, 'venda', 'vendas')}` : 'Hoje você ainda não vendeu'}</span><span class="v">${N.dinheiro(v.reduce((s, o) => s + N.totalOperacao(o), 0))}</span></button>
  ${recados.length ? h`<button class="recado" data-ir="avisos">${ic('alerta')}<span>${maiuscula(recados.join(', '))}</span></button>` : ''}
  <div class="prateleira" aria-hidden="true">${mostruario(ps).map((p) => des(p, 'vidro', '#FFFFFF'))}</div>
  ${andamento}
  <button class="moldura m-rosa vender" data-a="vender"><b>Vender</b><span>Escanear, procurar, falar ou kit</span></button>
  <div class="duo"><button class="bt verde borda" data-a="chegouMercadoria">${ic('chegou')}Chegou mercadoria</button><button class="bt branco" data-ir="preco">${ic('preco')}Ver preço</button></div>`, '', 'balcao');
};

// Ver preco: so consulta. Nada e gravado ate tocar em "Vender este".
T.preco = (id) => {
  const p = id && produto(id), k = id && !p && kit(id), x = p || k;
  if (!x) {
    return h`${topo('Ver preço')}${corpo(h`
    <p>Escaneie o código ou procure pelo nome. O preço aparece bem grande.</p>
    <div class="pilha embaixo"><button class="bt cheio alto" data-a="precoScan">${ic('scan')}Escanear</button><button class="bt fio alto" data-a="precoNome">${ic('lupa')}Procurar</button></div>`)}`;
  }
  const tem = p ? N.estoque(p) : N.disponivelKit(k, produto);
  return h`${topo('Ver preço')}${corpo(h`
  <section class="moldura m-rosa rot grande">${p ? des(p) : desKit()}<h2>${x.nome}</h2><p>${p ? p.marca : conteudoKit(k)}</p><span class="v">${reais(p ? p.preco : N.precoKit(k, produto))}</span><p class="forte">${p ? (tem ? `Você tem ${tem} no estoque` : 'Acabou no estoque') : `Dá para montar ${tem}`}</p></section>
  <button class="texto centro" data-ir="${p ? 'produto' : 'kit'}/${x.id}">Ver ${p ? 'o produto' : 'o kit'}</button>
  <div class="pilha embaixo"><button class="bt cheio" data-a="venderEste" data-id="${x.id}">Vender este</button><div class="par"><button class="bt fio" data-a="precoScan">${ic('scan')}Escanear outro</button><button class="bt fio" data-a="precoNome">${ic('lupa')}Procurar</button></div></div>`)}`;
};

T.caixa = () => {
  const m = N.painel(produtos(), clientes(), dados.operacoes, { tipo: 'mes' });
  const ult = dados.config.ultimoBackup;
  const entrada = (ir, icone, nome, detalhe) => h`<button class="entrada" data-ir="${ir}">${ic(icone)}<span class="meio"><b>${nome}</b><small>${detalhe}</small></span>${ic('frente')}</button>`;
  return h`${topo('Caixa', '', false)}${corpo(h`
  <button class="moldura m-azul mes" data-a="verVendas"><span>${m.lucro < 0 ? 'Prejuízo deste mês' : 'Lucro deste mês'}</span><span class="v">${N.dinheiro(Math.abs(m.lucro))}</span><span>Você vendeu ${N.dinheiro(m.receita)}</span></button>
  <div class="pilha">
    ${entrada('vendas', 'preco', 'Resultado', 'Mês, ano e tudo')}
    ${entrada('clientes', 'gente', 'Clientes', plural(dados.clientes.size, 'cadastrada', 'cadastradas'))}
    ${entrada('historico', 'relogio', 'Histórico', 'Ver e desfazer')}
    ${entrada('mais', 'nuvem', 'Avisos e backup', ult ? 'Última cópia: ' + diaCurto(ult) : 'Nenhuma cópia feita')}
  </div>`)}`;
};

// ---------- vendas ----------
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
const escolha = (acao, opcoes, atual) => h`<div class="escolha">${opcoes.map(([k, n]) => h`<button class="${k === atual ? 'sim' : ''}" aria-pressed="${String(k === atual)}" data-a="${acao}" data-c="${k}">${n}</button>`)}</div>`;
const verTodos = (qual, total) => (total > 5 ? h`<button class="link centro" data-a="todos" data-c="${qual}">${visao[qual] ? 'Ver só os 5 primeiros' : `Ver todos (${total})`}</button>` : '');

function seletor() {
  const { ref, hoje, primeiro } = refVisao(), ano = visao.tipo === 'ano';
  const antes = ano ? ref.getFullYear() > primeiro.getFullYear() : ref > primeiro;
  const depois = ano ? ref.getFullYear() < hoje.getFullYear() : ref < hoje;
  const seta = (d, pode, icone, nome) => h`<button data-a="passo" data-d="${d}" aria-label="${nome}" ${pode ? '' : 'disabled'}>${ic(icone)}</button>`;
  return h`<div class="seletor">${seta(-1, antes, 'tras', ano ? 'Ano anterior' : 'Mês anterior')}<strong aria-live="polite">${ano ? ref.getFullYear() : data(ref, { month: 'long', year: 'numeric' })}</strong>${seta(1, depois, 'frente', ano ? 'Próximo ano' : 'Próximo mês')}</div>`;
}

function fraseComparacao(p) {
  const c = p.comparacao;
  if (!c) return '';
  const alvo = c.incompleto ? 'até ' + data(c.ate, { day: 'numeric', month: 'long', year: p.tipo === 'ano' ? 'numeric' : undefined })
    : 'em ' + (p.tipo === 'ano' ? c.ini.getFullYear() : data(c.ini, { month: 'long', year: c.ini.getFullYear() !== p.ini.getFullYear() ? 'numeric' : undefined }));
  return h`<p>${c.lucro ? `${N.dinheiro(Math.abs(c.lucro))} de lucro a ${c.lucro > 0 ? 'mais' : 'menos'} que ${alvo}.` : `O mesmo lucro que ${alvo}.`}</p>`;
}

function blocoConta(p) {
  const usou = p.usoProprio ? h`<p>Usou em casa: ${N.dinheiro(p.usoProprio)}. Não desconta do lucro.</p>` : '';
  if (!p.vendas && !p.receita && !p.custo && !p.perdas) {
    const { ref } = refVisao();
    const quando = p.tipo === 'mes' ? 'em ' + data(ref, { month: 'long', year: 'numeric' }) : p.tipo === 'ano' ? 'em ' + ref.getFullYear() : 'até agora';
    return h`<p class="vazio">Nenhuma venda ${quando}.</p>${usou}`;
  }
  return h`<section class="moldura m-azul lucro"><h2>${p.lucro < 0 ? 'Prejuízo' : 'Lucro líquido'}</h2><p class="v">${N.dinheiro(Math.abs(p.lucro))}</p>${fraseComparacao(p)}</section>
  <div class="conta">
    <div><span>Você vendeu</span><b class="v">${N.dinheiro(p.receita)}</b></div>
    <div><span>Custo do que vendeu</span><b class="v">${menos(p.custo)}</b></div>
    ${p.perdas ? h`<div><span>Perdas e quebras</span><b class="v">${menos(p.perdas)}</b></div>` : ''}
  </div>
  <div class="suave menor">${p.vendas ? h`<p>${plural(p.vendas, 'venda', 'vendas')}, em média ${N.dinheiro(p.media)} cada.</p>` : ''}${usou}</div>`;
}

function avisosConta(p) {
  const aviso = (lista, campo, texto) => (lista.length ? h`<div class="nota aviso">${ic('alerta')}<div><span>${texto(lista.length)}</span><button class="link" data-a="faltam" data-c="${campo}">Ver quais são</button></div></div>` : '');
  return h`${aviso(p.semCusto.produtos, 'semCusto', (n) => `Faltou o custo de ${plural(n, 'produto', 'produtos')}, então o lucro real é menor.`)}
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
  return h`<h2>Vendido mês a mês</h2><div class="barras">${serie.map(({ mes, receita }) => {
    const sim = !ano && +mes === +ref;
    const nome = maiuscula(data(mes, { month: 'long', year: mes.getFullYear() !== (ano ? ref : hoje).getFullYear() ? 'numeric' : undefined }));
    return h`<button class="${sim ? 'sim' : ''}" aria-pressed="${String(sim)}" data-a="barra" data-c="${mes.getFullYear()}-${mes.getMonth()}" aria-label="${nome}: ${N.dinheiro(receita)}" ${mes > hoje || mes < primeiro ? 'disabled' : ''}>
      ${ano ? '' : h`<span class="valor">${receita > 0 ? curto(receita) : ''}</span>`}<span class="haste"><i style="height:${receita > 0 ? Math.max(3, Math.round((receita / maior) * 100)) : 0}%"></i></span><span>${data(mes, { month: 'short' }).replace('.', '')}</span></button>`;
  })}</div>`;
}

// linha com barrinha de proporcao; so vira botao se o registro ainda existe
const linhaRank = (ir, foto, nome, detalhe, valor, parte) => {
  const dentro = h`${foto}<span class="meio"><span class="nome">${nome}</span><span class="suave menor">${detalhe}</span>${parte == null ? '' : h`<span class="medida"><i style="width:${Math.round(parte * 100)}%"></i></span>`}</span><span class="valorLinha">${valor}</span>`;
  return ir ? h`<button class="linha" data-ir="${ir}">${dentro}</button>` : h`<div class="linha">${dentro}</div>`;
};
const miniDe = (id, nome) => mini(produto(id) || { nome });

function maisVendidos(p) {
  if (!p.produtos.length) return '';
  const porLucro = visao.ordem === 'lucro';
  const l = [...p.produtos].sort((a, b) => (porLucro ? (a.lucro == null) - (b.lucro == null) || b.lucro - a.lucro : b.qtd - a.qtd || b.receita - a.receita));
  const maior = Math.max(1, ...l.map((x) => (porLucro ? x.lucro || 0 : x.qtd)));
  const vendidos = (n) => plural(n, 'vendido', 'vendidos');
  return h`<h2>Mais vendidos</h2>${escolha('ordem', [['qtd', 'Quantidade'], ['lucro', 'Lucro']], visao.ordem)}
  <div class="lista">${(visao.todosP ? l : l.slice(0, 5)).map((x) => {
    const lucro = x.lucro == null ? 'sem custo' : N.dinheiro(x.lucro);
    return linhaRank(produto(x.id) && 'produto/' + x.id, miniDe(x.id, x.nome), x.nome,
      porLucro ? vendidos(x.qtd) : x.lucro == null ? 'sem custo' : `${x.lucro < 0 ? 'prejuízo' : 'lucro'} ${N.dinheiro(Math.abs(x.lucro))}`,
      porLucro ? lucro : h`${x.qtd}<small>${x.qtd === 1 ? 'vendido' : 'vendidos'}</small>`,
      porLucro && x.lucro == null ? null : Math.max(0, (porLucro ? x.lucro || 0 : x.qtd) / maior));
  })}</div>${verTodos('todosP', l.length)}`;
}

function kitsVendidos(p) {
  if (!p.kits?.length) return '';
  const l = [...p.kits].sort((a, b) => b.qtd - a.qtd || b.receita - a.receita), maior = Math.max(1, l[0].qtd);
  return h`<h2>Kits mais vendidos</h2><div class="lista">${l.slice(0, 5).map((x) => linhaRank(kit(x.id) && 'kit/' + x.id, miniKit(), x.nome,
    x.lucro == null ? 'sem custo' : `${x.lucro < 0 ? 'prejuízo' : 'lucro'} ${N.dinheiro(Math.abs(x.lucro))}`,
    h`${x.qtd}<small>${x.qtd === 1 ? 'vendido' : 'vendidos'}</small>`, Math.max(0, x.qtd / maior)))}</div>`;
}

function quemComprou(p) {
  if (!p.clientes.length && p.semCliente <= 0) return '';
  const sem = p.semCliente > 0 ? h`<p class="suave depois">${N.dinheiro(p.semCliente)} em vendas sem cliente anotado.</p>` : '';
  return h`<h2>Quem mais comprou</h2>${p.clientes.length ? h`<div class="lista">${(visao.todosC ? p.clientes : p.clientes.slice(0, 5)).map((c) => linhaRank(cliente(c.id) && 'cliente/' + c.id,
    iniciais(c.nome), c.nome, `${plural(c.compras, 'compra', 'compras')}, última ${diaCurto(c.ultima)}`, N.dinheiro(c.total)))}</div>${verTodos('todosC', p.clientes.length)}` : ''}${sem}`;
}

function parados(p) {
  if (!p.parados.length) return '';
  return h`<h2>Parados há mais de 2 meses</h2><div class="lista">${p.parados.slice(0, 5).map((x) => linhaRank('produto/' + x.produto.id, mini(x.produto), x.produto.nome,
    `há ${x.dias} dias, ${pecas(x.qtd)}`, x.valor == null ? h`<small>sem custo</small>` : h`${N.dinheiro(x.valor)}<small>parados</small>`))}</div>`;
}

function estoqueAgora() {
  const ps = produtos();
  if (!ps.length) return '';
  const r = N.resumo(ps, dados.operacoes);
  const sem = ps.filter((p) => N.estoque(p) && p.custo == null).length;
  return h`<h2>No estoque agora</h2><div class="razao">
    <div><span>Peças</span><span>${r.pecas}</span></div>
    <div><span>Quanto custaram</span><span>${N.dinheiro(r.custo)}</span></div>
    <div><span>Valem para venda</span><span>${N.dinheiro(r.venda)}</span></div>
  </div>${sem ? h`<p class="suave menor depois">O custo não conta ${plural(sem, 'produto que está', 'produtos que estão')} sem custo.</p>` : ''}`;
}

T.vendas = () => {
  const p = painelVisao();
  if (!dados.operacoes.some((o) => o.motivo === 'venda' && !o.desfeita)) {
    return h`${topo('Resultado')}${corpo(h`<p>Depois da primeira venda, aqui aparecem o que você vendeu, o lucro, os produtos que mais saem e quem mais compra.</p>
    <p></p><button class="btn" data-a="novaVenda">Registrar uma venda</button>${parados(p)}${estoqueAgora()}`)}`;
  }
  return h`${topo('Resultado')}${corpo(h`
  <div class="chips">${[['mes', 'Mês'], ['ano', 'Ano'], ['tudo', 'Tudo']].map(([k, n]) => chip(n, k === visao.tipo, `data-a="per" data-c="${k}"`))}</div>
  ${visao.tipo === 'tudo' ? '' : seletor()}
  ${blocoConta(p)}${avisosConta(p)}${grafico()}${maisVendidos(p)}${kitsVendidos(p)}${quemComprou(p)}${parados(p)}${estoqueAgora()}`)}`;
};

// ---------- estoque ----------
let filtroP = { t: '', c: '', kits: false }; // kits fica fora de c para nao colidir com um tipo chamado "Kits"
T.produtos = () => {
  const cats = [...new Set(produtos().map((p) => p.categoria).filter(Boolean))].sort();
  if (filtroP.c && !cats.includes(filtroP.c)) filtroP.c = '';
  const a = N.avisos(produtos()), n = a.baixos.length + a.vencendo.length;
  return h`${topo('Produtos', redondo('scan', 'Procurar pelo código de barras', 'data-a="buscarCodigo"'), false)}${corpo(h`
  <label class="busca">${ic('lupa')}<input id="busca" type="search" placeholder="Nome, marca ou código" aria-label="Procurar produto" value="${filtroP.t}"></label>
  <div class="chips rolar">${chip('Todos', !filtroP.c && !filtroP.kits, 'data-a="cat" data-c=""')}${chip('Kits', filtroP.kits, 'data-a="catKits"')}${cats.map((c) => chip(c, c === filtroP.c, `data-a="cat" data-c="${esc(c)}"`))}</div>
  <div class="par atalhos2"><button class="bt fio" data-ir="avisos">${ic('alerta')}Avisos${n ? ` (${n})` : ''}</button><button class="bt fio" data-a="tirarSemVender">${ic('saiu')}Tirar sem vender</button></div>
  <div id="res"></div>`, rodape(h`<button class="bt cheio" data-ir="novo">${ic('mais')}Cadastrar produto</button><button class="bt fio curto" data-ir="kitEditar/novo">${ic('kit')}Novo kit</button>`))}`;
};
function etiquetaEstoque(p) {
  const q = N.estoque(p);
  if (!q) return ['Acabou', 'ruim'];
  const v = p.lotes.filter((l) => l.validade && N.diasAteVencer(l.validade) <= 60).map((l) => l.validade).sort()[0];
  if (v) return [`${N.diasAteVencer(v) < 0 ? 'Venceu' : 'Vence'} ${N.mesAno(v)}, tem ${q}`, 'ruim'];
  if (p.minimo > 0 && q <= p.minimo) return [`Acabando: só ${q}`, 'ruim'];
  return [`Tem ${q}`, ''];
}
const cartao = (p) => {
  const [t, c] = etiquetaEstoque(p);
  return h`<button class="prod" data-ir="produto/${p.id}"><span class="fundo" style="background:${tinta(p.id)[3]}">${des(p)}</span><b>${p.nome}</b><span class="v">${reais(p.preco)}</span><small class="${c}">${t}</small></button>`;
};
const cartaoKit = (k) => {
  const da = N.disponivelKit(k, produto);
  return h`<button class="prod" data-ir="kit/${k.id}"><span class="fundo" style="background:#FCE4E1">${desKit()}</span><b>${k.nome}</b><span class="v">${reais(N.precoKit(k, produto))}</span><small class="${da ? '' : 'ruim'}">Dá para montar ${da}</small></button>`;
};
T.produtos.depois = () => {
  const pinta = () => {
    const l = filtroP.kits ? [] : filtrar(produtos().filter((p) => !filtroP.c || p.categoria === filtroP.c), filtroP.t, camposProduto);
    const k = filtroP.c ? [] : filtrar(kits(), filtroP.t, camposKit);
    $('#res').innerHTML = l.length || k.length ? `<div class="grade">${(filtroP.kits ? k.map(cartaoKit) : [...l.map(cartao), ...k.map(cartaoKit)]).join('')}</div>`
      : `<div class="vazio"><p>${filtroP.kits && !dados.kits.size ? 'Nenhum kit ainda. Toque em “Novo kit”.' : dados.produtos.size ? 'Nenhum produto encontrado.' : 'Nenhum produto ainda. Toque em “Cadastrar produto”.'}</p></div>`;
    carregarFotos(tela);
  };
  $('#busca').oninput = (e) => { filtroP.t = e.target.value; pinta(); };
  pinta();
};

T.produto = (id) => {
  const p = produto(id);
  if (!p) return T.sumiu();
  const ops = dados.operacoes.filter((o) => o.itens.some((i) => i.produtoId === id)).slice(0, 10);
  const v = p.lotes.filter((l) => l.validade && N.diasAteVencer(l.validade) <= 60).map((l) => l.validade).sort()[0];
  const q = N.estoque(p);
  return h`${topo('Produto', redondo('lapis', 'Editar produto', `data-ir="editar/${id}"`))}${corpo(h`
  <section class="moldura m-rosa rot">${p.temFoto ? h`<img class="capa" data-foto="${id}" alt="Foto de ${p.nome}">` : des(p)}<h2>${p.nome}</h2><p>${[p.marca, p.categoria].filter(Boolean).join(', ')}</p><span class="v">${reais(p.preco)}</span></section>
  ${v ? alerta(N.diasAteVencer(v) < 0 ? `Venceu em ${N.mesAno(v)}.` : `Vence em ${N.mesAno(v)}. Venda este primeiro.`) : ''}
  <div class="numeros"><div><span>No estoque</span><b class="v ${q ? '' : 'zero'}">${q}</b></div><div><span>Custo</span><b class="v">${p.custo == null ? 'Sem custo' : N.dinheiro(p.custo)}</b></div><div><span>Avisar com</span><b class="v">${p.minimo}</b></div></div>
  <div class="par"><button class="bt fio" data-a="acertar" data-id="${id}">Corrigir quantidade</button><button class="bt fio" data-a="tirarCom" data-id="${id}">${ic('saiu')}Tirar sem vender</button></div>
  ${p.lotes.some((l) => l.validade) ? h`<h2>Validade por lote</h2><div class="lista">${p.lotes.map((l) => { const d = l.validade ? N.diasAteVencer(l.validade) : null; return h`<div class="linha"><span class="meio"><span class="nome">${l.validade ? N.mesAno(l.validade) : 'Sem validade informada'}</span>${d == null || d > 60 ? '' : h`<span class="menor ruim">${d < 0 ? 'Vencido' : 'Vence logo'}</span>`}</span><span class="fim">${l.qtd} un.</span></div>`; })}</div>` : ''}
  <h2>Códigos de barras</h2><p class="quebra">${p.codigos?.length ? p.codigos.join(', ') : 'Nenhum.'}</p><button class="texto" data-a="ligarCodigo" data-id="${id}">${ic('mais')}Adicionar ${p.codigos?.length ? 'outro código' : 'código'}</button>
  ${p.apelidos?.length ? h`<p>Apelido para falar: ${p.apelidos.join(', ')}</p>` : ''}
  ${ops.length ? h`<h2>Últimas movimentações</h2><div class="lista">${ops.map((o) => linhaOp(o))}</div>` : ''}
  <button class="texto perigo" data-a="apagarProduto" data-id="${id}">Apagar produto</button>`,
  rodape(h`<button class="bt verde" data-a="entrarCom" data-id="${id}">${ic('chegou')}Dar entrada</button><button class="bt cheio" data-a="sairCom" data-id="${id}">Vender</button>`, 'duas'))}`;
};
T.sumiu = () => h`${topo('Não encontrado')}${corpo(h`<p>Este registro foi apagado.</p>`)}`;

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
  const cats = [...new Set(['Cremes', 'Perfumes', 'Semijoias', 'Joias', 'Maquiagem', ...produtos().map((x) => x.categoria).filter(Boolean)])];
  const comQtd = novo && !(voltaItem != null && rasc.tipo === 'entrada');
  const codigoNovo = novo && codigo && !comCodigo(codigo).length;
  return h`${topo(novo ? 'Cadastrar produto' : 'Editar produto')}
  <form id="fp" autocomplete="off" class="tudo">
  ${corpo(h`
    <button type="button" class="bt cheio" id="lerCod">${ic('scan')}Escanear o código</button>
    <label class="campo"><span>Código de barras (se tiver)</span><span class="caixa"><input id="codigos" name="codigos" inputmode="numeric" value="${(p.codigos || (codigo ? [codigo] : [])).join(', ')}"></span></label>
    ${codigoNovo ? alerta(h`Código novo. <button type="button" class="texto" id="jaTenho">É um produto que já tenho</button>`, 'info', 'scan') : ''}
    <div class="campo"><span class="rotulo">Foto</span><div class="fotos"><div class="previa"><img id="previa" alt="Foto do produto" ${new Pronto(p.temFoto ? `data-foto="${esc(p.id)}"` : 'hidden')}><span id="semFoto" ${new Pronto(p.temFoto ? 'hidden' : '')}>${des({ ...p, id: p.id || 'p10', nome: p.nome || 'creme facial', desenho: p.nome ? undefined : 'creme', temFoto: false })}</span></div>
      <div class="pilha cresce"><label class="bt fio">${ic('camera')}<span id="rotCamera">${p.temFoto ? 'Tirar outra' : 'Tirar foto'}</span><input type="file" accept="image/*" capture="environment" id="arqCamera" class="oculto"></label><label class="bt fio">${ic('galeria')}Galeria<input type="file" accept="image/*" id="arqFoto" class="oculto"></label></div></div>
      <button type="button" class="texto" id="tirarFoto" ${new Pronto(p.temFoto ? '' : 'hidden')}>Remover foto</button></div>
    <label class="campo"><span>Nome do produto</span><span class="caixa"><input name="nome" required maxlength="120" value="${p.nome || ''}" placeholder="Ex.: Creme para mãos"></span></label>
    <label class="campo"><span>Marca</span><span class="caixa"><input name="marca" list="marcas" maxlength="60" value="${p.marca || ''}" placeholder="Ex.: Avon"></span></label>
    <datalist id="marcas">${marcas.map((m) => h`<option value="${m}">`)}</datalist>
    <div class="campo"><span class="rotulo">Tipo</span><div class="chips">${cats.map((c) => chip(c, c === p.categoria, `data-tipo="${esc(c)}"`))}${chip('Outro tipo', false, 'data-tipo=""')}</div>
      <label class="caixa" id="caixaTipo" hidden><input name="categoria" maxlength="60" value="${p.categoria || ''}" placeholder="Escreva o tipo" aria-label="Tipo do produto"></label></div>
    <div class="par"><label class="campo"><span>Preço de venda</span><span class="caixa"><input name="preco" inputmode="decimal" value="${N.dinheiroCampo(p.preco)}" placeholder="0,00"></span></label>
      <label class="campo"><span>Quanto pagou</span><span class="caixa"><input name="custo" inputmode="decimal" value="${N.dinheiroCampo(p.custo)}" placeholder="0,00"></span></label></div>
    ${comQtd ? h`<div class="campo"><span class="rotulo">Quantidade</span><span class="passo"><button type="button" class="redondo" data-q="-1" aria-label="Diminuir">${ic('menos')}</button><input class="num" name="qtd" type="number" inputmode="numeric" min="0" step="1" value="1" aria-label="Quantidade"><button type="button" class="redondo" data-q="1" aria-label="Aumentar">${ic('mais')}</button></span></div>` : ''}
    <div class="par">${comQtd ? h`<label class="campo"><span>Validade (se tiver)</span><span class="caixa"><input name="validade" type="month"></span></label>` : ''}
      <label class="campo"><span>Avisar quando sobrar (0 = não)</span><span class="caixa"><input name="minimo" type="number" inputmode="numeric" min="0" step="1" value="${p.minimo ?? 1}"></span></label></div>
    <label class="campo"><span>Apelido para falar (como você costuma dizer)</span><span class="caixa"><input name="apelidos" value="${(p.apelidos || []).join(', ')}"></span></label>
    ${novo ? '' : h`<button type="button" class="texto perigo" data-a="apagarProduto" data-id="${p.id}">Apagar produto</button>`}`,
  rodape(h`<button class="bt cheio">${ic('certo')}Salvar produto</button>`))}
  </form>`;
}

let prefill = '';
T.novo = (codigo) => formProduto({ nome: prefill }, codigo ? decodeURIComponent(codigo) : '');
T.editar = (id) => (produto(id) ? formProduto(produto(id)) : T.sumiu());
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
  // tipo por toque; "Outro tipo" abre o campo escrito
  const campoTipo = f.elements.categoria, chipsTipo = [...f.querySelectorAll('[data-tipo]')];
  for (const b of chipsTipo) b.onclick = () => {
    const outro = !b.dataset.tipo, jaEra = b.classList.contains('on');
    for (const x of chipsTipo) { x.classList.toggle('on', x === b && !(jaEra && !outro)); x.setAttribute('aria-pressed', x.classList.contains('on')); }
    $('#caixaTipo').hidden = !outro;
    campoTipo.value = outro || jaEra ? '' : b.dataset.tipo;
    if (outro) campoTipo.focus();
  };
  for (const b of f.querySelectorAll('[data-q]')) b.onclick = () => { const c = f.elements.qtd; c.value = Math.max(0, (parseInt(c.value) || 0) + Number(b.dataset.q)); };
  const ja = $('#jaTenho');
  if (ja) ja.onclick = async () => {
    const p = await escolherProduto('De qual produto é este código?');
    if (!p) return;
    const novos = lista(f.elements.codigos.value).map(N.normalizarCodigo);
    const junto = { ...p, codigos: [...new Set([...(p.codigos || []), ...novos])] };
    await tentar(async () => { await gravar({ produtos: [junto] }); avisar('Código guardado neste produto.'); if (!devolverProduto(junto)) troca('produto/' + p.id); });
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
      $('#semFoto').setAttribute('hidden', '');
      $('#rotCamera').textContent = 'Tirar outra';
    } catch { avisar('Não consegui abrir essa foto.'); }
    e.target.value = ''; // deixa escolher a mesma foto de novo
  };
  // sem permissao o Android so fecha o pedido, sem explicar
  $('#arqCamera').oncancel = async () => { if (!(await nativo.cameraLiberada())) avisar(CAMERA_BLOQUEADA); };
  $('#tirarFoto').onclick = () => { fotoNova = null; $('#previa').hidden = $('#tirarFoto').hidden = true; $('#rotCamera').textContent = 'Tirar foto'; $('#semFoto').removeAttribute('hidden'); };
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

// ---------- kits ----------
T.kit = (id) => {
  const k = kit(id);
  if (!k) return T.sumiu();
  const preco = N.precoKit(k, produto), { preco: soma, custo } = N.somaKit(k.itens, produto), da = N.disponivelKit(k, produto);
  const faltam = da ? [] : dentro(k).filter((i) => N.estoque(produto(i.produtoId)) < i.qtd).map((i) => produto(i.produtoId).nome);
  const numero = (nome, valor, cor = '') => h`<div><span>${nome}</span><b class="v ${cor}">${valor}</b></div>`;
  return h`${topo('Kit', redondo('lapis', 'Editar kit', `data-ir="kitEditar/${id}"`))}${corpo(h`
  <section class="moldura m-rosa rot">${desKit('d pequeno')}<h2>${k.nome}</h2><span class="v">${reais(preco)}</span><p>Dá para montar ${da}</p></section>
  ${faltam.length ? alerta(h`Para montar, falta no estoque: <b>${faltam.join(', ')}</b>.`) : ''}
  <h2>Vem dentro</h2>
  <div class="lista">${dentro(k).map((i) => {
    const p = produto(i.produtoId);
    return h`<button class="linha" data-ir="produto/${p.id}">${des(p)}<span class="meio"><span class="nome">${p.nome}</span><span class="suave menor">${[p.marca, `tem ${N.estoque(p)}`].filter(Boolean).join(' · ')}</span></span><span class="fim">${i.qtd} un.</span></button>`;
  })}</div>
  <div class="conta">${soma == null ? '' : numero('Separado dá', N.dinheiro(soma))}${custo == null ? '' : numero('Custo por kit', N.dinheiro(custo))}${custo == null || preco == null ? '' : numero(preco < custo ? 'Prejuízo por kit' : 'Seu lucro no kit', N.dinheiro(Math.abs(preco - custo)), preco < custo ? 'zero' : '')}</div>
  <p class="suave menor">Os produtos continuam soltos no estoque.</p>`,
  rodape(h`<button class="bt fio" data-ir="kitEditar/${id}">Mudar o kit</button><button class="bt cheio" data-a="venderKit" data-id="${id}">Vender kit</button>`, 'duas'))}`;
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
  if (id !== 'novo' && !kit(id)) return T.sumiu();
  if (rascKit?.id !== id) rascKit = novoRascKit(id);
  const itens = rascKit.itens.map((i, k) => {
    const p = produto(i.produtoId);
    return h`<div class="linha quebravel">${des(p)}<span class="meio"><span class="nome">${p.nome}</span><span class="suave menor">${[p.marca, p.preco == null ? 'sem preço' : (N.dinheiro(p.preco) + ' cada').replaceAll(' ', '\u00a0')].filter(Boolean).join(' · ')}</span></span>${redondo('x', 'Remover ' + p.nome, `type="button" data-a="kitTirar" data-k="${k}"`)}
      <span class="passo">${redondo('menos', 'Diminuir', `type="button" data-a="kitQtd" data-k="${k}" data-d="-1"`)}<input data-k="${k}" class="kq num" inputmode="numeric" value="${i.qtd}" aria-label="Quantidade de ${p.nome}">${redondo('mais', 'Aumentar', `type="button" data-a="kitQtd" data-k="${k}" data-d="1"`)}</span></div>`;
  });
  return h`${topo(id === 'novo' ? 'Novo kit' : 'Mudar o kit')}
  <form id="fk" autocomplete="off" class="tudo">
  ${corpo(h`
    <label class="campo"><span>Nome do kit</span><span class="caixa"><input name="nome" maxlength="80" value="${rascKit.nome}" placeholder="Ex.: Dia das Mães"></span></label>
    <h2>Vem dentro</h2>
    <div id="itensKit" class="lista">${itens.length ? itens : h`<p class="vazio">Escaneie ou procure pelo nome o que vai no kit.</p>`}</div>
    <div class="par"><button type="button" class="bt fio" data-a="kitNome">${ic('lupa')}Pôr produto</button><button type="button" class="bt fio" data-a="kitScan">${ic('scan')}Escanear</button></div>
    <label class="campo"><span>Preço do kit (você escolhe)</span><span class="caixa"><input name="preco" inputmode="decimal" value="${rascKit.preco}" placeholder="0,00" aria-describedby="contaKit">${ic('lapis')}</span></label>
    <p class="suave" id="contaKit" aria-live="polite">${textoContaKit()}</p>
    ${id === 'novo' ? '' : h`<button type="button" class="texto perigo" data-a="apagarKit" data-id="${id}">Apagar este kit</button>`}`,
  rodape(h`<button class="bt cheio">${ic('certo')}Salvar kit</button>`))}
  </form>`;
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
T.ditar = () => h`${topo('Falar')}<div class="corpo">
  ${nativo.temVoz() ? h`<div class="fala"><button class="mic" id="mic" aria-label="Falar">${ic('mic')}</button><p class="forte" id="estado">Toque para falar</p></div>` : ''}
  <label>${nativo.temVoz() ? 'Ou escreva aqui' : 'Escreva o que aconteceu'}<textarea class="campo" id="frase" maxlength="500" placeholder="Ex.: 2 cremes para mãos da Avon para a Maria">${fraseAtual}</textarea></label>
  <button class="btn" data-a="entender">Continuar</button>
  <h2>Exemplos</h2>
  <p class="suave">“Vendi 2 batons e 1 colar para a Joana”<br>“Chegaram 10 cremes para mãos”<br>“Vendi um anel por 80 reais para a Maria”<br>“Quebrou um perfume”</p>
  <p class="suave menor">Você confere tudo antes de salvar.</p></div>`;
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

// ---------- venda, chegada e saida ----------
let destaque = null; // item mostrado na moldura
let feito = null; // ultima venda concluida, para a tela do selo
let totalAntes = null;

const achar = () => h`<div class="achar">
  <button class="bt ${rasc.tipo === 'entrada' ? 'verde' : 'cheio'}" data-a="itemScan">${ic('scan')}Escanear</button>
  <button class="bt fio" data-a="itemNome">${ic('lupa')}Procurar</button>
  <button class="bt fio" data-ir="ditar">${ic('mic')}Falar</button>
  ${rasc.motivo === 'compra' ? '' : h`<button class="bt fio" data-a="itemKit">${ic('kit')}Kits</button>`}</div>`;

const passo = (i, k, nome) => h`<span class="passo">${redondo('menos', i.qtd > 1 ? 'Tirar um: ' + nome : 'Tirar da lista: ' + nome, `data-a="qtd" data-k="${k}" data-d="-1"`)}<button class="qtdv v" data-a="editarItem" data-k="${k}" aria-label="Quantidade ${i.qtd}. Toque para escrever">${i.qtd}</button>${redondo('mais', 'Pôr mais um: ' + nome, `data-a="qtd" data-k="${k}" data-d="1"`)}</span>`;

const comValor = () => ['venda', 'compra', 'devolucao_cliente'].includes(rasc.motivo);
const rotValor = () => (rasc.motivo === 'compra' ? 'Custo' : 'Preço');

// quem e o item: produto, kit ou duvida
function dadosItem(i) {
  if (i.kitId) {
    const q = kit(i.kitId), da = N.disponivelKit(q, produto);
    return { nome: q.nome, desenho: desKit(), sub: conteudoKit(q), aviso: rasc.tipo === 'saida' && i.qtd > da ? `Dá para montar só ${da}.` : '', unidade: 'o kit' };
  }
  const p = produto(i.produtoId), tem = N.estoque(p);
  return {
    nome: p.nome, desenho: des(p), sub: [p.marca, `tem ${tem}`].filter(Boolean).join(' · '),
    aviso: rasc.tipo === 'saida' && i.qtd > tem ? `Você tem só ${tem} no estoque. Dá para acertar o estoque e continuar.` : '', unidade: 'cada',
  };
}
const precoItem = (i, d) => (!comValor() ? '' : (rasc.motivo === 'compra' ? 'Custo ' : '') + (i.valor == null ? `sem ${rotValor().toLowerCase()}` : `${N.dinheiro(i.valor)} ${d.unidade}`));
const validadeItem = (i, k) => (rasc.tipo === 'entrada' && !i.kitId ? h`<label class="campo"><span>Validade (se tiver)</span><span class="caixa"><input class="ival" data-k="${k}" type="month" value="${i.validade || ''}"></span></label>` : '');

function duvida(i, k) {
  return h`<section class="item falta"><div class="linha quebravel"><span class="meio"><span class="nome">${i.opcoes?.length ? 'Qual produto é?' : 'Não achei este produto'}</span><span class="menor">Você disse: “${i.frase || ''}” (${i.qtd})</span></span>${redondo('x', 'Remover ' + (i.frase || 'item'), `data-a="itemTirar" data-k="${k}"`)}</div>
    <div class="par">${i.opcoes?.length ? h`<button class="bt cheio" data-a="duvida" data-k="${k}">Escolher</button>` : ''}<button class="bt fio" data-a="itemProcurar" data-k="${k}">Procurar</button><button class="bt fio" data-a="itemCadastrar" data-k="${k}">Cadastrar</button></div></section>`;
}

function emDestaque(i, k) {
  const d = dadosItem(i);
  return h`<section class="moldura m-fio destaque" aria-label="Último produto"><div class="alto">${d.desenho}<div><h2>${d.nome}</h2><span class="v">${comValor() ? (i.valor == null ? `Sem ${rotValor().toLowerCase()}` : N.dinheiro(i.valor * i.qtd)) : plural(i.qtd, 'peça', 'peças')}</span><p class="suave menor">${d.sub}</p></div></div>
    <div class="controles">${passo(i, k, d.nome)}${comValor() ? h`<button class="preco" data-a="editarItem" data-k="${k}">${precoItem(i, d)}${ic('lapis')}</button>` : ''}</div>
    ${i.kitId ? h`<button class="texto" data-a="itemSeparar" data-k="${k}">Mudar produtos</button>` : ''}
    ${d.aviso ? alerta(d.aviso) : ''}${validadeItem(i, k)}</section>`;
}

function linhaItem(i, k) {
  const d = dadosItem(i);
  return h`<li class="quebravel">${d.desenho}<span class="meio"><span class="nome">${d.nome}</span><span class="suave menor">${precoItem(i, d) || d.sub}</span></span>${passo(i, k, d.nome)}
    ${d.aviso ? alerta(d.aviso) : ''}${validadeItem(i, k)}</li>`;
}

// Para quem: as clientes que compraram por ultimo, mais "Outra" (procurar ou cadastrar)
function paraQuem(obrigatorio) {
  const cn = rasc.clienteNovo;
  const recentes = [...new Set([rasc.clienteId, ...dados.operacoes.map((o) => o.clienteId), ...clientes().map((x) => x.id)])].filter((id) => id && cliente(id)).slice(0, 3);
  const nomes = recentes.map((id) => cliente(id).nome.split(' ')[0]);
  const curto = (id, k) => (nomes.indexOf(nomes[k]) !== nomes.lastIndexOf(nomes[k]) ? cliente(id).nome : nomes[k]);
  return h`<div class="escolheCliente"><h2>Para quem? ${obrigatorio ? '' : h`<small>se quiser</small>`}</h2>
    ${cn?.opcoes?.length ? alerta(h`Você disse “${cn.nome}”. <button class="texto" data-a="cliente">Qual cliente é?</button>`, 'info', 'gente') : ''}
    <div class="chips">${recentes.map((id, k) => chip(curto(id, k), id === rasc.clienteId, `data-a="paraCliente" data-id="${id}"`, id === rasc.clienteId ? 'certo' : null))}
    ${cn && !cn.opcoes?.length ? chip(cn.nome, true, 'data-a="cliente"', 'certo') : ''}${chip('Outra', false, 'data-a="outraCliente"')}</div>
    ${cn && !cn.opcoes?.length ? h`<p class="suave menor">Cliente nova: será cadastrada ao salvar.</p>` : ''}</div>`;
}

const tituloMov = () => (rasc.motivo === 'venda' ? 'Venda' : rasc.tipo === 'entrada' ? 'Chegou mercadoria' : 'Tirar sem vender');
const escolhaTipo = () => h`<div class="escolha"><h2>Saiu ou entrou?</h2><div class="par"><button class="bt fio" data-a="tipo" data-t="venda">${ic('saiu')}Saiu</button><button class="bt fio" data-a="tipo" data-t="compra">${ic('chegou')}Entrou</button></div></div>`;

T.movimento = () => {
  if (!rasc.itens.includes(destaque)) destaque = rasc.itens.filter((i) => i.kitId || produto(i.produtoId)).at(-1) || null;
  const venda = rasc.motivo === 'venda', saida = rasc.tipo === 'saida';
  const motivos = Object.entries(N.MOTIVOS).filter(([, x]) => x.tipo === rasc.tipo && !x.interno);
  const duvidas = [], outros = [];
  let principal = '';
  rasc.itens.forEach((i, k) => {
    if (!i.kitId && !produto(i.produtoId)) duvidas.push(duvida(i, k));
    else if (i === destaque) principal = emDestaque(i, k);
    else outros.push(linhaItem(i, k));
  });
  const n = pecasRasc(), total = totalRasc();
  const pe = !rasc.itens.length ? '' : venda
    ? rodape(h`<div class="soma"><small>Total, ${plural(n, 'item', 'itens')}</small><span class="v" id="total">${N.dinheiro(total)}</span></div><button class="bt cheio" data-a="conferir">${ic('certo')}Conferir</button>`)
    : rodape(h`<div class="soma"><small>${saida ? 'Vão sair' : 'Chegaram'}${comValor() ? ', ' + N.dinheiro(total) : ''}</small><span class="v" id="total">${plural(n, 'peça', 'peças')}</span></div><button class="bt ${saida ? 'cheio' : 'verde'}" data-a="confirmar">${ic('certo')}${saida ? 'Registrar saída' : 'Dar entrada'}</button>`);
  return h`${topo(tituloMov())}${corpo(h`
  ${rasc.perguntarTipo ? escolhaTipo() : ''}
  ${achar()}
  ${venda ? '' : h`<h2>${saida ? 'Por que saiu?' : 'Como chegou?'}</h2><div class="chips">${motivos.map(([k, x]) => chip(x.nome, k === rasc.motivo, `data-a="motivo" data-c="${k}"`))}</div>`}
  ${rasc.motivo === 'devolucao_cliente' ? paraQuem() : ''}
  ${duvidas}
  ${principal}
  ${outros.length ? h`<h2>${venda ? 'Também na venda' : 'Também na lista'}</h2><ul class="lista">${outros}</ul>` : ''}
  ${rasc.itens.length ? '' : h`<p class="vazio">${venda ? 'Escaneie, procure, fale ou escolha um kit. O que você puser aparece aqui.' : saida ? 'Ponha aqui o que saiu.' : 'Ponha aqui o que chegou.'}</p>`}
  ${venda ? paraQuem() : ''}
  ${rasc.itens.length ? h`<div class="linhaLinks"><button class="texto perigo" data-a="descartar">Descartar</button><button class="texto" data-a="tipo" data-t="${saida ? 'compra' : 'venda'}">${saida ? 'É uma entrada?' : 'É uma saída?'}</button></div>` : ''}`, pe)}`;
};
T.movimento.depois = () => {
  for (const c of tela.querySelectorAll('.ival')) c.onchange = () => { rasc.itens[c.dataset.k].validade = c.value || null; guardarRasc(); };
};

T.conferir = () => {
  const linhas = rasc.itens.map((i, k) => {
    if (!i.kitId && !produto(i.produtoId)) return h`<li>${duvida(i, k)}</li>`;
    const d = dadosItem(i);
    return h`<li class="quebravel">${d.desenho}<span class="meio"><span class="nome">${i.kitId ? (i.qtd > 1 ? i.qtd + ' ' : '') + d.nome : `${i.qtd} ${d.nome}`}</span><span class="suave menor">${i.kitId ? d.sub : precoItem(i, d)}</span></span><span class="fim v">${i.valor == null ? 'Sem preço' : N.dinheiro(i.valor * i.qtd)}</span>
      ${i.kitId ? h`<span class="controles"><button class="preco" data-a="editarItem" data-k="${k}">Mudar preço${ic('lapis')}</button><button class="texto" data-a="itemSeparar" data-k="${k}">Mudar produtos</button></span>` : redondo('lapis', 'Mudar preço ou quantidade: ' + d.nome, `data-a="editarItem" data-k="${k}"`)}
      ${d.aviso ? alerta(d.aviso) : ''}</li>`;
  });
  const quem = cliente(rasc.clienteId)?.nome || rasc.clienteNovo?.nome;
  return h`${topo('Está certo?')}${corpo(h`
  ${rasc.perguntarTipo ? escolhaTipo() : ''}
  <ul class="lista">${linhas}</ul>
  ${paraQuem(true)}
  <button class="texto perigo" data-a="descartar">Descartar esta venda</button>`,
  rodape(h`<div class="soma"><small>Total${quem ? ' para ' + quem.split(' ')[0] : ''}</small><span class="v" id="total">${N.dinheiro(totalRasc())}</span></div><button class="bt cheio" data-a="confirmar">${ic('certo')}Concluir venda</button>`))}`;
};

const SELO = `<svg class="selo" viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke="currentColor">${Array.from({ length: 24 }, (_, i) => `<circle cx="${(60 + 54 * Math.cos(i * Math.PI / 12)).toFixed(1)}" cy="${(60 + 54 * Math.sin(i * Math.PI / 12)).toFixed(1)}" r="3.5" fill="currentColor" stroke="none"/>`).join('')}<circle cx="60" cy="60" r="45" stroke-width="2"/><circle cx="60" cy="60" r="39" stroke-width="1"/><path d="m40 61 14 14 28-30" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
T.concluida = () => {
  const o = feito && dados.operacoes.find((x) => x.id === feito);
  if (!o) return T.inicio();
  return corpo(h`
  <div>${new Pronto(SELO)}<h1>Venda concluída</h1>
  <section class="moldura m-rosa recibo"><p>${o.clienteNome ? 'Para ' + o.clienteNome : 'Sem cliente anotada'}</p><p class="v">${N.dinheiro(N.totalOperacao(o))}</p><ul class="lista">${N.linhasOperacao(o).map((l) => h`<li>${l.qtd} ${nomeLinha(l)}</li>`)}</ul></section></div>
  <div class="pilha"><button class="bt branco" data-a="vender">Vender de novo</button><div class="par"><button class="bt borda" data-a="desfazerVenda">Desfazer venda</button><button class="bt borda" data-ir="inicio">Ir ao balcão</button></div></div>`, '', 'feito');
};
T.concluida.depois = () => {
  anima($('.selo', tela), [{ transform: 'scale(2.1) rotate(-18deg)', opacity: 0 }, { transform: 'scale(.94) rotate(2deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 480 });
  anima($('.recibo', tela), [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: 260, fill: 'backwards' });
};

// ---------- historico, clientes, avisos ----------
function linhaOp(o, soHora, semNome) {
  const v = N.totalOperacao(o), linhas = N.linhasOperacao(o);
  const quando = soHora ? new Date(o.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : dataHora(o.data);
  const itens = linhas.map((l) => `${l.qtd} ${nomeLinha(l)}`).join(', ');
  const titulo = o.motivo === 'venda' ? (!semNome && o.clienteNome) || 'Venda' : o.motivo === 'compra' ? 'Chegou mercadoria' : N.MOTIVOS[o.motivo].nome;
  const l = linhas[0], p = produto(o.itens[0]?.produtoId);
  const desenho = o.motivo === 'compra' ? h`<span class="d icone">${ic('chegou')}</span>` : l?.itens ? desKit() : des(p || { id: o.itens[0]?.produtoId || '', nome: l?.nome || '' });
  const fim = o.motivo === 'venda' && v ? h`<span class="fim v ${o.desfeita ? 'risco' : ''}">${N.dinheiro(v)}</span>` : h`<span class="fim">${linhas.reduce((s, x) => s + x.qtd, 0)} un.</span>`;
  const dentroKit = linhas.filter((x) => x.itens).map((x) => x.itens.map((y) => `${y.qtd} ${y.nome}`).join(', '));
  return h`<button class="linha" data-a="verOp" data-id="${o.id}">${desenho}<span class="meio"><span class="nome">${titulo}</span><span class="suave menor">${quando}, ${itens}</span>${dentroKit.length ? h`<span class="suave menor">Dentro: ${dentroKit.join(', ')}</span>` : ''}${o.motivo !== 'venda' && !semNome && o.clienteNome ? h`<span class="suave menor">${o.clienteNome}</span>` : ''}${o.desfeita ? h`<span><span class="selo-txt ruim">Desfeita</span></span>` : ''}</span>${fim}</button>`;
}
let filtroH = '', limiteH = 50;
function porDia(l) {
  const dias = new Map();
  for (const o of l.slice(0, limiteH)) {
    const k = new Date(o.data).toDateString();
    dias.set(k, [...(dias.get(k) || []), o]);
  }
  return [...dias].map(([k, ops]) => {
    const total = l.filter((o) => o.motivo === 'venda' && !o.desfeita && new Date(o.data).toDateString() === k).reduce((s, o) => s + N.totalOperacao(o), 0);
    return h`<h2 class="dia"><span>${diaNome(ops[0].data)}</span>${total ? h`<span class="v">${N.dinheiro(total)}</span>` : ''}</h2><div class="lista">${ops.map((o) => linhaOp(o, true))}</div>`;
  });
}
T.historico = () => {
  const l = dados.operacoes.filter((o) => !filtroH || (filtroH === 'venda' ? o.motivo === 'venda' : o.tipo === filtroH));
  return h`${topo('Histórico')}${corpo(h`
  <div class="chips">${[['', 'Tudo'], ['venda', 'Vendas'], ['saida', 'Saídas'], ['entrada', 'Entradas']].map(([k, n]) => chip(n, k === filtroH, `data-a="filtroH" data-c="${k}"`))}</div>
  ${l.length ? h`${porDia(l)}${l.length > limiteH ? h`<p></p><button class="btn sec" data-a="maisH">Mostrar mais</button>` : ''}<p class="suave menor depois">Toque numa linha para ver tudo ou desfazer.</p>` : h`<p class="vazio">Nada por aqui ainda.</p>`}`)}`;
};

let filtroC = '';
T.clientes = () => h`${topo('Clientes')}${corpo(h`
  <label class="busca">${ic('lupa')}<input id="busca" type="search" placeholder="Nome da cliente" aria-label="Procurar cliente" value="${filtroC}"></label><div id="res"></div>`,
  rodape(h`<button class="bt fio" data-ir="clienteEditar/novo">${ic('mais')}Cadastrar cliente</button>`))}`;
const comprasDeTodos = () => new Map(N.painel(produtos(), clientes(), dados.operacoes, { tipo: 'tudo' }).clientes.map((c) => [c.id, c]));
T.clientes.depois = () => {
  const compras = comprasDeTodos();
  const pinta = () => {
    const l = filtrar(clientes(), filtroC, (c) => c.nome + ' ' + (c.telefone || ''));
    $('#res').innerHTML = l.length ? `<div class="lista">${l.map((c) => {
      const x = compras.get(c.id);
      return h`<button class="linha" data-ir="cliente/${c.id}">${iniciais(c.nome)}<span class="meio"><span class="nome">${c.nome}</span><span class="suave menor">${x ? `${plural(x.compras, 'compra', 'compras')}, última ${diaCurto(x.ultima)}` : 'Nenhuma compra ainda'}</span></span>${x ? h`<span class="fim v">${N.dinheiro(x.total)}</span>` : ''}</button>`;
    }).join('')}</div>`
      : `<p class="vazio">${dados.clientes.size ? 'Nenhum cliente encontrado.' : 'Nenhum cliente ainda.'}</p>`;
  };
  $('#busca').oninput = (e) => { filtroC = e.target.value; pinta(); };
  pinta();
};
T.cliente = (id) => {
  const c = cliente(id);
  if (!c) return T.sumiu();
  const ops = dados.operacoes.filter((o) => o.clienteId === id);
  const soma = comprasDeTodos().get(id), n = soma?.compras || 0;
  return h`${topo('Cliente', redondo('lapis', 'Editar cliente', `data-ir="clienteEditar/${id}"`))}${corpo(h`
  <section class="moldura m-fio ficha-cliente"><div class="alto">${iniciais(c.nome)}<div><h2>${c.nome}</h2><p class="menor">${c.telefone || 'Sem telefone'}</p></div></div>
    ${c.obs ? h`<p>${c.obs}</p>` : ''}<p class="v grande-v">${N.dinheiro(soma?.total || 0)}</p><p class="menor">${n ? `${plural(n, 'compra', 'compras')}, última ${diaCurto(soma.ultima)}` : 'Nenhuma compra ainda'}</p>
    <button class="bt cheio" data-a="venderPara" data-id="${id}">Vender para ${c.nome.split(' ')[0]}</button></section>
  <h2>Compras</h2>${ops.length ? h`<div class="lista">${ops.map((o) => linhaOp(o, false, true))}</div>` : h`<p class="vazio">Nenhuma compra ainda.</p>`}
  <button class="texto perigo" data-a="apagarCliente" data-id="${id}">Apagar cliente</button>`)}`;
};
T.clienteEditar = (id) => {
  const c = id === 'novo' ? {} : cliente(id);
  if (!c) return T.sumiu();
  return h`${topo(c.id ? 'Editar cliente' : 'Cadastrar cliente')}<form id="fc" autocomplete="off" class="tudo">${corpo(h`
  <label class="campo"><span>Nome</span><span class="caixa"><input name="nome" required maxlength="80" value="${c.nome || ''}"></span></label>
  <label class="campo"><span>Telefone</span><span class="caixa"><input name="telefone" type="tel" maxlength="30" value="${c.telefone || ''}"></span></label>
  <label class="campo"><span>Observação</span><span class="caixa"><textarea name="obs" maxlength="500" rows="3">${c.obs || ''}</textarea></span></label>
  ${c.id ? h`<button type="button" class="texto perigo" data-a="apagarCliente" data-id="${c.id}">Apagar cliente</button>` : ''}`,
  rodape(h`<button class="bt cheio">${ic('certo')}Salvar cliente</button>`))}</form>`;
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
    tentar(async () => { await gravar({ clientes: [c] }); avisar('Cliente salvo.'); velho ? voltar() : troca('cliente/' + c.id); });
  };
};

T.mais = T.avisos = () => {
  const a = N.avisos(produtos()), ult = dados.config.ultimoBackup;
  const dias = ult ? Math.floor((Date.now() - new Date(ult)) / 864e5) : null;
  const linha = (p, texto) => h`<button class="linha" data-ir="produto/${p.id}">${des(p)}<span class="meio"><span class="nome">${p.nome}</span><span class="menor ruim">${texto}</span></span></button>`;
  return h`${topo('Avisos e backup')}${corpo(h`
  <h2>Acabando e vencendo</h2>
  ${!a.vencendo.length && !a.baixos.length ? h`<p class="vazio">Tudo certo por aqui.</p>` : h`<div class="lista">${a.vencendo.map((v) => linha(v.produto, `${v.dias < 0 ? 'Venceu em' : 'Vence em'} ${N.mesAno(v.validade)}, ${v.qtd} un.`))}${a.baixos.map((p) => linha(p, N.estoque(p) ? `Acabando: só ${N.estoque(p)}` : 'Acabou'))}</div>`}
  <h2>Backup e ajuda</h2>
  <section class="moldura m-rosa rot"><p>Última cópia</p><h2 class="copia">${ult ? data(ult, { day: 'numeric', month: 'long' }) : 'Nenhuma'}</h2><p>${ult ? (dias >= 7 ? 'Já passou uma semana. Faça outra.' : dataHora(ult)) : 'Faça a primeira cópia agora.'}</p></section>
  <p>Seus dados ficam só neste celular. Guarde uma cópia no Google Drive ou mande para alguém da família pelo WhatsApp.</p>
  <div class="pilha"><button class="bt cheio alto" data-a="backup">${ic('nuvem')}Fazer backup agora</button>
  <label class="bt fio alto">Recuperar de um backup<input type="file" id="arqB" class="oculto"></label></div>
  <p class="suave menor">Antes de trocar os dados, o aplicativo pede para confirmar.</p>
  ${dados.config.antes ? h`<button class="texto" data-a="desfazerRestauro">Desfazer a última recuperação</button>` : ''}
  <h2>Voz sem internet</h2>
  <p>Para falar sem internet, o Android precisa ter o português do Brasil baixado. Na maioria dos celulares fica em <b>Configurações › Sistema › Idiomas › Reconhecimento de voz no dispositivo</b>. O caminho pode mudar conforme o aparelho.</p>
  <p class="suave">Escanear, buscar, escrever a frase e salvar funcionam sem internet.</p>`)}`;
};

T.mais.depois = T.avisos.depois = () => {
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

// ---------- acoes ----------
let ocupado = false;
async function tentar(f) {
  if (ocupado) return;
  ocupado = true;
  try { await f(); } catch (e) { console.error(e); avisar(e.message || 'Algo deu errado. Nada foi salvo.'); } finally { ocupado = false; }
}
async function comecar(p, motivo) {
  // nao mistura venda com saida sem vender, nem entrada com saida
  if (rasc.itens.length && (rasc.tipo !== N.MOTIVOS[motivo].tipo || (rasc.motivo === 'venda') !== (motivo === 'venda'))) {
    if (!(await perguntar('Há uma movimentação não terminada', 'Quer descartar a anterior e começar esta?', 'Descartar e começar'))) return;
    rasc = VAZIO();
  }
  if (!rasc.itens.length) { rasc.perguntarTipo = false; mudarMotivo(motivo); destaque = null; }
  if (p) { porEscolha(p); destaque = chegou = ultimoDe(p.id); }
  vai('movimento');
}
// pergunta, em folha, o primeiro produto em duvida
async function perguntarDuvida(k = rasc.itens.findIndex((i) => !i.kitId && !produto(i.produtoId) && i.opcoes?.length)) {
  const i = rasc.itens[k];
  if (!i?.opcoes?.length) return;
  const v = await folha(h`<h2>Qual produto é?</h2>${alerta(`Você disse: “${i.frase || ''}”`, 'info', 'mic')}<div class="lista">${i.opcoes.filter((id) => produto(id) || kit(id)).map((id) => (kit(id) ? linhaKit : linhaProduto)(kit(id) || produto(id), `data-v="${id}"`))}</div><button class="texto" data-v="novo">É um produto novo? Cadastrar</button>`, carregarFotos);
  if (v === 'novo') return A.itemCadastrar({ k });
  if (!v || rasc.itens[k] !== i) return;
  await A.itemEscolher({ k, id: v });
  entrou(rasc.itens[k]);
}
async function desfazerOp(o, aviso = 'Movimentação desfeita.') {
  if (!(await perguntar('Desfazer?', o.tipo === 'saida' ? 'As peças voltam para o estoque.' : 'As peças que entraram serão retiradas do estoque.', 'Desfazer', 'Voltar', 'perigo'))) return false;
  let ok = false;
  await tentar(async () => { const x = N.desfazer(o, produto); await gravar({ produtos: x.produtos, operacoes: [x.operacao] }); ok = true; avisar(aviso); desenhar(true); });
  return ok;
}

const A = {
  voltar,
  vender: () => comecar(null, 'venda'),
  chegouMercadoria: () => comecar(null, 'compra'),
  tirarSemVender: () => comecar(null, 'perda'),
  venderEste: (d) => comecar(produto(d.id) || kit(d.id), 'venda'),
  async precoScan() {
    const c = await lerCodigo();
    const p = c && (await produtoDoCodigo(c));
    if (p) mostrarPreco(p.id);
  },
  async precoNome() {
    if (!dados.produtos.size) { avisar('Cadastre o primeiro produto.'); return vai('novo'); }
    const p = await escolherProduto('Qual produto?', true);
    if (p) mostrarPreco(p.id);
  },
  motivo(d) { mudarMotivo(d.c); desenhar(true); },
  outraCliente: async () => { if (await escolherCliente()) desenhar(true); },
  paraCliente(d) { rasc.clienteId = rasc.clienteId === d.id ? null : d.id; rasc.clienteNovo = null; guardarRasc(); desenhar(true); },
  conferir() {
    if (rasc.perguntarTipo) return apontar('.escolha', 'Escolha se é entrada ou saída.');
    if (rasc.itens.some((i) => !i.kitId && !produto(i.produtoId))) return apontar('.item.falta', 'Falta dizer qual é o produto marcado.');
    if (rasc.clienteNovo?.opcoes?.length) return apontar('.escolheCliente', 'Escolha qual é o cliente.');
    vai('conferir');
  },
  duvida: (d) => perguntarDuvida(Number(d.k)),
  async desfazerVenda() {
    const o = dados.operacoes.find((x) => x.id === feito);
    if (o && (await desfazerOp(o, 'Venda desfeita. Os produtos voltaram para o estoque.'))) { feito = null; troca('inicio'); }
  },
  async buscarCodigo() {
    const c = await lerCodigo();
    const p = c && (await produtoDoCodigo(c));
    if (p) vai('produto/' + p.id);
  },
  venderKit: (d) => comecar(kit(d.id), 'venda'),
  async itemKit() {
    if (!dados.kits.size) return montarKit();
    const v = await folha(h`<h2>Qual kit?</h2><div class="lista">${kits().map((k) => linhaKit(k, `data-v="${k.id}"`))}</div><p></p><button class="btn sec" data-v="novo">Montar novo kit</button>`);
    if (v === 'novo') montarKit();
    else if (v) { porKit(kit(v)); entrou(rasc.itens.find((i) => i.kitId === v)); avisar(`${kit(v).nome} adicionado.`); }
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
  tirarCom: (d) => comecar(produto(d.id), 'perda'),
  entrarCom: (d) => comecar(produto(d.id), 'compra'),
  async venderPara(d) {
    if (rasc.itens.length && !(await perguntar('Há uma movimentação não terminada', 'Quer descartar a anterior e começar esta?', 'Descartar e começar'))) return;
    rasc = VAZIO(); rasc.clienteId = d.id; guardarRasc(); vai('movimento');
  },
  verVendas() { visao.tipo = 'mes'; visao.ref = null; vai('vendas'); },
  novaVenda: () => A.vender(),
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
      <p>${custo ? 'Toque no produto e preencha “Quanto custou para você”.' : 'Para corrigir a conta, desfaça a venda no Histórico e registre de novo com o preço. Toque no produto para guardar o preço para as próximas.'}</p>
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
      const v = await folha(h`<h2>Qual cliente é?</h2><p>Você disse: “${cn.nome}”</p><div class="lista">${cn.opcoes.filter(cliente).map((id) => h`<button class="linha" data-v="${id}">${iniciais(cliente(id).nome)}<span class="nome">${cliente(id).nome}</span></button>`)}</div><p></p><div class="pilha"><button class="btn sec" data-v="novo">Cadastrar “${cn.nome}” como novo</button><button class="btn sec" data-v="outro">Procurar outro</button></div>`);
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
    if (p) { porItem(p); entrou(ultimoDe(p.id)); avisar(`${p.nome} adicionado.`); }
  },
  async itemNome() { const p = await escolherProduto('Qual produto?', true); if (p) { porEscolha(p); entrou(ultimoDe(p.id)); } },
  itemTirar(d) {
    const k = Number(d.k), [i] = rasc.itens.splice(k, 1), lista = rasc;
    guardarRasc();
    desenhar(true);
    avisar('Tirado da lista.', () => { if (rasc !== lista) return; rasc.itens.splice(k, 0, i); guardarRasc(); entrou(i); });
  },
  qtd(d) {
    const i = rasc.itens[d.k];
    if (i.qtd + Number(d.d) < 1) return A.itemTirar(d);
    i.qtd = Math.min(99999, i.qtd + Number(d.d));
    guardarRasc();
    desenhar(true);
  },
  // quantidade e preco escritos
  async editarItem(d) {
    const i = rasc.itens[d.k], x = dadosItem(i);
    const antes = N.dinheiroCampo(i.valor);
    const v = await folha(h`<h2>${x.nome}</h2><form autocomplete="off"><label class="campo"><span>Quantidade</span><span class="caixa"><input name="q" inputmode="numeric" value="${i.qtd}"></span></label>
      ${comValor() ? h`<label class="campo"><span>${i.kitId ? 'Preço do kit' : rotValor() + ' de cada'}</span><span class="caixa"><input name="v" inputmode="decimal" value="${antes}" placeholder="0,00"></span></label>` : ''}
      <p></p><div class="pilha"><button class="btn">Pronto</button><button type="button" class="btn sec" data-v="tirar">Tirar da lista</button></div></form>`,
    (el, fim) => { $('form', el).onsubmit = (e) => { e.preventDefault(); const q = parseInt(e.target.q.value.replace(/\D/g, '')); if (q > 0) i.qtd = Math.min(q, 99999); const c = e.target.v; if (c && c.value !== antes) { i.valor = N.lerDinheiro(c.value); i.valorDito = true; } guardarRasc(); fim('ok'); }; });
    if (v === 'tirar') return A.itemTirar(d);
    if (v) desenhar(true);
  },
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
    perguntarDuvida();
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
    const motivo = rasc.motivo, op = g.operacoes.at(-1);
    rasc = VAZIO();
    guardarRasc();
    destaque = null;
    if (motivo === 'venda') { feito = op.id; return troca('concluida'); }
    troca('inicio');
    avisar((motivo === 'compra' ? 'Entrada salva.' : 'Movimentação salva.') + ' Se errou, desfaça no Histórico.', () => desfazerOp(dados.operacoes.find((x) => x.id === op.id)));
  }),
  async verOp(d) {
    const o = dados.operacoes.find((x) => x.id === d.id), v = N.totalOperacao(o);
    const r = await folha(h`<h2>${N.MOTIVOS[o.motivo].nome}</h2><p class="suave">${dataHora(o.data)}${o.clienteNome ? ' · ' + o.clienteNome : ''}</p>
      <div class="lista">${N.linhasOperacao(o).map((i) => h`<div class="linha"><span class="meio"><span class="nome">${nomeLinha(i)}</span><span class="suave menor">${i.qtd}${i.valor != null ? ' × ' + N.dinheiro(i.valor) : ' un.'}</span>${i.itens ? h`<span class="suave menor">Dentro: ${i.itens.map((x) => `${x.qtd} ${x.nome}`).join(', ')}</span>` : ''}</span>${i.valor != null ? h`<span class="fim v">${N.dinheiro(i.valor * i.qtd)}</span>` : ''}</div>`)}</div>
      ${v ? h`<div class="conta"><div><span>Total</span><b class="v">${N.dinheiro(v)}</b></div></div>` : ''}
      ${o.desfeita ? h`<p class="suave">Desfeita em ${dataHora(o.desfeita)}.</p>` : h`<p>Ao desfazer, o estoque volta ao que era. O aplicativo pergunta antes.</p>`}
      <div class="pilha">${o.desfeita ? '' : h`<button class="btn perigo" data-v="d">Desfazer esta movimentação</button>`}<button class="btn sec" data-v="">Fechar</button></div>`);
    if (r === 'd') await desfazerOp(o);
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

// ---------- desenho ----------
function mostrarPreco(id) { if (location.hash.startsWith('#/preco/')) troca('preco/' + id); else vai('preco/' + id); }
const ABA = { inicio: 'inicio', movimento: 'inicio', conferir: 'inicio', concluida: 'inicio', ditar: 'inicio', preco: 'inicio', produtos: 'produtos', produto: 'produtos', novo: 'produtos', editar: 'produtos', kit: 'produtos', kitEditar: 'produtos', caixa: 'caixa', vendas: 'caixa', clientes: 'caixa', cliente: 'caixa', clienteEditar: 'caixa', historico: 'caixa', mais: 'caixa', avisos: 'produtos' };
let telaAtual = null, rotaAtual = null, pilha = [], abasHtml = '';
function desenhar(manter) {
  let [r, ...ar] = (location.hash.slice(2) || 'inicio').split('/');
  if (r === 'conferir' && !(rasc.motivo === 'venda' && rasc.itens.length)) { r = 'movimento'; history.replaceState(null, '', '#/movimento'); }
  if (r === 'concluida' && !feito) { r = 'inicio'; history.replaceState(null, '', '#/inicio'); }
  const f = Object.hasOwn(T, r) ? T[r] : T.inicio;
  if (telaAtual !== f) telaAtual?.sair?.();
  telaAtual = f;
  if (r !== 'novo') { voltaItem = null; prefill = ''; voltaKit = false; }
  if (r !== 'kitEditar' && !voltaKit) rascKit = null; // saiu da montagem: descarta
  limparRasc();
  const rota = [r, ...ar].join('/'), mudou = rota !== rotaAtual;
  const y = scrollY, foco = manter === true ? marcaDoFoco() : null;
  tela.innerHTML = f(...ar);
  document.body.classList.toggle('azul', f === T.inicio || r === 'concluida');
  const aba = ABA[r] || 'inicio';
  const abas = [['inicio', 'balcao', 'Balcão'], ['produtos', 'estoque', 'Estoque'], ['caixa', 'caixa', 'Caixa']]
    .map(([k, i, n]) => h`<button data-ir="${k}" class="${k === aba ? 'on' : ''}" ${new Pronto(k === aba ? 'aria-current="page"' : '')}>${ic(i)}${n}</button>`).join('');
  if (abas !== abasHtml) barra.innerHTML = abasHtml = abas;
  f.depois?.(...ar);
  carregarFotos(tela);
  scrollTo(0, manter === true ? y : 0);
  porAviso();
  focar(foco);
  // transicao: so quando troca de tela; ir e voltar em sentidos opostos
  if (mudou && rotaAtual != null) {
    const volta = pilha.at(-2) === rota, abaNova = TELAS_BASE.includes(r) && TELAS_BASE.includes(rotaAtual);
    const de = abaNova || r === 'concluida' ? null : volta ? -28 : 28;
    for (const el of tela.querySelectorAll('.cab, .corpo, .rodape')) anima(el, [{ opacity: 0, transform: de ? `translateX(${de}px)` : 'none' }, { opacity: 1, transform: 'none' }], { duration: de ? 240 : 180 });
    if (volta) pilha.pop(); else if (TELAS_BASE.includes(r)) pilha = [rota]; else pilha.push(rota);
  } else if (rotaAtual == null) pilha = [rota];
  rotaAtual = rota;
  const total = $('#total', tela)?.textContent ?? null;
  if (!mudou && total && totalAntes && total !== totalAntes) anima($('#total', tela), [{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 260 });
  totalAntes = total;
  if (chegou && (r === 'movimento')) { chegou = null; cair(); }
}
new ResizeObserver(() => document.documentElement.style.setProperty('--nav', barra.offsetHeight + 'px')).observe(barra, { box: 'border-box' });
addEventListener('hashchange', () => { fecharFolha?.(null); avisoEl.classList.remove('ve'); desenhar(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ir],[data-a]');
  if (!b || folhaEl.contains(b)) return;
  if (b.dataset.ir) {
    const base = TELAS_BASE.includes(b.dataset.ir) && TELAS_BASE.includes(location.hash.slice(2) || 'inicio');
    return base || location.hash === '#/concluida' ? troca(b.dataset.ir) : vai(b.dataset.ir);
  }
  A[b.dataset.a]?.({ ...b.dataset });
});

abrir().then(semear).then(() => desenhar()).catch((e) => {
  console.error(e);
  tela.innerHTML = '<h1>Não consegui abrir os dados</h1><p>Feche o aplicativo e abra de novo. Se continuar, veja se o celular está sem espaço. Não desinstale o aplicativo: isso apaga os dados.</p>';
});
