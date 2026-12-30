import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, copyFileSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ligarServidor, SLUG } from './servidor-local.mjs';
import { copiaECola, crc16 } from '../servidor/src/pix.js';
import { vigiar } from '../servidor/src/pagamento.js';
import { qr, qrSvg } from '../servidor/loja/a/qr.js';

const PIX = { chave: '12345678909', nome: 'Joana da Silva', cidade: 'Sao Paulo' };
const VITRINE = { nome: 'Loja da Joana', vendedora: 'Joana', whatsapp: '11900001234', aberta: true, pagarOnline: true, pix: PIX, itens: [{ t: 'p', id: 'a', nome: 'A', preco: 7300 }], livre: { a: 9 } };

/** Os campos ID+tamanho+valor do BR Code, em ordem. */
function campos(t) {
  const l = [];
  for (let i = 0; i < t.length;) { const n = Number(t.slice(i + 2, i + 4)); l.push([t.slice(i, i + 2), t.slice(i + 4, i + 4 + n)]); i += 4 + n; }
  return Object.fromEntries(l);
}

async function cena({ pagamento = true, vitrine = {} } = {}) {
  const s = ligarServidor({ pagamento });
  s.ler = async (c, o) => { const r = await s.pedir(c, o); return { status: r.status, ...await r.json() }; };
  s.publicar = (muda = {}) => s.ler('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, ...muda } });
  assert.equal((await s.publicar(vitrine)).status, 200);
  s.id = (await s.ler(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', corpo: { chave: 'c'.repeat(32), nome: 'Ana', telefone: '11900001111', entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'a', qtd: 3, preco: 7300 }] } })).id;
  s.mudar = (estado, extra = {}, q = [3]) => s.ler(`/v1/minha/pedidos/${s.id}`, { metodo: 'PUT', chave: true, corpo: { estado, aprovadas: q, ...extra } });
  s.pg = async () => (await s.ler('/v1/acompanhar/' + s.id)).pagamento;
  s.pix = () => s.ler(`/v1/acompanhar/${s.id}/pix`, { metodo: 'POST', corpo: { email: 'ana@exemplo.com' } });
  s.cartao = () => s.ler(`/v1/acompanhar/${s.id}/cartao`, { metodo: 'POST', corpo: {} });
  return s;
}

test('CRC do Pix: vetor conhecido e sempre 4 letras', () => {
  assert.equal(crc16('123456789'), '29B1');
  assert.equal(crc16(''), 'FFFF');
  for (let i = 0; i < 200; i++) assert.match(crc16(String(i)), /^[0-9A-F]{4}$/);
});

test('copia e cola: campos do BR Code na ordem, com valor e CRC certos', () => {
  const t = copiaECola(PIX, 21900, 1001);
  assert.equal(t.slice(0, -4), '00020126330014br.gov.bcb.pix0111123456789095204000053039865406219.005802BR5914Joana da Silva6009Sao Paulo62140510PEDIDO10016304');
  assert.equal(t.slice(-4), crc16(t.slice(0, -4)));
  assert.equal(campos(copiaECola(PIX, 5, 1001))['54'], '0.05');
  // a chave mais comprida cabe no campo 26
  const longa = `${'a'.repeat(65)}@exemplo.com`, c = campos(copiaECola({ ...PIX, chave: longa }, 100, 1001));
  assert.equal(longa.length, 77);
  assert.deepEqual(campos(c['26']), { '00': 'br.gov.bcb.pix', '01': longa });
});

test('a vitrine guarda a chave so nos formatos aceitos; a dona le, o publico nao', async () => {
  const s = await cena();
  const boas = ['12345678909', '12345678000195', '+5511900001234', '+551130000000', 'joana.silva+loja@exemplo.com.br', '123e4567-e89b-12d3-a456-426614174000'];
  for (const chave of boas) {
    assert.equal((await s.publicar({ pix: { ...PIX, chave, sobra: 'x' } })).status, 200, chave);
    assert.deepEqual((await s.ler('/v1/minha', { chave: true })).pix, { ...PIX, chave });
  }
  const ruins = ['', '123.456.789-09', '123456789', '5511900001234', '+5501900001234', '+1 555', 'Joana@exemplo.com', 'joana@exemplo', 'joána@exemplo.com', `${'a'.repeat(66)}@exemplo.com`, '123E4567-E89B-12D3-A456-426614174000', 12345678909, null];
  const maus = [...ruins.map((chave) => ({ ...PIX, chave })), { ...PIX, nome: '' }, { ...PIX, nome: '  ' }, { ...PIX, nome: 'a'.repeat(26) }, { ...PIX, nome: 'João' }, { ...PIX, cidade: 'a'.repeat(16) }, { ...PIX, cidade: 'Sao\nPaulo' }, { ...PIX, cidade: undefined }];
  for (const pix of maus) assert.deepEqual(await s.publicar({ pix }), { status: 400, erro: 'pix' }, JSON.stringify(pix));
  assert.equal((await s.publicar({ pix: 'x' })).status, 400);
  const publico = await (await s.pedir('/v1/lojas/' + SLUG)).text();
  assert.equal(JSON.parse(publico).pixDireto, true);
  assert.ok(!publico.includes('123e4567') && !publico.includes('Sao Paulo'));
  assert.ok(!(await (await s.pedir('/' + SLUG)).text()).includes('123e4567'));
  assert.equal((await s.pedir('/v1/minha')).status, 401);
  for (const pix of [null, undefined]) {
    assert.equal((await s.publicar({ pix })).status, 200);
    assert.equal((await s.ler('/v1/minha', { chave: true })).pix, null);
    assert.equal((await s.ler('/v1/lojas/' + SLUG)).pixDireto, false);
  }
});

test('o copia e cola so sai com o pedido aprovado, no valor aprovado, sem precisar do Mercado Pago', async () => {
  const s = await cena({ pagamento: false });
  assert.equal((await s.pg()).direto, null);
  await s.mudar('aprovado', {}, [2]);
  const p = await s.pg();
  assert.deepEqual([p.ligado, p.estado, p.valor], [false, 'nenhum', 0]);
  assert.deepEqual(p.direto, { copiaECola: copiaECola(PIX, 14600, 1001), valor: 14600, nome: PIX.nome });
  assert.equal(campos(p.direto.copiaECola)['54'], '146.00');
  await s.mudar('aprovado', {}, [0]);
  assert.equal((await s.pg()).direto, null);
  for (const estado of ['entregue', 'recusado', 'cancelado', 'novo']) { await s.mudar(estado); assert.equal((await s.pg()).direto, null, estado); }
  await s.mudar('aprovado');
  await s.publicar({ pix: null });
  assert.equal((await s.pg()).direto, null);
});

test('recebido direto: aparece pago, nao cobra de novo, fecha as cobrancas e volta para o app', async () => {
  // o Pix do Mercado Pago nasce antes da chave; com a chave nao nasce mais
  const s = await cena({ vitrine: { pix: null } });
  await s.mudar('aprovado');
  assert.equal((await s.pix()).status, 200);
  const c = s.cobranca(s.id, 'pix');
  await s.publicar();
  assert.equal((await s.mudar('aprovado', { pagoDireto: 21900 })).status, 200);
  assert.equal(s.cobranca(s.id, 'pix').estado, 'encerrada');
  assert.equal(s.mp.orders.get(c.recurso).status, 'canceled');
  assert.deepEqual(await s.pg(), { ligado: true, direto: null, estado: 'pago', forma: 'pix', valor: 21900 });
  assert.deepEqual(await s.pix(), { status: 409, erro: 'pago' });
  assert.deepEqual(await s.cartao(), { status: 409, erro: 'pago' });
  assert.equal((await s.ler('/v1/minha/pedidos?depois=0', { chave: true })).pedidos[0].pagoDireto, 21900);
  // entregue continua pago; sem o campo, volta a zero (ela desfez)
  await s.mudar('entregue', { pagoDireto: 21900 });
  assert.equal((await s.pg()).estado, 'pago');
  await s.mudar('aprovado');
  assert.equal((await s.ler('/v1/minha/pedidos?depois=0', { chave: true })).pedidos[0].pagoDireto, 0);
  const p = await s.pg();
  assert.deepEqual([p.estado, p.direto.valor], ['nenhum', 21900]);
});

test('recebido direto soma com o Mercado Pago; contestado continua na frente; dinheiro la esconde o copia e cola', async () => {
  const s = await cena();
  await s.mudar('aprovado');
  await s.pagar(s.id, 'cartao');
  assert.equal((await s.pg()).direto, null);
  await s.mudar('aprovado', { pagoDireto: 1000 });
  let p = await s.pg();
  assert.deepEqual([p.estado, p.forma, p.valor], ['pago', 'pix', 22900]);
  const [pago] = s.mp.pagamentos.values();
  Object.assign(pago, { status: 'charged_back', date_last_updated: s.mp.agora() });
  await s.avisar('payment', pago.id);
  p = await s.pg();
  assert.deepEqual([p.estado, p.direto], ['contestado', null]);
});

test('pagamento menor que o total e cartao em analise tambem escondem o copia e cola', async () => {
  const s = await cena();
  await s.mudar('aprovado');
  assert.equal((await s.cartao()).status, 200);
  const x = s.mp.pagarCartao(s.cobranca(s.id, 'cartao').id, 219, { status: 'in_process', status_detail: 'pending_review_manual', date_approved: null });
  await s.avisar('payment', x.id);
  assert.equal((await s.pg()).direto, null);
  Object.assign(x, { status: 'rejected', date_last_updated: s.mp.agora() });
  await s.avisar('payment', x.id);
  assert.ok((await s.pg()).direto);
  await s.avisar('payment', s.mp.pagarCartao(s.cobranca(s.id, 'cartao').id, 1).id);
  const p = await s.pg();
  assert.deepEqual([p.estado === 'pago', p.direto], [false, null]);
});

test('pagoDireto: so inteiro de 0 a 1e9; a rotina fecha o que o Mercado Pago nao deixou fechar', async () => {
  const s = await cena({ vitrine: { pix: null } });
  await s.mudar('aprovado');
  for (const n of [-1, 1.5, '10', 1e9 + 1]) assert.equal((await s.mudar('aprovado', { pagoDireto: n })).status, 400, String(n));
  assert.equal((await s.pix()).status, 200);
  s.mp.recusaCancelar = true;
  await s.mudar('aprovado', { pagoDireto: 21900 });
  assert.equal(s.cobranca(s.id, 'pix').estado, 'aberta');
  assert.equal((await s.pg()).estado, 'pago');
  s.mp.recusaCancelar = false;
  await vigiar(s.env, new Date(Date.now() + 60000));
  assert.equal(s.cobranca(s.id, 'pix').estado, 'encerrada');
});

test('com a chave cadastrada o Mercado Pago nao cria Pix novo; o cartao continua', async () => {
  const s = await cena();
  await s.mudar('aprovado');
  assert.deepEqual(await s.pix(), { status: 409, erro: 'estado' });
  assert.equal(s.cobranca(s.id, 'pix'), undefined);
  assert.equal((await s.cartao()).status, 200);
});

test('Pix do Mercado Pago aberto e encerrado quando ela abre o acompanhamento, mesmo recem criado', async () => {
  const s = await cena({ vitrine: { pix: null } });
  await s.mudar('aprovado');
  assert.equal((await s.pix()).status, 200);
  const c = s.cobranca(s.id, 'pix');
  assert.equal((await s.pg()).estado, 'esperando');
  assert.equal(s.cobranca(s.id, 'pix').estado, 'aberta');
  // cria outro, para nunca ter sido conferido
  s.sql.exec("UPDATE cobrancas SET conferida = criada");
  await s.publicar();
  const p = await s.pg();
  assert.deepEqual([p.estado, !!p.direto], ['nenhum', true]);
  assert.equal(s.cobranca(s.id, 'pix').estado, 'encerrada');
  assert.equal(s.mp.orders.get(c.recurso).status, 'canceled');
});

test('a rotina tambem encerra; se ja tinha sido paga, o dinheiro fica registrado', async () => {
  for (const paga of [false, true]) {
    const s = await cena({ vitrine: { pix: null } });
    await s.mudar('aprovado');
    await s.pix();
    const o = s.mp.orders.get(s.cobranca(s.id, 'pix').recurso);
    if (paga) s.mp.pagarOrder(o);
    await s.publicar();
    await vigiar(s.env, new Date(Date.now() + 60000));
    assert.equal(s.cobranca(s.id, 'pix').estado, 'encerrada');
    assert.equal(o.status, paga ? 'processed' : 'canceled');
    const p = await s.pg();
    assert.deepEqual([p.estado, !!p.direto], paga ? ['pago', false] : ['nenhum', true]);
  }
});

test('devolvido no Mercado Pago: o Pix direto volta a valer', async () => {
  const s = await cena();
  await s.mudar('aprovado');
  await s.pagar(s.id, 'cartao');
  await s.devolver(s.id);
  const p = await s.pg();
  assert.deepEqual([p.estado, p.direto?.valor], ['devolvido', 21900]);
});

test('os dois scripts de criar: nada fica pela metade', () => {
  for (const [pasta, nome, txt, sql, args] of [['servidor', 'criar-loja.mjs', 'codigo-de-ligacao.txt', 'criar-loja.sql', ['joana', 'Loja', 'Joana']], ['servidor-backup', 'criar-backup.mjs', 'codigo-do-backup.txt', 'criar-backup.sql', ['joana', 'Joana']]]) {
    // copia fora do repo: os arquivos com o codigo nao podem ficar na pasta
    const d = mkdtempSync(join(tmpdir(), 'criar-'));
    try {
      copyFileSync(new URL(`../${pasta}/${nome}`, import.meta.url), join(d, nome));
      const rodar = () => spawnSync(process.execPath, [join(d, nome), 'https://loja.teste', ...args], { encoding: 'utf8' });
      for (const [sobrou, falta] of [[sql, txt], [txt, sql]]) {
        writeFileSync(join(d, sobrou), 'velho');
        const r = rodar();
        assert.equal(r.status, 1);
        assert.match(r.stderr, new RegExp(`^Nada foi feito\\. Ja existe na pasta ${pasta}: ${sobrou.replace('.', '\\.')}\\.`));
        assert.equal(existsSync(join(d, falta)), false, `${nome}: gravou ${falta}`);
        assert.equal(readFileSync(join(d, sobrou), 'utf8'), 'velho');
        rmSync(join(d, sobrou));
      }
      assert.equal(rodar().status, 0);
      assert.ok(existsSync(join(d, txt)) && existsSync(join(d, sql)));
      // o codigo e gravado antes: banco sem codigo nao serve para nada
      const fonte = readFileSync(join(d, nome), 'utf8');
      assert.ok(fonte.indexOf(`writeFileSync(aqui('${txt}')`) < fonte.indexOf(`writeFileSync(aqui('${sql}')`));
    } finally { rmSync(d, { recursive: true, force: true }); }
  }
});

test('codigo novo: o UPDATE troca so a chave; o link e os pedidos ficam', async () => {
  const s = await cena(), nova = 'ef'.repeat(32);
  s.sql.exec(`UPDATE lojas SET chave_hash = '${createHash('sha256').update(nova).digest('hex')}' WHERE slug = '${SLUG}';`);
  assert.equal((await s.pedir('/v1/minha', { chave: true })).status, 401);
  const r = await s.ler('/v1/minha', { chave: `${SLUG}.${nova}` });
  assert.deepEqual([r.status, r.pix], [200, PIX]);
  assert.equal((await s.ler('/v1/minha/pedidos?depois=0', { chave: `${SLUG}.${nova}` })).pedidos.length, 1);
  assert.equal((await s.ler('/v1/lojas/' + SLUG)).itens.length, 1);
});

// Os desenhos abaixo foram conferidos fora do repo: iguais modulo a modulo aos da biblioteca python-qrcode e lidos pelo zxing.
test('QR: desenho conferido nao muda, cabe o copia e cola e recusa texto grande demais', () => {
  const resumo = (t) => [qr(t).length, createHash('sha256').update(qr(t).map((l) => l.join('')).join('\n')).digest('hex').slice(0, 16)];
  assert.deepEqual(resumo('123456789'), [21, 'e45e2d38f015fc0c']);
  assert.deepEqual(resumo(copiaECola(PIX, 21900, 1001)), [49, '6d765928ee99c06e']);
  assert.deepEqual(resumo('x'.repeat(300)), [69, 'a6c4c99a50e77d18']);
  // o maior copia e cola possivel cabe
  assert.ok(qr(copiaECola({ chave: `${'a'.repeat(65)}@exemplo.com`, nome: 'J'.repeat(25), cidade: 'C'.repeat(15) }, 1e9, 999999999)).length <= 77);
  assert.equal(qr('x'.repeat(412)).length, 77);
  assert.throws(() => qr('x'.repeat(413)), /grande demais/);
});

test('QR em SVG: margem de 4 modulos, preto no branco, um retangulo por modulo preto', () => {
  const m = qr('Joana'), n = m.length + 8, svg = qrSvg('Joana', 'Codigo');
  assert.ok(svg.includes(`viewBox="0 0 ${n} ${n}"`) && svg.includes(`fill="#fff" d="M0 0h${n}v${n}H0z"`) && svg.includes('aria-label="Codigo"'));
  const pintado = m.map((l) => l.map(() => 0));
  for (const [, x, y, w] of svg.split('fill="#000"')[1].matchAll(/M(\d+) (\d+)h(\d+)v1/g)) for (let i = 0; i < Number(w); i++) pintado[y - 4][Number(x) - 4 + i]++;
  assert.deepEqual(pintado, m);
});
