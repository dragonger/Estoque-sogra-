import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../www/js/nucleo.js';
import * as P from '../www/js/pedidos.js';

const HOJE = new Date(2026, 11, 25, 10);
const prod = (id, qtd, preco = 1000, validade = null) => ({ id, nome: id.toUpperCase(), preco, custo: 400, minimo: 0, lotes: qtd ? [{ validade, qtd }] : [] });
function cena(prods, kits = []) {
  const m = new Map(prods.map((p) => [p.id, p])), k = new Map(kits.map((x) => [x.id, x])), peds = new Map();
  const c = { m, k, peds, produtoPorId: (i) => m.get(i), kitPorId: (i) => k.get(i), get pedidos() { return [...peds.values()]; } };
  c.por = (r) => { if (r.produtos) for (const p of r.produtos) m.set(p.id, p); const p = r.pedido || r; peds.set(p.id, p); return p; };
  c.pedir = (itens, extra = {}) => c.por(P.criarPedido({ nome: 'Ana', itens, ...extra }, c, HOJE));
  c.livre = (id) => P.disponivel(m.get(id), P.reservas(c.pedidos));
  return c;
}
const KIT = { id: 'k', nome: 'Kit', preco: 2500, itens: [{ produtoId: 'a', qtd: 2 }, { produtoId: 'b', qtd: 1 }] };

test('pedido novo nao reserva; aprovado reserva; so a entrega baixa o estoque', () => {
  const c = cena([prod('a', 5)]);
  let p = c.pedir([{ produtoId: 'a', qtd: 2 }]);
  assert.equal(c.livre('a'), 5);
  p = c.por(P.aprovar(p, c, undefined, HOJE));
  assert.equal(c.livre('a'), 3);
  assert.equal(N.estoque(c.m.get('a')), 5);
  const r = P.entregar(p, { id: 'c1', nome: 'Ana' }, c.produtoPorId, HOJE);
  p = c.por(r);
  assert.equal(N.estoque(c.m.get('a')), 3);
  assert.equal(c.livre('a'), 3);
  assert.deepEqual([r.operacao.motivo, r.operacao.clienteId, r.operacao.pedidoId, N.totalOperacao(r.operacao)], ['venda', 'c1', p.id, 2000]);
  assert.deepEqual([p.estado, p.operacaoId, p.rev], ['entregue', r.operacao.id, 3]);
});

test('desfazer a entrega devolve o estoque e volta a reservar', () => {
  const c = cena([prod('a', 2)]);
  let p = c.por(P.aprovar(c.pedir([{ produtoId: 'a', qtd: 2 }]), c, undefined, HOJE));
  const r = P.entregar(p, null, c.produtoPorId, HOJE);
  p = c.por(r);
  assert.throws(() => P.desfazerEntrega(p, { ...r.operacao, id: 'outra' }, c.produtoPorId), /não é deste pedido/);
  const d = P.desfazerEntrega(p, r.operacao, c.produtoPorId);
  p = c.por(d);
  assert.ok(d.operacao.desfeita);
  assert.deepEqual([p.estado, p.operacaoId, N.estoque(c.m.get('a')), c.livre('a')], ['aprovado', null, 2, 0]);
  assert.equal(c.por(P.entregar(p, null, c.produtoPorId, HOJE)).estado, 'entregue');
});

test('duas pessoas querem a ultima peca: so uma leva', () => {
  const c = cena([prod('a', 1)]);
  const p1 = c.pedir([{ produtoId: 'a', qtd: 1 }]), p2 = c.pedir([{ produtoId: 'a', qtd: 1 }]);
  assert.deepEqual([p1.codigo, p2.codigo], [1, 2]);
  const ok = c.por(P.aprovar(p1, c, undefined, HOJE));
  assert.throws(() => P.aprovar(p2, c), /A \(livre: 0\)/);
  c.por(P.cancelar(ok, 'desistiu'));
  assert.equal(c.por(P.aprovar(p2, c, undefined, HOJE)).estado, 'aprovado');
});

test('aprovar em parte, com preco do pedido', () => {
  const c = cena([prod('a', 1), prod('b', 5, 300)]);
  let p = c.pedir([{ produtoId: 'a', qtd: 2 }, { produtoId: 'b', qtd: 3 }]);
  c.m.set('b', { ...c.m.get('b'), preco: 999 });
  assert.equal(P.totalPedido(p), 2900);
  assert.deepEqual(P.daParaAtender(p, c), [1, 3]);
  assert.throws(() => P.aprovar(p, c, [0, 0]), /pelo menos um/);
  for (const q of [[3, 1], [-1, 1], [0.5, 1], [1]]) assert.throws(() => P.aprovar(p, c, q), /quantidade/);
  p = c.por(P.aprovar(p, c, [0, 2], HOJE));
  assert.equal(P.totalPedido(p), 600);
  assert.deepEqual([c.livre('a'), c.livre('b')], [1, 3]);
  assert.equal(N.totalOperacao(P.entregar(p, null, c.produtoPorId, HOJE).operacao), 600);
});

test('kit reserva as pecas e guarda a receita aprovada', () => {
  const c = cena([prod('a', 5), prod('b', 5)], [KIT]);
  let p = c.pedir([{ kitId: 'k', qtd: 2 }, { produtoId: 'a', qtd: 2 }]);
  assert.deepEqual(P.daParaAtender(p, c), [2, 1]);
  assert.throws(() => P.aprovar(p, c), /livre: 5/);
  p = c.por(P.aprovar(p, c, [2, 1], HOJE));
  assert.deepEqual([c.livre('a'), c.livre('b')], [0, 3]);
  c.k.clear(); // apagou o kit depois de aprovar
  const r = P.entregar(p, null, c.produtoPorId, HOJE);
  assert.equal(N.totalOperacao(r.operacao), 6000);
  assert.deepEqual(r.operacao.kits, [{ id: 'k', nome: 'Kit', qtd: 2, valor: 2500 }]);
  c.por(r);
  assert.deepEqual([N.estoque(c.m.get('a')), N.estoque(c.m.get('b'))], [0, 3]);
});

test('kit apagado ou vazio antes de aprovar', () => {
  const c = cena([prod('a', 5), prod('b', 5)], [KIT]);
  const p = c.pedir([{ kitId: 'k', qtd: 1 }]);
  c.k.set('k', { ...KIT, itens: [] });
  assert.deepEqual(P.daParaAtender(p, c), [0]);
  c.k.clear();
  assert.deepEqual(P.daParaAtender(p, c), [0]);
  assert.throws(() => P.aprovar(p, c), /não existe mais/);
});

test('venda de balcao em cima de reserva: avisa, mostra de quem e, e acusa o conflito', () => {
  const c = cena([prod('a', 3)]);
  const p = c.por(P.aprovar(c.pedir([{ produtoId: 'a', qtd: 2 }]), c, undefined, HOJE)), itens = [{ produtoId: 'a', qtd: 1 }, { produtoId: 'a', qtd: 1 }];
  assert.deepEqual(P.emFalta(itens.slice(1), P.reservas(c.pedidos), c.produtoPorId), []);
  assert.deepEqual(P.emFalta(itens, P.reservas(c.pedidos), c.produtoPorId).map((f) => [f.qtd, f.livre]), [[2, 1]]);
  assert.deepEqual(P.reservasDoProduto('a', c.pedidos).map((x) => [x.pedido.nome, x.qtd]), [['Ana', 2]]);
  assert.deepEqual(P.conflitos(c.pedidos, c.produtoPorId), []);
  for (const x of N.aplicar({ motivo: 'venda', itens }, c.produtoPorId).produtos) c.m.set(x.id, x);
  assert.equal(c.livre('a'), 0);
  assert.deepEqual(P.conflitos(c.pedidos, c.produtoPorId).map((x) => [x.id, x.tem, x.reservado]), [['a', 1, 2]]);
  assert.throws(() => P.entregar(p, null, c.produtoPorId, HOJE), /leva 2 e o estoque tem 1/);
  c.m.clear();
  assert.equal(P.conflitos(c.pedidos, c.produtoPorId).length, 1);
  assert.throws(() => P.entregar(p, null, c.produtoPorId, HOJE), /apagado/);
});

test('peca vencida trava a entrega; a que vence neste mes ainda vai', () => {
  for (const [validade, passa] of [['2026-11', false], ['2026-12', true]]) {
    const c = cena([prod('a', 1, 1000, validade)]), p = c.por(P.aprovar(c.pedir([{ produtoId: 'a', qtd: 1 }]), c, undefined, HOJE));
    if (passa) assert.equal(P.entregar(p, null, c.produtoPorId, HOJE).pedido.estado, 'entregue');
    else assert.throws(() => P.entregar(p, null, c.produtoPorId, HOJE), /vencida em 11\/2026/);
  }
});

test('reserva dura 7 dias e so avisa', () => {
  const c = cena([prod('a', 1)]), p = c.por(P.aprovar(c.pedir([{ produtoId: 'a', qtd: 1 }]), c, undefined, HOJE));
  const dia = (n) => new Date(2026, 11, 25 + n, 10, 1);
  assert.deepEqual([P.vencidas([p], dia(6)).length, P.vencidas([p], dia(7)).length], [0, 1]);
  assert.equal(c.livre('a'), 0);
});

test('mudancas de estado fora de hora sao recusadas e nada e alterado por fora', () => {
  const c = cena([prod('a', 5)]), novo = c.pedir([{ produtoId: 'a', qtd: 1 }]), copia = structuredClone(novo);
  const recusado = P.recusar(novo, ' acabou '), aprovado = P.aprovar(novo, c, undefined, HOJE);
  assert.deepEqual(novo, copia);
  assert.equal(recusado.motivo, 'acabou');
  assert.throws(() => P.cancelar(novo), /"Novo"/);
  assert.throws(() => P.entregar(novo, null, c.produtoPorId), /"Novo"/);
  assert.throws(() => P.aprovar(recusado, c), /"Recusado"/);
  assert.throws(() => P.aprovar(aprovado, c), /"Reservado"/);
  assert.throws(() => P.recusar(aprovado), /"Reservado"/);
});

test('criar pedido: junta repetido e recusa dado ruim', () => {
  const c = cena([prod('a', 5), prod('b', 1, null)]);
  assert.deepEqual(c.pedir([{ produtoId: 'a', qtd: 1 }, { produtoId: 'a', qtd: 2 }]).itens.map((i) => i.qtd), [3]);
  assert.equal(c.pedir([{ produtoId: 'b', qtd: 1 }]).itens[0].preco, null);
  assert.throws(() => c.pedir([]), /pelo menos um/);
  assert.throws(() => c.pedir([{ produtoId: 'a', qtd: 1 }], { nome: '  ' }), /de quem/);
  assert.throws(() => c.pedir([{ produtoId: 'x', qtd: 1 }]), /não existe/);
  assert.throws(() => c.pedir([{ produtoId: 'a', qtd: 0 }]), /quantidade/);
});

test('acha a cliente pelo telefone', () => {
  const cl = [{ id: '1', telefone: '(11) 98888-7777' }, { id: '2', telefone: '21 98888-7777' }, { id: '3', telefone: '' }];
  for (const t of ['11988887777', '+55 11 98888-7777', '011 8888-7777']) assert.equal(P.acharCliente(t, cl)?.id, '1', t);
  assert.equal(P.acharCliente('55 98888-7777', [{ id: '9', telefone: '5598888 7777' }])?.id, '9'); // DDD 55 nao e o codigo do pais
  for (const t of ['', '8888-7777', '31988887777']) assert.equal(P.acharCliente(t, cl), null);
  assert.equal(P.acharCliente('11988887777', [...cl, { id: '4', telefone: '1188887777' }]), null); // duas iguais: ela escolhe
});

test('validacao dos pedidos no backup', () => {
  const c = cena([prod('a', 5)]), novo = c.pedir([{ produtoId: 'a', qtd: 1 }]), ap = P.aprovar(novo, c, undefined, HOJE);
  assert.ok(P.pedidosValidos(JSON.parse(JSON.stringify([novo, ap, P.recusar(novo)]))));
  for (const ruim of [{}, [null], [{ ...novo, estado: 'toString' }], [{ ...novo, itens: [{}] }], [{ ...ap, fechado: null }], [{ ...ap, reservaAte: null }], [{ ...novo, codigo: '1' }]])
    assert.equal(P.pedidosValidos(ruim), false);
});

test('renovar recomeca os 7 dias; preco diferente fica em outra linha', () => {
  const c = cena([prod('a', 5)]);
  const novo = c.pedir([{ produtoId: 'a', qtd: 1, preco: 1000 }, { produtoId: 'a', qtd: 1, preco: 800 }, { produtoId: 'a', qtd: 2, preco: 800 }]);
  assert.deepEqual(novo.itens.map((i) => [i.qtd, i.preco]), [[1, 1000], [3, 800]]);
  assert.equal(P.totalPedido(novo), 3400);
  assert.throws(() => P.renovar(novo), /"Novo"/);
  const p = P.renovar(P.aprovar(novo, c, undefined, HOJE), new Date(2027, 0, 5, 10));
  assert.deepEqual([P.vencidas([p], new Date(2027, 0, 11)).length, P.vencidas([p], new Date(2027, 0, 13)).length], [0, 1]);
  assert.deepEqual(['+55 (11) 98888-7777', '011 8888-7777', '55 98888-7777', null].map(P.telefoneInteiro), ['11988887777', '1188887777', '55988887777', '']);
});

test('backup: pedido da loja guarda o id e o numero do servidor, e nao entra estragado', () => {
  const c = cena([prod('a', 5)]);
  const p = c.pedir([{ produtoId: 'a', qtd: 1 }]);
  assert(P.pedidosValidos([{ ...p, loja: { id: 'ab', numero: 3, itens: 1 } }]));
  for (const loja of [{ id: 5, numero: 3, itens: 1 }, { id: 'ab', numero: 'x', itens: 1 }, { id: 'ab', numero: 3, itens: 1e9 }, 'x']) assert(!P.pedidosValidos([{ ...p, loja }]), JSON.stringify(loja));
});

test('dia combinado: so dela, sem mexer em rev nem prazo', () => {
  const c = cena([prod('a', 5)]), novo = c.pedir([{ produtoId: 'a', qtd: 1 }]), p = P.aprovar(novo, c, undefined, HOJE);
  const m = P.marcarDia(p, '2026-12-28');
  assert.deepEqual(m, { ...p, dia: '2026-12-28' });
  assert.deepEqual(P.marcarDia(m, null), p);
  assert.throws(() => P.marcarDia(novo, '2026-12-28'), /"Novo"/);
  for (const ruim of ['', '28/12/2026', '2026-02-30', '2026-13-01', '0026-12-28', 20261228, '2026-12-28T00:00']) {
    assert.throws(() => P.marcarDia(p, ruim), /exista/, String(ruim));
    assert.equal(P.pedidosValidos([{ ...p, dia: ruim }]), false, String(ruim));
  }
  assert(P.pedidosValidos([p, m]));
  assert.equal(P.diaDe(new Date(2026, 11, 25, 23, 59)), '2026-12-25'); // local, nao UTC
  assert.equal(P.diaDe(P.dataDoDia('2026-12-25')), '2026-12-25');
});

test('dia combinado e prazo: nao vence antes do dia, avisa se passa e renovar alcanca', () => {
  const c = cena([prod('a', 5)]), p = P.aprovar(c.pedir([{ produtoId: 'a', qtd: 1 }]), c, undefined, HOJE); // ate 01/01
  assert.deepEqual(['2027-01-01', '2027-01-02'].map((d) => P.diaPassaDoPrazo(P.marcarDia(p, d))), [false, true]);
  assert.equal(P.diaPassaDoPrazo(p), false);
  const longe = P.marcarDia(p, '2027-01-10');
  assert.equal(P.vencidas([longe], new Date(2027, 0, 10, 20)).length, 0);
  assert.equal(P.passouDoPrazo(longe, new Date(2027, 0, 10, 20)), true);
  assert.equal(P.vencidas([longe], new Date(2027, 0, 11, 1)).length, 1);
  const r = P.renovar(longe, HOJE);
  assert.deepEqual([P.diaDe(r.reservaAte), P.diaPassaDoPrazo(r), r.dia], ['2027-01-10', false, '2027-01-10']);
  assert.equal(P.diaDe(P.renovar(P.marcarDia(p, '2026-12-26'), HOJE).reservaAte), '2027-01-01');
});

test('reservados: primeiro os que tem dia, do mais antigo ao mais distante', () => {
  const l = [{ id: 1 }, { id: 2, dia: '2027-01-05' }, { id: 3 }, { id: 4, dia: '2026-12-20' }, { id: 5, dia: '2027-01-05' }];
  assert.deepEqual(P.porDia(l).map((p) => p.id), [4, 2, 5, 1, 3]);
  assert.deepEqual(l.map((p) => p.id), [1, 2, 3, 4, 5]);
});

test('pediram e nao tinha: conta por peca, abre kits, e so o que passa do livre', () => {
  const c = cena([prod('a', 3), prod('b', 5)], [KIT]);
  c.por(P.aprovar(c.pedir([{ produtoId: 'a', qtd: 1 }]), c, undefined, HOJE)); // livre: a 2, b 5
  const p = c.pedir([{ kitId: 'k', qtd: 2 }, { produtoId: 'a', qtd: 1 }]); // pede a 5, b 2
  assert.deepEqual(P.pecasQueFaltaram(p, [1, 0], c, HOJE), [{ produtoId: 'a', qtd: 3 }]);
  const ap = P.aprovar(p, c, [1, 0], HOJE);
  assert.deepEqual([ap.faltou, ap.faltouEm], [[{ produtoId: 'a', qtd: 3 }], HOJE.toISOString()]);
  const re = P.recusar(p, P.PECA_ACABOU, c, HOJE);
  assert.deepEqual([re.faltou, re.faltouEm], [ap.faltou, ap.faltouEm]);
  for (const r of [P.recusar(p, 'Não consigo entregar', c, HOJE), P.recusar(p, P.PECA_ACABOU)]) assert(!('faltou' in r) && !('faltouEm' in r));
  assert(P.pedidosValidos(JSON.parse(JSON.stringify([ap, re]))));
  for (const faltou of ['x', [null], [{ produtoId: 'a', qtd: 0 }], [{ qtd: 1 }]]) assert.equal(P.pedidosValidos([{ ...re, faltou }]), false);
  assert.equal(P.pedidosValidos([{ ...re, faltouEm: 'ontem' }]), false);
});

test('pediram e nao tinha: tirar item com sobra nao conta; vencido nao vale; apagado nao quebra', () => {
  const c = cena([prod('a', 5), prod('b', 1), prod('v', 2, 1000, '2026-11')], [KIT]);
  const p = c.pedir([{ produtoId: 'a', qtd: 1 }, { produtoId: 'b', qtd: 1 }]);
  assert(!('faltou' in P.aprovar(p, c, [0, 1], HOJE)));
  assert(!('faltou' in P.aprovar(p, c, undefined, HOJE)));
  const v = c.pedir([{ produtoId: 'v', qtd: 2 }, { kitId: 'k', qtd: 1 }]);
  assert.deepEqual(P.pecasQueFaltaram(v, [0, 1], c, HOJE), [{ produtoId: 'v', qtd: 2 }]);
  c.k.clear(); c.m.delete('v');
  assert.deepEqual(P.pecasQueFaltaram(v, [0, 0], c, HOJE), []);
});

test('telefone em qualquer formato vira (11) 98765-4321; o 55 so sai de numero completo', () => {
  for (const t of ['11987654321', '11 98765-4321', '(11) 98765-4321', '+55 11 98765-4321', '+55 (11) 98765-4321', '(+55) 11 98765 4321', '0055 11 98765-4321', '055 11 98765-4321', '5511987654321', '011 98765-4321', ' 11.98765.4321 ']) {
    assert.equal(P.formatarTelefone(t), '(11) 98765-4321', t);
  }
  assert.equal(P.formatarTelefone('+55 11 3456-7890'), '(11) 3456-7890');
  assert.equal(P.formatarTelefone('55 98765-4321'), '(55) 98765-4321'); // DDD 55 existe
  assert.equal(P.formatarTelefone('55 3221-4321'), '(55) 3221-4321');
  assert.equal(P.formatarTelefone('+55 55 98765-4321'), '(55) 98765-4321');
  assert.equal(P.telefoneInteiro('55 1198765-43210'), '55119876543210'); // nao e numero inteiro: nao corta
});

test('o que nao e telefone brasileiro fica como ela escreveu', () => {
  for (const t of ['ramal 12', 'falar com a filha', '3456-7890', '98765-4321', '+1 212 555 0100', '00 1 212 555 0100', '1 212 555 0100', '11 98765-4321 ou 3456-7890', '+55 11 9876', '11 3456-7890 / 11 98765-4321', '']) {
    assert.equal(P.formatarTelefone(t), t, t);
  }
});

test('digitando, nao formata antes de o numero estar inteiro', () => {
  assert.equal(P.formatarDigitando('1198765432'), '1198765432'); // falta um numero do celular
  assert.equal(P.formatarDigitando('11987654321'), '(11) 98765-4321');
  assert.equal(P.formatarDigitando('1134567890'), '1134567890'); // fixo: so ao sair do campo
  assert.equal(P.formatarDigitando('+551198765432'), '+551198765432');
});

test('a chave do pedido antigo nao muda com o telefone formatado', () => {
  for (const t of ['(11) 98765-4321', '+55 11 98765-4321', '11 8765-4321', '1187654321']) {
    assert.equal(P.chaveTelefone(t), '1187654321', t);
    assert.equal(P.chaveTelefone(P.formatarTelefone(t)), '1187654321', t);
  }
});

test('dica de telefone: so para numero daqui que o WhatsApp nao abre', () => {
  const falta = 'Falta o DDD: sem ele o WhatsApp não abre.';
  assert.equal(P.dicaTelefone('98765-4321'), falta);
  assert.equal(P.dicaTelefone('3456-7890'), falta);
  for (const t of ['11 98765-432', '123', '119876543210000']) assert.match(P.dicaTelefone(t), /Confira o número/, t);
  for (const t of ['', '(11) 98765-4321', '+55 11 3456-7890', '55 98765-4321', 'falar com a filha', 'ramal 12', '+1 212 555 0100', '00 351 912 345 678']) assert.equal(P.dicaTelefone(t), '', t);
});

// como no app: digita letra a letra e sai do campo
const digitado = (t) => { let c = ''; for (const k of t) c = P.formatarDigitando(c + k); return P.formatarTelefone(c); };

test('nada do que ela digita no telefone some', () => {
  for (const t of ['11 3456-7890 11 98765-4321', '3456-7890 3456-7891', '3456-7890 12', '98765-4321 12', '11 3456-7890 ramal 12', '11 98765-4321 (Rosa)', '11 98765-4321 - filha',
    '44 20 7946 0958', '015 21 98765-4321', '01521987654321', '442079460958']) assert.equal(digitado(t), t, t);
  for (const resto of [' (Rosa)', ' ramal 12', ' 11 3456-7890']) assert.equal(digitado('11987654321' + resto), '(11) 98765-4321' + resto);
  for (const t of ['5521987654321', '5591987654321', '005591987654321', '+5511987654321']) assert.match(digitado(t), /^\(\d\d\) 98765-4321$/, t);
  assert.equal(digitado('55987654321'), '(55) 98765-4321');
});

test('o 55 de quem ja esta escrito (55) e DDD: um numero a mais nao vira outro', () => {
  for (const t of ['(55) 99234-56789', '55 99234-56789']) {
    assert.equal(P.formatarTelefone(t), t);
    assert.equal(P.telefoneInteiro(t), '55992345' + '6789');
    assert.equal(P.chaveTelefone(t), null);
  }
});

test('+55 sem DDD e tratado como sem DDD', () => {
  for (const t of ['+55 98765-4321', '+55 3456-7890', '0055 98765-4321']) {
    assert.equal(P.formatarTelefone(t), t, t);
    assert.equal(P.chaveTelefone(t), null, t);
    assert.equal(P.dicaTelefone(t), 'Falta o DDD: sem ele o WhatsApp não abre.', t);
  }
});

test('+55 com zero antes do DDD', () => {
  for (const t of ['+55 (011) 98888-7766', '0055 011 98888-7766', '55 011 98888-7766', '55011988887766']) {
    assert.equal(P.telefoneInteiro(t), '11988887766', t);
    assert.equal(P.formatarTelefone(t), '(11) 98888-7766', t);
  }
  assert.equal(P.telefoneInteiro('55 98765-4321'), '55987654321');
});

// 1.18: "Falta avisar"
test('falta avisar: so pedido da loja reservado agora; avisar nao muda a revisao e entregar tira', () => {
  const c = cena([prod('a', 5)]);
  const daqui = P.aprovar(c.pedir([{ produtoId: 'a', qtd: 1 }]), c, undefined, HOJE);
  assert(!('avisar' in daqui));
  const novo = c.pedir([{ produtoId: 'a', qtd: 1 }]), p = P.aprovar({ ...novo, loja: { id: 'x', numero: 1, itens: 1 } }, c, undefined, HOJE);
  assert.equal(p.avisar, true);
  const a = P.avisou(p);
  assert.deepEqual([a.avisar, a.rev], [false, p.rev]);
  assert.equal(P.entregar(p, { id: null, nome: 'Ana' }, c.produtoPorId, HOJE).pedido.avisar, false);
  assert(P.pedidosValidos([p, a]));
});
