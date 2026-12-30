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

// ---- 1.16: cada compra guarda o proprio custo ----
const dia = (n) => `2026-12-${String(n).padStart(2, '0')}T12:00:00.000Z`;
const um = (custo = 1000, lotes = [{ validade: null, qtd: 5 }]) => {
  const m = new Map([['c', { id: 'c', nome: 'Creme', custo, preco: 3000, lotes }]]), ops = [];
  const g = (i) => m.get(i);
  const faz = (motivo, qtd, valor = null, n = ops.length + 1, extra = {}) => {
    const { validade = null, cliente } = extra;
    const op = gravar(m, N.aplicar({ motivo, cliente, data: dia(n), itens: [{ produtoId: 'c', qtd, valor, validade }] }, g, ops));
    ops.push(op);
    return op;
  };
  // como o app: grava a operacao desfeita e as outras que mudaram junto
  const volta = (op) => {
    const r = N.desfazer(ops.find((o) => o.id === op.id), g, ops);
    for (const o of [r.operacao, ...r.ajustadas]) ops[ops.findIndex((x) => x.id === o.id)] = o;
    return gravar(m, r);
  };
  const custos = () => N.lotesEmOrdem(m.get('c')).map((l) => [l.qtd, N.custoLote(l, m.get('c'))]);
  return { m, ops, g, faz, volta, custos, p: () => m.get('c') };
};

test('compra nova nao revaloriza o estoque antigo, e a venda pega a compra mais antiga primeiro', () => {
  const x = um();
  x.faz('compra', 5, 1500);
  assert.deepEqual(x.custos(), [[5, 1000], [5, 1500]]);
  assert.equal(x.p().custo, 1500);
  const v = x.faz('venda', 7, 3000);
  assert.deepEqual(v.itens[0].lotes, [{ validade: null, qtd: 5, custo: 1000, data: null }, { validade: null, qtd: 2, custo: 1500, data: dia(1) }]);
  assert.equal(N.custoDoItem(v.itens[0], x.p()), 8000);
  assert.equal(v.itens[0].custo, 1143); // media arredondada, so para mostrar
  assert.deepEqual(x.custos(), [[3, 1500]]);
  const r = N.resumo([x.p()], x.ops);
  assert.deepEqual([r.custo, r.venda, r.lucro], [4500, 9000, 4500]);
  x.volta(v);
  assert.deepEqual(x.custos(), [[5, 1000], [5, 1500]]);
});
test('validade manda primeiro, depois a data; so junta o que e da mesma entrada', () => {
  const x = um(1000, []);
  x.faz('compra', 1, 1000, 1);
  x.faz('compra', 1, 2000, 2);
  x.faz('compra', 1, 1000, 3);
  x.faz('compra', 1, 1000, 4); // mesmo custo da anterior, mas outra compra: linha separada
  assert.deepEqual(x.custos(), [[1, 1000], [1, 2000], [1, 1000], [1, 1000]]);
  assert.deepEqual(x.p().lotes.map((l) => l.data), [dia(1), dia(2), dia(3), dia(4)]);
  x.faz('compra', 1, 5000, 5, { validade: '2027-01' });
  assert.equal(x.faz('venda', 1, 9000).itens[0].custo, 5000);
  assert.equal(x.faz('venda', 1, 9000).itens[0].custo, 1000);
});
test('compra sem valor, cadastro e acerto entram com o custo do produto', () => {
  const x = um();
  x.faz('compra', 1, null);
  x.faz('ajuste_mais', 1);
  x.faz('cadastro', 1);
  assert.deepEqual(x.custos(), [[5, 1000], [1, 1000], [1, 1000], [1, 1000]]);
  assert.equal(x.p().custo, 1000);
});
test('primeiro custo vale para o que nao tinha nenhum, e desfazer volta a ficar sem', () => {
  const x = um(null);
  const c = x.faz('compra', 2, 1500);
  assert.deepEqual(x.custos(), [[5, 1500], [2, 1500]]);
  x.volta(c);
  assert.deepEqual(x.custos(), [[5, null]]);
  assert.equal(x.p().custo, null);
});
test('desfazer compra tira do lote dela e volta o custo do produto', () => {
  const x = um();
  const c = x.faz('compra', 5, 1500);
  x.volta(c);
  assert.deepEqual(x.custos(), [[5, 1000]]);
  assert.equal(x.p().custo, 1000);
});
test('desfazer compra de que ja saiu peca e recusado, sem tirar de outra', () => {
  const x = um(1000, []);
  const a = x.faz('compra', 5, 1000);
  x.faz('compra', 5, 1500);
  x.faz('venda', 2, 3000);
  const antes = structuredClone(x.p());
  assert.throws(() => x.volta(a), { message: '2 peças desta compra já saíram do estoque. Se a quantidade está errada, use “Corrigir quantidade”. Se o custo está errado, corrija na página do produto.' });
  assert.deepEqual(x.p(), antes);
});
test('recusa no singular e tambem para cadastro, acerto e devolucao de cliente', () => {
  for (const [motivo, nome] of [['compra', 'desta compra'], ['cadastro', 'deste cadastro'], ['ajuste_mais', 'deste acerto'], ['devolucao_cliente', 'desta devolução']]) {
    const x = um(1000, []);
    const e = x.faz(motivo, 2, motivo === 'compra' ? 1500 : null);
    x.faz('compra', 5, 2000);
    x.faz('venda', 1, 3000);
    assert.throws(() => x.volta(e), new RegExp(`^Error: 1 peça ${nome} já saiu do estoque\\.`));
    assert.equal(N.estoque(x.p()), 6);
  }
});
test('compra com o mesmo custo fica em linha separada: corrige so a nova', () => {
  const x = um();
  x.faz('compra', 5, 1000); // o campo veio preenchido com o custo antigo
  assert.deepEqual(x.custos(), [[5, 1000], [5, 1000]]);
  const p = N.corrigirCompra(x.p(), 1, 1500, x.ops);
  assert.deepEqual([p.custo, N.custoEstoque(p)], [1500, 5 * 1000 + 5 * 1500]);
});
test('duas linhas na mesma compra: desfazer tira so as dela', () => {
  const x = um(1000, []);
  const a = gravar(x.m, N.aplicar({ motivo: 'compra', data: dia(1), itens: [{ produtoId: 'c', qtd: 5, valor: 1000 }, { produtoId: 'c', qtd: 5, valor: 1500 }] }, x.g, x.ops));
  x.ops.push(a);
  x.faz('compra', 5, 1000, 1); // mesmo dia e mesmo custo da primeira linha
  assert.equal(new Set(x.p().lotes.map((l) => l.data)).size, 3);
  x.volta(a);
  assert.deepEqual([x.custos(), x.p().custo], [[[5, 1000]], 1000]);
});
test('a data do lote nunca volta, mesmo com o relogio para tras; a da operacao e a do celular', () => {
  const x = um(1000, []);
  x.faz('compra', 1, 1500, 10);
  const b = x.faz('compra', 1, 2000, 2);
  assert.equal(b.data, dia(2));
  assert.equal(b.itens[0].lotes[0].data, new Date(Date.parse(dia(10)) + 1).toISOString());
  assert.deepEqual(x.custos(), [[1, 1500], [1, 2000]]);
  assert.equal(N.corrigirCompra(x.p(), 1, 2100, x.ops).custo, 2100); // a ultima e a que entrou por ultimo
  assert.equal(N.corrigirCompra(x.p(), 0, 1600, x.ops).custo, 2000);
  x.volta(b);
  assert.equal(x.p().custo, 1500);
});
test('duas entradas no mesmo instante tem datas de lote diferentes', () => {
  const x = um(1000, []);
  const a = x.faz('compra', 1, 1500, 3);
  x.faz('compra', 1, 2000, 3);
  x.volta(a);
  assert.deepEqual([x.custos(), x.p().custo], [[[1, 2000]], 2000]);
});
test('a ultima compra e dona do custo, mesmo de valor igual; editar e corrigir tiram a posse', () => {
  const x = um();
  const a = x.faz('compra', 1, 1500);
  assert.equal(x.p().custoDe, a.id);
  assert.deepEqual([a.itens[0].custoAntes, a.itens[0].custoDeAntes], [1000, null]);
  const igual = x.faz('compra', 1, 1500);
  assert.equal(x.p().custoDe, igual.id);
  assert.deepEqual([igual.itens[0].custoAntes, igual.itens[0].custoDeAntes], [1500, a.id]);
  assert.equal(N.mudarCusto(x.p(), 1500).custoDe, igual.id);
  assert.equal(N.mudarCusto(x.p(), 1600).custoDe, undefined);
  assert.equal(N.corrigirCompra(x.p(), 2, 1600, x.ops).custoDe, undefined);
});
test('duas compras ao mesmo preco novo: desfazer a primeira mantem o custo da segunda', () => {
  const x = um();
  const a = x.faz('compra', 5, 1500), b = x.faz('compra', 5, 1500);
  x.volta(a);
  assert.equal(x.p().custo, 1500);
  x.volta(b);
  assert.equal(x.p().custo, 1000);
});
test('desfazer compra nao mexe no custo posto a mao, mesmo de valor igual', () => {
  const x = um();
  const a = x.faz('compra', 5, 1000);
  x.m.set('c', N.mudarCusto(x.p(), 1200));
  x.volta(a);
  assert.equal(x.p().custo, 1200);
  // editou para o valor de uma compra ja desfeita, comprou e desfez: volta o editado
  const y = um();
  y.volta(y.faz('compra', 5, 1500));
  y.m.set('c', N.mudarCusto(y.p(), 1500));
  y.volta(y.faz('compra', 5, 2000));
  assert.equal(y.p().custo, 1500);
});
test('desfazer a compra que nao e a ultima repassa o custo de antes para a seguinte', () => {
  const x = um();
  const a = x.faz('compra', 1, 1500), b = x.faz('compra', 1, 2000), c = x.faz('compra', 1, 1500);
  const r = N.desfazer(x.ops[0], x.g, x.ops);
  assert.deepEqual(r.ajustadas.map((o) => [o.id, o.itens[0].custoAntes, o.itens[0].custoDeAntes]), [[b.id, 1000, null]]);
  assert.equal(r.produtos[0].custo, 1500); // a ultima e que manda, mesmo com o valor da desfeita
  x.volta(a);
  x.volta(c);
  assert.equal(x.p().custo, 2000);
  x.volta(b);
  assert.deepEqual([x.p().custo, x.p().custoDe], [1000, undefined]);
});
test('compra de antes corrigida: desfazer a seguinte volta o valor corrigido', () => {
  const x = um(1000, []);
  x.faz('compra', 1, 1500);
  const b = x.faz('compra', 1, 2000);
  x.m.set('c', N.corrigirCompra(x.p(), 0, 1400, x.ops));
  x.volta(b);
  assert.deepEqual([x.custos(), x.p().custo], [[[1, 1400]], 1400]);
});
test('corrigir: se a linha mudou desde o toque, nada e gravado', () => {
  const x = um();
  x.faz('compra', 5, 1500);
  const l = N.lotesEmOrdem(x.p())[0], visto = { custo: 1000, validade: l.validade, data: l.data, qtd: l.qtd };
  assert.equal(N.custoLote(N.lotesEmOrdem(N.corrigirCompra(x.p(), 0, 900, x.ops, visto))[0], {}), 900);
  x.faz('venda', 5, 3000); // a primeira linha acabou: a posicao 0 agora e outra compra
  assert.throws(() => N.corrigirCompra(x.p(), 0, 900, x.ops, visto), /mudou/);
});
test('a origem de cada linha: que entrada foi e quando', () => {
  const x = um();
  x.faz('ajuste_mais', 1, null, 4);
  const [velho, novo] = N.lotesEmOrdem(x.p());
  assert.equal(N.origemDoLote(velho, x.ops), null);
  assert.deepEqual(N.origemDoLote(novo, x.ops), { motivo: 'ajuste_mais', data: dia(4) });
});
test('desfazer compras fora de ordem chega ao custo de antes de todas', () => {
  const x = um();
  const a = x.faz('compra', 1, 1200), b = x.faz('compra', 1, 1500);
  x.volta(a);
  assert.equal(x.p().custo, 1500);
  x.volta(b);
  assert.equal(x.p().custo, 1000);
  assert.deepEqual(x.custos(), [[5, 1000]]);
});
test('devolucao de cliente volta com o custo da venda dela que ainda nao voltou', () => {
  const x = um(), cliente = { id: 'r', nome: 'Rosa' };
  x.faz('venda', 1, 3000, 1, { cliente }); // custou 1000
  x.faz('compra', 1, 1500, 2);
  x.faz('venda', 5, 3000, 3, { cliente }); // 4 de 1000 e 1 de 1500
  x.faz('compra', 1, 2000, 4);
  const d = x.faz('devolucao_cliente', 2, 3000, 5, { cliente });
  assert.equal(N.custoDoItem(d.itens[0], x.p()), 2500);
  assert.equal(x.p().custo, 2000);
  // o resto da venda, a primeira venda e, sem mais venda, o custo do produto
  assert.equal(N.custoDoItem(x.faz('devolucao_cliente', 5, 3000, 6, { cliente }).itens[0], x.p()), 3000 + 1000 + 2000);
  assert.equal(x.faz('devolucao_cliente', 1, 3000, 7).itens[0].custo, 2000); // sem cliente
});
test('operacao antiga: desfazer volta com o custo anotado nela', () => {
  const x = um(1500, []);
  const antiga = { id: 'v', tipo: 'saida', motivo: 'venda', data: dia(1), itens: [{ produtoId: 'c', nome: 'Creme', qtd: 2, custo: 1000, lotes: [{ validade: null, qtd: 2 }] }] };
  assert.equal(N.custoDoItem(antiga.itens[0], x.p()), 2000);
  gravar(x.m, N.desfazer(antiga, x.g, [antiga]));
  assert.deepEqual(x.custos(), [[2, 1000]]);
  const entrada = { id: 'e', tipo: 'entrada', motivo: 'compra', data: dia(2), itens: [{ produtoId: 'c', nome: 'Creme', qtd: 2, custo: 1000, lotes: [{ validade: null, qtd: 2 }] }] };
  gravar(x.m, N.desfazer(entrada, x.g, [entrada]));
  assert.deepEqual([x.custos(), x.p().custo], [[], 1500]);
});
test('editar o custo do produto muda so o que custava igual a ele', () => {
  const x = um();
  x.faz('compra', 5, 1500);
  x.faz('compra', 1, 1000); // ultima: p.custo volta a 1000
  const p = N.mudarCusto(x.p(), 1100);
  assert.deepEqual(N.lotesEmOrdem(p).map((l) => [l.qtd, N.custoLote(l, p)]), [[5, 1100], [5, 1500], [1, 1100]]);
  assert.equal(p.custo, 1100);
  const sem = N.mudarCusto(um().p(), null);
  assert.equal(N.custoEstoque(sem), null);
});
test('corrigir o custo de uma compra: so a ultima muda o custo do produto', () => {
  const x = um();
  x.faz('compra', 5, 1500);
  let p = N.corrigirCompra(x.p(), 0, 900, x.ops);
  assert.deepEqual([p.custo, N.lotesEmOrdem(p).map((l) => N.custoLote(l, p))], [1500, [900, 1500]]);
  p = N.corrigirCompra(x.p(), 1, 1600, x.ops);
  assert.deepEqual([p.custo, N.lotesEmOrdem(p).map((l) => N.custoLote(l, p))], [1600, [1000, 1600]]);
  // o mesmo preco da ultima em outra compra mais velha nao e a ultima
  const y = um(1000, []);
  y.faz('compra', 1, 2000, 1); y.faz('compra', 1, 3000, 2); y.faz('compra', 1, 2000, 3);
  assert.equal(N.corrigirCompra(y.p(), 0, 1, y.ops).custo, 2000);
  assert.equal(N.corrigirCompra(y.p(), 2, 1, y.ops).custo, 1);
  assert.throws(() => N.corrigirCompra(y.p(), 9, 1, y.ops), /não está mais/);
});
test('avisos juntam o mesmo mes de custos diferentes', () => {
  const x = um(1000, []);
  x.faz('compra', 1, 1000, 1, { validade: '2027-01' });
  x.faz('compra', 2, 2000, 2, { validade: '2027-01' });
  assert.deepEqual(N.avisos([x.p()], new Date(2026, 11, 22)).vencendo.map((v) => [v.validade, v.qtd]), [['2027-01', 3]]);
});
test('backup aceita custo e data nos lotes e recusa os estragados', () => {
  const b = (l) => ({ formato: 'meu-estoque', versao: 1, clientes: [], operacoes: [], produtos: [{ id: 'x', nome: 'x', lotes: [{ validade: null, qtd: 1, ...l }] }] });
  for (const l of [{}, { custo: 0 }, { custo: null }, { custo: 1500, data: dia(1) }]) N.validarBackup(b(l));
  for (const l of [{ custo: -1 }, { custo: 1.5 }, { custo: '10' }, { data: 5 }]) assert.throws(() => N.validarBackup(b(l)), /danificado/);
});
