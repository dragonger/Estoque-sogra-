// O app e o servidor de verdade conversando, com um IndexedDB minimo na memoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ligarServidor, SLUG, CHAVE } from './servidor-local.mjs';

const lojas = {}; let fila = Promise.resolve(), demora = 1;
const depois = (v) => { const r = { result: v }; setTimeout(() => r.onsuccess?.(), 0); return r; };
function transacao() {
  const ops = [], t = { abort() {}, objectStore: (l) => ({
    put: (x) => ops.push(() => lojas[l].set(x.id ?? x.k, structuredClone(x))), delete: (k) => ops.push(() => lojas[l].delete(k)), clear: () => ops.push(() => lojas[l].clear()),
    get: (k) => depois(structuredClone(lojas[l].get(k))), getAll: () => depois([...lojas[l].values()].map((x) => structuredClone(x))),
  }) };
  fila = fila.then(() => new Promise((ok) => setTimeout(() => { ops.forEach((f) => f()); t.oncomplete?.(); ok(); }, demora)));
  return t;
}
globalThis.indexedDB = { open() { const r = { result: { objectStoreNames: { contains: (l) => !!lojas[l] }, createObjectStore: (l) => { lojas[l] = new Map(); }, transaction: transacao } }; setTimeout(() => { r.onupgradeneeded(); r.onsuccess(); }, 0); return r; } };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const B = await import('../www/js/banco.js'), Y = await import('../www/js/sincronia.js'), P = await import('../www/js/pedidos.js'), Lj = await import('../www/js/loja.js');

test('backup recuperado: queda de rede, resposta atrasada e loja desligada nao perdem nada', async () => {
  const s = ligarServidor({ pagamento: true }), d = B.dados, codigo = `https://loja.teste/#${SLUG}.${CHAVE}`; let filtro = null;
  globalThis.fetch = async (u, o) => { await filtro?.(u, o); return s.fetch(new Request(u, { method: o.method, headers: o.headers, body: o.body })); };
  await B.abrir();
  await B.gravar({ produtos: [{ id: 'a', nome: 'Perfume', preco: 1000, lotes: [{ qtd: 900, validade: null }] }] });
  await Y.conectar(codigo); await Y.sincronizar();
  await B.gravar({ config: { loja: { ...d.config.loja, aberta: true, pagarOnline: true } } }); await Y.sincronizar();
  const ids = [];
  for (let k = 0; k < 60; k++) {
    s.sql.exec('DELETE FROM limites');
    ids.push((await (await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: String(k).padStart(32, '0'), nome: 'Ana', telefone: '11900001111', entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } })).json()).id);
  }
  await Y.sincronizar();
  assert.equal(d.pedidos.size, 60);
  const meu = (id) => [...d.pedidos.values()].find((p) => p.loja.id === id), la = (id) => s.sql.prepare('SELECT estado FROM pedidos WHERE id = ?').get(id)?.estado;
  const aprovar = (id) => B.gravar({ pedidos: [P.aprovar(meu(id), { pedidos: [...d.pedidos.values()], produtoPorId: (i) => d.produtos.get(i), kitPorId: () => null })] });
  const antigo = structuredClone(await B.exportar()), X = ids[58];

  // a rede cai depois da primeira pagina: a diferenca da segunda ainda precisa ser corrigida
  await aprovar(X); await Y.sincronizar(); assert.equal(la(X), 'aprovado');
  await B.restaurar(antigo);
  let n = 0; filtro = (u) => { if (/pedidos\?depois/.test(u) && ++n === 2) throw new TypeError('rede'); };
  await Y.sincronizar(); filtro = null; await Y.sincronizar();
  assert.deepEqual([meu(X).estado, la(X)], ['novo', 'novo']);

  // o que ja foi pago continua sabido com a loja desligada
  await aprovar(X); await Y.sincronizar(); await s.pagar(X, 'pix'); await Y.sincronizar();
  const comPago = structuredClone(await B.exportar()), pago = () => Lj.pagamentoDo(d.config.lojaSync?.pagos?.[X], meu(X))?.valor;
  await Y.desligar(); await B.restaurar(comPago); assert.equal(pago(), 1000);
  await Y.conectar(codigo); await Y.sincronizar(); assert.equal(pago(), 1000);

  // um 404 chega no meio da recuperacao: o cursor antigo nao pode voltar
  demora = 30; s.sql.prepare('DELETE FROM pedidos WHERE id = ?').run(ids[0]);
  await B.gravar({ pedidos: [P.recusar(meu(ids[0]))] });
  let volta; filtro = async (u, o) => { if (o.method === 'PUT' && u.includes(ids[0]) && !volta) { volta = B.restaurar({ ...antigo, pedidos: [] }); await new Promise((ok) => setTimeout(ok, 5)); } };
  await Y.sincronizar(); await volta; filtro = null; demora = 1; await Y.sincronizar();
  assert.ok(volta); assert.equal(d.pedidos.size, 59);
});

test('links: pedido so depois de confirmado, peca so se da para pedir com este preco; textos voltam ao religar', async () => {
  const s = ligarServidor(), d = B.dados, codigo = `https://loja.teste/#${SLUG}.${CHAVE}`; let filtro = null;
  globalThis.fetch = async (u, o) => { await filtro?.(u, o); return s.fetch(new Request(u, { method: o.method, headers: o.headers, body: o.body })); };
  if (d.config.loja) await Y.desligar();
  await B.restaurar({ produtos: [{ id: 'a', nome: 'Perfume', preco: 1000, lotes: [{ qtd: 9, validade: null }] }], clientes: [], operacoes: [], fotos: {}, kits: [], pedidos: [] });
  assert.equal(Y.linkDaPeca('a'), '');
  await Y.conectar(codigo); await Y.sincronizar();
  assert.equal(Y.linkDaPeca('a'), ''); // fechada
  const mudarLoja = (m) => B.gravar({ config: { loja: { ...d.config.loja, ...m } } });
  await mudarLoja({ aberta: true, whatsapp: '11900001234', sobreRetirada: 'No Centro', sobreEntrega: 'Com taxa' });
  assert.equal(Y.linkDaPeca('a'), ''); // ainda nao foi publicada
  await Y.sincronizar();
  const daPeca = `https://loja.teste/${SLUG}#item/p:a`, preco = (v) => B.gravar({ produtos: [{ ...d.produtos.get('a'), preco: v }] });
  assert.equal(Y.linkDaPeca('a'), daPeca);
  await preco(1200); assert.equal(Y.linkDaPeca('a'), ''); await Y.sincronizar(); assert.equal(Y.linkDaPeca('a'), daPeca);
  await mudarLoja({ ocultos: ['a'] }); assert.equal(Y.linkDaPeca('a'), ''); await mudarLoja({ ocultos: [] });
  const cheio = d.produtos.get('a'); await B.gravar({ produtos: [{ ...cheio, lotes: [] }] }); assert.equal(Y.linkDaPeca('a'), ''); await B.gravar({ produtos: [cheio] });
  await Y.sincronizar();

  const criar = async (n) => (await (await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: String(n).repeat(32), nome: 'Ana', telefone: '11900001111', entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1200 }] } })).json()).id;
  const id = await criar(7), some = await criar(8); await Y.sincronizar();
  const meu = (x) => [...d.pedidos.values()].find((p) => p.loja.id === x);
  const aprovar = (x) => B.gravar({ pedidos: [P.aprovar(meu(x), { pedidos: [...d.pedidos.values()], produtoPorId: (i) => d.produtos.get(i), kitPorId: () => null })] });
  await aprovar(id); assert.equal(Y.linkDoPedido(meu(id)), '');
  filtro = (u, o) => { if (o.method === 'PUT') throw new TypeError('rede'); }; await Y.sincronizar(); filtro = null;
  assert.equal(Y.linkDoPedido(meu(id)), '');
  await Y.sincronizar(); assert.equal(Y.linkDoPedido(meu(id)), `https://loja.teste/${SLUG}#pedido/${id}`);
  await B.gravar({ pedidos: [P.cancelar(meu(id))] }); assert.equal(Y.linkDoPedido(meu(id)), ''); await Y.sincronizar(); assert(Y.linkDoPedido(meu(id)));
  // apagado no servidor: nunca ganha link
  s.sql.prepare('DELETE FROM pedidos WHERE id = ?').run(some);
  await aprovar(some); await Y.sincronizar(); assert.equal(Y.linkDoPedido(meu(some)), '');

  // celular novo: o pedido ja cancelado volta com o link valendo, sem esperar outro envio
  const velho = meu(id); d.pedidos.delete(velho.id); await B.gravar({ config: { lojaSync: { ...d.config.lojaSync, cursor: 0 } } }); await Y.sincronizar();
  assert.notEqual(meu(id).id, velho.id); assert.equal(meu(id).estado, 'cancelado'); assert(Y.linkDoPedido(meu(id)));

  await Y.desligar(); assert.equal(Y.linkDoPedido(meu(id)), '');
  await Y.conectar(codigo); await Y.sincronizar();
  assert.deepEqual([d.config.loja.sobreRetirada, d.config.loja.sobreEntrega, d.config.loja.aberta], ['No Centro', 'Com taxa', false]);
});

test('codigo novo, Pix direto marcado durante um envio, celular recuperado e o que o Android recebe', async () => {
  const s = ligarServidor(), d = B.dados, codigo = (chave) => `https://loja.teste/#${SLUG}.${chave}`; let filtro = null;
  globalThis.fetch = async (u, o) => { await filtro?.(u, o); return s.fetch(new Request(u, { method: o.method, headers: o.headers, body: o.body })); };
  if (d.config.loja) await Y.desligar();
  await B.restaurar({ produtos: [{ id: 'a', nome: 'Perfume', preco: 1000, lotes: [{ qtd: 9, validade: null }] }], clientes: [], operacoes: [], fotos: {}, kits: [], pedidos: [] });
  assert.deepEqual(Y.estadoVigia(), {});
  await Y.conectar(codigo(CHAVE)); await Y.sincronizar();
  assert.deepEqual(Y.estadoVigia(), {}); // fechada
  const pix = { tipo: 'celular', chave: '+5511988887777', nome: 'Joana', cidade: 'Santos' };
  await Promise.all([Y.mudarLoja({ aberta: true }), Y.mudarLoja({ whatsapp: '11900001234' }), Y.mudarLoja({ ocultos: ['z'] }), Y.mudarLoja({ pix })]);
  assert.deepEqual([d.config.loja.aberta, d.config.loja.whatsapp, d.config.loja.ocultos, d.config.loja.pix], [true, '11900001234', ['z'], pix]);
  await Y.sincronizar();
  const id = (await (await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: '9'.repeat(32), nome: 'Ana', telefone: '11900001111', entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } })).json()).id;
  await Y.sincronizar();
  const meu = () => [...d.pedidos.values()].find((p) => p.loja.id === id);
  assert.deepEqual(Y.estadoVigia(), { url: 'https://loja.teste', slug: SLUG, chave: CHAVE, cursor: d.config.lojaSync.cursor });
  assert(d.config.lojaSync.cursor > 0);

  // marcar o Pix enquanto o "aprovado" esta a caminho: vai no envio seguinte
  await B.gravar({ pedidos: [P.aprovar(meu(), { pedidos: [...d.pedidos.values()], produtoPorId: (i) => d.produtos.get(i), kitPorId: () => null })] });
  const enviados = []; let marcou = false;
  filtro = async (u, o) => { if (o.method !== 'PUT' || !u.includes(id)) return; enviados.push(JSON.parse(o.body).pagoDireto); if (!marcou) { marcou = true; await B.gravar({ pedidos: [P.receberPix(meu())] }); } };
  await Y.sincronizar(); await Y.sincronizar(); filtro = null;
  assert.deepEqual(enviados, [0, 1000]);

  // escondido o cursor fica onde ela viu; volta a andar com a tela a vista
  const visto = Y.estadoVigia().cursor;
  globalThis.document = { hidden: true };
  await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: '7'.repeat(32), nome: 'Bia', telefone: '11900002222', entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } });
  await Y.sincronizar();
  assert(d.config.lojaSync.cursor > visto); assert.equal(Y.estadoVigia().cursor, visto);
  delete globalThis.document;
  assert.equal(Y.estadoVigia().cursor, d.config.lojaSync.cursor);

  // a chave so conta como publicada quando a loja confirma
  assert.equal(Y.pixNaLoja(), true);
  await Y.mudarLoja({ pix: null }); assert.equal(Y.pixNaLoja(), false);
  filtro = () => { throw new TypeError('rede'); }; await Y.sincronizar(); filtro = null; assert.equal(Y.pixNaLoja(), false);
  await Y.sincronizar(); assert.equal(Y.pixNaLoja(), true);
  await Y.mudarLoja({ pix }); await Y.sincronizar(); assert.equal(Y.pixNaLoja(), true);

  // chave trocada: para de vigiar; codigo errado nao perde nada; codigo novo mantem os ajustes
  const nova = 'cd'.repeat(32);
  s.sql.prepare('UPDATE lojas SET chave_hash = ?').run(createHash('sha256').update(nova).digest('hex'));
  await Y.sincronizar(); assert.equal(d.config.lojaSync.recusada, true); assert.deepEqual(Y.estadoVigia(), {});
  const antes = structuredClone([d.config.loja, d.config.lojaSync]);
  await assert.rejects(Y.conectar(codigo('ee'.repeat(32))), /não aceitou/); assert.deepEqual([d.config.loja, d.config.lojaSync], antes);
  assert.deepEqual(await Y.conectar(codigo(nova)), { mesma: true }); await Y.sincronizar();
  assert.deepEqual([d.config.loja.chave, d.config.loja.aberta, d.config.loja.ocultos, d.config.loja.pix, d.config.loja.whatsapp, d.config.lojaSync.recusada], [nova, true, ['z'], pix, '11900001234', undefined]);
  assert.equal(meu().pixRecebido.valor, 1000);
  // desligar e ligar de novo: a chave volta da loja, com o tipo descoberto
  await Y.desligar(); await Y.conectar(codigo(nova)); assert.deepEqual(d.config.loja.pix, pix);
  // chave tirada com o codigo recusado nao volta ao religar
  await Y.sincronizar(); s.sql.prepare('UPDATE lojas SET chave_hash = ?').run(createHash('sha256').update(CHAVE).digest('hex')); await Y.sincronizar();
  assert.equal(d.config.lojaSync.recusada, true); await Y.mudarLoja({ pix: null });
  await Y.conectar(codigo(CHAVE)); await Y.sincronizar(); assert.equal(d.config.loja.pix, null); assert.equal(s.sql.prepare('SELECT pix FROM lojas').get().pix, null);
});

test('celular recuperado: a loja lembra o Pix, menos quando a marca foi desfeita aqui', async () => {
  const s = ligarServidor(), d = B.dados; let responder = null;
  // o servidor de verdade, mais o pagoDireto que o teste escolhe
  globalThis.fetch = async (u, o) => {
    const r = await s.fetch(new Request(u, { method: o.method, headers: o.headers, body: o.body }));
    if (!responder || !/minha\/pedidos\?|minha$/.test(u)) return r;
    return new Response(JSON.stringify(responder(u, await r.json())), { status: r.status });
  };
  if (d.config.loja) await Y.desligar();
  await B.restaurar({ produtos: [{ id: 'a', nome: 'Perfume', preco: 1000, lotes: [{ qtd: 9, validade: null }] }], clientes: [], operacoes: [], fotos: {}, kits: [], pedidos: [] });
  await B.gravar({ config: { lojaSync: null } });
  responder = (u, v) => (u.endsWith('/minha') ? { ...v, pix: { chave: '52998224725', nome: 'Joana', cidade: 'Santos' } } : { ...v, pedidos: v.pedidos.map((p) => ({ ...p, pagoDireto: 1000 })) });
  await Y.conectar(`https://loja.teste/#${SLUG}.${CHAVE}`);
  assert.equal(d.config.loja.pix.tipo, 'cpf');
  await Y.mudarLoja({ aberta: true }); await Y.sincronizar();
  await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: '8'.repeat(32), nome: 'Ana', telefone: '11900001111', entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } });
  await Y.sincronizar();
  const um = () => [...d.pedidos.values()][0], reler = async () => { await B.gravar({ config: { lojaSync: { ...d.config.lojaSync, cursor: 0 } } }); await Y.sincronizar(); };
  assert.equal(um().pixRecebido.valor, 1000);
  const { pixRecebido, ...semMarca } = um();
  await B.gravar({ pedidos: [semMarca] }); await reler(); assert.equal(um().pixRecebido.valor, 1000);
  await B.gravar({ pedidos: [{ ...um(), pixRecebido: null }] }); await reler(); assert.equal(um().pixRecebido, null);
  assert.equal(d.pedidos.size, 1);
});

test('toque enquanto a marca do servidor era gravada, e backup antigo depois de devolver', async () => {
  const s = ligarServidor(), d = B.dados; let depoisDe = null;
  globalThis.fetch = async (u, o) => { const r = await s.fetch(new Request(u, { method: o.method, headers: o.headers, body: o.body })); depoisDe?.(u); return r; };
  if (d.config.loja) await Y.desligar();
  await B.restaurar({ produtos: [{ id: 'a', nome: 'Perfume', preco: 1000, lotes: [{ qtd: 9, validade: null }] }], clientes: [], operacoes: [], fotos: {}, kits: [], pedidos: [] });
  await B.gravar({ config: { lojaSync: null } });
  await Y.conectar(`https://loja.teste/#${SLUG}.${CHAVE}`); await Y.mudarLoja({ aberta: true }); await Y.sincronizar();
  await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: '6'.repeat(32), nome: 'Ana', telefone: '11900001111', entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } });
  await Y.sincronizar();
  const um = () => [...d.pedidos.values()][0], la = () => s.sql.prepare('SELECT pago_direto AS p FROM pedidos').get().p;
  const gravarUm = async (f) => { await B.gravar({ pedidos: [f(um())] }); await Y.sincronizar(); };
  await gravarUm((p) => P.aprovar(p, { pedidos: [p], produtoPorId: (i) => d.produtos.get(i), kitPorId: () => null }));
  const antesDoPix = structuredClone(await B.exportar());
  await gravarUm(P.receberPix); assert.equal(la(), 1000);

  // recupera o backup de antes do Pix, e ela toca em "guardar mais" enquanto a marca volta da loja
  d.pedidos.clear(); await B.restaurar(antesDoPix);
  let toque; demora = 30;
  depoisDe = (u) => { if (/pedidos\?/.test(u) && !toque) toque = new Promise((ok) => setTimeout(() => B.gravar({ pedidos: [P.renovar(um())] }).then(ok), 10)); };
  await Y.sincronizar(); await toque; depoisDe = null; demora = 1; await Y.sincronizar();
  assert.deepEqual([um().pixRecebido?.valor, la()], [1000, 1000]);

  // devolveu e depois recuperou um backup de antes: nao manda devolver de novo
  await gravarUm((p) => P.cancelar(p)); const antesDeDevolver = structuredClone(await B.exportar());
  await gravarUm((p) => P.devolverPix(p)); assert.equal(la(), 0);
  await B.restaurar(antesDeDevolver); await Y.sincronizar();
  assert.deepEqual([um().pixRecebido.devolvido, Lj.pagamentoDo(null, um()).aDevolver, la()], [1000, false, 0]);
  // pelo numero da loja tambem, quando o pedido daqui tem outro id; e a marca desfeita (null) fica
  const copia = structuredClone(await B.exportar());
  await B.gravar({ pedidos: [{ ...um(), pixRecebido: null }] });
  await B.restaurar({ ...copia, pedidos: copia.pedidos.map((p) => ({ ...p, id: 'outro' })) });
  assert.equal(um().id, 'outro'); assert.equal(um().pixRecebido, null);
});

test('acesso da loja: pede o link, frase clara em cada falha e nada guardado no celular', async () => {
  const s = ligarServidor(), d = B.dados; let filtro = null, resposta = null; const chamadas = [];
  globalThis.fetch = async (u, o) => { chamadas.push([o.method, new URL(u).pathname, o.body]); await filtro?.(u, o); return resposta?.(u) || s.fetch(new Request(u, { method: o.method, headers: o.headers, body: o.body })); };
  const pedir = () => Y.pedirAcesso('(011) 98888-7777', '  Rosa Salão (deve 50)'), acessos = () => chamadas.filter((c) => c[1] === '/v1/minha/acessos');
  if (d.config.loja) await Y.desligar();
  await assert.rejects(pedir(), /não está ligada/); assert.equal(chamadas.length, 0);
  await Y.conectar(`https://loja.teste/#${SLUG}.${CHAVE}`); await Y.sincronizar();
  const url = await pedir();
  assert.match(url, new RegExp(`^https://loja\\.teste/${SLUG}#entrar/[0-9a-f]{64}$`));
  const corpo = JSON.parse(acessos()[0][2]); assert.deepEqual([corpo.telefone, corpo.nome, acessos()[0][0]], ['11988887777', 'Rosa', 'POST']);
  assert(!JSON.stringify(await B.exportar()).includes('#entrar/')); assert(!JSON.stringify(d.config).includes('#entrar/'));

  filtro = () => { throw new TypeError('rede'); }; await assert.rejects(pedir(), /internet/); filtro = null;
  navigator.onLine = false; let n = chamadas.length; await assert.rejects(pedir(), /internet/); assert.equal(chamadas.length, n); navigator.onLine = true;
  resposta = () => new Response('{}', { status: 429 }); await assert.rejects(pedir(), /Espere um pouco/);
  resposta = () => new Response('{}', { status: 500 }); await assert.rejects(pedir(), /não respondeu direito/);
  resposta = () => new Response(JSON.stringify({ url: 'https://outro.teste/x#entrar/ab' }), { status: 201 }); await assert.rejects(pedir(), /não respondeu direito/);
  resposta = null;

  // chave recusada: o ciclo marca, e depois disso nem chama
  s.sql.prepare('UPDATE lojas SET chave_hash = ?').run('outra'); await assert.rejects(pedir(), /não aceitou o código/); await Y.sincronizar();
  assert.equal(d.config.lojaSync.recusada, true); n = chamadas.length; await assert.rejects(pedir(), /não aceitou o código/); assert.equal(chamadas.length, n);
});

// 1.18
test('avisei a cliente: nada e reenviado, o link continua, e a marca volta com o backup', async () => {
  const s = ligarServidor(), d = B.dados, codigo = `https://loja.teste/#${SLUG}.${CHAVE}`, puts = [];
  globalThis.fetch = async (u, o) => { if (o.method === 'PUT' && u.includes('/v1/minha/pedidos/')) puts.push(u); return s.fetch(new Request(u, { method: o.method, headers: o.headers, body: o.body })); };
  if (d.config.loja) await Y.desligar();
  await B.restaurar({ produtos: [{ id: 'a', nome: 'Perfume', preco: 1000, lotes: [{ qtd: 9, validade: null }] }], clientes: [], operacoes: [], fotos: {}, kits: [], pedidos: [] });
  await Y.conectar(codigo); await Y.sincronizar();
  await B.gravar({ config: { loja: { ...d.config.loja, aberta: true, whatsapp: '11900001234' } } }); await Y.sincronizar();
  await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: 'f'.repeat(32), nome: 'Ana', telefone: '11900001111', entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 1, preco: 1000 }] } });
  await Y.sincronizar();
  const meu = () => [...d.pedidos.values()][0];
  await B.gravar({ pedidos: [P.aprovar(meu(), { pedidos: [...d.pedidos.values()], produtoPorId: (i) => d.produtos.get(i), kitPorId: () => null })] });
  await Y.sincronizar();
  const link = Y.linkDoPedido(meu()), rev = meu().rev, antes = puts.length;
  assert.ok(link); assert.equal(meu().avisar, true);
  const comSelo = structuredClone(await B.exportar());
  await B.gravar({ pedidos: [P.avisou(meu())] });
  assert.equal(Y.linkDoPedido(meu()), link); // antes mesmo de sincronizar
  await Y.sincronizar();
  assert.deepEqual([meu().rev, meu().avisar, puts.length, Y.linkDoPedido(meu())], [rev, false, antes, link]);
  const semSelo = structuredClone(await B.exportar());
  await B.restaurar(comSelo); assert.equal(meu().avisar, true);
  await B.restaurar(semSelo); assert.equal(meu().avisar, false);
});
