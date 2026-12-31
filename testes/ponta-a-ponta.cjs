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
    DitadoVoz: { addListener: (e, f) => { L[e] = f; return Promise.resolve({ remove() {} }); }, iniciar: async () => { setTimeout(() => { L.estado({ pronto: true }); L.resultado({ texto: window.__fala }); }, 50); }, parar: async () => { window.__aoParar?.(L); setTimeout(() => L.fim({}), window.__demora || 20); }, encerrar: async () => {} } } };
};
const PRODS = [['c', 'Creme para mãos', 'Cremes', 2590, 1300, 10, ['100']], ['b', 'Batom vermelho', 'Maquiagem', 1990, 800, 10, ['200']], ['f', 'Perfume floral', 'Kits', 5000, 2000, 3, []], ['a', 'Argola <b>x</b>', 'Semijoias', 5990, null, 1, ['300']]]
  .map(([id, nome, categoria, preco, custo, q, codigos]) => ({ id, nome, marca: 'Avon', categoria, preco, custo, minimo: 0, codigos, apelidos: [], lotes: [{ validade: null, qtd: q }] }));

async function celular(b, porta, nome, semente) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', acceptDownloads: true }), p = await c.newPage(), erros = [], U = `http://localhost:${porta}/`;
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/favicon|404|status of 401|net::ERR_|o pedido leva 1 e o estoque tem 0/.test(m.text()) && erros.push(m.text()));
  await p.addInitScript(android);
  if (nome !== 'tutorial' && nome !== 'tutorialVazio') await p.addInitScript(() => { try { localStorage.tutorial = '{"auto":false}'; } catch { /* about:blank */ } });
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
  x.foto.pasta = S + nome + '-';
  x.loja = (n) => p.evaluate((n) => new Promise((o) => { const r = indexedDB.open('meu-estoque'); r.onsuccess = () => { r.result.transaction(n).objectStore(n).getAll().onsuccess = (e) => { r.result.close(); o(e.target.result); }; }; }), n);
  x.por = (n, l) => p.evaluate(([n, l]) => new Promise((o) => { const r = indexedDB.open('meu-estoque'); r.onsuccess = () => { const t = r.result.transaction(n, 'readwrite'); l.forEach((v) => t.objectStore(n).put(v)); t.oncomplete = () => { r.result.close(); o(); }; }; }), [n, l]);
  x.estoque = async () => Object.fromEntries((await x.loja('produtos')).map((v) => [v.id, v.lotes.reduce((s, l) => s + l.qtd, 0)]));
  x.ultima = async () => (await x.loja('operacoes')).sort((m, n) => n.data.localeCompare(m.data))[0];
  x.total = async () => (await p.textContent('#total')).replace(/\u00a0/g, ' ');
  x.texto = async (s = '#tela') => (await p.innerText(s)).replace(/\u00a0/g, ' ');
  x.tile = (n) => p.locator('.item[data-a=por]', { has: p.locator('.nome', { hasText: n }) }).first();
  // toda venda e toda entrega com valor a receber perguntam como foi pago
  x.pagou = () => x.naFolha('Sim, já pagou').click();
  x.concluir = async () => { await x.btn('Concluir venda').click(); await x.pagou(); await x.h1('Venda concluída'); };
  // nada para fora da tela, nenhum botao pequeno demais
  x.cabe = async (onde) => {
    const r = await p.evaluate(() => ({ sobra: document.documentElement.scrollWidth - innerWidth, folha: [...document.querySelectorAll('#folha>div')].map((e) => e.scrollWidth - e.clientWidth)[0] || 0,
      fora: [...document.querySelectorAll('#tela button,#tela a,#folha button,#base button,#abas a')].filter((e) => e.offsetParent && !e.closest('.tipos,.colunas')).filter((e) => { const q = e.getBoundingClientRect(); return q.left < -0.5 || q.right > innerWidth + 0.5 || q.height < 47.5 || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.textContent.trim().slice(0, 40) || e.getAttribute('aria-label')) }));
    return r.sobra > 0 || r.folha || r.fora.length ? [onde + ': ' + JSON.stringify(r)] : [];
  };
  x.apertado = async (telas) => {
    const ruins = [];
    await p.emulateMedia({ reducedMotion: 'reduce' }); await p.setViewportSize({ width: 320, height: 640 }); // sem animacao, para medir a tela parada
    await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))); // a que ja tinha comecado desloca a tela
    for (const f of ['', '30px']) for (const r of telas) { await x.ir(r); await p.evaluate((f) => { document.documentElement.style.fontSize = f; }, f); await p.waitForTimeout(60); ruins.push(...await x.cabe(r + ' ' + f)); await x.foto('320' + f + '-' + r.replace(/\W/g, '_')); }
    await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize({ width: 390, height: 844 });
    assert(!ruins.length, 'nao cabe em 320px:\n' + ruins.join('\n'));
  };
  await p.goto(U); await p.waitForSelector('#abas a');
  if (semente) { await x.por('produtos', PRODS); await p.reload(); await p.waitForSelector('.grade'); }
  return x;
}

// ---------- tutorial: apoio ----------
function apoioTutorial(x) {
    const { p } = x;
    const tut = p.locator('#tutorial'), titulo = () => p.textContent('#tutTitulo'), dar = (n) => tut.getByRole('button', { name: n, exact: true }).click();
    const parado = () => p.waitForTimeout(320), guardado = () => p.evaluate(() => JSON.parse(localStorage.tutorial || 'null')), fechado = async () => { await p.waitForTimeout(900); assert(!(await tut.isVisible()), 'abriu sozinho: ' + (await titulo().catch(() => ''))); };
    // onde estao a luz, o balao e os alvos agora
    const medir = () => p.evaluate(async () => {
      const { ROTEIRO } = await import('/js/roteiro.js'), t = document.querySelector('#tutTitulo').textContent, tx = document.querySelector('#tutTexto').textContent;
      const [tela, passo] = Object.entries(ROTEIRO).flatMap(([k, l]) => l.map((x) => [k, x])).find(([, x]) => x[2] === t && x[3] === tx);
      const q = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const alvos = [passo[1]].flat().map((s) => [...document.querySelectorAll(s)].find((e) => e.offsetHeight)).filter(Boolean).map((e) => q(e.closest('.campo-f') || e)), balao = document.querySelector('.tut-balao');
      return { id: tela + '.' + passo[0], alvos, luz: q(document.querySelector('.tut-luz')), balao: q(balao), botoes: [...balao.querySelectorAll('button')].map(q), rola: balao.querySelector('.tut-texto').scrollHeight - balao.querySelector('.tut-texto').clientHeight, largo: balao.scrollWidth - balao.clientWidth, w: innerWidth, a: innerHeight };
    });
    const conferir = (m, onde) => {
      const erros = [], dentro = (r) => r.l >= -0.5 && r.t >= -0.5 && r.r <= m.w + 0.5 && r.b <= m.a + 0.5;
      if (!dentro(m.luz) || !dentro(m.balao)) erros.push('fora da tela');
      if (m.botoes.some((b) => !dentro(b) || b.b - b.t < 47.5 || b.b > m.balao.b)) erros.push('botao');
      if (m.luz.b > m.balao.t + 0.5 && m.luz.t < m.balao.b - 0.5) erros.push('balao cobre a luz');
      if (m.largo > 0) erros.push('balao largo');
      const a = m.alvos[0]; if (Math.min(a.b, m.luz.b) - Math.max(a.t, m.luz.t) < Math.min(40, (a.b - a.t) * 0.8) || Math.min(a.r, m.luz.r) - Math.max(a.l, m.luz.l) < 30) erros.push('luz fora do alvo');
      return erros.length ? [`${onde} ${m.id}: ${erros.join(', ')} ${JSON.stringify(m)}`] : [];
    };

    return { tut, titulo, dar, parado, guardado, fechado, medir, conferir };
}
// dados para que todo botao explicado apareca em alguma tela
async function dadosDoTutorial(x) {
    const { p, por, loja } = x;
    await p.evaluate(() => { localStorage.tutorial = '{"auto":false}'; });
    const ha = (n) => new Date(Date.now() - n * 864e5).toISOString(), png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGO8I6T2n4GBgYGJAQrgDAAjtQGbOZ7E7QAAAABJRU5ErkJggg==';
    const venda = (id, dias, c = 'r', nome = 'Rosa') => ({ id, tipo: 'saida', motivo: 'venda', data: ha(dias), clienteId: c, clienteNome: nome, itens: [{ produtoId: 'c', nome: 'Creme para mãos', qtd: 3, valor: 2590, custo: 1300 }] });
    const breve = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 7);
    await por('produtos', PRODS.map((x) => (x.id === 'a' || x.id === 'f' ? { ...x, minimo: 5 } : x.id === 'b' ? { ...x, temFoto: true, lotes: [{ validade: breve, qtd: 10 }] } : x))); await por('fotos', [{ k: 'b', v: png }]);
    await por('kits', [{ id: 'k', nome: 'Presente', preco: 7000, apelidos: [], itens: [{ produtoId: 'c', qtd: 1 }, { produtoId: 'b', qtd: 1 }] }]);
    await por('clientes', [{ id: 'r', nome: 'Rosa', telefone: '(11) 98888-7777', obs: '', conta: { combinado: ha(-20).slice(0, 10), pagamentos: [] } }, { id: 'j', nome: 'Joana', telefone: '', obs: '' }]); await por('operacoes', [{ ...venda('v1', 0), naConta: 5000 }, venda('v2', 45, 'j', 'Joana')]); await por('config', [{ k: 'tipos', v: ['Bolsas'] }, { k: 'marcas', v: [{ nome: 'Avon', linhas: ['Renew'] }] }]);
    await p.reload(); await p.waitForSelector('#abas a');
    const [p1, p2, p3] = await p.evaluate(async () => {
      const P = await import('/js/pedidos.js'), { dados, gravar } = await import('/js/banco.js'), ctx = () => ({ pedidos: [...dados.pedidos.values()], produtoPorId: (i) => dados.produtos.get(i), kitPorId: (i) => dados.kits.get(i) });
      const faz = async (qtd, reserva) => { let x = P.criarPedido({ nome: 'Rosa', telefone: '11988887777', clienteId: 'r', itens: [{ produtoId: 'c', qtd, preco: 2590 }, { produtoId: 'b', qtd: 1, preco: 1990 }] }, ctx()); if (reserva) x = P.aprovar(x, ctx()); await gravar({ pedidos: [x] }); return x.id; };
      const r = [await faz(1), await faz(1, true), await faz(1, true)], e = P.entregar(dados.pedidos.get(r[2]), dados.clientes.get('r'), (i) => dados.produtos.get(i));
      await gravar({ pedidos: [e.pedido], operacoes: [e.operacao], produtos: e.produtos }); await gravar({ pedidos: [{ ...dados.pedidos.get(r[1]), reservaAte: new Date(Date.now() - 864e5).toISOString() }] }); return r;
    });
    const rasc = (tipo, motivo, itens) => p.evaluate((r) => { localStorage.rascunho = JSON.stringify(r); }, { v: 2, tipo, motivo, clienteId: null, clienteNovo: null, itens });
    const sacola = [{ produtoId: 'c', qtd: 2, valor: 2590, validade: null }, { produtoId: 'b', qtd: 1, valor: 1990, validade: null }], limpa = () => rasc('saida', 'venda', []);
    const telas = [['inicio', limpa], ['inicio', () => rasc('saida', 'venda', sacola)], ['movimento', null], ['guardar', null], ['ditar', limpa], ['pedidos'], ['pedido/' + p1], ['escolher/' + p1], ['pedido/' + p2], ['pedido/' + p3], ['produtos'], ['novo'], ['editar/b'], ['parecido/c'], ['produto/b'], ['foto/b'], ['kit/k'], ['kitEditar/novo'],
      ['movimento', () => rasc('entrada', 'compra', sacola)], ['movimento', () => rasc('saida', '', sacola)], ['compras', async () => { await limpa(); await p.evaluate(() => { localStorage.comprasDias = '60'; localStorage.compras = '{"a":{"m":true}}'; }); }], ['tipos'], ['marcas'], ['marca/Avon'], ['clientes'], ['cliente/r'], ['clienteEditar/novo'], ['receber'], ['repor'], ['vendas'], ['historico'], ['avisos'], ['mais'], ['feito/v1']];
    // antes: explicar nao pode mudar nada
    const tudo = async () => JSON.stringify([await loja('produtos'), await loja('operacoes'), await loja('pedidos'), await loja('clientes'), await loja('kits')]);
    return { telas, limpa, tudo };
}
// passa por cada tela pelo botao ? e confere cada balao
function passeioTutorial(x) {
    const { p, ir, foto } = x, { tut, dar, medir, conferir } = apoioTutorial(x);
    const vistos = new Set(), ruins = [];
    const passear = async (onde, r, tirar) => {
      if (!(await p.locator('.ajuda').count())) { ruins.push(`${onde} ${r}: sem ?`); return; }
      await p.locator('.ajuda').click(); let n = 0;
      for (;;) { await p.waitForTimeout(40); const m = await medir(); vistos.add(m.id); ruins.push(...conferir(m, onde)); if (tirar) await foto(`${onde}-${m.id}`); if (++n > 7) { ruins.push(r + ': passos demais'); break; } const prox = tut.getByRole('button', { name: 'Próximo' }); if (!(await prox.count())) break; await prox.click(); }
      await dar('Entendi'); assert(!(await tut.isVisible())); assert.equal(await p.evaluate(() => document.querySelector('#tela').inert), false);
    };
    const abrirTela = async (r, antesDe) => { await antesDe?.(); await p.goto('about:blank'); await ir(r); await p.waitForSelector('#abas a', { state: 'attached' }); await p.waitForTimeout(80); };
    return { vistos, ruins, passear, abrirTela };
}
const passeioEm = (onde, w, a, letra, tirar) => async (novo) => {
    const x = await novo(false), { p, ir, por, h1 } = x, { telas, tudo } = await dadosDoTutorial(x), { vistos, ruins, passear, abrirTela } = passeioTutorial(x), antes = await tudo();
    await p.emulateMedia({ reducedMotion: 'reduce' }); await p.setViewportSize({ width: w, height: a });
    const passo = async (r, antesDe) => { await abrirTela(r, antesDe); await p.evaluate((f) => { document.documentElement.style.fontSize = f; }, letra); await p.waitForTimeout(60); await passear(onde, r, tirar); };
    for (const [r, antesDe] of telas) await passo(r, antesDe);
    // loja ligada: so com dados fingidos, sem rede
    await p.route('https://loja.exemplo/**', (q) => q.abort()); await ir('loja'); await p.reload(); await h1('Minha loja'); assert.equal(await p.locator('.ajuda').count(), 0);
    await por('config', [{ k: 'loja', v: { url: 'https://loja.exemplo', slug: 'rosa', chave: 'x', aberta: true, nome: 'Loja', vendedora: 'Rosa', whatsapp: '11988887777', ocultos: [], podePagar: true, pagarOnline: true } }]);
    for (const r of ['loja', 'pedidos']) await passo(r);
    // backup online ligado e em dia, tambem fingido
    await p.route('https://backup.exemplo/**', (q) => q.abort());
    await por('config', [{ k: 'backup', v: { url: 'https://backup.exemplo', slug: 'joana', chave: 'x', nome: 'Joana', aparelho: 'a', numero: 1, desde: new Date().toISOString(), quando: new Date().toISOString(), parado: null } }]);
    for (const r of ['copia', 'mais']) await passo(r);
    assert(!ruins.length, 'baloes:\n' + ruins.join('\n'));
    const faltam = await p.evaluate(async (v) => { const { ROTEIRO } = await import('/js/roteiro.js'); return Object.entries(ROTEIRO).flatMap(([t, l]) => l.map((x) => t + '.' + x[0])).filter((i) => !v.includes(i) && i !== 'inicio.primeiro'); }, [...vistos]);
    assert(!faltam.length, 'passos que nunca apareceram: ' + faltam.join(', '));
    assert.equal(await tudo(), antes);
};

const PARTES = {
  // telefone em qualquer formato, recado embaixo do campo ao sair dele e "Mais opcoes" no cadastro
  // 1.18: comecar sem medo
  async comeco(novo) {
    const x = await novo(false), { p, ir, btn, naFolha, folha, ve, h1, aba, texto, foto, por, loja, cabe, apertado, tile, cod } = x;
    const faixas = () => p.locator('#tela .aviso, #tela .faixa'), textos = async () => (await faixas().allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    const ha = (n) => new Date(Date.now() - n * 864e5).toISOString(), barra = async () => (await p.locator('#base button').allInnerTexts()).map((t) => t.trim());
    const recarregar = async () => { await p.reload(); await p.waitForSelector('#abas a'); await p.waitForTimeout(100); };
    // A1: app vazio
    const recuperar = btn('Já usava o app? Recuperar meus dados');
    await recuperar.waitFor(); assert.equal(await faixas().count(), 0); await foto('a1-vazio'); await apertado(['inicio']); await ir('inicio'); await recuperar.click(); await h1('Backup e ajuda');
    // A3: o primeiro de todos, pelo Vender vazio, tambem chama o proximo
    await aba('Vender'); await btn('Cadastrar produto').click(); await p.fill('[name=nome]', 'Primeiro'); await btn('Salvar produto').click(); await h1('Primeiro'); assert.deepEqual(await barra(), ['Vender', 'Cadastrar outro']);
    await btn('Apagar produto').click(); await naFolha('Apagar').click(); await ve('Produto apagado.');
    // A3: cadastro por Produtos
    await aba('Produtos'); await btn('Produto').click(); await p.fill('[name=nome]', 'Anel'); await p.fill('[name=preco]', '5000'); await p.setViewportSize({ width: 390, height: 600 }); await p.evaluate(() => scrollTo(0, 9999)); await p.waitForTimeout(100); assert((await p.evaluate(() => scrollY)) > 100); await btn('Salvar produto').click(); await h1('Anel');
    assert.deepEqual(await barra(), ['Vender', 'Cadastrar outro']); await foto('a3-ficha');
    await p.setViewportSize({ width: 320, height: 640 }); await p.evaluate(() => { document.documentElement.style.fontSize = '30px'; }); assert.deepEqual(await cabe('ficha nova 30px'), []); await foto('a3-ficha-320'); await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize({ width: 390, height: 844 });
    await p.setViewportSize({ width: 390, height: 600 }); await btn('Cadastrar outro').click(); await h1('Novo produto'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => scrollY), 0); await p.setViewportSize({ width: 390, height: 844 }); assert.deepEqual([await p.inputValue('[name=nome]'), await p.inputValue('[name=preco]'), await p.inputValue('[name=qtd]')], ['', '', '1']);
    await p.fill('[name=nome]', 'Brinco'); await btn('Salvar produto').click(); await h1('Brinco'); assert.deepEqual(await barra(), ['Vender', 'Cadastrar outro']);
    await recarregar(); await h1('Brinco'); assert.deepEqual(await barra(), ['Dar entrada', 'Vender']);
    await aba('Produtos'); await btn('Produto').click(); await p.fill('[name=nome]', 'Pulseira'); await btn('Salvar produto').click(); await h1('Pulseira'); await aba('Produtos'); await p.locator('#tela .rg', { hasText: 'Pulseira' }).click(); await h1('Pulseira'); assert.deepEqual(await barra(), ['Dar entrada', 'Vender']);
    await aba('Vender'); await p.waitForSelector('.grade'); assert.equal(await recuperar.count(), 0);
    // A3 no meio de venda, entrada e kit: volta para onde estava
    await cod('111'); await btn('Escanear').click(); await naFolha('Cadastrar este produto').click(); await p.fill('[name=nome]', 'Da venda'); await cod(null); await btn('Salvar produto').click(); await h1('Vender'); await ve('1 item na sacola'); assert.equal(await btn('Cadastrar outro').count(), 0);
    await p.locator('.sacola-bar').click(); await btn('Descartar').click(); await naFolha('Descartar').click();
    await ir('ditar'); await p.fill('#frase', 'chegaram 2 sabonetes'); await btn('Continuar').click(); await btn('Cadastrar').click(); await h1('Novo produto'); await btn('Salvar produto').click(); await h1('Dar entrada'); assert.equal(await btn('Cadastrar outro').count(), 0); await btn('Descartar').click(); await naFolha('Descartar').click();
    await aba('Produtos'); await btn('Kit').click(); await cod('222'); await btn('Escanear').click(); await naFolha('Cadastrar este produto').click(); await h1('Novo produto'); await p.fill('[name=nome]', 'Do kit'); await cod(null); await btn('Salvar produto').click(); await h1('Novo kit'); assert.equal(await btn('Cadastrar outro').count(), 0); await ve('Do kit');

    // A2: faixas de Vender. "a" acabando, um pedido vencido e uma cliente atrasada
    const prodA = { id: 'z', nome: 'Creme', categoria: 'Cremes', preco: 2000, custo: 900, minimo: 5, codigos: [], apelidos: [], lotes: [{ validade: null, qtd: 3 }] };
    await por('produtos', [prodA]);
    const estado = async (config) => { await por('config', Object.entries({ ultimoBackup: null, backup: null, ...config }).map(([k, v]) => ({ k, v }))); await p.goto('about:blank'); await p.goto(x.U + '#/inicio'); await p.waitForSelector('.grade'); return textos(); };
    let t = await estado({}); assert.equal(t.length, 2); assert(t[0].includes('primeiro backup') && t[1].includes('atenção'), t.join()); await foto('a2-duas');
    t = await estado({ ultimoBackup: ha(15) }); assert(t[0].includes('Faça backup: já são 15 dias') && t[1].includes('atenção'), t.join());
    t = await estado({ ultimoBackup: ha(9) }); assert.equal(t.length, 1); assert(t[0].includes('atenção'), t.join());
    const copia = (o) => ({ url: 'https://backup.exemplo', slug: 'joana', chave: 'x', nome: 'Joana', aparelho: 'a', numero: 1, desde: ha(40), quando: ha(0), conferido: ha(0), parado: null, ruins: {}, ...o });
    await p.route('https://backup.exemplo/**', (q) => q.abort());
    t = await estado({ backup: copia() }); assert.equal(t.length, 1); assert(t[0].includes('atenção'), t.join()); // online em dia conta como backup
    t = await estado({ backup: copia({ parado: 'chave' }), ultimoBackup: ha(0) }); assert(t[0].includes('O backup online parou') && t.length === 2, t.join());
    t = await estado({ backup: copia({ conferido: ha(20) }) }); assert(t[0].includes('sem enviar há 20 dias'), t.join());
    await por('clientes', [{ id: 'r', nome: 'Rosa Lima', telefone: '(11) 98888-7777', obs: '', conta: { combinado: ha(5).slice(0, 10), pagamentos: [] } }, { id: 's', nome: 'Sem Fone', telefone: '', obs: '' }]);
    await por('operacoes', [{ id: 'v0', tipo: 'saida', motivo: 'venda', data: ha(20), clienteId: 'r', clienteNome: 'Rosa Lima', naConta: 30000, itens: [{ produtoId: 'z', nome: 'Creme', qtd: 1, valor: 30000, custo: 900 }] }]);
    t = await estado({}); assert.equal(t.length, 2, t.join()); assert(t[0].includes('backup') && t[1].includes('Rosa'), t.join());
    // o que nao coube tem caminho: Ver todos os avisos
    await btn('Ver todos os avisos').click(); await h1('Avisos'); await ve('Acabando'); assert.equal(await p.getByText('Tudo certo por aqui.').count(), 0); await foto('a2-avisos');
    t = await estado({ ultimoBackup: ha(0) }); assert.equal(t.length, 2, t.join()); assert.equal(await btn('Ver todos os avisos').count(), 0);
    t = await estado({ ultimoBackup: ha(-40) }); assert(t[0].includes('primeiro backup'), t.join()); // relogio esteve adiantado
    // movimentacao nao terminada vem antes, e o backup ainda cabe
    await p.evaluate(() => { localStorage.rascunho = JSON.stringify({ v: 2, tipo: 'entrada', motivo: 'compra', itens: [{ produtoId: 'z', qtd: 1, valor: 900, validade: null }] }); });
    t = await estado({}); assert.equal(t.length, 2, t.join()); assert(t[0].includes('não terminada') && t[1].includes('backup'), t.join()); await foto('a2-pendente'); await apertado(['inicio']);
    await p.evaluate(() => { localStorage.removeItem('rascunho'); });

    // A4: resumo no WhatsApp. Ela tem divida antiga de 300,00, que nao pode aparecer
    await estado({ ultimoBackup: ha(0) });
    const vender = async (quem) => { await ir('inicio'); await tile('Creme').click(); await p.locator('.sacola-bar').click(); await h1('Está certo?'); await btn('Outra').click(); await folha.locator('input').fill(quem); await folha.locator('.rg', { hasText: quem }).first().click(); await btn('Concluir venda').click(); };
    const resumo = p.locator('#tela a', { hasText: 'Mandar resumo no WhatsApp' }), mensagem = async () => new URL(await resumo.getAttribute('href')).searchParams.get('text').replace(/\u00a0/g, ' ');
    await vender('Rosa'); await x.pagou(); await h1('Venda concluída'); assert((await resumo.getAttribute('href')).startsWith('https://wa.me/5511988887777?'));
    assert.equal(await mensagem(), 'Oi, Rosa!\n\nSua compra:\n- 1 Creme: R$ 20,00\n\nTotal: R$ 20,00.\n\nObrigada!'); await foto('a4-pago'); assert.deepEqual(await cabe('feito'), []);
    await p.setViewportSize({ width: 320, height: 640 }); await p.evaluate(() => { document.documentElement.style.fontSize = '30px'; }); assert.deepEqual(await cabe('feito 30px'), []); await foto('a4-pago-320'); await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize({ width: 390, height: 844 });
    await vender('Sem Fone'); await x.pagou(); await h1('Venda concluída'); assert.equal(await resumo.count(), 0);

    // compra antiga aberta de novo, com outras vendas depois: o saldo ja mudou, sem resumo
    await ir('feito/v0'); await h1('Venda concluída'); assert.equal(await resumo.count(), 0);

    // A5: Minha loja fingida, sem rede. z e Anel sem foto; o kit fica fora
    await p.route('https://loja.exemplo/**', (q) => q.abort());
    await por('produtos', [{ id: 'foto', nome: 'Aaa com foto', preco: 1000, temFoto: true, lotes: [{ validade: null, qtd: 1 }] }]);
    await por('kits', [{ id: 'k', nome: 'Presente', preco: 7000, apelidos: [], itens: [{ produtoId: 'z', qtd: 1 }] }]);
    await por('config', [{ k: 'loja', v: { url: 'https://loja.exemplo', slug: 'joana', chave: 'x', aberta: false, nome: 'Loja', vendedora: 'Joana', whatsapp: '11988887777', ocultos: [] } }]);
    await p.goto('about:blank'); await ir('loja'); await h1('Minha loja');
    await p.locator('#abrirLoja').click(); await ve('vão aparecer sem foto, só com desenho.'); const aviso = await folha.innerText(); const n = Number(aviso.match(/(\d+) peças vão/)[1]); await foto('a5-abrir'); assert.deepEqual(await cabe('abrir loja'), []); await naFolha('Agora não').click();
    const linhas = await p.locator('.chave:has([data-ver])').allInnerTexts(); assert.equal(linhas.filter((l) => l.includes('Sem foto')).length, n); assert(linhas.slice(0, n).every((l) => l.includes('Sem foto')), linhas.join('|')); assert.equal(n, 2); await p.locator('.chave:has([data-ver])').first().scrollIntoViewIfNeeded(); await foto('a5-lista'); await apertado(['loja']);
    await por('produtos', [{ ...prodA, temFoto: true }]); await p.goto('about:blank'); await ir('loja'); await h1('Minha loja'); await p.locator('#abrirLoja').click(); await ve('1 peça vai aparecer sem foto, só com desenho. Ela fica depois das que têm foto.'); await naFolha('Agora não').click();

    // A6: pedido da loja reservado
    const ped = (id, extra) => ({ id, codigo: id.length, rev: 1, estado: 'novo', criado: ha(0), nome: id, telefone: '11977776666', clienteId: null, obs: '', entrega: 'retirar', itens: [{ produtoId: 'z', nome: 'Creme', qtd: 1, qtdAprovada: null, preco: 2000 }], fechado: null, reservaAte: null, motivo: null, operacaoId: null, ...extra });
    const antigo = ped('Antiga', { estado: 'aprovado', rev: 2, loja: { id: 'b', numero: 2, itens: 1 }, reservaAte: ha(-5), itens: [{ produtoId: 'z', nome: 'Creme', qtd: 1, qtdAprovada: 1, preco: 2000 }], fechado: { itens: [{ produtoId: 'z', qtd: 1, valor: 2000 }], kits: [] } });
    await por('pedidos', [ped('Bia', { loja: { id: 'a', numero: 1, itens: 1 } }), antigo]); await p.goto('about:blank'); await ir('pedidos'); await h1('Pedidos');
    const doBanco = async (n) => (await loja('pedidos')).find((v) => v.nome === n), selo = (n) => p.locator('.cart', { hasText: n }).locator('.selo', { hasText: 'Falta avisar' });
    await p.locator('.cart', { hasText: 'Bia' }).click(); await btn('Reservar tudo').click(); await ve('Reservado para Bia.'); await ir('pedidos'); await p.locator('.seg .tipo', { hasText: 'Reservados' }).click();
    assert.deepEqual([await selo('Bia').count(), await selo('Antiga').count()], [1, 0]); await foto('a6-selo'); await apertado(['pedidos']);
    await ir('pedidos'); await p.locator('.cart', { hasText: 'Bia' }).click(); const antesDoToque = await doBanco('Bia');
    await p.context().route('https://wa.me/**', (q) => q.fulfill({ body: 'ok' }));
    const [aberta] = await Promise.all([p.context().waitForEvent('page'), p.locator('#tela a', { hasText: 'Mandar a resposta' }).click()]); await aberta.close();
    await p.waitForTimeout(150); const depois = await doBanco('Bia'); assert.deepEqual([antesDoToque.avisar, depois.avisar, depois.rev], [true, false, antesDoToque.rev]);
    await ir('pedidos'); assert.equal(await selo('Bia').count(), 0); assert(!(await texto()).includes('Avisada'));
    // entrega de pedido sem ficha: o resumo vai para o telefone do pedido
    await p.locator('.cart', { hasText: 'Bia' }).click(); await btn('Confirmar entrega').click(); await naFolha('Sim, entreguei').click(); await x.pagou(); await h1('Entrega feita'); assert((await resumo.getAttribute('href')).startsWith('https://wa.me/5511977776666?'));
  },
  async campos(novo) {
    const x = await novo(true), { p, ir, btn, naFolha, folha, ve, h1, aba, loja, por, foto, tile, apertado } = x;
    const recado = (s) => p.evaluate((s) => { const c = document.querySelector(s), r = c.dataset.recado && document.getElementById(c.dataset.recado);
      return r ? { texto: r.textContent, erro: r.classList.contains('erro'), invalido: c.getAttribute('aria-invalid'), ligado: (c.getAttribute('aria-describedby') || '').split(' ').includes(r.id), abaixo: r.getBoundingClientRect().top >= c.getBoundingClientRect().bottom } : null; }, s);
    const sem = async (s) => { await p.waitForTimeout(60); assert.equal(await recado(s), null, s); };
    const com = async (s, texto, erro) => { await p.waitForFunction((s) => !!document.querySelector(s).dataset.recado, s); assert.deepEqual(await recado(s), { texto, erro, invalido: erro ? 'true' : null, ligado: true, abaixo: true }, s); };
    const foco = () => p.evaluate(() => document.activeElement.name || document.activeElement.id);
    // 320 px, 390 px e letra grande do mesmo estado
    const tres = async (n) => {
      for (const [w, a, f, nome] of [[390, 844, '', '390'], [320, 640, '', '320'], [320, 640, '30px', 'letra']]) {
        await p.setViewportSize({ width: w, height: a }); await p.evaluate((f) => { document.documentElement.style.fontSize = f; }, f); await p.waitForTimeout(80);
        await p.locator('.recado:visible, #maisOpcoes').first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await foto(n + '-' + nome); assert.deepEqual(await x.cabe(n + ' ' + nome), []);
      }
      await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
    };
    await por('produtos', (await loja('produtos')).map((v) => ({ ...v, minimo: 1 }))); await p.reload(); await p.waitForSelector('.grade');

    // Mais opcoes: fechado no produto novo, com o resumo; abre com o toque e continua aberto se a tela se redesenhar
    await ir('novo'); const mais = p.locator('#maisOpcoes'), aberto = () => mais.evaluate((d) => d.open), resumo = () => p.textContent('#resumoMais');
    assert.deepEqual([await aberto(), await resumo(), await p.locator('[name=minimo]').isVisible(), await p.locator('[name=validade]').isVisible(), await p.locator('details details').count()], [false, 'Não avisa quando acaba', false, true, 0]);
    await tres('1-fechado');
    // campo vazio nao acusa nada
    await p.focus('[name=nome]'); await p.focus('[name=validade]'); await p.focus('[name=preco]'); await sem('[name=nome]'); await sem('[name=validade]');
    // validade: so ao sair, sem roubar o foco, e some ao corrigir
    await p.fill('[name=validade]', '1'); await sem('[name=validade]'); await p.focus('[name=codigos]'); await com('[name=validade]', 'Escreva a validade com mês e ano, como 01/28.', true); assert.equal(await foco(), 'codigos');
    // sair do campo tocando no que esta logo abaixo: um toque so, mesmo com o recado aparecendo
    await p.fill('[name=validade]', ''); await p.fill('[name=validade]', '2'); await mais.locator('summary').click(); await p.waitForFunction(() => document.querySelector('#maisOpcoes').open);
    await com('[name=validade]', 'Escreva a validade com mês e ano, como 01/28.', true);
    await p.fill('[name=validade]', '0130'); await sem('[name=validade]'); assert.equal(await p.getAttribute('[name=validade]', 'aria-invalid'), null);
    await p.check('[name=semRepor]'); assert.equal(await resumo(), 'Não vou repor'); await p.uncheck('[name=semRepor]'); await p.fill('[name=minimo]', '0'); assert.equal(await resumo(), 'Não avisa quando acaba'); await p.fill('[name=minimo]', '1');
    await p.evaluate(() => dispatchEvent(new HashChangeEvent('hashchange'))); await p.waitForTimeout(60); assert(await aberto(), 'fechou sozinho ao redesenhar');
    // dicas: preco abaixo do custo, nome repetido e codigo de outro produto
    await p.fill('[name=nome]', 'creme para maos'); await p.fill('[name=codigos]', '200'); await p.fill('[name=preco]', '500'); await p.fill('[name=custo]', '900'); await p.focus('[name=qtd]');
    await com('[name=nome]', 'Já existe um produto com este nome.', false); await com('[name=codigos]', 'O código 200 já é de “Batom vermelho”.', false); await com('[name=preco]', 'O preço de venda está menor do que custou.', false);
    await tres('2-dicas');
    await p.fill('[name=preco]', '1500'); await sem('[name=preco]'); await p.fill('[name=nome]', 'Sabonete'); await sem('[name=nome]'); await p.fill('[name=codigos]', '999'); await sem('[name=codigos]');
    // dica nao impede salvar, e sair do campo tocando em Salvar salva com um toque
    await p.fill('[name=custo]', '2000'); await btn('Salvar produto').click(); await h1('Sabonete');
    assert.equal((await loja('produtos')).find((v) => v.nome === 'Sabonete').preco, 1500);
    // o erro do Salvar fica embaixo do campo, e nao num aviso que some
    await ir('inicio'); await ir('novo'); await btn('Salvar produto').click(); await com('[name=nome]', 'Escreva o nome do produto.', true); assert(!(await p.locator('#aviso.ve', { hasText: 'Escreva o nome' }).count())); await tres('3-erro');
    await p.fill('[name=nome]', 'A'); await sem('[name=nome]');
    // abre sozinho quando algo ali foi mudado
    await ir('editar/c'); assert.deepEqual([await aberto(), await resumo()], [false, 'Avisa quando sobrar 1']);
    await mais.locator('summary').click(); await p.fill('[name=apelidos]', 'cremezinho'); await btn('Salvar produto').click(); await ve('Alterações salvas.'); await ir('inicio'); await ir('editar/c'); assert.deepEqual([await aberto(), await resumo()], [true, 'Avisa quando sobrar 1 · com apelido']);
    await tres('4-aberto');

    // telefone do cliente: digitando no fim formata; no meio o cursor fica
    const tel = () => p.inputValue('[name=telefone]'), clientes = async () => Object.fromEntries((await loja('clientes')).map((c) => [c.nome, c.telefone]));
    await ir('clienteEditar/novo'); await p.fill('[name=nome]', 'Rosa'); await p.locator('[name=telefone]').pressSequentially('1198765432'); assert.equal(await tel(), '1198765432'); await p.keyboard.type('1'); assert.equal(await tel(), '(11) 98765-4321');
    await p.keyboard.press('Backspace'); assert.equal(await tel(), '(11) 98765-432'); await p.keyboard.type('1'); assert.equal(await tel(), '(11) 98765-4321');
    await p.locator('[name=telefone]').evaluate((e) => e.setSelectionRange(5, 5)); await p.keyboard.type('9'); assert.deepEqual([await tel(), await p.locator('[name=telefone]').evaluate((e) => e.selectionStart)], ['(11) 998765-4321', 6]);
    // colado ou preenchido sozinho, com +55 ou 0055
    for (const t of ['+55 (11) 98765-4321', '0055 11 98765-4321', '011 98765-4321']) { await p.fill('[name=telefone]', t); assert.equal(await tel(), '(11) 98765-4321', t); }
    // incompleto e dica, nao impede salvar
    await p.fill('[name=telefone]', '98765-4321'); await sem('[name=telefone]'); await p.focus('[name=obs]'); await com('[name=telefone]', 'Falta o DDD: sem ele o WhatsApp não abre.', false); await tres('5-telefone');
    await p.fill('[name=telefone]', '11987654321'); await sem('[name=telefone]');
    await p.fill('[name=telefone]', '98765-4321'); await btn('Salvar').click(); await h1('Rosa'); assert.equal((await clientes()).Rosa, '98765-4321');
    // o que nao e telefone fica como ela escreveu; o antigo so e arrumado na tela
    await ir('clienteEditar/novo'); await p.fill('[name=nome]', 'Lia'); await p.fill('[name=telefone]', 'falar com a filha'); await p.focus('[name=obs]'); await sem('[name=telefone]'); await btn('Salvar').click(); await h1('Lia'); assert.equal((await clientes()).Lia, 'falar com a filha');
    await por('clientes', [{ id: 'j', nome: 'Joana', telefone: '5511912345678', obs: '' }]); await p.reload(); await ir('cliente/j'); await ve('(11) 91234-5678'); assert.equal((await clientes()).Joana, '5511912345678');
    await btn('Editar cliente').click(); assert.equal(await tel(), '(11) 91234-5678');
    await ir('clientes'); for (const q of ['11912345678', '(11) 91234', '1234-5678']) { await p.fill('#busca', q); assert.deepEqual(await p.locator('#res .rg b.t').allTextContents(), ['Joana'], q); }
    // guardar pedido
    await ir('inicio'); await tile('Batom').click(); await p.locator('.sacola-bar').click(); await btn('Guardar para depois').click(); await btn('Outra').click(); await folha.locator('input').fill('Ana'); await folha.locator('.rg', { hasText: 'Cadastrar' }).click();
    await p.fill('#telPedido', '98765'); await p.focus('#obsPedido'); await com('#telPedido', 'Confira o número: assim o WhatsApp pode não abrir.', false);
    await p.fill('#telPedido', '0055 11 98765-4321'); await sem('#telPedido'); await btn(/^Reservar/).click(); await h1('Ana'); assert.deepEqual([(await loja('pedidos'))[0].telefone, (await clientes()).Ana], ['(11) 98765-4321', '(11) 98765-4321']);

    // validade na entrada
    await ir('produto/c'); await btn('Dar entrada').click(); await p.fill('.ival[data-k="0"]', '1'); await p.focus('.iv[data-k="0"]'); await com('.ival[data-k="0"]', 'Escreva a validade com mês e ano, como 01/28.', true);
    await p.fill('.ival[data-k="0"]', '0130'); await sem('.ival[data-k="0"]'); await btn('Descartar').click(); await naFolha('Descartar').click();

    // loja (fingida, sem rede): WhatsApp e chave Pix
    await p.route('https://loja.exemplo/**', (q) => q.abort());
    await por('config', [{ k: 'loja', v: { url: 'https://loja.exemplo', slug: 'rosa', chave: 'x', aberta: false, nome: 'Loja', vendedora: 'Rosa', whatsapp: '11988887777', ocultos: [] } }]);
    await ir('loja'); await p.reload(); await h1('Minha loja'); assert.equal(await p.inputValue('#zapLoja'), '(11) 98888-7777');
    const zap = async () => (await loja('config')).find((v) => v.k === 'loja').v.whatsapp;
    await p.fill('#zapLoja', '+55 11 98765-4321'); assert.equal(await p.inputValue('#zapLoja'), '(11) 98765-4321'); await p.focus('#sobreEntrega'); await p.waitForTimeout(150); assert.equal(await zap(), '11987654321');
    await p.fill('#zapLoja', '123'); await p.focus('#sobreEntrega'); await com('#zapLoja', 'Escreva o WhatsApp com DDD, como 11 98888-7777.', true); assert.equal(await foco(), 'sobreEntrega');
    await p.fill('#zapLoja', '11987654321'); await sem('#zapLoja');
    await p.locator('[data-pixtipo=email]').click(); await p.fill('#pixChave', 'rosa@exemplo'); assert.equal(await p.locator('#erroPix').count(), 0); await p.focus('#pixNome'); await p.locator('#erroPix').waitFor();
    assert.deepEqual([await p.getAttribute('#pixChave', 'aria-invalid'), await foco()], ['true', 'pixNome']); await p.locator('#erroPix').scrollIntoViewIfNeeded(); await foto('6-pix');
    await p.fill('#pixChave', 'rosa@exemplo.com'); assert.equal(await p.locator('#erroPix').count(), 0);
    // tocar em Salvar a chave saindo do campo: um toque so
    await p.fill('#pixNome', 'Rosa'); await p.fill('#pixCidade', 'Santos'); await p.fill('#pixChave', 'rosa@exemplo'); await btn('Salvar a chave').click(); await p.locator('#erroPix').waitFor();
    await p.fill('#pixChave', 'rosa@exemplo.com'); await btn('Salvar a chave').click(); await folha.getByText('O dinheiro vai para esta chave').waitFor(); await naFolha('Voltar e corrigir').click();
    // #zapLoja so aceita telefone brasileiro
    await ir('loja'); await h1('Minha loja');
    for (const t of ['+1 212 555 0100', '+55 98765-4321', '(55) 99234-56789']) {
      await p.fill('#zapLoja', ''); await p.locator('#zapLoja').pressSequentially(t); await p.focus('#sobreEntrega'); await com('#zapLoja', 'Escreva o WhatsApp com DDD, como 11 98888-7777.', true); assert.equal(await zap(), '11987654321', t);
    }
    // erro novo tira o aviso de sucesso antigo
    await p.fill('#zapLoja', '11900001111'); await p.focus('#sobreEntrega'); await ve('Salvo.'); await p.fill('#zapLoja', '123'); await p.focus('#sobreEntrega'); await com('#zapLoja', 'Escreva o WhatsApp com DDD, como 11 98888-7777.', true); assert.equal(await p.locator('#aviso.ve').count(), 0);
    await p.fill('#zapLoja', '11900001111');
    x.erros.length = 0; // a loja fingida nao responde

    // o erro do Salvar nao e apagado pela conferencia de quando o campo perde o foco
    await ir('inicio'); await ir('novo'); await p.focus('[name=nome]'); await btn('Salvar produto').click(); await p.waitForTimeout(100); await com('[name=nome]', 'Escreva o nome do produto.', true);
    await ir('inicio'); await ir('parecido/c'); await p.locator('[data-par=outro]').click(); await p.focus('[name=nome]'); await btn('Salvar produto').click(); await p.waitForTimeout(100); await com('[name=nome]', 'Mude o nome: já existe um produto com este.', true);
    // telefone digitado tecla a tecla: nada some
    let k = 0;
    for (const t of ['11 3456-7890 11 98765-4321', '3456-7890 3456-7891', '11 3456-7890 ramal 12', '11 98765-4321 (Rosa)', '11 98765-4321 - filha', '44 20 7946 0958', '015 21 98765-4321', '11987654321 (Rosa)', '11987654321 ramal 12', '(55) 99234-56789']) {
      const nome = 'Joana ' + ++k, gravado = t.replace(/^11987654321/, '(11) 98765-4321');
      await ir('inicio'); await ir('clienteEditar/novo'); await p.fill('[name=nome]', nome); await p.locator('[name=telefone]').pressSequentially(t); await btn('Salvar').click(); await h1(nome); assert.equal((await clientes())[nome], gravado, t);
    }
    // apagar e digitar no meio nao leva o cursor para o fim; teclado do Android (composicao) e digitacao
    await ir('inicio'); await ir('clienteEditar/novo'); const campo = p.locator('[name=telefone]'), onde = () => campo.evaluate((e) => [e.value, e.selectionStart]);
    await campo.fill('11988887766'); await campo.evaluate((e) => { e.focus(); e.setSelectionRange(12, 12); }); await p.keyboard.press('Backspace'); await p.keyboard.type('2'); assert.deepEqual(await onde(), ['(11) 98888-2766', 12]);
    await campo.evaluate((e) => e.setSelectionRange(11, 11)); await p.keyboard.press('Backspace'); assert.deepEqual(await onde(), ['(11) 988882766', 10]);
    await campo.fill(''); await campo.focus(); const cdp = await p.context().newCDPSession(p); let t = '';
    for (const c of '1134567890 9') { t += c; await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length }); }
    assert.equal(await campo.inputValue(), '1134567890 9');

    // toque rente a borda: o botao encolhe quando apertado e o clique nao pode se perder
    await ir('inicio'); const rente = async (nome, sel) => {
      for (const lado of ['esq', 'dir', 'cima', 'baixo']) {
        await sel.evaluate((e) => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
        const q = await sel.boundingBox(), px = lado === 'esq' ? q.x + 2 : lado === 'dir' ? q.x + q.width - 2 : q.x + q.width / 2, py = lado === 'cima' ? q.y + 2 : lado === 'baixo' ? q.y + q.height - 2 : q.y + q.height / 2;
        if (!(await sel.evaluate((e, [x, y]) => e.contains(document.elementFromPoint(x, y)), [px, py]))) continue; // canto redondo
        await sel.evaluate((e) => { window.__c = 0; e.__h = (ev) => { window.__c++; ev.preventDefault(); ev.stopImmediatePropagation(); }; e.addEventListener('click', e.__h, true); });
        await p.mouse.move(px, py); await p.mouse.down(); await p.waitForTimeout(180); await p.mouse.up(); await p.mouse.move(0, 0);
        assert.equal(await p.evaluate(() => window.__c), 1, `toque perdido: ${nome} ${lado}`);
        await sel.evaluate((e) => e.removeEventListener('click', e.__h, true));
      }
    };
    await rente('cartao', tile('Batom')); await rente('aba', p.locator('#abas a').nth(2));
    await tile('Batom').click(); await rente('mais', p.locator('.sobre .mais').first()); await rente('sacola', p.locator('.sacola-bar'));
    await ir('produtos'); await rente('linha', p.locator('#res .rg').first());
    await ir('novo'); await rente('salvar', p.locator('#base .pri')); await rente('tipo', p.locator('#tiposF .tipo').first()); await rente('foto', p.locator('.foto .bt').first()); await rente('mais opcoes', p.locator('#maisOpcoes summary'));
    await p.evaluate(() => localStorage.removeItem('rascunho')); await p.reload(); await p.waitForSelector('#abas a'); // a sacola do teste de toque

    // numero de fora: o WhatsApp abre com os digitos dele
    await por('clientes', [{ id: 'l', nome: 'Lia Fora', telefone: '+351 912 345 678', obs: '' }]); await p.reload(); await ir('cliente/l'); assert.equal((await p.getAttribute('.chamarZap', 'href')).split('?')[0], 'https://wa.me/351912345678');
    // entrada: o recado continua depois que a tela se redesenha
    await ir('inicio'); await ir('produto/c'); await btn('Dar entrada').click(); await p.locator('.ival[data-k="0"]').pressSequentially('1'); await p.getByRole('button', { name: 'Pôr mais um Creme para mãos' }).click(); await com('.ival[data-k="0"]', 'Escreva a validade com mês e ano, como 01/28.', true);
    await btn('Descartar').click(); await naFolha('Descartar').click();

    // ditado "separa": vai para Guardar pedido, sem gravar nada
    const conta = async () => [(await loja('operacoes')).length, (await loja('pedidos')).length];
    const antesDitado = await conta();
    await ir('ditar'); await p.fill('#frase', 'separa um creme para mãos para a Joana'); await btn('Continuar').click(); await h1('Guardar para quem?'); assert.deepEqual(await conta(), antesDitado); await foto('7-separa');
    await btn('Sacola').click(); await btn('Guardar para depois').waitFor(); assert.equal(await btn('Concluir venda').count(), 0);
    // esvaziou a sacola: a venda seguinte nao herda o "guardar"
    await p.getByRole('button', { name: /^Tirar um/ }).click(); await ir('inicio'); await tile('Batom').click(); await p.locator('.sacola-bar').click(); await btn('Concluir venda').waitFor();
    await btn('Descartar').click(); await naFolha('Descartar').click();
    await ir('ditar'); await p.fill('#frase', 'separa um riniu para a Joana'); await btn('Continuar').click(); await h1('Está certo?'); assert.equal(await btn('Concluir venda').count(), 0); await btn('Guardar para depois').waitFor(); await foto('7-separa-duvida');
    await btn('É uma venda').click(); await btn('Concluir venda').waitFor(); await btn('Descartar').click(); await naFolha('Descartar').click();

    // backup em arquivo: so conta quando ela diz que mandou
    await p.evaluate(() => { window.Capacitor.Plugins.Arquivo = { escrever: async () => {}, compartilhar: () => new Promise((ok) => { window.__voltou = ok; }) }; });
    const ultimo = async () => (await loja('config')).find((v) => v.k === 'ultimoBackup')?.v ?? null, pergunta = folha.getByText('O arquivo foi mesmo para o Drive ou WhatsApp?');
    const fazer = async () => { await p.evaluate(() => { window.__voltou = null; }); await btn('Fazer backup agora').click(); await p.waitForFunction(() => window.__voltou); await p.waitForTimeout(100); assert.equal(await pergunta.count(), 0); assert.equal(await ultimo(), null); await p.evaluate(() => window.__voltou()); await pergunta.waitFor(); assert.equal(await ultimo(), null); };
    await ir('mais'); await fazer(); await foto('8-backup'); await naFolha('Não mandei').click(); await p.waitForTimeout(150); assert.equal(await ultimo(), null); await ve('Nenhum backup feito ainda.');
    await fazer(); await p.evaluate(() => window.voltarApp()); await p.waitForTimeout(150); assert.equal(await ultimo(), null);
    // o Android nunca respondeu: o resto do app salva, e tocar de novo leva a pergunta
    await p.evaluate(() => { window.__voltou = null; }); await btn('Fazer backup agora').click(); await p.waitForFunction(() => window.__voltou);
    await ir('clienteEditar/novo'); await p.fill('[name=nome]', 'Salva mesmo assim'); await btn('Salvar').click(); await h1('Salva mesmo assim');
    await ir('mais'); await p.waitForTimeout(2100); await btn('Fazer backup agora').click(); await pergunta.waitFor(); await naFolha('Não mandei').click(); await p.waitForTimeout(150); assert.equal(await ultimo(), null);
    // saiu e voltou sem resposta: a pergunta aparece sozinha
    const olho = (v) => p.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await p.evaluate(() => { window.__voltou = null; }); await btn('Fazer backup agora').click(); await p.waitForFunction(() => window.__voltou); await olho('hidden'); await p.waitForTimeout(100); assert.equal(await pergunta.count(), 0); await olho('visible'); await pergunta.waitFor(); await naFolha('Não mandei').click(); await p.waitForTimeout(150);
    await fazer(); await naFolha('Sim, mandei').click(); await ve('Último backup:'); assert(await ultimo());
    await apertado(['novo', 'editar/c', 'clienteEditar/novo']);
  },

  async novidades(novo) {
    const { p, ir, btn, naFolha, folha, ve, foto, por, loja, cabe } = await novo(false), vista = () => p.evaluate(() => localStorage.novidades ?? null), abre = () => p.waitForSelector('#abas a').then(() => p.waitForTimeout(500));
    const titulo = folha.getByRole('heading', { name: /^Novidades da versão/ }), atual = await vista();
    assert(/^1\.\d+$/.test(atual)); assert.equal(await titulo.count(), 0); // instalacao nova: nao mostra
    await por('produtos', PRODS); await p.reload(); await abre(); assert.equal(await titulo.count(), 0);
    // atualizou vindo de uma versao que nem tinha isto
    await p.evaluate(() => { delete localStorage.novidades; }); await p.reload(); await titulo.waitFor(); await p.waitForTimeout(400); await foto('1-abriu'); assert.equal(await vista(), null);
    await naFolha('Entendi').click(); assert.equal(await vista(), atual); await p.reload(); await abre(); assert.equal(await titulo.count(), 0);
    // o voltar do celular tambem fecha, e vale como visto
    await p.evaluate(() => { localStorage.novidades = '1.15'; }); await p.reload(); await titulo.waitFor(); await folha.getByText('Versão 1.16').waitFor(); assert.equal(await folha.getByText('Versão 1.15').count(), 0);
    await p.evaluate(() => window.voltarApp()); await p.waitForTimeout(400); assert.equal(await vista(), atual);
    // no meio de um cadastro nao entra por cima; aparece na proxima vez
    await p.evaluate(() => { localStorage.novidades = '1.16'; }); await ir('novo'); await p.reload(); await p.waitForSelector('#fp'); await p.waitForTimeout(500); assert.equal(await titulo.count(), 0); assert.equal(await vista(), '1.16');
    await ir('inicio'); await p.reload(); await titulo.waitFor(); await naFolha('Entendi').click();
    // sempre a mao em Backup e ajuda, e cabe em celular pequeno com letra grande
    await ir('mais'); await ve('Meu Estoque ' + atual); await p.setViewportSize({ width: 320, height: 640 });
    for (const f of ['', '30px']) {
      await p.evaluate((f) => { document.documentElement.style.fontSize = f; }, f); await btn('Ver as novidades').click(); await folha.getByRole('heading', { name: 'O que mudou' }).waitFor(); await p.waitForTimeout(400);
      assert.deepEqual(await cabe('novidades ' + f), []); await foto('2-lista320' + f); await naFolha('Entendi').click(); await p.waitForTimeout(300);
    }
  },

  async cadastro(novo) {
    const { p, ir, btn, naFolha, folha, ve, h1, cod, linha, loja, foto, aba, apertado } = await novo(false);
    const codigos = () => p.inputValue('[name=codigos]'), nomes = async () => (await loja('produtos')).map((v) => v.nome), espera = (v) => p.waitForFunction((v) => document.querySelector('[name=codigos]').value === v, v);
    const cad = async (nome, preco, q, val) => { await p.fill('[name=nome]', nome); await p.fill('[name=preco]', preco); await p.fill('[name=custo]', '10,00'); await p.fill('[name=qtd]', q); if (val) await p.fill('[name=validade]', val); await btn('Salvar produto').click(); await p.locator('h1', { hasText: nome }).waitFor(); };
    await ve('Nenhum produto ainda.');
    await btn('Escanear').click(); await naFolha('Cadastrar este produto').click(); await p.waitForSelector('#fp'); assert.equal(await codigos(), '7891000000012');
    await btn('Salvar produto').click(); await ve('Escreva o nome do produto.'); assert(await p.locator('.errado').count());
    // aberto pela venda: volta com o produto na sacola
    await p.fill('[name=nome]', 'Creme <i>noite</i>'); await p.fill('[name=preco]', '25,90'); await p.fill('[name=qtd]', '5'); await p.fill('[name=validade]', '01/30'); await foto('1-cadastro'); await btn('Salvar produto').click(); await ve('1 item na sacola');
    await p.locator('.sacola-bar').click(); await btn('Descartar').click(); await naFolha('Descartar').click(); await p.waitForSelector('.grade');
    // codigos: repetido, de outro produto, digitado
    await ir('novo'); await p.fill('[name=nome]', 'Pulseira'); await cod('111'); await btn('Escanear').click(); await espera('111');
    await cod('111'); await btn('Escanear').click(); await ve('Esse código já está aqui.');
    await cod('7891000000012'); await btn('Escanear').click(); await folha.getByText('Esse código já está cadastrado').waitFor(); await naFolha('Voltar').click(); assert.equal(await codigos(), '111');
    await cod('7891000000012'); await btn('Escanear').click(); await naFolha('Usar também neste produto').click(); await espera('111, 7891000000012');
    await btn('Salvar produto').click(); await h1('Pulseira'); assert.equal((await nomes()).length, 2);
    await ir('inicio'); await ir('novo'); await p.fill('[name=nome]', 'Pingente'); await p.fill('[name=codigos]', '111'); await btn('Salvar produto').click(); await folha.locator('.rg', { hasText: 'Pulseira' }).click(); await naFolha('Sair sem salvar').click(); await h1('Pulseira'); assert(!(await nomes()).includes('Pingente'));
    // mesmo codigo em dois: pergunta qual
    await aba('Produtos'); await cod('7891000000012'); await btn('Buscar pelo código de barras').click(); await folha.locator('.rg', { hasText: 'Pulseira' }).click(); await h1('Pulseira');
    // foto pela camera e pela galeria
    await btn('Editar produto').click(); assert.equal(await p.getAttribute('#arqCamera', 'capture'), 'environment'); assert.equal(await p.getAttribute('#arqFoto', 'capture'), null);
    await p.setInputFiles('#arqCamera', S + 'cadastro-1-cadastro.png'); await p.waitForSelector('#previa:visible'); await btn('Remover foto').click(); await p.waitForSelector('#previa', { state: 'hidden' }); await p.setInputFiles('#arqFoto', S + 'cadastro-1-cadastro.png'); await p.waitForSelector('#previa:visible');
    await btn('Salvar produto').click(); await p.waitForSelector('.ficha img'); await p.reload(); await p.waitForSelector('.ficha img');
    await btn('Editar produto').click(); await p.evaluate(() => { window.Capacitor.Plugins.Leitor.checkPermissions = async () => ({ camera: 'denied' }); }); await p.dispatchEvent('#arqCamera', 'cancel'); await ve('A câmera está bloqueada.');
    // nome igual pergunta
    await ir('inicio'); await ir('novo'); await p.fill('[name=nome]', 'pulseira'); await btn('Salvar produto').click(); await folha.getByText('Já existe um produto assim').waitFor(); await naFolha('Voltar').click();
    await ir('inicio'); await ir('novo'); await cad('Perfume', '80,00', '2', '0120'); await ve('Vencido');
    await aba('Vender'); await p.locator('.aviso', { hasText: 'atenção' }).click(); await h1('Avisos'); await ve('Venceu em'); await foto('2-avisos');
    // corrigir quantidade, desfazer
    await aba('Produtos'); await linha('Perfume').click(); await btn('Corrigir quantidade').click(); await folha.locator('[name=q]').fill('7'); await naFolha('Salvar').click(); await ve('7 peças'); await p.locator('#aviso button').click(); await ve('2 peças');
    // apagar
    await btn('Apagar produto').click(); await folha.locator('.perigo').click(); await ve('Produto apagado'); assert(!(await nomes()).includes('Perfume'));
    // clientes
    await aba('Clientes'); await btn('Nova cliente').click(); await btn('Salvar').click(); await ve('Escreva o nome do cliente.'); await p.fill('[name=nome]', 'Ana Lima'); await btn('Salvar').click(); await h1('Ana Lima'); await btn('Editar cliente').click(); await p.fill('[name=telefone]', '11 98888-7777'); await btn('Salvar').click(); await ve('(11) 98888-7777');
    await btn('Nova venda para Ana').click(); await ve('A venda é para Ana Lima');
    await apertado(['inicio', 'novo', 'produtos', 'clientes', 'clienteEditar/novo', 'avisos', 'mais', 'ditar', 'historico', 'vendas']);
  },

  // 1.19: peca unica sem aviso, sair sem salvar, cliente a vista, "Continuar" em destaque, vencida com "Tirar"
  async semsusto(novo) {
    const x = await novo(true), { p, ir, btn, naFolha, folha, ve, h1, loja, por, aba, tile, foto, apertado } = x;
    const minimo = () => p.inputValue('[name=minimo]'), aviso = async (nome) => (await loja('produtos')).find((v) => v.nome === nome).minimo;
    // peca unica nao nasce "Acabando"; creme, perfume e maquiagem sim; o que ela digita vale
    await ir('novo'); assert.equal(await minimo(), '0'); await p.fill('[name=qtd]', '2'); assert.equal(await minimo(), '1'); await p.fill('[name=qtd]', '0'); assert.equal(await minimo(), '1');
    await p.fill('[name=qtd]', '1'); assert.equal(await minimo(), '0'); await p.locator('[data-tipo=Cremes]').click(); assert.equal(await minimo(), '1'); await p.locator('[data-tipo=Semijoias]').click(); assert.equal(await minimo(), '0');
    await p.fill('[name=categoria]', 'perfume'); assert.equal(await minimo(), '1'); await p.fill('[name=categoria]', ''); await p.fill('[name=nome]', 'Batom nude'); assert.equal(await minimo(), '1'); await p.fill('[name=nome]', 'Anel Joana'); assert.equal(await minimo(), '0');
    await btn('Salvar produto').click(); await h1('Anel Joana'); assert.equal(await aviso('Anel Joana'), 0); assert.equal(await p.locator('#tela .marca.ruim').count(), 0);
    // parecido olha a quantidade nova
    await btn('Cadastrar parecido').click(); await p.locator('[data-par=outro]').click(); await p.fill('[name=nome]', 'Anel liso'); await p.fill('[name=qtd]', '5'); assert.equal(await minimo(), '1');
    await p.locator('#maisOpcoes > summary').click(); await p.fill('[name=minimo]', '3'); await p.fill('[name=qtd]', '1'); await p.locator('[data-tipo=Cremes]').click(); assert.equal(await minimo(), '3');
    // sair sem salvar: so pergunta se mudou; vale no Voltar da tela, no do Android e nas abas
    const sair = folha.getByText('Sair sem salvar?').first(), semPergunta = async () => { await p.waitForTimeout(150); assert(!(await folha.isVisible()), 'perguntou a toa'); };
    await btn('Voltar').click(); await sair.waitFor(); await foto('1-sair'); await naFolha('Continuar preenchendo').click(); assert.equal(await p.inputValue('[name=nome]'), 'Anel liso');
    await p.evaluate(() => window.voltarApp()); await sair.waitFor(); await p.evaluate(() => window.voltarApp()); await semPergunta(); await h1('Cadastrar parecido');
    await aba('Vender'); await sair.waitFor(); await naFolha('Sair sem salvar').click(); await h1('Vender');
    await aba('Produtos'); await btn('Produto').click(); await btn('Voltar').click(); await semPergunta(); await h1('Produtos');
    await ir('editar/c'); await aba('Produtos'); await semPergunta(); await h1('Produtos');
    for (const mexer of [() => p.locator('[data-tipo=Joias]').click(), () => p.fill('[name=codigos]', '100, 555'), () => p.setInputFiles('#arqFoto', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGO8I6T2n4GBgYGJAQrgDAAjtQGbOZ7E7QAAAABJRU5ErkJggg==', 'base64') }),
      async () => { await p.locator('#marcaB').click(); await naFolha('Sem marca').click(); }]) {
      await ir('editar/c'); await mexer(); await p.waitForTimeout(150); await aba('Vender'); await sair.waitFor(); await naFolha('Sair sem salvar').click(); await h1('Vender');
    }
    await ir('editar/c'); await p.fill('[name=preco]', '3000'); await btn('Salvar produto').click(); await ve('Alterações salvas.'); await semPergunta();
    // cliente a vista, com Tirar na sacola vazia; reabrir esquece
    await por('clientes', [{ id: 'j', nome: 'Joana', telefone: '', obs: '' }]); await p.reload(); await p.waitForSelector('#abas a');
    const barra = p.locator('#base .para-quem'), paraJoana = async () => { await ir('cliente/j'); await btn('Nova venda para Joana').click(); await barra.getByText('Venda para Joana').waitFor(); };
    await paraJoana(); await foto('2-cliente'); await barra.getByRole('button', { name: 'Tirar' }).click(); assert.equal(await barra.count(), 0);
    await paraJoana(); await p.reload(); await p.waitForSelector('.grade'); assert.equal(await barra.count(), 0); assert.equal((await p.evaluate(() => JSON.parse(localStorage.rascunho))).clienteId, null);
    await p.evaluate(() => { localStorage.rascunho = JSON.stringify({ v: 2, tipo: 'saida', motivo: 'venda', clienteId: null, clienteNovo: { nome: 'Joana', opcoes: [] }, itens: [] }); }); await p.reload(); await p.waitForSelector('.grade'); assert.equal(await barra.count(), 0);
    await paraJoana(); await tile('Batom').click(); await p.locator('.sacola-bar', { hasText: 'Venda para Joana' }).waitFor(); await p.reload(); await p.locator('.sacola-bar', { hasText: 'Venda para Joana' }).waitFor();
    // algo pela metade: Continuar em destaque; fechar e continuar nao apagam
    const itens = () => p.evaluate(() => JSON.parse(localStorage.rascunho).itens.length), outra = async () => { await ir('cliente/j'); await btn('Nova venda para Joana').click(); await folha.getByText('Há uma venda não terminada').waitFor(); };
    await outra(); assert.equal(await folha.locator('.bt.pri').textContent(), 'Continuar'); await foto('3-continuar'); await naFolha('Cancelar').click(); assert.equal(await itens(), 1);
    await outra(); await naFolha('Continuar').click(); await h1('Está certo?'); assert.equal(await itens(), 1);
    await ir('produto/c'); await btn('Dar entrada').click(); await naFolha('Apagar e começar outra').click(); await h1('Dar entrada');
    await ir('inicio'); await tile('Creme').click(); await folha.getByText('Há uma entrada não terminada').waitFor(); await naFolha('Continuar').click(); await h1('Dar entrada');
    // vencida mostra Tirar; a vencer continua com Vender
    const breve = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 7);
    await p.evaluate(() => { localStorage.removeItem('rascunho'); });
    await por('produtos', (await loja('produtos')).map((v) => (v.id === 'c' ? { ...v, lotes: [{ validade: '2020-01', qtd: 2 }] } : v.id === 'b' ? { ...v, lotes: [{ validade: breve, qtd: 2 }] } : v))); await p.reload(); await p.waitForSelector('#abas a');
    const it = (n) => p.locator('#tela .it', { hasText: n }).locator(':scope > .bt'); await ir('avisos');
    assert.deepEqual([await it('Creme para mãos').textContent(), await it('Batom vermelho').textContent()], ['Tirar', 'Vender']);
    await apertado(['avisos', 'novo']); await ir('avisos'); await it('Creme para mãos').click(); await h1('Tirar sem vender'); await btn('Tirar 2 peças').waitFor();
    // codigo novo da entrada: o aviso olha quantas chegaram
    for (const [q, m] of [[1, '0'], [3, '1']]) {
      await p.evaluate((q) => { localStorage.removeItem('rascunho'); localStorage.novos = JSON.stringify([{ codigo: '900' + q, qtd: q }]); }, q); await p.reload(); await p.waitForSelector('#abas a');
      await ir('produtos'); await p.locator('[data-a=novaEntrada].aviso').click(); await p.locator('.pede', { hasText: '900' + q }).getByRole('button', { name: 'Cadastrar' }).click(); assert.equal(await minimo(), m);
    }
    // cadastro aberto no meio da venda: continuar preenchendo nao perde a volta para a sacola
    await p.evaluate(() => { localStorage.removeItem('rascunho'); localStorage.removeItem('novos'); }); await p.reload(); await p.waitForSelector('#abas a');
    await ir('inicio'); await x.cod('777'); await btn('Escanear').click(); await naFolha('Cadastrar este produto').click(); await p.fill('[name=nome]', 'Brinco Joana'); await x.cod(null);
    await btn('Voltar').click(); await sair.waitFor(); await naFolha('Continuar preenchendo').click(); await btn('Salvar produto').click(); await p.locator('.sacola-bar', { hasText: '1 item' }).waitFor(); assert.equal(await aviso('Brinco Joana'), 0);
    // aviso do celular tocado e codigo que ja e de outro produto: tambem perguntam antes de largar o cadastro
    await p.addInitScript(() => { window.Capacitor.Plugins.Avisos = { programar: async () => {}, vigiarLoja: async () => {}, estado: async () => ({ liberado: true }), pedir: async () => ({ liberado: true }), addListener: async (e, f) => { if (e === 'abrir') window.__tocar = f; }, rota: async () => ({ rota: null }) }; });
    await p.evaluate(() => { localStorage.removeItem('rascunho'); }); await p.reload(); await p.waitForSelector('#abas a'); await p.waitForFunction(() => window.__tocar);
    const tocar = (rota) => p.evaluate((rota) => window.__tocar({ rota }), rota);
    await ir('novo'); await p.fill('[name=nome]', 'Colar novo'); await tocar('pedidos'); await sair.waitFor(); await naFolha('Continuar preenchendo').click(); assert.equal(await p.inputValue('[name=nome]'), 'Colar novo');
    const repetido = async () => { await x.cod('100'); await btn('Escanear').click(); await folha.getByText('Esse código já está cadastrado').waitFor(); await folha.locator('.rg').first().click(); };
    await repetido(); await sair.waitFor(); await naFolha('Continuar preenchendo').click(); assert.equal(await p.inputValue('[name=nome]'), 'Colar novo');
    await repetido(); await sair.waitFor(); await naFolha('Sair sem salvar').click(); await h1('Creme para mãos');
    await ir('novo'); await repetido(); await h1('Creme para mãos');
    await ir('novo'); await tocar('receber'); await h1('A receber');
  },

  async venda(novo) {
    const { p, ir, btn, naFolha, folha, ve, h1, cod, linha, loja, foto, aba, tile, total, concluir, estoque, ultima, texto, apertado } = await novo(true);
    // sacola pela vitrine, foco mantido, preco mudado
    await tile('Creme').click(); await p.locator('.sobre .mais').first().click(); await ve('2 itens na sacola'); assert.equal(await p.evaluate(() => document.activeElement.dataset.a), 'por');
    await foto('1-vender'); await p.locator('.sacola-bar').click(); await h1('Está certo?'); assert.equal(await total(), 'R$ 51,80'); await p.fill('.iv', '2000'); assert.equal(await total(), 'R$ 40,00');
    await btn('Outra').click(); await folha.locator('input').fill('Joana'); await folha.locator('.rg', { hasText: 'Cadastrar' }).click(); await foto('2-sacola'); await concluir(); await foto('3-feito'); assert.equal((await estoque()).c, 8); assert.equal((await ultima()).clienteNome, 'Joana');
    await btn('Desfazer venda').click(); await naFolha('Desfazer').click(); await h1('Está certo?'); assert.equal((await estoque()).c, 10); await concluir(); await btn('Nova venda').click();
    // escanear em seguida
    await cod('200', '200'); await btn('Escanear').click(); await ve('2 itens na sacola'); await p.locator('.sacola-bar').click(); await btn('Descartar').click(); await naFolha('Descartar').click();
    // voz, na duvida pergunta
    await btn('Falar').click(); await p.evaluate(() => { window.__fala = 'vendi 1 batom e 1 sabonete para a Joana'; }); await p.click('#mic'); await p.waitForFunction(() => document.querySelector('#frase').value.length > 5); // o celular dela termina mandando texto vazio: antes apagava a frase e nada acontecia
    await p.evaluate(() => { window.__aoParar = (L) => L.resultado({ texto: '' }); }); await p.click('#mic'); await h1('Está certo?');
    // o texto so chega um segundo depois de ela terminar; e, sem ouvir nada, avisa em vez de ficar parado
    await btn('Descartar').click(); await naFolha('Descartar').click();
    await p.evaluate(() => { window.__fala = ''; window.__demora = 1300; window.__aoParar = (L) => setTimeout(() => L.resultado({ texto: 'vendi 2 batons' }), 1200); });
    await btn('Falar').click(); await p.click('#mic'); await ve('Pode falar. Toque quando terminar.'); await p.click('#mic'); await h1('Está certo?'); assert.equal(await total(), 'R$ 39,80');
    await btn('Descartar').click(); await naFolha('Descartar').click(); await p.evaluate(() => { window.__aoParar = null; window.__demora = 20; });
    await btn('Falar').click(); await p.click('#mic'); await ve('Pode falar. Toque quando terminar.'); await p.click('#mic'); await ve('Não ouvi nada.');
    await p.fill('#frase', 'vendi 1 batom e 1 sabonete para a Joana'); await btn('Continuar').click(); await h1('Está certo?');
    await btn('Concluir venda').click(); await ve('Falta dizer qual é o produto'); assert(await p.locator('.item-falta.errado').count()); await foto('4-duvida');
    await btn('Cadastrar').click(); assert.equal(await p.inputValue('[name=nome]'), 'sabonete'.replace('s', (await p.inputValue('[name=nome]'))[0])); await p.fill('[name=preco]', '800'); await btn('Salvar produto').click(); await h1('Está certo?'); assert.equal(await total(), 'R$ 27,90'); await concluir();
    // falta de estoque: acerta e continua
    await ir('ditar'); await p.fill('#frase', 'vendi 3 argolas'); await btn('Continuar').click(); await h1('Está certo?'); await btn('Concluir venda').click(); await folha.getByText('O estoque não bate').waitFor(); await naFolha('Voltar').click(); assert.equal((await estoque()).a, 1); await btn('Concluir venda').click(); await naFolha('Acertar e continuar').click(); await naFolha('Sim, já pagou').click(); await h1('Venda concluída'); assert.equal((await estoque()).a, 0);
    // entrada, aprendendo o apelido; rascunho sobrevive ao fechar
    await ir('ditar'); await p.fill('#frase', 'chegaram 4 riniu'); await btn('Continuar').click(); await btn('Procurar').click(); await folha.locator('.rg', { hasText: 'Creme' }).click(); await btn('Confirmar entrada').click(); await ve('Entrada salva.'); assert.equal((await estoque()).c, 12);
    await ir('ditar'); await p.fill('#frase', 'chegaram 2 riniu'); await btn('Continuar').click(); await ve('tem 12 no estoque'); await p.reload(); await ve('tem 12 no estoque'); await foto('5-entrada'); await btn('Descartar').click(); await naFolha('Descartar').click();
    // tirar sem vender
    await aba('Produtos'); await btn('Tirar do estoque sem vender').click(); await btn('Perda ou quebra').click(); await btn('Tirar Batom vermelho').click(); await btn('Tirar 1 peça').click(); await ve('Movimentação salva.'); assert.equal((await ultima()).motivo, 'perda');
    // historico e desfazer; teclado
    await ir('historico'); await foto('6-historico'); await linha('Batom vermelho').click(); await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => document.activeElement.dataset.a), 'verOp'); await linha('Batom vermelho').click(); await naFolha('Desfazer esta').click(); await naFolha('Desfazer').click(); await ve('Movimentação desfeita');
    // resultado
    const batom = (await loja('produtos')).find((v) => v.id === 'b'), h = new Date();
    await p.evaluate(() => 0); await ir('vendas'); await h1('Resultado'); let t = await texto(); for (const v of ['Lucro', 'Mais vendidos', 'Quem mais comprou', 'Faltou o custo de']) assert(t.includes(v), v); await foto('7-resultado');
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
    const zap = async () => new URL(await p.getAttribute('a[href*="wa.me/55"]', 'href')).searchParams.get('text').replace(/\u00a0/g, ' '), btnZap = (n) => p.locator('#tela a.bt', { hasText: n }), dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); };
    await por('kits', [{ id: 'k', nome: 'Presente', preco: 7000, apelidos: [], itens: [{ produtoId: 'c', qtd: 1 }, { produtoId: 'a', qtd: 1 }] }]); await p.reload(); await p.waitForSelector('.grade');
    // anotar e reservar: cliente nova, telefone, observacao
    await aba('Pedidos'); await ve('Nenhum pedido novo.'); await foto('1-vazio'); await btn('Anotar pedido').click(); await ve('Toque nos produtos'); await tile('Argola').click(); await tile('Batom').click(); await p.locator('.sobre .mais').last().click(); await p.locator('.sacola-bar').click();
    await foto('2-sacola'); await btn('Guardar para depois').click(); await h1('Guardar para quem?'); await btn('Reservar 3 itens').click().catch(() => {}); await ve('Escolha para quem é o pedido.');
    await btn('Outra').click(); await folha.locator('input').fill('Rosa <u>Dias</u>'); await folha.locator('.rg', { hasText: 'Cadastrar' }).click(); await p.fill('#telPedido', '(11) 98888-7777'); await p.fill('#obsPedido', 'Embrulhar'); await btn('Eu entrego').click(); assert.equal(await p.inputValue('#obsPedido'), 'Embrulhar'); await foto('3-guardar');
    await btn(/^Reservar/).click(); await h1('Rosa <u>Dias</u>'); let [ped] = await peds(); assert.deepEqual([ped.estado, ped.entrega, ped.obs, ped.telefone], ['aprovado', 'entregar', 'Embrulhar', '(11) 98888-7777']); assert.equal((await estoque()).a, 1);
    assert((await p.getAttribute('a[href*="wa.me"]', 'href')).startsWith('https://wa.me/5511988887777?text=Oi%2C%20Rosa')); let z = await zap(); assert(z.includes('Guardei para você:\n- 1 Argola <b>x</b>\n- 2 Batom vermelho') && z.includes('Total: R$ 99,70.') && z.includes('Está guardado até') && !z.includes('http'), z); await btnZap('Mandar a resposta').waitFor(); assert.equal(await p.getByText('O link do pedido entra').count(), 0); await foto('4-reservado');
    // dia combinado: marca, escolhe outro, passa do prazo, guarda ate la e apaga
    await ve('Se marcar, o dia vai na mensagem do WhatsApp. Se já mandou, mande de novo.'); assert.equal(await p.getByText('A cliente não vê').count(), 0);
    const rev = ped.rev; await btn('Amanhã').click(); await ve('Dia anotado.'); [ped] = await peds(); assert.deepEqual([ped.dia, ped.rev], [dia(1), rev]); assert(!(await zap()).includes('Quando fica bom')); await foto('4b-amanha');
    await btn('Outro dia').click(); await p.fill('#diaPedido', dia(-1)); await ve('Escolha de hoje em diante'); assert.equal((await peds())[0].dia, dia(1)); await p.fill('#diaPedido', dia(12)); await ve('O dia passa do prazo.'); await foto('4c-passa-do-prazo'); await btn(/^Guardar até/).click(); await ve('Guardado para Rosa'); assert.equal(await p.getByText('O dia passa do prazo.').count(), 0); assert.equal(await p.evaluate((v) => new Date(v).toLocaleDateString('sv'), (await peds())[0].reservaAte), dia(12));
    await btn('Apagar o dia').click(); await ve('Dia apagado.'); assert(!('dia' in (await peds())[0])); await btn('Hoje').click(); await ve('Dia anotado.');
    // voltar do Android vai para Pedidos, nao para a sacola vazia
    assert.equal(await p.evaluate(() => window.voltarApp()), true); await p.waitForFunction(() => location.hash === '#/pedidos'); await cart('Rosa').locator('.selo', { hasText: 'Hoje' }).waitFor(); await foto('5-reservados');
    // a loja mostra o que esta livre
    await aba('Vender'); assert.equal(await tile('Argola').locator('.acabou').textContent(), 'Reservado'); assert((await tile('Batom').textContent()).includes('8 livres, 2 reservados')); assert((await tile('Presente').textContent()).includes('Dá para montar 0')); await foto('6-vender');
    await ir('produto/a'); await ve('Guardado para'); await linha('Rosa').waitFor(); await foto('7-produto'); await btn('Apagar produto').click(); await ve('Está guardado para Rosa'); assert.equal((await loja('produtos')).length, 4);
    // outra pessoa quer a mesma peca: so da para anotar
    await btn('Vender').click(); await ve('nada livre, 1 reservado'); await btn('Outra').click(); await folha.locator('input').fill('Lia'); await folha.locator('.rg', { hasText: 'Cadastrar' }).click(); await btn('Escolher mais').click(); await tile('Creme').click(); await p.locator('.sacola-bar').click();
    await btn('Guardar para depois').click(); await ve('Não dá para reservar agora.'); await btn('Só anotar o pedido').click(); await h1('Lia'); await ve('Falta peça.'); await foto('8-novo-falta'); assert.equal((await peds())[1].estado, 'novo'); assert.equal(await p.locator('#abas .n').textContent(), '1 novos');
    // reservar so uma parte
    await btn('Escolher o que reservar').click(); await h1('O que você vai guardar?'); assert(await p.locator('.marcar input').first().isDisabled()); await foto('9-escolher'); await p.locator('.marcar input').nth(1).uncheck(); await btn('Marque pelo menos um').click(); await ve('Marque pelo menos um item'); await p.locator('.marcar input').nth(1).check(); await btn('Reservar 1 item').click(); await ve('Ficou de fora'); await h1('Lia'); assert.deepEqual((await peds())[1].itens.map((i) => i.qtdAprovada), [0, 1]); assert.deepEqual((await peds())[1].faltou, [{ produtoId: 'a', qtd: 1 }]); assert((await peds())[1].faltouEm); assert.equal(await p.locator('#tela a[href*="wa.me"]').count(), 0); await ve('Fica anotado aqui.'); // sem telefone, sem botao
    // quem tem dia marcado vem primeiro, mesmo tendo pedido depois
    await btn('Amanhã').click(); await ve('Dia anotado.'); await ir('pedidos'); await seg('Reservados'); assert.deepEqual(await p.locator('.cart .l1 b').allTextContents(), ['Rosa <u>Dias</u>', 'Lia']); await por('pedidos', [{ ...(await peds())[0], dia: dia(3) }]); await p.reload(); await seg('Reservados'); assert.deepEqual(await p.locator('.cart .l1 b').allTextContents(), ['Lia', 'Rosa <u>Dias</u>']);
    // vender no balcao uma peca guardada: avisa
    await ir('produto/a'); await btn('Vender').click(); await btn('Concluir venda').click(); await folha.getByText('Peça reservada').waitFor(); assert((await texto('#folha')).includes('Rosa <u>Dias</u>')); await foto('10-aviso-balcao'); await naFolha('Voltar').click(); assert.equal((await estoque()).a, 1); await btn('Concluir venda').click(); await naFolha('Continuar mesmo assim').click(); await naFolha('Sim, já pagou').click(); await h1('Venda concluída'); assert.equal((await estoque()).a, 0);
    await btn('Nova venda').click(); await ve('Falta peça para um pedido reservado'); await p.locator('[data-a=verReservados]').click(); await cart('Rosa').click(); await ve('Falta peça no estoque.'); await btn('Confirmar entrega').click(); await naFolha('Sim, entreguei').click(); await ve('o pedido leva 1 e o estoque tem 0'); assert.equal((await peds())[0].estado, 'aprovado');
    await ir('historico'); await linha('Argola').click(); await naFolha('Desfazer esta').click(); await naFolha('Desfazer').click(); await ve('Movimentação desfeita');
    // entrega vira venda; desfazer volta a reservar
    await aba('Pedidos'); await cart('Rosa').click(); await btn('Confirmar entrega').click(); assert((await texto('#folha')).includes('Se for Pix, veja se o dinheiro entrou. Foto do comprovante não é prova.')); await foto('10b-entregou'); await naFolha('Ainda não').click(); await btn('Confirmar entrega').click(); await naFolha('Sim, entreguei').click(); await naFolha('Sim, já pagou').click(); await h1('Entrega feita'); await foto('11-entregue'); let e = await estoque(); assert.deepEqual([e.a, e.b], [0, 8]); let u = await ultima(); assert.deepEqual([u.motivo, u.clienteNome, u.pedidoId], ['venda', 'Rosa <u>Dias</u>', ped.id]);
    await btn('Desfazer entrega').click(); await naFolha('Desfazer').click(); await h1('Rosa'); e = await estoque(); assert.deepEqual([e.a, e.b], [1, 10]); assert.equal((await peds())[0].estado, 'aprovado');
    await btn('Confirmar entrega').click(); await naFolha('Sim, entreguei').click(); await naFolha('Sim, já pagou').click(); await h1('Entrega feita'); await btn('Voltar aos pedidos').click(); await cart('Rosa').waitFor(); await cart('Rosa').click(); await ve('Já está nas suas vendas'); await ir('historico'); await linha('Argola').click(); await naFolha('Desfazer esta').click(); assert((await texto('#folha')).includes('continuam guardadas para o pedido')); await naFolha('Desfazer').click(); await ve('Movimentação desfeita'); assert.equal((await peds())[0].estado, 'aprovado');
    // prazo vencido: avisa, nao cancela, da para renovar
    [ped] = await peds(); await por('pedidos', [{ ...ped, dia: dia(-2), reservaAte: new Date(Date.now() - 864e5).toISOString() }]); await p.goto(U + '#/pedidos'); await p.reload(); await seg('Reservados'); await ve('Guardado desde'); await cart('Rosa').getByText('Era para').waitFor(); await foto('12a-era-para'); await cart('Rosa').click(); await ve('Passou do prazo.'); await btnZap('Perguntar se ainda quer').waitFor(); assert.equal(await zap(), 'Oi, Rosa! Seu pedido ainda está separado: 1 Argola <b>x</b> e 2 Batom vermelho. Ainda quer?'); await foto('12-prazo'); await btn('Guardar por mais 7 dias').click(); await ve('Guardado para Rosa'); assert(new Date((await peds())[0].reservaAte) > new Date(Date.now() + 6 * 864e5));
    // backup leva os pedidos; cancelar solta as pecas; recuperar traz de volta
    await ir('mais'); const [d] = await Promise.all([p.waitForEvent('download'), btn('Fazer backup agora').click()]); await d.saveAs(S + 'pedidos.json'); await p.waitForTimeout(150);
    await ir('pedidos'); await seg('Reservados'); await cart('Rosa').click(); await btn('Cancelar reserva').click(); await naFolha('Sim, cancelar').click(); await ve('As peças estão livres'); await h1('Rosa'); await ve('Você cancelou a reserva.'); assert((await zap()).startsWith('Oi, Rosa! A reserva do seu pedido foi cancelada.')); assert((await btnZap('Mandar a resposta').boundingBox()).y < 560); await foto('12b-cancelado');
    await btn('Voltar').click(); await p.waitForFunction(() => location.hash === '#/pedidos'); await cart('Lia').waitFor(); assert.equal(await cart('Rosa').count(), 0); await aba('Vender'); assert.equal(await tile('Argola').locator('.acabou').count(), 0);
    await ir('mais'); await p.setInputFiles('#arqB', S + 'pedidos.json'); await naFolha('Recuperar').click(); await ve('Backup recuperado'); assert.deepEqual([(await peds())[0].estado, (await peds())[0].dia], ['aprovado', dia(-2)]);
    // so anotar, depois recusar; kit reservado; pagina da cliente
    await ir('inicio'); await tile('Batom').click(); await p.locator('.sacola-bar').click(); await btn('Lia').click(); await btn('Guardar para depois').click(); await btn('Só anotar, sem reservar').click(); await h1('Lia'); await btn('Recusar').click(); await folha.getByText('Fica anotado só para você. A cliente não vê.').waitFor(); await naFolha('A peça acabou').click(); await ve('Pedido recusado'); assert.deepEqual([(await peds())[2].estado, (await peds())[2].motivo], ['recusado', 'A peça acabou']); assert(!('faltou' in (await peds())[2])); // tinha peca
    await h1('Lia'); await ve('Você recusou este pedido.'); await foto('12c-recusado'); await btn('Voltar').click(); await p.waitForFunction(() => location.hash === '#/pedidos'); await ve('Nenhum pedido novo.');
    await seg('Entregues'); await ve('Não deram certo'); await aba('Clientes'); await linha('Lia').click(); await ve('Pedidos em aberto'); assert.equal(await btn('Mandar acesso da loja').count(), 0); await foto('13-cliente');
    const ids = (await peds()).map((v) => v.id); await por('pedidos', [{ ...(await peds())[2], id: 'nv', codigo: 9, estado: 'novo', itens: [{ produtoId: 'b', nome: 'Batom vermelho', qtd: 3, qtdAprovada: null, preco: 1990 }] }]); await p.reload(); await ir('inicio'); await tile('Creme').click();
    await apertado(['inicio', 'pedidos', 'pedido/' + ids[0], 'pedido/' + ids[1], 'pedido/nv', 'escolher/nv', 'guardar', 'movimento', 'produto/a', 'pedido/' + ids[2]]);
  },

  async melhorias(novo) {
    const { p, ir, btn, naFolha, folha, ve, h1, cod, linha, loja, foto, aba, tile, concluir, estoque, ultima, texto, por, apertado } = await novo(true);
    const prods = async () => Object.fromEntries((await loja('produtos')).map((v) => [v.id, v])), novos = () => p.evaluate(() => JSON.parse(localStorage.novos || '[]'));
    // Vender volta limpa depois da venda
    await p.fill('#busca', 'creme'); await tile('Creme').click(); await p.locator('.sacola-bar').click(); await concluir(); await btn('Nova venda').click(); await p.waitForSelector('.grade'); assert.equal(await p.inputValue('#busca'), ''); await tile('Batom').waitFor(); assert.equal(await p.evaluate(() => scrollY), 0);
    // tirar sem vender: sem motivo nao salva; motivo antigo nao fica
    await ir('produto/b'); await btn('Tirar sem vender').click(); await h1('Tirar sem vender'); assert.equal(await p.locator('.motivos .on').count(), 0); await btn('Tirar 1 peça').click(); await ve('Escolha o motivo.'); assert.equal((await estoque()).b, 10); await foto('1-motivo');
    await btn('Perda ou quebra').click(); await btn('Tirar 1 peça').click(); await ve('Movimentação salva.'); assert.equal((await ultima()).motivo, 'perda');
    await btn('Tirar do estoque sem vender').click(); await btn('Uso próprio').click(); await btn('Voltar').click(); await btn('Tirar do estoque sem vender').click(); await h1('Tirar sem vender'); assert.equal(await p.locator('.motivos .on').count(), 0);
    // cadastrar parecido: nome igual nao passa; codigo e foto nao vao
    await ir('produto/c'); await btn('Cadastrar parecido').click(); await h1('Cadastrar parecido'); assert.equal(await p.inputValue('[name=preco]'), '25,90'); assert.equal(await p.inputValue('[name=codigos]'), ''); await foto('2-parecido'); await btn('Outro produto').click(); await btn('Salvar produto').click(); await ve('Mude o nome'); await foto('2-parecido-outro');
    await p.fill('[name=nome]', 'Creme para mãos rosa'); await p.fill('[name=qtd]', '2'); await btn('Salvar produto').click(); await h1('Creme para mãos rosa'); let q = Object.values(await prods()).find((v) => v.nome.endsWith('rosa')); assert.deepEqual([q.custo, q.marca, q.categoria, q.codigos.length, (await prods()).c.nome], [1300, 'Avon', 'Cremes', 0, 'Creme para mãos']); assert(!('modelo' in q) && !('opcao' in q) && !('detalhes' in q));
    // outra cor, primeira vez: a peca antiga entra no modelo junto, com um produto na sacola
    await ir('inicio'); await tile('Creme').click(); await por('produtos', [{ ...(await prods()).b, detalhes: 'cor viva', apelidos: ['batonzinho'] }]); await p.reload();
    await ir('produto/b'); await ve('cor viva'); await btn('Cadastrar parecido').click(); assert.equal(await p.inputValue('[name=detalhes]'), ''); await btn('Salvar produto').click(); await ve('Escreva a cor ou o tamanho desta peça.'); await p.fill('[name=opcao]', 'Rosé'); await btn('Salvar produto').click(); await ve('Escreva a cor ou o tamanho da peça que você já tem.');
    await p.fill('[name=opcaoOrig]', ' rose'); await btn('Salvar produto').click(); await ve('As duas peças estão com a mesma'); await p.fill('[name=opcaoOrig]', 'Vermelho'); assert.equal(await p.inputValue('[name=nomeModelo]'), 'Batom'); await p.fill('[name=nomeModelo]', ''); await btn('Salvar produto').click(); await ve('Escreva o nome do modelo.'); await p.fill('[name=nomeModelo]', 'Batom'); await ve('As duas ficam assim: “Batom - Vermelho” e “Batom - Rosé”.'); await p.waitForTimeout(300); await foto('2-parecido-cor');
    await p.fill('[name=qtd]', '4'); await btn('Salvar produto').click(); await h1('Batom - Rosé'); let w = await prods(), rose = Object.values(w).find((v) => v.opcao === 'Rosé'); assert.deepEqual([w.b.nome, w.b.opcao, w.b.detalhes, w.b.codigos, w.b.modelo, rose.modelo.nome, rose.apelidos, (await estoque()).b, (await estoque())[rose.id]], ['Batom - Vermelho', 'Vermelho', 'cor viva', ['200'], rose.modelo, 'Batom', ['batonzinho'], 9, 4]);
    // segunda vez: so a opcao nova; repetida nao passa
    await foto('2-ficha-modelo'); await btn('Vermelho').click(); await h1('Batom - Vermelho'); await btn('Cadastrar parecido').click(); assert.equal(await p.locator('[name=opcaoOrig],[name=nomeModelo]').count(), 0); await p.fill('[name=opcao]', 'ROSE'); await btn('Salvar produto').click(); await ve('Este modelo já tem “ROSE”.'); await p.fill('[name=opcao]', 'Nude'); await ve('Fica assim: “Batom - Nude”.'); await p.waitForTimeout(300); await foto('2-parecido-segunda'); await p.fill('[name=qtd]', '0'); await btn('Salvar produto').click(); await h1('Batom - Nude'); await ve('Rosé'); w = await prods(); const nude = Object.values(w).find((v) => v.opcao === 'Nude'); assert.equal(nude.modelo.id, w.b.modelo.id); assert.equal(await p.locator('.chips .tipo').count(), 2);
    // editar: o nome do modelo muda em todas; detalhes de ate 200 letras
    await btn('Editar produto').click(); assert.equal(await p.locator('[name=nome]').count(), 0); await ve('vale para as 3 peças'); await p.fill('[name=opcao]', 'vermelho'); await btn('Salvar produto').click(); await ve('Este modelo já tem'); await p.fill('[name=opcao]', 'Nude claro'); await p.fill('[name=nomeModelo]', 'Batom mate'); await p.locator('details').evaluate((d) => { d.open = true; }); await p.locator('[name=detalhes]').evaluate((e) => { e.value = 'x'.repeat(230); }); await p.locator('[name=nomeModelo]').scrollIntoViewIfNeeded(); await foto('2-editar-modelo'); await btn('Salvar produto').click(); await ve('O nome mudou em 3 peças.'); await h1('Batom mate - Nude claro');
    w = await prods(); assert.deepEqual([w.b.nome, w[rose.id].nome, w[nude.id].nome, w[nude.id].detalhes.length, w.b.modelo], ['Batom mate - Vermelho', 'Batom mate - Rosé', 'Batom mate - Nude claro', 200, w[nude.id].modelo]);
    // detalhes: aberto quando tem texto, vazio some
    await btn('Editar produto').click(); assert.equal(await p.locator('details').getAttribute('open'), ''); await p.fill('[name=detalhes]', ' aro 16,\n100 ml '); await p.locator('[name=detalhes]').scrollIntoViewIfNeeded(); await foto('2-detalhes'); await btn('Salvar produto').click(); await ve('aro 16, 100 ml'); assert((await texto()).includes('aro 16,\n100 ml')); await btn('Editar produto').click(); await p.fill('[name=detalhes]', ' '); await btn('Salvar produto').click(); await h1('Nude claro'); assert(!('detalhes' in (await prods())[nude.id])); await btn('Editar produto').click(); assert.equal(await p.inputValue('[name=detalhes]'), ''); assert.equal((await p.textContent('#resumoMais')), 'Não avisa quando acaba · com apelido');
    // separar: o que foi mudado nos outros campos fica; com tres, as outras duas continuam
    await p.fill('[name=preco]', '700'); await btn('Separar deste modelo').click(); await foto('2-separar'); await naFolha('Separar').click(); await ve('Peça separada do modelo.'); assert.equal(await p.inputValue('[name=nome]'), 'Batom mate - Nude claro'); await btn('Salvar produto').click(); await ve('Alterações salvas.'); w = await prods(); assert.deepEqual(['modelo' in w[nude.id], 'opcao' in w[nude.id], w[nude.id].preco, w.b.modelo.nome, w[rose.id].opcao], [false, false, 700, 'Batom mate', 'Rosé']);
    // peca sozinha continua valida depois de apagar a outra; separar com duas desfaz as duas
    await ir('produto/' + rose.id); await btn('Cadastrar parecido').click(); await p.fill('[name=opcao]', 'Uva'); await btn('Salvar produto').click(); await h1('Uva'); await btn('Apagar produto').click(); await folha.locator('.perigo').click(); await ve('Produto apagado');
    await ir('editar/' + rose.id); await btn('Separar deste modelo').click(); await folha.getByText('ficaria sozinha').waitFor(); await naFolha('Separar').click(); await ve('Peça separada do modelo.'); w = await prods(); assert(!w.b.modelo && !w[rose.id].modelo && w.b.nome === 'Batom mate - Vermelho');
    await por('produtos', [{ ...w.b, modelo: { id: 'so', nome: 'Batom' }, opcao: 'Vermelho', nome: 'Batom - Vermelho' }]); await p.reload(); await ir('produto/b'); await h1('Batom - Vermelho'); assert.equal(await p.locator('.opcoes').count(), 0); await btn('Editar produto').click(); assert(!(await texto()).includes('vale para as')); await p.fill('[name=nomeModelo]', 'Batom novo'); await btn('Salvar produto').click(); await h1('Batom novo - Vermelho');
    // a venda que estava aberta continua
    await ir('inicio'); await ve('1 item na sacola'); await p.locator('.sacola-bar').click(); await btn('Descartar').click(); await naFolha('Descartar').click();
    { const z = await prods(), { modelo, opcao, detalhes, ...b } = z.b; await por('produtos', [{ ...b, nome: 'Batom vermelho', apelidos: [] }]); await p.reload(); await ir('produto/' + rose.id); for (const id of [rose.id, nude.id]) { await ir('produto/' + id); await btn('Apagar produto').click(); await folha.locator('.perigo').click(); await ve('Produto apagado'); await p.waitForTimeout(100); } }
    // tipo e marca escritos de outro jeito usam o que ja existe; editar outro campo nao troca
    await ir('novo'); await p.fill('[name=nome]', 'Hidratante'); await p.fill('[name=categoria]', 'creme'); await p.click('#marcaB'); await folha.locator('input').fill('avon'); await folha.locator('.rg').first().click(); await btn('Salvar produto').click(); await h1('Hidratante'); q = Object.values(await prods()).find((v) => v.nome === 'Hidratante'); assert.deepEqual([q.categoria, q.marca], ['Cremes', 'Avon']);
    await por('produtos', [{ ...q, categoria: 'creme' }]); await p.reload(); await ir('editar/' + q.id); await p.fill('[name=preco]', '900'); await btn('Salvar produto').click(); await ve('Alterações salvas.'); assert.equal((await prods())[q.id].categoria, 'creme');
    await aba('Produtos'); await ve('são o mesmo tipo?'); await foto('3-produtos'); await p.locator('[data-a=juntarTipos]').click(); await foto('4-juntar'); await naFolha('Juntar em').click(); await ve('Tudo junto em Cremes.'); assert.equal((await prods())[q.id].categoria, 'Cremes'); await p.locator('#aviso button').click(); await ve('são o mesmo tipo?'); assert.equal((await prods())[q.id].categoria, 'creme');
    await p.locator('[data-a=juntarTipos]').click(); await naFolha('São diferentes').click(); await p.waitForFunction(() => !document.querySelector('[data-a=juntarTipos]'));
    // caixa: codigo novo nao interrompe; a lista fica fora da venda e sobrevive ao fechar
    await btn('Dar entrada').click(); await cod('900', '100'); await btn('Escanear').click(); await p.locator('.it', { hasText: 'Creme para mãos' }).waitFor(); await ve('Código 900'); await p.waitForTimeout(1300); if (await folha.isVisible()) await p.keyboard.press('Escape');
    await cod('900', '901'); await btn('Escanear').click(); await ve('Código 901'); await p.waitForTimeout(1300); if (await folha.isVisible()) await p.keyboard.press('Escape'); assert.deepEqual(await novos(), [{ codigo: '900', qtd: 2 }, { codigo: '901', qtd: 1 }]); await foto('5-caixa');
    const antes = (await estoque()).c; await btn('Confirmar entrada').click(); await ve('2 produtos novos ficaram para cadastrar.'); assert.equal((await estoque()).c, antes + 1); await p.reload(); await ve('2 produtos escaneados para cadastrar');
    await aba('Vender'); await tile('Batom').click(); await ve('1 item na sacola'); await p.locator('.sacola-bar').click(); await btn('Descartar').click(); await naFolha('Descartar').click();
    await aba('Produtos'); await p.locator('[data-a=novaEntrada].aviso').click(); await p.locator('.pede', { hasText: '900' }).getByRole('button', { name: 'Cadastrar' }).click(); assert.equal(await p.inputValue('[name=codigos]'), '900'); assert.equal(await p.locator('[name=qtd]').count(), 0); await p.fill('[name=nome]', 'Colônia'); await btn('Salvar produto').click();
    await p.locator('.it', { hasText: 'Colônia' }).waitFor(); assert.equal(await p.locator('.it', { hasText: 'Colônia' }).locator('.iq').inputValue(), '2'); await p.locator('.pede', { hasText: '901' }).getByRole('button', { name: 'Já tenho este' }).click(); await folha.locator('.rg', { hasText: 'Batom' }).click(); await p.locator('.it', { hasText: 'Batom' }).waitFor(); assert.deepEqual(await novos(), []); assert((await prods()).b.codigos.includes('901'));
    await btn('Confirmar entrada').click(); await ve('Entrada salva.');
    // pendente que ja virou produto nao soma sozinho
    const pend = async (l) => { await p.evaluate((x) => { localStorage.novos = JSON.stringify(x); }, l); await p.reload(); await aba('Produtos'); };
    await pend([{ codigo: '901', qtd: 3 }]); assert.equal(await p.locator('[data-a=novaEntrada].aviso').count(), 0); await btn('Dar entrada').click(); await ve('já é de “Batom vermelho”'); await foto('5-ja-tem-dono'); await btn('Somar 3 nesta entrada').click(); assert.equal(await p.locator('.it', { hasText: 'Batom' }).locator('.iq').inputValue(), '3'); assert.deepEqual(await novos(), []);
    await btn('Descartar').click(); await naFolha('Descartar').click(); await pend([{ codigo: '901', qtd: 3 }]); await btn('Dar entrada').click(); await btn('Já contei, remover').click(); assert.deepEqual(await novos(), []);
    // codigo com virgula fica inteiro
    await pend([{ codigo: 'A,B/1', qtd: 1 }]); await btn('Dar entrada').click(); await btn('Cadastrar').click(); await p.fill('[name=nome]', 'Lido por QR'); await btn('Salvar produto').click(); await p.locator('.it', { hasText: 'Lido por QR' }).waitFor(); assert.deepEqual(Object.values(await prods()).find((v) => v.nome === 'Lido por QR').codigos, ['A,B/1']); await btn('Descartar').click(); await naFolha('Descartar').click();
    // “Sao diferentes” vale no cadastro
    await ir('novo'); await p.fill('[name=nome]', 'Outro hidratante'); await p.fill('[name=categoria]', 'creme'); await btn('Salvar produto').click(); await h1('Outro hidratante'); assert.equal(Object.values(await prods()).find((v) => v.nome === 'Outro hidratante').categoria, 'creme');
    // rascunho da 1.5 com motivo marcado sozinho
    await p.evaluate(() => { localStorage.rascunho = JSON.stringify({ tipo: 'saida', motivo: 'uso', clienteId: null, clienteNovo: null, itens: [{ produtoId: 'b', qtd: 1, valor: null, validade: null }] }); }); await p.reload(); await ir('produto/b'); await btn('Tirar sem vender').click(); await h1('Tirar sem vender'); assert.equal(await p.locator('.motivos .on').count(), 0); await btn('Tirar 1 peça').waitFor(); await btn('Descartar').click(); await naFolha('Descartar').click();
    // foto grande: sem custo; imagem para a cliente
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGO8I6T2n4GBgYGJAQrgDAAjtQGbOZ7E7QAAAABJRU5ErkJggg==';
    await ir('produto/b'); assert.equal(await p.locator('.ver-foto').count(), 0); await por('fotos', [{ k: 'b', v: png }]); await por('produtos', [{ ...(await prods()).b, temFoto: true }]); await p.reload(); await foto('6-ficha'); await btn('Ver foto grande').click(); await btn('Fechar').waitFor(); await ve('Vai só a foto.'); let t = await texto(); assert(t.includes('19,90') && !/8,00|11,90|custou|Ganho|estoque/i.test(t), t); assert.equal(await p.locator('#barra').isVisible(), false); await foto('7-foto');
    const [d] = await Promise.all([p.waitForEvent('download'), btn('Mandar para cliente').click()]); assert(/\.jpe?g$/.test(d.suggestedFilename())); await d.saveAs(S + 'cliente.jpg'); assert.equal(await p.evaluate(() => window.voltarApp()), true); await h1('Batom vermelho'); assert.equal(await p.locator('#barra').isVisible(), true);
    // com a loja aberta e a peca no ar vai tambem o link; com outro preco, so a foto
    await p.route('https://loja.exemplo/**', (q) => q.abort()); const cfg = { url: 'https://loja.exemplo', slug: 'rosa', chave: 'x', aberta: true, nome: 'Loja', vendedora: 'Rosa', whatsapp: '11988887777', ocultos: [] };
    const mandou = async (preco) => { await por('config', [{ k: 'loja', v: cfg }, { k: 'lojaSync', v: { cursor: 0, enviados: {}, vitrine: '', cursorPagos: 0, pagos: {}, noAr: { b: preco } } }]); await p.reload(); await ir('foto/b'); await p.evaluate(() => { window.Capacitor.Plugins.Arquivo = { compartilharImagem: async (o) => { window.__foto = o; } }; }); await btn('Mandar para cliente').waitFor(); const aviso = await p.textContent('.vf-leva'); await foto('7-foto-' + preco); await btn('Mandar para cliente').click(); await p.waitForFunction(() => window.__foto); return [aviso, await p.evaluate(() => window.__foto.texto), await p.evaluate(() => window.__foto.base64.length > 1000)]; };
    assert.deepEqual(await mandou(1990), ['Vai a foto com o link para pedir.', 'Batom vermelho, R$ 19,90. Para pedir pela loja: https://loja.exemplo/rosa#item/p:b', true]); assert.deepEqual(await mandou(1500), ['Vai só a foto.', '', true]);
    await p.evaluate(() => new Promise((o) => { const r = indexedDB.open('meu-estoque'); r.onsuccess = () => { const t = r.result.transaction('config', 'readwrite'); t.objectStore('config').delete('loja'); t.objectStore('config').delete('lojaSync'); t.oncomplete = () => { r.result.close(); o(); }; }; })); await p.reload();
    // lista de compras pelo ritmo
    const dia = (n) => new Date(Date.now() - n * 864e5).toISOString(), venda = (id, n, qtd) => ({ id, data: dia(n), tipo: 'saida', motivo: 'venda', clienteId: null, clienteNome: null, itens: [{ produtoId: 'f', nome: 'Perfume floral', qtd, valor: 5000, custo: 2000, lotes: [{ validade: null, qtd }] }] });
    await por('operacoes', [{ id: 'e1', data: dia(60), tipo: 'entrada', motivo: 'compra', clienteId: null, clienteNome: null, itens: [{ produtoId: 'f', nome: 'Perfume floral', qtd: 15, valor: 2000, custo: 2000, lotes: [{ validade: null, qtd: 15 }] }] }, venda('v1', 50, 4), venda('v2', 30, 4), venda('v3', 10, 4)]); await p.reload();
    await ir('produto/f'); await ve('Vende cerca de 6 por mês.'); await aba('Produtos'); await btn('Lista de compras').click(); await h1('Lista de compras'); await foto('8-compras'); await p.locator('#tela', { hasText: 'Perfume floral' }).waitFor();
    // tem 3; 1 mes pede 6 mais folga de 2,06 = 9; faltam 6
    await btn('Marcar tudo').click(); await foto('9-compras-marcada'); const zap = decodeURIComponent(await p.getAttribute('a[href*="wa.me"]', 'href')); assert(zap.includes('Avon') && zap.includes('- 6 Perfume floral') && !zap.includes('R$'), zap); await p.reload(); assert.equal(decodeURIComponent(await p.getAttribute('a[href*="wa.me"]', 'href')), zap);
    // quantidade ajustada nao fica presa quando o periodo muda
    await p.locator('.compra', { hasText: 'Perfume floral' }).locator('[data-a=compraMais]').click(); await p.waitForFunction(() => decodeURIComponent(document.querySelector('a[href*="wa.me"]').href).includes('- 7 Perfume')); await btn('2 meses').click(); await p.waitForFunction(() => !decodeURIComponent(document.querySelector('a[href*="wa.me"]').href).includes('- 7 Perfume')); await btn('1 mês').click();
    // nao vou repor: sai da lista, da para desfazer, e a ficha e a edicao mostram
    await por('produtos', [{ ...(await prods()).a, minimo: 1 }]); await p.reload(); const joia = p.locator('.compra', { hasText: 'Argola' }); if (await joia.locator('input').isChecked()) await joia.locator('input').click(); await foto('10-nao-repor');
    await joia.locator('[data-a=naoRepor]').click(); await ve('Saiu da lista de compras.'); await joia.waitFor({ state: 'detached' }); assert.equal((await prods()).a.semRepor, true); await p.locator('#aviso button').click(); await joia.waitFor(); assert.equal((await prods()).a.semRepor, false);
    await joia.locator('[data-a=naoRepor]').click(); await joia.waitFor({ state: 'detached' }); await ir('produto/a'); await ve('Você não vai repor'); await ir('avisos'); assert(!(await texto()).includes('Argola')); await ir('editar/a'); assert(await p.locator('[name=semRepor]').isChecked()); await p.locator('[name=semRepor]').scrollIntoViewIfNeeded(); await foto('11-editar'); await p.locator('[name=semRepor]').uncheck(); await btn('Salvar produto').click(); await ve('Alterações salvas.'); await ir('compras'); await joia.waitFor();
    // WhatsApp na ficha da cliente: so com DDD
    await por('clientes', [{ id: 'z1', nome: 'Ana Lima', telefone: '(11) 98888-7777', obs: '' }, { id: 'z2', nome: 'Bia', telefone: '8888-7777', obs: '' }]); await p.reload(); await ir('cliente/z1'); assert.equal(await p.getAttribute('#tela a[href*="wa.me"]', 'href'), 'https://wa.me/5511988887777?text=Oi%2C%20Ana!%20Tudo%20bem%3F'); await foto('12-cliente'); await ir('cliente/z2'); await ve('ponha o telefone com DDD'); assert.equal(await p.locator('#tela a[href*="wa.me"]').count(), 0);
    // marca da sacola aparece por cima da foto
    await ir('inicio'); await tile('Batom').click(); await tile('Creme').click(); assert.notEqual(await p.evaluate(() => getComputedStyle(document.querySelector('.item.dentro .campo img').parentElement, '::after').boxShadow), 'none'); await foto('13-sacola'); await p.locator('.sacola-bar').click(); await btn('Descartar').click(); await naFolha('Descartar').click();
    await p.evaluate(() => { localStorage.novos = JSON.stringify([{ codigo: '7891000000999', qtd: 12 }]); }); await por('produtos', [['m1', 'Dourado envelhecido com pedra'], ['m2', 'Prata']].map(([id, opcao]) => ({ ...PRODS[1], id, codigos: [], modelo: { id: 'mm', nome: 'Brinco argola' }, opcao, nome: 'Brinco argola - ' + opcao, detalhes: 'aro 16' }))); await p.reload();
    await apertado(['produtos', 'compras', 'produto/b', 'foto/b', 'parecido/b', 'editar/m1', 'produto/m1', 'parecido/m1', 'avisos', 'cliente/z1', 'cliente/z2']); await aba('Produtos'); await btn('Dar entrada').click(); await apertado(['movimento']);
  },

  async clientes(novo) {
    const { p, ir, btn, ve, h1, linha, loja, foto, aba, texto, por, apertado } = await novo(true);
    const ha = (n) => new Date(Date.now() - n * 864e5).toISOString();
    const venda = (id, clienteId, produtoId, nome, dias, extra = {}) => ({ id, tipo: 'saida', motivo: 'venda', data: ha(dias), clienteId, clienteNome: clienteId, itens: [{ produtoId, nome, qtd: 1, valor: 2590, custo: 1300 }], ...extra });
    const zap = async (nome) => decodeURIComponent(await p.getAttribute(`a[aria-label="Chamar ${nome} no WhatsApp"]`, 'href'));
    await aba('Clientes'); await btn('Nova cliente').waitFor(); assert.equal(await p.locator('[data-ir=repor]').count(), 0); await ir('repor'); await ve('Ninguém para chamar agora.'); await foto('1-repor-vazio');
    await por('clientes', [{ id: 'r', nome: 'Rosa Dias', telefone: '(11) 98888-7777', obs: '' }, { id: 'j', nome: 'Joana', telefone: '', obs: '' }, { id: 'l', nome: 'Lia', telefone: '', obs: '' }]);
    await por('operacoes', [venda('v1', 'r', 'c', 'Creme para mãos', 100), venda('v2', 'j', 'z', 'Perfume antigo', 60), venda('v3', 'r', 'b', 'Batom vermelho', 5), venda('v4', 'l', 'c', 'Creme para mãos', 45, { desfeita: ha(1) })]);
    await p.reload(); await aba('Clientes');
    const nomes = () => p.locator('#res .rg b').allTextContents();
    assert.equal((await nomes())[2], 'Lia');
    await btn('Há mais tempo sem comprar').click(); assert.deepEqual(await nomes(), ['Joana', 'Rosa Dias', 'Lia']); assert((await texto()).includes('Última compra anotada em ')); await foto('2-ordem');
    await btn('Quem chamar para repor').click(); await h1('Quem chamar para repor'); assert.deepEqual(await p.locator('.chamar b').allTextContents(), ['Rosa Dias', 'Joana']);
    assert.equal(await zap('Rosa Dias'), 'https://wa.me/5511988887777?text=Oi, Rosa! Ainda tem Creme para mãos ou já está acabando? Se quiser, separo mais para você.');
    assert((await zap('Joana')).startsWith('https://wa.me/?text=Oi, Joana! Ainda tem Perfume antigo')); await ve('você escolhe o contato'); await foto('3-repor');
    // o toque abre o link (sem sair para a internet no teste) e grava
    await p.context().route('https://wa.me/**', (r) => r.fulfill({ body: 'ok', contentType: 'text/plain' }));
    const [janela] = await Promise.all([p.context().waitForEvent('page'), p.locator('a[aria-label="Chamar Rosa Dias no WhatsApp"]').click()]); await janela.close();
    await ve('abriu conversa em'); assert.deepEqual(await p.locator('.chamar b').allTextContents(), ['Joana', 'Rosa Dias']); assert((await loja('clientes')).find((c) => c.id === 'r').abriuConversa); await foto('4-abriu');
    await ir('cliente/r'); assert.equal(decodeURIComponent(await p.getAttribute('#tela a[href*="wa.me"]', 'href')), 'https://wa.me/5511988887777?text=Oi, Rosa! Tudo bem?');
    assert.equal(await btn('Mandar acesso da loja').count(), 0); // sem loja ligada
    // pediram e nao tinha
    await por('pedidos', [{ id: 'p1', estado: 'recusado', nome: 'Rosa', itens: [{ produtoId: 'b', nome: 'Batom vermelho', qtd: 2, preco: 1990 }], criado: ha(3), mudado: ha(2), faltou: [{ produtoId: 'b', qtd: 2 }], faltouEm: ha(2) }]); await p.reload(); await ir('compras'); await ve('Pediram e não tinha.'); await foto('5-pediram');
    await apertado(['clientes', 'repor', 'compras', 'cliente/r']);
  },

  async loja(novo) {
    const x = await novo(true);
    const { p, ir, btn, naFolha, folha, ve, h1, loja, foto, aba, texto, por, apertado } = x;
    const { ligarServidor, CHAVE, SLUG } = await import('./servidor-local.mjs');
    const s = ligarServidor({ pagamento: true });
    // a loja responde dentro do Node; "cair" finge o servidor fora do ar e "segurar" atrasa um envio
    const chamadas = [], rede = { cair: false, segurar: null };
    p.on('request', (r) => { if (!r.url().startsWith(x.U) && !/^(data|blob):/.test(r.url())) chamadas.push(r.method() + ' ' + new URL(r.url()).pathname); });
    await p.route('https://loja.teste/**', async (rota) => {
      const q = rota.request();
      if (rede.cair) return rota.abort('internetdisconnected');
      if (rede.segurar && q.method() === 'PUT' && q.url().includes('/v1/minha/pedidos/')) await rede.segurar(q);
      if (rede.atrasarAcesso && q.url().endsWith('/v1/minha/acessos')) await rede.atrasarAcesso;
      const r = await s.fetch(new Request(q.url(), { method: q.method(), headers: await q.allHeaders(), body: q.postDataBuffer() ?? undefined }));
      await rota.fulfill({ status: r.status, headers: Object.fromEntries(r.headers), body: Buffer.from(await r.arrayBuffer()) });
    });
    const sinc = () => p.evaluate(() => import('./js/sincronia.js').then((m) => m.sincronizar()));
    const linhaLoja = () => ({ ...s.sql.prepare('SELECT * FROM lojas').get() }), vitrine = () => JSON.parse(linhaLoja().itens);
    const noServidor = (id) => s.sql.prepare('SELECT estado, itens, motivo FROM pedidos WHERE id = ?').get(id);
    const ate = async (f, oque) => { for (let k = 0; k < 120; k++) { if (await f()) return; await p.waitForTimeout(50); } assert.fail('esperei demais: ' + oque); };
    let quantos = 0;
    const pedirNaLoja = async (nome, itens) => {
      const r = await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', ip: '9.9.9.' + quantos, corpo: { chave: String(++quantos).padStart(32, '0'), nome, telefone: '11 97777-000' + quantos, entrega: 'retirar', obs: '', itens } });
      assert.equal(r.status, 201, 'pedido na loja: ' + await r.clone().text());
      return (await r.json()).id;
    };
    const item = (id, qtd = 1, t = 'p') => ({ t, id, qtd, preco: vitrine().find((i) => i.t === t && i.id === id).preco });
    const peds = async () => (await loja('pedidos')).sort((m, n) => m.codigo - n.codigo), cart = (n) => p.locator('.cart', { hasText: n }).first(), seg = (n) => p.locator('.seg .tipo', { hasText: n }).click();
    const abrirPedido = async (nome) => { const v = (await peds()).find((y) => y.nome === nome); await ir('pedido/' + v.id); await h1(nome); return v; };
    const zap = async () => new URL(await p.getAttribute('a[href*="wa.me/55"]', 'href')).searchParams.get('text').replace(/\u00a0/g, ' '), acompanhar = (id) => `https://loja.teste/${SLUG}#pedido/${id}`, ESPERA = 'O link do pedido entra na mensagem quando a loja atualizar.';
    const inteira = (n) => p.screenshot({ path: x.foto.pasta + n + '.png', fullPage: true });

    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGO8I6T2n4GBgYGJAQrgDAAjtQGbOZ7E7QAAAABJRU5ErkJggg==';
    await por('produtos', [{ ...(await loja('produtos')).find((v) => v.id === 'c'), temFoto: true }, { id: 's', nome: 'Colar sem preço', marca: '', categoria: 'Semijoias', preco: null, custo: null, minimo: 0, codigos: [], apelidos: [], lotes: [{ validade: null, qtd: 2 }] }]);
    await por('fotos', [{ k: 'c', v: png }]);
    await por('kits', [{ id: 'k', nome: 'Presente', preco: 7000, apelidos: [], itens: [{ produtoId: 'c', qtd: 1 }, { produtoId: 'a', qtd: 1 }] }]);
    await p.reload(); await p.waitForSelector('.grade');

    // sem loja ligada: uma linha discreta e nenhuma chamada de rede
    await aba('Pedidos'); await ve('Loja online: ligar'); await foto('01-sem-loja'); await p.waitForTimeout(2600); assert.deepEqual(chamadas, []);
    await btn('Loja online: ligar').click(); await h1('Minha loja'); await foto('02-ligar');
    const codigo = (v) => p.fill('[name=codigo]', v).then(() => btn('Ligar').click());
    await btn('Ligar').click(); await ve('Cole o código de ligação.');
    await codigo(`http://loja.teste/#${SLUG}.${CHAVE}`); await ve('Esse código não está certo.'); assert.deepEqual(chamadas, []);
    await codigo(`https://loja.teste/#${SLUG}.${'cd'.repeat(32)}`); await ve('A loja não aceitou esse código.'); await foto('03-codigo-errado');
    await codigo(`https://loja.teste/#${SLUG}.${CHAVE}`); await ve('Loja ligada. Ela começa fechada.'); await ate(() => linhaLoja().atualizado, 'primeira publicacao'); assert.deepEqual([linhaLoja().aberta, vitrine()], [0, []]);
    await ve('Ninguém consegue pedir'); await ve('Loja atualizada hoje'); await ve('A loja está fechada. Abra antes de mandar.'); await inteira('04-loja-fechada');

    // sem WhatsApp nao abre
    await p.locator('#abrirLoja').click(); await ve('Antes de abrir, escreva o seu WhatsApp com DDD.'); assert.equal(await p.locator('#abrirLoja').isChecked(), false); assert.equal(await p.locator('#folha [role=dialog]').count(), 0); await foto('04b-sem-whatsapp'); await p.fill('#zapLoja', '11 90000-1111'); await p.locator('#zapLoja').blur(); await ate(() => linhaLoja().whatsapp === '11900001111', 'whatsapp');
    // abrir pede confirmacao
    await p.locator('#abrirLoja').click(); await folha.getByText('Quem tiver o link vê as peças com preço').waitFor(); await foto('05-abrir'); await naFolha('Agora não').click(); assert.equal(await p.locator('#abrirLoja').isChecked(), false);
    await p.locator('#abrirLoja').click(); await naFolha('Abrir a loja').click(); await ate(() => linhaLoja().aberta === 1 && vitrine().length, 'abrir');
    const antesDeMandar = p.locator('#antesDeMandar'); await antesDeMandar.waitFor({ state: 'detached' }); assert.deepEqual(vitrine().map((i) => i.id).slice(0, 2), ['k', 'c']); // kit, depois a peca com foto
    assert.deepEqual(vitrine().map((i) => i.id).sort(), ['a', 'b', 'c', 'f', 'k']); assert.deepEqual(JSON.parse(linhaLoja().livre), { a: 1, b: 10, c: 10, f: 3 });
    await ate(() => s.sql.prepare('SELECT COUNT(*) AS n FROM fotos').get().n === 1, 'foto'); assert(vitrine().find((i) => i.id === 'c').foto);
    let t = await texto(); assert(t.includes('Não aparece: sem preço') && t.includes('5 de 6 aparecem agora'), t); await ve('Loja atualizada hoje'); await foto('06-loja-aberta'); await inteira('07-loja-inteira');
    // peca escondida continua dentro do kit; nome e WhatsApp gravam ao sair do campo
    await p.locator('#ver-a').click(); await ate(() => !vitrine().some((i) => i.id === 'a'), 'esconder'); assert(vitrine().some((i) => i.id === 'k') && JSON.parse(linhaLoja().livre).a === 1); await ve('escondido'); await p.locator('#ver-a').click(); await ate(() => vitrine().some((i) => i.id === 'a'), 'mostrar');
    await p.fill('#zapLoja', '123'); await p.locator('#zapLoja').blur(); await ve('Escreva o WhatsApp com DDD'); await p.fill('#zapLoja', ''); await p.locator('#zapLoja').blur(); await ve('o WhatsApp não pode ficar vazio'); await sinc(); assert.equal(linhaLoja().whatsapp, '11900001111');
    await p.fill('#sobreRetirada', 'No Centro, em dias de semana'); await p.fill('#sobreEntrega', 'Entrego no Centro'); await p.locator('#sobreEntrega').blur(); await ate(() => linhaLoja().sobre_retirada === 'No Centro, em dias de semana' && linhaLoja().sobre_entrega === 'Entrego no Centro', 'retirada e entrega');
    // escrever e tocar direto numa chave: valem os dois, e a chave mostra o que foi gravado
    const abre = p.locator('#abrirLoja'), pede = folha.locator('[role=dialog]');
    await p.fill('#zapLoja', '11 90000-1111'); await p.locator('#zapLoja').blur(); await p.fill('#sobreEntrega', 'Entrego perto'); await p.locator('#ver-a').click(); await ate(() => linhaLoja().sobre_entrega === 'Entrego perto' && !vitrine().some((i) => i.id === 'a'), 'campo e esconder'); assert.equal(await p.locator('#ver-a').isChecked(), false);
    await p.fill('#sobreEntrega', 'Entrego no Centro'); await p.locator('#ver-a').click(); await ate(() => linhaLoja().sobre_entrega === 'Entrego no Centro' && vitrine().some((i) => i.id === 'a'), 'campo e mostrar');
    await p.fill('#sobreRetirada', 'Na praça'); await abre.click(); await ate(() => linhaLoja().aberta === 0 && linhaLoja().sobre_retirada === 'Na praça', 'campo e fechar'); assert.equal(await abre.isChecked(), false); await ve('A loja está fechada. Abra antes de mandar.');
    await p.fill('#zapLoja', ''); await abre.click(); await ve('Antes de abrir, escreva o seu WhatsApp com DDD.'); assert.deepEqual([await abre.isChecked(), await pede.count()], [false, 0]);
    await p.fill('#zapLoja', '119'); await abre.click(); await p.waitForTimeout(200); assert.deepEqual([await abre.isChecked(), await pede.count(), await p.inputValue('#zapLoja')], [false, 0, '119']);
    await p.fill('#zapLoja', '11900001111'); await abre.click(); await naFolha('Abrir a loja').click(); await ate(() => linhaLoja().aberta === 1 && linhaLoja().whatsapp === '11900001111', 'campo e abrir'); assert.equal(await abre.isChecked(), true);
    await p.fill('#sobreRetirada', 'No Centro, em dias de semana'); await p.locator('#sobreRetirada').blur(); await ate(() => linhaLoja().sobre_retirada === 'No Centro, em dias de semana', 'retirada de volta');
    await p.fill('#zapLoja', '(11) 90000-1234'); await p.fill('#nomeVende', 'Joana'); await p.fill('#nomeLoja', 'Cantinho da Joana'); await p.locator('#nomeLoja').blur(); await ate(() => linhaLoja().nome === 'Cantinho da Joana' && linhaLoja().whatsapp === '11900001234', 'dados da loja');
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); await btn('Copiar').click(); await ve('Link copiado.'); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), 'https://loja.teste/' + SLUG);
    await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('nao')); document.execCommand = () => false; }); await btn('Copiar').click(); await ve('Link marcado.');
    assert((await p.getAttribute('a[href^="https://wa.me/?text="]', 'href')).includes(encodeURIComponent('me mande o pedido pela loja: https://loja.teste/' + SLUG)));
    // aberta sem nenhuma peca a mostra: avisa, e os botoes ficam
    for (const id of ['a', 'b', 'c', 'f', 'k']) await p.locator('#ver-' + id).click();
    await ve('Nenhuma peça aparece ainda.'); await btn('Copiar').waitFor(); await foto('07b-nada-aparece'); for (const id of ['a', 'b', 'c', 'f', 'k']) await p.locator('#ver-' + id).click(); await antesDeMandar.waitFor({ state: 'detached' }); await ate(() => vitrine().length === 5, 'mostrar tudo');
    await ve('Aceitar Pix e cartão'); await p.locator('#pagarOnline').click(); await ate(() => linhaLoja().pagar_online === 1, 'pagar online');
    assert.equal((await (await s.pedir('/v1/lojas/' + SLUG)).json()).pagamento, true);

    // o pedido chega uma vez so, sem atrapalhar quem esta digitando
    const rosa = await pedirNaLoja('Rosa Dias', [item('b', 2), item('a')]);
    await p.focus('#nomeLoja'); await p.keyboard.press('End'); await p.keyboard.type(' x'); await sinc(); await ve('Chegou pedido de Rosa.'); assert.equal(await p.inputValue('#nomeLoja'), 'Cantinho da Joana x'); assert.equal(await p.locator('#abas .n').textContent(), '1 novos'); await p.fill('#nomeLoja', 'Cantinho da Joana'); await p.locator('#nomeLoja').blur();
    await sinc(); await sinc(); assert.equal((await peds()).length, 1);
    await aba('Pedidos'); await ve('Loja aberta'); await ve('Mandar link'); await ve('pela loja'); await foto('08-pedidos-novos');
    await cart('Rosa').click(); await ve('Pedido 1001 pela loja'); await foto('09-pedido-novo');

    // aprovar uma parte: a cliente ve
    await btn('Escolher itens').click(); await p.locator('.marcar input').nth(1).uncheck(); await p.locator('.passo button').first().click(); await btn('Reservar 1 item').click(); await ve('Ficou de fora');
    await ate(() => noServidor(rosa).estado === 'aprovado', 'aprovado no servidor'); assert.deepEqual(JSON.parse(noServidor(rosa).itens).map((i) => i.aprovada), [1, 0]);
    const vista = await (await s.pedir('/v1/acompanhar/' + rosa)).json(); assert.deepEqual([vista.estado, vista.total], ['aprovado', 1990]); assert(vista.reservaAte);
    await ate(async () => (await zap()).includes(acompanhar(rosa)), 'link na mensagem'); let z = await zap(); assert(z.includes('Guardei para você:\n- 1 Batom vermelho\n\nNão deu para guardar:\n- 1 Batom vermelho\n- 1 Argola') && z.includes('Total: R$ 19,90.') && z.includes('O pagamento aparece no link.'), z); await foto('09b-resposta-com-link');
    await ate(() => JSON.parse(linhaLoja().livre).b === 9, 'reserva sai da vitrine');

    // pago: aparece no cartao e no pedido, e a entrega nao diz "Vai receber"
    await s.pagar(rosa, 'pix'); await sinc(); await ve('Pago com Pix: R$'); t = await texto('#base'); assert(t.includes('Já pago') && !t.includes('Vai receber'), t); z = await zap(); assert(z.includes('Já está pago.') && !z.includes('Total') && !z.includes('O pagamento aparece'), z); await foto('10-pago');
    await aba('Pedidos'); await seg('Reservados'); await ve('Pago com Pix'); await foto('11-reservados-pago'); await cart('Rosa').click();
    await btn('Confirmar entrega').click(); t = await texto('#folha'); assert(t.includes('Já foi pago') && !t.includes('Vai receber') && !t.includes('comprovante'), t); await foto('12-entregar-pago'); await naFolha('Sim, entreguei').click(); await h1('Entrega feita'); await ate(() => noServidor(rosa).estado === 'entregue', 'entregue no servidor');
    await s.devolver(rosa); await sinc(); await abrirPedido('Rosa Dias'); await ve('Pagamento devolvido'); await foto('13-devolvido');

    // cancelar pago avisa antes; o dinheiro continua em destaque
    const lia = await pedirNaLoja('Lia', [item('c')]); await sinc(); await abrirPedido('Lia'); await btn('Reservar tudo').click(); await ate(() => noServidor(lia).estado === 'aprovado', 'lia aprovada');
    await s.pagar(lia, 'cartao'); await sinc(); await ve('Pago com cartão'); await btn('Cancelar reserva').click(); assert((await texto('#folha')).includes('Devolva o dinheiro no Mercado Pago')); await foto('14-cancelar-pago'); await naFolha('Sim, cancelar').click(); await ate(() => noServidor(lia).estado === 'cancelado', 'lia cancelada'); await h1('Lia'); await ate(async () => (await zap()).includes(acompanhar(lia)), 'link do cancelado'); assert((await zap()).includes('O dinheiro que você pagou vai ser devolvido.')); await foto('14b-ficou-no-pedido');
    await ir('pedidos'); await ve('Dinheiro para devolver.'); await foto('15-devolver'); await p.locator('button.bilhete').click(); await ve('O aplicativo não devolve sozinho.'); await foto('16-pedido-cancelado-pago');

    // sem internet: calado, e manda quando volta
    const bia = await pedirNaLoja('Bia', [item('b')]); await sinc(); await ir('pedidos');
    await p.context().setOffline(true); await seg('Novos'); await cart('Bia').click(); await btn('Reservar tudo').click(); await ve('Reservado para Bia.'); await p.waitForTimeout(2500); assert.equal(noServidor(bia).estado, 'novo');
    await p.evaluate(() => { location.hash = '#/loja'; }); await ve('Sem internet. As mudanças vão quando a internet voltar.'); await foto('17-sem-internet');
    await p.context().setOffline(false); await ate(() => noServidor(bia).estado === 'aprovado', 'voltou a internet');
    rede.cair = true; await sinc(); await ve('Sem internet.'); rede.cair = false; await sinc(); await ve('Loja atualizada hoje');

    // pagou menos que o total, e depois a mais
    const pagarAMenos = async (id, reaisPagos) => { assert.equal((await s.pedir(`/v1/acompanhar/${id}/cartao`, { metodo: 'POST', corpo: {} })).status, 200); await s.avisar('payment', s.mp.pagarCartao(s.cobranca(id, 'cartao').id, reaisPagos).id); };
    await pagarAMenos(bia, 10); await sinc(); await abrirPedido('Bia'); await ve('Pagou só R$'); t = (await texto()) + (await texto('#base')); assert(t.includes('Pagou só R$ 10,00 de R$ 19,90') && t.includes('Falta receber R$ 9,90') && !t.includes('Vai receber') && !t.includes('Já pago'), t); z = await zap(); assert(z.includes('Já recebi R$ 10,00. Falta R$ 9,90.') && !z.includes('O pagamento aparece'), z); await foto('19-pagou-menos');
    await aba('Pedidos'); await seg('Reservados'); await cart('Bia').getByText('Falta R$').waitFor(); assert.equal(await cart('Bia').getByText('Pago só em parte').count(), 0); await foto('19b-falta-no-cartao'); await cart('Bia').click();
    await btn('Confirmar entrega').click(); t = await texto('#folha'); assert(t.includes('falta receber R$ 9,90') && t.includes('Foto do comprovante não é prova'), t); await naFolha('Ainda não').click();
    await s.pagar(bia, 'pix'); await sinc(); await ve('Pagou R$ 10,00 a mais, devolva no Mercado Pago.'); await ve('Foi pago mais de uma vez.'); z = await zap(); assert(!z.includes('R$') && z.includes('Quando fica bom para você?'), z); await foto('20-pagou-a-mais');

    // mudanca feita durante um envio nao se perde
    const cida = await pedirNaLoja('Cida', [item('b')]); await sinc(); await abrirPedido('Cida');
    let soltar, chegouPut; const preso = new Promise((o) => { soltar = o; }), saiu = new Promise((o) => { chegouPut = o; });
    rede.segurar = async () => { rede.segurar = null; chegouPut(); await preso; };
    await btn('Reservar tudo').click(); await saiu; await ve(ESPERA); z = await zap(); assert(z.includes('Guardei para você') && !z.includes('http') && !z.includes('O pagamento aparece'), z); await foto('21-esperando-link'); await btn('Cancelar reserva').click(); await naFolha('Sim, cancelar').click(); await ve('As peças estão livres'); soltar();
    await ate(() => noServidor(cida).estado === 'cancelado', 'mudanca durante o envio'); await ate(async () => (await zap()).includes(acompanhar(cida)), 'link depois da confirmacao'); assert.equal(await p.getByText(ESPERA).count(), 0); assert.equal((await peds()).find((v) => v.nome === 'Cida').estado, 'cancelado');

    // backup sem a chave; recuperar nao duplica e traz de volta o que chegou depois
    await ir('mais'); const [d] = await Promise.all([p.waitForEvent('download'), btn('Fazer backup agora').click()]); await d.saveAs(x.foto.pasta + 'loja.json'); await p.waitForTimeout(150);
    const copia = fs.readFileSync(x.foto.pasta + 'loja.json', 'utf8'); for (const v of [CHAVE, 'loja.teste', 'lojaSync', '"config"']) assert(!copia.includes(v), 'o backup levou ' + v);
    const duda = await pedirNaLoja('Duda', [item('b')]); await sinc(); assert.equal((await peds()).length, 5);
    await p.setInputFiles('#arqB', x.foto.pasta + 'loja.json'); await naFolha('Recuperar').click(); await ve('Backup recuperado');
    await ate(async () => (await peds()).length === 5, 'pedido volta do servidor'); await sinc(); let l = await peds(); assert.equal(new Set(l.map((v) => v.loja.id)).size, 5); assert.equal(l.length, 5);
    assert.deepEqual(l.map((v) => v.estado), ['entregue', 'cancelado', 'aprovado', 'cancelado', 'novo']); assert.equal(noServidor(duda).estado, 'novo'); assert.equal(noServidor(bia).estado, 'aprovado');
    await abrirPedido('Lia'); await ve('Pago com cartão');
    const config = await loja('config'); assert(!JSON.stringify(config.find((v) => v.k === 'antes')).includes(CHAVE));

    // acesso da loja: o link so e gerado no toque, a conversa abre no numero dela e nada fica no celular
    const acessos = () => chamadas.filter((c) => c === 'POST /v1/minha/acessos').length, acesso = () => btn('Mandar acesso da loja'), semFolha = async () => assert.equal(await folha.locator('[role=dialog]').count(), 0);
    await abrirPedido('Lia'); await acesso().scrollIntoViewIfNeeded(); assert.equal(acessos(), 0); await foto('20-acesso-pedido');
    rede.cair = true; await acesso().click(); await ve('Não consegui falar com a loja.'); await semFolha(); assert(await acesso().isEnabled()); await foto('21-acesso-sem-internet'); rede.cair = false;
    let solta; rede.atrasarAcesso = new Promise((ok) => { solta = ok; });
    await acesso().dblclick(); await btn('Preparando o link...').waitFor(); assert(await btn('Preparando o link...').isDisabled()); await semFolha(); await foto('22-acesso-preparando'); solta(); rede.atrasarAcesso = null;
    await naFolha('Fechar').waitFor(); assert.equal(acessos(), 2); await p.waitForTimeout(400); await foto('23-acesso-pronto'); // o primeiro caiu sem internet
    const link = new URL(await folha.locator('a').getAttribute('href')), texto1 = link.searchParams.get('text'), fone = (await peds()).find((v) => v.nome === 'Lia').telefone.replace(/\D/g, '');
    assert.equal(link.origin + link.pathname, 'https://wa.me/55' + fone); assert.match(texto1, new RegExp(`^Oi, Lia! Este é o seu link para entrar na sua conta da loja: https://loja\\.teste/${SLUG}#entrar/[0-9a-f]{64}\nEle vale por 7 dias e só funciona uma vez\\. Não mande para outra pessoa\\.$`));
    await p.context().route('https://wa.me/**', (r) => r.fulfill({ body: 'ok', contentType: 'text/plain' }));
    const [janela] = await Promise.all([p.context().waitForEvent('page'), folha.locator('a').click()]); assert(janela.url().startsWith('https://wa.me/55' + fone)); await janela.close(); await folha.locator('[role=dialog]').waitFor({ state: 'detached' });
    assert(!JSON.stringify(await loja('config')).includes('#entrar/'));
    // ficha da cliente: so com DDD
    await por('clientes', [{ id: 'acR', nome: 'Rosa', telefone: '(11) 98888-7777', obs: '' }, { id: 'acS', nome: 'Lia sem DDD', telefone: '98888-7777', obs: '' }]); await p.reload(); await p.waitForSelector('#abas a');
    await ir('cliente/acS'); await h1('Lia sem DDD'); assert.equal(await acesso().count(), 0); await foto('24-sem-ddd');
    await ir('cliente/acR'); await h1('Rosa'); await acesso().click(); await naFolha('Fechar').waitFor(); await p.waitForTimeout(400); await foto('25-acesso-ficha'); await naFolha('Fechar').click(); await semFolha(); await foto('26-ficha');
    await apertado(['cliente/acR']);
    await ir('cliente/acR'); await acesso().click(); await naFolha('Fechar').waitFor(); await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(400); assert.deepEqual(await x.cabe('acesso 320'), []); await foto('27-acesso-320'); await p.setViewportSize({ width: 390, height: 844 }); await naFolha('Fechar').click();
    await p.evaluate(() => new Promise((o) => { const r = indexedDB.open('meu-estoque'); r.onsuccess = () => { const t = r.result.transaction('clientes', 'readwrite'); ['acR', 'acS'].forEach((k) => t.objectStore('clientes').delete(k)); t.oncomplete = () => { r.result.close(); o(); }; }; })); await p.reload(); await p.waitForSelector('#abas a');

    await apertado(['pedidos', 'loja', 'pedido/' + l[1].id, 'pedido/' + l[2].id, 'pedido/' + l[4].id]);

    // a loja ja apagou o pedido: sem link e sem prometer que ele vem
    s.sql.prepare('DELETE FROM pedidos WHERE id = ?').run(duda); await abrirPedido('Duda'); await btn('Reservar tudo').click(); await ve('Reservado para Duda.'); await ate(async () => { const y = (await loja('config')).find((v) => v.k === 'lojaSync').v; return y.apagados?.[l[4].id]; }, 'apagado no servidor'); await sinc(); assert(!(await zap()).includes('http')); await p.waitForFunction((v) => !document.body.innerText.includes(v), ESPERA);

    // desligar e ligar de novo traz os textos de retirada e entrega
    await ir('loja'); await btn('Desligar a loja deste celular').click(); await naFolha('Desligar').click(); await ve('Loja desligada.'); await ir('loja'); await codigo(`https://loja.teste/#${SLUG}.${CHAVE}`); await ve('Loja ligada. Ela começa fechada.');
    assert.deepEqual([await p.inputValue('#sobreRetirada'), await p.inputValue('#sobreEntrega')], ['No Centro, em dias de semana', 'Entrego no Centro']); await sinc(); assert.deepEqual([linhaLoja().sobre_retirada, linhaLoja().sobre_entrega], ['No Centro, em dias de semana', 'Entrego no Centro']);

    // chave recusada: avisa e para de tentar
    s.sql.exec("UPDATE lojas SET chave_hash = 'outra'"); await ir('loja'); await sinc(); await ve('A loja não aceita mais o código deste celular.'); await foto('18-chave-recusada');
    const n = chamadas.length; await sinc(); await ir('pedidos'); await ve('A loja precisa ser ligada de novo'); await p.waitForTimeout(2500); assert.equal(chamadas.length, n);
    await abrirPedido('Lia'); await btn('Mandar acesso da loja').click(); await ve('A loja não aceitou o código deste celular.'); assert.equal(chamadas.length, n); assert.equal(await folha.locator('[role=dialog]').count(), 0); await foto('28-acesso-recusada');

    // desligar
    await ir('loja'); await btn('Desligar a loja deste celular').click(); await naFolha('Desligar').click(); await naFolha('Desligar assim mesmo').click(); await ve('Loja desligada.'); await ve('Loja online: ligar');
    const m = chamadas.length; await p.waitForTimeout(2500); await sinc(); assert.equal(chamadas.length, m); assert.equal((await loja('config')).find((v) => v.k === 'loja').v, null); assert.equal((await peds()).length, 5);
  },

  // Pix direto, codigo novo e o aviso de pedido com o app fechado
  async pix(novo) {
    const x = await novo(true);
    const { p, ir, btn, naFolha, folha, ve, h1, loja, foto, aba, texto, apertado } = x;
    const { ligarServidor, CHAVE, SLUG } = await import('./servidor-local.mjs');
    const s = ligarServidor();
    await p.route('https://loja.teste/**', async (rota) => {
      const q = rota.request(), r = await s.fetch(new Request(q.url(), { method: q.method(), headers: await q.allHeaders(), body: q.postDataBuffer() ?? undefined }));
      await rota.fulfill({ status: r.status, headers: Object.fromEntries(r.headers), body: Buffer.from(await r.arrayBuffer()) });
    });
    // o Android de mentira guarda cada chamada de vigiarLoja
    await p.addInitScript(() => {
      window.__vigia = []; window.__pediu = 0;
      window.Capacitor.Plugins.Avisos = { programar: async () => {}, vigiarLoja: async (v) => { window.__vigia.push(v); }, estado: async () => ({ liberado: localStorage.bloqueado !== '1' }),
        pedir: async () => { window.__pediu++; return { liberado: localStorage.bloqueado !== '1' }; }, addListener: async (e, f) => { window.__tocar = f; }, rota: async () => ({ rota: null }) };
    });
    await p.emulateMedia({ reducedMotion: 'reduce' }); // folhas paradas nas capturas
    await p.reload(); await p.waitForSelector('.grade');
    const sinc = () => p.evaluate(() => import('./js/sincronia.js').then((m) => m.sincronizar()));
    const ate = async (f, oque) => { for (let k = 0; k < 120; k++) { if (await f()) return; await p.waitForTimeout(50); } assert.fail('esperei demais: ' + oque); };
    // a folha aberta em 390, em 320 e com letra grande
    const folhaFoto = async (n) => {
      for (const [nome, w, h, letra] of [['', 390, 844, ''], ['-320', 320, 640, ''], ['-320-letra', 320, 640, '30px']]) {
        await p.setViewportSize({ width: w, height: h }); await p.evaluate((f) => { document.documentElement.style.fontSize = f; }, letra); await p.waitForTimeout(120);
        assert.deepEqual(await x.cabe(n + nome), []); await foto(n + nome);
      }
      await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize({ width: 390, height: 844 });
    };
    const vigia = () => p.evaluate(() => window.__vigia.at(-1)), config = async () => (await loja('config')).find((v) => v.k === 'loja').v;
    const linhaLoja = () => ({ ...s.sql.prepare('SELECT * FROM lojas').get() }), noServidor = (id) => ({ ...s.sql.prepare('SELECT estado, pago_direto FROM pedidos WHERE id = ?').get(id) });
    const inteira = (n) => p.screenshot({ path: x.foto.pasta + n + '.png', fullPage: true });
    const codigo = async (chave, botao) => { await p.fill('[name=codigo]', `https://loja.teste/#${SLUG}.${chave}`); await btn(botao).click(); };
    let quantos = 0;
    const pedir = async (nome) => {
      const preco = JSON.parse(linhaLoja().itens).find((i) => i.id === 'b').preco;
      const r = await s.pedir(`/v1/lojas/${SLUG}/pedidos`, { metodo: 'POST', ip: '9.9.9.' + quantos, corpo: { chave: String(++quantos).padStart(32, '0'), nome, telefone: '11 97777-000' + quantos, entrega: 'retirar', obs: '', itens: [{ t: 'p', id: 'b', qtd: 1, preco }] } });
      assert.equal(r.status, 201, await r.clone().text());
      return (await r.json()).id;
    };
    const abrirPedido = async (nome) => { const v = (await loja('pedidos')).find((y) => y.nome === nome); await ir('pedido/' + v.id); await h1(nome); };
    const reservar = async (nome) => { await abrirPedido(nome); await btn('Reservar tudo').click(); await ve(`Reservado para ${nome}.`); };

    // sem loja, o Android recebe "desliga"
    assert.deepEqual(await vigia(), {});
    await ir('loja'); await codigo(CHAVE, 'Ligar'); await ve('Loja ligada. Ela começa fechada.'); await ate(() => linhaLoja().atualizado, 'publicou');
    assert.deepEqual(await vigia(), {}); assert.equal(await p.evaluate(() => window.__pediu), 0);
    await p.fill('#zapLoja', '11 90000-1111'); await p.locator('#zapLoja').blur(); await ate(() => linhaLoja().whatsapp, 'whatsapp');
    await p.locator('#abrirLoja').click(); await folhaFoto('00-abrir'); await naFolha('Abrir a loja').click(); await ate(() => linhaLoja().aberta === 1, 'abriu');
    await ate(async () => (await vigia()).chave === CHAVE, 'vigiar'); assert.deepEqual(await vigia(), { url: 'https://loja.teste', slug: SLUG, chave: CHAVE, cursor: 0 });
    await ate(() => p.evaluate(() => window.__pediu === 1), 'pediu aviso'); await ve('O aviso pode demorar uns 15 minutos ou mais.');
    await p.locator('#abrirLoja').click(); await ate(async () => !(await vigia()).chave, 'fechada nao vigia'); assert.deepEqual(await vigia(), {});
    // avisos bloqueados: a tela mostra o botao
    await p.evaluate(() => { localStorage.bloqueado = '1'; });
    await p.locator('#abrirLoja').click(); await naFolha('Abrir a loja').click(); await ve('Os avisos de pedido novo estão desligados'); await foto('01-sem-avisos');
    await p.evaluate(() => { localStorage.bloqueado = '0'; }); await btn('Ligar avisos').click(); await ve('Avisos ligados.'); await ve('O aviso pode demorar uns 15 minutos ou mais.'); assert.equal(await p.getByText('Os avisos de pedido novo estão desligados').isVisible(), false);

    // esconde uma peca e cadastra a chave Pix: errada nao passa
    await p.locator('#ver-a').click(); await ate(() => !JSON.parse(linhaLoja().itens).some((i) => i.id === 'a'), 'escondeu');
    const chip = (n) => p.locator('[data-pixtipo]', { hasText: n }), salvar = () => btn('Salvar a chave').click();
    await salvar(); await ve('Escolha o tipo da chave.'); await chip('CPF').click(); await p.fill('#pixChave', '529.982.247-24'); await salvar(); await ve('Esse CPF não confere.'); await foto('02-pix-errado');
    const campoErrado = () => p.evaluate(() => { const c = document.querySelector('#pixChave'); return [c.getAttribute('aria-invalid'), document.getElementById(c.getAttribute('aria-describedby'))?.textContent, document.activeElement === c, c.nextElementSibling?.id]; });
    assert.deepEqual(await campoErrado(), ['true', 'Esse CPF não confere. Veja os 11 números.', true, 'erroPix']);
    await chip('Chave aleatória').click(); await p.waitForTimeout(100); assert.equal(await p.locator('#erroPix').count(), 0);
    await chip('Celular').click(); assert.equal(await p.getAttribute('#pixChave', 'inputmode'), 'tel'); await p.fill('#pixChave', '11 98888-7777'); await p.fill('#pixNome', 'Joana Conceição dos Santos Araújo');
    // a tela redesenha sozinha e nao apaga o que ela escreveu
    await p.locator('#ver-f').click(); await ate(() => !JSON.parse(linhaLoja().itens).some((i) => i.id === 'f'), 'redesenhou');
    assert.equal(await p.inputValue('#pixChave'), '11 98888-7777'); assert.equal(await chip('Celular').getAttribute('aria-pressed'), 'true');
    // sair sem salvar avisa e o que ela escreveu continua la
    await ve('Ainda não salvo.'); await aba('Pedidos'); await ve('A chave Pix não foi salva. Volte e toque em “Salvar a chave”.'); await foto('02b-nao-salva'); await ir('loja'); await ve('Ainda não salvo.'); assert.equal(await p.inputValue('#pixChave'), '11 98888-7777');
    await salvar(); await ve('Escreva a sua cidade.'); await p.fill('#pixCidade', 'São Paulo'); await salvar();
    await folha.getByText('O dinheiro vai para esta chave. Está certa?').waitFor(); let t = await x.texto('#folha'); assert(t.includes('(11) 98888-7777') && t.includes('Nome: Joana Conceicao\n') && t.includes('Sao Paulo'), t); await folhaFoto('03-pix-confirmar');
    await naFolha('Voltar e corrigir').click(); assert.equal((await config()).pix, null); assert.equal(await p.inputValue('#pixChave'), '11 98888-7777');
    await salvar(); await naFolha('Sim, está certa').click(); await ve('Chave Pix salva.');
    const pix = { tipo: 'celular', chave: '+5511988887777', nome: 'Joana Conceicao', cidade: 'Sao Paulo' };
    assert.deepEqual((await config()).pix, pix); await ate(() => linhaLoja().pix, 'pix no servidor'); assert.deepEqual(JSON.parse(linhaLoja().pix), { chave: pix.chave, nome: pix.nome, cidade: pix.cidade });
    await ve('Chave salva:'); assert.equal(await p.getByText('Ainda não salvo.').isVisible(), false); await inteira('04-pix-salvo');
    // sem internet nao diz que as clientes ja veem
    await p.context().setOffline(true); await p.fill('#pixCidade', 'Santos'); await salvar(); await naFolha('Sim, está certa').click(); await ve('Chave salva neste celular. As clientes só veem a mudança quando a loja atualizar.'); await foto('04c-sem-rede');
    await btn('Tirar a chave').click(); t = await x.texto('#folha'); assert(t.includes('Tirar a chave?') && t.includes('Quem já copiou o código ainda pode pagar.'), t); await folhaFoto('04d-tirar'); await naFolha('Tirar a chave').click(); await ve('Chave tirada deste celular. As clientes ainda podem ver o Pix até a loja atualizar.');
    await p.context().setOffline(false); await chip('Celular').click(); await p.fill('#pixChave', '11 98888-7777'); await p.fill('#pixNome', pix.nome); await p.fill('#pixCidade', pix.cidade); await salvar(); await naFolha('Sim, está certa').click(); await ve('Chave Pix salva.'); await ate(() => JSON.parse(linhaLoja().pix || 'null')?.cidade === 'Sao Paulo', 'pix de volta');
    // a pagina inteira no aperto: a captura do apertado so pega o topo
    const estreito = async (n) => { await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(300); assert.deepEqual(await x.cabe(n), []); await inteira(n); await p.setViewportSize({ width: 390, height: 844 }); };
    await estreito('04-pix-salvo-320');

    // pedido aprovado: "Recebi o Pix", desfazer e marcar de novo
    const rosa = await pedir('Rosa'); await sinc(); await ate(async () => (await vigia()).cursor > 0, 'cursor');
    await reservar('Rosa'); await ate(() => noServidor(rosa).estado === 'aprovado', 'aprovado');
    await ate(async () => (await p.locator('a[href*="wa.me/55"]').getAttribute('href')).includes(encodeURIComponent('O pagamento aparece no link.')), 'mensagem com link');
    await ve('Pix ainda não marcado.'); assert.equal(await p.locator('[data-a=recebiPix] svg').count(), 0); await foto('05-recebi');
    await btn('Recebi o Pix').click(); t = await x.texto('#folha'); assert(t.includes('Entrou R$ 19,90 da Rosa no seu banco?') && t.includes('Pedido 1001.') && t.includes('Foto do comprovante não é prova.'), t); await folhaFoto('06-confirmar-recebi');
    await naFolha('Ainda não').click(); assert.equal(noServidor(rosa).pago_direto, 0);
    await btn('Recebi o Pix').click(); await naFolha('Sim, entrou').click(); await ve('Pago com Pix: R$'); await ate(() => noServidor(rosa).pago_direto === 1990, 'pago no servidor');
    assert.equal(await btn('Recebi o Pix').count(), 0); await foto('07-pago');
    await btn('Marquei errado: o Pix não entrou').click(); t = await x.texto('#folha'); assert(t.includes('O Pix da Rosa não entrou?') && t.includes('Isto não devolve dinheiro.'), t); await folhaFoto('07b-marquei-errado'); await naFolha('Voltar').click(); assert.equal(noServidor(rosa).pago_direto, 1990);
    await btn('Marquei errado: o Pix não entrou').click(); await naFolha('Não entrou, desmarcar').click(); await ate(() => noServidor(rosa).pago_direto === 0, 'desfeito'); await btn('Recebi o Pix').click(); await naFolha('Sim, entrou').click(); await ate(() => noServidor(rosa).pago_direto === 1990, 'de novo');
    await btn('Confirmar entrega').click(); t = await x.texto('#folha'); assert(t.includes('O Pix já está marcado como recebido.') && !t.includes('comprovante') && !t.includes('Vai receber'), t); await folhaFoto('08-entregar-pago'); await naFolha('Sim, entreguei').click(); await h1('Entrega feita'); await ate(() => noServidor(rosa).estado === 'entregue', 'entregue');

    // cancelar um pago: devolver pelo banco, e "Ja devolvi" tira o aviso
    const lia = await pedir('Lia'); await sinc(); await reservar('Lia');
    await btn('Cancelar reserva').click(); t = await x.texto('#folha'); assert(t.includes('veja no aplicativo do banco se a Lia já pagou por Pix') && t.includes('Não pagou, cancelar'), t); await folhaFoto('08b-cancelar-sem-marca'); await naFolha('Voltar').click(); await ate(() => noServidor(lia).estado === 'aprovado', 'voltar nao cancela');
    await btn('Recebi o Pix').click(); await naFolha('Sim, entrou').click(); await ate(() => noServidor(lia).pago_direto === 1990, 'lia pagou');
    await btn('Cancelar reserva').click(); t = await x.texto('#folha'); assert(t.includes('pelo Pix, no aplicativo do seu banco') && !t.includes('Mercado Pago'), t); await folhaFoto('08c-cancelar-pago'); await naFolha('Sim, cancelar').click(); await ate(() => noServidor(lia).estado === 'cancelado', 'lia cancelada');
    await ir('pedidos'); await ve('Dinheiro para devolver.'); await p.locator('button.bilhete').click(); await ve('O aplicativo não devolve sozinho.'); await foto('09-devolver'); await estreito('09-devolver-320');
    await btn('Já devolvi').click(); await folhaFoto('09b-devolvi'); await naFolha('Sim, devolvi').click(); await ve('Você devolveu R$'); await ve('Não falta nada.'); await ate(() => noServidor(lia).pago_direto === 0, 'devolvido'); await foto('10-devolvido');
    await ir('pedidos'); assert.equal(await p.getByText('Dinheiro para devolver.').count(), 0);

    // aviso tocado abre Pedidos na aba Novos
    await p.locator('.seg .tipo', { hasText: 'Entregues' }).click(); await ir('inicio'); await p.evaluate(() => window.__tocar({ rota: 'pedidos' })); await h1('Pedidos'); assert((await p.locator('.seg .tipo.on').innerText()).includes('Novos'));
    await p.locator('.seg .tipo', { hasText: 'Reservados' }).click(); await p.evaluate(() => window.__tocar({ rota: 'pedidos' })); await ate(async () => (await p.locator('.seg .tipo.on').innerText()).includes('Novos'), 'aba Novos');

    // chave trocada: para de vigiar e pede o codigo novo ali mesmo
    const nova = 'cd'.repeat(32);
    s.sql.prepare('UPDATE lojas SET chave_hash = ?').run(require('crypto').createHash('sha256').update(nova).digest('hex'));
    await ir('loja'); await sinc(); await ve('A loja não aceita mais o código deste celular.'); await ate(async () => !(await vigia()).chave, 'recusada nao vigia'); await ve('Loja sem ligação'); assert.deepEqual([await p.locator('#abrirLoja').count(), await p.getByText('As clientes podem pedir').count()], [0, 0]); await foto('11-recusada');
    await codigo('ee'.repeat(32), 'Ligar de novo'); await ve('A loja não aceitou esse código.'); assert.deepEqual([(await config()).aberta, (await config()).pix], [true, pix]);
    await codigo(nova, 'Ligar de novo'); await ve('Loja ligada de novo.'); await ate(async () => (await vigia()).chave === nova, 'vigia de novo');
    assert.equal(await p.locator('#abrirLoja').isChecked(), true); assert.deepEqual([(await config()).ocultos, (await config()).pix], [['a', 'f'], pix]); assert.equal(await p.locator('#ver-a').isChecked(), false);

    await apertado(['loja', 'pedido/' + (await loja('pedidos')).find((v) => v.nome === 'Lia').id]);
    s.sql.prepare('UPDATE lojas SET chave_hash = ?').run('outra'); await ir('loja'); await sinc(); await ve('A loja não aceita mais o código'); await apertado(['loja']);
    s.sql.prepare('UPDATE lojas SET chave_hash = ?').run(require('crypto').createHash('sha256').update(nova).digest('hex'));
    await ir('loja'); await codigo(nova, 'Ligar de novo'); await ve('Loja ligada de novo.');
    // um pedido reservado e nao pago, para ver o botao no aperto
    await pedir('Duda'); await sinc(); await reservar('Duda'); await apertado(['pedido/' + (await loja('pedidos')).find((v) => v.nome === 'Duda').id]);

    // tirar a chave
    await ir('loja'); await btn('Tirar a chave').click(); await naFolha('Tirar a chave').click(); await ve('Chave Pix tirada.'); await ate(() => !linhaLoja().pix, 'sem pix'); assert.equal((await config()).pix, null);
    // desligar: o Android apaga o que guardou
    await btn('Desligar a loja deste celular').click(); await naFolha('Desligar').click(); await ve('Loja desligada.'); await ate(async () => !(await vigia()).chave, 'desligada');
  },

  // o teclado encolhe a tela: o campo escolhido fica inteiro entre o topo e a barra de baixo
  async teclado(novo) {
    const { p, ir, foto } = await novo(true), CAMPOS = 'input:not([type=file],[type=checkbox],[type=radio]),textarea', ruins = [];
    const tamanho = async (w, h) => { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(220); };
    const abre = () => p.evaluate(() => document.querySelectorAll('#tela details').forEach((d) => { d.open = true; }));
    const vistos = new Set(), escolhe = async (c) => { await c.focus(); assert(await c.evaluate((e) => e === document.activeElement), 'o campo não recebeu o foco'); };
    const confere = async (onde) => {
      const r = await p.evaluate(() => { const e = document.activeElement, q = e.getBoundingClientRect(), b = document.querySelector('#barra').getBoundingClientRect(), f = e.closest('#folha');
        return { campo: e.name || e.id || e.dataset.k || e.tagName, cima: Math.round(q.top), baixo: Math.round(q.bottom), limite: Math.round(f || !b.height ? innerHeight : Math.min(b.top, innerHeight)), abas: document.querySelector('#abas').offsetHeight }; });
      vistos.add(r.campo); if (r.cima < 0 || r.baixo > r.limite || r.abas) ruins.push(onde + ' ' + JSON.stringify(r));
    };
    for (const [w, h, com] of [[390, 844, 500], [320, 640, 330]]) for (const r of ['novo', 'editar/c', 'ditar', 'inicio', 'produtos', 'loja']) {
      await tamanho(w, h); await ir(r); await abre(); const n = await p.locator('#tela').locator(CAMPOS).count();
      for (let i = 0; i < n; i++) {
        const c = p.locator('#tela').locator(CAMPOS).nth(i); if (!await c.isVisible()) continue;
        await tamanho(w, h); await p.evaluate(() => document.activeElement.blur()); await c.scrollIntoViewIfNeeded(); await escolhe(c); await tamanho(w, com); await confere(`${r} ${w} abrindo`);
      }
      // teclado ja aberto: passa de um campo ao outro
      for (let i = 0; i < n; i++) { const c = p.locator('#tela').locator(CAMPOS).nth(i); if (!await c.isVisible()) continue; await c.evaluate((e) => e.focus({ preventScroll: true })); await p.waitForTimeout(60); await confere(`${r} ${w} trocando`); }
    }
    await tamanho(390, 844); await ir('novo'); await abre(); await escolhe(p.locator('[name=detalhes]')); await tamanho(390, 500); await confere('detalhes'); await foto('1-campo');
    // campo dentro da folha que sobe
    await tamanho(390, 844); await ir('produto/c'); await p.locator('[data-a=acertar]').first().click(); await p.locator('#folha input').first().focus(); await tamanho(390, 420); await confere('folha'); await foto('2-folha');
    await tamanho(390, 844); await p.keyboard.press('Escape'); await ir('novo'); await abre(); await escolhe(p.locator('[name=detalhes]')); await tamanho(390, 500); await confere('detalhes');
    // com o campo a vista, ela rola a tela e nada puxa de volta
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => scrollY), 0);
    // fechou o teclado: as abas voltam, mesmo com o campo ainda escolhido
    await tamanho(390, 844); assert(await p.locator('#abas').isVisible());
    // tela dividida, sem campo escolhido: as abas ficam
    await p.evaluate(() => document.activeElement.blur()); await tamanho(390, 420); assert(await p.locator('#abas').isVisible()); await tamanho(390, 844);
    for (const c of ['codigos', 'nome', 'preco', 'validade', 'detalhes', 'apelidos', 'frase', 'busca', 'q']) assert(vistos.has(c), 'não conferi o campo ' + c);
    assert(!ruins.length, 'campo tampado:\n' + ruins.join('\n'));
  },

  // ela cria, muda e apaga tipos de produto
  async tipos(novo) {
    const x = await novo(true), { p, ir, btn, naFolha, folha, ve, h1, loja, foto, linha, apertado } = x;
    const cfg = async () => (await loja('config')).find((v) => v.k === 'tipos')?.v, prod = async (nome) => (await loja('produtos')).find((v) => v.nome === nome);
    const nomear = async (nome, botao) => { await folha.locator('[name=tipo]').fill(nome); await naFolha(botao).click(); };
    // no meio do cadastro, sem perder o que ja escreveu
    await ir('novo'); await p.fill('[name=nome]', 'Bolsa de festa'); await p.fill('[name=preco]', '8000'); await btn('Criar tipo').click(); await foto('1-criar');
    await nomear('  ', 'Criar tipo'); await folha.getByText('Escreva o nome do tipo.').waitFor(); await nomear('kits', 'Criar tipo'); await folha.getByText('Kits já têm lugar').waitFor(); await foto('2-erro');
    await nomear('bolsas', 'Criar tipo'); await ve('Tipo Bolsas criado.'); assert.deepEqual([await p.inputValue('[name=categoria]'), await p.inputValue('[name=nome]'), await p.inputValue('[name=preco]')], ['Bolsas', 'Bolsa de festa', '80,00']);
    assert.equal(await p.locator('#tiposF .on').innerText(), 'Bolsas'); assert.deepEqual(await cfg(), ['Bolsas']); await foto('3-cadastro');
    // desistir nao muda nada; o que esta no campo vira sugestao; repetido usa o que existe
    await btn('Criar tipo').click(); await naFolha('Cancelar').click(); assert.equal(await p.inputValue('[name=categoria]'), 'Bolsas');
    await p.fill('[name=categoria]', 'bolsa'); await btn('Criar tipo').click(); assert.equal(await folha.locator('[name=tipo]').inputValue(), 'bolsa'); await naFolha('Criar tipo').click(); await ve('Você já tem o tipo Bolsas.'); assert.equal(await p.inputValue('[name=categoria]'), 'Bolsas');
    await btn('Salvar produto').click(); await h1('Bolsa de festa'); assert.equal((await prod('Bolsa de festa')).categoria, 'Bolsas');
    // escrito direto no campo tambem fica criado
    await ir('novo'); await p.fill('[name=nome]', 'Vela'); await p.fill('[name=categoria]', 'Velas'); await btn('Salvar produto').click(); await h1('Vela'); assert.deepEqual(await cfg(), ['Bolsas', 'Velas']);
    // tela dos tipos
    await ir('produtos'); await btn('Tipos de produto').click(); await h1('Tipos de produto'); await btn('Criar tipo').click(); await nomear('Relógios', 'Criar tipo'); await linha('Relógios').waitFor(); await foto('4-tipos');
    assert.equal(await p.locator('#tela button.rg', { hasText: 'Cremes' }).count(), 0);
    await linha('Bolsas').click(); await ve('Para apagar este tipo'); assert.equal(await naFolha('Apagar tipo').count(), 0); await foto('5-mudar');
    await nomear('creme', 'Salvar nome'); await folha.getByText('Você já tem o tipo Cremes.').waitFor(); await nomear('Bolsas e carteiras', 'Salvar nome'); await ve('Agora é Bolsas e carteiras, em 1 produto.');
    assert.equal((await prod('Bolsa de festa')).categoria, 'Bolsas e carteiras'); assert.equal((await prod('Bolsa de festa')).preco, 8000); assert.deepEqual((await cfg()).sort(), ['Bolsas e carteiras', 'Relógios', 'Velas']);
    await linha('Bolsas e carteiras').click(); await naFolha('Ver o produto').click(); await h1('Produtos'); assert.deepEqual(await p.locator('#res b.t').allTextContents(), ['Bolsa de festa']);
    // apagar sem produto, com volta
    await ir('tipos'); await linha('Relógios').click(); await naFolha('Apagar tipo').click(); await ve('Tipo Relógios apagado.'); assert(!(await cfg()).includes('Relógios')); await p.locator('#aviso button').click(); await linha('Relógios').waitFor();
    // vai no backup; backup antigo, sem tipos, nao apaga os dela
    await ir('mais'); const [d] = await Promise.all([p.waitForEvent('download'), btn('Fazer backup agora').click()]); const arq = x.foto.pasta + 'b.json'; await d.saveAs(arq);
    const b = JSON.parse(fs.readFileSync(arq, 'utf8')); assert(b.tipos.includes('Relógios')); const { tipos, ...velho } = b; fs.writeFileSync(arq + '2.json', JSON.stringify(velho));
    await ir('tipos'); await linha('Relógios').click(); await naFolha('Apagar tipo').click(); await ve('Tipo Relógios apagado.');
    await ir('mais'); await p.setInputFiles('#arqB', arq); await p.evaluate(() => { window.__lembretes = null; }); await naFolha('Recuperar').click(); await ve('Backup recuperado'); assert((await cfg()).includes('Relógios'));
    await ir('mais'); await p.setInputFiles('#arqB', arq + '2.json'); await naFolha('Recuperar').click(); await p.waitForTimeout(300); assert((await cfg()).includes('Relógios'));
    await ir('editar/' + (await prod('Vela')).id); assert(await p.locator('#tiposF', { hasText: 'Relógios' }).count());
    await apertado(['tipos', 'produtos', 'novo']);
    // o campo da folha fica acima do teclado
    await ir('tipos'); await linha('Bolsas').click(); await p.setViewportSize({ width: 390, height: 430 }); await p.waitForTimeout(250);
    const r = await folha.locator('[name=tipo]').evaluate((e) => { const q = e.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight; }); assert(r, 'campo do tipo tampado'); await foto('6-teclado');
  },
  // dinheiro como no banco, validade mes/ano, marca e linha escolhidas numa lista com busca
  async marcas(novo) {
    const x = await novo(true), { p, ir, btn, naFolha, folha, ve, h1, loja, foto, por, linha, apertado } = x;
    const prod = async (nome) => (await loja('produtos')).find((v) => v.nome === nome), cfg = async () => (await loja('config')).find((v) => v.k === 'marcas')?.v;
    const V = (n) => p.inputValue(`[name=${n}]`), tecla = async (n, t) => { await p.locator(`[name=${n}]`).click(); await p.keyboard.type(t); }, opcoes = () => folha.locator('.lista b.t').allTextContents();
    // digitando de verdade, tecla por tecla
    await ir('novo'); await p.fill('[name=nome]', 'Creme noite'); await tecla('preco', '2'); assert.equal(await V('preco'), '0,02'); await p.keyboard.type('59'); assert.equal(await V('preco'), '2,59'); await p.keyboard.type('0'); assert.equal(await V('preco'), '25,90');
    await p.keyboard.press('Backspace'); assert.equal(await V('preco'), '2,59'); for (let i = 0; i < 3; i++) await p.keyboard.press('Backspace'); assert.equal(await V('preco'), '');
    await p.keyboard.type('123456'); assert.equal(await V('preco'), '1.234,56'); await p.locator('[name=custo]').click(); await p.locator('[name=preco]').click(); await p.keyboard.type('2590'); assert.equal(await V('preco'), '25,90'); // entrar de novo troca o valor
    await tecla('custo', '0'); assert.equal(await V('custo'), '0,00'); await p.keyboard.press('Backspace'); assert.equal(await V('custo'), ''); await p.keyboard.type('1000');
    await tecla('validade', '13'); await p.keyboard.type('28'); assert.equal(await V('validade'), '13/28'); await btn('Salvar produto').click(); await ve('Escreva a validade com mês e ano'); await p.fill('[name=validade]', '');
    await tecla('validade', '012028'); assert.equal(await V('validade'), '01/28'); await p.fill('[name=validade]', ''); await tecla('validade', '01'); assert.equal(await V('validade'), '01/'); await p.keyboard.press('Backspace'); assert.equal(await V('validade'), '01'); await p.keyboard.type('28'); assert.equal(await V('validade'), '01/28'); assert.equal(await p.locator('.errado').count(), 0);
    await foto('1-campos');
    // marca: sem marca nao ha linha; a busca vai diminuindo; cadastra ali mesmo
    assert(!(await p.locator('#linhaC').isVisible())); await p.click('#marcaB'); assert.deepEqual(await opcoes(), ['Avon']); await p.waitForTimeout(350); await foto('2-marcas'); // a folha acabou de subir
    const altura = await folha.locator('input').evaluate((e) => e.getBoundingClientRect().top); await folha.locator('input').fill('eudora'); assert.deepEqual(await opcoes(), ['Cadastrar “Eudora”']); assert.equal(await folha.locator('input').evaluate((e) => e.getBoundingClientRect().top), altura); await foto('3-nova');
    await p.keyboard.press('Enter'); assert.equal(await folha.locator('input').evaluate((e) => e === document.activeElement), false); await folha.locator('.rg').click(); await ve('Marca Eudora cadastrada.'); assert.equal(await V('marca'), 'Eudora'); assert.equal(await V('preco'), '25,90');
    await p.click('#linhaB'); await folha.getByText('Nenhuma linha da marca Eudora ainda').waitFor(); await p.keyboard.type('siàge'); await folha.locator('.rg').click(); await ve('Linha Siàge cadastrada em Eudora.'); await foto('4-escolhidas');
    // achar a marca pelo nome da linha; a mesma marca nao perde a linha; trocar de marca perde
    await p.click('#marcaB'); await folha.locator('input').fill('siage'); assert.deepEqual(await opcoes(), ['Siàge', 'Cadastrar “Siage”']); await folha.locator('.rg').first().click(); assert.deepEqual([await V('marca'), await V('linha')], ['Eudora', 'Siàge']);
    await p.click('#marcaB'); await linha0('Eudora'); assert.equal(await V('linha'), 'Siàge'); await p.click('#marcaB'); await linha0('Avon'); assert.deepEqual([await V('marca'), await V('linha')], ['Avon', '']);
    await p.click('#marcaB'); await naFolha('Cancelar').click(); assert.equal(await V('marca'), 'Avon'); await p.click('#marcaB'); await linha0('Sem marca'); assert(!(await p.locator('#linhaC').isVisible()));
    await p.click('#marcaB'); await folha.locator('input').fill('eud siage'); await linha0('Siàge'); await btn('Salvar produto').click(); await h1('Creme noite'); await ve('Eudora · Siàge'); await ve('01/28');
    let q = await prod('Creme noite'); assert.deepEqual([q.preco, q.custo, q.marca, q.linha, q.lotes[0].validade], [2590, 1000, 'Eudora', 'Siàge', '2028-01']);
    // o parecido leva marca e linha; editar sem mexer nao muda nada
    await btn('Cadastrar parecido').click(); assert.deepEqual([await V('marca'), await V('linha')], ['Eudora', 'Siàge']); await ir('editar/' + q.id); await btn('Salvar produto').click(); await ve('Alterações salvas.'); assert.deepEqual(await prod('Creme noite'), q);
    // telas: criar, mudar, apagar, desfazer
    await ir('produtos'); await foto('5-produtos'); await btn('Marcas e linhas').click(); await h1('Marcas e linhas'); await foto('6-lista'); await btn('Nova marca').click(); await folha.locator('input').fill('AVON'); await naFolha('Cadastrar marca').click(); await folha.getByText('Você já tem a marca Avon.').waitFor();
    await folha.locator('input').fill('Natura / Ekos'); await naFolha('Cadastrar marca').click(); await h1('Natura / Ekos'); await btn('Nova linha').click(); await folha.locator('input').fill('Castanha'); await naFolha('Cadastrar linha').click(); await linha('Castanha').waitFor(); await foto('7-marca');
    await linha('Castanha').click(); await naFolha('Apagar linha').click(); await ve('Linha Castanha apagada.'); assert.equal(await linha('Castanha').count(), 0); await p.locator('#aviso button').click(); await linha('Castanha').waitFor();
    await btn('Apagar marca').click(); await h1('Marcas e linhas'); assert.equal(await linha('Natura').count(), 0); await p.locator('#aviso button').click(); await linha('Natura').waitFor(); assert.deepEqual((await cfg()).find((m) => m.nome.startsWith('Nat')).linhas, ['Castanha']);
    await linha('Eudora').click(); await h1('Eudora'); assert.equal(await btn('Apagar marca').count(), 0); await linha('Siàge').click(); await ve('1 produto é desta linha'); await folha.locator('input').fill('Siàge Premium'); await naFolha('Salvar nome').click(); await ve('Agora é Siàge Premium, em 1 produto.');
    await btn('Mudar nome').click(); await folha.locator('input').fill('Eudora Beleza'); await naFolha('Salvar nome').click(); await h1('Eudora Beleza'); q = await prod('Creme noite'); assert.deepEqual([q.marca, q.linha, q.preco], ['Eudora Beleza', 'Siàge Premium', 2590]);
    await btn('Ver o produto').click(); await h1('Produtos'); assert.deepEqual(await p.locator('#res b.t').allTextContents(), ['Creme noite']); await foto('9-so-marca'); await p.locator('[data-a=todasMarcasP]').click(); assert((await p.locator('#res b.t').count()) > 1);
    // entrada: validade no mesmo formato, e a errada nao passa calada
    await p.fill('#busca', ''); await ir('produto/' + q.id); await btn('Dar entrada').click(); await p.locator('.iv').click(); await p.keyboard.type('1250'); await p.locator('.ival').click(); await p.keyboard.type('9'); await btn('Confirmar entrada').click(); await ve('Escreva a validade com mês e ano'); await foto('8-entrada'); for (const d of ['1', '-1']) { await p.locator(`[data-a=qtd][data-d="${d}"]`).click(); assert.equal(await p.inputValue('.ival'), '09/'); } // redesenhar nao some com ela
    await p.locator('.ival').click(); await p.keyboard.type('29'); assert.equal(await p.inputValue('.ival'), '09/29'); await btn('Confirmar entrada').click(); await p.waitForTimeout(300); q = await prod('Creme noite'); assert.deepEqual(q.lotes.map((l) => [l.validade, l.qtd, l.custo, !!l.data]), [['2028-01', 1, 1000, true], ['2029-09', 1, 1250, true]]); await naFolha('Deixar como está').click(); // o custo mudou de 10,00 para 12,50
    // vai no backup; o antigo, sem marcas, nao apaga as dela
    await ir('mais'); const [d] = await Promise.all([p.waitForEvent('download'), btn('Fazer backup agora').click()]), arq = x.foto.pasta + 'm.json'; await d.saveAs(arq); const b = JSON.parse(fs.readFileSync(arq, 'utf8')); assert.deepEqual(b.marcas, await cfg());
    const { marcas, ...velho } = b; fs.writeFileSync(arq + '2.json', JSON.stringify(velho)); await por('config', [{ k: 'marcas', v: [] }]); await p.reload(); await ir('mais'); await p.setInputFiles('#arqB', arq + '2.json'); await naFolha('Recuperar').click(); await ve('Backup recuperado'); assert.deepEqual(await cfg(), []);
    await p.setInputFiles('#arqB', arq); await p.evaluate(() => { window.__lembretes = null; }); await naFolha('Recuperar').click(); await p.waitForTimeout(400); assert.deepEqual(await cfg(), marcas);
    await apertado(['novo', 'editar/' + q.id, 'produtos', 'marcas', 'marca/Avon', 'marca/' + encodeURIComponent('Natura / Ekos'), 'produto/' + q.id]);
    async function linha0(t) { await folha.locator('.lista .rg').filter({ has: p.locator('b.t', { hasText: new RegExp('^' + t + '$') }) }).first().click(); }
  },
  // venda para pagar depois: as perguntas, a conta na ficha, "A receber", devolucao, pedido e lembretes
  async estoque(novo) {
    const { p, ir, btn, naFolha, folha, ve, h1, linha, por, foto, texto, apertado } = await novo(true);
    const linhas = async () => (await p.locator('#tela .conta>div').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
    await ir('produtos'); assert.deepEqual(await linhas(), ['CustouR$ 270,00', 'Se vender tudo, entraR$ 667,90', 'LucroR$ 338,00']); await foto('1-totais');
    // a argola nao tem preco de custo: fica fora do lucro ate ela preencher
    await ve('1 produto sem preço de custo ou de venda não entra no lucro.'); await p.locator('[data-a=faltaValor]').click(); await folha.getByText('Falta preço').waitFor(); assert((await folha.textContent()).includes('Sem preço de custo')); await foto('2-falta');
    await folha.locator('.rg', { hasText: 'Argola' }).click(); await p.fill('[name=custo]', '20,00'); await btn('Salvar produto').click(); await h1('Produtos');
    await ir('produtos'); assert.deepEqual(await linhas(), ['CustouR$ 290,00', 'Se vender tudo, entraR$ 667,90', 'LucroR$ 377,90']); assert.equal(await p.locator('[data-a=faltaValor]').count(), 0);
    await ir('vendas'); await ve('No estoque agora'); assert((await linhas()).includes('LucroR$ 377,90'));
    await por('produtos', [{ id: 'm', nome: 'Caro', marca: '', categoria: 'Kits', preco: 1234567890, custo: 987654321, minimo: 0, codigos: [], apelidos: [], lotes: [{ validade: null, qtd: 3 }] }]); await p.reload();
    await apertado(['produtos', 'vendas']);
  },
  async contas(novo) {
    const x = await novo(true), { p, ir, btn, naFolha, folha, ve, h1, loja, foto, aba, tile, estoque, ultima, texto, por, apertado, linha } = x;
    const dia = (n) => p.evaluate((n) => import('./js/contas.js').then((m) => m.daquiA(n)), n), curta = (d) => d.slice(8) + '/' + d.slice(5, 7);
    const quem = async (id) => (await loja('clientes')).find((c) => c.id === id), achar = async (nome) => (await loja('clientes')).find((c) => c.nome === nome);
    const tudo = async () => JSON.stringify([await loja('produtos'), await loja('operacoes'), await loja('clientes'), await loja('pedidos')]);
    const folhaTexto = () => x.texto('#folha'), semFolha = () => folha.waitFor({ state: 'hidden' });
    const chipDia = (n) => folha.locator('[data-dia]', { hasText: n }).click(), campo = () => folha.locator('input.valor');
    const sacola = async (produto = 'Perfume', vezes = 1) => { await ir('inicio'); for (let i = 0; i < vezes; i++) await tile(produto).click(); await p.locator('.sacola-bar').click(); await h1('Está certo?'); };
    const paraQuem = async (nome) => { await p.locator('.quem .tipo', { hasText: nome.split(' ')[0] }).click(); };
    const pergunta = () => btn('Concluir venda').click(), depois = () => naFolha('Não, vai pagar depois').click(), salvar = () => naFolha('Concluir venda').click();
    const feito = () => h1('Venda concluída');
    // o Android de mentira para os lembretes
    await p.addInitScript(() => {
      window.__pediu = 0; window.__liberado = true;
      window.Capacitor.Plugins.Avisos = { programar: async ({ lista }) => { window.__lembretes = lista; }, estado: async () => ({ liberado: localStorage.bloqueado !== '1' }), pedir: async () => { window.__pediu++; return { liberado: true }; }, addListener: async (e, f) => { window.__tocar = f; }, rota: async () => ({ rota: sessionStorage.rota || null }) };
    });
    await por('clientes', [{ id: 'r', nome: 'Rosa Lima', telefone: '(11) 98888-7777', obs: '' }, { id: 'j', nome: 'Joana', telefone: '', obs: '' }]);
    await por('produtos', [{ id: 'f', nome: 'Perfume floral', marca: 'Avon', categoria: 'Kits', preco: 50000, custo: 2000, minimo: 0, codigos: [], apelidos: [], lotes: [{ validade: null, qtd: 30 }] }]);
    await p.reload(); await p.waitForSelector('.grade');

    // fechar em qualquer folha nao grava nada e a sacola fica
    await sacola(); const antes = await tudo(), rasc = () => p.evaluate(() => localStorage.rascunho);
    let r0 = await rasc();
    await pergunta(); assert((await folhaTexto()).includes('Pago à vista?') && (await folhaTexto()).includes('R$ 500,00') && !(await folhaTexto()).includes('Venda para')); await foto('1-pago'); await naFolha('Voltar para a venda').click(); await semFolha();
    await pergunta(); await p.keyboard.press('Escape'); await semFolha();
    await pergunta(); await depois(); await folha.getByText('Quem vai pagar depois?').waitFor(); await foto('2-quem'); await naFolha('Cancelar').click(); await semFolha();
    await pergunta(); await depois(); await folha.locator('.rg', { hasText: 'Rosa' }).click(); await folha.getByText('Quando a Rosa vai pagar?').waitFor(); assert.equal(await p.evaluate(() => window.voltarApp()), true); await semFolha();
    assert.equal(await tudo(), antes); assert.equal(await rasc(), r0); await h1('Está certo?');

    // o caso completo: 500, paga 200, deve 300, quita
    await paraQuem('Rosa'); await pergunta(); assert((await folhaTexto()).includes('Venda para Rosa Lima')); await depois();
    assert.equal(await folha.locator('[aria-pressed=true]').count(), 0); assert.equal(await folha.locator('input[type=date]').isVisible(), false);
    // erros ficam na folha, sem perder o digitado
    await campo().pressSequentially('50000'); await salvar(); await folha.getByRole('alert').filter({ hasText: 'Se ela já pagou tudo' }).waitFor(); assert.equal(await campo().inputValue(), '500,00');
    await campo().fill(''); await salvar(); await folha.getByRole('alert').filter({ hasText: 'Escolha o dia de pagar.' }).waitFor(); await foto('3-erro');
    await chipDia('Escolher dia'); await folha.locator('input[type=date]').fill('2020-01-05'); await salvar(); await folha.getByRole('alert').filter({ hasText: 'Esse dia já passou.' }).waitFor(); assert.equal(await tudo(), antes);
    await chipDia('Em 15 dias'); const d15 = await dia(15); assert((await folha.locator('.extenso').textContent()).endsWith(', ' + curta(d15))); assert((await folhaTexto()).includes('Fica devendo R$ 500,00') && !(await folhaTexto()).includes('Com o que já devia')); await foto('4-quando');
    await salvar(); await feito(); await ve(`ficaram na conta da Rosa, para ${curta(d15)}.`); await foto('5-feito');
    let v = await ultima(); assert.deepEqual([v.naConta, v.combinado, v.clienteId], [50000, d15, 'r']); assert.equal((await quem('r')).conta.combinado, d15); assert.equal((await estoque()).f, 29);
    assert.equal(await p.evaluate(() => window.__pediu), 1); await p.waitForFunction(() => window.__lembretes?.length === 1); assert.equal(await p.evaluate(() => window.__lembretes[0].rota), 'cliente/r');
    await ir('cliente/r'); await h1('Rosa Lima'); let t = await texto(); for (const s of ['Pagamento pendente', 'R$ 500,00', 'Combinado para ' + curta(d15), 'Conta da Rosa', 'Falta']) assert(t.includes(s), s);
    assert.equal(decodeURIComponent(await p.getAttribute('a:has-text("Cobrar no WhatsApp")', 'href')).replace(/\u00a0/g, ' '), `https://wa.me/5511988887777?text=Oi, Rosa! Tudo bem? Passando para lembrar do pagamento de R$ 500,00, combinado para ${curta(d15)}.`);
    await foto('6-ficha');
    // pagamento em parte: ao vivo, erro na folha, cancelar nao grava
    const a1 = await tudo(); await btn('Adicionar pagamento').click(); await folha.getByText('Quanto a Rosa pagou?').waitFor(); await naFolha('Cancelar').click(); await semFolha(); assert.equal(await tudo(), a1);
    await btn('Adicionar pagamento').click(); await naFolha('Salvar pagamento').click(); await folha.getByRole('alert').filter({ hasText: 'Escreva quanto ela pagou.' }).waitFor();
    await campo().pressSequentially('60000'); await naFolha('Salvar pagamento').click(); await folha.getByRole('alert').filter({ hasText: 'não pode ser maior' }).waitFor(); assert.equal(await campo().inputValue(), '600,00');
    await campo().fill(''); await campo().pressSequentially('20000'); assert((await folhaTexto()).includes('Ainda vai faltar R$ 300,00')); assert.equal(await folha.locator('[aria-pressed=true]').textContent().then((s) => s.includes('já combinado')), true); await chipDia('Em 30 dias'); await foto('7-pagar');
    const d30 = await dia(30); await naFolha('Salvar pagamento').click(); await ve('Rosa pagou'); await p.waitForTimeout(80); assert((await p.textContent('#aviso')).replace(/\u00a0/g, ' ').includes('Rosa pagou R$ 200,00. Falta R$ 300,00.'));
    t = await texto(); assert(t.includes('R$ 300,00') && t.includes('Combinado para ' + curta(d30)) && t.includes('− R$ 200,00'), t); assert.equal((await quem('r')).conta.combinado, d30); await foto('8-parte');
    // quitar: os chips somem; desfazer pelo aviso
    await btn('Adicionar pagamento').click(); await naFolha('Pagou tudo: R$').click(); assert.equal(await campo().inputValue(), '300,00'); assert.equal(await folha.locator('[data-dia]').first().isVisible(), false); await foto('9-quitar'); await naFolha('Salvar pagamento').click(); await ve('Rosa pagou tudo.');
    t = await texto(); assert(!t.includes('Pagamento pendente') && t.includes('Conta da Rosa') && t.includes('R$ 0,00'), t); await foto('10-quitada'); await p.locator('#aviso button').click(); await ve('Pagamento pendente'); assert.equal((await quem('r')).conta.combinado, d30);
    // desfazer um pagamento pela conta
    await p.locator('.lance', { hasText: 'Pagamento' }).click(); await folha.getByText('Desfazer este pagamento').waitFor(); await foto('11-pagamento'); await naFolha('Desfazer este pagamento').click(); await ve('Desfeito.'); assert.equal((await quem('r')).conta.pagamentos.length, 0); assert.equal((await quem('r')).conta.combinado, d15);
    // mudar o dia e editar sem perder a conta
    await btn('Mudar o dia').click(); await chipDia('Em 7 dias'); await naFolha('Salvar o dia').click(); await ve('Dia combinado:'); const d7 = await dia(7); assert.equal((await quem('r')).conta.combinado, d7);
    await btn('Editar cliente').click(); await p.fill('[name=obs]', 'aro 16'); await btn('Salvar').click(); await h1('Rosa Lima'); assert.equal((await quem('r')).conta.combinado, d7);
    // apagar quem deve nao pode
    await btn('Editar cliente').click(); await btn('Apagar cliente').click(); await ve('A Rosa ainda deve'); assert.equal(await folha.isVisible(), false); assert(await quem('r'));
    // a venda no historico
    await ir('cliente/r'); await p.locator('.lance', { hasText: 'Compra' }).click(); assert((await folhaTexto()).includes('Ficou para pagar depois: R$ 500,00')); await foto('12-verop'); await naFolha('Fechar').click();

    // segunda venda: ja tem dia combinado; parte na hora
    await sacola(); await paraQuem('Rosa'); await pergunta(); await depois(); assert((await folha.locator('[aria-pressed=true]').textContent()).includes(`Dia ${curta(d7)}, já combinado`));
    await campo().pressSequentially('10000'); t = await folhaTexto(); assert(t.includes('Fica devendo R$ 400,00') && t.includes('Com o que já devia: R$ 900,00'), t); await foto('13-ja-devia'); await salvar(); await feito(); await ve('R$ 400,00'); assert.equal((await ultima()).naConta, 40000);
    // desfazer a venda pela tela de venda feita
    await btn('Desfazer venda').click(); assert((await folhaTexto()).includes('Sai da conta da Rosa: R$ 400,00.')); await foto('14-desfazer'); await naFolha('Desfazer').click(); await h1('Está certo?'); assert.equal((await loja('operacoes')).filter((o) => !o.desfeita).length, 1); assert.equal((await quem('r')).conta.combinado, d7); await btn('Descartar').click(); await naFolha('Descartar').click();
    // "Sim" e como sempre
    await sacola(); await paraQuem('Rosa'); await pergunta(); await naFolha('Sim, já pagou').click(); await feito(); v = await ultima(); assert(!('naConta' in v)); assert(!(await texto()).includes('ficaram na conta'));
    assert.equal(await p.evaluate(() => window.__pediu), 1);

    // cliente nova com nome que parece HTML: entra no mesmo gravar; cancelar na data nao cadastra
    const feio = 'Lia "<b>" d\'Avila';
    await sacola(); const a2 = await tudo(); await pergunta(); await depois(); await folha.locator('input').fill(feio); await folha.locator('.rg', { hasText: 'Cadastrar' }).click(); await folha.getByText('Quando a Lia vai pagar?').waitFor(); await naFolha('Cancelar').click(); assert.equal(await tudo(), a2);
    await pergunta(); await depois(); await folha.locator('input').fill(feio); await folha.locator('.rg', { hasText: 'Cadastrar' }).click(); await chipDia('Em 30 dias'); await salvar(); await feito(); const lia = await achar(feio); assert(lia && lia.conta.combinado === d30); assert.equal((await ultima()).clienteId, lia.id);
    await ir('cliente/' + lia.id); await h1(feio); await ve('Pagamento pendente'); assert.equal(await p.locator('#tela h1 b, #tela .pendente b b').count(), 0);
    // pagou mais do que vai restar: avisa o credito
    await btn('Adicionar pagamento').click(); await campo().pressSequentially('20000'); await naFolha('Salvar pagamento').click(); await ve('Lia pagou');
    await p.locator('.lance', { hasText: 'Compra' }).click(); await naFolha('Desfazer esta').click(); assert((await folhaTexto()).includes('Ela fica com R$ 200,00 de crédito.')); await naFolha('Desfazer').click(); await ve('Lia tem R$ 200,00 de crédito'); await foto('15-credito');
    // o credito: nao deixa apagar, desconta da proxima compra, cobre tudo sem pedir dia, e pode ser devolvido
    await btn('Editar cliente').click(); await btn('Apagar cliente').click(); await ve('de crédito. Devolva o dinheiro'); assert(await quem(lia.id));
    await sacola(); await paraQuem('Lia'); await pergunta(); await depois(); await folha.getByText('Ela tem R$ 200,00 de crédito.').waitFor(); assert((await folhaTexto()).includes('Fica devendo R$ 300,00')); await foto('15b-usa-credito');
    await campo().pressSequentially('30000'); assert.equal(await folha.locator('[data-dia]').first().isVisible(), false); assert((await folhaTexto()).includes('Fica devendo R$ 0,00')); await salvar(); await feito(); await ve('O valor saiu do crédito da Lia.'); await btn('Desfazer venda').click(); await naFolha('Desfazer').click(); await h1('Está certo?'); await btn('Descartar').click(); await naFolha('Descartar').click();
    await ir('cliente/' + lia.id); await btn('Devolvi o dinheiro').click(); await foto('15c-devolvi'); await naFolha('Sim, devolvi').click(); await ve('Crédito devolvido.'); t = await texto(); assert(t.includes('Dinheiro devolvido') && t.includes('R$ 0,00') && !t.includes('de crédito.'), t);
    await p.locator('.lance', { hasText: 'Dinheiro devolvido' }).click(); await naFolha('Desfazer a devolução').click(); await ve('Lia tem R$ 200,00 de crédito');

    // devolucao de quem deve
    const devolve = async () => { await ir('produto/f'); await btn('Dar entrada').click().catch(() => {}); await h1('Dar entrada'); await btn('Devolução de cliente').click(); await paraQuem('Rosa'); await p.fill('.iv', '3000'); await btn('Confirmar entrada').click(); await folha.getByText('Descontar da conta da Rosa?').waitFor(); };
    await devolve(); const a3 = await tudo(); await foto('16-devolucao'); await naFolha('Cancelar').click(); await semFolha(); assert.equal(await tudo(), a3);
    await btn('Confirmar entrada').click(); await naFolha('Não descontar').click(); await ve('Movimentação salva.'); assert(!('naConta' in (await ultima())));
    await devolve(); await naFolha('Descontar R$').click(); await ve('saíram da conta da Rosa.'); v = await ultima(); assert.equal(v.naConta, -3000);
    await ir('cliente/r'); t = await texto(); assert(t.includes('Devolução') && t.includes('R$ 470,00'), t); await foto('17-conta-devolucao');
    await p.locator('.lance', { hasText: 'Devolução' }).click(); await naFolha('Desfazer esta').click(); assert((await folhaTexto()).includes('Volta para a conta da Rosa: R$ 30,00.')); await naFolha('Desfazer').click(); await ve('Movimentação desfeita'); await ve('Pagamento pendente');
    assert((await texto()).includes('R$ 500,00'));

    // pedidos entregues
    await por('pedidos', []);
    const pedir = (nome, telefone, clienteId) => p.evaluate(async ([nome, telefone, clienteId]) => {
      const P = await import('/js/pedidos.js'), { dados, gravar } = await import('/js/banco.js'), ctx = { pedidos: [...dados.pedidos.values()], produtoPorId: (i) => dados.produtos.get(i), kitPorId: () => null };
      const q = P.aprovar(P.criarPedido({ nome, telefone, clienteId, itens: [{ produtoId: 'f', qtd: 1, preco: 50000 }] }, ctx), ctx);
      await gravar({ pedidos: [q] }); return q.id;
    }, [nome, telefone, clienteId]);
    const entregar = async (id) => { await ir('pedido/' + id); await btn('Confirmar entrega').click(); await naFolha('Sim, entreguei').click(); };
    const peds = async () => loja('pedidos'), ped = async (id) => (await peds()).find((q) => q.id === id);
    const p1 = await pedir('Rosa', '11988887777', 'r'), a4 = await tudo();
    await entregar(p1); await folha.getByText('Pago à vista?').waitFor(); assert((await folhaTexto()).includes('Venda para Rosa Lima')); await naFolha('Voltar').click(); await semFolha(); assert.equal(await tudo(), a4);
    await entregar(p1); await depois(); await folha.getByText('Quando a Rosa vai pagar?').waitFor(); await naFolha('Cancelar').click(); assert.equal(await tudo(), a4);
    await entregar(p1); await depois(); await chipDia('Em 7 dias'); await salvar(); await h1('Entrega feita'); await ve('ficaram na conta da Rosa'); v = await ultima(); assert.deepEqual([v.naConta, v.pedidoId, v.clienteId], [50000, p1, 'r']); assert.equal((await ped(p1)).estado, 'entregue');
    await btn('Desfazer entrega').click(); assert((await folhaTexto()).includes('Sai da conta da Rosa: R$ 500,00.')); await naFolha('Desfazer').click(); await ve('Movimentação desfeita'); assert.equal((await ped(p1)).estado, 'aprovado'); assert.equal((await quem('r')).conta.combinado, d7);
    // sem cliente ligada: acha pelo telefone, ou cadastra com nome e telefone do pedido
    const n0 = (await loja('clientes')).length, p2 = await pedir('Rosinha', '(11) 8888-7777', null);
    await entregar(p2); await depois(); await folha.getByText('Quando a Rosa vai pagar?').waitFor(); await chipDia('Em 7 dias'); await salvar(); await h1('Entrega feita'); assert.equal((await loja('clientes')).length, n0); assert.equal((await ped(p2)).clienteId, 'r');
    const p3 = await pedir('Bia Souza', '11977776666', null);
    await entregar(p3); await depois(); await chipDia('Em 7 dias'); await campo().pressSequentially('5000'); await salvar(); await h1('Entrega feita'); const bia = await achar('Bia Souza'); assert.equal(bia.telefone, '11977776666'); assert.equal((await ped(p3)).clienteId, bia.id); assert.equal((await ultima()).naConta, 45000);
    // telefone novo, mas o nome ja existe: pergunta quem e, em vez de cadastrar outra
    const n1 = (await loja('clientes')).length, p6 = await pedir('rosa lima', '11955554444', null);
    await entregar(p6); await depois(); await folha.getByText('Quem vai pagar depois?').waitFor(); await folha.locator('.rg', { hasText: 'Rosa Lima' }).click(); await chipDia('Em 7 dias'); await salvar(); await h1('Entrega feita'); assert.equal((await loja('clientes')).length, n1); assert.equal((await ped(p6)).clienteId, 'r');
    // desfazer a entrega pela ficha tambem avisa da conta
    await ir('cliente/r'); await p.locator('.lance', { hasText: 'Compra' }).first().click(); await naFolha('Desfazer esta').click(); assert((await folhaTexto()).includes('Sai da conta da Rosa: R$ 500,00.')); await naFolha('Voltar').click();
    const p4 = await pedir('Sem Conta', '', null);
    await entregar(p4); await naFolha('Sim, já pagou').click(); await h1('Entrega feita'); assert(!(await achar('Sem Conta'))); assert(!('naConta' in (await ultima())));
    // pago pela loja nao pergunta
    const p5 = await pedir('Joana', '', 'j');
    await por('pedidos', [{ ...(await ped(p5)), loja: { id: 'x', numero: 7, itens: 1 } }]);
    await por('config', [{ k: 'lojaSync', v: { cursor: 0, enviados: {}, vitrine: '', cursorPagos: 0, pagos: { x: [{ forma: 'pix', estado: 'pago', valor: 50000, devolvido: 0, quando: '' }] } } }]); await p.reload();
    await entregar(p5); await h1('Entrega feita'); assert.equal(await folha.isVisible(), false); assert(!('naConta' in (await ultima())));

    // faixa, aba e lista: hoje, atrasada e futura
    const contaDe = (id, nome, combinado) => ({ id, nome, telefone: '', obs: '', conta: { combinado, pagamentos: [] } });
    const divida = (id, valor) => ({ id: 'op-' + id, tipo: 'saida', motivo: 'venda', data: new Date().toISOString(), clienteId: id, clienteNome: id, naConta: valor, itens: [{ produtoId: 'f', nome: 'Perfume floral', qtd: 1, valor, custo: 2000, lotes: [{ validade: null, qtd: 1 }] }] });
    const limpar = () => p.evaluate(() => new Promise((o) => { const r = indexedDB.open('meu-estoque'); r.onsuccess = () => { const t = r.result.transaction(['clientes', 'operacoes', 'pedidos'], 'readwrite'); ['clientes', 'operacoes', 'pedidos'].forEach((n) => t.objectStore(n).clear()); t.oncomplete = () => { r.result.close(); o(); }; }; }));
    await limpar(); await por('clientes', [contaDe('r', 'Rosa Lima', await dia(0))]); await por('operacoes', [divida('r', 30000)]); await p.reload(); await ir('inicio');
    await ve('Hoje a Rosa combinou de pagar'); assert.equal(await p.locator('#abas a[data-aba=clientes] .n').textContent(), '1 para cobrar'); await foto('18-faixa-hoje'); await p.locator('.aviso', { hasText: 'Rosa' }).click(); await h1('Rosa Lima'); await ve('Combinado para hoje');
    await por('clientes', [contaDe('r', 'Rosa Lima', await dia(-20))]); await p.reload(); await ir('inicio'); await ve('O pagamento da Rosa está atrasado');
    await por('clientes', [contaDe('j', 'Joana', await dia(0)), contaDe('l', 'Lia', await dia(12)), contaDe('z', 'Zélia', null)]); await por('operacoes', [divida('j', 12000), divida('l', 5000), divida('z', 1000)]); await p.reload(); await ir('inicio');
    await ve('2 clientes para cobrar'); await p.locator('.aviso', { hasText: 'clientes para cobrar' }).click(); await h1('A receber'); t = await texto(); assert(t.includes('R$ 480,00'), t);
    assert.deepEqual(await p.locator('#tela .rg b.t').allTextContents(), ['Rosa Lima', 'Joana', 'Lia', 'Zélia']); for (const s of ['Atrasada desde', 'Paga hoje', 'Paga em ' + curta(await dia(12)), 'Sem dia combinado']) assert(t.includes(s), s); assert.equal(await p.locator('#semAvisos').isVisible(), false); await foto('19-receber');
    await aba('Clientes'); await ve('A receber: R$'); t = await texto(); assert(t.includes('Paga hoje · R$ 120,00') && /Atrasada desde \d\d\/\d\d · R\$ 300,00/.test(t), t); await foto('20-clientes'); await p.locator('.aviso', { hasText: 'A receber' }).click(); await h1('A receber');
    await ir('avisos'); await ve('Para receber'); assert.equal(await p.locator('#tela .rg .deve').count(), 2); await foto('21-avisos');
    await ir('vendas'); await ve('Ainda falta receber'); assert((await texto()).includes('Ainda falta receber R$ 480,00 de 4 clientes.')); await foto('22-resultado'); await p.locator('.aviso', { hasText: 'Ainda falta' }).click(); await h1('A receber');
    // notificacao tocada: so rotas conhecidas
    await p.evaluate(() => window.__tocar({ rota: 'mais' })); await h1('A receber'); await p.evaluate(() => window.__tocar({ rota: 'cliente/l' })); await h1('Lia'); await p.evaluate(() => window.__tocar({ rota: 'cliente/sumiu' })); await h1('Não encontrado');
    await p.evaluate(() => { localStorage.bloqueado = '1'; sessionStorage.rota = 'receber'; }); await ir('inicio'); await p.reload(); await h1('A receber'); await p.locator('#semAvisos').waitFor(); await btn('Ligar avisos').click(); await ve('Avisos ligados.'); await foto('23-bloqueado'); await p.evaluate(() => { delete localStorage.bloqueado; delete sessionStorage.rota; });
    // vira o dia com o app aberto
    await ir('inicio'); await ve('2 clientes para cobrar'); await p.clock.install({ time: new Date(Date.now() + 13 * 864e5) }); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await ve('3 clientes para cobrar'); assert.equal(await p.locator('#abas a[data-aba=clientes] .n').textContent(), '3 para cobrar'); await p.clock.resume();

    // backup leva a conta e traz de volta
    await p.reload(); await ir('mais'); const [d] = await Promise.all([p.waitForEvent('download'), btn('Fazer backup agora').click()]), arq = x.foto.pasta + 'contas.json'; await d.saveAs(arq); await p.waitForTimeout(150);
    const contas = JSON.stringify([await loja('clientes'), await loja('operacoes')]); await limpar(); await p.reload(); await ir('mais'); await p.setInputFiles('#arqB', arq); await p.evaluate(() => { window.__lembretes = null; }); await naFolha('Recuperar').click(); await ve('Backup recuperado'); assert.equal(JSON.stringify([await loja('clientes'), await loja('operacoes')]), contas); await p.waitForFunction(() => Array.isArray(window.__lembretes));

    // conta comprida e nome grande, em 320px e letra de 30px
    await por('clientes', [contaDe('l', 'Maria Aparecida dos Santos Albuquerque de Vasconcelos', await dia(12))]); await por('operacoes', Array.from({ length: 10 }, (_, i) => ({ ...divida('l', 123456789), id: 'n' + i, data: new Date(Date.now() - i * 864e5).toISOString() }))); await p.reload(); await ir('cliente/l'); assert.equal(await p.locator('.lance').count(), 8); await btn('Ver a conta toda').click(); assert((await p.locator('.lance').count()) >= 10);
    await apertado(['inicio', 'clientes', 'receber', 'cliente/l', 'cliente/r', 'avisos', 'vendas']);
    // as folhas apertadas
    await p.emulateMedia({ reducedMotion: 'reduce' }); await p.setViewportSize({ width: 320, height: 640 });
    const ruins = [], olha = async (nome) => { await p.waitForTimeout(80); ruins.push(...await x.cabe(nome)); await foto('320-folha-' + nome); };
    for (const letra of ['', '30px']) {
      const f = () => p.evaluate((v) => { document.documentElement.style.fontSize = v; }, letra);
      await ir('cliente/r'); await f(); await btn('Adicionar pagamento').click(); await campo().pressSequentially('1000'); await olha('pagar' + letra); await naFolha('Salvar pagamento').scrollIntoViewIfNeeded(); await olha('pagar-fim' + letra); await naFolha('Cancelar').click();
      await ir('inicio'); await f(); await tile('Perfume').click(); await p.locator('.sacola-bar').click(); await paraQuem('Rosa'); await pergunta(); await olha('pago' + letra); await depois(); await olha('quando' + letra); await salvar(); await olha('quando-erro' + letra); await naFolha('Cancelar').click();
      await btn('Descartar').click(); await naFolha('Descartar').click();
    }
    assert(!ruins.length, 'nao cabe em 320px:\n' + ruins.join('\n'));
  },

  // tutorial, app vazio: primeira pergunta, foco, voltar, teclado
  async tutorialVazio(novo) {
    const x = await novo(false), { p, naFolha, folha, ve, h1, foto } = x, { tut, titulo, dar, parado, fechado } = apoioTutorial(x);
    // primeira vez, app vazio: pergunta, explica e termina no primeiro produto
    await folha.getByText('Quer que eu mostre como funciona?').waitFor(); await parado(); await foto('1-pergunta'); await naFolha('Mostrar').click();
    assert.equal(await titulo(), 'As partes do app'); assert.equal(await tut.getByRole('button', { name: 'Voltar' }).count(), 0); await parado(); await foto('2-abas');
    // o botao destacado nao e acionado, e o escuro nao fecha
    await p.mouse.click(120, 810); await p.mouse.click(200, 300); assert.equal(await titulo(), 'As partes do app');
    assert.equal(await p.evaluate(() => document.querySelector('#tela').inert && document.querySelector('#barra').inert && document.activeElement.className), 'tut-balao');
    await dar('Próximo'); assert.equal(await titulo(), 'Buscar'); await dar('Voltar'); await dar('Próximo'); await dar('Próximo'); await parado(); await foto('3-falar'); await dar('Próximo'); await dar('Próximo'); await ve('Comece por aqui'); await parado(); await foto('4-primeiro');
    await dar('Cadastrar produto'); await h1('Novo produto'); await ve('Foto da peça'); await parado(); await foto('5-cadastro');
    // o voltar do celular fecha a explicacao, sem sair da tela, e ela nao volta
    assert.equal(await p.evaluate(() => window.voltarApp()), true); assert(!(await tut.isVisible())); await h1('Novo produto'); await p.reload(); await p.waitForSelector('#fp'); await fechado();
    // digitando, nada entra por cima
    await p.evaluate(() => { localStorage.tutorial = JSON.stringify({ auto: true, vistos: [] }); }); await p.reload(); await p.waitForSelector('#fp'); await p.focus('[name=nome]'); await fechado(); await p.fill('[name=nome]', 'Creme'); assert.equal(await p.inputValue('[name=nome]'), 'Creme');
    // folha aberta, tambem nao
    await p.locator('#criarTipo').click(); await fechado(); await naFolha('Cancelar').click();
  },
  // tutorial com dados: aparece sozinho, pula, desliga e volta
  async tutorial(novo) {
    const x = await novo(false), { p, ir, btn, naFolha, folha, ve, h1, aba, tile, apertado } = x, { tut, dar, guardado, fechado } = apoioTutorial(x), { limpa } = await dadosDoTutorial(x), { abrirTela } = passeioTutorial(x);
    // de novo: comeca do inicio e aparece sozinho; o que surge depois e explicado quando surge
    await limpa(); await abrirTela('mais'); await btn('Ver o tutorial de novo').click(); await ve('As partes do app'); while (await tut.getByRole('button', { name: 'Próximo' }).count()) await dar('Próximo'); await dar('Entendi'); await fechado();
    await tile('Creme').click(); await ve('A sua sacola'); await dar('Entendi'); await tile('Batom').click(); await fechado();
    // pular vale so para esta tela
    await aba('Produtos'); await ve('Cadastrar produto ou kit'); await dar('Pular'); await aba('Clientes'); await ve('Nova cliente'); await p.keyboard.press('Escape'); await aba('Produtos'); await fechado();
    // desligar: some sozinho, continua no ?
    await ir('mais'); await ve('Fazer backup'); await p.keyboard.press('Escape'); await btn('Não explicar sozinho').click(); assert.equal((await guardado()).auto, false); assert.equal(await btn('Não explicar sozinho').count(), 0);
    await ir('historico'); await fechado(); await p.locator('.ajuda').click(); await ve('Para que serve'); await dar('Pular');
    // “Agora não” na primeira pergunta
    await p.evaluate(() => localStorage.removeItem('tutorial')); await ir('inicio'); await p.reload(); await naFolha('Agora não').click(); await ve('toque no ?'); await p.reload(); await fechado(); assert.equal(await folha.isVisible(), false);
    // trocar de tela com o balao aberto fecha o balao
    await p.locator('.ajuda').click(); await ir('vendas'); await h1('Resultado'); assert(!(await tut.isVisible())); assert.equal(await p.evaluate(() => document.querySelector('#tela').inert), false);
    await apertado(['inicio', 'mais', 'produto/b', 'foto/b', 'pedidos']);
  },
  // backup online: envia o que mudou, aguenta internet ruim e volta tudo num celular novo
  async copia(novo) {
    const { ligarBackup } = await import('./servidor-local.mjs'), s = ligarBackup();
    // rede: 'ok', 'cair' (nao chega) ou 'perder' (chega, mas a resposta se perde)
    const rede = { como: 'ok', antes: null, envios: [] };
    const ligarRede = (p) => p.route('https://backup.teste/**', async (rota) => {
      const q = rota.request();
      try {
        const como = typeof rede.como === 'function' ? rede.como(q) : rede.como;
        if (como === 'cair') return await rota.abort('internetdisconnected');
        await rede.antes?.(q);
        const r = await s.fetch(new Request(q.url(), { method: q.method(), headers: await q.allHeaders(), body: q.postDataBuffer() ?? undefined }));
        if (q.url().endsWith('/envio')) rede.envios.push([r.status, q.postDataJSON()]);
        if (como === 'perder') return await rota.abort('connectionreset');
        await rota.fulfill({ status: r.status, headers: Object.fromEntries(r.headers), body: Buffer.from(await r.arrayBuffer()) });
      } catch (e) { if (!/closed|handled|disposed/.test(e.message)) throw e; } // o app desistiu deste pedido
    });
    const x = await novo(true);
    const { p, ir, btn, naFolha, ve, h1, loja, por, foto, apertado } = x;
    await ligarRede(p);
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGO8I6T2n4GBgYGJAQrgDAAjtQGbOZ7E7QAAAABJRU5ErkJggg==';
    await por('produtos', [{ ...(await loja('produtos')).find((v) => v.id === 'c'), temFoto: true }]); await por('fotos', [{ k: 'c', v: png }]);
    await por('clientes', [{ id: 'r', nome: 'Rosa', telefone: '11988887777', obs: '' }]); await por('config', [{ k: 'tipos', v: ['Bolsas'] }]);
    await por('operacoes', Array.from({ length: 230 }, (_, i) => ({ id: 'o' + i, tipo: 'saida', motivo: 'venda', data: new Date(Date.now() - 864e5 - i * 6e4).toISOString(), clienteId: 'r', clienteNome: 'Rosa', itens: [{ produtoId: 'c', nome: 'Creme para mãos', qtd: 1, valor: 2590, custo: 1300 }] })));
    await p.reload(); await p.waitForSelector('.grade');

    const LISTAS = ['produtos', 'clientes', 'operacoes', 'kits', 'pedidos'];
    const daqui = async (y = x) => {
      const t = {};
      for (const l of LISTAS) for (const v of await y.loja(l)) t[`${l}/${v.id}`] = JSON.stringify(v);
      for (const v of await y.loja('config')) if (['tipos', 'marcas', 'tiposSeparados'].includes(v.k)) t['config/' + v.k] = JSON.stringify(v.v);
      for (const v of await y.loja('fotos')) t['fotos/' + v.k] = require('crypto').createHash('sha256').update(Buffer.from(v.v.split(',')[1], 'base64')).digest('hex');
      return t;
    };
    const dela = () => Object.fromEntries(s.sql.prepare('SELECT tipo, id, dados FROM registros WHERE dados IS NOT NULL').all().map((r) => [`${r.tipo}/${r.id}`, r.tipo === 'fotos' ? JSON.parse(r.dados).hash : r.dados]));
    const igual = async (y) => assert.deepEqual(dela(), await daqui(y));
    const cfg = async (y = x) => (await y.loja('config')).find((v) => v.k === 'backup')?.v;
    const enviar = (y = x) => y.p.evaluate(() => import('./js/copia.js').then(async (m) => { await m.enviarAgora(); return m.situacao.como; }));
    const gravar = (g, y = x) => y.p.evaluate((g) => import('./js/banco.js').then((m) => m.gravar(g)), g);
    const pontos = () => s.sql.prepare('SELECT COUNT(*) AS n FROM envios WHERE completo = 1').get().n;

    // desligado: nada na rede e nada na fila
    await gravar({ clientes: [{ id: 'z', nome: 'Zilda', telefone: '', obs: '' }] }); assert.deepEqual(await loja('pendentes'), []);
    await ir('mais'); await foto('01-desligado'); await btn('Ligar o backup online').click(); await h1('Backup online'); await foto('02-ligar');
    await btn('Ligar').click(); await ve('Cole o código do backup.');
    await p.fill('[name=codigo]', 'https://backup.teste/#joana'); await btn('Ligar').click(); await ve('Esse código não está certo');
    await p.fill('[name=codigo]', s.codigo.replace(/cd/g, 'ab')); await btn('Ligar').click(); await ve('O backup não aceitou esse código');
    rede.como = 'cair'; await p.fill('[name=codigo]', s.codigo); await btn('Ligar').click(); await ve('Veja se a internet está ligada'); assert.equal(await cfg(), undefined);

    // a primeira vez manda tudo, em partes, e so a ultima vira ponto
    rede.como = 'ok'; await btn('Ligar').click(); await ve('Tudo guardado.'); await enviar(); await igual(); await foto('03-ligado');
    assert.equal(pontos(), 1); assert(rede.envios.length >= 4); assert(rede.envios.every(([st, c]) => st === 200 && c.mudancas.length <= 100 && JSON.stringify(c).length <= 150000));
    assert(!JSON.stringify(rede.envios).includes('cdcd')); assert.equal(s.sql.prepare('SELECT COUNT(*) AS n FROM imagens').get().n, 1);

    // so o que mudou, e uma venda de verdade: a baixa no estoque e a venda no mesmo envio
    rede.envios.length = 0; await ir('inicio'); await x.tile('Batom vermelho').click(); await p.locator('.sacola-bar').click(); await x.concluir(); await enviar(); await igual();
    assert.equal(rede.envios.length, 1); assert.deepEqual(rede.envios[0][1].mudancas.map((m) => m.tipo).sort(), ['operacoes', 'produtos']); assert.equal(rede.envios[0][1].completo, true);

    // desfazer uma compra que nao e a ultima muda tambem a seguinte: as duas vao no envio
    const comprar = (valor) => p.evaluate(async (valor) => { const n = await import('./js/nucleo.js'), b = await import('./js/banco.js'); const r = n.aplicar({ motivo: 'compra', itens: [{ produtoId: 'c', qtd: 1, valor }] }, (i) => b.dados.produtos.get(i), b.dados.operacoes); await b.gravar({ produtos: r.produtos, operacoes: [r.operacao] }); return r.operacao.id; }, valor);
    await comprar(1500); const segunda = await comprar(2000); await enviar(); await igual();
    await p.reload(); await ir('historico'); await p.locator('[data-a=verOp]').nth(1).click(); await naFolha('Desfazer esta movimentação').click(); await naFolha('Desfazer').click(); await ve('Movimentação desfeita.');
    await enviar(); await igual(); assert.equal(JSON.parse(dela()['operacoes/' + segunda]).itens[0].custoDeAntes, null);

    // sem internet o app segue; fechar e abrir nao perde a fila
    rede.como = 'cair'; await gravar({ clientes: [{ id: 'l', nome: 'Lia', telefone: '', obs: '' }], apagarProdutos: ['c'] }); assert.equal(await enviar(), 'semRede');
    await ir('copia'); await ve('Sem internet.'); await foto('04-sem-internet'); await p.reload(); await h1('Backup online'); assert.equal((await loja('pendentes')).length, 3);
    rede.como = 'ok'; await btn('Enviar agora').click(); await ve('Tudo guardado.'); await enviar(); await igual(); assert.equal(dela()['fotos/c'], undefined);

    // mudou enquanto enviava: a mudanca nova continua na fila
    rede.antes = async (q) => { if (q.url().endsWith('/envio')) { rede.antes = null; await gravar({ clientes: [{ id: 'l', nome: 'Lia Maria', telefone: '', obs: '' }] }); } };
    await gravar({ clientes: [{ id: 'l', nome: 'Lia M', telefone: '', obs: '' }] }); await enviar(); await enviar(); assert(dela()['clientes/l'].includes('Lia Maria')); await igual(); assert.deepEqual(await loja('pendentes'), []);

    // um registro que o servidor recusa nao segura os outros, e o dia nao vira ponto
    const antesPontos = pontos(); await gravar({ clientes: [{ id: 'ruim', nome: 'x'.repeat(400001), telefone: '', obs: '' }, { id: 'a\nb', nome: 'Id ruim', telefone: '', obs: '' }, { id: 'bom', nome: 'Bia', telefone: '', obs: '' }] });
    await enviar(); assert(dela()['clientes/bom'] && !dela()['clientes/ruim']); assert.equal(pontos(), antesPontos); await ve('2 registros não couberam'); await foto('05-ruim'); rede.envios.length = 0; await enviar(); assert.equal(rede.envios.length, 0);
    await gravar({ apagarClientes: ['ruim', 'a\nb'] }); await enviar();
    await igual(); assert.deepEqual(await loja('pendentes'), []); await ve('Tudo guardado.'); assert.equal(pontos(), antesPontos + 1);

    // 200 passos com internet ruim: termina igual, e sem numero repetido
    let semente = 11; const sorte = (n) => { semente = (semente * 48271) % 2147483647; return semente % n; };
    rede.como = () => ['ok', 'ok', 'cair', 'perder'][sorte(4)];
    for (let k = 0; k < 200; k++) {
      const id = 'v' + sorte(12), c = { id, nome: 'N' + k, telefone: '', obs: '' };
      await gravar(sorte(4) ? { clientes: [c], ...(sorte(3) ? {} : { fotos: { b: sorte(2) ? png : null } }) } : { apagarClientes: [id] });
      if (!sorte(3)) await enviar();
    }
    rede.como = 'ok'; await enviar(); await enviar(); await igual(); assert.deepEqual(await loja('pendentes'), []); assert.equal((await cfg()).parado, null);

    // backup em arquivo recuperado por cima: apagar muita coisa espera ela confirmar
    const cheio = await p.evaluate(() => import('./js/banco.js').then((m) => m.exportar()));
    await p.evaluate((b) => import('./js/banco.js').then((m) => m.restaurar({ ...b, operacoes: b.operacoes.slice(0, 5) })), cheio); await enviar();
    await ir('copia'); await ve('O backup espera a sua resposta.'); assert(Object.keys(dela()).length > 200); await foto('06-apagar');
    await btn('Enviar como está neste celular').click(); await foto('07-confirma'); await naFolha('Enviar').click(); await ve('Tudo guardado.'); await enviar(); await igual();

    // celular novo e vazio: acha o backup, nao envia nada sozinho, e traz tudo
    const c2 = await p.context().browser().newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A146M Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36' }), q = await c2.newPage();
    q.setDefaultTimeout(6000); q.on('pageerror', (e) => x.erros.push('novo: ' + e.message)); await q.addInitScript(() => { try { localStorage.tutorial = '{"auto":false}'; } catch { /* about:blank */ } }); await ligarRede(q);
    const y = { p: q, loja: (n) => q.evaluate((n) => import('./js/banco.js').then((m) => m.lerTudo(n)), n) }, qb = (n) => q.locator('#tela,#base,#folha').getByRole('button', { name: n, exact: true }).first(), qv = (t) => q.getByText(t).first().waitFor();
    const guardado = dela(), ligarNovo = async () => { await q.goto(x.U + '#/copia'); await q.fill('[name=codigo]', s.codigo); await qb('Ligar').click(); };
    await ligarNovo(); await qv('Achei um backup'); await q.waitForTimeout(300); assert.deepEqual(dela(), guardado); await q.screenshot({ path: x.foto.pasta + '08-achei.png' });
    // desistir no meio: nada muda aqui nem la
    let soltar; const preso = new Promise((ok) => { soltar = ok; }); rede.antes = (r) => (r.url().includes('/pontos/') ? preso : null);
    await qb('Trazer o backup para este celular').click(); await qv('Baixando os dados'); await q.screenshot({ path: x.foto.pasta + '09-baixando.png' }); await q.getByRole('button', { name: 'Desistir' }).click(); await qv('Achei um backup'); soltar(); rede.antes = null;
    assert.deepEqual([await y.loja('produtos'), await cfg(y)], [[], undefined]); assert.equal((await enviar()), 'ok');
    // o celular antigo vende enquanto o novo baixa: a venda vem junto
    let uma = true; rede.antes = async (r) => { if (uma && r.url().includes('/pontos/')) { uma = false; await gravar({ clientes: [{ id: 'tarde', nome: 'Chegou tarde', telefone: '', obs: '' }] }); await enviar(); } };
    await qb('Trazer o backup para este celular').click(); await qv('Backup recuperado.'); rede.antes = null; await enviar(y); assert((await y.loja('clientes')).some((v) => v.id === 'tarde')); await igual(y); assert.equal((await y.loja('produtos')).length, 3);
    await q.goto(x.U + '#/produtos'); await qv('Batom vermelho');

    // o antigo para de enviar e avisa
    await gravar({ clientes: [{ id: 'velho', nome: 'Velho', telefone: '', obs: '' }] }); await enviar(); assert.equal(dela()['clientes/velho'], undefined); assert.equal((await cfg()).parado, 'aparelho');
    await ir('copia'); await ve('Outro celular (SM-A146M) está enviando agora'); await foto('10-outro'); await ir('mais'); await ve('O backup parou neste celular.'); await foto('11-mais');
    await ir('copia'); await btn('Escolher o que vale').click(); await ve('Achei um backup'); await foto('12-escolher'); await btn('Ficar com o que está neste celular').click(); await naFolha('Ficar com este').click(); await ve('Tudo guardado.'); await enviar(); await igual(); assert(dela()['clientes/velho']);

    // voltar a um dia: vale o de la, e o backup passa a ser igual
    s.sql.exec("UPDATE envios SET guardar = 0, quando = '2026-01-10T15:00:00.000Z' WHERE seq < (SELECT MAX(seq) FROM envios WHERE completo = 1)");
    await gravar({ apagarClientes: ['velho'] }); await enviar(); assert.equal(dela()['clientes/velho'], undefined);
    await btn('Ver os dias guardados').click(); await h1('Backup online'); await ve('Voltar a qual dia?'); await foto('13-dias'); assert.equal(await p.locator('[data-a=recuperarDia]').count(), 2); await btn('Fechar a lista').click(); await ve('Voltar a outro dia');

    // copia velha do proprio celular (o Android restaura o app num aparelho novo): nao passa por cima do que e mais novo
    const velha = await loja('config'); await gravar({ clientes: [{ id: 'n1', nome: 'Nova 1', telefone: '', obs: '' }] }); await enviar(); await gravar({ clientes: [{ id: 'n1', nome: 'Nova 2', telefone: '', obs: '' }] }); await enviar();
    await por('config', velha); await p.reload(); await h1('Backup online'); await gravar({ apagarClientes: ['n1'] }); await enviar(); assert.equal((await cfg()).parado, 'antigo'); assert(dela()['clientes/n1'].includes('Nova 2')); await ir('copia'); await ve('O que está no backup é mais novo'); await foto('14-antigo');
    await btn('Escolher o que vale').click(); await btn('Trazer o backup para este celular').click(); await naFolha('Trazer o backup').click(); await ve('Backup recuperado.'); await enviar(); await igual(); assert((await loja('clientes')).some((v) => v.nome === 'Nova 2'));
    await ir('mais'); await btn('Desfazer a última recuperação').click(); await naFolha('Voltar ao que era').click(); await ve('voltou ao que era antes'); await enviar(); await igual();

    // codigo trocado: avisa, aceita o novo e continua de onde parou
    const { chave_hash } = s.sql.prepare('SELECT chave_hash FROM copias').get(); s.sql.exec("UPDATE copias SET chave_hash = 'x'"); await gravar({ clientes: [{ id: 'n2', nome: 'N2', telefone: '', obs: '' }] }); await enviar(); await ir('copia'); await ve('não vale mais'); await foto('15-chave'); await ir('inicio'); await ve('O backup online parou');
    s.sql.prepare('UPDATE copias SET chave_hash = ?').run(chave_hash); await ir('copia'); await btn('Colar o código novo').click(); await p.fill('[name=codigo]', s.codigo); await btn('Ligar').click(); await ve('Tudo guardado.'); await enviar(); await igual();
    // desligar e ligar de novo no mesmo celular: nao pergunta nada
    await btn('Desligar o backup deste celular').click(); await naFolha('Desligar').click(); await ve('Backup online desligado.'); await gravar({ clientes: [{ id: 'n3', nome: 'N3', telefone: '', obs: '' }] }); assert.deepEqual(await loja('pendentes'), []);
    await p.fill('[name=codigo]', s.codigo); await btn('Ligar').click(); await ve('Tudo guardado.'); await enviar(); await igual(); assert(dela()['clientes/n3']);

    // ---- o que a revisao achou ----
    const cartao = () => p.locator('#situacaoCopia').innerText(), por1 = (id, nome = id) => gravar({ clientes: [{ id, nome, telefone: '', obs: '' }] });
    // a rede cai e volta sem nada para enviar: o aviso sai sozinho
    await ir('copia'); await p.context().setOffline(true); await ve('Sem internet.'); await p.context().setOffline(false); await ve('Tudo guardado.');
    // enquanto ha algo por enviar ou comparar, nunca diz que esta tudo guardado
    rede.como = 'cair'; await por1('w1'); await p.waitForTimeout(60); assert(!/Tudo guardado/.test(await cartao())); await enviar(); assert(!/Tudo guardado/.test(await cartao())); rede.como = 'ok'; await enviar(); await ve('Tudo guardado.');
    let solta; const presa = new Promise((ok) => { solta = ok; }); rede.antes = (r) => (r.url().includes('/resumos') ? presa : null);
    const tudoB = await p.evaluate(() => import('./js/banco.js').then((m) => m.exportar())); await p.evaluate((b) => import('./js/banco.js').then((m) => m.restaurar(b)), tudoB); await p.waitForTimeout(150); assert(!/Tudo guardado/.test(await cartao())); solta(); rede.antes = null; await ve('Tudo guardado.');
    // uma semana sem mudar nada nao e backup parado
    await gravar({ config: { backup: { ...await cfg(), quando: new Date(Date.now() - 9 * 864e5).toISOString() } } }); await ir('inicio'); assert.equal(await p.getByText('sem enviar há').count(), 0);
    // copia velha que tentou varias vezes sem rede: o numero subiu, mas os dados continuam velhos
    const velha2 = await loja('config'); await por1('n4', 'Ana v1'); await enviar(); await por1('n4', 'Ana v2'); await enviar();
    await por('config', velha2); await por('clientes', [{ id: 'n4', nome: 'Ana velha', telefone: '', obs: '' }]); await p.reload(); await p.waitForSelector('.grade'); await enviar(); assert.equal((await cfg()).parado, 'antigo'); // ja ao abrir, sem mudar nada
    await por('config', velha2); await p.reload(); rede.como = 'cair'; await p.waitForSelector('.grade'); await por1('n4', 'Ana mexida'); for (let k = 0; k < 6; k++) await enviar(); rede.como = 'ok'; await enviar(); assert.equal((await cfg()).parado, 'antigo'); assert(dela()['clientes/n4'].includes('Ana v2'));
    await ir('copia'); await btn('Escolher o que vale').click(); await ve('Achei um backup'); assert(dela()['clientes/n4'].includes('Ana v2'));
    // voltar do Android enquanto baixa: desiste e nada muda
    rede.antes = (r) => (r.url().includes('/pontos/') ? new Promise((ok) => setTimeout(ok, 700)) : null); await btn('Trazer o backup para este celular').click(); await naFolha('Trazer o backup').click(); await ve('Baixando os dados'); await ir('clientes'); await p.locator('#espera').waitFor({ state: 'detached' }); rede.antes = null; assert((await loja('clientes')).some((v) => v.nome === 'Ana mexida')); await p.waitForTimeout(800);
    // a resposta da troca se perde: nao culpa um "outro celular"
    await ir('copia'); await btn('Escolher o que vale').click(); rede.como = (r) => (r.url().endsWith('/aparelho') ? 'perder' : 'ok'); await btn('Trazer o backup para este celular').click(); await naFolha('Trazer o backup').click(); await ve('Veja se a internet está ligada'); rede.como = 'ok'; assert.equal(await p.getByText('O outro celular ainda funciona?').count(), 0);
    await btn('Trazer o backup para este celular').click(); await naFolha('Trazer o backup').click(); await ve('Backup recuperado.'); await enviar(); await igual(); assert((await loja('clientes')).some((v) => v.nome === 'Ana v2'));
    // recuperou o arquivo errado e desfez: o backup volta a andar sozinho
    const bom = await p.evaluate(() => import('./js/banco.js').then((m) => m.exportar())), muitos = { clientes: Array.from({ length: 30 }, (_, i) => ({ id: 'm' + i, nome: 'M' + i, telefone: '', obs: '' })) }; await gravar(muitos); await enviar();
    await p.evaluate((b) => import('./js/banco.js').then(async (m) => m.restaurar(b, { antes: await m.exportar() })), bom); await enviar(); assert.equal((await cfg()).parado, 'apagar'); await ir('mais'); await btn('Desfazer a última recuperação').click(); await naFolha('Voltar ao que era').click(); await ve('voltou ao que era antes'); await enviar(); assert.equal((await cfg()).parado, null); await igual();
    // o outro celular envia enquanto ela escolhe: mostra de novo e a segunda vez funciona. O que ele tinha hoje continua na lista de dias
    await q.goto(x.U + '#/copia'); await q.reload(); await qv('O backup parou neste celular.'); await qb('Escolher o que vale').click(); await qv('Achei um backup'); await por1('hoje', 'Venda de hoje'); await enviar(); assert(dela()['clientes/hoje']);
    await qb('Ficar com o que está neste celular').click(); await por1('hoje2'); await enviar(); await qb('Ficar com este').click(); await qv('acabou de enviar algo'); await qb('Ficar com o que está neste celular').click(); await qb('Ficar com este').click(); await qv('Tudo guardado.'); await enviar(y); await igual(y); assert.equal(dela()['clientes/hoje'], undefined);
    await qb('Ver os dias guardados').click(); await qv('Voltar a qual dia?'); await q.locator('[data-a=recuperarDia]').nth(1).click(); await qb('Trazer o backup').click(); await qv('Backup recuperado.'); assert((await y.loja('clientes')).some((v) => v.nome === 'Venda de hoje')); await enviar(y); await igual(y);
    // devolve o envio a este celular
    await ir('copia'); await p.reload(); await btn('Escolher o que vale').click(); await btn('Trazer o backup para este celular').click(); await naFolha('Trazer o backup').click(); await ve('Backup recuperado.'); await enviar(); await igual();
    // primeiro envio pela metade e o outro celular quebrou: da para trazer o que chegou
    s.sql.exec('UPDATE envios SET completo = 0'); const c3 = await p.context().browser().newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' }), w = await c3.newPage(); w.setDefaultTimeout(6000); await w.addInitScript(() => { try { localStorage.tutorial = '{"auto":false}'; } catch { /* about:blank */ } }); await ligarRede(w);
    await w.goto(x.U + '#/copia'); await w.fill('[name=codigo]', s.codigo); await w.getByRole('button', { name: 'Ligar', exact: true }).click(); await w.getByText('O backup ainda não está completo.').waitFor(); await w.screenshot({ path: x.foto.pasta + '16-metade.png' });
    await w.getByRole('button', { name: 'O outro celular não funciona mais' }).click(); await w.getByRole('button', { name: 'Trazer o que chegou' }).click(); await w.getByText('Backup recuperado.').waitFor(); assert((await w.evaluate(() => import('./js/banco.js').then((m) => m.lerTudo('clientes')))).length > 30); await c3.close();
    // o arquivo de backup nunca leva o codigo
    assert(!JSON.stringify(await p.evaluate(() => import('./js/banco.js').then((m) => m.exportar()))).includes('cdcd'));
    await apertado(['copia', 'mais', 'inicio']); await p.evaluate(() => import('./js/banco.js').then((m) => m.gravar({ config: { backup: { ...m.dados.config.backup, parado: 'aparelho', outro: 'SM-A146M' } } }))); await apertado(['copia', 'mais']);
    await c2.close();
    // as recusas do servidor de mentira sao parte do teste
    x.erros.splice(0, Infinity, ...x.erros.filter((e) => !/status of 4(00|09) /.test(e)));
  },
  // cada compra guarda o proprio custo
  async custo(novo) {
    const x = await novo(false), { p, ir, btn, naFolha, folha, ve, h1, linha, loja, por, texto, concluir, estoque, apertado } = x;
    await por('produtos', PRODS.map((v) => (v.id === 'c' ? { ...v, preco: 3000, custo: 1000, lotes: [{ validade: null, qtd: 5 }] } : v)));
    await p.reload(); await p.waitForSelector('.grade');
    const creme = async () => (await loja('produtos')).find((v) => v.id === 'c');
    const lotes = async () => (await creme()).lotes.map((l) => [l.qtd, l.custo ?? null]);
    // tres tamanhos de cada estado, com a animacao terminada; alta: para ver a ficha inteira
    const tres = async (nome, alta) => {
      const ruins = [];
      await p.emulateMedia({ reducedMotion: 'reduce' });
      for (const [t, w, a, f] of [['390', 390, 844, ''], ['320', 320, 640, ''], ['letra', 320, 640, '30px']]) {
        await p.setViewportSize({ width: w, height: alta ? alta * (f ? 2 : 1) : a });
        await p.evaluate((f) => { document.documentElement.style.fontSize = f; document.querySelector('#aviso').classList.remove('ve'); }, f);
        await p.evaluate(() => Promise.all(document.getAnimations().filter((q) => q.effect?.getTiming().iterations !== Infinity).map((q) => q.finished.catch(() => {}))));
        await p.waitForTimeout(350);
        ruins.push(...await x.cabe(`${nome} ${t}`)); await x.foto(`${nome}-${t}`);
        // folha comprida: o fim dela tambem
        if (await p.evaluate(() => { const d = document.querySelector('#folha>div'); if (!d || d.scrollHeight <= d.clientHeight + 4) return false; d.scrollTop = d.scrollHeight; return true; })) { await x.foto(`${nome}-${t}-fim`); await p.evaluate(() => { document.querySelector('#folha>div').scrollTop = 0; }); }
      }
      await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ reducedMotion: 'no-preference' });
      assert(!ruins.length, 'nao cabe:\n' + ruins.join('\n'));
    };
    const entrar = async (id, qtd, custo) => { await ir('produto/' + id); await btn('Dar entrada').click(); await h1('Dar entrada'); await p.fill('.iq[data-k="0"]', String(qtd)); await p.fill('.iv[data-k="0"]', custo); };
    const confirmar = () => btn('Confirmar entrada').click();
    const naTela = async (...t) => { const tudo = await texto(); for (const v of t) assert(tudo.includes(v), `falta "${v}" em:\n${tudo}`); };
    // o app volta sozinho depois de salvar: espera a volta antes de ir para outra tela
    const salvarProduto = async () => { await btn('Salvar produto').click(); await ve('Alterações salvas.'); await p.waitForFunction(() => !location.hash.includes('editar/')); };
    const semFolha = async () => { await p.waitForTimeout(150); assert(!(await folha.isVisible()), 'perguntou: ' + (await texto('#folha').catch(() => ''))); };

    // com um custo so, a ficha e a de sempre
    await ir('produto/c'); await h1('Creme para mãos'); await naTela('Quanto custou', 'R$ 10,00', 'Ganho em cada', 'R$ 20,00'); assert.equal(await p.getByText('Quanto custou cada peça').count(), 0);
    // segunda compra, mais cara: a folha pergunta do preco, e deixar como esta nao muda nada
    await entrar('c', 5, '1500'); await confirmar(); await folha.getByText('O custo mudou').waitFor();
    assert((await texto('#folha')).includes('Creme para mãos: antes R$ 10,00, agora R$ 15,00. Você vende por R$ 30,00: o ganho cai de R$ 20,00 para R$ 15,00 em cada peça nova. As que já estavam aqui continuam com o custo antigo.'));
    assert.deepEqual(await lotes(), [[5, 1000], [5, 1500]]); // a entrada ja esta salva
    await tres('1-custo-mudou');
    await naFolha('Deixar como está').click(); await ve('Entrada salva.'); assert.equal((await creme()).preco, 3000);
    await ir('produto/c'); await naTela('Última compra', 'R$ 15,00', 'de R$ 15,00 a R$ 20,00', 'Quanto custou cada peça', '5 peças · R$ 10,00 cada', 'Estoque antigo', 'sai primeiro', '5 peças · R$ 15,00 cada', 'Entrou em');
    const linhas = p.locator('[data-a=custoCompra]'); assert.equal(await linhas.count(), 2); assert((await linhas.first().innerText()).includes('sai primeiro'));
    await tres('2-ficha', 1300);
    // total do estoque
    await ir('produtos'); await naTela('Custou', 'R$ 265,00');
    // a venda pega as 5 antigas e 2 das novas
    await ir('produto/c'); await btn('Vender').click(); await p.fill('.iq[data-k="0"]', '7'); await concluir();
    const venda = await x.ultima(); assert.deepEqual(venda.itens[0].lotes.map((l) => [l.qtd, l.custo]), [[5, 1000], [2, 1500]]);
    await ir('vendas'); await naTela('Custo do que vendeu', 'R$ 80,00', 'R$ 130,00'); await tres('3-resultado', 1100);
    await ir('produto/c'); await naTela('Quanto custou', 'R$ 15,00'); assert.equal(await linhas.count(), 0);
    // desfazer: volta cada uma com o custo dela
    await ir('historico'); await p.locator('[data-a=verOp]').first().click(); await naFolha('Desfazer esta movimentação').click(); await naFolha('Desfazer').click(); await ve('Movimentação desfeita.');
    assert.deepEqual(await lotes(), [[5, 1000], [5, 1500]]);
    // corrigir o custo de uma compra: a antiga nao mexe no custo do produto, a ultima sim
    await ir('produto/c'); await linhas.first().click(); await folha.getByText('Quanto custou cada uma?').waitFor(); await ve('Vendas já feitas não mudam.'); await tres('4-corrigir');
    await folha.locator('[name=c]').fill(''); await naFolha('Salvar').click(); await ve('Escreva quanto custou.'); assert(await folha.isVisible());
    await folha.locator('[name=c]').fill('1200'); await naFolha('Salvar').click(); await ve('Custo corrigido.'); assert.deepEqual([await lotes(), (await creme()).custo], [[[5, 1200], [5, 1500]], 1500]);
    await linhas.nth(1).click(); await folha.locator('[name=c]').fill('1600'); await naFolha('Salvar').click(); await p.getByText('5 peças · R$ 16,00 cada').waitFor(); assert.equal((await creme()).custo, 1600);
    // editar o produto muda so o que custava igual a ultima compra
    await ir('editar/c'); await ve('É o custo da última compra. Os outros você corrige na página do produto.'); await tres('5-editar', 1400);
    await p.fill('[name=custo]', '1700'); await salvarProduto(); assert.deepEqual(await lotes(), [[5, 1200], [5, 1700]]);
    // prejuizo numa parte
    await ir('editar/c'); await p.fill('[name=preco]', '1500'); await salvarProduto();
    await ir('produto/c'); await naTela('até R$ 3,00', 'Em 5 peças você tem prejuízo de R$ 2,00 em cada.'); await tres('6-prejuizo', 1300);
    await ir('editar/c'); await p.fill('[name=preco]', '3000'); await salvarProduto();

    // o custo baixou: mesma folha
    await entrar('c', 1, '900'); await confirmar(); await folha.getByText('o ganho sobe de R$ 13,00 para R$ 21,00 em cada peça nova.').waitFor();
    await folha.locator('input').fill('2800'); await naFolha('Salvar preço novo').click(); await ve('Entrada salva. Preço novo salvo.'); assert.equal((await creme()).preco, 2800);
    // desfazer a entrada volta o custo e mantem o preco novo
    await p.locator('#aviso button').click(); await ve('Movimentação desfeita.'); assert.deepEqual([await lotes(), (await creme()).custo, (await creme()).preco], [[[5, 1200], [5, 1700]], 1700, 2800]);
    // mesmo custo, ou o primeiro custo do produto: nao pergunta
    await entrar('c', 1, '1700'); await confirmar(); await ve('Entrada salva.'); await semFolha();
    await entrar('a', 1, '2000'); await confirmar(); await ve('Entrada salva.'); await semFolha();
    // varios produtos: uma folha so
    await ir('produto/c'); await btn('Dar entrada').click(); await p.fill('.iv[data-k="0"]', '2000');
    await btn('Por nome').click(); await folha.locator('.rg', { hasText: 'Batom' }).click(); await p.fill('.iv[data-k="1"]', '1000'); await confirmar(); await folha.getByText('O custo mudou').waitFor();
    assert.equal(await folha.locator('input').count(), 2); await tres('7-varios');
    await p.getByLabel('Preço de venda de Batom vermelho').fill('2500'); await naFolha('Salvar preço novo').click(); await ve('Entrada salva. Preço novo salvo.');
    const todos = await loja('produtos'); assert.deepEqual(['c', 'b'].map((id) => todos.find((v) => v.id === id).preco), [2800, 2500]);
    // kit: custo do que sairia agora
    await por('kits', [{ id: 'k', nome: 'Presente', preco: 7000, apelidos: [], itens: [{ produtoId: 'c', qtd: 6 }] }]); await p.reload();
    await ir('kit/k'); await naTela('Custo por kit', 'R$ 77,00'); // 5 de 12,00 e 1 de 17,00
    // devolucao de cliente volta com o custo da venda dela, e nao com o da ultima compra
    await por('clientes', [{ id: 'r', nome: 'Rosa', telefone: '', obs: '' }]); await p.reload(); await ir('cliente/r'); await btn('Nova venda para Rosa').click(); await x.tile('Creme').click(); await p.locator('.sacola-bar').click(); await concluir();
    await ir('produto/c'); await btn('Dar entrada').click(); await btn('Devolução de cliente').click(); await btn('Rosa').click(); await confirmar(); await ve('Movimentação salva.'); await semFolha();
    await ir('produto/c'); await naTela('Devolução em ');
    const volta = await x.ultima(); assert.deepEqual([volta.motivo, volta.itens[0].lotes[0].custo, (await creme()).custo], ['devolucao_cliente', 1200, 2000]);
    // com custos diferentes, a validade entra na mesma lista
    await ir('produto/b'); await btn('Dar entrada').click(); await p.fill('.iv[data-k="0"]', '1000'); await p.fill('.ival[data-k="0"]', '0127'); await confirmar(); await ve('Entrada salva.'); await semFolha();
    await ir('produto/b'); await naTela('Quanto custou cada peça', 'Validade 01/27', 'Vence logo', 'sai primeiro'); assert.equal(await p.locator('#tela h2', { hasText: /^Validade$/ }).count(), 0);
    assert((await linhas.first().innerText()).includes('01/27')); await tres('8-validade', 1300);
    // o backup leva o custo e a data de cada compra
    const b = await p.evaluate(async () => { const n = await import('/js/nucleo.js'), { exportar } = await import('/js/banco.js'); return n.validarBackup(await exportar()); });
    assert(b.produtos.find((v) => v.id === 'c').lotes.some((l) => l.custo === 2000 && l.data));
    assert((await estoque()).c > 0);

    // duas compras do mesmo custo ficam separadas, e ela corrige so a nova
    const limpo = async (custo, qtd = 5) => { await por('produtos', PRODS.map((v) => (v.id === 'c' ? { ...v, preco: 3000, custo, lotes: [{ validade: null, qtd }] } : v))); await p.reload(); };
    await limpo(1000); await entrar('c', 5, '1000'); await confirmar(); await ve('Entrada salva.'); await semFolha();
    await ir('produto/c'); await naTela('Quanto custou', 'R$ 10,00', 'Ganho em cada', 'R$ 20,00', 'Quanto custou cada peça', 'Estoque antigo', 'Entrou em ');
    assert.equal(await linhas.count(), 2); assert(!(await texto()).includes('Última compra')); await tres('9-mesmo-custo', 1300);
    // o estoque muda com a folha aberta: nada e gravado
    await linhas.first().click(); await folha.getByText('Quanto custou cada uma?').waitFor();
    await p.evaluate(async () => { const n = await import('/js/nucleo.js'), b = await import('/js/banco.js'); const r = n.aplicar({ motivo: 'venda', itens: [{ produtoId: 'c', qtd: 5 }] }, (i) => b.dados.produtos.get(i)); await b.gravar({ produtos: r.produtos, operacoes: [r.operacao] }); });
    await folha.locator('[name=c]').fill('900'); await naFolha('Salvar').click(); await ve('O estoque mudou enquanto você corrigia.'); assert.deepEqual([await lotes(), (await creme()).custo], [[[5, 1000]], 1000]);
    assert(x.erros.length === 1 && x.erros[0].includes('O estoque mudou'), x.erros.join()); x.erros.length = 0; // o app anota no console o que avisa

    // desfazer uma compra de que ja saiu peca: recusa e explica
    const desfazerA = async (k) => { await ir('historico'); await p.locator('[data-a=verOp]').nth(k).click(); await naFolha('Desfazer esta movimentação').click(); await naFolha('Desfazer').click(); };
    await limpo(1000, 0); await entrar('c', 5, '1500'); await confirmar(); await folha.getByText('O custo mudou').waitFor();
    assert(!(await texto('#folha')).includes('já estavam aqui')); await naFolha('Deixar como está').click(); await ve('Entrada salva.');
    await ir('produto/c'); await btn('Vender').click(); await p.fill('.iq[data-k="0"]', '3'); await concluir();
    const antesDisso = await creme(); await desfazerA(1); await ve('3 peças desta compra já saíram do estoque. Se a quantidade está errada, use “Corrigir quantidade”. Se o custo está errado, corrija na página do produto.'); await tres('10-recusa');
    await naFolha('Entendi').click(); assert.deepEqual(await creme(), antesDisso);

    // desfazer a compra que nao e a ultima grava tambem a seguinte, que guarda o custo de antes
    await limpo(1000); await entrar('c', 1, '1500'); await confirmar(); await folha.getByText('O custo mudou').waitFor(); await naFolha('Deixar como está').click();
    const primeira = await x.ultima(); await entrar('c', 1, '2000'); await confirmar(); await folha.getByText('O custo mudou').waitFor(); await naFolha('Deixar como está').click();
    const segunda = await x.ultima(); assert.deepEqual([segunda.itens[0].custoAntes, segunda.itens[0].custoDeAntes], [1500, primeira.id]);
    await desfazerA(1); await ve('Movimentação desfeita.');
    const depois = (await loja('operacoes')).find((o) => o.id === segunda.id);
    assert.deepEqual([depois.itens[0].custoAntes, depois.itens[0].custoDeAntes, (await creme()).custo], [1000, null, 2000]);

    // custo editado a mao depois da compra: desfazer a compra nao o leva embora
    await limpo(1000); await entrar('c', 2, '1000'); await confirmar(); await ve('Entrada salva.'); await semFolha();
    await ir('editar/c'); await p.fill('[name=custo]', '1200'); await salvarProduto();
    await desfazerA(0); await ve('Movimentação desfeita.'); assert.deepEqual([await lotes(), (await creme()).custo], [[[5, null]], 1200]); // sem custo proprio vale o do produto

    // parte do estoque sem custo
    await limpo(null); await entrar('c', 2, '1500'); await confirmar(); await ve('Entrada salva.'); await semFolha();
    await por('produtos', [{ ...(await creme()), custo: null }]); await p.reload();
    await ir('produto/c'); await naTela('Falta o custo de 5 peças.'); await tres('11-falta', 1300);
    await apertado(['produto/c', 'editar/c', 'produtos', 'vendas', 'kit/k']);
  },
  // cada balao aponta para o botao certo, sem cobrir e sem sair da tela
  tutorial390: passeioEm('390', 390, 844, '', true),
  tutorial320: passeioEm('320', 320, 640, '', false),
  tutorialLetra: passeioEm('320g', 320, 640, '30px', false),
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
