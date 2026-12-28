import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../www/js/nucleo.js';

const base = () => new Map([
  ['a', { id: 'a', nome: 'Creme', lotes: [{ validade: '2027-06', qtd: 2 }, { validade: '2027-01', qtd: 1 }], custo: 1000, preco: 2000, minimo: 2 }],
  ['b', { id: 'b', nome: 'Anel', lotes: [], custo: 500, preco: 900, minimo: 0 }],
]);
const gravar = (m, r) => { for (const p of r.produtos) m.set(p.id, p); return r.operacao; };

test('dinheiro', () => {
  assert.equal(N.lerDinheiro('49,90'), 4990);
  assert.equal(N.lerDinheiro('R$ 1.234,50'), 123450);
  assert.equal(N.lerDinheiro('1.200'), 120000);
  assert.equal(N.lerDinheiro('10.5'), 1050);
  assert.equal(N.lerDinheiro(''), null);
  assert.equal(N.dinheiro(123450), 'R$ 1.234,50');
});
test('UPC-A e EAN-13 viram o mesmo codigo', () => {
  assert.equal(N.normalizarCodigo('012345678905'), N.normalizarCodigo('0012345678905'));
});
test('saida tira primeiro do que vence antes e desfazer devolve ao mesmo lote', () => {
  const m = base(), antes = structuredClone(m.get('a').lotes);
  const op = gravar(m, N.aplicar({ motivo: 'venda', itens: [{ produtoId: 'a', qtd: 2, valor: 2000 }] }, (i) => m.get(i)));
  assert.deepEqual(m.get('a').lotes, [{ validade: '2027-06', qtd: 1 }]);
  gravar(m, N.desfazer(op, (i) => m.get(i)));
  assert.deepEqual(m.get('a').lotes, N.somarLotes(antes, []));
});
test('nao vende mais do que tem, mesmo repartido em duas linhas, e nada muda', () => {
  const m = base();
  const itens = [{ produtoId: 'a', qtd: 2 }, { produtoId: 'a', qtd: 2 }];
  assert.throws(() => N.aplicar({ motivo: 'venda', itens }, (i) => m.get(i)));
  assert.equal(N.estoque(m.get('a')), 3);
  assert.equal(N.faltas(itens, (i) => m.get(i))[0].falta, 1);
});
test('compra soma, atualiza o custo e pode ser desfeita', () => {
  const m = base();
  const op = gravar(m, N.aplicar({ motivo: 'compra', itens: [{ produtoId: 'b', qtd: 5, valor: 700 }] }, (i) => m.get(i)));
  assert.equal(N.estoque(m.get('b')), 5);
  assert.equal(m.get('b').custo, 700);
  const d = gravar(m, N.desfazer(op, (i) => m.get(i)));
  assert.equal(N.estoque(m.get('b')), 0);
  assert.throws(() => N.desfazer(d, (i) => m.get(i)), /já foi desfeita/);
});
test('nao desfaz entrada que ja foi vendida', () => {
  const m = base();
  const op = gravar(m, N.aplicar({ motivo: 'compra', itens: [{ produtoId: 'b', qtd: 2 }] }, (i) => m.get(i)));
  gravar(m, N.aplicar({ motivo: 'venda', itens: [{ produtoId: 'b', qtd: 1 }] }, (i) => m.get(i)));
  assert.throws(() => N.desfazer(op, (i) => m.get(i)), /já saiu/);
});
test('quantidade invalida e recusada', () => {
  const m = base();
  for (const qtd of [0, -1, 1.5, NaN]) assert.throws(() => N.aplicar({ motivo: 'compra', itens: [{ produtoId: 'b', qtd }] }, (i) => m.get(i)));
});
test('avisos de estoque baixo e validade', () => {
  const m = base();
  m.get('a').lotes = [{ validade: '2027-01', qtd: 1 }, { validade: '2027-12', qtd: 1 }];
  const a = N.avisos([...m.values()], new Date(2026, 11, 22));
  assert.deepEqual(a.baixos.map((p) => p.id), ['a']);
  assert.deepEqual(a.vencendo.map((v) => v.validade), ['2027-01']);
  assert.equal(N.diasAteVencer('2026-12', new Date(2026, 11, 31)), 0);
});
test('resumo ignora venda desfeita', () => {
  const v = (d) => ({ motivo: 'venda', data: '2026-12-10T12:00:00Z', desfeita: d, itens: [{ qtd: 2, valor: 1000 }] });
  assert.equal(N.resumo([], [v(null), v('x')], new Date(2026, 11, 22)).vendidoMes, 2000);
});
test('valor do estoque: o lucro so conta quem tem preco de custo e de venda', () => {
  const p = (id, custo, preco, qtd) => ({ id, custo, preco, lotes: [{ validade: null, qtd }] });
  const r = N.resumo([p('a', 1000, 2500, 3), p('b', null, 5000, 2), p('c', 700, null, 1), p('d', 900, 100, 1), p('e', null, null, 0)], []);
  assert.deepEqual([r.pecas, r.custo, r.venda, r.lucro], [7, 4600, 17600, 3700]);
  assert.deepEqual([r.semCusto.map((x) => x.id), r.semPreco.map((x) => x.id)], [['b'], ['c']]);
});
test('backup estranho e recusado', () => {
  const ok = { formato: 'meu-estoque', versao: 1, produtos: [...base().values()], clientes: [], operacoes: [] };
  N.validarBackup(ok);
  assert.throws(() => N.validarBackup({}));
  assert.throws(() => N.validarBackup({ ...ok, versao: 2 }));
  assert.throws(() => N.validarBackup({ ...ok, produtos: [{ id: 'x', nome: 'x' }] }));
});
