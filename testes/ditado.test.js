import test from 'node:test';
import assert from 'node:assert/strict';
import { entender } from '../www/js/ditado.js';

const P = [
  ['maos', 'Creme para mãos', 'Avon', 'Cremes'], ['facial', 'Creme facial noite', 'Avon', 'Cremes'],
  ['kaiak', 'Kaiak 100 ml', 'Natura', 'Perfumes'], ['vip', '212 VIP', 'Carolina Herrera', 'Perfumes'],
  ['dolce', 'Dolce e Gabbana Light Blue', '', 'Perfumes'], ['batom', 'Batom vermelho', 'Avon', 'Maquiagem'],
  ['brinco', 'Brinco argola dourada', 'Bravanel', 'Semijoias'], ['anel', 'Anel solitário', 'Bravanel', 'Semijoias'],
  ['colar', 'Colar coração', 'Bravanel', 'Semijoias'],
].map(([id, nome, marca, categoria]) => ({ id, nome, marca, categoria }));
const C = [['ms', 'Maria Silva'], ['mo', 'Maria Souza'], ['j', 'Joana'], ['cr', 'Dona Cristina']].map(([id, nome]) => ({ id, nome }));
const ler = (f) => entender(f, P, C);
const itens = (r) => r.itens.map((i) => [i.qtd, i.produto?.id ?? null]);

const casos = [
  ['2 cremes para mãos da Avon para a Joana', 'venda', [[2, 'maos']], 'j'],
  ['Vendi dois batons vermelhos e três anéis solitários para Maria Silva', 'venda', [[2, 'batom'], [3, 'anel']], 'ms'],
  ['vendi dois batons vermelhos três anéis solitários pra dona Cristina', 'venda', [[2, 'batom'], [3, 'anel']], 'cr'],
  ['chegaram vinte e cinco caiaque', 'compra', [[25, 'kaiak']], null],
  ['Adicionar 10 Kaiak 100ml', 'compra', [[10, 'kaiak']], null],
  ['vendi um 212 vip para Joana', 'venda', [[1, 'vip']], 'j'],
  ['vendi 212 vip para Joana', 'venda', [[1, 'vip']], 'j'],
  ['vendi um dolce e gabbana e um colar coração para a Joana', 'venda', [[1, 'dolce'], [1, 'colar']], 'j'],
  ['a Joana comprou um par de brincos argola', 'venda', [[1, 'brinco']], 'j'],
  ['quebrou um colar', 'perda', [[1, 'colar']], null],
  ['tirei um batom para uso próprio', 'uso', [[1, 'batom']], null],
  ['chegou meia dúzia de batom', 'compra', [[6, 'batom']], null],
  ['chegaram duas dúzias de colar', 'compra', [[24, 'colar']], null],
  ['vendi para a Joana 2 batons e 1 colar', 'venda', [[2, 'batom'], [1, 'colar']], 'j'],
  ['dar entrada em 5 brincos', 'compra', [[5, 'brinco']], null],
  ['Vendi 2 batons, 1 colar.', 'venda', [[2, 'batom'], [1, 'colar']], null],
  ['vendi creme para mãos', 'venda', [[1, 'maos']], null],
  ['a Joana devolveu um anel', 'devolucao_cliente', [[1, 'anel']], 'j'],
];
for (const [f, motivo, its, cli] of casos) test(f, () => {
  const r = ler(f);
  assert.deepEqual([r.motivo, itens(r), r.cliente?.certo?.id ?? null], [motivo, its, cli]);
});

test('pergunta quando ha dois cremes da Avon', () => {
  const r = ler('2 cremes da Avon para a Joana');
  assert.equal(r.itens[0].produto, null);
  assert.deepEqual(r.itens[0].opcoes.map((p) => p.id).sort(), ['facial', 'maos']);
  assert.equal(r.itens[0].qtd, 2);
});
test('pergunta qual Maria', () => {
  const r = ler('vendi um colar para Maria');
  assert.equal(r.cliente.certo, null);
  assert.deepEqual(r.cliente.opcoes.map((c) => c.id).sort(), ['mo', 'ms']);
});
test('cliente novo e produto novo saem com o nome falado', () => {
  const r = ler('vendi 3 sabonetes de erva-doce para a Débora');
  assert.equal(r.cliente.certo, null);
  assert.equal(r.cliente.nome, 'Débora');
  assert.equal(r.cliente.opcoes.length, 0);
  assert.deepEqual([r.itens.length, r.itens[0].qtd, r.itens[0].produto, r.itens[0].opcoes.length], [1, 3, null, 0]);
  assert.match(r.itens[0].nome, /sabonetes/i);
});
test('sem verbo e sem cliente nao adivinha entrada ou saida', () => assert.equal(ler('2 batons').tipo, null));
test('precos', () => {
  const v = (f) => ler(f).itens.map((i) => [i.qtd, i.produto?.id, i.valor]);
  assert.deepEqual(v('vendi 2 batons por 50 reais para Joana'), [[2, 'batom', 2500]]);
  assert.deepEqual(v('vendi 2 batons a 30 reais cada para Joana'), [[2, 'batom', 3000]]);
  assert.deepEqual(v('vendi um colar por R$ 49,90 e 2 batons a R$ 20,00 cada para Joana'), [[1, 'colar', 4990], [2, 'batom', 2000]]);
  assert.deepEqual(v('vendi um colar por cinquenta reais'), [[1, 'colar', 5000]]);
});
test('apelido ensinado resolve o nome dificil', () => {
  const r = entender('vendi um riniu', [{ id: 'r', nome: 'Renew', apelidos: ['riniu'] }, ...P], C);
  assert.equal(r.itens[0].produto.id, 'r');
});
test('frase vazia ou sem sentido nao quebra', () => { for (const f of ['', ' ', 'vendi', 'para', 'e e e', '5', ', , ,']) ler(f); });

// kits entram junto com os produtos, sem marca, categoria nem codigos
const K = [{ id: 'kit', nome: 'Kit Dia das Mães', apelidos: [], itens: [{ produtoId: 'maos', qtd: 1 }], preco: 8000 }];
test('acha o kit falado', () => {
  const v = (f) => { const r = entender(f, [...P, ...K], C); return [r.motivo, itens(r), r.itens.map((i) => i.valor), r.cliente?.certo?.id ?? null]; };
  assert.deepEqual(v('vendi 1 kit dia das mães para a Joana'), ['venda', [[1, 'kit']], [null], 'j']);
  assert.deepEqual(v('vendi 2 kits dia das mães por 80 reais cada'), ['venda', [[2, 'kit']], [8000], null]);
  assert.deepEqual(v('vendi um kit dia das mães e um batom'), ['venda', [[1, 'kit'], [1, 'batom']], [null, null], null]);
});

// cores e tamanhos do mesmo modelo: nomes quase iguais
const M = [['prata', 'Brinco argola - Prata'], ['dourado', 'Brinco argola - Dourado'], ['a16', 'Aliança fina - 16'], ['a18', 'Aliança fina - 18']].map(([id, nome]) => ({ id, nome, marca: 'Bravanel', categoria: 'Semijoias' }));
const semBrinco = P.filter((p) => p.id !== 'brinco');
for (const [f, esperado] of [
  ['vendi brinco argola prata', [[1, 'prata']]], ['vendi brinco argola dourado', [[1, 'dourado']]],
  ['vendi 2 brincos argola dourados para a Joana', [[2, 'dourado']]], ['vendi uma argola dourada', [[1, 'dourado']]],
  ['vendi um brinco argola prata e um brinco argola dourado', [[1, 'prata'], [1, 'dourado']]],
  ['vendi uma aliança fina 16', [[1, 'a16']]], ['vendi 2 alianças finas 18 para a Joana', [[2, 'a18']]],
]) test('opcao do modelo: ' + f, () => assert.deepEqual(itens(entender(f, [...semBrinco, ...M], C)), esperado));
test('so o nome do modelo pergunta qual opcao', () => {
  for (const [f, qtd, ids] of [['vendi brinco argola', 1, ['dourado', 'prata']], ['vendi 2 brincos argola para a Joana', 2, ['dourado', 'prata']], ['vendi uma aliança fina', 1, ['a16', 'a18']]]) {
    const [i, ...resto] = entender(f, [...semBrinco, ...M], C).itens;
    assert.deepEqual([i.produto, i.qtd, i.opcoes.map((p) => p.id).sort(), resto.length], [null, qtd, ids, 0], f);
  }
});

test('separar, reservar e guardar nao abrem venda: vao para Guardar pedido', () => {
  for (const f of ['separa um creme para mãos para a Joana', 'Separar um creme para mãos pra Joana', 'reserva um creme para mãos para a Joana', 'guarda um creme para mãos para a Joana', 'por favor, separa um creme para mãos para a Joana']) {
    const r = ler(f);
    assert.equal(r.guardar, true, f);
    assert.deepEqual([r.motivo, r.tipo, r.cliente?.certo?.id, itens(r)], ['venda', 'saida', 'j', [[1, 'maos']]], f);
  }
  assert(!ler('vendi um creme para mãos para a Joana').guardar);
});

test('produto com nome comecado por "guarda" ou "reserva" continua sendo venda', () => {
  const lista = [{ id: 'gc', nome: 'Guarda-chuva preto', preco: 1 }, { id: 'cc', nome: 'Capa de chuva', preco: 1 }, { id: 'gj', nome: 'Guarda joias', preco: 1 }, { id: 'pj', nome: 'Porta joias', preco: 1 }, { id: 're', nome: 'Reserva Especial', preco: 1 }];
  for (const [f, id] of [['guarda-chuva para a Joana', 'gc'], ['guarda chuva para a Joana', 'gc'], ['guarda joias para a Joana', 'gj'], ['reserva especial para a Joana', 're']]) {
    const r = entender(f, lista, [{ id: 'j', nome: 'Joana' }]);
    assert.deepEqual([!!r.guardar, r.motivo, r.itens[0].produto?.id], [false, 'venda', id], f);
  }
  const g = entender('guarda um guarda-chuva para a Joana', lista, [{ id: 'j', nome: 'Joana' }]);
  assert.deepEqual([g.guardar, g.itens[0].produto?.id], [true, 'gc']);
});
