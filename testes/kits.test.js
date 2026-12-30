import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../www/js/nucleo.js';

const prod = (id, preco, custo, qtd = 100) => ({ id, nome: id.toUpperCase(), preco, custo, lotes: qtd ? [{ validade: null, qtd }] : [], minimo: 0 });
const mapa = (...ps) => new Map(ps.map((p) => [p.id, p]));
const kit = (itens, preco = null, id = 'k') => ({ id, nome: `Kit ${id}`, preco, apelidos: [], itens: itens.map(([produtoId, qtd]) => ({ produtoId, qtd })) });
const gravar = (m, r) => { for (const p of r.produtos) m.set(p.id, p); return r.operacao; };
const soma = (itens) => itens.reduce((s, i) => s + i.valor * i.qtd, 0);
const abrir = (m, k, qtd, valor) => N.abrirKits([{ kitId: k.id, qtd, valor }], () => k, (i) => m.get(i));
const linhas = (itens) => itens.map((i) => [i.produtoId, i.qtd, i.valor]);

test('soma, preco e disponivel', () => {
  const m = mapa(prod('a', 1000, 400, 7), prod('b', 500, null, 5));
  const g = (i) => m.get(i);
  const k = kit([['a', 2], ['b', 1], ['sumiu', 9]]);
  assert.deepEqual(N.somaKit(k.itens, g), { preco: 2500, custo: null });
  assert.deepEqual(N.somaKit([], g), { preco: null, custo: null });
  assert.deepEqual(N.somaKit([{ produtoId: 'sumiu', qtd: 1 }], g), { preco: null, custo: null });
  assert.equal(N.precoKit(k, g), 2500);
  assert.equal(N.precoKit({ ...k, preco: 0 }, g), 0);
  assert.equal(N.disponivelKit(k, g), 3);
  assert.equal(N.disponivelKit(kit([['a', 2], ['a', 2]]), g), 1);
  assert.equal(N.disponivelKit(kit([]), g), 0);
});

test('100,00 em 3 unidades vira 2 x 33,33 e 1 x 33,34', () => {
  const m = mapa(prod('a', 700, 1));
  assert.deepEqual(linhas(abrir(m, kit([['a', 3]]), 1, 10000).itens), [['a', 2, 3333], ['a', 1, 3334]]);
});

test('divide na proporcao do preco, do custo ou da media', () => {
  const m = mapa(prod('a', 3000, 1), prod('b', 1000, 1), prod('c', null, 1000), prod('d', null, null), prod('e', 0, 0), prod('f', 0, 0));
  assert.deepEqual(linhas(abrir(m, kit([['a', 1], ['b', 1]]), 1, 2000).itens), [['a', 1, 1500], ['b', 1, 500]]);
  assert.deepEqual(linhas(abrir(m, kit([['a', 1], ['c', 1]]), 1, 2000).itens), [['a', 1, 1500], ['c', 1, 500]]);
  // d sem nada pesa a media de a (3000) e b (1000)
  assert.deepEqual(linhas(abrir(m, kit([['a', 1], ['b', 1], ['d', 1]]), 1, 600).itens), [['a', 1, 300], ['b', 1, 100], ['d', 1, 200]]);
  // tudo zero: partes iguais por unidade
  assert.deepEqual(linhas(abrir(m, kit([['e', 3], ['f', 1]]), 1, 400).itens), [['e', 3, 100], ['f', 1, 100]]);
  assert.deepEqual(linhas(abrir(m, kit([['d', 1]]), 2, 99).itens), [['d', 2, 99]]);
});

test('a soma bate no centavo em casos dificeis', () => {
  const m = mapa(prod('a', 999, 1), prod('b', 1, 1), prod('c', null, null), prod('d', 0, 0), prod('e', 333333, 1));
  const kits = [kit([['a', 1], ['b', 1]]), kit([['a', 3], ['b', 7], ['c', 2]]), kit([['c', 3], ['d', 7]]),
    kit([['d', 1], ['e', 11], ['a', 13]]), kit([['a', 1], ['a', 2]]), kit([['e', 99999], ['b', 1]])];
  for (const k of kits) for (const qtd of [1, 2, 3, 7, 99999]) for (const valor of [0, 1, 2, 101, 9999, 10000, 123457]) {
    const r = abrir(m, k, qtd, valor);
    assert.equal(soma(r.itens), valor * qtd, `${k.itens.map((i) => i.qtd)} ${qtd} ${valor}`);
    assert.ok(r.itens.every((i) => Number.isInteger(i.valor) && i.valor >= 0 && i.qtd > 0 && i.kit === 0 && i.validade === null));
    assert.ok(r.itens.length <= 2 * k.itens.length);
    for (const i of k.itens) {
      const total = r.itens.filter((x) => x.produtoId === i.produtoId).reduce((s, x) => s + x.qtd, 0);
      assert.equal(total, k.itens.filter((x) => x.produtoId === i.produtoId).reduce((s, x) => s + x.qtd, 0) * qtd);
    }
  }
});

test('preco nulo, itens comuns, varios kits e erros', () => {
  const m = mapa(prod('a', 100, 50), prod('b', 200, 50));
  const ks = mapa(kit([['a', 1]], null, 'x'), kit([['b', 2], ['sumiu', 1]], null, 'y'), kit([['sumiu', 1]], null, 'z'), kit([], null, 'v'));
  const g = (i) => m.get(i), gk = (i) => ks.get(i);
  const solto = { produtoId: 'a', qtd: 1, valor: 90, validade: '2027-01' };
  const r = N.abrirKits([solto, { kitId: 'x', qtd: 2, valor: null }, { kitId: 'y', qtd: 1, valor: 301 }], gk, g);
  assert.equal(r.itens[0], solto);
  assert.deepEqual(r.itens.slice(1).map((i) => [i.produtoId, i.qtd, i.valor, i.kit]), [['a', 2, null, 0], ['b', 1, 150, 1], ['b', 1, 151, 1]]);
  assert.deepEqual(r.kits, [{ id: 'x', nome: 'Kit x', qtd: 2, valor: null }, { id: 'y', nome: 'Kit y', qtd: 1, valor: 301 }]);
  assert.throws(() => N.abrirKits([{ kitId: 'nao', qtd: 1, valor: 1 }], gk, g), /não existe/);
  for (const kitId of ['z', 'v']) assert.throws(() => N.abrirKits([{ kitId, qtd: 1, valor: 1 }], gk, g), /sem produtos/);
  for (const qtd of [0, 1.5, -1]) assert.throws(() => N.abrirKits([{ kitId: 'x', qtd, valor: 1 }], gk, g));
});

const venda = (m, rascunho, ks, extra = {}) => {
  const r = N.abrirKits(rascunho, (i) => ks.get(i), (i) => m.get(i));
  return gravar(m, N.aplicar({ motivo: 'venda', itens: r.itens, kits: r.kits, ...extra }, (i) => m.get(i)));
};
const cenario = () => ({
  m: mapa(prod('a', 1000, 400, 10), prod('b', 500, 200, 10)),
  ks: mapa(kit([['a', 1], ['b', 2]], 1500)),
});

test('venda de kit com o mesmo produto solto baixa o estoque certo e desfaz', () => {
  const { m, ks } = cenario();
  const antes = structuredClone([...m]);
  const op = venda(m, [{ kitId: 'k', qtd: 2, valor: 1500 }, { produtoId: 'a', qtd: 3, valor: 1000 }], ks);
  assert.deepEqual([N.estoque(m.get('a')), N.estoque(m.get('b'))], [5, 6]);
  assert.equal(N.totalOperacao(op), 6000);
  assert.deepEqual(op.kits, [{ id: 'k', nome: 'Kit k', qtd: 2, valor: 1500 }]);
  assert.equal('kit' in op.itens.at(-1), false);
  const d = gravar(m, N.desfazer(op, (i) => m.get(i)));
  assert.deepEqual([...m], antes);
  assert.deepEqual(d.kits, op.kits);
  assert.deepEqual(d.itens, op.itens);
});

test('operacao sem kit fica como antes', () => {
  const { m } = cenario();
  const { operacao } = N.aplicar({ motivo: 'venda', itens: [{ produtoId: 'a', qtd: 1 }], kits: [] }, (i) => m.get(i));
  assert.equal('kits' in operacao, false);
  assert.equal('kit' in operacao.itens[0], false);
  assert.deepEqual(N.linhasOperacao(operacao), [{ nome: 'A', qtd: 1, valor: null, itens: null }]);
});

test('faltas com os itens abertos somam kit e solto', () => {
  const { m, ks } = cenario();
  const r = N.abrirKits([{ kitId: 'k', qtd: 4, valor: 1500 }, { produtoId: 'b', qtd: 3 }], (i) => ks.get(i), (i) => m.get(i));
  assert.deepEqual(N.faltas(r.itens, (i) => m.get(i)).map((f) => [f.produto.id, f.falta]), [['b', 1]]);
});

test('linhasOperacao junta o kit numa linha so', () => {
  const { m, ks } = cenario();
  ks.set('j', kit([['a', 3]], 10000, 'j'));
  const op = venda(m, [{ produtoId: 'b', qtd: 1, valor: 500 }, { kitId: 'k', qtd: 2, valor: 1501 }, { kitId: 'j', qtd: 1, valor: 10000 }], ks);
  assert.deepEqual(N.linhasOperacao(op), [
    { nome: 'B', qtd: 1, valor: 500, itens: null },
    { nome: 'Kit k', qtd: 2, valor: 1501, itens: [{ nome: 'A', qtd: 2 }, { nome: 'B', qtd: 4 }] },
    { nome: 'Kit j', qtd: 1, valor: 10000, itens: [{ nome: 'A', qtd: 3 }] },
  ]);
});

test('painel conta os kits sem mudar os outros numeros', () => {
  const { m, ks } = cenario();
  ks.set('j', kit([['a', 1]], 900, 'j'));
  const hoje = new Date(2026, 11, 22), data = hoje.toISOString();
  const ops = [
    venda(m, [{ kitId: 'k', qtd: 2, valor: 1500 }, { produtoId: 'a', qtd: 1, valor: 1000 }], ks, { data }),
    venda(m, [{ kitId: 'j', qtd: 3, valor: 900 }], ks, { data }),
  ];
  const volta = N.abrirKits([{ kitId: 'j', qtd: 1, valor: 900 }], (i) => ks.get(i), (i) => m.get(i));
  ops.push(gravar(m, N.aplicar({ motivo: 'devolucao_cliente', ...volta, data }, (i) => m.get(i))));
  const desfeita = venda(m, [{ kitId: 'k', qtd: 1, valor: 1500 }], ks, { data });
  ops.push(gravar(m, N.desfazer(desfeita, (i) => m.get(i))));
  const painel = (o) => N.painel([...m.values()], [], o, { tipo: 'mes', ref: hoje }, hoje);
  const p = painel(ops);
  assert.deepEqual(p.kits, [
    { id: 'k', nome: 'Kit k', qtd: 2, receita: 3000, lucro: 3000 - 2 * 800 },
    { id: 'j', nome: 'Kit j', qtd: 2, receita: 1800, lucro: 1800 - 800 },
  ]);
  const semMarca = ops.map(({ kits, ...o }) => ({ ...o, itens: o.itens.map(({ kit: _, ...i }) => i) }));
  const q = painel(semMarca);
  assert.deepEqual(q.kits, []);
  assert.deepEqual({ ...p, kits: [] }, q);
  assert.equal(p.receita, 3000 + 1000 + 1800);
  assert.equal(painel([ops[1], { ...ops[2], data: new Date(2026, 10, 1).toISOString() }]).kits[0].qtd, 3);
});

test('painel: lucro do kit nulo quando falta custo', () => {
  const m = mapa(prod('a', 100, 50), prod('b', 100, null));
  const hoje = new Date(2026, 11, 22);
  const op = venda(m, [{ kitId: 'k', qtd: 1, valor: 150 }], mapa(kit([['a', 1], ['b', 1]])), { data: hoje.toISOString() });
  assert.equal(N.painel([...m.values()], [], [op], { ref: hoje }, hoje).kits[0].lucro, null);
});

test('backup sem, com e com kits estragados', () => {
  const b = { formato: N.FORMATO, versao: 1, produtos: [], clientes: [], operacoes: [] };
  assert.ok(N.validarBackup(b));
  assert.ok(N.validarBackup({ ...b, kits: [] }));
  assert.ok(N.validarBackup({ ...b, kits: [kit([['a', 2]])] }));
  const ok = kit([['a', 1]]);
  for (const kits of [{}, 'x', [null], [{ ...ok, id: 1 }], [{ ...ok, nome: null }], [{ ...ok, itens: null }],
    [{ ...ok, itens: [null] }], [{ ...ok, itens: [{ qtd: 1 }] }], [kit([['a', 0]])], [kit([['a', 1.5]])], [kit([['a', '1']])]])
    assert.throws(() => N.validarBackup({ ...b, kits }), /danificado/);
});

test('custo do kit e o do que sairia agora, na ordem de saida', () => {
  const a = { id: 'a', nome: 'A', preco: 3000, custo: 1500, lotes: [{ validade: null, qtd: 1, custo: 1000 }, { validade: null, qtd: 1 }] };
  const b = prod('b', 1000, 200, 0);
  const g = (i) => (i === 'a' ? a : b);
  const custo = (n) => N.somaKit([{ produtoId: 'a', qtd: n }], g).custo;
  assert.deepEqual([custo(1), custo(2), custo(3)], [1000, 2500, 4000]); // faltando peca, o resto pelo custo do produto
  assert.equal(N.somaKit([{ produtoId: 'a', qtd: 2 }, { produtoId: 'b', qtd: 1 }], g).custo, 2700);
  assert.equal(N.somaKit([{ produtoId: 'a', qtd: 3 }], () => ({ ...a, custo: null })).custo, null);
});
test('venda de kit que pega duas compras fecha com o custo de cada uma', () => {
  const { m, ks } = cenario();
  gravar(m, N.aplicar({ motivo: 'compra', itens: [{ produtoId: 'b', qtd: 10, valor: 301 }] }, (i) => m.get(i)));
  const hoje = new Date(2026, 11, 22);
  const op = venda(m, [{ kitId: 'k', qtd: 6, valor: 1500 }], ks, { data: hoje.toISOString() });
  // b: 12 unidades, 10 de 200 e 2 de 301; a: 6 de 400
  assert.equal(N.painel([...m.values()], [], [op], { ref: hoje }, hoje).kits[0].lucro, 9000 - (6 * 400 + 10 * 200 + 2 * 301));
});
