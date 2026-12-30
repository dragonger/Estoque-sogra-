import test from 'node:test';
import assert from 'node:assert/strict';
import { achaTelefone, haMaisTempo, linkZap, numeroZap, primeiroNome, quemRepor, textoOi, textoRepor } from '../www/js/clientes.js';

const HOJE = new Date(2026, 5, 30, 12);
const ha = (n) => new Date(2026, 5, 30 - n, 12).toISOString();
const cli = (id, extra = {}) => ({ id, nome: id, telefone: '', ...extra });
const PRODUTOS = [{ id: 'c', nome: 'Creme de mãos', categoria: 'creme' }, { id: 'p', nome: 'Floral', categoria: 'Perfumes' },
  { id: 'k', nome: 'Perfume floral', categoria: 'Kits' }, { id: 's', nome: 'Hidratante', categoria: '' }, { id: 'b', nome: 'Batom', categoria: 'Maquiagem' }];
const venda = (clienteId, dias, produtoId, extra = {}) => ({ motivo: 'venda', tipo: 'saida', data: ha(dias), clienteId, itens: [{ produtoId, nome: produtoId, qtd: 1 }], ...extra });
const volta = (clienteId, dias, produtoId, qtd = 1) => ({ motivo: 'devolucao_cliente', tipo: 'entrada', data: ha(dias), clienteId, itens: [{ produtoId, qtd }] });
const quem = (clientes, operacoes) => quemRepor({ clientes, operacoes, produtos: PRODUTOS }, HOJE);
const ids = (l) => l.map((x) => x.cliente.id);

test('so entre 30 e 180 dias, a ultima compra, mais antigas primeiro', () => {
  const cs = ['a', 'b', 'c', 'd', 'e', 'f'].map((i) => cli(i));
  const ops = [venda('a', 30, 'c'), venda('b', 180, 'p'), venda('c', 181, 'c'), venda('d', 29, 'c'), venda('e', 90, 'c'), venda('e', 10, 'p'), venda('f', 90, 'c'), venda('f', 3, 'b'), venda(null, 60, 'c')];
  assert.deepEqual(ids(quem(cs, ops)), ['b', 'f', 'a']);
  assert.deepEqual(quem([], ops), []);
});

test('tipo do produto, desenho quando sem tipo, nome da venda quando apagado', () => {
  const cs = [cli('a'), cli('b'), cli('c'), cli('d')];
  const apagado = venda('c', 50, 'x', { itens: [{ produtoId: 'x', nome: 'Colônia antiga', qtd: 1 }] });
  const l = quem(cs, [venda('a', 40, 's'), venda('b', 40, 'k'), apagado, venda('d', 40, 'b')]);
  assert.deepEqual(l.map((x) => [x.cliente.id, x.produto]), [['c', 'Colônia antiga'], ['a', 'Hidratante']]);
});

test('venda desfeita e devolvida nao contam', () => {
  const cs = [cli('a'), cli('b'), cli('c')];
  const ops = [venda('a', 60, 'c', { desfeita: ha(59) }), venda('b', 60, 'c'), volta('b', 58, 'c'),
    venda('c', 90, 'c'), venda('c', 10, 'c'), volta('c', 9, 'c')];
  const l = quem(cs, ops);
  assert.deepEqual(ids(l), ['c']); // a compra de 10 dias foi devolvida: vale a de 90
  assert.equal(l[0].data, ha(90));
});

test('conversa aberta vai para o fim e zera com compra nova', () => {
  const ops = [venda('a', 100, 'c'), venda('b', 50, 'c')];
  const l = quem([cli('a', { abriuConversa: ha(2) }), cli('b')], ops);
  assert.deepEqual(l.map((x) => [x.cliente.id, x.abriu]), [['b', null], ['a', ha(2)]]);
  assert.equal(quem([cli('b', { abriuConversa: ha(60) })], ops)[0].abriu, null);
  assert.equal(quem([cli('b', { abriuConversa: 'x' })], ops)[0].abriu, null);
});

test('ha mais tempo sem comprar: nunca comprou no fim', () => {
  const compras = new Map([['a', { ultima: ha(5) }], ['b', { ultima: ha(50) }], ['d', { ultima: null }]]);
  assert.deepEqual(haMaisTempo([cli('d'), cli('a'), cli('c'), cli('b')], compras).map((c) => c.id), ['b', 'a', 'c', 'd']);
});

test('mensagens e link', () => {
  assert.equal(primeiroNome(' Rosa  Dias'), 'Rosa');
  assert.equal(primeiroNome('Dona Joana Silva'), 'Dona Joana');
  assert.equal(textoOi('Rosa Dias', ''), 'Oi, Rosa! Tudo bem?');
  assert.equal(textoOi('Rosa', 'https://x.example/r'), 'Oi, Rosa! Tudo bem? Esta é a minha loja: https://x.example/r');
  assert.equal(textoRepor('Rosa', 'Floral'), 'Oi, Rosa! Ainda tem Floral ou já está acabando? Se quiser, separo mais para você.');
  assert.equal(linkZap('(11) 98888-7777', 'a b'), 'https://wa.me/5511988887777?text=a%20b');
  assert.equal(linkZap('8888-7777', 'a'), 'https://wa.me/?text=a');
});

test('tipo que ela inventou: olha tambem o nome', () => {
  const produtos = [['h', 'Creme para mãos', 'Corpo e banho'], ['p', 'Floral', 'Perfumaria'], ['b', 'Batom', 'Beleza'], ['k', 'Perfume e batom', 'Kits']].map(([id, nome, categoria]) => ({ id, nome, categoria }));
  const cs = produtos.map((p) => cli(p.id));
  assert.deepEqual(ids(quemRepor({ clientes: cs, operacoes: cs.map((c) => venda(c.id, 40, c.id)), produtos }, HOJE)).sort(), ['h', 'p']);
});

test('busca por numero acha o telefone com ou sem formatacao', () => {
  for (const q of ['11987654321', '98765', '(11) 9876', '8765-4321', '+55 11 98765-4321', '5511987654321']) {
    for (const t of ['(11) 98765-4321', '11987654321', '+55 11 98765-4321']) assert(achaTelefone(q, t), q + ' em ' + t);
  }
  assert(!achaTelefone('98', '(11) 98765-4321'));
  assert(!achaTelefone('Rosa 987', '(11) 98765-4321'));
  assert(!achaTelefone('1234', 'falar com a filha'));
});

test('WhatsApp de numero de fora usa os digitos como estao', () => {
  assert.equal(numeroZap('+1 212 555 0100'), '12125550100');
  assert.equal(numeroZap('00 351 912 345 678'), '351912345678');
  assert.equal(linkZap('+351 912 345 678', 'oi'), 'https://wa.me/351912345678?text=oi');
  assert.equal(numeroZap('+55 11 98765-4321'), '5511987654321');
  for (const t of ['+55 98765-4321', '+1 212 ramal', '+12', 'falar com a filha']) assert.equal(numeroZap(t), '', t);
});
