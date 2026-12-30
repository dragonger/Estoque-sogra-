import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ligarServidor, SLUG } from './servidor-local.mjs';
import { limpar } from '../servidor/src/index.js';

const ORIGEM = 'https://loja.teste', OUTRA = 'outra-1', CHAVE_OUTRA = `${OUTRA}.${'cd'.repeat(32)}`;
const ROSA = '11900000001', LIA = '11900000002';
const p = (id, preco) => ({ t: 'p', id, nome: id.toUpperCase(), marca: 'Avon', tipo: 'Cremes', desenho: 'creme', preco });
const VITRINE = { nome: 'Loja da Joana', vendedora: 'Joana', whatsapp: '11900001234', aberta: true, itens: [p('a', 1000)], livre: { a: 500 } };
const sha = (t) => createHash('sha256').update(t).digest('hex');
let seq = 0;

/** Um aparelho: guarda os cookies como o navegador. */
function aparelho(s, ip = '1.1.1.1') {
  const cookies = {};
  const ap = async (caminho, { metodo = 'GET', corpo, chave, origem, cabecalhos = {} } = {}) => {
    const cookie = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
    const r = await s.pedir(caminho, { metodo, corpo, chave, ip, cabecalhos: { ...(cookie ? { cookie } : {}), ...(origem ? { origin: origem } : {}), ...cabecalhos } });
    for (const c of r.headers.getSetCookie()) {
      const [nv] = c.split(';'), [k, v] = nv.split('=');
      if (v) cookies[k] = v; else delete cookies[k];
    }
    const texto = await r.text();
    return { status: r.status, corpo: texto ? JSON.parse(texto) : null, texto, cabecalhos: r.headers };
  };
  ap.cookies = cookies;
  ap.pedir = async (telefone = ROSA, slug = SLUG) => {
    const r = await ap(`/v1/lojas/${slug}/pedidos`, { metodo: 'POST', corpo: { chave: String(++seq).padStart(32, '0'), nome: 'Cliente', telefone, entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } });
    assert.equal(r.status, 201, r.texto);
    return r.corpo.id;
  };
  ap.criar = (pedidos = [], telefone = ROSA, nome = 'Rosa', slug = SLUG) => ap(`/v1/lojas/${slug}/conta`, { metodo: 'POST', corpo: { nome, telefone, pedidos } });
  ap.conta = (o, slug = SLUG) => ap(`/v1/lojas/${slug}/conta`, o);
  ap.ids = async () => (await ap.conta()).corpo.pedidos.map((x) => x.id);
  return ap;
}
async function cena(o) {
  const s = ligarServidor(o);
  s.sql.prepare('INSERT INTO lojas (slug, chave_hash, nome, vendedora) VALUES (?, ?, ?, ?)').run(OUTRA, sha('cd'.repeat(32)), 'Outra', 'Lia');
  for (const chave of [true, CHAVE_OUTRA]) assert.equal((await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave, corpo: VITRINE })).status, 200);
  /** A vendedora gera o link; devolve so o codigo. */
  s.acesso = async (telefone = ROSA, nome = 'Rosa', chave = true) => {
    const r = await s.pedir('/v1/minha/acessos', { metodo: 'POST', chave, corpo: { telefone, nome } });
    assert.equal(r.status, 201);
    const { url } = await r.json(), m = /^https:\/\/loja\.teste\/([a-z0-9-]+)#entrar\/([0-9a-f]{64})$/.exec(url);
    assert.ok(m && m[1] === (chave === true ? SLUG : OUTRA), url);
    return m[2];
  };
  s.ver = (ap, codigo, slug = SLUG) => ap(`/v1/lojas/${slug}/entrar/ver`, { metodo: 'POST', corpo: { codigo } });
  s.entrar = (ap, codigo, slug = SLUG) => ap(`/v1/lojas/${slug}/entrar`, { metodo: 'POST', corpo: { codigo } });
  s.um = (q, ...v) => s.sql.prepare(q).get(...v);
  s.n = (tabela) => s.um(`SELECT COUNT(*) AS n FROM ${tabela}`).n;
  return s;
}

test('criar conta: leva so os pedidos deste aparelho, desta loja, sem conta e do mesmo numero', async () => {
  const s = await cena(), rosa = aparelho(s), outro = aparelho(s);
  const meu = await rosa.pedir(), daLia = await rosa.pedir(LIA), naOutra = await rosa.pedir(ROSA, OUTRA), alheio = await outro.pedir();
  await outro.criar([alheio]);
  const r = await rosa.criar([meu, daLia, naOutra, alheio, 'x', 5, 'e'.repeat(32)], '(11) 90000-0001');
  assert.equal(r.status, 201);
  assert.deepEqual([r.corpo.nome, r.corpo.telefone, r.corpo.confirmada, r.corpo.entrega, r.corpo.gostos, r.corpo.favoritos], ['Rosa', ROSA, false, '', [], []]);
  assert.deepEqual(r.corpo.pedidos, [{ id: meu, numero: 1001, criado: r.corpo.pedidos[0].criado, estado: 'novo', total: 1000, pago: false, itens: [{ t: 'p', id: 'a', nome: 'A', tipo: 'Cremes', desenho: 'creme', qtd: 1, aprovada: null, preco: 1000 }] }]);

  const cookie = r.cabecalhos.getSetCookie()[0], segredo = rosa.cookies[`conta_${SLUG}`];
  assert.match(cookie, new RegExp(`^conta_${SLUG}=[0-9a-f]{64}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=34560000$`));
  assert.ok(!r.texto.includes(segredo));
  assert.equal(r.cabecalhos.get('cache-control'), 'no-store');
  assert.equal(s.um('SELECT COUNT(*) AS n FROM sessoes WHERE hash = ?', sha(segredo)).n, 1);
  assert.equal(s.um('SELECT COUNT(*) AS n FROM sessoes WHERE hash = ?', segredo).n, 0);
  const g = await rosa.conta();
  assert.deepEqual([g.status, g.cabecalhos.get('cache-control'), g.texto.includes(segredo)], [200, 'no-store', false]);
  assert.deepEqual([(await rosa.criar()).status, (await rosa.criar()).corpo.erro], [409, 'ligada']);
});

test('conta nao confirmada nunca ve pedido alheio por digitar o mesmo numero', async () => {
  const s = await cena(), rosa = aparelho(s), curiosa = aparelho(s, '2.2.2.2');
  const semConta = await rosa.pedir(), comConta = await rosa.pedir();
  await rosa.criar([comConta]);
  assert.deepEqual((await curiosa.criar([], ROSA, 'Lia')).corpo.pedidos, []);
  await rosa.pedir(); // novo, na conta da Rosa
  assert.deepEqual(await curiosa.ids(), []);
  assert.equal((await rosa.ids()).length, 2);
  assert.ok(!(await rosa.ids()).includes(semConta));
});

test('pedido com cookie nasce na conta; cookie que nao vale nao impede pedir', async () => {
  const s = await cena(), rosa = aparelho(s);
  await rosa.criar();
  const id = await rosa.pedir(LIA); // mesmo com outro numero, foi esta conta que fez
  assert.deepEqual(await rosa.ids(), [id]);
  for (const v of ['f'.repeat(64), 'lixo', '']) {
    const r = await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', cabecalhos: { cookie: `conta_${SLUG}=${v}` }, corpo: { chave: String(++seq).padStart(32, '0'), nome: 'Rosa', telefone: ROSA, entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } });
    assert.equal(r.status, 201, v);
    assert.equal(s.um('SELECT conta FROM pedidos WHERE id = ?', (await r.json()).id).conta, null);
  }
});

test('cookie de uma loja nao vale na outra', async () => {
  const s = await cena(), rosa = aparelho(s);
  await rosa.criar([await rosa.pedir()]);
  const segredo = rosa.cookies[`conta_${SLUG}`], falso = { cabecalhos: { cookie: `conta_${OUTRA}=${segredo}` } };
  for (const [metodo, corpo] of [['GET'], ['PUT', { nome: 'X' }], ['DELETE']]) {
    const r = await aparelho(s)(`/v1/lojas/${OUTRA}/conta`, { metodo, corpo, ...falso });
    assert.deepEqual([r.status, r.corpo.erro], [401, 'conta'], metodo);
  }
  await aparelho(s)(`/v1/lojas/${OUTRA}/conta/sair`, { metodo: 'POST', corpo: {}, ...falso });
  const r = await s.pedir(`/v1/lojas/${OUTRA}/pedidos`, { metodo: 'POST', ...falso, corpo: { chave: 'a'.repeat(32), nome: 'Rosa', telefone: ROSA, entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } });
  assert.equal(s.um('SELECT conta FROM pedidos WHERE id = ?', (await r.json()).id).conta, null);
  assert.equal((await rosa.conta()).corpo.pedidos.length, 1);
});

test('Origin de fora nao escreve nada', async () => {
  const s = await cena(), rosa = aparelho(s);
  await rosa.criar();
  const codigo = await s.acesso(), antes = () => [s.n('pedidos'), s.n('contas'), s.n('sessoes'), s.n('acessos'), s.um('SELECT nome FROM contas').nome];
  const igual = antes();
  for (const origem of ['https://mau.teste', 'null', 'http://loja.teste']) {
    for (const [caminho, metodo, corpo] of [['/conta', 'POST', { nome: 'X', telefone: ROSA }], ['/conta', 'PUT', { nome: 'X' }], ['/conta', 'DELETE'], ['/conta/sair', 'POST', {}], ['/entrar/ver', 'POST', { codigo }], ['/entrar', 'POST', { codigo }],
    ]) {
      const r = await rosa(`/v1/lojas/${SLUG}${caminho}`, { metodo, corpo, origem });
      assert.deepEqual([r.status, r.corpo.erro], [403, 'origem'], `${origem} ${metodo} ${caminho}`);
    }
  }
  assert.deepEqual(antes(), igual);
  assert.equal((await rosa.conta({ metodo: 'PUT', corpo: { nome: 'Rosa M' }, origem: ORIGEM })).status, 200);
  // a compra nunca e barrada: com ou sem cookie ela entra, mas sem conta
  let n = 0;
  for (const ap of [rosa, aparelho(s)]) for (const origem of ['https://mau.teste', 'null']) {
    const r = await ap(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', origem, corpo: { chave: String(++n).padStart(32, 'b'), nome: 'X', telefone: ROSA, entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } });
    assert.equal(r.status, 201, origem);
    assert.equal(s.um('SELECT conta FROM pedidos WHERE id = ?', r.corpo.id).conta, null);
  }
  const r = await rosa(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', origem: ORIGEM, corpo: { chave: 'e'.repeat(32), nome: 'X', telefone: ROSA, entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } });
  assert.ok(s.um('SELECT conta FROM pedidos WHERE id = ?', r.corpo.id).conta);
});

test('401 so apaga o cookie que veio; o GET renova uma vez por dia', async () => {
  const s = await cena(), rosa = aparelho(s);
  const nada = await rosa.conta();
  assert.deepEqual([nada.status, nada.corpo.erro], [401, 'conta']);
  assert.deepEqual(nada.cabecalhos.getSetCookie(), []);
  for (const [metodo, corpo] of [['PUT', {}], ['DELETE']]) assert.deepEqual((await rosa.conta({ metodo, corpo })).cabecalhos.getSetCookie(), []);
  const velho = await rosa.conta({ cabecalhos: { cookie: `conta_${SLUG}=${'f'.repeat(64)}` } });
  assert.match(velho.cabecalhos.getSetCookie()[0], /Max-Age=0$/);
  await rosa.criar();
  assert.equal((await rosa.conta()).cabecalhos.getSetCookie().length, 0);
  s.sql.exec("UPDATE sessoes SET usada = '2000-01-01'; UPDATE contas SET usada = '2000-01-01'");
  assert.match((await rosa.conta()).cabecalhos.getSetCookie()[0], /Max-Age=34560000$/);
  assert.ok(s.um('SELECT usada FROM contas').usada > '2001' && s.um('SELECT usada FROM sessoes').usada > '2001');
  s.sql.exec("UPDATE contas SET usada = '2000-01-01'");
  await rosa.pedir();
  assert.ok(s.um('SELECT usada FROM contas').usada > '2001', 'pedir tambem e usar');
});

test('mudar a conta: limites, sem repetir, e o telefone nao muda', async () => {
  const s = await cena(), rosa = aparelho(s);
  await rosa.criar();
  const r = await rosa.conta({ metodo: 'PUT', corpo: { nome: 'Rosa M', entrega: 'entregar', gostos: ['Cremes', 'Cremes', 'Perfumes'], favoritos: ['p:a', 'k:k', 'p:a'], telefone: LIA, confirmada: true } });
  assert.deepEqual([r.status, r.corpo.nome, r.corpo.telefone, r.corpo.confirmada, r.corpo.entrega, r.corpo.gostos, r.corpo.favoritos], [200, 'Rosa M', ROSA, false, 'entregar', ['Cremes', 'Perfumes'], ['p:a', 'k:k']]);
  assert.deepEqual((await rosa.conta({ metodo: 'PUT', corpo: { entrega: '' } })).corpo.gostos, ['Cremes', 'Perfumes']);
  for (const corpo of [{ nome: '' }, { nome: 'x'.repeat(61) }, { entrega: 'x' }, { gostos: 'x' }, { gostos: Array(13).fill('a') }, { gostos: ['x'.repeat(81)] }, { favoritar: ['z:a'] }, { desfavoritar: 'p:a' }, { favoritar: Array(101).fill('p:a') }, { favoritos: Array(101).fill('p:a') }, { favoritos: ['z:a'] }, { favoritos: ['p:'] }, { favoritos: ['p:' + 'x'.repeat(61)] }, { favoritos: [5] }])
    assert.equal((await rosa.conta({ metodo: 'PUT', corpo })).status, 400, JSON.stringify(corpo).slice(0, 50));
  assert.equal((await rosa.conta({ metodo: 'PUT', corpo: { favoritos: Array.from({ length: 100 }, (_, i) => 'p:' + String(i).padStart(60, 'x')) } })).status, 200);
  for (const [nome, telefone, erro] of [['Lia', '123', 'telefone'], [' ', ROSA, 'dados']])
    assert.equal((await aparelho(s).criar([], telefone, nome)).corpo.erro, erro);
});

test('o link: a vendedora pede com a chave, um novo cancela o anterior, e ver nao gasta', async () => {
  const s = await cena(), rosa = aparelho(s);
  assert.equal((await s.pedir('/v1/minha/acessos', { metodo: 'POST', corpo: { telefone: ROSA, nome: 'Rosa' } })).status, 401);
  assert.equal((await s.pedir('/v1/minha/acessos', { metodo: 'POST', chave: true, corpo: { telefone: '9999', nome: 'Rosa' } })).status, 400);
  const velho = await s.acesso(), codigo = await s.acesso();
  assert.equal((await s.ver(rosa, velho)).status, 404);
  assert.equal((await s.entrar(rosa, velho)).status, 404);
  assert.equal(s.um('SELECT hash FROM acessos').hash, sha(codigo));
  for (let i = 0; i < 2; i++) assert.deepEqual((await s.ver(rosa, codigo)).corpo, { nome: 'Rosa', telefone: '(11) 9••••-0001' });
  const fixo = await s.acesso('1130000002', 'Lia');
  assert.equal((await s.ver(rosa, fixo)).corpo.telefone, '(11) ••••-0002');
  for (const ruim of ['x', 'a'.repeat(64), undefined, 5]) assert.deepEqual([(await s.ver(rosa, ruim)).corpo.erro, (await s.entrar(rosa, ruim)).corpo.erro], ['acesso', 'acesso']);
  assert.equal(Object.keys(rosa.cookies).length, 0);
  s.sql.exec("UPDATE acessos SET expira = '2000-01-01'");
  assert.deepEqual([(await s.ver(rosa, codigo)).status, (await s.entrar(rosa, codigo)).status], [404, 404]);
});

test('entrar gasta o codigo e reune os pedidos do numero; dois ao mesmo tempo, so um entra', async () => {
  const s = await cena(), rosa = aparelho(s), um = aparelho(s), dois = aparelho(s, '2.2.2.2');
  const antigo = await rosa.pedir(), daLia = await rosa.pedir(LIA), naOutra = await rosa.pedir(ROSA, OUTRA);
  const codigo = await s.acesso(), r = await Promise.all([s.entrar(um, codigo), s.entrar(dois, codigo)]);
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 404]);
  const [quem, x] = r[0].status === 200 ? [um, r[0]] : [dois, r[1]];
  assert.deepEqual([x.corpo.nome, x.corpo.confirmada, x.corpo.pedidos.map((q) => q.id)], ['Rosa', true, [antigo]]);
  assert.ok(!x.texto.includes(quem.cookies[`conta_${SLUG}`]) && !x.texto.includes(codigo));
  assert.deepEqual([s.n('contas'), s.n('sessoes'), s.n('acessos')], [1, 1, 0]);
  assert.equal((await s.entrar(aparelho(s), codigo)).status, 404);
  assert.deepEqual([daLia, naOutra].map((id) => s.um('SELECT conta FROM pedidos WHERE id = ?', id).conta), [null, null]);
  // outro aparelho, outro link: a mesma conta, com o nome que ja estava
  await quem.conta({ metodo: 'PUT', corpo: { nome: 'Rosinha' } });
  const c = aparelho(s), y = await s.entrar(c, await s.acesso(ROSA, 'Rosa'));
  assert.deepEqual([y.corpo.nome, y.corpo.pedidos.length, s.n('contas'), s.n('sessoes')], ['Rosinha', 1, 1, 2]);
});

test('o codigo de uma loja nao vale na outra, e continua valendo na dele', async () => {
  const s = await cena(), rosa = aparelho(s), codigo = await s.acesso();
  assert.deepEqual([(await s.ver(rosa, codigo, OUTRA)).status, (await s.entrar(rosa, codigo, OUTRA)).status, (await s.ver(rosa, codigo, 'nao-existe')).corpo.erro], [404, 404, 'loja']);
  assert.equal((await s.entrar(rosa, codigo)).status, 200);
});

test('entrar num aparelho com conta do mesmo numero junta tudo', async () => {
  const s = await cena(), rosa = aparelho(s);
  await rosa.criar([await rosa.pedir()], ROSA, 'Rosa M');
  await rosa.pedir(LIA); // feito por esta conta com outro numero: vai junto
  await rosa.conta({ metodo: 'PUT', corpo: { entrega: 'retirar', gostos: ['Cremes'], favoritos: ['p:a'] } });
  const velho = rosa.cookies[`conta_${SLUG}`];
  const r = await s.entrar(rosa, await s.acesso());
  assert.deepEqual([r.corpo.confirmada, r.corpo.nome, r.corpo.entrega, r.corpo.gostos, r.corpo.favoritos, r.corpo.pedidos.length], [true, 'Rosa M', 'retirar', ['Cremes'], ['p:a'], 2]);
  assert.deepEqual([s.n('contas'), s.n('sessoes')], [1, 1]);
  assert.notEqual(rosa.cookies[`conta_${SLUG}`], velho);
  // juntar numa conta que ja existe: uniao, sem repetir
  const novo = aparelho(s);
  await novo.criar();
  await novo.conta({ metodo: 'PUT', corpo: { gostos: ['Perfumes', 'Cremes'], favoritos: ['k:k'] } });
  const j = await s.entrar(novo, await s.acesso());
  assert.deepEqual([j.corpo.nome, j.corpo.gostos, j.corpo.favoritos, s.n('contas')], ['Rosa M', ['Cremes', 'Perfumes'], ['p:a', 'k:k'], 1]);
});

test('entrar num aparelho com a conta de outro numero so troca de conta', async () => {
  const s = await cena(), cel = aparelho(s);
  const daLia = await cel.pedir(LIA);
  await cel.criar([daLia], LIA, 'Lia');
  const r = await s.entrar(cel, await s.acesso());
  assert.deepEqual([r.corpo.nome, r.corpo.pedidos, s.n('contas'), s.n('sessoes')], ['Rosa', [], 2, 1]);
  assert.equal(s.um('SELECT c.nome FROM pedidos p JOIN contas c ON c.id = p.conta').nome, 'Lia');
});

test('no maximo 10 aparelhos por conta: sai o mais antigo', async () => {
  const s = await cena(), todos = [];
  for (let i = 0; i < 11; i++) { const a = aparelho(s, `3.3.3.${i}`); assert.equal((await s.entrar(a, await s.acesso())).status, 200); todos.push(a); }
  assert.equal(s.n('sessoes'), 10);
  assert.deepEqual([(await todos[0].conta()).status, (await todos[1].conta()).status, (await todos[10].conta()).status], [401, 200, 200]);
});

test('sair desliga so este aparelho', async () => {
  const s = await cena(), um = aparelho(s), dois = aparelho(s);
  await s.entrar(um, await s.acesso()); await s.entrar(dois, await s.acesso());
  const segredo = um.cookies[`conta_${SLUG}`];
  assert.deepEqual((await um(`/v1/lojas/${SLUG}/conta/sair`, { metodo: 'POST', corpo: {} })).corpo, { ok: true });
  assert.equal(um.cookies[`conta_${SLUG}`], undefined);
  um.cookies[`conta_${SLUG}`] = segredo;
  assert.deepEqual([(await um.conta()).status, (await dois.conta()).status], [401, 200]);
  assert.equal((await aparelho(s)(`/v1/lojas/${SLUG}/conta/sair`, { metodo: 'POST', corpo: {} })).status, 200);
});

test('apagar a conta: somem a conta, os aparelhos e os links do numero; os pedidos ficam sem conta', async () => {
  const s = await cena(), rosa = aparelho(s), outro = aparelho(s), solta = aparelho(s), lia = aparelho(s);
  await lia.criar([await lia.pedir(LIA)], LIA, 'Lia');
  await s.entrar(rosa, await s.acesso()); await rosa.pedir();
  await solta.criar(); await solta.pedir();
  await s.entrar(outro, await s.acesso());
  await s.acesso();
  assert.deepEqual((await rosa.conta({ metodo: 'DELETE' })).corpo, { ok: true });
  assert.equal(rosa.cookies[`conta_${SLUG}`], undefined);
  assert.deepEqual([(await outro.conta()).status, (await solta.conta()).status, (await lia.conta()).status], [401, 401, 200]);
  assert.deepEqual([s.n('contas'), s.n('sessoes'), s.n('acessos'), s.um('SELECT COUNT(*) AS n FROM pedidos WHERE conta IS NULL').n, s.n('pedidos')], [1, 1, 0, 2, 3]);
});

test('quem so digitou o numero apaga apenas a propria conta', async () => {
  const s = await cena(), rosa = aparelho(s), curiosa = aparelho(s);
  await s.entrar(rosa, await s.acesso()); await rosa.pedir();
  await curiosa.criar([], ROSA, 'Lia');
  const codigo = await s.acesso();
  await curiosa.conta({ metodo: 'DELETE' });
  assert.deepEqual([(await rosa.ids()).length, s.n('contas'), (await s.ver(curiosa, codigo)).status], [1, 1, 200]);
});

test('limites por endereco: criar conta e separado dos pedidos; olhar o link para em 30', async () => {
  const s = await cena(), rosa = aparelho(s);
  for (let i = 0; i < 10; i++) await rosa.pedir();
  for (let i = 0; i < 10; i++) assert.equal((await aparelho(s).criar()).status, 201);
  assert.deepEqual([(await aparelho(s).criar()).corpo.erro, (await aparelho(s, '4.4.4.4').criar()).status], ['muitos', 201]);
  for (let i = 0; i < 30; i++) assert.equal((await s.ver(rosa, 'a'.repeat(64))).status, 404);
  const r = await s.ver(rosa, 'a'.repeat(64));
  assert.deepEqual([r.status, r.corpo.erro], [429, 'muitos']);
});

test('criar conta e entrar funcionam com a loja fechada', async () => {
  const s = await cena();
  await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, aberta: false } });
  assert.equal((await aparelho(s).criar()).status, 201);
  assert.equal((await s.entrar(aparelho(s), await s.acesso())).status, 200);
});

test('pago: pagamento do Mercado Pago ou Pix direto que a vendedora confirmou', async () => {
  const s = await cena({ pagamento: true }), rosa = aparelho(s);
  await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, pagarOnline: true } });
  await rosa.criar();
  const a = await rosa.pedir(), b = await rosa.pedir(), c = await rosa.pedir();
  const mudar = (id, extra) => s.pedir(`/v1/minha/pedidos/${id}`, { metodo: 'PUT', chave: true, corpo: { estado: 'aprovado', aprovadas: [1], ...extra } });
  await mudar(a); await mudar(b, { pagoDireto: 1000 }); await mudar(c);
  await s.pagar(a);
  const chamadas = s.mp.chamadas.length, l = (await rosa.conta()).corpo.pedidos;
  assert.deepEqual(l.map((x) => [x.id, x.pago, x.estado, x.total]), [[c, false, 'aprovado', 1000], [b, true, 'aprovado', 1000], [a, true, 'aprovado', 1000]]);
  assert.equal(s.mp.chamadas.length, chamadas);
});

test('limpeza: com conta o pedido fica um ano; sem conta, a regra de sempre', async () => {
  const s = await cena(), rosa = aparelho(s);
  await rosa.criar();
  const com = await rosa.pedir(), sem = await aparelho(s).pedir(), cobrando = await rosa.pedir();
  s.sql.exec("UPDATE pedidos SET estado = 'entregue'");
  const em = async (d) => {
    s.sql.prepare('UPDATE contas SET usada = ?').run(new Date(Date.now() + d * 864e5).toISOString()); // em uso
    await limpar(s.env.BD, new Date(Date.now() + d * 864e5));
  };
  const ha = () => [com, sem, cobrando].map((id) => !!s.um('SELECT 1 AS s FROM pedidos WHERE id = ?', id));
  s.sql.prepare("INSERT INTO cobrancas (id, pedido, loja, forma, valor, estado, expira, criada, conferida) VALUES ('x', ?, ?, 'pix', 1, 'aberta', ?, ?, ?)")
    .run(cobrando, SLUG, new Date(Date.now() + 400 * 864e5).toISOString(), new Date().toISOString(), new Date().toISOString());
  await em(31); assert.deepEqual(ha(), [true, false, true]);
  await em(364); assert.deepEqual(ha(), [true, false, true]);
  await em(366); assert.deepEqual(ha(), [false, false, true], 'cobranca aberta segura o pedido');
});

test('limpeza: conta parada ha um ano sai, e o pedido volta para a regra de quem nao tem conta', async () => {
  const s = await cena(), rosa = aparelho(s), lia = aparelho(s);
  await rosa.criar(); await lia.criar([], LIA, 'Lia');
  const novo = await rosa.pedir(), velho = await rosa.pedir();
  s.sql.prepare("UPDATE pedidos SET estado = 'entregue', mudou = ? WHERE id = ?").run(new Date(Date.now() - 40 * 864e5).toISOString(), velho);
  await s.acesso(); await s.acesso(LIA, 'Lia');
  s.sql.prepare('UPDATE acessos SET expira = ? WHERE telefone = ?').run('2000-01-01', LIA);
  await limpar(s.env.BD);
  assert.deepEqual([s.n('contas'), s.n('sessoes'), s.n('acessos'), s.n('pedidos')], [2, 2, 1, 2]);
  s.sql.prepare('UPDATE contas SET usada = ? WHERE telefone = ?').run(new Date(Date.now() - 366 * 864e5).toISOString(), ROSA);
  await limpar(s.env.BD);
  assert.deepEqual([s.n('contas'), s.n('sessoes'), s.n('pedidos')], [1, 1, 1]);
  assert.equal(s.um('SELECT conta FROM pedidos WHERE id = ?', novo).conta, null);
  assert.deepEqual([(await rosa.conta()).status, (await lia.conta()).status], [401, 200]);
});

test('conta confirmada ve os pedidos do numero sem tirar nada dos outros aparelhos', async () => {
  const s = await cena(), a = aparelho(s), b = aparelho(s, '2.2.2.2'), curiosa = aparelho(s, '3.3.3.3');
  await a.criar();
  const noA = await a.pedir(), daLia = await a.pedir(LIA);
  await curiosa.criar([], ROSA, 'Lia');
  const daCuriosa = await curiosa.pedir(LIA);
  assert.deepEqual((await s.entrar(b, await s.acesso())).corpo.pedidos.map((x) => x.id), [noA]);
  const noB = await b.pedir(), solto = await aparelho(s).pedir(), naOutra = await a.pedir(ROSA, OUTRA);
  assert.deepEqual(await b.ids(), [solto, noB, noA]);
  assert.deepEqual(await a.ids(), [daLia, noA]); // so o que foi feito nele
  assert.deepEqual(await curiosa.ids(), [daCuriosa]);
  assert.equal(s.um('SELECT COUNT(*) AS n FROM sessoes').n, 3);
  // apagar a nao confirmada nao tira o pedido da vista da confirmada, nem depois da limpeza
  await a.conta({ metodo: 'DELETE' });
  s.sql.exec("UPDATE pedidos SET estado = 'entregue'");
  const em = async (d) => { s.sql.prepare('UPDATE contas SET usada = ?').run(new Date(Date.now() + d * 864e5).toISOString()); await limpar(s.env.BD, new Date(Date.now() + d * 864e5)); };
  await em(100);
  assert.deepEqual(await b.ids(), [solto, noB, noA]);
  await em(366);
  assert.deepEqual(await b.ids(), []);
});

test('favoritar e desfavoritar: dois aparelhos ao mesmo tempo nao se apagam', async () => {
  const s = await cena(), um = aparelho(s), dois = aparelho(s);
  await s.entrar(um, await s.acesso()); await s.entrar(dois, await s.acesso());
  const por = (ap, corpo) => ap.conta({ metodo: 'PUT', corpo });
  const r = await Promise.all([por(um, { favoritar: ['p:a'] }), por(dois, { favoritar: ['p:b', 'k:k'] }), por(um, { nome: 'Rosa M' }), por(dois, { gostos: ['x'.repeat(80)] })]);
  assert.deepEqual(r.map((x) => x.status), [200, 200, 200, 200]);
  let c = (await um.conta()).corpo;
  assert.deepEqual([[...c.favoritos].sort(), c.nome, c.gostos], [['k:k', 'p:a', 'p:b'], 'Rosa M', ['x'.repeat(80)]]);
  await Promise.all([por(um, { desfavoritar: ['p:a'] }), por(dois, { favoritar: ['p:c', 'p:b'] })]);
  assert.deepEqual([...(await um.conta()).corpo.favoritos].sort(), ['k:k', 'p:b', 'p:c']);
  // cheia: os que ja estavam ficam
  await por(um, { favoritos: Array.from({ length: 100 }, (_, i) => `p:${i}`) });
  c = (await por(um, { favoritar: ['p:novo'] })).corpo;
  assert.deepEqual([c.favoritos.length, c.favoritos.includes('p:novo')], [100, false]);
  assert.deepEqual((await por(um, { desfavoritar: ['p:0'], favoritar: ['p:novo'] })).corpo.favoritos.at(-1), 'p:novo');
});

test('resposta perdida: a mesma tentativa entra de novo por 10 minutos, outra nao', async () => {
  const s = await cena(), cel = aparelho(s), outro = aparelho(s, '2.2.2.2'), t = 'a1'.repeat(16);
  await cel.criar([await cel.pedir()]);
  const antigo = { ...cel.cookies }, codigo = await s.acesso();
  const ir = (ap, tentativa) => ap(`/v1/lojas/${SLUG}/entrar`, { metodo: 'POST', corpo: { codigo, tentativa } });
  assert.equal((await ir(cel, t)).status, 200);
  Object.assign(cel.cookies, antigo); // o cookie novo nunca chegou
  assert.deepEqual([(await ir(outro, 'b2'.repeat(16))).status, (await ir(outro)).status, (await ir(outro, 'x')).status, (await s.ver(outro, codigo)).status], [404, 404, 404, 404]);
  s.sql.exec("UPDATE acessos SET expira = '2000-01-01'"); // o prazo da repeticao e outro
  const r = await ir(cel, t);
  assert.deepEqual([r.status, r.corpo.confirmada, r.corpo.pedidos.length, s.n('contas')], [200, true, 1, 1]);
  assert.notEqual(cel.cookies[`conta_${SLUG}`], antigo[`conta_${SLUG}`]);
  assert.equal((await cel.conta()).status, 200);
  s.sql.prepare('UPDATE acessos SET usado = ?').run(new Date(Date.now() - 11 * 60000).toISOString());
  assert.equal((await ir(cel, t)).status, 404);
  await limpar(s.env.BD);
  assert.equal(s.n('acessos'), 0);
});

test('mesmo codigo ao mesmo tempo com tentativas diferentes: so um entra', async () => {
  const s = await cena(), codigo = await s.acesso();
  const r = await Promise.all(['1', '2'].map((d) => aparelho(s)(`/v1/lojas/${SLUG}/entrar`, { metodo: 'POST', corpo: { codigo, tentativa: d.repeat(32) } })));
  assert.deepEqual([r.map((x) => x.status).sort(), s.n('sessoes')], [[200, 404], 1]);
});

test('link novo ou conta apagada encerram a repeticao', async () => {
  const s = await cena(), cel = aparelho(s), t = 'c3'.repeat(16);
  const ir = (codigo) => cel(`/v1/lojas/${SLUG}/entrar`, { metodo: 'POST', corpo: { codigo, tentativa: t } });
  const um = await s.acesso();
  await ir(um); await s.acesso();
  assert.equal((await ir(um)).status, 404);
  const dois = await s.acesso();
  await ir(dois); await cel.conta({ metodo: 'DELETE' });
  assert.equal((await ir(dois)).status, 404);
});
