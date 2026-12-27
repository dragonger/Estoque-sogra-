// Escolher marca e linha no cadastro (com busca) e as telas "Marcas e linhas". Regras em marcas.js.
import * as M from './marcas.js';

/** d: apoio de tela que vem de app.js. Acrescenta telas em T e acoes em A. */
export function ligarMarcas(d) {
  const { T, A, I, h, $, esc, dados, produtos, linha, plural, topo, folha, tentar, gravar, desenhar, avisar, pedirNome, verProdutos, vai, troca, rota } = d;

  const criadas = () => dados.config.marcas || [];
  const todas = () => M.todasMarcas(produtos(), criadas());
  const marca = (nome) => M.acharNome(todas(), nome);
  const inicial = (nome) => h`<span class="mini inicial" style="--c:var(--cinza)" aria-hidden="true">${nome.trim().charAt(0).toUpperCase()}</span>`;
  const mais = h`<span class="mini inicial" style="--c:var(--cinza)" aria-hidden="true">+</span>`;
  const qtd = (n) => (n ? plural(n, 'produto', 'produtos') : 'Nenhum produto');

  // lista com busca. opcoes(texto) devolve [{ titulo, sub, mini, certo, v }]; fecha com o v escolhido, ou null
  const escolher = (titulo, dica, vazio, opcoes) => folha(h`<h2>${titulo}</h2><div class="busca-fixa"><input class="caixa" type="search" enterkeyhint="done" autocomplete="off" maxlength="${M.MAX_NOME}" placeholder="${dica}" aria-label="${dica}"></div><div class="lista firme"></div>`, (el, fim) => {
    const campo = $('input', el), lista = $('.lista', el);
    let l = [];
    const pinta = () => {
      l = opcoes(campo.value.trim());
      lista.innerHTML = l.length ? l.map((o, k) => linha(`data-k="${k}"${o.certo ? ' aria-current="true"' : ''}`, o.mini, o.titulo, o.sub, o.certo ? I.certo : '')).join('') : `<p class="vazio">${esc(vazio)}</p>`;
    };
    campo.oninput = pinta;
    campo.onkeydown = (e) => { // o Concluido do teclado so baixa o teclado, a nao ser que o nome ja esteja completo
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const o = campo.value.trim() && l.find((x) => !x.v.nova && M.mesma(x.titulo, campo.value));
      if (o) fim(o.v); else campo.blur();
    };
    lista.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) fim(l[b.dataset.k].v); };
    pinta();
    if (!l.length) campo.focus();
  });
  const criar = (texto, lista, oQue) => {
    const r = texto ? M.conferirNome(texto, lista, oQue) : {};
    return r.nome ? [{ titulo: `Cadastrar “${r.nome}”`, sub: oQue === 'da marca' ? 'Marca nova' : 'Linha nova', mini: mais, v: { nova: r.nome } }] : [];
  };
  // com a grafia que a lista ja mostra: um produto antigo escrito AVON nao muda o nome da Avon
  const comEstes = (m, l) => { const x = marca(m); return M.registrar(criadas(), x?.nome ?? m, l && (M.acharNome(x?.linhas || [], l)?.nome ?? l)); };
  async function guardar(m, l) {
    let foi = false;
    await tentar(async () => { await gravar({ config: { marcas: comEstes(m, l) } }); foi = true; avisar(l ? `Linha ${l} cadastrada em ${m}.` : `Marca ${m} cadastrada.`); });
    return foi;
  }

  /** Devolve { marca, linha }, ou null se ela desistiu. marca vazia = sem marca. */
  async function escolherMarca(atual) {
    const lista = todas();
    const v = await escolher('Qual é a marca?', 'Buscar ou escrever uma nova', 'Nenhuma marca ainda. Escreva o nome para cadastrar a primeira.', (t) => [
      ...M.buscarMarcas(lista, t).map((x) => ({ titulo: x.linha || x.marca, sub: x.linha ? `Linha da marca ${x.marca}` : x.linhas ? plural(x.linhas, 'linha', 'linhas') : '', mini: inicial(x.linha || x.marca), certo: !x.linha && !!atual && M.mesma(x.marca, atual), v: { marca: x.marca, linha: x.linha || '' } })),
      ...criar(t, lista, 'da marca'),
      ...(atual && !t ? [{ titulo: 'Sem marca', sub: '', mini: inicial('–'), v: { marca: '', linha: '' } }] : []),
    ]);
    if (!v?.nova) return v;
    return (await guardar(v.nova)) ? { marca: v.nova, linha: '' } : null;
  }
  /** Devolve o nome da linha, '' para sem linha, ou null se ela desistiu. */
  async function escolherLinha(nome, atual) {
    const lista = marca(nome)?.linhas || [];
    const v = await escolher(`Qual linha da marca ${nome}?`, 'Buscar ou escrever uma nova', `Nenhuma linha da marca ${nome} ainda. Escreva o nome para cadastrar a primeira.`, (t) => [
      ...M.buscarNome(lista, t).map((x) => ({ titulo: x.nome, sub: qtd(x.quantos), mini: inicial(x.nome), certo: !!atual && M.mesma(x.nome, atual), v: { linha: x.nome } })),
      ...criar(t, lista, 'da linha'),
      ...(atual && !t ? [{ titulo: 'Sem linha', sub: '', mini: inicial('–'), v: { linha: '' } }] : []),
    ]);
    if (!v) return null;
    if (!v.nova) return v.linha;
    return (await guardar(nome, v.nova)) ? v.nova : null;
  }

  // ---------- telas ----------
  const nomeDe = (id) => { try { return decodeURIComponent(id || ''); } catch { return ''; } };
  const irPara = (nome) => 'marca/' + encodeURIComponent(nome);
  T.marcas = () => {
    const l = todas();
    return h`<div class="pg">${topo('Marcas e linhas')}
      ${l.length ? h`<p><small>Toque na marca para ver as linhas dela, mudar o nome ou apagar.</small></p>${l.map((m) => linha(`data-ir="${esc(irPara(m.nome))}"`, inicial(m.nome), m.nome, `${m.linhas.length ? plural(m.linhas.length, 'linha', 'linhas') : 'Nenhuma linha'} · ${qtd(m.quantos).toLowerCase()}`))}`
        : h`<p class="vazio">Nenhuma marca ainda. Cadastre as que você vende e, depois, é só escolher no cadastro do produto.</p>`}</div>`;
  };
  T.marcas.base = () => h`<button class="bt pri cheio" data-a="novaMarca">${I.mais}Nova marca</button>`;
  T.marca = (id) => {
    const m = marca(nomeDe(id));
    if (!m) return T.sumiu();
    return h`<div class="pg">${topo(m.nome)}
      <div class="bts depois"><button class="bt" data-a="mudarMarca" data-m="${m.nome}">Mudar nome</button>${m.quantos
        ? h`<button class="bt" data-a="verMarca" data-m="${m.nome}">${m.quantos === 1 ? 'Ver o produto' : `Ver os ${m.quantos} produtos`}</button>`
        : h`<button class="bt perigo" data-a="apagarMarca" data-m="${m.nome}">Apagar marca</button>`}</div>
      ${m.quantos ? h`<p><small>Para apagar a marca, antes troque a marca ${m.quantos === 1 ? 'desse produto' : 'desses produtos'}.</small></p>` : ''}
      <h2>Linhas</h2>
      ${m.linhas.length ? h`<p><small>Toque para mudar o nome ou apagar.</small></p>${m.linhas.map((l) => linha(`data-a="mexerLinha" data-m="${esc(m.nome)}" data-l="${esc(l.nome)}"`, inicial(l.nome), l.nome, qtd(l.quantos)))}` : h`<p>Nenhuma linha ainda.</p>`}</div>`;
  };
  T.marca.base = (id) => { const m = marca(nomeDe(id)); return m ? h`<button class="bt pri cheio" data-a="novaLinha" data-m="${m.nome}">${I.mais}Nova linha</button>` : ''; };

  const MARCA = ['Nome da marca', 'Ex.: Avon'], LINHA = ['Nome da linha', 'Ex.: Renew'];
  const unico = (lista, oQue, ja) => (v) => { const r = M.conferirNome(v, lista, oQue); return r.igual ? { erro: `${ja} ${r.igual}.` } : r; };
  const menos = (lista, nome) => lista.filter((x) => !M.mesma(x.nome, nome));

  A.novaMarca = async () => {
    const r = await pedirNome('Nova marca', '', 'Cadastrar marca', unico(todas(), 'da marca', 'Você já tem a marca'), '', ...MARCA);
    if (r && (await guardar(r.nome))) vai(irPara(r.nome)); // ja abre para ela por as linhas
  };
  A.novaLinha = async ({ m }) => {
    const r = await pedirNome('Nova linha', '', 'Cadastrar linha', unico(marca(m)?.linhas || [], 'da linha', `${m} já tem a linha`), '', ...LINHA);
    if (r && (await guardar(m, r.nome))) desenhar(true);
  };
  A.mudarMarca = async ({ m }) => {
    const r = await pedirNome('Mudar nome da marca', m, 'Salvar nome', unico(menos(todas(), m), 'da marca', 'Você já tem a marca'), '', ...MARCA);
    if (!r || r.nome === m) return;
    tentar(async () => {
      const g = M.renomearMarca(produtos(), criadas(), m, r.nome);
      await gravar({ produtos: g.produtos, config: { marcas: g.marcas } });
      troca(irPara(r.nome));
      avisar(`Agora é ${r.nome}.`);
    });
  };
  A.verMarca = ({ m }) => verProdutos(m);
  A.apagarMarca = ({ m }) => tentar(async () => {
    const antes = criadas();
    await gravar({ config: { marcas: M.apagarMarca(antes, m) } });
    if (rota() === 'marca') d.voltar();
    avisar(`Marca ${m} apagada.`, 'Desfazer', () => tentar(async () => {
      const era = antes.find((x) => M.mesma(x.nome, m));
      if (era) await gravar({ config: { marcas: [...M.apagarMarca(criadas(), m), era] } });
      desenhar(true);
    }));
  });
  A.mexerLinha = async ({ m, l }) => {
    const linhas = marca(m)?.linhas || [], q = M.acharNome(linhas, l)?.quantos || 0;
    const r = await pedirNome('Mudar linha', l, 'Salvar nome', unico(menos(linhas, l), 'da linha', `${m} já tem a linha`),
      q ? h`<p><small>${plural(q, 'produto é', 'produtos são')} desta linha. Para apagar, antes troque a linha ${q === 1 ? 'dele' : 'deles'}.</small></p>` : h`<button type="button" class="bt perigo" data-v="apagar">Apagar linha</button>`, ...LINHA);
    if (!r || r.nome === l) return;
    if (r === 'apagar') return tentar(async () => {
      await gravar({ config: { marcas: M.apagarLinha(criadas(), m, l) } });
      desenhar(true);
      avisar(`Linha ${l} apagada.`, 'Desfazer', () => tentar(async () => { await gravar({ config: { marcas: M.registrar(criadas(), m, l) } }); desenhar(true); }));
    });
    tentar(async () => {
      const g = M.renomearLinha(produtos(), criadas(), m, l, r.nome);
      await gravar({ produtos: g.produtos, config: { marcas: g.marcas } });
      desenhar(true);
      avisar(q ? `Agora é ${r.nome}, em ${plural(q, 'produto', 'produtos')}.` : `Agora é ${r.nome}.`);
    });
  };

  // ---------- campos do cadastro ----------
  const botao = (id, rotulo, dica, valor, escondido) => h`<div class="campo-f" id="${id}C" ${d.cru(escondido ? 'hidden' : '')}><span class="rot" id="${id}R">${rotulo} <small>${dica}</small></span>
    <button type="button" class="caixa escolhe${valor ? '' : ' sem'}" id="${id}B" aria-haspopup="dialog" aria-labelledby="${id}R ${id}V"><span id="${id}V">${valor || 'Escolher'}</span>${I.seta}</button><input type="hidden" name="${id}" value="${valor}"></div>`;
  const campos = (p) => h`${botao('marca', 'Marca', '(se tiver)', p.marca || '')}${botao('linha', 'Linha', '(se tiver)', p.linha || '', !p.marca)}`;
  function ligarCampos(f) {
    const por = (id, v) => { f.elements[id].value = v; $(`#${id}V`).textContent = v || 'Escolher'; $(`#${id}B`).classList.toggle('sem', !v); };
    $('#marcaB').onclick = async () => {
      const antes = f.elements.marca.value, r = await escolherMarca(antes);
      if (!r || !f.isConnected) return;
      // a mesma marca de novo nao perde a linha
      if (r.linha || !antes || !r.marca || !M.mesma(antes, r.marca)) por('linha', r.linha);
      por('marca', r.marca);
      $('#linhaC').hidden = !r.marca;
    };
    $('#linhaB').onclick = async () => {
      const r = await escolherLinha(f.elements.marca.value, f.elements.linha.value);
      if (r != null && f.isConnected) por('linha', r);
    };
  }
  /** O que gravar em config para que a marca e a linha do produto continuem na lista mesmo se ele for apagado. */
  const registro = (p) => { const n = comEstes(p.marca, p.linha); return n === criadas() || !p.marca ? {} : { marcas: n }; };

  return { campos, ligarCampos, registro };
}
