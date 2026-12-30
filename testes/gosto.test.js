import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paraVoce, comprarDeNovo, favoritas, deNovo, unir } from '../servidor/loja/a/gosto.js';

const P = (id, tipo, marca = 'Avon', extra = {}) => ({ t: 'p', id, tipo, marca, nome: id, preco: 100, desenho: '', ...extra });
const KIT = { t: 'k', id: 'k1', tipo: '', marca: '', nome: 'Kit', preco: 500 };
const M = { id: 'm', nome: 'Colar gota' };
const VITRINE = [KIT, P('brinco', 'Semijoias', 'Rommanel'), P('creme', 'Cremes', 'Natura'), P('ouro', 'Semijoias', 'Avon', { modelo: M, opcao: 'Ouro' }), P('prata', 'Semijoias', 'Avon', { modelo: M, opcao: 'Prata' }), P('batom', 'Maquiagem'), P('perfume', 'Perfumes', 'Natura')];
const pedido = (estado, ...ids) => ({ estado, itens: ids.map((id) => ({ t: 'p', id, tipo: VITRINE.find((x) => x.id === id)?.tipo || 'Cremes', qtd: 1, aprovada: null, nome: id })) });
const ids = (l) => l.map((x) => x.id);

test('para voce: sem sinal nenhum nao mostra nada', () => {
  assert.deepEqual(paraVoce(VITRINE), []);
  assert.deepEqual(paraVoce(VITRINE, { pedidos: [pedido('cancelado', 'creme')] }), []);
});

test('para voce: gosto marcado vale pelo tipo, empate na ordem da vitrine, um cartao por modelo', () => {
  assert.deepEqual(ids(paraVoce(VITRINE, { gostos: ['Semijoias'] })), ['brinco', 'ouro']);
  assert.deepEqual(ids(paraVoce(VITRINE, { gostos: ['Kits'] })), ['k1']);
});

test('para voce: pontua tipo e marca do que pediu e do que favoritou, sem repetir os favoritos', () => {
  // favoritou o creme (Natura): o perfume Natura entra pela marca
  assert.deepEqual(ids(paraVoce(VITRINE, { favoritos: ['p:creme'] })), ['perfume']);
  // tipo (2) vale mais que marca (1)
  assert.deepEqual(ids(paraVoce(VITRINE, { pedidos: [pedido('novo', 'batom')] }))[0], 'batom');
  assert.deepEqual(ids(paraVoce(VITRINE, { pedidos: [pedido('novo', 'brinco')], gostos: ['Perfumes'] })), ['brinco', 'perfume', 'ouro']);
});

test('para voce: o que esta em comprar de novo fica de fora, o modelo inteiro', () => {
  const pedidos = [pedido('entregue', 'prata')];
  assert.deepEqual(ids(comprarDeNovo(VITRINE, pedidos)), ['prata']);
  assert.deepEqual(ids(paraVoce(VITRINE, { pedidos })), ['brinco', 'batom']);
});

test('para voce: no maximo 6', () => {
  const muitos = Array.from({ length: 20 }, (_, i) => P('c' + i, 'Cremes'));
  assert.equal(paraVoce(muitos, { gostos: ['Cremes'] }).length, 6);
});

test('comprar de novo: so entregue, so o que ainda esta na vitrine, do mais recente, sem o que nao veio', () => {
  const recusado = pedido('recusado', 'brinco'), naoVeio = pedido('entregue', 'creme');
  naoVeio.itens[0].aprovada = 0;
  assert.deepEqual(ids(comprarDeNovo(VITRINE, [pedido('entregue', 'batom', 'saiu'), recusado, naoVeio, pedido('entregue', 'perfume', 'batom')])), ['batom', 'perfume']);
});

test('favoritas: do ultimo para o primeiro, sem o que saiu, um por modelo', () => {
  assert.deepEqual(ids(favoritas(VITRINE, ['p:creme', 'p:saiu', 'p:ouro', 'p:prata'])), ['prata', 'creme']);
});

test('pedir de novo: poe o que tem, diz o que falta, e tocar duas vezes nao dobra', () => {
  const p = pedido('entregue', 'creme', 'brinco', 'batom');
  p.itens[0].qtd = 3; p.itens[1].qtd = 2; p.itens[2].nome = 'Batom antigo';
  const vitrine = VITRINE.filter((x) => x.id !== 'batom'), maximo = (ref) => (ref === 'p:brinco' ? 1 : 20);
  const r = deNovo(p, [], vitrine, maximo);
  assert.deepEqual(r.sacola.map((l) => [l.id, l.qtd]), [['creme', 3], ['brinco', 1]]);
  assert.equal(r.postas, 2);
  assert.deepEqual(r.faltou, [{ nome: 'brinco', quer: 2, da: 1 }, { nome: 'Batom antigo', quer: 1, da: 0 }]);
  assert.deepEqual(deNovo(p, r.sacola, vitrine, maximo).sacola, r.sacola);
  // o que ela ja tinha a mais fica
  assert.equal(deNovo(p, [{ t: 'p', id: 'creme', qtd: 5 }], vitrine, maximo).sacola[0].qtd, 5);
});

test('pedir de novo: sacola cheia nao passa do limite', () => {
  const cheia = Array.from({ length: 40 }, (_, i) => ({ t: 'p', id: 'x' + i, qtd: 1 }));
  assert.equal(deNovo(pedido('entregue', 'creme'), cheia, VITRINE, () => 9).sacola.length, 40);
});

test('unir favoritos: sem repetir, ficando com os ultimos', () => {
  assert.deepEqual(unir(['a', 'b'], ['b', 'c'], 10), ['a', 'b', 'c']);
  assert.deepEqual(unir(['a', 'b'], ['c'], 2), ['b', 'c']);
});
