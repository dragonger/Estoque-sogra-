import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ligarServidor, SLUG, CHAVE } from './servidor-local.mjs';
import { limpar, faixaDe } from '../servidor/src/index.js';

const L = `/v1/lojas/${SLUG}`;
const p = (id, preco, extra = {}) => ({ t: 'p', id, nome: id.toUpperCase(), marca: 'Avon', tipo: 'Cremes', desenho: 'creme', preco, ...extra });
const KIT = { t: 'k', id: 'k', nome: 'Kit', preco: 2500, itens: [{ id: 'a', nome: 'A', qtd: 2 }, { id: 'b', nome: 'B', qtd: 1 }] };
const VITRINE = { nome: 'Loja da Joana', vendedora: 'Joana', whatsapp: '11900001234', aberta: true, itens: [p('a', 1000), p('b', 500), KIT], livre: { a: 5, b: 1 } };
const PED = (itens, extra = {}) => ({ chave: 'c'.repeat(32), nome: 'Ana <b>', telefone: '(11) 90000-1111', entrega: 'retirar', obs: '', itens, ...extra });
async function cena(v = {}) {
  const s = ligarServidor();
  assert.equal((await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, ...v } })).status, 200);
  s.criar = async (itens, extra, ip) => { const r = await s.pedir(L + '/pedidos', { metodo: 'POST', corpo: PED(itens, extra), ip }); return { status: r.status, ...await r.json() }; };
  s.ler = async (c, o) => (await s.pedir(c, o)).json();
  return s;
}
const A = (qtd, preco = 1000) => ({ t: 'p', id: 'a', qtd, preco });

test('a cliente ve o que tem, sem a quantidade exata', async () => {
  const s = await cena(), v = await s.ler(L);
  assert.deepEqual(v.itens.map((i) => [i.id, i.resta]), [['a', null], ['b', 1], ['k', 1]]);
  assert.ok(!JSON.stringify(v).includes('livre') && !JSON.stringify(v).includes('hash'));
});
test('loja fechada nao mostra pecas nem recebe pedido', async () => {
  const s = await cena({ aberta: false });
  assert.deepEqual((await s.ler(L)).itens, []);
  assert.equal((await s.criar([A(1)])).erro, 'fechada');
});
test('pedido chega no app uma vez so, mesmo reenviado', async () => {
  const s = await cena(), um = await s.criar([A(2)]), dois = await s.criar([A(2)]);
  assert.deepEqual([um.status, dois.status, um.id === dois.id, um.numero], [201, 200, true, 1001]);
  const { pedidos } = await s.ler('/v1/minha/pedidos?depois=0', { chave: true });
  assert.deepEqual([pedidos.length, pedidos[0].nome, pedidos[0].telefone, pedidos[0].itens[0].preco], [1, 'Ana <b>', '11900001111', 1000]);
  assert.equal((await s.ler(`/v1/minha/pedidos?depois=${pedidos[0].seq}`, { chave: true })).pedidos.length, 0);
});
test('kit e peca avulsa disputam o mesmo estoque', async () => {
  const s = await cena(), r = await s.criar([{ t: 'k', id: 'k', qtd: 1, preco: 2500 }, A(4)]);
  assert.deepEqual([r.status, r.erro, r.da], [409, 'falta', { 'k:k': 1, 'p:a': 3 }]);
});
test('preco vem do servidor: pedido com preco diferente e recusado', async () => {
  const s = await cena();
  assert.equal((await s.criar([A(1, 1)])).erro, 'preco');
  assert.equal((await s.criar([{ t: 'p', id: 'z', qtd: 1, preco: 1 }])).erro, 'falta');
});
test('pedido malformado e recusado', async () => {
  const s = await cena();
  for (const [itens, extra] of [[[]], [[A(0)]], [[A(-1)]], [[A(1.5)]], [[A(21)]], [[A(1), A(1)]], [[null]], ['x'], [[A(1)], { nome: ' ' }], [[A(1)], { nome: 'x'.repeat(61) }], [[A(1)], { telefone: '123' }], [[A(1)], { entrega: 'x' }], [[A(1)], { chave: 'x' }], [[A(1)], { obs: 5 }]])
    assert.equal((await s.criar(itens, extra)).status, 400, JSON.stringify([itens, extra]));
  assert.equal((await s.pedir(L + '/pedidos', { metodo: 'POST', corpo: new Uint8Array(30000) })).status, 413);
});
test('limite de pedidos por endereco de internet', async () => {
  const s = await cena();
  for (let i = 0; i < 10; i++) assert.equal((await s.criar([A(1)], { chave: String(i).padStart(32, '0') })).status, 201);
  assert.equal((await s.criar([A(1)], { chave: 'd'.repeat(32) })).status, 429);
  assert.equal((await s.criar([A(1)], { chave: 'd'.repeat(32) }, '2.2.2.2')).status, 201);
});
test('acompanhar mostra a resposta e nao mostra dados pessoais', async () => {
  const s = await cena(), { id } = await s.criar([A(2)]);
  const r = await s.pedir(`/v1/minha/pedidos/${id}`, { metodo: 'PUT', chave: true, corpo: { estado: 'aprovado', aprovadas: [1], reservaAte: '2027-01-01T10:00:00.000Z' } });
  assert.equal(r.status, 200);
  const v = await s.ler('/v1/acompanhar/' + id);
  assert.deepEqual([v.estado, v.itens[0].aprovada, v.reservaAte, v.nome, v.telefone], ['aprovado', 1, '2027-01-01T10:00:00.000Z', undefined, undefined]);
  assert.equal((await s.pedir('/v1/acompanhar/' + 'e'.repeat(32))).status, 404);
  assert.equal((await s.pedir(`/v1/minha/pedidos/${id}`, { metodo: 'PUT', chave: true, corpo: { estado: 'aprovado', aprovadas: [3] } })).status, 400);
});
test('sem a chave certa nada da vendedora abre', async () => {
  const s = await cena(), { id } = await s.criar([A(1)]);
  s.sql.prepare('INSERT INTO lojas (slug, chave_hash, nome, vendedora) VALUES (?, ?, ?, ?)').run('outra-1', createHash('sha256').update('cd'.repeat(32)).digest('hex'), 'Outra', 'Outra');
  for (const chave of [undefined, `${SLUG}.${'00'.repeat(32)}`, `outra-1.${CHAVE}`, 'x'])
    for (const [c, metodo] of [['', 'GET'], ['/pedidos', 'GET'], ['/vitrine', 'PUT'], [`/pedidos/${id}`, 'PUT']])
      assert.equal((await s.pedir('/v1/minha' + c, { metodo, chave, corpo: metodo === 'PUT' ? {} : undefined })).status, 401);
  // outra loja, com a chave dela, nao alcanca este pedido
  const chave = 'outra-1.' + 'cd'.repeat(32);
  assert.equal((await s.ler('/v1/minha/pedidos', { chave })).pedidos.length, 0);
  assert.equal((await s.pedir(`/v1/minha/pedidos/${id}`, { metodo: 'PUT', chave, corpo: { estado: 'recusado', aprovadas: [null] } })).status, 404);
});
test('foto: confere o conteudo, serve e some quando ninguem usa', async () => {
  const b = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]), h = createHash('sha256').update(b).digest('hex');
  const s = await cena(), com = { ...VITRINE, itens: [p('a', 1000, { foto: h })] };
  const por = (corpo) => s.ler('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo });
  assert.deepEqual((await por(com)).faltam, [h]);
  assert.equal((await s.pedir(`/v1/minha/fotos/${h}`, { metodo: 'PUT', chave: true, corpo: new Uint8Array([0xff, 0xd8, 0xff, 9]) })).status, 400);
  assert.equal((await s.pedir(`/v1/minha/fotos/${h}`, { metodo: 'PUT', chave: true, corpo: b })).status, 200);
  assert.deepEqual((await por(com)).faltam, []);
  const f = await s.pedir(`${L}/fotos/${h}`);
  assert.deepEqual([f.headers.get('content-type'), [...new Uint8Array(await f.arrayBuffer())]], ['image/jpeg', [...b]]);
  await por({ ...VITRINE, aberta: false, itens: [] });
  assert.equal((await s.pedir(`${L}/fotos/${h}`)).status, 200);
  await por(VITRINE);
  assert.equal((await s.pedir(`${L}/fotos/${h}`)).status, 404);
});
test('limpeza apaga pedido fechado ha 30 dias e qualquer um parado ha 90', async () => {
  const s = await cena(), a = await s.criar([A(1)]), b = await s.criar([A(1)], { chave: 'd'.repeat(32) });
  await s.pedir(`/v1/minha/pedidos/${a.id}`, { metodo: 'PUT', chave: true, corpo: { estado: 'recusado', motivo: 'x', aprovadas: [null] } });
  const em = (d) => limpar(s.env.BD, new Date(Date.now() + d * 864e5)), st = async (x) => (await s.pedir('/v1/acompanhar/' + x.id)).status;
  await em(29); assert.deepEqual([await st(a), await st(b)], [200, 200]);
  await em(31); assert.deepEqual([await st(a), await st(b)], [404, 200]);
  await em(91); assert.equal(await st(b), 404);
});
test('pagina sai com o nome da loja escapado', async () => {
  const s = await cena({ nome: 'Loja <script>' }), r = await s.pedir('/' + SLUG), t = await r.text();
  assert.equal(r.status, 200);
  assert.ok(t.includes('Loja &#60;script&#62;') && !t.includes('Loja <script>') && r.headers.get('content-security-policy'));
  assert.equal((await s.pedir('/nao-existe')).status, 404);
});
test('desenhos da loja sao os mesmos do app', () => {
  assert.equal(readFileSync(new URL('../servidor/loja/a/desenhos.js', import.meta.url), 'utf8'), readFileSync(new URL('../www/js/desenhos.js', import.meta.url), 'utf8'));
});
test('em IPv6 o limite vale para a casa inteira, e tentativa sem estoque tambem conta', async () => {
  for (const [ip, f] of [['1.2.3.4', '1.2.3.4'], ['2001:db8:1:2:a:b:c:d', '2001:db8:1:2'], ['2001:0DB8:1::5', '2001:db8:1:0'], ['::1', '0:0:0:0'], ['2001:db8::', '2001:db8:0:0']]) assert.equal(faixaDe(ip), f, ip);
  const s = await cena(), criar = (i, q, ip) => s.criar([A(q)], { chave: String(i).padStart(32, '0') }, ip);
  for (let i = 0; i < 10; i++) assert.equal((await criar(i, 20, '2001:db8:1:2::' + i)).status, 409);
  assert.equal((await criar(10, 1, '2001:db8:1:2:ffff::1')).status, 429);
  assert.equal((await criar(11, 1, '2001:db8:1:3::1')).status, 201);
});
test('reenviar o mesmo estado nao renova o prazo dos dados da cliente', async () => {
  const s = await cena(), { id } = await s.criar([A(1)]), mudar = (estado) => s.pedir(`/v1/minha/pedidos/${id}`, { metodo: 'PUT', chave: true, corpo: { estado, aprovadas: [1], reservaAte: null } });
  await mudar('entregue');
  s.sql.prepare("UPDATE pedidos SET mudou = '2020-01-01'").run();
  await mudar('entregue'); assert.equal(s.sql.prepare('SELECT mudou FROM pedidos').get().mudou, '2020-01-01');
  await mudar('cancelado'); assert.notEqual(s.sql.prepare('SELECT mudou FROM pedidos').get().mudou, '2020-01-01');
});

test('textos de retirada e entrega, detalhes e modelo: opcionais, com limite e so no pedido aberto', async () => {
  const s = ligarServidor(), pub = (m) => s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, ...m } });
  const loja = async () => (await s.pedir('/v1/lojas/' + SLUG)).json();
  assert.equal((await pub({})).status, 200);
  let l = await loja();
  assert.deepEqual([l.sobreRetirada, l.sobreEntrega, 'detalhes' in l.itens[0], 'modelo' in l.itens[0]], ['', '', false, false]);

  const a = { ...VITRINE.itens[0], detalhes: 'aro 16\nprata', modelo: { id: 'm', nome: 'Argola' }, opcao: 'Prata' };
  assert.equal((await pub({ sobreRetirada: 'No Centro', sobreEntrega: 'Com taxa', itens: [a] })).status, 200);
  l = await loja();
  assert.deepEqual([l.sobreRetirada, l.sobreEntrega, l.itens[0].detalhes, l.itens[0].modelo, l.itens[0].opcao], ['No Centro', 'Com taxa', 'aro 16\nprata', { id: 'm', nome: 'Argola' }, 'Prata']);
  const minha = await (await s.pedir('/v1/minha', { chave: true })).json();
  assert.deepEqual([minha.sobreRetirada, minha.sobreEntrega], ['No Centro', 'Com taxa']);
  for (const ruim of [{ sobreRetirada: 'x'.repeat(81) }, { sobreEntrega: 5 }, { itens: [{ ...a, detalhes: 'x'.repeat(201) }] }, { itens: [{ ...a, opcao: '' }] }, { itens: [{ ...a, modelo: 'm' }] }, { itens: [{ ...a, modelo: { id: 'm' } }] }])
    assert.equal((await pub(ruim)).status, 400, JSON.stringify(ruim).slice(0, 60));

  const pedir = async (chave, entrega) => (await (await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: chave.repeat(32), nome: 'Rosa', telefone: '11900001111', entrega, obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } })).json()).id;
  const combinado = async (id) => (await (await s.pedir('/v1/acompanhar/' + id)).json()).combinado;
  const r = await pedir('1', 'retirar'), e = await pedir('2', 'entregar');
  assert.deepEqual([await combinado(r), await combinado(e)], ['No Centro', 'Com taxa']);
  await s.pedir('/v1/minha/pedidos/' + r, { metodo: 'PUT', chave: true, corpo: { estado: 'recusado', motivo: '', aprovadas: [0] } });
  assert.equal(await combinado(r), '');
});

test('telefone com 55, 0055 ou zero do DDD chega como DDD e numero; DDD 55 continua', async () => {
  const s = await cena({ livre: { a: 20, b: 1 } });
  const casos = [['+55 (11) 98888-7766', '11988887766'], ['0055 11 98888-7766', '11988887766'], ['055 11 98888-7766', '11988887766'], ['011 98888-7766', '11988887766'], ['+55 11 3456-7890', '1134567890'], ['55 98765-4321', '55987654321'], ['+55 55 98765-4321', '55987654321']];
  for (const [i, [telefone]] of casos.entries()) assert.equal((await s.criar([A(1)], { telefone, chave: String(i).padStart(32, '0') }, `9.9.9.${i}`)).status, 201, telefone);
  assert.deepEqual((await s.ler('/v1/minha/pedidos?depois=0', { chave: true })).pedidos.map((p) => p.telefone), casos.map((c) => c[1]));
  assert.equal((await s.criar([A(1)], { telefone: '55119888877665', chave: 'f'.repeat(32) })).erro, 'telefone');
  assert.equal((await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, whatsapp: '+55 11 90000-1234' } })).status, 200);
  assert.equal((await s.ler(L)).whatsapp, '11900001234');
  assert.equal((await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, whatsapp: '0' } })).status, 400);
});
test('telefone com +55 e o zero do DDD entre parenteses vale', async () => {
  const s = await cena();
  assert.equal((await s.criar([A(1)], { telefone: '+55 (011) 98888-7766' })).status, 201);
  assert.equal((await s.ler('/v1/minha/pedidos?depois=0', { chave: true })).pedidos[0].telefone, '11988887766');
});
