// O app e o servidor de verdade conversando, com um IndexedDB minimo na memoria.
import test from 'node:test';
import assert from 'node:assert/strict';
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
