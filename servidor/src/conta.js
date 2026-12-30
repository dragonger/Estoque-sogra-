// Conta da cliente na loja, sem senha. O aparelho fica ligado por um cookie; no banco so vai o resumo dele.
// Conta criada na pagina (confirmada = 0) so mostra o que ela mesma fez: digitar um numero nao prova nada.
// Conta aberta pelo link da vendedora (confirmada = 1) reune os pedidos daquele numero na loja.
import { exigir, json, sha, sorteio, texto, lista, fone, limitar, corpoJson } from './comum.js';
import { totalDe } from './pagamento.js';

export const DIAS_PEDIDO_COM_CONTA = 365;
const DIAS_CONTA = 365, DIAS_COOKIE = 400, DIAS_ACESSO = 7;
const MAX_APARELHOS = 10, MAX_GOSTOS = 12, MAX_FAVORITOS = 100;
const POR_HORA_CRIAR = 10, POR_HORA_LINK = 30; // por endereco de internet, em cada loja
const REPETIR_MIN = 10, VOLTAS = 5;

const HEX64 = /^[0-9a-f]{64}$/;
const haDias = (agora, d) => new Date(agora - d * 864e5).toISOString();
const unir = (a, b, max) => [...new Set([...a, ...b])].slice(0, max);

// ---------- cookie ----------
/** undefined se o pedido nao traz o cookie desta loja. */
function lerCookie(req, slug) {
  const nome = `conta_${slug}=`;
  return (req.headers.get('cookie') || '').split(';').map((x) => x.trim()).find((x) => x.startsWith(nome))?.slice(nome.length);
}
const comCookie = (r, slug, segredo, dias = DIAS_COOKIE) => {
  r.headers.append('set-cookie', `conta_${slug}=${segredo}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${dias * 86400}`);
  return r;
};
// so manda apagar o que veio: um pedido sem cookie nao pode derrubar o que o aparelho acabou de receber
const semConta = (req, slug) => {
  const r = json({ erro: 'conta' }, 401);
  return lerCookie(req, slug) === undefined ? r : comCookie(r, slug, '', 0);
};
const daqui = (req) => { const o = req.headers.get('origin'); return o === null || o === new URL(req.url).origin; };

/** A conta ligada neste aparelho, nesta loja. */
async function ligada(bd, req, slug) {
  const v = lerCookie(req, slug);
  if (!HEX64.test(v ?? '')) return null;
  const hash = await sha(v), c = await bd.prepare('SELECT c.*, s.usada AS vista FROM sessoes s JOIN contas c ON c.id = s.conta WHERE s.hash = ? AND c.loja = ?').bind(hash, slug).first();
  return c && { ...c, hash, segredo: v };
}
/** Para o pedido novo: o resumo do cookie, ou null. Vindo de outro endereco, o pedido entra sem conta: a compra nunca e barrada. */
export async function sessaoDoPedido(req, slug) {
  const v = lerCookie(req, slug);
  return HEX64.test(v ?? '') && daqui(req) ? sha(v) : null;
}
/** Liga o aparelho. So os 10 mais novos ficam. */
async function aparelho(bd, conta, agora) {
  const segredo = sorteio(32), quando = agora.toISOString();
  return { segredo, comandos: [
    bd.prepare('INSERT INTO sessoes (hash, conta, criada, usada) VALUES (?, ?, ?, ?)').bind(await sha(segredo), conta, quando, quando),
    bd.prepare('DELETE FROM sessoes WHERE conta = ?1 AND hash NOT IN (SELECT hash FROM sessoes WHERE conta = ?1 ORDER BY criada DESC, rowid DESC LIMIT ?2)').bind(conta, MAX_APARELHOS),
  ] };
}

/** O que a cliente ve. `c` e a linha de contas. */
async function mostrar(bd, c) {
  // quem provou o numero ve tambem os pedidos dele, estejam em que conta for: nada muda de dono, e so a leitura
  // o "+" deixa o banco usar o indice da conta e o do telefone, sem ler todos os pedidos da loja
  const quais = c.confirmada ? 'seq IN (SELECT seq FROM pedidos WHERE conta = ?1 AND +loja = ?2 UNION ALL SELECT seq FROM pedidos WHERE loja = ?2 AND telefone = ?3)' : 'conta = ?1 AND +loja = ?2';
  const { results } = await bd.prepare(`SELECT id, numero, criado, estado, pago_direto, itens,
      EXISTS (SELECT 1 FROM pagamentos g WHERE g.pedido = p.id AND g.estado = 'pago' AND g.cobre = 1) AS pg
    FROM pedidos p WHERE ${quais} ORDER BY seq DESC LIMIT 100`).bind(c.id, c.loja, ...(c.confirmada ? [c.telefone] : [])).all();
  return { nome: c.nome, telefone: c.telefone, confirmada: !!c.confirmada, entrega: c.entrega, gostos: JSON.parse(c.gostos), favoritos: JSON.parse(c.favoritos),
    pedidos: results.map((p) => ({ id: p.id, numero: p.numero, criado: p.criado, estado: p.estado, total: totalDe(p), pago: !!p.pg || p.pago_direto > 0,
      itens: JSON.parse(p.itens).map(({ t, id, nome, tipo, desenho, qtd, aprovada, preco }) => ({ t, id, nome, tipo, desenho, qtd, aprovada, preco })) })) };
}

async function criar(bd, req, slug, agora) {
  const v = await corpoJson(req, 4000), nome = texto(v.nome, 60), telefone = fone(v.telefone);
  const ids = lista(v.pedidos ?? [], 30).filter((x) => typeof x === 'string' && /^[0-9a-f]{32}$/.test(x));
  exigir(!await ligada(bd, req, slug), 409, 'ligada');
  await limitar(bd, req, `conta:${slug}`, POR_HORA_CRIAR, agora);
  const id = sorteio(16), quando = agora.toISOString(), a = await aparelho(bd, id, agora);
  await bd.batch([
    bd.prepare('INSERT INTO contas (id, loja, nome, telefone, confirmada, criada, usada) VALUES (?, ?, ?, ?, 0, ?, ?)').bind(id, slug, nome, telefone, quando, quando),
    ...a.comandos,
    // so os pedidos que o aparelho conhece, desta loja, sem conta e com o mesmo numero
    ...(ids.length ? [bd.prepare(`UPDATE pedidos SET conta = ? WHERE loja = ? AND telefone = ? AND conta IS NULL AND id IN (${ids.map(() => '?').join(', ')})`).bind(id, slug, telefone, ...ids)] : []),
  ]);
  const c = { id, loja: slug, nome, telefone, confirmada: 0, entrega: '', gostos: '[]', favoritos: '[]' };
  return comCookie(json(await mostrar(bd, c), 201), slug, a.segredo);
}

async function ver(bd, c, slug, agora) {
  const r = json(await mostrar(bd, c));
  if (c.vista >= haDias(agora, 1)) return r;
  const quando = agora.toISOString();
  await bd.batch([
    bd.prepare('UPDATE sessoes SET usada = ? WHERE hash = ?').bind(quando, c.hash),
    bd.prepare('UPDATE contas SET usada = ? WHERE id = ?').bind(quando, c.id),
  ]);
  return comCookie(r, slug, c.segredo);
}

const refs = (v) => unir(lista(v, MAX_FAVORITOS).map((x) => {
  exigir(typeof x === 'string' && /^[pk]:[^\u0000-\u001f\u007f]{1,60}$/.test(x), 400, 'dados');
  return x;
}), [], MAX_FAVORITOS);

/** So grava o que veio: mudar o nome num aparelho nao desfaz o favorito marcado em outro. */
async function mudar(bd, req, c, agora) {
  const v = await corpoJson(req, 60000), novo = {};
  if (v.nome !== undefined) novo.nome = texto(v.nome, 60);
  if (v.entrega !== undefined) { exigir(['', 'retirar', 'entregar'].includes(v.entrega), 400, 'dados'); novo.entrega = v.entrega; }
  if (v.gostos !== undefined) novo.gostos = JSON.stringify(unir(lista(v.gostos, MAX_GOSTOS).map((x) => texto(x, 80)), [], MAX_GOSTOS));
  const inteira = v.favoritos === undefined ? null : refs(v.favoritos), poe = refs(v.favoritar ?? []), tira = new Set(refs(v.desfavoritar ?? []));
  const mexe = inteira !== null || poe.length > 0 || tira.size > 0;

  for (let volta = 0, atual = c; ; volta++) {
    exigir(volta < VOLTAS, 409, 'ocupado');
    const campos = { ...novo, usada: agora.toISOString() };
    if (mexe) campos.favoritos = JSON.stringify(unir((inteira ?? JSON.parse(atual.favoritos)).filter((r) => !tira.has(r)), poe, MAX_FAVORITOS));
    // a lista so e trocada se ainda for a que foi lida; se outro aparelho mudou no meio, le de novo e refaz
    const nomes = Object.keys(campos), feito = await bd.prepare(`UPDATE contas SET ${nomes.map((k) => `${k} = ?`).join(', ')} WHERE id = ?${mexe ? ' AND favoritos = ?' : ''} RETURNING *`)
      .bind(...Object.values(campos), c.id, ...(mexe ? [atual.favoritos] : [])).first();
    if (feito) return json(await mostrar(bd, feito));
    atual = await bd.prepare('SELECT * FROM contas WHERE id = ?').bind(c.id).first();
    if (!atual) return semConta(req, c.loja);
  }
}

/** Quem provou o numero apaga tudo dele nesta loja. Quem so digitou apaga so a propria conta. */
async function apagar(bd, c) {
  const quais = c.confirmada ? 'SELECT id FROM contas WHERE loja = ?1 AND telefone = ?2' : 'SELECT id FROM contas WHERE loja = ?1 AND id = ?2';
  const par = [c.loja, c.confirmada ? c.telefone : c.id];
  await bd.batch([
    bd.prepare(`UPDATE pedidos SET conta = NULL WHERE loja = ?1 AND conta IN (${quais})`).bind(...par),
    bd.prepare(`DELETE FROM sessoes WHERE conta IN (${quais})`).bind(...par),
    ...(c.confirmada ? [bd.prepare('DELETE FROM acessos WHERE loja = ? AND telefone = ?').bind(...par)] : []),
    bd.prepare(`DELETE FROM contas WHERE id IN (${quais})`).bind(...par),
  ]);
  return comCookie(json({ ok: true }), c.loja, '', 0);
}

async function sair(bd, req, slug) {
  const v = lerCookie(req, slug);
  if (HEX64.test(v ?? '')) await bd.prepare('DELETE FROM sessoes WHERE hash = ? AND conta IN (SELECT id FROM contas WHERE loja = ?)').bind(await sha(v), slug).run();
  return comCookie(json({ ok: true }), slug, '', 0);
}

// ---------- link de entrada ----------
async function codigoDe(bd, req, slug, oque, agora) {
  const { codigo, tentativa } = await corpoJson(req, 500);
  await limitar(bd, req, `${oque}:${slug}`, POR_HORA_LINK, agora);
  exigir(typeof codigo === 'string' && HEX64.test(codigo), 404, 'acesso');
  return { hash: await sha(codigo), tentativa: typeof tentativa === 'string' && /^[0-9a-f]{32}$/.test(tentativa) ? tentativa : null };
}

/** Olha sem gastar: a pagina pergunta "Entrar como Rosa?" antes. */
async function espiar(bd, req, slug, agora) {
  const { hash } = await codigoDe(bd, req, slug, 'ver', agora);
  const g = await bd.prepare('SELECT nome, telefone FROM acessos WHERE hash = ? AND loja = ? AND expira > ? AND usado IS NULL').bind(hash, slug, agora.toISOString()).first();
  exigir(g, 404, 'acesso');
  const t = g.telefone;
  return json({ nome: g.nome, telefone: `(${t.slice(0, 2)}) ${t.length === 11 ? t[2] : ''}••••-${t.slice(-4)}` });
}

async function entrar(bd, req, slug, agora) {
  const { hash, tentativa } = await codigoDe(bd, req, slug, 'entrar', agora), quando = agora.toISOString();
  // marcar e ler num comando so: de dois toques ao mesmo tempo, um nao acha nada.
  // A mesma tentativa passa de novo por 10 minutos: a resposta pode ter se perdido no caminho.
  const g = await bd.prepare(`UPDATE acessos SET usado = COALESCE(usado, ?1), tentativa = ?2 WHERE hash = ?3 AND loja = ?4
      AND ((usado IS NULL AND expira > ?1) OR (tentativa = ?2 AND usado > ?5)) RETURNING nome, telefone`)
    .bind(quando, tentativa, hash, slug, new Date(agora - REPETIR_MIN * 60000).toISOString()).first();
  exigir(g, 404, 'acesso');
  const antes = await ligada(bd, req, slug), novo = sorteio(16);
  // o indice unico deixa so uma conta confirmada por numero
  await bd.prepare('INSERT OR IGNORE INTO contas (id, loja, nome, telefone, confirmada, criada, usada) VALUES (?, ?, ?, ?, 1, ?, ?)').bind(novo, slug, g.nome, g.telefone, quando, quando).run();
  const c = await bd.prepare('SELECT * FROM contas WHERE loja = ? AND telefone = ? AND confirmada = 1').bind(slug, g.telefone).first();
  const junta = !!antes && !antes.confirmada && antes.telefone === g.telefone;
  if (junta) {
    if (c.id === novo) c.nome = antes.nome; // o nome que ela mesma escreveu
    c.entrega ||= antes.entrega;
    c.gostos = JSON.stringify(unir(JSON.parse(c.gostos), JSON.parse(antes.gostos), MAX_GOSTOS));
    c.favoritos = JSON.stringify(unir(JSON.parse(c.favoritos), JSON.parse(antes.favoritos), MAX_FAVORITOS));
  }
  const a = await aparelho(bd, c.id, agora);
  await bd.batch([
    ...(junta ? [
      bd.prepare('UPDATE pedidos SET conta = ? WHERE conta = ?').bind(c.id, antes.id),
      bd.prepare('DELETE FROM sessoes WHERE conta = ?').bind(antes.id),
      bd.prepare('DELETE FROM contas WHERE id = ?').bind(antes.id),
    ] : []),
    ...(antes ? [bd.prepare('DELETE FROM sessoes WHERE hash = ?').bind(antes.hash)] : []),
    bd.prepare('UPDATE pedidos SET conta = ? WHERE loja = ? AND telefone = ? AND conta IS NULL').bind(c.id, slug, g.telefone),
    junta ? bd.prepare('UPDATE contas SET nome = ?, entrega = ?, gostos = ?, favoritos = ?, usada = ? WHERE id = ?').bind(c.nome, c.entrega, c.gostos, c.favoritos, quando, c.id)
      : bd.prepare('UPDATE contas SET usada = ? WHERE id = ?').bind(quando, c.id),
    // sem tentativa nao ha como repetir: o codigo ja pode sair
    ...(tentativa ? [] : [bd.prepare('DELETE FROM acessos WHERE hash = ?').bind(hash)]),
    ...a.comandos,
  ]);
  return comCookie(json(await mostrar(bd, c)), slug, a.segredo);
}

// ---------- rotas ----------
/** /v1/lojas/:slug/<rota>. Devolve null se a rota nao existe. */
export async function rotearConta(bd, req, slug, rota, agora) {
  const chave = `${req.method} ${rota}`;
  if (!['POST conta', 'GET conta', 'PUT conta', 'DELETE conta', 'POST conta/sair', 'POST entrar/ver', 'POST entrar'].includes(chave)) return null;
  exigir(/^[a-z0-9-]{3,60}$/.test(slug), 404, 'loja');
  // outro site nao escreve em nome da cliente
  if (req.method !== 'GET') exigir(daqui(req), 403, 'origem');
  if (chave === 'POST conta/sair') return sair(bd, req, slug);
  if (req.method === 'POST') {
    exigir(await bd.prepare('SELECT 1 AS s FROM lojas WHERE slug = ?').bind(slug).first(), 404, 'loja');
    return (rota === 'conta' ? criar : rota === 'entrar' ? entrar : espiar)(bd, req, slug, agora);
  }
  const c = await ligada(bd, req, slug);
  if (!c) return semConta(req, slug);
  return req.method === 'GET' ? ver(bd, c, slug, agora) : req.method === 'PUT' ? mudar(bd, req, c, agora) : apagar(bd, c);
}

/** A vendedora pede o link que vai mandar no WhatsApp cadastrado. Um novo cancela o anterior. */
export async function criarAcesso(bd, req, slug, agora) {
  const v = await corpoJson(req, 2000), telefone = fone(v.telefone), nome = texto(v.nome, 200).slice(0, 60).trim();
  const codigo = sorteio(32);
  await bd.batch([
    bd.prepare('DELETE FROM acessos WHERE loja = ? AND telefone = ?').bind(slug, telefone),
    bd.prepare('INSERT INTO acessos (hash, loja, telefone, nome, expira) VALUES (?, ?, ?, ?, ?)').bind(await sha(codigo), slug, telefone, nome, new Date(+agora + DIAS_ACESSO * 864e5).toISOString()),
  ]);
  return json({ url: `${new URL(req.url).origin}/${slug}#entrar/${codigo}` }, 201);
}

/** Comandos da rotina de limpeza. */
export const limpezaContas = (bd, agora) => [
  bd.prepare('DELETE FROM contas WHERE usada < ?').bind(haDias(agora, DIAS_CONTA)),
  bd.prepare('DELETE FROM sessoes WHERE usada < ? OR conta NOT IN (SELECT id FROM contas)').bind(haDias(agora, DIAS_COOKIE)),
  bd.prepare('UPDATE pedidos SET conta = NULL WHERE conta IS NOT NULL AND conta NOT IN (SELECT id FROM contas)'),
  bd.prepare('DELETE FROM acessos WHERE (usado IS NULL AND expira <= ?) OR usado <= ?').bind(agora.toISOString(), new Date(agora - REPETIR_MIN * 60000).toISOString()),
];
