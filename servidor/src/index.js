// Servidor da loja online. Sem bibliotecas: Cloudflare Workers + D1.
//
// O app publica a vitrine e busca os pedidos. Pedido novo nao reserva nada: quem decide e a vendedora, no app.
import { Erro, exigir, json, sha, sorteio, objeto, corpo, corpoJson, SEGURANCA, CORS } from './comum.js';
import { temPagamento, podePagar, totalDe, situacao, cobrar, conferirPedido, acertarCobrancas, receberAviso, buscarPagamentos, vigiar } from './pagamento.js';

const ESTADOS = ['novo', 'aprovado', 'entregue', 'recusado', 'cancelado'];
const MAX_POR_ITEM = 20, MAX_ITENS = 40;
const LIMPEZA = '17 6 * * *';     // o outro horario do wrangler.jsonc confere pagamentos
const POR_HORA = 10;              // pedidos por endereco de internet, em cada loja
const ESPERANDO = 200;            // pedidos novos parados numa loja
const DIAS_FECHADO = 30, DIAS_TUDO = 90, DIAS_COBRANCA = 400;

const escHtml = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const texto = (v, max, obrigatorio = true) => {
  exigir(typeof v === 'string', 400, 'dados');
  const t = v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
  exigir(t.length <= max && (t || !obrigatorio), 400, 'dados');
  return t;
};
const inteiro = (n, min, max) => { exigir(Number.isInteger(n) && n >= min && n <= max, 400, 'dados'); return n; };
const lista = (v, max) => { exigir(Array.isArray(v) && v.length <= max, 400, 'dados'); return v; };

// ---------- vitrine ----------
function peca(p) {
  objeto(p);
  exigir(p.foto == null || /^[0-9a-f]{64}$/.test(p.foto), 400, 'dados');
  return { id: texto(p.id, 60), nome: texto(p.nome, 120), marca: texto(p.marca ?? '', 80, false), tipo: texto(p.tipo ?? '', 80, false), desenho: texto(p.desenho ?? '', 20, false), foto: p.foto ?? null };
}
function itemVitrine(i) {
  const base = peca(i), preco = inteiro(i.preco, 0, 1e9);
  exigir(i.t === 'p' || i.t === 'k', 400, 'dados');
  if (i.t === 'p') {
    const detalhes = texto(i.detalhes ?? '', 200, false);
    // cores e tamanhos do mesmo modelo: cada opcao e uma peca com estoque proprio
    const m = i.modelo == null ? null : { id: texto(objeto(i.modelo).id, 60), nome: texto(i.modelo.nome, 120) };
    return { t: 'p', ...base, preco, ...(detalhes ? { detalhes } : {}), ...(m ? { modelo: m, opcao: texto(i.opcao, 40) } : {}) };
  }
  const itens = lista(i.itens, 60).map((c) => ({ ...peca(c), qtd: inteiro(c.qtd, 1, 999) }));
  exigir(itens.length, 400, 'dados');
  return { t: 'k', ...base, preco, itens };
}
const partes = (i) => (i.t === 'k' ? i.itens.map((c) => [c.id, c.qtd]) : [[i.id, 1]]);
const da = (i, livre) => Math.max(0, Math.min(...partes(i).map(([id, q]) => Math.floor((livre[id] || 0) / q))));

/** Quanto de cada linha da para atender, na ordem. Kit e peca avulsa disputam o mesmo estoque. */
export function alocar(linhas, livre) {
  const resta = { ...livre };
  return linhas.map(({ item, qtd }) => {
    const n = Math.min(qtd, da(item, resta));
    for (const [id, q] of partes(item)) resta[id] = (resta[id] || 0) - q * n;
    return n;
  });
}

const acharLoja = async (bd, slug) => {
  const l = /^[a-z0-9-]{3,60}$/.test(slug) ? await bd.prepare('SELECT * FROM lojas WHERE slug = ?').bind(slug).first() : null;
  exigir(l, 404, 'loja');
  return l;
};
function lojaPublica(env, l) {
  const livre = JSON.parse(l.livre);
  // so diz a quantidade quando esta acabando
  const itens = !l.aberta ? [] : JSON.parse(l.itens).map((i) => ({ i, n: da(i, livre) })).filter((x) => x.n > 0).map(({ i, n }) => ({ ...i, resta: n <= 3 ? n : null }));
  return { nome: l.nome, vendedora: l.vendedora, whatsapp: l.whatsapp, aberta: !!l.aberta, pagamento: podePagar(env, l), sobreRetirada: l.sobre_retirada, sobreEntrega: l.sobre_entrega, itens };
}

// ---------- cliente ----------
/** Em IPv6 cada casa recebe uma faixa inteira de enderecos: conta a faixa (/64), nao o endereco. */
export function faixaDe(ip) {
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.toLowerCase().split('::'), ini = a ? a.split(':') : [], fim = b ? b.split(':') : [];
  const g = b === undefined ? ini : [...ini, ...Array(Math.max(0, 8 - ini.length - fim.length)).fill('0'), ...fim];
  return g.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}
async function limitar(bd, req, slug, agora) {
  const dia = agora.toISOString().slice(0, 10), hora = agora.toISOString().slice(0, 13);
  // guarda so um resumo do endereco, que muda a cada hora
  const chave = await sha(`${slug}|${hora}|${faixaDe(req.headers.get('cf-connecting-ip') || '')}`);
  const r = await bd.prepare('INSERT INTO limites (chave, n, dia) VALUES (?, 1, ?) ON CONFLICT (chave) DO UPDATE SET n = n + 1 RETURNING n').bind(chave, dia).first();
  exigir(r.n <= POR_HORA, 429, 'muitos');
}
async function criarPedido(bd, req, slug, agora) {
  const c = await corpoJson(req, 20000), l = await acharLoja(bd, slug);
  exigir(typeof c.chave === 'string' && /^[0-9a-f]{32}$/.test(c.chave), 400, 'dados');
  const feito = () => bd.prepare('SELECT id, numero FROM pedidos WHERE loja = ? AND chave = ?').bind(slug, c.chave).first();
  const antes = await feito();
  if (antes) return json(antes);

  const nome = texto(c.nome, 60), obs = texto(c.obs ?? '', 300, false), telefone = String(c.telefone ?? '').replace(/\D/g, '');
  exigir(/^[1-9]\d{9,10}$/.test(telefone), 400, 'telefone');
  exigir(c.entrega === 'retirar' || c.entrega === 'entregar', 400, 'dados');
  exigir(l.aberta, 409, 'fechada');
  const vitrine = new Map(JSON.parse(l.itens).map((i) => [`${i.t}:${i.id}`, i])), vistos = new Set();
  const linhas = lista(c.itens, MAX_ITENS).map((i) => {
    objeto(i);
    const ref = `${i.t}:${i.id}`;
    exigir(!vistos.has(ref), 400, 'dados');
    vistos.add(ref);
    return { ref, qtd: inteiro(i.qtd, 1, MAX_POR_ITEM), visto: i.preco, item: vitrine.get(ref) };
  });
  exigir(linhas.length, 400, 'dados');
  // conta tambem a tentativa que nao da certo: senao daria para descobrir o estoque perguntando sem parar
  await limitar(bd, req, slug, agora);
  const existem = linhas.filter((x) => x.item), n = alocar(existem, JSON.parse(l.livre));
  const da = Object.fromEntries(linhas.map((x) => [x.ref, x.item ? n[existem.indexOf(x)] : 0]));
  exigir(linhas.every((x) => da[x.ref] === x.qtd), 409, 'falta', { da });
  exigir(linhas.every((x) => x.item.preco === x.visto), 409, 'preco');

  const parados = await bd.prepare("SELECT COUNT(*) AS n FROM pedidos WHERE loja = ? AND estado = 'novo'").bind(slug).first();
  exigir(parados.n < ESPERANDO, 429, 'muitos');
  const itens = linhas.map(({ item, qtd }) => ({ t: item.t, id: item.id, nome: item.nome, tipo: item.tipo, desenho: item.desenho, qtd, aprovada: null, preco: item.preco,
    ...(item.t === 'k' ? { itens: item.itens.map(({ id, nome: nm, tipo, desenho, qtd: q }) => ({ id, nome: nm, tipo, desenho, qtd: q })) } : {}) }));
  const quando = agora.toISOString();
  await bd.batch([
    bd.prepare(`INSERT OR IGNORE INTO pedidos (id, loja, chave, numero, criado, nome, telefone, entrega, obs, itens, mudou)
      SELECT ?, slug, ?, proximo, ?, ?, ?, ?, ?, ?, ? FROM lojas WHERE slug = ?`).bind(sorteio(16), c.chave, quando, nome, telefone, c.entrega, obs, JSON.stringify(itens), quando, slug),
    bd.prepare('UPDATE lojas SET proximo = proximo + 1 WHERE slug = ?').bind(slug),
  ]);
  return json(await feito(), 201);
}
async function acompanhar(env, id, agora) {
  const bd = env.BD, p = /^[0-9a-f]{32}$/.test(id) ? await bd.prepare('SELECT * FROM pedidos WHERE id = ?').bind(id).first() : null;
  exigir(p, 404, 'pedido');
  await conferirPedido(env, p.id, agora);
  const loja = await bd.prepare('SELECT slug, pagar_online, sobre_retirada, sobre_entrega FROM lojas WHERE slug = ?').bind(p.loja).first();
  // quem tem o link nao ve nome nem telefone
  return json({ id: p.id, loja: p.loja, numero: p.numero, criado: p.criado, entrega: p.entrega, estado: p.estado, motivo: p.motivo, reservaAte: p.reserva_ate, itens: JSON.parse(p.itens),
    // so enquanto o pedido esta aberto: depois, o texto de hoje ja nao fala dele
    combinado: ['novo', 'aprovado'].includes(p.estado) ? (p.entrega === 'entregar' ? loja.sobre_entrega : loja.sobre_retirada) : '',
    total: totalDe(p), pagamento: await situacao(env, p, loja, agora) });
}

// ---------- app da vendedora ----------
async function entrar(bd, req) {
  const m = /^Bearer ([a-z0-9-]{3,60})\.([0-9a-f]{64})$/.exec(req.headers.get('authorization') || '');
  exigir(m, 401, 'chave');
  const l = await bd.prepare('SELECT * FROM lojas WHERE slug = ? AND chave_hash = ?').bind(m[1], await sha(m[2])).first();
  exigir(l, 401, 'chave');
  return l;
}
async function publicar(bd, req, slug, agora) {
  const v = await corpoJson(req, 1500000), aberta = v.aberta === true;
  const itens = lista(v.itens, 3000).map(itemVitrine), livre = {};
  for (const [id, n] of Object.entries(objeto(v.livre))) livre[texto(id, 60)] = inteiro(n, 0, 1e6);
  const whatsapp = String(v.whatsapp ?? '').replace(/\D/g, '');
  exigir(whatsapp === '' || /^[1-9]\d{9,10}$/.test(whatsapp), 400, 'telefone');
  await bd.prepare('UPDATE lojas SET nome = ?, vendedora = ?, whatsapp = ?, aberta = ?, pagar_online = ?, sobre_retirada = ?, sobre_entrega = ?, itens = ?, livre = ?, atualizado = ? WHERE slug = ?')
    .bind(texto(v.nome, 60), texto(v.vendedora, 40), whatsapp, aberta ? 1 : 0, v.pagarOnline === true ? 1 : 0, texto(v.sobreRetirada ?? '', 80, false), texto(v.sobreEntrega ?? '', 80, false), JSON.stringify(itens), JSON.stringify(livre), agora.toISOString(), slug).run();
  const usadas = new Set(itens.flatMap((i) => [i.foto, ...(i.itens || []).map((c) => c.foto)]).filter(Boolean));
  const { results } = await bd.prepare('SELECT hash FROM fotos WHERE loja = ?').bind(slug).all();
  const tem = new Set(results.map((r) => r.hash)), sobra = [...tem].filter((h) => !usadas.has(h));
  // loja fechada guarda as fotos, para nao mandar tudo de novo ao abrir
  if (aberta && sobra.length) for (let i = 0; i < sobra.length; i += 50) await bd.batch(sobra.slice(i, i + 50).map((h) => bd.prepare('DELETE FROM fotos WHERE loja = ? AND hash = ?').bind(slug, h)));
  return json({ faltam: [...usadas].filter((h) => !tem.has(h)) });
}
function tipoFoto(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}
async function guardarFoto(bd, req, slug, hash) {
  const b = await corpo(req, 900000), tipo = tipoFoto(b);
  exigir(tipo && await sha(b) === hash, 400, 'foto');
  await bd.prepare('INSERT OR IGNORE INTO fotos (loja, hash, tipo, dados) VALUES (?, ?, ?, ?)').bind(slug, hash, tipo, b.buffer).run();
  return json({ ok: true });
}
async function buscarPedidos(bd, slug, depois) {
  exigir(/^\d{1,15}$/.test(depois), 400, 'dados');
  const { results } = await bd.prepare('SELECT * FROM pedidos WHERE loja = ? AND seq > ? ORDER BY seq LIMIT 50').bind(slug, Number(depois)).all();
  return json({ mais: results.length === 50, pedidos: results.map((p) => ({ seq: p.seq, id: p.id, numero: p.numero, criado: p.criado, nome: p.nome, telefone: p.telefone, entrega: p.entrega, obs: p.obs, estado: p.estado,
    itens: JSON.parse(p.itens).map(({ t, id, nome, qtd, preco }) => ({ t, id, nome, qtd, preco })) })) });
}
async function mudarPedido(env, req, slug, id, agora) {
  const bd = env.BD;
  const m = await corpoJson(req, 5000);
  exigir(ESTADOS.includes(m.estado), 400, 'dados');
  const p = await bd.prepare('SELECT itens FROM pedidos WHERE loja = ? AND id = ?').bind(slug, id).first();
  exigir(p, 404, 'pedido');
  const itens = JSON.parse(p.itens), q = lista(m.aprovadas, MAX_ITENS);
  exigir(q.length === itens.length, 400, 'dados');
  itens.forEach((i, k) => { i.aprovada = q[k] === null ? null : inteiro(q[k], 0, i.qtd); });
  const ate = m.reservaAte == null ? null : new Date(m.reservaAte);
  exigir(!ate || !Number.isNaN(+ate), 400, 'dados');
  // reenviar o mesmo estado nao renova o prazo para apagar os dados da cliente
  await bd.prepare('UPDATE pedidos SET estado = ?, motivo = ?, reserva_ate = ?, itens = ?, mudou = CASE WHEN estado = ? AND reserva_ate IS ? THEN mudou ELSE ? END WHERE loja = ? AND id = ?')
    .bind(m.estado, texto(m.motivo ?? '', 200, false) || null, ate?.toISOString() ?? null, JSON.stringify(itens), m.estado, ate?.toISOString() ?? null, agora.toISOString(), slug, id).run();
  await acertarCobrancas(env, id, agora);
  return json({ ok: true });
}

/** Apaga os dados das clientes quando ja nao servem mais. */
export async function limpar(bd, agora = new Date()) {
  const ha = (d) => new Date(agora - d * 864e5).toISOString();
  await bd.batch([
    bd.prepare(`DELETE FROM pedidos WHERE ((estado IN ('entregue', 'recusado', 'cancelado') AND mudou < ?) OR mudou < ?)
      AND NOT EXISTS (SELECT 1 FROM cobrancas c WHERE c.pedido = pedidos.id AND c.estado <> 'encerrada' AND c.expira > ?)`).bind(ha(DIAS_FECHADO), ha(DIAS_TUDO), ha(DIAS_TUDO)),
    // nao tem dado pessoal, mas e por ela que se reconhece uma contestacao meses depois. Pagamento recebido nunca e apagado.
    bd.prepare('DELETE FROM cobrancas WHERE criada < ?').bind(ha(DIAS_COBRANCA)),
    bd.prepare('DELETE FROM limites WHERE dia < ?').bind(ha(1).slice(0, 10)),
  ]);
}

async function pagina(env, req, slug) {
  let l;
  try { l = await acharLoja(env.BD, slug); } catch (e) { if (!(e instanceof Erro)) throw e; }
  const html = await (await env.ASSETS.fetch(new Request(new URL('/pagina.html', req.url)))).text(), nome = escHtml(l?.nome ?? 'Loja não encontrada');
  return new Response(html.replaceAll('{{NOME}}', () => nome).replaceAll('{{ORIGEM}}', () => escHtml(new URL(req.url).origin)), { status: l ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', ...SEGURANCA } });
}

async function rotear(req, env) {
  const { pathname, searchParams } = new URL(req.url), partes = pathname.split('/').slice(1), bd = env.BD, agora = new Date(), m = req.method;
  if (partes[0] === 'v1') {
    if (m === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const [, a, b, c, d] = partes, n = partes.length;
    if (a === 'lojas' && n === 3 && m === 'GET') return json(lojaPublica(env, await acharLoja(bd, b)));
    if (a === 'lojas' && n === 4 && c === 'pedidos' && m === 'POST') return await criarPedido(bd, req, b, agora);
    if (a === 'lojas' && n === 5 && c === 'fotos' && m === 'GET') {
      const f = await bd.prepare('SELECT tipo, dados FROM fotos WHERE loja = ? AND hash = ?').bind(b, d).first();
      exigir(f, 404, 'foto');
      return new Response(new Uint8Array(f.dados), { headers: { ...SEGURANCA, 'content-type': f.tipo, 'cache-control': 'public, max-age=31536000, immutable' } });
    }
    if (a === 'acompanhar' && n === 3 && m === 'GET') return await acompanhar(env, b, agora);
    if (a === 'acompanhar' && n === 4 && (c === 'pix' || c === 'cartao') && m === 'POST') return await cobrar(env, req, b, c, agora);
    if (a === 'avisos' && n === 3 && b === 'mercadopago' && m === 'POST') return await receberAviso(env, req, searchParams, agora);
    if (a === 'minha') {
      const l = await entrar(bd, req);
      if (n === 2 && m === 'GET') return json({ slug: l.slug, nome: l.nome, vendedora: l.vendedora, whatsapp: l.whatsapp, sobreRetirada: l.sobre_retirada, sobreEntrega: l.sobre_entrega, pagamento: temPagamento(env, l.slug) });
      if (n === 3 && b === 'vitrine' && m === 'PUT') return await publicar(bd, req, l.slug, agora);
      if (n === 4 && b === 'fotos' && m === 'PUT' && /^[0-9a-f]{64}$/.test(c)) return await guardarFoto(bd, req, l.slug, c);
      if (n === 3 && b === 'pedidos' && m === 'GET') return await buscarPedidos(bd, l.slug, searchParams.get('depois') || '0');
      if (n === 4 && b === 'pedidos' && m === 'PUT') return await mudarPedido(env, req, l.slug, c, agora);
      if (n === 3 && b === 'pagamentos' && m === 'GET') return await buscarPagamentos(bd, l.slug, searchParams.get('depois') || '0');
    }
    throw new Erro(404, 'rota');
  }
  exigir(m === 'GET' || m === 'HEAD', 405, 'rota');
  if (partes[0] === 'a') {
    const r = await env.ASSETS.fetch(req);
    return new Response(r.body, { status: r.status, headers: { ...Object.fromEntries(r.headers), ...SEGURANCA } });
  }
  return pagina(env, req, partes.length === 1 ? partes[0] : '');
}

export default {
  async fetch(req, env) {
    try { return await rotear(req, env); } catch (e) {
      if (e instanceof Erro) return json({ erro: e.codigo, ...e.extra }, e.status);
      console.error(e);
      return json({ erro: 'servidor' }, 500);
    }
  },
  async scheduled(ev, env) { if (ev.cron === LIMPEZA) await limpar(env.BD); else await vigiar(env); },
};
