// Cobrancas e pagamentos. "cobranca" e uma tentativa (um Pix, um link de cartao); "pagamento" e dinheiro que entrou de verdade.
// Um pedido pode ter mais de um pagamento (pagou em dobro): todos ficam registrados e vao para o app.
import { exigir, json, corpoJson, sorteio } from './comum.js';
import * as mp from './mercadopago.js';
import { copiaECola } from './pix.js';

const CONFERIR_A_CADA = 5000;            // ms entre consultas por pedido, quando a cliente fica olhando a pagina
const POR_PEDIDO = 10;                   // cobrancas novas por pedido em 24 h
const MINUTOS_MIN = 30, MINUTOS_MAX = 1440; // o Mercado Pago aceita Pix de 30 min a 30 dias
const CRIANDO = 40000;                   // passou disso, quem estava criando morreu no caminho
const RECEBIDO = ['pago', 'devolvido', 'contestado'];
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
const tentar = async (f) => { try { return await f(); } catch (e) { if (!(e instanceof mp.ErroMP)) throw e; return null; } };

const configurado = (env) => !!(env.MP_TOKEN && env.MP_ASSINATURA && env.MP_LOJA);
/** O token e de uma conta so: apenas a loja escrita em MP_LOJA recebe por ele. */
export const temPagamento = (env, slug) => configurado(env) && env.MP_LOJA === slug;
export const podePagar = (env, loja) => temPagamento(env, loja.slug) && !!loja.pagar_online;
export const totalDe = (p) => JSON.parse(p.itens).reduce((s, i) => s + i.preco * (p.estado === 'novo' ? i.qtd : i.aprovada ?? 0), 0);

const todas = async (q) => (await q.all()).results;
const lerPedido = (bd, id) => bd.prepare('SELECT * FROM pedidos WHERE id = ?').bind(id).first();
const vivas = (bd, pedido) => todas(bd.prepare("SELECT * FROM cobrancas WHERE pedido = ? AND estado = 'aberta'").bind(pedido));
const encerrar = (bd, id) => bd.prepare("UPDATE cobrancas SET estado = 'encerrada', analise = 0, copia = NULL, qr = NULL, url = NULL WHERE id = ?").bind(id).run();
const emAnalise = async (bd, pedido, id = null) => !!await bd.prepare("SELECT 1 AS s FROM cobrancas WHERE pedido = ?1 AND estado = 'aberta' AND analise = 1 AND (?2 IS NULL OR id = ?2)").bind(pedido, id).first();
// conta tambem o Pix direto que a vendedora confirmou: nao se cobra de novo
const jaPago = async (bd, pedido) => !!await bd.prepare(`SELECT 1 AS s FROM pagamentos WHERE pedido = ?1 AND cobre = 1 AND estado IN ('pago', 'contestado')
  UNION ALL SELECT 1 FROM pedidos WHERE id = ?1 AND pago_direto > 0`).bind(pedido).first();

/** O que a cliente ve. Pagamento menor que a cobranca nao conta como pago, mas vai para o app. */
export async function situacao(env, p, loja, agora) {
  const bd = env.BD, todos = await todas(bd.prepare('SELECT * FROM pagamentos WHERE pedido = ? ORDER BY seq').bind(p.id)), pg = todos.filter((x) => x.cobre);
  const abertas = (await vivas(bd, p.id)).filter((c) => c.analise || c.expira > agora.toISOString());
  // o copia e cola leva a chave: so para pedido aprovado e sem dinheiro nenhum a caminho ou recebido
  const total = totalDe(p), deve = loja.pix && p.estado === 'aprovado' && total > 0 && !p.pago_direto
    && !todos.some((x) => x.estado === 'pago' || x.estado === 'contestado') && !await emAnalise(bd, p.id);
  const pix = deve ? JSON.parse(loja.pix) : null;
  const base = { ligado: podePagar(env, loja), direto: pix && { copiaECola: copiaECola(pix, total, p.numero), valor: total, nome: pix.nome } };
  const soma = (l) => l.reduce((s, x) => s + x.valor, 0), de = (estado) => { const l = pg.filter((x) => x.estado === estado); return l.length && { ...base, estado, forma: l.at(-1).forma, valor: soma(l) }; };
  const porFora = p.pago_direto && { ...base, estado: 'pago', forma: 'pix', valor: p.pago_direto + soma(pg.filter((x) => x.estado === 'pago')) };
  return (porFora ? de('contestado') || porFora : de('pago') || de('contestado'))
    || (abertas.length && { ...base, estado: 'esperando', forma: abertas.at(-1).forma, valor: abertas.at(-1).valor, ...(abertas.some((c) => c.analise) ? { forma: 'cartao', analise: true } : {}) })
    || de('devolvido') || { ...base, estado: 'nenhum', forma: null, valor: 0 };
}

/** Guarda o dinheiro que entrou. Leitura repetida nao muda nada; leitura mais velha nao desfaz a mais nova. */
async function registrar(bd, c, l) {
  if (!RECEBIDO.includes(l.estado) || l.referencia !== c.id) return;
  if (!l.real) { console.error('Mercado Pago: pagamento em outra moeda, nao registrado'); return; }
  const chave = `${c.forma}:${l.recurso}`, antes = await bd.prepare('SELECT * FROM pagamentos WHERE recurso = ?').bind(chave).first();
  if (antes && antes.estado === l.estado && antes.valor === l.valor && antes.devolvido === l.devolvido) return;
  const ordem = (x) => `CASE ${x}estado WHEN 'pago' THEN 0 WHEN 'contestado' THEN 1 ELSE 2 END`;
  await bd.batch([
    bd.prepare('UPDATE lojas SET pag_seq = pag_seq + 1 WHERE slug = ?').bind(c.loja),
    bd.prepare(`INSERT INTO pagamentos (recurso, seq, cobranca, pedido, loja, forma, estado, valor, devolvido, cobre, versao, quando)
      VALUES (?, (SELECT pag_seq FROM lojas WHERE slug = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (recurso) DO UPDATE SET seq = excluded.seq, estado = excluded.estado, valor = excluded.valor, devolvido = excluded.devolvido, cobre = excluded.cobre, versao = excluded.versao
      WHERE excluded.versao > pagamentos.versao OR (excluded.versao = pagamentos.versao AND (${ordem('excluded.')} > ${ordem('pagamentos.')}
        OR (excluded.estado = pagamentos.estado AND excluded.devolvido > pagamentos.devolvido)))`)
      .bind(chave, c.loja, c.id, c.pedido, c.loja, c.forma, l.estado, l.valor, l.devolvido, l.valor >= c.valor ? 1 : 0, l.versao, new Date(l.quando || Date.now()).toISOString()),
  ]);
}

/** Pergunta ao Mercado Pago como esta a cobranca. Devolve true se ela continua aberta. */
async function conferir(env, c, agora, leituras) {
  const bd = env.BD, pix = c.forma === 'pix';
  const l = leituras || (pix ? (c.recurso ? [await mp.consultarOrder(env, c.recurso)] : []) : await mp.procurarPagamentos(env, c.id));
  for (const x of l) await registrar(bd, c, x);
  const minhas = l.filter((x) => x.referencia === c.id && (x.real || x.estado !== 'pago')), entrou = minhas.some((x) => RECEBIDO.includes(x.estado)), espera = minhas.some((x) => x.estado === 'pendente');
  const acabou = c.estado === 'encerrada' || entrou || (pix ? minhas.some((x) => x.estado === 'morta') : !espera && !leituras && Date.parse(c.expira) + 120000 < +agora);
  if (!acabou) {
    // cartao em analise: o link pode vencer, mas a cliente continua esperando a resposta
    if (!pix && c.estado === 'aberta' && !!c.analise !== espera) await bd.prepare('UPDATE cobrancas SET analise = ? WHERE id = ?').bind(espera ? 1 : 0, c.id).run();
    return true;
  }
  if (c.estado !== 'encerrada') {
    await encerrar(bd, c.id);
    if (entrou && !pix && c.recurso) await tentar(() => mp.vencerCartao(env, c.recurso, agora)); // o mesmo link nao deve ser pago duas vezes
  }
  if (entrou && await jaPago(bd, c.pedido)) for (const outra of await vivas(bd, c.pedido)) await fechar(env, outra, agora);
  return false;
}

/** Fecha uma cobranca que nao vale mais. Se o Mercado Pago nao deixar, ela continua aberta e a rotina tenta de novo. */
async function fechar(env, c, agora) {
  return !!await tentar(async () => {
    if (await conferir(env, c, agora)) {
      if (c.forma === 'pix') await mp.cancelarPix(env, c.id, c.recurso); else await mp.vencerCartao(env, c.recurso, agora);
      // vencer o link nao desfaz um cartao em analise: ele ainda pode ser aprovado, entao continua contando
      if (await emAnalise(env.BD, c.pedido, c.id)) return false;
      await encerrar(env.BD, c.id);
    }
    return true;
  });
}

/** Depois que a vendedora mexe no pedido: cobranca de outro valor, ou de pedido que nao esta mais aprovado, e fechada. */
export async function acertarCobrancas(env, pedidoId, agora) {
  if (!configurado(env)) return;
  const p = await lerPedido(env.BD, pedidoId), vale = p.estado === 'aprovado' && !p.pago_direto ? totalDe(p) : -1;
  for (const c of await vivas(env.BD, pedidoId)) if (c.valor !== vale) await fechar(env, c, agora);
}

const resposta = (c) => json(c.forma === 'pix' ? { copiaECola: c.copia, qr: c.qr, expira: c.expira, valor: c.valor } : { url: c.url });

export async function cobrar(env, req, pedidoId, forma, agora) {
  const bd = env.BD, corpo = await corpoJson(req, 2000);
  const p = /^[0-9a-f]{32}$/.test(pedidoId) ? await lerPedido(bd, pedidoId) : null;
  exigir(p, 404, 'pedido');
  const loja = await bd.prepare('SELECT * FROM lojas WHERE slug = ?').bind(p.loja).first();
  exigir(podePagar(env, loja), 503, 'pagamento');
  const total = totalDe(p), livre = async () => exigir(!await jaPago(bd, p.id), 409, 'pago');
  await livre();
  // com a chave da vendedora cadastrada, o Pix e o direto: o do Mercado Pago nao nasce mais
  exigir(p.estado === 'aprovado' && total > 0 && !(forma === 'pix' && loja.pix), 409, 'estado');
  // o Mercado Pago exige o e-mail no Pix; ele segue para la e nao fica guardado aqui
  const email = typeof corpo.email === 'string' ? corpo.email.trim() : '';
  if (forma === 'pix') exigir(email.length <= 128 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(email), 400, 'email');

  // cartao que o Mercado Pago ainda esta analisando pode ser aprovado depois: cobrar de novo agora seria cobrar duas vezes
  for (const c of await vivas(bd, p.id)) if (c.forma === 'cartao') exigir(await tentar(async () => { await conferir(env, c, agora); return true; }), 503, 'pagamento');
  await livre();
  exigir(!await emAnalise(bd, p.id), 409, 'analise');

  const id = sorteio(16), minutos = Math.floor(Math.min(MINUTOS_MAX, Math.max(MINUTOS_MIN, p.reserva_ate ? (Date.parse(p.reserva_ate) - agora) / 60000 : MINUTOS_MAX)));
  const expira = +agora + minutos * 60000;
  for (let volta = 0; ; volta++) {
    exigir(volta < 25, 503, 'pagamento');
    const c = await bd.prepare("SELECT * FROM cobrancas WHERE pedido = ? AND forma = ? AND estado <> 'encerrada'").bind(p.id, forma).first();
    if (c?.estado === 'aberta') {
      if (c.valor === total && (c.analise || Date.parse(c.expira) > +agora + 60000)) return resposta(c);
      exigir(await fechar(env, c, agora), 503, 'pagamento');
      await livre();
      continue;
    }
    if (c) { // outro toque esta criando agora: espera o dele, para nao nascerem dois
      if (Date.now() - Date.parse(c.criada) > CRIANDO) await encerrar(bd, c.id); else await pausa(400);
      continue;
    }
    // trocou de forma: fecha a outra antes, para nao pagar em dobro
    for (const outra of await vivas(bd, p.id)) await fechar(env, outra, agora);
    await livre();
    exigir(!await emAnalise(bd, p.id), 409, 'analise');
    const { n } = await bd.prepare('SELECT COUNT(*) AS n FROM cobrancas WHERE pedido = ? AND criada > ?').bind(p.id, new Date(agora - 864e5).toISOString()).first();
    exigir(n < POR_PEDIDO, 429, 'muitos');
    // o indice unico deixa so uma cobranca viva por pedido e forma
    const minha = await bd.prepare(`INSERT OR IGNORE INTO cobrancas (id, pedido, loja, forma, valor, estado, expira, criada, conferida) VALUES (?, ?, ?, ?, ?, 'criando', ?, ?, ?) RETURNING id`)
      .bind(id, p.id, p.loja, forma, total, new Date(expira).toISOString(), agora.toISOString(), agora.toISOString()).first();
    if (minha) break;
  }
  const dados = { id, valor: total, titulo: `Pedido ${p.numero} - ${loja.nome}`, email, minutos, expira, volta: `${new URL(req.url).origin}/${p.loja}#pedido/${p.id}` };
  const nova = await tentar(() => (forma === 'pix' ? mp.criarPix : mp.criarCartao)(env, dados));
  if (!nova) { await encerrar(bd, id); exigir(false, 503, 'pagamento'); } // ninguem viu o codigo; se nasceu la, vence sozinho
  await bd.prepare("UPDATE cobrancas SET estado = 'aberta', recurso = ?, copia = ?, qr = ?, url = ?, expira = ? WHERE id = ? AND estado = 'criando'")
    .bind(nova.recurso, nova.copia, nova.qr, nova.url, new Date(nova.expira || expira).toISOString(), id).run();
  // o pedido pode ter mudado enquanto a cobranca nascia
  const c = await bd.prepare('SELECT * FROM cobrancas WHERE id = ?').bind(id).first(), depois = await lerPedido(bd, p.id);
  if (depois?.estado !== 'aprovado' || totalDe(depois) !== total || await jaPago(bd, p.id)) {
    if (c.estado === 'aberta') await fechar(env, c, agora);
    await livre();
    exigir(false, 409, 'estado');
  }
  exigir(c.estado === 'aberta', 503, 'pagamento');
  return resposta(c);
}

/** Pix do Mercado Pago que sobrou depois que a vendedora cadastrou a chave. */
const trocadaPeloDireto = async (bd, c) => c.forma === 'pix' && !!await bd.prepare('SELECT 1 AS s FROM lojas WHERE slug = ? AND pix IS NOT NULL').bind(c.loja).first();

/** Se o aviso se perdeu, a propria cliente olhando a pagina resolve. No maximo uma consulta a cada poucos segundos. */
export async function conferirPedido(env, pedidoId, agora) {
  if (!configurado(env)) return;
  // Pix aberto com a chave cadastrada e fechado ja na primeira olhada; se nao der, volta ao ritmo normal
  const l = await todas(env.BD.prepare(`UPDATE cobrancas SET conferida = ?1 WHERE pedido = ?2 AND estado = 'aberta' AND (conferida < ?3
    OR (conferida = criada AND forma = 'pix' AND EXISTS (SELECT 1 FROM lojas WHERE slug = cobrancas.loja AND pix IS NOT NULL))) RETURNING *`)
    .bind(agora.toISOString(), pedidoId, new Date(agora - CONFERIR_A_CADA).toISOString()));
  for (const c of l) if (await trocadaPeloDireto(env.BD, c)) await fechar(env, c, agora); else await tentar(() => conferir(env, c, agora));
}

/** Rotina: confere as abertas e as dos ultimos 3 dias, e tenta de novo fechar as que perderam a validade. */
export async function vigiar(env, agora = new Date()) {
  if (!configurado(env)) return;
  const bd = env.BD, ha = (ms) => new Date(agora - ms).toISOString();
  await bd.prepare("UPDATE cobrancas SET estado = 'encerrada' WHERE estado = 'criando' AND criada < ?").bind(ha(5 * 60000)).run();
  // poucas por vez: o plano gratis limita as consultas de cada execucao
  for (const c of await todas(bd.prepare("SELECT * FROM cobrancas WHERE estado = 'aberta' OR (criada > ? AND recurso IS NOT NULL) ORDER BY conferida LIMIT 6").bind(ha(3 * 864e5)))) {
    await bd.prepare('UPDATE cobrancas SET conferida = ? WHERE id = ?').bind(agora.toISOString(), c.id).run();
    const p = c.estado === 'aberta' ? await lerPedido(bd, c.pedido) : null;
    if (c.estado === 'aberta' && (p?.estado !== 'aprovado' || p.pago_direto || totalDe(p) !== c.valor || await trocadaPeloDireto(bd, c))) await fechar(env, c, agora);
    else await tentar(() => conferir(env, c, agora));
  }
}

/** Aviso do Mercado Pago. So serve de campainha: o que vale e a consulta. */
export async function receberAviso(env, req, busca, agora) {
  exigir(configurado(env), 503, 'pagamento');
  const id = busca.get('data.id') || '', tipo = busca.get('type') || '';
  exigir(await mp.assinaturaValida(env.MP_ASSINATURA, req.headers.get('x-signature'), req.headers.get('x-request-id'), id), 401, 'assinatura');
  const order = /^orders?$/.test(tipo), ok = () => json({ ok: true });
  if ((!order && tipo !== 'payment') || !/^[\w-]{1,80}$/.test(id)) return ok();
  try {
    let l;
    try { l = await (order ? mp.consultarOrder : mp.consultarPagamento)(env, id); } catch (e) {
      if (e instanceof mp.ErroMP && (e.status === 404 || e.status === 400)) return ok(); // nao existe nesta conta
      throw e;
    }
    const c = typeof l.referencia === 'string' ? await env.BD.prepare('SELECT * FROM cobrancas WHERE id = ?').bind(l.referencia).first() : null;
    if (!c) return ok(); // venda de fora da loja
    // um Pix pode avisar tambem como "payment": nesse caso vale a order, para nao contar duas vezes
    const direto = order === (c.forma === 'pix') && (!order || !c.recurso || c.recurso === l.recurso);
    await conferir(env, c, agora, direto ? [l] : undefined);
  } catch (e) {
    if (!(e instanceof mp.ErroMP)) throw e;
    exigir(false, 503, 'pagamento'); // ele avisa de novo
  }
  return ok();
}

export async function buscarPagamentos(bd, slug, depois) {
  exigir(/^\d{1,15}$/.test(depois), 400, 'dados');
  const l = await todas(bd.prepare('SELECT seq, recurso AS id, pedido, forma, estado, valor, devolvido, quando FROM pagamentos WHERE loja = ? AND seq > ? ORDER BY seq LIMIT 50').bind(slug, Number(depois)));
  return json({ mais: l.length === 50, pagamentos: l.map((x) => ({ ...x })) });
}
