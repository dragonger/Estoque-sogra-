/* Maquete: estado dividido entre a loja (index.html) e o app da vendedora (pedidos.html).
   Fica so neste navegador (localStorage). Se ele nao deixar guardar, fica na memoria. */
(() => {
const D = window.D, { I, campo, desenho, desenhoKit, miniP, miniK, contorno } = window.Desenhos, esc = D.esc;
const VENDEDORA = 'Joana';
const LINK = 'loja.exemplo/joana';

const memoria = {};
const ler = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return memoria[k] ? JSON.parse(memoria[k]) : null; } };
const gravar = (k, v) => { const t = JSON.stringify(v); memoria[k] = t; try { localStorage.setItem(k, t); } catch { /* segue na memoria */ } };

/* ---------- catalogo sob encomenda: tudo inventado ---------- */
const E = (id, marca, tipo, nome, texto) => ({ id, marca, tipo, nome, texto, codigo: 'EX-' + id.slice(1).padStart(3, '0') });
const catalogo = [
  E('e1', 'Rommanel', 'Anel', 'Anel de exemplo A', 'Diga o tamanho do dedo (aro), se souber.'),
  E('e2', 'Rommanel', 'Brinco', 'Brinco de exemplo B', 'Par de argolas.'),
  E('e3', 'Rommanel', 'Colar', 'Colar de exemplo C', 'Corrente com pingente.'),
  E('e4', 'Rommanel', 'Pulseira', 'Pulseira de exemplo D', 'Com três berloques.'),
  E('e5', 'Rommanel', 'Anel', 'Anel de exemplo E', 'Diga o tamanho do dedo (aro), se souber.'),
  E('e6', 'Rommanel', 'Colar', 'Colar de exemplo F', 'Corrente mais curta.'),
  E('e7', 'Natura', 'Perfume', 'Perfume de exemplo G', 'Frasco de 100 ml.'),
  E('e8', 'Natura', 'Creme', 'Creme de exemplo H', 'Bisnaga para mãos.'),
  E('e9', 'Avon', 'Batom', 'Batom de exemplo I', 'Diga a cor que você quer.'),
  E('e10', 'Avon', 'Creme', 'Creme de exemplo J', 'Bisnaga para o corpo.'),
];
const marcas = [...new Set(catalogo.map((x) => x.marca))];

/* ---------- pedidos de exemplo ---------- */
const lin = (t, id, qtd, extra = {}) => { const x = achar(t, id); return { t, id, nome: x.nome, qtd, valor: t === 'e' ? null : precoDe(t, id), detalhe: '', ...extra }; };
function achar(t, id) { return t === 'p' ? D.produto(id) : t === 'k' ? D.kit(id) : catalogo.find((x) => x.id === id); }
function precoDe(t, id) { const x = achar(t, id); return t === 'k' ? D.precoKit(x) : x.preco; }
function inicial() {
  const h = (n) => Date.now() - n * 36e5;
  const ped = (id, tipo, status, horas, nome, linhas, extra = {}) => ({ id, tipo, status, criado: h(horas), cliente: { nome, zap: '0090000' + id }, entrega: 'retirar', obs: '', linhas, motivo: '', prazo: '', ...extra });
  return {
    v: 1, aberta: true, ocultos: [], marcasOff: [], estoque: Object.fromEntries(D.produtos.map((p) => [p.id, p.qtd])), prox: 1047,
    pedidos: [
      ped('1046', 'encomenda', 'combinado', 50, 'Rosângela Prado', [lin('e', 'e3', 1, { ok: 1, valor: 14000 })], { prazo: 'Cerca de 15 dias' }),
      ped('1045', 'encomenda', 'respondido', 20, 'Cida Lopes', [lin('e', 'e2', 1, { ok: 1, valor: 9500 })], { prazo: 'Cerca de 15 dias' }),
      ped('1044', 'encomenda', 'novo', 2, 'Maria das Dores', [lin('e', 'e1', 1, { detalhe: 'Aro 18' }), lin('e', 'e4', 1)]),
      ped('1043', 'pronta', 'novo', 1, 'Tereza Nunes', [lin('p', 'p5', 1), lin('p', 'p1', 2)]),
      ped('1042', 'pronta', 'novo', 3, 'Rosângela Prado', [lin('p', 'p5', 1), lin('p', 'p3', 1)], { entrega: 'receber', obs: 'É presente. Se puder, embrulha para mim?' }),
      ped('1041', 'pronta', 'reservado', 26, 'Cida Lopes', [lin('p', 'p8', 2, { ok: 1 }), lin('p', 'p4', 1, { ok: 1 })]),
      ped('1040', 'pronta', 'reservado', 30, 'Maria das Dores', [lin('k', 'k1', 1, { ok: 1 })], { entrega: 'receber' }),
      ped('1039', 'pronta', 'recusado', 74, 'Rosângela Prado', [lin('p', 'p9', 1)], { motivo: 'A peça acabou.' }),
      ped('1038', 'pronta', 'entregue', 120, 'Tereza Nunes', [lin('p', 'p7', 1, { ok: 1 })]),
    ],
  };
}

const CH = 'maquete-loja', CC = 'maquete-loja-cliente';
const lerLoja = () => { const s = ler(CH); return s && s.v === 1 && Array.isArray(s.pedidos) ? s : inicial(); };
let ultCliente = '';
const lerCliente = () => { const c = ler(CC); return { sacola: [], dados: {}, meus: [], ...(c || {}) }; };
const L = { S: lerLoja(), C: lerCliente(), VENDEDORA, LINK, catalogo, marcas, achar, precoDe };
// So grava os dados da cliente quando esta pagina mexeu neles, para o app da vendedora nunca passar por cima.
L.salvar = () => { gravar(CH, L.S); const t = JSON.stringify(L.C); if (t !== ultCliente) { ultCliente = t; gravar(CC, L.C); } };
L.recarregar = () => { L.S = lerLoja(); L.C = lerCliente(); ultCliente = JSON.stringify(L.C); };
ultCliente = JSON.stringify(L.C);
L.recomecar = () => { L.S = inicial(); L.C = { sacola: [], dados: {}, meus: [] }; L.salvar(); };

/* ---------- estoque: o que esta reservado sai da loja, mas so deixa de ser dela na entrega ---------- */
const partes = (l, q) => l.t === 'k' ? D.kit(l.id).itens.map((i) => [i.id, i.qtd * q]) : l.t === 'p' ? [[l.id, q]] : [];
L.livre = () => {
  const e = { ...L.S.estoque };
  for (const p of L.S.pedidos) if (p.tipo === 'pronta' && p.status === 'reservado') for (const l of p.linhas) for (const [id, q] of partes(l, l.ok || 0)) e[id] -= q;
  return e;
};
/** Diz quanto de cada linha da para atender, contando que kit e peca avulsa disputam o mesmo estoque. */
L.alocar = (linhas) => {
  const e = L.livre();
  return linhas.map((l) => {
    if (l.t === 'e') return l.qtd;
    const um = partes(l, 1), da = Math.max(0, Math.min(l.qtd, ...um.map(([id, q]) => Math.floor(e[id] / q))));
    for (const [id, q] of um) e[id] -= q * da;
    return da;
  });
};
L.disponivel = (t, id) => L.alocar([{ t, id, qtd: 999 }])[0];
L.mexerEstoque = (p, sinal) => { for (const l of p.linhas) for (const [id, q] of partes(l, l.ok || 0)) L.S.estoque[id] += sinal * q; };
L.aparece = (id) => !L.S.ocultos.includes(id);
L.prontaEntrega = () => [...D.kits.map((k) => ({ t: 'k', x: k })), ...D.produtos.map((x) => ({ t: 'p', x }))].filter(({ t, x }) => L.aparece(x.id) && L.disponivel(t, x.id) > 0);
L.marcasNaLoja = () => marcas.filter((m) => !L.S.marcasOff.includes(m));

L.pedido = (id) => L.S.pedidos.find((p) => p.id === id);
L.aceitas = (p) => ['novo', 'recusado', 'desistiu'].includes(p.status) ? p.linhas : p.linhas.filter((l) => l.ok);
L.total = (p) => L.aceitas(p).reduce((s, l) => s + (l.valor || 0) * (l.ok ?? l.qtd), 0);
L.pecas = (ls) => { const n = ls.reduce((s, l) => s + (l.ok || l.qtd), 0); return n + (n === 1 ? ' item' : ' itens'); };
L.parcial = (p) => p.linhas.some((l) => (l.ok ?? 0) < l.qtd);

/* ---------- textos e pedacos ---------- */
L.quando = (ts) => {
  const d = new Date(ts), h = new Date(), z = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((z(h) - z(d)) / 864e5);
  return (n <= 0 ? 'Hoje' : n === 1 ? 'Ontem' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })) + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};
L.numeros = (t) => String(t || '').replace(/\D/g, '');
L.fone = (t) => { const n = L.numeros(t).slice(0, 11); return n.length <= 2 ? n : `(${n.slice(0, 2)}) ` + (n.length <= 6 ? n.slice(2) : n.length <= 10 ? `${n.slice(2, 6)}-${n.slice(6)}` : `${n.slice(2, 7)}-${n.slice(7)}`); };
L.reaisDe = (t) => { const s = String(t).trim(); return D.lerReais(/^\d+\.\d{1,2}$/.test(s) ? s.replace('.', ',') : s); };
L.conteudo = (k) => k.itens.map((i) => (i.qtd > 1 ? i.qtd + ' ' : '') + D.produto(i.id).nome).join(', ');
L.mini = (l) => l.t === 'k' ? miniK(D.kit(l.id)) : l.t === 'p' ? miniP(D.produto(l.id)) : `<span class="mini traco">${contorno(achar('e', l.id).tipo.toLowerCase())}</span>`;
L.passo = (q, nome, ref, fim) => `<div class="passo"><button type="button" data-a="menos" data-ref="${ref}" aria-label="Tirar um: ${esc(nome)}">${I.menos}</button><b>${q}</b><button type="button" class="mais" data-a="mais" data-ref="${ref}" aria-label="Pôr mais um: ${esc(nome)}"${fim ? ' aria-disabled="true"' : ''}>${I.mais}</button></div>`;
L.volta = (r, t = 'Voltar') => `<a class="volta" href="#${r}">${I.volta}${t}</a>`;
L.toldo = (id) => `<svg class="toldo" width="100%" height="62" aria-hidden="true"><defs><pattern id="${id}" width="72" height="62" patternUnits="userSpaceOnUse"><path class="t1" d="M0 0h36v44a18 18 0 0 1-36 0z"/><path class="t2" d="M36 0h36v44a18 18 0 0 1-36 0z"/></pattern></defs><rect width="100%" height="62" fill="url(#${id})"/></svg>`;

/* ---------- tela: pinta, guarda rolagem e foco, avisa leitor de tela ---------- */
L.app = ({ rotas, acoes, depois }) => {
  const $ = (s) => document.querySelector(s), tela = $('#tela'), pe = $('#pe'), folha = $('#folha');
  let ultima = null, some, dito = 0;
  const pintar = () => {
    const h = decodeURIComponent(location.hash.slice(1)) || 'inicio', [nome, arg] = h.split('/');
    const mesma = h === ultima, topo = tela.scrollTop, f = document.activeElement, foco = mesma && f && f.dataset && f.dataset.a ? [f.dataset.a, f.dataset.ref] : null;
    const v = (rotas[nome] || rotas.inicio)(arg);
    tela.innerHTML = v.h; pe.innerHTML = v.pe || ''; pe.hidden = !v.pe;
    document.title = v.titulo; ultima = h;
    if (mesma) {
      tela.scrollTop = topo;
      if (foco) { const bs = [...document.querySelectorAll('[data-a]')], igual = (a) => bs.find((b) => b.dataset.a === a && b.dataset.ref === foco[1]); (igual(foco[0]) || igual('mais') || igual('por') || tela).focus({ preventScroll: true }); }
    } else { if (Date.now() - dito > 300) $('#recado').classList.remove('on'); if (folha.open) folha.close(); tela.scrollTop = 0; const t = tela.querySelector('h1'); if (t && nome !== 'inicio') { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
    if (depois) depois(nome);
  };
  L.pintar = pintar;
  L.ir = (r) => { if (location.hash === '#' + r) pintar(); else location.hash = r; };
  L.dizer = (t) => { const c = $('#recado'); c.firstElementChild.textContent = t; c.classList.add('on'); dito = Date.now(); clearTimeout(some); some = setTimeout(() => c.classList.remove('on'), 3200); };
  L.abrir = (h) => { folha.innerHTML = h; if (!folha.open) folha.showModal(); };
  L.fechar = () => folha.open && folha.close();
  addEventListener('hashchange', pintar);
  addEventListener('storage', (e) => {
    if (e.key !== CH) return;
    const antes = new Set(L.S.pedidos.map((p) => p.id)); L.recarregar();
    const novo = L.S.pedidos.find((p) => !antes.has(p.id));
    if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !folha.open) pintar();
    if (L.aoChegar && novo) L.aoChegar(novo);
  });
  document.addEventListener('click', (e) => {
    if (e.target === folha) return folha.close();
    const b = e.target.closest('[data-a]'); if (!b || b.matches('input,select,textarea,form')) return;
    const f = acoes[b.dataset.a]; if (f) f(b.dataset.ref, b, e);
  });
  pintar();
};
window.L = L;
})();
