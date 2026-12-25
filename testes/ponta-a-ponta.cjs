// Telas de ponta a ponta. Cada parte usa um celular limpo e todas rodam ao mesmo tempo.
// So uma parte: npm run test:telas -- pedidos
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const W = path.join(__dirname, '../www'), S = fs.mkdtempSync(path.join(require('os').tmpdir(), 'estoque-')) + '/';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(W, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); });

// finge o Android
const android = () => {
  const L = {}; window.__cod = '7891000000012';
  window.Capacitor = { Plugins: { Leitor: { escanear: async () => { const c = window.__cod; window.__cod = window.__depois || null; window.__depois = null; return { codigo: c }; } },
    DitadoVoz: { addListener: (e, f) => { L[e] = f; return Promise.resolve({ remove() {} }); }, iniciar: async () => { setTimeout(() => { L.estado({ pronto: true }); L.resultado({ texto: window.__fala }); }, 50); }, parar: async () => {}, encerrar: async () => {} } } };
};
const PRODS = [['c', 'Creme para mãos', 'Cremes', 2590, 1300, 10, ['100']], ['b', 'Batom vermelho', 'Maquiagem', 1990, 800, 10, ['200']], ['f', 'Perfume floral', 'Kits', 5000, 2000, 3, []], ['a', 'Argola <b>x</b>', 'Semijoias', 5990, null, 1, ['300']]]
  .map(([id, nome, categoria, preco, custo, q, codigos]) => ({ id, nome, marca: 'Avon', categoria, preco, custo, minimo: 0, codigos, apelidos: [], lotes: [{ validade: null, qtd: q }] }));

async function celular(b, porta, nome, semente) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', acceptDownloads: true }), p = await c.newPage(), erros = [], U = `http://localhost:${porta}/`;
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/favicon|404|o pedido leva 1 e o estoque tem 0/.test(m.text()) && erros.push(m.text()));
  await p.addInitScript(android);
  const x = { p, erros, U, folha: p.locator('#folha') };
  x.ir = async (r) => { await p.goto(U + '#/' + r); await p.waitForTimeout(40); };
  x.btn = (n) => p.locator('#tela,#base').getByRole('button', { name: n, exact: true }).first();
  x.naFolha = (n) => x.folha.getByRole('button', { name: n }).first();
  x.aba = (n) => p.locator('#abas a', { hasText: n }).click();
  x.linha = (t) => p.locator('#tela .rg', { hasText: t }).first();
  x.ve = (t) => p.getByText(t).first().waitFor();
  x.h1 = (t) => p.locator('h1', { hasText: t }).first().waitFor();
  x.cod = (v, depois = null) => p.evaluate(([v, d]) => { window.__cod = v; window.__depois = d; }, [v, depois]);
  x.foto = (n) => p.screenshot({ path: S + nome + '-' + n + '.png' });
  x.loja = (n) => p.evaluate((n) => new Promise((o) => { const r = indexedDB.open('meu-estoque'); r.onsuccess = () => { r.result.transaction(n).objectStore(n).getAll().onsuccess = (e) => { r.result.close(); o(e.target.result); }; }; }), n);
  x.por = (n, l) => p.evaluate(([n, l]) => new Promise((o) => { const r = indexedDB.open('meu-estoque'); r.onsuccess = () => { const t = r.result.transaction(n, 'readwrite'); l.forEach((v) => t.objectStore(n).put(v)); t.oncomplete = () => { r.result.close(); o(); }; }; }), [n, l]);
  x.estoque = async () => Object.fromEntries((await x.loja('produtos')).map((v) => [v.id, v.lotes.reduce((s, l) => s + l.qtd, 0)]));
  x.ultima = async () => (await x.loja('operacoes')).sort((m, n) => n.data.localeCompare(m.data))[0];
  x.total = async () => (await p.textContent('#total')).replace(/\u00a0/g, ' ');
  x.texto = async (s = '#tela') => (await p.innerText(s)).replace(/\u00a0/g, ' ');
  x.tile = (n) => p.locator('.item[data-a=por]', { has: p.locator('.nome', { hasText: n }) }).first();
  x.concluir = async () => { await x.btn('Concluir venda').click(); await x.h1('Venda concluída'); };
  // nada para fora da tela, nenhum botao pequeno demais
  x.cabe = async (onde) => {
    const r = await p.evaluate(() => ({ sobra: document.documentElement.scrollWidth - innerWidth, folha: [...document.querySelectorAll('#folha>div')].map((e) => e.scrollWidth - e.clientWidth)[0] || 0,
      fora: [...document.querySelectorAll('#tela button,#tela a,#folha button,#base button,#abas a')].filter((e) => e.offsetParent && !e.closest('.tipos,.colunas')).filter((e) => { const q = e.getBoundingClientRect(); return q.left < -0.5 || q.right > innerWidth + 0.5 || q.height < 47.5 || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.textContent.trim().slice(0, 40) || e.getAttribute('aria-label')) }));
    return r.sobra > 0 || r.folha || r.fora.length ? [onde + ': ' + JSON.stringify(r)] : [];
  };
  x.apertado = async (telas) => {
    const ruins = [];
    await p.emulateMedia({ reducedMotion: 'reduce' }); await p.setViewportSize({ width: 320, height: 640 }); // sem animacao, para medir a tela parada
    for (const f of ['', '30px']) for (const r of telas) { await x.ir(r); await p.evaluate((f) => { document.documentElement.style.fontSize = f; }, f); await p.waitForTimeout(60); ruins.push(...await x.cabe(r + ' ' + f)); await x.foto('320' + f + '-' + r.replace(/\W/g, '_')); }
    await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize({ width: 390, height: 844 });
    assert(!ruins.length, 'nao cabe em 320px:\n' + ruins.join('\n'));
  };
  await p.goto(U); await p.waitForSelector('#abas a');
  if (semente) { await x.por('produtos', PRODS); await p.reload(); await p.waitForSelector('.grade'); }
  return x;
}

const PARTES = {
  async cadastro(novo) {
    const { p, ir, btn, naFolha, folha, ve, h1, cod, linha, loja, foto, aba, apertado } = await novo(false);
    const codigos = () => p.inputValue('[name=codigos]'), nomes = async () => (await loja('produtos')).map((v) => v.nome), espera = (v) => p.waitForFunction((v) => document.querySelector('[name=codigos]').value === v, v);
    const cad = async (nome, preco, q, val) => { await p.fill('[name=nome]', nome); await p.fill('[name=preco]', preco); await p.fill('[name=custo]', '10'); await p.fill('[name=qtd]', q); if (val) await p.fill('[name=validade]', val); await btn('Salvar produto').click(); await p.locator('h1', { hasText: nome }).waitFor(); };
    await ve('Nenhum produto ainda.');
    await btn('Escanear').click(); await naFolha('Cadastrar este produto').click(); await p.waitForSelector('#fp'); assert.equal(await codigos(), '7891000000012');
    await btn('Salvar produto').click(); await ve('Escreva o nome do produto.'); assert(await p.locator('.errado').count());
    // aberto pela venda: volta com o produto na sacola
    await p.fill('[name=nome]', 'Creme <i>noite</i>'); await p.fill('[name=preco]', '25,90'); await p.fill('[name=qtd]', '5'); await p.fill('[name=validade]', '2030-01'); await foto('1-cadastro'); await btn('Salvar produto').click(); await ve('1 item na sacola');
    await p.locator('.sacola-bar').click(); await btn('Descartar').click(); await naFolha('Descartar').click(); await p.waitForSelector('.grade');
    // codigos: repetido, de outro produto, digitado
    await ir('novo'); await p.fill('[name=nome]', 'Pulseira'); await cod('111'); await btn('Escanear').click(); await espera('111');
    await cod('111'); await btn('Escanear').click(); await ve('Esse código já está aqui.');
    await cod('7891000000012'); await btn('Escanear').click(); await folha.getByText('Esse código já está cadastrado').waitFor(); await naFolha('Voltar').click(); assert.equal(await codigos(), '111');
    await cod('7891000000012'); await btn('Escanear').click(); await naFolha('Usar também neste produto').click(); await espera('111, 7891000000012');
    await btn('Salvar produto').click(); await h1('Pulseira'); assert.equal((await nomes()).length, 2);
    await ir('inicio'); await ir('novo'); await p.fill('[name=nome]', 'Pingente'); await p.fill('[name=codigos]', '111'); await btn('Salvar produto').click(); await folha.locator('.rg', { hasText: 'Pulseira' }).click(); await h1('Pulseira'); assert(!(await nomes()).includes('Pingente'));
    // mesmo codigo em dois: pergunta qual
    await aba('Produtos'); await cod('7891000000012'); await btn('Buscar pelo código de barras').click(); await folha.locator('.rg', { hasText: 'Pulseira' }).click(); await h1('Pulseira');
    // foto pela camera e pela galeria
    await btn('Editar produto').click(); assert.equal(await p.getAttribute('#arqCamera', 'capture'), 'environment'); assert.equal(await p.getAttribute('#arqFoto', 'capture'), null);
    await p.setInputFiles('#arqCamera', S + 'cadastro-1-cadastro.png'); await p.waitForSelector('#previa:visible'); await btn('Remover foto').click(); await p.waitForSelector('#previa', { state: 'hidden' }); await p.setInputFiles('#arqFoto', S + 'cadastro-1-cadastro.png'); await p.waitForSelector('#previa:visible');
    await btn('Salvar produto').click(); await p.waitForSelector('.ficha img'); await p.reload(); await p.waitForSelector('.ficha img');
    await btn('Editar produto').click(); await p.evaluate(() => { window.Capacitor.Plugins.Leitor.checkPermissions = async () => ({ camera: 'denied' }); }); await p.dispatchEvent('#arqCamera', 'cancel'); await ve('A câmera está bloqueada.');
    // nome igual pergunta
    await ir('inicio'); await ir('novo'); await p.fill('[name=nome]', 'pulseira'); await btn('Salvar produto').click(); await folha.getByText('Já existe um produto assim').waitFor(); await naFolha('Voltar').click();
    await ir('inicio'); await ir('novo'); await cad('Perfume', '80', '2', '2020-01'); await ve('Vencido');
    await aba('Vender'); await btn('1 produto pede atenção Ver').click().catch(async () => p.locator('.aviso').first().click()); await h1('Avisos'); await ve('Venceu em'); await foto('2-avisos');
    // corrigir quantidade, desfazer
    await aba('Produtos'); await linha('Perfume').click(); await btn('Corrigir quantidade').click(); await folha.locator('[name=q]').fill('7'); await naFolha('Salvar').click(); await ve('7 peças'); await p.locator('#aviso button').click(); await ve('2 peças');
    // apagar
    await btn('Apagar produto').click(); await folha.locator('.perigo').click(); await ve('Produto apagado'); assert(!(await nomes()).includes('Perfume'));
    // clientes
    await aba('Clientes'); await btn('Nova cliente').click(); await btn('Salvar').click(); await ve('Escreva o nome do cliente.'); await p.fill('[name=nome]', 'Ana Lima'); await btn('Salvar').click(); await h1('Ana Lima'); await btn('Editar cliente').click(); await p.fill('[name=telefone]', '11 98888-7777'); await btn('Salvar').click(); await ve('11 98888-7777');
    await btn('Nova venda para Ana').click(); await ve('A venda é para Ana Lima');
    await apertado(['inicio', 'novo', 'produtos', 'clientes', 'clienteEditar/novo', 'avisos', 'mais', 'ditar', 'historico', 'vendas']);
  },

  async venda(novo) {
    const { p, ir, btn, naFolha, folha, ve, h1, cod, linha, loja, foto, aba, tile, total, concluir, estoque, ultima, texto, apertado } = await novo(true);
    // sacola pela vitrine, foco mantido, preco mudado
    await tile('Creme').click(); await p.locator('.sobre .mais').first().click(); await ve('2 itens na sacola'); assert.equal(await p.evaluate(() => document.activeElement.dataset.a), 'por');
    await foto('1-vender'); await p.locator('.sacola-bar').click(); await h1('Está certo?'); assert.equal(await total(), 'R$ 51,80'); await p.fill('.iv', '20'); assert.equal(await total(), 'R$ 40,00');
    await btn('Outra').click(); await folha.locator('input').fill('Joana'); await folha.locator('.rg', { hasText: 'Cadastrar' }).click(); await foto('2-sacola'); await concluir(); await foto('3-feito'); assert.equal((await estoque()).c, 8); assert.equal((await ultima()).clienteNome, 'Joana');
    await btn('Desfazer venda').click(); await naFolha('Desfazer').click(); await h1('Está certo?'); assert.equal((await estoque()).c, 10); await concluir(); await btn('Nova venda').click();
    // escanear em seguida
    await cod('200', '200'); await btn('Escanear').click(); await ve('2 itens na sacola'); await p.locator('.sacola-bar').click(); await btn('Descartar').click(); await naFolha('Descartar').click();
    // voz, na duvida pergunta
    await btn('Falar').click(); await p.evaluate(() => { window.__fala = 'vendi 1 batom e 1 sabonete para a Joana'; }); await p.click('#mic'); await p.waitForFunction(() => document.querySelector('#frase').value.length > 5); await p.click('#mic'); await h1('Está certo?');
    await btn('Concluir venda').click(); await ve('Falta dizer qual é o produto'); assert(await p.locator('.item-falta.errado').count()); await foto('4-duvida');
    await btn('Cadastrar').click(); assert.equal(await p.inputValue('[name=nome]'), 'sabonete'.replace('s', (await p.inputValue('[name=nome]'))[0])); await p.fill('[name=preco]', '8'); await btn('Salvar produto').click(); await h1('Está certo?'); assert.equal(await total(), 'R$ 27,90'); await concluir();
    // falta de estoque: acerta e continua
    await ir('ditar'); await p.fill('#frase', 'vendi 3 argolas'); await btn('Continuar').click(); await h1('Está certo?'); await btn('Concluir venda').click(); await folha.getByText('O estoque não bate').waitFor(); await naFolha('Voltar').click(); assert.equal((await estoque()).a, 1); await btn('Concluir venda').click(); await naFolha('Acertar e continuar').click(); await h1('Venda concluída'); assert.equal((await estoque()).a, 0);
    // entrada, aprendendo o apelido; rascunho sobrevive ao fechar
    await ir('ditar'); await p.fill('#frase', 'chegaram 4 riniu'); await btn('Continuar').click(); await btn('Procurar').click(); await folha.locator('.rg', { hasText: 'Creme' }).click(); await btn('Confirmar entrada').click(); await ve('Entrada salva.'); assert.equal((await estoque()).c, 12);
    await ir('ditar'); await p.fill('#frase', 'chegaram 2 riniu'); await btn('Continuar').click(); await ve('tem 12 no estoque'); await p.reload(); await ve('tem 12 no estoque'); await foto('5-entrada'); await btn('Descartar').click(); await naFolha('Descartar').click();
    // tirar sem vender
    await aba('Produtos'); await btn('Tirar do estoque sem vender').click(); await btn('Perda ou quebra').click(); await btn('Tirar Batom vermelho').click(); await btn('Tirar 1 peça').click(); await ve('Movimentação salva.'); assert.equal((await ultima()).motivo, 'perda');
    // historico e desfazer; teclado
    await ir('historico'); await foto('6-historico'); await linha('Batom vermelho').click(); await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => document.activeElement.dataset.a), 'verOp'); await linha('Batom vermelho').click(); await naFolha('Desfazer esta').click(); await naFolha('Desfazer').click(); await ve('Movimentação desfeita');
    // resultado
    const batom = (await loja('produtos')).find((v) => v.id === 'b'), h = new Date();
    await p.evaluate(() => 0); await ir('vendas'); await h1('Resultado'); let t = await texto(); for (const v of ['Lucro líquido', 'Mais vendidos', 'Quem mais comprou', 'Faltou o custo de']) assert(t.includes(v), v); await foto('7-resultado');
    await p.evaluate(([b, d]) => new Promise((o) => { const r = indexedDB.open('meu-estoque'); r.onsuccess = () => { const q = r.result.transaction('operacoes', 'readwrite'); q.objectStore('operacoes').put({ id: 'antiga', data: d, tipo: 'saida', motivo: 'venda', clienteId: null, clienteNome: null, itens: [{ produtoId: b.id, nome: b.nome, qtd: 5, valor: 1100, custo: 1000, lotes: [{ validade: null, qtd: 5 }] }] }); q.oncomplete = () => { r.result.close(); o(); }; }; }), [batom, new Date(h.getFullYear(), h.getMonth() - 1, 10, 12).toISOString()]);
    await p.reload(); await h1('Resultado'); await btn('Mês anterior').click(); t = await texto(); assert(t.includes('R$ 55,00') && t.includes('R$ 5,00'), t); await btn('Ano').click(); assert.equal(await p.locator('.colunas button').count(), 12); await btn('Tudo').click(); await btn('Lucro').click(); assert.equal(await p.evaluate(() => document.activeElement.dataset.c), 'lucro');
    // backup e recuperacao
    await ir('mais'); const [d] = await Promise.all([p.waitForEvent('download'), btn('Fazer backup agora').click()]); await d.saveAs(S + 'venda.json'); await p.waitForTimeout(150); const antes = JSON.stringify([await loja('produtos'), await loja('operacoes')]);
    await ir('produto/c'); await btn('Apagar produto').click(); await folha.locator('.perigo').click(); await ve('Produto apagado');
    await ir('mais'); await p.setInputFiles('#arqB', S + 'venda.json'); await naFolha('Recuperar').click(); await ve('Backup recuperado'); assert.equal(JSON.stringify([await loja('produtos'), await loja('operacoes')]), antes);
    await p.setInputFiles('#arqB', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('oi') }); await ve('não é um backup'); await btn('Desfazer a última recuperação').click(); await naFolha('Voltar ao que era').click(); await ve('voltou ao que era antes'); assert.equal((await loja('produtos')).length, 4);
    await ir('inicio'); await tile('Batom').click(); await apertado(['inicio', 'movimento', 'vendas', 'historico', 'produto/b', 'produtos', 'ditar']);
  },

  async kits(novo) {
    const { p, ir, btn, naFolha, folha, ve, h1, cod, linha, loja, foto, tile, total, concluir, estoque, ultima, texto, apertado } = await novo(true);
    const it = (n) => p.locator('.it', { hasText: n }), nome = async (n) => { await btn('Por nome').click(); await folha.locator('.rg', { hasText: n }).first().click(); }, conta = async () => (await p.textContent('#contaKit')).replace(/\u00a0/g, ' ');
    await ir('produtos'); await btn('Kit').click(); await h1('Novo kit'); await btn('Salvar kit').click(); await ve('Escreva o nome do kit.'); await p.fill('[name=nome]', 'Dia das Mães'); await btn('Salvar kit').click(); await ve('Adicione pelo menos um produto.');
    await cod('100'); await btn('Escanear').click(); await it('Creme').waitFor(); await p.waitForTimeout(1300); if (await folha.isVisible()) await p.keyboard.press('Escape'); await nome('Batom'); await it('Batom').getByRole('button', { name: 'Pôr mais um' }).click();
    assert.equal(await conta(), 'Vazio, o kit sai pela soma dos produtos: R$ 65,70. Seu lucro: R$ 36,70.'); await p.fill('[name=preco]', '50,01'); assert.equal(await conta(), 'Separados: R$ 65,70. Seu lucro: R$ 21,01.');
    // cadastrar produto no meio volta para o kit
    await cod('999'); await btn('Escanear').click(); await naFolha('Cadastrar este produto').click(); await p.waitForSelector('#fp'); await p.fill('[name=nome]', 'Sabonete'); await btn('Salvar produto').click(); await p.waitForSelector('#fk'); assert.equal(await p.inputValue('[name=preco]'), '50,01'); await it('Sabonete').getByRole('button', { name: 'Remover' }).click();
    await foto('1-montando'); await btn('Salvar kit').click(); await h1('Dia das Mães'); let t = await texto(); for (const v of ['R$ 50,01', 'R$ 29,00', 'R$ 21,01', 'Os produtos continuam soltos no estoque.']) assert(t.includes(v), v); await foto('2-kit');
    // rascunho descartado ao sair
    await ir('kitEditar/novo'); await p.fill('[name=nome]', 'Rascunho'); await p.locator('#abas a', { hasText: 'Vender' }).click(); await p.waitForSelector('.grade'); await ir('kitEditar/novo'); assert.equal(await p.inputValue('[name=nome]'), '');
    // tipo chamado Kits nao se mistura com os kits; busca acha pelo produto de dentro
    await ir('produtos'); await p.locator('[data-t=k]').click(); assert.equal(await p.locator('#res .rg').count(), 1); await p.locator('.tipo[data-c="Kits"]').click(); assert.deepEqual(await p.locator('#res b.t').allTextContents(), ['Perfume floral']); await btn('Tudo').click(); await p.fill('#busca', 'batom'); assert.deepEqual(await p.locator('#res b.t').allTextContents(), ['Batom vermelho', 'Dia das Mães']);
    // vender, preco proprio, desfazer
    await linha('Dia das').click(); await btn('Vender kit').click(); assert.equal(await total(), 'R$ 50,01'); await concluir(); let e = await estoque(); assert.deepEqual([e.c, e.b], [9, 8]); assert.equal((await ultima()).itens.reduce((s, i) => s + i.valor * i.qtd, 0), 5001);
    await btn('Nova venda').click(); await tile('Dia das').click(); await p.locator('.sacola-bar').click(); await btn('Mudar produtos').click(); await ve('O preço voltou ao normal'); assert.equal(await total(), 'R$ 65,70'); await btn('Guardar como kit').click(); await p.fill('[name=nome]', 'Kit Presente'); await btn('Salvar kit').click(); await h1('Está certo?'); await concluir();
    await ir('historico'); await linha('Dia das Mães').click(); assert((await texto('#folha')).includes('Dentro: 1 Creme para mãos, 2 Batom vermelho')); await naFolha('Desfazer esta').click(); await naFolha('Desfazer').click(); await ve('Movimentação desfeita'); e = await estoque(); assert.deepEqual([e.c, e.b], [9, 8]);
    // na entrada, o kit vira os produtos
    await ir('ditar'); await p.fill('#frase', 'chegaram 2 kit dia das mães'); await btn('Continuar').click(); await h1('Dar entrada'); assert.deepEqual(await p.locator('.iq').evaluateAll((l) => l.map((v) => v.value)), ['2', '4']); await btn('Descartar').click(); await naFolha('Descartar').click();
    const id = (await loja('kits')).find((k) => k.nome === 'Dia das Mães').id; await ir('inicio'); await tile('Dia das').click(); await apertado(['inicio', 'produtos', 'kit/' + id, 'kitEditar/' + id, 'movimento', 'vendas']);
    // apagar produto que esta em kit, apagar kit
    await ir('editar/b'); await btn('Apagar produto').click(); assert(/dos kits “.*” e “.*”/.test(await texto('#folha'))); await folha.locator('.perigo').click(); await ve('Produto apagado');
    await ir('kit/' + id); await btn('Apagar kit').click(); await folha.locator('.perigo').click(); await ve('Kit apagado'); assert.equal((await loja('kits')).length, 1);
  },

  async pedidos(novo) {
    const { p, U, ir, btn, naFolha, folha, ve, h1, linha, loja, foto, aba, tile, total, concluir, estoque, ultima, texto, por, apertado } = await novo(true);
    const peds = async () => (await loja('pedidos')).sort((m, n) => m.codigo - n.codigo), cart = (n) => p.locator('.cart', { hasText: n }).first(), seg = (n) => p.locator('.seg .tipo', { hasText: n }).click();
    await por('kits', [{ id: 'k', nome: 'Presente', preco: 7000, apelidos: [], itens: [{ produtoId: 'c', qtd: 1 }, { produtoId: 'a', qtd: 1 }] }]); await p.reload(); await p.waitForSelector('.grade');
    // anotar e reservar: cliente nova, telefone, observacao
    await aba('Pedidos'); await ve('Nenhum pedido novo.'); await foto('1-vazio'); await btn('Anotar pedido').click(); await ve('Toque nos produtos'); await tile('Argola').click(); await tile('Batom').click(); await p.locator('.sobre .mais').last().click(); await p.locator('.sacola-bar').click();
    await foto('2-sacola'); await btn('Guardar para depois').click(); await h1('Guardar para quem?'); await btn('Reservar 3 itens').click().catch(() => {}); await ve('Escolha para quem é o pedido.');
    await btn('Outra').click(); await folha.locator('input').fill('Rosa <u>Dias</u>'); await folha.locator('.rg', { hasText: 'Cadastrar' }).click(); await p.fill('#telPedido', '(11) 98888-7777'); await p.fill('#obsPedido', 'Embrulhar'); await btn('Eu entrego').click(); assert.equal(await p.inputValue('#obsPedido'), 'Embrulhar'); await foto('3-guardar');
    await btn(/^Reservar/).click(); await h1('Rosa <u>Dias</u>'); let [ped] = await peds(); assert.deepEqual([ped.estado, ped.entrega, ped.obs, ped.telefone], ['aprovado', 'entregar', 'Embrulhar', '(11) 98888-7777']); assert.equal((await estoque()).a, 1);
    assert((await p.getAttribute('a[href*="wa.me"]', 'href')).startsWith('https://wa.me/5511988887777?text=Oi%2C%20Rosa')); await foto('4-reservado');
    // voltar do Android vai para Pedidos, nao para a sacola vazia
    assert.equal(await p.evaluate(() => window.voltarApp()), true); await p.waitForFunction(() => location.hash === '#/pedidos'); await cart('Rosa').waitFor(); await foto('5-reservados');
    // a loja mostra o que esta livre
    await aba('Vender'); assert.equal(await tile('Argola').locator('.acabou').textContent(), 'Reservado'); assert((await tile('Batom').textContent()).includes('8 livres, 2 reservados')); assert((await tile('Presente').textContent()).includes('Dá para montar 0')); await foto('6-vender');
    await ir('produto/a'); await ve('Guardado para'); await linha('Rosa').waitFor(); await foto('7-produto'); await btn('Apagar produto').click(); await ve('Está guardado para Rosa'); assert.equal((await loja('produtos')).length, 4);
    // outra pessoa quer a mesma peca: so da para anotar
    await btn('Vender').click(); await ve('nada livre, 1 reservado'); await btn('Outra').click(); await folha.locator('input').fill('Lia'); await folha.locator('.rg', { hasText: 'Cadastrar' }).click(); await btn('Escolher mais').click(); await tile('Creme').click(); await p.locator('.sacola-bar').click();
    await btn('Guardar para depois').click(); await ve('Não dá para reservar agora.'); await btn('Só anotar o pedido').click(); await h1('Lia'); await ve('Falta peça.'); await foto('8-novo-falta'); assert.equal((await peds())[1].estado, 'novo'); assert.equal(await p.locator('#abas .n').textContent(), '1 novos');
    // reservar so uma parte
    await btn('Escolher o que reservar').click(); await h1('O que você vai guardar?'); assert(await p.locator('.marcar input').first().isDisabled()); await foto('9-escolher'); await p.locator('.marcar input').nth(1).uncheck(); await btn('Marque pelo menos um').click(); await ve('Marque pelo menos um item'); await p.locator('.marcar input').nth(1).check(); await btn('Reservar 1 item').click(); await ve('Ficou de fora'); await h1('Lia'); assert.deepEqual((await peds())[1].itens.map((i) => i.qtdAprovada), [0, 1]);
    // vender no balcao uma peca guardada: avisa
    await ir('produto/a'); await btn('Vender').click(); await btn('Concluir venda').click(); await folha.getByText('Peça reservada').waitFor(); assert((await texto('#folha')).includes('Rosa <u>Dias</u>')); await foto('10-aviso-balcao'); await naFolha('Voltar').click(); assert.equal((await estoque()).a, 1); await btn('Concluir venda').click(); await naFolha('Continuar mesmo assim').click(); await h1('Venda concluída'); assert.equal((await estoque()).a, 0);
    await btn('Nova venda').click(); await ve('Falta peça para um pedido reservado'); await p.locator('[data-a=verReservados]').click(); await cart('Rosa').click(); await ve('Falta peça no estoque.'); await btn('Confirmar entrega').click(); await naFolha('Sim, entreguei').click(); await ve('o pedido leva 1 e o estoque tem 0'); assert.equal((await peds())[0].estado, 'aprovado');
    await ir('historico'); await linha('Argola').click(); await naFolha('Desfazer esta').click(); await naFolha('Desfazer').click(); await ve('Movimentação desfeita');
    // entrega vira venda; desfazer volta a reservar
    await aba('Pedidos'); await cart('Rosa').click(); await btn('Confirmar entrega').click(); await naFolha('Ainda não').click(); await btn('Confirmar entrega').click(); await naFolha('Sim, entreguei').click(); await h1('Entrega feita'); await foto('11-entregue'); let e = await estoque(); assert.deepEqual([e.a, e.b], [0, 8]); let u = await ultima(); assert.deepEqual([u.motivo, u.clienteNome, u.pedidoId], ['venda', 'Rosa <u>Dias</u>', ped.id]);
    await btn('Desfazer entrega').click(); await naFolha('Desfazer').click(); await h1('Rosa'); e = await estoque(); assert.deepEqual([e.a, e.b], [1, 10]); assert.equal((await peds())[0].estado, 'aprovado');
    await btn('Confirmar entrega').click(); await naFolha('Sim, entreguei').click(); await h1('Entrega feita'); await btn('Voltar aos pedidos').click(); await cart('Rosa').waitFor(); await cart('Rosa').click(); await ve('Já está nas suas vendas'); await ir('historico'); await linha('Argola').click(); await naFolha('Desfazer esta').click(); assert((await texto('#folha')).includes('continuam guardadas para o pedido')); await naFolha('Desfazer').click(); await ve('Movimentação desfeita'); assert.equal((await peds())[0].estado, 'aprovado');
    // prazo vencido: avisa, nao cancela, da para renovar
    [ped] = await peds(); await por('pedidos', [{ ...ped, reservaAte: new Date(Date.now() - 864e5).toISOString() }]); await p.goto(U + '#/pedidos'); await p.reload(); await seg('Reservados'); await ve('Guardado desde'); await cart('Rosa').click(); await ve('Passou do prazo.'); await foto('12-prazo'); await btn('Guardar por mais 7 dias').click(); await ve('Guardado para Rosa'); assert(new Date((await peds())[0].reservaAte) > new Date(Date.now() + 6 * 864e5));
    // backup leva os pedidos; cancelar solta as pecas; recuperar traz de volta
    await ir('mais'); const [d] = await Promise.all([p.waitForEvent('download'), btn('Fazer backup agora').click()]); await d.saveAs(S + 'pedidos.json'); await p.waitForTimeout(150);
    await ir('pedidos'); await seg('Reservados'); await cart('Rosa').click(); await btn('Cancelar reserva').click(); await naFolha('Sim, cancelar').click(); await ve('As peças estão livres'); await aba('Vender'); assert.equal(await tile('Argola').locator('.acabou').count(), 0);
    await ir('mais'); await p.setInputFiles('#arqB', S + 'pedidos.json'); await naFolha('Recuperar').click(); await ve('Backup recuperado'); assert.equal((await peds())[0].estado, 'aprovado');
    // so anotar, depois recusar; kit reservado; pagina da cliente
    await ir('inicio'); await tile('Batom').click(); await p.locator('.sacola-bar').click(); await btn('Lia').click(); await btn('Guardar para depois').click(); await btn('Só anotar, sem reservar').click(); await h1('Lia'); await btn('Recusar').click(); await naFolha('A peça acabou').click(); await ve('Pedido recusado'); assert.deepEqual([(await peds())[2].estado, (await peds())[2].motivo], ['recusado', 'A peça acabou']);
    await seg('Entregues'); await ve('Não deram certo'); await aba('Clientes'); await linha('Lia').click(); await ve('Pedidos em aberto'); await foto('13-cliente');
    const ids = (await peds()).map((v) => v.id); await por('pedidos', [{ ...(await peds())[2], id: 'nv', codigo: 9, estado: 'novo', itens: [{ produtoId: 'b', nome: 'Batom vermelho', qtd: 3, qtdAprovada: null, preco: 1990 }] }]); await p.reload(); await ir('inicio'); await tile('Creme').click();
    await apertado(['inicio', 'pedidos', 'pedido/' + ids[0], 'pedido/' + ids[1], 'pedido/nv', 'escolher/nv', 'guardar', 'movimento', 'produto/a', 'pedido/' + ids[2]]);
  },
};

(async () => {
  await new Promise((ok) => srv.listen(0, ok));
  const so = process.argv.slice(2), nomes = Object.keys(PARTES).filter((n) => !so.length || so.includes(n)), b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const r = await Promise.allSettled(nomes.map(async (n) => {
    let x;
    try { await PARTES[n](async (semente) => (x = await celular(b, srv.address().port, n, semente))); assert.deepEqual(x.erros, []); } catch (e) { if (x) { await x.foto('FALHA'); e.message += `\n  tela: ${x.p.url()} erros: ${x.erros.join(' | ')}`; } throw e; }
  }));
  r.forEach((v, k) => console.log(v.status === 'fulfilled' ? 'ok' : 'FALHOU', nomes[k], v.reason?.stack?.split('\n').filter((l) => !/node_modules|node:/.test(l)).slice(0, 30).join('\n') || ''));
  console.log('capturas em ' + S);
  await b.close(); srv.close();
  process.exit(r.some((v) => v.status !== 'fulfilled') ? 1 : 0);
})();
