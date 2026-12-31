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

  async function cena({ largura = 390, altura = 780, letra = 0, toque = false } = {}) {
    const s = ligarServidor({ pagamento: true });
    s.publicar = async (muda = {}) => assert.equal((await s.pedir('/v1/minha/vitrine', { metodo: 'PUT', chave: true, corpo: { ...VITRINE, ...muda } })).status, 200);
    await s.publicar();
    assert.equal((await s.pedir(`/v1/minha/fotos/${HASH}`, { metodo: 'PUT', chave: true, corpo: new Uint8Array(FOTO) })).status, 200);
    s.pedidos = async () => (await (await s.pedir('/v1/minha/pedidos?depois=0', { chave: true })).json()).pedidos;
    s.decidir = async (id, estado, aprovadas, extra = {}) => assert.equal((await s.pedir(`/v1/minha/pedidos/${id}`, { metodo: 'PUT', chave: true, corpo: { estado, aprovadas, ...extra } })).status, 200);

    const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, locale: 'pt-BR', reducedMotion: 'reduce', hasTouch: toque });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
    if (letra) await ctx.addInitScript((n) => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = n + 'px'; }), letra);
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    await page.clock.install();
    s.fora = []; s.chamadas = []; s.intercepta = null; s.respostas = []; s.sondas = [];
    page.on('console', (m) => { if (m.type() === 'error') { // aparelho sem nada guardado pergunta pela conta uma vez: esse 401 e esperado e fica contado a parte
        if (m.text().includes('401') && /\/v1\/lojas\/[^/]+\/conta$/.test(m.location().url)) s.sondas.push(m.text()); else if (m.text().startsWith('Failed to load resource')) s.respostas.push(m.text()); else problemas.push(m.text()); } });
    page.on('pageerror', (e) => problemas.push(String(e)));
    await ctx.route('**/*', async (rota) => {
      const req = rota.request(), url = new URL(req.url());
      if (url.origin !== BASE) { s.fora.push(req.url()); return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>fora</title>' }); }
      const chamada = `${req.method()} ${url.pathname}`;
      s.chamadas.push(chamada);
      const passar = async () => {
        // allHeaders traz o cookie da conta; os nomes com ":" sao do proprio navegador
        const cab = Object.fromEntries(Object.entries(await req.allHeaders()).filter(([k]) => !k.startsWith(':')));
        const r = await s.fetch(new Request(req.url(), { method: req.method(), headers: { ...cab, 'cf-connecting-ip': '1.1.1.1' }, body: req.postDataBuffer() ?? undefined }));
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
        if (el.closest('.tipos, .trilho, .toldo, .vh, svg, #recado')) continue;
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
    // no segundo pedido o campo ja vem preenchido; a loja nao corta mais o que passa de 11 digitos
    await page.getByLabel('Seu WhatsApp, com DDD').fill('');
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
    assert.equal(s.sondas.length, 1, 'uma pergunta pela conta, so no primeiro abrir');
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

  /* ---------- conta ---------- */
  const guardado = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)) || {}, `loja:${SLUG}`);
  const coracao = (page, nome) => page.getByRole('button', { name: `Guardar nos favoritos: ${nome}` }).first();
  /** A conta como o servidor a ve, lida com o cookie deste navegador. */
  const conta = async (s) => { const c = (await s.ctx.cookies()).find((x) => x.name === `conta_${SLUG}`); const r = await s.pedir(`/v1/lojas/${SLUG}/conta`, { cabecalhos: c ? { cookie: `${c.name}=${c.value}` } : {} }); return r.status === 200 ? r.json() : r.status; };
  const ate = async (fn, oque) => { for (let i = 0; i < 80; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 50)); } assert.fail('nao aconteceu: ' + oque); };
  /** Faz um pedido e cria a conta na tela de pedido enviado. */
  async function comConta(s, produto = 'Colar coração') {
    const p = await pedir(s, produto);
    await bt(s.page, 'Criar minha conta').click();
    await ve(s.page, 'Conta criada. Oi, Sandra!');
    return p;
  }
  const linkDe = async (s, telefone = '11900001111', nome = 'Sandra Alves') => { const r = await s.pedir('/v1/minha/acessos', { metodo: 'POST', chave: true, corpo: { telefone, nome } }); assert.equal(r.status, 201); return new URL((await r.json()).url).hash.slice(1); };
  const deixarRecadoSair = (page) => page.clock.runFor(5000);
  const aoTopo = (page) => page.locator('#tela').evaluate((e) => { e.scrollTop = 0; });
  const rolar = (page, q) => page.locator(q).first().evaluate((e) => e.scrollIntoView({ block: 'start' }));

  teste('conta: quem entra pelo link nao pede com o nome da outra, nem espera uma leitura pendurada', async () => {
    const s = await cena(), { page } = s;
    await pedir(s, 'Colar coração'); // Sandra, sem conta
    let soltar; const presa = new Promise((r) => { soltar = r; });
    const link = await linkDe(s, '11955554444', 'Lia');
    await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('loja:')), g = JSON.parse(localStorage[k]); g.conta = true; localStorage[k] = JSON.stringify(g); });
    await s.ctx.route((u) => u.pathname.endsWith(`/${SLUG}/conta`), async (r) => { if (r.request().method() === 'GET') { await presa; return r.abort().catch(() => {}); } return r.fallback(); });
    await s.abrir(link); await page.reload();
    await s.abrir(link); await bt(page, 'Entrar').click();
    await ve(page, 'Pronto, Lia.');
    soltar(); await s.ctx.unroute((u) => u.pathname.endsWith(`/${SLUG}/conta`)).catch(() => {});
    assert.deepEqual([(await guardado(page)).dados.nome, (await guardado(page)).dados.zap], ['Lia', '11955554444']);
    assert.equal((await conta(s)).telefone, '11955554444');
    await s.ctx.close();
  });
  teste('conta: apagar tambem tira nome e WhatsApp deste celular', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    await s.abrir('conta'); await bt(page, 'Apagar minha conta').click(); await bt(page, 'Apagar minha conta').last().click();
    await ve(page, 'Sua conta foi apagada.');
    assert.deepEqual([(await guardado(page)).dados.nome, (await guardado(page)).dados.zap], ['', '']);
    await s.ctx.close();
  });
  teste('conta: sem conta a loja e a de sempre, e o coracao guarda neste celular', async () => {
    const s = await cena(), { page } = s;
    await s.abrir();
    await link(page, 'Entrar ou criar conta').waitFor();
    assert.equal(await page.locator('.prateleira, .oi').count(), 0);
    const perguntas = () => s.chamadas.filter((c) => /\/conta(\/|$)/.test(c)).length;
    await ate(async () => perguntas() === 1, 'aparelho novo pergunta uma vez');
    await ate(async () => (await guardado(page)).conta === false, 'guardou a resposta');
    await page.reload(); await link(page, 'Entrar ou criar conta').waitFor();
    assert.equal(perguntas(), 1, 'depois disso, sem conta nao pergunta mais');
    const c = coracao(page, 'Colar coração');
    assert.equal(await c.getAttribute('aria-pressed'), 'false');
    await c.focus(); await c.press('Enter');
    assert.equal(await c.getAttribute('aria-pressed'), 'true');
    assert.ok(await c.evaluate((e) => e === document.activeElement), 'o foco ficou no coracao');
    await coracao(page, 'Kit Dia das Mães').click();
    assert.deepEqual((await guardado(page)).favoritos, ['p:p2', 'k:k1']);
    await deixarRecadoSair(page); await aoTopo(page);
    await alvos(page, 'inicio sem conta'); await semSobra(page, 'inicio sem conta'); await s.foto('90-sem-conta-inicio');
    await link(page, 'Favoritos').click();
    await ve(page, 'Os favoritos ficam neste celular');
    assert.deepEqual(await page.locator('.grade .nome').allInnerTexts(), ['Kit Dia das Mães', 'Colar coração']);
    await alvos(page, 'favoritos'); await semSobra(page, 'favoritos'); await s.foto('91-favoritos-sem-conta');
    await coracao(page, 'Kit Dia das Mães').click();
    await coracao(page, 'Colar coração').click();
    await ve(page, 'Toque no coração de uma peça');
    await s.abrir('item/p:p2');
    await coracao(page, 'Colar coração').click();
    await s.abrir('item/p:p2');
    assert.equal(await coracao(page, 'Colar coração').getAttribute('aria-pressed'), 'true');
    await alvos(page, 'item com coracao'); await s.foto('92-item-favorito');
    await s.ctx.close();
  });

  teste('conta: criar depois do pedido, voltar depois e ver o inicio dela', async () => {
    const s = await cena(), { page } = s;
    await s.abrir(); await coracao(page, 'Creme para mãos').click();
    const p = await pedir(s);
    await ve(page, 'Quer guardar seus pedidos?');
    await ve(page, 'Não tem senha.');
    await rolar(page, '.convite'); await alvos(page, 'convite'); await semSobra(page, 'convite'); await s.foto('93-convite');
    await bt(page, 'Criar minha conta').click();
    await ve(page, 'Conta criada. Oi, Sandra!');
    await ate(async () => (await conta(s)).favoritos?.includes('p:p3') && (await conta(s)).entrega === 'retirar', 'favoritos e entrega subirem');
    const c = await conta(s);
    assert.deepEqual([c.nome, c.telefone, c.confirmada, c.pedidos.map((x) => x.id)], ['Sandra Alves', '11900001111', false, [p.id]]);
    const [cookie] = await s.ctx.cookies();
    assert.ok(cookie.httpOnly && cookie.secure);
    assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage))).includes(cookie.value));
    await rolar(page, '.convite'); await s.foto('94-conta-criada');

    // um mes depois ela volta
    await s.decidir(p.id, 'entregue', [1]);
    const q = await pedir(s, 'Creme para mãos');
    assert.equal((await conta(s)).pedidos.length, 2, 'o pedido novo ja nasce na conta');
    assert.equal(await page.getByText('Quer guardar seus pedidos?').count(), 0);
    await s.abrir();
    await ve(page, 'Oi, Sandra!');
    await link(page, 'Minha conta').waitFor();
    assert.deepEqual(await page.locator('.prateleira h2').allInnerTexts(), ['Para você', 'Comprar de novo', 'Seus favoritos']);
    assert.deepEqual(await page.locator('[data-onde=denovo] .nome').allInnerTexts(), ['Colar coração']);
    assert.ok(!(await page.locator('[data-onde=voce] .nome').allInnerTexts()).includes('Colar coração'));
    assert.ok(await page.locator('[data-onde=voce] .item').count() <= 6);
    await ve(page, 'Todas as peças');
    await ve(page, `Pedido ${q.numero}`);
    // a fileira continua para o lado, com uma peca cortada na beirada
    assert.ok(await page.locator('[data-onde=voce] .trilho').evaluate((t) => t.scrollWidth > t.clientWidth && [...t.children].some((i) => { const r = i.getBoundingClientRect(), f = t.getBoundingClientRect(); return r.left < f.right - 20 && r.right > f.right + 20; })));
    await alvos(page, 'inicio com conta'); await semSobra(page, 'inicio com conta');
    await s.foto('95-inicio-com-conta');
    await rolar(page, '[data-onde=voce]'); await s.foto('96-prateleiras');
    await rolar(page, '[data-onde=favs]'); await s.foto('97-prateleiras-fim');

    // guardar na grade nao faz a tela pular, nem leva o foco para a prateleira
    const na = page.locator('#res > .grade').getByRole('button', { name: 'Guardar nos favoritos: Kaiak Masculino 100ml' });
    await na.scrollIntoViewIfNeeded(); await na.focus();
    const y = (await na.boundingBox()).y;
    await na.press('Enter');
    assert.ok(Math.abs((await na.boundingBox()).y - y) < 1.5, 'a tela pulou');
    assert.ok(await na.evaluate((e) => e === document.activeElement));
    await ate(async () => (await conta(s)).favoritos.includes('p:p5'), 'favorito na conta');
    await na.press('Enter');
    await ate(async () => !(await conta(s)).favoritos.includes('p:p5'), 'favorito sair da conta');

    // buscando ou num tipo, so o que ela pediu
    await page.getByLabel('Buscar peça').fill('creme');
    assert.equal(await page.locator('.prateleira').count(), 0);
    await page.getByLabel('Buscar peça').fill('');
    assert.equal(await page.locator('.prateleira').count(), 3);
    await bt(page, 'Cremes').click();
    assert.equal(await page.locator('.prateleira').count(), 0);
    await bt(page, 'Tudo').click();

    await s.abrir('dados'); await ve(page, 'Sua sacola');
    await s.ctx.close();
  });

  teste('conta: minha conta, gostos, pedir de novo e meus pedidos', async () => {
    const s = await cena(), { page } = s;
    const p = await comConta(s);
    await s.decidir(p.id, 'entregue', [1]);
    const q = await pedir(s, 'Brinco argola pequena');
    await s.abrir('conta');
    await ve(page, 'Pedidos anteriores'); await ve(page, 'Em andamento');
    await ve(page, 'Usa outro celular? Peça à Joana o seu link de entrada.');
    assert.equal(await page.getByLabel('Seu nome').inputValue(), 'Sandra Alves');
    await ve(page, '(11) 90000-1111');
    await alvos(page, 'minha conta'); await semSobra(page, 'minha conta'); await s.foto('98-minha-conta');
    await page.getByLabel('Seu nome').fill('');
    await bt(page, 'Salvar o nome').click();
    await ve(page, 'Escreva seu nome.');
    await page.getByLabel('Seu nome').fill('Rosa Lima');
    await page.getByLabel('Seu nome').press('Enter');
    await ate(async () => (await conta(s)).nome === 'Rosa Lima', 'nome salvo');
    await bt(page, 'Perfumes').click();
    await bt(page, 'Kits').click();
    await page.getByRole('radio', { name: 'Quero receber' }).check();
    await ate(async () => { const c = await conta(s); return c.gostos.join() === 'Perfumes,Kits' && c.entrega === 'entregar'; }, 'gostos e entrega');
    assert.equal(await bt(page, 'Perfumes').getAttribute('aria-pressed'), 'true');
    await deixarRecadoSair(page); await rolar(page, '#h-gostos'); await s.foto('99-gostos');
    await rolar(page, '.ped'); await s.foto('100-conta-pedidos');
    await page.locator('#tela').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await s.foto('101-conta-fim');
    await s.abrir(); await page.locator('[data-onde=voce]').waitFor();
    assert.deepEqual((await page.locator('[data-onde=voce] .nome').allInnerTexts()).slice(0, 2), ['Kaiak Masculino 100ml', 'Perfume com foto']);

    // pedir de novo poe o que ainda tem e diz o que falta
    await s.abrir('pedidos');
    await ve(page, 'Pedidos anteriores');
    await alvos(page, 'meus pedidos'); await s.foto('102-meus-pedidos');
    assert.equal(await page.locator('.cart').count(), 2, 'sem repetir o da conta e o do aparelho');
    await bt(page, `Pedir de novo: pedido ${p.numero}`).click();
    await ve(page, `Pronto. O pedido ${p.numero} está na sacola.`);
    assert.deepEqual((await guardado(page)).sacola.map((l) => [l.id, l.qtd]), [['p2', 1]]);
    await s.foto('103-pedir-de-novo');
    await s.abrir('pedidos'); await bt(page, `Pedir de novo: pedido ${p.numero}`).click();
    assert.deepEqual((await guardado(page)).sacola.map((l) => l.qtd), [1], 'duas vezes nao dobra');
    await s.publicar({ livre: { ...LIVRE, p2: 0 } });
    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), sacola: [] })), `loja:${SLUG}`);
    await s.abrir('pedidos'); await bt(page, `Pedir de novo: pedido ${p.numero}`).click();
    await ve(page, `O que estava no pedido ${p.numero} não está disponível agora.`);
    assert.deepEqual((await guardado(page)).sacola, []);
    // o dado do pedido vem da conta, mesmo num aparelho que esqueceu o que ela digitou
    await s.publicar();
    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ conta: true, sacola: [{ t: 'p', id: 'p3', qtd: 1, preco: 2590 }] })), `loja:${SLUG}`);
    await s.abrir('dados');
    await ate(async () => (await page.getByLabel('Seu nome').inputValue()) === 'Rosa Lima', 'dados preenchidos');
    assert.equal(await page.getByLabel('Seu WhatsApp, com DDD').inputValue(), '(11) 90000-1111');
    assert.ok(await page.getByRole('radio', { name: /Quero receber/ }).isChecked());
    await page.getByText('Ler sobre privacidade').click();
    await ve(page, 'Se você apagar a conta, seu nome, gostos e favoritos somem na hora.');
    await s.pedidos().then((l) => assert.ok(l.some((x) => x.id === q.id)));
    await s.ctx.close();
  });

  teste('conta no aparelho A, link de entrada no B, e o B mostra o pedido do A', async () => {
    const a = await cena();
    const p = await comConta(a);
    const hash = await linkDe(a);
    const b = await cena(); b.fetch = a.fetch; b.pedir = a.pedir;
    const { page } = b, ENTRAR = `POST /v1/lojas/${SLUG}/entrar`;
    await b.abrir(); await coracao(page, 'Batom vermelho').click();
    await b.abrir(hash);
    await ve(page, 'Entrar como Sandra?');
    await ve(page, '(11) 9••••-1111');
    assert.ok(page.url().endsWith('#entrar'), 'o codigo saiu do endereco: ' + page.url());
    assert.ok(!b.chamadas.includes(ENTRAR), 'nao entra sozinho');
    assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage))).includes(hash.split('/')[1]));
    assert.equal(await conta(b), 401);
    await alvos(page, 'entrar por link'); await semSobra(page, 'entrar por link'); await b.foto('104-entrar-como');
    await bt(page, 'Entrar').click();
    await ve(page, 'Oi, Sandra!');
    await ve(page, `Pedido ${p.numero}`);
    await ve(page, 'Você entrou na sua conta');
    const c = await conta(b);
    assert.ok(c.confirmada);
    assert.deepEqual(c.pedidos.map((x) => x.id), [p.id]);
    await ate(async () => (await conta(b)).favoritos.includes('p:p4'), 'favorito do B subir');
    await deixarRecadoSair(page); await b.foto('105-b-inicio');
    await b.abrir('pedidos'); await ve(page, `Pedido ${p.numero}`); await ve(page, 'Esperando a Joana'); await b.foto('106-b-pedido-do-a');
    await b.abrir('conta');
    await ve(page, 'Pedidos') ;
    assert.equal(await page.getByText('Usa outro celular?').count(), 0, 'conta confirmada nao precisa do aviso');
    await link(page, new RegExp(`Pedido ${p.numero}`)).click();
    await link(page, 'Meus pedidos').waitFor();

    // A nao provou o numero: pedido feito noutro aparelho com o mesmo telefone nao aparece nele
    const c2 = await cena(); c2.fetch = a.fetch; c2.pedidos = a.pedidos;
    const outro = await pedir(c2, 'Creme para mãos');
    assert.deepEqual((await conta(a)).pedidos.map((x) => x.id), [p.id]);
    // B provou: ve todos os do telefone, o do A e o feito depois sem conta
    await b.abrir('pedidos'); await ve(page, `Pedido ${outro.numero}`); await ve(page, `Pedido ${p.numero}`);
    assert.deepEqual((await conta(b)).pedidos.map((x) => x.id), [outro.id, p.id]);
    await c2.ctx.close();

    // o mesmo link nao vale duas vezes
    const x = await cena(); x.fetch = a.fetch;
    await x.abrir(hash);
    await ve(x.page, 'Este link não vale mais');
    await ve(x.page, 'só funciona uma vez');
    const zap = new URL(await link(x.page, 'Pedir outro link').getAttribute('href'));
    assert.equal(zap.origin + zap.pathname, 'https://wa.me/5511900001234');
    await alvos(x.page, 'link vencido'); await x.foto('107-link-vencido');
    await x.abrir('entrar/xyz'); await ve(x.page, 'Este link não vale mais');

    // "nao sou eu" nao gasta o link
    const h2 = await linkDe(a);
    await x.abrir(h2);
    await bt(x.page, 'Não sou eu').click();
    await ve(x.page, 'Tudo bem, ninguém entrou');
    assert.equal(await conta(x), 401);
    await x.foto('108-nao-sou-eu');
    assert.ok(!x.chamadas.includes(ENTRAR));
    // sem internet, o link continua valendo
    x.intercepta = async (ch, rota) => { if (ch !== `${ENTRAR}/ver`) return false; await rota.abort('internetdisconnected'); return true; };
    await x.abrir(h2); await ve(x.page, 'O link continua valendo');
    x.intercepta = null;
    await bt(x.page, 'Tentar de novo').click();
    await ve(x.page, 'Entrar como Sandra?');
    await a.ctx.close(); await b.ctx.close(); await x.ctx.close();
  });

  teste('conta: entrar sem link, criar pela tela e conta que este celular ja tinha', async () => {
    const s = await cena(), { page } = s;
    await s.abrir();
    await link(page, 'Entrar ou criar conta').click();
    await ve(page, 'A loja não tem senha.');
    const zap = new URL(await link(page, 'Pedir o link à Joana').getAttribute('href'));
    assert.equal(zap.searchParams.get('text'), 'Oi, Joana! Quero entrar na minha conta da loja neste celular.');
    await bt(page, 'Criar conta').click();
    await ve(page, 'Escreva seu nome.'); await ve(page, 'Confira o número.');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'nome');
    await alvos(page, 'entrar'); await semSobra(page, 'entrar'); await s.foto('109-entrar');
    await page.getByLabel('Seu nome').fill('Lia');
    await page.getByLabel('Seu WhatsApp, com DDD').pressSequentially('11900002222');
    await page.getByLabel('Seu nome').press('Enter');
    await ve(page, 'Você ainda não tem pedido.');
    assert.equal((await conta(s)).nome, 'Lia');
    // o celular esqueceu, mas o cookie ficou: ao abrir a loja reencontra a conta
    await page.evaluate(() => localStorage.clear());
    await s.abrir(); await ve(page, 'Oi, Lia!'); await link(page, 'Minha conta').waitFor();
    // e se a pergunta nao chegar e ela pedir assim mesmo, o convite nao da erro
    await page.evaluate(() => localStorage.clear());
    s.intercepta = async (c, rota) => { if (c !== `GET /v1/lojas/${SLUG}/conta`) return false; await rota.abort('internetdisconnected'); return true; };
    await pedir(s);
    s.intercepta = null;
    await bt(page, 'Criar minha conta').click();
    await ve(page, 'Conta criada. Oi, Lia!');
    await s.ctx.close();
  });

  teste('conta: agora nao, sair e apagar', async () => {
    const s = await cena(), { page } = s;
    await pedir(s);
    await bt(page, 'Agora não').click();
    assert.equal(await page.getByText('Quer guardar seus pedidos?').count(), 0);
    await page.reload(); await ve(page, 'Pedido enviado');
    assert.equal(await page.getByText('Quer guardar seus pedidos?').count(), 0, 'some de vez naquele pedido');

    const p = await comConta(s, 'Creme para mãos');
    await s.abrir(); await coracao(page, 'Colar coração').click();
    await ate(async () => (await conta(s)).favoritos.length === 1, 'favorito');
    await bt(page, 'Pôr na sacola: Kaiak Masculino 100ml').click();
    await s.abrir('conta');
    await bt(page, 'Sair deste celular').click();
    await ve(page, 'Seus pedidos somem deste celular. Para voltar, peça à Joana o seu link de entrada.');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'h-perg');
    await alvos(page, 'pergunta sair'); await s.foto('110-sair');
    await bt(page, 'Continuar na conta').click();
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Sair deste celular');
    await bt(page, 'Sair deste celular').click();
    await bt(page, 'Sair').click();
    await ve(page, 'Você saiu da conta neste celular.');
    await link(page, 'Entrar ou criar conta').waitFor();
    assert.equal(await conta(s), 401);
    let g = await guardado(page);
    assert.deepEqual([g.conta, g.favoritos, g.dados.zap, g.sacola.length], [false, [], '', 1]);
    assert.deepEqual([g.meus.some((m) => m.id === p.id), g.dados.nome, g.dono], [false, '', ''], 'sair leva os pedidos e o nome desta conta, confirmada ou nao');

    await s.abrir('entrar');
    await page.getByLabel('Seu nome').fill('Lia');
    await page.getByLabel('Seu WhatsApp, com DDD').pressSequentially('11900002222');
    await bt(page, 'Criar conta').click();
    await ve(page, 'Minha conta');
    await s.abrir(); await coracao(page, 'Colar coração').click();
    await s.abrir('conta');
    await bt(page, 'Apagar minha conta').click();
    await ve(page, 'Apagar sua conta?');
    await s.foto('111-apagar');
    await bt(page, 'Manter a conta').click();
    await bt(page, 'Apagar minha conta').click();
    // sem resposta, nada muda
    s.intercepta = async (c, rota) => { if (c !== `DELETE /v1/lojas/${SLUG}/conta`) return false; await rota.abort('internetdisconnected'); return true; };
    await bt(page, 'Apagar minha conta').click();
    await ve(page, 'Sem internet. Nada mudou.');
    assert.equal((await conta(s)).nome, 'Lia');
    s.intercepta = null;
    await bt(page, 'Apagar minha conta').click();
    await ve(page, 'Sua conta foi apagada.');
    assert.equal(await conta(s), 401);
    g = await guardado(page);
    assert.deepEqual([g.conta, g.favoritos, g.sacola.length], [false, [], 1]);
    await s.ctx.close();
  });

  teste('conta: servidor da conta fora do ar e 401 nao atrapalham a loja', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    await s.abrir(); await coracao(page, 'Creme para mãos').click();
    await ate(async () => (await conta(s)).favoritos.length === 1, 'favorito');
    s.intercepta = async (c, rota) => { if (!/\/v1\/lojas\/[^/]+\/(conta|entrar)/.test(c)) return false; await rota.fulfill({ status: 500, contentType: 'application/json', body: '{"erro":"servidor"}' }); return true; };
    await s.abrir();
    await page.locator('#res .grade').waitFor();
    assert.equal(await page.locator('.prateleira, .oi').count(), 0);
    await coracao(page, 'Colar coração').click();
    await ve(page, 'Ficou só neste celular. A conta recebe quando a internet voltar.');
    await bt(page, 'Pôr na sacola: Kaiak Masculino 100ml').click();
    await s.abrir('dados'); await enviar(page).click(); await ve(page, 'Pedido enviado');
    await s.abrir('conta');
    await ve(page, 'Não deu para abrir sua conta agora. A loja continua funcionando.');
    await alvos(page, 'conta fora'); await s.foto('112-conta-fora');
    s.intercepta = null;
    await bt(page, 'Tentar de novo').click();
    await ve(page, 'Em andamento');
    // o coracao tocado com o servidor fora sobe quando ele volta
    await ate(async () => (await conta(s)).favoritos.join() === 'p:p3,p:p2', 'favorito pendente');

    // o aparelho foi desligado da conta (401): a tela desliga sem perder sacola nem favoritos
    await s.abrir(); await bt(page, 'Pôr na sacola: Brinco argola pequena').click();
    await ve(page, 'Oi, Sandra!');
    await s.ctx.clearCookies();
    await s.abrir();
    await link(page, 'Entrar ou criar conta').waitFor();
    assert.equal(await page.locator('.prateleira, .oi').count(), 0);
    const g = await guardado(page);
    assert.deepEqual([g.conta, g.favoritos, g.sacola.map((l) => l.id)], [false, ['p:p3', 'p:p2'], ['p1']]);
    await link(page, 'Entrar ou criar conta').click();
    await ve(page, 'Entrar na sua conta');
    await s.ctx.close();
    // loja fechada: a conta abre mesmo assim
    const f = await cena(); await comConta(f); await f.publicar({ aberta: false });
    await f.abrir(); await link(f.page, 'Minha conta').click(); await ve(f.page, 'Em andamento');
    await f.ctx.close();
  });

  teste('conta: nome com HTML aparece como texto', async () => {
    const s = await cena(), { page } = s;
    await s.abrir('entrar');
    await page.getByLabel('Seu nome').fill('<img src=x onerror=window.pwned=1>');
    await page.getByLabel('Seu WhatsApp, com DDD').pressSequentially('11900002222');
    await bt(page, 'Criar conta').click();
    await ve(page, 'Minha conta');
    await s.abrir(); await ve(page, 'Oi, <img!');
    const x = await cena(); x.fetch = s.fetch;
    await x.abrir(await linkDe(s, '11900003333', '<b>Lia</b>'));
    await ve(x.page, 'Entrar como <b>Lia</b>?');
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.equal(await page.locator('#app img[src="x"]').count() + await x.page.locator('#tela b:text-is("Lia")').count(), 0);
    await s.ctx.close(); await x.ctx.close();
  });

  teste('conta em 390 px, 320 px e letra grande', async () => {
    for (const [largura, altura, letra, n] of [[390, 780, 0, '390'], [320, 640, 0, '320'], [320, 700, 30, 'grande'], [390, 780, 24, 'media']]) {
      const s = await cena({ largura, altura, letra }), { page } = s;
      const ver = async (onde, nome, q) => { await deixarRecadoSair(page); if (q) await rolar(page, q); await semSobra(page, `${n} ${onde}`); await alvos(page, `${n} ${onde}`); await s.foto(`c-${n}-${nome}`); };
      await s.abrir(); await coracao(page, 'Kit Dia das Mães').click(); await aoTopo(page); await ver('sem conta', '01-sem-conta');
      await ver('kit', '02-kit', '.largo');
      const p = await pedir(s);
      await ver('convite', '03-convite', '.convite');
      await bt(page, 'Criar minha conta').click(); await ve(page, 'Conta criada');
      await s.decidir(p.id, 'entregue', [1]);
      await pedir(s, 'Creme para mãos');
      await s.abrir(); await page.locator('[data-onde=denovo]').waitFor(); await ver('inicio', '04-inicio');
      await ver('prateleiras', '05-prateleiras', '[data-onde=voce]');
      await ver('comprar de novo', '06-denovo', '[data-onde=denovo]');
      await ver('favoritos na inicial', '07-favs', '[data-onde=favs]');
      await s.abrir('conta'); await page.locator('.cart').first().waitFor(); await ver('conta', '08-conta');
      await ver('gostos', '09-gostos', '#h-gostos');
      await ver('pedidos da conta', '10-pedidos', '.ped');
      await page.locator('#tela').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await ver('fim da conta', '11-fim');
      await bt(page, 'Apagar minha conta').click(); await ver('apagar', '12-apagar');
      await s.abrir('favoritos'); await ver('favoritos', '13-favoritos');
      await s.abrir('item/k:k1'); await ver('item', '14-item');
      await s.ctx.close();
      const x = await cena({ largura, altura, letra });
      const verX = async (onde, nome) => { await semSobra(x.page, `${n} ${onde}`); await alvos(x.page, `${n} ${onde}`); await x.foto(`c-${n}-${nome}`); };
      await x.abrir('entrar'); await verX('entrar', '15-entrar');
      await x.abrir(await linkDe(x)); await ve(x.page, 'Entrar como Sandra?'); await verX('link', '16-link');
      await x.abrir('entrar/' + '0'.repeat(64)); await ve(x.page, 'não vale mais'); await verX('vencido', '17-vencido');
      await x.ctx.close();
    }
  });

  /* ---------- correcoes da 1.15 ---------- */
  const L = `/v1/lojas/${SLUG}`;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const semConta = (page) => page.evaluate((k) => localStorage.removeItem(k), `loja:${SLUG}`);
  const meter = (page, k, v) => page.evaluate(([c, o]) => localStorage.setItem(c, JSON.stringify(o)), [k || `loja:${SLUG}`, v]);
  const cookieConta = async (s) => { const c = (await s.ctx.cookies()).find((x) => x.name === `conta_${SLUG}`); return { cookie: `${c.name}=${c.value}` }; };
  /** Guarda a resposta de uma rota: o servidor ja respondeu, a pagina so recebe quando soltar. */
  function segurar(s, chamada) {
    let soltar; const porta = new Promise((r) => { soltar = r; });
    const h = { soltar, chegou: 0 };
    s.intercepta = async (c, rota, passar) => { if (c !== chamada || h.chegou) return false; h.chegou++; const r = await passar(); await porta; await rota.fulfill(r); return true; };
    return h;
  }
  const cortar = (s, chamada) => { s.intercepta = async (c, rota) => { if (c !== chamada) return false; await rota.abort('internetdisconnected'); return true; }; };

  teste('correcao R1: nada de uma conta passa para outra no mesmo aparelho', async () => {
    const s = await cena(), { page } = s;
    const p = await comConta(s);
    await s.abrir(); await coracao(page, 'Batom vermelho').click();
    await ate(async () => (await conta(s)).favoritos.length === 1, 'favorito');
    // troca direta, com a leitura da conta falhando: os favoritos da Sandra nao sobem para a Lia
    const h = await linkDe(s, '11900002222', 'Lia');
    cortar(s, `GET ${L}/conta`);
    await s.abrir(h); await bt(page, 'Entrar').click(); await ve(page, 'Oi, Lia!');
    s.intercepta = null; await espera(400);
    assert.deepEqual((await conta(s)).favoritos, []);
    let t = await page.locator('#tela').innerText();
    assert.ok(!t.includes(`Pedido ${p.numero}`) && !t.includes('Seus favoritos'), t.slice(0, 300));
    await s.abrir('pedidos'); await ve(page, 'Você ainda não tem pedido.');
    await s.abrir('favoritos'); await ve(page, 'Toque no coração de uma peça');
    // o pedido da Sandra continua guardado, so nao aparece para a Lia
    assert.ok((await guardado(page)).meus.some((m) => m.id === p.id && m.fone === '11900001111'));
    // sair leva o que e da Lia e deixa a sacola; sem conta, o pedido guardado volta a aparecer
    await s.abrir(); await coracao(page, 'Creme para mãos').click();
    await bt(page, 'Pôr na sacola: Kaiak Masculino 100ml').click();
    await s.abrir('conta'); await bt(page, 'Sair deste celular').click(); await bt(page, 'Sair').click();
    await ve(page, 'Você saiu da conta neste celular.');
    const g = await guardado(page);
    assert.deepEqual([g.favoritos, g.dados.nome, g.dados.zap, g.sacola.length, g.meus.map((m) => m.id)], [[], '', '', 1, [p.id]]);
    // entrada antiga, sem telefone: so sem conta
    await meter(page, null, { conta: true, dono: '11900002222', meus: [{ id: p.id, numero: p.numero, criado: '' }] });
    cortar(s, `GET ${L}/conta`);
    await s.abrir('pedidos'); await ve(page, 'Não deu para abrir sua conta agora.');
    assert.equal(await page.locator('.cart').count(), 0);
    await s.ctx.close();
  });

  teste('correcao R2: resposta velha nao desliga a conta nova', async () => {
    const s = await cena(), { page } = s;
    const h = segurar(s, `GET ${L}/conta`);
    await s.abrir('entrar');
    await page.getByLabel('Seu nome').fill('Lia');
    await page.getByLabel('Seu WhatsApp, com DDD').pressSequentially('11900002222');
    await bt(page, 'Criar conta').click();
    await espera(400); h.soltar();
    await ve(page, 'Minha conta'); await ve(page, '(11) 90000-2222');
    await espera(400);
    assert.equal((await guardado(page)).conta, true);
    assert.equal((await conta(s)).nome, 'Lia');
    await s.ctx.close();
  });

  teste('correcao R3: so diz que salvou quando o servidor confirma', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    await s.abrir('conta'); await page.locator('.cart').first().waitFor();
    cortar(s, `PUT ${L}/conta`);
    await deixarRecadoSair(page);
    await page.getByLabel('Seu nome').fill('Rosa');
    await bt(page, 'Salvar o nome').click();
    await ve(page, 'Não salvou. Confira a internet e tente de novo.');
    assert.equal(await page.getByText('Nome salvo.').count(), 0);
    await deixarRecadoSair(page);
    await bt(page, 'Perfumes').click();
    await ve(page, 'Não salvou.');
    await ate(async () => (await bt(page, 'Perfumes').getAttribute('aria-pressed')) === 'false', 'marca desfeita');
    await page.getByRole('radio', { name: 'Quero receber' }).check();
    await ate(async () => !(await page.getByRole('radio', { name: 'Quero receber' }).isChecked()), 'entrega desfeita');
    const c = await conta(s);
    assert.deepEqual([c.nome, c.gostos], ['Sandra Alves', []]);
    // 409 ocupado conta como nao salvou
    s.intercepta = async (ch, rota) => { if (ch !== `PUT ${L}/conta`) return false; await rota.fulfill({ status: 409, contentType: 'application/json', body: '{"erro":"ocupado"}' }); return true; };
    await deixarRecadoSair(page); await bt(page, 'Kits').click(); await ve(page, 'Não salvou.');
    await s.ctx.close();
  });

  teste('correcao R4: apagar com o aparelho ja desligado diz que nao apagou', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    await s.abrir('conta'); await bt(page, 'Apagar minha conta').click();
    await ve(page, 'saem em até 90 dias depois da última mudança neles. Se houver pagamento em aberto ou outra conta com este número, demoram mais.');
    const cookies = await s.ctx.cookies(); await s.ctx.clearCookies();
    await bt(page, 'Apagar minha conta').click();
    await ve(page, 'Este celular já não estava na conta. Ela não foi apagada.');
    await ve(page, 'peça à Joana o seu link');
    assert.equal(await page.getByText('Sua conta foi apagada.').count(), 0);
    await alvos(page, 'nao apagada'); await semSobra(page, 'nao apagada'); await s.foto('113-nao-apagada');
    await s.ctx.addCookies(cookies);
    assert.equal((await conta(s)).nome, 'Sandra Alves');
    await s.ctx.close();
  });

  teste('correcao R5: prazos ditos como sao, com e sem conta', async () => {
    const s = await cena(), { page } = s;
    await s.abrir(); await bt(page, 'Pôr na sacola: Kaiak Masculino 100ml').click(); await s.abrir('dados');
    await page.getByText('Ler sobre privacidade').click();
    await ve(page, 'Se este número tiver conta na loja, o pedido fica até 1 ano.');
    await s.abrir('entrar'); await page.getByLabel('Seu nome').fill('Lia');
    await page.getByLabel('Seu WhatsApp, com DDD').pressSequentially('11900002222'); await bt(page, 'Criar conta').click();
    await ve(page, 'Cada pedido fica guardado por até 1 ano (com pagamento em aberto, pode ser mais).');
    await ve(page, 'A conta é apagada depois de 1 ano sem uso.');
    await ve(page, 'com pagamento em aberto ou outra conta com este número, demoram mais.');
    await s.ctx.close();
  });

  teste('correcao R6 e R11: memoria limpa reencontra a conta, e dois aparelhos nao se apagam', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    await s.abrir(); await coracao(page, 'Batom vermelho').click();
    await ate(async () => (await conta(s)).favoritos.length === 1, 'favorito');
    await semConta(page);
    const h = segurar(s, `GET ${L}/conta`);
    await s.abrir(); await coracao(page, 'Colar coração').click(); h.soltar();
    await ve(page, 'Oi, Sandra!');
    await ate(async () => (await conta(s)).favoritos.join() === 'p:p4,p:p2', 'o marcado antes sobe junto');
    // outro aparelho guarda mais um enquanto este esta com a copia velha
    const r = await s.pedir(`${L}/conta`, { metodo: 'PUT', cabecalhos: await cookieConta(s), corpo: { favoritar: ['p:p3'] } });
    assert.equal(r.status, 200);
    await coracao(page, 'Kit Dia das Mães').click();
    await ate(async () => (await conta(s)).favoritos.join() === 'p:p4,p:p2,p:p3,k:k1', 'nada se perde');
    await ate(async () => (await coracao(page, 'Creme para mãos').getAttribute('aria-pressed')) === 'true', 'a tela segue a conta');
    await coracao(page, 'Batom vermelho').click();
    await ate(async () => (await conta(s)).favoritos.join() === 'p:p2,p:p3,k:k1', 'tirar so o tirado');
    await s.ctx.close();
  });

  teste('correcao R7: a conta que chega depois nao empurra o que ela esta olhando', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    await s.abrir(); await coracao(page, 'Creme para mãos').click();
    await ate(async () => (await conta(s)).favoritos.length === 1, 'favorito');
    const h = segurar(s, `GET ${L}/conta`);
    await s.abrir(); await page.locator('#res > .grade').waitFor();
    const item = page.locator('#res > .grade .item').nth(2);
    // a pintura pode trocar o cartao entre achar e rolar: repete ate a rolagem pegar num cartao que esta na tela
    await ate(() => item.evaluate((e) => { e.scrollIntoView({ block: 'center' }); return e.isConnected && document.querySelector('#tela').scrollTop > 5; }), 'rolou');
    const y = (await item.boundingBox()).y;
    h.soltar(); await page.locator('[data-onde=voce]').waitFor();
    assert.ok(Math.abs((await item.boundingBox()).y - y) < 2, `pulou ${(await item.boundingBox()).y - y}`);
    await s.ctx.close();
  });

  teste('correcao R9: resposta perdida ao entrar, o segundo toque entra', async () => {
    const s = await cena(), { page } = s;
    const h = await linkDe(s);
    await s.abrir(h); await ve(page, 'Entrar como Sandra?');
    await ve(page, 'Ao entrar, os seus pedidos aparecem neste celular.');
    await page.getByText('Ler sobre privacidade').click(); await ve(page, 'A conta é apagada depois de 1 ano sem uso.');
    let perdidas = 0;
    s.intercepta = async (c, rota, passar) => { if (c !== `POST ${L}/entrar` || perdidas) return false; perdidas++; await passar(); await rota.abort('connectionreset'); return true; };
    await bt(page, 'Entrar').click(); await ve(page, 'Sem internet.');
    await bt(page, 'Entrar').click(); await ve(page, 'Oi, Sandra!');
    assert.equal(perdidas, 1);
    await s.ctx.close();
  });

  teste('correcao R10: outra aba troca de conta, e nada e escrito na conta errada', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    await s.abrir('conta'); await page.locator('.cart').first().waitFor();
    // troca sem esta tela saber (so o cookie mudou): salvar o nome nao renomeia a Lia
    const l = await s.pedir(`${L}/conta`, { metodo: 'POST', corpo: { nome: 'Lia', telefone: '11900002222' } });
    const [nome, valor] = l.headers.get('set-cookie').split(';')[0].split('=');
    const antigo = await cookieConta(s);
    await s.ctx.addCookies([{ name: nome, value: valor, domain: 'loja.teste', path: '/', httpOnly: true, secure: true }]);
    await page.getByLabel('Seu nome').fill('Rosa');
    await bt(page, 'Salvar o nome').click();
    await ve(page, 'Este celular mudou de conta.');
    assert.equal((await conta(s)).nome, 'Lia');
    await ate(async () => (await page.getByLabel('Seu nome').inputValue()) === 'Lia', 'a tela mostra a conta atual');
    assert.equal((await (await s.pedir(`${L}/conta`, { cabecalhos: antigo })).json()).nome, 'Sandra Alves');
    // outra aba entra em outra conta: esta se atualiza
    const b = await s.ctx.newPage(); await b.clock.install();
    const h = await linkDe(s, '11900001111', 'Sandra Alves');
    await b.goto(`${BASE}/${SLUG}#${h}`); await b.getByRole('button', { name: 'Entrar', exact: true }).click();
    await b.getByText('Oi, Sandra!').waitFor();
    await ate(async () => (await page.getByLabel('Seu nome').inputValue()) === 'Sandra Alves', 'a primeira aba acompanha');
    await s.ctx.close();
  });

  teste('correcao R11: conta com 100 favoritos, a tela segue a conta e avisa', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    await s.abrir(); await coracao(page, 'Creme para mãos').click();
    await ate(async () => (await conta(s)).favoritos.length === 1, 'favorito');
    // outro aparelho enche a lista enquanto este tem a copia velha
    const r = await s.pedir(`${L}/conta`, { metodo: 'PUT', cabecalhos: await cookieConta(s), corpo: { favoritar: Array.from({ length: 99 }, (_, i) => `p:x${i}`) } });
    assert.equal(r.status, 200);
    await deixarRecadoSair(page);
    await coracao(page, 'Colar coração').click();
    await ve(page, 'A conta já tem 100 favoritos. Tire um para guardar outro.');
    await ate(async () => (await coracao(page, 'Colar coração').getAttribute('aria-pressed')) === 'false', 'o coracao volta');
    assert.equal((await conta(s)).favoritos.includes('p:p2'), false);
    await s.ctx.close();
  });

  teste('correcao R12: o foco nao se perde quando a peca sai da prateleira', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    await s.abrir(); const na = page.locator('[data-onde=voce] .coracao').first(); await na.waitFor();
    const ref = await na.getAttribute('data-ref');
    await na.focus(); await na.press('Enter');
    await ate(async () => (await page.locator(`[data-onde=voce] .coracao[data-ref="${ref}"]`).count()) === 0, 'saiu da fileira');
    assert.ok(await page.evaluate(() => { const e = document.activeElement; return !!e.closest('[data-onde=voce]') || e.id === 'h-todas'; }), await page.evaluate(() => document.activeElement.outerHTML.slice(0, 120)));
    await s.ctx.close();
  });

  teste('correcao: Minha conta comeca pelos pedidos; loja fechada com conta', async () => {
    const s = await cena(), { page } = s;
    const p = await comConta(s);
    await s.decidir(p.id, 'entregue', [1]);
    await pedir(s, 'Creme para mãos');
    await s.abrir(); await coracao(page, 'Batom vermelho').click();
    await s.abrir('conta'); await page.locator('.cart').nth(1).waitFor();
    const h2 = await page.locator('#tela h2').allInnerTexts();
    assert.deepEqual(h2.slice(0, 3), ['Em andamento', 'Pedidos anteriores', 'Do que você gosta?'], h2.join('|'));
    const t = await page.locator('#tela').innerText(), em = (x) => { const i = t.indexOf(x); assert.ok(i >= 0, x); return i; };
    const ordem = ['Em andamento', 'Pedidos anteriores', 'Seus favoritos', 'Do que você gosta?', 'O que você marcar aparece em Para você.', 'Como você prefere receber?', 'Seu nome', 'Seu WhatsApp', 'Usa outro celular?', 'Sair deste celular', 'Apagar minha conta', 'Privacidade:'].map(em);
    assert.deepEqual(ordem, [...ordem].sort((a, b) => a - b));
    await s.publicar({ aberta: false });
    await s.abrir(); await ve(page, 'Oi, Sandra!'); await ve(page, 'Fechada no momento');
    await alvos(page, 'fechada'); await semSobra(page, 'fechada'); await s.foto('114-fechada-com-conta');
    await link(page, 'Meus pedidos').click(); await ve(page, 'Em andamento');
    await s.ctx.close();
  });

  teste('correcao: a primeira peca aparece cedo', async () => {
    const topo = (page) => page.locator('#res .item').first().evaluate((e) => Math.round(e.getBoundingClientRect().top));
    for (const [largura, altura, letra, n, max] of [[390, 780, 0, '390', 345], [320, 640, 0, '320', 0], [320, 700, 30, 'grande', 0]]) {
      const s = await cena({ largura, altura, letra }), { page } = s;
      const medir = async (caso, limite) => {
        await deixarRecadoSair(page); await aoTopo(page);
        const y = await topo(page), fim = await page.evaluate(() => { const r = document.querySelector('#pe').getBoundingClientRect(); return r.height ? r.top : innerHeight; });
        console.log(`     primeira peca ${n} ${caso}: ${y} px (tela util ate ${Math.round(fim)})`);
        await semSobra(page, `${n} ${caso}`); await alvos(page, `${n} ${caso}`); await s.foto(`p-${n}-${caso}`);
        if (limite) assert.ok(y <= limite, `${n} ${caso}: ${y} > ${limite}`);
        assert.ok(y < fim - 24, `${n} ${caso}: nenhuma peca na primeira tela (${y})`);
      };
      await s.abrir(); await page.locator('#res .item').first().waitFor();
      await medir('sem-conta', max);
      await coracao(page, 'Colar coração').click(); await medir('sem-conta-com-favorito', max);
      if (n === 'grande') { await s.ctx.close(); continue; }
      await comConta(s); await s.abrir(); await page.locator('.meu').first().waitFor();
      await medir('com-conta-e-pedido', max && 460);
      await s.ctx.close();
    }
  });

  /* ---------- 1.17: telefone, aviso ao sair do campo, esqueleto e toque ---------- */
  const ZAP = 'Seu WhatsApp, com DDD';
  const naSacola = async (s) => { await s.abrir(); await bt(s.page, 'Pôr na sacola: Colar coração').click(); await s.abrir('dados'); };
  /** Toque de verdade, perto do alto do alvo: se algo entrar acima no meio do toque, o dedo cai fora. */
  const tocarNoAlto = async (page, alvo) => { await alvo.scrollIntoViewIfNeeded(); const c = await alvo.boundingBox(); await page.mouse.move(c.x + c.width / 2, c.y + 4); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); };
  const colar = (campo, texto) => campo.evaluate((e, t) => { e.focus(); e.value = t; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' })); }, texto);

  teste('telefone: colar ou digitar com +55 nao corta o numero', async () => {
    const s = await cena(), { page } = s;
    await naSacola(s);
    const zap = page.getByLabel(ZAP);
    for (const [escrito, mostra] of [['+55 11 98888-7766', '(11) 98888-7766'], ['+55 (11) 98888-7766', '(11) 98888-7766'], ['005511988887766', '(11) 98888-7766'], ['055 11 98888-7766', '(11) 98888-7766'], ['011 98888-7766', '(11) 98888-7766'], ['+55 11 3456-7890', '(11) 3456-7890'], ['55 98765-4321', '(55) 98765-4321'], ['+55 55 98765-4321', '(55) 98765-4321']]) {
      await colar(zap, escrito);
      assert.equal(await zap.inputValue(), mostra, 'colado ' + escrito);
      await zap.fill(''); await zap.fill(escrito);   // preenchimento automatico
      assert.equal(await zap.inputValue(), mostra, 'preenchido ' + escrito);
      await zap.fill(''); await zap.pressSequentially(escrito); await zap.blur();
      await ate(async () => (await zap.inputValue()) === mostra, 'digitado ' + escrito);
    }
    // comprido demais fica como esta e e recusado, nunca cortado
    await zap.fill(''); await zap.pressSequentially('119888877665');
    assert.equal((await zap.inputValue()).replace(/\D/g, ''), '119888877665');
    await zap.fill(''); await zap.pressSequentially('+55 11 98888-7766');
    await page.getByLabel('Seu nome').fill('Lia'); await page.getByRole('radio', { name: /Vou retirar/ }).check();
    await enviar(page).click();
    await ve(page, 'Pedido enviado');
    assert.equal((await s.pedidos())[0].telefone, '11988887766');
    await s.ctx.close();
  });

  teste('aviso ao sair do campo: WhatsApp, so o escrito, some ao corrigir e o toque vale', async () => {
    for (const [largura, altura, letra, n] of [[390, 780, 0, '390'], [320, 700, 0, '320'], [320, 700, 30, 'grande']]) {
      const s = await cena({ largura, altura, letra }), { page } = s;
      await naSacola(s);
      const zap = page.getByLabel(ZAP), erro = page.locator('#e-zap');
      // passou pelo campo vazio: nada
      await zap.focus(); await zap.blur(); await page.waitForTimeout(100);
      assert.equal(await erro.count(), 0);
      await zap.pressSequentially('1198');
      assert.equal(await erro.count(), 0, 'nada enquanto escreve');
      // um toque so na opcao, logo abaixo: o aviso entra depois
      await tocarNoAlto(page, page.locator('label.op').first());
      assert.ok(await page.getByRole('radio', { name: /Vou retirar/ }).isChecked(), 'o toque nao se perdeu');
      await erro.waitFor();
      assert.equal(await erro.innerText(), 'Confira o número. Precisa do DDD e do telefone.');
      assert.equal(await zap.getAttribute('aria-invalid'), 'true');
      assert.equal(await zap.getAttribute('aria-describedby'), 'e-zap');
      assert.notEqual(await page.evaluate(() => document.activeElement.id), 'zap', 'o foco nao e puxado de volta');
      await semSobra(page, 'aviso ' + n); await zap.scrollIntoViewIfNeeded(); await s.foto(`117-aviso-zap-${n}`);
      await zap.focus(); await zap.press('End'); await zap.pressSequentially('888');
      assert.equal(await erro.count(), 1, 'ainda incompleto: o aviso fica');
      await zap.pressSequentially('7766');
      assert.equal(await erro.count(), 0, 'corrigiu: some na hora');
      assert.equal(await zap.getAttribute('aria-invalid'), null);
      await s.ctx.close();
    }
  });

  teste('aviso ao sair do campo: criar conta com um toque so', async () => {
    const s = await cena(), { page } = s;
    await s.abrir('entrar');
    const zap = page.getByLabel(ZAP), criar = bt(page, 'Criar conta');
    await zap.pressSequentially('1198');
    // o botao fica abaixo do campo: o toque precisa valer (e conferir tudo)
    await tocarNoAlto(page, criar);
    await ve(page, 'Escreva seu nome.');
    await ve(page, 'Confira o número.');
    await page.getByLabel('Seu nome').fill('Lia');
    assert.equal(await page.locator('#e-nome').count(), 0);
    await zap.fill(''); await zap.pressSequentially('11900002222');
    assert.equal(await page.locator('#e-zap').count(), 0, 'corrigiu: some tambem na tela de criar');
    await zap.fill(''); await zap.pressSequentially('119'); await page.getByLabel('Seu nome').focus();
    await page.locator('#e-zap').waitFor();
    await zap.fill(''); await zap.pressSequentially('11900002222');
    await tocarNoAlto(page, criar);
    await page.getByRole('heading', { name: 'Minha conta' }).waitFor();
    assert.equal((await conta(s)).telefone, '11900002222');
    await s.ctx.close();
  });

  teste('aviso ao sair do campo: e-mail do Pix, faltou o .com e sugestao so no botao', async () => {
    for (const [largura, altura, letra, n] of [[390, 780, 0, '390'], [320, 640, 0, '320'], [320, 700, 30, 'grande']]) {
      const s = await cena({ largura, altura, letra }), { page } = s;
      const p = await pedir(s);
      await s.decidir(p.id, 'aprovado', [1]);
      await s.abrir('pedido/' + p.id);
      await bt(page, 'Pagar com Pix').click();
      const email = page.getByLabel('Seu e-mail'), sair = () => email.blur();
      await email.pressSequentially('cliente@gmail'); await sair();
      await ve(page, 'Faltou o .com no final do e-mail.');
      assert.equal(await email.getAttribute('aria-describedby'), 'e-email d-email');
      await bt(page, 'Usar cliente@gmail.com').waitFor();
      await email.fill('cliente@gmial.com'); await sair();
      const usar = bt(page, 'Usar cliente@gmail.com');
      await usar.waitFor();
      assert.equal(await email.inputValue(), 'cliente@gmial.com', 'nunca troca sozinho');
      assert.equal(await page.locator('#e-email').count(), 0, 'sugestao nao e erro');
      await usar.scrollIntoViewIfNeeded(); await semSobra(page, 'sugestao ' + n); await alvos(page, 'sugestao ' + n); await s.foto(`117-email-sugestao-${n}`);
      await usar.click();
      assert.equal(await email.inputValue(), 'cliente@gmail.com');
      assert.equal(await usar.count(), 0);
      // com a sugestao na tela ou entrando, um toque em Gerar Pix gera
      await email.fill('cliente@gmail.con');
      await tocarNoAlto(page, bt(page, 'Gerar Pix'));
      await page.getByRole('button', { name: 'Copiar código Pix' }).waitFor();
      await s.ctx.close();
    }
  });

  teste('esqueleto: ja vem na pagina, so depois de 150 ms, da tela certa e sem pulo', async () => {
    for (const [largura, altura, letra, n] of [[390, 780, 0, '390'], [320, 640, 0, '320'], [320, 700, 30, 'grande']]) {
      const s = await cena({ largura, altura, letra }), { page } = s;
      const alto = (sel) => page.locator(sel).first().evaluate((e) => Math.round(e.getBoundingClientRect().top));
      await naSacola(s);
      for (const [rota, forma, antes, depois, limite] of [
        ['', 'inicio', '.esq-grade .quadro', '.grade .item', 24],
        ['item/p:p6', 'item', '.ficha ~ .esq-h1', '.ficha ~ h1', 24],
        ['sacola', 'sacola', '.it', '.it', 24],
        ['dados', 'dados', '.cp', '.cp', 8],
        ['favoritos', 'favoritos', '.esq-h1', 'h1', 4],
      ]) {
        let soltar; const trava = new Promise((r) => { soltar = r; });
        s.intercepta = async (c) => { if (c === `GET /v1/lojas/${SLUG}`) await trava; return false; };
        await page.goto('about:blank'); await page.goto(`${BASE}/${SLUG}${rota ? '#' + rota : ''}`);
        const esq = page.locator(`#tela [data-esq="${forma}"]`);
        await esq.waitFor();
        await page.waitForFunction(() => document.body.classList.contains('viva'));
        const y = await alto(antes);
        await semSobra(page, `esqueleto ${forma} ${n}`); await s.foto(`117-esq-${forma}-${n}`);
        soltar(); s.intercepta = null;
        await esq.waitFor({ state: 'detached' });
        await page.locator(`#tela ${depois}`).first().waitFor();
        const dif = (await alto(depois)) - y;
        console.log(`     esqueleto ${n} ${forma}: conteudo ${dif >= 0 ? '+' : ''}${dif} px`);
        if (n !== 'grande') assert.ok(Math.abs(dif) <= limite, `pulo de ${dif} px em ${forma} ${n}`);
      }
      await s.ctx.close();
    }
    // antes do programa chegar, a forma ja e a da tela pedida
    const s = await cena(), { page } = s;
    let soltar; const trava = new Promise((r) => { soltar = r; });
    s.intercepta = async (c) => { if (c === 'GET /a/loja.js') await trava; return false; };
    for (const [rota, forma] of [['', 'inicio'], ['item/p:p1', 'item'], ['sacola', 'sacola'], ['conta', 'conta'], ['pedido/' + 'a'.repeat(32), 'pedido']]) {
      await page.goto('about:blank'); await page.goto(`${BASE}/${SLUG}${rota ? '#' + rota : ''}`, { waitUntil: 'commit' });
      const esq = page.locator(`#tela [data-esq="${forma}"]`);
      await esq.waitFor({ state: 'attached' });
      assert.deepEqual(await esq.evaluate((e) => [getComputedStyle(e).animationName, getComputedStyle(e).animationDelay]), ['esq-vem', '0.15s'], 'sem movimento tambem espera');
      await esq.waitFor();
      await s.foto(`117-esq-antes-${forma}`);
      assert.equal(await page.locator('#tela [data-esq]').count(), 1);
      assert.equal(await page.locator('#tela [role=status]:not(.demora)').count(), 1, 'o leitor de tela ouve uma frase so');
      assert.equal(await page.locator('#tela .osso').evaluateAll((l) => l.filter((e) => !e.closest('[aria-hidden=true]')).length), 0, 'as formas nao sao lidas');
      assert.equal(await page.getByRole('button', { name: 'Tentar de novo' }).count(), 0, 'sem o programa o botao nao aparece');
    }
    soltar();
    await s.ctx.close();
  });

  teste('esqueleto: passou de 8 s, avisa e tenta de novo sem cancelar o primeiro', async () => {
    const s = await cena(), { page } = s;
    let n = 0, caidos = 0, soltar; const trava = new Promise((r) => { soltar = r; });
    page.on('requestfailed', () => { caidos++; });
    s.intercepta = async (c) => { if (c === `GET /v1/lojas/${SLUG}` && ++n === 1) await trava; return false; };
    await page.goto(`${BASE}/${SLUG}`);
    const botao = page.getByRole('button', { name: 'Tentar de novo' });
    await page.locator('#tela [data-esq]').waitFor();
    assert.equal(await botao.count(), 0, 'antes de 8 s nao aparece');
    await page.getByText('Está demorando. Confira a internet.').waitFor({ timeout: 11000 });
    await alvos(page, 'demorando'); await s.foto('117-demorando');
    await botao.click();
    await page.locator('#res .item').first().waitFor();
    assert.deepEqual([n, caidos], [2, 0]);
    soltar();
    await s.ctx.close();
  });

  teste('toque: encolhe como no app e quem espera o servidor muda na hora', async () => {
    const s = await cena(), { page } = s;
    const apertado = async (alvo, olhar = alvo) => {
      await alvo.scrollIntoViewIfNeeded();
      const c = await alvo.boundingBox();
      await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.mouse.down();
      const t = await olhar.evaluate((e) => getComputedStyle(e).transform);
      await page.mouse.move(1, 1); await page.mouse.up();
      return t;
    };
    await comConta(s);
    await s.abrir(); await page.locator('#res .item').first().waitFor();
    const escala = (n) => `matrix(${n}, 0, 0, ${n}, 0, 0)`;
    assert.equal(await apertado(page.locator('.tipos .tipo').nth(1)), escala(0.95));
    assert.equal(await apertado(coracao(page, 'Colar coração')), escala(0.95));
    assert.equal(await apertado(page.locator('#res .por').first()), escala(0.95));
    assert.equal(await apertado(page.locator('#res .item:not(.largo)>a').first()), escala(0.98));
    await s.abrir('item/p:p2'); await bt(page, 'Pôr na sacola').click();
    assert.equal(await apertado(bt(page, /Pôr mais um/)), escala(0.95));
    await s.abrir('conta');
    let soltar, trava = new Promise((r) => { soltar = r; });
    s.intercepta = async (c) => { if (c.endsWith('/conta') && c.startsWith('GET')) await trava; return false; };
    await page.getByLabel('Seu nome').fill('Sandra B');
    await bt(page, 'Salvar o nome').click();
    assert.equal(await page.locator('[data-a=salvarNome]').innerText(), 'Salvando…');
    soltar(); await ve(page, 'Nome salvo.');
    trava = new Promise((r) => { soltar = r; });
    s.intercepta = async (c) => { if (c.endsWith('/conta/sair')) await trava; return false; };
    await bt(page, 'Sair deste celular').click(); await bt(page, /^Sair$/).click();
    assert.equal(await page.locator('[data-a=sairMesmo]').innerText(), 'Saindo…');
    soltar(); await ve(page, 'Você saiu da conta');
    await s.ctx.close();
  });

  /* ---------- 1.17: correcoes da revisao ---------- */
  teste('revisao: toque de dedo nas quatro bordas de cada botao vale', async () => {
    const s = await cena({ toque: true }), { page } = s, dedo = await s.ctx.newCDPSession(page);
    const perdidos = [];
    const bordas = async (nome, seletor) => {
      const alvo = page.locator(seletor).first();
      await alvo.waitFor();
      await alvo.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center' }));
      const c = await alvo.boundingBox();
      for (const [lado, x, y] of [['esquerda', c.x + 2, c.y + c.height / 2], ['direita', c.x + c.width - 2, c.y + c.height / 2], ['alto', c.x + c.width / 2, c.y + 2], ['baixo', c.x + c.width / 2, c.y + c.height - 2]]) {
        // so anota quem recebeu o toque; nada na loja muda
        await page.evaluate((q) => { window.valeu = false; window.ouvir && removeEventListener('click', window.ouvir, true); window.ouvir = (e) => { e.preventDefault(); e.stopPropagation(); window.valeu = !!e.target.closest(q); }; addEventListener('click', window.ouvir, true); }, seletor);
        await dedo.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await page.waitForTimeout(150);
        await dedo.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(80);
        if (!await page.evaluate(() => window.valeu)) perdidos.push(`${nome} ${lado}`);
      }
      await page.evaluate(() => removeEventListener('click', window.ouvir, true));
    };
    await comConta(s);
    await s.abrir(); await page.locator('#res .item').first().waitFor();
    await bordas('tipo', '.tipos .tipo:nth-child(2)');
    await bordas('por', '#res .item:not(.largo) .por');
    await bordas('botao do kit', '#res .largo .pk .bt');
    await bordas('cartao', '#res .item:not(.largo)>a');
    await bordas('coracao', '#res .item:not(.largo) .coracao');
    await bordas('aviso do pedido', '.andamento .meu');
    await bordas('ver todos', '.todos');
    await bordas('minha conta', '.alto a');
    await s.abrir('item/p:p2');
    await bordas('botao do rodape', '#pe .bt.pri');
    await bordas('volta', '.volta');
    await bordas('favorito escrito', '.coracao.escrito');
    await bt(page, 'Pôr na sacola').click();
    await bordas('mais', '.passo .mais');
    await s.abrir();
    await bordas('barra da sacola', '.sacola-bar');
    await s.abrir('pedidos'); await bordas('cartao do pedido', '.cart');
    assert.deepEqual(perdidos, []);
    await s.ctx.close();
  });

  teste('revisao: telefone apagado ou corrigido no meio nao pula o cursor', async () => {
    const s = await cena(), { page } = s;
    await naSacola(s);
    const zap = page.getByLabel(ZAP), como = () => zap.evaluate((e) => [e.value, e.selectionStart]);
    const em = async (p) => { await zap.fill(''); await zap.pressSequentially('11988887766'); await zap.evaluate((e, i) => e.setSelectionRange(i, i), p); };
    await em(12); await zap.press('Backspace');
    assert.deepEqual(await como(), ['(11) 98888-766', 11]);
    await zap.pressSequentially('2');
    assert.deepEqual(await como(), ['(11) 98888-2766', 12]);
    await em(11); await zap.press('Backspace');
    assert.deepEqual(await como(), ['(11) 988887766', 10], 'apagar o traco');
    await em(15); await zap.press('Backspace');
    assert.deepEqual(await como(), ['(11) 98888-776', 14], 'apagar no fim');
    // teclado Android compondo no meio
    await zap.fill(''); await zap.pressSequentially('1198888776');
    await zap.evaluate((e) => { e.setRangeText('5', 6, 6, 'end'); e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText', data: '5' })); });
    assert.equal((await como())[1], 7, 'composicao conta como digitacao');
    await s.ctx.close();
  });

  teste('revisao: numero cortado ou incompleto nao segue no pedido, e +55 (011) vale', async () => {
    const s = await cena(), { page } = s;
    await naSacola(s);
    const zap = page.getByLabel(ZAP);
    for (const escrito of ['+55 (011) 98888-7766', '+55 011 3456-7890']) {
      await zap.fill(''); await colar(zap, escrito);
      assert.match(await zap.inputValue(), /^\(11\) (98888-7766|3456-7890)$/, escrito);
    }
    for (const guardado_ of ['55119888877', '01198888776']) {
      await page.evaluate(([k, v]) => { const o = JSON.parse(localStorage.getItem(k)); o.dados = { nome: 'Lia', zap: v, entrega: 'retirar', obs: '' }; localStorage.setItem(k, JSON.stringify(o)); }, [`loja:${SLUG}`, guardado_]);
      await s.abrir('dados'); await enviar(page).click();
      await ve(page, 'Confira o número');
    }
    assert.equal((await s.pedidos()).length, 0);
    await s.ctx.close();
  });

  teste('revisao: pedido que chega depois nao empurra o que ela esta olhando', async () => {
    const s = await cena(), { page } = s;
    await pedir(s);
    const h = segurar(s, `GET /v1/acompanhar/${(await s.pedidos())[0].id}`);
    await s.abrir(); await page.locator('#res > .grade').waitFor();
    const item = page.locator('#res > .grade .item').nth(2);
    await ate(() => item.evaluate((e) => { e.scrollIntoView({ block: 'center' }); return e.isConnected && document.querySelector('#tela').scrollTop > 5; }), 'rolou');
    const y = (await item.boundingBox()).y;
    h.soltar(); await page.locator('#tela .meu').waitFor({ state: 'attached' });
    assert.ok(Math.abs((await item.boundingBox()).y - y) < 2, `pulou ${(await item.boundingBox()).y - y}`);
    await s.ctx.close();
  });

  teste('revisao: a tela atualiza enquanto ela escreve o e-mail e o texto nao embaralha', async () => {
    const s = await cena(), { page } = s;
    const p = await pedir(s);
    await s.decidir(p.id, 'aprovado', [1]);
    await s.abrir('pedido/' + p.id);
    await bt(page, 'Pagar com Pix').click();
    const email = page.getByLabel('Seu e-mail');
    await email.pressSequentially('cliente');
    await s.publicar({ sobreRetirada: 'Sábado na praça' });
    await page.clock.runFor(21000); await ve(page, 'Sábado na praça');
    await page.keyboard.type('@exemplo.com');
    assert.equal(await email.inputValue(), 'cliente@exemplo.com');
    assert.deepEqual(await email.evaluate((e) => [e.inputMode, e.autocomplete, e.getAttribute('autocapitalize')]), ['email', 'email', 'none']);
    await s.ctx.close();
  });

  teste('revisao: sugestao de e-mail some ao gerar, e nomes estranhos nao viram sugestao', async () => {
    const s = await cena(), { page } = s;
    const p = await pedir(s);
    await s.decidir(p.id, 'aprovado', [1]);
    await s.abrir('pedido/' + p.id);
    await bt(page, 'Pagar com Pix').click();
    const email = page.getByLabel('Seu e-mail'), usar = page.locator('[data-a=usarEmail]');
    for (const dominio of ['constructor', '__proto__', 'toString']) {
      await email.fill('lia@' + dominio); await email.blur();
      await ve(page, 'Faltou o .com');
      assert.equal(await usar.count(), 0, dominio);
    }
    await email.fill('lia@gmail.con'); await email.blur();
    await usar.waitFor();
    const h = segurar(s, `POST /v1/acompanhar/${p.id}/pix`);
    await bt(page, 'Gerar Pix').click();
    await bt(page, 'Gerando…').waitFor();
    assert.equal(await usar.count(), 0);
    h.soltar(); await page.getByRole('button', { name: 'Copiar código Pix' }).waitFor();
    await s.ctx.close();
  });

  teste('revisao: o voltar do esqueleto e lido pelo leitor de tela', async () => {
    const s = await cena(), { page } = s;
    let soltar; const trava = new Promise((r) => { soltar = r; });
    s.intercepta = async (c) => { if (c === `GET /v1/lojas/${SLUG}`) await trava; return false; };
    for (const [rota, nome] of [['sacola', 'Escolher mais'], ['dados', 'Sacola'], ['favoritos', 'Loja']]) {
      await page.goto('about:blank'); await page.goto(`${BASE}/${SLUG}#${rota}`);
      await page.locator(`#tela [data-esq="${rota}"]`).waitFor();
      await link(page, nome).waitFor();
    }
    soltar();
    await s.ctx.close();
  });

  teste('revisao: sem o esqueleto.js a loja abre e o Tentar de novo funciona', async () => {
    const s = await cena(), { page } = s;
    let n = 0;
    s.intercepta = async (c, rota) => {
      if (c === 'GET /a/esqueleto.js') { await rota.abort(); return true; }
      if (c === `GET /v1/lojas/${SLUG}` && ++n === 1) { await rota.abort('internetdisconnected'); return true; }
      return false;
    };
    await page.goto(`${BASE}/${SLUG}`);
    await ve(page, 'Sem internet');
    await bt(page, 'Tentar de novo').click();
    await page.locator('#res .item').first().waitFor();
    await s.ctx.close();
  });

  teste('revisao: Tentando nao fica preso em Minha conta', async () => {
    const s = await cena(), { page } = s;
    await comConta(s);
    let nl = 0, nc = 0, soltar; const trava = new Promise((r) => { soltar = r; });
    s.intercepta = async (c) => {
      if (c === `GET /v1/lojas/${SLUG}` && ++nl === 1 || c === `GET /v1/lojas/${SLUG}/conta` && ++nc === 1) await trava;
      return false;
    };
    await page.goto('about:blank'); await page.goto(`${BASE}/${SLUG}#conta`);
    await page.getByRole('button', { name: 'Tentar de novo' }).click({ timeout: 12000 });
    await page.getByLabel('Seu nome').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Tentando…' }).count(), 0);
    soltar();
    await s.ctx.close();
  });

  teste('revisao: iPhone antigo, sem AbortSignal.timeout nem Object.hasOwn, abre e compra', async () => {
    const s = await cena(), { page } = s;
    await s.ctx.addInitScript(() => { delete AbortSignal.timeout; delete AbortSignal.any; delete Object.hasOwn; });
    await pedir(s);
    assert.equal((await s.pedidos()).length, 1);
    await s.ctx.close();
  });

  teste('revisao: iPhone antigo, sem aspect-ratio, o quadro das pecas continua quadrado', async () => {
    const s = await cena(), { page } = s;
    // imita o Safari 14: apaga as proporcoes do CSS e liga a reserva
    s.intercepta = async (c, rota, passar) => {
      if (c !== 'GET /a/loja.css') return false;
      const r = await passar();
      await rota.fulfill({ ...r, body: r.body.toString().replaceAll('@supports not (aspect-ratio:1)', '@supports (display:block)').replace(/([;{])aspect-ratio:[^;}]+/g, '$1') });
      return true;
    };
    await s.abrir(); await page.locator('#res .item').first().waitFor();
    for (const [q, i] of [['#res .item:not(.largo) .campo', 0], ['#res .item:not(.largo) .campo', 3]]) {
      const c = await page.locator(q).nth(i).boundingBox();
      assert.ok(Math.abs(c.height - c.width) < 2, `${q}: ${c.width}x${c.height}`);
    }
    const c = await page.locator('#res .item:not(.largo) .campo').first().boundingBox(), por = await page.locator('#res .item:not(.largo) .por').first().boundingBox();
    assert.ok(por.y > c.y + c.height / 2 && por.y + por.height <= c.y + c.height + 1, `botao fora do quadro: ${por.y} em ${c.y}+${c.height}`);
    await s.foto('117-sem-proporcao');
    await s.abrir('item/p:p2');
    const d = await page.locator('.ficha .des').boundingBox();
    assert.ok(d.height > 150, `foto sem altura: ${d.height}`);
    await s.ctx.close();
  });

  /* ---------- 1.18: total antes de enviar e WhatsApp quando o envio falha ---------- */
  const PRAZOS = 'Depois são apagados: 30 dias após o fim do pedido, ou no máximo 90 dias se ele ficar parado. Se este número tiver conta na loja, o pedido fica até 1 ano. Com pagamento em aberto, pode ficar mais.';
  const resumo = async (page) => (await page.locator('#pe .resumo').innerText({ timeout: 2000 })).replace(/\s+/g, ' ');
  const tresPecas = async (s) => { await s.abrir(); await bt(s.page, 'Pôr na sacola: Creme para mãos').click(); await bt(s.page, /Pôr mais um: Creme/).click(); await bt(s.page, 'Pôr na sacola: Colar coração').click(); await s.abrir('dados'); };

  teste('1.18 rodape dos dados: pecas e total, e a privacidade encurtada', async () => {
    const s = await cena(), { page } = s;
    await naSacola(s);
    assert.equal(await resumo(page), '1 peça Total R$ 89,90');
    await s.abrir(); await bt(page, 'Pôr na sacola: Creme para mãos').click(); await bt(page, /Pôr mais um: Creme/).click(); await bt(page, /Pôr mais um: Colar/).click(); await s.abrir('dados');
    assert.equal(await resumo(page), '4 peças Total R$ 231,60');
    await page.getByRole('radio', { name: /Quero receber/ }).check();
    assert.equal(await resumo(page), '4 peças Total das peças R$ 231,60');
    await page.getByRole('radio', { name: /Vou retirar/ }).check();
    assert.equal(await resumo(page), '4 peças Total R$ 231,60');
    await ve(page, 'seu nome e WhatsApp vão só para a Joana, para cuidar do pedido.');
    assert.equal(await page.getByText(PRAZOS).isVisible(), false);
    await s.foto('118-dados');
    await page.getByText('Ler sobre privacidade').click();
    await page.getByText(PRAZOS).waitFor();
    await semSobra(page, 'dados'); await alvos(page, 'dados');
    // com conta: o mesmo curto a vista, e o texto da conta inteiro dentro
    await s.ctx.close();
    const c = await cena(); await comConta(c); await naSacola(c);
    await ve(c.page, 'seu nome e WhatsApp vão só para a Joana, para cuidar do pedido.');
    assert.equal(await c.page.getByText('A conta é apagada depois de 1 ano sem uso.').isVisible(), false);
    await c.page.getByText('Ler sobre privacidade').click();
    for (const t of ['a Joana vê os seus pedidos', 'A conta é apagada depois de 1 ano sem uso.', 'Os pedidos saem em até 90 dias']) await ve(c.page, t);
    await c.ctx.close();
  });

  teste('1.18 rodape dos dados cabe em tela pequena, letra grande e teclado aberto', async () => {
    for (const [largura, altura, letra, n] of [[390, 780, 0, '390'], [320, 640, 0, '320'], [320, 700, 30, 'grande'], [390, 300, 0, '390-teclado'], [320, 300, 0, '320-teclado'], [320, 300, 30, 'grande-teclado']]) {
      const s = await cena({ largura, altura, letra }), { page } = s;
      await tresPecas(s);
      await page.getByRole('radio', { name: /Quero receber/ }).check();
      await s.foto(`118-rodape-${n}`);
      const m = await page.locator('#pe').evaluate((e) => ({ alto: e.getBoundingClientRect().height, rola: e.scrollHeight - e.clientHeight, resumo: e.querySelector('.resumo').getBoundingClientRect(), bt: e.querySelector('.bt').getBoundingClientRect(), pe: e.getBoundingClientRect() }));
      assert.ok(m.alto <= altura * 0.45 + 1, `${n}: rodape com ${m.alto} de ${altura}`);
      assert.ok(m.resumo.top >= m.pe.top && m.resumo.bottom <= altura + 1, `${n}: total fora da tela`);
      assert.ok(m.rola <= 1 && m.bt.bottom <= altura + 1, `${n}: botao cortado, sobra ${m.rola}`);
      await semSobra(page, `rodape ${n}`); await alvos(page, `rodape ${n}`);
      await s.ctx.close();
    }
  });

  const ROTA_PEDIR = `POST /v1/lojas/${SLUG}/pedidos`;
  const responde = (status, erro) => async (c, rota) => { if (c !== ROTA_PEDIR) return false; await rota.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ erro }) }); return true; };
  const semRede = async (c, rota) => { if (c !== ROTA_PEDIR) return false; await rota.abort('internetdisconnected'); return true; };
  const chaves = (s) => { const l = []; s.page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/pedidos')) l.push(r.postDataJSON().chave); }); return l; };
  const meuZap = (page) => page.getByRole('link', { name: 'Mandar meu pedido pelo WhatsApp' });
  const tentar = async (s, quebra) => {
    const antes = s.chamadas.filter((c) => c === ROTA_PEDIR).length;
    s.intercepta = quebra;
    await enviar(s.page).click();
    await ate(async () => s.chamadas.filter((c) => c === ROTA_PEDIR).length > antes, 'envio');
    await s.page.locator('#pe [data-a=enviar]:not([aria-disabled])').or(s.page.locator('.feito')).first().waitFor();
  };
  const textoZap = async (alvo) => { const u = new URL(await alvo.getAttribute('href', { timeout: 2000 })); assert.equal(u.origin + u.pathname, 'https://wa.me/5511900001234'); return u.searchParams.get('text'); };

  teste('1.18 envio falhou: na segunda o pedido vai pelo WhatsApp, e reenviar nao duplica', async () => {
    const s = await cena(), { page } = s, usadas = chaves(s);
    await tresPecas(s);
    await preencher(page, 'Ana');
    // o pedido grava, a resposta se perde
    await tentar(s, async (c, rota, passar) => { if (c !== ROTA_PEDIR) return false; await passar(); await rota.abort('internetdisconnected'); return true; });
    await ve(page, 'Sem internet.');
    assert.equal(await meuZap(page).count(), 0, 'na primeira, como antes');
    await tentar(s, responde(500, 'servidor'));
    assert.equal(await textoZap(meuZap(page)), 'Oi! Tentei pedir pela loja e deu erro. Meu pedido: 2x Creme para mãos, 1x Colar coração, total R$ 141,70, vou retirar. Meu nome é Ana. Se ele já chegou aí pela loja, vale o de lá.'.replace('R$ ', 'R$\u00a0'));
    await semSobra(page, 'falha'); await alvos(page, 'falha');
    await s.foto('118-falha-zap');
    await page.locator('#falha', { hasText: 'Ou mande seu pedido pelo WhatsApp, no botão abaixo.' }).waitFor();
    // mudou algo sem reenviar: a mensagem vai com o que esta na tela
    await page.getByLabel('Seu nome').fill('Beatriz'); await page.getByRole('radio', { name: /Quero receber/ }).check(); await page.locator('#obs').fill('Rua Nova, 10');
    assert.match(await textoZap(meuZap(page)), /total das peças R\$\s141,70, quero receber\. Meu nome é Beatriz\. Recado: Rua Nova, 10\./);
    await page.getByLabel('Seu nome').fill('Ana'); await page.getByRole('radio', { name: /Vou retirar/ }).check(); await page.locator('#obs').fill('');
    // outro erro zera a conta
    await tentar(s, responde(400, 'dados'));
    await tentar(s, semRede);
    assert.equal(await meuZap(page).count(), 0);
    // sair da tela e voltar nao zera: as falhas continuam seguidas
    await s.page.evaluate(() => { location.hash = 'sacola'; }); await ve(page, 'Sua sacola');
    await link(page, 'Continuar').click();
    await tentar(s, semRede);
    await meuZap(page).waitFor();
    assert.equal(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).sacola.length, `loja:${SLUG}`), 2, 'a sacola continua');
    await tentar(s, null);
    await ve(page, 'Pedido enviado');
    assert.equal((await s.pedidos()).length, 1);
    assert.equal(new Set(usadas).size, 1, 'sempre a mesma chave');
    // deu certo: a contagem recomeca
    await s.abrir(); await bt(page, 'Pôr na sacola: Colar coração').click(); await s.abrir('dados');
    await tentar(s, semRede);
    assert.equal(await meuZap(page).count(), 0);
    await s.ctx.close();
  });

  teste('1.18 envio falhou: erro que a loja nao conhece tambem conta, e a privacidade aberta continua aberta', async () => {
    const s = await cena(), { page } = s;
    await naSacola(s); await preencher(page);
    await tentar(s, responde(413, 'grande')); await tentar(s, responde(413, 'grande'));
    await meuZap(page).waitFor();
    await page.getByText('Ler sobre privacidade').focus(); await page.keyboard.press('Enter');
    await page.evaluate(() => dispatchEvent(new Event('online'))); await page.waitForTimeout(400);
    // redesenho de verdade: a segunda falha troca a caixa
    assert.deepEqual(await page.evaluate(() => [document.querySelector('details.ler').open, document.activeElement.tagName]), [true, 'SUMMARY']);
    await s.ctx.close();
  });

  teste('1.18 envio falhou: deu certo zera a contagem na mesma visita', async () => {
    const s = await cena(), { page } = s;
    await naSacola(s); await preencher(page);
    await tentar(s, semRede); await tentar(s, null); await ve(page, 'Pedido enviado');
    await link(page, 'Voltar para a loja').click();
    await bt(page, 'Pôr na sacola: Creme para mãos').click();
    await page.evaluate(() => { location.hash = 'dados'; }); await ve(page, 'Para quem é o pedido?');
    await page.getByRole('radio', { name: /Vou retirar/ }).check();
    await tentar(s, semRede);
    await ve(page, 'Sem internet.');
    assert.equal(await meuZap(page).count(), 0);
    await s.ctx.close();
  });

  teste('1.18 envio falhou: muitos, recado e nome estranhos no link, sacola grande e loja sem WhatsApp', async () => {
    const s = await cena(), { page } = s;
    await naSacola(s);
    await preencher(page, 'Ana & João #1 😀');
    await page.getByRole('radio', { name: /Quero receber/ }).check();
    await page.getByLabel(/Quer dizer alguma coisa/).fill('É presente & é #2 🎁\nação');
    await tentar(s, responde(429, 'muitos'));
    assert.equal(await textoZap(link(page, 'Falar com a Joana')), 'Oi! Tentei pedir pela loja e deu erro. Meu pedido: 1x Colar coração, total das peças R$\u00a089,90, quero receber. Meu nome é Ana & João #1 😀. Recado: É presente & é #2 🎁 ação. Se ele já chegou aí pela loja, vale o de lá.');
    // emoji cortado ao meio nao derruba a tela
    await page.getByLabel(/Quer dizer alguma coisa/).fill('oi \ud83c');
    await tentar(s, responde(429, 'muitos'));
    assert.match(await textoZap(link(page, 'Falar com a Joana')), /Recado: oi/);

    // sacola grande e recado enorme: o link continua curto e o total e o do pedido todo
    const itens = Array.from({ length: 40 }, (_, i) => P('g' + i, `Perfume Coleção Especial número ${i} com um nome bem comprido 100ml`, 'Perfumes', 'perfume', 1000));
    await s.publicar({ itens, livre: Object.fromEntries(itens.map((i) => [i.id, 20])) });
    await page.evaluate(([k, sacola]) => { const g = JSON.parse(localStorage.getItem(k)); g.sacola = sacola; g.dados.obs = '🎁'.repeat(150); localStorage.setItem(k, JSON.stringify(g)); }, [`loja:${SLUG}`, itens.map((i) => ({ t: 'p', id: i.id, qtd: 20, preco: 1000, nome: i.nome }))]);
    await s.abrir('dados');
    await tentar(s, responde(429, 'muitos'));
    const alvo = link(page, 'Falar com a Joana'), grande = await textoZap(alvo);
    assert.ok((await alvo.getAttribute('href')).length <= 2000, `link com ${(await alvo.getAttribute('href')).length}`);
    assert.match(grande, /Meu pedido: 20x Perfume.*e mais \d+ peças, total das peças R\$\s8\.000,00.*Meu nome é Ana.*Recado: 🎁+\.\.\..*vale o de lá\.$/u);
    const ditas = [...grande.matchAll(/20x Perfume/g)].length * 20 + +/e mais (\d+) peças/.exec(grande)[1];
    assert.equal(ditas, 800);

    // sem WhatsApp na loja, sem botao
    await s.publicar({ whatsapp: '' });
    await s.abrir(); await s.abrir('dados'); await s.page.evaluate((k) => { const g = JSON.parse(localStorage.getItem(k)); g.sacola = []; localStorage.setItem(k, JSON.stringify(g)); }, `loja:${SLUG}`);
    await naSacola(s);
    await tentar(s, semRede); await tentar(s, semRede); await ve(page, 'Sem internet.');
    assert.equal(await page.locator('#tela a[href*="wa.me"]').count(), 0);
    await tentar(s, responde(429, 'muitos')); await ve(page, 'Não deu para receber seu pedido agora.');
    assert.equal(await page.locator('#tela a[href*="wa.me"]').count(), 0);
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
