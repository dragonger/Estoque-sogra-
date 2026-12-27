import test from 'node:test';
import assert from 'node:assert/strict';
import { listaDeCompras, porMarca, reposicao, ritmoDe, textoDaLista } from '../www/js/reposicao.js';

const HOJE = new Date(2026, 5, 30, 12);
const ha = (n) => new Date(2026, 5, 30 - n, 12).toISOString(); // n dias atras
const prod = (id, qtd, extra = {}) => ({ id, nome: id, marca: '', minimo: 0, lotes: qtd ? [{ validade: null, qtd }] : [], ...extra });
const op = (motivo, dias, qtd, id = 'a', extra = {}) => ({
  motivo, data: ha(dias), tipo: ['compra', 'cadastro', 'devolucao_cliente'].includes(motivo) ? 'entrada' : 'saida',
  itens: [{ produtoId: id, qtd }], ...extra,
});
const entradaDe = (produtos, operacoes = [], pedidos = [], kits = [], dias = 30) => ({
  produtos, operacoes, pedidos, dias,
  produtoPorId: (id) => produtos.find((p) => p.id === id), kitPorId: (id) => kits.find((k) => k.id === id),
});
const um = (p, operacoes, dias = 30) => reposicao(entradaDe([p], operacoes, [], [], dias), HOJE)[0];
const resumo = (r, ...campos) => Object.fromEntries(campos.map((c) => [c, r[c]]));

test('poucas vendas nao viram estatistica: so repoe o minimo', () => {
  // uma venda so, ainda que grande
  const r = um(prod('a', 5), [op('venda', 5, 4)]);
  assert.deepEqual(resumo(r, 'base', 'media', 'porMes', 'duraDias', 'sugestao', 'motivo'), { base: 'minimo', media: null, porMes: null, duraDias: null, sugestao: 0, motivo: null });
  // duas vendas com so 2 unidades
  assert.equal(um(prod('a', 5), [op('venda', 5, 1), op('venda', 9, 1)]).base, 'minimo');
  // minimo 5 e 1 no estoque: comprar ate 6
  const m = um(prod('a', 1, { minimo: 5 }), [op('venda', 5, 2)]);
  assert.deepEqual(resumo(m, 'sugestao', 'motivo'), { sugestao: 5, motivo: 'acabando' });
});

test('nao vou repor sai da lista, menos o que falta para pedido', () => {
  const p = prod('a', 1, { minimo: 1, semRepor: true }), ops = [op('venda', 5, 4), op('venda', 9, 4)];
  assert.deepEqual(resumo(um(p, ops), 'sugestao', 'motivo'), { sugestao: 0, motivo: null });
  assert.equal(listaDeCompras(entradaDe([p], ops), HOJE).length, 0);
  assert.equal(listaDeCompras(entradaDe([{ ...p, semRepor: false }], ops), HOJE).length, 1);
  const pedido = { id: 'p', estado: 'novo', itens: [{ produtoId: 'a', qtd: 3 }] };
  const [i] = listaDeCompras(entradaDe([p], ops, [pedido]), HOJE);
  assert.deepEqual(resumo(i, 'sugestao', 'motivo'), { sugestao: 2, motivo: 'pedido' });
});

test('dias sem estoque nao derrubam o ritmo', () => {
  // 40 pecas ha 80 dias, acabaram ha 41: 39 dias com estoque, 40/39 por dia
  const r = um(prod('a', 0), [op('cadastro', 80, 40), op('venda', 79, 20), op('venda', 41, 20)]);
  // media 30,77; com folga 30,77 + 0,84 * 5,55 = 35,4
  assert.deepEqual(resumo(r, 'porMes', 'sugestao', 'duraDias', 'motivo'), { porMes: 31, sugestao: 36, duraDias: 0, motivo: 'ritmo' });
});

test('dia que comecou zerado mas teve venda conta', () => {
  // 40 dias comprando 1 e vendendo 1: 1 por dia
  const ops = Array.from({ length: 40 }, (_, d) => [op('compra', d, 1), op('venda', d, 1)]).flat();
  assert.equal(um(prod('a', 0), ops).porMes, 30);
});

test('desfeita, futura, perda e uso nao sao demanda; devolucao abate', () => {
  const ops = [op('venda', 10, 4), op('venda', 5, 3), op('devolucao_cliente', 3, 1), op('venda', 2, 50, 'a', { desfeita: ha(1) }),
    op('perda', 4, 5), op('uso', 4, 2), op('venda', -3, 9)];
  // 6 unidades em 90 dias = 2 por mes; alvo de 3 meses = 6 + 0,84 * 2,45 = 8,06 -> 9
  const r = um(prod('a', 10), ops);
  assert.deepEqual(resumo(r, 'base', 'porMes', 'sugestao', 'motivo'), { base: 'vendas', porMes: 2, sugestao: 0, motivo: null });
  assert.equal(um(prod('a', 10), ops, 90).media, 6);
});

test('pedido novo e reservado, com kit aberto', () => {
  const kits = [{ id: 'k', nome: 'Kit', preco: null, itens: [{ produtoId: 'a', qtd: 2 }, { produtoId: 'b', qtd: 1 }] }];
  const pedidos = [
    { id: '1', estado: 'aprovado', itens: [], fechado: { itens: [{ produtoId: 'a', qtd: 1 }] } },
    { id: '2', estado: 'novo', itens: [{ kitId: 'k', qtd: 2 }, { produtoId: 'a', qtd: 3 }, { kitId: 'sumiu', qtd: 1 }, { produtoId: 'x', qtd: 1 }] },
    { id: '3', estado: 'cancelado', itens: [{ produtoId: 'a', qtd: 99 }], fechado: { itens: [{ produtoId: 'a', qtd: 99 }] } },
  ];
  const dados = entradaDe([prod('a', 5), prod('b', 2)], [], pedidos, kits);
  const [a, b] = reposicao(dados, HOJE);
  // a: 1 reservado + 2 kits x 2 + 3 = 8
  assert.deepEqual(resumo(a, 'tem', 'comprometido', 'falta', 'sugestao', 'motivo'), { tem: 5, comprometido: 8, falta: 3, sugestao: 3, motivo: 'pedido' });
  assert.deepEqual(resumo(b, 'comprometido', 'falta', 'motivo'), { comprometido: 2, falta: 0, motivo: null });
  assert.deepEqual(listaDeCompras(dados, HOJE).map((i) => i.produto.id), ['a']);
});

test('lote vencido nao conta como estoque para vender', () => {
  const p = prod('a', 0, { minimo: 6, lotes: [{ validade: '2026-05', qtd: 4 }, { validade: '2026-06', qtd: 1 }, { validade: null, qtd: 1 }] });
  assert.deepEqual(resumo(um(p, []), 'tem', 'sugestao', 'motivo'), { tem: 2, sugestao: 5, motivo: 'acabando' });
});

test('produto novo conta so os dias que existe, com piso de 30', () => {
  // existe ha 10 dias e vendeu 4: divide por 30, nao por 10 nem por 90
  assert.equal(um(prod('a', 6), [op('cadastro', 10, 10), op('venda', 8, 2), op('venda', 2, 2)]).porMes, 4);
  // existe ha 45 dias e vendeu 45: 1 por dia
  assert.equal(um(prod('a', 55), [op('cadastro', 45, 100), op('venda', 44, 10), op('venda', 10, 35)]).porMes, 30);
});

const VENDE_UM_POR_DIA = [op('cadastro', 45, 100), op('venda', 44, 10), op('venda', 10, 35)];

test('mudar os dias muda a sugestao', () => {
  // 15: 15 + 0,84 * 3,87 -> 19 | 30: 30 + 4,6 -> 35 | 60: 60 + 6,5 -> 67; tem 55
  const de = (dias) => resumo(um(prod('a', 55), VENDE_UM_POR_DIA, dias), 'sugestao', 'motivo');
  assert.deepEqual(de(15), { sugestao: 0, motivo: null });
  assert.deepEqual(de(30), { sugestao: 0, motivo: null });
  assert.deepEqual(de(60), { sugestao: 12, motivo: 'ritmo' });
  assert.deepEqual(ritmoDe(prod('a', 55), VENDE_UM_POR_DIA, HOJE), { porMes: 30, duraDias: 55, base: 'vendas' });
});

test('por encomenda: chega e sai no mesmo dia, 1 por mes', () => {
  const ops = [80, 50, 20].flatMap((d) => [op('compra', d, 1), op('venda', d, 1)]);
  assert.equal(ritmoDe(prod('a', 0), ops, HOJE).porMes, 1);
});

test('reservas contam no aviso de acabando e na duracao', () => {
  const pedido = { id: 'p', estado: 'aprovado', itens: [], fechado: { itens: [{ produtoId: 'a', qtd: 3 }] } }, a = prod('a', 3, { minimo: 1 });
  const dep = { pedidos: [pedido], kitPorId: () => null, produtoPorId: () => a };
  assert.equal(listaDeCompras({ produtos: [a], operacoes: [], ...dep }, HOJE)[0]?.motivo, 'acabando');
  assert.equal(ritmoDe(prod('a', 55), VENDE_UM_POR_DIA, HOJE, dep).duraDias, 52);
});

test('nao altera o que recebe', () => {
  const produtos = [prod('a', 55, { minimo: 2 })];
  const pedidos = [{ id: '1', estado: 'novo', itens: [{ produtoId: 'a', qtd: 70 }] }];
  const antes = structuredClone({ produtos, operacoes: VENDE_UM_POR_DIA, pedidos });
  const dados = entradaDe(produtos, VENDE_UM_POR_DIA, pedidos);
  listaDeCompras(dados, HOJE);
  assert.deepEqual({ produtos, operacoes: VENDE_UM_POR_DIA, pedidos }, antes);
});

test('texto agrupado por marca, sem marca no fim, sem preco', () => {
  const item = (nome, marca, sugestao, qtd) => ({ produto: { nome, marca, preco: 1000, custo: 500 }, sugestao, qtd });
  const itens = [item('Brinco', '', 2), item('Kaiak', 'Natura', 1), item('Creme para mãos', 'Avon', 3), item('Batom', 'avon', 5, 4)];
  assert.equal(textoDaLista(itens), 'Avon:\n- 4 Batom\n- 3 Creme para mãos\n\nNatura:\n- 1 Kaiak\n\nSem marca:\n- 2 Brinco');
  assert.deepEqual(porMarca(itens).map(([m]) => m), ['Avon', 'Natura', 'Sem marca']);
  assert.equal(textoDaLista([]), '');
});

test('peca vencida nao segura o aviso de acabando', () => {
  const p = { id: 'v', nome: 'Creme', marca: 'Avon', minimo: 3, lotes: [{ validade: '2020-01', qtd: 4 }, { validade: null, qtd: 2 }] };
  const [i] = listaDeCompras({ produtos: [p], operacoes: [], pedidos: [], kitPorId: () => null, produtoPorId: () => p }, new Date(2026, 5, 15));
  assert.deepEqual([i.motivo, i.tem, i.sugestao], ['acabando', 2, 2]);
});

test('o que pediram e nao tinha: maior, nunca soma, ate comprar', () => {
  const falta = (dias, qtd, id = 'a') => ({ id: 'f' + dias, estado: 'recusado', itens: [], faltou: [{ produtoId: id, qtd }], faltouEm: ha(dias) });
  const de = (pedidos, ops = [], extra = {}) => resumo(reposicao(entradaDe([prod('a', 1, extra)], ops, pedidos), HOJE)[0], 'pediram', 'sugestao', 'motivo');
  const nada = { pediram: 0, sugestao: 0, motivo: null };
  assert.deepEqual(de([falta(2, 2), falta(60, 1)]), { pediram: 3, sugestao: 3, motivo: 'pediram' });
  assert.deepEqual(de([falta(61, 2)]), nada);
  // ja ia comprar 5: fica o maior
  assert.deepEqual(de([falta(2, 2)], [], { minimo: 5 }), { pediram: 2, sugestao: 5, motivo: 'acabando' });
  assert.deepEqual(de([falta(2, 9)], [], { minimo: 5 }), { pediram: 9, sugestao: 9, motivo: 'acabando' });
  // compra depois zera; antes, desfeita, devolucao e acerto nao
  assert.deepEqual(de([falta(10, 2)], [op('compra', 5, 1)]), nada);
  for (const o of [op('compra', 20, 1), op('compra', 5, 1, 'a', { desfeita: ha(1) }), op('devolucao_cliente', 5, 1), op('ajuste_mais', 5, 1)])
    assert.equal(de([falta(10, 2)], [o]).pediram, 2);
  assert.deepEqual(de([falta(2, 2)], [], { semRepor: true }), nada);
  // pedido antigo e backup estragado
  const ruins = [{ id: '1', estado: 'entregue', itens: [] }, { ...falta(2, 1), faltou: 'x' }, { ...falta(2, 1), faltou: [null, { produtoId: 'a', qtd: -3 }, { produtoId: 'a', qtd: '2' }] }, { ...falta(2, 4), faltouEm: 'ontem' }];
  assert.deepEqual(de(ruins), nada);
});
