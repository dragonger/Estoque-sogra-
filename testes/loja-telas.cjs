// As telas da loja num navegador de verdade, com o servidor rodando dentro do Node (sem portas).
// NODE_PATH=<onde esta o playwright> CHROME=<chrome> node testes/loja-telas.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const FOTOS = path.join(os.tmpdir(), 'loja-telas');
const BASE = 'https://loja.teste';

/** Um PNG de duas cores, feito na hora, para fazer as vezes da foto de um produto. */
function png(lado = 64) {
  const crc = (b) => { let c, x = 0xffffffff; for (const v of b) { c = (x ^ v) & 0xff; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; x = c ^ (x >>> 8); } return (x ^ 0xffffffff) >>> 0; };
  const bloco = (tipo, dados) => { const t = Buffer.concat([Buffer.from(tipo), dados]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(dados.length); c.writeUInt32BE(crc(t)); return Buffer.concat([n, t, c]); };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(lado, 0); cab.writeUInt32BE(lado, 4); cab[8] = 8; cab[9] = 2;
  const linhas = [];
  for (let y = 0; y < lado; y++) { const l = Buffer.alloc(1 + lado * 3); for (let x = 0; x < lado; x++) l.set((x + y) < lado ? [40, 90, 70] : [230, 190, 120], 1 + x * 3); linhas.push(l); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cab), bloco('IDAT', zlib.deflateSync(Buffer.concat(linhas))), bloco('IEND', Buffer.alloc(0))]);
}
const FOTO = png(), HASH = crypto.createHash('sha256').update(FOTO).digest('hex'), SEM_ARQUIVO = 'f'.repeat(64);
const NOME_MAU = '<img src=x onerror="window.pwned=1"> "Creme" & <b>noite</b>';

const P = (id, nome, tipo, desenho, preco, extra = {}) => ({ t: 'p', id, nome, marca: 'Avon', tipo, desenho, preco, foto: null, ...extra });
const PRODUTOS = [
  P('p1', 'Brinco argola pequena', 'Semijoias', 'brinco', 5990),
  P('p2', 'Colar coração', 'Semijoias', 'colar', 8990),
  P('p3', 'Creme para mãos', 'Cremes', 'creme', 2590),
  P('p4', 'Batom vermelho', 'Maquiagem', 'batom', 1990, { foto: SEM_ARQUIVO }),
  P('p5', 'Kaiak Masculino 100ml', 'Perfumes', 'perfume', 14990),
  P('p6', 'Perfume com foto', 'Perfumes', 'perfume', 18990, { foto: HASH }),
  P('p7', NOME_MAU, 'Cremes', 'creme', 3000),
];
const KIT = { t: 'k', id: 'k1', nome: 'Kit Dia das Mães', marca: '', tipo: '', desenho: '', foto: null, preco: 21900, itens: [{ id: 'p5', nome: 'Kaiak Masculino 100ml', marca: 'Natura', tipo: 'Perfumes', desenho: 'perfume', foto: null, qtd: 1 }, { id: 'p3', nome: 'Creme para mãos', marca: 'Avon', tipo: 'Cremes', desenho: 'creme', foto: HASH, qtd: 2 }] };
const LIVRE = { p1: 1, p2: 6, p3: 10, p4: 2, p5: 3, p6: 3, p7: 8 };
const VITRINE = { nome: 'Loja da Joana', vendedora: 'Joana', whatsapp: '11900001234', aberta: true, pagarOnline: true, itens: [...PRODUTOS, KIT], livre: LIVRE };

(async () => {
  const { ligarServidor, SLUG } = await import(pathToFileURL(path.join(__dirname, 'servidor-local.mjs')).href);
  fs.mkdirSync(FOTOS, { recursive: true });
  const navegador = await chromium.launch({ executablePath: process.env.CHROME });
  const problemas = [];   // erros de console e de pagina, fora os avisos de resposta 4xx/5xx que os testes provocam

  async function cena({ largura = 390, altura = 780, letra = 0 } = {}) {
    const s = ligarServidor({ pagamento: true });
    s.publicar = async (muda = {}) => assert.equal((await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, ...muda } })).status, 200);
    await s.publicar();
    assert.equal((await s.pedir(`/v1/minha/fotos/${HASH}`, { metodo: 'PUT', chave: true, corpo: new Uint8Array(FOTO) })).status, 200);
    s.pedidos = async () => (await (await s.pedir('/v1/minha/pedidos?depois=0', { chave: true })).json()).pedidos;
    s.decidir = async (id, estado, aprovadas, extra = {}) => assert.equal((await s.pedir(`/v1/minha/pedidos/${id}`, { metodo: 'PUT', chave: true, corpo: { estado, aprovadas, ...extra } })).status, 200);

    const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, locale: 'pt-BR', reducedMotion: 'reduce' });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
    if (letra) await ctx.addInitScript((n) => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = n + 'px'; }), letra);
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    await page.clock.install();
    s.fora = []; s.chamadas = []; s.intercepta = null; s.respostas = [];
    page.on('console', (m) => { if (m.type() === 'error') { if (m.text().startsWith('Failed to load resource')) s.respostas.push(m.text()); else problemas.push(m.text()); } });
    page.on('pageerror', (e) => problemas.push(String(e)));
    await ctx.route('**/*', async (rota) => {
      const req = rota.request(), url = new URL(req.url());
      if (url.origin !== BASE) { s.fora.push(req.url()); return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>fora</title>' }); }
      const chamada = `${req.method()} ${url.pathname}`;
      s.chamadas.push(chamada);
      const passar = async () => {
        const r = await s.fetch(new Request(req.url(), { method: req.method(), headers: { ...req.headers(), 'cf-connecting-ip': '1.1.1.1' }, body: req.postDataBuffer() ?? undefined }));
        return { status: r.status, headers: Object.fromEntries(r.headers), body: Buffer.from(await r.arrayBuffer()) };
      };
      if (s.intercepta && await s.intercepta(chamada, rota, passar)) return;
      await rota.fulfill(await passar());
    });
    s.page = page; s.ctx = ctx;
    s.abrir = async (hash = '') => { await page.goto('about:blank'); await page.goto(`${BASE}/${SLUG}${hash ? '#' + hash : ''}`); await page.locator('#tela h1, #tela .grade').first().waitFor(); };
    s.foto = async (nome) => { await page.clock.runFor(100); await page.screenshot({ path: path.join(FOTOS, nome + '.png') }); };
    return s;
  }

  const ve = (page, texto) => page.getByText(texto, { exact: false }).first().waitFor();
  const bt = (page, nome) => page.getByRole('button', { name: nome }).first();
  const link = (page, nome) => page.getByRole('link', { name: nome }).first();
  const semSobra = async (page, onde) => {
    const r = await page.evaluate(() => {
      const larg = innerWidth, fora = [];
      for (const el of document.querySelectorAll('#app *')) {
        if (el.closest('.tipos, .toldo, .vh, svg, #recado')) continue;
        const c = el.getBoundingClientRect();
        if (c.width && (c.right > larg + 1 || c.left < -1)) fora.push(`${el.tagName}.${el.className} ${Math.round(c.left)}..${Math.round(c.right)}`);
      }
      const rola = ['#tela', '#pe'].filter((q) => { const e = document.querySelector(q); return e && !e.hidden && e.scrollWidth > e.clientWidth + 1; })
        .map((q) => `${q}: ${[...document.querySelectorAll(q + ' *')].filter((e) => e.getBoundingClientRect().right > larg + 1 || e.scrollWidth > e.clientWidth + 1).slice(0, 8).map((e) => `${e.tagName}.${e.getAttribute('class')} ${Math.round(e.getBoundingClientRect().right)} ${e.scrollWidth}/${e.clientWidth}`).join(' | ')}`);
      return [...rola, ...fora.slice(0, 5)];
    });
    assert.deepEqual(r, [], `sobra para o lado em ${onde}`);
  };
  const alvos = async (page, onde) => {
    const r = await page.evaluate(() => [...document.querySelectorAll('#app a[href], #app button, #app input:not([type=radio]), #app textarea, #app label.op')]
      .filter((el) => el.getClientRects().length && !el.closest('.busca input'))
      .map((el) => [el.outerHTML.slice(0, 80), el.getBoundingClientRect()]).filter(([, c]) => c.height < 47.5 || c.width < 47.5).map(([h, c]) => `${h} ${c.width}x${c.height}`));
    assert.deepEqual(r, [], `alvo menor que 48 px em ${onde}`);
  };
  const preencher = async (page, nome = 'Sandra Alves') => {
    await page.getByLabel('Seu nome').fill(nome);
    await page.getByLabel('Seu WhatsApp, com DDD').pressSequentially('11900001111');
    await page.getByRole('radio', { name: /Vou retirar/ }).check();
  };
  const enviar = (page) => bt(page, /Enviar pedido para a Joana/);
  /** Faz um pedido pela tela e devolve o id. */
  async function pedir(s, produto = 'Colar coração') {
    await s.abrir();
    await bt(s.page, `Pôr na sacola: ${produto}`).click();
    await s.abrir('dados');
    await preencher(s.page);
    await enviar(s.page).click();
    await ve(s.page, 'Pedido enviado');
    return (await s.pedidos()).at(-1);
  }

  const testes = [];
  const teste = (nome, fn) => testes.push([nome, fn]);

  teste('compra completa, do link ao acompanhamento', async () => {
    const s = await cena(), { page } = s;
    await s.abrir();
    await ve(page, 'Loja da Joana');
    assert.match(await page.title(), /Loja da Joana/);
    await page.locator('.campo.com-foto').first().waitFor();
    await ve(page, 'Última peça');
    assert.equal(await page.getByText('Só 2', { exact: true }).count(), 1);
    // a foto que nao existe sai e fica o desenho
    await page.locator('a[href="#item/p:p4"]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => !document.querySelector('a[href="#item/p:p4"] img'));
    assert.equal(await page.locator('a[href="#item/p:p4"] .campo > svg').count(), 1);
    await page.locator('#tela').evaluate((e) => { e.scrollTop = 0; });
    await semSobra(page, 'inicio'); await alvos(page, 'inicio');
    await s.foto('01-inicio');

    await page.getByLabel('Buscar peça').fill('colar coracao');
    assert.equal(await page.locator('.grade .item').count(), 1);
    await page.getByLabel('Buscar peça').fill('xyz');
    await ve(page, 'Nada por aqui');
    await bt(page, 'Ver todas as peças').click();
    await bt(page, 'Cremes').click();
    assert.equal(await page.locator('.grade .item').count(), 2);
    await bt(page, 'Tudo').click();

    await link(page, /Kit Dia das Mães/).click();
    await ve(page, 'O que vem no kit');
    await s.foto('02-kit');
    await bt(page, 'Pôr na sacola').click();
    await page.goBack();
    await page.locator('a[href="#item/p:p1"]').click();
    await ve(page, 'Última peça');
    await bt(page, 'Pôr na sacola').click();
    const mais = bt(page, /Pôr mais um: Brinco/);
    assert.equal(await mais.getAttribute('aria-disabled'), 'true');
    await semSobra(page, 'item'); await alvos(page, 'item');
    await s.foto('03-produto');
    await link(page, 'Ver sacola').click();
    await ve(page, 'Sua sacola');
    await ve(page, 'R$ 278,90');
    await semSobra(page, 'sacola'); await alvos(page, 'sacola');
    await s.foto('04-sacola');
    await link(page, 'Continuar').click();
    await ve(page, 'Para quem é o pedido?');
    await enviar(page).click();
    await ve(page, 'Escreva seu nome.');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'nome');
    await s.foto('05-dados-com-erro');
    await preencher(page);
    assert.equal(await page.getByLabel('Seu WhatsApp, com DDD').inputValue(), '(11) 90000-1111');
    await page.getByLabel(/Quer dizer alguma coisa/).fill('É presente');
    await semSobra(page, 'dados'); await alvos(page, 'dados');
    await s.foto('06-dados');
    await enviar(page).click();
    await ve(page, 'Falta a Joana confirmar');
    await ve(page, 'Nada foi pago');
    const [p] = await s.pedidos();
    assert.deepEqual([p.nome, p.telefone, p.entrega, p.obs, p.itens.length], ['Sandra Alves', '11900001111', 'retirar', 'É presente', 2]);
    const zap = new URL(await link(page, 'Avisar a Joana no WhatsApp').getAttribute('href'));
    assert.equal(zap.origin + zap.pathname, 'https://wa.me/5511900001234');
    assert.ok(zap.searchParams.get('text').includes(`pedido ${p.numero}`) && zap.searchParams.get('text').includes(`${BASE}/${SLUG}#pedido/${p.id}`));
    await alvos(page, 'enviado');
    await s.foto('07-enviado');
    assert.equal(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).sacola.length, `loja:${SLUG}`), 0);

    await link(page, 'Acompanhar pedido').click();
    await ve(page, 'Esperando a Joana');
    await semSobra(page, 'pedido'); await alvos(page, 'pedido');
    await s.foto('08-esperando');
    // atualiza sozinho, sem perder o foco
    await link(page, 'Falar com a Joana').focus();
    await s.decidir(p.id, 'aprovado', [1, 0], { reservaAte: '2027-01-07T15:00:00.000Z' });
    await page.clock.runFor(21000);
    await ve(page, 'Parte foi reservada');
    assert.match(await page.evaluate(() => document.activeElement.textContent), /Falar com a Joana/);
    await ve(page, 'Não deu');
    await ve(page, 'Guardado até');
    await s.foto('09-parte-aprovada');
    // aba escondida nao pergunta nada
    await page.evaluate(() => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }));
    const antes = s.chamadas.length;
    await page.clock.runFor(70000);
    assert.equal(s.chamadas.slice(antes).filter((c) => c.includes('/acompanhar/')).length, 0);

    // o link abre em outro aparelho; "meus pedidos" fica neste
    const outro = await cena();
    outro.fetch = s.fetch;
    await outro.abrir('pedido/' + p.id);
    await ve(outro.page, 'Parte foi reservada');
    assert.ok(!(await outro.page.locator('#tela').innerText()).includes('Sandra'));
    await outro.abrir('pedidos');
    await ve(outro.page, 'ainda não fez pedido');
    await outro.ctx.close();

    await page.evaluate(() => { delete document.visibilityState; });
    await s.abrir('pedidos');
    await ve(page, `Pedido ${p.numero}`);
    await ve(page, 'Parte foi reservada');
    await s.foto('10-meus-pedidos');
    await s.abrir();
    await ve(page, 'Parte foi reservada');
    await s.decidir(p.id, 'recusado', [0, 0], { motivo: '<b>A peça</b> acabou.' });
    await s.abrir('pedido/' + p.id);
    await ve(page, 'Não deu desta vez');
    await ve(page, '<b>A peça</b> acabou.');
    await s.foto('11-recusado');
    assert.deepEqual(s.respostas.filter((r) => !r.includes('404')), []);
    await s.ctx.close();
  });

  teste('nome com HTML aparece como texto', async () => {
    const s = await cena(), { page } = s;
    await s.abrir();
    await ve(page, NOME_MAU);
    await bt(page, `Pôr na sacola: ${NOME_MAU}`).click();
    for (const h of ['item/p:p7', 'sacola']) { await s.abrir(h); await ve(page, NOME_MAU); }
    await s.abrir('dados');
    await preencher(page, '"><img src=x onerror=window.pwned=1>');
    await enviar(page).click();
    await ve(page, 'Pedido enviado');
    await link(page, 'Acompanhar pedido').click();
    await ve(page, NOME_MAU);
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.equal(await page.locator('#app img[src="x"]').count(), 0);
    await s.ctx.close();
  });

  teste('acabou enquanto escolhia (falta)', async () => {
    const s = await cena(), { page } = s;
    await s.abrir();
    await bt(page, 'Pôr na sacola: Kaiak Masculino 100ml').click();
    await bt(page, /Pôr mais um: Kaiak/).click();
    await bt(page, /Pôr mais um: Kaiak/).click();
    await bt(page, /Pôr mais um: Kaiak/).click({ force: true });
    await ve(page, 'É tudo o que a Joana tem agora.');
    await bt(page, 'Pôr na sacola: Brinco argola pequena').click();
    await s.abrir('dados');
    await preencher(page);
    await s.publicar({ livre: { ...LIVRE, p5: 1, p1: 0 } });
    await enviar(page).click();
    await ve(page, 'Acabou enquanto você escolhia');
    await ve(page, 'Agora só dá para pedir 1');
    assert.equal((await s.pedidos()).length, 0);
    await s.foto('12-acabou');
    await bt(page, 'Tirar o que acabou').click();
    await link(page, 'Continuar').click();
    assert.equal(await page.getByLabel('Seu nome').inputValue(), 'Sandra Alves');
    await enviar(page).click();
    await ve(page, 'Pedido enviado');
    assert.deepEqual((await s.pedidos())[0].itens.map((i) => [i.id, i.qtd]), [['p5', 1]]);
    await s.ctx.close();
  });

  teste('preco mudou', async () => {
    const s = await cena(), { page } = s;
    await s.abrir();
    await bt(page, 'Pôr na sacola: Colar coração').click();
    await s.abrir('dados');
    await preencher(page);
    await s.publicar({ itens: VITRINE.itens.map((i) => (i.id === 'p2' ? { ...i, preco: 9990 } : i)) });
    await enviar(page).click();
    await ve(page, 'O preço mudou');
    await ve(page, 'agora é R$ 99,90');
    assert.equal((await s.pedidos()).length, 0);
    await s.foto('13-preco-mudou');
    await bt(page, 'Vi o preço novo. Continuar').click();
    await enviar(page).click();
    await ve(page, 'Pedido enviado');
    assert.equal((await s.pedidos())[0].itens[0].preco, 9990);
    await s.ctx.close();
  });

  teste('loja fechada', async () => {
    const s = await cena(), { page } = s;
    await s.abrir();
    await bt(page, 'Pôr na sacola: Colar coração').click();
    await s.abrir('dados');
    await preencher(page);
    await s.publicar({ aberta: false });
    await enviar(page).click();
    await ve(page, 'Fechada no momento');
    await ve(page, 'Sua sacola continua guardada');
    await s.foto('14-fechada');
    await s.publicar();
    await s.abrir('dados');
    assert.equal(await page.getByLabel('Seu nome').inputValue(), 'Sandra Alves');
    assert.equal((await s.pedidos()).length, 0);
    await s.ctx.close();
  });

  teste('sem internet, reenvio sem duplicar, dois toques, muitos e erro do servidor', async () => {
    const s = await cena(), { page } = s;
    await s.abrir();
    await bt(page, 'Pôr na sacola: Colar coração').click();
    await s.abrir('dados');
    await preencher(page);
    const POST = `POST /v1/lojas/${SLUG}/pedidos`;
    // o servidor recebe, mas a resposta se perde
    s.intercepta = async (c, rota, passar) => { if (c !== POST) return false; await passar(); await rota.abort('internetdisconnected'); return true; };
    await enviar(page).click();
    await ve(page, 'Sem internet');
    assert.equal(await page.getByLabel('Seu nome').inputValue(), 'Sandra Alves');
    await s.foto('15-sem-internet');
    for (const [status, erro, texto] of [[429, 'muitos', 'Chegaram muitos pedidos'], [500, 'servidor', 'A loja não respondeu'], [400, 'telefone', 'Confira o número']]) {
      s.intercepta = async (c, rota) => { if (c !== POST) return false; await rota.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ erro }) }); return true; };
      await enviar(page).click();
      await ve(page, texto);
    }
    let soltar; const trava = new Promise((r) => { soltar = r; });
    let n = 0;
    s.intercepta = async (c, rota, passar) => { if (c !== POST) return false; n++; await trava; await rota.fulfill(await passar()); return true; };
    await enviar(page).click();
    await bt(page, 'Enviando…').click({ force: true });
    await bt(page, 'Enviando…').click({ force: true });
    await page.getByLabel('Seu nome').press('Enter');
    soltar();
    await ve(page, 'Pedido enviado');
    assert.equal(n, 1);
    assert.equal((await s.pedidos()).length, 1);
    await s.ctx.close();
  });

  teste('Pix ate pago, venceu, copia que falha e devolvido', async () => {
    const s = await cena(), { page } = s;
    const p = await pedir(s);
    await s.decidir(p.id, 'aprovado', [1]);
    await s.abrir('pedido/' + p.id);
    await ve(page, 'pagar direto para a Joana');
    await s.foto('16-pagar');
    await bt(page, 'Pagar com Pix').click();
    await ve(page, 'O Mercado Pago exige um e-mail');
    await bt(page, 'Gerar Pix').click();
    await ve(page, 'Escreva um e-mail');
    await page.getByLabel('Seu e-mail').pressSequentially('cliente@exemplo.com');
    await page.clock.runFor(45000);   // a atualizacao sozinha nao apaga o que foi digitado nem tira o foco
    assert.equal(await page.getByLabel('Seu e-mail').inputValue(), 'cliente@exemplo.com');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'email');
    await alvos(page, 'e-mail do Pix');
    await page.getByLabel('Seu e-mail').press('Enter');
    await ve(page, 'Esperando o pagamento');
    await page.locator('img.qr').waitFor();
    assert.ok(await page.locator('img.qr').evaluate((i) => i.decode().then(() => i.naturalWidth > 0)));
    const codigo = await page.getByLabel('Código Pix copia e cola').inputValue();
    await bt(page, 'Copiar código Pix').click();
    await ve(page, 'Código copiado');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), codigo);
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('negado')); document.execCommand = () => false; });
    await bt(page, 'Copiar código Pix').click();
    await ve(page, 'Não deu para copiar sozinho');
    await semSobra(page, 'Pix'); await alvos(page, 'Pix');
    await s.foto('17-pix');
    await page.locator('#tela').evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await s.foto('17b-pix-fim');
    assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage))).includes('cliente@exemplo.com'));
    await s.pagar(p.id, 'pix');
    await page.clock.runFor(6000);
    await page.locator('.pagamento.pago').waitFor();
    assert.equal(await bt(page, /Pagar com/).count(), 0);
    await page.locator('#tela').evaluate((e) => { e.scrollTop = 0; });
    await s.foto('18-pago');
    await s.devolver(p.id);
    await page.clock.runFor(21000);
    await ve(page, 'Dinheiro devolvido');
    await s.ctx.close();

    const v = await cena(), q = await pedir(v);
    await v.decidir(q.id, 'aprovado', [1]);
    await v.abrir('pedido/' + q.id);
    await bt(v.page, 'Pagar com Pix').click();
    await v.page.getByLabel('Seu e-mail').fill('cliente@exemplo.com');
    await bt(v.page, 'Gerar Pix').click();
    await ve(v.page, 'Vale até');
    await v.page.clock.fastForward('48:00:00');
    await v.page.clock.runFor(6000);
    await ve(v.page, 'Este Pix venceu');
    await v.foto('19-pix-venceu');
    await bt(v.page, 'Gerar outro Pix').waitFor();
    await v.ctx.close();
  });

  teste('cartao: so abre endereco do Mercado Pago; 503 tem saida', async () => {
    const s = await cena(), { page } = s;
    const p = await pedir(s);
    await s.decidir(p.id, 'aprovado', [1]);
    await s.abrir('pedido/' + p.id);
    const CARTAO = `POST /v1/acompanhar/${p.id}/cartao`;
    const responde = (status, corpo) => { s.intercepta = async (c, rota) => { if (c !== CARTAO) return false; await rota.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) }); return true; }; };
    for (const url of ['https://mercadopago.com.evil.example/x', 'http://www.mercadopago.com.br/x', 'javascript:alert(1)', 'https://falsomercadopago.com/x', 'https://a@evil.example/mercadopago.com']) {
      responde(200, { url });
      await bt(page, 'Pagar com cartão').click();
      await ve(page, 'Não deu certo agora');
      assert.ok(page.url().startsWith(BASE), url);
    }
    assert.deepEqual(s.fora, []);
    responde(503, { erro: 'pagamento' });
    await bt(page, 'Pagar com cartão').click();
    await ve(page, 'não está funcionando agora');
    await link(page, 'Combinar com a Joana').waitFor();
    await s.foto('20-pagamento-fora');
    // o endereco do Mercado Pago de mentira e .teste: troca pelo de verdade so na resposta
    s.intercepta = async (c, rota, passar) => { if (c !== CARTAO) return false; const r = await passar(); await rota.fulfill({ ...r, body: r.body.toString().replace('mercadopago.teste', 'www.mercadopago.com.br') }); return true; };
    await bt(page, 'Tentar de novo').click();
    await bt(page, 'Pagar com cartão').click();
    await page.waitForURL(/www\.mercadopago\.com\.br/);
    s.intercepta = null;
    // de volta, sem o servidor confirmar, nada de "pago"
    await s.abrir('pedido/' + p.id);
    await bt(page, 'Pagar com cartão').waitFor();
    assert.equal(await page.locator('.pagamento.pago').count(), 0);
    await s.pagar(p.id, 'cartao');
    await page.clock.runFor(21000);
    await page.locator('.pagamento.pago').waitFor();
    await ve(page, 'com cartão');
    await s.ctx.close();
  });

  teste('volta do cartao, analise, pagamento em dobro e Mercado Pago de verdade fora', async () => {
    const s = await cena(), { page } = s;
    const p = await pedir(s);
    await s.decidir(p.id, 'aprovado', [1]);
    const extras = 'collection_id=123&collection_status=approved&status=approved';
    for (const fim of [`?${extras}#pedido/${p.id}`, `#pedido/${p.id}?${extras}`]) {
      await page.goto('about:blank');
      await page.goto(`${BASE}/${SLUG}${fim}`);
      await bt(page, 'Pagar com cartão').waitFor();
      assert.equal(page.url(), `${BASE}/${SLUG}#pedido/${p.id}`);
      assert.equal(await page.locator('.pagamento.pago').count(), 0);
    }
    // o Mercado Pago cai de verdade: 503 do servidor
    s.mp.fora = true;
    await bt(page, 'Pagar com cartão').click();
    await ve(page, 'não está funcionando agora');
    s.mp.fora = false;
    await bt(page, 'Tentar de novo').click();
    // o Pix demora: a tela mostra que esta gerando e nao aceita outro toque
    s.mp.demora = 600;
    await bt(page, 'Pagar com Pix').click();
    await page.getByLabel('Seu e-mail').fill('cliente@exemplo.com');
    await bt(page, 'Gerar Pix').click();
    await ve(page, 'Pode levar alguns segundos');
    await s.foto('21-gerando');
    await ve(page, 'Vale até');
    s.mp.demora = 0;
    // cartao em analise: nao deixa pagar de novo, para nao cobrar duas vezes
    await bt(page, 'Escolher outro jeito').click();
    assert.equal((await s.pedir(`/v1/acompanhar/${p.id}/cartao`, { metodo: 'POST', corpo: {} })).status, 200);
    const analise = s.mp.pagarCartao(s.cobranca(p.id, 'cartao').id, 89.9, { status: 'in_process', status_detail: 'pending_review_manual', date_approved: null });
    await s.avisar('payment', analise.id);
    await page.clock.runFor(21000);
    await ve(page, 'Cartão em análise');
    assert.equal(await page.locator('.pagamento button').count(), 0);
    await s.foto('22-em-analise');
    // aprovado duas vezes: mostra a soma e pede para falar com ela
    for (const x of [analise, s.mp.pagarCartao(s.cobranca(p.id, 'cartao').id, 89.9)]) {
      Object.assign(x, { status: 'approved', status_detail: 'accredited', date_approved: s.mp.agora(), date_last_updated: s.mp.agora() });
      await s.avisar('payment', x.id);
    }
    await page.clock.runFor(21000);
    await page.locator('.pagamento.pago').waitFor();
    await ve(page, 'R$ 179,80');
    await ve(page, 'mais que o total');
    await s.foto('23-pago-em-dobro');
    await s.ctx.close();
  });

  teste('endereco e memoria do aparelho estragados nao quebram a pagina', async () => {
    const s = await cena(), { page } = s;
    await s.abrir();
    for (const lixo of ['{', 'null', '42', '{"sacola":[null,1,{"t":"x"},{"t":"p","id":"nao-existe","qtd":99}],"meus":"x","dados":7}', '{"meus":[{"id":"<b>"}],"ultimo":{}}']) {
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [`loja:${SLUG}`, lixo]);
      for (const h of ['', 'sacola', 'pedidos', 'enviado', 'dados']) { await s.abrir(h); await page.reload(); await page.locator('#tela h1').first().waitFor(); }
    }
    for (const h of ['%E0%A4%A', '__proto__', 'constructor', 'item/', 'item/p:__proto__', 'item/<img src=x>', 'pedido/<script>', 'pedido/' + 'e'.repeat(32), 'pedido', 'nada/a/b']) {
      await s.abrir(h);
      await page.locator('#tela h1').first().waitFor();
    }
    await s.ctx.close();
    const x = await cena();
    await x.page.goto(`${BASE}/nao-existe-000`);
    await ve(x.page, 'Loja não encontrada');
    await x.ctx.close();
  });

  teste('320 px com letra de 30 px, sem transbordar', async () => {
    const s = await cena({ largura: 320, altura: 700, letra: 30 }), { page } = s;
    await s.abrir();
    await page.locator('.grade').waitFor();
    const ver = async (onde, nome) => { await semSobra(page, onde); await s.foto(nome); };
    await ver('inicio', '30-grande-inicio');
    await bt(page, 'Pôr na sacola: Kit Dia das Mães').click();
    await bt(page, 'Pôr na sacola: Brinco argola pequena').click();
    await page.locator('a[href="#item/p:p1"]').scrollIntoViewIfNeeded();
    await ver('grade', '31-grande-grade');
    await s.abrir('item/p:p1'); await ver('item', '32-grande-item');
    await s.abrir('item/k:k1'); await ver('kit', '33-grande-kit');
    await s.abrir('sacola'); await ver('sacola', '34-grande-sacola');
    await s.abrir('dados'); await ver('dados', '35-grande-dados');
    await preencher(page);
    await enviar(page).click();
    await ve(page, 'Falta a Joana confirmar');
    await ver('enviado', '36-grande-enviado');
    const [p] = await s.pedidos();
    await s.abrir('pedido/' + p.id); await ver('pedido', '37-grande-pedido');
    await s.decidir(p.id, 'aprovado', [1, 1]);
    await s.abrir('pedido/' + p.id);
    await bt(page, 'Pagar com Pix').click();
    await page.getByLabel('Seu e-mail').fill('cliente@exemplo.com');
    await bt(page, 'Gerar Pix').click();
    await ve(page, 'Esperando o pagamento');
    await ver('pix', '38-grande-pix');
    await s.abrir('pedidos'); await ve(page, 'Reservado'); await ver('meus pedidos', '39-grande-meus');
    await s.ctx.close();
    const g = await cena({ largura: 320, altura: 640 });
    await g.abrir(); await g.page.locator('.grade').waitFor();
    await bt(g.page, 'Pôr na sacola: Brinco argola pequena').click();
    await bt(g.page, 'Pôr na sacola: Colar coração').click();
    await semSobra(g.page, '320 inicio'); await alvos(g.page, '320 inicio');
    await g.foto('40-320-inicio');
    await g.ctx.close();
  });

  const so = process.argv[2];
  let ruins = 0;
  for (const [nome, fn] of testes) {
    if (so && !nome.includes(so)) continue;
    try { await fn(); console.log('ok   ' + nome); } catch (e) { ruins++; console.log('FALHOU ' + nome + '\n' + (e.stack || e).toString().split('\n').slice(0, 14).join('\n')); }
    for (const c of navegador.contexts()) await c.close();
  }
  await navegador.close();
  if (problemas.length) { ruins++; console.log('FALHOU sem erro no console\n' + [...new Set(problemas)].join('\n')); } else console.log('ok   sem erro no console');
  console.log(`capturas em ${FOTOS}`);
  process.exit(ruins ? 1 : 0);
})();
