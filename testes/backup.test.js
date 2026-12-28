// Servidor do backup online, com um celular de mentira que fica sem internet, repete e atrasa envios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { bancoLocal } from './servidor-local.mjs';
import servidor, { limpar } from '../servidor-backup/src/index.js';

const DIAS = 30, CHAVE = 'cd'.repeat(32), A = 'a'.repeat(32), B = 'b'.repeat(32), sha = (v) => createHash('sha256').update(v).digest('hex');
function ligar() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../servidor-backup/esquema.sql', import.meta.url), 'utf8'));
  for (const id of ['joana-1', 'outra-1']) sql.prepare('INSERT INTO copias (id, chave_hash, nome) VALUES (?, ?, ?)').run(id, sha(CHAVE), id);
  const env = { BD: bancoLocal(sql) };
  const pedir = async (caminho, { metodo = 'GET', corpo, chave = `joana-1.${CHAVE}` } = {}) => {
    const r = await servidor.fetch(new Request('https://b.teste/v1/backup' + caminho, { method: metodo, headers: chave ? { authorization: `Bearer ${chave}` } : {}, body: corpo == null ? undefined : corpo instanceof Uint8Array ? corpo : JSON.stringify(corpo) }), env);
    return r.headers.get('content-type')?.startsWith('image/') ? { status: r.status, bytes: new Uint8Array(await r.arrayBuffer()) } : { status: r.status, ...await r.json() };
  };
  const s = { sql, bd: env.BD, pedir };
  s.assumir = async (aparelho, de = null, seq) => pedir('/aparelho', { metodo: 'PUT', corpo: { aparelho, de, nome: 'Celular', seq: seq ?? (await pedir('')).seq } });
  s.enviar = (numero, mudancas, extra = {}) => pedir('/envio', { metodo: 'PUT', corpo: { aparelho: A, numero, completo: true, mudancas, ...extra } });
  s.baixar = async (seq, chave) => {
    const tudo = {};
    let depois = '';
    do {
      const r = await pedir(`/pontos/${seq}?depois=${encodeURIComponent(depois)}`, { chave });
      assert.equal(r.status, 200);
      for (const x of r.registros) { assert.ok(!((x.tipo + '/' + x.id) in tudo)); tudo[x.tipo + '/' + x.id] = x.dados; }
      depois = r.depois;
    } while (depois);
    return tudo;
  };
  s.ultimo = async () => (await pedir('')).pontos[0].seq;
  return s;
}
const muda = (tipo, id, extra = {}) => ({ tipo, id, dados: { id, ...extra } });

test('so entra com a chave certa, e cada chave ve so o que e dela', async () => {
  const s = ligar();
  for (const chave of [null, 'joana-1.' + 'ab'.repeat(32), 'nao-existe.' + CHAVE, "x' OR 1=1.ab"]) assert.deepEqual([(await s.pedir('', { chave })).status, (await s.pedir('/pontos/1', { chave })).status], [401, 401]);
  await s.assumir(A); await s.enviar(1, [muda('clientes', 'r', { nome: 'Rosa' })]);
  assert.deepEqual((await s.pedir('', { chave: `outra-1.${CHAVE}` })).pontos, []);
  assert.equal((await s.pedir('/pontos/1', { chave: `outra-1.${CHAVE}` })).status, 404);
  assert.ok(!JSON.stringify(await s.pedir('')).includes('hash'));
});

test('sem ligar um celular ninguem envia; o celular antigo para de enviar quando o novo assume', async () => {
  const s = ligar();
  assert.equal((await s.enviar(1, [])).erro, 'aparelho');
  assert.equal((await s.assumir(A)).status, 200);
  assert.equal((await s.enviar(1, [muda('clientes', 'r', { nome: 'Rosa' })])).status, 200);
  // o novo precisa dizer de quem esta tomando o lugar
  const nao = await s.assumir(B); assert.deepEqual([nao.status, nao.aparelho, nao.aparelhoNome], [409, A, 'Celular']);
  assert.equal((await s.assumir(A)).numero, 1);
  // o antigo enviou uma venda depois que o novo baixou: precisa baixar de novo, senao ela se perde
  const visto = (await s.pedir('')).seq;
  await s.enviar(2, [muda('operacoes', 'venda')]);
  const tarde = await s.assumir(B, A, visto); assert.deepEqual([tarde.status, tarde.erro, tarde.seq], [409, 'mudou', 2]);
  assert.equal((await s.assumir(B, A)).numero, 2);
  assert.equal((await s.assumir(B, A)).numero, 2);
  const velho = await s.enviar(3, [{ tipo: 'clientes', id: 'r', dados: null }]);
  assert.deepEqual([velho.status, velho.erro], [409, 'aparelho']);
  assert.deepEqual(await s.baixar(await s.ultimo()), { 'clientes/r': { id: 'r', nome: 'Rosa' }, 'operacoes/venda': { id: 'venda' } });
  assert.equal((await s.enviar(3, [muda('clientes', 'j')], { aparelho: B })).status, 200);
  // de volta ao primeiro: o que ficou preso na rede continua atrasado
  await s.assumir(A, B);
  assert.equal((await s.enviar(3, [{ tipo: 'clientes', id: 'r', dados: null }])).erro, 'numero');
});

test('envio repetido nao conta duas vezes; atrasado nao passa por cima do novo', async () => {
  const s = ligar(); await s.assumir(A);
  const um = [muda('produtos', 'p', { qtd: 5 })];
  assert.equal((await s.enviar(1, um)).ok, true);
  assert.equal((await s.enviar(1, um)).ok, true);
  assert.equal(s.sql.prepare('SELECT COUNT(*) AS n FROM envios').get().n, 1);
  const outro = await s.enviar(1, [muda('produtos', 'p', { qtd: 9 })]);
  assert.deepEqual([outro.status, outro.erro, outro.numero], [409, 'numero', 1]);
  await s.enviar(3, [muda('produtos', 'p', { qtd: 3 })]);
  assert.equal((await s.enviar(2, [muda('produtos', 'p', { qtd: 4 })])).status, 409);
  assert.equal((await s.baixar(await s.ultimo()))['produtos/p'].qtd, 3);
});

test('o que nao serve e recusado inteiro, dizendo qual registro', async () => {
  const s = ligar(); await s.assumir(A);
  const ruins = [{ tipo: 'lojas', id: 'x', dados: {} }, { tipo: 'config', id: 'loja', dados: { chave: 'x' } }, { tipo: 'produtos', id: 'p', dados: { id: 'q' } }, { tipo: 'produtos', id: 'p' }, { tipo: 'produtos', id: '', dados: null },
    { tipo: 'fotos', id: 'p', dados: { hash: 'x' } }, { tipo: 'produtos', id: 'p', dados: [] }, muda('produtos', 'ok')];
  for (const m of ruins) assert.equal((await s.enviar(1, [muda('produtos', 'ok'), m])).status, 400, JSON.stringify(m));
  const g = await s.enviar(1, [muda('operacoes', 'g', { x: 'x'.repeat(400001) })]); assert.deepEqual([g.status, g.erro, g.tipo, g.id], [400, 'grande', 'operacoes', 'g']);
  assert.equal((await s.enviar(1, Array.from({ length: 101 }, (_, i) => muda('produtos', 'p' + i)))).status, 400);
  const gordo = (id) => muda('operacoes', id, { x: 'x'.repeat(100000) });
  assert.equal((await s.enviar(1, [gordo('a'), gordo('b')])).status, 413);
  assert.equal((await s.enviar(1, [], { lixo: 'x'.repeat(900000) })).status, 413);
  for (const extra of [{ numero: 0 }, { numero: '1' }, { completo: 1 }, { aparelho: 'x' }]) assert.equal((await s.enviar(1, [], extra)).status, 400);
  assert.equal(s.sql.prepare('SELECT COUNT(*) AS n FROM registros').get().n, 0);
  assert.equal((await s.enviar(1, [muda('operacoes', 'grande', { x: 'x'.repeat(399000) })])).status, 200);
  assert.equal((await s.enviar(2, [{ tipo: 'operacoes', id: 'grande', dados: null }, muda('clientes', "d'Avila \"<b>\" ç 😀 \\", { nome: "Lia \"<b>\" d'Avila \\ \u0000 \ud83d 😀" }), { tipo: 'config', id: 'tipos', dados: ['Bolsas'] }])).status, 200);
  const t = await s.baixar(2);
  assert.equal(t["clientes/d'Avila \"<b>\" ç 😀 \\"].nome, "Lia \"<b>\" d'Avila \\ \u0000 \ud83d 😀");
  assert.deepEqual(t['config/tipos'], ['Bolsas']);
});

test('primeiro envio em partes: so da para recuperar quando chega a ultima', async () => {
  const s = ligar(); await s.assumir(A);
  await s.enviar(1, Array.from({ length: 100 }, (_, i) => muda('produtos', 'p' + i)), { completo: false });
  assert.deepEqual((await s.pedir('')).pontos, []);
  await s.enviar(2, [muda('clientes', 'r')]);
  assert.equal((await s.pedir('/pontos/1')).status, 404);
  assert.equal(Object.keys(await s.baixar(await s.ultimo())).length, 101);
});

test('volta a um dia anterior: venda errada, produto apagado e recriado', async () => {
  const s = ligar(); await s.assumir(A);
  await s.enviar(1, [muda('produtos', 'a', { qtd: 5 }), muda('produtos', 'b', { qtd: 1 })]);
  await s.enviar(2, [muda('produtos', 'a', { qtd: 4 }), muda('operacoes', 'o')]);
  await s.enviar(3, [{ tipo: 'produtos', id: 'a', dados: null }]);
  await s.enviar(4, [muda('produtos', 'a', { qtd: 9 })]);
  assert.deepEqual(await s.baixar(1), { 'produtos/a': { id: 'a', qtd: 5 }, 'produtos/b': { id: 'b', qtd: 1 } });
  assert.equal((await s.baixar(2))['produtos/a'].qtd, 4);
  assert.equal('produtos/a' in await s.baixar(3), false);
  assert.equal((await s.baixar(4))['produtos/a'].qtd, 9);
  // um ponto por dia, no horario de Brasilia
  s.sql.exec("UPDATE envios SET quando = CASE seq WHEN 1 THEN '2026-12-27T12:00:00.000Z' WHEN 2 THEN '2026-12-28T02:59:00.000Z' WHEN 3 THEN '2026-12-28T03:01:00.000Z' ELSE '2026-12-28T20:00:00.000Z' END");
  assert.deepEqual((await s.pedir('')).pontos.map((p) => p.seq), [4, 2]);
});

test('depois de 30 dias esquece o antigo, mas sempre sobra de onde recuperar', async () => {
  const s = ligar(); await s.assumir(A);
  const foto = new Uint8Array([0xff, 0xd8, 0xff, 1]), h = sha(foto);
  await s.enviar(1, [muda('produtos', 'a', { qtd: 5 }), muda('produtos', 'b'), { tipo: 'fotos', id: 'a', dados: { hash: h } }]);
  await s.pedir('/imagens/' + h, { metodo: 'PUT', corpo: foto });
  await s.enviar(2, [muda('produtos', 'a', { qtd: 4 }), { tipo: 'fotos', id: 'a', dados: null }]);
  await s.enviar(3, [{ tipo: 'produtos', id: 'b', dados: null }], { completo: false });
  await limpar(s.bd); assert.equal((await s.pedir('/imagens/' + h)).status, 200);
  const dias = (n) => new Date(Date.now() + n * 864e5);
  await limpar(s.bd, dias(DIAS - 1)); assert.equal((await s.baixar(1))['produtos/a'].qtd, 5); assert.equal((await s.pedir('/imagens/' + h)).status, 200);
  // o celular parou de enviar: o ultimo completo fica, com o que valia nele
  await limpar(s.bd, dias(DIAS + 60));
  assert.equal((await s.pedir('/pontos/1')).status, 404);
  assert.deepEqual(await s.baixar(2), { 'produtos/a': { id: 'a', qtd: 4 }, 'produtos/b': { id: 'b' } });
  assert.equal((await s.pedir('/imagens/' + h)).status, 404);
});

test('fotos: o servidor pede as que faltam, confere e devolve', async () => {
  const s = ligar(); await s.assumir(A);
  const foto = new Uint8Array([0xff, 0xd8, 0xff, 7, 7]), h = sha(foto);
  assert.deepEqual((await s.enviar(1, [{ tipo: 'fotos', id: 'a', dados: { hash: h } }, { tipo: 'fotos', id: 'b', dados: { hash: h } }])).faltam, [h]);
  assert.equal((await s.pedir('/imagens/' + sha('x'), { metodo: 'PUT', corpo: foto })).status, 400);
  assert.equal((await s.pedir('/imagens/' + sha('texto'), { metodo: 'PUT', corpo: new TextEncoder().encode('texto') })).status, 400);
  // a internet caiu antes da foto: o proximo envio lembra
  assert.deepEqual((await s.enviar(2, [])).faltam, [h]);
  assert.equal((await s.pedir('/imagens/' + h, { metodo: 'PUT', corpo: foto })).status, 200);
  assert.deepEqual((await s.enviar(3, [])).faltam, []);
  assert.deepEqual((await s.pedir('/imagens/' + h)).bytes, foto);
  assert.equal((await s.pedir('/imagens/' + h, { chave: `outra-1.${CHAVE}` })).status, 404);
});

test('resumos: o celular acha o que esta diferente e acerta', async () => {
  const s = ligar(); await s.assumir(A);
  await s.enviar(1, [muda('produtos', 'a', { qtd: 5 }), muda('produtos', 'sobra')]);
  const la = await s.pedir('/resumos');
  assert.deepEqual(la, { status: 200, registros: [{ tipo: 'produtos', id: 'a', hash: sha(JSON.stringify({ id: 'a', qtd: 5 })) }, { tipo: 'produtos', id: 'sobra', hash: sha(JSON.stringify({ id: 'sobra' })) }], depois: null });
  await s.enviar(2, [{ tipo: 'produtos', id: 'sobra', dados: null }]);
  assert.deepEqual((await s.pedir('/resumos')).registros.map((r) => r.id), ['a']);
});

test('dias de uso com internet ruim: o servidor termina igual ao celular, em todos os pontos', async () => {
  let semente = 7; const sorte = (n) => { semente = (semente * 48271) % 2147483647; return semente % n; };
  const s = ligar(); await s.assumir(A);
  const aqui = new Map(), pendente = new Map(), fotografias = new Map(), atrasados = [];
  let numero = 0;
  const TIPOS = ['produtos', 'clientes', 'operacoes', 'pedidos'];
  for (let passo = 0; passo < 600; passo++) {
    // ela usa o app, com ou sem internet
    for (let k = sorte(4); k >= 0; k--) {
      const tipo = TIPOS[sorte(4)], id = 'x' + sorte(25), chave = tipo + '/' + id, dados = sorte(5) ? { id, v: passo * 10 + k } : null;
      if (dados) aqui.set(chave, dados); else aqui.delete(chave);
      pendente.set(chave, { tipo, id, dados });
    }
    if (sorte(3)) continue; // sem internet
    const corpo = { aparelho: A, numero: ++numero, completo: true, mudancas: [...pendente.values()] }, put = (c) => s.pedir('/envio', { metodo: 'PUT', corpo: c });
    const caso = sorte(4);
    if (caso === 0) { atrasados.push(corpo); continue; }      // ficou preso na rede: chega bem depois
    const r = await put(corpo); assert.equal(r.status, 200);
    fotografias.set(s.sql.prepare('SELECT seq FROM copias WHERE id = ?').get('joana-1').seq, Object.fromEntries(aqui));
    if (caso === 1) continue;                                  // chegou, mas a resposta se perdeu: o celular guarda e manda de novo
    if (caso === 2) assert.equal((await put(corpo)).status, 200);
    pendente.clear();
    if (atrasados.length) assert.equal((await put(atrasados.pop())).erro, 'numero');
  }
  assert.ok(fotografias.size > 80);
  for (const [seq, tudo] of fotografias) assert.deepEqual(await s.baixar(seq), Object.fromEntries(Object.entries(tudo).sort(([a], [b]) => (a < b ? -1 : 1))));
});

test('antes de uma troca grande, o que valia continua na lista, mesmo no mesmo dia', async () => {
  const s = ligar(); await s.assumir(A);
  await s.enviar(1, [muda('clientes', 'r')]); await s.enviar(2, [muda('operacoes', 'hoje')]);
  await s.assumir(B, A);
  await s.enviar(3, [], { aparelho: B, completo: false, guardar: true });
  await s.enviar(4, [{ tipo: 'operacoes', id: 'hoje', dados: null }], { aparelho: B });
  assert.deepEqual((await s.pedir('')).pontos.map((p) => p.seq), [4, 2]);
  assert.ok((await s.baixar(2))['operacoes/hoje']);
  // recusado nao marca nada
  await s.enviar(5, [], { completo: false, guardar: true });
  assert.deepEqual((await s.pedir('')).pontos.map((p) => p.seq), [4, 2]);
  assert.equal((await s.enviar(5, [], { aparelho: B, guardar: 1 })).status, 400);
});

test('primeiro envio pela metade: da para trazer o que chegou, so enquanto nao ha um completo', async () => {
  const s = ligar(); assert.equal((await s.pedir('')).parcial, null); await s.assumir(A);
  await s.enviar(1, [muda('clientes', 'r')], { completo: false });
  const { pontos, parcial } = await s.pedir(''); assert.deepEqual([pontos, parcial.seq], [[], 1]);
  assert.deepEqual(await s.baixar(1), { 'clientes/r': { id: 'r' } });
  await s.enviar(2, []); assert.equal((await s.pedir('')).parcial, null); assert.equal((await s.pedir('/pontos/1')).status, 404);
});

test('o resumo do ultimo envio deixa o celular reconhecer o que saiu dele', async () => {
  const s = ligar(); await s.assumir(A); assert.equal((await s.pedir('')).resumo, null);
  await s.enviar(1, []); assert.equal((await s.pedir('')).resumo, sha(JSON.stringify({ aparelho: A, numero: 1, completo: true, mudancas: [] })));
  await s.assumir(B, A); assert.equal((await s.pedir('')).resumo, null);
});
