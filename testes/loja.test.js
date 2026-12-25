import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../www/js/loja.js';
import * as P from '../www/js/pedidos.js';

const HOJE = new Date(2026, 11, 25, 10);
const prod = (id, qtd, extra = {}) => ({ id, nome: 'Peça ' + id, categoria: 'Cremes', preco: 1000, custo: 400, lotes: qtd ? [{ validade: null, qtd }] : [], ...extra });
const LOJA = { url: 'https://loja.teste', slug: 'joana-abc123', chave: 'ab'.repeat(32), nome: 'Loja da Joana', vendedora: 'Joana', whatsapp: '11988887777', aberta: true, ocultos: [] };
const reservado = (produtoId, qtd) => ({ id: 'r' + produtoId, estado: 'aprovado', fechado: { itens: [{ produtoId, qtd }], kits: [] } });
const cena = (produtos, kits = [], pedidos = []) => ({ produtos, kits, pedidos });
const ids = (v) => v.itens.map((i) => i.id);

test('codigo de ligacao: so https, com loja e chave inteiras', () => {
  const chave = 'ab'.repeat(32);
  assert.deepEqual(L.lerCodigo(`  https://loja.teste/#joana-abc123.${chave} \n`), { url: 'https://loja.teste', slug: 'joana-abc123', chave });
  assert.equal(L.lerCodigo(`https://loja.teste/#joana-abc123.${chave.slice(0, 20)}\n${chave.slice(20)}`).chave, chave);
  assert.equal(L.linkDaLoja(L.lerCodigo(`https://x.dev/#abc.${chave}`)), 'https://x.dev/abc');
  for (const ruim of ['', 'oi', `http://loja.teste/#joana.${chave}`, `https://loja.teste/#joana.${chave.slice(1)}`, `https://loja.teste/joana.${chave}`,
    `https://u:s@loja.teste/#joana.${chave}`, `https://loja.teste/?a=1#joana.${chave}`, `https://loja.teste/#JO.${chave}`, null]) assert.equal(L.lerCodigo(ruim), null, String(ruim));
});

test('vitrine: so entra o que tem preco, nao esta escondido e tem peca livre e na validade', () => {
  const vencido = prod('v', 0, { lotes: [{ validade: '2026-11', qtd: 3 }, { validade: '2026-12', qtd: 0 }] });
  const d = cena([prod('a', 5), prod('semPreco', 5, { preco: null }), prod('zero', 0), prod('preso', 2), vencido, prod('escondido', 5)], [], [reservado('preso', 2), { estado: 'novo', itens: [{ produtoId: 'a', qtd: 5 }] }]);
  const v = L.montarVitrine({ ...LOJA, ocultos: ['escondido'] }, d, new Map([['a', 'f'.repeat(64)]]), HOJE);
  assert.deepEqual(ids(v), ['a']);
  assert.deepEqual(v.livre, { a: 5 });
  assert.deepEqual(v.itens[0], { t: 'p', id: 'a', nome: 'Peça a', marca: '', tipo: 'Cremes', desenho: 'creme', foto: 'f'.repeat(64), preco: 1000 });
  assert.deepEqual(Object.fromEntries(L.prateleira(d, HOJE).map((i) => [i.x.id, i.motivo])), { a: null, semPreco: 'semPreco', zero: 'acabou', preso: 'reservado', v: 'vencido', escondido: null });
  assert(!JSON.stringify(v).includes('custo'));
});

test('kit: entra se da para montar, e a peca escondida de dentro vai em "livre"', () => {
  const kit = { id: 'k', nome: 'Presente', preco: 2500, itens: [{ produtoId: 'a', qtd: 2 }, { produtoId: 'b', qtd: 1 }, { produtoId: 'apagado', qtd: 1 }] };
  const d = cena([prod('a', 5), prod('b', 1, { preco: null })], [kit]);
  const v = L.montarVitrine({ ...LOJA, ocultos: ['a'] }, d, new Map(), HOJE);
  assert.deepEqual(ids(v), ['k']);
  assert.deepEqual(v.livre, { a: 5, b: 1 });
  assert.deepEqual(v.itens[0].itens.map((i) => [i.id, i.qtd]), [['a', 2], ['b', 1]]);
  assert.equal(v.itens[0].tipo, 'Kits');
  // sem preco proprio e com peca sem preco, o kit nao tem preco
  assert.equal(L.prateleira(cena(d.produtos, [{ ...kit, preco: null }]), HOJE)[0].motivo, 'semPreco');
  assert.equal(L.prateleira(cena(d.produtos, [kit], [reservado('b', 1)]), HOJE)[0].motivo, 'reservado');
  assert.equal(L.prateleira(cena([prod('a', 1), prod('b', 1)], [kit]), HOJE)[0].motivo, 'acabou');
});

test('loja fechada nao publica nada; textos respeitam os limites do servidor', () => {
  const d = cena([prod('a', 5, { nome: 'x'.repeat(300), marca: 'm'.repeat(300), categoria: 'c'.repeat(300) }), prod('i'.repeat(61), 1)]);
  const fechada = L.montarVitrine({ ...LOJA, aberta: false }, d);
  assert.deepEqual([fechada.itens, fechada.livre, fechada.aberta], [[], {}, false]);
  const v = L.montarVitrine({ ...LOJA, nome: '', vendedora: '', pagarOnline: true, podePagar: false }, d, new Map(), HOJE);
  assert.deepEqual([v.itens.length, v.itens[0].nome.length, v.itens[0].marca.length, v.itens[0].tipo.length], [1, 120, 80, 80]);
  assert.deepEqual([v.nome, v.vendedora, v.pagarOnline], ['Minha loja', 'Vendedora', false]);
});

const REMOTO = { seq: 1, id: 'a1'.repeat(16), numero: 1047, criado: '2026-12-25T12:00:00.000Z', nome: ' Rosa ', telefone: '11988887777', entrega: 'entregar', obs: 'Embrulhar', estado: 'novo',
  itens: [{ t: 'p', id: 'a', nome: 'Creme', qtd: 2, preco: 1000 }, { t: 'k', id: 'sumiu', nome: 'Kit', qtd: 1, preco: 2500 }] };
const CTX = { clientes: [{ id: 'c1', nome: 'Rosa', telefone: '(11) 98888-7777' }], pedidos: [{ codigo: 7 }] };

test('pedido da loja vira pedido local novo, mesmo que o produto nao exista mais', () => {
  const p = L.pedidoDaLoja(REMOTO, CTX, HOJE);
  assert.deepEqual([p.estado, p.rev, p.codigo, p.nome, p.telefone, p.clienteId, p.entrega, p.loja], ['novo', 1, 8, 'Rosa', '(11) 98888-7777', 'c1', 'entregar', { id: REMOTO.id, numero: 1047, itens: 2 }]);
  assert.deepEqual(p.itens.map((i) => [i.produtoId ?? i.kitId, i.qtd, i.qtdAprovada, i.preco]), [['a', 2, null, 1000], ['sumiu', 1, null, 2500]]);
  assert(P.pedidosValidos([p]));
});

test('o que vem da rede e conferido: item ou pedido ruim fica de fora sem travar', () => {
  for (const ruim of [null, 5, {}, { ...REMOTO, id: '../x' }, { ...REMOTO, id: 7 }, { ...REMOTO, nome: '' }, { ...REMOTO, nome: { a: 1 } }, { ...REMOTO, numero: '1' }, { ...REMOTO, itens: 'x' }, { ...REMOTO, itens: [] }, { ...REMOTO, itens: Array(61).fill(REMOTO.itens[0]) }])
    assert.equal(L.pedidoDaLoja(ruim, CTX, HOJE), null, JSON.stringify(ruim)?.slice(0, 80));
  const p = L.pedidoDaLoja({ ...REMOTO, criado: 'ontem', telefone: {}, obs: 'y'.repeat(999), entrega: '<b>', nome: 'n'.repeat(999),
    itens: [null, { t: 'z', id: 'a', nome: 'x', qtd: 1 }, { t: 'p', id: 'a', nome: 'x', qtd: -1 }, { t: 'p', id: 'b', nome: 'Batom', qtd: 1, preco: 'de graça' }] }, CTX, HOJE);
  assert.deepEqual([p.criado, p.telefone, p.obs.length, p.entrega, p.nome.length, p.itens.length, p.itens[0].preco, p.itens[0].pos, p.loja.itens], [HOJE.toISOString(), '', 300, 'retirar', 60, 1, null, 3, 4]);
  // o resumo devolve uma quantidade para cada item que o servidor tem
  assert.deepEqual(L.resumo(p).aprovadas, [null, null, null, null]);
  assert.deepEqual(L.resumo({ ...p, estado: 'aprovado', itens: [{ ...p.itens[0], qtdAprovada: 1 }] }).aprovadas, [0, 0, 0, 1]);
});

test('recusado e cancelado voltam assim; reservado e entregue voltam como novo, com aviso', () => {
  assert.equal(L.pedidoDaLoja({ ...REMOTO, estado: 'cancelado' }, CTX).estado, 'cancelado');
  const p = L.pedidoDaLoja({ ...REMOTO, estado: 'entregue' }, CTX);
  assert.deepEqual([p.estado, p.loja.antes], ['novo', 'entregue']);
});

test('pagamentos: pago, devolvido, contestado, valor diferente, pago em dobro e pedido cancelado', () => {
  const pg = (x) => ({ seq: 1, pedido: 'abc', forma: 'pix', estado: 'pago', valor: 2000, devolvido: 0, quando: 'q1', ...x });
  const pedido = { estado: 'aprovado', itens: [{ preco: 1000, qtd: 2, qtdAprovada: 2 }] };
  const ver = (lista, p = pedido) => L.pagamentoDo(L.juntarPagos({}, lista).abc, p);
  assert.equal(ver([]), null);
  assert.deepEqual(ver([pg()]), { estado: 'pago', forma: 'Pix', valor: 2000, devolvidoEmParte: 0, dobro: false, diferenca: 0, aDevolver: false });
  assert.equal(ver([pg({ forma: 'cartao', valor: 1500 })]).diferenca, -500);
  assert.deepEqual([ver([pg(), pg({ quando: 'q2' })]).dobro, ver([pg(), pg({ quando: 'q2' })]).diferenca], [true, 2000]);
  // o mesmo pagamento que muda substitui o anterior
  const depois = L.juntarPagos(L.juntarPagos({}, [pg()]), [pg({ seq: 9, estado: 'devolvido', devolvido: 2000 })]);
  assert.equal(depois.abc.length, 1);
  assert.deepEqual([L.pagamentoDo(depois.abc, pedido).estado, L.pagamentoDo(depois.abc, pedido).valor], ['devolvido', 2000]);
  assert.equal(ver([pg({ estado: 'contestado' })]).estado, 'contestado');
  assert.equal(ver([pg()], { ...pedido, estado: 'cancelado' }).aDevolver, true);
  assert.deepEqual(L.juntarPagos({}, [null, { pedido: '__', estado: 'x' }, pg({ valor: -1 }), pg({ pedido: 5 })]), {});
});
