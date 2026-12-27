import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../www/js/contas.js';

const hoje = new Date(2026, 11, 27, 15, 0);
const rosa = Object.freeze({ id: 'r', nome: 'Rosa Lima', telefone: '' });
const op = (id, extra = {}) => ({ id, data: `2026-12-27T1${id.length}:00:00.000Z`, motivo: 'venda', tipo: 'saida', clienteId: 'r', itens: [], ...extra });
const vender = (c, id, total, combinado, jaDeu) => C.venderNaConta(op(id), c, { total, combinado, jaDeu }, hoje);
const limpo = (t) => t.replace(/\s/g, ' ');

test('dias no fuso do celular', () => {
  assert.equal(C.diaISO(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(C.daquiA(7, hoje), '2027-01-03');
  assert.equal(C.dataDoDia('2027-01-03', 9).getHours(), 9);
});

test('o caso de todo dia: compra 500, paga 200, deve 300, paga o resto', () => {
  const v = vender(rosa, 'a', 50000, '2027-01-11');
  assert.equal(rosa.conta, undefined);
  let conta = C.contaDe(v.cliente, [v.operacao]);
  assert.deepEqual([conta.saldo, conta.combinado], [50000, '2027-01-11']);
  const p = C.receber(v.cliente, conta.saldo, 20000, '2027-02-10', new Date(2027, 0, 11, 10));
  conta = C.contaDe(p.cliente, [v.operacao]);
  assert.deepEqual([conta.saldo, conta.combinado], [30000, '2027-02-10']);
  assert.deepEqual(conta.lances.map((l) => [l.tipo, l.valor]), [['pagamento', -20000], ['compra', 50000]]);
  const q = C.receber(p.cliente, 30000, 30000, null, new Date(2027, 1, 10));
  conta = C.contaDe(q.cliente, [v.operacao]);
  assert.deepEqual([conta.saldo, conta.combinado, C.situacao(conta, hoje)], [0, null, null]);
  // desfazer volta o valor e o dia, na ordem inversa
  const u = C.desfazerPagamento(q.cliente, q.pagamento.id, [v.operacao]);
  assert.deepEqual([C.contaDe(u, [v.operacao]).saldo, u.conta.combinado], [30000, '2027-02-10']);
  assert.throws(() => C.desfazerPagamento(u, q.pagamento.id, [v.operacao]), /já foi desfeito/);
});

test('parte paga na hora, e o que nao pode', () => {
  const v = vender(rosa, 'a', 50000, '2026-12-27', 10000);
  assert.equal(v.operacao.naConta, 40000);
  assert.throws(() => vender(rosa, 'a', 50000, '2027-01-01', 50000), /já pagou/);
  assert.throws(() => vender(rosa, 'a', 50000, '2026-12-26'), /já passou/);
  assert.throws(() => vender(rosa, 'a', 50000, '2027-02-31'), /Escolha o dia/);
  assert.throws(() => vender(rosa, 'a', 50000, null), /Escolha o dia/);
  assert.throws(() => vender(null, 'a', 50000, '2027-01-01'), /quem vai pagar/);
  assert.throws(() => vender(rosa, 'a', 0, '2027-01-01'), /Confira/);
  assert.throws(() => C.receber(v.cliente, 40000, 40001, '2027-01-01', hoje), /não pode ser maior/);
  assert.throws(() => C.receber(v.cliente, 40000, null, '2027-01-01', hoje), /quanto ela pagou/);
  assert.throws(() => C.receber(v.cliente, 40000, 100, null, hoje), /Escolha o dia/);
  assert.throws(() => C.mudarDia(v.cliente, '2026-01-01', hoje), /já passou/);
});

test('duas compras somam; desfazer a segunda devolve o dia da primeira', () => {
  const a = vender(rosa, 'a', 10000, '2027-01-11'), b = vender(a.cliente, 'bb', 5000, '2027-01-20');
  assert.deepEqual([C.contaDe(b.cliente, [a.operacao, b.operacao]).saldo, b.cliente.conta.combinado], [15000, '2027-01-20']);
  assert.equal(C.aoDesfazer(b.operacao, b.cliente, [a.operacao, b.operacao]).conta.combinado, '2027-01-11');
  // ela combinou outro dia depois: esse fica
  assert.equal(C.aoDesfazer(b.operacao, C.mudarDia(b.cliente, '2027-03-01', hoje), [a.operacao, b.operacao]).conta.combinado, '2027-03-01');
  assert.equal(C.aoDesfazer(op('x'), b.cliente, []), null);
  assert.equal(C.aoDesfazer(b.operacao, undefined, []), null);
});

test('desfazer nunca deixa sem dia quem continua devendo', () => {
  // duas vendas para o mesmo dia: desfazer a primeira nao tira o dia da segunda
  const a = vender(rosa, 'a', 10000, '2027-01-10'), b = vender(a.cliente, 'bb', 20000, '2027-01-10');
  assert.equal(C.aoDesfazer(a.operacao, b.cliente, [a.operacao, b.operacao]).conta.combinado, '2027-01-10');
  // pagou uma parte, depois o resto; desfaz a parte
  const p = C.receber(a.cliente, 10000, 4000, '2027-01-20', hoje), q = C.receber(p.cliente, 6000, 6000, null, hoje);
  const u = C.desfazerPagamento(q.cliente, p.pagamento.id, [a.operacao]);
  assert.deepEqual([C.contaDe(u, [a.operacao]).saldo, u.conta.combinado], [4000, '2027-01-20']);
});

test('credito: cobre a compra sem pedir dia, e pode ser devolvido', () => {
  const a = vender(rosa, 'a', 10000, '2027-01-11'), p = C.receber(a.cliente, 10000, 4000, '2027-01-20', hoje);
  const v = C.venderNaConta(op('bb'), p.cliente, { total: 3000, combinado: null, saldo: -4000 }, hoje);
  assert.deepEqual([C.contaDe(v.cliente, [v.operacao]).saldo, v.operacao.combinado], [-1000, null]);
  assert.throws(() => C.venderNaConta(op('bb'), p.cliente, { total: 5000, combinado: null, saldo: -4000 }, hoje), /Escolha o dia/);
  const d = C.devolverCredito(p.cliente, -4000, hoje), conta = C.contaDe(d.cliente, []);
  assert.equal(conta.saldo, 0);
  assert.deepEqual(conta.lances.map((l) => [l.tipo, l.valor]).sort(), [['devolvido', 4000], ['pagamento', -4000]]);
  assert.equal(C.contaDe(C.desfazerPagamento(d.cliente, d.pagamento.id, []), []).saldo, -4000);
  assert.throws(() => C.devolverCredito(rosa, 0, hoje), /não tem crédito/);
});

test('venda desfeita depois de um pagamento vira credito e desconta da proxima', () => {
  const a = vender(rosa, 'a', 10000, '2027-01-11'), p = C.receber(a.cliente, 10000, 4000, '2027-01-20', hoje);
  const conta = C.contaDe(p.cliente, [{ ...a.operacao, desfeita: 'x' }]);
  assert.deepEqual([conta.saldo, conta.combinado], [-4000, null]);
  const b = vender(p.cliente, 'bb', 10000, '2027-02-01');
  assert.equal(C.contaDe(b.cliente, [b.operacao]).saldo, 6000);
});

test('devolucao desconta no maximo o que ela deve', () => {
  const a = vender(rosa, 'a', 10000, '2027-01-11');
  const d = C.descontarDevolucao(op('dd', { motivo: 'devolucao_cliente' }), a.cliente, 10000, 3000);
  assert.deepEqual([C.contaDe(d.cliente, [a.operacao, d.operacao]).saldo, d.cliente.conta.combinado], [7000, '2027-01-11']);
  const t = C.descontarDevolucao(op('dd'), a.cliente, 10000, 90000);
  assert.deepEqual([t.operacao.naConta, t.cliente.conta.combinado], [-10000, null]);
  assert.equal(C.aoDesfazer(t.operacao, t.cliente, [a.operacao, t.operacao]).conta.combinado, '2027-01-11');
});

test('quem deve: atrasada primeiro, sem dia no fim, quem nao deve fora', () => {
  const l = [['a', '2027-01-05'], ['b', '2026-12-20'], ['c', '2026-12-27'], ['d', 'estragado'], ['e', '2027-01-01']]
    .map(([id, combinado]) => ({ id, nome: id, conta: { combinado, pagamentos: [] } }));
  const ops = ['a', 'b', 'c', 'd'].map((id) => op(id, { clienteId: id, naConta: 100 }));
  assert.deepEqual(C.devedoras(l, ops, hoje).map((x) => [x.cliente.id, x.situacao]), [['b', 'atrasada'], ['c', 'hoje'], ['a', 'futura'], ['d', 'semDia']]);
});

test('venda antiga, sem conta e dado estragado nao viram divida', () => {
  const ruim = { ...rosa, conta: { combinado: 3, pagamentos: [null, { id: 'x', valor: -5 }, { id: 'y', valor: 'a' }] } };
  assert.equal(C.contaDe(ruim, [op('a'), op('b', { naConta: 'x' }), op('c', { naConta: 1.5 })]).saldo, 0);
  assert.equal(C.contaDe({ ...rosa, conta: 'x' }, []).saldo, 0);
});

test('lembretes: um por dia, com os que ja passaram', () => {
  const c = (id, nome, combinado) => ({ id, nome, conta: { combinado, pagamentos: [] } });
  const cs = [c('a', 'Rosa Lima', '2027-01-11'), c('b', 'Joana', '2027-01-12'), c('d', 'Dona Lia', '2027-01-12'), c('e', 'Bia', '2026-12-27')];
  const l = C.lembretes(cs, cs.map((x) => op(x.id, { clienteId: x.id, naConta: 30000 })), hoje);
  assert.deepEqual(l.map((x) => [new Date(x.quando).getDate(), new Date(x.quando).getHours(), x.titulo, limpo(x.texto), x.rota]), [
    [27, 9, 'Bia combinou de pagar hoje', 'Falta receber R$ 300,00.', 'cliente/e'],
    [11, 9, 'Rosa combinou de pagar hoje', 'Falta receber R$ 300,00.', 'cliente/a'],
    [12, 9, '2 clientes combinaram de pagar hoje', 'Dona Lia e Joana. Ao todo, R$ 600,00.', 'receber'],
  ]);
});

test('mensagem para o WhatsApp', () => {
  assert.equal(limpo(C.textoCobrar('Rosa Lima', { saldo: 30000, combinado: '2026-12-27' }, hoje)), 'Oi, Rosa! Tudo bem? Passando para lembrar do pagamento de R$ 300,00, combinado para hoje.');
  assert.match(C.textoCobrar('Rosa', { saldo: 1, combinado: '2027-01-11' }, hoje), /combinado para 11\/01\.$/);
  assert.doesNotMatch(C.textoCobrar('Rosa', { saldo: 1, combinado: null }, hoje), /combinado/);
});
