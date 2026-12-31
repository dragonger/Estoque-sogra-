// Regras da loja online. Sem tela, sem banco e sem rede: tudo aqui e testado em testes/loja.test.js.
// A API esta em servidor/CONTRATO.md.
import { diasAteVencer, estoque, novoId, precoKit, tipoDesenho } from './nucleo.js';
import { acharCliente, pixComEla, reservas, totalPedido } from './pedidos.js';
import { pixDaVitrine } from './pix.js';

// o servidor troca caractere de controle por espaco e recusa a vitrine inteira se sobrar vazio: aqui e igual
const cortar = (t, max) => String(t ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max).trim();
const inteiroEntre = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

/** Codigo de ligacao "https://servidor/#slug.chave" -> { url, slug, chave }, ou null. */
export function lerCodigo(texto) {
  let u;
  try { u = new URL(String(texto ?? '').replace(/\s+/g, '')); } catch { return null; }
  const m = /^#([a-z0-9-]{3,60})\.([0-9a-f]{64})$/.exec(u.hash);
  if (u.protocol !== 'https:' || u.username || u.password || u.search || !m) return null;
  return { url: u.origin + u.pathname.replace(/\/+$/, ''), slug: m[1], chave: m[2] };
}
/** O servidor apaga o pedido fechado depois de 30 dias e o parado depois de 90. Aqui so se sabe quando foi criado: na duvida, sem link. */
export const pedidoJaApagado = (p, agora = new Date()) => (agora - new Date(p.criado)) / 864e5 > (['entregue', 'recusado', 'cancelado'].includes(p.estado) ? 30 : 90);
export const linkDaLoja = (loja) => `${loja.url}/${loja.slug}`;

// ---------- o que aparece ----------
/** Map produtoId -> quantas a cliente pode pedir: sem o que venceu e sem o que esta reservado. */
export function livres(produtos, pedidos, hoje = new Date()) {
  const presos = reservas(pedidos);
  return new Map(produtos.map((p) => {
    const bons = (p.lotes || []).filter((l) => !l.validade || diasAteVencer(l.validade, hoje) >= 0);
    return [p.id, Math.max(0, estoque({ lotes: bons }) - (presos.get(p.id) || 0))];
  }));
}

function contexto({ produtos, kits, pedidos }, hoje) {
  const porId = new Map(produtos.map((p) => [p.id, p]));
  return { porId, produto: (id) => porId.get(id), livre: livres(produtos, pedidos, hoje), produtos, kits };
}
// produtos de dentro do kit, juntando repetido e sem o que foi apagado
function dentro(kit, c) {
  const total = new Map();
  for (const i of kit.itens || []) if (c.porId.has(i.produtoId)) total.set(i.produtoId, (total.get(i.produtoId) || 0) + i.qtd);
  return [...total].map(([id, qtd]) => ({ p: c.porId.get(id), qtd }));
}
const montaveis = (partes, tem) => (partes.length ? Math.min(...partes.map(({ p, qtd }) => Math.floor(tem(p) / qtd))) : 0);
const precoDe = (x, ehKit, c) => (ehKit ? precoKit(x, c.produto) : x.preco) ?? null;

// null = aparece; senao o motivo
function motivo(x, ehKit, c) {
  const preco = precoDe(x, ehKit, c);
  if (!(preco > 0)) return 'semPreco';
  const partes = ehKit ? dentro(x, c) : [{ p: x, qtd: 1 }];
  if (ehKit && (!partes.length || partes.length > 60 || partes.some((i) => i.qtd > 999))) return 'acabou';
  if (montaveis(partes, (p) => c.livre.get(p.id)) > 0) return null;
  if (montaveis(partes, estoque) < 1) return 'acabou';
  const semVencer = livres(partes.map((i) => i.p), [], c.hoje);
  return montaveis(partes, (p) => semVencer.get(p.id)) < 1 ? 'vencido' : 'reservado';
}
export const MOTIVOS_FORA = { semPreco: 'sem preço', acabou: 'acabou', reservado: 'tudo reservado', vencido: 'venceu a validade' };

/** Cada kit e produto, com o preco e o motivo de nao aparecer (null = aparece). Nao olha a chave de esconder. */
export function prateleira(dados, hoje = new Date()) {
  const c = { ...contexto(dados, hoje), hoje };
  const um = (ehKit) => (x) => ({ t: ehKit ? 'k' : 'p', x, preco: precoDe(x, ehKit, c), motivo: motivo(x, ehKit, c) });
  return [...c.kits.map(um(true)), ...c.produtos.map(um(false))];
}

/** O que vai para PUT /v1/minha/vitrine. fotos: Map produtoId -> hash da imagem. */
export function montarVitrine(loja, dados, fotos = new Map(), hoje = new Date()) {
  const aberta = loja.aberta === true, ocultos = new Set(loja.ocultos || []), itens = [], livre = {};
  const c = { ...contexto(dados, hoje), hoje };
  const peca = (p, desenhoDe = p) => ({
    id: p.id, nome: cortar(p.nome, 120), marca: cortar(p.marca, 80), tipo: cortar(p.categoria, 80),
    desenho: tipoDesenho(desenhoDe), foto: fotos.get(p.id) ?? null,
  });
  const extras = (p) => {
    const detalhes = cortar(p.detalhes, 200), opcao = cortar(p.opcao, 40), modelo = cortar(p.modelo?.nome, 120), id = cortar(p.modelo?.id, 60);
    return { ...(detalhes ? { detalhes } : {}), ...(opcao && modelo && id ? { modelo: { id, nome: modelo }, opcao } : {}) };
  };
  const cabe = (x) => typeof x.id === 'string' && x.id && x.id.length <= 60 && cortar(x.id, 60) === x.id && cortar(x.nome, 120);
  const usar = (p) => { livre[p.id] = Math.min(c.livre.get(p.id), 1e6); };
  if (aberta) {
    // o mais novo primeiro e peca sem data no fim; o id desempata (kit nao tem data, e o id cresce com o tempo).
    // Sem desempate a ordem mudaria ao reabrir o aplicativo e a vitrine seria reenviada a toa
    const depois = (a, b) => String(b.criado || '').localeCompare(String(a.criado || '')) || String(b.id).localeCompare(String(a.id));
    const recentes = { ...dados, produtos: [...dados.produtos].sort(depois), kits: [...dados.kits].sort(depois) };
    for (const { t, x, preco, motivo: fora } of prateleira(recentes, hoje)) {
      if (fora || ocultos.has(x.id) || !cabe(x) || !inteiroEntre(preco, 1, 1e9)) continue;
      if (t === 'p') { usar(x); itens.push({ t, ...peca(x), preco, ...extras(x) }); continue; }
      const partes = dentro(x, c);
      if (!partes.every((i) => cabe(i.p))) continue;
      partes.forEach((i) => usar(i.p));
      itens.push({ t, ...peca({ ...x, categoria: 'Kits' }, { nome: x.nome }), preco, itens: partes.map((i) => ({ ...peca(i.p), qtd: i.qtd })) });
    }
  }
  // kits, pecas com foto, pecas sem foto; dentro de cada grupo fica a ordem de cima.
  // A pagina mostra um cartao por modelo com a primeira cor da lista: assim e uma que tem foto
  const grupo = (i) => (i.t === 'k' ? 0 : i.foto ? 1 : 2);
  itens.sort((a, b) => grupo(a) - grupo(b));
  return {
    nome: cortar(loja.nome, 60) || 'Minha loja', vendedora: cortar(loja.vendedora, 40) || 'Vendedora', whatsapp: loja.whatsapp || '',
    aberta, pagarOnline: !!(loja.pagarOnline && loja.podePagar), sobreRetirada: cortar(loja.sobreRetirada, 80), sobreEntrega: cortar(loja.sobreEntrega, 80), pix: pixDaVitrine(loja.pix), itens: itens.slice(0, 3000), livre,
  };
}

/** Ids das pecas que a loja vai mostrar sem foto (so com desenho). Kit fica fora. */
export function semFoto(loja, dados, hoje = new Date()) {
  const porId = new Map(dados.produtos.map((p) => [p.id, p]));
  return montarVitrine({ ...loja, aberta: true }, dados, new Map(), hoje).itens.filter((i) => i.t === 'p' && !porId.get(i.id).temFoto).map((i) => i.id);
}

// ---------- pedidos ----------
const ID = /^[\w-]{1,64}$/;
/**
 * Pedido vindo do servidor -> pedido local no formato de criarPedido, ou null se nao da para aproveitar.
 * Nada do que vem da rede e usado sem conferir o tipo e o tamanho.
 */
export function pedidoDaLoja(remoto, { clientes, pedidos }, agora = new Date()) {
  if (!remoto || typeof remoto !== 'object' || typeof remoto.id !== 'string' || !ID.test(remoto.id)) return null;
  const nome = typeof remoto.nome === 'string' ? cortar(remoto.nome, 60) : '';
  if (!nome || !inteiroEntre(remoto.numero, 1, 1e9) || !Array.isArray(remoto.itens) || remoto.itens.length > 60) return null;
  const itens = [];
  remoto.itens.forEach((i, pos) => {
    if (!i || (i.t !== 'p' && i.t !== 'k') || typeof i.id !== 'string' || !i.id || i.id.length > 60) return;
    const n = typeof i.nome === 'string' ? cortar(i.nome, 120) : '';
    if (!n || !inteiroEntre(i.qtd, 1, 999)) return;
    itens.push({ ...(i.t === 'k' ? { kitId: i.id } : { produtoId: i.id }), nome: n, qtd: i.qtd, qtdAprovada: null, preco: inteiroEntre(i.preco, 0, 1e9) ? i.preco : null, pos });
  });
  if (!itens.length) return null;
  const digitos = typeof remoto.telefone === 'string' ? remoto.telefone.replace(/\D/g, '').slice(0, 15) : '';
  // (11) 98888-7777, como ela escreveria
  const telefone = digitos.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
  // recusado e cancelado voltam assim; o resto volta como novo (quem reserva e o app)
  const estado = remoto.estado === 'recusado' || remoto.estado === 'cancelado' ? remoto.estado : 'novo';
  const antes = remoto.estado === 'aprovado' || remoto.estado === 'entregue' ? remoto.estado : null;
  const pix = pixDoPedido(remoto, agora);
  return {
    id: novoId(), codigo: pedidos.reduce((m, p) => Math.max(m, p.codigo), 0) + 1, rev: 1, estado,
    criado: typeof remoto.criado === 'string' && !Number.isNaN(Date.parse(remoto.criado)) ? new Date(remoto.criado).toISOString() : agora.toISOString(),
    nome, telefone, clienteId: acharCliente(telefone, clientes)?.id ?? null,
    obs: typeof remoto.obs === 'string' ? cortar(remoto.obs, 300) : '', entrega: remoto.entrega === 'entregar' ? 'entregar' : 'retirar',
    itens, fechado: null, reservaAte: null, motivo: null, operacaoId: null,
    loja: { id: remoto.id, numero: remoto.numero, itens: remoto.itens.length, ...(antes ? { antes } : {}) },
    ...(pix ? { pixRecebido: pix } : {}),
  };
}
/** O Pix direto que o servidor lembra deste pedido (celular recuperado), ou null. */
export const pixDoPedido = (remoto, agora = new Date()) => (inteiroEntre(remoto?.pagoDireto, 1, 1e9) ? { valor: remoto.pagoDireto, quando: agora.toISOString() } : null);

/** O motivo que ela anotou fica so aqui: a cliente veria, e pode ser "A pessoa desistiu".
 * Corpo de PUT /v1/minha/pedidos/:id. "aprovadas" segue a ordem dos itens como o servidor mandou. */
export function resumo(pedido) {
  const aprovadas = Array.from({ length: pedido.loja.itens }, () => (pedido.estado === 'novo' ? null : 0));
  for (const i of pedido.itens) aprovadas[i.pos] = i.qtdAprovada;
  return { estado: pedido.estado, motivo: '', reservaAte: pedido.reservaAte, aprovadas, pagoDireto: pixComEla(pedido) };
}

// ---------- pagamentos ----------
const FORMAS = { pix: 'Pix', cartao: 'cartão' };
const ESTADOS_PG = ['pago', 'devolvido', 'contestado'];
const mesmo = (a, b) => (a.id != null || b.id != null ? a.id === b.id : a.forma === b.forma && a.quando === b.quando);

/** Junta os pagamentos que chegaram (os que mudaram voltam) em { pedidoDaLoja: [pagamentos] }. */
export function juntarPagos(pagos, novos) {
  const r = { ...pagos };
  for (const x of Array.isArray(novos) ? novos : []) {
    if (!x || typeof x.pedido !== 'string' || !ID.test(x.pedido) || !ESTADOS_PG.includes(x.estado) || !inteiroEntre(x.valor, 0, 1e9)) continue;
    const p = {
      forma: x.forma === 'cartao' ? 'cartao' : 'pix', estado: x.estado, valor: x.valor,
      devolvido: inteiroEntre(x.devolvido, 0, 1e9) ? x.devolvido : 0, quando: cortar(x.quando, 40),
      ...(['string', 'number'].includes(typeof x.id) ? { id: cortar(x.id, 64) } : {}),
    };
    r[x.pedido] = [...(r[x.pedido] || []).filter((a) => !mesmo(a, p)), p];
  }
  return r;
}

/** O que a tela mostra de um pedido: null se ninguem pagou.
 * O Pix direto (pedido.pixRecebido) entra como pagamento; direto e mp dizem por onde devolver o que sobrou com ela. */
export function pagamentoDo(doMP, pedido) {
  const pix = pedido.pixRecebido;
  const pagamentos = [...(doMP || []), ...(pix ? [{ forma: 'pix', direto: true, estado: pixComEla(pedido) > 0 ? 'pago' : 'devolvido', valor: pix.valor, devolvido: pix.devolvido || 0 }] : [])];
  if (!pagamentos.length) return null;
  const pagos = pagamentos.filter((p) => p.estado === 'pago');
  const contestado = pagamentos.find((p) => p.estado === 'contestado');
  const liquido = pagos.reduce((s, p) => s + Math.max(0, p.valor - p.devolvido), 0);
  const base = contestado || pagos[0] || pagamentos.at(-1);
  const estado = contestado ? 'contestado' : liquido > 0 ? 'pago' : 'devolvido';
  const total = totalPedido(pedido), cancelado = pedido.estado === 'cancelado' || pedido.estado === 'recusado';
  return {
    estado, forma: estado === 'pago' ? [...new Set(pagos.map((p) => FORMAS[p.forma]))].join(' e ') : FORMAS[base.forma],
    valor: estado === 'pago' ? liquido : estado === 'contestado' ? base.valor : pagamentos.reduce((s, p) => s + (p.devolvido || p.valor), 0),
    devolvidoEmParte: estado === 'pago' ? pagos.reduce((s, p) => s + p.devolvido, 0) : 0,
    dobro: pagos.length > 1,
    diferenca: estado === 'pago' && !cancelado ? liquido - total : 0,
    // cartao contestado nao segura a devolucao do Pix que esta com ela
    aDevolver: cancelado && (estado === 'pago' || pixComEla(pedido) > 0),
    ...(estado === 'devolvido' && pagamentos.every((p) => p.direto) ? { soDireto: true } : {}),
    ...(pixComEla(pedido) > 0 ? { direto: true, ...(pagos.some((p) => !p.direto) ? { mp: true } : {}) } : {}),
  };
}
