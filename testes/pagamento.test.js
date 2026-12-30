import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ligarServidor, SLUG } from './servidor-local.mjs';
import { limpar } from '../servidor/src/index.js';
import { vigiar } from '../servidor/src/pagamento.js';
import { paraValor, paraCentavos, assinaturaValida } from '../servidor/src/mercadopago.js';

const VITRINE = { nome: 'Loja da Joana', vendedora: 'Joana', whatsapp: '11900001234', aberta: true, pagarOnline: true, itens: [{ t: 'p', id: 'a', nome: 'A', preco: 1990 }], livre: { a: 9 } };
const EMAIL = { email: 'ana@exemplo.com' };
async function cena({ aprovadas = [2], reservaAte = null } = {}) {
  const s = ligarServidor({ pagamento: true });
  assert.equal((await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: VITRINE })).status, 200);
  s.ler = async (c, o) => { const r = await s.pedir(c, o); return { status: r.status, ...await r.json() }; };
  s.novo = async (chave = 'c') => (await s.ler(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: chave.repeat(32), nome: 'Ana', telefone: '11900001111', entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 3, preco: 1990 }] } })).id;
  s.mudar = (id, estado, q = aprovadas) => s.ler(`/v1/minha/pedidos/${id}`, { metodo: 'PUT', chave: true, corpo: { estado, aprovadas: q, reservaAte } });
  s.ver = (id) => s.ler('/v1/acompanhar/' + id);
  s.pg = async (id) => (await s.ver(id)).pagamento;
  s.pix = (id, corpo = EMAIL) => s.ler(`/v1/acompanhar/${id}/pix`, { metodo: 'POST', corpo });
  s.cartao = (id) => s.ler(`/v1/acompanhar/${id}/cartao`, { metodo: 'POST', corpo: {} });
  s.lista = async (depois = 0) => (await s.ler(`/v1/minha/pagamentos?depois=${depois}`, { chave: true })).pagamentos;
  s.vezes = (metodo, re) => s.mp.chamadas.filter((c) => c.metodo === metodo && re.test(c.caminho)).length;
  s.id = await s.novo();
  if (aprovadas) await s.mudar(s.id, 'aprovado');
  s.order = () => s.mp.orders.get(s.cobranca(s.id, 'pix').recurso);
  return s;
}
const criou = (s) => s.vezes('POST', /^\/v1\/orders$/);
const relogio = (t) => { t.mock.timers.enable({ apis: ['Date'], now: Date.now() }); return (ms) => t.mock.timers.tick(ms); };

test('dinheiro vira texto e volta sem perder centavo', () => {
  for (const c of [1, 9, 10, 99, 100, 1005, 1990, 3980, 113, 1999999999]) assert.deepEqual([paraCentavos(paraValor(c)), paraCentavos(c / 100)], [c, c]);
  assert.deepEqual([paraValor(5), paraValor(3980), paraCentavos('40'), paraCentavos('24.5')], ['0.05', '39.80', 4000, 2450]);
  for (const v of [null, '', '-1', '1,50', '1.999', 'NaN', {}, 1e21]) assert.equal(paraCentavos(v), null);
});
test('Pix: cobra o aprovado, calculado aqui, e fica pago so depois da consulta', async () => {
  const s = await cena();
  assert.deepEqual(await s.pg(s.id), { ligado: true, direto: null, estado: 'nenhum', forma: null, valor: 0 });
  const p = await s.pix(s.id, { ...EMAIL, valor: 1, total: 1 });
  assert.deepEqual([p.status, p.valor, (await s.ver(s.id)).total], [200, 3980, 3980]);
  assert.ok(p.copiaECola && Buffer.from(p.qr, 'base64').subarray(1, 4).toString() === 'PNG' && Date.parse(p.expira) > Date.now());
  assert.equal(s.order().total_amount, '39.80');
  assert.deepEqual(await s.pg(s.id), { ligado: true, direto: null, estado: 'esperando', forma: 'pix', valor: 3980 });
  assert.equal((await s.avisar('order', s.order().id)).status, 200); // aviso sem pagamento nao prova nada
  assert.equal((await s.pg(s.id)).estado, 'esperando');
  assert.equal((await s.pagar(s.id, 'pix')).status, 200);
  assert.deepEqual(await s.pg(s.id), { ligado: true, direto: null, estado: 'pago', forma: 'pix', valor: 3980 });
  const [l] = await s.lista();
  assert.deepEqual([l.pedido, l.forma, l.estado, l.valor, l.devolvido], [s.id, 'pix', 'pago', 3980, 0]);
  assert.deepEqual([(await s.pix(s.id)).erro, (await s.cartao(s.id)).erro], ['pago', 'pago']);
});
test('e-mail nao fica guardado e nada da cliente aparece no banco de cobrancas', async () => {
  const s = await cena(); await s.pix(s.id);
  assert.ok(!JSON.stringify([s.sql.prepare('SELECT * FROM cobrancas').all(), await s.ver(s.id)]).includes('ana@'));
  for (const email of [undefined, '', 'x', 'a@b', 'a b@c.com', 5, 'a@b.com,c@d.com', 'x'.repeat(130) + '@a.com']) assert.equal((await s.pix(s.id, { email })).erro, 'email');
});
test('dois toques ao mesmo tempo dao o mesmo Pix; repetir reutiliza', async () => {
  const s = await cena(); s.mp.demora = 30;
  const l = await Promise.all([s.pix(s.id), s.pix(s.id, { email: 'outro@exemplo.com' }), s.pix(s.id)]);
  assert.equal(new Set(l.map((x) => x.copiaECola)).size, 1);
  assert.equal((await s.pix(s.id)).copiaECola, l[0].copiaECola);
  assert.equal(criou(s), 1);
});
test('Pix vencido ou de outro valor nao e reutilizado', async (t) => {
  const passar = relogio(t), s = await cena(), um = await s.pix(s.id), o1 = s.order();
  await s.mudar(s.id, 'aprovado', [1]);
  assert.equal(o1.status, 'canceled');
  const dois = await s.pix(s.id);
  assert.deepEqual([dois.valor, dois.copiaECola !== um.copiaECola], [1990, true]);
  passar(25 * 36e5);
  Object.assign(s.order(), { status: 'failed', status_detail: 'expired' });
  assert.equal((await s.pg(s.id)).estado, 'nenhum');
  assert.notEqual((await s.pix(s.id)).copiaECola, dois.copiaECola);
});
test('Pix vence com a reserva, mas nunca antes de 30 minutos', async () => {
  for (const [min, esperado] of [[120, 119], [5, 30], [99999, 1440]]) {
    const s = await cena({ reservaAte: new Date(Date.now() + min * 60000).toISOString() }); await s.pix(s.id);
    const n = Number(/^PT(\d+)M$/.exec(s.mp.chamadas[0].corpo.transactions.payments[0].expiration_time)[1]);
    assert.ok(Math.abs(n - esperado) <= 1, `${min}: ${n}`);
  }
});
test('so se cobra pedido aprovado', async () => {
  const s = await cena({ aprovadas: null });
  assert.equal((await s.ver(s.id)).total, 5970);
  assert.deepEqual([(await s.pix(s.id)).erro, (await s.cartao(s.id)).erro], ['estado', 'estado']);
  for (const e of ['recusado', 'cancelado', 'entregue']) { await s.mudar(s.id, e, [1]); assert.equal((await s.pix(s.id)).erro, 'estado'); }
  await s.mudar(s.id, 'aprovado', [0]); assert.equal((await s.pix(s.id)).erro, 'estado');
  assert.equal((await s.pix('e'.repeat(32))).status, 404);
  assert.equal(s.mp.chamadas.length, 0);
});
test('cartao: link sem boleto nem Pix, volta para o pedido, reutiliza', async () => {
  const s = await cena(), a = await s.cartao(s.id), b = await s.cartao(s.id), c = s.mp.chamadas[0].corpo;
  assert.deepEqual([a.status, a.url, s.mp.preferencias.size], [200, b.url, 1]);
  assert.deepEqual([c.items[0].unit_price, c.back_urls.success, c.expires, c.notification_url], [39.8, `https://loja.teste/${SLUG}#pedido/${s.id}`, true, undefined]);
  await s.pagar(s.id, 'cartao');
  assert.deepEqual(await s.pg(s.id), { ligado: true, direto: null, estado: 'pago', forma: 'cartao', valor: 3980 });
});
test('cartao recusado deixa tentar de novo; em analise continua esperando', async (t) => {
  const passar = relogio(t), s = await cena(); await s.cartao(s.id);
  const ref = s.cobranca(s.id, 'cartao').id, p = s.mp.pagarCartao(ref, 39.8, { status: 'rejected' });
  await s.avisar('payment', p.id); assert.equal((await s.pg(s.id)).estado, 'esperando');
  const q = s.mp.pagarCartao(ref, 39.8, { status: 'in_process' });
  await s.avisar('payment', q.id); passar(26 * 36e5);
  assert.equal((await s.pg(s.id)).estado, 'esperando');
  Object.assign(q, { status: 'approved', date_last_updated: s.mp.agora() }); await s.avisar('payment', q.id);
  assert.equal((await s.pg(s.id)).estado, 'pago'); assert.equal((await s.lista()).length, 1);
});
test('valor adulterado: pagar menos nao quita, mas a vendedora ve o que entrou', async () => {
  const s = await cena(); await s.pix(s.id); s.mp.pagarOrder(s.order(), '0.01');
  assert.equal((await s.avisar('order', s.order().id)).status, 200);
  assert.equal((await s.pg(s.id)).estado, 'nenhum');
  assert.deepEqual((await s.lista()).map((x) => [x.estado, x.valor]), [['pago', 1]]);
  const o = await cena(); await o.cartao(o.id);
  await o.avisar('payment', o.mp.pagarCartao(o.cobranca(o.id, 'cartao').id, 39.8, { currency_id: 'ARS' }).id);
  assert.deepEqual([(await o.pg(o.id)).estado, (await o.lista()).length], ['esperando', 0]);
});
test('assinatura errada, de outro id ou ausente nao entra', async () => {
  const s = await cena(); await s.pix(s.id); s.mp.pagarOrder(s.order()); const n = s.mp.chamadas.length, id = s.order().id;
  for (const r of [await s.avisar('order', id, { segredo: 'x' }), await s.avisar('order', id, { assinado: 'ORD1' }), await s.pedir(`/v1/avisos/mercadopago?data.id=${id}&type=order`, { metodo: 'POST', corpo: {} }),
    await s.pedir(`/v1/avisos/mercadopago?data.id=${id}&type=order`, { metodo: 'POST', corpo: {}, cabecalhos: { 'x-signature': 'ts=1,v1=zz' } })]) assert.equal(r.status, 401);
  assert.equal(s.mp.chamadas.length, n);
  // conta feita a parte: o texto da documentacao, com o id em minusculas
  const v1 = createHash('sha256') && (await import('node:crypto')).createHmac('sha256', 'k').update('id:ord01ab;request-id:r;ts:5;').digest('hex');
  assert.equal(await assinaturaValida('k', `ts=5, v1=${v1}`, 'r', 'ORD01AB'), true);
  assert.equal(await assinaturaValida('', `ts=5,v1=${v1}`, 'r', 'ORD01AB'), false);
});
test('aviso desconhecido, de outro assunto ou de venda de fora: 200 e nada gravado', async () => {
  const s = await cena(), fora = s.mp.pagarCartao('venda-de-fora', 10);
  for (const [t, id] of [['order', 'ORDX'], ['payment', '999'], ['payment', fora.id], ['merchant_order', '1'], ['payment', '..%2F..%2Fusers']]) assert.equal((await s.avisar(t, id, { assinado: decodeURIComponent(id) })).status, 200, `${t} ${id}`);
  assert.equal((await s.lista()).length, 0);
});
test('aviso repetido nao duplica nem muda seq; atrasado nao volta o estado', async () => {
  const s = await cena(); await s.pagar(s.id, 'pix');
  const id = s.order().id, velho = structuredClone(s.order()), [a] = await s.lista();
  await s.avisar('order', id); await s.avisar('payment', '1');
  assert.deepEqual(await s.lista(), [a]);
  await s.devolver(s.id);
  const [b] = await s.lista(a.seq);
  assert.deepEqual([b.estado, b.devolvido, b.seq > a.seq], ['devolvido', 3980, true]);
  s.mp.orders.set(id, velho); await s.avisar('order', id); // leitura velha chegando depois
  assert.deepEqual(await s.lista(), [b]);
  assert.equal((await s.pg(s.id)).estado, 'devolvido');
});
test('Pix que avisa tambem como payment conta uma vez so', async () => {
  const s = await cena(); await s.pagar(s.id, 'pix');
  await s.avisar('payment', s.mp.pagarCartao(s.cobranca(s.id, 'pix').id, 39.8, { payment_type_id: 'bank_transfer' }).id);
  assert.equal((await s.lista()).length, 1);
});
test('devolucao parcial continua pago; total devolvido; contestacao aparece', async () => {
  const s = await cena(); await s.pagar(s.id, 'cartao');
  const [p] = s.mp.pagamentos.values(), muda = async (x) => { Object.assign(p, x, { date_last_updated: s.mp.agora() }); await s.avisar('payment', p.id); const [l] = await s.lista(); return [l.estado, l.valor, l.devolvido, (await s.pg(s.id)).estado]; };
  assert.deepEqual(await muda({ transaction_amount_refunded: 9.9, status_detail: 'partially_refunded' }), ['pago', 3980, 990, 'pago']);
  assert.deepEqual(await muda({ status: 'charged_back' }), ['contestado', 3980, 990, 'contestado']);
  assert.equal((await s.pix(s.id)).erro, 'pago');
  assert.deepEqual(await muda({ status: 'refunded', transaction_amount_refunded: 39.8 }), ['devolvido', 3980, 3980, 'devolvido']);
  assert.equal((await s.pix(s.id)).status, 200); // devolvido pode pagar de novo
  const o = await cena(); await o.pagar(o.id, 'pix'); Object.assign(o.order(), { status: 'charged_back', status_detail: 'in_process', last_updated_date: o.mp.agora() });
  await o.avisar('order', o.order().id); assert.equal((await o.lista())[0].estado, 'contestado');
});
test('cancelar o pedido cancela o Pix; se o dinheiro entrar mesmo assim, aparece', async () => {
  const s = await cena(); await s.pix(s.id); await s.mudar(s.id, 'cancelado');
  assert.equal(s.order().status, 'canceled'); assert.equal((await s.pg(s.id)).estado, 'nenhum');
  const o = await cena(); await o.pix(o.id); o.mp.recusaCancelar = true;
  assert.equal((await o.mudar(o.id, 'cancelado')).ok, true);
  assert.equal(o.cobranca(o.id, 'pix').estado, 'aberta'); // continua sendo vigiada
  await o.pagar(o.id, 'pix');
  const v = await o.ver(o.id); assert.deepEqual([v.estado, v.pagamento.estado], ['cancelado', 'pago']);
  assert.deepEqual((await o.lista()).map((x) => [x.pedido, x.estado, x.valor]), [[o.id, 'pago', 3980]]);
});
test('trocar de forma fecha a outra; em dobro aparecem os dois', async () => {
  const s = await cena(); await s.pix(s.id); await s.cartao(s.id);
  assert.equal(s.order().status, 'canceled');
  const o = await cena(); await o.pix(o.id); o.mp.recusaCancelar = true; await o.cartao(o.id);
  await o.pagar(o.id, 'pix'); await o.pagar(o.id, 'cartao');
  assert.deepEqual((await o.lista()).map((x) => [x.forma, x.estado]), [['pix', 'pago'], ['cartao', 'pago']]);
  assert.equal((await o.pg(o.id)).valor, 7960);
  await o.pagar(o.id, 'cartao'); // o mesmo link pago duas vezes
  assert.equal((await o.lista()).length, 3);
});
test('aviso perdido: acompanhar consulta, no maximo a cada poucos segundos', async (t) => {
  const passar = relogio(t), s = await cena(); await s.pix(s.id); s.mp.pagarOrder(s.order());
  const lidas = () => s.vezes('GET', /orders/);
  await s.ver(s.id); assert.equal(lidas(), 0);
  passar(6000); await Promise.all([s.ver(s.id), s.ver(s.id), s.ver(s.id)]);
  assert.equal(lidas(), 1); assert.equal((await s.pg(s.id)).estado, 'pago');
  passar(60000); await s.ver(s.id); assert.equal(lidas(), 1);
  const c = await cena(); await c.cartao(c.id); c.mp.pagarCartao(c.cobranca(c.id, 'cartao').id, 39.8); passar(6000);
  assert.equal((await c.pg(c.id)).estado, 'pago');
});
test('Mercado Pago fora: 503 ao cobrar e no aviso, e a pagina continua abrindo', async (t) => {
  const passar = relogio(t), s = await cena(); s.mp.fora = true;
  assert.deepEqual([(await s.pix(s.id)).erro, (await s.cartao(s.id)).erro], ['pagamento', 'pagamento']);
  s.mp.fora = false; assert.equal((await s.pix(s.id)).status, 200);
  s.mp.pagarOrder(s.order()); s.mp.fora = true; passar(6000);
  assert.equal((await s.avisar('order', s.order().id)).status, 503);
  assert.equal((await s.pg(s.id)).estado, 'esperando');
  assert.equal((await s.mudar(s.id, 'cancelado')).ok, true);
  s.mp.fora = false; await vigiar(s.env, new Date(Date.now() + 6000));
  assert.equal((await s.lista()).length, 1);
});
test('order que nasce sem o codigo espera ele chegar', async () => {
  const s = await cena(); s.mp.semCodigo = 1;
  assert.ok((await s.pix(s.id)).copiaECola);
});
test('limite de cobrancas por pedido', async () => {
  const s = await cena({ aprovadas: [1] }), st = [];
  for (let i = 0; i < 11; i++) { await s.mudar(s.id, 'aprovado', [1 + i % 2]); st.push((await s.pix(s.id)).status); }
  assert.deepEqual([st.slice(0, 10).every((x) => x === 200), st[10]], [true, 429]);
});
test('pedido que muda enquanto o Pix nasce nao fica com cobranca errada', async () => {
  const s = await cena(); s.mp.demora = 60;
  const p = s.pix(s.id); await new Promise((ok) => setTimeout(ok, 20)); await s.mudar(s.id, 'cancelado');
  assert.equal((await p).erro, 'estado'); assert.equal([...s.mp.orders.values()][0].status, 'canceled');
});
test('outra loja nao recebe na conta desta, nem ve os pagamentos dela', async () => {
  const s = await cena(), chave = 'outra-1.' + 'cd'.repeat(32); await s.pagar(s.id, 'pix');
  s.sql.prepare('INSERT INTO lojas (slug, chave_hash, nome, vendedora) VALUES (?, ?, ?, ?)').run('outra-1', createHash('sha256').update('cd'.repeat(32)).digest('hex'), 'Outra', 'Outra');
  await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave, corpo: VITRINE });
  assert.deepEqual([(await s.ler('/v1/lojas/outra-1')).pagamento, (await s.ler('/v1/minha', { chave })).pagamento], [false, false]);
  const { id } = await s.ler('/v1/lojas/outra-1/pedidos', { metodo: 'POST', corpo: { chave: 'f'.repeat(32), nome: 'Bia', telefone: '11900002222', entrega: 'retirar', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1990 }] } });
  await s.ler(`/v1/minha/pedidos/${id}`, { metodo: 'PUT', chave, corpo: { estado: 'aprovado', aprovadas: [1] } });
  assert.deepEqual([(await s.pix(id)).erro, (await s.cartao(id)).erro, (await s.pg(id)).ligado], ['pagamento', 'pagamento', false]);
  assert.equal((await s.ler('/v1/minha/pagamentos', { chave })).pagamentos.length, 0);
  assert.equal((await s.pedir('/v1/minha/pagamentos')).status, 401);
});
test('sem os tres ajustes, ou com a vendedora desligando, pagamento fica desligado', async () => {
  for (const falta of ['MP_TOKEN', 'MP_ASSINATURA', 'MP_LOJA']) {
    const s = await cena(); delete s.env[falta];
    assert.deepEqual([(await s.ler(`/v1/lojas/${SLUG}`)).pagamento, (await s.ler('/v1/minha', { chave: true })).pagamento, (await s.pix(s.id)).erro, (await s.avisar('order', 'x')).status], [false, false, 'pagamento', 503]);
  }
  const s = await cena(); assert.equal((await s.ler(`/v1/lojas/${SLUG}`)).pagamento, true);
  await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, pagarOnline: false } });
  assert.deepEqual([(await s.ler(`/v1/lojas/${SLUG}`)).pagamento, (await s.ler('/v1/minha', { chave: true })).pagamento, (await s.cartao(s.id)).status, (await s.pg(s.id)).ligado], [false, true, 503, false]);
});
test('limpeza nao apaga pedido com cobranca aberta, nem dinheiro recebido', async () => {
  const s = await cena(); await s.pix(s.id); s.mp.recusaCancelar = true; await s.mudar(s.id, 'cancelado');
  const em = (d) => limpar(s.env.BD, new Date(Date.now() + d * 864e5));
  await em(31); assert.equal((await s.ver(s.id)).status, 200);
  await s.pagar(s.id, 'pix'); await em(31);
  assert.equal((await s.ver(s.id)).status, 404); assert.equal((await s.lista()).length, 1);
  await s.devolver(s.id); assert.equal((await s.lista())[0].estado, 'devolvido'); // devolucao depois da limpeza ainda chega
});
test('a rotina fecha o que ficou para tras', async () => {
  const s = await cena(); await s.pix(s.id); s.mp.recusaCancelar = true; await s.mudar(s.id, 'cancelado');
  s.mp.recusaCancelar = false; await vigiar(s.env);
  assert.deepEqual([s.order().status, s.cobranca(s.id, 'pix').estado], ['canceled', 'encerrada']);
});
test('nada sai com token, segredo ou corpo do Mercado Pago', async (t) => {
  const ditos = []; t.mock.method(console, 'error', (...a) => ditos.push(String(a[0]?.stack ?? a[0])));
  const s = await cena(); s.mp.fora = true; await s.pix(s.id); s.mp.fora = false; await s.pagar(s.id, 'pix');
  assert.ok(!/de-mentira|ana@/.test(ditos.join() + JSON.stringify([await s.ver(s.id), await s.lista()])));
});
test('cartao em analise nao deixa cobrar de novo, nem depois de mudar o pedido', async () => {
  const s = await cena(); await s.cartao(s.id);
  const q = s.mp.pagarCartao(s.cobranca(s.id, 'cartao').id, 39.8, { status: 'in_process', date_approved: null });
  // nem o aviso chegou: quem descobre e a consulta feita na hora de cobrar
  assert.deepEqual([(await s.pix(s.id)).erro, (await s.cartao(s.id)).erro, criou(s)], ['analise', 'analise', 0]);
  assert.deepEqual(await s.pg(s.id), { ligado: true, direto: null, estado: 'esperando', forma: 'cartao', valor: 3980, analise: true });
  await s.mudar(s.id, 'aprovado', [1]);
  assert.equal((await s.pix(s.id)).erro, 'analise');
  Object.assign(q, { status: 'rejected', date_last_updated: s.mp.agora() });
  const p = await s.pix(s.id);
  assert.deepEqual([p.status, p.valor, (await s.lista()).length], [200, 1990, 0]);
});
test('sem conseguir conferir o cartao aberto, nao cria outra cobranca', async () => {
  const s = await cena(); await s.cartao(s.id); s.mp.fora = true;
  assert.deepEqual([(await s.pix(s.id)).status, criou(s)], [503, 0]);
});
