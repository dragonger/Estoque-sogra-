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
function png(lado = 64, alto = lado) {
  const crc = (b) => { let c, x = 0xffffffff; for (const v of b) { c = (x ^ v) & 0xff; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; x = c ^ (x >>> 8); } return (x ^ 0xffffffff) >>> 0; };
  const bloco = (tipo, dados) => { const t = Buffer.concat([Buffer.from(tipo), dados]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(dados.length); c.writeUInt32BE(crc(t)); return Buffer.concat([n, t, c]); };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(lado, 0); cab.writeUInt32BE(alto, 4); cab[8] = 8; cab[9] = 2;
  const linhas = [];
  for (let y = 0; y < alto; y++) { const l = Buffer.alloc(1 + lado * 3); for (let x = 0; x < lado; x++) l.set((x + y) < lado ? [40, 90, 70] : [230, 190, 120], 1 + x * 3); linhas.push(l); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cab), bloco('IDAT', zlib.deflateSync(Buffer.concat(linhas))), bloco('IEND', Buffer.alloc(0))]);
}
const hashDe = (b) => crypto.createHash('sha256').update(b).digest('hex');
const FOTO = png(), HASH = hashDe(FOTO), SEM_ARQUIVO = 'f'.repeat(64);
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
    for (const [status, erro, texto] of [[429, 'muitos', 'Tente mais tarde ou chame a Joana no WhatsApp'], [500, 'servidor', 'A loja não respondeu'], [400, 'telefone', 'Confira o número']]) {
      s.intercepta = async (c, rota) => { if (c !== POST) return false; await rota.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ erro }) }); return true; };
      await enviar(page).click();
      await ve(page, texto);
      if (erro === 'muitos') { await link(page, 'Falar com a Joana').waitFor(); await s.foto('15b-muitos'); }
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

  const ARQ = { pe: png(300, 500), deitada: png(500, 260), quadrada: png(400, 400) };
  const h = Object.fromEntries(Object.entries(ARQ).map(([n, b]) => [n, hashDe(b)]));
  /** Depois de publicar: o servidor so aceita foto que esta na vitrine. */
  const subir = async (s) => { for (const [n, b] of Object.entries(ARQ)) assert.equal((await s.pedir(`/v1/minha/fotos/${h[n]}`, { metodo: 'PUT', chave: true, corpo: new Uint8Array(b) })).status, 200); };
  const caixa = (page, q) => page.locator(q).first().evaluate((e) => { const c = e.getBoundingClientRect(); return { x: c.x, y: c.y, w: c.width, h: c.height, fim: c.bottom }; });

  teste('foto grande: inteira, na proporcao, e nada pula nem pisca ao por na sacola', async () => {
    const s = await cena(), { page } = s;
    const lista = [P('f1', 'Foto em pé com um nome bem mais comprido', 'Perfumes', 'perfume', 1000, { foto: h.pe }), P('f2', 'Foto deitada', 'Perfumes', 'perfume', 1000, { foto: h.deitada }), P('f3', 'Foto quadrada', 'Perfumes', 'perfume', 1000, { foto: h.quadrada }), PRODUTOS[0], PRODUTOS[3]];
    await s.publicar({ itens: lista, livre: { ...LIVRE, f1: 9, f2: 9, f3: 9 } }); await subir(s);
    for (const [id, razao] of [['f1', 0.6], ['f2', 500 / 260], ['f3', 1]]) {
      await s.abrir('item/p:' + id);
      await page.locator('.des.com-foto').waitFor();
      await page.waitForFunction((r) => { const c = document.querySelector('.des').getBoundingClientRect(); return Math.abs(c.width / c.height - r) < 0.02; }, razao);
      const des = await caixa(page, '.des'), img = await caixa(page, '.des > img'), preco = await caixa(page, '.precao'), pe = await caixa(page, '#pe');
      assert.deepEqual(img, des, id);
      assert.ok(des.w >= 357 || des.h >= 389, `${id} nao aproveita o espaco: ${des.w}x${des.h}`);
      assert.ok(preco.fim <= pe.y, `${id}: preco escondido (${preco.fim} > ${pe.y})`);
      await semSobra(page, id); await alvos(page, id);
      await s.foto('50-foto-' + id);
      const medir = async () => JSON.stringify([await caixa(page, '.des'), await caixa(page, '#tela h1'), await caixa(page, '.precao'), await caixa(page, '#pe'), await caixa(page, '.bt.txt')]);
      const antes = await medir();
      // na mesma volta do toque a foto ja esta pronta, e e o mesmo elemento
      const r = await page.evaluate(() => { const i = document.querySelector('.des > img'); document.querySelector('[data-a=por]').click(); const n = document.querySelector('.des > img'); return [n === i, n.complete && n.naturalWidth > 0, n.parentElement.classList.contains('com-foto')]; });
      assert.deepEqual(r, [true, true, true]);
      assert.equal(await medir(), antes, id + ' pulou');
      await bt(page, /Pôr mais um/).click();
      assert.equal(await medir(), antes, id + ' pulou no segundo toque');
    }
    // vindo da lista, a proporcao ja e conhecida na primeira pintura
    await s.abrir(); await page.locator('a[href="#item/p:f1"] .com-foto').waitFor();
    assert.ok(Math.abs(await page.evaluate(async () => { document.querySelector('a[href="#item/p:f1"]').click(); await new Promise((r) => addEventListener('hashchange', r, { once: true })); return parseFloat(document.querySelector('.des').style.getPropertyValue('--p')); }) - 0.6) < 0.01);
    // sem foto, e com foto que falha, o desenho de sempre
    for (const id of ['p1', 'p4']) {
      await s.abrir('item/p:' + id);
      await page.waitForFunction(() => !document.querySelector('.des img') && document.querySelector('.des').className === 'des');
      const d = await caixa(page, '.des'); assert.deepEqual([d.w, d.h], [232, 232]);
      assert.ok(await page.locator('.des > svg').isVisible());
    }
    await s.ctx.close();
  });

  teste('volta para o mesmo ponto da lista', async () => {
    const s = await cena({ altura: 620 }), { page } = s;
    const itens = Array.from({ length: 24 }, (_, i) => P('n' + i, 'Creme ' + i, i < 18 ? 'Cremes' : ['Perfumes', 'Maquiagem', 'Semijoias', 'Joias', 'Casa', 'Infantil'][i - 18], 'creme', 1000));
    await s.publicar({ itens, livre: Object.fromEntries(itens.map((i) => [i.id, 9])) });
    await s.abrir();
    await page.locator('.tipos').evaluate((e) => { e.scrollLeft = 90; });
    await bt(page, 'Cremes').evaluate((b) => b.click());
    await page.locator('#tela').evaluate((e) => { e.scrollTop = 900; });
    const onde = () => page.evaluate(() => [document.querySelector('#tela').scrollTop, document.querySelector('.tipos')?.scrollLeft]);
    const antes = await onde();
    assert.deepEqual(antes, [900, 90]);
    await page.locator('a[href="#item/p:n8"]').evaluate((a) => a.click());
    await bt(page, 'Pôr na sacola').click();
    assert.equal((await onde())[0], 0);
    await link(page, 'Ver sacola').click(); await ve(page, 'Sua sacola');
    await page.locator('#tela').evaluate((e) => { e.scrollTop = 40; });
    await link(page, 'Escolher mais').click(); await page.locator('.grade').waitFor();
    assert.deepEqual(await onde(), antes);
    assert.equal(await bt(page, 'Cremes').getAttribute('aria-pressed'), 'true');
    await page.locator('a[href="#item/p:n8"]').evaluate((a) => a.click()); await ve(page, 'Ver sacola');
    await page.goBack(); await page.locator('.grade').waitFor();
    assert.deepEqual(await onde(), antes);
    await s.ctx.close();
  });

  teste('perguntar, detalhes e peca que saiu da loja', async () => {
    const s = await cena(), { page } = s;
    const itens = VITRINE.itens.map((i) => (i.id === 'p2' ? { ...i, detalhes: 'Banhado a ouro.\n45 cm <b>com</b> extensor.' } : i));
    await s.publicar({ itens });
    const zap = async (l) => { const u = new URL(await l.getAttribute('href')); assert.equal(u.origin + u.pathname, 'https://wa.me/5511900001234'); return u.searchParams.get('text'); };
    await s.abrir('item/p:p2');
    assert.equal(await page.locator('.detalhes').innerText(), 'Banhado a ouro.\n45 cm <b>com</b> extensor.');
    assert.equal(await zap(link(page, 'Perguntar sobre esta')), 'Oi, Joana! Quero saber mais sobre: Colar coração.');
    await semSobra(page, 'detalhes'); await alvos(page, 'detalhes');
    await s.foto('51-detalhes');
    await s.abrir('item/k:k1'); await link(page, 'Perguntar sobre este kit').waitFor();
    await s.abrir('item/p:p1'); assert.equal(await page.locator('.detalhes').count(), 0);
    await s.abrir();
    await bt(page, 'Pôr na sacola: Colar coração').click();
    await bt(page, 'Pôr na sacola: Kaiak Masculino 100ml').click(); await bt(page, /Pôr mais um: Kaiak/).click();
    await s.publicar({ itens, livre: { ...LIVRE, p2: 0, p5: 1 } });
    await s.abrir('sacola'); await ve(page, 'Acabou');
    // so na peca que nao da mais para pedir nenhuma
    assert.equal(await page.getByRole('link', { name: /Perguntar à Joana/ }).count(), 1);
    assert.equal(await zap(link(page, /Perguntar à Joana no WhatsApp: Colar/)), 'Oi, Joana! Vi que Colar coração saiu da loja. Você ainda tem ou vai ter?');
    await bt(page, 'Tirar o que acabou').waitFor();
    await semSobra(page, 'saiu'); await alvos(page, 'saiu');
    await s.foto('52-saiu-da-loja');
    // sem WhatsApp, nada disso aparece
    await s.publicar({ whatsapp: '', livre: { ...LIVRE, p2: 0 } });
    await s.abrir('sacola'); await ve(page, 'Acabou');
    assert.equal(await page.getByRole('link', { name: /Perguntar/ }).count(), 0);
    await s.abrir('item/p:p1'); await ve(page, 'Última peça');
    assert.equal(await page.getByRole('link', { name: /Perguntar/ }).count(), 0);
    await s.ctx.close();
  });

  teste('desistencia, retirada, entrega e o que o pagamento cobre', async () => {
    const s = await cena(), { page } = s, SO = 'O pagamento pela internet é só das peças.', DESISTIR = 'Você pode desistir em até 7 dias depois de receber';
    const texto = () => page.locator('#tela').innerText();
    await s.abrir(); await bt(page, 'Pôr na sacola: Colar coração').click();
    await s.abrir('dados');
    await ve(page, 'O lugar e a hora a Joana combina com você'); await ve(page, 'O endereço vocês combinam pelo WhatsApp');
    await s.publicar({ sobreRetirada: 'Centro, de tarde', sobreEntrega: 'Entrego no bairro por <b>R$ 5</b>' });
    await s.abrir('dados');
    await ve(page, 'Centro, de tarde'); await ve(page, 'Entrego no bairro por <b>R$ 5</b>');
    await ve(page, DESISTIR); await ve(page, 'falar com a Joana pelo WhatsApp. Em caso de defeito');
    await preencher(page);
    assert.ok(!(await texto()).includes(SO));
    await page.getByRole('radio', { name: /Quero receber/ }).check();
    await ve(page, SO);
    await semSobra(page, 'dados com entrega'); await alvos(page, 'dados com entrega');
    await page.locator('#tela').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await s.foto('53-dados-fim');
    await enviar(page).click(); await ve(page, 'Pedido enviado');
    const p = (await s.pedidos()).at(-1), vezes = async () => (await texto()).split(SO).length - 1;
    await s.abrir('pedido/' + p.id); await ve(page, 'Esperando a Joana');
    await ve(page, 'Entrego no bairro por <b>R$ 5</b>'); await ve(page, DESISTIR); assert.equal(await vezes(), 1);
    await s.decidir(p.id, 'aprovado', [1]);
    await s.abrir('pedido/' + p.id); await bt(page, 'Pagar com Pix').waitFor(); assert.equal(await vezes(), 1);
    await semSobra(page, 'pedido com entrega'); await alvos(page, 'pedido com entrega'); await s.foto('54-pedido-entrega');
    await page.locator('#tela').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await s.foto('55-pedido-fim');
    await s.pagar(p.id, 'pix'); await s.abrir('pedido/' + p.id); await page.locator('.pagamento.pago').waitFor(); assert.equal(await vezes(), 1);
    await s.decidir(p.id, 'entregue', [1]);
    await s.abrir('pedido/' + p.id); await ve(page, 'Tudo certo'); await ve(page, DESISTIR); assert.ok(!(await texto()).includes('Entrego no bairro'));
    const q = await pedir(s);
    await s.abrir('pedido/' + q.id); await ve(page, 'Centro, de tarde'); assert.equal(await vezes(), 0);
    for (const e of ['recusado', 'cancelado']) {
      const r = e === 'recusado' ? q : await pedir(s);
      await s.decidir(r.id, e, [0]); await s.abrir('pedido/' + r.id); await ve(page, 'Ver outras peças'); assert.ok(!(await texto()).includes('desistir'), e);
    }
    // sem pagamento pela internet, nada sobre ele
    await s.publicar({ pagarOnline: false }); await s.abrir(); await bt(page, 'Pôr na sacola: Creme para mãos').click();
    await s.abrir('dados'); await page.getByRole('radio', { name: /Quero receber/ }).check(); assert.ok(!(await texto()).includes(SO));
    await s.ctx.close();
  });

  const M = { id: 'm1', nome: 'Colar gota' };
  const OP = (id, opcao, preco, extra = {}) => P(id, `${M.nome} - ${opcao}`, 'Semijoias', 'colar', preco, { modelo: M, opcao, ...extra });

  teste('busca acha em outros tipos', async () => {
    const s = await cena(), { page } = s;
    await s.abrir(); await bt(page, 'Cremes').click();
    await page.getByLabel('Buscar peça').fill('colar');
    await ve(page, 'Achamos em outros tipos');
    assert.deepEqual(await page.locator('.grade .nome').allInnerTexts(), ['Colar coração']);
    assert.equal(await page.locator('#res a[href*="wa.me"]').count(), 0);
    await s.foto('56-outros-tipos');
    await page.getByLabel('Buscar peça').fill('creme');
    assert.equal(await page.getByText('Achamos em outros tipos').count(), 0);
    await page.getByLabel('Buscar peça').fill('xyz'); await ve(page, 'Nada por aqui');
    await s.ctx.close();
  });

  teste('cores e tamanhos num cartao so', async () => {
    const s = await cena(), { page } = s;
    const itens = [PRODUTOS[0], OP('o1', 'Dourado', 5000, { foto: h.pe, detalhes: 'Banho de ouro' }), PRODUTOS[2], OP('o2', 'Prata', 6000, { foto: h.deitada }), OP('o3', 'Rosé com um nome bem comprido 45', 5000), ...PRODUTOS.slice(3)];
    const livre = { ...LIVRE, o1: 9, o2: 1, o3: 5 };
    await s.publicar({ itens, livre }); await subir(s);
    await s.abrir();
    const nomes = () => page.locator('.grade .nome').allInnerTexts();
    assert.deepEqual((await nomes()).slice(0, 3), ['Brinco argola pequena', 'Colar gota', 'Creme para mãos']);
    const cartao = page.locator('.item.modelo');
    assert.equal(await cartao.count(), 1);
    assert.match(await cartao.innerText(), /a partir de\s*R\$\s50,00\s*3 opções/);
    await semSobra(page, 'lista com modelo'); await alvos(page, 'lista com modelo');
    await cartao.scrollIntoViewIfNeeded(); await s.foto('57-modelo-lista');
    // o botao rapido leva a escolher, sem por nada na sacola
    await page.locator('#tela').evaluate((e) => { e.scrollTop = 150; });
    await link(page, 'Escolher a opção: Colar gota').click();
    await ve(page, 'Escolha a opção');
    assert.equal(await page.evaluate((k) => (JSON.parse(localStorage.getItem(k)) || { sacola: [] }).sacola.length, `loja:${SLUG}`), 0);
    assert.equal(await page.locator('#tela h1').innerText(), 'Colar gota - Dourado');
    await ve(page, 'Banho de ouro');
    await page.locator('.des.com-foto').waitFor();
    const historico = await page.evaluate(() => history.length), y = async () => (await caixa(page, '.ops')).y, antes = await y();
    await s.foto('58-modelo-item');
    const prata = bt(page, 'Prata');
    await prata.focus(); await prata.press('Enter');
    await ve(page, 'Colar gota - Prata'); await ve(page, 'R$ 60,00'); await ve(page, 'Última peça');
    assert.equal(await page.getByText('Banho de ouro').count(), 0);
    assert.equal(await prata.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.ops [aria-pressed=true]').count(), 1);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.ref), 'p:o2');
    assert.ok(page.url().endsWith('#item/p:o2'));
    await page.waitForFunction((hash) => document.querySelector('.des.com-foto > img')?.dataset.foto === hash && document.querySelector('.des').style.getPropertyValue('--p') > 1.5, h.deitada);
    assert.equal(await y(), antes, 'os botoes de opcao andaram');
    const im = await caixa(page, '.des > img'); assert.ok(Math.abs(im.w / im.h - 500 / 260) < 0.02, `${im.w}x${im.h}`);
    await s.foto('59-modelo-prata');
    await bt(page, 'Pôr na sacola').click();
    assert.equal(await y(), antes);
    await bt(page, /^Rosé/).click(); await ve(page, 'Colar gota - Rosé');
    assert.equal(await page.locator('.des > svg').isVisible(), true);
    await semSobra(page, 'opcoes'); await alvos(page, 'opcoes'); await s.foto('60-modelo-sem-foto');
    await bt(page, 'Dourado').click(); await bt(page, 'Pôr na sacola').click();
    assert.equal(await page.evaluate(() => history.length), historico);
    await page.goBack(); await page.locator('.grade').waitFor();
    assert.equal(await page.locator('#tela').evaluate((e) => e.scrollTop), 150);
    assert.match(await cartao.innerText(), /3 opções · 2 na sacola/);
    await s.foto('61-modelo-na-sacola');
    await s.abrir('sacola'); await ve(page, 'Colar gota - Prata'); await ve(page, 'Colar gota - Dourado');
    // a busca abre na opcao que casou; pelo nome do modelo, na primeira
    await s.abrir();
    await page.getByLabel('Buscar peça').fill('prata');
    assert.deepEqual(await nomes(), ['Colar gota']);
    await cartao.locator('a').first().click(); await ve(page, 'Colar gota - Prata');
    await s.abrir('item/p:o3'); await ve(page, 'Colar gota - Rosé');
    // uma opcao so a venda: cartao comum, com o nome completo
    await s.publicar({ itens, livre: { ...livre, o1: 0, o3: 0 } });
    await s.abrir(); assert.ok((await nomes()).includes('Colar gota - Prata')); assert.equal(await cartao.count(), 0);
    await s.abrir('item/p:o2'); await ve(page, 'Colar gota - Prata'); assert.equal(await page.locator('.ops').count(), 0);
    // acabou com a pagina aberta: oferece as que restam
    await s.publicar({ itens, livre }); await s.abrir('item/p:o1'); await ve(page, 'Colar gota - Dourado');
    await s.publicar({ itens, livre: { ...livre, o1: 0 } }); await page.evaluate(() => { dispatchEvent(new Event('online')); });
    await ve(page, 'Esta peça não está mais disponível'); await ve(page, 'De Colar gota, ainda tem:'); await semSobra(page, 'restam'); await s.foto('62-modelo-restam');
    await bt(page, 'Prata').click(); await ve(page, 'Colar gota - Prata'); assert.ok(page.url().endsWith('#item/p:o2'));
    // o pedido leva cada opcao pelo id dela
    await s.publicar({ itens, livre }); await s.abrir('dados'); await preencher(page); await enviar(page).click(); await ve(page, 'Pedido enviado');
    assert.deepEqual((await s.pedidos())[0].itens.map((i) => [i.id, i.nome]), [['o2', 'Colar gota - Prata'], ['o1', 'Colar gota - Dourado']]);
    // tipos errados vindos do servidor nao quebram nem viram HTML
    s.intercepta = async (c, rota, passar) => {
      if (c !== `GET /v1/lojas/${SLUG}`) return false;
      const r = await passar(), v = JSON.parse(r.body);
      const mau = [{ modelo: 5, opcao: 'x' }, { modelo: { id: {}, nome: 'x' }, opcao: 'x' }, { modelo: M, opcao: 7 }, { modelo: null, detalhes: { a: 1 } }, { modelo: { id: 'z', nome: NOME_MAU }, opcao: NOME_MAU }, { modelo: { id: 'z', nome: NOME_MAU }, opcao: 'b' }];
      Object.assign(v, { sobreRetirada: 3, sobreEntrega: {}, itens: v.itens.map((i, n) => ({ ...i, ...mau[n % mau.length] })) });
      await rota.fulfill({ ...r, body: JSON.stringify(v) }); return true;
    };
    await s.abrir(); await page.locator('.item.modelo a').first().click(); await page.locator('.ops').waitFor();
    assert.equal(await page.evaluate(() => window.pwned), undefined); assert.equal(await page.locator('#app img[src="x"]').count(), 0);
    await s.ctx.close();
  });

  teste('novidades em 320 px, com letra normal e grande', async () => {
    for (const letra of [0, 30]) {
      const s = await cena({ largura: 320, altura: letra ? 700 : 640, letra }), { page } = s, n = letra ? 'grande' : '320';
      const itens = [OP('o1', 'Dourado', 123450, { foto: h.pe, detalhes: 'Banho de ouro, com fecho antialergico.' }), OP('o2', 'Prata envelhecida com pedra verde', 6000, { foto: h.quadrada }), P('f2', 'Foto deitada', 'Perfumes', 'perfume', 1000, { foto: h.deitada }), PRODUTOS[1]];
      const livre = { o1: 9, o2: 1, f2: 9, p2: 3 }, textos = { sobreRetirada: 'Rua das Flores, perto da praça, de segunda a sexta', sobreEntrega: 'https://exemplo.com/' + 'x'.repeat(60) };
      await s.publicar({ itens, livre, ...textos }); await subir(s);
      const ver = async (onde, nome) => { await semSobra(page, `${n} ${onde}`); await alvos(page, `${n} ${onde}`); await s.foto(`7${letra ? 1 : 0}-${n}-${nome}`); };
      await s.abrir(); await page.locator('.item.modelo').scrollIntoViewIfNeeded(); await ver('lista', 'lista');
      for (const id of ['o1', 'f2']) { await s.abrir('item/p:' + id); await page.locator('.des.com-foto').waitFor(); await ver(id, id); }
      await s.abrir('item/p:o1'); await bt(page, /^Prata/).click(); await ve(page, 'Última peça'); await page.locator('.ops').scrollIntoViewIfNeeded(); await ver('opcoes', 'opcoes');
      await bt(page, 'Pôr na sacola').click(); await ver('opcao na sacola', 'opcao-na-sacola');
      await s.publicar({ itens, livre: { ...livre, o2: 0 }, ...textos }); await s.abrir('sacola'); await ve(page, 'Acabou'); await page.locator('.fica').scrollIntoViewIfNeeded(); await ver('saiu', 'saiu');
      await s.publicar({ itens, livre, ...textos }); await s.abrir('dados'); await preencher(page); await page.getByRole('radio', { name: /Quero receber/ }).check(); await ver('dados', 'dados');
      await enviar(page).click(); await ve(page, 'Falta a Joana confirmar');
      const [p] = await s.pedidos(); await s.decidir(p.id, 'aprovado', [1]); await s.abrir('pedido/' + p.id); await bt(page, 'Pagar com Pix').waitFor(); await ver('pedido', 'pedido');
      await s.ctx.close();
    }
  });

  const PIX = { chave: '12345678909', nome: 'Joana da Silva', cidade: 'Sao Paulo' };
  const comPix = async (op, muda = {}) => { const s = await cena(op); await s.publicar({ pix: PIX, ...muda }); s.direto = async (id) => (await (await s.pedir('/v1/acompanhar/' + id)).json()).pagamento.direto; return s; };
  /** O desenho na tela tem de ser o QR do mesmo codigo que ela copia. */
  const conferirQr = async (page, codigo) => {
    const { qrSvg } = await import(pathToFileURL(path.join(__dirname, '../servidor/loja/a/qr.js')).href);
    assert.equal(await page.locator('svg.qr path').last().getAttribute('d'), qrSvg(codigo, '').match(/fill="#000" d="([^"]*)"/)[1]);
    const c = await page.locator('svg.qr').boundingBox();
    assert.ok(Math.abs(c.width - c.height) < 1 && c.width >= 200, `QR ${c.width}x${c.height}`);
  };

  teste('Pix direto: QR, copia e cola, aviso no WhatsApp e pago quando ela marca', async () => {
    const s = await comPix(), { page } = s;
    await s.abrir(); await ve(page, 'Por Pix, cartão ou direto com ela, na entrega.');
    const p = await pedir(s);
    await s.decidir(p.id, 'aprovado', [1]);
    await s.abrir('pedido/' + p.id);
    await bt(page, 'Pagar com cartão').waitFor();
    assert.equal(await page.locator('svg.qr').count(), 0);
    await alvos(page, 'Pix direto fechado');
    await s.foto('80-direto-fechado');
    await bt(page, 'Pagar com Pix').click();
    const d = await s.direto(p.id), codigo = await page.getByLabel('Código Pix copia e cola').inputValue();
    assert.deepEqual([d.valor, d.nome, codigo], [8990, 'Joana da Silva', d.copiaECola]);
    await conferirQr(page, codigo);
    assert.equal(await page.locator('#email').count(), 0);
    await ve(page, 'No banco, deve aparecer o nome Joana da Silva. Ele pode aparecer mais completo. Se for de outra pessoa, não pague e fale com a Joana.');
    await ve(page, 'Neste celular: copie o código, abra o aplicativo do banco e cole em Pix copia e cola.');
    await ve(page, 'Já pagou? Não pague de novo. A Joana confere no banco e marca como pago. Pode demorar um pouco. Esta tela muda quando ela marcar.');
    await ve(page, 'Se preferir, não faça o Pix e pague na entrega.');
    assert.ok(!(await page.locator('#tela').innerText()).includes('pagar direto para a Joana'));
    // o nome e o jeito de pagar vem antes do botao de copiar
    assert.deepEqual(await page.locator('.pix > :is(.nome-banco, .como, [data-a=copiar])').evaluateAll((l) => l.map((e) => e.className)), ['nome-banco', 'como', 'bt pri cheio']);
    const zap = new URL(await link(page, 'Já paguei, avisar a Joana').getAttribute('href'));
    assert.equal(zap.origin + zap.pathname, 'https://wa.me/5511900001234');
    assert.match(zap.searchParams.get('text'), new RegExp(`pedido ${p.numero} por Pix: R\\$\\s89,90`));
    await bt(page, 'Copiar código Pix').click();
    await ve(page, 'Código copiado');
    assert.equal(await page.locator('#recado').innerText(), 'Código copiado. Agora abra o aplicativo do banco.');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), codigo);
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('negado')); document.execCommand = () => false; });
    await bt(page, 'Copiar código Pix').click();
    await ve(page, 'Não deu para copiar. Segure o dedo no código.');
    await semSobra(page, 'Pix direto'); await alvos(page, 'Pix direto');
    await s.foto('81-direto-qr');
    await page.locator('#tela').evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await s.foto('82-direto-fim');
    // a atualizacao sozinha nao fecha o Pix, e o valor novo troca o codigo
    await s.decidir(p.id, 'aprovado', [0]);
    await s.decidir(p.id, 'aprovado', [1]);
    await page.clock.runFor(45000);
    assert.equal(await page.getByLabel('Código Pix copia e cola').inputValue(), codigo);
    await bt(page, 'Escolher outro jeito').click();
    await bt(page, 'Pagar com cartão').waitFor();
    await ve(page, 'Já fez o Pix? Não pague de novo: espere a Joana confirmar.');
    // o cartao fora do ar nao esconde o Pix
    s.mp.fora = true;
    await bt(page, 'Pagar com cartão').click();
    await ve(page, 'O cartão não está funcionando agora');
    await bt(page, 'Pagar com Pix').click();
    await conferirQr(page, codigo);
    s.mp.fora = false;
    await s.decidir(p.id, 'aprovado', [1], { pagoDireto: 8990 });
    await page.clock.runFor(21000);
    await page.locator('.pagamento.pago').waitFor();
    await ve(page, 'com Pix');
    assert.equal(await page.locator('svg.qr').count() + await bt(page, /Pagar com/).count(), 0);
    await page.locator('#tela').evaluate((e) => { e.scrollTop = 0; });
    await s.foto('83-direto-pago');
    await s.ctx.close();
  });

  teste('Pix direto sem Mercado Pago, e sem WhatsApp', async () => {
    const s = await comPix({}, { pagarOnline: false, whatsapp: '' }), { page } = s;
    await s.abrir(); await ve(page, 'Por Pix ou direto com ela, na entrega.');
    assert.ok(!(await page.locator('#tela').innerText()).includes('cartão'));
    await bt(page, 'Pôr na sacola: Colar coração').click();
    await s.abrir('dados'); await preencher(page);
    await page.getByRole('radio', { name: /Quero receber/ }).check(); await ve(page, 'O pagamento pela internet é só das peças.');
    await enviar(page).click(); await ve(page, 'Pedido enviado');
    const p = (await s.pedidos()).at(-1);
    await s.decidir(p.id, 'aprovado', [1]);
    await s.abrir('pedido/' + p.id);
    await bt(page, 'Pagar com Pix').click();
    await conferirQr(page, (await s.direto(p.id)).copiaECola);
    assert.equal(await page.getByRole('link', { name: /Já paguei/ }).count(), 0);
    assert.equal(await bt(page, /cartão|outro jeito/).count(), 0);
    await s.foto('84-direto-sem-mercado-pago');
    // ela tirou a chave: volta ao pagamento na entrega
    await s.publicar({ pix: null, pagarOnline: false });
    await page.clock.runFor(21000);
    await ve(page, 'Você paga direto para a Joana, na entrega.');
    assert.equal(await page.locator('svg.qr').count(), 0);
    await s.ctx.close();
  });

  teste('Pix direto com cartao esperando, devolvido e pedido cancelado depois de pago', async () => {
    const s = await comPix(), { page } = s;
    const p = await pedir(s);
    await s.decidir(p.id, 'aprovado', [1]);
    assert.equal((await s.pedir(`/v1/acompanhar/${p.id}/cartao`, { metodo: 'POST', corpo: {} })).status, 200);
    await s.abrir('pedido/' + p.id);
    const AVISO = 'Há um cartão esperando. Se você já pagou com cartão, não pague de novo.';
    await ve(page, AVISO);
    await bt(page, 'Pagar com Pix').click();
    await ve(page, AVISO); await page.locator('svg.qr').waitFor();
    await s.foto('85-direto-cartao-esperando');
    await s.pagar(p.id, 'cartao'); await s.devolver(p.id);
    await page.clock.runFor(21000);
    await ve(page, 'Dinheiro devolvido'); await conferirQr(page, (await s.direto(p.id)).copiaECola);
    await semSobra(page, 'devolvido com Pix'); await alvos(page, 'devolvido com Pix');
    await page.locator('#tela').evaluate((e) => { e.scrollTop = 0; });
    await s.foto('86-direto-devolvido');
    for (const [estado, letra, largura] of [['cancelado', 0, 390], ['recusado', 30, 320]]) {
      const q = await comPix({ largura, letra }), r = await pedir(q);
      await q.decidir(r.id, 'aprovado', [1]);
      await q.decidir(r.id, estado, [0], { pagoDireto: 8990 });
      await q.abrir('pedido/' + r.id);
      await ve(q.page, 'Você pagou R$ 89,90.'); await ve(q.page, 'Este pedido não vai acontecer. A Joana precisa devolver o dinheiro. Fale com ela.');
      assert.equal(await q.page.locator('.pagamento, svg.qr').count(), 0);
      assert.ok(!(await q.page.locator('#tela').innerText()).includes('Não precisa pagar de novo'));
      await semSobra(q.page, estado); await alvos(q.page, estado);
      await q.page.locator('.bilhete').first().scrollIntoViewIfNeeded(); await q.foto(`87-${estado}-pago`);
      await q.ctx.close();
    }
    await s.ctx.close();
  });

  teste('chave cadastrada com a pagina no formulario do Mercado Pago; sem QR nao sobra Pix do Mercado Pago', async () => {
    const s = await cena(), { page } = s;
    const p = await pedir(s);
    await s.decidir(p.id, 'aprovado', [1]);
    await s.abrir('pedido/' + p.id);
    await bt(page, 'Pagar com Pix').click();
    await page.getByLabel('Seu e-mail').fill('cliente@exemplo.com');
    await s.publicar({ pix: PIX });
    await bt(page, 'Gerar Pix').click();
    await page.getByRole('button', { name: 'Pagar com Pix' }).waitFor();
    assert.equal(await page.locator('#email').count(), 0);
    // pagou menos pelo cartao: o servidor nao manda o copia e cola, e o Pix do Mercado Pago nao volta
    assert.equal((await s.pedir(`/v1/acompanhar/${p.id}/cartao`, { metodo: 'POST', corpo: {} })).status, 200);
    await s.avisar('payment', s.mp.pagarCartao(s.cobranca(p.id, 'cartao').id, 1).id);
    await s.abrir('pedido/' + p.id);
    await ve(page, 'Para pagar por Pix, fale com a Joana.');
    assert.equal(await bt(page, 'Pagar com Pix').count(), 0);
    await s.ctx.close();
  });

  teste('Pix direto em 320 px, com letra normal e grande', async () => {
    for (const letra of [0, 30]) {
      const s = await comPix({ largura: 320, altura: letra ? 700 : 640, letra }), { page } = s, n = letra ? 'grande' : '320';
      const p = await pedir(s);
      await s.decidir(p.id, 'aprovado', [1]);
      await s.abrir('pedido/' + p.id);
      const ver = async (onde, nome) => { await semSobra(page, `${n} ${onde}`); await alvos(page, `${n} ${onde}`); await s.foto(`9${letra ? 1 : 0}-${n}-${nome}`); };
      await bt(page, 'Pagar com Pix').waitFor();
      await page.locator('.pagamento').scrollIntoViewIfNeeded(); await ver('fechado', 'fechado');
      await bt(page, 'Pagar com Pix').click();
      await conferirQr(page, (await s.direto(p.id)).copiaECola);
      await ver('qr', 'qr');
      await link(page, 'Já paguei, avisar a Joana').scrollIntoViewIfNeeded(); await ver('avisar', 'avisar');
      await page.locator('#tela').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await ver('fim', 'fim');
      await s.decidir(p.id, 'aprovado', [1], { pagoDireto: 8990 });
      await page.clock.runFor(21000);
      await page.locator('.pagamento.pago').scrollIntoViewIfNeeded(); await ver('pago', 'pago');
      await s.ctx.close();
    }
  });

  teste('imagem e icone do link', async () => {
    const s = await cena(), html = await (await s.pedir('/' + SLUG)).text();
    const meta = (p) => new RegExp(`<meta (?:property|name)="${p}" content="([^"]*)"`).exec(html)?.[1];
    assert.equal(meta('og:image'), 'https://loja.teste/a/link.png');
    assert.deepEqual([meta('og:type'), meta('twitter:card'), meta('og:image:width'), meta('og:image:height')], ['website', 'summary_large_image', '1200', '630']);
    assert.ok(meta('og:image:alt') && !html.includes('{{'));
    const r = await s.pedir('/a/link.png'), b = Buffer.from(await r.arrayBuffer());
    assert.equal(r.headers.get('content-type'), 'image/png');
    assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [1200, 630]); assert.ok(b.length < 600e3);
    assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\/a\/icone\.svg">/);
    assert.equal((await s.pedir('/a/icone.svg')).headers.get('content-type'), 'image/svg+xml');
    await s.ctx.close();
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
