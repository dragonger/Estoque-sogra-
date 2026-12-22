import { semear } from './semear.js';
import * as N from './nucleo.js';
import { dados, abrir, gravar, foto, exportar, restaurar } from './banco.js';
import { entender } from './ditado.js';
import * as nativo from './nativo.js';

// ---------- apoio de tela ----------
const $ = (s, r = document) => r.querySelector(s);
const tela = $('#tela'), folhaEl = $('#folha'), avisoEl = $('#aviso'), barra = $('#barra');

class Pronto { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const val = (v) => (v == null || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Pronto ? v.s : esc(v));
const h = (t, ...v) => new Pronto(t.reduce((s, x, i) => s + val(v[i - 1]) + x));

const DESENHOS = {
  codigo: '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7 8v8M10.5 8v8M14 8v8M17 8v8"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  imagem: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-9 9"/>',
  casa: '<path d="m3 11 9-8 9 8M5 10v10h14V10"/>',
  caixa: '<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',
  gente: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  barras: '<path d="M5 21v-9M12 21V4M19 21v-6M2 21h20"/>',
  volta: '<path d="m15 5-7 7 7 7"/>',
  frente: '<path d="m9 5 7 7-7 7"/>',
  // miniaturas de produto sem foto
  colar: '<path d="M5 3c0 7 3 11 7 11s7-4 7-11M12 14l3 3.5-3 3.5-3-3.5z"/>',
  anel: '<circle cx="12" cy="15.5" r="5.5"/><path d="M9.5 3h5L17 6l-5 4-5-4z"/>',
  brinco: '<path d="M9 5a3 3 0 0 1 6 0c0 2.5-3 2.5-3 5.5M12 10.5c-3 3.5-4 5-4 6.5a4 4 0 0 0 8 0c0-1.5-1-3-4-6.5z"/>',
  perfume: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M10 10V7h4v3M9 3h6v4H9zM18 4h2.5"/>',
  creme: '<path d="M6 4h12v6H6zM5 10h14v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM5 15h14"/>',
  batom: '<path d="M8 13h8v8H8zM9.5 13V9h5v4M10 9V6l4-3v6"/>',
  kit: '<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7H9a2.5 2.5 0 1 1 2.500-2.500L12 7l.5-2.500A2.500 2.500 0 1 1 15 7z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  alerta: '<path d="M12 4 2.5 20h19zM12 10v4M12 17v.1"/>',
  ...window.TEMA_DESENHOS, // cada estetica pode trocar os desenhos
};
const ic = (n) => new Pronto(`<svg viewBox="0 0 24 24" aria-hidden="true">${DESENHOS[n]}</svg>`);

let tempoAviso;
function avisar(t) {
  avisoEl.textContent = t;
  avisoEl.classList.add('ve');
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => { avisoEl.classList.remove('ve'); avisoEl.textContent = ''; }, 4200);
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
    folhaEl.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="tituloFolha" tabindex="-1">${conteudo}</div>`;
    $('h2', folhaEl)?.setAttribute('id', 'tituloFolha');
    tela.inert = barra.inert = true;
    folhaEl.hidden = false;
    avisoEl.classList.remove('ve');
    const fim = (v) => { if (fecharFolha !== fim) return; fecharFolha = null; folhaEl.hidden = true; folhaEl.innerHTML = ''; tela.inert = barra.inert = false; focar(antes); ok(v); };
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
const TELAS_BASE = ['inicio', 'produtos', 'vendas', 'clientes', 'historico'];
function voltar() {
  const [r] = location.hash.slice(2).split('/');
  if (TELAS_BASE.includes(r)) troca('inicio');
  else if (history.length > 1) history.back();
  else troca('inicio');
}

const topo = (titulo, extra = '') => h`<div class="topo"><button class="volta" data-a="voltar" aria-label="Voltar">${ic('volta')}</button><h1>${titulo}</h1>${extra}</div>`;
const letra = (n) => esc(n.trim().charAt(0).toUpperCase());
const mini = (p) => new Pronto(p.temFoto ? `<img class="mini" data-foto="${esc(p.id)}" alt="">` : `<span class="mini">${ic(N.tipoDesenho(p))}</span>`);
const linhaProduto = (p, atr = 'data-ir="produto/' + p.id + '"') => h`<button class="linha" ${new Pronto(atr)}>${mini(p)}<span class="meio"><span class="nome">${p.nome}</span><span class="suave menor">${[p.marca, p.preco != null && N.dinheiro(p.preco)].filter(Boolean).join(' · ')}</span></span><span class="qtd ${N.estoque(p) ? '' : 'zero'}">${N.estoque(p)}<small>no estoque</small></span></button>`;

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
const miniKit = () => h`<span class="mini">${ic('kit')}</span>`;
const linhaKit = (k, atr = 'data-ir="kit/' + k.id + '"') => {
  const preco = N.precoKit(k, produto), da = N.disponivelKit(k, produto);
  return h`<button class="linha" ${new Pronto(atr)}>${miniKit()}<span class="meio"><span class="nome">${k.nome}</span><span class="suave menor">${[preco != null && N.dinheiro(preco), plural(dentro(k).reduce((s, i) => s + i.qtd, 0), 'produto', 'produtos')].filter(Boolean).map((t) => t.replaceAll(' ', '\u00a0')).join(' · ')}</span></span><span class="qtd monta ${da ? '' : 'zero'}">${da}<small>dá para montar</small></span></button>`;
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

// ---------- telas ----------
const T = {};

T.inicio = () => {
  const ps = produtos(), a = N.avisos(ps), m = N.painel(ps, clientes(), dados.operacoes, { tipo: 'mes' });
  const ult = dados.config.ultimoBackup;
  const dias = ult ? Math.floor((Date.now() - new Date(ult)) / 864e5) : null;
  const recados = [
    a.vencendo.length && ['avisos', 'ruim', h`<b>${a.vencendo.length}</b> ${a.vencendo.length === 1 ? 'produto vencido ou vencendo' : 'produtos vencidos ou vencendo'}`],
    a.baixos.length && ['avisos', '', h`<b>${a.baixos.length}</b> ${a.baixos.length === 1 ? 'produto acabando' : 'produtos acabando'}`],
    ps.length && (dias == null || dias >= 7) && ['mais', '', dias == null ? 'Faça o primeiro backup' : `Faça backup: já são ${dias} dias`],
  ].filter(Boolean);
  return h`<div class="topo"><h1>Meu Estoque</h1><button class="link" data-ir="mais">Backup</button></div>
  <div class="pilha">
    ${rasc.itens.length ? h`<button class="nota" data-ir="movimento">${ic('relogio')}<span>Você tem uma <b>${rasc.tipo === 'entrada' ? 'entrada' : 'saída'} não terminada</b>. Toque para continuar.</span></button>` : ''}
    <button class="principal" data-a="escanear">${ic('codigo')}Escanear produto</button>
    <div class="par">
      <button class="secundario" data-ir="ditar">${ic('mic')}Falar ou escrever</button>
      <button class="secundario" data-a="porNome">${ic('lupa')}Buscar por nome</button>
    </div>
    ${recados.length ? h`<div class="lista">${recados.map(([ir, cor, t]) => h`<button class="linha recado ${cor}" data-ir="${ir}">${ic('alerta')}<span class="meio">${t}</span></button>`)}</div>` : ''}
  </div>
  <h2>Este mês</h2>
  <button class="mes" data-a="verVendas">
    ${m.vendas || m.receita ? h`<span class="linhaConta"><span>Você vendeu</span><b>${N.dinheiro(m.receita)}</b></span><span class="linhaConta"><span>${m.lucro < 0 ? 'Prejuízo' : 'Lucro líquido'}</span><b class="${m.lucro < 0 ? 'zero' : ''}">${N.dinheiro(Math.abs(m.lucro))}</b></span>` : h`<span>Nenhuma venda neste mês ainda.</span>`}
    <span class="ver">Ver vendas ${ic('frente')}</span>
  </button>`;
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
  return h`<div class="seletor">${seta(-1, antes, 'volta', ano ? 'Ano anterior' : 'Mês anterior')}<strong aria-live="polite">${ano ? ref.getFullYear() : data(ref, { month: 'long', year: 'numeric' })}</strong>${seta(1, depois, 'frente', ano ? 'Próximo ano' : 'Próximo mês')}</div>`;
}

function fraseComparacao(p) {
  const c = p.comparacao;
  if (!c) return '';
  const alvo = c.incompleto ? 'até ' + data(c.ate, { day: 'numeric', month: 'long', year: p.tipo === 'ano' ? 'numeric' : undefined })
    : 'em ' + (p.tipo === 'ano' ? c.ini.getFullYear() : data(c.ini, { month: 'long', year: c.ini.getFullYear() !== p.ini.getFullYear() ? 'numeric' : undefined }));
  return h`<p>${c.lucro ? `${N.dinheiro(Math.abs(c.lucro))} de lucro a ${c.lucro > 0 ? 'mais' : 'menos'} que ${alvo}.` : `O mesmo lucro que ${alvo}.`}</p>`;
}

function blocoConta(p) {
  const usou = p.usoProprio ? h`<p>Você usou ${N.dinheiro(p.usoProprio)} em produtos. Isso não entra na conta.</p>` : '';
  if (!p.vendas && !p.receita && !p.custo && !p.perdas) {
    const { ref } = refVisao();
    const quando = p.tipo === 'mes' ? 'em ' + data(ref, { month: 'long', year: 'numeric' }) : p.tipo === 'ano' ? 'em ' + ref.getFullYear() : 'até agora';
    return h`<p class="vazio">Nenhuma venda ${quando}.</p>${usou}`;
  }
  return h`<div class="razao">
    <div><span>Você vendeu</span><span>${N.dinheiro(p.receita)}</span></div>
    <div><span>Custo do que vendeu</span><span>${menos(p.custo)}</span></div>
    ${p.perdas ? h`<div><span>Perdas e quebras</span><span>${menos(p.perdas)}</span></div>` : ''}
    <div class="soma"><span>${p.lucro < 0 ? 'Prejuízo' : 'Lucro líquido'}</span><strong class="${p.lucro < 0 ? 'zero' : ''}">${N.dinheiro(Math.abs(p.lucro))}</strong></div>
  </div>
  <div class="notas">${p.vendas ? h`<p>${plural(p.vendas, 'venda', 'vendas')}, em média ${N.dinheiro(p.media)} cada.</p>` : ''}${fraseComparacao(p)}${usou}</div>`;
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
    h`<span class="mini">${letra(c.nome || '?')}</span>`, c.nome, `${plural(c.compras, 'compra', 'compras')}, última ${diaCurto(c.ultima)}`, N.dinheiro(c.total)))}</div>${verTodos('todosC', p.clientes.length)}` : ''}${sem}`;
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
  const topoV = h`<div class="topo"><h1>Vendas</h1></div>`;
  const p = painelVisao();
  if (!dados.operacoes.some((o) => o.motivo === 'venda' && !o.desfeita)) {
    return h`${topoV}<p>Depois da primeira venda, aqui aparecem o que você vendeu, o lucro, os produtos que mais saem e quem mais compra.</p>
    <button class="btn" data-a="novaVenda">Registrar uma venda</button>${parados(p)}${estoqueAgora()}`;
  }
  return h`${topoV}
  <div class="fichas">${[['mes', 'Mês'], ['ano', 'Ano'], ['tudo', 'Tudo']].map(([k, n]) => h`<button class="ficha ${k === visao.tipo ? 'sim' : ''}" aria-pressed="${String(k === visao.tipo)}" data-a="per" data-c="${k}">${n}</button>`)}</div>
  ${visao.tipo === 'tudo' ? '' : seletor()}
  ${blocoConta(p)}${avisosConta(p)}${grafico()}${maisVendidos(p)}${kitsVendidos(p)}${quemComprou(p)}${parados(p)}${estoqueAgora()}`;
};

let filtroP = { t: '', c: '', kits: false }; // kits fica fora de c para nao colidir com um tipo chamado "Kits"
T.produtos = () => {
  const cats = [...new Set(produtos().map((p) => p.categoria).filter(Boolean))].sort();
  if (filtroP.c && !cats.includes(filtroP.c)) filtroP.c = '';
  if (!dados.kits.size) filtroP.kits = false;
  const ficha = (sim, a, c, nome) => h`<button class="ficha ${sim ? 'sim' : ''}" aria-pressed="${String(sim)}" data-a="${a}" data-c="${c}">${nome}</button>`;
  return h`<div class="topo quebra"><h1>Produtos</h1><span class="acoes"><button class="link" data-ir="kitEditar/novo">+ Kit</button><button class="link" data-ir="novo">+ Novo</button></span></div>
  <div class="comBotao buscaCod"><input class="campo" id="busca" type="search" placeholder="Nome, marca ou código" aria-label="Buscar produto" value="${filtroP.t}"><button class="btn sec" data-a="buscarCodigo" aria-label="Buscar pelo código de barras">${ic('codigo')}</button></div>
  ${cats.length || dados.kits.size ? h`<div class="fichas">${ficha(!filtroP.c && !filtroP.kits, 'cat', '', 'Todos')}${dados.kits.size ? ficha(filtroP.kits, 'catKits', '', 'Kits') : ''}${cats.map((c) => ficha(c === filtroP.c, 'cat', c, c))}</div>` : ''}
  <div id="res"></div>`;
};
T.produtos.depois = () => {
  const pinta = () => {
    const l = filtroP.kits ? [] : filtrar(produtos().filter((p) => !filtroP.c || p.categoria === filtroP.c), filtroP.t, camposProduto);
    const k = filtroP.c ? [] : filtrar(kits(), filtroP.t, camposKit);
    $('#res').innerHTML = l.length || k.length ? `<div class="lista">${k.map((x) => linhaKit(x)).join('')}${l.map((p) => linhaProduto(p)).join('')}</div>`
      : `<div class="vazio"><p>${dados.produtos.size ? 'Nenhum produto encontrado.' : 'Nenhum produto ainda. Escaneie o primeiro ou toque em “+ Novo”.'}</p></div>`;
    carregarFotos(tela);
  };
  $('#busca').oninput = (e) => { filtroP.t = e.target.value; pinta(); };
  pinta();
};

T.produto = (id) => {
  const p = produto(id);
  if (!p) return T.sumiu();
  const ops = dados.operacoes.filter((o) => o.itens.some((i) => i.produtoId === id)).slice(0, 10);
  return h`${topo(p.nome, h`<button class="link" data-ir="editar/${id}">Editar</button>`)}
  ${p.temFoto ? h`<img class="capa" data-foto="${id}" alt="Foto de ${p.nome}">` : ''}
  <div class="numeros">
    <div><span>No estoque</span><b class="${N.estoque(p) ? '' : 'zero'}">${pecas(N.estoque(p))}</b></div>
    <div><span>Preço de venda</span><b>${p.preco == null ? 'Sem preço' : N.dinheiro(p.preco)}</b></div>
    <div><span>Custo</span><b>${p.custo == null ? 'Sem custo' : N.dinheiro(p.custo)}</b></div>
    <div><span>Marca</span><b>${p.marca || 'Sem marca'}</b></div>
  </div><p></p>
  <div class="par"><button class="btn" data-a="sairCom" data-id="${id}">Vender ou tirar</button><button class="btn verde" data-a="entrarCom" data-id="${id}">Dar entrada</button></div>
  <p></p><button class="btn sec" data-a="acertar" data-id="${id}">Corrigir a quantidade</button>
  ${p.lotes.some((l) => l.validade) ? h`<h2>Validade</h2><div class="lista">${p.lotes.map((l) => { const d = l.validade ? N.diasAteVencer(l.validade) : null; return h`<div class="linha"><span class="meio">${l.validade ? N.mesAno(l.validade) : 'Sem validade informada'} ${d == null || d > 60 ? '' : h`<span class="selo ${d < 0 ? 'ruim' : 'alerta'}">${d < 0 ? 'Vencido' : 'Vence logo'}</span>`}</span><span class="qtd">${l.qtd}</span></div>`; })}</div>` : ''}
  <h2>Código de barras</h2><p>${p.codigos?.length ? p.codigos.join(', ') : 'Nenhum.'} <button class="link" data-a="ligarCodigo" data-id="${id}">Adicionar código</button></p>
  ${ops.length ? h`<h2>Últimas movimentações</h2><div class="lista">${ops.map((o) => linhaOp(o))}</div>` : ''}`;
};
T.sumiu = () => h`${topo('Não encontrado')}<p>Este registro foi apagado.</p>`;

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
  return h`${topo(novo ? 'Novo produto' : 'Editar produto')}
  <form id="fp" autocomplete="off">
    <label class="rotulo" for="codigos">Código de barras <span class="suave">(se tiver)</span></label>
    <div class="comBotao codigo"><input class="campo" id="codigos" name="codigos" value="${(p.codigos || (codigo ? [codigo] : [])).join(', ')}"><button type="button" class="btn sec" id="lerCod">${ic('codigo')}Escanear</button></div>
    <img class="capa" id="previa" alt="Foto do produto" ${new Pronto(p.temFoto ? `data-foto="${p.id}"` : 'hidden')}>
    <div class="par fotos">
      <label class="btn sec">${ic('camera')}<span id="rotCamera">${p.temFoto ? 'Tirar outra' : 'Tirar foto'}</span><input type="file" accept="image/*" capture="environment" id="arqCamera" class="oculto"></label>
      <label class="btn sec">${ic('imagem')}Galeria<input type="file" accept="image/*" id="arqFoto" class="oculto"></label>
    </div>
    <button type="button" class="link centro" id="tirarFoto" ${new Pronto(p.temFoto ? '' : 'hidden')}>Remover foto</button>
    <label>Nome<input class="campo" name="nome" required maxlength="120" value="${p.nome || ''}" placeholder="Ex.: Creme para mãos"></label>
    <label>Marca<input class="campo" name="marca" list="marcas" maxlength="60" value="${p.marca || ''}" placeholder="Ex.: Avon"></label>
    <datalist id="marcas">${marcas.map((m) => h`<option value="${m}">`)}</datalist>
    <label>Tipo<input class="campo" name="categoria" list="cats" maxlength="60" value="${p.categoria || ''}" placeholder="Ex.: Cremes"></label>
    <datalist id="cats">${cats.map((m) => h`<option value="${m}">`)}</datalist>
    <div class="${comQtd ? 'par' : ''}">
      <label>Preço de venda<input class="campo" name="preco" inputmode="decimal" value="${N.dinheiroCampo(p.preco)}" placeholder="0,00"></label>
      ${comQtd ? h`<label>Quantidade<input class="campo" name="qtd" type="number" inputmode="numeric" min="0" step="1" value="1"></label>` : ''}
    </div>
    ${comQtd ? h`<label>Validade <span class="suave">(se tiver)</span><input class="campo" name="validade" type="month"></label>` : ''}
    <details class="opcoes" ${new Pronto(novo ? '' : 'open')}><summary>Mais opções</summary>
      <label>Quanto custou para você<input class="campo" name="custo" inputmode="decimal" value="${N.dinheiroCampo(p.custo)}" placeholder="0,00"></label>
      <label>Avisar quando sobrar <span class="suave">(0 = não avisar)</span><input class="campo" name="minimo" type="number" inputmode="numeric" min="0" step="1" value="${p.minimo ?? 1}"></label>
      <label>Apelido para o ditado <span class="suave">(como você costuma falar)</span><input class="campo" name="apelidos" value="${(p.apelidos || []).join(', ')}"></label>
    </details>
    <div class="pilha">
      <button class="btn">Salvar</button>
      ${novo ? '' : h`<button type="button" class="btn perigo" data-a="apagarProduto" data-id="${p.id}">Apagar produto</button>`}
    </div>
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

// ---------- kits ----------
T.kit = (id) => {
  const k = kit(id);
  if (!k) return T.sumiu();
  const preco = N.precoKit(k, produto), { custo } = N.somaKit(k.itens, produto), da = N.disponivelKit(k, produto);
  const faltam = da ? [] : dentro(k).filter((i) => N.estoque(produto(i.produtoId)) < i.qtd).map((i) => produto(i.produtoId).nome);
  const numero = (nome, valor, cor = '') => h`<div><span>${nome}</span><b class="${cor}">${valor}</b></div>`;
  return h`${topo(k.nome, h`<button class="link" data-ir="kitEditar/${id}">Editar</button>`)}
  <div class="numeros">
    ${numero('Preço do kit', preco == null ? 'Sem preço' : N.dinheiro(preco))}
    ${numero('Dá para montar', da, da ? '' : 'zero')}
    ${custo == null ? '' : numero('Custo por kit', N.dinheiro(custo))}
    ${custo == null || preco == null ? '' : numero(preco < custo ? 'Prejuízo por kit' : 'Lucro por kit', N.dinheiro(Math.abs(preco - custo)), preco < custo ? 'zero' : '')}
  </div><p></p>
  ${faltam.length ? h`<div class="nota ruim">${ic('alerta')}<span>Para montar, falta no estoque: <b>${faltam.join(', ')}</b>.</span></div><p></p>` : ''}
  <button class="btn" data-a="venderKit" data-id="${id}">Vender este kit</button>
  <h2>O que vem dentro</h2>
  <div class="lista">${dentro(k).map((i) => {
    const p = produto(i.produtoId);
    return h`<button class="linha" data-ir="produto/${p.id}">${mini(p)}<span class="meio"><span class="nome">${p.nome}</span><span class="suave menor">${[p.marca, `tem ${N.estoque(p)} no estoque`].filter(Boolean).join(' · ')}</span></span><span class="qtd">${i.qtd}<small>no kit</small></span></button>`;
  })}</div>
  <p class="suave depois">Os produtos continuam soltos no estoque.</p>`;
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
    return h`<div class="item"><header>${mini(p)}<div><b>${p.nome}</b><br><span class="menor suave">${[p.marca, p.preco == null ? 'sem preço' : (N.dinheiro(p.preco) + ' cada').replaceAll(' ', '\u00a0')].filter(Boolean).join(' · ')}</span></div><button type="button" class="tira" data-a="kitTirar" data-k="${k}" aria-label="Remover ${p.nome}">${ic('x')}</button></header>
      <div class="conta"><button type="button" data-a="kitQtd" data-k="${k}" data-d="-1" aria-label="Diminuir">−</button><input data-k="${k}" class="kq" inputmode="numeric" value="${i.qtd}" aria-label="Quantidade de ${p.nome}"><button type="button" data-a="kitQtd" data-k="${k}" data-d="1" aria-label="Aumentar">+</button></div></div>`;
  });
  return h`${topo(id === 'novo' ? 'Novo kit' : 'Editar kit')}
  <form id="fk" autocomplete="off">
    <label>Nome do kit<input class="campo" name="nome" maxlength="80" value="${rascKit.nome}" placeholder="Ex.: Dia das Mães"></label>
    <h2>Produtos do kit</h2>
    <div id="itensKit">${itens.length ? itens : h`<p class="vazio">Escaneie ou procure pelo nome o que vai no kit.</p>`}</div>
    <div class="atalhos"><button type="button" class="btn sec" data-a="kitScan">${ic('codigo')}Escanear</button><button type="button" class="btn sec" data-a="kitNome">${ic('lupa')}Por nome</button></div>
    <p></p>
    <label class="preco">Preço do kit<input class="campo" name="preco" inputmode="decimal" value="${rascKit.preco}" placeholder="0,00" aria-describedby="contaKit"></label>
    <p class="suave" id="contaKit" aria-live="polite">${textoContaKit()}</p>
    <div class="pilha">
      <button class="btn">Salvar kit</button>
      ${id === 'novo' ? '' : h`<button type="button" class="btn perigo" data-a="apagarKit" data-id="${id}">Apagar kit</button>`}
    </div>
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
T.ditar = () => h`${topo('Falar ou escrever')}
  ${nativo.temVoz() ? h`<div class="fala"><button class="mic" id="mic" aria-label="Falar">${ic('mic')}</button><p class="forte" id="estado">Toque para falar</p></div>` : ''}
  <label>${nativo.temVoz() ? 'Ou escreva aqui' : 'Escreva o que aconteceu'}<textarea class="campo" id="frase" maxlength="500" placeholder="Ex.: 2 cremes para mãos da Avon para a Maria">${fraseAtual}</textarea></label>
  <button class="btn" data-a="entender">Continuar</button>
  <h2>Exemplos</h2>
  <p class="suave">“Vendi 2 batons e 1 colar para a Joana”<br>“Chegaram 10 cremes para mãos”<br>“Vendi um anel por 80 reais para a Maria”<br>“Quebrou um perfume”</p>
  <p class="suave menor">Você confere tudo antes de salvar.</p>`;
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

// ---------- movimento ----------
T.movimento = () => {
  const m = N.MOTIVOS[rasc.motivo];
  const motivos = Object.entries(N.MOTIVOS).filter(([, x]) => x.tipo === rasc.tipo && !x.interno);
  const comCliente = ['venda', 'devolucao_cliente'].includes(rasc.motivo);
  const comValor = ['venda', 'compra', 'devolucao_cliente'].includes(rasc.motivo);
  const c = cliente(rasc.clienteId), cn = rasc.clienteNovo;
  const total = rasc.itens.reduce((s, i) => s + (i.valor || 0) * i.qtd, 0);
  return h`${topo(rasc.tipo === 'entrada' ? 'Entrada no estoque' : 'Saída do estoque')}
  ${rasc.perguntarTipo ? h`<div class="nota" style="margin-bottom:12px">${ic('alerta')}<span>Você não disse se é entrada ou saída. Escolha abaixo.</span></div>` : ''}
  <div class="escolha"><button class="${rasc.tipo === 'saida' && !rasc.perguntarTipo ? 'sim' : ''}" aria-pressed="${String(rasc.tipo === 'saida' && !rasc.perguntarTipo)}" data-a="tipo" data-t="venda">Saída</button><button class="${rasc.tipo === 'entrada' && !rasc.perguntarTipo ? 'sim entra' : ''}" aria-pressed="${String(rasc.tipo === 'entrada' && !rasc.perguntarTipo)}" data-a="tipo" data-t="compra">Entrada</button></div>
  <p></p>
  <label>Motivo<select class="campo" id="motivo">${motivos.map(([k, x]) => h`<option value="${k}" ${k === rasc.motivo ? 'selected' : ''}>${x.nome}</option>`)}</select></label>
  ${comCliente ? h`<p class="forte" id="rotCliente" style="margin-bottom:6px">Cliente</p><div class="lista escolheCliente" style="margin-bottom:14px"><button class="linha" data-a="cliente" id="bCliente" aria-labelledby="rotCliente bCliente"><span class="mini">${c || cn ? letra((c || cn).nome) : ic('gente')}</span><span class="meio"><span class="nome">${c?.nome || cn?.nome || 'Escolher cliente'}</span><span class="suave menor">${c ? 'Toque para trocar' : cn ? (cn.opcoes?.length ? 'Qual cliente é? Toque para escolher' : 'Cliente novo: será cadastrado ao salvar') : 'Pode ficar sem cliente'}</span></span></button></div>` : ''}
  <h2>Produtos</h2>
  ${rasc.itens.length ? rasc.itens.map((i, k) => itemMov(i, k, comValor)) : h`<p class="vazio">Adicione um produto.</p>`}
  <div class="atalhos"><button class="btn sec" data-a="itemScan">${ic('codigo')}Escanear</button><button class="btn sec" data-a="itemNome">${ic('lupa')}Por nome</button>${rasc.motivo === 'compra' ? '' : h`<button class="btn sec" data-a="itemKit">${ic('kit')}Kit</button>`}</div>
  ${comValor && rasc.itens.length ? h`<div class="total"><span>Total</span><span id="total">${N.dinheiro(total)}</span></div>` : h`<p></p>`}
  ${rasc.itens.length ? h`<div class="pilha"><button class="btn ${m.tipo === 'entrada' ? 'verde' : ''}" data-a="confirmar">${m.tipo === 'entrada' ? 'Confirmar entrada' : rasc.motivo === 'venda' ? 'Confirmar venda' : 'Confirmar saída'}</button><button class="link centro" data-a="descartar">Descartar</button></div>` : ''}`;
};
function itemMov(i, k, comValor) {
  const p = produto(i.produtoId);
  const fechar = h`<button class="tira" data-a="itemTirar" data-k="${k}" aria-label="Remover ${p?.nome || i.frase || 'item'}">${ic('x')}</button>`;
  const conta = h`<div class="conta"><button data-a="qtd" data-k="${k}" data-d="-1" aria-label="Diminuir">−</button><input data-k="${k}" class="iq" inputmode="numeric" value="${i.qtd}" aria-label="Quantidade"><button data-a="qtd" data-k="${k}" data-d="1" aria-label="Aumentar">+</button></div>`;
  if (i.kitId) {
    const q = kit(i.kitId), da = N.disponivelKit(q, produto);
    return h`<div class="item"><header>${miniKit()}<div><b>${q.nome}</b><br><span class="menor suave">${conteudoKit(q)}</span><br><span class="menor ${rasc.tipo === 'saida' && i.qtd > da ? 'zero forte' : 'suave'}">dá para montar ${da}</span></div><button class="tira" data-a="itemTirar" data-k="${k}" aria-label="Remover ${q.nome}">${ic('x')}</button></header>
      <div class="campos">${conta}${comValor ? h`<label>Preço do kit<input class="campo iv" data-k="${k}" inputmode="decimal" value="${N.dinheiroCampo(i.valor)}" placeholder="0,00"></label>` : ''}</div>
      <button class="link" data-a="itemSeparar" data-k="${k}">Mudar produtos</button></div>`;
  }
  if (!p) return h`<div class="item falta"><header><div><b>${i.opcoes?.length ? 'Qual produto é?' : 'Não achei este produto'}</b><br><span class="suave">Você disse: “${i.frase || ''}”</span></div>${fechar}</header>
    ${i.opcoes?.length ? h`<div class="lista" style="margin-bottom:12px">${i.opcoes.filter((id) => produto(id) || kit(id)).map((id) => (kit(id) ? linhaKit : linhaProduto)(kit(id) || produto(id), `data-a="itemEscolher" data-k="${k}" data-id="${id}"`))}</div>` : ''}
    <div class="par"><button class="btn sec" data-a="itemProcurar" data-k="${k}">Procurar</button><button class="btn sec" data-a="itemCadastrar" data-k="${k}">Cadastrar</button></div></div>`;
  const tem = N.estoque(p);
  return h`<div class="item"><header>${mini(p)}<div><b>${p.nome}</b><br><span class="menor ${rasc.tipo === 'saida' && i.qtd > tem ? 'zero forte' : 'suave'}">${[p.marca, `tem ${tem} no estoque`].filter(Boolean).join(' · ')}</span></div>${fechar}</header>
    <div class="campos">${conta}
    ${comValor ? h`<label>${rasc.tipo === 'entrada' && rasc.motivo === 'compra' ? 'Custo de cada' : 'Preço de cada'}<input class="campo iv" data-k="${k}" inputmode="decimal" value="${N.dinheiroCampo(i.valor)}" placeholder="0,00"></label>` : ''}
    ${rasc.tipo === 'entrada' ? h`<label>Validade <span class="suave">(se tiver)</span><input class="campo ival" data-k="${k}" type="month" value="${i.validade || ''}"></label>` : ''}</div></div>`;
}
T.movimento.depois = () => {
  $('#motivo').onchange = (e) => { mudarMotivo(e.target.value); desenhar(true); };
  const totalizar = () => { const t = $('#total'); if (t) t.textContent = N.dinheiro(rasc.itens.reduce((s, i) => s + (i.valor || 0) * i.qtd, 0)); guardarRasc(); };
  for (const c of tela.querySelectorAll('.iq')) {
    c.onfocus = () => c.select();
    c.oninput = () => { const n = parseInt(c.value.replace(/\D/g, '')); if (n > 0) { rasc.itens[c.dataset.k].qtd = Math.min(n, 99999); totalizar(); } };
    c.onblur = () => { c.value = rasc.itens[c.dataset.k]?.qtd ?? ''; };
  }
  for (const c of tela.querySelectorAll('.iv')) c.oninput = () => { const i = rasc.itens[c.dataset.k]; i.valor = N.lerDinheiro(c.value); i.valorDito = true; totalizar(); };
  for (const c of tela.querySelectorAll('.ival')) c.onchange = () => { rasc.itens[c.dataset.k].validade = c.value || null; guardarRasc(); };
};

// ---------- historico, clientes, avisos ----------
function linhaOp(o, soHora, semNome) {
  const v = N.totalOperacao(o);
  const quando = soHora ? new Date(o.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : dataHora(o.data);
  // venda e o caso comum: so as outras movimentacoes ganham etiqueta
  const selos = [o.motivo !== 'venda' && h`<span class="selo ${o.desfeita ? '' : o.tipo === 'entrada' ? 'bom' : ''}">${N.MOTIVOS[o.motivo].nome}</span>`, o.desfeita && h`<span class="selo ruim">Desfeita</span>`].filter(Boolean);
  return h`<button class="linha" data-a="verOp" data-id="${o.id}"><span class="meio"><span class="nome">${N.linhasOperacao(o).map((l) => `${l.qtd} ${nomeLinha(l)}`).join(', ')}</span><span class="suave menor">${[quando, !semNome && o.clienteNome].filter(Boolean).join(' · ')}</span>${selos.length ? h`<span class="selos">${selos}</span>` : ''}</span>${o.motivo === 'venda' && v ? h`<span class="valorLinha">${N.dinheiro(v)}</span>` : ''}</button>`;
}
function porDia(l) {
  const dias = new Map();
  for (const o of l.slice(0, limiteH)) {
    const k = new Date(o.data).toDateString();
    dias.set(k, [...(dias.get(k) || []), o]);
  }
  return [...dias].map(([k, ops]) => {
    const vendas = l.filter((o) => o.motivo === 'venda' && !o.desfeita && new Date(o.data).toDateString() === k);
    const total = vendas.length > 1 && vendas.reduce((s, o) => s + N.totalOperacao(o), 0); // com uma venda so, a linha ja diz
    return h`<h2 class="dia"><span>${diaNome(ops[0].data)}</span>${total ? h`<span>Total ${N.dinheiro(total)}</span>` : ''}</h2><div class="lista">${ops.map((o) => linhaOp(o, true))}</div>`;
  });
}
let filtroH = '', limiteH = 50;
T.historico = () => {
  const l = dados.operacoes.filter((o) => !filtroH || (filtroH === 'venda' ? o.motivo === 'venda' : o.tipo === filtroH));
  return h`<div class="topo"><h1>Histórico</h1></div>
  <div class="fichas">${[['', 'Tudo'], ['venda', 'Vendas'], ['saida', 'Saídas'], ['entrada', 'Entradas']].map(([k, n]) => h`<button  class="ficha ${k === filtroH ? 'sim' : ''}" aria-pressed="${String(k === filtroH)}" data-a="filtroH" data-c="${k}">${n}</button>`)}</div>
  ${l.length ? h`${porDia(l)}${l.length > limiteH ? h`<p></p><button class="btn sec" data-a="maisH">Mostrar mais</button>` : ''}` : h`<p class="vazio">Nada por aqui ainda.</p>`}`;
};
let filtroC = '';
T.clientes = () => h`<div class="topo"><h1>Clientes</h1><button class="link" data-ir="clienteEditar/novo">+ Novo</button></div>
  <input class="campo busca" id="busca" type="search" placeholder="Nome do cliente" aria-label="Buscar cliente" value="${filtroC}"><div id="res"></div>`;
const comprasDeTodos = () => new Map(N.painel(produtos(), clientes(), dados.operacoes, { tipo: 'tudo' }).clientes.map((c) => [c.id, c]));
T.clientes.depois = () => {
  const compras = comprasDeTodos();
  const pinta = () => {
    const l = filtrar(clientes(), filtroC, (c) => c.nome + ' ' + (c.telefone || ''));
    $('#res').innerHTML = l.length ? `<div class="lista">${l.map((c) => {
      const x = compras.get(c.id);
      return h`<button class="linha" data-ir="cliente/${c.id}"><span class="mini">${letra(c.nome)}</span><span class="meio"><span class="nome">${c.nome}</span><span class="suave menor">${x ? `${N.dinheiro(x.total)} · última ${diaCurto(x.ultima)}` : 'Nenhuma compra ainda'}</span></span></button>`;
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
  const soma = comprasDeTodos().get(id);
  return h`${topo(c.nome, h`<button class="link" data-ir="clienteEditar/${id}">Editar</button>`)}
  ${c.telefone ? h`<p>${c.telefone}</p>` : ''}${c.obs ? h`<p class="suave">${c.obs}</p>` : ''}
  <div class="numeros"><div><span>Já comprou</span><b>${N.dinheiro(soma?.total || 0)}</b></div><div><span>Compras</span><b>${soma?.compras || 0}</b></div></div><p></p>
  <button class="btn" data-a="venderPara" data-id="${id}">Nova venda para este cliente</button>
  <h2>Compras</h2>${ops.length ? h`<div class="lista">${ops.map((o) => linhaOp(o, false, true))}</div>` : h`<p class="vazio">Nenhuma compra ainda.</p>`}`;
};
T.clienteEditar = (id) => {
  const c = id === 'novo' ? {} : cliente(id);
  if (!c) return T.sumiu();
  return h`${topo(c.id ? 'Editar cliente' : 'Novo cliente')}<form id="fc" autocomplete="off">
  <label>Nome<input class="campo" name="nome" required maxlength="80" value="${c.nome || ''}"></label>
  <label>Telefone<input class="campo" name="telefone" type="tel" maxlength="30" value="${c.telefone || ''}"></label>
  <label>Observação<textarea class="campo" name="obs" maxlength="500">${c.obs || ''}</textarea></label>
  <div class="pilha"><button class="btn">Salvar</button>${c.id ? h`<button type="button" class="btn perigo" data-a="apagarCliente" data-id="${c.id}">Apagar cliente</button>` : ''}</div></form>`;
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
T.avisos = () => {
  const a = N.avisos(produtos());
  return h`${topo('Avisos')}
  ${a.vencendo.length ? h`<h2>Validade</h2><div class="lista">${a.vencendo.map((v) => h`<button class="linha" data-ir="produto/${v.produto.id}">${mini(v.produto)}<span class="meio"><span class="nome">${v.produto.nome}</span><span class="selo ${v.dias < 0 ? 'ruim' : 'alerta'}">${v.dias < 0 ? 'Venceu em' : 'Vence em'} ${N.mesAno(v.validade)}</span></span><span class="qtd">${v.qtd}</span></button>`)}</div>` : ''}
  ${a.baixos.length ? h`<h2>Acabando</h2><div class="lista">${a.baixos.map((p) => linhaProduto(p))}</div>` : ''}
  ${!a.vencendo.length && !a.baixos.length ? h`<p class="vazio">Tudo certo por aqui.</p>` : ''}`;
};
T.mais = () => h`${topo('Backup e ajuda')}
  <h2>Backup</h2>
  <p>Seus dados ficam só neste celular. Guarde uma cópia no Google Drive ou mande para alguém da família pelo WhatsApp.</p>
  <p class="suave">${dados.config.ultimoBackup ? 'Último backup: ' + dataHora(dados.config.ultimoBackup) : 'Nenhum backup feito ainda.'}</p>
  <div class="pilha"><button class="btn" data-a="backup">Fazer backup agora</button>
  <label class="btn sec" style="margin:0">Recuperar de um backup<input type="file" id="arqB" class="oculto"></label>
  ${dados.config.antes ? h`<button class="link" data-a="desfazerRestauro">Desfazer a última recuperação</button>` : ''}</div>
  <h2>Voz sem internet</h2>
  <p>Para falar sem internet, o Android precisa ter o português do Brasil baixado. Na maioria dos celulares fica em <b>Configurações › Sistema › Idiomas › Reconhecimento de voz no dispositivo</b>. O caminho pode mudar conforme o aparelho.</p>
  <p class="suave">Escanear, buscar, escrever a frase e salvar funcionam sem internet.</p>`;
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

// ---------- acoes ----------
let ocupado = false;
async function tentar(f) {
  if (ocupado) return;
  ocupado = true;
  try { await f(); } catch (e) { console.error(e); avisar(e.message || 'Algo deu errado. Nada foi salvo.'); } finally { ocupado = false; }
}
async function comecar(p, motivo) {
  if (rasc.itens.length && rasc.tipo !== N.MOTIVOS[motivo].tipo) {
    if (!(await perguntar('Há uma movimentação não terminada', 'Quer descartar a anterior e começar esta?', 'Descartar e começar'))) return;
    rasc = VAZIO();
  }
  if (!rasc.itens.length) { rasc.perguntarTipo = false; mudarMotivo(motivo); }
  if (p) porEscolha(p);
  vai('movimento');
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
    const nome = { venda: 'Venda salva.', compra: 'Entrada salva.' }[rasc.motivo] || 'Movimentação salva.';
    rasc = VAZIO();
    guardarRasc();
    troca('inicio');
    avisar(nome + ' Se errou, desfaça no Histórico.');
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

// ---------- desenho ----------
let telaAtual = null;
function desenhar(manter) {
  const [r, ...ar] = (location.hash.slice(2) || 'inicio').split('/');
  const f = Object.hasOwn(T, r) ? T[r] : T.inicio;
  if (telaAtual !== f) telaAtual?.sair?.();
  telaAtual = f;
  if (r !== 'novo') { voltaItem = null; prefill = ''; voltaKit = false; }
  if (r !== 'kitEditar' && !voltaKit) rascKit = null; // saiu da montagem: descarta
  limparRasc();
  const y = scrollY, foco = manter === true ? marcaDoFoco() : null;
  tela.innerHTML = f(...ar);
  barra.innerHTML = [['inicio', 'casa', 'Início'], ['produtos', 'caixa', 'Produtos'], ['vendas', 'barras', 'Vendas'], ['clientes', 'gente', 'Clientes'], ['historico', 'relogio', 'Histórico']]
    .map(([k, i, n]) => h`<button data-ir="${k}" class="${k === r ? 'sim' : ''}" ${new Pronto(k === r ? 'aria-current="page"' : '')}>${ic(i)}${n}</button>`).join('');
  f.depois?.(...ar);
  carregarFotos(tela);
  scrollTo(0, manter === true ? y : 0);
  focar(foco);
}
addEventListener('hashchange', () => { fecharFolha?.(null); desenhar(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ir],[data-a]');
  if (!b || folhaEl.contains(b)) return;
  if (b.dataset.ir) {
    const base = TELAS_BASE.includes(b.dataset.ir) && TELAS_BASE.includes(location.hash.slice(2) || 'inicio');
    return base ? troca(b.dataset.ir) : vai(b.dataset.ir);
  }
  A[b.dataset.a]?.({ ...b.dataset });
});

abrir().then(semear).then(desenhar).catch((e) => {
  console.error(e);
  tela.innerHTML = '<h1>Não consegui abrir os dados</h1><p>Feche o aplicativo e abra de novo. Se continuar, veja se o celular está sem espaço. Não desinstale o aplicativo: isso apaga os dados.</p>';
});
