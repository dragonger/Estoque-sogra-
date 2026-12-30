import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../www/js/nucleo.js';

const HOJE = new Date(2026, 11, 22, 15);
const P = [
  { id: 'a', nome: 'Creme', custo: 1000, preco: 2000, lotes: [{ validade: null, qtd: 3 }] },
  { id: 'b', nome: 'Anel', custo: null, preco: 900, lotes: [{ validade: null, qtd: 1 }] },
];
let n = 0;
const op = (motivo, ano, mes, dia, itens, extra = {}) => ({
  id: 'o' + n++, motivo, tipo: N.MOTIVOS[motivo].tipo, data: new Date(ano, mes - 1, dia, 12).toISOString(),
  clienteId: null, clienteNome: null, ...extra,
  itens: itens.map(([produtoId, qtd, valor, custo = null]) => ({ produtoId, nome: produtoId, qtd, valor, custo })),
});
const mes = (ops, ref = HOJE, clientes = []) => N.painel(P, clientes, ops, { tipo: 'mes', ref }, HOJE);

test('conta: venda, perda, uso proprio e desfeita', () => {
  const p = mes([
    op('venda', 2026, 12, 2, [['a', 2, 2000, 800]]),
    op('venda', 2026, 12, 3, [['a', 1, 2500, 800]]),
    op('venda', 2026, 12, 3, [['a', 9, 2000, 800]], { desfeita: 'x' }),
    op('perda', 2026, 12, 4, [['a', 1, null, 800]]),
    op('uso', 2026, 12, 5, [['a', 2, null, 800]]),
  ]);
  assert.deepEqual([p.receita, p.custo, p.perdas, p.usoProprio, p.lucro, p.vendas, p.pecas, p.media], [6500, 2400, 800, 1600, 3300, 2, 3, 3250]);
});
test('devolucao de cliente tira receita, custo e quantidade, da conta, do produto e do cliente', () => {
  const c = { clienteId: 'j', clienteNome: 'Joana' };
  const p = mes([
    op('venda', 2026, 12, 2, [['a', 3, 2000, 800]], c),
    op('devolucao_cliente', 2026, 12, 8, [['a', 1, 2000, 800]], c),
  ]);
  assert.deepEqual([p.receita, p.custo, p.lucro, p.vendas, p.pecas], [4000, 1600, 2400, 1, 2]);
  assert.deepEqual(p.produtos, [{ id: 'a', nome: 'Creme', qtd: 2, receita: 4000, lucro: 2400 }]);
  assert.deepEqual([p.clientes[0].total, p.clientes[0].compras], [4000, 1]);
  const tudoDevolvido = mes([op('venda', 2026, 12, 2, [['b', 1, 900]]), op('devolucao_cliente', 2026, 12, 3, [['b', 1, 900]])]);
  assert.deepEqual([tudoDevolvido.produtos, tudoDevolvido.semCusto.produtos], [[], []]);
});
test('custo desconhecido: usa o do produto; sem nenhum, avisa; custo zero vale', () => {
  const p = mes([
    op('venda', 2026, 12, 2, [['a', 1, 2000, null]]),
    op('venda', 2026, 12, 2, [['b', 2, 900]]),
    op('venda', 2026, 12, 3, [['b', 1, null]]),
    op('venda', 2026, 12, 3, [['apagado', 1, 500, 0]]),
  ]);
  assert.equal(p.custo, 1000);
  assert.deepEqual(p.semCusto, { produtos: [{ id: 'b', nome: 'Anel' }], receita: 1800 });
  assert.deepEqual(p.semPreco.produtos, [{ id: 'b', nome: 'Anel' }]);
  const por = Object.fromEntries(p.produtos.map((x) => [x.id, x.lucro]));
  assert.deepEqual(por, { a: 1000, b: null, apagado: 500 });
});
test('perda sem custo conhecido entra no aviso, sem repetir o produto', () => {
  const p = mes([op('perda', 2026, 12, 4, [['b', 1, null], ['a', 1, null]]), op('venda', 2026, 12, 5, [['b', 1, 900]])]);
  assert.deepEqual([p.perdas, p.semCusto.produtos], [1000, [{ id: 'b', nome: 'Anel' }]]);
});
test('comparacao de periodo incompleto vai ate o mesmo dia', () => {
  const p = mes([
    op('venda', 2026, 12, 2, [['a', 1, 3000, 1000]]),
    op('venda', 2026, 11, 22, [['a', 1, 2000, 1000]]),
    op('venda', 2026, 11, 23, [['a', 1, 9000, 1000]]),
  ]);
  assert.equal(p.comparacao.lucro, 1000);
  assert.equal(p.comparacao.incompleto, true);
  assert.equal(p.comparacao.ate.getDate(), 22);
  // mes fechado compara com o anterior inteiro; sem venda no anterior nao compara
  const fechado = mes([op('venda', 2026, 11, 2, [['a', 1, 3000, 1000]]), op('venda', 2026, 10, 30, [['a', 1, 2000, 1000]])], new Date(2026, 10, 1));
  assert.deepEqual([fechado.comparacao.lucro, fechado.comparacao.incompleto], [1000, false]);
  assert.equal(mes([op('venda', 2026, 12, 2, [['a', 1, 3000, 1000]])]).comparacao, null);
});
test('31 de marco compara com fevereiro ate o ultimo dia', () => {
  const hoje = new Date(2027, 2, 31, 10);
  const p = N.painel(P, [], [op('venda', 2027, 3, 1, [['a', 1, 2000, 1000]]), op('venda', 2027, 2, 28, [['a', 1, 1500, 1000]])], { tipo: 'mes', ref: hoje }, hoje);
  assert.equal(p.comparacao.lucro, 500);
  assert.deepEqual([p.comparacao.ate.getMonth(), p.comparacao.ate.getDate()], [1, 28]);
});
test('virada de ano', () => {
  const ops = [
    op('venda', 2026, 1, 1, [['a', 1, 2000, 1000]]),
    op('venda', 2025, 12, 31, [['a', 1, 5000, 1000]]),
    op('venda', 2025, 1, 5, [['a', 1, 1200, 1000]]),
  ];
  const ano = N.painel(P, [], ops, { tipo: 'ano', ref: HOJE }, HOJE);
  assert.equal(ano.receita, 2000);
  assert.equal(ano.comparacao.lucro, 1000 - 200); // 2025 so ate 22 de dezembro
  const hoje = new Date(2026, 0, 31);
  const jan = N.painel(P, [], ops, { tipo: 'mes', ref: hoje }, hoje);
  assert.equal(jan.comparacao.ate.getFullYear(), 2025);
  assert.equal(N.painel(P, [], ops, { tipo: 'tudo', ref: HOJE }, HOJE).receita, 8200);
  assert.deepEqual(N.serieMensal(P, ops, [new Date(2025, 11, 1), new Date(2026, 0, 1)]).map((x) => [x.receita, x.lucro]), [[5000, 4000], [2000, 1000]]);
});
test('cliente apagado fica com o nome gravado, o atual vale quando existe', () => {
  const p = mes([
    op('venda', 2026, 12, 2, [['a', 1, 2000, 1000]], { clienteId: 'x', clienteNome: 'Antiga' }),
    op('venda', 2026, 12, 3, [['a', 2, 2000, 1000]], { clienteId: 'j', clienteNome: 'Joana' }),
    op('venda', 2026, 12, 4, [['a', 1, 700, 100]]),
  ], HOJE, [{ id: 'j', nome: 'Joana Ribeiro' }]);
  assert.deepEqual(p.clientes.map((c) => [c.nome, c.total, c.compras]), [['Joana Ribeiro', 4000, 1], ['Antiga', 2000, 1]]);
  assert.equal(p.semCliente, 700);
});
test('parados: 60 dias sem venda e sem entrada', () => {
  const prods = ['velho', 'caro', 'semcusto', 'vendido', 'chegou', 'zerado', 'semhistoria'].map((id) => ({
    id, nome: id, custo: id === 'semcusto' ? null : id === 'caro' ? 5000 : 100, lotes: id === 'zerado' ? [] : [{ validade: null, qtd: 2 }],
  }));
  const ops = [
    op('compra', 2026, 9, 1, [['velho', 2, 100], ['caro', 2, 5000], ['semcusto', 2, null], ['vendido', 3, 100], ['zerado', 1, 100]]),
    op('venda', 2026, 12, 1, [['vendido', 1, 200]]),
    op('compra', 2026, 9, 1, [['chegou', 1, 100]]),
    op('compra', 2026, 11, 30, [['chegou', 1, 100]]),
  ];
  const { parados } = N.painel(prods, [], ops, { tipo: 'mes', ref: HOJE }, HOJE);
  assert.deepEqual(parados.map((x) => [x.produto.id, x.dias, x.qtd, x.valor]), [['caro', 112, 2, 10000], ['velho', 112, 2, 200], ['semcusto', 112, 2, null]]);
});
test('desenho da miniatura', () => {
  const d = (nome, categoria) => N.tipoDesenho({ nome, categoria });
  assert.deepEqual([d('Colar coração', 'Semijoias'), d('Anel solitário', 'Semijoias'), d('Brinco argola', 'Semijoias'), d('Kaiak 100ml', 'Perfumes'), d('Creme para mãos', ''), d('Batom vermelho', 'Maquiagem'), d('Pano de prato', '')],
    ['colar', 'anel', 'brinco', 'perfume', 'creme', 'batom', 'caixa']);
});

test('item com duas compras: a conta usa a soma exata, nao a media arredondada', () => {
  const lotes = [{ validade: null, qtd: 2, custo: 1000, data: null }, { validade: null, qtd: 1, custo: 1001, data: 'x' }];
  const itens = [{ produtoId: 'a', nome: 'Creme', qtd: 3, valor: 2000, custo: 1000, lotes }];
  const venda = (motivo) => ({ ...op(motivo, 2026, 12, 2, []), itens });
  const p = mes([venda('venda'), venda('perda'), venda('uso')]);
  assert.deepEqual([p.custo, p.perdas, p.usoProprio, p.lucro], [3001, 3001, 3001, 6000 - 6002]);
  assert.equal(p.produtos[0].lucro, 2999);
  const d = mes([venda('venda'), venda('devolucao_cliente')]);
  assert.deepEqual([d.receita, d.custo], [0, 0]);
});
test('parte sem custo: vale o do produto de hoje; sem ele, o item inteiro fica sem custo', () => {
  const lotes = [{ validade: null, qtd: 1, custo: 800, data: null }, { validade: null, qtd: 1, custo: null, data: null }];
  const venda = (id) => ({ ...op('venda', 2026, 12, 2, []), itens: [{ produtoId: id, nome: id, qtd: 2, valor: 2000, custo: null, lotes }] });
  assert.equal(mes([venda('a')]).custo, 1800);
  const p = mes([venda('b')]);
  assert.deepEqual([p.custo, p.semCusto.produtos.map((x) => x.id)], [0, ['b']]);
});
test('parados: o valor soma o custo de cada compra', () => {
  const prods = [{ id: 'a', nome: 'a', custo: 1500, lotes: [{ validade: null, qtd: 2, custo: 1000 }, { validade: null, qtd: 1 }] }];
  const { parados } = N.painel(prods, [], [op('compra', 2026, 9, 1, [['a', 3, 1500]])], { tipo: 'mes', ref: HOJE }, HOJE);
  assert.equal(parados[0].valor, 3500);
});
