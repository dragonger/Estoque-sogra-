// Telas do Meu Estoque, no desenho Vitrine. Regras em nucleo.js e pedidos.js; telas de pedidos em telas-pedidos.js.
import { NOVIDADES, VERSAO, novasDesde } from './novidades.js';
import * as N from './nucleo.js';
import { dados, abrir, gravar, foto, exportar, restaurar } from './banco.js';
import { entender } from './ditado.js';
import * as nativo from './nativo.js';
import { desenhoDe, dentroKit } from './desenhos.js';
import * as P from './pedidos.js';
import { ligarPedidos, pedidos } from './telas-pedidos.js';
import { ligarLoja } from './telas-loja.js';
import { ligarCompras } from './telas-compras.js';
import { ligarClientes } from './telas-clientes.js';
import { textoResumo } from './mensagens.js';
import { achaTelefone, haMaisTempo, linkZap, numeroZap, textoOi } from './clientes.js';
import { ligarFoto } from './telas-foto.js';
import { ligarTeclado } from './teclado.js';
import { ligarTipos } from './telas-tipos.js';
import { ligarMarcas } from './telas-marcas.js';
import { ligarContas } from './telas-contas.js';
import { ligarCampos, limparErrados, recado, vigiar } from './campos.js';
import { mesma as mesmaMarca } from './marcas.js';
import { ritmoDe } from './reposicao.js';
import * as Tp from './tipos.js';
import * as Md from './modelos.js';
import { ligarSincronia, conferirLoja } from './sincronia.js';
import { ligarCopia } from './copia.js';
import { ligarTelaCopia } from './telas-copia.js';
import { ligarTutorial } from './tutorial.js';

// ---------- apoio de tela ----------
const $ = (s, r = document) => r.querySelector(s);
const tela = $('#tela'), folhaEl = $('#folha'), avisoEl = $('#aviso'), barra = $('#barra'), base = $('#base'), abas = $('#abas');

class Pronto { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const val = (v) => (v == null || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Pronto ? v.s : esc(v));
const h = (t, ...v) => new Pronto(t.reduce((s, x, i) => s + val(v[i - 1]) + x));
const cru = (s) => new Pronto(s);

// ---------- icones (os do desenho aprovado) ----------
const svg = (d, cls = '') => new Pronto(`<svg${cls && ` class="${cls}"`} viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">${d}</svg>`);
const I = {
  sacola: svg('<path d="M8 7V6a4 4 0 0 1 8 0v1h3.2l1.3 13.2a1.6 1.6 0 0 1-1.6 1.8H5.1a1.6 1.6 0 0 1-1.6-1.8L4.8 7zm2 0h4V6a2 2 0 0 0-4 0z"/>'),
  caixas: svg('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="4"/><rect x="3" y="13" width="8" height="8" rx="4"/><rect x="13" y="13" width="8" height="8" rx="2"/>'),
  gente: svg('<circle cx="9" cy="8" r="4"/><path d="M1.5 21c0-4.2 3.3-7 7.5-7s7.5 2.8 7.5 7z"/><circle cx="17" cy="9" r="3"/><path d="M17.5 13.5c3 .2 5 2.5 5 5.5h-4.3c-.2-2.2-1-4-2.4-5.2z"/>'),
  barras: svg('<rect x="3" y="12" width="5" height="9" rx="1.5"/><rect x="9.5" y="3" width="5" height="18" rx="1.5"/><rect x="16" y="8" width="5" height="13" rx="1.5"/>'),
  lupa: svg('<path d="M10.5 3a7.5 7.5 0 0 1 6 12l4.6 4.6-2 2-4.6-4.6a7.5 7.5 0 1 1-4-14zm0 2.8a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4z"/>'),
  mic: svg('<rect x="8.5" y="2" width="7" height="12" rx="3.5"/><path d="M5 11h2.2a4.8 4.8 0 0 0 9.6 0H19a7 7 0 0 1-5.9 6.9V21h3v1.5H8V21h3v-3.1A7 7 0 0 1 5 11z"/>'),
  scan: svg('<path d="M2 3h6v2.5H4.5V9H2zm14 0h6v6h-2.5V5.5H16zM2 15h2.5v3.5H8V21H2zm17.5 0H22v6h-6v-2.5h3.5zM6 8h2v8H6zm3.5 0h1.2v8H9.5zm2.7 0h2.5v8h-2.5zm4 0H18v8h-1.8z"/>'),
  recibo: svg('<path d="M5 2h14a1.5 1.5 0 0 1 1.5 1.5V22l-3-2-2.7 2L12 20l-2.8 2-2.7-2-3 2V3.5A1.5 1.5 0 0 1 5 2zm2.5 5v2.2h9V7zm0 4.5v2.2h6v-2.2z"/>'),
  zap: svg('<path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zM8.3 7c.5 0 .8 0 1 .6l.8 1.9c.1.4 0 .7-.8 1.6.9 1.7 2.2 2.9 4 3.7.9-1.1 1.1-1.3 1.5-1.1l2 1c.4.2.500.4.400.9-.3 1.5-1.7 2.2-2.9 2-3.8-.6-7.1-3.6-7.8-7.3C6.3 8.7 7.1 7 8.3 7z"/>'),
  mais: svg('<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>'),
  menos: svg('<rect x="4" y="10" width="16" height="4" rx="1"/>'),
  volta: svg('<path d="M11 4l2.6 2.6L10 10h11v4H10l3.6 3.4L11 20l-8-8z"/>'),
  certo: svg('<path d="M9.5 19.5l-7-7 3-3 4 4 9-9 3 3z"/>'),
  seta: svg('<path d="M8 3l10 9-10 9-2.8-2.8L12 12 5.2 5.8z"/>', 'seta'),
  sino: svg('<path d="M12 2a1.6 1.6 0 0 1 1.6 1.6v.5a6.5 6.5 0 0 1 4.9 6.4V15l2 3v1h-17v-1l2-3v-4.5a6.5 6.5 0 0 1 4.9-6.4v-.5A1.6 1.6 0 0 1 12 2zM9.5 20h5a2.5 2.5 0 0 1-5 0z"/>'),
  camera: svg('<path d="M8.5 4h7L17 6.5h3a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2h3zM12 9a4.2 4.2 0 1 0 0 8.4A4.2 4.2 0 0 0 12 9z"/>'),
  loja: svg('<path d="M4 3h16l2 6a3.3 3.3 0 0 1-2 3v9H4v-9a3.3 3.3 0 0 1-2-3zm2.6 10v5.4H12V13zm7.9 0v8H18v-8z"/>'),
  lista: svg('<path d="M3 4h4v4H3zm7 .8h11v2.6H10zM3 10h4v4H3zm7 .8h11v2.6H10zM3 16h4v4H3zm7 .8h11v2.6H10z"/>'),
  copiar: svg('<path d="M8 2h11a2 2 0 0 1 2 2v12h-2.6V4.6H8zM5 6.5h9.5a2 2 0 0 1 2 2V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2z"/>'),
  alerta: svg('<path d="M12 2l11 19H1zm-1.4 6.5l.4 6.5h2l.4-6.5zM12 16.3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>'),
  imagem: svg('<path d="M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 15h16l-5-7-4 5-2.5-3zM8 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/>'),
};

const semAnimar = matchMedia('(prefers-reduced-motion: reduce)');
const anima = (el, quadros, opcoes) => (!el || semAnimar.matches ? null : el.animate(quadros, { duration: 220, easing: 'cubic-bezier(.16,1,.3,1)', ...opcoes }));

let tempoAviso;
function avisar(t, acao, aoTocar) {
  clearTimeout(tempoAviso);
  const fim = () => { avisoEl.classList.remove('ve'); };
  avisoEl.innerHTML = `<span>${esc(t)}</span>${acao ? `<button type="button">${esc(acao)}</button>` : ''}`;
  if (acao) $('button', avisoEl).onclick = () => { fim(); aoTocar(); };
  avisoEl.classList.add('ve');
  tempoAviso = setTimeout(fim, acao ? 7000 : 4200);
}

// A tela e redesenhada inteira; isto devolve o foco ao mesmo controle (teclado e TalkBack).
const marcaDoFoco = () => { const e = document.activeElement; return e && (tela.contains(e) || barra.contains(e)) ? { ...e.dataset, idEl: e.id } : null; };
function focar(m) {
  if (!m || (!m.idEl && !m.a && !m.ir && !m.k)) return;
  const e = [...document.querySelectorAll('#tela button,#tela input,#tela select,#tela textarea,#barra button')]
    .find((x) => (m.idEl ? x.id === m.idEl : ['a', 'ir', 'k', 'd', 'id', 'c', 't'].every((k) => x.dataset[k] === m[k])));
  e?.focus({ preventScroll: true });
}
addEventListener('keydown', (e) => { if (e.key === 'Escape') Tu.aberto() ? Tu.pular() : fecharFolha?.(null); });
// campo: o erro fica escrito embaixo dele. O resto (lista, botoes) continua no aviso de baixo
function apontar(seletor, texto) {
  const e = tela.querySelector(seletor), campo = e?.matches('input:not([type=checkbox]),textarea,select');
  if (!campo) avisar(texto); else avisoEl.classList.remove('ve'); // um "Salvo." antigo desmentiria o erro
  if (!e) return;
  limparErrados(tela);
  e.closest('details:not([open])')?.setAttribute('open', '');
  if (campo) recado(e, texto, 'erro salvar');
  e.classList.add('errado');
  e.scrollIntoView({ block: 'center' });
}

// Folha que sobe de baixo. Devolve o valor escolhido, ou null se fechou.
let fecharFolha = null;
// a copia que desce nao recebe toque: nunca atrasa o proximo gesto
function descer() {
  if (semAnimar.matches) return;
  const g = folhaEl.cloneNode(true);
  g.removeAttribute('id');
  g.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  g.setAttribute('aria-hidden', 'true');
  g.inert = true;
  g.style.cssText = 'position:fixed;inset:0;z-index:19;display:flex;align-items:flex-end;justify-content:center;pointer-events:none';
  const p = g.firstElementChild;
  p.style.cssText = 'width:100%;max-width:430px;max-height:92dvh;overflow:hidden;background:#fff;border-radius:26px 26px 0 0;padding:4px 16px 16px';
  document.body.append(g);
  p.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(60%)', opacity: 0 }], { duration: 170, easing: 'ease-in' }).onfinish = () => g.remove();
}
function folha(conteudo, ligar) {
  const trocando = !!fecharFolha;
  Tu.fechar();
  fecharFolha?.(null, true);
  const antes = marcaDoFoco();
  return new Promise((ok) => {
    folhaEl.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="tituloFolha" tabindex="-1">${conteudo}</div>`;
    const dlg = folhaEl.firstElementChild;
    $('h2', folhaEl)?.setAttribute('id', 'tituloFolha');
    if (!$('[data-v=""]', dlg)) dlg.insertAdjacentHTML('beforeend', '<div class="pilha"><button type="button" class="bt txt" data-v="">Cancelar</button></div>');
    tela.inert = barra.inert = true;
    folhaEl.hidden = false;
    avisoEl.classList.remove('ve');
    const fim = (v, semDescer) => { if (fecharFolha !== fim) return; fecharFolha = null; if (!semDescer) descer(); folhaEl.hidden = true; folhaEl.innerHTML = ''; tela.inert = barra.inert = false; focar(antes); ok(v); };
    fecharFolha = fim;
    folhaEl.onclick = (e) => {
      if (e.target === folhaEl) return fim(null);
      const b = e.target.closest('[data-v]');
      if (b) fim(b.dataset.v || null);
    };
    dlg.focus({ preventScroll: true });
    if (!trocando) anima(dlg, [{ transform: 'translateY(45%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260 });
    ligar?.(dlg, fim);
  });
}
const perguntar = (titulo, texto, sim, nao = 'Voltar', classe = '') =>
  folha(h`<h2>${titulo}</h2><p>${texto}</p><div class="pilha"><button class="bt ${classe || 'pri'}" data-v="sim">${sim}</button><button class="bt" data-v="">${nao}</button></div>`)
    .then((v) => v === 'sim');

const produto = (id) => dados.produtos.get(id);
const cliente = (id) => dados.clientes.get(id);
const opDe = (id) => dados.operacoes.find((x) => x.id === id);
const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
const produtos = () => [...dados.produtos.values()].sort(porNome);
const kit = (id) => dados.kits.get(id);
const kits = () => [...dados.kits.values()].sort(porNome);
const dentro = (k) => k.itens.filter((i) => produto(i.produtoId));
const conteudoKit = (k) => dentro(k).map((i) => `${i.qtd}\u00a0${produto(i.produtoId).nome}`).join(', '); // numero nao se separa do nome
const nomeLinha = (l) => (l.itens && !/^kit\b/i.test(l.nome) ? 'Kit ' + l.nome : l.nome);
// livre = estoque menos o que esta guardado em pedidos; o mapa e refeito a cada desenho da tela
let guardados = new Map();
const guardado = (p) => Math.min(guardados.get(p.id) || 0, N.estoque(p));
const livre = (p) => P.disponivel(p, guardados);
const produtoLivre = (id) => { const p = produto(id); return p && { ...p, lotes: [{ validade: null, qtd: livre(p) }] }; };
const montaveis = (k) => N.disponivelKit(k, produtoLivre);
const clientes = () => [...dados.clientes.values()].sort(porNome);
const comCodigo = (c) => produtos().filter((p) => p.codigos?.includes(c));
const dataHora = (d) => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const hora = (d) => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const pecas = (n) => `${n} ${n === 1 ? 'peça' : 'peças'}`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const data = (d, o) => new Date(d).toLocaleDateString('pt-BR', o);
const outroAno = (d) => new Date(d).getFullYear() !== new Date().getFullYear();
const diaCurto = (d) => data(d, { day: '2-digit', month: '2-digit', year: outroAno(d) ? '2-digit' : undefined });
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const validadeNome = N.validadeCampo;
const ERRO_VALIDADE = 'Escreva a validade com mês e ano, como 01/28.';
const reais = (c) => N.dinheiro(c).replace(' ', '\u00a0');
function diaNome(d) {
  const ontem = new Date();
  ontem.setDate(ontem.getDate() - 1);
  if (new Date(d).toDateString() === new Date().toDateString()) return 'Hoje';
  if (new Date(d).toDateString() === ontem.toDateString()) return 'Ontem';
  return maiuscula(data(d, { weekday: 'long', day: 'numeric', month: 'long', year: outroAno(d) ? 'numeric' : undefined }));
}

const vai = (r) => { if (location.hash === '#/' + r) desenhar(); else location.hash = '#/' + r; };
const troca = (r) => { history.replaceState(null, '', '#/' + r); desenhar(); };
const rota = () => (location.hash.slice(2) || 'inicio').split('/')[0] || 'inicio';
window.voltarApp = () => {
  if (Tu.aberto()) { Tu.pular(); return true; }
  if (fecharFolha) { fecharFolha(null); return true; }
  if (rota() === 'inicio') return false;
  sair(voltar);
  return true;
};
const TELAS_BASE = ['inicio', 'pedidos', 'produtos', 'clientes', 'vendas'];
function voltar() {
  const r = rota();
  if (r === 'feito') troca(opDe(location.hash.split('/')[2])?.pedidoId ? 'pedidos' : 'inicio');
  else if (TELAS_BASE.includes(r)) troca('inicio');
  else if (history.state?.de === 'guardar') troca('pedidos'); // veio da sacola, que ja esta vazia
  else if (history.length > 1) history.back();
  else troca('inicio');
}

const botaoVolta = (t = 'Voltar') => h`<button type="button" class="volta" data-a="voltar">${I.volta}${t}</button>`;
const topo = (titulo, t) => h`<div class="topo">${botaoVolta(t)}</div><h1>${titulo}</h1>`;

// ---------- desenhos, fotos e cores ----------
const fotos = new Map();
async function carregarFotos() {
  fotos.clear();
  for (const p of dados.produtos.values()) if (p.temFoto) { const f = await foto(p.id); if (f) fotos.set(p.id, f); }
}
const CAMPO = { Perfumes: 'var(--ceu)', Cremes: 'var(--agua)', Maquiagem: 'var(--coral)', Semijoias: 'var(--gema)', Joias: 'var(--cobalto)', Kits: 'var(--pistache)' };
const CORES = ['var(--ceu)', 'var(--gema)', 'var(--agua)', 'var(--coral)', 'var(--pistache)'];
const soma = (t) => [...String(t)].reduce((s, c) => s + c.charCodeAt(0), 0);
const corTipo = (t) => CAMPO[t] || (t ? CORES[soma(t) % CORES.length] : 'var(--pistache)');
const comDesenho = (p) => ({ id: p.id || p.nome || 'x', nome: p.nome || '', desenho: N.tipoDesenho(p), tipo: p.categoria, fotoSrc: fotos.get(p.id) });
const desenho = (p) => (fotos.has(p.id) ? h`<img src="${fotos.get(p.id)}" alt="">` : cru(`<svg viewBox="0 0 120 120" aria-hidden="true">${desenhoDe(comDesenho(p))}</svg>`));
const desenhoKit = (ps) => cru(`<svg viewBox="0 0 120 120" aria-hidden="true">${dentroKit(ps.filter(Boolean).map(comDesenho))}</svg>`);
const prodsKit = (k) => dentro(k).map((i) => produto(i.produtoId));
const miniP = (p) => h`<span class="mini campo" style="--c:${corTipo(p.categoria)}">${desenho(p)}</span>`;
const miniK = (k) => h`<span class="mini campo" style="--c:var(--pistache)">${desenhoKit(prodsKit(k))}</span>`;
const miniDe = (id, nome) => miniP(produto(id) || { id, nome });
const inicial = (c) => h`<span class="mini inicial" style="--c:${CORES[soma(c.id || c.nome) % CORES.length]}" aria-hidden="true">${(c.nome || '?').trim().charAt(0).toUpperCase()}</span>`;

// linha de lista: vira botao so quando tem atributo de acao
function linha(atr, mini, titulo, sub, fim = I.seta, extra = '') {
  const meio = h`${mini}<span class="info"><b class="t">${titulo}</b><small>${sub}</small>${extra}</span>${fim}`;
  return atr ? h`<button type="button" class="rg" ${cru(atr)}>${meio}</button>` : h`<div class="rg">${meio}</div>`;
}
const marcas = (p) => {
  const qtd = N.estoque(p);
  const v = p.lotes.filter((l) => l.validade && l.qtd > 0 && N.diasAteVencer(l.validade) <= 60)[0];
  const m = [!qtd ? h`<span class="marca ruim">Acabou</span>` : !p.semRepor && p.minimo > 0 && qtd <= p.minimo ? h`<span class="marca ruim">Acabando</span>` : '',
    v ? h`<span class="marca">${N.diasAteVencer(v.validade) < 0 ? 'Venceu' : 'Vence'} ${validadeNome(v.validade)}</span>` : ''];
  return h`${m}`;
};
const linhaProduto = (p, atr = `data-ir="produto/${esc(p.id)}"`, extra) => linha(atr, miniP(p), p.nome,
  [p.preco != null && reais(p.preco), `${N.estoque(p)} no estoque`, guardado(p) && plural(guardado(p), 'reservado', 'reservados'), [p.marca, p.linha].filter(Boolean).join(' ')].filter(Boolean).join(' · '), I.seta, extra ?? marcas(p));
const linhaKit = (k, atr = `data-ir="kit/${esc(k.id)}"`) => {
  const preco = N.precoKit(k, produto);
  return linha(atr, miniK(k), k.nome, [preco != null && reais(preco), `dá para montar ${montaveis(k)}`].filter(Boolean).join(' · '));
};

function filtrar(lista, texto, campos) {
  const t = N.semAcento(texto).split(/\s+/).filter(Boolean);
  return t.length ? lista.filter((x) => { const c = N.semAcento(campos(x)); return t.every((p) => c.includes(p)); }) : lista;
}
const camposProduto = (p) => [p.nome, p.marca, p.linha, p.categoria, ...(p.codigos || []), ...(p.apelidos || [])].join(' ');
const camposKit = (k) => [k.nome, ...(k.apelidos || []), ...dentro(k).map((i) => produto(i.produtoId).nome)].join(' ');

// ---------- movimentacao em andamento (guardada, para nao perder se o app fechar) ----------
const VAZIO = () => ({ v: 2, tipo: 'saida', motivo: 'venda', clienteId: null, clienteNovo: null, itens: [] });
let rasc = VAZIO();
try {
  const g = JSON.parse(localStorage.rascunho || '{}');
  if (!g.v && g.motivo === 'uso') Object.assign(g, { motivo: '', tipo: 'saida' }); // ate a 1.5 “Uso proprio” ja vinha marcado
  rasc = { ...VAZIO(), ...g };
} catch { /* rascunho estragado: comeca vazio */ }
const guardarRasc = () => { if (!rasc.itens.length) delete rasc.guardar; localStorage.rascunho = JSON.stringify(rasc); };
// abriu o app com a sacola vazia: a cliente escolhida antes nao fica presa nela
if (!rasc.itens.length && (rasc.clienteId || rasc.clienteNovo)) { rasc.clienteId = rasc.clienteNovo = null; guardarRasc(); }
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
// codigos lidos na entrada que ainda nao tem produto: [{ codigo, qtd }]. Ficam aqui ate ela cadastrar ou remover.
let novos = [];
try { const l = JSON.parse(localStorage.novos || '[]'); if (Array.isArray(l)) novos = l.filter((n) => n && typeof n.codigo === 'string' && Number.isInteger(n.qtd) && n.qtd > 0); } catch { /* estragado: comeca vazio */ }
const guardarNovos = () => { localStorage.novos = JSON.stringify(novos); };
const semDono = () => novos.filter((n) => !comCodigo(n.codigo).length);
const tirarNovo = (codigo) => { novos = novos.filter((n) => n.codigo !== codigo); guardarNovos(); };
function mudarMotivo(m) {
  rasc.motivo = m;
  rasc.tipo = m ? N.MOTIVOS[m].tipo : 'saida'; // '' = tirar sem vender, motivo ainda nao escolhido
  for (const i of rasc.itens) {
    if (i.valorDito) continue;
    if (i.kitId) { if (kit(i.kitId)) i.valor = valorKit(kit(i.kitId)); } else if (produto(i.produtoId)) i.valor = valorPadrao(produto(i.produtoId));
  }
  if (!['venda', 'devolucao_cliente'].includes(m)) rasc.clienteId = rasc.clienteNovo = null;
  separarNaCompra();
  guardarRasc();
}
const vendaEmAndamento = () => rasc.motivo === 'venda' && !rasc.perguntarTipo;
// ha algo pela metade: true = apagar e comecar outra. "Continuar" leva ao que esta aberto; fechar nao mexe em nada
async function apagarAberto() {
  const nome = vendaEmAndamento() ? 'venda' : rasc.tipo === 'entrada' ? 'entrada' : 'saída';
  const v = await folha(h`<h2>Há uma ${nome} não terminada</h2><p>Você pode continuar de onde parou.</p><div class="pilha"><button class="bt pri" data-v="continuar">Continuar</button><button class="bt txt" data-v="apagar">Apagar e começar outra</button></div>`);
  if (v === 'continuar') vai('movimento');
  return v === 'apagar';
}
// cliente escolhida numa lista vazia que nao era venda nao passa para a venda nova
const esquecerCliente = () => { rasc.clienteId = rasc.clienteNovo = null; };
const contar = () => rasc.itens.reduce((s, i) => s + i.qtd, 0);
const totalRasc = () => rasc.itens.reduce((s, i) => s + (i.valor || 0) * i.qtd, 0);
const qtdDe = (campo, id) => rasc.itens.filter((i) => i[campo] === id).reduce((s, i) => s + i.qtd, 0);
// a sacola e do Vender: se ha entrada ou saida pela metade, pergunta antes de trocar
async function garantirVenda() {
  if (rasc.itens.length && !vendaEmAndamento()) {
    if (!(await apagarAberto())) return false;
    rasc = VAZIO();
  }
  if (!rasc.itens.length) { if (!vendaEmAndamento()) esquecerCliente(); rasc.perguntarTipo = false; mudarMotivo('venda'); }
  return true;
}
function tirarUm(campo, id) {
  for (let k = rasc.itens.length - 1; k >= 0; k--) {
    const i = rasc.itens[k];
    if (i[campo] !== id) continue;
    if (i.qtd > 1) i.qtd--;
    else tirarItem(k);
    break;
  }
  guardarRasc();
}
function tirarItem(k) {
  const [i] = rasc.itens.splice(k, 1);
  guardarRasc();
  const nome = i.kitId ? kit(i.kitId)?.nome : produto(i.produtoId)?.nome || i.frase || 'Item';
  avisar(`${nome} saiu.`, 'Desfazer', () => { rasc.itens.splice(Math.min(k, rasc.itens.length), 0, i); guardarRasc(); desenhar(true); });
}

// ---------- efeitos de toque ----------
// o desenho do produto voa ate a sacola (ou ate o total), ela da um pulinho e o valor reage
function voar(origem) {
  if (!origem || semAnimar.matches) return () => {};
  const r = origem.getBoundingClientRect(), copia = origem.cloneNode(true);
  return () => {
    const alvo = $('.sacola-bar .ver svg') || $('#base .total strong') || $('#base .pri');
    if (!alvo) return;
    const a = alvo.getBoundingClientRect();
    copia.setAttribute('aria-hidden', 'true');
    copia.classList.add('voando');
    copia.style.cssText = `position:fixed;inset:auto;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;transform:none`;
    document.body.append(copia);
    const dx = a.left + a.width / 2 - r.left - r.width / 2, dy = a.top + a.height / 2 - r.top - r.height / 2;
    copia.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx * 0.45}px,${dy * 0.35 - 40}px) scale(.62)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px,${dy}px) scale(.18)`, opacity: 0.25 },
    ], { duration: 300, easing: 'cubic-bezier(.4,.1,.6,1)' }).onfinish = () => copia.remove();
    anima($('.sacola-bar') || alvo, [{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.02)', offset: 0.45 }, { transform: 'none' }], { duration: 240, delay: 230 });
    anima($('.sacola-bar strong') || $('#base .total strong'), [{ transform: 'none' }, { transform: 'scale(1.14)', offset: 0.4 }, { transform: 'none' }], { duration: 260, delay: 250 });
  };
}

// ---------- escanear ----------
const CAMERA_BLOQUEADA = 'A câmera está bloqueada. Libere em Configurações › Aplicativos › Meu Estoque › Permissões.';
const digitarCodigo = (recado, sair = 'Cancelar') => folha(h`<h2>Digite o código</h2>${recado ? h`<p class="nota" role="status">${recado}</p>` : ''}<form autocomplete="off"><input class="caixa" name="c" inputmode="numeric" aria-label="Código de barras"><div class="pilha"><button class="bt pri">Continuar</button><button type="button" class="bt txt" data-v="">${sair}</button></div></form>`,
  (el, fim) => { $('form', el).onsubmit = (e) => { e.preventDefault(); fim(e.target.c.value.trim() || null); }; $('input', el).focus(); });
async function lerCodigo(recado, sair) {
  let c;
  try { c = await nativo.escanear(); } catch (e) {
    avisar(e.message === 'permissao' ? CAMERA_BLOQUEADA : 'Não consegui abrir a câmera.');
    c = undefined;
  }
  if (c === undefined) c = await digitarCodigo(recado, sair);
  return c ? N.normalizarCodigo(c) : null;
}
// codigo -> produto. Etiqueta de joia pode repetir o codigo em pecas diferentes: nesse caso pergunta.
async function produtoDoCodigo(c) {
  const achados = comCodigo(c);
  if (achados.length === 1) return achados[0];
  if (achados.length > 1) {
    const id = await folha(h`<h2>Qual destes?</h2><p>Esse código está em mais de um produto.</p>${achados.map((p) => linhaProduto(p, `data-v="${esc(p.id)}"`))}`);
    return id ? produto(id) : null;
  }
  const v = await folha(h`<h2>Produto ainda não cadastrado</h2><p>Código ${c}</p><div class="pilha"><button class="bt pri" data-v="novo">Cadastrar este produto</button><button class="bt" data-v="ligar">É um produto que já tenho</button><button class="bt" data-v="digitar">Digitar o código</button></div>`);
  if (v === 'novo') { vai('novo/' + encodeURIComponent(c)); return null; }
  if (v === 'digitar') { const outro = await digitarCodigo(); return outro ? produtoDoCodigo(N.normalizarCodigo(outro)) : null; }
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
// um produto atras do outro, sem sair; termina quando ela cancela ou toca na tela
async function escanearSeguido(porProduto) {
  let recado = '';
  for (;;) {
    const c = await lerCodigo(recado, recado ? 'Pronto, terminei' : 'Cancelar');
    if (!c) return;
    const p = await porProduto(c);
    if (p === false) return;
    recado = p ? `${p.recado || `${p.nome} adicionado.`} Próximo código ou toque em Pronto.` : recado;
    if (window.Capacitor?.Plugins?.Leitor) {
      let parou = false;
      const parar = () => { parou = true; };
      const r = location.hash;
      addEventListener('pointerdown', parar, { once: true });
      await new Promise((ok) => setTimeout(ok, 1100));
      removeEventListener('pointerdown', parar);
      if (parou || location.hash !== r || fecharFolha) return;
    }
  }
}

function escolherProduto(titulo, comKits) {
  return folha(h`<h2>${titulo}</h2><input class="caixa" type="search" placeholder="Nome, marca ou código" aria-label="Buscar produto"><div class="lista"></div>`, (el) => {
    const pinta = () => {
      const busca = $('input', el).value;
      const l = [...(comKits ? filtrar(kits(), busca, camposKit) : []), ...filtrar(produtos(), busca, camposProduto)].slice(0, 60);
      $('.lista', el).innerHTML = l.length ? l.map((x) => (kit(x.id) ? linhaKit(x, `data-v="${esc(x.id)}"`) : linhaProduto(x, `data-v="${esc(x.id)}"`))).join('') : '<p class="vazio">Nenhum produto com esse nome.</p>';
    };
    $('input', el).oninput = pinta;
    pinta();
  }).then((id) => (id ? produto(id) || kit(id) : null));
}
// pelo nome (ou o que `campos` juntar) e tambem pelo numero do telefone, com ou sem formatacao
function clientesAchados(busca, campos) {
  const porTexto = new Set(filtrar(clientes(), busca, campos));
  return clientes().filter((c) => porTexto.has(c) || achaTelefone(busca, c.telefone));
}
// devolve { id } ou { nome } (cliente nova), ou null se ela fechou. Nao mexe na sacola
async function pedirCliente(titulo) {
  const v = await folha(h`<h2>${titulo}</h2><input class="caixa" type="search" placeholder="Nome do cliente" aria-label="Buscar cliente"><div class="lista"></div>`, (el) => {
    const pinta = () => {
      const t = $('input', el).value.trim();
      const l = clientesAchados(t, (c) => c.nome).slice(0, 60);
      const existe = l.some((c) => N.semAcento(c.nome) === N.semAcento(t));
      $('.lista', el).innerHTML = l.map((c) => linha(`data-v="id:${esc(c.id)}"`, inicial(c), c.nome, P.formatarTelefone(c.telefone))).join('')
        + (t && !existe ? linha(`data-v="novo:${esc(t)}"`, h`<span class="mini inicial" style="--c:var(--cinza)">+</span>`, `Cadastrar “${t}”`, 'Cliente nova') : '')
        || '<p class="vazio">Escreva o nome para cadastrar o primeiro cliente.</p>';
    };
    $('input', el).oninput = pinta;
    pinta();
  });
  return v ? (v.startsWith('id:') ? { id: v.slice(3) } : { nome: v.slice(5) }) : null;
}
async function escolherCliente() {
  const v = await pedirCliente('Quem é o cliente?');
  if (!v) return false;
  rasc.clienteId = v.id || null;
  rasc.clienteNovo = v.id ? null : { nome: v.nome, opcoes: [] };
  guardarRasc();
  return true;
}

// ---------- pedacos de tela ----------
const T = {};
const passo = (menos, mais, meio, nome) => h`<div class="passo"><button type="button" ${cru(menos)} aria-label="Tirar um ${nome}">${I.menos}</button>${meio}<button type="button" class="mais" ${cru(mais)} aria-label="Pôr mais um ${nome}">${I.mais}</button></div>`;
const chip = (on, atr, nome, cor) => h`<button type="button" class="tipo ${on ? 'on' : ''}" aria-pressed="${String(on)}" ${cru(atr)} ${cru(cor ? `style="--c:${cor}"` : '')}>${cor ? h`<i></i>` : ''}${nome}</button>`;
const chipOk = (on, atr, nome) => h`<button type="button" class="tipo ${on ? 'on' : ''}" aria-pressed="${String(on)}" ${cru(atr)}>${on ? I.certo : ''}${nome}</button>`;
const categorias = () => [...new Set(produtos().map((p) => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
function tipos(filtro, acao) {
  const cats = categorias();
  if (filtro.c && !cats.includes(filtro.c)) filtro.c = '';
  if (!dados.kits.size) filtro.kits = false;
  return cats.length || dados.kits.size ? h`<div class="tipos">${chip(!filtro.c && !filtro.kits, `data-a="${acao}" data-c=""`, 'Tudo')}${dados.kits.size ? chip(filtro.kits, `data-a="${acao}" data-c="kits" data-t="k"`, 'Kits', 'var(--pistache)') : ''}${cats.map((c) => chip(c === filtro.c, `data-a="${acao}" data-c="${esc(c)}"`, c, corTipo(c)))}</div>` : '';
}
const porTipo = (filtro, d) => { filtro.kits = d.t === 'k'; filtro.c = d.t === 'k' ? '' : d.c; desenhar(true); };
const temFala = (n, g) => h`<span class="tem ${n <= 1 ? 'pouco' : ''}">${g ? `${n ? plural(n, 'livre', 'livres') + ', ' : ''}${plural(g, 'reservado', 'reservados')}` : n === 0 ? 'Sem estoque' : n === 1 ? 'Só tem 1' : `${n} no estoque`}</span>`;

// ---------- Vender ----------
const filtroV = { t: '', c: '', kits: false };
function tileP(p) {
  const q = vendaEmAndamento() ? qtdDe('produtoId', p.id) : 0, tem = livre(p), g = guardado(p), id = esc(p.id);
  return h`<div class="celula"><button type="button" class="item ${q ? 'dentro' : ''}" data-a="por" data-id="${p.id}" aria-label="Pôr ${p.nome} na sacola"><span class="campo" style="--c:${corTipo(p.categoria)}">${desenho(p)}${tem ? '' : h`<span class="acabou">${g ? 'Reservado' : 'Acabou'}</span>`}</span><span class="nome">${p.nome}</span><span class="preco">${p.preco == null ? 'Sem preço' : reais(p.preco)}</span>${temFala(tem, g)}</button>${q ? h`<div class="sobre">${passo(`data-a="tirar1" data-id="${id}"`, `data-a="por" data-id="${id}"`, h`<b>${q}</b>`, p.nome)}</div>` : ''}</div>`;
}
function tileK(k) {
  const q = vendaEmAndamento() ? qtdDe('kitId', k.id) : 0, preco = N.precoKit(k, produto), id = esc(k.id);
  const b = h`<button type="button" class="item largo" data-a="por" data-id="${k.id}" aria-label="Pôr ${k.nome} na sacola"><span class="campo">${desenhoKit(prodsKit(k))}</span><span class="txtk"><span class="nome">${k.nome}</span><span class="contem">${conteudoKit(k)}</span><span class="preco">${preco == null ? 'Sem preço' : reais(preco)}</span><span class="tem">Dá para montar ${montaveis(k)}</span></span></button>`;
  return q ? h`<div class="largo-na-sacola">${b}${passo(`data-a="tirar1" data-id="${id}"`, `data-a="por" data-id="${id}"`, h`<b>${q} na sacola</b>`, k.nome)}</div>` : b;
}
// os mais vendidos aparecem primeiro
function ordemDeVenda() {
  const v = new Map(N.painel(produtos(), clientes(), dados.operacoes, { tipo: 'tudo' }).produtos.map((x) => [x.id, x.qtd]));
  return produtos().sort((a, b) => (v.get(b.id) || 0) - (v.get(a.id) || 0));
}
function grade() {
  const ps = filtroV.kits ? [] : filtrar(ordemDeVenda().filter((p) => !filtroV.c || p.categoria === filtroV.c), filtroV.t, camposProduto);
  const ks = filtroV.c ? [] : filtrar(kits(), filtroV.t, camposKit);
  if (!ps.length && !ks.length) {
    return dados.produtos.size ? h`<p class="vazio">Nenhum produto encontrado.</p>`
      : h`<p class="vazio">Nenhum produto ainda. Cadastre o primeiro para começar a vender.</p><button class="bt pri cheio" data-ir="novo">Cadastrar produto</button><button class="bt cheio depois" data-ir="mais">Já usava o app? Recuperar meus dados</button>`;
  }
  const antes = filtroV.kits ? ks : ks.slice(0, 1), resto = filtroV.kits ? [] : ks.slice(1);
  return h`<div class="grade">${antes.map(tileK)}${ps.slice(0, 8).map(tileP)}${resto.map(tileK)}${ps.slice(8).map(tileP)}${filtroV.kits ? h`<button class="bt novo-kit" data-a="novoKitVenda">${I.mais}Montar novo kit</button>` : ''}</div>`;
}
const paraQuem = () => cliente(rasc.clienteId)?.nome || rasc.clienteNovo?.nome || '';
const sacolaBar = () => h`<button type="button" class="sacola-bar" data-ir="movimento"><span class="q">${paraQuem() ? h`<small>Venda para ${paraQuem()}</small>` : ''}<small>${plural(contar(), 'item', 'itens')} na sacola</small><strong>${reais(totalRasc())}</strong></span><span class="ver">${I.sacola}Ver sacola</span></button>`;
const avisoPrazo = (n) => (n ? h`<button class="aviso" data-a="verReservados">${I.sino}<span>${plural(n, 'reserva passou', 'reservas passaram')} do prazo</span><b>Ver</b></button>` : '');
const recadoFalta = () => h`<button class="aviso" data-a="verReservados">${I.sino}<span>Falta peça para um pedido reservado</span><b>Ver</b></button>`;
T.inicio = () => {
  const a = N.avisos(produtos()), atencao = new Set([...a.baixos.map((p) => p.id), ...a.vencendo.map((v) => v.produto.id)]).size;
  const lembrar = Cq.lembrete();
  const pendente = rasc.itens.length && !vendaEmAndamento();
  const recado = (ir, t, acao) => h`<button class="aviso" data-ir="${ir}">${I.sino}<span>${t}</span><b>${acao}</b></button>`;
  // no maximo duas faixas; backup parado, inexistente ou de 14 dias tem lugar garantido
  const backup = dados.produtos.size && lembrar && recado(lembrar.ir, lembrar.texto, 'Abrir');
  const todas = [
    pendente && h`<div class="faixa"><span>${rasc.tipo === 'entrada' ? 'Entrada' : 'Saída'} não terminada</span><button class="bt" data-ir="movimento">Continuar</button><button class="bt txt" data-a="descartar">Descartar</button></div>`,
    lembrar?.serio && backup,
    Pd.comProblema() ? recadoFalta() : avisoPrazo(Pd.vencidas()),
    Ct.faixaVender(),
    atencao ? recado('avisos', atencao === 1 ? '1 produto pede atenção' : `${atencao} produtos pedem atenção`, 'Ver') : !lembrar?.serio && backup,
  ].filter(Boolean), faixas = todas.slice(0, 2);
  return h`<div class="pg">
    <h1>Vender</h1>
    <div class="busca-linha"><label class="busca">${I.lupa}<input id="busca" type="search" placeholder="Buscar" aria-label="Buscar produto ou kit" value="${filtroV.t}"></label><button class="ferr" data-ir="ditar">${I.mic}Falar</button><button class="ferr clara" data-a="escanearVenda">${I.scan}Escanear</button></div>
    ${faixas}
    ${todas.length > 2 ? h`<button class="bt txt cheio" data-ir="avisos">Ver todos os avisos</button>` : ''}
    ${tipos(filtroV, 'tipoV')}
    <div id="res">${grade()}</div></div>`;
};
T.inicio.base = () => {
  if (!vendaEmAndamento()) return '';
  if (rasc.itens.length) return sacolaBar();
  return paraQuem() ? h`<div class="faixa para-quem"><span>Venda para <b>${paraQuem()}</b></span><button type="button" class="bt" data-a="semCliente">Tirar</button></div>` : '';
};
T.inicio.depois = () => { $('#busca').oninput = (e) => { filtroV.t = e.target.value; $('#res').innerHTML = grade(); }; };

// ---------- Resultado ----------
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
const menos = (c) => (c < 0 ? '+ ' : '− ') + reais(Math.abs(c));
const seg = (acao, opcoes, atual) => h`<div class="seg">${opcoes.map(([k, n]) => chip(k === atual, `data-a="${acao}" data-c="${k}"`, n))}</div>`;
const verTodos = (qual, total) => (total > 5 ? h`<button class="bt txt cheio" data-a="todos" data-c="${qual}">${visao[qual] ? 'Ver só os 5 primeiros' : `Ver todos (${total})`}</button>` : '');

function andar() {
  const { ref, hoje, primeiro } = refVisao(), ano = visao.tipo === 'ano';
  const antes = ano ? ref.getFullYear() > primeiro.getFullYear() : ref > primeiro;
  const depois = ano ? ref.getFullYear() < hoje.getFullYear() : ref < hoje;
  const seta = (d, pode, cls, nome) => h`<button class="${cls}" data-a="passoMes" data-d="${d}" aria-label="${nome}" ${cru(pode ? '' : 'disabled')}>${I.volta}</button>`;
  return h`<div class="anda">${seta(-1, antes, '', ano ? 'Ano anterior' : 'Mês anterior')}<b aria-live="polite">${ano ? ref.getFullYear() : maiuscula(data(ref, { month: 'long', year: 'numeric' }))}</b>${seta(1, depois, 'frente', ano ? 'Próximo ano' : 'Próximo mês')}</div>`;
}
function fraseComparacao(p) {
  const c = p.comparacao;
  if (!c) return '';
  const alvo = c.incompleto ? 'até ' + data(c.ate, { day: 'numeric', month: 'long', year: p.tipo === 'ano' ? 'numeric' : undefined })
    : 'em ' + (p.tipo === 'ano' ? c.ini.getFullYear() : data(c.ini, { month: 'long', year: c.ini.getFullYear() !== p.ini.getFullYear() ? 'numeric' : undefined }));
  return c.lucro ? `${reais(Math.abs(c.lucro))} de lucro a ${c.lucro > 0 ? 'mais' : 'menos'} que ${alvo}.` : `O mesmo lucro que ${alvo}.`;
}
function avisosConta(p) {
  const aviso = (lista, campo, texto) => (lista.length ? h`<button class="aviso" data-a="faltam" data-c="${campo}">${I.sino}<span>${texto(lista.length)}</span><b>Ver quais são</b></button>` : '');
  return h`${aviso(p.semCusto.produtos, 'semCusto', (n) => `Faltou o custo de ${plural(n, 'produto', 'produtos')}, então o lucro real é menor.`)}${aviso(p.semPreco.produtos, 'semPreco', (n) => `${plural(n, 'produto foi vendido', 'produtos foram vendidos')} sem preço, então o valor vendido está incompleto.`)}`;
}
function blocoConta(p) {
  const botoes = h`<div class="bts" style="margin-top:10px"><button class="bt" data-ir="historico">Histórico</button><button class="bt" data-ir="mais">Backup</button></div>`;
  const usou = p.usoProprio ? h`<p>Você usou ${reais(p.usoProprio)} em produtos. Isso não entra na conta.</p>` : '';
  if (!p.vendas && !p.receita && !p.custo && !p.perdas) {
    const { ref } = refVisao();
    const quando = p.tipo === 'mes' ? 'em ' + data(ref, { month: 'long', year: 'numeric' }) : p.tipo === 'ano' ? 'em ' + ref.getFullYear() : 'até agora';
    return h`<p class="nota">Nenhuma venda ${quando}.</p>${Ct.noResultado()}${botoes}${usou}`;
  }
  const nome = p.lucro < 0 ? 'Prejuízo' : 'Lucro';
  return h`<div class="lucro"><p>${nome}</p><strong>${reais(Math.abs(p.lucro))}</strong>${p.vendas ? h`<p>${plural(p.vendas, 'venda', 'vendas')}, em média ${reais(p.media)} cada.</p>` : ''}<p>${fraseComparacao(p)}</p></div>
  ${Ct.noResultado()}${botoes}
  <h2>A conta</h2><div class="conta">
    <div><span>Você vendeu</span><b>${reais(p.receita)}</b></div>
    <div><span>Custo do que vendeu</span><b>${menos(p.custo)}</b></div>
    ${p.perdas ? h`<div><span>Perdas e quebras</span><b>${menos(p.perdas)}</b></div>` : ''}
    <div class="fim"><span>${nome}</span><b class="${p.lucro < 0 ? 'zero' : ''}">${reais(Math.abs(p.lucro))}</b></div>
  </div>
  <div class="depois">${usou}${p.semCliente > 0 ? h`<p>${reais(p.semCliente)} em vendas sem cliente anotado.</p>` : ''}</div>${avisosConta(p)}`;
}
function grafico() {
  if (visao.tipo === 'tudo') return '';
  const { ref, hoje, primeiro } = refVisao(), ano = visao.tipo === 'ano';
  const limite = new Date(hoje.getFullYear(), hoje.getMonth() - 5, 1);
  const fim = ref < limite ? ref : hoje;
  const meses = ano ? Array.from({ length: 12 }, (_, i) => new Date(ref.getFullYear(), i, 1))
    : Array.from({ length: 6 }, (_, i) => new Date(fim.getFullYear(), fim.getMonth() - 5 + i, 1));
  const serie = N.serieMensal(produtos(), dados.operacoes, meses), maior = Math.max(1, ...serie.map((x) => x.receita));
  return h`<h2>Vendido mês a mês</h2><div class="colunas ${ano ? 'ano' : ''}" style="--n:${ano ? 12 : 6}">${serie.map(({ mes, receita }) => {
    const sim = !ano && +mes === +ref;
    const nome = maiuscula(data(mes, { month: 'long', year: mes.getFullYear() !== (ano ? ref : hoje).getFullYear() ? 'numeric' : undefined }));
    return h`<button class="${sim ? 'on' : ''}" aria-pressed="${String(sim)}" data-a="barraMes" data-c="${mes.getFullYear()}-${mes.getMonth()}" aria-label="${nome}: ${reais(receita)}" ${cru(mes > hoje || mes < primeiro ? 'disabled' : '')}>${ano ? '' : h`<b>${receita > 0 ? curto(receita) : '0'}</b>`}<i style="--h:${receita > 0 ? Math.max(4, Math.round((receita / maior) * 120)) : 0}px"></i><b>${ano ? MESES[mes.getMonth()].charAt(0).toUpperCase() : MESES[mes.getMonth()]}</b></button>`;
  })}</div>`;
}
function maisVendidos(p) {
  if (!p.produtos.length) return '';
  const porLucro = visao.ordem === 'lucro';
  const l = [...p.produtos].sort((a, b) => (porLucro ? (a.lucro == null) - (b.lucro == null) || b.lucro - a.lucro : b.qtd - a.qtd || b.receita - a.receita));
  return h`<h2>Mais vendidos</h2>${seg('ordem', [['qtd', 'Quantidade'], ['lucro', 'Lucro']], visao.ordem)}
  ${(visao.todosP ? l : l.slice(0, 5)).map((x) => {
    const lucro = x.lucro == null ? 'sem custo' : `${x.lucro < 0 ? 'prejuízo' : 'lucro'} ${reais(Math.abs(x.lucro))}`;
    return linha(produto(x.id) && `data-ir="produto/${esc(x.id)}"`, miniDe(x.id, x.nome), x.nome, `${plural(x.qtd, 'vendido', 'vendidos')} · ${lucro}`, produto(x.id) ? I.seta : '');
  })}${verTodos('todosP', l.length)}`;
}
function kitsVendidos(p) {
  if (!p.kits?.length) return '';
  const l = [...p.kits].sort((a, b) => b.qtd - a.qtd || b.receita - a.receita);
  return h`<h2>Kits mais vendidos</h2>${l.slice(0, 5).map((x) => linha(kit(x.id) && `data-ir="kit/${esc(x.id)}"`, kit(x.id) ? miniK(kit(x.id)) : miniP({ id: x.id, nome: x.nome }), x.nome,
    `${plural(x.qtd, 'vendido', 'vendidos')} · ${x.lucro == null ? 'sem custo' : `${x.lucro < 0 ? 'prejuízo' : 'lucro'} ${reais(Math.abs(x.lucro))}`}`, kit(x.id) ? I.seta : ''))}`;
}
function quemComprou(p) {
  if (!p.clientes.length) return '';
  return h`<h2>Quem mais comprou</h2>${(visao.todosC ? p.clientes : p.clientes.slice(0, 5)).map((c) => linha(cliente(c.id) && `data-ir="cliente/${esc(c.id)}"`, inicial(c), c.nome || '?', `${plural(c.compras, 'compra', 'compras')}, última ${diaCurto(c.ultima)}`, h`<span class="fim">${reais(c.total)}</span>`))}${verTodos('todosC', p.clientes.length)}`;
}
function parados(p) {
  if (!p.parados.length) return '';
  return h`<h2>Parados há mais de 2 meses</h2>${p.parados.slice(0, 5).map((x) => linha(`data-ir="produto/${esc(x.produto.id)}"`, miniP(x.produto), x.produto.nome,
    `há ${x.dias} dias, ${pecas(x.qtd)}, ${x.valor == null ? 'sem custo' : reais(x.valor) + ' parados'}`))}`;
}
function estoqueAgora() {
  const ps = produtos();
  if (!ps.length) return '';
  const r = N.resumo(ps, dados.operacoes);
  return h`<h2 id="agora">No estoque agora</h2>${valorEstoque(r, h`<div><span>Peças</span><b>${r.pecas}</b></div>`)}`;
}
// compra, venda e lucro de tudo que esta no estoque
function valorEstoque(r, antes = '') {
  const falta = new Set([...r.semCusto, ...r.semPreco]).size;
  return h`<div class="conta">${antes}
    <div><span>Custou</span><b>${reais(r.custo)}</b></div>
    <div><span>Se vender tudo, entra</span><b>${reais(r.venda)}</b></div>
    <div class="fim"><span>${r.lucro < 0 ? 'Prejuízo' : 'Lucro'}</span><b>${reais(Math.abs(r.lucro))}</b></div>
  </div>${falta ? h`<button class="aviso" data-a="faltaValor">${I.sino}<span>${plural(falta, 'produto sem preço de custo ou de venda não entra', 'produtos sem preço de custo ou de venda não entram')} no lucro.</span><b>Ver</b></button>` : ''}`;
}
T.vendas = () => {
  const p = painelVisao();
  if (!dados.operacoes.some((o) => o.motivo === 'venda' && !o.desfeita)) {
    return h`<div class="pg"><h1>Resultado</h1><p class="depois">Depois da primeira venda, aqui aparecem o que você vendeu, o lucro, os produtos que mais saem e quem mais compra.</p>
    <button class="bt pri cheio depois" data-ir="inicio">Registrar uma venda</button><div class="bts" style="margin-top:10px"><button class="bt" data-ir="historico">Histórico</button><button class="bt" data-ir="mais">Backup</button></div>${parados(p)}${estoqueAgora()}</div>`;
  }
  return h`<div class="pg"><h1>Resultado</h1><div style="margin-top:10px">${seg('per', [['mes', 'Mês'], ['ano', 'Ano'], ['tudo', 'Tudo']], visao.tipo)}</div>
  ${visao.tipo === 'tudo' ? '' : andar()}
  ${blocoConta(p)}${grafico()}${maisVendidos(p)}${kitsVendidos(p)}${quemComprou(p)}${parados(p)}${estoqueAgora()}</div>`;
};

// ---------- Produtos ----------
const filtroP = { t: '', c: '', kits: false, m: '' }; // kits fica fora de c para nao colidir com um tipo chamado "Kits"
function listaProdutos() {
  const l = filtroP.kits ? [] : filtrar(produtos().filter((p) => (!filtroP.c || p.categoria === filtroP.c) && (!filtroP.m || mesmaMarca(p.marca, filtroP.m))), filtroP.t, camposProduto);
  const k = filtroP.c || filtroP.m ? [] : filtrar(kits(), filtroP.t, camposKit);
  if (!l.length && !k.length) return h`<p class="vazio">${dados.produtos.size ? 'Nenhum produto encontrado.' : 'Nenhum produto ainda. Toque em “Produto” para cadastrar o primeiro.'}</p>`;
  return h`${filtroP.kits ? '' : l.map((p) => linhaProduto(p))}${k.length ? h`${filtroP.kits ? '' : h`<h2>Kits</h2>`}${k.map((x) => linhaKit(x))}` : ''}`;
}
const listaE = (l) => l.map((n) => `“${n}”`).join(', ').replace(/, ([^,]*)$/, ' e $1');
const repetidos = () => Tp.tiposRepetidos(produtos(), dados.config.tiposSeparados || []);
T.produtos = () => {
  const ps = produtos(), rep = repetidos(), r = N.resumo(ps, []);
  return h`<div class="pg"><h1>Produtos</h1><p style="margin:2px 0 0"><small>${plural(ps.length, 'produto', 'produtos')}, ${pecas(r.pecas)} no estoque</small></p>
  <div style="margin-bottom:14px">${r.pecas ? valorEstoque(r) : ''}</div>
  <div class="busca-linha"><label class="busca">${I.lupa}<input id="busca" type="search" placeholder="Buscar" aria-label="Buscar produto" value="${filtroP.t}"></label><button class="ferr clara" data-a="buscarCodigo" aria-label="Buscar pelo código de barras">${I.scan}Escanear</button></div>
  ${semDono().length ? h`<button class="aviso" data-a="novaEntrada">${I.scan}<span>${plural(semDono().length, 'produto escaneado', 'produtos escaneados')} para cadastrar</span><b>Ver</b></button>` : ''}
  ${rep.length ? h`<button class="aviso" data-a="juntarTipos">${I.sino}<span>${listaE(rep[0].nomes)} são o mesmo tipo?</span><b>Ver</b></button>` : ''}
  ${filtroP.m ? h`<div class="chips"><button type="button" class="tipo" data-a="todasMarcasP" aria-label="Só ${filtroP.m}. Toque para ver todas as marcas">Só ${filtroP.m} <b aria-hidden="true">×</b></button></div>` : ''}${tipos(filtroP, 'tipoP')}
  <div class="bts"><button class="bt" data-ir="compras">${I.lista}Lista de compras</button><button class="bt" data-a="tirarSemVender">Tirar do estoque sem vender</button><button class="bt" data-ir="tipos">Tipos de produto</button><button class="bt" data-ir="marcas">Marcas e linhas</button></div>
  <div id="res" style="margin-top:6px">${listaProdutos()}</div></div>`;
};
T.produtos.base = () => h`<div class="bts"><button class="bt curto" data-ir="novo">${I.mais}Produto</button><button class="bt curto" data-ir="kitEditar/novo">${I.mais}Kit</button><button class="bt pri" data-a="novaEntrada">Dar entrada</button></div>`;
T.produtos.depois = () => { $('#busca').oninput = (e) => { filtroP.t = e.target.value; $('#res').innerHTML = listaProdutos(); }; };

const deQuem = (id) => P.reservasDoProduto(id, pedidos());
const numero = (nome, valor, cor = '') => h`<div><span>${nome}</span><strong class="${cor}">${valor}</strong></div>`;
// quanto sai por mes; com poucas vendas nao diz nada
function fraseRitmo(p) {
  const r = ritmoDe(p, dados.operacoes, new Date(), { pedidos: pedidos(), kitPorId: kit, produtoPorId: produto });
  if (r.base !== 'vendas' || !r.porMes) return '';
  const oQue = guardado(p) ? 'O que está livre' : 'O estoque';
  const dura = !r.duraDias || !livre(p) ? '' : r.duraDias > 90 ? ` ${oQue} dura mais de 3 meses.` : ` ${oQue} dura uns ${plural(r.duraDias, 'dia', 'dias')}.`;
  return h`<p class="nota">Vende cerca de ${r.porMes} por mês.${dura}</p>`;
}
const outrasOpcoes = (p) => {
  const l = Md.irmas(produtos(), p);
  return l.length ? h`<p class="rot opcoes">Outras opções</p><div class="chips">${l.map((x) => h`<button type="button" class="tipo" data-ir="produto/${x.id}">${x.opcao}${N.estoque(x) ? '' : h` <small>acabou</small>`}</button>`)}</div>` : '';
};
// ha no estoque peca com custo diferente do da ultima compra (ou entre si)
const custosDiferem = (p) => !!N.estoque(p) && new Set([...N.lotesEmOrdem(p).map((l) => N.custoLote(l, p)), p.custo ?? null]).size > 1;
const marcaValidade = (v) => { const d = v ? N.diasAteVencer(v) : null; return d == null || d > 60 ? '' : h`<span class="marca ${d < 0 ? 'ruim' : ''}">${d < 0 ? 'Vencido' : 'Vence logo'}</span>`; };
// ganho em cada peca quando o estoque tem custos diferentes: [numero da ficha, recado de prejuizo]
function ganhoVariado(p) {
  if (p.preco == null) return ['', ''];
  const l = N.lotesEmOrdem(p).filter((x) => N.custoLote(x, p) != null), g = l.map((x) => p.preco - N.custoLote(x, p));
  if (!g.length) return ['', ''];
  const min = Math.min(...g), max = Math.max(...g), faixa = (a, b) => (a === b ? reais(a) : `de ${reais(a)} a ${reais(b)}`);
  const tile = (nome, valor, cor = '') => h`<div class="faixa-ganho"><span>${nome}</span><strong class="${cor}">${valor}</strong></div>`;
  if (max < 0) return [tile('Prejuízo em cada', faixa(-max, -min), 'zero'), ''];
  if (min >= 0) return [tile('Ganho em cada', faixa(min, max)), ''];
  const n = l.reduce((s, x, k) => s + (g[k] < 0 ? x.qtd : 0), 0), varios = new Set(g.filter((x) => x < 0)).size > 1;
  return [tile('Ganho em cada', `até ${reais(max)}`), h`<p class="nota ruim">Em ${pecas(n)} você tem prejuízo de ${varios ? 'até ' : ''}${reais(-min)} em cada.</p>`];
}
// mais de uma entrada no estoque, mesmo com o custo igual: ela precisa poder corrigir so uma
const variasCompras = (p) => new Set(N.lotesEmOrdem(p).map((l) => l.data || '')).size > 1;
const ENTROU = { devolucao_cliente: 'Devolução em', ajuste_mais: 'Acerto em', cadastro: 'Cadastro em' };
function deOndeVeio(l) {
  if (!l.data) return 'Estoque antigo';
  const o = N.origemDoLote(l, dados.operacoes);
  return `${ENTROU[o?.motivo] || 'Entrou em'} ${diaCurto(o?.data || l.data)}`;
}
function faltaCusto(p) {
  const n = N.lotesEmOrdem(p).reduce((s, l) => s + (N.custoLote(l, p) == null ? l.qtd : 0), 0);
  return n && n < N.estoque(p) ? h`<p class="nota">Falta o custo de ${pecas(n)}.</p>` : '';
}
// uma linha por entrada, na ordem em que as pecas saem; toca para corrigir o custo
const porCompra = (p) => h`<h2>Quanto custou cada peça</h2><p><small>Na ordem em que saem. Toque para corrigir o custo.</small></p>${N.lotesEmOrdem(p).map((l, k) => {
  const c = N.custoLote(l, p);
  return linha(`data-a="custoCompra" data-id="${esc(p.id)}" data-k="${k}"`, '', `${pecas(l.qtd)} · ${c == null ? 'sem custo' : reais(c) + ' cada'}`,
    [l.validade && `Validade ${validadeNome(l.validade)}`, deOndeVeio(l)].filter(Boolean).join(' · '), I.seta,
    h`<span class="marcas-compra">${k ? '' : h`<span class="marca">sai primeiro</span>`}${marcaValidade(l.validade)}</span>`);
})}`;
T.produto = (id) => {
  const p = produto(id);
  if (!p) return T.sumiu();
  const ops = dados.operacoes.filter((o) => o.itens.some((i) => i.produtoId === id)).slice(0, 10);
  const tem = N.estoque(p), varia = custosDiferem(p), ganho = !varia && p.preco != null && p.custo != null ? p.preco - p.custo : null;
  const [ganhoFaixa, prejuizo] = varia ? ganhoVariado(p) : ['', ''], validades = N.porValidade(p);
  return h`<div class="pg"><div class="ficha" style="--c:${corTipo(p.categoria)}">${botaoVolta()}<div class="des">${desenho(p)}</div>${fotos.has(id) ? h`<button type="button" class="bt ver-foto" data-ir="foto/${id}">${I.imagem}Ver foto grande</button>` : ''}</div>
  <h1>${p.nome}</h1><p>${[p.marca || 'Sem marca', p.linha, p.categoria].filter(Boolean).join(' · ')}</p>
  ${outrasOpcoes(p)}
  <div class="numeros">
    ${numero('Preço de venda', p.preco == null ? 'Sem preço' : reais(p.preco))}
    ${numero('No estoque', pecas(tem), tem ? '' : 'zero')}
    ${guardado(p) ? numero('Livre para vender', pecas(livre(p)), livre(p) ? '' : 'zero') : ''}
    ${numero(varia ? 'Última compra' : 'Quanto custou', p.custo == null ? 'Sem custo' : reais(p.custo))}
    ${ganhoFaixa}
    ${ganho == null ? '' : numero(ganho < 0 ? 'Prejuízo em cada' : 'Ganho em cada', reais(Math.abs(ganho)), ganho < 0 ? 'zero' : '')}
  </div>
  ${prejuizo}${faltaCusto(p)}
  ${fraseRitmo(p)}
  <div class="bts" style="margin-top:18px"><button class="bt" data-a="acertar" data-id="${id}">Corrigir quantidade</button><button class="bt" data-a="tirarSemVender" data-id="${id}">Tirar sem vender</button><button class="bt" data-ir="editar/${id}">Editar produto</button><button class="bt" data-ir="parecido/${id}">Cadastrar parecido</button></div>
  ${varia || variasCompras(p) ? porCompra(p) : validades.some((l) => l.validade) ? h`<h2>Validade</h2><div class="conta">${validades.map((l) => h`<div><span>${l.validade ? validadeNome(l.validade) : 'Sem validade informada'} ${marcaValidade(l.validade)}</span><b>${pecas(l.qtd)}</b></div>`)}</div>` : ''}
  ${deQuem(id).length ? h`<h2>Guardado para</h2>${deQuem(id).map(({ pedido: x, qtd }) => linha(`data-ir="pedido/${esc(x.id)}"`, inicial({ id: x.clienteId, nome: x.nome }), x.nome, pecas(qtd)))}` : ''}
  ${p.detalhes ? h`<h2>Detalhes para a cliente</h2><p class="linhas">${p.detalhes}</p>` : ''}
  <h2>Código de barras</h2><p>${p.codigos?.length ? p.codigos.join(', ') : 'Nenhum.'}</p>
  <p><small>${p.apelidos?.length ? `Apelido para falar: ${p.apelidos.join(', ')}. ` : ''}${p.semRepor ? 'Você não vai repor: fica fora da lista de compras e dos avisos.' : p.minimo ? `Avisa quando sobrar ${p.minimo}.` : 'Não avisa quando está acabando.'}</small></p>
  <button class="bt cheio depois" data-a="ligarCodigo" data-id="${id}">${I.scan}Adicionar código</button>
  ${ops.length ? h`<h2>Últimas movimentações</h2>${ops.map((o) => linhaOp(o))}` : ''}
  <button class="bt txt cheio depois" data-a="apagarProduto" data-id="${id}">Apagar produto</button></div>`;
};
// cadastro aberto por Produtos ou pelo Vender ainda vazio, e a peca que acabou de sair dele: a ficha chama o proximo
let dosProdutos = false, outroPedido = false, recem = null;
T.produto.base = (id) => (!produto(id) ? '' : id === recem
  ? h`<div class="bts"><button class="bt" data-a="venderProduto" data-id="${id}">Vender</button><button class="bt pri" data-a="cadastrarOutro">Cadastrar outro</button></div>`
  : h`<div class="bts"><button class="bt" data-a="entrarCom" data-id="${id}">Dar entrada</button><button class="bt pri" data-a="venderProduto" data-id="${id}">Vender</button></div>`);
T.sumiu = () => h`<div class="pg">${topo('Não encontrado')}<p>Este registro foi apagado.</p></div>`;

// destino do cadastro quando ele foi aberto no meio de uma movimentacao: indice do item
let voltaItem = null;
// ou o codigo novo que veio da caixa
let voltaNovo = null;
let fotoNova; // undefined = nao mexeu, null = tirou
// kit sendo montado (so na memoria) e se o cadastro de produto foi aberto por ele
let rascKit = null, voltaKit = false;
// cadastro aberto por um codigo escaneado na venda ou na movimentacao: volta ja com o produto
let voltaSacola = false;
const novoRascKit = (id, daVenda = false) => {
  const k = kit(id);
  return { id, daVenda, nome: k?.nome || '', preco: N.dinheiroCampo(k?.preco), itens: (k ? dentro(k) : []).map((i) => ({ ...i })) };
};
function juntarNoKit(p, qtd = 1) {
  const igual = rascKit.itens.find((i) => i.produtoId === p.id);
  if (igual) igual.qtd += qtd;
  else rascKit.itens.push({ produtoId: p.id, qtd });
}
// devolve o produto a quem abriu o cadastro (kit, sacola ou item da movimentacao); false se ninguem abriu
function devolverProduto(p) {
  if (voltaKit && rascKit) {
    voltaKit = false;
    juntarNoKit(p);
    history.back();
    return true;
  }
  if (voltaSacola) {
    voltaSacola = false;
    porItem(p);
    history.back();
    return true;
  }
  if (voltaNovo != null) {
    const n = novos.find((x) => x.codigo === voltaNovo);
    voltaNovo = null;
    if (n) {
      tirarNovo(n.codigo);
      porItem(p, n.qtd);
      if (!p.codigos?.includes(n.codigo)) gravar({ produtos: [{ ...p, codigos: [...(p.codigos || []), n.codigo] }] }).catch((e) => { console.error(e); avisar('Não consegui guardar o código neste produto.'); });
    }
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
  const v = await folha(h`<h2>Esse código já está cadastrado</h2><p>Código ${c}</p>${outros.map((p) => linhaProduto(p, `data-v="${esc(p.id)}"`))}<div class="pilha"><button class="bt pri" data-v="usar">Usar também neste produto</button><button class="bt" data-v="">Voltar</button></div>`);
  if (v === 'usar') return true;
  if (v) await sair(() => { if (!devolverProduto(produto(v))) troca('produto/' + v); });
  return false;
}

// ---------- cadastro ----------
let mudou = null; // no cadastro aberto: true se ha algo que se perderia
// Voltar, voltar do Android e abas passam por aqui
async function sair(ir) {
  if (mudou?.() && (await folha(h`<h2>Sair sem salvar?</h2><p>O que você preencheu ainda não foi salvo.</p><div class="pilha"><button class="bt pri" data-v="">Continuar preenchendo</button><button class="bt txt" data-v="sair">Sair sem salvar</button></div>`)) !== 'sair') return;
  ir();
}
const campoF = (rotulo, atr, dica) => h`<div class="campo-f"><label>${rotulo}${dica ? h` <small>${dica}</small>` : ''}<input class="caixa" ${cru(atr)}></label></div>`;
const at = (o) => Object.entries(o).map(([k, v]) => `${k}="${esc(v)}"`).join(' ');
// se arrumam sozinhos enquanto ela digita (campos.js)
const TEL = { 'data-campo': 'telefone', type: 'tel', inputmode: 'tel', maxlength: 30 };
const DIN = { 'data-campo': 'dinheiro', inputmode: 'numeric', placeholder: '0,00' };
const VAL = { 'data-campo': 'validade', inputmode: 'numeric', maxlength: 7, placeholder: 'Ex.: 01/28' };
const campoNome = (nome) => campoF('Nome do produto', at({ name: 'nome', maxlength: 120, value: nome || '', placeholder: 'Ex.: Creme para mãos' }));
const campoOpcao = (rotulo, name, valor, ex) => campoF(rotulo, at({ name, maxlength: Md.MAX_OPCAO, value: valor || '', placeholder: 'Ex.: ' + ex }));
const campoModelo = (nome, dica) => campoF('Nome do modelo', at({ name: 'nomeModelo', maxlength: Md.MAX_MODELO, value: Md.curto(nome, Md.MAX_MODELO), placeholder: 'Ex.: Brinco argola' }), dica);
// peca com modelo: o nome dela e montado do modelo e da opcao
function camposDoModelo(p) {
  const n = Md.irmas(produtos(), p).length + 1;
  return h`${campoModelo(p.modelo.nome)}${n > 1 ? h`<p><small>Este nome vale para as ${n} peças do modelo. Se mudar aqui, muda em todas.</small></p>` : ''}
    ${campoOpcao('Cor ou tamanho', 'opcao', p.opcao, 'Prata')}
    <button type="button" class="bt txt" id="separar">Separar deste modelo</button>`;
}
// parecido: ou e outra cor ou tamanho do mesmo modelo, ou e outro produto
function escolhaParecido(p) {
  const tem = Md.temModelo(p), l = tem ? Md.doModelo(produtos(), p.modelo.id) : [];
  return h`<div class="seg" role="group" aria-label="O que você vai cadastrar?">${chip(true, 'data-par="cor"', 'Outra cor ou tamanho')}${chip(false, 'data-par="outro"', 'Outro produto')}</div>
    <div id="parCor">${tem ? h`<p class="nota">Modelo “${p.modelo.nome}”. Você já tem: ${l.map((x) => x.opcao).join(', ')}.</p>` : ''}
      ${campoOpcao('Cor ou tamanho desta peça', 'opcao', '', 'Prata')}
      ${tem ? '' : h`${campoOpcao('Cor ou tamanho da peça que você já tem', 'opcaoOrig', '', 'Dourado')}${campoModelo(p.nome, '(sem a cor e o tamanho)')}`}
      <p id="comoFica" role="status"></p></div>
    <div id="parOutro" hidden>${campoNome(p.nome)}</div>`;
}
const chipsTipo = (certo) => h`${Ti.todos().map((c) => chip(c === certo, `data-tipo="${esc(c)}"`, c, corTipo(c)))}<button type="button" class="tipo" id="criarTipo">${I.mais}Criar tipo</button>`;
// o que se usa pouco fica recolhido; abre sozinho se algo ali foi mudado
const resumoMais = ({ minimo, semRepor, apelidos, detalhes }) => [semRepor ? 'Não vou repor' : minimo > 0 ? `Avisa quando sobrar ${minimo}` : 'Não avisa quando acaba',
  apelidos && 'com apelido', detalhes && 'com detalhes'].filter(Boolean).join(' · ');
let maisAberto = null; // como ela deixou, para continuar assim se a tela se redesenhar
function maisOpcoes(p) {
  const minimo = p.minimo ?? 1, apelidos = (p.apelidos || []).join(', '), detalhes = p.detalhes || '';
  // 0 em peca que nao se recompra e o padrao da peca unica: nao abre sozinho
  const aberto = maisAberto?.hash === location.hash ? maisAberto.aberto : (minimo !== 1 && !(minimo === 0 && !Tp.seRecompra(p))) || !!(p.semRepor || apelidos || detalhes);
  return h`<details class="abre mais-op" id="maisOpcoes" ${cru(aberto ? 'open' : '')}><summary><span class="info">Mais opções<small id="resumoMais">${resumoMais({ minimo, semRepor: p.semRepor, apelidos, detalhes })}</small></span>${I.seta}</summary>
    ${campoF('Avisar quando sobrar', at({ name: 'minimo', type: 'number', inputmode: 'numeric', min: 0, step: 1, value: minimo }), '(0 = não avisar)')}
    <label class="marcar"><input type="checkbox" name="semRepor" ${cru(p.semRepor ? 'checked' : '')}><span class="info"><b class="t">Não vou repor</b><small>Para peça única: fica fora da lista de compras e dos avisos</small></span></label>
    ${campoF('Apelido para falar', at({ name: 'apelidos', value: apelidos }), '(como você costuma falar)')}
    <div class="campo-f"><label>Detalhes para a cliente<textarea class="caixa obs" name="detalhes" rows="3" maxlength="${Md.MAX_DETALHES}" placeholder="aro 16, 100 ml" aria-describedby="dicaDetalhes">${detalhes}</textarea></label>
      <small id="dicaDetalhes">Só o que você tem certeza. A cliente lê na loja.</small></div></details>`;
}
function formProduto(p, codigo, modelo) {
  fotoNova = undefined;
  const novo = !p.id;
  const comQtd = novo && voltaNovo == null && !(voltaItem != null && rasc.tipo === 'entrada');
  const src = fotos.get(p.id);
  return h`<div class="pg">${topo(modelo ? 'Cadastrar parecido' : novo ? 'Novo produto' : 'Editar produto')}
  ${modelo ? h`<p>Copiado de “${modelo.nome}”. O que você vai cadastrar agora?</p>` : ''}
  <form id="fp" autocomplete="off" novalidate>
    ${modelo ? escolhaParecido(modelo) : ''}
    <div class="foto"><span class="campo" id="quadro" style="--c:${corTipo(p.categoria)}">${novo && !p.nome ? cru(`<svg viewBox="0 0 120 120" aria-hidden="true">${desenhoDe({ id: 'x', nome: '', desenho: 'caixa' })}</svg>`) : desenho(p)}<img id="previa" alt="Foto do produto" ${cru(src ? `src="${src}"` : 'hidden')}></span>
      <div class="bts">
        <label class="bt">${I.camera}<span id="rotCamera">${p.temFoto ? 'Tirar outra' : 'Tirar foto'}</span><input type="file" accept="image/*" capture="environment" id="arqCamera" class="oculto"></label>
        <label class="bt">${I.imagem}Galeria<input type="file" accept="image/*" id="arqFoto" class="oculto"></label>
      </div></div>
    <button type="button" class="bt txt" id="tirarFoto" ${cru(p.temFoto ? '' : 'hidden')}>Remover foto</button>
    <div class="campo-f"><label for="codigos">Código de barras <small>(se tiver)</small></label>
      <div class="com-bt"><input class="caixa" id="codigos" name="codigos" inputmode="numeric" value="${(p.codigos || (codigo ? [codigo] : [])).join(', ')}"><button type="button" class="ferr clara" id="lerCod">${I.scan}Escanear</button></div></div>
    ${modelo ? '' : h`<div id="nomes">${!novo && Md.temModelo(p) ? camposDoModelo(p) : campoNome(p.nome)}</div>`}
    <div class="duas">
      ${campoF('Preço de venda', at({ name: 'preco', ...DIN, value: N.dinheiroCampo(p.preco) }))}
      ${campoF('Quanto custou', at({ name: 'custo', ...DIN, value: N.dinheiroCampo(p.custo), ...(custosDiferem(p) ? { 'aria-describedby': 'dicaCusto' } : {}) }))}
    </div>
    ${custosDiferem(p) ? h`<p id="dicaCusto"><small>Quanto custou: é o custo da última compra. Os outros você corrige na página do produto.</small></p>` : ''}
    ${comQtd ? h`<div class="duas">${campoF('Quantidade', at({ name: 'qtd', type: 'number', inputmode: 'numeric', min: 0, step: 1, value: 1 }))}${campoF('Validade', at({ name: 'validade', ...VAL }), '(se tiver)')}</div>` : ''}
    ${Mc.campos(p)}
    <div class="campo-f"><label>Tipo <small>(toque ou escreva)</small><input class="caixa" name="categoria" maxlength="60" value="${p.categoria || ''}" placeholder="Ex.: Cremes"></label>
      <div class="chips" id="tiposF">${chipsTipo(p.categoria)}</div></div>
    ${maisOpcoes(p)}
    ${novo ? '' : h`<button type="button" class="bt txt cheio depois" data-a="apagarProduto" data-id="${p.id}">Apagar produto</button>`}
  </form></div>`;
}
let prefill = '';
T.novo = (codigo) => formProduto({ nome: prefill }, codigo ? decodeURIComponent(codigo) : '');
T.editar = (id) => (produto(id) ? formProduto(produto(id)) : T.sumiu());
// copia so o que costuma ser igual; codigo, foto, apelido, detalhes, validade e quantidade sao de cada peca
T.parecido = (id) => {
  const p = produto(id);
  return p ? formProduto({ nome: p.nome, marca: p.marca, linha: p.linha, categoria: p.categoria, preco: p.preco, custo: p.custo, minimo: p.minimo, semRepor: p.semRepor }, '', p) : T.sumiu();
};
T.novo.sair = T.editar.sair = T.parecido.sair = () => { maisAberto = null; };
T.novo.base = T.editar.base = T.parecido.base = () => h`<button type="submit" form="fp" class="bt pri cheio">Salvar produto</button>`;
T.novo.depois = T.editar.depois = T.parecido.depois = (id) => {
  const f = $('#fp');
  if (!f) return;
  let atual = rota() === 'editar' ? produto(id) : null;
  const modelo = rota() === 'parecido' ? produto(id) : null;
  let cor = !!modelo;
  const comoFica = () => {
    const l = Md.temModelo(modelo) ? [[modelo.modelo.nome, 'opcao']] : [[f.elements.nomeModelo.value, 'opcaoOrig'], [f.elements.nomeModelo.value, 'opcao']];
    const nomes = l.map(([m, c]) => [Md.curto(m, Md.MAX_MODELO), Md.curto(f.elements[c].value, Md.MAX_OPCAO)]);
    $('#comoFica').textContent = nomes.every(([m, o]) => m && o) ? `${nomes.length > 1 ? 'As duas ficam assim' : 'Fica assim'}: ${listaE(nomes.map(([m, o]) => Md.nomeCompleto(m, o)))}.` : '';
  };
  if (modelo) {
    for (const b of f.querySelectorAll('[data-par]')) b.onclick = () => {
      cor = b.dataset.par === 'cor';
      for (const x of f.querySelectorAll('[data-par]')) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }
      $('#parCor').hidden = !cor;
      $('#parOutro').hidden = cor;
      acertarAviso();
    };
    for (const x of $('#parCor').querySelectorAll('input')) x.oninput = comoFica;
    // "Batom vermelho" + "Vermelho": tira a cor do nome do modelo, enquanto ela nao mexer nele
    const nm = f.elements.nomeModelo, orig = f.elements.opcaoOrig;
    if (nm && orig) {
      let dela = false;
      nm.oninput = () => { dela = true; comoFica(); };
      orig.oninput = () => { if (!dela) nm.value = Md.semOpcao(modelo.nome, orig.value); comoFica(); };
    }
  }
  // grava na hora, sem perder o que ela ja mudou nos outros campos
  if ($('#separar')) $('#separar').onclick = async () => {
    const outras = Md.irmas(produtos(), atual);
    const sozinha = outras.length === 1 ? ` “${outras[0].nome}” ficaria sozinha e também sai.` : '';
    if (!(await perguntar('Separar deste modelo?', `“${atual.nome}” continua com o mesmo nome e o mesmo estoque, mas deixa de ser uma opção de “${atual.modelo.nome}”.${sozinha}`, 'Separar'))) return;
    const limpo = retrato() === era; // a troca dos campos do nome nao conta como mudanca dela
    tentar(async () => {
      await gravar({ produtos: Md.separar(produtos(), produto(atual.id)) });
      atual = produto(atual.id);
      if (!f.isConnected) return;
      $('#nomes').innerHTML = campoNome(atual.nome);
      if (limpo) era = retrato();
      avisar('Peça separada do modelo.');
    });
  };
  // confere os campos de modelo; devolve { modelo, opcao, junto } ou null se falta algo. junto: outras pecas que mudam de nome
  const lerModelo = (v) => {
    const outra = atual || produto(modelo.id), ja = Md.temModelo(outra);
    const m = { id: ja ? outra.modelo.id : N.novoId(), nome: Md.curto(v.nomeModelo ?? outra.modelo.nome, Md.MAX_MODELO) };
    const usadas = !ja ? [v.opcaoOrig] : (atual ? Md.irmas(produtos(), atual) : Md.doModelo(produtos(), m.id)).map((x) => x.opcao);
    const falha = (campo, texto) => { apontar(`[name=${campo}]`, texto); return null; };
    if (Md.erroOpcao(v.opcao, []) === 'vazia') return falha('opcao', atual ? 'Escreva a cor ou o tamanho.' : 'Escreva a cor ou o tamanho desta peça.');
    if (!ja && Md.erroOpcao(v.opcaoOrig, [])) return falha('opcaoOrig', 'Escreva a cor ou o tamanho da peça que você já tem.');
    if (Md.erroOpcao(v.opcao, usadas)) return falha('opcao', ja ? `Este modelo já tem “${Md.curto(v.opcao, Md.MAX_OPCAO)}”.` : 'As duas peças estão com a mesma cor ou tamanho.');
    if (!m.nome) return falha('nomeModelo', 'Escreva o nome do modelo.');
    return { modelo: m, opcao: v.opcao, junto: ja ? Md.renomear(produtos(), m.id, m.nome).filter((x) => x.id !== atual?.id) : [Md.por(outra, m, v.opcaoOrig)] };
  };
  Mc.ligarCampos(f);
  // cadastro novo: o aviso acompanha quantidade, tipo e nome ate ela digitar o numero. Do parecido fica o que so ela poria
  let minimoDito = !!modelo && (modelo.minimo >= 2 || (modelo.minimo === 0 && Tp.seRecompra(modelo)));
  const qtdNova = () => (f.elements.qtd ? parseInt(f.elements.qtd.value) || 0 : (voltaNovo != null ? novos.find((x) => x.codigo === voltaNovo) : rasc.itens[voltaItem])?.qtd || 0);
  const acertarAviso = () => {
    const e = f.elements;
    if (!atual && !minimoDito) e.minimo.value = Tp.avisoPadrao(qtdNova(), { categoria: e.categoria.value, nome: cor ? modelo.nome : e.nome?.value || '' });
    $('#resumoMais').textContent = resumoMais({ minimo: parseInt(e.minimo.value) || 0, semRepor: e.semRepor.checked, apelidos: e.apelidos.value.trim(), detalhes: e.detalhes.value.trim() });
  };
  const mais = $('#maisOpcoes');
  mais.ontoggle = () => { if (mais.isConnected) maisAberto = { hash: location.hash, aberto: mais.open }; };
  f.addEventListener('input', (e) => { if (e.target === f.elements.minimo) minimoDito = true; acertarAviso(); });
  // codigo lido que tem virgula dentro (QR Code) fica inteiro
  const inteiros = [...(atual?.codigos || []), rota() === 'novo' && id ? decodeURIComponent(id) : ''].filter((x) => x.includes(','));
  const lista = (t) => {
    const achados = inteiros.filter((x) => t.includes(x));
    for (const x of achados) t = t.replace(x, () => '');
    return [...new Set([...achados, ...t.split(',').map((x) => x.trim()).filter(Boolean)])];
  };
  // codigos repetidos que pedem confirmacao: nem os que ja eram deste produto, nem os ja aceitos
  const aceitos = new Set(atual?.codigos || []);
  const podeUsar = async (c) => {
    const outros = aceitos.has(c) ? [] : comCodigo(c).filter((x) => x.id !== atual?.id);
    if (outros.length && !(await usarRepetido(c, outros))) return false;
    aceitos.add(c);
    return true;
  };
  vigiar(f, [
    ['[name=validade]', (c) => (N.lerValidade(c.value) === undefined ? ERRO_VALIDADE : ''), 'erro'],
    ['[name=preco],[name=custo]', () => {
      const preco = N.lerDinheiro(f.elements.preco.value), custo = N.lerDinheiro(f.elements.custo.value);
      return preco != null && custo != null && preco < custo ? 'O preço de venda está menor do que custou.' : '';
    }, 'dica', () => f.elements.preco],
    ['[name=nome]', (c) => (produtos().some((x) => x.id !== atual?.id && N.semAcento(x.nome) === N.semAcento(c.value.trim())) ? 'Já existe um produto com este nome.' : ''), 'dica'],
    ['[name=codigos]', (c) => {
      for (const cod of lista(c.value).map(N.normalizarCodigo)) {
        const outro = !aceitos.has(cod) && comCodigo(cod).find((x) => x.id !== atual?.id);
        if (outro) return `O código ${cod} já é de “${outro.nome}”.`;
      }
      return '';
    }, 'dica'],
  ]);
  $('#lerCod').onclick = async () => {
    const c = await lerCodigo();
    if (!c || !f.isConnected) return;
    const campo = f.elements.codigos;
    if (lista(campo.value).map(N.normalizarCodigo).includes(c)) return avisar('Esse código já está aqui.');
    if (c.includes(',')) inteiros.push(c);
    if (await podeUsar(c)) campo.value = [...lista(campo.value), c].join(', ');
  };
  const marcarTipo = () => {
    const v = f.elements.categoria.value.trim();
    for (const b of f.querySelectorAll('[data-tipo]')) { const on = b.dataset.tipo === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    $('#quadro').style.setProperty('--c', corTipo(v));
    acertarAviso();
  };
  f.elements.categoria.oninput = marcarTipo;
  $('#tiposF').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tipo) { f.elements.categoria.value = b.dataset.tipo; return marcarTipo(); }
    // o que ela ja escreveu no campo vira a sugestao, se ainda nao e um tipo
    const escrito = f.elements.categoria.value.trim();
    const t = await Ti.criarTipo(Ti.todos().includes(escrito) ? '' : escrito);
    if (!t || !f.isConnected) return;
    f.elements.categoria.value = t;
    $('#tiposF').innerHTML = chipsTipo(t);
    marcarTipo();
    $('#tiposF .on')?.focus();
  };
  const mostrarFoto = (src) => {
    const i = $('#previa');
    if (src) i.src = src;
    i.hidden = $('#tirarFoto').hidden = !src;
    $('#rotCamera').textContent = src ? 'Tirar outra' : 'Tirar foto';
  };
  for (const s of ['#arqCamera', '#arqFoto']) $(s).onchange = async (e) => {
    const a = e.target.files[0];
    if (!a) return;
    try {
      fotoNova = await reduzir(a);
      mostrarFoto(fotoNova);
    } catch { avisar('Não consegui abrir essa foto.'); }
    e.target.value = ''; // deixa escolher a mesma foto de novo
  };
  // sem permissao o Android so fecha o pedido, sem explicar
  $('#arqCamera').oncancel = async () => { if (!(await nativo.cameraLiberada())) avisar(CAMERA_BLOQUEADA); };
  $('#tirarFoto').onclick = () => { fotoNova = null; mostrarFoto(null); };
  // o que ela perderia saindo agora (os campos de arquivo nao tem nome)
  const retrato = () => JSON.stringify([...new FormData(f)]);
  acertarAviso();
  let era = retrato();
  mudou = () => retrato() !== era || (fotoNova !== undefined && !(fotoNova === null && !atual?.temFoto));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const md = (modelo ? cor : Md.temModelo(atual)) ? lerModelo(v) : undefined;
    if (md === null) return;
    const nome = md ? Md.nomeCompleto(md.modelo.nome, md.opcao) : v.nome.trim();
    if (!nome) return apontar('[name=nome]', 'Escreva o nome do produto.');
    if (modelo && !md && N.semAcento(nome) === N.semAcento(modelo.nome)) return apontar('[name=nome]', 'Mude o nome: já existe um produto com este.');
    const validade = N.lerValidade(v.validade);
    if (validade === undefined) return apontar('[name=validade]', ERRO_VALIDADE);
    // “creme” vira “Cremes”: so no que ela escreveu agora
    const outros = produtos().filter((x) => x.id !== atual?.id);
    const categoria = () => { const t = v.categoria.trim(); return atual && t === (atual.categoria || '') ? t : tipoCerto(t, [...outros.map((x) => x.categoria), ...(dados.config.tipos || [])].filter(Boolean)); };
    // tipo que ela tocou no botao, ou disse que e diferente, fica como esta
    const tipoCerto = (texto, tipos) => {
      const t = texto.trim();
      if (tipos.includes(t)) return t;
      if (!(dados.config.tiposSeparados || []).includes(Tp.chaveTipo(t))) return Tp.acharTipo(t, tipos);
      return tipos.find((x) => N.semAcento(x) === N.semAcento(t)) ?? t;
    };
    const codigos = [...new Set(lista(v.codigos).map(N.normalizarCodigo))];
    for (const c of codigos) if (!(await podeUsar(c))) return;
    let p = {
      lotes: [], criado: new Date().toISOString(), ...atual, id: atual?.id || N.novoId(), nome,
      marca: v.marca, categoria: categoria(), preco: N.lerDinheiro(v.preco), custo: N.lerDinheiro(v.custo),
      minimo: Math.max(0, parseInt(v.minimo) || 0), semRepor: v.semRepor === 'on', codigos, apelidos: lista(v.apelidos),
    };
    const detalhes = Md.textoLongo(v.detalhes, Md.MAX_DETALHES);
    if (detalhes) p.detalhes = detalhes; else delete p.detalhes;
    if (v.linha) p.linha = v.linha; else delete p.linha;
    if (atual && p.custo !== (atual.custo ?? null)) {
      p.lotes = N.mudarCusto(atual, p.custo).lotes;
      delete p.custoDe; // posto a mao: desfazer a compra nao pode leva-lo
    }
    if (md) p = Md.por(p, md.modelo, md.opcao);
    if (md && !atual) p.apelidos = [...new Set([...p.apelidos, ...Md.apelidosGerais(modelo, v.opcaoOrig ?? modelo.opcao)])];
    maisAberto = null;
    const igual = !atual && produtos().find((x) => N.semAcento(x.nome) === N.semAcento(nome) && N.semAcento(x.marca) === N.semAcento(p.marca) && N.semAcento(x.linha) === N.semAcento(p.linha));
    if (igual && !(await perguntar('Já existe um produto assim', `“${igual.nome}” já está cadastrado. Quer criar outro mesmo assim?`, 'Criar outro'))) return;
    if (fotoNova !== undefined) p.temFoto = !!fotoNova;
    const g = { produtos: [p], fotos: fotoNova === undefined ? {} : { [p.id]: fotoNova } };
    const qtd = parseInt(v.qtd) || 0;
    if (qtd > 0) {
      const r = N.aplicar({ motivo: 'cadastro', itens: [{ produtoId: p.id, qtd, valor: p.custo, validade }] }, () => p, dados.operacoes);
      g.produtos = r.produtos;
      g.operacoes = [r.operacao];
    }
    if (md) g.produtos = [...g.produtos, ...md.junto];
    // tipo escrito direto no campo tambem fica criado
    g.config = Mc.registro(p);
    if (p.categoria && !Ti.todos().includes(p.categoria)) g.config.tipos = [...(dados.config.tipos || []), p.categoria];
    const foiFoto = fotoNova;
    await tentar(async () => {
      await gravar(g);
      if (foiFoto !== undefined) foiFoto ? fotos.set(p.id, foiFoto) : fotos.delete(p.id);
      avisar(!atual ? 'Produto cadastrado.' : md?.junto.length ? `Alterações salvas. O nome mudou em ${md.junto.length + 1} peças.` : 'Alterações salvas.');
      if (devolverProduto(p)) return;
      if (atual) voltar();
      else { if (!modelo && dosProdutos) recem = p.id; troca('produto/' + p.id); }
    });
  };
};

async function reduzir(arq) {
  const url = URL.createObjectURL(arq);
  try {
    const i = new Image();
    i.src = url;
    await i.decode();
    const k = Math.min(1, 960 / Math.max(i.naturalWidth, i.naturalHeight));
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
  const preco = N.precoKit(k, produto), { preco: separado, custo } = N.somaKit(k.itens, produto), da = montaveis(k);
  const faltam = da ? [] : dentro(k).filter((i) => livre(produto(i.produtoId)) < i.qtd).map((i) => produto(i.produtoId).nome);
  return h`<div class="pg"><div class="ficha kit" style="--c:var(--pistache)">${botaoVolta()}<div class="des">${desenhoKit(prodsKit(k))}</div></div>
  <h1>${k.nome}</h1>
  <div class="numeros">
    ${numero('Preço do kit', preco == null ? 'Sem preço' : reais(preco))}
    ${separado == null ? '' : numero('Separado dá', reais(separado))}
    ${custo == null ? '' : numero('Custo por kit', reais(custo))}
    ${custo == null || preco == null ? '' : numero(preco < custo ? 'Prejuízo no kit' : 'Seu lucro no kit', reais(Math.abs(preco - custo)), preco < custo ? 'zero' : '')}
    ${numero('Dá para montar', da, da ? '' : 'zero')}
  </div>
  ${faltam.length ? h`<p class="nota ruim">Para montar, falta peça livre: <b>${faltam.join(', ')}</b>.</p>` : ''}
  <h2>O que vem no kit</h2>
  ${dentro(k).map((i) => { const p = produto(i.produtoId); return linha(`data-ir="produto/${esc(p.id)}"`, miniP(p), `${i.qtd} ${p.nome}`, [p.preco != null && reais(p.preco) + ' cada', `tem ${N.estoque(p)}`].filter(Boolean).join(' · ')); })}
  <button class="bt cheio depois" data-a="kitMaisScan" data-id="${id}">${I.scan}Pôr mais um escaneando</button>
  <p><small>Os produtos continuam soltos no estoque.</small></p>
  <button class="bt txt" data-a="apagarKit" data-id="${id}">Apagar kit</button></div>`;
};
T.kit.base = (id) => (kit(id) ? h`<div class="bts"><button class="bt" data-ir="kitEditar/${id}">Editar kit</button><button class="bt pri" data-a="venderKit" data-id="${id}">Vender kit</button></div>` : '');

// quanto da comprando separado e o lucro; so informa, o preco e escolha dela
function textoContaKit() {
  if (!rascKit.itens.length) return 'Deixe o preço vazio para usar a soma dos produtos.';
  const { preco: somaP, custo } = N.somaKit(rascKit.itens, produto), digitado = N.lerDinheiro(rascKit.preco);
  const valor = digitado ?? somaP;
  const lucro = custo == null || valor == null ? '' : ` ${valor < custo ? 'Prejuízo' : 'Seu lucro'}: ${reais(Math.abs(valor - custo))}.`;
  if (digitado != null) return ((somaP == null ? '' : `Separados: ${reais(somaP)}.`) + lucro).trim();
  return somaP == null ? 'Há produto sem preço. Escreva o preço do kit.' : `Vazio, o kit sai pela soma dos produtos: ${reais(somaP)}.${lucro}`;
}
T.kitEditar = (id) => {
  if (id !== 'novo' && !kit(id)) return T.sumiu();
  if (rascKit?.id !== id) rascKit = novoRascKit(id);
  const itens = rascKit.itens.map((i, k) => {
    const p = produto(i.produtoId);
    return h`<div class="it">${miniP(p)}<div class="info"><b class="t">${p.nome}</b><small>${p.preco == null ? 'sem preço' : reais(p.preco) + ' cada'}</small>
      <div class="linha2">${passo(`data-a="kitQtd" data-k="${k}" data-d="-1"`, `data-a="kitQtd" data-k="${k}" data-d="1"`, h`<input data-k="${k}" class="kq" inputmode="numeric" value="${i.qtd}" aria-label="Quantidade de ${p.nome}">`, p.nome)}<button type="button" class="bt txt" data-a="kitTirar" data-k="${k}" aria-label="Remover ${p.nome}">Remover</button></div></div></div>`;
  });
  return h`<div class="pg">${topo(id === 'novo' ? 'Novo kit' : 'Editar kit')}
  <form id="fk" autocomplete="off">
    ${campoF('Nome do kit', at({ name: 'nome', maxlength: 80, value: rascKit.nome, placeholder: 'Ex.: Dia das Mães' }))}
    <h2>Produtos do kit</h2>
    <div id="itensKit">${itens.length ? itens : h`<p class="vazio">Escaneie ou procure pelo nome o que vai no kit.</p>`}</div>
    <div class="bts depois"><button type="button" class="bt" data-a="kitScan">${I.scan}Escanear</button><button type="button" class="bt" data-a="kitNome">${I.lupa}Por nome</button></div>
    ${campoF('Preço do kit', at({ name: 'preco', ...DIN, value: rascKit.preco, 'aria-describedby': 'contaKit' }))}
    <p class="depois" id="contaKit" aria-live="polite">${textoContaKit()}</p>
    ${id === 'novo' ? '' : h`<button type="button" class="bt txt cheio depois" data-a="apagarKit" data-id="${id}">Apagar kit</button>`}
  </form></div>`;
};
T.kitEditar.base = (id) => (id === 'novo' || kit(id) ? h`<button type="submit" form="fk" class="bt pri cheio">Salvar kit</button>` : '');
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
      if (r.daSacola) { history.back(); avisar('Kit salvo. A venda continua aqui.'); return; }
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

// ---------- falar ou escrever ----------
let escuta = null, fraseAtual = '';
T.ditar = () => h`<div class="pg">${topo('Falar ou escrever', 'Cancelar')}
  ${nativo.temVoz() ? h`<div class="fala"><button class="mic" id="mic" aria-label="Falar">${I.mic}</button><p id="estado" aria-live="polite">Toque para falar</p></div>` : ''}
  <div class="campo-f"><label for="frase">${nativo.temVoz() ? 'O que aconteceu (fale ou escreva)' : 'Escreva o que aconteceu'}</label><textarea class="caixa" id="frase" maxlength="500" placeholder="Ex.: 2 cremes para mãos da Avon para a Maria">${fraseAtual}</textarea></div>
  <h2>Exemplos</h2>
  <p>“Vendi 2 batons e 1 colar para a Joana”</p><p>“Chegaram 10 cremes para mãos”</p><p>“Vendi um anel por 80 reais para a Maria”</p><p>“Quebrou um perfume”</p>
  <p class="depois"><small>Você confere tudo antes de salvar.</small></p></div>`;
T.ditar.base = () => h`<button class="bt pri cheio" data-a="entender">Continuar</button>`;
T.ditar.depois = () => {
  const mic = $('#mic'), cx = $('#frase');
  cx.oninput = () => { fraseAtual = cx.value; };
  if (!mic) return;
  const parado = (t = 'Toque para falar') => { escuta = null; mic.classList.remove('ouvindo'); $('#estado').textContent = t; };
  mic.onclick = async () => {
    if (escuta === 'ligando') return;
    if (escuta) { const e = escuta; escuta = 'ligando'; $('#estado').textContent = 'Entendendo…'; await e.parar(); if (!mic.isConnected) return; parado(); if (cx.value.trim()) A.entender(); else avisar('Não ouvi nada. Fale mais perto do celular ou escreva a frase.'); return; }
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

// ---------- movimentacao: conferir a venda, tirar sem vender, dar entrada ----------
const campoPreco = (i, k, rotulo) => h`<label class="din"><span>R$</span><input class="iv" data-k="${k}" ${cru(at(DIN))} value="${N.dinheiroCampo(i.valor)}" aria-label="${rotulo}"></label>`;
function itemMov(i, k, comValor) {
  const p = produto(i.produtoId), k1 = kit(i.kitId);
  if (!i.kitId && !p) {
    const tipo = i.opcoes?.length ? produto(i.opcoes[0])?.categoria : '';
    return h`<div class="pede item-falta"><b>${i.opcoes?.length ? `Qual ${tipo ? tipo.toLowerCase().replace(/s$/, '') : 'produto'} é?` : 'Não achei este produto'}</b><p>Você disse: “${i.frase || ''}”${i.qtd > 1 ? ` (${i.qtd})` : ''}</p>
      ${(i.opcoes || []).filter((id) => produto(id) || kit(id)).map((id) => (kit(id) ? linhaKit(kit(id), `data-a="itemEscolher" data-k="${k}" data-id="${esc(id)}"`) : linhaProduto(produto(id), `data-a="itemEscolher" data-k="${k}" data-id="${esc(id)}"`, '')))}
      <div class="bts"><button type="button" class="bt" data-a="itemProcurar" data-k="${k}">Procurar</button><button type="button" class="bt" data-a="itemCadastrar" data-k="${k}">Cadastrar</button><button type="button" class="bt txt" data-a="itemTirar" data-k="${k}">Remover</button></div></div>`;
  }
  const nome = k1 ? k1.nome : p.nome;
  const saindo = rasc.tipo === 'saida', tem = k1 ? montaveis(k1) : saindo ? livre(p) : N.estoque(p);
  const pouco = rasc.tipo === 'saida' && i.qtd > tem;
  const meio = h`<input class="iq" data-k="${k}" inputmode="numeric" value="${i.qtd}" aria-label="Quantidade de ${nome}">`;
  const rotulo = k1 ? `Preço do ${nome}` : rasc.motivo === 'compra' ? `Custo de cada ${nome}` : `Preço de cada ${nome}`;
  return h`<div class="it">${k1 ? miniK(k1) : miniP(p)}<div class="info"><b class="t">${nome}</b>
    ${k1 ? h`<small>${conteudoKit(k1)}</small>` : ''}
    ${pouco || rasc.tipo === 'entrada' ? h`<small class="${pouco ? 'zero' : ''}">${k1 ? `dá para montar ${tem}` : saindo && guardado(p) ? `${tem ? plural(tem, 'livre', 'livres') : 'nada livre'}, ${plural(guardado(p), 'reservado', 'reservados')}` : `tem ${tem} no estoque`}${pouco ? ', menos do que você pôs' : ''}</small>` : ''}
    ${k1 ? h`<button type="button" class="bt txt" data-a="itemSeparar" data-k="${k}">Mudar produtos</button>` : ''}
    <div class="linha2">${passo(`data-a="qtd" data-k="${k}" data-d="-1"`, `data-a="qtd" data-k="${k}" data-d="1"`, meio, nome)}${comValor ? campoPreco(i, k, rotulo) : ''}</div>
    ${rasc.motivo === 'compra' && comValor ? h`<small>O valor é o custo de cada.</small>` : ''}
    ${rasc.tipo === 'entrada' && !k1 ? h`<div class="campo-f"><label>Validade <small>(se tiver)</small><input class="caixa ival" data-k="${k}" ${cru(at(VAL))} value="${i.validadeTexto ?? N.validadeCampo(i.validade)}"></label></div>` : ''}
  </div></div>`;
}
// clientes que mais compram, a um toque
function quemChips() {
  const compras = new Map(N.painel(produtos(), clientes(), dados.operacoes, { tipo: 'tudo' }).clientes.map((c) => [c.id, c.compras]));
  const l = clientes().sort((a, b) => (compras.get(b.id) || 0) - (compras.get(a.id) || 0)).slice(0, 3);
  const c = cliente(rasc.clienteId), cn = rasc.clienteNovo;
  if (c && !l.some((x) => x.id === c.id)) l.unshift(c);
  const curtoNome = (x) => { const p = x.nome.split(' ')[0]; return l.filter((y) => y.nome.split(' ')[0] === p).length > 1 ? x.nome : p; };
  return h`<div class="quem escolheCliente">${l.map((x) => chipOk(rasc.clienteId === x.id, `data-a="quem" data-id="${esc(x.id)}" data-c="quem"`, curtoNome(x)))}
    ${cn ? chipOk(true, 'data-a="cliente" data-c="novo"', cn.opcoes?.length ? `${cn.nome}: qual é?` : `${cn.nome} (cliente nova)`) : ''}
    <button type="button" class="tipo" data-a="outraCliente">Outra</button></div>
    ${c ? h`<p><small>${c.nome}. Toque de novo para deixar sem cliente.</small></p>` : ''}`;
}
const SEM_VENDA = ['', 'uso', 'perda', 'devolucao'];
const NOTA_SAIDA = {
  '': 'Escolha o motivo para o lucro sair certo.',
  uso: 'Uso próprio aparece à parte no resultado e não diminui o lucro.',
  perda: 'Perda ou quebra diminui o lucro pelo quanto o produto custou.',
  devolucao: 'Devolução ao fornecedor só tira do estoque.',
};
const perguntaTipo = () => h`<div class="nota amarela escolha">Você não disse se é entrada ou saída. Escolha abaixo.<div class="bts depois"><button class="bt" data-a="tipo" data-t="venda">Saída</button><button class="bt" data-a="tipo" data-t="compra">Entrada</button></div></div>`;
const chipsMotivo = (lista) => h`<div class="chips">${lista.map(([m, n]) => chipOk(rasc.motivo === m && !rasc.perguntarTipo, `data-a="tipo" data-t="${m}"`, n))}</div>`;

// linha da tela "tirar sem vender": o produto fica no lugar e o botao vira - 1 +
function linhaTirar(p) {
  const q = qtdDe('produtoId', p.id), tem = N.estoque(p), id = esc(p.id);
  return h`<div class="it" style="align-items:center">${miniP(p)}<div class="info"><b class="t">${p.nome}</b><small class="${q > tem - guardado(p) ? 'zero' : ''}">Tem ${tem}${guardado(p) ? `, ${plural(guardado(p), 'reservado', 'reservados')}` : ''}</small></div>${q
    ? h`<div class="linha2" style="margin:0">${passo(`data-a="tirar1" data-id="${id}"`, `data-a="por" data-id="${id}"`, h`<b>${q}</b>`, p.nome)}</div>`
    : h`<button type="button" class="bt" data-a="por" data-id="${p.id}" aria-label="Tirar ${p.nome}">${I.mais}Tirar</button>`}</div>`;
}
let filtroS = '';
const listaTirar = () => {
  const l = filtrar(produtos(), filtroS, camposProduto);
  return l.length ? h`${l.map(linhaTirar)}` : h`<p class="vazio">Nenhum produto com esse nome.</p>`;
};
function telaTirar() {
  const outros = rasc.itens.map((i, k) => (i.kitId || !produto(i.produtoId) ? itemMov(i, k, false) : ''));
  return h`<div class="pg"><div class="topo">${botaoVolta()}${rasc.itens.length ? h`<button class="bt txt" data-a="descartar">Descartar</button>` : ''}</div>
  <h1>Tirar sem vender</h1>
  <p style="margin:8px 0 10px">Por que saiu do estoque?</p>
  <div class="motivos">${chipsMotivo([['uso', 'Uso próprio'], ['perda', 'Perda ou quebra'], ['devolucao', 'Devolvi ao fornecedor']])}</div>
  <p class="nota">${NOTA_SAIDA[rasc.motivo]}</p>
  <div class="bts depois"><button class="bt" data-a="itemScan">${I.scan}Escanear</button>${dados.kits.size ? h`<button class="bt" data-a="itemKit">${I.mais}Kit</button>` : ''}<button class="bt" data-ir="novo">${I.mais}Produto novo</button></div>
  ${outros}
  <div class="busca-linha depois"><label class="busca">${I.lupa}<input id="busca" type="search" placeholder="Buscar" aria-label="Buscar produto" value="${filtroS}"></label></div>
  <div id="res">${listaTirar()}</div>
  <p class="depois"><small>Foi uma venda? <button class="bt txt" data-a="tipo" data-t="venda">Registrar como venda</button></small></p>
  <p><small>Cliente devolveu? <button class="bt txt" data-a="tipo" data-t="devolucao_cliente">Dar entrada da devolução</button></small></p></div>`;
}
function blocoNovos() {
  if (!novos.length || rasc.motivo !== 'compra') return '';
  return h`<h2>${semDono().length ? 'Novos para cadastrar' : 'Códigos lidos antes'}</h2>${novos.map((n) => {
    const c = esc(n.codigo), donos = comCodigo(n.codigo);
    if (donos.length) return h`<div class="pede"><b>${donos.length > 1 ? `O código ${n.codigo} já está em ${donos.length} produtos` : `O código ${n.codigo} já é de “${donos[0].nome}”`}</b><p>${plural(n.qtd, 'unidade lida', 'unidades lidas')} antes do cadastro. ${donos.length > 1 ? '' : `O estoque dele tem ${N.estoque(donos[0])}.`}</p>
      <div class="bts"><button type="button" class="bt" data-a="novoSomar" data-c="${n.codigo}">Somar ${n.qtd} nesta entrada</button><button type="button" class="bt" data-a="novoTirar" data-c="${n.codigo}">Já contei, remover</button></div></div>`;
    return h`<div class="pede"><b>Código ${n.codigo}</b><div class="linha2">${passo(`data-a="novoQtd" data-c="${c}" data-d="-1"`, `data-a="novoQtd" data-c="${c}" data-d="1"`, h`<b>${n.qtd}</b>`, `do código ${n.codigo}`)}<button type="button" class="bt txt" data-a="novoTirar" data-c="${n.codigo}">Remover</button></div>
      <div class="bts"><button type="button" class="bt" data-a="novoCadastrar" data-c="${n.codigo}">Cadastrar</button><button type="button" class="bt" data-a="novoProcurar" data-c="${n.codigo}">Já tenho este</button></div></div>`;
  })}`;
}
function telaEntrada() {
  const comValor = ['compra', 'devolucao_cliente'].includes(rasc.motivo);
  return h`<div class="pg"><div class="topo">${botaoVolta()}${rasc.itens.length ? h`<button class="bt txt" data-a="descartar">Descartar</button>` : ''}</div>
  <h1>Dar entrada</h1>
  ${rasc.perguntarTipo ? perguntaTipo() : ''}
  <p style="margin:8px 0 10px">O que chegou?</p>
  ${chipsMotivo([['compra', 'Compra ou reposição'], ['devolucao_cliente', 'Devolução de cliente']])}
  ${rasc.motivo === 'devolucao_cliente' ? h`<h2>De quem voltou?</h2>${quemChips()}` : ''}
  ${blocoNovos()}
  <h2>Produtos</h2>
  ${rasc.itens.length ? rasc.itens.map((i, k) => itemMov(i, k, comValor)) : h`<p class="vazio">${rasc.motivo === 'compra' && semDono().length ? 'Os que você cadastrar aparecem aqui.' : 'Escaneie ou procure o que chegou.'}</p>`}
  <div class="bts depois"><button class="bt" data-a="itemScan">${I.scan}Escanear</button><button class="bt" data-a="itemNome">${I.lupa}Por nome</button>${rasc.motivo === 'compra' || !dados.kits.size ? '' : h`<button class="bt" data-a="itemKit">${I.mais}Kit</button>`}<button class="bt" data-ir="novo">${I.mais}Produto novo</button></div>
  <p class="depois"><button class="bt txt" data-a="tipo" data-t="venda">Foi uma saída, não uma entrada</button></p></div>`;
}
function telaVenda() {
  return h`<div class="pg" style="padding-bottom:12px"><div class="topo"><button type="button" class="volta" data-a="escolherMais">${I.volta}Escolher mais</button>${rasc.itens.length ? h`<button class="bt txt" data-a="descartar">Descartar</button>` : ''}</div>
  <h1>${rasc.itens.length ? 'Está certo?' : 'A sacola está vazia'}</h1>
  ${rasc.perguntarTipo ? perguntaTipo() : ''}
  ${rasc.itens.length ? h`${rasc.itens.map((i, k) => itemMov(i, k, true))}
  <h2 style="margin:12px 0 8px">Para quem?</h2>${quemChips()}
  <div class="bts" style="margin-top:20px"><button class="bt" data-a="itemScan">${I.scan}Escanear mais</button><button class="bt" data-a="itemNome">${I.lupa}Por nome</button>${rasc.itens.some((i) => produto(i.produtoId)) && contar() > 1 ? h`<button class="bt" data-a="guardarKit">Guardar como kit</button>` : ''}<button class="bt" data-a="tipo" data-t="">Não foi venda</button></div>` : h`<p class="vazio">Toque nos produtos para pôr na sacola.</p>`}</div>`;
}
T.movimento = () => (rasc.tipo === 'entrada' ? telaEntrada() : SEM_VENDA.includes(rasc.motivo) ? telaTirar() : telaVenda());
T.movimento.base = () => {
  const tirando = SEM_VENDA.includes(rasc.motivo);
  if (!rasc.itens.length) return rasc.tipo === 'saida' && !tirando ? h`<button class="bt pri cheio" data-ir="inicio">Escolher produtos</button>` : '';
  const total = h`<div class="total"><span>Total</span><strong id="total">${reais(totalRasc())}</strong></div>`;
  if (rasc.tipo === 'entrada') return h`${total}<button class="bt pri cheio" data-a="confirmar">Confirmar entrada</button>`;
  if (tirando) return h`<button class="bt pri cheio" data-a="confirmar">Tirar ${pecas(contar())}</button>`;
  if (rasc.guardar) return h`${total}<button class="bt pri cheio" data-a="guardarPedido">Guardar para depois</button><button class="bt txt cheio" data-a="foiVenda">É uma venda</button>`;
  return h`${total}<div class="bts"><button class="bt" data-a="guardarPedido">Guardar para depois</button><button class="bt pri" data-a="confirmar">Concluir venda</button></div>`;
};
T.movimento.depois = () => {
  const busca = $('#busca');
  if (busca) busca.oninput = () => { filtroS = busca.value; $('#res').innerHTML = listaTirar(); };
  const totalizar = () => { const t = $('#total'); if (t) t.textContent = reais(totalRasc()); guardarRasc(); };
  for (const c of tela.querySelectorAll('.iq')) {
    c.onfocus = () => c.select();
    c.oninput = () => { const n = parseInt(c.value.replace(/\D/g, '')); if (n > 0) { rasc.itens[c.dataset.k].qtd = Math.min(n, 99999); totalizar(); } };
    c.onblur = () => { c.value = rasc.itens[c.dataset.k]?.qtd ?? ''; };
  }
  for (const c of tela.querySelectorAll('.iv')) {
    c.oninput = () => { const i = rasc.itens[c.dataset.k]; i.valor = N.lerDinheiro(c.value); i.valorDito = true; totalizar(); };
  }
  for (const c of tela.querySelectorAll('.ival')) {
    c.oninput = () => { // a incompleta fica como ela escreveu, para nao sumir quando a tela se redesenha
      const i = rasc.itens[c.dataset.k], v = N.lerValidade(c.value);
      i.validade = v ?? null; i.validadeTexto = v === undefined ? c.value : undefined;
      guardarRasc();
    };
    c.onchange = () => { if (N.lerValidade(c.value) === undefined) c.classList.add('errado'); };
  }
  const pg = tela.querySelector('.pg');
  if (pg) vigiar(pg, [['.ival', (c) => (N.lerValidade(c.value) === undefined ? ERRO_VALIDADE : ''), 'erro']]);
  // o + redesenha a tela: o recado da validade errada volta junto
  for (const c of tela.querySelectorAll('.ival')) if (N.lerValidade(c.value) === undefined && c !== document.activeElement) recado(c, ERRO_VALIDADE);
};

// ---------- venda concluida ----------
let festejar = false, sacolaAntes = null; // sacolaAntes: para desfazer e voltar a mexer
T.feito = (id) => {
  const o = opDe(id);
  if (!o || o.desfeita) return T.sumiu();
  const entrega = !!o.pedidoId;
  const linhas = N.linhasOperacao(o), ids = [...new Set(o.itens.map((i) => i.produtoId))];
  const n = linhas.reduce((s, l) => s + l.qtd, 0);
  // aberta de novo depois de outra venda, o saldo ja e outro: sem resumo, para nao cobrar errado
  const passou = o.naConta > 0 && dados.operacoes.some((x) => !x.desfeita && x.clienteId === o.clienteId && x.data > o.data);
  // telefone da ficha; na entrega, serve o do pedido
  const zap = passou ? null : [cliente(o.clienteId)?.telefone, dados.pedidos.get(o.pedidoId)?.telefone].find(numeroZap);
  const faisca = (d, cor) => `<path class="faisca" fill="${cor}" d="${d}"/>`;
  const bola = (x, y, r, cor) => `<circle class="faisca" cx="${x}" cy="${y}" r="${r}" fill="${cor}"/>`;
  return h`<div class="feito"><div class="cena">${cru(`<svg viewBox="-20 -18 160 150" aria-hidden="true">${faisca('M-6 20l3 9 9 3-9 3-3 9-3-9-9-3 9-3z', '#fff')}${faisca('M126 6l4 11 11 4-11 4-4 11-4-11-11-4 11-4z', '#fff')}${faisca('M128 78l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z', '#fff')}${bola(12, -4, 4, '#94102f')}${bola(-10, 72, 3, '#94102f')}${bola(108, -6, 2.5, '#94102f')}${bola(60, -10, 4.5, '#ffc62b')}${bola(134, 46, 3.5, '#ffc62b')}<g class="presente">${dentroKit(ids.slice(0, 3).map((i) => comDesenho(produto(i) || { id: i, nome: o.itens.find((x) => x.produtoId === i).nome })))}</g></svg>`)}</div>
  <div class="papel"><h1 class="ok">${I.certo}${entrega ? 'Entrega feita' : 'Venda concluída'}</h1><p class="valor">${reais(N.totalOperacao(o))}</p><p>${plural(n, 'item', 'itens')}${o.clienteNome ? ` para ${o.clienteNome}` : ''}. O estoque já foi atualizado.</p>${Ct.frasefeito(o)}<button class="bt pri cheio" style="margin-top:20px" data-a="${entrega ? 'voltar' : 'novaVenda'}">${entrega ? 'Voltar aos pedidos' : 'Nova venda'}</button>${zap ? h`<a class="bt cheio" style="margin-top:8px" target="_blank" rel="noopener" href="${linkZap(zap, textoResumo(o, Ct.resto(o)))}">${I.zap}Mandar resumo no WhatsApp</a>` : ''}<button class="bt txt cheio" style="margin-top:8px" data-a="desfazerVenda" data-id="${o.id}">Desfazer ${entrega ? 'entrega' : 'venda'}</button></div></div>`;
};
T.feito.depois = () => {
  if (!festejar) return;
  festejar = false;
  tela.querySelectorAll('.faisca').forEach((e, k) => anima(e, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.35)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 60 + k * 22, fill: 'backwards' }));
  anima($('.presente'), [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, fill: 'backwards' });
  anima($('.papel'), [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300 });
  anima($('.ok svg'), [{ transform: 'scale(.2) rotate(-30deg)' }, { transform: 'scale(1.25)', offset: 0.7 }, { transform: 'none' }], { duration: 360, delay: 180, fill: 'backwards' });
};

// ---------- historico, clientes, avisos ----------
function linhaOp(o, soHora, semNome) {
  const v = N.totalOperacao(o), linhas = N.linhasOperacao(o);
  const quando = soHora ? hora(o.data) : dataHora(o.data);
  // venda e o caso comum: so as outras movimentacoes ganham etiqueta
  const selos = [o.motivo !== 'venda' && h`<span class="marca">${N.MOTIVOS[o.motivo].nome}</span>`, o.desfeita && h`<span class="marca ruim">Desfeita</span>`].filter(Boolean);
  const nome = linhas.map((l) => `${l.qtd} ${nomeLinha(l)}`).join(', ');
  const k = o.kits?.[0] && kit(o.kits[0].id);
  const dentroDe = linhas.filter((l) => l.itens).flatMap((l) => l.itens.map((i) => `${i.qtd} ${i.nome}`)).join(', ');
  const mini = k ? miniK(k) : miniDe(o.itens[0]?.produtoId, o.itens[0]?.nome);
  return linha(`data-a="verOp" data-id="${esc(o.id)}"`, mini, h`<span class="${o.desfeita ? 'fora' : ''}">${nome}</span>`,
    h`${[quando, !semNome && o.clienteNome].filter(Boolean).join(' · ')}${dentroDe ? h`<br>Dentro: ${dentroDe}` : ''}`,
    o.motivo === 'venda' && v ? h`<span class="fim ${o.desfeita ? 'fora' : ''}">${reais(v)}</span>` : I.seta, selos.length ? h`<span style="display:block">${selos}</span>` : '');
}
let filtroH = '', limiteH = 50;
function porDia(l) {
  const dias = new Map();
  for (const o of l.slice(0, limiteH)) {
    const k = new Date(o.data).toDateString();
    dias.set(k, [...(dias.get(k) || []), o]);
  }
  return [...dias].map(([k, ops]) => {
    const vendas = l.filter((o) => o.motivo === 'venda' && !o.desfeita && new Date(o.data).toDateString() === k);
    const total = vendas.length > 1 && vendas.reduce((s, o) => s + N.totalOperacao(o), 0); // com uma venda so, a linha ja diz
    return h`<h2 class="topo"><span>${diaNome(ops[0].data)}</span>${total ? h`<small>Total ${reais(total)}</small>` : ''}</h2>${ops.map((o) => linhaOp(o, true))}`;
  });
}
T.historico = () => {
  const l = dados.operacoes.filter((o) => !filtroH || (filtroH === 'venda' ? o.motivo === 'venda' : o.tipo === filtroH));
  return h`<div class="pg">${topo('Histórico')}<div style="margin-top:12px">${seg('filtroH', [['', 'Tudo'], ['venda', 'Vendas'], ['saida', 'Saídas'], ['entrada', 'Entradas']], filtroH)}</div>
  ${l.length ? h`${porDia(l)}${l.length > limiteH ? h`<button class="bt cheio depois" data-a="maisH">Mostrar mais</button>` : ''}` : h`<p class="vazio">Nada por aqui ainda.</p>`}</div>`;
};
let filtroC = '', ordemC = 'total';
const comprasDeTodos = () => new Map(N.painel(produtos(), clientes(), dados.operacoes, { tipo: 'tudo' }).clientes.map((c) => [c.id, c]));
function listaClientes() {
  const compras = comprasDeTodos(), devem = Ct.naListaDeClientes();
  const tempo = ordemC === 'tempo', achados = clientesAchados(filtroC, (c) => c.nome + ' ' + (c.telefone || ''));
  const l = tempo ? haMaisTempo(achados, compras) : achados.sort((a, b) => (compras.get(b.id)?.total || 0) - (compras.get(a.id)?.total || 0));
  if (!l.length) return h`<p class="vazio">${dados.clientes.size ? 'Nenhum cliente encontrado.' : 'Nenhum cliente ainda.'}</p>`;
  return h`${l.map((c) => { const x = compras.get(c.id); return linha(`data-ir="cliente/${esc(c.id)}"`, inicial(c), c.nome, !x?.ultima ? 'Nenhuma compra ainda' : tempo ? `Última compra anotada em ${diaCurto(x.ultima)}` : `Já comprou ${reais(x.total)} · última ${diaCurto(x.ultima)}`, I.seta, devem.get(c.id) || ''); })}`;
}
T.clientes = () => h`<div class="pg"><h1>Clientes</h1>
  ${Ct.faixaClientes()}
  ${dados.clientes.size ? h`<button type="button" class="bt cheio depois" data-ir="repor">${I.gente}Quem chamar para repor</button>
  <div class="ordem" role="group" aria-label="Ordem da lista">${seg('ordemClientes', [['total', 'Quem mais comprou'], ['tempo', 'Há mais tempo sem comprar']], ordemC)}</div>` : ''}
  <div class="busca-linha"><label class="busca">${I.lupa}<input id="busca" type="search" placeholder="Buscar pelo nome" aria-label="Buscar cliente" value="${filtroC}"></label></div>
  <div id="res" style="margin-top:6px">${listaClientes()}</div></div>`;
T.clientes.base = () => h`<button class="bt pri cheio" data-ir="clienteEditar/novo">${I.mais}Nova cliente</button>`;
T.clientes.depois = () => { $('#busca').oninput = (e) => { filtroC = e.target.value; $('#res').innerHTML = listaClientes(); }; };
T.cliente = (id) => {
  const c = cliente(id);
  if (!c) return T.sumiu();
  const ops = dados.operacoes.filter((o) => o.clienteId === id);
  const x = comprasDeTodos().get(id);
  return h`<div class="pg"><div class="topo">${botaoVolta()}</div>${h`<span class="mini inicial pessoa" style="--c:${CORES[soma(c.id) % CORES.length]};display:grid" aria-hidden="true">${c.nome.trim().charAt(0).toUpperCase()}</span>`}<h1>${c.nome}</h1>
  ${c.telefone ? h`<p>${P.formatarTelefone(c.telefone)}${numeroZap(c.telefone) ? '' : h`<br><small>Para chamar no WhatsApp, edite e ponha o telefone com DDD.</small>`}</p>` : ''}${c.obs ? h`<p>${c.obs}</p>` : ''}
  <div class="numeros">${numero('Já comprou', reais(x?.total || 0))}${numero('Compras', x?.compras || 0)}</div>
  ${Ct.ficha(c)}
  <div class="bts depois">${numeroZap(c.telefone) ? h`<a class="bt chamarZap" target="_blank" rel="noopener" href="${linkZap(c.telefone, textoOi(c.nome, Lj.linkDaLoja()))}">${I.zap}Chamar no WhatsApp</a>` : ''}<button class="bt" data-ir="clienteEditar/${id}">Editar cliente</button></div>
  ${Lj.botaoAcesso(c.telefone, c.nome)}
  ${Pd.doCliente(id)}
  <h2>Compras</h2>${ops.length ? ops.map((o) => linhaOp(o, false, true)) : h`<p class="vazio">Nenhuma compra ainda.</p>`}</div>`;
};
// devendo, o botao principal da ficha e o de pagamento: este fica em segundo plano
T.cliente.base = (id) => (cliente(id) ? h`<button class="bt ${Ct.deve(id) ? '' : 'pri'} cheio" data-a="venderPara" data-id="${id}">Nova venda para ${cliente(id).nome.split(' ')[0]}</button>` : '');
T.clienteEditar = (id) => {
  const c = id === 'novo' ? {} : cliente(id);
  if (!c) return T.sumiu();
  return h`<div class="pg">${topo(c.id ? 'Editar cliente' : 'Nova cliente')}<form id="fc" autocomplete="off" novalidate>
  ${campoF('Nome', at({ name: 'nome', maxlength: 80, value: c.nome || '' }))}
  ${campoF('Telefone', at({ name: 'telefone', ...TEL, value: P.formatarTelefone(c.telefone) }))}
  <div class="campo-f"><label>Observação<textarea class="caixa obs" name="obs" maxlength="500">${c.obs || ''}</textarea></label></div>
  ${c.id ? h`<button type="button" class="bt txt cheio depois" data-a="apagarCliente" data-id="${c.id}">Apagar cliente</button>` : ''}</form></div>`;
};
T.clienteEditar.base = (id) => (id === 'novo' || cliente(id) ? h`<button type="submit" form="fc" class="bt pri cheio">Salvar</button>` : '');
T.clienteEditar.depois = (id) => {
  const f = $('#fc');
  if (f) vigiar(f, [['[name=telefone]', (c) => P.dicaTelefone(c.value), 'dica']]);
  if (f) f.onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const nome = v.nome.trim();
    if (!nome) return apontar('[name=nome]', 'Escreva o nome do cliente.');
    const velho = cliente(id);
    const c = { ...velho, id: velho?.id || N.novoId(), nome, telefone: P.formatarTelefone(v.telefone), obs: v.obs.trim() };
    tentar(async () => { await gravar({ clientes: [c] }); avisar('Cliente salvo.'); velho ? voltar() : troca('cliente/' + c.id); });
  };
};
T.avisos = () => {
  const a = N.avisos(produtos());
  const lembrar = Cq.lembrete();
  const item = (p, sub, botao) => h`<div class="it" style="align-items:center"><button type="button" class="rg" style="flex:1 1 11rem;width:auto;border:0;padding:0;min-height:64px" data-ir="produto/${p.id}">${miniP(p)}<span class="info"><b class="t">${p.nome}</b><small>${sub}</small></span></button>${botao}</div>`;
  const faltaPeca = Pd.comProblema(), prazo = Pd.vencidas();
  return h`<div class="pg">${topo('Avisos')}
  ${faltaPeca || prazo ? h`<h2>Pedidos</h2>${faltaPeca ? recadoFalta() : ''}${avisoPrazo(prazo)}` : ''}
  ${a.baixos.length ? h`<h2>Acabando</h2>${a.baixos.map((p) => item(p, N.estoque(p) ? `Só tem ${N.estoque(p)}` : 'Acabou', h`<button class="bt" data-a="entrarCom" data-id="${p.id}">Dar entrada</button>`))}` : ''}
  ${Ct.emAvisos()}
  ${a.vencendo.length ? h`<h2>Validade</h2>${a.vencendo.map((v) => item(v.produto, `${v.dias < 0 ? 'Venceu em' : 'Vence em'} ${validadeNome(v.validade)}, ${pecas(v.qtd)}`, v.dias < 0 ? h`<button class="bt" data-a="tirarSemVender" data-id="${v.produto.id}" data-q="${v.qtd}">Tirar</button>` : h`<button class="bt" data-a="venderProduto" data-id="${v.produto.id}">Vender</button>`))}` : ''}
  ${!a.vencendo.length && !a.baixos.length && !Ct.temParaCobrar() && !faltaPeca && !prazo ? h`<p class="vazio">Tudo certo por aqui.</p>` : ''}
  ${Cp.quantos() ? h`<button class="bt cheio" style="margin-top:18px" data-ir="compras">${I.lista}Abrir a lista de compras</button>` : ''}
  ${lembrar ? h`<button class="aviso" data-ir="${lembrar.ir}">${I.sino}<span>${lembrar.texto}</span><b>Abrir</b></button>` : ''}</div>`;
};
T.mais = () => h`<div class="pg">${topo('Backup e ajuda')}
  ${Cq.faixa()}
  <h2>Backup em arquivo</h2>
  <p>${Cq.ligado() ? 'O backup online já guarda tudo. O arquivo é uma cópia a mais, se você quiser.' : 'Seus dados ficam só neste celular. Guarde uma cópia no Google Drive ou mande para alguém da família pelo WhatsApp.'}</p>
  <p><b>${dados.config.ultimoBackup ? 'Último backup: ' + dataHora(dados.config.ultimoBackup) : Cq.ligado() ? 'Nenhum arquivo feito ainda.' : 'Nenhum backup feito ainda.'}</b></p>
  <div class="pilha"><button class="bt pri" data-a="backup">Fazer backup agora</button>
  <label class="bt">Recuperar de um backup<input type="file" id="arqB" class="oculto"></label>
  ${dados.config.antes ? h`<button class="bt txt" data-a="desfazerRestauro">Desfazer a última recuperação</button>` : ''}</div>
  <h2>Voz sem internet</h2>
  <p>Para falar sem internet, o Android precisa ter o português do Brasil baixado. Na maioria dos celulares fica em <b>Configurações › Sistema › Idiomas › Reconhecimento de voz no dispositivo</b>. O caminho pode mudar conforme o aparelho.</p>
  <p><small>Escanear, buscar, escrever a frase e salvar funcionam sem internet.</small></p>
  <h2>Como usar o aplicativo</h2>
  <p>O botão ? de cada tela explica o que ela faz. ${Tu.ligado() ? 'As explicações também aparecem sozinhas na primeira vez em cada tela.' : ''}</p>
  <div class="pilha" id="tutorialAjuda"><button class="bt" data-a="tutorialDeNovo">Ver o tutorial de novo</button>${Tu.ligado() ? h`<button class="bt txt" data-a="tutorialParar">Não explicar sozinho</button>` : ''}</div>
  <h2>Versão do aplicativo</h2>
  <p>Meu Estoque ${VERSAO}</p>
  <div class="pilha"><button class="bt" data-a="novidades">Ver as novidades</button></div></div>`;
T.mais.depois = () => {
  $('#arqB').onchange = async (e) => {
    const a = e.target.files[0];
    e.target.value = '';
    if (!a) return;
    let b;
    try { b = N.validarBackup(JSON.parse(await a.text())); } catch (x) { return avisar(x instanceof SyntaxError ? 'Este arquivo não é um backup do Meu Estoque.' : x.message); }
    if (!(await perguntar('Recuperar este backup?', `Ele é de ${dataHora(b.data)} e tem ${b.produtos.length} ${b.produtos.length === 1 ? 'produto' : 'produtos'} e ${b.clientes.length} ${b.clientes.length === 1 ? 'cliente' : 'clientes'}. O que está no aplicativo agora será trocado por ele.`, 'Recuperar'))) return;
    tentar(async () => {
      await restaurar(b, { antes: await exportar() });
      await trocouTudo();
      avisar('Backup recuperado.');
      desenhar();
    });
  };
};

// outros dados no lugar dos de antes: fotos e venda pela metade eram dos antigos
async function trocouTudo() { await carregarFotos(); rasc = VAZIO(); guardarRasc(); }

// ---------- acoes ----------
// espera ela voltar do "compartilhar": pela resposta do Android, ou pela tela que reapareceu sem resposta
let backupFora = null;
function voltaDoBackup(mandar) {
  return new Promise((ok, erro) => {
    const inicio = Date.now();
    let saiu = false, acabou = false, relogio;
    const fim = (f, v) => { if (acabou) return; acabou = true; clearTimeout(relogio); document.removeEventListener('visibilitychange', olhar); backupFora = null; f(v); };
    const olhar = () => {
      clearTimeout(relogio);
      if (document.visibilityState === 'hidden') saiu = true;
      else if (saiu) relogio = setTimeout(() => fim(ok), 2000);
    };
    document.addEventListener('visibilitychange', olhar);
    backupFora = () => { if (Date.now() - inicio > 2000) fim(ok); }; // dois toques seguidos nao contam
    mandar().then(() => fim(ok), (e) => fim(erro, e));
  });
}
let ocupado = false;
async function tentar(f) {
  if (ocupado) return;
  ocupado = true;
  try { await f(); } catch (e) { console.error(e); avisar(e.message || 'Algo deu errado. Nada foi salvo.'); } finally { ocupado = false; }
}
async function comecar(p, motivo) {
  if (rasc.itens.length && rasc.motivo !== motivo) {
    if (!(await apagarAberto())) return;
    rasc = VAZIO();
  }
  if (!rasc.itens.length) { if (!vendaEmAndamento()) esquecerCliente(); rasc.perguntarTipo = false; mudarMotivo(motivo); }
  if (p) porEscolha(p);
  vai('movimento');
}
// escaneou dentro de uma venda ou movimentacao: poe na lista; codigo novo abre o cadastro
async function lancarCodigo(c) {
  voltaSacola = true;
  const p = await produtoDoCodigo(c);
  if (!p) {
    if (rota() !== 'novo') voltaSacola = false;
    return false;
  }
  voltaSacola = false;
  porItem(p);
  desenhar(true);
  anima($('.sacola-bar'), [{ transform: 'none' }, { transform: 'translateY(-8px)', offset: 0.45 }, { transform: 'none' }], { duration: 240 });
  avisar(`${p.nome} adicionado.`, 'Desfazer', () => { tirarUm('produtoId', p.id); desenhar(true); });
  return p;
}
const A = {
  voltar: () => sair(voltar),
  ajuda: () => Tu.ajuda(),
  tutorialDeNovo: () => Tu.deNovo(),
  tutorialParar: () => { Tu.parar(); desenhar(true); avisar('Agora só explica quando você tocar no ?.'); },
  ordemClientes: ({ c }) => { ordemC = c; desenhar(true); },
  async custoCompra(d) {
    const p = produto(d.id), k = Number(d.k), l = N.lotesEmOrdem(p)[k];
    if (!l) return;
    const visto = { custo: N.custoLote(l, p), validade: l.validade, data: l.data, qtd: l.qtd };
    const v = await folha(h`<h2>Quanto custou cada uma?</h2><p>${pecas(l.qtd)} de ${p.nome}. Vendas já feitas não mudam.</p><form autocomplete="off" novalidate><input class="caixa" name="c" ${cru(at(DIN))} value="${N.dinheiroCampo(N.custoLote(l, p))}" aria-label="Quanto custou cada uma"><div class="pilha"><button class="bt pri">Salvar</button></div></form>`,
      (el, fim) => { $('form', el).onsubmit = (e) => { e.preventDefault(); const c = N.lerDinheiro(e.target.c.value); if (c == null) return avisar('Escreva quanto custou.'); fim(String(c)); }; });
    if (v == null || Number(v) === visto.custo) return;
    tentar(async () => {
      await gravar({ produtos: [N.corrigirCompra(produto(d.id), k, Number(v), dados.operacoes, visto)] });
      desenhar(true);
      avisar('Custo corrigido.');
    });
  },
  verReservados: () => { Pd.abrirReservados(); vai('pedidos'); },
  async por(d, botao) {
    const k = kit(d.id), p = k || produto(d.id);
    if (!p) return;
    const cel = botao.closest('.celula,.largo-na-sacola,.largo,.it');
    const efeito = voar(cel?.querySelector('.campo>img:not([hidden]),.campo>svg'));
    // na venda a sacola e do Vender; na tela de tirar sem vender o motivo ja esta escolhido
    if (rota() === 'inicio' && !(await garantirVenda())) return;
    porEscolha(p);
    desenhar(true);
    efeito();
  },
  tirar1: (d) => { tirarUm(kit(d.id) ? 'kitId' : 'produtoId', d.id); desenhar(true); },
  tipoV: (d) => porTipo(filtroV, d),
  tipoP: (d) => { if (!d.c || d.t) filtroP.m = ''; return porTipo(filtroP, d); },
  todasMarcasP: () => { filtroP.m = ''; desenhar(true); },
  async escanearVenda() {
    if (!(await garantirVenda())) return;
    await escanearSeguido(lancarCodigo);
  },
  async buscarCodigo() {
    const c = await lerCodigo();
    const p = c && (await produtoDoCodigo(c));
    if (p) vai('produto/' + p.id);
  },
  venderKit: (d) => comecar(kit(d.id), 'venda'),
  venderProduto: (d) => comecar(produto(d.id), 'venda'),
  entrarCom: (d) => comecar(produto(d.id), 'compra'),
  novaEntrada: () => comecar(null, 'compra'),
  async tirarSemVender(d) {
    if (rasc.itens.length && !SEM_VENDA.includes(rasc.motivo)) {
      if (!(await apagarAberto())) return;
      rasc = VAZIO();
    }
    if (!rasc.itens.length) { rasc.perguntarTipo = false; mudarMotivo(''); }
    filtroS = '';
    if (d.id && !qtdDe('produtoId', d.id)) porItem(produto(d.id), Number(d.q) || 1);
    vai('movimento');
  },
  novoKitVenda: async () => { if (await garantirVenda()) montarKit(); },
  async itemKit() {
    if (!dados.kits.size) return montarKit();
    const v = await folha(h`<h2>Qual kit?</h2>${kits().map((k) => linhaKit(k, `data-v="${esc(k.id)}"`))}<div class="pilha"><button class="bt" data-v="novo">Montar novo kit</button></div>`);
    if (v === 'novo') montarKit();
    else if (v) { porKit(kit(v)); desenhar(true); avisar(`${kit(v).nome} adicionado.`); }
  },
  itemSeparar(d) {
    const comValor = ['venda', 'devolucao_cliente'].includes(rasc.motivo);
    separarKit(rasc.itens[d.k]);
    desenhar(true);
    avisar('Produtos do kit separados.' + (comValor ? ' O preço voltou ao normal de cada um.' : ''));
  },
  guardarKit() {
    rascKit = { ...novoRascKit('novo'), daSacola: true };
    for (const i of rasc.itens) {
      if (i.kitId) for (const x of dentro(kit(i.kitId))) juntarNoKit(produto(x.produtoId), x.qtd * i.qtd);
      else if (produto(i.produtoId)) juntarNoKit(produto(i.produtoId), i.qtd);
    }
    vai('kitEditar/novo');
  },
  async kitScan() {
    await escanearSeguido(async (c) => {
      if (!rascKit) return false;
      voltaKit = true; // se ela for cadastrar o produto, volta para este kit
      const p = await produtoDoCodigo(c);
      if (!p) { if (rota() !== 'novo') voltaKit = false; return false; }
      voltaKit = false;
      juntarNoKit(p);
      desenhar(true);
      avisar(`${p.nome} no kit.`);
      return p;
    });
  },
  async kitMaisScan(d) {
    rascKit = novoRascKit(d.id);
    vai('kitEditar/' + d.id);
    // espera a tela do kit abrir antes de ligar o leitor
    await new Promise((ok) => setTimeout(ok, 60));
    await A.kitScan();
  },
  async kitNome() { const p = await escolherProduto('Qual produto?'); if (p && rascKit) { juntarNoKit(p); desenhar(true); } },
  kitTirar(d) {
    const r = rascKit, [i] = r.itens.splice(d.k, 1);
    desenhar(true);
    avisar(`${produto(i.produtoId).nome} saiu do kit.`, 'Desfazer', () => { if (rascKit !== r) return; r.itens.splice(Number(d.k), 0, i); desenhar(true); });
  },
  kitQtd: (d) => { const i = rascKit.itens[d.k]; i.qtd = Math.max(1, i.qtd + Number(d.d)); desenhar(true); },
  async apagarKit(d) {
    const k = kit(d.id);
    if (!(await perguntar('Apagar este kit?', `“${k.nome}” sai da lista. Os produtos continuam no estoque e o histórico continua.`, 'Apagar', 'Voltar', 'perigo'))) return;
    tentar(async () => { await gravar({ apagarKits: [k.id] }); limparRasc(); avisar('Kit apagado.'); troca('produtos'); });
  },
  async venderPara(d) {
    if (rasc.itens.length && !(await apagarAberto())) return;
    rasc = VAZIO(); rasc.clienteId = d.id; guardarRasc();
    filtroV.t = '';
    vai('inicio');
    avisar(`Toque nos produtos. A venda é para ${cliente(d.id).nome}.`);
  },
  novaVenda: () => troca('inicio'),
  escolherMais: () => { if (history.state?.de === 'inicio') history.back(); else vai('inicio'); },
  per: (d) => { visao.tipo = d.c; desenhar(true); },
  passoMes(d) {
    const { ref } = refVisao(), n = Number(d.d);
    visao.ref = visao.tipo === 'ano' ? new Date(ref.getFullYear() + n, ref.getMonth(), 1) : new Date(ref.getFullYear(), ref.getMonth() + n, 1);
    desenhar(true);
  },
  barraMes(d) {
    const [a, m] = d.c.split('-').map(Number);
    visao.tipo = 'mes';
    visao.ref = new Date(a, m, 1);
    desenhar(true);
  },
  ordem: (d) => { visao.ordem = d.c; desenhar(true); },
  todos: (d) => { visao[d.c] = !visao[d.c]; desenhar(true); },
  async faltaValor() {
    const r = N.resumo(produtos(), []), l = [...new Set([...r.semCusto, ...r.semPreco])];
    const id = await folha(h`<h2>Falta preço</h2><p>Toque no produto e preencha o que falta.</p>
      ${l.map((p) => linha(`data-v="${esc(p.id)}"`, miniP(p), p.nome, !r.semCusto.includes(p) ? 'Sem preço de venda' : p.preco != null ? 'Sem preço de custo' : 'Sem preço de custo e de venda'))}
      <div class="pilha"><button class="bt" data-v="">Fechar</button></div>`);
    if (id) vai('editar/' + id);
  },
  async faltam(d) {
    const custo = d.c === 'semCusto';
    const id = await folha(h`<h2>${custo ? 'Produtos sem custo' : 'Vendidos sem preço'}</h2>
      <p>${custo ? 'Toque no produto e preencha “Quanto custou”.' : 'Para corrigir a conta, desfaça a venda no Histórico e registre de novo com o preço. Toque no produto para guardar o preço para as próximas.'}</p>
      ${painelVisao()[d.c].produtos.map((x) => (produto(x.id) ? linhaProduto(produto(x.id), `data-v="${esc(x.id)}"`) : linha('', miniDe(x.id, x.nome), x.nome, 'Produto apagado', '')))}
      <div class="pilha"><button class="bt" data-v="">Fechar</button></div>`);
    if (id) vai('editar/' + id);
  },
  filtroH: (d) => { filtroH = d.c; limiteH = 50; desenhar(true); },
  maisH: () => { limiteH += 50; desenhar(true); },
  tipo: (d) => { rasc.perguntarTipo = false; delete rasc.guardar; mudarMotivo(d.t); desenhar(true); scrollTo(0, 0); },
  quem(d) {
    if (rasc.clienteId === d.id) rasc.clienteId = null;
    else rasc.clienteId = d.id;
    rasc.clienteNovo = null;
    guardarRasc();
    desenhar(true);
  },
  semCliente() { esquecerCliente(); guardarRasc(); desenhar(true); },
  async outraCliente() { if (await escolherCliente()) desenhar(true); },
  async cliente() {
    const cn = rasc.clienteNovo;
    if (cn?.opcoes?.length) {
      const v = await folha(h`<h2>Qual cliente é?</h2><p>Você disse: “${cn.nome}”</p>${cn.opcoes.filter(cliente).map((id) => linha(`data-v="${esc(id)}"`, inicial(cliente(id)), cliente(id).nome, ''))}<div class="pilha"><button class="bt" data-v="novo">Cadastrar “${cn.nome}” como novo</button><button class="bt" data-v="outro">Procurar outro</button></div>`);
      if (!v) return;
      if (v === 'novo') cn.opcoes = [];
      else if (v === 'outro') { if (!(await escolherCliente())) return; } else { rasc.clienteId = v; rasc.clienteNovo = null; }
      guardarRasc();
    } else {
      const v = await folha(h`<h2>Cliente</h2><div class="pilha"><button class="bt pri" data-v="t">Trocar cliente</button><button class="bt" data-v="s">Deixar sem cliente</button></div>`);
      if (!v) return;
      if (v === 's') { rasc.clienteId = rasc.clienteNovo = null; guardarRasc(); return desenhar(true); }
      if (!(await escolherCliente())) return;
    }
    desenhar(true);
  },
  async itemScan() {
    await escanearSeguido(async (c) => {
      if (!comCodigo(c).length && rasc.motivo === 'compra') { // caixa que chegou: anota e segue lendo
        let n = novos.find((x) => x.codigo === c);
        if (n) n.qtd++; else novos.push(n = { codigo: c, qtd: 1 });
        guardarNovos();
        desenhar(true);
        const recado = `Produto novo anotado: ${plural(n.qtd, 'unidade', 'unidades')}.`;
        avisar(recado);
        return { recado };
      }
      if (!comCodigo(c).length) {
        rasc.itens.push({ produtoId: null, qtd: 1, valor: null, frase: 'código ' + c, codigo: c, opcoes: [] });
        guardarRasc();
        desenhar(true);
        avisar('Produto ainda não cadastrado. Toque em Cadastrar ou Procurar.');
        return false;
      }
      return lancarCodigo(c);
    });
  },
  async itemNome() { const p = await escolherProduto('Qual produto?', true); if (p) { porEscolha(p); desenhar(true); } },
  itemTirar: (d) => { tirarItem(Number(d.k)); desenhar(true); },
  qtd(d) {
    const i = rasc.itens[d.k], n = i.qtd + Number(d.d);
    if (n < 1) tirarItem(Number(d.k)); // com Desfazer no aviso
    else i.qtd = n;
    guardarRasc();
    desenhar(true);
    if (Number(d.d) > 0) anima($('#base .total strong'), [{ transform: 'none' }, { transform: 'scale(1.1)', offset: 0.4 }, { transform: 'none' }], { duration: 220 });
  },
  async itemEscolher(d, veioDaBusca) {
    const i = rasc.itens[d.k], p = produto(d.id), k = kit(d.id);
    const apelidos = (x) => [...new Set([...(x.apelidos || []), i.frase.toLowerCase()])].slice(-8);
    if (k) {
      if (veioDaBusca === true && i.frase && !i.opcoes?.length) await gravar({ kits: [{ ...k, apelidos: apelidos(k) }] });
      rasc.itens[d.k] = { kitId: k.id, qtd: i.qtd, valor: i.valorDito ? i.valor : valorKit(k), valorDito: i.valorDito };
      separarNaCompra();
      guardarRasc();
      return desenhar(true);
    }
    // aprende: na proxima vez que ela falar assim, ja reconhece (ou guarda o codigo novo)
    if (i.codigo) await gravar({ produtos: [{ ...p, codigos: [...new Set([...(p.codigos || []), i.codigo])] }] });
    else if (veioDaBusca === true && i.frase && !i.opcoes?.length) await gravar({ produtos: [{ ...p, apelidos: apelidos(p) }] });
    Object.assign(i, { produtoId: p.id, valor: i.valor ?? valorPadrao(p), frase: null, opcoes: null, codigo: null });
    guardarRasc();
    desenhar(true);
  },
  novoQtd(d) { const n = novos.find((x) => x.codigo === d.c); if (!n) return; n.qtd = Math.max(1, n.qtd + Number(d.d)); guardarNovos(); desenhar(true); },
  cadastrarOutro() { outroPedido = true; delete rolagem.novo; troca('novo'); },
  novoCadastrar(d) { prefill = ''; voltaNovo = d.c; vai('novo/' + encodeURIComponent(d.c)); },
  async novoSomar(d) {
    const n = novos.find((x) => x.codigo === d.c), p = n && (await produtoDoCodigo(n.codigo));
    if (!p || !novos.includes(n)) return;
    tirarNovo(n.codigo);
    porItem(p, n.qtd);
    desenhar(true);
  },
  async novoProcurar(d) {
    const p = await escolherProduto('Qual produto?'), n = novos.find((x) => x.codigo === d.c);
    if (!p || !n) return;
    tentar(async () => {
      await gravar({ produtos: [{ ...p, codigos: [...new Set([...(p.codigos || []), n.codigo])] }] });
      tirarNovo(n.codigo);
      porItem(p, n.qtd);
      desenhar(true);
    });
  },
  novoTirar(d) {
    const antes = novos;
    tirarNovo(d.c);
    desenhar(true);
    avisar('Código removido.', 'Desfazer', () => { const n = antes.find((x) => x.codigo === d.c); if (!novos.some((x) => x.codigo === d.c)) novos.push(n); guardarNovos(); desenhar(true); });
  },
  async juntarTipos() {
    const g = repetidos()[0];
    if (!g) return;
    const v = await folha(h`<h2>${listaE(g.nomes)} são o mesmo tipo?</h2><p>Se juntar, ${plural(g.quantos, 'produto fica', 'produtos ficam')} em “${g.destino}”. Nada mais muda neles.</p><div class="pilha"><button class="bt pri" data-v="sim">Juntar em “${g.destino}”</button><button class="bt" data-v="nao">São diferentes</button></div>`);
    if (!v) return;
    tentar(async () => {
      if (v === 'nao') { await gravar({ config: { tiposSeparados: [...(dados.config.tiposSeparados || []), g.chave] } }); return desenhar(true); }
      const mudados = Tp.juntarTipos(produtos(), g), antes = mudados.map((p) => ({ id: p.id, categoria: produto(p.id).categoria }));
      await gravar({ produtos: mudados });
      desenhar(true);
      avisar(`Tudo junto em ${g.destino}.`, 'Desfazer', () => tentar(async () => { await gravar({ produtos: Tp.desfazerJuncao(antes, dados.produtos) }); desenhar(true); }));
    });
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
    if (rasc.itens.length && !(await apagarAberto())) return;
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
    rasc.guardar = r.guardar;
    separarNaCompra();
    guardarRasc();
    fraseAtual = '';
    troca('movimento');
    // "separa um creme": vai direto para Guardar pedido; se falta dizer o produto, fica na sacola
    if (r.guardar && rasc.itens.every((i) => i.kitId || produto(i.produtoId))) vai('guardar');
  },
  foiVenda: () => { delete rasc.guardar; guardarRasc(); desenhar(true); },
  confirmar: () => tentar(async () => {
    if (rasc.perguntarTipo) return apontar('.escolha', 'Escolha se é entrada ou saída.');
    const semValidade = [...tela.querySelectorAll('.ival')].find((c) => N.lerValidade(c.value) === undefined);
    if (semValidade) return apontar(`.ival[data-k="${semValidade.dataset.k}"]`, ERRO_VALIDADE);
    limparRasc();
    if (!rasc.itens.length) return desenhar(true);
    if (!rasc.motivo) return apontar('.motivos', 'Escolha o motivo.');
    if (rasc.itens.some((i) => !i.kitId && !produto(i.produtoId))) return apontar('.item-falta', 'Falta dizer qual é o produto marcado.');
    if (rasc.clienteNovo?.opcoes?.length) return apontar('.escolheCliente', 'Escolha qual é o cliente.');
    const { itens, kits: vendidos } = N.abrirKits(rasc.itens, kit, produto);
    const g = { produtos: [], operacoes: [], clientes: [] };
    const mudados = new Map();
    const pegar = (id) => mudados.get(id) || produto(id);
    const juntar = (r) => { r.produtos.forEach((p) => mudados.set(p.id, p)); g.operacoes.push(r.operacao); };
    const antesDisto = new Map(itens.map((i) => [i.produtoId, produto(i.produtoId)]));
    if (rasc.tipo === 'saida') {
      const reservado = P.reservas(pedidos()), presas = P.emFalta(itens, reservado, produto).filter((x) => reservado.get(x.produto.id));
      if (presas.length) {
        const texto = presas.map((x) => `${x.produto.nome} está guardado para ${deQuem(x.produto.id).map((y) => y.pedido.nome).join(' e ')}.`).join(' ');
        if (!(await perguntar('Peça reservada', `${texto} Se continuar, vai faltar para entregar.`, 'Continuar mesmo assim'))) return;
      }
      const f = N.faltas(itens, produto);
      if (f.length) {
        const ok = await perguntar('O estoque não bate', f.map((x) => `${x.produto.nome}: o aplicativo diz ${x.tem}, mas você está tirando ${x.qtd}.`).join(' ') + ' Se você tem as peças em mãos, pode acertar o estoque e continuar.', 'Acertar e continuar');
        if (!ok) return;
        juntar(N.aplicar({ motivo: 'ajuste_mais', data: new Date(Date.now() - 1).toISOString(), itens: f.map((x) => ({ produtoId: x.produto.id, qtd: x.falta })) }, pegar, dados.operacoes));
      }
    }
    let c = cliente(rasc.clienteId);
    if (rasc.clienteNovo) { c = { id: N.novoId(), nome: rasc.clienteNovo.nome, telefone: '', obs: '' }; g.clientes.push(c); }
    juntar(N.aplicar({ motivo: rasc.motivo, cliente: c, itens, kits: vendidos }, pegar, dados.operacoes));
    g.produtos = [...mudados.values()];
    const naConta = await Ct.antesDeGravar(g, c);
    if (!naConta) return;
    c = naConta.cliente;
    await gravar(g);
    const op = g.operacoes.at(-1), venda = rasc.motivo === 'venda';
    const nome = { venda: 'Venda salva.', compra: 'Entrada salva.' }[rasc.motivo] || 'Movimentação salva.';
    sacolaAntes = venda ? { id: op.id, rasc: JSON.stringify({ ...rasc, clienteId: c?.id || null, clienteNovo: null }) } : null;
    rasc = VAZIO();
    guardarRasc();
    if (naConta.fiado) Ct.salvouFiado();
    if (venda) { // a proxima venda comeca com tudo a vista
      Object.assign(filtroV, { t: '', c: '', kits: false });
      rolagem = { ...rolagem, inicio: 0 };
      festejar = true; troca('feito/' + op.id);
      return;
    }
    troca('produtos');
    const recado = semDono().length && op.motivo === 'compra' ? `${nome} ${plural(semDono().length, 'produto novo ficou', 'produtos novos ficaram')} para cadastrar.` : nome + (naConta.recado || '');
    const contar = (extra = '') => avisar(recado + extra, 'Desfazer', () => desfazerOp(op.id));
    // o primeiro custo do produto nao pergunta nada; a entrada ja esta salva
    const mudou = op.motivo !== 'compra' ? [] : g.produtos.map((p) => ({ p, antes: antesDisto.get(p.id).custo, tinha: N.estoque(antesDisto.get(p.id)) }))
      .filter(({ p, antes }) => antes != null && p.custo != null && p.custo !== antes && p.preco != null);
    if (mudou.length) custoMudou(mudou).then(contar); else contar();
  }),
  async desfazerVenda(d) {
    const ped = opDe(d.id)?.pedidoId;
    if (!(await perguntar('Desfazer?', (ped ? 'As peças voltam para o estoque e continuam guardadas para o pedido.' : 'As peças voltam para o estoque.') + Ct.textoDesfazer(opDe(d.id)), 'Desfazer', 'Voltar', 'perigo'))) return;
    const volta = sacolaAntes?.id === d.id ? sacolaAntes.rasc : null;
    await desfazerOp(d.id, () => {
      if (ped) { if (rota() === 'feito') troca('pedido/' + ped); else desenhar(true); return; }
      if (volta && !rasc.itens.length) { rasc = JSON.parse(volta); guardarRasc(); troca('movimento'); } else troca('inicio');
    });
  },
  async verOp(d) {
    const o = dados.operacoes.find((x) => x.id === d.id), v = N.totalOperacao(o);
    const r = await folha(h`<h2>${N.MOTIVOS[o.motivo].nome}</h2><p>${dataHora(o.data)}${o.clienteNome ? ' · ' + o.clienteNome : ''}${o.pedidoId ? ' · entrega de pedido' : ''}</p>
      <div class="conta depois">${N.linhasOperacao(o).map((i) => h`<div><span><b>${nomeLinha(i)}</b><br><small>${i.qtd}${i.valor != null ? ' × ' + reais(i.valor) : ' un.'}</small>${i.itens ? h`<br><small>Dentro: ${i.itens.map((x) => `${x.qtd} ${x.nome}`).join(', ')}</small>` : ''}</span>${i.valor != null ? h`<b>${reais(i.valor * i.qtd)}</b>` : ''}</div>`)}${v ? h`<div class="fim"><span>Total</span><b>${reais(v)}</b></div>` : ''}</div>
      ${o.desfeita ? '' : Ct.noDetalhe(o)}
      <div class="pilha">${o.desfeita ? h`<p>Desfeita em ${dataHora(o.desfeita)}.</p>` : h`<button class="bt perigo" data-v="d">Desfazer esta movimentação</button>`}<button class="bt" data-v="">Fechar</button></div>`);
    if (r !== 'd' || !(await perguntar('Desfazer?', (o.pedidoId ? 'As peças voltam para o estoque e continuam guardadas para o pedido.' : o.tipo === 'saida' ? 'As peças voltam para o estoque.' : 'As peças que entraram serão retiradas do estoque.') + Ct.textoDesfazer(o), 'Desfazer', 'Voltar', 'perigo'))) return;
    desfazerOp(o.id);
  },
  async acertar(d) {
    const p = produto(d.id), tem = N.estoque(p);
    const v = await folha(h`<h2>Quantos você tem de verdade?</h2><p>O aplicativo diz ${tem}.</p><form><input class="caixa" name="q" type="number" inputmode="numeric" min="0" step="1" required value="${tem}" aria-label="Quantidade contada"><div class="pilha"><button class="bt pri">Salvar</button></div></form>`,
      (el, fim) => { $('form', el).onsubmit = (e) => { e.preventDefault(); fim(e.target.q.value); }; });
    if (v == null) return;
    const dif = Math.max(0, parseInt(v) || 0) - tem;
    if (!dif) return;
    tentar(async () => {
      const r = N.aplicar({ motivo: dif > 0 ? 'ajuste_mais' : 'ajuste_menos', itens: [{ produtoId: p.id, qtd: Math.abs(dif) }] }, produto, dados.operacoes);
      await gravar({ produtos: r.produtos, operacoes: [r.operacao] });
      desenhar(true);
      const falta = P.conflitos(pedidos(), produto).some((x) => x.id === p.id);
      avisar(falta ? 'Quantidade corrigida. Agora falta peça para um pedido reservado.' : 'Quantidade corrigida.', 'Desfazer', () => desfazerOp(r.operacao.id));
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
    const p = produto(d.id), donos = deQuem(d.id);
    if (donos.length) return avisar(`Está guardado para ${donos.map((x) => x.pedido.nome).join(' e ')}. Entregue ou cancele a reserva antes de apagar.`);
    const nos = kits().filter((k) => k.itens.some((i) => i.produtoId === p.id));
    const mudados = nos.map((k) => ({ ...k, itens: k.itens.filter((i) => i.produtoId !== p.id) }));
    const vazios = mudados.filter((k) => !k.itens.length);
    const juntos = (l) => l.map((k) => `“${k.nome}”`).join(', ').replace(/, ([^,]*)$/, ' e $1');
    const aviso = (nos.length ? ` Ele sai também ${nos.length === 1 ? 'do kit' : 'dos kits'} ${juntos(nos)}.` : '')
      + (vazios.length ? ` ${vazios.length === 1 ? 'O kit' : 'Os kits'} ${juntos(vazios)} ${vazios.length === 1 ? 'fica vazio e será apagado' : 'ficam vazios e serão apagados'}.` : '');
    if (!(await perguntar('Apagar este produto?', `“${p.nome}” sai da lista${N.estoque(p) ? `, com ${pecas(N.estoque(p))} no estoque` : ''}. O histórico continua, mas não dá para recuperar o produto.${aviso}`, 'Apagar', 'Voltar', 'perigo'))) return;
    tentar(async () => {
      await gravar({ apagarProdutos: [p.id], kits: mudados.filter((k) => k.itens.length), apagarKits: vazios.map((k) => k.id) });
      fotos.delete(p.id);
      rasc.itens = rasc.itens.filter((i) => i.produtoId !== p.id);
      limparRasc();
      for (const i of rasc.itens) if (i.kitId && !i.valorDito) i.valor = valorKit(kit(i.kitId));
      guardarRasc();
      avisar('Produto apagado.');
      troca('produtos');
    });
  },
  async apagarCliente(d) {
    const devendo = Ct.naoApaga(d.id);
    if (devendo) return avisar(devendo);
    if (!(await perguntar('Apagar este cliente?', 'As vendas feitas continuam no histórico.', 'Apagar', 'Voltar', 'perigo'))) return;
    tentar(async () => { await gravar({ apagarClientes: [d.id] }); if (rasc.clienteId === d.id) rasc.clienteId = null; guardarRasc(); avisar('Cliente apagado.'); troca('clientes'); });
  },
  async backup() {
    if (backupFora) return backupFora(); // ela esta vendo o botao: a lista de aplicativos ja fechou
    const d = new Date(), anotar = () => tentar(async () => { await gravar({ config: { ultimoBackup: d.toISOString() } }); desenhar(true); });
    let mandar;
    await tentar(async () => {
      const dia = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
      mandar = await nativo.guardarArquivo(`meu-estoque-${dia}.json`, JSON.stringify(await exportar()));
    });
    if (mandar === false) return anotar(); // no navegador o arquivo ja foi baixado
    if (!mandar) return;
    // fora do tentar(): se o Android nunca responder, o resto do aplicativo continua salvando
    try { await voltaDoBackup(mandar); } catch (e) { console.error(e); return avisar(e.message || 'Algo deu errado. Nada foi salvo.'); }
    // abrir o "compartilhar" nao quer dizer que ela mandou: so ela sabe
    if (await perguntar('O arquivo foi mesmo para o Drive ou WhatsApp?', 'Se não foi, o aplicativo continua lembrando você.', 'Sim, mandei', 'Não mandei')) await anotar();
  },
  novidades: () => { folhaNovidades(NOVIDADES, 'O que mudou'); },
  async desfazerRestauro() {
    if (!(await perguntar('Voltar ao que era antes?', 'Os dados de antes da recuperação voltam, e os de agora serão trocados.', 'Voltar ao que era'))) return;
    tentar(async () => { await restaurar(dados.config.antes); await gravar({ config: { antes: null } }); await trocouTudo(); avisar('Pronto, voltou ao que era antes.'); desenhar(); });
  },
};
// o que muda no ganho com o custo novo
function fraseGanho(preco, antes, agora) {
  const a = preco - antes, b = preco - agora;
  if (a >= 0 && b >= 0) return `o ganho ${b < a ? 'cai' : 'sobe'} de ${reais(a)} para ${reais(b)} em cada peça nova.`;
  if (a < 0 && b < 0) return `o prejuízo ${b < a ? 'aumenta' : 'diminui'} de ${reais(-a)} para ${reais(-b)} em cada peça nova.`;
  return b < 0 ? `você passa a ter prejuízo de ${reais(-b)} em cada peça nova.` : `o prejuízo vira ganho de ${reais(b)} em cada peça nova.`;
}
// uma folha so, com um preco por produto. Devolve o que acrescentar ao aviso
async function custoMudou(lista) {
  const v = await folha(h`<h2>O custo mudou</h2><form autocomplete="off" novalidate>${lista.map(({ p, antes, tinha }, k) => h`<p class="depois"><b>${p.nome}</b>: antes ${reais(antes)}, agora ${reais(p.custo)}. Você vende por ${reais(p.preco)}: ${fraseGanho(p.preco, antes, p.custo)}${tinha ? ' As que já estavam aqui continuam com o custo antigo.' : ''}</p>
    ${campoF('Preço de venda', at({ name: 'p' + k, ...DIN, value: N.dinheiroCampo(p.preco), 'aria-label': 'Preço de venda de ' + p.nome }))}`)}
    <div class="pilha"><button class="bt pri">Salvar preço novo</button><button type="button" class="bt" data-v="">Deixar como está</button></div></form>`,
  (el, fim) => { $('form', el).onsubmit = (e) => { e.preventDefault(); fim(lista.map((_, k) => N.lerDinheiro(e.target.elements['p' + k].value))); }; });
  // campo vazio deixa o preco como esta
  const novos = !v ? [] : lista.flatMap(({ p }, k) => (v[k] != null && v[k] !== p.preco && produto(p.id) ? [{ ...produto(p.id), preco: v[k] }] : []));
  if (!novos.length) return '';
  let salvou = '';
  await tentar(async () => { await gravar({ produtos: novos }); desenhar(true); salvou = novos.length === 1 ? ' Preço novo salvo.' : ' Preços novos salvos.'; });
  return salvou;
}
function desfazerOp(id, depois) {
  return tentar(async () => {
    const o = opDe(id), ped = dados.pedidos.get(o.pedidoId);
    // venda que veio de um pedido: o pedido volta para os reservados
    let x;
    try { x = ped?.estado === 'entregue' && ped.operacaoId === id ? P.desfazerEntrega(ped, o, produto) : N.desfazer(o, produto, dados.operacoes); } catch (e) {
      if (!e.explicar) throw e;
      folha(h`<h2>Não dá para desfazer</h2><p>${e.message}</p><div class="pilha"><button class="bt pri" data-v="">Entendi</button></div>`);
      return;
    }
    await gravar({ produtos: x.produtos, operacoes: [x.operacao, ...x.ajustadas], pedidos: x.pedido ? [x.pedido] : [], clientes: Ct.aoDesfazer(o) });
    if (depois) depois(); else desenhar(true);
    avisar('Movimentação desfeita.');
  });
}

const Pd = ligarPedidos({
  T, A, I, h, cru, esc, tela, reais, plural, produto, kit, cliente, miniP, miniK, miniDe, conteudoKit, dataHora, diaNome, hora, loja: () => Lj, avisar, perguntar, folha, tentar, vai, troca, chip, chipOk, campoF, at, passo,
  quemChips, apontar, garantirVenda, voltar, desenhar, rasc: () => rasc, contas: () => Ct,
  esvaziar: () => { rasc = VAZIO(); guardarRasc(); },
  festejar: (id) => { sacolaAntes = null; festejar = true; troca('feito/' + id); },
});

const Lj = ligarLoja({ T, A, I, h, cru, tela, reais, miniP, miniK, avisar, perguntar, folha, tentar, desenhar, vai, campoF, at, apontar, porNome, diaNome, hora });

const Cp = ligarCompras({ T, A, I, h, cru, esc, tela, reais, plural, produto, kit, produtos, pedidos, operacoes: () => dados.operacoes, miniP, passo, chip, topo, avisar, desenhar, tentar, gravar, vai, N });
ligarClientes({ T, A, I, h, cliente, clientes, produtos, operacoes: () => dados.operacoes, inicial, diaCurto, topo, tentar, gravar, desenhar, rota });
const Ti = ligarTipos({ T, A, I, h, $, esc, dados, produtos, linha, miniP, plural, topo, folha, tentar, gravar, desenhar, avisar, verTipo: (c) => { Object.assign(filtroP, { t: '', c, kits: false, m: '' }); vai('produtos'); } });
ligarFoto({ T, A, I, h, cru, tela, reais, produto, fotos, corTipo, avisar, tentar, nativo, loja: () => Lj });

const Cq = ligarTelaCopia({ T, A, I, h, cru, $, tela, dados, topo, avisar, perguntar, tentar, desenhar, vai, rota, apontar, plural, diaNome, hora, trocouTudo, atualizar: (r) => atualizarTela(r) });

// ---------- novidades da loja ----------
// Nunca redesenha enquanto ela digita ou com uma folha aberta; so as telas de pedidos e a da loja mudam sozinhas.
let redesenho = null;
const Mc = ligarMarcas({ T, A, I, h, cru, $, esc, dados, produtos, linha, plural, topo, folha, tentar, gravar, desenhar, avisar, vai, troca, voltar, rota, pedirNome: Ti.pedirNome, verProdutos: (m) => { Object.assign(filtroP, { t: '', c: '', kits: false, m }); vai('produtos'); } });
ligarCampos();
const Ct = ligarContas({
  T, A, I, h, cru, esc, $, dados, clientes, cliente, reais, inicial, linha, topo, at, DIN, diaCurto, folha, avisar, tentar, desenhar, vai, sair, rota, pedirCliente, nativo,
  abrirNovos: () => Pd.abrirNovos(), fecharFolha: () => fecharFolha?.(null), atualizar: (rotas) => { desenharAbas(); atualizarTela(rotas); },
});

function atualizarTela(rotas = ['pedidos', 'pedido', 'loja']) {
  clearTimeout(redesenho);
  if (!rotas.includes(rota())) return;
  if (fecharFolha || Tu.aberto() || document.activeElement?.matches('input:not([type=checkbox]),textarea,select')) redesenho = setTimeout(atualizarTela, 1000, rotas);
  else desenhar(true);
}
function chegou({ chegaram }) {
  desenharAbas();
  if (chegaram) avisar(chegaram.length === 1 ? `Chegou pedido de ${chegaram[0].nome.split(/\s+/)[0]}.` : `Chegaram ${chegaram.length} pedidos.`, 'Ver', () => { fecharFolha?.(null); sair(() => vai(chegaram.length === 1 ? 'pedido/' + chegaram[0].id : 'pedidos')); });
  atualizarTela();
}

// ---------- tutorial ----------
// a movimentacao e o cadastro mudam de cara: cada uma tem a sua explicacao
function nomeTela() {
  const r = rota();
  if (r === 'movimento') return rasc.tipo === 'entrada' ? 'entrada' : SEM_VENDA.includes(rasc.motivo) ? 'tirar' : 'sacola';
  return r === 'editar' ? 'novo' : r;
}
const Tu = ligarTutorial({ $, tela, barra, avisoEl, h, folha, avisar, temFolha: () => !!fecharFolha, ocupado: () => ocupado, focar, marcaDoFoco, nomeTela, vai, troca, semAnimar });

// ---------- novidades da versao ----------
const folhaNovidades = (lista, titulo) => folha(h`<h2>${titulo}</h2>${lista.map((n) => h`${lista.length > 1 ? h`<h3>Versão ${n.versao}</h3>` : ''}<ul class="novidades">${n.itens.map(([nome, texto]) => h`<li><b>${nome}</b><span>${texto}</span></li>`)}</ul>`)}<div class="pilha"><button class="bt pri" data-v="">Entendi</button></div>`);
// uma vez depois de atualizar. App vazio e instalacao nova: nada mudou para ela
async function mostrarNovidades() {
  const viu = () => { try { localStorage.novidades = VERSAO; } catch { /* sem espaco: mostra de novo */ } };
  if (!dados.produtos.size && !dados.clientes.size && !dados.operacoes.length) return viu();
  const lista = novasDesde(localStorage.novidades);
  if (!lista.length || fecharFolha || !TELAS_BASE.includes(rota())) return; // no meio de um cadastro, fica para a proxima vez
  await folhaNovidades(lista, `Novidades da versão ${VERSAO}`);
  viu();
}

// ---------- desenho ----------
const ABAS = [['inicio', I.sacola, 'Vender'], ['pedidos', I.recibo, 'Pedidos'], ['produtos', I.caixas, 'Produtos'], ['clientes', I.gente, 'Clientes'], ['vendas', I.barras, 'Resultado']];
const ABA_DE = { pedidos: 'pedidos', pedido: 'pedidos', escolher: 'pedidos', guardar: 'inicio', inicio: 'inicio', avisos: 'inicio', ditar: 'inicio', produtos: 'produtos', produto: 'produtos', novo: 'produtos', editar: 'produtos', parecido: 'produtos', marcas: 'produtos', marca: 'produtos', foto: 'produtos', compras: 'produtos', tipos: 'produtos', kit: 'produtos', kitEditar: 'produtos', loja: 'pedidos', clientes: 'clientes', receber: 'clientes', repor: 'clientes', cliente: 'clientes', clienteEditar: 'clientes', vendas: 'vendas', historico: 'vendas', mais: 'vendas', copia: 'vendas' };
let telaAtual = null, hashAtual = null, abaAtual = 'inicio', pilha = [], rolagem = {};
// ir desliza de um lado, voltar do outro, trocar de aba so sobe
function transitar(r, hash) {
  if (hashAtual === null || hash === hashAtual) return '';
  const volta = pilha.at(-2) === hash, aba = TELAS_BASE.includes(r) && TELAS_BASE.includes(hashAtual.split('/')[0]);
  const tipo = aba ? 'aba' : volta || (TELAS_BASE.includes(r) && r !== 'vendas') ? 'volta' : 'frente';
  if (volta) pilha.pop(); else if (TELAS_BASE.includes(r)) pilha = [hash]; else pilha.push(hash);
  const de = { aba: 'translateY(10px)', volta: 'translateX(-26px)', frente: 'translateX(26px)' }[tipo];
  anima(tela, [{ transform: de, opacity: 0.25 }, { transform: 'none', opacity: 1 }], { duration: 230 });
  return tipo;
}
function desenharAbas() {
  const novos = Pd.novos(), cobrar = Ct.temParaCobrar();
  abas.innerHTML = ABAS.map(([k, i, n]) => h`<a href="#/${k}" data-aba="${k}" class="${k === abaAtual ? 'on' : ''}" ${cru(k === abaAtual ? 'aria-current="page"' : '')}><span class="ic">${i}</span>${n}${k === 'pedidos' && novos ? h`<span class="n">${novos}<span class="oculto"> novos</span></span>` : ''}${k === 'clientes' && cobrar ? h`<span class="n">${cobrar}<span class="oculto"> para cobrar</span></span>` : ''}</a>`).join('');
}
function desenhar(manter) {
  Tu.fechar();
  const hash = location.hash.slice(2) || 'inicio';
  const [r, ...ar] = hash.split('/');
  const f = Object.hasOwn(T, r) ? T[r] : T.inicio;
  if (telaAtual !== f) telaAtual?.sair?.();
  telaAtual = f;
  if (r !== 'novo') { voltaItem = null; voltaNovo = null; prefill = ''; voltaKit = false; voltaSacola = false; }
  if (r !== 'kitEditar' && !voltaKit && !voltaSacola) rascKit = null; // saiu da montagem: descarta
  if (r === 'novo' && hash !== hashAtual) { dosProdutos = outroPedido || hashAtual === 'produtos' || (hashAtual === 'inicio' && !dados.produtos.size); outroPedido = false; }
  if (hash !== 'produto/' + recem) recem = null;
  limparRasc();
  guardados = P.reservas(pedidos());
  const y = scrollY, foco = manter === true ? marcaDoFoco() : null;
  const mesma = manter === true && hash === hashAtual;
  if (hashAtual !== null && hash !== hashAtual) rolagem[hashAtual] = y;
  const rolagemChips = $('.tipos')?.scrollLeft || 0;
  tela.innerHTML = f(...ar);
  const semBarra = r === 'feito' || r === 'foto';
  base.innerHTML = f.base?.(...ar) || '';
  const aba = r === 'movimento' ? (rasc.tipo === 'saida' && !SEM_VENDA.includes(rasc.motivo) ? 'inicio' : 'produtos') : ABA_DE[r] || 'inicio';
  abaAtual = aba;
  desenharAbas();
  barra.hidden = semBarra;
  mudou = null;
  f.depois?.(...ar);
  const tipo = transitar(r, hash);
  if (r === 'feito') avisoEl.classList.remove('ve');
  hashAtual = hash;
  const chips = $('.tipos');
  if (chips) chips.scrollLeft = rolagemChips;
  scrollTo(0, mesma ? y : tipo === 'volta' || (tipo === 'aba' && r === 'inicio') ? rolagem[hash] || 0 : 0);
  medirBarra();
  Tu.desenhou();
  focar(foco);
}
const medirBarra = () => document.documentElement.style.setProperty('--barra', (barra.hidden ? 0 : barra.offsetHeight) + 'px');
new ResizeObserver(medirBarra).observe(barra);
ligarTeclado(barra);
addEventListener('hashchange', () => { fecharFolha?.(null); desenhar(); });
document.addEventListener('click', (e) => {
  const aba = e.target.closest('#abas a');
  if (aba) {
    e.preventDefault();
    const k = aba.dataset.aba;
    if (rota() === k) return scrollTo({ top: 0, behavior: semAnimar.matches ? 'auto' : 'smooth' });
    return sair(() => (TELAS_BASE.includes(rota()) ? troca(k) : vai(k)));
  }
  const b = e.target.closest('[data-ir],[data-a]');
  if (!b || folhaEl.contains(b)) return;
  if (b.dataset.ir) {
    const r = b.dataset.ir;
    if (TELAS_BASE.includes(r) && TELAS_BASE.includes(rota())) return troca(r);
    const de = rota();
    vai(r);
    if (r === 'movimento') history.replaceState({ de }, '');
    return;
  }
  A[b.dataset.a]?.({ ...b.dataset }, b);
});

abrir().then(carregarFotos).then(() => {
  desenhar();
  mostrarNovidades();
  Ct.iniciar();
  ligarSincronia({ aoMudar: chegou, aoEstado: () => Lj.atualizarSituacao() });
  ligarCopia(() => Cq.mudou());
  conferirLoja().then((mudou) => mudou && atualizarTela());
}).catch((e) => {
  console.error(e);
  tela.innerHTML = '<div class="pg"><h1>Não consegui abrir os dados</h1><p>Feche o aplicativo e abra de novo. Se continuar, veja se o celular está sem espaço. Não desinstale o aplicativo: isso apaga os dados.</p></div>';
});
